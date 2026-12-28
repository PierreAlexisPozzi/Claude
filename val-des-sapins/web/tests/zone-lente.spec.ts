/* S01 : une zone lente limitée aux fronts de neige, annoncée avant d'y entrer.
   - Règle : à moins de 35 m (bord effectif 39 m, précision ± 5 m admise) d'un bâtiment de front de neige (commerce,
     terrasse ou gare, à moins de 350 m du nom d'un village). Les logements et les commerces isolés ne comptent plus.
   - Délai de grâce de 3 s à l'entrée, rechargé après 5 s hors de la zone.
   - Pastille #slow : approche, dans la zone, trop vite, fin de zone ; toast unique à la première entrée.
   - Hachures sur la mini-carte et le plan, légende « Zone lente · 30 km/h ».
   Les numéros renvoient aux critères d'acceptation de studio/specs/S01-mira-zone-lente.md. */
import { test, expect, type Page, type Browser } from '@playwright/test';
import { openGame, start, pump, AUTOPILOT, expectNoErrors } from './helpers';

/* Outils exécutés dans la page : un pilote qui suit une piste (celui de helpers.ts, avec un plafond variable et une
   vitesse imposée au besoin) et qui relève, à chaque pas, l'état de la zone lente. */
const ZL = `
(() => {
  const s = window.__ski, P = s.P, A = window.__auto;
  window.__zlToasts = [];
  const take = (ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.firstChild) window.__zlToasts.push(n.firstChild.textContent); };
  const obs = new MutationObserver(take); obs.observe(document.getElementById('toasts'), { childList: true });
  const toastsNow = () => { take(obs.takeRecords()); return window.__zlToasts.slice(); };   // les rappels de l'observateur arrivent après la boucle
  function resetVig() {
    s.VIG.heat = 0; for (const k in s.VIG.cd) s.VIG.cd[k] = 0;
    for (const a of s.PATROL.agents) { a.patrol.on = false; a.show = 'none'; a.y = -999; }
    s.infraction(0, ''); s.slowReset();
  }
  const slowText = () => { const e = document.getElementById('slow'); return e.hidden ? '' : document.getElementById('slowT').textContent; };
  function force(kmh) { const h = Math.hypot(P.vel.x, P.vel.z); if (h > 0.5) { const k = kmh / 3.6 / h; P.vel.x *= k; P.vel.z *= k; } }
  function ride(p, o = {}) {
    const S = p.samples, i0 = o.from ?? Math.min(3, S.length - 4), a = S[i0], b = S[Math.min(S.length - 1, i0 + 3)], yaw = Math.atan2(b.x - a.x, b.z - a.z);
    s.teleport(a.x, a.z, yaw); s.clear(); s.slowReset();
    if (o.v0) s.setVel(Math.sin(yaw) * o.v0 / 3.6, 0, Math.cos(yaw) * o.v0 / 3.6);
    let idx = i0, t = 0, still = 0, offT = 0, dist = 0, px = P.pos.x, pz = P.pos.z, ok = false;
    const rec = { views: [], ins: [], outs: [], maxLevel: 0, chased: false, caught0: s.VIG.caught, fines0: s.VIG.fines, dom: [] };
    const end = o.to ?? S.length - 3, dt = s.STEP, limit = o.limit || Math.max(120, S.length * 3);
    let lastView = s.SLOW.view, lastIn = s.SLOW.inZone, lastDom = slowText();
    while (t < limit) {
      let bi = idx, bd = 1e9;
      for (let i = Math.max(0, idx - 2); i < Math.min(S.length, idx + 30); i++) { const d = Math.hypot(S[i].x - P.pos.x, S[i].z - P.pos.z); if (d < bd) { bd = d; bi = i; } }
      if (bd < (p.w || 20) / 2 + 30) { idx = Math.max(idx, bi); offT = 0; } else offT += dt;
      if (idx >= end) { ok = true; break; }
      const look = S[Math.min(S.length - 1, idx + 3)];
      const cap = o.capFn ? o.capFn(t) : o.cap || (p.lvl === 'verte' ? 43 : 65);
      if (P.state === 'ski' || P.state === 'air') A.steerTo(look.x, look.z, cap, 1); else s.clear();
      const fk = o.force ? o.force(t) : 0;
      if (fk && P.state === 'ski') { s.input.down = false; s.input.up = false; force(fk); }
      s.stepSim(dt); t += dt;
      dist += Math.hypot(P.pos.x - px, P.pos.z - pz); px = P.pos.x; pz = P.pos.z;
      const kmh = Math.round(P.vel.length() * 36) / 10;
      const v = s.SLOW.view; if (v !== lastView) { rec.views.push({ v, t, dist, x: Math.round(px), z: Math.round(pz), kmh }); lastView = v; }
      if (s.SLOW.inZone !== lastIn) { (s.SLOW.inZone ? rec.ins : rec.outs).push({ t, dist, x: Math.round(px), z: Math.round(pz), kmh }); lastIn = s.SLOW.inZone; }
      const dm = slowText(); if (dm !== lastDom) { rec.dom.push({ t, text: dm, kmh }); lastDom = dm; }
      rec.maxLevel = Math.max(rec.maxLevel, s.VIG.level); if (s.chasers().length) rec.chased = true;
      if (o.hook && o.hook(t, rec) === false) break;
      const sp = P.vel.length(); still = sp < 0.4 && P.state === 'ski' ? still + dt : 0;
      if (still > 8 || offT > 20) break;
    }
    s.clear();
    return Object.assign(rec, { ok, t, idx, n: S.length, hits: s.SLOW.hits.slice(), caught: s.VIG.caught - rec.caught0, fines: s.VIG.fines - rec.fines0, x: Math.round(P.pos.x), z: Math.round(P.pos.z) });
  }
  const piste = (name) => s.PISTES.find((q) => q.name === name);
  /** premier échantillon de la piste en zone lente après l'indice i0 */
  const firstIn = (p, i0 = 0) => { for (let i = i0; i < p.samples.length; i++) if (s.inSlowZone(p.samples[i].x, p.samples[i].z)) return i; return -1; };
  window.__zl = { ride, resetVig, piste, firstIn, force, slowText, toastsNow };
})();
`;

