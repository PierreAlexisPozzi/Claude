// @ts-nocheck — module S10, lot 2
/* S10, lot 2 : routes revêtues et parkings de la station, d'après la BD TOPO de l'IGN, OpenStreetMap et la photo aérienne,
   préparés hors ligne (tools/routes.py) dans assets/routes.json. Aspect seulement : relief, glisse, sons, collisions et
   chemins ne changent pas, sauf les arbres et rochers qui tombaient sur une chaussée ou un parking.
   - Peinture : une carte de distances au pas de 2 m, lue par le nuanceur du relief (materials.ts) ; le bord est une droite
     dans la carte, donc net de près, et la carte moyennée (mipmaps) donne la part de route d'un pixel lointain : ni escalier
     ni scintillement, et aucun appel de dessin de plus.
   - Pistes prioritaires : la chaussée s'efface en fondu avant la zone damée (3 m de marge), les lignes de téléski, les
     embarquements et les arrivées ; rien non plus dans un bâtiment, sous une terrasse, sur un pont ou dans un tunnel.
   - Bourrelets de chasse-neige : 0,2 à 0,34 m, dans la matière du relief, un seul maillage dont seuls les carreaux proches
     sont dessinés ; interrompus aux carrefours, aux parkings, devant les portes, sur les trajets des piétons et aux pistes.
   Aucun tirage du générateur partagé : tout est calculé à partir des positions. */
import * as THREE from 'three';
import { BUILDINGS, FURN, rocks } from './assembly';
import { POOLS } from './batch';
import { DECKS } from './buildings';
import { IS_TOUCH, clamp } from './core';
import { DOORS } from './doors';
import { LAMPS } from './lamps';
import { sunAt, terrainMat } from './materials';
import { ZERO_M } from './npcs';
import { LIFTS, PISTES, ZN, ZR, zoneAt, zoneGrid } from './pistes';
import { TERRAIN_LAYER, scene } from './render';
import { ROAD_D, ROAD_L, ROAD_U } from './route-uniforms';
import { ADDED, addedHit, hideDecor, inAdded } from './station-ajouts';
import { HALF, WORLD, gridH, trees } from './terrain';
import { WALK } from './walkers';
import { ASSET_DATA, PLAGNE } from './world-data';

const RES = 2, NR = 1400, KD = 127 / ROAD_D, KL = 127 / ROAD_L;
const KEEP = 3 + 1.5 * RES, FADE = 11, QUAY = 6 + RES;   // marge sous la neige damée (3 m, plus la maille de la carte), longueur du fondu, marge des quais
export const ROADS = {
  axes: [] as any[], lots: [] as any[], data: null as Uint8Array | null, on: false, ms: 0, mapMs: 0,
  gone: { trees: 0, rocks: 0, furniture: 0, lamps: 0, lampsMoved: 0 }, moved: [] as any[], banks: null as any, sections: 0,
};

const points = (q) => { const P = [[q[0] / 10, q[1] / 10]]; let x = q[0], z = q[1]; for (let i = 2; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; P.push([x / 10, z / 10]); } return P; };
/** lecture du fichier (avant la carte de la station, qui dessine les routes sous les pistes) */
export function loadRoads() {
  const D = ASSET_DATA['routes.json']; ROADS.axes.length = ROADS.lots.length = 0;
  if (!PLAGNE || !D || !Array.isArray(D.routes)) return;
  for (const [w, pos, q] of D.routes) ROADS.axes.push({ hw: w / 20, pos, P: points(q) });   // pos : 0 au sol, 1 pont, −1 tunnel
  for (const [id, ...rings] of D.parkings) ROADS.lots.push({ id, rings: rings.map(points) });
}

