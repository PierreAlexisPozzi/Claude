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
import { ESSENCES, FETES, candle, cosyBed, cosySofa, oldSkis, plankDoor, smallTable, stove, teaThings, armchair, beams, bottle, candlestick, curtains, deepWindow, dresser, farmTable, fireplace, flags, garland, gifts, glow, greens, hang, rubble, setting, shade, sprig, strawChair, toy, wreath, xtree } from './room-decor';
import { IS_TOUCH, qName } from './core';
import { PLAN, SHOP_MK } from './shop-kit';
import { LED, LEDW, flour, lamp, lean, lite, VESTES, bake1, basketAt, boards, boots2, breadOven, easel, framed, helmet, matRug, pavers, peel, poles, print, railOf, shelfGarland, showcase, sign, skiPair, slatCeil, tart, till, wainscot, wallF, woodCounter, woodShelves, woolPile } from './shop-decor';
import { GOODS_MK } from './shop-goods';
import { bigPlush, billot, board1, bootUp, cardRack, cellar, checker, coldCase, copperPot, crate, heap, hook, hookRail, jacketNear, knife, ladder, lightBar, metro, nu, parsley, plushie, row, scales, seedDrawers, shelves, slicer, snowGlobe, tag, wine, wineRack } from './shop-stands';
import { POST_MK, fondLames, armoire, binders, cafetiere, deskLamp, extinct, fauteuil, lignePlan, lockers, logbook, mug, pegs, pelle, pendule, phone, pupitre, radio, talkie, thermos } from './shop-posts';
import { annonces, bocaux, boites, bureau, coffre, croix, distributeur, flacons, guichets, lessives, machine, maquette, pile, pliage } from './shop-services';
import { paintPlan } from './pistes-plan';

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
  ...SHOP_MK,
  ...GOODS_MK,
  ...POST_MK,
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
    for (const s of this.screens) { s.mesh.userData.own = true; g.add(s.mesh); } if (this.after) this.after();   // after : toile à peindre une fois les matières prêtes (plan de ligne)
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
  const T = R.T || TW, FM = q.fmat || 'plastic';   // S09 : menuiseries de bois des commerces
  const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, h = q.v1 - q.v0, vc = (q.v0 + q.v1) / 2, FR = q.frame || '#e9e9e6';
  if (q.kind === 'gap') return;
  if (q.kind === 'win' || q.kind === 'gdoor') {
    // dormant et ouvrant : profils de 7 cm, vitrage au milieu du mur
    for (const [u, su] of [[u0 + 0.035, 0.07], [u1 - 0.035, 0.07]]) wbox(R, side, FM, u, vc, T / 2, su, h, 0.1, FR);
    for (const [v, sv] of [[q.v0 + 0.035, 0.07], [q.v1 - 0.035, 0.07]]) wbox(R, side, FM, q.u, v, T / 2, q.w, sv, 0.1, FR);
    if (q.w > 1.25) wbox(R, side, FM, q.u, vc, T / 2, 0.06, h, 0.09, FR);   // meneau
    if (h > 1.9 && q.kind === 'win') wbox(R, side, FM, q.u, q.v1 - 0.45, T / 2, q.w, 0.05, 0.09, FR);   // imposte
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
function firstAid(f, y) { f.box('plastic', 0, y, 0.06, 0.4, 0.3, 0.12, '#1f8a4a'); f.box('plastic', 0, y, 0.122, 0.16, 0.05, 0.004, '#ffffff'); f.box('plastic', 0, y, 0.122, 0.05, 0.16, 0.004, '#ffffff'); }
function bottles(f, w, y, R) { let x = -w / 2 + 0.06; while (x < w / 2 - 0.05) { const h = 0.24 + R.r() * 0.1, c = R.pick(['#2f5a2a', '#6a3a1a', '#c9a24a', '#8ab0c0', '#3a1f14', '#d9d0b0', '#5a1a2a']); f.at('disc', 'plastic', x, y + h / 2, 0, 0.075, h, 0.075, c); f.at('disc', 'plastic', x, y + h + 0.04, 0, 0.03, 0.08, 0.03, dk(c, 0.7)); x += 0.09 + R.r() * 0.03; } }
function counter(f, len, d, front, top, h = 1.0) { f.box('wood', 0, h / 2, 0, len, h, d, front, true); f.box('stone', 0, h + 0.02, -0.03, len + 0.06, 0.04, d + 0.1, top); f.box('wood', 0, 0.06, 0.02 + d / 2 - 0.03, len - 0.02, 0.12, 0.02, dk(front, 0.6)); }
/** matière des écrans, gardée d'une pièce à l'autre : son programme est compilé au préchauffage (warmInteriors) et ne se perd pas */
const ecran = (tex) => new THREE.MeshBasicMaterial({ map: tex, color: C('#ffffff').multiplyScalar(1.25) });
let ECRAN0 = null;
export const screenMat = () => ECRAN0 || (ECRAN0 = ecran(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)));
/** écran vivant : dalle fine sur pied, ou au mur (wall) ; draw : dessin de la toile, rafraîchi deux fois par seconde (interiors.ts) */
function monitor(R, f, lx, y, lz, w, h, draw, wall = 0) {
  f.box('plastic', lx, y, lz - 0.012, w + 0.036, h + 0.036, 0.034, '#17191b'); f.box('plastic', lx, y, lz - 0.036, w * 0.7, h * 0.7, 0.03, '#17191b'); f.box('lit', lx + w / 2 - 0.02, y - h / 2 - 0.0095, lz + 0.0055, 0.012, 0.004, 0.002, glow(0.2, 2, 0.5));
  if (!wall) { f.box('iron', lx, y - h / 2 - 0.02, lz - 0.045, 0.05, 0.16, 0.018, '#24272a'); f.at('round', 'iron', lx, y - h / 2 - 0.058, lz - 0.02, 0.24, 0.012, 0.17, '#24272a'); }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ecran(tex));
  const [x, z] = f.p(lx, lz + 0.0065); mesh.position.set(x, y, z); mesh.lookAt(x + f.n.x, y, z + f.n.z);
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
  return Object.assign({ side, u: x, w, v0: 0, v1: o.h || 2.1, kind: o.kind || 'door', col: o.col, frame: o.frame, fmat: o.fmat, glass: o.glass });
}

/* S06 : logements de vacances : mêmes matières et même lumière que le chalet, à leur échelle */
const LIMES = ['#e0c090', '#e6cc9e', '#d8bd92', '#dfc6a2', '#cfc0a0'];   // enduits des logements
const LAINES = ['#8a3a2c', '#6a7a5c', '#9a7a54', '#7a7f8a', '#a0623c', '#5a7484'];   // canapés
const WARM2 = new THREE.Color(1, 0.7, 0.42), WARM3 = new THREE.Color(1, 0.84, 0.66);   // S09 : suspensions des commerces et des halls, plus claires que le feu
const ECRAN = new THREE.Color(0.42, 0.66, 1);   // S09, lot 3 : lueur des écrans des postes
const CLAIR = new THREE.Color(1, 0.9, 0.77), W1 = '#ffffff';   // S09, lot 2 : barres du local à skis ; atomes qui portent leurs couleurs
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

/** S09 : hall d'immeuble : coin d'attente et petit sapin, ascenseur, boîtes aux lettres de bois, escalier qui monte dans sa cage */
function hall(d, ctx) {
  const R = new Room(d.seed, 8.4, 6.2, 2.8), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D, H } = R; R.cosy = true; R.mood = 'accueil';
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), P = R.pick([{ wall: '#e6d6b8', wood: '#b9854e', sol: ['#a89c8a', '#9a8f80', '#b3a692'], cuir: '#8a4a2a', tapis: ['#7a3226', '#d8c49a'] }, { wall: '#dcd3c0', wood: '#a06f3e', sol: ['#8d8f8c', '#7d807e', '#999a94'], cuir: '#4d5f50', tapis: ['#48594c', '#d6cbb0'] }, { wall: '#e4d2b4', wood: '#c4935a', sol: ['#b09a82', '#a28c74', '#bda890'], cuir: '#4a5a6c', tapis: ['#34506a', '#dccba4'] }]);
  const F = '#6a4a30', door = entry(R, 'N', m * 1.2, ctx, 1.6, { kind: 'gdoor', h: 2.3, frame: F, fmat: 'wood' }); R.spawn.yaw = Math.PI + m * 0.3;   // on entre tourné vers le coin d'attente
  const sx = m * 3.1, win = (u) => ({ side: 'N', u, w: 1.3, v0: 0, v1: 2.3, kind: 'win', frame: F, fmat: 'wood' }), cage = { side: 'S', u: sx, w: 1.24, v0: 0, v1: 2.62, kind: 'gap' }, ops = [door, win(m * 1.2 - m * 1.55), win(m * 1.2 + m * 1.55), cage];
  shell(R, { wall: { mat: 'plaster', col: P.wall }, floor: { kind: 'none' }, ceilMat: 'wood', ceil: dk(P.wood, 0.7), ops }); pavers(R, 0.9, 0.62, P.sol, '#6a6258', { jit: 0.1 }); slatCeil(R, dk(P.wood, 0.95), 0.2);
  for (let i = 0; i < 4; i++) R.box('beam', 0, H - 0.09, -D / 2 + 0.75 + i * 1.55, W, 0.15, 0.16, dk(ess.main, 0.95));
  R.win = { x: m * 1.2, y: 1.15, z: D / 2, w: 4.4, h: 2.3 }; matRug(R.f(m * 1.2, D / 2 - 0.75), 2.2, 1.1, '#3a332c', '#6a5a44');
  // mur du fond : claire-voie de bois autour de l'ascenseur, soubassement ailleurs
  const S = R.f(0, -D / 2), ax = -m * 0.95, lo = Math.min(ax - 1.05, ax + 1.05); boards(R, 'S', 0.1, H, P.wood, { x0: lo, x1: lo + 2.1, bw: 0.07, gap: 0.022, t: 0.035, z: 0.012 }); S.box('wood', ax, H / 2, 0.006, 2.1, H, 0.012, dk(P.wood, 0.35)); S.box('wood', ax, 0.05, 0.03, 2.1, 0.1, 0.06, dk(P.wood, 0.6));
  for (const s of ['E', 'W']) wainscot(R, s, 1.0, P.wood, { ops });
  { const ef = S.sub(ax, 0.05); ef.box('moellon', 0, 2.24, 0.03, 1.5, 0.2, 0.12, '#8f877a'); for (const s of [-1, 1]) ef.box('moellon', s * 0.67, 1.07, 0.03, 0.16, 2.14, 0.12, '#8f877a'); ef.box('iron', 0, 1.07, 0.0, 1.2, 2.14, 0.02, '#2a2826'); for (const s of [-1, 1]) { ef.box('steel', s * 0.298, 1.07, 0.02, 0.585, 2.1, 0.02, '#b9b2a6'); ef.box('steel', s * 0.298, 1.07, 0.031, 0.5, 0.05, 0.006, '#8c867c'); ef.box('steel', s * 0.05, 1.05, 0.036, 0.02, 0.5, 0.02, '#cfc6b6'); }
    print(ef, 'lift', 0, 2.24, 0.0925, 0.2, 0.15); ef.box('lit', 0, 2.24, 0.0905, 0.215, 0.165, 0.002, glow(0.6, 0.24, 0.05)); ef.box('brass', m * 0.92, 1.12, 0.03, 0.1, 0.24, 0.02, '#b98a3a'); for (const q of [0, 1]) ef.tilt('disc', q ? 'brass' : 'lit', m * 0.92, 1.16 - q * 0.08, 0.044, 0.04, 0.014, 0.04, Math.PI / 2, q ? '#8a6526' : glow(3, 1.5, 0.4)); ef.solid(0, 0.05, 1.5, 0.2); }
  // boîtes aux lettres : meuble de bois, portes et porte-noms
  { const bx = m * 1.22, bw = 1.75, [nx, ny] = [[5, 4], [4, 4], [5, 3]][(d.seed >>> 3) % 3], w = bw / nx, h = 0.2, y0 = ny > 3 ? 0.98 : 1.1, sur = (d.seed >>> 5) % 3; S.box('wood', bx, y0 + (ny * h) / 2, 0.13, bw + 0.08, ny * h + 0.08, 0.26, dk(P.wood, 0.62)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = bx - bw / 2 + (i + 0.5) * w, y = y0 + (j + 0.5) * h; S.box('wood', x, y, 0.267, w - 0.014, h - 0.014, 0.022, R.jit(P.wood, 0.2)); S.box('iron', x, y + 0.055, 0.28, w * 0.56, 0.016, 0.006, '#1c1815'); print(S, 'nom' + ((i + j * nx) % 8), x, y - 0.005, 0.2795, 0.15, 0.04); S.k('knob', 'brass', x + w * 0.36, y - 0.052, 0.278, 0.018, '#b98a3a'); }
    S.box('wood', bx, 0.72, 0.16, bw + 0.12, 0.045, 0.34, dk(P.wood, 1.05)); for (const s of [-1, 1]) S.box('wood', bx + s * (bw / 2 - 0.05), 0.35, 0.16, 0.06, 0.7, 0.28, dk(P.wood, 0.7)); sign(S, 'sign_boites', bx, y0 + ny * h + 0.22, 1.25); basketAt(S, bx - 0.55, 0.743, 0.17, 0.34, 0.13, 0.24); const pot = R.pick(['#4f6a72', '#8a5a34', '#cfc3aa']);
    if (sur === 0) S.k('bowl', 'ceramic', bx + 0.5, 0.743, 0.19, 1.5, pot); else if (sur === 1) { S.k('vase', 'ceramic', bx + 0.5, 0.743, 0.19, 0.72, pot); const [x, z] = S.p(bx + 0.5, 0.19); for (let i = 0; i < 6; i++) sprig(R, x, 0.88, z, new THREE.Vector3(Math.sin(i * 2.4) * 0.9, 0.7, Math.cos(i * 2.4) * 0.9), 0.17, R.jit('#2c573a', 0.3), 0.9, Z1); } else for (let i = 0; i < 9; i++) S.box('fabric', bx + 0.2 + i * 0.045, 0.743 + 0.075 + (i % 3) * 0.008, 0.18, 0.038, 0.15 + (i % 3) * 0.016, 0.16, ['#7a2a24', '#34506a', '#d8cbb0', '#48594c', '#c9a24a'][(i * 2 + sur) % 5]);
    if ((d.seed >>> 7) & 1) for (const q of [0, 1]) { const v = VESTES[(q * 4 + (d.seed >>> 8)) % 9]; boots2(S, bx - 0.4 + q * 0.75, 0, 0.18, v[0], v[1]); } else for (const q of [-1, 1]) { basketAt(S, bx + q * 0.38, 0, 0.18, 0.5, 0.28, 0.3); for (let i = 0; i < 3; i++) S.k('fold', 'linen', bx + q * 0.38, 0.2 + i * 0.05, 0.18, 0.98, R.jit(P.tapis[i % 2], 0.1)); }   // sous la console : chaussures ou plaids
     for (let i = 0; i < 4; i++) S.sub(bx - 0.62 + i * 0.045, 0.17).tilt('box', 'linen', 0, 0.83, 0, 0.012, 0.12, 0.17, 0, ['#efe7d4', '#cfe0ea', '#e9cdb8', '#efe7d4'][i]); S.solid(bx, 0.17, bw + 0.1, 0.36); }
  // escalier : marches de chêne, contremarches d'enduit, limon et garde-corps ; il continue derrière le mur, dans sa cage
  { const st = R.f(sx, -D / 2 + 2.56), n = 16, hh = 0.18, t = 0.28; for (let i = 0; i < n; i++) { const y = (i + 1) * hh, z = -i * t; st.box('plaster', 0, y / 2 - 0.02, z - 0.16, 1.18, y - 0.04, t, P.wall); st.box('wood', 0, y - 0.02, z - 0.13, 1.24, 0.042, t + 0.06, R.jit(ess.table, 0.12)); }
    const side = -m * 0.61; for (let i = 0; i < 9; i++) st.box('wood', side + m * 0.008, (i + 1) * hh / 2 - 0.03, -i * t - 0.16, 0.024, (i + 1) * hh - 0.05, t - 0.006, R.jit(P.wood, 0.2)); R.seg('wood', [sx + side, 0.12, -D / 2 + 2.62], [sx + side, 0.12 + 9.4 * hh, -D / 2 + 2.62 - 9.4 * t], 0.05, dk(ess.main, 0.9)); for (let i = 0; i < 9; i++) for (const q of [0.25, 0.75]) st.at('disc', 'iron', side, (i + 1) * hh + 0.44, -i * t - q * t + 0.02, 0.014, 0.9, 0.014, '#26211d');
    const p0 = [sx + side, hh + 0.92, -D / 2 + 2.62], p1 = [sx + side, hh + 0.92 + 9.1 * hh, -D / 2 + 2.62 - 9.1 * t]; R.seg('wood', p0, p1, 0.055, ess.table); st.box('wood', side, 0.6, 0.06, 0.09, 1.2, 0.09, ess.main); st.k('globe', 'wood', side, 1.25, 0.06, 0.12, ess.main);
    for (const s of [-1, 1]) R.box('plaster', sx + s * 0.72, 2.2, -D / 2 - 1.2, 0.2, 4.4, 2.1, P.wall); R.box('plaster', sx, 2.2, -D / 2 - 2.3, 1.7, 4.4, 0.2, P.wall); R.box('wood', sx, 4.4, -D / 2 - 1.2, 1.7, 0.1, 2.4, dk(P.wood, 0.7)); R.put('globe', 'lit', sx, 2.95, -D / 2 - 0.55, X1, Y1, Z1, 0.16, 0.16, 0.16, glow(3.4, 2.4, 1.3)); st.solid(0, -1.12, 1.3, 2.7); }
  // coin d'attente : fauteuils, table, tapis, lampadaire, petit sapin
  { const cx = -m * 2.55, cz = -1.25; matRug(R.f(cx, cz, m * 0.12), 2.5, 1.9, P.tapis[0], P.tapis[1], { fringe: true, stripes: r() < 0.5 }); xtree(R, -m * (W / 2 - 0.72), -D / 2 + 0.72, 1.95, 0.6, fete, lite(), '#1c3a24'); gifts(R, -m * (W / 2 - 0.72), -D / 2 + 0.72, 0.62, m * 0.75, fete, 4);
    armchair(R.f(-m * 2.35, -D / 2 + 0.72, -m * 0.12), P.cuir, r() < 0.6 ? '#d6cbb4' : null); armchair(R.f(-m * (W / 2 - 0.62), -0.75, m * 1.45), P.cuir, r() < 0.6 ? '#d6cbb4' : null);
    const tf = R.f(cx + m * 0.05, cz + 0.05, 0.1); tf.at('round', 'wood', 0, 0.41, 0, 0.78, 0.045, 0.78, ess.table, true); for (let i = 0; i < 3; i++) { const a = i * 2.1; tf.at('post', 'wood', Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24, 0.05, 0.4, 0.05, ess.chair); } teaThings(tf, 0.434, r(), R.pick(['#8a3a24', '#4f6a72', '#c9a24a'])); const [x, z] = tf.p(-0.2, -0.1); candlestick(R, x, 0.434, z, 0.13); for (let i = 0; i < 3; i++) tf.sub(-0.12 + i * 0.012, 0.2, 0.4 + i * 0.2).tilt('pr_leaf' + ((i * 3 + (d.seed % 8)) % 8), 'print', 0, 0.437 + i * 0.002, 0, 0.12, 0.2, 1, -Math.PI / 2, '#ffffff');
    const lf = R.f(-m * (W / 2 - 0.35), -1.62); lf.at('round', 'iron', 0, 0.015, 0, 0.3, 0.03, 0.3, '#26211d'); lf.at('disc', 'iron', 0, 0.75, 0, 0.024, 1.5, 0.024, '#26211d'); lf.at('shadecloth', 'linen', 0, 1.42, 0, 1, 1, 1, '#ecd9b0'); lf.at('globe', 'lit', 0, 1.5, 0, 0.09, 0.09, 0.09, glow(6, 3.8, 1.8)); }
  // casiers à skis de bois, banc, chaussures, skis (côté escalier, près de l'entrée)
  { const cf = R.f(m * (W / 2 - 0.25), 1.35, -m * Math.PI / 2), n = 5; for (let i = 0; i < n; i++) { const x = -1.1 + i * 0.44, c = R.jit(P.wood, 0.14); cf.box('wood', x, 0.98, 0, 0.42, 1.96, 0.46, dk(c, 0.7), i === 0); cf.box('wood', x, 1.0, 0.236, 0.4, 1.84, 0.02, c); for (let k = 0; k < 4; k++) cf.box('iron', x, 1.72 - k * 0.04, 0.248, 0.2, 0.012, 0.004, '#1c1815'); cf.k('knob', 'brass', x + 0.15, 1.02, 0.244, 0.022, '#b98a3a'); } cf.solid(-0.22, 0, 2.2, 0.5); }
  { const bf = R.f(-m * (W / 2 - 0.3), 1.55, m * Math.PI / 2); bf.box('wood', 0, 0.44, 0, 1.6, 0.05, 0.38, ess.table, true); for (const s of [-1, 1]) bf.box('wood', s * 0.68, 0.21, 0, 0.05, 0.42, 0.34, ess.chair); boots2(bf, -0.45, 0, 0.02, '#2a2d33', '#8a2a20'); boots2(bf, 0.1, 0, 0.04, '#e0dbd0', '#2f5a78'); framed(R.f(-m * W / 2, 1.55, m * Math.PI / 2), 'poster' + ((d.seed >>> 9) % 3), 0, 1.72, 0.9, ess.chair); }
  // chemin de laine entre la porte et l'ascenseur, bagages posés à côté
  matRug(R.f(m * 0.35, 0.32, m * 0.42), 1.15, 2.7, P.tapis[0], P.tapis[1], { fringe: true }); { const f = R.f(-m * 0.72, 0.42, m * 0.5), c = [['#8a5a34', '#3f5f5a'], ['#3f5a74', '#a8783a'], ['#7a3a2a', '#5a5f52']][(d.seed >>> 6) % 3]; f.k('valise', 'nylon', 0, 0, 0, 1.12, c[0]); f.sub(m * 0.12, 0.27, -0.12).k('valise', 'nylon', 0, 0, 0, 0.86, c[1]); f.solid(0.02, 0.12, 0.66, 0.46); }
  // murs : affiche, tableau d'avis, pendule ; lampes
  { const wf = R.f(-m * W / 2, -0.75, m * Math.PI / 2); framed(wf, 'poster' + (((d.seed >>> 9) + 1) % 3), 0, 1.72, 0.86, ess.chair); const nb = S.sub(m * 2.28, 0); nb.box('wood', 0, 1.55, 0.015, 0.36, 0.72, 0.03, ess.chair); nb.box('wicker', 0, 1.55, 0.031, 0.3, 0.66, 0.004, '#c8955a'); for (let i = 0; i < 4; i++) print(nb.sub((i % 2 ? 1 : -1) * 0.03, 0.036 + i * 0.001), 'avis' + i, 0, 1.78 - i * 0.155, 0, 0.2, 0.14); }
  const LC = R.pick(['#2f5a4c', '#7a2e24', '#b99b62']), ls = d.seed % 3; for (const [x, z] of [[-m * 2.45, -1.2], [m * 1.0, -1.45], [-m * 2.2, 1.6]]) lamp(R, x, z, 2.02, ls, LC, 1.15);
  festoon(R, [-W / 2 + 0.1, 2.5, D / 2 - 0.06], [W / 2 - 0.1, 2.5, D / 2 - 0.06], 5);
  R.light(-m * 2.45, 1.92, -1.15, WARM2, 7.5); R.light(m * 1.0, 1.92, -1.3, WARM2, 6.5); R.light(-m * (W / 2 - 0.55), 1.4, -1.45, APPOINT[1], 2.4); R.light(sx, 2.7, -D / 2 - 0.5, WARM2, 2.6); R.light(-m * 0.6, 1.9, 1.3, WARM2, 4);
  R.name = 'Hall d\'entrée';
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

