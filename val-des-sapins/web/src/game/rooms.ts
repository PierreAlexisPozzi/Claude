// @ts-nocheck — module T16
/* T16 : pièces intérieures, construites à l'entrée (jamais au démarrage), dans leur propre repère : x en travers, z en
   profondeur (+z = façade, là où donnent les fenêtres), y vers le haut, sol à 0. Chaque pièce est tirée d'une graine propre
   à la porte (aucun tirage du générateur partagé) : dimensions, palette, côté (miroir) et variantes d'aménagement.
   Les pièces sont faites d'atomes : boîtes à arêtes adoucies, profils tournés, rameaux… (room-kit.ts, S06), cylindres et
   sphères de assembly.ts. Tout ce qui partage une matière est fondu dans un maillage : une trentaine d'appels de dessin. Murs, sols et mobilier posent leurs volumes de collision (rectangles alignés sur les axes).
   Les fenêtres sont de vrais vides : derrière, la vue extérieure (le monde capturé à l'entrée, voir interiors.ts). */
import * as THREE from 'three';
import { atomGeo, MATTER_MAT } from './assembly';
import { detailMat, pbr } from './materials';
import { mulberry32 } from './terrain';
import { KIT_MK, bake, castsShadow, instGeo, isKit, kitGeo } from './room-kit';
import { ESSENCES, FETES, candle, cosyBed, cosySofa, oldSkis, plankDoor, smallTable, stove, teaThings, armchair, beams, bottle, candlestick, curtains, deepWindow, dresser, farmTable, fireplace, flags, garland, gifts, glow, greens, hang, rubble, setting, shade, strawChair, toy, wreath, xtree } from './room-decor';
import { IS_TOUCH, qName } from './core';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X1 = V(1, 0, 0), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1);
const C = (c) => (c && c.isColor ? c.clone() : new THREE.Color(c));
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();

/* matières des intérieurs : des instances propres (les matériaux du monde ne sont pas partagés avec la scène intérieure) */
const IM = {};
const MK = {
  paint: () => pbr({ roughness: 0.93 }, [0.12, 0.2, 3]),
  plank: () => MATTER_MAT.plank(),
  log: () => MATTER_MAT.log(),
  masonry: () => MATTER_MAT.masonry(),
  stone: () => pbr({ roughness: 0.6 }, [0.4, 0.4, 1.2]),
  concrete: () => detailMat('concrete', { color: '#ffffff', roughness: 0.9 }, 1 / 2.4, 0.9, 0.6, false, [0.4, 0.4, 0.9]),
  fabric: () => pbr({ roughness: 0.98 }, [0.3, 0.35, 9]),
  metal: () => pbr({ roughness: 0.32, metalness: 0.8 }, [0.05, 0.12, 3]),
  plastic: () => pbr({ roughness: 0.38 }, [0.02, 0.08, 2]),
  tile: () => pbr({ roughness: 0.22 }, [0.02, 0.15, 2]),
  glass: () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.4 }),
  lit: () => new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  ...KIT_MK,
};
export const imat = (k) => { if (!IM[k]) { IM[k] = MK[k](); IM[k].vertexColors = true; } return IM[k]; };
/** compile les matières avant la première entrée (évite une saccade) */
export function interiorMats() { return Object.keys(MK).map(imat); }
/** atomes très répétés : instanciés, pour ne pas fondre des dizaines de milliers de sommets à l'entrée */
const INST = { sprig: 1, bulb: 1 };
export const interiorInstMats = () => ['needle', 'lit'].map(imat);

/* ---- la pièce ---- */
export class Room {
  constructor(seed, W, D, H) {
    Object.assign(this, { W, D, H, seed });
    this.r = mulberry32(seed); this.parts = new Map(); this.solids = []; this.acts = []; this.lights = []; this.screens = []; this.fires = []; this.spawn = null; this.win = null; this.mx = 1; this.n = 0;
  }
  rr(a, b) { return a + this.r() * (b - a); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  jit(c, k = 0.12) { return C(c).multiplyScalar(1 + (this.r() - 0.5) * k); }
  put(atom, mat, x, y, z, u, v, n, su, sv, sn, col) {
    const k = atom + '|' + mat; let l = this.parts.get(k); if (!l) this.parts.set(k, (l = []));
    _m.makeBasis(u, v, n); _m.scale(_s.set(su, sv, sn)); _m.setPosition(x, y, z); l.push(_m.clone(), C(col)); this.n++;
  }
  box(mat, x, y, z, sx, sy, sz, col, solid = false) { this.put('box', mat, x, y, z, X1, Y1, Z1, sx, sy, sz, col); if (solid) this.solid(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2); }
  solid(x0, x1, z0, z1) { this.solids.push({ x0, x1, z0, z1 }); }
  f(ox, oz, a = 0) { return new Fr(this, ox, oz, a); }
  /** lumière de la pièce (trois au plus : les plus fortes) */
  light(x, y, z, col, I) { this.lights.push({ x, y, z, col: C(col), I }); }
  act(x, z, label, fn, o = {}) { this.acts.push(Object.assign({ x, z, r: 1.2, label, fn }, o)); }
  /** segment droit de a à b (fil, tringle inclinée) */
  seg(mat, a, b, d, col) {
    const v = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(); if (L < 1e-4) return; v.multiplyScalar(1 / L);
    const u = (Math.abs(v.y) < 0.95 ? Y1 : X1).clone().cross(v).normalize(), n = u.clone().cross(v);
    this.put('box', mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, u, v, n, d, L, d, col);
  }
  /** groupe à afficher : un maillage fondu par matière, plus les atomes très répétés (rameaux, ampoules) en instances */
  toGroup() {
    const g = new THREE.Group(), by = new Map();
    for (const [k, l] of this.parts) {
      const [atom, mat] = k.split('|'), n = l.length / 2;
      if (INST[atom]) {
        const m = new THREE.InstancedMesh(instGeo(kitGeo(atom), atom), imat(mat), n); m.userData.shared = true;
        for (let i = 0; i < n; i++) { m.setMatrixAt(i, l[i * 2]); m.setColorAt(i, l[i * 2 + 1]); }
        m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = this.cosy && castsShadow(mat); m.receiveShadow = true; m.frustumCulled = false; g.add(m); continue;
      }
      let q = by.get(mat); if (!q) by.set(mat, (q = []));
      const geo = atom === 'box' ? null : isKit(atom) ? kitGeo(atom) : atomGeo(atom);
      for (let i = 0; i < n; i++) q.push([geo, l[i * 2], l[i * 2 + 1]]);
    }
    for (const [mat, q] of by) {
      const m = new THREE.Mesh(bake(q, mat), imat(mat)); m.castShadow = this.cosy && castsShadow(mat); m.receiveShadow = true; m.frustumCulled = false;
      if (mat === 'glass' || mat === 'dusk') m.renderOrder = 2; else if (mat === 'crystal') m.renderOrder = 1;
      g.add(m);
    }
    for (const s of this.screens) { s.mesh.userData.own = true; g.add(s.mesh); }
    for (const f of this.fires) for (const m of f.meshes) g.add(m);
    return g;
  }
  /** un point libre (rayon r) dans la pièce ? */
  free(x, z, r = 0.28) {
    if (Math.abs(x) > this.W / 2 - r || Math.abs(z) > this.D / 2 - r) return false;
    for (const s of this.solids) if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return false;
    return true;
  }
}

/** repère local d'un meuble : origine (ox, oz), tourné de a autour de y ; l'avant du meuble est +lz */
class Fr {
  constructor(R, ox, oz, a) { this.R = R; this.a = a; this.ox = ox; this.oz = oz; this.c = Math.cos(a); this.s = Math.sin(a); this.u = V(this.c, 0, -this.s); this.n = V(this.s, 0, this.c); }
  p(lx, lz) { return [this.ox + lx * this.c + lz * this.s, this.oz - lx * this.s + lz * this.c]; }
  at(atom, mat, lx, y, lz, sx, sy, sz, col, solid = false) { const [x, z] = this.p(lx, lz); this.R.put(atom, mat, x, y, z, this.u, Y1, this.n, sx, sy, sz, col); if (solid) this.solid(lx, lz, sx, sz); }
  box(mat, lx, y, lz, sx, sy, sz, col, solid = false) { this.at('box', mat, lx, y, lz, sx, sy, sz, col, solid); }
  /** boîte inclinée autour de l'axe u (t > 0 : le haut part vers l'avant) */
  tilt(atom, mat, lx, y, lz, sx, sy, sz, t, col) {
    const [x, z] = this.p(lx, lz), v = Y1.clone().multiplyScalar(Math.cos(t)).addScaledVector(this.n, Math.sin(t)), n = this.n.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y1, -Math.sin(t));
    this.R.put(atom, mat, x, y, z, this.u, v, n, sx, sy, sz, col);
  }
  /** repère fils, posé en (lx, lz) et tourné de a */
  sub(lx, lz, a = 0) { const [x, z] = this.p(lx, lz); return new Fr(this.R, x, z, this.a + a); }
  /** atome du kit à l'échelle s (en mètres) */
  k(atom, mat, lx, y, lz, s, col) { this.at(atom, mat, lx, y, lz, s, s, s, col); }
  /** cylindre couché le long de u */
  rod(mat, lx, y, lz, len, d, col) { const [x, z] = this.p(lx, lz); this.R.put('disc', mat, x, y, z, Y1.clone().negate(), this.u, this.n, d, len, d, col); }
  solid(lx, lz, sx, sz) {
    const [x, z] = this.p(lx, lz), hx = Math.abs(this.c) * sx / 2 + Math.abs(this.s) * sz / 2, hz = Math.abs(this.s) * sx / 2 + Math.abs(this.c) * sz / 2;
    this.R.solid(x - hx, x + hx, z - hz, z + hz);
  }
  light(lx, y, lz, col, I) { const [x, z] = this.p(lx, lz); this.R.light(x, y, z, col, I); }
  act(lx, lz, label, fn, o) { const [x, z] = this.p(lx, lz); this.R.act(x, z, label, fn, o); }
}

/* ---------------- enveloppe : murs percés, sol, plafond, plinthes ---------------- */
const TW = 0.2;   // épaisseur des murs (hors de la pièce : la face intérieure est sur la limite) ; R.T pour les murs de ferme
/** o.ops : ouvertures { side: 'N'|'S'|'E'|'W', u, w, v0, v1, kind: 'win'|'door'|'gdoor'|'gap', col } */
export function shell(R, o) {
  const { W, D, H } = R, ops = o.ops || [], T = R.T || TW;
  for (const side of ['N', 'S', 'E', 'W']) {
    const ns = side === 'N' || side === 'S', len = ns ? W + 2 * T : D, a0 = -len / 2, wm = (o.walls && o.walls[side]) || o.wall;
    const seg = (u0, u1, v0, v1) => {
      if (u1 - u0 < 0.005 || v1 - v0 < 0.005) return;
      const e = wm.mat === 'plaster' ? 0.005 : 0, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, L = u1 - u0 + e, h = v1 - v0 + e;   // enduit : pans qui se recouvrent de 2 mm (pas de jour aux raccords)
      if (side === 'N') R.box(wm.mat, uc, vc, D / 2 + T / 2, L, h, T, wm.col); else if (side === 'S') R.box(wm.mat, uc, vc, -D / 2 - T / 2, L, h, T, wm.col);
      else if (side === 'E') R.box(wm.mat, W / 2 + T / 2, vc, uc, T, h, L, wm.col); else R.box(wm.mat, -W / 2 - T / 2, vc, uc, T, h, L, wm.col);
    };
    const mine = ops.filter((q) => q.side === side).sort((p, q) => p.u - q.u);
    let cur = a0;
    for (const q of mine) { const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2; seg(cur, u0, 0, H); seg(u0, u1, 0, q.v0); seg(u0, u1, q.v1, H); cur = u1; opening(R, side, q, wm); }
    seg(cur, len / 2, 0, H);
    // plinthe
    if (o.skirt) { const sk = (u0, u1) => { if (u1 - u0 < 0.05) return; const uc = (u0 + u1) / 2, L = u1 - u0; if (side === 'N') R.box('wood', uc, 0.045, D / 2 - 0.008, L, 0.09, 0.016, o.skirt); else if (side === 'S') R.box('wood', uc, 0.045, -D / 2 + 0.008, L, 0.09, 0.016, o.skirt); else if (side === 'E') R.box('wood', W / 2 - 0.008, 0.045, uc, 0.016, 0.09, L, o.skirt); else R.box('wood', -W / 2 + 0.008, 0.045, uc, 0.016, 0.09, L, o.skirt); };
      let c2 = ns ? -W / 2 : -D / 2; for (const q of mine) { if (q.v0 < 0.1) { sk(c2, q.u - q.w / 2); c2 = q.u + q.w / 2; } } sk(c2, ns ? W / 2 : D / 2); }
  }
  floor(R, o.floor);
  // plafond
  R.box(o.ceilMat || 'paint', 0, H + 0.05, 0, W + 2 * T, 0.1, D + 2 * T, o.ceil || '#f2f1ee');
}

/** dans le repère du mur : u le long, v vers le haut ; renvoie (x, y, z) d'un point à la profondeur p (p > 0 : vers la pièce) */
function onWall(R, side, u, v, p) {
  const { W, D } = R, T = R.T || TW;
  return side === 'N' ? [u, v, D / 2 + T / 2 - p] : side === 'S' ? [u, v, -D / 2 - T / 2 + p] : side === 'E' ? [W / 2 + T / 2 - p, v, u] : [-W / 2 - T / 2 + p, v, u];
}
function wbox(R, side, mat, u, v, p, su, sv, sp, col) { const [x, y, z] = onWall(R, side, u, v, p), ns = side === 'N' || side === 'S'; R.box(mat, x, y, z, ns ? su : sp, sv, ns ? sp : su, col); }

