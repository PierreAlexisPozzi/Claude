// @ts-nocheck — généré par tools/split-game.mjs depuis game.html (module « fauna ») ; typage strict progressif à venir.
/* eslint-disable */

import * as THREE from 'three';
import { Assembly, X1, Z1, _ay, axesAlong, blob, faces, framedFloor, hashSeed, limb, logCourse, onFace, snowRoof, v3 } from './assembly';
import { liftDist } from './buildings';
import { V3, clamp, lerp, wrapPi } from './core';
import { lambertVC } from './materials';
import { LIFTS, SPAWN_LIFT, pisteDist, zIdx, zoneGrid } from './pistes';
import { P } from './player';
import { SMALL_LAYER, scene } from './render';
import { ALT0, H, HALF, TC, gridH, mulberry32, normalAt, obstacles, trees } from './terrain';
import { PLAGNE } from './world-data';

export let fauna, faunaMat, faunaRnd, tube, C_, NZ;


export function partMesh(A, parent, x = 0, y = 0, z = 0) { const g = A.toGeometry(); const m = new THREE.Mesh(g, faunaMat); m.layers.set(SMALL_LAYER); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }

export function makeChamois() {
  const root = new THREE.Group(), DARK = '#3a2b22', PALE = '#d8cbb4', BLACK = '#18120e';
  const body = new Assembly(51);
  blob(body, 'wood', 0, 0.86, 0, 0.42, 0.5, 1.0, new THREE.Color(DARK)); blob(body, 'wood', 0, 0.86, 0.33, 0.4, 0.52, 0.5, new THREE.Color(DARK));
  blob(body, 'wood', 0, 0.88, -0.36, 0.4, 0.48, 0.45, new THREE.Color(DARK)); blob(body, 'wood', 0, 0.75, 0, 0.3, 0.2, 0.7, new THREE.Color('#4a382b'));
  blob(body, 'wood', 0, 0.93, -0.58, 0.16, 0.2, 0.1, new THREE.Color('#e6dccd')); blob(body, 'wood', 0, 0.98, -0.6, 0.06, 0.12, 0.06, new THREE.Color(BLACK));
  partMesh(body, root);
  const neck = new THREE.Group(); neck.position.set(0, 1.0, 0.48); root.add(neck);
  const nk = new Assembly(52); limb(nk, 'wood', v3(0, -0.05, -0.05), v3(0, 0.3, 0.2), 0.11, new THREE.Color(DARK));
  blob(nk, 'wood', 0, 0.34, 0.3, 0.17, 0.2, 0.3, new THREE.Color(PALE));
  for (const s of [-1, 1]) { nk.put('box', 'wood', s * 0.05, 0.36, 0.35, X1, _ay, Z1, 0.035, 0.05, 0.26, new THREE.Color(BLACK)); blob(nk, 'wood', s * 0.08, 0.47, 0.22, 0.05, 0.12, 0.04, new THREE.Color(DARK));
    limb(nk, 'wood', v3(s * 0.04, 0.42, 0.28), v3(s * 0.05, 0.6, 0.27), 0.016, new THREE.Color(BLACK)); limb(nk, 'wood', v3(s * 0.05, 0.6, 0.27), v3(s * 0.055, 0.63, 0.19), 0.013, new THREE.Color(BLACK)); }
  blob(nk, 'wood', 0, 0.28, 0.44, 0.08, 0.07, 0.07, new THREE.Color(BLACK));
  partMesh(nk, neck);
  const legs = [];
  for (const [x, z] of [[0.13, 0.4], [-0.13, 0.4], [0.13, -0.4], [-0.13, -0.4]]) {
    const hip = new THREE.Group(); hip.position.set(x, 0.8, z); root.add(hip);
    const up = new Assembly(53); limb(up, 'wood', v3(0, 0, 0), v3(0, -0.4, z < 0 ? -0.05 : 0.02), 0.06, new THREE.Color(DARK)); partMesh(up, hip);
    const knee = new THREE.Group(); knee.position.set(0, -0.4, z < 0 ? -0.05 : 0.02); hip.add(knee);
    const lo = new Assembly(54); limb(lo, 'wood', v3(0, 0, 0), v3(0, -0.36, 0.02), 0.032, new THREE.Color(DARK)); lo.put('box', 'wood', 0, -0.38, 0.04, X1, _ay, Z1, 0.06, 0.05, 0.09, new THREE.Color(BLACK)); partMesh(lo, knee);
    legs.push({ hip, knee, front: z > 0, side: x > 0 ? 1 : -1 });
  }
  scene.add(root);
  return { kind: 'chamois', root, neck, legs, speed: 0, phase: faunaRnd() * 6, state: 'graze', t: faunaRnd() * 5, yaw: faunaRnd() * 6.28 };
}

export function makeHare() {
  const root = new THREE.Group(), W = '#f4f2ee', A = new Assembly(61);
  blob(A, 'wood', 0, 0.24, 0, 0.24, 0.26, 0.42, new THREE.Color(W)); blob(A, 'wood', 0, 0.2, -0.12, 0.26, 0.24, 0.3, new THREE.Color(W));
  blob(A, 'wood', 0, 0.38, 0.22, 0.15, 0.16, 0.21, new THREE.Color(W)); blob(A, 'wood', 0, 0.22, -0.26, 0.08, 0.08, 0.08, new THREE.Color(W));
  for (const s of [-1, 1]) { limb(A, 'wood', v3(s * 0.04, 0.44, 0.2), v3(s * 0.07, 0.62, 0.1), 0.026, new THREE.Color(W), 0.012); blob(A, 'wood', s * 0.075, 0.63, 0.095, 0.04, 0.05, 0.03, new THREE.Color('#1b1b1b')); blob(A, 'wood', s * 0.06, 0.4, 0.3, 0.02, 0.02, 0.02, new THREE.Color('#2a1d12')); }
  for (const s of [-1, 1]) blob(A, 'wood', s * 0.1, 0.08, -0.1, 0.08, 0.1, 0.22, new THREE.Color('#e8e4dc'));
  const body = partMesh(A, root); scene.add(root);
  return { kind: 'hare', root, body, speed: 0, phase: 0, state: 'sit', t: faunaRnd() * 5, yaw: faunaRnd() * 6.28 };
}

export function makeBird(kind) {
  const root = new THREE.Group(), A = new Assembly(kind === 'chough' ? 71 : 72);
  const body = kind === 'chough' ? '#15161a' : '#f2f2ee';
  blob(A, 'wood', 0, 0, 0, 0.13, 0.13, 0.3, new THREE.Color(body)); blob(A, 'wood', 0, 0.06, 0.15, 0.1, 0.1, 0.11, new THREE.Color(body));
  A.put('box', 'wood', 0, 0.05, 0.23, X1, _ay, Z1, 0.025, 0.025, 0.07, new THREE.Color(kind === 'chough' ? '#f2c218' : '#1b1b1b'));
  A.put('box', 'wood', 0, 0.0, -0.2, X1, _ay, Z1, 0.1, 0.02, 0.14, new THREE.Color(body));
  if (kind === 'ptarmigan') { blob(A, 'wood', 0, 0.12, 0.16, 0.05, 0.02, 0.03, new THREE.Color('#d1242b')); blob(A, 'wood', 0.035, 0.08, 0.19, 0.02, 0.02, 0.02, new THREE.Color('#111')); }
  else for (const s of [-1, 1]) limb(A, 'wood', v3(s * 0.03, -0.05, 0), v3(s * 0.03, -0.12, 0.02), 0.008, new THREE.Color('#d1242b'));
  partMesh(A, root);
  const wings = [];
  for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.05, 0.03, 0); root.add(w); const W = new Assembly(73); for (let k = 0; k < 5; k++) W.put('box', 'wood', s * (0.07 + k * 0.05), 0, 0.03 - k * 0.012, X1, _ay, Z1, 0.06, 0.012, 0.13 - k * 0.012, new THREE.Color(kind === 'chough' ? (k > 3 ? '#0d0e10' : body) : body)); partMesh(W, w); wings.push({ g: w, s }); }
  root.scale.setScalar(kind === 'chough' ? 1.25 : 1.1);
  scene.add(root);
  return { kind, root, wings, phase: faunaRnd() * 6, state: kind === 'chough' ? 'fly' : 'sit', t: 0, yaw: faunaRnd() * 6.28 };
}

