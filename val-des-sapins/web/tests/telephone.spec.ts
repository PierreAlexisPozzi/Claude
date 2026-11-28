/* T14 : missions en chaîne et téléphone.
   - Une mission réussie débloque sa suite : le commerçant suivant appelle sur le téléphone (plaque du HUD), la suite
     est acceptée depuis le téléphone ; elle est aussi proposée au comptoir (marqueur « ! »).
   - Échec : le téléphone propose de réessayer, à l'étape ratée, temps remis au plein.
   - Le carnet montre les suites encore fermées (« Suite », après la mission qui les ouvre).
   - Les missions d'avant (liste MISSIONS, comparée à game.html par boot.spec) ne changent pas. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('missions en chaîne : appel, acceptation au téléphone, échec, relance à l’étape ratée', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, $ = (id: string) => document.getElementById(id)!;
    s.resetChallenges(); s.RIDER.xp = 99999; s.saveRider();
    const out: any = { phone0: $('phone').hidden, offer0: s.offerFor('marco').id };
    // la mission de Marco, puis sa réussite : appel de la suite
    s.talk('marco'); s.dlgChoose(0); out.active0 = s.RIDER.active && s.RIDER.active.id;
    s.finishMission(s.MISSIONS.find((m: any) => m.id === 'ravito'));
    out.call = { shown: !$('phone').hidden, from: $('phFrom').textContent, text: $('phText').textContent, btns: [...$('phActs').querySelectorAll('button')].map((b) => b.textContent) };
    out.offer1 = s.offerFor('marco').id; out.mark = s.PEOPLE.find((d: any) => d.id === 'marco').markKind;
    // acceptation depuis le téléphone
    ($('phActs').querySelector('button') as HTMLElement).click();
    const a = s.RIDER.active; out.accepted = a && { id: a.id, step: a.step, time: a.time };
    out.callAfter = [...$('phActs').querySelectorAll('button')].map((b) => b.textContent);
    // première étape (Henri), puis échec à la seconde
    s.talk('henri'); s.dlgChoose(0); out.step1 = s.RIDER.active.step;
    s.RIDER.active.time = 12; s.failMission('Temps écoulé');
    out.fail = { retry: s.RIDER.retry, shown: !$('phone').hidden, text: $('phText').textContent, btns: [...$('phActs').querySelectorAll('button')].map((b) => b.textContent), state: s.RIDER.missions.ravito2 };
    ($('phActs').querySelector('button') as HTMLElement).click();
    const b = s.RIDER.active; out.retried = b && { id: b.id, step: b.step, time: b.time, retry: s.RIDER.retry };
    // carnet : les suites fermées sont annoncées
    s.journal(true); (document.querySelector('[data-tab="missions"]') as HTMLElement).click();
    out.jnl = [...document.querySelectorAll('#jBody .mcard')].map((c) => c.textContent).filter((t) => /Suite/.test(t!));
    s.journal(false);
    // fermeture du téléphone (bouton Fermer), réouverture (touche P)
    const close = [...$('phActs').querySelectorAll('button')].find((x) => x.textContent === 'Fermer') as HTMLElement; close.click(); out.closed = $('phone').hidden;
    s.phoneOpen(); out.reopened = !$('phone').hidden; out.msgs = s.PHONE.msgs.length;
    out.missionsList = s.MISSIONS.map((m: any) => m.id);
    // nouvel échec, gardé dans la sauvegarde pour le rechargement
    s.failMission('Temps écoulé');
    return out;
  });
  r.saved = await page.evaluate(async () => { const S = (window as any).__vds.STORE; await S.flush(); return JSON.parse(S.getItem('valdessapins.rider') || 'null')?.retry || null; });
  // rechargement : la relance est reproposée par le téléphone
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski && (window as any).__ski.ready, null, { timeout: 600_000, polling: 500 });
  await start(page); await pump(page, 2);
  const after = await page.evaluate(() => { const $ = (id: string) => document.getElementById(id)!; return { shown: !$('phone').hidden, text: $('phText').textContent, btns: [...$('phActs').querySelectorAll('button')].map((b) => b.textContent) }; });
  console.log('après rechargement', JSON.stringify(after), 'sauvegardé', JSON.stringify(r.saved));
  console.log('téléphone', JSON.stringify(r));
  expect(r.phone0).toBe(true);
  expect(r.offer0).toBe('ravito');
  expect(r.active0).toBe('ravito');
  expect(r.call.shown).toBe(true);
  expect(r.call.from).toMatch(/Marco/);
  expect(r.call.btns).toEqual(['Accepter', 'Fermer']);
  expect(r.offer1).toBe('ravito2');
  expect(r.mark).toBe('!');
  expect(r.accepted).toEqual({ id: 'ravito2', step: 0, time: expect.any(Number) });
  expect(r.accepted.time).toBeGreaterThan(0);
  expect(r.callAfter).toEqual(['Fermer']);
  expect(r.step1).toBe(1);
  expect(r.fail.retry).toEqual({ id: 'ravito2', step: 1 });
  expect(r.fail.state).toBe('failed');
  expect(r.fail.shown).toBe(true);
  expect(r.fail.text).toMatch(/étape 2 sur 2/);
  expect(r.fail.btns).toEqual(['Réessayer', 'Fermer']);
  expect(r.retried).toEqual({ id: 'ravito2', step: 1, time: r.accepted.time, retry: null });
  expect(r.jnl.length).toBeGreaterThanOrEqual(2);   // beaufort2, couloir2 : encore fermées
  expect(r.closed).toBe(true);
  expect(r.reopened).toBe(true);
  expect(r.msgs).toBe(2);
  expect(r.missionsList).not.toContain('ravito2');   // la liste d'origine (boot.spec) ne change pas
  expect(r.saved).toEqual({ id: 'ravito2', step: 1 });
  expect(after.shown).toBe(true);
  expect(after.text).toMatch(/Livraison du soir.*étape 2 sur 2/);
  expect(after.btns).toEqual(['Réessayer', 'Fermer']);
  await expectNoErrors(page);
});
