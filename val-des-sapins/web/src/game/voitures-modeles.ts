// @ts-nocheck — module S10, lot 3
/* S10, lot 3 : silhouettes de voitures, construites ici (aucun modèle téléchargé, aucune marque : ni logo, ni calandre reconnaissable, plaques vides).
   Cinq gabarits (citadine, compacte, break, SUV, minibus), trois états de neige (dégagée avec restes, couverte, ensevelie), trois niveaux de détail.
   Repère d'une voiture : x en travers, y vers le haut (0 : bas des pneus), z vers l'avant.
   - Une surface est une fonction (a, b) → point : la caisse suit un contour vu de dessus (O) qui rentre un peu en haut et en bas ; l'habitacle passe d'un contour
     large (ceinture) à un contour étroit (toit). Vitres, phares, plaques et joints sont des pièces posées à quelques millimètres sur ces surfaces.
   - Par sommet : color (rgb linéaire, alpha pour l'ombre de contact) et aMat (part de la couleur de carrosserie, rugosité, métal, grain : 1 neige, 0,5 ombre de contact). */
import * as THREE from 'three';

const { PI, abs, cos, sin, sqrt, min, max, hypot } = Math;
const lerp = (a, b, t) => a + (b - a) * t, sat = (v) => min(1, max(0, v)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* matières : r, g, b, part de peinture, rugosité, métal, grain */
const M = {
  paint: [1, 1, 1, 1, 0.34, 0.12, 0], glass: [0.012, 0.016, 0.02, 0, 0.07, 0, 0], black: [0.014, 0.015, 0.017, 0, 0.45, 0, 0], plastic: [0.035, 0.037, 0.04, 0, 0.8, 0, 0], under: [0.01, 0.01, 0.011, 0, 1, 0, 0],
  tyre: [0.022, 0.023, 0.025, 0, 0.92, 0, 0], rim: [0.42, 0.43, 0.45, 0, 0.36, 0.75, 0], lamp: [0.62, 0.66, 0.7, 0, 0.12, 0.35, 0], lens: [0.13, 0.14, 0.155, 0, 0.1, 0.3, 0], red: [0.3, 0.008, 0.01, 0, 0.16, 0, 0], amber: [0.5, 0.16, 0.02, 0, 0.2, 0, 0], plate: [0.62, 0.62, 0.6, 0, 0.5, 0, 0],
  snow: [0.86, 0.89, 0.94, 0, 0.92, 0, 1], alu: [0.4, 0.41, 0.42, 0, 0.4, 0.7, 0], box: [0.03, 0.032, 0.036, 0, 0.3, 0, 0], ski1: [0.55, 0.08, 0.05, 0, 0.3, 0, 0], ski2: [0.05, 0.2, 0.5, 0, 0.3, 0, 0], ski3: [0.7, 0.62, 0.1, 0, 0.3, 0, 0],
};

/** normale d'une surface (a, b) → point, nulle en un point singulier */
function normalOf(f, a, b, e = 1e-3) {
  const u = f(a + e, b), u0 = f(a - e, b), v = f(a, b + e), v0 = f(a, b - e), ax = u[0] - u0[0], ay = u[1] - u0[1], az = u[2] - u0[2], bx = v[0] - v0[0], by = v[1] - v0[1], bz = v[2] - v0[2];
  const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = hypot(x, y, z); return l > 2e-9 ? [x / l, y / l, z / l] : [0, 0, 0];
}

/* ---- tampon ---- */
const finish = (G) => { let r; do r = G.next(); while (!r.done); return r.value; };
class Buf {
  constructor(later = false) { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.todo = later ? [] : null; }
  /** surfaces mises de côté, construites par petits pas (un yield toutes les quelques millisecondes au plus) */
  *play() { const T = this.todo; this.todo = null; for (const t of T) { yield* t(); yield; } }
  vert(q, n, m, a = 1) {
    let [r, g, b, k] = m;
    if (m === M.paint) { const s = 1 - smooth(0.2, 0.62, q[1]); if (s > 0) { k = 1 - 0.42 * s; const t = 1 - 0.6 * s; r *= t; g *= t * 0.98; b *= t * 0.95; } }   // sel et neige fondue sur le bas de caisse
    this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.c.push(r * 255, g * 255, b * 255, a * 255); this.m.push(k * 255, (m === M.paint ? m[4] + 0.4 * (1 - k) : m[4]) * 255, m[5] * 255, m[6] * 255);
    return this.p.length / 3 - 1;
  }
  /** surface f sur les listes A × B ; mat : matière, ou (i, j) → matière (null : trou) ; out : point → vecteur vers l'extérieur ; off : décollement */
  grid(...a) { if (this.todo) this.todo.push(() => this.gridSteps(...a)); else for (const _ of this.gridSteps(...a)); }
  *gridSteps(f, A, B, mat, out, off = 0, nrm = (a, b) => normalOf(f, a, b), alpha = null) {
    const na = A.length, nb = B.length, P = [], N = []; let vote = 0;
    for (const a of A) {
      for (const b of B) { const q = f(a, b), [x, y, z] = nrm(a, b), o = out(q); vote += x * o[0] + y * o[1] + z * o[2]; P.push(q); N.push([x, y, z]); }
      yield;
    }
    const s = vote < 0 ? -1 : 1; for (let k = 0; k < P.length; k++) { const n = N[k]; n[0] *= s; n[1] *= s; n[2] *= s; if (off) P[k] = [P[k][0] + n[0] * off, P[k][1] + n[1] * off, P[k][2] + n[2] * off]; if (!n[0] && !n[1] && !n[2]) { const o = out(P[k]), l = hypot(...o) || 1; N[k] = o.map((c) => c / l); } }   // point singulier (centre d'un coussin)
    const ids = new Map(), at = (k, m) => { let t = ids.get(m); if (!t) ids.set(m, (t = new Map())); let i = t.get(k); if (i === undefined) t.set(k, (i = this.vert(P[k], N[k], m, alpha ? alpha[k % nb] : 1))); return i; };
    for (let i = 0; i + 1 < na; i++, yield) for (let j = 0; j + 1 < nb; j++) {
      const m = Array.isArray(mat) ? mat : mat(i, j); if (!m) continue;
      const a = at(i * nb + j, m), b = at((i + 1) * nb + j, m), c = at((i + 1) * nb + j + 1, m), d = at(i * nb + j + 1, m); s > 0 ? this.i.push(a, b, c, a, c, d) : this.i.push(a, c, b, a, d, c);
    }
  }
  /** pièce posée sur une surface, aux coins adoucis */
  patch(f, a0, a1, b0, b1, na, nb, mat, out, off, r = 0.06) {
    const ac = (a0 + a1) / 2, ah = (a1 - a0) / 2, bc = (b0 + b1) / 2, bh = (b1 - b0) / 2, U = steps(-1, 1, na), V = steps(-1, 1, nb);
    this.grid((u, v) => f(ac + ah * u * (1 - r * abs(v) ** 7), bc + bh * v * (1 - r * abs(u) ** 7)), U, V, mat, out, off);
  }
  box(...a) { if (this.todo) this.todo.push(() => { this.boxNow(...a); return []; }); else this.boxNow(...a); }
  boxNow(x, y, z, w, h, d, mat, rx = 0) {
    const c = cos(rx), s = sin(rx), R = (q) => [q[0] + x, q[1] * c - q[2] * s + y, q[1] * s + q[2] * c + z];
    for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
      const N = [n[0], n[1] * c - n[2] * s, n[1] * s + n[2] * c], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.vert(R([0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) * [w, h, d][i] / 2)), N, mat));
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
  }
  geometry() { return finish(this.geometrySteps()); }
  *geometrySteps() {
    const g = new THREE.BufferGeometry(), u8 = (a) => { const r = new Uint8Array(a.length); for (let i = 0; i < r.length; i++) r[i] = min(255, max(0, Math.round(a[i]))); return new THREE.BufferAttribute(r, 4, true); };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); yield;
    g.setAttribute('color', u8(this.c)); yield; g.setAttribute('aMat', u8(this.m)); yield; g.setIndex(this.i); return g;
  }
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), uniq = (L) => [...new Set(L.map((v) => Math.round(v * 1e5) / 1e5))].sort((a, b) => a - b);