function opening(R, side, q, wm) {
  const T = R.T || TW;
  const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, h = q.v1 - q.v0, vc = (q.v0 + q.v1) / 2, FR = q.frame || '#e9e9e6';
  if (q.kind === 'gap') return;
  if (q.kind === 'win' || q.kind === 'gdoor') {
    // dormant et ouvrant : profils de 7 cm, vitrage au milieu du mur
    for (const [u, su] of [[u0 + 0.035, 0.07], [u1 - 0.035, 0.07]]) wbox(R, side, 'plastic', u, vc, T / 2, su, h, 0.1, FR);
    for (const [v, sv] of [[q.v0 + 0.035, 0.07], [q.v1 - 0.035, 0.07]]) wbox(R, side, 'plastic', q.u, v, T / 2, q.w, sv, 0.1, FR);
    if (q.w > 1.25) wbox(R, side, 'plastic', q.u, vc, T / 2, 0.06, h, 0.09, FR);   // meneau
    if (h > 1.9 && q.kind === 'win') wbox(R, side, 'plastic', q.u, q.v1 - 0.45, T / 2, q.w, 0.05, 0.09, FR);   // imposte
    wbox(R, side, 'glass', q.u, vc, T / 2, q.w - 0.08, h - 0.08, 0.012, '#dfe8ee'); if (R.cosy) wbox(R, side, 'dusk', q.u, vc, T / 2 - 0.02, q.w - 0.06, h - 0.06, 0.002, '#ffffff');
    if (q.kind === 'gdoor') { wbox(R, side, 'metal', q.u, 1.05, T / 2 + 0.07, q.w * 0.7, 0.04, 0.04, '#c9ccd0'); return; }
    if (q.v0 > 0.3) wbox(R, side, q.sill || 'stone', q.u, q.v0 - 0.02, T / 2 + 0.1, q.w + 0.12, 0.04, 0.26, q.sillCol || '#e4e1da');   // tablette
    if (q.curtain) for (const s of [-1, 1]) wbox(R, side, 'fabric', q.u + s * (q.w / 2 + 0.12), (q.v0 + q.v1) / 2 + 0.1, T + 0.06, 0.34, h + 0.3, 0.05, R.jit(q.curtain, 0.1));
    if (q.curtain) wbox(R, side, 'metal', q.u, q.v1 + 0.18, T + 0.06, q.w + 0.9, 0.025, 0.025, '#8a8a88');
    return;
  }
  // porte pleine, fermée (on sort par là)
  wbox(R, side, 'wood', q.u, vc, T / 2, q.w - 0.04, h - 0.02, 0.05, q.col || '#6b4a2e');
  for (const [u, su] of [[u0 + 0.04, 0.08], [u1 - 0.04, 0.08]]) wbox(R, side, 'wood', u, vc, T + 0.01, su, h, 0.04, FR);
  wbox(R, side, 'wood', q.u, q.v1 - 0.04, T + 0.01, q.w, 0.08, 0.04, FR);
  if (!R.cosy) wbox(R, side, 'metal', u1 - 0.14, 1.02, T / 2 + 0.06, 0.12, 0.025, 0.05, '#c7c9cc');   // poignée
  if (q.glass) wbox(R, side, 'glass', q.u, 1.55, T / 2 + 0.028, 0.3, 0.45, 0.01, '#cfd8de');
}

function floor(R, o) {
  const { W, D } = R, r = R.r;
  if (o.kind !== 'none') R.box('stone', 0, -0.06, 0, W + 0.4, 0.1, D + 0.4, o.base || '#3a3632');
  if (o.kind === 'parquet' || o.kind === 'boards') {
    const along = o.kind === 'parquet' ? 'x' : 'z', bw = o.kind === 'parquet' ? 0.14 : 0.21, A = along === 'x' ? W : D, B = along === 'x' ? D : W;
    for (let b = -B / 2 + bw / 2; b < B / 2; b += bw) {
      let a = -A / 2 - r() * 1.2;
      while (a < A / 2) { const L = 0.9 + r() * 0.9, a0 = Math.max(a, -A / 2), a1 = Math.min(a + L, A / 2); if (a1 - a0 > 0.02) { const c = R.jit(o.col, 0.22); if (along === 'x') R.box('wood', (a0 + a1) / 2, -0.005, b, a1 - a0 - 0.004, 0.02, bw - 0.004, c); else R.box('wood', b, -0.005, (a0 + a1) / 2, bw - 0.004, 0.02, a1 - a0 - 0.004, c); } a += L; }
    }
  } else if (o.kind === 'tiles') {
    const t = o.size || 0.6;
    for (let x = -W / 2; x < W / 2 - 0.01; x += t) for (let z = -D / 2; z < D / 2 - 0.01; z += t) {
      const sx = Math.min(t, W / 2 - x), sz = Math.min(t, D / 2 - z), c = o.col2 && (Math.round((x + W) / t) + Math.round((z + D) / t)) % 2 ? o.col2 : o.col;
      R.box('tile', x + sx / 2, -0.005, z + sz / 2, sx - 0.008, 0.02, sz - 0.008, R.jit(c, 0.06));
    }
  } else if (o.kind !== 'none') R.box(o.kind === 'concrete' ? 'concrete' : o.kind === 'carpet' ? 'fabric' : 'plastic', 0, -0.005, 0, W, 0.02, D, o.col);
}

/* ---------------- mobilier ---------------- */
const dk = (c, k) => C(c).multiplyScalar(k);
function sofa(f, w, col, acc) {
  f.box('fabric', 0, 0.22, 0, w, 0.26, 0.9, col, true);
  const n = w > 1.6 ? 3 : w > 1.1 ? 2 : 1;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.18 + (i + 0.5) * (w - 0.36) / n; f.box('fabric', x, 0.41, 0.06, (w - 0.36) / n - 0.03, 0.13, 0.74, f.R.jit(col, 0.08)); f.box('fabric', x, 0.66, -0.25, (w - 0.36) / n - 0.06, 0.38, 0.16, f.R.jit(col, 0.1)); }
  f.box('fabric', 0, 0.62, -0.38, w, 0.56, 0.16, dk(col, 0.92));
  for (const s of [-1, 1]) f.box('fabric', s * (w / 2 - 0.09), 0.46, 0.02, 0.18, 0.3, 0.86, dk(col, 0.95));
  if (acc) for (const s of [-1, 1]) f.tilt('box', 'fabric', s * (w / 2 - 0.42), 0.66, -0.16, 0.38, 0.36, 0.12, -0.2, acc);   // coussins
}
function bed(f, wB, L, duvet, wood) {
  f.box('wood', 0, 0.18, 0, wB + 0.08, 0.26, L + 0.06, wood, true);
  f.box('fabric', 0, 0.4, 0.01, wB, 0.2, L - 0.04, '#f1efe9');
  f.box('fabric', 0, 0.53, 0.16, wB + 0.07, 0.07, L * 0.74, duvet);
  for (const s of wB > 1.2 ? [-1, 1] : [0]) f.box('fabric', s * wB / 4, 0.57, -L / 2 + 0.26, (wB > 1.2 ? wB / 2 : wB) - 0.12, 0.13, 0.36, '#f6f4ef');
  f.box('wood', 0, 0.62, -L / 2 - 0.02, wB + 0.14, 1.0, 0.06, wood);
}
function table(f, w, d, h, col, solid = true) {
  f.box('wood', 0, h - 0.02, 0, w, 0.04, d, col, solid);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.box('wood', sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06), 0.05, h - 0.04, 0.05, dk(col, 0.8));
}
function chair(f, col, seat) {
  f.box('wood', 0, 0.45, 0, 0.42, 0.04, 0.42, col, true);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.box('wood', sx * 0.18, 0.22, sz * 0.18, 0.03, 0.44, 0.03, dk(col, 0.85));
  f.box('wood', 0, 0.77, -0.195, 0.42, 0.42, 0.03, col);
  if (seat) f.box('fabric', 0, 0.48, 0.01, 0.38, 0.03, 0.38, seat);
}
function stool(f, col, h = 0.75) {
  f.at('round', 'wood', 0, h, 0, 0.36, 0.05, 0.36, col, true);
  f.at('disc', 'metal', 0, h / 2, 0, 0.05, h, 0.05, '#3b3d40');
  f.at('disc', 'metal', 0, 0.28, 0, 0.3, 0.02, 0.3, '#3b3d40'); f.at('round', 'metal', 0, 0.015, 0, 0.36, 0.03, 0.36, '#2b2d30');
}
function kitchen(f, len, cab, top, tile) {
  f.box('wood', 0, 0.45, 0, len, 0.86, 0.6, cab, true);
  for (let x = -len / 2 + 0.6; x < len / 2 - 0.05; x += 0.6) f.box('wood', x, 0.45, 0.302, 0.006, 0.8, 0.004, dk(cab, 0.6));
  for (let x = -len / 2 + 0.3; x < len / 2; x += 0.6) f.box('metal', x + 0.2, 0.74, 0.31, 0.12, 0.015, 0.02, '#b9bcc0');
  f.box('stone', 0, 0.9, 0.01, len + 0.02, 0.04, 0.63, top);
  f.box('metal', -len / 4, 0.915, 0.03, 0.5, 0.012, 0.4, '#c3c7cc'); f.at('disc', 'metal', -len / 4, 1.05, -0.2, 0.025, 0.28, 0.025, '#c3c7cc');
  f.box('plastic', len / 4, 0.92, 0.03, 0.58, 0.008, 0.5, '#121315');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('disc', 'metal', len / 4 + sx * 0.14, 0.926, 0.03 + sz * 0.12, 0.17, 0.004, 0.17, '#3a3b3e');
  f.box('tile', 0, 1.22, -0.29, len, 0.6, 0.012, tile);
  f.box('wood', 0, 1.88, -0.13, len, 0.7, 0.34, cab);
  for (let x = -len / 2 + 0.6; x < len / 2 - 0.05; x += 0.6) f.box('wood', x, 1.88, 0.043, 0.006, 0.66, 0.004, dk(cab, 0.6));
  f.box('iron', len / 4, 1.48, -0.1, 0.6, 0.12, 0.42, '#5a5550');
}
function fridge(f, col = '#e8eaeb') { f.box('plastic', 0, 0.95, 0, 0.6, 1.9, 0.62, col, true); f.box('plastic', 0, 1.25, 0.312, 0.58, 0.006, 0.004, '#b8bcbf'); f.box('metal', 0.24, 1.0, 0.33, 0.02, 0.5, 0.03, '#b9bcc0'); }
function wardrobe(f, w, col) {
  f.box('wood', 0, 1.05, 0, w, 2.1, 0.6, col, true);
  for (let x = -w / 2 + w / Math.round(w / 0.5); x < w / 2 - 0.05; x += w / Math.round(w / 0.5)) f.box('wood', x, 1.05, 0.302, 0.006, 2.0, 0.004, dk(col, 0.6));
  f.box('metal', -0.04, 1.05, 0.32, 0.015, 0.25, 0.02, '#b0b3b6'); f.box('metal', 0.04, 1.05, 0.32, 0.015, 0.25, 0.02, '#b0b3b6');
}
function bookcase(f, w, h, col, R) {
  // S06 : meuble ouvert (les livres étaient noyés dans un bloc plein)
  f.box('wood', 0, h / 2, -0.145, w, h, 0.03, dk(col, 0.7)); for (const s of [-1, 1]) f.box('wood', s * (w / 2 - 0.015), h / 2, 0, 0.03, h, 0.32, dk(col, 0.9)); f.box('wood', 0, h - 0.015, 0.005, w + 0.03, 0.03, 0.34, col); f.solid(0, 0, w, 0.32);
  const n = Math.max(2, Math.round(h / 0.38));
  for (let k = 0; k < n; k++) {
    const y = 0.06 + k * (h - 0.1) / n; f.box('wood', 0, y, 0.02, w - 0.04, 0.025, 0.3, col);
    if (k === n - 1) continue;
    let x = -w / 2 + 0.05; while (x < w / 2 - 0.12) { const bw = 0.025 + R.r() * 0.04, bh = 0.2 + R.r() * 0.1; if (R.r() < 0.85) f.box('plastic', x + bw / 2, y + 0.012 + bh / 2, 0.04, bw, bh, 0.22, R.pick(['#8a2e2a', '#2e4a6e', '#2f5a3a', '#c8a04a', '#e9e3d6', '#3b3b3b', '#6a4a8a', '#c26a32'])); x += bw + 0.004; }
  }
}
function rug(f, w, d, col, col2) { f.box('fabric', 0, 0.006, 0, w, 0.012, d, col); if (col2) f.box('fabric', 0, 0.0125, 0, w - 0.2, 0.002, d - 0.2, col2); }
function plant(f, pot) {
  f.at('disc', 'plastic', 0, 0.18, 0, 0.32, 0.36, 0.32, pot || '#c86a3c', true);
  for (let k = 0; k < 7; k++) { const a = k * 2.4, rr = 0.08 + (k % 3) * 0.06; f.at('ball', 'fabric', Math.cos(a) * rr, 0.5 + (k % 4) * 0.14, Math.sin(a) * rr, 0.26, 0.2, 0.26, ['#2f5a34', '#3a6a3a', '#2a4f30'][k % 3]); }
}
function floorLamp(f, shade) {
  f.at('disc', 'metal', 0, 0.015, 0, 0.3, 0.03, 0.3, '#2b2b2b'); f.at('disc', 'metal', 0, 0.75, 0, 0.03, 1.5, 0.03, '#2b2b2b');
  f.at('disc', 'fabric', 0, 1.52, 0, 0.42, 0.28, 0.42, shade || '#efe4cc'); f.at('ball', 'lit', 0, 1.46, 0, 0.12, 0.12, 0.12, C('#ffd9a0').multiplyScalar(5));
  f.light(0, 1.45, 0, '#ffcf94', 2.2);
}
function pendant(R, x, z, shade, I = 3.5, col = '#ffd6a0') {
  const H = R.H; R.put('disc', 'metal', x, H - 0.3, z, X1, Y1, Z1, 0.012, 0.6, 0.012, '#2a2a2a');
  R.put('disc', 'metal', x, H - 0.66, z, X1, Y1, Z1, 0.4, 0.16, 0.4, shade || '#2e3134');
  R.put('ball', 'lit', x, H - 0.76, z, X1, Y1, Z1, 0.11, 0.11, 0.11, C(col).multiplyScalar(6));
  R.light(x, H - 0.85, z, col, I);
}
function panelLight(R, x, z, w, d, I = 3, col = '#f4f6ff') { R.box('lit', x, R.H - 0.01, z, w, 0.02, d, C(col).multiplyScalar(2.4)); R.box('metal', x, R.H - 0.005, z, w + 0.06, 0.012, d + 0.06, '#d9dbde'); R.light(x, R.H - 0.4, z, col, I); }
function tube(R, x, z, len, alongX, I = 2.6) { R.box('lit', x, R.H - 0.06, z, alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, C('#eef3ff').multiplyScalar(3)); R.box('metal', x, R.H - 0.025, z, alongX ? len + 0.1 : 0.1, 0.03, alongX ? 0.1 : len + 0.1, '#c9cbce'); R.light(x, R.H - 0.3, z, '#eef2ff', I); }
function radiator(f, w, col = '#efefed') { for (let x = -w / 2; x <= w / 2; x += 0.07) f.box('metal', x, 0.42, 0, 0.045, 0.5, 0.08, col); f.box('metal', 0, 0.7, 0, w + 0.05, 0.03, 0.03, col); }
function picture(f, y, w, h, R) {
  f.box('wood', 0, y, 0, w + 0.06, h + 0.06, 0.03, R.pick(['#1e1e1e', '#d8d2c4', '#7a5a3a', '#c9a24a']));
  f.box('plastic', 0, y, 0.016, w, h, 0.004, R.pick(['#f1ede4', '#e7e1d2', '#20262d']));
  for (let k = 0; k < 3; k++) f.box('plastic', (R.r() - 0.5) * w * 0.5, y + (R.r() - 0.5) * h * 0.5, 0.02, w * (0.2 + R.r() * 0.35), h * (0.15 + R.r() * 0.35), 0.003, R.pick(['#c2452d', '#2d5f8a', '#e0b23a', '#3d6b4a', '#1f2a36', '#b9b0a0', '#8a3a5a']));
}
function skisPair(f, x, col, R) {   // une paire posée contre le mur, légèrement inclinée
  for (const s of [-1, 1]) f.tilt('box', 'plastic', x + s * 0.045, 0.82, 0.12, 0.075, 1.64, 0.018, -0.1, col);
  f.tilt('box', 'metal', x, 0.6, 0.155, 0.11, 0.06, 0.05, -0.1, '#2b2d31');
  if (R && R.r() < 0.6) for (const s of [-1, 1]) f.tilt('disc', 'metal', x + 0.16 + s * 0.02, 0.62, 0.09, 0.014, 1.2, 0.014, -0.08, '#2a2c30');
}
function bootsPair(f, x, y, z, col) { for (const s of [-1, 1]) {
  if (f.R.cosy) { const u = x + s * 0.075; f.at('pillow', 'plastic', u, y + 0.045, z + 0.04, 0.115, 0.11, 0.33, dk(col, 0.6)); f.at('pillow', 'plastic', u, y + 0.1, z + 0.07, 0.108, 0.13, 0.22, col); f.tilt('pillow', 'plastic', u, y + 0.22, z - 0.03, 0.118, 0.3, 0.15, 0.14, col); f.box('metal', u, y + 0.15, z + 0.155, 0.07, 0.012, 0.012, '#c9c9c9'); f.box('metal', u, y + 0.25, z + 0.062, 0.08, 0.012, 0.012, '#c9c9c9'); continue; }
  f.box('plastic', x + s * 0.075, y + 0.16, z, 0.11, 0.32, 0.28, col); f.box('plastic', x + s * 0.075, y + 0.04, z + 0.05, 0.11, 0.08, 0.32, dk(col, 0.6)); f.box('metal', x + s * 0.075, y + 0.2, z + 0.141, 0.08, 0.015, 0.008, '#c9c9c9'); } }