export function faunaSpot(test, tries = 4000) {
  for (let i = 0; i < tries; i++) { const x = (faunaRnd() * 2 - 1) * (HALF - 120), z = (faunaRnd() * 2 - 1) * (HALF - 120); if (test(x, z)) return [x, z]; }
  return null;
}

export function initFauna() {
  const nrm = new V3();
  const wild = (x, z) => { const k = zIdx(x, z); return k >= 0 && zoneGrid[k] < 0 && pisteDist[k] > 35 && liftDist(x, z) > 60 && !obstacles.some(o => Math.hypot(o.x - x, o.z - z) < 30); };
  // three chamois herds on steep rocky ground above the forest
  for (let h = 0; h < 3; h++) {
    const s = faunaSpot((x, z) => { const a = gridH(x, z) + ALT0; normalAt(x, z, nrm); return a > 1950 && a < 2400 && nrm.y > 0.62 && nrm.y < 0.88 && wild(x, z); });
    if (!s) continue;
    for (let k = 0; k < 4 + (h % 2); k++) { const c = makeChamois(); c.home = s; c.x = s[0] + (faunaRnd() - 0.5) * 18; c.z = s[1] + (faunaRnd() - 0.5) * 18; fauna.push(c); }
  }
  // mountain hares at the edge of the forest
  for (let k = 0; k < 7; k++) {
    const s = faunaSpot((x, z) => { const a = gridH(x, z) + ALT0; return a < 1950 && wild(x, z) && trees.grid.has(Math.floor((x + HALF) / TC) + Math.floor((z + HALF) / TC) * 1000); });
    if (s) { const hrt = makeHare(); hrt.home = s; hrt.x = s[0]; hrt.z = s[1]; fauna.push(hrt); }
  }
  // ptarmigans near the ridges
  for (let g = 0; g < 3; g++) {
    const s = faunaSpot((x, z) => { const a = gridH(x, z) + ALT0; return a > 2050 && wild(x, z); });
    if (!s) continue;
    for (let k = 0; k < 4; k++) { const b = makeBird('ptarmigan'); b.home = s; b.x = s[0] + (faunaRnd() - 0.5) * 6; b.z = s[1] + (faunaRnd() - 0.5) * 6; fauna.push(b); }
  }
  // alpine choughs around the summit station and the restaurant
  for (const c of [[SPAWN_LIFT().t[0], SPAWN_LIFT().t[1]], PLAGNE ? LIFTS[0].t : [-236, 128]]) for (let k = 0; k < 7; k++) {
    const b = makeBird('chough'); b.home = c; b.orbit = 25 + faunaRnd() * 35; b.alt = 18 + faunaRnd() * 25; b.dir = faunaRnd() < 0.5 ? 1 : -1; b.ang = faunaRnd() * 6.28; b.x = c[0]; b.z = c[1]; fauna.push(b);
  }
}

export function updateFauna(dt, time, cam) {
  const px = P.pos.x, pz = P.pos.z, onLift = P.state === 'lift';
  for (const a of fauna) {
    const far = Math.hypot(a.x - cam.x, a.z - cam.z) > 650; a.root.visible = !far; if (far) continue;
    const dP = onLift ? 1e9 : Math.hypot(a.x - px, a.z - pz), away = Math.atan2(a.x - px, a.z - pz);
    if (a.kind === 'chamois') {
      a.t -= dt;
      if (dP < 42 && a.state !== 'flee') { a.state = 'flee'; a.t = 5 + faunaRnd() * 2; a.yaw = away + (faunaRnd() - 0.5) * 0.6; }
      else if (a.state === 'flee' && a.t <= 0) { a.state = 'graze'; a.t = 4; }
      else if (a.state !== 'flee' && a.t <= 0) { a.state = faunaRnd() < 0.6 ? 'graze' : 'walk'; a.t = 3 + faunaRnd() * 5; const hx = a.home[0] - a.x, hz = a.home[1] - a.z; a.yaw = Math.hypot(hx, hz) > 25 ? Math.atan2(hx, hz) : faunaRnd() * 6.28; }
      const alert = a.state !== 'flee' && dP < 75;
      const target = a.state === 'flee' ? 9 : a.state === 'walk' && !alert ? 0.7 : 0;
      a.speed += (target - a.speed) * Math.min(1, dt * 3);
      if (alert && a.state !== 'flee') a.yaw += wrapPi(Math.atan2(px - a.x, pz - a.z) - a.yaw) * Math.min(1, dt * 2);
      a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt; a.x = clamp(a.x, -HALF + 60, HALF - 60); a.z = clamp(a.z, -HALF + 60, HALF - 60);
      a.phase += dt * (a.speed > 3 ? 9 : 5) * Math.min(1, a.speed + 0.01);
      const amp = a.speed > 3 ? 0.7 : 0.35 * Math.min(1, a.speed);
      a.legs.forEach((l, i) => { const ph = a.phase + (a.speed > 3 ? (l.front ? 0 : Math.PI) + (l.side > 0 ? 0.4 : 0) : [0, Math.PI, Math.PI, 0][i]); l.hip.rotation.x = Math.sin(ph) * amp; l.knee.rotation.x = Math.max(0, -Math.cos(ph)) * amp * 1.2 * (l.front ? -1 : 1); });
      const grazing = a.state === 'graze' && !alert;
      a.neck.rotation.x += ((grazing ? 1.1 + Math.sin(time * 1.3 + a.phase) * 0.1 : alert ? -0.25 : 0.1) - a.neck.rotation.x) * Math.min(1, dt * 3);
      const y = H(a.x, a.z) + (a.speed > 3 ? Math.abs(Math.sin(a.phase)) * 0.12 : 0);
      a.root.position.set(a.x, y, a.z); a.root.rotation.set(0, a.yaw, 0);
    } else if (a.kind === 'hare') {
      a.t -= dt;
      if (dP < 26 && a.state !== 'flee') { a.state = 'flee'; a.t = 3; a.yaw = away; }
      else if (a.state === 'flee' && a.t <= 0) { a.state = 'sit'; a.t = 3 + faunaRnd() * 4; }
      if (a.state === 'flee') { a.t2 = (a.t2 || 0) - dt; if (a.t2 <= 0) { a.yaw = away + (faunaRnd() - 0.5) * 1.6; a.t2 = 0.5 + faunaRnd() * 0.4; } }
      const sp = a.state === 'flee' ? 7 : 0; a.phase += dt * (sp ? 11 : 0);
      a.x += Math.sin(a.yaw) * sp * dt; a.z += Math.cos(a.yaw) * sp * dt;
      const hop = sp ? Math.abs(Math.sin(a.phase)) * 0.35 : 0;
      a.root.position.set(a.x, H(a.x, a.z) + hop, a.z); a.root.rotation.set(sp ? -Math.cos(a.phase) * 0.25 : 0, a.yaw, 0);
      a.body.scale.set(1, sp ? 0.9 + Math.abs(Math.cos(a.phase)) * 0.15 : 1 + Math.sin(time * 2 + a.phase) * 0.02, sp ? 1.15 : 1);
    } else if (a.kind === 'ptarmigan') {
      if (a.state === 'sit' && dP < 22) { a.state = 'fly'; a.t = 0; a.from = [a.x, a.z]; const ang = away + (faunaRnd() - 0.5) * 0.8, dist = 70 + faunaRnd() * 50; a.to = [clamp(a.x + Math.sin(ang) * dist, -HALF + 60, HALF - 60), clamp(a.z + Math.cos(ang) * dist, -HALF + 60, HALF - 60)]; a.yaw = ang; }
      let y = H(a.x, a.z) + 0.15;
      if (a.state === 'fly') {
        a.t += dt / 4; const t = Math.min(1, a.t); a.x = lerp(a.from[0], a.to[0], t); a.z = lerp(a.from[1], a.to[1], t); y = H(a.x, a.z) + 0.15 + Math.sin(t * Math.PI) * 6;
        a.phase += dt * 22; a.wings.forEach(w => { w.g.rotation.z = w.s * Math.sin(a.phase) * 0.9; });
        if (t >= 1) { a.state = 'sit'; a.home = a.to; }
      } else a.wings.forEach(w => { w.g.rotation.z = 0; });
      a.root.position.set(a.x, y, a.z); a.root.rotation.set(0, a.yaw, 0);
    } else {   // chough: wide loops, bursts of flapping between glides
      a.ang += a.dir * dt * (0.5 + 6 / a.orbit) * 0.6;
      const wob = Math.sin(time * 0.4 + a.phase) * 8;
      a.x = a.home[0] + Math.sin(a.ang) * (a.orbit + wob); a.z = a.home[1] + Math.cos(a.ang) * (a.orbit + wob);
      const y = H(a.home[0], a.home[1]) + a.alt + Math.sin(time * 0.7 + a.phase) * 4;
      const flap = Math.sin(time * 0.9 + a.phase) > 0.2; a.phase += dt * (flap ? 16 : 0);
      a.wings.forEach(w => { w.g.rotation.z = flap ? w.s * Math.sin(a.phase) * 0.8 : w.s * -0.08; });
      a.root.position.set(a.x, y, a.z); a.root.rotation.set(0, a.ang + a.dir * Math.PI / 2, -a.dir * 0.35);
    }
  }
}

