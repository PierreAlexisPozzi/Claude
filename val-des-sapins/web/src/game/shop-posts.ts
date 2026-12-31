// @ts-nocheck — module S09
/* S09, lot 3 : postes de contrôle et de commande des remontées. Pupitre incliné (clé, boutons, voyants, cadrans, arrêt
   d'urgence), lampe de bureau, radio, téléphone, thermos, fauteuil, vestiaire, extincteur, armoire électrique, et plan de
   ligne. Même règle que shop-decor.ts : tout se pose dans un repère de meuble (Fr) ; seul R.r tire au sort.
   Le plan de ligne est tiré des données du jeu : terrain sous le câble (gridH), câble (L.up), pylônes (towerList). Une seule
   toile pour tous les postes, repeinte à l'entrée (Room.after) : aucune texture créée ni perdue d'un poste à l'autre.
   Les imprimés du lot 3 (planche de shop-kit.ts, y ≥ 2048 et bande y = 828 à 956) sont tous déclarés ici. */
import * as THREE from 'three';
import { IS_TOUCH, colorCanvasTex } from './core';
import { towerList } from './lifts';
import { pbr } from './materials';
import { ALT0, gridH } from './terrain';
import { MKA, lathe, merge } from './room-kit';
import { dk, glow } from './room-decor';
import { TAU, addCell, blk, board, cellUV, fir, flatTint, loft, peak, q, tri, txt } from './shop-kit';
import { boots2, helmet, print, wallF } from './shop-decor';
import { jacketNear, tf } from './shop-stands';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y1 = V(0, 1, 0);

/* ---------------- imprimés ---------------- */
[['sign_banque', 'BANQUE DU VAL', '#22384a', '#f0dcae'], ['sign_agence', 'AGENCE DU VAL', '#24443c', '#f3ead2'], ['sign_pharma', 'PHARMACIE', '#e9efe6', '#2a6a4c'], ['sign_laverie', 'LAVERIE', '#e6ebe9', '#2f5a72']].forEach(([n, t, b, c], i) => addCell(n, (i % 2) * 404, 2052 + (i >> 1) * 68, 400, 64, board(t, b, c)));
addCell('cahier', 808, 2052, 104, 130, (g) => { g.fillStyle = '#f3ecd8'; g.fillRect(0, 0, 104, 130); txt(g, 'CAHIER DE BORD', 52, 12, 13, '#2f4a5a', { w: 800 }); g.fillStyle = '#b9c4c8'; for (let i = 0; i < 9; i++) g.fillRect(8, 24 + i * 11.5, 88, 1); g.fillStyle = '#c9584a'; g.fillRect(26, 20, 1, 106); g.strokeStyle = '#2a4a7a'; g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { g.beginPath(); for (let k = 0; k <= 16 - ((i * 5) % 7); k++) g[k ? 'lineTo' : 'moveTo'](30 + k * 4, 31 + i * 11.5 + Math.sin(k * 2.3 + i * 1.7) * 2.4); g.stroke(); txt(g, 8 + i + ' h', 17, 30 + i * 11.5, 9, '#2a4a7a'); } });
addCell('consigne', 916, 2052, 104, 130, (g) => { g.fillStyle = '#f1ead9'; g.fillRect(0, 0, 104, 130); g.fillStyle = '#8a2a20'; g.fillRect(0, 0, 104, 24); txt(g, 'CONSIGNES', 52, 13, 17, '#f7f0dc', { w: 800 }); ['Vent fort : ralentis', 'Doute : arrête', 'Annonce à la radio', 'Contrôle le quai', 'Relance à vue'].forEach((t, i) => { g.fillStyle = '#8a2a20'; g.fillRect(8, 35 + i * 19, 5, 5); txt(g, t, 18, 38 + i * 19, 12, '#2a2f34', { a: 'left', max: 82 }); }); });
const gauge = (t, u, n, red) => (g) => {   // cadran à aiguille (l'aiguille est posée en relief)
  g.fillStyle = '#efe8d6'; g.fillRect(0, 0, 96, 96); const a = (k) => Math.PI * (0.8 + 1.4 * k); g.lineWidth = 5; g.strokeStyle = '#4a7a5a'; g.beginPath(); g.arc(48, 50, 35, a(0), a(red)); g.stroke(); g.strokeStyle = '#b8382a'; g.beginPath(); g.arc(48, 50, 35, a(red), a(1)); g.stroke();
  g.strokeStyle = '#26282a'; for (let i = 0; i <= n * 2; i++) { const b = a(i / (n * 2)), r = i % 2 ? 27 : 24; g.lineWidth = i % 2 ? 1 : 2; g.beginPath(); g.moveTo(48 + Math.cos(b) * 32, 50 + Math.sin(b) * 32); g.lineTo(48 + Math.cos(b) * r, 50 + Math.sin(b) * r); g.stroke(); if (!(i % 4)) txt(g, String(i / 2), 48 + Math.cos(b) * 17, 50 + Math.sin(b) * 17, 11, '#26282a'); }
  txt(g, t, 48, 76, 11, '#26282a', { w: 800 }); txt(g, u, 48, 87, 9, '#5a5c5e');
};
addCell('jauge0', 200, 830, 96, 96, gauge('CONSIGNE', 'm/s', 8, 0.88)); addCell('jauge1', 300, 830, 96, 96, gauge('TENSION', 'x 10 bar', 8, 0.75));
addCell('urgence', 400, 830, 96, 96, (g) => { g.fillStyle = '#e9b81c'; g.fillRect(0, 0, 96, 96); g.strokeStyle = '#1c1a16'; g.lineWidth = 2; g.strokeRect(4, 4, 88, 88); txt(g, 'ARRÊT', 48, 14, 15, '#1c1a16', { w: 800 }); txt(g, 'D’URGENCE', 48, 83, 15, '#1c1a16', { w: 800 }); });
addCell('danger', 500, 830, 96, 96, (g) => { g.fillStyle = '#e9b81c'; g.fillRect(0, 0, 96, 96); tri(g, '#1c1a16', 48, 8, 84, 74); tri(g, '#e9b81c', 48, 22, 60, 54); g.fillStyle = '#1c1a16'; g.beginPath(); [[52, 32], [40, 56], [48, 56], [43, 74], [58, 50], [50, 50], [56, 32]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); txt(g, 'ARMOIRE ÉLECTRIQUE', 48, 89, 9, '#1c1a16', { w: 800 }); });
addCell('extinct', 600, 830, 96, 48, (g) => { g.fillStyle = '#b3241c'; g.fillRect(0, 0, 96, 48); txt(g, 'EXTINCTEUR', 48, 25, 19, '#f7f0e2', { w: 800, max: 86 }); });
addCell('guichet', 600, 882, 96, 44, (g) => { g.fillStyle = '#22384a'; g.fillRect(0, 0, 96, 44); txt(g, 'GUICHET', 48, 23, 22, '#f0dcae', { w: 800, max: 84 }); });
['EXPLOITATION', 'ENTRETIEN', 'SÉCURITÉ', 'MÉTÉO'].forEach((t, i) => addCell('dos' + i, 700 + i * 32, 830, 28, 92, (g) => { g.fillStyle = '#f1ead6'; g.fillRect(0, 0, 28, 92); g.translate(14, 46); g.rotate(-Math.PI / 2); txt(g, t, 0, 1, 14, '#2a2f34', { max: 82 }); }));
addCell('touches', 832, 918, 38, 38, (g) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, 38, 38); for (let i = 0; i < 12; i++) { g.fillStyle = '#d9d4c6'; g.fillRect(3 + (i % 3) * 11.5, 2 + ((i / 3) | 0) * 9, 9, 7); txt(g, '123456789*0#'[i], 7.5 + (i % 3) * 11.5, 6 + ((i / 3) | 0) * 9, 7, '#1c1d20'); } });
addCell('secours', 868, 2608, 152, 128, (g) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 152, 128); g.fillStyle = '#24506e'; g.fillRect(0, 0, 152, 26); txt(g, 'NUMÉROS UTILES', 76, 14, 18, '#f7f0dc', { w: 800 }); [['Pisteurs', '01'], ['Secours', '02'], ['Entretien', '03'], ['Dameuses', '04'], ['Direction', '05']].forEach(([a, b], i) => { txt(g, a, 12, 42 + i * 18, 15, '#2a2f34', { a: 'left' }); txt(g, b, 140, 42 + i * 18, 15, '#8a2a20', { a: 'right', w: 800 }); }); });

