// @ts-nocheck — module T15b, dans le style des modules du jeu
/* T15b : lampadaires allumés la nuit, sur toutes les pistes et dans les villages, et lampe frontale.
   - Placement (au chargement, après tout le reste, sans tirage du générateur partagé ni écriture dans les grilles du
     jeu) : un mât de 8 m tous les 44 m le long de chaque piste, en quinconce, au bord de la piste ; un lampadaire de rue
     de 4,8 m tous les 14 m autour des immeubles. Refusé dans un bâtiment ou une terrasse, dans le couloir d'une piste
     (largeur nominale ; les grandes zones damées restent permises), sous une
     remontée, dans un tunnel, le half-pipe ou un module, contre un arbre ou un obstacle, sur une pente de plus de 40°,
     ou à moins de 18 m (pistes) / 12 m (villages) d'un autre lampadaire. Visuels seulement : on ne les heurte pas.
   - Lumière sur la neige : carte d'éclairement précalculée (2 m) lue par le nuanceur du relief, loi en cos / d² depuis
     la tête du lampadaire, nulle le jour (uLampOn = 0).
   - Lumière sur le reste (skieur, façades, arbres) : quelques lumières ponctuelles (4 sur ordinateur, 2 sur tactile)
     posées sur les lampadaires les plus proches ; le relief les ignore (la carte s'en charge, pas de double éclairage).
   - Lampe frontale : projecteur attaché à la tête du joueur (touche L, ou Plus › Frontale sur téléphone).
   - Le jour, aucune lumière n'est ajoutée à la scène ; la nuit, le nombre de lumières reste fixe (frontale comprise,
     à intensité nulle quand elle est éteinte) : allumer la frontale ou se déplacer ne recompile aucun nuanceur. */
import * as THREE from 'three';
import { IS_TOUCH } from './core';
import { LAMP_U } from './lamp-uniforms';
import { lambertVC, mergeParts } from './materials';
import { NIGHT } from './night';
import { LIFTS, PISTES, inPipe, nearKicker, pisteHeading, tunnelLocal, tunnels } from './pistes';
import { scene } from './render';
import { H, HALF, TC, WORLD, gridH, obstacles, trees } from './terrain';
import { BUILDINGS } from './assembly';
import { DECKS } from './buildings';
import { cannons } from './cannons';

const SP_P = 44, GAP_P = 18, H_P = 8, SP_V = 14, GAP_V = 12, H_V = 4.8, ARM = 1.5, RES = 2;
const LAMP_COL = new THREE.Color(1.0, 0.74, 0.48), LAMP_K = 1.7, OPT = 1.3;   // OPT : hauteur « optique » des halos (projecteurs à large faisceau)
export const LAMPS = {
  list: [] as any[], piste: 0, village: 0, rejected: {} as Record<string, number>, perPiste: [] as any[],
  poles: null, heads: null, glow: null, lights: [] as THREE.PointLight[], spot: null as THREE.SpotLight | null,
  lightsIn: false, on: 0, headlamp: false, K: IS_TOUCH ? 2 : 4, grid: new Map(), mapMs: 0, hidden: false, _t: 0,
};

const rect = (px, pz, x, z, rot, w, d, m) => { const dx = px - x, dz = pz - z, c = Math.cos(rot), s = Math.sin(rot); return Math.abs(dx * c - dz * s) < w / 2 + m && Math.abs(dx * s + dz * c) < d / 2 + m; };
const gkey = (x, z, c) => Math.floor(x / c) + ',' + Math.floor(z / c);

/** échantillons de toutes les pistes (largeur nominale), pour ne jamais poser un mât dans un couloir de piste ; les
 *  grandes zones damées d'OSM (fronts de neige, plateaux) restent permises, comme dans une station */
