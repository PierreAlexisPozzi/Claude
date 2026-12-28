/* S10, lots 1 et 1 bis : la station telle qu'elle est sur le terrain (src/game/station-ajouts.ts, assets/batiments_cales.json).
   Références :
   - tests/baselines/station-ign.json : contours de la BD TOPO de l'IGN (356 bâtiments de 40 m² et plus, en service) ;
   - tests/baselines/station-laser.json : relevé LiDAR HD de l'IGN dans ces contours, au pas de 1 m (hauteur au-dessus du sol et
     altitude du toit), produits par tools/bdtopo_ajouts.py. Une case est vide si le laser y est à moins de 2 m du sol, ou si
     elle est hors de tout contour (à 2 m près) : un arbre ne compte pas pour un bâtiment. Tout est recalculé ici à partir
     de ce qui est réellement construit dans la page ;
   - tests/baselines/station-avant.json : ce qui ne doit pas bouger (relief, pistes, remontées, chronos : relevés avant le
     lot 1 bis), les places des bâtiments et de ce qui les suit (lot 1 bis) et les coûts d'avant S10
     (VDS_WRITE_STATION=fixe, places ou vues, contre la version voulue, pour les refaire). */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { openGame, start, pump, expectNoErrors } from './helpers';

const FILE = path.resolve('tests/baselines/station-avant.json'), WRITE = process.env.VDS_WRITE_STATION;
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

const ENSEIGNES = { ordinateur: 15, telephone: 14 };   // comme avant : sur téléphone, la pharmacie d'OSM est dans un bâtiment sans commerce

