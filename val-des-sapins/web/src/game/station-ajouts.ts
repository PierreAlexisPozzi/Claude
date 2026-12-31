// @ts-nocheck — module S10
/* S10, lots 1 et 1 bis : la station telle qu'elle est sur le terrain (bâtiments du jeu recalés au laser : buildings.ts, CALE). Ce qui manque aux bâtiments du jeu (bâtiments absents, ailes)
   est ajouté d'après les contours réels de la BD TOPO de l'IGN, préparés hors ligne (tools/bdtopo_ajouts.py) dans
   assets/batiments_ajoutes.json : par corps, un contour, l'altitude de l'égout du toit, une famille de façade et, pour chaque
   mur, sa nature (libre, avec balcon, contre un volume plus bas, caché).
   - Rien de l'existant ne change : ces volumes ne sont ni dans BUILDINGS ni dans obstacles, et ils n'arrivent qu'une fois
     tout le reste placé (portes, personnages, trajets, lampadaires, lignes hors-piste). Aucun tirage du générateur partagé.
   - Coques : mêmes matières et mêmes textures que les coques des bâtiments du jeu, donc fusionnées avec elles (batch.ts).
     Murs à étages et fenêtres régulières, soubassement jusque sous la neige, balcons ou bandeaux, toit enneigé débordant :
     plat, ou à deux pans autour du faîtage de chaque corps.
   - De près : vitres à pièce intérieure, cadres et appuis enneigés, versés dans la réserve des bâtiments détaillés. Une
     fenêtre sur sept est allumée, comme ailleurs.
   - Collisions : le contour lui-même (0,6 m de marge), rangé dans une grille ; skieur, motoneige, piétons, caméra de seuil.
   - Arbres, rochers, lampadaires et mobilier pris dans un volume sont masqués après coup : le reste de la forêt ne bouge pas. */
import * as THREE from 'three';
import { Assembly, BUILDINGS, FURN, NEAR, hashSeed, rocks, setFar } from './assembly';
import { InstancePool, POOLS } from './batch';
import { PAL, SNOWC, WOOD, WOOD_D, bmat, pcParts } from './buildings';
import { IS_TOUCH, clamp } from './core';
import { LAMPS } from './lamps';
import { lambertVC } from './materials';
import { ZERO_M } from './npcs';
import { scene } from './render';
import { HALF, TC, gridH, mulberry32, trees } from './terrain';
import { ASSET_DATA, PLAGNE } from './world-data';

export const ADDED = { list: [] as any[], on: false, grid: new Map(), gone: { trees: 0, rocks: 0, lamps: 0, furniture: 0 }, ms: 0, detailed: 0 };
export const ADDED_M = 0.6;   // marge de collision, comme les autres bâtiments (claim)
const G = 16, FL = 2.9, BAYW = 3.2, key = (ix, iz) => (ix + 512) * 1024 + iz + 512;

/* ---- familles de façade : palettes du jeu ; win : la fenêtre peinte dans une case (3,2 m × un étage) de la texture, en 1/128 ;
   blank : abscisse d'un pan sans fenêtre ---- */
const WIN = { pc_rust: [16, 22, 56, 80], cm_cream: [16, 22, 56, 80], pq_dark: [8, 26, 112, 62], pv_wood: [28, 20, 72, 84], pv_render: [30, 18, 68, 80], chaletwood: [36, 26, 56, 70], stone: [40, 26, 48, 72] };
const BLANK = { pc_rust: [0.93, 1.05], cm_cream: [0.94, 0.99], pq_dark: [0.96, 1.03], pv_wood: [0.8, 1.2], pv_render: [0.8, 1.2], chaletwood: [0.74, 1.26], stone: [0.76, 1.24], plinth: null };
function styleOf(k) {
  const m = (p, o) => ({ fac: p.facade, ground: p.ground || p.facade, base: p.base, slab: p.slab, boards: p.boards, parapet: p.parapet, wall: p.wall || p.wood, dep: 1.25, ...o });
  return k === 'c' ? m(PAL.centre, { pc: true, fins: true }) : k === 'r' ? m(PAL.red, { fins: true }) : k === 'a' ? m(PAL.aime, {}) : k === 'v' ? m(PAL.village, { dep: 1.3, pitch: 0.5 })
    : { fac: 'chaletwood', ground: 'stone', plinth: 'plinth', base: '#7d7974', slab: WOOD, boards: '#6a4326', wall: WOOD, dep: 1.2, pitch: 0.58 };
}

