/* S07 : des chalets où entrer sur téléphone.
   Références relevées avant la modification (tests/baselines/chalets-telephone.json) : l'ordinateur entier (bâtiments,
   portes, obstacles), les 98 bâtiments du téléphone et leurs portes, les appels de dessin et triangles à chaque point.
   - Critère 1 : sur téléphone, 17 des 18 chalets de l'ordinateur, même place, même taille, même porte.
   - Critère 2 : sur ordinateur, rien ne change.
   - Critère 3 : sur téléphone, les 98 bâtiments d'avant et leurs portes ne changent pas.
   - Cas limites : ni arbre, ni rocher, ni lampadaire, ni personnage dans un chalet ajouté ni devant sa porte.
   - Critère 4 : au plus 400 appels de dessin et 5 % de triangles de plus à Plagne Centre et devant les 18 chalets, vus de
     biais ; face à la porte, mêmes triangles ; aucune vue sous 400 appels ne passe au-dessus, et les trois qui
     dépassaient déjà montent d'au plus 25.
     S10 : aux points « 145 porte » et « 156 porte », la référence est celle mesurée juste avant S10 (432 et 374 appels, au
     lieu de 407 et 343) : le budget de S07 y était presque consommé avant les bâtiments ajoutés, qui sont voulus. Les 35
     autres points gardent la référence de S07.
   - Critère 5 : on arrive à ski aux 17 portes ; sur trois chalets, « Entrer » s'affiche, on entre et on ressort au bouton
     tactile. */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors } from './helpers';

// le chalet de rang 151 n'existe que sur ordinateur (plafond d'appels de dessin, voir LATE_SKIP dans buildings.ts)
const kept = (x: number, z: number) => Math.hypot(x - 188, z + 1216) > 12;
const REF = JSON.parse(fs.readFileSync(path.resolve('tests/baselines/chalets-telephone.json'), 'utf8'));
type Row = (string | number | null)[];

async function open(browser: Browser, touch: boolean): Promise<Page> {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1000, height: 560 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await openGame(page, 'web');
  expect(await page.evaluate(() => document.body.classList.contains('touch'))).toBe(touch);
  return page;
}

/** bâtiments, portes et obstacles, au centimètre ou mieux (même forme que la référence) */
const relevé = (page: Page) => page.evaluate(() => {
  const s = (window as any).__ski, r = (v: number) => (v == null ? null : +v.toFixed(3));
  return {
    buildings: s.BUILDINGS.map((b: any) => [b.type, r(b.x), r(b.z), r(b.rot), r(b.w), r(b.d), r(b.top), r(b.y0), b.floors ?? null, (b.shopList || []).map((q: any) => q.i + ':' + q.face).join(' '), b.terrace ? r(b.terrace.L) : null]),
    doors: s.DOORS.map((d: any) => [d.type, r(d.x), r(d.z), r(d.y), r(d.nx), r(d.nz), d.bld ?? null]),
    obstacles: s.obstacleList.map((o: any) => [r(o.x), r(o.z), r(o.r)]),
  };
});
/** plus grand écart entre deux lignes de nombres ; Infinity si une case non numérique diffère */
const gap = (a: Row, b: Row) => a.reduce((m: number, v, i) => (typeof v === 'number' && typeof b[i] === 'number' ? Math.max(m, Math.abs(v - (b[i] as number))) : v === b[i] ? m : Infinity), 0);
const maxGap = (a: Row[], b: Row[]) => (a.length === b.length ? a.reduce((m, q, i) => Math.max(m, gap(q, b[i])), 0) : Infinity);

test('critère 2 : ordinateur inchangé (bâtiments, portes, obstacles)', async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const page = await open(browser, false), r = await relevé(page);
  expect([r.buildings.length, r.obstacles.length]).toEqual([155, 447]);
  expect(maxGap(r.buildings, REF.desktop.buildings)).toBeLessThan(0.01);
  expect(maxGap(r.doors, REF.desktop.doors)).toBeLessThan(0.01);
  expect(maxGap(r.obstacles, REF.desktop.obstacles)).toBeLessThan(0.01);
  await page.context().close();
});

