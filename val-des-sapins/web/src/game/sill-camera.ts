// @ts-nocheck — module S08
/* S08 : caméra de seuil. En sortant d'un bâtiment, le skieur est à 1,2 m de la façade : la caméra de poursuite (6,6 m
   derrière lui, 8,9 m sur tactile) tombait dans les murs.
   - À la sortie, sillPick() choisit la vue libre la plus proche de la vue normale parmi des candidates (angle autour du
     skieur, distance, hauteur) : hors des bâtiments et des gares, sous les balcons et les galeries, skieur visible.
   - Ensuite, sillFrame() passe après la caméra normale, qui continue d'être calculée sans rien changer à son état, et
     fait tourner la vue autour du skieur, de la vue de seuil (s = 0) à la vue normale (s = 1). s n'avance que si la place
     est libre : la caméra suit le mur puis passe derrière le skieur. À s = 1, elle s'efface : la caméra de ski est alors
     exactement celle qu'elle aurait été sans sortie de bâtiment.
   - Le décor est réduit à des rectangles (emprise, et débord au-dessus duquel il y a balcons, galerie ou toit). Aucun
     tirage, rien n'est enregistré. */
import * as THREE from 'three';
import { BUILDINGS, FURN } from './assembly';
import { DECKS, FLOOR, SOCLES } from './buildings';
import { cabinOf } from './doors';
import { inAnyStation } from './exits';
import { FUNI, stationStyle } from './fauna';
import { LAMPS } from './lamps';
import { PEOPLE } from './people';
import { LIFTS } from './pistes';
import { P } from './player';
import { camera } from './render';
import { addedBlocks } from './station-ajouts';
import { CARS } from './voitures';
import { H, obstacles } from './terrain';

export const SILL = { on: false, fresh: false, door: null as any, a: 0, d: 0, h: 0, s: 0, k: 1, wait: 0, turn: 0, out: true, x: 0, z: 0 };
const MARGIN = 0.4, GROUND = 0.9, HEAD = 1.7, TIME = 1.0, LEAP = 0.36, NEAR = 0.7, AMAX = 74 * Math.PI / 180, DMIN = 2;
const pos = new THREE.Vector3(), look = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* ---- le décor en rectangles : { x, z, c, s (rotation), hw, hd (demi-emprise), ov, ceil, step (débord, son dessous, hauteur
   d'étage), lo (dessous d'un pont) } ---- */
let BOXES = null;
/** construits une fois, en entrant dans une pièce (interiors.ts) : rien à faire à la sortie */
export function sillBoxes() {
  if (BOXES) return BOXES;
  BOXES = [];
  const add = (x, z, rot, w, d, ov, ceil, step = 0, lo = -1e9) => BOXES.push({ x, z, c: Math.cos(rot), s: Math.sin(rot), hw: w / 2, hd: d / 2, ov, ceil, step, lo, r: Math.hypot(w, d) / 2 + ov + 1 });
  for (const b of BUILDINGS) {
    const bridge = b.bridge || b.type === 'bridge', e = b.type === 'chalet' || b.type === 'paquebot' ? 0.6 : 0.1;   // soubassement plus large que l'emprise
    if (bridge) add(b.x, b.z, b.rot, b.w, b.d, 0, 1e9, 0, b.top - 1);
    else add(b.x, b.z, b.rot, b.w + e, b.d + e, 2.7, b.top + (b.type === 'chalet' ? 2.0 : 3.1), FLOOR);
  }
  for (const q of SOCLES) add(q.x, q.z, q.rot, q.w + 0.1, q.d + 0.1, 0, 1e9);   // B45 : socle vitré, hors de l'emprise de l'aile
  for (const L of LIFTS) for (const top of [false, true]) {
    const E = top ? L.T : L.B, C = cabinOf(L, top), back = top ? 1 : -1, st = stationStyle(L), g = H(E.x, E.z);
    const at = (cx, cz, w, d, ov, ceil) => add(E.x + cx * Math.cos(L.yaw) + cz * Math.sin(L.yaw), E.z - cx * Math.sin(L.yaw) + cz * Math.cos(L.yaw), L.yaw, w, d, ov, ceil);
    if (C) at(C.cx, C.cz, C.w, C.d, 0.6, g + 2.2);
    if (st === 'omega' || st === 'tsd') at(0, back * -6, 2 * L.off + 2.6, 21, 0, 1e9);   // capot et sa charpente
    else if (st === 'tsf') at(0, back * 1.2, 2 * L.off + 1.4, 8.6, 0, 1e9);
    else if (st === 'tbar') at(0, back * 2.2, 3.4, 5, 0.9, g + 2.2);
    else if (st === 'funiplagne' && !top) {   // S10 : halle, préau devant la porte, corps fermé de l'aile, piliers
      const F = FUNI, xc = (F.x0 + F.x1) / 2, w = F.x1 - F.x0; at(xc, (F.z0 + F.z1) / 2, w, F.z1 - F.z0, 11.5, g + 3.6);
      for (const [za, zb, , kind] of F.wing) if (kind) at((F.wx0 + F.x0) / 2, (za + zb) / 2, F.x0 - F.wx0, zb - za, 0.4, 1e9);
      for (const z of [F.porch, (F.porch + F.z1) / 2, F.z1]) at(xc, z, w + 2, 2.6, 0, 1e9);
      for (const z of [-1.6, 12.4]) at(F.wx0 + 0.2, z, 1, 1, 0, 1e9);
    }
  }
  return BOXES;
}
let near = [], gates = false;   // ceux qui touchent aux abords du skieur, triés une fois par image ; une gare est-elle proche ?
const nearby = () => {
  gates = LIFTS.some((L) => Math.hypot(P.pos.x - L.B.x, P.pos.z - L.B.z) < 70 || Math.hypot(P.pos.x - L.T.x, P.pos.z - L.T.z) < 70);
  near = sillBoxes().filter((b) => Math.abs(P.pos.x - b.x) < b.r + 40 && Math.abs(P.pos.z - b.z) < b.r + 40);
};

