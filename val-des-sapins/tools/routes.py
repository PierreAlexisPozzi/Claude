"""S10, lot 2 : routes revêtues et parkings de La Plagne, pour les peindre déneigés dans la matière du relief.

Préparation hors ligne : le jeu ne fait que lire le fichier produit (assets/routes.json).
  1. routes : BD TOPO® de l'IGN, couche « troncon_de_route », natures « Route à 1 chaussée » et « Rond-point » (les routes empierrées, chemins et
     sentiers sont sous la neige l'hiver). Largeur de chaussée de l'IGN. Les tronçons en pont (position 1) et en tunnel (position -1) sont gardés à
     part : le jeu n'y peint rien ;
  2. parkings : BD TOPO®, couche « equipement_de_transport » (nature « Parking »), et OpenStreetMap (« amenity=parking » en surface), réunis quand ils
     se recouvrent. Écartés : parkings couverts ou souterrains (EXCLUS, avec la raison) ;
  3. ce qui manque aux deux sources est levé à la main sur la photo aérienne de l'IGN (LEVES), à partir de la grille de 10 m tracée dessus ;
  4. les contours de bâtiments de la BD TOPO sont retirés des parkings, et le relevé laser (LiDAR HD) dit ce qu'il y a de haut dessus.

Sorties : assets/routes.json (copié dans web/public/assets/), web/tests/baselines/routes-ign.json (axes et contours bruts, pour les tests) et
review/parkings_S10.md (chaque parking, sa source, sa surface, ce que dit la photo).
Licences : IGN, Licence Ouverte Etalab 2.0 ; OpenStreetMap, ODbL 1.0. shapely et numpy (BSD) ne servent qu'ici.

Usage : python3 tools/routes.py [--refresh]
"""
import json, math, os, sys, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union, linemerge
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bdtopo_buildings import ASSETS, ROOT
from lidar_hd import laser

RAW, WEB = os.path.join(ROOT, 'web', '.cache', 'raw'), os.path.join(ROOT, 'web')
META = json.load(open(os.path.join(ASSETS, 'plagne.json')))['meta']
KX, KZ, HALF = 111320 * math.cos(math.radians(META['lat0'])), 110574, 1400
ZONE = box(-HALF, -HALF, HALF, HALF)
NATURES = ('Route à 1 chaussée', 'Route à 2 chaussées', 'Rond-point', 'Bretelle')
UA = {'User-Agent': 'val-des-sapins-data/1.0'}

