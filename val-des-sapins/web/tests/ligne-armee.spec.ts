/* S03 : la ligne DÉPART reste armée après le franchissement.
   - Critères 1 à 7 : départ arrêté devant la ligne, arrêt dans la bande, ligne franchie en l'air, franchissement juste
     après une arrivée ou une annulation, désarmement (côté, aval, amont, téléportation, bâtiment, remontée), passage
     en travers, départ en travers depuis la bande.
   - Critères 10, 11 et 13 : fantôme d'un départ arrêté sur Java, format des sauvegardes, temps du pilote arrêté / lancé.
   - Critère 12 : mesures consignées (pente au droit des lignes, distance de lancement, arrivées proches d'une ligne).
   Les critères 8 et 9 sont ceux de S02 : tests/camera-depart.spec.ts, inchangé.
   Notations : g = startLine(p) (ligne du jeu, vérifiée identique à celle recalculée par camera-depart.spec.ts),
   s = distance signée le long de u (négative en amont), w = écart latéral, hw = demi-largeur de franchissement. */
import { test, expect, type Browser } from '@playwright/test';
import { openGame, start, pump, expectNoErrors, AUTOPILOT } from './helpers';

const TOOLS = `
(() => {
  const s = window.__ski, P = s.P, I = s.input;
  const line = p => s.startLine(p);
  const sw = (g) => { const dx = P.pos.x - g.x, dz = P.pos.z - g.z; return { s: dx * g.ux + dz * g.uz, w: dz * g.ux - dx * g.uz }; };
  const at = (g, sv, wv) => [g.x + g.ux * sv - g.uz * wv, g.z + g.uz * sv + g.ux * wv];
  const axisYaw = g => Math.atan2(g.ux, g.uz);
  const piste = n => s.PISTES.find(p => p.name === n);
  const toasts = () => [...document.querySelectorAll('#toasts .toast b')].map(b => b.textContent);
  // avant chaque cas : chrono annulé, commandes relâchées, skieur éloigné (le pas suivant est une téléportation)
  const reset = () => {
    s.chrono && s.chronoAbort('test'); s.clear();
    const L = s.SPAWN_LIFT(); s.teleport(L.out[0], L.out[1], L.outYaw); s.stepSim(s.STEP); s.clear();
    document.getElementById('toasts').innerHTML = '';
  };
  // pose le skieur à (s, w) de la ligne, cap yaw, vitesse nulle ; un pas sans commande (pas de téléportation)
  const place = (g, sv, wv, yaw) => { const [x, z] = at(g, sv, wv); s.teleport(x, z, yaw ?? axisYaw(g)); s.stepSim(s.STEP); };
  // vitesse horizontale imposée selon un cap (à ski seulement)
  const impose = (yaw, v) => { if (P.state === 'ski') { P.yaw = yaw; s.setVel(Math.sin(yaw) * v, P.vel.y, Math.cos(yaw) * v); } };
  // un pas ; rend l'état du chrono au pas : lancement (avec s, w, t, toasts), franchissement (s passe de < 0 à ≥ 0)
  const step = (g, prev) => {
    const had = !!s.chrono; s.stepSim(s.STEP); const q = sw(g);
    const r = { q, cross: prev < 0 && q.s >= 0, start: !had && s.chrono ? { name: s.chrono.p.name, idx: s.chrono.idx, t0: s.chrono.t, s: q.s, w: q.w, kmh: +(P.vel.length() * 3.6).toFixed(1), state: P.state, toast: toasts() } : null };
    return r;
  };
  window.__s03 = { line, sw, at, axisYaw, piste, toasts, reset, place, impose, step };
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

test('ligne armée : départ arrêté, arrêt dans la bande, saut, délai supprimé (critères 1 à 4)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);
  expect(await page.evaluate(() => typeof (window as any).__ski.chronoArmed)).toBe('function');

  // critère 1 : posé à s = −0,3 m, w = 0, en axe, à l'arrêt ; « avancer » maintenu
  const c1 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [];
    for (const p of s.chronoPistes()) {
      const g = X.line(p); X.reset(); X.place(g, -0.3, 0);
      let prev = X.sw(g).s, cross: any = null, got: any = null, t = 0;
      for (; t < 6 && !got; t += s.STEP) {
        s.input.up = true; const r = X.step(g, prev); prev = r.q.s;
        if (r.cross && !cross) cross = { kmh: +(s.P.vel.length() * 3.6).toFixed(2), w: +r.q.w.toFixed(2), armed: s.chronoArmed() };
        if (r.start) got = { ...r.start, tt: +t.toFixed(3) };
      }
      s.clear(); out.push({ p: p.name, hw: g.hw, cross, got });
    }
    return out;
  });
  console.log('critère 1', JSON.stringify(c1.map((r: any) => ({ ...r, got: r.got && { ...r.got, toast: undefined } }))));
  expect(c1.length).toBe(10);
  for (const r of c1) {
    expect(r.cross, r.p).not.toBeNull();
    expect(r.cross.kmh, r.p).toBeLessThan(9);                       // le cas est bien joué : franchissement sous 9 km/h
    expect(r.got, r.p).not.toBeNull();                               // aujourd'hui (S02) : aucun chrono
    expect(r.got.name, r.p).toBe(r.p);
    expect(r.got.tt, r.p).toBeLessThan(6);
    expect(r.got.s, r.p).toBeGreaterThanOrEqual(0);
    expect(r.got.s, r.p).toBeLessThanOrEqual(12);
    expect(Math.abs(r.got.w), r.p).toBeLessThanOrEqual(r.hw);
    expect(r.got.t0, r.p).toBe(0);
    expect(r.got.toast, r.p).toContain('Départ · ' + r.p);
  }

  // critère 2 : franchit à 1 m/s imposé depuis s = −0,5 m, immobilisé 3 s entre 0,5 et 2 m, puis « avancer »
  const c2 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [];
    for (const p of s.chronoPistes()) {
      const g = X.line(p), yaw = X.axisYaw(g); X.reset(); X.place(g, -0.5, 0);
      let prev = X.sw(g).s, early: any = null, t = 0;
      for (; t < 3 && prev < 0.5; t += s.STEP) { X.impose(yaw, 1); const r = X.step(g, prev); prev = r.q.s; if (r.start) early = r.start; }
      let armedAll = true, smin = 1e9, smax = -1e9, arm: any = null;
      for (t = 0; t < 3; t += s.STEP) {
        s.setVel(0, s.P.vel.y, 0); const r = X.step(g, prev); prev = r.q.s; if (r.start) early = r.start;
        const a = s.chronoArmed(); if (!a || a.piste !== p.name) armedAll = false; arm = a; smin = Math.min(smin, r.q.s); smax = Math.max(smax, r.q.s);
      }
      let got: any = null;
      for (t = 0; t < 6 && !got; t += s.STEP) { s.input.up = true; const r = X.step(g, prev); prev = r.q.s; if (r.start) got = { ...r.start, tt: +t.toFixed(3) }; }
      s.clear(); out.push({ p: p.name, hw: g.hw, early: early && early.name, armedAll, arm: arm && arm.piste, smin: +smin.toFixed(2), smax: +smax.toFixed(2), got });
    }
    return out;
  });
  console.log('critère 2', JSON.stringify(c2.map((r: any) => ({ ...r, got: r.got && { ...r.got, toast: undefined } }))));
  expect(c2.length).toBe(10);
  for (const r of c2) {
    expect(r.early, r.p).toBeNull();                                  // aucun chrono pendant l'arrêt
    expect(r.armedAll, r.p).toBe(true);                               // chronoArmed() désigne la piste pendant 3 s
    expect(r.smin, r.p).toBeGreaterThanOrEqual(0.5);
    expect(r.smax, r.p).toBeLessThanOrEqual(2);
    expect(r.got, r.p).not.toBeNull();
    expect(r.got.name, r.p).toBe(r.p);
    expect(r.got.tt, r.p).toBeLessThan(6);
    expect(r.got.s, r.p).toBeGreaterThanOrEqual(0);
    expect(r.got.s, r.p).toBeLessThanOrEqual(12);
    expect(Math.abs(r.got.w), r.p).toBeLessThanOrEqual(r.hw);
    expect(r.got.t0, r.p).toBe(0);
    expect(r.got.toast, r.p).toContain('Départ · ' + r.p);
  }

  // critère 3 : ligne franchie en l'air (vrai saut, touche de saut relâchée à d m de la ligne, élan imposé de 5 m/s)
  const c3 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [];
    const names = ['Java', 'Stade de slalom Jean-Luc Crétier', 'Snowpark'];
    for (const n of names) {
      const p = X.piste(n), g = X.line(p), yaw = X.axisYaw(g), tries: any[] = [];
      let ok: any = null;
      for (const d of [1.2, 0.8, 1.6, 0.5, 2.0, 2.5, 0.3]) {
        X.reset(); X.place(g, -8, 0);
        let prev = X.sw(g).s, cross: any = null, got: any = null, t = 0;
        for (; t < 5 && !got && prev < 3; t += s.STEP) {
          const pre = s.P.state === 'ski' && prev < -d;
          if (pre) X.impose(yaw, 5);
          s.input.jump = pre && prev > -d - 1.5;                       // charge pendant 0,3 s, relâche à d m de la ligne
          const r = X.step(g, prev); prev = r.q.s;
          if (r.cross && !cross) cross = { state: s.P.state, kmh: +(s.P.vel.length() * 3.6).toFixed(1), w: +r.q.w.toFixed(2), started: !!r.start };
          if (r.start) got = r.start;
        }
        s.clear();
        tries.push({ d, cross, got: got && { s: +got.s.toFixed(3), state: got.state, t0: got.t0 } });
        if (cross && cross.state === 'air' && cross.kmh >= 9) { ok = { d, cross, got }; break; }
      }
      out.push({ p: n, hw: g.hw, ok, tries });
    }
    return out;
  });
  console.log('critère 3', JSON.stringify(c3.map((r: any) => ({ ...r, ok: r.ok && { ...r.ok, got: r.ok.got && { ...r.ok.got, toast: undefined } } }))));
  for (const r of c3) {
    expect(r.ok, r.p).not.toBeNull();                                  // en l'air au pas du franchissement, ≥ 9 km/h
    expect(r.ok.cross.started, r.p).toBe(true);                        // le chrono part à ce pas
    expect(r.ok.got.name, r.p).toBe(r.p);
    expect(r.ok.got.state, r.p).toBe('air');
    expect(r.ok.got.s, r.p).toBeGreaterThanOrEqual(0);
    expect(r.ok.got.s, r.p).toBeLessThanOrEqual(0.5);
    expect(r.ok.got.t0, r.p).toBe(0);
    expect(r.ok.got.toast, r.p).toContain('Départ · ' + r.p);
  }

  // critère 4 : franchissement moins de 1 s après une arrivée (chronoFinish) ou moins de 0,5 s après une annulation
  // « Sortie de piste ». Le chrono en cours est lancé sur la même ligne ; le skieur revient à s = −5 m (5 m : pas
  // d'événement « téléportation », qui annulerait le chrono), puis franchit à 8 m/s imposés. L'arrivée est provoquée
  // en plaçant l'indice du chrono sur S[n−4] (chronoFinish au pas suivant) ; l'annulation appelle chronoAbort('Sortie
  // de piste'), le chemin du jeu après 6 s hors piste.
  const c4 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [];
    for (const n of ['Java', 'Stade de slalom Jean-Luc Crétier']) for (const kind of ['arrivée', 'sortie']) {
      const p = X.piste(n), g = X.line(p), yaw = X.axisYaw(g), S = p.samples;
      X.reset(); X.place(g, -5, 0);
      let prev = X.sw(g).s, first: any = null;
      for (let t = 0; t < 3 && !first; t += s.STEP) { X.impose(yaw, 8); const r = X.step(g, prev); prev = r.q.s; if (r.start) first = r.start; }
      if (!first) { out.push({ p: n, kind, why: 'premier chrono absent' }); continue; }
      const [x, z] = X.at(g, -5, 0); s.teleport(x, z, yaw); s.stepSim(s.STEP); prev = X.sw(g).s;
      const running = !!s.chrono;
      let tEnd: number | null = null, endTxt: string | null = null, got: any = null, t = 0;
      for (; t < 3 && !got; t += s.STEP) {
        if (tEnd === null && prev > -3.5) {
          if (kind === 'arrivée') s.chrono.idx = S.length - 4; else s.chronoAbort('Sortie de piste');
          if (kind === 'sortie') { tEnd = t; endTxt = X.toasts().join(' | '); }
        }
        X.impose(yaw, 8);
        const had = !!s.chrono; const r = X.step(g, prev); prev = r.q.s;
        if (kind === 'arrivée' && tEnd === null && had && !s.chrono) { tEnd = t; endTxt = X.toasts().join(' | '); }
        if (r.start) got = { ...r.start, dt: +(t - (tEnd ?? t)).toFixed(3), cross: r.cross };
      }
      s.clear(); out.push({ p: n, kind, running, endTxt, got: got && { ...got, toast: undefined } });
    }
    return out;
  });
  console.log('critère 4', JSON.stringify(c4));
  expect(c4.length).toBe(4);
  for (const r of c4) {
    const k = r.p + ' ' + r.kind;
    expect(r.why, k).toBeUndefined();
    expect(r.running, k).toBe(true);
    expect(r.endTxt, k).toMatch(r.kind === 'arrivée' ? /Médaille|Arrivée/ : /Chrono annulé/);
    expect(r.got, k).not.toBeNull();                                    // aujourd'hui (S02) : aucun chrono (délai)
    expect(r.got.name, k).toBe(r.p);
    expect(r.got.cross, k).toBe(true);                                  // au pas du franchissement
    expect(r.got.dt, k).toBeLessThan(r.kind === 'arrivée' ? 1 : 0.5);
    expect(r.got.s, k).toBeGreaterThanOrEqual(0);
    expect(r.got.s, k).toBeLessThanOrEqual(0.5);
  }
  await expectNoErrors(page);
  await ctx.close();
});

test('ligne armée : désarmement, passages en travers (critères 5 à 7)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);

  // critère 5 : armée à 1 m/s, puis (a) côté, (b) aval, (c) amont, (d) téléportation, (e) bâtiment, (f) remontée
  const c5 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, P = s.P, out: any[] = [];
    const arm = (g: any) => {
      const yaw = X.axisYaw(g); X.reset(); X.place(g, -0.5, 0); let prev = X.sw(g).s, k = 0;
      while (!s.chronoArmed() && k++ < 240) { X.impose(yaw, 1); prev = X.step(g, prev).q.s; }
      return prev;
    };
    // 3 s à 15 km/h imposés en axe : premier chrono lancé (ou null)
    const run15 = (g: any, prev: number) => { const yaw = X.axisYaw(g); let got: any = null, cross = false;
      for (let t = 0; t < 3 && !got; t += s.STEP) { X.impose(yaw, 15 / 3.6); const r = X.step(g, prev); prev = r.q.s; if (r.cross) cross = true; if (r.start) got = { ...r.start, toast: undefined }; } return { got, cross }; };
    const door = s.DOORS[0];
    for (const p of s.chronoPistes()) {
      const g = X.line(p), yaw = X.axisYaw(g), row: any = { p: p.name, hw: g.hw };
      // (a) côté : 2 m/s latéral jusqu'à |w| > hw + 0,5
      for (const sg of [1, -1]) {
        let prev = arm(g), armedBefore = s.chronoArmed(), lag: number | null = null, k = 0, q: any = X.sw(g), outStep: number | null = null;
        const lat = yaw + sg * Math.PI / 2;
        while (Math.abs(q.w) <= g.hw + 0.5 && k++ < 2000) { X.impose(lat, 2); const r = X.step(g, prev); prev = r.q.s; q = r.q; if (outStep === null && Math.abs(q.w) > g.hw) outStep = k; if (outStep !== null && lag === null && !s.chronoArmed()) lag = k - outStep; }
        row['a' + sg] = { armedBefore: !!armedBefore, lag, armedAfter: s.chronoArmed(), ...run15(g, prev) };
      }
      // (b) aval : 2 m/s en axe jusqu'à s > 12,5
      { let prev = arm(g), armedBefore = s.chronoArmed(), lag: number | null = null, k = 0, outStep: number | null = null;
        while (prev <= 12.5 && k++ < 2000) { X.impose(yaw, 2); const r = X.step(g, prev); prev = r.q.s; if (outStep === null && prev > 12) outStep = k; if (outStep !== null && lag === null && !s.chronoArmed()) lag = k - outStep; }
        row.b = { armedBefore: !!armedBefore, lag, armedAfter: s.chronoArmed(), ...run15(g, prev) }; }
      // (c) amont : recule à 2 m/s jusqu'à s = −3, puis refranchit à 15 km/h
      { let prev = arm(g), armedBefore = s.chronoArmed(), lag: number | null = null, k = 0, outStep: number | null = null;
        while (prev > -3 && k++ < 2000) { X.impose(yaw + Math.PI, 2); P.yaw = yaw; const r = X.step(g, prev); prev = r.q.s; if (outStep === null && prev < 0) outStep = k; if (outStep !== null && lag === null && !s.chronoArmed()) lag = k - outStep; }
        const armedAtM3 = s.chronoArmed();
        row.c = { armedBefore: !!armedBefore, lag, armedAtM3, ...run15(g, prev) }; }
      // (d) téléportation dans la bande, à s = +5, w = +5
      { arm(g); const armedBefore = s.chronoArmed(), [x, z] = X.at(g, 5, 5); s.teleport(x, z, yaw); const r = X.step(g, X.sw(g).s);
        row.d = { armedBefore: !!armedBefore, wIn: 5 <= g.hw, armedAfter: s.chronoArmed(), ...run15(g, r.q.s) }; }
      // (f) remontée : état « lift » forcé pendant un pas, sans déplacement (passage de remontée en cours), puis
      //     retour à ski au même endroit (aucune téléportation) : la ligne n'est plus armée, aucun chrono
      { let prev = arm(g); const armedBefore = s.chronoArmed(), x = P.pos.x, z = P.pos.z, L = s.LIFTS[0];
        Object.assign(P, { state: 'lift', lift: L, liftS: L.s0, liftSkip: 1 }); P.vel.set(0, 0, 0);
        const r = X.step(g, prev); const moved = Math.hypot(P.pos.x - x, P.pos.z - z), armedAfter = s.chronoArmed();
        s.teleport(x, z, yaw); document.getElementById('fade')!.classList.remove('on'); prev = X.step(g, r.q.s).q.s;
        row.f = { armedBefore: !!armedBefore, moved: +moved.toFixed(3), armedAfter, armedBack: s.chronoArmed(), ...run15(g, prev) }; }
      out.push(row);
    }
    // (e) bâtiment, sur Java : armée, entrée par une porte, sortie ; puis retour au même endroit de la bande
    { const p = X.piste('Java'), g = X.line(p), yaw = X.axisYaw(g);
      const prev0 = arm(g), armedBefore = s.chronoArmed(), x = P.pos.x, z = P.pos.z;
      s.enterDoor(door); const armedIn = s.chronoArmed(); s.exitInterior(); const armedOut = s.chronoArmed();
      s.teleport(x, z, yaw); const prev = X.step(g, prev0).q.s;
      out.push({ p: 'Java', e: { door: s.doorName(door), armedBefore: !!armedBefore, armedIn, armedOut, armedBack: s.chronoArmed(), ...run15(g, prev) } }); }
    return out;
  });
  console.log('critère 5', JSON.stringify(c5));
  expect(c5.length).toBe(11);
  for (const row of c5.slice(0, 10)) {
    for (const k of ['a1', 'a-1', 'b']) {
      const r = row[k];
      expect(r.armedBefore, row.p + ' ' + k).toBe(true);
      expect(r.lag, row.p + ' ' + k).not.toBeNull();
      expect(r.lag, row.p + ' ' + k).toBeLessThanOrEqual(1);           // au plus tard au pas qui suit
      expect(r.armedAfter, row.p + ' ' + k).toBeNull();
      expect(r.got, row.p + ' ' + k).toBeNull();
    }
    expect(row.c.armedBefore, row.p + ' c').toBe(true);
    expect(row.c.lag, row.p + ' c').toBeLessThanOrEqual(1);
    expect(row.c.armedAtM3, row.p + ' c').toBeNull();
    expect(row.c.cross, row.p + ' c').toBe(true);
    expect(row.c.got, row.p + ' c').not.toBeNull();                     // réarmée et lancée sur la ligne
    expect(row.c.got.name, row.p + ' c').toBe(row.p);
    expect(row.c.got.s, row.p + ' c').toBeGreaterThanOrEqual(0);
    expect(row.c.got.s, row.p + ' c').toBeLessThanOrEqual(0.5);
    expect(row.d.armedBefore, row.p + ' d').toBe(true);
    expect(row.d.wIn, row.p + ' d').toBe(true);
    expect(row.d.armedAfter, row.p + ' d').toBeNull();
    expect(row.d.got, row.p + ' d').toBeNull();
    expect(row.f.armedBefore, row.p + ' f').toBe(true);
    expect(row.f.moved, row.p + ' f').toBeLessThan(0.01);
    expect(row.f.armedAfter, row.p + ' f').toBeNull();
    expect(row.f.armedBack, row.p + ' f').toBeNull();
    expect(row.f.got, row.p + ' f').toBeNull();
  }
  const e = c5[10].e;
  expect(e.armedBefore).toBe(true);
  expect(e.armedIn).toBeNull();                                         // désarmée dès l'ouverture de l'intérieur
  expect(e.armedOut).toBeNull();
  expect(e.armedBack).toBeNull();
  expect(e.got).toBeNull();

  // critère 6 : cap à ± 60° de u, 15 km/h imposés, depuis s = −5 m ; 0,5 s après le franchissement, cap remis en axe
  // pendant 3 s. Deux départs : w = 0 (cas S02) et w = ±5·tan 60° (franchissement au milieu de la ligne).
  const c6 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [];
    for (const w0 of ['S02', 'milieu']) for (const p of s.chronoPistes()) for (const sg of [1, -1]) {
      const g = X.line(p), ax = X.axisYaw(g), yaw = ax + sg * Math.PI / 3, wStart = w0 === 'S02' ? 0 : sg * 5 * Math.tan(Math.PI / 3);
      X.reset(); X.place(g, -5, wStart, yaw);
      let prev = X.sw(g).s, cross: any = null, after = 0, armed: any = null, got: any = null, bandT = 0;
      for (let t = 0; t < 8 && !got && after < 3.5; t += s.STEP) {
        X.impose(cross && after >= 0.5 ? ax : yaw, 15 / 3.6);
        const r = X.step(g, prev); prev = r.q.s;
        if (r.cross && !cross) cross = { w: +r.q.w.toFixed(2), kmh: +(s.P.vel.length() * 3.6).toFixed(1), state: s.P.state };
        if (cross) { after += s.STEP; if (after >= 0.5 && r.q.s >= 0 && r.q.s <= 12 && Math.abs(r.q.w) <= g.hw) bandT += s.STEP; }
        if (s.chronoArmed()) armed = s.chronoArmed();
        if (r.start) got = r.start.name;
      }
      s.clear(); out.push({ w0, p: p.name, sg, hw: g.hw, cross, armed, got, bandT: +bandT.toFixed(2) });
    }
    return out;
  });
  console.log('critère 6', JSON.stringify(c6));
  expect(c6.length).toBe(40);
  for (const r of c6) {
    const k = r.w0 + ' ' + r.p + ' ' + r.sg;
    expect(r.armed, k).toBeNull();
    expect(r.got, k).toBeNull();
    expect(r.cross, k).not.toBeNull();
    expect(Math.abs(r.cross.w), k).toBeLessThanOrEqual(r.hw);                // entre les poteaux
    expect(r.cross.kmh, k).toBeGreaterThan(9);
    // en axe dans la bande : 15 km/h pendant 3 s font 12,5 m, la bande en fait 12 ; le cas « milieu » y reste > 2,5 s
    if (r.w0 === 'milieu') expect(r.bandT, k).toBeGreaterThan(2.5);
  }

  // critère 7 : armée à 1 m/s en axe, arrêt à s = 1 m, puis départ à 70° de u à 15 km/h jusqu'à sortir sur le côté
  const c7 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [];
    for (const p of s.chronoPistes()) for (const sg of [1, -1]) {
      const g = X.line(p), ax = X.axisYaw(g), yaw = ax + sg * 70 * Math.PI / 180;
      X.reset(); X.place(g, -0.5, 0);
      let prev = X.sw(g).s, k = 0;
      while (prev < 1 && k++ < 600) { X.impose(ax, 1); prev = X.step(g, prev).q.s; }
      s.setVel(0, s.P.vel.y, 0); prev = X.step(g, prev).q.s;
      const armedStop = s.chronoArmed(), sStop = prev;
      let got: any = null, q = X.sw(g); k = 0;
      while (Math.abs(q.w) <= g.hw + 0.5 && k++ < 2000 && !got) { X.impose(yaw, 15 / 3.6); const r = X.step(g, prev); prev = r.q.s; q = r.q; if (r.start) got = r.start.name; }
      s.clear(); out.push({ p: p.name, sg, armed: armedStop && armedStop.piste, sStop: +sStop.toFixed(2), wEnd: +q.w.toFixed(1), got });
    }
    return out;
  });
  console.log('critère 7', JSON.stringify(c7));
  expect(c7.length).toBe(20);
  for (const r of c7) {
    const k = r.p + ' ' + r.sg;
    expect(r.armed, k).toBe(r.p);
    expect(r.sStop, k).toBeGreaterThanOrEqual(0.9);
    expect(r.sStop, k).toBeLessThanOrEqual(1.2);
    expect(r.got, k).toBeNull();
  }
  await expectNoErrors(page);
  await ctx.close();
});

test('ligne armée : fantôme d\'un départ arrêté, sauvegarde, mesures (critères 10 à 13)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);

  // critère 12 : pente, distance de lancement depuis s = −0,3 m (sans commande, avec « avancer »), arrivées proches
  const m12 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s03, out: any[] = [], arr: any[] = [];
    for (const p of s.chronoPistes()) {
      const g = X.line(p), h = (d: number) => { const [x, z] = X.at(g, d, 0); return s.H(x, z); };
      const slope = (h(-2) - h(2)) / 4 * 100;
      const row: any = { p: p.name, pente: +slope.toFixed(1) };
      for (const mode of ['sans commande', 'avancer']) {
        X.reset(); X.place(g, -0.3, 0);
        let prev = X.sw(g).s, got: any = null, v9: number | null = null, t = 0, armedMax = 0;
        for (; t < 20 && !got; t += s.STEP) {
          if (mode === 'avancer') s.input.up = true;
          const r = X.step(g, prev); prev = r.q.s;
          if (v9 === null && s.P.vel.length() >= 2.5) v9 = r.q.s;
          if (s.chronoArmed()) armedMax = Math.max(armedMax, r.q.s);
          if (r.start) got = r.start;
        }
        s.clear();
        row[mode] = got ? { lancement: +(got.s + 0.3).toFixed(2), sLancement: +got.s.toFixed(2), t: +t.toFixed(2) } : { lancement: null, sA9kmh: v9 === null ? null : +v9.toFixed(2), sArmeMax: +armedMax.toFixed(1) };
      }
      out.push(row);
    }
    // distance, dans le plan, entre l'arrivée S[n−4] et la ligne DÉPART (segment entre ± hw) la plus proche d'une autre piste
    const P = s.chronoPistes();
    for (const p of P) {
      const S = p.samples, a = S[S.length - 4]; let best: any = null;
      for (const q of P) { if (q === p) continue; const g = X.line(q), dx = a.x - g.x, dz = a.z - g.z, sv = dx * g.ux + dz * g.uz, wv = dz * g.ux - dx * g.uz;
        const d = Math.hypot(sv, Math.max(0, Math.abs(wv) - g.hw)); if (!best || d < best.d) best = { d: +d.toFixed(1), ligne: q.name, s: +sv.toFixed(1), w: +wv.toFixed(1) }; }
      arr.push({ arrivee: p.name, ...best });
    }
    return { lignes: out, arrivees: arr };
  });
  console.log('critère 12, lignes', JSON.stringify(m12.lignes));
  console.log('critère 12, arrivées', JSON.stringify(m12.arrivees));
  expect(m12.lignes.length).toBe(10);
  for (const r of m12.lignes) expect(r.avancer.lancement, r.p).not.toBeNull();
  const near = m12.arrivees.filter((r: any) => r.d < 30);
  console.log('critère 12, arrivées à moins de 30 m d\'une ligne DÉPART', JSON.stringify(near));

  // critères 10 et 13 : descente de Java depuis un départ arrêté (s = −0,3 m, « avancer » jusqu'au lancement, puis
  // le pilote), puis descente depuis S[1] (pilote, départ lancé)
  const run = (mode: string) => page.evaluate((mode) => {
    const s = (window as any).__ski, X = (window as any).__s03, A = (window as any).__auto, J = X.piste('Java'), S = J.samples, g = X.line(J);
    X.reset();
    if (mode === 'arrêté') X.place(g, -0.3, 0); else { s.teleport(S[1].x, S[1].z, Math.atan2(S[6].x - S[1].x, S[6].z - S[1].z)); s.stepSim(s.STEP); }
    let idx = mode === 'arrêté' ? 9 : 1, prev = X.sw(g).s, start: any = null, last = 0, t = 0, ghost: any = null, crossKmh: number | null = null;
    for (; t < 200; t += s.STEP) {
      if (mode === 'arrêté' && !start) { s.clear(); s.input.up = true; }
      else {
        let bi = idx, bd = 1e9; for (let i = Math.max(0, idx - 2); i < Math.min(S.length, idx + 30); i++) { const d = Math.hypot(S[i].x - s.P.pos.x, S[i].z - s.P.pos.z); if (d < bd) { bd = d; bi = i; } }
        if (bd < J.w / 2 + 30) idx = Math.max(idx, bi);
        const look = S[Math.min(S.length - 1, idx + 3)];
        if (s.P.state === 'ski' || s.P.state === 'air') A.steerTo(look.x, look.z, 65, 1); else s.clear();
      }
      const r = X.step(g, prev); prev = r.q.s;
      if (r.cross && crossKmh === null) crossKmh = +(s.P.vel.length() * 3.6).toFixed(1);
      if (r.start) { start = { s: +r.start.s.toFixed(2), kmh: r.start.kmh, t: +t.toFixed(2) }; ghost = s.chrono.ghost; }
      if (s.chrono) last = s.chrono.t;
      else if (start) break;
    }
    s.clear();
    const G = s.GHOSTS.Java, first = G ? G.it.findIndex((v: any) => v !== null && v !== undefined) : null;
    return { mode, end: X.toasts().slice(-2), crossKmh, start, tFinal: +(last).toFixed(2), run: s.RIDER.runs.Java, ghostT: G && G.t, ghostStart: first, replayed: ghost ? ghost.t : null, ghostForJava: s.ghostFor(J) === G, stored: JSON.parse((window as any).__vds.STORE.getItem('valdessapins.ghosts')).Java };
  }, mode);
  const a = await run('arrêté');
  console.log('critère 10/13, Java départ arrêté', JSON.stringify({ ...a, stored: Object.keys(a.stored || {}) }));
  expect(a.crossKmh).toBeLessThan(9);
  expect(a.start).not.toBeNull();
  expect(a.start.s).toBeLessThanOrEqual(12);
  expect(a.replayed).toBeNull();                                 // pas de fantôme au départ (sauvegarde vierge)
  expect(a.ghostStart).toBe(9);                                  // critère 10
  expect(a.ghostForJava).toBe(true);
  expect(Object.keys(a.stored).sort()).toEqual(['f', 'it', 'n', 't']);   // critère 11 : format inchangé
  expect(a.stored.it[9]).toBe(0);
  expect(Object.keys(a.run).sort()).toEqual(['best', 'medal']);
  const b = await run('lancé');
  console.log('critère 10/13, Java départ lancé (S[1])', JSON.stringify({ ...b, stored: Object.keys(b.stored || {}) }));
  expect(b.start).not.toBeNull();
  expect(b.start.s).toBeLessThanOrEqual(0.5);
  expect(b.replayed).toBe(a.ghostT);                             // critère 10 : le fantôme du départ arrêté est rejoué
  console.log('critère 13, écart arrêté − lancé (s)', (a.tFinal - b.tFinal).toFixed(2), JSON.stringify({ arrete: a.tFinal, lance: b.tFinal }));
  const rider = await page.evaluate(() => Object.keys(JSON.parse((window as any).__vds.STORE.getItem('valdessapins.rider'))).sort());
  console.log('critère 11, clés de valdessapins.rider', JSON.stringify(rider));
  expect(rider).toEqual(['active', 'legacyLifts', 'missions', 'runs', 'stats', 'tiers', 'xp']);
  await expectNoErrors(page);
  await ctx.close();
});
