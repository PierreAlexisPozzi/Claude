// @ts-nocheck — module S10, lot 3
/* S10, lot 3 : voitures garées. Les rangées (place, sens, pas) sont levées sur la photo aérienne de l'IGN (tools/voitures.py, assets/voitures.json) ;
   la photo est d'été : le remplissage, les modèles, les couleurs et la neige sont un choix du jeu, tirés d'un générateur propre au lot (graine fixe).
   - Placement, une fois tout le reste en place : la voiture cède toujours la place (pistes, remontées, portes, commerces, trajets des piétons, terrasses,
     bâtiments, chaussée, arbres, mobilier, pente de plus de 12 %). Rien d'existant ne bouge.
   - Dessin : un seul maillage groupé (BatchedMesh) pour toutes les voitures, vitres, roues, neige et ombre de contact comprises : un appel dans l'image,
     un par carte d'ombre sur ordinateur, aucun sur téléphone. Trois niveaux de détail selon la distance, rien au-delà de la portée.
   - Collisions : une grille à part, comme les bâtiments ajoutés (la liste des obstacles ne change pas). Les couloirs trop étroits pour passer sont fermés. */
import * as THREE from 'three';
import { BUILDINGS, FURN } from './assembly';
import { DECKS } from './buildings';
import { cannons } from './cannons';
import { IS_TOUCH, clamp } from './core';
import { DOORS } from './doors';
import { snowAcc } from './batch';
import { LAMPS } from './lamps';
import { grainHook, pbr } from './materials';
import { GATE_MAT } from './chronos';
import { FREE_LINES, npcs } from './npcs';
import { PEOPLE } from './people';
import { LIFTS } from './pistes';
import { scene } from './render';
import { ROADS, roadAt } from './routes';
import { addedHit } from './station-ajouts';
import { TC, HALF, gridH, mulberry32, obstacles, trees } from './terrain';
import { sled } from './vehicles';
import { EXTRAS, MODELS, carGeometry, carSteps, dropBodies, extraGeometry, roofY, wheelsOf } from './voitures-modeles';
import { WALK } from './walkers';
import { ASSET_DATA, PLAGNE } from './world-data';

export const CARS = { list: [] as any[], rows: [] as any[], places: 0, refus: {} as Record<string, number>, grid: new Map(), rects: [] as any[], mesh: null as any, on: false, ms: 0, geoMs: 0, shown: [0, 0, 0] };
export const CAR_M = 0.35;   // marge de collision autour de la tôle
const G = 16, CG = 5, key = (ix, iz) => (ix + 512) * 1024 + iz + 512, SEED = 310328, PASS = 0.7;
const VIEW = IS_TOUCH ? { near: 20, n: 8, mid: 62, far: 230 } : { near: 22, n: 10, mid: 75, far: 480 };   // rayons des niveaux de détail ; n : voitures détaillées au plus

/* peintures courantes : couleur, part */
const PAINTS = [['#eceeee', 0.27], ['#9ba0a4', 0.17], ['#50555a', 0.17], ['#121417', 0.17], ['#1d3557', 0.08], ['#8c1a1c', 0.06], ['#31556f', 0.04], ['#6d6a5b', 0.04]];

/** une place : centre, cap (avant de la voiture), rang */
function carPlaces() {
  const D = ASSET_DATA['voitures.json']; CARS.rows.length = 0; const out = [];
  if (!PLAGNE || !D || !Array.isArray(D.rangees)) return out;
  D.rangees.forEach(([lot, x0, z0, x1, z1, n, file, biais], r) => {
    const R = { lot, a: [x0 / 10, z0 / 10], b: [x1 / 10, z1 / 10], n, file, ang: Math.atan2(z1 - z0, x1 - x0) + (file ? 0 : Math.PI / 2) + biais * Math.PI / 180, ok: 0, why: {} }; CARS.rows.push(R);
    for (let i = 0; i < n; i++) { const t = i / (n - 1); out.push({ r, i, lot, file, x: R.a[0] + (R.b[0] - R.a[0]) * t, z: R.a[1] + (R.b[1] - R.a[1]) * t, ang: R.ang }); }
  });
  return out;
}