/* ---- contour ---- */
const cross = (ax, az, bx, bz) => ax * bz - az * bx;
/** contour décalé vers l'extérieur, d'une distance propre à chaque côté (raccords d'onglet) */
function offset(P, N, D) {
  return P.map((p, i) => {
    const j = (i + P.length - 1) % P.length, a = N[j], b = N[i], da = D[j], db = D[i], k = cross(a[0], a[1], b[0], b[1]);
    if (Math.abs(k) < 0.2) { const d = Math.max(da, db); return [p[0] + (a[0] + b[0]) / 2 * d, p[1] + (a[1] + b[1]) / 2 * d]; }
    let x = (da * b[1] - db * a[1]) / k, z = (a[0] * db - b[0] * da) / k; const l = Math.hypot(x, z), m = 2.2 * Math.max(da, db, 0.01); if (l > m) { x *= m / l; z *= m / l; }
    return [p[0] + x, p[1] + z];
  });
}
/** partie d'un contour du côté s de la droite f = 0 */
function half(P, f, s) {
  const out = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], a = f(p) * s, b = f(q) * s;
    if (a >= -1e-6) out.push(p);
    if ((a > 1e-6 && b < -1e-6) || (a < -1e-6 && b > 1e-6)) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}
export function inAdded(p, x, z) {
  let ins = false; const P = p.pts;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i]; if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) ins = !ins; }
  return ins;
}

/* Sur téléphone : ni bandeaux d'étage, ni faces cachées des balcons, ni matière de soubassement à part (triangles et appels). */

/* ---- maillage d'une coque : murs texturés par famille, pièces à couleurs de sommets ---- */
class Shell {
  constructor(ox, oz) { this.ox = ox; this.oz = oz; this.f = {}; this.p = { pos: [], nor: [], col: [], uv: [] }; this.c = {}; }
  /** quadrilatère (points [x, y, z] dans le sens direct vu de dehors) ; triangle si d est nul */
  quad(a, b, c, d, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; nx /= l; ny /= l; nz /= l;
    const C = this.c[col] || (this.c[col] = new THREE.Color(col)), P = this.p;
    for (const q of d ? [a, b, c, a, c, d] : [a, b, c]) { P.pos.push(q[0] - this.ox, q[1], q[2] - this.oz); P.nor.push(nx, ny, nz); P.col.push(C.r, C.g, C.b); P.uv.push(0, 0); }
  }
  /** surface triangulée au-dessus (up) ou au-dessous d'un contour, à la hauteur y(p) */
  cap(P, y, col, up = true) {
    if (P.length < 3) return;
    for (const t of THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[1])), [])) {
      let [a, b, c] = t.map((i) => P[i]); const s = cross(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]);
      if ((s > 0) === up) [b, c] = [c, b];
      this.quad([a[0], y(a), a[1]], [b[0], y(b), b[1]], [c[0], y(c), c[1]], null, col);
    }
  }
  /** bande verticale le long d'un contour, de y0(p) à y1(p) */
  skirt(P, y0, y1, col) { P.forEach((a, i) => { const b = P[(i + 1) % P.length]; this.quad([b[0], y0(b), b[1]], [a[0], y0(a), a[1]], [a[0], y1(a), a[1]], [b[0], y1(b), b[1]], col); }); }
  /** boîte le long d'un mur : s0..s1 depuis le bout droit (vu de dehors : gauche), d0..d1 vers l'extérieur ; faces : f avant, r arrière, t dessus, u dessous, e bouts */
  bar(E, s0, s1, d0, d1, y0, y1, col, faces) {
    const q = (s, d, y) => [E.bx - E.ux * s + E.nx * d, y, E.bz - E.uz * s + E.nz * d];
    if (faces.includes('f')) this.quad(q(s0, d1, y0), q(s1, d1, y0), q(s1, d1, y1), q(s0, d1, y1), col);
    if (faces.includes('r')) this.quad(q(s1, d0, y0), q(s0, d0, y0), q(s0, d0, y1), q(s1, d0, y1), col);
    if (faces.includes('t')) this.quad(q(s0, d1, y1), q(s1, d1, y1), q(s1, d0, y1), q(s0, d0, y1), col);
    if (faces.includes('u')) this.quad(q(s0, d0, y0), q(s1, d0, y0), q(s1, d1, y0), q(s0, d1, y0), col);
    if (faces.includes('e')) { this.quad(q(s0, d0, y0), q(s0, d1, y0), q(s0, d1, y1), q(s0, d0, y1), col); this.quad(q(s1, d1, y0), q(s1, d0, y0), q(s1, d0, y1), q(s1, d1, y1), col); }
  }
  /** mur texturé, de s0 à s1 depuis le bout gauche vu de dehors */
  wall(kind, E, s0, s1, y0, y1, u0, u1, v0, v1) {
    if (y1 - y0 < 0.01) return;
    const F = this.f[kind] || (this.f[kind] = { pos: [], nor: [], uv: [], idx: [] }), n = F.pos.length / 3;
    for (const [s, y, u, v] of [[s0, y0, u0, v0], [s1, y0, u1, v0], [s1, y1, u1, v1], [s0, y1, u0, v1]]) { F.pos.push(E.bx - E.ux * s - this.ox, y, E.bz - E.uz * s - this.oz); F.nor.push(E.nx, 0, E.nz); F.uv.push(u, v); }
    F.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  group(pc) {
    const g = new THREE.Group(), geo = (o) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); if (o.col) q.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); if (o.idx) q.setIndex(o.idx); return q; };
    for (const k in this.f) g.add(new THREE.Mesh(geo(this.f[k]), bmat(k)));
    g.add(new THREE.Mesh(geo(this.p), pc ? pcParts() : lambertVC()));
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(this.ox, 0, this.oz); return g;
  }
}

