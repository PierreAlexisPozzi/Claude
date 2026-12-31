// @ts-nocheck — module S09
/* S09 : atomes et matières des commerces et des halls, ajoutés à ceux de room-kit.ts (mêmes règles : en mètres, sans tirage
   du générateur partagé, textures calculées une fois à la préparation des pièces).
   - Formes : skis à spatule, fixations, chaussures, vestes matelassées, casques, masques, pains et viennoiseries, tartes,
     corbeilles tressées, façade de four… Elles sont obtenues par `loft` (sections empilées) et `tube` (nappe refermée).
   - Un attribut `tint` peut colorer une partie d'un atome (grigne d'un pain, chant d'un ski) : la couleur de l'objet la
     multiplie (bake, room-kit.ts).
   - Imprimés : une seule planche de dessins (affiches, enseignes, étiquettes, dépliants) pour toutes les pièces : un seul
     appel de dessin ; `pr_<nom>` est un rectangle de 1 × 1 qui montre une case de la planche. */
import * as THREE from 'three';
import { IS_TOUCH, colorCanvasTex } from './core';
import { canvasTex, normalTex, pbr } from './materials';
import { mulberry32 } from './terrain';
import { BEV, MKA, MKT, UVS, grey, lathe, merge, noise, sheet, textured } from './room-kit';

export const TAU = Math.PI * 2, q = (n) => Math.max(4, Math.round(n * (IS_TOUCH ? 0.6 : 1))), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------------- outils de forme ---------------- */
/** nappe refermée sur elle-même (u fait le tour) : normales soudées à la couture */
export function tube(nu, nv, f, uv) {
  const g = sheet(nu, nv, f, uv), n = g.attributes.normal, w = nu + 1;
  for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const se = (a, e) => { const s = Math.sin(a), c = Math.cos(a); return [Math.sign(s) * Math.pow(Math.abs(s), 2 / e), Math.sign(c) * Math.pow(Math.abs(c), 2 / e)]; };
/** sections horizontales empilées : anneaux [x, y, z, rayon x, rayon z, exposant (2 : ellipse, 5 : rectangle arrondi)], du bas
 *  vers le haut, lissés ; disp(a, v) : relief en mètres ; tint(a, v) : teinte */
export function loft(nu, nv, R, o = {}) {
  const at = (v) => { const t = v * (R.length - 1), i = Math.min(R.length - 2, Math.floor(t)), f = t - i, p = R[Math.max(0, i - 1)], a = R[i], b = R[i + 1], c = R[Math.min(R.length - 1, i + 2)]; return a.map((_, k) => { const m = o.sharp ? 0 : 0.5; return o.sharp ? a[k] + (b[k] - a[k]) * f : a[k] + f * ((b[k] - p[k]) * m + f * ((2 * p[k] - 5 * a[k] + 4 * b[k] - c[k]) * m + f * (3 * (a[k] - b[k]) + c[k] - p[k]) * m)); }); };
  const g = tube(nu, nv, (u, v) => { const r = at(v), a = u * TAU, [s, c] = se(a, r[5]), d = o.disp ? o.disp(a, v) : 0; return [r[0] + s * Math.max(0, r[3] + d), r[1], r[2] + c * Math.max(0, r[4] + d)]; }, o.uv);
  return o.tint ? tinted(g, nu, nv, o.tint) : g;
}
/** teinte par sommet : f(u, v) → facteur ou [r, v, b] */
export function tinted(g, nu, nv, f) { const T = new Float32Array((nu + 1) * (nv + 1) * 3); let k = 0; for (let j = nv; j >= 0; j--) for (let i = 0; i <= nu; i++) { const c = f((i / nu) * TAU, j / nv), a = Array.isArray(c) ? c : [c, c, c]; T[k++] = a[0]; T[k++] = a[1]; T[k++] = a[2]; } g.setAttribute('tint', new THREE.BufferAttribute(T, 3)); return g; }
export const flatTint = (g, c) => { const n = g.attributes.position.count, T = new Float32Array(n * 3); for (let i = 0; i < n; i++) T.set(c, i * 3); g.setAttribute('tint', new THREE.BufferAttribute(T, 3)); return g; };
/** bloc aux angles arrondis (dimensions w × h × d, base à y = 0) */
export const blk = (w, h, d, e = 6, r = 0.12) => { const a = w / 2, b = d / 2, i = Math.min(h, Math.min(w, d)) * r; return loft(q(16), 7, [[0, 0, 0, 0, 0, e], [0, 0, 0, a - i, b - i, e], [0, i, 0, a, b, e], [0, h - i, 0, a, b, e], [0, h - i * 0.3, 0, a - i * 0.3, b - i * 0.3, e], [0, h, 0, a - i, b - i, e], [0, h, 0, 0, 0, e]].map((x) => x.slice()), { sharp: true }); };
const mv = (g, x, y, z) => g.translate(x, y, z);

/* ---------------- glisse ---------------- */
/** ski de 1 × 1 (largeur, longueur le long de y, talon en bas), épaisseur et spatule en mètres vers +z ; k : décor */
const NS = 8;
function ski(k) {
  const w = (t) => (t < 0.02 ? 0.62 + 14 * t : t > 0.93 ? 1.0 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.93) / 0.07, 2))) : t < 0.45 ? 0.9 - 0.23 * sm(0.02, 0.45, t) : 0.67 + 0.33 * sm(0.45, 0.93, t)) / 2;
  const z = (t) => 0.012 * Math.sin(Math.PI * Math.min(1, t / 0.88)) + 0.075 * Math.pow(Math.max(0, (t - 0.86) / 0.14), 2) + 0.02 * Math.pow(Math.max(0, (0.05 - t) / 0.05), 2), th = (t) => 0.004 + 0.011 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  const n = q(30), T = (v) => (v < 0.5 ? v * 1.6 : 0.8 + (v - 0.5) * 0.4), top = sheet(4, n, (u, v) => { const t = T(v); return [(u - 0.5) * 2 * w(t), t, z(t) + th(t) - 0.0018 * Math.pow(Math.abs(u - 0.5) * 2, 6)]; }, (u, v) => [(k + 0.06 + u * 0.88) / NS, T(v)]);
  const base = sheet(1, n, (u, v) => { const t = T(v); return [(0.5 - u) * 2 * w(t), t, z(t)]; }, (_u, v) => [(k + 0.5) / NS, 0.001 + 0 * v]);
  const side = (s) => sheet(1, n, (u, v) => { const t = T(v), x = s > 0 ? u : 1 - u; return [s * w(t), t, z(t) + th(t) * (1 - x)]; }, () => [(k + 0.5) / NS, 0.001]);
  flatTint(base, [0.1, 0.1, 0.12]); const a = side(1), b = side(-1); flatTint(a, [0.3, 0.31, 0.34]); flatTint(b, [0.3, 0.31, 0.34]); return merge([top, base, a, b]);
}
/** quilting : bourrelets réguliers d'une doudoune */
const puff = (y, p, d) => d * (Math.sqrt(Math.abs(Math.sin((y / p) * Math.PI))) - 0.6);
const BODY = [[0, -0.715, 0, 0.17, 0.05, 2.6], [0, -0.725, 0, 0.225, 0.095, 2.8], [0, -0.69, 0, 0.238, 0.112, 2.8], [0, -0.5, 0, 0.236, 0.118, 2.7], [0, -0.3, 0, 0.23, 0.12, 2.7], [0, -0.16, 0, 0.222, 0.112, 2.6], [0, -0.08, -0.004, 0.2, 0.09, 2.5], [0, -0.03, -0.008, 0.14, 0.072, 2.2], [0, 0.0, -0.008, 0.088, 0.064, 2], [0, 0.03, -0.004, 0.078, 0.062, 2]];
const jy = (v) => -0.72 + 0.75 * v;
/** boîte « pièce » d'une veste : corps (o.v0..v1 : bas ou empiècement) */
function jacketBody(v0, v1) {
  const g = loft(q(26), q(v1 - v0 > 0.5 ? 34 : 16), Array.from({ length: 13 }, (_, i) => { const t = (v0 + ((v1 - v0) * i) / 12) * (BODY.length - 1), k = Math.min(BODY.length - 2, Math.floor(t)), f = t - k; return BODY[k].map((a, j) => a + (BODY[k + 1][j] - a) * f); }), { disp: (a, v) => puff(jy(v0 + (v1 - v0) * v), 0.088, 0.011) + 0.004 * Math.sin(a * 5 + v * 9) });
  return g;
}

