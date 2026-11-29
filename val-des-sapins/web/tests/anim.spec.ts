/* T11 : pieds sur le relief (IK), bassin compensé, couches additives, transitions. Avant / après mesurés sur les mêmes
   images : à chaque image, la pose est mesurée juste avant la correction (c'est l'animation d'avant T11, ce que
   vérifie la première partie en coupant l'IK) puis après.
   - snowpark en schuss (tremplins, transitions) : écart entre la semelle (et la spatule, le talon) et la neige, à la
     profondeur voulue près (enfoncement en poudreuse, où seule la semelle compte : la spatule y flotte) ;
   - planté de bâton sur piste damée : jambes à 90 % au sommet de l'allègement, même geste d'épaule ;
   - jamais une jambe tendue au-delà de 99,5 % ;
   - couche additive « regard » : la tête tourne vers l'intérieur du virage ;
   - fin de chute : plus de saut du corps entre la chute et la position debout.
   L'animation ne touche pas la simulation (robot, slalom identiques). */
import { test, expect } from '@playwright/test';
import { openGame, start, pump, expectNoErrors } from './helpers';

test('animation : pieds sur le relief, planté à 90 %, épaules, transitions', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await openGame(page, 'web');
  await start(page);
  await pump(page, 2);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, A = s.ANIM, mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), abs = (a: number[]) => a.map(Math.abs);
    const park = s.PISTES.find((x: any) => x.name === 'Snowpark') || s.PISTES.find((x: any) => x.lvl === 'park'), pa = park.samples[3], pb = park.samples[7];
    const goPark = () => { s.animReset(); s.teleport(pa.x, pa.z, Math.atan2(pb.x - pa.x, pb.z - pa.z)); s.skierTick(1 / 60); s.camSettle(); s.clear(); s.input.up = true; };   // réceptions comme en jeu
    // 0. la mesure « avant » est bien l'animation d'avant T11 : IK coupé, puis IK actif, même départ, mêmes images
    const ref: number[][] = [], raw: number[][] = [];
    A.probe = true;
    for (const ik of [false, true]) {
      A.ik = ik; goPark();
      for (let k = 0; k < 240; k++) { s.step(2); s.skierTick(1 / 60); if (k < 20 || s.P.state !== 'ski' || s.P.air) continue;
        const m = ik ? (A.raw || s.measureFeet()) : s.measureFeet(); (ik ? raw : ref).push([...m.sole, ...m.tip, ...m.ext]); }
      s.clear();
    }
    let same = ref.length === raw.length ? 0 : 1e9, sameExt = same;   // pieds (semelle, spatule) puis jambes
    for (let i = 0; i < Math.min(ref.length, raw.length); i++) for (let j = 0; j < ref[i].length; j++) { const e = Math.abs(ref[i][j] - raw[i][j]); if (j < 4) same = Math.max(same, e); else sameExt = Math.max(sameExt, e); }
    A.ik = true;
    // 1. snowpark : tremplins et transitions (le secteur n'a pas de champ de bosses) ; en l'air, rien n'est compté ;
    //    au pas de patineur, le pied levé exprès est mesuré par rapport à sa levée
    const B = { sole: [] as number[], tip: [] as number[], ext: [] as number[] }, F = { sole: [] as number[], tip: [] as number[], ext: [] as number[] };
    let liftN = 0, liftErr = 0, liftIn = 0, liftCom = 0;   // pied levé (pas de patineur) : hauteur réelle au-dessus de la neige
    goPark();
    for (let k = 0; k < 900; k++) {
      s.step(2); s.skierTick(1 / 60); if (k < 20 || s.P.state !== 'ski' || s.P.air) continue;
      const m = s.measureFeet(), b = A.raw || m;
      B.sole.push(...abs(b.sole)); B.ext.push(...b.ext); F.sole.push(...abs(m.sole)); F.ext.push(...m.ext);
      m.lift.forEach((L: number, i: number) => { if (L > 0.03) { liftN++; liftErr = Math.max(liftErr, Math.abs(-m.soleAbs[i] - L)); if (m.soleAbs[i] > 0) liftIn++; liftCom = Math.max(liftCom, Math.abs(A.common)); } });
      if (!m.powder) { B.tip.push(...abs(b.tip), ...abs(b.tail)); F.tip.push(...abs(m.tip), ...abs(m.tail)); }   // en poudreuse, la spatule flotte
    }
    s.clear();
    // 2. planté de bâton : virages alternés depuis une piste bleue (elle finit en poudreuse, en bordure) ; sommet de
    //    l'allègement (t entre 0,15 et 0,40)
    const q = s.PISTES.filter((x: any) => x.real && x.lvl === 'bleue' && x.samples && x.samples.length > 80)[0], c = q.samples[Math.floor(q.samples.length * 0.4)], d = q.samples[Math.floor(q.samples.length * 0.4) + 4];
    const hd = Math.atan2(d.x - c.x, d.z - c.z); s.animReset(); s.teleport(c.x, c.z, hd); s.skierTick(1 / 60); s.camSettle(); s.clear(); s.setVel(Math.sin(hd) * 10, 0, Math.cos(hd) * 10);
    const riseB: number[] = [], riseF: number[] = [], shB: number[] = [], shF: number[] = [], angB: number[] = [], angF: number[] = [], TB: number[] = [], TF: number[] = [], com: number[] = [], shift: number[] = [], extB: number[] = [], extF: number[] = []; let plants = 0, lastT = 1, lookN = 0, lookIn = 0, lookMax = 0;
    for (let k = 0; k < 600; k++) {
      const phase = Math.floor(k / 70) % 2; s.input.left = phase === 0; s.input.right = phase === 1;
      s.step(2); s.skierTick(1 / 60);
      const t = s.plant.t; if (t < lastT) plants++; lastT = t;
      if (s.P.state !== 'ski' || s.P.air) continue;
      const m = s.measureFeet(), b = A.raw || m; extB.push(...b.ext); extF.push(...m.ext); TB.push(...abs(b.sole), ...(m.powder ? [] : [...abs(b.tip), ...abs(b.tail)])); TF.push(...abs(m.sole), ...(m.powder ? [] : [...abs(m.tip), ...abs(m.tail)])); com.push(A.common); if (Math.abs(A.look) > 0.03) { lookN++; if (Math.sign(A.look) === Math.sign(s.P.yawRate)) lookIn++; } lookMax = Math.max(lookMax, Math.abs(A.look));
      if (t > 0.15 && t < 0.4) { riseB.push(Math.max(...b.ext)); riseF.push(Math.max(...m.ext)); shB.push(mean(b.shoulder)); shF.push(mean(m.shoulder)); shift.push(A.common - A.lowered); }
      if (t < 0.45) { angB.push(Math.min(...b.shAng)); angF.push(Math.min(...m.shAng)); }   // épaule du bras qui plante
    }
    s.clear();
    // 3. fin de chute : le corps passe de la neige (chute) à la position debout. Avant T11, il sautait d'un coup ;
    //    désormais l'écart s'efface en ~0,3 s. Saut mesuré : déplacement du corps d'une image moins celui du skieur
    const fall = (layers: boolean) => {
      A.layers = layers; s.animReset(); s.teleport(c.x, c.z, hd); s.clear(); s.step(30); s.skierTick(1 / 60); s.camSettle(); s.crash('test');
      let prev = null as any, jump = 0, up = 0, settle = 0;
      for (let k = 0; k < 240; k++) {
        s.step(2); s.skierTick(1 / 60);
        const m = s.measureFeet(), p = [s.P.pos.x, s.P.pos.y, s.P.pos.z];
        if (prev) { const j = Math.hypot(m.root[0] - prev.r[0] - (p[0] - prev.p[0]), m.root[1] - prev.r[1] - (p[1] - prev.p[1]), m.root[2] - prev.r[2] - (p[2] - prev.p[2])); jump = Math.max(jump, j); if (s.P.state === 'ski') { up++; if (j > 0.01) settle = up; } }
        prev = { r: m.root, p };
      }
      A.layers = true; return { jump, settle: settle / 60 };
    };
    const fallB = fall(false), fallF = fall(true);
    s.clear(); A.probe = false;
    const sum = (X: any, rise: number[], sh: number[], ext: number[], ang: number[]) => ({ worst: Math.max(...X.sole), sole: mean(X.sole), tipWorst: Math.max(...X.tip), tips: mean(X.tip), extMax: Math.max(...X.ext, ...ext), rise: mean(rise), riseMax: Math.max(...rise), shoulder: mean(sh), shAng: mean(ang), shAngMin: Math.min(...ang) });
    return { lifted: { n: liftN, err: liftErr, inSnow: liftIn, common: liftCom }, look: { n: lookN, inTurn: lookIn / Math.max(1, lookN), max: lookMax }, fallB, fallF, sameExt, turns: { before: [Math.max(...TB), mean(TB)], after: [Math.max(...TF), mean(TF)], common: mean(com), shift: mean(shift) }, same, n: [ref.length, F.sole.length / 2, riseF.length], plants, before: sum(B, riseB, shB, extB, angB), after: sum(F, riseF, shF, extF, angF) };
  });
  console.log('IK coupé = mesure avant correction, écart max pieds', r.same, 'jambes', r.sameExt, 'images', JSON.stringify(r.n), 'plantés', r.plants);
  console.log('virages (pire, moyenne)', JSON.stringify(r.turns));
  console.log('fin de chute (saut max par image, durée)', JSON.stringify({ avant: r.fallB, apres: r.fallF }));
  console.log('regard dans le virage', JSON.stringify(r.look));
  console.log('pied levé (patineur)', JSON.stringify(r.lifted));
  console.log('avant', JSON.stringify(r.before));
  console.log('après', JSON.stringify(r.after));
  expect(r.same).toBeLessThan(1e-4);
  expect(r.sameExt).toBeLessThan(0.01);
  expect(r.n[1]).toBeGreaterThan(400);
  // snowpark : avant T11, la semelle suivait déjà la neige (pire écart 4 mm) mais pas le ski (spatule ou talon jusqu'à
  // 3 cm dans la neige ou au-dessus). Le ski rigide repose maintenant sur ses points hauts : son pire écart (semelle,
  // spatule ou talon) baisse d'au moins 40 % et reste sous 2 cm ; la semelle peut décoller de quelques millimètres
  // dans un creux (au plus 1 cm), l'écart moyen de la semelle reste sous le millimètre
  const skiB = Math.max(r.before.worst, r.before.tipWorst), skiF = Math.max(r.after.worst, r.after.tipWorst);
  expect(skiF).toBeLessThan(skiB * 0.6);
  expect(skiF).toBeLessThan(0.02);
  expect(r.after.worst).toBeLessThan(0.01);
  expect(r.after.sole).toBeLessThan(0.001);
  expect(r.after.tips).toBeLessThan(r.before.tips);
  // virages alternés (piste bleue, puis poudreuse en bordure) : skis enfoncés ou décollés, pire écart et écart moyen
  // divisés par deux au moins
  expect(r.turns.after[0]).toBeLessThan(r.turns.before[0] * 0.5);
  expect(r.turns.after[1]).toBeLessThan(r.turns.before[1] * 0.5);
  // pas de patineur, sans passer par la mesure relative : le pied levé est au-dessus de la neige de sa levée (± 2 cm),
  // jamais dedans, et le corps n'est pas déplacé pour autant
  expect(r.lifted.n).toBeGreaterThan(20);
  expect(r.lifted.inSnow).toBe(0);
  expect(r.lifted.err).toBeLessThan(0.02);
  expect(r.lifted.common).toBeLessThan(0.02);
  // jambes jamais tendues au-delà de 99,5 %
  expect(r.after.extMax).toBeLessThanOrEqual(0.995 + 1e-3);
  // planté de bâton : l'allègement garde sa hauteur (± 2 % d'extension en moyenne) ; avant T11, la jambe dépassait sa
  // longueur au sommet (pied décroché) : désormais au plus 99,5 %. Épaule du bras qui plante : même geste (README T8 :
  // de −0,70 à −1,59 rad), au centième de radian près ; hauteur des épaules au-dessus de la neige à 1 cm près
  expect(r.plants).toBeGreaterThan(3);
  expect(r.after.rise).toBeGreaterThan(0.86);
  expect(Math.abs(r.after.rise - r.before.rise)).toBeLessThan(0.02);
  expect(r.after.riseMax).toBeLessThanOrEqual(0.995 + 1e-3);
  expect(Math.abs(r.after.shAng - r.before.shAng)).toBeLessThan(0.01);
  expect(r.after.shAngMin).toBeLessThan(-1.4);
  expect(Math.abs(r.after.shoulder - r.before.shoulder)).toBeLessThan(0.01);
  // couche additive « regard » : la tête tourne vers l'intérieur du virage (au moins 90 % des images où elle tourne),
  // au plus 0,35 rad
  expect(r.look.n).toBeGreaterThan(50);
  expect(r.look.inTurn).toBeGreaterThan(0.9);
  expect(r.look.max).toBeLessThanOrEqual(0.35 + 1e-6);
  // transitions : à la fin d'une chute, plus de saut du corps (au plus 10 cm par image au lieu d'un bond), calme en 0,5 s
  expect(r.fallB.jump).toBeGreaterThan(0.3);
  expect(r.fallF.jump).toBeLessThan(0.1);
  expect(r.fallF.settle).toBeLessThan(0.5);
  await expectNoErrors(page);
});
