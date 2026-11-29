/* T15c : sortie des télésièges et télécabines. Pour chaque appareil (hors téléskis) :
   - au moins une sortie (piste plus basse que la gare, à moins de 160 m) ;
   - le point d'arrivée est hors de la gare, des immeubles et des obstacles ;
   - après la montée, le joueur y est, tourné vers les sorties : la gare n'est pas devant la caméra (plus de 70° de son
     axe) et au moins une sortie est devant (moins de 60° : un point de la piste ~48 m plus bas) ;
   - le bandeau d'arrivée liste les sorties avec leur direction. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('sorties des télésièges : à l\'écart de la gare, tourné vers les pistes', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const n = await page.evaluate(() => (window as any).__ski.LIFTS.length);
  const rows: any[] = [];
  for (let i = 0; i < n; i++) {
    const r0 = await page.evaluate((i) => {
      const s = (window as any).__ski, L = s.LIFTS[i]; if (L.type === 'tbar') return null;
      s.unlockAll(); s.photo(null);
      // une vraie montée (embarquement, trajet accéléré, débarquement)
      s.teleport(L.board.x, L.board.z, L.yaw); s.clear(); s.queued.add('action'); s.stepSim(s.STEP);
      if (s.P.state !== 'lift') return { name: L.name, why: 'embarquement' };
      s.input.up = true; let t = 0; while (s.P.state === 'lift' && t < 900) { s.stepSim(s.STEP); t += s.STEP; } s.clear();
      return { name: L.name, d: Math.hypot(s.P.pos.x - L.out[0], s.P.pos.z - L.out[1]), yaw: s.P.yaw, out: L.out, exits: L.exits.map((e: any) => e.name), msg: document.getElementById('trickS')!.textContent };
    }, i);
    if (!r0) continue;
    await pump(page, 12, 1 / 60);
    const v = await page.evaluate((i) => {
      const s = (window as any).__ski, L = s.LIFTS[i], c = s.camera, T = s.THREE, f = new T.Vector3(); c.getWorldDirection(f); f.y = 0; f.normalize();
      const ang = (x: number, z: number) => { const d = new T.Vector3(x - c.position.x, 0, z - c.position.z).normalize(); return Math.acos(Math.max(-1, Math.min(1, f.dot(d)))) * 57.3; };
      const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
      return { station: ang(L.T.x - fx * 5.5, L.T.z - fz * 5.5), exit: Math.min(...L.exits.map((e: any) => ang(e.ax, e.az))), camD: Math.hypot(L.T.x - c.position.x, L.T.z - c.position.z) };
    }, i);
    rows.push({ ...r0, ...v });
  }
  console.log('sorties', JSON.stringify(rows.map((r) => ({ name: r.name, d: r.d && +r.d.toFixed(2), station: Math.round(r.station), exit: Math.round(r.exit), exits: r.exits, msg: r.msg }))));
  expect(rows.length).toBeGreaterThan(8);
  for (const r of rows) {
    expect(r.why, r.name).toBeUndefined();
    expect(r.exits.length, r.name).toBeGreaterThan(0);
    expect(r.d, r.name).toBeLessThan(0.5);
    expect(r.station, r.name).toBeGreaterThan(70);      // la gare n'est pas devant
    expect(r.exit, r.name).toBeLessThan(60);            // une sortie est devant
    expect(r.msg, r.name).toMatch(/[←↖↑↗→]/);
  }
  await expectNoErrors(page);
});