/* S09, lot 3 : postes : bois et tôle peinte, plateau clair ; la lampe de bureau et les écrans éclairent, le dehors reste visible */
const POSTES = [{ mur: '#e6dcc6', bas: '#6f8274', corps: '#55675c', plateau: '#c0935e', lampe: '#a8321f', siege: '#7a3a26', cadre: '#5f4630', sol: '#8a7258' }, { mur: '#e2dccd', bas: '#5f7a90', corps: '#466076', plateau: '#c79c66', lampe: '#cf952e', siege: '#33465a', cadre: '#4a3d33', sol: '#7a6a58' }, { mur: '#e8dabf', bas: '#b08650', corps: '#4d5a5e', plateau: '#a87846', lampe: '#2f5a4c', siege: '#4a5a42', cadre: '#6a4a2e', sol: '#6f5c48' }, { mur: '#e4d8c4', bas: '#96543a', corps: '#6a5a4e', plateau: '#b98a56', lampe: '#2c4a66', siege: '#5a4636', cadre: '#54392a', sol: '#85705a' }, { mur: '#e2d6ba', bas: '#7f6a4e', corps: '#3f5a58', plateau: '#cda470', lampe: '#c9b23a', siege: '#2f4a4c', cadre: '#3f3228', sol: '#94806a' }];
const poste = (R, d) => ({ ...POSTES[d.seed % 5], corps: R.pick(POSTES).corps, lampe: R.pick(POSTES).lampe, siege: R.pick(POSTES).siege });
/** pupitre, écrans et commande d'arrêt, communs aux postes ; f : dos au mur vitré, avant vers l'opérateur */
function consoleDesk(R, f, len, L, P, ctx) {
  const m = R.mx, y = pupitre(f, len, L, P, R.seed % 40), yt = y + 0.205, ex = len / 2 - 0.4, big = len > 3;
  monitor(R, f.sub(-ex, -0.29, 0.3), 0, yt + 0.235, 0, 0.56, 0.345, (g, w, h) => drawSynoptic(g, w, h, L, ctx));
  monitor(R, f.sub(ex, -0.29, -0.3), 0, yt + 0.235, 0, 0.56, 0.345, (g, w, h) => drawStatus(g, w, h, L, ctx));
  // sur le plateau, au premier plan : lampe au bout côté mur, cahier, thermos et tasse, téléphone, radio ou talkie sur son chargeur
  deskLamp(R, f, -m * (len / 2 - 0.14), y, big ? 0.24 : 0.25, m * (Math.PI / 2 + 0.25), P.lampe); logbook(f, -m * (big ? 0.62 : 0.46), y, 0.262, m * 0.06); const tx = m * (big ? 0.35 : 0.24); thermos(f, tx, y, 0.2, R.pick(['#b9b6ae', '#8a2a20', '#3f6a52', '#2f5a78'])); mug(f, tx - m * 0.12, y, 0.27, 0.6 * m, R.pick(['#c9963a', '#9c3026', '#e4dcc8', '#2f5a78']));
  phone(f, m * (big ? 0.95 : 0.62), y, 0.265, -m * 0.12, R.pick(['#a8281e', '#e0d6c0', '#2f4a3c'])); talkie(f, m * (len / 2 - 0.12), y, 0.27, -m * 0.3);
  if (big) radio(f, m * (len / 2 - 0.38), y, 0.26, -m * 0.2, -m);
  R.light(f.p(-ex, 0)[0], yt + 0.25, f.p(0, 0.12)[1], ECRAN, 0.42); R.light(f.p(ex, 0)[0], yt + 0.25, f.p(0, 0.12)[1], ECRAN, 0.4);
  f.act(0, 0.75, () => (L.stopped ? 'Relancer la remontée' : 'Arrêter la remontée'), () => ctx.stop(), { r: 1.35, key: 'console' });
}
/** sol de planches usées, tapis de caoutchouc, soubassement de lames, plafond de lames peintes */
function postShell(R, P, ops) {
  shell(R, { wall: { mat: 'plaster', col: P.mur }, floor: { kind: 'boards', col: P.sol }, ops, ceilMat: 'wood', ceil: '#8f8570' }); slatCeil(R, '#c4b495', 0.16); for (const s of ['S', 'N', 'E', 'W']) { fondLames(R, s, 0.88, dk(P.bas, 0.4), ops); wainscot(R, s, 0.88, P.bas, { ops, bw: 0.11 }); }
}

function control(d, ctx) {
  const L = d.L, tb = L.type === 'tbar', R = new Room(d.seed, tb ? 3.0 : 3.5, tb ? 2.7 : 3.0, 2.4), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D } = R; R.mx = m; R.cosy = true; R.mood = 'poste';
  const P = poste(R, d), E = m > 0 ? ['E', 'W'] : ['W', 'E'], win = (side, u, w, v1) => ({ side, u, w, v0: 0.95, v1, kind: 'win', frame: P.cadre, fmat: 'wood', sill: 'wood', sillCol: P.plateau }), wm = 1.0, wz = -D / 2 + 0.16 + wm / 2;
  const door = entry(R, 'N', m * (W / 2 - 0.75), ctx, 0.86, { col: P.bas, frame: P.cadre, h: 2.0 }); R.spawn.yaw = Math.PI + m * 0.56;   // on entre tourné vers le pupitre
  postShell(R, P, [door, win('S', 0, W - 0.36, 1.93), win(E[0], -0.15, D - 0.9, 2.12), win(E[1], wz, wm, 2.12)]); R.win = { x: 0, y: 1.45, z: -D / 2, w: W - 0.5, h: 1.0, back: true };
  consoleDesk(R, R.f(0, -D / 2 + 0.41), Math.min(2.6, W - 0.5), L, P, ctx); lignePlan(R, R.f(0, -D / 2), L, d.top, 2.165, Math.min(2.4, W - 0.6), P.cadre);
  fauteuil(R.f(-m * 0.3, -D / 2 + 1.26, Math.PI + m * 0.35), P.siege); matRug(R.f(-m * 0.1, -D / 2 + 1.3), 1.7, 0.95, '#2f3133', '#47494b'); matRug(R.f(m * (W / 2 - 0.75), D / 2 - 0.42), 0.95, 0.66, '#3a332c', '#5f5344');
  // mur latéral, du vitrage vers le fond : radiateur sous la fenêtre, extincteur, patère, vestiaire
  const S = (z) => R.f(-m * W / 2, z, m * Math.PI / 2), z1 = wz + wm / 2; { const f = S(wz + 0.16); f.box('iron', 0, 0.42, 0.075, 0.62, 0.46, 0.09, '#d8d0be'); for (let i = 0; i < 9; i++) f.box('iron', -0.27 + i * 0.0675, 0.43, 0.123, 0.034, 0.36, 0.006, '#b4ac9a'); }
  extinct(S(z1 + 0.11), 0.34); pegs(S(z1 + 0.68), 0.66, P, d.seed % 7); lockers(S(D / 2 - 0.24), 1, 0.42, 1.86, P.corps, d.seed % 12);
  // mur de la porte : classeurs, pendule, consignes, trousse, pelle
  { const f = R.f(-m * 0.42, D / 2, Math.PI), k = d.seed % 5; f.box('wood', 0, 1.62, 0.15, 0.95, 0.028, 0.28, P.plateau); for (const s of [-1, 1]) f.box('iron', s * 0.36, 1.54, 0.09, 0.018, 0.14, 0.16, '#2a2c2e'); binders(f, -0.45, 0.45, 1.634, 0.15, k); pendule(R, f, 2.14, ctx.hour, P.lampe); panneau(f, 0, 1.25, P); f.box('wood', 0, 0.4, 0.17, 0.9, 0.05, 0.32, P.plateau); for (const s of [-1, 1]) f.box('wood', s * 0.38, 0.19, 0.17, 0.05, 0.38, 0.28, dk(P.plateau, 0.8)); boots2(f, 0.2, 0, 0.18, '#e4ded0', '#2f5a78', 0.2); f.solid(0, 0.17, 0.9, 0.34); }
  firstAid(R.f(-m * (W / 2 - 0.42), D / 2, Math.PI), 2.08); pelle(R.f(m * (W / 2 - 0.16), D / 2 - 0.02, Math.PI), 0, '#a8281e'); { const f = R.f(m * W / 2, -D / 2 + 0.42, -m * Math.PI / 2); f.sub(0, 0.0, 0.3).k('jumelles', 'plastic', 0, 0.952, 0, 1, '#1b1d1f'); }
  applique(R, R.f(m * 0.32, D / 2, Math.PI), 1.95); R.name = 'Poste de contrôle';
  return R;
}

function controlG(d, ctx) {
  const L = d.L, R = new Room(d.seed, 6.0, 4.2, 2.7), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D } = R; R.mx = m; R.cosy = true; R.mood = 'poste';
  const P = poste(R, d), E = m > 0 ? 'E' : 'W', win = (side, u, w, v1) => ({ side, u, w, v0: 0.92, v1, kind: 'win', frame: P.cadre, fmat: 'wood', sill: 'wood', sillCol: P.plateau });
  const door = entry(R, 'N', m * (W / 2 - 0.9), ctx, 1.0, { col: P.bas, frame: P.cadre, h: 2.1 }); R.spawn.yaw = Math.PI + m * 0.62;
  postShell(R, P, [door, win('S', 0, W - 0.6, 2.13), win(E, -0.4, 2.4, 2.36)]); R.win = { x: 0, y: 1.5, z: -D / 2, w: W - 0.6, h: 1.2, back: true };
  consoleDesk(R, R.f(0, -D / 2 + 0.41), 3.6, L, P, ctx); lignePlan(R, R.f(0, -D / 2), L, d.top, 2.41, 2.9, P.cadre);
  fauteuil(R.f(-m * 0.55, -D / 2 + 1.28, Math.PI + m * 0.3), P.siege); fauteuil(R.f(m * 0.75, -D / 2 + 1.34, Math.PI - m * 0.35), P.siege); matRug(R.f(0, -D / 2 + 1.35), 3.2, 1.1, '#2f3133', '#47494b'); matRug(R.f(m * (W / 2 - 0.9), D / 2 - 0.5), 1.3, 0.8, '#3a332c', '#5f5344');
  // mur d'écrans : panneau sombre, synoptique et état ; armoire électrique dessous
  const S = (z) => R.f(-m * W / 2, z, m * Math.PI / 2), sw = S(-0.72); sw.box('wood', 0, 1.72, 0.02, 2.0, 0.84, 0.04, dk(P.corps, 0.55)); for (const s of [-1, 1]) { sw.box('wood', 0, 1.72 + s * 0.43, 0.03, 2.08, 0.05, 0.06, P.cadre); sw.box('wood', s * 1.015, 1.72, 0.03, 0.05, 0.9, 0.06, P.cadre); }
  monitor(R, sw, -m * 0.47, 1.74, 0.075, 0.86, 0.516, (g, w, h) => drawSynoptic(g, w, h, L, ctx), 1); monitor(R, sw, m * 0.47, 1.74, 0.075, 0.86, 0.516, (g, w, h) => drawStatus(g, w, h, L, ctx), 1); armoire(R, sw, 2.0, 1.14, P.corps); R.light(sw.p(0, 0.75)[0], 1.7, sw.p(0, 0)[1], ECRAN, 0.7);
  extinct(S(0.56), 0.4); pegs(S(1.15), 0.72, P, d.seed % 7); lockers(R.f(-m * (W / 2 - 0.62), D / 2, Math.PI), 3, 0.4, 1.9, P.corps, d.seed % 12);
  // mur de la porte : table du café, classeurs, pendule, consignes
  { const f = R.f(-m * 0.35, D / 2, Math.PI), k = d.seed % 5; f.box('wood', 0, 0.82, 0.27, 1.5, 0.04, 0.5, P.plateau); for (const s of [-1, 1]) f.box('iron', s * 0.68, 0.4, 0.27, 0.05, 0.8, 0.42, P.corps); f.box('wood', 0, 0.3, 0.27, 1.32, 0.03, 0.42, dk(P.plateau, 0.85)); boots2(f, -0.4, 0.315, 0.26, '#8a2a20', '#26282d', 0.2); boots2(f, 0.1, 0.315, 0.26, '#e4ded0', '#2f5a78', -0.1); f.solid(0, 0.27, 1.5, 0.52); cafetiere(f, -0.5, 0.84, 0.25, 0.1, R.pick(['#8a2a20', '#d8cfbc', '#2f4a3c'])); for (let i = 0; i < 4; i++) mug(f, -0.2 + i * 0.12, 0.84, 0.2 + (i % 2) * 0.1, i, ['#9c3026', '#e4dcc8', '#2f5a78', '#c9963a'][(i + k) % 4]);
    f.box('wood', 0, 1.62, 0.15, 1.5, 0.028, 0.28, P.plateau); for (const s of [-1, 1]) f.box('iron', s * 0.6, 1.54, 0.09, 0.018, 0.14, 0.16, '#2a2c2e'); binders(f, -0.72, 0.72, 1.634, 0.15, k); pendule(R, f, 2.25, ctx.hour, P.lampe); panneau(f, 0.2, 1.25, P); }
  firstAid(R.f(-m * 1.45, D / 2, Math.PI), 1.75); pelle(R.f(m * (W / 2 - 0.2), D / 2 - 0.02, Math.PI), 0, '#a8281e'); R.f(m * W / 2, -1.2, -m * Math.PI / 2).sub(0, 0, 0.3).k('jumelles', 'plastic', 0, 0.922, 0, 1, '#1b1d1f');
  applique(R, R.f(m * 0.75, D / 2, Math.PI), 2.1); applique(R, S(1.15), 2.3); R.name = 'Poste de commande';
  return R;
}
/** liège punaisé : consignes, numéros utiles, avis */
function panneau(f, x, y, P) { f.box('wood', x, y, 0.012, 0.74, 0.46, 0.024, P.cadre); f.box('linen', x, y, 0.025, 0.69, 0.41, 0.004, '#b08a5a'); print(f, 'consigne', x - 0.2, y + 0.01, 0.0285, 0.23, 0.2875); print(f, 'secours', x + 0.12, y + 0.075, 0.0285, 0.3, 0.2526); print(f, 'avis' + (f.R.seed % 4), x + 0.12, y - 0.13, 0.0285, 0.16, 0.113); }
/** applique de tôle au-dessus de la porte : l'éclairage d'appoint du fond */
function applique(R, f, y) { f.box('iron', 0, y, 0.02, 0.12, 0.12, 0.04, '#2a2c2e'); f.at('globe', 'lit', 0, y, 0.09, 0.13, 0.13, 0.13, glow(1.9, 1.45, 0.9)); f.at('hoop', 'iron', 0, y, 0.09, 0.14, 0.012, 0.14, '#2a2c2e'); f.light(0, y - 0.1, 0.4, CLAIR, 0.95); }

/* ---- commerces ---- */
function shopShell(R, ctx, o) {
  const { W, D } = R, q = { frame: o.frame || '#2b2f35', fmat: o.fmat };
  const door = entry(R, 'N', o.du ?? 0, ctx, 1.7, { kind: 'gdoor', h: 2.35, ...q });
  const vit = [-2.25, 2.25].map((u) => ({ side: 'N', u: (o.du ?? 0) + u, w: 2.6, v0: 0.45, v1: 2.5, kind: 'win', sill: o.sill, sillCol: o.sillCol, ...q })).filter((q) => Math.abs(q.u) + q.w / 2 < W / 2 - 0.2), ops = [door, ...vit, ...(o.more || [])];
  shell(R, { wall: o.wall, walls: o.walls, floor: o.floor, ops, ceil: o.ceil || '#f2f1ee', ceilMat: o.ceilMat, skirt: o.skirt });
  R.win = { x: o.du ?? 0, y: 1.3, z: D / 2, w: Math.min(W - 0.5, 6.8), h: 2.1 };
  return ops;
}