function buildOne(p) {
  const S = styleOf(p.st), P = p.pts, n = P.length, M = new Shell(p.x, p.z), e = p.e, r = mulberry32(hashSeed(p.x, p.z, 71)); p.win = [];
  const E = P.map((a, i) => { const b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; return { ax: a[0], az: a[1], bx: b[0], bz: b[1], ux, uz, nx: uz, nz: -ux, L, k: p.kinds[i] }; });
  p.edges = E;
  const N = E.map((q) => [q.nx, q.nz]), free = (k) => k === 'f' || k === 'b';
  // sol au pied de chaque mur ; étages comptés depuis l'égout : le rez-de-chaussée est au sol le plus haut des murs libres
  let ref = -1e9, lo = 1e9;
  for (const q of E) { q.g = []; const m = Math.max(1, Math.ceil(q.L / 1.5)); for (let i = 0; i <= m; i++) q.g.push(gridH(q.bx - q.ux * q.L * i / m, q.bz - q.uz * q.L * i / m)); q.hi = Math.max(...q.g); lo = Math.min(lo, ...q.g); if (free(q.k)) ref = Math.max(ref, q.hi); }
  if (ref < -1e8) ref = Math.max(...E.map((q) => q.hi));
  const T = Math.max(1.95, e - ref - 0.3), nf = Math.max(1, Math.round(T / FL)), fh = clamp(T / nf, 1.95, 3.6), yg = nf > 1 ? e - (nf - 1) * fh : -1e9;   // yg : haut du rez-de-chaussée
  p.y0 = lo - 1.2; p.floors = nf; p.ground = lo;
  const long = Math.max(...E.map((q) => q.L)), small = p.area < 90 && nf < 2;
  // chalet : un seul côté à balcon, le plus bas
  let front = null; if (p.st === 'h') for (const q of E) if (q.k === 'b' && q.L > long * 0.55 && (!front || q.hi < front.hi - 0.3 || (q.hi < front.hi + 0.3 && q.L > front.L))) front = q;
  for (const q of E) {
    if (q.k === 'n') continue;
    const m = q.L > 10 && q.hi - Math.min(...q.g) > 1.2 ? Math.ceil(q.L / 9.6) : 1, bal = !small && (p.st === 'h' ? q === front : q.k === 'b' && q.L >= Math.max(5, Math.min(9, long * 0.4)));
    for (let i = 0; i < m; i++) {
      const s0 = q.L * i / m, s1 = q.L * (i + 1) / m, L = s1 - s0; let gx = -1e9, gn = 1e9;
      q.g.forEach((h, j) => { const s = q.L * j / (q.g.length - 1); if (s > s0 - 1.6 && s < s1 + 1.6) { gx = Math.max(gx, h); gn = Math.min(gn, h); } });
      const k0 = Math.max(0, Math.floor((e - gx - 0.22) / fh)), low = !k0 && L > 1.9 && e - gx > 1.25 ? e - gx - 0.15 : 0, k = low ? 1 : k0, yb = low ? e - low : e - k * fh, foot = gn - 1.2;   // low : mur au ras de la neige, bandeau de fenêtres hautes
      // soubassement jusque sous la neige
      if (S.plinth && !IS_TOUCH) M.wall(S.plinth, q, s0, s1, foot, yb, s0 / 6.4, s1 / 6.4, 0, (yb - foot) / 5.8); else { const w = (s, y) => [q.bx - q.ux * s, y, q.bz - q.uz * s]; M.quad(w(s0, foot), w(s1, foot), w(s1, yb), w(s0, yb), S.base); }
      if (!k) continue;
      const bays = L < 1.9 ? 0 : Math.max(1, Math.round(L / BAYW)), uo = Math.floor(r() * 2) * 0.5, vo = Math.floor(r() * 2) * 0.5;
      const run = (kind, y0, y1) => {   // un ou plusieurs étages d'un même parement
        const c = low ? 1 : Math.round((y1 - y0) / fh), H1 = low || fh, B = BLANK[kind]; if (c < 1) return;
        if (bays) M.wall(kind, q, s0, s1, y0, y1, uo, uo + bays / 2, vo, vo + c / 2); else M.wall(kind, q, s0, s1, y0, y1, B[0] / 2, B[1] / 2, vo, vo + c / 2);
        const W = WIN[kind]; if (bays && free(q.k)) for (let f = 0; f < c; f++) for (let b = 0; b < bays; b++) {
          const s = s0 + (b + (W[0] + W[2] / 2) / 128) * L / bays, y = y0 + (f + 1 - (W[1] + W[3] / 2) / 128) * H1;
          p.win.push([q.bx - q.ux * s, y, q.bz - q.uz * s, q.nx, q.nz, W[2] / 128 * L / bays, W[3] / 128 * H1]);
        }
      };
      if (!low && S.ground !== S.fac && yb < yg - 0.1) { run(S.ground, yb, yg); run(S.fac, yg, e); } else run(S.fac, yb, e);
      // étages : balcons (dalle, garde-corps, neige sur la lisse) ou bandeau
      const a0 = s0 + (i ? 0 : 0.2), a1 = s1 - (i < m - 1 ? 0 : 0.2), D = S.dep, b0 = a0 + (S.fins ? 0.06 : 0), b1 = a1 - (S.fins ? 0.06 : 0); let yl = 1e9;   // bouts pris dans les refends : pas de faces confondues
      for (let f = 1; f < k; f++) {
        const y = e - f * fh;
        if (bal && y - gx > 1.9) {
          M.bar(q, b0, b1, 0, D, y - 0.02, y + 0.2, S.slab, IS_TOUCH ? 'ftu' : 'ftue'); M.bar(q, b0, b1, D - 0.1, D, y + 0.2, y + 1.12, S.boards, IS_TOUCH ? 'fe' : 'fre'); M.bar(q, b0, b1, D - 0.17, D + 0.05, y + 1.12, y + 1.23, SNOWC, IS_TOUCH ? 'ft' : 'frt'); yl = y;
        } else if (L > 1.9 && !IS_TOUCH) M.bar(q, s0, s1, 0, 0.1, y - 0.1, y + 0.1, S.slab, 'ftu');
      }
      if (S.fins && yl < e) { const c = Math.max(1, Math.round((a1 - a0) / 6.4)); for (let j = 0; j <= c; j++) { const s = a0 + (a1 - a0 - 0.4) * j / c; M.bar(q, s, s + 0.4, 0, D + 0.3, yl, e, S.slab, 'fue'); } }   // refends
    }
  }
  if (S.pitch) pitched(p, S, M, P, E, N, r); else flat(p, S, M, P, E, N);
  p.grp = M.group(S.pc); p.w = p.d = p.R * 1.4;
  return p;
}
/** toit plat : acrotère, neige épaisse qui déborde, local d'ascenseur sur les grands */
function flat(p, S, M, P, E, N) {
  const e = p.e, y = (v) => () => v, D = (v) => E.map((q) => (q.k === 'n' ? 0 : v)), A = offset(P, N, D(0.22)), B = offset(P, N, D(0.36)), low = p.area < 90 ? 0.45 : 0.75;
  M.skirt(A, y(e - 0.12), y(e + low), S.parapet); M.cap(A, y(e - 0.12), S.parapet, false);
  M.skirt(B, y(e + low), y(e + low + 0.42), SNOWC); M.cap(B, y(e + low), SNOWC, false); M.cap(B, y(e + low + 0.42), SNOWC);
  p.top = e + low + 0.42;
  if (p.area > 200 && inAdded(p, p.x, p.z) && E.every((q) => Math.abs((p.x - q.ax) * q.nx + (p.z - q.az) * q.nz) > 3.4 || Math.hypot(p.x - (q.ax + q.bx) / 2, p.z - (q.az + q.bz) / 2) > q.L / 2 + 3)) {
    const l = E.reduce((a, q) => (q.L > a.L ? q : a)), box = (w, d) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [p.x + l.ux * a - l.uz * b, p.z + l.uz * a + l.ux * b]);
    const K = box(2.1, 1.6), Q = box(2.25, 1.75); M.skirt(K, y(e + 0.6), y(e + 2.7), S.parapet); M.skirt(Q, y(e + 2.7), y(e + 3.02), SNOWC); M.cap(Q, y(e + 2.7), SNOWC, false); M.cap(Q, y(e + 3.02), SNOWC);
  }
}
/** toit à deux pans autour du faîtage du corps : sous-face et rive de bois, 45 cm de neige, pignons, souche de cheminée */
function pitched(p, S, M, P, E, N, r) {
  const c = Math.cos(p.axis), s = Math.sin(p.axis), v = (q) => -q[0] * s + q[1] * c; let a = 1e9, b = -1e9; for (const q of P) { a = Math.min(a, v(q)); b = Math.max(b, v(q)); }
  const vm = (a + b) / 2, hw = (b - a) / 2, k = Math.min(S.pitch, 3.8 / hw), f = (q) => v(q) - vm, h = (q) => p.e + k * (hw - Math.abs(f(q)));
  // pignons et murs en retrait de l'égout : bardage jusqu'au toit
  E.forEach((q) => {
    const A = [q.ax, q.az], B = [q.bx, q.bz], fa = f(A), fb = f(B), pt = [B]; if (fa * fb < -1e-4) { const t = fb / (fb - fa); pt.push([B[0] + (A[0] - B[0]) * t, B[1] + (A[1] - B[1]) * t]); } pt.push(A);
    for (let i = 0; i + 1 < pt.length; i++) { const [m, n] = [pt[i], pt[i + 1]], hm = h(m), hn = h(n); if (hm - p.e < 0.03 && hn - p.e < 0.03) continue; M.quad([m[0], p.e, m[1]], [n[0], p.e, n[1]], [n[0], hn, n[1]], [m[0], hm, m[1]], S.wall); }
  });
  const O = offset(P, N, E.map((q) => (q.k === 'n' ? 0 : q.k === 'x' ? 0.25 : 0.8))), R = [];
  O.forEach((q, i) => { R.push(q); const w = O[(i + 1) % O.length], x = f(q), y = f(w); if (x * y < -1e-4) { const t = x / (x - y); R.push([q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t]); } });
  M.skirt(R, (q) => h(q) - 0.1, (q) => h(q) + 0.12, WOOD_D); M.skirt(R, (q) => h(q) + 0.12, (q) => h(q) + 0.57, SNOWC);
  for (const sg of [-1, 1]) { const H = half(O, f, sg); M.cap(H, (q) => h(q) + 0.57, SNOWC); M.cap(H, (q) => h(q) - 0.1, WOOD_D, false); }
  p.top = p.e + k * hw + 0.57;
  if (p.area > 55) {   // souche de cheminée près du faîtage
    const u = (q) => q[0] * c + q[1] * s, us = P.map(u), u0 = Math.min(...us), u1 = Math.max(...us), t = 0.3 + r() * 0.4, cu = u0 + (u1 - u0) * t, cv = vm + 0.9, x = cu * c - cv * s, z = cu * s + cv * c, y = (w) => () => w;
    if (inAdded(p, x, z)) { const box = (w) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([i, j]) => [x + c * i - s * j, z + s * i + c * j]), t0 = h([x, z]); M.skirt(box(0.42), y(t0 - 0.2), y(t0 + 1.9), '#7d7974'); M.skirt(box(0.52), y(t0 + 1.9), y(t0 + 2.15), SNOWC); M.cap(box(0.52), y(t0 + 1.9), SNOWC, false); M.cap(box(0.52), y(t0 + 2.15), SNOWC); }
  }
}

