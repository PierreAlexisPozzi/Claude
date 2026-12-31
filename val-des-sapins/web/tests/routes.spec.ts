/* S10, lot 2 : routes revêtues et parkings (src/game/routes.ts, assets/routes.json, tools/routes.py).
   Références : tests/baselines/routes-ign.json, axes de la BD TOPO de l'IGN tels quels, et contours des parkings (BD TOPO,
   OpenStreetMap, levés sur la photo) avant toute découpe. Ce qui est « dessiné » est lu dans la carte que le nuanceur lit
   (s.roadAt), et contrôlé sur l'image en quelques points. Le critère 5 compare le jeu avec et sans le fichier des routes. */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors } from './helpers';

const REF = JSON.parse(fs.readFileSync(path.resolve('tests/baselines/routes-ign.json'), 'utf8')) as { axes: [number, number, number[]][]; parkings: { id: number; aire: number; contours: number[][] }[] };
const DEV = [['ordinateur', false], ['telephone', true]] as const;

async function open(browser: Browser, touch: boolean, routes = true, manual = true): Promise<Page> {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' } : { viewport: { width: 1000, height: 560 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(); if (!routes) await page.route(/routes\.json/, (q) => q.abort());
  await openGame(page, 'web', { manual });
  return page;
}

/* outils posés dans la page : zone damée, quais, téléskis, bâtiments */
const outils = () => {
  const s = (window as any).__ski, W: any = window, xz = (q: any) => [q.x ?? q[0], q.z ?? q[1]];
  const seg = (x: number, z: number, a: number[], b: number[]) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); };
  const rect = (x: number, z: number, cx: number, cz: number, rot: number, w: number, d: number, m: number) => { const dx = x - cx, dz = z - cz, c = Math.cos(rot), q = Math.sin(rot); return Math.abs(dx * c - dz * q) < w / 2 + m && Math.abs(dx * q + dz * c) < d / 2 + m; };
  const quais = s.LIFTS.flatMap((L: any) => [xz(L.board), xz(L.out || L.exit)]), tk = s.LIFTS.filter((L: any) => L.type === 'tbar').map((L: any) => [xz(L.B), xz(L.T)]);
  W.__r = {
    seg,
    /** distance à la case damée la plus proche (cases de 4 m), jusqu'à m */
    dame(x: number, z: number, m: number) { let d = 99; const n = Math.ceil(m / 4) + 1, ix = Math.floor((x + 1400) / 4), iz = Math.floor((z + 1400) / 4); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const x0 = (ix + a) * 4 - 1400, z0 = (iz + b) * 4 - 1400; if (s.zoneAt(x0 + 2, z0 + 2) >= 0) d = Math.min(d, Math.hypot(Math.max(0, x0 - x, x - x0 - 4), Math.max(0, z0 - z, z - z0 - 4))); } return d; },
    teleski: (x: number, z: number) => Math.min(99, ...tk.map((l: any) => seg(x, z, l[0], l[1]))),
    quai: (x: number, z: number) => Math.min(...quais.map((q: number[]) => Math.hypot(q[0] - x, q[1] - z))),
    bati: (x: number, z: number, m: number) => s.BUILDINGS.some((b: any) => rect(x, z, b.x, b.z, b.rot, b.w, b.d, m)) || (m > 0 ? !!s.addedHit(x, z, m) : s.ADDED.list.some((p: any) => Math.hypot(p.x - x, p.z - z) < p.R && s.inAdded(p, x, z))),
    terrasse: (x: number, z: number, m: number) => s.DECKS.some((t: any) => rect(x, z, t.cx, t.cz, t.rot, t.W, t.D, m)),
    points(q: number[]) { const P = [[q[0] / 10, q[1] / 10]]; let x = q[0], z = q[1]; for (let i = 2; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; P.push([x / 10, z / 10]); } return P; },
    /** peint à moitié au moins */
    route: (x: number, z: number) => { const q = s.roadAt(x, z); return q.road > 0 && q.fade >= 0.5; },
    peint: (x: number, z: number) => { const q = s.roadAt(x, z); return (q.road > 0 && q.fade >= 0.5) || (q.lot > 0 && q.lotFade >= 0.5); },
  };
};

