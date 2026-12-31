// @ts-nocheck — module T16
/* T16 : portes des bâtiments où l'on peut entrer.
   - Immeubles (barres, tours, paquebot, résidences de bois) : une porte sur la façade avant (le front de neige), à l'écart
     des commerces, des terrasses et des obstacles ; deux sur les plus longs. Elle mène à un studio, un deux-pièces ou au
     hall et au local à skis ; quand la neige est bien plus bas que le rez-de-chaussée (immeuble sur la pente), c'est le
     local à skis, au niveau de la neige.
   - Chalets : une porte, sur la façade avant.
   - Commerces (OpenStreetMap, T6) : la porte vitrée de la vitrine ; l'intérieur suit le type de commerce.
   - Remontées : la cabine d'exploitation de chaque gare (aval et amont) est un poste de contrôle ; les télécabines, une
     salle de commande dans la halle.
   Une porte n'est gardée que si son seuil (1,2 m devant elle) est libre (ni bâtiment, ni terrasse, ni obstacle, ni pente
   de plus de 35°, ni socle vitré, ni balcon à hauteur du skieur), à plus de 4 m de tout point d'embarquement et de 3 m des arrivées : E y monte toujours dans la
   remontée. Les refus sont comptés par raison (DOORS_STATS). Aucun tirage du générateur partagé ; rien n'est modifié dans
   les grilles du jeu. Portes dessinées en un seul maillage instancié. */
import * as THREE from 'three';
import { BUILDINGS, hashSeed } from './assembly';
import { nearestCannon } from './cannons';
import { CALE, DECKS, FLOOR, SOCLES, balconiesOf } from './buildings';
import { LIFTS } from './pistes';
import { H, gridH, mulberry32, obstacles } from './terrain';
import { FUNI, stationStyle } from './fauna';
import { LAMPS } from './lamps';
import { pbr } from './materials';
import { scene } from './render';
import { P } from './player';
import { grounded } from './walk';

export const DOORS: any[] = [];
export const DOORS_STATS = { refused: {} as Record<string, number>, byType: {} as Record<string, number>, mesh: null as any };

/* intitulés des commerces (même ordre que les enseignes, tools/shop-signs.mjs) : génériques, sans marque */
export const SHOP_NAMES = ['Location de skis', 'Épicerie', 'Sport & mode', 'Restaurant savoyard', 'Boucherie-charcuterie', 'Fromagerie', 'Souvenirs', 'Boulangerie-pâtisserie',
  'Pharmacie', 'Agence immobilière', 'Banque', 'Forfaits · office de tourisme', 'Services · laverie', 'Restaurant', 'Bar d\'après-ski', 'Café · snack'];
/** type d'intérieur d'un commerce */
export function shopType(k) {
  return [0, 2].includes(k) ? 'skishop' : [1, 4, 5, 7].includes(k) ? 'food' : [3, 13, 14, 15].includes(k) ? 'bar' : [8, 6].includes(k) ? 'boutique' : 'office';
}

const rect = (px, pz, x, z, rot, w, d, m) => { const dx = px - x, dz = pz - z, c = Math.cos(rot), s = Math.sin(rot); return Math.abs(dx * c - dz * s) < w / 2 + m && Math.abs(dx * s + dz * c) < d / 2 + m; };
const loc = (x, z, rot, u, v) => [x + u * Math.cos(rot) + v * Math.sin(rot), z - u * Math.sin(rot) + v * Math.cos(rot)];
const dirW = (rot, nu, nv) => [nu * Math.cos(rot) + nv * Math.sin(rot), -nu * Math.sin(rot) + nv * Math.cos(rot)];
const refuse = (why) => { DOORS_STATS.refused[why] = (DOORS_STATS.refused[why] || 0) + 1; return why; };

