"""S10, lot 1 bis : cale les bâtiments d'origine du jeu sur la partie vraiment haute de leur contour (LiDAR HD de l'IGN).

Le jeu dressait chaque grand bâtiment au milieu du rectangle qui englobe son contour BD TOPO ; or ce contour compte aussi les
terrasses, les cours et les dalles. Pour chaque bâtiment (identifiant IGN), ce script cherche le rectangle (place, orientation,
longueur, largeur dans les bornes du type) qui recouvre le mieux une partie haute de toit homogène, sans piste ni remontée :
  1. partie haute : laser à 2,5 m et plus au-dessus du sol, dans le contour. Un contour créé depuis le relevé laser, et vide au
     laser, est gardé sur la foi de l'IGN (contour plein, hauteur de la BD TOPO) ;
  2. pour chaque orientation (murs du contour) et chaque niveau de toit, le meilleur rectangle est cherché exactement ;
  3. un volume déjà bien posé (moins de 8 % de vide, score proche du meilleur) ne bouge pas ;
  4. altitude du toit : faîte (95e centile du laser dans l'emprise) d'un toit à pans, niveau courant (75e) d'un toit plat ; le jeu en tire le nombre d'étages.
Le Paquebot, dessiné en tranches, suit la barre coudée réelle. Les volumes sans aucune partie haute sont retirés.
Le relief et les zones sans arbres que la construction d'origine modifiait sont joints tels quels : relief, pistes et forêt ne
bougent pas (relevé de web/tools/station-origine.mjs).

Sorties : assets/batiments_cales.json (copié dans web/public/assets/) et review/batiments_cales_S10.md.
Usage : cd web && node tools/station-origine.mjs <adresse du jeu>, puis python3 tools/batiments_laser.py (numpy, shapely)
"""
import json, math, os, sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bdtopo_ajouts import ign_contours, rect, Jeu, polys, ASSETS, ROOT, WEB
from bdtopo_buildings import fetch
from lidar_hd import laser

HAUT, VIDE = 2.5, 2.0
N = 2800
BORNES = {'paquebot': (12, 60, 12, 30), 'woodres': (13, 60, 8.5, 19), 'chalet': (7.5, 20, 6.5, 13), 'tower': (13, 30, 12, 30), 'block': (10, 90, 7.5, 30)}


# contour dont la moitié est une dalle-terrasse à 3 m du sol (photo : pelouse et mobilier) : seul le bâtiment en étoile, plus haut, compte
CORPS = {'BATIMENT0000000012683742': 4.5}


def masque(g):
    """cases de 1 m dont le centre est dans g (règle pair-impair, comme dans les tests)"""
    M = np.zeros((N, N), bool)
    for q in polys(g):
        E = [np.array([[*a, *b] for a, b in zip(r.coords, r.coords[1:])]) for r in [q.exterior, *q.interiors]]; E = np.concatenate(E)
        for j in range(max(0, int(q.bounds[1]) + 1398), min(N, int(q.bounds[3]) + 1402)):
            z = j - 1399.5; e = E[(E[:, 1] > z) != (E[:, 3] > z)]
            x = np.sort(e[:, 0] + (z - e[:, 1]) / (e[:, 3] - e[:, 1]) * (e[:, 2] - e[:, 0]))
            for x0, x1 in zip(x[::2], x[1::2]): M[j, max(0, math.ceil(x0 + 1399.5)):max(0, math.floor(x1 + 1399.5) + 1)] = True
    return M