/* face du pupitre : 1020 × 180 points pour 2,30 × 0,406 m ; les commandes en relief se posent aux mêmes abscisses */
const PW = 2.3, PK = PW / 1020, KEY = [54, 104], GO = [136, 104], HALT = [212, 104], G0 = [338, 92], POT = [440, 100], LAMPS = [520, 74], G1 = [838, 92], URG = [956, 92];
const TEMOINS = ['VENT', 'QUAI', 'FREIN', 'CÂBLE', 'TENSION', 'RÉSEAU', 'GARE', 'PYLÔNES', 'RADIO', 'SECOURS'];
addCell('pupitre', 0, 2424, 1020, 180, (g) => {
  g.fillStyle = '#39413f'; g.fillRect(0, 0, 1020, 180); const box = (x, w, t) => { g.fillStyle = '#434c49'; g.fillRect(x, 10, w, 160); g.strokeStyle = '#a9ab9c'; g.lineWidth = 1.5; g.strokeRect(x, 10, w, 160); g.fillStyle = '#434c49'; const n = t.length * 7.4 + 16; g.fillRect(x + w / 2 - n / 2, 4, n, 14); txt(g, t, x + w / 2, 13, 17, '#efe8d2', { w: 800 }); };
  box(10, 248, 'COMMANDE'); box(270, 222, 'VITESSE'); box(504, 256, 'SÉCURITÉS'); box(772, 128, 'CÂBLE');
  for (const [p, t] of [[KEY, 'CLÉ'], [GO, 'MARCHE'], [HALT, 'ARRÊT']]) txt(g, t, p[0], 152, 18, '#efe8d2'); txt(g, '0', KEY[0] - 34, 82, 17, '#efe8d2'); txt(g, 'I', KEY[0] + 34, 82, 17, '#efe8d2');
  g.strokeStyle = '#efe8d2'; for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + 0.15 * i); g.lineWidth = i % 5 ? 1.5 : 3; g.beginPath(); g.moveTo(POT[0] + Math.cos(a) * 28, POT[1] + Math.sin(a) * 28); g.lineTo(POT[0] + Math.cos(a) * 37, POT[1] + Math.sin(a) * 37); g.stroke(); } txt(g, 'LENT', POT[0] - 27, 152, 14, '#efe8d2'); txt(g, 'RAPIDE', POT[0] + 27, 152, 14, '#efe8d2');
  TEMOINS.forEach((t, i) => txt(g, t, LAMPS[0] + 16 + (i % 5) * 48, LAMPS[1] + 28 + ((i / 5) | 0) * 62, 12.5, '#efe8d2', { max: 46 }));
});

