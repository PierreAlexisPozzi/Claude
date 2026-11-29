/* T9 : économie. Gains (médailles, missions, défis) versés une seule fois, achats et locations, énergie des repas sur
   l'horloge du jeu, forfaits qui ouvrent les remontées verrouillées par le niveau, veste et skis équipés, boutique
   ouverte depuis le dialogue d'un commerçant. Le matériel de série garde les réglages d'avant T9, et le jeu ne fait
   aucune requête hors de son origine (module « online » désactivé). */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors, URLS } from './helpers';

test('économie : gains idempotents, achats, location, énergie, forfaits, boutique', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const origin = new URL(URLS.web).origin, foreign: string[] = [];
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) foreign.push(u); });
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(async () => {
    const s = (window as any).__ski, E = () => s.eco(), out: any = {};
    out.money0 = E().money;
    // gains : médaille d'or puis rien de plus au second enregistrement
    s.RIDER.runs['Piste test'] = { best: 99, medal: 2 }; s.saveRider(); out.afterGold = E().money; s.saveRider(); out.afterGold2 = E().money;
    s.RIDER.missions['mission-test'] = 'done'; s.saveRider(); out.afterMission = E().money;
    s.RIDER.tiers['defi-test'] = 2; s.saveRider(); out.afterDefi = E().money;
    // remise à zéro du carnet puis mêmes résultats : déjà payés
    const keepRuns = { ...s.RIDER.runs }; s.resetChallenges(); s.RIDER.runs = keepRuns; s.RIDER.missions['mission-test'] = 'done'; s.saveRider(); out.afterReset = E().money;
    // achats
    E().money = 20; out.tooPoor = s.purchase('ski-carving').ok;
    E().money = 1000;
    out.rent = s.purchase('ski-freeride', 'rent').ok; out.skiFree = { ...s.SKI_NOW() };
    out.buyCarving = s.purchase('ski-carving').ok; out.skiCarving = { ...s.SKI_NOW() };
    out.equipSerie = s.equip('ski-serie'); out.skiSerie = { ...s.SKI_NOW() };
    out.buyJacket = s.purchase('veste-glacier').ok; out.jacket = s.playerHuman ? '#' + s.playerHuman.U.uJacket.value.getHexString() : null;
    out.beanie = s.purchase('bonnet').ok; out.gear = s.playerHuman ? s.playerHuman.gear : null;
    // énergie : +15 % d'XP, puis épuisée sur l'horloge du jeu
    const xp0 = s.RIDER.xp; s.purchase('fondue'); out.factor = s.xpFactor(); s.addXP(100); out.xpGain = s.RIDER.xp - xp0;
    s.ECO_RUN.buff.t = 0.2; s.step(60); out.factorAfter = s.xpFactor();
    // forfaits : remontée verrouillée par le niveau, ouverte avec le forfait journée
    const L = s.LIFTS.find((l: any) => s.lockOf(l)); out.lockedLift = L ? L.name : null; out.lockedBefore = !!(L && s.lockOf(L));
    out.dayPass = s.purchase('forfait-jour').ok; out.lockedAfter = !!(L && s.lockOf(L));
    // souvenir
    out.souvenir = s.purchase('peluche').ok; out.collection = E().collection.slice();
    // boutique depuis le dialogue de Lucie
    s.talk('lucie'); out.dlgButtons = [...document.querySelectorAll('#dlgActs button')].map((b) => b.textContent);
    const shopIdx = out.dlgButtons.findIndex((t: string) => /Boutique/.test(t)); s.dlgChoose(shopIdx);
    out.shopOpen = !document.getElementById('shop')!.hidden; out.shopItems = document.querySelectorAll('#shopBody .shopitem').length;
    const before = E().money; (document.querySelector('#shopBody button[data-act="rent"]') as HTMLElement)?.click(); out.shopSpent = before - E().money;
    out.shopMsg = document.querySelector('#shopBody .shopmsg')?.textContent;
    s.closeUi(); out.shopClosed = document.getElementById('shop')!.hidden;
    // René, conducteur : forfaits
    s.talk('rene'); out.reneButtons = [...document.querySelectorAll('#dlgActs button')].map((b) => b.textContent); s.closeUi();
    // carnet, onglet Achats
    s.journal(true); (document.querySelector('[data-tab="achats"]') as HTMLElement).click(); out.jnlHasExport = !!document.getElementById('saveExport'); s.journal(false);
    await (window as any).__vds.STORE.flush();
    return out;
  });
  console.log(JSON.stringify(r));
  expect(r.money0).toBe(50);
  expect(r.afterGold).toBe(120);
  expect(r.afterGold2).toBe(120);
  expect(r.afterMission).toBe(180);
  expect(r.afterDefi).toBe(225);
  expect(r.afterReset).toBe(225);
  expect(r.tooPoor).toBe(false);
  expect(r.rent).toBe(true);
  expect(r.skiFree).toEqual({ name: 'Freeride large, rocker', pivot: 1.35, float: 0.56, grip: 0.9 });
  expect(r.buyCarving).toBe(true);
  expect(r.skiCarving.grip).toBe(1.06);
  expect(r.equipSerie).toBe(true);
  expect(r.skiSerie).toEqual({ name: 'Twin-tip double rocker', pivot: 1.3, float: 0.72, grip: 0.93 });   // réglages d'avant T9
  expect(r.buyJacket).toBe(true);
  if (r.jacket) expect(r.jacket).toBe('#4f9fd6');
  if (r.gear) expect(r.gear).toBe('beanie');
  expect(r.factor).toBeCloseTo(1.15, 6);
  expect(r.xpGain).toBe(115);
  expect(r.factorAfter).toBe(1);
  expect(r.lockedBefore).toBe(true);
  expect(r.dayPass).toBe(true);
  expect(r.lockedAfter).toBe(false);
  expect(r.collection).toContain('peluche');
  expect(r.dlgButtons.some((t: string) => /Boutique/.test(t))).toBe(true);
  expect(r.shopOpen).toBe(true);
  expect(r.shopItems).toBeGreaterThanOrEqual(4);
  expect(r.shopSpent).toBeGreaterThan(0);
  expect(r.shopClosed).toBe(true);
  expect(r.reneButtons.some((t: string) => /Forfaits/.test(t))).toBe(true);
  expect(r.jnlHasExport).toBe(true);

  // après rechargement : achats gardés, location et forfait journée finis, matériel loué rendu
  await page.evaluate(() => (window as any).__ski.equip('ski-carving'));
  await page.evaluate(() => (window as any).__vds.STORE.flush());
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  const a = await page.evaluate(() => { const s = (window as any).__ski, E = s.eco(), L = s.LIFTS.find((l: any) => s.lockOf(l)); return { owned: E.owned, skis: E.equipped.skis, ski: { ...s.SKI_NOW() }, dayPass: s.ECO_RUN.dayPass, locked: !!L, money: E.money }; });
  expect(a.owned).toEqual(expect.arrayContaining(['ski-carving', 'veste-glacier', 'bonnet']));
  expect(a.owned).not.toContain('ski-freeride');
  expect(a.skis).toBe('ski-carving');
  expect(a.ski.grip).toBe(1.06);
  expect(a.dayPass).toBe(false);
  expect(a.locked).toBe(true);
  // forfait saison : gardé
  await page.evaluate(async () => { const s = (window as any).__ski; s.purchase('forfait-saison'); await (window as any).__vds.STORE.flush(); });
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  expect(await page.evaluate(() => { const s = (window as any).__ski; return s.LIFTS.some((l: any) => s.lockOf(l)); })).toBe(false);
  expect(foreign).toEqual([]);
  await expectNoErrors(page);
});

test('profil neuf : matériel de série identique à avant T9', async ({ page }) => {
  await openGame(page, 'web');
  const r = await page.evaluate(() => { const s = (window as any).__ski; return { ski: { ...s.SKI_NOW() }, factor: s.xpFactor(), pass: s.hasPass(), money: s.eco().money, equipped: s.eco().equipped }; });
  expect(r.ski).toEqual({ name: 'Twin-tip double rocker', pivot: 1.3, float: 0.72, grip: 0.93 });
  expect(r.factor).toBe(1);
  expect(r.pass).toBe(false);
  expect(r.money).toBe(50);
  expect(r.equipped).toEqual({ skis: 'ski-serie', veste: 'veste-serie', tete: 'casque-serie' });
});
