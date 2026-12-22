// @ts-nocheck — module S09
/* S09, lot 2 : meubles et étals de la fromagerie, de la boucherie, de l'épicerie, des souvenirs et du local à skis. Même règle
   que shop-decor.ts : tout se pose dans un repère de meuble (Fr) ou dans la pièce (Room) ; seul R.r tire au sort.
   Marchandises : shop-goods.ts. */
import * as THREE from 'three';
import { dk, glow, rubble } from './room-decor';
import { LEDW, lite, print, woodShelves } from './shop-decor';
import './shop-goods';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X1 = V(1, 0, 0), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1), TAU = Math.PI * 2, W0 = '#ffffff';
/** teinte claire proche du blanc : nuance les atomes qui portent leurs propres couleurs */
export const nu = (R, k = 0.16) => R.jit(W0, k);

/** repère incliné : origine (x, y, z) du meuble f, tourné de a, penché de t vers l'avant (t > 0) */
export function tf(f, x, y, z, t = 0, a = 0) {
  const g = f.sub(x, z, a), R = f.R, u = g.u, v = Y1.clone().multiplyScalar(Math.cos(t)).addScaledVector(g.n, Math.sin(t)), n = g.n.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y1, -Math.sin(t));
  const P = (a, b, c) => [g.ox + u.x * a + v.x * b + n.x * c, y + u.y * a + v.y * b + n.y * c, g.oz + u.z * a + v.z * b + n.z * c];
  const T = { R, P, at(atom, mat, a, b, c, sx, sy, sz, col, spin = 0) { const p = P(a, b, c), cs = Math.cos(spin), sn = Math.sin(spin); R.put(atom, mat, p[0], p[1], p[2], u.clone().multiplyScalar(cs).addScaledVector(n, -sn), v, n.clone().multiplyScalar(cs).addScaledVector(u, sn), sx, sy, sz, col); },
    k(atom, mat, a, b, c, s, col, spin = 0) { T.at(atom, mat, a, b, c, s, s, s, col, spin); }, box(mat, a, b, c, sx, sy, sz, col) { T.at('box', mat, a, b, c, sx, sy, sz, col); },
    /** posé de travers : orientation tirée au sort, à k près */
    any(atom, mat, a, b, c, s, col, k = 1) { const p = P(a, b, c), e = new THREE.Euler((R.r() - 0.5) * 2.4 * k, R.r() * TAU, (R.r() - 0.5) * 2.4 * k), m = new THREE.Matrix4().makeRotationFromEuler(e), q = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]; m.extractBasis(...q); R.put(atom, mat, p[0], p[1], p[2], q[0], q[1], q[2], s, s, s, col); } };
  return T;
}
/** étagère murale à fond plein : aucun jour entre les planches du fond */
export function shelves(f, w, ys, d, col, o = {}) { const top = o.top ?? ys[ys.length - 1] + 0.42, y0 = o.y0 ?? 0; f.box('wood', 0, (y0 + top) / 2, 0.002, w, top - y0, 0.004, dk(col, 0.28)); return woodShelves(f, w, ys, d, col, o); }
/** faïence : carreaux « métro » posés en quinconce sur un mur (repère f : dos au mur) */
export function metro(f, x0, x1, y0, y1, col, o = {}) {
  const w = o.w || 0.2, h = o.h || 0.1, ny = Math.round((y1 - y0) / h), nx = Math.round((x1 - x0) / w); f.box('paint', (x0 + x1) / 2, (y0 + y1) / 2, 0.002, x1 - x0, y1 - y0, 0.004, o.joint || '#a89f8c');
  for (let j = 0; j < ny; j++) for (let i = -(j % 2); i < nx; i++) { const a = Math.max(x0, x0 + (i + (j % 2) / 2) * w), b = Math.min(x1, x0 + (i + 1 + (j % 2) / 2) * w); if (b - a > 0.02) f.box('tile', (a + b) / 2, y0 + (j + 0.5) * h, 0.008, b - a - 0.004, h - 0.004, 0.014, f.R.jit(o.band && o.band.includes(j) ? o.bandCol : col, 0.1)); }
}
/** carreaux en damier */
export function checker(R, s, a, b, joint = '#5a5046') {
  const { W, D } = R, nx = Math.round(W / s), nz = Math.round(D / s), w = W / nx, d = D / nz; R.box('slate', 0, -0.055, 0, W + 0.4, 0.1, D + 0.4, joint);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) R.box('slate', -W / 2 + (i + 0.5) * w, -0.01 + (R.r() - 0.5) * 0.0012, -D / 2 + (j + 0.5) * d, w - 0.006, 0.03, d - 0.006, R.jit((i + j) % 2 ? a : b, 0.16));
}
/** étiquette d'ardoise debout sur son pied */
export function tag(f, k, x, y, z, s = 1, t = -0.25) { f.tilt('box', 'iron', x, y + 0.036 * s, z - 0.004, 0.142 * s, 0.07 * s, 0.006, t, '#1c1a18'); print(f, 'tg_' + k, x, y + 0.036 * s, z, 0.132 * s, 0.06 * s, t); f.box('iron', x, y + 0.004, z - 0.006, 0.05 * s, 0.008, 0.03, '#1c1a18'); }
/** planchette et papier sous une pièce */
export function board1(f, x, y, z, w, d, col, paper = '#e9dfc8') { f.box('wood', x, y + 0.009, z, w, 0.018, d, col); if (paper) f.box('linen', x, y + 0.0195, z, w - 0.03, 0.003, d - 0.03, paper); return y + 0.021; }
export function parsley(f, x0, x1, y, z, n) { const R = f.R; for (let i = 0; i < n; i++) { const [px, pz] = f.p(x0 + ((x1 - x0) * (i + R.r() * 0.6)) / n, z + (R.r() - 0.5) * 0.02), a = R.r() * TAU; for (let k = 0; k < 2; k++) { const v = V(Math.sin(a + k * 2) * 0.8, 0.7, Math.cos(a + k * 2) * 0.8).normalize(), u = V(0, 0, 0).crossVectors(Y1, v).normalize(); R.put('sprig', 'needle', px, y, pz, u, v, u.clone().cross(v), 0.075, 0.075, 0.075, R.jit('#4f8a3a', 0.4)); } } }

