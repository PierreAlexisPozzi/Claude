// @ts-nocheck — généré par tools/split-game.mjs depuis game.html (module « chronos ») ; typage strict progressif à venir.
/* eslint-disable */

import * as THREE from 'three';
import { STORE } from '../storage/store';
import { sfx } from './audio';
import { liftDist } from './buildings';
import { $, colorCanvasTex, lerp, wrapPi } from './core';
import { toast } from './hud';
import { lambertVC, mergeParts, pbr } from './materials';
import { missionChrono } from './missions';
import { PISTES } from './pistes';
import { P } from './player';
import { CHRONO_U, RIDER, TIERS, __set_riderDirty, addXP, chronoCap, chronoK0, chronoPistes, chronoSerre, fmtTime, medalTimes, riderDirty, saveRider } from './progression';
import { SMALL_LAYER, scene } from './render';
import { H } from './terrain';
import { PLAGNE } from './world-data';

export let chrono, G_KEY, GHOST_DT, GHOSTS, BUILTIN_GHOSTS, ghostMesh, splitT, SLALOM;

export function __set_splitT(v) { return (splitT = v); }

/* S02 : ligne de départ d'une piste chronométrée. Elle passe par S[k0], perpendiculaire à u = S[k0+3] − S[k0] ;
   s = distance signée le long de u (négative en amont), w = écart latéral. Demi-largeur de franchissement : la moitié
   de la banderole, plus 3 m de chaque côté. */
