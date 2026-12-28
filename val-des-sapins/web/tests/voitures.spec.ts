/* S10, lot 3 : voitures garées (src/game/voitures.ts, assets/voitures.json, tools/voitures.py).
   Toutes les voitures sont contrôlées, pas un échantillon. Les distances sont recalculées ici, sur des contours orientés échantillonnés ;
   les rangées viennent du fichier levé sur la photo. Le critère 6 compare le jeu avec et sans ce fichier. */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors } from './helpers';

const DATA = JSON.parse(fs.readFileSync(path.resolve('public/assets/voitures.json'), 'utf8')) as { rangees: number[][] };
/** parkings visibles de plus de 600 m² : ceux qui portent des voitures sur la photo, et ceux où aucune place relevée n'est permise (pente de plus de 12 %) */
const GRANDS = [1, 2, 3, 4, 5, 7, 8, 10, 12, 13, 14, 15, 17, 18, 21, 23], REFUSES = [20];
const DEV = [['ordinateur', false], ['telephone', true]] as const;

async function open(browser: Browser, touch: boolean, cars = true, manual = true): Promise<Page> {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' } : { viewport: { width: 1000, height: 560 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(); if (!cars) await page.route(/voitures\.json/, (q) => q.abort());
  await openGame(page, 'web', { manual });
  return page;
}
const vues: [string, number, number, number][] = [['plagne-centre', -200, -171, Math.PI], ['entree-ouest', -420, -336, 1.2], ['croissant-nord', -20, -390, 1], ['aime', -760, -560, -2.6], ['aime-parking', -745, -700, 2.6], ['parking-1', -790, -835, 0.8], ['1800-rue', 20, -930, 0], ['soleil', 640, -540, 1], ['villages', 690, -330, 1.2]];

