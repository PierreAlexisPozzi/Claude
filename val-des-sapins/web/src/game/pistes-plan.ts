// @ts-nocheck — module S09
/* S09 : plan des pistes de l'office de tourisme, peint d'après les données du jeu : relief (gridH), forêts (trees), pistes
   (PISTES : tracé, niveau, nom), remontées (LIFTS) et villages. Deux vues sur la même toile (shop-kit.ts, PLAN) :
   - le panorama, vu depuis la vallée (nord) vers les sommets (sud), comme les plans de station ;
   - la vue de dessus, posée sur la maquette en relief.
   Peint une seule fois, à la première visite d'un office ; aucun tirage. */
import { MKA, merge, sheet } from './room-kit';
import { PLAN } from './shop-kit';
import { LEVELS, LIFTS, PISTES } from './pistes';
import { HALF, gridH, trees } from './terrain';
import { villageLabels } from './buildings';

const FN = '"Barlow Condensed", "Arial Narrow", sans-serif';
/** étendue du domaine : pistes et remontées, avec une marge */
export function domain() {
  if (PLAN.dom) return PLAN.dom;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const see = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
  for (const p of PISTES) if (!p.hidden) for (const s of p.samples) see(s.x, s.z);
  for (const L of LIFTS) { see(L.B.x, L.B.z); see(L.T.x, L.T.z); }
  const c = (v) => Math.max(-HALF + 4, Math.min(HALF - 4, v)); return PLAN.dom = { x0: c(x0 - 130), x1: c(x1 + 130), z0: c(z0 - 170), z1: c(z1 + 190) };
}
const colOf = (p) => p.color || (LEVELS[p.lvl] || LEVELS.bleue).c;
export const planPistes = () => PISTES.filter((p) => !p.hidden && p.lvl !== 'track');
const names = (l) => new Set(l.map((p) => p.name)).size;   // une piste en plusieurs tronçons ne compte qu'une fois

export function paintPlan() {
  if (PLAN.done || !PLAN.cv) return; PLAN.done = true;
  const g = PLAN.cv.getContext('2d'), K = PLAN.w / 2048, D = domain();
  panorama(g, K, D); topView(g, K, D); PLAN.tex.needsUpdate = true;
}
function line(g, pts, w, col, dash = []) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineWidth = w; g.strokeStyle = col; g.setLineDash(dash); g.stroke(); g.setLineDash([]); }

