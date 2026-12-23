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
   - En sortant : sur le seuil, tourné vers l'extérieur, à l'arrêt ; la caméra se place hors des murs (S08, sill-camera.ts)
     puis rejoint la vue normale. Rien n'est enregistré dans les sauvegardes. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { $, IS_TOUCH, qName } from './core';
import { __set_camSnap } from './camera';
import { sillBoxes, sillStart } from './sill-camera';
import { camera, post, renderer, scene, sky } from './render';
import { P, input, queued, stick } from './player';
import { H } from './terrain';
import { NIGHT, liftsOpen } from './night';
import { SKY } from './sky';
import { DOORS, doorName } from './doors';
import { chronoDisarm } from './chronos';
import { buildRoom, imat, interiorInstMats, interiorMats, screenMat } from './rooms';
import { paintPlan } from './pistes-plan';
import { flameGeo, flameMat, instGeo, kitGeo } from './room-kit';
import { BUILDINGS } from './assembly';
import { FLOOR } from './buildings';
import { PEOPLE, SHOP_ANCHORS } from './people';
import { hideTrick, showTrick } from './hud';
import { placeUtil } from './touch';
import { playerHuman, skier } from './humans';
import { openDialog } from './journal';

export const INSIDE = { quiet: false, warm: false, open: false, door: null as any, room: null as any, x: 0, z: 0, yaw: 0, pitch: -0.06, bob: 0, walk: 0, near: null as any, stats: null as any, drag: null as any, count: 0, t: 0 };
/** S06 : délai (s) pendant lequel « Sortir » n'est pas proposé après l'entrée : E puis E ne ressort plus aussitôt */
export const DOOR_WAIT = 0.6;
let IS: any = null;
const now = () => ((window as any).__realNow ? (window as any).__realNow() : performance.now());

function ensure() {
  if (IS) return IS;
  RectAreaLightUniformsLib.init();
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 80);
  const hemi = new THREE.HemisphereLight('#e4edf7', '#6b5a48', 0.4); sc.add(hemi);
  // S06 : une lumière à ombres (le feu, sinon la lampe la plus forte), carte calculée à l'entrée puis figée ; des appoints
  // sans ombre autour. Sur tactile, pas d'ombres et un appoint de moins.
  const pts = Array.from({ length: IS_TOUCH ? 4 : 5 }, () => { const l = new THREE.PointLight('#ffd6a0', 0, 0, 2); sc.add(l); return l; }), key = pts[0];
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 0.06; key.shadow.camera.far = 16; key.shadow.bias = -0.0015; key.shadow.normalBias = 0.012; key.shadow.radius = 5; key.shadow.autoUpdate = false;
  const rect = new THREE.RectAreaLight('#dfe9f5', 0, 2, 1.5); sc.add(rect);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  sc.environment = env;
  const envWarm = warmEnv();
  IS = { scene: sc, cam, hemi, pts, key, rect, env, envWarm, cube: null, cubeCam: null, group: null, save: null };
  Object.defineProperty(INSIDE, 'IS', { value: IS, enumerable: false, configurable: true });   // pour les tests
  return IS;
}
/** ombres du feu : pas en réglage bas ni sur tactile (six rendus de la pièce et un échantillonnage de plus par pixel) */
const shadowsOn = () => !IS_TOUCH && qName !== 'low';