function runIndex() {
  const g = new Map();
  for (const p of PISTES) { if (p.hidden || !p.samples) continue; const hw = p.w / 2; for (const q of p.samples) { const k = gkey(q.x, q.z, 16); let l = g.get(k); if (!l) g.set(k, l = []); l.push([q.x, q.z, hw]); } }
  return g;
}
let RUNS = null;
function onRun(x, z) {
  const kx = Math.floor(x / 16), kz = Math.floor(z / 16);
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = RUNS.get((kx + a) + ',' + (kz + b)); if (l) for (const [qx, qz, hw] of l) if (Math.hypot(qx - x, qz - z) < hw + 1.5) return true; }
  return false;
}

function obsIndex() {
  const g = new Map();
  for (const o of obstacles) { const k = gkey(o.x, o.z, 16); let l = g.get(k); if (!l) g.set(k, l = []); l.push(o); }
  return g;
}

/** raison du refus d'un emplacement, ou null */
function why(x, z, OBS, onRunOk = false) {
  if (Math.abs(x) > HALF - 12 || Math.abs(z) > HALF - 12) return 'hors domaine';
  for (const b of BUILDINGS) if (Math.abs(b.x - x) < 100 && Math.abs(b.z - z) < 100 && rect(x, z, b.x, b.z, b.rot, b.w, b.d, 1.5)) return 'bâtiment';
  for (const t of DECKS) if (rect(x, z, t.cx, t.cz, t.rot, t.W, t.D, 1.2)) return 'terrasse';
  if (!onRunOk && onRun(x, z)) return 'piste';
  if (inPipe(x, z, 8) || nearKicker(x, z)) return 'module';
  for (const T of tunnels) { const q = tunnelLocal(T, x, z, 3); if (q && q.s > -12 && q.s < T.len + 12 && Math.abs(q.w) < T.hw + 6) return 'tunnel'; }
  for (const L of LIFTS) {
    const ax = L.b[0], az = L.b[1], dx = L.t[0] - ax, dz = L.t[1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 8 || Math.hypot(x - L.b[0], z - L.b[1]) < 18 || Math.hypot(x - L.t[0], z - L.t[1]) < 18) return 'remontée';
  }
  for (const c of cannons) if (Math.abs(c.x - x) < 5 && Math.abs(c.z - z) < 5) return 'canon';
  const kx = Math.floor((x + HALF) / TC), kz = Math.floor((z + HALF) / TC);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = trees.grid.get(kx + a + (kz + b) * 1000); if (l) for (const i of l) if (Math.hypot(trees.x[i] - x, trees.z[i] - z) < 1.6) return 'arbre'; }
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = OBS.get((Math.floor(x / 16) + a) + ',' + (Math.floor(z / 16) + b)); if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < o.r + 1.2) return 'obstacle'; }
  const e = 1, gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e);
  if (Math.hypot(gx, gz) > 0.84) return 'pente';
  return null;
}
function tooClose(x, z, gap) {
  const kx = Math.floor(x / 20), kz = Math.floor(z / 20);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = LAMPS.grid.get((kx + a) + ',' + (kz + b)); if (l) for (const L of l) if (Math.hypot(L.x - x, L.z - z) < gap) return true; }
  return false;
}
function addLamp(L) {
  // tête au bout du bras, vers la piste (ou la rue) ; point lumineux juste dessous
  L.y = gridH(L.x, L.z) - 0.15; L.hx = L.x + Math.sin(L.arm) * ARM * L.h / H_P; L.hz = L.z + Math.cos(L.arm) * ARM * L.h / H_P; L.hy = L.y + L.h - 0.25;
  LAMPS.list.push(L); const k = Math.floor(L.x / 20) + ',' + Math.floor(L.z / 20); let l = LAMPS.grid.get(k); if (!l) LAMPS.grid.set(k, l = []); l.push(L);
}

