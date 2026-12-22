// @ts-nocheck — module S06
/* S06 : mobilier et décor des pièces « au coin du feu » : cheminée, sapin, table dressée, vaisselier, chaises paillées,
   fenêtre à embrasure, guirlandes, couronnes… Tout se pose dans un repère de meuble (Fr de rooms.ts : origine au sol, avant
   en +z) ou directement dans la pièce (Room). Aucun tirage hors de R.r (graine de la porte). */
import * as THREE from 'three';
import { IS_TOUCH, qName } from './core';
import { flameGeo, flameMat } from './room-kit';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X1 = V(1, 0, 0), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1), TAU = Math.PI * 2;
export const C = (c) => (c && c.isColor ? c.clone() : new THREE.Color(c));
export const dk = (c, k) => C(c).multiplyScalar(k);
/** couleur émissive en lumière linéaire (les matières décodent en puissance 2,2) : au-dessus du seuil du halo */
export const glow = (r, g, b) => new THREE.Color(Math.pow(r, 1 / 2.2), Math.pow(g, 1 / 2.2), Math.pow(b, 1 / 2.2));
const WARMW = glow(9, 6.0, 2.9), CANDLE = glow(9, 4.6, 1.3);

/** essences de bois : meuble, table, chaise, poutre, poutre maîtresse, solives */
export const ESSENCES = [
  { name: 'chêne', dresser: '#9c6230', table: '#b98350', chair: '#8f5a2c', joist: '#4a2f1c', main: '#7d5533' },
  { name: 'noyer', dresser: '#7a4a28', table: '#9a6a42', chair: '#6b3f20', joist: '#3a2416', main: '#5f3d25' },
  { name: 'pin ciré', dresser: '#bf7f3f', table: '#c79560', chair: '#a86e36', joist: '#5a3b24', main: '#8f6238' },
];
/** palettes de fête : boules, paquets, couronnes de papier, nappe */
export const FETES = [
  { ball: ['#b3141b', '#d2a03a', '#e8dcc0'], gift: ['#0f4a2a', '#b3131c', '#b07a44', '#24405e'], rib: ['#e0b44a', '#f0e6d0', '#b3131c'], crown: ['#d8202a', '#0f8a68', '#f2b632'], cloth: '#cfc3ab', fabric: '#d9c7a2' },
  { ball: ['#c9cdd2', '#2f5f9a', '#e9e4da'], gift: ['#24456e', '#c9cdd2', '#8a1f2a', '#d8cbb0'], rib: ['#e9e4da', '#c9a24a', '#24456e'], crown: ['#2f6fb0', '#d9b64a', '#c23a3a'], cloth: '#b9bdb8', fabric: '#6f8290' },
  { ball: ['#c8732a', '#8a2f1c', '#d8b04a'], gift: ['#b5733a', '#6b2018', '#3f5a34', '#d9c49a'], rib: ['#f0e6d0', '#c8732a', '#8a2f1c'], crown: ['#d9772a', '#6f9a3a', '#c22f3a'], cloth: '#c8b48c', fabric: '#9a4a30' },
];