/** la vue des fenêtres : le monde capturé autour d'un point (caméra cubique), sans recalcul des ombres */
function capture(d) {
  const size = (IS_TOUCH || qName === 'low' ? 256 : 512) * (d.kind === 'control' ? 2 : 1);   // S09 : postes vitrés sur trois côtés, dehors deux fois plus fin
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
  const L = R.lights.slice().sort((a, b) => (b.key || 0) - (a.key || 0) || b.I - a.I).slice(0, R.cosy ? IS.pts.length : 3);   // l'aîné (le feu, ou la lampe désignée par `key`) porte les ombres
  const lampK = (R.cosy ? 0.4 : 0.55) + (R.cosy ? 0.6 : 0.45) * (1 - day);   // de jour, lampes un peu moins fortes (tout n'est pas allumé)
  IS.key.castShadow = shadowsOn(); IS.key.shadow.needsUpdate = true;
  IS.pts.forEach((l, i) => { const q = L[i]; if (!q) { l.intensity = 0; return; } l.position.set(q.x, q.y, q.z); l.color.copy(q.col); l.intensity = q.I * LAMP * lampK; q.pl = l; });
  for (const f of R.fires) if (f.light && f.light.pl) f.pl = f.light.pl;
  const w = R.win || { x: 0, y: 1.3, z: R.D / 2, w: 1.5, h: 1.5 };
  IS.rect.width = w.w; IS.rect.height = w.h;
  if (w.side) { IS.rect.position.set(w.x + w.side * 0.03, w.y, w.z); IS.rect.lookAt(0, w.y - 0.5, w.z + 0.6); }   // fenêtre d'un mur latéral
  else { IS.rect.position.set(w.x, w.y, w.back ? -R.D / 2 + 0.02 : R.D / 2 - 0.02); IS.rect.lookAt(w.x, w.y, 0); }
  IS.rect.intensity = RECT * day * (0.35 + 0.65 * dusk); IS.rect.color.set(day > 0.5 ? '#e8f0fa' : '#ffd9b0');
  IS.scene.environment = IS.env; IS.scene.environmentIntensity = ENV[0] + ENV[1] * day;
  if (R.cosy) cosyLight(R, day);
}
/** S06 : ambiance « au coin du feu » : rebonds chauds, reflets ambrés ; la nuit, une seule note froide, la fenêtre */
export const COSY = { HEMI: [0.075, 0.42], ENV: [0.45, 0.5], BLUE: [0.034, 0.078, 0.22], RECTN: 0.5, RECTD: 9, BG: 0.4 };
/** S09 : familles de lieux (R.mood). « boutique » : chaude comme le bar, mais on y voit la marchandise ; « accueil » : halls et
 *  offices, plus claire et moins orangée ; « pratique » : locaux propres, blanc à peine chaud ; « poste » : postes des remontées,
 *  lampe de bureau et écrans, dehors rendu tel quel (BG) sans bleu dans la vitre (BLUE). Seuls les écarts avec COSY et COSY_LOOK sont donnés. */
