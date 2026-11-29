/* VUES DE RÉFÉRENCE GRAPHIQUES : caméras fixes (tests/views.json : façades, terrasses, gros plans de visages,
   village, paysage), capturées à chaque tranche dans review/vues/<tranche>/<cible>/ (ordinateur et téléphone).
   En T1 (migration à parité), chaque vue web est comparée pixel à pixel à game.html. */
import { test, expect, type Page, type Browser } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, pump, start, REPO, HAS_LEGACY, TRANCHE, type Target } from './helpers';

// person : caméra placée devant une personne nommée (__ski.PEOPLE), calculée à la capture (depuis T6 : les commerçants
// suivent leurs boutiques, une caméra fixe ne les cadrerait plus) ; kind 'jeu' : caméra de jeu derrière le skieur, HUD
// affiché (pour juger le recul de la caméra)
// T7 : hour (heure du soleil, sinon celle du départ) ; hold (expression figée ; par défaut, visage neutre et yeux ouverts
// sur les vues de visage, pour qu'aucun clignement ne tombe sur une capture)
type View = { id: string; kind: string; from?: number[]; at?: number[]; rel?: Record<string, number>; person?: { id: string; a: number; d: number; dy: number; ly: number }; hour?: number; hold?: Record<string, number>; phone?: boolean; ui?: { journal?: string; talk?: string; shop?: string; vig?: number }; scene?: string };
const VIEWS = JSON.parse(fs.readFileSync(path.resolve('tests/views.json'), 'utf8')) as View[];
const OUT = path.join(REPO, 'review/vues', TRANCHE);
const PHONE_KINDS = new Set(['terrasse', 'village', 'joueur', 'jeu', 'photo', 'ui', 'scene']);