async function boot(page: Page) {
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  await page.evaluate(AUTOPILOT);
  await page.evaluate(ZL);
}

/* ------------------------------------------------------------------ règle : critères 4, 7, 6, 3, 5 */
test('zone lente : la règle (points du rapport, bordure, pistes sans front de neige, Plagne Centre)', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  await boot(page);
  // 4. points du rapport
  const pts = await page.evaluate(() => { const s = (window as any).__ski; return [[916, 209], [794, 37], [748, -40], [633, -216], [-284, -121]].map(([x, z]) => s.inStation(x, z)); });
  console.log('points du rapport', JSON.stringify(pts));
  expect(pts).toEqual([false, false, false, true, true]);

  // 7. bordure : face à un mur de bâtiment de front de neige, 30 m en zone, 40 m hors zone (trois villages). La face
  // est choisie loin de tout autre bâtiment (60 m), sans passer par la fonction testée.
  const edge = await page.evaluate(() => {
    const s = (window as any).__ski, out: any[] = [], seen = new Set();
    const fronts = s.BUILDINGS.filter((b: any) => !(b.bridge || (b.pal && b.pal.bridge)) && ((b.shopList && b.shopList.length) || b.terrace || b.station) && s.villageLabels.some((v: any) => Math.hypot(v.x - b.x, v.z - b.z) < 350));
    const village = (b: any) => s.villageLabels.reduce((m: any, v: any) => Math.hypot(v.x - b.x, v.z - b.z) < Math.hypot(m.x - b.x, m.z - b.z) ? v : m).name;
    const wallDist = (b: any, x: number, z: number) => { const px = x - b.x, pz = z - b.z, c = Math.cos(b.rot), sn = Math.sin(b.rot); const u = Math.abs(px * c - pz * sn) - b.w / 2, v = Math.abs(px * sn + pz * c) - b.d / 2; return Math.hypot(Math.max(0, u), Math.max(0, v)); };
    for (const b of fronts) {
      const vn = village(b); if (seen.has(vn)) continue;
      const c = Math.cos(b.rot), sn = Math.sin(b.rot);
      // axes locaux : u = (c, -sn), v = (sn, c) (même convention que le jeu)
      for (const [ax, az, half] of [[c, -sn, b.w / 2], [-c, sn, b.w / 2], [sn, c, b.d / 2], [-sn, -c, b.d / 2]]) {
        const p30 = [b.x + ax * (half + 30), b.z + az * (half + 30)], p40 = [b.x + ax * (half + 40), b.z + az * (half + 40)];
        if (s.BUILDINGS.some((q: any) => q !== b && Math.min(wallDist(q, p40[0], p40[1]), wallDist(q, p30[0], p30[1])) < 60)) continue;
        out.push({ village: vn, b: [Math.round(b.x), Math.round(b.z)], d30: Math.round(wallDist(b, p30[0], p30[1])), d40: Math.round(wallDist(b, p40[0], p40[1])), in30: s.inStation(p30[0], p30[1]), in40: s.inStation(p40[0], p40[1]) });
        seen.add(vn); break;
      }
    }
    return out;
  });
  console.log('bordure', JSON.stringify(edge));
  expect(edge.length).toBeGreaterThanOrEqual(3);
  for (const e of edge) { expect(e.d30).toBe(30); expect(e.d40).toBe(40); expect(e.in30).toBe(true); expect(e.in40).toBe(false); }

  // 6. départ du sommet : Mont Saint-Sauveur, échantillons 0 à 20, à 35 km/h : aucune infraction
  const top = await page.evaluate(() => { const z = (window as any).__zl; z.resetVig(); const r = z.ride(z.piste('Mont Saint-Sauveur'), { from: 0, to: 20, cap: 35, v0: 30 }); return { ok: r.ok, hits: r.hits.length, t: r.t }; });
  console.log('départ du sommet', JSON.stringify(top));
  expect(top.ok).toBe(true);
  expect(top.hits).toBe(0);

  // 3a. front de Plagne Centre : (−382, −142), échantillon 268 de Mont Saint-Sauveur (264 avant S10, lot 1 bis : le bâtiment voisin, recalé au laser, est plus court), 41 km/h pendant 10 s : ≥ 2 infractions
  const pc = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl; z.resetVig(); s.PATROL.frozen = false;
    const p = z.piste('Mont Saint-Sauveur'), a = p.samples[268];
    const r = z.ride(p, { from: 268, cap: 41, v0: 41, force: () => 41, limit: 10 });
    return { start: [Math.round(a.x), Math.round(a.z)], inAtStart: s.inSlowZone(a.x, a.z), hits: r.hits, t: r.t, inside: r.outs.length === 0 };
  });
  console.log('Plagne Centre, 41 km/h', JSON.stringify(pc));
  expect(pc.start).toEqual([-382, -142]);
  expect(pc.inAtStart).toBe(true);
  expect(pc.inside).toBe(true);   // les 10 s se passent en zone
  expect(pc.hits.length).toBeGreaterThanOrEqual(2);

  // 5. pistes sans front de neige, et pistes déjà à 0 le 30/11 : 0 infraction au pilote standard
  const runs = await page.evaluate(() => {
    const z = (window as any).__zl, out: any[] = [];
    for (const [name, cap] of [['Pavane II'], ['Loup Garou'], ['Écartée'], ['Pavane'], ['Golf'], ['Golf II'], ['Biquet'], ['Praconduit'], ['Émile Allais'], ['Rochette'], ['École Aime 2000'], ['Les Coqs'], ['Gavotte'], ['Liaison Plagne Centre VII', 43]] as [string, number?][]) {
      const p = z.piste(name); if (!p) { out.push({ name, missing: true }); continue; }
      z.resetVig(); const r = z.ride(p, cap ? { cap } : {});
      out.push({ name, ok: r.ok, idx: r.idx, n: r.n, hits: r.hits.length, at: r.hits.map((h: any) => [h.x, h.z]) });
    }
    return out;
  });
  for (const r of runs) console.log('piste', JSON.stringify(r));
  for (const r of runs) { expect(r.missing, r.name).toBeUndefined(); expect(r.hits, r.name).toBe(0); }

  // 3b. Mont Saint-Sauveur au pilote standard, pisteurs actifs : au moins 2 flocons, poursuite déclenchée
  const mss = await page.evaluate(async () => {
    const s = (window as any).__ski, z = (window as any).__zl; await s.loadNav(); z.resetVig();
    const r = z.ride(z.piste('Mont Saint-Sauveur'), {});
    return { hits: r.hits.length, maxLevel: r.maxLevel, chased: r.chased, caught: r.caught, ok: r.ok, idx: r.idx };
  });
  console.log('Mont Saint-Sauveur au pilote', JSON.stringify(mss));
  expect(mss.maxLevel).toBeGreaterThanOrEqual(2);
  expect(mss.chased).toBe(true);
  await expectNoErrors(page);
});