/** raison pour laquelle le seuil (x, z) ne convient pas (null : libre) ; self : le bâtiment de la porte (marge réduite) */
function sillWhy(x, z, self, lift) {
  for (const b of BUILDINGS) if (Math.abs(b.x - x) < 120 && Math.abs(b.z - z) < 120 && rect(x, z, b.x, b.z, b.rot, b.w, b.d, b === self ? 0.3 : 0.6)) return 'bâtiment';
  for (const t of DECKS) if (rect(x, z, t.cx, t.cz, t.rot, t.W, t.D, 0.6)) return 'terrasse';
  for (const o of obstacles) if (Math.abs(o.x - x) < 8 && Math.abs(o.z - z) < 8 && Math.hypot(o.x - x, o.z - z) < o.r + 0.45) return 'obstacle';
  for (const l of LAMPS.list) if (Math.abs(l.x - x) < 2 && Math.abs(l.z - z) < 2 && Math.hypot(l.x - x, l.z - z) < 1.1) return 'lampadaire';
  for (const L of LIFTS) {
    if (Math.hypot(L.board.x - x, L.board.z - z) < 4) return 'embarquement';
    for (const q of [L.out, L.exit]) if (q && Math.hypot(q[0] - x, q[1] - z) < 3) return 'arrivée';
    if (L !== lift) { const ax = L.b[0], az = L.b[1], dx = L.t[0] - ax, dz = L.t[1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 3) return 'ligne'; }
  }
  for (const d of DOORS) if (Math.hypot(d.ax - x, d.az - z) < 2.5) return 'voisine';
  const e = 0.75, gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e);
  return gx * gx + gz * gz > 0.49 ? 'pente' : hiddenBy(x, z);
}

/** B45 : volumes hors de l'emprise des bâtiments où le skieur serait caché : socle vitré au pied d'une aile, et, quand la
 *  neige monte jusqu'aux étages, dalle ou garde-corps d'un balcon (largeur de la porte comprise) */
function hiddenBy(x, z) {
  for (const s of SOCLES) if (rect(x, z, s.x, s.z, s.rot, s.w, s.d, 0.5)) return 'socle';
  const g = H(x, z);
  for (const b of BUILDINGS) {
    if (Math.abs(b.x - x) > 120 || Math.abs(b.z - z) > 120) continue;
    const B = balconiesOf(b); if (!B) continue;
    let hit = false; for (let f = 0; f < B.n; f++) { const y = B.y + f * FLOOR; if (g + 1.8 > y - 0.25 && g + 0.1 < y + 1.25) hit = true; }   // solives, neige sur la lisse
    if (!hit) continue;
    for (const [nu, nv] of B.faces) {
      const L = nu ? b.d : b.w, D = (nu ? b.w : b.d) / 2 + B.out / 2, [cx, cz] = loc(b.x, b.z, b.rot, nu * D, nv * D);
      if (rect(x, z, cx, cz, b.rot, nu ? B.out + 0.6 : L * B.k + 1.7, nu ? L * B.k + 1.7 : B.out + 0.6, 0)) return 'garde-corps';
    }
  }
  return null;
}

/** S10 : un bâtiment recalé garde ses pièces d'avant (graine de sa porte d'origine, de même genre et de même rang) */
function seedOf(d) {
  if (!CALE?.logis || d.bld == null) return null;
  const src = BUILDINGS[d.bld].src; let n = 0; for (let i = 0; i < d.bld; i++) if (BUILDINGS[i].src === src) n++;
  return CALE.logis[n ? src + '#' + n : src]?.[d.type]?.[DOORS.filter((q) => q.bld === d.bld && q.type === d.type).length];
}
function addDoor(o) {
  const d = Object.assign({ id: DOORS.length, w: 1.0, h: 2.15, floor: 0 }, o);
  d.yaw = Math.atan2(d.nx, d.nz);
  d.ax = d.x + d.nx * 1.2; d.az = d.z + d.nz * 1.2;
  d.seed = o.seed ?? seedOf(d) ?? hashSeed(d.x, d.z, 16);
  DOORS.push(d); DOORS_STATS.byType[d.type] = (DOORS_STATS.byType[d.type] || 0) + 1;
  return d;
}