async function shoot(page: Page, v: View, file: string): Promise<void> {
  if (v.kind === 'jeu') {
    await page.evaluate(() => (window as any).__ski.photo(null));
    await pump(page, 30, 1 / 60);   // la caméra de poursuite se recale
  } else if (v.kind === 'scene') {   // T10 : mises en scène (poursuite des pisteurs, poste de secours), pisteurs figés pour la capture ; T12 : piétons, serveur, file
    await page.evaluate(async (sc) => {
      const s = (window as any).__ski, T = s.THREE;
      s.startGame(); await s.loadNav(); s.PATROL.frozen = false;
      if (sc === 'poursuite' || sc === 'vigilance' || sc === 'plan-poursuite') {
        const p = s.PISTES.find((q: any) => q.real && q.samples.length > 80 && q.samples.some((a: any) => Math.hypot(a.x + 100, a.z - 60) < 200)) || s.PISTES[0], a = p.samples[Math.floor(p.samples.length / 2)];
        s.teleport(a.x, a.z, 0); s.clear(); s.input.down = true; s.infraction(3.2, 'Trop vite dans la station');
        let g = null; for (let t = 0; t < 300 && !g; t += 0.5) { s.step(60); g = s.PATROL.agents.find((x: any) => x.patrol.on && Math.hypot(x.x - s.P.pos.x, x.z - s.P.pos.z) < 14); }
        s.PATROL.frozen = true; s.clear();
        if (sc === 'poursuite' && g) { const fx = g.x + Math.sin(g.yaw + 1.2) * 7, fz = g.z + Math.cos(g.yaw + 1.2) * 7; s.photo({ from: new T.Vector3(fx, s.H(fx, fz) + 2.2, fz), at: new T.Vector3(g.x, g.y + 1, g.z) }); }
        else s.photo(null);
        if (sc === 'plan-poursuite') document.getElementById('mapBtn')!.click();   // T16b : le plan, ouvert pendant la poursuite
      } else if (sc === 'pietons' || sc === 'serveur' || sc === 'file') {   // T12 : 20 s de vie de la station, puis marcheurs figés
        s.WALK.frozen = false;
        const longest = () => s.LIFTS.reduce((m: any, q: any) => ((q.q || []).length > (m.q || []).length ? q : m), s.LIFTS[0]);
        if (sc === 'file') {   // mise en scène : cinq skieurs envoyés vers un télésiège, la file se forme en 12 s
          const L = s.LIFTS.find((q: any) => q.type === 'chair'), crowd = s.npcs.filter((n: any) => n.mode === 'ski' && !n.free).slice(0, 5);
          crowd.forEach((n: any, i: number) => { n.x = L.board.x - L.dir.x * (18 + i * 2) + L.side.x * (i - 2) * 2.5; n.z = L.board.z - L.dir.z * (18 + i * 2) + L.side.z * (i - 2) * 2.5; n.y = s.H(n.x, n.z); n.mode = 'walk'; n.L = L; });
          for (let t = 0; t < 12; t += 0.1) s.crowdTick(0.1);
        }
        else for (let t = 0; t < 20; t += 0.1) s.crowdTick(0.1);
        s.WALK.frozen = true;
        if (sc === 'pietons') {
          const n = s.WALK.peds.find((p: any) => p.carry && p.route && p.moving) || s.WALK.peds.find((p: any) => p.carry && p.route), a = n.yaw + 1.9;
          s.photo({ from: new T.Vector3(n.x + Math.sin(a) * 4.5, n.y + 1.9, n.z + Math.cos(a) * 4.5), at: new T.Vector3(n.x, n.y + 1.2, n.z) });
        } else if (sc === 'serveur') {
          // caméra côté neige, devant la terrasse (jamais dans l'immeuble) : repère de la terrasse, v = D / 2 + 6 m
          const n = s.WALK.waiters.find((w: any) => w.moving) || s.WALK.waiters[0], d = n.deck, c = Math.cos(d.rot), sn = Math.sin(d.rot);
          const dx = n.x - d.cx, dz = n.z - d.cz, u = dx * c - dz * sn, fx = d.cx + u * c + (d.D / 2 + 6) * sn, fz = d.cz - u * sn + (d.D / 2 + 6) * c;
          s.photo({ from: new T.Vector3(fx, d.y + 2.6, fz), at: new T.Vector3(n.x, n.y + 1.1, n.z) });
        } else {
          const L = longest(), b = L.board, fx = b.x - L.dir.x * 9 + L.side.x * 6, fz = b.z - L.dir.z * 9 + L.side.z * 6;
          s.photo({ from: new T.Vector3(fx, s.H(fx, fz) + 2.6, fz), at: new T.Vector3(b.x - L.dir.x * 3, b.y + 1, b.z - L.dir.z * 3) });
        }
      } else if (sc === 'piste-nuit' || sc === 'frontale') {   // T15b : piste éclairée à 21 h ; hors-piste à la lampe frontale
        if (s.SKY.hour !== 21) s.setHour(21);
        if (sc === 'piste-nuit') {
          const v = s.villageLabels.find((q: any) => q.name === 'Plagne Centre');
          const L = s.LAMPS.list.filter((l: any) => l.kind === 'piste').sort((a: any, b: any) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[3];
          const p = s.PISTES[L.piste], S = p.samples; let bi = 0, bd = 1e9; S.forEach((q: any, i: number) => { const d = Math.hypot(q.x - L.x, q.z - L.z); if (d < bd) { bd = d; bi = i; } });
          const a = S[Math.max(0, bi - 6)], b = S[Math.min(S.length - 1, bi + 2)];
          s.teleport(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z)); s.toggleHeadlamp(false);
        } else { s.teleport(370, -1100, 0); s.toggleHeadlamp(true); }
        s.clear(); s.camNow(); s.photo(null);
      } else if (sc.startsWith('sortie:')) {   // T15c : arrivée d'un télésiège (montée, débarquement, caméra de jeu)
        const i = s.LIFTS.findIndex((q: any) => q.name === sc.slice(7)); s.unlockAll(); s.teleportLiftTop(i); s.clear(); s.camNow(); s.photo(null);
      } else if (sc.startsWith('porte:')) {   // T16 : devant une porte, caméra de jeu (invite « Entrer »)
        const d = s.DOORS.find((q: any) => q.type === sc.slice(6)); s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.camNow(); s.photo(null);
      } else if (sc.startsWith('interieur:')) {   // T16 : dans une pièce (type, heure, regard en degrés)
        const [, t, h, a] = sc.split(':'), d = s.DOORS.find((q: any) => q.type === t);
        if (s.SKY.hour !== +h) s.setHour(+h);
        s.teleport(d.ax, d.az, d.yaw + Math.PI); s.clear(); s.photo(null); s.INSIDE.quiet = true; s.enterDoor(d);
        const I = s.INSIDE; I.x += Math.sin(I.yaw) * 0.5; I.z += Math.cos(I.yaw) * 0.5; I.yaw += (+a || 0) * Math.PI / 180; I.pitch = -0.08;
      } else if (sc === 'poste') {
        const h = s.PATROL.hutAt || s.PATROL.post, r = s.PATROL.hutRot || 0, fx = h.x + Math.sin(r) * 13 + Math.cos(r) * 6, fz = h.z + Math.cos(r) * 13 - Math.sin(r) * 6;   // face à l'enseigne, un peu de biais
        s.photo({ from: new T.Vector3(fx, s.H(fx, fz) + 3, fz), at: new T.Vector3(h.x, s.H(h.x, h.z) + 1.6, h.z) });
      }
    }, v.scene);
    await pump(page, 30, 1 / 60);
  } else if (v.kind === 'ui') {   // T9 : interface ouverte sur la caméra de jeu (carnet, dialogue, boutique)
    await page.evaluate(() => (window as any).__ski.photo(null));
    await pump(page, 30, 1 / 60);
    await page.evaluate((u) => {
      const s = (window as any).__ski;
      if (u.journal) { s.journal(true); (document.querySelector(`[data-tab="${u.journal}"]`) as HTMLElement | null)?.click(); }
      if (u.talk) s.talk(u.talk);
      if (u.shop) s.shop(u.shop);
      if (u.phone) { s.talk('lucie'); s.dlgChoose(0); s.failMission('Temps écoulé'); }   // T14 : téléphone, relance proposée
    }, v.ui || {});
    await pump(page, 2, 1 / 60);
  } else if (v.kind === 'photo') {   // T7 : mode photo ouvert (panneau, profondeur de champ), puis refermé après la capture
    await page.evaluate(() => { const s = (window as any).__ski; s.photo(null); s.photoMode(true); });
    await pump(page, 4, 1 / 60);
  } else await page.evaluate((v) => {
    const s = (window as any).__ski, T = s.THREE, w = window as any;
    if (w.__vdsH0 === undefined) w.__vdsH0 = s.SKY.hour;
    if (s.SKY.hour !== (v.hour ?? w.__vdsH0)) s.setHour(v.hour ?? w.__vdsH0);
    s.faceHold = v.hold || (v.person ? { blink: 0, smile: 0.15, open: 0, brows: 0, squint: 0 } : null);
    if (v.person) {
      const q = s.PEOPLE.find((x: any) => x.id === v.person!.id), y = q.n.y + 1.6 * (q.n.h || 1), a = q.yaw + v.person.a, d = v.person.d;
      s.photo({ from: new T.Vector3(q.x + Math.sin(a) * d, y + v.person.dy, q.z + Math.cos(a) * d), at: new T.Vector3(q.x, y + v.person.ly, q.z) });
    } else s.photo(v.rel ? v.rel : { from: new T.Vector3(...v.from!), at: new T.Vector3(...v.at!) });
  }, v);
  await pump(page, 1, 1 / 60);
  await page.evaluate(() => (window as any).__ski.nearNow());
  await pump(page, 2, 1 / 60);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, timeout: 300_000, type: 'jpeg', quality: 88 });
  if (v.kind === 'photo') await page.evaluate(() => (window as any).__ski.photoMode(false));
  if (v.kind === 'ui') await page.evaluate(() => { const s = (window as any).__ski; if (s.phoneOpen) s.phoneOpen(false); s.journal(false); if (s.closeUi) s.closeUi(); else document.getElementById('dlg')!.hidden = true; });
  if (v.kind === 'scene') await page.evaluate(() => { const s = (window as any).__ski; if (!document.getElementById('mapOv')!.hidden) document.getElementById('closeMap')!.click(); if (s.INSIDE && s.INSIDE.open) s.exitInterior(); if (s.toggleHeadlamp) s.toggleHeadlamp(false); if (s.WALK) s.WALK.frozen = false; s.PATROL.frozen = false; s.VIG.heat = 0; for (const g of s.PATROL.agents) { g.patrol.on = false; g.show = 'none'; } s.photo(null); });
}

