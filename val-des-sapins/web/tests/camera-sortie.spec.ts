/* S08 : à la sortie d'un bâtiment, on voit son skieur (caméra de seuil, src/game/sill-camera.ts).
   - Critère 1 : la caméra de S07, rejouée sur les mêmes portes, est dans un mur presque partout.
   - Critères 2 à 4 : première image à toutes les portes ; emprises, sol, tête, bassin et épaules visibles par lancer de rayon sur les
     triangles affichés, cadrage, taille, axe.
   - Critère 5 : avancer tout droit 4 s, à toutes les portes ; retour à la vue normale là où le skieur s'éloigne vraiment.
   - Critère 6 : sans sortie de bâtiment, 20 s de descente identiques au bit près à S07 (empreintes relevées sur S07 dans
     tests/baselines/camera-sortie.json).
   - Critère 7 : coût. Et aussi : sortie par la touche E, remontée, motoneige, chute, téléportation, première personne.
   Exceptions, dues à la pose des portes (T16) et non à la caméra :
   - « enceinte » : seuil lui-même dans le rectangle d'une gare (postes de contrôle), d'où l'on ne peut sortir la caméra sans
     filmer de face ; pour ces portes, rien ne doit cacher le skieur ;
   - 39 (seuil dans le socle vitré du paquebot) et 73 (seuil dans un garde-corps, la neige arrivant au balcon). */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, start, pump, expectNoErrors, AUTOPILOT } from './helpers';

const REF = JSON.parse(fs.readFileSync(path.resolve('tests/baselines/camera-sortie.json'), 'utf8'));
const HIDDEN = [39, 73];
const FORMATS = [
  { name: 'ordinateur', viewport: { width: 1600, height: 1067 }, doors: 348 },
  { name: 'telephone', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, doors: 285 },
];