/* ---------------- lumières ---------------- */
/** sans halo (réglage bas, tactile), les ampoules sont dessinées plus grosses pour rester visibles */
const BULB = () => (IS_TOUCH || qName === 'low' ? 1.9 : 1);
/** guirlande lumineuse le long d'une ligne brisée : fil et ampoules (n par mètre) */
export function garland(R, pts, o = {}) {
  const per = o.per || 14, size = (o.size || 0.016) * BULB(), col = o.col || WARMW;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L * per));
    if (o.wire !== false) R.seg('iron', a, b, 0.004, '#1c241c');
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, j = o.jit || 0.012, s = size * (0.85 + R.r() * 0.4); R.put('bulb', 'lit', a[0] + (b[0] - a[0]) * t + (R.r() - 0.5) * j, a[1] + (b[1] - a[1]) * t + (R.r() - 0.5) * j, a[2] + (b[2] - a[2]) * t + (R.r() - 0.5) * j, X1, Y1, Z1, s, s, s, col); }
  }
}
/** ligne qui pend entre deux points (n segments, flèche sag) */
export const hang = (a, b, sag, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
export function candle(R, x, y, z, h = 0.2, col = '#efe6d2') { R.put('candle', 'linen', x, y, z, X1, Y1, Z1, 1.05, h, 1.05, col); R.put('flamelet', 'lit', x, y + h * 0.99, z, X1, Y1, Z1, 1.05, 1.05, 1.05, CANDLE); }
export function candlestick(R, x, y, z, h = 0.2, brass = '#b98a3a') { R.put('stick', 'brass', x, y, z, X1, Y1, Z1, 1, 1, 1, brass); candle(R, x, y + 0.135, z, h); }

/* ---------------- feuillage ---------------- */
const _q = V(0, 0, 0);
/** rameau en (x, y, z), couché dans la direction d (longueur L), éventail à plat autour de `up` */
export function sprig(R, x, y, z, d, L, col, w = 1, up = Y1) {
  const v = d.clone().normalize(), u = _q.copy(up).cross(v).lengthSq() < 1e-4 ? X1.clone() : up.clone().cross(v).normalize(), n = u.clone().cross(v);
  R.put('sprig', 'needle', x, y, z, u, v, n, L * w, L, L * w, col);
}
const GREENS = ['#23482e', '#2c573a', '#1d3f2a', '#38684a'];
/** core : teinte d'un cœur plus mince et garni de rameaux (hall, vu de jour) ; sans elle, le sapin de S06 */
export function xtree(R, x, z, h, rad, fete, lite, core = null) {
  const r = R.r, y0 = 0.22, B = fete.ball;
  R.put('vase', 'fabric', x, 0, z, X1, Y1, Z1, 2.6, 1.2, 2.6, '#6a4a2c');
  R.put('post', 'beam', x, 0.05, z, X1, Y1, Z1, 0.07, h - 0.1, 0.07, '#4a3322');
  R.put('spire', 'fabric', x, y0 + 0.16, z, X1, Y1, Z1, rad * (core ? 0.6 : 0.95), (h - y0) * (core ? 0.62 : 0.72), rad * (core ? 0.6 : 0.95), core || '#0a1a10');   // cœur sombre : on ne voit pas au travers
  if (core) for (let i = 0, n = lite ? 110 : 190; i < n; i++) { const t = 1 - Math.sqrt(1 - (i + 0.5) / n * 0.97), a = i * 2.39996, q = rad * 0.5 * (1 - t), v = V(Math.sin(a), 0.1 + 0.5 * t, Math.cos(a)); sprig(R, x + v.x * q, y0 + 0.1 + t * (h - y0 - 0.2), z + v.z * q, v, 0.24 - 0.06 * t, R.jit(GREENS[i % 4], 0.3), 1.15); }
  const at = (t) => rad * Math.pow(1 - t, 0.85) + 0.05, rows = lite ? 12 : 16;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 0.2), R1 = at(t), y = y0 + 0.12 + t * (h - y0 - 0.12), nb = Math.max(7, Math.round((lite ? 13 : 19) * Math.pow(1 - t, 0.6))), off = r() * TAU;
    for (let b = 0; b < nb; b++) {
      const a = off + (b + r() * 0.6) / nb * TAU, k = 0.74 + r() * 0.42, L = R1 * k, dir = V(Math.sin(a), 0, Math.cos(a)), dr = -0.32 - 0.18 * (1 - t) + r() * 0.16;
      const l = Math.max(0.2, Math.min(0.46, L * 0.7)), s = Math.max(0, L - l * 0.92), c = R.jit(GREENS[(b + i) % 4], 0.3), v = dir.clone(); v.y = dr + 0.22;
      sprig(R, x + dir.x * s, y - s * 0.24, z + dir.z * s, v, l, c, 0.95);
      if (L > 0.4) sprig(R, x + dir.x * s * 0.45, y - s * 0.05, z + dir.z * s * 0.45, V(dir.x, dr, dir.z), l * 1.05, dk(c, 0.7), 1.1);
    }
  }
  sprig(R, x, h - 0.24, z, V(0.02, 1, 0), 0.28, GREENS[1], 0.8, Z1); for (let i = 0; i < 34; i++) { const a = i * 2.4, q = i / 34; sprig(R, x, h - 0.62 + q * 0.48, z, V(Math.sin(a), 0.75 + q, Math.cos(a)), 0.24 - q * 0.08, R.jit(GREENS[i % 4], 0.3), 1.0); }
  const spot = (t, a, k) => { const q = at(t) * k; return [x + Math.sin(a) * q, y0 + 0.12 + t * (h - y0 - 0.12) - q * 0.3, z + Math.cos(a) * q]; };
  const N = lite ? 150 : 270; for (let i = 0; i < N; i++) { const t = 1 - Math.sqrt(1 - (i + 0.5) / N * 0.985), p = spot(t, i * 2.39996 + r() * 0.5, (BULB() > 1 ? 0.98 : 0.8) + r() * 0.3), s = (0.0115 + r() * 0.005) * BULB() * (BULB() > 1 ? 1.35 : 1); R.put('bulb', 'lit', p[0], p[1], p[2], X1, Y1, Z1, s, s, s, WARMW); }
  const M = lite ? 16 : 26; for (let i = 0; i < M; i++) { const t = 0.04 + 0.88 * (1 - Math.sqrt(1 - (i + 0.5) / M)), p = spot(t, i * 2.39996 * 1.7 + r(), 1.0), s = 0.05 + r() * 0.022; R.put('globe', 'ceramic', p[0], p[1] - 0.04, p[2], X1, Y1, Z1, s, s, s, B[i % B.length]); R.put('post', 'brass', p[0], p[1] - 0.045 + s / 2, p[2], X1, Y1, Z1, 0.012, 0.012, 0.012, '#c9a24a'); }
  R.put('star', 'brass', x, h + 0.05, z, X1, Y1, Z1, 0.17, 0.17, 0.17, '#e0a43a');
  R.solid(x - rad * 0.8, x + rad * 0.8, z - rad * 0.8, z + rad * 0.8);
}
export function gift(R, x, z, w, h, d, a, col, rib, y = 0) {
  const f = R.f(x, z, a); f.box('plastic', 0, y + h / 2, 0, w, h, d, col);
  const e = 0.004, q = Math.min(0.032, w * 0.16); f.box('linen', 0, y + h / 2, 0, q, h + e, d + e, rib); f.box('linen', 0, y + h / 2, 0, w + e, h + e, q, rib);
  f.at('bow', 'linen', 0, y + h + 0.012, 0, 0.12, 0.11, 0.1, rib);
}
/** paquets au pied du sapin, du côté de la pièce (dir : angle vers la pièce) */
export function gifts(R, x, z, rad, dir, fete, n = 6) {
  const S = [[0.36, 0.26, 0.3], [0.2, 0.22, 0.2], [0.24, 0.2, 0.22], [0.26, 0.12, 0.18], [0.3, 0.15, 0.24], [0.16, 0.16, 0.16]], o = Math.floor(R.r() * 4); let top = null;
  for (let i = 0; i < n; i++) { const a = dir + (i - (n - 1) / 2) * 0.46 + (R.r() - 0.5) * 0.12, k = rad * (0.98 + R.r() * 0.24) + (i % 2) * 0.1, [w, h, d] = S[(i + o) % 6], px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k; gift(R, px, pz, w, h, d, a + (R.r() - 0.5) * 0.7, fete.gift[(i + o) % 4], fete.rib[i % 3]); if (i === 2) top = [px, pz, h]; }
  if (top) gift(R, top[0], top[1], 0.17, 0.11, 0.13, R.r() * 3, fete.gift[(o + 3) % 4], fete.rib[(o + 1) % 3], top[2]);
}
/** couronne de sapin sur un mur (repère f : dos au mur) */
export function wreath(R, f, y, rad = 0.23, berries = '#a8141c') {
  const [cx, cz] = f.p(0, 0.05), n = 40;
  { const [ax, az] = f.p(0, 0.035); R.put('ring', 'beam', ax, y, az, f.u, Y1, f.n, rad * 2, rad * 2, rad * 2.2, '#1c1a10'); }
  for (let i = 0; i < n; i++) for (const k of [0, 1]) {
    const a = (i + k * 0.5) / n * TAU, rr = rad * (k ? 1.1 : 0.9), ux = f.u, p = [cx + ux.x * Math.sin(a) * rr, y + Math.cos(a) * rr, cz + ux.z * Math.sin(a) * rr], ta = a + Math.PI / 2 - (k ? 0.5 : -0.35);
    const d = ux.clone().multiplyScalar(Math.sin(ta)).addScaledVector(Y1, Math.cos(ta)).addScaledVector(f.n, 0.12 + R.r() * 0.25); sprig(R, p[0], p[1], p[2], d, 0.21 + R.r() * 0.07, R.jit(dk(GREENS[i % 4], 0.66), 0.3), 1.25, f.n);
  }
  if (berries) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, s = 0.02; R.put('globe', 'ceramic', cx + f.u.x * Math.sin(a) * rad + f.n.x * 0.05, y + Math.cos(a) * rad, cz + f.u.z * Math.sin(a) * rad + f.n.z * 0.05, X1, Y1, Z1, s, s, s, berries); }
}
/** guirlande de rameaux posée le long d'une ligne */
export function greens(R, a, b, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(L * (o.per || 16)), d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, s = i % 2 ? 1 : -1, w = V(d.x * s, 0.05 + R.r() * 0.25 - (o.drop || 0), d.z * s); w.x += (R.r() - 0.5) * 0.9 * Math.abs(d.z) + (o.ox || 0); w.z += (R.r() - 0.5) * 0.9 * Math.abs(d.x) + (o.oz || 0); sprig(R, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + R.r() * 0.012, a[2] + (b[2] - a[2]) * t, w, (o.len || 0.17) * (0.8 + R.r() * 0.4), R.jit(GREENS[i % 4], 0.3), 0.9); }
}