export function wheelAt(A, x, y, z, r) {   // a sheave or a roller turning across the line: rubber tyre and steel hub
  A.put('disc', 'stone', x, y, z, _ay, X1, NZ, r * 2, 0.08, r * 2, C_('#1e2024'));
  A.put('disc', 'stone', x, y, z, _ay, X1, NZ, r * 1.3, 0.1, r * 1.3, C_('#9aa3ae'));
}

export function chairAssembly() {
  const A = new Assembly(91), FRAME = C_('#6f7784'), SEAT = C_('#2457c9'), DARK = C_('#2b3038');
  A.put('box', 'stone', 0, 0.02, 0, X1, _ay, Z1, 0.34, 0.22, 0.42, C_('#3c4350'));                      // detachable grip
  for (const z of [-0.14, 0.14]) wheelAt(A, 0, 0.16, z, 0.09, 'x');
  tube(A, 'stone', v3(0, -0.08, 0), v3(0, -1.55, -0.06), 0.045, FRAME);                                  // hanger
  tube(A, 'stone', v3(0, -1.55, -0.06), v3(0, -1.95, -0.32), 0.045, FRAME);
  tube(A, 'stone', v3(-0.98, -1.95, -0.32), v3(0.98, -1.95, -0.32), 0.04, FRAME);                       // backrest frame
  tube(A, 'stone', v3(-0.98, -2.33, 0.0), v3(0.98, -2.33, 0.0), 0.04, FRAME);                           // seat frame
  for (const x of [-0.98, 0.98]) { tube(A, 'stone', v3(x, -1.95, -0.32), v3(x, -2.33, 0.0), 0.035, FRAME); tube(A, 'stone', v3(x, -2.33, 0.0), v3(x, -2.33, 0.42), 0.03, FRAME); tube(A, 'stone', v3(x, -2.33, 0.42), v3(x, -2.05, 0.42), 0.03, FRAME); }   // armrests
  for (let k = -1; k <= 1; k++) {
    A.put('box', 'wood', k * 0.63, -2.3, 0.2, X1, _ay, Z1, 0.58, 0.09, 0.5, SEAT);                       // seat cushions
    const v = new V3(0, Math.cos(0.25), Math.sin(0.25)), n = new V3().crossVectors(X1, v);
    A.put('box', 'wood', k * 0.63, -2.03, -0.25, X1, v, n, 0.58, 0.55, 0.08, SEAT);                      // backrests
  }
  // safety bar with footrest, held up
  tube(A, 'stone', v3(-0.92, -1.72, 0.58), v3(0.92, -1.72, 0.58), 0.025, C_('#c8ccd2'));
  for (const x of [-0.5, 0.5]) { tube(A, 'stone', v3(x, -1.72, 0.58), v3(x, -2.62, 0.72), 0.022, C_('#c8ccd2')); A.put('box', 'stone', x, -2.62, 0.74, X1, _ay, Z1, 0.42, 0.04, 0.16, DARK); }
  tube(A, 'stone', v3(-0.98, -1.95, -0.32), v3(-0.92, -1.72, 0.58), 0.022, C_('#c8ccd2'));
  return A.toGeometry();
}

export function cabinAssembly() {
  const A = new Assembly(92), BODY = C_('#c4232f'), GL = C_('#26303c'), FRAME = C_('#6f7784');
  A.put('box', 'stone', 0, 0.02, 0, X1, _ay, Z1, 0.34, 0.24, 0.5, C_('#3c4350')); for (const z of [-0.17, 0.17]) wheelAt(A, 0, 0.17, z, 0.1, 'x');
  tube(A, 'stone', v3(0, -0.08, 0), v3(0, -0.9, 0), 0.06, FRAME); tube(A, 'stone', v3(0, -0.9, 0), v3(0.0, -1.28, 0.0), 0.06, FRAME);
  A.put('box', 'stone', 0, -1.3, 0, X1, _ay, Z1, 1.7, 0.12, 0.3, FRAME);
  // rounded body: core box, rounded vertical edges, domed roof
  A.put('box', 'wood', 0, -2.45, 0, X1, _ay, Z1, 1.9, 2.0, 1.7, BODY);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.put('cap', 'wood', sx * 0.93, -3.45, sz * 0.83, X1, _ay, Z1, 0.16, 2.0, 0.16, BODY);
  A.put('ball', 'wood', 0, -1.45, 0, X1, _ay, Z1, 2.0, 0.3, 1.8, C_('#e8ecf1'));
  A.put('box', 'stone', 0, -3.48, 0, X1, _ay, Z1, 1.95, 0.08, 1.75, C_('#7a8494'));
  for (const [nx, nz, L] of [[0, 1, 1.9], [0, -1, 1.9], [1, 0, 1.7], [-1, 0, 1.7]]) {     // glazing band with mullions
    const n = new V3(nx, 0, nz), u = new V3(nz, 0, -nx), off = nz ? 0.86 : 0.96;
    A.put('box', 'glass', nx * off, -2.05, nz * off, u, _ay, n, L - 0.3, 0.75, 0.04, GL);
    for (const s of [-L / 4, L / 4]) A.put('box', 'stone', nx * (off + 0.01) + u.x * s, -2.05, nz * (off + 0.01) + u.z * s, u, _ay, n, 0.05, 0.75, 0.03, C_('#d9dde2'));
  }
  A.put('box', 'stone', 0, -2.75, 0.865, X1, _ay, Z1, 0.02, 1.4, 0.02, C_('#7a1218'));            // door seam
  for (const sx of [-1, 1]) { A.put('box', 'stone', sx * 0.99, -2.6, 0, X1, _ay, Z1, 0.06, 0.9, 1.2, FRAME); for (let k = 0; k < 3; k++) for (const o of [-0.05, 0.05]) A.put('box', 'wood', sx * 1.03, -2.55, -0.4 + k * 0.4 + o, X1, _ay, Z1, 0.025, 1.6, 0.08, C_(['#c4263a', '#2f6fe0', '#f2a12c'][k])); }   // ski holders
  return A.toGeometry();
}

