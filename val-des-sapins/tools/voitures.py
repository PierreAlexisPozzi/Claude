"""S10, lot 3 : rangées de stationnement de la station, levées à la main sur la photo aérienne de l'IGN (20 cm par pixel, prise d'été).

Le relevé (RANGEES) est lu sur des agrandissements quadrillés tous les 10 m, parking par parking (numéros de review/parkings_S10.md ; 0 : file le long
d'une rue, hors parking). Une rangée va du centre de la première place au centre de la dernière ; les places y sont à pas égal. On ne lève que ce qui se
voit : voitures, traits au sol, bordures. La photo donne la place, le sens et le pas ; elle est d'été : le remplissage est un choix du jeu
(src/game/voitures.ts), pas une donnée.
Sans rangée, volontairement : terrain de tennis et bout sud du n° 1 (engins), n° 6, 9 et 19 (vides, sans marquage), n° 31, 41 et 43 (vides), n° 32
(traits, aucune voiture), n° 35 (sous une piste), n° 51 (trop étroit).

Sortie : assets/voitures.json (copié dans web/public/assets/) : [parking, x0, z0, x1, z1 (décimètres), places, file, biais (degrés)].
Contrôle : le relevé, ou les voitures du jeu, dessinés sur la photo (Pillow, hors ligne seulement).
Licence des photos : IGN, Licence Ouverte Etalab 2.0. Aucune photo n'entre dans le jeu.

Usage : python3 tools/voitures.py [--plan sortie.jpg [voitures.json]]   (voitures.json : [[x, z, cap, longueur, largeur], ...] lus dans le jeu)
"""
import io, json, math, os, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')

