// @ts-nocheck — module T13, dans le style des modules du jeu (squelette du joueur non typé)
/* T13 : ragdoll du joueur à la chute (Rapier, Apache 2.0), puis relèvement animé.
   - Visuel seulement : la simulation de la chute (glissade, durée, relèvement) ne change pas. Un ressort doux tient le
     bassin du ragdoll près du skieur simulé, pour que caméra et relèvement restent cohérents.
   - 11 segments : bassin, buste, tête, cuisses, jambes (avec les skis), bras, avant-bras. Rotules aux hanches, aux
     épaules, à la taille et au cou ; charnières limitées aux genoux et aux coudes. Pas de collision entre segments.
   - Sol : relief triangulé (maille de 1 m) sur 32 m autour de la chute.
   - Rapier (WASM intégré, ~2,2 Mo) n'est chargé qu'à la première chute ; tant qu'il ne l'est pas, la chute animée
     d'avant T13 sert.
   - Relèvement : le corps se redresse avec la transition de T11 (écart du corps effacé en ~0,3 s), les membres passent
     de la pose du ragdoll à la pose du jeu en 0,6 s. */
import * as THREE from 'three';
import { P } from './player';
import { H } from './terrain';

export const RAG = { probe: false, enabled: true, state: 'idle', active: false, loadMs: 0, steps: 0, world: null, parts: [], ground: null, blend: 0, saved: null, stats: null, acc: 0 };
let R = null;   // module Rapier
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3();

/** charge Rapier (une fois) ; renvoie true si prêt */
export async function loadRagdoll() {
  if (RAG.state === 'ready') return true;
  if (RAG.state === 'loading') return RAG._p;
  RAG.state = 'loading'; const t0 = performance.now();
  RAG._p = import('@dimforge/rapier3d-compat').then(async (m) => { R = m.default || m; await R.init(); RAG.state = 'ready'; RAG.loadMs = Math.round(performance.now() - t0); return true; })
    .catch((e) => { console.warn('ragdoll : Rapier indisponible', e); RAG.state = 'failed'; return false; });
  return RAG._p;
}

const GROUP_BODY = (0x0001 << 16) | 0x0002, GROUP_GROUND = (0x0002 << 16) | 0x0001;
const worldOf = (o) => { o.updateWorldMatrix(true, false); return o.matrixWorld.clone(); };
const tr = (m) => { m.decompose(_p, _q, _s); return { t: { x: _p.x, y: _p.y, z: _p.z }, q: { x: _q.x, y: _q.y, z: _q.z, w: _q.w } }; };
const bodyMat = (b, out) => { const t = b.translation(), r = b.rotation(); return out.compose(_p.set(t.x, t.y, t.z), _q.set(r.x, r.y, r.z, r.w), _s.set(1, 1, 1)); };
/** point du monde -> repère local d'un corps */
const local = (b, w) => { bodyMat(b, _m2).invert(); _v.copy(w).applyMatrix4(_m2); return { x: _v.x, y: _v.y, z: _v.z }; };