/* ------------------------------------------------------------------ Mira : critères 1, 2, 8, 9, 10, 11 */
test('zone lente : Mira (pilote, délai de grâce, annonce, signal)', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  await boot(page);
  await page.evaluate(async () => { await (window as any).__ski.loadNav(); });
  // 1 et 11. pilote standard (65 km/h, il ignore le signal), pisteurs actifs ; première entrée de la session
  const std = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl; z.resetVig();
    const r = z.ride(z.piste('Mira'), {});
    return { ok: r.ok, hits: r.hits, maxLevel: r.maxLevel, chased: r.chased, caught: r.caught, fines: r.fines, views: r.views, outs: r.outs, ins: r.ins, toasts: z.toastsNow(), heat: s.VIG.heat };
  });
  console.log('Mira, pilote standard', JSON.stringify({ ...std, views: undefined }));
  console.log('Mira, états', JSON.stringify(std.views));
  expect(std.ok).toBe(true);
  expect(std.hits.filter((h: any) => h.x > 640)).toEqual([]);
  expect(std.hits.length).toBeLessThanOrEqual(3);   // heat < 2 : au plus 3 × 0,5
  expect(std.maxLevel).toBeLessThan(2);
  expect(std.chased).toBe(false);
  expect(std.caught).toBe(0);
  expect(std.fines).toBe(0);
  // 11. un seul toast « Zone lente », au plus 2 « Fin de zone lente » ; la fin s'affiche 1 s après la sortie, 2 s
  expect(std.toasts.filter((t: string) => t === 'Zone lente').length).toBe(1);
  const exits = std.views.filter((v: any) => v.v === 'exit');
  expect(exits.length).toBeGreaterThanOrEqual(1);
  expect(exits.length).toBeLessThanOrEqual(2);
  for (const e of exits) {
    const out = std.outs.filter((o: any) => o.t <= e.t).pop();
    expect(e.t - out.t).toBeGreaterThanOrEqual(1 - 1e-6); expect(e.t - out.t).toBeLessThan(1.05);
    const next = std.views[std.views.indexOf(e) + 1];
    if (next && next.v === '') { expect(next.t - e.t).toBeGreaterThan(1.95); expect(next.t - e.t).toBeLessThan(2.05); }
  }

  // 2. pilote respectueux : 28 km/h dès que l'approche ou la zone s'affiche : aucune infraction
  const resp = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl; z.resetVig();
    const r = z.ride(z.piste('Mira'), { capFn: () => (['approach', 'in', 'fast'].includes(s.SLOW.view) ? 28 : 65) });
    return { ok: r.ok, hits: r.hits, ins: r.ins.length };
  });
  console.log('Mira, pilote respectueux', JSON.stringify(resp));
  expect(resp.ok).toBe(true);
  expect(resp.ins).toBeGreaterThan(0);
  expect(resp.hits).toEqual([]);

  // 9 et 10. annonce à 60 km/h (± 3) puis à 30 km/h ; entrée affichée en moins de 0,2 s
  const ann = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), iz = z.firstIn(p, 400), out: any = { iz };
    for (const k of [60, 30]) {
      z.resetVig();
      const r = z.ride(p, { from: iz - 60, v0: k, force: () => k, hook: (t: number, rec: any) => !(rec.ins.length && t > rec.ins[0].t + 0.5) });
      const ap = r.views.find((v: any) => v.v === 'approach'), en = r.ins[0], dom = r.dom.find((d: any) => d.t >= en.t && /^Zone lente ·/.test(d.text));
      out[k] = { approach: ap, entry: en, before: Math.round(en.dist - ap.dist), domIn: dom && +(dom.t - en.t).toFixed(3), domApproach: r.dom.find((d: any) => /dans \d+ m/.test(d.text)) };
    }
    return out;
  });
  console.log('annonce', JSON.stringify(ann));
  expect(ann[60].approach.kmh).toBeGreaterThanOrEqual(57); expect(ann[60].approach.kmh).toBeLessThanOrEqual(63);
  expect(ann[60].before).toBeGreaterThanOrEqual(50); expect(ann[60].before).toBeLessThanOrEqual(90);
  expect(ann[30].before).toBeGreaterThanOrEqual(30);
  expect(ann[60].domApproach.text).toMatch(/^Zone lente dans \d0 m · 30 km\/h$/);
  for (const k of [60, 30]) { expect(ann[k].domIn).toBeLessThan(0.2); }

  // 10. trop vite : affiché moins de 0,2 s après le passage au-dessus de 32 km/h (seuil de la sanction, 9 m/s), retiré
  // moins de 0,2 s après le retour en dessous
  const fast = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), iz = z.firstIn(p, 400); z.resetVig();
    const sp = (t: number) => (t < 1 ? 25 : t < 2.5 ? 40 : 25);
    const r = z.ride(p, { from: iz + 3, v0: 25, force: sp, limit: 3.5 });
    const up = r.dom.find((d: any) => d.text === 'Zone lente · Ralentis !'), down = up && r.dom.find((d: any) => d.t > up.t && d.text === 'Zone lente · 30 km/h');
    return { up, down, inside: r.outs.length === 0, dom: r.dom };
  });
  console.log('trop vite', JSON.stringify(fast));
  expect(fast.inside).toBe(true);
  expect(fast.up.t - 1).toBeLessThan(0.2);
  expect(fast.down.t - 2.5).toBeLessThan(0.2);

  // 8. délai de grâce sur le front de Plagne Villages
  const grace = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), iz = z.firstIn(p, 400), P = s.P;
    // (a) entrer à 65 km/h et freiner tout de suite
    z.resetVig();
    const a = z.ride(p, { from: iz - 25, v0: 65, force: () => (s.SLOW.inZone ? 0 : 65), capFn: () => (s.SLOW.inZone || s.SLOW.view === 'fast' ? 0 : 65), limit: 25 });
    // (b) entrer à 65 km/h sans freiner : première infraction au plus tôt 3,0 s après l'entrée
    z.resetVig();
    const b = z.ride(p, { from: iz - 25, v0: 65, force: () => 65, hook: (t: number, rec: any) => !(rec.ins.length && t > rec.ins[0].t + 4) });
    // (c) entrer, rester 3,5 s, ressortir (demi-tour), rentrer moins de 5 s plus tard, à 65 km/h : infraction au plus
    // tard 2,5 s après la nouvelle entrée
    z.resetVig();
    const c0 = z.ride(p, { from: iz - 25, v0: 65, force: () => 65, hook: (t: number, rec: any) => !(rec.ins.length && t > rec.ins[0].t + 3.5) });
    const hits0 = s.SLOW.hits.length, dt = s.STEP;
    let dir = { x: -P.vel.x, z: -P.vel.z }; const n0 = Math.hypot(dir.x, dir.z); dir = { x: dir.x / n0, z: dir.z / n0 };
    let t = 0, tOut = -1, tIn = -1, hitT = -1, gIn = -1; const v = 65 / 3.6;   // temps : horloge de la zone lente (SLOW.t)
    s.clear();
    for (; t < 20; t += dt) {
      const back = tOut < 0 || s.SLOW.t < tOut + 0.5;   // demi-tour jusqu'à 0,5 s hors de la zone, puis on y retourne
      const k = back ? 1 : -1; P.vel.set(dir.x * v * k, P.vel.y, dir.z * v * k); P.yaw = Math.atan2(dir.x * k, dir.z * k);   // skis dans le sens de la marche
      s.stepSim(dt);
      if (tOut < 0 && !s.SLOW.inZone) tOut = s.SLOW.t;
      if (tOut >= 0 && tIn < 0 && !back && s.SLOW.inZone) { tIn = s.SLOW.t; gIn = s.SLOW.grace; }
      const h = s.SLOW.hits.slice(hits0).find((q: any) => tIn >= 0 && q.t >= tIn); if (h) { hitT = h.t; break; }
      if (tIn >= 0 && s.SLOW.t > tIn + 4) break;
    }
    return { a: { hits: a.hits.length, entry: a.ins[0] }, bHits: b.hits, bIns: b.ins, c: { entry1: c0.ins[0], hits1: c0.hits.length, out: tOut, in: tIn, outFor: +(tIn - tOut).toFixed(3), graceAtReentry: gIn, afterReentry: hitT >= 0 ? +(hitT - tIn).toFixed(3) : null, state: P.state, x: Math.round(P.pos.x), z: Math.round(P.pos.z) } };
  });
  console.log('délai de grâce', JSON.stringify(grace));
  expect(grace.a.entry.kmh).toBeGreaterThan(60);
  expect(grace.a.hits).toBe(0);
  // b : les temps du pilote (rec) et des infractions (SLOW.t) ont la même origine : la remise à zéro au départ du tour
  expect(grace.bIns.length).toBeGreaterThan(0);
  expect(grace.bHits.length).toBeGreaterThan(0);
  expect(grace.bHits[0].t - grace.bIns[0].t).toBeGreaterThanOrEqual(3.0 - 1e-6);
  expect(grace.c.hits1).toBeGreaterThan(0);
  expect(grace.c.outFor).toBeLessThan(5);
  expect(grace.c.graceAtReentry).toBe(0);   // pas de nouveau délai
  expect(grace.c.afterReentry).not.toBeNull();
  expect(grace.c.state).toBe('ski');
  expect(grace.c.afterReentry).toBeLessThanOrEqual(2.5 + 1e-6);
  await expectNoErrors(page);
});