/** S09 : location de skis : mur de skis éclairé, atelier et comptoir, portant de vestes, îlot de lainages et de casques */
function skishop(d, ctx) {
  const R = new Room(d.seed, 9.0, 7.0, 3.0), { W, D, H } = R, r = R.r; R.mx = r() < 0.5 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'boutique';
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), wallc = R.pick(LIMES), P = R.pick([{ bard: '#9a6a3c', sol: '#8a6642', lamp: '#7a2a20' }, { bard: '#7d5836', sol: '#7a5a3a', lamp: '#234a40' }, { bard: '#b07f4a', sol: '#96724a', lamp: '#2c3e52' }]), F = '#5a3c24';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: wallc }, floor: { kind: 'boards', col: P.sol }, frame: F, fmat: 'wood', sill: 'wood', sillCol: ess.dresser, ceilMat: 'beam', ceil: dk(ess.joist, 1.15) });
  beams(R, ess, null, { step: 0.82 }); boards(R, 'S', 0, H, P.bard); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.0, dk(P.bard, 0.92), { ops });
  const S = R.f(0, -D / 2, 0), tints = ['#ffffff', '#f3b8a8', '#a9cbe8', '#f4d98a', '#b7dcc0', '#ffffff', '#d9c2e6'];
  const pair = (f, x, y, z, i) => { const k = (i * 5 + (d.seed % 8)) % 8, tn = [0, 4, 6].includes(k) ? R.pick(tints) : R.jit('#ffffff', 0.1); skiPair(f, x, y, z, 1.56 + r() * 0.26, k, tn, -0.055, { bcol: R.pick(['#23262b', '#23262b', '#d9d5ca', '#8a2a20']) }); };
  // mur de skis : fond sombre, socle, râtelier à chevilles, tablette de casques, filet de lumière
  { const x0 = -4.35, x1 = 0.35, L = x1 - x0, f = S.sub(m * (x0 + x1) / 2, 0), n = 14; f.box('wood', 0, 1.13, 0.026, L, 2.14, 0.012, dk(P.bard, 0.3)); for (let j = 0; j < 12; j++) f.box('wood', 0, 0.17 + j * 0.175, 0.04, L, 0.165, 0.018, R.jit(dk(P.bard, 0.46), 0.2));
    f.box('wood', 0, 0.09, 0.2, L, 0.18, 0.4, dk(P.bard, 0.7)); f.box('wood', 0, 0.185, 0.2, L + 0.02, 0.03, 0.42, ess.dresser); f.box('wood', 0, 0.225, 0.385, L, 0.05, 0.03, ess.dresser); f.box('wood', 0, 1.36, 0.075, L, 0.075, 0.05, ess.dresser);
    for (let i = 0; i < n; i++) { const x = -L / 2 + 0.2 + (i * (L - 0.4)) / (n - 1); pair(f, x, 0.205, 0.225, i); f.box('brass', x + (L - 0.4) / (n - 1) / 2, 1.36, 0.13, 0.018, 0.018, 0.11, '#b98a3a'); }
    f.box('wood', 0, 2.3, 0.2, L + 0.06, 0.045, 0.4, ess.dresser); for (const s of [-1, 0, 1]) f.box('wood', s * (L / 2 - 0.1), 2.19, 0.14, 0.05, 0.2, 0.26, dk(ess.dresser, 0.8)); f.box('lit', 0, 2.268, 0.37, L - 0.05, 0.012, 0.016, LED); f.box('wood', 0, 2.27, 0.392, L + 0.06, 0.05, 0.016, ess.dresser);
    for (let i = 0; i < 9; i++) { const v = VESTES[(i * 4 + (d.seed % 9)) % 9]; helmet(f, -L / 2 + 0.3 + (i * (L - 0.6)) / 8, 2.29, 0.2, v[0], i % 3 === 1 ? null : v[1], R.pick(['#b8641f', '#2a6a7a', '#7a2a4a', '#c8a23a']), (r() - 0.5) * 0.5); } f.solid(0, 0.22, L, 0.46); sign(f, 'sign_ski', 0, 2.78, 1.75, 0.03); }
  // atelier : établi, étau et ski en cours, panneau d'outils, lampe
  { const f = S.sub(m * 2.45, 0), L = 3.3; f.box('wood', 0, 1.62, 0.035, L - 0.2, 1.0, 0.03, '#33503f'); for (const s of [-1, 1]) { f.box('wood', s * (L / 2 - 0.1), 1.62, 0.04, 0.05, 1.06, 0.05, ess.dresser); f.box('wood', 0, 1.62 + s * 0.52, 0.04, L - 0.15, 0.05, 0.05, ess.dresser); }
    f.box('wood', 0, 0.87, 0.36, L, 0.08, 0.62, ess.table, true); for (const s of [-1, 0, 1]) f.box('wood', s * (L / 2 - 0.08), 0.42, 0.34, 0.1, 0.84, 0.5, dk(ess.dresser, 0.8)); for (let i = 0; i < 4; i++) { f.box('wood', -L / 2 + 0.55 + i * 0.73, 0.7, 0.6, 0.62, 0.18, 0.03, R.jit(ess.dresser, 0.12)); f.k('knob', 'brass', -L / 2 + 0.55 + i * 0.73, 0.7, 0.615, 0.03, '#b98a3a'); } f.box('wood', 0, 0.2, 0.32, L - 0.2, 0.03, 0.46, dk(ess.dresser, 0.8));
    // outils pendus : clés, tournevis, limes, équerre
    for (let i = 0; i < 17; i++) { const x = -1.42 + i * 0.178, y = 1.95 - (i % 3) * 0.03, k = i % 4, h = 0.16 + (i * 7 % 5) * 0.024; if (k === 0) { f.at('disc', 'metal', x, y - h, 0.065, 0.011, h, 0.011, '#b9b6ae'); f.at('grip', 'plastic', x, y - h * 0.55, 0.065, 0.9, 0.95, 0.9, R.pick(['#a83024', '#d09a2a', '#2f5a78'])); } else if (k === 1) { f.box('steel', x, y - h / 2, 0.062, 0.026, h * 1.25, 0.008, '#a8a49a'); f.box('steel', x, y + 0.03, 0.062, 0.05, 0.045, 0.01, '#a8a49a'); } else if (k === 2) { f.at('post', 'wood', x, y - h - 0.06, 0.065, 0.028, h, 0.028, '#a8743e'); f.box('iron', x, y - 0.02, 0.07, 0.1, 0.04, 0.032, '#3a3836'); } else { f.box('steel', x, y - h * 0.6, 0.062, 0.03, h, 0.006, '#8f8b82'); f.at('post', 'wood', x, y - 0.03, 0.062, 0.03, 0.09, 0.026, '#8a2a20'); } f.box('iron', x, y + 0.055, 0.06, 0.012, 0.012, 0.03, '#1c1815'); }
    f.box('wood', 0.75, 1.42, 0.12, 1.4, 0.025, 0.16, ess.dresser); for (let i = 0; i < 8; i++) f.box('ceramic', 0.17 + i * 0.165, 1.465, 0.12, 0.11, 0.055, 0.07, ['#c23a2a', '#2f7a5a', '#e0b23a', '#2f5f9a', '#d8d0c0', '#7a3a6a', '#d9772a', '#3a3a3a'][i]);   // pains de fart
    for (const s of [-1, 1]) { f.box('iron', s * 0.62, 1.0, 0.36, 0.1, 0.18, 0.14, '#8a2a20'); f.box('steel', s * 0.62, 1.1, 0.36, 0.13, 0.03, 0.05, '#a8a49a'); f.rod('steel', s * 0.62, 1.02, 0.46, 0.13, 0.016, '#b9b6ae'); } { const [x, z] = f.p(-0.88, 0.36); R.put('ski' + (3 + (d.seed % 4)), 'ski', x, 1.115, z, f.n.clone().negate(), f.u, Y1, 0.115, 1.72, 1, '#ffffff'); }
    f.k('stick', 'iron', 1.3, 0.91, 0.3, 1.6, '#2a2624'); f.box('steel', 1.3, 0.99, 0.42, 0.1, 0.03, 0.2, '#b0aca2'); f.box('wood', 1.3, 1.05, 0.42, 0.035, 0.035, 0.15, '#1c1815'); sign(f, 'sign_atelier', 0, 2.36, 1.35, 0.03); lamp(R, m * 2.45, -D / 2 + 0.75, 1.98, 0, P.lamp, 0.85); }
  // comptoir
  const cf = R.f(m * 2.0, -D / 2 + 1.55), ch = woodCounter(cf, 2.4, 0.6, { col: ess.dresser, style: d.seed % 3, topCol: ess.table, rail: true }); till(cf, m * 0.78, ch); helmet(cf, -m * 0.72, ch, 0.02, VESTES[d.seed % 9][0], VESTES[d.seed % 9][1], '#c8702a', -m * 0.4); cf.k('jar', 'crystal', -m * 0.2, ch, 0.08, 1.25, '#dfe6e2'); for (let i = 0; i < 5; i++) cf.k('globe', 'ceramic', -m * 0.2 + 0.024 * Math.cos(i * 2.2), ch + 0.03 + i * 0.016, 0.08 + 0.024 * Math.sin(i * 2.2), 0.036, ['#b3281c', '#d9a23a', '#2f7a5a'][i % 3]); for (let i = 0; i < 3; i++) cf.sub(m * 0.22 + i * 0.05, 0.1, 0.25 + i * 0.16).tilt('pr_leaf' + ((i * 5) % 8), 'print', 0, ch + 0.003 + i * 0.002, 0, 0.11, 0.19, 1, -Math.PI / 2, '#ffffff');
  if (ctx.person) cf.act(0, 0.9, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
  // portant de vestes au premier plan, îlot de lainages, banc d'essayage
  railOf(R.f(-m * 2.32, -1.28, Math.PI / 2), 1.9, 9, { face: -1 });
  { const f = R.f(m * 0.15, 0.3, m * 0.06), hh = 0.74; farmTable(f.sub(0, 0, Math.PI / 2), 0.8, 1.5, hh, ess.table); f.solid(0, 0, 1.55, 0.86); const K = R.pick([['#7a2a24', '#b8a682', '#34506a'], ['#2f5a48', '#b8923f', '#b0a488'], ['#23405f', '#a8501f', '#aaa28e']]); woolPile(f, -0.54, -0.16, hh, 5, K, 0.08); woolPile(f, -0.16, -0.2, hh, 4, [K[1], K[2], K[0]], -0.06); helmet(f, 0.42, hh, -0.02, K[0], K[1], '#c8702a', 0.35); basketAt(f, -0.38, hh, 0.2, 0.36, 0.13, 0.24); for (let i = 0; i < 6; i++) f.sub(-0.48 + (i % 3) * 0.1, 0.16 + (i > 2 ? 0.09 : 0), i).at('pillow', 'linen', 0, hh + 0.12, 0, 0.1, 0.075, 0.12, R.pick(K)); { const g = f.sub(0.16, 0.05, 0.4); for (const [a, q, c] of [['gstrap', 'nylon', K[2]], ['gframe', 'plastic', '#1b1c20'], ['glens', 'bottle', '#2a6a7a']]) g.k(a, q, 0, hh - 0.055, 0, 1, c); } }
  { const f = R.f(m * 2.55, 0.1, -m * 0.12); f.box('wood', 0, 0.43, 0, 1.7, 0.06, 0.4, ess.table, true); for (const s of [-1, 1]) f.box('wood', s * 0.7, 0.2, 0, 0.07, 0.4, 0.36, ess.chair); f.box('wood', 0, 0.14, 0, 1.4, 0.05, 0.05, ess.chair); f.at('fleece', 'fabric', m * 0.42, 0.475, 0, 0.66, 0.05, 0.42, '#d6cbb4'); const v = VESTES[(d.seed >>> 2) % 9]; boots2(f, -m * 0.4, 0.46, 0, v[0], v[1], 0.2); boots2(f, -m * 0.05, 0, 0.36, '#e4ded0', '#2a2d33', -0.25); boots2(f, m * 0.5, 0, 0.32, '#8a2a20', '#26282d', 0.3); }
  // mur de chaussures, second râtelier, affiches, couronne
  { const f = R.f(m * W / 2, -0.55, -m * Math.PI / 2), w = 3.9, ys = [0.3, 0.76, 1.22, 1.68], top = woodShelves(f, w, ys, 0.36, ess.dresser, { bays: 3, top: 2.12 }); for (const [j, y] of ys.entries()) for (let i = 0; i < (lite() ? 6 : 9); i++) { const v = VESTES[(i * 2 + j * 3 + (d.seed % 9)) % 9]; boots2(f, -w / 2 + 0.24 + i * (w - 0.48) / (lite() ? 5 : 8), y, 0.18, v[0], v[1], (r() - 0.5) * 0.2); } const [ax, az] = f.p(-w / 2, 0.36), [bx, bz] = f.p(w / 2, 0.36); shelfGarland(R, [ax, top + 0.04, az], [bx, top + 0.04, bz]); }
  { const f = R.f(-m * W / 2, 0.9, m * Math.PI / 2); f.box('wood', 0, 1.36, 0.07, 2.2, 0.075, 0.07, ess.dresser); f.box('wood', 0, 0.09, 0.2, 2.2, 0.18, 0.4, dk(P.bard, 0.7)); for (let i = 0; i < 5; i++) { pair(f, -0.85 + i * 0.42, 0.185, 0.21, i + 3); poles(f, -0.64 + i * 0.42, 0.185, 0.2, 1.2, R.pick(['#2a2c30', '#a83024', '#c9c4b8'])); } f.solid(0, 0.2, 2.2, 0.44); framed(R.f(-m * W / 2, -1.6, m * Math.PI / 2), 'poster' + (d.seed % 3), 0, 1.75, 1.0, ess.chair); }
  wreath(R, R.f(-m * W / 2, -2.55, m * Math.PI / 2), 1.8, 0.24, fete.ball[0]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const v = VESTES[(i * 2 + s + 1 + (d.seed % 5)) % 9], f = R.f(s * 2.25 + (i - 1) * 0.75, D / 2 + 0.02, Math.PI); if (i === 1) boots2(f, 0, 0.45, 0, v[0], v[1], 2.6); else helmet(f, 0, 0.45, 0, v[0], v[1], '#c8702a', 2.8 + i * 0.3); }   // vitrine
  festoon(R, [-W / 2 + 0.1, 2.68, D / 2 - 0.06], [W / 2 - 0.1, 2.68, D / 2 - 0.06], 6);
  for (const x of [-2.9, 0, 2.9]) lamp(R, x, 0.1, 2.12, d.seed % 2, P.lamp, 1.45, 0.55);
  R.light(-m * 0.1, 2.0, 0.0, WARM2, 8); R.light(-m * 2.0, 2.1, -D / 2 + 1.25, WARM2, 7); R.light(m * 2.45, 1.85, -D / 2 + 0.85, APPOINT[1], 3.2); R.light(-m * 2.6, 2.0, 0.6, WARM2, 4.5); R.light(m * 2.9, 2.0, 0.1, WARM2, 5);
  R.name = 'Location de skis';
  return R;
}

/** S09 : boulangerie : vitrine éclairée, four à bois allumé, panetière */
function bakery(d, ctx) {
  const R = new Room(d.seed, 8.2, 6.2, 2.9), { W, D, H } = R, r = R.r; r(); R.mx = d.seed & 1 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'boutique';
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), wallc = R.pick(LIMES), P = R.pick([{ sol: ['#a8623c', '#96552f', '#b87248'], bois: '#8f5a32', brique: '#9a5234', lamp: '#7a2a20' }, { sol: ['#b08a62', '#9e7a54', '#bd9870'], bois: '#6f7a5c', brique: '#a8623c', lamp: '#2f5a4c' }, { sol: ['#8f7a66', '#7f6b58', '#a08a74'], bois: '#5c7480', brique: '#8a4a34', lamp: '#b99b62' }]), F = '#5a3c24';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: wallc }, floor: { kind: 'none' }, frame: F, fmat: 'wood', sill: 'wood', sillCol: ess.dresser, ceilMat: 'beam', ceil: dk(ess.joist, 1.15) });
  pavers(R, 0.33, 0.33, P.sol, '#6a5442', { off: 0, jit: 0.24 }); beams(R, ess, null, { step: 0.78 }); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.05, P.bois, { ops });
  const S = R.f(0, -D / 2, 0), stone = R.pick([['#a88a62', '#8f7450', '#b89a70'], ['#968a76', '#857a68', '#a89a82']]), ox = -m * 2.5;
  breadOven(R, R.f(ox, -D / 2), { stone, plaster: dk(wallc, 1.04), brick: P.brique, lintel: ess.main, I: 15 }); peel(S, ox + m * 1.16, 0.2); { const f = R.f(ox - m * 1.28, -D / 2 + 1.25); flour(f, 0, 0, 0.2, 1.1); flour(f, m * 0.1, 0.42, 0.7, 0.95, '#b89f72'); f.solid(0, 0.2, 0.5, 0.8); }
  // panetière : trois travées, baguettes debout, pains ronds, pains longs
  { const w = 4.35, f = S.sub(m * 1.35, 0), ys = [0.92, 1.34, 1.76], o = d.seed % 3, top = woodShelves(f, w, ys, 0.42, P.bois, { bays: 3, top: 2.2, y0: 0.9, dark: 0.5, skip: (i, j) => i === o && j === 1 }), bw = w / 3; f.box('wood', 0, 0.45, 0.24, w, 0.9, 0.48, dk(P.bois, 0.7)); for (let i = 0; i < 6; i++) { const x = -w / 2 + (i + 0.5) * w / 6; f.box('wood', x, 0.46, 0.488, w / 6 - 0.03, 0.78, 0.022, R.jit(P.bois, 0.1)); f.k('knob', 'brass', x + (i % 2 ? -1 : 1) * 0.24, 0.6, 0.498, 0.028, '#b98a3a'); }
    const X = (b) => -bw + ((b + o) % 3) * bw;
    for (let i = 0; i < 3; i++) { const x = X(0) - 0.45 + i * 0.45; basketAt(f, x, 0.93, 0.25, 0.38, 0.3, 0.32); for (let k = 0; k < (lite() ? 6 : 9); k++) { const [px, pz] = f.p(x - 0.11 + (k % 3) * 0.11, 0.17 + Math.floor(k / 3) * 0.075), t = (k % 3 - 1) * 0.13 + (r() - 0.5) * 0.08, v = Y1.clone().multiplyScalar(Math.cos(t)).addScaledVector(f.u, Math.sin(t)).addScaledVector(f.n, -0.1 + r() * 0.1).normalize(), u = f.n.clone().cross(v).normalize(); R.put('baguette', 'crust', px, 1.29, pz, v, u.clone().cross(v).negate(), u, 1.05, 1, 1, R.jit('#e0a05a', 0.16)); } }
    for (let i = 0; i < 3; i++) { lean(f, i % 2 ? 'miche' : 'boule', X(0) - 0.42 + i * 0.42, 1.76, 0.2, 1.05); }
    for (const [j, y] of ys.entries()) for (let i = 0; i < 5; i++) lean(f, (i + j) % 2 ? 'miche' : 'boule', X(1) - 0.54 + i * 0.27, y, 0.2, j === 1 ? 0.92 : 1);
    ys.forEach((y, j) => { if (j === 2) for (let i = 0; i < 5; i++) bake1(f, 'savoie', X(2) - 0.52 + i * 0.26, y, 0.22, 0, 1); else if (j) for (let i = 0; i < 4; i++) for (let q = 0; q < 3; q++) bake1(f, 'batard', X(2) - 0.51 + i * 0.34, y + (q === 2 ? 0.075 : 0), 0.14 + (q % 2) * 0.14 + (q === 2 ? 0.07 : 0), (r() - 0.5) * 0.12, 0.98); else for (let i = 0; i < 2; i++) for (let q = 0; q < 6; q++) bake1(f, 'baguette', X(2) - 0.31 + i * 0.62, y + Math.floor(q / 3) * 0.058, 0.12 + (q % 3) * 0.085 + Math.floor(q / 3) * 0.03, (r() - 0.5) * 0.07, 0.98); });
    const [ax, az] = f.p(-w / 2, 0.44), [bx, bz] = f.p(w / 2, 0.44); shelfGarland(R, [ax, top + 0.04, az], [bx, top + 0.04, bz]); sign(f, 'sign_pain', 0, 2.5, 1.7, 0.03); f.solid(0, 0.24, w, 0.48); }
  // vitrine : tartes et gâteaux en bas, viennoiseries en haut
  const cnt = R.f(m * 1.15, -D / 2 + 2.0), sh = showcase(cnt, 3.2, { col: P.bois, style: d.seed % 3, stone: '#cbbfa8' }, (f, lvl, w, y, dep) => {
    const nT = 6, cw = w / nT, o = d.seed % 4; for (let i = 0; i < nT; i++) { const x = -w / 2 + (i + 0.5) * cw; f.box('ceramic', x, y + 0.006, lvl ? -0.12 : 0.04, cw - 0.03, 0.012, dep - 0.03, lvl ? '#e6ddc8' : '#ece4d2'); const Y = y + 0.013, z0 = lvl ? -0.12 : 0.06;
      if (lvl) { const k = (i + o) % 4; for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { const px = x - cw * 0.3 + a * cw * 0.3, pz = z0 - 0.08 + b * 0.15; if (k === 0) bake1(f, 'croissant', px, Y, pz, 0.3 + r() * 0.3, 1.12); else if (k === 1) bake1(f, 'painchoc', px, Y, pz, 0.2 + r() * 0.15, 0.95); else if (k === 2) bake1(f, 'brioche', px, Y, pz, r() * 6, 1.25); else for (let q = 0; q < 3; q++) f.k('macaron', 'ceramic', px + (q - 1) * 0.046, Y + (q === 1 ? 0 : 0), pz, 1, ['#c8788a', '#8fa860', '#d8b46a', '#7a4a34', '#d8cfc0'][(a + b * 2 + i) % 5]); } if (k === 0) for (let a = 0; a < 2; a++) bake1(f, 'croissant', x - 0.07 + a * 0.15, Y + 0.05, z0, 0.6 + a, 1.12); }
      else { const k = (i + o) % 3; if (k === 0) for (let a = 0; a < 2; a++) tart(f, x - 0.12 + a * 0.245, Y, z0 + 0.12 - a * 0.02, (i + a + o) % 5, 1.02); else if (k === 1) { tart(f, x, Y, z0 + 0.1, 4, 1.35); } else for (let a = 0; a < 4; a++) { f.sub(x - 0.17 + a * 0.115, z0 + 0.1, Math.PI / 2).k('choux', 'crust', 0, Y, 0, 1, '#c98840'); f.sub(x - 0.17 + a * 0.115, z0 + 0.1, Math.PI / 2).k('icing', 'ceramic', 0, Y, 0, 1, a % 2 ? '#3a2016' : '#d9b27a'); } if (k !== 1) for (let a = 0; a < 2; a++) tart(f, x - 0.12 + a * 0.245, Y, z0 - 0.15, (i * 2 + a + 1) % 5, 1.0); }
      print(f, 'tag' + (lvl ? [0, 1, 2, 6][(i + o) % 4] : [3, 4, 5][(i + o) % 3]), x, y + 0.045, lvl ? 0.075 : 0.35, 0.13, 0.058, -0.2); } });
  { const c = cnt.sub(-1.1, -0.16); c.k('vase', 'brass', 0, sh, 0, 0.6, '#b98a3a'); c.at('round', 'ceramic', 0, sh + 0.135, 0, 0.3, 0.014, 0.3, '#ece4d2'); c.k('savoie', 'crust', 0, sh + 0.142, 0, 1.15, '#c98840'); for (let i = 0; i < 3; i++) { const x = 0.7 + i * 0.2; cnt.k('jar', 'crystal', x, sh, -0.16, 1.35, '#dfe6e2'); cnt.k('lid', 'brass', x, sh, -0.16, 1.35, '#b98a3a'); cnt.at('disc', 'ceramic', x, sh + 0.055, -0.16, 0.115, 0.09, 0.115, ['#8e1a2a', '#c8752a', '#3a2448'][i]); } }
  // petit comptoir et caisse
  const cf = R.f(-m * 1.75, -D / 2 + 2.0), ch = woodCounter(cf, 1.6, 0.62, { col: P.bois, style: d.seed % 3, topCol: ess.table }); till(cf, -m * 0.42, ch); basketAt(cf, m * 0.38, ch, 0.0, 0.5, 0.17, 0.36); for (let i = 0; i < 6; i++) bake1(cf, 'croissant', m * 0.38 - 0.13 + (i % 3) * 0.13, ch + 0.13 + (i > 2 ? 0.015 : 0), -0.07 + (i > 2 ? 0.14 : 0), r() * 3, 1.15);
  if (ctx.person) cf.act(0, 0.9, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
  // premier plan : table de dégustation et ardoise
  { const f = R.f(-m * 1.62, 0.32, m * 0.2), hh = 0.76; f.at('round', 'wood', 0, hh - 0.025, 0, 0.95, 0.05, 0.95, ess.table); f.solid(0, 0, 0.9, 0.9); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; f.at('leg', 'wood', Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32, 0.08, hh - 0.04, 0.08, ess.chair); } f.sub(0, 0, 0.7).box('linen', 0, hh + 0.003, 0, 0.6, 0.004, 0.6, fete.cloth); basketAt(f, m * 0.12, hh + 0.005, -0.14, 0.46, 0.16, 0.36); bake1(f, 'miche', m * 0.05, hh + 0.1, -0.16, 0.4, 0.9); bake1(f, 'batard', m * 0.2, hh + 0.14, -0.08, 0.9, 0.9); f.sub(-m * 0.12, 0.2, 0.3).box('wood', 0, hh + 0.016, 0, 0.36, 0.022, 0.2, '#8a5a30'); bake1(f, 'brioche', -m * 0.2, hh + 0.028, 0.2, 0, 1.3); bake1(f, 'croissant', -m * 0.06, hh + 0.028, 0.2, 0.5, 1.2); for (let i = 0; i < 2; i++) { const x = -m * (0.3 - i * 0.12), z = -0.1 - i * 0.06; f.k('jar', 'crystal', x, hh + 0.005, z, 0.85, '#dfe6e2'); f.k('lid', 'linen', x, hh + 0.005, z, 0.88, '#a83a2c'); f.at('disc', 'ceramic', x, hh + 0.045, z, 0.078, 0.075, 0.078, i ? '#c8752a' : '#7a1420'); } const [x, z] = f.p(m * 0.32, 0.16); candlestick(R, x, hh + 0.004, z, 0.15); }
  easel(R.f(m * 1.92, 0.0, -m * 0.5), 'ardoise0');
  framed(R.f(m * W / 2, -1.9, -m * Math.PI / 2), 'poster' + (d.seed % 3), 0, 1.85, 0.9, ess.chair); wreath(R, R.f(-m * W / 2, -1.2, m * Math.PI / 2), 1.8, 0.24, fete.ball[0]); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const f = R.f(s * 2.25 + (i - 0.5) * 1.1, D / 2 + 0.02, Math.PI); basketAt(f, 0, 0.45, 0, 0.44, 0.13, 0.24); for (let k = 0; k < 3; k++) bake1(f, i ? 'batard' : 'boule', (k - 1) * 0.11, 0.53, 0, i ? 1.2 : k, i ? 0.7 : 0.62); }   // vitrine
  festoon(R, [-W / 2 + 0.1, 2.62, D / 2 - 0.06], [W / 2 - 0.1, 2.62, D / 2 - 0.06], 6);
  for (const x of [-m * 1.75, m * 0.35, m * 1.95]) lamp(R, x, -D / 2 + 2.05, 2.33, (d.seed >>> 1) % 3, P.lamp, 1.05);
  R.light(m * 1.1, 1.9, -D / 2 + 2.25, WARM2, 8); R.light(m * 1.35, 2.1, -D / 2 + 1.05, WARM2, 4.5); R.light(-m * 1.75, 1.9, -D / 2 + 2.3, WARM2, 4.5); R.light(m * 0.2, 2.1, 0.9, WARM2, 4.5);
  R.name = SHOP_LABEL[7];
  return R;
}