/** lecture du fichier et construction des coques ; à appeler avant la fusion (batchScene) */
export function buildAdded() {
  const D = ASSET_DATA['batiments_ajoutes.json'], t0 = performance.now(); ADDED.list.length = 0;
  if (!PLAGNE || !D || !Array.isArray(D.corps)) return;
  const bit = IS_TOUCH ? 2 : 1;
  for (const [m, st, e, i, kinds, f, ax] of D.corps) {
    if (!(m & bit)) continue;
    const pts = [[f[0] / 10, f[1] / 10]]; let x = f[0], z = f[1]; for (let k = 2; k < f.length; k += 2) { x += f[k]; z += f[k + 1]; pts.push([x / 10, z / 10]); }
    let A = 0, cx = 0, cz = 0; pts.forEach((a, k) => { const b = pts[(k + 1) % pts.length], c = cross(a[0] - pts[0][0], a[1] - pts[0][1], b[0] - pts[0][0], b[1] - pts[0][1]); A += c; cx += c * (a[0] + b[0] + pts[0][0]); cz += c * (a[1] + b[1] + pts[0][1]); });
    const p = { pts, kinds, st, e: e / 10, ign: i, h: D.h[i] / 10, axis: (ax || 0) / 100, area: A / 2, x: cx / A / 3, z: cz / A / 3, R: 0, detail: null, dh: null };
    p.R = Math.max(...pts.map((q) => Math.hypot(q[0] - p.x, q[1] - p.z)));
    buildOne(p); scene.add(p.grp); ADDED.list.push(p);
  }
  ADDED.ms = Math.round(performance.now() - t0);
}