/** une porte sur la face (nu, nv) d'un bâtiment, aux abscisses proposées ; renvoie la porte ou null */
function tryFace(b, nu, nv, us, mk, mild = false) {
  for (const u of us) {
    const fu = nu ? nu * b.w / 2 : u, fv = nv ? nv * b.d / 2 : u;
    const [x, z] = loc(b.x, b.z, b.rot, fu, fv), [nx, nz] = dirW(b.rot, nu, nv);
    if ((b.noShops || b.shopList || []).some((q) => Math.hypot(q.x - x, q.z - z) < 3.2)) { refuse('commerce'); continue; }
    if (b.noTerrace && nv === 1 && Math.abs(u - b.noTerrace.uc) < b.noTerrace.W / 2 + 0.6) { refuse('terrasse'); continue; }   // S07 : terrasse omise sur téléphone, même porte que sur ordinateur
    const sx = x + nx * 1.2, sz = z + nz * 1.2, why = sillWhy(sx, sz, b, null);
    if (why) { refuse(why); continue; }
    if (mild && H(sx, sz) - H(sx + nx * 6, sz + nz * 6) > 3.8) { refuse('abord raide'); continue; }   // S10 : on n'y monterait pas à ski
    const g = Math.min(H(x + nx * 0.3, z + nz * 0.3), H(sx, sz));
    if (g > b.top + 2.5) { refuse('enneigée'); continue; }
    const o = mk(g); if (!o) continue;
    // devant le relief de la façade : soubassement de pierre des chalets (0,4 m) quand la porte s'y ouvre, rondins et
    // planches, béton
    const out = b.type === 'chalet' ? (g < b.top - 0.25 ? 0.46 : 0.15) : b.type === 'woodres' ? 0.1 : 0.07;
    return addDoor(Object.assign({ x: x + nx * out, z: z + nz * out, y: g, nx, nz, bld: BUILDINGS.indexOf(b) }, o));
  }
  return null;
}

const RES = /^(block|tower|paquebot|woodres)$/;
/** immeubles et chalets */
function buildingDoors() {
  for (const b of BUILDINGS) {
    if (b.bridge || (b.pal && b.pal.bridge)) continue;
    if (b.type === 'chalet') {
      const r = mulberry32(hashSeed(b.x, b.z, 21));
      const col = ['#6a4428', '#5a3a22', '#7a5232', '#4f3422'], mk = (c) => ({ kind: 'chalet', type: 'chalet', name: 'Chalet', col: c });
      // S10 : après l'avant et l'arrière, les pignons (neige au niveau du balcon) ; d'abord là où l'on monte à ski
      const faces = (mild) => tryFace(b, 0, 1, [0, b.w * 0.25, -b.w * 0.25], () => mk(col[Math.floor(r() * 4)]), mild) || tryFace(b, 0, -1, [0, b.w * 0.25], () => mk('#5a3a22'), mild)
        || [1, -1].reduce((q, nu) => q || tryFace(b, nu, 0, [0, b.d * 0.25, -b.d * 0.25, b.d * 0.35, -b.d * 0.35], () => mk('#5a3a22'), mild), null);
      const d = (CALE && faces(true)) || faces(false);
      if (!d) refuse('chalet sans seuil');
      continue;
    }
    if (!RES.test(b.type)) continue;
    const r = mulberry32(hashSeed(b.x, b.z, 22)), floors = Math.max(2, b.floors || 4), wood = b.type === 'woodres';
    const cols = wood ? ['#6a4428', '#5a3a22', '#7a5232'] : ['#3a4a5c', '#6b2f26', '#2f4f3a', '#4a4f57', '#7a5a3a'];
    const mk = (g) => {
      const low = b.top - g > 1.2;   // la neige est plus bas que le rez-de-chaussée : local à skis à son niveau
      // T16 : sur la pente, un tiers de locaux à skis au niveau de la neige ; ailleurs, studios, deux-pièces et halls
      const x = r(), t = low ? (x < 0.34 ? 'skiroom' : x < 0.67 ? 'studio' : 'apt') : x < 0.38 ? 'studio' : x < 0.72 ? 'apt' : 'hall';
      const floor = t === 'studio' || t === 'apt' ? 1 + Math.floor(r() * (floors - 1)) : 0;
      return { kind: 'home', type: t, floor, floors, wood, col: cols[Math.floor(r() * cols.length)] };
    };
    const n = b.w >= 34 ? 2 : 1, slots = n === 2 ? [[-b.w * 0.26, -b.w * 0.18, -b.w * 0.34], [b.w * 0.26, b.w * 0.18, b.w * 0.34]] : [[0, b.w * 0.18, -b.w * 0.18, b.w * 0.33, -b.w * 0.33]];
    let got = 0;
    for (const us of slots) if (tryFace(b, 0, 1, us, mk)) got++;
    if (!got && !tryFace(b, 0, -1, [0, b.w * 0.2, -b.w * 0.2], mk)) refuse('immeuble sans seuil');
  }
}