/* ---------------- cheminée ---------------- */
/** flammes, bûches, chenets et braises dans un foyer de largeur w ; (0, y, lz) : sol du foyer */
export function fire(R, f, y, lz, w, I = 26, o = {}) {
  const r = R.r, q = [], P = (lx, dz) => f.p(lx, lz + dz);
  f.box('iron', 0, y + 0.006, 0 + lz, w * 0.9, 0.012, 0.34, '#1a1614');
  if (!o.small) for (const s of [-1, 1]) { f.box('iron', s * w * 0.3, y + 0.13, lz + 0.17, 0.022, 0.26, 0.022, '#2a2624'); f.at('globe', 'iron', s * w * 0.3, y + 0.28, lz + 0.17, 0.045, 0.045, 0.045, '#3a3430'); f.box('iron', s * w * 0.3, y + 0.08, lz, 0.018, 0.018, 0.34, '#2a2624'); f.box('iron', s * w * 0.3, y + 0.02, lz + 0.17, 0.09, 0.03, 0.03, '#2a2624'); }
  if (!o.small) f.box('iron', 0, y + 0.115, lz + 0.17, w * 0.6, 0.016, 0.016, '#2a2624');
  const ks = o.small ? 0.62 : 1, lg = [[-0.02, 0.13, 0.07, 0.72, 0.1, 0.05], [0.03, 0.13, -0.05, 0.68, 0.11, -0.08], [0.0, 0.22, 0.02, 0.6, 0.09, 0.2]];
  for (const [x, h, z, L, d, a] of lg) { const g = f.sub(x * w, lz + z, a), [px, pz] = g.p(0, 0); R.put('log', 'beam', px, y + h * ks, pz, Y1.clone().negate(), g.u, g.n, d * ks, L * w * 0.92, d * ks, '#2c1a10'); }
  for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * w * 0.68, z = (r() - 0.5) * 0.24, s = (0.018 + r() * 0.03) * ks, k = Math.pow(r(), 1.6) * (1 - Math.abs(x) / w); f.at('coal', 'lit', x, y + 0.025 + r() * 0.03, lz + 0.03 + z, s * 1.4, s, s * 1.2, glow(0.15 + 3 * k, 0.012 + 0.62 * k * k, 0.002 + 0.02 * k * k)); }
  for (let i = 0; i < 40; i++) f.at('coal', 'fabric', (r() - 0.5) * w * 0.82, y + 0.012, lz + (r() - 0.5) * 0.3, 0.04 + r() * 0.04, 0.02, 0.04, r() < 0.5 ? '#241d1a' : '#3a332e');
  const T = [[-0.04, 0.02, 0.46, 0.98], [-0.17, 0.06, 0.32, 0.66], [0.15, 0.05, 0.34, 0.74], [0.04, 0.09, 0.4, 0.52], [0.27, 0.0, 0.22, 0.42], [-0.27, 0.01, 0.22, 0.38]];
  (o.small ? T.slice(0, 3) : T).forEach(([x, z, ww, hh], i) => { if (o.small) { ww *= 0.8; hh *= 0.85; } const [px, pz] = P(x * w, z); q.push([px, y + 0.09 * ks, pz, ww * w * 0.75, hh * Math.min(1, w * 0.8), f.a + (i % 3 - 1) * 0.25, r()]); });
  const m = new THREE.Mesh(flameGeo(q), flameMat()); m.renderOrder = 3; m.frustumCulled = false;
  f.light(o.lx || 0, y + (o.ly ?? 0.5), lz + (o.lz ?? 0.17), new THREE.Color(1, 0.47, 0.16), I);
  R.fires.push({ meshes: [m], light: R.lights[R.lights.length - 1], base: I, t: r() * 10 });
}
/** grande cheminée de ferme adossée au mur : jambages de granit, linteau de bois, tablette et hotte d'enduit */
export function fireplace(R, f, o) {
  const w = o.w || 1.55, h = o.h || 1.12, j = 0.3, d = 0.62, H = R.H, r = R.r, st = o.stone || '#b3a690', W = w + 2 * j;
  f.box('moellon', 0, 0.04, d / 2 + 0.1, W + 0.24, 0.08, d + 0.2, dk(st, 0.6));   // sole
  for (const s of [-1, 1]) { let y = 0.08; for (const k of [0.36, 0.3, 0.38]) { const hh = k * (h - 0.0) / 1.04; f.box('moellon', s * (w / 2 + j / 2), y + hh / 2, d / 2 + (r() - 0.5) * 0.01, j - 0.004, hh - 0.006, d, R.jit(st, 0.2)); y += hh; } }
  // intérieur du foyer : contrecœur et joues noircis
  f.box('soot', 0, h / 2 + 0.1, 0.03, w, h + 0.2, 0.06, '#1b0e08');
  for (const s of [-1, 1]) f.box('soot', s * (w / 2 - 0.012), h / 2 + 0.05, d * 0.32, 0.024, h, d * 0.6, '#2a160d');
  f.box('iron', 0, h + 0.2, d * 0.42, w, 0.02, d * 0.8, '#0e0b0a');   // avaloir
  // linteau de bois, tablette
  const ly = 0.08 + h + 0.1; f.box('beam', 0, ly, d - 0.04, W + 0.3, 0.2, 0.2, o.lintel || '#5a3820'); for (const s of [-1, 1]) f.box('beam', s * (w / 2 + j / 2), ly, d / 2 - 0.08, j, 0.2, d - 0.16, dk(o.lintel || '#5a3820', 0.8));
  f.box('moellon', 0, ly + 0.125, d / 2 + 0.05, W + 0.42, 0.05, d + 0.16, dk(st, 0.85));
  const y0 = ly + 0.15; f.at('hood', 'plaster', 0, y0, 0, W + 0.06, H - y0 + 0.02, d + 0.02, o.plaster || '#e6d3ac');
  // tranches d'orange séchées ou pommes de pin sur le linteau, guirlande de rameaux et de lumière sur la tablette
  const n = 11; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (W + 0.02), yy = ly - 0.0 + 0.035 * Math.cos(i * Math.PI); f.tilt('disc', 'ceramic', x, yy, d + 0.066, 0.055, 0.008, 0.055, Math.PI / 2, i % 2 ? '#b8501c' : '#c96a24'); }
  const [ax, az] = f.p(-(W + 0.3) / 2, d + 0.06), [bx, bz] = f.p((W + 0.3) / 2, d + 0.06); greens(R, [ax, ly + 0.165, az], [bx, ly + 0.165, bz], { per: 17, len: 0.15 });
  const g = []; for (let i = 0; i <= 26; i++) { const t = i / 26; g.push([ax + (bx - ax) * t, ly + 0.185 + 0.012 * Math.sin(i * 2.1), az + (bz - az) * t + 0.03 * Math.sin(i * 1.3)]); } garland(R, g, { per: 34, size: 0.015, jit: 0.03 });
  fire(R, f, 0.08, 0.33, w, o.I);
  f.solid(0, d / 2 + 0.05, W + 0.3, d + 0.2);
  return { ly, y0, d, W, w };
}
/** mur de moellons : assises irrégulières posées en légère saillie (repère f : dos au mur ; skip(x, y) : pierre cachée) */
export function rubble(R, f, w, h, cols, skip, pair = 0.35) {
  let y = 0; while (y < h - 0.04) {
    let hh = 0.12 + R.r() * 0.15; if (h - y - hh < 0.09) hh = h - y; let x = -w / 2;
    while (x < w / 2 - 0.02) { let l = hh * (1.15 + R.r() * 1.9); if (w / 2 - x - l < 0.14) l = w / 2 - x; const xc = x + l / 2, yc = y + hh / 2; if (!skip || !skip(xc, yc, l, hh)) { const dd = 0.05 + R.r() * 0.035; const c = R.jit(R.pick(cols), 0.7), two = hh > 0.2 && R.r() < pair, q = (yy, h2) => f.at('rock' + Math.floor(R.r() * 4), 'moellon', xc, yy, dd / 2 - 0.004, l - 0.004, h2 - 0.004, dd * 1.3, c); if (two) { q(yc - hh / 4, hh / 2); q(yc + hh / 4, hh / 2); } else q(yc, hh); } x += l; }
    y += hh;
  }
}
/** dalles d'ardoise en bandes (le long de z), joints en creux */
export function flags(R, cols, joint = '#4a4038') {
  const { W, D } = R; R.box('slate', 0, -0.055, 0, W + 0.4, 0.1, D + 0.4, joint);
  const n = Math.round(W / 0.66), bw = W / n;
  for (let i = 0; i < n; i++) { let z = -D / 2 - R.r() * 0.8; while (z < D / 2) { const l = 0.62 + R.r() * 0.55, a = Math.max(z, -D / 2 - 0.05), b = Math.min(z + l, D / 2 + 0.05); if (b - a > 0.03) R.box('slate', -W / 2 + (i + 0.5) * bw, -0.01 + (R.r() - 0.5) * 0.0025, (a + b) / 2, bw - 0.011, 0.03, b - a - 0.011, R.jit(R.pick(cols), 0.3)); z += l; } }
}
/** solives serrées en travers et poutre maîtresse en long (x = xm), plancher sombre au-dessus */
export function beams(R, ess, xm, o = {}) {
  const { W, D, H } = R, st = o.step || 0.52, jh = 0.13, n = Math.round(D / st);
  for (let i = 0; i < n; i++) { const z = -D / 2 + (i + 0.5) * D / n; R.box('beam', 0, H - jh / 2, z, W + 0.1, jh, 0.105 + R.r() * 0.02, R.jit(ess.joist, 0.2)); }
  if (xm != null) { const mh = 0.24, mw = 0.25; R.box('beam', xm, H - jh - mh / 2 + 0.05, (o.z0 || 0) / 2, mw, mh, D - (o.z0 || 0), ess.main); return H - jh - mh + 0.05; }
  return H - jh;
}