/** distance d'un point à un rectangle (négative dedans) */
const toRect = (x, z, cx, cz, rot, w, d) => { const dx = x - cx, dz = z - cz, c = Math.cos(rot), s = Math.sin(rot), u = Math.abs(dx * c - dz * s) - w / 2, v = Math.abs(dx * s + dz * c) - d / 2; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); };
const toSeg = (x, z, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t); };
/** pourtour d'une voiture, un point tous les 60 cm environ, et son centre */
function outline(x, z, ang, L, W) {
  const c = Math.cos(ang), s = Math.sin(ang), P = [[x, z]], n = Math.ceil(L / 0.6), m = 3;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (!i || i === n || !j || j === m) { const u = (i / n - 0.5) * L, v = (j / m - 0.5) * W; P.push([x + c * u - s * v, z + s * u + c * v]); }
  return P;
}

/** ce qu'une voiture ne doit pas gêner, une fois pour toutes */
function rules() {
  const pts = [];   // [x, z, distance, raison]
  for (const d of DOORS) pts.push([d.x, d.z, 4.1, 'porte']);
  for (const b of BUILDINGS) for (const q of b.shopList || []) pts.push([q.x, q.z, 4.1, 'commerce']);
  for (const L of LIFTS) { const o = L.out || L.exit; for (const [x, z] of [[L.board.x, L.board.z], [L.exit[0], L.exit[1]], [o[0], o[1]]]) pts.push([x, z, 10.2, 'remontée']); pts.push([L.board.x - L.dir.x * 7, L.board.z - L.dir.z * 7, 10.2, 'réapparition'], [L.B.x, L.B.z, 9, 'remontée'], [L.T.x, L.T.z, 9, 'remontée']); }
  for (const p of PEOPLE) if (p.n) pts.push([p.n.x, p.n.z, 2.6, 'personnage']);
  for (const p of npcs) if (p.mode !== 'ski' && p.mode !== 'lift' && !p.route) pts.push([p.x, p.z, 1.6, 'personnage']);
  for (const p of WALK.waiters) if (p.x !== undefined) pts.push([p.x, p.z, 1.6, 'personnage']);
  pts.push([sled.x, sled.z, 5, 'motoneige']);
  for (const c of cannons) pts.push([c.x, c.z, 2, 'canon']);
  for (const o of obstacles) pts.push([o.x, o.z, o.r + 0.8, 'obstacle']);
  for (const f of FURN) if (!f.userData.gone) pts.push([f.userData.c.x, f.userData.c.z, Math.min(f.userData.radius, 2.2), 'mobilier']);
  const M = new THREE.Matrix4(); LAMPS.list.forEach((l, i) => { let x = l.x, z = l.z; if (LAMPS.poles) { LAMPS.poles.getMatrixAt(i, M); if (!M.elements[5]) return; x = M.elements[12]; z = M.elements[14]; } pts.push([x, z, 0.75, 'lampadaire']); });
  const ways = WALK.peds.flatMap((p) => (p.route || []).slice(1).map((q, i) => [p.route[i], q, 2.1])), drags = LIFTS.filter((L) => L.type === 'tbar').map((L) => [[L.B.x, L.B.z], [L.T.x, L.T.z]]);
  for (const l of FREE_LINES) for (let i = 4; i < l.samples.length + 3; i += 4) { const a = l.samples[i - 4], b = l.samples[Math.min(i, l.samples.length - 1)]; ways.push([[a.x, a.z], [b.x, b.z], 3.2]); }   // skieurs hors-piste
  const cell = new Map(); for (const p of pts) { const r = p[2] + 3.5; for (let i = Math.floor((p[0] - r) / G); i <= Math.floor((p[0] + r) / G); i++) for (let j = Math.floor((p[1] - r) / G); j <= Math.floor((p[1] + r) / G); j++) { const k = key(i, j); let l = cell.get(k); if (!l) cell.set(k, (l = [])); l.push(p); } }
  const wcell = new Map(); for (const w of ways) { const [a, b, m] = w, e = m + 3.5; for (let i = Math.floor((Math.min(a[0], b[0]) - e) / G); i <= Math.floor((Math.max(a[0], b[0]) + e) / G); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - e) / G); j <= Math.floor((Math.max(a[1], b[1]) + e) / G); j++) { const k = key(i, j); let l = wcell.get(k); if (!l) wcell.set(k, (l = [])); l.push(w); } }
  const bcell = new Map(); for (const b of [...BUILDINGS.map((b) => [b.x, b.z, b.rot, b.w, b.d, 'bâtiment']), ...DECKS.map((t) => [t.cx, t.cz, t.rot, t.W, t.D, 'terrasse'])]) { const e = Math.hypot(b[3], b[4]) / 2 + 4.5; for (let i = Math.floor((b[0] - e) / G); i <= Math.floor((b[0] + e) / G); i++) for (let j = Math.floor((b[1] - e) / G); j <= Math.floor((b[1] + e) / G); j++) { const k = key(i, j); let l = bcell.get(k); if (!l) bcell.set(k, (l = [])); l.push(b); } }
  return { cell, wcell, bcell, drags };
}
/** raison du refus d'une place, ou null */
function refuse(p, S, K, A) {
  const P = outline(p.x, p.z, p.ang, S.L, S.W);
  if (Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF - 8) return 'hors domaine';
  // surface peinte : hors du fondu des pistes (lotFade = 1 : à plus de 11 m d'une zone damée), dans un parking ou, pour une file relevée le long d'une rue, au bord de la chaussée
  for (let i = 0; i < P.length; i++) { const [x, z] = P[i], q = roadAt(x, z); if (q.lotFade < 1) return 'non peint'; if (p.lot ? q.lot < (i ? -0.5 : 0.2) && q.road < 0 : Math.max(q.road, q.lot) < -0.5) return 'non peint'; if (!p.file && q.road > 0.28) return 'chaussée'; }
  const l = K.cell.get(key(Math.floor(p.x / G), Math.floor(p.z / G))) || [], rot = -p.ang;
  for (const q of l) if (toRect(q[0], q[1], p.x, p.z, rot, S.L, S.W) < q[2]) return q[3];
  for (const [a, b, m] of K.wcell.get(key(Math.floor(p.x / G), Math.floor(p.z / G))) || []) for (const [x, z] of P) if (toSeg(x, z, a, b) < m) return 'trajet';
  for (const [a, b] of K.drags) for (const [x, z] of P) if (toSeg(x, z, a, b) < 8) return 'téléski';
  for (const b of K.bcell.get(key(Math.floor(p.x / G), Math.floor(p.z / G))) || []) for (const [x, z] of P) if (toRect(x, z, b[0], b[1], b[2], b[3], b[4]) < 0.9) return b[5];
  for (const [x, z] of P) if (addedHit(x, z, 0.9)) return 'bâtiment';
  const cx = Math.floor((p.x + HALF) / TC), cz = Math.floor((p.z + HALF) / TC);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of trees.grid.get(cx + a + (cz + b) * 1000) || []) if (toRect(trees.x[i], trees.z[i], p.x, p.z, rot, S.L, S.W) < 0.5 * trees.s[i] + 0.3) return 'arbre';
  const g = seat(p.x, p.z, p.ang, S); if (g.slope > 0.12) return 'pente'; if (g.gap > 0.1) return 'sol bombé';
  for (const o of A) if (Math.abs(o.x - p.x) < 7 && Math.abs(o.z - p.z) < 7 && overlap(p.x, p.z, p.ang, S.L + 0.24, S.W + 0.24, o.x, o.z, o.ang, o.S.L, o.S.W)) return 'autre voiture';
  return null;
}
/** deux rectangles se touchent-ils ? (axes séparateurs) */
function overlap(ax, az, aa, al, aw, bx, bz, ba, bl, bw) {
  const dx = bx - ax, dz = bz - az;
  for (const t of [aa, aa + Math.PI / 2, ba, ba + Math.PI / 2]) { const c = Math.cos(t), s = Math.sin(t), r = (g, l, w) => Math.abs(Math.cos(g - t)) * l / 2 + Math.abs(Math.sin(g - t)) * w / 2; if (Math.abs(dx * c + dz * s) > r(aa, al, aw) + r(ba, bl, bw)) return false; }
  return true;
}
/** assiette : plan passant au mieux par les quatre appuis ; gap : écart d'une roue à la neige */
function seat(x, z, ang, S) {
  const W = S.wheels || (S.wheels = wheelsOf(S)), c = Math.cos(ang), s = Math.sin(ang), at = (u, v) => gridH(x + c * u - s * v, z + s * u + c * v);   // v : vers la gauche de l'avant → −x du modèle
  const fl = at(W.front, W.half), fr = at(W.front, -W.half), rl = at(W.rear, W.half), rr = at(W.rear, -W.half), wb = W.front - W.rear;
  const su = (fl + fr - rl - rr) / 2 / wb, sv = (fl + rl - fr - rr) / 4 / W.half;
  return { su, sv, y: (fl + fr + rl + rr) / 4 - su * (W.front + W.rear) / 2, slope: Math.hypot(su, sv), gap: Math.abs(fl - fr - rl + rr) / 4 };
}

