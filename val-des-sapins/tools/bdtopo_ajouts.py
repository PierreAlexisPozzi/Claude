"""S10, lot 1 : ce qui manque à la station, d'après les contours réels de la BD TOPO® de l'IGN.

Préparation hors ligne : le jeu ne fait que lire le fichier produit. Les bâtiments déjà construits par le jeu (calés par
tools/batiments_laser.py) ne changent pas ; ce script calcule, pour l'ordinateur et pour le téléphone (90 bâtiments au lieu de
150), le reste des contours réels : bâtiments absents, et ailes manquantes des bâtiments présents.
  1. contour IGN (≥ 40 m², en service, hors constructions légères), réduit à sa partie vraiment haute (lot 1 bis : LiDAR HD,
     2,5 m et plus au-dessus du sol ; ni terrasse, ni cour, ni dalle), coupé là où le toit change de niveau, moins les volumes
     du jeu ;
  2. moins les endroits à laisser libres (relevés dans le jeu par web/tools/station-contraintes.mjs) : pistes, remontées,
     embarquements et arrivées, portes et vitrines, terrasses, personnages et trajets, canons, lignes hors-piste. La découpe
     se fait par rectangles parallèles au bâtiment, pour garder des murs droits ;
  3. languettes de moins de 3,2 m et restes de moins de 14 m² écartés ; contour simplifié à 0,35 m ;
  4. toits à pans (villages, chalets) : le contour en L ou en courbe est découpé en corps presque rectangulaires, chacun avec
     son faîtage ; une aile est prolongée sous le toit du corps voisin, ce qui dessine les noues ;
  5. hauteur : altitude du toit relevée au laser dans chaque corps (niveau courant d'un toit plat ; faîte d'un toit à pans, dont
     l'égout se déduit) ; une aile est alignée sur le bâtiment du jeu qu'elle touche quand l'écart est de 1,2 m au plus ;
  6. chaque mur sait s'il est libre, libre avec la place d'un balcon, contre un volume plus bas, ou caché.

Sorties : assets/batiments_ajoutes.json (copié dans web/public/assets/), web/tests/baselines/station-ign.json (contours IGN et
relevé laser compact, pour les tests) et review/batiments_ajoutes_S10.md (bâtiments laissés de côté, avec leur raison).
Licence des données : Licence Ouverte Etalab 2.0. shapely (BSD) ne sert qu'ici, dans un environnement Python à part.

Usage : cd web && node tools/station-contraintes.mjs <adresse du jeu>, puis python3 tools/bdtopo_ajouts.py (avec shapely)
"""
import base64, json, math, os, struct, sys, zlib
from array import array
from shapely.geometry import Polygon, Point, LineString, MultiPoint, box
from shapely.ops import unary_union, split
from shapely.affinity import rotate, translate
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bdtopo_buildings import fetch, ASSETS, ROOT

WEB = os.path.join(ROOT, 'web')
MITRE = dict(join_style=2, mitre_limit=2.5)
THIN, AMIN, TOL, ALIGN = 1.6, 14.0, 0.35, 1.2
CODES = ('ordinateur', 'telephone')
GARE = ('BATIMENT0000000012683719', 'BATIMENT0000002493158604', 'BATIMENT0000002493158605')   # gare du Funiplagne : dessinée par le jeu (fauna.ts)
PITCH = {'v': .5, 'h': .58}                                                               # pentes des toits (station-ajouts.ts)


def rect(x, z, rot, u0, u1, v0, v1):
    c, s = math.cos(rot), math.sin(rot)
    return Polygon([(x + u * c + v * s, z - u * s + v * c) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])


def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [q for k in getattr(g, 'geoms', []) for q in polys(k)]


