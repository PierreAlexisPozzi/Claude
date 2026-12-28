// @ts-nocheck — généré par tools/split-game.mjs depuis game.html (module « boot ») ; typage strict progressif à venir.
/* eslint-disable */

import { PHOTO, initPhoto, togglePhoto } from './photo';
import * as THREE from 'three';
import { plant, pose, updateSkier } from './animation';
import { BUILDINGS, FURN, NEAR, assembleBuilding, buildFurniture, firPrototype, initNearRocks, initNearTrees, rocks, updateFurniture, updateNearBuildings, updateNearRocks, updateNearTrees } from './assembly';
import { buildVillages, villageLabels } from './buildings';
import { __set_camSnap, __set_photoCam, camSnap, photoCam, updateCamera } from './camera';
import { buildCannonMeshes, cannons, genCannons, initPlumes } from './cannons';
import { CHRONO_GATES, GHOSTS, SLALOM, buildChronoGates, buildSlalom, chrono, chronoAbort, chronoArmed, ghostFor, startLine } from './chronos';
import { $, IS_TOUCH, V3, clamp } from './core';
import { fauna, initFauna, updateFauna, FUNI } from './fauna';
import { buildMarkers } from './furniture';
import { fillFacts, refreshTracker, stackHud, updateLevelChip } from './hud';
import { __set_faceHold, buildSkier, faceHold, initPlayerHuman, playerHuman, setHumanDebug, skier } from './humans';
import { dlgActs, openDialog, toggleJournal } from './journal';
import { buildLiftMeshes, buildTowers, layoutLift } from './lifts';
import { __set_clock, applyQuality, clock, frame, startGame } from './loop';
import { buildMapImage, chasers, fillMapLists, toggleMap } from './maps';
import { HALF as MAP_HALF, WORLD as MAP_WORLD } from './terrain';
import { __set_terrainMat, anyH, buildTerrainMesh, buildTextures, initFarGrid, makeTerrainMaterial, terrainMat } from './materials';
import { MISSIONS, missionStep, missionTargets, updateMarkers } from './missions';
import { FREE_LINES, humanPool, initNPCs, npcMesh, npcs, updateNPCs } from './npcs';
import { buildPark } from './park';
import { PEOPLE, person } from './people';
import { LIFTS, PIPE, PISTES, SN, SNOW, SPAWN_LIFT, ZN, ZR, clearGrid, isClear, kickers, mogulWeight, patches, pipeLocal, pisteHeading, rails, rasterSeg, snowAt, tunnelLocal, tunnels, zoneAt, zoneGrid } from './pistes';
import { FORCE, P, STEP, _n, crash, groundY, input, jumpHold, queued, steerIn, stepSim, stick, teleportLiftTop, tryBoard } from './player';
import { DEFIS, LINE, RIDER, STATS0, chronoPistes, medalTimes, riderEvent, riderLevel, saveRider, trackT } from './progression';
import { camera, hemi, post, renderer, scene, sunFar } from './render';
import { ALT0, H, buildMogulMeshes, buildPipeMesh, carvePortals, drainPistes, flattenPad, genMoguls, genPistes, genSnowGrid, genTerrain, gradeLinks, groomAreas, groomW, normalAt, obstacles, shapePipe, shapeSummit, trees } from './terrain';
import { touchFrame } from './touch';
import { TRAIL_MAT, trailsMe, trailsOthers, updateTrails } from './trails';
import { buildBackdrop, buildTunnels, farHeight } from './tunnels';
import { COVER, coverAt, placeRocks, placeTrees } from './vegetation';
import { SKI } from './pistes';
import { addXP, lockOf } from './progression';
import { PATROL, SLOW, VIG, caught, inSlowZone, inStation, infraction, loadNav, slowDist, slowFronts, slowHatch, slowReset } from './patrol';
import { ANIM, measureFeet, animReset } from './animation';
import { WALK, blockedAt, routeVillage } from './walkers';
import { RAG, loadRagdoll } from './ragdoll';
import { PHONE, phoneOpen } from './phone';
import { NIGHT, liftsOpen } from './night';
import { LAMPS, buildLamps, genLamps, hideLamps, toggleHeadlamp } from './lamps';
import { HOURS, cycleHour, initHours, setPlayHour } from './hours';
import { exitsText, planExits } from './exits';
import { DOORS, DOORS_STATS, buildDoors, doorName, nearDoor, planDoors } from './doors';
import { INSIDE, LIGHT, checkRoom, enterDoor, shopPerson, exitInterior, interiorFrame, nearAct, relight, toggleLift, viewPoint, warmInteriors } from './interiors';
import { SILL, sillPick } from './sill-camera';
import { liftDrop } from './lifts';
import { stationStyle } from './fauna';
import { CHAIN, offerFor, retryMission, acceptFromPhone, finishMission, failMission } from './missions';
import { QUEUE, queueSlot } from './npcs';
import { chairSwing, liftClock } from './lifts';
import { DECKS, SOCLES } from './buildings';
import { ECO_RUN, ITEMS, closeShop, eco, equip, exportSave, hasPass, importSave, openShop, parseSave, purchase, restoreBackup, xpFactor } from './economy';
import { closeDialog } from './journal';
import { buildSled, sled } from './vehicles';
import { BLEND, PLAGNE, loadBlenderAssets, loadWorldData } from './world-data';
import { BATCH, batchScene, POOLS } from './batch-scene';
import { FRONTS, LE_FRANCE, REJECTED, SLID, TERRACES, TERRACE_FOLK } from './buildings';
import { setSunTime } from './daylight';
import { updateLabels } from './furniture';
import { SKY } from './sky';
import { ADDED, addedBlocks, addedHit, buildAdded, inAdded, openAdded, updateNearAdded } from './station-ajouts';
import { ROADS, loadRoads, onRoad, openRoads, roadAt, updateNearRoads } from './routes';
import { CARS, carHit, openCars, tickCars, updateNearCars } from './voitures';
import { MODELS as CAR_MODELS, carGeometry } from './voitures-modeles';
import { CARRY, WALKING, toggleWalk } from './walk';