function locker(f, x, w, h, col, body = '#9aa1a8') {
  f.box('metal', x, h / 2, 0, w, h, 0.5, body, true);
  f.box('metal', x, h / 2 + 0.02, 0.252, w - 0.03, h - 0.08, 0.006, col);
  for (let k = 0; k < 4; k++) f.box('metal', x, h - 0.22 - k * 0.035, 0.257, w * 0.5, 0.012, 0.004, '#2a2d31');
  f.box('metal', x + w / 2 - 0.07, h / 2, 0.262, 0.02, 0.1, 0.02, '#d0d2d4');
}
function bench(f, L) { f.box('wood', 0, 0.44, 0, L, 0.04, 0.36, '#b98a5a', true); for (const s of [-1, 1]) f.box('metal', s * (L / 2 - 0.1), 0.21, 0, 0.04, 0.42, 0.32, '#3a3c40'); }
function clock(R, f, y, hour) {
  f.at('disc', 'plastic', 0, y, 0.02, 0.32, 0.03, 0.32, '#f5f5f2'); f.at('ring', 'metal', 0, y, 0.02, 0.34, 0.34, 0.3, '#2a2a2a');
  // aiguilles (heure du jeu)
  const hand = (ang, L, w) => { const t = ang; const [x, z] = f.p(Math.sin(t) * L / 2, 0.042); R.put('box', 'plastic', x, y + Math.cos(t) * L / 2, z, f.u.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y1, -Math.sin(t)), f.u.clone().multiplyScalar(Math.sin(t)).addScaledVector(Y1, Math.cos(t)), f.n, w, L, 0.006, '#1a1a1a'); };
  hand(((hour % 12) / 12) * Math.PI * 2, 0.08, 0.012); hand(((hour % 1)) * Math.PI * 2, 0.12, 0.008);
}
function extinguisher(f) { f.at('disc', 'plastic', 0, 0.3, 0.09, 0.15, 0.5, 0.15, '#c8201c'); f.at('disc', 'metal', 0, 0.6, 0.09, 0.06, 0.1, 0.06, '#2b2b2b'); f.box('metal', 0, 0.45, 0.01, 0.06, 0.2, 0.02, '#5a5a5a'); }
function firstAid(f, y) { f.box('plastic', 0, y, 0.06, 0.4, 0.3, 0.12, '#1f8a4a'); f.box('plastic', 0, y, 0.122, 0.16, 0.05, 0.004, '#ffffff'); f.box('plastic', 0, y, 0.122, 0.05, 0.16, 0.004, '#ffffff'); }
function jacket(f, x, y, col) { f.box('metal', x, y + 0.42, 0.03, 0.06, 0.04, 0.06, '#333'); f.box('fabric', x, y, 0.1, 0.5, 0.75, 0.16, col); f.box('fabric', x, y + 0.34, 0.1, 0.3, 0.1, 0.18, dk(col, 0.85)); for (const s of [-1, 1]) f.box('fabric', x + s * 0.27, y - 0.05, 0.1, 0.1, 0.6, 0.14, dk(col, 0.92)); }
function bottles(f, w, y, R) { let x = -w / 2 + 0.06; while (x < w / 2 - 0.05) { const h = 0.24 + R.r() * 0.1, c = R.pick(['#2f5a2a', '#6a3a1a', '#c9a24a', '#8ab0c0', '#3a1f14', '#d9d0b0', '#5a1a2a']); f.at('disc', 'plastic', x, y + h / 2, 0, 0.075, h, 0.075, c); f.at('disc', 'plastic', x, y + h + 0.04, 0, 0.03, 0.08, 0.03, dk(c, 0.7)); x += 0.09 + R.r() * 0.03; } }
function products(f, w, y, d, R, cols) { let x = -w / 2 + 0.04; while (x < w / 2 - 0.06) { const bw = 0.06 + R.r() * 0.12, bh = 0.08 + R.r() * 0.2, c = R.pick(cols); for (let k = 0; k < (d > 0.3 ? 2 : 1); k++) f.box('plastic', x + bw / 2, y + bh / 2, 0.08 - k * 0.15, bw - 0.008, bh, 0.12, R.jit(c, 0.12)); x += bw; } }
function shelfUnit(f, w, h, d, levels, col, R, fill) {
  for (const s of [-1, 1]) f.box('metal', s * (w / 2 - 0.02), h / 2, 0, 0.04, h, d, dk(col, 0.85));
  f.box('metal', 0, h / 2, -d / 2 + 0.01, w, h, 0.02, col); f.solid(0, 0, w, d);
  for (let k = 0; k < levels; k++) { const y = 0.12 + k * (h - 0.2) / (levels - 1 || 1); f.box('metal', 0, y, 0.01, w - 0.06, 0.025, d - 0.02, col); if (k < levels - 1 && fill) fill(f, w - 0.1, y + 0.013, d, R); }
}
function counter(f, len, d, front, top, h = 1.0) { f.box('wood', 0, h / 2, 0, len, h, d, front, true); f.box('stone', 0, h + 0.02, -0.03, len + 0.06, 0.04, d + 0.1, top); f.box('wood', 0, 0.06, 0.02 + d / 2 - 0.03, len - 0.02, 0.12, 0.02, dk(front, 0.6)); }
function displayCase(f, len, R, fill) {
  f.box('wood', 0, 0.42, 0, len, 0.84, 0.75, '#e9e6df', true);
  f.box('glass', 0, 1.06, 0.1, len - 0.04, 0.42, 0.012, '#dfe8ee'); f.tilt('box', 'glass', 0, 1.06, 0.12, len - 0.04, 0.44, 0.012, -0.25, '#dfe8ee');
  f.box('glass', 0, 1.28, -0.1, len - 0.04, 0.012, 0.5, '#dfe8ee');
  f.box('lit', 0, 1.25, -0.12, len - 0.1, 0.01, 0.05, C('#fff4e0').multiplyScalar(2.5));
  if (fill) fill(f, len - 0.12, 0.86, R);
}
function washer(f, x, top) {
  f.box('plastic', x, top ? 1.27 : 0.43, 0, 0.6, 0.85, 0.6, '#eceeef', !top);
  f.at('disc', 'glass', x, top ? 1.27 : 0.4, 0.3, 0.36, 0.02, 0.36, '#1a222a'); f.box('metal', x, top ? 1.27 : 0.4, 0.302, 0.4, 0.4, 0.004, '#c9cdd1');
  f.box('plastic', x, top ? 1.62 : 0.8, 0.29, 0.56, 0.07, 0.03, '#d7dade');
  f.box('lit', x + 0.2, top ? 1.62 : 0.8, 0.306, 0.05, 0.02, 0.004, C('#7dff9a').multiplyScalar(2));
}
function officeChair(f, col) {
  f.at('disc', 'metal', 0, 0.06, 0, 0.6, 0.04, 0.6, '#2a2c30', true); f.at('disc', 'metal', 0, 0.28, 0, 0.05, 0.42, 0.05, '#2a2c30');
  f.box('fabric', 0, 0.5, 0, 0.5, 0.08, 0.48, col); f.tilt('box', 'fabric', 0, 0.85, -0.24, 0.46, 0.6, 0.07, -0.12, col);
}
function monitor(R, f, lx, y, lz, w, h, draw, tilt = 0) {
  f.box('plastic', lx, y, lz, w + 0.04, h + 0.04, 0.035, '#18191c');
  f.box('plastic', lx, y - h / 2 - 0.08, lz - 0.02, 0.05, 0.14, 0.04, '#18191c');
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: C('#ffffff').multiplyScalar(1.25) }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const [x, z] = f.p(lx, lz + 0.019); mesh.position.set(x, y, z); mesh.lookAt(x + f.n.x, y, z + f.n.z); if (tilt) mesh.rotateX(tilt);
  R.screens.push({ mesh, cv, tex, draw, t: 0 });
}

/* ---------------- palettes ---------------- */
const WALLS = ['#ece7de', '#f2efe9', '#e1e5e8', '#eadfcd', '#dde3d6', '#f0e4d2', '#e6e0ea'];
const FABRICS = ['#4a5a6a', '#8a3a2e', '#3f5f4a', '#c9b79c', '#5b4a6a', '#2e3e55', '#a0623c', '#6a6e72', '#2f4f52'];
const ACCENTS = ['#c9503a', '#3c6e8f', '#7a8f4e', '#d29a3e', '#7a4f8a', '#2f6d72', '#d4c3a0'];
const WOODS = ['#c9a477', '#b88a5a', '#d4b48a', '#a87850', '#8a6040'];
const JACKETS = ['#d8342c', '#1f5fbf', '#f2b51d', '#2a2d33', '#2f9e6a', '#8e44ad', '#f07c1f', '#14a3b8', '#e8e8ea'];

/* ---------------- les types d'intérieur ---------------- */
/** d : la porte ; ctx : { hour, night, L, shopK, person, stop } ; renvoie la pièce */
export function buildRoom(d, ctx) {
  const fn = { studio, apt, hall, skiroom, chalet, control, controlG, skishop, food, bar, boutique, office }[d.type] || studio;
  const R = fn(d, ctx);
  R.type = d.type;
  return R;
}

/** porte d'entrée sur le mur sud (couloir) ou nord (façade) : point d'apparition, action « Sortir » */
function entry(R, side, x, ctx, w = 0.95, o = {}) {
  const z = side === 'S' ? -R.D / 2 : R.D / 2, dir = side === 'S' ? 1 : -1;
  R.spawn = { x, z: z + dir * 0.85, yaw: side === 'S' ? 0 : Math.PI };
  R.act(x, z + dir * 0.5, 'Sortir', ctx.exit, { r: 1.25, exit: true });
  R.keep = { x0: x - w / 2 - 0.45, x1: x + w / 2 + 0.45, z0: side === 'S' ? z : z - 1.5, z1: side === 'S' ? z + 1.5 : z };
  return Object.assign({ side, u: x, w, v0: 0, v1: o.h || 2.1, kind: o.kind || 'door', col: o.col, frame: o.frame, glass: o.glass });
}

/* S06 : logements de vacances : mêmes matières et même lumière que le chalet, à leur échelle */
const LIMES = ['#e0c090', '#e6cc9e', '#d8bd92', '#dfc6a2', '#cfc0a0'];   // enduits des logements
const LAINES = ['#8a3a2c', '#6a7a5c', '#9a7a54', '#7a7f8a', '#a0623c', '#5a7484'];   // canapés
const APPOINT = [new THREE.Color(1, 0.52, 0.21), new THREE.Color(1, 0.58, 0.28)];
/** murs, sol de planches, plafond de lambris et solives ; renvoie l'essence, la palette et le dessous des solives */
function cosyShell(R, d, ops, o = {}) {
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), wall = R.pick(LIMES), wood = !!d.wood; R.cosy = true;
  shell(R, { wall: { mat: wood ? 'plank' : 'plaster', col: wood ? R.pick(['#b98a58', '#a87848']) : wall }, walls: o.walls ? o.walls(wall) : wood ? { S: { mat: 'plaster', col: wall } } : { E: { mat: 'plaster', col: wall }, [R.pick(['S', 'W'])]: { mat: 'plank', col: '#a87848' } }, floor: { kind: 'boards', col: R.pick(['#8a6642', '#7a5a3a', '#96724a']) }, skirt: dk(ess.main, 0.9), ops, ceilMat: 'beam', ceil: dk(ess.joist, 1.15) });
  return { ess, fete, wall, yb: beams(R, ess, null, { step: 0.78 }) };
}
/** guirlande lumineuse en festons le long d'un mur, à hauteur y */
function festoon(R, a, b, n, sag = 0.1, per = 11) { let pts = []; for (let i = 0; i < n; i++) { const f = (t) => a.map((v, k) => v + (b[k] - v) * t); pts = pts.concat(hang(f(i / n), f((i + 1) / n), sag, 7)); } garland(R, pts, { per, size: 0.018 }); }