/** petits objets autour de la porte (sapins, poteaux, mobilier, commerçants), en cercles [x, z, r, sommet] : évités pour choisir la
 *  vue, pas ensuite */
let things = [];
function around(x, z) {
  things = [];
  const add = (q, r, h = 99) => { if (Math.abs(q.x - x) < 12 && Math.abs(q.z - z) < 12) things.push([q.x, q.z, Math.min(r, Math.hypot(q.x - x, q.z - z) - 0.3), H(q.x, q.z) + h]); };   // collé au skieur : ne doit pas tout interdire
  for (const o of obstacles) if (o.r < 2) add(o, o.r + 0.2);
  for (const l of LAMPS.list) add(l, 0.25);
  for (const p of PEOPLE) if (!p.hidden) add(p, 0.45, 1.9);
  for (const g of FURN) if (g.userData.radius <= 6) add(g.userData.c, 1.45, g.userData.top);   // pas les filets
  for (const c of CARS.list) add(c, 2.1, 1.7);   // S10, lot 3 : voitures garées
}
function clearThings(cx, cy, cz) {
  const dx = P.pos.x - cx, dz = P.pos.z - cz, l2 = dx * dx + dz * dz;
  for (const [x, z, r, top] of things) {
    const t = Math.max(0, Math.min(0.85, ((x - cx) * dx + (z - cz) * dz) / l2)), q = Math.hypot(cx + dx * t - x, cz + dz * t - z);
    if (q < r + (1 - t) * 0.4 && cy + (P.pos.y + 0.8 - cy) * t < top) return false;   // plus de marge près de la caméra
  }
  for (const t of DECKS) { const u = cx - t.cx, v = cz - t.cz, c = Math.cos(t.rot), q = Math.sin(t.rot); if (Math.abs(u * c - v * q) < t.W / 2 + 0.4 && Math.abs(u * q + v * c) < t.D / 2 + 0.4) return false; }
  return true;
}

/** la place (cx, cy, cz) est-elle libre ? BODY : hors des murs et des débords ; VIEW : et le skieur est visible ; DOOR : et la
 *  porte ne le cache pas ; PICK : et hors de l'emprise des ponts et des petits objets */