def ign_contours():
    data = json.load(open(os.path.join(ASSETS, 'plagne.json'))); m = data['meta']
    lat0, lon0, half = m['lat0'], m['lon0'], m['world'] / 2
    kx, kz, mg = 111320 * math.cos(math.radians(lat0)), 110574, half + 100
    raw = fetch((lat0 - mg / kz, lon0 - mg / kx, lat0 + mg / kz, lon0 + mg / kx))
    out = []
    for f in raw['features']:
        p = f['properties']
        if p.get('etat_de_l_objet') != 'En service' or p.get('construction_legere'): continue
        for k, po in enumerate(f['geometry']['coordinates']):
            g = Polygon([((q[0] - lon0) * kx, -(q[1] - lat0) * kz) for q in po[0]]).buffer(0)
            if g.is_empty or g.area < 40: continue
            c = g.centroid
            if abs(c.x) > half - 40 or abs(c.y) > half - 40: continue
            out.append({'g': g, 'h': p['hauteur'] or 3.0, 'id': p['cleabs'] + ('/%d' % k if k else ''), 'usage': p['usage_1'],
                        'pente': (p['altitude_maximale_toit'] or 0) - (p['altitude_minimale_toit'] or 0)})
    out.sort(key=lambda b: (-b['g'].area, b['id']))
    return out, half


class Jeu:
    """Relevés d'un appareil : volumes, zones à laisser libres, relief."""
    def __init__(self, code, half):
        c = json.load(open(os.path.join(WEB, '.cache', 'station', code + '.json'))); self.c, self.half = c, half
        self.sol = array('h'); self.sol.frombytes(base64.b64decode(c['relief'])); self.n = len(c['pistes'])
        self.bat = [(rect(b['x'], b['z'], b['rot'], -b['w'] / 2, b['w'] / 2, -b['d'] / 2, b['d'] / 2), b) for b in c['bat']]
        soc = [rect(b['x'], b['z'], b['rot'], -b['w'] / 2, b['w'] / 2, -b['d'] / 2, b['d'] / 2) for b in c['socles']]
        self.vol = unary_union([g for g, _ in self.bat] + soc)
        # le volume du jeu, réduit de 0,3 m : l'ajout y pénètre un peu, sans jour ni face commune
        self.trou = unary_union([g.buffer(-0.3, **MITRE) for g, _ in self.bat] + soc)
        F = {}
        rows, st = [], 2 * half / self.n
        for j, r in enumerate(c['pistes']):
            i = 0
            while (a := r.find('1', i)) >= 0:
                e = r.find('0', a); e = len(r) if e < 0 else e
                rows.append(box(-half + a * st, -half + j * st, -half + e * st, -half + (j + 1) * st)); i = e
        F['piste'] = unary_union(rows).buffer(3).buffer(-1).simplify(0.8)
        F['piste'] = F['piste'].union(unary_union([LineString(l).buffer(6) for l in c['lignes'] if len(l) > 1]))
        ln, gs = [], []
        for L in c['remontees']:
            B, T, off = L['B'], L['T'], L['off']; ln.append(LineString([B, T]).buffer(off + 2.5, cap_style=2))
            ex, tb = L['style'] == 'funiplagne', L['type'] == 'tbar'
            w, d = (6, 7) if tb else (off + 7, 6.5), None
            for (x, z), k in ((B, 1), (T, -1)):
                hw = 6 if tb else off + (9 if ex else 7); long_ = 8 if tb else 30 if ex else 18
                gs.append(rect(x, z, L['yaw'], -hw, hw, -6 - (4 if ex else 0) if k > 0 else -long_, long_ if k > 0 else 6 + (4 if ex else 0)))
            bx, bz = L['board']; gs.append(rect(bx, bz, L['yaw'], -off - 2, off + 2, -26, 6))       # file d'attente
            gs.append(Point(bx, bz).buffer(8))
            gs += [Point(q).buffer(10) for q in (L['exit'], L['out']) if q]                          # arrivée, et recul de la caméra
        F['remontée'] = unary_union(ln + gs)
        d = [rect(x, z, math.atan2(nx, nz), -3.6, 3.6, -0.25, 9.4) for x, z, nx, nz, _ in c['portes']]
        d += [rect(x, z, math.atan2(nx, nz), -3.0, 3.0, -0.5, 7.0) for b in c['bat'] for x, z, nx, nz in b['vitrines']]
        d += [rect(t['x'], t['z'], t['rot'], -t['w'] / 2 - 2, t['w'] / 2 + 2, -t['d'] / 2, t['d'] / 2 + 6) for t in c['terrasses']]
        # sortie de chaque porte : 4 s tout droit, et les caméras qui suivent
        for q in c['sorties']:
            m = [tuple(v) for v in q['moi']]; k = [tuple(v) for v in q['cam']]
            for l, w in ((m, 1.7), (k, 1.3), ([q['loin'], m[0]], 1.4), ([k[0], m[0]], 0.9)):
                d.append((LineString(l) if len(set(map(tuple, l))) > 1 else Point(l[0])).buffer(w))
            d += [Point(k[0]).buffer(2.1), Point(q['loin']).buffer(2.1)]                       # balcons et débords compris
            d += [LineString([a, b]).buffer(0.5) for a, b in zip(m[::2], k[::2]) if a != b]    # et la vue entre les deux
        F['porte, vitrine ou terrasse'] = unary_union(d)
        g = [Point(q).buffer(2.6) for q in c['gens']] + [LineString(l).buffer(1.9) for l in c['trajets']]
        g += [Point(q).buffer(4) for q in c['canons']] + [Point(q).buffer(3) for q in c['poteaux']] + [Point(q[:2]).buffer(q[2] + 1.5) for q in c['obstacles'] if q[2] != 3.1]
        F['passage'] = unary_union(g)
        F['bord'] = box(-2 * half, -2 * half, 2 * half, 2 * half).difference(box(-half + 40, -half + 40, half - 40, half - 40))
        self.F, self.tout = F, unary_union(list(F.values()))

    def h(self, x, z):
        f, g = (x + self.half) / 2 - 0.5, (z + self.half) / 2 - 0.5; n = self.n
        f, g = min(max(f, 0), n - 1.001), min(max(g, 0), n - 1.001); i, j = int(f), int(g); a, b = f - i, g - j; S = self.sol
        return ((S[j * n + i] * (1 - a) + S[j * n + i + 1] * a) * (1 - b) + (S[(j + 1) * n + i] * (1 - a) + S[(j + 1) * n + i + 1] * a) * b) / 10

    def sol_bord(self, g):
        L = g.exterior; k = max(8, int(L.length / 1.5)); q = [L.interpolate(i / k, normalized=True) for i in range(k)]
        v = [self.h(p.x, p.y) for p in q]; return min(v), max(v)