for (const [dev, touch] of DEV) {
  test(`critères 1 à 5 : rangées, nombre, interdits, roues, collisions (${dev})`, async ({ browser }) => {
    test.setTimeout(15 * 60_000);
    const page = await open(browser, touch);
    const r = await page.evaluate((D) => {
      const s = (window as any).__ski, C = s.CARS.list, out: any = { n: C.length, places: s.CARS.places, refus: s.CARS.refus };
      const seg = (x: number, z: number, a: number[], b: number[]) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); };
      const local = (q: any, x: number, z: number) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.ang), n = Math.sin(q.ang); return [dx * c + dz * n, -dx * n + dz * c]; };
      const dist = (q: any, x: number, z: number) => { const [u, v] = local(q, x, z), a = Math.max(0, Math.abs(u) - q.S.L / 2), b = Math.max(0, Math.abs(v) - q.S.W / 2); return Math.hypot(a, b); };
      const at = (q: any, u: number, v: number) => [q.x + Math.cos(q.ang) * u - Math.sin(q.ang) * v, q.z + Math.sin(q.ang) * u + Math.cos(q.ang) * v];
      const tour = (q: any, pas = 0.25) => { const P: number[][] = [], n = Math.ceil(q.S.L / pas), m = Math.ceil(q.S.W / pas); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(at(q, (i / n - 0.5) * q.S.L, (j / m - 0.5) * q.S.W)); return P; };
      const rect = (x: number, z: number, b: any, w: number, d: number) => { const dx = x - b[0], dz = z - b[1], c = Math.cos(b[2]), n = Math.sin(b[2]); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - w / 2), Math.max(0, Math.abs(dx * n + dz * c) - d / 2)); };
      // 1. rangée relevée la plus proche, d'axe compatible
      const R = D.map(([lot, x0, z0, x1, z1, n, file, biais]) => ({ lot, a: [x0 / 10, z0 / 10], b: [x1 / 10, z1 / 10], n, file, ang: Math.atan2(z1 - z0, x1 - x0) + (file ? 0 : Math.PI / 2) + biais * Math.PI / 180 }));
      out.rangee = C.filter((q: any) => R.some((k) => seg(q.x, q.z, k.a, k.b) < 1 && Math.abs(Math.sin(q.ang - k.ang)) < Math.sin(10 * Math.PI / 180))).length;
      out.lots = {}; for (const q of C) out.lots[q.lot] = (out.lots[q.lot] || 0) + 1;
      out.modeles = new Set(C.map((q: any) => q.S.id)).size; out.couleurs = new Set(C.map((q: any) => q.color)).size; out.neige = [0, 1, 2].map((k) => C.filter((q: any) => q.snow === k).length);
      const clairs = C.filter((q: any) => q.color < 4).length / C.length; out.courantes = +clairs.toFixed(2);
      // voisinage : la voiture la plus proche a plus souvent le même état de neige que ne le ferait le hasard
      let pair = 0; for (const q of C) { let b: any = null, d = 1e9; for (const o of C) if (o !== q) { const e = Math.hypot(o.x - q.x, o.z - q.z); if (e < d) { d = e; b = o; } } if (b.snow === q.snow) pair++; } out.memeNeige = +(pair / C.length).toFixed(2); out.hasard = +out.neige.reduce((t: number, k: number) => t + (k / C.length) ** 2, 0).toFixed(2);
      // 3. interdits
      const bad: Record<string, number> = { nonPeint: 0, chaussee: 0, piste: 0, teleski: 0, quai: 0, reapparition: 0, porte: 0, commerce: 0, trajet: 0, skieur: 0, terrasse: 0, batiment: 0, obstacle: 0, arbre: 0, rocher: 0, lampadaire: 0, mobilier: 0, personnage: 0, voiture: 0 }, ou: any[] = [];
      const note = (k: string, q: any) => { bad[k]++; if (ou.length < 12) ou.push([k, q.lot, +q.x.toFixed(1), +q.z.toFixed(1)]); }, xz = (q: any) => [q.x ?? q[0], q.z ?? q[1]];
      const quais = s.LIFTS.flatMap((L: any) => [xz(L.board), xz(L.exit), xz(L.out || L.exit)]), rea = s.LIFTS.map((L: any) => [L.board.x - 7 * L.dir.x, L.board.z - 7 * L.dir.z]).concat([xz(s.spawnPose(s.SPAWN_LIFT()))]), tk = s.LIFTS.filter((L: any) => L.type === 'tbar').map((L: any) => [xz(L.B), xz(L.T)]);
      const shops = s.BUILDINGS.flatMap((b: any) => (b.shopList || []).map(xz)), routes = s.WALK.peds.flatMap((p: any) => (p.route || []).slice(1).map((q: any, i: number) => [xz(p.route[i]), xz(q)])), M = new s.THREE.Matrix4();
      const mats: number[][] = s.LAMPS.list.map((l: any, i: number) => { s.LAMPS.poles.getMatrixAt(i, M); return M.elements[5] ? [M.elements[12], M.elements[14]] : null; }).filter(Boolean), libres = s.FREE_LINES.flatMap((l: any) => l.samples.slice(1).map((q: any, i: number) => [xz(l.samples[i]), xz(q)]));
      const arb: number[] = [], roc: number[] = []; for (const l of s.trees.grid.values()) arb.push(...l); for (const l of s.rocks.grid.values()) roc.push(...l);
      const pres = (q: any, L: number[][], d: number) => L.some(([x, z]) => dist(q, x, z) < d), long = (P: number[][], L: number[][][], d: number) => L.some(([a, b]) => seg(P[0][0], P[0][1], a, b) < 12 && P.some(([x, z]) => seg(x, z, a, b) < d));
      for (const q of C) {
        const P = tour(q), k = P.map(([x, z]) => s.roadAt(x, z));
        if (k.some((v: any) => v.lotFade < 1 || Math.max(v.road, v.lot) < -0.6)) note('nonPeint', q); if (!q.file && k.some((v: any) => v.road > 0.31)) note('chaussee', q);
        if (P.filter((_, i) => i % 3 === 0).some(([x, z]) => { for (let a = 0; a < 16; a++) for (const e of [2.5, 4.95]) if (s.zoneAt(x + e * Math.cos(a * Math.PI / 8), z + e * Math.sin(a * Math.PI / 8)) >= 0) return true; return s.zoneAt(x, z) >= 0; })) note('piste', q);
        if (long(P, tk, 5)) note('teleski', q); if (pres(q, quais, 10)) note('quai', q); if (pres(q, rea, 10)) note('reapparition', q); if (pres(q, s.DOORS.map(xz), 4)) note('porte', q); if (pres(q, shops, 4)) note('commerce', q); if (long(P, routes, 2)) note('trajet', q); if (long(P, libres, 2)) note('skieur', q);
        if (s.DECKS.some((t: any) => P.some(([x, z]) => rect(x, z, [t.cx, t.cz, t.rot], t.W, t.D) < 0.8))) note('terrasse', q); if (s.BUILDINGS.some((b: any) => Math.hypot(b.x - q.x, b.z - q.z) < 90 && P.some(([x, z]) => rect(x, z, [b.x, b.z, b.rot], b.w, b.d) < 0.8)) || P.some(([x, z]) => s.addedHit(x, z, 0.8))) note('batiment', q);
        if (s.obstacleList.some((o: any) => dist(q, o.x, o.z) < o.r)) note('obstacle', q); if (arb.some((i) => dist(q, s.trees.x[i], s.trees.z[i]) < 0.5 * s.trees.s[i])) note('arbre', q); if (roc.some((i) => dist(q, s.rocks.x[i], s.rocks.z[i]) < 0.3)) note('rocher', q); if (pres(q, mats, 0.4)) note('lampadaire', q);
        if (s.FURN.some((f: any) => !f.userData.gone && dist(q, f.userData.c.x, f.userData.c.z) < 0.6)) note('mobilier', q); if (s.npcs.some((p: any) => p.mode !== 'ski' && p.mode !== 'lift' && dist(q, p.x, p.z) < 0.6)) note('personnage', q);
        if (C.some((o: any) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 7 && (P.some(([x, z]) => dist(o, x, z) <= 0) || tour(o, 0.5).some(([x, z]) => dist(q, x, z) <= 0)))) note('voiture', q);
      }
      out.bad = bad; out.ou = ou;
      // 4. les quatre roues, lues dans la matrice dessinée, contre la neige dessinée ; pente
      const V = new s.THREE.Vector3(), W: number[] = []; let pente = 0, fond = 9;
      for (const q of C) { const w = q.S.wheels, B = s.CARS.mesh; B.getMatrixAt(q.id, M); for (const z of [w.front, w.rear]) for (const x of [w.half, -w.half]) { V.set(x, 0.012, z).applyMatrix4(M); W.push(Math.abs(V.y - s.H(V.x, V.z))); } pente = Math.max(pente, Math.hypot(q.seat.su, q.seat.sv)); for (const [a, b] of [[0, 0], [0, 0.9], [0, -0.9]]) { V.set(a, q.S.gc, b).applyMatrix4(M); fond = Math.min(fond, V.y - s.H(V.x, V.z)); } }
      W.sort((a, b) => a - b); out.roues = { p95: +(100 * W[Math.floor(0.95 * W.length)]).toFixed(1), max: +(100 * W[W.length - 1]).toFixed(1), pente: +(100 * pente).toFixed(1), sousCaisse: +(100 * fond).toFixed(1) };
      // 5. à ski, à 40 km/h, de face et de côté, sur vingt voitures
      s.startGame(); const P = s.P, dedans = (m = 0) => C.some((o: any) => Math.abs(o.x - P.pos.x) < 4 && dist(o, P.pos.x, P.pos.z) <= m && Math.abs(local(o, P.pos.x, P.pos.z)[0]) < o.S.L / 2);
      const libre = (x: number, z: number) => !s.carHit(x, z) && !s.addedHit(x, z) && !s.obstacleList.some((o: any) => Math.hypot(o.x - x, o.z - z) < o.r) && !s.BUILDINGS.some((b: any) => rect(x, z, [b.x, b.z, b.rot], b.w, b.d) <= 0);
      const X: any = { essais: 0, chocs: 0, traverse: 0 };
      const degage = C.filter((q: any) => [[1, 0], [0, 1]].every(([a, b]) => [1.5, 3, 4.5].every((d) => { const [x, z] = at(q, a * (q.S.L / 2 + d), b * (q.S.W / 2 + d)); return libre(x, z); }))), pas = Math.max(1, Math.floor(degage.length / 20)); out.degagees = degage.length;
      for (let i = 0; i < degage.length && X.essais < 40; i += pas) for (const [a, b] of [[1, 0], [0, 1]]) {
        const q = degage[i], [x, z] = at(q, a * (q.S.L / 2 + 4), b * (q.S.W / 2 + 4)), dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz);
        s.teleport(x, z, Math.atan2(dx, dz)); P.vel.set(dx / d * 11.1, 0, dz / d * 11.1); X.essais++; let choc = false, dans = false;
        for (let k = 0; k < 150; k++) { s.step(1); if (P.state === 'crash') choc = true; if (dedans(-0.0)) dans = true; } if (choc) X.chocs++; if (dans) X.traverse++;
      }
      s.teleport(0, 0, 0); out.chocs = X;
      // aucune position prise au piège : d'un point quelconque dans ou près d'une voiture, la place rendue est libre, et de là on rejoint le large à pied (pas de 0,25 m)
      let pris = 0, points = 0, poches = 0; const T: number[][] = [];
      for (const q of C) for (let a = 0; a < 12; a++) { const e = a % 2 ? 0.2 : -0.3, u = Math.cos(a * Math.PI / 6) * (q.S.L / 2 + e), v = Math.sin(a * Math.PI / 6) * (q.S.W / 2 + e), [x, z] = at(q, u, v), h = s.carHit(x, z); points++; if (h) { if (s.carHit(h.x, h.z) || s.addedHit(h.x, h.z)) { pris++; T.push([+x.toFixed(1), +z.toFixed(1)]); } } }
      const vu = new Map<string, boolean>(), clef = (i: number, j: number) => i + ',' + j; const poche: number[][] = [];
      const solide = (x: number, z: number) => !!s.carHit(x, z) || !!s.addedHit(x, z) || s.BUILDINGS.some((b: any) => Math.abs(b.x - x) < 80 && Math.abs(b.z - z) < 80 && rect(x, z, [b.x, b.z, b.rot], b.w, b.d) <= 0) || s.obstacleList.some((o: any) => Math.hypot(o.x - x, o.z - z) < o.r);
      for (const q of C) for (const [u, v] of [[q.S.L / 2 + 0.5, 0], [-q.S.L / 2 - 0.5, 0], [0, q.S.W / 2 + 0.5], [0, -q.S.W / 2 - 0.5]]) {
        const [x, z] = at(q, u, v), i0 = Math.round(x * 4), j0 = Math.round(z * 4); if (vu.has(clef(i0, j0)) || solide(i0 / 4, j0 / 4)) continue;
        const Q = [[i0, j0]], S = new Set([clef(i0, j0)]); let sorti = false;
        for (let k = 0; k < Q.length && !sorti; k++) { const [i, j] = Q[k]; if (Math.hypot(i - i0, j - j0) > 60 || vu.get(clef(i, j))) { sorti = true; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = clef(i + a, j + b); if (S.has(c) || solide((i + a) / 4, (j + b) / 4)) continue; S.add(c); Q.push([i + a, j + b]); } }
        for (const c of S) vu.set(c, sorti); if (!sorti) { poches++; poche.push([q.lot, +x.toFixed(1), +z.toFixed(1), Q.length]); }
      }
      out.pieges = { points, pris, ou: T.slice(0, 5), poches, poche: poche.slice(0, 8) };
      return out;
    }, DATA.rangees);
    console.log(dev, JSON.stringify(r));
    expect.soft(r.rangee / r.n, 'sur une rangée relevée').toBeGreaterThanOrEqual(0.95);
    expect.soft(r.n).toBeGreaterThanOrEqual(touch ? 120 : 250);
    expect.soft(r.n / r.places, 'remplissage').toBeGreaterThanOrEqual(0.55); expect.soft(r.n / r.places).toBeLessThanOrEqual(0.8);
    for (const l of GRANDS) expect.soft(r.lots[l] || 0, 'voitures au parking ' + l).toBeGreaterThan(0);
    for (const l of REFUSES) expect.soft(r.lots[l] || 0, 'parking trop pentu ' + l).toBe(0);
    expect.soft(r.modeles).toBeGreaterThanOrEqual(4); expect.soft(r.couleurs).toBeGreaterThanOrEqual(6); expect.soft(r.couleurs).toBeLessThanOrEqual(8); expect.soft(r.courantes).toBeGreaterThan(0.6);
    expect.soft(Math.min(...r.neige), 'trois états de neige').toBeGreaterThan(5); expect.soft(r.memeNeige, 'neige cohérente par voisinage').toBeGreaterThan(r.hasard + 0.1);
    expect.soft(Object.values(r.bad).reduce((a: number, b) => a + (b as number), 0), JSON.stringify([r.bad, r.ou])).toBe(0);
    expect.soft(r.roues.p95, 'écart des roues, 95 % (cm)').toBeLessThanOrEqual(5); expect.soft(r.roues.max).toBeLessThanOrEqual(12); expect.soft(r.roues.pente).toBeLessThanOrEqual(12); expect.soft(r.roues.sousCaisse, 'neige sous la caisse').toBeGreaterThan(0);
    expect.soft(r.chocs.essais).toBe(40); expect.soft(r.chocs.chocs, 'chocs').toBe(40); expect.soft(r.chocs.traverse, 'voitures traversées').toBe(0);
    expect.soft([r.pieges.pris, r.pieges.poches], JSON.stringify(r.pieges)).toEqual([0, 0]);
    await expectNoErrors(page); await page.context().close();
  });

  test(`critère 5 : à petite vitesse et en motoneige, on contourne sans traverser (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch); await start(page); await pump(page, 1);
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, P = s.P, C = s.CARS.list, out: any = { tours: 0, dedans: 0, moto: [] };
      const dans = (m: number) => C.some((q: any) => { const dx = P.pos.x - q.x, dz = P.pos.z - q.z, c = Math.cos(q.ang), n = Math.sin(q.ang); return Math.abs(dx * c + dz * n) < q.S.L / 2 - m && Math.abs(-dx * n + dz * c) < q.S.W / 2 - m; });
      // à basse vitesse vers la voiture, sous 24 angles : repoussé au bord, jamais dedans
      for (let i = 0; i < 24; i++) { const q = C[Math.floor(i * C.length / 24)], a = i * 2.4, x = q.x + Math.cos(a) * 3.6, z = q.z + Math.sin(a) * 3.6; if (s.carHit(x, z)) continue; s.teleport(x, z, Math.atan2(q.x - x, q.z - z)); for (let k = 0; k < 240; k++) { P.vel.set((q.x - P.pos.x) * 0.8, 0, (q.z - P.pos.z) * 0.8); s.step(1); if (dans(0)) { out.dedans++; break; } } out.tours++; }
      // motoneige conduite plein gaz vers la voiture, à 11 m/s : arrêtée ou déviée, jamais dedans
      for (let i = 0; i < 24; i++) {
        const q = C[Math.floor((i + 0.5) * C.length / 24)], a = i * 1.7, x = q.x + Math.cos(a) * 5.5, z = q.z + Math.sin(a) * 5.5; if (s.carHit(x, z, 1.1)) continue;
        const d = Math.hypot(q.x - x, q.z - z), yaw = Math.atan2(q.x - x, q.z - z); s.teleport(x, z, yaw); P.state = 'sled'; P.vel.set((q.x - x) / d * 11.1, 0, (q.z - z) / d * 11.1); s.input.up = true;
        let touche = false, dedans = false; for (let k = 0; k < 300; k++) { s.step(1); if (s.carHit(P.pos.x, P.pos.z, 1.1)) touche = true; if (dans(0)) dedans = true; } s.input.up = false; out.moto.push([P.state, touche, dedans]);
      }
      return out;
    });
    console.log(dev, JSON.stringify(r));
    expect(r.tours).toBeGreaterThan(8); expect(r.dedans).toBe(0); expect(r.moto.length).toBeGreaterThan(8); expect(r.moto.filter((q: any[]) => q[0] !== 'sled' || q[2])).toEqual([]); expect(r.moto.some((q: any[]) => q[1]), 'au contact').toBe(true);
    await expectNoErrors(page); await page.context().close();
  });

  test(`voitures détaillées : construites en jeu par petits morceaux, sans à-coup (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch, true, false);   // vraie horloge
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, C = s.CARS, cam = { x: -760, y: s.H(-760, -760) + 2, z: -760 }, T: number[] = []; let n = 0, calme = 0, r0 = -1;   // au milieu du parking n° 1
      while (calme < 40 && n < 20000) { cam.x += n % 2 ? 1.6 : -1.6; const t = performance.now(); s.tickCars(); T.push(performance.now() - t); if (n % 9 === 0) { const a = C.list.filter((q: any) => q.g[2] !== undefined).length + C.list.filter((q: any) => q.g[1] !== undefined).length; s.updateNearCars(cam); calme = T[T.length - 1] < 0.05 && a === r0 ? calme + 1 : 0; r0 = a; } n++; }
      T.sort((a, b) => a - b); const pres = C.list.filter((q: any) => Math.hypot(q.x - cam.x, q.z - cam.z) < 18);
      return { images: n, longues: T.filter((t) => t > 10).length, p99: +T[Math.floor(0.99 * T.length)].toFixed(1), max: +T[T.length - 1].toFixed(1), total: Math.round(T.reduce((a, b) => a + b, 0)), pres: pres.length, detail: pres.filter((q: any) => q.g[2] !== undefined).length };
    });
    console.log(dev, JSON.stringify(r));
    expect(r.pres).toBeGreaterThan(3); expect(r.detail).toBe(r.pres); expect.soft(r.longues, 'images bloquées plus de 10 ms').toBeLessThanOrEqual(3);   // d'un bloc, chacun des quinze modèles détaillés en prenait une ; trois : marge pour une machine chargée
    await expectNoErrors(page); await page.context().close();
  });

  test(`critères 6 et 7 : le reste du jeu identique avec et sans les voitures, appels, chargement, poids (${dev})`, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    const etat = async (cars: boolean) => {
      const page = await open(browser, touch, cars); await page.evaluate(() => (window as any).__ski.quality('medium'));
      const e = await page.evaluate(() => {
        const s = (window as any).__ski, n = (v: any) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v ?? null), xz = (q: any) => [q.x ?? q[0], q.z ?? q[1]];
        const sum = (rows: any[]) => { let h = 2166136261; for (const c of JSON.stringify(rows.map((q) => q.map(n)))) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return rows.length + ':' + (h >>> 0).toString(16); };
        const M = new s.THREE.Matrix4(), vis = (g: any) => { let k = 0; for (const l of g.values()) k += l.length; return k; };
        return {
          pistes: sum(s.PISTES.flatMap((p: any) => p.samples.map(xz))), remontees: sum(s.LIFTS.map((L: any) => [L.name, L.board.x, L.board.z, L.total, ...(L.out || L.exit)])), chronos: sum(s.CHRONO_GATES.flatMap((g: any) => g.posts.map(xz))),
          portes: sum(s.DOORS.map((d: any) => [d.type, d.x, d.z, d.y])), commerces: sum(s.BUILDINGS.flatMap((b: any) => (b.shopList || []).map((q: any) => [q.i, q.x, q.z]))), obstacles: sum(s.obstacleList.map((o: any) => [o.x, o.z, o.r])),
          foret: [sum(Array.from(s.trees.x, (x: number, i: number) => [x, s.trees.z[i], s.trees.s[i], s.trees.sp[i]])), vis(s.trees.grid), vis(s.rocks.grid)], mobilier: sum(s.FURN.map((f: any) => [f.userData.c.x, f.userData.c.z, f.userData.gone ? 1 : 0])),
          lampadaires: sum(s.LAMPS.list.map((_: any, i: number) => { s.LAMPS.poles.getMatrixAt(i, M); return [M.elements[12], M.elements[14], M.elements[5]]; })), personnages: sum(s.npcs.map((q: any) => [q.mode, q.x, q.z, q.skill])), trajets: sum(s.WALK.peds.map((q: any) => (q.route || []).flatMap(xz))),
          sauvegarde: Object.keys(localStorage).sort().join(),
        };
      });
      await start(page); await pump(page, 2); const rows: [string, number][] = [];
      for (const v of vues) rows.push(await page.evaluate(([id, x, z, yaw]) => { const s = (window as any).__ski, go = () => { s.teleport(x, z, yaw); s.camNow(); s.nearNow(); }; go(); (window as any).__pump(2); go(); (window as any).__pump(1); return [id, s.renderInfo().calls] as any; }, v as any));
      await expectNoErrors(page); await page.context().close(); return { e, rows };
    };
    const avec = await etat(true), sans = await etat(false);
    console.log(dev, avec.rows.map(([id, c], i) => `${id} ${sans.rows[i][1]} -> ${c}`).join(', '));
    expect.soft(avec.e).toEqual(sans.e);
    const cap = touch ? 400 : 1700, plus = touch ? 4 : 10;
    avec.rows.forEach(([id, c], i) => { const c0 = sans.rows[i][1]; expect.soft(c - c0, id + ' : appels ajoutés').toBeLessThanOrEqual(plus); expect.soft(c, id + ' : plafond').toBeLessThanOrEqual(Math.max(cap, c0)); });
    expect(fs.statSync(path.resolve('public/assets/voitures.json')).size).toBeLessThanOrEqual(40 * 1024);
    const ms: number[] = []; for (let k = 0; k < 3; k++) { const page = await open(browser, touch, true, false); ms.push(await page.evaluate(() => (window as any).__ski.CARS.ms)); await page.context().close(); }
    console.log(dev, 'préparation des voitures', ms.join(', '), 'ms'); expect.soft(Math.min(...ms), 'chargement (ms)').toBeLessThanOrEqual(300);
  });
}