const NONE = -1, BODY = 0, VIEW = 1, DOOR = 2, PICK = 3;
function clear(cx, cy, cz, want) {
  const px = P.pos.x, py = P.pos.y, pz = P.pos.z, B = near;
  if (want >= DOOR) {   // la porte elle-même dépasse parfois de l'angle du mur
    const D = SILL.door, n = (cx - D.x) * D.nx + (cz - D.z) * D.nz, m = (px - D.x) * D.nx + (pz - D.z) * D.nz, t = (0.05 - n) / (m - n);
    if (n < 0.05 && Math.abs((cx + (px - cx) * t - D.x) * D.nz - (cz + (pz - cz) * t - D.z) * D.nx) < D.w / 2 + 0.35) return false;
    if (want === PICK && !clearThings(cx, cy, cz)) return false;
  }
  for (let i = 0; i < B.length; i++) {
    const b = B[i], dx = cx - b.x, dz = cz - b.z; if (Math.abs(dx) > b.r + 17 || Math.abs(dz) > b.r + 17 || (cy < b.lo && want !== PICK)) continue;
    const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c, au = Math.abs(u), av = Math.abs(v);
    if (au < b.hw + MARGIN && av < b.hd + MARGIN) return false;
    let ceil = b.ceil; while (b.step && ceil < py + HEAD) ceil += b.step;   // neige plus haute que le rez-de-chaussée : le balcon suivant
    if (cy > ceil && au < b.hw + b.ov && av < b.hd + b.ov) return false;
    if (want === BODY) continue;
    // segment caméra → skieur contre l'emprise (repère du bâtiment, méthode des tranches)
    const qx = px - b.x, qz = pz - b.z, du = qx * b.c - qz * b.s - u, dv = qx * b.s + qz * b.c - v;
    const m = want >= DOOR ? 0.35 : 0, hw = b.hw + m, hd = b.hd + m;   // au choix de la vue : épaules comprises
    let t0 = 0, t1 = 1;
    if (Math.abs(du) > 1e-6) { const a = (-hw - u) / du, e = (hw - u) / du; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e)); } else if (au > hw) t1 = -1;
    if (Math.abs(dv) > 1e-6) { const a = (-hd - v) / dv, e = (hd - v) / dv; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e)); } else if (av > hd) t1 = -1;
    if (t0 < t1) return false;
    if (cy > ceil) for (let k = 1; k < 8; k++) {   // vue plongeante à travers un balcon ou une galerie
      const t = k / 8; if (cy + (py + HEAD - cy) * t > ceil + 0.1 && Math.abs(u + du * t) < hw + b.ov && Math.abs(v + dv * t) < hd + b.ov) return false;
    }
  }
  if (addedBlocks(cx, cz, MARGIN, want === BODY ? null : px, pz)) return false;   // S10 : bâtiments ajoutés
  if (SILL.out && gates && inAnyStation(cx, cz, MARGIN)) return false;
  if (want !== BODY) for (let k = 1; k < 6; k++) { const t = k / 6; if (H(cx + (px - cx) * t, cz + (pz - cz) * t) > cy + (py + 0.3 - cy) * t) return false; }   // relief
  return true;
}

/** vue de seuil de la porte : la plus proche de la vue normale (distance D, hauteur h, toutes deux depuis le skieur) */
export function sillPick(d, D, h) {
  SILL.a = AMAX; SILL.d = DMIN; SILL.h = 1.6; nearby(); around(P.pos.x, P.pos.z);
  return search(d, D, h, PICK) || search(d, D, h, DOOR) || search(d, D, h, BODY);
}
function search(d, D, h, want) {
  let best = 1e9;
  for (let i = 0; i <= 6; i++) for (const sg of [1, -1]) {
    const a = i * AMAX / 6 * sg, ang = d.yaw + Math.PI + a, sx = Math.sin(ang), sz = Math.cos(ang); if (!i && sg < 0) continue;
    for (let r = D; r >= DMIN; r *= 0.9) {
      const cost = i / 6 + (1 - r / D) * 1.2; if (cost >= best) continue;
      const x = P.pos.x + sx * r, z = P.pos.z + sz * r, g = H(x, z) + GROUND, y0 = P.pos.y + 1 + (h - 1) * r / D;   // même plongée que la vue normale
      for (const dy of [0, -0.6, 1]) {   // hauteur voulue, puis plus bas (sous une galerie), puis plus haut (talus)
        const y = Math.max(g, y0 + dy), c = cost + (dy ? 0.1 : 0) + Math.abs(y - y0) * 0.15;
        if (c < best && clear(x, y, z, want)) { best = c; SILL.a = a; SILL.d = r; SILL.h = y - P.pos.y; break; }
      }
    }
  }
  return best < 1e9;
}

