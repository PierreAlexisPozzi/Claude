/* Sauvegarde : migration des sauvegardes de game.html (localStorage) vers IndexedDB sans perte, persistance,
   reprise d'une écriture plus récente de l'ancienne version, stockage bloqué sans erreur. */
import { test, expect, type Page } from '@playwright/test';
import { openGame, expectNoErrors, URLS } from './helpers';

// sauvegarde de niveau 7 telle que l'écrit game.html, avec un fantôme
const RIDER = JSON.stringify({ xp: 5200, stats: { vmax: 23.4, vert: 4100, powder: 900, pistes: ['Mira', 'Gavotte'], bestTrick: 540, tricks: 31, air: 12, rails: 4, butter: 7, golds: 1 }, tiers: { vitesse: 1 }, runs: { Mira: { best: 201.3, medal: 1 } }, missions: { belvedere: 'done' }, active: null, legacyLifts: [] });
const GHOSTS = JSON.stringify({ Mira: { n: 693, t: 201.3, f: [1, 2, 3, 0], it: [0] } });

const idbDump = (page: Page) => page.evaluate(() => new Promise<Record<string, string>>((res) => {
  const r = indexedDB.open('valdessapins', 1);
  r.onsuccess = () => {
    const tx = r.result.transaction('kv', 'readonly'), s = tx.objectStore('kv'), out: Record<string, string> = {};
    const c = s.openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { out[String(cur.key)] = (cur.value as { value: string }).value; cur.continue(); } else res(out); };
  };
}));

test('migration localStorage → IndexedDB : rien n\'est perdu', async ({ page }) => {
  // l'origine doit être celle du jeu : on y prépare la sauvegarde avant le chargement
  await page.goto(new URL('assets/plagne.json', URLS.web).href);   // même origine que le jeu, sans le démarrer
  await page.evaluate(([r, g]) => { localStorage.setItem('valdessapins.rider', r); localStorage.setItem('valdessapins.ghosts', g); localStorage.setItem('valdessapins.quality', 'high'); }, [RIDER, GHOSTS]);
  await openGame(page, 'web');
  const st = await page.evaluate(() => { const k = (window as any).__ski; return { xp: k.RIDER.xp, lvl: k.riderLevel(), ghost: k.GHOSTS.Mira?.t, q: document.getElementById('qualBtn')!.textContent, log: (window as any).__vds.STORE.log, backend: (window as any).__vds.STORE.backendName }; });
  console.log(st.log.join(' | '));
  expect(st.backend).toBe('indexeddb');
  expect(st.xp).toBe(5200);
  expect(st.ghost).toBe(201.3);
  expect(st.q).toContain('Haute');
  const db = await idbDump(page);
  expect(JSON.parse(db['valdessapins.rider']).xp).toBe(5200);
  expect(db['valdessapins.ghosts']).toBe(GHOSTS);
  expect(JSON.parse(db['valdessapins.__schema']).version).toBe(2);   // T9 : v0 → v1 → v2 au premier démarrage
  expect(JSON.parse(db['valdessapins.economy']).money).toBe(155);       // gains passés versés une fois (voir le test v1 → v2)
  // l'original n'est jamais effacé
  expect(await page.evaluate(() => localStorage.getItem('valdessapins.ghosts'))).toBe(GHOSTS);

  // une écriture du jeu est persistée (IndexedDB + miroir localStorage) et survit au rechargement
  await page.evaluate(async () => { const k = (window as any).__ski; k.RIDER.xp += 100; k.saveRider(); await (window as any).__vds.STORE.flush(); });
  expect(JSON.parse((await idbDump(page))['valdessapins.rider']).xp).toBe(5300);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('valdessapins.rider')))!).xp).toBe(5300);
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  expect(await page.evaluate(() => (window as any).__ski.RIDER.xp)).toBe(5300);

  // l'ancienne version (game.html) écrit après nous : sa valeur plus récente est reprise
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('valdessapins.rider')!); r.xp = 6000; localStorage.setItem('valdessapins.rider', JSON.stringify(r)); });
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  expect(await page.evaluate(() => (window as any).__ski.RIDER.xp)).toBe(6000);
  await expectNoErrors(page);
});