def axe(g):
    """angle du grand côté du rectangle englobant minimal"""
    r = list(g.minimum_rotated_rectangle.exterior.coords); a, b, c = r[0], r[1], r[2]
    p, q = (a, b) if math.dist(a, b) >= math.dist(b, c) else (b, c)
    return math.atan2(q[1] - p[1], q[0] - p[0])


def pan(g):
    r = g.minimum_rotated_rectangle.exterior.coords; return tuple(sorted((math.dist(r[0], r[1]), math.dist(r[1], r[2]))))


def rogne(g, zone):
    """g moins la zone, par rectangles parallèles à g (tranches de 6 m) : les murs restent droits"""
    if not g.intersects(zone): return g
    a = axe(g); o = g.centroid; T = lambda q: rotate(q, -a, origin=o, use_radians=True); G = T(g); Z = T(g.intersection(zone)); cut = []
    for q in polys(Z):
        if q.area < 0.2: continue
        x0, z0, x1, z1 = q.bounds; n = max(1, math.ceil((x1 - x0) / 6)); m = max(1, math.ceil((z1 - z0) / 6))
        if n >= m: B = [box(x0 + (x1 - x0) * i / n, -1e4, x0 + (x1 - x0) * (i + 1) / n, 1e4) for i in range(n)]
        else: B = [box(-1e4, z0 + (z1 - z0) * i / m, 1e4, z0 + (z1 - z0) * (i + 1) / m) for i in range(m)]
        cut += [box(*k.bounds).buffer(0.02) for s in B for k in polys(q.intersection(s)) if k.area > 0.05]
    return rotate(G.difference(unary_union(cut)), a, origin=o, use_radians=True)