/* ---------------- plan de ligne ---------------- */
const LIGNE = { w: IS_TOUCH ? 768 : 1536, h: IS_TOUCH ? 128 : 256, cv: null, tex: null };
export const POST_MK = {
  ligne: () => { const cv = (LIGNE.cv = document.createElement('canvas')); cv.width = LIGNE.w; cv.height = LIGNE.h; LIGNE.tex = colorCanvasTex(cv); LIGNE.tex.anisotropy = 8; return pbr({ roughness: 0.6, map: LIGNE.tex }, [0.0, 0.05, 2]); },
};
const m0 = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');
/** profil en long de la remontée L ; top : le poste est à la gare amont */
export function paintLigne(L, top) {
  if (!LIGNE.cv) return; const g = LIGNE.cv.getContext('2d'), W = 1536, H = 256; g.save(); g.scale(LIGNE.w / W, LIGNE.h / H);
  const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#dfe5e0'); s.addColorStop(1, '#f0ead9'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  const P = L.up.pts, n = P.length, l = Math.hypot(P[n - 1].x - P[0].x, P[n - 1].z - P[0].z) || 1, ux = (P[n - 1].x - P[0].x) / l, uz = (P[n - 1].z - P[0].z) / l, at = (p) => (p.x - P[0].x) * ux + (p.z - P[0].z) * uz, N = 150, G = Array.from({ length: N + 1 }, (_, i) => gridH(P[0].x + (ux * l * i) / N, P[0].z + (uz * l * i) / N));
  let lo = Math.min(...G), hi = Math.max(...G, ...P.map((p) => p.y)); const k = Math.min(116 / (hi - lo), 1240 / l), X = (d) => 148 + (d / l) * 1240, Y = (y) => 226 - (y - lo) * k * (116 / (hi - lo) > k ? Math.min(2.2, 116 / (hi - lo) / k) : 1);
  // montagnes au loin, terrain enneigé, câble et pylônes
  g.globalAlpha = 0.5; for (let i = 0; i < 9; i++) peak(g, '#b4c3c6', '#eef1ec', 90 + i * 172, 226, 250, 74 + ((i * 37) % 40)); g.globalAlpha = 1;
  g.beginPath(); g.moveTo(40, H); g.lineTo(40, Y(G[0])); G.forEach((y, i) => g.lineTo(X((l * i) / N), Y(y))); g.lineTo(W - 40, Y(G[N])); g.lineTo(W - 40, H); g.closePath(); { const w = g.createLinearGradient(0, 90, 0, H); w.addColorStop(0, '#fbfaf4'); w.addColorStop(1, '#c9d6da'); g.fillStyle = w; g.fill(); } g.strokeStyle = '#7f9298'; g.lineWidth = 3; g.stroke();
  for (let i = 0; i < 26; i++) { const t = ((i * 61) % 97) / 97, y = Y(G[Math.round(t * N)]) + 14 + ((i * 29) % 22); if (y < H - 4) fir(g, X(t * l), y, 13 + ((i * 7) % 8), '#4a6b58'); }
  let np = 0; g.strokeStyle = '#3a4448'; g.fillStyle = '#3a4448'; for (const t of towerList) { const d = (t.x - P[0].x) * ux + (t.z - P[0].z) * uz, e = Math.abs((t.x - P[0].x) * uz - (t.z - P[0].z) * ux); if (e > L.off + 0.6 || d < 1 || d > l - 1) continue; np++; g.lineWidth = 4; g.beginPath(); g.moveTo(X(d), Y(t.g)); g.lineTo(X(d), Y(t.top)); g.stroke(); g.fillRect(X(d) - 9, Y(t.top) - 2, 18, 4); }
  g.strokeStyle = '#b3382a'; g.lineWidth = 3; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(X(at(p)), Y(p.y)) : g.moveTo(X(at(p)), Y(p.y)))); g.stroke();
  for (const [i, nm] of [[0, 'AVAL'], [1, 'AMONT']]) { const x = X(i * l), y = Y(G[i * N]), here = !!top === !!i, a = i ? 'left' : 'right', dx = i ? 30 : -30; g.fillStyle = here ? '#d9982a' : '#3a4448'; g.fillRect(x - 21, y - 26, 42, 27); tri(g, here ? '#b3781a' : '#262e31', x, y - 40, 54, 15); txt(g, nm, x + dx, y - 42, 27, '#26343a', { a, w: 800 }); txt(g, m0(G[i * N] + ALT0) + ' m', x + dx, y - 15, 28, '#8a2a20', { a, w: 800 }); if (here) { /* à l'amont, sous la gare : au-dessus, il toucherait le bandeau */ const w = 100, t = i ? y + 16 : y - 78; g.fillStyle = '#d9982a'; g.fillRect(x - w / 2, t, w, 28); if (i) tri(g, '#d9982a', x, y + 4, 16, 13); else tri(g, '#d9982a', x, y - 38, 16, -13); txt(g, 'TU ES ICI', x, t + 15, 21, '#26201a', { w: 800 }); } }
  g.fillStyle = '#24443c'; g.fillRect(0, 0, W, 44); txt(g, L.name.toUpperCase(), 24, 24, 32, '#f3ead2', { a: 'left', w: 800 }); txt(g, `${m0(L.total)} m de ligne  ·  ${m0(Math.abs(G[N] - G[0]))} m de dénivelé  ·  ${np} pylônes`, W - 24, 24, 31, '#f0c66a', { a: 'right' });
  g.restore(); LIGNE.tex.needsUpdate = true;
}
/** plan de ligne encadré ; w × w/6, centré à la hauteur y */
export function lignePlan(R, f, L, top, y, w, frame) { const h = w / 6; f.box('wood', 0, y, 0.012, w + 0.07, h + 0.06, 0.024, frame); f.at('plligne', 'ligne', 0, y, 0.026, w, h, 1, '#ffffff'); R.after = () => paintLigne(L, top); }