export function tbarAssembly() {
  const A = new Assembly(93), Y = C_('#e5b52e');
  A.put('box', 'stone', 0, 0.02, 0, X1, _ay, Z1, 0.24, 0.2, 0.3, C_('#3c4350'));
  A.put('cap', 'stone', 0, -0.62, 0, X1, _ay, Z1, 0.2, 0.62, 0.2, C_('#9aa3ae'));                // spring box
  tube(A, 'stone', v3(0, -0.62, 0), v3(0, -4.3, 0), 0.008, C_('#2b2b2b'));                       // pull rope
  tube(A, 'stone', v3(0, -4.3, 0), v3(0, -4.62, 0), 0.025, Y);
  A.put('cap', 'wood', -0.5, -4.62, 0, Z1, X1, _ay, 0.07, 1.0, 0.07, Y);
  for (const x of [-0.35, 0.35]) A.put('ball', 'wood', x, -4.62, 0, X1, _ay, Z1, 0.18, 0.1, 0.12, C_('#2b2b2b'));
  return A.toGeometry();
}

export function towerAssembly(t, off, type) {
  // local frame: x across the line, z along it, y up from the ground; t.top - t.g is the height to the cable
  const A = new Assembly(hashSeed(t.x, t.z, 97)), h = t.top - t.g, STEEL = C_(type === 'tbar' ? '#8d969f' : '#7d8796'), DARK = C_('#3a4048');
  A.put('box', 'stone', 0, -0.2, 0, X1, _ay, Z1, 1.8, 0.7, 1.8, C_('#9a958d'));                               // concrete footing
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) A.put('box', 'stone', x, 0.2, z, X1, _ay, Z1, 0.08, 0.12, 0.08, DARK);
  A.put('box', 'stone', 0, 0.18, 0, X1, _ay, Z1, 1.0, 0.08, 1.0, STEEL);
  const n = Math.max(2, Math.ceil(h / 3.2));
  for (let k = 0; k < n; k++) {                                                                                      // tapered column in bolted sections
    const y0 = 0.2 + k * (h - 0.6) / n, y1 = 0.2 + (k + 1) * (h - 0.6) / n, r = lerp(0.36, 0.24, (k + 0.5) / n);
    A.put('seg', 'stone', 0, y0, 0, X1, _ay, Z1, r * 2, y1 - y0, r * 2, STEEL);
    A.put('disc', 'stone', 0, y1, 0, X1, _ay, Z1, r * 2 + 0.12, 0.05, r * 2 + 0.12, DARK);
  }
  for (const s of [-0.12, 0.12]) A.put('box', 'stone', s, h / 2, -0.38, X1, _ay, Z1, 0.03, h - 1.6, 0.03, C_('#c9ced6'));   // ladder
  for (let y = 1.2; y < h - 0.6; y += 0.32) A.put('box', 'stone', 0, y, -0.38, X1, _ay, Z1, 0.24, 0.02, 0.02, C_('#c9ced6'));
  const W = off + 1.0;
  A.put('box', 'stone', 0, h - 0.15, 0, X1, _ay, Z1, 2 * W, 0.3, 0.35, STEEL);                                   // crossarm
  for (const sx of [-1, 1]) tube(A, 'stone', v3(0, h - 1.6, 0), v3(sx * (W - 0.4), h - 0.3, 0), 0.06, STEEL);        // braces
  for (const sx of [-1, 1]) {
    A.put('box', 'stone', sx * off, h - 0.02, 0, X1, _ay, Z1, 0.12, 0.08, 2.4, DARK);                             // balancer beam
    for (let k = 0; k < 4; k++) wheelAt(A, sx * off, h + 0.12, -0.9 + k * 0.6, 0.15, 'x');                        // sheave train
    A.put('box', 'stone', sx * off * 0.55, h + 0.02, 0.35, X1, _ay, Z1, off * 0.9, 0.04, 0.5, C_('#9aa3ae'));     // catwalk grating
    for (const x of [0.25, 0.7]) A.put('box', 'stone', sx * off * x, h + 0.5, 0.58, X1, _ay, Z1, 0.04, 1.0, 0.04, C_('#e5b52e'));
  }
  A.put('box', 'stone', 0, h + 1.0, 0.58, X1, _ay, Z1, 2 * off * 0.75, 0.04, 0.04, C_('#e5b52e'));
  A.put('box', 'wood', 0, h - 1.2, 0.3, X1, _ay, Z1, 0.36, 0.26, 0.02, C_('#f2efe8'));                           // tower number
  A.put('lump', 'snow', 0, h + 0.05, 0, X1, _ay, Z1, 2 * W * 0.6, 0.12, 0.3, C_('#f4f7fb'));
  return A;
}

/* T15c : gares des remontées selon l'appareil.
   - « omega » : le télésiège débrayable 6 places du Colorado (Poma, 1995), d'après les photos du reportage de
     remontees-mecaniques.net (2008) : gares Omega à couvertures basses — long capot blanc à pans coupés, liseré noir et
     bande rouge, posé sur un massif de béton en Z ; en aval (gare motrice), capot noir de la motorisation sur le dessus ;
     cabines d'exploitation en bois. Sans logo ni inscription (ni constructeur ni station).
   - « tsd » : autres télésièges débrayables (Bécoin, Bergerie, 1800, Mélèzes) : capot long sur charpente d'acier, dans
     l'esprit des gares débrayables modernes ; pas une copie (sans photos de référence).
   - « tsf » : télésièges à pinces fixes (Golf, Boulevard, d'après remontees-mecaniques.net) : poulie sous un petit capot
     sur un fût d'acier.
   - « gondola » : télécabines (Télémétro, Télébus) : halle vitrée fermée, toit enneigé.
   Les gares restent des décors : ni la ligne, ni les points d'embarquement, ni la physique ne changent. */
export const STATION_STYLE = { 'Télésiège Colorado': 'omega', 'Télésiège Golf': 'tsf', 'Télésiège Boulevard': 'tsf', 'Télécabine Funiplagne Grande Rochette': 'funiplagne' };
export const stationStyle = (L) => L.type === 'tbar' ? 'tbar' : STATION_STYLE[L.name] || (L.type === 'gondola' ? 'gondola' : 'tsd');
const NX = new THREE.Vector3(-1, 0, 0), NY = new THREE.Vector3(0, -1, 0);   // THREE.Vector3 : V3 n'est pas encore défini au chargement du module

