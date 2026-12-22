// @ts-nocheck — module S06
/* S06 : fonds communs des intérieurs « au coin du feu » (rooms.ts, interiors.ts). Rien ici ne sert au monde extérieur.
   - Atomes propres aux pièces, en mètres, base posée à y = 0 : profils tournés (assiette, verre, bouteille, bougeoir,
     pied), hotte, rideau à plis, branche de sapin, assise paillée, coussin…
   - Boîtes à arêtes arrondies : le rayon (~1 cm) est calculé en mètres pour chaque boîte, puis tout le mobilier d'une même
     matière est fondu dans un seul maillage (un appel de dessin par matière).
   - Textures procédurales (calculées une fois, à la préparation des pièces), graine fixe : aucun tirage partagé.
   - Flammes : panneaux à texture animée par le nuanceur. */
import * as THREE from 'three';
import { IS_TOUCH } from './core';
import { canvasTex, normalTex, pbr } from './materials';
import { mulberry32 } from './terrain';

const TAU = Math.PI * 2, V2 = (x, y) => new THREE.Vector2(x, y);

/* ---------------- textures ---------------- */
/** bruit répétable, cellules différentes en x et en y (fil du bois) ; valeurs 0..1 */
export function noise(S, cx, cy, seed, oct) {
  const out = new Float32Array(S * S); let amp = 1, tot = 0;
  const xi0 = new Int32Array(S), xi1 = new Int32Array(S), xt = new Float32Array(S);
  for (let o = 0; o < oct; o++) {
    const gx = Math.min(S, cx << o), gy = Math.min(S, cy << o), r = mulberry32(seed + o * 131), lat = new Float32Array(gx * gy);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    for (let x = 0; x < S; x++) { const f = x / S * gx, i = Math.floor(f), t = f - i; xi0[x] = i % gx; xi1[x] = (i + 1) % gx; xt[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < S; y++) {
      const f = y / S * gy, i = Math.floor(f), t = f - i, s = t * t * (3 - 2 * t), a = (i % gy) * gx, b = ((i + 1) % gy) * gx;
      for (let x = 0; x < S; x++) { const p = lat[a + xi0[x]], q = lat[a + xi1[x]], u = lat[b + xi0[x]], v = lat[b + xi1[x]], k = xt[x], m = p + (q - p) * k; out[y * S + x] += (m + (u + (v - u) * k - m) * s) * amp; }
    }
    tot += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
const b8 = (v) => Math.max(0, Math.min(255, v * 255));
/** carte de teinte (facteur) ; rough : carte de rugosité (canal vert) */
export const grey = (S, f) => canvasTex(S, (d) => { for (let i = 0; i < S * S; i++) { const v = f(i); if (typeof v === 'number') d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b8(v); else { d[i * 4] = b8(v[0]); d[i * 4 + 1] = b8(v[1]); d[i * 4 + 2] = b8(v[2]); } d[i * 4 + 3] = 255; } });

const TX = {};
export const MKT = {
  wood() {   // 1 m le long du fil (u), 0,5 m en travers
    const S = 512, w = noise(S, 2, 5, 101, 3), f = noise(S, 3, 90, 102, 3), k = noise(S, 5, 3, 103, 2), h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, ring = Math.sin((y / S * 7 + w[i] * 5) * TAU); h[i] = 0.5 + 0.22 * ring * (0.4 + k[i]) + 0.9 * (f[i] - 0.5); }
    return { map: grey(S, (i) => { const v = 0.6 + 0.42 * h[i]; return [v, v * 0.985 - 0.01, v * 0.95 - 0.02]; }), normalMap: normalTex(h, S, 1.1), roughnessMap: grey(S, (i) => 1.02 - 0.3 * h[i]) };
  },
  plaster() {   // 2 m : enduit taloché à la main, bosses larges et grain fin
    const S = 512, a = noise(S, 5, 5, 111, 3), b = noise(S, 26, 26, 112, 3), h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) h[i] = a[i] * 5.5 + b[i] * 1.0;
    return { map: grey(S, (i) => 0.84 + 0.2 * a[i] + 0.06 * (b[i] - 0.5)), normalMap: normalTex(h, S, 0.62) };
  },
  stone() {   // 0,8 m : pierre taillée, éclats et piqûres
    const S = 512, a = noise(S, 6, 5, 121, 5), b = noise(S, 40, 40, 122, 2), h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) { const r = 1 - Math.abs(a[i] * 2 - 1); h[i] = r * 1.8 + a[i] * 1.4 + b[i] * 0.5; }
    return { map: grey(S, (i) => { const v = 0.52 + 0.55 * a[i] - (b[i] < 0.3 ? 0.12 : 0); return [v, v * 0.97, v * 0.92]; }), normalMap: normalTex(h, S, 1.9) };
  },
  slate() {   // 1,5 m : ardoise clivée, usée et cirée par endroits (rugosité variable : le reflet du feu s'y brise)
    const S = 512, a = noise(S, 4, 4, 131, 5), b = noise(S, 12, 9, 132, 4), h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) { const r = 1 - Math.abs(a[i] * 2 - 1); h[i] = r * r * 1.6 + b[i] * 1.5; }
    return { map: grey(S, (i) => { const v = 0.56 + 0.62 * (a[i] - 0.2) + 0.16 * (b[i] - 0.5); return [v, v * 0.98, v * 0.95]; }), normalMap: normalTex(h, S, 0.8), roughnessMap: grey(S, (i) => 0.42 + 0.75 * Math.max(0, b[i] - 0.2)) };
  },
  straw() {   // assise paillée : quatre triangles de brins parallèles aux bords
    const S = 256, n = noise(S, 8, 8, 141, 3), h = new Float32Array(S * S), c = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = x / S * 2 - 1, py = y / S * 2 - 1, i = y * S + x, side = Math.abs(px) > Math.abs(py), q = side ? Math.abs(px) : Math.abs(py), l = side ? y : x;
      const st = Math.abs(Math.sin((q * 15 + 0.5) * Math.PI + (n[i] - 0.5) * 1.2)), seam = Math.min(1, Math.abs(Math.abs(px) - Math.abs(py)) * 14);
      h[i] = st * 2.2 * (0.5 + 0.5 * seam) + 0.35 * Math.sin(l * 0.9 + q * 40); c[i] = (0.42 + 0.5 * st) * (0.55 + 0.45 * seam) * (0.8 + 0.4 * n[i]);
    }
    return { map: grey(S, (i) => [c[i] * 1.05, c[i], c[i] * 0.78]), normalMap: normalTex(h, S, 1.5) };
  },
  linen() {   // 12 cm : toile
    const S = 128, n = noise(S, 8, 8, 151, 3), h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = 0.5 + 0.28 * Math.sin(x / S * TAU * 16) * Math.sin(y / S * TAU * 16) + 0.5 * (n[y * S + x] - 0.5);
    return { map: grey(S, (i) => 0.82 + 0.2 * h[i]), normalMap: normalTex(h, S, 1.3) };
  },
};
const tx = (k) => TX[k] || (TX[k] = MKT[k]());

