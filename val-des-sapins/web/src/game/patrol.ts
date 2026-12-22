// @ts-nocheck — même style que les modules du jeu (typage progressif).
/* T10 : vigilance des pisteurs et poursuites.

   Infractions (seulement une fois la partie commencée : le robot et le slalom, qui ne démarrent pas la partie, ne sont
   jamais concernés) :
   - collision avec un skieur (+1,6) ;
   - passage à moins de 3 m d'un skieur au-delà de 50 km/h (+0,6) ;
   - plus de 32 km/h en zone lente (+0,5 toutes les 2,5 s, après 3 s de grâce à l'entrée) : à moins de 35 m d'un
     bâtiment de front de neige (commerce, terrasse ou gare, à moins de 350 m du nom d'un village ; S01) ;
   - motoneige à plus de 30 km/h à moins de 15 m d'un skieur (+0,5 toutes les 2,5 s).
   La vigilance va de 0 à 5 flocons. Sans poursuite, elle retombe doucement ; pendant une poursuite, seulement si les
   pisteurs ne t'ont pas approché depuis 2 minutes ; caché en forêt, vite (les bois d'OSM sont des trous dans la navmesh :
   les pisteurs n'y entrent pas).

   À partir de 2 flocons, des pisteurs partent de la gare de remontée la plus proche (1 à 3 selon la vigilance, plus
   rapides à 4 et 5 flocons) et te suivent sur la navmesh (recast-navigation, construite hors ligne par
   tools/navmesh.mjs, chargée à la première poursuite ; en l'attendant, ils vont droit vers toi). S'ils te rattrapent :
   amende (20 € par flocon, prise dans le porte-monnaie, sans dette) et retour au poste de secours, près de la pisteuse
   Élodie. Aucun tirage aléatoire : tout dépend de la position et de l'horloge du jeu. */
import * as THREE from 'three';
import { fetchBinary } from '../assets/loader';
import { __set_camSnap } from './camera';
import { $, clamp } from './core';
import { eco, saveEco } from './economy';
import { toast } from './hud';
import { running } from './input';
import { openDialog } from './journal';
import { npcMesh, npcs } from './npcs';
import { PEOPLE } from './people';
import { LIFTS, isClear, zoneAt } from './pistes';
import { scene } from './render';
import { P } from './player';
import { H, HALF, TC, WORLD, obstacles, trees } from './terrain';
import { coverAt } from './vegetation';
import { BUILDINGS } from './assembly';
import { villageLabels } from './buildings';

export const PATROL_N = 3;
export const VIG = { heat: 0, level: 0, why: '', cd: { near: 0, speed: 0, sled: 0 }, caught: 0, fines: 0, lastFine: 0, lostT: 0 };
export const PATROL = { agents: [], nav: null, navState: 'idle', navMs: 0, post: null, t: 0, hut: null, frozen: false };   // frozen : captures de référence
const SPEED = [0, 0, 9, 11, 13, 15];   // vitesse de croisière des pisteurs selon la vigilance (m/s)
const PISTEUR = { id: 'pisteur', name: 'Pisteur-secouriste', role: 'Service des pistes · contrôle', jacket: '#d22b26', idle: '' };

export const flakes = (n) => '❄'.repeat(n) + '·'.repeat(5 - n);