export let steps;


/* S02 : point de départ du jeu = point d'arrivée du télésiège de départ (L.out, T15c) : hors de la gare, face à la
   pente, la caméra de poursuite dégagée sur ordinateur comme sur téléphone. Repli sans L.out calculé (téléski, pas de
   place trouvée, données de La Plagne absentes) : L.exit, comme avant. */
export function spawnPose(L) {
  return L.outPass && L.out ? { x: L.out[0], z: L.out[1], yaw: L.outYaw } : { x: L.exit[0], z: L.exit[1], yaw: L.exitYaw };
}

export function boot(i) {
  if (i >= steps.length) {
    const L = SPAWN_LIFT(), sp = spawnPose(L); P.pos.set(sp.x, 0, sp.z); P.pos.y = H(P.pos.x, P.pos.z); P.yaw = sp.yaw;
    $('loadmsg').textContent = IS_TOUCH ? 'Touchez « Chausser les skis » pour commencer.' : 'Entrée ou clic pour commencer.';
    initHours();   // T15b : heure enregistrée (10 h sans choix)
    $('go').disabled = false;
    window.__ski.ready = true;
    return;
  }
  $('loadmsg').textContent = steps[i][0];
  setTimeout(() => { steps[i][1](); boot(i + 1); }, 16);
}