/* ------------------------------------------------------------------ lisibilité et cartes : critères 12, 13 */
const SIZES = [
  { name: '1000×560', w: 1000, h: 560, touch: false },
  { name: '844×390', w: 844, h: 390, touch: true },
  { name: '390×844', w: 390, h: 844, touch: true },
  { name: '667×375', w: 667, h: 375, touch: true },   // revue n° 1 : petit téléphone en paysage (répond aussi à max-width:760px)
];

async function newPage(browser: Browser, size: (typeof SIZES)[number], reduced = false) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, isMobile: size.touch, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  return { ctx, page: await ctx.newPage() };
}

/** place le joueur pour obtenir l'état voulu de la pastille (front de Plagne Villages, par Mira) */
const setState = (page: Page, st: 'approach' | 'in' | 'fast') => page.evaluate((st) => {
  const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), S = p.samples, iz = z.firstIn(p, 400);
  const i = st === 'approach' ? iz - 7 : iz + 4, a = S[i], b = S[i + 2], yaw = Math.atan2(b.x - a.x, b.z - a.z);
  s.teleport(a.x, a.z, yaw); s.clear(); s.slowReset();
  const v = st === 'in' ? 0 : 12; s.setVel(Math.sin(yaw) * v, 0, Math.cos(yaw) * v); s.stepSim(s.STEP);
  s.stackHud();
  return s.SLOW.view;
}, st);

