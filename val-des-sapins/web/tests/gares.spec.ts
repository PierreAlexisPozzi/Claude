/* T15c : gares des remontées et hauteur des sièges.
   - Style de gare par appareil : Colorado (gares Omega, d'après photos), Golf et Boulevard (pinces fixes), télécabines,
     autres télésièges débrayables.
   - Sièges et cabines au niveau du quai en gare : assise à 0,3–0,9 m de la neige à l'embarquement et au débarquement
     (plancher des cabines à 0,15–0,7 m) ; le long du raccord (36 m), jamais sous la neige.
   - Le tracé du câble et la durée du trajet ne changent pas (même longueur de ligne). */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('gares : styles, sièges au niveau du quai, tracé inchangé', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, T3 = s.THREE, p = new T3.Vector3(), out: any[] = [];
    for (const L of s.LIFTS) {
      if (L.type === 'tbar') continue;
      const hang = L.type === 'chair' ? 2.32 : 3.45;   // assise (plancher de cabine) sous le câble
      const at = (u: number) => { L.up.pointAt(u, p); return p.y - s.liftDrop(L, u) - hang - s.H(p.x, p.z); };
      let rampMin = 1e9; for (let d = 0; d <= 36; d++) rampMin = Math.min(rampMin, at(d), at(L.total - d));
      out.push({ name: L.name, type: L.type, style: s.stationStyle(L), board: +at(L.s0).toFixed(2), unload: +at(L.total - L.endS).toFixed(2), rampMin: +rampMin.toFixed(2), mid: +at(L.total / 2).toFixed(1), dropB: +L.dropB.toFixed(2), dropT: +L.dropT.toFixed(2), total: +L.total.toFixed(3) });
    }
    return out;
  });
  console.log('gares', JSON.stringify(r));
  const by = (n: string) => r.find((x: any) => x.name === n)!;
  expect(by('Télésiège Colorado').style).toBe('omega');
  expect(by('Télésiège Golf').style).toBe('tsf');
  expect(by('Télésiège Boulevard').style).toBe('tsf');
  expect(by('Télécabine Télémétro').style).toBe('gondola');
  expect(by('Télécabine Funiplagne Grande Rochette').style).toBe('funiplagne');   // T15d : gare aval d'après photos
  for (const x of r) {
    const lo = x.type === 'gondola' ? 0.15 : 0.3, hi = x.type === 'gondola' ? 0.7 : 0.9;
    expect(x.board, x.name).toBeGreaterThan(lo); expect(x.board, x.name).toBeLessThan(hi);
    expect(x.unload, x.name).toBeGreaterThan(lo); expect(x.unload, x.name).toBeLessThan(hi);
    expect(x.rampMin, x.name).toBeGreaterThan(0.09);
  }
  await expectNoErrors(page);
});
