// @ts-nocheck — module T16
/* T16 : entrer dans les bâtiments.
   - E devant une porte (doors.ts) : le monde se fige (comme en mode photo : simulation, chronos, remontées, skieurs) et
     l'on passe dans une scène à part, la pièce, construite à l'entrée d'après la graine de la porte (rooms.ts).
   - Vue par les fenêtres : le monde réel, capturé à l'entrée par une caméra cubique posée à la fenêtre (à l'étage du
     logement), sert de fond à la scène intérieure, orienté comme la façade. De jour, la lumière des fenêtres (lumière
     de surface) et le ciel éclairent la pièce ; la nuit, ses lampes.
   - À pied, à la première personne : ↑ ↓ pour marcher, ← → pour tourner, glisser pour regarder ; collisions avec les
     murs et les meubles. E : l'action proche (sortir, arrêter ou relancer la remontée, appeler le commerçant).
     Échap : sortir. Sur téléphone : le joystick et le bouton d'action.
   - Postes de contrôle : écrans vivants (synoptique des véhicules, état, vitesse, intervalle, horaires) et bouton
     d'arrêt / remise en marche de la remontée (L.stopped : elle s'arrête, on ne peut plus y monter jusqu'à la relance).
   - En sortant : sur le seuil, tourné vers l'extérieur, à l'arrêt ; la caméra est replacée derrière le skieur. Rien
     n'est enregistré dans les sauvegardes. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { $, IS_TOUCH, qName } from './core';
import { __set_camSnap } from './camera';
import { camera, post, renderer, scene, sky } from './render';
import { P, input, queued, stick } from './player';
import { H } from './terrain';
import { NIGHT, liftsOpen } from './night';
import { SKY } from './sky';
import { DOORS, doorName } from './doors';
import { chronoDisarm } from './chronos';
import { buildRoom, interiorMats } from './rooms';
import { BUILDINGS } from './assembly';
import { FLOOR } from './buildings';
import { PEOPLE, SHOP_ANCHORS } from './people';
import { showTrick } from './hud';
import { playerHuman, skier } from './humans';
import { openDialog } from './journal';

export const INSIDE = { quiet: false, warm: false, open: false, door: null as any, room: null as any, x: 0, z: 0, yaw: 0, pitch: -0.06, bob: 0, walk: 0, near: null as any, stats: null as any, drag: null as any, count: 0 };
let IS: any = null;
const now = () => ((window as any).__realNow ? (window as any).__realNow() : performance.now());

function ensure() {
  if (IS) return IS;
  RectAreaLightUniformsLib.init();
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 80);
  const hemi = new THREE.HemisphereLight('#e4edf7', '#6b5a48', 0.4); sc.add(hemi);
  const pts = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffd6a0', 0, 0, 2); sc.add(l); return l; });
  const rect = new THREE.RectAreaLight('#dfe9f5', 0, 2, 1.5); sc.add(rect);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  sc.environment = env;
  IS = { scene: sc, cam, hemi, pts, rect, env, cube: null, cubeCam: null, group: null, save: null };
  Object.defineProperty(INSIDE, 'IS', { value: IS, enumerable: false, configurable: true });   // pour les tests
  return IS;
}

/** la vue des fenêtres : le monde capturé autour d'un point (caméra cubique), sans recalcul des ombres */
function capture(d) {
  const size = IS_TOUCH || qName === 'low' ? 256 : 512;
  if (!IS.cube || IS.cube.width !== size) {
    if (IS.cube) IS.cube.dispose();
    IS.cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    IS.cubeCam = new THREE.CubeCamera(0.3, camera.far, IS.cube);
  }
  const p = viewPoint(d), near = d.camNear || 0.3;
  for (const c of IS.cubeCam.children) { c.near = near; c.far = camera.far; c.layers.mask = camera.layers.mask; c.updateProjectionMatrix(); }
  IS.cubeCam.position.set(p[0], p[1], p[2]); IS.cubeCam.updateMatrixWorld(true);
  const au = renderer.shadowMap.autoUpdate, sp = sky.position.clone();
  // le skieur se tient sur le seuil, à 0,75 m de la caméra : masqué pendant la capture (sinon, une silhouette géante
  // dans la vitre, le fond étant à l'infini)
  const vis = [skier && skier.root, playerHuman && playerHuman.root].filter(Boolean).map((o) => [o, o.visible]);
  for (const [o] of vis) o.visible = false;
  renderer.shadowMap.autoUpdate = false; sky.position.copy(IS.cubeCam.position);
  IS.cubeCam.update(renderer, scene);
  renderer.shadowMap.autoUpdate = au; sky.position.copy(sp);
  for (const [o, v] of vis) o.visible = v;
}
/** où regarde la fenêtre : devant la façade (à l'étage du logement), au centre de la cabine, dans la halle */
export function viewPoint(d) {
  if (d.cam) return d.cam;
  let y = d.y + 1.55;
  if (d.floor > 0 && d.bld != null) { const b = BUILDINGS[d.bld]; y = b.top + (b.gf || FLOOR) + (d.floor - 1) * FLOOR + 1.5; }
  return [d.x + d.nx * 0.45, y, d.z + d.nz * 0.45];
}