const measure = (page: Page) => page.evaluate(() => {
  const vis = (el: Element) => { for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) { if ((e as HTMLElement).hidden) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.1) return false; } const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const el = document.getElementById('slow')!, r = el.getBoundingClientRect();
  const others = [...document.querySelectorAll('#hud > :not(#toasts):not(#slow), #toasts > *, #touch > #util, #touch > #joyZone, #acts > .tb')].filter(vis).map((e) => { const q = e.getBoundingClientRect(); return { id: e.id || e.className, x: q.x, y: q.y, w: q.width, h: q.height }; });
  const over = others.filter((o) => Math.min(o.x + o.w, r.right) - Math.max(o.x, r.left) > 1 && Math.min(o.y + o.h, r.bottom) - Math.max(o.y, r.top) > 1).map((o) => o.id);
  const W = innerWidth, H = innerHeight, cx0 = W * 0.3, cx1 = W * 0.7, cy0 = H * 0.3, cy1 = H * 0.7;
  const central = Math.min(r.right, cx1) - Math.max(r.left, cx0) > 0 && Math.min(r.bottom, cy1) - Math.max(r.top, cy0) > 0;
  const t = document.getElementById('slowT')!, ic = document.getElementById('slowI')!;
  return { visible: vis(el), box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], over, central, font: parseFloat(getComputedStyle(t).fontSize), text: t.textContent, icon: ic.textContent, cls: el.className, clipped: t.scrollWidth > t.clientWidth + 1 || r.right > W, anim: getComputedStyle(el).animationName, border: getComputedStyle(el).borderTopWidth };
});