/** distance signée à un rectangle (négative dedans), moins m */
const inRect = (x, z, b, w, d, m) => { const dx = x - (b.x ?? b.cx), dz = z - (b.z ?? b.cz), c = Math.cos(b.rot), s = Math.sin(b.rot); return Math.max(Math.abs(dx * c - dz * s) - w / 2, Math.abs(dx * s + dz * c) - d / 2) - m; };
/** cases de la carte à moins de R d'un segment : f(indice, distance, écart signé à l'axe) */
function along(ax, az, bx, bz, R, f) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2), c = (v) => (v + HALF) / RES - 0.5;
  const i0 = Math.max(0, Math.ceil(c(Math.min(ax, bx) - R))), i1 = Math.min(NR - 1, Math.floor(c(Math.max(ax, bx) + R))), j0 = Math.max(0, Math.ceil(c(Math.min(az, bz) - R))), j1 = Math.min(NR - 1, Math.floor(c(Math.max(az, bz) + R)));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = (i + 0.5) * RES - HALF - ax, z = (j + 0.5) * RES - HALF - az, t = clamp((x * dx + z * dz) / l2, 0, 1), u = x - dx * t, v = z - dz * t, d = Math.sqrt(u * u + v * v);
    if (d < R) f(j * NR + i, d, (x * dz - z * dx) / l);
  }
}

/** rangement par carreaux de 32 m : [x, z, rayon d'effet, objet] → objets dont l'effet peut toucher un point */
function nearBy(items) {
  const g = new Map(), none = [];
  for (const [x, z, r, o] of items) for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) { const k = i * 1024 + j; let l = g.get(k); if (!l) g.set(k, (l = [])); l.push(o); }
  return (x, z) => g.get(Math.floor(x / 32) * 1024 + Math.floor(z / 32)) || none;
}
const boxes = (m) => nearBy([...BUILDINGS.map((b) => [b.x, b.z, Math.hypot(b.w, b.d) / 2 + m, [b, b.w, b.d, 0.4]]), ...DECKS.map((t) => [t.cx, t.cz, Math.hypot(t.W, t.D) / 2 + m, [t, t.W, t.D, 0.4]])]);

/** distance signée au contour d'un bâtiment ajouté (négative dedans) */
const toAdded = (x, z, p) => { let d = 1e9; for (const q of p.edges) { const t = clamp((x - q.ax) * q.ux + (z - q.az) * q.uz, 0, q.L); d = Math.min(d, Math.hypot(x - q.ax - q.ux * t, z - q.az - q.uz * t)); } return inAdded(p, x, z) ? -d : d; };

