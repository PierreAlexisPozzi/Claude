#!/usr/bin/env node
/* T10 : navmesh du secteur pour les pisteurs (recast-navigation 0.44.0, MIT), construite hors ligne.
   Entrée : ../assets/plagne.json (bâtiments, couverture du sol) et ../assets/plagne_height.bin (relief, décimètres).
   Le relief est triangulé à sa résolution (6,25 m) ; on retire les triangles :
   - dans les bois, la roche nue et les éboulis d'OSM (les pisteurs n'y entrent pas : la forêt est un refuge) ;
   - sous l'emprise des bâtiments, élargie de 3 m.
   Sortie : public/assets/nav/navmesh.bin (navmesh Detour exportée, compressée zlib ; DecompressionStream('deflate')
   côté jeu), chargée à la demande à la première poursuite, et review/navmesh_T10.json (taille, temps, tuiles).
   Usage : node tools/navmesh.mjs */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { init, exportNavMesh } from 'recast-navigation';
import { generateTiledNavMesh } from 'recast-navigation/generators';

const WEB = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(WEB, '..', 'assets');
export const NAV_CONFIG = {
  cs: 2, ch: 0.5, tileSize: 64,
  walkableSlopeAngle: 42, walkableHeight: 4, walkableClimb: 2, walkableRadius: 1,
  maxEdgeLen: 24, maxSimplificationError: 1.5, minRegionArea: 16, mergeRegionArea: 64,
  maxVertsPerPoly: 6, detailSampleDist: 8, detailSampleMaxError: 1.5,
};

function readGrid(file, n) {
  const d = new Int16Array(new Uint8Array(zlib.inflateSync(fs.readFileSync(file))).buffer);
  if (d.length !== n * n) throw new Error('taille de grille ' + d.length);
  const out = new Float32Array(n * n), row = new Int32Array(n);
  for (let j = 0; j < n; j++) { let acc = 0; for (let i = 0; i < n; i++) { row[i] += d[j * n + i]; acc += row[i]; out[j * n + i] = acc * 0.1; } }
  return out;
}
const pip = (x, z, ring) => { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xa, za] = ring[j], [xb, zb] = ring[i]; if ((za > z) !== (zb > z) && x < xa + (z - za) / (zb - za) * (xb - xa)) ins = !ins; } return ins; };

export async function buildNavmesh({ write = true } = {}) {
  const t0 = performance.now();
  const plagne = JSON.parse(fs.readFileSync(path.join(SRC, 'plagne.json'), 'utf8'));
  const M = plagne.meta, n = M.n + 1, W = M.world, half = W / 2, cell = W / M.n;
  const H = readGrid(path.join(SRC, 'plagne_height.bin'), n);
  // zones retirées : polygones de couverture (avec boîte englobante) et emprises de bâtiments
  const polys = (plagne.landcover || []).map((f) => { const xs = f.poly.map((p) => p[0]), zs = f.poly.map((p) => p[1]); return { ring: f.poly, holes: f.holes || [], b: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] }; });
  const blds = (plagne.buildings || []).map((b) => ({ ...b, r: Math.hypot(b.w, b.d) / 2 + 4 }));
  const blocked = (x, z) => {
    for (const p of polys) if (x >= p.b[0] && x <= p.b[1] && z >= p.b[2] && z <= p.b[3] && pip(x, z, p.ring) && !p.holes.some((h) => pip(x, z, h))) return true;
    for (const b of blds) {
      if (Math.abs(x - b.x) > b.r || Math.abs(z - b.z) > b.r) continue;
      const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot), u = dx * c - dz * s, v = dx * s + dz * c;   // inverse de toWorld
      if (Math.abs(u) < b.w / 2 + 3 && Math.abs(v) < b.d / 2 + 3) return true;
    }
    return false;
  };
  const positions = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; positions[k] = -half + i * cell; positions[k + 1] = H[j * n + i]; positions[k + 2] = -half + j * cell; }
  const idx = []; let removed = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    for (const [p, q, r] of [[a, c, b], [b, c, d]]) {
      const cx = (positions[p * 3] + positions[q * 3] + positions[r * 3]) / 3, cz = (positions[p * 3 + 2] + positions[q * 3 + 2] + positions[r * 3 + 2]) / 3;
      if (blocked(cx, cz)) { removed++; continue; }
      idx.push(p, q, r);
    }
  }
  const tGeo = performance.now();
  await init();
  const res = generateTiledNavMesh(positions, Uint32Array.from(idx), NAV_CONFIG);
  if (!res.success) throw new Error('navmesh : ' + res.error);
  const raw = exportNavMesh(res.navMesh), packed = zlib.deflateSync(Buffer.from(raw), { level: 9 });
  const t1 = performance.now();
  let tiles = 0, polysN = 0;
  for (let t = 0; t < res.navMesh.getMaxTiles(); t++) { const tile = res.navMesh.getTile(t); const h = tile && tile.header(); if (h) { tiles++; polysN += h.polyCount(); } }
  const report = { recast: '0.44.0', config: NAV_CONFIG, triangles: idx.length / 3, removed, tiles, polys: polysN, rawBytes: raw.length, packedBytes: packed.length, geometryMs: Math.round(tGeo - t0), recastMs: Math.round(t1 - tGeo) };
  if (write) {
    fs.mkdirSync(path.join(WEB, 'public/assets/nav'), { recursive: true });
    fs.writeFileSync(path.join(WEB, 'public/assets/nav/navmesh.bin'), packed);
    fs.writeFileSync(path.join(WEB, '..', 'review', 'navmesh_T10.json'), JSON.stringify(report, null, 1) + '\n');
  }
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await buildNavmesh();
  console.log(`navmesh : ${r.tiles} tuiles, ${r.polys} polygones, ${(r.packedBytes / 1024).toFixed(0)} Ko compressés (${(r.rawBytes / 1024).toFixed(0)} Ko), relief ${r.geometryMs} ms + recast ${r.recastMs} ms`);
}