def propre(g):
    """sans languette ni miette, sans trou, simplifié"""
    out = []
    for q in polys(g.buffer(-THIN, **MITRE).buffer(THIN, **MITRE).intersection(g.buffer(0.01))):
        q = q.simplify(TOL)
        for r in sans_trou(q):
            r = Polygon(r.exterior).simplify(0.05)
            if r.is_valid and r.area >= AMIN and r.buffer(-THIN * 0.8).area > 0: out.append(r)
    return out


def sans_trou(q):
    if not q.interiors: return [q]
    a = axe(q); c = Polygon(q.interiors[0]).centroid; dx, dz = -math.sin(a) * 500, math.cos(a) * 500
    return [k for p in polys(split(q, LineString([(c.x - dx, c.y - dz), (c.x + dx, c.y + dz)]))) for k in sans_trou(p)]


def corps(g, prof=0):
    """découpe en corps presque rectangulaires (toits à pans)"""
    k = g.area / g.minimum_rotated_rectangle.area
    if k > 0.86 or g.area < 55 or prof > 4: return [g]
    P = list(g.exterior.coords)[:-1]; n = len(P); s = 1 if g.exterior.is_ccw else -1; best = None; a0 = axe(g)
    cand = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        if s * ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < -0.3:
            for d in (math.atan2(b[1] - a[1], b[0] - a[0]), math.atan2(c[1] - b[1], c[0] - b[0]), a0, a0 + math.pi / 2): cand.append((b, d))
    if not cand or prof < 2:
        for t in (0.33, 0.5, 0.67):
            r = rotate(g, -a0, origin=(0, 0), use_radians=True).bounds; x = r[0] + (r[2] - r[0]) * t; z = (r[1] + r[3]) / 2
            cand.append(((x * math.cos(a0) - z * math.sin(a0), x * math.sin(a0) + z * math.cos(a0)), a0 + math.pi / 2))
    for (x, z), d in cand:
        L = LineString([(x - 500 * math.cos(d), z - 500 * math.sin(d)), (x + 500 * math.cos(d), z + 500 * math.sin(d))])
        S = polys(split(g, L))
        if len(S) < 2 or any(q.area < 18 or pan(q)[0] < 3.4 for q in S): continue
        sc = sum(q.area * q.area / q.minimum_rotated_rectangle.area for q in S) / g.area - 0.03 * (len(S) - 2) - 0.02 * L.intersection(g).length / math.sqrt(g.area)
        if best is None or sc > best[0]: best = (sc, S)
    if not best or best[0] < k + 0.03: return [g]
    return [r for q in best[1] for r in corps(q, prof + 1)]


def prolonge(C):
    """chaque corps est prolongé jusqu'au faîtage du corps voisin plus large, sous son toit"""
    out = []
    for i, g in enumerate(C):
        e = g
        for j, o in enumerate(C):
            if i == j: continue
            c = g.buffer(0.05).intersection(o)
            if c.is_empty or c.area < 0.1: continue
            wo, wi = pan(o)[0], pan(g)[0]
            if wo < wi - 0.5 or (abs(wo - wi) <= 0.5 and j > i): continue
            m = c.centroid; a = axe(g)
            d = max(((math.cos(b), math.sin(b)) for b in (a, a + math.pi / 2, a + math.pi, a - math.pi / 2)), key=lambda d: o.contains(Point(m.x + d[0] * 1.2, m.y + d[1] * 1.2)) * 10 + (o.centroid.x - m.x) * d[0] * 0.01 + (o.centroid.y - m.y) * d[1] * 0.01)
            l = wo * 0.5; E = unary_union([translate(c, d[0] * l * t, d[1] * l * t) for t in (0, 1)]).convex_hull.intersection(o.buffer(-0.15, **MITRE))
            u = g.union(E).buffer(0.06, **MITRE).buffer(-0.06, **MITRE).simplify(0.1)
            if u.geom_type == 'Polygon' and not u.interiors: e = e.union(u) if e is not g else u
        out.append(Polygon(e.exterior).simplify(0.1) if e.geom_type == 'Polygon' else g)
    return out