/** B45 : la place prévue d'un commerce est cachée : la porte s'ouvre dans la face avant du socle, qui est la vraie façade à
 *  cet endroit, ou se décale le long de la façade du commerce ; la place libre la plus proche, porte entière sur le mur */
function shopAside(b, q, why) {
  const S = why === 'socle' && SOCLES.find((s) => s.b === b), F = S || b, n = S ? [0, S.nv] : [[0, 1], [0, -1], [1, 0], [-1, 0]][q.face];
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = q.x - F.x, dz = q.z - F.z, E = (n[0] ? F.d : F.w) / 2 - 0.9, D = (n[0] ? F.w : F.d) / 2 + 0.08;   // même saillie que les autres vitrines
  const u0 = Math.max(-E, Math.min(E, n[0] ? dx * s + dz * c : dx * c - dz * s)), us = [-E, E], [nx, nz] = dirW(b.rot, n[0], n[1]);
  for (let u = u0; u < E; u += 0.5) us.push(u);
  for (let u = u0 - 0.5; u > -E; u -= 0.5) us.push(u);
  for (const u of us.sort((a, e) => Math.abs(a - u0) - Math.abs(e - u0))) {
    const [x, z] = loc(F.x, F.z, b.rot, n[0] ? n[0] * D : u, n[0] ? u : n[1] * D);
    const sx = x + nx * 1.2, sz = z + nz * 1.2;
    if (nearestCannon(sx, sz) > 3 && !sillWhy(sx, sz, b, null)) return { x, z, nx, nz };   // ni canon à neige juste devant (dessiné, mais absent des obstacles)
  }
  return null;
}

/** commerces : la porte vitrée de chaque vitrine */
function shopDoors() {
  for (const b of BUILDINGS) if (b.shopList) for (const q of b.shopList) {
    let done = false;
    for (const du of [0, 1.6, -1.6, 2.6, -2.6]) {
      const tx = -q.nz, tz = q.nx, x = q.x + tx * du - q.nx * 0.26, z = q.z + tz * du - q.nz * 0.26;   // q est à 0,3 m devant la façade
      const sx = x + q.nx * 1.2, sz = z + q.nz * 1.2, why = sillWhy(sx, sz, b, null);
      const aside = /socle|garde-corps/.test(why || '') ? shopAside(b, q, why) : null;
      if (why) refuse('commerce · ' + why);
      if (why && !aside) continue;
      const at = aside || { x: x + q.nx * 0.04, z: z + q.nz * 0.04, nx: q.nx, nz: q.nz };
      const g = aside ? Math.min(H(at.x + at.nx * 0.3, at.z + at.nz * 0.3), H(at.x + at.nx * 1.2, at.z + at.nz * 1.2)) : Math.min(H(x + q.nx * 0.3, z + q.nz * 0.3), H(sx, sz));
      addDoor({ kind: 'shop', type: shopType(q.k), q, ...at, y: g, seed: CALE?.graines?.[q.i] ?? hashSeed(x + q.nx * 0.04, z + q.nz * 0.04, 16), w: 1.7, h: 2.3, col: '#26313c', bld: BUILDINGS.indexOf(b) });
      done = true; break;
    }
    if (!done) refuse('commerce sans seuil');
  }
}