/** Démarre le ragdoll depuis la pose affichée (appelé à l'entrée dans l'état « chute »). */
export function ragdollStart(S) {
  if (!RAG.enabled || !S || P.tunnel) return false;
  if (RAG.state !== 'ready') { loadRagdoll(); return false; }   // première chute : la chute animée sert, Rapier se charge
  ragdollStop(null);
  const world = new R.World({ x: 0, y: -9.81, z: 0 }); world.timestep = 1 / 60; world.numSolverIterations = 8; world.numInternalPgsIterations = 2;
  // sol : relief triangulé, maille de 1 m, 32 m autour du skieur
  const N = 33, C = 1, x0 = Math.round(P.pos.x) - 16, z0 = Math.round(P.pos.z) - 16, V = new Float32Array(N * N * 3), I = new Uint32Array((N - 1) * (N - 1) * 6);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 3, x = x0 + i * C, z = z0 + j * C; V[k] = x; V[k + 1] = H(x, z); V[k + 2] = z; }
  let n = 0; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; I.set([a, c, b, b, c, d], n); n += 6; }
  world.createCollider(R.ColliderDesc.trimesh(V, I).setFriction(0.55).setCollisionGroups(GROUP_GROUND));
  // segments : nœud du squelette, forme, centre dans le repère du nœud
  S.root.updateMatrixWorld(true);
  const parts = [];
  const add = (name, node, shape, cy, extra) => {
    const W = worldOf(node), c = _v.set(0, cy, 0).applyMatrix4(W).clone(); W.decompose(_p, _q, _s);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.x, c.y, c.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w })
      .setLinvel(P.vel.x, P.vel.y, P.vel.z).setLinearDamping(0.15).setAngularDamping(1.6).setSoftCcdPrediction(0.4));   // CCD « doux » : le CCD classique freine un segment sans tenir compte des articulations (genou arraché)
    world.createCollider(shape.setCollisionGroups(GROUP_BODY).setFriction(0.5).setDensity(985), body);
    const part = { name, node, body, off: bodyMat(body, new THREE.Matrix4()).invert().multiply(W) };
    if (extra) extra(part, body);
    parts.push(part); return body;
  };
  const pel = add('bassin', S.pelvis, R.ColliderDesc.cuboid(0.16, 0.1, 0.11), -0.02);
  const tor = add('buste', S.spine, R.ColliderDesc.cuboid(0.17, 0.25, 0.11), 0.3);
  const hed = add('tête', S.head, R.ColliderDesc.ball(0.12), 0.1);
  const joints = [];
  const V3 = (o) => new THREE.Vector3(o.x, o.y, o.z);
  const ball = (a, b, at, name) => { const la = local(a, at), lb = local(b, at); joints.push({ name, a, b, la: V3(la), lb: V3(lb), j: world.createImpulseJoint(R.JointData.spherical(la, lb), a, b, true) }); };
  const hinge = (a, b, at, lo, hi, name) => { const la = local(a, at), lb = local(b, at), j = world.createImpulseJoint(R.JointData.revolute(la, lb, { x: 1, y: 0, z: 0 }), a, b, true); j.setLimits(lo, hi); joints.push({ name, a, b, la: V3(la), lb: V3(lb), hinge: [lo, hi], j }); };   // limites posées après création (seul moyen pris en compte)
  const P0 = (o) => _p.setFromMatrixPosition(worldOf(o)).clone();
  ball(pel, tor, P0(S.spine), 'taille'); ball(tor, hed, P0(S.head.parent), 'cou');
  for (const L of S.legs) {
    const th = add('cuisse', L.thigh, R.ColliderDesc.capsule(0.16, 0.075), -0.225);
    // la jambe porte le ski : collider en plus, à la place du pied (repère du pied du jeu), juste au-dessus de la neige au départ (sinon la sortie de pénétration projette le corps), et le pied suit ce corps
    const sh = add('jambe', L.knee, R.ColliderDesc.capsule(0.15, 0.065), -0.21, (part, body) => {
      const Fw = worldOf(L.foot.g), rel = bodyMat(body, new THREE.Matrix4()).invert().multiply(Fw); rel.decompose(_p, _q, _s);
      world.createCollider(R.ColliderDesc.cuboid(0.05, 0.02, 0.8).setTranslation(_p.x, _p.y + 0.03, _p.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }).setCollisionGroups(GROUP_BODY).setFriction(0.15).setDensity(500), body);
      part.foot = { node: L.foot.g, off: rel.clone() };
    });
    ball(pel, th, P0(L.thigh), 'hanche'); hinge(th, sh, P0(L.knee), 0, 2.5, 'genou');   // angle de Rapier = flexion du genou du squelette (positive)
  }
  for (const A of S.arms) {
    const ua = add('bras', A.sh, R.ColliderDesc.capsule(0.11, 0.05), -0.145), fa = add('avant-bras', A.el, R.ColliderDesc.capsule(0.11, 0.045), -0.135);
    ball(tor, ua, P0(A.sh), 'épaule'); hinge(ua, fa, P0(A.el), -2.5, 0, 'coude');   // coude : flexion négative dans le squelette
  }
  // vitesse du skieur pour tous les segments
  for (const p of parts) p.body.setLinvel({ x: P.vel.x, y: P.vel.y, z: P.vel.z }, true);
  // un peu de rotation dans le sens de la chute (axe tiré par la simulation, visuel seulement)
  const ax = P.crashAxis || new THREE.Vector3(1, 0, 0);
  tor.setAngvel({ x: ax.x * 2.5, y: ax.y * 2.5, z: ax.z * 2.5 }, true);
  RAG.world = world; RAG.parts = parts; RAG.joints = joints; RAG.active = true; RAG.acc = 0; RAG.steps = 0; RAG.blend = 0; RAG.saved = null;
  RAG.rootOff = bodyMat(pel, new THREE.Matrix4()).invert().multiply(worldOf(S.root)); RAG.pel = pel;
  RAG.stats = { minClear: 1e9, maxSpeed: 0, maxSep: 0, maxFollow: 0, kneeMin: 1e9, kneeMax: -1e9, endPelvis: 0, steps: 0 };
  return true;
}

