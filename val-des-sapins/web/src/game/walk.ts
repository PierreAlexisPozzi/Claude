// @ts-nocheck — typage strict progressif à venir, comme les autres modules du jeu.
/* S11 : marcher dehors, les skis sur l'épaule (état P.state === 'walk').

   - K (ou « À pied » au doigt) à l'arrêt : on déchausse. Les skis des pieds sont cachés, une copie (mêmes géométries, mêmes
     matières, donc autant d'appels de dessin) est portée sur l'épaule droite, semelle contre semelle, main droite dessus ;
     les deux bâtons passent dans la main gauche.
   - Mêmes commandes qu'à l'intérieur des bâtiments : ↑ ↓ avancer et reculer, ← → tourner, Maj courir. On ne glisse pas, on
     ne tombe pas ; les obstacles écartent le marcheur (collideObstacles, dont les chutes demandent plus de 4,5 m/s).
   - La foulée avance dans la simulation (P.walk.ph, sans aucun tirage) : l'animation, les bruits de pas et les traces la lisent.
   - Aucune donnée de sauvegarde. */
import * as THREE from 'three';
import { sfx } from './audio';
import { IS_TOUCH, clamp, lerp } from './core';
import { showTrick } from './hud';
import { skier } from './humans';
import { SLOW, inSlowZone } from './patrol';
import { SN, zoneAt } from './pistes';
import { onRoad } from './routes';
import { P, clampWorld, collideObstacles, currentSnow, groundN, groundY, input, pushOutObstacles, stick, steerIn, updateTunnel } from './player';

export const WALKING = { SPEED: 1.8, RUN: 4, BACK: 1.1, TURN: 2.2, STOP: 2, BEND: 0.6, STEEP: 0.84 };   // m/s, rad/s, s ; STEEP : tangente de 40°
const snowK = (st) => (st === SN.POUDREUSE ? 0.6 : st === SN.TRAFOLLE ? 0.75 : st === SN.BOSSES ? 0.8 : 1);

/** à skis ou à pied, au sol : états où l'on peut entrer, parler, embarquer */
export const grounded = () => P.state === 'ski' || P.state === 'walk';

/** neige tassée par les passants : fronts de neige, rues et parkings (la carte de neige y dit souvent « poudreuse ») */
const packed = (x, z) => inSlowZone(x, z) || onRoad(x, z, 1);
/** à l'arrêt en station, sans rien d'autre à faire : proposer de marcher (hud.ts, touch.ts) */
export const offerWalk = () => P.state === 'ski' && P.stillT > 1.5 && (SLOW.inZone || packed(P.pos.x, P.pos.z));

let TOLD = false;   // le conseil « pour rechausser » n'est montré que jusqu'au premier rechaussage
export function toggleWalk() {
  if (P.state === 'walk') { skisOn(); return; }
  if (P.state === 'sled') { showTrick('Descends d\'abord', IS_TOUCH ? 'Touche « Moto » pour descendre' : 'V pour descendre de la motoneige'); return; }
  if (P.state !== 'ski') return;
  if (P.vel.length() > WALKING.STOP) { showTrick('Arrête-toi d\'abord', IS_TOUCH ? 'Freine, puis déchausse' : 'Freine (↓), puis K pour déchausser'); return; }
  P.state = 'walk'; P.vel.set(0, 0, 0);
  P.walk = { v: 0, ph: 0, n: 0, bend: WALKING.BEND, fall: 0, run: 0 };
  P.edge = 0; P.charge = 0; P.tuck = 0; P.brake = 0; P.skid = 0; P.press = null; P.pressV = 0; P.climb = null; P.revertT = 0; P.skating = false; P.stillT = 0; P.jolt = 0; P.yawRate = 0; P.sinkT = 0; P.pitch = 0;
  sfx.burst(1500, 0.08, 0.12);
  if (!TOLD) showTrick('À pied', IS_TOUCH ? 'Bouton « Skis » pour rechausser' : 'K pour rechausser · Maj pour courir');
}