/** outils de mesure, indépendants du module testé */
const LIB = `
(() => {
  const s = window.__ski, T = s.THREE, P = s.P;
  const rect = (px, pz, x, z, rot, w, d, m) => { const dx = px - x, dz = pz - z, c = Math.cos(rot), q = Math.sin(rot); return Math.abs(dx * c - dz * q) < w / 2 + m && Math.abs(dx * q + dz * c) < d / 2 + m; };
  const inSt = (L, x, z, m, top) => { const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), k = top ? -5.5 : 5.5, E = top ? L.T : L.B; return L.type === 'tbar' ? rect(x, z, E.x, E.z, L.yaw, 12, 12, m) : rect(x, z, E.x + fx * k, E.z + fz * k, L.yaw, 2 * L.off + 14, 24, m); };
  const station = (x, z, m = 0) => s.LIFTS.find(L => inSt(L, x, z, m, true) || inSt(L, x, z, m, false));
  const building = (x, z, m = 0, y = 1e9) => s.BUILDINGS.find(b => !((b.bridge || b.type === 'bridge') && y < b.top - 0.7) && rect(x, z, b.x, b.z, b.rot, b.w, b.d, m));
  // --- triangles affichés autour d'un point : maillages fixes (grille de 16 m) et instances
  let grid = null; const C = 16, key = (x, z) => Math.floor(x / C) + ':' + Math.floor(z / C);
  const people = o => { while (o) { if (o.isSkinnedMesh || o === s.skier.root || (s.playerHuman && o === s.playerHuman.root) || /_rig$/.test(o.name)) return true; o = o.parent; } return false; };
  const vis = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  const tag = o => { let t = o.userData.tag || o.name; const p = o.geometry.attributes.position.count; while (!t && o.parent && o.parent !== s.scene) { o = o.parent; t = o.name || o.userData.kind; } return (t || 'sans nom') + '/' + p; };
  function build() {
    grid = new Map(); const v = new T.Vector3();
    s.scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || people(o) || !vis(o)) return;
      if (o.material.type === 'ShaderMaterial' || o.material.depthWrite === false) return;
      const g = o.geometry, p = g.attributes.position, ix = g.index, n = (ix ? ix.count : p.count) / 3, bid = g.attributes.aBid; if (n > 40000 && !bid) return;   // relief : testé par H
      o.updateWorldMatrix(true, false); const W = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
      const t = tag(o);
      for (let k = 0; k < n; k++) { const a = ix ? ix.getX(k * 3) : k * 3, b = ix ? ix.getX(k * 3 + 1) : k * 3 + 1, c = ix ? ix.getX(k * 3 + 2) : k * 3 + 2;
        const x0 = Math.min(W[a * 3], W[b * 3], W[c * 3]), x1 = Math.max(W[a * 3], W[b * 3], W[c * 3]), z0 = Math.min(W[a * 3 + 2], W[b * 3 + 2], W[c * 3 + 2]), z1 = Math.max(W[a * 3 + 2], W[b * 3 + 2], W[c * 3 + 2]);
        if (x1 - x0 > 600 || z1 - z0 > 600) continue;
        const e = { W, a: a * 3, b: b * 3, c: c * 3, t, bid: bid ? Math.round(bid.getX(a)) : -1 };
        for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const q = i + ':' + j; let l = grid.get(q); if (!l) grid.set(q, l = []); l.push(e); } }
    });
  }
  function soup(x, z, R) {   // triangles à moins de R (environ) de (x, z)
    if (!grid) build(); const out = [], seen = new Set();
    for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) for (const e of grid.get(i + ':' + j) || []) { if (seen.has(e)) continue; seen.add(e); if (e.bid >= 0) { const b = s.BUILDINGS.find(q => q.bid === e.bid); if (b && b.detail) continue; } out.push(e); }
    const m = new T.Matrix4(), v = new T.Vector3();
    s.scene.traverse(o => { if (!o.isInstancedMesh || !vis(o) || people(o) || o.material.depthWrite === false) return;
      const g = o.geometry, p = g.attributes.position, ix = g.index, A = o.instanceMatrix.array; if (!g.__r) { let r = 0; for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getY(i), p.getZ(i))); g.__r = r; }
      o.updateWorldMatrix(true, false); const t = tag(o);
      for (let k = 0; k < o.count; k++) { const q = k * 16, sc = Math.max(Math.hypot(A[q], A[q + 1], A[q + 2]), Math.hypot(A[q + 4], A[q + 5], A[q + 6]), Math.hypot(A[q + 8], A[q + 9], A[q + 10])); if (!sc) continue; if (Math.hypot(A[q + 12] - x, A[q + 14] - z) > R + sc * g.__r) continue;
        m.fromArray(A, q).premultiply(o.matrixWorld); const W = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
        const n = (ix ? ix.count : p.count) / 3; for (let f = 0; f < n; f++) out.push({ W, a: (ix ? ix.getX(f * 3) : f * 3) * 3, b: (ix ? ix.getX(f * 3 + 1) : f * 3 + 1) * 3, c: (ix ? ix.getX(f * 3 + 2) : f * 3 + 2) * 3, t }); }
    });
    return out;
  }
  // premier triangle touché entre deux points (double face)
  function hit(tr, A, B) {
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; let best = 2, bt = null;
    for (const e of tr) { const W = e.W, ax = W[e.a], ay = W[e.a + 1], az = W[e.a + 2], e1x = W[e.b] - ax, e1y = W[e.b + 1] - ay, e1z = W[e.b + 2] - az, e2x = W[e.c] - ax, e2y = W[e.c + 1] - ay, e2z = W[e.c + 2] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-10) continue; const f = 1 / det, tx = A.x - ax, ty = A.y - ay, tz = A.z - az, u = (tx * px + ty * py + tz * pz) * f; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (dx * qx + dy * qy + dz * qz) * f; if (w < 0 || u + w > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * f; if (t > 0.001 && t < 0.999 && t < best) { best = t; bt = e.t; } }
    return bt ? { t: +best.toFixed(3), what: bt } : null;
  }
  const at = h => new T.Vector3(P.pos.x, P.pos.y + h, P.pos.z);
  const deg = 180 / Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function view(d, tr) {   // la vue courante vaut-elle les critères ?
    const c = s.camera; c.updateMatrixWorld(); const p = c.position, dir = c.getWorldDirection(new T.Vector3());
    const pr = h => at(h).project(c), top = pr(1.8), foot = pr(0), pos = Math.atan2(P.pos.x - p.x, P.pos.z - p.z);
    const side = new T.Vector3(p.z - P.pos.z, 0, P.pos.x - p.x).setLength(0.25);   // à gauche et à droite du corps, vu de la caméra
    const seg = (h, k = 0) => { const B = at(h).addScaledVector(side, k); for (let i = 1; i < 12; i++) { const q = p.clone().lerp(B, i / 12); if (q.y < s.H(q.x, q.z) - 0.02) return { t: i / 12, what: 'relief' }; } return tr ? hit(tr, p, B) : null; };
    const st = station(p.x, p.z), b = building(p.x, p.z);
    return { b: !!b, st: st ? st.name : null, stSill: !!station(d.ax, d.az), gnd: p.y - s.H(p.x, p.z), head: seg(1.6), pelvis: seg(0.95), arm: seg(1.35, 1) || seg(1.35, -1), size: (top.y - foot.y) / 2, in: [top, foot].every(q => Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1), axis: Math.abs(wrap(Math.atan2(dir.x, dir.z) - d.yaw)) * deg, posA: wrap(pos - d.yaw) * deg, dist: Math.hypot(P.pos.x - p.x, P.pos.z - p.z), h: p.y - P.pos.y };
  }
  const bad = v => [v.b && 'bâtiment', v.st && (v.stSill ? 'enceinte' : 'gare'), v.gnd < 0.5 && 'sol', v.head && 'tête', v.pelvis && 'bassin', v.arm && 'épaule', !v.in && 'cadre', (v.size < 0.12 || v.size > 0.75) && 'taille', v.axis > 75 && 'axe', Math.abs(v.posA) > 75 && 'côté'].filter(Boolean);
  // sortie de la porte d par le vrai exitInterior ; après une première vraie entrée, la pièce n'est plus construite (0,5 s par porte)
  function exit(d) {
    s.INSIDE.quiet = true; s.clear(); s.step(1); s.teleport(d.ax, d.az, d.yaw + Math.PI);
    if (!s.INSIDE.IS) s.enterDoor(d); else { s.INSIDE.open = true; s.INSIDE.door = d; }
    s.exitInterior(); s.clear();
  }
  window.__s08 = { station, building, soup, view, bad, exit };
})();
`;