/** commerçant de ce commerce (T6 : il se tient devant sa vitrine) */
function shopPerson(d) {
  if (!d.q) return null;
  const an = SHOP_ANCHORS.find((a) => Math.hypot(a.x - d.q.x, a.z - d.q.z) < 0.05 && a.shop === d.q.k);   // sa vitrine à lui, pas celle d'à côté
  return an ? PEOPLE.find((p) => p.shop === an.shop && !p.hidden) || null : null;
}

/* réglages de lumière (calibrés sur captures, de jour et de nuit) */
export const LIGHT = { LAMP: 1.5, ENV: [0.003, 0.004], HEMI: [0.03, 0.18], RECT: 2.0 };   // l'environnement « pièce » de three.js est très lumineux : une touche de reflets seulement
let LAMP = LIGHT.LAMP, ENV = LIGHT.ENV, HEMI = LIGHT.HEMI, RECT = LIGHT.RECT;
function lightRoom(R) {
  ({ LAMP, ENV, HEMI, RECT } = LIGHT);
  const day = Math.max(0, Math.min(1, 1 - NIGHT.w)), dusk = Math.max(0, Math.min(1, (SKY.el || 0) * 6));
  IS.hemi.intensity = HEMI[0] + HEMI[1] * day; IS.hemi.color.set(day > 0.5 ? '#e4edf7' : '#9aa8c0');
  const L = R.lights.slice().sort((a, b) => b.I - a.I).slice(0, 3);
  const lampK = 0.55 + 0.45 * (1 - day);   // de jour, lampes un peu moins fortes (tout n'est pas allumé)
  IS.pts.forEach((l, i) => { const q = L[i]; if (!q) { l.intensity = 0; return; } l.position.set(q.x, q.y, q.z); l.color.copy(q.col); l.intensity = q.I * LAMP * lampK; q.pl = l; });
  for (const f of R.fires) if (f.light && f.light.pl) f.pl = f.light.pl;
  const w = R.win || { x: 0, y: 1.3, z: R.D / 2, w: 1.5, h: 1.5 };
  IS.rect.width = w.w; IS.rect.height = w.h; IS.rect.position.set(w.x, w.y, w.back ? -R.D / 2 + 0.02 : R.D / 2 - 0.02);
  IS.rect.lookAt(w.x, w.y, 0); IS.rect.intensity = RECT * day * (0.35 + 0.65 * dusk); IS.rect.color.set(day > 0.5 ? '#e8f0fa' : '#ffd9b0');
  IS.scene.environmentIntensity = ENV[0] + ENV[1] * day;
}