class Reel:
    """partie haute réelle et altitude des toits, dans les contours IGN"""
    def __init__(self):
        self.B, self.half = ign_contours(); self.H, self.sol = laser(); self.S = self.H + self.sol
        P = {f['properties']['cleabs']: f['properties'] for f in fetch(None)['features']}
        self.dans = np.zeros((N, N), bool); self.haut = np.zeros((N, N), bool); self.recents = []; self.masques = {}
        alt0 = json.load(open(os.path.join(ASSETS, 'plagne.json')))['meta']['alt0']
        for b in self.B:
            m = masque(b['g']); p = P[b['id'].split('/')[0]]; h = self.H[m] if m.any() else np.zeros(1)
            b['recent'] = max(p['date_creation'] or '', p['date_modification'] or '')[:4] >= '2025' and (h >= VIDE).mean() < .1 and b['h'] >= 3
            if b['recent']:
                self.recents.append(b); t = (p['altitude_minimale_sol'] or 0) - alt0 + b['h'] if p['altitude_minimale_sol'] else float(np.median(self.sol[m])) + b['h']
                self.S = self.S.copy() if self.S.base is None else self.S; self.H = self.H.copy() if not self.H.flags.writeable else self.H
                self.H[m] = np.maximum(self.H[m], t - self.sol[m]); self.H[m] = np.maximum(self.H[m], 3); self.S[m] = t
            self.dans |= m; self.haut |= m & (self.H >= HAUT)
            for k in {b['id'], b['id'].split('/')[0]}: self.masques[k] = self.masques[k] | m if k in self.masques else m
        self.bord = self.dans
        for _ in range(2): d = self.bord; e = d.copy(); e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]; self.bord = e   # 2 m : débords de toit et précision des contours

    def cases(self, g, m=0.0):
        return masque(g)

    def mesure(self, x, z, rot, w, d, q=95):
        """(part dans le vide, altitude du toit) d'une emprise"""
        m = self.cases(rect(x, z, rot, -w / 2, w / 2, -d / 2, d / 2)); plein = m & (self.H >= VIDE) & self.bord; n = m.sum()
        v = self.S[m & self.haut]; return 1 - plein.sum() / n, float(np.percentile(v, q)) if len(v) > 5 else None


def axes(g):
    """orientations des murs (modulo 90°), les plus longues d'abord"""
    c = list(g.simplify(0.4).exterior.coords); T = {}
    for a, b in zip(c, c[1:]):
        L = math.dist(a, b); t = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 90; k = next((k for k in T if min(abs(k - t), 90 - abs(k - t)) < 3), t); T[k] = T.get(k, 0) + L
    return [math.radians(k) for k, _ in sorted(T.items(), key=lambda q: -q[1])[:4]]


def cherche(P, xy, W, a, wm, wM, dm, dM):
    """meilleur rectangle d'axe a (radians, dans le plan x, z) ; P : poids par case du bloc (origine xy)"""
    ca, sa = math.cos(a), math.sin(a); h, w = P.shape; cx, cz = xy[0] + w / 2, xy[1] + h / 2; R = int(math.hypot(w, h) / 2) + 2
    k = np.arange(-R, R) + .5; U, V = np.meshgrid(k, k); X = np.floor(cx + U * ca - V * sa - xy[0]).astype(int); Z = np.floor(cz + U * sa + V * ca - xy[1]).astype(int)
    ok = (X >= 0) & (Z >= 0) & (X < w) & (Z < h); G = np.full(U.shape, -3.0); G[ok] = P[Z[ok], X[ok]]
    C = np.zeros((2 * R + 1, 2 * R + 1)); C[1:, 1:] = G.cumsum(0).cumsum(1); best = (-1e9,)
    nz = np.where((G > 0).any(1))[0]
    if not len(nz): return None
    for dd in range(int(math.ceil(dm)), int(min(dM, nz[-1] - nz[0] + 3)) + 1):
        L = C[dd:] - C[:-dd]                                     # [v0][u] cumulé
        for ww in range(int(math.ceil(max(wm, dd))), int(wM) + 1):
            if ww >= L.shape[1]: break
            S = L[:, ww:] - L[:, :-ww]; i = int(S.argmax()); s = S.flat[i]
            if s > best[0]: v0, u0 = divmod(i, S.shape[1]); best = (float(s), u0 - R + ww / 2, v0 - R + dd / 2, ww, dd)
    if best[0] < 0: return None
    s, u, v, ww, dd = best; return s, cx + u * ca - v * sa, cz + u * sa + v * ca, -a, float(ww), float(dd)


def poids(r, m, T, interdit, pris):
    """valeur de chaque case pour un volume au toit T : la partie haute à ce niveau attire, le vide et le reste repoussent"""
    d = r.S - T; w = np.full(m.shape, -1.6, 'f4'); h = m & (r.H >= HAUT)
    w[h] = .15; w[h & (d < -3)] = -.6; w[h & (d >= -3) & (d <= 2.6)] = 1.0; w[m & ~h & (r.H >= VIDE)] = -.3; w[pris] = -2.5; w[interdit] = -6
    return w