/* ---------------- matières ---------------- */
export const textured = (k, o, grain, ns = 1) => { const m = pbr(Object.assign({}, tx(k), o), grain); m.normalScale = V2(ns, ns); return m; };
/** matières ajoutées à celles de rooms.ts ; répétitions de texture par mètre (boîtes) dans UVS */
export const KIT_MK = {
  wood: () => textured('wood', { roughness: 0.62 }, [0.06, 0.25, 2.6], 0.55),
  beam: () => textured('wood', { roughness: 0.92 }, [0.35, 0.3, 1.7], 1.2),
  plaster: () => { const m = textured('plaster', { roughness: 0.94 }, [0.12, 0.15, 2.4], 0.9); m.shadowSide = THREE.FrontSide; return m; },   // faces avant : pas de trait d'ombre au raccord de deux pans
  moellon: () => textured('stone', { roughness: 0.88 }, [0.25, 0.3, 1.6], 1.1),
  slate: () => textured('slate', { roughness: 0.62 }, [0.03, 0.12, 1.1], 0.75),
  straw: () => textured('straw', { roughness: 0.85 }, [0.05, 0.1, 4], 1.3),
  linen: () => { const m = textured('linen', { roughness: 0.95 }, [0.05, 0.1, 3], 0.8); m.side = THREE.DoubleSide; return m; },
  ceramic: () => pbr({ roughness: 0.32 }, [0.0, 0.08, 2]),
  brass: () => pbr({ roughness: 0.3, metalness: 0.9 }, [0.02, 0.2, 4]),
  iron: () => pbr({ roughness: 0.55, metalness: 0.55 }, [0.12, 0.2, 5]),
  soot: () => new THREE.MeshLambertMaterial({ color: '#ffffff' }),   // suie : aucun reflet, les flammes se détachent
  bottle: () => pbr({ roughness: 0.08, metalness: 0.1 }, [0, 0.02, 2]),
  needle: () => { const m = new THREE.MeshStandardMaterial({ roughness: 0.72 }); m.side = THREE.DoubleSide; return m; },
  crystal: () => new THREE.MeshStandardMaterial({ color: '#6f7a70', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.4 }),
  dusk: () => new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),   // bleu de la nuit dans la vitre (interiors.ts règle la teinte)
};
export const UVS = { wood: [1, 2], beam: [0.8, 1.6], plaster: [0.5, 0.5], moellon: [1.25, 1.25], slate: [0.66, 0.66], linen: [8, 8] };
/** rayon des arêtes (m) ; les matières absentes (murs, vitres, écrans) gardent des arêtes vives */
export const BEV = { wood: 0.007, beam: 0.012, moellon: 0.016, slate: 0.007, stone: 0.008, fabric: 0.045, linen: 0.006, metal: 0.005, plastic: 0.006, iron: 0.004, brass: 0.003, ceramic: 0.01, bottle: 0.004, tile: 0.003, straw: 0.02 };
const NOCAST = /^(glass|lit|crystal|dusk)$/;
export const castsShadow = (mat) => !NOCAST.test(mat) && !/^(slate|moellon|brass|metal|straw|steel|print|plan)$/.test(mat);   // sols, mur du fond et menus objets : six dessins de moins chacun à l'entrée