async function open(browser: Browser, { name, doors, ...ctx }: (typeof FORMATS)[number]): Promise<Page> {
  const page = await (await browser.newContext(ctx)).newPage();
  await openGame(page, 'web'); await start(page); await pump(page, 1);
  await page.evaluate(LIB); await page.evaluate(AUTOPILOT);
  return page;
}

for (const F of FORMATS) {
  test('sortie de bâtiment, ' + F.name, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const page = await open(browser, F);

    // critère 6 : 20 s de Java, puis de Pavane, sans être entré nulle part
    const trace = await page.evaluate(() => {
      const s = (window as any).__ski, A = (window as any).__auto, f = new Float64Array(7), u = new Uint32Array(f.buffer), out: string[] = [];
      for (const n of ['Java', 'Pavane']) {
        const Q = s.PISTES.find((q: any) => q.name === n).samples; let idx = 3, h = 0x811c9dc5;
        s.teleport(Q[3].x, Q[3].z, Math.atan2(Q[6].x - Q[3].x, Q[6].z - Q[3].z)); s.clear();
        for (let k = 0; k < 1200; k++) {
          while (idx < Q.length - 4 && Math.hypot(Q[idx].x - s.P.pos.x, Q[idx].z - s.P.pos.z) < 9) idx++;
          A.steerTo(Q[idx].x, Q[idx].z, 65, 1); s.stepSim(s.STEP); s.stepSim(s.STEP); s.camTick(1 / 60);
          const c = s.camera; f.set([c.position.x, c.position.y, c.position.z, c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w]);
          for (const v of u) h = Math.imul(h ^ v, 0x01000193) >>> 0;
        }
        out.push(n + ' ' + h.toString(16));
      }
      s.clear(); return out;
    });
    console.log('DESCENTE', F.name, trace.join(', '));
    expect.soft(trace).toEqual(REF[F.name]);

    // critères 1 à 4 : à chaque porte, la caméra de S07 puis la première image
    const seen: any[] = await page.evaluate(() => {
      const s = (window as any).__ski, X = (window as any).__s08, last: any[] = [];
      for (const d of s.DOORS) {
        X.exit(d); if (s.SILL) s.SILL.on = false; s.camTick(); const old = X.view(d, null);
        X.exit(d); s.camTick(); s.nearNow(); const v = X.view(d, X.soup(d.ax, d.az, 11));
        last.push({ id: d.id, type: d.type, old: old.b || !!old.st, bad: X.bad(v), size: v.size, axis: v.axis, gnd: v.gnd, off: Math.hypot(s.P.pos.x - d.ax, s.P.pos.z - d.az) + Math.abs(s.P.yaw - d.yaw) });
      }
      return last;
    });
    const enc = seen.filter((r) => r.bad.includes('enceinte')), bad = seen.filter((r) => r.bad.some((b: string) => b !== 'enceinte') && !HIDDEN.includes(r.id));
    console.log('PREMIÈRE IMAGE', F.name, seen.length, 'portes ; S07 dans un mur', seen.filter((r) => r.old).length, '; en défaut', bad.length, '; seuil dans une enceinte', enc.length, '; taille', Math.min(...seen.map((r) => r.size)).toFixed(2), Math.max(...seen.map((r) => r.size)).toFixed(2), '; axe max', Math.max(...seen.map((r) => r.axis)).toFixed(1), '; sol min', Math.min(...seen.map((r) => r.gnd)).toFixed(2));
    expect(seen.length).toBe(F.doors);
    expect(seen.filter((r) => r.old).length / seen.length).toBeGreaterThan(0.9);
    expect.soft(bad.map((r) => [r.id, r.type, ...r.bad])).toEqual([]);
    expect.soft(enc.length).toBeLessThanOrEqual(17);
    expect.soft(seen.filter((r) => HIDDEN.includes(r.id)).map((r) => r.bad.filter((b: string) => !/tête|bassin|épaule/.test(b))).flat()).toEqual([]);   // les deux exceptions ne valent que pour le skieur caché
    expect.soft(Math.max(...seen.map((r) => r.off))).toBeLessThan(0.05);   // même point, même cap

    // critère 5 : avancer tout droit 4 s ; la caméra normale est recalculée ici, avec la formule d'origine
    const go: any[] = await page.evaluate(() => {
      const s = (window as any).__ski, X = (window as any).__s08, P = s.P, V = s.THREE.Vector3, far = document.body.classList.contains('touch') ? 1.35 : 1, D = 6.6 * far, U = 2.5 * far, out: any[] = [];
      for (const d of s.DOORS) {
        X.exit(d); s.camTick();
        const cd = new V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), cp = P.pos.clone().addScaledVector(cd, -D), q = new V(); cp.y = Math.max(cp.y + U, s.H(cp.x, cp.z) + 1.1);
        const last = s.camera.position.clone(), home = !!X.station(d.ax, d.az); let jump = 0, wall = 0, after = 0, low = 9, free = -1, back = -1;
        for (let f = 1; f <= 240; f++) {
          s.input.up = true; s.stepSim(s.STEP); s.stepSim(s.STEP); s.camTick(1 / 60);
          const vh = Math.hypot(P.vel.x, P.vel.z); if (vh > 1.5) q.set(P.vel.x / vh, 0, P.vel.z / vh); else q.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
          cd.lerp(q, 1 - Math.exp(-(P.state === 'air' ? 1.6 : 3.2) / 60)).normalize(); q.copy(P.pos).addScaledVector(cd, -D); q.y += U; cp.lerp(q, 1 - Math.exp(-7 / 60)); cp.y = Math.max(cp.y, s.H(cp.x, cp.z) + 1.1);
          const c = s.camera.position; jump = Math.max(jump, c.distanceTo(last)); last.copy(c); low = Math.min(low, c.y - s.H(c.x, c.z));
          if (X.building(c.x, c.z, 0, c.y) || (!home && X.station(c.x, c.z))) { if (!s.SILL || s.SILL.on) wall++; else after++; }
          if (X.building(cp.x, cp.z, 0.4, cp.y) || X.station(cp.x, cp.z, 0.4)) free = -1; else if (free < 0) free = f;
          if (c.distanceTo(cp) >= 0.3) back = -1; else if (back < 0) back = f;
        }
        s.clear(); out.push({ id: d.id, type: d.type, far: Math.hypot(P.pos.x - d.ax, P.pos.z - d.az), jump, wall, after, low, free, back });
      }
      return out;
    });
    const away = go.filter((r) => r.far > 10), late = away.filter((r) => r.free > 0).map((r) => r.back - r.free).sort((a, b) => a - b);
    console.log('AVANCER', F.name, 'saut max', Math.max(...go.map((r) => r.jump)).toFixed(3), '; dans un mur, vue de seuil', go.filter((r) => r.wall).length, ', caméra de ski ensuite', JSON.stringify(go.filter((r) => r.after).map((r) => [r.id, r.after])), '; portes éloignées de plus de 10 m', away.length, 'de types', [...new Set(away.map((r) => r.type))].join(' '), '; pas revenues', away.filter((r) => r.back < 0).length, '; retard médian', late[late.length >> 1], 'max', late[late.length - 1], 'images ; plus de 90 :', JSON.stringify(away.filter((r) => r.free > 0 && r.back - r.free > 90).map((r) => [r.id, r.back - r.free])));
    expect.soft(Math.max(...go.map((r) => r.jump))).toBeLessThanOrEqual(0.6);
    expect.soft(go.filter((r) => r.wall).map((r) => r.id)).toEqual([]);
    expect.soft(Math.min(...go.map((r) => r.low))).toBeGreaterThanOrEqual(0.5);
    expect.soft(away.length).toBeGreaterThanOrEqual(24);
    expect.soft(away.filter((r) => r.back < 0).map((r) => r.id)).toEqual([]);
    expect.soft(late[late.length - 1]).toBeLessThanOrEqual(90);

    await expectNoErrors(page);
    await page.context().close();
  });
}