test('stockage bloqué (IndexedDB et localStorage) : aucune erreur, la partie dure la visite', async ({ page }) => {
  await openGame(page, 'web', {
    before: () => {
      Object.defineProperty(window, 'indexedDB', { get() { throw new Error('bloqué'); } });
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqué'); } });
    },
  });
  const st = await page.evaluate(async () => { const k = (window as any).__ski; k.RIDER.xp = 42; k.saveRider(); await (window as any).__vds.STORE.flush(); return { b: (window as any).__vds.STORE.backendName, xp: k.RIDER.xp }; });
  expect(st).toEqual({ b: 'memory', xp: 42 });
  await expectNoErrors(page);
});

/* T9 : schéma v1 → v2. La sauvegarde de niveau 7 ci-dessus, déjà migrée en v1 (IndexedDB), passe en v2 sans rien
   perdre ; le porte-monnaie est créé avec les gains passés, calculés à la main :
   50 € de départ + 60 € (mission « belvedere » terminée) + 30 € (argent sur Mira) + 15 € (défi vitesse, palier 1) = 155 €.
   Il n'y a pas de second versement au rechargement. Même résultat avec localStorage seul ; stockage bloqué : 50 €. */
const EXPECTED = 155;
const seedV1 = (page: Page) => page.evaluate(([r, g]) => new Promise<void>((res, rej) => {
  localStorage.setItem('valdessapins.rider', r); localStorage.setItem('valdessapins.ghosts', g);
  const q = indexedDB.open('valdessapins', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => {
    const tx = q.result.transaction('kv', 'readwrite'), st = tx.objectStore('kv'), at = Date.now();
    st.put({ value: r, at, mirrored: true }, 'valdessapins.rider');
    st.put({ value: g, at, mirrored: true }, 'valdessapins.ghosts');
    st.put({ value: JSON.stringify({ version: 1, migratedFrom: 'localStorage', at: new Date(at).toISOString(), keys: ['valdessapins.rider', 'valdessapins.ghosts'] }), at }, 'valdessapins.__schema');
    tx.oncomplete = () => { q.result.close(); res(); }; tx.onerror = () => rej(tx.error);
  };
}), [RIDER, GHOSTS]);
const money = (page: Page) => page.evaluate(() => (window as any).__ski.eco().money);

test('schéma v1 → v2 (IndexedDB) : carnet et fantômes intacts, gains passés versés une fois', async ({ page }) => {
  await page.goto(new URL('assets/plagne.json', URLS.web).href);
  await seedV1(page);
  await openGame(page, 'web');
  const st = await page.evaluate(() => { const k = (window as any).__ski; return { xp: k.RIDER.xp, runs: k.RIDER.runs, ghost: k.GHOSTS.Mira?.t, log: (window as any).__vds.STORE.log }; });
  console.log(st.log.join(' | '));
  expect(st.xp).toBe(5200);
  expect(st.runs.Mira).toEqual({ best: 201.3, medal: 1 });
  expect(st.ghost).toBe(201.3);
  expect(await money(page)).toBe(EXPECTED);
  await page.evaluate(() => (window as any).__vds.STORE.flush());
  const db = await idbDump(page), schema = JSON.parse(db['valdessapins.__schema']);
  expect(schema.version).toBe(2);
  expect(schema.steps.map((x: any) => [x.from, x.to])).toEqual([[1, 2]]);
  expect(db['valdessapins.ghosts']).toBe(GHOSTS);                         // octet pour octet
  expect(JSON.parse(db['valdessapins.rider'])).toEqual(JSON.parse(RIDER));
  expect(JSON.parse(db['valdessapins.economy']).paid).toEqual({ starter: true, missions: { belvedere: true }, medals: { Mira: 1 }, defis: { vitesse: 1 } });
  expect(await page.evaluate(() => localStorage.getItem('valdessapins.ghosts'))).toBe(GHOSTS);   // l'original n'est jamais effacé
  // rechargement, sauvegarde du carnet : pas de second versement
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  await page.evaluate(() => (window as any).__ski.saveRider());
  expect(await money(page)).toBe(EXPECTED);
  await expectNoErrors(page);
});

test('schéma v2 avec localStorage seul : même porte-monnaie, enregistré dans localStorage', async ({ page }) => {
  await page.goto(new URL('assets/plagne.json', URLS.web).href);
  await page.evaluate(([r, g]) => { localStorage.setItem('valdessapins.rider', r); localStorage.setItem('valdessapins.ghosts', g); }, [RIDER, GHOSTS]);
  await openGame(page, 'web', { before: () => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('bloqué'); } }); } });
  expect(await page.evaluate(() => (window as any).__vds.STORE.backendName)).toBe('localstorage');
  expect(await money(page)).toBe(EXPECTED);
  await page.evaluate(() => (window as any).__vds.STORE.flush());
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('valdessapins.economy')))!).money).toBe(EXPECTED);
  expect(await page.evaluate(() => localStorage.getItem('valdessapins.ghosts'))).toBe(GHOSTS);
  await expectNoErrors(page);
});