export function __init_7403() {

/* ---------------- Boot ---------------- */
steps = [
  ['Sculpture du relief…', () => { genTerrain(); }],
  ['Damage des pistes…', () => { shapeSummit(); genPistes(); groomAreas(); carvePortals(); LIFTS.forEach(L => { if (L.extra) return; /* T15d : le Funiplagne ne retouche pas le relief (pistes et robot inchangés) */ const b0 = new V3(L.b[0], 0, L.b[1]), t0 = new V3(L.t[0], 0, L.t[1]), d = t0.clone().sub(b0).normalize(); flattenPad(b0.x - d.x * 3, b0.z - d.z * 3, 9, 20); flattenPad(t0.x + d.x * 4, t0.z + d.z * 4, 9, 20); }); /* pipe first: drainage then smooths its run-out into the exit */ shapePipe(); drainPistes(); gradeLinks(); genMoguls(); }],
  ['Installation des remontées…', () => {
    LIFTS.forEach(L => { layoutLift(L); if (L.extra) return; /* T15d : couloir du Funiplagne dégagé après coup (vegetation.ts), sans toucher aux grilles ni aux tirages */ rasterSeg(ZR, ZN - 1, L.B.x, L.B.z, L.T.x, L.T.z, L.off + 7, (ix, iz) => { clearGrid[iz * ZN + ix] = 1; }); rasterSeg(ZR, ZN - 1, L.B.x, L.B.z, L.B.x, L.B.z, 26, (ix, iz) => { clearGrid[iz * ZN + ix] = 1; }); rasterSeg(ZR, ZN - 1, L.T.x, L.T.z, L.T.x, L.T.z, 26, (ix, iz) => { clearGrid[iz * ZN + ix] = 1; }); });
    if (!PLAGNE) rasterSeg(ZR, ZN - 1, -232, 128, -232, 128, 22, (ix, iz) => { clearGrid[iz * ZN + ix] = 1; });
    buildPark(); buildSlalom();
    LIFTS.forEach(L => {
      // exit heading: follow the nearest piste downhill from the exit point
      let best = null, bd = 80;
      PISTES.forEach(p => { if (p.hidden) return; p.samples.forEach((s, i) => { const d = Math.hypot(s.x - L.exit[0], s.z - L.exit[1]); if (d < bd && i < p.samples.length - 3) { bd = d; best = [p, i]; } }); });
      if (best) { const [p, i] = best, a = p.samples[i], b = p.samples[Math.min(p.samples.length - 1, i + 3)]; L.exitYaw = Math.atan2(b.x - a.x, b.z - a.z); }
      else { normalAt(L.exit[0], L.exit[1], _n); L.exitYaw = Math.atan2(_n.x, _n.z); }
    });
    genCannons(); genSnowGrid();
  }],
  ['Textures de neige…', () => { buildTextures(); initFarGrid(); __set_terrainMat(makeTerrainMaterial()); buildSkier(); initPlayerHuman(); }],
  ['Construction des villages…', () => { buildVillages(); buildCannonMeshes(); initPlumes(); }],
  ['Plantation des sapins…', () => { placeTrees(); placeRocks(); }],
  ['Calcul de l\'ensoleillement…', () => { buildTerrainMesh(); buildMogulMeshes(); buildPipeMesh(); buildChronoGates(); buildTunnels(); buildBackdrop(); }],
  ['Balisage…', () => { LIFTS.forEach(buildLiftMeshes); buildTowers(); buildMarkers(); loadRoads(); buildMapImage(); fillMapLists(); initNPCs(); buildSled(); initNearTrees(); initNearRocks(); buildFurniture(); initFauna(); fillFacts(); buildAdded(); batchScene(); eco(); planExits(); genLamps(); buildLamps(); planDoors(); buildDoors(); openAdded(); openRoads(); openCars(); }],   // S10, lot 2 : routes et parkings ; lot 3 : voitures garées, en dernier   // S10 : bâtiments ajoutés, après tout le reste   // T16 : portes des bâtiments où l'on entre   // T15c : sorties des télésièges   // T15b : lampadaires (après tout le reste)   // T9 : porte-monnaie (gains passés versés une fois), matériel équipé
];
window.__ski = {
  P, H, input, queued, camera, get skier() { return skier; }, LIFTS, PISTES, kickers, rails, trees, zoneAt, normalAt, stepSim, STEP, ALT0, startGame, sled, stick, steerIn, touchFrame, get jumpHold() { return jumpHold; },
  step(n) { for (let i = 0; i < n; i++) stepSim(STEP); },
  teleport(x, z, yaw) { P.tunnel = null; P.pos.set(x, H(x, z), z); P.vel.set(0, 0, 0); P.yaw = yaw ?? 0; P.state = 'ski'; P.air = null; P.lift = null; P.rail = null; __set_camSnap(true); },
  teleportTunnel(i, s, yaw) { const T = tunnels[i], k = clamp(T.i0 + Math.round(s / 4), 0, T.S.length - 1), q = T.S[k]; P.tunnel = T; P.pos.set(q.x, T.hs[k], q.z); P.vel.set(0, 0, 0); P.yaw = yaw ?? pisteHeading(T.piste, k); P.state = 'ski'; P.air = null; P.lift = null; P.rail = null; __set_camSnap(true); },
  tunnels, patches, SNOW, SN, FORCE, snowAt, mogulWeight, groundY, villageLabels, cannons, npcs, sled,
  advance(dt) { __set_clock(clock + (dt)); updateNPCs(dt, clock); },
  skierTick(dt) { __set_clock(clock + (dt)); updateSkier(dt, clock); },
  get npcMesh() { return npcMesh; },
  NEAR, BUILDINGS, obstacleList: obstacles, THREE, firPrototype, assembleBuilding, get playerHuman() { return playerHuman; }, set faceHold(v) { __set_faceHold(v); }, humanPool, renderInfo() { renderer.render(scene, camera); const r = renderer.info.render; return { tris: r.triangles, calls: r.calls, geos: renderer.info.memory.geometries }; },
  camNow() { updateCamera(0, true); }, camSettle() { __set_camSnap(false); },   /* T11 : fin du « téléport » comme après une image de jeu */
  camTick(dt = 1 / 60) { updateCamera(dt, camSnap); __set_camSnap(false); },   /* S08 : caméra d'une image de jeu, sans rendu */
  nearNow() { NEAR.acc = 1; for (let i = 0; i < 40; i++) { updateNearTrees(camera.position, 99); updateNearRocks(camera.position); updateNearBuildings(camera.position, 1e4); updateNearAdded(camera.position, 1e4); } updateNearRoads(camera.position); updateNearCars(camera.position, true); updateFurniture(camera.position); updateLabels(camera.position); updateFauna(0.016, clock, camera.position); },
  WALKING, CARRY, toggleWalk,   // S11 : marche, skis sur l'épaule
  FUNI,   // S10 : plan de la gare du Funiplagne
  fauna, FURN, rocks, isClear, coverAt, cover: COVER, POOLS,
  eco, ECO_RUN, ITEMS, purchase, equip, hasPass, xpFactor, exportSave, importSave, parseSave, restoreBackup, shop(id) { openShop(person(id)); }, closeUi() { closeShop(); closeDialog(); }, SKI_NOW() { return SKI; }, lockOf, addXP, VIG, PATROL, infraction, loadNav, caught, ANIM, measureFeet, animReset, crash, WALK, QUEUE, queueSlot, blockedAt, routeVillage, chairSwing, crowdTick(dt) { liftClock(dt); __set_clock(clock + dt); updateNPCs(dt, clock); }, get clock() { return clock; }, get DECKS() { return DECKS; }, get SOCLES() { return SOCLES; }, /* S10 */ ADDED, addedHit, addedBlocks, inAdded, /* S10, lot 2 */ ROADS, roadAt, onRoad, /* S10, lot 3 */ CARS, carHit, CAR_MODELS, carGeometry, tickCars, updateNearCars,   /* T12 */ RAG, loadRagdoll,   /* T13 */ PHONE, phoneOpen, CHAIN, offerFor, retryMission, acceptFromPhone, finishMission, failMission,   /* T14 */ NIGHT, liftsOpen, hemi, tryBoard,   /* T15a */ LAMPS, hideLamps, exitsText, liftDrop, stationStyle, toggleHeadlamp, HOURS, cycleHour, setPlayHour, programs() { return renderer.info.programs.length; },   /* T15b */ chasers, inStation, /* S01 */ SLOW, inSlowZone, slowDist, slowFronts, slowHatch, slowReset, toggleMap, mapXY(x, z) { const W = $('bigmap').width; return [(x + MAP_HALF) / MAP_WORLD * W, (z + MAP_HALF) / MAP_WORLD * W]; },   /* T16b */ DOORS, DOORS_STATS, doorName, nearDoor, INSIDE, LIGHT, relight, checkRoom, shopPerson, enterDoor, exitInterior, nearAct, toggleLift, viewPoint, warmInteriors, interiorTick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) interiorFrame(dt, false); }, interiorCalls() { const I = INSIDE.IS; if (!I) return 0; renderer.render(I.scene, I.cam); return renderer.info.render.calls; }, /* S06 : appels et triangles de la pièce, mémoire ; sh : image d'entrée, carte d'ombres comprise */ interiorInfo(sh = false) { const I = INSIDE.IS; if (!I) return null; if (sh) I.key.shadow.needsUpdate = true; renderer.render(I.scene, I.cam); const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, shadow: I.key.castShadow }; },   /* S08 */ SILL, sillPick,   /* T16 */ mogulW: mogulWeight,   /* T9 */ batch: BATCH, setHour: setSunTime, SKY, TERRACES, FRONTS, get TERRACE_FOLK() { return TERRACE_FOLK; }, get LE_FRANCE() { return LE_FRANCE; }, photoMode(on) { togglePhoto(on); }, humanDebug(m) { setHumanDebug(m); }, PHOTO, get REJECTED() { return REJECTED; }, get SLID() { return SLID; }, get venues() { return PLAGNE ? PLAGNE.venues || [] : []; }, get shops() { return PLAGNE ? PLAGNE.shops || [] : []; }, farHeight, anyH, groomW, zoneGrid,
  trailTick(dt) { __set_clock(clock + (dt)); updateTrails(dt, clock); }, trailStats() { return { me: trailsMe ? trailsMe.i : 0, others: trailsOthers ? trailsOthers.i : 0 }; },
  tunnelLocal, SLALOM, SPAWN_LIFT, spawnPose, startLine, ghostFor, chronoAbort, chronoArmed, CHRONO_GATES, GHOSTS, LINE, trackT, get pose() { return pose; }, get plant() { return plant; }, get FREE_LINES() { return FREE_LINES; }, get chrono() { return chrono; }, RIDER, MISSIONS, PEOPLE, DEFIS, missionTargets, riderEvent, chronoPistes, medalTimes, missionStep, riderLevel, talk(id) { openDialog(person(id)); }, dlgChoose(i) { dlgActs[i][1](); }, dlgText() { return $('dlgText').textContent; }, journal: toggleJournal, get chrono() { return chrono; }, saveRider, unlockAll() { RIDER.allOpen = true; fillMapLists(); }, resetChallenges() { Object.assign(RIDER, { xp: 0, stats: STATS0(), tiers: {}, runs: {}, missions: {}, active: null, legacyLifts: [] }); saveRider(); fillMapLists(); updateMarkers(); refreshTracker(); updateLevelChip(); }, teleportLiftTop, get obstacles() { return obstacles.length; },
  setVel(x, y, z) { P.vel.set(x, y, z); }, stackHud,
  quality(n) { applyQuality(n); }, post, BLEND, scene, sunFar, trailMat: TRAIL_MAT, PIPE, pipeLocal,
  photo(o) { __set_photoCam(o); $('hud').hidden = !!o; if (o) $('start').hidden = true; },
  clear() { for (const k in input) input[k] = false; },
  ready: false
};
requestAnimationFrame(frame);
Promise.all([loadBlenderAssets(), loadWorldData()]).finally(() => setTimeout(() => boot(0), 30));
}
