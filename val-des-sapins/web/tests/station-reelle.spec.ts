/* S10, lot 1 : la station telle qu'elle est sur le terrain (src/game/station-ajouts.ts).
   Références :
   - tests/baselines/station-ign.json : contours et hauteurs de la BD TOPO de l'IGN (356 bâtiments de 40 m² et plus, en
     service), produits par tools/bdtopo_ajouts.py. La couverture est recalculée ici, point par point, à partir de ce qui
     est réellement construit dans la page ;
   - tests/baselines/station-avant.json : l'existant et les coûts, relevés avant les ajouts (VDS_WRITE_STATION=1 contre
     l'ancienne version pour les refaire). */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors } from './helpers';

const FILE = path.resolve('tests/baselines/station-avant.json'), WRITE = !!process.env.VDS_WRITE_STATION;
const AVANT = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const IGN = JSON.parse(fs.readFileSync(path.resolve('tests/baselines/station-ign.json'), 'utf8')) as [string, number, number[]][];
const DEV = [['ordinateur', false], ['telephone', true]] as const;
const save = (k: string, v: unknown) => { AVANT[k] = v; fs.writeFileSync(FILE, JSON.stringify(AVANT, null, 1) + '\n'); };

async function open(browser: Browser, touch: boolean, manual = true): Promise<Page> {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1000, height: 560 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); await openGame(page, 'web', { manual });
  expect(await page.evaluate(() => document.body.classList.contains('touch'))).toBe(touch);
  return page;
}