def cale(r, b, interdit, pris, emprise, autres, coeur):
    m = r.masques.get(b['src'])
    if m is None: return None
    m = m | (r.dans & masque(emprise) & ~autres)                    # et les contours voisins sans bâtiment du jeu, dans son emprise
    t = 'tower' if b['type'] == 'tower' else b['type']; wm, wM, dm, dM = BORNES[t]; J, I = np.where(m); j0, j1, i0, i1 = J.min() - 3, J.max() + 4, I.min() - 3, I.max() + 4
    if b['src'] in CORPS:                                            # commerces au bord de la piste : même règle que le jeu (footprintWhy), hors des 60 % centraux
        m = m & (r.H >= CORPS[b['src']]); interdit = coeur
    sl = (slice(j0, j1), slice(i0, i1)); h = m & (r.H >= HAUT)
    pc = 95 if b['type'] in ('woodres', 'chalet') else 75            # toit à pans : le faîte ; toit plat : le niveau courant
    vide0, toit0 = r.mesure(b['x'], b['z'], b['rot'], b['w'], b['d'], pc)
    if h.sum() < 25: return {'retire': True, 'vide0': vide0}
    old = masque(rect(b['x'], b['z'], b['rot'], -b['w'] / 2, b['w'] / 2, -b['d'] / 2, b['d'] / 2)); F = interdit & ~old
    g = [q['g'] for q in r.B if q['id'].split('/')[0] == b['src']]; g = max(g, key=lambda q: q.area); A = axes(g) + [-b['rot'] % (math.pi / 2)]
    A = [a + k for a in A for k in (0, math.pi / 2)]; lv = sorted({round(float(np.percentile(r.S[h], q)) * 2) / 2 for q in (8, 20, 35, 50, 65, 80, 92)})
    sol = float(np.median(r.sol[m])); best = None
    H = lambda T: math.sqrt(min(30, max(2, T - sol)))
    for T in lv:
        P = poids(r, m, T, F, pris)
        for a in A:
            q = cherche(P[sl], (i0 - 1400, j0 - 1400), None, a, wm, wM, dm, dM)
            if q and (best is None or q[0] * H(T) > best[0]): best = (q[0] * H(T), q, T)
    s0 = max(float(poids(r, m, T, F & ~old, pris)[old].sum()) * H(T) for T in lv)
    if best is None and vide0 > .3: return {'retire': True, 'vide0': vide0}
    if best is None or (vide0 <= .08 and s0 >= .72 * best[0]): return {'x': b['x'], 'z': b['z'], 'rot': b['rot'], 'w': b['w'], 'd': b['d'], 'toit': toit0, 'vide0': vide0, 'vide': vide0, 'garde': True}
    _, x, z, rot, w, d = best[1]
    while abs(rot - b['rot']) > math.pi / 2 + 1e-6: rot += math.pi * (1 if b['rot'] > rot else -1)
    v, t = r.mesure(x, z, rot, w, d, pc); return {'x': x, 'z': z, 'rot': rot, 'w': w, 'd': d, 'toit': t, 'vide0': vide0, 'vide': v}