/** carte des distances (au bord de la chaussée, au bord du parking), du fondu et de l'écart à l'axe */
function buildField() {
  const n = NR * NR, road = new Float32Array(n), lot = new Float32Array(n), lat = new Float32Array(n), off = new Float32Array(n), seen = new Uint8Array(n), used = [];
  const touch = (k) => { if (!seen[k]) { seen[k] = 1; road[k] = lot[k] = -ROAD_D; off[k] = 98; used.push(k); } };   // seules les cases proches d'une route sont préparées
  for (const A of ROADS.axes) if (!A.pos) for (let i = 0; i + 1 < A.P.length; i++) along(...A.P[i], ...A.P[i + 1], A.hw + ROAD_D, (k, d, s) => { const v = A.hw - d; touch(k); if (v > road[k]) { road[k] = v; lat[k] = s; } });
  for (const L of ROADS.lots) {
    const cells = new Map();   // distance au contour, puis dedans ou dehors
    for (const R of L.rings) R.forEach((a, i) => { const b = R[(i + 1) % R.length]; along(...a, ...b, ROAD_D + 1, (k, d) => { const o = cells.get(k); if (o === undefined || d < o) cells.set(k, d); }); });
    let z0 = 1e9, z1 = -1e9; for (const p of L.rings[0]) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const inside = new Set();
    for (let j = Math.max(0, Math.floor((z0 + HALF) / RES)); j <= Math.min(NR - 1, Math.ceil((z1 + HALF) / RES)); j++) {
      const z = (j + 0.5) * RES - HALF, X = [];
      for (const R of L.rings) R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if ((a[1] > z) !== (b[1] > z)) X.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); });
      X.sort((a, b) => a - b);
      for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] + HALF) / RES - 0.5)); i <= Math.min(NR - 1, Math.floor((X[k + 1] + HALF) / RES - 0.5)); i++) inside.add(j * NR + i);
    }
    for (const k of inside) { touch(k); lot[k] = Math.max(lot[k], Math.min(ROAD_D, cells.get(k) ?? ROAD_D)); }
    for (const [k, d] of cells) if (!inside.has(k)) { touch(k); lot[k] = Math.max(lot[k], -d); }
  }
  // ce qui efface la chaussée : off = distance à la neige damée (zone des pistes), aux lignes de téléski, aux quais, aux ponts et tunnels, moins leur marge
  const less = (k, d) => { if (seen[k] && d < off[k]) off[k] = d; }, R = KEEP + FADE;
  for (const L of LIFTS) {
    if (L.type === 'tbar') along(L.B.x, L.B.z, L.T.x, L.T.z, 5 + R, (k, d) => less(k, d - 5 - KEEP));
    const o = L.out || L.exit; for (const [x, z] of [[L.board.x, L.board.z], [o[0], o[1]], L.exit]) along(x, z, x, z, QUAY + FADE, (k, d) => less(k, (d - QUAY) * 1.5));
  }
  for (const p of PISTES) if (p.hidden) { const S = p.samples, w = p.w / 2; for (let i = 0; i + 1 < S.length; i++) along(S[i].x, S[i].z, S[i + 1].x, S[i + 1].z, w + R, (k, d) => less(k, d - w - KEEP)); }
  for (const A of ROADS.axes) if (A.pos) for (let i = 0; i + 1 < A.P.length; i++) along(...A.P[i], ...A.P[i + 1], A.hw + 1 + FADE, (k, d) => less(k, (d - A.hw - 1) * 3));
  const c = Math.ceil(R / ZR), box = boxes(ROAD_D + 1), added = nearBy(ADDED.list.map((p) => [p.x, p.z, p.R + ROAD_D + 1, p])), W = ZN + 1, sum = new Int32Array(W * W);   // sum : nombre de cases de piste dans un rectangle, pour ne chercher qu'à côté d'une piste
  for (let j = 0; j < ZN; j++) for (let i = 0, s = 0; i < ZN; i++) { s += zoneGrid[j * ZN + i] >= 0 ? 1 : 0; sum[(j + 1) * W + i + 1] = sum[j * W + i + 1] + s; }
  for (const k of used) {
    const x = (k % NR + 0.5) * RES - HALF, z = (Math.floor(k / NR) + 0.5) * RES - HALF, ix = Math.floor((x + HALF) / ZR), iz = Math.floor((z + HALF) / ZR); let m = off[k];
    const a0 = Math.max(0, ix - c), a1 = Math.min(ZN - 1, ix + c), b0 = Math.max(0, iz - c), b1 = Math.min(ZN - 1, iz + c);
    if (m > -KEEP && sum[(b1 + 1) * W + a1 + 1] - sum[b0 * W + a1 + 1] - sum[(b1 + 1) * W + a0] + sum[b0 * W + a0]) for (let cz = b0; cz <= b1; cz++) for (let cx = a0; cx <= a1; cx++) {
      if (zoneGrid[cz * ZN + cx] < 0) continue;
      const x0 = cx * ZR - HALF, z0 = cz * ZR - HALF;
      const u = Math.max(0, x0 - x, x - x0 - ZR), v = Math.max(0, z0 - z, z - z0 - ZR), d = Math.sqrt(u * u + v * v) - KEEP; if (d < m) m = d;
    }
    off[k] = m;
    // bâtiments, terrasses : la chaussée s'arrête au mur
    if (road[k] <= -ROAD_D && lot[k] <= -ROAD_D) continue;
    let e = ROAD_D; for (const [b, w, d, m] of box(x, z)) e = Math.min(e, inRect(x, z, b, w, d, m));
    for (const b of added(x, z)) if (Math.hypot(x - b.x, z - b.z) < b.R + ROAD_D + 0.5) e = Math.min(e, toAdded(x, z, b) - 0.4);   // 0,4 m du mur : la carte interpolée arrondit les angles
    road[k] = Math.max(-ROAD_D, Math.min(road[k], e)); lot[k] = Math.max(-ROAD_D, Math.min(lot[k], e));
  }
  // angles des murs : entre quatre cases dehors, la carte interpolée passerait sur l'angle ; ces cases baissent de ce qui dépasse
  const corner = (x, z) => {
    const u = (x + HALF) / RES - 0.5, v = (z + HALF) / RES - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NR + i; if (i < 0 || j < 0 || i > NR - 2 || j > NR - 2) return;
    touch(k); touch(k + 1); touch(k + NR); touch(k + NR + 1);
    for (const F of [road, lot]) { const over = (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + NR] * (1 - a) + F[k + NR + 1] * a) * b + 0.2; if (over > 0) for (const q of [k, k + 1, k + NR, k + NR + 1]) F[q] = Math.max(-ROAD_D, F[q] - over); }
  };
  for (const b of BUILDINGS) { const c = Math.cos(b.rot), q = Math.sin(b.rot); for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const lx = u * b.w / 2, lz = v * b.d / 2; corner(b.x + lx * c + lz * q, b.z - lx * q + lz * c); } }
  for (const p of ADDED.list) for (const [x, z] of p.pts) corner(x, z);
  const D = new Uint8Array(n * 4); new Uint32Array(D.buffer).fill(new Uint32Array(new Uint8Array([1, 1, 255, 128]).buffer)[0]);   // hors de portée : distance −4, fondu à 1 (sans effet)
  for (const k of used) { D[k * 4] = Math.round(128 + clamp(road[k], -ROAD_D, ROAD_D) * KD); D[k * 4 + 1] = Math.round(128 + clamp(lot[k], -ROAD_D, ROAD_D) * KD); D[k * 4 + 2] = Math.round(255 * clamp(off[k] / FADE, 0, 1)); D[k * 4 + 3] = Math.round(128 + clamp(lat[k], -ROAD_L, ROAD_L) * KL); }
  return D;
}