/** contrôle d'une pièce sans l'afficher (tests) : point d'apparition libre, sortie et actions atteignables à pied
 *  (parcours en largeur sur une grille de 10 cm), part du sol accessible, signature de variété */
export function checkRoom(d) {
  const ctx = { hour: SKY.hour, night: NIGHT.w, L: d.L, top: d.top, hours: NIGHT.open, open: () => true, person: d.q ? { name: 'Commerçant' } : null, exit: () => {}, stop: () => {}, talk: () => {} };   // commerçant fictif : le comptoir est vérifié partout
  const R = buildRoom(d, ctx), C = 0.1, nx = Math.ceil(R.W / C), nz = Math.ceil(R.D / C), seen = new Uint8Array(nx * nz);
  const at = (i) => [-R.W / 2 + ((i % nx) + 0.5) * C, -R.D / 2 + (((i / nx) | 0) + 0.5) * C];
  let free = 0; for (let i = 0; i < nx * nz; i++) { const [x, z] = at(i); if (R.free(x, z, RAD)) free++; }
  const s0 = Math.min(nz - 1, Math.max(0, Math.floor((R.spawn.z + R.D / 2) / C))) * nx + Math.min(nx - 1, Math.max(0, Math.floor((R.spawn.x + R.W / 2) / C)));
  const q = [s0]; let reach = 0;
  if (R.free(R.spawn.x, R.spawn.z, RAD)) { seen[s0] = 1; while (q.length) { const i = q.pop(); reach++; const ix = i % nx, iz = (i / nx) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue; const j = jz * nx + jx; if (seen[j]) continue; const [x, z] = at(j); if (!R.free(x, z, RAD)) continue; seen[j] = 1; q.push(j); } } }
  const reachAct = (a) => { for (let i = 0; i < nx * nz; i++) if (seen[i]) { const [x, z] = at(i); if (Math.hypot(x - a.x, z - a.z) < a.r * 0.85) return true; } return false; };
  const acts = R.acts.map((a) => ({ key: a.key || (a.exit ? 'exit' : 'act'), ok: reachAct(a) }));
  const sig = [d.type, R.W.toFixed(2), R.D.toFixed(2), R.n, R.solids.length].join('|');
  return { type: d.type, W: R.W, D: R.D, parts: R.n, solids: R.solids.length, lights: R.lights.length, spawnFree: R.free(R.spawn.x, R.spawn.z, RAD), reach: reach / Math.max(1, free), acts, sig, screens: R.screens.length };
}

/** pour les réglages : rééclaire la pièce courante */
export function relight() { if (INSIDE.room) lightRoom(INSIDE.room); }

/** entrer par la porte d */
export function enterDoor(d) {
  if (INSIDE.open || !d) return false;
  const t0 = now(); ensure();
  capture(d); const t1 = now();
  const ctx = {
    hour: SKY.hour, night: NIGHT.w, L: d.L, top: d.top, hours: NIGHT.open, open: () => liftsOpen(), person: shopPerson(d),
    exit: () => exitInterior(), stop: () => toggleLift(d.L), talk: () => { const p = shopPerson(d); if (p) openDialog(p); },
  };
  const R = buildRoom(d, ctx);
  if (IS.group) { IS.scene.remove(IS.group); disposeGroup(IS.group); }
  IS.group = R.toGroup(); IS.scene.add(IS.group);
  IS.scene.background = IS.cube.texture; IS.scene.backgroundIntensity = 1; IS.scene.backgroundRotation.set(0, -d.yaw, 0);
  lightRoom(R);
  for (const s of R.screens) { s.t = 1; drawScreen(s); }
  Object.assign(INSIDE, { open: true, door: d, room: R, x: R.spawn.x, z: R.spawn.z, yaw: R.spawn.yaw, pitch: -0.06, bob: 0, walk: 0, near: null });
  INSIDE.count++;
  chronoDisarm();   // S03 : entrer dans un bâtiment désarme la ligne DÉPART
  P.vel.set(0, 0, 0); queued.clear();
  // la chaîne de rendu passe sur la pièce ; occlusion ambiante à l'échelle d'une pièce
  const n8 = post.n8.configuration;
  IS.save = { aoRadius: n8.aoRadius, intensity: n8.intensity, distanceFalloff: n8.distanceFalloff };
  swap(true);
  n8.aoRadius = 0.6; n8.intensity = 1.6; n8.distanceFalloff = 0.6;
  blink();
  INSIDE.stats = { capture: Math.round(t1 - t0), build: Math.round(now() - t1), parts: R.n, meshes: IS.group.children.length, solids: R.solids.length, type: d.type };
  showTrick(doorName(d), IS_TOUCH ? 'Joystick : marcher · bouton : sortir' : '↑ ↓ marcher · ← → tourner · Échap : sortir');
  return true;
}

