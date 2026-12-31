/* S06 : intérieurs chaleureux (critères 5 à 8 de la fiche).
   - Coût : appels de dessin et triangles de la pièce, temps de construction, compilation faite par warmInteriors.
   - Mémoire : 10 entrées et sorties ne font plus croître géométries et textures après la 2e.
   - Porte : E deux fois en moins de 0,6 s, on reste ; ensuite, près de la porte, E fait sortir.
   - HUD : dans une pièce, plus rien du ski ; tout revient dehors (ordinateur, téléphone debout et couché).
   Sur tactile, le monde n'a aucun chalet (les 90 plus grands bâtiments seulement) : le chalet y est mesuré derrière la
   porte d'un studio, avec le même code et le même éclairage. */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

const HOME = ['chalet', 'apt', 'studio', 'bar'];
async function open(browser: Browser, w: number, h: number, touch: boolean, quality: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await openGame(page, 'web');
  await page.evaluate((q) => { const s = (window as any).__ski; s.quality(q); s.INSIDE.quiet = true; }, quality);
  await start(page); await pump(page, 2);
  return page;
}

/** entre dans au plus `max` pièces de chaque type et relève les coûts */
const costs = (page: Page, max: number) => page.evaluate(([types, max]) => {
  const s = (window as any).__ski, out: any = {};
  s.setPlayHour(21); s.warmInteriors();
  for (const t of types as string[]) {
    let list = s.DOORS.filter((d: any) => d.type === t);
    const real = list.length > 0;
    if (!real) list = s.DOORS.filter((d: any) => d.type === 'studio').map((d: any) => ({ ...d, type: t, kind: t, floor: 0 }));
    const o: any = { real, n: 0, calls: 0, tris: 0, entry: 0, build: 0, programs: 0 };
    for (const d of list.slice(0, t === 'chalet' ? 18 : max as number)) {
      s.enterDoor(d); const p0 = s.programs(); if (!o.n) { (window as any).__pump(2, 0.05); o.programs = s.programs() - p0; }   // la vraie image, par la chaîne de rendu
      const e = s.interiorInfo(true), i = s.interiorInfo(); o.n++;
      o.calls = Math.max(o.calls, i.calls); o.tris = Math.max(o.tris, i.tris); o.entry = Math.max(o.entry, e.calls); o.build = Math.max(o.build, s.INSIDE.stats.build);
      s.exitInterior();
    }
    out[t] = o;
  }
  return out;
}, [HOME, max] as const);

const loop = (page: Page, type: string) => page.evaluate((type) => {
  const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === type), mem: number[][] = [];
  for (let i = 0; i < 10; i++) { s.enterDoor(d); s.interiorTick(3); const m = s.interiorInfo(true); mem.push([m.geometries, m.textures]); s.exitInterior(); }
  return mem;
}, type);

const visible = (page: Page) => page.evaluate(() => {
  const on = (e: Element | null) => { if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05; };
  const ids = [...document.querySelectorAll('#hud > *')].filter(on).map((e) => e.id || e.className);
  for (const id of ['util', 'joy', 'bJump', 'bGrab', 'bCtx']) if (on(document.getElementById(id))) ids.push('@' + id);
  return [...new Set(ids)].sort();
});

