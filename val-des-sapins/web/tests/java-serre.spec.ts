/* S05 : Java pris au plus court est chronométré, et le joueur comprend son chrono.
   - Critères 1 et 4 : viser S[14] à S[16] de Java depuis le départ du jeu, de 12 à 65 km/h ; message du départ différé.
   - Critère 2 : aucun chrono de Java vers la Grande Pente. Le balayage de 612 trajets est celui de
     ligne-intention.spec.ts ; ici, les cibles de la Grande Pente dont le trajet passe la ligne de Java au plus près des
     départs serrés (S[58] à S[82], une par une, et 10 m de chaque côté), avec la marge mesurée sur le cap strict.
   - Critère 3 : S[1] à S[13], lancement au même pas que la règle de S04 (rejouée par l'observateur).
   - Critère 5 : origine du temps au dernier pas sous 9 km/h ; départ arrêté dans l'axe à 0.
   - Critère 6 : fantôme d'un départ serré, rejoué à la descente suivante.
   Notations : g = startLine(p) ; s = distance signée le long de u, w = écart latéral (intérieur du virage : w < 0) ;
   angle = angle de la vitesse horizontale avec u ; « viser S[i] » = __auto.steerTo jusqu'à 8 m du point, puis le suiveur. */
import { test, expect, type Browser } from '@playwright/test';
import { openGame, start, pump, expectNoErrors, AUTOPILOT } from './helpers';

const TOOLS = `
(() => {
  const s = window.__ski, P = s.P, A = window.__auto;
  const piste = n => s.PISTES.find(p => p.name === n);
  const sw = (g) => { const dx = P.pos.x - g.x, dz = P.pos.z - g.z; return { s: dx * g.ux + dz * g.uz, w: dz * g.ux - dx * g.uz }; };
  const at = (g, sv, wv) => [g.x + g.ux * sv - g.uz * wv, g.z + g.uz * sv + g.ux * wv];
  const ang = (g) => { const vh = Math.hypot(P.vel.x, P.vel.z); return vh < 1e-6 ? 180 : Math.acos(Math.max(-1, Math.min(1, (P.vel.x * g.ux + P.vel.z * g.uz) / vh))) * 180 / Math.PI; };
  const fast = () => (P.state === 'ski' || P.state === 'air') && P.vel.length() >= 2.5;
  // message du dernier « Départ » affiché : [titre, texte]
  const depart = () => { const t = [...document.querySelectorAll('#toasts .toast')].find(t => t.querySelector('b').textContent.startsWith('Départ')); return t ? [t.querySelector('b').textContent, t.querySelector('span').textContent] : null; };
  const home = () => {
    s.chrono && s.chronoAbort('test'); s.clear();
    const L = s.SPAWN_LIFT(); s.teleport(L.out[0], L.out[1], L.outYaw); s.stepSim(s.STEP); s.stepSim(s.STEP); s.clear();
    document.getElementById('toasts').innerHTML = '';
  };
  const follower = (p, idx) => { const S = p.samples; return () => {
    let bi = idx, bd = 1e9; for (let i = Math.max(0, idx - 2); i < Math.min(S.length, idx + 30); i++) { const d = Math.hypot(S[i].x - P.pos.x, S[i].z - P.pos.z); if (d < bd) { bd = d; bi = i; } }
    if (bd < p.w / 2 + 30) idx = Math.max(idx, bi);
    const look = S[Math.min(S.length - 1, idx + 3)]; A.steerTo(look.x, look.z, p.lvl === 'verte' ? 43 : 65, 1); }; };
  /* Vise S[i] de la piste name (décalé de lat m sur le côté) au plafond cap, puis suit la piste follow s ou jusqu'au
     chrono. Relève le franchissement de la ligne de Java, l'angle minimal ensuite (≥ 9 km/h, tant que 0 ≤ s ≤ 28 m et
     −12,5 ≤ w ≤ 10 m), le pas où la règle de S04 aurait lancé le chrono, le dernier pas sous 9 km/h et le lancement. */
  const trip = (name, i, cap, follow, lat = 0) => {
    const p = piste(name), S = p.samples, J = piste('Java'), g = s.startLine(J), a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const T = { x: S[i].x - (b.z - a.z) / l * lat, z: S[i].z + (b.x - a.x) / l * lat };
    home(); let f = null, reach = 0, prev = sw(g).s, n = 0, cross = null, open = false, ref04 = null, open04 = false, slowN = -1, start = null;
    for (let t = 0; t < 60 && !start; t += s.STEP) {
      if (P.state === 'crash') s.clear();
      else if (P.state === 'ski' || P.state === 'air') { if (!f) { A.steerTo(T.x, T.z, cap, 1); if (Math.hypot(T.x - P.pos.x, T.z - P.pos.z) < 8) { f = follower(p, i); reach = t; } } else if (t - reach < follow) f(); else break; }
      s.stepSim(s.STEP); n++;
      const q = sw(g), an = ang(g);
      if (!fast()) slowN = n;
      if (prev < 0 && q.s >= 0 && Math.abs(q.w) < 25) {
        cross = { n, w: +q.w.toFixed(2), ang: +an.toFixed(1), kmh: +(P.vel.length() * 3.6).toFixed(1), min: 999 };
        open = q.w >= -12.5 && q.w <= 10 && an <= 45; open04 = Math.abs(q.w) <= 10 && an <= 45;
      }
      prev = q.s;
      if (open && (q.s < 0 || q.s > 28 || q.w < -12.5 || q.w > 10)) open = false;
      if (open && fast()) cross.min = Math.min(cross.min, an);
      if (open04 && (q.s < 0 || q.s > 12 || Math.abs(q.w) > 10)) open04 = false;
      if (open04 && ref04 === null && fast() && an <= 20) { ref04 = n; open04 = false; }
      if (s.chrono) start = { p: s.chrono.p.name, n, s: +q.s.toFixed(2), w: +q.w.toFixed(2), ang: +an.toFixed(1), t0: s.chrono.t, itk0: s.chrono.it[g.k0], rec: s.chrono.rec.length / 4, toast: depart() };
    }
    // origine attendue : le premier pas à 9 km/h ou plus depuis le franchissement
    const o = start && cross ? Math.max(cross.n, slowN + 1) : null;
    s.clear(); s.chrono && s.chronoAbort('test');
    return { name, i, cap, lat, cross, ref04, start, relance: o !== null && o > cross.n, t0want: o === null ? null : (start.n - o) * s.STEP };
  };
  window.__s05 = { piste, sw, at, ang, fast, depart, home, follower, trip };
})();
`;