function swap(on) {
  const s = on ? IS.scene : scene, c = on ? IS.cam : camera;
  post.render.scene = s; post.render.camera = c; post.n8.scene = s; post.n8.camera = c;
}
function disposeGroup(g) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.userData.own !== false && (o.material.map instanceof THREE.CanvasTexture)) { o.material.map.dispose(); o.material.dispose(); } }); }
function blink() { const f = $('fade'); if (!f || INSIDE.quiet) return; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 40); }

/** ressortir : sur le seuil, tourné vers l'extérieur, à l'arrêt */
export function exitInterior() {
  if (!INSIDE.open) return false;
  const d = INSIDE.door;
  INSIDE.open = false; swap(false);
  Object.assign(post.n8.configuration, IS.save);
  if (IS.group) { IS.scene.remove(IS.group); disposeGroup(IS.group); IS.group = null; }
  IS.scene.background = null;
  P.pos.set(d.ax, H(d.ax, d.az), d.az); P.vel.set(0, 0, 0); P.yaw = d.yaw; P.edge = 0; P.charge = 0;
  queued.clear(); __set_camSnap(true);
  INSIDE.room = null; INSIDE.near = null;
  blink();
  return true;
}

/** poste de contrôle : arrêt ou remise en marche de la remontée */
export function toggleLift(L) {
  if (!L) return;
  L.stopped = !L.stopped;
  showTrick(L.stopped ? 'Remontée arrêtée' : 'Remontée relancée', L.name + (L.stopped ? ' · les véhicules s\'arrêtent, on ne peut plus monter' : ' · les véhicules repartent'));
  if (INSIDE.room) for (const s of INSIDE.room.screens) { s.t = 1; drawScreen(s); }
}

function drawScreen(s) { const g = s.cv.getContext('2d'); s.draw(g, s.cv.width, s.cv.height); s.tex.needsUpdate = true; }

const RAD = 0.28;
function moveTo(R, x, z) { return R.free(x, z, RAD); }

/** l'action la plus proche, devant soi (ou tout près) */
export function nearAct() {
  const R = INSIDE.room; if (!R) return null;
  const fx = Math.sin(INSIDE.yaw), fz = Math.cos(INSIDE.yaw);
  let best = null, bs = 1e9;
  for (const a of R.acts) {
    const dx = a.x - INSIDE.x, dz = a.z - INSIDE.z, d = Math.hypot(dx, dz); if (d > a.r) continue;
    const ahead = d < 0.6 ? 1 : (dx * fx + dz * fz) / d; if (ahead < 0.2) continue;
    const s = d - ahead * 0.5 + (a.exit ? 0.3 : 0); if (s < bs) { bs = s; best = a; }
  }
  return best;
}
export const actLabel = (a) => (a ? (typeof a.label === 'function' ? a.label() : a.label) : '');

/** E à l'intérieur : l'action proche, sinon rien (Échap ou le bouton tactile pour sortir) */
function interiorAction() {
  const a = nearAct();
  if (a) a.fn(); else if (IS_TOUCH) exitInterior(); else showTrick('Rien à faire ici', 'Approchez-vous de la porte, ou Échap pour sortir');
}