export const MOODS = {
  boutique: { HEMI: [0.24, 0.5], ENV: [0.5, 0.6], look: { contrast: 1.14, sat: 1.06 } },
  accueil: { HEMI: [0.34, 0.6], ENV: [0.5, 0.65], look: { contrast: 1.1, sat: 1.02, shadow: [1.02, 0.99, 0.95], high: [1.02, 1.0, 0.98] } },
  poste: { HEMI: [0.1, 0.46], ENV: [0.26, 0.5], hemi: [1, 0.86, 0.72], BG: 1.15, BLUE: [0.004, 0.008, 0.02], RECTN: 0.35, look: { contrast: 1.12, sat: 1.06, shadow: [1.01, 1.0, 0.98], high: [1.01, 1.0, 0.99] } },
  pratique: { HEMI: [0.62, 0.8], ENV: [0.5, 0.7], hemi: [1, 0.88, 0.74], look: { contrast: 1.06, sat: 1.0, shadow: [1.0, 1.0, 0.99], high: [1.01, 1.0, 0.99] } },
};
function cosyLight(R, day) {
  const K = { ...COSY, ...(MOODS[R.mood] || null) }, h = IS.hemi, mix = (a, b) => a + (b - a) * day;
  h.color.setRGB(mix(1, 0.86), mix(0.62, 0.84), mix(0.36, 0.82)); h.groundColor.setRGB(mix(0.9, 0.7), mix(0.46, 0.55), mix(0.2, 0.42)); if (K.hemi) h.color.setRGB(mix(K.hemi[0], 0.92), mix(K.hemi[1], 0.92), mix(K.hemi[2], 0.9)); h.intensity = mix(K.HEMI[0], K.HEMI[1] * (R.win && R.win.side ? 2 : 1));   // petite fenêtre latérale (chalet) : le jour entre surtout en rebonds
  IS.scene.environment = IS.envWarm; IS.scene.environmentIntensity = mix(K.ENV[0], K.ENV[1]);
  IS.scene.backgroundIntensity = mix(K.BG, 1);
  const q = 1 - day; imat('dusk').color.setRGB(...K.BLUE.map((v) => Math.pow(v * q, 1 / 2.2)));
  if (q > 0.5) { IS.rect.color.setRGB(0.3, 0.48, 1); IS.rect.intensity = K.RECTN * q; } else IS.rect.intensity = K.RECTD * day * (R.win && R.win.side ? 1.6 : 1);
}
/** reflets d'une pièce chaude : boîte brune, feu au fond (−z), fenêtre bleue sur le côté */
function warmEnv() {
  const sc = new THREE.Scene(), G = new THREE.BoxGeometry(1, 1, 1), own = [], add = (x, y, z, a, b, c, r, g, l) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, l).convertLinearToSRGB(), side: THREE.DoubleSide }); own.push(m); const o = new THREE.Mesh(G, m); o.position.set(x, y, z); o.scale.set(a, b, c); sc.add(o); };
  add(0, 0, 0, 6, 2.8, 8, 0.16, 0.085, 0.035); add(0, 1.36, 0, 5.9, 0.02, 7.9, 0.05, 0.025, 0.01); add(0, -1.36, 0, 5.9, 0.02, 7.9, 0.07, 0.04, 0.02);
  add(0, -0.7, -3.9, 1.4, 0.7, 0.1, 9, 3.6, 0.9); add(0, -1.3, -2.6, 1.6, 0.02, 2.2, 0.5, 0.22, 0.07); add(-1.9, -0.2, -3, 0.8, 1.6, 0.6, 0.5, 0.34, 0.2); add(1.5, -0.3, 0, 0.3, 0.2, 3, 0.9, 0.5, 0.2); add(2.95, 0.1, -1.4, 0.05, 1, 1, 0.12, 0.22, 0.5);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(sc, 0.03).texture; pm.dispose(); G.dispose(); for (const m of own) m.dispose(); return t;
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
  IS.scene.background = IS.cube.texture; IS.scene.backgroundIntensity = 1; IS.scene.backgroundRotation.set(0, (R.bgTurn || 0) - d.yaw, 0);   // S06 : tourné vers la fenêtre du mur latéral, qui sinon montrerait la façade
  lightRoom(R);
  for (const s of R.screens) { s.t = 1; drawScreen(s); }
  Object.assign(INSIDE, { open: true, door: d, room: R, x: R.spawn.x, z: R.spawn.z, yaw: R.spawn.yaw, pitch: -0.06, bob: 0, walk: 0, near: null, t: 0 });
  INSIDE.count++; document.body.classList.add('inside');
  sillBoxes();   // S08 : décor de la caméra de sortie, prêt d'avance
  chronoDisarm();   // S03 : entrer dans un bâtiment désarme la ligne DÉPART
  P.vel.set(0, 0, 0); queued.clear();
  // la chaîne de rendu passe sur la pièce ; occlusion ambiante à l'échelle d'une pièce
  const n8 = post.n8.configuration;
  IS.save = { aoRadius: n8.aoRadius, intensity: n8.intensity, distanceFalloff: n8.distanceFalloff };
  swap(true); look(R.cosy ? { ...COSY_LOOK, ...((MOODS[R.mood] || {}).look || null), threshold: COSY_LOOK.threshold + 2.6 * (1 - NIGHT.w) } : null);   // de jour, la vaisselle près de la fenêtre ne doit pas rayonner
  n8.aoRadius = 0.6; n8.intensity = 1.6; n8.distanceFalloff = 0.6;
  blink();
  INSIDE.stats = { capture: Math.round(t1 - t0), build: Math.round(now() - t1), parts: R.n, meshes: IS.group.children.length, solids: R.solids.length, type: d.type };
  showTrick(doorName(d), '', 3);
  return true;
}