async function open(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 } });
  const page = await ctx.newPage();
  await openGame(page, 'web');
  await page.evaluate(AUTOPILOT);
  await page.evaluate(TOOLS);
  await start(page);
  await pump(page, 2);
  return { ctx, page };
}
const CAPS = [12, 20, 30, 45, 65];
const STEP = 1 / 120;

/** message du départ : la banderole n'est citée que si le chrono démarre à 0,5 s ou plus ; l'or reste affiché */
function checkToast(q: any, relance: boolean, k: string) {
  expect(q.toast, k).not.toBeNull();
  expect(q.toast[0], k).toBe('Départ · Java');
  expect(q.toast[1], k).toMatch(/Or\s\d+:\d\d\.\d/);
  if (q.t0 < 0.5) expect(q.toast[1], k).toMatch(/^Or /);                  // message actuel, inchangé
  else expect(q.toast[1], k).toMatch(relance ? /^Compté depuis ta relance après la banderole · Or\s/ : /^Compté depuis la banderole · Or\s/);
}

test('java serré : S[14] à S[16] chronométrés, S[1] à S[13] comme S04, message du départ (critères 1, 3, 4)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);
  const runs = async (is: number[]) => page.evaluate(([is, caps]) => is.flatMap(i => caps.map(cap => (window as any).__s05.trip('Java', i, cap, 25))), [is, CAPS]);

  const c1 = await runs([14, 15, 16]);
  console.log('critère 1 [cible, plafond, w0, angle0, s, w, angle, t0]', JSON.stringify(c1.map((r: any) => [r.i, r.cap, r.cross?.w, r.cross?.ang, r.start?.s, r.start?.w, r.start?.ang, r.start && +r.start.t0.toFixed(2)])));
  expect(c1.length).toBe(15);
  for (const r of c1) {
    const k = 'S[' + r.i + '] ' + r.cap, q = r.start;
    expect(q, k).not.toBeNull();
    expect(q.p, k).toBe('Java');
    expect(q.s, k).toBeLessThanOrEqual(28);
    expect(q.ang, k).toBeLessThanOrEqual(8);
    expect(q.itk0, k).toBe(0);
    expect(Math.abs(q.t0 - r.t0want), k).toBeLessThanOrEqual(STEP + 1e-9);   // équité : compté depuis la ligne, ou la relance
    expect(q.t0, k).toBeGreaterThanOrEqual(0.5);                             // critère 4 : départ différé
    checkToast(q, r.relance, k);
  }
  expect(c1.some((r: any) => r.relance) && c1.some((r: any) => !r.relance)).toBe(true);   // les deux messages sont joués

  const c3 = await runs([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  console.log('critère 3 [cible, plafond, w0, angle0, s, t0, pas − pas S04]', JSON.stringify(c3.map((r: any) => [r.i, r.cap, r.cross?.w, r.cross?.ang, r.start?.s, r.start && +r.start.t0.toFixed(2), r.start && r.start.n - r.ref04])));
  expect(c3.length).toBe(65);
  for (const r of c3) {
    const k = 'S[' + r.i + '] ' + r.cap, q = r.start;
    expect(q, k).not.toBeNull();
    expect(q.p, k).toBe('Java');
    expect(q.n, k).toBe(r.ref04);                                            // même pas de lancement que S04
    expect(Math.abs(q.t0 - r.t0want), k).toBeLessThanOrEqual(STEP + 1e-9);
    checkToast(q, r.relance, k);
  }
  await expectNoErrors(page);
  await ctx.close();
});

test('java serré : aucun chrono de Java vers la Grande Pente, au plus près des départs serrés (critère 2)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);
  const out: any[] = [];
  for (const lat of [-10, 0, 10]) out.push(...await page.evaluate(([lat, caps]: any) => {
    const r: any[] = []; for (let i = 58; i <= 82; i++) for (const cap of caps) r.push((window as any).__s05.trip('Grande Pente', i, cap, 2, lat)); return r;
  }, [lat, CAPS]));
  const armed = out.filter((r) => r.cross && r.cross.w >= -12.5 && r.cross.w <= 10 && r.cross.ang <= 45);
  const wide = armed.filter((r) => r.cross.w < -9.5), min = Math.min(...armed.map((r) => r.cross.min));
  console.log('critère 2, trajets', out.length, 'ligne de Java franchie', armed.length, 'dont w < −9,5 m', wide.length, 'angle minimal', min.toFixed(1));
  expect(out.filter((r) => r.start).map((r) => [r.i, r.cap, r.lat, r.start.p])).toEqual([]);
  expect(wide.length).toBeGreaterThan(20);                                   // la zone élargie est bien traversée
  expect(min).toBeGreaterThanOrEqual(10);                                    // marge ≥ 2° sur le cap strict (8°)
  await expectNoErrors(page);
  await ctx.close();
});