/* ---------------- formes ---------------- */
const helix = (L, sag, r, n) => { const c = new THREE.Curve(); c.getPoint = (t) => V(t * L, -sag * 4 * t * (1 - t) + r * Math.cos(t * n * TAU), r * Math.sin(t * n * TAU)); return new THREE.TubeGeometry(c, n * (IS_TOUCH ? 5 : 9), 0.0026, 4); };
Object.assign(MKA, {
  plligne: () => new THREE.PlaneGeometry(1, 1),
  // coque du pupitre (1 m de long le long de x) : nez bas à l'avant, face inclinée, dos droit
  coque: () => { const s = new THREE.Shape([[-0.13, 0], [-0.13, 0.026], [-0.115, 0.036], [0.27, 0.208], [0.36, 0.208], [0.375, 0.195], [0.375, 0]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); return g.translate(0, 0, -0.5).rotateY(Math.PI / 2); },   // z = -a
  bague: () => lathe([[0, 0.003], [0.0165, 0.003], [0.0165, 0.007], [0.021, 0.005], [0.022, 0]].reverse(), q(18)),
  touche: () => lathe([[0.0158, 0], [0.0158, 0.013], [0.0135, 0.0155], [0, 0.0158]], q(16)), temoin: () => lathe([[0.012, 0], [0.012, 0.007], [0.0085, 0.0125], [0, 0.0145]], q(14)),
  champignon: () => lathe([[0.017, 0], [0.017, 0.022], [0.038, 0.027], [0.041, 0.035], [0.037, 0.046], [0.022, 0.053], [0, 0.055]], q(28)),
  // molette graduée : jupe cannelée et repère clair (vers −z : le haut du pupitre)
  molette: () => merge([lathe([[0.03, 0], [0.03, 0.006], [0.023, 0.009], [0.0205, 0.027], [0.018, 0.03], [0, 0.0305]], q(20)), flatTint(new THREE.BoxGeometry(0.004, 0.003, 0.018).translate(0, 0.0312, -0.01), [9, 9, 8.4])]),
  cle: () => merge([lathe([[0, 0.012], [0.0135, 0.012], [0.017, 0.008], [0.017, 0]].reverse(), q(18)), new THREE.BoxGeometry(0.0035, 0.024, 0.009).translate(0, 0.022, 0), new THREE.TorusGeometry(0.0125, 0.0032, 6, q(16)).rotateY(Math.PI / 2).translate(0, 0.046, 0)]),
  // combiné posé (le long de x) : poignée cintrée, écouteur et micro
  combine: () => merge([loft(q(12), q(12), [[0, -0.1, 0, 0.013, 0.021, 3], [0, -0.05, 0.012, 0.012, 0.018, 3], [0, 0, 0.016, 0.012, 0.017, 3], [0, 0.05, 0.012, 0.012, 0.018, 3], [0, 0.1, 0, 0.013, 0.021, 3]]).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.03, 0), ...[-1, 1].map((s) => lathe([[0, 0], [0.022, 0], [0.027, 0.006], [0.026, 0.026], [0.018, 0.04], [0, 0.043]], q(18)).translate(s * 0.088, 0, 0))]),
  // boîtier en coin (téléphone, chargeur) : 1 × 1 × 1, l'avant deux fois plus bas que l'arrière
  coin: () => { const s = new THREE.Shape([[-0.5, 0], [-0.5, 0.42], [-0.46, 0.5], [0.44, 1], [0.5, 0.96], [0.5, 0]].map(([a, b]) => new THREE.Vector2(a, b))); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2); },
  spirale: () => helix(0.3, 0.05, 0.0075, 22), talkie: () => merge([blk(0.056, 0.125, 0.034, 5, 0.12), new THREE.CylinderGeometry(0.0055, 0.0065, 0.13, 8).translate(0.018, 0.185, 0), new THREE.CylinderGeometry(0.008, 0.008, 0.014, 10).translate(-0.014, 0.131, 0), flatTint(new THREE.BoxGeometry(0.036, 0.022, 0.003).translate(0, 0.096, 0.0175), [2.4, 3.4, 2.2]), ...[0, 1, 2, 3].map((i) => flatTint(new THREE.BoxGeometry(0.034, 0.003, 0.003).translate(0, 0.03 + i * 0.009, 0.0175), [0.35, 0.35, 0.35]))]),
  thermos: () => lathe([[0, 0], [0.041, 0], [0.043, 0.004], [0.043, 0.012], [0.0415, 0.014], [0.0415, 0.205], [0.0435, 0.208], [0.0435, 0.216], [0.035, 0.222], [0, 0.222]], q(26)), gobelet: () => lathe([[0.037, 0.218], [0.041, 0.22], [0.0385, 0.288], [0.034, 0.294], [0, 0.295]], q(24)),
  // extincteur debout (0,52 m) : corps, puis tête, poignée, flexible et diffuseur
  bouteille: () => lathe([[0, 0], [0.068, 0], [0.074, 0.008], [0.074, 0.36], [0.066, 0.4], [0.04, 0.428], [0.022, 0.436], [0, 0.437]], q(26)),
  robinet: () => { const c = new THREE.CatmullRomCurve3([V(0.02, 0.458, 0), V(0.075, 0.47, 0.02), V(0.112, 0.38, 0.035), V(0.1, 0.22, 0.045), V(0.094, 0.12, 0.045)]); return merge([new THREE.CylinderGeometry(0.017, 0.022, 0.05, 12).translate(0, 0.455, 0), new THREE.BoxGeometry(0.02, 0.01, 0.12).rotateX(0.18).translate(0, 0.49, 0.045), new THREE.BoxGeometry(0.018, 0.008, 0.105).rotateX(-0.12).translate(0, 0.468, 0.045), new THREE.TubeGeometry(c, q(20), 0.009, 7), new THREE.CylinderGeometry(0.011, 0.019, 0.1, 12).translate(0.094, 0.085, 0.045)]); },
  // piètement de fauteuil : cinq branches, roulettes, colonne
  pied5: () => { const g = [new THREE.CylinderGeometry(0.024, 0.024, 0.3, 14).translate(0, 0.27, 0), new THREE.CylinderGeometry(0.036, 0.042, 0.1, 16).translate(0, 0.125, 0)]; for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5, put = (o) => g.push(o.rotateY(a)); put(blk(0.05, 0.034, 0.27, 6, 0.2).rotateX(0.08).translate(0, 0.076, 0.15)); for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.027, 0.027, 0.018, 12).rotateZ(Math.PI / 2).translate(s * 0.013, 0.027, 0.272)); } return merge(g); },
  cadranrond: () => { const g = new THREE.CircleGeometry(0.5, q(40)), [a, b, c, d] = cellUV('cadran'), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, a + (c - a) * t.getX(i), b + (d - b) * t.getY(i)); return g; },
  jumelles: () => merge([...[-1, 1].map((s) => lathe([[0, 0], [0.026, 0], [0.027, 0.05], [0.019, 0.075], [0.016, 0.125], [0.019, 0.128], [0.019, 0.145], [0, 0.146]], q(16)).translate(s * 0.033, 0, 0)), new THREE.BoxGeometry(0.05, 0.05, 0.018).translate(0, 0.075, 0), new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10).translate(0, 0.11, 0)]),
  carafe: () => lathe([[0.05, 0], [0.062, 0.008], [0.066, 0.05], [0.052, 0.09], [0.047, 0.1], [0.052, 0.108]], q(22)),
});

