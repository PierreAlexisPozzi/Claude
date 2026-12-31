// @ts-nocheck — module S09
/* S09 : mobilier commun des commerces et des halls : lambris, soubassements, pavés, comptoirs, vitrine, étagères, portants,
   paires de skis, chaussures, casques, corbeilles, affiches et enseignes. Même règle que room-decor.ts : tout se pose dans un
   repère de meuble (Fr : origine au sol, dos au mur, avant en +z) ou dans la pièce (Room) ; seul R.r (graine de la porte)
   tire au sort. */
import * as THREE from 'three';
import { IS_TOUCH, qName } from './core';
import { C, dk, fire, garland, glow, greens, hang } from './room-decor';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y1 = V(0, 1, 0), TAU = Math.PI * 2;
export const lite = () => IS_TOUCH || qName === 'low';
const GLASS = '#5f6a72';   // glace claire : presque pas de voile
export const LED = glow(4.2, 2.5, 1.1), LEDW = glow(4, 3.1, 2.0);

/* ---------------- murs, sols, plafonds ---------------- */
/** repère d'un mur : dos au mur, x le long ; renvoie aussi le sens (u de l'ouverture = s · x) */
export function wallF(R, side) { const { W, D } = R; return side === 'S' ? [R.f(0, -D / 2, 0), 1, W] : side === 'N' ? [R.f(0, D / 2, Math.PI), -1, W] : side === 'E' ? [R.f(W / 2, 0, -Math.PI / 2), 1, D] : [R.f(-W / 2, 0, Math.PI / 2), -1, D]; }
/** morceaux de [y0, y1] laissés libres par les ouvertures à l'abscisse x (demi-largeur h) */
function spans(ops, x, h, y0, y1) { let S = [[y0, y1]]; for (const [a, b, v0, v1] of ops) if (x + h > a && x - h < b) S = S.flatMap(([p, q]) => [[p, Math.min(q, v0)], [Math.max(p, v1), q]].filter(([p, q]) => q - p > 0.03)); return S; }
const local = (R, side, ops) => { const [, s] = wallF(R, side); return (ops || []).filter((q) => q.side === side).map((q) => [s * q.u - q.w / 2, s * q.u + q.w / 2, q.v0, q.v1]); };
/** lames de bois verticales sur un mur (o.x0, o.x1 : limites ; o.gap : claire-voie) */
export function boards(R, side, y0, y1, col, o = {}) {
  const [f, , len] = wallF(R, side), ops = local(R, side, o.ops), bw = o.bw || 0.14, a = o.x0 ?? -len / 2, b = o.x1 ?? len / 2, n = Math.max(1, Math.round((b - a) / bw)), w = (b - a) / n, g = o.gap || 0.004, t = o.t || 0.02;
  for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * w, c = R.jit(col, o.jit ?? 0.26); for (const [p, q] of spans(ops, x, w / 2, y0, y1)) f.box(o.mat || 'wood', x, (p + q) / 2, t / 2 + (o.z || 0), w - g, q - p, t, c); }
}
/** soubassement : panneaux encadrés (o.style 'cadres') ou lames, cimaise et plinthe */
export function wainscot(R, side, h, col, o = {}) {
  const [f, , len] = wallF(R, side), ops = local(R, side, o.ops), cut = (y) => { let S = [[-len / 2, len / 2]]; for (const [p, q, v0] of ops) if (v0 < y) S = S.flatMap(([m, n]) => [[m, Math.min(n, p)], [Math.max(m, q), n]].filter(([m, n]) => n - m > 0.03)); return S; };
  boards(R, side, 0.1, h, col, { ops: o.ops, bw: o.bw || 0.12, t: 0.016 });
  for (const [m, n] of cut(0.12)) f.box('wood', (m + n) / 2, 0.06, 0.013, n - m, 0.12, 0.026, dk(col, 0.72));
  for (const [m, n] of cut(h)) if (n - m > 0.35) f.box('wood', (m + n) / 2, h + 0.018, 0.02, n - m, 0.036, 0.04, dk(col, 0.82));
}
/** pavés ou dalles en rangs décalés, joints en creux */
export function pavers(R, sx, sz, cols, joint, o = {}) {
  const { W, D } = R, nx = Math.round(W / sx), nz = Math.round(D / sz), w = W / nx, d = D / nz, off = o.off ?? 0.5; R.box('slate', 0, -0.055, 0, W + 0.4, 0.1, D + 0.4, joint);
  for (let j = 0; j < nz; j++) { const o2 = (j % 2) * off * w; for (let i = -1; i < nx; i++) { const a = Math.max(-W / 2, -W / 2 + i * w + o2), b = Math.min(W / 2, -W / 2 + (i + 1) * w + o2); if (b - a < 0.02) continue; R.box('slate', (a + b) / 2, -0.01 + (R.r() - 0.5) * 0.0016, -D / 2 + (j + 0.5) * d, b - a - 0.007, 0.03, d - 0.007, R.jit(R.pick(cols), o.jit ?? 0.16)); } }
}
/** plafond de lames claires, posées en long */
export function slatCeil(R, col, bw = 0.17) { const { W, D, H } = R, n = Math.round(W / bw), w = W / n; for (let i = 0; i < n; i++) R.box('wood', -W / 2 + (i + 0.5) * w, H - 0.012, 0, w - 0.012, 0.024, D, R.jit(col, 0.2)); }
export function matRug(f, w, d, col, band, o = {}) { f.box('fabric', 0, 0.008, 0, w, 0.016, d, col); f.box('linen', 0, 0.0165, 0, w - 0.16, 0.003, d - 0.16, band); f.box('fabric', 0, 0.0175, 0, w - 0.26, 0.004, d - 0.26, col); if (o.stripes) for (let i = -2; i <= 2; i++) if (i) f.box('linen', (i * w) / 6.5, 0.02, 0, 0.05, 0.003, d - 0.3, band); if (o.fringe) for (const s of [-1, 1]) for (let x = -w / 2 + 0.02; x < w / 2; x += 0.045) f.box('linen', x, 0.005, s * (d / 2 + 0.025), 0.012, 0.006, 0.06, band); }

