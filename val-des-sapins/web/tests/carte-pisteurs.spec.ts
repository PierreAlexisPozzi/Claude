/* T16b : les pisteurs à ta recherche sont sur la carte, pour leur échapper.
   - Poursuite lancée (deux flocons) : le pisteur est sur la mini-carte (pastille rouge à sa position, zone de 160 m où
     il te repère), sur le plan (M) et dans le bandeau-boussole (✚, gardé au bord quand il est derrière).
   - L'effet est mesuré sur les images : pixels rouges à l'endroit calculé, avec et sans le pisteur.
   - Quand il rentre au poste (vigilance retombée), il disparaît de la carte et du bandeau. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

const red = (page: any, id: string, x: number, y: number, r: number) => page.evaluate(([id, x, y, r]: any) => {
  const c = document.getElementById(id) as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(Math.round(x - r), Math.round(y - r), 2 * r + 1, 2 * r + 1).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] < 80 && d[i + 2] < 80) n++;
  return n;
}, [id, x, y, r]);

test('pisteurs sur la mini-carte, le plan et le bandeau', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  // poursuite : sur une piste de Plagne Centre, deux flocons ; on attend que le pisteur soit à moins de 380 m
  const st = await page.evaluate(async () => {
    const s = (window as any).__ski; await s.loadNav();
    const p = s.PISTES.find((q: any) => q.real && q.samples.length > 80 && q.samples.some((a: any) => Math.hypot(a.x + 100, a.z - 60) < 200)) || s.PISTES[0], a = p.samples[Math.floor(p.samples.length / 2)];
    s.teleport(a.x, a.z, 0); s.clear(); s.input.down = true;
    s.infraction(2.3, 'Trop vite dans la station');
    let t = 0, d = 1e9; for (; t < 300; t += 0.5) { s.step(30); const c = s.chasers(); if (c.length) { d = Math.hypot(c[0].x - s.P.pos.x, c[0].z - s.P.pos.z); if (d < 380 && d > 60) break; } }
    s.clear();
    return { t, d, n: s.chasers().length };
  });
  console.log('poursuite', JSON.stringify(st));
  expect(st.n).toBe(1);
  await pump(page, 2, 0.06);   // le HUD (mini-carte, bandeau) se met à jour tous les dixièmes de seconde

  // mini-carte : 340 px pour 900 m, centrée sur le joueur
  const mini = await page.evaluate(() => { const s = (window as any).__ski, a = s.chasers()[0], R = 170; return { x: R + (a.x - s.P.pos.x) / 900 * 340, y: R + (a.z - s.P.pos.z) / 900 * 340, pist: !(document.querySelector('#cmpM .cmk.pist') as HTMLElement).hidden }; });
  const onMini = await red(page, 'mini', mini.x, mini.y, 6);
  // plan : 1 240 px pour tout le domaine
  await page.evaluate(() => (window as any).__ski.toggleMap(true));
  const bp = await page.evaluate(() => { const s = (window as any).__ski, a = s.chasers()[0]; return s.mapXY(a.x, a.z); });
  const onBig = await red(page, 'bigmap', bp[0], bp[1], 8);
  await page.evaluate(() => document.getElementById('closeMap')!.click());
  // sans le pisteur (le temps d'une image) : plus de rouge au même endroit
  await page.evaluate(() => { const s = (window as any).__ski; s.PATROL.frozen = true; for (const g of s.PATROL.agents) g.patrol.leave = true; });   // ils rentrent (figés : aucun autre n'est envoyé)
  await pump(page, 2, 0.06);
  const offMini = await red(page, 'mini', mini.x, mini.y, 6);
  const pistAfter = await page.evaluate(() => !(document.querySelector('#cmpM .cmk.pist') as HTMLElement).hidden);
  await page.evaluate(() => (window as any).__ski.toggleMap(true));
  const offBig = await red(page, 'bigmap', bp[0], bp[1], 8);
  await page.evaluate(() => document.getElementById('closeMap')!.click());
  console.log('carte', JSON.stringify({ mini, onMini, offMini, bp, onBig, offBig, pistAfter }));
  expect(mini.pist).toBe(true);
  expect(onMini).toBeGreaterThan(40); expect(offMini).toBeLessThan(onMini / 4);
  expect(onBig).toBeGreaterThan(80); expect(offBig).toBeLessThan(onBig / 4);
  expect(pistAfter).toBe(false);
  await expectNoErrors(page);
});

/* T16c (après le test de jeu) : la vitesse n'est sanctionnée qu'en station, et l'on peut semer les pisteurs. */
test('pisteurs : vitesse sanctionnée en station seulement, fuite hors de vue', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(async () => {
    const s = (window as any).__ski; await s.loadNav();
    // 1. une piste loin de tout bâtiment, à 15 m/s pendant 10 s : aucune infraction
    let far: any = null;
    for (const p of s.PISTES) { if (p.hidden || !p.samples) continue; for (let i = 5; i < p.samples.length - 10 && !far; i += 5) { const a = p.samples[i]; if (!s.inStation(a.x, a.z) && s.BUILDINGS.every((b: any) => Math.hypot(b.x - a.x, b.z - a.z) > 250)) far = { p, i }; } if (far) break; }
    const S = far.p.samples, a = S[far.i], b = S[far.i + 4], yaw = Math.atan2(b.x - a.x, b.z - a.z);
    s.teleport(a.x, a.z, yaw); s.clear(); s.setVel(Math.sin(yaw) * 15, 0, Math.cos(yaw) * 15); s.step(600);
    const heatPiste = s.VIG.heat;
    // 2. en station, vite : infraction. S01 : la zone lente se limite aux fronts de neige (bâtiment commerçant d'un
    // village) et la sanction attend 3 s de grâce après l'entrée : immeuble de front de neige, 4 s (80 × 6 pas de 1/120 s) au lieu de 1
    const fr = s.slowFronts(), bd = fr.find((q: any) => q.type === 'block') || fr[0], sx = bd.x + Math.sin(bd.rot) * (bd.d / 2 + 15), sz = bd.z + Math.cos(bd.rot) * (bd.d / 2 + 15);
    s.teleport(sx, sz, bd.rot); s.clear(); let heatStation = 0; for (let k = 0; k < 80 && !heatStation; k++) { s.setVel(Math.cos(bd.rot) * 12, 0, -Math.sin(bd.rot) * 12); s.step(6); heatStation = s.VIG.heat; }
    s.VIG.heat = 0; s.infraction(0, '');
    // 3. poursuite, puis on file à 450 m à découvert : le pisteur va où il nous a vus, ne nous rattrape pas, abandonne
    const p0 = { x: a.x, z: a.z }; s.teleport(p0.x, p0.z, 0); s.clear(); s.input.down = true; s.infraction(2.3, 'test');
    let t = 0; for (; t < 200 && !s.chasers().length; t += 0.5) s.step(30);
    let g = s.chasers()[0]; for (; t < 400 && g && Math.hypot(g.x - p0.x, g.z - p0.z) > 150; t += 0.5) s.step(30);
    let q: any = null; for (let k = 60; k < S.length && !q; k++) { const c = S[(far.i + k) % S.length]; if (Math.hypot(c.x - p0.x, c.z - p0.z) > 450 && s.coverAt(c.x, c.z) !== 1) q = c; }
    if (!q) { const ang = Math.atan2(g.x - p0.x, g.z - p0.z) + Math.PI; q = { x: p0.x + Math.sin(ang) * 460, z: p0.z + Math.cos(ang) * 460 }; }
    s.teleport(q.x, q.z, 0); s.clear(); s.input.down = true;
    const caught0 = s.VIG.caught; let minD = 1e9;
    for (let k = 0; k < 600; k++) { s.step(30); for (const c of s.chasers()) minD = Math.min(minD, Math.hypot(c.x - s.P.pos.x, c.z - s.P.pos.z)); }
    s.clear();
    return { piste: far.p.name, heatPiste, heatStation, caught: s.VIG.caught - caught0, minD: Math.round(minD), level: s.VIG.level, left: s.chasers().length, toast: [...document.querySelectorAll('#toasts > *')].map((e) => e.textContent).join(' | ').slice(0, 200) };
  });
  console.log('fuite', JSON.stringify(r));
  expect(r.heatPiste).toBe(0);
  expect(r.heatStation).toBeGreaterThan(0);
  expect(r.caught).toBe(0);
  expect(r.minD).toBeGreaterThan(160);
  expect(r.level).toBeLessThan(2);
  await expectNoErrors(page);
});