/** Un pas du ragdoll (pas fixes de 1/60 s) puis pose du squelette d'après les corps. */
export function ragdollDrive(S, dt) {
  if (!RAG.active) return;
  const world = RAG.world, pel = RAG.pel;
  RAG.acc = Math.min(RAG.acc + dt, 4 / 60);
  while (RAG.acc >= 1 / 60) {
    // ressort horizontal doux : le bassin reste près du skieur simulé (au-delà de 0,3 m)
    const t = pel.translation(), v = pel.linvel(), dx = P.pos.x - t.x, dz = P.pos.z - t.z, d = Math.hypot(dx, dz), m = pel.mass();
    if (d > 0.3) {   // accélération bornée à 12 m/s² : le corps suit sans tirer sur les articulations
      let ax = 12 * (d - 0.3) * dx / d - 3 * (v.x - P.vel.x), az = 12 * (d - 0.3) * dz / d - 3 * (v.z - P.vel.z); const a = Math.hypot(ax, az); if (a > 12) { ax *= 12 / a; az *= 12 / a; }
      for (const p of RAG.parts) { const pm = p.body.mass(); p.body.applyImpulse({ x: ax * pm / 60, y: 0, z: az * pm / 60 }, true); }   // sur tout le corps, comme une force d'entraînement
    }
    world.step(); RAG.acc -= 1 / 60; RAG.steps++;
  }
  // mesures (tests seulement : RAG.probe)
  const st = RAG.stats, probe = RAG.probe;
  if (probe) {
  for (const p of RAG.parts) { const t = p.body.translation(), v = p.body.linvel(); st.minClear = Math.min(st.minClear, t.y - H(t.x, t.z)); st.maxSpeed = Math.max(st.maxSpeed, Math.hypot(v.x, v.y, v.z)); }
  for (const J of RAG.joints) {
    const a = bodyMat(J.a, new THREE.Matrix4()), b = bodyMat(J.b, new THREE.Matrix4()), sep = J.la.clone().applyMatrix4(a).distanceTo(J.lb.clone().applyMatrix4(b));
    if (sep > st.maxSep) { st.maxSep = sep; st.sepAt = J.name; }
  }
  { const t = pel.translation(); st.maxFollow = Math.max(st.maxFollow, Math.hypot(t.x - P.pos.x, t.z - P.pos.z)); st.endPelvis = t.y - H(t.x, t.z); st.steps = RAG.steps; }
  }
  // squelette : racine d'après le bassin, puis chaque nœud d'après son corps (repère local = parent⁻¹ × cible)
  const set = (node, target) => { node.parent.updateWorldMatrix(true, false); _m.copy(node.parent.matrixWorld).invert().multiply(target); _m.decompose(node.position, node.quaternion, node.scale); node.updateMatrixWorld(true); };
  bodyMat(pel, _m2).multiply(RAG.rootOff).decompose(S.root.position, S.root.quaternion, S.root.scale); S.root.updateMatrixWorld(true);
  for (const p of RAG.parts) {
    set(p.node, bodyMat(p.body, new THREE.Matrix4()).multiply(p.off));
    if (p.foot) set(p.foot.node, bodyMat(p.body, new THREE.Matrix4()).multiply(p.foot.off));
  }
  if (probe) for (const L of S.legs) { const k = L.knee.rotation.x; st.kneeMin = Math.min(st.kneeMin, k); st.kneeMax = Math.max(st.kneeMax, k); }
}

/** Fin de chute : on garde la pose des membres pour le relèvement, on libère le monde physique. */
export function ragdollStop(S) {
  if (!RAG.active) return;
  if (S) { RAG.saved = []; for (const p of RAG.parts) { RAG.saved.push({ node: p.node, q: p.node.quaternion.clone() }); if (p.foot) RAG.saved.push({ node: p.foot.node, q: p.foot.node.quaternion.clone(), pos: p.foot.node.position.clone() }); } RAG.blend = 0.6; }
  RAG.active = false; try { RAG.world.free(); } catch (e) { /* déjà libéré */ } RAG.world = null; RAG.parts = []; RAG.joints = [];
}

/** Relèvement : les membres passent de la pose du ragdoll à celle du jeu en 0,6 s (après la pose du jeu). */
export function ragdollBlend(dt) {
  if (RAG.blend <= 0 || !RAG.saved) return;
  RAG.blend = Math.max(0, RAG.blend - dt);
  const w = RAG.blend / 0.6, e = w * w * (3 - 2 * w);
  for (const s of RAG.saved) { s.node.quaternion.slerp(s.q, e); if (s.pos) s.node.position.lerp(s.pos, e); }
  if (RAG.blend <= 0) RAG.saved = null;
}