/* ---------------- enseignes, affiches ---------------- */
export function print(f, name, x, y, z, w, h, t = 0) { f.tilt('pr_' + name, 'print', x, y, z, w, h, 1, t, '#ffffff'); }
/** affiche encadrée (rapport 200 × 288) ou enseigne de bois (400 × 64) */
export function framed(f, name, x, y, h, frame, ratio = 200 / 288) { const w = h * ratio; f.box('wood', x, y, 0.016, w + 0.07, h + 0.07, 0.03, frame); print(f, name, x, y, 0.0325, w, h); }
export function sign(f, name, x, y, w, z = 0) { const h = w * 0.16; f.box('wood', x, y, z + 0.018, w + 0.05, h + 0.05, 0.036, '#3a2416'); print(f, name, x, y, z + 0.0375, w, h); }
export function easel(f, name) { for (const s of [-1, 1]) { f.tilt('box', 'wood', 0, 0.48, s * 0.16, 0.56, 0.96, 0.025, -s * 0.2, '#6a4426'); if (s > 0) print(f, name, 0, 0.495, 0.1735, 0.48, 0.82, -0.2); } f.solid(0, 0, 0.6, 0.5); }

/** suspension : style 0 cône, 1 dôme, 2 globe d'opaline ; (x, y, z) : bas de la lampe */
export function lamp(R, x, z, y, st, col, s = 1, k = 0.7) {
  R.seg('iron', [x, y + 0.2 * s, z], [x, R.H, z], 0.007, '#191512'); R.put('disc', 'iron', x, R.H - 0.045, z, V(1, 0, 0), Y1, V(0, 0, 1), 0.11, 0.045, 0.11, '#191512'); const p = (a, m, dy, w, h, c) => R.put(a, m, x, y + dy, z, V(1, 0, 0), Y1, V(0, 0, 1), w, h, w, c);
  if (st === 2) { p('globe', 'lit', 0.1 * s, 0.24 * s, 0.24 * s, glow(1.9 * k + 0.4, 1.35 * k + 0.25, 0.75 * k + 0.12)); p('cone', 'brass', 0.17 * s, 0.4 * s, 0.4 * s, '#a87c34'); return; }
  const n = st ? 'dome' : 'cone'; p(n, 'iron', 0, s, s, col); p(n + 'in', 'linen', 0, s, s, '#5a4e3a'); p('globe', 'lit', 0.05 * s, 0.07 * s, 0.07 * s, glow(6 * k, 3.9 * k, 1.9 * k));
}