# parkings des sources qui ne sont pas à l'air libre au niveau du sol (vus sur la photo) : centre, raison
EXCLUS = [
    (-894, -848, 'parking couvert d’Aime 2000 : bâtiment, déjà construit'),
    (603, -561, 'souterrain, sous la dalle d’une résidence de Plagne Soleil'),
    (65, -332, 'souterrain (Le Boulevard) : pente enherbée sur la photo'),
    (1441, -1245, 'couvert (Bellecôte P1) : bâtiment, en limite de secteur'), (1450, -1244, 'couvert (Bellecôte P1) : bâtiment, en limite de secteur'),
    (-27, -1047, 'abri à voitures privé, couvert'),
    (-937, -794, 'sur la dalle du Paquebot des Neiges'),
]
# levés sur la photo aérienne : nom, contour (repère du jeu, mètres)
LEVES = [
    ('Plagne Centre, croissant nord', [(-20, -388), (-13, -403), (-6, -411), (2, -418), (10, -419.5), (18, -417), (22, -412), (30, -409), (38, -403), (28, -397), (16, -396), (4, -393), (-8, -390), (-14, -383), (-20, -382)]),
    ('Plagne Centre, devant la gare nord-est', [(60, -391), (88, -389), (85, -379), (83, -371), (76, -371), (66, -381)]),
    ('Plagne Centre, entrée nord, sous le mur', [(181, -622), (186, -619), (190, -612), (193, -605), (193.5, -595), (193, -585), (189, -577), (184, -570), (178, -558), (172, -551), (157, -560), (146, -566), (152, -573), (160, -587), (168, -600), (175, -612)]),
    ('Plagne Centre ouest, immeuble de la boucle', [(-526, -343), (-523, -350), (-517, -351), (-508, -362), (-505, -356), (-504, -345), (-500, -335), (-506, -334), (-513, -343)]),
    ('Plagne Centre ouest, derrière le garage', [(-444, -320), (-440, -330), (-434, -333), (-417, -328), (-409, -327), (-411, -313), (-417, -307), (-425, -306), (-432, -301), (-438, -302), (-440, -308), (-446, -313)]),
    ('Plagne Centre ouest, sous le rond-point', [(-358, -230), (-348, -224), (-342, -212), (-337, -198), (-334, -188), (-341, -187), (-344, -200), (-350, -214), (-357, -222)]),
    ('Plagne Centre, cour nord', [(-246, -219), (-222, -226), (-216, -219), (-208, -225), (-203, -228), (-198, -228), (-186, -231), (-182, -213), (-187, -210), (-195, -210), (-200, -208), (-205, -212), (-222, -212), (-230, -206), (-240, -207)]),
    ('Plagne Centre, cour des garages', [(-228, -188), (-212, -189), (-207.5, -173), (-205, -169), (-228, -162)]),
    ('Plagne Centre, cour ouest', [(-281, -182), (-252, -181), (-251, -175), (-251, -166), (-277, -164), (-276, -169), (-283, -172)]),
    ('est de Plagne Villages, dans l’épingle', [(810, -190), (818, -185), (840, -181), (852, -178), (860, -171), (865, -163), (862, -158), (856, -154), (848, -154), (840, -158), (828, -170), (815, -183)]),
    ('est de Plagne Villages, terrasses (partie nord)', [(880, -170), (915, -170), (922, -165), (929, -152), (905, -141), (899, -148), (890, -152), (884, -157), (888, -164), (880, -167)]),
    ('Aime 2000, entre les lacets', [(-863, -789), (-862, -795), (-856, -798), (-851, -797), (-845, -786), (-837, -770), (-838, -764), (-843, -767), (-853, -777)]),
    ('Aime 2000, ouest du parking couvert', [(-928, -868), (-922, -868), (-919, -857), (-899, -823), (-897, -820), (-908, -813), (-915, -818), (-922, -836), (-927, -851)]),
    ('Aime 2000, sud du parking couvert', [(-882, -812), (-873, -815), (-868, -821), (-864, -826), (-860, -828), (-856, -815), (-857, -812), (-868, -804), (-873, -803)]),
    ('Plagne Soleil, place nord', [(668, -569), (688, -567), (699, -562), (709, -551), (712, -541), (699, -540), (692, -541), (683, -548), (675, -552), (674, -560)]),
    ('Plagne Soleil, rangée nord', [(672, -583), (680, -584), (692, -578), (704, -570), (718, -558), (716, -553), (708, -558), (698, -567), (688, -573), (672, -576)]),
    ('Plagne Soleil, aire gravillonnée', [(671, -600), (676, -600), (690, -594), (702, -587), (697, -584), (684, -587), (671, -587)]),
    ('est de Plagne Villages, rangée le long de la rue', [(804, -267), (808, -273), (852, -239), (848, -233)]),
    ('Plagne 1800, commerces', [(15, -836), (23, -836), (21, -828), (19, -818), (15, -806), (12, -800), (5, -800), (-1, -803), (-6, -808), (-8, -812), (-3, -815), (4, -818), (9, -818), (13, -822), (14, -830)]),
    ('Plagne 1800, entrée ouest', [(-141, -1090), (-134, -1094), (-131, -1086), (-125, -1077), (-113, -1073), (-104, -1076), (-103, -1070), (-115, -1067), (-128, -1069), (-135, -1076)]),
]


def xz(c): return (c[0] - META['lon0']) * KX, -(c[1] - META['lat0']) * KZ


def cache(nom, lire):
    f = os.path.join(RAW, nom)
    if not os.path.exists(f) or '--refresh' in sys.argv:
        os.makedirs(RAW, exist_ok=True); d = lire(); open(f, 'wb').write(d)
    return open(f, 'rb').read()


def wfs(couche):
    """toute la couche sur le secteur (100 m de marge), par pages de 1 000 objets"""
    m = HALF + 100; bb = (META['lat0'] - m / KZ, META['lon0'] - m / KX, META['lat0'] + m / KZ, META['lon0'] + m / KX)
    def lire():
        out = []
        while True:
            q = dict(SERVICE='WFS', VERSION='2.0.0', REQUEST='GetFeature', TYPENAMES='BDTOPO_V3:' + couche, OUTPUTFORMAT='application/json', SRSNAME='EPSG:4326',
                     BBOX='%f,%f,%f,%f,urn:ogc:def:crs:EPSG::4326' % bb, COUNT=1000, STARTINDEX=len(out), SORTBY='cleabs')
            p = json.load(urllib.request.urlopen(urllib.request.Request('https://data.geopf.fr/wfs/ows?' + urllib.parse.urlencode(q), headers=UA), timeout=120))['features']
            out += p
            if len(p) < 1000: return json.dumps(out).encode()
    return json.loads(cache('bdtopo_%s.json' % couche, lire))