export function startLine(p) {
  const S = p.samples, k0 = chronoK0(p), a = S[k0], b = S[Math.min(S.length - 1, k0 + 3)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, h = CHRONO_U[p.name];
  const [ux, uz] = h === undefined ? [(b.x - a.x) / l, (b.z - a.z) / l] : [Math.sin(h), Math.cos(h)];   // axe imposé (CHRONO_U)
  const q = chronoSerre(p), serre = q && { wMin: q.wMin, wBiais: q.wBiais, band: q.band, cl: Math.cos(q.cap * Math.PI / 180) };   // S05 : départ serré (null sauf Java)
  return { k0, x: a.x, z: a.z, ux, uz, hw: Math.min(14, p.w - 4) / 2 + 3, cl: Math.cos(chronoCap(p) * Math.PI / 180), serre };   // S04 : cl = cosinus du cap de lancement
}
// dernière distance signée à chaque ligne de départ (mise à jour à chaque pas, chrono lancé ou non)
const LINE_S = new Map();
const COS45 = Math.SQRT1_2;
/* S03 : ligne armée. Le franchissement arme la ligne (sans minimum de vitesse) ; le chrono part ensuite dès que le
   skieur roule à 9 km/h au moins, dans le sens de la piste, tant qu'il reste dans la bande de 12 m en aval de la ligne,
   entre les poteaux. ARMED = { p, line } ou null ; LAST = position du pas précédent (filtre des téléportations, dans
   le plan). Rien de tout cela n'est sauvegardé. */
const ARM_BAND = 12, TELE_JUMP = 3;
let ARMED = null, LAST = null;
/* S04 : départ lancé en biais. S05 : l'origine du temps est le premier pas à 9 km/h au moins (à ski ou en l'air) après le
   dernier pas plus lent, ou le franchissement si le skieur n'a jamais été plus lent (ARMED.relance = faux).
   ARMED.fly = il roulait à 9 km/h au moins au dernier pas ; ARMED.t = temps écoulé depuis l'origine (0 au pas de
   l'origine : un départ arrêté dans l'axe est lancé à ce pas, à 0, comme dans S03) ; ARMED.recT = accumulateur des images
   du fantôme, tenu comme chrono.recT. ARM_REC = images du fantôme (x, y, z, cap) datées depuis la même origine ; tableau
   réutilisé d'un armement à l'autre. Au lancement, chrono.t = ARMED.t et le fantôme reprend ces images. */
const ARM_REC = [];
const lineSW = (g) => { const dx = P.pos.x - g.x, dz = P.pos.z - g.z; return { s: dx * g.ux + dz * g.uz, w: dz * g.ux - dx * g.uz }; };
const cosU = (g) => { const vh = Math.hypot(P.vel.x, P.vel.z); return vh > 1e-6 ? (P.vel.x * g.ux + P.vel.z * g.uz) / vh : -2; };
const inAxis = (g) => cosU(g) >= COS45;
/* S05 : départ serré. Le skieur passe la ligne à l'intérieur du virage (w < 0) en revenant vers l'axe, soit au-delà du
   poteau (w < −hw), soit dans un biais plus fort que le cap de lancement. La ligne reste alors armée jusqu'à g.serre.band.
   1 : règles de S04 dans les 12 premiers mètres, puis cap strict ; 2 : cap strict partout (trop près des trajets vers la
   Grande Pente) ; 0 : départ ordinaire, S04 sans changement. */
const tightKind = (g, w) => {
  if (!g.serre || w >= 0 || P.vel.z * g.ux - P.vel.x * g.uz <= 0) return 0;
  if (w < -g.hw) return 2;
  return cosU(g) >= g.cl ? 0 : w < g.serre.wBiais ? 2 : 1;
};
/* cosinus du cap de lancement de la ligne armée à la distance s */
const launchCos = (A, s) => A.tight === 2 || (A.tight === 1 && s > ARM_BAND) ? A.line.serre.cl : A.line.cl;
const flying = () => (P.state === 'ski' || P.state === 'air') && P.vel.length() >= 2.5;
const recFrame = (a) => { a.push(Math.round(P.pos.x * 10) / 10, Math.round(P.pos.y * 10) / 10, Math.round(P.pos.z * 10) / 10, Math.round(P.yaw * 100) / 100); };
/** désarme la ligne (entrée dans un bâtiment, chrono lancé) */
export function chronoDisarm() { ARMED = null; }
/** accesseur de test : la ligne armée, { piste, s, w }, ou null */
export function chronoArmed() { if (!ARMED) return null; const q = lineSW(ARMED.line); return { piste: ARMED.p.name, s: q.s, w: q.w }; }

export function chronoStep(dt) {
  // S02 : seul un franchissement de la ligne DÉPART, d'amont en aval, entre les poteaux (± 3 m), dans le sens de la
  // piste (au plus 45° de u), compte. Une apparition en aval de la ligne ne déclenche rien.
  // S03 : un déplacement de plus de 3 m dans le plan d'un pas à l'autre (téléportation) n'est pas un franchissement et
  // désarme la ligne ; remontée et motoneige désarment aussi.
  const jump = LAST !== null && Math.hypot(P.pos.x - LAST.x, P.pos.z - LAST.z) > TELE_JUMP;
  LAST = { x: P.pos.x, z: P.pos.z };
  const ride = P.state === 'lift' || P.state === 'sled' || P.state === 'walk';
  if (ARMED) {
    const g = ARMED.line, q = lineSW(g), wMin = ARMED.wide ? g.serre.wMin : -g.hw;
    if (jump || ride || q.s < 0 || q.s > (ARMED.tight ? g.serre.band : ARM_BAND) || q.w < wMin || q.w > g.hw) ARMED = null;
    else {
      ARMED.s = q.s;
      if (!flying()) { ARMED.fly = false; ARMED.relance = true; }
      else if (!ARMED.fly) { ARMED.fly = true; ARMED.t = 0; ARMED.recT = 0; ARM_REC.length = 0; }   // S05 : relance, nouvelle origine du temps
      else { ARMED.t += dt; ARMED.recT += dt; if (ARMED.recT >= GHOST_DT) { ARMED.recT -= GHOST_DT; recFrame(ARM_REC); } }
    }
  }
  let armedNow = false;
  for (const p of chronoPistes()) {
    let L = LINE_S.get(p); if (!L) { L = { line: startLine(p), s: null }; LINE_S.set(p, L); }
    const g = L.line, { s, w } = lineSW(g), s0 = L.s;
    L.s = s;
    if (armedNow || chrono || jump || ride || s0 === null || !(s0 < 0 && s >= 0) || w > g.hw || !inAxis(g)) continue;
    const tight = tightKind(g, w), wide = w < -g.hw;
    if (wide && (!tight || w < g.serre.wMin)) continue;                    // au-delà du poteau intérieur : départ serré seulement
    const fly = flying();
    ARMED = { p, line: g, s, t: 0, recT: 0, fly, relance: !fly, tight, wide }; ARM_REC.length = 0; armedNow = true;   // une seule ligne armée : un nouveau franchissement remplace le précédent
  }
  if (!chrono) {
    // S04 : le chrono part sous le cap de lancement de la piste (30°, 20° pour Java), plus strict que l'armement (45°) ;
    // S05 : cap strict pour un départ serré
    if (!ARMED || !flying() || cosU(ARMED.line) < launchCos(ARMED, ARMED.s)) return;
    const { p, t: t0, recT, relance } = ARMED;
    ARMED = null;
    chrono = { p, t: t0, idx: chronoK0(p), off: 0 }; $('chrono').hidden = false; document.body.classList.add('chrono-on'); chronoBegin();
    if (t0 > 0) { for (let i = 0; i < ARM_REC.length; i++) chrono.rec.push(ARM_REC[i]); chrono.recT = recT; }   // fantôme comblé depuis l'origine du temps
    ARM_REC.length = 0;
    // S05 : départ différé, le message dit d'où le temps est compté (espace insécable : « Or 1:01.0 » n'est pas coupé en fin de ligne)
    const since = t0 < 0.5 ? '' : relance ? 'Compté depuis ta relance après la banderole · ' : 'Compté depuis la banderole · ';
    toast('Départ · ' + p.name, since + (since ? 'Or\u00a0' : 'Or ') + fmtTime(medalTimes(p)[2]) + (RIDER.runs[p.name] ? ' · record ' + fmtTime(RIDER.runs[p.name].best) : ''), 'go');
    sfx.chime && sfx.chime(0);
    return;
  }
  const p = chrono.p, S = p.samples;
  if (P.state === 'lift' || P.state === 'sled' || P.state === 'walk') { chronoAbort(P.state === 'lift' ? 'Remontée prise' : P.state === 'sled' ? 'Motoneige' : 'Skis déchaussés'); return; }
  chrono.t += dt;
  chronoTrack(dt);
  let bi = chrono.idx, bd = 1e9;
  for (let i = Math.max(0, chrono.idx - 3); i < Math.min(S.length, chrono.idx + 24); i++) { const d = Math.hypot(S[i].x - P.pos.x, S[i].z - P.pos.z); if (d < bd) { bd = d; bi = i; } }
  if (bd < p.w / 2 + 30) { chrono.idx = Math.max(chrono.idx, bi); chrono.off = 0; } else chrono.off += dt;
  if (chrono.off > 6) { chronoAbort('Sortie de piste'); return; }
  if (chrono.idx >= S.length - 4) chronoFinish();
}

export function chronoAbort(why) { if (!chrono) return; toast('Chrono annulé', chrono.p.name + ' · ' + why, 'off'); ghostMesh && (ghostMesh.visible = false); document.body.classList.remove('chrono-on'); chrono = null; $('chrono').hidden = true; }

export function chronoFinish() {
  const extra = chronoEnd(), { p } = chrono, t = chrono.t + extra, mt = medalTimes(p); chrono = null; document.body.classList.remove('chrono-on'); $('chrono').hidden = true;
  const medal = t <= mt[2] ? 2 : t <= mt[1] ? 1 : t <= mt[0] ? 0 : -1, run = RIDER.runs[p.name] || { best: Infinity, medal: -1 };
  let xp = 0;
  if (!RIDER.stats.pistes.includes(p.name)) { RIDER.stats.pistes.push(p.name); xp += 60; }
  for (let k = run.medal + 1; k <= medal; k++) xp += [80, 160, 300][k];
  const best = t < run.best; RIDER.runs[p.name] = { best: Math.min(run.best, t), medal: Math.max(run.medal, medal) };
  RIDER.stats.golds = Object.values(RIDER.runs).filter(r => r.medal >= 2).length;
  toast((medal >= 0 ? 'Médaille ' + TIERS[medal].n.toLowerCase() : 'Arrivée') + ' · ' + fmtTime(t), p.name + (best ? ' · nouveau record' : ' · record ' + fmtTime(run.best)) + (xp ? ' · +' + xp + ' XP' : ''), medal >= 0 ? 'tier' + medal : 'go');
  sfx.chime && sfx.chime(medal >= 2 ? 2 : 1);
  if (xp) addXP(xp);
  saveRider(); missionChrono(p, t);
}

   // Bastien's run: the test bot, every gate, gold time
// S02 : un fantôme n'est rejoué que si son premier temps de passage (le 0 de g.it) est sur la ligne de départ actuelle
// de la piste ; un ancien fantôme de Java (0 à l'indice 3) reste stocké, mais n'est plus rejoué
export function ghostStart(g) { return Array.isArray(g.it) ? g.it.findIndex(v => v !== null && v !== undefined) : -1; }

export function ghostFor(p) {
  const ok = g => g && g.n === p.samples.length && Array.isArray(g.f) && g.f.length >= 8 && Array.isArray(g.it) && ghostStart(g) === chronoK0(p);
  return ok(GHOSTS[p.name]) ? GHOSTS[p.name] : ok(BUILTIN_GHOSTS[p.name]) ? BUILTIN_GHOSTS[p.name] : null;
}

export function makeGhostMesh() {
  const P_ = [], B = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); P_.push({ g, c: '#ffffff' }); };
  const cap = (r, h, x, y, z, rx) => { const g = new THREE.CapsuleGeometry(r, h, 4, 8); g.rotateX(rx); g.translate(x, y, z); P_.push({ g, c: '#ffffff' }); };
  cap(0.17, 0.42, 0, 1.05, 0.12, 0.75);                                   // torso, tucked
  const hd = new THREE.SphereGeometry(0.13, 10, 8); hd.translate(0, 1.36, 0.42); P_.push({ g: hd, c: '#ffffff' });
  for (const s of [-1, 1]) { cap(0.075, 0.38, s * 0.13, 0.6, 0.12, -0.55); cap(0.065, 0.36, s * 0.13, 0.28, 0.05, 0.45); B(0.09, 0.03, 1.7, s * 0.13, 0.03, 0.12); cap(0.05, 0.32, s * 0.24, 0.95, 0.45, 1.2); }
  const m = new THREE.Mesh(mergeParts(P_), new THREE.MeshBasicMaterial({ color: '#2fb4ff', transparent: true, opacity: 0.62, depthWrite: false }));
  m.renderOrder = 5; m.castShadow = false; m.visible = false; m.frustumCulled = false; scene.add(m); return m;
}

export function chronoBegin() {
  const p = chrono.p;
  Object.assign(chrono, { rec: [], it: [], recT: 0, ghost: ghostFor(p), gate: 0, miss: 0, lastS: null, q: 1 });
  $('chS').textContent = ''; splitT = 0;
  chrono.it[chronoK0(p)] = 0;
  if (chrono.ghost) { ghostMesh = ghostMesh || makeGhostMesh(); ghostMesh.visible = true; toast('Fantôme · ' + (chrono.ghost.who || 'votre meilleure descente'), fmtTime(chrono.ghost.t) + (p === SLALOM.p ? ' · ' + SLALOM.gates.length + ' portes, +' + SLALOM.penalty + ' s par porte manquée' : ''), 'say'); }
  else if (p === SLALOM.p) toast('Slalom', SLALOM.gates.length + ' portes, +' + SLALOM.penalty + ' s par porte manquée', 'say');
  $('chD').textContent = ''; $('chD').className = ''; $('chG').textContent = chrono.p === SLALOM.p ? 'Portes 0/' + SLALOM.gates.length : '';
}