const NUDGE = [0.25, 0.5, 0.75].flatMap((d) => [[0, d], [0, -d], [d, 0], [-d, 0]]);   // décalages essayés, en mètres (en long, en travers)
/** choix des voitures : les places permises, puis 55 à 80 % d'entre elles, trous répartis */
function fill() {
  const R = mulberry32(SEED), P = carPlaces(), K = rules(), A = CARS.list, lots = new Map(); A.length = 0; CARS.refus = {}; CARS.places = 0;
  const noise = (x, z) => { const f = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + 9.2) * 43758.5453; return v - Math.floor(v); }, u = x / 11, v = z / 11, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b; };
  for (const p of P) {   // tirages identiques quelle que soit l'issue
    const t = R(), van = p.lot === 5 ? 0.5 : p.file ? 0.12 : 0.08;
    p.S = MODELS[t > 1 - van ? 4 : Math.min(3, Math.floor(t / (1 - van) * 4))]; p.w = R(); p.face = R() < 0.66 ? 0 : 1; p.j = [R() - 0.5, R() - 0.5, R() - 0.5]; p.paint = R(); p.sn = R(); p.ex = R(); p.tone = R();
    let k = `${p.lot ? p.lot : 'r' + p.r}`; let l = lots.get(k); if (!l) lots.set(k, (l = [])); l.push(p);
  }
  for (const l of lots.values()) {
    const ok = []; for (const p of l) {
      let w = refuse(p, p.S, K, []) && (p.S = MODELS[0], refuse(p, p.S, K, []));   // trop juste pour ce modèle : une citadine
      const q0 = w && roadAt(p.x, p.z), pres = q0 && q0.lotFade === 1 && Math.max(q0.road, q0.lot) > -0.9 && (w !== 'pente' || seat(p.x, p.z, p.ang, p.S).slope < 0.17);
      if (pres) for (const [d, e] of NUDGE) { const c = Math.cos(p.ang), s = Math.sin(p.ang), q = { ...p, x: p.x + c * d - s * e, z: p.z + s * d + c * e }; if (!refuse(q, p.S, K, ok)) { p.x = q.x; p.z = q.z; w = null; break; } }   // la voiture se décale un peu, sans quitter sa rangée
      const R = CARS.rows[p.r]; if (w) { CARS.refus[w] = (CARS.refus[w] || 0) + 1; R.why[w] = (R.why[w] || 0) + 1; } else { ok.push(p); R.ok++; }
    }
    CARS.places += ok.length; if (!ok.length) continue;
    const f = (IS_TOUCH ? 0.57 : 0.68) + (IS_TOUCH ? 0.04 : 0.16) * (R() - 0.5), n = Math.max(1, Math.min(Math.floor(0.8 * ok.length), Math.round(f * ok.length)));
    ok.sort((a, b) => a.w - b.w); const keep = ok.slice(0, n).sort((a, b) => a.r - b.r || a.i - b.i);
    for (const p of keep) {
      const { S } = p; let x = p.x, z = p.z, ang = p.ang; const c = Math.cos(ang), s = Math.sin(ang), u = p.j[0] * 0.36, v = p.j[1] * 0.16, q = { ...p, x: x + c * u - s * v, z: z + s * u + c * v, ang: ang + p.j[2] * 0.05 };
      if (refuse(q, S, K, A)) { q.x = x; q.z = z; q.ang = ang; if (refuse(q, S, K, A)) { q.S = MODELS[0]; if (refuse(q, q.S, K, A)) { CARS.refus.serre = (CARS.refus.serre || 0) + 1; continue; } } }
      if (p.face) q.ang += Math.PI;
      const h = noise(q.x, q.z) * 0.72 + p.sn * 0.28; q.snow = h < 0.38 ? 0 : h < 0.63 ? 1 : 2;
      let k = 0, t = p.paint; while (k < PAINTS.length - 1 && t > PAINTS[k][1]) t -= PAINTS[k++][1]; q.color = k;
      q.extra = q.snow === 2 || q.S.id === 'minibus' ? -1 : p.ex < 0.07 ? 0 : p.ex < 0.17 ? 1 : p.ex < 0.25 ? 2 : -1;
      q.seat = seat(q.x, q.z, q.ang, q.S); A.push(q);
    }
  }
}