/* ---------------- fournil ---------------- */
const DOUGH = [1.42, 1.62, 1.95];   // mie et grigne : plus claires que la croûte
/** pain long (le long de x) : longueur L, rayon r, n coups de lame */
function longLoaf(L, r, n, nv, nu = 12) {
  const cut = (a, v) => { const t = Math.cos(a), s = (v * n + a * 0.22 + 10) % 1; return sm(0.25, 0.6, t) * (1 - sm(0.1, 0.22, Math.abs(s - 0.5))) * sm(0.02, 0.09, v) * sm(0.02, 0.09, 1 - v); };
  const g = tube(q(nu), q(nv), (u, v) => { const a = u * TAU, x = v * 2 - 1, k = Math.pow(1 - Math.pow(Math.abs(x), 5), 0.5), c = cut(a, v), rr = r * k * (1 + 0.04 * Math.sin(v * 37) - 0.05 * c + 0.05 * c * Math.sin((v * n + a * 0.22) * TAU)); return [x * L / 2, r * 0.78 + Math.cos(a) * rr * 0.86, -Math.sin(a) * rr]; }, (u, v) => [v * L * 6, u * r * 40]);
  return tinted(g, q(nu), q(nv), (a, v) => { const c = cut(a, v), e = 0.82 + 0.3 * sm(0.0, 0.16, Math.min(v, 1 - v)) - 0.22 * sm(0.2, -0.9, Math.cos(a)); return DOUGH.map((d) => e * (1 + (d - 1) * c)); });
}
/** pain rond fleuré de farine, croix ou épi à la lame */
function boule(R, h, cuts) {
  const nu = q(24), nv = q(12), cut = (a, v) => { const p = Math.cos(v * Math.PI / 2), x = Math.sin(a) * p, z = Math.cos(a) * p; let c = 0; for (const [nx, nz, o] of cuts) c = Math.max(c, 1 - sm(0.045, 0.1, Math.abs(x * nx + z * nz - o))); return c * sm(0.25, 0.55, v); };
  const g = tube(nu, nv, (u, v) => { const a = u * TAU, p = Math.pow(Math.cos(v * Math.PI / 2), 0.62), y = Math.sin(v * Math.PI / 2), c = cut(a, v), k = R * (1 + 0.025 * Math.sin(a * 3 + 1) + 0.015 * Math.sin(a * 7)); return [Math.sin(a) * p * k, h * (0.06 + 0.94 * y) - 0.07 * h * c, Math.cos(a) * p * k]; }, (u, v) => [u * R * 24, v * 2]);
  return tinted(g, nu, nv, (a, v) => { const c = cut(a, v), fl = sm(0.35, 0.95, v) * (0.5 + 0.5 * Math.sin(a * 9 + v * 14)) * 0.55, e = 0.72 + 0.26 * v; return [e * (1 + 0.55 * Math.max(c, fl)), e * (1 + 0.95 * Math.max(c, fl)), e * (1 + 1.7 * Math.max(c, fl))]; });
}
function croissant() {
  const nu = q(11), nv = q(42), seg = 7, saw = (v) => { const s = (v * seg + 0.5) % 1; return s < 0.82 ? s / 0.82 : (1 - s) / 0.18; };
  const g = tube(nu, nv, (u, v) => { const a = u * TAU, th = (v - 0.5) * 3.3, k = Math.pow(Math.sin(Math.PI * Math.max(0.012, Math.min(0.988, v))), 0.75), r = 0.034 * k * (0.86 + 0.2 * saw(v)), R = 0.05; return [Math.sin(th) * (R + Math.sin(a) * r) * 1.25, 0.026 * k + Math.cos(a) * r * 0.82, Math.cos(th) * (R + Math.sin(a) * r) - R * 0.6]; }, (u, v) => [v * 2, u * 0.8]);
  return tinted(g, nu, nv, (a, v) => { const s = saw(v), t = 0.5 + 0.5 * Math.cos(a), e = 0.98 - 0.34 * Math.pow(s, 4) + 0.22 * (1 - s) * t, d = 0.72 + 0.28 * t; return [e * d * 1.02, e * d, e * d * 0.94]; });
}
const painChoc = () => { const g = loft(q(16), 8, [[0, 0, 0, 0, 0, 3.4], [0, 0.001, 0, 0.038, 0.062, 3.4], [0, 0.02, 0, 0.05, 0.068, 3.4], [0, 0.042, 0, 0.044, 0.064, 3.2], [0, 0.053, 0, 0.022, 0.052, 3], [0, 0.05, 0, 0, 0.045, 3]], { disp: (a, v) => 0.0025 * Math.sin(v * 26), tint: (a, v) => 0.78 + 0.26 * sm(0.3, 0.9, v) - 0.16 * Math.max(0, Math.sin(v * 26)) }), T = g.attributes.tint; void T; const c = [-1, 1].map((s) => flatTint(new THREE.CylinderGeometry(0.007, 0.007, 0.142, 7).rotateX(Math.PI / 2).translate(s * 0.02, 0.026, 0), [0.22, 0.13, 0.08])); return merge([g, ...c]); };
/** profil tourné cannelé : n cannelures de profondeur d */
export function fluted(P, n, d, nu, o = {}) {
  const nv = P.length - 1, w = o.w || (() => 1); const g = tube(nu, nv, (u, v) => { const a = u * TAU, p = P[Math.round(v * nv)], r = p[0] * (1 + d * w(v) * Math.abs(Math.cos(a * n / 2))); return [Math.sin(a) * r, p[1], Math.cos(a) * r]; }, (u, v) => [u * 3, v * 1.5]);
  return o.tint ? tinted(g, nu, nv, o.tint) : g;
}
const tartShell = () => fluted([[0, 0], [0.086, 0], [0.1, 0.012], [0.112, 0.032], [0.116, 0.034], [0.108, 0.033], [0.1, 0.022], [0, 0.021]], 26, 0.05, q(52), { w: (v) => (v > 0.15 && v < 0.8 ? 1 : 0), tint: (a, v) => (v > 0.4 && v < 0.72 ? 0.78 : 1) });
const berries = () => { const g = []; let k = 0; for (const [n, r] of [[1, 0], [6, 0.03], [12, 0.06], [17, 0.088]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + r * 20, s = 0.0142 + 0.0022 * Math.sin(k * 2.7), b = new THREE.SphereGeometry(s, q(8), q(6)); flatTint(b, Array(3).fill(0.82 + 0.3 * Math.abs(Math.sin(k * 5.1)))); g.push(b.translate(Math.sin(a) * r, 0.03 + 0.002 * Math.sin(k), Math.cos(a) * r)); k++; } return merge(g); };
const slices = () => { const g = []; let k = 0; for (const [n, r, L] of [[16, 0.074, 0.05], [9, 0.035, 0.045]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, s = tube(q(7), 5, (u, v) => { const b = u * TAU, t = (v - 0.5) * 2, w = Math.sqrt(Math.max(0, 1 - t * t)); return [t * L * 0.62, 0.006 + Math.cos(b) * 0.004 * w + (1 - t * t) * 0.004, Math.sin(b) * 0.015 * w - 0.012 * (1 - t * t)]; }); tinted(s, q(7), 5, (b, v) => { const e = Math.max(0, Math.sin(b)); return [1 - 0.12 * e, 1 - 0.34 * e, 1 - 0.45 * e]; }); g.push(s.rotateX(-0.45).rotateY(a + 0.5).translate(Math.sin(a) * r, 0.026 + (k++ % 2) * 0.0015, Math.cos(a) * r)); } return merge(g); };
const savoie = () => fluted([[0, 0], [0.098, 0], [0.104, 0.01], [0.1, 0.05], [0.088, 0.1], [0.078, 0.13], [0.06, 0.142], [0.03, 0.138], [0.022, 0.12], [0, 0.12]], 14, 0.08, q(56), { w: (v) => (v > 0.1 && v < 0.75 ? 1 : 0.2), tint: (a, v) => { const f = sm(0.45, 0.75, v) * (0.75 + 0.25 * Math.sin(a * 11)); return [1 + 0.35 * f, 1 + 0.75 * f, 1 + 1.6 * f]; } });
const brioche = () => merge([fluted([[0, 0], [0.026, 0], [0.034, 0.02], [0.044, 0.038], [0.04, 0.05], [0.022, 0.06], [0, 0.062]], 10, 0.09, q(30), { w: (v) => (v < 0.6 ? 1 : 0), tint: (a, v) => 0.86 + 0.2 * (v < 0.6 ? 1 - v : 0.2) }), flatTint(new THREE.SphereGeometry(0.019, q(12), q(8)).scale(1, 0.85, 1).translate(0, 0.066, 0), [0.82, 0.76, 0.7])]);
const macaron = () => merge([lathe([[0, 0], [0.02, 0], [0.0225, 0.004], [0.022, 0.008], [0, 0.009]], q(14)), flatTint(lathe([[0.019, 0.008], [0.0205, 0.011], [0.019, 0.014]], q(14)), [1.25, 1.25, 1.2]), lathe([[0, 0.013], [0.022, 0.014], [0.0225, 0.017], [0.0195, 0.024], [0.01, 0.027], [0, 0.0275]], q(14))]);
const capsule = (L, r, h, y, z) => loft(q(14), 6, [[0, y, z, 0, 0, 2.6], [0, y, z, L * 0.9, r * 0.8, 2.6], [0, y + h * 0.35, z, L, r, 2.6], [0, y + h * 0.75, z, L * 0.93, r * 0.82, 2.6], [0, y + h, z, L * 0.6, r * 0.4, 2.6], [0, y + h, z, 0, 0, 2.6]]);

/* ---------------- textures ---------------- */
Object.assign(MKT, {
  crust() {   // croûte : fines cloques, dorure inégale
    const S = 256, a = noise(S, 5, 5, 901, 4), b = noise(S, 30, 30, 902, 2), h = new Float32Array(S * S); for (let i = 0; i < h.length; i++) h[i] = a[i] * 1.4 + b[i] * 1.1;
    return { map: grey(S, (i) => { const v = 0.56 + 0.62 * a[i] + 0.2 * (b[i] - 0.5); return [v * 1.04, v * (0.9 + 0.12 * a[i]), v * (0.72 + 0.3 * a[i])]; }), normalMap: normalTex(h, S, 1.3) };
  },
  wicker() {   // vannerie : brins d'osier passant dessus, dessous (12 cm)
    const S = 256, n = noise(S, 16, 16, 911, 3), h = new Float32Array(S * S), c = new Float32Array(S * S), K = 6, L = 12;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, col = x / S * K, row = y / S * L, over = (Math.floor(col) + Math.floor(row)) % 2 ? 1 : -1, w = Math.sin((col % 1) * Math.PI) * over, st = Math.sin((row % 1) * Math.PI); h[i] = st * 2.2 + w * st * 1.6; c[i] = (0.34 + 0.42 * st + 0.2 * w * st) * (0.8 + 0.4 * n[i]); }
    return { map: grey(S, (i) => [c[i] * 1.06, c[i], c[i] * 0.86]), normalMap: normalTex(h, S, 1.5) };
  },
});

/* ---- planche des décors de skis : 8 colonnes ---- */
function skiArt() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const g = cv.getContext('2d'), w = 64, H = 1024;
  const col = (k, bg, f) => { g.save(); g.translate(k * w, 0); g.beginPath(); g.rect(0, 0, w, H); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, w, H); f(); g.restore(); };
  const name = (t, y, c, s = 40) => { g.save(); g.translate(w / 2, y); g.rotate(-Math.PI / 2); g.fillStyle = c; g.font = '800 ' + s + 'px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 2); g.restore(); };
  const poly = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }, r = mulberry32(5150);
  // les décors gris et blancs prennent la teinte donnée à la paire ; les autres ont leurs couleurs
  col(0, '#f2f2f0', () => { poly('#8a8d92', [[0, 640], [64, 560], [64, 700], [0, 780]]); poly('#5a5d62', [[0, 800], [64, 720], [64, 760], [0, 840]]); poly('#8a8d92', [[0, 90], [64, 40], [64, 120], [0, 170]]); name('VAL DES SAPINS', 330, '#2a2c30', 38); });
  col(1, '#17191d', () => { poly('#e8482c', [[0, 0], [64, 0], [64, 210], [0, 120]]); poly('#f0ece2', [[0, 128], [64, 218], [64, 236], [0, 146]]); name('SAPINS 74', 390, '#f0ece2', 42); poly('#e8482c', [[0, 760], [64, 860], [64, 1024], [0, 1024]]); });
  col(2, '#1f4f86', () => { for (let i = 0; i < 9; i++) { const y = 60 + i * 36; poly(i % 2 ? '#2f74b8' : '#dfe9f2', [[0, y + 30], [32, y], [64, y + 30], [64, y + 42], [32, y + 12], [0, y + 42]]); } name('GRAND LARGE', 560, '#f3f6f8', 36); poly('#dfe9f2', [[0, 900], [64, 880], [64, 900], [0, 920]]); });
  col(3, '#e9e2cf', () => { poly('#1f5a44', [[0, 330], [18, 250], [32, 300], [48, 210], [64, 280], [64, 420], [0, 420]]); poly('#c9402a', [[0, 420], [64, 420], [64, 440], [0, 440]]); g.fillStyle = '#e0a02c'; g.beginPath(); g.arc(32, 150, 22, 0, 7); g.fill(); name('CRÊTES', 620, '#1f5a44', 46); poly('#1f5a44', [[0, 900], [64, 900], [64, 1024], [0, 1024]]); });
  col(4, '#f4f4f2', () => { for (let i = 0; i < 46; i++) { g.fillStyle = ['#9a9da2', '#c9cbce', '#6a6d72', '#2f3236'][i % 4]; const x = r() * 64, y = r() * 1024, s = 8 + r() * 26; poly(g.fillStyle, [[x, y], [x + s, y + s * 0.6], [x + s * 0.3, y + s * 1.6]]); } name('N° 12', 700, '#1c1e22', 40); });
  col(5, '#0f6f6a', () => { poly('#f2b632', [[0, 1024], [0, 520], [64, 700], [64, 1024]]); poly('#0b3f44', [[0, 520], [64, 700], [64, 660], [0, 480]]); name('POUDREUSE', 300, '#f3ead2', 40); });
  col(6, '#d9dadb', () => { g.fillStyle = '#3a3d42'; for (let i = 0; i < 26; i++) g.fillRect(0, i * 40, 64, 5 + 14 * Math.abs(Math.sin(i * 0.35))); g.fillStyle = '#f4f4f2'; g.fillRect(8, 300, 48, 300); name('SLALOM', 450, '#26282c', 44); });
  col(7, '#6a2348', () => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#f08a3a'); gr.addColorStop(0.4, '#c23a5a'); gr.addColorStop(1, '#3a1f4a'); g.fillStyle = gr; g.fillRect(0, 0, 64, H); poly('#2a1538', [[0, 420], [20, 350], [34, 390], [50, 320], [64, 370], [64, 470], [0, 470]]); name('CRÉPUSCULE', 680, '#f7e3cf', 38); });
  const t = colorCanvasTex(cv); t.anisotropy = 8; return t;
}