/** capot à pans coupés : couches horizontales [hauteur, couleur, matière] de y0 vers le haut, de z0 à z1 (repère de la gare) */
function hood(A, W, z0, z1, y0, layers, chamfer) {
  const zc = (z0 + z1) / 2, Lc = Math.abs(z1 - z0); let y = y0;
  for (const [h, col, mat] of layers) {
    A.put('box', mat, 0, y + h / 2, zc, X1, _ay, Z1, W, h, Lc - 2 * chamfer, col);
    A.put('trap', mat, 0, y + h / 2, zc + (Lc / 2 - chamfer / 2), X1, _ay, Z1, W, h, chamfer, col);
    A.put('trap', mat, 0, y + h / 2, zc - (Lc / 2 - chamfer / 2), NX, _ay, NZ, W, h, chamfer, col);
    y += h;
  }
  return y;
}
/** cabine d'exploitation en bois, toit à deux pans */
function woodCabin(A, x, z, back) {
  const w = 2.6, d = 2.2, h = 2.5, Fc = faces(w, d).map(F => { F.o.x += x; F.o.z += z; return F; });
  A.put('box', 'wood', x, h / 2, z, X1, _ay, Z1, w - 0.1, h, d - 0.1, C_('#5a3a24'));
  for (const F of Fc) framedFloor(A, F, 0, h, { wall: '#6e4a2e', frame: '#3b2618', bay: 1.3, pier: 0.25, spandrel: 1.0, depth: 0.12, lit: 0.6, lift: true });
  A.put('box', 'wood', x, h + 0.06, z, X1, _ay, Z1, w + 0.2, 0.12, d + 0.2, C_('#a8432a'));   // bandeau rouge sous le toit
  for (const sg of [-1, 1]) { const a = 0.5, n = new V3(0, Math.cos(a), sg * Math.sin(a)), v = new V3(0, Math.sin(a), -sg * Math.cos(a)); A.put('box', 'stone', x, h + 0.42, z + sg * (d / 4 + 0.15), X1, n, v, w + 0.7, 0.1, d / 2 / Math.cos(a) + 0.5, C_('#5d636b')); A.put('box', 'snow', x, h + 0.55, z + sg * (d / 4 + 0.15), X1, n, v, w + 0.6, 0.14, d / 2 / Math.cos(a) + 0.4, C_('#f4f7fb')); }
}
/** zone d'embarquement : planches, portillons, cordes orange (côté ligne) */
function boardingArea(A, L, back, gl, len = 10) {
  const side = L.off;
  for (let z = 2; z < len; z += 0.3) A.put('box', 'wood', side, gl(side, -back * z) + 0.03, -back * z, X1, _ay, Z1, 2.6, 0.06, 0.26, A.jit('#8a6a48', 0.15));
  for (const x of [side - 1.6, side + 1.6]) for (let z = 2; z <= len; z += 1.6) A.put('seg', 'stone', x, gl(x, -back * z) - 0.2, -back * z, X1, _ay, Z1, 0.07, 1.2, 0.07, C_('#ff6a14'));
  for (let k = 0; k < 3; k++) A.put('box', 'stone', side + (k - 1) * 0.9, gl(side, -back * 2.4) + 0.5, -back * 2.4, X1, _ay, Z1, 0.08, 1.0, 0.08, C_('#c92a1f'));   // portillons
}

function omegaStation(A, L, isTop, cableH, back, gl) {
  // couverture basse : le dessous du capot à 0,7 m sous le câble, 2 m de haut ; la gare aval porte la motorisation
  const drive = !isTop, W = 2 * L.off + 2.4, z0 = back * 3.6, z1 = -back * (drive ? 17.5 : 15), yb = cableH - 0.7;
  const top = hood(A, W, z0, z1, yb, [[0.55, C_('#c8281f'), 'wood'], [0.09, C_('#1c1f24'), 'wood'], [1.22, C_('#f1f3f5'), 'wood'], [0.07, C_('#4a5058'), 'stone']], 1.7);
  // joints verticaux des panneaux blancs, sur les deux longs côtés
  const zc = (z0 + z1) / 2, Lc = Math.abs(z1 - z0);
  for (let z = -Lc / 2 + 2.6; z < Lc / 2 - 2.4; z += 1.25) for (const sx of [-1, 1]) A.put('box', 'stone', sx * (W / 2 + 0.005), yb + 0.64 + 0.61, zc + z, X1, _ay, Z1, 0.02, 1.2, 0.035, C_('#c3c9cf'));
  // dessus : tôle claire, un peu de neige
  A.put('box', 'stone', 0, top + 0.02, zc, X1, _ay, Z1, W - 0.3, 0.04, Lc - 1.0, C_('#dfe3e8'));
  for (let z = -Lc / 2 + 2; z < Lc / 2 - 2; z += 1.6 + A.r()) A.put('lump', 'snow', (A.r() - 0.5) * (W - 2), top + 0.08, zc + z, X1, _ay, Z1, 1.4 + A.r(), 0.16, 0.9, A.jit('#f4f7fb', 0.03));
  if (drive) {   // capot noir de la motorisation, au-dessus de la poulie
    const hz = back * 0.6;
    A.put('box', 'stone', 0, top + 0.7, hz, X1, _ay, Z1, W * 0.62, 1.4, 4.2, C_('#1d2126'));
    for (const sg of [-1, 1]) { const a = 0.55, n = new V3(0, Math.sin(a), sg * Math.cos(a)), v = new V3(0, Math.cos(a), -sg * Math.sin(a)); A.put('box', 'stone', 0, top + 0.62, hz + sg * 2.45, X1, v, n, W * 0.62, 1.55, 0.2, C_('#1d2126')); }
  } else A.put('box', 'wood', 0, top + 0.22, back * 0.4, X1, _ay, Z1, 1.3, 0.4, 0.9, C_('#c8281f'));   // petit capot rouge (tension)
  // sous le capot : charpente grise, poulie horizontale, rails de la boucle
  for (const sx of [-1, 1]) A.put('box', 'stone', sx * (L.off + 0.3), yb - 0.18, zc, X1, _ay, Z1, 0.3, 0.36, Lc - 3.2, C_('#7d8796'));
  for (let z = -Lc / 2 + 2; z <= Lc / 2 - 2; z += 3) A.put('box', 'stone', 0, yb - 0.12, zc + z, X1, _ay, Z1, W - 0.8, 0.22, 0.22, C_('#7d8796'));
  A.put('ring', 'stone', 0, cableH, 0, X1, NZ, _ay, L.off * 2, L.off * 2, 1, C_('#3a414c'));
  A.put('disc', 'stone', 0, cableH + 0.15, 0, X1, _ay, Z1, 1.1, 0.5, 1.1, C_('#e0a325'));   // réducteur (jaune orangé)
  // massif de béton en Z : large sous le capot, plus étroit au pied, semelle au sol
  const zp = back * -1.2, hp = Math.max(1.5, yb - 0.3), g0 = gl(0, zp);
  A.put('trap', 'stone', 0, g0 + hp / 2, zp, NZ, X1, NY, 6.2, 2.3, hp, C_('#dccfaa'));   // béton lisse, beige
  A.put('box', 'stone', 0, g0 + 0.25, zp + back * 0.6, X1, _ay, Z1, 3.2, 0.5, 4.2, C_('#cfc29f'));
  // protections orange des montants, miroir rond au coin du capot (côté embarquement)
  A.put('ball', 'stone', L.off + W / 2 - 1.2, yb - 0.2, z1 + back * 0.4, X1, _ay, Z1, 0.55, 0.55, 0.2, C_('#16181c'));
  boardingArea(A, L, back, gl);
  woodCabin(A, -(L.off + 4.2), back * -3, back);
}

function tsdStation(A, L, isTop, cableH, back, gl) {
  // capot long sur portique d'acier (générique)
  const W = 2 * L.off + 2.6, z0 = back * 3.4, z1 = -back * 14, yb = cableH - 0.5, zc = (z0 + z1) / 2, Lc = Math.abs(z1 - z0);
  const top = hood(A, W, z0, z1, yb, [[0.35, C_('#2c3e66'), 'wood'], [1.5, C_('#e9edf1'), 'wood'], [0.25, C_('#9aa5b1'), 'stone']], 2.4);
  for (let z = -Lc / 2 + 3; z < Lc / 2 - 3; z += 1.5) for (const sx of [-1, 1]) A.put('box', 'glass', sx * (W / 2 + 0.01), yb + 0.35 + 0.95, zc + z, X1, _ay, Z1, 0.02, 0.5, 1.1, C_('#3c4a5a'));   // hublots
  A.put('box', 'snow', 0, top + 0.12, zc, X1, _ay, Z1, W - 0.4, 0.24, Lc - 2.2, C_('#f4f7fb'));
  for (const sx of [-1, 1]) for (const z of [zc - Lc / 2 + 3, zc + Lc / 2 - 3]) { const g0 = gl(sx * (W / 2 - 0.6), z); tube(A, 'stone', v3(sx * (W / 2 - 0.6), g0, z), v3(sx * (W / 2 - 0.9), yb, z), 0.2, C_('#7d8796')); }
  A.put('box', 'stone', 0, yb - 0.15, zc, X1, _ay, Z1, W - 0.6, 0.3, Lc - 2.6, C_('#6c7682'));
  A.put('ring', 'stone', 0, cableH, 0, X1, NZ, _ay, L.off * 2, L.off * 2, 1, C_('#3a414c'));
  boardingArea(A, L, back, gl);
  woodCabin(A, -(L.off + 4.4), back * -2.5, back);
}