/* ---------------- pupitre ---------------- */
/** repère de la face inclinée ; on(atome, matière, point du dessin, échelle, couleur) : l'axe de l'atome sort de la face */
function facing(f, y) {
  const T = tf(f, 0, y + 0.036, 0.115, -1.1506), o = T.P(0, 0, 0), ax = (a, b, c) => { const p = T.P(a, b, c); return V(p[0] - o[0], p[1] - o[1], p[2] - o[2]); }, u = ax(1, 0, 0), v = ax(0, 1, 0), n = ax(0, 0, 1), w = v.clone().negate();
  T.on = (atom, mat, [px, py], s, col, spin = 0, h = 0.002) => { const p = T.P((px - 510) * PK, 0.211 - (py - 90) * PK, h), c = Math.cos(spin), k = Math.sin(spin); f.R.put(atom, mat, p[0], p[1], p[2], u.clone().multiplyScalar(c).addScaledVector(w, k), n, w.clone().multiplyScalar(c).addScaledVector(u, -k), s, s, s, col); };
  return T;
}
/** pupitre de commande : caissons, plateau, coque inclinée et commandes ; renvoie la hauteur du plateau */
export function pupitre(f, len, L, P, k = 0) {
  const R = f.R, y = 0.8, d = 0.78, cw = 0.6;
  for (const s of [-1, 1]) {   // caissons à tiroirs, de part et d'autre de la place assise
    const x = s * (len / 2 - cw / 2 - 0.02); f.box('iron', x, 0.41, 0, cw, 0.72, d - 0.08, P.corps); f.box('iron', x, 0.03, -0.02, cw - 0.06, 0.06, d - 0.16, dk(P.corps, 0.4));
    for (let i = 0; i < 3; i++) { const h = i ? 0.2 : 0.26, yy = i ? 0.67 - (i - 1) * 0.215 : 0.195; f.box('iron', x, yy, d / 2 - 0.036, cw - 0.03, h, 0.018, R.jit(P.corps, 0.06)); f.box('steel', x, yy + h / 2 - 0.045, d / 2 - 0.018, 0.16, 0.014, 0.022, '#b9b6ae'); }
  }
  f.box('iron', 0, 0.42, -d / 2 + 0.06, len - 0.1, 0.7, 0.03, dk(P.corps, 0.8)); f.box('wood', 0, y - 0.018, 0, len, 0.036, d, P.plateau); f.box('iron', 0, y - 0.018, d / 2 + 0.003, len + 0.004, 0.04, 0.01, dk(P.corps, 0.7)); f.solid(0, 0, len, d);
  f.at('coque', 'iron', 0, y, 0, len - 0.06, 1, 1, dk(P.corps, 1.05)); for (const s of [-1, 1]) f.at('coque', 'wood', s * (len / 2 - 0.02), y, 0, 0.03, 1.03, 1.02, P.plateau);
  const T = facing(f, y);
  // rien ici ne dépend de la marche ou de l'arrêt : la coque est fondue à l'entrée, seuls les écrans vivent (consigne, pas vitesse)
  T.at('box', 'iron', 0, 0.211, -0.004, PW + 0.02, 0.418, 0.01, '#1f2423'); T.at('pr_pupitre', 'print', 0, 0.211, 0.0015, PW, 0.406, 1, '#ffffff');
  const bouton = (p, col, s) => { T.on('bague', 'steel', p, s, '#c9c6bc'); T.on('touche', 'plastic', p, s, col); };
  T.on('cle', 'brass', KEY, 1.5, '#d0ac5c', 0.5); bouton(GO, '#2a9a52', 1.7); bouton(HALT, '#a8221a', 1.7); T.on('bague', 'steel', POT, 1.9, '#b9b6ae'); T.on('molette', 'plastic', POT, 1.15, '#17181a', 2.1 + 0.4);
  for (const [p, c, v] of [[G0, 'jauge0', L.speed / 8], [G1, 'jauge1', 0.52 + 0.04 * (k % 4)]]) {   // cadrans et aiguilles
    const [a, b] = [(p[0] - 510) * PK, 0.211 - (p[1] - 90) * PK];
    T.box('iron', a, b, 0.004, 0.196, 0.196, 0.012, '#1a1d1c'); for (const s of [-1, 1]) for (const e of [-1, 1]) T.on('temoin', 'steel', [p[0] + s * 39, p[1] + e * 39], 0.42, '#c9c6bc'); T.at('pr_' + c, 'print', a, b, 0.0112, 0.172, 0.172, 1, '#ffffff');
    aiguille(T, a, b - 0.0035, Math.PI * (0.8 + 1.4 * v), 0.056);
  }
  for (let i = 0; i < 10; i++) { const p = [LAMPS[0] + 16 + (i % 5) * 48, LAMPS[1] + ((i / 5) | 0) * 62 - 6], c = i === (k + 3) % 10 ? glow(2.2, 1.0, 0.12) : i === 9 ? null : glow(0.12, 1.7, 0.4); T.on('bague', 'steel', p, 0.8, '#b9b6ae'); T.on('temoin', c ? 'lit' : 'plastic', p, 1, c || '#4a1812'); }
  { const a = (URG[0] - 510) * PK, b = 0.211 - (URG[1] - 90) * PK; T.box('plastic', a, b, 0.012, 0.2, 0.2, 0.024, '#d9a81c'); T.at('pr_urgence', 'print', a, b, 0.0246, 0.19, 0.19, 1, '#ffffff'); T.on('champignon', 'plastic', URG, 1.35, '#c01a14', 0, 0.024); }
  return y;
}
function aiguille(T, a, b, g, l) { const p = T.P(a + Math.cos(g) * l * 0.5, b - Math.sin(g) * l * 0.5, 0.0155), o = T.P(0, 0, 0), e = (x, y, z) => { const r = T.P(x, y, z); return V(r[0] - o[0], r[1] - o[1], r[2] - o[2]); }; T.R.put('box', 'plastic', p[0], p[1], p[2], e(-Math.sin(g), -Math.cos(g), 0), e(Math.cos(g), -Math.sin(g), 0), e(0, 0, 1), 0.0045, l, 0.002, '#a8221a'); }