# parking : (x0, z0, x1, z1, places[, file[, biais]]) en mètres du jeu ; file = 1 : voitures l'une derrière l'autre ; biais : écart, en degrés, à la
# perpendiculaire de la rangée. Pas : 2,4 à 2,7 m en bataille, 5 à 7,5 m en file, 3,8 à 4,4 m sur les terrasses à camping-cars du n° 5, 2,9 à 3,3 m par endroits (n° 13, 18, 45).
RANGEES = {
    1: [(-814.4, -863.4, -809, -850.8, 6), (-809.8, -865.5, -804.3, -853.5, 6), (-807.5, -846.3, -799.7, -850.2, 4), (-804, -826.3, -793, -831.6, 6),
        (-806.5, -831.6, -795.5, -836.8, 6), (-797.2, -808.5, -787, -813.4, 5), (-799.7, -813.7, -789.5, -818.6, 5),
        (-786.1, -787.4, -775.4, -796.3, 6), (-789.8, -791.9, -779.1, -800.8, 6), (-780.8, -767.9, -762.9, -783.4, 10),
        (-784.6, -772.3, -766.7, -787.8, 10), (-773.3, -748.3, -750.1, -770, 13), (-777.3, -752.5, -754.1, -774.2, 13),
        (-752.5, -741.9, -737.2, -756.3, 9), (-756.5, -746.1, -741.2, -760.5, 9), (-715.2, -700, -699.2, -715.3, 10),
        (-719.2, -704.2, -703.2, -719.5, 10), (-788.3, -835, -780.5, -839, 4), (-791, -840.1, -783.2, -844.1, 4),
        (-780.8, -817.6, -772.8, -821.8, 4), (-783.6, -822.7, -775.6, -826.9, 4), (-770.1, -802.5, -763.7, -808.2, 4),
        (-773.9, -806.9, -767.5, -812.5, 4), (-758, -789.1, -751.8, -794.3, 4), (-761.7, -793.6, -755.5, -798.8, 4),
        (-745.1, -774.6, -737.4, -781.2, 5), (-748.8, -779.1, -741.1, -785.6, 5), (-732.6, -760.9, -726.5, -765.9, 4),
        (-736.3, -765.4, -730.2, -770.4, 4), (-719.3, -746.8, -713.3, -753, 4), (-723.5, -750.9, -717.4, -757, 4),
        (-706.5, -734.1, -700.6, -739.4, 4), (-710.3, -738.5, -704.4, -743.7, 4), (-693.7, -720.5, -687.6, -726.2, 4),
        (-697.6, -724.7, -691.5, -730.4, 4), (-681.3, -706.4, -677.5, -710, 3), (-685.2, -710.7, -681.4, -714.2, 3)],
    2: [(677, -334.9, 731.9, -309.4, 26), (663.5, -333.6, 729.3, -302.7, 31), (653.7, -325.7, 719.8, -294.5, 31), (675.9, -305.5, 714.6, -288.3, 17),
        (694.4, -338.8, 737.8, -319, 9, 1)],
    3: [(564.8, -287.4, 581.2, -289.7, 8), (584, -289.7, 597.4, -289.7, 6), (600.4, -289.2, 608.7, -287.6, 4), (568.2, -282.4, 581.5, -284.5, 6),
        (584.2, -284.6, 610.5, -282.9, 11), (655, -265.5, 676.8, -253.7, 11), (695.7, -238.3, 728.8, -220.6, 16)],
    4: [(898.5, -72.6, 906.3, -63.1, 6), (909.6, -60, 915.2, -44.8, 7)],
    5: [(910, -147.8, 926, -154.7, 5), (913.9, -138.1, 927.6, -144.1, 5), (922.3, -123.6, 937.5, -130.2, 5), (931.1, -114.4, 950.1, -122.7, 6),
        (937.5, -99.8, 960.6, -109.8, 7), (945.4, -89.3, 965.8, -98.1, 7), (956.2, -74.1, 972.7, -81.4, 6)],
    7: [(251.5, -620, 280.6, -622.1, 12), (237.3, -617.8, 248.9, -619.3, 5), (251.7, -613, 274.1, -615.2, 10), (256.5, -624.4, 267.2, -625.6, 3, 1),
        (246.2, -601, 248.5, -577, 10), (257.9, -586, 275.7, -603.9, 11)],
    8: [(421.1, -297.6, 440.7, -283.4, 11), (428.3, -274.9, 444.4, -267.5, 8), (416, -273.8, 422.3, -273.1, 3), (447.3, -265.9, 458, -265.6, 5),
        (442.8, -263, 454.5, -260.5, 6), (469.1, -264.6, 482.1, -265.5, 6), (485.5, -264, 488.4, -262.1, 2), (464, -259.3, 469.7, -259.4, 3)],
    10: [(-57.5, -1153.4, -60, -1143.3, 5), (-74.5, -1108.9, -76.1, -1103.8, 3), (-98.3, -1096.4, -95, -1096.2, 2)],
    11: [(178.6, -592.9, 176.8, -586.8, 3), (186, -580.8, 177.2, -560.7, 10)],
    12: [(156, -1241.8, 173.6, -1260.3, 11)],
    13: [(436.9, -357.8, 443.5, -348.5, 5), (447.4, -344.3, 452.3, -340.3, 3), (457.9, -337.9, 464.3, -337.8, 3),
        (470.4, -340.3, 475, -344.8, 3, 0, 15), (477.3, -347.4, 484.6, -353.4, 5)],
    14: [(1360.6, -1117.6, 1364.5, -1113.9, 3), (1383.1, -1096.3, 1385.8, -1093.8, 2)],
    15: [(-22.1, -383.7, -11.8, -401.4, 5, 1), (-7.5, -406.1, 2.9, -415.4, 6), (5.6, -416.3, 17.6, -414.5, 6), (-3.1, -394.7, 27, -400.1, 13)],
    16: [(-618.1, -963.9, -616.7, -957.6, 2, 1)],
    17: [(-235.8, -214.5, -220.2, -219.1, 7), (-215.7, -220.6, -206.3, -221.8, 5), (-198.4, -223.1, -190.2, -225, 4),
        (-193.2, -210.4, -190.7, -210.3, 2)],
    18: [(-313.5, -235, -314.1, -225.6, 4), (-311.5, -221.7, -308.5, -215.9, 3), (-307, -212, -305.8, -202.6, 5),
        (-326.8, -228.7, -326.7, -219.9, 4), (-325.7, -216.7, -322.5, -211.6, 3)],
    20: [(-440.7, -315, -435.9, -313.8, 3), (-419.7, -327.6, -420.8, -324.8, 2)],
    21: [(683.1, -547.9, 692.1, -556.4, 6), (689.3, -545.5, 696.1, -552.1, 5)],
    22: [(-925.7, -864.9, -924.6, -859, 3, 0, 22), (-921.1, -850.1, -913.5, -836.6, 7)],
    23: [(583, -524.9, 607, -512.1, 12), (590.7, -517, 600.4, -511.1, 5), (572.3, -518.3, 596.5, -500.7, 13)],
    24: [(125.1, -212.4, 136.9, -207.7, 6), (123.4, -207.5, 135.4, -203.4, 6)],
    25: [(17.6, -828.8, 15.8, -820.2, 4), (13, -818, 8.9, -811.6, 4), (-5.2, -810.6, -1.3, -805.1, 3)],
    26: [(-271.3, -179.8, -266.2, -180.2, 3)],
    27: [(-214.7, -186.7, -212.3, -179.9, 4)],
    28: [(805.4, -269.1, 822.4, -257.5, 9), (822.4, -257.5, 847.4, -236.9, 14)],
    29: [(-858.7, -787.5, -841.2, -768.2, 11), (-848, -789.2, -845.5, -784.4, 2, 1)],
    30: [(842.1, -62.5, 853.4, -35.2, 13), (846.3, -64.6, 858.1, -37.2, 13)],
    33: [(678.8, -580.9, 694.2, -573.9, 8), (696.5, -572.2, 715.8, -556.9, 11)],
    34: [(160.4, -284.8, 138.3, -235.8, 22)],
    36: [(-135.4, -1087, -132.2, -1080.6, 4), (-127.1, -1073, -123.1, -1070.6, 2)],
    37: [(105.3, -310.8, 88.2, -273.9, 17), (106, -314.6, 111.9, -326.9, 3, 1)],
    38: [(-865.7, -808.1, -863.3, -810.2, 2)],
    39: [(-508.2, -353.8, -507.1, -344.8, 4)],
    40: [(-856.4, -728.6, -844, -708.7, 10), (-844, -708.7, -834.7, -691.8, 9), (-834.7, -691.8, -825.4, -669.5, 10)],
    42: [(678.3, -595, 685.5, -590.9, 4)],
    44: [(-347.5, -219, -338.3, -199, 10), (-336.8, -190, -336.1, -187.6, 2), (-356.6, -228.6, -355.1, -226.2, 2)],
    45: [(-662.7, -924.6, -643.1, -927.2, 9), (-670.9, -920.3, -666.7, -920.9, 2)],
    46: [(124.2, -237.1, 146.2, -283.6, 10, 1)],
    47: [(857.2, -64.8, 867.2, -40.7, 11, 0, -19)],
    48: [(573.2, -505.7, 586.9, -483.6, 11)],
    49: [(773.2, -168.6, 793.1, -156.3, 10)],
    50: [(3.3, -938.8, 11.6, -925.8, 7)],
    52: [(-3.6, -893.2, 2.8, -897.6, 4), (6.5, -902.6, 11.8, -910.7, 5)],
    0: [(-831.3, -754.4, -818.9, -741.8, 4, 1), (-670.9, -662.2, -653.7, -663.3, 4, 1), (-653.7, -663.3, -646.4, -665.1, 2, 1),
        (742.4, -316.6, 747.1, -314.4, 2, 1), (7.4, -391.6, 31.6, -393, 5, 1), (821.4, -244.9, 832.8, -235.3, 4, 1)],
}


