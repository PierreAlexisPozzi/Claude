/* T15a : crépuscule et nuit selon l'heure, remontées fermées la nuit.
   - De jour (10 h), rien ne change : ambiance 0,32, mêmes couleurs de brume et de fond qu'avant T15 (poids de nuit nul).
   - Crépuscule (17 h 36, soleil à −1,8°) : poids de crépuscule, ambiance entre jour et nuit.
   - Nuit (21 h) : poids 1, ambiance de clair de lune, brume bleu nuit, ciel non noir ; appels de dessin sous les plafonds.
   - T15b : remontées en nocturne jusqu'à 23 h (pistes éclairées) : à 21 h elles tournent et on embarque ; à 23 h 30,
     arrêtées, embarquement refusé.
   - Retour à 10 h : valeurs de jour exactes. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('nuit : crépuscule, nuit, remontées fermées, jour inchangé', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const shaderErrors: string[] = [];
  page.on('console', (m) => { if (/not compiled|Shader Error|program not valid/i.test(m.text())) shaderErrors.push(m.text().slice(0, 200)); });
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, snap = () => ({ w: s.NIGHT.w, tw: s.NIGHT.tw, hemi: s.hemi.intensity, hc: s.hemi.color.getHexString(), bg: s.scene.background.getHexString(), fog: s.scene.fog.color.getHexString(), open: s.liftsOpen() });
    const out: any = {};
    s.setHour(10); out.day = snap();
    s.setHour(17.6); out.dusk = snap();
    s.setHour(21); out.night = snap();
    // T15b : nocturne à 21 h, la remontée tourne et on embarque
    const L = s.LIFTS[0]; let ph = L.phase; s.crowdTick(2); out.phaseMovedNight = L.phase - ph;
    s.teleport(L.board.x + 1, L.board.z, L.yaw); s.clear(); s.step(2); s.tryBoard(); out.boardNight = s.P.lift ? 'lift' : s.P.state;
    // fermée à 23 h 30 : la chaise ne bouge pas, l'embarquement est refusé
    s.setHour(23.5); out.late = snap();
    s.teleport(L.board.x + 1, L.board.z, L.yaw); s.clear();   // le joueur descend de la remontée (celle du joueur finit sa montée)
    ph = L.phase; s.crowdTick(2); out.phaseMoved = L.phase - ph;
    s.step(2); s.tryBoard(); out.boardState = s.P.lift ? 'lift' : s.P.state; out.msg = document.getElementById('trickT')!.textContent + ' · ' + document.getElementById('trickS')!.textContent;
    s.setHour(21);
    const bgc = s.scene.background; out.bgLum = 0.2126 * bgc.r + 0.7152 * bgc.g + 0.0722 * bgc.b;
    out.calls = s.renderInfo().calls;
    s.setHour(10); out.day2 = snap();
    const ph1 = L.phase; s.crowdTick(2); out.phaseMovedDay = L.phase - ph1;
    return out;
  });
  console.log('nuit', JSON.stringify(r));
  // jour inchangé (poids nul, valeurs d'avant T15)
  expect(r.day.w).toBe(0);
  expect(r.day.hemi).toBe(0.32);
  expect(r.day.bg).toBe('9cb2b3');
  expect(r.day.fog).toBe('ccd9d9');
  expect(r.day.open).toBe(true);
  expect(r.day2).toEqual(r.day);
  // crépuscule
  expect(r.dusk.tw).toBeGreaterThan(0.5);
  expect(r.dusk.w).toBeGreaterThan(0);
  expect(r.dusk.w).toBeLessThan(1);
  // nuit
  expect(r.night.w).toBe(1);
  expect(r.night.hemi).toBeCloseTo(0.3, 5);
  expect(r.night.hc).not.toBe(r.day.hc);
  expect(r.bgLum).toBeGreaterThan(0.001);   // ciel de nuit bleu, pas noir
  expect(r.bgLum).toBeLessThan(0.05);
  expect(r.night.open).toBe(true);   // T15b : nocturne
  expect(r.phaseMovedNight).toBeGreaterThan(0);
  expect(r.boardNight).toBe('lift');
  expect(r.late.open).toBe(false);
  expect(r.phaseMoved).toBe(0);
  expect(r.boardState).toBe('ski');
  expect(r.msg).toMatch(/Remontée fermée/);
  expect(r.msg).toMatch(/ferment à 23 h 00/);
  expect(r.calls).toBeLessThan(1700);
  expect(r.phaseMovedDay).toBeGreaterThan(0);
  expect(shaderErrors).toEqual([]);   // le ciel (et la carte d'environnement) compilent
  await expectNoErrors(page);
});