/* ---- mise en place ---- */
/** Ajoute les pisteurs à la fin de la liste des PNJ (aucun tirage rnd) et colore leurs places dans le squelette. */
export function initPatrol() {
  const rig = npcMesh.rig;
  for (let i = 0; i < PATROL_N; i++) {
    const n = { mode: 'patrol', x: 0, y: -999, z: 0, yaw: 0, roll: 0, show: 'none', h: 1.0, gth: 1.02, swing: i * 2.1, style: 'para', skill: 0.95, v: 0, phase: i, turn: 14, amp: 0, gear: 'helmet', jacket: '#d22b26', jacket2: '#1d2430', patrol: { on: false, path: [], pi: 0, repath: 0, leave: false, k: i } };
    const k = npcs.length; npcs.push(n); PATROL.agents.push(n);
    if (rig) {
      const red = new THREE.Color('#d22b26'), dark = new THREE.Color('#1d2430'), white = new THREE.Color('#f2f3f5'), sl = k >> 1, B = k % 2 ? 'b' : 'a';
      rig['torso_' + B] && rig['torso_' + B].setColorAt(sl, red); rig['head_' + B] && rig['head_' + B].setColorAt(sl, white); rig.pelvis.setColorAt(k, dark);
      for (const sd of [0, 1]) { rig.upperarm.setColorAt(k * 2 + sd, red); rig.forearm.setColorAt(k * 2 + sd, red); rig.thigh.setColorAt(k * 2 + sd, dark); rig.shin.setColorAt(k * 2 + sd, dark); rig.ski.setColorAt(k * 2 + sd, white); rig.pole.setColorAt(k * 2 + sd, dark); rig.boot.setColorAt(k * 2 + sd, white); }
      for (const m in rig) if (rig[m].instanceColor) rig[m].instanceColor.needsUpdate = true;
    }
  }
  // poste de secours : près de la pisteuse Élodie (sinon au sommet de la première remontée), hors piste et hors forêt
  const e = PEOPLE.find((d) => d.id === 'elodie'), L = LIFTS[0];
  const cx = e ? e.x : L ? L.exit[0] : 0, cz = e ? e.z : L ? L.exit[1] : 0;
  PATROL.post = { x: cx, z: cz };
  const hut = buildHut(cx, cz); if (hut) scene.add(hut);
}

/** Cabane du poste de secours (bois, croix blanche sur fond rouge) ; un obstacle pour le skieur. */
function buildHut(cx, cz) {
  let best = null;
  for (let r = 22; r <= 46 && !best; r += 6) for (let a = 0; a < 16; a++) {
    const x = cx + Math.cos(a / 16 * 6.283) * r, z = cz + Math.sin(a / 16 * 6.283) * r;
    if (coverAt(x, z) === 1 || zoneAt(x, z) >= 0 || obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 6)) continue;
    const s = Math.abs(H(x + 2, z) - H(x - 2, z)) + Math.abs(H(x, z + 2) - H(x, z - 2)); if (s > 2.4) continue;
    if (isClear(x, z)) continue;
    best = { x, z }; break;
  }
  if (!best) return;
  // façade (porte, enseigne) tournée vers la gare, d'où arrivent les skieurs ; socle enterré sous le point le plus bas
  const rot = Math.atan2(PATROL.post.x - best.x, PATROL.post.z - best.z), W = 5.2, D = 4.2, Hh = 2.8;
  let yLo = Infinity; for (const [u, v] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) yLo = Math.min(yLo, H(best.x + u * Math.cos(rot) + v * Math.sin(rot), best.z - u * Math.sin(rot) + v * Math.cos(rot)));
  const g = new THREE.Group(), base = 1.2;
  const M = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const wood = M('#8a5a32'), dark = M('#3a2a1e'), snow = M('#f2f6fb', 0.6), stone = M('#7d7a76', 0.95), red = M('#c8231f', 0.6);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  box(W + 0.3, base, D + 0.3, stone, 0, base / 2 - 0.05, 0);                        // soubassement en pierre, enterré côté amont
  box(W, Hh, D, wood, 0, base + Hh / 2, 0);                                            // madriers
  for (let k = 0; k < 7; k++) box(W + 0.06, 0.05, D + 0.06, dark, 0, base + 0.2 + k * 0.4, 0);   // joints entre madriers
  const pitch = 0.5, half = W / 2 + 0.5, slope = half / Math.cos(pitch);
  for (const sd of [-1, 1]) {                                                          // toit à deux pans, neige dessus
    const r = box(slope, 0.22, D + 1.0, dark, sd * half / 2, base + Hh + Math.tan(pitch) * half / 2, 0); r.rotation.z = -sd * pitch;
    const s = box(slope, 0.3, D + 1.05, snow, sd * half / 2, base + Hh + Math.tan(pitch) * half / 2 + 0.22, 0); s.rotation.z = -sd * pitch;
  }
  const gable = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, Math.tan(pitch) * W / 2)]);
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.ShapeGeometry(gable), wood); p.position.set(0, base + Hh, sd * D / 2); if (sd < 0) p.rotation.y = Math.PI; g.add(p); }
  box(1.0, 2.0, 0.08, dark, -1.2, base + 1.0, D / 2 + 0.02);                          // porte
  box(1.0, 0.8, 0.06, M('#9fb8cc', 0.2), 1.3, base + 1.6, D / 2 + 0.02);              // fenêtre
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#c8231f'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#ffffff'; x.fillRect(22, 38, 52, 20); x.fillRect(38, 22, 20, 52);
  x.font = 'bold 34px sans-serif'; x.fillText('SECOURS', 92, 61);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); sign.position.set(0, base + Hh + 0.35, D / 2 + 0.06); g.add(sign);
  const pole = box(0.08, 4.2, 0.08, dark, W / 2 + 0.9, base + 2.1, D / 2); const flag = box(0.9, 0.6, 0.02, red, W / 2 + 1.35, base + 3.9, D / 2); void pole; void flag;   // fanion rouge, visible de loin
  g.position.set(best.x, yLo - base + 0.25, best.z); g.rotation.y = rot;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  PATROL.hut = g; PATROL.hutAt = best; PATROL.hutRot = rot;
  obstacles.push({ x: best.x, z: best.z, r: 3.4 });
  return g;
}