test('zone lente : lisibilité de la pastille et cartes, aux trois tailles', async ({ browser }) => {
  test.setTimeout(40 * 60_000);
  for (const size of SIZES) {
    const { ctx, page } = await newPage(browser, size, size.touch);   // mouvement réduit demandé sur les deux téléphones
    await boot(page);
    await page.evaluate(() => (window as any).__ski.quality(document.body.classList.contains('touch') ? 'low' : 'medium'));
    // cas chargé : mission en cours et vigilance affichée (deux flocons)
    for (const busy of [false, true]) {
      if (busy) await page.evaluate(() => { const s = (window as any).__ski; s.talk('lucie'); s.dlgChoose(0); s.closeUi(); s.PATROL.frozen = true; s.infraction(2.2, 'Contrôle du HUD'); });
      for (const st of ['approach', 'in', 'fast'] as const) {
        const view = await setState(page, st);
        await pump(page, 1, 0.02); await page.evaluate(() => (window as any).__ski.stackHud());
        const m = await measure(page);
        console.log(size.name, busy ? 'chargé' : 'simple', st, view, JSON.stringify(m));
        expect(view).toBe(st);
        expect(m.visible).toBe(true);
        expect(m.font).toBeGreaterThanOrEqual(12);
        expect(m.over).toEqual([]);
        expect(m.central).toBe(false);
        expect(m.clipped).toBe(false);
        if (st === 'fast') { expect(m.text).toBe('Zone lente · Ralentis !'); expect(m.icon).toBe('⚠'); expect(m.cls).toContain('fast'); expect(parseFloat(m.border)).toBeGreaterThanOrEqual(3); }
        else { expect(m.icon).toBe('30'); expect(m.text).toContain('30 km/h'); }
        if (size.touch) expect(m.anim).toBe('none');   // prefers-reduced-motion : aucune animation
      }
    }
    // 13. cartes : légende sans défilement, hachures de Plagne Centre et de Plagne Villages sur le plan
    await page.evaluate(() => { const s = (window as any).__ski; s.PATROL.frozen = false; s.VIG.heat = 0; s.infraction(0, ''); s.toggleMap(true); });
    const plan = await page.evaluate(() => {
      const s = (window as any).__ski, c = document.getElementById('bigmap') as HTMLCanvasElement, g = c.getContext('2d')!;
      const hatch = (x: number, y: number, r: number) => { const d = g.getImageData(Math.round(x - r), Math.round(y - r), 2 * r + 1, 2 * r + 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i] - d[i + 1] > 80 && d[i + 1] - d[i + 2] > 25) n++; /* ambre des hachures (ni le rouge des pistes, ni la neige) */ return n; };
      const out: any = {};
      for (const vn of ['Plagne Centre', 'Plagne Villages']) {
        const v = s.villageLabels.find((q: any) => q.name === vn);
        // points en zone à 20 m des murs (quatre faces) des bâtiments de front de neige du village
        let n = 0, k = 0, allIn = true;
        for (const q of s.slowFronts().filter((q: any) => Math.hypot(q.x - v.x, q.z - v.z) < 350)) {
          const c2 = Math.cos(q.rot), sn = Math.sin(q.rot);
          for (const [ax, az, half] of [[c2, -sn, q.w / 2], [-c2, sn, q.w / 2], [sn, c2, q.d / 2], [-sn, -c2, q.d / 2]]) {
            const px = q.x + ax * (half + 20), pz = q.z + az * (half + 20); if (!s.inSlowZone(px, pz)) allIn = false;
            const [x, y] = s.mapXY(px, pz); n += hatch(x, y, 5); k++;
          }
        }
        out[vn] = { inZone: allIn, hatch: n, points: k };
      }
      const [fx, fy] = s.mapXY(-1100, 900); out.far = hatch(fx, fy, 10);
      const lg = [...document.querySelectorAll('#mapOv .legend div')].find((e) => /Zone lente · 30 km\/h/.test(e.textContent || '')) as HTMLElement;
      const side = document.querySelector('#mapOv .side')!, r = lg && lg.getBoundingClientRect(), sr = side.getBoundingClientRect();
      out.legend = lg ? { text: lg.textContent, inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, inSide: r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1, scroll: side.scrollHeight - side.clientHeight } : null;
      // coût des hachures au chargement (rendu dans une image de 620 px, comme la carte), en temps réel
      const cv = document.createElement('canvas'); cv.width = cv.height = 620; const t0 = (window as any).__realNow(); s.slowHatch(cv.getContext('2d'), 620); out.hatchMs = Math.round(((window as any).__realNow() - t0) * 10) / 10;
      return out;
    });
    console.log(size.name, 'plan', JSON.stringify(plan));
    for (const vn of ['Plagne Centre', 'Plagne Villages']) { expect(plan[vn].inZone).toBe(true); expect(plan[vn].hatch).toBeGreaterThan(plan[vn].points * 8); }   // ≈ 7 % des pixels autour de chaque point
    expect(plan.far).toBeLessThan(5);
    expect(plan.legend).not.toBeNull();
    expect(plan.legend.inView).toBe(true);
    expect(plan.legend.inSide).toBe(true);
    await page.evaluate(() => document.getElementById('closeMap')!.click());
    // 13. mini-carte : hachures visibles en approchant du front de Plagne Villages
    if (!size.touch) {
      await page.evaluate(() => { const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), iz = z.firstIn(p, 400), a = p.samples[iz - 15]; s.teleport(a.x, a.z, 0); s.clear(); });
      await pump(page, 2, 0.06);
      const mini = await page.evaluate(() => { const c = document.getElementById('mini') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i] - d[i + 1] > 80 && d[i + 1] - d[i + 2] > 25) n++; /* ambre des hachures (ni le rouge des pistes, ni la neige) */ return n; });
      console.log(size.name, 'mini-carte, pixels hachurés', mini);
      expect(mini).toBeGreaterThan(200);
    }
    await expectNoErrors(page);
    await ctx.close();
  }
});

