/* S02 : un départ qui montre le skieur et la pente, sans chrono imposé.
   - Partie A (critères 1 à 8) : le joueur part du point d'arrivée du Télésiège Bécoin (L.out, T15c), hors de la gare ;
     la caméra de poursuite voit le skieur et la pente, sur ordinateur (1000 × 560) comme sur téléphone (844 × 390).
   - Partie B (critères 9 à 13) : un chrono ne démarre qu'au franchissement de la ligne DÉPART, d'amont en aval, entre
     les poteaux (± 3 m), à 45° au plus du sens de la piste et à 9 km/h au moins.
   - Partie C (critères 14 à 19) : la ligne de Java est à S[9] ; référence 61 s ; anciens fantômes de Java écartés ;
     banderole et repère de mission à S[9].
   Les lignes de départ sont recalculées ici, indépendamment du jeu (S[k0], u = S[k0+3] − S[k0], k0 = 9 pour Java). */
import { test, expect, type Page, type Browser } from '@playwright/test';
import fs from 'node:fs';
import { PNG } from 'pngjs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors, AUTOPILOT, URLS } from './helpers';

const FORMATS = [
  { name: 'ordinateur', viewport: { width: 1000, height: 560 } },
  { name: 'telephone', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
] as const;
const SHOTS = path.resolve('test-results/camera-depart');

/** outils communs, injectés dans la page */
const TOOLS = `
(() => {
  const s = window.__ski;
  const rect = (px, pz, x, z, rot, w, d, m) => { const dx = px - x, dz = pz - z, c = Math.cos(rot), sn = Math.sin(rot); return Math.abs(dx * c - dz * sn) < w / 2 + m && Math.abs(dx * sn + dz * c) < d / 2 + m; };
  // emprise d'une gare (copie de inStation, exits.ts)
  const inStation = (L, x, z, m, top) => { const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), k = top ? -5.5 : 5.5, E = top ? L.T : L.B, cx = E.x + fx * k, cz = E.z + fz * k;
    return L.type === 'tbar' ? rect(x, z, E.x, E.z, L.yaw, 12, 12, m) : rect(x, z, cx, cz, L.yaw, 2 * L.off + 14, 24, m); };
  const station = (x, z, m) => s.LIFTS.find(L => inStation(L, x, z, m, true) || inStation(L, x, z, m, false));
  const building = (x, z, m) => s.BUILDINGS.find(b => rect(x, z, b.x, b.z, b.rot, b.w, b.d, m));
  const k0 = p => p.name === 'Java' ? 9 : 3;
  // axe imposé (décision du directeur après réalisation) : Puy du Fou, direction moyenne des deux approches mesurées
  const U = { 'Puy du Fou': -0.613 };
  const line = p => { const S = p.samples, a = S[k0(p)], b = S[k0(p) + 3], l = Math.hypot(b.x - a.x, b.z - a.z), h = U[p.name]; return { k0: k0(p), x: a.x, z: a.z, ux: h === undefined ? (b.x - a.x) / l : Math.sin(h), uz: h === undefined ? (b.z - a.z) / l : Math.cos(h), hw: Math.min(14, p.w - 4) / 2 + 3 }; };
  const sw = (g, x, z) => { const dx = x - g.x, dz = z - g.z; return { s: dx * g.ux + dz * g.uz, w: dz * g.ux - dx * g.uz }; };
  const spawnLift = () => s.LIFTS.find(L => L.name === 'Télésiège Bécoin');
  const home = () => { const L = spawnLift(); s.chronoAbort && s.chrono && s.chronoAbort('test'); s.teleport(L.out[0], L.out[1], L.outYaw); s.clear(); };
  const piste = n => s.PISTES.find(p => p.name === n);
  // suit les échantillons d'une piste depuis l'indice idx (comme runPiste, sans téléportation)
  const follower = (p, idx) => { const S = p.samples; return () => {
    let bi = idx, bd = 1e9; for (let i = Math.max(0, idx - 2); i < Math.min(S.length, idx + 30); i++) { const d = Math.hypot(S[i].x - s.P.pos.x, S[i].z - s.P.pos.z); if (d < bd) { bd = d; bi = i; } }
    if (bd < p.w / 2 + 30) idx = Math.max(idx, bi);
    const look = S[Math.min(S.length - 1, idx + 3)]; window.__auto.steerTo(look.x, look.z, p.lvl === 'verte' ? 43 : 65, 1); return idx; }; };
  window.__s02 = { rect, inStation, station, building, k0, line, sw, spawnLift, home, piste, follower };
})();
`;

async function open(browser: Browser, f: (typeof FORMATS)[number] | { viewport: { width: number; height: number } }, before?: () => void) {
  const ctx = await browser.newContext({ ...f, viewport: f.viewport });
  const page = await ctx.newPage();
  await openGame(page, 'web', before ? { before } : {});
  await page.evaluate(AUTOPILOT);
  await page.evaluate(TOOLS);
  return { ctx, page };
}

for (const F of FORMATS) {
  test(`départ (${F.name}) : skieur et pente visibles, aucun chrono en s'orientant ni vers Pavane, Java à la ligne`, async ({ browser }) => {
    const { ctx, page } = await open(browser, F);
    await start(page);
    // critère 1 : posé sur L.out, cap outYaw, à ski
    const c1 = await page.evaluate(() => { const s = (window as any).__ski, L = s.SPAWN_LIFT(); return { d: Math.hypot(s.P.pos.x - L.out[0], s.P.pos.z - L.out[1]), dyaw: Math.abs(s.P.yaw - L.outYaw), state: s.P.state, name: L.name, outPass: L.outPass }; });
    console.log(F.name, 'départ', JSON.stringify(c1));
    expect(c1.name).toBe('Télésiège Bécoin');
    expect(c1.outPass).toBe(true);
    expect(c1.d).toBeLessThan(0.5);
    expect(c1.dyaw).toBeLessThan(0.01);
    expect(c1.state).toBe('ski');
    // 2 s de jeu sans commande (120 images)
    await pump(page, 120, 1 / 60);
    const v = await page.evaluate(() => {
      const s = (window as any).__ski, T = s.THREE, X = (window as any).__s02, c = s.camera, P = s.P, L = s.SPAWN_LIFT();
      c.updateMatrixWorld();
      const cam = c.position.clone(), head = P.pos.clone().add(new T.Vector3(0, 1.2, 0));
      const seg: string[] = [];
      for (let i = 0; i < 20; i++) { const q = cam.clone().lerp(head, i / 19), st = X.station(q.x, q.z, 0), b = X.building(q.x, q.z, 0); if (st || b) seg.push(i + ':' + (st ? st.name : 'bâtiment')); }
      const ph = head.clone().project(c);
      const fx = Math.sin(L.outYaw), fz = Math.cos(L.outYaw), ax = P.pos.x + fx * 30, az = P.pos.z + fz * 30, ahead = new T.Vector3(ax, s.H(ax, az), az), pa = ahead.clone().project(c);
      const st = X.station(cam.x, cam.z, 1), b = X.building(cam.x, cam.z, 0.5);
      return { cam: cam.toArray().map((n: number) => +n.toFixed(2)), camStation: st ? st.name : null, camBuilding: !!b, seg, head: [ph.x, ph.y], drop: s.H(P.pos.x, P.pos.z) - ahead.y, ahead: [pa.x, pa.y], chrono: s.chrono ? s.chrono.p.name : null };
    });
    console.log(F.name, 'caméra à 2 s', JSON.stringify(v));
    expect(v.camStation).toBeNull();                              // critère 2
    expect(v.camBuilding).toBe(false);
    expect(v.seg).toEqual([]);                                     // critère 3
    expect(Math.abs(v.head[0])).toBeLessThanOrEqual(0.5);          // critère 4
    expect(Math.abs(v.head[1])).toBeLessThanOrEqual(0.5);
    expect(v.drop).toBeGreaterThanOrEqual(2);                      // critère 5
    expect(Math.abs(v.ahead[0])).toBeLessThan(1);
    expect(Math.abs(v.ahead[1])).toBeLessThan(1);
    expect(v.chrono).toBeNull();
    // non-régression, performances : appels de dessin au nouveau départ, sous les plafonds (1 700 ordinateur, 400 tactile)
    const ri = await page.evaluate(() => (window as any).__ski.renderInfo());
    console.log(F.name, 'rendu au départ', JSON.stringify(ri));
    expect(ri.calls).toBeLessThan(F.name === 'telephone' ? 400 : 1700);
    // critère 7 : capture pour le testeur de jeu ; le haut de l'image est du ciel (clair), pas un plancher de gare
    fs.mkdirSync(SHOTS, { recursive: true });
    const file = path.join(SHOTS, `depart-${F.name}.png`);
    const png = PNG.sync.read(await page.screenshot({ path: file }));
    // bande du haut (8 % à 18 % de la hauteur), au milieu (35 % à 65 % de la largeur, hors HUD) : ciel clair et bleuté
    let lum = 0, blue = 0, n = 0;
    for (let y = Math.round(png.height * 0.08); y < png.height * 0.18; y++) for (let x = Math.round(png.width * 0.35); x < png.width * 0.65; x++) {
      const i = (y * png.width + x) * 4, r = png.data[i], g = png.data[i + 1], b = png.data[i + 2]; lum += 0.299 * r + 0.587 * g + 0.114 * b; blue += b - r; n++;
    }
    const top = { lum: Math.round(lum / n), blue: Math.round(blue / n) };
    console.log(F.name, 'capture', file, 'haut de l\'image', JSON.stringify(top));
    expect(top.lum).toBeGreaterThan(110);
    expect(top.blue).toBeGreaterThan(10);

    // critères 9 et 15 : 8 s tout droit, à gauche, à droite, immobile ; puis 20 s du pilote sur Pavane : aucun chrono
    const runs = await page.evaluate(() => {
      const s = (window as any).__ski, X = (window as any).__s02, I = s.input, out: Record<string, unknown> = {};
      const play = (name: string, cmd: () => void, sec: number) => {
        X.home(); let first: string | null = null, t = 0, vmax = 0;
        for (; t < sec; t += s.STEP) { cmd(); s.stepSim(s.STEP); vmax = Math.max(vmax, s.P.vel.length() * 3.6); if (s.chrono && !first) first = s.chrono.p.name + ' à ' + t.toFixed(2) + ' s'; }
        s.clear(); out[name] = { chrono: first, vmax: Math.round(vmax), x: Math.round(s.P.pos.x), z: Math.round(s.P.pos.z) };
      };
      play('tout droit', () => { I.up = true; }, 8);
      play('gauche', () => { I.up = true; I.left = true; }, 8);
      play('droite', () => { I.up = true; I.right = true; }, 8);
      play('immobile', () => {}, 8);
      const pav = X.piste('Pavane'), S = pav.samples, L = X.spawnLift();
      let i0 = 0, bd = 1e9; S.forEach((q: any, i: number) => { const d = Math.hypot(q.x - L.out[0], q.z - L.out[1]); if (d < bd) { bd = d; i0 = i; } });
      const f = X.follower(pav, i0);
      play('pilote Pavane', () => { f(); }, 20);
      (out['pilote Pavane'] as any).from = i0;
      return out;
    });
    console.log(F.name, 'scénarios', JSON.stringify(runs));
    for (const [k, r] of Object.entries(runs)) expect((r as any).chrono, k).toBeNull();

    // critère 14 : depuis le départ, le pilote vise S[7] de Java puis suit la piste ; chrono de Java à la ligne S[9]
    const j = await page.evaluate(() => {
      const s = (window as any).__ski, X = (window as any).__s02, A = (window as any).__auto, J = X.piste('Java'), S = J.samples, g = X.line(J);
      X.home(); let t = 0, phase = 0, f: (() => number) | null = null, got: any = null;
      for (; t < 15 && !got; t += s.STEP) {
        if (!phase) { A.steerTo(S[7].x, S[7].z, 65, 1); if (Math.hypot(S[7].x - s.P.pos.x, S[7].z - s.P.pos.z) < 8) { phase = 1; f = X.follower(J, 7); } } else f!();
        s.stepSim(s.STEP);
        if (s.chrono) { const q = X.sw(g, s.P.pos.x, s.P.pos.z); got = { name: s.chrono.p.name, idx: s.chrono.idx, t: +t.toFixed(2), s: q.s, w: q.w, kmh: Math.round(s.P.vel.length() * 3.6) }; }
      }
      s.clear(); s.chrono && s.chronoAbort('test');
      return got;
    });
    console.log(F.name, 'Java depuis le départ', JSON.stringify(j));
    expect(j).not.toBeNull();
    expect(j.name).toBe('Java');
    expect(j.idx).toBe(9);
    expect(j.t).toBeLessThan(15);
    expect(j.s).toBeGreaterThanOrEqual(0);
    expect(j.s).toBeLessThan(0.5);
    expect(Math.abs(j.w)).toBeLessThanOrEqual(10);
    await expectNoErrors(page);
    await ctx.close();
  });
}

test('chronos : ligne franchie dans le sens de la piste, pas en biais ; repli du départ ; banderole et repère de Java', async ({ browser }) => {
  const { ctx, page } = await open(browser, FORMATS[0]);
  await start(page);
  await pump(page, 2);
  // critère 8 : repli sur L.exit / exitYaw sans L.out calculé
  const c8 = await page.evaluate(() => {
    const s = (window as any).__ski, L = s.SPAWN_LIFT(), a = s.spawnPose({ ...L, out: undefined }), b = s.spawnPose({ ...L, outPass: undefined }), c = s.spawnPose(L);
    return { a, b, c, exit: [L.exit[0], L.exit[1], L.exitYaw], out: [L.out[0], L.out[1], L.outYaw] };
  });
  expect([c8.a.x, c8.a.z, c8.a.yaw]).toEqual(c8.exit);
  expect([c8.b.x, c8.b.z, c8.b.yaw]).toEqual(c8.exit);
  expect([c8.c.x, c8.c.z, c8.c.yaw]).toEqual(c8.out);

  // critère 10 : dans l'ancien disque, 5 m en amont de la ligne, cap à ± 60° du sens de la piste : aucun chrono en 4 s
  const c10 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s02, A = (window as any).__auto, out: any[] = [];
    for (const p of s.chronoPistes()) for (const sg of [1, -1]) {
      const g = X.line(p), x = g.x - g.ux * 5, z = g.z - g.uz * 5, yaw = Math.atan2(g.ux, g.uz) + sg * Math.PI / 3;
      s.chrono && s.chronoAbort('test');
      for (let k = 0; k < 800; k++) s.stepSim(s.STEP);    // délai entre deux chronos écoulé
      s.teleport(x, z, yaw); s.clear();
      // cap tenu à 60° de u, 4,2 m/s (15 km/h) imposés à chaque pas
      let first: string | null = null, vmin = 1e9, cross: any = null, prev = -5;
      for (let t = 0; t < 4; t += s.STEP) {
        if (s.P.state === 'ski') { s.P.yaw = yaw; s.setVel(Math.sin(yaw) * 4.2, s.P.vel.y, Math.cos(yaw) * 4.2); }
        s.stepSim(s.STEP); vmin = Math.min(vmin, Math.hypot(s.P.vel.x, s.P.vel.z) * 3.6);
        const q = X.sw(g, s.P.pos.x, s.P.pos.z); if (prev < 0 && q.s >= 0 && !cross) cross = { w: +q.w.toFixed(1), kmh: +(s.P.vel.length() * 3.6).toFixed(1), state: s.P.state }; prev = q.s;
        if (s.chrono && !first) first = s.chrono.p.name + ' à ' + t.toFixed(2) + ' s';
      }
      s.clear();
      out.push({ p: p.name, sg, chrono: first, vmin: Math.round(vmin), cross, hw: g.hw });
    }
    return out;
  });
  console.log('cap à 60°', JSON.stringify(c10));
  expect(c10.length).toBe(20);
  for (const r of c10) expect(r.chrono, r.p + ' ' + r.sg).toBeNull();
  const java60 = c10.filter((r) => r.p === 'Java');
  // cas Java (s = −5 m, w = 0) : la ligne est bien franchie, en biais, entre les poteaux et à plus de 9 km/h
  for (const r of java60) { expect(r.cross, 'Java ' + r.sg).not.toBeNull(); expect(Math.abs(r.cross.w)).toBeLessThanOrEqual(r.hw); expect(r.cross.kmh).toBeGreaterThan(9); expect(r.cross.state).toBe('ski'); }

  // critères 11 et 13 : posé à S[1], cap S[1] → S[6], puis il avance (tout droit, touche « avancer » seule) ; pour
  // Java, la ligne est après l'épingle : le pilote suit la piste (critère 13). Le chrono part sur la ligne, t = 0, toast.
  // Mesure complémentaire (consignée, non exigée par la fiche) : le pilote qui suit les échantillons sur toutes les pistes.
  const c11 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s02, out: any[] = [];
    for (const mode of ['avance', 'pilote']) for (const p of s.chronoPistes()) {
      const S = p.samples, g = X.line(p), follow = mode === 'pilote' || p.name === 'Java';
      s.chrono && s.chronoAbort('test');
      for (let k = 0; k < 800; k++) s.stepSim(s.STEP);
      document.getElementById('toasts')!.innerHTML = '';
      s.teleport(S[1].x, S[1].z, Math.atan2(S[6].x - S[1].x, S[6].z - S[1].z)); s.clear();
      const f = X.follower(p, 1); let got: any = null, prev = X.sw(g, s.P.pos.x, s.P.pos.z).s, idxBefore = 1, cross: any = null;
      for (let t = 0; t < 40 && !got; t += s.STEP) {
        const idx = f(); if (!follow) { s.clear(); s.input.up = true; }
        s.stepSim(s.STEP);
        const q = X.sw(g, s.P.pos.x, s.P.pos.z);
        if (!cross && prev < 0 && q.s >= 0) { const v = s.P.vel, vh = Math.hypot(v.x, v.z) || 1; cross = { w: +q.w.toFixed(1), kmh: +(v.length() * 3.6).toFixed(1), ang: Math.round(Math.acos((v.x * g.ux + v.z * g.uz) / vh) * 57.3) }; }
        if (s.chrono) got = { mode, p: p.name, name: s.chrono.p.name, idx: s.chrono.idx, t0: s.chrono.t, sPrev: prev, s: q.s, w: q.w, tt: +t.toFixed(2), idxBefore, cross, toast: [...document.querySelectorAll('#toasts .toast b')].map((b) => b.textContent) };
        else idxBefore = Math.max(idxBefore, idx);
        prev = q.s;
      }
      out.push(got || { mode, p: p.name, name: null, idxBefore, cross });
      s.clear();
    }
    s.chrono && s.chronoAbort('test');
    return out;
  });
  console.log('départs depuis S[1]', JSON.stringify(c11.map(({ toast, ...r }: any) => r)));
  // décision du directeur : sur les 10 pistes, le pilote qui suit la piste depuis S[1] déclenche aussi le chrono
  console.log('angles au franchissement (avance / pilote)', JSON.stringify(c11.map((r) => [r.mode, r.p, r.cross && r.cross.ang])));
  expect(c11.length).toBe(20);
  for (const r of c11) {
    expect(r.cross, r.mode + ' ' + r.p).not.toBeNull();
    expect(r.cross.ang, r.mode + ' ' + r.p).toBeLessThanOrEqual(45);
    expect(r.name, r.p).toBe(r.p);
    expect(r.sPrev, r.p).toBeLessThan(0);
    expect(r.s, r.p).toBeGreaterThanOrEqual(0);
    expect(r.s, r.p).toBeLessThanOrEqual(0.5);
    expect(r.t0, r.p).toBe(0);
    expect(r.toast, r.p).toContain('Départ · ' + r.p);
  }
  // la ligne du test est celle du jeu (axe imposé de Puy du Fou compris)
  const same = await page.evaluate(() => { const s = (window as any).__ski, X = (window as any).__s02; return s.chronoPistes().map((p: any) => { const a = s.startLine(p), b = X.line(p); return [p.name, Math.abs(a.ux - b.ux) + Math.abs(a.uz - b.uz) + Math.abs(a.x - b.x) + Math.abs(a.z - b.z) + Math.abs(a.hw - b.hw)]; }); });
  for (const [n, d] of same) expect(d, n).toBeLessThan(1e-9);
  const jv = c11.find((r) => r.p === 'Java');
  expect(jv.idx).toBe(9);                                           // critère 13 : à S[9], par l'épingle
  expect(jv.idxBefore).toBeGreaterThanOrEqual(8);                    // chrono resté null jusqu'à S[8]

  // critère 18 : banderole de Java sur la ligne de S[9], plus à S[3] ; poteaux dégagés
  const c18 = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s02, J = X.piste('Java'), g = X.line(J);
    const dep = s.CHRONO_GATES.filter((q: any) => q.piste === 'Java' && q.label === 'DÉPART'), jo = s.PEOPLE.find((p: any) => p.id === 'joseph');
    const posts = dep.flatMap((q: any) => q.posts.map(([x, z]: number[]) => {
      const obst = Math.min(...s.obstacleList.map((o: any) => Math.hypot(o.x - x, o.z - z) - (o.r || 0)));
      const bld = s.BUILDINGS.filter((b: any) => X.rect(x, z, b.x, b.z, b.rot, b.w, b.d, 2)).length;
      const lift = Math.min(...s.LIFTS.map((L: any) => { const ax = L.b[0], az = L.b[1], dx = L.t[0] - ax, dz = L.t[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) - L.off - 0.7; }));
      return { s: X.sw(g, x, z).s, obst, bld, lift, joseph: Math.hypot(jo.n.x - x, jo.n.z - z) };
    }));
    return { idx: dep.map((q: any) => q.i), posts };
  });
  console.log('banderole de Java', JSON.stringify(c18));
  expect(c18.idx).toEqual([9]);
  expect(c18.posts.length).toBe(2);
  for (const q of c18.posts) {
    expect(Math.abs(q.s)).toBeLessThan(0.5);
    expect(q.obst).toBeGreaterThanOrEqual(2);
    expect(q.bld).toBe(0);
    expect(q.lift).toBeGreaterThanOrEqual(2);
    expect(q.joseph).toBeGreaterThanOrEqual(2);
  }

  // critère 19 : repère « Départ · Java » d'une mission chrono fictive, à S[9]
  const c19 = await page.evaluate(() => {
    const s = (window as any).__ski, R = s.RIDER, keep = R.active, m = { id: '_s02', title: 'Essai', steps: [{ do: 'chrono', piste: 'Java', text: 'Essai' }] };
    s.MISSIONS.push(m); R.active = { id: '_s02', step: 0, time: 0, got: [], visited: [], count: 0, carve: 0 };
    const t = s.missionTargets(); s.MISSIONS.pop(); R.active = keep;
    const S = s.PISTES.find((p: any) => p.name === 'Java').samples;
    return { t, s9: [S[9].x, S[9].z] };
  });
  expect(c19.t.length).toBe(1);
  expect(c19.t[0][2]).toBe('Départ · Java');
  expect(c19.t[0][0]).toBeCloseTo(c19.s9[0], 6);
  expect(c19.t[0][1]).toBeCloseTo(c19.s9[1], 6);
  await expectNoErrors(page);
  await ctx.close();
});