/* ---- collisions ---- */
/** le point est-il dans un corps ajouté, ou à moins de m mètres ? Renvoie la place libre la plus proche. */
export function addedHit(x, z, m = ADDED_M) {
  const l = ADDED.grid.get(key(Math.floor(x / G), Math.floor(z / G))); if (!l) return null;
  for (const p of l) {
    if (Math.abs(x - p.x) > p.R + m || Math.abs(z - p.z) > p.R + m) continue;
    const ins = inAdded(p, x, z); let bd = 1e9, best = null;
    for (const q of p.edges) {
      if (ins && q.k === 'n') continue;   // sortir par un mur libre, pas par un mur mitoyen
      const t = clamp((x - q.ax) * q.ux + (z - q.az) * q.uz, 0, q.L), px = q.ax + q.ux * t, pz = q.az + q.uz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = [px, pz, q]; }
    }
    if (!best || (!ins && bd >= m)) continue;
    const [px, pz, q] = best, nx = ins || bd < 1e-6 ? q.nx : (x - px) / bd, nz = ins || bd < 1e-6 ? q.nz : (z - pz) / bd;
    return { x: px + nx * m, z: pz + nz * m, nx, nz, p };
  }
  return null;
}
/** caméra de seuil : vrai si (cx, cz) est à moins de m d'un corps ajouté ou sous ses balcons plus haut que leur dessous, ou si un mur coupe la vue vers (px, pz) */
export function addedBlocks(cx, cz, m, px = null, pz = null) {
  if (!ADDED.on) return false;
  if (addedHit(cx, cz, m)) return true;
  if (px === null) return false;
  const seen = new Set(), n = Math.max(1, Math.ceil(Math.hypot(px - cx, pz - cz) / 6));
  for (let i = 0; i <= n; i++) for (const p of ADDED.grid.get(key(Math.floor((cx + (px - cx) * i / n) / G), Math.floor((cz + (pz - cz) * i / n) / G))) || []) if (!seen.has(p)) {
    seen.add(p); const dx = px - cx, dz = pz - cz;
    for (const q of p.edges) { const k = cross(dx, dz, q.ux, q.uz); if (Math.abs(k) < 1e-9) continue; const ex = q.ax - cx, ez = q.az - cz, t = cross(ex, ez, q.ux, q.uz) / k, s = cross(ex, ez, dx, dz) / k; if (t > 0 && t < 1 && s > -0.2 && s < q.L + 0.2) return true; }
  }
  return false;
}

