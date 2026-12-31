// @ts-nocheck — module T15c
/* T15c : sortie des télésièges et télécabines.
   Avant : le joueur était posé sur le point de sortie d'origine (L.exit, au début de la piste la plus proche), souvent
   face à la gare d'arrivée, qui cachait les pistes qu'on peut prendre.
   Maintenant, pour le joueur seulement (L.exit reste celui des PNJ, des missions et du départ) :
   - les sorties : les pistes qui passent à moins de 160 m de la gare d'arrivée, plus bas qu'elle (4 au plus) ;
   - le point d'arrivée L.out : autour de la gare, à 16–32 m, hors du bâtiment, des immeubles, des terrasses et des
     obstacles, sur une pente skiable ; choisi pour que les sorties soient devant (cap vers les plus proches), que la gare
     soit derrière ou de côté, et que la caméra de poursuite ne soit pas dans la gare ;
   - à l'arrivée, le joueur glisse dans ce cap, et le bandeau liste les sorties avec leur direction (← ↖ ↑ ↗ →).
   Aucun tirage du générateur partagé ; rien n'est modifié dans les grilles du jeu. */
import { LIFTS, PISTES } from './pistes';
import { H, obstacles } from './terrain';
import { BUILDINGS } from './assembly';
import { DECKS } from './buildings';

const rect = (px, pz, x, z, rot, w, d, m) => { const dx = px - x, dz = pz - z, c = Math.cos(rot), s = Math.sin(rot); return Math.abs(dx * c - dz * s) < w / 2 + m && Math.abs(dx * s + dz * c) < d / 2 + m; };
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** pistes à prendre depuis la gare d'arrivée (point d'entrée le plus proche, plus bas que la gare) */
export function liftExits(L) {
  const tx = L.T.x, tz = L.T.z, ty = H(tx, tz), seen = new Set(), out = [];
  for (const p of PISTES) {
    if (p.hidden || !p.samples || seen.has(p.name)) continue;
    let bi = -1, bd = 160; p.samples.forEach((q, i) => { const d = Math.hypot(q.x - tx, q.z - tz); if (d < bd && i < p.samples.length - 4) { bd = d; bi = i; } });
    if (bi < 0) continue;
    const a = p.samples[Math.min(p.samples.length - 1, bi + 2)];
    if (H(a.x, a.z) > ty + 3) continue;   // plus haut que la gare : pas une sortie
    const aim = p.samples[Math.min(p.samples.length - 1, bi + 12)];   // ~48 m plus bas : la direction à prendre
    seen.add(p.name); out.push({ name: p.name, lvl: p.lvl, x: a.x, z: a.z, ax: aim.x, az: aim.z, d: bd, idx: p.idx, i: bi });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 4);
}

/** gare (haut ou bas) : rectangle du capot et de la cabine d'exploitation, dans le repère de la remontée */
function inStation(L, x, z, m, top = true) {
  const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), k = top ? -5.5 : 5.5, E = top ? L.T : L.B, cx = E.x + fx * k, cz = E.z + fz * k;
  return L.type === 'tbar' ? rect(x, z, E.x, E.z, L.yaw, 12, 12, m) : rect(x, z, cx, cz, L.yaw, 2 * L.off + 14, 24, m);
}
/** dans une gare, quelle que soit la remontée */
export const inAnyStation = (x, z, m) => LIFTS.some((M) => inStation(M, x, z, m, true) || inStation(M, x, z, m, false));

function clear(L, x, z) {
  if (inAnyStation(x, z, 2)) return false;
  for (const b of BUILDINGS) if (Math.abs(b.x - x) < 90 && Math.abs(b.z - z) < 90 && rect(x, z, b.x, b.z, b.rot, b.w, b.d, 2)) return false;
  for (const t of DECKS) if (rect(x, z, t.cx, t.cz, t.rot, t.W, t.D, 1.5)) return false;
  for (const o of obstacles) if (Math.abs(o.x - x) < 6 && Math.abs(o.z - z) < 6 && Math.hypot(o.x - x, o.z - z) < o.r + 1.5) return false;
  for (const M of LIFTS) if (M !== L) { const ax = M.b[0], az = M.b[1], dx = M.t[0] - ax, dz = M.t[1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 5) return false; }
  const e = 1, g = Math.hypot((H(x + e, z) - H(x - e, z)) / 2, (H(x, z + e) - H(x, z - e)) / 2);
  return g < 0.55;
}