/** la carte en un point, lue comme le nuanceur (interpolée) : distance au bord de la chaussée, du parking, fondu */
export function roadAt(x, z) {
  const D = ROADS.data; if (!D) return { road: -ROAD_D, lot: -ROAD_D, fade: 0, lotFade: 0 };
  const u = clamp((x + HALF) / RES - 0.5, 0, NR - 1.001), v = clamp((z + HALF) / RES - 0.5, 0, NR - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * NR + i) * 4, m = NR * 4;
  const g = (c) => (D[k + c] * (1 - a) + D[k + 4 + c] * a) * (1 - b) + (D[k + m + c] * (1 - a) + D[k + m + 4 + c] * a) * b;
  const f = g(2) / 255; return { road: (g(0) - 128) / KD, lot: (g(1) - 128) / KD, fade: f, lotFade: Math.min(1, f * 2) };
}
/** peint ? (à m mètres près du bord) */
export function onRoad(x, z, m = 0) { const q = roadAt(x, z); return q.fade > 0 && Math.max(q.road, q.lot) > -m; }

/** quand tout le reste est en place : carte, décor pris sur la chaussée, bourrelets */
export function openRoads() {
  if (!ROADS.axes.length) return;
  const t0 = performance.now(), D = (ROADS.data = buildField());
  const t = new THREE.DataTexture(D, NR, NR); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  ROAD_U.tRoad.value = t; ROAD_U.uRoadBox.value.set(HALF, HALF, 1 / WORLD, 1 / WORLD); ROADS.on = true;
  ROADS.mapMs = Math.round(performance.now() - t0);
  // arbres (tronc à moins de 1,5 m du bord) et rochers : retirés après coup, le reste de la forêt ne bouge pas
  const T = new Set(), K = new Set();
  for (let i = 0; i < trees.x.length; i++) if (onRoad(trees.x[i], trees.z[i], 1.5)) T.add(i);
  for (let i = 0; i < rocks.x.length; i++) { const m = rocks.mat, o = i * 16; if (onRoad(rocks.x[i], rocks.z[i], Math.min(3.5, Math.max(Math.hypot(m[o], m[o + 1], m[o + 2]), Math.hypot(m[o + 8], m[o + 9], m[o + 10]))))) K.add(i); }
  hideDecor(T, K); ROADS.gone.trees = T.size; ROADS.gone.rocks = K.size;
  // bancs, bacs, poubelles… au milieu d'une chaussée : masqués, comme ceux pris dans un mur (station-ajouts.ts)
  for (const f of FURN) { const c = f.userData.c, q = roadAt(c.x, c.z); if (f.userData.radius <= 6 && !f.userData.gone && q.fade > 0 && q.road > -0.3) { f.userData.gone = true; POOLS.furniture.show(f.userData.h, false); ROADS.gone.furniture++; } }
  moveLamps(); buildBanks();
  ROADS.ms = Math.round(performance.now() - t0);
}