/* ---- contour vu de dessus ----
   t de 0 (milieu de l'avant) à 5 (milieu de l'arrière) par la droite : 0-1 face avant, 1-2 angle, 2-3 côté, 3-4 angle, 4-5 face arrière ; au-delà, le côté gauche */
function O(t, o) {
  t = ((t % 10) + 10) % 10; const sg = t > 5 ? -1 : 1; if (t > 5) t = 10 - t;
  const { hw, zf, zr, rx, rf, rr, bf, br } = o, w = hw - rx, z1 = zf - bf * (w / hw) ** 2, z2 = zr + br * (w / hw) ** 2;
  if (t < 1) { const x = t * w; return [sg * x, zf - bf * (x / hw) ** 2]; }
  if (t < 2) { const a = (t - 1) * PI / 2; return [sg * (w + rx * sin(a)), z1 - rf * (1 - cos(a))]; }
  if (t < 3) return [sg * hw, lerp(z1 - rf, z2 + rr, t - 2)];
  if (t < 4) { const a = (4 - t) * PI / 2; return [sg * (w + rx * sin(a)), z2 + rr * (1 - cos(a))]; }
  const x = (5 - t) * w; return [sg * x, zr + br * (x / hw) ** 2];
}
const mixO = (a, b, t) => { const q = {}; for (const k in a) q[k] = lerp(a[k], b[k], t); return q; };
const grow = (o, d, df = d, dr = d) => ({ ...o, hw: o.hw + d, zf: o.zf + df, zr: o.zr - dr });

/* ---- gabarits (mètres) ----
   nose, cowl, belt : hauteur du capot devant, au pied du pare-brise, de la ceinture à l'arrière ; zc, zt : pied et haut du pare-brise ; zq, zb : haut et pied de la lunette ; top : demi-largeur du toit ;
   win : vitres latérales, en part du côté de l'habitacle */