for (const [dev, touch] of DEV) {
  test(`critères 1 à 4 : chaussées sur les axes de l'IGN, parkings, pistes prioritaires, arbres (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch); await page.evaluate(outils);
    const r = await page.evaluate((REF) => {
      const s = (window as any).__ski, R = (window as any).__r, out: any = {};
      // 1. un point tous les 25 m le long des axes, rien n'est trié à l'avance
      const why: Record<string, number> = {}, miss: number[][] = []; let n = 0, ok = 0, acc = 12.5;
      for (const [, pos, q] of REF.axes) {
        const P = R.points(q);
        for (let i = 0; i + 1 < P.length; i++) {
          const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
          for (; acc < l; acc += 25) {
            const x = P[i][0] + (P[i + 1][0] - P[i][0]) * acc / l, z = P[i][1] + (P[i + 1][1] - P[i][1]) * acc / l;
            const k = pos === 1 ? 'pont' : pos === -1 ? 'tunnel' : R.bati(x, z, 0) ? 'sous un bâtiment' : R.terrasse(x, z, 0) ? 'sous une terrasse' : R.dame(x, z, 3) <= 3 ? 'piste, 3 m compris' : R.teleski(x, z) < 8 ? 'ligne de téléski' : R.quai(x, z) < 6 ? 'embarquement ou arrivée' : null;
            if (k) { why[k] = (why[k] || 0) + 1; continue; }
            n++; let hit = false; for (let a = 0; a <= 16 && !hit; a++) hit = a ? R.route(x + 1.5 * Math.cos(a * Math.PI / 8), z + 1.5 * Math.sin(a * Math.PI / 8)) : R.route(x, z);
            if (hit) ok++; else miss.push([Math.round(x), Math.round(z), +R.dame(x, z, 12).toFixed(1)]);
          }
          acc -= l;
        }
      }
      out.axes = { points: n, presents: ok, part: +(100 * ok / n).toFixed(1), exceptions: why, manquants: miss };
      // 2. parkings de plus de 300 m² : surface dessinée, au pas de 1 m
      let T = 0, D = 0, inB = 0; const lots: any[] = [];
      for (const L of REF.parkings) {
        const C = L.contours.map(R.points); let t = 0, d = 0, p = 0; const x0 = Math.min(...C[0].map((q: number[]) => q[0])), x1 = Math.max(...C[0].map((q: number[]) => q[0])), z0 = Math.min(...C[0].map((q: number[]) => q[1])), z1 = Math.max(...C[0].map((q: number[]) => q[1]));
        for (let z = z0 + 0.5; z < z1; z++) for (let x = x0 + 0.5; x < x1; x++) {
          let k = false; for (const P of C) for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < P[j][0] + (z - P[j][1]) / (P[i][1] - P[j][1]) * (P[i][0] - P[j][0])) k = !k;
          if (!k || Math.abs(x) > 1400 || Math.abs(z) > 1400) continue;
          t++; if (R.peint(x, z)) { d++; if (R.bati(x, z, 0)) inB++; } else if (R.dame(x, z, 12) < 11.5) p++;
        }
        if (L.aire > 300) { T += t; D += d; if (d < 0.9 * t) lots.push([L.id, Math.round(C[0][0][0]), Math.round(C[0][0][1]), t, Math.round(100 * d / t), 'près d\'une piste ' + Math.round(100 * p / t)]); }
      }
      out.parkings = { surface: T, dessinee: D, part: +(100 * D / T).toFixed(1), dansUnBatiment: inB, nombre: REF.parkings.filter((l: any) => l.aire > 300).length, incomplets: lots };
      // 3. toute la carte au pas de 1 m : rien de peint, même à peine, près d'une piste ou d'un quai
      const bad: Record<string, number> = { piste: 0, teleski: 0, quai: 0, batiment: 0, terrasse: 0 }; let m2 = 0, near = 99;
      const A = s.ROADS.data, NR = 1400;
      for (let j = 1; j < NR - 1; j++) for (let i = 1; i < NR - 1; i++) {
        const k = (j * NR + i) * 4; if (A[k] < 97 && A[k + 1] < 97) continue;   // à plus de 1 m de tout bord
        for (const [a, b] of [[0.5, 0.5], [1.5, 0.5], [0.5, 1.5], [1.5, 1.5]]) {
          const x = i * 2 - 1400 + a, z = j * 2 - 1400 + b, q = s.roadAt(x, z); if (!(q.fade > 0) || Math.max(q.road, q.lot) <= 0) continue;
          m2++; const d = R.dame(x, z, 3); if (d < near) near = d; if (d < 3) bad.piste++; if (R.teleski(x, z) < 8) bad.teleski++; if (R.quai(x, z) < 6) bad.quai++; if (R.bati(x, z, -0.3)) bad.batiment++; if (R.terrasse(x, z, -0.3)) bad.terrasse++;
        }
      }
      out.carte = { m2, bad };
      // 4. arbres et rochers encore là (dessin et collision) ; retirés : seulement au bord d'une chaussée, d'un parking ou d'un ajout
      const vis = new Set<number>(), vr = new Set<number>(); for (const l of s.trees.grid.values()) for (const i of l) vis.add(i); for (const l of s.rocks.grid.values()) for (const i of l) vr.add(i);
      const on = (x: number, z: number, m: number) => { const q = s.roadAt(x, z); return q.fade > 0 && Math.max(q.road, q.lot) > -m; };
      let tr = 0, rk = 0, orphT = 0, orphR = 0; const M = new s.THREE.Matrix4(); let fantomes = 0;
      s.trees.x.forEach((x: number, i: number) => { const z = s.trees.z[i]; if (vis.has(i)) { if (on(x, z, 0.5)) tr++; } else { if (!on(x, z, 1.5) && !s.addedHit(x, z, 2)) orphT++; s.trees.farMesh[i].getMatrixAt(s.trees.farK[i], M); if (M.elements[5] !== 0) fantomes++; } });
      s.rocks.x.forEach((x: number, i: number) => { const z = s.rocks.z[i]; if (vr.has(i)) { if (on(x, z, 0)) rk++; } else if (!on(x, z, 3.5) && !s.addedHit(x, z, 1)) orphR++; });
      // lampadaires affichés : aucun mât au milieu d'une chaussée
      let mats = 0; for (let i = 0; i < s.LAMPS.list.length; i++) { s.LAMPS.poles.getMatrixAt(i, M); if (!M.elements[5]) continue; const q = s.roadAt(M.elements[12], M.elements[14]); if (q.fade > 0 && q.road > 0) mats++; }
      const meubles = s.FURN.filter((f: any) => { const q = s.roadAt(f.userData.c.x, f.userData.c.z); return !f.userData.gone && q.fade > 0 && q.road > 0; }).length;
      // bourrelets : 0,35 m au plus, jamais sur une chaussée, un parking, une zone damée ou devant une porte
      const g = s.ROADS.banks.mesh.geometry.attributes.position, b = { sommets: g.count, haut: 0, chaussee: 0, piste: 0, porte: 0 };
      for (let i = 0; i < g.count; i++) { const x = g.getX(i), z = g.getZ(i), h = g.getY(i) - s.anyH(x, z); if (h > b.haut) b.haut = h; if (h < 0.05) continue; if (s.roadAt(x, z).road > 0.05 || s.roadAt(x, z).lot > 0) b.chaussee++; if (R.dame(x, z, 3) < 3) b.piste++; if (s.DOORS.some((d: any) => Math.hypot(d.x - x, d.z - z) < 2.5)) b.porte++; }
      out.decor = { gone: s.ROADS.gone, tr, rk, orphT, orphR, fantomes, mats, meubles, bourrelets: { ...b, haut: +b.haut.toFixed(3) } };
      return out;
    }, REF as any);
    console.log(dev, JSON.stringify(r));
    expect.soft(r.axes.points).toBeGreaterThanOrEqual(300);
    expect.soft(r.axes.part, 'points d\'axe avec une chaussée (%)').toBeGreaterThanOrEqual(95);
    expect.soft(r.parkings.part, 'surface des parkings dessinée (%)').toBeGreaterThanOrEqual(90);
    expect.soft(r.parkings.dansUnBatiment, 'parking dans un bâtiment (m²)').toBe(0);
    expect.soft(r.carte.m2).toBeGreaterThan(100_000);
    expect.soft(r.carte.bad).toEqual({ piste: 0, teleski: 0, quai: 0, batiment: 0, terrasse: 0 });
    expect.soft([r.decor.tr, r.decor.rk], 'arbres et rochers sur une chaussée ou un parking').toEqual([0, 0]);
    expect.soft([r.decor.orphT, r.decor.orphR, r.decor.fantomes], 'retirés ailleurs').toEqual([0, 0, 0]);
    expect.soft([r.decor.mats, r.decor.meubles], 'mâts et mobilier sur une chaussée').toEqual([0, 0]);
    expect.soft(r.decor.bourrelets.haut).toBeGreaterThan(0.2); expect.soft(r.decor.bourrelets.haut).toBeLessThanOrEqual(0.35);
    expect.soft([r.decor.bourrelets.chaussee, r.decor.bourrelets.piste, r.decor.bourrelets.porte], 'bourrelets mal placés').toEqual([0, 0, 0]);
    // chaque parking figure dans le rapport
    const md = fs.readFileSync(path.resolve('../review/parkings_S10.md'), 'utf8'); expect.soft((md.match(/^\| \d+ \| /gm) || []).length).toBe(REF.parkings.length);
    await expectNoErrors(page);
    await page.context().close();
  });

  test(`critères 5 et 6 : le reste du jeu identique avec et sans les routes, appels de dessin, chargement, poids (${dev})`, async ({ browser }) => {
    test.setTimeout(20 * 60_000);
    const etat = async (routes: boolean) => {
      const page = await open(browser, touch, routes); await page.evaluate(() => (window as any).__ski.quality('medium'));
      const e = await page.evaluate(() => {
        const s = (window as any).__ski, n = (v: any) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v ?? null);
        const sum = (rows: any[]) => { let h = 2166136261; for (const c of JSON.stringify(rows.map((q) => q.map(n)))) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return rows.length + ':' + (h >>> 0).toString(16); };
        const H: number[] = []; for (let z = -1400; z < 1400; z += 6.25) for (let x = -1400; x < 1400; x += 6.25) H.push(Math.round(s.H(x, z) * 1000));
        const neige: number[] = []; for (let z = -1398; z < 1400; z += 8) for (let x = -1398; x < 1400; x += 8) neige.push(s.snowAt(x, z), s.zoneAt(x, z), s.isClear(x, z) ? 1 : 0);
        const lent: number[] = []; for (let z = -1390; z < 1400; z += 20) for (let x = -1390; x < 1400; x += 20) lent.push(s.inSlowZone(x, z) ? 1 : 0);
        return {
          relief: sum([H]), neige: sum([neige]), lent: sum([lent]), pistes: sum(s.PISTES.flatMap((p: any) => p.samples.map((q: any) => [q.x, q.z]))), remontees: sum(s.LIFTS.map((L: any) => [L.name, L.board.x, L.board.z, L.total, (L.out || L.exit)[0], (L.out || L.exit)[1]])),
          chronos: sum(s.CHRONO_GATES.flatMap((g: any) => g.posts.map((q: any) => [q.x ?? q[0], q.z ?? q[1]]))), portes: sum(s.DOORS.map((d: any) => [d.type, d.x, d.z, d.y, d.nx, d.nz, d.bld])), commerces: sum(s.BUILDINGS.flatMap((b: any) => (b.shopList || []).map((q: any) => [q.i, q.face, q.x, q.z]))),
          terrasses: sum(s.DECKS.map((t: any) => [t.cx, t.cz, t.rot, t.W, t.D])), obstacles: sum(s.obstacleList.map((o: any) => [o.x, o.z, o.r])), arbres: sum(Array.from(s.trees.x, (x: number, i: number) => [x, s.trees.z[i], s.trees.s[i], s.trees.sp[i]])), rochers: sum(Array.from(s.rocks.x, (x: number, i: number) => [x, s.rocks.z[i]])),
          lampadaires: sum(s.LAMPS.list.map((l: any) => [l.x, l.z])), personnages: sum(s.npcs.map((q: any) => [q.mode, q.x, q.z, q.skill])), trajets: sum(s.WALK.peds.map((q: any) => (q.route || []).flatMap((k: any) => [k.x ?? k[0], k.z ?? k[1]]))), horsPiste: sum(s.FREE_LINES.flatMap((l: any) => l.samples.map((q: any) => [q.x, q.z]))),
        };
      });
      // vues de village et de jeu, de près des routes, en Moyenne
      await start(page); await pump(page, 2); const rows: [string, number][] = [];
      for (const [id, x, z, yaw] of [['plagne-centre', -200, -171, Math.PI], ['rond-point', -314, -254, -1.2], ['entree-ouest', -420, -336, 1.2], ['croissant-nord', -20, -390, 1], ['aime', -760, -560, -2.6], ['aime-parking', -745, -700, 2.6], ['1800', 95, -1010, -0.6], ['1800-rue', 20, -930, 0], ['soleil', 640, -540, 1], ['villages', 420, -330, 2], ['villages-parking', 700, -300, 0.5], ['front-de-neige', -150, -88, -2.4]] as any[])
        rows.push(await page.evaluate(([id, x, z, yaw]) => { const s = (window as any).__ski, go = () => { s.teleport(x, z, yaw); s.camNow(); s.nearNow(); }; go(); (window as any).__pump(2); go(); (window as any).__pump(1); return [id, s.renderInfo().calls] as any; }, [id, x, z, yaw] as any));
      const textures = await page.evaluate(() => { const s = (window as any).__ski, r = s.post?.renderer; return r ? r.capabilities.maxTextures : null; });
      await expectNoErrors(page); await page.context().close();
      return { e, rows, textures };
    };
    const avec = await etat(true), sans = await etat(false);
    console.log(dev, avec.rows.map(([id, c], i) => `${id} ${sans.rows[i][1]} -> ${c}`).join(', '));
    expect.soft(avec.e).toEqual(sans.e);
    const cap = touch ? 400 : 1700, plus = touch ? 3 : 8;
    avec.rows.forEach(([id, c], i) => { const c0 = sans.rows[i][1]; expect.soft(c - c0, id + ' : appels ajoutés').toBeLessThanOrEqual(plus); expect.soft(c, id + ' : plafond').toBeLessThanOrEqual(Math.max(cap, c0)); });
    expect(fs.statSync(path.resolve('public/assets/routes.json')).size).toBeLessThanOrEqual(150 * 1024);
    // temps ajouté au chargement, à l'horloge réelle : le meilleur de trois, pour ne pas mesurer les tests voisins
    const ms: number[] = [];
    for (let k = 0; k < 3; k++) { const page = await open(browser, touch, true, false); ms.push(await page.evaluate(() => (window as any).__ski.ROADS.ms)); await page.context().close(); }
    console.log(dev, 'préparation des routes', ms.join(', '), 'ms'); expect.soft(Math.min(...ms)).toBeLessThanOrEqual(500);
  });
}

test('sur l\'image : la chaussée est nettement plus sombre que la neige voisine, de jour, au crépuscule et de nuit ; le parking est entre les deux ; la carte montre les routes', async ({ browser }) => {
  test.setTimeout(15 * 60_000);
  const page = await open(browser, false); await start(page); await pump(page, 2); await page.evaluate(outils);
  const r = await page.evaluate((REF) => {
    const s = (window as any).__ski, R = (window as any).__r, T = s.THREE, out: any[] = [], cv = document.getElementById('c') as HTMLCanvasElement;
    // points dégagés : chaussée pleine, et neige vierge de chaque côté à 7 m
    const P: number[][] = []; for (const [w, pos, q] of REF.axes) { if (pos || w < 50) continue; const L = R.points(q); for (let i = 0; i + 1 < L.length; i++) { const l = Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); if (l < 14) continue; const x = (L[i][0] + L[i + 1][0]) / 2, z = (L[i][1] + L[i + 1][1]) / 2, nx = (L[i + 1][1] - L[i][1]) / l, nz = -(L[i + 1][0] - L[i][0]) / l, f = (d: number) => s.roadAt(x + nx * d, z + nz * d); if (f(0).fade >= 1 && f(0).road > 2 && [-7, 7].every((d) => f(d).road < -3 && f(d).lot < -3 && !R.bati(x + nx * d, z + nz * d, 3)) && !s.trees.x.some((a: number, k: number) => Math.hypot(a - x, s.trees.z[k] - z) < 13)) P.push([x, z, nx, nz]); } }
    const take = [0, 1, 2, 3].map((k) => P[Math.floor((k + 0.5) * P.length / 4)]);
    const cx = document.createElement('canvas'); cx.width = 1000; cx.height = 560; const g = cx.getContext('2d', { willReadFrequently: true })!;
    const vue = (x: number, z: number) => { const y = s.H(x, z), c = s.camera; s.teleport(x, z + 60, 0); for (let i = 0; i < 2; i++) { s.nearNow(); c.position.set(x, y + 34, z + 0.02); c.lookAt(x, y, z); c.updateMatrixWorld(true); s.renderInfo(); } g.drawImage(cv, 0, 0, 1000, 560); return (a: number, b: number) => { const v = new T.Vector3(a, s.H(a, b), b).project(c), d = g.getImageData(Math.round((v.x + 1) * 500) - 4, Math.round((1 - v.y) * 280) - 4, 9, 9).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return t / 81; }; };
    for (const h of [11, 17.6, 21]) { s.setHour(h); for (const [x, z, nx, nz] of take) { const L = vue(x, z), road = (L(x + nx * 1.3, z + nz * 1.3) + L(x - nx * 1.3, z - nz * 1.3)) / 2, snow = (L(x + nx * 7, z + nz * 7) + L(x - nx * 7, z - nz * 7)) / 2; out.push([h, Math.round(x), Math.round(z), +road.toFixed(1), +snow.toFixed(1)]); } }
    s.setHour(11); const L = vue(-770, -800), lot = L(-770, -800);   // grand parking d'Aime 2000
    // la carte : gris au milieu d'une route loin des pistes
    s.toggleMap(true); const m = document.getElementById('bigmap') as HTMLCanvasElement, k = m.getContext('2d')!; const px = P.map(([x, z]) => { const [a, b] = s.mapXY(x, z); return [...k.getImageData(Math.round(a), Math.round(b), 1, 1).data]; }); s.toggleMap(false);
    return { n: P.length, out, lot: +lot.toFixed(1), px };
  }, REF as any);
  console.log(JSON.stringify({ ...r, px: undefined }));
  expect(r.n).toBeGreaterThan(8);
  for (const [h, x, z, road, snow] of r.out) expect.soft(road, `${h} h (${x}, ${z}) : chaussée ${road}, neige ${snow}`).toBeLessThan(snow * (h > 20 ? 0.85 : 0.75));
  const jour = r.out.filter((q: number[]) => q[0] === 11), moy = (k: number) => jour.reduce((t: number, q: number[]) => t + q[k], 0) / jour.length;
  expect.soft(r.lot, 'parking plus clair que la route').toBeGreaterThan(moy(3) * 1.1); expect.soft(r.lot, 'parking plus sombre que la neige').toBeLessThan(moy(4) * 0.95);
  // carte : gris moyen, sans teinte, sur la plupart des points (les autres sont sous une piste, une icône ou un nom)
  const gris = r.px.filter((q: number[]) => { const m = (q[0] + q[1] + q[2]) / 3; return m > 90 && m < 190 && Math.max(q[0], q[1], q[2]) - Math.min(q[0], q[1], q[2]) < 40; }).length;
  expect.soft(gris / r.n, 'routes grises sur la carte').toBeGreaterThan(0.65);
  await expectNoErrors(page);
  await page.context().close();
});