/** étalonnage et halo de la pièce (contraste, ombres brunes, halo du feu) ; null : ceux du monde, rendus tels quels */
export const COSY_LOOK = { contrast: 1.2, sat: 1.12, shadow: [1.04, 0.97, 0.9], high: [1.03, 1.0, 0.96], bloom: 0.2, radius: 0, threshold: 1.6, max: 8, mips: [1, 0.55, 0.22, 0.07, 0.03] };   // mips : halos serrés autour des ampoules et du feu, sans voile sur la pièce
let LOOK0 = null;
function look(k) {
  const g = post.grade.uniforms, b = post.bloom, c = post.clean.uniforms;
  if (k) {
    if (!LOOK0) LOOK0 = { contrast: g.uContrast.value, sat: g.uSat.value, shadow: g.uShadow.value.toArray(), high: g.uHigh.value.toArray(), bloom: b.strength, radius: b.radius, threshold: b.threshold, max: c.uMax.value, mips: b.compositeMaterial.uniforms.bloomFactors.value };
  } else { if (!LOOK0) return; k = LOOK0; LOOK0 = null; }
  g.uContrast.value = k.contrast; g.uSat.value = k.sat; g.uShadow.value.fromArray(k.shadow); g.uHigh.value.fromArray(k.high);
  b.strength = k.bloom; b.radius = k.radius; b.threshold = k.threshold; b.compositeMaterial.uniforms.bloomFactors.value = k.mips; c.uMax.value = k.max;
}
function swap(on) {
  const s = on ? IS.scene : scene, c = on ? IS.cam : camera;
  post.render.scene = s; post.render.camera = c; post.n8.scene = s; post.n8.camera = c;
}
/** libère ce qui est propre à la pièce : maillages fondus, tampons d'instances, écrans. Atomes, matières et textures du kit
 *  sont partagés entre les pièces et restent. */
function disposeGroup(g) { g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.userData.own) { o.material.map.dispose(); o.material.dispose(); } }); }
function blink() { const f = $('fade'); if (!f || INSIDE.quiet) return; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 40); }