function studio(d, ctx) {
  const R = new Room(d.seed, 5.6 + Math.floor(d.seed % 5) * 0.25, 4.7 + (d.seed % 3) * 0.2, 2.5), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D, H } = R;
  const door = entry(R, 'S', m * (-W / 2 + 0.8), ctx, 0.9, { col: '#4a2e1a', frame: '#4a3220' }), poele = r() < 0.6, cur = R.pick(['#c9b48a', '#8a3a2c', '#6f7f62', '#7d8b95']);
  R.spawn.yaw = m * 0.62;   // on entre tourné vers la pièce, pas vers la cuisine
  const win1 = { side: 'N', u: m * 0.55, w: 1.5, v0: 0, v1: 2.12, kind: 'win', frame: '#7a5a3c' }, win2 = { side: 'N', u: m * (-W / 2 + 1.35), w: 1.0, v0: 0.95, v1: 2.05, kind: 'win', frame: '#7a5a3c', sill: 'wood', sillCol: '#8a5e38' };
  const { ess, fete } = cosyShell(R, d, [door, win1, win2]);
  plankDoor(R.f(door.u, -D / 2, 0), 0.9, 2.1, ess.main);
  for (const q of [win1, win2]) curtains(R.f(q.u, D / 2, Math.PI), q.w, Math.max(0.2, q.v0), q.v1, cur, { long: !q.v0, cw: q.v0 ? 0.22 : 0.3 });
  R.win = { x: win1.u, y: 1.1, z: D / 2, w: 1.5, h: 2.1 };
  // cuisine le long du mur, réfrigérateur au bout
  const kx = m * (-W / 2 + 0.3), kl = 2.1, kz = -D / 2 + 1.35 + kl / 2;
  kitchen(R.f(kx, kz, m * Math.PI / 2), kl, R.pick(['#8a9078', '#6d7f86', '#a87a4a', '#c9b48c']), R.pick(['#8a7a64', '#6f5a44', '#77706a']), R.pick(['#d8ccb0', '#c9b48c', '#b8b09a']));
  fridge(R.f(kx, kz + kl / 2 + 0.33, m * Math.PI / 2), R.pick(['#8f9c8a', '#c9bc9c', '#8a3a2c']));
  // coin repas sous la fenêtre
  const tx = m * (-W / 2 + 1.35), tz = D / 2 - 1.05, tf = R.f(tx, tz); smallTable(tf, 0.82, 0.82, 0.75, ess.table, { cloth: fete.cloth });
  setting(tf.sub(m * 0.24, 0, m * Math.PI / 2), 0.756, { crown: null, napkin: fete.gift[1], wine: '#5a0f1c' }); setting(tf.sub(0, -0.24, Math.PI), 0.756, { crown: null, napkin: fete.gift[1], wine: '#5a0f1c' }); bottle(tf, -m * 0.2, 0.755, 0.2, false);
  strawChair(tf.sub(m * 0.62, 0, -m * Math.PI / 2), ess.chair); strawChair(tf.sub(0, -0.62, 0), ess.chair); tf.solid(m * 0.62, 0, 0.46, 0.5); tf.solid(0, -0.62, 0.5, 0.46);
  shade(R, tx, tz, 1.62, R.pick(['#2f6b57', '#a03a2c', '#c2a878']), 0.9, 0.95); R.light(tx, 1.45, tz, APPOINT[0], 1.9);
  // canapé dos au couloir, face à la vue ; table basse, tapis, lampadaire, livres
  const sx = m * (W / 2 - 1.45), fab = R.pick(LAINES); cosySofa(R.f(sx, -D / 2 + 0.54), 1.95, fab, R.pick(fete.gift), R.pick(['#8a2f24', '#5a6a58', '#b89a62'])); rug(R.f(sx, -D / 2 + 1.6), 2.0, 1.35, R.pick(['#7a3226', '#5d6650', '#9a7f58']), R.pick(['#a5805a', '#8f4434', '#b8a27c']));
  const lf = R.f(sx, -D / 2 + 1.6); smallTable(lf, 0.92, 0.52, 0.42, ess.dresser, { cx: -0.3 }); teaThings(lf, 0.424, r(), R.pick(['#8a3a24', '#4f6a72', '#c9a24a']));
  floorLamp(R.f(sx + m * 1.18, -D / 2 + 0.35), '#e2c890');
  bookcase(R.f(m * (W / 2 - 0.17), 0.05, -m * Math.PI / 2), 1.1, 1.9, ess.dresser, R);
  if (poele) stove(R, R.f(m * (W / 2 - 0.02), D / 2 - 0.62, -m * Math.PI / 2), { side: -m, I: 11, col: R.pick(['#24211f', '#3a2420', '#263430']) });
  else { const tx = m * (W / 2 - 0.62), tz = D / 2 - 0.66; xtree(R, tx, tz, 1.75, 0.52, fete, true); gifts(R, tx, tz, 0.52, m > 0 ? -2.35 : 2.35, fete, 3); }   // sans poêle : un petit sapin
  // entrée : skis et chaussures contre le mur du couloir ; guirlande au-dessus des fenêtres, couronne ou vieux skis
  const ef = R.f(m * (-W / 2 + 1.75), -D / 2 + 0.02); skisPair(ef, -0.15, R.pick(JACKETS), R); skisPair(ef, 0.18, R.pick(JACKETS), R); bootsPair(ef, 0.55, 0, 0.25, R.pick(['#2a2d33', '#e8e8ea', '#d8342c'])); ef.solid(0.2, 0.2, 1.0, 0.5);
  festoon(R, [-W / 2 + 0.1, 2.36, D / 2 - 0.05], [W / 2 - 0.1, 2.36, D / 2 - 0.05], 4);
  if (r() < 0.5) wreath(R, R.f(sx, -D / 2, 0), 1.62, 0.2, fete.ball[0]); else oldSkis(R.f(sx, -D / 2, 0), 1.75);
  R.light(m * 0.3, 1.7, -0.2, APPOINT[1], poele ? 1.0 : 1.8);
  R.name = 'Studio';
  return R;
}

function apt(d, ctx) {
  const R = new Room(d.seed, 7.8 + (d.seed % 4) * 0.25, 6.0 + (d.seed % 3) * 0.2, 2.5), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D, H } = R, px = m * (W / 2 - 3.1);
  const door = entry(R, 'S', m * (-W / 2 + 0.8), ctx, 0.9, { col: '#4a2e1a', frame: '#4a3220' }), poele = r() < 0.7, cur = R.pick(['#c9b48a', '#8a3a2c', '#6f7f62', '#7d8b95']);
  R.spawn.yaw = m * 0.6;
  const ops = [door, { side: 'N', u: m * (-W / 2 + 2.3), w: 1.6, v0: 0, v1: 2.12, kind: 'win', frame: '#7a5a3c' }, { side: 'N', u: m * (-W / 2 + 0.8), w: 0.8, v0: 0.95, v1: 2.05, kind: 'win', frame: '#7a5a3c', sill: 'wood', sillCol: '#8a5e38' }, { side: 'N', u: m * (W / 2 - 1.5), w: 1.2, v0: 0.9, v1: 2.05, kind: 'win', frame: '#7a5a3c', sill: 'wood', sillCol: '#8a5e38' }];
  const { ess, fete, wall } = cosyShell(R, d, ops);
  plankDoor(R.f(door.u, -D / 2, 0), 0.9, 2.1, ess.main);
  ops.slice(1).forEach((q, i) => curtains(R.f(q.u, D / 2, Math.PI), q.w, Math.max(0.2, q.v0), q.v1, cur, { long: !q.v0, cw: [0.3, 0.2, 0.26][i] }));
  R.win = { x: ops[1].u, y: 1.1, z: D / 2, w: 1.6, h: 2.1 };
  // cloison de la chambre, passage côté couloir
  const pm = d.wood ? 'plank' : 'plaster', pc = d.wood ? '#b98a58' : wall, gap0 = -D / 2 + 0.95, gap1 = gap0 + 0.9;
  R.box(pm, px, H / 2, (gap1 + D / 2) / 2, 0.12, H, D / 2 - gap1, pc, true); R.box(pm, px, H / 2, (-D / 2 + gap0) / 2, 0.12, H, gap0 + D / 2, pc, true); R.box(pm, px, 2.25, (gap0 + gap1) / 2, 0.12, 0.5, 0.9, pc);
  for (const z of [gap0 + 0.04, gap1 - 0.04]) R.box('beam', px, 1.0, z, 0.16, 2.0, 0.08, ess.main); R.box('beam', px, 2.03, (gap0 + gap1) / 2, 0.17, 0.12, 1.06, ess.main);
  // séjour : cuisine, table pour quatre, canapé, poêle
  const kl = 2.4, kx = m * (-W / 2 + 0.3), kz = -D / 2 + 1.3 + kl / 2;
  kitchen(R.f(kx, kz, m * Math.PI / 2), kl, R.pick(['#8a9078', '#6d7f86', '#a87a4a', '#c9b48c']), R.pick(['#8a7a64', '#6f5a44', '#77706a']), R.pick(['#d8ccb0', '#c9b48c', '#b8b09a']));
  fridge(R.f(kx, kz + kl / 2 + 0.33, m * Math.PI / 2), R.pick(['#8f9c8a', '#c9bc9c', '#8a3a2c']));
  const tx = m * (-W / 2 + 1.95), tz = D / 2 - 1.35, tf = R.f(tx, tz, Math.PI / 2), th = 0.75; farmTable(tf, 0.86, 1.5, th, ess.table); tf.solid(0, 0, 0.86, 1.5);
  tf.box('linen', 0, th + 0.002, 0, 0.3, 0.004, 1.51, fete.cloth); for (const s of [-1, 1]) tf.box('linen', 0, th - 0.07, s * 0.754, 0.3, 0.15, 0.005, fete.cloth);
  for (const s of [-1, 1]) for (const z of [-0.37, 0.37]) { setting(tf.sub(s * 0.27, z, s * Math.PI / 2), th + 0.001, { crown: r() < 0.6 ? R.pick(fete.crown) : null, napkin: fete.gift[1], wine: r() < 0.5 ? '#5a0f1c' : null }); strawChair(tf.sub(s * 0.63, z, -s * Math.PI / 2 + (r() - 0.5) * 0.15), ess.chair); } tf.solid(0, 0, 1.7, 1.3);
  { for (const z of [-0.3, 0.3]) { const [x, zz] = tf.p(0.02, z); candlestick(R, x, th + 0.004, zz, 0.14 + r() * 0.06); } const [ax, az] = tf.p(0, -0.16), [bx, bz] = tf.p(0, 0.16); greens(R, [ax, th + 0.02, az], [bx, th + 0.02, bz], { per: 30, len: 0.15 }); bottle(tf, 0.05, th + 0.004, -0.55, r() < 0.5); }
  shade(R, tx, tz, 1.62, R.pick(['#2f6b57', '#a03a2c', '#c2a878']), 0.9, 1.05); R.light(tx, 1.45, tz, APPOINT[0], 1.7);
  const fab = R.pick(LAINES); cosySofa(R.f(px - m * 0.6, -0.35, -m * Math.PI / 2), 2.0, fab, R.pick(fete.gift), R.pick(['#8a2f24', '#5a6a58', '#b89a62']));
  rug(R.f(px - m * 1.6, -0.35), 1.6, 2.2, R.pick(['#7a3226', '#5d6650', '#9a7f58']), R.pick(['#a5805a', '#8f4434', '#b8a27c']));
  const lf = R.f(px - m * 1.55, -0.35, Math.PI / 2); smallTable(lf, 0.95, 0.52, 0.42, ess.dresser, { cx: -0.3 }); teaThings(lf, 0.424, r(), R.pick(['#8a3a24', '#4f6a72', '#c9a24a']));
  if (poele) stove(R, R.f(px - m * 0.72, D / 2 - 0.01, Math.PI), { side: m, I: 13, col: R.pick(['#24211f', '#3a2420', '#263430']) }); else plant(R.f(px - m * 0.5, D / 2 - 0.5));
  // chambre : lit double, chevets, armoire
  const bx = m * (W / 2 - 1.06), bz = 0.3; cosyBed(R.f(bx, bz, -m * Math.PI / 2), 1.6, 2.0, R.pick(['#8a3a2e', '#5d6650', '#a5805a', '#4c5f70']), ess.dresser);
  for (const s of [-1, 1]) { const nf = R.f(m * (W / 2 - 0.25), bz + s * 1.05); nf.box('wood', 0, 0.25, 0, 0.42, 0.5, 0.4, ess.dresser, true); nf.at('disc', 'linen', 0, 0.68, 0, 0.22, 0.2, 0.22, '#e2c890'); nf.at('ball', 'lit', 0, 0.6, 0, 0.08, 0.08, 0.08, glow(5, 3, 1.3)); }
  R.light(m * (W / 2 - 0.55), 1.05, bz + 0.95, APPOINT[0], 0.9);
  wardrobe(R.f(m * (W / 2 - 1.5), -D / 2 + 0.32), 1.6, R.pick(['#66745c', ess.dresser, '#8a5e38']));
  if (r() < 0.6) wreath(R, R.f(px - m * 0.06, -0.35, -m * Math.PI / 2), 1.62, 0.21, fete.ball[0]); else oldSkis(R.f(px - m * 0.06, -0.35, -m * Math.PI / 2), 1.72);
  picture(R.f(m * (W / 2 - 0.01), bz, -m * Math.PI / 2), 1.55, 0.6, 0.45, R);
  const ef = R.f(m * (-W / 2 + 1.75), -D / 2 + 0.02); for (let k = 0; k < 3; k++) skisPair(ef, -0.3 + k * 0.32, R.pick(JACKETS), R); ef.solid(0.0, 0.2, 1.1, 0.5);
  festoon(R, [-m * (W / 2 - 0.1), 2.36, D / 2 - 0.05], [px - m * 0.1, 2.36, D / 2 - 0.05], 4);
  R.light(px - m * 2.2, 1.75, -D / 2 + 1.5, APPOINT[1], poele ? 1.0 : 2.0);
  R.name = 'Deux-pièces';
  return R;
}

function hall(d, ctx) {
  const R = new Room(d.seed, 8.4, 6.2, 2.8), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D, H } = R;
  const door = entry(R, 'N', m * 1.2, ctx, 1.6, { kind: 'gdoor', h: 2.3, frame: '#4a4f57' });
  const ops = [door, { side: 'N', u: m * 1.2 - m * 1.55, w: 1.3, v0: 0, v1: 2.3, kind: 'win', frame: '#4a4f57' }, { side: 'N', u: m * 1.2 + m * 1.55, w: 1.3, v0: 0, v1: 2.3, kind: 'win', frame: '#4a4f57' }];
  shell(R, { wall: { mat: d.wood ? 'plank' : 'concrete', col: d.wood ? '#c39a6c' : '#d9d4cb' }, walls: { S: { mat: 'paint', col: R.pick(['#e9e4da', '#d8dde2']) } }, floor: { kind: 'tiles', col: R.pick(['#8a8580', '#b9b2a6', '#5a5c60']), col2: R.pick([null, '#d8d2c6']), size: 0.5 }, ops });
  R.win = { x: m * 1.2, y: 1.15, z: D / 2, w: 4.4, h: 2.3 };
  R.box('fabric', m * 1.2, 0.008, D / 2 - 0.75, 2.2, 0.016, 1.2, '#2a2b2d');   // tapis-brosse
  // boîtes aux lettres
  const mf = R.f(m * -(W / 2 - 0.02) + 0, D / 2 - 1.7, m * Math.PI / 2);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { mf.box('metal', -0.6 + i * 0.32, 1.2 + j * 0.2, 0.12, 0.3, 0.18, 0.24, '#a7adb3'); mf.box('metal', -0.6 + i * 0.32, 1.24 + j * 0.2, 0.243, 0.16, 0.015, 0.004, '#2a2d31'); }
  mf.solid(-0.12, 0.12, 1.3, 0.3);
  // ascenseur et escalier au fond
  const ef = R.f(-m * 1.4, -D / 2 + 0.01);
  ef.box('metal', 0, 1.1, 0.02, 1.3, 2.2, 0.04, '#8d9298'); ef.box('metal', -0.32, 1.05, 0.045, 0.6, 2.05, 0.012, '#b8bdc2'); ef.box('metal', 0.32, 1.05, 0.045, 0.6, 2.05, 0.012, '#b8bdc2');
  ef.box('metal', 0.85, 1.1, 0.03, 0.12, 0.25, 0.03, '#6a6e72'); ef.at('disc', 'lit', 0.85, 1.15, 0.05, 0.04, 0.01, 0.04, C('#ffbf5a').multiplyScalar(3));
  ef.box('lit', 0, 2.3, 0.04, 0.5, 0.08, 0.01, C('#ff9a3a').multiplyScalar(1.6)); ef.solid(0, 0.1, 1.4, 0.2);
  const st = R.f(m * (W / 2 - 1.1), -D / 2 + 2.7, 0);   // escalier qui monte vers le mur du fond (palier hors champ)
  for (let i = 0; i < 9; i++) { st.box('concrete', 0, 0.09 + i * 0.18, -i * 0.28, 1.2, 0.18, 0.3, '#b9b4aa'); if (i) st.box('concrete', 0, (i * 0.18) / 2, -i * 0.28, 1.2, i * 0.18, 0.3, '#a8a39a'); }
  st.box('metal', -m * 0.62, 1.25, -1.12, 0.04, 0.04, 2.6, '#3a3c40'); st.solid(0, -1.12, 1.3, 2.6);
  // casiers à skis le long du mur latéral, bancs, sèche-chaussures
  const lf = R.f(m * (W / 2 - 0.27), 0.9, -m * Math.PI / 2);
  for (let i = 0; i < 6; i++) locker(lf, -1.0 + i * 0.4, 0.38, 1.9, R.pick(['#2f6d9a', '#c9503a', '#3f7a4a', '#d29a3e', '#7a8a9a']));
  bench(R.f(0.2 * m, 0.3), 1.8); bench(R.f(-0.2 * m + m * -1.8, 0.8, Math.PI / 2), 1.4);
  const bf = R.f(-m * (W / 2 - 0.05), -0.6, m * Math.PI / 2); bf.box('metal', 0, 0.9, 0.1, 1.8, 0.04, 0.12, '#55595e');
  for (let k = 0; k < 5; k++) bootsPair(bf, -0.75 + k * 0.38, 0.55, 0.2, R.pick(['#2a2d33', '#e8e8ea', '#d8342c', '#1f5fbf']));
  bf.solid(0, 0.2, 1.8, 0.5);
  // tableau d'affichage, plantes
  const nb = R.f(0, -D / 2 + 0.01); nb.box('wood', 0.3 * m, 1.5, 0.02, 1.2, 0.8, 0.03, '#b88a5a'); for (let k = 0; k < 6; k++) nb.box('plastic', 0.3 * m + (R.r() - 0.5) * 0.9, 1.5 + (R.r() - 0.5) * 0.5, 0.04, 0.2, 0.28, 0.004, R.pick(['#ffffff', '#f2e6a0', '#cfe3f0', '#f3c9c0']));
  plant(R.f(-m * (W / 2 - 0.5), D / 2 - 0.5), '#5a5c60');
  panelLight(R, 0, 0.6, 1.2, 0.6, 3.2); panelLight(R, -m * 1.4, -1.9, 1.0, 0.5, 2.4); panelLight(R, m * 2.2, 1.6, 1.0, 0.5, 2.4);
  R.name = 'Hall d\'entrée';
  return R;
}