def cellules(M, x0, z0):
    """contour des cases vraies d'un bloc (coin x0, z0), par rangées de 1 m"""
    B = []
    for j, l in enumerate(M):
        i = 0; n = len(l)
        while i < n:
            if not l[i]: i += 1; continue
            a = i
            while i < n and l[i]: i += 1
            B.append(box(x0 + a, z0 + j, x0 + i, z0 + j + 1))
    return unary_union(B)


def ouvre(g, d): return g.buffer(-d, **MITRE).buffer(d + .02, **MITRE)


class Haut:
    """partie haute réelle (batiments_laser.Reel) : bas(g), niveaux(g), toit(g)"""
    def __init__(self, reel): self.r = reel

    def bloc(self, g):
        import numpy as np
        x0, z0, x1, z1 = (int(math.floor(v)) for v in g.bounds); im = self.r.H[z0 + 1400:z1 + 1402, x0 + 1400:x1 + 1402]; X, Z = np.meshgrid(np.arange(im.shape[1]) + x0 + .5, np.arange(im.shape[0]) + z0 + .5)
        from shapely import contains_xy
        return x0, z0, im, self.r.S[z0 + 1400:z1 + 1402, x0 + 1400:x1 + 1402], contains_xy(g, X, Z)

    def bas(self, g, seuil):
        """partie basse (terrasse, cour) : assez large pour compter ; les bords à moins de 1 m d'une partie haute sont gardés"""
        x0, z0, H, _, d = self.bloc(g.buffer(1)); return ouvre(cellules((H < seuil) & d, x0, z0).buffer(.05), .9)

    def niveaux(self, g, prof=0):
        """g coupé là où le toit change nettement de niveau"""
        import numpy as np
        if g.area < 70 or prof > 3: return [g]
        x0, z0, H, S, d = self.bloc(g); m = d & (H >= 2.5); v = np.sort(S[m])
        if len(v) < 60: return [g]
        c = v.cumsum(); n = np.arange(1, len(v) + 1); a = c / n; b = (c[-1] - c) / np.maximum(1, len(v) - n); k = int((n * (len(v) - n) * (b - a) ** 2)[25:-25].argmax()) + 25
        if b[k] - a[k] < 3.6: return [g]
        t = (v[k] + v[min(k + 1, len(v) - 1)]) / 2; hi = ouvre(cellules(m & (S > t), x0, z0).buffer(.05), 1.4); lo = ouvre(cellules(m & (S <= t), x0, z0).buffer(.05), 1.4)
        if hi.area < 28 or lo.area < 28: return [g]
        U = polys(ouvre(rogne(g, lo.intersection(g)), 1.2)); U = [q for q in U if q.area > 20]
        if not U: return [g]
        u = unary_union(U); V = [q for q in polys(ouvre(g.difference(u), 1.2)) if q.area > 14]
        return [q for w in U + V for q in self.niveaux(w, prof + 1)] if V else [g]

    def toit(self, g, q):
        import numpy as np
        _, _, H, S, d = self.bloc(g); v = S[d & (H >= 2.5)]; return float(np.percentile(v, q)) if len(v) > 5 else None

    def vide(self, g):
        _, _, H, _, d = self.bloc(g); return float((H[d] < 2).mean()) if d.any() else 1.0


def style(jeu, b, touch, lieux):
    """famille de façade : celle du bâtiment du jeu que l'ajout touche ou côtoie, sinon celle du lieu"""
    c, A = b['g'].centroid, b['g'].area; lieu = min(lieux, key=lambda q: math.hypot(q[1] - c.x, q[2] - c.y))[0]
    if touch:
        p, t = touch[1]['pal'], touch[1]['type']
        if p == 'pc_rust' or p == 'pc_tower' or p == 'lf_wood': return 'c'
        if p == 'cm_cream': return 'r'
        if p == 'pq_dark': return 'a'
        return 'h' if t == 'chalet' else 'v'
    if 'Aime' in lieu: return 'a'
    if 'Centre' in lieu: return 'c'
    return 'v' if A > 160 else 'h'