test('Java : référence 61 s, ancien fantôme écarté mais conservé, record intact, nouveau fantôme à S[9]', async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  // sauvegarde : record de Java 70 s (argent), fantôme de Java enregistré avec l'ancienne ligne (it[3] = 0), plus rapide
  const f: number[] = []; for (let k = 0; k < 40; k++) f.push(-1250, 590, 220 + k, 1);
  const it = [null, null, null, 0, ...Array.from({ length: 205 }, (_, k) => +(0.3 * (k + 1)).toFixed(1))];
  const OLD = { n: 213, t: 50, f, it };
  const GH = JSON.stringify({ Java: OLD });
  const RID = JSON.stringify({ xp: 900, stats: { vmax: 20, vert: 1000, powder: 0, pistes: ['Java'], bestTrick: 0, tricks: 0, air: 0, rails: 0, butter: 0, golds: 0 }, tiers: {}, runs: { Java: { best: 70, medal: 1 } }, missions: {}, active: null, legacyLifts: [] });
  await page.goto(new URL('assets/plagne.json', URLS.web).href);
  await page.evaluate(([r, g]) => { localStorage.setItem('valdessapins.rider', r); localStorage.setItem('valdessapins.ghosts', g); }, [RID, GH]);
  await openGame(page, 'web');
  await page.evaluate(AUTOPILOT);
  const a = await page.evaluate(() => {
    const s = (window as any).__ski, J = s.PISTES.find((p: any) => p.name === 'Java'), SL = s.SLALOM.p;
    return { n: J.samples.length, medals: s.medalTimes(J), ghost: s.ghostFor(J), run: s.RIDER.runs.Java, stored: JSON.parse((window as any).__vds.STORE.getItem('valdessapins.ghosts')).Java, slalom: s.ghostFor(SL)?.who ?? null };
  });
  expect(a.n).toBe(213);
  expect(a.medals).toEqual([92, 73, 61]);                     // critère 16
  expect(a.ghost).toBeNull();                                 // critère 17
  expect(a.run).toEqual({ best: 70, medal: 1 });
  expect(a.stored).toEqual(OLD);
  expect(a.slalom).toBe('Bastien, moniteur');                 // le fantôme intégré du slalom reste rejoué
  // une descente de Java par le pilote automatique (celui qui fixe les références) : de la ligne S[9] à l'arrivée
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, J = s.PISTES.find((p: any) => p.name === 'Java');
    const res = (window as any).__auto.runPiste(J, {});
    const g = s.GHOSTS.Java, stored = JSON.parse((window as any).__vds.STORE.getItem('valdessapins.ghosts')).Java;
    return { res, ghostT: g.t, first: g.it.findIndex((v: any) => v !== null && v !== undefined), it9: g.it[9], storedFirst: stored.it.findIndex((v: any) => v !== null && v !== undefined), run: s.RIDER.runs.Java, replay: !!s.ghostFor(J) };
  });
  console.log('Java, pilote', JSON.stringify({ ...r, res: { ok: r.res.ok, t: +r.res.t.toFixed(2), falls: r.res.falls } }));
  expect(r.res.ok).toBe(true);
  // critère 16, mesure de contrôle (décision du directeur après réalisation) : référence 61 s gardée ; le pilote fait
  // moins de 61 s, et le rapport référence / temps du pilote est entre 1,0 et 1,4, comme dans robot.json
  expect(r.ghostT).toBeLessThan(61);
  expect(61 / r.ghostT).toBeGreaterThanOrEqual(1.0);
  expect(61 / r.ghostT).toBeLessThanOrEqual(1.4);
  expect(r.first).toBe(9);                                    // critère 17 : fantôme remplacé (plus lent que l'ancien, 50 s)
  expect(r.it9).toBe(0);
  expect(r.storedFirst).toBe(9);
  expect(r.replay).toBe(true);
  expect(r.run.best).toBeCloseTo(r.ghostT, 0);
  // carnet, onglet des pistes : les nouveaux temps de Java
  const row = await page.evaluate(() => { const s = (window as any).__ski; s.journal(true); (document.querySelector('[data-tab="chronos"]') as HTMLElement).click(); const tr = [...document.querySelectorAll('#jnl tr')].find((t) => t.textContent!.includes('Java')); return tr ? [...tr.querySelectorAll('td')].map((td) => td.textContent) : null; });
  console.log('carnet', JSON.stringify(row));
  expect(row!.slice(2)).toEqual(['1:32.0', '1:13.0', '1:01.0']);
  await expectNoErrors(page);
  await ctx.close();
});