/* ------------------------------------------------------------------ hors zone : critère 14 (et sortie d'un intérieur) */
test('zone lente : pastille masquée en remontée, à l\'intérieur, en mode photo et en motoneige', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  await boot(page);
  const shown = () => page.evaluate(() => { const e = document.getElementById('slow')!; for (let q: HTMLElement | null = e; q; q = q.parentElement) if (q.hidden) return false; return getComputedStyle(e).display !== 'none'; });
  // remontée dont l'embarquement est en zone lente
  const lift = await page.evaluate(() => {
    const s = (window as any).__ski, i = s.LIFTS.findIndex((L: any) => s.inSlowZone(L.board.x, L.board.z)), L = s.LIFTS[i];
    s.unlockAll(); s.teleport(L.board.x, L.board.z, L.yaw); s.clear(); s.stepSim(s.STEP);
    const before = s.SLOW.view; s.queued.add('action'); s.stepSim(s.STEP); s.stepSim(s.STEP);
    return { i, code: L.code, before, state: s.P.state };
  });
  console.log('remontée', JSON.stringify(lift));
  expect(lift.before).toBe('in');
  expect(lift.state).toBe('lift');
  expect(await shown()).toBe(false);
  // motoneige, dans la zone
  const sled = await page.evaluate(() => {
    const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), a = p.samples[z.firstIn(p, 400) + 4];
    s.teleport(a.x, a.z, 0); s.clear(); s.stepSim(s.STEP); const before = s.SLOW.view;
    s.queued.add('sled'); s.stepSim(s.STEP); s.setVel(10, 0, 0); s.stepSim(s.STEP);
    const r: any = { before, state: s.P.state, inZone: s.inSlowZone(s.P.pos.x, s.P.pos.z), hidden: document.getElementById('slow')!.hidden };
    s.queued.add('sled'); s.setVel(0, 0, 0); s.stepSim(s.STEP);
    // revue n° 1 : le délai de grâce épuisé ne revient pas en descendant de la motoneige dans la zone
    s.teleport(a.x, a.z, 0); s.clear(); for (let i = 0; i < 3.5 * 120; i++) { s.setVel(0, 0, 0); s.stepSim(s.STEP); }
    r.graceBefore = s.SLOW.grace;
    s.queued.add('sled'); s.stepSim(s.STEP); s.stepSim(s.STEP); r.state2 = s.P.state;
    s.queued.add('sled'); s.setVel(0, 0, 0); s.stepSim(s.STEP); s.stepSim(s.STEP);
    Object.assign(r, { state3: s.P.state, inZone3: s.SLOW.inZone, graceAfter: s.SLOW.grace, graceOK: s.SLOW.graceOK });
    return r;
  });
  console.log('motoneige', JSON.stringify(sled));
  expect(sled.before).toBe('in');
  expect(sled.state).toBe('sled');
  expect(sled.inZone).toBe(true);
  expect(sled.hidden).toBe(true);
  expect(sled.graceBefore).toBe(0);
  expect(sled.state2).toBe('sled'); expect(sled.state3).toBe('ski'); expect(sled.inZone3).toBe(true);
  expect(sled.graceAfter).toBe(0); expect(sled.graceOK).toBe(false);
  // mode photo, dans la zone
  await page.evaluate(() => { const s = (window as any).__ski, z = (window as any).__zl, p = z.piste('Mira'), a = p.samples[z.firstIn(p, 400) + 4]; s.teleport(a.x, a.z, 0); s.clear(); s.stepSim(s.STEP); });
  expect(await shown()).toBe(true);
  await page.evaluate(() => (window as any).__ski.photoMode(true)); await pump(page, 1, 0.02);
  expect(await shown()).toBe(false);
  await page.evaluate(() => (window as any).__ski.photoMode(false)); await pump(page, 1, 0.02);
  // intérieur : une porte en zone lente ; à la sortie, « dans la zone » directement, avec un délai de grâce plein
  const door = await page.evaluate(() => {
    const s = (window as any).__ski, d = s.DOORS.find((q: any) => s.slowDist(q.ax, q.az) < 25);   // porte qui débouche nettement en zone
    s.INSIDE.quiet = true; s.teleport(d.ax, d.az, d.yaw + Math.PI); s.step(1);
    const nd = s.nearDoor(); if (!nd) return { found: false };
    s.enterDoor(nd.door); return { found: true, type: d.type, open: s.INSIDE.open };
  });
  console.log('porte', JSON.stringify(door));
  expect(door.found).toBe(true);
  await pump(page, 2, 0.05);
  expect(await shown()).toBe(false);
  await page.evaluate(() => (window as any).__ski.exitInterior()); await pump(page, 1, 0.02);
  const after = await page.evaluate(() => { const s = (window as any).__ski; s.stepSim(s.STEP); return { view: s.SLOW.view, grace: s.SLOW.grace, inZone: s.SLOW.inZone }; });
  console.log('sortie d\'intérieur', JSON.stringify(after));
  expect(after.inZone).toBe(true);
  expect(after.view === 'in' || after.view === 'fast').toBe(true);
  expect(after.grace).toBeGreaterThan(2.9);
  await expectNoErrors(page);
});