def paquebot(r, L, interdit):
    """les tranches du Paquebot, sur les deux branches de la barre coudée réelle : le coude est cherché, puis chaque branche est calée"""
    m = r.masques[L[0]['src']] & r.haut; a = L[0]; z = L[-1]; rot = a['rot']; ux, uz = math.cos(rot), -math.sin(rot); x0, z0 = a['x'] - ux * a['w'] / 2, a['z'] - uz * a['w'] / 2
    zz, xx = np.mgrid[0:N, 0:N]; U = (xx - 1399.5 - x0) * ux + (zz - 1399.5 - z0) * uz; tot = a['w'] * len(L); J, I = np.where(m & (U > -30) & (U < tot + 30)); sl = (slice(J.min() - 3, J.max() + 4), slice(I.min() - 3, I.max() + 4)); xy = (I.min() - 3 - 1400, J.min() - 3 - 1400)
    P = np.where(m, 1.0, -1.6); P[interdit & ~r.haut] = -4; best = None
    for k in range(36, 76, 4):
        q = []
        for lo, hi, da in ((0, k, 1), (k, tot + 25, -1)):
            W = np.where((U >= lo) & (U < hi), P, -1.6)[sl]
            q.append(max((c for c in (cherche(W, xy, None, -rot + da * math.radians(t), 24, 110, 18, 30) for t in range(-32, 33, 2)) if c), key=lambda c: c[0], default=None))
        if all(q) and (best is None or q[0][0] + q[1][0] > best[0]): best = (q[0][0] + q[1][0], q, k)
    out = []; nA = round(len(L) * best[1][0][4] / (best[1][0][4] + best[1][1][4]))
    for (s, x, zc, ro, w, d), n in zip(best[1], (nA, len(L) - nA)):
        while abs(ro - rot) > math.pi / 2: ro += math.pi * (1 if rot > ro else -1)
        for i in range(n):
            u = -w / 2 + (i + .5) * w / n; q = (x + u * math.cos(ro), zc - u * math.sin(ro)); v, t = r.mesure(*q, ro, w / n, d, 75); out.append({'x': q[0], 'z': q[1], 'rot': ro, 'w': w / n, 'd': d, 'toit': t, 'vide': v})
    for b, c in zip(L, out): c['vide0'] = r.mesure(b['x'], b['z'], b['rot'], b['w'], b['d'])[0]
    print('Paquebot : coude à %d m,' % best[2], [tuple(round(v, 1) for v in q) for q in best[1]]); return out


def main():
    r = Reel(); print('contours', len(r.B), '; plus récents que le laser :', [(round(b['g'].centroid.x), round(b['g'].centroid.y), round(b['g'].area), b['h']) for b in r.recents])
    o = json.load(open(os.path.join(WEB, '.cache', 'station', 'origine.json'))); jeu = Jeu('ordinateur', r.half)
    P = {b['id']: b for b in json.load(open(os.path.join(ASSETS, 'plagne.json')))['buildings']}; pris_src = {b['src'] for b in o['bat']}
    interdit = masque(jeu.F['piste'].union(jeu.F['remontée'])); pris = np.zeros((N, N), bool); out = []
    coeur = masque(unary_union([LineString(q).buffer(w * .32, cap_style=2) for w, q in o['axes'] if len(q) > 1]).union(jeu.F['remontée']))
    for i, b in enumerate(o['bat']):
        if b['type'] == 'paquebot':
            if not i: paq = paquebot(r, [q for q in o['bat'] if q['type'] == 'paquebot'], interdit)
            c = paq[i]
        elif b['pal'] == 'lf_wood': v, t = r.mesure(b['x'], b['z'], b['rot'], b['w'], b['d'], 75); c = {k: b[k] for k in ('x', 'z', 'rot', 'w', 'd')} | {'toit': t, 'vide0': v, 'vide': v, 'garde': True}   # Le France : la piste passe dessous, place inchangée
        else:
            e = P[b['src']]; autres = np.zeros((N, N), bool)
            for k in pris_src - {b['src']}:
                if math.hypot(P[k]['x'] - e['x'], P[k]['z'] - e['z']) < 160 and k in r.masques: autres |= r.masques[k]
            c = cale(r, b, interdit, pris, rect(e['x'], e['z'], e['rot'], -e['w'] / 2 - 2, e['w'] / 2 + 2, -e['d'] / 2 - 2, e['d'] / 2 + 2), autres, coeur)
        out.append(c)
        if c and not c.get('retire'): pris |= masque(rect(c['x'], c['z'], c['rot'], -c['w'] / 2, c['w'] / 2, -c['d'] / 2, c['d'] / 2).buffer(-.3))
    return r, o, jeu, out


def plages(ix):
    """indices croissants → [saut, longueur, saut, longueur…]"""
    out, fin = [], 0
    for i in sorted(ix):
        if out and i == fin: out[-1] += 1
        else: out += [i - fin, 1]
        fin = i + 1
    return out