/* ---- collisions ---- */
function buildGrid() {
  const C = CARS.rects; C.length = 0; CARS.grid.clear();
  const add = (x, z, ang, l, w, car) => C.push({ x, z, c: Math.cos(ang), s: Math.sin(ang), hl: l / 2, hw: w / 2, car });
  CARS.list.forEach((q, i) => add(q.x, q.z, q.ang, q.S.L, q.S.W, i));
  // entre deux voitures presque parallèles, un passage de moins de 0,7 m de libre est fermé
  const D = PASS + 2 * CAR_M, n = C.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = C[i], b = C[j]; if (i === j || Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8 || Math.abs(a.c * b.s - a.s * b.c) > 0.42) continue;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const dx = b.x + b.c * b.hl * p - b.s * b.hw * q - a.x, dz = b.z + b.s * b.hl * p + b.c * b.hw * q - a.z, u = dx * a.c + dz * a.s, v = -dx * a.s + dz * a.c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const plug = (p0, p1, q0, q1) => { const u = (p0 + p1) / 2, v = (q0 + q1) / 2; C.push({ x: a.x + a.c * u - a.s * v, z: a.z + a.s * u + a.c * v, c: a.c, s: a.s, hl: (p1 - p0) / 2, hw: (q1 - q0) / 2, car: -1 }); };
    const ua = Math.max(u0, -a.hl), ub = Math.min(u1, a.hl), va = Math.max(v0, -a.hw), vb = Math.min(v1, a.hw);
    if (v0 > a.hw - 0.05 && v0 < a.hw + D && ub - ua > 0.3) plug(ua, ub, a.hw - 0.05, Math.max(v0, a.hw) + 0.15);
    if (u0 > a.hl - 0.05 && u0 < a.hl + D && vb - va > 0.1) plug(a.hl - 0.05, Math.max(u0, a.hl) + 0.15, va, vb); if (u1 < -a.hl + 0.05 && u1 > -a.hl - D && vb - va > 0.1) plug(Math.min(u1, -a.hl) - 0.15, -a.hl + 0.05, va, vb);
  }
  for (const r of C) store(r);
  let L = CARS.list; for (let k = 0; k < 4 && L.length; k++) { const T = closePockets(L); L = CARS.list.filter((q) => T.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 7)); }   // puis seulement autour de ce qu'on vient de combler
}
const store = (r) => { const e = Math.hypot(r.hl, r.hw) + 2; for (let i = Math.floor((r.x - e) / CG); i <= Math.floor((r.x + e) / CG); i++) for (let j = Math.floor((r.z - e) / CG); j <= Math.floor((r.z + e) / CG); j++) { const k = key(i, j); let l = CARS.grid.get(k); if (!l) CARS.grid.set(k, (l = [])); l.push(r); } };
/** poches : un recoin d'où l'on ne ressort pas à pied (pas de 0,25 m) est comblé ; renvoie leurs positions */
function closePockets(L) {
  const Q4 = 4, FAR = 28, vu = new Map(), mur = new Map(), clef = (i, j) => (i + 8192) * 16384 + j + 8192; const T = [];
  for (const q of L) {
    const c = Math.cos(q.ang), s = Math.sin(q.ang), O = obstacles.filter((o) => Math.abs(o.x - q.x) < 24 && Math.abs(o.z - q.z) < 24), B = BUILDINGS.filter((b) => toRect(q.x, q.z, b.x, b.z, b.rot, b.w, b.d) < 12);
    const plein = (i, j) => { const e = clef(i, j); let v = mur.get(e); if (v === undefined) mur.set(e, (v = plein0(i, j))); return v; }, plein0 = (i, j) => { const x = i / Q4, z = j / Q4, l = cellAt(x, z); return !!(l && inside(l, x, z, CAR_M)) || !!addedHit(x, z) || O.some((o) => Math.hypot(o.x - x, o.z - z) < o.r) || B.some((b) => toRect(x, z, b.x, b.z, b.rot, b.w, b.d) <= 0); };
    for (const [u, v] of [[q.S.L / 2 + 0.5, 0], [-q.S.L / 2 - 0.5, 0], [0, q.S.W / 2 + 0.5], [0, -q.S.W / 2 - 0.5], [q.S.L / 2 + 0.4, q.S.W / 2 + 0.4], [q.S.L / 2 + 0.4, -q.S.W / 2 - 0.4], [-q.S.L / 2 - 0.4, q.S.W / 2 + 0.4], [-q.S.L / 2 - 0.4, -q.S.W / 2 - 0.4]]) {
      const i0 = Math.round((q.x + c * u - s * v) * Q4), j0 = Math.round((q.z + s * u + c * v) * Q4), k0 = clef(i0, j0); if (vu.has(k0) || plein(i0, j0)) continue;
      { const l = Math.hypot(u, v), a = (c * u - s * v) / l, b = (s * u + c * v) / l; let k = 1; while (k <= 20 && !plein(Math.round(i0 + a * k), Math.round(j0 + b * k))) k++; if (k > 20) { vu.set(k0, true); continue; } }   // 5 m dégagés droit devant
      const F = [[i0, j0]], tout = [[i0, j0]], S = new Set([k0]); let out = false;
      while (F.length && !out) {   // en profondeur : on file droit vers le large
        const [i, j] = F.pop(); if (Math.hypot(i - i0, j - j0) > FAR || vu.get(clef(i, j))) { out = true; break; }
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = clef(i + a, j + b); if (S.has(e) || plein(i + a, j + b)) continue; S.add(e); F.push([i + a, j + b]); tout.push([i + a, j + b]); }
      }
      for (const e of S) vu.set(e, out); if (out) continue;
      T.push([i0 / Q4, j0 / Q4]); for (const [i, j] of tout) { const r = { x: i / Q4, z: j / Q4, c: 1, s: 0, hl: 0.14, hw: 0.14, car: -1 }; CARS.rects.push(r); store(r); }
    }
  }
  return T;
}
const inside = (l, x, z, m) => { for (const r of l) { const dx = x - r.x, dz = z - r.z; if (Math.abs(dx * r.c + dz * r.s) < r.hl + m && Math.abs(-dx * r.s + dz * r.c) < r.hw + m) return r; } return null; };
const cellAt = (x, z) => CARS.grid.get(key(Math.floor(x / CG), Math.floor(z / CG)));
/** le point touche-t-il une voiture (à m mètres près) ? Renvoie la place libre la plus proche, hors des voitures, des murs et des obstacles : jamais coincé. */
export function carHit(x, z, m = CAR_M) {
  if (!CARS.on) return null;
  const l = cellAt(x, z), hit = l && inside(l, x, z, m); if (!hit) return null;
  const free = (a, b) => { const k = cellAt(a, b); return !(k && inside(k, a, b, m + 5e-4)) && !addedHit(a, b, 0.6 + m - CAR_M) && !obstacles.some((o) => Math.hypot(o.x - a, o.z - b) < o.r + m - CAR_M); };
  let best = null, bd = 1e9; const e = m + 1e-3;
  for (const r of l) {
    const dx = x - r.x, dz = z - r.z, u = dx * r.c + dz * r.s, v = -dx * r.s + dz * r.c; if (Math.abs(u) > r.hl + 4 || Math.abs(v) > r.hw + 4) continue;
    for (const [p, q] of [[r.hl + e, clamp(v, -r.hw - e, r.hw + e)], [-r.hl - e, clamp(v, -r.hw - e, r.hw + e)], [clamp(u, -r.hl - e, r.hl + e), r.hw + e], [clamp(u, -r.hl - e, r.hl + e), -r.hw - e]]) {
      const d = Math.hypot(p - u, q - v); if (d >= bd) continue; const a = r.x + r.c * p - r.s * q, b = r.z + r.s * p + r.c * q; if (free(a, b)) { bd = d; best = [a, b]; }
    }
  }
  for (let r = 0.3; !best && r < 14; r += 0.3) for (let k = 0; k < 32 && !best; k++) { const a = x + Math.cos(k * Math.PI / 16) * r, b = z + Math.sin(k * Math.PI / 16) * r; if (free(a, b)) { best = [a, b]; bd = r; } }
  if (!best) return null;
  const d = bd || 1; return { x: best[0], z: best[1], nx: (best[0] - x) / d, nz: (best[1] - z) / d, car: hit.car };
}
/** au-dessus des toits, on ne touche rien */
export const overCars = (x, y, z) => y > gridH(x, z) + 1.9;