function tsfStation(A, L, isTop, cableH, back, gl) {
  // poulie sous un petit capot rond, sur un fût d'acier ; contrepoids ou moteur dans un caisson au pied
  const g0 = gl(0, back * 0.5);
  tube(A, 'stone', v3(0, g0 - 0.5, back * 0.5), v3(0, cableH + 0.3, back * 0.5), 0.45, C_('#7d8796'));
  A.put('ring', 'stone', 0, cableH, 0, X1, NZ, _ay, L.off * 2, L.off * 2, 1, C_('#3a414c'));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; tube(A, 'stone', v3(0, cableH, 0), v3(Math.cos(a) * L.off, cableH, Math.sin(a) * L.off), 0.05, C_('#55606d')); }
  A.put('disc', 'wood', 0, cableH + 0.65, 0, X1, _ay, Z1, 2 * L.off + 1.3, 0.5, 2 * L.off + 1.3, C_('#eef1f4'));
  A.put('disc', 'wood', 0, cableH + 0.36, 0, X1, _ay, Z1, 2 * L.off + 1.36, 0.12, 2 * L.off + 1.36, C_('#c8281f'));
  A.put('disc', 'snow', 0, cableH + 0.98, 0, X1, _ay, Z1, 2 * L.off + 0.9, 0.16, 2 * L.off + 0.9, C_('#f4f7fb'));
  A.put('box', 'stone', 0, 1.0, back * 4.2, X1, _ay, Z1, 2.6, 2.0, 2.4, C_('#5b6470'));
  A.put('box', 'snow', 0, 2.15, back * 4.2, X1, _ay, Z1, 2.7, 0.3, 2.5, C_('#f4f7fb'));
  boardingArea(A, L, back, gl, 8);
  woodCabin(A, -(L.off + 3.4), back * 1.2, back);
}

/* S10, lot 1 bis : plan de la gare aval du Funiplagne, relevé au laser et sur la photo de l'IGN, dans le repère de la gare (x en
   travers, z le long de la ligne, 0 à l'embarquement). Halle : x de -9,9 à 8,3 m, z de -9,5 à 31 m (32 m en vrai) ; aile basse contre
   son long côté ouest, x de -20,7 à -9,9 m, z de -2 à 46 m ; rien à l'arrière. */
export const FUNI = { x0: -9.9, x1: 8.3, z0: -9.5, porch: -2.5, z1: 31, slot: [9, 24], wx0: -20.7, wing: [[-2, 13, 4.6, 0], [13, 24, 7.4, 1], [24, 35, 3.4, 2], [35, 46, 3.4, 2]] };

/** T15d : gare aval du Funiplagne Grande Rochette, d'après les photos et le rendu 3D fournis (gare refaite) : halle
 *  vitrée sur soubassement de pierre grise, piliers de pierre aux angles, épais bandeau sombre et toit plat, bardage de
 *  bois gris, portique de poutres obliques à la sortie du câble. S10, lot 1 bis : plan réel (FUNI) ; entrée par un porche bas côté
 *  front de neige, précédé d'un treillis métallique ; fente dans le toit là où montent les cabines ; aile basse à l'ouest, à
 *  ailettes verticales : préau ouvert devant la porte (la liaison skis aux pieds passe dessous), puis corps fermé en gradins
 *  qui suit la pente. Sans logo ni inscription. */