function skiroom(d, ctx) {
  const R = new Room(d.seed, 7.2, 5.2, 2.45), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D } = R;
  const door = entry(R, 'N', m * (W / 2 - 1.2), ctx, 1.0, { col: '#7d848c', frame: '#5a5f66', glass: true });
  const ops = [door, { side: 'N', u: -m * 1.0, w: 1.4, v0: 1.7, v1: 2.25, kind: 'win', frame: '#5a5f66' }, { side: 'N', u: -m * 2.7, w: 1.0, v0: 1.7, v1: 2.25, kind: 'win', frame: '#5a5f66' }];
  shell(R, { wall: { mat: 'concrete', col: '#cfcac0' }, floor: { kind: 'rubber', col: '#2b2c2e' }, ops, ceil: '#d9d6cf' });
  R.win = { x: -m * 1.0, y: 1.95, z: D / 2, w: 1.4, h: 0.55 };
  // rangées de casiers au fond et sur un côté
  const sf = R.f(0, -D / 2 + 0.27);
  for (let i = 0; i < 14; i++) locker(sf, -W / 2 + 0.35 + i * 0.46, 0.44, 1.95, R.pick(['#3a6ea5', '#3a6ea5', '#c9503a', '#d8a23a', '#4a8a5a']));
  const lf = R.f(-m * (W / 2 - 0.27), 0.2, m * Math.PI / 2); for (let i = 0; i < 4; i++) locker(lf, -0.7 + i * 0.46, 0.44, 1.95, '#3a6ea5');
  // râtelier mural : skis debout
  const kf = R.f(m * (W / 2 - 0.02), -0.2, -m * Math.PI / 2); kf.box('metal', 0, 0.55, 0.06, 2.6, 0.04, 0.06, '#55595e'); kf.box('metal', 0, 1.35, 0.06, 2.6, 0.04, 0.06, '#55595e');
  for (let k = 0; k < 9; k++) skisPair(kf, -1.15 + k * 0.29, R.pick(JACKETS), null); kf.solid(0, 0.2, 2.7, 0.45);
  // établi de fartage
  const wf = R.f(-m * 0.6, 0.55); table(wf, 1.8, 0.6, 0.9, '#9a7a58'); wf.box('metal', -0.6, 0.98, 0, 0.12, 0.12, 0.2, '#c8201c'); wf.tilt('box', 'plastic', 0.2, 0.93, 0, 0.08, 0.016, 1.6, Math.PI / 2, '#1f5fbf'); wf.box('metal', 0.55, 0.95, 0.1, 0.2, 0.08, 0.12, '#3a3c40');
  bench(R.f(-m * 0.6, -0.9), 1.8);
  for (let k = 0; k < 4; k++) bootsPair(R.f(-m * 2.6 + k * 0.4 * m, -1.3), 0, 0, 0, R.pick(['#2a2d33', '#e8e8ea', '#d8342c']));
  tube(R, 0, -1.0, 2.4, true, 2.4); tube(R, 0, 1.2, 2.4, true, 2.0); tube(R, -m * 2.6, 0, 1.6, false, 1.2);
  R.name = 'Local à skis';
  return R;
}

/** S06 : la salle commune, le soir. Vue de l'entrée : au fond la cheminée, d'un côté le sapin et ses paquets, de l'autre
 *  la longue table qui fuit vers le feu, au premier plan le vaisselier ; en miroir (m) selon la graine */
function chalet(d, ctx) {
  const R = new Room(d.seed, 5.7 + (d.seed % 3) * 0.2, 7.5 + (d.seed % 4) * 0.15, 2.62 + (d.seed % 2) * 0.06), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D, H } = R;
  const lite = IS_TOUCH || qName === 'low'; R.T = 0.42; R.cosy = true;
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), wallc = R.pick(['#e0bd84', '#e6c894', '#d9b47c']), slate = R.pick([['#766658', '#665c52', '#80705f'], ['#5a5c5e', '#66625e', '#4f5356'], ['#7a6452', '#6a5a4c', '#5f534a']]);
  const stone = R.pick([['#b08a58', '#7d6648', '#c9a268', '#635443', '#9a6c40'], ['#9d8f74', '#73675a', '#b8a47a', '#575047', '#9f7950'], ['#b8935a', '#8f6f44', '#6a543a', '#c7a468', '#5e5244']]);
  const cx = -m * 0.08, sx = -m * 0.05;   // axe du foyer, point d'entrée
  const door = entry(R, 'N', sx, ctx, 1.0, { col: dk(ess.main, 0.6), frame: ess.joist });
  const wu = -D / 2 + 2.35, win = { u: wu, w: 1.0, v0: 0.86, v1: 1.92 }, wn = { u: m * (W / 2 - 1.05), w: 1.0, v0: 0.9, v1: 1.92 }, wl = { u: -m * (W / 2 - 1.05), w: 0.9, v0: 0.9, v1: 1.92 }, es = m > 0 ? 'E' : 'W';
  shell(R, { wall: { mat: 'plaster', col: wallc }, walls: { S: { mat: 'plaster', col: dk(stone[1], 0.75) } }, floor: { kind: 'none' }, ceilMat: 'beam', ceil: dk(ess.joist, 0.8), ops: [door, { side: es, kind: 'gap', ...win }, { side: 'N', kind: 'gap', ...wn }, { side: 'N', kind: 'gap', ...wl }] });
  flags(R, slate);
  const fw = R.f(m * W / 2, wu, -m * Math.PI / 2), cur = R.pick([fete.fabric, '#d6c39c', '#cdb58a']);
  plankDoor(R.f(sx, D / 2, Math.PI), 1.0, 2.1, ess.main);
  deepWindow(R, fw, win.w, win.v0, win.v1, { sill: ess.table }); curtains(fw, win.w, win.v0, win.v1, cur, { cw: 0.34 });
  for (const q of [wn, wl]) { const f = R.f(q.u, D / 2, Math.PI); deepWindow(R, f, q.w, q.v0, q.v1, { sill: ess.table }); curtains(f, q.w, q.v0, q.v1, cur, { cw: 0.3 }); }
  R.bgTurn = m * 1.3; R.win = { x: m * W / 2, y: (win.v0 + win.v1) / 2, z: wu, w: win.w, h: win.v1 - win.v0, side: -m };   // la lumière du dehors entre par la fenêtre du mur long
  // mur du fond : moellons, cheminée, poutres
  const ff = R.f(cx, -D / 2); const fp = fireplace(R, ff, { w: 1.5, h: 1.06, stone: R.pick(['#b8a88c', '#a89c88', '#c2ac86']), plaster: wallc, lintel: ess.main, I: 26 });
  rubble(R, R.f(0, -D / 2), W, H, stone, (x, y, l, h) => (y > fp.y0 + 0.1 ? Math.abs(x - cx) + l / 2 < fp.W * 0.34 : Math.abs(x - cx) + l / 2 < fp.W / 2 - 0.05 || (y - h / 2 < fp.ly && Math.abs(x - cx) - l / 2 < fp.w / 2 + 0.04)));
  const xm = m * 0.62, mz = 0.5, yb = beams(R, ess, xm, { z0: mz });   // la poutre maîtresse part de la hotte
  { const xe = xm - m * 0.145, a = [xe, yb + 0.1, -D / 2 + mz + 0.05], b = [xe, yb + 0.1, D / 2 - 0.1], n = 7; let pts = []; for (let i = 0; i < n; i++) { const p = [xe, yb + 0.13, a[2] + (b[2] - a[2]) * i / n], q = [xe, yb + 0.13, a[2] + (b[2] - a[2]) * (i + 1) / n]; pts = pts.concat(hang(p, q, 0.045, 6)); } garland(R, pts, { per: lite ? 11 : 15, size: 0.0175 }); }
  // sapin et paquets
  const tx = -m * (W / 2 - 0.92), tz = -D / 2 + 1.02, th = Math.min(H - 0.3, 2.2), tr = 0.78; xtree(R, tx, tz, th, tr, fete, lite);
  gifts(R, tx, tz, tr, m * 0.55, fete, lite ? 5 : 6);
  // longue table dressée
  const per = R.pick([3, 4, 4, 5]), tw = 0.94, tl = Math.min(3.7, 0.74 * per + 0.5), tX = m * (W / 2 - 1.42), tZ = -D / 2 + 1.72 + tl / 2 + (3.7 - tl) * 0.75, th0 = 0.76, tf = R.f(tX, tZ), wine = R.pick(['#5a0f1c', '#c9a24a', null]);
  farmTable(tf, tw, tl, th0, ess.table);
  tf.box('linen', 0, th0 + 0.002, 0, 0.36, 0.004, tl + 0.01, fete.cloth); for (const s of [-1, 1]) tf.box('linen', 0, th0 - 0.09, s * (tl / 2 + 0.004), 0.36, 0.19, 0.005, fete.cloth);
  for (const s of [-1, 1]) for (let i = 0; i < per; i++) {
    const z = (i - (per - 1) / 2) * (tl - 0.5) / Math.max(1, per - 0.25), w = 0.02 * (r() - 0.5);
    setting(tf.sub(s * (tw / 2 - 0.17), z, s * Math.PI / 2), th0 + 0.001, { crown: r() < 0.85 ? fete.crown[(i + (s > 0 ? 1 : 0)) % 3] : null, napkin: fete.gift[1], wine: r() < 0.5 ? wine : null });
    strawChair(tf.sub(s * (tw / 2 + 0.2 + r() * 0.05), z + w, -s * Math.PI / 2 + (r() - 0.5) * 0.2), ess.chair, '#d9b45e');
  }
  { const nz = tl > 3 ? 5 : 3, put = []; for (let i = 0; i < nz; i++) { const z = (i - (nz - 1) / 2) * (tl - 0.35) / (nz - 1), x = (i % 2 ? 0.05 : -0.05) * m; put.push([x, z]); const [wx, wz] = tf.p(x, z); candlestick(R, wx, th0 + 0.004, wz, 0.15 + r() * 0.09); }
    greens(R, [tX, th0 + 0.02, tZ - tl * 0.16], [tX, th0 + 0.02, tZ + tl * 0.16], { per: 26, len: 0.16 }); for (let i = 0; i < 12; i++) tf.k('globe', 'ceramic', (r() - 0.5) * 0.16, th0 + 0.045 + r() * 0.02, (r() - 0.5) * tl * 0.32, 0.026, fete.ball[i % 2]);
    bottle(tf, -m * 0.08, th0 + 0.004, tl * 0.3, true); bottle(tf, m * 0.07, th0 + 0.004, -tl * 0.2, false); bottle(tf, -m * 0.06, th0 + 0.004, -tl * 0.37, true, '#101c22', '#7a1a22');
    tf.at('disc', 'wood', m * 0.03, th0 + 0.016, tl * 0.19, 0.24, 0.022, 0.24, '#8a5a30'); tf.at('loaf', 'fabric', m * 0.03, th0 + 0.062, tl * 0.19, 0.2, 0.12, 0.12, '#b0702e'); tf.k('bowl', 'ceramic', -m * 0.03, th0 + 0.004, -tl * 0.29, 1.2, '#7a8a80'); for (let i = 0; i < 5; i++) tf.k('globe', 'ceramic', -m * 0.03 + 0.04 * Math.cos(i * 1.4), th0 + 0.075 + (i > 3 ? 0.04 : 0), -tl * 0.29 + 0.04 * Math.sin(i * 1.4), 0.062, i % 2 ? '#d8701c' : '#b3281c'); }
  { const xi = tX - m * (tw / 2 + 0.44), zo = tl / 2 + 0.02; R.solid(Math.min(xi, m * W / 2), Math.max(xi, m * W / 2), tZ - zo, tZ + zo); }
  shade(R, tX, tZ - 0.15, 1.72, R.pick(['#17463a', '#3a1a16', '#24303a']), 0.35, 1.0);
  // vaisselier au premier plan, couronne au mur
  dresser(R.f(-m * (W / 2 - 0.25), 0.18 + (D - 7.5) * 0.3, m * Math.PI / 2), 1.95, H, R.pick([ess.dresser, ess.dresser, '#66745c', '#566a74']), R);   // bois ciré ou peint
  wreath(R, R.f(m * W / 2, wu + 1.35, -m * Math.PI / 2), 1.52, 0.24, r() < 0.5 ? fete.ball[0] : null);
  // jouet au sol, coin lecture près de l'entrée, patères et bottes
  toy(R, -m * 0.42, -D / 2 + 2.45, 0.5 * m, Math.floor(r() * 3), fete);
  armchair(R.f(-m * (W / 2 - 0.62), D / 2 - 1.0, m * 2.2), R.pick(['#6a2a20', '#4a5a42', '#7a5a38', '#3c4c5c']), r() < 0.8 ? '#d6cbb4' : null);
  { const pf = R.f(m * 0.98, D / 2 - 0.01, Math.PI); void pf; const bf = R.f(m * (W / 2 - 1.05), D / 2 - 0.24, Math.PI); bf.box('wood', 0, 0.42, 0, 1.25, 0.04, 0.34, ess.table, true); for (const s of [-1, 1]) bf.box('wood', s * 0.54, 0.2, 0, 0.05, 0.4, 0.3, ess.chair); bootsPair(bf, -0.35, 0, 0.02, '#2a2d33'); bootsPair(bf, 0.1, 0, 0.02, '#8a2a20'); }
  // lumières d'appoint : bougies de la table, sapin, guirlande de la tablette, rebond chaud vers l'entrée
  const warm = new THREE.Color(1, 0.5, 0.19), amb = new THREE.Color(1, 0.56, 0.26);
  R.light(tX, th0 + 0.62, tZ + tl * 0.15, warm, 1.05);
  R.light(cx - m * 0.2, fp.ly + 0.35, -D / 2 + 1.3, amb, 0.75);
  R.light(tx + m * 0.85, 1.75, tz + 0.75, amb, 0.85);
  R.light(-m * 0.3, 1.5, D / 2 - 1.9, warm, 1.15);
  R.name = 'Chalet';
  return R;
}