/** lampadaires au milieu de la chaussée : dessinés au bord le plus proche (la liste, donc la carte d'éclairement, ne change pas), ou masqués */
function moveLamps() {
  if (!LAMPS.poles) return;
  const M = new THREE.Matrix4(), g = LAMPS.glow.geometry.attributes.position; let n = 0;
  LAMPS.list.forEach((L, i) => {
    const q = roadAt(L.x, L.z); if (q.fade <= 0 || q.road < -0.25) return;
    LAMPS.poles.getMatrixAt(i, M); if (!M.elements[0] && !M.elements[2]) return;   // déjà masqué par un bâtiment ajouté
    let best = null;
    for (let r = 1; r < 9 && !best; r += 0.5) for (let a = 0; a < 16; a++) {
      const x = L.x + Math.cos(a * Math.PI / 8) * r, z = L.z + Math.sin(a * Math.PI / 8) * r, p = roadAt(x, z);
      if (p.road > -0.7 || p.road < -2.5 || p.lot > -0.5 || zoneAt(x, z) >= 0 || addedHit(x, z, 0.8) || BUILDINGS.some((b) => Math.abs(b.x - x) < 80 && Math.abs(b.z - z) < 80 && inRect(x, z, b, b.w, b.d, 0.8) < 0) || DECKS.some((b) => inRect(x, z, b, b.W, b.D, 0.8) < 0) || DOORS.some((d) => Math.hypot(d.x - x, d.z - z) < 3)) continue;
      best = [x, z]; break;
    }
    n++;
    if (!best) { LAMPS.poles.setMatrixAt(i, ZERO_M); LAMPS.heads.setMatrixAt(i, ZERO_M); g.setY(i, -9999); ROADS.gone.lamps++; return; }
    const y = gridH(best[0], best[1]) - 0.15, dx = best[0] - L.x, dy = y - L.y, dz = best[1] - L.z;
    M.elements[12] += dx; M.elements[13] += dy; M.elements[14] += dz; LAMPS.poles.setMatrixAt(i, M); LAMPS.heads.setMatrixAt(i, M);
    L.hx += dx; L.hy += dy; L.hz += dz; g.setXYZ(i, L.hx, L.hy - 0.05, L.hz); ROADS.gone.lampsMoved++; ROADS.moved.push(i);
  });
  if (n) LAMPS.poles.instanceMatrix.needsUpdate = LAMPS.heads.instanceMatrix.needsUpdate = g.needsUpdate = true;
}

