/* Mode photo (T7) : touche P ; jeu figé (le skieur ne bouge plus) ; HUD masqué, panneau affiché ; profondeur de champ
   dans la chaîne seulement pendant le mode ; « Enregistrer l'image » télécharge un PNG ; Échap rend le jeu tel qu'il
   était (HUD, heure du soleil, champ de la caméra, profondeur de champ retirée).
   T15a : le curseur d'heure va de 5 h à 23 h (aube, crépuscule et nuit visibles en mode photo) ; en sortant, le jour
   revient à l'identique (ambiance, fond, brume, remontées ouvertes). */
import { test, expect } from '@playwright/test';
import { openGame, start, pump } from './helpers';

test('mode photo : jeu figé, profondeur de champ, image enregistrée, retour au jeu', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const before = await page.evaluate(() => { const s = (window as any).__ski; s.setVel(12, 0, 12); return { hour: s.SKY.hour, fov: s.camera.fov }; });
  await page.keyboard.press('p');
  await pump(page, 3, 1 / 60);
  const p0 = await page.evaluate(() => (window as any).__ski.P.pos.toArray());
  await pump(page, 20, 1 / 60);
  const st = await page.evaluate(() => {
    const s = (window as any).__ski, cam = s.camera.position, sk = s.P.pos;
    return { open: s.PHOTO.open, pos: s.P.pos.toArray(), hud: document.getElementById('hud')!.hidden, panel: document.getElementById('photo')!.hidden, dist: Math.hypot(cam.x - sk.x, cam.z - sk.z) };
  });
  expect(st.open).toBe(true);
  expect(st.hud).toBe(true);
  expect(st.panel).toBe(false);
  expect(st.pos).toEqual(p0);                                   // simulation figée
  expect(st.dist).toBeGreaterThan(1); expect(st.dist).toBeLessThan(13);
  // réglages : heure et flou
  await page.evaluate(() => { const set = (id: string, v: string) => { const el = document.getElementById(id) as HTMLInputElement; el.value = v; el.dispatchEvent(new Event('input')); }; set('phHour', '16.5'); set('phAperture', '0.8'); });
  await pump(page, 2, 1 / 60);
  expect(await page.evaluate(() => (window as any).__ski.SKY.hour)).toBe(16.5);
  // T15a : nuit et aube réglées par le curseur (un curseur borné à 18 h ramènerait 21 à 18)
  const setHour = (v: string) => page.evaluate((v) => { const el = document.getElementById('phHour') as HTMLInputElement; el.value = v; el.dispatchEvent(new Event('input')); const s = (window as any).__ski; return { hour: s.SKY.hour, w: s.NIGHT.w, label: document.getElementById('phHourV')!.textContent }; }, v);
  const night = await setHour('21'), dawn = await setHour('5.5');
  expect(night.hour).toBe(21); expect(night.w).toBe(1); expect(night.label).toBe('21 h 00');
  console.log('photo nuit', JSON.stringify({ night, dawn }));
  expect(dawn.hour).toBe(5.5); expect(dawn.w).toBeGreaterThan(0);   // aube : crépuscule ou nuit
  await setHour('21');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#phSave')]);
  expect(dl.suggestedFilename()).toBe('val-des-sapins-photo.png');
  await page.keyboard.press('Escape');
  await pump(page, 2, 1 / 60);
  const after = await page.evaluate(() => { const s = (window as any).__ski; return { open: s.PHOTO.open, hud: document.getElementById('hud')!.hidden, panel: document.getElementById('photo')!.hidden, hour: s.SKY.hour, fov: s.camera.fov, w: s.NIGHT.w, hemi: s.hemi.intensity, bg: s.scene.background.getHexString(), fog: s.scene.fog.color.getHexString(), open2: s.liftsOpen() }; });
  expect(after.open).toBe(false);
  expect(after.hud).toBe(false);
  expect(after.panel).toBe(true);
  expect(after.hour).toBe(before.hour);
  expect(Math.abs(after.fov - before.fov)).toBeLessThan(0.5);
  // T15a : retour au jour exact après une photo de nuit
  expect(after.w).toBe(0); expect(after.hemi).toBe(0.32); expect(after.bg).toBe('9cb2b3'); expect(after.fog).toBe('ccd9d9'); expect(after.open2).toBe(true);
});