test('fin de la vue de seuil, sortie par E et coût', async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const page = await open(browser, FORMATS[0]);
  const r = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s08, P = s.P, now = (window as any).__realNow, d = s.DOORS.find((q: any) => q.type === 'studio');
    const ends: Record<string, boolean[]> = {}, L = s.LIFTS[0];
    const end = (k: string, act: () => void, undo = () => {}) => { X.exit(d); s.camTick(); for (let i = 0; i < 5; i++) { s.stepSim(s.STEP); s.camTick(); } const was = s.SILL.on; act(); s.camTick(); ends[k] = [was, s.SILL.on]; undo(); P.state = 'ski'; };
    end('remontée', () => { s.teleport(L.board.x, L.board.z, L.yaw); s.queued.add('action'); s.stepSim(s.STEP); });
    end('motoneige', () => { P.state = 'sled'; });
    end('chute', () => { P.state = 'crash'; });
    end('téléportation', () => { s.teleport(d.ax + 3, d.az, 0); });
    const cam = (n: number) => { for (let i = 0; i < n; i++) document.getElementById('camBtn')!.click(); };   // poursuite, éloignée, première personne
    end('première personne', () => cam(2), () => cam(1));
    // caméra éloignée (15 m) : mêmes règles, sauf la taille à l'écran et les épaules (de si haut, un auvent peut en cacher une)
    cam(1); const wide: any[] = [];
    for (const q of s.DOORS) { X.exit(q); s.camTick(); s.nearNow(); const b = X.bad(X.view(q, X.soup(q.ax, q.az, 17))).filter((k: string) => !/enceinte|taille|épaule/.test(k)); if (b.length) wide.push([q.id, ...b]); }
    cam(2);
    // coût de l'image de sortie (choix de la vue compris), à toutes les portes ; puis d'une image de ski
    // (médiane de trois passages par porte : compilation et ramasse-miettes du navigateur mis à part)
    const all: number[][] = s.DOORS.map(() => []);
    for (let n = 0; n < 3; n++) for (const q of s.DOORS) { X.exit(q); const a = now(); s.camTick(); all[q.id].push(now() - a); }
    const t = all.map((q) => q.sort((a, b) => a - b)[1]).sort((a, b) => a - b); s.teleport(0, 0, 0); s.camTick();
    const a = now(); for (let i = 0; i < 20000; i++) s.camTick();
    return { ends, wide, cost: [0.5, 0.95, 1].map((p) => +t[Math.min(t.length - 1, Math.floor(p * t.length))].toFixed(2)), ski: (now() - a) / 20000 };
  });
  console.log('FIN', JSON.stringify(r.ends), 'COÛT par porte (ms) médian, 95 %, max', r.cost.join(' '), '; image de ski', r.ski.toFixed(4));
  for (const [k, v] of Object.entries(r.ends)) expect.soft(v, k).toEqual([true, false]);
  console.log('CAMÉRA ÉLOIGNÉE, en défaut', JSON.stringify(r.wide));
  expect.soft(r.wide.filter((q: any[]) => !HIDDEN.includes(q[0]))).toEqual([]);
  expect.soft(r.cost[1]).toBeLessThanOrEqual(1);   // 95 % des portes

  // vraie entrée, puis E dans la pièce près de la porte : l'image rendue est déjà celle du dehors, vue de seuil
  await page.evaluate(() => { const s = (window as any).__ski, d = s.DOORS.find((q: any) => q.type === 'studio'); s.teleport(d.ax, d.az, d.yaw + Math.PI); s.enterDoor(d); });
  await pump(page, 2);
  const e = await page.evaluate(() => {
    const s = (window as any).__ski, X = (window as any).__s08, d = s.INSIDE.door, I = s.INSIDE, q = I.room.acts.find((a: any) => a.exit); I.x = q.x; I.z = q.z; I.t = 9; I.quiet = true;
    s.queued.add('action'); (window as any).__pump(1, 1 / 60); return { open: s.INSIDE.open, on: s.SILL.on, bad: X.bad(X.view(d, X.soup(d.ax, d.az, 11))) };
  });
  expect.soft(e).toEqual({ open: false, on: true, bad: [] });
  await expectNoErrors(page);
});
