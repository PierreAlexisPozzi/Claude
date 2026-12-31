/* T12 : la marche dans la station.
   - Piétons du village : d'une porte à une autre le long des fronts de neige. La moitié portent leurs skis sur l'épaule.
     Le trajet est calculé une fois au démarrage, par un A* sur une grille d'occupation à 1 m : bâtiments, terrasses,
     obstacles et pentes raides sont exclus. En marche, chacun s'écarte des autres (piétons, files d'attente, habitants)
     sans quitter la zone libre.
   - Serveurs des terrasses : du bar aux tables et retour, par un A* sur la grille de la terrasse (25 cm) qui exclut
     tables, chaises, transats, bar, bacs et clients. Un plateau à la main.
   Aucun tirage du générateur partagé (`rnd`) : générateur propre. Aucun piéton ni serveur ne fait tomber le joueur
   (`show: 'stand'`, comme les clients des terrasses). Les files d'attente ordonnées sont dans npcs.ts. */
import * as THREE from 'three';
import { BUILDINGS } from './assembly';
import { DECKS, FRONTS, toWorld } from './buildings';
import { clamp } from './core';
import { JACKETS, npcMesh, npcs } from './npcs';
import { pbr } from './materials';
import { SMALL_LAYER, scene } from './render';
import { ADDED, addedHit } from './station-ajouts';
import { H, mulberry32, obstacles } from './terrain';

export const PED_N = 10, WAITER_MAX = 12, GRID_X = 0.7;   // marge de plus sur la grille des trajets (cases de 1 m) : en marche, le piéton reste hors des zones interdites
export const WALK = { peds: [] as any[], waiters: [] as any[], tray: null as any, routes: 0, failed: 0, initMs: 0, frozen: false };   // frozen : captures de référence

/* ---- occupation du village ---- */
let OBS_GRID: Map<number, any[]> | null = null;
const OBS_C = 8, okey = (ix: number, iz: number) => (ix + 4096) * 8192 + (iz + 4096);
function obsIndex() {
  OBS_GRID = new Map();
  for (const o of obstacles) {
    const r = o.r + 0.5;
    for (let ix = Math.floor((o.x - r) / OBS_C); ix <= Math.floor((o.x + r) / OBS_C); ix++) for (let iz = Math.floor((o.z - r) / OBS_C); iz <= Math.floor((o.z + r) / OBS_C); iz++) {
      const k = okey(ix, iz); let a = OBS_GRID.get(k); if (!a) OBS_GRID.set(k, (a = [])); a.push(o);
    }
  }
}
const inRect = (px: number, pz: number, x: number, z: number, rot: number, w: number, d: number, m: number) => {
  const dx = px - x, dz = pz - z, c = Math.cos(rot), s = Math.sin(rot);
  return Math.abs(dx * c - dz * s) < w / 2 + m && Math.abs(dx * s + dz * c) < d / 2 + m;
};
/** Lieu interdit aux piétons : dans un bâtiment (+ 0,6 m), une terrasse (+ 0,4 m), un obstacle (+ 0,35 m) ou une pente
 *  de plus de 35° (escaliers non modélisés). */
export function blockedAt(x: number, z: number, extra = 0) {
  for (const b of BUILDINGS) if (Math.abs(b.x - x) < 80 && Math.abs(b.z - z) < 80 && inRect(x, z, b.x, b.z, b.rot, b.w, b.d, 0.6 + extra)) return true;
  for (const t of DECKS) if (inRect(x, z, t.cx, t.cz, t.rot, t.W, t.D, 0.4 + extra)) return true;
  if (ADDED.on && addedHit(x, z, 0.6 + extra)) return true;   // S10 : bâtiments ajoutés (après le calcul des trajets, qui passent au large)
  if (!OBS_GRID) obsIndex();
  const a = OBS_GRID!.get(okey(Math.floor(x / OBS_C), Math.floor(z / OBS_C)));
  if (a) for (const o of a) { const dx = x - o.x, dz = z - o.z, r = o.r + 0.35 + extra; if (dx * dx + dz * dz < r * r) return true; }
  const e = 0.75, gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e);
  return gx * gx + gz * gz > 0.49;
}