/* ---- bourrelets ---- */
const BANK = { step: IS_TOUCH ? 3 : 2, tile: 56, R: IS_TOUCH ? 80 : 130, sec: IS_TOUCH ? [[-0.12, -0.1], [0.5, 1], [1.35, -0.14]] : [[-0.12, -0.1], [0.22, 0.7], [0.55, 1], [0.95, 0.5], [1.5, -0.14]] };   // coupe : écart au bord, part de la hauteur (négatif : enterré, en mètres)
const wave = (s, k) => 0.5 + 0.5 * Math.sin(s * 0.31 + k * 1.7) * Math.sin(s * 0.113 + k * 0.6 + 1.3);
function buildBanks() {
  const doors = nearBy(DOORS.map((d) => [d.x, d.z, 4]).concat(BUILDINGS.flatMap((b) => (b.shopList || []).map((q) => [q.x, q.z, 3.5])), LIFTS.flatMap((L) => [[L.board.x, L.board.z, 9], [L.exit[0], L.exit[1], 9]])).map((q) => [...q, q])), box = boxes(3);
  const ways = WALK.peds.flatMap((p) => (p.route || []).slice(1).map((q, i) => [p.route[i], q]));
  const free = (x, z) => {   // un bourrelet peut-il tenir là ? (milieu du bourrelet)
    const q = roadAt(x, z); if (q.road > -0.22 || q.lot > -1.1 || q.fade < 0.75) return false;
    for (const [dx, dz, r] of doors(x, z)) if (Math.abs(dx - x) < r && Math.abs(dz - z) < r) return false;
    for (const [a, b] of ways) { const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1); if (Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) < 1.8) return false; }
    if (addedHit(x, z, 1.1)) return false;
    for (const [b, w, d] of box(x, z)) if (inRect(x, z, b, w, d, 1.1) < 0) return false;
    return Math.hypot(gridH(x + 1, z) - gridH(x - 1, z), gridH(x, z + 1) - gridH(x, z - 1)) < 1.7;
  };
  const pos = [], sun = [], tiles = new Map(), C = BANK.sec, m = C.length; let k = 0;
  for (const A of ROADS.axes) {
    if (A.pos) continue;
    // l'axe, échantillonné à pas régulier, puis décalé de chaque côté de la demi-chaussée
    const S = []; let acc = 0; const P = A.P;
    for (let i = 0; i + 1 < P.length; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz); for (; acc < l; acc += BANK.step) S.push([P[i][0] + dx * acc / l, P[i][1] + dz * acc / l]); acc -= l; }
    S.push(P[P.length - 1]); if (S.length < 5) continue;
    for (const sd of [-1, 1]) {
      const N = S.map((_, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l * sd, -(b[0] - a[0]) / l * sd]; });
      const ok = S.map((p, i) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < HALF - 12 && roadAt(p[0] + N[i][0] * (A.hw + 0.16), p[1] + N[i][1] * (A.hw + 0.16)).road < -0.02 && free(p[0] + N[i][0] * (A.hw + 0.55), p[1] + N[i][1] * (A.hw + 0.55))), at = (i) => ok[clamp(i, 0, ok.length - 1)];
      let prev = -1;
      for (let i = 0; i < S.length; i++) {
        const w = at(i) ? (at(i - 1) && at(i + 1) ? (at(i - 2) && at(i + 2) ? 1 : 0.7) : 0.05) : 0; if (!w) { prev = -1; continue; }   // bouts en pointe
        const s = i * BANK.step + A.P[0][0], h = (0.2 + 0.14 * wave(s, sd)) * w, wob = 0.12 * (wave(s * 2.3, sd + 3) - 0.5);
        const base = pos.length / 3;
        for (const [u, v] of C) { const o = A.hw + u + (u > 0 ? wob : 0), x = S[i][0] + N[i][0] * o, z = S[i][1] + N[i][1] * o; pos.push(x, gridH(x, z) + (v < 0 ? v : h * v), z); sun.push(sunAt(x, z)); }
        if (prev >= 0) {
          const key = Math.floor((S[i][0] + HALF) / BANK.tile) * 64 + Math.floor((S[i][1] + HALF) / BANK.tile); let t = tiles.get(key); if (!t) tiles.set(key, (t = []));
          for (let c = 0; c + 1 < m; c++) { const a = prev + c, b = a + 1, d = base + c, e = d + 1; sd > 0 ? t.push(a, d, b, b, d, e) : t.push(a, b, d, b, e, d); }
        }
        prev = base; k++;
      }
    }
  }
  if (!tiles.size) return;
  const n = pos.length / 3, g = new THREE.BufferGeometry(), fill = (v, c) => { const a = new Uint8Array(n * c); for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) a[i * c + j] = v[j]; return new THREE.BufferAttribute(a, c, true); };
  let max = 0; const all = []; for (const t of tiles.values()) { max += t.length; for (const i of t) all.push(i); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(all), 1)); g.computeVertexNormals();
  g.setAttribute('color', fill([240, 244, 250], 3)); g.setAttribute('aSnow', fill([0, 70, 185, 0], 4)); g.setAttribute('aDir', fill([0], 1)); g.setAttribute('aIce', fill([0], 1)); g.setAttribute('aSun', new THREE.BufferAttribute(new Float32Array(sun), 1));
  g.index.setUsage(THREE.DynamicDrawUsage); g.setDrawRange(0, 0);
  const M = new THREE.Mesh(g, terrainMat); M.receiveShadow = true; M.castShadow = false; M.frustumCulled = false; M.layers.set(TERRAIN_LAYER); M.visible = false; M.matrixAutoUpdate = false; scene.add(M);
  for (const [key, t] of tiles) tiles.set(key, new Uint32Array(t));
  ROADS.banks = { mesh: M, tiles, last: '', tris: max / 3 }; ROADS.sections = k;
}
/** carreaux de bourrelets autour de la caméra : l'index du maillage n'est réécrit que si la caméra change de carreau */
export function updateNearRoads(cam) {
  const B = ROADS.banks; if (!B) return;
  const ix = Math.floor((cam.x + HALF) / BANK.tile), iz = Math.floor((cam.z + HALF) / BANK.tile), key = ix + ',' + iz; if (key === B.last) return;
  B.last = key; const r = Math.ceil(BANK.R / BANK.tile), idx = B.mesh.geometry.index; let n = 0;
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    if (iz + b < 0 || iz + b > 63 || Math.hypot(Math.max(0, Math.abs(a) - 0.5), Math.max(0, Math.abs(b) - 0.5)) * BANK.tile > BANK.R) continue;
    const t = B.tiles.get((ix + a) * 64 + iz + b); if (t) { idx.array.set(t, n); n += t.length; }
  }
  idx.clearUpdateRanges(); if (n) { idx.addUpdateRange(0, n); idx.needsUpdate = true; }
  B.mesh.geometry.setDrawRange(0, n); B.mesh.visible = n > 0;
}

/** routes et parkings sur la carte de la station (sous les pistes) ; tp : monde → image */
export function drawRoads(g, tp, S) {
  if (!ROADS.axes.length) return;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = 'rgba(122,132,146,.55)';
  for (const L of ROADS.lots) { g.beginPath(); for (const R of L.rings) { R.forEach((p, i) => { const [x, y] = tp(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); } g.fill('evenodd'); }
  g.strokeStyle = 'rgb(116,126,140)';
  for (const A of ROADS.axes) { if (A.pos < 0) continue; g.lineWidth = Math.max(1.3, 2 * A.hw / WORLD * S * 1.3); g.beginPath(); A.P.forEach((p, i) => { const [x, y] = tp(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
  g.restore();
}