/** emplacements des lampadaires (pistes puis villages) */
export function genLamps() {
  LAMPS.list.length = 0; LAMPS.grid.clear(); LAMPS.perPiste.length = 0; const R = LAMPS.rejected; for (const k in R) delete R[k];
  const OBS = obsIndex(), rej = (w) => { R[w] = (R[w] || 0) + 1; }; RUNS = runIndex();
  for (const p of PISTES) {
    if (p.hidden || !p.samples || p.samples.length < 3) continue;
    const S = p.samples, n = S.length, hw = p.w / 2, len = (n - 1) * 4, at = [];
    let side = 1;
    for (let d = 8; d < len - 4; d += SP_P) {
      let ok = null;
      search: for (const dd of [0, 8, -8, 16, -16]) {
        const i = Math.max(0, Math.min(n - 1, Math.round((d + dd) / 4))), hd = pisteHeading(p, i);
        for (const sd of [side, -side]) for (const extra of [2.5, 5, 8, 12]) {
          const off = hw + extra, x = S[i].x + Math.cos(hd) * off * sd, z = S[i].z - Math.sin(hd) * off * sd;
          const w = why(x, z, OBS) || (tooClose(x, z, GAP_P) ? 'voisin' : null);
          if (w) { rej(w); continue; }
          ok = { x, z, h: H_P, kind: 'piste', piste: p.idx, d: d + dd, sd, arm: Math.atan2(S[i].x - x, S[i].z - z) }; break search;
        }
      }
      if (ok) { addLamp(ok); at.push(ok.d); side = -ok.sd; }
    }
    // plus grand écart le long de la piste (début et fin compris)
    let gap = 0, prev = 0; for (const d of at) { gap = Math.max(gap, d - prev); prev = d; } gap = Math.max(gap, len - prev);
    LAMPS.perPiste.push({ name: p.name, len: Math.round(len), n: at.length, maxGap: Math.round(gap) });
  }
  LAMPS.piste = LAMPS.list.length;
  for (const b of BUILDINGS) {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), mu = b.w / 2 + 4, mv = b.d / 2 + 4;
    const cand = [];
    for (let u = -mu; u <= mu + 0.01; u += SP_V) for (const v of [-mv, mv]) cand.push([u, v, 0, Math.sign(v)]);
    for (let v = -mv + SP_V; v <= mv - SP_V + 0.01; v += SP_V) for (const u of [-mu, mu]) cand.push([u, v, Math.sign(u), 0]);
    for (const [u, v, nu, nv] of cand) {
      if (b.noTerrace && v > 0 && Math.abs(u - b.noTerrace.uc) < b.noTerrace.W / 2 + 1.5) { rej('terrasse'); continue; }   // S07 : terrasse omise sur téléphone, pas de mât devant la porte
      // local → monde (inverse du test de rectangle)
      const x = b.x + u * c + v * s, z = b.z - u * s + v * c, ox = nu * c + nv * s, oz = -nu * s + nv * c;
      const w = why(x, z, OBS) || (tooClose(x, z, GAP_V) ? 'voisin' : null);
      if (w) { rej(w); continue; }
      addLamp({ x, z, h: H_V, kind: 'village', arm: Math.atan2(ox, oz) });   // le bras vers la rue, dos à la façade
    }
  }
  LAMPS.village = LAMPS.list.length - LAMPS.piste;
}

