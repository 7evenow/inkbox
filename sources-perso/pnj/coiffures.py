"""Les coiffures des PNJ. Comme celle du premier perso : une masse, et de grosses mèches qui en sortent et finissent en pointe."""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator

import construire_corps as corps
import pieces
from outils import bezier, bvh, courbe, degre, disque, fusion, meche, miroir, poser, trait, tube
from pieces import CH, RAYON, polaire

R = math.radians


def ecart(az):
    return abs((az + 180) % 360 - 180)


def calotte(bas, gonfle=1.0, n=40, m=11, creux=13):
    """Ce qui couvre le crâne, jusqu'à la hauteur que donne `bas(angle)`. 0 devant, 180 derrière."""
    rangs = []
    for k in range(m + 1):
        r = []
        for j in range(n):
            d = 360 * j / n
            fin = bas(ecart(d))
            y = 55.6 + (fin - 55.6) * (k / m) ** 1.35
            r.append(polaire(R(d), float(RAYON(min(y, 250))) * gonfle, y))
        rangs.append(np.array(r))
    rangs.append(np.array([polaire(R(360 * j / n), max(20, float(RAYON(min(250, bas(ecart(360 * j / n))))) * gonfle - creux), bas(ecart(360 * j / n)) + 2) for j in range(n)]))
    rangs.append(np.array([polaire(R(360 * j / n), max(20, float(RAYON(min(250, bas(ecart(360 * j / n))))) * gonfle - 34), bas(ecart(360 * j / n)) - 14) for j in range(n)]))
    return tube(rangs, (True, False))


def lisiere(*points):
    f = PchipInterpolator(*zip(*points))
    return lambda d: float(f(d))


DEGAGEE = lisiere((0, 126), (32, 130), (52, 150), (66, 178), (80, 184), (94, 170), (112, 200), (140, 226), (180, 232))
COUVRANTE = lisiere((0, 150), (32, 152), (48, 184), (62, 208), (80, 214), (100, 214), (130, 236), (180, 246))
RASE = lisiere((0, 118), (30, 120), (48, 140), (60, 176), (74, 190), (88, 176), (110, 196), (140, 222), (180, 230))


def pan(pts, larg, ep=.45, haut=None, seg=7, pointe=.02, n=4, ventre=.35):
    """Une grosse mèche qui passe par ces points et finit en pointe."""
    c = courbe(pts, n)
    s = np.linspace(0, 1, len(c))
    p = np.interp(s, [0, ventre, .7, .9, 1], [.7, 1, .82, .42, pointe])
    if haut is None:
        haut = c - np.array([*CH, 0])
        haut[:, 2] = 0
        haut[:, 1] += .01
    return meche(c, larg * p, larg * ep * p, haut, seg)


def couronne(graine, rangs, garder=lambda d, y: True):
    """Des rangs de mèches tout autour de la tête : hauteur, rayon, nombre, largeur, longueur, secteur avant laissé libre, relevé."""
    rng = np.random.default_rng(graine)
    m = []
    for y, r, n, larg, long, libre, rel in rangs:
        dec = rng.uniform(0, 360 / n)
        for k in range(n):
            az = (dec + 360 * k / n + rng.uniform(-7, 7)) % 360
            if ecart(az) < libre or not garder(ecart(az), y):
                continue
            m.append(pieces.boucle(az, y + rng.uniform(-5, 5), r * rng.uniform(.96, 1.05), larg * rng.uniform(.92, 1.12), long, (1 if az < 180 else -1) * rng.uniform(6, 20), rel * rng.uniform(.8, 1.2), n=7))
    return m


def bas_de_tete(az, bas, r, larg, depart=70, evase=0, ep=.42):
    """Une mèche qui descend le long de la tête jusqu'à cette hauteur."""
    a = R(az)
    pts = [polaire(a, float(RAYON(depart)) * .9, depart), polaire(a, 107, 118), polaire(a, 111, 168)]
    if bas > 215:
        pts.append(polaire(a, (111 + r) / 2, (168 + bas) / 2))
    return pan([*pts, polaire(a, r + evase, bas)], larg, ep)


# Les franges. Chacune part du haut du front et tombe devant lui.
def frange_droite():
    return [pan([(310 + x * .7, 832, 92), (310 + x, 858 - abs(x) * .22, 122), (310 + x * 1.06, 862 - abs(x) * .3, 148), (310 + x * 1.05 + 3, 855 - abs(x) * .32, 172 + abs(x) * .06)], 15, .4, (0, 1, -.25)) for x in (-66, -44, -22, 0, 22, 44, 66)]


