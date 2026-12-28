/* S11 : marcher dehors, les skis sur l'épaule (src/game/walk.ts). La simulation est pilotée pas à pas ; seules quelques images sont rendues. */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

const open = async (browser: Browser, touch: boolean): Promise<Page> => {
  const page = await (await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' } : { viewport: { width: 1000, height: 560 }, serviceWorkers: 'block' })).newPage();
  await openGame(page, 'web'); await start(page); return page;
};

for (const [dev, touch] of [['ordinateur', false], ['telephone', true]] as const) {
  test(`critères 1 à 3, 5 et 6 : déchausser, marcher, agir, rechausser (${dev})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await open(browser, touch);
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, P = s.P, out: any = {}, key = (k: string) => { s.queued.add(k); s.step(1); s.skierTick(1 / 60); };
      const vis = () => { const c: string[] = []; s.skier.root.traverse((o: any) => { if (!o.isMesh) return; let q = o, v = true; while (q) { v = v && q.visible; q = q.parent; } if (v) c.push(o.uuid); }); return c.sort(); };
      const n = new s.THREE.Vector3(), pente = (x: number, z: number) => { s.normalAt(x, z, n); return Math.acos(n.y) * 180 / Math.PI; };
      const verte = s.PISTES.find((p: any) => p.name === 'Pavane') || s.PISTES.find((p: any) => p.lvl === 'verte' && !p.hidden);
      let plat = verte.samples[5]; for (const p of s.PISTES) if (!p.hidden && p.lvl !== 'park') for (const q of p.samples.slice(4, -8)) if (s.snowAt(q.x, q.z) === 0 && pente(q.x, q.z) < pente(plat.x, plat.z)) plat = q;
      let raide: any = null; for (const p of s.PISTES) if (!p.hidden) for (const q of p.samples) if (!raide && s.snowAt(q.x, q.z) === 0 && pente(q.x, q.z) > 17 && pente(q.x, q.z) < 24) raide = q;
      out.pentes = [pente(plat.x, plat.z), pente(raide.x, raide.z)];
      // 1. aller-retour
      s.teleport(plat.x, plat.z, 1); s.clear(); s.step(5); s.skierTick(1 / 60); const v0 = vis();
      key('walk'); const v1 = vis(); out.etat = P.state; out.porte = [s.CARRY.on, s.CARRY.g.visible];
      // formes, pas marques : les blocs de fixation et les débords de semelle ne restent pas au pied : rien au-delà de la coque (− 14 à + 18,5 cm) ; la chaussure y est entière
      const long = (c: any) => { c.geometry.computeBoundingBox(); const b = c.geometry.boundingBox, k = c.scale.z; return [b.min.z * k + c.position.z, b.max.z * k + c.position.z, b.max.y + c.position.y]; };
      const auPied = () => s.skier.feet.map((f: any) => f.g.children.filter((c: any) => c.visible).map(long)); const pied = auPied();
      out.piedsNus = pied.every((L: any) => L.length && L.every(([a, b]: number[]) => a > -0.14 && b < 0.185) && Math.max(...L.map((q: any) => q[2])) > 0.3);
      out.portees = s.CARRY.g.children.map((g: any) => g.children.length);
      key('walk'); s.skierTick(1 / 60); const v2 = vis(); out.retour = [P.state, v0.join() === v2.join(), v1.length - v0.length];
      // 2. refus
      s.teleport(plat.x, plat.z, 1); P.vel.set(Math.sin(1) * 5, 0, Math.cos(1) * 5); key('walk'); out.vite = P.state;
      s.teleport(plat.x, plat.z, 1); P.state = 'air'; P.air = null; P.pos.y += 3; s.queued.add('walk'); try { s.step(1); } catch { /* vol sans figure */ } out.air = P.state;
      // 3. vitesses et arrêt sur une pente
      const marche = (grab: boolean) => { let best = 0; for (let a = 0; a < 8; a++) { s.teleport(plat.x, plat.z, a * Math.PI / 4); s.clear(); key('walk'); s.input.up = true; s.input.grab = grab; s.step(180); const x = P.pos.x, z = P.pos.z; s.step(60); best = Math.max(best, Math.hypot(P.pos.x - x, P.pos.z - z) / (60 * s.STEP)); } s.clear(); return best; };
      out.v = [marche(false), marche(true)];
      s.teleport(raide.x, raide.z, 0.3); key('walk'); s.step(120); { const x = P.pos.x, z = P.pos.z; s.step(Math.round(5 / s.STEP)); out.derive = Math.hypot(P.pos.x - x, P.pos.z - z); }
      // 6. rechausser sur la pente
      { const x = P.pos.x, z = P.pos.z; key('walk'); s.step(Math.round(3 / s.STEP)); out.rechausse = [P.state, Math.hypot(P.pos.x - x, P.pos.z - z)]; }
      // 5. remontée
      s.unlockAll?.(); const L = s.SPAWN_LIFT(); s.teleport(L.board.x, L.board.z, L.yaw); key('walk'); s.step(100); s.queued.add('action'); s.step(1); out.embarque = P.state; s.skierTick(1 / 60); out.epaule = s.CARRY.on;
      s.input.up = true; let t = 0; while (P.state === 'lift' && t++ < 60000) s.step(1); s.clear(); out.haut = P.state;
      // motoneige à pied, puis descente
      s.teleport(plat.x, plat.z, 1); key('walk'); key('sled'); out.moto = [P.state, s.CARRY.g.visible]; out.motoPied = JSON.stringify(auPied()) === JSON.stringify(pied); key('sled'); s.skierTick(1 / 60); out.descendu = [P.state, vis().join() === v0.join()];
      // chrono et retour
      key('walk'); key('respawn'); out.R = P.state;
      return out;
    });
    console.log(dev, JSON.stringify(r));
    expect(r.etat).toBe('walk'); expect(r.porte).toEqual([true, true]); expect(r.piedsNus).toBe(true); expect(r.portees).toEqual([3, 3]); expect(r.motoPied).toBe(true);
    expect(r.retour).toEqual(['ski', true, 0]);
    expect(r.vite).toBe('ski'); expect(r.air).not.toBe('walk');
    expect(r.v[0]).toBeGreaterThan(1.62); expect(r.v[0]).toBeLessThan(1.98); expect(r.v[1]).toBeGreaterThan(3.6); expect(r.v[1]).toBeLessThan(4.4);
    expect(r.derive).toBeLessThan(0.01); expect(r.rechausse[0]).toBe('ski'); expect(r.rechausse[1]).toBeLessThan(0.5);
    expect(r.embarque).toBe('lift'); expect(r.epaule).toBe(false); expect(r.haut).toBe('ski');
    expect(r.moto).toEqual(['sled', false]); expect(r.descendu).toEqual(['ski', true]); expect(r.R).toBe('ski');
    // 5. porte : entrer et ressortir à pied, au clavier puis par l'état du jeu
    await page.evaluate(() => { const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type !== 'poste'); s.teleport(d.ax, d.az, d.yaw + Math.PI); s.queued.add('walk'); s.step(100); });
    await page.evaluate(() => { const s = (window as any).__ski; s.queued.add('action'); s.step(1); }); await pump(page, 2);
    expect(await page.evaluate(() => [(window as any).__ski.INSIDE.open, (window as any).__ski.P.state])).toEqual([true, 'walk']);
    await page.evaluate(() => (window as any).__ski.exitInterior()); await pump(page, 2);
    expect(await page.evaluate(() => [(window as any).__ski.INSIDE.open, (window as any).__ski.P.state, (window as any).__ski.CARRY.g.visible])).toEqual([false, 'walk', true]);
    await expectNoErrors(page);
  });

  test(`critères 4 et 7 : course contre les obstacles, appuis et prise (${dev})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await open(browser, touch);
    const r = await page.evaluate(() => {
      const s = (window as any).__ski, P = s.P, out: any = { chutes: 0, dedans: 0, essais: 0, pas: 0 };
      // 4. course droit sur 30 arbres, 30 portes (façades), 30 voitures
      const cibles: number[][] = [];
      for (let i = 0; i < 30; i++) { const t = Math.floor(s.trees.x.length * i / 30); cibles.push([s.trees.x[t], s.trees.z[t]]); const d = s.DOORS[Math.floor(s.DOORS.length * i / 30)]; cibles.push([d.x, d.z]); const c = s.CARS.list[Math.floor(s.CARS.list.length * i / 30)]; cibles.push([c.x, c.z]); }
      cibles.forEach(([x, z], i) => {
        const a = i * 2.4; s.teleport(x - Math.sin(a) * 4, z - Math.cos(a) * 4, a); s.clear(); s.queued.add('walk'); s.input.up = true; s.input.grab = true; s.step(80); out.essais++;
        for (let k = 0; k < 240; k++) { s.step(1); out.pas++; if (P.state !== 'walk') out.chutes++; if (s.carHit(P.pos.x, P.pos.z, 0) && P.pos.y < s.H(P.pos.x, P.pos.z) + 0.5) out.dedans++; if (s.addedHit(P.pos.x, P.pos.z, 0)) { out.dedans++; out.ou = ['ajout', i, k, P.pos.x, P.pos.z]; } const o = s.obstacleList.find((o: any) => Math.hypot(o.x - P.pos.x, o.z - P.pos.z) < o.r - 0.05); if (o) { out.dedans++; out.ou = ['obstacle', i, k, o.r, Math.hypot(o.x - P.pos.x, o.z - P.pos.z), s.obstacleList.filter((q: any) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + q.r).length]; } }
      });
      s.clear();
      // 7. pied d'appui et main sur les skis, en marchant puis en courant
      const v = () => new s.THREE.Vector3(), q = s.PISTES.find((p: any) => p.lvl === 'verte' && !p.hidden).samples[30]; out.glisse = []; out.main = [];
      for (const run of [false, true]) {
        s.teleport(q.x, q.z, 1.1); s.clear(); s.queued.add('walk'); s.input.up = true; s.input.grab = run; for (let i = 0; i < 90; i++) { s.step(2); s.skierTick(1 / 60); }
        const ap: any = [null, null]; let max = 0, main = 0;
        for (let i = 0; i < 150; i++) {
          s.step(2); s.skierTick(1 / 60); s.skier.root.updateMatrixWorld(true);
          s.skier.feet.forEach((f: any, k: number) => { const p = v().applyMatrix4(f.g.matrixWorld), duty = run ? 0.42 : 0.62, c = ((P.walk.ph + (k ? 0.5 : 0)) % 1 + 1) % 1, on = c > 0.12 && c < duty - 0.05; if (on) { ap[k] = ap[k] || p.clone(); max = Math.max(max, Math.hypot(p.x - ap[k].x, p.z - ap[k].z)); } else ap[k] = null; });
          const g = s.CARRY.g, A = s.CARRY.right, h = v().set(0, -0.055, 0).applyMatrix4(A.hand.matrixWorld), L = g.worldToLocal(h.clone()); main = Math.max(main, Math.hypot(Math.max(0, Math.abs(L.x) - 0.02), Math.max(0, Math.abs(L.y) - 0.05)));
        }
        out.glisse.push(+max.toFixed(3)); out.main.push(+main.toFixed(3));
      }
      return out;
    });
    console.log(dev, JSON.stringify(r));
    expect(r.chutes).toBe(0); expect(r.dedans).toBe(0);
    for (const g of r.glisse) expect(g).toBeLessThan(0.06); for (const m of r.main) expect(m).toBeLessThan(0.06);
    await expectNoErrors(page);
  });
}

