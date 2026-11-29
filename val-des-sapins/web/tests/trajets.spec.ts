/* T12 : trajets à pied et files d'attente.
   - Files d'attente (une file, 1,25 m entre deux personnes) : chacun rejoint la dernière place, avance à la sienne et
     monte dans l'ordre d'arrivée ; jamais deux personnes de la file à moins de 0,8 m.
   - Piétons du village (skis sur l'épaule pour la moitié) : jamais dans un bâtiment, une terrasse, un obstacle ou une
     pente raide ; jamais à moins de 0,6 m d'un autre piéton, d'une personne dans une file ou d'un habitant (épaule
     contre épaule au plus) ; chacun va d'une porte à l'autre.
   - Serveurs : restent sur leur terrasse, à plus de 0,55 m de chaque client, et servent les tables.
   - Sièges : balancement borné (au plus 0,075 rad), plus ample à l'embarquement qu'en ligne ; le passager suit son
     siège. Aucun tirage du générateur partagé (voir vegetation.spec). */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('trajets à pied : files d’attente, piétons, serveurs, sièges balancés', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, W = s.WALK, Q = s.QUEUE;
    Q.log.length = 0;
    const peds = W.peds.filter((n: any) => n.route), ends = peds.map(() => 0), lastS = peds.map((n: any) => n.s);
    let minPed = 1e9, minQ = 1e9, blocked = 0, minW = 1e9, offDeck = 0, maxQ = 0, served = 0, carryH = 1e9, swingMax = 0, seatErr = 0, samples = 0;
    const wasPause = W.waiters.map(() => false);
    for (let t = 0; t < 300; t += 0.1) {
      s.crowdTick(0.1);
      peds.forEach((n: any, i: number) => { if ((n.s >= n.len - 1e-6 || n.s <= 1e-6) && Math.abs(n.s - lastS[i]) > 1e-6) ends[i]++; lastS[i] = n.s; });
      W.waiters.forEach((w: any, i: number) => { const p = w.pause > 0 && !w.back; if (p && !wasPause[i]) served++; wasPause[i] = p; });
      if (Math.round(t * 10) % 5 !== 0) continue;
      samples++;
      for (const n of peds) {
        if (s.blockedAt(n.x, n.z)) blocked++;
        for (const o of s.npcs) { if (o === n || o.show === 'none' || !(o.mode === 'ped' || o.mode === 'queue' || o.mode === 'npc')) continue; minPed = Math.min(minPed, Math.hypot(o.x - n.x, o.z - n.z)); }
      }
      for (const L of s.LIFTS) { const q = L.q || []; maxQ = Math.max(maxQ, q.length); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) minQ = Math.min(minQ, Math.hypot(q[i].x - q[j].x, q[i].z - q[j].z)); }
      for (const w of W.waiters) {
        const d = w.deck, c = Math.cos(d.rot), sn = Math.sin(d.rot), dx = w.x - d.cx, dz = w.z - d.cz, u = dx * c - dz * sn, v = dx * sn + dz * c;
        if (Math.abs(u) > d.W / 2 || Math.abs(v) > d.D / 2) offDeck++;
        for (const [fu, fv] of d.folk) minW = Math.min(minW, Math.hypot(u - fu, v - fv));
      }
      // passagers des télésièges : à leur place sur le siège balancé
      for (const n of s.npcs) if (n.mode === 'lift' && n.L.type === 'chair' && n.show === 'sit') {   // (l'image de l'embarquement, encore au sol, n'est pas comptée)
        const L = n.L, u = (L.phase + n.chair * L.spacing) % (2 * L.total), sw = s.chairSwing(L, n.chair, u, s.clock);
        swingMax = Math.max(swingMax, Math.abs(sw));
        const g = L.up.pointAt(u, new s.THREE.Vector3()); g.y -= s.liftDrop(L, u);   // T15c : siège abaissé près des gares
        const dy = n.y - g.y, expect = -2.3 * Math.cos(sw) - 0.12 * Math.sin(sw);
        seatErr = Math.max(seatErr, Math.abs(dy - expect));
      }
    }
    // hauteur des skis portés : au-dessus des épaules (rendu du squelette, une image)
    const by: any = {}; for (const e of Q.log) (by[e.L] = by[e.L] || { join: [], board: [] })[e.ev].push(e.k);
    let fifo = 0, boards = 0; for (const L in by) { const { join, board } = by[L]; boards += board.length; const order = join.filter((k: number) => board.includes(k)); board.forEach((k: number, i: number) => { if (order[i] !== k) fifo++; }); }
    const L0 = s.LIFTS.find((L: any) => L.type === 'chair'), sw0 = Math.abs(s.chairSwing(L0, 0, L0.s0, 0.76)), sw1 = Math.abs(s.chairSwing(L0, 0, L0.total / 2, 0.76));
    return { routes: W.routes, peds: peds.length, carry: peds.filter((n: any) => n.carry).length, waiters: W.waiters.length, ends: Math.min(...ends), joins: Q.log.filter((e: any) => e.ev === 'join').length, boards, fifo, maxQ, minPed, minQ, blocked, minW, offDeck, served, swingMax, seatErr, swBoard: sw0, swLine: sw1, samples, initMs: W.initMs };
  });
  console.log('trajets', JSON.stringify(r));
  // files d'attente
  expect(r.boards).toBeGreaterThan(30);
  expect(r.fifo).toBe(0);
  expect(r.minQ).toBeGreaterThan(0.8);
  // piétons
  expect(r.peds).toBeGreaterThanOrEqual(8);
  expect(r.carry).toBeGreaterThanOrEqual(4);
  expect(r.blocked).toBe(0);
  expect(r.minPed).toBeGreaterThan(0.6);
  expect(r.ends).toBeGreaterThanOrEqual(1);
  // serveurs
  expect(r.waiters).toBeGreaterThanOrEqual(4);
  expect(r.offDeck).toBe(0);
  expect(r.minW).toBeGreaterThan(0.55);
  expect(r.served).toBeGreaterThan(r.waiters);
  // sièges
  expect(r.swingMax).toBeLessThanOrEqual(0.075);
  expect(r.swBoard).toBeGreaterThan(r.swLine * 2);
  expect(r.seatErr).toBeLessThan(0.01);
  await expectNoErrors(page);
});