/* ---- navmesh (chargée à la demande) ---- */
export async function loadNav() {
  if (PATROL.navState !== 'idle') return PATROL.nav;
  PATROL.navState = 'loading';
  const t0 = performance.now();
  try {
    const R = await import('recast-navigation');
    await R.init();
    const packed = await fetchBinary('nav/navmesh.bin');
    const raw = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    const { navMesh } = R.importNavMesh(raw);
    PATROL.nav = new R.NavMeshQuery(navMesh); PATROL.navState = 'ready';
  } catch (e) { console.warn('navmesh indisponible : les pisteurs iront droit', e); PATROL.navState = 'none'; }
  PATROL.navMs = Math.round(performance.now() - t0);
  return PATROL.nav;
}
const HALF_EXT = { x: 40, y: 600, z: 40 };
function pathTo(n, x, z) {
  const q = PATROL.nav; if (!q) return null;
  const r = q.computePath({ x: n.x, y: n.y, z: n.z }, { x, y: H(x, z), z }, { halfExtents: HALF_EXT });
  return r.success && r.path.length ? r.path.map((p) => ({ x: p.x, z: p.z })) : null;
}

/* ---- infractions et vigilance ---- */
export function infraction(pts, why) {
  if (!running) return;
  const before = VIG.level;
  VIG.heat = Math.min(5.99, VIG.heat + pts); VIG.why = why; setLevel();
  if (VIG.level > before) toast('Vigilance des pisteurs ' + flakes(VIG.level), why, 'vig');
}
function setLevel() {
  VIG.level = Math.min(5, Math.floor(VIG.heat));
  const el = $('vig'); if (!el) return;
  const on = VIG.level > 0;
  if (el.hidden === on) { el.hidden = !on; document.body.classList.toggle('vig-on', on); }
  if (on) { const ch = PATROL.agents.some((a) => a.patrol.on && !a.patrol.leave); $('vigF').textContent = flakes(VIG.level); $('vigT').textContent = ch ? (PATROL.hiddenShown ? 'Caché dans les bois' : 'Pisteurs à tes trousses') : 'Les pisteurs te surveillent'; }
}

/* ---- boucle (horloge du jeu) ---- */
/* S01 : zone lente. Une zone lente est un front de neige de village : à moins de 35 m annoncés (distance exacte au
   rectangle du bâtiment, bord effectif à 39 m : voir SLOW_R) d'un bâtiment « de front de neige », c'est-à-dire qui porte un commerce, une terrasse ou une gare ET dont le
   centre est à moins de 350 m du nom d'un village. Les logements (résidences, chalets, immeubles sans commerce) ne
   comptent plus, ni les commerces isolés (restaurant d'altitude). Index : seaux de 40 m qui listent les bâtiments
   proches, calculés à la première demande ; une requête lit un seau (quelques bâtiments) et calcule la distance exacte.
   (T16c : avant, tout bâtiment comptait, testé sur une grille de 20 m, d'où un rayon réel de 21 à 49 m.) */
