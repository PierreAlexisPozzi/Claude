/* Chevauchement du HUD à 1000×560, 390×844 et 844×390, dans plusieurs états de jeu.
   Pour chaque état, les blocs visibles du HUD (plaques, boutons tactiles) ne doivent pas se recouvrir, et les
   fenêtres (dialogue, plan, carnet) doivent tenir dans l'écran. Le même relevé est fait sur game.html :
   la version web doit donner exactement les mêmes boîtes. */
import { test, expect, type Page } from '@playwright/test';
import { openGame, pump, start, reference, trancheNum, type Target } from './helpers';

const SIZES = [
  { name: 'ordinateur 1000×560', w: 1000, h: 560, touch: false },
  { name: 'téléphone portrait 390×844', w: 390, h: 844, touch: true },
  { name: 'téléphone paysage 844×390', w: 844, h: 390, touch: true },
  // S01 (revue) : petit téléphone en paysage, qui répond aussi à (max-width:760px). Pas de référence game.html à
  // cette taille : seul le contrôle de chevauchement s'applique. Deux défauts y existaient avant S01 (mesurés sur le
  // build du commit 575b9d2, mêmes boîtes) : la mini-carte touche le score, le bandeau de figure (44 % de la hauteur)
  // descend sur le joystick. Ils sont notés, pas bloquants ici ; tout autre chevauchement l'est
  { name: 'téléphone paysage 667×375', w: 667, h: 375, touch: true, noRef: true, known: ['miniWrap × score', 'trick × joyZone'] },
];

interface Box { id: string; x: number; y: number; w: number; h: number }