test('stockage bloqué : porte-monnaie de départ en mémoire, achats sans erreur', async ({ page }) => {
  await openGame(page, 'web', {
    before: () => {
      Object.defineProperty(window, 'indexedDB', { get() { throw new Error('bloqué'); } });
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqué'); } });
    },
  });
  expect(await money(page)).toBe(50);
  expect(await page.evaluate(() => (window as any).__ski.purchase('croissant').ok)).toBe(true);
  expect(await money(page)).toBe(48);
  await expectNoErrors(page);
});

test('export puis import de la sauvegarde : tout revient, fantômes identiques, copie de secours restaurable', async ({ page }) => {
  await page.goto(new URL('assets/plagne.json', URLS.web).href);
  await seedV1(page);
  await openGame(page, 'web');
  const file = await page.evaluate(() => (window as any).__ski.exportSave());
  const d = JSON.parse(file);
  expect(d.format).toBe('val-des-sapins/sauvegarde');
  expect(d.schema).toBe(2);
  expect(d.keys['valdessapins.ghosts']).toBe(GHOSTS);
  expect(Object.keys(d.keys).sort()).toEqual(['valdessapins.economy', 'valdessapins.ghosts', 'valdessapins.rider']);
  // la partie continue : dépense, XP en plus
  await page.evaluate(async () => { const k = (window as any).__ski; k.purchase('fondue'); k.RIDER.xp += 999; k.saveRider(); await (window as any).__vds.STORE.flush(); });
  expect(await money(page)).toBe(EXPECTED - 24);
  // fichiers refusés
  for (const bad of ['pas du json', JSON.stringify({ format: 'autre', keys: {} }), JSON.stringify({ format: 'val-des-sapins/sauvegarde', schema: 2, keys: { 'autre.cle': 'x' } }), JSON.stringify({ format: 'val-des-sapins/sauvegarde', schema: 99, keys: {} })])
    expect(await page.evaluate((t) => { try { (window as any).__ski.parseSave(t); return 'accepté'; } catch (e) { return (e as Error).message; } }, bad)).not.toBe('accepté');
  // import du fichier exporté, puis rechargement
  await page.evaluate((t) => (window as any).__ski.importSave(t, false), file);
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  expect(await page.evaluate(() => (window as any).__ski.RIDER.xp)).toBe(5200);
  expect(await money(page)).toBe(EXPECTED);
  expect((await idbDump(page))['valdessapins.ghosts']).toBe(GHOSTS);
  // la copie de secours (état d'avant l'import) se restaure
  await page.evaluate(() => (window as any).__ski.restoreBackup(false));
  await page.reload();
  await page.waitForFunction(() => (window as any).__ski?.ready, null, { polling: 500, timeout: 300_000 });
  expect(await page.evaluate(() => (window as any).__ski.RIDER.xp)).toBe(6199);
  expect(await money(page)).toBe(EXPECTED - 24);
  await expectNoErrors(page);
});