/** point d'arrivée et cap du joueur, pour chaque télésiège et télécabine */
export function planExits() {
  for (const L of LIFTS) {
    L.exits = liftExits(L); L.out = L.exit; L.outYaw = L.exitYaw;
    if (L.type === 'tbar' || !L.exits.length) continue;
    const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), tcx = L.T.x - fx * 5.5, tcz = L.T.z - fz * 5.5, ty = H(L.T.x, L.T.z);
    let best = null, bs = -1e9;
    // trois passes : stricte ; puis la gare seulement hors de l'axe (et non derrière) ; puis plus loin, tout autour
    for (const [radii, amax, minBehind] of [[[16, 20, 25, 32], 120, -0.1], [[16, 20, 25, 32, 40], 150, 0.5], [[20, 30, 40, 50, 60], 180, 0.85]]) {
    if (best) break;
    for (const r of radii) for (let a = -amax; a <= amax; a += 15) {
      const ang = L.yaw + a * Math.PI / 180, x = L.T.x + Math.sin(ang) * r, z = L.T.z + Math.cos(ang) * r;
      if (!clear(L, x, z)) continue;
      // cap : vers les deux sorties les plus proches de ce point (ou le sens de la piste si l'on est déjà dessus)
      const near = L.exits.map((e) => ({ e, d: Math.hypot(e.x - x, e.z - z) })).sort((p, q) => p.d - q.d), k = near.slice(0, 2);
      let yaw;
      if (k[0].d < 10) { const p = PISTES[k[0].e.idx], S = p.samples, i = Math.min(S.length - 1, k[0].e.i + 6), j = k[0].e.i; yaw = Math.atan2(S[i].x - S[j].x, S[i].z - S[j].z); }
      else { const cx = k.reduce((s, q) => s + q.e.ax, 0) / k.length, cz = k.reduce((s, q) => s + q.e.az, 0) / k.length; yaw = Math.atan2(cx - x, cz - z); }
      const f = [Math.sin(yaw), Math.cos(yaw)];
      // la gare derrière ou de côté ; la caméra (6,5 m derrière) hors de la gare
      const to = [tcx - x, tcz - z], tl = Math.hypot(to[0], to[1]) || 1, behind = (f[0] * to[0] + f[1] * to[1]) / tl;
      if (behind > minBehind) continue;
      const camx = x - f[0] * 6.5, camz = z - f[1] * 6.5; if (inAnyStation(camx, camz, 1.5)) continue;
      const vis = L.exits.filter((e) => Math.abs(wrap(Math.atan2(e.ax - x, e.az - z) - yaw)) < 1.2).length;
      const down = H(x + f[0] * 12, z + f[1] * 12) < H(x, z) - 0.3 ? 1 : 0, low = H(x, z) < ty + 1 ? 1 : 0;
      const s = vis * 10 - near[0].d * 0.35 - Math.abs(r - 18) * 0.25 + down * 6 + low * 2 - behind * 3;
      if (s > bs) { bs = s; best = { x, z, yaw }; }
    }
    }
    if (best) { L.out = [best.x, best.z]; L.outYaw = best.yaw; L.outPass = true; }
  }
}

/** « ↖ Carina · ↑ Capella · ↗ Pollux » : direction de chaque sortie vue depuis le point d'arrivée */
export function exitsText(L, x = L.out[0], z = L.out[1], yaw = L.outYaw) {
  if (!L.exits || !L.exits.length) return L.name;
  const f = [Math.sin(yaw), Math.cos(yaw)], r = [-Math.cos(yaw), Math.sin(yaw)];
  const items = L.exits.map((e) => { const d = [e.ax - x, e.az - z], a = Math.atan2(d[0] * r[0] + d[1] * r[1], d[0] * f[0] + d[1] * f[1]) * 180 / Math.PI; return { e, a }; }).sort((p, q) => p.a - q.a);
  const arrow = (a) => (Math.abs(a) < 22 ? '↑' : Math.abs(a) < 67 ? (a > 0 ? '↗' : '↖') : Math.abs(a) < 140 ? (a > 0 ? '→' : '←') : '↓');
  return items.map(({ e, a }) => arrow(a) + ' ' + e.name).join(' · ');
}