/* ---------------- comptoirs ---------------- */
/** comptoir de bois : lames, cadres ou claire-voie en façade, plateau épais, plinthe en retrait ; len le long de x */
export function woodCounter(f, len, d, o = {}) {
  const R = f.R, h = o.h || 1.0, col = o.col || '#8a5a34', st = o.style || 0, z = d / 2, core = dk(col, 0.62);
  f.box('wood', 0, h / 2 + 0.03, -0.01, len - 0.05, h - 0.1, d - 0.05, core, true); f.box('wood', 0, 0.045, -0.02, len - 0.1, 0.09, d - 0.1, dk(col, 0.35));
  const face = (g, L) => {
    if (st === 0) { const n = Math.max(2, Math.round(L / 0.62)), w = L / n; for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w, c = R.jit(col, 0.12); for (const s of [-1, 1]) { g.box('wood', x + s * (w / 2 - 0.045), h / 2 + 0.03, 0, 0.088, h - 0.08, 0.03, c); g.box('wood', x, h / 2 + 0.03 + s * (h / 2 - 0.09), -0.001, w - 0.17, 0.1, 0.028, c); } g.box('wood', x, h / 2 + 0.03, -0.002, w - 0.26, h - 0.36, 0.022, dk(c, 0.9)); } }
    else if (st === 1) { const n = Math.round(L / 0.062), w = L / n; for (let i = 0; i < n; i++) g.box('wood', -L / 2 + (i + 0.5) * w, h / 2 + 0.03, 0, w * 0.66, h - 0.1, 0.026, R.jit(col, 0.18)); }
    else { const n = 6, w = (h - 0.1) / n; for (let i = 0; i < n; i++) g.box('wood', 0, 0.09 + (i + 0.5) * w, 0, L, w - 0.005, 0.024, R.jit(col, 0.3)); }
  };
  face(f.sub(0, z - 0.012), len); for (const s of [-1, 1]) face(f.sub(s * (len / 2 - 0.012), 0, s * Math.PI / 2), d - 0.03);
  const top = o.top || 'wood', tc = o.topCol || dk(col, 1.2); if (top === 'wood') { const n = 4; for (let i = 0; i < n; i++) f.box('wood', 0, h + 0.022, -d / 2 + ((i + 0.5) * (d + 0.08)) / n - 0.02, len + 0.1, 0.045, (d + 0.08) / n - 0.002, R.jit(tc, 0.12)); } else f.box(top, 0, h + 0.02, 0.02, len + 0.1, 0.04, d + 0.08, tc);
  if (o.rail) { f.rod('brass', 0, 0.2, z + 0.1, len - 0.1, 0.03, '#b98a3a'); for (const s of [-1, 0, 1]) f.box('brass', s * (len / 2 - 0.15), 0.2, z + 0.05, 0.02, 0.02, 0.1, '#b98a3a'); }
  return h + 0.045;
}
/** caisse : tiroir de bois, écran incliné sur pied, sonnette */
export function till(f, x, y) { const g = f.sub(x, -0.04, Math.PI); g.box('wood', 0, y + 0.045, 0, 0.34, 0.09, 0.32, '#5a3a22'); g.box('brass', 0, y + 0.045, 0.165, 0.09, 0.015, 0.012, '#b98a3a'); g.box('iron', 0, y + 0.14, -0.03, 0.04, 0.12, 0.04, '#26282b'); g.tilt('box', 'plastic', 0, y + 0.27, 0, 0.32, 0.22, 0.022, -0.3, '#1c1e21'); g.tilt('box', 'lit', 0, y + 0.271, 0.012, 0.29, 0.19, 0.002, -0.3, glow(0.12, 0.2, 0.26)); f.k('bell', 'brass', x + (x > 0 ? -0.34 : 0.34), y, 0.12, 1, '#c9a24a'); }
/** paire de bougies et guirlande : à réserver aux familles chaleureuses */
export function shelfGarland(R, a, b, o = {}) { greens(R, a, b, { per: o.per || 13, len: 0.14, drop: 0.25 }); garland(R, hang(a, b, 0.012, 10).map(([x, y, z]) => [x, y + 0.02, z]), { per: o.bulbs || 13, size: 0.0145, jit: 0.035 }); }