export const MODELS = [
  { id: 'citadine', L: 3.92, W: 1.72, H: 1.47, R: 0.305, gc: 0.19, fo: 0.8, ro: 0.62, nose: 0.76, cowl: 0.95, belt: 1.0, zc: 1.06, zt: 0.3, zq: -1.42, zb: -1.84, top: 0.56, win: [[0.09, 0.53], [0.57, 0.93]], doors: [0.3, 0.68], clad: 0.09 },
  { id: 'compacte', L: 4.28, W: 1.79, H: 1.45, R: 0.32, gc: 0.18, fo: 0.88, ro: 0.76, nose: 0.74, cowl: 0.94, belt: 1.0, zc: 1.1, zt: 0.24, zq: -1.4, zb: -2.0, top: 0.58, win: [[0.09, 0.46], [0.49, 0.8], [0.83, 0.95]], doors: [0.28, 0.55, 0.78], clad: 0.08 },
  { id: 'break', L: 4.64, W: 1.82, H: 1.48, R: 0.325, gc: 0.18, fo: 0.9, ro: 0.95, nose: 0.74, cowl: 0.94, belt: 1.0, zc: 1.24, zt: 0.36, zq: -1.86, zb: -2.2, top: 0.6, win: [[0.08, 0.38], [0.405, 0.67], [0.7, 0.95]], doors: [0.27, 0.5, 0.71], clad: 0.08, rails: true },
  { id: 'SUV', L: 4.42, W: 1.86, H: 1.67, R: 0.36, gc: 0.23, fo: 0.86, ro: 0.84, nose: 0.92, cowl: 1.07, belt: 1.13, zc: 1.14, zt: 0.44, zq: -1.62, zb: -2.06, top: 0.62, win: [[0.08, 0.43], [0.46, 0.76], [0.79, 0.94]], doors: [0.28, 0.54, 0.77], clad: 0.17, rails: true },
  { id: 'minibus', L: 4.92, W: 1.91, H: 1.94, R: 0.33, gc: 0.2, fo: 0.9, ro: 0.98, nose: 0.92, cowl: 1.14, belt: 1.16, zc: 1.72, zt: 0.86, zq: -2.28, zb: -2.42, top: 0.77, win: [[0.08, 0.31], [0.345, 0.64], [0.675, 0.955]], doors: [0.12, 0.335, 0.655], clad: 0.09 },
];
export const STATES = ['degagee', 'couverte', 'ensevelie'], LODS = 3;

function shapes(S) {
  const hw = S.W / 2, zf = S.L / 2, zr = -S.L / 2, zw = [zf - S.fo, zr + S.ro], van = S.id === 'minibus';
  const base = { hw, zf, zr, rx: 0.36, rf: 0.34, rr: 0.26, bf: van ? 0.1 : 0.13, br: 0.06 }, Ra = S.R + 0.045, yc = S.R + 0.01;
  const ysh = (z) => (z > S.zc ? lerp(S.cowl, S.nose, sat((z - S.zc) / (zf - S.zc)) ** 1.7) : lerp(S.cowl, S.belt, smooth(S.zc, zr + 0.4, z))) - 0.035 * smooth(zr + 0.35, zr, z);
  const ybot = (x, z) => { if (abs(x) > hw - 0.05) for (const c of zw) { const d = abs(z - c); if (d < Ra) return yc + sqrt(Ra * Ra - d * d); } return S.gc + 0.05 * smooth(zf - 0.5, zf, z) + 0.09 * smooth(zr + 0.5, zr, z); };
  /** flancs, boucliers : v de 0 (bas) à 1 (épaule) */
  const flank = (t, v, low) => {
    const [x0, z0] = O(t, base), ys = ysh(z0), y = lerp(low ?? ybot(x0, z0), ys, v), h = (y - 0.55) / 0.5, f = smooth(zf - 0.7, zf - 0.1, z0), rs = lerp(0.06, 0.1, f), w = sat((y - ys + rs) / rs);
    const d = 0.045 * h * h * (h < 0 ? 0.8 : 0.75) + 0.6 * rs * (1 - sqrt(max(0, 1 - w * w))) + 0.012 * Math.exp(-(((y - 0.62) / 0.07) ** 2));
    const [x, z] = O(t, grow(base, -d, -d - 0.09 * f * sat((y - 0.5) / (ys - 0.5)) ** 2 - 0.05 * f * sat((0.42 - y) / 0.25), -d * 0.8 - 0.05 * sat((0.4 - y) / 0.2)));
    return [x, y, z];
  };
  const body = (t, v) => flank(t, v), plain = (t, v) => flank(t, v, S.gc);   // plain : sans les passages de roue
  /** normale de la tôle pleine à la même hauteur : pas de cassure aux passages de roue */
  const skin = (t, v) => { const [x, z] = O(t, base), ys = ysh(z); return normalOf(plain, t, min(1, (lerp(ybot(x, z), ys, v) - S.gc) / (ys - S.gc))); };
  const crown = 0.045;
  const cap = (t, s) => { const [x, y, z] = body(t, 1); return [x * s, y + crown * (1 - s * s) * sat(abs(x) / hw), z]; };
  /** dessus de la caisse en un point (capot, malle) */
  const deck = (x, z) => ysh(z) + crown * (1 - sat(abs(x) / (hw - 0.05)) ** 2);
  const lo = { hw: hw - 0.035, zf: S.zc + 0.04, zr: S.zb, rx: 0.2, rf: 0.24, rr: 0.18, bf: 0.2, br: 0.06 }, hi = { hw: S.top, zf: S.zt, zr: S.zq, rx: 0.17, rf: 0.14, rr: 0.14, bf: 0.1, br: 0.04 }, zm = (S.zt + S.zq) / 2, zh = (S.zt - S.zq) / 2;
  const roof = (z) => S.H - 0.035 - 0.035 * min(1.3, abs(z - zm) / zh) ** 2;
  const cab = (t, v) => {
    const k = sat(v), a = O(t, lo), w = sat((k - 0.86) / 0.14), q = grow(mixO(lo, hi, k), 0.035 * 4 * k * (1 - k) - 0.05 * (1 - sqrt(max(0, 1 - w * w))), 0.02 * 4 * k * (1 - k) - 0.03 * w * w, 0.015 * 4 * k * (1 - k) - 0.03 * w * w), [x, z] = O(t, q), y1 = roof(z);
    return [x, lerp(ysh(a[1]) - 0.03, y1, v), z];
  };
  const top = (t, s) => { const [x, y, z] = cab(t, 1); return [x * s, y + 0.035 * (1 - s * s) * sat(abs(x) / S.top), z]; };
  const roofAt = (x, z) => roof(z) + 0.035 * (1 - sat(abs(x) / S.top) ** 2);
  return { hw, zf, zr, zw, Ra, yc, base, lo, hi, ysh, ybot, body, plain, skin, cap, deck, cab, top, roofAt };
}