/* ---- planche d'imprimés (1024 × 2740) : lot 1 en haut, lot 2 à partir de y = 960 (shop-goods.ts, par addCell), lot 3 à partir de y = 2048 (shop-posts.ts, shop-services.ts) ---- */
const PS = 1024, PH = 2740, FN = '"Barlow Condensed", "Arial Narrow", sans-serif', CELLS = {};
const cell = (n, x, y, w, h, f) => { CELLS[n] = [x, y, w, h, f]; };
export const txt = (g, t, x, y, s, c, o = {}) => { g.fillStyle = c; g.font = (o.w || 700) + ' ' + s + 'px ' + (o.f || FN); g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; if (o.max) g.fillText(t, x, y, o.max); else g.fillText(t, x, y); };
export const tri = (g, c, x, y, w, h) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y + h); g.lineTo(x - w / 2, y + h); g.fill(); };
export const fir = (g, x, y, h, c) => { for (let i = 0; i < 3; i++) tri(g, c, x, y - h + i * h * 0.24, h * (0.3 + i * 0.14), h * 0.46); g.fillRect(x - h * 0.03, y - h * 0.1, h * 0.06, h * 0.12); };
export const peak = (g, c, s, x, y, w, h) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w * 0.56, y); g.lineTo(x - w * 0.5, y); g.fill(); g.fillStyle = s; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w * 0.2, y - h * 0.62); g.lineTo(x + w * 0.09, y - h * 0.68); g.lineTo(x + w * 0.02, y - h * 0.5); g.lineTo(x - w * 0.08, y - h * 0.66); g.lineTo(x - w * 0.18, y - h * 0.62); g.fill(); };
// affiches (200 × 288)
cell('poster0', 0, 0, 200, 288, (g) => { const s = g.createLinearGradient(0, 0, 0, 230); s.addColorStop(0, '#1f5f8a'); s.addColorStop(1, '#f0c98a'); g.fillStyle = s; g.fillRect(0, 0, 200, 288); g.fillStyle = '#f6e7bd'; g.beginPath(); g.arc(146, 74, 24, 0, 7); g.fill(); peak(g, '#3f6f92', '#f4efe2', 66, 200, 190, 130); peak(g, '#27506f', '#e6ecee', 150, 215, 170, 95); g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(0, 200); g.quadraticCurveTo(90, 170, 200, 214); g.lineTo(200, 288); g.lineTo(0, 288); g.fill(); for (const [x, y, h] of [[20, 226, 52], [44, 236, 40], [178, 240, 56]]) fir(g, x, y, h, '#1c4a3a'); g.strokeStyle = '#c23a28'; g.lineWidth = 5; g.beginPath(); g.moveTo(80, 244); g.lineTo(134, 214); g.stroke(); g.fillStyle = '#c23a28'; g.beginPath(); g.ellipse(112, 212, 8, 15, 0.5, 0, 7); g.fill(); g.fillStyle = '#26303a'; g.beginPath(); g.arc(119, 194, 6, 0, 7); g.fill(); g.fillStyle = '#17344a'; g.fillRect(0, 250, 200, 38); txt(g, 'VAL DES SAPINS', 100, 270, 29, '#f6e7bd', { w: 800 }); });
cell('poster1', 204, 0, 200, 288, (g) => { g.fillStyle = '#c8452c'; g.fillRect(0, 0, 200, 288); g.fillStyle = '#f0dcb4'; g.beginPath(); g.arc(100, 118, 66, 0, 7); g.fill(); peak(g, '#7a2a20', '#fbf3e0', 100, 196, 210, 118); for (const [x, h] of [[24, 60], [52, 44], [152, 50], [180, 66]]) fir(g, x, 214, h, '#3a1a16'); g.fillStyle = '#fbf3e0'; g.fillRect(0, 210, 200, 78); txt(g, 'L’HIVER', 100, 232, 34, '#7a2a20', { w: 800 }); txt(g, 'AU VAL DES SAPINS', 100, 264, 21, '#3a1a16'); });
cell('poster2', 408, 0, 200, 288, (g) => { const s = g.createLinearGradient(0, 0, 0, 288); s.addColorStop(0, '#12233f'); s.addColorStop(1, '#3f6a8a'); g.fillStyle = s; g.fillRect(0, 0, 200, 288); g.fillStyle = '#f3ead0'; for (let i = 0; i < 40; i++) g.fillRect((i * 73) % 200, (i * 47) % 130, 1.6, 1.6); g.beginPath(); g.arc(44, 46, 14, 0, 7); g.fill(); peak(g, '#6d8ea6', '#eef3f5', 120, 210, 230, 130); g.fillStyle = '#e9eff2'; g.fillRect(0, 200, 200, 88); g.fillStyle = '#4a2c1a'; g.fillRect(60, 178, 74, 42); g.fillStyle = '#fbfdfe'; g.beginPath(); g.moveTo(48, 182); g.lineTo(97, 146); g.lineTo(146, 182); g.fill(); g.fillStyle = '#ffc861'; g.fillRect(72, 190, 14, 15); g.fillRect(106, 190, 14, 15); fir(g, 30, 222, 66, '#173a30'); fir(g, 168, 224, 74, '#173a30'); txt(g, 'VEILLÉE AU CHALET', 100, 256, 23, '#12233f', { w: 800 }); });
// ardoises (200 × 288)
export const slateBoard = (g, title, rows, foot) => { g.fillStyle = '#1a1d1f'; g.fillRect(0, 0, 200, 288); g.globalAlpha = 0.05; g.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) g.fillRect((i * 57) % 190, (i * 91) % 280, 30 + (i * 13) % 60, 5); g.globalAlpha = 1; txt(g, title, 100, 30, 30, '#f3e3b8', { w: 800, max: 184 }); g.strokeStyle = '#e9e4d8'; g.lineWidth = 2; g.beginPath(); g.moveTo(24, 52); g.quadraticCurveTo(100, 60, 176, 51); g.stroke(); rows.forEach(([a, b], i) => { const y = 76 + i * 27; txt(g, a, 14, y, 21, '#eeeae0', { a: 'left', w: 700, max: 128 }); if (b) txt(g, b, 188, y, 21, '#f0c66a', { a: 'right', w: 700 }); }); if (foot) txt(g, foot, 100, 268, 20, '#a9c7b0', { w: 700, max: 184 }); };
cell('ardoise0', 612, 0, 200, 288, (g) => slateBoard(g, 'NOS PAINS', [['Baguette', '1,20'], ['Tradition', '1,40'], ['Seigle', '3,10'], ['Aux noix', '3,60'], ['Miche', '4,80'], ['Brioche', '2,20']], 'Cuit au feu de bois'));
cell('ardoise1', 816, 0, 200, 288, (g) => slateBoard(g, 'L’ATELIER', [['Affûtage', ''], ['Fartage à chaud', ''], ['Réglage fixations', ''], ['Semelles', ''], ['Séchage', '']], 'Demande au comptoir'));
// enseignes (400 × 64)
export const board = (t, bg, c, sub) => (g) => { g.fillStyle = bg; g.fillRect(0, 0, 400, 64); g.strokeStyle = c; g.globalAlpha = 0.5; g.lineWidth = 2; g.strokeRect(6, 6, 388, 52); g.globalAlpha = 1; txt(g, t, 200, sub ? 27 : 34, sub ? 36 : 42, c, { w: 800, max: 370 }); if (sub) txt(g, sub, 200, 49, 15, c, { w: 700 }); };
cell('sign_ski', 0, 292, 400, 64, board('LOCATION DE SKIS', '#2a1c14', '#f0dcae'));
cell('sign_atelier', 404, 292, 400, 64, board('ATELIER', '#1f3a34', '#f0dcae'));
cell('sign_pain', 0, 360, 400, 64, board('PAINS & DOUCEURS', '#4a2418', '#f3deb0'));
cell('sign_accueil', 404, 360, 400, 64, board('ACCUEIL', '#24443c', '#f3ead2'));
cell('sign_plan', 0, 428, 400, 64, board('PLAN DES PISTES', '#2a1c14', '#f3deb0'));
cell('sign_boites', 404, 428, 400, 64, board('BOÎTES AUX LETTRES', '#2a1c14', '#f0dcae'));
// ascenseur (64 × 64), numéros
cell('lift', 808, 292, 64, 64, (g) => { g.fillStyle = '#120c08'; g.fillRect(0, 0, 64, 64); txt(g, '0', 22, 34, 48, '#ff9a3a', { w: 800 }); tri(g, '#ff9a3a', 47, 20, 18, 22); });
cell('wifi', 876, 292, 140, 64, (g) => { g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, 140, 64); txt(g, 'Bon séjour !', 70, 34, 27, '#24443c', { max: 126 }); });
for (let i = 0; i < 4; i++) cell('avis' + i, 808 + (i % 2) * 104, 360 + (i >> 1) * 74, 96, 68, (g) => { const c = ['#f3efe2', '#f0df9a', '#cfe0ea', '#efc9b8'][i]; g.fillStyle = c; g.fillRect(0, 0, 96, 68); txt(g, ['Navette', 'Trouvé : 1 gant', 'Cours de ski', 'Marché mardi'][i], 48, 15, 17, '#26303a', { max: 86 }); g.fillStyle = '#6a7078'; for (let k = 0; k < 4; k++) g.fillRect(9, 29 + k * 9, 50 + ((k * 31 + i * 17) % 28), 2.4); });
// étiquettes de prix (124 × 56)
const TAGS = [['Croissant', '1,30'], ['Pain au chocolat', '1,50'], ['Brioche', '2,20'], ['Tartes aux fruits', '4,20'], ['Tarte pomme', '3,90'], ['Éclair', '3,40'], ['Macarons', '1,60'], ['Gâteau savoyard', '9,50']];
TAGS.forEach(([a, b], i) => cell('tag' + i, (i % 8) * 128, 508, 124, 56, (g) => { g.fillStyle = '#262a2c'; g.fillRect(0, 0, 124, 56); g.strokeStyle = '#d9cfae'; g.lineWidth = 2; g.strokeRect(3, 3, 118, 50); txt(g, a, 62, 20, 20, '#f3efe2', { max: 110 }); txt(g, b + ' €', 62, 41, 20, '#f0c66a'); }));
// dépliants (120 × 208) : huit couvertures
const LEAF = [['PLAN', 'des pistes', '#2a6a9a'], ['RANDO', 'raquettes', '#2f6b4a'], ['ÉCOLE', 'de ski', '#c23a2c'], ['GOÛTS', 'de Savoie', '#a8601f'], ['LUGE', 'en famille', '#7a3a6a'], ['FORFAITS', 'saison', '#1f3f5a'], ['REFUGES', 'et cimes', '#5a6a3a'], ['BIEN-ÊTRE', 'après-ski', '#2f7a7a']];
LEAF.forEach(([a, b, c], i) => cell('leaf' + i, i * 124, 572, 120, 208, (g) => { g.fillStyle = '#f1ead9'; g.fillRect(0, 0, 120, 208); const s = g.createLinearGradient(0, 60, 0, 170); s.addColorStop(0, c); s.addColorStop(1, '#f3dcae'); g.fillStyle = s; g.fillRect(0, 58, 120, 108); peak(g, i % 2 ? '#3f5f78' : '#51718a', '#f7f4ea', 40 + i * 5, 166, 110, 62); peak(g, '#2c4a60', '#e6ecee', 92 - i * 3, 166, 80, 40); fir(g, 14 + i * 3, 168, 34, '#1c4a3a'); fir(g, 108 - i * 2, 168, 26, '#1c4a3a'); g.fillStyle = c; g.fillRect(0, 0, 120, 58); txt(g, a, 60, 31, 31, '#fbf6e6', { w: 800, max: 108 }); txt(g, b, 60, 187, 23, '#2a2f34', { max: 108 }); }));
// étiquettes de noms (boîtes aux lettres), numéros de casier
for (let i = 0; i < 8; i++) cell('nom' + i, i * 124, 788, 120, 32, (g) => { g.fillStyle = '#f1ead6'; g.fillRect(0, 0, 120, 32); txt(g, ['N° 1 · Rey', 'N° 2 · Blanc', 'N° 3 · Favre', 'N° 4 · Jay', 'N° 5 · Ducret', 'N° 6 · Perrin', 'N° 7 · Marin', 'N° 8 · Vibert'][i], 60, 17, 20, '#2a2f34', { max: 108 }); });
cell('cadran', 0, 828, 128, 128, (g) => { g.fillStyle = '#efe6d0'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); for (let i = 0; i < 60; i++) { g.rotate(TAU / 60); g.fillStyle = '#2a2018'; g.fillRect(-1.2, -60, i % 5 === 4 ? 4 : 1.6, i % 5 === 4 ? 13 : 5); } });
cell('drap', 136, 828, 60, 60, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 60, 60); });
function printArt() {
  const cv = document.createElement('canvas'); cv.width = PS; cv.height = PH; const g = cv.getContext('2d'); g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, PS, PH);
  for (const [x, y, w, h, f] of Object.values(CELLS)) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(g); g.restore(); }
  const t = colorCanvasTex(cv); t.anisotropy = 8; return t;
}