for (const [dev, touch] of DEV) {
  test(`critères 1, 2, 3 et 5 : couverture, contours, hauteurs, passages libres (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch);
    const r = await page.evaluate((IGN) => {
      const s = (window as any).__ski, A = s.ADDED.list, C = 20, grid = new Map<string, any[]>();
      // rectangles du jeu, au sol
      const rects = s.BUILDINGS.map((b: any) => ({ x: b.x, z: b.z, w: b.w / 2, d: b.d / 2, c: Math.cos(b.rot), s: Math.sin(b.rot) }));
      const put = (x: number, z: number, R: number, o: any) => { for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(o); } };
      for (const q of rects) put(q.x, q.z, Math.hypot(q.w, q.d), q);
      for (const p of A) put(p.x, p.z, p.R, { p });
      const inside = (P: number[][], x: number, z: number) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < P[j][0] + (z - P[j][1]) / (P[i][1] - P[j][1]) * (P[i][0] - P[j][0])) k = !k; return k; };
      const at = (x: number, z: number) => { let g = false, a = false; for (const o of grid.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) if (o.p) a = a || inside(o.p.pts, x, z); else { const dx = x - o.x, dz = z - o.z; g = g || (Math.abs(dx * o.c - dz * o.s) <= o.w && Math.abs(dx * o.s + dz * o.c) <= o.d); } return { g, a }; };
      // critères 1 et 2 : un point tous les 1 m
      const polys = IGN.map(([, , f]) => { const P: number[][] = []; for (let i = 0; i < f.length; i += 2) P.push([f[i] / 10, f[i + 1] / 10]); return P; });
      let tot = 0, cov = 0, base = 0; const absents: number[] = [], sol: number[] = [];
      polys.forEach((P, k) => {
        const xs = P.map((q) => q[0]), zs = P.map((q) => q[1]); let n = 0, c = 0, lo = 1e9;
        for (let x = Math.ceil(Math.min(...xs)) - 0.5; x < Math.max(...xs); x++) for (let z = Math.ceil(Math.min(...zs)) - 0.5; z < Math.max(...zs); z++) if (inside(P, x, z)) { n++; const q = at(x, z); if (q.g) base++; if (q.g || q.a) c++; }
        P.forEach((q, i) => { const w = P[(i + 1) % P.length], m = Math.max(1, Math.ceil(Math.hypot(w[0] - q[0], w[1] - q[1]) / 1.5)); for (let j = 0; j < m; j++) lo = Math.min(lo, s.H(q[0] + (w[0] - q[0]) * j / m, q[1] + (w[1] - q[1]) * j / m)); });
        tot += n; cov += c; sol.push(lo); if (c < 0.15 * n) absents.push(k);
      });
      const seen = new Set<string>(); let addN = 0, out = 0;
      for (const p of A) for (let x = Math.floor(p.x - p.R) + 0.25; x < p.x + p.R; x += 0.5) for (let z = Math.floor(p.z - p.R) + 0.25; z < p.z + p.R; z += 0.5) {
        if (!inside(p.pts, x, z) || at(x, z).g) continue; const k = x + ',' + z; if (seen.has(k)) continue; seen.add(k); addN++; if (!inside(polys[p.ign], x, z) && !polys.some((P) => inside(P, x, z))) out++;
      }
      // critère 3 : égout du toit au-dessus du sol le plus bas du contour réel, contre la « hauteur » de l'IGN
      const dh = A.map((p: any) => Math.abs(p.e - sol[p.ign] - IGN[p.ign][1])), bySite = new Map<number, number>(); A.forEach((p: any, i: number) => { const w = bySite.get(p.ign); if (w === undefined || p.area > A[w].area) bySite.set(p.ign, i); });
      const site = [...bySite.values()].map((i) => dh[i]);
      // critère 5 : 6 m devant portes et vitrines ; pistes ; embarquements et arrivées
      const bad: string[] = [], front = (n: string, x: number, z: number, nx: number, nz: number, hw: number) => { for (let f = 0.1; f <= 6; f += 0.35) for (const u of [-hw, 0, hw]) if (at(x + nx * f + nz * u, z + nz * f - nx * u).a) { bad.push(n); return; } };
      s.DOORS.forEach((d: any, i: number) => front('porte ' + i, d.x, d.z, d.nx, d.nz, 1)); let shops = 0;
      s.BUILDINGS.forEach((b: any, i: number) => (b.shopList || []).forEach((q: any) => { shops++; front('vitrine ' + i, q.x, q.z, q.nx, q.nz, 1.4); }));
      for (const p of A) { const c = Math.ceil(p.R); let hit = false; for (let x = -c; x <= c && !hit; x++) for (let z = -c; z <= c && !hit; z++) if (inside(p.pts, p.x + x, p.z + z) && s.zoneAt(p.x + x, p.z + z) >= 0) hit = true; if (hit) bad.push(`piste (${Math.round(p.x)}, ${Math.round(p.z)})`); }
      for (const L of s.LIFTS) for (const [n, q] of [['embarquement', [L.board.x, L.board.z]], ['arrivée', L.out || L.exit]] as any) if (s.addedHit(q[0], q[1], 6)) bad.push(n + ' ' + L.name);
      s.npcs.concat(s.PEOPLE.filter((d: any) => d.n).map((d: any) => d.n)).forEach((n: any) => { if (n.y > -900 && s.addedHit(n.x, n.z, 0.3)) bad.push(`personnage ${n.mode} (${Math.round(n.x)}, ${Math.round(n.z)})`); });
      s.WALK.peds.forEach((n: any, i: number) => (n.route || []).forEach((q: any) => { if (s.addedHit(q.x, q.z, 0.6)) bad.push('trajet ' + i); }));
      const p95 = (l: number[]) => l.filter((v) => v <= 3).length / l.length;
      return { corps: A.length, avant: +(100 * base / tot).toFixed(1), couverture: +(100 * cov / tot).toFixed(1), absents: absents.length, ids: absents, hors: +(100 * out / addN).toFixed(2), emprise: Math.round(addN / 4), hauteurCorps: +(100 * p95(dh)).toFixed(1), hauteurBatiments: +(100 * p95(site)).toFixed(1), pire: +Math.max(...dh).toFixed(1), portes: s.DOORS.length, vitrines: shops, bad,
        aveugles: A.filter((p: any) => !p.win.length && p.edges.some((q: any) => 'fb'.includes(q.k) && q.L > 4)).length };
    }, IGN);
    console.log(dev, JSON.stringify(r));
    expect.soft(r.couverture, 'emprise réelle couverte (%)').toBeGreaterThanOrEqual(80);
    expect.soft(r.absents, 'bâtiments absents').toBeLessThanOrEqual(40);
    expect.soft(r.hors, 'emprise ajoutée hors du bâti réel (%)').toBeLessThanOrEqual(5);
    expect.soft(r.hauteurCorps, 'corps à 3 m près (%)').toBeGreaterThanOrEqual(95);
    expect.soft(r.hauteurBatiments, 'bâtiments à 3 m près (%)').toBeGreaterThanOrEqual(95);
    expect.soft(r.bad, 'passages gênés').toEqual([]);
    expect.soft(r.aveugles, 'ajouts sans aucune fenêtre').toBe(0);
    // chaque bâtiment laissé de côté figure avec sa raison dans le relevé
    const md = fs.readFileSync(path.resolve('../review/batiments_ajoutes_S10.md'), 'utf8').split('## Laissés de côté')[touch ? 2 : 1];
    expect.soft((md.match(/^\| -?\d+, /gm) || []).length, 'raisons écrites').toBeGreaterThanOrEqual(r.absents);
    await expectNoErrors(page);
    await page.context().close();
  });

  test(`critère 4 : le reste de la station est identique (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch);
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, n = (v: any) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v ?? null);
      const sum = (rows: any[]) => { let h = 2166136261; for (const c of JSON.stringify(rows.map((q) => q.map(n)))) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return rows.length + ':' + (h >>> 0).toString(16); };
      return {
        batiments: sum(s.BUILDINGS.map((b: any) => [b.type, b.x, b.z, b.rot, b.w, b.d, b.top, b.floors])), portes: sum(s.DOORS.map((d: any) => [d.type, d.x, d.z, d.y, d.nx, d.nz, d.bld])),
        commerces: sum(s.BUILDINGS.flatMap((b: any) => (b.shopList || []).map((q: any) => [q.i, q.face, q.x, q.z]))), terrasses: sum(s.DECKS.map((t: any) => [t.cx, t.cz, t.rot, t.W, t.D])),
        obstacles: sum(s.obstacleList.map((o: any) => [o.x, o.z, o.r])), arbres: sum(Array.from(s.trees.x, (x: number, i: number) => [x, s.trees.z[i]])), rochers: sum(Array.from(s.rocks.x, (x: number, i: number) => [x, s.rocks.z[i]])),
        lampadaires: sum(s.LAMPS.list.map((l: any) => [l.x, l.z])), pistes: sum(s.PISTES.flatMap((p: any) => p.samples.map((q: any) => [q.x, q.z]))), horsPiste: sum(s.FREE_LINES.map((l: any) => [l.samples.length, l.samples[0].x, l.samples[0].z])),
        remontees: sum(s.LIFTS.map((L: any) => [L.name, L.board.x, L.board.z, (L.out || L.exit)[0], (L.out || L.exit)[1]])), chronos: sum(s.CHRONO_GATES.flatMap((g: any) => g.posts.map((q: any) => [q.x ?? q[0], q.z ?? q[1]]))),
        personnages: sum(s.npcs.map((q: any) => [q.mode, q.x, q.z])), gens: sum(s.PEOPLE.filter((d: any) => d.x !== undefined).map((d: any) => [d.x, d.z])), trajets: sum(s.WALK.peds.map((q: any) => (q.route || []).flatMap((k: any) => [k.x, k.z]))),
      };
    });
    console.log(dev, JSON.stringify(r));
    if (WRITE) save('existant-' + dev, r); else expect(r).toEqual(AVANT['existant-' + dev]);
    await page.context().close();
  });

  test(`critère 6 : appels de dessin sur les vues suivies, poids du fichier (${dev}, Moyenne)`, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    // vues de T5 (tests/views.json), plus le point de mesure de perf.spec.ts et six points dans les quartiers complétés
    const views = (JSON.parse(fs.readFileSync(path.resolve('tests/views.json'), 'utf8')) as any[]).filter((v) => v.from && v.at).map((v) => [v.id, v.from, v.at]);
    const page = await open(browser, touch); await page.evaluate(() => (window as any).__ski.quality('medium')); await start(page); await pump(page, 2);
    const rows: [string, number, number][] = [];
    for (const [id, a, b] of views) rows.push(await page.evaluate(([id, a, b]) => {
      const s = (window as any).__ski, T = s.THREE, p = () => { s.teleport(a[0], a[2], 0); s.photo({ from: new T.Vector3(...a), at: new T.Vector3(...b) }); s.nearNow(); }; p(); (window as any).__pump(2); p(); (window as any).__pump(1); const i = s.renderInfo(); return [id, i.calls, i.tris] as any;
    }, [id, a, b] as any));
    await page.evaluate(() => (window as any).__ski.photo(false));
    for (const [id, x, z, yaw] of [['jeu-plagne-centre', null, null, Math.PI], ['jeu-front-de-neige', -150, -88, -2.4], ['jeu-aime', -760, -560, -2.6], ['jeu-1800', 95, -1010, -0.6], ['jeu-villages', 300, -520, 0.8], ['jeu-soleil', 735, -470, 2.4], ['jeu-est', 150, -250, 1.2]] as any[]) rows.push(await page.evaluate(([id, x, z, yaw]) => {
      const s = (window as any).__ski, v = s.villageLabels.find((q: any) => q.name === 'Plagne Centre'), go = () => { s.teleport(x ?? v.x + 40, z ?? v.z + 60, yaw); s.camNow(); s.nearNow(); }; go(); (window as any).__pump(2); go(); (window as any).__pump(1); const i = s.renderInfo(); return [id, i.calls, i.tris] as any;
    }, [id, x, z, yaw] as any));
    if (WRITE) { save('vues-' + dev, rows); await page.context().close(); return; }
    const cap = touch ? 400 : 1700, plus = touch ? 12 : 40, ref = new Map((AVANT['vues-' + dev] as [string, number, number][]).map((q) => [q[0], q]));
    console.log(dev, rows.map(([id, c, t]) => `${id} ${ref.get(id)![1]} -> ${c} (${(100 * (t / ref.get(id)![2] - 1)).toFixed(1)} % de triangles)`).join('\n'));
    for (const [id, c] of rows) { const c0 = ref.get(id)![1]; expect.soft(c - c0, id + ' : appels ajoutés').toBeLessThanOrEqual(plus); expect.soft(c, id + ' : plafond').toBeLessThanOrEqual(Math.max(cap, c0 > cap ? c0 + plus : 0)); }
    expect(fs.statSync(path.resolve('public/assets/batiments_ajoutes.json')).size).toBeLessThanOrEqual(150 * 1024);
    await page.context().close();
  });

  test(`critère 7 : 24 ajouts abordés à 30 km/h arrêtent le skieur (${dev})`, async ({ browser }) => {
    test.setTimeout(15 * 60_000);
    const page = await open(browser, touch); await start(page); await pump(page, 2);
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, P = s.P, A = s.ADDED.list, out: any[] = [], inB = (x: number, z: number) => s.BUILDINGS.some((b: any) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), q = Math.sin(b.rot); return Math.abs(dx * c - dz * q) < b.w / 2 + 1 && Math.abs(dx * q + dz * c) < b.d / 2 + 1; });
      s.unlockAll();
      // un mur libre par corps, dégagé sur 9 m ; 24 corps répartis dans la liste (murs droits, angles rentrants, arrondis)
      const C = A.map((p: any) => { for (const q of p.edges) if ('fb'.includes(q.k) && q.L > 2.5) { const x = (q.ax + q.bx) / 2, z = (q.az + q.bz) / 2; let ok = true; for (let t = 1.5; t < 9 && ok; t += 0.5) { const u = x + q.nx * t, v = z + q.nz * t; ok = !inB(u, v) && !s.addedHit(u, v, 0.7) && !s.obstacleList.some((o: any) => Math.hypot(o.x - u, o.z - v) < o.r + 1) && Math.abs(s.H(u, v) - s.H(x, z)) < 0.45 * t + 0.4; for (let i = 0; i < s.trees.x.length && ok; i++) if (Math.abs(s.trees.x[i] - u) < 1.5 && Math.abs(s.trees.z[i] - v) < 1.5 && !s.addedHit(s.trees.x[i], s.trees.z[i], 2)) ok = false; } if (ok) return { p, q, x, z }; } return null; }).filter(Boolean);
      for (let k = 0; k < 24; k++) {
        const { p, q, x, z } = C[Math.floor(k * C.length / 24)], yaw = Math.atan2(-q.nx, -q.nz), v = 30 / 3.6; let deep = false, t = 0, hit: any = null;
        s.teleport(x + q.nx * 7, z + q.nz * 7, yaw); s.clear(); P.lastHit = null; s.stepSim(s.STEP);
        for (; t < 4 && !hit; t += s.STEP) { if (P.state === 'ski' || P.state === 'air') { P.yaw = yaw; P.vel.x = -q.nx * v; P.vel.z = -q.nz * v; } s.stepSim(s.STEP); if (s.inAdded(p, P.pos.x, P.pos.z)) deep = true; if (P.lastHit) hit = P.lastHit; }
        const crash = P.state === 'crash'; for (let i = 0; i < 60; i++) s.stepSim(s.STEP);
        out.push({ st: p.st, x: Math.round(p.x), z: Math.round(p.z), hit: !!hit && hit.kind, crash, reste: A.some((o: any) => s.inAdded(o, P.pos.x, P.pos.z)), deep, d: +(((P.pos.x - x) * q.nx + (P.pos.z - z) * q.nz).toFixed(2)) });
      }
      // la motoneige aussi : six ajouts, à la même vitesse
      const moto: any[] = [];
      for (let k = 0; k < 6; k++) {
        const { p, q, x, z } = C[Math.floor((k + 0.5) * C.length / 6)], yaw = Math.atan2(-q.nx, -q.nz); let deep = false, dmin = 9;
        s.teleport(x + q.nx * 8, z + q.nz * 8, yaw); s.clear(); P.state = 'sled'; P.yaw = yaw; P.vel.set(-q.nx * 8.3, 0, -q.nz * 8.3); s.input.up = true;
        for (let t = 0; t < 4; t += s.STEP) { s.stepSim(s.STEP); if (A.some((o: any) => s.inAdded(o, P.pos.x, P.pos.z))) deep = true; dmin = Math.min(dmin, (P.pos.x - x) * q.nx + (P.pos.z - z) * q.nz); }
        moto.push({ st: p.st, deep, dmin: +dmin.toFixed(2) }); s.clear(); P.state = 'ski';
      }
      return { candidats: C.length, out, moto };
    });
    console.log(dev, r.candidats, JSON.stringify(r.out));
    console.log('motoneige', JSON.stringify(r.moto));
    for (const o of r.moto) { expect.soft(o.deep, 'motoneige dans un ajout').toBe(false); expect.soft(o.dmin, 'motoneige arrivée au mur').toBeLessThan(4); }
    expect(r.out.length).toBe(24);
    for (const o of r.out) expect.soft([o.hit, o.crash, o.deep, o.reste], `${o.st} (${o.x}, ${o.z})`).toEqual(['obstacle', true, false, false]);
    await expectNoErrors(page);
    await page.context().close();
  });
}

