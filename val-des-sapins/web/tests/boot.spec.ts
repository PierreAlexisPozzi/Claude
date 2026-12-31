/* Démarrage : état jouable atteint sans erreur, contrat d'identifiants du HUD, crédits visibles, parité de l'état
   initial avec game.html (même position de départ, mêmes pistes, remontées et bâtiments). */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, expectNoErrors, pump, start, reference, trancheNum } from './helpers';

const SRC = path.resolve('src/game');

test('démarrage : état jouable, aucune erreur, contrat d\'identifiants', async ({ page }) => {
  const ms = await openGame(page, 'web');
  console.log(`état jouable en ${ms} ms (rAF piloté)`);
  await expectNoErrors(page);
  // contrat : tout identifiant lu par le code existe dans le HUD
  const ids = new Set<string>();
  for (const f of fs.readdirSync(SRC)) for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/\$\('([\w-]+)'\)/g)) ids.add(m[1]);
  expect(ids.size).toBeGreaterThan(60);
  const missing = await page.evaluate((list) => list.filter((id) => !document.getElementById(id)), [...ids]);
  expect(missing).toEqual([]);
  // attribution des données visible sur l'écran d'accueil (pas derrière un onglet)
  await expect(page.locator('#credits')).toBeVisible();
  await expect(page.locator('#credits')).toContainText(/OpenStreetMap/);
  await expect(page.locator('#go')).toBeEnabled();
  await start(page);
  await pump(page, 3);
  await expect(page.locator('#hud')).not.toHaveAttribute('hidden');
  await expect(page.locator('#spd')).toBeVisible();
  await expectNoErrors(page);
});

test('parité : état initial identique à game.html', async ({ browser }) => {
  const snap = async (target: 'web' | 'legacy', atExit = false) => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 } });
    const page = await ctx.newPage();
    await openGame(page, target);
    // S02 : départ ramené sur l'ancien point (poulie, L.exit) pour comparer le reste à game.html au même endroit
    if (atExit) await page.evaluate(() => { const k = (window as any).__ski, L = k.SPAWN_LIFT(); k.teleport(L.exit[0], L.exit[1], L.exitYaw); });
    await start(page);
    await pump(page, 4);
    const s = await page.evaluate(() => {
      const k = (window as any).__ski;
      const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
      k.step(240);   // 2 s de simulation sans commande
      return {
        pos: k.P.pos.toArray().map(r6), yaw: r6(k.P.yaw), state: k.P.state,
        pistes: k.PISTES.length, lifts: k.LIFTS.map((L: any) => L.name), buildings: k.BUILDINGS?.length ?? null,
        trees: k.trees?.length ?? null, people: k.PEOPLE.map((p: any) => p.id), missions: k.MISSIONS.map((m: any) => m.id),
        ri: k.renderInfo(), credits: document.getElementById('credits')!.textContent, facts: document.getElementById('facts')!.textContent,
        // S02 : point de départ (absent de game.html)
        spawn: k.SPAWN_LIFT ? (() => { const L = k.SPAWN_LIFT(); return { out: [L.out[0], L.out[1]], outYaw: L.outYaw }; })() : undefined,
      };
    });
    await ctx.close();
    return s;
  };
  const [w0, l] = [await snap('web'), await reference('etat-initial', () => snap('legacy'))];
  // S02 : le joueur part du point d'arrivée du Télésiège Bécoin (L.out, T15c) et non plus de la poulie (L.exit, fiche
  // studio/specs/S02-camera-depart.md, décision 1). La référence ne peut plus être réenregistrée (game.html retiré) :
  // la position et le cap de départ sont vérifiés contre L.out et outYaw ; puis une seconde partie, ramenée au départ
  // de game.html (L.exit, exitYaw), est comparée à l'identique (position et cap après 2 s, pistes, remontées,
  // bâtiments, arbres, PNJ, missions, appels de dessin vus du même endroit).
  const sp = w0.spawn!;
  expect(Math.hypot(w0.pos[0] - sp.out[0], w0.pos[2] - sp.out[1])).toBeLessThan(0.5);
  expect(Math.abs(w0.yaw - sp.outYaw)).toBeLessThan(0.01);
  expect(w0.state).toBe('ski');
  console.log('nouveau départ', JSON.stringify(w0.pos), w0.yaw, JSON.stringify(w0.ri));
  expect(w0.ri.calls).toBeLessThan(l.ri.calls * 1.1);   // vue du nouveau départ : coût comparable
  const w = await snap('web', true);
  delete (w as any).spawn; delete (l as any).spawn;
  console.log('web', JSON.stringify(w.ri), 'legacy', JSON.stringify(l.ri));
  // à partir de T4 (regroupement des appels de dessin, nouveau rendu), seul le coût de rendu change : moins d'appels
  if (trancheNum() >= 4) { expect(w.ri.calls).toBeLessThan(l.ri.calls); w.ri = l.ri; }
  // T15d : le Funiplagne Grande Rochette (absent de game.html, écarté à l'extraction) est la seule remontée en plus
  if (trancheNum() >= 15) {
    expect(w.lifts.slice(0, l.lifts.length)).toEqual(l.lifts); expect(w.lifts.slice(l.lifts.length)).toEqual(['Télécabine Funiplagne Grande Rochette']);
    w.lifts = l.lifts; w.facts = w.facts.replace(/(\d+) remontées/, (_m: string, n: string) => (Number(n) - 1) + ' remontées');
  }
  expect(w).toEqual(l);
});