def ecrit(r, o, out):
    tel = json.load(open(os.path.join(WEB, '.cache', 'station', 'origine-telephone.json'))); v9 = lambda L: {i: float('%.9g' % h) for i, h in L}
    a, t = v9(o['relief']), v9(tel['relief']); bat = {}; fr = []
    for b, c in zip(o['bat'], out):
        rec = 0 if c.get('retire') else [round(c['x'], 2), round(c['z'], 2), round(c['rot'], 4), round(c['w'], 1), round(c['d'], 1), round(c['toit'], 1)]
        if b['type'] == 'paquebot': bat.setdefault(b['src'], []).append(rec)
        elif b['pal'] != 'lf_wood': bat[b['src']] = rec
        else: fr.append(c['toit'])
    d = {'v': 1, 'source': 'IGN LiDAR HD et BD TOPO® (Licence Ouverte Etalab 2.0), tools/batiments_laser.py', 'bat': bat, 'france': round(float(np.median(fr)), 1), 'commercants': o['commercants'], 'graines': o['graines'], 'logis': o['logis'],
         'relief': [[i, h] for i, h in a.items() if t.get(i) == h], 'reliefOrdi': [[i, h] for i, h in a.items() if t.get(i) != h], 'reliefTel': [[i, h] for i, h in t.items() if a.get(i) != h],
         'semis': plages(set(o['semis']) & set(tel['semis'])), 'semisOrdi': plages(set(o['semis']) - set(tel['semis'])), 'semisTel': plages(set(tel['semis']) - set(o['semis']))}
    s = json.dumps(d, separators=(',', ':'), ensure_ascii=False)
    for f in (os.path.join(ASSETS, 'batiments_cales.json'), os.path.join(WEB, 'public', 'assets', 'batiments_cales.json')): open(f, 'w').write(s)
    A = lambda k, q: sum(c.get(k, 0) * b['w'] * b['d'] if q else (0 if c.get('retire') else c[k] * c['w'] * c['d']) for b, c in zip(o['bat'], out)); n = len(out)
    S0, S1 = sum(b['w'] * b['d'] for b in o['bat']), sum(c['w'] * c['d'] for c in out if not c.get('retire')); mv = lambda b, c: math.hypot(c['x'] - b['x'], c['z'] - b['z']); K = [(b, c) for b, c in zip(o['bat'], out) if not c.get('retire')]
    md = ['# S10, lot 1 bis : bâtiments d’origine calés sur le relevé laser de l’IGN', '', 'Généré par `tools/batiments_laser.py`. Vide : laser à moins de 2 m du sol, ou hors de tout contour BD TOPO (à 2 m près).', '',
          '- Emprise dans le vide : %.0f m² sur %.0f (%.1f %%) avant, %.0f m² sur %.0f (%.1f %%) après.' % (A('vide0', 1), S0, 100 * A('vide0', 1) / S0, A('vide', 0), S1, 100 * A('vide', 0) / S1),
          '- Volumes à plus de 25 %% dans le vide : %d avant, %d après.' % (sum(c['vide0'] > .25 for c in out), sum(c['vide'] > .25 for _, c in K)),
          '- %d volumes déplacés de plus de 5 m, %d laissés en place, %d retirés.' % (sum(mv(b, c) > 5 for b, c in K), sum(bool(c.get('garde')) for _, c in K), n - len(K)),
          '- Contours plus récents que le laser, gardés d’après l’IGN et la photo : ' + ' ; '.join('(%.0f, %.0f), %.0f m²' % (b['g'].centroid.x, b['g'].centroid.y, b['g'].area) for b in r.recents) + '.', '',
          '| N° | Type | Avant (x, z) | Emprise avant | Après (x, z) | Emprise après | Déplacement | Vide avant → après |', '|---|---|---|---|---|---|---|---|']
    for i, (b, c) in enumerate(zip(o['bat'], out)):
        p = '| %d | %s | %.0f, %.0f | %.0f × %.0f m | ' % (i, b['type'], b['x'], b['z'], b['w'], b['d'])
        md.append(p + ('retiré | | | %.0f %% |' % (100 * c['vide0']) if c.get('retire') else 'inchangé | | | %.0f %% |' % (100 * c['vide']) if c.get('garde') else '%.0f, %.0f | %.0f × %.0f m | %.1f m | %.0f → %.0f %% |' % (c['x'], c['z'], c['w'], c['d'], mv(b, c), 100 * c['vide0'], 100 * c['vide'])))
    open(os.path.join(ROOT, 'review', 'batiments_cales_S10.md'), 'w').write('\n'.join(md) + '\n'); print('\n'.join(md[4:9])); print('fichier', len(s.encode()), 'octets')


if __name__ == '__main__':
    r, o, jeu, out = main(); ecrit(r, o, out)