/* ---- plan des pistes : toile peinte à la première visite de l'office (pistes-plan.ts) ---- */
export const PLAN = { w: 2048, h: 1536, cv: null, tex: null, pano: [0, 0, 1, 0.48], top: [0, 0.5, 0.375, 0.5], done: false };   // pano, top : zones (x, y, largeur, hauteur, en fractions)
function planTex() { if (IS_TOUCH) { PLAN.w = 1024; PLAN.h = 768; } const cv = PLAN.cv = document.createElement('canvas'); cv.width = PLAN.w; cv.height = PLAN.h; const g = cv.getContext('2d'); g.fillStyle = '#e8eef4'; g.fillRect(0, 0, cv.width, cv.height); PLAN.tex = colorCanvasTex(cv); PLAN.tex.anisotropy = 8; return PLAN.tex; }

/* ---------------- matières ---------------- */
export const SHOP_MK = {
  crust: () => textured('crust', { roughness: 0.62 }, [0.02, 0.1, 3], 0.7),
  wicker: () => { const m = textured('wicker', { roughness: 0.82 }, [0.05, 0.1, 4], 1.2); m.side = THREE.DoubleSide; return m; },
  ski: () => { const m = pbr({ roughness: 0.2, map: skiArt() }, [0.0, 0.1, 2]); m.envMapIntensity = 1.3; return m; },
  nylon: () => pbr({ roughness: 0.55 }, [0.03, 0.12, 14]),   // toile de veste : à peine satinée
  steel: () => pbr({ roughness: 0.42, metalness: 0.7 }, [0.03, 0.3, 6]),
  print: () => pbr({ roughness: 0.7, map: printArt() }, [0.02, 0.05, 3]),
  plan: () => pbr({ roughness: 0.55, map: planTex() }, [0.0, 0.05, 2]),
};
Object.assign(UVS, { terra: [1.1, 1.1] });
Object.assign(BEV, { steel: 0.004, ski: 0.002, nylon: 0.01, crust: 0.01 });