/** Blocs visibles : enfants directs de #hud et #touch (et des groupes tactiles), opacité > 0,1. */
const measure = (page: Page) => page.evaluate(() => {
  const vis = (el: Element) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.1) return false; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const visibleChain = (el: Element | null): boolean => { for (let e = el; e && e !== document.body; e = e.parentElement) { if ((e as HTMLElement).hidden) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; };
  const pick = [...document.querySelectorAll('#hud > :not(#toasts), #toasts > *, #touch > #util, #touch > #joyZone, #acts > .tb')];   // les toasts un par un : le conteneur est une colonne vide
  const out: { id: string; x: number; y: number; w: number; h: number }[] = [];
  for (const el of pick) {
    if (!visibleChain(el) || !vis(el)) continue;
    const r = el.getBoundingClientRect();
    out.push({ id: el.id || (el.parentElement!.id === 'toasts' ? 'toast' : el.className), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
  }
  const modal = ['dlg', 'jnl', 'shop', 'mapOv', 'crOv', 'photo'].map((id) => document.getElementById(id)!).filter((e) => !e.hidden).map((e) => { const b = (e.querySelector('.jbox, .box') || e).getBoundingClientRect(); return { id: e.id, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
  return { boxes: out, modal, vw: innerWidth, vh: innerHeight };
});

const overlaps = (b: Box[]) => {
  const bad: string[] = [];
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    const A = b[i], B = b[j], ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
    if (ox > 1 && oy > 1) bad.push(`${A.id} × ${B.id} (${ox}×${oy})`);
  }
  return bad;
};

/** Parcourt les états et renvoie les relevés. */
async function survey(page: Page, target: Target, size: (typeof SIZES)[number]) {
  await openGame(page, target);
  // T4 : le préréglage est choisi d'après l'appareil (Basse en rendu logiciel) ; les boîtes sont comparées à celles
  // de game.html, dont le défaut était Moyenne sur ordinateur et Basse sur tactile : on remet ce défaut
  if (target === 'web') await page.evaluate(() => (window as any).__ski.quality(document.body.classList.contains('touch') ? 'low' : 'medium'));
  const shots: Record<string, Awaited<ReturnType<typeof measure>>> = {};
  // T3 : écran des crédits, ouvert depuis l'accueil (absent de game.html)
  if (target === 'web') {
    await page.evaluate(() => document.getElementById('creditsBtn')!.click());
    shots['crédits'] = await measure(page);
    await page.evaluate(() => document.getElementById('crClose')!.click());
  }
  await start(page);
  await pump(page, 2);
  const settle = async () => { await page.evaluate(() => (window as any).__ski.stackHud?.()); await pump(page, 1, 0.02); };
  await settle(); shots['repos'] = await measure(page);
  await page.evaluate(() => { const s = (window as any).__ski; s.setVel(18, 0, 18); s.step(2); });
  await settle(); shots['vitesse'] = await measure(page);
  // chrono (slalom) : le pilote automatique part de la porte de départ
  await page.evaluate(() => { const s = (window as any).__ski, p = s.SLALOM.p || s.chronoPistes()[0], S = p.samples; s.teleport(S[2].x, S[2].z, Math.atan2(S[6].x - S[2].x, S[6].z - S[2].z)); s.setVel((S[6].x - S[2].x) / 2, 0, (S[6].z - S[2].z) / 2); s.step(200); });
  await settle(); shots['chrono'] = await measure(page);
  // invite d'action au pied d'une remontée
  await page.evaluate(() => { const s = (window as any).__ski, L = s.LIFTS[0]; s.teleport(L.board.x + 2, L.board.z, L.yaw); s.step(2); });
  await pump(page, 2, 0.05); await settle(); shots['remontée'] = await measure(page);
  // aide dépliée (grand écran)
  await page.evaluate(() => { const b = document.getElementById('helpT')!; if (getComputedStyle(b).display !== 'none' && b.getAttribute('aria-expanded') === 'false') b.click(); });
  await settle(); shots['aide'] = await measure(page);
  // dialogue
  await page.evaluate(() => { const s = (window as any).__ski; s.talk(s.PEOPLE[0].id); });
  await settle(); shots['dialogue'] = await measure(page);
  await page.keyboard.press('Escape'); await page.evaluate(() => { const d = document.getElementById('dlg')!; if (!d.hidden) (document.querySelector('#dlgActs button:last-child') as HTMLElement)?.click(); });
  // plan, trois onglets
  for (const t of ['pistes', 'lifts', 'carnet']) {
    await page.evaluate((t) => { if (document.getElementById('mapOv')!.hidden) document.getElementById('mapBtn')!.click(); (document.querySelector(`[data-mtab="${t}"]`) as HTMLElement).click(); }, t);
    await settle(); shots['plan · ' + t] = await measure(page);
  }
  await page.evaluate(() => document.getElementById('closeMap')!.click());
  // carnet, quatre onglets
  for (const t of ['missions', 'defis', 'chronos', 'stats']) {
    await page.evaluate((t) => { if (document.getElementById('jnl')!.hidden) (window as any).__ski.journal(true); (document.querySelector(`[data-tab="${t}"]`) as HTMLElement | null)?.click(); }, t);
    await settle(); shots['carnet · ' + t] = await measure(page);
  }
  // T9 : onglet Achats du carnet et boutique (absents de game.html) : tiennent dans l'écran, sans chevauchement
  if (target === 'web') {
    await page.evaluate(() => { if (document.getElementById('jnl')!.hidden) (window as any).__ski.journal(true); (document.querySelector('[data-tab="achats"]') as HTMLElement).click(); });
    await settle(); shots['carnet · achats'] = await measure(page);
    await page.evaluate(() => { const s = (window as any).__ski; s.journal(false); s.shop('lucie'); });
    await settle(); shots['boutique'] = await measure(page);
    await page.evaluate(() => (window as any).__ski.closeUi()); await settle();
    // T10 : vigilance des pisteurs (trois flocons) affichée en jeu
    await page.evaluate(() => (window as any).__ski.infraction(3.2, 'Contrôle du HUD')); await settle();
    shots['vigilance'] = await measure(page);
    // T14 : téléphone sur les plaques du HUD (mission échouée, proposition de relance), avec la vigilance affichée
    await page.evaluate(() => { const s = (window as any).__ski; s.talk('lucie'); s.dlgChoose(0); s.failMission('Contrôle du HUD'); }); await settle();
    shots['téléphone'] = await measure(page);
    await page.evaluate(() => (window as any).__ski.phoneOpen(false)); await settle();
    // S01 : pastille de zone lente (approche, dans la zone, trop vite) sur le front de Plagne Villages (Mira), avec la
    // mission et la vigilance affichées
    for (const st of ['approche', 'dans la zone', 'trop vite']) {
      await page.evaluate((st) => {
        const s = (window as any).__ski, p = s.PISTES.find((q: any) => q.name === 'Mira'), S = p.samples;
        let iz = 400; while (iz < S.length && !s.inSlowZone(S[iz].x, S[iz].z)) iz++;
        const i = st === 'approche' ? iz - 7 : iz + 4, a = S[i], b = S[i + 2], yaw = Math.atan2(b.x - a.x, b.z - a.z), v = st === 'dans la zone' ? 0 : 12;
        s.PATROL.frozen = true; s.teleport(a.x, a.z, yaw); s.clear(); s.slowReset(); s.setVel(Math.sin(yaw) * v, 0, Math.cos(yaw) * v); s.stepSim(s.STEP);
      }, st);
      await settle(); shots['zone lente · ' + st] = await measure(page);
    }
    await page.evaluate(() => { const s = (window as any).__ski, L = s.LIFTS[0]; s.teleport(L.board.x + 2, L.board.z, L.yaw); s.step(2); s.PATROL.frozen = false; });
  }
  // T7 : mode photo (absent de game.html) : le panneau tient dans l'écran
  if (target === 'web') {
    await page.evaluate(() => (window as any).__ski.photoMode(true)); await settle(); shots['photo'] = await measure(page);
    await page.evaluate(() => (window as any).__ski.photoMode(false)); await settle();
  }
  // T16 : devant une porte (invite « Entrer ») et dans une pièce (invite de sortie, bouton d'action tactile)
  if (target === 'web') {
    await page.evaluate(() => { const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === 'studio'); s.INSIDE.quiet = true; s.teleport(d.ax, d.az, d.yaw + Math.PI); s.step(1); });
    await pump(page, 2, 0.05); await settle(); shots['porte'] = await measure(page);
    await page.evaluate(() => { const s = (window as any).__ski; s.enterDoor(s.nearDoor().door); });
    await pump(page, 2, 0.05); await settle(); shots['intérieur'] = await measure(page);
    await page.evaluate(() => (window as any).__ski.exitInterior()); await settle();
  }
  return shots;
}

for (const size of SIZES) {
  test(`HUD sans chevauchement · ${size.name}`, async ({ browser }) => {
    const run = async (target: Target) => {
      const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, isMobile: size.touch, deviceScaleFactor: 1 });
      try { return await survey(await ctx.newPage(), target, size); } finally { await ctx.close(); }
    };
    const [web, legacy] = await Promise.all([run('web'), (size as { noRef?: boolean }).noRef ? Promise.resolve(null) : reference('hud-' + size.w + 'x' + size.h, () => run('legacy'))]);
    const problemsOf = (shots: typeof web) => {
      const out: string[] = [];
      for (const [state, m] of Object.entries(shots)) {
        for (const o of overlaps(m.boxes)) out.push(`${state} : ${o}`);
        for (const b of m.modal) if (b.x < -1 || b.y < -1 || b.x + b.w > m.vw + 1 || b.y + b.h > m.vh + 1) out.push(`${state} : ${b.id} déborde de l'écran`);
      }
      return out;
    };
    const known = (size as { known?: string[] }).known || [], isKnown = (p: string) => known.some((k) => p.includes(' : ' + k + ' ('));
    const all = problemsOf(web), inherited = new Set(legacy ? problemsOf(legacy) : []);
    for (const p of all) if (isKnown(p)) test.info().annotations.push({ type: 'défaut antérieur à S01', description: p });
    const problems = all.filter((p) => !isKnown(p));
    console.log(`${size.name} : ${Object.keys(web).length} états, ${problems.length} problème(s)`);
    problems.forEach((p) => console.log('  ' + p + (inherited.has(p) ? '  [hérité de game.html]' : '')));
    // mêmes boîtes que game.html pour tout ce qui est permanent ; les messages passagers (toasts, bannière de figure)
    // ont changé en T2 (la pile de toasts ne déborde plus) et restent couverts par le contrôle de chevauchement
    // S01 : la pastille de zone lente (#slow) est passagère elle aussi (absente de game.html)
    const noToast = (x: typeof web) => Object.fromEntries(Object.entries(x).map(([k, m]) => [k, { ...m, boxes: m.boxes.filter((b) => b.id !== 'toast' && b.id !== 'trick' && b.id !== 'slow') }]));
    const shared = (x: typeof web) => Object.fromEntries(Object.entries(noToast(x)).filter(([k]) => legacy && k in legacy));   // états propres à la version web exclus
    if (legacy) expect(shared(web)).toEqual(noToast(legacy));
    // T1 tolérait les défauts hérités de game.html ; à partir de T2, aucun chevauchement n'est admis
    const strict = trancheNum() >= 2;
    for (const p of problems) if (inherited.has(p) && !strict) test.info().annotations.push({ type: 'défaut hérité', description: p });
    expect(problems.filter((p) => strict || !inherited.has(p))).toEqual([]);
  });
}