/* cabine d'exploitation de chaque style de gare, dans le repère de la gare (x en travers, z le long de la ligne) */
export function cabinOf(L, top) {
  const back = top ? 1 : -1, off = L.off, st = stationStyle(L), s = st === 'funiplagne' && top ? 'gondola' : st;
  if (s === 'omega') return { cx: -(off + 4.2), cz: back * -3, w: 2.6, d: 2.2, kind: 'control' };
  if (s === 'tsd') return { cx: -(off + 4.4), cz: back * -2.5, w: 2.6, d: 2.2, kind: 'control' };
  if (s === 'tsf') return { cx: -(off + 3.4), cz: back * 1.2, w: 2.6, d: 2.2, kind: 'control' };
  if (s === 'tbar') return { cx: -(off + 2.5), cz: back * -1, w: 2.4, d: 2.4, kind: 'control' };
  if (s === 'gondola') { const W = 2 * off + 5, z0 = back * 4.5, z1 = -back * 13; return { cx: 0, cz: (z0 + z1) / 2, w: W, d: Math.abs(z1 - z0), kind: 'hall', camIn: [-W / 2 + 1.6, (z0 + z1) / 2] }; }
  if (s === 'funiplagne') { const F = FUNI; return { cx: (F.x0 + F.x1) / 2, cz: (F.porch + F.z1) / 2, w: F.x1 - F.x0, d: F.z1 - F.porch, kind: 'hall', fz: 3, camIn: [-(F.x1 - F.x0) / 2 + 2.4, 3] }; }   // S10 : plan réel
  return null;
}

/** postes de contrôle des remontées : une porte à chaque gare */
function liftDoors() {
  for (const L of LIFTS) for (const top of [false, true]) {
    const C = cabinOf(L, top); if (!C) continue;
    const E = top ? L.T : L.B, rot = L.yaw, g = gridH(E.x, E.z), gondola = C.kind === 'hall';
    // faces essayées : à l'opposé de la ligne d'abord, puis vers l'aval, l'amont, la ligne
    const faces = gondola ? [[-1, 0], [1, 0]] : [[-1, 0], [0, -1], [0, 1], [1, 0]];
    let ok = null;
    for (const [nu, nv] of faces) {
      const fu = C.cx + nu * C.w / 2, fv = nv ? C.cz + nv * C.d / 2 : C.fz ?? C.cz;
      const [x, z] = loc(E.x, E.z, rot, fu, fv), [nx, nz] = dirW(rot, nu, nv), sx = x + nx * 1.2, sz = z + nz * 1.2;
      const why = sillWhy(sx, sz, null, L); if (why) { refuse('gare · ' + why); continue; }
      if (Math.abs(H(sx, sz) - g) > 0.9) { refuse('gare · dénivelé'); continue; }
      const cam = gondola ? loc(E.x, E.z, rot, C.camIn[0] * (nu < 0 ? 1 : -1), C.camIn[1]) : loc(E.x, E.z, rot, C.cx, C.cz);
      ok = addDoor({ kind: 'control', type: gondola ? 'controlG' : 'control', L, top, x: x + nx * 0.04, z: z + nz * 0.04, y: g, nx, nz, w: gondola ? 1.0 : 0.86, h: gondola ? 2.2 : 2.0, col: '#8a9099', cam: [cam[0], g + 1.6, cam[1]], camNear: gondola ? 0.3 : 1.5 });
      break;
    }
    if (!ok) refuse('gare sans seuil');
  }
}