test('arrivées en remontée sur téléphone : caméra hors des gares, aucun chrono en 4 s', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const { ctx, page } = await open(browser, FORMATS[1]);
  await start(page);
  await pump(page, 2);
  const n = await page.evaluate(() => (window as any).__ski.LIFTS.length);
  const rows: any[] = [];
  for (let i = 0; i < n; i++) {
    const r0 = await page.evaluate((i) => {
      const s = (window as any).__ski, L = s.LIFTS[i]; if (L.type === 'tbar') return null;
      s.unlockAll(); s.chrono && s.chronoAbort('test');
      s.teleport(L.board.x, L.board.z, L.yaw); s.clear(); s.queued.add('action'); s.stepSim(s.STEP);
      if (s.P.state !== 'lift') return { name: L.name, why: 'embarquement' };
      s.input.up = true; let t = 0; while (s.P.state === 'lift' && t < 900) { s.stepSim(s.STEP); t += s.STEP; } s.clear();
      return { name: L.name, d: Math.hypot(s.P.pos.x - L.out[0], s.P.pos.z - L.out[1]) };
    }, i);
    if (!r0) continue;
    await pump(page, 12, 1 / 60);
    const v = await page.evaluate(() => {
      const s = (window as any).__ski, X = (window as any).__s02, c = s.camera.position, st = X.station(c.x, c.z, 1), recul = Math.hypot(c.x - s.P.pos.x, c.z - s.P.pos.z);
      let chrono: string | null = s.chrono ? s.chrono.p.name : null;
      for (let t = 0; t < 4 && !chrono; t += s.STEP) { s.stepSim(s.STEP); if (s.chrono) chrono = s.chrono.p.name; }
      return { camStation: st ? st.name : null, recul: +recul.toFixed(2), chrono };
    });
    rows.push({ ...r0, ...v });
  }
  console.log('arrivées (téléphone)', JSON.stringify(rows));
  expect(rows.length).toBeGreaterThan(8);
  for (const r of rows) {
    expect(r.why, r.name).toBeUndefined();
    expect(r.d, r.name).toBeLessThan(3);
    expect(r.camStation, r.name).toBeNull();                 // critère 6
    expect(r.chrono, r.name).toBeNull();                     // critère 12
  }
  await expectNoErrors(page);
  await ctx.close();
});