/* Rayon : 35 m annoncés, précision de ± 5 m admise par la fiche ; le bord effectif est à 39 m, pour que le point du
   rapport (633, −216), à 38 m du mur de la gare du téléski des Aollets, reste en zone (critère 4) et qu'un point à 40 m
   n'y soit pas (critère 7). */
export const SLOW_R = 39, SLOW_VR = 350, SLOW_KMH = 30, SLOW_GRACE = 3, SLOW_RECHARGE = 5;
const SB_C = 40; let SLOW_B: Map<number, any[]> | null = null, SLOW_F: any[] | null = null;
const sbKey = (gx, gz) => (gx + 512) * 1024 + gz + 512;
/** Bâtiments de front de neige (commerce, terrasse ou gare, à moins de 350 m du nom d'un village ; ponts exclus). */
export function slowFronts() {
  if (SLOW_F) return SLOW_F;
  SLOW_F = []; SLOW_B = new Map();
  for (const b of BUILDINGS) {
    if (b.bridge || (b.pal && b.pal.bridge)) continue;
    if (!((b.shopList && b.shopList.length) || b.terrace || b.station)) continue;
    if (!villageLabels.some((v) => Math.hypot(v.x - b.x, v.z - b.z) < SLOW_VR)) continue;
    SLOW_F.push(b);
    const R = Math.hypot(b.w, b.d) / 2 + SLOW_R, e = { x: b.x, z: b.z, c: Math.cos(b.rot), s: Math.sin(b.rot), hw: b.w / 2, hd: b.d / 2 };   // cos et sin calculés une fois
    for (let gx = Math.floor((b.x - R) / SB_C); gx <= Math.floor((b.x + R) / SB_C); gx++) for (let gz = Math.floor((b.z - R) / SB_C); gz <= Math.floor((b.z + R) / SB_C); gz++) {
      const k = sbKey(gx, gz); let l = SLOW_B.get(k); if (!l) SLOW_B.set(k, (l = [])); l.push(e);
    }
  }
  return SLOW_F;
}
/** Distance (m) au mur du plus proche bâtiment de front de neige listé dans la case de 40 m du point ; Infinity si la
 *  case n'en liste aucun (une distance finie peut donc dépasser SLOW_R). */
export function slowDist(x, z) {
  if (!SLOW_B) slowFronts();
  const l = SLOW_B.get(sbKey(Math.floor(x / SB_C), Math.floor(z / SB_C))); if (!l) return Infinity;
  let best = Infinity;
  for (const b of l) {
    const px = x - b.x, pz = z - b.z;
    const u = Math.abs(px * b.c - pz * b.s) - b.hw, v = Math.abs(px * b.s + pz * b.c) - b.hd;
    const d = Math.hypot(Math.max(0, u), Math.max(0, v)); if (d < best) best = d;
  }
  return best;
}
export const inSlowZone = (x, z) => slowDist(x, z) < SLOW_R;
/** Nom historique (T16c), gardé pour les tests et les outils : « en station » = en zone lente. */
export const inStation = inSlowZone;

/* Signal au joueur et délai de grâce. État calculé à chaque pas de simulation (partie commencée) :
   - entrée dans la zone : sanction de vitesse suspendue 3 s ; ce délai ne se recharge qu'après 5 s hors de la zone
     (ou après un saut de position : téléportation, sortie d'un intérieur). Monter sur la motoneige ou une remontée ne
     le recharge pas : ces 5 s se comptent à la position du joueur, quel que soit son état ;
   - pastille #slow : approche (trajectoire prévue, le long de la vitesse, jusqu'à max(40 m, 3,5 s) plafonné à 90 m),
     dans la zone, trop vite (exacte condition de la sanction : à ski, au sol, > 32,4 km/h), puis « Fin de zone lente » après 1 s
     hors de la zone, pendant 2 s. Rien en remontée, en motoneige, à l'intérieur ni en mode photo. */