/* ---- A* sur une grille (8 voisins, heuristique octile), puis lissage par visibilité ---- */
function astar(nx: number, nz: number, blocked: Uint8Array, s: number, g: number) {
  const N = nx * nz, cost = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const hx = g % nx, hz = (g / nx) | 0, h = (i: number) => { const dx = Math.abs(i % nx - hx), dz = Math.abs(((i / nx) | 0) - hz); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
  const heap: number[] = [], pri: number[] = [];
  const push = (i: number, p: number) => { heap.push(i); pri.push(p); let c = heap.length - 1; while (c > 0) { const q = (c - 1) >> 1; if (pri[q] <= pri[c]) break; [heap[q], heap[c]] = [heap[c], heap[q]]; [pri[q], pri[c]] = [pri[c], pri[q]]; c = q; } };
  const pop = () => { const top = heap[0], li = heap.pop()!, lp = pri.pop()!; if (heap.length) { heap[0] = li; pri[0] = lp; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && pri[l] < pri[m]) m = l; if (r < heap.length && pri[r] < pri[m]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; [pri[m], pri[c]] = [pri[c], pri[m]]; c = m; } } return top; };
  cost[s] = 0; push(s, h(s));
  const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  while (heap.length) {
    const i = pop(); if (closed[i]) continue; closed[i] = 1;
    if (i === g) break;
    const ix = i % nx, iz = (i / nx) | 0;
    for (const [dx, dz, c] of D8) {
      const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
      const j = jz * nx + jx; if (blocked[j] || closed[j]) continue;
      if (dx && dz && (blocked[iz * nx + jx] || blocked[jz * nx + ix])) continue;   // pas de coin coupé
      const nc = cost[i] + c; if (nc < cost[j]) { cost[j] = nc; from[j] = i; push(j, nc + h(j)); }
    }
  }
  if (from[g] < 0 && g !== s) return null;
  const path: number[] = []; for (let i = g; i >= 0; i = from[i]) { path.push(i); if (i === s) break; }
  return path.reverse();
}
/** visibilité sur la grille : toutes les cases traversées libres (pas d'un quart de case) */
function clearLine(nx: number, blocked: Uint8Array, ax: number, az: number, bx: number, bz: number) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
  for (let k = 0; k <= n; k++) { const t = k / Math.max(1, n), x = Math.round(ax + (bx - ax) * t), z = Math.round(az + (bz - az) * t); if (blocked[z * nx + x]) return false; }
  return true;
}
function smooth(nx: number, blocked: Uint8Array, cells: number[]) {
  const pts = cells.map((i) => [i % nx, (i / nx) | 0]), out = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !clearLine(nx, blocked, pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--; out.push(pts[b]); a = b; }
  return out;
}

/** trajet d'un point à un autre dans le village : liste de points [x, z], ou null. La grille ne regarde que les
 *  bâtiments et terrasses de la zone ; la pente est prise aux nœuds de la grille. */