/* ---- dessin ---- */
function material() {
  const m = pbr({ vertexColors: true, roughness: 1, metalness: 0, transparent: true }, [0.5, 0.35, 3.1]);   // transparent : l'ombre de contact ; tout le reste est à 1
  m.onBeforeCompile = function (sh, r) {
    grainHook.call(this, sh, r); const rep = (t, a, b) => { if (!t.includes(a)) throw new Error('voitures : nuanceur changé (' + a + ')'); return t.replaceAll(a, b); };
    sh.vertexShader = 'attribute vec4 aMat;\nvarying vec4 vCar;\n' + rep(rep(sh.vertexShader, '#include <color_vertex>', `vColor = color; vCar = aMat;
#ifdef USE_BATCHING_COLOR
  vColor.rgb *= mix( vec3( 1.0 ), getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb, aMat.x );
#endif`), '#ifdef USE_INSTANCING\n    gp = instanceMatrix * gp;', '#ifdef USE_BATCHING\n    gp = batchingMatrix * gp;\n  #endif\n  #ifdef USE_INSTANCING\n    gp = instanceMatrix * gp;');
    sh.fragmentShader = 'varying vec4 vCar;\n' + rep(rep(rep(rep(sh.fragmentShader, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = vCar.y;'), '* uGrainAmt.y', '* uGrainAmt.y * vCar.w'), '* uGrainAmt.x', '* uGrainAmt.x * vCar.w'), '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = vCar.z;');
  };
  m.customProgramCacheKey = () => 'vds-voitures'; return m;
}
/** profondeur (cartes d'ombre) : sans le voile de l'ombre de contact */
function depthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute vec4 aMat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  if ( aMat.w > 0.3 && aMat.w < 0.7 ) transformed = vec3( 0.0, 0.4, 0.0 );'); };
  m.customProgramCacheKey = () => 'vds-voitures-ombre'; return m;
}
const LATE_SIZE = [11000, 49000];   // place gardée par modèle et état de neige, pour les niveaux 1 et 2 : sommets, indices
const LATE = { todo: 0, job: null as any };   // niveaux 1 et 2 : construits en jeu par petits morceaux (tickCars), les plus proches d'abord, et non au chargement
function buildMesh() {
  const t0 = performance.now(), used = [...new Set(CARS.list.map((q) => MODELS.indexOf(q.S) * 3 + q.snow))], geos = new Map(); let nv = 0, ni = 0, extras = 0;
  const put = (k, g) => { geos.set(k, g); nv += g.attributes.position.count; ni += g.index.count; };
  for (const k of used) put(k * 3, carGeometry(MODELS[Math.floor(k / 3)], k % 3, 0));
  for (const q of CARS.list) if (q.extra >= 0) extras++;
  if (extras) EXTRAS.forEach((e, i) => { for (let q = 1; q < 3; q++) put(1000 + i * 3 + q, extraGeometry(e, q)); });
  // téléphone : les poteaux des portes de chrono (quinze petits maillages immobiles) passent dans le même appel, ce qui compense celui des voitures
  const posts = IS_TOUCH && GATE_MAT.post ? scene.children.filter((m) => m.isMesh && !m.isInstancedMesh && (m.material === GATE_MAT.post || m.material === snowAcc(GATE_MAT.post))) : [];
  posts.forEach((m, i) => put(2000 + i, postGeometry(m.geometry)));
  const B = new THREE.BatchedMesh(CARS.list.length + extras + posts.length, nv + used.length * LATE_SIZE[0], ni + used.length * LATE_SIZE[1], material()), id = new Map(); for (const [k, g] of geos) { id.set(k, B.addGeometry(g)); g.dispose(); }
  LATE.todo = used.length * 2; posts.forEach((m, i) => { const k = B.addInstance(id.get(2000 + i)); B.setMatrixAt(k, m.matrixWorld); m.visible = false; }); CARS.posts = posts.length;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), C = PAINTS.map(([c]) => new THREE.Color(c)), col = new THREE.Color();
  for (const q of CARS.list) {
    const s = q.seat, c = Math.cos(q.ang), d = Math.sin(q.ang); Z.set(c, s.su, d).normalize(); X.set(d, -s.sv, -c); Y.crossVectors(Z, X).normalize(); X.crossVectors(Y, Z);   // x du modèle = y × z
    M.makeBasis(X, Y, Z).setPosition(q.x, s.y - 0.012, q.z); q.m = M.clone();
    q.key = MODELS.indexOf(q.S) * 3 + q.snow; q.g = [id.get(q.key * 3)]; q.id = B.addInstance(q.g[0]); B.setMatrixAt(q.id, M); q.lod = 0;
    col.copy(C[q.color]).multiplyScalar(0.88 + 0.22 * q.tone); B.setColorAt(q.id, col);
    if (q.extra >= 0) { const z = q.S.id === 'citadine' ? -0.5 : -0.62; q.xg = [0, 1, 2].map((l) => id.get(1000 + q.extra * 3 + Math.max(1, l))); q.xid = B.addInstance(q.xg[1]); B.setMatrixAt(q.xid, T.makeTranslation(0, roofY(q.S, z) - 0.02, z).premultiply(M)); B.setColorAt(q.xid, col.set('#fff')); B.setVisibleAt(q.xid, false); }
  }
  B.sortObjects = false; B.perObjectFrustumCulled = true; B.frustumCulled = false; B.receiveShadow = true; B.castShadow = !IS_TOUCH; B.customDepthMaterial = depthMaterial(); B.matrixAutoUpdate = false; B.userData.treatAsOpaque = true; B.userData.tag = 'voitures'; B.renderOrder = -1;
  scene.add(B); CARS.mesh = B; CARS.geoMs = Math.round(performance.now() - t0);
}

/** poteau de porte de chrono, aux attributs des voitures */
function postGeometry(g) {
  const n = g.attributes.position.count, r = new THREE.BufferGeometry(), c = new THREE.Color('#2a2f38'), f = (v) => { const a = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.round(v[i % 4] * 255); return new THREE.BufferAttribute(a, 4, true); };
  r.setAttribute('position', g.attributes.position.clone()); r.setAttribute('normal', g.attributes.normal.clone()); r.setAttribute('color', f([c.r, c.g, c.b, 1])); r.setAttribute('aMat', f([0, 0.5, 0, 0]));
  r.setIndex(g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i)); return r;
}
/** un niveau de détail de plus : celui qui manque le plus près de la caméra (le moyen d'abord) ; les autres suivent, pour être prêts avant l'arrivée */
function buildLate(L) {
  let k = -1, l = 0, d = 1e9; for (const q of L) { const n = q.g[1] === undefined ? 1 : q.g[2] === undefined ? 2 : 0, e = q.d / (n === 1 ? VIEW.mid : VIEW.near) + (n === 1 ? 0 : 1); if (n && e < d) { d = e; k = q.key; l = n; } } if (k < 0) return false;
  LATE.job = { k, l, G: carSteps(MODELS[Math.floor(k / 3)], k % 3, l) }; return true;
}
/** avance la construction en cours, ms millisecondes au plus : une voiture détaillée prend 10 à 30 ms sur ordinateur, bien plus sur téléphone */
export function tickCars(ms = 2) {
  const J = LATE.job; if (!J) return; const t0 = performance.now(); let r; do r = J.G.next(); while (!r.done && performance.now() - t0 < ms); if (!r.done) return;
  LATE.job = null; pending = true;
  const B = CARS.mesh, g = r.value, v = g.attributes.position.count, n = g.index.count;
  if (v > B.unusedVertexCount || n > B.unusedIndexCount) B.setGeometrySize(B.geometry.attributes.position.count + v, B.geometry.index.count + n);
  const id = B.addGeometry(g); g.dispose(); for (const q of CARS.list) if (q.key === J.k) q.g[J.l] = id;
  if (!--LATE.todo) dropBodies();
}

let last = null, pending = false;
/** niveaux de détail autour de la caméra, revus quand elle a bougé de 1,5 m */
export function updateNearCars(cam, full = false) {
  const B = CARS.mesh; if (full) tickCars(1e9); if (!B || (!pending && last && Math.hypot(cam.x - last[0], cam.y - last[1], cam.z - last[2]) < 1.5)) return;
  last = [cam.x, cam.y, cam.z]; const L = CARS.list, N = []; let any = false; CARS.shown = [0, 0, 0];
  for (const q of L) { q.d = Math.hypot(q.x - cam.x, q.seat.y - cam.y, q.z - cam.z); if (q.d < VIEW.near) N.push(q.d); }
  const cut = N.length > VIEW.n ? N.sort((a, b) => a - b)[VIEW.n] : VIEW.near;
  pending = false; if (!LATE.job) buildLate(L); if (full) tickCars(1e9);
  for (const q of L) {
    const l = q.d < cut && q.g[2] !== undefined ? 2 : q.d < VIEW.mid && q.g[1] !== undefined ? 1 : q.d < VIEW.far ? 0 : -1; if (l >= 0) { any = true; CARS.shown[l]++; } if (l === q.lod) continue;
    if ((l < 0) !== (q.lod < 0)) B.setVisibleAt(q.id, l >= 0); if (l >= 0) B.setGeometryIdAt(q.id, q.g[l]);
    if (q.xid !== undefined) { B.setVisibleAt(q.xid, l > 0); if (l > 0) B.setGeometryIdAt(q.xid, q.xg[l]); }
    q.lod = l;
  }
  B.visible = any || CARS.posts > 0;
}

/** tout le reste est en place (routes comprises) : places, voitures, collisions, dessin */
export function openCars() {
  if (!ROADS.on || !ASSET_DATA['voitures.json']) return;
  const t0 = performance.now(); fill(); if (!CARS.list.length) return;
  buildGrid(); CARS.on = true; buildMesh(); CARS.ms = Math.round(performance.now() - t0);
}