test('java serré : le temps part du dernier pas sous 9 km/h (critère 5)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);
  const c5 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s05, P = s.P, out: any[] = [];
    // phases : [angle avec u (°), vitesse imposée (m/s), distance à parcourir (m)] ; la première franchit la ligne
    const V = 15 / 3.6, cases: Record<string, number[][]> = {
      'lent, biais, redressement': [[0, 1, 1.2], [30, V, 4], [0, V, 3]],
      'lent, biais de l\'autre côté': [[0, 1, 1.2], [-30, V, 4], [0, V, 3]],
      'rapide en biais, freinage, relance': [[30, V, 2.5], [30, 1, 0.6], [30, V, 3], [0, V, 3]],
      'arrêté dans l\'axe': [[0, 1, 1.2], [0, V, 3]],
    };
    const J = X.piste('Java'), g = s.startLine(J), ax = Math.atan2(g.ux, g.uz);
    for (const [k, ph] of Object.entries(cases)) {
      X.home(); const y0 = ax + ph[0][0] * Math.PI / 180, [x, z] = X.at(g, -0.5, 0); s.teleport(x, z, y0); s.stepSim(s.STEP);
      let n = 0, slowN = -1, crossN = -1, prev = X.sw(g).s, got: any = null, slowFast = 0;
      for (const [a, v, dist] of ph) {
        const yaw = ax + a * Math.PI / 180; let d = 0;
        for (let j = 0; j < 1200 && d < dist && !got; j++) {
          const x0 = P.pos.x, z0 = P.pos.z;
          if (P.state === 'ski') { P.yaw = yaw; s.setVel(Math.sin(yaw) * v, P.vel.y, Math.cos(yaw) * v); }
          s.stepSim(s.STEP); n++; d += Math.hypot(P.pos.x - x0, P.pos.z - z0);
          const q = X.sw(g); if (prev < 0 && q.s >= 0) crossN = n; prev = q.s;
          if (!X.fast()) slowN = n; else if (crossN > 0 && !s.chrono) slowFast++;
          if (s.chrono) got = { n, t: s.chrono.t, rec: s.chrono.rec.length / 4, toast: X.depart(), s: +q.s.toFixed(2), last: s.chrono.rec.slice(-4), pos: [P.pos.x, P.pos.y, P.pos.z] };
        }
      }
      s.chrono && s.chronoAbort('test'); s.clear();
      out.push({ k, crossN, slowN, got, slowFast, want: got && (got.n - slowN) * s.STEP });
    }
    return out;
  });
  console.log('critère 5', JSON.stringify(c5));
  expect(c5.length).toBe(4);
  for (const r of c5) {
    expect(r.got, r.k).not.toBeNull();
    expect(r.crossN, r.k).toBeGreaterThan(0);
    expect(r.slowN, r.k).toBeGreaterThanOrEqual(r.crossN);                   // passé sous 9 km/h dans la bande
    expect(Math.abs(r.got.t - r.want), r.k).toBeLessThanOrEqual(STEP + 1e-9);
    if (r.k === 'arrêté dans l\'axe') { expect(r.got.t, r.k).toBe(0); expect(r.got.rec, r.k).toBe(0); }
    else {
      expect(r.got.t, r.k).toBeGreaterThan(0.5);                             // le biais est compté (0 avant S05)
      expect(Math.abs(r.got.rec - r.got.t / 0.1), r.k).toBeLessThanOrEqual(1.01);   // le fantôme suit la même origine
      expect(Math.hypot(r.got.last[0] - r.got.pos[0], r.got.last[2] - r.got.pos[2]), r.k).toBeLessThan(0.6);
    }
    checkToast({ t0: r.got.t, toast: r.got.toast }, true, r.k);
  }
  await expectNoErrors(page);
  await ctx.close();
});

