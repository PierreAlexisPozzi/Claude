/* T10 : vigilance des pisteurs et poursuites. Rien avant le départ (le robot et le slalom ne démarrent pas la partie) ;
   à 2 flocons, un pisteur part de la gare la plus proche et suit la navmesh jusqu'au joueur ; rattrapé : amende prise
   dans le porte-monnaie, retour au poste de secours, vigilance à zéro. Caché en forêt (hors de la navmesh), on n'est
   pas rattrapé et la vigilance retombe plus vite. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('pisteurs : vigilance, navmesh, poursuite, amende, poste de secours, refuge en forêt', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await openGame(page, 'web');
  // avant le départ : aucune infraction comptée
  expect(await page.evaluate(() => { const s = (window as any).__ski; s.infraction(3, 'test'); return s.VIG.heat; })).toBe(0);
  await start(page);
  await pump(page, 2);
  const nav = await page.evaluate(async () => {
    const s = (window as any).__ski; await s.loadNav();
    const q = s.PATROL.nav, a = q && q.computePath({ x: -16, y: 295, z: 164 }, { x: -760, y: 330, z: -600 }, { halfExtents: { x: 40, y: 600, z: 40 } });
    const c = q && q.findClosestPoint({ x: -100, y: 260, z: 150 }, { halfExtents: { x: 30, y: 600, z: 30 } });
    return { state: s.PATROL.navState, ok: a && a.success, pts: a ? a.path.length : 0, startInWood: s.coverAt(-100, 150), closestInWood: c ? s.coverAt(c.point.x, c.point.z) : -1, post: s.PATROL.post, hut: !!s.PATROL.hut };
  });
  console.log('navmesh', JSON.stringify(nav));
  expect(nav.state).toBe('ready');
  expect(nav.ok).toBe(true);
  expect(nav.pts).toBeGreaterThan(2);
  expect(nav.startInWood).toBe(1);       // un point dans le bois de Plagne Centre…
  expect(nav.closestInWood).not.toBe(1);  // …le point de la navmesh le plus proche est hors du bois
  expect(nav.hut).toBe(true);

  // poursuite : le joueur attend sur une piste de Plagne Centre, deux flocons
  const chase = await page.evaluate(() => {
    const s = (window as any).__ski, E = s.eco(), p = s.PISTES.find((q: any) => q.real && q.samples.length > 80 && q.samples.some((a: any) => Math.hypot(a.x + 100, a.z - 60) < 200)) || s.PISTES[0], a = p.samples[Math.floor(p.samples.length / 2)];
    s.teleport(a.x, a.z, 0); s.clear(); s.input.down = true; E.money = 100;   // freine : reste sur place
    s.infraction(2.3, 'Trop vite dans la station');
    const vigShown = !document.getElementById('vig')!.hidden, flakes = document.getElementById('vigF')!.textContent, x0 = s.P.pos.x, z0 = s.P.pos.z;
    let t = 0, dmin = 1e9, dispatched = 0;
    for (; t < 420 && !s.VIG.caught; t += 0.5) {
      s.step(60);
      for (const g of s.PATROL.agents) if (g.patrol.on) { dispatched = Math.max(dispatched, s.PATROL.agents.filter((x: any) => x.patrol.on).length); dmin = Math.min(dmin, Math.hypot(g.x - s.P.pos.x, g.z - s.P.pos.z)); }
    }
    return { vigShown, flakes, t, dispatched, dmin, moved: Math.round(Math.hypot(s.P.pos.x - x0, s.P.pos.z - z0)), caught: s.VIG.caught, money: E.money, fine: s.VIG.lastFine, level: s.VIG.level, dlg: document.getElementById('dlg')!.hidden ? '' : document.getElementById('dlgText')!.textContent, nearPost: Math.hypot(s.P.pos.x - (s.PATROL.hutAt || s.PATROL.post).x, s.P.pos.z - (s.PATROL.hutAt || s.PATROL.post).z), vigAfter: !document.getElementById('vig')!.hidden };
  });
  console.log('poursuite', JSON.stringify(chase));
  expect(chase.vigShown).toBe(true);
  expect(chase.flakes).toBe('❄❄···');
  expect(chase.dispatched).toBe(1);
  expect(chase.caught).toBe(1);
  expect(chase.fine).toBe(40);
  expect(chase.money).toBe(60);
  expect(chase.level).toBe(0);
  expect(chase.vigAfter).toBe(false);
  expect(chase.dlg).toMatch(/Amende de 40 €/);
  expect(chase.nearPost).toBeLessThan(8);
  await page.evaluate(() => (window as any).__ski.closeUi());

  // refuge : caché dans un bois, trois flocons ; pas rattrapé, la vigilance retombe, les pisteurs rentrent
  const hide = await page.evaluate(() => {
    const s = (window as any).__ski, T = s.trees;
    let best = null;   // un arbre au cœur d'un bois (bois tout autour à 30 m), loin des pistes
    for (let i = 0; i < T.x.length && !best; i += 7) { const x = T.x[i] + 2, z = T.z[i] + 2; let ok = s.coverAt(x, z) === 1; for (let a = 0; a < 8 && ok; a++) ok = s.coverAt(x + Math.cos(a) * 30, z + Math.sin(a) * 30) === 1; if (ok) best = [x, z]; }
    s.teleport(best![0], best![1], 0); s.clear(); s.input.down = true;
    s.infraction(3.2, 'Collision avec un skieur');
    const lvl0 = s.VIG.level; let t = 0, maxOn = 0;
    for (; t < 60; t += 0.5) { s.step(60); maxOn = Math.max(maxOn, s.PATROL.agents.filter((x: any) => x.patrol.on && !x.patrol.leave).length); }
    s.clear();
    return { lvl0, maxOn, caught: s.VIG.caught, heat: s.VIG.heat, level: s.VIG.level, leaving: s.PATROL.agents.filter((x: any) => x.patrol.on && !x.patrol.leave).length };
  });
  console.log('refuge', JSON.stringify(hide));
  expect(hide.lvl0).toBe(3);
  expect(hide.maxOn).toBe(2);
  expect(hide.caught).toBe(1);          // toujours une seule fois (la première poursuite)
  expect(hide.heat).toBeLessThan(0.5);
  expect(hide.leaving).toBe(0);
  await expectNoErrors(page);
});