/** rechausser : skis à plat, en travers de la pente s'il y en a une, pour ne pas partir tout seul */
function skisOn() {
  if (P.walk.fall > 0) return;
  groundN(P.pos.x, P.pos.z, _n);
  if (Math.hypot(_n.x, _n.z) > 0.03) {
    const a = Math.atan2(_n.x, _n.z), d = (b) => Math.atan2(Math.sin(b - P.yaw), Math.cos(b - P.yaw)), d1 = d(a + Math.PI / 2), d2 = d(a - Math.PI / 2);
    P.yaw += Math.abs(d1) < Math.abs(d2) ? d1 : d2;
  }
  P.state = 'ski'; P.vel.set(0, 0, 0); P.stillT = 0; P.compress = 1; P.eatJump = input.jump;
  sfx.burst(1100, 0.1, 0.16); TOLD = true;
}

export function stepWalk(dt) {
  const w = P.walk, st = currentSnow(), S = WALKING;
  P.snow = st; P.zone = P.tunnel ? P.tunnel.piste.idx : zoneAt(P.pos.x, P.pos.z); P.offPiste = st === SN.POUDREUSE || st === SN.TRAFOLLE;
  w.soft = P.offPiste && !packed(P.pos.x, P.pos.z);
  if (w.bend > 0) { w.bend = Math.max(0, w.bend - dt); P.vel.set(0, 0, 0); return; }
  const fwd = stick.on ? -stick.y : (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const turn = steerIn(), run = input.grab && fwd > 0;
  P.yaw += turn * S.TURN * dt;
  const x0 = P.pos.x, z0 = P.pos.z, gh = groundY(x0, z0), dir = fwd < 0 ? -1 : 1, dx = Math.sin(P.yaw) * dir, dz = Math.cos(P.yaw) * dir;
  // pente devant soi : on ralentit en montée, un peu en forte descente ; au-delà de 40° en montée, on n'avance plus
  const grade = (groundY(x0 + dx * 0.6, z0 + dz * 0.6) - gh) / 0.6;
  const hill = grade > 0 ? clamp(1 - grade * 1.05, 0.25, 1) : clamp(1 + grade * 0.45, 0.6, 1);
  const top = (fwd < 0 ? S.BACK : run ? S.RUN : S.SPEED) * Math.min(1, Math.abs(fwd)) * hill * (w.soft || !P.offPiste ? snowK(st) : 1);
  const want = grade > S.STEEP ? 0 : top * dir * (fwd ? 1 : 0);
  w.v += (want - w.v) * Math.min(1, dt * (want ? 7 : 11)); if (!want && Math.abs(w.v) < 0.05) w.v = 0;
  w.run += ((run ? 1 : 0) - w.run) * Math.min(1, dt * 6);
  const px = P.pos.x, pz = P.pos.z;
  P.vel.set(Math.sin(P.yaw) * w.v, 0, Math.cos(P.yaw) * w.v);
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
  clampWorld(); updateTunnel();
  // coin formé par deux obstacles qui se chevauchent : on répète l'écartement jusqu'à ce qu'il ne bouge plus
  if (collideObstacles() && !P.tunnel) for (let i = 0; i < 6; i++) { const qx = P.pos.x, qz = P.pos.z; pushOutObstacles(); if (Math.hypot(P.pos.x - qx, P.pos.z - qz) < 1e-3) break; }
  // sol : on suit le relief ; au bord d'une marche (tremplin, half-pipe), petite chute amortie
  const g1 = groundY(P.pos.x, P.pos.z);
  if (P.pos.y > g1 + 0.4 || w.fall > 0) { w.fall += 9.81 * dt; P.pos.y -= w.fall * dt; if (P.pos.y <= g1) { P.pos.y = g1; w.fall = 0; } } else P.pos.y = g1;
  // vitesse réelle (le mur, l'arbre ou la voiture en a peut-être pris une part), et foulée d'autant
  const mx = P.pos.x - px, mz = P.pos.z - pz, real = Math.min(Math.hypot(mx, mz) / dt, Math.abs(w.v)), k = Math.hypot(mx, mz) > 1e-6 ? real / Math.hypot(mx, mz) : 0;
  P.vel.set(mx * k, 0, mz * k); P.vel.y = real > 0.01 && !w.fall ? (g1 - gh) / dt : 0; if (Math.abs(P.vel.y) > 4) P.vel.y = 0;
  const g = gait(real, w.run);
  w.ph += real * g.duty / (2 * g.A) * dt * (w.v < 0 ? -1 : 1);
  P.stillT = real < 0.1 && !turn ? P.stillT + dt : 0;
}

/** demi-amplitude du pied (m), part d'appui du cycle, levée du pied : l'appui recule exactement à la vitesse du marcheur */
export const gait = (v, run) => ({ A: clamp(lerp(0.12 + 0.14 * v, 0.24 + 0.05 * v, run), 0.12, 0.44), duty: lerp(0.62, 0.42, run), lift: lerp(0.09, 0.17, run) });

/** position du pied dans son cycle t : z (m), levée, inclinaison (+ : pointe en bas), appui */
export function footCycle(t, g) {
  t -= Math.floor(t);
  if (t < g.duty) { const u = t / g.duty; return { z: g.A * (1 - 2 * u), y: 0, p: u < 0.15 ? -0.22 * (1 - u / 0.15) : u > 0.75 ? 0.45 * ((u - 0.75) / 0.25) ** 2 : 0, on: true }; }
  const u = (t - g.duty) / (1 - g.duty), e = u * u * (3 - 2 * u);
  return { z: g.A * (2 * e - 1), y: g.lift * Math.sin(Math.PI * u), p: lerp(0.45, -0.22, Math.min(1, u * 1.3)), on: false };
}

/** pose à pied : pieds, bassin, bras (les skis sont ensuite calés entre l'épaule et la main, voir carryPose) */
export function walkPose(T, time) {
  const w = P.walk, v = P.vel.length(), k = clamp(v / 0.5, 0, 1), g = gait(v, w.run), r = w.run;
  const L = footCycle(w.ph, g), R = footCycle(w.ph + 0.5, g), s = Math.sin(2 * Math.PI * w.ph);
  for (const [f, q, sd] of [[T.fL, L, 1], [T.fR, R, -1]]) { f.x = sd * lerp(0.12, 0.085, k); f.z = q.z * k + (1 - k) * sd * 0.03; f.y = q.y * k; f.pitch = q.p * k; f.yaw = sd * lerp(0.16, 0.05, k); f.roll = 0; }
  const breath = Math.sin(time * 1.3) * (1 - k);
  // passage du pied sous le bassin : jambe d'appui tendue, bassin haut ; double appui : bassin bas
  const mid = Math.cos(4 * Math.PI * (w.ph - g.duty / 2));
  T.pelH = lerp(1.105, 1.09 - 0.07 * r, k) + (0.004 + 0.022 * r) * mid * k; T.pelX = 0.018 * s * k + 0.012 * breath; T.pelZ = lerp(-0.01, 0.01, k);
  T.pelPitch = 0.02 + 0.05 * r * k; T.pelRoll = -0.03 * s * k; T.pelYaw = 0.07 * Math.cos(2 * Math.PI * w.ph) * -k;
  T.spPitch = 0.05 + 0.05 * k + 0.1 * r * k; T.spRoll = 0.03 + 0.02 * s * k; T.spYaw = -T.pelYaw * 0.8; T.headP = -(T.spPitch + T.pelPitch) * 0.7;
  // main droite sur les skis, devant l'épaule ; main gauche : les bâtons, balancée avec la jambe droite
  Object.assign(T.aR, { p: -0.62, e: -1.62, o: 0.04, pole: 0 });
  const sw = Math.cos(2 * Math.PI * w.ph) * k * (0.28 + 0.12 * r);
  Object.assign(T.aL, { p: -0.16 + sw, e: -0.5 - 0.35 * r, o: 0.16, pole: 0.42 - sw * 0.35 });
  if (w.bend > 0) { const b = Math.sin(Math.PI * (1 - w.bend / WALKING.BEND)); T.pelH -= 0.3 * b; T.pelZ -= 0.12 * b; T.spPitch += 0.75 * b; T.headP -= 0.3 * b; T.aL.p -= 0.4 * b; }
}

/** pieds posés sur le relief (chaussure de 30 cm, pas un ski de 1,7 m) ; le bassin descend si une jambe ne peut plus l'atteindre */
export function walkGround(S) {
  S.root.updateMatrixWorld(true);
  const yaw = P.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), cor = [];
  S.feet.forEach((f, i) => {
    _a.set(0, 0, 0).applyMatrix4(f.g.matrixWorld);
    cor[i] = clamp(groundY(_a.x, _a.z) - P.pos.y, -0.35, 0.35);
    f.g.rotation.x -= clamp(Math.atan((groundY(_a.x + fx * 0.14, _a.z + fz * 0.14) - groundY(_a.x - fx * 0.14, _a.z - fz * 0.14)) / 0.28), -0.6, 0.6);
  });
  const low = Math.min(cor[0], cor[1], 0) * 0.85;
  S.base.position.y += low; S.feet.forEach((f, i) => { f.g.position.y += cor[i] - low; });
  S.root.updateMatrixWorld(true);
  let over = 0;
  for (const L of S.legs) {
    _a.set(0, 0.2, -0.02).applyMatrix4(L.foot.g.matrixWorld);
    _b.copy(L.off).applyQuaternion(S.pelvis.quaternion).add(S.pelvis.position); S.pelvis.parent.localToWorld(_b);
    over = Math.max(over, _b.distanceTo(_a) - 0.861);
  }
  if (over > 0) S.pelvis.position.y -= over;
}

