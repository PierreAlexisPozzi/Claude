/* S09 : commerces et halls (critères 3 à 6 et 8 de la fiche), lot 1 : location de skis, boulangerie, hall, office de
   tourisme ; lot 2 : fromagerie, boucherie, épicerie, souvenirs, local à skis. Pour un lot suivant : ajouter ses lieux à LIEUX.
   La boucherie n'a aucune porte dans le monde actuel : elle est éprouvée derrière des portes fictives (graines des studios).
   - Toutes les portes : pièce praticable, mêmes dimensions, actions et écrans qu'avant S09, et les pièces de S06 (chalet,
     deux-pièces, studio, bar) inchangées : référence tests/baselines/commerces.json, relevée avant S09.
   - Variantes : deux portes d'un même lieu diffèrent par le côté, les couleurs et le garnissage.
   - Coût sur ordinateur (Moyenne) et sur tactile (Basse) : appels, triangles, construction, programmes compilés.
   - Mémoire : 6 entrées et sorties, rien ne croît après la 2e. */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors } from './helpers';

/** nom → [type de porte, commerce (null : tous)] */
const LIEUX: Record<string, [string, number | null]> = { 'location de skis': ['skishop', null], boulangerie: ['food', 7], hall: ['hall', null], 'office de tourisme': ['office', 11],
  fromagerie: ['food', 5], boucherie: ['food', 4], 'épicerie': ['food', 1], souvenirs: ['boutique', 6], 'local à skis': ['skiroom', null] };
const REF = JSON.parse(fs.readFileSync(path.resolve('tests/baselines/commerces.json'), 'utf8')) as { s06: Record<string, string>; rooms: Record<string, [string, number | null, number, number, string, number]> };

/** portes d'un lieu dans la page ; à défaut (lieu absent du monde), portes fictives aux graines des studios : __portes(type, commerce) → { real, l } */
const PORTES = () => { (window as any).__portes = (t: string, k: number | null) => { const s = (window as any).__ski, l = s.DOORS.filter((d: any) => d.type === t && (k === null || d.q.k === k)); return { real: l.length, l: l.length ? l : s.DOORS.filter((d: any) => d.type === 'studio').map((d: any) => ({ ...d, type: t, floor: 0, q: k === null ? null : { k, x: 1e6, z: 1e6 } })) }; }; };

async function open(browser: Browser, touch = false): Promise<Page> {
  const ctx = await browser.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1000, height: 560 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(); await openGame(page, 'web');
  await page.evaluate((q) => { const s = (window as any).__ski; s.quality(q); s.INSIDE.quiet = true; }, touch ? 'low' : 'medium');
  await page.evaluate(PORTES); await start(page); await pump(page, 2); return page;
}

test('S09 · toutes les portes : pièces praticables, inchangées dans leurs dimensions et leurs actions', async ({ browser }) => {
  test.setTimeout(6 * 60_000);
  const page = await open(browser);
  const got = await page.evaluate(() => { const s = (window as any).__ski; return s.DOORS.map((d: any) => { const c = s.checkRoom(d); return { id: d.id, type: d.type, k: d.q ? d.q.k : null, sig: c.sig, W: c.W, D: c.D, acts: c.acts.map((a: any) => a.key).join(','), ok: c.spawnFree && c.acts.every((a: any) => a.ok), reach: c.reach, screens: c.screens }; }); });
  const bad = got.filter((r: any) => !r.ok || r.reach < 0.45);
  console.log('portes', got.length, 'échecs', bad.length, 'sol accessible minimal', Math.min(...got.map((r: any) => r.reach)).toFixed(2));
  expect(bad).toEqual([]);
  expect(Object.fromEntries(got.map((r: any) => [r.id, [r.type, r.k, r.W, r.D, r.acts, r.screens]]))).toEqual(REF.rooms);
  expect(Object.fromEntries(got.filter((r: any) => REF.s06[r.id]).map((r: any) => [r.id, r.sig]))).toEqual(REF.s06);   // critère 8
  // lieux sans porte dans le monde : même contrôle derrière des portes fictives
  const sans = await page.evaluate((L) => { const s = (window as any).__ski; return (Object.entries(L) as any).flatMap(([n, [t, k]]: any) => { const p = (window as any).__portes(t, k); return p.real ? [] : p.l.slice(0, 12).map((d: any) => { const c = s.checkRoom(d); return { n, W: c.W, D: c.D, acts: c.acts.map((a: any) => a.key).join(','), ok: c.spawnFree && c.acts.every((a: any) => a.ok), reach: c.reach }; }); }); }, LIEUX);
  console.log('portes fictives', sans.length, [...new Set(sans.map((r: any) => JSON.stringify([r.n, r.W, r.D, r.acts])))].join(' '));
  expect(sans.filter((r: any) => !r.ok || r.reach < 0.45)).toEqual([]);
  await expectNoErrors(page); await page.context().close();
});