/* ---- neige ---- */
const wob = (a, k) => 0.5 * sin(a * 2 + k * 1.7) + 0.3 * sin(a * 5 + k * 3.1) + 0.2 * sin(a * 9 + k * 5.3);
/** coussin de neige sur un contour C(u) (u de 0 à 1), posé sur h(x, z), d'épaisseur th */
function pillow(B, C, h, th, nu, prof, k = 1, rough = 0.02) {
  const cx = (C(0.0)[0] + C(0.5)[0]) / 2, cz = (C(0.0)[1] + C(0.5)[1]) / 2;
  const at = (u, r) => { const i = min(prof.length - 1.001, max(0, r)), j = i | 0, f = i - j, a = prof[j], b = prof[j + 1], s = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f), q = C(u), w = 1 + rough * wob(u * 2 * PI, k) * min(1, s * 1.4), x = cx + (q[0] - cx) * s * w, z = cz + (q[1] - cz) * s * w; return [x, h(x, z) + th * y * (1 + 0.12 * wob(x * 2.3 + z * 1.7, k) * (y > 0.4 ? 1 : 0)), z]; };
  B.grid(at, steps(0, 1, nu), prof.map((_, i) => i), M.snow, (q) => [(q[0] - cx) * 0.4, 1, (q[2] - cz) * 0.4]);
}
const SOFT = [[0.985, -0.25], [1.0, 0.18], [0.995, 0.5], [0.97, 0.78], [0.92, 0.95], [0.8, 1.02], [0.45, 1.06], [0, 1.08]], SOFT1 = [[1, -0.2], [0.98, 0.7], [0.85, 1], [0, 1.06]], SOFT0 = [[1, -0.15], [0.94, 1], [0, 1.05]];
/** contour elliptique large ou arrondi, centré */
const ell = (x, z, a, b, p = 4) => (u) => { const t = u * 2 * PI, c = cos(t), s = sin(t); return [x + a * Math.sign(c) * abs(c) ** (2 / p), z + b * Math.sign(s) * abs(s) ** (2 / p)]; };