/* ---------------- glisse ---------------- */
/** paire de skis dressée, spatules en haut : k (décor), teinte, longueur L ; t < 0 : appuyée en arrière */
export function skiPair(f, x, y, z, L, k, tint, t = -0.07, o = {}) {
  const w = o.w || 0.112, s0 = 0.062;
  for (const s of [-1, 1]) {
    const g = f.sub(x + s * s0, z, 0); g.tilt('ski' + k, 'ski', 0, y, 0, w, L, 1, t, tint); if (o.bind === false) continue;
    const m = L * 0.47, up = 0.026, yy = y + m * Math.cos(t) - up * Math.sin(t), zz = m * Math.sin(t) + up * Math.cos(t); g.tilt('bind', 'plastic', 0, yy, zz, 1, 1, 1, t, o.bcol || '#23262b'); g.tilt('brake', 'iron', 0, yy, zz, 1, 1, 1, t, '#8a8e94');
  }
}
export function poles(f, x, y, z, L, col, t = -0.07) { for (const s of [-1, 1]) { const g = f.sub(x + s * 0.03, z); g.tilt('pole', 'metal', 0, y, 0, 1.2, L, 1.2, t, col); g.tilt('basketry', 'plastic', 0, y + 0.06, 0.06 * Math.sin(t), 1, 1, 1, t, '#24262a'); g.tilt('grip', 'plastic', 0, y + (L - 0.02) * Math.cos(t), (L - 0.02) * Math.sin(t), 1, 1, 1, t, '#1d1f22'); } }
export function skiBoot(f, x, y, z, c1, c2, a = 0, s = 1) { const g = f.sub(x, z, a); g.k('bfoot', 'plastic', 0, y, 0, s, c1); g.k('bcuff', 'plastic', 0, y, 0, s, c2); g.k('bdark', 'plastic', 0, y, 0, s, '#1c1d20'); g.k('bbuck', 'metal', 0, y, 0, s, '#c4c7cb'); }
export const boots2 = (f, x, y, z, c1, c2, a = 0) => { const g = f.sub(x, z, a); for (const s of [-1, 1]) skiBoot(g, s * 0.068, y, 0, c1, c2, s * 0.05); };
export function helmet(f, x, y, z, col, strap, lens, a = 0, t = 0) { const g = f.sub(x, z, a); const q = (n, m, c) => g.tilt(n, m, 0, y, 0, 1, 1, 1, t, c); q('helmet', 'ceramic', col); q('hdark', 'plastic', '#17181b'); if (strap) { q('gstrap', 'nylon', strap); q('gframe', 'plastic', '#1b1c20'); q('glens', 'bottle', lens || '#c8702a'); } }
/** veste sur cintre : c = [bas, empiècement, manches, garnitures] ; accrochée à la hauteur y (épaules) */
export function jacket3(f, x, y, z, c, a = 0) { const g = f.sub(x, z, a); g.k('jbody', 'nylon', 0, y, 0, 1, c[0]); g.k('jyoke', 'nylon', 0, y, 0, 1, c[1]); g.k('jarm', 'nylon', 0, y, 0, 1, c[2]); g.k('jtrim', 'nylon', 0, y, 0, 1, c[3]); g.k('jhood', 'nylon', 0, y, 0, 1, c[1]); g.k('hanger', 'iron', 0, y - 0.015, 0, 1, '#2a2624'); }
/** accords de couleurs des vestes : franches ou profondes, jamais fluorescentes */
export const VESTES = [['#9c2f26', '#2a2f38', '#9c2f26', '#e8dcc0'], ['#23405f', '#d0a04a', '#23405f', '#1a1c20'], ['#2f5a48', '#e4dac4', '#2f5a48', '#22262a'], ['#d9a13a', '#3a332c', '#d9a13a', '#2a241e'], ['#e4ded0', '#7a2a24', '#e4ded0', '#3a2a24'], ['#3c3f46', '#c8622e', '#3c3f46', '#c8622e'], ['#5a3350', '#d6c3a4', '#5a3350', '#2a1c26'], ['#2f7078', '#23303a', '#2f7078', '#e2d6bc'], ['#b85a2c', '#efe3c8', '#b85a2c', '#3a2418']];
/** portant droit (le long de x) : n vestes de face, serrées, sur une barre de laiton */
export function railOf(f, len, n, o = {}) {
  const R = f.R, y = 1.62; f.rod('brass', 0, y, 0, len, 0.028, '#a87c34'); for (const s of [-1, 1]) { const [x, z] = f.p(s * (len / 2 - 0.22), 0); R.put('disc', 'iron', x, (y + R.H) / 2, z, V(1, 0, 0), Y1, V(0, 0, 1), 0.016, R.H - y, 0.016, '#241f1c'); f.k('globe', 'brass', s * (len / 2), y, 0, 0.045, '#b98a3a'); }   // barre pendue aux solives : aucun montant devant les vestes
  f.box('wood', 0, 0.11, 0, len + 0.1, 0.22, 0.5, '#7a5232'); f.box('wood', 0, 0.235, 0, len + 0.16, 0.035, 0.56, '#9a6c42'); for (let i = 0; i < 4; i++) { const v = VESTES[(i * 4 + 2) % 9]; boots2(f, -len / 2 + 0.3 + i * (len - 0.6) / 3, 0.253, 0, v[0], v[1], (o.face || 1) * Math.PI / 2 + (R.r() - 0.5) * 0.3); }
  const st = Math.floor(R.r() * VESTES.length); for (let i = 0; i < n; i++) jacket3(f, -len / 2 + 0.14 + (i * (len - 0.28)) / Math.max(1, n - 1), y - 0.135, 0, VESTES[(st + i * (o.step || 2)) % VESTES.length], (o.face || 1) * Math.PI / 2 + (R.r() - 0.5) * 0.16); f.solid(0, 0, len, 0.62);
}
/** pile de lainages pliés */
export function woolPile(f, x, z, y, n, cols, a = 0) { const R = f.R, g = f.sub(x, z, a); for (let i = 0; i < n; i++) { g.sub((R.r() - 0.5) * 0.015, (R.r() - 0.5) * 0.015, (R.r() - 0.5) * 0.07).k('fold', 'linen', 0, y, 0, 0.98 + R.r() * 0.05, R.jit(cols[i % cols.length], 0.1)); y += 0.051; } return y; }