/* ---------------- table et chaises ---------------- */
/** chaise paillée à barreaux ; assise à 0,45 m, dossier vers −z */
export function strawChair(f, col, straw = '#d8b25c') {
  const w = 0.42, d = 0.38, b = dk(col, 0.92);
  for (const s of [-1, 1]) {
    f.at('post', 'wood', s * w / 2, 0, d / 2, 0.036, 0.47, 0.036, col); f.at('finial', 'wood', s * w / 2, 0.465, d / 2, 0.036, 0.03, 0.036, col);
    f.at('post', 'wood', s * w / 2, 0, -d / 2, 0.036, 0.47, 0.036, col);
    { const L = 0.58, t = -0.13, [x, z] = f.p(s * w / 2, -d / 2), v = Y1.clone().multiplyScalar(Math.cos(t)).addScaledVector(f.n, Math.sin(t)), n = f.n.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y1, -Math.sin(t)); f.R.put('post', 'wood', x, 0.45, z, f.u, v, n, 0.034, L, 0.034, col); f.R.put('finial', 'wood', x + v.x * L, 0.45 + v.y * L, z + v.z * L, f.u, v, n, 0.034, 0.045, 0.034, col); }
    for (const y of [0.16, 0.3]) { const [x, z] = f.p(s * w / 2, 0); f.R.put('rung', 'wood', x, y, z, f.u.clone().negate(), f.n, Y1, 0.024, d, 0.024, b); }
  }
  for (const y of [0.2, 0.33]) { const [x, z] = f.p(0, d / 2); f.R.put('rung', 'wood', x, y, z, Y1.clone().negate(), f.u, f.n, 0.024, w, 0.024, b); }
  { const [x, z] = f.p(0, -d / 2); f.R.put('rung', 'wood', x, 0.24, z, Y1.clone().negate(), f.u, f.n, 0.024, w, 0.024, b); }
  for (let i = 0; i < 4; i++) { const y = 0.13 + i * 0.125, t = -0.13; f.tilt('slat', 'wood', 0, 0.45 + y * Math.cos(t), -d / 2 + y * Math.sin(t), w - 0.02, 0.062 + i * 0.006, 0.028, t, col); }
  f.at('seat', 'straw', 0, 0.427, 0, w + 0.03, 0.05, d + 0.03, straw);
}
/** table de ferme : plateau de planches en long, alèses, pieds carrés (len le long de z local) */
export function farmTable(f, w, len, h, col) {
  const n = 4, bw = w / n, e = 0.2; for (let i = 0; i < n; i++) f.box('wood', -w / 2 + (i + 0.5) * bw, h - 0.022, 0, bw - 0.004, 0.044, len - 2 * e - 0.003, f.R.jit(col, 0.16));
  for (const s of [-1, 1]) f.box('wood', 0, h - 0.022, s * (len / 2 - e / 2), w, 0.044, e, f.R.jit(col, 0.14));
  for (const s of [-1, 1]) { f.box('wood', s * (w / 2 - 0.09), h - 0.1, 0, 0.03, 0.11, len - 0.3, dk(col, 0.8)); f.box('wood', 0, h - 0.1, s * (len / 2 - 0.12), w - 0.2, 0.11, 0.03, dk(col, 0.8)); for (const q of [-1, 1]) f.box('wood', s * (w / 2 - 0.09), (h - 0.044) / 2, q * (len / 2 - 0.12), 0.095, h - 0.044, 0.095, dk(col, 0.88)); }
}
/** couvert : assiettes, serviette ou couronne de papier, couverts, verres (le convive regarde vers −z local) */
export function setting(f, y, o) {
  const R = f.R, g = o.glass || '#dfe6e2';
  f.k('plate', 'ceramic', 0, y, 0, 1.06, o.plate || '#e8e2d4'); f.k('plate', 'ceramic', 0, y + 0.017, 0, 0.8, o.plate2 || '#eee9dd');
  if (o.crown) f.k('crown', 'linen', 0.0, y + 0.024, 0, 0.92, o.crown); else { f.sub(0, 0, 0.5).box('linen', 0, y + 0.036, 0, 0.11, 0.014, 0.11, o.napkin || '#a03028'); }
  f.box('metal', -0.17, y + 0.003, 0.0, 0.016, 0.004, 0.19, '#b9b4a8'); f.box('metal', 0.17, y + 0.003, 0.0, 0.014, 0.004, 0.2, '#b9b4a8'); f.box('metal', 0.195, y + 0.003, 0.01, 0.014, 0.004, 0.17, '#b9b4a8');
  f.k('tumbler', 'crystal', 0.12, y, -0.17, 1.0, g); f.k('wine', 'crystal', 0.03, y, -0.2, 1.0, g);
  if (o.wine) f.at('disc', 'plastic', 0.03, y + 0.128, -0.2, 0.062, 0.045, 0.062, o.wine);
  void R;
}
export function bottle(f, lx, y, lz, champ, col, foil) {
  if (champ) { f.k('champ', 'bottle', lx, y, lz, 1, col || '#0f2214'); f.k('label2', 'linen', lx, y, lz, 1, '#e8dfc8'); f.k('foil', 'brass', lx, y, lz, 1, foil || '#1c3a24'); }
  else { f.k('bottle', 'bottle', lx, y, lz, 1, col || '#14200f'); f.k('label', 'linen', lx, y, lz, 1, '#e4d9be'); f.at('foil', 'plastic', lx, y - 0.02, lz, 0.96, 1, 0.96, foil || '#5a1420'); }
}