def frange_de_cote():
    f = [pan([(352, 822, 86), (330, 856, 112), (300, 865, 142), (268, 850, 170), (250, 828, 190)], 24, .4, (0, 1, -.25)), pan([(356, 820, 88), (346, 854, 116), (324, 864, 146), (298, 858, 168)], 20, .4, (0, 1, -.25)),
         pan([(360, 816, 88), (370, 840, 118), (384, 822, 152), (390, 802, 184)], 18, .4, (.4, 1, -.2)), pan([(330, 826, 84), (290, 846, 108), (254, 826, 142), (234, 802, 180)], 20, .4, (-.4, 1, -.2))]
    return f


def frange_cachee():
    """Elle tombe sur un œil."""
    return frange_de_cote()[1:] + [pan([(350, 826, 84), (318, 862, 116), (286, 868, 156), (276, 860, 194), (284, 848, 226)], 27, .4, (0, 1, -.25))]


def frange_courte():
    return [pan([(310 + x * .8, 826, 92), (310 + x, 852 - abs(x) * .2, 112), (310 + x * 1.1 + 6, 860 - abs(x) * .3, 128), (310 + x * 1.15 + 16, 852 - abs(x) * .3, 146)], 15, .45, (0, 1, -.25)) for x in (-62, -38, -14, 12, 36, 58)]


def frange_ouverte():
    """Deux rideaux, de part et d'autre du front."""
    d = [pan([(316, 826, 82), (336, 858, 108), (362, 848, 142), (380, 822, 184), (384, 806, 214)], 20, .4, (.2, 1, -.2)), pan([(314, 826, 82), (326, 860, 110), (346, 858, 140), (364, 840, 168)], 15, .4, (0, 1, -.25))]
    return d + [miroir(m) for m in d]


def traits(b, faces=(), dos=(), profils=()):
    l = [poser(trait(p, 2.6), "face", b, 1.6, 5) for p in faces] + [poser(trait(p, 2.6), "dos", b, 1.6, 5) for p in dos]
    for p in profils:
        q = poser(trait(p, 2.6), "profil", b, 1.6, 5)
        l += [q, miroir(q)]
    return fusion(*l)


BOUCLES = dict(faces=[[(272, 122), (270, 104), (284, 92), (298, 100)], [(318, 96), (334, 110), (356, 108)]], dos=[[(1250, 94), (1270, 112), (1298, 117)], [(1210, 117), (1195, 145), (1169, 163)], [(1258, 134), (1240, 157), (1197, 171)]],
               profils=[[(755, 83), (736, 101), (709, 103)], [(795, 111), (770, 128), (740, 125)], [(684, 126), (677, 145), (664, 150)]])
RAIES = dict(dos=[[(1180, 90), (1168, 140), (1166, 200)], [(1229, 84), (1232, 140), (1228, 210)], [(1278, 90), (1290, 140), (1292, 200)]], profils=[[(748, 78), (726, 120), (716, 180)], [(784, 84), (776, 124), (772, 160)]])


def boule(centre, r, seg=10, etages=6):
    x, d, y = centre
    rx, rd, ry = np.broadcast_to(r, 3)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    return tube([np.stack([x + rx * math.sin(k) * np.cos(a), d + rd * math.sin(k) * np.sin(a), np.full(seg, y - ry * math.cos(k))], -1) for k in np.linspace(.15, math.pi - .15, etages)], (True, True))


def queue(depart, chemin, larg, brins=5, graine=3):
    """Une queue de cheval : des mèches qui partent du même élastique."""
    rng = np.random.default_rng(graine)
    c = np.array([depart, *chemin], float)
    m = []
    for k in range(brins):
        t = np.linspace(0, 1, len(c))[:, None]
        dev = rng.uniform(-1, 1, 3) * (20, 12, 16) * t + (0, 0, rng.uniform(-14, 22)) * t ** 2
        m.append(pan(c + dev, larg * rng.uniform(.75, 1), .75, (.3, -1, -.3), 8, n=5, ventre=.45))
    return fusion(*m)