test('critères 1 et 3 : 17 des 18 chalets de l\'ordinateur en plus, le reste du téléphone inchangé', async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const page = await open(browser, true), r = await relevé(page), n = REF.touch.buildings.length;
  // critère 3 : les 98 premiers bâtiments, leurs portes et tous les obstacles d'avant
  expect(n).toBe(97);   // S10, lot 1 bis : 98 avant, un immeuble sans volume réel retiré
  expect(maxGap(r.buildings.slice(0, n), REF.touch.buildings)).toBeLessThan(0.01);
  expect(maxGap(r.doors.filter((d: Row) => d[0] !== 'chalet'), REF.touch.doors)).toBeLessThan(0.01);
  const obst = new Set(r.obstacles.map(String));
  expect(REF.touch.obstacles.filter((o: Row) => !obst.has(String(o)))).toEqual([]);
  // critère 1 : rien d'autre que ces 17 chalets ; type, x, z, rot, w, d, top, y0 (les commerces et la terrasse de deux
  // d'entre eux restent propres à l'ordinateur)
  const added = r.buildings.slice(n), pc = REF.desktop.buildings.filter((b: Row) => b[0] === 'chalet' && kept(b[1] as number, b[2] as number));
  expect(added.length).toBe(17);
  expect(maxGap(added.map((b: Row) => b.slice(0, 8)), pc.map((b: Row) => b.slice(0, 8)))).toBeLessThan(0.01);
  // une porte chacun, à la même place, tournée du même côté
  const dT = r.doors.filter((d: Row) => d[0] === 'chalet'), dPc = REF.desktop.doors.filter((d: Row) => d[0] === 'chalet' && kept(d[1] as number, d[2] as number));
  expect(dT.map((d: Row) => d[6])).toEqual(added.map((_: Row, i: number) => n + i));
  expect(maxGap(dT.map((d: Row) => d.slice(0, 6)), dPc.map((d: Row) => d.slice(0, 6)))).toBeLessThan(0.01);

  // cas limites : l'emprise et le seuil sont libres
  const near = await page.evaluate((n) => {
    const s = (window as any).__ski, out: Record<string, { wall: number; sill: number }> = {};
    const sets: Record<string, [number, number][]> = {
      arbre: s.trees.x.map((x: number, i: number) => [x, s.trees.z[i]]), rocher: s.rocks.x.map((x: number, i: number) => [x, s.rocks.z[i]]),
      lampadaire: s.LAMPS.list.map((l: any) => [l.x, l.z]), personnage: s.npcs.map((q: any) => [q.x, q.z]).concat(s.PEOPLE.filter((d: any) => d.n).map((d: any) => [d.n.x, d.n.z])),
    };
    for (const k in sets) {
      let wall = Infinity, sill = Infinity;
      for (let i = n; i < s.BUILDINGS.length; i++) {
        const b = s.BUILDINGS[i], d = s.DOORS.find((q: any) => q.bld === i && q.type === 'chalet'), c = Math.cos(b.rot), sn = Math.sin(b.rot);
        for (const [x, z] of sets[k]) {
          const dx = x - b.x, dz = z - b.z;
          wall = Math.min(wall, Math.max(Math.abs(dx * c - dz * sn) - b.w / 2, Math.abs(dx * sn + dz * c) - b.d / 2)); sill = Math.min(sill, Math.hypot(x - d.ax, z - d.az));
        }
      }
      out[k] = { wall: +wall.toFixed(2), sill: +sill.toFixed(2) };
    }
    return out;
  }, n);
  console.log('distances (m) au mur et au seuil', JSON.stringify(near));
  // aucun mât dans l'axe des portes (couloir de 1,5 m de part et d'autre, sur 7 m)
  const masts = await page.evaluate(() => { const s = (window as any).__ski, out: any[] = []; s.DOORS.forEach((d: any, id: number) => { if (d.type === 'chalet') for (const l of s.LAMPS.list) { const x = l.x - d.x, z = l.z - d.z, f = x * d.nx + z * d.nz, u = Math.abs(x * d.nz - z * d.nx); if (f > 0 && f < 7 && u < 1.5) out.push([id, +f.toFixed(2), +u.toFixed(2)]); } }); return out; });
  expect(masts, 'lampadaire devant une porte').toEqual([]);
  for (const k in near) { expect(near[k].wall, k).toBeGreaterThan(1.5); expect(near[k].sill, k).toBeGreaterThan(1.8); }
  await expectNoErrors(page);
  await page.context().close();
});

test('critère 4 : appels de dessin et triangles à Plagne Centre et devant les 18 chalets (téléphone, Moyenne)', async ({ browser }) => {
  test.setTimeout(20 * 60_000);
  const page = await open(browser, true);
  expect(await page.evaluate(() => (window as any).__ski.BUILDINGS.filter((b: any) => b.type === 'chalet').length)).toBe(17);
  await page.evaluate(() => (window as any).__ski.quality('medium'));
  await start(page);
  await pump(page, 2);
  const rows: any[] = [];
  for (const [name, x, z, yaw, calls0, tris0] of REF.points) {
    const m = await page.evaluate(([x, z, yaw]) => {
      const s = (window as any).__ski, go = () => { s.teleport(x, z, yaw); s.camNow(); s.nearNow(); };
      go(); (window as any).__pump(2); go(); return s.renderInfo();
    }, [x, z, yaw]);
    rows.push({ name, calls0, calls: m.calls, tris0, tris: m.tris, pct: +((m.tris / tris0 - 1) * 100).toFixed(2) });
  }
  console.log(rows.map((r) => `${r.name} : ${r.calls0} -> ${r.calls} appels, ${r.tris0} -> ${r.tris} triangles (${r.pct} %)`).join('\n'));
  for (const r of rows) {
    expect.soft(r.pct, r.name).toBeLessThanOrEqual(5);
    // « biais » : le point de mesure de la fiche, à une douzaine de mètres du chalet. « porte » : 10 m devant la porte, face
    // à elle ; trois de ces vues dépassaient 400 appels sans aucun chalet (407, 401, 487).
    expect.soft(r.calls, r.name).toBeLessThanOrEqual(r.calls0 <= 400 ? 400 : r.calls0 + 25);
  }
  await page.context().close();
});