/** carte d'éclairement sur la neige (2 m), loi en cos / d² depuis la tête de chaque lampadaire, 1 sous un mât */
function lightMap() {
  const t0 = performance.now(), NL = Math.round(WORLD / RES), acc = new Float32Array(NL * NL);
  for (const L of LAMPS.list) {
    const he = L.h * OPT, R = 3 * he, ix0 = Math.max(0, Math.floor((L.hx - R + HALF) / RES)), ix1 = Math.min(NL - 1, Math.ceil((L.hx + R + HALF) / RES));
    const iz0 = Math.max(0, Math.floor((L.hz - R + HALF) / RES)), iz1 = Math.min(NL - 1, Math.ceil((L.hz + R + HALF) / RES)), h2 = he * he;
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const x = -HALF + (ix + 0.5) * RES, z = -HALF + (iz + 0.5) * RES, dx = x - L.hx, dz = z - L.hz, r2 = dx * dx + dz * dz;
      if (r2 > R * R) continue;
      const dy = L.hy - gridH(x, z) + he - L.h; if (dy < 0.5) continue;
      const d2 = dy * dy + r2, E = h2 * dy / (d2 * Math.sqrt(d2)) * (1 - r2 / (R * R));   // 1 sous la tête ; nul au bord
      acc[iz * NL + ix] += E;
    }
  }
  const data = new Uint8Array(NL * NL);
  for (let i = 0; i < data.length; i++) data[i] = Math.min(255, Math.round(acc[i] * 0.5 * 255));
  const tex = new THREE.DataTexture(data, NL, NL, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  LAMP_U.tLamp.value = tex; LAMP_U.uLampBox.value.set(HALF, HALF, 1 / WORLD, 1 / WORLD);
  LAMP_U.uLampCol.value.copy(LAMP_COL).multiplyScalar(LAMP_K);
  LAMPS.mapMs = Math.round(performance.now() - t0);
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,240,215,1)'); r.addColorStop(0.18, 'rgba(255,214,160,0.55)'); r.addColorStop(0.5, 'rgba(255,190,120,0.12)'); r.addColorStop(1, 'rgba(255,180,110,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const HEAD_DAY = new THREE.Color(0x59606a), HEAD_NIGHT = new THREE.Color(1.0, 0.86, 0.62).multiplyScalar(2.4);
/** maillages (2 appels de dessin le jour, 3 la nuit) et carte d'éclairement */
export function buildLamps() {
  if (!LAMPS.list.length) return;
  // mât de 8 m (les lampadaires de rue sont la même pièce à l'échelle 0,6), bras vers +z, platine au pied
  const pole = mergeParts([
    { g: (() => { const g = new THREE.CylinderGeometry(0.075, 0.12, H_P, 7); g.translate(0, H_P / 2, 0); return g; })(), c: '#454b53' },
    { g: (() => { const g = new THREE.BoxGeometry(0.42, 0.16, 0.42); g.translate(0, 0.08, 0); return g; })(), c: '#3a3f46' },
    { g: (() => { const g = new THREE.BoxGeometry(0.07, 0.07, ARM); g.translate(0, H_P - 0.12, ARM / 2); return g; })(), c: '#454b53' },
    { g: (() => { const g = new THREE.BoxGeometry(0.34, 0.12, 0.62); g.translate(0, H_P - 0.06, ARM); return g; })(), c: '#30353b' }]);
  const head = new THREE.BoxGeometry(0.28, 0.03, 0.54); head.translate(0, H_P - 0.135, ARM);   // vitre sous le capot
  const n = LAMPS.list.length, o = new THREE.Object3D();
  const poles = new THREE.InstancedMesh(pole, lambertVC(), n), heads = new THREE.InstancedMesh(head, new THREE.MeshBasicMaterial({ color: HEAD_DAY.clone() }), n);
  LAMPS.list.forEach((L, i) => { const s = L.h / H_P; o.position.set(L.x, L.y, L.z); o.rotation.set(0, L.arm, 0); o.scale.set(s, s, s); o.updateMatrix(); poles.setMatrixAt(i, o.matrix); heads.setMatrixAt(i, o.matrix); });
  for (const m of [poles, heads]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); }
  poles.castShadow = true;
  // halos : un point lumineux par tête, la nuit seulement
  const pos = new Float32Array(n * 3); LAMPS.list.forEach((L, i) => { pos[i * 3] = L.hx; pos[i * 3 + 1] = L.hy - 0.05; pos[i * 3 + 2] = L.hz; });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const glow = new THREE.Points(gg, new THREE.PointsMaterial({ size: 3.2, map: glowTex(), color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  glow.frustumCulled = false; glow.visible = false; scene.add(glow);
  Object.assign(LAMPS, { poles, heads, glow });
  // lumières (ajoutées à la scène la nuit seulement)
  for (let k = 0; k < LAMPS.K; k++) { const l = new THREE.PointLight(LAMP_COL, 0, 3 * H_P, 2); l.castShadow = false; l.userData.lamp = null; LAMPS.lights.push(l); }
  const sp = new THREE.SpotLight(0xf4f6ff, 0, 60, 0.6, 0.55, 1.5); sp.castShadow = false; scene.add(sp.target); LAMPS.spot = sp;
  lightMap();
  NIGHT.hooks.push(applyLamps);
  applyLamps(NIGHT.w);
}

/** après chaque changement d'heure : allumage selon le poids de nuit */
export function applyLamps(w = NIGHT.w) {
  if (!LAMPS.poles) return;
  const f = Math.min(1, Math.max(0, (w - 0.04) * 2.6)); LAMPS.on = f;
  LAMP_U.uLampOn.value = LAMPS.hidden ? 0 : f;
  LAMPS.heads.material.color.copy(HEAD_DAY).lerp(HEAD_NIGHT, f);
  LAMPS.glow.visible = f > 0 && !LAMPS.hidden; LAMPS.glow.material.opacity = f;
  const want = f > 0;
  if (want && !LAMPS.lightsIn) { for (const l of LAMPS.lights) scene.add(l); scene.add(LAMPS.spot); LAMPS.lightsIn = true; LAMPS._t = 0; }
  else if (!want && LAMPS.lightsIn) { for (const l of LAMPS.lights) scene.remove(l); scene.remove(LAMPS.spot); LAMPS.lightsIn = false; }
}

/** masque les lampadaires (garde de jour des vues de référence) */
export function hideLamps(v = true) {
  LAMPS.hidden = v; for (const m of [LAMPS.poles, LAMPS.heads]) if (m) m.visible = !v; applyLamps();
}

const _hp = new THREE.Vector3();
/** chaque image, la nuit : lumières sur les lampadaires les plus proches, frontale sur la tête du joueur */
export function updateLamps(dt, player, head, yaw, focus = player) {
  if (!LAMPS.lightsIn) return;
  LAMPS._t -= dt;
  if (LAMPS._t <= 0) {   // 4 fois par seconde : les K plus proches (dans 90 m)
    LAMPS._t = 0.25;
    const near = [], kx = Math.floor(focus.x / 20), kz = Math.floor(focus.z / 20);
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const l = LAMPS.grid.get((kx + a) + ',' + (kz + b)); if (l) for (const L of l) { const d = Math.hypot(L.hx - focus.x, L.hz - focus.z, L.hy - focus.y); if (d < 90) near.push([d, L]); } }
    near.sort((p, q) => p[0] - q[0]);
    LAMPS.lights.forEach((l, k) => { const e = near[k]; l.userData.lamp = e ? e[1] : null; });
  }
  for (const l of LAMPS.lights) {
    const L = l.userData.lamp;
    if (!L || LAMPS.hidden) { l.intensity = 0; continue; }
    const d = Math.hypot(L.hx - focus.x, L.hz - focus.z, L.hy - focus.y), fade = Math.min(1, Math.max(0, (90 - d) / 30));
    l.position.set(L.hx, L.hy - 0.2, L.hz); l.distance = 3 * L.h; l.intensity = LAMP_K * L.h * L.h * LAMPS.on * fade;
  }
  // frontale : depuis le casque, dans l'axe du skieur, un peu vers le bas
  const sp = LAMPS.spot;
  if (head) head.getWorldPosition(_hp); else _hp.set(player.x, player.y + 1.7, player.z);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  sp.position.set(_hp.x + fx * 0.18, _hp.y + 0.08, _hp.z + fz * 0.18);
  sp.target.position.set(_hp.x + fx * 14, _hp.y - 3.4, _hp.z + fz * 14); sp.target.updateMatrixWorld();
  sp.intensity = LAMPS.headlamp ? 260 : 0;
}

export function toggleHeadlamp(v = !LAMPS.headlamp) { LAMPS.headlamp = v; return v; }