export function routeVillage(ax: number, az: number, bx: number, bz: number) {
  const C = 1, M = 30, x0 = Math.min(ax, bx) - M, z0 = Math.min(az, bz) - M, nx = Math.ceil((Math.max(ax, bx) + M - x0) / C), nz = Math.ceil((Math.max(az, bz) + M - z0) / C);
  if (nx * nz > 300 * 300) return null;
  const x1 = x0 + nx * C, z1 = z0 + nz * C, inBox = (x: number, z: number, r: number) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
  const blds = BUILDINGS.filter((b: any) => inBox(b.x, b.z, Math.hypot(b.w, b.d) / 2 + 1)), decks = DECKS.filter((t: any) => inBox(t.cx, t.cz, Math.hypot(t.W, t.D) / 2 + 1));
  if (!OBS_GRID) obsIndex();
  const hN = new Float32Array((nx + 1) * (nz + 1));
  for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) hN[iz * (nx + 1) + ix] = H(x0 + ix * C, z0 + iz * C);
  const blocked = new Uint8Array(nx * nz);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const x = x0 + (ix + 0.5) * C, z = z0 + (iz + 0.5) * C, i0 = iz * (nx + 1) + ix;
    const gx = (hN[i0 + 1] + hN[i0 + nx + 2] - hN[i0] - hN[i0 + nx + 1]) / (2 * C), gz = (hN[i0 + nx + 1] + hN[i0 + nx + 2] - hN[i0] - hN[i0 + 1]) / (2 * C);
    let b = gx * gx + gz * gz > 0.36;   // 31° sur la grille (35° en marche) : marge pour la pente comme pour le reste
    for (let k = 0; !b && k < blds.length; k++) { const q = blds[k]; b = inRect(x, z, q.x, q.z, q.rot, q.w, q.d, 0.6 + GRID_X); }
    for (let k = 0; !b && k < decks.length; k++) { const t = decks[k]; b = inRect(x, z, t.cx, t.cz, t.rot, t.W, t.D, 0.4 + GRID_X); }
    if (!b && ADDED.on) b = !!addedHit(x, z, 0.6 + GRID_X);   // S10
    if (!b) { const a = OBS_GRID!.get(okey(Math.floor(x / OBS_C), Math.floor(z / OBS_C))); if (a) for (const o of a) { const dx = x - o.x, dz = z - o.z, r = o.r + 0.35 + GRID_X; if (dx * dx + dz * dz < r * r) { b = true; break; } } }
    blocked[iz * nx + ix] = b ? 1 : 0;
  }
  const cell = (x: number, z: number) => clamp(Math.floor((z - z0) / C), 0, nz - 1) * nx + clamp(Math.floor((x - x0) / C), 0, nx - 1);
  const s = cell(ax, az), g = cell(bx, bz); if (blocked[s] || blocked[g]) return null;
  const p = astar(nx, nz, blocked, s, g); if (!p) return null;
  const sm = smooth(nx, blocked, p).map(([ix, iz]) => [x0 + (ix + 0.5) * C, z0 + (iz + 0.5) * C]);
  sm[0] = [ax, az]; sm[sm.length - 1] = [bx, bz];
  return { pts: sm, len: pathLen(sm) };
}

/** porte d'un immeuble du front de neige : au pied de la façade côté neige, poussée vers l'extérieur jusqu'à une case libre */
function doorOf(b: any, u: number) {
  const busy = (x: number, z: number) => npcs.some((o: any) => (o.mode === 'npc' || o.mode === 'terrace') && Math.hypot(o.x - x, o.z - z) < 2.2)
    || WALK.peds.some((p: any) => p.route && [p.route[0], p.route[p.route.length - 1]].some((q: number[]) => Math.hypot(q[0] - x, q[1] - z) < 2.5));   // ni devant un habitant, ni à la porte d'un autre piéton
  for (let v = b.d / 2 + 1.2; v < b.d / 2 + 10; v += 0.5) { const [x, z] = toWorld(b.x, b.z, b.rot, u, v); if (!blockedAt(x, z, GRID_X + 0.5) && !busy(x, z)) return [x, z]; }
  return null;
}