/* ---- skis sur l'épaule, bâtons dans la main gauche ---- */
export const CARRY = { on: false, g: null, poles: null, grip: 0 };
const isSki = (c, i) => i <= 2 || c.userData.ski;
function build(S) {
  const g = new THREE.Group(); g.name = 'skis-epaule';
  S.feet.forEach((f, k) => {
    const s = new THREE.Group(), sd = k ? -1 : 1; s.rotation.z = -sd * Math.PI / 2; s.position.set(sd * 0.004, 0, -0.3);   // semelles l'une contre l'autre, fixations derrière l'épaule
    f.g.children.forEach((c, i) => { if (!isSki(c, i)) return; const m = c.clone(false); m.visible = true; s.add(m); });
    g.add(s);
  });
  S.spine.add(g); CARRY.g = g;
  const L = S.arms.find((a) => a.sd > 0), R = S.arms.find((a) => a.sd < 0), p = new THREE.Group();
  R.pole.children.forEach((c) => p.add(c.clone(false))); p.position.set(0.03, 0.012, 0.012); p.rotation.set(0.05, 0, 0.035); L.pole.add(p); CARRY.poles = p; CARRY.right = R;
}
/** bascule des maillages, une fois par changement d'état */
export function carrySync() {
  const on = P.state === 'walk', S = skier; if (on === CARRY.on || !S) return;
  CARRY.on = on; if (on && !CARRY.g) build(S);
  CARRY.g.visible = CARRY.poles.visible = on; CARRY.right.pole.visible = !on && P.state !== 'sled';
  S.feet.forEach((f) => f.g.children.forEach((c, i) => { if (isSki(c, i)) c.visible = !on && P.state !== 'sled'; }));
  if (!on && P.state !== 'sled') S.arms.forEach((a) => { a.pole.visible = true; });
}
/** l'axe des skis passe par le dessus de l'épaule et par la main : la main reste posée dessus quoi que fasse le bras */
export function carryPose(S) {
  if (!CARRY.on) return;
  S.root.updateMatrixWorld(true);
  const A = CARRY.right;
  _a.set(0, -0.055, 0); A.hand.localToWorld(_a); S.spine.worldToLocal(_a);           // creux de la main
  _b.copy(A.sh.position); _b.y += 0.075; _b.x *= 0.95;                                  // dessus de l'épaule, veste comprise
  _a.y += 0.045; _a.x = lerp(_a.x, _b.x, 0.3);
  _c.subVectors(_a, _b).normalize();
  CARRY.g.position.copy(_b); CARRY.g.quaternion.setFromUnitVectors(_z, _c);
}

/** bruit de pas : un choc sourd et bref à chaque pose du pied */
export function walkSound() {
  const w = P.walk, n = Math.floor(w.ph * 2); if (n === w.n) return; w.n = n;
  if (P.vel.length() > 0.3) sfx.burst(w.soft ? 420 : 760, 0.07, 0.05 + 0.03 * w.run);
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