def osm():
    m = HALF + 100
    url = 'https://api.openstreetmap.org/api/0.6/map?bbox=%f,%f,%f,%f' % (META['lon0'] - m / KX, META['lat0'] - m / KZ, META['lon0'] + m / KX, META['lat0'] + m / KZ)
    root = ET.fromstring(cache('plagne_osm.xml', lambda: urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180).read()))
    N = {n.get('id'): xz((float(n.get('lon')), float(n.get('lat')))) for n in root.iter('node')}; out = []
    for w in root.iter('way'):
        t = {k.get('k'): k.get('v') for k in w.iter('tag')}; p = [N[n.get('ref')] for n in w.iter('nd') if n.get('ref') in N]
        if t.get('amenity') == 'parking' and len(p) > 3: out.append(Polygon(p).buffer(0))
    return out


def polys(g): return [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [q for k in getattr(g, 'geoms', []) for q in polys(k)]
def lignes(g): return [] if g.is_empty else [g] if g.geom_type == 'LineString' else [q for k in getattr(g, 'geoms', []) for q in lignes(k)]


def lieu(x, z):
    p = min((q for q in json.load(open(os.path.join(ASSETS, 'plagne.json')))['places'] if q['kind'] == 'hamlet'), key=lambda q: math.hypot(q['x'] - x, q['z'] - z))
    d = math.hypot(p['x'] - x, p['z'] - z); return p['name'] if d < 330 else 'Plagne Bellecôte' if x > 1200 else 'à %d m de %s' % (round(d, -1), p['name'])


def deltas(pts):
    """décimètres, en écarts"""
    q = [(round(x * 10), round(z * 10)) for x, z in pts]; out = list(q[0])
    for a, b in zip(q, q[1:]):
        if a != b: out += [b[0] - a[0], b[1] - a[1]]
    return out


def main():
    # 1. routes, réunies par largeur et par position (sol, pont, tunnel)
    brut, par = [], {}
    for f in wfs('troncon_de_route'):
        p = f['properties']
        if p['nature'] not in NATURES or p['etat_de_l_objet'] != 'En service': continue
        for g in lignes(LineString([xz(c) for c in f['geometry']['coordinates']]).intersection(ZONE)):
            w, pos = p['largeur_de_chaussee'] or (5.5 if (p['nombre_de_voies'] or 1) > 1 else 3), int(p['position_par_rapport_au_sol'])
            brut.append((w, pos, g)); par.setdefault((w, pos), []).append(g)
    routes = []
    for (w, pos), L in sorted(par.items()):
        for g in lignes(linemerge(L) if len(L) > 1 else L[0]): routes.append([round(w * 10), pos, deltas(g.simplify(0.08).coords)])
    # 2. parkings
    exclu = lambda g: next((r for x, z, r in EXCLUS if abs(g.centroid.x - x) < 3 and abs(g.centroid.y - z) < 3), None)
    I = [Polygon([xz(c) for c in q[0]]).buffer(0) for f in wfs('equipement_de_transport') if 'arking' in (f['properties']['nature'] or '') for q in f['geometry']['coordinates']]
    src = [('IGN', '', g) for g in I if not exclu(g)] + [('OSM', '', g) for g in osm() if not exclu(g)] + [('photo', n, Polygon(p).buffer(0)) for n, p in LEVES]
    src = [(s, n, g) for s, n, g in src if g.intersects(ZONE)]
    tout = unary_union([g.buffer(0.7, join_style=2) for _, _, g in src]).buffer(-0.7, join_style=2)   # les places d'une même rangée se touchent
    bati = json.load(open(os.path.join(RAW, 'bdtopo_batiment.json')))
    B = unary_union([Polygon([xz(c) for c in q[0]]).buffer(0.3) for f in bati['features'] if f['properties']['etat_de_l_objet'] == 'En service' and not f['properties']['construction_legere'] for q in f['geometry']['coordinates']])
    haut, _ = laser(); liste = []
    for g in polys(tout):
        net = [q for q in polys(g.intersection(ZONE).difference(B).buffer(-0.4).buffer(0.4)) if q.area > 8]
        if not net: continue
        ici = [(s, n) for s, n, q in src if q.intersection(g).area > 1]; nom = next((n for _, n in ici if n), '')
        n = h = 0; a, b, c, d = g.bounds
        from shapely.prepared import prep
        from shapely.geometry import Point
        P = prep(g)
        for z in range(max(-HALF, int(b) - 1), min(HALF, int(d) + 2)):
            for x in range(max(-HALF, int(a) - 1), min(HALF, int(c) + 2)):
                if P.contains(Point(x + .5, z + .5)): n += 1; h += haut[z + HALF, x + HALF] >= 2.5
        liste.append(dict(x=round(g.centroid.x), z=round(g.centroid.y), aire=round(sum(q.area for q in net)), src=' + '.join(sorted({s for s, _ in ici})), nom=nom or lieu(g.centroid.x, g.centroid.y), brut=g, haut=round(100 * h / max(1, n)), g=[q.simplify(0.15) for q in net]))
    liste.sort(key=lambda k: -k['aire'])
    parkings = [[k + 1] + [deltas(list(q.exterior.coords)[:-1])] + [deltas(list(i.coords)[:-1]) for i in q.interiors if Polygon(i).area > 6] for k, l in enumerate(liste) for q in l['g']]
    out = json.dumps({'source': 'IGN BD TOPO (Etalab 2.0), OpenStreetMap (ODbL 1.0), leve sur photo IGN', 'routes': routes, 'parkings': parkings}, separators=(',', ':'))
    for f in (os.path.join(ASSETS, 'routes.json'), os.path.join(WEB, 'public', 'assets', 'routes.json')): open(f, 'w').write(out)
    # référence des tests : les axes tels que l'IGN les donne, et les parkings avec leur surface
    ref = {'axes': [[round(w * 10), pos, deltas(g.coords)] for w, pos, g in brut], 'parkings': [{'id': k + 1, 'aire': l['aire'], 'contours': [deltas(list(l['brut'].simplify(0.2).exterior.coords)[:-1])] + [deltas(list(i.coords)[:-1]) for i in l['brut'].interiors]} for k, l in enumerate(liste)]}
    open(os.path.join(WEB, 'tests', 'baselines', 'routes-ign.json'), 'w').write(json.dumps(ref, separators=(',', ':')) + '\n')
    km = lambda pos: sum(g.length for _, p, g in brut if p == pos)
    md = ['# Parkings du secteur (S10, lot 2)', '', 'Produit par `tools/routes.py`. Sources : BD TOPO® de l’IGN (Licence Ouverte Etalab 2.0), © les contributeurs d’OpenStreetMap (ODbL 1.0),',
          'et contours levés à la main sur la photo aérienne de l’IGN là où les deux premières n’ont rien (« photo »).', '',
          'Chaque parking de plus de 300 m² a été regardé sur la photo. « Haut » : part de la surface où le laser voit plus de 2,5 m (arbres, pylônes, gares).', '',
          'Routes : %d m au sol, %d m en pont et %d m en tunnel (non peints).' % (km(0), km(1), km(-1)), '',
          '## Dessinés, plus de 300 m² (%d, %d m²)' % (sum(l['aire'] > 300 for l in liste), sum(l['aire'] for l in liste if l['aire'] > 300)), '', '| N° | Centre (x, z) | Surface | Source | Haut | Lieu |', '|---|---|---|---|---|---|']
    lig = lambda k, l: '| %d | %d, %d | %d m² | %s | %d %% | %s |' % (k + 1, l['x'], l['z'], l['aire'], l['src'], l['haut'], l['nom'] or '')
    md += [lig(k, l) for k, l in enumerate(liste) if l['aire'] > 300]
    md += ['', '## Dessinés, plus petits (%d)' % sum(l['aire'] <= 300 for l in liste), '', '| N° | Centre (x, z) | Surface | Source | Haut | Lieu |', '|---|---|---|---|---|---|'] + [lig(k, l) for k, l in enumerate(liste) if l['aire'] <= 300]
    md += ['', '## Écartés', '', '| Centre (x, z) | Raison |', '|---|---|'] + ['| %d, %d | %s |' % e for e in EXCLUS]
    open(os.path.join(ROOT, 'review', 'parkings_S10.md'), 'w').write('\n'.join(md) + '\n')
    print('%d routes, %d parkings, %d octets' % (len(routes), len(liste), len(out)))


if __name__ == '__main__': main()