export const SLOW = { inZone: false, grace: 0, graceOK: true, outT: 99, wasIn: false, exitT: 0, view: '', text: '', approachD: 0, toastDone: false, fresh: false, lx: null as null | number, lz: null as null | number, t: 0, entries: 0, exits: 0, hits: [] as any[], hatchMs: 0, hidden: false, key: '', apN: 0 };
/** Remet l'état à zéro (tests) ; le toast de première entrée n'est montré qu'une fois par session. */
export function slowReset(keepToast = true) { Object.assign(SLOW, { t: 0, apN: 0, inZone: false, grace: 0, graceOK: true, outT: 99, wasIn: false, exitT: 0, approachD: 0, fresh: false, lx: null, lz: null, entries: 0, exits: 0, hits: [] }); if (!keepToast) SLOW.toastDone = false; slowView(''); }
function slowStep(dt) {
  const S = SLOW; S.t += dt;
  const active = P.state === 'ski' || P.state === 'air' || P.state === 'crash' || P.state === 'rail';
  S.grace = Math.max(0, S.grace - dt);
  const x = P.pos.x, z = P.pos.z, fresh = S.fresh || S.lx === null || Math.hypot(x - S.lx, z - S.lz) > 40;
  S.fresh = false; S.lx = x; S.lz = z;
  if (fresh) { S.graceOK = true; S.wasIn = false; S.exitT = 0; }
  const inz = inSlowZone(x, z);
  if (!active) {   // remontée, motoneige : pas de signal ; le temps hors de la zone se compte à la position
    S.inZone = false; S.wasIn = false;
    if (inz) S.outT = 0; else { S.outT += dt; if (S.outT >= SLOW_RECHARGE) S.graceOK = true; }
    slowView(''); return;
  }
  if (inz && (!S.inZone || fresh)) {   // entrée
    if (S.graceOK) { S.grace = SLOW_GRACE; S.graceOK = false; }
    S.entries++; S.wasIn = true; S.exitT = 0;
    if (!S.toastDone) { S.toastDone = true; toast('Zone lente', 'Près des commerces et des terrasses : ' + SLOW_KMH + ' km/h. Au-delà, les pisteurs te repèrent.', 'slow'); }
  }
  S.inZone = inz;
  if (inz) S.outT = 0; else { S.outT += dt; if (S.outT >= SLOW_RECHARGE) S.graceOK = true; }
  // approche : points le long de la vitesse actuelle
  const vx = P.vel.x, vz = P.vel.z, hs = Math.hypot(vx, vz);
  let ap = S.approachD;
  if (inz || hs <= 1.5) ap = 0;
  else if (fresh || ++S.apN >= 4) {   // sondée un pas sur 4 (1/30 s), et tout de suite après un saut de position
    S.apN = 0; ap = 0;
    const L = Math.min(90, Math.max(40, 3.5 * hs));
    for (let d = 2; d <= L; d += 2) if (inSlowZone(x + vx / hs * d, z + vz / hs * d)) { ap = d; break; }
  }
  S.approachD = ap;
  const fast = P.state === 'ski' && !P.air && P.vel.length() > 9;   // exacte condition de la sanction
  let v = '';
  if (inz || (S.wasIn && S.outT < 1)) v = fast ? 'fast' : 'in';
  else if (ap) v = 'approach';
  else if (S.wasIn && S.outT < 3) { v = 'exit'; if (S.exitT === 0) S.exits++; S.exitT += dt; }
  else { S.wasIn = false; S.exitT = 0; }
  slowView(v, ap);
}
const SLOW_TXT = { approach: (d) => 'Zone lente dans ' + Math.max(10, Math.round(d / 10) * 10) + ' m · ' + SLOW_KMH + ' km/h', in: () => 'Zone lente · ' + SLOW_KMH + ' km/h', fast: () => 'Zone lente · Ralentis !', exit: () => 'Fin de zone lente' };
/** Affiche l'état de la pastille #slow (ne touche au DOM que s'il change). */
export function slowView(v, d = 0) {
  const S = SLOW, key = (v || '') + (v === 'approach' ? Math.max(1, Math.round(d / 10)) : '') + (S.hidden ? '/h' : '');
  if (key === S.key) return;   // le texte n'est reconstruit que s'il change
  const txt = v && !S.hidden ? SLOW_TXT[v](d) : '';
  S.key = key; S.view = v || ''; S.text = txt;
  const el = $('slow'); if (!el) return;
  const on = !!txt;
  if (el.hidden === on) { el.hidden = !on; document.body.classList.toggle('slow-on', on); }
  if (!on) return;
  el.className = 'panel ' + S.view; $('slowI').textContent = S.view === 'fast' ? '⚠' : S.view === 'exit' ? '✓' : SLOW_KMH; $('slowT').textContent = txt;
}
/** Masquée à l'intérieur et en mode photo (la simulation est arrêtée) ; à la sortie d'un intérieur, l'état repart de
 *  zéro : « dans la zone » directement, sans approche, avec un délai de grâce plein. */