/* ---------------- vaisselier ---------------- */
/** porte de planches à pentures de fer (repère f : dos au mur), petit carreau en option */
export function plankDoor(f, w, h, col) {
  const n = 5, bw = (w - 0.06) / n; for (let i = 0; i < n; i++) f.box('beam', -w / 2 + 0.03 + (i + 0.5) * bw, h / 2, 0.02, bw - 0.004, h - 0.02, 0.05, f.R.jit(col, 0.22));
  for (const y of [0.42, h - 0.45]) { f.box('beam', 0, y, 0.05, w - 0.1, 0.12, 0.028, dk(col, 0.86)); f.box('iron', w * 0.14, y, 0.068, w * 0.62, 0.035, 0.008, '#1c1815'); f.at('globe', 'iron', -w * 0.17, y, 0.068, 0.05, 0.05, 0.014, '#1c1815'); }
  f.box('iron', -w / 2 + 0.12, 1.03, 0.052, 0.05, 0.2, 0.01, '#1c1815'); f.box('iron', -w / 2 + 0.17, 1.05, 0.085, 0.13, 0.02, 0.02, '#2a2420');
}
export function dresser(f, w, H, col, R) {
  const d = 0.48, h0 = 0.88, side = dk(col, 0.92), n = Math.round(w / 0.62), cw = w / n;
  f.box('wood', 0, h0 / 2 + 0.03, 0, w - 0.02, h0 - 0.06, d - 0.03, dk(col, 0.78), true); f.box('wood', 0, 0.05, 0.01, w + 0.02, 0.1, d + 0.01, side); f.box('wood', 0, h0 + 0.018, 0.015, w + 0.08, 0.036, d + 0.05, dk(col, 0.86));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * cw, z = d / 2 - 0.012, c = R.jit(col, 0.12);
    f.box('wood', x, h0 - 0.12, z, cw - 0.045, 0.15, 0.022, c); f.k('globe', 'wood', x, h0 - 0.12, z + 0.024, 0.032, dk(col, 0.55));
    const dh = h0 - 0.36, y = 0.12 + dh / 2; for (const s of [-1, 1]) { f.box('wood', x + s * (cw / 2 - 0.055), y, z, 0.07, dh, 0.022, c); f.box('wood', x, y + s * (dh / 2 - 0.038), z - 0.001, cw - 0.16, 0.076, 0.021, c); }
    f.box('wood', x, y, z - 0.006, cw - 0.2, dh - 0.19, 0.02, dk(c, 0.95)); f.k('globe', 'wood', x + (i % 2 ? -1 : 1) * (cw / 2 - 0.055), y + 0.06, z + 0.024, 0.028, dk(col, 0.55));
  }
  // haut : montants, fond, trois tablettes, corniche
  const top = Math.min(H - 0.3, 2.12), du = 0.27, zu = -d / 2 + du / 2; f.box('wood', 0, (h0 + top) / 2, -d / 2 + 0.012, w - 0.06, top - h0, 0.02, dk(col, 0.62));
  for (const s of [-1, 1]) f.box('wood', s * (w / 2 - 0.03), (h0 + top) / 2, zu, 0.028, top - h0, du, side);
  f.box('wood', 0, top, zu + 0.01, w + 0.02, 0.045, du + 0.03, side); f.box('wood', 0, top + 0.035, zu + 0.025, w + 0.09, 0.035, du + 0.07, col);
  const rows = 3, sh = (top - h0 - 0.05) / rows, P = R.pick([['#ded7c8', null], ['#d8dcd8', '#35588a'], ['#dcd2bc', '#8a3a22']]);
  for (let k = 0; k < rows; k++) {
    const y = h0 + 0.036 + k * sh; if (k) { f.box('wood', 0, y - 0.012, zu, w - 0.07, 0.024, du - 0.01, side); f.box('wood', 0, y + 0.02, zu + du / 2 - 0.05, w - 0.07, 0.012, 0.01, side); }
    const m = Math.floor((w - 0.16) / 0.285); for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * 0.285, t = Math.PI / 2 - 0.2, s = 1.0; f.tilt('plate', 'ceramic', x, y + 0.133 * s, -d / 2 + 0.075, s, s, s, t, P[0]); if (P[1]) f.tilt('disc', 'ceramic', x, y + 0.135 * s, -d / 2 + 0.0835, 0.1, 0.003, 0.1, t, P[1]); }
    if (k) for (let i = 0; i < 4; i++) if (R.r() < 0.45) f.k('mug', 'ceramic', -w / 2 + 0.2 + i * (w - 0.4) / 3, y, zu + 0.075, 0.9, R.pick(['#c9bda6', '#7a3a26', '#3f5a6a', '#d8cbb0']));
  }
  // sur le plateau : cruche, pain, bougie
  f.k('vase', 'ceramic', -w * 0.34, h0 + 0.036, 0.08, 1.15, R.pick(['#8a5a34', '#4f6a72', '#cfc3aa'])); f.at('disc', 'wood', w * 0.12, h0 + 0.045, 0.09, 0.3, 0.018, 0.22, '#9a6a3a'); f.at('loaf', 'fabric', w * 0.12, h0 + 0.095, 0.09, 0.25, 0.14, 0.13, '#a8682c');
}