test('critères 8 et 9 : commandes au doigt, chevauchements, appels de dessin', async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await open(browser, true);
  const infos = () => page.evaluate(() => { const s = (window as any).__ski, i = s.renderInfo(); return i.calls; });
  await page.evaluate(() => { const s = (window as any).__ski; s.teleport(-420, -336, 1.2); for (let i = 0; i < 260; i++) s.step(1); s.skierTick(1 / 60); }); await pump(page, 12);
  expect(await page.locator('#bCtx').innerText()).toMatch(/marcher/i);
  const ski = await infos();
  await page.locator('#bCtx').dispatchEvent('pointerdown'); await page.evaluate(() => { const s = (window as any).__ski; s.step(100); s.skierTick(1 / 60); }); await pump(page, 12);
  expect(await page.evaluate(() => (window as any).__ski.P.state)).toBe('walk');
  const pied = await infos(); console.log('appels', ski, pied); expect(pied).toBeLessThanOrEqual(ski + 6);
  expect(await page.locator('#bGrab').innerText()).toMatch(/courir/i); expect(await page.locator('#bJump').innerText()).toMatch(/skis/i);
  const boites = await page.evaluate(() => ['#util', '#joy', '#bGrab', '#bJump', '#miniWrap'].map((q) => { const b = document.querySelector(q)!.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }));
  for (let i = 0; i < boites.length; i++) { expect(boites[i][0]).toBeGreaterThanOrEqual(0); expect(boites[i][2]).toBeLessThanOrEqual(844); expect(boites[i][3]).toBeLessThanOrEqual(390); for (let j = 0; j < i; j++) { const [a, b] = [boites[i], boites[j]]; if (!(i === 3 && j === 2)) expect(Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0, `${i}-${j}`).toBe(false); } }
  await page.locator('#bJump').dispatchEvent('pointerdown', { pointerId: 5 }); await page.evaluate(() => { const s = (window as any).__ski; s.step(5); s.skierTick(1 / 60); }); await pump(page, 8);
  expect(await page.evaluate(() => (window as any).__ski.P.state)).toBe('ski'); expect(await page.locator('#bJump').innerText()).toMatch(/saut/i);
  // ailleurs qu'en station : « Plus », puis « À pied » ; le menu se referme
  await page.locator('#moreBtn').dispatchEvent('click'); await page.locator('[data-u="walk"]').dispatchEvent('click'); await page.evaluate(() => (window as any).__ski.step(2));
  expect(await page.evaluate(() => [(window as any).__ski.P.state, (document.querySelector('#more') as HTMLElement).hidden])).toEqual(['walk', true]);
  await expectNoErrors(page);
});
