/* S04 : le chrono ne part que si le skieur prend la piste.
   - Critères 1 à 3 : départs parasites depuis le départ du jeu (cas Q5 vers la Grande Pente, balayage de 11 pistes,
     Mont Saint-Sauveur puis la ligne de l'École).
   - Critères 4 à 6 : Java pris depuis le départ, sur la ligne (S[7]) ou en coupant (S[10] à S[13]) ; équité du départ
     lancé en biais (chrono.t = temps écoulé depuis la banderole).
   - Critère 8 : fantôme d'un départ lancé en biais (images comblées depuis la banderole, rejoué ensuite).
   - Critère 9 : les 10 pistes depuis S[1] (angles consignés, seuils de 30° et de 20°).
   - Critère 12 : seuils dans le code (Java 20°, défaut 30°).
   Les critères 7, 10 et 11 sont ceux de S02 et S03 (camera-depart.spec.ts, ligne-armee.spec.ts), inchangés.
   Notations : g = startLine(p) ; s = distance signée le long de u (négative en amont), w = écart latéral ; angle = angle
   de la vitesse horizontale avec u ; « viser S[i] » = __auto.steerTo jusqu'à 8 m du point, puis le suiveur de piste. */
import { test, expect, type Browser } from '@playwright/test';
import { openGame, start, pump, expectNoErrors, AUTOPILOT } from './helpers';