function snowOn(B, S, F, st, q) {
  const P = [SOFT0, SOFT1, SOFT][q], nu = [8, 18, 44][q], zm = (S.zt + S.zq) / 2, zh = (S.zt - S.zq) / 2, hood = (F.zf - S.zc) / 2, zhd = (F.zf + S.zc) / 2;
  if (st === 0) {   // dégagée : un reste sur le toit, au pied du pare-brise, sur un coin du capot
    if (!q) return;
    pillow(B, ell(0.1, S.zq + zh * 0.42, S.top * 0.72, zh * 0.3, 2.6), F.roofAt, 0.035, nu, P, 2, 0.16);
    pillow(B, ell(0, S.zc + 0.13, F.hw * 0.72, 0.075, 3), F.deck, 0.045, nu, P, 1, 0.12);
    pillow(B, ell(F.hw * 0.5, zhd + 0.05, 0.2, hood * 0.5, 2.2), F.deck, 0.025, nu, P, 4, 0.2);
    return;
  }
  if (st === 1) {   // 5 à 10 cm sur le toit et le capot, pare-brise dégagé
    pillow(B, (u) => O(u * 10, grow(F.hi, -0.015, -0.02, -0.02)), F.roofAt, 0.1, nu, P, 1, 0.012);
    pillow(B, (u) => { const [x, z] = ell(0, zhd - 0.02, F.hw - 0.16, hood - 0.16, 5)(u); return [x * (1 - 0.1 * sat((z - zhd) / hood) ** 2), z - 0.12 * (x / F.hw) ** 2 * sat((z - zhd) / hood)]; }, F.deck, 0.07, nu, P, 3, 0.018);
    if (q && S.id !== 'minibus') pillow(B, ell(0, S.zb - 0.02, F.hw * 0.68, 0.09, 3), (x, z) => F.deck(x, z) + 0.01, 0.07, nu, P, 5, 0.05);   // sur le bas de la lunette
    return;
  }
  // ensevelie : 25 à 30 cm, vitres prises, bourrelet au pied
  const wind = (z) => { const R = S.H - 0.04, d = (y) => y; if (z > S.zc) return F.ysh(z) + 0.03; if (z > S.zt) return lerp(R, F.ysh(S.zc), d((z - S.zt) / (S.zc - S.zt))); if (z > S.zq) return R; return z > S.zb ? lerp(F.ysh(S.zb), R, (z - S.zb) / (S.zq - S.zb)) : F.ysh(z); };
  const line = (z) => (wind(z - 0.24) + 2 * wind(z) + wind(z + 0.24) + 2 * wind(z - 0.12) + 2 * wind(z + 0.12)) / 8;
  const hull = (x, z) => { const y = line(z), b = F.ysh(z) - 0.1, e = sat((abs(x) - S.top + 0.08) / (F.hw - S.top + 0.1)); return lerp(y, b, e ** 1.5); };
  const HP = [[[1, -0.5], [0.86, 0.9], [0.62, 1.05], [0.3, 1.1], [0, 1.1]], [[0.99, -0.75], [1.02, -0.1], [0.97, 0.55], [0.86, 0.9], [0.72, 1], [0.55, 1.05], [0.35, 1.08], [0.18, 1.1], [0, 1.1]], [[0.985, -0.9], [1.015, -0.6], [1.025, -0.2], [1.005, 0.25], [0.96, 0.6], [0.9, 0.8], [0.82, 0.92], [0.74, 0.98], [0.66, 1.02], [0.57, 1.05], [0.48, 1.07], [0.39, 1.08], [0.29, 1.09], [0.19, 1.1], [0.09, 1.1], [0, 1.1]]][q];
  pillow(B, (u) => O(u * 10, grow(F.base, 0.0, -0.05, -0.02)), hull, 0.24, [12, 26, 60][q], HP, 2, 0.012);
  const G = [[[1.4, 0.03], [1.0, 0.36]], [[1.46, 0.03], [1.18, 0.1], [1.0, 0.36], [0.94, 0.4]], [[1.5, 0.03], [1.3, 0.05], [1.2, 0.11], [1.09, 0.24], [1.0, 0.37], [0.94, 0.4]]][q];   // congère au pied
  B.grid((u, r) => { const i = min(G.length - 1.001, max(0, r)), j = i | 0, f = i - j, s = lerp(G[j][0], G[j + 1][0], f), d = (s - 1) * F.hw, w = 1 + 0.35 * wob(u * 2 * PI, 6), [x, z] = O(u * 10, grow(F.base, d * w)); return [x, lerp(G[j][1], G[j + 1][1], f) * (1 + 0.3 * wob(u * 2 * PI, 9)), z]; }, steps(0, 1, [12, 26, 60][q]), G.map((_, i) => i), M.snow, (p) => [p[0], 0.6, p[2]], 0, undefined, G.map((_, i) => (i ? 1 : 0)));   // le bord se fond dans la neige du parking
}

/* ---- roues ---- */
function wheel(B, S, x, z, q) {
  const R = S.R, sg = Math.sign(x), out = (p) => [sg * 0.6, (p[1] - R), (p[2] - z)], y0 = R - 0.012;
  if (!q) { B.grid((a, r) => [x + sg * 0.09, y0 + R * r * cos(a), z + R * r * sin(a)], steps(0, 2 * PI, 8), [0.01, 0.62, 1], (i, j) => (j ? M.tyre : M.rim), () => [sg, 0, 0]); return; }
  const n = q > 1 ? 30 : 15, r0 = R * 0.68, prof = q > 1 ? [[-0.1, R - 0.035], [-0.085, R - 0.008], [-0.05, R], [0.05, R], [0.085, R - 0.008], [0.1, R - 0.035], [0.102, r0 + 0.02], [0.096, r0], [0.082, r0 - 0.012], [0.06, r0 - 0.03], [0.074, r0 * 0.36], [0.082, r0 * 0.24], [0.084, 0.002]] : [[-0.1, R - 0.02], [-0.06, R], [0.06, R], [0.1, R - 0.025], [0.1, r0], [0.07, r0 - 0.03], [0.08, r0 * 0.3], [0.08, 0.002]], T = q > 1 ? 7 : 4, D = q > 1 ? 9 : 5;
  const f = (a, k) => { const i = min(prof.length - 1.001, max(0, k)), j = i | 0, t = i - j, X = lerp(prof[j][0], prof[j + 1][0], t), r = lerp(prof[j][1], prof[j + 1][1], t); return [x + sg * X, y0 + r * cos(a), z + r * sin(a)]; };
  B.grid(f, steps(0, 2 * PI, n), prof.map((_, i) => i), (i, j) => (j < T ? M.tyre : j === D && i % (n / 5) >= (q > 1 ? 3 : 2) ? M.under : M.rim), out);
  if (q > 1) B.grid((a, k) => [x + sg * 0.092, y0 + (R - 0.03 - k) * cos(a), z + (R - 0.03 - k) * sin(a)], steps(0, 2 * PI, 24), [0, 0.012], M.plastic, () => [sg, 0, 0]);   // filet du flanc
}