def rangees():
    return [[lot] + [round(v * 10) for v in q[:4]] + [q[4], q[5] if len(q) > 5 else 0, q[6] if len(q) > 6 else 0] for lot, L in RANGEES.items() for q in L]


def places(R):
    """centre et cap de chaque place"""
    for lot, x0, z0, x1, z1, n, f, b in R:
        a = math.atan2(z1 - z0, x1 - x0) + (0 if f else math.pi / 2) + math.radians(b)
        for i in range(n): yield lot, (x0 + (x1 - x0) * i / (n - 1)) / 10, (z0 + (z1 - z0) * i / (n - 1)) / 10, a


def photo(x0, z0, x1, z1, Z=19):
    """photo aérienne de l'IGN dans un rectangle du jeu, en tuiles Web Mercator"""
    from PIL import Image
    M = json.load(open(os.path.join(ASSETS, 'plagne.json')))['meta']; KX, KZ = 111320 * math.cos(math.radians(M['lat0'])), 110574
    def px(x, z):
        lon, lat = M['lon0'] + x / KX, math.radians(M['lat0'] - z / KZ); n = 256 * 2 ** Z
        return (lon + 180) / 360 * n, (1 - math.log(math.tan(lat) + 1 / math.cos(lat)) / math.pi) / 2 * n
    (a, b), (c, d) = px(x0, z0), px(x1, z1); im = Image.new('RGB', (int(c - a), int(d - b)))
    for i in range(int(a // 256), int(c // 256) + 1):
        for j in range(int(b // 256), int(d // 256) + 1):
            u = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=%d&TILECOL=%d&TILEROW=%d' % (Z, i, j)
            for k in range(4):
                try: t = Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'val-des-sapins-data/1.0'}), timeout=30).read())); break
                except Exception:
                    if k == 3: raise
            im.paste(t, (int(i * 256 - a), int(j * 256 - b)))
    return im