function panorama(g, K, D) {
  const W = PLAN.w, H = Math.round(PLAN.pano[3] * PLAN.h), sx = W / (D.x1 - D.x0), yb = H * 0.93;
  let lo = 1e9, hi = -1e9; for (let x = D.x0; x <= D.x1; x += 40) for (let z = D.z0; z <= D.z1; z += 40) { const h = gridH(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const kz = H * 0.3 / (D.z1 - D.z0), kh = H * 0.46 / (hi - lo), Y = (z, h) => yb - (z - D.z0) * kz - (h - lo) * kh, X = (x) => (D.x1 - x) * sx, at = (x, z, up = 0) => [X(x), Y(z, gridH(x, z) + up)];   // regard vers le sud : l'est est à gauche
  const s = g.createLinearGradient(0, 0, 0, H * 0.6); s.addColorStop(0, '#5f9fd0'); s.addColorStop(1, '#dbeaf4'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  // relief : colonne par colonne, du premier plan vers le fond (on ne peint que ce qui dépasse)
  const w2 = Math.round(W / 2), h2 = Math.round(H / 2), im = g.createImageData(w2, h2), px = im.data, dz = 8;
  for (let i = 0; i < w2; i++) {
    const x = D.x1 - (i + 0.5) * 2 / sx; let top = h2;
    for (let z = D.z0 - 60; z <= D.z1; z += dz) {
      const h = gridH(x, Math.max(-HALF + 6, z)), y = Math.max(0, Math.floor(Y(z, h) / 2)); if (y >= top) continue;
      const e = 7, nx = gridH(x - e, z) - gridH(x + e, z), nz = gridH(x, z - e) - gridH(x, z + e), l = Math.hypot(nx, 2 * e, nz), li = Math.max(0, (nx * 0.62 + 2 * e * 0.62 + nz * 0.36) / l), st = 2 * e / l, rock = Math.max(0, Math.min(1, (0.74 - st) * 5)), f = Math.min(1, (z - D.z0) / (D.z1 - D.z0));
      const q = Math.max(0, Math.min(1, (li - 0.45) * 2.1)), r = 118 + 134 * q, gg = 150 + 102 * q, b = 192 + 62 * q, R = r + (88 * q + 74 - r) * rock * 0.75, G = gg + (84 * q + 78 - gg) * rock * 0.75, B = b + (84 * q + 90 - b) * rock * 0.7, hz = f * 0.16;
      for (let y1 = y; y1 < top; y1++) { const o = (y1 * w2 + i) * 4; px[o] = R + (214 - R) * hz; px[o + 1] = G + (230 - G) * hz; px[o + 2] = B + (246 - B) * hz; px[o + 3] = 255; }
      top = y;
    }
  }
  const cv = document.createElement('canvas'); cv.width = w2; cv.height = h2; cv.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, W, H);
  // forêts : petits conifères, du fond vers l'avant
  const N = trees.x.length, step = Math.max(1, Math.floor(N / 9000)), T = []; for (let i = 0; i < N; i += step) { const x = trees.x[i], z = trees.z[i]; if (x > D.x0 && x < D.x1 && z > D.z0 && z < D.z1) T.push([x, z, i]); } T.sort((a, b) => b[1] - a[1]);
  for (const [x, z, i] of T) { const [a, b] = at(x, z), h = (9 + (i % 5)) * K, w = h * 0.52; g.fillStyle = ['#2f5f52', '#3a6d5a', '#27544a'][i % 3]; g.beginPath(); g.moveTo(a, b - h); g.lineTo(a + w / 2, b); g.lineTo(a - w / 2, b); g.fill(); }
  // remontées, puis pistes (liseré blanc)
  g.lineCap = g.lineJoin = 'round';
  const P = planPistes(), path = (p) => p.samples.map((q) => at(q.x, q.z, 1));
  for (const p of P) line(g, path(p), (p.minor || p.link ? 8 : 12) * K, 'rgba(255,255,255,.95)');
  for (const p of P) line(g, path(p), (p.minor || p.link ? 4.5 : 7.5) * K, p.lvl === 'noire' ? '#15181c' : colOf(p));
  for (const L of LIFTS) { const a = at(L.B.x, L.B.z, 10), b = at(L.T.x, L.T.z, 10); line(g, [a, b], 6.5 * K, 'rgba(255,255,255,.85)'); line(g, [a, b], 3.2 * K, '#20262e', L.type === 'tbar' ? [9 * K, 6 * K] : []); for (const [x, y] of [a, b]) { g.fillStyle = '#20262e'; g.beginPath(); g.arc(x, y, 7.5 * K, 0, 7); g.fill(); g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(x, y, 4 * K, 0, 7); g.fill(); } }
  // noms : villages, remontées, pistes, tant qu'il reste de la place
  const used = [[0, 0, 560 * K, 96 * K]]; const label = (t, x, y, fs, fg, bg, w = 700) => { g.font = w + ' ' + fs * K + 'px ' + FN; const l = g.measureText(t).width + 12 * K, h = fs * 1.16 * K; for (const [ox, oy] of [[0, -20], [0, 20], [l / 2 + 12 * K, 0], [-l / 2 - 12 * K, 0], [0, -40], [0, 40]]) { const a = x + ox - l / 2, b = y + (Math.abs(oy) > 1 ? oy * K : 0) - h / 2; if (a < 4 || a + l > W - 4 || b < 4 || b + h > H * 0.9) continue; if (used.some((u) => a < u[2] && a + l > u[0] && b < u[3] && b + h > u[1])) continue; used.push([a, b, a + l, b + h]); g.fillStyle = bg; g.beginPath(); g.roundRect(a, b, l, h, 4 * K); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, a + l / 2, b + h / 2 + 1 * K); return true; } return false; };
  const seen = new Set(); for (const v of villageLabels) { if (seen.has(v.name) || v.x < D.x0 || v.x > D.x1 || v.z < D.z0 || v.z > D.z1) continue; seen.add(v.name); const [x, y] = at(v.x, v.z); label(v.name.toUpperCase(), x, y, 31, '#fff8e6', 'rgba(74,42,24,.92)', 800); }
  const done = new Set();   // les raccords (« Retour… », « Accès… ») sont tracés, sans nom
   for (const p of P) if (!p.minor && !p.link && !done.has(p.name) && !/^(Retour|Départ|Accès|Sortie|Liaison) /.test(p.name)) { done.add(p.name); const q = p.samples[Math.floor(p.samples.length * 0.5)], [x, y] = at(q.x, q.z); label(p.name, x, y, 21, p.lvl === 'noire' ? '#15181c' : colOf(p), 'rgba(255,255,255,.9)', 700); }
  for (const L of LIFTS) { const [a, b] = at((L.B.x + L.T.x) / 2, (L.B.z + L.T.z) / 2, 10); label(L.name.replace(/^(Télésiège|Téléski|Télécabine) /, ''), a, b, 18, '#ffd24a', 'rgba(24,30,38,.88)', 600); }
  // titre et légende : nombres tirés des données
  g.fillStyle = 'rgba(20,38,58,.92)'; g.fillRect(0, 0, 470 * K, 84 * K); g.fillStyle = '#fff4d8'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '800 ' + 66 * K + 'px ' + FN; g.fillText('PLAN DES PISTES', 24 * K, 46 * K);
  const yl = H * 0.905; g.fillStyle = '#14263a'; g.fillRect(0, yl, W, H - yl); let x = 28 * K; const ym = yl + (H - yl) / 2 + 2 * K, main = P.filter((p) => !p.link && !p.minor); g.font = '700 ' + 36 * K + 'px ' + FN;
  for (const [k, n] of [['verte', 'Très facile'], ['bleue', 'Facile'], ['rouge', 'Difficile'], ['noire', 'Très difficile']]) { const c = names(main.filter((p) => p.lvl === k)); if (!c) continue; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 14 * K, ym, 17 * K, 0, 7); g.fill(); g.fillStyle = k === 'noire' ? '#15181c' : LEVELS[k].c; g.beginPath(); g.arc(x + 14 * K, ym, 13 * K, 0, 7); g.fill(); g.fillStyle = '#f4ecd8'; const t = n + ' · ' + c; g.fillText(t, x + 42 * K, ym); x += g.measureText(t).width + 86 * K; }
  g.textAlign = 'right'; g.fillText(names(main) + ' pistes · ' + LIFTS.length + ' remontées', W - 28 * K, ym); PLAN.counts = { pistes: names(main), lifts: LIFTS.length };
}