/** à la sortie d'un bâtiment (interiors.ts) ; la vue est choisie à l'image suivante */
export function sillStart(d) { SILL.on = SILL.fresh = true; SILL.door = d; SILL.x = d.ax; SILL.z = d.az; }

const N = { n: 0, r: 0, h: 0 }, last = new THREE.Vector3();   // caméra normale vue du skieur (référence d'angle, distance, hauteur) ; vue précédente
const ease = (s) => s * s * (3 - 2 * s);
/** place la vue à l'avancement s et au rapprochement k ; vrai si elle est libre et à moins de leap de la précédente */
function place(s, k, want, leap = 0) {
  const e = ease(s), ang = N.n + SILL.a - SILL.turn * e, r = (SILL.d + (N.r - SILL.d) * e) * k;
  pos.set(P.pos.x + Math.sin(ang) * r, 0, P.pos.z + Math.cos(ang) * r);
  pos.y = Math.max(H(pos.x, pos.z) + GROUND, P.pos.y + 1.6 + (SILL.h + (N.h - SILL.h) * e - 1.6) * k);   // tout près : hauteur d'épaule
  if ((leap && pos.distanceTo(last) > leap) || (want !== NONE && !clear(pos.x, pos.y, pos.z, want))) return false;
  SILL.s = s; SILL.k = k; return true;
}

/** une image : camPos et camLook sont ceux de la caméra normale, déjà calculés, et ne sont pas modifiés */
export function sillFrame(dt, snap, camPos, camLook) {
  const S = SILL, d = S.door;
  // une remontée, la motoneige, une chute, un tunnel ou une téléportation rendent la main aussitôt
  if ((P.state !== 'ski' && P.state !== 'air' && P.state !== 'walk') || P.tunnel || (snap && !S.fresh) || Math.hypot(P.pos.x - S.x, P.pos.z - S.z) > (S.fresh ? 1 : 5)) { S.on = false; return; }
  S.x = P.pos.x; S.z = P.pos.z; nearby();
  if (S.fresh || S.out) S.out = !inAnyStation(P.pos.x, P.pos.z, 0);   // skieur dans l'enceinte d'une gare : seuls ses volumes bâtis comptent, jusqu'à la fin
  const ox = camPos.x - P.pos.x, oz = camPos.z - P.pos.z;
  N.n = d.yaw + Math.PI; N.r = Math.hypot(ox, oz); N.h = camPos.y - P.pos.y;
  if (S.fresh) {
    S.fresh = false; S.s = 0; S.k = 1; S.wait = 0; around(P.pos.x, P.pos.z);
    if (clear(camPos.x, camPos.y, camPos.z, PICK)) { S.on = false; return; }   // vue normale déjà libre
    sillPick(d, N.r, N.h); S.turn = S.a; last.set(P.pos.x + Math.sin(N.n + S.a) * S.d, P.pos.y + S.h, P.pos.z + Math.cos(N.n + S.a) * S.d);
  }
  S.turn += wrap(N.n + S.a - Math.atan2(ox, oz) - S.turn);   // écart d'angle avec la vue normale, suivi sans saut de tour
  const free = clear(camPos.x, camPos.y, camPos.z, BODY), want = free ? BODY : VIEW, s0 = S.s, k0 = S.k;
  const s1 = Math.min(1, s0 + dt / TIME * (2 - k0) / Math.max(1, Math.abs(S.turn) / 1.7));   // plus lente pour un grand tour
  const kn = Math.min(k0, NEAR / (S.d + (N.r - S.d) * ease(s0)));   // au plus près : 0,7 m du skieur
  const k1 = S.wait > 0.1 ? Math.max(kn, k0 - 2.5 * dt) : Math.min(1, k0 + 1.6 * dt);   // retenue alors que la vue normale est libre : passer au plus près
  if (s1 === 1 && k1 === 1 && free && ((s0 > 0.995 && k0 === 1) || camPos.distanceTo(last) < LEAP)) { S.on = false; return; }
  // jusqu'où la place est libre devant : s y va en douceur, sans à-coup au ras du mur
  let sf = s0, ok = false;
  while (sf < 1 && sf < s0 + 0.24) { const q = Math.min(1, sf + 0.02); if (!place(q, k1, want) && !place(q, k0, want)) break; sf = q; }
  if (sf > s0) { const s = Math.min(s1, s0 + (sf - s0) * Math.min(1, 12 * dt) + 0.05 * dt); ok = place(s, k1, want) || place(s, k0, want); }
  // sinon rester ; sinon s'écarter un peu, d'un côté ou de l'autre ; sinon se rapprocher du skieur
  ok = ok || place(s0, k1, BODY) || place(s0, k0, BODY);
  for (let i = 1; i < 40 && !ok; i++) ok = place(Math.max(0, s0 - i * 0.005), k0, BODY, LEAP) || place(Math.min(1, s0 + i * 0.005), k0, BODY, LEAP);
  for (let i = 1, a = S.a; i < 9 && !ok; i++) for (const g of [1, -1]) { S.a = a + g * i * 0.005; ok = Math.abs(S.a) < 1.5 && place(s0, k0, BODY, LEAP); if (ok) break; S.a = a; }   // jamais de face
  for (let i = 1; i < 6 && !ok; i++) ok = place(s0, Math.max(kn, k0 - i * 0.01), BODY, LEAP);
  if (!ok) place(s0, Math.max(kn, k0 - LEAP / N.r), NONE);
  S.wait = free ? Math.max(0, Math.min(0.3, S.wait + (sf < Math.min(1, s0 + 0.05) ? dt : -dt / 2))) : 0;
  last.copy(pos);
  const e = ease(S.s), f = 1.2 * Math.min(1, camera.aspect / 1.5);   // regard un peu devant le skieur : on voit où l'on va
  look.set(P.pos.x + d.nx * f, P.pos.y + 1, P.pos.z + d.nz * f).lerp(camLook, e);
  camera.position.copy(pos); camera.lookAt(look);
}