/* ---------------- fenêtre profonde, rideaux, suspension ---------------- */
/** fenêtre à petits bois au fond d'une embrasure ; f : repère du mur (dos au mur, à l'aplomb de l'ouverture) */
export function deepWindow(R, f, w, v0, v1, o = {}) {
  const T = R.T || 0.2, h = v1 - v0, vc = (v0 + v1) / 2, z = -T + 0.07, fr = o.frame || '#cfc6b2', s0 = 0.05;
  for (const s of [-1, 1]) { f.box('wood', s * (w / 2 - s0 / 2), vc, z, s0, h, 0.06, fr); f.box('wood', 0, vc + s * (h / 2 - s0 / 2), z, w, s0, 0.06, fr); }
  f.box('wood', 0, vc, z + 0.004, 0.055, h, 0.06, fr);
  for (const s of [-1, 1]) for (let k = 1; k < 3; k++) f.box('wood', s * w / 4, v0 + (h * k) / 3, z, w / 2, 0.022, 0.03, fr);
  f.box('glass', 0, vc, z, w - 0.06, h - 0.06, 0.008, '#dfe8ee'); f.box('dusk', 0, vc, z - 0.012, w - 0.04, h - 0.04, 0.002, '#ffffff');
  f.box('wood', 0, v0 + 0.012, -T / 2 + 0.06, w - 0.004, 0.03, T + 0.02, o.sill || '#7a5232');
}
export function curtains(f, w, v0, v1, col, o = {}) {
  const y1 = v1 + 0.14, y0 = o.long ? 0.03 : v0 - 0.18, cw = o.cw || Math.min(0.42, w * 0.36);
  for (const s of [-1, 1]) { f.at('drape', 'linen', s * (w / 2 + cw * 0.28), y0, 0.09, cw, y1 - y0, 0.05, f.R.jit(col, 0.08)); }
  f.at('rod', 'iron', 0, y1 + 0.012, 0.09, w + cw * 2 + 0.16, 0.018, 0.018, '#241c18'); for (const s of [-1, 1]) { f.k('globe', 'iron', s * (w / 2 + cw + 0.09), y1 + 0.012, 0.09, 0.036, '#241c18'); f.box('iron', s * (w / 2 + cw + 0.03), y1 + 0.004, 0.045, 0.012, 0.012, 0.085, '#241c18'); }
}
export function shade(R, x, z, y, col, lit = 1, s = 1) {
  R.seg('iron', [x, y + 0.19 * s, z], [x, R.H, z], 0.006, '#191512'); R.put('shade', 'iron', x, y, z, X1, Y1, Z1, s, s, s, col); R.put('globe', 'lit', x, y + 0.045 * s, z, X1, Y1, Z1, 0.055 * s, 0.055 * s, 0.055 * s, glow(7 * lit, 4.4 * lit, 2.1 * lit));
}
/** coin lecture : fauteuil rembourré et peau de mouton */
export function armchair(f, col, fleece = '#d9cfba') {
  const c = C(col), leg = '#4a2e1a'; for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('post', 'wood', sx * 0.3, 0, sz * 0.28, 0.045, 0.16, 0.045, leg);
  f.at('pillow', 'fabric', 0, 0.25, 0, 0.74, 0.24, 0.74, dk(c, 0.9)); f.at('pillow', 'fabric', 0, 0.42, 0.05, 0.54, 0.2, 0.62, c);
  f.tilt('pillow', 'fabric', 0, 0.72, -0.3, 0.72, 0.82, 0.22, -0.16, c); for (const s of [-1, 1]) f.at('pillow', 'fabric', s * 0.35, 0.44, 0.02, 0.17, 0.38, 0.7, dk(c, 0.95));
  if (fleece) { f.at('fleece', 'fabric', 0, 0.515, 0.1, 0.58, 0.05, 0.62, fleece); f.tilt('fleece', 'fabric', 0, 0.8, -0.2, 0.58, 0.05, 0.66, Math.PI / 2 - 0.16, fleece); }
  f.solid(0, 0, 0.78, 0.8);
}
/** petit train de bois, ours ou toupie, au sol */
export function toy(R, x, z, a, k, fete) {
  const f = R.f(x, z, a), wheel = (g, lx, lz) => { const [px, pz] = g.p(lx, lz); R.put('disc', 'wood', px, 0.022, pz, g.n, g.u, Y1, 0.044, 0.014, 0.044, '#2f2a26'); };
  if (k === 0) { const cols = ['#c23a2a', '#d9a23a', '#2f7a5a']; for (let i = 0; i < 3; i++) { const g = f.sub(0, 0.16 - i * 0.15, i * 0.12); g.box('wood', 0, 0.036, 0, 0.07, 0.02, 0.12, '#b98850'); g.box('wood', 0, 0.072, i ? 0 : -0.02, 0.062, 0.05, i ? 0.1 : 0.06, cols[i]); if (!i) { g.at('disc', 'wood', 0, 0.085, 0.035, 0.026, 0.07, 0.026, '#2f2a26'); } for (const s of [-1, 1]) for (const q of [-0.035, 0.035]) wheel(g, s * 0.036, q); } }
  else if (k === 1) { const c = '#9a6a38'; f.at('globe', 'fabric', 0, 0.09, 0, 0.17, 0.19, 0.15, c); f.at('globe', 'fabric', 0, 0.225, 0.01, 0.13, 0.12, 0.12, c); f.at('globe', 'fabric', 0, 0.21, 0.065, 0.055, 0.045, 0.045, '#caa06a'); for (const s of [-1, 1]) { f.k('globe', 'fabric', s * 0.05, 0.275, 0, 0.045, dk(c, 0.85)); f.at('globe', 'fabric', s * 0.075, 0.04, 0.085, 0.065, 0.065, 0.12, dk(c, 0.92)); f.at('globe', 'fabric', s * 0.095, 0.13, 0.04, 0.055, 0.11, 0.06, dk(c, 0.92)); } f.at('bow', 'linen', 0, 0.165, 0.07, 0.07, 0.06, 0.05, fete.rib[2]); }
  else { for (let i = 0; i < 7; i++) { const s = 0.065, l = i < 4 ? 0 : i < 6 ? 1 : 2, j = [0, 1, 2, 3, 0.5, 1.6, 1][i]; f.sub(-0.12 + j * 0.078, (i * 37 % 5) * 0.006, (i * 53 % 7) * 0.09 - 0.25).box('wood', 0, s / 2 + l * s, 0, s, s, s, ['#c23a2a', '#d9a23a', '#2f7a5a', '#2f5f9a'][i % 4]); } }
}