/* ---------------- atomes ---------------- */
export const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map((p) => V2(p[0], p[1])), seg);
export function merge(gs) {
  let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni), T = gs.some((g) => g.attributes.tint) ? new Float32Array(nv * 3).fill(1) : null; let v = 0, k = 0;
  for (const g of gs) {
    if (g.attributes.tint) T.set(g.attributes.tint.array, v * 3);
    const n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2);
    if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.getX(i) + v; else for (let i = 0; i < n; i++) I[k++] = i + v;
    v += n;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (T) o.setAttribute('tint', new THREE.BufferAttribute(T, 3)); o.setIndex(new THREE.BufferAttribute(I, 1));
  return o;
}
/** nappe paramétrée (nu × nv) : f(u, v) → [x, y, z] */
export function sheet(nu, nv, f, uv) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = t.getX(i), v = t.getY(i), q = f(u, v); p.setXYZ(i, q[0], q[1], q[2]); if (uv) { const w = uv(u, v); t.setXY(i, w[0], w[1]); } }
  g.computeVertexNormals(); return g;
}
export const swapUv = (g, ku, kv) => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) { const u = t.getX(i), v = t.getY(i); t.setXY(i, v * ku, u * kv); } return g; };
const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };

/** pierre de parement (1 × 1 × 1, face vue en +z) : bords arrondis irréguliers, face bosselée */
function rock(seed) {
  const r = mulberry32(seed * 911), ph = Array.from({ length: 8 }, () => r() * TAU), ou = r() * 3, ov = r() * 3;
  return sheet(9, 7, (u, v) => {
    const x = u * 2 - 1, y = v * 2 - 1, e = Math.pow(Math.pow(Math.abs(x), 5) + Math.pow(Math.abs(y), 5), 0.2), k = Math.min(1, e), a = Math.atan2(y, x);
    const sh = 1 - 0.018 * (1 + Math.sin(a * 3 + ph[0])) - 0.012 * (1 + Math.sin(a * 5 + ph[1])), q = e > 1 ? 1 / e : 1;
    const z = 0.5 - 0.95 * Math.pow(Math.max(0, k), 7) + 0.1 * Math.sin(x * 2.3 + ph[2]) * Math.cos(y * 2.1 + ph[3]) + 0.06 * Math.sin(x * 5 + ph[4]) * Math.sin(y * 4 + ph[5]);
    return [x * 0.5 * sh * q, y * 0.5 * sh * q, z];
  }, (u, v) => [ou + u * 0.42, ov + v * 0.24]);
}
const AT = {};
export const MKA = {
  // vaisselle et objets de table
  plate: () => lathe([[0, 0.004], [0.062, 0.004], [0.066, 0], [0.075, 0.003], [0.092, 0.012], [0.13, 0.021], [0.132, 0.024], [0.128, 0.026], [0.092, 0.017], [0.08, 0.009], [0.04, 0.008], [0, 0.008]], 28),
  bowl: () => lathe([[0, 0.012], [0.05, 0.016], [0.07, 0.045], [0.076, 0.07], [0.08, 0.07], [0.075, 0.035], [0.045, 0], [0, 0]].reverse(), 20),
  tumbler: () => lathe([[0, 0.012], [0.03, 0.012], [0.036, 0.1], [0.039, 0.1], [0.034, 0], [0, 0]].reverse(), 16),
  wine: () => lathe([[0, 0.092], [0.02, 0.096], [0.036, 0.125], [0.037, 0.15], [0.03, 0.195], [0.032, 0.195], [0.039, 0.15], [0.037, 0.12], [0.02, 0.09], [0.0045, 0.08], [0.004, 0.012], [0.012, 0.006], [0.034, 0.002], [0.034, 0], [0, 0]].reverse(), 16),
  bottle: () => lathe([[0, 0], [0.036, 0], [0.039, 0.006], [0.039, 0.19], [0.034, 0.215], [0.018, 0.25], [0.0145, 0.27], [0.0145, 0.3], [0.017, 0.302], [0.017, 0.312], [0.0145, 0.314], [0, 0.314]], 18),
  champ: () => lathe([[0, 0], [0.042, 0], [0.045, 0.008], [0.045, 0.15], [0.041, 0.185], [0.024, 0.235], [0.0165, 0.262], [0.015, 0.3], [0.018, 0.305], [0.017, 0.33], [0, 0.332]], 18),
  label: () => { const g = new THREE.CylinderGeometry(0.0405, 0.0405, 0.085, 18, 1, true); g.translate(0, 0.1, 0); return g; },
  label2: () => { const g = new THREE.CylinderGeometry(0.0464, 0.0464, 0.075, 18, 1, true); g.translate(0, 0.085, 0); return g; },
  foil: () => lathe([[0.016, 0.24], [0.0168, 0.265], [0.0155, 0.3], [0.0185, 0.304], [0.018, 0.334], [0, 0.335]], 14),
  stick: () => lathe([[0, 0], [0.05, 0], [0.052, 0.004], [0.044, 0.01], [0.018, 0.016], [0.009, 0.028], [0.012, 0.036], [0.007, 0.045], [0.0065, 0.09], [0.012, 0.1], [0.008, 0.108], [0.017, 0.118], [0.0175, 0.124], [0.012, 0.126], [0.012, 0.142], [0.014, 0.144], [0, 0.144]], 20),
  candle: () => lathe([[0.0105, 0], [0.0105, 0.95], [0.0085, 1], [0.003, 0.985], [0, 0.985]], 10),
  flamelet: () => lathe([[0, 0], [0.0045, 0.006], [0.0062, 0.014], [0.0045, 0.028], [0.0015, 0.042], [0, 0.048]], 8),
  crown: () => {   // couronne de papier : bande dentelée, sans épaisseur
    const n = 9, P = [], N = [], U = []; const at = (a, y, r) => [Math.sin(a) * r, y, Math.cos(a) * r];
    for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, am = (a0 + a1) / 2, r = 0.075; const A = at(a0, 0, r), B = at(a1, 0, r), c = at(a0, 0.042, r + 0.004), d = at(a1, 0.042, r + 0.004), t = at(am, 0.092, r + 0.008);
      for (const [q, w, e] of [[A, B, d], [A, d, c], [c, d, t]]) for (const v of [q, w, e]) { P.push(...v); const l = Math.hypot(v[0], v[2]); N.push(v[0] / l, 0.15, v[2] / l); U.push(0, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
  },
  vase: () => lathe([[0, 0], [0.05, 0], [0.075, 0.05], [0.08, 0.1], [0.055, 0.17], [0.035, 0.2], [0.045, 0.23], [0.038, 0.23], [0.028, 0.2], [0, 0.19]], 18),
  mug: () => merge([lathe([[0, 0.01], [0.034, 0.012], [0.036, 0.09], [0.04, 0.09], [0.04, 0], [0, 0]].reverse(), 16), new THREE.TorusGeometry(0.026, 0.006, 5, 12, Math.PI).rotateZ(-Math.PI / 2).translate(0.038, 0.046, 0)]),
  loaf: () => { const g = new THREE.SphereGeometry(0.5, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setY(i, Math.max(-0.28, y) * (1 + 0.1 * Math.cos(x * 22))); } g.computeVertexNormals(); return g; },
  // menuiserie
  post: () => swapUv(new THREE.CylinderGeometry(0.42, 0.5, 1, 10, 1).translate(0, 0.5, 0), 1, 0.3),
  rung: () => swapUv(lathe([[0, -0.5], [0.3, -0.5], [0.5, -0.12], [0.5, 0.12], [0.3, 0.5], [0, 0.5]], 8), 0.5, 0.2),
  finial: () => lathe([[0.42, 0], [0.5, 0.15], [0.3, 0.35], [0.5, 0.65], [0.42, 0.9], [0, 1]], 10),
  leg: () => swapUv(lathe([[0.36, 0], [0.42, 0.04], [0.34, 0.1], [0.5, 0.34], [0.4, 0.55], [0.3, 0.62], [0.48, 0.66], [0.48, 0.7], [0.36, 0.74], [0.5, 0.78], [0.5, 1], [0, 1]], 14), 1, 0.3),
  slat: () => {   // barreau de dossier : planchette cintrée, bord supérieur bombé (largeur 1, hauteur 1, flèche vers −z)
    const f = (z) => (u, v) => { const x = u - 0.5, c = 1 - 4 * x * x; return [x, (v - 0.5) * (0.72 + 0.28 * c) + 0.1 * c, z - c * 0.9]; }, uv = (u, v) => [u * 0.4, v * 0.12];
    const a = sheet(8, 1, f(0.35), uv), b = sheet(8, 1, f(-0.35), uv); { const i = b.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } b.computeVertexNormals(); }
    const e = (v0) => sheet(8, 1, (u, v) => { const p = f(v0 ? 0.35 - v * 0.7 : -0.35 + v * 0.7)(u, v0); return p; }, uv); return merge([a, b, e(1), e(0)]);
  },
  seat: () => sheet(10, 10, (u, v) => { const x = u - 0.5, z = 0.5 - v, e = Math.max(Math.abs(x), Math.abs(z)) * 2, k = Math.pow(e, 6); return [x, 0.5 - k * 0.75 - 0.3 * (1 - e) * (1 - e), z]; }),
  hood: () => {   // hotte : tronc de pyramide adossé (base 1 × 1, sommet 0,66 × 0,55)
    const a = 0.5, b = 0.33, c = 0.55, q = [[[-a, 0, 1], [a, 0, 1], [b, 1, c], [-b, 1, c]], [[a, 0, 1], [a, 0, 0], [b, 1, 0], [b, 1, c]], [[-a, 0, 0], [-a, 0, 1], [-b, 1, c], [-b, 1, 0]], [[-a, 0, 0], [a, 0, 0], [a, 0, 1], [-a, 0, 1]]];
    return merge(q.map((f) => sheet(8, 6, (u, v) => [0, 1, 2].map((k) => (f[0][k] * (1 - u) + f[1][k] * u) * (1 - v) + (f[3][k] * (1 - u) + f[2][k] * u) * v), (u, v) => [u * 1.1, v * 0.6])));
  },
  shade: () => lathe([[0.03, 0.2], [0.04, 0.2], [0.05, 0.165], [0.2, 0.01], [0.205, 0], [0.2, 0.002], [0.047, 0.155], [0, 0.16]].reverse(), 28),
  drape: () => sheet(56, 6, (u, v) => { const w = 0.35 + 0.65 * Math.pow(1 - v, 0.6), a = u * TAU * 4.5; return [(u - 0.5) + 0.012 * Math.sin(a * 2), v, (0.5 * Math.sin(a + 0.35 * Math.sin(a)) + 0.16 * Math.sin(a * 0.41 + 1.3)) * w]; }, (u, v) => [u * 5, v * 12]),
  // feuillage et fêtes
  sprig: () => {   // rameau de sapin couché le long de +y (longueur 1), en éventail dans le plan xy
    const P = [], N = [], U = [], r = mulberry32(4242);
    const needle = (x, y, z, ax, ay, az, l) => { const w = 0.012, L = Math.hypot(ax, ay, az), dx = ax / L * l, dy = ay / L * l, dz = az / L * l; P.push(x - w * ay / L, y + w * ax / L, z, x + w * ay / L, y - w * ax / L, z, x + dx, y + dy, z + dz); const nx = (r() - 0.5) * 0.9, ny = 0.2, l2 = Math.hypot(nx, ny, 1); for (let k = 0; k < 3; k++) { N.push(nx / l2, ny / l2, 1 / l2); U.push(0, 0); } };
    const twig = (x0, y0, a, L, n) => { const dx = Math.sin(a), dy = Math.cos(a); for (let i = 0; i < n; i++) { const t = (i + 0.4) / n, x = x0 + dx * L * t, y = y0 + dy * L * t, z = -0.1 * t * t; for (const s of [-1, 1]) { const b = a + s * (0.75 + r() * 0.35), k = (1 - t * 0.45) * 0.13; needle(x, y, z, Math.sin(b), Math.cos(b), (r() - 0.35) * 0.9, k); } } };
    twig(0, 0, 0, 1, 23); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) twig(0, 0.14 + i * 0.19, s * 0.85, 0.42 - i * 0.075, 11 - i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
  },
  bulb: () => new THREE.IcosahedronGeometry(0.5, IS_TOUCH ? 0 : 1),
  globe: () => new THREE.SphereGeometry(0.5, 14, 10),
  star: () => { const P = [], n = 5; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, b = (i + 1) / (n * 2) * TAU, r = i % 2 ? 0.2 : 0.5, q = i % 2 ? 0.5 : 0.2; for (const s of [1, -1]) { const A = [Math.sin(a) * r, Math.cos(a) * r, 0], B = [Math.sin(b) * q, Math.cos(b) * q, 0], c = [0, 0, 0.13 * s]; P.push(...c, ...(s > 0 ? B : A), ...(s > 0 ? A : B)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; },
  bow: () => merge([-1, 1].flatMap((s) => [new THREE.TorusGeometry(0.3, 0.085, 5, 14).scale(1, 0.62, 1.6).rotateZ(s * 0.35).translate(s * 0.3, 0.16, 0), new THREE.BoxGeometry(0.34, 0.05, 0.16).rotateZ(-s * 0.5).translate(s * 0.22, -0.06, 0.12)])),
  rock0: () => rock(1), rock1: () => rock(2), rock2: () => rock(3), rock3: () => rock(4),   // moellons : pierres brutes de face, arrondies
  // confort
  pillow: () => { const g = new THREE.SphereGeometry(0.5, 18, 12), p = g.attributes.position; const q = (x, e) => Math.sign(x) * Math.pow(Math.abs(x) * 2, e) / 2; for (let i = 0; i < p.count; i++) p.setXYZ(i, q(p.getX(i), 0.42), q(p.getY(i), 0.6), q(p.getZ(i), 0.42)); g.computeVertexNormals(); return g; },
  fleece: () => {   // peau de mouton : contour à quatre lobes, laine en petites boules
    const r = mulberry32(77), ph = Array.from({ length: 6 }, () => r() * TAU);
    return sheet(30, 22, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1, m = Math.max(Math.abs(x), Math.abs(y)), l = Math.hypot(x, y) || 1, a = Math.atan2(y, x), k = m / l * (0.86 + 0.14 * Math.cos(a * 4 + Math.PI) + 0.05 * Math.sin(a * 9 + ph[0])), e = Math.pow(m, 5); return [x * 0.5 * k, (0.5 - 0.5 * e) + (1 - e) * (0.2 * Math.sin(x * 11 + ph[1]) * Math.sin(y * 12 + ph[2]) + 0.14 * Math.sin(x * 23 + ph[3]) * Math.sin(y * 21 + ph[4])), -y * 0.5 * k]; }, (u, v) => [u * 3, v * 3]);
  },
  log: () => { const g = new THREE.CylinderGeometry(0.5, 0.46, 1, 11, 5), p = g.attributes.position, r = mulberry32(9); for (let i = 0; i < p.count; i++) { const k = 0.9 + 0.2 * r(); if (Math.abs(p.getY(i)) < 0.49) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } return swapUv(flat(g), 1, 1); },
  coal: () => flat(new THREE.IcosahedronGeometry(0.5, 0)),
  round: () => lathe([[0, -0.5], [0.485, -0.5], [0.5, -0.3], [0.5, 0.3], [0.485, 0.5], [0, 0.5]], 36),
  rod: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateZ(Math.PI / 2),
};
export const isKit = (k) => !!MKA[k];
export function kitGeo(k) { return AT[k] || (AT[k] = MKA[k]()); }

/* ---------------- fusion : un maillage par matière ---------------- */
const FACE = [];   // boîte à arêtes adoucies : 24 sommets (normales de face : le biseau se lit comme un arrondi), 44 triangles
{
  const corner = (sx, sy, sz) => (sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0), vid = (c, ax) => c * 3 + ax;
  const tri = (a, b, c, n) => { const p = (v) => { const k = (v / 3) | 0, ax = v % 3, s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]; return s.map((q, i) => q * (i === ax ? 1 : 0.9)); }, A = p(a), B = p(b), D = p(c), e = B.map((v, i) => v - A[i]), f = D.map((v, i) => v - A[i]); const x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0]; if (x * n[0] + y * n[1] + z * n[2] >= 0) FACE.push(a, b, c); else FACE.push(a, c, b); };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const o = [(ax + 1) % 3, (ax + 2) % 3], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const c = [0, 0, 0]; c[ax] = s; c[o[0]] = a; c[o[1]] = b; return vid(corner(c[0], c[1], c[2]), ax); }), n = [0, 0, 0]; n[ax] = s; tri(q[0], q[1], q[2], n); tri(q[0], q[2], q[3], n); }
  for (let ax = 0; ax < 3; ax++) { const a = (ax + 1) % 3, b = (ax + 2) % 3; for (const sa of [-1, 1]) for (const sb of [-1, 1]) { const c0 = [0, 0, 0], c1 = [0, 0, 0]; c0[ax] = -1; c1[ax] = 1; c0[a] = c1[a] = sa; c0[b] = c1[b] = sb; const k0 = corner(c0[0], c0[1], c0[2]), k1 = corner(c1[0], c1[1], c1[2]), n = [0, 0, 0]; n[a] = sa; n[b] = sb; tri(vid(k0, a), vid(k1, a), vid(k1, b), n); tri(vid(k0, a), vid(k1, b), vid(k0, b), n); } }
  for (let k = 0; k < 8; k++) tri(k * 3, k * 3 + 1, k * 3 + 2, [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]);
}
const FACE0 = FACE.slice(0, 36);   // sans biseau : les six faces seulement