/* ---- postes de contrôle ---- */
function consoleDesk(R, f, len, L, ctx) {
  f.box('plastic', 0, 0.4, 0, len, 0.8, 0.72, '#c9ccd0', true);
  f.box('plastic', 0, 0.81, 0.03, len + 0.04, 0.03, 0.78, '#3a3d42');
  f.tilt('box', 'plastic', 0, 0.97, -0.2, len - 0.1, 0.34, 0.28, -0.45, '#2c2f34');
  // boutons et voyants
  const btn = (x, col, lit) => { f.tilt('disc', lit ? 'lit' : 'plastic', x, 1.0, -0.13, 0.045, 0.03, 0.045, -0.45 + Math.PI / 2, lit ? C(col).multiplyScalar(2.5) : col); };
  for (let k = 0; k < 8; k++) btn(-len / 2 + 0.3 + k * 0.09, ['#2fd05a', '#2fd05a', '#ffcf3a', '#3a8aff', '#2fd05a', '#ff4a3a', '#ffcf3a', '#ffffff'][k], k % 3 !== 2);
  // arrêt d'urgence (champignon rouge sur fond jaune)
  f.box('plastic', len / 2 - 0.35, 0.83, 0.2, 0.18, 0.02, 0.18, '#f2c21a'); f.at('disc', 'plastic', len / 2 - 0.35, 0.87, 0.2, 0.1, 0.06, 0.1, '#d01c1c'); f.at('ball', 'plastic', len / 2 - 0.35, 0.9, 0.2, 0.11, 0.06, 0.11, '#e0201c');
  // manette de vitesse, clé, combiné radio, cahier de bord
  f.box('plastic', -0.15, 0.83, 0.18, 0.12, 0.02, 0.16, '#24262a'); f.tilt('disc', 'metal', -0.15, 0.9, 0.18, 0.02, 0.14, 0.02, 0.3, '#9a9da2'); f.at('ball', 'plastic', -0.15, 0.97, 0.2, 0.05, 0.05, 0.05, '#1a1a1a');
  f.box('plastic', -len / 2 + 0.3, 0.86, 0.2, 0.08, 0.06, 0.2, '#1a1c1f'); f.box('plastic', 0.25, 0.83, 0.22, 0.28, 0.02, 0.2, '#2a4a7a');
  // écrans : synoptique de la ligne, état et mesures
  monitor(R, f, -len / 2 + 0.33, 1.32, -0.24, 0.52, 0.32, (g, w, h) => drawSynoptic(g, w, h, L, ctx));
  monitor(R, f, len / 2 - 0.33, 1.32, -0.24, 0.52, 0.32, (g, w, h) => drawStatus(g, w, h, L, ctx));
  f.light(0, 1.6, 0.35, '#e8f0ff', 1.0);
  f.act(0, 0.75, () => (L.stopped ? 'Relancer la remontée' : 'Arrêter la remontée'), () => ctx.stop(), { r: 1.35, key: 'console' });
}

function control(d, ctx) {
  const L = d.L, tb = L.type === 'tbar', R = new Room(d.seed, tb ? 3.0 : 3.5, tb ? 2.7 : 3.0, 2.4), m = R.r() < 0.5 ? 1 : -1, { W, D } = R;
  const door = entry(R, 'N', m * (W / 2 - 0.75), ctx, 0.86, { col: '#8a9099', frame: '#5a5f66', glass: true, h: 2.0 });
  const F = '#3a3f46';
  const ops = [door, { side: 'S', u: 0, w: W - 0.5, v0: 0.95, v1: 2.15, kind: 'win', frame: F }, { side: 'E', u: -0.15, w: D - 0.9, v0: 0.95, v1: 2.15, kind: 'win', frame: F }, { side: 'W', u: -0.15, w: D - 0.9, v0: 0.95, v1: 2.15, kind: 'win', frame: F }];
  shell(R, { wall: { mat: 'paint', col: R.pick(['#e8e4dc', '#dfe3e6', '#e6e1d6']) }, floor: { kind: 'lino', col: R.pick(['#5a5e63', '#4a4f4a', '#6a5e52']) }, ops, ceil: '#ecebe8' });
  R.win = { x: 0, y: 1.55, z: -D / 2, w: W - 0.5, h: 1.2, back: true };
  consoleDesk(R, R.f(0, -D / 2 + 0.38), Math.min(2.6, W - 0.5), L, ctx);
  officeChair(R.f(0.1, -D / 2 + 1.25, Math.PI), R.pick(['#2a2d33', '#3a4a6a']));
  // radiateur, extincteur, trousse de secours, veste de service, étagère de classeurs, horloge
  const wf = R.f(-m * (W / 2 - 0.06), 0.4, m * Math.PI / 2); wf.box('metal', 0, 0.35, 0.06, 0.9, 0.45, 0.1, '#e9e9e6', true);
  extinguisher(R.f(m * (W / 2 - 1.5), D / 2 - 0.02, Math.PI));
  firstAid(R.f(-m * (W / 2 - 0.3), D / 2 - 0.02, Math.PI), 1.55);
  jacket(R.f(-m * (W / 2 - 0.02), D / 2 - 0.3, m * Math.PI / 2), 0, 1.45, '#ff6a14');
  const sh = R.f(-m * 0.4, D / 2 - 0.02, Math.PI); sh.box('wood', 0, 1.65, 0.14, 0.9, 0.025, 0.26, '#d9d4c8'); for (let k = 0; k < 7; k++) sh.box('plastic', -0.38 + k * 0.11, 1.81, 0.14, 0.07, 0.3, 0.24, R.pick(['#1f5fbf', '#d8342c', '#2f9e6a', '#2a2d33', '#f2b51d']));
  clock(R, R.f(-m * 1.25, D / 2 - 0.01, Math.PI), 2.05, ctx.hour);
  panelLight(R, 0, 0, 1.0, 0.5, 2.6);
  R.name = 'Poste de contrôle';
  return R;
}

function controlG(d, ctx) {
  const L = d.L, R = new Room(d.seed, 6.0, 4.2, 2.7), m = R.r() < 0.5 ? 1 : -1, { W, D } = R;
  const door = entry(R, 'N', m * (W / 2 - 0.9), ctx, 1.0, { col: '#8a9099', frame: '#5a5f66', glass: true, h: 2.1 });
  const F = '#3a3f46';
  const ops = [door, { side: 'S', u: 0, w: W - 0.6, v0: 0.9, v1: 2.4, kind: 'win', frame: F }, { side: 'E', u: -0.4, w: 2.4, v0: 0.9, v1: 2.4, kind: 'win', frame: F }];
  shell(R, { wall: { mat: 'paint', col: '#e3e6e9' }, floor: { kind: 'lino', col: '#4f5459' }, ops, ceil: '#efefed' });
  R.win = { x: 0, y: 1.65, z: -D / 2, w: W - 0.6, h: 1.5, back: true };
  consoleDesk(R, R.f(0, -D / 2 + 0.4), 3.6, L, ctx);
  officeChair(R.f(-0.6, -D / 2 + 1.3, Math.PI), '#2a2d33'); officeChair(R.f(0.9, -D / 2 + 1.35, Math.PI - 0.4), '#3a4a6a');
  // mur d'écrans (côté ouest) : synoptique, état
  const sw = R.f(-W / 2 + 0.03, -0.3, Math.PI / 2);
  monitor(R, sw, -0.45, 1.75, 0, 0.8, 0.48, (g, w, h) => drawSynoptic(g, w, h, L, ctx)); monitor(R, sw, 0.45, 1.75, 0, 0.8, 0.48, (g, w, h) => drawStatus(g, w, h, L, ctx));
  sw.box('metal', 0, 0.8, 0.12, 1.5, 1.2, 0.24, '#b8bcc0', true); for (let k = 0; k < 12; k++) sw.box('lit', -0.6 + (k % 6) * 0.24, 1.15 - Math.floor(k / 6) * 0.25, 0.245, 0.03, 0.03, 0.004, C(k % 5 === 4 ? '#ff5a3a' : '#5aff7a').multiplyScalar(2));
  // casiers, table et machine à café
  const nf = R.f(-m * 0.9, D / 2 - 0.27, Math.PI); for (let i = 0; i < 4; i++) locker(nf, -0.6 + i * 0.4, 0.38, 1.9, '#8a9aa8');
  const tf = R.f(W / 2 - 0.35, -0.55, -Math.PI / 2); table(tf, 1.0, 0.6, 0.9, '#c9c4ba'); tf.box('plastic', -0.2, 1.08, 0, 0.26, 0.34, 0.3, '#1e1f22'); tf.at('disc', 'plastic', 0.2, 0.95, 0.05, 0.08, 0.1, 0.08, '#f2f2f0');   // sous la fenêtre est, loin de la porte
  extinguisher(R.f(W / 2 - 0.02, 1.35, -Math.PI / 2)); firstAid(R.f(-m * 2.4, D / 2 - 0.02, Math.PI), 1.6);
  clock(R, R.f(-W / 2 + 0.01, 1.3, Math.PI / 2), 2.2, ctx.hour);
  panelLight(R, -1.2, 0, 1.2, 0.6, 2.8); panelLight(R, 1.4, 0.4, 1.2, 0.6, 2.6);
  R.name = 'Poste de commande';
  return R;
}

/* ---- commerces ---- */
function shopShell(R, ctx, o) {
  const { W, D } = R, m = R.mx;
  const door = entry(R, 'N', o.du ?? 0, ctx, 1.7, { kind: 'gdoor', h: 2.35, frame: o.frame || '#2b2f35' });
  const vit = [{ side: 'N', u: (o.du ?? 0) - 2.25, w: 2.6, v0: 0.45, v1: 2.5, kind: 'win', frame: o.frame || '#2b2f35' }, { side: 'N', u: (o.du ?? 0) + 2.25, w: 2.6, v0: 0.45, v1: 2.5, kind: 'win', frame: o.frame || '#2b2f35' }].filter((q) => Math.abs(q.u) + q.w / 2 < W / 2 - 0.2);
  shell(R, { wall: o.wall, walls: o.walls, floor: o.floor, ops: [door, ...vit], ceil: o.ceil || '#f2f1ee', ceilMat: o.ceilMat, skirt: o.skirt });
  R.win = { x: o.du ?? 0, y: 1.3, z: D / 2, w: Math.min(W - 0.5, 6.8), h: 2.1 };
  void m;
}
/** comptoir du commerçant : « Appeler Lucie » quand le commerçant de ce commerce est sur le front de neige */
function shopCounter(R, f, len, ctx, front, top) {
  counter(f, len, 0.6, front, top);
  f.box('plastic', len / 2 - 0.4, 1.14, -0.05, 0.36, 0.22, 0.3, '#1e2024'); f.box('lit', len / 2 - 0.4, 1.22, 0.085, 0.3, 0.16, 0.004, C('#9ad0ff').multiplyScalar(1.4));
  if (ctx.person) f.act(0, 0.9, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
}

function skishop(d, ctx) {
  const R = new Room(d.seed, 9.0, 7.0, 3.0), { W, D } = R; R.mx = R.r() < 0.5 ? 1 : -1; const m = R.mx;
  shopShell(R, ctx, { wall: { mat: 'paint', col: R.pick(['#f2f1ee', '#e9ecef']) }, walls: { S: { mat: 'plank', col: R.pick(['#c39a6c', '#a87850']) } }, floor: { kind: R.pick(['parquet', 'concrete']), col: R.pick(['#b08458', '#9a9690']) } });
  // râteliers de skis sur les deux murs
  for (const s of [-1, 1]) {
    const kf = R.f(s * (W / 2 - 0.02), -0.4, -s * Math.PI / 2); kf.box('metal', 0, 0.45, 0.08, 4.6, 0.05, 0.1, '#2b2f35'); kf.box('metal', 0, 1.55, 0.08, 4.6, 0.05, 0.1, '#2b2f35');
    for (let k = 0; k < 15; k++) skisPair(kf, -2.15 + k * 0.31, R.pick(JACKETS), null);
    kf.solid(0, 0.2, 4.8, 0.5);
  }
  // mur de chaussures au fond, banc d'essayage
  const bw = R.f(-m * 1.6, -D / 2 + 0.2); for (let j = 0; j < 4; j++) { bw.box('wood', 0, 0.5 + j * 0.42, 0.08, 3.0, 0.03, 0.3, '#e9e4da'); for (let k = 0; k < 7; k++) bootsPair(bw, -1.3 + k * 0.43, 0.515 + j * 0.42, 0.06, R.pick(['#2a2d33', '#e8e8ea', '#d8342c', '#1f5fbf', '#f2b51d', '#2f9e6a'])); }
  bw.solid(0, 0.1, 3.0, 0.4);
  bench(R.f(-m * 1.6, -D / 2 + 1.6), 2.0);
  // comptoir et établi de réglage
  shopCounter(R, R.f(m * 2.0, -D / 2 + 1.35), 2.4, ctx, '#2b2f35', '#c9c4ba');
  const sb = R.f(m * 2.0, -D / 2 + 0.35); table(sb, 1.8, 0.5, 0.95, '#6a6e72'); sb.box('metal', -0.5, 1.02, 0, 0.14, 0.12, 0.2, '#c8201c'); sb.box('metal', 0.5, 1.02, 0, 0.14, 0.12, 0.2, '#c8201c'); sb.box('plastic', 0, 1.0, 0, 1.6, 0.02, 0.08, '#14a3b8');
  // portants de vestes, casques
  for (const s of [-1, 1]) {
    const cx = s * 1.3 + m * 0.4, cf = R.f(cx, 0.6); cf.at('disc', 'metal', 0, 0.02, 0, 0.5, 0.04, 0.5, '#2b2f35', true); cf.at('disc', 'metal', 0, 0.75, 0, 0.04, 1.5, 0.04, '#2b2f35');
    R.put('ring', 'metal', cx, 1.45, 0.6, X1, Z1.clone().negate(), Y1, 1.0, 1.0, 1.0, '#2b2f35');   // portant rond : anneau horizontal
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, jf = R.f(cx + Math.cos(a) * 0.5, 0.6 + Math.sin(a) * 0.5, -a); jf.box('fabric', 0, 1.06, 0, 0.42, 0.72, 0.09, R.pick(JACKETS)); jf.box('metal', 0, 1.44, 0, 0.36, 0.015, 0.015, '#2b2f35'); }   // vestes sur cintres, de profil le long de l'anneau
    R.solid(s * 1.3 + m * 0.4 - 0.65, s * 1.3 + m * 0.4 + 0.65, -0.05, 1.25);
  }
  for (const p of [[-0.3, 0], [0.3, 0], [0, 0.35]]) R.put('ball', 'plastic', m * 3.2 + p[0], 1.2 + p[1], D / 2 - 1.7, X1, Y1, Z1, 0.28, 0.24, 0.3, R.pick(JACKETS));
  R.box('wood', m * 3.2, 1.05, D / 2 - 1.7, 1.0, 0.05, 0.4, '#e9e4da'); R.box('metal', m * 3.2, 0.52, D / 2 - 1.7, 0.08, 1.04, 0.3, '#2b2f35', true);
  for (const x of [-2.6, 0, 2.6]) pendant(R, x, 0.2, '#1e2024', 3.0, '#fff1dc');
  R.name = 'Location de skis';
  return R;
}