/* ---- mesures contre le relevé laser (cases de 1 m, repère du jeu décalé de 1400) ---- */
const N = 2800, PENTE: Record<string, number> = { v: 0.5, h: 0.58 };
function releve() {
  const L = JSON.parse(fs.readFileSync(path.resolve('tests/baselines/station-laser.json'), 'utf8')), un = (t: string) => zlib.inflateSync(Buffer.from(t, 'base64'));
  const H = un(L.hauteur), b = un(L.toit), T = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  for (let j = 0; j < N; j++) for (let i = 1; i < N; i++) T[j * N + i] += T[j * N + i - 1];
  return { H, T, plein: (k: number) => H[k] >= 5, haut: (k: number) => T[k] !== 0, gare: new Set<string>(L.gare) };   // plein : 2 m et plus ; haut : 2,5 m et plus, dans un contour
}
type Poly = number[][];
/** cases dont le centre est dans le polygone (règle pair-impair) */
function cases(P: Poly): number[] {
  const out: number[] = [], zs = P.map((q) => q[1]);
  for (let j = Math.max(0, Math.floor(Math.min(...zs)) + 1400); j <= Math.min(N - 1, Math.ceil(Math.max(...zs)) + 1400); j++) {
    const z = j - 1399.5, x: number[] = [];
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[1] > z) !== (b[1] > z)) x.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }); x.sort((a, b) => a - b);
    for (let k = 0; k + 1 < x.length; k += 2) for (let i = Math.max(0, Math.ceil(x[k] + 1399.5)); i <= Math.min(N - 1, Math.floor(x[k + 1] + 1399.5)); i++) out.push(j * N + i);
  }
  return out;
}
const rect = (x: number, z: number, rot: number, u0: number, u1: number, v0: number, v1: number): Poly => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [x + u * Math.cos(rot) + v * Math.sin(rot), z - u * Math.sin(rot) + v * Math.cos(rot)]);
const boite = (b: any) => rect(b.x, b.z, b.rot, -b.w / 2, b.w / 2, -b.d / 2, b.d / 2);
function mesure(g: any) {
  const R = releve(), pct = (v: number) => Math.round(v * 1000) / 10, plus = new Set<string>();
  // altitude du toit réel : faîte (95e centile) sous un toit à pans, niveau courant (75e) sous un toit plat
  const toit = (C: number[], pans: boolean) => { const v = C.filter(R.haut).map((k) => R.T[k] / 4).sort((a, b) => a - b); return v.length > 5 ? v[Math.min(v.length - 1, Math.floor(v.length * (pans ? 0.95 : 0.75)))] : null; };
  const O = new Uint8Array(N * N), A = new Uint8Array(N * N), dO: number[] = [], dA: number[] = []; let vO = 0, nO = 0, vA = 0, nA = 0;
  for (const b of g.bat) {
    const C = cases(boite(b)), v = C.filter((k) => !R.plein(k)).length, pans = b.type === 'woodres' || b.type === 'chalet'; vO += v; nO += C.length; C.forEach((k) => { O[k] = 1; });
    if (v > 0.35 * C.length) plus.add(`${b.type} (${Math.round(b.x)}, ${Math.round(b.z)}) ${pct(v / C.length)} %`);
    const t = toit(C, pans), h = b.type === 'chalet' ? b.n * 2.9 + 0.6 * (b.d / 2 + 0.9) : b.type === 'woodres' ? 3.4 + b.floors * 2.9 + 0.55 * (b.d / 2 + 0.9) : b.type === 'paquebot' ? b.gf + b.floors * 2.9 + 0.5 : b.gf + (b.floors - 1) * 2.9 + 0.9;
    if (t !== null) dO.push(b.top + h - t);
  }
  for (const b of g.soc) for (const k of cases(boite(b))) O[k] = 1;
  for (const p of g.add) {
    const C = cases(p.pts), v = C.filter((k) => !R.plein(k)).length, pans = p.st in PENTE; if (!C.length) continue;
    if (v > 0.35 * C.length) plus.add(`ajout (${Math.round(p.x)}, ${Math.round(p.z)}) ${pct(v / C.length)} %`);
    for (const k of C) if (!O[k] && !A[k]) { A[k] = 1; nA++; if (!R.plein(k)) vA++; }
    const w = p.pts.map((q: number[]) => -q[0] * Math.sin(p.axis) + q[1] * Math.cos(p.axis)), t = toit(C, pans);   // largeur en travers du faîtage
    if (t !== null) dA.push(p.e + (pans ? PENTE[p.st] * (Math.max(...w) - Math.min(...w)) / 2 : 0.9) - t);
  }
  // la gare du Funiplagne : ses contours, son plan dans le jeu
  const F = g.funi, G = g.gare, plan = [rect(G.x, G.z, G.yaw, F.x0, F.x1, F.z0, F.z1), ...F.wing.map((w: number[]) => rect(G.x, G.z, G.yaw, F.wx0, F.x0, w[0], w[1]))];
  const reel = IGN.filter(([id]) => R.gare.has(id)).map(([, , f]) => { const P: Poly = []; for (let i = 0; i < f.length; i += 2) P.push([f[i] / 10, f[i + 1] / 10]); return P; });
  const seg = (x: number, z: number, P: Poly) => Math.min(...P.map((a, i) => { const b = P[(i + 1) % P.length], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t); }));
  const xz = (k: number) => [k % N - 1399.5, Math.floor(k / N) - 1399.5], pris = (L: Poly[]) => new Set(L.flatMap(cases)), a = pris(plan), b = pris(reel);
  const loin = (M: Set<number>, B: Set<number>, L: Poly[]) => Math.max(0, ...[...M].filter((k) => !B.has(k)).map((k) => { const [x, z] = xz(k); return Math.min(...L.map((P) => seg(x, z, P))); }));
  const ecart = Math.max(loin(a, b, reel), loin(b, a, plan));
  const vol = g.bat.map((q: any) => ({ P: boite(q), n: `${q.type} (${Math.round(q.x)}, ${Math.round(q.z)})` })).concat(g.add.map((p: any) => ({ P: p.pts, n: `ajout (${Math.round(p.x)}, ${Math.round(p.z)})` })));
  let passage = 1e9, pres = ''; const abords: string[] = [];
  for (const q of vol) {
    const d = Math.min(...plan.flatMap((P) => P.map((c) => seg(c[0], c[1], q.P))), ...q.P.flatMap((c: number[]) => plan.map((P) => seg(c[0], c[1], P)))); if (d < passage) { passage = d; pres = q.n; }
    let m = 0; for (const k of cases(q.P)) { const [x, z] = xz(k); if (Math.hypot(x - G.x, z - G.z) > 60 || R.plein(k)) continue; let e = 9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (R.plein(k + i * N + j)) e = Math.min(e, Math.hypot(i, j)); m = Math.max(m, e); }
    if (m > 3) abords.push(`${q.n} ${m.toFixed(1)} m`);
  }
  // couverture de l'emprise réelle haute ; la gare compte avec son plan
  let tot = 0, cov = 0, base = 0; for (let k = 0; k < N * N; k++) if (R.haut(k)) { tot++; if (O[k] || a.has(k)) base++; if (O[k] || A[k] || a.has(k)) cov++; }
  let absents = 0; for (const [, , f] of IGN) { const P: Poly = []; for (let i = 0; i < f.length; i += 2) P.push([f[i] / 10, f[i + 1] / 10]); const C = cases(P).filter(R.haut); if (C.length >= 40 && C.filter((k) => O[k] || A[k] || a.has(k)).length < 0.15 * C.length) absents++; }
  const bon = (l: number[]) => pct(l.filter((v) => Math.abs(v) <= 3).length / l.length);
  return { videAjouts: pct(vA / nA), videOrigine: pct(vO / nO), troisSur: [...plus], couvertureAvant: pct(base / tot), couverture: pct(cov / tot), toitsOrigine: bon(dO), toitsAjouts: bon(dA), volumes: g.bat.length, corps: g.add.length, absents, gare: { ecart: +ecart.toFixed(1), passage: +passage.toFixed(1), pres, abords } };
}

