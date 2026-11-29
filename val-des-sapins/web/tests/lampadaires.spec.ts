/* T15b : lampadaires et lampe frontale.
   - Placement : aucun mât dans un bâtiment ou une terrasse, dans le couloir d'une piste, sous une remontée, dans un
     tunnel, contre un arbre ; nombre de lampadaires, plus grand écart le long de chaque piste.
   - Jour (10 h) : rien d'allumé, aucune lumière ajoutée à la scène.
   - Nuit (21 h) : la neige est plus claire sous un mât qu'à mi-chemin, et qu'en hors-piste loin de tout (mesuré sur
     l'image) ; la frontale éclaire la neige devant le skieur ; l'allumer ne recompile aucun nuanceur ; le nombre de
     lumières reste fixe quand on se déplace ; appels de dessin sous les plafonds ; aucun nuanceur en erreur, dans
     chaque préréglage et sur tactile. */
import { test, expect, type Page, type Browser } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

/** luminance moyenne (0–255) du centre de l'image */
async function lum(page: Page, box = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }) {
  const vp = page.viewportSize()!, png = await page.screenshot({ type: 'png', clip: { x: vp.width * box.x, y: vp.height * box.y, width: vp.width * box.w, height: vp.height * box.h } });
  return page.evaluate(async (b64) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d')!; g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data;
    let s = 0; for (let k = 0; k < d.length; k += 4) s += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
    return s / (d.length / 4);
  }, png.toString('base64'));
}
/** vue plongeante sur un point du relief, de nuit */
async function lookDown(page: Page, x: number, z: number) {
  await page.evaluate(([x, z]) => { const s = (window as any).__ski, T = s.THREE, y = s.H(x, z); s.photo({ from: new T.Vector3(x + 0.01, y + 26, z + 0.01), at: new T.Vector3(x, y, z) }); }, [x, z]);
  await pump(page, 3, 1 / 60);
}