/** nom affiché d'une porte (le commerce peut changer d'enseigne quand un commerçant s'y installe, T6) */
export function doorName(d) {
  const st = (n) => n === 1 ? '1ᵉʳ étage' : n + 'ᵉ étage';
  switch (d.type) {
    case 'studio': return 'Studio · ' + st(d.floor);
    case 'apt': return 'Deux-pièces · ' + st(d.floor);
    case 'hall': return 'Hall d\'entrée et local à skis';
    case 'skiroom': return 'Local à skis';
    case 'chalet': return 'Chalet';
    case 'control': return 'Poste de contrôle · ' + d.L.name + (d.top ? ' (gare amont)' : ' (gare aval)');
    case 'controlG': return 'Poste de commande · ' + d.L.name + (d.top ? ' (gare amont)' : ' (gare aval)');
    default: return SHOP_NAMES[d.q ? d.q.k : 0] || 'Commerce';
  }
}

/** toutes les portes (après les bâtiments, les remontées, les sorties et les lampadaires) */
export function planDoors() {
  const t0 = performance.now();
  DOORS.length = 0; DOORS_STATS.refused = {}; DOORS_STATS.byType = {};
  liftDoors(); shopDoors(); buildingDoors();
  DOORS_STATS.ms = Math.round(performance.now() - t0);
}

/** un seul maillage instancié : vantail (couleur de l'instance), chambranle plus sombre, poignée, seuil */
export function buildDoors() {
  if (DOORS_STATS.mesh) { scene.remove(DOORS_STATS.mesh); DOORS_STATS.mesh.geometry.dispose(); }
  if (!DOORS.length) return;
  const parts: [THREE.BufferGeometry, number][] = [];
  const bx = (w, h, d, x, y, z, k) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push([g, k]); };
  bx(0.86, 0.94, 0.05, 0, 0.47, 0.035, 1);           // vantail (la hauteur et la largeur viennent de l'instance)
  bx(0.07, 1.0, 0.1, -0.465, 0.5, 0.05, 0.4); bx(0.07, 1.0, 0.1, 0.465, 0.5, 0.05, 0.4); bx(1.0, 0.05, 0.1, 0, 0.975, 0.05, 0.4);   // chambranle
  bx(0.1, 0.018, 0.04, 0.33, 0.47, 0.075, 2.2);      // poignée claire
  bx(1.12, 0.05, 0.3, 0, 0.0, 0.14, 0.55);           // seuil
  bx(0.8, 0.3, 0.012, 0, 0.78, 0.062, 0.25);         // imposte sombre (vitrage)
  let nv = 0, ni = 0; for (const [g] of parts) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const [g, k] of parts) {
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    for (let i = 0; i < g.attributes.position.count; i++) col.set([k, k, k], (ov + i) * 3);
    for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.getX(i) + ov;
    ov += g.attributes.position.count; g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.InstancedMesh(geo, pbr({ vertexColors: true, roughness: 0.55 }), DOORS.length), o = new THREE.Object3D();
  DOORS.forEach((d, i) => { o.position.set(d.x, d.y, d.z); o.rotation.set(0, d.yaw, 0); o.scale.set(d.w, d.h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(d.col)); });
  m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  // pas d'élagage : 58 000 sommets en tout ; la sphère d'un maillage instancié est celle de sa géométrie (core.ts),
  // computeBoundingSphere() la viderait
  m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.name = 'portes';
  scene.add(m); DOORS_STATS.mesh = m;
}

/** porte la plus proche du joueur, s'il est à l'arrêt ou presque devant son seuil (1,8 m) */
export function nearDoor(r = 1.8) {
  if (!grounded() || P.vel.length() > 4.2) return null;
  let best = null, bd = r;
  for (const d of DOORS) { const dd = Math.hypot(d.ax - P.pos.x, d.az - P.pos.z); if (dd < bd) { bd = dd; best = d; } }
  return best ? { door: best, dist: bd } : null;
}
