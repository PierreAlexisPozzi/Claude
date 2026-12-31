#!/usr/bin/env node
/* S10, lot 1 bis : relevé de la station d'origine (150 plus grandes emprises de la BD TOPO, sans calage ni ajout), dont part
   tools/batiments_laser.py : pour chaque bâtiment, son emprise IGN, sa place et ses commerces ; et ce que sa construction change au
   relief et aux zones sans arbres, que le jeu remet tel quel avant de semer la forêt. Les deux fichiers de S10 sont bloqués.
   Usage : node tools/station-origine.mjs http://localhost:4173/ [dossier]   (défaut : web/.cache/station) */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const url = process.argv[2] || 'http://localhost:4173/', out = path.resolve(process.argv[3] || '.cache/station');
fs.mkdirSync(out, { recursive: true });
for (const touch of [false, true]) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1000, height: 560 }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const p = await c.newPage(); p.setDefaultTimeout(300_000);
  await p.addInitScript(() => { globalThis.__releve = {}; let a = 12345; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await p.route(/batiments_(ajoutes|cales)/, (q) => q.abort());
  await p.goto(url); await p.waitForFunction(() => window.__ski?.ready, null, { polling: 300 });
  const r = await p.evaluate(() => {
    const s = window.__ski, R = (v) => (v == null ? null : +(+v).toFixed(2)), rel = globalThis.__releve;
    return {
      relief: rel.relief, semis: rel.semis,
      bat: s.BUILDINGS.map((b) => ({ src: b.src, type: b.type, x: b.x, z: b.z, rot: b.rot, w: b.w, d: b.d, top: R(b.top), floors: b.floors, sf: b.sf, wf: b.wf, gf: b.gf, pal: b.pal ? b.pal.facade : null, pont: !!b.bridge, aile: !!b.wing, late: !!b.late, shops: (b.shopList || []).map((q) => [q.i, q.k]), terrasse: b.terrace ? { ...b.terrace } : null })),
      arbres: Array.from(s.trees.x, (x, i) => [R(x), R(s.trees.z[i])]),
      axes: s.PISTES.filter((q) => q.samples).map((q) => [q.w || 20, q.samples.map((v) => [R(v.x), R(v.z)])]),
      commercants: Object.fromEntries(s.PEOPLE.filter((d) => d.osmShop !== undefined).map((d) => [d.id, s.BUILDINGS.flatMap((b) => b.shopList || []).find((q) => Math.hypot(q.x + q.nx * 3 - d.x, q.z + q.nz * 3 - d.z) < 0.01)?.i])),
      graines: Object.fromEntries(s.DOORS.filter((d) => d.q).map((d) => [d.q.i, d.seed])),   // pièce de chaque commerce
      logis: (() => { const o = {}, n = {}, key = s.BUILDINGS.map((b) => { const k = n[b.src] = (n[b.src] ?? -1) + 1; return k ? b.src + '#' + k : b.src; }); for (const d of s.DOORS) if (!d.q && d.bld != null) { const q = o[key[d.bld]] ||= {}; (q[d.type] ||= []).push(d.seed); } return o; })(),   // pièces des logements, halls et locaux à skis, par bâtiment
      gens: s.PEOPLE.filter((d) => d.x !== undefined).map((d) => [d.name || d.id, R(d.x), R(d.z)]),
    };
  });
  fs.writeFileSync(path.join(out, touch ? 'origine-telephone.json' : 'origine.json'), JSON.stringify(r));
  console.log(touch ? 'téléphone' : 'ordinateur', Object.entries(r).map(([k, v]) => k + ' ' + (v.length ?? Object.keys(v).length)).join(', '));
  await b.close();
}