/* ---- serveurs : grille de la terrasse, repère local (u le long de la façade, v vers la neige) ---- */
function deckGrid(t: any) {
  const C = 0.25, W = t.W, D = t.D, nx = Math.ceil(W / C), nz = Math.ceil(D / C), blocked = new Uint8Array(nx * nz);
  const disc: number[][] = [], rect: number[][] = [];
  rect.push([t.bar, -D / 2 + 0.6, 2.0 + 0.3, 0.35 + 0.3]);                                                   // bar
  const nChairs = Math.floor((W - 3) / 1.25), vz = D / 2 - 1.7;
  for (let k = 0; k < nChairs; k++) { const u = -W / 2 + 1.6 + k * 1.25; if (Math.abs(u) >= 1.4) rect.push([u, vz, 0.31 + 0.25, 0.8 + 0.25]); }   // transats
  for (const [u, v] of t.tables) { disc.push([u, v, 0.45 + 0.3]); disc.push([u, v + 0.85, 0.3 + 0.25]); disc.push([u, v - 0.85, 0.3 + 0.25]); }   // tables et chaises
  for (const su of [-1, 1]) disc.push([su * (W / 2 - 1.2), -0.6, 0.3 + 0.2]);                                 // parasols chauffants
  for (const su of [-1, 1]) for (const sv of [-1, 1]) disc.push([su * (W / 2 - 0.6), sv * (D / 2 - 0.6), 0.5 + 0.25]);   // bacs à sapins
  for (const [u, v] of t.folk) disc.push([u, v, 0.62]);                                                       // clients (épaules comprises)
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const u = -W / 2 + (ix + 0.5) * C, v = -D / 2 + (iz + 0.5) * C;
    let b = Math.abs(u) > W / 2 - 0.45 || v < -D / 2 + 0.45 || v > D / 2 - 0.5;                                // garde-corps et façade
    for (const [cu, cv, r] of disc) if (!b && (u - cu) ** 2 + (v - cv) ** 2 < r * r) b = true;
    for (const [cu, cv, hu, hv] of rect) if (!b && Math.abs(u - cu) < hu && Math.abs(v - cv) < hv) b = true;
    blocked[iz * nx + ix] = b ? 1 : 0;
  }
  const cell = (u: number, v: number) => clamp(Math.floor((v + D / 2) / C), 0, nz - 1) * nx + clamp(Math.floor((u + W / 2) / C), 0, nx - 1);
  const free = (u: number, v: number) => !blocked[cell(u, v)];
  const toUV = (i: number) => [-W / 2 + ((i % nx) + 0.5) * C, -D / 2 + (((i / nx) | 0) + 0.5) * C];
  return { C, nx, nz, blocked, cell, free, toUV };
}
function deckRoute(G: any, a: number[], b: number[]) {
  const p = astar(G.nx, G.nz, G.blocked, G.cell(a[0], a[1]), G.cell(b[0], b[1])); if (!p) return null;
  return smooth(G.nx, G.blocked, p).map(([ix, iz]) => G.toUV(iz * G.nx + ix));
}
/** point libre le plus proche d'un point voulu (spirale) */
function nearestFree(G: any, u: number, v: number) {
  for (let r = 0; r < 2.5; r += 0.25) for (let a = 0; a < 16; a++) { const pu = u + Math.cos(a * Math.PI / 8) * r, pv = v + Math.sin(a * Math.PI / 8) * r; if (G.free(pu, pv)) return [pu, pv]; if (r === 0) break; }
  return null;
}