def tout(piece):
    def coiffure(nom, masse, frange=(), dessin=None, poids="cheveux", alleger=0):
        entier = fusion(*masse, *frange)
        piece(f"Cheveux_{nom}", entier, "Cheveux", poids, nom, angle=75, alleger=alleger or 3000)
        if dessin:
            piece(f"Dessin_{nom}", traits(bvh(entier), **dessin), "TraitCheveux", poids, nom, dessin=True, support=[f"Cheveux_{nom}"])

    oreille = lambda d, y: not (60 < d < 106 and 158 < y < 220)
    # Court et ébouriffé.
    coiffure("ebouriffe", [calotte(DEGAGEE), *couronne(5, ((78, 110, 7, 22, 34, 0, 6), (108, 120, 8, 23, 42, 20, 9), (142, 120, 9, 22, 44, 44, 11), (180, 116, 9, 20, 40, 100, 11), (212, 98, 8, 17, 34, 106, 9)), oreille)], frange_courte(), BOUCLES)
    # Des pics vers le haut.
    rng = np.random.default_rng(8)
    pics = []
    for y, n, long, larg in ((66, 5, 62, 20), (84, 9, 62, 21), (112, 11, 54, 21), (146, 11, 44, 19), (186, 10, 32, 17)):
        for k in range(n):
            az = 360 * (k + .5 * (y % 4 < 2)) / n + rng.uniform(-8, 8)
            if ecart(az) < (0 if y < 130 else 58) or not oreille(ecart(az), y) or (y > 180 and ecart(az) < 110):
                continue
            r = float(RAYON(y))
            p0, p1 = polaire(R(az), r * .72, y + 6), polaire(R(az), r + 10, y - 8)
            leve = long * (.95 if y < 100 else .6)
            pics.append(pan([p0, p1, polaire(R(az + rng.uniform(-9, 9)), r + 14 + long * (.35 if y < 100 else .75), y - leve)], larg, .7, None, 7, ventre=.25))
    coiffure("pics", [calotte(DEGAGEE), *pics], (), None)
    # Un carré, une frange droite.
    coiffure("carre", [calotte(COUVRANTE), *[bas_de_tete(az, 246 + 6 * math.sin(az), 101, 25) for az in np.linspace(52, 308, 15)]], frange_droite(), RAIES)
    # De longs cheveux dans le dos.
    longs = [bas_de_tete(az, 372 + 22 * math.sin(az * 1.7), 112, 27, evase=6) for az in np.linspace(118, 242, 8)] + [bas_de_tete(az, 318 + 14 * math.sin(az), 97, 20) for az in (62, 84, 104, 256, 276, 298)]
    coiffure("longs", [calotte(COUVRANTE), *longs], frange_ouverte(), RAIES)
    # Mi-longs, une mèche sur l'œil.
    coiffure("meche", [calotte(COUVRANTE), *couronne(14, ((80, 110, 7, 23, 38, 0, 6), (118, 118, 8, 24, 46, 40, 9))), *[bas_de_tete(az, 238 + 16 * math.sin(az * 2.3), 98, 21, evase=22) for az in np.linspace(66, 294, 13)]], frange_cachee(), BOUCLES)
    # Tirés en arrière, une queue de cheval.
    lisses = [calotte(DEGAGEE, .97), *[pan([polaire(R(az), 88, 112), polaire(R(az * 1.02), 105, 128), polaire(R((az + 180) / 2), 104, 130), polaire(R(168), 99, 118)], 17, .3) for az in (38, 62, 84)]]
    lisses += [miroir(m) for m in lisses[1:]]
    coiffure("queue", [*lisses, queue((310, 664, 112), [(310, 628, 92), (312, 596, 128), (308, 596, 200), (316, 612, 286)], 27)], frange_de_cote(), None, "queue")
    piece("Elastique", boule((310, 654, 108), (20, 11, 20), 12), "Accent", "tete", "queue", angle=80)
    # Un chignon haut.
    a = np.linspace(0, 4.4 * math.pi, 40)
    macaron = lambda x, d, y, g: meche(np.stack([x + g * (34 - a * 1.7) * np.cos(a), np.full(40, d) + a * .9, y + g * (34 - a * 1.7) * np.sin(a)], -1), 13 * g, 13 * g, (0, 1, 0), 7)
    haut = lambda x, d, y, g: meche(np.stack([x + g * (33 - a * 1.7) * np.cos(a), d + g * (33 - a * 1.7) * np.sin(a), y - a * 2.6 * g], -1), 13 * g, 13 * g, (0, 0, -1), 7)
    coiffure("chignon", [*lisses, boule((310, 722, 50), (36, 36, 26)), haut(310, 722, 52, 1)], frange_ouverte())
    coiffure("macarons", [calotte(COUVRANTE), *[bas_de_tete(az, 236, 98, 20) for az in (112, 140, 168, 192, 220, 248)], boule((394, 724, 78), (30, 30, 24)), boule((226, 724, 78), (30, 30, 24)), haut(394, 724, 76, .85), haut(226, 724, 76, .85)], frange_droite(), None)
    # Deux couettes.
    g = queue((398, 730, 128), [(432, 712, 112), (458, 698, 158), (456, 704, 226), (438, 716, 296)], 22, 4, 5)
    coiffure("couettes", [calotte(COUVRANTE), g, miroir(g)], frange_droite(), RAIES, "couettes")
    piece("Elastiques", fusion(boule((410, 726, 122), (10, 17, 17)), boule((210, 726, 122), (10, 17, 17))), "Accent", "tete", "couettes", angle=80)
    # Des boucles serrées, en nuage.
    or_ = math.pi * (3 - math.sqrt(5))
    nuage = []
    for k in range(64):
        h = 1 - 2 * (k + .5) / 64
        az, plat = k * or_, math.sqrt(1 - h * h)
        d = ecart(math.degrees(az))
        y = 138 - h * 100
        if y > 216 or (d < 58 and y > 112) or (58 <= d < 100 and y > 172):
            continue
        nuage.append(boule((310 + 104 * plat * math.sin(az), 752 + 104 * plat * math.cos(az), y), 33 + 5 * math.sin(k * 2.1), 9, 6))
    coiffure("nuage", [calotte(DEGAGEE), *nuage], (), None)
    # Très courts, à ras.
    piece("Cheveux_ras", calotte(RASE, .735, creux=6), "Cheveux", "tete", "ras", angle=75)
    # De fines tresses qui tombent.
    tresses = []
    for k, az in enumerate(np.linspace(58, 302, 17)):
        bas = 300 + 26 * math.sin(k * 1.9)
        c = courbe([polaire(R(az), 78, 84), polaire(R(az), 108, 128), polaire(R(az), 111, 190), polaire(R(az), 104, 250), polaire(R(az), 104, bas)], 7)
        s = np.linspace(0, 1, len(c))
        e = 11.5 * (1 - .16 * np.cos(s * 58)) * np.interp(s, [0, .1, .92, 1], [.7, 1, .9, .45])
        tresses.append(meche(c, e, e, (0, 0, -1) if ecart(az) < 0 else c - np.array([*CH, 0]), 6))
    coiffure("tresses", [calotte(DEGAGEE, 1.0), *tresses], [pan([(300, 822, 84), (270, 850, 112), (246, 838, 150), (238, 820, 196)], 13, .7), pan([(322, 822, 84), (352, 850, 112), (376, 838, 150), (384, 820, 196)], 13, .7)], dict(dos=RAIES["dos"]))
    # Sous une capuche, la frange est plaquée contre le front.
    v, q = fusion(*frange_courte(), *frange_de_cote()[:2])
    v = v.copy()
    haut = degre(v[:, 2], 175, 105)
    v[:, 0] = 310 + (v[:, 0] - 310) * (.82 + .1 * haut)
    v[:, 1] -= 14 - 12 * haut
    front = [corps.sym(66, 152, 841, 150, 700, 156), corps.sym(68, 128, 837, 126, 694, 126), corps.sym(54, 97, 822, 97, 710, 97), corps.sym(30, 80, 800, 80, 740, 80)]
    piece("Cheveux_sous_capuche", fusion((v, q), tube([corps.anneau(k, corps.tour(22), 2.2) for k in front], (False, True))), "Cheveux", "tete", "sous_capuche", angle=75, alleger=900)
    couvre_chefs(piece, coiffure)