/** ombre de contact : dégradé posé au ras du sol */
function contact(B, S, q) {
  const n = q > 1 ? 10 : q ? 6 : 4, w = S.W / 2 + 0.3, l = S.L / 2 + 0.3, K = []; const m = [0.03, 0.045, 0.08, 0, 1, 0, 0.5];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n * 2 - 1, v = j / n * 2 - 1, X = Math.sign(u) * abs(u) ** 0.7, Z = Math.sign(v) * abs(v) ** 0.6, d = max((abs(X) * w - S.W / 2 + 0.16) / 0.46, (abs(Z) * l - S.L / 2 + 0.2) / 0.5); K.push(B.vert([X * w, 0.035, Z * l], [0, 1, 0], m, 0.62 * (1 - smooth(0, 1, d)))); }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = K[i * (n + 1) + j], b = K[(i + 1) * (n + 1) + j], c = K[(i + 1) * (n + 1) + j + 1], d = K[i * (n + 1) + j + 1]; B.i.push(a, c, b, a, d, c); }
}

const side = (p) => [p[0], 0.15, p[2] * 0.6], up = () => [0, 1, 0];
/** une voiture : gabarit, état de neige, détail (2 : à portée de main, 1 : à quelques dizaines de mètres, 0 : silhouette) */
export const carGeometry = (S, st, q) => finish(carSteps(S, st, q));
/** la même, par petits pas : en jeu, la construction s'étale sur plusieurs images */
export function* carSteps(S, st, q) {
  const F = shapes(S), k = S.id + q; let A = BODIES.get(k); if (!A) { A = carBody(S, F, q); yield* A.play(); BODIES.set(k, A); }   // la même voiture, neige à part : construite une fois
  const B = new Buf(true); for (const f of ['p', 'n', 'c', 'm', 'i']) B[f] = A[f].slice(); yield;
  if (q > 1 && st < 2) for (const [a, b] of [[0.1, -1.0], [0.95, -0.15]]) B.grid((u, v) => F.cab(lerp(a, b, u), 0.07 + 0.1 * u + v * 0.018), steps(0, 1, 8), [0, 1], M.plastic, side, 0.02);   // essuie-glaces
  snowOn(B, S, F, st, q); yield* B.play();
  return yield* B.geometrySteps();
}
const BODIES = new Map();
export const dropBodies = () => BODIES.clear();
function carBody(S, F, q) {
  const B = new Buf(true), { hw, zf, zr, zw, body, plain, skin, cab } = F;
  contact(B, S, q);
  // abscisses du contour : resserrées autour des passages de roue
  const s0 = O(2, F.base)[1], s1 = O(3, F.base)[1], tz = (z) => 2 + (s0 - z) / (s0 - s1), half = q ? [0, 0.35, 0.7, 1, ...(q > 1 ? [1.2, 1.4, 1.6, 1.8] : [1.35, 1.7]), 2, 3, ...(q > 1 ? [3.25, 3.5, 3.75] : [3.5]), 4, 4.4, 4.7, 5] : [0, 1, 1.6, 2, 2.5, 3, 3.5, 4, 5];
  if (q) { for (const c of zw) for (const k of q > 1 ? [0, 0.2, 0.4, 0.58, 0.74, 0.87, 0.95, 0.999, 1.004] : [0, 0.45, 0.8, 0.999, 1.004]) for (const s of [-1, 1]) half.push(tz(c + s * k * F.Ra)); if (q > 1) for (const z of steps(zw[0] - 0.6, zw[1] + 0.6, 6)) half.push(tz(z)); }
  const T = uniq(half), T2 = uniq([...T, ...T.map((t) => 10 - t)]), V = q > 1 ? [0, S.clad, S.clad + 0.06, 0.32, 0.46, 0.6, 0.74, 0.84, 0.9, 0.95, 0.985, 1] : q ? [0, S.clad, 0.45, 0.72, 0.9, 1] : [0, 0.5, 1];
  const Sb = q ? body : (t, v) => { const p = body(t, v); if (!v) p[1] = S.gc + 0.06; return p; };
  B.grid(Sb, T2, V, (i, j) => (!j && q ? M.plastic : M.paint), side, 0, q ? skin : undefined);
  if (q) B.grid((t, k) => { const p = body(t, 0); return [p[0] * (1 - 0.3 * k), p[1] + 0.004 * k, p[2] * (1 - 0.06 * k)]; }, T2, [0, 1], M.under, (p) => [-p[0], -1, 0]);   // retour des passages de roue
  B.grid(F.cap, T, q > 1 ? steps(-1, 1, 10) : q ? steps(-1, 1, 4) : [-1, 1], M.paint, up);
  B.box(0, 0.45, (zf + zr) / 2, (hw - 0.24) * 2, 0.5, S.L - 1.0, M.under);
  // habitacle
  const Tc = q > 1 ? uniq([0, 0.5, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.5, 5]) : q ? [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5] : [0, 1, 1.7, 3.3, 4, 5], Tc2 = uniq([...Tc, ...Tc.map((t) => 10 - t)]);
  B.grid(cab, Tc2, q > 1 ? [0, 0.3, 0.6, 0.86, 0.93, 0.975, 1] : q ? [0, 0.5, 0.88, 1] : [0, 0.86, 1], (i, j) => (q || j ? M.paint : M.glass), side);
  B.grid(F.top, Tc, q > 1 ? steps(-1, 1, 6) : q ? steps(-1, 1, 3) : [-1, 1], M.paint, up);
  if (q) {
    const n = q > 1 ? 1 : 0.5, k = (v) => max(1, Math.round(v * n));
    // pare-brise, lunette, vitres latérales : cerne noir puis verre
    B.patch(cab, -1.42, 1.42, 0.05, 0.93, k(12), k(6), M.black, side, 0.004); B.patch(cab, -1.34, 1.34, 0.1, 0.9, k(12), k(6), M.glass, side, 0.009, 0.05);
    const van = S.id === 'minibus', b0 = van ? 0.12 : 0.16; B.patch(cab, 5 - 1.22, 5 + 1.22, b0, 0.9, k(10), k(6), M.black, side, 0.004); B.patch(cab, 5 - 1.1, 5 + 1.1, b0 + 0.05, 0.86, k(10), k(6), M.glass, side, 0.009);
    for (const s of [1, -1]) {
      const t = (v) => (s > 0 ? v : 10 - v), w0 = S.win[0][0], w1 = S.win[S.win.length - 1][1], R = (a, b, ...r) => B.patch(cab, min(t(a), t(b)), max(t(a), t(b)), ...r);
      R(2 + w0 - 0.13, 2 + w1 + 0.03, 0.05, 0.87, k(12), k(5), M.black, side, 0.004, 0.05);
      S.win.forEach(([a, b], i) => R(2 + a - (i ? 0 : 0.09), 2 + b, 0.09, 0.83, k(5), k(5), M.glass, side, 0.009, 0.035));
      const Q = (a, b, ...r) => B.patch(body, min(t(a), t(b)), max(t(a), t(b)), ...r);
      // phares, feux arrière (éteints), répétiteurs
      Q(0.86, 1.9, 0.6, 0.83, k(9), k(4), M.black, side, 0.004, 0.12); Q(0.93, 1.72, 0.645, 0.8, k(7), k(3), q > 1 ? M.lens : M.lamp, side, 0.008, 0.14); if (q > 1) { for (const c of [1.12, 1.4]) Q(c - 0.1, c + 0.1, 0.67, 0.775, 6, 6, M.lamp, side, 0.0115, 0.2); Q(1.77, 1.84, 0.68, 0.77, 2, 2, M.amber, side, 0.008, 0.1); }
      if (van || S.rails) { Q(3.3, 4.08, 0.56, 0.96, k(5), k(6), M.red, side, 0.006, 0.08); if (q > 1) Q(3.4, 3.98, 0.7, 0.8, 4, 2, M.lamp, side, 0.01, 0.1); } else { Q(3.2, 4.42, 0.66, 0.92, k(7), k(4), M.red, side, 0.006, 0.1); if (q > 1) Q(3.95, 4.34, 0.74, 0.82, 3, 2, M.lamp, side, 0.01, 0.1); }
      if (q > 1) {
        for (const d of S.doors) { const zd = lerp(O(2, F.lo)[1], O(3, F.lo)[1], d), a = tz(zd), h = 0.009 / (s0 - s1), w = zw.reduce((m, c) => { const e = abs(zd - c); return e < F.Ra + 0.015 ? F.yc + sqrt(max(0, (F.Ra + 0.015) ** 2 - e * e)) + 0.015 : m; }, S.gc + S.clad * (F.ysh(zd) - S.gc)); B.patch(plain, min(t(a - h), t(a + h)), max(t(a - h), t(a + h)), (w - S.gc) / (F.ysh(zd) - S.gc), 0.985, 1, 10, M.black, side, 0.002, 0); }
        for (const d of S.doors.slice(1)) { const zd = lerp(O(2, F.lo)[1], O(3, F.lo)[1], d) + 0.15, p = body(t(tz(zd)), 0.86); B.box(p[0] + s * 0.012, p[1] - 0.02, p[2], 0.03, 0.028, 0.17, M.paint); }
      }
      // rétroviseur
      const mz = O(2, F.lo)[1] - 0.12, my = F.ysh(mz) + 0.1, mx = s * (hw + 0.09); B.box(s * (hw + 0.0), my - 0.05, mz - 0.01, 0.12, 0.03, 0.06, M.black);
      B.grid((a, b) => { const e = (v) => Math.sign(v) * sqrt(abs(v)), r = sqrt(max(0, cos(b))); return [mx + 0.09 * r * e(sin(a)), my + 0.065 * e(sin(b)), mz + 0.055 * r * e(cos(a)) * (1 - 0.35 * sat(cos(a)))]; }, steps(0, 2 * PI, q > 1 ? 12 : 6), steps(-PI / 2, PI / 2, q > 1 ? 8 : 3), M.paint, (p) => [p[0] - mx, p[1] - my, p[2] - mz]);
      if (q > 1) B.box(mx, my, mz - 0.052, 0.15, 0.1, 0.012, M.glass);
    }
    // entrées d'air, plaques vides, joint de capot et de hayon
    B.patch(body, -0.86, 0.86, 0.1, 0.32, k(8), k(3), M.black, side, 0.004, 0.12); B.patch(body, -0.82, 0.82, 0.62, 0.74, k(8), k(3), M.black, side, 0.004, 0.08); if (q > 1) for (const v of [0.655, 0.695]) B.patch(body, -0.76, 0.76, v, v + 0.012, 8, 1, M.alu, side, 0.007, 0);
    B.patch(body, -0.45, 0.45, 0.39, 0.52, k(4), k(2), M.plate, side, 0.007, 0.02); B.patch(body, 5 - 0.45, 5 + 0.45, 0.5, 0.66, k(4), k(2), M.plate, side, 0.007, 0.02);
    B.patch(body, 5 - 1.5, 5 + 1.5, 0.02, 0.2, k(10), k(2), M.plastic, side, 0.004, 0.05);
    if (q > 1) {
      B.patch(body, 5 - 1.05, 5 + 1.05, 0.42, 0.432, 10, 1, M.black, side, 0.003, 0);
      for (const s of [1, -1]) B.grid((a, b) => { const z = lerp(S.zc + 0.12, zf - 0.32, a), x = s * (hw - 0.17 - 0.05 * a + b * 0.008); return [x, F.deck(x, z) + 0.003, z]; }, steps(0, 1, 8), [0, 1], M.black, up);
    }
    if (S.rails) for (const s of [1, -1]) { const x = s * (S.top - 0.07), za = S.zt - 0.25, zb = S.zq + 0.2; B.grid((a, b) => { const z = lerp(za, zb, a), h = 0.055 * min(1, min(a, 1 - a) * 9); return [x + 0.016 * cos(b), F.roofAt(x, z) + h + 0.014 * sin(b), z]; }, steps(0, 1, q > 1 ? 14 : 4), steps(0, 2 * PI, q > 1 ? 6 : 3), M.alu, (p) => [p[0] - x, 0.2, 0]); }
  }
  for (const z of zw) for (const s of [1, -1]) wheel(B, S, s * (hw - 0.125), z, q);
  return B;
}