/* S11 : à pied, on longe les façades. La vue normale (derrière le marcheur) est gardée tant qu'elle est libre ; sinon, la plus
   proche d'elle parmi des vues plus près ou de côté, avec un amortissement. camPos et camLook ne sont pas modifiés. */
export const WCAM = { on: false, a: 0, k: 1, x: 1e9, z: 1e9 };
const WA = [0, 0.3, 0.6, 0.9, 1.2, 1.5], WK = [1, 0.78, 0.6, 0.46];
export function walkFrame(dt, snap, camPos, camLook) {
  const W = WCAM; if (P.tunnel) { W.on = false; return; }
  if (!W.on || snap) { W.a = 0; W.k = 1; W.x = 1e9; }
  if (Math.hypot(P.pos.x - W.x, P.pos.z - W.z) > 6) { W.x = P.pos.x; W.z = P.pos.z; nearby(); SILL.out = !inAnyStation(P.pos.x, P.pos.z, 0); }
  const ox = camPos.x - P.pos.x, oz = camPos.z - P.pos.z, r = Math.hypot(ox, oz), n = Math.atan2(ox, oz), h = camPos.y - P.pos.y;
  const at = (a, k) => { const x = P.pos.x + Math.sin(n + a) * r * k, z = P.pos.z + Math.cos(n + a) * r * k; pos.set(x, Math.max(H(x, z) + GROUND, P.pos.y + 1.6 + (h - 1.6) * k), z); return clear(pos.x, pos.y, pos.z, VIEW); };
  let ba = 0, bk = 1;
  if (!at(0, 1)) {
    let best = 1e9; ba = W.a; bk = WK[3];
    for (const a of WA) for (const g of a ? [1, -1] : [1]) for (const k of WK) {
      const c = a * 0.8 + (1 - k) * 1.5 + Math.abs(a * g - W.a) * 0.45; if (c < best && at(a * g, k)) { best = c; ba = a * g; bk = k; }
    }
  }
  const e = snap || !W.on ? 1 : 1 - Math.exp(-dt * (bk < W.k || ba !== 0 ? 7 : 2.5)); W.on = true;
  W.a += (ba - W.a) * e; W.k += (bk - W.k) * e;
  if (Math.abs(W.a) < 0.004 && W.k > 0.996) { W.a = 0; W.k = 1; return; }
  let k = W.k; while (!at(W.a, k) && k > 0.3) k -= 0.06;   // en chemin entre deux vues : au ras du mur, plus près
  if (k < W.k) W.k = Math.max(k, 0.3);
  look.set(P.pos.x, P.pos.y + 1.1, P.pos.z).lerp(camLook, Math.max(0, 1 - Math.abs(W.a) / 0.9) * W.k);
  camera.position.copy(pos); camera.lookAt(look);
}