test('java serré : fantôme d\'un départ différé, rejoué à la descente suivante (critère 6)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s05, P = s.P, A = (window as any).__auto, J = X.piste('Java'), S = J.samples, g = s.startLine(J);
    delete s.GHOSTS.Java;
    // descente : viser S[15] à 45 km/h, puis le suiveur jusqu'à la fin (ou jusqu'au chrono si stop)
    const run = (stop: boolean) => {
      X.home(); let f: any = null, st: any = null, last = 0, ghost: any = null, n = 0, crossN = 0, prev = X.sw(g).s;
      for (let t = 0; t < 240; t += s.STEP) {
        if (P.state === 'crash') s.clear();
        else if (P.state === 'ski' || P.state === 'air') { if (!f) { A.steerTo(S[15].x, S[15].z, 45, 1); if (Math.hypot(S[15].x - P.pos.x, S[15].z - P.pos.z) < 8) f = X.follower(J, 15); } else f(); }
        s.stepSim(s.STEP); n++;
        const q = X.sw(g).s; if (!crossN && prev < 0 && q >= 0) crossN = n; prev = q;
        if (s.chrono) { if (!st) { st = { t0: s.chrono.t, wait: (n - crossN) * s.STEP, pos: [P.pos.x, P.pos.y, P.pos.z], toast: X.depart() }; ghost = s.chrono.ghost; if (stop) break; } last = s.chrono.t; }
        else if (st) break;
      }
      s.clear(); s.chrono && s.chronoAbort('test');
      return { st, last, ghost };
    };
    const a = run(false), G = s.GHOSTS.Java, k = a.st ? Math.round(a.st.t0 / 0.1) : 0, fr = (i: number) => G.f.slice(i * 4, i * 4 + 4);
    const d = (i: number) => Math.hypot(fr(i)[0] - a.st.pos[0], fr(i)[2] - a.st.pos[2]);
    const first = G && { s: (fr(0)[0] - g.x) * g.ux + (fr(0)[2] - g.z) * g.uz, w: (fr(0)[2] - g.z) * g.ux - (fr(0)[0] - g.x) * g.uz };
    const b = run(true);
    return { st: a.st, last: a.last, noGhost: a.ghost === null, stored: !!G, ghostT: G && G.t, ghostStart: G && G.it.findIndex((v: any) => v !== null && v !== undefined), frames: G && G.f.length / 4, k, dK: G && d(k), first, replay: !!G && b.ghost === G, second: b.st };
  });
  console.log('critère 6', JSON.stringify(r));
  expect(r.st).not.toBeNull();
  expect(r.st.t0).toBeGreaterThanOrEqual(0.5);
  expect(Math.abs(r.st.t0 - r.st.wait)).toBeLessThanOrEqual(STEP + 1e-9);   // passé à plus de 9 km/h : compté depuis la banderole
  expect(r.noGhost).toBe(true);
  expect(r.stored).toBe(true);
  expect(r.ghostStart).toBe(9);
  expect(Math.abs(r.frames! - Math.round(r.last / 0.1))).toBeLessThanOrEqual(2);
  expect(r.first!.s).toBeGreaterThanOrEqual(-0.5);                          // première image à la banderole
  expect(r.first!.s).toBeLessThanOrEqual(2);
  expect(r.dK!).toBeLessThan(1.5);                                          // image du lancement au bon endroit
  expect(r.replay).toBe(true);
  // descente suivante, avec record et fantôme : le message garde l'or et le record
  expect(r.second!.toast[1]).toMatch(/^Compté depuis la banderole · Or\s\d+:\d\d\.\d · record \d+:\d\d\.\d$/);
  await expectNoErrors(page);
  await ctx.close();
});