def construire(code, B, half, haut):
    jeu = Jeu(code, half); lieux = jeu.c['lieux']; P, cote = [], []; T = STRtree([g for g, _ in jeu.bat])
    for i, b in enumerate(B):
        g = b['g']; dans = g.intersection(jeu.vol).area / g.area
        if b['id'].split('/')[0] in GARE: continue
        k = rogne(g.difference(jeu.trou), jeu.tout); bas = haut.bas(g, CORPS.get(b['id'].split('/')[0], 2.5))
        k = rogne(k, bas.intersection(k)) if not k.is_empty and not bas.is_empty else k
        R = [q for w in propre(k) for v in haut.niveaux(w) for q in propre(v)]
        R = [q for q in R if haut.vide(q) < .3]
        near = [jeu.bat[t] for t in T.query(g) if jeu.bat[t][0].intersection(g).area > 3 and not jeu.bat[t][1]['pont']]
        near.sort(key=lambda q: -q[0].intersection(g).area)
        lo, hi = jeu.sol_bord(g); eg = lo + b['h']
        tot = dans + sum(r.difference(jeu.vol).area for r in R) / g.area
        if haut.vide(g) > .85: cote.append((b, 'dalle ou terrasse au ras du sol (laser)', {})); R = []
        elif dans < 0.15 and tot < 0.15:
            A = {n: g.intersection(z).area / g.area for n, z in jeu.F.items()}; why = max(A, key=A.get)
            if A['remontée'] > .75: why = 'gare ou ligne de remontée'
            cote.append((b, why, A)); R = []
        # sans bâtiment du jeu à toucher : la famille du plus proche, à 15 m au plus
        vois = near or sorted((q for q in (jeu.bat[t] for t in T.query(g.buffer(15))) if q[0].distance(g) < 15 and not q[1]['pont']), key=lambda q: q[0].distance(g))
        st = style(jeu, b, vois[0] if vois else None, lieux)
        for r in R:
            touch = [q for q in near if q[0].distance(r) < 0.05]
            pans = st in 'vh'
            C = corps(r) if pans else [r]
            def egout(o):
                t = haut.toit(o, 95 if pans else 75); t = eg if t is None else t
                e = t - PITCH[st] * pan(o)[0] / 2 if pans else t - .9
                if touch:
                    q = max(touch, key=lambda q: q[0].buffer(0.4).intersection(r).area)[1]
                    if abs(q['toit'] - e) <= ALIGN: e = q['toit'] - 0.25
                return e
            for q, o in zip(prolonge(C) if pans and len(C) > 1 else C, C):
                # pas de toit au ras de la neige côté amont : chaque corps est relevé s'il le faut (toits en gradins dans la pente)
                s_lo, s_hi = jeu.sol_bord(o); ec = max(egout(o), s_lo + 2.65, s_hi + 1.2 if s_hi - s_lo < 6 or o.area < 80 else (s_lo + s_hi) / 2 + 2.65)
                P.append({'g': q, 'o': o, 'e': ec, 'h': b['h'], 'st': st, 'i': i, 'pans': pans})
    # murs : libre (f), libre avec balcon (b), contre un volume plus bas (x), caché (n)
    G = [p['g'] for p in P]; T2 = STRtree(G); out = []
    for k, p in enumerate(P):
        g = p['g'].simplify(0.02); ring = list(g.exterior.coords)[:-1]
        if not g.exterior.is_ccw: ring.reverse()
        vois = [(P[j]['g'], P[j]['e']) for j in T2.query(g.buffer(3)) if j != k] + [(jeu.bat[j][0], jeu.bat[j][1]['toit']) for j in T.query(g.buffer(3)) if not jeu.bat[j][1]['pont']]
        def at(x, z):
            q = Point(x, z); h = [e for v, e in vois if v.contains(q)]; return max(h) if h else None
        pts, fl = [], ''
        for a, b in zip(ring, ring[1:] + ring[:1]):
            L = math.dist(a, b)
            if L < 0.05: continue
            ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = uz, -ux; m = max(1, round(L / 0.8)); seq = []
            for i in range(m):
                t = (i + 0.5) / m * L; x, z = a[0] + ux * t, a[1] + uz * t; h = at(x + nx * 0.35, z + nz * 0.35)
                seq.append('f' if h is None else 'n' if h >= p['e'] - 0.3 else 'x')
            runs = []
            for i, s in enumerate(seq):
                if runs and runs[-1][0] == s: runs[-1][2] = i + 1
                else: runs.append([s, i, i + 1])
            # un reste de moins de 1,5 m suit son voisin
            while len(runs) > 1 and (w := min(range(len(runs)), key=lambda i: runs[i][2] - runs[i][1])) is not None and (runs[w][2] - runs[w][1]) * L / m < 1.5:
                s, i0, i1 = runs.pop(w); j = min(w, len(runs) - 1) if w == 0 else w - 1
                if s == 'f' and runs[j][0] != 'f': runs[j][0] = 'x'
                runs[j][1], runs[j][2] = min(runs[j][1], i0), max(runs[j][2], i1)
                q = []
                for r in runs:
                    if q and q[-1][0] == r[0]: q[-1][2] = r[2]
                    else: q.append(r)
                runs = q
            for s, i0, i1 in runs:
                t0, t1 = i0 / m * L, i1 / m * L
                if s == 'f' and t1 - t0 >= 4.5 and all(at(a[0] + ux * t + nx * 2.2, a[1] + uz * t + nz * 2.2) is None for t in [t0 + (t1 - t0) * q / 6 for q in range(7)]): s = 'b'
                pts.append((round((a[0] + ux * t0) * 10), round((a[1] + uz * t0) * 10))); fl += s
        # sommets confondus après l'arrondi
        q = [(v, f) for i, (v, f) in enumerate(zip(pts, fl)) if v != pts[(i + 1) % len(pts)]]
        if len(q) < 3 or not Polygon([v for v, _ in q]).is_valid: continue
        flat = [q[0][0][0], q[0][0][1]]
        for (u, _), (v, _) in zip(q, q[1:]): flat += [v[0] - u[0], v[1] - u[1]]
        # corps à pans : angle du faîtage, d'après le corps sans son prolongement
        rec = [p['st'], round(p['e'] * 10), p['i'], ''.join(f for _, f in q), flat]
        if p['pans']: rec.append(round(axe(p['o']) * 100))
        out.append(rec)
    return jeu, out, cote