export function slowHud(off) {
  if (off) { SLOW.fresh = true; if (!SLOW.hidden) { SLOW.hidden = true; slowView(''); } }
  else if (SLOW.hidden) SLOW.hidden = false;
}
/** Hachures des zones lentes dans l'image de la carte (S × S pixels pour tout le domaine), une fois au chargement. */
export function slowHatch(g, S) {
  slowFronts();
  const k = S / WORLD, img = g.getImageData(0, 0, S, S), D = img.data, mask = new Uint8Array(S * S);
  let n = 0;
  for (const key of SLOW_B.keys()) {
    const gx = Math.floor(key / 1024) - 512, gz = (key % 1024) - 512;
    const x0 = Math.max(0, Math.floor((gx * SB_C + HALF) * k)), x1 = Math.min(S - 1, Math.ceil(((gx + 1) * SB_C + HALF) * k));
    const y0 = Math.max(0, Math.floor((gz * SB_C + HALF) * k)), y1 = Math.min(S - 1, Math.ceil(((gz + 1) * SB_C + HALF) * k));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) if (!mask[py * S + px] && inSlowZone((px + 0.5) / k - HALF, (py + 0.5) / k - HALF)) { mask[py * S + px] = 1; n++; }
  }
  for (let py = 1; py < S - 1; py++) for (let px = 1; px < S - 1; px++) {
    const q = py * S + px; if (!mask[q]) continue;
    const edge = !mask[q - 1] || !mask[q + 1] || !mask[q - S] || !mask[q + S], stripe = (px + py) % 6 < 2;
    const a = edge ? 0.9 : stripe ? 0.8 : 0.18, i = q * 4;   // bordure, hachures obliques, léger fond ambre
    D[i] = D[i] * (1 - a) + 200 * a; D[i + 1] = D[i + 1] * (1 - a) + 70 * a; D[i + 2] = D[i + 2] * (1 - a) + 20 * a;
  }
  g.putImageData(img, 0, 0);
  return n;
}
export const SEE_R = 160;   // à découvert et plus près, un pisteur te voit

const _near = (x, z, r) => { for (const n of npcs) if (n.mode === 'ski' && n.show === 'ski' && Math.abs(n.x - x) < r && Math.abs(n.z - z) < r && Math.hypot(n.x - x, n.z - z) < r) return n; return null; };