test('S06 · ordinateur : coût des pièces, mémoire, porte', async ({ browser }) => {
  test.setTimeout(20 * 60_000);
  const page = await open(browser, 1000, 560, false, 'medium');
  const c = await costs(page, 6);
  console.log('coûts ordinateur', JSON.stringify(c));
  for (const t of HOME) {
    expect(c[t].real, t).toBe(true); expect(c[t].n, t).toBeGreaterThan(3);
    expect(c[t].calls, t).toBeLessThanOrEqual(120); expect(c[t].entry, t + ' : image d’entrée, carte d’ombres comprise').toBeLessThanOrEqual(120); expect(c[t].tris, t).toBeLessThanOrEqual(600_000);
    expect(c[t].build, t).toBeLessThanOrEqual(400);
    expect(c[t].programs, t + ' : programmes compilés à l’entrée').toBe(0);
  }
  for (const t of HOME) {
    const mem = await loop(page, t); console.log('mémoire', t, JSON.stringify(mem));
    for (const m of mem.slice(2)) { expect(m[0], t + ' géométries').toBeLessThanOrEqual(mem[1][0]); expect(m[1], t + ' textures').toBeLessThanOrEqual(mem[1][1]); }
  }
  // porte : vraies touches ; le temps du jeu avance avec les images
  await page.evaluate(() => { const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === 'chalet'); s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.step(1); });
  await page.keyboard.press('e'); await pump(page, 2, 0.05);
  const state = () => page.evaluate(() => { const s = (window as any).__ski, I = s.INSIDE; return { open: I.open, t: I.t, near: !!(I.near && I.near.exit), prompt: document.getElementById('prompt')!.textContent }; });
  const a = await state();
  // collé à la porte : c'est là que « Sortir » serait proposé
  await page.evaluate(() => { const I = (window as any).__ski.INSIDE, x = I.room.acts.find((q: any) => q.exit); I.x = x.x; I.z = x.z; });
  await page.keyboard.press('e'); await pump(page, 2, 0.05);
  const b = await state();
  await pump(page, 10, 0.05); const w = await state();
  await page.keyboard.press('e'); await pump(page, 1, 0.05);
  const out = await state();
  console.log('porte', JSON.stringify({ a, b, w, out }));
  expect(a.open).toBe(true);
  expect(b.t).toBeLessThan(0.6); expect(b.open).toBe(true); expect(b.near).toBe(false); expect(b.prompt).not.toMatch(/Sortir/);
  expect(w.t).toBeGreaterThan(0.6); expect(w.open).toBe(true); expect(w.near).toBe(true); expect(w.prompt).toMatch(/Sortir/);
  expect(out.open).toBe(false);
  await expectNoErrors(page); await page.context().close();
});

for (const [w, h, touch] of [[1000, 560, false], [390, 844, true], [844, 390, true]] as const) test(`S06 · HUD ${w}×${h}`, async ({ browser }) => {
  test.setTimeout(12 * 60_000);
  const page = await open(browser, w, h, touch, touch ? 'low' : 'medium');
  if (touch) {
    const c = await costs(page, 6);
    console.log('coûts tactile', JSON.stringify(c));
    for (const t of HOME) { expect(c[t].calls, t).toBeLessThanOrEqual(90); expect(c[t].tris, t).toBeLessThanOrEqual(250_000); expect(c[t].build, t).toBeLessThanOrEqual(400); expect(c[t].programs, t).toBe(0); }
  }
  await page.evaluate(() => { const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === 'apt'); s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.step(1); });
  await pump(page, 3, 0.1); const before = await visible(page);
  await page.evaluate(() => { const s = (window as any).__ski; s.enterDoor(s.DOORS.find((q: any) => q.type === 'apt')); });
  await pump(page, 3, 0.1); await page.waitForTimeout(700);   // fondu du nom (transition CSS, en temps réel)
  const inside = await visible(page);
  const name = await page.evaluate(() => { const e = document.querySelector('#trick .t')!, r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight); return { text: e.textContent, x: r.left, right: r.right, y: r.top, h: r.height, lh, cls: document.body.classList.contains('inside') }; });
  await pump(page, 34, 0.1);   // 3,4 s de jeu plus tard
  console.log('nom', await page.evaluate(() => { const e = document.getElementById('trick')!; return e.className + ' ' + getComputedStyle(e).opacity; }));
  await expect.poll(async () => (await visible(page)).includes('trick'), { timeout: 20_000 }).toBe(false);
  const later = await visible(page);
  await page.evaluate(() => (window as any).__ski.exitInterior()); await pump(page, 3, 0.1); await page.waitForTimeout(700);
  const after = await visible(page);
  console.log('hud', `${w}x${h}`, JSON.stringify({ before, inside, later, after, name }));
  const ok = ['trick', 'prompt', 'toasts', ...(touch ? ['@joy', '@bCtx', 'joy', 'touch', 'btns'] : [])];
  expect(inside.filter((id) => !ok.includes(id))).toEqual([]);
  expect(inside).toContain('trick'); expect(inside).toContain('prompt'); if (touch) expect(inside).toContain('@joy');
  expect(name.text).toMatch(/Deux-pièces/i); expect(name.x).toBeLessThan(w * 0.1); expect(name.y).toBeLessThan(h * 0.15); expect(name.right).toBeLessThanOrEqual(w); expect(name.h).toBeLessThan(name.lh * 1.6);
  expect(later).not.toContain('trick'); expect(later).toContain('prompt');
  const ski = (l: string[]) => l.filter((id) => !['trick', 'toasts', 'prompt'].includes(id));   // messages passagers
  expect(before.length).toBeGreaterThan(inside.length); expect(ski(after)).toEqual(ski(before));
  expect(await page.evaluate(() => document.body.classList.contains('inside'))).toBe(false);
  await expectNoErrors(page); await page.context().close();
});