/** commerces de bouche : une pièce par métier */
function food(d, ctx) { const k = d.q ? d.q.k : 1; return (k === 7 ? bakery : k === 5 ? fromagerie : k === 4 ? boucherie : epicerie)(d, ctx); }

/** S09, lot 2 : fromagerie : cave d'affinage voûtée au fond, étal ouvert d'ardoise, meule entamée sur un tonneau */
function fromagerie(d, ctx) {
  const R = new Room(d.seed, 8.2, 6.2, 2.9), { W, D } = R, r = R.r; r(); R.mx = (d.seed >>> 1) & 1 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'boutique';
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), wallc = R.pick(LIMES), P = [{ bois: '#b98a52', sol: ['#8d8475', '#7c7366', '#9d9484'], pan: '#4d6a62', lamp: '#2f5a4c', st: ['#a89a80', '#8a7d68', '#bcae92', '#766b5a'] }, { bois: '#9a6e40', sol: ['#a08a6c', '#8e795e', '#b0997a'], pan: '#a8743a', lamp: '#b99b62', st: ['#b08a58', '#8f7450', '#c9a268', '#7a6242'] }, { bois: '#c49a62', sol: ['#7f8280', '#70736f', '#8f928f'], pan: '#7a4030', lamp: '#7a2a20', st: ['#9a9a92', '#80817b', '#b0afa4', '#6c6d69'] }][d.seed % 3], F = '#5a3c24', cx = -m * 1.95;
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: wallc }, floor: { kind: 'none' }, frame: F, fmat: 'wood', sill: 'wood', sillCol: ess.dresser, ceilMat: 'beam', ceil: dk(ess.joist, 1.15), more: [{ side: 'S', u: 0, w: W + 1, v0: 0, v1: R.H, kind: 'gap' }] });   // le mur du fond est d'une pièce, percé de l'arche (cellar)
  flags(R, P.sol, '#564d42'); beams(R, ess, null, { step: 0.78 }); const S = R.f(0, -D / 2, 0); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.0, P.pan, { ops, bw: 0.18 });
  rubble(R, S, W, R.H, P.st, (x, y, l, h) => Math.hypot(Math.max(0, Math.abs(x - cx) - l / 2) / 1.41, Math.max(0, y - h / 2 - 1.35) / 1.05) < 1, 0.06); cellar(R, S, cx, { stone: P.st, wall: wallc, wood: P.bois, k: d.seed % 7, light: WARM2, I: 6.5 });
  // rayon mural : tommes, meules, miels et vins blancs
  { const w = 3.6, f = S.sub(m * 2.2, 0.1), ys = [1.24, 1.68], top = shelves(f, w, ys, 0.36, P.bois, { bays: 3, top: 2.12, y0: 1.1, solid: false }), o = d.seed % 3; f.box('wood', 0, 0.47, 0.25, w, 0.94, 0.5, dk(P.pan, 0.7)); f.box('wood', 0, 0.955, 0.26, w + 0.06, 0.04, 0.56, P.bois); f.solid(0, 0.25, w, 0.5);
    ys.forEach((y, j) => { for (let b = 0; b < 3; b++) { const x0 = -w / 2 + b * w / 3 + 0.05, x1 = x0 + w / 3 - 0.1, k = (b + j * 2 + o) % 4; if (k === 0) for (let i = 0; i < 5; i++) { const x = x0 + 0.11 + i * 0.218; for (let q = 0; q < (i % 2 ? 1 : 3); q++) f.sub(x, 0.2, r() * 6).k('tomme', 'rind', 0, y + q * 0.08, 0, 1, nu(R, 0.26)); if (i % 2) f.k('tommeH', 'rind', x, y + 0.08, 0.22, 1, nu(R, 0.2)); } else if (k === 1) { f.k('meuleH', 'rind', (x0 + x1) / 2 - 0.2, y, 0.33, 0.95, nu(R)); f.sub(x1 - 0.2, 0.2, 0.4).k('racl', 'rind', 0, y, 0, 1.15, nu(R)); f.sub(x1 - 0.2, 0.2, 2).k('racl', 'rind', 0, y + 0.077, 0, 1.15, nu(R)); f.sub(x1 - 0.2, 0.2, 4).k('racl', 'rind', 0, y + 0.154, 0, 1.15, nu(R)); } else if (k === 2) row(f, x0, x1, y, 0.25, ['pot'], { run: 99, deep: 2 }); else row(f, x0, x1, y, 0.25, ['vin'], { run: 4, deep: 2 }); } });
    const [ax, az] = f.p(-w / 2, 0.38), [bx, bz] = f.p(w / 2, 0.38); shelfGarland(R, [ax, top + 0.04, az], [bx, top + 0.04, bz]); sign(f, 'sign_fromage', 0, 2.4, 1.9, 0.03); framed(S.sub(-m * 0.06, 0.1), 'ard_f', 0, 1.62, 0.86, ess.chair); }
  // étal : ardoise, gradin de bois, glace basse
  const cf = R.f(m * 1.6, -D / 2 + 2.05), L = 3.8, h = woodCounter(cf, L, 0.86, { h: 0.86, col: P.pan, style: 0, top: 'slate', topCol: '#7d7c76' }), y = h - 0.005; cf.box('wood', 0, y + 0.08, -0.24, L - 0.1, 0.16, 0.34, dk(P.bois, 0.8)); cf.box('wood', 0, y + 0.165, -0.24, L - 0.06, 0.02, 0.37, P.bois);
  cf.box('glass', 0, y + 0.15, 0.415, L - 0.1, 0.27, 0.006, '#5f6a72'); for (let i = 0; i < 5; i++) cf.box('brass', -L / 2 + 0.06 + i * (L - 0.12) / 4, y + 0.145, 0.42, 0.014, 0.29, 0.014, '#b98a3a'); cf.rod('brass', 0, y + 0.292, 0.42, L - 0.1, 0.016, '#b98a3a');
  { const o = d.seed % 6, n = 6, gw = 0.52, X = (i) => -m * (L / 2 - 0.36 - i * gw), yt = y + 0.176; for (let i = 0; i < n; i++) { const k = (i + o) % 6, x = X(i), y0 = board1(cf, x, y, 0.14, gw - 0.05, 0.36, ess.table), b = cf.sub(x, 0.14); if (k === 0) { b.sub(-0.08, 0.02, 0.25).k('meuleQ', 'rind', 0, y0, -0.02, 0.78, nu(R)); b.sub(0.15, 0.06, -0.3).k('pointe', 'rind', 0, y0, 0, 0.78, nu(R)); } else if (k === 1) { b.sub(-0.11, 0, 0.1).k('tommeH', 'rind', 0, y0, 0.03, 1.05, nu(R)); b.sub(0.11, -0.03, -0.2).k('tommeC', 'rind', 0, y0, 0.03, 1.05, nu(R)); } else if (k === 2) { b.sub(-0.02, -0.02, 0.1).k('racl', 'rind', 0, y0, -0.02, 1.0, nu(R)); b.sub(0.0, 0, -0.06).k('raclH', 'rind', 0, y0 + 0.067, 0.02, 1.0, nu(R)); } else if (k === 3) { b.sub(-0.1, 0, 0.15).k('bleuH', 'rind', 0, y0, 0.05, 1.05, nu(R)); b.sub(0.12, 0, -0.15).k('bleuH', 'rind', 0, y0, 0.04, 0.98, nu(R)); } else if (k === 4) { for (let q = 0; q < 6; q++) b.sub(-0.14 + (q % 3) * 0.14, -0.07 + ((q / 3) | 0) * 0.14, q).k('creme', 'rind', 0, y0, 0, 0.98, nu(R)); b.sub(-0.07, -0.02, 0.2).k('cremeH', 'rind', 0, y0 + 0.035, 0.02, 0.98, nu(R)); b.k('creme', 'rind', 0.08, y0 + 0.035, -0.03, 0.98, nu(R)); } else { for (let q = 0; q < 9; q++) b.k('crottin', 'rind', -0.16 + (q % 3) * 0.07, y0, -0.1 + ((q / 3) | 0) * 0.075, 1, nu(R)); for (let q = 0; q < 4; q++) b.sub(0.13, -0.1 + q * 0.062, 0.1).k('cendre', 'rind', 0, y0 + (q === 3 ? 0 : 0), 0, 0.95, nu(R)); }
      tag(cf, 'f' + [0, 1, 2, 3, 4, 5][k], x, y, 0.36, 0.9);
      const c = cf.sub(x, -0.24), q = (i * 2 + o) % 5; if (q === 0) for (let a = 0; a < 3; a++) c.sub(a === 2 ? 0 : (a - 0.5) * 0.215, 0, a * 2).k('tomme', 'rind', 0, yt + (a === 2 ? 0.08 : 0), 0, 1, nu(R, 0.24)); else if (q === 1) { c.k('plate', 'ceramic', 0, yt, 0, 1.35, '#e8e2d4'); c.k('beurre', 'ceramic', 0, yt + 0.012, 0, 0.98, W1); c.k('cloche', 'crystal', 0, yt + 0.008, 0, 1.12, '#dfe6e2'); c.k('knob', 'brass', 0, yt + 0.198, 0, 0.032, '#b98a3a'); } else if (q === 2) { c.sub(0, 0, 0.12).k('meuleH', 'rind', 0, yt, 0.13, 0.76, nu(R)); } else if (q === 3) { for (let a = 0; a < 3; a++) c.sub(0, 0, a).k('racl', 'rind', 0, yt + a * 0.067, 0, 1, nu(R, 0.24)); } else { for (let a = 0; a < 5; a++) c.sub(a > 2 ? (a - 3.5) * 0.14 : (a - 1) * 0.14, 0, a).k('creme', 'rind', 0, yt + (a > 2 ? 0.035 : 0), 0, 1, nu(R)); } }
    till(cf, m * (L / 2 - 0.3), y + 0.18); }
  if (ctx.person) cf.act(0, 1.0, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
  // premier plan : la meule entamée sur son tonneau ; chaudron, boilles à lait
  { const f = R.f(-m * 1.42, 0.38, m * 0.25), y0 = 0.832; f.k('barrel', 'wood', 0, 0, 0, 1, dk(ess.dresser, 0.95)); for (const [yy, e] of [[0.1, 0.314], [0.24, 0.332], [0.56, 0.332], [0.7, 0.314]]) f.at('hoop', 'iron', 0, yy, 0, e * 2 + 0.008, 0.045, e * 2 + 0.008, '#3a3632'); f.at('round', 'wood', 0, y0 - 0.02, 0, 0.94, 0.04, 0.94, '#6a4428'); f.solid(0, 0, 0.86, 0.86); f.sub(-0.03, -0.06, m * 0.28).k('meuleCut', 'rind', 0, y0, 0, 1.12, W1); f.sub(m * 0.06, 0.32, 0.5).k('pointe', 'rind', 0, y0, 0, 0.92, nu(R)); tag(f, 'f0', -m * 0.2, y0 + 0.136, 0.0, 1.05); knife(f, -m * 0.22, y0, 0.33, m * 0.3 + (m > 0 ? 0 : Math.PI), 0.2, 0.035); }
  copperPot(R.f(-m * 3.42, -1.72, 0.4), 0.95); { const f = R.f(m * 1.78, 0.02); f.k('boille', 'steel', 0, 0, 0, 1, '#b9b6ae'); f.sub(m * 0.34, -0.16).k('boille', 'steel', 0, 0, 0, 0.82, '#a8a59c'); f.tilt('anse', 'steel', 0, 0.42, 0, 0.33, 0.33, 1.2, 0.0, '#8f8c84'); f.solid(m * 0.15, -0.06, 0.66, 0.5); }
  { const f = R.f(-m * W / 2, 0.55, m * Math.PI / 2); framed(f, 'poster' + (d.seed % 3), 0, 1.75, 0.92, ess.chair); const g = R.f(m * W / 2, -0.9, -m * Math.PI / 2); shelves(g, 2.2, [1.35, 1.72], 0.26, P.bois, { bays: 2, top: 2.06, y0: 1.22, solid: false }); row(g, -1.05, 1.05, 1.35, 0.16, ['pot', 'boite'], { run: 4 }); row(g, -1.05, 1.05, 1.72, 0.16, ['vin', 'sachet'], { run: 4 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const f = R.f(s * 2.25 + (i - 1) * 0.75, D / 2 + 0.02, Math.PI); f.k(i === 1 ? 'racl' : 'tomme', 'rind', 0, 0.45, 0, i === 1 ? 0.8 : 1, nu(R)); if (i !== 1) f.k('tomme', 'rind', 0.02, 0.53, 0, 0.96, nu(R)); }   // vitrine
  festoon(R, [-W / 2 + 0.1, 2.62, D / 2 - 0.06], [W / 2 - 0.1, 2.62, D / 2 - 0.06], 6); for (const x of [0.45, 1.6, 2.75]) lamp(R, m * x, -D / 2 + 2.15, 2.3, (d.seed >>> 7) % 3, P.lamp, 1.0);
  R.light(m * 1.5, 2.1, -D / 2 + 2.5, WARM2, 8); R.light(m * 2.2, 2.1, -D / 2 + 1.1, WARM2, 4.5); R.light(-m * 0.9, 2.1, 0.9, WARM2, 4.8); R.light(-m * 3.1, 1.9, -0.9, APPOINT[1], 2.6);
  void fete; R.name = SHOP_LABEL[5]; return R;
}

/** S09, lot 2 : boucherie : jambons et saucissons pendus à la barre, faïence, vitrine froide en retour, billot */
function boucherie(d, ctx) {
  const R = new Room(d.seed, 8.2, 6.2, 2.9), { W, D } = R, r = R.r; r(); R.mx = d.seed & 1 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'boutique';
  const ess = R.pick(ESSENCES), wallc = R.pick(LIMES), P = [{ col: '#6e2620', tile: '#e9e0cc', sol: ['#d2c4a8', '#8a5442'], lamp: '#6e2620' }, { col: '#2c4a3c', tile: '#ebe5d4', sol: ['#d0c6ae', '#5f6f62'], lamp: '#2c4a3c' }, { col: '#2f4460', tile: '#ebe4d6', sol: ['#d4c9b2', '#6a6e72'], lamp: '#2f4460' }][(d.seed >>> 4) % 3], F = '#4a2e1c', bois = '#7a4e2e';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: wallc }, floor: { kind: 'none' }, frame: F, fmat: 'wood', sill: 'wood', sillCol: ess.dresser, ceilMat: 'beam', ceil: dk(ess.joist, 1.15) });
  checker(R, 0.41, P.sol[0], P.sol[1]); beams(R, ess, null, { step: 0.78 }); const S = R.f(0, -D / 2, 0); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.05, P.col, { ops, bw: 0.14 });
  metro(S, -W / 2, W / 2, 0.9, 2.3, P.tile, { band: [11], bandCol: P.col }); S.box('wood', 0, 2.33, 0.02, W, 0.05, 0.05, dk(P.col, 0.9));
  // barre : jambons, saucissons, saucisses en anneau, ail
  { const hy = hookRail(S, 7.7, 2.5, 0.44), z = 0.44, put = (k, x, s) => { hook(S, x, hy, z); S.sub(x, z, (r() - 0.5) * 0.7).k(k, 'rind', 0, hy, 0, s, nu(R, 0.2)); }; let x = -3.62; for (let i = 0; i < 6; i++) { put('ham', m * x, 0.96 + r() * 0.12); x += 0.37; } x += 0.04; const o = d.seed % 3; for (let i = 0; i < 16; i++) { put(i % 5 === 4 ? 'sauR' : 'sau' + ((((i / 3) | 0) + o) % 3), m * x, 1.55 + r() * 0.2); x += i % 5 === 4 ? 0.27 : 0.135; } x += 0.05; put('ail', m * (x + 0.04), 1.25); x += 0.25; for (let i = 0; i < 3; i++) { put('sau' + ((i + o + 1) % 3), m * x, 1.6); x += 0.135; } put('ham', m * (x + 0.1), 0.98); put('ham', m * (x + 0.48), 1.05); }
  // plan de travail du fond : trancheuse, terrines, planche ; enseigne
  { const f = S.sub(0, 0.3), y = woodCounter(f, 7.5, 0.58, { h: 0.88, col: P.col, style: 0, top: 'slate', topCol: '#d8cfbe' }) - 0.005; slicer(f.sub(-m * 1.55, 0.02, m * 0.25), y, '#a3221c'); { const b = f.sub(-m * 2.75, 0.02, m * 0.12); b.box('wood', 0, y + 0.018, 0, 0.66, 0.036, 0.3, '#a8743e'); const [px, pz] = b.p(-0.3, 0); R.put('ham', 'rind', px, y + 0.12, pz, Y1, b.u.clone().negate(), b.n, 0.9, 0.9, 0.9, W1); b.sub(0.24, 0.09, 0.4).k('slice', 'rind', 0, y + 0.036, 0, 1.5, W1); }
    for (let i = 0; i < 3; i++) { const b = f.sub(m * (0.3 + i * 0.36), 0.03); b.at('round', 'ceramic', 0, y + 0.045, 0, 0.29, 0.09, 0.19, ['#7a3a22', '#4f6a72', '#cfc3aa'][i]); b.at('loaf', 'crust', 0, y + 0.092, 0, 0.27, 0.05, 0.17, '#b8743a'); b.k('knob', 'crust', 0, y + 0.112, 0, 0.02, '#a8622e'); } row(f, m > 0 ? 1.65 : -3.4, m > 0 ? 3.4 : -1.65, y, 0.02, ['pot'], { run: 99, deep: 2 }); S.k('vase', 'ceramic', -m * 0.35, y, 0.34, 0.95, '#cfc3aa'); { const [x, z] = S.p(-m * 0.35, 0.34); for (let i = 0; i < 7; i++) sprig(R, x, y + 0.17, z, new THREE.Vector3(Math.sin(i * 2.4) * 0.5, 1, Math.cos(i * 2.4) * 0.5), 0.26, R.jit('#5a7a52', 0.3), 0.7, Z1); } sign(S, 'sign_boucher', m * 0.75, 1.5, 1.8, 0.02); }
  // vitrine froide, en retour le long du mur
  const cf = R.f(m * 2.12, -0.62, -m * Math.PI / 2), KS = ['diot', 'roast', 'rib', 'terrine', 'lard', 'slice'], ot = d.seed % 6, sh = coldCase(cf, 3.0, { col: P.col, tile: P.tile }, (f, w, y) => {
    const n = 5, cw = w / n; for (let i = 0; i < n; i++) for (const lv of [0, 1]) { const x = -w / 2 + (i + 0.5) * cw, z = lv ? -0.17 : 0.13, y0 = y + (lv ? 0.075 : 0.004), k = KS[(i + ot + lv * 3) % 6], b = f.sub(x, z); if (lv) f.box('wood', x, y + 0.035, z, cw, 0.07, 0.3, dk(P.col, 0.8)); b.box('ceramic', 0, y0 + 0.006, 0, cw - 0.03, 0.014, 0.275, '#ece6d8'); for (const s of [-1, 1]) b.box('ceramic', 0, y0 + 0.016, s * 0.133, cw - 0.03, 0.02, 0.01, '#ece6d8'); const Y = y0 + 0.014;
      if (k === 'diot') for (let l = 0; l < 3; l++) for (let q = 0; q < 4 - l; q++) for (const e of l ? [0] : [-1, 1]) b.sub(-0.14 + l * 0.04 + q * 0.085, e * 0.06, 0.25 + (r() - 0.5) * 0.3 + Math.PI / 2).k('diot', 'rind', 0, Y + l * 0.03, 0, 1.02, nu(R)); else if (k === 'roast') for (const e of [-1, 1]) b.sub(0, e * 0.062, (r() - 0.5) * 0.08).k('roast', 'rind', 0, Y, 0, 0.98, nu(R)); else if (k === 'rib') for (let q = 0; q < 4; q++) b.sub(-0.12 + q * 0.1, 0.0, -0.9 + (r() - 0.5) * 0.12).tilt('rib', 'rind', 0, Y + 0.008 + q * 0.012, 0, 0.95, 0.95, 0.95, 0.12, nu(R)); else if (k === 'lard') for (let q = 0; q < 2; q++) { b.sub(-0.01, (q - 0.5) * 0.13, 0.05).k('lard', 'rind', 0, Y, 0, 0.98, nu(R)); if (!q) b.sub(0.02, 0, -0.1).k('lard', 'rind', 0, Y + 0.062, 0, 0.9, nu(R)); } else if (k === 'slice') for (let q = 0; q < 4; q++) for (let e = 0; e < 9; e++) b.sub(-0.19 + e * 0.046, -0.09 + q * 0.06).tilt('slice', 'rind', 0, Y + 0.012 + (e % 2) * 0.001, 0, 1.12, 1.12, 1.12, 0.32, nu(R)); else for (const e of [-1, 1]) { const g = b.sub(e * 0.125, 0, Math.PI / 2); g.at('round', 'ceramic', 0, Y + 0.035, 0, 0.23, 0.07, 0.17, e > 0 ? '#8a4a2a' : '#5a6a5a'); g.at('loaf', 'crust', 0, Y + 0.072, 0, 0.215, 0.035, 0.15, '#c08448'); }
      if (!lv) tag(f, 'b' + { diot: 2, roast: 3, rib: 3, terrine: 4, lard: 5, slice: 1 }[k], x, y, 0.33, 0.85); } parsley(f, -w / 2, w / 2, y + 0.02, 0.285, lite() ? 9 : 18); parsley(f, -w / 2, w / 2, y + 0.08, -0.33, lite() ? 7 : 14); });
  till(cf, m * 1.05, sh); cf.k('jar', 'crystal', -m * 0.3, sh, -0.14, 1.2, '#dfe6e2'); cf.at('disc', 'ceramic', -m * 0.3, sh + 0.05, -0.14, 0.11, 0.08, 0.11, '#5a6a34'); if (ctx.person) cf.act(0, 1.05, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
  { const f = R.f(m * W / 2, -0.6, -m * Math.PI / 2); shelves(f, 3.2, [1.3, 1.72], 0.3, bois, { bays: 3, top: 2.1, y0: 1.16, solid: false }); row(f, -1.55, 1.55, 1.3, 0.2, ['pot'], { run: 4 }); row(f, -1.55, 1.55, 1.72, 0.2, ['vin', 'conserve'], { run: 5 }); }
  // billot au premier plan
  { const f = R.f(-m * 1.02, 0.02, m * 0.16), h = 0.86; billot(f, 1.0, 0.72, h, '#c49860'); const b = f.sub(-m * 0.14, 0.02, 0.1); b.box('wood', 0, h + 0.014, 0, 0.5, 0.026, 0.32, '#8a5a32'); const g = b.sub(-0.17, 0.05, 0.05), [px, pz] = g.p(0.33, 0); R.put('sau1', 'rind', px, h + 0.066, pz, Y1, g.u, g.n.clone().negate(), 0.85, 0.85, 0.85, W1); for (let i = 0; i < 6; i++) b.sub(-0.15 + i * 0.036, 0.1).tilt('slice', 'rind', 0, h + 0.034, 0, 1.25, 1.25, 1.25, 0.3, nu(R)); b.sub(0.12, -0.08, 0.3).k('lard', 'rind', 0, h + 0.027, 0, 0.92, W1); knife(b, 0.02, h + 0.027, 0.135, 0.1, 0.22);
    { const c = f.sub(m * 0.3, 0.1, m * 0.5); c.box('steel', 0, h + 0.006, 0, 0.115, 0.005, 0.2, '#cfcabf'); c.box('wood', 0.042, h + 0.013, 0.17, 0.028, 0.024, 0.15, '#3a2218'); } f.k('bowl', 'ceramic', m * 0.36, h, -0.2, 1.1, '#d8cfbe'); f.at('ball', 'linen', m * 0.36, h + 0.062, -0.2, 0.13, 0.05, 0.13, '#f4f1ea'); { const [x, z] = f.p(m * 0.12, -0.26); for (let i = 0; i < 3; i++) sprig(R, x + i * 0.03, h + 0.012, z, new THREE.Vector3(1, 0.05, (i - 1) * 0.25), 0.2, '#4f6f4a', 0.6); }
    basketAt(f, 0, 0.18, 0, 0.6, 0.2, 0.42); for (let i = 0; i < 10; i++) f.k('oignon', 'ceramic', -0.2 + (i % 5) * 0.1, 0.33, i > 4 ? 0.08 : -0.08, 1.1, nu(R)); }
  { const f = R.f(-m * W / 2, -0.75, m * Math.PI / 2); framed(f, 'decoupe', 0, 1.72, 1.12, ess.chair); framed(R.f(-m * W / 2, 0.55, m * Math.PI / 2), 'poster' + (d.seed % 3), 0, 1.7, 0.92, ess.chair); const c = R.f(-m * (W / 2 - 0.42), -0.6, m * Math.PI / 2); for (let i = 0; i < 2; i++) { const T = crate(c, -0.38 + i * 0.7, 0.0, 0, 0.62, 0.26, 0.42); heap(T, i ? 'patate' : 'oignon', 0.58, 0.38, 0.17, 1.05); } c.solid(-0.03, 0, 1.35, 0.44); }
  easel(R.f(m * 0.78, -0.55, m * 0.3), 'ard_b');
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const f = R.f(s * 2.25 + (i - 0.5) * 1.2, D / 2 + 0.02, Math.PI); basketAt(f, 0, 0.45, 0, 0.42, 0.12, 0.22); for (let k = 0; k < 4; k++) { const [x, z] = f.p(-0.14 + k * 0.09, 0.08); R.put('sau' + (k % 3), 'rind', x, 0.585, z, X1, Z1, Y1.clone().negate(), 0.7, 0.7, 0.7, W1); } }   // vitrine
  festoon(R, [-W / 2 + 0.1, 2.62, D / 2 - 0.06], [W / 2 - 0.1, 2.62, D / 2 - 0.06], 6); for (const [x, z] of [[-1.0, 0.0], [2.0, -1.5], [2.0, 0.1]]) lamp(R, m * x, z, 2.22, 1, P.lamp, 1.1);
  R.light(-m * 1.7, 1.9, -D / 2 + 2.05, WARM2, 7); R.light(m * 1.9, 2.0, -0.9, WARM2, 7.2); R.light(m * 1.4, 1.95, -D / 2 + 1.95, WARM2, 4.5); R.light(-m * 0.9, 2.05, 0.5, WARM2, 5); R.light(-m * 3.2, 1.9, -0.3, WARM2, 2.6);
  R.name = SHOP_LABEL[4]; return R;
}