function funiplagneStation(A, L, isTop, cableH, back, gl) {
  const { x0, x1, z0, porch, z1, slot, wx0, wing } = FUNI, W = x1 - x0, xc = (x0 + x1) / 2, H1 = 1.2, H2 = 7.2, HT = 8.6, HP = 5.5;
  const STONE = '#8e8a84', DARK = '#383b40', WOOD = '#8f877d', SNOW = '#f4f7fb', EW = [[x0, -1], [x1, 1]];
  const box = (mat, xa, xb, ya, yb, za, zb, c) => A.put('box', mat, (xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2, X1, _ay, Z1, xb - xa, yb - ya, zb - za, C_(c));
  const low = (x, za, zb) => { let g = 0; for (let k = 0; k <= 6; k++) g = Math.min(g, gl(x, za + (zb - za) * k / 6)); return g - 0.4; };
  const slab = (xa, xb, za, zb, y, dy = 0) => { box('stone', xa, xb, y, y + 0.3, za, zb, DARK); box('snow', xa + 0.15, xb - 0.15, y + 0.3, y + 0.65 + dy, za + 0.15, zb - 0.15, SNOW); };
  // long côté : soubassement de pierre, baie de verre sombre, montants fins tous les 1,7 m, traverse, bandeau
  const side = (x, sx, za, zb, yb, yt) => {
    box('masonry', x - 0.25, x + 0.25, low(x, za, zb), H1, za, zb, STONE); box('glass', x - 0.04 - sx * 0.12, x + 0.04 - sx * 0.12, H1, yb, za, zb, '#27303b');
    const n = Math.max(1, Math.round((zb - za) / 1.7));
    for (let k = 0; k <= n; k++) { const z = za + (zb - za) * k / n; box('stone', x - 0.08 - sx * 0.05, x + 0.08 - sx * 0.05, H1, yb, z - 0.05, z + 0.05, '#2f3237'); }
    box('stone', x - 0.08 - sx * 0.05, x + 0.08 - sx * 0.05, H1 + (yb - H1) * 0.55 - 0.05, H1 + (yb - H1) * 0.55 + 0.05, za, zb, '#2f3237');
    box('stone', x - 0.35, x + 0.35, yb, yt, za, zb, DARK);
  };
  for (const [x, sx] of EW) { side(x, sx, porch, z1, H2, HT); side(x, sx, z0, porch, HP - 1.1, HP); }
  // pignons : au-dessus du porche, bardage de bois gris ; au bout de la halle, côté pente, mur plein
  box('plank', x0, x1, HP, H2, porch - 0.15, porch + 0.15, WOOD); box('stone', x0 - 0.3, x1 + 0.3, H2, HT, porch - 0.35, porch + 0.35, DARK);
  box('plank', x0, x1, low(xc, z1, z1), H2, z1 - 0.3, z1, WOOD); box('stone', x0 - 0.3, x1 + 0.3, H2, HT, z1 - 0.5, z1 + 0.2, DARK);
  // entrée du porche : large ouverture entre deux pans de bois, linteau sombre
  for (const [xa, xb] of [[x0, -5.2], [5.2, x1]]) { box('masonry', xa, xb, low(xc, z0, z0), H1, z0 - 0.25, z0 + 0.25, STONE); box('plank', xa, xb, H1, HP - 1.1, z0 - 0.15, z0 + 0.15, WOOD); }
  box('stone', x0 - 0.3, x1 + 0.3, HP - 1.1, HP, z0 - 0.35, z0 + 0.35, DARK);
  // toits : porche, halle fendue au-dessus des cabines qui montent
  slab(x0 - 0.4, x1 + 0.4, z0 - 0.4, porch - 0.35, HP); const e = L.off + 1.7;
  slab(x0 - 0.4, x1 + 0.4, porch - 0.4, slot[0], HT); slab(x0 - 0.4, x1 + 0.4, slot[1], z1 + 0.4, HT); slab(x0 - 0.4, -e, slot[0], slot[1], HT); slab(e, x1 + 0.4, slot[0], slot[1], HT);
  for (const x of [-e, e]) box('stone', x - 0.12, x + 0.12, H2, HT, slot[0], slot[1], DARK);
  for (const z of slot) box('stone', -e, e, H2, HT, z - 0.12, z + 0.12, DARK);
  // piliers de pierre : aux angles et au milieu des longs côtés
  for (const [x, sx] of EW) for (const z of [porch, (porch + z1) / 2, z1]) box('masonry', x + sx * 0.2 - 0.8, x + sx * 0.2 + 0.8, low(x, z, z), HT + 0.1, z - 1.2, z + 1.2, STONE);
  for (const [x, sx] of EW) box('masonry', x + sx * 0.1 - 0.6, x + sx * 0.1 + 0.6, low(x, z0, z0), HP + 0.1, z0 - 0.8, z0 + 0.8, STONE);
  // quai, poulie, rails de la boucle
  box('stone', x0 + 0.5, x1 - 0.5, 0, 0.24, z0 + 0.5, z1 - 0.5, '#8d949c');
  A.put('ring', 'stone', 0, cableH, 0, X1, NZ, _ay, L.off * 2, L.off * 2, 1, C_('#3a414c'));
  for (const sx of [-1, 1]) box('stone', sx * L.off - 0.125, sx * L.off + 0.125, cableH + 0.28, cableH + 0.53, z0 + 2, slot[0] - 1, '#6c7682');
  // treillis métallique devant l'entrée (photo de l'IGN : douze mètres au-delà du porche, côté front de neige)
  const ST = C_('#59616b');
  for (const z of [-13, -20]) { for (const x of [-8.6, 7.4]) tube(A, 'stone', v3(x, gl(x, z) - 0.4, z), v3(x, 6.2, z), 0.2, ST); tube(A, 'stone', v3(-8.6, 6.2, z), v3(7.4, 6.2, z), 0.16, ST); }
  for (const x of [-8.6, 7.4]) tube(A, 'stone', v3(x, 6.2, -20), v3(x, 6.2, z0), 0.16, ST);
  for (const [xa, xb] of [[-8.6, -0.6], [7.4, -0.6]]) { tube(A, 'stone', v3(xa, 6.2, -20), v3(xb, 6.2, -13), 0.11, ST); tube(A, 'stone', v3(xb, 6.2, -20), v3(xa, 6.2, -13), 0.11, ST); }
  // portique de poutres obliques à la sortie du câble : de chaque côté, deux grosses poutres qui se croisent
  const zq = z1 + 3.5, BEAM = C_('#7d6e5e');
  for (const sx of [-1, 1]) {
    const xb = sx * (L.off + 4.5), top = Math.max(cableH + 6.5, gl(sx * (L.off + 1.4), zq + 9) + 14.5);
    tube(A, 'wood', v3(xb, gl(xb, zq) - 0.3, zq), v3(sx * (L.off + 2.2), top, zq + 9), 0.36, BEAM);
    tube(A, 'wood', v3(xb, gl(xb, zq + 8) - 0.3, zq + 8), v3(sx * (L.off + 2.6), top - 1.3, zq - 1), 0.32, BEAM);
  }
  // aile basse, côté ouest : [de, à, hauteur du toit, genre] ; 0 : préau, 1 : corps au niveau de la halle, 2 : gradin, au-dessus de la neige
  for (const [za, zb, h, kind] of wing) {
    let up = -9, dn = 9; for (const x of [wx0, (wx0 + x0) / 2, x0]) for (let k = 0; k <= 4; k++) { const g = gl(x, za + (zb - za) * k / 4); up = Math.max(up, g); dn = Math.min(dn, g); }
    const y = kind === 2 ? up + h : h, xe = x0 - 0.36;
    slab(wx0 - 0.35, xe, za - 0.2, zb + (zb === 46 ? 0.35 : -0.2), y);
    box('stone', wx0 - 0.3, wx0 + 0.1, y - 0.5, y, za, zb, DARK); box('stone', wx0, xe, y - 0.5, y, za - 0.15, za + 0.15, DARK);
    if (kind === 0) {   // piliers de pierre, sans mur
      for (const z of [za + 0.4, zb - 0.6]) box('masonry', wx0 - 0.2, wx0 + 0.6, gl(wx0, z) - 0.5, y - 0.5, z - 0.4, z + 0.4, STONE);
      continue;
    }
    const b0 = Math.min(dn, 0) - 0.5, b1 = Math.min(y - 1.5, Math.max(up, 0) + 0.9);
    box('masonry', wx0 - 0.1, wx0 + 0.4, b0, b1, za, zb, STONE); box('glass', wx0 + 0.1, wx0 + 0.2, b1, y - 0.5, za, zb, '#2c3440');
    const n = Math.round((zb - za) / 1.3); for (let k = 0; k <= n; k++) { const z = za + 0.2 + (zb - za - 0.4) * k / n; box('stone', wx0 - 0.25, wx0 + 0.2, b1, y - 0.5, z - 0.09, z + 0.09, '#e4e2dc'); }   // ailettes
    box('plank', wx0, xe, b0, y - 0.5, za - 0.1, za + 0.1, WOOD); if (zb === 46) box('plank', wx0, xe, b0, y, zb - 0.1, zb + 0.1, WOOD);
    if (kind === 2) box('plank', xe - 0.2, xe, b0, y, za, zb, WOOD);
  }
}

function gondolaStation(A, L, isTop, cableH, back, gl) {
  // halle fermée et vitrée autour de la boucle, ouverte côté ligne ; toit plat enneigé
  const W = 2 * L.off + 5, z0 = back * 4.5, z1 = -back * 13, zc = (z0 + z1) / 2, Lc = Math.abs(z1 - z0), hh = cableH + 1.6;   // la poulie et les cabines restent sous le toit
  const Fs = faces(W, Lc).map(F => { F.o.z += zc; return F; }).filter(F => !(F.n.z && Math.sign(F.n.z) === -back));
  for (const F of Fs) framedFloor(A, F, 0, Math.min(hh, 4.2), { wall: '#d9dde2', frame: '#3a3f46', bay: 2.0, pier: 0.3, spandrel: 0.6, depth: 0.2, lit: 0.6, lift: true });
  if (hh > 4.3) for (const F of Fs) { const p = onFace(F, F.L / 2, (4.2 + hh) / 2, -0.12); A.put('box', 'stone', p.x, p.y, p.z, F.u, _ay, F.n, F.L, hh - 4.2, 0.3, C_('#e3e6ea')); const q = onFace(F, F.L / 2, hh - 0.3, -0.16); A.put('box', 'stone', q.x, q.y, q.z, F.u, _ay, F.n, F.L, 0.45, 0.32, C_('#c4232f')); }
  A.put('box', 'stone', 0, hh + 0.2, zc, X1, _ay, Z1, W + 0.8, 0.4, Lc + 0.8, C_('#4b525c'));
  A.put('box', 'snow', 0, hh + 0.6, zc, X1, _ay, Z1, W + 0.7, 0.5, Lc + 0.7, C_('#f4f7fb'));
  A.put('ring', 'stone', 0, cableH, 0, X1, NZ, _ay, L.off * 2, L.off * 2, 1, C_('#3a414c'));
  for (let z = 1; z < 8; z += 0.5) A.put('box', 'stone', L.off, gl(L.off, -back * z) + 0.12, -back * z, X1, _ay, Z1, 2.4, 0.24, 0.48, C_('#8d949c'));   // quai
}

export function stationAssembly(L, isTop, cableH, O) {
  const cy = Math.cos(L.yaw), sy = Math.sin(L.yaw), gl = (lx, lz) => O ? gridH(O.x + lx * cy + lz * sy, O.z - lx * sy + lz * cy) - O.g : 0;   // ground under a local point
  // local frame: z along the line (+z toward the other station), x across; ground at y = 0
  const A = new Assembly(hashSeed(L.b[0], L.b[1], isTop ? 3 : 2)), STEEL = C_('#7d8796'), WALL = C_(L.type === 'gondola' ? '#d9dde2' : '#cfd5dd'), BAND = C_(L.type === 'gondola' ? '#c4232f' : '#2457c9');
  const tb = L.type === 'tbar', W = 2 * L.off + (tb ? 2.5 : 6), back = isTop ? 1 : -1;      // the machine house sits behind the bullwheel
  const style = stationStyle(L);   // T15c
  if (style !== 'tbar') { ({ omega: omegaStation, tsd: tsdStation, tsf: tsfStation, gondola: gondolaStation, funiplagne: isTop ? gondolaStation : funiplagneStation })[style](A, L, isTop, cableH, back, gl); return A; }
  if (tb) {
    for (const F of faces(3, 3)) { F.o.z += back * 3; logCourse(A, F, 0, 2.6, [], '#7b5a3a', F.n.x ? 1 : 0); }
    A.put('box', 'wood', 0, 1.3, back * 3, X1, _ay, Z1, 2.7, 2.6, 2.7, C_('#3b2618'));
    snowRoof(A, 3, 3, 2.6, 0.6, '#7b5a3a');
    for (const s of [-1, 1]) tube(A, 'stone', v3(s * 0.4, 0, 0), v3(s * 0.15, cableH, 0), 0.12, STEEL);
  } else {
    // steel portal holding the bullwheel, roof canopy over it
    for (const [x, z] of [[-W / 2, -3.5], [W / 2, -3.5], [-W / 2, 3.5], [W / 2, 3.5]]) A.put('box', 'stone', x, cableH / 2 + 0.6, z, X1, _ay, Z1, 0.35, cableH + 1.2, 0.35, STEEL);
    for (const z of [-3.5, 3.5]) A.put('box', 'stone', 0, cableH + 1.25, z, X1, _ay, Z1, W + 0.4, 0.35, 0.35, STEEL);
    for (const x of [-W / 2, W / 2]) A.put('box', 'stone', x, cableH + 1.25, 0, X1, _ay, Z1, 0.35, 0.35, 7.4, STEEL);
    A.put('box', 'stone', 0, cableH + 1.6, 0, X1, _ay, Z1, W + 1.6, 0.25, 9, C_('#55606d'));
    A.put('box', 'snow', 0, cableH + 2.0, 0, X1, _ay, Z1, W + 1.7, 0.55, 9.1, C_('#f4f7fb'));
    for (let x = -W / 2 - 0.8; x <= W / 2 + 0.8; x += 0.9) for (const sz of [-1, 1]) A.put('lump', 'snow', x, cableH + 1.9, sz * 4.6, X1, _ay, Z1, 1.0, 0.45, 0.6, C_('#f4f7fb'));
    A.put('box', 'wood', 0, cableH + 1.4, 4.56, X1, _ay, Z1, W + 1.6, 0.5, 0.06, BAND);
    // bullwheel: rim, spokes, hub, drive
    A.put('ring', 'stone', 0, cableH, 0, X1, NZ, _ay, L.off * 2, L.off * 2, 1, C_('#3a414c'));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; tube(A, 'stone', v3(0, cableH, 0), v3(Math.cos(a) * L.off, cableH, Math.sin(a) * L.off), 0.05, C_('#55606d')); }
    A.put('disc', 'stone', 0, cableH, 0, X1, _ay, Z1, 0.9, 0.5, 0.9, C_('#2b3038'));
    tube(A, 'stone', v3(0, cableH + 0.25, 0), v3(0, cableH + 1.2, 0), 0.18, C_('#2b3038'));
    // machine house with windows set into the cladding
    const hh = Math.max(3.2, cableH - 0.6), Fs = faces(W, 6).map(F => { F.o.z += back * 6.5; return F; });
    A.put('box', 'stone', 0, hh / 2, back * 6.5, X1, _ay, Z1, W - 0.6, hh, 5.4, C_('#4b525c'));
    for (const F of Fs) framedFloor(A, F, 0, Math.min(hh, 3.2), { wall: '#cfd5dd', frame: '#4b525c', bay: 2.4, pier: 0.5, spandrel: 1.0, depth: 0.3, lit: 0.5, lift: true });
    if (hh > 3.3) for (const F of Fs) { const p = onFace(F, F.L / 2, (3.2 + hh) / 2, -0.15); A.put('box', 'stone', p.x, p.y, p.z, F.u, _ay, F.n, F.L, hh - 3.2, 0.5, WALL); }
    A.put('box', 'stone', 0, hh + 0.15, back * 6.5, X1, _ay, Z1, W + 0.4, 0.3, 6.4, C_('#55606d')); A.put('box', 'snow', 0, hh + 0.5, back * 6.5, X1, _ay, Z1, W + 0.3, 0.45, 6.3, C_('#f4f7fb'));
    // loading ramp: planks across, gates, rope barriers
    const side = L.off;
    for (let z = 2; z < 10; z += 0.3) A.put('box', 'wood', side, gl(side, -back * z) + 0.03, -back * z, X1, _ay, Z1, 2.6, 0.06, 0.26, A.jit('#8a6a48', 0.15));
    for (const x of [side - 1.6, side + 1.6]) { for (let z = 2; z <= 10; z += 1.6) A.put('seg', 'stone', x, gl(x, -back * z) - 0.2, -back * z, X1, _ay, Z1, 0.07, 1.2, 0.07, C_('#ff6a14')); for (let z = 2; z < 10; z += 1.6) { const a = v3(x, gl(x, -back * z) + 0.95, -back * z), b = v3(x, gl(x, -back * (z + 1.6)) + 0.95, -back * (z + 1.6)); tube(A, 'stone', a, b, 0.015, C_('#2b6fe0')); } }
  }
  // operator cabin with big windows
  const ox = -(L.off + (tb ? 2.5 : 4)), Fc = faces(2.4, 2.4).map(F => { F.o.x += ox; F.o.z += back * (tb ? -1 : 1.5); return F; });
  A.put('box', 'stone', ox, 1.2, back * (tb ? -1 : 1.5), X1, _ay, Z1, 2.0, 2.4, 2.0, C_('#4b525c'));
  for (const F of Fc) framedFloor(A, F, 0, 2.4, { wall: '#e8e4dc', frame: '#3a3f46', bay: 1.2, pier: 0.18, spandrel: 0.9, depth: 0.15, lit: 0.6, lift: true });
  A.put('box', 'stone', ox, 2.55, back * (tb ? -1 : 1.5), X1, _ay, Z1, 2.9, 0.15, 2.9, C_('#55606d')); A.put('box', 'snow', ox, 2.8, back * (tb ? -1 : 1.5), X1, _ay, Z1, 2.8, 0.4, 2.8, C_('#f4f7fb'));
  tube(A, 'stone', v3(ox + 0.6, 2.6, back * (tb ? -1 : 1.5) - 0.6), v3(ox + 0.6, 3.6, back * (tb ? -1 : 1.5) - 0.6), 0.06, C_('#2b3038'));
  return A;
}

export function __init_4131() {

/* ---------------- Fauna: winter animals of the high mountains ---------------- */
// Chamois in herds on rocky slopes, mountain hares in white winter coat at the forest edge, ptarmigans near
// the ridges, alpine choughs circling the summit and the restaurant. (Marmots hibernate until spring.)
fauna = [];
faunaMat = lambertVC();
faunaRnd = mulberry32(424242);

/* ---- lifts assembled piece by piece: chairs, cabins, T-bars, towers, stations ---- */
tube = (A, mat, a, b, r, col) => { const d = new V3().subVectors(b, a), ax = axesAlong(d, {}); A.put('seg', mat, a.x, a.y, a.z, ax.u, ax.v, ax.n, r * 2, d.length(), r * 2, col); };
C_ = c => new THREE.Color(c);
NZ = new V3(0, 0, -1);
}