/** items : [géométrie | null (boîte), matrice, couleur] ; renvoie la géométrie fondue (position, normale, couleur, uv) */
export function bake(items, mat) {
  let nv = 0, ni = 0; const B = BEV[mat] || 0, us = UVS[mat] || [1, 1], wall = mat === 'plaster';   // enduit : texture posée en repère de pièce, sans raccord entre deux pans du même mur
  for (const it of items) { if (it[0]) { nv += it[0].attributes.position.count; ni += it[0].index ? it[0].index.count : it[0].attributes.position.count; } else { const e = it[1].elements, s = [0, 1, 2].map((k) => Math.hypot(e[k * 4], e[k * 4 + 1], e[k * 4 + 2])), m = Math.min(s[0], s[1], s[2]); it.s = s; it.b = m < 0.012 ? 0 : Math.min(B, m * 0.32); nv += 24; ni += it.b ? FACE.length : 36; } }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, j = 0, q = 0;
  for (const it of items) {
    const e = it[1].elements, c = it[2]; let n, tn = null; q++;
    if (!it[0]) {
      const [sx, sy, sz] = it.s, b = it.b, hs = [sx / 2, sy / 2, sz / 2], ax = [e[0] / sx, e[1] / sx, e[2] / sx], ay = [e[4] / sy, e[5] / sy, e[6] / sy], az = [e[8] / sz, e[9] / sz, e[10] / sz]; n = 24;
      const lg = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2, r0 = (q * 0.7548776662) % 1, r1 = (q * 0.5698402910) % 1;   // décalage de texture propre à chaque pièce
      for (let i = 0; i < 24; i++) {
        const k = (i / 3) | 0, a = i % 3, sg = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1], l = [0, 1, 2].map((d) => sg[d] * (d === a ? hs[d] : hs[d] - b)), w = v + i;
        for (let d = 0; d < 3; d++) { P[w * 3 + d] = e[12 + d] + ax[d] * l[0] + ay[d] * l[1] + az[d] * l[2]; N[w * 3 + d] = (a === 0 ? ax : a === 1 ? ay : az)[d] * sg[a]; }
        const ua = wall ? (a === 0 ? 2 : 0) : a === lg ? (lg + 1) % 3 : lg, va = wall ? (a === 1 ? 2 : 1) : 3 - a - ua; if (wall) { U[w * 2] = P[w * 3 + ua] * us[0]; U[w * 2 + 1] = P[w * 3 + va] * us[1]; } else { U[w * 2] = l[ua] * us[0] + r0; U[w * 2 + 1] = l[va] * us[1] + r1; }
      }
      const F = b ? FACE : FACE0; for (let i = 0; i < F.length; i++) I[j++] = F[i] + v;
    } else {
      const g = it[0], p = g.attributes.position.array, nn = g.attributes.normal.array, t = g.attributes.uv && g.attributes.uv.array; n = g.attributes.position.count; if (g.attributes.tint) tn = g.attributes.tint.array;   // S09 : teintes propres à l'atome (croûte et grigne d'un pain, bleu et chant d'un ski)
      const s0 = 1 / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), s1 = 1 / (e[4] * e[4] + e[5] * e[5] + e[6] * e[6]), s2 = 1 / (e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
      for (let i = 0; i < n; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = nn[i * 3] * s0, b = nn[i * 3 + 1] * s1, d = nn[i * 3 + 2] * s2, w = (v + i) * 3;
        P[w] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[w + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[w + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const A = e[0] * a + e[4] * b + e[8] * d, C = e[1] * a + e[5] * b + e[9] * d, D = e[2] * a + e[6] * b + e[10] * d, l = 1 / (Math.sqrt(A * A + C * C + D * D) || 1); N[w] = A * l; N[w + 1] = C * l; N[w + 2] = D * l;
        if (t) { U[(v + i) * 2] = t[i * 2]; U[(v + i) * 2 + 1] = t[i * 2 + 1]; }
      }
      if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) I[j++] = ix[i] + v; } else for (let i = 0; i < n; i++) I[j++] = i + v;
    }
    if (tn) for (let i = 0; i < n; i++) { const w = (v + i) * 3; K[w] = c.r * tn[i * 3]; K[w + 1] = c.g * tn[i * 3 + 1]; K[w + 2] = c.b * tn[i * 3 + 2]; }
    else for (let i = v; i < v + n; i++) { K[i * 3] = c.r; K[i * 3 + 1] = c.g; K[i * 3 + 2] = c.b; }
    v += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
const WHITE = {};
/** atome instancié : couleurs de sommets blanches (même matière que les maillages fondus) */
export function instGeo(geo, key) {
  if (!WHITE[key]) { const g = geo.clone(), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); WHITE[key] = g; }
  return WHITE[key];
}