/** S09, lot 2 : épicerie : étal de cagettes au milieu, grands rayons peints au fond, casier à vins, grainetier et balance */
function epicerie(d, ctx) {
  const R = new Room(d.seed, 8.2, 6.2, 2.9), { W, D } = R, r = R.r; r(); R.mx = (d.seed >>> 6) & 1 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'boutique';
  const ess = R.pick(ESSENCES), wallc = R.pick(LIMES), P = [{ col: '#4a6a5c', sol: '#8a6642', lamp: '#2c4a3c' }, { col: '#8a3a2a', sol: '#7a5a3a', lamp: '#b99b62' }, { col: '#3f5c74', sol: '#96724a', lamp: '#7a2a20' }, { col: '#a8803a', sol: '#7a5a3a', lamp: '#234a40' }][(d.seed % 15) % 4], F = '#5a3c24', bois = '#b98a52';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: wallc }, floor: { kind: 'boards', col: P.sol }, frame: F, fmat: 'wood', sill: 'wood', sillCol: ess.dresser, ceilMat: 'beam', ceil: dk(ess.joist, 1.15) });
  beams(R, ess, null, { step: 0.78 }); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.0, P.col, { ops, bw: 0.13 }); const S = R.f(0, -D / 2, 0);
  // rayons du fond
  { const w = 7.6, ys = [0.46, 0.9, 1.28, 1.66], n = 5, top = shelves(S, w, ys, 0.38, P.col, { bays: n, top: 2.04, dark: 0.55 }), bw = w / n, K = [[['sachet'], ['boite', 'sachet'], ['haute']], [['conserve'], ['haute', 'boite'], ['pot', 'conserve']], [['pot', 'sachet'], ['haute', 'sachet'], ['conserve', 'boite']], [['vin'], ['sachet', 'pot'], ['vin', 'boite']]]; for (let i = 0; i < n; i++) { const x0 = -w / 2 + i * bw + 0.05, x1 = x0 + bw - 0.1; ys.forEach((y, j) => row(S, x0, x1, y, 0.29, K[j][(i + j + d.seed) % 3], { run: 3 + ((i + j) % 2), deep: j < 3 ? 2 : 1 })); if (i % 2) for (const q of [-1, 1]) flour(S, (x0 + x1) / 2 + q * 0.33, 0.24, r(), 0.66, q > 0 ? '#c4ad80' : '#b89f72'); else for (const q of [-1, 1]) { basketAt(S, (x0 + x1) / 2 + q * 0.34, 0, 0.24, 0.58, 0.26, 0.34); for (let e = 0; e < 8; e++) S.k(q > 0 ? 'oignon' : 'patate', q > 0 ? 'ceramic' : 'rind', (x0 + x1) / 2 + q * 0.34 - 0.18 + (e % 4) * 0.12, 0.2, e > 3 ? 0.31 : 0.18, 1.2, nu(R)); } }
    const [ax, az] = S.p(-w / 2, 0.4), [bx, bz] = S.p(w / 2, 0.4); shelfGarland(R, [ax, top + 0.04, az], [bx, top + 0.04, bz], { bulbs: 9 }); sign(S, 'sign_epicerie', -m * 0.9, 2.36, 2.0, 0.03); ladder(S.sub(m * 1.55, 0.36), 2.1, ess.table); }
  // étal : deux rangs de cagettes inclinées, tablette de miels
  { const f = R.f(m * 0.62, -0.18, -m * 0.07), nx = 4, cw = 0.62, L = nx * cw, V = ['pomme0', 'carotte', 'poire', 'chou', 'orange', 'courge', 'pomme1', 'patate', 'oignon'], o = d.seed % 9, name = { pomme0: 'e0', pomme1: 'e0', poire: 'e1', carotte: 'e2', patate: 'e3', chou: 'e4', courge: 'e5', oignon: 'e6', orange: 'e7' };
    for (const s of [-1, 0, 1]) { f.box('wood', s * (L / 2 - 0.05), 0.2, 0.32, 0.06, 0.4, 0.06, bois); f.box('wood', s * (L / 2 - 0.05), 0.47, -0.34, 0.06, 0.94, 0.06, bois); f.tilt('box', 'wood', s * (L / 2 - 0.05), 0.48, 0.02, 0.05, 0.05, 0.9, 0.42, bois); } f.box('wood', 0, 0.955, -0.3, L + 0.08, 0.035, 0.3, bois); f.box('wood', 0, 0.62, -0.42, L, 0.6, 0.02, dk(P.col, 0.9)); f.box('wood', 0, 0.2, 0.36, L + 0.04, 0.14, 0.024, R.jit(P.col, 0.1)); f.solid(0, 0, L + 0.06, 1.0);
    for (let j = 0; j < 2; j++) for (let i = 0; i < nx; i++) { const k = V[(i * 2 + j * 5 + o) % 9], x = -L / 2 + (i + 0.5) * cw, T = crate(f, x, j ? 0.6 : 0.36, j ? -0.13 : 0.27, cw - 0.04, 0.15, 0.4, 0.42); heap(T, k, cw - 0.07, 0.38, k === 'chou' || k === 'courge' ? 0.05 : 0.07, k === 'orange' ? 1 : k === 'chou' ? 0.98 : 1.06); T.box('iron', 0, 0.128, 0.208, 0.16, 0.076, 0.006, '#1c1a18'); T.at('pr_tg_' + name[k], 'print', 0, 0.128, 0.2125, 0.15, 0.068, 1, W1); }
    row(f, -L / 2 + 0.05, L / 2 - 0.05, 0.973, -0.3, ['pot'], { run: 4 }); }
  // comptoir le long du mur : balance, caisse, bonbons ; grainetier derrière
  const cf = R.f(-m * 2.5, -0.85, m * Math.PI / 2), ch = woodCounter(cf, 2.3, 0.6, { col: P.col, style: 0, topCol: ess.table }); scales(cf, m * -0.45, ch, 0.02, 0); till(cf, m * 0.78, ch); { const x = m * 0.2; cf.k('jar', 'crystal', x, ch, 0.12, 1.3, '#dfe6e2'); cf.k('lid', 'brass', x, ch, 0.12, 1.3, '#b98a3a'); for (let i = 0; i < 12; i++) cf.k('globe', 'ceramic', x + 0.032 * Math.cos(i * 2.2), ch + 0.025 + i * 0.008, 0.12 + 0.032 * Math.sin(i * 2.2), 0.034, ['#b3281c', '#d9a23a', '#2f7a5a', '#e8dcc0'][i % 4]); basketAt(cf, -m * 0.95, ch, 0, 0.36, 0.13, 0.36); for (let i = 0; i < 5; i++) bake1(cf, 'boule', -m * 0.95 + ((i % 3) - 1) * 0.1, ch + 0.09 + (i > 2 ? 0.05 : 0), i > 2 ? 0 : (i % 2) * 0.16 - 0.08, i, 0.72); }
  if (ctx.person) cf.act(0, 0.9, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
  { const f = R.f(-m * W / 2, -0.85, m * Math.PI / 2), w = 3.0, y = seedDrawers(f, w, 1.05, 6, 4, ess.dresser); shelves(f, w, [1.42, 1.78], 0.28, ess.dresser, { bays: 3, top: 2.12, y0: y, solid: false }); row(f, -w / 2 + 0.05, w / 2 - 0.05, y, 0.2, ['pot'], { run: 3 }); row(f, -w / 2 + 0.05, w / 2 - 0.05, 1.42, 0.18, ['sachet', 'boite', 'conserve'], { run: 5 }); row(f, -w / 2 + 0.05, w / 2 - 0.05, 1.78, 0.18, ['vin', 'boite'], { run: 5 }); }
  // vins : casier en croisillons, bouteilles debout, tonnelet
  { const f = R.f(m * W / 2, -0.75, -m * Math.PI / 2), w = 3.1, y = wineRack(f, w, 1.24, ess.dresser, { k: d.seed % 4 }); for (let i = 0; i < 13; i++) if (Math.abs(i - 6) > 1) wine(f, -1.4 + i * 0.233, y, 0.19, (i + d.seed) % 4, 1, 0); { const [x, z] = f.p(0, 0.02); R.put('barrel', 'wood', x, y + 0.17, z, X1, f.n, new THREE.Vector3().crossVectors(X1, f.n), 0.5, 0.42, 0.5, ess.table); for (const q of [0.06, 0.3]) R.put('hoop', 'iron', x + f.n.x * q * 0.9 + f.n.x * 0.0, y + 0.17, z + f.n.z * q * 0.9, X1, f.n, new THREE.Vector3().crossVectors(X1, f.n), 0.325, 0.025, 0.325, '#3a3632'); } sign(f, 'sign_vins', 0, 2.24, 1.6, 0.02); }
  // au-dessus : ail, saucissons et paniers pendus à une perche
  { const z = -1.72, x0 = m * 0.95, x1 = m * 3.25, y = 2.56; R.seg('wood', [x0, y, z], [x1, y, z], 0.032, ess.chair); for (const t of [0.1, 0.9]) R.seg('iron', [x0 + (x1 - x0) * t, y, z], [x0 + (x1 - x0) * t, 2.8, z], 0.008, '#1c1815'); const L = ['ail', 'sau0', 'sau1', 'sauR', 'sau2', 'ail', 'sau1', 'sau0', 'sauR', 'sau1', 'ail', 'sau2']; L.forEach((k, i) => R.f(x0 + ((x1 - x0) * (i + 0.5)) / L.length, z, (r() - 0.5) * 0.6).k(k, 'rind', 0, y - 0.01, 0, k === 'ail' ? 1.1 : 1.3, nu(R))); }
  // premier plan : panier de noix et cagette au sol
  { const f = R.f(-m * 1.28, 0.42, m * 0.35); const T = crate(f, 0, 0, 0, 0.62, 0.28, 0.42, 0, 0, '#b98f58'); T.box('linen', 0, 0.2, 0, 0.58, 0.01, 0.38, '#d8cbb0'); heap(T, 'noix', 0.56, 0.36, 0.21, 1.25); f.sub(-m * 0.05, -0.5, 0.1); const T2 = crate(f, -m * 0.08, 0, -0.5, 0.62, 0.2, 0.42, 0, 0.15); heap(T2, 'pomme1', 0.58, 0.38, 0.12, 1.08); f.solid(0, -0.25, 0.7, 0.98); tag(f, 'e0', -m * 0.08, 0.215, -0.28, 0.95); }
  framed(R.f(-m * W / 2, 1.35, m * Math.PI / 2), 'ard_e', 0, 1.72, 0.95, ess.chair); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const f = R.f(s * 2.25 + (i - 0.5) * 1.2, D / 2 + 0.02, Math.PI); basketAt(f, 0, 0.45, 0, 0.46, 0.13, 0.24); for (let k = 0; k < 5; k++) f.k(i ? 'orange' : 'pomme0', i ? 'rind' : 'ceramic', -0.16 + k * 0.08, 0.545, (k % 2) * 0.05, 1, nu(R)); }   // vitrine
  festoon(R, [-W / 2 + 0.1, 2.62, D / 2 - 0.06], [W / 2 - 0.1, 2.62, D / 2 - 0.06], 6); for (const [x, z] of [[-2.4, -0.85], [0.62, -0.1], [2.6, -0.4]]) lamp(R, m * x, z, 2.2, (d.seed >>> 3) % 3, P.lamp, 1.2);
  R.light(m * 0.6, 2.05, 0.55, WARM2, 7.5); R.light(-m * 1.4, 2.0, -D / 2 + 1.35, WARM2, 6); R.light(m * 1.9, 2.0, -D / 2 + 1.35, WARM2, 6); R.light(-m * 2.9, 1.95, -0.2, WARM2, 4); R.light(m * 3.0, 1.95, 0.1, WARM2, 4);
  R.name = SHOP_LABEL[1]; return R;
}