function food(d, ctx) {
  const k = d.q ? d.q.k : 1, R = new Room(d.seed, 8.2, 6.2, 2.9), { W, D } = R; R.mx = R.r() < 0.5 ? 1 : -1; const m = R.mx;
  const pal = { 1: ['#f2f1ee', '#2f8a3c'], 4: ['#f4efe6', '#8a2a24'], 5: ['#efe6d4', '#6b4a24'], 7: ['#f6eedc', '#7a4a24'] }[k] || ['#f2f1ee', '#2f8a3c'];
  shopShell(R, ctx, { wall: { mat: 'paint', col: pal[0] }, walls: { S: { mat: 'tile', col: '#f4f4f2' } }, floor: { kind: 'tiles', col: R.pick(['#c9c4ba', '#b9b2a6']), col2: k === 7 || k === 5 ? '#8a5a3a' : null, size: 0.4 } });
  const cnt = R.f(m * 1.0, -D / 2 + 1.5);
  displayCase(cnt, 3.2, R, (f, w, y, R) => {
    for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.22) {
      if (k === 7) f.at('ball', 'fabric', x, y + 0.08, -0.05 + (R.r() - 0.5) * 0.2, 0.18, 0.1, R.r() < 0.5 ? 0.36 : 0.18, R.jit('#c98a3a', 0.2));
      else if (k === 5) f.at('disc', 'plastic', x, y + 0.06, -0.05, 0.2, 0.1, 0.2, R.jit(R.pick(['#f2d36a', '#e8c46a', '#f4ecd0', '#e0a84a']), 0.1));
      else if (k === 4) f.box('plastic', x, y + 0.03, -0.05, 0.18, 0.05, 0.26, R.jit(R.pick(['#b8323a', '#c8586a', '#d88a8a', '#8a2a2a']), 0.1));
      else f.box('plastic', x, y + 0.06, -0.05, 0.16, 0.1, 0.2, R.jit(R.pick(['#e05a2a', '#6aa83a', '#f2d36a', '#c8201c']), 0.1));
    }
  });
  shopCounter(R, R.f(-m * 2.4, -D / 2 + 1.5), 1.6, ctx, pal[1], '#e9e4da');
  // étagères du fond, gondoles au milieu
  const back = R.f(0, -D / 2 + 0.2); shelfUnit(back, W - 1.0, 2.2, 0.36, 5, '#d9d6cf', R, (f, w, y, dd, R) => k === 7 ? (() => { for (let x = -w / 2 + 0.15; x < w / 2; x += 0.32) f.at('ball', 'fabric', x, y + 0.08, 0.02, 0.3, 0.14, 0.14, R.jit('#b8742a', 0.2)); })() : k === 5 ? (() => { for (let x = -w / 2 + 0.2; x < w / 2; x += 0.38) f.at('disc', 'plastic', x, y + 0.08, 0.02, 0.34, 0.14, 0.34, R.jit(R.pick(['#e8c46a', '#d9a54a', '#f4ecd0']), 0.1)); })() : products(f, w, y, dd, R, ['#e05a2a', '#2f6d9a', '#f2d36a', '#3f7a4a', '#c8201c', '#e9e4da', '#7a4a8a']));
  if (k === 1 || k === 4) for (const z of [0.6]) for (const s of [-1, 1]) { const g = R.f(s * 1.9, z, Math.PI / 2); shelfUnit(g, 2.2, 1.5, 0.6, 4, '#e3e0da', R, (f, w, y, dd, R) => products(f, w, y, dd, R, ['#e05a2a', '#2f6d9a', '#f2d36a', '#3f7a4a', '#c8201c', '#e9e4da'])); }
  if (k === 4) for (let x = -1.5; x <= 1.5; x += 0.5) R.put('cap', 'fabric', x + m * 1.0, 2.15, -D / 2 + 1.0, X1, Y1, Z1, 0.18, 0.4, 0.14, '#9a3a2a');   // jambons suspendus
  // réfrigérateur vitré (boissons)
  const fr = R.f(-m * (W / 2 - 0.4), 0.6, m * Math.PI / 2); fr.box('plastic', 0, 1.0, 0, 1.2, 2.0, 0.7, '#2b2f35', true); fr.box('lit', 0, 1.1, 0.2, 1.1, 1.7, 0.01, C('#e8f4ff').multiplyScalar(1.4));
  for (let j = 0; j < 4; j++) for (let x = -0.45; x <= 0.46; x += 0.15) fr.at('disc', 'plastic', x, 0.45 + j * 0.42, 0.28, 0.07, 0.24, 0.07, R.pick(['#c8201c', '#2f6d9a', '#f2d36a', '#2f8a3c', '#e9e4da']));
  fr.box('glass', 0, 1.0, 0.355, 1.16, 1.9, 0.01, '#dfe8ee');
  for (let i = 0; i < 4; i++) R.put('disc', 'plastic', m * (W / 2 - 0.7), 0.15 + i * 0.12, D / 2 - 0.9, X1, Y1, Z1, 0.45, 0.1, 0.35, '#c8201c');   // paniers
  R.solid(Math.min(m * (W / 2 - 0.95), m * (W / 2 - 0.45)), Math.max(m * (W / 2 - 0.95), m * (W / 2 - 0.45)), D / 2 - 1.15, D / 2 - 0.65);
  for (const x of [-2.2, 0, 2.2]) panelLight(R, x, 0.0, 1.2, 0.3, 2.6, '#fff4e4');
  R.name = SHOP_LABEL[k] || 'Commerce';
  return R;
}
const SHOP_LABEL = { 1: 'Épicerie', 4: 'Boucherie', 5: 'Fromagerie', 7: 'Boulangerie', 6: 'Souvenirs', 8: 'Pharmacie', 9: 'Agence immobilière', 10: 'Banque', 11: 'Office de tourisme', 12: 'Laverie', 3: 'Restaurant', 13: 'Restaurant', 14: 'Bar', 15: 'Café' };

/** S06 : l'après-ski : cheminée dans l'axe de la porte, comptoir et bouteilles d'un côté, tables à la bougie, guirlandes */
function bar(d, ctx) {
  const k = d.q ? d.q.k : 3, R = new Room(d.seed, 10.0, 7.6, 2.95), { W, D, H } = R, r = R.r; R.mx = r() < 0.5 ? 1 : -1; const m = R.mx, dark = k === 14, ess = R.pick(ESSENCES), fete = R.pick(FETES), ax = -m * 2.2, lite = IS_TOUCH || qName === 'low';
  R.cosy = true; const wallc = R.pick(LIMES), wood = dark ? '#7a4e2c' : ess.dresser, stone = R.pick([['#b08a58', '#7d6648', '#c9a268', '#635443', '#9a6c40'], ['#9d8f74', '#73675a', '#b8a47a', '#575047', '#9f7950']]);
  shopShell(R, ctx, { du: ax, wall: { mat: dark ? 'plank' : 'plaster', col: dark ? '#8a5e38' : wallc }, walls: { S: { mat: 'plaster', col: dk(stone[1], 0.75) } }, floor: { kind: 'boards', col: dark ? '#6f5236' : R.pick(['#7a5a3a', '#8a6642']) }, frame: '#5a3c24', ceilMat: 'beam', ceil: dk(ess.joist, 1.1) });
  const yb = beams(R, ess, ax + m * 1.5, { step: 0.7, z0: 0.1 });
  // cheminée face à la porte, mur de pierre
  const fp = fireplace(R, R.f(ax, -D / 2), { w: 1.6, h: 1.05, stone: '#b0a084', plaster: wallc, lintel: ess.main, I: 30 }), bx = m * (W / 2 - 2.0);
  rubble(R, R.f(0, -D / 2), W, H, stone, (x, y, l, h) => (y > fp.y0 + 0.1 ? Math.abs(x - ax) + l / 2 < fp.W * 0.34 : Math.abs(x - ax) + l / 2 < fp.W / 2 - 0.05 || (y - h / 2 < fp.ly && Math.abs(x - ax) - l / 2 < fp.w / 2 + 0.04)) || (Math.abs(x - bx) + l / 2 < 1.6 && y > 1.0 && y < 2.2));
  // comptoir, tabourets, étagère à bouteilles éclairée, tireuses
  const bc = R.pick(['#7a2e24', '#4f6048', '#5a3a28']), bf = R.f(bx, -D / 2 + 1.6); counter(bf, 3.4, 0.65, wood, dark ? '#4a3a30' : '#8a6a48', 1.08); for (let i = 0; i < 5; i++) { const x = -1.36 + i * 0.68; bf.box('wood', x, 0.56, 0.33, 0.56, 0.72, 0.02, R.jit(wood, 0.12)); bf.box('wood', x, 0.56, 0.342, 0.42, 0.56, 0.012, dk(wood, 0.85)); }
  bf.rod('brass', 0, 0.22, 0.44, 3.3, 0.035, '#b98a3a');
  for (let i = 0; i < 4; i++) { const sf = R.f(bx - 1.2 + i * 0.8, -D / 2 + 2.45); stool(sf, '#5a3a22'); sf.at('pillow', 'fabric', 0, 0.8, 0, 0.36, 0.09, 0.36, bc); }
  const sf = R.f(bx, -D / 2 + 0.22); sf.box('wood', 0, 1.62, -0.08, 3.4, 1.3, 0.04, dk(wood, 0.6)); for (const s of [-1, 0, 1]) sf.box('wood', s * 1.67, 1.62, 0.08, 0.05, 1.3, 0.3, dk(wood, 0.8)); sf.box('wood', 0, 2.29, 0.1, 3.5, 0.06, 0.36, wood);
  for (let j = 0; j < 3; j++) { const y = 1.03 + j * 0.42; sf.box('wood', 0, y, 0.1, 3.3, 0.03, 0.28, wood); sf.box('lit', 0, y + 0.375, -0.02, 3.2, 0.012, 0.012, glow(4, 2.2, 0.9)); for (let i = 0; i < 26; i++) if (r() < 0.86) { const x = -1.54 + i * 0.123; if (j === 1 && i % 9 > 5) sf.k(r() < 0.5 ? 'wine' : 'tumbler', 'crystal', x, y + 0.016, 0.1, 1, '#dfe6e2'); else { const ch = r() < 0.25; sf.at(ch ? 'champ' : 'bottle', 'bottle', x, y + 0.016, 0.08 + r() * 0.05, 1, 0.86 + r() * 0.12, 1, R.pick(['#1d3a1a', '#5a2c10', '#a8641c', '#2a1a10', '#3f5a62', '#7a1a1c', '#b8a06a'])); if (!ch && r() < 0.7) sf.k('label', 'linen', x, y + 0.012, 0.1, 0.99, R.pick(['#e8dfc8', '#c9a24a', '#8a2a20'])); } } }
  sf.box('wood', 0, 0.5, 0.15, 3.4, 1.0, 0.4, dk(wood, 0.8), true); garland(R, hang([bx - 1.7, 2.34, -D / 2 + 0.52], [bx + 1.7, 2.34, -D / 2 + 0.52], 0.06, 12), { per: 14, size: 0.017 });
  for (let i = 0; i < 3; i++) { bf.at('disc', 'brass', -0.9 + i * 0.2, 1.25, -0.1, 0.04, 0.32, 0.04, '#b98a3a'); bf.box('wood', -0.9 + i * 0.2, 1.44, -0.04, 0.03, 0.14, 0.03, '#2a1c12'); }
  bf.box('brass', 1.0, 1.27, -0.12, 0.5, 0.36, 0.36, '#a8702e'); for (let i = 0; i < 4; i++) bf.k('mug', 'ceramic', 0.84 + i * 0.1, 1.45, -0.1, 0.9, '#d9cdb4'); for (const x of [-0.35, 0.35]) { const [cx, cz] = bf.p(x, 0.12); candlestick(R, cx, 1.125, cz, 0.16); } for (let i = 0; i < 3; i++) bf.k('tumbler', 'crystal', -0.1 + i * 0.11, 1.12, 0.05, 1.1, '#dfe6e2');
  // tables : de part et d'autre de l'allée qui mène au feu ; banquette le long du mur
  const wallX = -m * (W / 2 - 0.36), tabs = [[-3.95, -0.9, 1], [-3.95, 0.75, 1], [-3.95, 2.35, 1], [-0.15, 0.55, 0], [-0.15, 2.35, 0], [1.9, 0.95, 0], [3.75, 1.1, 0], [2.7, 2.65, 0]];
  for (const [x0, z, wallSide] of tabs) {
    const f = R.f(m * x0, z), th = 0.75; if (dark && !wallSide) { f.at('round', 'wood', 0, 1.04, 0, 0.72, 0.05, 0.72, wood); f.at('disc', 'iron', 0, 0.52, 0, 0.08, 1.04, 0.08, '#2a2420'); f.at('round', 'iron', 0, 0.015, 0, 0.44, 0.03, 0.44, '#2a2420'); f.solid(0, 0, 0.72, 0.72); const [cx, cz] = f.p(0, 0); candlestick(R, cx, 1.07, cz, 0.13); f.k('mug', 'ceramic', 0.2, 1.066, 0.1, 1.1, '#c9bda6'); f.k('tumbler', 'crystal', -0.18, 1.066, -0.12, 1.1, '#e0b060'); for (const s of [-1, 1]) stool(f.sub(s * 0.62, 0), '#5a3a22', 0.74); continue; }
    smallTable(f, 0.84, 0.84, th, ess.table, { cloth: k !== 15 ? fete.cloth : null });
    const sides = wallSide ? [-m] : [-1, 1]; for (const s of wallSide ? [-1, 1] : sides) { if (k === 15 || dark) { f.k('mug', 'ceramic', s * 0.2, th + 0.004, 0.14 * s, 1.05, R.pick(['#8a3a24', '#c9bda6', '#4f6a72'])); f.k('bowl', 'ceramic', s * 0.14, th + 0.004, -0.2 * s, 0.9, '#b8a27c'); } else setting(f.sub(s * 0.25, 0, s * Math.PI / 2), th + 0.004, { crown: null, napkin: fete.gift[1], wine: r() < 0.7 ? '#5a0f1c' : null }); }
    if ((k === 3 || k === 13) && r() < 0.5) { f.at('disc', 'iron', 0, th + 0.1, 0.22, 0.24, 0.14, 0.24, '#7a2418'); f.at('disc', 'fabric', 0, th + 0.166, 0.22, 0.21, 0.012, 0.21, '#e0b45a'); }   // caquelon à fondue
    if (wallSide) strawChair(f.sub(m * 0.64, 0, -m * Math.PI / 2 + (r() - 0.5) * 0.2), ess.chair); else for (const s of [-1, 1]) strawChair(f.sub(s * 0.64, 0, -s * Math.PI / 2 + (r() - 0.5) * 0.2), ess.chair);
    if (wallSide) f.solid(m * 0.64, 0, 0.42, 0.5); else f.solid(0, 0, 1.75, 0.5);
  }
  const bq = R.f(wallX, 0.7, m * Math.PI / 2); bq.box('wood', 0, 0.2, 0, 4.7, 0.4, 0.56, dk(wood, 0.8), true); for (let i = 0; i < 6; i++) { bq.at('pillow', 'fabric', -1.95 + i * 0.78, 0.44, 0.02, 0.8, 0.14, 0.58, R.jit(bc, 0.1)); bq.tilt('pillow', 'fabric', -1.95 + i * 0.78, 0.74, -0.24, 0.78, 0.5, 0.16, -0.08, R.jit(bc, 0.1)); } bq.box('wood', 0, 1.06, -0.32, 4.7, 0.06, 0.08, wood);
  // lustres au-dessus des tables, guirlandes en travers de la salle, murs garnis
  for (const [x0, z] of [[-0.15, 0.55], [1.9, 0.95], [3.75, 1.1]]) shade(R, m * x0, z, 1.86, R.pick(['#2f6b57', '#a03a2c', '#c2a878']), 0.8, 0.95);
  for (const z of lite ? [0.4] : [-0.6, 1.5]) festoon(R, [-W / 2 + 0.05, yb + 0.16, z], [W / 2 - 0.05, yb + 0.16, z], 5, 0.13, lite ? 6 : 8);
  wreath(R, R.f(m * 0.35, -D / 2 + 0.07), 1.75, 0.27, fete.ball[0]); oldSkis(R.f(wallX - m * 0.35, 0.0, m * Math.PI / 2), 1.8); picture(R.f(wallX - m * 0.34, 1.6, m * Math.PI / 2), 1.75, 0.8, 0.55, R); picture(R.f(m * (W / 2 - 0.01), 0.8, -m * Math.PI / 2), 1.7, 0.9, 0.6, R);
  if (ctx.person) bf.act(0, 1.0, 'Appeler ' + ctx.person.name + ' au bar', () => ctx.talk(), { r: 1.5, key: 'talk' });
  R.light(bx - m * 0.5, 1.8, -D / 2 + 1.2, APPOINT[1], 3.6); R.light(m * 1.9, 1.7, 1.2, APPOINT[0], 3.2); R.light(-m * 3.0, 1.6, 1.4, APPOINT[0], 2.4); R.light(ax + m * 0.7, 1.9, -0.6, APPOINT[1], 2.2);
  R.name = SHOP_LABEL[k] || 'Restaurant';
  return R;
}