export function chronoTrack(dt) {
  const c = chrono;
  c.recT += dt;
  if (c.recT >= GHOST_DT) { c.recT -= GHOST_DT; c.rec.push(Math.round(P.pos.x * 10) / 10, Math.round(P.pos.y * 10) / 10, Math.round(P.pos.z * 10) / 10, Math.round(P.yaw * 100) / 100); }
  for (let i = c.it.length; i <= c.idx; i++) c.it[i] = Math.round(c.t * 10) / 10;   // first time at each sample of the run
  const g = c.ghost;
  if (g && ghostMesh) {
    const f = g.f, n = f.length / 4, u = Math.min(n - 1.001, c.t / GHOST_DT), k = Math.floor(u), a = u - k, i0 = k * 4, i1 = Math.min(n - 1, k + 1) * 4;
    if (c.t / GHOST_DT > n + 20) ghostMesh.visible = false;               // the ghost has finished: it waits at the line
    ghostMesh.position.set(lerp(f[i0], f[i1], a), lerp(f[i0 + 1], f[i1 + 1], a), lerp(f[i0 + 2], f[i1 + 2], a));
    ghostMesh.rotation.y = f[i0 + 3] + wrapPi(f[i1 + 3] - f[i0 + 3]) * a;
    const gt = g.it[c.idx];
    if (gt !== undefined && gt !== null) { const d = c.t + c.miss * SLALOM.penalty - gt; $('chD').textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(1) + ' s'; $('chD').className = d < 0 ? 'ahead' : 'behind'; }
  }
  if (c.p === SLALOM.p) slalomStep();
  // splits: a brief flash at each quarter of the run (vs the ghost when there is one), the running delta stays small
  const nS = c.p.samples.length, k0 = chronoK0(c.p), f = (c.idx - k0) / Math.max(1, nS - 4 - k0);
  if (c.q <= 3 && f >= c.q / 4) {
    const gt = g && g.it[c.idx], el = $('chS');
    if (gt !== undefined && gt !== null && g) { const d = c.t + c.miss * SLALOM.penalty - gt; el.textContent = 'Inter ' + c.q + ' · ' + (d < 0 ? '−' : '+') + Math.abs(d).toFixed(1) + ' s'; el.className = d < 0 ? 'ahead' : 'behind'; }
    else { el.textContent = 'Inter ' + c.q + ' · ' + fmtTime(c.t); el.className = ''; }
    splitT = 3; c.q++;
  }
}

// at the finish: slalom penalties, and the ghost kept when there was none or it is beaten (final time, penalties included)
export function chronoEnd() {
  const c = chrono;
  if (ghostMesh) ghostMesh.visible = false;
  if (c.p === SLALOM.p) {
    for (let g = c.gate; g < SLALOM.gates.length; g++) c.miss++;       // gates left at the bottom
    const ex = c.miss * SLALOM.penalty;
    if (c.miss === 0) { RIDER.stats.slalomClean = (RIDER.stats.slalomClean || 0) + 1; __set_riderDirty(true); }
    toast('Slalom · ' + (c.miss ? c.miss + ' porte' + (c.miss > 1 ? 's' : '') + ' manquée' + (c.miss > 1 ? 's' : '') + ' · +' + ex + ' s' : 'toutes les portes !'), c.p.name, c.miss ? 'off' : 'tier2');
  }
  const ex = c.p === SLALOM.p ? c.miss * SLALOM.penalty : 0, t = c.t + ex;
  const own = GHOSTS[c.p.name], valid = own && own.n === c.p.samples.length && ghostStart(own) === chronoK0(c.p);
  if (!valid || t < own.t) {
    GHOSTS[c.p.name] = { n: c.p.samples.length, t: Math.round(t * 10) / 10, f: c.rec, it: c.it };
    try { STORE.setItem(G_KEY, JSON.stringify(GHOSTS)); } catch (e) { /* storage blocked or full: the ghost lasts this visit */ }
  }
  return ex;
}

export function buildSlalom() {
  const p = PLAGNE && PISTES.find(q => q.name === 'Stade de slalom Jean-Luc Crétier'); if (!p) return;
  const S = p.samples, gates = [];
  for (let i = 14, k = 0; i < S.length - 14; i += 6, k++) {
    const a = S[i - 1], b = S[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, px = tz, pz = -tx;
    const off = (k % 2 ? 1 : -1) * 4.5, cx = S[i].x + px * off, cz = S[i].z + pz * off, hw = 2.6;
    if ([-1, 1].some(sg => liftDist(cx + px * hw * sg, cz + pz * hw * sg) < 4)) continue;            // clear of the chairlift towers
    gates.push({ x: cx, z: cz, tx, tz, px, pz, hw, red: k % 2 === 0, i });
  }
  SLALOM.p = p; SLALOM.gates = gates;
  // poles (two per gate) and the panel between them, instanced
  const pole = new THREE.CylinderGeometry(0.022, 0.026, 1.85, 6); pole.translate(0, 0.92, 0);
  const pan = new THREE.PlaneGeometry(0.9, 0.62); pan.translate(0, 1.35, 0);
  const pm = new THREE.InstancedMesh(pole, lambertVC(), gates.length * 2), fm = new THREE.InstancedMesh(pan, pbr({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.6 }), gates.length * 2);
  const o = new THREE.Object3D(), c = new THREE.Color();
  gates.forEach((g, j) => {
    for (const sg of [-1, 1]) {
      const x = g.x + g.px * g.hw * sg, z = g.z + g.pz * g.hw * sg, k = j * 2 + (sg > 0 ? 1 : 0);
      o.position.set(x, H(x, z) - 0.05, z); o.rotation.set(0, Math.atan2(g.px, g.pz), 0); o.updateMatrix(); pm.setMatrixAt(k, o.matrix);
      o.position.set(x - g.px * 0.47 * sg, H(x, z) - 0.05, z - g.pz * 0.47 * sg); o.updateMatrix(); fm.setMatrixAt(k, o.matrix);
      c.set(g.red ? '#d8262e' : '#1f5fd6'); pm.setColorAt(k, c); fm.setColorAt(k, c);
    }
  });
  for (const m of [pm, fm]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = true; m.layers.set(SMALL_LAYER); scene.add(m); }
  SLALOM.mesh = [pm, fm];
}

export function slalomStep() {
  const c = chrono, G = SLALOM.gates; if (c.gate >= G.length) return;
  const g = G[c.gate], dx = P.pos.x - g.x, dz = P.pos.z - g.z, s = dx * g.tx + dz * g.tz, w = dx * g.px + dz * g.pz;
  if (c.lastS !== null && c.lastS < 0 && s >= 0) {                     // crossed the gate line this step
    if (Math.abs(w) <= g.hw) { c.gate++; sfx.tick && sfx.tick(); } else { c.gate++; c.miss++; }
    c.lastS = null;
  } else if (s > 8) { c.gate++; c.miss++; c.lastS = null; }            // went past it without crossing its line
  else c.lastS = s;
  $('chG').textContent = 'Portes ' + c.gate + '/' + G.length + (c.miss ? ' · ' + c.miss + ' manquée' + (c.miss > 1 ? 's' : '') + ' (+' + c.miss * SLALOM.penalty + ' s)' : '');
}

export function updateChronoHud() {
  if (!chrono) return;
  const mt = medalTimes(chrono.p), next = mt.slice().reverse().findIndex(x => chrono.t <= x), k = next < 0 ? -1 : 2 - next;
  $('chT').textContent = fmtTime(chrono.t);
  $('chP').textContent = chrono.p.name;
  $('chM').textContent = k >= 0 ? TIERS[k].n + ' ' + fmtTime(mt[k]) : 'Hors temps';
  $('chM').style.color = k >= 0 ? TIERS[k].c : 'var(--ink-faint)';
}

// S02 : poteaux posés par buildChronoGates (piste, banderole, indice, positions au sol), pour les tests
export const CHRONO_GATES = [], GATE_MAT = { post: null as any };   // GATE_MAT : matière des poteaux (S10, lot 3)

// gates: two posts and a banner across the piste (visual only, no collision)
export function buildChronoGates() {
  const post = new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8); post.translate(0, 1.8, 0);
  const pm = GATE_MAT.post = pbr({ color: '#2a2f38', roughness: 0.5 });
  for (const p of chronoPistes()) for (const [i, label] of [[chronoK0(p), 'DÉPART'], [p.samples.length - 4, 'ARRIVÉE']]) {   // S02 : départ à S[k0]
    const S = p.samples, a = S[i], b = S[Math.min(S.length - 1, i + 1)], hu = label === 'DÉPART' ? CHRONO_U[p.name] : undefined, hd = hu ?? Math.atan2(b.x - a.x, b.z - a.z), lx = Math.cos(hd), lz = -Math.sin(hd);   // S02 : banderole dans l'axe imposé de la ligne
    const bw = Math.min(14, p.w - 4), g = new THREE.Group();
    for (const s of [-1, 1]) { const m = new THREE.Mesh(post, pm); m.position.set(a.x + lx * s * bw / 2, H(a.x + lx * s * bw / 2, a.z + lz * s * bw / 2) - 0.2, a.z + lz * s * bw / 2); g.add(m); }
    CHRONO_GATES.push({ piste: p.name, label, i, posts: g.children.map(m => [m.position.x, m.position.z]) });
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = label === 'DÉPART' ? '#1f7a3a' : '#b8262b'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 8); x.fillRect(0, 120, 1024, 8);
    for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#111' : '#fff'; x.fillRect(k * 64, 8, 64, 10); x.fillRect(k * 64 + 32, 110, 32, 10); }
    x.fillStyle = '#fff'; x.font = '800 62px "Bahnschrift SemiCondensed", "Roboto Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(label + ' · ' + p.name.toUpperCase() + ' · CHRONO', 512, 66, 980);
    const yb = Math.max(H(a.x + lx * bw / 2, a.z + lz * bw / 2), H(a.x - lx * bw / 2, a.z - lz * bw / 2)) + 3.0, bm = new THREE.MeshStandardMaterial({ map: colorCanvasTex(c), roughness: 0.8 });
    for (const face of [0, Math.PI]) { const ban = new THREE.Mesh(new THREE.PlaneGeometry(bw, 1.1), bm); ban.position.set(a.x, yb, a.z); ban.rotation.y = hd + Math.PI + face; g.add(ban); }   // readable from both sides
    g.traverse(o => { o.layers.set(SMALL_LAYER); o.castShadow = false; o.receiveShadow = true; }); g.userData.merge = true; scene.add(g);   // T5 : fusionnées au démarrage (batch.ts)
  }
}

