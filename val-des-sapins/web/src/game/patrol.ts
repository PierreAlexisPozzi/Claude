// @ts-nocheck — même style que les modules du jeu (typage progressif).
/* T10 : vigilance des pisteurs et poursuites.

   Infractions (seulement une fois la partie commencée : le robot et le slalom, qui ne démarrent pas la partie, ne sont
   jamais concernés) :
   - collision avec un skieur (+1,6) ;
   - passage à moins de 3 m d'un skieur au-delà de 50 km/h (+0,6) ;
   - plus de 32 km/h dans une station (front de neige, rues) (+0,5 toutes les 2,5 s) ;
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
import { H, HALF, TC, obstacles, trees } from './terrain';
import { coverAt } from './vegetation';
import { BUILDINGS } from './assembly';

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
/* T16c : « dans une station » = à moins de 35 m d'un bâtiment (fronts de neige, rues, abords des immeubles et des
   chalets). Grille de 20 m calculée à la première demande. Avant, le test était zoneAt(x, z) >= 0, l'index de la piste
   sous le joueur : la règle s'appliquait sur toutes les pistes du domaine. */
const ST_C = 20, ST_R = 35; let ST_GRID: Set<string> | null = null;
export function inStation(x, z) {
  if (!ST_GRID) {
    ST_GRID = new Set();
    for (const b of BUILDINGS) {
      if (b.bridge || (b.pal && b.pal.bridge)) continue;
      const R = Math.hypot(b.w, b.d) / 2 + ST_R, c = Math.cos(b.rot), s = Math.sin(b.rot);
      for (let gx = Math.floor((b.x - R) / ST_C); gx <= Math.floor((b.x + R) / ST_C); gx++) for (let gz = Math.floor((b.z - R) / ST_C); gz <= Math.floor((b.z + R) / ST_C); gz++) {
        const px = (gx + 0.5) * ST_C - b.x, pz = (gz + 0.5) * ST_C - b.z, u = Math.abs(px * c - pz * s) - b.w / 2, v = Math.abs(px * s + pz * c) - b.d / 2;
        if (Math.hypot(Math.max(0, u), Math.max(0, v)) < ST_R) ST_GRID.add(gx + ',' + gz);
      }
    }
  }
  return ST_GRID.has(Math.floor(x / ST_C) + ',' + Math.floor(z / ST_C));
}
export const SEE_R = 160;   // à découvert et plus près, un pisteur te voit

const _near = (x, z, r) => { for (const n of npcs) if (n.mode === 'ski' && n.show === 'ski' && Math.abs(n.x - x) < r && Math.abs(n.z - z) < r && Math.hypot(n.x - x, n.z - z) < r) return n; return null; };

export function patrolStep(dt) {
  if (!running || PATROL.frozen) return;
  const sp = P.vel.length(), cd = VIG.cd;
  for (const k in cd) cd[k] = Math.max(0, cd[k] - dt);
  if (P.state === 'ski' && !P.air) {
    if (sp > 14 && cd.near <= 0 && _near(P.pos.x, P.pos.z, 3)) { infraction(0.6, 'Passage trop près d\'un skieur, trop vite'); cd.near = 4; }
    if (sp > 9 && cd.speed <= 0 && inStation(P.pos.x, P.pos.z)) { infraction(0.5, 'Trop vite dans la station'); cd.speed = 2.5; }   // T16c : zoneAt (piste sous le joueur) valait sur toutes les pistes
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
  PISTEUR.idle = 'Contrôle du service des pistes : ' + VIG.why.toLowerCase() + '. Amende de ' + fine + ' €' + (paid < fine ? ' (tu n\'avais que ' + paid + ' €, on en reste là)' : '') + '. On te ramène au poste de secours pour un rappel des règles : vitesse maîtrisée, distance avec les autres skieurs, prudence en station.';
  openDialog(PISTEUR);
  toast('Amende des pisteurs : −' + paid + ' €', 'Retour au poste de secours', 'vig');
}