const TOOLS = `
(() => {
  const s = window.__ski, P = s.P, A = window.__auto;
  const piste = n => s.PISTES.find(p => p.name === n);
  const sw = (g) => { const dx = P.pos.x - g.x, dz = P.pos.z - g.z; return { s: dx * g.ux + dz * g.uz, w: dz * g.ux - dx * g.uz }; };
  const at = (g, sv, wv) => [g.x + g.ux * sv - g.uz * wv, g.z + g.uz * sv + g.ux * wv];
  const axisYaw = g => Math.atan2(g.ux, g.uz);
  const ang = (g) => { const vh = Math.hypot(P.vel.x, P.vel.z); return vh < 1e-6 ? null : Math.acos(Math.max(-1, Math.min(1, (P.vel.x * g.ux + P.vel.z * g.uz) / vh))) * 180 / Math.PI; };
  const toasts = () => [...document.querySelectorAll('#toasts .toast b')].map(b => b.textContent);
  const flying = () => (P.state === 'ski' || P.state === 'air') && P.vel.length() >= 2.5;
  const spawn = () => { const L = s.SPAWN_LIFT(); return { x: L.out[0], z: L.out[1], yaw: L.outYaw }; };
  // départ du jeu : chrono annulé, skieur posé sur L.out / outYaw, commandes relâchées, toasts effacés
  const home = () => {
    s.chrono && s.chronoAbort('test'); s.clear();
    const o = spawn(); s.teleport(o.x, o.z, o.yaw); s.stepSim(s.STEP); s.stepSim(s.STEP); s.clear();
    document.getElementById('toasts').innerHTML = '';
  };
  // suit les échantillons d'une piste depuis l'indice idx (copie du suiveur de camera-depart.spec.ts)
  const follower = (p, idx) => { const S = p.samples; return () => {
    let bi = idx, bd = 1e9; for (let i = Math.max(0, idx - 2); i < Math.min(S.length, idx + 30); i++) { const d = Math.hypot(S[i].x - P.pos.x, S[i].z - P.pos.z); if (d < bd) { bd = d; bi = i; } }
    if (bd < p.w / 2 + 30) idx = Math.max(idx, bi);
    const look = S[Math.min(S.length - 1, idx + 3)]; A.steerTo(look.x, look.z, p.lvl === 'verte' ? 43 : 65, 1); return idx; }; };
  /* Observateur des lignes DÉPART, pas à pas. Pour chaque franchissement (s passe de < 0 à ≥ 0 entre les poteaux, sans
     téléportation, à 45° au plus de u, c'est-à-dire un armement) : angle, vitesse, chronoArmed() au pas, angle minimal
     dans la bande quand le chrono pourrait partir (ski ou air, ≥ 9 km/h), sortie de bande et chronoArmed() au pas de
     sortie. Pour chaque chrono lancé : piste, s, w, angle, chrono.t, it[k0], toasts, pas écoulés depuis le
     franchissement de sa ligne et passage sous 9 km/h entre les deux. */
  const watch = () => {
    const L = s.chronoPistes().map(p => ({ p, g: s.startLine(p) }));
    const prev = L.map(({ g }) => sw(g).s), open = new Map(), cross = [], starts = [];
    let last = { x: P.pos.x, z: P.pos.z }, n = 0, cur = null;
    const after = () => {
      n++;
      const jump = Math.hypot(P.pos.x - last.x, P.pos.z - last.z) > 3; last = { x: P.pos.x, z: P.pos.z };
      L.forEach(({ p, g }, i) => {
        const q = sw(g), s0 = prev[i]; prev[i] = q.s;
        const o = open.get(p.name);
        if (o) {
          const why = jump ? 'téléportation' : q.s < 0 ? 'amont' : q.s > 12 ? 'aval' : Math.abs(q.w) > g.hw ? 'côté' : null;
          if (why) { o.end = why; const a = s.chronoArmed(); o.armedAtEnd = a ? a.piste : null; open.delete(p.name); }
          else { const a = ang(g); if (flying() && a !== null) o.minAng = Math.min(o.minAng, a); if (!flying()) o.slow = true; }
        }
        const a = ang(g);
        if (!jump && s0 < 0 && q.s >= 0 && Math.abs(q.w) <= g.hw && a !== null && a <= 45) {
          const ar = s.chronoArmed();
          const c = { p: p.name, n, ang: +a.toFixed(1), kmh: +(P.vel.length() * 3.6).toFixed(1), w: +q.w.toFixed(2), state: P.state, armed: ar ? ar.piste : null, minAng: flying() ? a : 999, slow: !flying(), end: null, armedAtEnd: undefined, x: P.pos.x, y: P.pos.y, z: P.pos.z };
          cross.push(c); open.set(p.name, c);
        }
      });
      if (s.chrono && s.chrono !== cur) {
        cur = s.chrono; const p = cur.p, g = s.startLine(p), q = sw(g), c = [...cross].reverse().find(c => c.p === p.name);
        starts.push({ p: p.name, n, s: +q.s.toFixed(3), w: +q.w.toFixed(2), ang: +(ang(g) ?? -1).toFixed(1), kmh: +(P.vel.length() * 3.6).toFixed(1), t0: cur.t, itk0: cur.it[g.k0], idx: cur.idx, toast: toasts(), crossN: c ? c.n : null, crossAng: c ? c.ang : null, slow: c ? c.slow : null, pos: [P.pos.x, P.pos.y, P.pos.z] });
      }
      if (!s.chrono) cur = null;
    };
    const res = () => ({ cross: cross.map(c => ({ ...c, minAng: c.minAng === 999 ? null : +c.minAng.toFixed(1) })), starts });
    return { after, res };
  };
  /* viser S[i] de la piste name au plafond cap (km/h), puis suivre la piste follow s, tmax s au plus ; chutes relevées */
  const trip = (name, i, cap, follow, tmax) => {
    const p = piste(name), T = p.samples[i]; home();
    const W = watch(); let phase = 0, f = null, reach = null, t = 0, crashes = 0;
    for (; t < tmax; t += s.STEP) {
      if (P.state === 'crash') { crashes++; s.clear(); }
      else if (P.state === 'ski' || P.state === 'air') {
        if (!phase) { A.steerTo(T.x, T.z, cap, 1); if (Math.hypot(T.x - P.pos.x, T.z - P.pos.z) < 8) { phase = 1; reach = t; f = follower(p, i); } }
        else if (t - reach < follow) f(); else break;
      }
      s.stepSim(s.STEP); W.after();
    }
    s.clear();
    return { name, i, cap, reach: reach === null ? null : +reach.toFixed(1), crashes, ...W.res() };
  };
  window.__s04 = { piste, sw, at, axisYaw, ang, toasts, spawn, home, follower, watch, trip };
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

test('intention : aucun chrono d\'une piste qu\'on ne vise pas (critères 1 à 3)', async ({ browser }) => {
  test.setTimeout(60 * 60_000);
  const { ctx, page } = await open(browser);

  // critère 1 : cas Q5, viser S[30] de la Grande Pente à 20 et 45 km/h
  const c1 = await page.evaluate(() => {
    const X = (window as any).__s04;
    return [20, 45].map(cap => X.trip('Grande Pente', 30, cap, 8, 50));
  });
  console.log('critère 1', JSON.stringify(c1.map((r: any) => ({ ...r, cross: r.cross.map(({ x, y, z, ...c }: any) => c) }))));
  for (const r of c1) {
    const j = r.cross.filter((c: any) => c.p === 'Java');
    expect(j.length, 'cap ' + r.cap).toBeGreaterThanOrEqual(1);
    expect(j[0].ang, 'cap ' + r.cap).toBeGreaterThanOrEqual(40);
    expect(j[0].ang, 'cap ' + r.cap).toBeLessThanOrEqual(45);
    expect(j[0].armed, 'cap ' + r.cap).toBe('Java');               // armée au pas du franchissement
    expect(r.starts, 'cap ' + r.cap).toEqual([]);                     // aucun chrono (aujourd'hui : Java à s ≈ 0)
    for (const c of j) { expect(c.end, 'cap ' + r.cap).not.toBeNull(); expect(c.armedAtEnd, 'cap ' + r.cap).toBeNull(); }
  }

  // critère 2 : balayage, 11 pistes, un échantillon sur cinq à moins de 450 m du départ, 4 plafonds
  const names = ['Java', 'Stade de slalom Jean-Luc Crétier', 'Mont Saint-Sauveur', 'Mont Saint-Sauveur II', 'Grande Pente', 'Gavotte', 'Pavane', 'Pavane II', 'Morbleu', 'Liaison Aime 2000', 'Les Coqs'];
  const t2 = Date.now();
  const runs: any[] = [];
  for (const name of names) {
    const part = await page.evaluate((name) => {
      const s = (window as any).__ski, X = (window as any).__s04, p = X.piste(name), o = X.spawn(), out: any[] = [];
      if (!p) return null;
      for (let i = 0; i < p.samples.length; i += 5) {
        const T = p.samples[i]; if (Math.hypot(T.x - o.x, T.z - o.z) > 450) continue;
        for (const cap of [12, 20, 30, 45]) {
          const r = X.trip(name, i, cap, 8, 50);
          // on ne garde que l'utile : franchissements et lancements
          out.push({ name, i, cap, cross: r.cross.map(({ x, y, z, ...c }: any) => c), starts: r.starts.map(({ toast, pos, ...q }: any) => q) });
        }
      }
      return out;
    }, name);
    expect(part, name).not.toBeNull();
    runs.push(...part!);
  }
  const wrong = runs.flatMap((r) => r.starts.filter((q: any) => q.p !== r.name).map((q: any) => ({ vise: r.name + ' S[' + r.i + '] ' + r.cap, ...q })));
  const unwanted = runs.flatMap((r) => r.cross.filter((c: any) => c.p !== r.name).map((c: any) => ({ vise: r.name + ' S[' + r.i + '] ' + r.cap, ligne: c.p, ang: c.ang, kmh: c.kmh, minAng: c.minAng, end: c.end })));
  const byLine: Record<string, { n: number; min: number | null }> = {};
  for (const u of unwanted) { const b = (byLine[u.ligne] ||= { n: 0, min: null }); b.n++; if (u.minAng !== null) b.min = b.min === null ? u.minAng : Math.min(b.min, u.minAng); }
  console.log('critère 2, trajets', runs.length, 'en', ((Date.now() - t2) / 1000).toFixed(0), 's');
  console.log('critère 2, chronos d\'une autre piste que la piste visée', JSON.stringify(wrong));
  console.log('critère 2, franchissements non voulus (ligne : nombre, angle minimal dans la bande à ≥ 9 km/h)', JSON.stringify(byLine));
  console.log('critère 2, franchissements non voulus, détail', JSON.stringify(unwanted));
  expect(runs.length).toBeGreaterThan(500);
  expect(wrong).toEqual([]);                                              // aujourd'hui : 30 (Java 28, Stade 2)
  expect(byLine.Java && byLine.Java.n).toBeGreaterThan(0);               // le cas parasite est bien joué
  expect(byLine.Java.min).toBeGreaterThanOrEqual(22);                    // marge ≥ 2° sur le seuil de Java

  // critère 3 : Mont Saint-Sauveur S[50] à S[75], 30 et 45 km/h, puis la piste 25 s : aucun chrono de l'École
  const c3 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s04, out: any[] = [];
    const ecole = s.chronoPistes().find((p: any) => /École/.test(p.name));
    for (const i of [50, 55, 60, 65, 70, 75]) for (const cap of [30, 45]) {
      const r = X.trip('Mont Saint-Sauveur', i, cap, 25, 60);
      out.push({ i, cap, ecole: ecole && ecole.name, cross: r.cross.filter((c: any) => c.p === (ecole && ecole.name)).map((c: any) => ({ ang: c.ang, kmh: c.kmh, minAng: c.minAng, end: c.end })), starts: r.starts.map((q: any) => q.p) });
    }
    return out;
  });
  console.log('critère 3', JSON.stringify(c3));
  expect(c3.length).toBe(12);
  expect(c3[0].ecole).toBeTruthy();
  expect(c3.filter((r: any) => r.cross.length).length).toBeGreaterThan(0);   // la ligne de l'École est bien franchie
  for (const r of c3) expect(r.starts.filter((n: string) => n === r.ecole), 'S[' + r.i + '] ' + r.cap).toEqual([]);
  await expectNoErrors(page);
  await ctx.close();
});

test('intention : Java pris depuis le départ, sur la ligne ou en coupant ; équité ; 10 pistes depuis S[1] ; seuils (critères 4, 5, 6, 9, 12)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);

  // critère 4 : viser S[7] de Java (65 km/h, comme camera-depart.spec.ts), puis suivre : lancé sur la ligne, angle ≤ 15°
  const c4 = await page.evaluate(() => (window as any).__s04.trip('Java', 7, 65, 8, 20));
  const j4 = c4.starts[0], x4 = c4.cross.find((c: any) => c.p === 'Java');
  console.log('critère 4', JSON.stringify({ cross: x4 && { ang: x4.ang, kmh: x4.kmh, w: x4.w }, start: j4 && { ...j4, toast: undefined } }));
  expect(j4).toBeTruthy();
  expect(j4.p).toBe('Java');
  expect(j4.idx).toBe(9);
  expect(j4.s).toBeGreaterThanOrEqual(0);
  expect(j4.s).toBeLessThan(0.5);
  expect(Math.abs(j4.w)).toBeLessThanOrEqual(10);
  expect(j4.n).toBe(x4.n);                                                // au pas du franchissement
  expect(x4.ang).toBeLessThanOrEqual(15);

  // critères 5 et 6 : viser S[10] à S[13] de Java à 20 et 45 km/h, puis suivre Java
  const c5 = await page.evaluate(() => {
    const X = (window as any).__s04, out: any[] = [];
    for (const i of [10, 11, 12, 13]) for (const cap of [20, 45]) {
      const r = X.trip('Java', i, cap, 8, 50), j = r.cross.find((c: any) => c.p === 'Java');
      out.push({ i, cap, cross: j ? { n: j.n, ang: j.ang, kmh: j.kmh, w: j.w } : null, starts: r.starts.map(({ pos, ...q }: any) => q) });
    }
    return out;
  });
  const STEP = await page.evaluate(() => (window as any).__ski.STEP);
  console.log('critère 5', JSON.stringify(c5.map((r: any) => ({ i: r.i, cap: r.cap, cross: r.cross, start: r.starts[0] && { s: r.starts[0].s, w: r.starts[0].w, ang: r.starts[0].ang, kmh: r.starts[0].kmh, t0: +r.starts[0].t0.toFixed(4), pas: r.starts[0].n - r.starts[0].crossN, slow: r.starts[0].slow } }))));
  expect(c5.length).toBe(8);
  let late = 0;
  for (const r of c5) {
    const k = 'S[' + r.i + '] ' + r.cap, q = r.starts[0];
    expect(r.starts.map((x: any) => x.p), k).toEqual(['Java']);
    expect(q.s, k).toBeGreaterThanOrEqual(0);
    expect(q.s, k).toBeLessThanOrEqual(12);
    expect(Math.abs(q.w), k).toBeLessThanOrEqual(10);
    expect(q.ang, k).toBeLessThanOrEqual(20);
    expect(q.itk0, k).toBe(0);                                             // critère 6 : it[9] = 0 dans tous les cas
    expect(q.toast, k).toContain('Départ · Java');                         // critère 6 : toast au pas du lancement
    expect(q.crossN, k).not.toBeNull();
    // critère 6 : départ lancé après le pas du franchissement, sans passer sous 9 km/h
    if (q.n > q.crossN && !q.slow) { late++; expect(Math.abs(q.t0 - (q.n - q.crossN) * STEP), k).toBeLessThanOrEqual(1 / 120 + 1e-9); }
    else if (q.n === q.crossN) expect(q.t0, k).toBe(0);
    else expect(q.t0, k).toBe(0);                                          // passé sous 9 km/h : départ arrêté
  }
  expect(late).toBeGreaterThan(0);                                         // le cas en biais est bien joué

  // critère 9 : depuis S[1], « avancer » et pilote, 10 pistes (scénario de camera-depart.spec.ts, critère 11 de S02)
  const c9 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s04, out: any[] = [];
    for (const mode of ['avance', 'pilote']) for (const p of s.chronoPistes()) {
      const S = p.samples, follow = mode === 'pilote' || p.name === 'Java';
      s.chrono && s.chronoAbort('test'); s.clear();
      for (let k = 0; k < 800; k++) s.stepSim(s.STEP);
      document.getElementById('toasts')!.innerHTML = '';
      s.teleport(S[1].x, S[1].z, Math.atan2(S[6].x - S[1].x, S[6].z - S[1].z)); s.clear();
      const f = X.follower(p, 1), W = X.watch();
      for (let t = 0; t < 40 && !s.chrono; t += s.STEP) { f(); if (!follow) { s.clear(); s.input.up = true; } s.stepSim(s.STEP); W.after(); }
      s.clear();
      const r = W.res(), q = r.starts[0], c = r.cross.find((c: any) => c.p === p.name);
      out.push({ mode, p: p.name, ang: c ? c.ang : null, crossN: c ? c.n : null, start: q ? { p: q.p, n: q.n, s: q.s, t0: q.t0, toast: q.toast.includes('Départ · ' + p.name) } : null });
    }
    s.chrono && s.chronoAbort('test');
    return out;
  });
  const max9 = Math.max(...c9.map((r: any) => r.ang)), maxJava = Math.max(...c9.filter((r: any) => r.p === 'Java').map((r: any) => r.ang));
  console.log('critère 9', JSON.stringify(c9), 'angle maximal', max9, 'Java', maxJava);
  expect(c9.length).toBe(20);
  for (const r of c9) {
    const k = r.mode + ' ' + r.p;
    expect(r.start, k).not.toBeNull();
    expect(r.start.p, k).toBe(r.p);
    expect(r.start.n, k).toBe(r.crossN);                                   // lancé au pas du franchissement
    expect(r.start.s, k).toBeLessThanOrEqual(0.5);
    expect(r.start.t0, k).toBe(0);
    expect(r.start.toast, k).toBe(true);
  }
  expect(max9).toBeLessThanOrEqual(30);
  expect(maxJava).toBeLessThanOrEqual(20);

  // critère 12 : seuils ; armée à 1 m/s en axe, puis 25° de u à 15 km/h imposés pendant 2 s
  const c12 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s04, P = s.P, out: any[] = [];
    const caps = s.chronoPistes().map((p: any) => [p.name, Math.round(Math.acos(s.startLine(p).cl) * 180 / Math.PI * 1000) / 1000]);
    for (const n of ['Java', 'Stade de slalom Jean-Luc Crétier']) for (const sg of [1, -1]) {
      const p = X.piste(n), g = s.startLine(p), ax = X.axisYaw(g), yaw = ax + sg * 25 * Math.PI / 180;
      X.home(); const [x, z] = X.at(g, -0.5, 0); s.teleport(x, z, ax); s.stepSim(s.STEP);
      let k = 0;
      while (!s.chronoArmed() && k++ < 240) { if (P.state === 'ski') { P.yaw = ax; s.setVel(Math.sin(ax), P.vel.y, Math.cos(ax)); } s.stepSim(s.STEP); }
      const armed = s.chronoArmed();
      let got: any = null, steps = 0, inBand = true;
      for (let t = 0; t < 2 && !got; t += s.STEP) {
        if (P.state === 'ski') { P.yaw = yaw; s.setVel(Math.sin(yaw) * 15 / 3.6, P.vel.y, Math.cos(yaw) * 15 / 3.6); }
        s.stepSim(s.STEP); steps++;
        const q = X.sw(g); if (q.s < 0 || q.s > 12 || Math.abs(q.w) > g.hw) inBand = false;
        if (s.chrono) got = { p: s.chrono.p.name, t0: s.chrono.t, ang: +X.ang(g).toFixed(1) };
      }
      s.chrono && s.chronoAbort('test'); s.clear();
      out.push({ p: n, sg, armed: armed && armed.piste, got, steps, inBand });
    }
    return { caps, out };
  });
  console.log('critère 12', JSON.stringify(c12));
  for (const [n, c] of c12.caps) expect(c, n).toBeCloseTo(n === 'Java' ? 20 : 30, 6);
  for (const r of c12.out) {
    const k = r.p + ' ' + r.sg;
    expect(r.armed, k).toBe(r.p);
    if (r.p === 'Java') { expect(r.got, k).toBeNull(); expect(r.inBand, k).toBe(true); }
    else { expect(r.got, k).not.toBeNull(); expect(r.got.p, k).toBe(r.p); expect(r.steps, k).toBe(1); expect(r.got.t0, k).toBe(0); }
  }
  await expectNoErrors(page);
  await ctx.close();
});

test('intention : fantôme d\'un départ lancé en biais sur Java (critère 8)', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s04, P = s.P, A = (window as any).__auto, J = X.piste('Java'), S = J.samples, g = s.startLine(J);
    delete s.GHOSTS.Java;
    // descente : viser S[12] à 45 km/h, puis le pilote (suiveur) jusqu'à l'arrivée
    X.home(); const W = X.watch(); let phase = 0, f: any = null, t = 0, last = 0, launched = false, ghostAtStart: any = 'x';
    const band: any[] = [];
    for (; t < 240; t += s.STEP) {
      if (P.state === 'crash') s.clear();
      else if (P.state === 'ski' || P.state === 'air') { if (!phase) { A.steerTo(S[12].x, S[12].z, 45, 1); if (Math.hypot(S[12].x - P.pos.x, S[12].z - P.pos.z) < 8) { phase = 1; f = X.follower(J, 12); } } else f(); }
      s.stepSim(s.STEP); W.after();
      if (s.chrono) { if (!launched) ghostAtStart = s.chrono.ghost; launched = true; last = s.chrono.t; }
      else if (launched) break;
    }
    s.clear();
    const res = W.res(), q = res.starts[0], G = s.GHOSTS.Java;
    const frames = G ? G.f.length / 4 : 0, k = q ? Math.round(q.t0 / 0.1) : -1;
    const fr = (i: number) => G.f.slice(i * 4, i * 4 + 4);
    const dist = (i: number) => { const a = fr(i); return Math.hypot(a[0] - q.pos[0], a[1] - q.pos[1], a[2] - q.pos[2]); };
    // images comblées : nombres finis, dans la bande de la ligne (rejouables)
    const filled = [] as any[];
    for (let i = 0; i < k; i++) { const a = fr(i), dx = a[0] - g.x, dz = a[2] - g.z; filled.push({ i, s: +(dx * g.ux + dz * g.uz).toFixed(2), w: +(dz * g.ux - dx * g.uz).toFixed(2), ok: a.every((v: any) => Number.isFinite(v)) }); }
    const end = X.toasts();
    // descente suivante : le fantôme est rejoué (depuis le départ, viser S[7], puis suivre)
    const replay = (() => { X.home(); let ph = 0, ff: any = null;
      for (let t2 = 0; t2 < 20 && !s.chrono; t2 += s.STEP) { if (!ph) { A.steerTo(S[7].x, S[7].z, 65, 1); if (Math.hypot(S[7].x - P.pos.x, S[7].z - P.pos.z) < 8) { ph = 1; ff = X.follower(J, 7); } } else ff(); s.stepSim(s.STEP); }
      const gh = s.chrono ? s.chrono.ghost : null; s.chrono && s.chronoAbort('test'); s.clear(); return gh === G; })();
    return { start: q && { s: q.s, w: q.w, ang: q.ang, kmh: q.kmh, t0: q.t0, pas: q.n - q.crossN, slow: q.slow, crossAng: q.crossAng }, ghostAtStart: ghostAtStart === null, end, tFinal: last, ghostT: G && G.t, ghostStart: G ? G.it.findIndex((v: any) => v !== null && v !== undefined) : null, frames, k, dK: q && G ? +dist(k).toFixed(2) : null, dKm1: q && G && k > 0 ? +dist(k - 1).toFixed(2) : null, filled, ghostFor: s.ghostFor(J) === G, replay, hw: g.hw };
  });
  console.log('critère 8', JSON.stringify(r));
  expect(r.start).toBeTruthy();
  expect(r.start.pas).toBeGreaterThan(0);                                  // départ lancé en biais
  expect(r.start.slow).toBe(false);
  expect(r.start.t0).toBeGreaterThan(0);
  expect(r.ghostAtStart).toBe(true);                                        // sauvegarde vierge
  expect(r.end.join(' ')).toMatch(/Médaille|Arrivée/);
  expect(r.ghostStart).toBe(9);
  expect(Math.abs(r.frames - Math.round(r.tFinal / 0.1))).toBeLessThanOrEqual(2);
  expect(r.dK).toBeLessThan(1.5);
  expect(r.filled.length).toBe(r.k);
  for (const f of r.filled) { expect(f.ok, 'image ' + f.i).toBe(true); expect(f.s, 'image ' + f.i).toBeGreaterThanOrEqual(-0.5); expect(f.s, 'image ' + f.i).toBeLessThanOrEqual(12.5); expect(Math.abs(f.w), 'image ' + f.i).toBeLessThanOrEqual(r.hw + 0.5); }
  expect(r.ghostFor).toBe(true);
  expect(r.replay).toBe(true);
  await expectNoErrors(page);
  await ctx.close();
});