/** S09, lot 2 : souvenirs : luges, cloches et peluches au fond, présentoir rond de boules à neige au milieu */
function souvenirs(d, ctx) {
  const R = new Room(d.seed, 7.6, 6.0, 2.9), { W, D } = R, r = R.r; r(); R.mx = (d.seed >>> 2) & 1 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'boutique';
  const ess = R.pick(ESSENCES), wallc = R.pick(LIMES), P = [{ mur: '#c99c62', acc: '#8a2a20', sol: '#a87f54', tapis: ['#8a2a20', '#e2d3b0'], lamp: '#8a2a20' }, { mur: '#b98a58', acc: '#2f5244', sol: '#96724a', tapis: ['#2f5244', '#ddd0b0'], lamp: '#2f5244' }, { mur: '#d2ab74', acc: '#2c4a66', sol: '#b08a5e', tapis: ['#2c4a66', '#e0d3b4'], lamp: '#b99b62' }][(d.seed >>> 3) % 3], F = '#6a4428';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: wallc }, floor: { kind: 'boards', col: P.sol }, frame: F, fmat: 'wood', sill: 'wood', sillCol: P.mur, ceilMat: 'beam', ceil: dk(ess.joist, 1.15) });
  beams(R, ess, null, { step: 0.75 }); boards(R, 'S', 0, R.H, P.mur, { bw: 0.17 }); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.0, P.mur, { ops, bw: 0.17 }); const S = R.f(0, -D / 2, 0);
  // luges pendues sur panneau peint
  { const f = S.sub(-m * 2.38, 0.02), w = 2.5; f.box('wood', 0, 1.6, 0.012, w, 1.34, 0.024, P.acc); for (const s of [-1, 1]) { f.box('wood', s * w / 2, 1.6, 0.02, 0.06, 1.4, 0.04, P.mur); f.box('wood', 0, 1.6 + s * 0.67, 0.02, w + 0.06, 0.06, 0.04, P.mur); } for (let i = 0; i < 4; i++) { const x = -0.93 + i * 0.62, s = [1.12, 1.0, 1.12, 0.9][(i + d.seed) % 4]; f.box('brass', x, 1.62 + 0.42 * s, 0.1, 0.4 * s, 0.018, 0.018, '#b98a3a'); f.at('luge', 'wood', x, 1.6 - 0.49 * s, 0.05, s, s, s, R.jit(i % 2 ? '#ffffff' : '#c9a288', 0.16)); } sign(f, 'sign_souvenir', 0, 2.48, 1.9, 0.02); }
  // cloches à leur poutre, bonnets sur la console dessous
  { const f = S.sub(-m * 0.02, 0.3), w = 1.95; f.box('beam', 0, 2.42, 0, w + 0.1, 0.13, 0.13, ess.main); for (const s of [-1, 1]) f.box('beam', s * (w / 2 - 0.08), 2.42, -0.16, 0.1, 0.1, 0.28, ess.main); let x = -m * (w / 2 - 0.06); const n = 6, LC = ['#8a2a20', '#2f4a3c', '#4a3226', '#24405e'], o = d.seed % 4; for (let i = 0; i < n; i++) { const s = 2.0 - i * 0.2, k = 0.2 * s; x += m * k / 2; const g = f.sub(x, 0.02 + (i % 2) * 0.05, (r() - 0.5) * 0.2), y = 2.32 - (i % 2) * 0.05; g.box('iron', 0, y + 0.02, 0, 0.014, 0.09, 0.014, '#2a2521'); g.k('strap', 'fabric', 0, y, 0, s, LC[(i + o) % 4]); g.k('cowbell', 'brass', 0, y, 0, s, ['#c9a04c', '#a8763a', '#bd8f42'][i % 3]); x += m * (k / 2 + 0.008); }
    const c = S.sub(-m * 0.02, 0.24); c.box('wood', 0, 0.42, 0, 1.9, 0.8, 0.44, dk(P.mur, 0.75), true); c.box('wood', 0, 0.84, 0.01, 1.98, 0.04, 0.5, P.mur); for (let i = 0; i < 3; i++) { c.box('wood', -0.62 + i * 0.62, 0.44, 0.222, 0.58, 0.66, 0.022, R.jit(P.mur, 0.12)); c.k('knob', 'brass', -0.62 + i * 0.62, 0.6, 0.235, 0.03, '#b98a3a'); } for (let i = 0; i < 6; i++) c.sub(-0.78 + i * 0.31, 0.04, (r() - 0.5) * 0.4).k('beanie', 'plush', 0, 0.86, 0, 1.12, R.jit(['#9c3026', '#2f5a78', '#c9963a', '#3f6a52', '#7a4a6a', '#8a8f94'][(i + d.seed) % 6], 0.12)); }
  // peluches
  { const w = 2.45, f = S.sub(m * 2.42, 0.035), ys = [0.42, 0.9, 1.38], top = shelves(f, w, ys, 0.38, P.acc, { bays: 2, top: 1.86, dark: 0.5 }), bw = w / 2, o = d.seed % 4; ys.forEach((y, j) => { for (let b = 0; b < 2; b++) for (let i = 0; i < 4; i++) plushie(f, j + b + o + (i % 2) * 2, -w / 2 + b * bw + 0.17 + i * (bw - 0.34) / 3, y, 0.22, (j ? 1.12 : 1.2) * (0.95 + r() * 0.1), (r() - 0.5) * 0.5); }); for (let i = 0; i < 4; i++) plushie(f, i + o + 1, -w / 2 + 0.32 + i * 0.6, top + 0.036, 0.22, 1.62, (r() - 0.5) * 0.4); }
  // comptoir
  const cf = R.f(-m * 2.35, -D / 2 + 1.45), ch = woodCounter(cf, 2.1, 0.6, { col: P.acc, style: 0, topCol: ess.table, h: 0.96 }); till(cf, m * 0.62, ch); for (let i = 0; i < 4; i++) snowGlobe(cf, -m * (0.82 - i * 0.17), ch, 0.08 * (i % 2), 1.25, ['#6a3a20', '#3a2418'][i % 2], i); { const g = cf.sub(m * 0.02, 0.12); for (let i = 0; i < 4; i++) { const s = 0.62 - i * 0.05; g.k('cowbell', 'brass', -0.17 + i * 0.12, ch + 0.52 * s - 0.004, 0, s, i % 2 ? '#a8763a' : '#c9a04c'); } }
  if (ctx.person) cf.act(0, 0.9, 'Appeler ' + ctx.person.name + ' au comptoir', () => ctx.talk(), { r: 1.4, key: 'talk' });
  // présentoir rond : boules à neige, tasses
  { const f = R.f(m * 0.3, -0.05); f.at('round', 'fabric', 0, 0.006, 0, 2.7, 0.012, 2.7, P.tapis[0]); f.at('round', 'linen', 0, 0.0085, 0, 2.5, 0.012, 2.5, P.tapis[1]); f.at('round', 'fabric', 0, 0.011, 0, 2.36, 0.012, 2.36, P.tapis[0]); f.at('round', 'wood', 0, 0.3, 0, 0.9, 0.58, 0.9, dk(P.mur, 0.62)); f.solid(0, 0, 1.16, 1.16); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; f.sub(Math.sin(a) * 0.455, Math.cos(a) * 0.455, a).box('wood', 0, 0.31, 0, 0.165, 0.54, 0.024, R.jit(P.mur, 0.18)); } const tier = (y, w) => { f.at('round', 'wood', 0, y - 0.02, 0, w, 0.04, w, ess.table); f.at('hoop', 'brass', 0, y - 0.02, 0, w + 0.004, 0.012, w + 0.004, '#b98a3a'); }; tier(0.62, 1.24); tier(0.86, 0.84); tier(1.08, 0.46); f.at('round', 'wood', 0, 0.74, 0, 0.6, 0.2, 0.6, dk(P.mur, 0.8)); f.at('round', 'wood', 0, 0.96, 0, 0.3, 0.2, 0.3, dk(P.mur, 0.8)); const B = ['#6a3a20', P.acc, '#c9a24a', '#3a2418'];
    snowGlobe(f, 0, 1.08, 0, 2.9, '#5a3420', -m * 0.1); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.2; snowGlobe(f, Math.sin(a) * 0.315, 0.86, Math.cos(a) * 0.315, 1.6, B[i % 4], a); } for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; if (i % 2) snowGlobe(f, Math.sin(a) * 0.5, 0.62, Math.cos(a) * 0.5, 1.3, B[(i >> 1) % 4], a); else f.sub(Math.sin(a) * 0.5, Math.cos(a) * 0.5, a + 1.2).k('mug', 'ceramic', 0, 0.62, 0, 1.12, ['#9c3026', '#e4dcc8', '#2f5a78', '#c9963a'][(i >> 1) % 4]); } tag(f, 's3', 0.04, 0.62, 0.6, 1.1); }
  // premier plan : grand ours sur sa luge, tourniquet de cartes
  { const f = R.f(-m * 1.5, -0.05, m * 0.7), [x, z] = f.p(0, -0.42); R.put('luge', 'wood', x, 0.03, z, f.u.clone().negate(), f.n, Y1, 1.05, 1.05, 1.05, W1); bigPlush(f, 1 + (d.seed >>> 6) % 2, 0, 0.255, -0.08, 2.3, 0.05); plushie(f, (d.seed % 2) * 3, 0.02, 0.255, 0.29, 1.05, 0.3); f.solid(0, 0.05, 0.5, 1.05); }
  cardRack(R.f(m * 1.68, 0.12, 0.3), d.seed % 6);
  // murs
  { const f = R.f(m * W / 2, -0.6, -m * Math.PI / 2), w = 2.4, ys = [1.2, 1.62]; shelves(f, w, ys, 0.28, P.mur, { bays: 2, top: 2.02, y0: 1.06, solid: false }); for (let i = 0; i < 9; i++) f.sub(-1.04 + i * 0.26, 0.16, i).k('mug', 'ceramic', 0, 1.2, 0, 1.15, R.pick(['#9c3026', '#e4dcc8', '#2f5a78', '#c9963a', '#3f6a52'])); for (let i = 0; i < 8; i++) f.sub(-1.0 + i * 0.285, 0.15, (r() - 0.5) * 0.5).k('beanie', 'plush', 0, 1.62, 0, 1.0, R.jit(R.pick(['#9c3026', '#2f5a78', '#c9963a', '#3f6a52', '#8a8f94']), 0.1)); }
  { const f = R.f(-m * W / 2, -0.35, m * Math.PI / 2); framed(f, 'poster' + (d.seed % 3), -0.5, 1.72, 0.96, ess.chair); framed(f, 'poster' + ((d.seed + 1) % 3), 0.42, 1.72, 0.96, ess.chair); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) plushie(R.f(s * 2.1 + (i - 1) * 0.6, D / 2 + 0.02, Math.PI), i + (s > 0 ? 1 : 0), 0, 0.45, 0, 1.05, 0);   // vitrine
  festoon(R, [-W / 2 + 0.1, 2.62, D / 2 - 0.06], [W / 2 - 0.1, 2.62, D / 2 - 0.06], 6); for (const [x, z] of [[-2.3, -1.2], [0.3, -0.05], [2.3, -1.2]]) lamp(R, m * x, z, 2.42, (d.seed >>> 2) % 3, P.lamp, 1.1, 0.55);
  R.light(m * 0.2, 2.2, 0.95, WARM2, 7.5); R.light(-m * 2.2, 2.0, -D / 2 + 1.35, WARM2, 6); R.light(m * 2.3, 2.0, -D / 2 + 1.35, WARM2, 6); R.light(0, 1.9, -D / 2 + 1.2, WARM2, 4); R.light(-m * 2.4, 2.0, 0.6, WARM2, 3.5);
  R.name = SHOP_LABEL[6]; return R;
}