/* ---------------- objets du poste ---------------- */
/** lampe d'architecte : socle, deux bras, abat-jour conique ; éclaire le plateau et porte les ombres de la pièce */
export function deskLamp(R, f, x, y, z, a, col, o = {}) {
  const g = f.sub(x, z, a), s = 0.62, P = [[0, y + 0.02, 0], [0, y + 0.3, -0.13], [0, y + 0.52, 0.12]], w = (p) => { const [px, pz] = g.p(p[0], p[2]); return [px, p[1], pz]; };
  g.at('round', 'iron', 0, y + 0.012, 0, 0.19, 0.024, 0.19, col); for (const e of [-0.014, 0.014]) for (let i = 0; i < 2; i++) R.seg('steel', w([e, P[i][1], P[i][2]]), w([e, P[i + 1][1], P[i + 1][2]]), 0.0085, '#c4c0b6'); for (const p of P) { const [px, py, pz] = w(p); R.put('disc', 'iron', px, py, pz, Y1.clone().negate(), g.u, g.n, 0.036, 0.046, 0.036, col); }
  const t = -0.32, hy = y + 0.44, hz = 0.2; g.tilt('cone', 'iron', 0, hy, hz, s, s, s, t, col); g.tilt('conein', 'linen', 0, hy, hz, s, s, s, t, '#efe2c4'); g.k('globe', 'lit', 0, hy + 0.045, hz - 0.012, 0.056, glow(6, 4.1, 2.1));
  const [lx, lz] = g.p(0, hz + 0.012); R.lights.push({ x: lx, y: hy - 0.015, z: lz, col: new THREE.Color(1, 0.69, 0.38), I: o.I || 4.6, key: 1 });
}
/** fauteuil d'opérateur : assise et dossier rembourrés, accoudoirs, piètement à roulettes ; l'avant est +z */
export function fauteuil(f, col) {
  f.k('pied5', 'plastic', 0, 0, 0, 1, '#1d1f21'); f.at('pillow', 'fabric', 0, 0.475, 0.0, 0.52, 0.14, 0.52, col); f.box('plastic', 0, 0.42, 0, 0.4, 0.03, 0.4, '#1d1f21');
  f.tilt('pillow', 'fabric', 0, 0.82, -0.275, 0.47, 0.56, 0.13, -0.14, col); f.tilt('box', 'plastic', 0, 0.62, -0.32, 0.07, 0.42, 0.02, -0.14, '#1d1f21'); for (const s of [-1, 1]) { f.box('plastic', s * 0.27, 0.56, -0.02, 0.022, 0.22, 0.05, '#1d1f21'); f.at('pillow', 'plastic', s * 0.27, 0.685, 0.01, 0.065, 0.045, 0.27, '#26282a'); } f.solid(0, -0.03, 0.58, 0.62);
}
/** téléphone de poste : boîtier incliné, combiné, clavier */
export function phone(f, x, y, z, a, col) { const g = f.sub(x, z, a); g.at('coin', 'plastic', 0, y, 0, 0.2, 0.085, 0.2, col); g.k('combine', 'plastic', 0, y + 0.074, -0.052, 1.02, dk(col, 0.9)); g.tilt('pr_touches', 'print', 0, y + 0.0545, 0.048, 0.085, 0.085, 1, -1.34, '#ffffff'); const [px, pz] = g.p(-0.1, 0.0); f.R.put('spirale', 'plastic', px, y + 0.02, pz, g.n.clone().negate(), Y1, g.u, 0.62, 0.3, 0.9, '#17181a'); }
/** radio de bord : boîtier, afficheur, haut-parleur, micro à main et son cordon, antenne */
export function radio(f, x, y, z, a, s = -1) {   // s : côté du micro
  const g = f.sub(x, z, a), k = '#24282a'; g.box('iron', 0, y + 0.06, 0, 0.27, 0.105, 0.2, k); g.box('steel', 0, y + 0.06, 0.101, 0.262, 0.096, 0.004, '#3a3f41'); for (let i = 0; i < 7; i++) g.box('plastic', -0.08, y + 0.03 + i * 0.01, 0.104, 0.075, 0.0045, 0.002, '#0f1011'); g.box('lit', 0.045, y + 0.078, 0.1035, 0.085, 0.032, 0.002, glow(0.95, 0.42, 0.08));
  for (const [kx, r] of [[0.015, 0.8], [0.055, 0.8], [0.108, 1.15]]) g.tilt('molette', 'plastic', kx, y + (r > 1 ? 0.07 : 0.032), 0.103, 0.62 * r, 0.62 * r, 0.62 * r, Math.PI / 2, '#101112'); g.box('lit', 0.108, y + 0.028, 0.104, 0.008, 0.008, 0.003, glow(0.2, 2.2, 0.5)); g.at('disc', 'iron', 0.11, y + 0.24, -0.07, 0.006, 0.26, 0.006, '#17181a');
  const h = g.sub(s * 0.215, 0.05, -s * 0.35); h.at('talkie', 'plastic', 0, y, 0, 1, 0.8, 1, '#1b1d1f'); const [px, pz] = g.p(s > 0 ? 0.04 : -0.2, 0.115); f.R.put('spirale', 'plastic', px, y + 0.012, pz, g.u, Y1, g.n, 0.52, 0.5, 1, '#121314');
}
export function talkie(f, x, y, z, a) { const g = f.sub(x, z, a); g.at('coin', 'plastic', 0, y, 0, 0.085, 0.05, 0.1, '#17181a'); g.k('talkie', 'plastic', 0, y + 0.022, -0.004, 1, '#2a2d2f'); g.box('lit', 0.026, y + 0.026, 0.046, 0.006, 0.006, 0.003, glow(0.2, 2.2, 0.5)); }
export function thermos(f, x, y, z, col) { f.k('thermos', 'steel', x, y, z, 1.08, col || '#b9b6ae'); f.k('gobelet', 'plastic', x, y, z, 1.08, '#1f2224'); f.box('plastic', x + 0.056, y + 0.13, z, 0.014, 0.12, 0.02, '#1f2224'); }
/** cahier de bord ouvert, stylo */
export function logbook(f, x, y, z, a) { const g = f.sub(x, z, a); g.box('fabric', 0, y + 0.004, 0, 0.4, 0.008, 0.27, '#7a2a22'); for (const s of [-1, 1]) { g.box('linen', s * 0.097, y + 0.012, 0, 0.188, 0.012, 0.25, '#efe8d4'); g.tilt('pr_cahier', 'print', s * 0.097, y + 0.0186, 0, 0.186, 0.246, 1, -Math.PI / 2, '#ffffff'); } g.sub(0.13, 0.03, 0.9).rod('plastic', 0, y + 0.024, 0, 0.14, 0.009, '#24407a'); }
export function mug(f, x, y, z, a, col) { const g = f.sub(x, z, a); g.k('mug', 'ceramic', 0, y, 0, 1.05, col); g.at('disc', 'fabric', 0, y + 0.078, 0, 0.066, 0.003, 0.066, '#2a150a'); }
/** extincteur à son support et sa plaque (repère f : dos au mur) */
export function extinct(f, y = 0.42) { f.box('iron', 0, y + 0.2, 0.012, 0.09, 0.3, 0.02, '#3a3c3e'); f.k('bouteille', 'ceramic', 0, y, 0.1, 1, '#a8160f'); f.k('robinet', 'iron', 0, y, 0.1, 1, '#1b1c1e'); f.at('hoop', 'steel', 0, y + 0.27, 0.1, 0.149, 0.02, 0.149, '#b9b6ae'); f.box('linen', 0, y + 0.18, 0.1745, 0.062, 0.1, 0.002, '#efe6d2'); print(f, 'extinct', 0, y + 0.68, 0.007, 0.22, 0.11); }
/** vestiaire de tôle : n portes (repère f : dos au mur) */
export function lockers(f, n, w, h, col, k = 0) { const R = f.R, L = n * w; f.box('iron', 0, h / 2, 0.225, L, h, 0.43, dk(col, 0.62)); f.box('iron', 0, h + 0.012, 0.225, L + 0.02, 0.024, 0.46, dk(col, 0.8)); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w; f.box('iron', x, h / 2 + 0.03, 0.447, w - 0.014, h - 0.1, 0.018, R.jit(col, 0.07)); for (const y of [h - 0.2, 0.26]) for (let j = 0; j < 4; j++) f.box('iron', x, y + j * 0.022, 0.4575, w * 0.5, 0.009, 0.004, dk(col, 0.35)); print(f, 'num' + ((i + k) % 12), x, h - 0.32, 0.4572, 0.085, 0.062); f.box('steel', x + w / 2 - 0.055, h * 0.52, 0.466, 0.018, 0.1, 0.02, '#c4c1b8'); } f.solid(0, 0.23, L, 0.46); }
/** patère : planche, crochets de laiton, vestes de service rouges, casque et chaussures dessous */
export function pegs(f, w, P, k) {
  const R = f.R, n = Math.max(2, Math.round(w / 0.36)); f.box('wood', 0, 1.7, 0.018, w, 0.13, 0.026, P.plateau); f.box('wood', 0, 1.95, 0.13, w, 0.026, 0.26, P.plateau); for (const s of [-1, 1]) f.box('iron', s * (w / 2 - 0.05), 1.86, 0.08, 0.02, 0.16, 0.14, '#2a2c2e');
  for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; f.rod('brass', x, 1.7, 0.06, 0.012, 0.03, '#b98a3a'); f.box('brass', x, 1.71, 0.065, 0.014, 0.014, 0.09, '#b98a3a'); if (i < 1) jacketNear(f, x, 1.55, 0.155, i ? ['#2a3138', '#a8281e', '#2a3138', '#e2d6bc'] : ['#a8281e', '#23282e', '#a8281e', '#e8dcc0'], (R.r() - 0.5) * 0.3); }
  helmet(f, -w * 0.24, 1.965, 0.14, '#a8281e', k % 2 ? '#e4dac4' : null, '#2a6a7a', 0.3); f.sub(w * 0.2, 0.13, 0.4).at('pillow', 'nylon', 0, 1.995, 0, 0.2, 0.075, 0.12, '#23282e'); boots2(f, -w * 0.2, 0, 0.2, '#2a2d33', '#8a2a20', 0.15);
}
/** armoire électrique : portes, témoins, cadran, gaine jusqu'au plafond */
export function armoire(R, f, w, h, col) {
  f.box('iron', 0, h / 2 + 0.03, 0.13, w, h - 0.06, 0.26, dk(col, 0.7)); f.box('iron', 0, 0.03, 0.12, w - 0.04, 0.06, 0.22, '#1c1e1f'); const n = Math.max(1, Math.round(w / 0.55)), dw = w / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * dw; f.box('iron', x, h / 2 + 0.03, 0.264, dw - 0.016, h - 0.1, 0.016, R.jit(col, 0.05)); f.box('steel', x + dw / 2 - 0.05, h * 0.5, 0.28, 0.02, 0.12, 0.022, '#c4c1b8'); if (i % 2) print(f, 'danger', x, h * 0.62, 0.2735, 0.17, 0.17); else { f.box('iron', x - 0.02, h - 0.24, 0.274, 0.19, 0.19, 0.01, '#1a1d1c'); print(f, 'jauge1', x - 0.02, h - 0.24, 0.2805, 0.165, 0.165); for (let j = 0; j < 4; j++) f.tilt('temoin', j === 2 ? 'plastic' : 'lit', x - 0.09 + j * 0.048, h - 0.4, 0.273, 0.9, 0.9, 0.9, Math.PI / 2, j === 2 ? '#5a1812' : j ? glow(0.12, 1.7, 0.4) : glow(2.2, 1.2, 0.2)); } for (let j = 0; j < 6; j++) f.box('iron', x, 0.2 + j * 0.022, 0.2735, dw * 0.5, 0.009, 0.004, dk(col, 0.35)); }
  f.solid(0, 0.14, w, 0.28);
}
/** machine à café à filtre, tasses */
export function cafetiere(f, x, y, z, a, col) { const g = f.sub(x, z, a); g.box('plastic', 0, y + 0.018, 0, 0.2, 0.036, 0.25, '#1d1f21'); g.box('plastic', 0, y + 0.17, -0.085, 0.2, 0.3, 0.08, col); g.box('plastic', 0, y + 0.29, 0.01, 0.2, 0.1, 0.23, col); g.k('carafe', 'crystal', 0, y + 0.036, 0.035, 1, '#dfe6e2'); g.at('disc', 'fabric', 0, y + 0.068, 0.035, 0.122, 0.055, 0.122, '#2a150a'); g.box('plastic', 0, y + 0.09, 0.115, 0.018, 0.09, 0.022, '#1d1f21'); g.at('disc', 'plastic', 0, y + 0.15, 0.035, 0.1, 0.014, 0.1, '#1d1f21'); g.box('lit', 0.07, y + 0.29, 0.1265, 0.012, 0.012, 0.003, glow(2.4, 0.5, 0.1)); }
/** classeurs à dos imprimé sur une tablette, de x0 à x1 */
export function binders(f, x0, x1, y, z, k = 0) { const R = f.R; let x = x0, i = k; while (x + 0.075 < x1) { if (R.r() < 0.88) { const c = ['#2f5a78', '#8a2a20', '#3f6a52', '#c9963a', '#3a3f44'][i % 5]; f.box('fabric', x + 0.036, y + 0.155, z, 0.07, 0.31, 0.25, R.jit(c, 0.12)); print(f, 'dos' + (i % 4), x + 0.036, y + 0.18, z + 0.1262, 0.046, 0.15); f.at('disc', 'steel', x + 0.036, y + 0.06, z + 0.12, 0.022, 0.022, 0.014, '#c4c1b8'); } x += 0.076; i++; } }
/** pelle à neige appuyée au mur */
export function pelle(f, x, col) { const t = -0.11, g = f.sub(x, 0.17, 0); g.tilt('post', 'wood', 0, 0.3, 0, 0.034, 1.05, 0.034, t, '#b48a58'); g.tilt('box', 'ceramic', 0, 0.21, 0.012, 0.36, 0.4, 0.016, t, col); for (const s of [-1, 1]) g.tilt('box', 'ceramic', s * 0.175, 0.21, 0.028, 0.014, 0.4, 0.045, t, col); g.box('plastic', 0, 1.35, -0.115, 0.13, 0.03, 0.03, '#1d1f21'); }
/** pendule du poste (heure du jeu) */
export function pendule(R, f0, y, hour, col, x0 = 0) { const D = 0.32, f = f0.sub(x0, 0); f.tilt('round', 'iron', 0, y, 0.018, D + 0.04, 0.036, D + 0.04, Math.PI / 2, col); f.at('cadranrond', 'print', 0, y, 0.0372, D, D, 1, '#ffffff'); const hand = (a, L, w) => { const [x, z] = f.p((Math.sin(a) * L) / 2, 0.041); R.put('box', 'iron', x, y + (Math.cos(a) * L) / 2, z, f.u.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y1, -Math.sin(a)), f.u.clone().multiplyScalar(Math.sin(a)).addScaledVector(Y1, Math.cos(a)), f.n, w, L, 0.004, '#1c1a18'); }; hand(((hour % 12) / 12) * TAU, 0.075, 0.013); hand((hour % 1) * TAU, 0.108, 0.008); }
/** fond sombre sous les lames d'un soubassement : les joints ne laissent pas voir l'enduit */
export function fondLames(R, side, h, col, ops) { const [f, s, len] = wallF(R, side); let S = [[-len / 2, len / 2]]; for (const q of ops) if (q.side === side && q.v0 < h) S = S.flatMap(([a, b]) => [[a, Math.min(b, s * q.u - q.w / 2)], [Math.max(a, s * q.u + q.w / 2), b]].filter(([a, b]) => b - a > 0.02)); for (const [a, b] of S) f.box('wood', (a + b) / 2, h / 2, 0.003, b - a, h, 0.006, col); }