const drop = (g, hit) => { for (const l of g.values()) for (let k = l.length - 1; k >= 0; k--) if (hit(l[k])) l.splice(k, 1); };
/** arbres et rochers masqués après coup (dessin, ombre, collision) : les numéros des autres ne changent pas */
export function hideDecor(T, K) {
  for (const i of T) { setFar(i, false); const q = trees.proxy && trees.proxy[i]; if (q) { q[0].setMatrixAt(q[1], ZERO_M); q[0].instanceMatrix.needsUpdate = true; } }
  drop(trees.grid, (i) => T.has(i)); if (NEAR.grid) drop(NEAR.grid, (i) => T.has(i));
  for (const m of trees.farMeshes) if (m.userData.dirty) { m.instanceMatrix.needsUpdate = true; m.userData.dirty = false; }
  for (const i of K) rocks.mesh.setMatrixAt(i, ZERO_M); if (K.size) rocks.mesh.instanceMatrix.needsUpdate = true;
  drop(rocks.grid, (i) => K.has(i));
}

/** quand tout le reste est en place : collisions, et décor pris dans les volumes masqué */
export function openAdded() {
  ADDED.grid.clear();
  for (const p of ADDED.list) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p.pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let i = Math.floor((x0 - 3) / G); i <= Math.floor((x1 + 3) / G); i++) for (let j = Math.floor((z0 - 3) / G); j <= Math.floor((z1 + 3) / G); j++) { const k = key(i, j); let l = ADDED.grid.get(k); if (!l) ADDED.grid.set(k, (l = [])); l.push(p); }
  }
  ADDED.on = ADDED.list.length > 0; if (!ADDED.on) return;
  const n = ADDED.gone; n.trees = n.rocks = n.lamps = n.furniture = 0;
  const T = new Set(), K = new Set();   // arbres (2 m autour) et rochers
  for (let i = 0; i < trees.x.length; i++) if (addedHit(trees.x[i], trees.z[i], 2)) T.add(i);
  for (let i = 0; i < rocks.x.length; i++) if (addedHit(rocks.x[i], rocks.z[i], 1)) K.add(i);
  hideDecor(T, K);
  // lampadaires : la liste est gardée (missions, tests) ; mât, tête, halo et lumière masqués, l'éclat reste sur la neige au pied du mur
  const L = new Set(); LAMPS.list.forEach((l, i) => { if (addedHit(l.x, l.z, 0.35)) L.add(i); });
  if (LAMPS.poles) for (const i of L) { LAMPS.poles.setMatrixAt(i, ZERO_M); LAMPS.heads.setMatrixAt(i, ZERO_M); LAMPS.glow.geometry.attributes.position.setY(i, -9999); }
  if (L.size && LAMPS.poles) { LAMPS.poles.instanceMatrix.needsUpdate = LAMPS.heads.instanceMatrix.needsUpdate = true; LAMPS.glow.geometry.attributes.position.needsUpdate = true; }
  const gone = new Set([...L].map((i) => LAMPS.list[i])); drop(LAMPS.grid, (l) => gone.has(l));
  for (const g of FURN) if (g.userData.radius <= 6 && addedHit(g.userData.c.x, g.userData.c.z, 0.9)) { g.userData.gone = true; POOLS.furniture.show(g.userData.h, false); n.furniture++; }
  n.trees = T.size; n.rocks = K.size; n.lamps = L.size;
}