function boutique(d, ctx) {
  const k = d.q ? d.q.k : 6, R = new Room(d.seed, 7.6, 6.0, 2.9), { W, D } = R; R.mx = R.r() < 0.5 ? 1 : -1; const m = R.mx, ph = k === 8;
  shopShell(R, ctx, { wall: { mat: 'paint', col: ph ? '#f4f6f6' : '#efe6d4' }, floor: { kind: ph ? 'tiles' : 'parquet', col: ph ? '#e3e6e6' : '#a87850', size: 0.6 } });
  const cols = ph ? ['#ffffff', '#e9f2ee', '#2f8a5a', '#2f6d9a', '#d9e8f0'] : ['#c8201c', '#2f6d9a', '#f2d36a', '#8a5a3a', '#3f7a4a', '#e9e4da'];
  for (const s of [-1, 1]) shelfUnit(R.f(s * (W / 2 - 0.22), -0.3, -s * Math.PI / 2), 4.0, 2.2, 0.4, 5, ph ? '#f2f4f4' : '#a87850', R, (f, w, y, dd, R) => ph ? products(f, w, y, dd, R, cols) : (() => { let x = -w / 2 + 0.1; while (x < w / 2 - 0.1) { const c = R.pick(cols); if (R.r() < 0.4) f.at('cap', 'metal', x, y, 0.02, 0.12, 0.16, 0.12, '#b8a24a'); else if (R.r() < 0.5) f.at('ball', 'fabric', x, y + 0.09, 0.02, 0.16, 0.18, 0.14, R.pick(['#8a5a3a', '#e9e4da', '#5a4632'])); else f.at('disc', 'plastic', x, y + 0.06, 0.02, 0.1, 0.12, 0.1, c); x += 0.2; } })());
  shopCounter(R, R.f(m * 1.2, -D / 2 + 1.2), 2.2, ctx, ph ? '#2f8a5a' : '#6a4428', ph ? '#f4f6f6' : '#c9b79c');
  shelfUnit(R.f(0, -D / 2 + 0.2), W - 1.2, 2.2, 0.36, 5, ph ? '#f2f4f4' : '#a87850', R, (f, w, y, dd, R) => products(f, w, y, dd, R, cols));
  if (ph) { const cf = R.f(0, -D / 2 + 0.05); cf.box('lit', 0, 2.55, 0.03, 0.42, 0.14, 0.02, C('#3aff8a').multiplyScalar(2)); cf.box('lit', 0, 2.55, 0.03, 0.14, 0.42, 0.02, C('#3aff8a').multiplyScalar(2)); }
  else { const pr = R.f(-m * 1.4, 0.8); pr.at('disc', 'metal', 0, 0.8, 0, 0.05, 1.6, 0.05, '#2b2b2b', true); for (let j = 0; j < 5; j++) for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, cf = R.f(-m * 1.4 + Math.sin(a) * 0.12, 0.8 + Math.cos(a) * 0.12, a); cf.box('plastic', 0, 0.6 + j * 0.24, 0.02, 0.15, 0.1, 0.004, R.pick(['#5aa0d8', '#e8f0f8', '#f2d36a', '#3f7a4a', '#c8201c'])); } R.solid(-m * 1.4 - 0.3, -m * 1.4 + 0.3, 0.5, 1.1); }
  for (const x of [-1.6, 1.6]) panelLight(R, x, 0.2, 1.2, 0.3, 2.6);
  R.name = SHOP_LABEL[k] || 'Boutique';
  return R;
}

function office(d, ctx) {
  const k = d.q ? d.q.k : 9, R = new Room(d.seed, 8.0, 6.0, 2.8), { W, D } = R; R.mx = R.r() < 0.5 ? 1 : -1; const m = R.mx;
  shopShell(R, ctx, { wall: { mat: 'paint', col: R.pick(['#eef0f2', '#e9e4da', '#e3e6e9']) }, floor: { kind: k === 12 ? 'tiles' : R.pick(['carpet', 'parquet']), col: k === 12 ? '#d9dcdf' : R.pick(['#5a6470', '#8a7a6a', '#b08458']), size: 0.4 } });
  if (k === 12) {   // laverie : machines, séchoirs, table de pliage
    const wf = R.f(0, -D / 2 + 0.32); for (let i = 0; i < 8; i++) { washer(wf, -2.45 + i * 0.7, false); if (i % 2) washer(wf, -2.45 + i * 0.7, true); }
    table(R.f(0, 0.4), 2.2, 0.8, 0.9, '#d9d6cf'); for (const s of [-1, 1]) chair(R.f(m * 2.8, 0.4 + s * 0.6, s < 0 ? 0 : Math.PI), '#6a6e72');
    const sh = R.f(-m * (W / 2 - 0.22), 0.6, m * Math.PI / 2); shelfUnit(sh, 1.8, 1.8, 0.4, 4, '#d9d6cf', R, (f, w, y, dd, R) => products(f, w, y, dd, R, ['#2f6d9a', '#f2f4f4', '#3aa0c8', '#f2d36a']));
  } else if (k === 10) {   // banque : guichet vitré, distributeur, attente
    const gf = R.f(m * 0.8, -D / 2 + 1.4); counter(gf, 3.2, 0.7, '#2a3a5a', '#e9e4da', 1.05); gf.box('glass', 0, 1.6, -0.1, 3.2, 1.0, 0.012, '#dfe8ee');
    const atm = R.f(-m * (W / 2 - 0.02), -0.8, m * Math.PI / 2); atm.box('metal', 0, 0.9, 0.2, 0.8, 1.8, 0.4, '#8a9099', true); atm.box('lit', 0, 1.3, 0.405, 0.4, 0.3, 0.004, C('#9ad0ff').multiplyScalar(1.5)); atm.box('plastic', 0, 1.0, 0.41, 0.3, 0.2, 0.01, '#2a2d31');
    for (let i = 0; i < 4; i++) chair(R.f(-m * 1.8 + i * 0.55 * m, 1.1, Math.PI), '#2a3a5a', '#3a4a6a');
    if (ctx.person) gf.act(0, 0.9, 'Appeler ' + ctx.person.name + ' au guichet', () => ctx.talk(), { r: 1.4, key: 'talk' });
  } else {   // agence ou office de tourisme : bureaux, présentoirs, plan des pistes
    const tour = k === 11;
    for (const s of tour ? [-1, 0, 1] : [-1, 1]) {
      const x = s * (tour ? 2.2 : 1.7), df = R.f(x, -D / 2 + 1.5); table(df, 1.4, 0.7, 0.75, '#e9e4da'); df.box('plastic', 0, 1.0, -0.15, 0.5, 0.32, 0.03, '#1a1c1f'); df.box('plastic', 0, 0.77, 0.12, 0.42, 0.015, 0.14, '#2a2d31');
      officeChair(R.f(x, -D / 2 + 0.85), '#2a2d33'); chair(R.f(x, -D / 2 + 2.3, Math.PI), '#6a6e72', '#3a4a6a');
    }
    const wall = R.f(0, -D / 2 + 0.01);
    if (tour) { wall.box('plastic', 0, 1.75, 0.02, 3.2, 1.2, 0.02, '#f4f4f2'); for (let j = 0; j < 14; j++) wall.box('plastic', -1.4 + R.r() * 2.8, 1.3 + R.r() * 0.9, 0.035, 0.1 + R.r() * 0.5, 0.012, 0.002, R.pick(['#2a8a3a', '#2f6dd8', '#d8342c', '#1a1a1a'])); }
    else for (let i = 0; i < 6; i++) picture(R.f(-2.5 + i * 1.0, -D / 2 + 0.01), 1.65, 0.7, 0.5, R);
    const br = R.f(-m * (W / 2 - 0.22), 0.6, m * Math.PI / 2); shelfUnit(br, 1.6, 1.6, 0.3, 5, '#c9c4ba', R, (f, w, y, dd, R) => products(f, w, y, 0.2, R, ['#2f6dd8', '#f2f4f4', '#e05a2a', '#3f7a4a', '#f2d36a']));
    if (ctx.person) R.act(0, -D / 2 + 2.0, 'Appeler ' + ctx.person.name, () => ctx.talk(), { r: 1.4, key: 'talk' });
  }
  plant(R.f(m * (W / 2 - 0.5), D / 2 - 0.5));
  for (const x of [-2, 0, 2]) panelLight(R, x, -0.2, 1.0, 0.5, 2.4);
  R.name = SHOP_LABEL[k] || 'Bureau';
  return R;
}

/* ---------------- écrans des postes de contrôle ---------------- */
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const fmtH = (h) => Math.floor(h) + ' h ' + String(Math.round((h % 1) * 60)).padStart(2, '0');
function drawSynoptic(g, w, h, L, ctx) {
  g.fillStyle = '#0b1622'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7fb4e0'; g.font = 'bold ' + Math.round(h * 0.1) + 'px ' + FONT; g.fillText(L.name.toUpperCase(), w * 0.04, h * 0.13);
  g.font = Math.round(h * 0.075) + 'px ' + FONT; g.fillStyle = '#9fb0c0'; g.fillText('Synoptique de la ligne', w * 0.04, h * 0.23);
  const x0 = w * 0.1, x1 = w * 0.9, yU = h * 0.45, yD = h * 0.62;
  g.strokeStyle = '#4a6a8a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, yU); g.lineTo(x1, yU); g.moveTo(x0, yD); g.lineTo(x1, yD); g.stroke();
  for (const [x, lab] of [[x0, 'Aval'], [x1, 'Amont']]) { g.fillStyle = '#d0dce8'; g.fillRect(x - 10, yU - 14, 20, yD - yU + 28); g.fillStyle = '#9fb0c0'; g.fillText(lab, x - 18, yD + h * 0.13); }
  // véhicules : position réelle sur la boucle
  const T = L.total, n = Math.max(1, Math.floor(2 * T / L.spacing));
  g.fillStyle = L.stopped ? '#ff6a4a' : '#6aff8a';
  for (let i = 0; i < n; i++) { const u = ((L.phase || 0) + i * L.spacing) % (2 * T), up = u < T, f = up ? u / T : 1 - (u - T) / T; g.fillRect(x0 + (x1 - x0) * f - 2, (up ? yU : yD) - 5, 4, 10); }
  const at = ctx.top ? x1 : x0; g.strokeStyle = '#ffd24a'; g.lineWidth = 2; g.strokeRect(at - 16, yU - 20, 32, yD - yU + 40);
}
function drawStatus(g, w, h, L, ctx) {
  g.fillStyle = '#0b1622'; g.fillRect(0, 0, w, h);
  const open = ctx.open(L), run = open && !L.stopped, fs = Math.round(h * 0.095);
  g.fillStyle = run ? '#1f7a3a' : '#8a2420'; g.fillRect(w * 0.04, h * 0.06, w * 0.92, h * 0.2);
  g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(h * 0.13) + 'px ' + FONT; g.fillText(run ? 'EN MARCHE' : L.stopped ? 'ARRÊT · POSTE DE CONTRÔLE' : 'HORS SERVICE (HORAIRES)', w * 0.07, h * 0.21);
  g.font = fs + 'px ' + FONT; g.fillStyle = '#c8d6e4';
  const T = L.total, n = Math.max(1, Math.floor(2 * T / L.spacing)), rows = [
    ['Vitesse de ligne', run ? (L.speed.toFixed(1).replace('.', ',') + ' m/s') : '0 m/s'],
    ['Véhicules sur la boucle', String(n)],
    ['Intervalle', (L.spacing / L.speed).toFixed(1).replace('.', ',') + ' s'],
    ['Longueur de ligne', Math.round(T) + ' m'],
    ['Heure', fmtH(ctx.hour)],
    ['Ouverture', fmtH(ctx.hours[0]) + ' – ' + fmtH(ctx.hours[1])],
  ];
  rows.forEach(([a, b], i) => { const y = h * (0.38 + i * 0.105); g.fillText(a, w * 0.06, y); g.textAlign = 'right'; g.fillText(b, w * 0.94, y); g.textAlign = 'left'; });
}