/* ------------------------------------------------------------------ téléphone : critère 15 */
test('zone lente : téléphone 844×390 (critères 1, 4, 9) et zone jamais plus grande que sur ordinateur', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const zonePts = (page: Page) => page.evaluate(() => { const s = (window as any).__ski, out: string[] = []; for (const p of s.PISTES) if (p.samples) p.samples.forEach((a: any, i: number) => { if (s.inSlowZone(a.x, a.z)) out.push(p.name + '#' + i); }); return { pts: out, fronts: s.slowFronts().length, buildings: s.BUILDINGS.length }; });
  const { ctx, page } = await newPage(browser, SIZES[1]);
  await boot(page);
  const touch = await zonePts(page);
  const pts = await page.evaluate(() => { const s = (window as any).__ski; return [[916, 209], [794, 37], [748, -40], [633, -216], [-284, -121]].map(([x, z]) => s.inStation(x, z)); });
  console.log('téléphone : points du rapport', JSON.stringify(pts), 'bâtiments', touch.buildings, 'fronts', touch.fronts, 'échantillons en zone', touch.pts.length);
  expect(pts).toEqual([false, false, false, true, true]);
  await page.evaluate(async () => { await (window as any).__ski.loadNav(); });
  const std = await page.evaluate(() => { const z = (window as any).__zl; z.resetVig(); const r = z.ride(z.piste('Mira'), {}); return { ok: r.ok, hits: r.hits, maxLevel: r.maxLevel, chased: r.chased, caught: r.caught, fines: r.fines }; });
  console.log('téléphone : Mira au pilote', JSON.stringify(std));
  expect(std.ok).toBe(true);
  expect(std.hits.filter((h: any) => h.x > 640)).toEqual([]);
  expect(std.maxLevel).toBeLessThan(2);
  expect(std.chased).toBe(false);
  expect(std.caught).toBe(0);
  const ann = await page.evaluate(() => {
    const z = (window as any).__zl, p = z.piste('Mira'), iz = z.firstIn(p, 400); z.resetVig();
    const r = z.ride(p, { from: iz - 60, v0: 60, force: () => 60, hook: (t: number, rec: any) => !(rec.ins.length && t > rec.ins[0].t + 0.5) });
    const ap = r.views.find((v: any) => v.v === 'approach'), en = r.ins[0]; return { kmh: ap.kmh, before: Math.round(en.dist - ap.dist) };
  });
  console.log('téléphone : annonce à 60 km/h', JSON.stringify(ann));
  expect(ann.before).toBeGreaterThanOrEqual(50); expect(ann.before).toBeLessThanOrEqual(90);
  await expectNoErrors(page);
  await ctx.close();
  // chaque échantillon en zone sur téléphone l'est aussi sur ordinateur
  const d = await newPage(browser, SIZES[0]);
  await boot(d.page);
  const desk = await zonePts(d.page);
  await d.ctx.close();
  const deskSet = new Set(desk.pts), extra = touch.pts.filter((k) => !deskSet.has(k));
  console.log('ordinateur : échantillons en zone', desk.pts.length, 'fronts', desk.fronts, '; en zone sur téléphone seulement :', extra.length);
  expect(touch.pts.length).toBeGreaterThan(0);
  expect(extra).toEqual([]);
});

/* ------------------------------------------------------------------ revue n° 1 : mise en page des téléphones
   Hors zone lente, la vigilance, le chrono et le suivi de mission restent où ils étaient avant S01 (valeurs mesurées
   sur le build du commit 575b9d2), y compris sur les téléphones en paysage de 760 px de large ou moins, qui répondent
   aussi à (max-width:760px). En zone, la colonne du centre descend de la hauteur de la pastille, sans chevauchement. */
test('zone lente : téléphones en paysage étroit, blocs du HUD à leur place hors zone', async ({ browser }) => {
  test.setTimeout(20 * 60_000);
  const BEFORE: Record<string, number[]> = { '667x375': [10, 46, 120], '740x360': [10, 46, 120], '844x390': [10, 46, 120], '390x844': [184, 224, 290] };
  for (const key of Object.keys(BEFORE)) {
    const [w, h] = key.split('x').map(Number);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await boot(page);
    const tops = () => page.evaluate(() => { const t = (id: string) => Math.round(document.getElementById(id)!.getBoundingClientRect().top), b = (id: string) => document.getElementById(id)!.getBoundingClientRect(); const s = b('slow'), v = b('vig'); return { tops: [t('vig'), t('chrono'), t('track')], slowOn: document.body.classList.contains('slow-on'), slowBottom: Math.round(s.bottom), vigTop: Math.round(v.top), slowOverVig: !document.getElementById('slow')!.hidden && Math.min(s.right, v.right) - Math.max(s.left, v.left) > 1 && s.bottom > v.top + 1 }; });
    await page.evaluate(() => { const s = (window as any).__ski; s.PATROL.frozen = true; s.infraction(2.2, 'Contrôle du HUD'); document.body.classList.add('chrono-on'); document.getElementById('chrono')!.hidden = false; s.talk('lucie'); s.dlgChoose(0); s.closeUi(); });
    const out = await tops();
    await setState(page, 'fast');
    const inz = await tops();
    console.log(key, 'hors zone', JSON.stringify(out), 'en zone', JSON.stringify(inz));
    expect(out.slowOn).toBe(false);
    expect(out.tops).toEqual(BEFORE[key]);
    expect(inz.slowOn).toBe(true);
    expect(inz.slowOverVig).toBe(false);
    await expectNoErrors(page);
    await ctx.close();
  }
});