/* ---------------- étagères ---------------- */
/** étagère murale de bois : montants, tablettes aux hauteurs ys, fond, filet de lumière sous les tablettes */
export function woodShelves(f, w, ys, d, col, o = {}) {
  const top = o.top ?? ys[ys.length - 1] + 0.42, y0 = o.y0 ?? 0; if (o.back !== false) { const n = Math.round(w / 0.16); for (let i = 0; i < n; i++) f.box('wood', -w / 2 + ((i + 0.5) * w) / n, (y0 + top) / 2, 0.014, w / n - 0.003, top - y0, 0.02, f.R.jit(dk(col, o.dark ?? 0.62), 0.2)); }
  const bays = o.bays || 1; for (let i = 0; i <= bays; i++) f.box('wood', -w / 2 + (i * w) / bays, (y0 + top) / 2, d / 2 + 0.01, 0.036, top - y0, d, dk(col, 0.9)); f.box('wood', 0, top + 0.018, d / 2 + 0.02, w + 0.09, 0.036, d + 0.05, col);
  const bw = w / bays, no = (i, j) => o.skip && o.skip(i, j); for (let i = 0; i < bays; i++) { const x = -w / 2 + (i + 0.5) * bw; ys.forEach((y, j) => { if (!no(i, j)) f.box('wood', x, y - 0.014, d / 2 + 0.01, bw, 0.028, d, f.R.jit(col, 0.1)); }); if (o.led !== false) [...ys.slice(1), top].forEach((y, j) => { if (!no(i, j + 1)) f.box('lit', x, y - 0.034, d - 0.02, bw - 0.06, 0.008, 0.01, o.led || LED); }); }
  if (o.solid !== false) f.solid(0, d / 2, w, d); return top;
}
/** sac de farine ficelé */
export function flour(f, x, z, a, s, col = '#c4ad80') { const g = f.sub(x, z, a); g.k('sack', 'linen', 0, 0, 0, s, col); g.k('string', 'straw', 0, 0, 0, s, '#8a6a3a'); }
export function basketAt(f, x, y, z, w, h, d, col = '#c39a5e', a = 0) { f.sub(x, z, a).at('basket', 'wicker', 0, y, 0, w, h, d, col); }

