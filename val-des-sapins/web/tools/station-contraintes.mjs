#!/usr/bin/env node
/* S10 : relevé, dans le jeu lancé, de tout ce que les bâtiments ajoutés (tools/bdtopo_ajouts.py) ne doivent pas gêner :
   volumes, portes, vitrines, terrasses, personnages, trajets, lampadaires, remontées, pistes, et relief au pas de 2 m.
   Rien n'est modifié dans le jeu ; le fichier des bâtiments ajoutés est bloqué, pour mesurer la station sans eux.
   sorties : à chaque porte, trajet du skieur qui avance tout droit 4 s, et places de la caméra (seuil, ski, éloignée).
   Usage : node tools/station-contraintes.mjs http://localhost:4173/ [dossier]   (défaut : web/.cache/station) */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const url = process.argv[2] || 'http://localhost:4173/', out = path.resolve(process.argv[3] || '.cache/station');
fs.mkdirSync(out, { recursive: true });
for (const touch of [false, true]) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1000, height: 560 }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const p = await c.newPage(); p.setDefaultTimeout(300_000);
  // même graine que les tests : les personnages sont à la même place
  await p.addInitScript(() => { let a = 12345; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await p.route(/batiments_ajoutes/, (q) => q.abort());
  await p.goto(url); await p.waitForFunction(() => window.__ski?.ready, null, { polling: 300 });
  const r = await p.evaluate(() => {
    const s = window.__ski, o = {}, R = (v) => (v == null ? null : +(+v).toFixed(2)), xz = (q) => q && [R(q.x ?? q[0]), R(q.z ?? q[1])];
    const roof = (b) => (b.type === 'chalet' ? b.top + (b.sf + b.wf) * 2.9 : b.type === 'woodres' ? b.top + 3.4 + b.floors * 2.9 : b.type === 'paquebot' ? b.top + (b.gf || 3.4) + b.floors * 2.9 : b.top + (b.gf || 3.4) + (b.floors - 1) * 2.9);
    o.bat = s.BUILDINGS.map((b) => ({ x: R(b.x), z: R(b.z), rot: b.rot, w: R(b.w), d: R(b.d), toit: R(roof(b)), type: b.type, pont: !!(b.bridge || (b.pal && b.pal.bridge)), sous: b.bridge ? R(b.top) : null, pal: b.pal ? b.pal.facade : null, vitrines: (b.shopList || []).map((q) => [R(q.x), R(q.z), R(q.nx), R(q.nz)]) }));
    o.socles = s.SOCLES.map((q) => ({ x: R(q.x), z: R(q.z), rot: q.rot, w: q.w, d: q.d }));
    o.portes = s.DOORS.map((d) => [R(d.x), R(d.z), R(d.nx), R(d.nz), d.type]);
    o.terrasses = s.DECKS.map((t) => ({ x: R(t.cx), z: R(t.cz), rot: t.rot, w: t.W, d: t.D }));
    o.gens = s.PEOPLE.filter((d) => d.x !== undefined).map(xz).concat(s.npcs.filter((n) => n.y > -900 && /^(npc|terrace)$/.test(n.mode)).map(xz));
    o.trajets = s.WALK.peds.filter((n) => n.route).map((n) => n.route.map(xz));
    o.lampadaires = s.LAMPS.list.map(xz);
    o.obstacles = s.obstacleList.filter((q) => q.r < 4).map((q) => [R(q.x), R(q.z), R(q.r)]);
    o.canons = s.cannons.map(xz);
    o.poteaux = s.CHRONO_GATES.flatMap((g) => g.posts).map(xz);
    o.remontees = s.LIFTS.map((L) => ({ nom: L.name, type: L.type, style: s.stationStyle(L), off: L.off, yaw: L.yaw, B: xz(L.B), T: xz(L.T), board: xz(L.board), exit: xz(L.exit), out: xz(L.out) }));
    o.lignes = (s.FREE_LINES || []).map((l) => l.samples.map(xz));
    o.lieux = s.villageLabels.map((v) => [v.name, R(v.x), R(v.z)]);
    // sorties de bâtiment, avec la caméra (comme tests/camera-sortie.spec.ts)
    s.startGame(); const P = s.P, cam = () => [R(s.camera.position.x), R(s.camera.position.z)], me = () => [R(P.pos.x), R(P.pos.z)];
    const exit = (d) => { s.INSIDE.quiet = true; s.clear(); s.step(1); s.teleport(d.ax, d.az, d.yaw + Math.PI); if (!s.INSIDE.IS) s.enterDoor(d); else { s.INSIDE.open = true; s.INSIDE.door = d; } s.exitInterior(); s.clear(); };
    o.sorties = s.DOORS.map((d) => { exit(d); s.camTick(); const q = { moi: [me()], cam: [cam()] }; for (let f = 1; f <= 240; f++) { s.input.up = true; s.stepSim(s.STEP); s.stepSim(s.STEP); s.camTick(1 / 60); if (f % 5 === 0) { q.moi.push(me()); q.cam.push(cam()); } } s.clear(); return q; });
    document.getElementById('camBtn')?.click();   // caméra éloignée : première image
    s.DOORS.forEach((d, i) => { exit(d); s.camTick(); o.sorties[i].loin = cam(); });
    const N = 1400, rows = [], g = new Int16Array(N * N);
    for (let j = 0; j < N; j++) { let row = ''; for (let i = 0; i < N; i++) { const x = -1400 + i * 2 + 1, z = -1400 + j * 2 + 1; row += s.zoneAt(x, z) >= 0 ? '1' : '0'; g[j * N + i] = Math.round(s.H(x, z) * 10); } rows.push(row); }
    o.pistes = rows;
    const u = new Uint8Array(g.buffer); let bin = ''; for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode(...u.subarray(i, i + 8192));
    o.relief = btoa(bin);   // décimètres, int16, pas de 2 m
    return o;
  });
  fs.writeFileSync(path.join(out, touch ? 'telephone.json' : 'ordinateur.json'), JSON.stringify(r));
  console.log(touch ? 'téléphone' : 'ordinateur', Object.entries(r).map(([k, v]) => k + ' ' + v.length).join(', '));
  await b.close();
}