/** S09, lot 2 : local à skis : clair et pratique ; râteliers, séchoir à chaussures, banc, établi de fartage */
function skiroom(d, ctx) {
  const R = new Room(d.seed, 7.2, 5.2, 2.45), r = R.r, m = r() < 0.5 ? 1 : -1, { W, D } = R; R.cosy = true; R.mood = 'pratique';
  const P = R.pick([{ bois: '#d4b17e', acc: '#2f5a78', sol: ['#8f8e8a', '#86857f', '#999892'] }, { bois: '#c9a26c', acc: '#8a3a2a', sol: ['#9a948a', '#908a80', '#a49e94'] }, { bois: '#dcbc8c', acc: '#3f6a58', sol: ['#858a8c', '#7c8183', '#8f9496'] }, { bois: '#cfa974', acc: '#b9862f', sol: ['#94918c', '#8a8782', '#9e9b96'] }]), F = dk(P.bois, 0.55), wc = R.pick(['#f1ebdf', '#efe9dc', '#f3ede2']);
  const door = entry(R, 'N', m * (W / 2 - 1.2), ctx, 1.0, { col: P.acc, frame: F, glass: true }), win = (u, w) => ({ side: 'N', u: -m * u, w, v0: 1.7, v1: 2.25, kind: 'win', frame: F, fmat: 'wood', sill: 'wood', sillCol: P.bois }), ops = [door, win(1.0, 1.4), win(2.7, 1.0)]; R.spawn.yaw = Math.PI + m * 0.42;   // on entre tourné vers le séchoir et l'établi
  shell(R, { wall: { mat: 'plaster', col: wc }, floor: { kind: 'none' }, ops, ceilMat: 'plaster', ceil: '#d6cdbd' }); R.win = { x: -m * 1.0, y: 1.95, z: D / 2, w: 2.4, h: 0.55 }; pavers(R, 0.6, 0.6, P.sol, '#5a5854', { off: 0, jit: 0.07 }); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.1, P.bois, { ops, bw: 0.3 }); for (let i = 0; i < 4; i++) R.box('wood', 0, R.H - 0.05, -D / 2 + 0.65 + i * 1.3, W, 0.1, 0.12, P.bois);
  matRug(R.f(m * (W / 2 - 1.2), D / 2 - 0.72), 1.5, 1.05, '#3a3b3d', '#55565a');
  const S = R.f(0, -D / 2), tints = ['#ffffff', '#f3b8a8', '#a9cbe8', '#f4d98a', '#b7dcc0', '#ffffff', '#d9c2e6']; let nk = 0;
  const pair = (f, x, y, z, i) => { const k = (i * 5 + (d.seed % 8)) % 8, tn = [0, 4, 6].includes(k) ? R.pick(tints) : R.jit('#ffffff', 0.1); skiPair(f, x, y, z, 1.52 + r() * 0.24, k, tn, -0.06, { bcol: R.pick(['#23262b', '#23262b', '#d9d5ca', '#8a2a20']) }); };
  /** râtelier : panneau de bouleau, bac égouttoir, traverse à encoches, numéros */
  const rack = (f, L, n) => { f.box('wood', 0, 1.1, 0.012, L, 1.86, 0.02, R.jit(P.bois, 0.06)); f.box('wood', 0, 0.07, 0.2, L, 0.14, 0.4, dk(P.bois, 0.85)); f.box('iron', 0, 0.145, 0.2, L - 0.06, 0.012, 0.34, '#3a3c3e'); for (const y of [1.3, 0.62]) f.box('wood', 0, y, 0.07, L, 0.08, 0.05, P.acc); f.box('wood', 0, 2.05, 0.1, L + 0.04, 0.03, 0.2, dk(P.bois, 1.05)); const st = L / n; for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * st; print(f, 'num' + (nk % 12), x, 1.95, 0.0235, 0.1, 0.074); nk++; f.box('iron', x + st / 2 - 0.004, 1.3, 0.13, 0.02, 0.02, 0.12, '#3a3c3e'); if (r() < 0.9) { pair(f, x - 0.035, 0.155, 0.215, nk + i); if (r() < 0.75) poles(f, x + st * 0.36, 0.155, 0.2, 1.16, R.pick(['#2a2c30', '#a83024', '#c9c4b8', '#2f5a78'])); } } f.solid(0, 0.2, L, 0.42); };
  rack(S.sub(m * 2.12, 0), 2.7, 7); rack(S.sub(-m * 2.62, 0), 1.75, 4); sign(S, 'sign_skis', m * 2.12, 2.22, 1.25, 0.01);
  // séchoir : panneau, tuyaux d'air tiède, chaussures renversées, bac
  { const f = S.sub(-m * 0.5, 0), w = 2.3, n = 5, o = d.seed % 9; f.box('wood', 0, 1.02, 0.03, w, 1.9, 0.05, dk(P.bois, 0.62)); for (const s of [-1, 1]) f.box('wood', s * (w / 2), 1.02, 0.06, 0.06, 1.96, 0.1, P.bois); f.box('wood', 0, 2.0, 0.07, w + 0.06, 0.06, 0.12, P.bois); f.box('steel', 0, 0.1, 0.22, w - 0.02, 0.2, 0.42, '#a9a8a2'); f.box('iron', 0, 0.206, 0.22, w - 0.1, 0.012, 0.34, '#3a3c3e'); for (let j = 0; j < 3; j++) { const y = 0.4 + j * 0.54; f.box('steel', 0, y, 0.085, w - 0.08, 0.1, 0.07, '#b9b8b2'); f.box('lit', 0, y - 0.056, 0.1, w - 0.16, 0.006, 0.02, glow(3.4, 1.5, 0.45)); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.25 + i * (w - 0.5) / (n - 1); if (r() < 0.1) { for (const s of [-1, 1]) f.k('dryer', 'steel', x + s * 0.068, y + 0.01, 0.1, 1.15, '#c4c3bc'); continue; } const v = VESTES[(i * 2 + j * 3 + o) % 9]; for (const s of [-1, 1]) f.k('dryer', 'steel', x + s * 0.068, y + 0.0, 0.1, 0.9, '#c4c3bc'); bootUp(f, x, y + 0.36, 0.15, v[0], v[1], 2.86); } } sign(f, 'sign_sechage', 0, 2.22, 1.5, 0.01); f.solid(0, 0.24, w + 0.06, 0.48); }
  // établi de fartage au premier plan : ski serré, fer, pains de fart, copeaux
  { const f = R.f(m * 0.42, 0.28, m * 0.42), L = 1.75, h = 0.86; f.box('wood', 0, h - 0.03, 0, L, 0.06, 0.56, P.bois); for (const sx of [-1, 1]) { for (const sz of [-1, 1]) f.box('wood', sx * (L / 2 - 0.12), (h - 0.06) / 2, sz * 0.2, 0.08, h - 0.06, 0.08, dk(P.bois, 0.85)); f.box('wood', sx * (L / 2 - 0.12), 0.24, 0, 0.05, 0.07, 0.36, dk(P.bois, 0.8)); } f.box('wood', 0, 0.27, 0, L - 0.2, 0.03, 0.42, dk(P.bois, 0.95)); f.solid(0, 0, L, 0.58);
    for (const s of [-1, 1]) { f.box('iron', s * 0.5, h + 0.06, -0.04, 0.09, 0.12, 0.12, P.acc); f.box('steel', s * 0.5, h + 0.125, -0.04, 0.12, 0.02, 0.06, '#a8a49a'); f.rod('steel', s * 0.5, h + 0.06, 0.04, 0.12, 0.014, '#b9b6ae'); } { const [x, z] = f.p(-0.84, -0.04); R.put('ski' + (2 + (d.seed % 6)), 'ski', x, h + 0.137, z, f.n.clone().negate(), f.u, Y1, 0.115, 1.68, 1, W1); }
    // fer à farter
    { const g = f.sub(-0.1, -0.03, 0.5); g.box('steel', 0, h + 0.168, 0, 0.1, 0.022, 0.15, '#cfccc4'); g.box('plastic', 0, h + 0.205, 0, 0.085, 0.05, 0.125, P.acc); g.box('plastic', 0, h + 0.275, 0.0, 0.03, 0.03, 0.14, '#1f2124'); for (const s of [-1, 1]) g.box('plastic', 0, h + 0.25, s * 0.055, 0.026, 0.06, 0.022, '#1f2124'); g.at('disc', 'lit', 0, h + 0.232, 0.05, 0.012, 0.004, 0.012, glow(4, 0.8, 0.2)); const [a, b] = g.p(0, -0.07); R.seg('plastic', [a, h + 0.27, b], [a - 0.05, h + 0.02, b - 0.14], 0.009, '#1f2124'); }
    const WX = ['#c23a2a', '#2f7a5a', '#e0b23a', '#2f5f9a', '#7a3a6a', '#d9772a']; for (let i = 0; i < 6; i++) { const g = f.sub(0.28 + (i % 3) * 0.13, 0.16 + ((i / 3) | 0) * 0.07, (r() - 0.5) * 0.3); g.at('fartage', 'ceramic', 0, h, 0, 1, 1, 1, WX[i]); } for (let i = 0; i < 40; i++) { const g = f.sub(-0.75 + r() * 1.2, 0.1 + r() * 0.16, r() * 6); g.box('linen', 0, h + 0.003 + r() * 0.004, 0, 0.012 + r() * 0.02, 0.003, 0.006, WX[(d.seed + (i % 5 ? 0 : 2)) % 6]); }
    f.sub(-0.52, 0.18, 0.4).box('plastic', 0, h + 0.008, 0, 0.2, 0.006, 0.07, '#d9e2e4'); f.at('rod', 'wood', -0.28, h + 0.03, 0.2, 0.16, 0.05, 0.05, '#a8743e'); for (let i = 0; i < 5; i++) f.at('disc', 'linen', -0.34 + i * 0.03, h + 0.012, 0.2, 0.026, 0.03, 0.05, '#c9b48a'); basketAt(f, -0.45, 0.285, 0, 0.44, 0.17, 0.32); for (let i = 0; i < 4; i++) f.sub(-0.55 + i * 0.07, 0, i).k('fold', 'linen', 0, 0.36 + i * 0.022, 0, 0.72, R.jit('#cfc4ae', 0.2)); boots2(f, 0.3, 0.285, 0, '#e4ded0', '#2f5a78', 0.4); lightBar(R, m * 0.42, 0.28, 2.12, 1.5, true, P.bois, 0.9); }
  sign(R.f(-m * W / 2, -0.75, m * Math.PI / 2), 'sign_fart', 0, 1.98, 1.1, 0.01); { const f = R.f(-m * W / 2, -0.75, m * Math.PI / 2); f.box('wood', 0, 1.5, 0.018, 2.0, 0.62, 0.024, P.acc); f.box('wood', 0, 1.2, 0.1, 2.04, 0.03, 0.2, P.bois); for (let i = 0; i < 12; i++) f.at('fartage', 'ceramic', -0.88 + i * 0.16, 1.216, 0.1, 1, 1.3, 1, ['#c23a2a', '#2f7a5a', '#e0b23a', '#2f5f9a', '#7a3a6a', '#d9772a'][(i + d.seed) % 6]); for (let i = 0; i < 6; i++) { const x = -0.8 + i * 0.32; if (i % 2) { f.box('steel', x, 1.6, 0.036, 0.22, 0.05, 0.006, '#b9b6ae'); f.box('wood', x, 1.6, 0.045, 0.1, 0.03, 0.02, '#a8743e'); } else { f.at('post', 'wood', x, 1.46, 0.045, 0.034, 0.16, 0.03, '#a8743e'); f.box('linen', x, 1.66, 0.05, 0.15, 0.07, 0.03, '#b9a47a'); } } }
  // banc, crochets, casques et gants
  { const f = R.f(m * 1.75, -1.02, m * 0.04); f.box('wood', 0, 0.44, 0, 1.6, 0.05, 0.38, P.bois, true); for (const s of [-1, 1]) f.box('wood', s * 0.66, 0.21, 0, 0.06, 0.42, 0.34, dk(P.bois, 0.8)); f.box('wood', 0, 0.16, 0, 1.3, 0.05, 0.05, dk(P.bois, 0.8)); const v = VESTES[(d.seed >>> 2) % 9], u = VESTES[(d.seed >>> 4) % 9]; boots2(f, m * 0.42, 0.465, 0, v[0], v[1], 0.2); boots2(f, -m * 0.1, 0, 0.36, u[0], u[1], -0.2); helmet(f, -m * 0.5, 0.465, 0, u[1], v[0], '#c8702a', 0.35); for (const s of [-1, 1]) f.sub(s * 0.06 - m * 0.12, 0.02, s * 0.5).at('pillow', 'nylon', 0, 0.485, 0, 0.1, 0.05, 0.2, u[0]); }
  { const f = R.f(m * W / 2, -1.05, -m * Math.PI / 2); f.box('wood', 0, 1.72, 0.02, 2.2, 0.12, 0.03, P.acc); f.box('wood', 0, 1.98, 0.15, 2.2, 0.03, 0.3, P.bois); for (let i = 0; i < 6; i++) { const v = VESTES[(i * 2 + d.seed) % 9]; f.box('brass', -0.9 + i * 0.36, 1.7, 0.07, 0.02, 0.02, 0.09, '#b98a3a'); if (i % 2 === 0) jacketNear(f, -0.9 + i * 0.36, 1.55, 0.16, v, (r() - 0.5) * 0.3); helmet(f, -0.9 + i * 0.36, 1.995, 0.16, v[0], i % 2 ? v[1] : null, '#2a6a7a', (r() - 0.5) * 0.6); } }
  { const f = R.f(-m * (W / 2 - 0.24), 1.35, m * Math.PI / 2), n = 4; for (let i = 0; i < n; i++) { const x = -0.7 + i * 0.46; f.box('wood', x, 0.95, 0, 0.45, 1.9, 0.44, dk(P.bois, 0.7)); f.box('wood', x, 0.96, 0.226, 0.42, 1.8, 0.022, R.jit(i % 2 ? P.bois : P.acc, 0.08)); print(f, 'num' + i, x, 1.62, 0.2385, 0.12, 0.088); f.k('knob', 'brass', x + 0.15, 1.0, 0.236, 0.024, '#b98a3a'); for (let k = 0; k < 3; k++) f.box('iron', x, 0.3 + k * 0.035, 0.238, 0.2, 0.01, 0.003, '#2a2826'); } f.solid(-0.01, 0, 1.86, 0.48); framed(R.f(-m * 0.1, D / 2, Math.PI), 'regles', 0, 1.5, 0.8, F); }
  lightBar(R, m * 1.9, -1.35, 2.18, 1.7, true, P.bois); lightBar(R, -m * 1.4, -1.35, 2.18, 1.7, true, P.bois);
  R.light(m * 1.9, 1.5, -0.7, CLAIR, 6); R.light(-m * 1.2, 1.5, -0.7, CLAIR, 6.3); R.light(m * 0.42, 1.55, 0.85, CLAIR, 4.5); R.light(-m * 2.7, 1.7, 0.4, CLAIR, 3.5); R.light(m * 2.9, 1.72, 0.9, CLAIR, 3);
  R.name = 'Local à skis'; return R;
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

function boutique(d, ctx) { return d.q && d.q.k === 8 ? pharmacie(d, ctx) : souvenirs(d, ctx); }

/** S09 : office de tourisme : grand plan des pistes peint d'après le domaine, maquette en relief, dépliants, comptoir */
function tourist(d, ctx) {
  const R = new Room(d.seed, 8.0, 6.0, 2.8), { W, D, H } = R, r = R.r; R.mx = r() < 0.5 ? 1 : -1; const m = R.mx; R.cosy = true; R.mood = 'accueil'; imat('plan'); paintPlan();   // la matière d'abord : c'est elle qui crée la toile du plan
  const ess = R.pick(ESSENCES), fete = R.pick(FETES), P = R.pick([{ wall: '#e8dabc', wood: '#c09058', sol: ['#a89c8a', '#9a8f80', '#b3a692'], cuir: '#8a4a2a', tapis: ['#7a3226', '#d8c49a'] }, { wall: '#dfd8c8', wood: '#a87a48', sol: ['#8d8f8c', '#7d807e', '#999a94'], cuir: '#3f5a68', tapis: ['#34506a', '#dccba4'] }, { wall: '#e6d3b2', wood: '#b57f4a', sol: ['#b09a82', '#a28c74', '#bda890'], cuir: '#4d5f50', tapis: ['#48594c', '#d6cbb0'] }]), F = '#6a4a30';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: P.wall }, floor: { kind: 'none' }, frame: F, fmat: 'wood', sill: 'wood', sillCol: P.wood, ceilMat: 'wood', ceil: dk(P.wood, 0.7) });
  pavers(R, 0.9, 0.62, P.sol, '#6a6258', { jit: 0.1 }); slatCeil(R, dk(P.wood, 0.95), 0.2); for (let i = 0; i < 4; i++) R.box('beam', 0, H - 0.09, -D / 2 + 0.7 + i * 1.5, W, 0.15, 0.16, dk(ess.main, 0.95)); for (const s of ['E', 'W', 'N']) wainscot(R, s, 1.0, P.wood, { ops }); boards(R, 'S', 0, H, dk(P.wood, 0.9), { bw: 0.16 });
  // plan des pistes : panneau encadré, lampes de tableau
  const S = R.f(0, -D / 2), pw = 5.0, ph = pw * (PLAN.pano[3] * PLAN.h) / PLAN.w, px = -m * 1.15, py = 1.62; S.box('wood', px, py, 0.05, pw + 0.18, ph + 0.18, 0.06, ess.main); S.box('wood', px, py, 0.075, pw + 0.05, ph + 0.05, 0.03, dk(ess.main, 0.6)); S.at('planPano', 'plan', px, py, 0.092, pw, ph, 1, '#dcdcdc');
  for (const s of [-1, 0, 1]) { const x = px + s * 1.7; S.box('brass', x, py + ph / 2 + 0.15, 0.17, 0.02, 0.02, 0.26, '#b98a3a'); S.rod('brass', x, py + ph / 2 + 0.15, 0.31, 0.62, 0.05, '#b98a3a'); S.box('lit', x, py + ph / 2 + 0.122, 0.31, 0.56, 0.01, 0.02, LEDW); } S.solid(px, 0.04, pw, 0.1);
  // comptoir d'accueil
  const cf = R.f(m * 2.35, -D / 2 + 1.55, -m * 0.0), ch = woodCounter(cf, 2.5, 0.68, { col: P.wood, style: 1 + (d.seed % 2), topCol: ess.table, h: 1.02 }); till(cf, m * 0.75, ch); for (let i = 0; i < 4; i++) { cf.tilt('box', 'wood', -m * 0.85 + i * 0.15, ch + 0.07, 0.12, 0.135, 0.14, 0.05, -0.2, dk(P.wood, 0.7)); print(cf, 'leaf' + ((i * 2 + d.seed) % 8), -m * 0.85 + i * 0.15, ch + 0.15, 0.13, 0.12, 0.2, -0.2); } cf.k('vase', 'ceramic', -m * 0.05, ch, -0.05, 0.95, R.pick(['#4f6a72', '#8a5a34', '#cfc3aa'])); { const [x, z] = cf.p(-m * 0.05, -0.05); for (let i = 0; i < 8; i++) sprig(R, x, ch + 0.18, z, new THREE.Vector3(Math.sin(i * 2.4) * 0.6, 1, Math.cos(i * 2.4) * 0.6), 0.3, R.jit('#2c573a', 0.3), 0.9, Z1); }
  sign(R.f(m * 2.35, -D / 2, 0), 'sign_accueil', m * 0.2, 2.3, 1.5, 0.03); R.act(m * 2.0, -D / 2 + 2.45, 'Appeler ' + (ctx.person ? ctx.person.name : ''), () => ctx.talk(), { r: 1.4, key: 'talk' }); if (!ctx.person) R.acts.pop();
  { const f = S.sub(m * 2.75, 0); woodShelves(f, 2.0, [0.5, 0.95, 1.4], 0.3, P.wood, { bays: 2, top: 1.84, led: LEDW }); for (const [j, y] of [0.5, 0.95, 1.4].entries()) { let x = -0.92; while (x < 0.86) { const w = 0.03 + r() * 0.03, h = 0.24 + r() * 0.08; if (Math.abs(x) > 0.05 && r() < 0.85) f.box('fabric', x + w / 2, y + h / 2, 0.16, w, h, 0.2, R.pick(['#7a2a24', '#34506a', '#48594c', '#c9a24a', '#d8cbb0', '#5a3a22'])); else if (r() < 0.4) f.k('globe', 'ceramic', x + 0.05, y + 0.06, 0.16, 0.12, '#cfe0ea'); x += w + 0.006 + (j === 1 && r() < 0.1 ? 0.14 : 0); } } }
  // présentoir de dépliants, tourné vers l'entrée
  { const f = R.f(-m * 2.82, -0.95, m * 0.6), w = 0.98; for (const s of [-1, 1]) f.box('wood', s * w / 2, 0.86, 0, 0.035, 1.72, 0.36, dk(P.wood, 0.85)); f.box('wood', 0, 0.9, -0.12, w, 1.62, 0.02, dk(P.wood, 0.6)); f.box('wood', 0, 0.06, 0, w, 0.1, 0.36, dk(P.wood, 0.7)); f.box('wood', 0, 1.73, 0, w + 0.08, 0.035, 0.4, P.wood); for (let j = 0; j < 5; j++) { const y = 0.24 + j * 0.3, z = 0.13 - j * 0.04; f.tilt('box', 'wood', 0, y + 0.02, z + 0.025, w - 0.04, 0.09, 0.014, -0.25, P.wood); for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.11 + i * 0.152; f.tilt('box', 'linen', x, y + 0.1, z - 0.014, 0.13, 0.215, 0.02, -0.25, '#efe7d4'); print(f, 'leaf' + ((i + j * 3 + d.seed) % 8), x, y + 0.1, z - 0.0025, 0.13, 0.215, -0.25); } } f.solid(0, 0, w + 0.05, 0.4); }
  // maquette du domaine en relief
  { const f = R.f(m * 0.75, 0.25, m * 0.1), hh = 0.72, w = 1.25, q = 1.02; f.box('wood', 0, hh, 0, w + 0.14, 0.12, q + 0.14, ess.main); f.box('wood', 0, hh + 0.06, 0, w + 0.04, 0.01, q + 0.04, dk(ess.main, 0.6)); f.solid(0, 0, w + 0.14, q + 0.14); for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.at('leg', 'wood', sx * (w / 2 - 0.02), 0, sz * (q / 2 - 0.02), 0.1, hh - 0.05, 0.1, dk(ess.main, 0.9)); f.at('relief', 'plan', 0, hh + 0.066, 0, w, 0.34, q, '#b4b8be'); f.at('reliefcut', 'wood', 0, hh + 0.066, 0, w, 0.34, q, P.wood); for (const s of [-1, 1]) { f.box('brass', 0, hh + 0.062, s * (q / 2 + 0.045), w + 0.12, 0.012, 0.012, '#b98a3a'); f.box('brass', s * (w / 2 + 0.045), hh + 0.062, 0, 0.012, 0.012, q + 0.12, '#b98a3a'); } }
  // coin d'attente près de la vitrine, tapis, petit sapin
  matRug(R.f(m * 0.75, 0.25, m * 0.1), 2.3, 1.9, P.tapis[0], P.tapis[1], { fringe: true }); armchair(R.f(m * (W / 2 - 0.62), 0.3, -m * 1.4), P.cuir, '#d6cbb4'); armchair(R.f(m * (W / 2 - 0.62), 1.5, -m * 1.7), P.cuir, null);
  xtree(R, -m * (W / 2 - 0.62), 1.35, 1.7, 0.5, fete, true); framed(R.f(-m * W / 2, -1.0, m * Math.PI / 2), 'poster' + (d.seed % 3), 0, 1.72, 0.95, ess.chair); framed(R.f(m * W / 2, -0.6, -m * Math.PI / 2), 'poster' + ((d.seed + 1) % 3), 0, 1.72, 0.95, ess.chair);
  const LC = R.pick(['#2f5a4c', '#7a2e24', '#b99b62']); for (const x of [-m * 1.5, m * 0.75, m * 2.9]) lamp(R, x, 0.1, 2.02, (d.seed >>> 1) % 3, LC, 1.15); festoon(R, [-W / 2 + 0.1, 2.58, D / 2 - 0.06], [W / 2 - 0.1, 2.58, D / 2 - 0.06], 5);
  R.light(m * 0.75, 1.92, 0.12, WARM2, 7); R.light(px, 2.4, -D / 2 + 1.35, WARM3, 6); R.light(m * 2.4, 1.9, -D / 2 + 2.0, WARM2, 5); R.light(-m * 1.7, 1.9, 0.2, WARM2, 4.5);
  R.name = SHOP_LABEL[11];
  return R;
}