export function patrolStep(dt) {
  if (!running) return;
  slowStep(dt);   // S01 : zone lente (signal, délai de grâce)
  if (PATROL.frozen) return;
  const sp = P.vel.length(), cd = VIG.cd;
  for (const k in cd) cd[k] = Math.max(0, cd[k] - dt);
  if (P.state === 'ski' && !P.air) {
    if (sp > 14 && cd.near <= 0 && _near(P.pos.x, P.pos.z, 3)) { infraction(0.6, 'Passage trop près d\'un skieur, trop vite'); cd.near = 4; }
    if (sp > 9 && cd.speed <= 0 && SLOW.inZone && SLOW.grace <= 0) { infraction(0.5, 'Trop vite en zone lente'); cd.speed = 2.5; SLOW.hits.push({ t: SLOW.t, x: Math.round(P.pos.x), z: Math.round(P.pos.z) }); }   // S01 : fronts de neige seulement, après le délai de grâce
  }
  if (P.state === 'sled' && sp > 8.3 && cd.sled <= 0 && _near(P.pos.x, P.pos.z, 15)) { infraction(0.5, 'Motoneige trop près des skieurs'); cd.sled = 2.5; }
  // la vigilance retombe : vite caché en forêt ; à découvert, seulement sans poursuite, ou si les pisteurs ne t'ont pas
  // approché à moins de 160 m depuis 2 minutes (ils abandonnent peu à peu)
  const hidden = coverAt(P.pos.x, P.pos.z) === 1, chasing = PATROL.agents.some((a) => a.patrol.on && !a.patrol.leave);
  const seen = !hidden && PATROL.agents.some((a) => a.patrol.on && !a.patrol.leave && Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < SEE_R);
  VIG.lostT = seen || !chasing ? 0 : (VIG.lostT || 0) + dt;
  const decay = hidden ? 0.12 : !chasing || VIG.lostT > 120 ? 0.04 : 0;
  if (decay && VIG.heat > 0) { VIG.heat = Math.max(0, VIG.heat - dt * decay); setLevel(); }
  // envoi des pisteurs
  const want = VIG.level >= 2 ? Math.min(PATROL_N, VIG.level - 1) : 0;
  let active = 0;
  for (const a of PATROL.agents) if (a.patrol.on && !a.patrol.leave) active++;
  if (want > 0 && PATROL.navState === 'idle') loadNav();
  for (const a of PATROL.agents) {
    const st = a.patrol;
    if (!st.on && active < want) { dispatch(a); active++; }
    else if (st.on && !st.leave && active > want) { st.leave = true; active--; }
  }
  for (const a of PATROL.agents) if (a.patrol.on) moveAgent(a, dt);
  const chase = VIG.level > 0 && PATROL.agents.some((a) => a.patrol.on && !a.patrol.leave);
  if (chase && !PATROL.chaseShown) toast('Pisteurs à tes trousses', 'Cache-toi dans les bois, ou sors de leur cercle rouge (carte) et reste hors de vue 2 min', 'vig');   // T16c : comment s'échapper
  const hid = chase && hidden;
  if (chase !== PATROL.chaseShown || hid !== PATROL.hiddenShown) { PATROL.chaseShown = chase; PATROL.hiddenShown = hid; setLevel(); }
}

function dispatch(a) {
  // gare la plus proche entre 90 et 700 m (sinon 150 m en amont du joueur)
  let best = null, bd = 1e9;
  for (const L of LIFTS) for (const [x, z] of [L.exit, [L.board.x, L.board.z]]) { const d = Math.hypot(x - P.pos.x, z - P.pos.z); if (d > 90 && d < 700 && d < bd) { bd = d; best = [x, z]; } }
  if (!best) best = [P.pos.x - Math.sin(P.yaw) * 150, P.pos.z - Math.cos(P.yaw) * 150];
  const k = a.patrol.k, ox = Math.cos(k * 2.1) * 4, oz = Math.sin(k * 2.1) * 4;
  a.x = best[0] + ox; a.z = best[1] + oz; a.y = H(a.x, a.z); a.show = 'ski';
  Object.assign(a.patrol, { on: true, leave: false, path: [], pi: 0, repath: 0, last: { x: P.pos.x, z: P.pos.z } });
}