test('lampadaires : placement, jour éteint, nuit allumée, frontale', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const shaderErrors: string[] = [];
  page.on('console', (m) => { if (/not compiled|Shader Error|program not valid/i.test(m.text())) shaderErrors.push(m.text().slice(0, 200)); });
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const pl = await page.evaluate(() => {
    const s = (window as any).__ski, L = s.LAMPS, bad: string[] = [];
    const rect = (px: number, pz: number, b: any, m: number) => { const dx = px - b.x, dz = pz - b.z, c = Math.cos(b.rot), sn = Math.sin(b.rot); return Math.abs(dx * c - dz * sn) < b.w / 2 + m && Math.abs(dx * sn + dz * c) < b.d / 2 + m; };
    for (const l of L.list) {
      if (s.BUILDINGS.some((b: any) => Math.abs(b.x - l.x) < 100 && Math.abs(b.z - l.z) < 100 && rect(l.x, l.z, b, 1))) bad.push('bâtiment');
      if (s.PISTES.some((p: any) => !p.hidden && p.samples && p.samples.some((q: any) => Math.hypot(q.x - l.x, q.z - l.z) < p.w / 2 + 1))) bad.push('piste');
      for (const R of s.LIFTS) { const ax = R.b[0], az = R.b[1], dx = R.t[0] - ax, dz = R.t[1] - az, l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((l.x - ax) * dx + (l.z - az) * dz) / l2)); if (Math.hypot(l.x - ax - dx * t, l.z - az - dz * t) < 7.5) bad.push('remontée ' + R.name); }
      for (const T of s.tunnels) { const q = s.tunnelLocal ? s.tunnelLocal(T, l.x, l.z, 3) : null; if (q && q.s > -10 && q.s < T.len + 10 && Math.abs(q.w) < T.hw + 4) bad.push('tunnel'); }
      for (let i = 0; i < s.trees.x.length; i++) if (Math.abs(s.trees.x[i] - l.x) < 1.5 && Math.abs(s.trees.z[i] - l.z) < 1.5 && Math.hypot(s.trees.x[i] - l.x, s.trees.z[i] - l.z) < 1.5) { bad.push('arbre'); break; }
    }
    const long = L.perPiste.filter((p: any) => p.len >= 120);
    return { n: L.list.length, piste: L.piste, village: L.village, bad: bad.slice(0, 10), nbad: bad.length, maxGap: Math.max(...long.map((p: any) => p.maxGap)), worst: long.slice().sort((a: any, b: any) => b.maxGap - a.maxGap).slice(0, 5), noLamp: L.perPiste.filter((p: any) => p.n === 0).map((p: any) => p.name + ' (' + p.len + ' m)'), rejected: L.rejected };
  });
  console.log('placement', JSON.stringify(pl));
  expect(pl.nbad).toBe(0);
  expect(pl.piste).toBeGreaterThan(800);
  expect(pl.village).toBeGreaterThan(500);
  expect(pl.maxGap).toBeLessThan(160);   // pistes de plus de 120 m : jamais plus de 160 m sans lampadaire
  // jour : rien d'allumé, aucune lumière ajoutée
  const day = await page.evaluate(() => { const s = (window as any).__ski; s.setHour(10); return { on: s.LAMPS.on, glow: s.LAMPS.glow.visible, lights: s.scene.children.filter((o: any) => o.isLight).length, inScene: s.LAMPS.lightsIn }; });
  expect(day.on).toBe(0); expect(day.glow).toBe(false); expect(day.inScene).toBe(false);
  // nuit : lumières en nombre fixe
  const night = await page.evaluate(() => { const s = (window as any).__ski; s.setHour(21); return { on: s.LAMPS.on, glow: s.LAMPS.glow.visible, lights: s.scene.children.filter((o: any) => o.isLight).length, K: s.LAMPS.K }; });
  expect(night.on).toBe(1); expect(night.glow).toBe(true); expect(night.lights).toBe(day.lights + night.K + 1);
  // luminance de la neige, vue plongeante : sous un mât de piste, à mi-chemin du suivant, hors-piste loin de tout
  const pts = await page.evaluate(() => {
    const s = (window as any).__ski, L = s.LAMPS.list.filter((l: any) => l.kind === 'piste');
    const a = L.find((l: any) => { const b = L.find((m: any) => m !== l && m.piste === l.piste && Math.abs(Math.hypot(m.x - l.x, m.z - l.z) - 44) < 6); return b && !s.LAMPS.list.some((m: any) => m !== l && m !== b && Math.hypot(m.x - (l.x + b.x) / 2, m.z - (l.z + b.z) / 2) < 30); });
    const b = L.find((m: any) => m !== a && m.piste === a.piste && Math.abs(Math.hypot(m.x - a.x, m.z - a.z) - 44) < 6);
    let far = null; for (let k = 0; k < 6000 && !far; k++) { const x = -1200 + (k % 70) * 34, z = -1200 + Math.floor(k / 70) * 34; if (s.zoneAt(x, z) < 0 && !s.LAMPS.list.some((m: any) => Math.hypot(m.x - x, m.z - z) < 180)) far = [x, z]; }
    return { under: [a.hx, a.hz], mid: [(a.hx + b.hx) / 2, (a.hz + b.hz) / 2], far };
  });
  const L: Record<string, number> = {};
  for (const k of ['under', 'mid', 'far'] as const) { await lookDown(page, (pts as any)[k][0], (pts as any)[k][1]); L[k] = await lum(page); }
  console.log('luminance', JSON.stringify(L), JSON.stringify(pts));
  expect(L.under).toBeGreaterThan(L.mid * 1.25);
  expect(L.mid).toBeGreaterThan(L.far);
  // frontale : hors-piste, devant le skieur ; aucun nuanceur recompilé
  await page.evaluate(([x, z]) => { const s = (window as any).__ski; s.teleport(x, z, 0); s.clear(); s.camNow(); s.photo(null); s.toggleHeadlamp(false); }, pts.far as number[]);
  await pump(page, 30, 1 / 60);
  const p0 = await page.evaluate(() => (window as any).__ski.programs());
  const off = await lum(page, { x: 0.3, y: 0.42, w: 0.4, h: 0.4 });
  await page.evaluate(() => (window as any).__ski.toggleHeadlamp(true));
  await pump(page, 3, 1 / 60);
  const on = await lum(page, { x: 0.3, y: 0.42, w: 0.4, h: 0.4 });
  const p1 = await page.evaluate(() => (window as any).__ski.programs());
  console.log('frontale', off, on, 'programmes', p0, p1);
  expect(on).toBeGreaterThan(off * 1.4);
  expect(p1).toBe(p0);
  // déplacement de 300 m : toujours le même nombre de lumières
  const moved = await page.evaluate(() => { const s = (window as any).__ski; s.teleport(s.P.pos.x + 300, s.P.pos.z, 0); s.clear(); return 0; });
  await pump(page, 10, 1 / 60);
  const lightsAfter = await page.evaluate(() => (window as any).__ski.scene.children.filter((o: any) => o.isLight).length);
  expect(moved).toBe(0); expect(lightsAfter).toBe(night.lights);
  // retour au jour : tout s'éteint, les lumières sortent de la scène
  const back = await page.evaluate(() => { const s = (window as any).__ski; s.toggleHeadlamp(false); s.setHour(10); return { lights: s.scene.children.filter((o: any) => o.isLight).length, on: s.LAMPS.on, hemi: s.hemi.intensity }; });
  expect(back.lights).toBe(day.lights); expect(back.on).toBe(0); expect(back.hemi).toBe(0.32);
  expect(shaderErrors).toEqual([]);
  await expectNoErrors(page);
});

async function nightCost(browser: Browser, touch: boolean, q: string) {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1000, height: 560 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errs: string[] = [];
  page.on('console', (m) => { if (/not compiled|Shader Error|program not valid/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await openGame(page, 'web');
  await page.evaluate((q) => (window as any).__ski.quality(q), q);
  await start(page);
  await page.evaluate(() => { const s = (window as any).__ski, v = s.villageLabels.find((x: any) => x.name === 'Plagne Centre'); s.teleport(v.x + 40, v.z + 60, Math.PI); s.camNow(); s.nearNow(); s.setHour(21); s.toggleHeadlamp(true); });
  await pump(page, 3);
  const r = await page.evaluate(() => (window as any).__ski.renderInfo());
  await ctx.close();
  return { calls: r.calls, tris: r.tris, errs };
}

test('lampadaires : coût de nuit et nuanceurs, dans chaque préréglage', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const out: Record<string, unknown> = {};
  for (const [touch, q] of [[false, 'medium'], [true, 'medium'], [false, 'low'], [false, 'high'], [false, 'ultra'], [true, 'low']] as const) {
    const r = await nightCost(browser, touch, q); out[(touch ? 'tactile-' : 'ordinateur-') + q] = r;
    expect(r.errs).toEqual([]);
    if (q === 'medium') expect(r.calls).toBeLessThan(touch ? 400 : 1700);
  }
  console.log('nuit', JSON.stringify(out));
});