test('personnages et pisteurs : une minute de jeu, aucun ne traverse un ajout ; le maillage de marche les évite', async ({ browser }) => {
  test.setTimeout(15 * 60_000);
  const page = await open(browser, false); await start(page); await pump(page, 2);
  const r = await page.evaluate(async () => {
    const s = (window as any).__ski, bad = new Map<string, number>();
    s.teleport(-150, -88, 0);
    for (let i = 0; i < 60 * 20; i++) { s.crowdTick(1 / 20); if (i % 5 === 0) for (const n of s.npcs) if (n.y > -900 && s.addedHit(n.x, n.z, 0)) bad.set(n.mode, (bad.get(n.mode) || 0) + 1); }
    const nav = await s.loadNav(); let dedans = 0;
    if (nav) for (const p of s.ADDED.list) { const h = nav.findClosestPoint({ x: p.x, y: s.H(p.x, p.z), z: p.z }, { halfExtents: { x: 0.1, y: 6, z: 0.1 } }); if (h.success && s.inAdded(p, h.point.x, h.point.z) && Math.hypot(h.point.x - p.x, h.point.z - p.z) < 0.15) dedans++; }
    return { npcs: s.npcs.length, bad: [...bad], nav: !!nav, dedans, corps: s.ADDED.list.length };
  });
  console.log(JSON.stringify(r));
  expect(r.bad).toEqual([]);
  expect(r.nav).toBe(true); expect(r.dedans).toBe(0);
  await page.context().close();
});