/* ---------------- fromagerie ---------------- */
/** cave d'affinage : arche de pierre percée dans le mur du fond (ouverture 2,6 × 2,42 m), voûte, planches d'épicéa chargées */
export function cellar(R, S, cx, o) {
  const r = R.r, st = o.stone, L = 1.9; S.at('cavearch', 'plaster', cx, 0, 0, 1, 1, 1, o.wall); const n = 19;
  for (let i = 0; i < n; i++) { const a = Math.PI * (1 - (i + 0.5) / n), c = Math.cos(a), s = Math.sin(a), N = V(c / 1.15, s / 0.78, 0).normalize(), k = i === (n - 1) / 2, e = 0.12, [x, z] = S.p(cx + 1.15 * c + N.x * e, 0.0), up = S.u.clone().multiplyScalar(N.x).addScaledVector(Y1, N.y), u = S.u.clone().multiplyScalar(N.y).addScaledVector(Y1, -N.x), w = (Math.hypot(1.15 * s, 0.78 * c) * Math.PI) / n; R.put('box', 'moellon', x, 1.35 + 0.78 * s + N.y * e, z, u, up, S.n, w * 1.06 - 0.008, k ? 0.3 : 0.23, 0.16 + (k ? 0.03 : 0), R.jit(R.pick(st), 0.3)); }
  for (const q of [-1, 1]) for (let i = 0; i < 5; i++) S.box('moellon', cx + q * (1.27 + (i % 2) * 0.02), 0.135 + i * 0.27, 0, 0.24 + (i % 2) * 0.04, 0.262, 0.16, R.jit(R.pick(st), 0.3));
  // intérieur : sol, murs, voûte, fond de moellons
  S.box('slate', cx, -0.05, -0.2 - L / 2, 2.6, 0.1, L + 0.4, '#6a6258'); for (const q of [-1, 1]) S.box('moellon', cx + q * 1.29, 0.7, -0.2 - L / 2, 0.1, 1.4, L + 0.2, dk(st[1], 0.75)); S.at('cavevault', 'moellon', cx, 0, -0.28, 1, 1, L, dk(st[0], 0.8)); { const b = S.sub(cx, -0.26 - L); b.box('soot', 0, 1.1, -0.04, 2.6, 2.3, 0.04, '#3a3028'); rubble(R, b, 2.5, 2.2, st); }
  // étagères : montants et planches, meules serrées
  const rack = (g, w, d, per, s) => { for (const q of [-1, 1]) for (const z of [0.05, d - 0.04]) g.box('wood', q * (w / 2 - 0.03), 0.92, z, 0.05, 1.84, 0.05, dk(o.wood, 0.7)); for (let j = 0; j < 5; j++) { const y = 0.24 + j * 0.36; g.box('wood', 0, y, d / 2, w, 0.035, d, R.jit(o.wood, 0.16)); for (let i = 0; i < per; i++) { const k = (j * 2 + i + o.k) % 7, x = -w / 2 + ((i + 0.5) * w) / per, a = r() * TAU, z = d / 2 + (r() - 0.5) * 0.03, y1 = y + 0.018; if (k === 5) for (const q of [0, 1]) g.sub(x, z, a).at('racl', 'rind', 0, y1 + q * 0.082, 0, 1.25, 1.2, 1.25, nu(R, 0.24)); else if (k === 6) for (let q = 0; q < 3; q++) g.sub(x + (q - 1) * 0.0 + (q === 2 ? 0 : (q - 0.5) * 0.2), z, a).k('tomme', 'rind', 0, y1 + (q === 2 ? 0.08 : 0), 0, 0.98, nu(R, 0.24)); else g.sub(x, z, a).at('meule', 'rind', 0, y1, 0, s, 0.92, s, nu(R, 0.26)); } } };
  for (const q of [-1, 1]) rack(S.sub(cx + q * 1.22, -0.34 - 0.85, -q * Math.PI / 2), 1.62, 0.4, lite() ? 3 : 4, 0.66); rack(S.sub(cx, -0.2 - L), 1.5, 0.4, 3, 0.7);
  // lanterne sous la voûte
  { const [x, z] = S.p(cx, -0.75); R.seg('iron', [x, 1.96, z], [x, 2.2, z], 0.008, '#191512'); R.put('globe', 'lit', x, 1.89, z, X1, Y1, Z1, 0.09, 0.12, 0.09, glow(5, 3.1, 1.4)); R.put('disc', 'iron', x, 1.965, z, X1, Y1, Z1, 0.13, 0.02, 0.13, '#191512'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; R.put('disc', 'iron', x + Math.sin(a) * 0.06, 1.89, z + Math.cos(a) * 0.06, X1, Y1, Z1, 0.006, 0.15, 0.006, '#191512'); } R.put('disc', 'iron', x, 1.815, z, X1, Y1, Z1, 0.13, 0.012, 0.13, '#191512'); }
  { const [x, z] = S.p(cx, -0.55); R.light(x, 1.62, z, o.light, o.I || 5); }
}
/** couteau à deux manches, posé à plat le long de x */
export function cheeseKnife(f, x, y, z, a) { const g = f.sub(x, z, a); g.box('steel', 0, y + 0.012, 0, 0.36, 0.003, 0.045, '#c9c6be'); for (const s of [-1, 1]) g.rod('wood', s * 0.235, y + 0.016, 0, 0.12, 0.028, '#5a3420'); }
export function knife(f, x, y, z, a, L = 0.24, h = 0.04) { const g = f.sub(x, z, a); g.box('steel', L / 2, y + 0.004, 0, L, 0.0025, h, '#c9c6be'); g.box('wood', -0.065, y + 0.009, 0, 0.13, 0.018, 0.026, '#3a2218'); for (const s of [-1, 1]) g.at('disc', 'brass', -0.065 + s * 0.035, y + 0.0185, 0, 0.007, 0.002, 0.007, '#c9a24a'); }
/** chaudron de cuivre pendu à sa potence de bois */
export function copperPot(f, s = 1) { for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.4; const [x0, z0] = f.p(Math.sin(a) * 0.4 * s, Math.cos(a) * 0.4 * s), [x1, z1] = f.p(Math.sin(a) * 0.3 * s, Math.cos(a) * 0.3 * s); f.R.seg('iron', [x0, 0, z0], [x1, 0.24 * s, z1], 0.026, '#2a2521'); } f.at('hoop', 'iron', 0, 0.235 * s, 0, 0.6 * s, 0.022, 0.6 * s, '#2a2521'); f.k('cauldron', 'brass', 0, 0.2 * s, 0, s, '#c06a34'); f.tilt('anse', 'iron', 0, 0.575 * s, 0, s, s, s, -0.5, '#2a2521'); f.solid(0, 0, 0.76 * s, 0.76 * s); }