def plan(out, cars=None):
    """planche : chaque secteur, le relevé en vert (files de rue en rose), les voitures du jeu en jaune"""
    from PIL import Image, ImageDraw
    S = [(-885, -885, -625, -655), (625, -355, 760, -260), (540, -310, 770, -200), (-25, -430, 50, -370), (-340, -245, -180, -165), (395, -310, 515, -250), (215, -635, 290, -575), (430, -370, 495, -330), (560, -535, 720, -478), (80, -335, 170, -230), (800, -280, 985, -30)]
    P = list(places(rangees())); ims = []
    for x0, z0, x1, z1 in S:
        im = photo(x0, z0, x1, z1); d = ImageDraw.Draw(im); kx, kz = im.width / (x1 - x0), im.height / (z1 - z0)
        def boite(x, z, a, L, W, col, w=1):
            c, s = math.cos(a), math.sin(a); d.line([((x + c * u * L / 2 - s * v * W / 2 - x0) * kx, (z + s * u * L / 2 + c * v * W / 2 - z0) * kz) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], fill=col, width=w)
        for lot, x, z, a in P: boite(x, z, a, 4.4, 1.8, (0, 255, 130) if lot else (255, 120, 255))
        for x, z, cap, L, W in cars or []: boite(x, z, math.pi / 2 - cap, L, W, (255, 225, 0), 2)
        ims.append(im)
    W, x, y, h, pos = 1900, 0, 0, 0, []
    for im in ims:
        if x and x + im.width > W: x, y, h = 0, y + h + 6, 0
        pos.append((x, y)); x += im.width + 6; h = max(h, im.height)
    T = Image.new('RGB', (W, y + h))
    for im, p in zip(ims, pos): T.paste(im, p)
    T.save(out, quality=86)


def main():
    R = rangees()
    for q in R:
        pas = math.hypot(q[3] - q[1], q[4] - q[2]) / 10 / (q[5] - 1)
        if not (4.9 <= pas <= 7.6 if q[6] else 2.35 <= pas <= 4.4): print('pas inhabituel', q, round(pas, 2))
    out = json.dumps({'source': 'leve sur photo aerienne IGN (Etalab 2.0), ete', 'rangees': R}, separators=(',', ':'))
    for f in (os.path.join(ASSETS, 'voitures.json'), os.path.join(ROOT, 'web', 'public', 'assets', 'voitures.json')): open(f, 'w').write(out)
    print('%d rangees, %d places, %d octets' % (len(R), sum(q[5] for q in R), len(out)))
    if '--plan' in sys.argv:
        i = sys.argv.index('--plan'); plan(sys.argv[i + 1], json.load(open(sys.argv[i + 2])) if len(sys.argv) > i + 2 else None)


if __name__ == '__main__': main()