/* S09, lot 3 : banque, agence, pharmacie, laverie. Côté et palette viennent de la graine (les deux agences diffèrent) */
const appel = (f, ctx, ou) => { if (ctx.person) f.act(0, 0.9, 'Appeler ' + ctx.person.name + ou, () => ctx.talk(), { r: 1.4, key: 'talk' }); };
const SERVICES = [{ mur: '#e8dcc4', bois: '#9a6a40', sol: ['#a89c8a', '#9a8f80', '#b3a692'], cuir: '#2f4a5c', tapis: ['#2f4558', '#d8c49a'] }, { mur: '#dfdccb', bois: '#b5814e', sol: ['#8f938e', '#80847f', '#9c9f98'], cuir: '#6a3424', tapis: ['#6a2f26', '#dccba4'] }, { mur: '#ead7b6', bois: '#7f5232', sol: ['#b39d84', '#a48e76', '#bfa98f'], cuir: '#41563f', tapis: ['#41563f', '#d6cbb0'] }];
/** coque commune de la banque et de l'agence : enduit, soubassement, dalles, lames et poutres */
function accueilShell(d, ctx) {
  const R = new Room(d.seed, 8.0, 6.0, 2.8), { W, D, H } = R, m = d.seed & 1 ? 1 : -1, P = SERVICES[d.seed % 3], ess = R.pick(ESSENCES); R.mx = m; R.cosy = true; R.mood = 'accueil';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: P.mur }, floor: { kind: 'none' }, frame: '#5f4028', fmat: 'wood', sill: 'wood', sillCol: P.bois, ceilMat: 'wood', ceil: dk(P.bois, 0.7) });
  pavers(R, 0.9, 0.62, P.sol, '#6a6258', { jit: 0.1 }); slatCeil(R, dk(P.bois, 1.0), 0.2); for (let i = 0; i < 4; i++) R.box('beam', 0, H - 0.09, -D / 2 + 0.7 + i * 1.5, W, 0.15, 0.16, dk(ess.main, 0.95)); for (const s of ['E', 'W', 'N', 'S']) { fondLames(R, s, 1.0, dk(P.bois, 0.4), ops); wainscot(R, s, 1.0, P.bois, { ops }); }
  return { R, W, D, H, m, P, ess };
}
/** banque : guichets vitrés à lampes vertes, porte de coffre, distributeur, coin d'attente */
function banque(d, ctx) {
  const { R, W, D, m, P, ess } = accueilShell(d, ctx), S = R.f(0, -D / 2), gf = R.f(m * 0.95, -D / 2 + 1.4); guichets(gf, 3.6, 3, P.bois, ess.table, d.seed % 3); appel(gf, ctx, ' au guichet');
  coffre(S, -m * 2.75, 1.22, 0.98); sign(gf, 'sign_banque', 0, 2.25, 1.5, -0.03); seedDrawers(R.f(m * 0.95, -D / 2 + 0.01), 3.2, 1.05, 10, 5, dk(P.bois, 1.05), 0.95); fauteuil(R.f(m * 0.35, -D / 2 + 0.78, 0.2), P.cuir); fauteuil(R.f(m * 1.75, -D / 2 + 0.78, -0.3), P.cuir);
  distributeur(R.f(-m * W / 2, -0.35, m * Math.PI / 2), dk(P.cuir, 1.05));
  // attente : deux fauteuils, guéridon, tapis
  matRug(R.f(m * 2.75, 0.95), 2.0, 2.3, P.tapis[0], P.tapis[1], { fringe: true }); armchair(R.f(m * (W / 2 - 0.62), 0.25, -m * 1.35), P.cuir, null); armchair(R.f(m * (W / 2 - 0.62), 1.65, -m * 1.75), P.cuir, '#d6cbb4'); { const t = R.f(m * 2.45, 0.95, 0.3); smallTable(t, 0.55, 0.55, 0.46, ess.table); for (let i = 0; i < 3; i++) print(t.sub(-0.1 + i * 0.1, 0.02 * i, 0.3 * i - 0.2), 'leaf' + ((d.seed + i) % 8), 0, 0.486 + i * 0.002, 0, 0.13, 0.22, -Math.PI / 2); }
  framed(R.f(m * W / 2, 0.95, -m * Math.PI / 2), 'poster' + (d.seed % 3), 0, 1.75, 0.95, ess.chair); framed(R.f(-m * W / 2, 1.2, m * Math.PI / 2), 'poster' + ((d.seed + 1) % 3), 0, 1.75, 0.95, ess.chair); { const f = R.f(-m * (W / 2 - 0.3), 1.2, m * Math.PI / 2); f.box('wood', 0, 0.44, 0, 1.2, 0.05, 0.4, ess.table); for (const s of [-1, 1]) f.box('wood', s * 0.5, 0.21, 0, 0.06, 0.42, 0.34, ess.chair); f.solid(0, 0, 1.2, 0.4); }
  pendule(R, S, 2.35, ctx.hour, ess.chair, -m * 1.6); const LC = R.pick(['#1f5a44', '#22384a', '#6a2f26']); for (const x of [-m * 1.6, m * 0.4, m * 2.55]) lamp(R, x, 0.35, 2.05, (d.seed >>> 1) % 3, LC, 1.1);
  R.light(m * 0.95, 1.7, -D / 2 + 1.15, WARM2, 4.5); R.light(m * 2.55, 1.9, 0.4, WARM2, 5.5); R.light(-m * 1.6, 1.9, -0.6, WARM3, 6.5); R.light(m * 0.4, 1.9, 0.5, WARM2, 5); R.name = SHOP_LABEL[10];
  return R;
}
/** agence immobilière : mur d'annonces éclairées, deux bureaux, maquette de chalet */
function agence(d, ctx) {
  const { R, W, D, m, P, ess } = accueilShell(d, ctx), S = R.f(0, -D / 2), k = d.seed % 6; annonces(S, m * 0.2, 1.62, 6, 2, 0.6, P.bois, k); sign(S, 'sign_agence', m * 0.2, 2.5, 1.5, 0.02);
  for (const s of [-1, 1]) { const x = m * (s * 1.65 - 0.25), f = R.f(x, -D / 2 + 1.5); bureau(f, P.bois, ess.table, k + s + 1); fauteuil(R.f(x, -D / 2 + 0.8, s * 0.15), P.cuir); strawChair(R.f(x - 0.32, -D / 2 + 2.3, Math.PI + 0.1), ess.chair); strawChair(R.f(x + 0.34, -D / 2 + 2.32, Math.PI - 0.12), ess.chair); }
  if (ctx.person) R.act(0, -D / 2 + 2.0, 'Appeler ' + ctx.person.name, () => ctx.talk(), { r: 1.4, key: 'talk' });
  maquette(R.f(-m * 2.35, 0.85, m * 0.5), P.bois, W1);
  { const f = R.f(m * W / 2, -1.2, -m * Math.PI / 2); woodShelves(f, 1.8, [0.3, 0.72, 1.14, 1.56], 0.32, P.bois, { bays: 2, top: 1.98, led: LEDW }); for (const [j, y] of [0.3, 0.72, 1.14, 1.56].entries()) for (const s of [0, 1]) if ((j + s + k) % 4) binders(f, -0.87 + s * 0.9, -0.05 + s * 0.9, y, 0.17, j + s * 2 + k); else f.k('vase', 'ceramic', -0.45 + s * 0.9, y, 0.17, 1, R.pick(['#4f6a72', '#8a5a34', '#cfc3aa'])); }
  matRug(R.f(m * 2.75, 1.1), 1.9, 1.7, P.tapis[0], P.tapis[1], { fringe: true }); armchair(R.f(m * (W / 2 - 0.62), 0.75, -m * 1.4), P.cuir, '#d6cbb4'); armchair(R.f(m * (W / 2 - 0.62), 1.85, -m * 1.8), P.cuir, null);
  framed(R.f(-m * W / 2, -0.9, m * Math.PI / 2), 'poster' + (d.seed % 3), 0, 1.75, 0.95, ess.chair); framed(R.f(m * W / 2, 1.3, -m * Math.PI / 2), 'poster' + ((d.seed + 1) % 3), 0, 1.75, 0.95, ess.chair);
  const LC = R.pick(['#2f5a4c', '#7a2e24', '#b99b62']); for (const x of [-m * 1.9, m * 1.4]) lamp(R, x, -D / 2 + 1.75, 2.0, (d.seed >>> 1) % 3, LC, 1.1); lamp(R, -m * 2.35, 0.85, 2.05, (d.seed >>> 1) % 3, LC, 1.1);
  R.light(-m * 1.9, 1.85, -D / 2 + 1.8, WARM2, 5); R.light(m * 1.4, 1.85, -D / 2 + 1.8, WARM2, 5); R.light(-m * 2.35, 1.9, 1.0, WARM2, 5.5); R.light(m * 0.2, 2.3, -D / 2 + 0.9, WARM3, 3.5); R.name = SHOP_LABEL[9];
  return R;
}
/** pharmacie : rayons peints, boîtes imprimées, bocaux d'apothicaire, croix verte */
function pharmacie(d, ctx) {
  const R = new Room(d.seed, 7.6, 6.0, 2.9), { W, D } = R, m = d.seed & 1 ? 1 : -1, r = R.r; R.mx = m; R.cosy = true; R.mood = 'pratique';
  const P = [{ mur: '#eee6d4', sol: ['#e6dfcf', '#c9d2c6'] }, { mur: '#ece8da', sol: ['#e4ddcc', '#c6b89e'] }, { mur: '#e4e6da', sol: ['#e9e2d2', '#b4c2b6'] }][d.seed % 3], F = '#5a4a38'; P.bois = R.pick(['#c09668', '#c9a878', '#b98a5a', '#d0ae84', '#a87c52']); P.vert = R.pick(['#4f7a62', '#2f6a58', '#3d6b4a', '#5f8272', '#2c5f66']); P.mur = R.jit(P.mur, 0.12);
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: P.mur }, floor: { kind: 'none' }, frame: F, fmat: 'wood', sill: 'wood', sillCol: P.bois, ceilMat: 'wood', ceil: '#cfc8b6' }); checker(R, 0.42, P.sol[0], P.sol[1], '#a89e8a'); slatCeil(R, '#e6dfce', 0.19); fondLames(R, 'N', 0.95, dk(P.vert, 0.4), ops); wainscot(R, 'N', 0.95, P.vert, { ops });
  // rayons : fond et deux côtés
  const ys = [0.22, 0.62, 1.02, 1.42, 1.82], back = R.f(0, -D / 2), bw = 6.2; woodShelves(back, bw, ys, 0.3, P.bois, { bays: 5, top: 2.2, dark: 0.8, led: LEDW }); for (let i = 0; i < 5; i++) for (const [j, y] of ys.entries()) { const x0 = -bw / 2 + (i * bw) / 5 + 0.05, x1 = x0 + bw / 5 - 0.1, t = (i * 2 + j * 3 + d.seed) % 7; if (j === 4 || t === 2) bocaux(back, x0, x1, y, 0.19, i + j, P.vert); else if (t === 5) flacons(back, x0, x1, y, 0.2); else boites(back, x0, x1, y, 0.27, i * 3 + j * 5, { stack: 0.3 }); }
  for (const s of [-1, 1]) { const f = R.f(s * W / 2, -0.55, -s * Math.PI / 2), w = 3.6; woodShelves(f, w, ys.slice(0, 4), 0.32, P.bois, { bays: 3, top: 1.86, dark: 0.8, led: LEDW }); for (let i = 0; i < 3; i++) for (const [j, y] of ys.slice(0, 4).entries()) { const x0 = -w / 2 + (i * w) / 3 + 0.05, x1 = x0 + w / 3 - 0.1, t = (i * 3 + j * 2 + (s > 0 ? 1 : 4) + d.seed) % 6; if (t === 1) flacons(f, x0, x1, y, 0.22); else if (t === 4) bocaux(f, x0, x1, y, 0.2, i, P.vert, 1.2); else boites(f, x0, x1, y, 0.29, i * 2 + j * 3 + (s > 0 ? 3 : 0), { stack: 0.32 }); } framed(R.f(s * W / 2, 1.9, -s * Math.PI / 2), 'affiche_sante', 0, 1.65, 0.46, F, 120 / 78); }
  sign(back, 'sign_pharma', m * 1.2, 2.52, 1.7, 0.02); croix(back, -m * 0.6, 2.53, 0.42);
  // comptoir, balance, mortier ; présentoir bas au centre ; banc près de la vitrine
  const cf = R.f(m * 1.2, -D / 2 + 1.35), ch = woodCounter(cf, 2.4, 0.66, { col: P.vert, style: (d.seed >>> 2) % 2, topCol: '#c9a070', h: 1.0 }); till(cf, m * 0.8, ch); scales(cf, -m * 0.75, ch, 0.02); cf.k('mortier', 'ceramic', -m * 0.22, ch, 0.05, 1.1, '#efe9da'); { const g = cf.sub(-m * 0.2, 0.05, 0.6); g.tilt('disc', 'ceramic', 0, ch + 0.15, 0.03, 0.026, 0.2, 0.026, 0.45, '#efe9da'); } boites(cf, m > 0 ? 0.05 : -0.42, m > 0 ? 0.42 : -0.05, ch, 0.2, 2, { max: 1 }); appel(cf, ctx, ' au comptoir');
  { const f = R.f(-m * 1.35, 0.35, m * 0.1); for (const [y, dz] of [[0.36, 0.42], [0.72, 0.3], [1.06, 0.18]]) { f.box('wood', 0, y - 0.015, 0, 1.5, 0.03, dz * 2, P.bois); for (const e of [-1, 1]) boites(f.sub(0, 0, e > 0 ? 0 : Math.PI), -0.7, 0.7, y, dz - 0.02, y * 10 | 0, { max: 3, dos: true }); } for (const s of [-1, 1]) f.box('wood', s * 0.76, 0.56, 0, 0.035, 1.12, 0.5, dk(P.vert, 1)); f.box('wood', 0, 0.06, 0, 1.5, 0.12, 0.8, dk(P.vert, 0.8)); f.solid(0, 0, 1.56, 0.86); }
  matRug(R.f(0, D / 2 - 0.75), 1.9, 1.0, '#4a4438', '#7a7058'); { const f = R.f(m * (W / 2 - 0.35), 1.9, -m * Math.PI / 2); f.box('wood', 0, 0.44, 0, 1.2, 0.05, 0.4, '#b98a56'); for (const s of [-1, 1]) f.box('wood', s * 0.5, 0.21, 0, 0.06, 0.42, 0.34, P.vert); f.solid(0, 0, 1.2, 0.4); }
  for (const x of [-1.7, 1.7]) lightBar(R, x, -0.1, 2.55, 2.6, false, '#5a4a38', 0.8); R.light(m * 1.7, 2.2, -0.5, CLAIR, 5.5); R.light(-m * 1.7, 2.2, 0.0, CLAIR, 5); R.light(0, 2.2, -D / 2 + 1.2, CLAIR, 3); R.light(m * 0.2, 2.1, 1.6, CLAIR, 4); R.name = SHOP_LABEL[8]; void r;
  return R;
}
/** laverie : machines à hublot, séchoirs, table de pliage, mode d'emploi */
function laverie(d, ctx) {
  const R = new Room(d.seed, 8.0, 6.0, 2.8), { W, D } = R, m = d.seed & 1 ? 1 : -1; R.mx = m; R.cosy = true; R.mood = 'pratique';
  const P = R.pick([{ mur: '#ece4d2', bas: '#5a8096', sol: ['#e4ddcd', '#b4c4c8'], mac: '#eae6da', bois: '#c39a68' }, { mur: '#eee2ca', bas: '#a8553c', sol: ['#e6dcc8', '#cfae8e'], mac: '#e4e2d8', bois: '#b98a56' }, { mur: '#e4e4d6', bas: '#5f8066', sol: ['#e4dfcf', '#b6c4ac'], mac: '#efe9da', bois: '#cda878' }, { mur: '#efe4c8', bas: '#c4943a', sol: ['#e6dfd0', '#d6c08c'], mac: '#e6e6de', bois: '#a87846' }]), F = '#4f4438';
  const ops = shopShell(R, ctx, { wall: { mat: 'plaster', col: P.mur }, floor: { kind: 'none' }, frame: F, fmat: 'wood', sill: 'wood', sillCol: P.bois, ceilMat: 'wood', ceil: '#cfc8b6' }); checker(R, 0.42, P.sol[0], P.sol[1], '#a89e8a'); slatCeil(R, '#e6dfce', 0.19); for (const s of ['N', 'E', 'W']) { fondLames(R, s, 1.0, dk(P.bas, 0.4), ops); wainscot(R, s, 1.0, P.bas, { ops }); }
  // mur des machines : faïence, huit machines, quatre séchoirs au-dessus d'une moitié, tablette de lessives sur l'autre
  const S = R.f(0, -D / 2), mf = R.f(0, -D / 2 + 0.36); { const c = R.jit(P.bas, 0.05); metro(S, -W / 2, W / 2, 0.9, 2.05, c); for (const s of [-1, 1]) metro(S, s < 0 ? -W / 2 : 2.75, s < 0 ? -2.75 : W / 2, 0, 0.9, c); }   // rien derrière les machines du bas
   S.box('wood', 0, 2.07, 0.03, W, 0.05, 0.06, P.bois); for (let i = 0; i < 8; i++) { machine(mf, -2.45 + i * 0.7, 0, P.mac); if (m * (i - 3.5) > 0) machine(mf, -2.45 + i * 0.7, 0.93, P.mac, { linge: R.r() < 0.6 }); } mf.solid(0, 0, 5.62, 0.66); mf.box('wood', -m * 1.4, 0.93, 0, 2.84, 0.04, 0.68, P.bois);
  S.box('wood', -m * 1.4, 1.62, 0.15, 2.6, 0.035, 0.26, P.bois); for (const s of [-1, 0, 1]) S.box('iron', -m * 1.4 + s * 1.1, 1.53, 0.1, 0.02, 0.15, 0.18, '#2a2c2e'); lessives(S, -m * 1.4 - 1.25, -m * 1.4 + 1.25, 1.638, 0.24, d.seed % 3); pile(mf, -m * 0.5, 0.05, 0.95, 3 + (d.seed % 3), ['#dfe4e2', '#a8382a', '#2f5a78', '#e6dcc4'], 0.1); basketAt(mf, -m * 1.9, 0.95, 0.03, 0.5, 0.24, 0.4); mf.at('linge', 'fabric', -m * 1.9, 1.18, 0.03, 0.38, 0.16, 0.3, R.pick(['#a8382a', '#2f5a78', '#c9963a']));
  sign(S, 'sign_laverie', 0, 2.4, 1.8, 0.02); pliage(R.f(m * 0.35, 0.5), 2.3, P.bois, d.seed % 8);
  // côté mur : mode d'emploi, banc, patère ; en face : étagère de paniers
  { const f = R.f(m * W / 2, 0.4, -m * Math.PI / 2); framed(f, 'emploi', 0, 1.68, 0.58, F, 200 / 128); f.box('wood', 0, 0.44, 0.3, 1.8, 0.05, 0.42, P.bois); for (const s of [-1, 1]) f.box('wood', s * 0.75, 0.21, 0.3, 0.06, 0.42, 0.36, dk(P.bois, 0.75)); f.solid(0, 0.3, 1.8, 0.44); f.at('pillow', 'fabric', -0.55, 0.53, 0.28, 0.42, 0.12, 0.38, P.bas); }
  { const f = R.f(-m * W / 2, 0.3, m * Math.PI / 2), ys = [0.3, 0.8, 1.3]; woodShelves(f, 1.9, ys, 0.42, P.bois, { bays: 2, top: 1.8, led: LEDW }); for (const [j, y] of ys.entries()) for (const s of [-1, 1]) { const t = (j * 2 + (s > 0 ? 1 : 0) + d.seed) % 4; if (t === 0) lessives(f, s * 0.475 - 0.42, s * 0.475 + 0.42, y, 0.32, j); else if (t === 1) basketAt(f, s * 0.475, y, 0.22, 0.6, 0.26, 0.36); else for (const e of [-1, 1]) pile(f, s * 0.475 + e * 0.21, 0.22, y, 3 + ((j + t + e) % 4), ['#dfe4e2', '#2f5a78', '#e6dcc4', '#a8382a', '#c9963a', '#4a6a52'].slice((j + t) % 4), 0); } }
  matRug(R.f(0, D / 2 - 0.75), 1.9, 1.0, '#3f4244', '#6a6e6e'); for (const x of [-1.6, 1.6]) lightBar(R, x, -0.1, 2.5, 2.6, false, F, 0.8);
  R.light(m * 1.7, 2.15, -0.7, CLAIR, 5.5); R.light(-m * 1.8, 2.15, -0.5, CLAIR, 5.5); R.light(m * 0.2, 2.1, 1.5, CLAIR, 4.5); R.name = SHOP_LABEL[12];
  return R;
}
function office(d, ctx) { return ({ 11: tourist, 12: laverie, 10: banque }[d.q ? d.q.k : 9] || agence)(d, ctx); }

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