/* ---- de près : vitres, cadres, appuis enneigés ---- */
const NEARA = { R: IS_TOUCH ? 75 : 170, N: IS_TOUCH ? 8 : 22, keep: IS_TOUCH ? 8 : 40 }, UP = new THREE.Vector3(0, 1, 0);
function assembleAdded(p) {
  const A = new Assembly(hashSeed(p.x, p.z, 72)), FR = p.st === 'v' ? '#d9cdb5' : p.st === 'r' ? '#e9e4da' : p.st === 'h' ? '#3d2412' : '#2c1d14', u = new THREE.Vector3(), n = new THREE.Vector3();
  const put = (mat, x, y, z, d, w, h, t, col) => A.put('box', mat, x + n.x * d - p.x, y, z + n.z * d - p.z, u, UP, n, w, h, t, col);
  for (const [x, y, z, nx, nz, w, h] of p.win) {
    n.set(nx, 0, nz); u.set(nz, 0, -nx); const lit = A.r() < 0.14;
    put('wood', x, y, z, 0.03, w + 0.2, h + 0.2, 0.06, A.jit(FR, 0.12));
    put(lit ? 'winlit' : 'win', x, y, z, 0.055, w, h, 0.05, lit ? A.jit('#f0c27c', 0.15) : A.jit('#25303c', 0.25));
    put('wood', x, y, z, 0.09, 0.06, h, 0.04, A.jit(FR, 0.12));
    put('snow', x, y - h / 2 - 0.07, z, 0.1, w + 0.3, 0.07, 0.2, A.jit('#f2f6fb', 0.03));
  }
  const g = A.toGroup(p.R + 12); g.position.set(p.x, 0, p.z);
  return g;
}
export function updateNearAdded(cam, budgetMs = 4) {
  if (!ADDED.list.length) return;
  const t0 = performance.now(), d = ADDED.list.map((p) => Math.max(0, Math.hypot(p.x - cam.x, p.z - cam.z) - p.R)), cut = d.length > NEARA.N ? d.slice().sort((a, b) => a - b)[NEARA.N] : 1e9;
  ADDED.list.forEach((p, i) => {
    if (!p.dh && d[i] < NEARA.R && d[i] < cut && p.win.length && performance.now() - t0 < budgetMs) {
      // même cellule de réserve que le bâtiment détaillé le plus proche : ses matières y sont déjà, aucun appel de plus
      let b = null, bd = 260; for (const q of BUILDINGS) if (q.detail) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < bd) { bd = e; b = q; } }
      const cell = b ? InstancePool.cell(b.x, b.z, POOLS.detail.cell) : null;
      if (IS_TOUCH && !cell) return;   // téléphone : seules les fenêtres peintes, tant qu'aucun bâtiment n'est détaillé à côté
      const g = assembleAdded(p); if (IS_TOUCH) for (const m of g.children.slice()) if (m.isInstancedMesh && !POOLS.detail.has(m, cell)) { g.remove(m); m.geometry.dispose(); m.dispose(); }
      p.dh = POOLS.detail.add(g, true, cell); ADDED.detailed++;
    } else if (p.dh && (d[i] > NEARA.R + NEARA.keep || d[i] > cut + NEARA.keep)) { POOLS.detail.remove(p.dh); p.dh = null; ADDED.detailed--; }
  });
}