/* ---------------- appartements, studios, bar ---------------- */
/** poêle à bois : corps de fonte, vitre sur les flammes, tuyau jusqu'au plafond (repère f : dos au mur) */
export function stove(R, f, o = {}) {
  const w = 0.62, h = 0.6, d = 0.44, y0 = 0.24, z = 0.34, c = o.col || '#24211f', ir = (x, y, zz, a, b, e, k = c) => f.box('iron', x, y, z + zz, a, b, e, k);
  f.box('slate', 0, 0.012, 0.4, 1.05, 0.03, 0.95, '#4a4541');
  for (const s of [-1, 1]) { for (const q of [-1, 1]) ir(s * (w / 2 - 0.06), y0 / 2, q * (d / 2 - 0.07), 0.05, y0, 0.05); ir(s * (w / 2 - 0.04), y0 + h / 2, 0, 0.08, h, d); }
  ir(0, y0 + 0.04, 0, w, 0.08, d); ir(0, y0 + h - 0.05, 0, w, 0.1, d); ir(0, y0 + h + 0.015, 0, w + 0.06, 0.03, d + 0.05, dk(c, 1.3)); f.box('soot', 0, y0 + h / 2, z - d / 2 + 0.02, w - 0.1, h, 0.03, '#1b0e08');
  ir(0, y0 + 0.13, d / 2, w - 0.12, 0.03, 0.03, dk(c, 1.4)); ir(0, y0 + h - 0.13, d / 2, w - 0.12, 0.03, 0.03, dk(c, 1.4)); f.k('globe', 'brass', w / 2 - 0.05, y0 + h * 0.52, z + d / 2 + 0.02, 0.035, '#b98a3a');
  f.box('glass', 0, y0 + h / 2, z + d / 2 + 0.004, w - 0.16, h - 0.24, 0.006, '#dfe8ee');
  { const [x, zz] = f.p(0, z - 0.05); R.put('disc', 'iron', x, (y0 + h + R.H) / 2, zz, X1, Y1, Z1, 0.15, R.H - y0 - h, 0.15, c); R.put('disc', 'iron', x, y0 + h + 0.5, zz, X1, Y1, Z1, 0.17, 0.03, 0.17, dk(c, 1.4)); }
  fire(R, f, y0 + 0.085, z - 0.03, 0.44, o.I || 13, { small: true, lx: 0.3 * (o.side || 1), ly: 0.28, lz: d / 2 + 0.34 });
  // panier de bûches
  const g = f.sub(0.72 * (o.side || 1), 0.3, 0.2); g.box('wood', 0, 0.05, 0, 0.42, 0.03, 0.34, '#8a6236'); for (const s of [-1, 1]) g.box('wood', s * 0.21, 0.17, 0, 0.025, 0.3, 0.34, '#8a6236');
  for (let i = 0; i < 9; i++) { const r = i < 4 ? 0 : i < 7 ? 1 : 2, x = -0.15 + (i - [0, 4, 7][r]) * 0.1 + r * 0.05, [px, pz] = g.p(x, 0); R.put('log', 'beam', px, 0.115 + r * 0.088, pz, g.u, g.n, Y1.clone().negate(), 0.095, 0.33, 0.095, R.jit(i % 2 ? '#a3794c' : '#6f4f33', 0.2)); }
  f.solid(0, 0.32, 0.8, 0.64); g.solid(0, 0, 0.44, 0.36);
}
/** canapé garni : coussins gonflés, plaid jeté sur l'accoudoir */
export function cosySofa(f, w, col, acc, plaid) {
  const c = C(col), n = w > 1.6 ? 3 : w > 1.1 ? 2 : 1, iw = w - 0.4;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('post', 'wood', sx * (w / 2 - 0.12), 0, sz * 0.34, 0.05, 0.13, 0.05, '#5a3a22');
  f.at('pillow', 'fabric', 0, 0.23, 0, w, 0.24, 0.92, dk(c, 0.86)); f.tilt('pillow', 'fabric', 0, 0.56, -0.36, w - 0.06, 0.66, 0.22, -0.1, dk(c, 0.92));
  for (let i = 0; i < n; i++) { const x = -iw / 2 + (i + 0.5) * iw / n; f.at('pillow', 'fabric', x, 0.41, 0.08, iw / n - 0.01, 0.2, 0.74, f.R.jit(c, 0.1)); f.tilt('pillow', 'fabric', x, 0.68, -0.23, iw / n - 0.02, 0.44, 0.22, -0.2, f.R.jit(c, 0.12)); }
  for (const s of [-1, 1]) f.at('pillow', 'fabric', s * (w / 2 - 0.1), 0.44, 0.02, 0.22, 0.4, 0.92, dk(c, 0.94));
  if (acc) for (const s of [-1, 1]) f.sub(s * (iw / 2 - 0.2), -0.05, -s * 0.35).tilt('pillow', 'fabric', 0, 0.68, 0, 0.42, 0.4, 0.15, -0.28, s > 0 ? acc : dk(acc, 0.8));
  if (plaid) { const x = -(w / 2 - 0.1); f.box('linen', x, 0.652, 0.12, 0.27, 0.014, 0.52, plaid); for (const s of [-1, 1]) f.box('linen', x + s * 0.128, 0.52, 0.12, 0.014, 0.27, 0.52, plaid); for (let i = 0; i < 4; i++) f.box('linen', x, 0.661, -0.07 + i * 0.125, 0.275, 0.004, 0.03, dk(plaid, 1.6)); }
  f.solid(0, 0, w, 0.96);
}
export function cosyBed(f, wB, L, duvet, wood) {
  f.box('wood', 0, 0.2, 0, wB + 0.08, 0.2, L + 0.06, wood, true); for (const s of [-1, 1]) f.box('wood', s * wB / 2, 0.55, -L / 2 - 0.02, 0.07, 1.1, 0.07, wood); for (let i = 0; i < 4; i++) f.box('wood', 0, 0.42 + i * 0.18, -L / 2 - 0.02, wB, 0.14, 0.03, f.R.jit(wood, 0.12)); f.box('wood', 0, 0.42, L / 2 + 0.03, wB + 0.08, 0.36, 0.05, wood);
  f.at('pillow', 'linen', 0, 0.4, 0.01, wB, 0.26, L - 0.02, '#e9e2d2'); f.at('pillow', 'fabric', 0, 0.52, 0.22, wB + 0.12, 0.2, L * 0.74, duvet); f.at('pillow', 'linen', 0, 0.565, -L * 0.13, wB + 0.1, 0.14, 0.34, '#efe8d8');
  for (const s of wB > 1.2 ? [-1, 1] : [0]) f.tilt('pillow', 'linen', s * wB / 4, 0.62, -L / 2 + 0.27, (wB > 1.2 ? wB / 2 : wB) - 0.08, 0.42, 0.17, -0.95, '#f2ecdf');
  f.box('linen', 0, 0.628, L * 0.36, wB + 0.1, 0.016, 0.42, dk(duvet, 0.55));
}
/** petite table dressée : nappe, bougie, tasses ou assiettes selon la graine */
export function smallTable(f, w, d, h, col, o = {}) {
  const R = f.R; f.box('wood', 0, h - 0.02, 0, w, 0.04, d, col, o.solid !== false); f.box('wood', 0, h - 0.085, 0, w - 0.14, 0.09, d - 0.14, dk(col, 0.8));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('leg', 'wood', sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.075, h - 0.05, 0.075, dk(col, 0.88));
  if (o.cloth) { f.sub(0, 0, Math.PI / 4).box('linen', 0, h + 0.003, 0, Math.min(w, d) * 0.72, 0.004, Math.min(w, d) * 0.72, o.cloth); }
  const [cx, cz] = f.p(o.cx || 0, 0); candlestick(R, cx, h + 0.004, cz, 0.1 + R.r() * 0.08);
}
/** théière, tasses, livre, bol de noix : objets de vie sur une table */
export function teaThings(f, y, k, col) {
  const R = f.R; f.k('mug', 'ceramic', -0.14, y, 0.1, 1, col); f.k('mug', 'ceramic', 0.16, y, -0.08, 1, '#d9cdb4');
  if (k > 0.5) { f.sub(0.12, 0.12, 0.5).box('plastic', 0, y + 0.016, 0, 0.14, 0.03, 0.2, R.pick(['#7a2a22', '#2f4a5a', '#c9a24a'])); f.sub(0.12, 0.12, 0.42).box('linen', 0, y + 0.034, 0, 0.12, 0.005, 0.18, '#e9e0cc'); }
  else { f.k('bowl', 'ceramic', 0.02, y, 0.16, 1, '#7a5a3a'); for (let i = 0; i < 6; i++) f.k('globe', 'fabric', 0.02 + 0.03 * Math.cos(i * 1.1), y + 0.062, 0.16 + 0.03 * Math.sin(i * 1.1), 0.032, '#9a6a3a'); }
}
/** vieux skis de bois croisés (repère f : dos au mur) */
export function oldSkis(f, y) {
  for (const s of [-1, 1]) { const L = 1.75, t = s * 0.42, up = Y1.clone().multiplyScalar(Math.cos(t)).addScaledVector(f.u, Math.sin(t)), u = f.u.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y1, -Math.sin(t)), [x, z] = f.p(0, 0.04 + (s > 0 ? 0.03 : 0)); f.R.put('box', 'wood', x, y, z, u, up, f.n, 0.072, L, 0.014, '#a87444'); f.R.put('box', 'iron', x - up.x * 0.12, y - up.y * 0.12, z - up.z * 0.12, u, up, f.n, 0.078, 0.09, 0.022, '#4a2c1a'); f.R.put('ball', 'wood', x + up.x * L / 2, y + up.y * L / 2, z + up.z * L / 2, u, up, f.n, 0.072, 0.2, 0.016, '#a87444'); }
}