test('S09 · deux portes d’un même lieu se distinguent', async ({ browser }) => {
  test.setTimeout(6 * 60_000);
  const page = await open(browser);
  const v = await page.evaluate((L) => {
    const s = (window as any).__ski, out: any = {};
    for (const [n, [t, k]] of Object.entries(L) as any) {
      out[n] = (window as any).__portes(t, k).l.slice(0, 6).map((d: any) => {
        s.enterDoor(d); const R = s.INSIDE.room, col: any = {}, garn: string[] = [];
        // couleur moyenne des principales matières, côté (abscisse du comptoir ou du coin d'attente), garnissage (sommets de chaque matière)
        for (const m of s.INSIDE.IS.group.children) { const c = m.geometry.attributes.color, key = m.material.uuid; garn.push(m.geometry.attributes.position.count + '×' + (m.isInstancedMesh ? m.count : 1)); if (m.isInstancedMesh || !c || c.count < 200) continue; const a = [0, 0, 0]; for (let i = 0; i < c.count; i++) { a[0] += c.getX(i); a[1] += c.getY(i); a[2] += c.getZ(i); } col[key] = a.map((x) => x / c.count); }
        const r = { side: Math.sign(R.lights.slice().sort((a: any, b: any) => Math.abs(b.x) - Math.abs(a.x))[0].x), n: garn.join(' '), col }; s.exitInterior(); return r;
      });
    }
    return out;
  }, LIEUX);
  const dist = (a: any, b: any) => Math.max(...Object.keys(a.col).filter((k) => b.col[k]).map((k) => Math.hypot(...a.col[k].map((x: number, i: number) => x - b.col[k][i]))));
  for (const [n, l] of Object.entries(v) as [string, any[]][]) {
    const pairs = l.flatMap((a, i) => l.slice(i + 1).map((b) => ({ d: dist(a, b), n: a.n !== b.n, side: a.side !== b.side })));
    console.log(n, 'portes', l.length, 'écart de couleur minimal', Math.min(...pairs.map((p) => p.d)).toFixed(3), 'côtés', l.map((x) => x.side).join(' '), 'garnissages différents', new Set(l.map((x) => x.n)).size);
    expect(l.length, n).toBeGreaterThanOrEqual(2);
    for (const p of pairs) { expect(p.d, n + ' : couleurs').toBeGreaterThan(0.02); expect(p.n, n + ' : garnissage').toBe(true); }
    expect(pairs.some((p) => p.side), n + ' : côté').toBe(true);
  }
  await expectNoErrors(page); await page.context().close();
});