function moveAgent(a, dt) {
  const st = a.patrol;
  // T16c : il te voit à découvert à moins de 160 m ; sinon il va à l'endroit où il t'a vu pour la dernière fois (ou de
  // l'infraction), puis t'y cherche sur place
  const sees = coverAt(P.pos.x, P.pos.z) !== 1 && Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < SEE_R;
  if (sees || !st.last) st.last = { x: P.pos.x, z: P.pos.z };
  let tx = st.last.x, tz = st.last.z;
  if (st.leave) { tx = PATROL.post.x; tz = PATROL.post.z; }
  else if (!sees && Math.hypot(a.x - tx, a.z - tz) < 4) { a.v = 0; return; }   // arrivé où il t'a perdu : il cherche
  st.repath -= dt;
  if (st.repath <= 0) { st.repath = 1.2 + st.k * 0.15; const p = pathTo(a, tx, tz); st.path = p || [{ x: tx, z: tz }]; st.pi = p && p.length > 1 ? 1 : 0; }
  let w = st.path[st.pi] || { x: tx, z: tz };
  if (Math.hypot(w.x - a.x, w.z - a.z) < 3 && st.pi < st.path.length - 1) { st.pi++; w = st.path[st.pi]; }
  const inWood = coverAt(tx, tz) === 1;
  if (!st.leave && st.pi >= st.path.length - 1 && !inWood) w = { x: tx, z: tz };   // dernier tronçon : droit sur le joueur, sauf s'il est caché en forêt
  const dx = w.x - a.x, dz = w.z - a.z, d = Math.hypot(dx, dz) || 1;
  const ahead = Math.min(d, 4), ny = H(a.x + dx / d * ahead, a.z + dz / d * ahead), grade = (ny - a.y) / ahead;
  let v = SPEED[Math.max(2, VIG.level)] * clamp(1 - grade * 2.2, 0.28, 1.35);   // vite en descente, au pas de patineur en montée
  if (st.leave) v = 8;
  const stepL = Math.min(d, v * dt);
  let nx = a.x + dx / d * stepL, nz = a.z + dz / d * stepL;
  if (!st.leave && coverAt(nx, nz) === 1 && coverAt(a.x, a.z) !== 1) { nx = a.x; nz = a.z; }   // n'entre pas dans les bois : attend en lisière
  // contourne les arbres isolés (les bois sont hors de la navmesh)
  const cx = Math.floor((nx + HALF) / TC), cz = Math.floor((nz + HALF) / TC);
  for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) { const l = trees.grid.get(cx + ox + (cz + oz) * 1000); if (l) for (const i of l) { const ex = nx - trees.x[i], ez = nz - trees.z[i], r = 0.5 * trees.s[i] + 0.6, e = Math.hypot(ex, ez); if (e < r) { nx = trees.x[i] + ex / (e || 1) * r; nz = trees.z[i] + ez / (e || 1) * r; } } }
  const yaw = Math.atan2(nx - a.x, nz - a.z), dyaw = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw));
  a.roll = clamp(-dyaw / Math.max(dt, 1e-3) * 0.05, -0.6, 0.6); a.yaw += dyaw * Math.min(1, dt * 6);
  a.x = nx; a.z = nz; a.y = H(nx, nz); a.v = v; a.phase += v * dt / a.turn * Math.PI;
  if (st.leave) { if (Math.hypot(a.x - PATROL.post.x, a.z - PATROL.post.z) < 6 || Math.hypot(a.x - P.pos.x, a.z - P.pos.z) > 260) { st.on = false; a.show = 'none'; a.y = -999; } return; }
  if (P.state !== 'lift' && Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < 2.2 && Math.abs(a.y - P.pos.y) < 2.5) caught(a);
}

/** Rattrapé : amende, retour au poste de secours, vigilance remise à zéro. */
export function caught(a) {
  const lvl = Math.max(1, VIG.level), fine = 20 * lvl, E = eco(), paid = Math.min(E.money, fine);
  E.money -= paid; E.spent += paid; E.log.unshift({ m: -paid, why: 'Amende des pisteurs (' + lvl + ' flocon' + (lvl > 1 ? 's' : '') + ')' }); if (E.log.length > 40) E.log.length = 40; saveEco();
  VIG.caught++; VIG.fines += paid; VIG.lastFine = paid; VIG.heat = 0; setLevel();
  for (const b of PATROL.agents) { b.patrol.on = false; b.show = 'none'; b.y = -999; }
  const p = PATROL.hutAt || PATROL.post;
  const x = p.x + 3, z = p.z + 3;
  P.tunnel = null; P.pos.set(x, H(x, z), z); P.vel.set(0, 0, 0); P.state = 'ski'; P.air = null; P.lift = null; P.rail = null; __set_camSnap(true);
  PISTEUR.idle = 'Contrôle du service des pistes : ' + VIG.why.toLowerCase() + '. Amende de ' + fine + ' €' + (paid < fine ? ' (tu n\'avais que ' + paid + ' €, on en reste là)' : '') + '. On te ramène au poste de secours pour un rappel des règles : vitesse maîtrisée, distance avec les autres skieurs, 30 km/h en zone lente.';
  openDialog(PISTEUR);
  toast('Amende des pisteurs : −' + paid + ' €', 'Retour au poste de secours', 'vig');
}