/* ---------------- atomes ---------------- */
const rect = (u0, v0, u1, v1) => { const g = new THREE.PlaneGeometry(1, 1), t = g.attributes.uv; for (let i = 0; i < 4; i++) t.setXY(i, u0 + (u1 - u0) * t.getX(i), v0 + (v1 - v0) * t.getY(i)); return g; };
/** zone (u0, v0, u1, v1) d'une case de la planche */
export const cellUV = (n) => { const [x, y, w, h] = CELLS[n]; return [(x + 1) / PS, 1 - (y + h - 1) / PH, (x + w - 1) / PS, 1 - (y + 1) / PH]; };
const cellAtom = (n) => { MKA['pr_' + n] = () => { const [a, b, c, d] = cellUV(n); return rect(a, b, c, d); }; };
for (const n of Object.keys(CELLS)) cellAtom(n);
/** ajoute une case (avant la première peinture de la planche) et son atome `pr_<nom>` */
export function addCell(n, x, y, w, h, f) { cell(n, x, y, w, h, f); cellAtom(n); }
for (let k = 0; k < NS; k++) MKA['ski' + k] = () => ski(k);
Object.assign(MKA, {
  planPano: () => { const [x, y, w, h] = PLAN.pano; return rect(x, 1 - y - h, x + w, 1 - y); },
  // fixation : butée à l'avant (+y), talonnière, plaques et freins ; z = 0 : dessus du ski
  bind: () => { const up = (g) => g.rotateX(Math.PI / 2); return merge([mv(up(blk(0.062, 0.012, 0.1)), 0, 0.17, 0), mv(up(blk(0.066, 0.042, 0.06, 4, 0.3)), 0, 0.185, 0.01), mv(up(blk(0.06, 0.012, 0.16)), 0, -0.14, 0), mv(up(blk(0.056, 0.05, 0.07, 4, 0.3)), 0, -0.165, 0.01), mv(up(blk(0.03, 0.075, 0.036, 4, 0.3)), 0, -0.2, 0.01), flatTint(mv(up(blk(0.05, 0.006, 0.09)), 0, -0.05, 0.012), [1.5, 1.5, 1.55])]); },
  brake: () => merge([-1, 1].map((s) => new THREE.CylinderGeometry(0.003, 0.003, 0.13, 5).rotateZ(s * 0.1).translate(s * 0.052, -0.1, 0.01))),
  pole: () => new THREE.CylinderGeometry(0.0085, 0.006, 1, 8).translate(0, 0.5, 0),
  basketry: () => lathe([[0, 0], [0.034, 0.003], [0.036, 0.007], [0.012, 0.014], [0.009, 0.04], [0, 0.04]], q(16)),   // rondelle de bâton
  grip: () => loft(q(10), 8, [[0, 0, 0, 0.012, 0.014, 2.4], [0, 0.01, 0, 0.017, 0.021, 2.4], [0, 0.05, 0.002, 0.0145, 0.0165, 2.4], [0, 0.09, 0.002, 0.0145, 0.017, 2.4], [0, 0.118, 0.004, 0.019, 0.024, 2.4], [0, 0.13, 0.004, 0.012, 0.016, 2.4], [0, 0.13, 0.004, 0, 0, 2.4]], { disp: (_a, v) => 0.0012 * Math.sin(v * 40) }),
  // chaussure de ski (pointe vers +z, semelle à y = 0) : coque, collier, semelle et chausson sombres, crochets
  bfoot: () => loft(q(22), q(14), [[0, 0.018, 0.03, 0.046, 0.148, 3], [0, 0.03, 0.03, 0.051, 0.152, 2.8], [0, 0.055, 0.028, 0.053, 0.15, 2.5], [0, 0.085, 0.016, 0.052, 0.134, 2.3], [0, 0.11, -0.006, 0.05, 0.107, 2.2], [0, 0.135, -0.024, 0.05, 0.085, 2.2], [0, 0.17, -0.03, 0.05, 0.074, 2.2]], { disp: (a, v) => 0.003 * sm(0.4, 0.5, v) * Math.cos(a * 2) }),
  bcuff: () => loft(q(22), q(10), [[0, 0.118, -0.03, 0.05, 0.076, 2.3], [0, 0.125, -0.031, 0.057, 0.084, 2.3], [0, 0.17, -0.03, 0.058, 0.083, 2.3], [0, 0.23, -0.02, 0.057, 0.079, 2.3], [0, 0.285, -0.008, 0.058, 0.078, 2.3], [0, 0.305, -0.004, 0.056, 0.076, 2.3], [0, 0.306, -0.004, 0.05, 0.069, 2.3]]),
  bdark: () => merge([loft(q(20), 4, [[0, 0, 0.03, 0.043, 0.156, 3.4], [0, 0.0, 0.03, 0.044, 0.157, 3.4], [0, 0.02, 0.03, 0.045, 0.157, 3.4], [0, 0.021, 0.03, 0.03, 0.14, 3.4]], { sharp: true }), loft(q(20), 7, [[0, 0.29, -0.004, 0.05, 0.069, 2.3], [0, 0.325, 0.002, 0.054, 0.073, 2.3], [0, 0.342, 0.004, 0.05, 0.069, 2.3], [0, 0.34, 0.004, 0.039, 0.057, 2.3], [0, 0.25, 0.0, 0.034, 0.05, 2.3], [0, 0.24, 0, 0, 0, 2.3]]), loft(q(20), 3, [[0, 0.25, -0.015, 0.06, 0.082, 2.3], [0, 0.252, -0.015, 0.062, 0.084, 2.3], [0, 0.278, -0.009, 0.0625, 0.084, 2.3], [0, 0.28, -0.009, 0.059, 0.081, 2.3]], { sharp: true })]),
  bbuck: () => { const g = []; for (const [y, z, w, t] of [[0.076, 0.118, 0.07, 0.95], [0.108, 0.088, 0.075, 0.75], [0.165, 0.055, 0.085, 0.12], [0.222, 0.06, 0.088, 0.1]]) { g.push(new THREE.BoxGeometry(w, 0.012, 0.006).rotateX(-t).translate(0.004, y, z)); g.push(new THREE.BoxGeometry(0.03, 0.02, 0.009).rotateX(-t).translate(0.02, y, z + 0.004)); } return merge(g); },
  // veste (épaules à y = 0, pend vers −y, devant +z) : bas, empiècement, manches, col et fermeture, capuche
  jbody: () => jacketBody(0, 0.62), jyoke: () => jacketBody(0.6, 1),
  jarm: () => merge([-1, 1].map((s) => loft(q(12), q(26), [[s * 0.3, -0.64, 0.028, 0.03, 0.034, 2], [s * 0.3, -0.645, 0.028, 0.042, 0.048, 2], [s * 0.3, -0.6, 0.026, 0.05, 0.058, 2], [s * 0.292, -0.42, 0.016, 0.056, 0.068, 2], [s * 0.268, -0.22, 0.002, 0.06, 0.076, 2], [s * 0.226, -0.1, -0.004, 0.056, 0.076, 2], [s * 0.17, -0.045, -0.006, 0.03, 0.055, 2]], { disp: (_a, v) => puff(-0.645 + v * 0.6, 0.075, 0.009) }))),
  jtrim: () => merge([sheet(2, 20, (u, v) => { const y = -0.7 + v * 0.71; return [(u - 0.5) * 0.02, y, 0.133 - 0.056 * sm(-0.16, 0.02, y)]; }), loft(q(18), 6, [[0, -0.005, -0.006, 0.078, 0.066, 2], [0, 0.03, -0.004, 0.084, 0.07, 2], [0, 0.075, 0.004, 0.08, 0.068, 2], [0, 0.08, 0.004, 0.072, 0.06, 2], [0, 0.03, 0, 0.066, 0.052, 2], [0, 0, 0, 0, 0, 2]]), ...[-1, 1].map((s) => new THREE.BoxGeometry(0.006, 0.13, 0.006).rotateZ(s * 0.3).translate(s * 0.13, -0.5, 0.118))]),
  jhood: () => loft(q(18), 8, [[0, -0.09, -0.085, 0.05, 0.02, 2], [0, -0.07, -0.095, 0.1, 0.045, 2.2], [0, 0.0, -0.1, 0.115, 0.06, 2.2], [0, 0.06, -0.085, 0.1, 0.055, 2.2], [0, 0.085, -0.07, 0.05, 0.03, 2], [0, 0.085, -0.07, 0, 0, 2]], { disp: (a, v) => 0.004 * Math.sin(v * 18) }),
  hanger: () => merge([new THREE.CylinderGeometry(0.002, 0.002, 0.09, 5).translate(0, 0.06, 0), new THREE.TorusGeometry(0.018, 0.002, 5, 14, Math.PI * 1.3).rotateZ(-0.6).translate(0, 0.122, 0)]),
  // casque (menton à y = 0, avant +z), aérations, masque
  helmet: () => { const g = tube(q(26), q(14), (u, v) => { const a = u * TAU, t = Math.min(1, v * 1.08), p = Math.cos(t * Math.PI / 2), y = Math.sin(t * Math.PI / 2), back = 0.5 - 0.5 * Math.cos(a), ear = Math.pow(Math.abs(Math.sin(a)), 3), lo = -0.035 - 0.05 * ear - 0.03 * back, k = Math.pow(p, 0.62); return [Math.sin(a) * 0.112 * k, 0.085 + (t < 0.001 ? lo : lo * Math.pow(1 - t, 2) + 0.115 * y), Math.cos(a) * 0.138 * k - 0.006]; }); return g; },
  hdark: () => merge([...[-1, 1].flatMap((s) => [0, 1].map((i) => new THREE.SphereGeometry(0.5, 8, 6).scale(0.014, 0.006, 0.055).rotateX(0.25).translate(s * (0.028 + i * 0.03), 0.198 - i * 0.012, 0.02 + i * 0.004))), loft(q(24), 3, [[0, 0.036, -0.004, 0.1, 0.122, 2.1], [0, 0.03, -0.004, 0.106, 0.13, 2.1], [0, 0.05, -0.004, 0.108, 0.134, 2.1], [0, 0.06, -0.004, 0.1, 0.12, 2.1]])]),
  gstrap: () => loft(q(26), 2, [[0, 0.085, -0.004, 0.1165, 0.1425, 2.06], [0, 0.1, -0.004, 0.1165, 0.1425, 2.06], [0, 0.118, -0.004, 0.115, 0.141, 2.06]]),
  gframe: () => { const f = (o, w, h) => (u, v) => { const a = (u - 0.5) * w, y = (v - 0.5) * h, e = 1 - Math.pow(Math.abs(u - 0.5) * 2, 6) * 0.25; return [Math.sin(a) * (0.112 + o), 0.098 + y * e - 0.012 * Math.exp(-a * a * 60) * (v < 0.5 ? -1 : 0), Math.cos(a) * (0.14 + o) - 0.006]; }; return sheet(q(16), 6, f(0.012, 1.75, 0.088)); },
  glens: () => sheet(q(16), 5, (u, v) => { const a = (u - 0.5) * 1.52, y = (v - 0.5) * 0.068, b = 1 - 4 * (v - 0.5) * (v - 0.5), e = 1 - Math.pow(Math.abs(u - 0.5) * 2, 6) * 0.3; return [Math.sin(a) * (0.126 + 0.006 * b), 0.098 + y * e, Math.cos(a) * (0.154 + 0.006 * b) - 0.006]; }),
  // fournil
  baguette: () => longLoaf(0.58, 0.036, 5, 44), batard: () => longLoaf(0.32, 0.055, 3, 28, 14),
  miche: () => boule(0.135, 0.115, [[1, 0, -0.32], [1, 0, 0.32], [0, 1, -0.32], [0, 1, 0.32]]), boule: () => boule(0.1, 0.1, [[0.8, 0.6, 0]]),
  croissant, painchoc: painChoc, brioche, tart: tartShell, berries, slices, savoie, macaron,
  glaze: () => new THREE.CircleGeometry(0.101, q(32)).rotateX(-Math.PI / 2).translate(0, 0.0255, 0),
  choux: () => capsule(0.07, 0.02, 0.034, 0, 0), icing: () => capsule(0.064, 0.0165, 0.012, 0.027, 0),
  // corbeille d'osier 1 × 1 × 1 (évasée), bord roulé
  basket: () => merge([loft(q(28), 6, [[0, 0.02, 0, 0, 0, 4], [0, 0, 0, 0.42, 0.42, 4], [0, 0.1, 0, 0.44, 0.44, 4], [0, 0.95, 0, 0.49, 0.49, 4], [0, 1, 0, 0.5, 0.5, 4], [0, 1, 0, 0.47, 0.47, 4], [0, 0.6, 0, 0.45, 0.45, 4]], { sharp: true, uv: (u, v) => [u * 9, v * 2.2] })]),
  // façade de four : mur de 2 × 1 m percé d'une bouche en plein cintre (0,84 m), base à y = 0, épaisseur 0,3 vers −z
  ovenwall: () => { const s = new THREE.Shape([[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x, y))), h = new THREE.Path(); h.moveTo(-0.42, 0.0001); h.lineTo(-0.42, 0.16); h.absarc(0, 0.16, 0.42, Math.PI, 0, true); h.lineTo(0.42, 0.0001); h.closePath(); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: q(20) }); g.translate(0, 0, -0.3); const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 0.5, t.getY(i) * 0.5); return g; },
  vault: () => sheet(q(20), 1, (u, v) => { const a = (u - 0.5) * Math.PI; return [Math.sin(a) * 0.42, 0.16 + Math.cos(a) * 0.42, 0 - v * 0.75]; }),
  sack: () => loft(q(26), q(16), [[0, 0, 0, 0, 0, 3], [0, 0, 0, 0.18, 0.13, 3], [0, 0.05, 0, 0.225, 0.17, 2.8], [0, 0.2, 0, 0.232, 0.175, 2.6], [0, 0.36, 0, 0.222, 0.165, 2.5], [0, 0.46, 0, 0.17, 0.12, 2.3], [0, 0.51, 0, 0.085, 0.06, 2], [0, 0.535, 0, 0.06, 0.045, 2], [0, 0.56, 0, 0.085, 0.06, 2], [0.01, 0.62, 0.01, 0.13, 0.075, 2], [0.01, 0.6, 0.01, 0.05, 0.03, 2], [0, 0.56, 0, 0, 0, 2]], { disp: (a, v) => (v > 0.45 ? 0.011 : 0.005) * Math.sin(a * 9 + v * 4) + 0.004 * Math.sin(a * 4 + v * 17), uv: (u, v) => [u * 9, v * 6] }), string: () => new THREE.TorusGeometry(0.056, 0.007, 6, 18).rotateX(Math.PI / 2).scale(1.05, 1, 0.8).translate(0, 0.535, 0),
  jar: () => lathe([[0, 0], [0.045, 0], [0.05, 0.008], [0.05, 0.09], [0.042, 0.105], [0.042, 0.115]], q(18)), lid: () => { const g = lathe([[0.0, 0.0], [0.047, 0], [0.047, 0.018], [0.042, 0.022], [0, 0.022]].map(([x, y]) => [x, y]), q(18)); return g.translate(0, 0.112, 0); },
  // gâteau plat : pile de lainages pliés
  shadecloth: () => sheet(q(28), 1, (u, v) => { const a = u * TAU, r = 0.2 - 0.06 * v; return [Math.sin(a) * r, v * 0.26, Math.cos(a) * r]; }, (u, v) => [u * 9, v * 2]),
  // abat-jour : dehors émaillé fermé en haut, dedans crème (la lumière ne file pas au plafond) ; cône ou dôme
  cone: () => lathe([[0.202, 0], [0.205, 0.004], [0.052, 0.165], [0.043, 0.205], [0.012, 0.215], [0, 0.215]], q(32)), conein: () => lathe([[0, 0.158], [0.046, 0.156], [0.199, 0.002], [0.202, 0]], q(32)),
  dome: () => lathe([[0.2, 0], [0.203, 0.004], [0.196, 0.05], [0.168, 0.1], [0.11, 0.138], [0.045, 0.155], [0.04, 0.19], [0.012, 0.2], [0, 0.2]], q(32)), domein: () => lathe([[0, 0.142], [0.1, 0.13], [0.16, 0.094], [0.19, 0.046], [0.198, 0.002], [0.2, 0]], q(32)),
  bell: () => merge([lathe([[0, 0], [0.042, 0], [0.042, 0.006], [0.036, 0.01], [0, 0.011]], q(16)), lathe([[0.036, 0.013], [0.034, 0.028], [0.022, 0.042], [0.006, 0.047], [0.006, 0.054], [0, 0.056]], q(16))]),
  fold: () => { const f = (y, dz) => loft(q(18), 6, [[0, y, dz, 0, 0, 8], [0, y, dz, 0.152, 0.122, 8], [0, y + 0.006, dz, 0.16, 0.13, 8], [0, y + 0.02, dz, 0.16, 0.13, 8], [0, y + 0.026, dz, 0.15, 0.12, 8], [0, y + 0.027, dz, 0, 0, 8]], { disp: (a, v) => 0.002 * Math.sin(a * 6 + y * 300), uv: (u, v) => [u * 9, v * 2.4] }); return merge([f(0, 0), f(0.0255, -0.004)]); }, knob: () => lathe([[0, 0], [0.5, 0], [0.42, 0.3], [0.5, 0.6], [0.35, 0.95], [0, 1]], q(12)),
});