/* ---------------- boucherie ---------------- */
/** barre à dents de loup : tube, consoles, crochets ; renvoie la hauteur d'accroche */
export function hookRail(f, len, y, z) { f.rod('steel', 0, y, z, len, 0.03, '#b9b4aa'); const n = Math.round(len / 1.5); for (let i = 0; i <= n; i++) { const x = -len / 2 + 0.12 + (i * (len - 0.24)) / n; f.box('iron', x, y, z / 2, 0.03, 0.03, z, '#2a2624'); f.box('iron', x, y - 0.12, 0.02, 0.05, 0.3, 0.025, '#2a2624'); } return y - 0.055; }
export function hook(f, x, y, z) { f.box('steel', x, y + 0.03, z, 0.007, 0.07, 0.007, '#c9c4ba'); }
/** billot : bois debout, chants bagués, pieds tournés */
export function billot(f, w, d, h, col) {
  const R = f.R, t = 0.3, nx = Math.round(w / 0.085), nz = Math.round(d / 0.085); f.box('wood', 0, h - t / 2 - 0.004, 0, w - 0.004, t - 0.008, d - 0.004, dk(col, 0.7)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) f.box('wood', -w / 2 + ((i + 0.5) * w) / nx, h - 0.03 - 0.002 * R.r(), -d / 2 + ((j + 0.5) * d) / nz, w / nx - 0.002, 0.06, d / nz - 0.002, R.jit(col, 0.2));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { f.box('wood', 0, h - 0.095 - i * 0.056, s * (d / 2 - 0.004), w, 0.053, 0.02, R.jit(col, 0.24)); f.box('wood', s * (w / 2 - 0.004), h - 0.095 - i * 0.056, 0, 0.02, 0.053, d, R.jit(col, 0.24)); } for (const y of [h - 0.09, h - 0.25]) { for (const s of [-1, 1]) { f.box('iron', 0, y, s * (d / 2 + 0.008), w + 0.03, 0.022, 0.008, '#2a2624'); f.box('iron', s * (w / 2 + 0.008), y, 0, 0.008, 0.022, d + 0.03, '#2a2624'); } }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('leg', 'wood', sx * (w / 2 - 0.09), 0, sz * (d / 2 - 0.09), 0.13, h - t, 0.13, dk(col, 0.62)); f.box('wood', 0, 0.16, 0, w - 0.16, 0.035, d - 0.16, dk(col, 0.8)); f.solid(0, 0, w + 0.03, d + 0.03);
}
/** trancheuse à volant, laquée */
export function slicer(f, y, col) {
  const cr = '#e6e0d2'; f.box('iron', 0, y + 0.03, 0, 0.56, 0.05, 0.36, col); f.box('brass', 0, y + 0.03, 0.182, 0.5, 0.008, 0.004, '#c9a24a'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('disc', 'iron', sx * 0.23, y + 0.004, sz * 0.14, 0.04, 0.012, 0.04, '#1c1a18');
  f.box('iron', -0.02, y + 0.14, -0.08, 0.3, 0.18, 0.12, col); f.at('ball', 'iron', -0.02, y + 0.23, -0.08, 0.3, 0.1, 0.13, col); f.tilt('disc', 'steel', 0.02, y + 0.23, 0.0, 0.3, 0.008, 0.3, Math.PI / 2, '#dcd8d0'); f.tilt('disc', 'iron', 0.02, y + 0.23, 0.007, 0.1, 0.012, 0.1, Math.PI / 2, col); f.tilt('disc', 'brass', 0.02, y + 0.23, 0.015, 0.04, 0.01, 0.04, Math.PI / 2, '#c9a24a');
  f.box('steel', 0.02, y + 0.075, 0.1, 0.44, 0.012, 0.18, '#cfcabf'); f.box('steel', -0.16, y + 0.115, 0.1, 0.012, 0.08, 0.17, '#cfcabf'); f.sub(0.05, 0.1).k('roast', 'rind', 0, y + 0.082, 0, 0.95, '#ffffff'); { const g = f.sub(0.33, -0.05, Math.PI / 2); g.at('wheelspoke', 'iron', 0, y + 0.23, 0, 1, 1, 1, col); g.at('wheelspoke', 'brass', 0, y + 0.23, 0.004, 0.9, 0.9, 0.4, '#c9a24a'); g.tilt('disc', 'wood', 0.1, y + 0.33, 0.05, 0.024, 0.08, 0.024, Math.PI / 2, '#3a2218'); } void cr;
}
/** vitrine froide à glace bombée : socle de faïence ou de bois, plateau de marbre, bandeau de laiton ; fill(f, w, y) */
export function coldCase(f, len, o, fill) {
  const d = 0.92, h0 = 0.56, R = f.R; f.box('wood', 0, h0 / 2, -0.02, len - 0.04, h0, d - 0.06, dk(o.col, 0.5), true); f.solid(0, 0, len, d); f.box('wood', 0, 0.05, -0.02, len - 0.08, 0.1, d - 0.08, '#1c1814');
  for (const [g, L] of [[f.sub(0, d / 2 - 0.03), len], [f.sub(len / 2 - 0.02, 0, Math.PI / 2), d - 0.04], [f.sub(-len / 2 + 0.02, 0, -Math.PI / 2), d - 0.04]]) { metro(g, -L / 2, L / 2, 0.1, h0 - 0.04, o.tile, { h: 0.105, w: 0.21, band: [3], bandCol: o.col, joint: '#8a8070' }); g.box('brass', 0, 0.105, 0.012, L, 0.014, 0.012, '#b98a3a'); g.box('brass', 0, h0 - 0.035, 0.012, L, 0.014, 0.012, '#b98a3a'); }
  f.box('slate', 0, h0 + 0.0, 0, len + 0.05, 0.045, d + 0.04, '#ded6c8'); const y = h0 + 0.023, y1 = y + 0.56; f.at('curveglass', 'glass', 0, y, 0.02, len - 0.04, 1, 1, '#5f6a72'); for (const s of [-1, 1]) f.at('curveglass', 'brass', s * (len / 2 - 0.018), y, 0.02, 0.014, 1.0, 1.0, '#b98a3a');
  f.box('wood', 0, y1 + 0.014, -0.17, len, 0.032, 0.42, dk(o.col, 1.05)); f.box('brass', 0, y1 + 0.004, 0.046, len, 0.03, 0.01, '#b98a3a'); f.box('lit', 0, y1 - 0.012, 0.02, len - 0.1, 0.01, 0.014, LEDW); for (const s of [-1, 0, 1]) f.box('brass', s * (len / 2 - 0.03), y + 0.28, -0.34, 0.022, 0.56, 0.022, '#b98a3a');
  void R; fill(f, len - 0.1, y); return y1 + 0.03;
}

/* ---------------- épicerie ---------------- */
/** cagette de lattes ; renvoie son repère (fond à b = 0) */
export function crate(f, x, y, z, w, h, d, t = 0, a = 0, col = '#c9a066') {
  const T = tf(f, x, y, z, t, a), R = f.R, c = () => R.jit(col, 0.24); for (let i = 0; i < 4; i++) T.box('wood', 0, 0.006, -d / 2 + ((i + 0.5) * d) / 4, w, 0.009, d / 4 - 0.012, c()); const n = h > 0.18 ? 3 : 2;
  for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const b = 0.02 + ((i + 0.5) * (h - 0.02)) / n, e = (h - 0.02) / n - 0.014; T.box('wood', 0, b, s * (d / 2 - 0.004), w, e, 0.009, c()); T.box('wood', s * (w / 2 - 0.004), b, 0, 0.009, e, d, c()); } for (const q of [-1, 1]) T.box('wood', s * (w / 2 - 0.018), h / 2 + 0.008, q * (d / 2 - 0.018), 0.026, h + 0.012, 0.026, c()); } return T;
}
const PRIM = { pomme0: [0.077, 'ceramic', 0.35, 0], pomme1: [0.077, 'ceramic', 0.35, 0], poire: [0.074, 'ceramic', 0.7, 0], patate: [0.08, 'rind', 1, 0], carotte: [0.04, 'ceramic', 0, 1], chou: [0.18, 'rind', 0.2, 0], courge: [0.168, 'rind', 0.15, 0], oignon: [0.072, 'ceramic', 0.6, 0], orange: [0.076, 'rind', 1, 0], noix: [0.036, 'rind', 1, 0] };
/** remplit une cagette ouverte (w × d, niveau b) de fruits ou de légumes, bombés au milieu */
export function heap(T, k, w, d, b, s = 1) {
  const R = T.R, [g, mat, tilt, row] = PRIM[k], p = g * s; if (row) { const nx = Math.floor((w - 0.03) / p); for (let l = 0; l < 2; l++) for (let i = 0; i < nx - l; i++) T.k(k, mat, -((nx - l - 1) * p) / 2 + i * p, b + l * 0.026, 0.05 + (R.r() - 0.5) * 0.05, s, nu(R, 0.24), (R.r() - 0.5) * 0.16); return; }
  const nx = Math.max(1, Math.floor((w - 0.02) / p)), nz = Math.max(1, Math.floor((d - 0.02) / (p * 0.96))), H0 = p * 0.42; for (let l = 0; l < (k === 'chou' || k === 'courge' ? 1 : 2); l++) for (let i = 0; i < nx - l; i++) for (let j = 0; j < nz - l; j++) { const a = -((nx - l - 1) * p) / 2 + i * p, c = -((nz - l - 1) * p * 0.96) / 2 + j * p * 0.96; if (l && R.r() < 0.12) continue; T.any(k, mat, a + (R.r() - 0.5) * p * 0.12, b + l * p * 0.62 + (tilt > 0.9 ? H0 : 0.002) - (tilt > 0.9 ? p * 0.36 : 0), c + (R.r() - 0.5) * p * 0.12, s * (0.94 + R.r() * 0.12), nu(R, 0.2), tilt); }
}
/** un rang de marchandises sur une tablette : kinds = liste de genres ; de x0 à x1, dos à z */
export function row(f, x0, x1, y, z, kinds, o = {}) {
  const R = f.R, step = o.run || 5; let x = x0, i = 0, kind = null, v = 0; while (x < x1 - 0.03) {
    if (i % step === 0) { kind = kinds[Math.floor(R.r() * kinds.length)]; v = Math.floor(R.r() * 8); } i++; const G = GOODS[kind], w = G[0]; if (x + w > x1) break; const deep = lite() ? 1 : o.deep || 1; for (let q = 0; q < deep; q++) G[1](f, x + w / 2, y, z - q * (G[2] || 0.09), v, q); x += w + 0.006 + (i % step === 0 ? 0.03 : 0);
  }
}
const JAR = ['#c98a24', '#3a2448', '#c8752a', '#8e1a2a', '#6a7f3a', '#b8963a'];
const PKS = 1.24;
export const GOODS = {
  boite: [0.152, (f, x, y, z, v) => f.sub(x, z, (f.R.r() - 0.5) * 0.1).k('bx' + v % 8, 'print', 0, y, 0, PKS, nu(f.R, 0.08)), 0.075], haute: [0.132, (f, x, y, z, v) => f.sub(x, z, (f.R.r() - 0.5) * 0.08).at('bx' + (v + 3) % 8, 'print', 0, y, 0, 1.08, 1.62, 1.3, nu(f.R, 0.08)), 0.08],
  sachet: [0.156, (f, x, y, z, v) => f.sub(x, z, (f.R.r() - 0.5) * 0.24).k('sc' + v % 8, 'print', 0, y, 0, PKS, nu(f.R, 0.08)), 0.1],
  conserve: [0.1, (f, x, y, z, v) => { for (let l = 0; l < 2; l++) { const g = f.sub(x, z, (f.R.r() - 0.5) * 0.3); g.k('cn' + v % 4, 'print', 0, y + l * 0.134, 0, 1.18, nu(f.R, 0.06)); g.k('canlid', 'metal', 0, y + l * 0.134, 0, 1.18, '#c9c6bc'); } }, 0.1],
  pot: [0.128, (f, x, y, z, v) => jar(f, x, y, z, v % 6, 1.16), 0.13],
  vin: [0.096, (f, x, y, z, v) => wine(f, x, y, z, v % 4, 1.04), 0.1],
};
export function jar(f, x, y, z, k, s = 1) { f.at('disc', 'ceramic', x, y + 0.054 * s, z, 0.0935 * s, 0.092 * s, 0.0935 * s, f.R.jit(JAR[k], 0.1)); f.k('jar', 'crystal', x, y, z, s, '#dfe6e2'); f.k('lid', 'brass', x, y, z, s, k < 4 ? '#b98a3a' : '#8a8f8a'); f.sub(x, z, (f.R.r() - 0.5) * 0.3).k('jl' + k, 'print', 0, y, 0, s, W0); }
const VERRE = ['#1a2c18', '#a3a765', '#241612', '#7a4a1c'], CAPS = ['#5a1420', '#c9a24a', '#26221f', '#2f5a48'];
export function wine(f, x, y, z, k, s = 1, a = 0) { f.k(lite() ? 'bottleL' : 'bottle', 'bottle', x, y, z, s, VERRE[k]); f.sub(x, z, a).k('wl' + k, 'print', 0, y, 0, s, W0); f.at(lite() ? 'foilL' : 'foil', 'plastic', x, y - 0.02 * s, z, 0.96 * s, s, 0.96 * s, CAPS[k]); }
/** casier à bouteilles en croisillons : goulots vers la pièce ; w × h, profondeur 0,34 */
export function wineRack(f, w, h, col, o = {}) {
  const R = f.R, d = 0.34, n = Math.round(w / 0.62), cw = w / n, m = Math.max(1, Math.round(h / cw)), ch = h / m, y0 = o.y0 || 0.12; f.box('wood', 0, y0 + h / 2, 0.012, w, h, 0.02, dk(col, 0.45)); for (const s of [-1, 1]) { f.box('wood', s * (w / 2), y0 + h / 2, d / 2, 0.04, h + 0.06, d, dk(col, 0.9)); f.box('wood', 0, y0 + (s > 0 ? h + 0.02 : -0.02), d / 2, w + 0.08, 0.04, d + 0.03, col); } f.box('wood', 0, y0 / 2 - 0.01, d / 2 - 0.02, w, y0 - 0.02, d - 0.06, dk(col, 0.5));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const cx = -w / 2 + (i + 0.5) * cw, cy = y0 + (j + 0.5) * ch, L = Math.hypot(cw, ch), [px, pz] = f.p(cx, d / 2 + 0.01); for (const s of [-1, 1]) { const a = s * Math.atan2(ch, cw), u = f.u.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y1, Math.sin(a)), v = Y1.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.u, -Math.sin(a)); R.put('box', 'wood', px, cy, pz, u, v, f.n, L, 0.02, d - 0.01, R.jit(col, 0.12)); } if (i) f.box('wood', cx - cw / 2, cy, d / 2, 0.022, ch, d - 0.01, col); if (j) f.box('wood', cx, cy - ch / 2, d / 2, cw, 0.022, d - 0.01, col);
    for (let q = 0; q < 4; q++) { const k = (i + j * 2 + q + (o.k || 0)) % 4, nb = 3; for (let e = 0; e < nb; e++) { if (R.r() < 0.12) continue; const D = [[0, 0.056], [-0.047, 0.135], [0.047, 0.135]][e], K = [[0, 1], [0, -1], [1, 0], [-1, 0]][q]; let bx, by; if (q === 0) { bx = D[0]; by = D[1] - 0.0; } else if (q === 1) { bx = D[0] * 2.2; by = -ch / 2 + 0.055; if (!e) by += 0.082; else bx = (e === 1 ? -1 : 1) * 0.045; } else { bx = K[0] * (cw / 2 - 0.055 - (e ? 0.0 : 0.09)); by = e ? (e === 1 ? -0.045 : 0.045) - 0.0 : 0; } const [x, z] = f.p(cx + bx, 0.03); R.put(lite() ? 'bottleL' : 'bottle', 'bottle', x, cy + by, z, f.u.clone().negate(), f.n, Y1, 1, 1, 1, VERRE[k]); R.put(lite() ? 'foilL' : 'foil', 'plastic', x, cy + by, z, f.u.clone().negate(), f.n, Y1, 1.0, 1, 1.0, CAPS[k]); } }
  }
  f.solid(0, d / 2, w + 0.08, d); return y0 + h + 0.04;
}
/** meuble grainetier : tiroirs à porte-étiquettes */
export function seedDrawers(f, w, h, nx, ny, col, y0 = 0) { const d = 0.36, R = f.R, cw = w / nx, ch = (h - 0.12) / ny; f.box('wood', 0, y0 + h / 2, d / 2, w + 0.05, h, d, dk(col, 0.6)); f.box('wood', 0, y0 + h + 0.018, d / 2 + 0.015, w + 0.12, 0.036, d + 0.06, col); f.box('wood', 0, y0 + 0.05, d / 2 + 0.008, w + 0.07, 0.1, d + 0.01, dk(col, 0.75)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + (i + 0.5) * cw, y = y0 + 0.11 + (j + 0.5) * ch; f.box('wood', x, y, d + 0.004, cw - 0.014, ch - 0.014, 0.024, R.jit(col, 0.16)); f.box('brass', x, y + ch * 0.18, d + 0.017, 0.1, 0.044, 0.004, '#a87c34'); print(f, 'gr' + ((i * 3 + j) % 8), x, y + ch * 0.18, d + 0.0195, 0.088, 0.032); f.k('knob', 'brass', x, y - ch * 0.2, d + 0.03, 0.026, '#b98a3a'); } f.solid(0, d / 2, w + 0.06, d); return y0 + h + 0.036; }
/** balance à plateaux de laiton */
export function scales(f, x, y, z, a = 0) { const g = f.sub(x, z, a); g.box('iron', 0, y + 0.03, 0, 0.4, 0.05, 0.14, '#23211f'); g.box('brass', 0, y + 0.058, 0, 0.3, 0.008, 0.09, '#c9a24a'); g.at('post', 'iron', 0, y + 0.05, 0, 0.034, 0.13, 0.034, '#23211f'); g.box('brass', 0, y + 0.168, 0, 0.36, 0.012, 0.02, '#c9a24a'); for (const s of [-1, 1]) { g.box('brass', s * 0.17, y + 0.185, 0, 0.012, 0.03, 0.012, '#c9a24a'); g.at('bowl', 'brass', s * 0.17, y + 0.196, 0, 1.45, 0.62, 1.45, '#d2ac55'); } for (let i = 0; i < 4; i++) g.at('disc', 'brass', -0.09 + i * 0.056, y + 0.062 + 0.014 + (3 - i) * 0.004, 0.105, 0.032 - i * 0.004, 0.03 + (3 - i) * 0.008, 0.032 - i * 0.004, '#c9a24a'); }
/** échelle de bibliothèque appuyée au rayon */
export function ladder(f, h, col) { for (const s of [-1, 1]) f.tilt('box', 'wood', s * 0.2, h / 2, 0.24, 0.045, h * 1.03, 0.026, -0.2, col); for (let i = 1; i < 7; i++) { const y = (i * h) / 7; f.box('wood', 0, y, 0.24 + (h / 2 - y) * 0.2, 0.38, 0.025, 0.075, dk(col, 1.1)); } }