function topView(g, K, D) {
  const [u, v, a, b] = PLAN.top, X0 = u * PLAN.w, Y0 = v * PLAN.h, W = a * PLAN.w, H = b * PLAN.h, S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), im = c.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = D.x0 + (i + 0.5) / S * (D.x1 - D.x0), z = D.z0 + (j + 0.5) / S * (D.z1 - D.z0), e = 8, nx = gridH(x + e, z) - gridH(x - e, z), nz = gridH(x, z + e) - gridH(x, z - e), st = 2 * e / Math.hypot(nx, 2 * e, nz), k = Math.max(0, Math.min(1, (0.74 - st) * 5)), o = (j * S + i) * 4; im.data[o] = 240 - 110 * k; im.data[o + 1] = 243 - 116 * k; im.data[o + 2] = 247 - 112 * k; im.data[o + 3] = 255; }
  c.putImageData(im, 0, 0); g.save(); g.beginPath(); g.rect(X0, Y0, W, H); g.clip(); g.drawImage(cv, X0, Y0, W, H);
  const at = (x, z) => [X0 + (x - D.x0) / (D.x1 - D.x0) * W, Y0 + (z - D.z0) / (D.z1 - D.z0) * H], N = trees.x.length, step = Math.max(1, Math.floor(N / 9000)); g.fillStyle = 'rgba(52,96,78,.8)';
  for (let i = 0; i < N; i += step) { const [x, y] = at(trees.x[i], trees.z[i]); g.fillRect(x - 2 * K, y - 2 * K, 4.6 * K, 4.6 * K); }
  g.lineCap = g.lineJoin = 'round'; const P = planPistes(); for (const p of P) line(g, p.samples.map((q) => at(q.x, q.z)), 9 * K, '#ffffff'); for (const p of P) line(g, p.samples.map((q) => at(q.x, q.z)), 6 * K, p.lvl === 'noire' ? '#15181c' : colOf(p));
  for (const L of LIFTS) line(g, [at(L.B.x, L.B.z), at(L.T.x, L.T.z)], 3 * K, '#20262e'); g.restore();
}

/** maquette : relief du domaine sur 1 × 1 × 1, vallée du côté du visiteur (+z), avec la vue de dessus pour texture ;
 *  reliefcut : la tranche, de bois */
let HF = null;
const relief = () => { if (HF) return HF; const D = domain(), n = 72, h = new Float32Array((n + 1) * (n + 1)); let lo = 1e9, hi = -1e9; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const v = h[j * (n + 1) + i] = gridH(D.x0 + (i / n) * (D.x1 - D.x0), D.z0 + (j / n) * (D.z1 - D.z0)); lo = Math.min(lo, v); hi = Math.max(hi, v); } return HF = { n, at: (u, v) => 0.12 + 0.88 * (h[Math.round(v * n) * (n + 1) + Math.round(u * n)] - lo) / (hi - lo) }; };
MKA.relief = () => { const { n, at } = relief(), [a, b, w, t] = PLAN.top; return sheet(n, n, (u, v) => [u - 0.5, at(1 - u, v), 0.5 - v], (u, v) => [a + (1 - u) * w, 1 - (b + v * t)]); };
MKA.reliefcut = () => { const { n, at } = relief(), side = (f) => sheet(n, 1, f, (u, v) => [u * 1.2, v * 0.4]); return merge([side((u, v) => [u - 0.5, at(1 - u, 0) * v, 0.5]), side((u, v) => [0.5 - u, at(u, 1) * v, -0.5]), side((u, v) => [0.5, at(0, u) * v, 0.5 - u]), side((u, v) => [-0.5, at(1, 1 - u) * v, u - 0.5])]); };