test('critère 5 : arriver devant un chalet, entrer et ressortir au bouton tactile', async ({ browser }) => {
  test.setTimeout(15 * 60_000);
  const page = await open(browser, true);
  await start(page);
  await page.evaluate(() => { const s = (window as any).__ski; s.INSIDE.quiet = true; s.setPlayHour(10); });
  await pump(page, 2);
  // pilote : départ à 6 m du seuil, cap sur la porte ; il pousse sur le plat et en montée, se laisse glisser en descente,
  // freine au-delà de 2,5 m/s ; il essaie plusieurs directions (0 = droit devant la porte), comme on contourne un dévers
  await page.evaluate(() => {
    const w = window as any, s = w.__ski, P = s.P;
    w.__toDoor = (id: number) => {
      const d = s.DOORS[id];
      for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
        const a = d.yaw + k * 0.25, x = d.ax + Math.sin(a) * 6, z = d.az + Math.cos(a) * 6;
        s.teleport(x, z, Math.atan2(d.ax - x, d.az - z)); s.clear(); s.stepSim(s.STEP);
        if (s.nearDoor()) continue;
        for (let t = 0; t < 20; t += s.STEP) {
          P.yaw = Math.atan2(d.ax - P.pos.x, d.az - P.pos.z);
          const v = P.vel.length(), rise = s.H(P.pos.x + Math.sin(P.yaw), P.pos.z + Math.cos(P.yaw)) - P.pos.y;
          s.input.up = rise > -0.1 && v < 1.5; s.input.down = v > 2.5; s.stepSim(s.STEP);
          if (s.nearDoor()?.door === d) { s.clear(); P.vel.set(0, 0, 0); return { ok: true, k, t: +t.toFixed(1) }; }
        }
      }
      s.clear(); return { ok: false, k: null, t: null };
    };
  });
  const D = await page.evaluate(() => { const w = window as any; return w.__ski.DOORS.map((d: any, id: number) => [d, id]).filter(([d]: any) => d.type === 'chalet').map(([, id]: any) => ({ id, ...w.__toDoor(id) })); });
  console.log('arrivée à ski, 17 portes', JSON.stringify(D));
  expect(D.length).toBe(17);
  expect(D.filter((d: any) => !d.ok)).toEqual([]);
  const ids = [D[0].id, D[3].id, D[15].id];   // deux à Plagne 1800, celui de Plagne Villages
  // vrai toucher au centre du bouton de contexte (le bouton doit être celui qui reçoit le doigt)
  const tap = async (label: string) => {
    const b = await page.evaluate(() => { const e = document.getElementById('bCtx')!, r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, hidden: e.hidden, text: e.textContent, top: !!t && e.contains(t) }; });
    expect(b.hidden, label).toBe(false); expect(b.text).toContain(label); expect(b.top, label).toBe(true);
    await page.touchscreen.tap(b.x, b.y);
    await pump(page, 2, 0.06);
  };
  for (const id of ids) {
    const a = await page.evaluate((id) => (window as any).__toDoor(id), id);
    expect(a.ok, 'arrivé au seuil ' + id).toBe(true);
    await pump(page, 2, 0.06);
    await tap('Entrer');
    const inside = await page.evaluate((id) => { const s = (window as any).__ski; return { open: s.INSIDE.open, own: s.INSIDE.door === s.DOORS[id], type: s.INSIDE.door?.type }; }, id);
    expect(inside).toEqual({ open: true, own: true, type: 'chalet' });
    await page.evaluate(() => { const s = (window as any).__ski; s.interiorTick(120, 1 / 60); });   // passé le délai de l'entrée, « Sortir » s'affiche
    await pump(page, 2, 0.06);
    await tap('Sortir');
    const out = await page.evaluate((id) => { const s = (window as any).__ski, d = s.DOORS[id], P = s.P; return { open: s.INSIDE.open, d: Math.hypot(P.pos.x - d.ax, P.pos.z - d.az), yaw: Math.abs(Math.atan2(Math.sin(P.yaw - d.yaw), Math.cos(P.yaw - d.yaw))), state: P.state }; }, id);
    console.log('chalet, porte ' + id, JSON.stringify({ ...a, ...out }));
    expect(out.open).toBe(false); expect(out.state).toBe('ski');
    expect(out.d).toBeLessThan(1); expect(out.yaw).toBeLessThan(0.3);   // une ou deux images de glisse après la sortie
  }
  await expectNoErrors(page);
  await page.context().close();
});