/* ---------------- souvenirs ---------------- */
/** portique de cloches : poteaux, traverse de chêne, cloches de taille décroissante pendues à leur courroie */
export function bellFrame(f, w, y, n, col, o = {}) {
  const R = f.R, L = ['#8a2a20', '#2f4a3c', '#3a2a22', '#24405e']; for (const s of [-1, 1]) { f.box('beam', s * w / 2, y / 2, 0, 0.1, y, 0.1, col); f.box('beam', s * w / 2, 0.04, 0, 0.12, 0.08, 0.52, dk(col, 0.85)); for (const q of [-1, 1]) f.tilt('box', 'beam', s * w / 2, 0.19, q * 0.13, 0.06, 0.3, 0.05, -q * 0.7, dk(col, 0.9)); } f.box('beam', 0, y + 0.05, 0, w + 0.3, 0.13, 0.13, col); f.solid(0, 0, w + 0.12, 0.42);
  let x = -w / 2 + 0.1; for (let i = 0; i < n; i++) { const s = (o.s || 1.25) * (1 - (i / n) * 0.55), k = 0.21 * s; x += k / 2 + 0.012; const g = f.sub(x, 0, (R.r() - 0.5) * 0.24), b = i % 3 === 1 ? '#a87a3c' : i % 3 ? '#c9a04c' : '#b98a40', drop = 0.03 + 0.05 * (i % 2); g.box('iron', 0, y - 0.02 - drop / 2, 0, 0.012, drop + 0.05, 0.012, '#2a2521'); g.k('strap', 'fabric', 0, y - drop - 0.0, 0, s, L[(i + (o.k || 0)) % 4]); g.k('cowbell', 'brass', 0, y - drop, 0, s, b); x += k / 2 + 0.012; }
}
export function snowGlobe(f, x, y, z, s, col, a = 0) { const g = f.sub(x, z, a); g.k('gbase', 'wood', 0, y, 0, s, col); g.at('disc', 'brass', 0, y + 0.0105 * s, 0, 0.101 * s, 0.004 * s, 0.101 * s, '#c9a24a'); g.k('gin', 'ceramic', 0, y, 0, s, W0); g.k('gglass', 'crystal', 0, y, 0, s, '#e6eef2'); }
export const PELUCHES = ['marmot', 'bear', 'saintbernard', 'lamb'];
/** grande peluche de vitrine, au poil plus serré (k : 0 marmotte, 1 ours, 2 saint-bernard) */
export function bigPlush(f, k, x, y, z, s, a = 0) { f.sub(x, z, a).k(PELUCHES[k % 3] + 'L', 'plush', 0, y, 0, s, W0); }
export function plushie(f, k, x, y, z, s, a = 0) { f.sub(x, z, a).k(PELUCHES[k % 4], 'plush', 0, y, 0, s, nu(f.R, 0.1)); }
/** tourniquet de cartes postales */
export function cardRack(f, o = 0) { f.at('round', 'iron', 0, 0.015, 0, 0.46, 0.03, 0.46, '#26211d'); f.at('disc', 'iron', 0, 0.86, 0, 0.026, 1.7, 0.026, '#26211d'); f.k('globe', 'brass', 0, 1.73, 0, 0.05, '#b98a3a'); for (let j = 0; j < 5; j++) for (let q = 0; q < 6; q++) { const a = (q * TAU) / 6 + j * 0.0, g = f.sub(Math.sin(a) * 0.16, Math.cos(a) * 0.16, a), y = 0.62 + j * 0.21; for (let l = 0; l < 2; l++) g.tilt('pr_carte' + ((q + j * 2 + o) % 6), 'print', 0, y + 0.066, 0.012 - l * 0.008, 0.166, 0.115, 1, -0.12, l ? '#c9c4b8' : W0); g.box('iron', 0, y + 0.004, 0.018, 0.17, 0.005, 0.005, '#4a4540'); g.box('iron', 0, y + 0.004, 0.0, 0.006, 0.006, 0.05, '#4a4540'); for (const s of [-1, 1]) g.box('iron', s * 0.08, y + 0.03, 0.02, 0.004, 0.05, 0.004, '#4a4540'); } f.solid(0, 0, 0.48, 0.48); }