/* ---- mise en place ---- */
const pathLen = (pts: number[][]) => pts.reduce((L, q, i) => (i ? L + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);
function mkNpc(mode: string, i: number, r: () => number) {
  return { mode, x: 0, y: -999, z: 0, yaw: 0, roll: 0, show: 'none', h: 0.93 + r() * 0.12, gth: 0.96 + r() * 0.08, swing: i * 1.7 + r() * 3, style: 'para', v: 0, phase: 0, turn: 14, amp: 0,
    gear: r() < 0.7 ? 'beanie' : 'helmet', jacket: JACKETS[Math.floor(r() * JACKETS.length)], fem: r() < 0.5, noSkis: false, moving: false };
}
/** Ajoute piétons et serveurs à la fin de la liste des PNJ (après les pisteurs), avec leur générateur propre. */
export function initWalkers() {
  const t0 = performance.now(), r = mulberry32(0x7a1c12), rig = npcMesh.rig;
  WALK.peds.length = 0; WALK.waiters.length = 0; WALK.routes = 0; WALK.failed = 0; OBS_GRID = null;
  // piétons : paires de portes sur les fronts de neige, entre 35 et 170 m
  const F: any[] = (FRONTS as any[]).filter((b: any) => b.w > 8);
  for (let i = 0; i < PED_N; i++) {
    const n: any = mkNpc('ped', i, r); n.carry = i % 2 === 0; n.noSkis = !n.carry; n.speed = 1.2 + r() * 0.3;
    let route = null;
    for (let tries = 0; tries < 12 && !route && F.length > 1; tries++) {
      const A = F[Math.floor(r() * F.length)], cand = F.filter((b: any) => b !== A && Math.hypot(b.x - A.x, b.z - A.z) > 35 && Math.hypot(b.x - A.x, b.z - A.z) < 170);
      if (!cand.length) continue;
      const B = cand[Math.floor(r() * cand.length)], da = doorOf(A, (r() - 0.5) * A.w * 0.6), db = doorOf(B, (r() - 0.5) * B.w * 0.6);
      if (!da || !db) continue;
      route = routeVillage(da[0], da[1], db[0], db[1]); if (!route) WALK.failed++;
    }
    if (route) { WALK.routes++; n.route = route.pts; n.len = route.len; n.s = r() * route.len; n.dir = r() < 0.5 ? 1 : -1; n.pause = 0; n.off = 0; n.show = 'stand'; placeOnRoute(n); }
    n.pauses = [3 + r() * 6, 3 + r() * 6];
    const k = npcs.length; npcs.push(n); WALK.peds.push(n);
    if (rig) tint(rig, k, n.jacket, ['#232a3c', '#2b2b2e', '#3b4a5e', '#5a4632'][i % 4], n.carry ? '#e9eef4' : null);
  }
  // serveurs : un par terrasse (au plus WAITER_MAX)
  for (const t of DECKS.slice(0, WAITER_MAX)) {
    const G = deckGrid(t), bu = t.bar + 2.4 < t.W / 2 - 0.8 ? t.bar + 2.4 : t.bar - 2.6, bar = nearestFree(G, bu, -t.D / 2 + 1.2);
    if (!bar) continue;
    const legs: number[][][] = [];
    for (const [u, v] of t.tables) {
      const side = [[0.8, 0], [-0.8, 0], [0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]].map(([du, dv]) => [u + du, v + dv]).find(([pu, pv]) => G.free(pu, pv));
      if (!side) continue;
      const go = deckRoute(G, bar, side); if (go) legs.push(go);
    }
    if (!legs.length) continue;
    const n: any = mkNpc('waiter', WALK.waiters.length, r);
    Object.assign(n, { deck: t, legs, leg: 0, back: false, s: 0, pause: 1 + r() * 2, show: 'stand', noSkis: true, gear: 'beanie', speed: 1.0, serve: 0, jacket: '#f4f2ee' });
    n.pts = legs[0]; n.len = pathLen(n.pts); placeOnDeck(n);
    const k = npcs.length; npcs.push(n); WALK.waiters.push(n);
    if (rig) tint(rig, k, '#f4f2ee', '#16181c', null);
  }
  // plateaux des serveurs : un disque argenté et deux verres (une instance par serveur)
  if (WALK.waiters.length) {
    const g = new THREE.CylinderGeometry(0.2, 0.2, 0.015, 16);
    const m = new THREE.InstancedMesh(g, pbr({ color: '#c9ced6', roughness: 0.3, metalness: 0.6 }), WALK.waiters.length);
    m.frustumCulled = false; m.layers.set(SMALL_LAYER); for (let i = 0; i < WALK.waiters.length; i++) m.setMatrixAt(i, ZERO); scene.add(m); WALK.tray = m;
  }
  WALK.initMs = Math.round(performance.now() - t0);
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function tint(rig: any, k: number, top: string, legs: string, skis: string | null) {
  const c = new THREE.Color(top), d = new THREE.Color(legs), sl = k >> 1, B = k % 2 ? 'b' : 'a';
  rig['torso_' + B] && rig['torso_' + B].setColorAt(sl, c); rig['head_' + B] && rig['head_' + B].setColorAt(sl, new THREE.Color(1, 1, 1)); rig.pelvis.setColorAt(k, d);
  for (const sd of [0, 1]) { rig.upperarm.setColorAt(k * 2 + sd, c); rig.forearm.setColorAt(k * 2 + sd, c); rig.thigh.setColorAt(k * 2 + sd, d); rig.shin.setColorAt(k * 2 + sd, d); if (skis) rig.ski.setColorAt(k * 2 + sd, new THREE.Color(skis)); }
  for (const m in rig) if (rig[m].instanceColor) rig[m].instanceColor.needsUpdate = true;
}

/* ---- déplacement ---- */
const _p = new THREE.Vector3();
function pointAt(pts: number[][], s: number, out: number[]) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L + d >= s || i === pts.length - 1) { const t = d ? clamp((s - L) / d, 0, 1) : 0; out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = (b[0] - a[0]) / (d || 1); out[3] = (b[1] - a[1]) / (d || 1); return out; }
    L += d;
  }
  out[0] = pts[0][0]; out[1] = pts[0][1]; out[2] = 0; out[3] = 1; return out;
}
const _q4 = [0, 0, 0, 0];
function placeOnRoute(n: any) {
  pointAt(n.route, n.s, _q4);
  const px = -_q4[3], pz = _q4[2];   // perpendiculaire au trajet
  n.x = _q4[0] + px * n.off; n.z = _q4[1] + pz * n.off; n.y = H(n.x, n.z);
  if (n.moving) n.yaw = Math.atan2(_q4[2] * n.dir, _q4[3] * n.dir);
}
function placeOnDeck(n: any) {
  const t = n.deck; pointAt(n.pts, n.back ? n.len - n.s : n.s, _q4);
  const [x, z] = toWorld(t.cx, t.cz, t.rot, _q4[0], _q4[1]); n.x = x; n.z = z; n.y = t.y;
  if (n.moving) { const sg = n.back ? -1 : 1, du = _q4[2] * sg, dv = _q4[3] * sg; n.yaw = t.rot + Math.atan2(du, dv); }
}
/** autres personnes à éviter autour d'un piéton : piétons, files d'attente, habitants */
function neighbours(n: any, R: number) {
  const out: any[] = [];
  for (const o of npcs) {
    if (o === n || o.show === 'none') continue;
    if (o.mode !== 'ped' && o.mode !== 'queue' && o.mode !== 'npc' && o.mode !== 'walk') continue;
    const dx = o.x - n.x, dz = o.z - n.z; if (dx * dx + dz * dz < R * R) out.push(o);
  }
  return out;
}
export function pedUpdate(n: any, dt: number) {
  if (!n.route || WALK.frozen) return;
  if (n.pause > 0) {   // à l'arrêt, on laisse aussi passer : pas de côté si quelqu'un arrive tout près
    n.pause -= dt; n.moving = false; if (n.pause <= 0) n.dir = -n.dir;
    pointAt(n.route, n.s, _q4); const px = -_q4[3], pz = _q4[2];
    let push = 0; for (const o of neighbours(n, 1.2)) { const dx = o.x - n.x, dz = o.z - n.z, d = Math.hypot(dx, dz) || 0.01; push -= Math.sign((dx * px + dz * pz) / d || 1) * (1.2 - d) / 1.2; }
    if (push) { const off = clamp(n.off + push * dt * 1.5, -0.9, 0.9); if (!blockedAt(_q4[0] + px * off, _q4[1] + pz * off)) { n.off = off; placeOnRoute(n); } }
    return;
  }
  // évitement : décalage latéral (au plus 0,9 m) loin des voisins, dans la zone libre ; ralentit si bloqué
  pointAt(n.route, n.s, _q4);
  const fx = _q4[2] * n.dir, fz = _q4[3] * n.dir, px = -_q4[3], pz = _q4[2];
  let push = 0, slow = 1;
  const me = WALK.peds.indexOf(n);
  for (const o of neighbours(n, 2.2)) {
    const dx = o.x - n.x, dz = o.z - n.z, d = Math.hypot(dx, dz) || 0.01, ahead = (dx * fx + dz * fz) / d, lat = (dx * px + dz * pz) / d;
    if (ahead > -0.2) push -= Math.sign(lat || (n.dir > 0 ? 1 : -1)) * (2.2 - d) / 2.2;
    // cède le passage à qui est devant (demi-plan avant) : entre deux piétons, au plus prioritaire (rang le plus haut)
    const yields = o.mode !== 'ped' || !o.moving || WALK.peds.indexOf(o) > me;
    if (d < 1.3 && ahead > 0.1 && yields) slow = Math.min(slow, clamp((d - 0.75) / 0.55, 0, 1));
  }
  let off = clamp(n.off + clamp(push * 1.5 - n.off * 0.4, -1, 1) * dt * 1.6, -0.9, 0.9);
  if (blockedAt(_q4[0] + px * off, _q4[1] + pz * off)) off = n.off * 0.8;
  n.off = off;
  const st = n.speed * slow * dt; n.moving = st > 1e-4;
  n.s += st * n.dir;
  if (n.s >= n.len || n.s <= 0) { n.s = clamp(n.s, 0, n.len); n.pause = n.pauses[n.dir > 0 ? 1 : 0]; n.moving = false; }
  placeOnRoute(n);
}
export function waiterUpdate(n: any, dt: number) {
  if (WALK.frozen) return;
  if (n.pause > 0) {
    n.pause -= dt; n.moving = false; n.serve = n.back ? 0 : Math.min(1, n.serve + dt * 3);
    if (n.pause <= 0) {
      if (!n.back) { n.back = true; n.s = 0; }                                                       // repart vers le bar
      else { n.back = false; n.s = 0; n.leg = (n.leg + 1) % n.legs.length; n.pts = n.legs[n.leg]; n.len = pathLen(n.pts); }
    }
    return;
  }
  n.serve = Math.max(0, n.serve - dt * 3);
  n.s += n.speed * dt; n.moving = true;
  if (n.s >= n.len) { n.s = n.len; n.moving = false; n.pause = n.back ? 3.5 : 2.5; }
  placeOnDeck(n);
}

