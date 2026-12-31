/* T16 : entrer dans les bâtiments.
   - Portes : plus de 250, de chaque sorte (immeubles, chalets, commerces, postes de contrôle) ; seuil libre, hors des
     bâtiments, à plus de 4 m de tout point d'embarquement (E y fait toujours monter) et de 3 m des arrivées ; porte posée
     sur la neige. Les refus sont listés par raison.
   - Chaque porte : la pièce se construit, le point d'apparition est libre, la sortie (et le pupitre ou le comptoir) est
     atteignable à pied ; variété : types, dimensions et aménagements différents.
   - Entrée par E, sortie par Échap : le monde est figé à l'intérieur (remontées, horloge) ; on ne traverse ni murs ni
     meubles (5 s contre un mur) ; en sortant, sur le seuil, tourné vers l'extérieur, à l'arrêt, même heure.
   - Poste de contrôle : arrêt (les véhicules ne bougent plus, on ne peut plus monter), puis remise en marche.
   - Rendu : aucune erreur de shader, appels de dessin bornés, temps d'entrée relevés. */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('intérieurs : portes, pièces, entrée et sortie, poste de contrôle', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  await openGame(page, 'web');
  await page.evaluate(() => (window as any).__ski.quality('medium'));
  await start(page);
  await pump(page, 2);
  await page.evaluate(() => { const s = (window as any).__ski; s.INSIDE.quiet = true; s.setPlayHour(10); });

  // ---- registre des portes ----
  const reg = await page.evaluate(() => {
    const s = (window as any).__ski, D = s.DOORS, kinds: any = {}, bad: string[] = [];
    const inRect = (px: number, pz: number, b: any, m: number) => { const dx = px - b.x, dz = pz - b.z, c = Math.cos(b.rot), sn = Math.sin(b.rot); return Math.abs(dx * c - dz * sn) < b.w / 2 + m && Math.abs(dx * sn + dz * c) < b.d / 2 + m; };
    let minBoard = 1e9, minOut = 1e9;
    for (const d of D) {
      kinds[d.kind] = (kinds[d.kind] || 0) + 1;
      for (const L of s.LIFTS) { minBoard = Math.min(minBoard, Math.hypot(L.board.x - d.ax, L.board.z - d.az)); for (const q of [L.out, L.exit]) if (q) minOut = Math.min(minOut, Math.hypot(q[0] - d.ax, q[1] - d.az)); }
      if (s.BUILDINGS.some((b: any) => inRect(d.ax, d.az, b, 0.25))) bad.push('seuil dans un bâtiment : ' + d.id);
      if (Math.abs(s.H(d.x, d.z) - d.y) > 0.8) bad.push('porte hors sol : ' + d.id + ' ' + (s.H(d.x, d.z) - d.y).toFixed(2));
    }
    // les portes sont dessinées : un appel de dessin de plus quand le maillage est visible, devant une porte
    const d0 = D[0]; s.teleport(d0.ax + d0.nx * 4, d0.az + d0.nz * 4, d0.yaw + Math.PI); s.camNow(); s.nearNow();
    const m = s.DOORS_STATS.mesh, on = s.renderInfo().calls; m.visible = false; const off = s.renderInfo().calls; m.visible = true;
    const atBoard = s.LIFTS.map((L: any) => { s.teleport(L.board.x, L.board.z, L.yaw); return s.nearDoor() ? L.name : null; }).filter(Boolean);
    const liftsWith = s.LIFTS.filter((L: any) => D.some((d: any) => d.L === L)).length;
    return { drawn: on - off, n: D.length, kinds, types: s.DOORS_STATS.byType, refused: s.DOORS_STATS.refused, ms: s.DOORS_STATS.ms, minBoard, minOut, bad, atBoard, liftsWith, nLifts: s.LIFTS.length };
  });
  console.log('portes', JSON.stringify(reg));
  expect(reg.drawn).toBe(1);
  expect(reg.n).toBeGreaterThan(250);
  expect(reg.kinds.home).toBeGreaterThan(120); expect(reg.kinds.shop).toBeGreaterThan(60); expect(reg.kinds.chalet).toBeGreaterThan(10); expect(reg.kinds.control).toBeGreaterThan(28);
  expect(reg.minBoard).toBeGreaterThan(4); expect(reg.minOut).toBeGreaterThan(3);
  expect(reg.bad).toEqual([]); expect(reg.atBoard).toEqual([]);
  expect(reg.liftsWith).toBeGreaterThanOrEqual(reg.nLifts - 1);

  // ---- toutes les pièces ----
  const rooms = await page.evaluate(() => {
    const s = (window as any).__ski, out: any = { fail: [] as string[], types: {} as any, sigs: new Set<string>(), reachMin: 1, n: 0 };
    for (const d of s.DOORS) {
      const r = s.checkRoom(d); out.n++;
      out.types[r.type] = (out.types[r.type] || 0) + 1; out.sigs.add(r.sig); out.reachMin = Math.min(out.reachMin, r.reach);
      if (!r.spawnFree) out.fail.push(d.id + ' ' + r.type + ' : apparition dans un meuble');
      for (const a of r.acts) if (!a.ok) out.fail.push(d.id + ' ' + r.type + ' : ' + a.key + ' hors d\'atteinte');
      if (r.reach < 0.45) out.fail.push(d.id + ' ' + r.type + ' : sol accessible ' + r.reach.toFixed(2));
      if ((r.type === 'control' || r.type === 'controlG') && (!r.acts.some((a: any) => a.key === 'console') || r.screens < 2)) out.fail.push(d.id + ' : pupitre incomplet');
    }
    return { n: out.n, types: out.types, variants: out.sigs.size, reachMin: +out.reachMin.toFixed(2), fail: out.fail.slice(0, 20), nFail: out.fail.length };
  });
  console.log('pièces', JSON.stringify(rooms));
  expect(rooms.nFail, rooms.fail.join(' / ')).toBe(0);
  expect(Object.keys(rooms.types).length).toBeGreaterThanOrEqual(12);
  expect(rooms.variants).toBeGreaterThan(150);

  // ---- entrée, marche, murs, sortie : un exemple de chaque type ----
  const types = ['studio', 'apt', 'hall', 'skiroom', 'chalet', 'control', 'controlG', 'skishop', 'food', 'bar', 'boutique', 'office'];
  const rows: any[] = [];
  for (const t of types) {
    await page.evaluate((t) => { const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === t); s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.step(1); }, t);
    await pump(page, 2, 0.06);   // l'invite du HUD est mise à jour tous les dixièmes de seconde
    const r = await page.evaluate((t) => {
      const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === t), now = (window as any).__realNow || (() => performance.now());
      const hud = document.getElementById('prompt')!.textContent;
      const L0 = s.LIFTS[0].phase, c0 = s.clock, t0 = now();
      s.queued.add('action'); s.stepSim(s.STEP);
      return { t, id: d.id, open: s.INSIDE.open, enterMs: Math.round(now() - t0), stats: s.INSIDE.stats, L0, c0, near: !!s.nearDoor() || s.INSIDE.open, hud };
    }, t);
    const t1 = await page.evaluate(() => ((window as any).__realNow || (() => performance.now()))());
    await pump(page, 2, 0.06);
    const inside = await page.evaluate((r) => {
      const s = (window as any).__ski, I = s.INSIDE, R = I.room, calls = s.interiorCalls();
      // le monde est figé : remontée et horloge
      const frozen = s.LIFTS[0].phase === r.L0 && s.clock === r.c0;
      // 5 s contre le mur d'en face (et en tournant un peu), puis à reculons
      const prompt = document.getElementById('prompt')!.textContent;
      s.clear(); s.input.up = true; s.interiorTick(300, 1 / 60); s.input.up = false; s.input.left = true; s.interiorTick(40, 1 / 60); s.input.left = false; s.input.up = true; s.interiorTick(240, 1 / 60); s.clear();
      const inRoom = Math.abs(I.x) < R.W / 2 && Math.abs(I.z) < R.D / 2, notIn = R.free(I.x, I.z, 0.2);
      return { frozen, inRoom, notIn, calls, prompt, W: R.W, D: R.D };
    }, r);
    const t2 = await page.evaluate(() => ((window as any).__realNow || (() => performance.now()))());
    await page.keyboard.press('Escape');   // relevé tout de suite : à l'image suivante, la glisse reprend (pente du seuil)
    const out = await page.evaluate((id) => {
      const s = (window as any).__ski, d = s.DOORS[id], P = s.P;
      return { openAfter: s.INSIDE.open, d: Math.hypot(P.pos.x - d.ax, P.pos.z - d.az), dy: Math.abs(P.pos.y - s.H(P.pos.x, P.pos.z)), yaw: Math.abs(Math.atan2(Math.sin(P.yaw - d.yaw), Math.cos(P.yaw - d.yaw))), v: P.vel.length(), state: P.state, hour: s.SKY.hour, again: !!s.nearDoor() && s.nearDoor().door.id === id };
    }, r.id);
    rows.push({ ...r, ...inside, ...out, firstFramesMs: Math.round(t2 - t1) });
  }
  console.log('entrées', JSON.stringify(rows.map((x) => ({ t: x.t, enter: x.enterMs, calls: x.calls, frames: x.firstFramesMs, stats: x.stats, frozen: x.frozen, inRoom: x.inRoom, notIn: x.notIn, d: +x.d.toFixed(2), yaw: +x.yaw.toFixed(3), again: x.again, hud: x.hud, prompt: x.prompt }))));
  for (const x of rows) {
    expect(x.hud, x.t).toContain('Entrer');
    expect(x.open, x.t).toBe(true);
    expect(x.frozen, x.t).toBe(true);
    expect(x.inRoom && x.notIn, x.t).toBe(true);
    expect(x.prompt, x.t).toMatch(/Sortir|Marcher/);
    expect(x.openAfter === false && x.state === 'ski', x.t).toBe(true);
    expect(x.d, x.t).toBeLessThan(0.05); expect(x.dy, x.t).toBeLessThan(0.05);
    expect(x.yaw, x.t).toBeLessThan(1e-6); expect(x.v, x.t).toBe(0); expect(x.hour, x.t).toBe(10);
    expect(x.again, x.t).toBe(true);
    expect(x.stats.meshes, x.t).toBeLessThan(40); expect(x.calls, x.t).toBeLessThan(60);
  }

  // ---- poste de contrôle : arrêt et remise en marche ----
  const ctl = await page.evaluate(() => {
    const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === 'control' && q.L.type === 'chair'), L = d.L;
    s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.step(1); s.enterDoor(d);
    const I = s.INSIDE, a = I.room.acts.find((q: any) => q.key === 'console');
    I.x = a.x; I.z = a.z + 0.3; I.yaw = Math.PI; s.interiorTick(1);
    const label0 = I.near && (typeof I.near.label === 'function' ? I.near.label() : I.near.label);
    s.queued.add('action'); s.interiorTick(1);
    const stopped = L.stopped, label1 = I.near && I.near.label();
    s.exitInterior();
    const p0 = L.phase; s.crowdTick(2); const still = L.phase === p0;
    s.teleport(L.board.x, L.board.z, L.yaw); s.clear(); s.queued.add('action'); s.stepSim(s.STEP); const refused = s.P.state === 'ski';
    const prompt = (s.stackHud(), document.getElementById('prompt')!.textContent);
    s.toggleLift(L); s.crowdTick(2); const moves = L.phase > p0;
    s.teleport(L.board.x, L.board.z, L.yaw); s.clear(); s.queued.add('action'); s.stepSim(s.STEP); const boards = s.P.state === 'lift';
    s.teleport(d.ax, d.az, d.yaw); s.clear();
    return { name: L.name, label0, label1, stopped, still, refused, moves, boards, prompt };
  });
  console.log('poste', JSON.stringify(ctl));
  expect(ctl.label0).toBe('Arrêter la remontée'); expect(ctl.stopped).toBe(true); expect(ctl.label1).toBe('Relancer la remontée');
  expect(ctl.still).toBe(true); expect(ctl.refused).toBe(true); expect(ctl.moves).toBe(true); expect(ctl.boards).toBe(true);

  // ---- commerce : E au comptoir appelle le commerçant (dialogue), on reste dans la boutique ----
  const shop = await page.evaluate(() => {
    const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.kind === 'shop' && s.shopPerson(q)); if (!d) return null;
    s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.step(1); s.enterDoor(d);
    const I = s.INSIDE, a = I.room.acts.find((q: any) => q.key === 'talk'); I.x = a.x; I.z = a.z; s.interiorTick(1);
    const near = I.near && I.near.key; s.queued.add('action'); s.interiorTick(1);
    const dlg = !document.getElementById('dlg')!.hidden, text = document.getElementById('dlg')!.textContent!.slice(0, 80);
    s.closeUi(); s.interiorTick(2); const still = I.open; s.exitInterior();
    return { door: s.doorName(d), person: s.shopPerson(d).name, role: s.shopPerson(d).role, near, dlg, text, still };
  });
  console.log('comptoir', JSON.stringify(shop));
  expect(shop).not.toBeNull(); expect(shop!.near).toBe('talk'); expect(shop!.dlg && shop!.text.includes(shop!.person)).toBe(true); expect(shop!.dlg).toBe(true); expect(shop!.still).toBe(true);

  // ---- nuit : lampes allumées, pas d'erreur ----
  const night = await page.evaluate(() => {
    const s = (window as any).__ski; s.setPlayHour(21); const d = s.DOORS.find((q: any) => q.type === 'chalet');
    s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.step(1); s.enterDoor(d);
    const IS = s.INSIDE.IS, on = IS.pts.filter((l: any) => l.intensity > 0).length, rect = IS.rect.intensity, blue = IS.rect.color.b > 2 * IS.rect.color.r, cast = IS.pts.filter((l: any) => l.castShadow).length; s.interiorTick(10);
    const fire = s.INSIDE.room.fires.length; s.exitInterior(); s.setPlayHour(10);
    return { on, rect, blue, cast, fire, programs: s.programs() };
  });
  console.log('nuit', JSON.stringify(night));
  // S06 : le chalet a cinq lampes (le feu et quatre appoints) au lieu de trois, dont une seule porte des ombres (le feu) ;
  // la fenêtre, éteinte avant S06, laisse entrer la nuit : une lueur bleue, faible (de jour, elle vaut plusieurs unités)
  expect(night.on).toBe(5); expect(night.cast).toBe(1); expect(night.fire).toBe(1);
  expect(night.blue).toBe(true); expect(night.rect).toBeGreaterThan(0); expect(night.rect).toBeLessThanOrEqual(0.5);
  await expectNoErrors(page);
});
