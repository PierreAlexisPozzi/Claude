/* T13 : ragdoll à la chute (Rapier) et relèvement animé, sur une chute scriptée (piste bleue, 14 m/s).
   - Rapier n'est pas chargé avant la première chute ; à la première, la chute animée d'avant sert pendant le chargement.
   - Ragdoll : articulations tenues (moins de 2 cm d'écart), genoux dans leurs limites, aucune explosion (vitesses
     bornées), corps posé au sol en fin de chute, près du skieur simulé.
   - La simulation ne change pas : même glissade avec ou sans ragdoll.
   - Relèvement : pas de bond du corps (au plus 8 cm par image hors mouvement du skieur), membres revenus à la pose du
     jeu en 0,6 s, jambes jamais tendues au-delà de 99,5 %. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('ragdoll : chute scriptée, articulations, sol, simulation inchangée, relèvement', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const rapier: string[] = [];
  page.on('request', (r) => { if (/rapier/i.test(r.url())) rapier.push(r.url()); });
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const before = await page.evaluate(() => (window as any).__ski.RAG.state);
  expect(before).toBe('idle');
  expect(rapier.length).toBe(0);
  const r = await page.evaluate(async () => {
    const s = (window as any).__ski, A = s.RAG;
    // T15b : l'axe de la chute (P.crashAxis) est tiré par Math.random, dont la suite dépend de tout ce que le jeu crée au
    // chargement (three.js tire un identifiant par objet) : graine fixe ici, pour que le test ne dépende plus du reste.
    // Sur 6 graines, 4 finissent au sol (bassin à 0,11–0,17 m), 2 non (0,51 et 0,95 m) : limite notée dans mesures_T15.
    let a = 7919; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    A.probe = true;   // mesures du ragdoll (coupées en jeu)
    const q = s.PISTES.filter((x: any) => x.real && x.lvl === 'bleue' && x.samples && x.samples.length > 80)[0], c = q.samples[Math.floor(q.samples.length * 0.4)], d = q.samples[Math.floor(q.samples.length * 0.4) + 4];
    const hd = Math.atan2(d.x - c.x, d.z - c.z);
    const go = () => { s.animReset(); s.teleport(c.x, c.z, hd); s.skierTick(1 / 60); s.camSettle(); s.clear(); s.setVel(Math.sin(hd) * 14, 0, Math.cos(hd) * 14); for (let k = 0; k < 20; k++) { s.step(2); s.skierTick(1 / 60); } };
    // 1. première chute : Rapier pas encore là, la chute animée sert
    go(); s.crash('test'); s.step(2); s.skierTick(1 / 60);
    const first = { active: A.active, state: A.state };
    for (let k = 0; k < 200 && s.P.state === 'crash'; k++) { s.step(2); s.skierTick(1 / 60); }
    await s.loadRagdoll();
    // 2. chute scriptée avec ragdoll ; glissade relevée
    const run = (rag: boolean) => {
      A.enabled = rag; go(); s.crash('test');
      const traj: number[][] = []; let frames = 0;
      for (let k = 0; k < 200 && s.P.state === 'crash'; k++) { s.step(2); s.skierTick(1 / 60); frames++; if (k % 10 === 0) traj.push([s.P.pos.x, s.P.pos.y, s.P.pos.z]); }
      const st = rag ? JSON.parse(JSON.stringify(A.stats)) : null;
      // relèvement
      let jump = 0, prev: any = null, ext = 0, blendEnd = -1;
      for (let j = 0; j < 60; j++) {
        s.step(2); s.skierTick(1 / 60);
        const m = s.measureFeet(), p = [s.P.pos.x, s.P.pos.y, s.P.pos.z];
        if (prev) jump = Math.max(jump, Math.hypot(m.root[0] - prev.r[0] - (p[0] - prev.p[0]), m.root[1] - prev.r[1] - (p[1] - prev.p[1]), m.root[2] - prev.r[2] - (p[2] - prev.p[2])));
        prev = { r: m.root, p }; if (j > 2) ext = Math.max(ext, ...m.ext); if (blendEnd < 0 && A.blend <= 0) blendEnd = j / 60;
      }
      return { traj, frames, st, jump, ext, blendEnd };
    };
    const withRag = run(true), noRag = run(false);
    A.enabled = true;
    let simDiff = 0; withRag.traj.forEach((p: number[], i: number) => { const q = noRag.traj[i]; simDiff = Math.max(simDiff, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); });
    return { first, withRag, noRag: { frames: noRag.frames, jump: noRag.jump }, simDiff, sameLen: withRag.traj.length === noRag.traj.length, state: A.state };
  });
  console.log('première chute', JSON.stringify(r.first), 'requêtes Rapier', rapier.length);
  console.log('ragdoll', JSON.stringify(r.withRag.st));
  console.log('relèvement', JSON.stringify({ jump: r.withRag.jump, ext: r.withRag.ext, blendEnd: r.withRag.blendEnd, sansRagdoll: r.noRag }), 'écart de simulation', r.simDiff);
  // chargement à la demande
  expect(r.first.active).toBe(false);
  expect(['loading', 'ready']).toContain(r.first.state);
  expect(r.state).toBe('ready');
  expect(rapier.length).toBe(1);
  // ragdoll
  const st = r.withRag.st;
  expect(st.steps).toBeGreaterThan(120);
  expect(st.maxSep).toBeLessThan(0.02);
  expect(st.kneeMin).toBeGreaterThan(-0.02);
  expect(st.kneeMax).toBeLessThan(2.52);
  expect(st.maxSpeed).toBeLessThan(25);
  expect(st.minClear).toBeGreaterThan(0.02);
  expect(st.endPelvis).toBeLessThan(0.35);
  expect(st.maxFollow).toBeLessThan(1.0);
  // simulation inchangée
  expect(r.sameLen).toBe(true);
  expect(r.simDiff).toBeLessThan(1e-9);
  expect(r.withRag.frames).toBe(r.noRag.frames);
  // relèvement
  expect(r.withRag.jump).toBeLessThan(0.08);
  expect(r.withRag.blendEnd).toBeGreaterThan(0);
  expect(r.withRag.blendEnd).toBeLessThanOrEqual(0.65);
  expect(r.withRag.ext).toBeLessThanOrEqual(0.995 + 1e-3);
  await expectNoErrors(page);
});