/** ressortir : sur le seuil, tourné vers l'extérieur, à l'arrêt */
export function exitInterior() {
  if (!INSIDE.open) return false;
  const d = INSIDE.door;
  INSIDE.open = false; swap(false); look(null);
  Object.assign(post.n8.configuration, IS.save);
  if (IS.group) { IS.scene.remove(IS.group); disposeGroup(IS.group); IS.group = null; }
  IS.scene.background = null;
  P.pos.set(d.ax, H(d.ax, d.az), d.az); P.vel.set(0, 0, 0); P.yaw = d.yaw; P.edge = 0; P.charge = 0;
  queued.clear(); __set_camSnap(true); sillStart(d);   // S08 : vue de seuil, hors des murs
  INSIDE.room = null; INSIDE.near = null;
  document.body.classList.remove('inside'); hideTrick(); if (IS_TOUCH) placeUtil();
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

/** S06 : champ horizontal maximal : en format très allongé (téléphone couché), le feu et la table restent à une taille lisible */
const HFOV = 100 * Math.PI / 180;
const RAD = 0.28;
function moveTo(R, x, z) { return R.free(x, z, RAD); }

/** l'action la plus proche, devant soi (ou tout près) */
export function nearAct() {
  const R = INSIDE.room; if (!R) return null;
  const fx = Math.sin(INSIDE.yaw), fz = Math.cos(INSIDE.yaw);
  let best = null, bs = 1e9;
  for (const a of R.acts) {
    if (a.exit && INSIDE.t < DOOR_WAIT) continue;
    const dx = a.x - INSIDE.x, dz = a.z - INSIDE.z, d = Math.hypot(dx, dz); if (d > a.r) continue;
    const ahead = d < 0.6 ? 1 : (dx * fx + dz * fz) / d; if (ahead < 0.2) continue;
    const s = d - ahead * 0.5 + (a.exit ? 0.3 : 0); if (s < bs) { bs = s; best = a; }
  }
  return best;
}
export const actLabel = (a) => (a ? (typeof a.label === 'function' ? a.label() : a.label) : '');

/** E à l'intérieur : l'action proche, sinon rien (Échap ou le bouton tactile pour sortir) */
function interiorAction() {
  const a = nearAct();   // la sortie n'en fait pas partie pendant DOOR_WAIT
  if (a) a.fn(); else if (INSIDE.t < DOOR_WAIT) return; else if (IS_TOUCH) exitInterior(); else showTrick('Rien à faire ici', 'Approchez-vous de la porte, ou Échap pour sortir');
}

/** une image à l'intérieur (le monde reste figé) */
export function interiorFrame(dt, busy) {
  const R = INSIDE.room; INSIDE.t += dt;
  if (IS.key.castShadow !== shadowsOn()) { IS.key.castShadow = shadowsOn(); IS.key.shadow.needsUpdate = true; }   // qualité changée dans la pièce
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
    if (f.pl) f.pl.intensity = f.base * k * (0.5 + 0.5 * NIGHT.w);
    flameMat().uniforms.uT.value = f.t;
  }
  for (const s of R.screens) { s.t += dt; if (s.t > 0.5) { s.t = 0; drawScreen(s); } }
  const c = IS.cam; c.aspect = innerWidth / innerHeight; c.fov = Math.min(70, 2 * Math.atan(Math.tan(HFOV / 2) / c.aspect) * 180 / Math.PI); c.updateProjectionMatrix();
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
  ensure(); imat('plan'); paintPlan();   // S09 : le plan des pistes, peint une seule fois (0,1 à 0,3 s), ici plutôt qu'à la première entrée dans un office
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.1, 0.1, 0.1), own = [geo]; geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3));
  const cs = IS.key.castShadow; IS.key.castShadow = shadowsOn();
  for (const m of interiorMats()) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); const im = new THREE.InstancedMesh(geo, imat('needle'), 1); im.setMatrixAt(0, new THREE.Matrix4()); im.setColorAt(0, new THREE.Color('#ffffff')); im.castShadow = true; g.add(im); own.push(im); }   // en alternance : la matière d'ombre, commune, change de variante à chaque passage d'un maillage à des instances
  { const o = new THREE.Mesh(geo, screenMat()); o.receiveShadow = true; g.add(o); }   // S09 : écrans des postes
  for (const m of interiorInstMats()) { const im = new THREE.InstancedMesh(instGeo(kitGeo('bulb'), 'bulb'), m, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.setColorAt(0, new THREE.Color('#ffffff')); im.receiveShadow = im.castShadow = true; g.add(im); own.push(im); }
  const fg = flameGeo([[0, 0, 0, 0.1, 0.1, 0, 0]]); own.push(fg); g.add(new THREE.Mesh(fg, flameMat()));
  // S06 : une vraie image dans une petite cible du même format que la chaîne de rendu : compile() seul préparait les variantes
  // de l'écran (AgX, sRGB), jamais utilisées, et ni la carte d'ombres ni le fond de la fenêtre
  g.traverse((o) => { o.frustumCulled = false; }); g.position.set(0, 0, -3); const v = IS.cam, p = v.position.clone(), q = v.rotation.clone(), bg = IS.scene.background; v.position.set(0, 0, 0); v.rotation.set(0, 0, 0);
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: post.composer.renderTarget1.samples }), cube = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType, generateMipmaps: false }), t0 = renderer.getRenderTarget();
  IS.scene.background = cube.texture; IS.scene.add(g); renderer.setRenderTarget(rt);
  for (let i = 0; i < 2; i++) { IS.key.shadow.needsUpdate = true; renderer.render(IS.scene, v); }   // deux fois : la passe d'ombres du premier rendu ne connaît pas encore les lampes et compile une autre variante
  renderer.setRenderTarget(t0);
  IS.scene.remove(g); IS.scene.background = bg; v.position.copy(p); v.rotation.copy(q); rt.dispose(); cube.dispose(); IS.key.shadow.needsUpdate = true;
  for (const o of own) o.dispose(); IS.key.castShadow = cs;
}
export function prewarm() { if (INSIDE.warm) return; INSIDE.warm = true; setTimeout(() => { try { warmInteriors(); } catch (e) { /* compilation à la première entrée */ } }, 0); }

export { DOORS };
export { shopPerson };