def couvre_chefs(piece, coiffure):
    """Un bonnet, une casquette, un bob. Dessous, des cheveux courts ou longs qui dépassent."""
    bord = lisiere((0, 146), (45, 150), (90, 158), (180, 176))
    depasse = [pan([(310 + x, 846 - abs(x) * .2, 132), (310 + x * 1.05, 858 - abs(x) * .25, 150), (310 + x * 1.06 + 8, 848 - abs(x) * .3, 178)], 14, .4, (0, 1, -.25)) for x in (-56, -30, -4, 24, 50)]
    courts = [pan([polaire(R(az), 92, 150), polaire(R(az), 105, 176), polaire(R(az + 5), 104, 214 + 10 * math.sin(az))], 18, .5) for az in np.linspace(112, 248, 8)] + [pan([polaire(R(az), 92, 150), polaire(R(az), 99, 178), polaire(R(az), 86, 212)], 13, .5) for az in (58, 302)]
    longs = [pan([polaire(R(az), 92, 150), polaire(R(az), 108, 190), polaire(R(az), 108, 250), polaire(R(az), 106, 322 + 18 * math.sin(az * 2))], 32, .4) for az in np.linspace(106, 254, 9)] + [pan([polaire(R(az), 90, 150), polaire(R(az), 99, 190), polaire(R(az), 92, 240), polaire(R(az), 90, 296)], 26, .4) for az in (62, 86, 274, 298)]
    coiffure("dessous_courts", courts, depasse)
    coiffure("dessous_longs", longs, depasse)

    def dome(gonfle, sommet, fin, n=32, m=9):
        rangs = []
        for k in range(m + 1):
            r = []
            for j in range(n):
                d = 360 * j / n
                bas = bord(ecart(d)) + fin
                y = sommet + (bas - sommet) * (k / m) ** 1.4
                r.append(polaire(R(d), max(3, float(RAYON(np.clip(y + (55.5 - sommet) * (1 - k / m), 55.2, 250))) * gonfle), y))
            rangs.append(np.array(r))
        return rangs
    rangs = dome(1.13, 34, 0)
    piece("Bonnet", tube(rangs, (True, False)), "Accent", "tete", "bonnet", angle=75)
    revers = [np.array([p + (p - np.array([*CH, p[2]])) * e + (0, 0, h) for p in rangs[-1]]) for e, h in ((-.1, 4), (.02, 7), (.085, 0), (.095, -16), (.07, -30), (0, -34), (-.04, -28))]
    revers = tube(revers)
    piece("Revers", revers, "Accent", "tete", "bonnet", angle=60)
    b = bvh(revers)
    cotes = [poser(trait([(x, 112), (x, 160)], 2, (True, True), False), v, b, 1.2, 6) for v, xs in (("face", range(226, 400, 22)), ("dos", range(1145, 1320, 22)), ("profil", range(690, 850, 22)), ("autre_profil", range(690, 850, 22))) for x in xs]
    piece("Dessin_bonnet", fusion(*cotes), "Trait", "tete", "bonnet", dessin=True)

    rangs = dome(1.08, 44, -8)
    piece("Casquette", tube(rangs, (True, False)), "Accent", "tete", "casquette", angle=75)
    dessus = []
    for d, w, y in ((826, 80, 134), (858, 78, 132), (884, 68, 134), (902, 48, 138), (909, 22, 141)):
        x = np.linspace(-1, 1, 13)
        dessus.append(np.stack([310 + x * w, d - 10 * x ** 2 * (d > 830), y + 15 * x ** 2 + 0 * x], -1))
    v = np.concatenate([np.vstack([r, r[::-1] + (0, 0, 6)]) for r in dessus])
    n = 26
    f = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(4) for j in range(n)] + [tuple(4 * n + j for j in (i, i + 1, n - 2 - i, n - 1 - i)) for i in range(12)]
    piece("Visiere", (v, f), "Accent", "tete", "casquette", angle=50)
    bc = bvh(tube(rangs, (True, False)))
    piece("Bouton_casquette", boule((310, 757, 45), (9, 9, 6), 8, 5), "Accent", "tete", "casquette", angle=80)
    piece("Dessin_casquette", fusion(poser(trait([(310, 56), (310, 128)], 2.4, (True, True)), "face", bc, 1.4, 6), poser(trait([(1229, 58), (1229, 150)], 2.4), "dos", bc, 1.4, 6), *[q for p in [poser(trait([(752, 52), (757, 90), (760, 142)], 2.4), "profil", bc, 1.4, 6)] for q in (p, miroir(p))]), "Trait", "tete", "casquette", dessin=True)

    rangs = dome(1.1, 46, -14)
    for e, h in ((.2, 14), (.4, 38), (.38, 41), (.05, 14)):
        rangs.append(np.array([p + (p - np.array([*CH, p[2]])) * e + (0, 0, h) for p in rangs[9]]))
    piece("Bob", tube(rangs, (True, False)), "Accent", "tete", "bob", angle=50)
    b = bvh(tube(rangs, (True, False)))
    piece("Dessin_bob", fusion(*[poser(trait([(x, 128), (x + (x - c) * .1, 128.1), (x + (x - c) * .4, 166)], 2, (True, True), False), v, b, 1.2, 6) for v, c, xs in (("face", 310, (240, 380)), ("dos", 1229, (1159, 1299))) for x in xs]), "Trait", "tete", "bob", dessin=True)

    # Un casque audio, par-dessus les cheveux.
    arc = np.array([(310 + 121 * math.sin(t), 757, 156 - 122 * math.cos(t)) for t in np.linspace(-1.72, 1.72, 26)])
    piece("Casque_audio", meche(arc, 11, 5, arc - np.array([310, 757, 156]), 8), "Monture", "tete", "casque", angle=60)
    piece("Oreillettes", fusion(*[boule((310 + s * 116, 757, 186), (17, 29, 31), 14, 8) for s in (-1, 1)]), "Accent", "tete", "casque", angle=80)


__all__ = ["bezier", "degre", "disque", "tout"]