async function capture(browser: Browser, target: Target, phone: boolean): Promise<string[]> {
  // téléphone tenu en paysage depuis T6 (format conseillé) ; la vue de jeu est aussi prise en portrait (jeu-portrait)
  const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1000, height: 560 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await openGame(page, target);
  await page.evaluate(() => (window as any).__ski.quality('medium'));
  if (process.env.VDS_SANS_LAMPES) await page.evaluate(() => (window as any).__ski.hideLamps(true));   // T15b : garde de jour, lampadaires masqués
  await start(page);
  await pump(page, 2);
  const files: string[] = [];
  const only = process.env.VDS_VIEWS ? new RegExp(process.env.VDS_VIEWS) : null;   // sous-ensemble (contrôle rapide)
  for (const v of VIEWS) {
    if (phone && !PHONE_KINDS.has(v.kind) && !v.phone) continue;   // T8 : quelques vues de paysage aussi sur téléphone
    if (only && !only.test(v.id)) continue;
    const f = path.join(target === 'web' ? OUT : path.resolve('.cache/vues-legacy', TRANCHE), phone ? 'telephone' : 'ordinateur', v.id + '.jpg');
    await shoot(page, v, f);
    files.push(f);
  }
  if (phone && target === 'web' && (!only || only.test('jeu-portrait'))) {
    // la vue de jeu, téléphone tenu en portrait, dans un contexte à part : depuis T6 le départ passe en plein écran sur
    // tactile, et une fenêtre en plein écran ne se redimensionne pas
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), p2 = await c2.newPage();
    await openGame(p2, target);
    await p2.evaluate(() => (window as any).__ski.quality('medium'));
    await start(p2);
    await pump(p2, 2);
    await shoot(p2, { id: 'jeu-portrait', kind: 'jeu' }, path.join(OUT, 'telephone', 'jeu-portrait.jpg'));
    files.push(path.join(OUT, 'telephone', 'jeu-portrait.jpg'));
    await c2.close();
  }
  await ctx.close();
  return files;
}