export function __init_6379() {

/* ---- timed descents: start gate near the top of each piste, finish gate near the bottom ---- */
chrono = null;
/* ---- ghosts: your best descent of every timed run is replayed, translucent, during the next attempt, with the
   live gap at the same point of the run. Kept in their own storage key; a ghost recorded on another version of a run
   (its sample count differs) is ignored. The slalom has a built-in ghost (the instructor's run, recorded by the bot). */
G_KEY = 'valdessapins.ghosts';
GHOST_DT = 0.1;
GHOSTS = (() => { try { const g = JSON.parse(STORE.getItem(G_KEY) || '{}'); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; } catch (e) { return {}; } })();
BUILTIN_GHOSTS = { 'Stade de slalom Jean-Luc Crétier': {"n":255,"t":78.9,"who":"Bastien, moniteur","f":[-1260.3,588,170,1.79,-1260,588,169.9,1.75,-1259.6,587.9,169.8,1.73,-1259.2,587.9,169.8,1.73,-1258.8,587.9,169.7,1.74,-1258.4,587.9,169.6,1.74,-1258,587.9,169.6,1.74,-1257.6,587.9,169.5,1.74,-1257.3,587.9,169.4,1.74,-1256.9,587.9,169.4,1.74,-1256.5,587.8,169.3,1.74,-1256.1,587.8,169.3,1.74,-1255.7,587.8,169.2,1.74,-1255.4,587.8,169.1,1.74,-1255,587.7,169.1,1.74,-1254.6,587.7,169,1.74,-1254.2,587.7,168.9,1.74,-1253.8,587.7,168.9,1.74,-1253.4,587.6,168.8,1.74,-1253,587.6,168.7,1.74,-1252.6,587.6,168.6,1.74,-1252.2,587.5,168.6,1.74,-1251.8,587.5,168.5,1.74,-1251.4,587.5,168.4,1.74,-1251,587.4,168.3,1.74,-1250.5,587.4,168.3,1.74,-1250.1,587.3,168.2,1.74,-1249.7,587.3,168.1,1.74,-1249.2,587.2,168,1.74,-1248.8,587.1,167.9,1.74,-1248.3,587,167.9,1.74,-1247.8,586.9,167.8,1.74,-1247.3,586.8,167.7,1.74,-1246.8,586.7,167.6,1.74,-1246.3,586.6,167.5,1.74,-1245.8,586.5,167.4,1.74,-1245.2,586.4,167.3,1.74,-1244.7,586.3,167.2,1.74,-1244.1,586.1,167.1,1.74,-1243.5,586,167,1.74,-1242.9,585.7,166.9,1.74,-1242.3,585.5,166.8,1.74,-1241.7,585.2,166.7,1.74,-1241,584.9,166.6,1.74,-1240.3,584.6,166.5,1.74,-1239.6,584.4,166.4,1.75,-1238.8,584,166.2,1.75,-1238,583.7,166.1,1.75,-1237.2,583.4,166,1.75,-1236.4,583.1,165.8,1.75,-1235.5,582.7,165.7,1.75,-1234.6,582.4,165.5,1.75,-1233.7,582,165.4,1.75,-1232.7,581.6,165.2,1.76,-1231.8,581.2,165.1,1.76,-1230.8,580.8,164.9,1.76,-1229.8,580.4,164.7,1.76,-1228.7,579.9,164.6,1.76,-1227.7,579.5,164.4,1.77,-1226.6,579,164.2,1.77,-1225.5,578.5,164,1.77,-1224.3,578,163.8,1.77,-1223.2,577.4,163.6,1.78,-1222,576.8,163.3,1.78,-1220.8,576.2,163.1,1.78,-1219.6,575.6,162.9,1.79,-1218.3,575,162.6,1.79,-1217,574.3,162.4,1.8,-1215.7,573.6,162.1,1.8,-1214.4,572.9,161.8,1.81,-1213.2,572.2,161.5,1.82,-1211.9,571.5,161.2,1.82,-1210.6,570.8,160.9,1.83,-1209.3,570,160.6,1.84,-1208.1,569.3,160.3,1.86,-1206.8,568.6,159.9,1.87,-1205.6,567.8,159.5,1.9,-1204.3,567.1,159.1,1.98,-1203.2,566.3,158.5,2.12,-1202.1,565.6,157.7,2.25,-1201.2,564.9,156.8,2.24,-1200.1,564.2,156,2.17,-1199.1,563.5,155.2,2.13,-1198,562.8,154.4,2.15,-1196.9,562.1,153.6,2.16,-1195.9,561.4,152.8,2.16,-1194.8,560.7,152,2.16,-1193.8,560,151.2,2.16,-1192.7,559.3,150.4,2.16,-1191.6,558.6,149.6,2.16,-1190.6,558,148.8,2.16,-1189.5,557.3,148,2.16,-1188.4,556.6,147.2,2.14,-1187.3,556,146.4,2.13,-1186.2,555.4,145.6,2.1,-1185,554.7,144.9,2.08,-1183.8,554.1,144.2,2,-1182.6,553.5,143.7,1.86,-1181.3,552.8,143.4,1.69,-1179.9,552.2,143.4,1.51,-1178.6,551.6,143.6,1.39,-1177.2,551,143.9,1.42,-1175.9,550.4,144.1,1.5,-1174.5,549.8,144.3,1.53,-1173.1,549.2,144.4,1.51,-1171.8,548.6,144.6,1.5,-1170.4,548.1,144.7,1.5,-1169,547.5,144.9,1.5,-1167.6,546.9,145.1,1.49,-1166.3,546.3,145.2,1.49,-1164.9,545.7,145.4,1.49,-1163.5,545.2,145.5,1.49,-1162.1,544.6,145.7,1.52,-1160.7,544.1,145.8,1.53,-1159.3,543.5,145.9,1.56,-1157.9,543,145.9,1.65,-1156.6,542.4,145.7,1.8,-1155.2,541.8,145.3,1.97,-1154,541.3,144.7,2.15,-1152.9,540.8,143.8,2.28,-1151.9,540.3,142.8,2.26,-1150.8,539.7,142,2.18,-1149.6,539.2,141.1,2.15,-1148.5,538.7,140.3,2.18,-1147.4,538.2,139.5,2.19,-1146.2,537.7,138.6,2.19,-1145.1,537.2,137.8,2.2,-1144,536.7,136.9,2.2,-1142.8,536.2,136.1,2.2,-1141.7,535.7,135.2,2.2,-1140.6,535.2,134.4,2.2,-1139.4,534.7,133.5,2.18,-1138.3,534.3,132.7,2.17,-1137.1,533.8,131.9,2.11,-1135.9,533.3,131.2,1.98,-1134.5,532.8,130.8,1.82,-1133.1,532.3,130.5,1.65,-1131.7,531.8,130.5,1.47,-1130.3,531.4,130.8,1.34,-1128.9,531,131.2,1.35,-1127.5,530.5,131.5,1.43,-1126.1,530,131.7,1.47,-1124.7,529.6,132,1.44,-1123.3,529.2,132.2,1.43,-1121.9,528.8,132.4,1.42,-1120.4,528.4,132.7,1.42,-1119,528,133,1.41,-1117.6,527.6,133.2,1.41,-1116.2,527.1,133.5,1.43,-1114.8,526.6,133.7,1.45,-1113.4,526.1,133.9,1.48,-1112,525.6,134,1.55,-1110.6,525,134,1.68,-1109.2,524.5,133.8,1.84,-1107.9,523.9,133.4,2.02,-1106.7,523.4,132.7,2.19,-1105.6,522.9,131.8,2.23,-1104.5,522.4,130.9,2.16,-1103.3,521.9,130.1,2.1,-1102.2,521.3,129.4,2.12,-1101,520.8,128.6,2.13,-1099.8,520.3,127.8,2.14,-1098.7,519.7,127,2.14,-1097.5,519.2,126.2,2.15,-1096.4,518.6,125.4,2.15,-1095.3,518.1,124.6,2.15,-1094.1,517.5,123.8,2.14,-1093,517,123,2.11,-1091.8,516.4,122.3,2.09,-1090.6,515.9,121.5,2.05,-1089.4,515.3,120.9,1.93,-1088,514.7,120.5,1.77,-1086.7,514.2,120.3,1.6,-1085.3,513.6,120.4,1.42,-1083.9,513,120.7,1.26,-1082.6,512.5,121.2,1.25,-1081.3,512,121.7,1.33,-1080,511.4,122.1,1.38,-1078.6,510.8,122.4,1.36,-1077.3,510.3,122.8,1.34,-1076,509.7,123.2,1.33,-1074.6,509.1,123.6,1.33,-1073.3,508.6,124,1.33,-1072,508,124.3,1.34,-1070.7,507.3,124.7,1.35,-1069.3,506.7,125.1,1.37,-1068,506.2,125.4,1.4,-1066.6,505.6,125.7,1.42,-1065.2,505.1,125.9,1.5,-1063.9,504.5,125.9,1.64,-1062.5,503.9,125.8,1.81,-1061.2,503.3,125.3,1.99,-1060,502.7,124.6,2.13,-1058.9,502.1,123.8,2.12,-1057.7,501.5,123.1,2.04,-1056.5,500.9,122.4,1.99,-1055.3,500.2,121.8,2.02,-1054.2,499.6,121.1,2.04,-1053,499,120.4,2.05,-1051.8,498.4,119.7,2.05,-1050.6,497.7,119,2.04,-1049.5,497.1,118.3,2.03,-1048.3,496.5,117.7,2.02,-1047.1,495.9,117,2,-1045.9,495.2,116.4,1.98,-1044.6,494.6,115.8,1.96,-1043.4,494,115.2,1.92,-1042.1,493.3,114.8,1.84,-1040.8,492.6,114.4,1.69,-1039.5,492,114.4,1.52,-1038.2,491.3,114.6,1.34,-1036.9,490.7,115,1.26,-1035.6,490.1,115.4,1.31,-1034.2,489.5,115.8,1.37,-1032.9,488.9,116.2,1.39,-1031.6,488.3,116.5,1.37,-1030.3,487.7,116.8,1.36,-1028.9,487.1,117.2,1.35,-1027.6,486.5,117.5,1.35,-1026.2,486,117.9,1.35,-1024.9,485.4,118.3,1.35,-1023.5,484.9,118.6,1.36,-1022.2,484.3,119,1.38,-1020.8,483.8,119.3,1.4,-1019.5,483.2,119.6,1.42,-1018.1,482.7,119.8,1.46,-1016.7,482.1,120,1.57,-1015.3,481.6,119.9,1.73,-1014,481,119.6,1.9,-1012.7,480.5,119,2.08,-1011.5,480,118.2,2.22,-1010.4,479.6,117.3,2.22,-1009.2,479.1,116.5,2.13,-1008,478.6,115.7,2.09,-1006.8,478.2,114.9,2.12,-1005.7,477.7,114.1,2.13,-1004.5,477.3,113.4,2.14,-1003.3,476.8,112.6,2.15,-1002.1,476.4,111.7,2.15,-1000.9,475.9,110.9,2.15,-999.7,475.5,110.1,2.14,-998.5,475.1,109.3,2.13,-997.3,474.6,108.6,2.11,-996.1,474.2,107.8,2.08,-994.8,473.8,107.2,1.98,-993.5,473.4,106.7,1.84,-992,473,106.4,1.68,-990.6,472.7,106.3,1.51,-989.1,472.4,106.5,1.38,-987.7,472.1,106.8,1.39,-986.3,471.8,107.1,1.46,-984.8,471.4,107.2,1.5,-983.3,471.1,107.4,1.48,-981.9,470.8,107.5,1.47,-980.5,470.4,107.7,1.46,-979,470,107.9,1.46,-977.6,469.6,108.1,1.46,-976.1,469.3,108.2,1.46,-974.7,468.9,108.4,1.46,-973.3,468.4,108.6,1.46,-971.9,468,108.8,1.46,-970.4,467.6,109,1.49,-969,467.2,109.1,1.59,-967.6,466.7,109,1.74,-966.2,466.2,108.7,1.92,-964.9,465.7,108.1,2.1,-963.8,465.2,107.3,2.28,-962.7,464.8,106.3,2.39,-961.8,464.3,105.2,2.36,-960.8,463.8,104.2,2.29,-959.7,463.3,103.2,2.26,-958.7,462.9,102.3,2.28,-957.7,462.4,101.3,2.3,-956.6,461.9,100.3,2.3,-955.6,461.4,99.4,2.3,-954.6,460.9,98.4,2.31,-953.6,460.4,97.4,2.31,-952.5,459.9,96.4,2.29,-951.5,459.4,95.5,2.27,-950.4,458.9,94.5,2.23,-949.3,458.4,93.7,2.13,-948.1,457.8,93,1.98,-946.8,457.3,92.5,1.81,-945.4,456.7,92.3,1.63,-944,456.2,92.4,1.48,-942.6,455.7,92.5,1.49,-941.2,455.2,92.6,1.57,-939.8,454.6,92.7,1.61,-938.4,454.1,92.7,1.58,-937,453.6,92.7,1.57,-935.6,453.1,92.8,1.56,-934.2,452.6,92.9,1.56,-932.8,452.1,92.9,1.56,-931.4,451.5,93,1.56,-930,451,93,1.57,-928.6,450.5,93.1,1.58,-927.2,450,93.1,1.6,-925.8,449.5,93.1,1.63,-924.4,449,93,1.72,-923,448.5,92.8,1.86,-921.7,447.9,92.3,2.02,-920.4,447.4,91.6,2.2,-919.4,446.9,90.6,2.38,-918.5,446.5,89.5,2.43,-917.5,446.1,88.4,2.37,-916.5,445.7,87.4,2.3,-915.4,445.3,86.4,2.31,-914.4,444.9,85.4,2.33,-913.4,444.5,84.4,2.34,-912.4,444.1,83.4,2.35,-911.4,443.7,82.4,2.35,-910.3,443.3,81.3,2.35,-909.3,442.9,80.3,2.35,-908.3,442.5,79.3,2.34,-907.3,442.1,78.2,2.32,-906.2,441.7,77.2,2.31,-905.1,441.3,76.3,2.22,-904,440.9,75.5,2.09,-902.7,440.5,74.9,1.93,-901.3,440.1,74.5,1.75,-899.8,439.8,74.3,1.58,-898.4,439.5,74.4,1.5,-896.9,439.1,74.5,1.56,-895.4,438.8,74.5,1.62,-894,438.5,74.4,1.63,-892.5,438.2,74.4,1.6,-891,437.9,74.4,1.59,-889.6,437.6,74.4,1.58,-888.1,437.2,74.4,1.58,-886.6,436.9,74.4,1.58,-885.2,436.6,74.4,1.58,-883.7,436.3,74.4,1.58,-882.3,436,74.4,1.59,-880.8,435.7,74.3,1.63,-879.3,435.3,74.2,1.73,-877.9,435,73.9,1.87,-876.5,434.7,73.4,2.04,-875.3,434.3,72.6,2.21,-874.2,434,71.6,2.38,-873.3,433.7,70.5,2.46,-872.3,433.5,69.4,2.41,-871.3,433.2,68.3,2.35,-870.3,432.9,67.3,2.34,-869.2,432.6,66.2,2.36,-868.2,432.3,65.2,2.36,-867.2,432,64.1,2.37,-866.1,431.7,63.1,2.37,-865.1,431.4,62,2.37,-864.1,431.1,61,2.37,-863.1,430.8,59.9,2.37,-862.1,430.6,58.9,2.37,-861,430.3,57.8,2.34,-859.9,430,56.8,2.24,-858.7,429.7,56,2.1,-857.4,429.5,55.4,1.93,-856,429.2,54.9,1.76,-854.5,429,54.8,1.59,-853,428.8,54.9,1.47,-851.6,428.6,55,1.5,-850.1,428.3,55.1,1.57,-848.6,428.1,55.1,1.6,-847.1,427.9,55,1.57,-845.6,427.7,55.1,1.56,-844.1,427.5,55.1,1.55,-842.7,427.3,55.1,1.55,-841.2,427.1,55.1,1.55,-839.7,426.9,55.2,1.55,-838.2,426.6,55.2,1.55,-836.7,426.4,55.2,1.56,-835.2,426.2,55.2,1.66,-833.8,426,55,1.79,-832.4,425.7,54.5,1.95,-831.1,425.5,53.9,2.12,-829.9,425.3,53,2.29,-828.8,425,52,2.44,-827.9,424.8,50.8,2.45,-826.9,424.6,49.7,2.38,-825.9,424.4,48.6,2.33,-824.8,424.1,47.6,2.35,-823.8,423.9,46.6,2.36,-822.7,423.6,45.5,2.37,-821.7,423.3,44.4,2.38,-820.7,423.1,43.4,2.38,-819.7,422.8,42.3,2.38,-818.7,422.5,41.2,2.38,-817.7,422.1,40.2,2.38,-816.7,421.8,39.1,2.32,-815.6,421.4,38.2,2.2,-814.3,421.1,37.4,2.05,-813,420.7,36.9,1.87,-811.6,420.3,36.5,1.7,-810.2,419.9,36.5,1.52,-808.7,419.5,36.7,1.43,-807.3,419.1,36.9,1.49,-805.8,418.7,37,1.56,-804.4,418.3,37,1.58,-803,417.9,37.1,1.55,-801.5,417.4,37.2,1.54,-800.1,417,37.2,1.54,-798.7,416.5,37.3,1.53,-797.3,416.1,37.4,1.53,-795.8,415.6,37.5,1.53,-794.4,415.1,37.6,1.56,-793,414.6,37.7,1.58,-791.6,414.1,37.7,1.64,-790.2,413.6,37.6,1.77,-788.8,413.1,37.2,1.93,-787.6,412.6,36.7,2.11,-786.4,412,35.8,2.29,-785.4,411.5,34.8,2.4,-784.5,411.1,33.8,2.36,-783.5,410.6,32.8,2.29,-782.4,410.1,31.8,2.27,-781.4,409.6,30.9,2.29,-780.3,409.1,29.9,2.3,-779.3,408.6,28.9,2.31,-778.3,408.1,28,2.31,-777.2,407.7,27,2.31,-776.2,407.2,26,2.31,-775.2,406.7,25,2.31,-774.2,406.3,24,2.3,-773.1,405.9,23,2.28,-772,405.4,22.1,2.22,-770.9,405,21.3,2.1,-769.6,404.5,20.6,1.94,-768.2,404,20.2,1.76,-766.8,403.6,20,1.58,-765.4,403.1,20.1,1.44,-764,402.7,20.4,1.44,-762.5,402.3,20.5,1.52,-761.1,401.9,20.6,1.56,-759.7,401.4,20.7,1.54,-758.2,401,20.7,1.53,-756.8,400.6,20.8,1.52,-755.4,400.2,20.9,1.52,-753.9,399.8,21,1.51,-752.5,399.4,21.1,1.51,-751,399,21.2,1.51,-749.6,398.6,21.4,1.51,-748.1,398.3,21.5,1.53,-746.7,397.9,21.5,1.59,-745.3,397.5,21.4,1.72,-743.8,397.1,21.1,1.88,-742.5,396.6,20.6,2.05,-741.3,396.2,19.8,2.23,-740.2,395.8,18.9,2.37,-739.2,395.4,17.8,2.36,-738.2,395,16.8,2.28,-737.1,394.7,15.9,2.25,-736,394.3,14.9,2.27,-734.9,393.9,14,2.28,-733.8,393.5,13,2.28,-732.7,393.2,12.1,2.29,-731.6,392.8,11.1,2.29,-730.5,392.5,10.1,2.29,-729.5,392.1,9.1,2.29,-728.4,391.7,8.2,2.29,-727.3,391.4,7.2,2.29,-726.2,391,6.2,2.23,-725,390.6,5.4,2.11,-723.8,390.2,4.7,1.95,-722.4,389.8,4.3,1.78,-721,389.4,4.1,1.6,-719.5,389,4.2,1.43,-718.1,388.6,4.4,1.39,-716.6,388.3,4.7,1.46,-715.2,387.9,4.8,1.52,-713.8,387.5,4.9,1.51,-712.3,387.1,5,1.49,-710.9,386.7,5.2,1.48,-709.5,386.3,5.3,1.47,-708,385.9,5.5,1.47,-706.6,385.5,5.7,1.47,-705.2,385.1,5.8,1.47,-703.7,384.7,6,1.49,-702.3,384.2,6.1,1.51,-700.8,383.8,6.2,1.59,-699.4,383.4,6.1,1.72,-698,382.9,5.8,1.88,-696.7,382.5,5.2,2.06,-695.5,382.1,4.5,2.24,-694.4,381.7,3.5,2.37,-693.4,381.3,2.4,2.35,-692.4,381,1.4,2.27,-691.3,380.6,0.5,2.24,-690.2,380.2,-0.5,2.26,-689.1,379.8,-1.4,2.28,-688,379.4,-2.4,2.29,-687,379,-3.4,2.29,-685.9,378.6,-4.3,2.29,-684.8,378.2,-5.3,2.29,-683.8,377.8,-6.3,2.28,-682.7,377.3,-7.3,2.27,-681.6,376.9,-8.2,2.24,-680.5,376.5,-9.1,2.15,-679.3,376,-9.8,2.01,-677.9,375.5,-10.3,1.85,-676.6,375.1,-10.6,1.67,-675.1,374.6,-10.6,1.49,-673.7,374.2,-10.4,1.4,-672.3,373.7,-10.2,1.45,-670.9,373.3,-10,1.52,-669.5,372.8,-9.9,1.53,-668,372.4,-9.8,1.5,-666.6,371.9,-9.7,1.49,-665.2,371.4,-9.5,1.48,-663.8,371,-9.4,1.48,-662.4,370.5,-9.2,1.48,-661,370,-9,1.49,-659.6,369.5,-8.9,1.51,-658.2,369,-8.8,1.52,-656.8,368.5,-8.7,1.55,-655.3,368,-8.7,1.64,-653.9,367.5,-8.8,1.78,-652.6,367,-9.2,1.94,-651.3,366.5,-9.8,2.12,-650.2,366,-10.7,2.29,-649.1,365.6,-11.7,2.35,-648.1,365.1,-12.7,2.28,-647.1,364.6,-13.6,2.23,-646,364.1,-14.5,2.22,-644.9,363.6,-15.4,2.24,-643.8,363.2,-16.4,2.24,-642.7,362.7,-17.3,2.25,-641.6,362.2,-18.2,2.25,-640.6,361.8,-19.1,2.25,-639.5,361.4,-20.1,2.25,-638.4,360.9,-21,2.25,-637.3,360.5,-21.9,2.25,-636.2,360,-22.8,2.22,-635,359.6,-23.7,2.15,-633.8,359.1,-24.4,2.02,-632.5,358.7,-25,1.86,-631.1,358.2,-25.3,1.69,-629.7,357.7,-25.4,1.51,-628.3,357.3,-25.2,1.4,-626.9,356.9,-24.9,1.44,-625.4,356.5,-24.7,1.51,-624,356,-24.6,1.53,-622.6,355.6,-24.5,1.5,-621.2,355.2,-24.4,1.48,-619.7,354.7,-24.2,1.47,-618.3,354.3,-24.1,1.47,-616.9,353.9,-23.9,1.47,-615.4,353.4,-23.7,1.48,-614,353,-23.6,1.49,-612.6,352.6,-23.5,1.51,-611.2,352.1,-23.3,1.53,-609.7,351.6,-23.3,1.6,-608.3,351.2,-23.4,1.73,-606.9,350.7,-23.7,1.89,-605.6,350.2,-24.3,2.06,-604.4,349.8,-25.1,2.24,-603.4,349.3,-26,2.35,-602.4,348.9,-27.1,2.31,-601.3,348.4,-28,2.24,-600.2,348,-28.9,2.22,-599.2,347.5,-29.8,2.24,-598.1,347,-30.8,2.26,-597,346.5,-31.7,2.26,-595.9,346,-32.6,2.26,-594.9,345.5,-33.6,2.27,-593.8,345.1,-34.5,2.27,-592.8,344.6,-35.4,2.25,-591.7,344.1,-36.4,2.23,-590.6,343.6,-37.3,2.21,-589.5,343,-38.1,2.14,-588.3,342.5,-38.9,2.02,-587,341.9,-39.4,1.85,-585.7,341.4,-39.7,1.67,-584.3,340.8,-39.7,1.49,-582.9,340.3,-39.5,1.4,-581.5,339.9,-39.2,1.44,-580.1,339.3,-39.1,1.52,-578.7,338.8,-38.9,1.53,-577.3,338.3,-38.8,1.51,-575.9,337.8,-38.7,1.49,-574.5,337.3,-38.5,1.49,-573.1,336.8,-38.3,1.49,-571.7,336.3,-38.2,1.48,-570.2,335.8,-38,1.5,-568.8,335.3,-37.9,1.51,-567.4,334.8,-37.7,1.53,-566,334.3,-37.6,1.55,-564.6,333.8,-37.6,1.59,-563.2,333.3,-37.6,1.7,-561.8,332.8,-37.9,1.85,-560.5,332.3,-38.3,2.02,-559.3,331.8,-39.1,2.21,-558.2,331.3,-40,2.34,-557.2,330.9,-41,2.32,-556.1,330.4,-41.9,2.24,-555,329.9,-42.8,2.21,-553.9,329.4,-43.7,2.24,-552.8,329,-44.6,2.26,-551.7,328.5,-45.5,2.27,-550.6,328,-46.5,2.27,-549.6,327.6,-47.4,2.27,-548.5,327.1,-48.4,2.26,-547.4,326.6,-49.3,2.25,-546.3,326.2,-50.2,2.24,-545.2,325.7,-51.1,2.22,-544.1,325.2,-52,2.18,-542.9,324.8,-52.8,2.08,-541.6,324.2,-53.4,1.92,-540.3,323.7,-53.8,1.75,-538.9,323.2,-53.9,1.57,-537.5,322.8,-53.8,1.42,-536.1,322.3,-53.5,1.41,-534.7,321.8,-53.3,1.49,-533.3,321.3,-53.1,1.53,-531.9,320.8,-53,1.51,-530.5,320.3,-52.9,1.5,-529.1,319.8,-52.7,1.49,-527.7,319.3,-52.6,1.49,-526.2,318.8,-52.4,1.49,-524.8,318.3,-52.2,1.49,-523.4,317.8,-52.1,1.49,-522,317.3,-51.9,1.51,-520.6,316.9,-51.8,1.52,-519.2,316.4,-51.7,1.56,-517.8,315.8,-51.7,1.65,-516.4,315.3,-51.8,1.79,-515.1,314.8,-52.2,1.96,-513.8,314.2,-52.8,2.14,-512.7,313.7,-53.7,2.3,-511.7,313.2,-54.7,2.33,-510.7,312.7,-55.6,2.26,-509.6,312.2,-56.5,2.21,-508.5,311.7,-57.4,2.21,-507.4,311.1,-58.3,2.23,-506.3,310.6,-59.2,2.23,-505.2,310.1,-60.1,2.23,-504.1,309.6,-61,2.24,-503,309.1,-61.9,2.24,-502,308.6,-62.8,2.24,-500.9,308,-63.7,2.24,-499.8,307.5,-64.6,2.24,-498.7,307,-65.5,2.21,-497.6,306.5,-66.3,2.15,-496.4,305.9,-67.1,2.02,-495.1,305.4,-67.6,1.86,-493.7,304.8,-67.9,1.68,-492.3,304.3,-67.9,1.5,-491,303.8,-67.7,1.39,-489.6,303.3,-67.4,1.42,-488.2,302.8,-67.1,1.5,-486.8,302.3,-67,1.51,-485.4,301.8,-66.8,1.5,-484,301.3,-66.7,1.49,-482.6,300.8,-66.5,1.49,-481.2,300.2,-66.3,1.49,-479.8,299.7,-66.2,1.49,-478.4,299.2,-66,1.49,-477,298.7,-65.8,1.49,-475.6,298.1,-65.7,1.49,-474.2,297.6,-65.5,1.53,-472.8,297,-65.4,1.57,-471.4,296.5,-65.4,1.68,-470.1,295.9,-65.6,1.83,-468.8,295.3,-66,2.01,-467.6,294.7,-66.7,2.19,-466.5,294.1,-67.5,2.28,-465.5,293.5,-68.5,2.23,-464.4,293,-69.3,2.15,-463.2,292.4,-70.1,2.15,-462.1,291.8,-70.9,2.18,-461,291.2,-71.7,2.19,-459.9,290.6,-72.6,2.19,-458.8,290,-73.4,2.2,-457.7,289.4,-74.3,2.2,-456.6,288.9,-75.1,2.18,-455.5,288.3,-75.9,2.17,-454.4,287.7,-76.7,2.16,-453.3,287.1,-77.5,2.14,-452.1,286.5,-78.3,2.11,-451,285.9,-79,2.05,-449.7,285.3,-79.6,1.91,-448.4,284.7,-80,1.75,-447,284.1,-80.1,1.57,-445.6,283.6,-80,1.39,-444.3,283.1,-79.6,1.28,-443,282.6,-79.1,1.31,-441.6,282.1,-78.7,1.39,-440.2,281.5,-78.4,1.43,-438.9,281,-78.1,1.4,-437.5,280.4,-77.8,1.39,-436.2,279.9,-77.5,1.38,-434.8,279.4,-77.2,1.38,-433.4,278.8,-76.8,1.38,-432.1,278.3,-76.5,1.39,-430.7,277.7,-76.2,1.41,-429.3,277.2,-75.9,1.42,-428,276.7,-75.7,1.45,-426.6,276.1,-75.4,1.49,-425.2,275.5,-75.3,1.6,-423.8,275,-75.4,1.75,-422.5,274.4,-75.8,1.93,-421.2,273.8,-76.3,2.11,-420.1,273.3,-77.1,2.17,-418.9,272.8,-77.9,2.11,-417.7,272.2,-78.7,2.05,-416.5,271.7,-79.3,2.04,-415.3,271.2,-80,2.07,-414.1,270.6,-80.7,2.08,-412.8,270.1,-81.4,2.08,-411.6,269.6,-82.1,2.08,-410.4,269.1,-82.9,2.08,-409.2,268.6,-83.6,2.09,-408,268.1,-84.3,2.09,-406.8,267.5,-85,2.07,-405.6,267,-85.7,2.05,-404.3,266.5,-86.4,2.03,-403,266,-87,1.94,-401.7,265.5,-87.5,1.8,-400.3,265,-87.7,1.63,-398.9,264.5,-87.7,1.46,-397.5,264.1,-87.4,1.28,-396.2,263.6,-86.9,1.2,-394.8,263.2,-86.3,1.26,-393.5,262.8,-85.9,1.33,-392.1,262.3,-85.5,1.34,-390.7,261.9,-85.1,1.31,-389.3,261.5,-84.7,1.3,-388,261,-84.3,1.3,-386.6,260.6,-83.9,1.3,-385.2,260.2,-83.4,1.29,-383.8,259.8,-83,1.29,-382.5,259.3,-82.6,1.29,-381.1,258.9,-82.2,1.32,-379.7,258.5,-81.8,1.34,-378.3,258.1,-81.5,1.42,-376.9,257.7,-81.3,1.56,-375.4,257.2,-81.4,1.72,-374,256.8,-81.7,1.9,-372.7,256.4,-82.3,2.07,-371.5,256,-83,2.13,-370.2,255.7,-83.8,2.07,-368.9,255.3,-84.5,2.01,-367.6,254.9,-85.1,2.01,-366.3,254.5,-85.8,2.03,-365,254.2,-86.4,2.04,-363.8,253.8,-87.1,2.05,-362.5,253.5,-87.8,2.05,-361.2,253.1,-88.5,2.05,-359.9,252.8,-89.2,2.06,-358.6,252.5,-89.9,2.05,-357.3,252.2,-90.5,2.04,-356,251.9,-91.2,2.01,-354.6,251.6,-91.8,1.92,-353.2,251.3,-92.2,1.78,-351.8,251,-92.4,1.61,-350.3,250.7,-92.3,1.45,-348.9,250.5,-92.1,1.37,-347.4,250.2,-91.8,1.42,-345.9,250,-91.6,1.48,-344.5,249.7,-91.5,1.51,-343,249.5,-91.4,1.53,-341.5,249.3,-91.4,1.52,-340,249.1,-91.3,1.51,-338.5,248.9,-91.2,1.5,-337.1,248.7,-91.1,1.5,-335.6,248.5,-91,1.51,-334.1,248.3,-90.9,1.51,-332.6,248.2,-90.8,1.56,-331.1,248,-90.8,1.58,-329.7,247.8,-90.8,1.59,-328.2,247.6,-90.9,1.6,-326.7,247.5,-90.9,1.6,-325.2,247.3,-90.9,1.6,-323.7,247.2,-91,1.6,-322.3,247.1,-91,1.6,-320.8,247,-91.1,1.6,-319.3,246.9,-91.1,1.6,-317.9,246.8,-91.1,1.6,-316.4,246.7,-91.2,1.6,-315,246.6,-91.2,1.6,-313.5,246.5,-91.3,1.6,-312.1,246.4,-91.3,1.6,-310.7,246.2,-91.4,1.6,-309.3,246.1,-91.4,1.6,-307.8,246,-91.4,1.6,-306.4,245.8,-91.5,1.6,-305,245.8,-91.5,1.6,-303.6,245.7,-91.6,1.6,-302.2,245.6,-91.6,1.6,-300.8,245.6,-91.7,1.6,-299.4,245.5,-91.7,1.61],"it":[null,null,null,0,3.4,4.1,4.7,5.2,5.6,6,6.3,6.7,7,7.3,7.6,7.9,8.2,8.5,8.9,9.2,9.5,9.8,10.1,10.4,10.7,11,11.3,11.6,11.9,12.2,12.6,12.9,13.2,13.5,13.8,14.1,14.4,14.7,15,15.3,15.6,15.9,16.2,16.5,16.8,17.1,17.4,17.7,18.1,18.4,18.7,19,19.3,19.6,19.9,20.2,20.6,20.9,21.2,21.5,21.8,22.1,22.4,22.7,23,23.3,23.6,23.9,24.2,24.5,24.8,25.1,25.4,25.7,26,26.3,26.6,26.9,27.2,27.5,27.8,28.1,28.4,28.7,29,29.3,29.7,30,30.3,30.6,30.9,31.2,31.5,31.8,32,32.3,32.6,32.9,33.2,33.5,33.8,34.1,34.4,34.7,35,35.3,35.5,35.8,36.1,36.4,36.7,37,37.3,37.6,37.9,38.2,38.5,38.8,39,39.3,39.7,40,40.3,40.6,40.9,41.2,41.5,41.8,42.1,42.4,42.7,43,43.3,43.6,43.9,44.2,44.5,44.8,45.1,45.4,45.7,46,46.2,46.5,46.8,47.1,47.5,47.8,48,48.3,48.6,48.9,49.2,49.5,49.8,50.1,50.4,50.7,51.1,51.4,51.6,52,52.3,52.6,52.9,53.2,53.4,53.8,54.1,54.4,54.7,55,55.2,55.6,55.9,56.2,56.5,56.8,57.1,57.4,57.7,58,58.3,58.6,58.9,59.2,59.5,59.8,60.1,60.4,60.7,61,61.3,61.6,61.9,62.2,62.5,62.8,63.2,63.5,63.8,64.1,64.4,64.7,65,65.3,65.6,65.9,66.2,66.5,66.8,67.1,67.5,67.8,68.1,68.4,68.7,69,69.3,69.6,69.9,70.2,70.5,70.9,71.2,71.5,71.8,72.1,72.4,72.7,73,73.3,73.5,73.8,74.1,74.4,74.7,75,75.3,75.6,75.9,76.1,76.4,76.7,76.9,77.2,77.5,77.8,78,78.3,78.6]} };
ghostMesh = null;
splitT = 0;
/* ---- the slalom of the Stade Jean-Luc Crétier (a real slalom stadium of the sector): red and blue gates every 24 m,
   swinging 4.5 m either side of the line; a gate counts when you cross its line between its two poles, each missed
   gate adds 3 s. The best run (penalties included) becomes the ghost; until then the instructor's run is the ghost. */
SLALOM = { p: null, gates: [], penalty: 3, mesh: null };
}