for (const touch of [false, true]) test(`S09 · coût ${touch ? 'tactile' : 'ordinateur'}`, async ({ browser }) => {
  test.setTimeout(12 * 60_000);
  const page = await open(browser, touch), max = touch ? { calls: 90, tris: 250_000 } : { calls: 120, tris: 600_000 };
  const c = await page.evaluate((L) => {
    const s = (window as any).__ski, out: any = {}; s.setPlayHour(21); s.warmInteriors();
    for (const [n, [t, k]] of Object.entries(L) as any) {
      const { real, l } = (window as any).__portes(t, k);
      const o: any = { real, n: 0, calls: 0, entry: 0, tris: 0, build: 0, build1: 0, programs: 0 };   // build : meilleure de deux entrées par porte (la machine de test est partagée) ; build1 : première entrée, affichée
      for (const d of l.slice(0, 4)) {
        s.enterDoor(d); const p0 = s.programs(); if (!o.n) { (window as any).__pump(2, 0.05); o.programs = s.programs() - p0; }   // la vraie image, par la chaîne de rendu
        const e = s.interiorInfo(true), i = s.interiorInfo(); o.n++;
        o.calls = Math.max(o.calls, i.calls); o.entry = Math.max(o.entry, e.calls); o.tris = Math.max(o.tris, i.tris); const b = s.INSIDE.stats.build; s.exitInterior(); s.enterDoor(d); o.build1 = Math.max(o.build1, b); o.build = Math.max(o.build, Math.min(b, s.INSIDE.stats.build)); s.exitInterior();
      }
      out[n] = o;
    }
    return out;
  }, LIEUX);
  console.log('coûts', touch ? 'tactile' : 'ordinateur', JSON.stringify(c));
  for (const [n, o] of Object.entries(c) as [string, any][]) {
    expect(o.entry, n + ' : appels à l’entrée, ombres comprises').toBeLessThanOrEqual(max.calls); expect(o.calls, n).toBeLessThanOrEqual(max.calls); expect(o.tris, n + ' : triangles').toBeLessThanOrEqual(max.tris);
    expect(o.build, n + ' : construction (ms)').toBeLessThanOrEqual(400); expect(o.programs, n + ' : programmes compilés à l’entrée').toBe(0);
  }
  await expectNoErrors(page); await page.context().close();
});

test('S09 · mémoire : 6 entrées et sorties', async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const page = await open(browser);
  const mem = await page.evaluate((L) => {
    const s = (window as any).__ski, out: any = {}; s.warmInteriors();
    for (const [n, [t, k]] of Object.entries(L) as any) { const d = (window as any).__portes(t, k).l[0]; out[n] = []; for (let i = 0; i < 6; i++) { s.enterDoor(d); s.interiorTick(3); const m = s.interiorInfo(true); out[n].push([m.geometries, m.textures]); s.exitInterior(); } }
    return out;
  }, LIEUX);
  console.log('mémoire', JSON.stringify(mem));
  for (const [n, m] of Object.entries(mem) as [string, number[][]][]) for (const q of m.slice(2)) { expect(q[0], n + ' : géométries').toBeLessThanOrEqual(m[1][0]); expect(q[1], n + ' : textures').toBeLessThanOrEqual(m[1][1]); }
  await expectNoErrors(page); await page.context().close();
});

test('S09 · office : le plan des pistes vient des données du jeu', async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const page = await open(browser);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === 'office' && q.q.k === 11), drawn: string[] = [], f = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, t: string, ...a: any) { drawn.push(t); return (f as any).call(this, t, ...a); } as any;
    s.enterDoor(d); CanvasRenderingContext2D.prototype.fillText = f; s.exitInterior();
    const main = s.PISTES.filter((p: any) => !p.hidden && !p.minor && !p.link && p.lvl !== 'track');
    return { drawn, pistes: [...new Set(main.map((p: any) => p.name))] as string[], lifts: s.LIFTS.length };
  });
  const named = r.pistes.filter((n) => r.drawn.includes(n));
  console.log('plan', r.drawn.length, 'textes,', named.length, 'pistes nommées sur', r.pistes.length);
  expect(r.drawn).toContain(`${r.pistes.length} pistes · ${r.lifts} remontées`);
  expect(named.length).toBeGreaterThan(20);
  await expectNoErrors(page); await page.context().close();
});