/** Écart moyen par canal (0–255) entre deux captures, calculé dans le navigateur. */
async function diff(page: Page, a: string, b: string): Promise<number> {
  const u = (f: string) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
  return page.evaluate(async ([a, b]) => {
    const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d')!; g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const [x, y] = [await load(a), await load(b)]; if (x.length !== y.length) return 255;
    let s = 0; for (let k = 0; k < x.length; k += 4) s += Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]);
    return s / (x.length / 4 * 3);
  }, [u(a), u(b)]);
}

for (const phone of [false, true]) {
  test(`vues de référence · ${phone ? 'téléphone' : 'ordinateur'}`, async ({ browser, page }) => {
    test.setTimeout(90 * 60_000);   // rendu logiciel : ~1 min par vue et par cible
    // tant que game.html existe, il est capturé en même temps pour mesurer l'écart ; ensuite, les vues servent aux
    // planches avant / après entre tranches
    const [web, legacy] = await Promise.all([capture(browser, 'web', phone), HAS_LEGACY ? capture(browser, 'legacy', phone) : Promise.resolve([])]);
    if (!process.env.VDS_VIEWS) expect(web.length).toBeGreaterThan(phone ? 4 : 20);
    if (!HAS_LEGACY) return;
    const res: Record<string, number> = {};
    for (let i = 0; i < web.length; i++) res[path.basename(web[i], '.jpg')] = Math.round((await diff(page, web[i], legacy[i])) * 100) / 100;
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `parite-${phone ? 'telephone' : 'ordinateur'}.json`), JSON.stringify(res, null, 1));
    console.log(JSON.stringify(res));
    // T1 : identique (0) ; T2 : textures KTX2 (compression avec pertes, mipmaps refaites) → petit écart toléré
    const tol = TRANCHE === 'T1' ? 0.01 : 3;
    for (const [k, d] of Object.entries(res)) expect(d, k).toBeLessThan(tol);
  });
}