/* ---------------- local à skis ---------------- */
/** chaussure de ski renversée, enfilée sur la ramure du séchoir (repère f : dos au mur) ; y : bout de la tige */
export function bootUp(f, x, y, z, c1, c2, t = 2.7) { for (const s of [-1, 1]) { const g = f.sub(x + s * 0.068, z, s * 0.04), q = (n, m, c) => g.tilt(n, m, 0, y, 0, 1, 1, 1, t, c); q('bfoot', 'plastic', c1); q('bcuff', 'plastic', c2); q('bdark', 'plastic', '#1c1d20'); q('bbuck', 'metal', '#c4c7cb'); } }
/** barre lumineuse : profil de bois, diffuseur blanc chaud, deux câbles */
export function lightBar(R, x, z, y, len, alongX, col, k = 1) { const s = (a, b) => (alongX ? [a, b] : [b, a]), [sx, sz] = s(len, 0.09), [lx, lz] = s(len - 0.04, 0.066); R.box('wood', x, y + 0.03, z, sx, 0.055, sz, col); R.box('lit', x, y, z, lx, 0.008, lz, glow(3.4 * k, 2.9 * k, 2.2 * k)); for (const q of [-1, 1]) { const [dx, dz] = s(q * (len / 2 - 0.18), 0); R.seg('iron', [x + dx, y + 0.055, z + dz], [x + dx, R.H, z + dz], 0.005, '#3a3632'); } }
/** veste suspendue vue de près : empiècement passé par-dessus le corps, couture nette (celle de la location garde jacket3) */
export function jacketNear(f, x, y, z, c, a = 0) { const g = f.sub(x, z, a); g.k('jbody', 'nylon', 0, y, 0, 1, c[0]); g.at('jyoke', 'nylon', 0, y, 0, 1.035, 1, 1.09, 1, c[1]); g.k('jarm', 'nylon', 0, y, 0, 1, c[2]); g.k('jtrim', 'nylon', 0, y, 0.004, 1.02, c[3]); g.k('jhood', 'nylon', 0, y, 0, 1, c[1]); g.k('hanger', 'iron', 0, y - 0.015, 0, 1, '#2a2624'); }
