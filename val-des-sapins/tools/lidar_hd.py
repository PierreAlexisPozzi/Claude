"""S10, lot 1 bis : relevé laser LiDAR HD de l'IGN sur le secteur, au pas de 1 m (hauteur au-dessus du sol, sol, surface).

Service public sans clé (data.geopf.fr, WMS-Raster), gardé dans web/.cache/raw/lidar_<MNH|MNT>.npy : tableau [z + 1400, x + 1400]
dans le repère du jeu ; altitude du jeu = MNT − alt0. Le laser voit aussi les arbres et les câbles : ne le lire que dans un
contour de la BD TOPO. Il peut être plus ancien qu'un bâtiment récent (contour créé après, laser vide).
Licence des données : Licence Ouverte Etalab 2.0. numpy ne sert qu'ici. Usage : python3 tools/lidar_hd.py
"""
import json, math, os, sys, urllib.parse, urllib.request
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bdtopo_buildings import ASSETS, ROOT

CACHE, HALF, PAS = os.path.join(ROOT, 'web', '.cache', 'raw'), 1400, 700


def tuile(kind, meta, x0, z0, x1, z1):
    kx, kz = 111320 * math.cos(math.radians(meta['lat0'])), 110574
    bb = (meta['lat0'] - z1 / kz, meta['lon0'] + x0 / kx, meta['lat0'] - z0 / kz, meta['lon0'] + x1 / kx)
    w, h = x1 - x0, z1 - z0
    q = dict(SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap', LAYERS='IGNF_LIDAR-HD_%s_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93' % kind, STYLES='',
             CRS='EPSG:4326', BBOX=','.join('%.8f' % b for b in bb), WIDTH=w, HEIGHT=h, FORMAT='image/x-bil;bits=32')
    d = urllib.request.urlopen('https://data.geopf.fr/wms-r/wms?' + urllib.parse.urlencode(q), timeout=90).read()
    if len(d) != w * h * 4: raise SystemExit('réponse inattendue pour %s : %d octets' % (kind, len(d)))
    return np.frombuffer(d, '<f4').reshape(h, w)


def laser():
    """(hauteur au-dessus du sol, altitude du sol dans le jeu)"""
    meta = json.load(open(os.path.join(ASSETS, 'plagne.json')))['meta']; out = []
    for kind in ('MNH', 'MNT'):
        f = os.path.join(CACHE, 'lidar_%s.npy' % kind)
        if not os.path.exists(f):
            os.makedirs(CACHE, exist_ok=True); a = np.zeros((2 * HALF, 2 * HALF), '<f4')
            for z in range(0, 2 * HALF, PAS):
                for x in range(0, 2 * HALF, PAS): a[z:z + PAS, x:x + PAS] = tuile(kind, meta, x - HALF, z - HALF, x - HALF + PAS, z - HALF + PAS)
            np.save(f, a)
        out.append(np.load(f))
    return out[0], out[1] - meta['alt0']


if __name__ == '__main__':
    h, s = laser(); print('laser', h.shape, 'hauteur max %.1f m' % h.max(), 'sol de %.0f à %.0f m (altitude du jeu)' % (s.min(), s.max()))