def main():
    from batiments_laser import Reel, CORPS as C0
    globals()['CORPS'] = C0; reel = Reel(); haut = Haut(reel); B, half = reel.B, reel.half; U = unary_union([b['g'] for b in B]); print('contours IGN', len(B), round(U.area), 'm²')
    seen, bits, rap = {}, [], []
    for n, code in enumerate(CODES):
        jeu, L, cote = construire(code, B, half, haut)
        for r in L:
            k = json.dumps(r); i = seen.setdefault(k, len(bits))
            if i == len(bits): bits.append([0, r])
            bits[i][0] |= 1 << n
        S = []
        for r in L:
            x, z = r[4][0], r[4][1]; q = [(x / 10, z / 10)]
            for i in range(2, len(r[4]), 2): x += r[4][i]; z += r[4][i + 1]; q.append((x / 10, z / 10))
            S.append(Polygon(q))
        A = unary_union([q.buffer(0) for q in S]).difference(jeu.vol); V = jeu.vol.union(A)
        part = [b['g'].intersection(V).area / b['g'].area for b in B]
        rap.append((code, jeu, L, cote, U.intersection(jeu.vol).area / U.area, U.intersection(V).area / U.area, sum(q < .15 for q in part), 1 - A.intersection(U).area / A.area, A.area))
        print(code, 'corps', len(L), 'sommets', sum(len(r[3]) for r in L), 'couverture %.1f %% → %.1f %%' % (100 * rap[-1][4], 100 * rap[-1][5]), 'absents', rap[-1][6], 'hors réel %.2f %%' % (100 * rap[-1][7]), 'marge de clairance', round(A.intersection(jeu.tout).area, 1))
    data = {'v': 1, 'source': 'IGN BD TOPO® (Licence Ouverte Etalab 2.0), tools/bdtopo_ajouts.py', 'h': [round(b['h'] * 10) for b in B], 'corps': [[b] + r for b, r in bits]}
    s = json.dumps(data, separators=(',', ':'), ensure_ascii=False)
    for f in (os.path.join(ASSETS, 'batiments_ajoutes.json'), os.path.join(WEB, 'public', 'assets', 'batiments_ajoutes.json')): open(f, 'w').write(s)
    ref = [[b['id'], round(b['h'], 1), [round(v * 10) for q in list(b['g'].simplify(0.1).exterior.coords)[:-1] for v in q]] for b in B]
    open(os.path.join(WEB, 'tests', 'baselines', 'station-ign.json'), 'w').write(json.dumps(ref, separators=(',', ':')) + '\n')
    # relevé laser compact : hauteur (1 + demi-mètres, 0 hors contour à 2 m près) et altitude des toits (quarts de mètre, dans le repère du jeu), cases de 1 m
    import numpy as np
    z = lambda a: base64.b64encode(zlib.compress(a.tobytes(), 9)).decode()
    H = np.where(reel.bord, 1 + np.clip(np.floor(reel.H * 2), 0, 254), 0).astype('u1'); T = np.where(reel.haut, np.round(reel.S * 4), 0).astype('<i2'); D = T.copy(); D[:, 1:] -= T[:, :-1]
    json.dump({'source': 'IGN LiDAR HD (Licence Ouverte Etalab 2.0), tools/bdtopo_ajouts.py', 'n': 2800, 'hauteur': z(H), 'toit': z(D), 'gare': list(GARE), 'recents': [b['id'] for b in reel.recents]}, open(os.path.join(WEB, 'tests', 'baselines', 'station-laser.json'), 'w'))
    md = ['# S10, lots 1 et 1 bis : bâtiments ajoutés d’après la BD TOPO® et le LiDAR HD de l’IGN', '', 'Généré par `tools/bdtopo_ajouts.py`. %d contours IGN de 40 m² et plus, %d m² d’emprise. Fichier : %d Ko.' % (len(B), U.area, len(s.encode()) // 1024), '',
          '| | Ordinateur | Téléphone |', '|---|---|---|']
    for lab, f in (('Corps ajoutés', lambda r: '%d' % len(r[2])), ('Emprise ajoutée', lambda r: '%d m²' % r[8]), ('Emprise réelle couverte avant', lambda r: '%.1f %%' % (100 * r[4])), ('Emprise réelle couverte après', lambda r: '%.1f %%' % (100 * r[5])),
                   ('Bâtiments absents (couverts à moins de 15 %)', lambda r: '%d' % r[6]), ('Emprise ajoutée hors du bâti réel', lambda r: '%.2f %%' % (100 * r[7]))): md.append('| %s | %s | %s |' % (lab, f(rap[0]), f(rap[1])))
    for r in rap:
        md += ['', '## Laissés de côté, ' + ('ordinateur' if r[0] == 'ordinateur' else 'téléphone'), '', '| Centre (x, z) | Emprise | Raison | Part gênée |', '|---|---|---|---|']
        md += ['| %.0f, %.0f | %.0f m² | %s | %s |' % (b['g'].centroid.x, b['g'].centroid.y, b['g'].area, why, ', '.join('%s %.0f %%' % (n, 100 * v) for n, v in A.items() if v > 0.02)) for b, why, A in r[3]]
    open(os.path.join(ROOT, 'review', 'batiments_ajoutes_S10.md'), 'w').write('\n'.join(md) + '\n')
    print('fichier', len(s.encode()), 'octets,', len(bits), 'corps distincts')


if __name__ == '__main__':
    main()