/* ---- pose : bras et skis sur l'épaule, plateau (appelé par le squelette des PNJ) ---- */
export function walkerArm(n: any, sd: number, s: number, t: number, ty: any, tz: any, tx: any) {
  const ad = new THREE.Vector3(), fd = new THREE.Vector3(), V = (v: any, a: number, b: number, c: number) => v.set(0, 0, 0).addScaledVector(ty, a).addScaledVector(tz, b).addScaledVector(tx, c);
  const sw = n.moving ? -Math.sin(t * 5 + sd * Math.PI) * 0.28 : 0;   // balancement opposé aux jambes
  if (n.mode === 'ped' && n.carry && sd === 1) { V(ad, -0.7, 0.6, s * 0.05); V(fd, 0.55, 0.75, -s * 0.15); }   // main sur les skis, devant l'épaule
  else if (n.mode === 'waiter' && sd === 0) { V(ad, -0.8, 0.45, s * 0.15); V(fd, 0.1, 0.95, -s * 0.12); }       // plateau à hauteur de poitrine
  else if (n.mode === 'waiter' && n.serve > 0) { const e = n.serve; V(ad, -0.95 + 0.45 * e, 0.12 + 0.68 * e, s * 0.12); V(fd, -0.85 + 0.65 * e, 0.3 + 0.6 * e, s * 0.05); }   // pose la commande
  else { V(ad, -0.97, 0.1 + sw, s * 0.13); V(fd, -0.9, 0.25 + sw * 1.3, s * 0.05); }
  return [ad, fd];
}
/** skis portés : tous deux sur l'épaule, de la crête de l'épaule à la main (spatules devant, vers le bas) */
export function carrySkis(rig: any, k: number, Sh: any, hand: any, ty: any, tx: any, rigBone: any) {
  const top = _p.copy(Sh).addScaledVector(ty, 0.09), fw = new THREE.Vector3().subVectors(hand, top).normalize();
  for (const sd of [0, 1]) {
    const o = new THREE.Vector3().copy(top).addScaledVector(fw, 0.12).addScaledVector(tx, (sd ? -1 : 1) * 0.022);
    rigBone(rig.ski, k * 2 + sd, o, new THREE.Vector3().copy(tx).multiplyScalar(sd ? -1 : 1), fw);
  }
}
const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _ts = new THREE.Vector3(1, 1, 1);
/** plateau sur la main du serveur (repère du monde) */
export function placeTray(n: any, handWorld: any) {
  const i = WALK.waiters.indexOf(n); if (i < 0 || !WALK.tray) return;
  _tq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.yaw); _tm.compose(_p.copy(handWorld).add(new THREE.Vector3(0, 0.03, 0)), _tq, _ts);
  WALK.tray.setMatrixAt(i, n.show === 'none' ? ZERO : _tm); WALK.tray.instanceMatrix.needsUpdate = true;
}