/* ---- sur le toit : barres, coffre, skis ---- (y = 0 : dessus du toit) */
export const EXTRAS = ['barres', 'coffre', 'skis'];
export function extraGeometry(kind, q) {
  const B = new Buf();
  for (const z of [0.42, -0.42]) { B.box(0, 0.085, z, 1.12, 0.026, 0.06, M.alu); for (const s of [1, -1]) B.box(s * 0.5, 0.02, z, 0.05, 0.13, 0.09, M.black); }
  if (kind === 'coffre') {
    const n = q > 1 ? 28 : 12, C = (u) => { const [x, z] = ell(0.14, 0, 0.38, 0.95, 4)(u); return [0.14 + (x - 0.14) * (1 - 0.3 * sat(z / 0.95) ** 2), z]; };
    const at = (P) => (u, r) => { const i = min(P.length - 1.001, max(0, r)), j = i | 0, f = i - j, s = lerp(P[j][0], P[j + 1][0], f), [x, z] = C(u); return [0.14 + (x - 0.14) * s, lerp(P[j][1], P[j + 1][1], f) - 0.1 * sat(z / 0.95) ** 2 * (P[j][1] > 0.25 ? 1 : 0), z * s]; }, P = [[0, 0.1], [0.86, 0.1], [0.97, 0.15], [1, 0.22], [0.98, 0.32], [0.9, 0.4], [0.72, 0.44], [0, 0.45]];
    B.grid(at(P), steps(0, 1, n), P.map((_, i) => i), M.box, (p) => [p[0] - 0.14, (p[1] - 0.26) * 3, p[2]]);
    pillow(B, (u) => { const [x, z] = C(u); return [0.14 + (x - 0.14) * 0.84, z * 0.82 - 0.06]; }, () => 0.41, 0.075, n, q > 1 ? SOFT : SOFT1, 3, 0.03);
  }
  if (kind === 'skis') [M.ski1, M.ski2, M.ski3].forEach((m, i) => { for (const d of [0, 0.085]) { const x = -0.3 + i * 0.27 + d; B.grid((a, b) => { const z = lerp(-0.82, 0.86, a), w = 0.036 + 0.012 * (2 * a - 1) ** 2, t = sat((a - 0.9) / 0.1); return [x + w * b * (1 - 0.6 * t * t), 0.115 + 0.09 * t * t, z]; }, steps(0, 1, q > 1 ? 12 : 4), [-1, 0, 1], m, up); B.box(x, 0.108, 0, 0.07, 0.012, 1.5, M.black); if (q > 1) B.box(x, 0.145, -0.08, 0.055, 0.05, 0.24, M.black); } });
  return B.geometry();
}
export const roofY = (S, z = -0.35) => shapes(S).roofAt(0, z);
export const wheelsOf = (S) => { const F = shapes(S); return { front: F.zw[0], rear: F.zw[1], half: F.hw - 0.125 }; };