/* ---------------- flammes ---------------- */
export const FLAME = { mat: null as any };
export function flameMat() {
  if (FLAME.mat) return FLAME.mat;
  return FLAME.mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float seed; varying vec2 vUv; varying float vS; void main() { vUv = uv; vS = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float uT; uniform float uK; varying vec2 vUv; varying float vS;
      float h( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) + 0.13 ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x * 7.0 ); }
      float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      float fb( vec2 p ) { return n( p ) * 0.55 + n( p * 2.1 + 5.2 ) * 0.3 + n( p * 4.3 + 1.7 ) * 0.15; }
      void main() {
        float y = vUv.y, x = ( vUv.x - 0.5 ) * 2.0, t = uT + vS * 7.0;
        x += ( fb( vec2( x * 1.1 + vS * 13.0, y * 1.7 - t * 1.25 ) ) - 0.5 ) * 1.5 * y;           // la flamme ondule en montant
        float w = fb( vec2( x * 3.4 + vS * 5.0, y * 1.25 - t * 1.9 ) );                          // langues
        float body = ( 1.0 - pow( abs( x ), 1.6 ) * ( 0.9 + 1.6 * y ) ) * ( 1.2 - y ) - w * ( 0.26 + 1.35 * y );
        float f = smoothstep( 0.0, 0.3, body ) * smoothstep( 0.0, 0.05, y );
        float core = smoothstep( 0.12, 0.62, body );
        vec3 c = mix( vec3( 0.7, 0.08, 0.006 ), vec3( 2.0, 0.52, 0.05 ), smoothstep( 0.1, 0.75, f ) ); c = mix( c, vec3( 3.8, 1.9, 0.5 ), core * core );
        gl_FragColor = vec4( c * f * uK, 1.0 );
      }`,
  });
}
/** panneaux de flammes fondus : [x, y, z, largeur, hauteur, angle, graine] */
export function flameGeo(q) {
  const P = [], U = [], S = [], I = [];
  q.forEach(([x, y, z, w, h, a, s], k) => { const c = Math.cos(a) * w / 2, d = -Math.sin(a) * w / 2; P.push(x - c, y, z - d, x + c, y, z + d, x + c, y + h, z + d, x - c, y + h, z - d); U.push(0, 0, 1, 0, 1, 1, 0, 1); S.push(s, s, s, s); const o = k * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('seed', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); return g;
}