/** une image à l'intérieur (le monde reste figé) */
export function interiorFrame(dt, busy) {
  const R = INSIDE.room;
  for (const a of queued) if (a === 'action') interiorAction();
  queued.clear();
  if (!INSIDE.open) return;   // on vient de sortir
  if (!busy) {
    let fwd = 0, turn = 0;
    if (stick.on) { fwd = -stick.y; turn = -stick.x; }
    else { if (input.up) fwd += 1; if (input.down) fwd -= 0.7; if (input.left) turn += 1; if (input.right) turn -= 1; }
    INSIDE.yaw += turn * 1.9 * dt;
    const sp = fwd * (input.grab ? 2.4 : 1.5), dx = Math.sin(INSIDE.yaw) * sp * dt, dz = Math.cos(INSIDE.yaw) * sp * dt;
    if (dx && moveTo(R, INSIDE.x + dx, INSIDE.z)) INSIDE.x += dx;
    if (dz && moveTo(R, INSIDE.x, INSIDE.z + dz)) INSIDE.z += dz;
    INSIDE.walk = Math.abs(sp) > 0.05 ? Math.min(1, INSIDE.walk + dt * 4) : Math.max(0, INSIDE.walk - dt * 4);
    INSIDE.bob += dt * 7.5 * INSIDE.walk;
  }
  INSIDE.near = nearAct();
  // feu de cheminée, écrans (2 fois par seconde)
  for (const f of R.fires) {
    f.t += dt; const k = 0.82 + 0.12 * Math.sin(f.t * 13.1) + 0.08 * Math.sin(f.t * 7.3 + 1.3) + 0.05 * Math.sin(f.t * 23.7);
    if (f.pl) f.pl.intensity = f.base * k * (0.55 + 0.45 * Math.min(1, NIGHT.w + 0.4));
    f.meshes.forEach((m, i) => { m.scale.set(1, 0.75 + 0.35 * Math.abs(Math.sin(f.t * (5 + i) + i * 1.7)), 1); });
  }
  for (const s of R.screens) { s.t += dt; if (s.t > 0.5) { s.t = 0; drawScreen(s); } }
  const c = IS.cam; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix();
  c.position.set(INSIDE.x, 1.62 + Math.sin(INSIDE.bob) * 0.018 * INSIDE.walk, INSIDE.z);
  c.rotation.set(INSIDE.pitch, INSIDE.yaw + Math.PI, 0, 'YXZ');
}

/** regard à la souris ou au doigt (glisser sur l'image) */
export function initInteriorInput(canvas) {
  canvas.addEventListener('pointerdown', (e) => { if (INSIDE.open) INSIDE.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => { if (INSIDE.drag && INSIDE.drag.id === e.pointerId) INSIDE.drag = null; });
  canvas.addEventListener('pointermove', (e) => {
    const g = INSIDE.drag; if (!INSIDE.open || !g || g.id !== e.pointerId) return;
    INSIDE.yaw -= (e.clientX - g.x) * 0.005; INSIDE.pitch = Math.max(-0.9, Math.min(0.75, INSIDE.pitch - (e.clientY - g.y) * 0.004));
    g.x = e.clientX; g.y = e.clientY;
  });
}

/** compile les matières des pièces avec l'éclairage intérieur (une fois, à l'approche de la première porte) : la
 *  première entrée ne paie plus la compilation */
export function warmInteriors() {
  ensure(); const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  for (const m of interiorMats()) { const im = new THREE.InstancedMesh(geo, m, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.setColorAt(0, new THREE.Color('#ffffff')); g.add(im); }
  IS.scene.add(g); renderer.compile(IS.scene, IS.cam); IS.scene.remove(g); geo.dispose();
}
export function prewarm() { if (INSIDE.warm) return; INSIDE.warm = true; setTimeout(() => { try { warmInteriors(); } catch (e) { /* compilation à la première entrée */ } }, 0); }

export { DOORS };
export { shopPerson };