/* ---------------- fournil ---------------- */
export const CROUTE = ['#c07a34', '#b86f2c', '#c98840', '#a9622a'];
export function bake1(f, kind, x, y, z, a = 0, s = 1) { const R = f.R; f.sub(x, z, a).k(kind, 'crust', 0, y, 0, s * (0.95 + R.r() * 0.1), R.jit(R.pick(CROUTE), 0.16)); }
/** pain incliné vers le client : on voit la grigne */
export function lean(f, kind, x, y, z, s = 1, t = 0.6) { const R = f.R, k = s * (0.95 + R.r() * 0.1); f.tilt(kind, 'crust', x, y + 0.06 * k, z, k, k, k, t, R.jit(R.pick(CROUTE), 0.16)); }
const FRUITS = [['#8e1a2a', '#5a0f1c'], ['#28284e', '#1c1c38'], ['#c43a24', '#7a1a14'], ['#d98a2a', '#b8641a']];
export function tart(f, x, y, z, k, s = 1) { const g = f.sub(x, z, f.R.r() * 6); g.k('tart', 'crust', 0, y, 0, s, '#d09a54'); if (k < 4) { g.k('glaze', 'ceramic', 0, y, 0, s, FRUITS[k][1]); g.k('berries', 'ceramic', 0, y, 0, s, FRUITS[k][0]); } else { g.k('glaze', 'ceramic', 0, y, 0, s, '#d9a24a'); g.k('slices', 'ceramic', 0, y, 0, s, '#e8bf6a'); } }
/** vitrine de boulanger : socle de bois, trois niveaux derrière la glace, montants de laiton ; fill(f, niveau, w, y, profondeur) */
export function showcase(f, len, o, fill) {
  const d = 0.78, h0 = 0.5, h1 = 1.3, y = woodCounter(f, len, d, { h: h0, col: o.col, style: o.style || 0, top: 'slate', topCol: o.stone || '#cfc6b6' }), b = '#b98a3a';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.box('brass', sx * (len / 2 - 0.015), (y + h1) / 2, sz * (d / 2 - 0.02), 0.022, h1 - y, 0.022, b); for (const sz of [-1, 1]) f.box('brass', 0, h1, sz * (d / 2 - 0.02), len, 0.022, 0.022, b); for (const s of [-1, 1]) f.box('brass', s * (len / 2 - 0.015), h1, 0, 0.022, 0.022, d - 0.04, b);
  f.box('glass', 0, (y + h1) / 2, d / 2 - 0.018, len - 0.05, h1 - y, 0.006, GLASS); for (const s of [-1, 1]) f.box('glass', s * (len / 2 - 0.014), (y + h1) / 2, 0, 0.006, h1 - y, d - 0.06, GLASS);
  f.box('wood', 0, h1 + 0.015, -0.17, len, 0.03, d - 0.34, dk(o.col, 1.1));   // tablette de service, côté fournil ; dessus vitré côté client
  f.box('glass', 0, h1 + 0.004, 0.2, len - 0.03, 0.008, 0.36, GLASS);
  const y2 = y + 0.36, dd = 0.4; f.box('wood', 0, y2 - 0.009, -0.12, len - 0.05, 0.018, dd, dk(o.col, 1.15)); f.box('brass', 0, y2, 0.085, len - 0.05, 0.02, 0.008, b);
  for (const [yy, z] of [[h1 - 0.014, 0.33], [y2 - 0.024, 0.06]]) f.box('lit', 0, yy, z, len - 0.08, 0.008, 0.01, LEDW);
  fill(f, 0, len - 0.16, y, 0.6); fill(f, 1, len - 0.16, y2 + 0.001, 0.32); return h1 + 0.03;
}
/** four à bois maçonné : banc de pierre et bûcher, bouche en plein cintre à claveaux, hotte d'enduit ; w = 2 m */
export function breadOven(R, f, o) {
  const d = 0.95, y0 = 0.96, r = R.r, st = o.stone, W = 2, bw = 0.36;
  // banc : assises de pierre autour d'une niche à bois
  for (const s of [-1, 1]) { let y = 0; while (y < y0 - 0.1) { const h = Math.min(y0 - 0.06 - y, 0.17 + r() * 0.08); let x = 0; const L = W / 2 - bw; while (x < L - 0.02) { let l = 0.18 + r() * 0.2; if (L - x - l < 0.12) l = L - x; f.box('moellon', s * (bw + x + l / 2), y + h / 2, d / 2 + (r() - 0.5) * 0.012, l - 0.006, h - 0.006, d, R.jit(R.pick(st), 0.35)); x += l; } y += h; } }
  f.box('moellon', 0, y0 - 0.2, d / 2, bw * 2 + 0.1, 0.18, d - 0.01, dk(st[0], 0.9)); f.box('soot', 0, 0.35, 0.3, bw * 2, 0.7, 0.04, '#1c120c');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - (j % 2); i++) { const [x, z] = f.p(-0.28 + i * 0.112 + (j % 2) * 0.056, 0.62); R.put('log', 'beam', x, 0.06 + j * 0.1, z, f.u, f.n, Y1.clone().negate(), 0.105, 0.55, 0.105, R.jit(i % 2 ? '#a3794c' : '#6f4f33', 0.25)); }
  f.box('moellon', 0, y0 - 0.03, d / 2 + 0.06, W + 0.12, 0.07, d + 0.14, dk(st[2] || st[0], 1.05));   // sole de pierre
  // façade et voûte
  f.at('ovenwall', 'plaster', 0, y0, d, 1, 1, 1, o.plaster); for (const s of [-1, 1]) f.box('plaster', s * (W / 2 - 0.08), y0 + 0.5, (d - 0.3) / 2, 0.16, 1, d - 0.3, o.plaster);
  f.at('vault', 'soot', 0, y0, d - 0.02, 1, 1, 1, '#3a2014'); for (const s of [-1, 1]) f.box('soot', s * 0.425, y0 + 0.08, d - 0.4, 0.012, 0.17, 0.75, '#3a2014'); f.box('soot', 0, y0 + 0.3, 0.16, 0.9, 0.62, 0.02, '#2a160d'); f.box('soot', 0, y0 + 0.008, d - 0.42, 0.84, 0.012, 0.8, '#3a2a20');
  const n = 13, R0 = 0.42, bc = o.brick; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * Math.PI, c = Math.cos(a), s = Math.sin(a), [x, z] = f.p(s * (R0 + 0.085), d - 0.06); R.put('box', 'moellon', x, y0 + 0.16 + c * (R0 + 0.085), z, f.u.clone().multiplyScalar(c).addScaledVector(Y1, -s), f.u.clone().multiplyScalar(s).addScaledVector(Y1, c), f.n, (Math.PI * (R0 + 0.08)) / n - 0.008, i === (n - 1) / 2 ? 0.21 : 0.17, 0.17, R.jit(bc, 0.35)); }
  for (const s of [-1, 1]) f.box('moellon', s * (R0 + 0.085), y0 + 0.082, d - 0.06, 0.17, 0.152, 0.17, R.jit(bc, 0.3));
  // tablette et hotte
  f.box('beam', 0, y0 + 1.06, d / 2 + 0.06, W + 0.14, 0.13, d + 0.12, o.lintel); f.at('hood', 'plaster', 0, y0 + 1.12, 0, W, R.H - y0 - 1.1, d, o.plaster);
  { const [ax, az] = f.p(-0.98, d + 0.06), [bx, bz] = f.p(0.98, d + 0.06); shelfGarland(R, [ax, y0 + 1.14, az], [bx, y0 + 1.14, bz], { per: 15, bulbs: 16 }); }
  fire(R, f, y0 + 0.01, d - 0.52, 0.6, o.I || 13, { small: true, ly: 0.2, lz: 0.62 }); f.solid(0, d / 2, W + 0.1, d + 0.1);
}
/** pelle à enfourner, appuyée au mur */
export function peel(f, x, z, t = -0.12) { const g = f.sub(x, z, 0.08); g.tilt('post', 'wood', 0, 0, 0, 0.034, 1.55, 0.034, t, '#b48a58'); g.tilt('box', 'wood', 0, 1.55 * Math.cos(t) + 0.19, 1.75 * Math.sin(t), 0.27, 0.42, 0.014, t, '#b48a58'); }
void TAU; void C;