for (const [dev, touch] of DEV) {
  test(`lot 1 bis, critères 1 à 4 : vide, couverture, toits, abords du Funiplagne, passages libres (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch);
    const g = await page.evaluate(() => {
      const s = (window as any).__ski, xz = (q: any) => [q.x ?? q[0], q.z ?? q[1]], L = s.LIFTS.find((l: any) => s.stationStyle(l) === 'funiplagne');
      // passages libres (lot 1, critère 5) : 6 m devant portes et vitrines, pistes, embarquements et arrivées, personnages
      const A = s.ADDED.list, inside = (P: number[][], x: number, z: number) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < P[j][0] + (z - P[j][1]) / (P[i][1] - P[j][1]) * (P[i][0] - P[j][0])) k = !k; return k; };
      const at = (x: number, z: number) => A.some((p: any) => Math.abs(p.x - x) <= p.R && Math.abs(p.z - z) <= p.R && inside(p.pts, x, z));
      const bad: string[] = [], front = (n: string, x: number, z: number, nx: number, nz: number, hw: number) => { for (let f = 0.1; f <= 6; f += 0.35) for (const u of [-hw, 0, hw]) if (at(x + nx * f + nz * u, z + nz * f - nx * u)) { bad.push(n); return; } };
      s.DOORS.forEach((d: any, i: number) => front('porte ' + i, d.x, d.z, d.nx, d.nz, 1));
      s.BUILDINGS.forEach((b: any, i: number) => (b.shopList || []).forEach((q: any) => front('vitrine ' + i, q.x, q.z, q.nx, q.nz, 1.4)));
      for (const p of A) { const c = Math.ceil(p.R); let hit = false; for (let x = -c; x <= c && !hit; x++) for (let z = -c; z <= c && !hit; z++) if (inside(p.pts, p.x + x, p.z + z) && s.zoneAt(p.x + x, p.z + z) >= 0) hit = true; if (hit) bad.push(`piste (${Math.round(p.x)}, ${Math.round(p.z)})`); }
      for (const l of s.LIFTS) for (const [n, q] of [['embarquement', xz(l.board)], ['arrivée', l.out || l.exit]] as any) if (s.addedHit(q[0], q[1], 6)) bad.push(n + ' ' + l.name);
      s.npcs.concat(s.PEOPLE.filter((d: any) => d.n).map((d: any) => d.n)).forEach((n: any) => { if (n.y > -900 && s.addedHit(n.x, n.z, 0.3)) bad.push(`personnage ${n.mode} (${Math.round(n.x)}, ${Math.round(n.z)})`); });
      s.WALK.peds.forEach((n: any, i: number) => (n.route || []).forEach((q: any) => { if (s.addedHit(q.x, q.z, 0.6)) bad.push('trajet ' + i); }));
      return {
        bat: s.BUILDINGS.map((b: any) => ({ x: b.x, z: b.z, rot: b.rot, w: b.w, d: b.d, top: b.top, floors: b.floors, n: (b.sf || 0) + (b.wf || 0), gf: b.gf || 3.4, type: b.type, src: b.src })),
        soc: s.SOCLES.map((b: any) => ({ x: b.x, z: b.z, rot: b.rot, w: b.w, d: b.d })), funi: s.FUNI, gare: { x: L.B.x, z: L.B.z, yaw: L.yaw },
        add: A.map((p: any) => ({ pts: p.pts, e: p.e, st: p.st, axis: p.axis, x: p.x, z: p.z })), bad,
        aveugles: A.filter((p: any) => !p.win.length && p.edges.some((q: any) => 'fb'.includes(q.k) && q.L > 4)).length,
      };
    });
    const r = mesure(g); console.log(dev, JSON.stringify(r));
    expect.soft(r.videAjouts, 'emprise ajoutée dans le vide (%)').toBeLessThanOrEqual(5);
    expect.soft(r.videOrigine, 'volumes d\'origine dans le vide (%)').toBeLessThanOrEqual(10);
    expect.soft(r.troisSur, 'volumes à plus de 35 % dans le vide').toEqual([]);
    expect.soft(r.couverture, 'emprise réelle haute couverte (%)').toBeGreaterThanOrEqual(80);
    expect.soft(r.toitsOrigine, 'toits des volumes d\'origine à 3 m près (%)').toBeGreaterThanOrEqual(90);
    expect.soft(r.toitsAjouts, 'toits des ajouts à 3 m près (%)').toBeGreaterThanOrEqual(90);
    expect.soft(r.gare.ecart, 'plan de la gare du Funiplagne (m)').toBeLessThanOrEqual(3);
    expect.soft(r.gare.abords, 'volumes du jeu à plus de 3 m du bâti réel, à 60 m du Funiplagne').toEqual([]);
    expect.soft(r.gare.passage, 'passage entre la gare et le bâtiment le plus proche (m)').toBeGreaterThanOrEqual(8);
    expect.soft(r.absents, 'bâtiments réels absents').toBeLessThanOrEqual(40);
    expect.soft(g.bad, 'passages gênés').toEqual([]);
    expect.soft(g.aveugles, 'ajouts sans aucune fenêtre').toBe(0);
    // chaque bâtiment laissé de côté figure avec sa raison dans le relevé
    const md = fs.readFileSync(path.resolve('../review/batiments_ajoutes_S10.md'), 'utf8').split('## Laissés de côté')[touch ? 2 : 1];
    expect.soft((md.match(/^\| -?\d+, /gm) || []).length, 'raisons écrites').toBeGreaterThanOrEqual(r.absents);
    await expectNoErrors(page);
    await page.context().close();
  });

  test(`lot 1 bis, critères 5 et 6 : relief, pistes, remontées et chronos inchangés ; tout ce qui suit les bâtiments est là (${dev})`, async ({ browser }) => {
    test.setTimeout(10 * 60_000);
    const page = await open(browser, touch);
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, n = (v: any) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v ?? null);
      const sum = (rows: any[]) => { let h = 2166136261; for (const c of JSON.stringify(rows.map((q) => q.map(n)))) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return rows.length + ':' + (h >>> 0).toString(16); };
      const H: number[] = []; for (let z = -1400; z < 1400; z += 6.25) for (let x = -1400; x < 1400; x += 6.25) H.push(Math.round(s.H(x, z) * 1000));   // tous les sommets de la grille
      const types: Record<string, number> = {}; for (const d of s.DOORS) types[d.type] = (types[d.type] || 0) + 1;
      const enseignes = new Set(s.DOORS.filter((d: any) => d.q).map((d: any) => d.q.k));
      return {
        fixe: {
          relief: sum([H]), pistes: sum(s.PISTES.flatMap((p: any) => p.samples.map((q: any) => [q.x, q.z]))),
          remontees: sum(s.LIFTS.map((L: any) => [L.name, L.board.x, L.board.z, L.total, (L.out || L.exit)[0], (L.out || L.exit)[1]])), chronos: sum(s.CHRONO_GATES.flatMap((g: any) => g.posts.map((q: any) => [q.x ?? q[0], q.z ?? q[1]]))),
        },
        places: {
          horsPiste: sum(s.FREE_LINES.map((l: any) => [l.samples.length, l.samples[0].x, l.samples[0].z])),   // elles contournent les bâtiments
          batiments: sum(s.BUILDINGS.map((b: any) => [b.type, b.x, b.z, b.rot, b.w, b.d, b.top, b.floors])), portes: sum(s.DOORS.map((d: any) => [d.type, d.x, d.z, d.y, d.nx, d.nz, d.bld])),
          commerces: sum(s.BUILDINGS.flatMap((b: any) => (b.shopList || []).map((q: any) => [q.i, q.face, q.x, q.z]))), terrasses: sum(s.DECKS.map((t: any) => [t.cx, t.cz, t.rot, t.W, t.D])),
          obstacles: sum(s.obstacleList.map((o: any) => [o.x, o.z, o.r])), arbres: sum(Array.from(s.trees.x, (x: number, i: number) => [x, s.trees.z[i]])), rochers: sum(Array.from(s.rocks.x, (x: number, i: number) => [x, s.rocks.z[i]])),
          lampadaires: sum(s.LAMPS.list.map((l: any) => [l.x, l.z])), personnages: sum(s.npcs.map((q: any) => [q.mode, q.x, q.z])), gens: sum(s.PEOPLE.filter((d: any) => d.x !== undefined).map((d: any) => [d.x, d.z])),
          trajets: sum(s.WALK.peds.map((q: any) => (q.route || []).flatMap((k: any) => [k.x, k.z]))),
        },
        types, enseignes: enseignes.size, gens: s.PEOPLE.map((d: any) => [d.id, d.x !== undefined && (d.hidden || !s.addedHit(d.x, d.z, 0.3))]),
      };
    });
    console.log(dev, JSON.stringify(r));
    // les intérieurs : tous les genres de commerces, chalets, studio, deux-pièces, hall et local à skis, postes de contrôle
    for (const t of ['skishop', 'food', 'bar', 'boutique', 'office', 'chalet', 'studio', 'apt', 'hall', 'skiroom', 'control', 'controlG']) expect.soft(r.types[t] || 0, t).toBeGreaterThan(0);
    expect.soft(r.enseignes, 'genres de commerces (enseignes)').toBeGreaterThanOrEqual(ENSEIGNES[dev]);
    for (const [id, ok] of r.gens) expect.soft(ok, 'personne ' + id).toBe(true);
    if (WRITE === 'fixe') save('fixe-' + dev, r.fixe); else expect.soft(r.fixe).toEqual(AVANT['fixe-' + dev]);
    if (WRITE === 'places') save('places-' + dev, r.places); else expect.soft(r.places).toEqual(AVANT['places-' + dev]);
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
    if (WRITE === 'vues') { save('vues-' + dev, rows); await page.context().close(); return; }
    const cap = touch ? 400 : 1700, plus = touch ? 12 : 40, ref = new Map((AVANT['vues-' + dev] as [string, number, number][]).map((q) => [q[0], q]));
    console.log(dev, rows.map(([id, c, t]) => `${id} ${ref.get(id)![1]} -> ${c} (${(100 * (t / ref.get(id)![2] - 1)).toFixed(1)} % de triangles)`).join('\n'));
    for (const [id, c] of rows) { const c0 = ref.get(id)![1]; expect.soft(c - c0, id + ' : appels ajoutés').toBeLessThanOrEqual(plus); expect.soft(c, id + ' : plafond').toBeLessThanOrEqual(Math.max(cap, c0 > cap ? c0 + plus : 0)); }
    expect(['ajoutes', 'cales'].reduce((t, n) => t + fs.statSync(path.resolve(`public/assets/batiments_${n}.json`)).size, 0)).toBeLessThanOrEqual(150 * 1024);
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
