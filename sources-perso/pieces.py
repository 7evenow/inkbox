"""Toutes les pièces du perso, au-dessus des volumes de construire_corps.py."""
import json
import math
from pathlib import Path

import numpy as np
from mathutils import Vector
from scipy.interpolate import CubicSpline, PchipInterpolator
from shapely.geometry import Polygon

import construire_corps as corps
import territoire
from construire_corps import anneau, sym, tour
from outils import (bezier, bvh, courbe, degre, disque, double, fusion, meche, miroir, poser, remplir, trait, tube, adoucir)

PIECES = []        # (nom, pièce, matière, groupe de poids, formes, réglages)
AILLEURS = "ailleurs"  # partout sauf dans son territoire, où cette pièce en a une autre à sa place


def piece(nom, p, matiere, poids, formes="", dessin=False, **reglages):
    PIECES.append(dict(nom=nom, piece=p, matiere=matiere, poids=poids, formes=formes, dessin=dessin, **reglages))


# ------------------------------------------------------------------ tenue
def tenue():
    torse, manches, pantalon = corps.torse(), corps.manche(), corps.pantalon()
    jambes, bras = double(pantalon), double(manches)
    bt, bj = bvh(torse, corps.bord_cote()), bvh(jambes)
    bm = bvh(manches)
    piece("Torse", torse, "Hoodie", "torse", angle=60)
    piece("Bord_cote", corps.bord_cote(), "Hoodie", "torse", AILLEURS, angle=60)
    piece("Manches", bras, "Hoodie", "bras", angle=50)
    piece("Poignets", double(corps.poignet()), "Hoodie", "bras", AILLEURS)
    piece("Pantalon", jambes, "Pantalon", "jambes", souder=True)

    # hoodie : poche et plis dessinés
    encre, ombre = [], []
    poche = [(310, 407), (364, 406), (378, 436), (394, 459), (381, 487)]
    encre += [double(poser(trait(poche, 3.6, (False, False), False), "face", bt)),
              poser(trait([(262, 474), (300, 463), (352, 450)], 3.4, (True, True)), "face", bt),
              poser(trait([(1153, 448), (1185, 416), (1243, 389)], 3), "dos", bt),
              double(poser(trait([(406, 348), (428, 357), (450, 365)], 3.6, (True, False)), "face", bm)),
              double(poser(trait([(704, 327), (722, 304), (742, 292), (757, 308), (771, 335)], 2.6), "profil", bm)),
              double(poser(trait([(460, 516), (468, 496), (480, 481), (499, 473)], 2.6, (False, True)), "face", bm)),
              double(poser(trait([(681, 498), (694, 470), (714, 454)], 2.6), "profil", bm))]
    ombre += [poser([(262, 476), (300, 464), (350, 450), (367, 461), (322, 472), (285, 478)], "face", bt, 1),
              poser([(1180, 478), (1225, 455), (1248, 456), (1236, 466), (1205, 474)], "dos", bt, 1),
              double(poser([(460, 517), (468, 497), (481, 481), (499, 473), (485, 489), (470, 506)], "face", bm, 1)),
              double(poser([(681, 498), (694, 470), (714, 454), (700, 477)], "profil", bm, 1))]
    piece("Dessin_hoodie_encre", fusion(*encre), "Trait", "tronc_bras", dessin=True)
    piece("Dessin_hoodie_ombre", fusion(*ombre), "HoodieOmbre", "tronc_bras", dessin=True)

    # côtes des poignets
    bp = bvh(corps.poignet())
    cotes = [poser(trait(l, 2, (False, False), False), v, bp) for v, l in (
        ("face", [(485, 507), (497, 527)]), ("face", [(500, 498), (512, 518)]), ("profil", [(690, 509), (691, 530)]),
        ("profil", [(709, 505), (709, 530)]), ("profil", [(728, 508), (727, 530)]))]
    piece("Dessin_poignets", double(fusion(*cotes)), "Trait", "bras", AILLEURS, dessin=True)

    # pantalon : os, plis, coutures, poches
    motif = json.loads(Path(__file__).with_name("os_pantalon.json").read_text())
    os_ = {k: Polygon(v[0], v[1:]).buffer(0) for k, v in motif.items()}
    piece("Dessin_os", fusion(poser(os_["bassin"], "face", bj, 2.4, 4), double(poser(os_["femur"], "face", bj, 2.4, 4)),
                              double(poser(os_["tibia"], "face", bj, 2.4, 4))), "Os", "jambes", dessin=True)
    plis = [("face", [(421, 702), (433, 711), (438, 711), (442, 698), (440, 727)]),
            ("face", [(424, 811), (448, 815), (475, 799), (461, 850), (441, 831)]),
            ("face", [(312, 838), (324, 847), (346, 838), (378, 821), (389, 823), (399, 830), (380, 829), (355, 848), (331, 868)]),
            ("face", [(321, 917), (352, 905), (386, 884), (409, 878), (380, 897), (356, 915), (342, 931)]),
            ("face", [(422, 888), (445, 903), (465, 909), (458, 926), (440, 909)]),
            ("profil", [(714, 636), (706, 662), (695, 683), (692, 664), (697, 661)]),
            ("profil", [(716, 741), (690, 755), (669, 773), (666, 803), (690, 776)]),
            ("profil", [(681, 849), (716, 858), (752, 846), (792, 829), (792, 839), (752, 856), (715, 866)]),
            ("profil", [(802, 828), (820, 825), (836, 827), (829, 840), (823, 852), (803, 848)]),
            ("profil", [(646, 885), (672, 908), (643, 918), (652, 901)]),
            ("dos", [(1243, 843), (1290, 812), (1317, 812), (1321, 836), (1300, 842), (1262, 839)]),
            ("dos", [(1336, 806), (1368, 808), (1393, 791), (1387, 830), (1376, 846)]),
            ("dos", [(1252, 919), (1290, 902), (1348, 903), (1300, 911)])]
    lignes = [("profil", [(771, 548), (757, 620), (745, 680), (740, 718), (715, 745), (668, 805)], 2.6),
              ("profil", [(803, 548), (797, 575), (784, 596), (760, 611)], 3)]
    poche = [(1249, 560), (1254, 634), (1296, 649), (1327, 628), (1319, 557), (1249, 560)]
    lignes_dos = [(poche, 3), ([(1250, 571), (1320, 568)], 1.8)]
    encre = [double(poser(trait(l, w, (False, True), v != "dos"), v, bj)) for v, l, w in lignes]
    encre += [double(poser(trait(l, w, (False, False), False), "dos", bj)) for l, w in lignes_dos]
    encre += [poser(trait([(1229, 550), (1229, 656)], 3, (False, False), False), "dos", bj)]
    piece("Dessin_pantalon_encre", fusion(*encre), "Trait", "jambes", dessin=True)
    piece("Dessin_pantalon_plis", double(fusion(*[poser(p, v, bj, 2.2, 3.4) for v, p in plis])), "PantalonOmbre", "jambes", dessin=True)

    ceinture(bj)
    baskets()
    noeud(bt)


def ceinture(bj):
    bande = corps.ceinture()
    bb = bvh(bande)
    piece("Ceinture", bande, "Ceinture", "bassin")
    clous = []
    a = np.linspace(0, 2 * math.pi, 720, endpoint=False)
    for f in (.27, .73):
        haut, bas = sym(94, 510, 847, 499, 699, 504), sym(96, 547, 847, 541, 697, 543)
        c = anneau(np.array(haut) * (1 - f) + np.array(bas) * f, a, 2.5)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        for k in np.linspace(0, s[-1], 37)[:-1]:
            i = int(np.searchsorted(s, k)) % 720
            p = c[i]
            if p[1] > 800 and abs(p[0] - 309) < 32:
                continue                               # place de la boucle
            n = np.cross(c[(i + 1) % 720] - c[i - 1], (0, 0, 1))
            n /= np.linalg.norm(n)
            n *= np.sign(n @ (p - (310, 772, p[2])))
            u = np.cross(n, (0, 0, 1))
            t = tour(8)
            rangs = [p - n + r * (np.outer(np.cos(t), u) + np.outer(np.sin(t), (0, 0, 1))) + n * h
                     for r, h in ((5.6, 0), (5.2, 2.6), (3, 4.6))]
            clous.append(tube(rangs, (False, True)))
    piece("Clous", fusion(*clous), "Metal", "bassin", angle=70)

    # pan de ceinture qui pend, avec ses œillets
    pan = Polygon([(318, 506), (344, 506), (424, 571), (426, 580), (410, 598), (402, 597), (336, 541), (318, 535)]).buffer(2).buffer(-1)
    dessous = bvh(bande, double(corps.pantalon()))

    def fond(x, y):                      # il pend droit devant la hanche au lieu de l'épouser
        lieu = dessous.ray_cast(Vector((x, 2000, y)), Vector((0, -1, 0)))[0]
        return x, max(847 - .0035 * (x - 310) ** 2, lieu[1] + 1 if lieu else 0), y
    bpan = poser(pan, "face", None, 0, 6, bombe=6, rayon=4, fond=fond)
    piece("Pan_ceinture", bpan, "Ceinture", "pan")
    b2 = bvh(bpan)
    trous = [(351, 534), (370, 547), (387, 562), (405, 576)]
    piece("Dessin_oeillets", fusion(*[poser(disque(x, y, 6.6), "face", b2, 1.2, 3) for x, y in trous]), "Metal", "pan", dessin=True)
    piece("Dessin_oeillets_trous", fusion(*[poser(disque(x, y, 2.8, n=12), "face", b2, 2, 3) for x, y in trous]), "Trait", "pan", dessin=True)

    # boucle tête de mort
    crane = Polygon(np.vstack([courbe([(287, 522), (290, 509), (300, 502), (309, 501), (318, 502), (328, 509), (331, 522), (326, 533)], 4),
                               [(323, 535), (323, 548), (316, 548), (315.4, 542), (313, 542), (312.4, 548), (305.6, 548), (305, 542),
                                (302.6, 542), (302, 548), (295, 548), (295, 535)], [(292, 533)]])).buffer(0)
    bo = poser(crane, "face", bvh(bande), 2, 3.2, bombe=9, rayon=14)
    piece("Boucle", bo, "Metal", "bassin", angle=70)
    bc = bvh(bo)
    creux = [disque(300, 522, 6.4, 8.6), disque(318, 522, 6.4, 8.6), Polygon([(309, 529), (312, 534), (306, 534)])]
    piece("Dessin_boucle", fusion(*[poser(c, "face", bc, 1.2, 3) for c in creux]), "Trait", "bassin", dessin=True)


def baskets():
    tige, semelle = corps.basket(), corps.semelle()
    b = bvh(tige)
    piece("Baskets", double(tige), "Basket", "pieds", angle=60)
    piece("Semelles", double(semelle), "Semelle", "pieds")
    lacets = []
    for d, r in ((811, 6), (825, 6), (841, 6)):
        c = []
        for x in np.linspace(-29, 29, 13):
            y = b.ray_cast(Vector((402 + x, d, 0)), Vector((0, 0, 1)))[0]
            c.append((402 + x, d + 1.5 * abs(x / 29) ** 3, y[2] - r * .55))
        s = np.linspace(-1, 1, 13)
        e = r * np.sqrt(np.clip(1 - np.abs(s) ** 7, .12, 1))
        lacets.append(meche(np.array(c), e, e * .8, (0, 0, -1), 8))
    piece("Lacets", double(fusion(*lacets)), "Basket", "pieds", angle=70)
    l = [("face", [(350, 975), (356, 962), (368, 952), (402, 948), (436, 952), (448, 962), (453, 975)], 2.6)]
    for v in ("profil", "interieur"):
        l += [(v, [(778, 978), (794, 960), (811, 949), (838, 952), (858, 949)], 2.6), (v, [(708, 948), (700, 960), (695, 972)], 2.6),
              (v, [(784, 902), (786, 918), (798, 936), (812, 942)], 2.6)]
    piece("Dessin_baskets", double(fusion(*[poser(trait(p, w, (False, False)), v, b, 1, 4) for v, p, w in l])), "Trait", "pieds", dessin=True)


def noeud(bt):
    boucle = Polygon(np.vstack([[(312, 280), (326, 272)], courbe([(340, 288), (354, 308), (363, 328), (358, 338), (343, 345), (324, 351)], 4), [(318, 345), (314, 318)]]))
    droite = poser(boucle, "face", bt, 3, 3.2, bombe=11, rayon=11)
    piece("Noeud", double(droite), "Hoodie", "cordons", AILLEURS, angle=60)
    bn = bvh(droite)
    piece("Dessin_noeud", double(poser([(326, 294), (345, 322), (333, 330)], "face", bn, 1.2, 4)), "HoodieOmbre", "cordons", AILLEURS, dessin=True)
    piece("Dessin_noeud_bord", double(poser(trait([(326, 294), (345, 322), (333, 330), (326, 294)], 2.6, (False, False), False), "face", bn, 1.6, 4)), "Trait", "cordons", AILLEURS, dessin=True)
    piece("Embouts", double(poser([(321, 346), (342, 343), (348, 367), (325, 372)], "face", bt, 2, 5, bombe=8, rayon=6)), "Hoodie", "cordons", AILLEURS, angle=60)
    piece("Bouts", double(poser([(329, 368), (339, 367), (341, 387), (331, 389)], "face", bt, 1, 4, bombe=6, rayon=4)), "HoodieOmbre", "cordons", AILLEURS, angle=60)
    for nom, y, d, r, forme in (("Bille_basse", 287, 827, 13, "sans_capuche+ailleurs"), ("Bille_haute", 266, 823, 18, "capuche+ailleurs")):
        t = np.linspace(.02, math.pi - .02, 9)
        piece(nom, tube([np.stack([310 + r * math.sin(k) * np.cos(tour(16)), d + r * math.sin(k) * np.sin(tour(16)),
                                   np.full(16, y - r * math.cos(k))], -1) for k in t], (True, True)), "Hoodie", "torse", forme, angle=80)


# ------------------------------------------------------------------ têtes
def tete_humaine():
    cles = [sym(7, 258, 822, 257, 806, 255), sym(24, 249, 830, 249, 782, 242), sym(44, 235, 835, 235, 758, 224),
            sym(56, 216, 838, 216, 728, 206), sym(62, 194, 838, 194, 704, 184), sym(65, 162, 839, 162, 694, 156),
            sym(63, 126, 836, 126, 696, 126), sym(50, 99, 822, 99, 714, 99), sym(28, 83, 798, 83, 742, 83), sym(8, 77, 776, 77, 762, 77)]
    v, f = tube([anneau(k, tour(48), 2.25) for k in adoucir(adoucir(cles, .25), .25)], (True, True))
    devant = degre(v[:, 1], 790, 825)
    nez = np.exp(-((v[:, 0] - 310) / 8) ** 2) * np.where(v[:, 2] < 209, np.exp(-((v[:, 2] - 209) / 13) ** 2), np.exp(-((v[:, 2] - 209) / 6) ** 2))
    v[:, 1] += 13 * nez * devant
    return v, f


def cote(poly):
    """Miroir d'un motif de face par rapport à l'axe du perso."""
    return [(620 - x, y) for x, y in poly]


def visage():
    t = tete_humaine()
    b = bvh(t)
    piece("Tete", t, "Peau", "tete", "humain", angle=80)
    piece("Cou", corps.cou(), "Peau", "cou", "humain", angle=80)
    oreille = poser(disque(748, 196, 16, 25, 24), "profil", b, 1, 4, bombe=9, rayon=9)
    piece("Oreilles", double(oreille), "Peau", "tete", "humain+sans_capuche", angle=80)
    bo = bvh(oreille)
    piece("Dessin_oreilles", double(fusion(poser(trait([(740, 190), (746, 183), (754, 188)], 2), "profil", bo, 1, 3),
                                           poser(trait([(753, 190), (747, 198), (757, 209)], 2), "profil", bo, 1, 3))), "TraitCheveux", "tete", "humain+sans_capuche", dessin=True)

    def yeux(nom, matiere, h, *formes):
        piece("Dessin_oeil_" + nom, double(fusion(*[poser(f, "face", b, h, 3) for f in formes])), matiere, "tete", "humain", dessin=True)
    blanc = Polygon([(323, 188), (359, 188), (357, 196), (351, 203), (339, 206), (329, 203), (324, 196)])
    yeux("blanc", "Blanc", 1.0, blanc)
    yeux("tour", "Trait", 1.5, disque(338, 190, 13, 12.5).intersection(blanc))
    yeux("iris", "Iris", 2.0, disque(338, 190, 11, 10.5).intersection(blanc))
    yeux("fonce", "IrisFonce", 2.4, disque(338, 190, 6.5).intersection(blanc))
    yeux("reflet", "Blanc", 2.8, disque(338, 191, 3.6, n=14))
    yeux("cil", "Trait", 3.2, Polygon([(321, 183), (340, 181.5), (360, 182), (369, 185), (363, 195), (357, 204), (355, 208), (350, 205),
                                       (353, 199), (357, 191), (357, 188.6), (321, 188.6)]),
         trait([(329, 203.5), (339, 207), (350, 204.5)], 2.2))
    yeux("paupiere", "PeauOmbre", 1.0, trait([(322, 180), (338, 177), (352, 179)], 1.8))
    piece("Dessin_bouche", poser(trait([(302, 235), (310, 233.4), (318, 235)], 2), "face", b, 1.2, 3), "TraitCheveux", "tete", "humain", dessin=True)


CH = np.array([310.0, 757.0])                      # axe vertical de la chevelure
RAYON = PchipInterpolator([55, 58, 66, 78, 100, 140, 180, 210, 235, 252], [0, 34, 64, 84, 100, 106, 103, 91, 66, 46])


def polaire(az, r, y):
    """az = 0 devant, 90° à gauche du perso (droite du dessin), 180° derrière."""
    return np.array([CH[0] + r * math.sin(az), CH[1] + r * math.cos(az), y])


def bas_cheveux(deg):
    d = abs((deg + 180) % 360 - 180)
    return float(PchipInterpolator([0, 32, 48, 60, 72, 92, 112, 135, 180], [158, 158, 186, 204, 198, 178, 218, 240, 250])(d))


def calotte():
    n, m = 64, 18
    rangs = []
    for k in range(m + 1):
        r = []
        for j in range(n):
            az = 2 * math.pi * j / n
            bas = bas_cheveux(math.degrees(az))
            y = 55.6 + (bas - 55.6) * (k / m) ** 1.35
            r.append(polaire(az, float(RAYON(y)), y))
        rangs.append(np.array(r))
    for rent, mont in ((13, 3), (34, -14)):       # le bord revient vers la tête
        r = []
        for j in range(n):
            az = 2 * math.pi * j / n
            y = bas_cheveux(math.degrees(az))
            r.append(polaire(az, max(20, float(RAYON(y)) - rent), y + mont))
        rangs.append(np.array(r))
    return tube(rangs, (True, False))


def boucle(az, y, r, larg, long, tourne=0.0, releve=14, n=9, ep=.72):
    """Une mèche : elle sort du volume, descend, puis relève sa pointe."""
    az, tourne = math.radians(az), math.radians(tourne)
    yr = max(57, y - long)
    p0 = polaire(az - tourne, float(RAYON(yr)) - 12, yr)
    p1 = polaire(az - tourne * .35, float(RAYON(min(250, y + releve * .3))) - 1, y + releve)
    c = bezier(p0, p1, polaire(az, r, y), n)
    s = np.linspace(0, 1, n)
    prof = np.interp(s, [0, .3, .6, .82, 1], [.85, 1, .72, .38, .02])
    prof[-1] = .02
    hors = c - np.array([*CH, 0])
    hors[:, 2] = -20
    return meche(c, larg * prof, larg * ep * prof, hors, 6)


def cheveux():
    rng = np.random.default_rng(11)
    m = []
    # rang : hauteur des pointes, rayon des pointes, nombre, largeur, longueur, secteur avant laissé libre, relevé
    for y, r, n, larg, long, libre, rel in ((77, 113, 7, 23, 34, 0, 7), (104, 126, 8, 25, 46, 0, 9), (140, 130, 9, 26, 52, 34, 12), (177, 127, 9, 25, 52, 62, 13),
                                            (202, 122, 9, 23, 46, 104, 14), (228, 104, 9, 20, 40, 108, 12), (249, 77, 7, 16, 32, 112, 9)):
        dec = rng.uniform(0, 360 / n)
        for k in range(n):
            az = (dec + 360 * k / n + rng.uniform(-8, 8)) % 360
            d = abs((az + 180) % 360 - 180)
            if d < libre or (62 < d < 104 and 165 < y < 215):   # visage et oreilles dégagés
                continue
            sens = 1 if az < 180 else -1
            m.append(boucle(az, y + rng.uniform(-6, 6), r * rng.uniform(.96, 1.05), larg * rng.uniform(.9, 1.12), long,
                            sens * rng.uniform(6, 20), rel * rng.uniform(.8, 1.2)))
    # épi du sommet
    c = courbe([(306, 762, 66), (303, 764, 48), (314, 775, 36), (338, 797, 28), (364, 822, 8)], 5)
    s = np.linspace(0, 1, len(c))
    piece("Epi", meche(c, 11 * np.interp(s, [0, .25, .6, 1], [.75, 1, .8, .02]), 6 * np.interp(s, [0, .3, .7, 1], [.8, 1, .8, .02]), (.5, -.6, -.6), 8), "Cheveux", "epi", "humain+sans_capuche", angle=75)
    # mèche devant l'oreille
    c = courbe([(408, 752, 135), (411, 754, 172), (400, 772, 204), (382, 799, 217)], 5)
    s = np.linspace(0, 1, len(c))
    e = 17 * np.interp(s, [0, .4, .7, 1], [.8, 1, .75, .02])
    devant = meche(c, e, e * .45, (1, 0, 0), 8)
    masse = fusion(calotte(), *m, devant, miroir(devant))
    piece("Cheveux", masse, "Cheveux", "cheveux", "humain+sans_capuche", angle=75)

    b = bvh(masse)
    face = [[(272, 133), (269, 116), (277, 99), (289, 93), (299, 100), (297, 115), (286, 127), (273, 130)], [(263, 143), (257, 122), (263, 104), (275, 90), (289, 83)],
            [(311, 97), (322, 112), (343, 122), (359, 119), (370, 109)], [(331, 97), (342, 110), (357, 115), (370, 109)], [(211, 122), (235, 121), (249, 105)]]
    dos = [[(1250, 94), (1270, 112), (1298, 117)], [(1257, 126), (1278, 128), (1298, 117)], [(1210, 117), (1195, 145), (1169, 163)],
           [(1169, 163), (1190, 169), (1217, 155)], [(1258, 134), (1240, 157), (1197, 171)]]
    prof = [[(755, 83), (736, 101), (709, 103)], [(709, 103), (722, 115), (742, 117)], [(795, 111), (770, 128), (740, 125)], [(684, 126), (677, 145), (664, 150)], [(664, 150), (690, 154), (708, 138)]]
    l = [poser(trait(p, 2.6), "face", b, 1.6, 4) for p in face] + [poser(trait(p, 2.6), "dos", b, 1.6, 4) for p in dos]
    l += [double(poser(trait(p, 2.6), "profil", b, 1.6, 4)) for p in prof]
    piece("Dessin_cheveux", fusion(*l), "TraitCheveux", "cheveux", "humain+sans_capuche", dessin=True)

    # frange, visible aussi sous la capuche
    def tombe(pts, larg, ep=.4, haut=(0, 1, -.25)):
        c = courbe(pts, 5)
        s = np.linspace(0, 1, len(c))
        p = np.interp(s, [0, .3, .65, 1], [.6, 1, .8, .02])
        return meche(c, larg * p, larg * ep * p, haut, 8)
    f = [tombe([(318, 838, 100), (322, 858, 130), (318, 864, 162), (311, 860, 185), (297, 845, 208)], 15),
         tombe([(288, 838, 100), (280, 856, 126), (272, 858, 150), (258, 850, 166), (247, 838, 176)], 17),
         tombe([(334, 838, 100), (342, 856, 126), (350, 857, 150), (362, 848, 164), (374, 836, 176)], 17),
         tombe([(300, 838, 98), (299, 860, 124), (299, 864, 148), (292, 860, 166), (283, 850, 176)], 15),
         tombe([(328, 838, 98), (330, 859, 124), (333, 862, 146), (339, 856, 162), (347, 847, 172)], 14)]
    for m_ in (False, True):
        cot = [tombe([(384, 795, 104), (394, 812, 140), (390, 815, 172), (380, 815, 197), (362, 812, 217)], 16, .45, (.8, .6, 0)),
               tombe([(390, 775, 120), (398, 790, 150), (396, 796, 178), (388, 796, 196), (376, 800, 204)], 14, .45, (1, .2, 0))]
        f += [miroir(c) for c in cot] if m_ else cot
    frange = fusion(*f)
    piece("Frange", frange, "Cheveux", "frange", "humain+sans_capuche", angle=75)
    # sous la capuche, la même frange est plaquée contre le front
    v, q = frange
    v = v.copy()
    haut = degre(v[:, 2], 175, 105)
    v[:, 0] = 310 + (v[:, 0] - 310) * (.86 + .1 * haut)
    v[:, 1] -= 14 - 14 * haut
    front = [sym(66, 152, 841, 150, 700, 156), sym(68, 128, 837, 126, 694, 126), sym(54, 97, 822, 97, 710, 97), sym(30, 80, 800, 80, 740, 80)]
    piece("Frange_capuche", fusion((v, q), tube([anneau(k, tour(36), 2.2) for k in adoucir(front, .25)], (False, True))), "Cheveux", "tete", "humain+capuche", angle=75)
    for nom, x in (("Sourcil_G", 337), ("Sourcil_D", 283)):
        forme = disque(x, 161, 13.5, n=22)
        for suffixe, d, formes in (("", 861, "humain+sans_capuche"), ("_capuche", 846, "humain+capuche")):
            piece(nom + suffixe, poser(forme, "face", None, 0, 4, bombe=9, fond=lambda a, y: (a, d - .0045 * (a - 310) ** 2, y)), "Cheveux", "tete", formes, angle=80)


def ombre():
    t = tube([anneau(k, tour(40), 2.15) for k in adoucir(adoucir([
        sym(10, 258, 830, 257, 800, 250), sym(32, 246, 843, 246, 768, 234), sym(53, 226, 851, 226, 730, 212), sym(68, 196, 853, 196, 694, 188), sym(75, 160, 852, 160, 675, 160),
        sym(72, 124, 845, 124, 679, 130), sym(57, 95, 827, 95, 700, 102), sym(32, 77, 798, 77, 735, 82), sym(9, 71, 776, 71, 760, 72)], .25), .25)], (True, True))
    b = bvh(t)
    piece("Tete_ombre", t, "Noir", "tete", "ombre+sans_capuche", angle=80)
    piece("Cou_ombre", corps.cou(), "Noir", "cou", "ombre", angle=80)
    # visage plus large et plus plat : il remplit l'ouverture de la capuche
    masque = [sym(12, 262, 826, 260, 790, 256), sym(34, 247, 839, 247, 768, 236), sym(54, 226, 846, 226, 733, 214), sym(69, 196, 849, 196, 710, 186),
              sym(74, 160, 848, 160, 705, 156), sym(70, 126, 842, 126, 708, 126), sym(56, 99, 826, 99, 722, 99), sym(28, 86, 800, 86, 742, 86)]
    masque = tube([anneau(k, tour(36), 2.7) for k in adoucir(adoucir(masque, .25), .25)], (True, True))
    bv = bvh(masque)
    piece("Visage_capuche", masque, "Noir", "tete", "ombre+capuche", angle=80)

    # yeux en pointe, avec ou sans capuche : la découpe du tout premier modèle, à l'échelle de cette tête
    pointe = Polygon([(331.8, 211.5), (316.0, 204.1), (349.2, 174.3), (357.6, 163.6), (366.3, 150.2), (365.3, 164.9), (362.6, 176.0), (355.9, 193.7), (350.5, 204.1), (345.5, 209.5), (339.5, 212.2)]).buffer(0)
    piece("Yeux_pointe", double(poser(pointe, "face", b, 1.8, 5)), "Blanc", "tete", "ombre+sans_capuche", dessin=True)
    piece("Yeux_pointe_capuche", double(poser(pointe, "face", bv, 1.8, 5)), "Blanc", "tete", "ombre+capuche", dessin=True)
    piece("Sourire", poser(trait([(297, 236), (307, 240), (324, 236)], 2.4), "face", b, 1.5, 3), "Blanc", "tete", "ombre+sans_capuche", dessin=True)

    # mèche d'encre cassée, éclats
    c = np.array([(310, 745, 160), (311, 660, 192), (316, 614, 152), (326, 618, 96), (340, 632, 42), (344, 570, 22), (338, 508, 17), (328, 474, 68), (314, 420, 112)], float)
    c = adoucir(c, .18)
    s = np.linspace(0, 1, len(c))
    e = np.interp(s, [0, .12, .25, .4, .5, .62, .75, .88, 1], [44, 32, 22, 14, 12, 8, 6, 4, .3])
    m = meche(c, e * .8, e, (0, .3, -1), 7)
    corne = meche(courbe([(310, 800, 92), (310, 789, 74), (310, 768, 63), (310, 748, 60)], 3), np.linspace(9, .3, 10), np.linspace(7, .3, 10), (1, 0, 0), 6)
    piece("Meche_encre", m, "Noir", "meche", "ombre+sans_capuche", angle=30)
    piece("Corne_encre", corne, "Noir", "tete", "ombre+sans_capuche", angle=30)
    ecl = []
    for x, d, y, r in ((310, 694, 62, 13), (332, 590, 74, 8), (290, 560, 52, 6), (318, 540, 92, 5)):
        ecl.append((np.array([(x, d, y - 1.5 * r), (x + .6 * r, d, y), (x, d + r, y + .2 * r), (x - .6 * r, d, y), (x, d - .7 * r, y), (x, d + .2 * r, y + 1.4 * r)]),
                    [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 1, 4)]))
    piece("Eclats", fusion(*ecl), "Noir", "meche", "ombre+sans_capuche", angle=10)


# ------------------------------------------------------------------ capuches
def fil(chemin, r=1.7):
    """Couture : un fil d'encre qui court sur le tissu."""
    c = np.asarray(chemin, float)
    return meche(c, r, r, (.2, .3, 1), 5)


def capuche_baissee():
    """Col croisé qui monte autour du cou, et le sac de la capuche qui pend dans le dos, ouvert vers le haut."""
    # section (rayon, hauteur) tout autour du cou : cou, haut du col, creux, ourlet, dehors, dessous
    cles = {0: [(20, 298), (25, 282), (31, 278), (36, 279), (43, 278), (51, 284), (54, 294), (52, 304), (44, 309), (32, 303)],
            45: [(22, 294), (28, 272), (35, 268), (42, 272), (52, 268), (64, 275), (69, 288), (66, 303), (55, 310), (38, 302)],
            90: [(24, 288), (32, 258), (40, 256), (50, 268), (64, 258), (79, 265), (87, 283), (83, 304), (68, 315), (46, 302)],
            125: [(24, 288), (33, 256), (42, 258), (60, 284), (82, 262), (100, 268), (113, 292), (110, 330), (88, 346), (56, 310)],
            150: [(24, 288), (33, 258), (43, 264), (68, 302), (98, 272), (118, 279), (134, 311), (131, 362), (102, 382), (62, 320)],
            180: [(24, 288), (33, 260), (43, 268), (72, 310), (104, 279), (125, 286), (143, 322), (140, 380), (104, 408), (64, 326)]}
    ang = sorted(cles)
    axe, val = [], []
    for s in (-1, 1):
        for k in ang:
            axe.append(s * k)
            val.append(cles[k])
    axe, i = np.unique(axe, return_index=True)
    f = PchipInterpolator(axe, np.array(val, float)[i], axis=0)
    N = 64
    rangs = []
    for t in np.linspace(-180, 180, N, endpoint=False):
        c = np.vstack([f(t), f(t)[:1]])
        sec = np.stack([PchipInterpolator(np.arange(len(c)), c[:, j])(np.arange(0, 10, 1 / 3)) for j in (0, 1)], -1)
        r = math.radians(t)
        ondule = 1 + .018 * math.sin(7 * r + .6) * degre(abs(t), 60, 130)          # le tissu n'est pas tiré à la règle
        rangs.append(np.stack([310 + sec[:, 0] * ondule * math.sin(r), 765 + sec[:, 0] * ondule * math.cos(r), sec[:, 1]], -1))
    n = len(rangs[0])
    v = np.concatenate(rangs)
    dehors, dedans = [], []
    for k in range(N):
        t = abs(-180 + 360 * (k + .5) / N)
        for j in range(n):
            q = (k * n + j, k * n + (j + 1) % n, (k + 1) % N * n + (j + 1) % n, (k + 1) % N * n + j)
            (dedans if 6 <= j < 11 and t > 62 else dehors).append(q)
    p = (v, dehors)
    piece("Capuche_baissee", p, "Hoodie", "col", "sans_capuche", angle=60)
    piece("Capuche_baissee_interieur", (v, dedans), "HoodieOmbre", "col", "sans_capuche", angle=60)
    b = bvh(p)
    ourlet = np.array([r[15] for k, r in enumerate(rangs) if abs(-180 + 360 * k / N) > 58])      # couture parallèle à l'ourlet
    k0 = next(k for k in range(N) if abs(-180 + 360 * k / N) <= 58)
    ourlet = np.roll(ourlet, -k0, 0)
    piece("Couture_capuche_baissee", fil(ourlet + (0, 0, -.6), 1.5), "Trait", "col", "sans_capuche")
    piece("Dessin_capuche_baissee", fusion(poser(trait([(1229, 292), (1229, 398)], 2.6, (False, True)), "dos", b, 1.2, 4),
                                           *[poser(trait(l, 3), "dos", b, 1.2, 4) for l in ([(1140, 330), (1160, 352), (1190, 366)], [(1318, 330), (1298, 352), (1268, 366)], [(1196, 330), (1210, 352), (1222, 362)])]),
          "Trait", "col", "sans_capuche", dessin=True)


def capuche_mise():
    """Capuche ronde et profonde : ourlet épais autour du visage, tissu qui tombe sur les épaules, pointe molle derrière."""
    # du visage vers l'arrière : haut (profondeur, hauteur), bas (profondeur, hauteur), demi-largeur
    st = [(846, 104, 800, 258, 67), (862, 91, 812, 262, 72), (871, 77, 820, 267, 81), (866, 63, 818, 272, 90), (851, 55, 810, 275, 95), (839, 53, 803, 276, 95),
          (812, 41, 792, 280, 101), (770, 31, 770, 287, 107), (724, 33, 742, 295, 109), (686, 47, 716, 301, 106), (656, 71, 696, 304, 98), (634, 100, 680, 302, 86),
          (616, 131, 665, 295, 69), (603, 163, 648, 283, 50), (594, 193, 626, 269, 30), (591, 217, 607, 254, 11)]
    st = np.array(st, float)
    u = np.arange(len(st))
    st = PchipInterpolator(u, st, axis=0)(np.linspace(0, len(st) - 1, 46))
    n = 44
    ph = np.linspace(0, 2 * math.pi, n, endpoint=False)              # 0 en haut, pi en bas
    rangs = []
    for i, (dt, yt, db, yb, w) in enumerate(st):
        t = i / (len(st) - 1)
        h = (1 - np.cos(ph)) / 2                                     # 0 en haut, 1 en bas
        cou = 1 - .3 * degre(h, .4, 1.0) * degre(t, .9, .5)       # se resserre vers le cou
        x = w * np.sign(np.sin(ph)) * np.abs(np.sin(ph)) ** .94 * cou * (1 - .1 * degre(h, .35, 0))
        d = dt + (db - dt) * h - 16 * np.sin(ph) ** 2 * degre(t, .3, 0)     # l'ouverture recule sur les joues
        y = yt + (yb - yt) * h
        pli = degre(t, .22, .45) * degre(t, 1.0, .8)                 # grands plis souples sur les côtés et derrière
        x = x * (1 + .028 * pli * np.sin(5 * h * math.pi + 9 * t))
        d = d - 4 * pli * np.sin(4 * h * math.pi + 1.2) * np.abs(np.sin(ph))
        rangs.append(np.stack([310 + x, d, y], -1))
    dehors = tube(rangs, (False, True))
    piece("Capuche", dehors, "Hoodie", "capuche", "capuche", angle=70)
    centre = np.array([310, 752, 178.0])
    ded = [rangs[0], rangs[0] + (centre - rangs[0]) * (.02, .4, .02), rangs[0] + (centre - rangs[0]) * (.05, .95, .05)]
    piece("Capuche_interieur", tube(ded, (False, True)), "HoodieOmbre", "capuche", "capuche", angle=26)
    # la capuche se prolonge en col sur les épaules, plus bas devant et derrière
    col = [sym(60, 240, 800, 252, 700, 236), sym(70, 254, 812, 266, 688, 256), sym(80, 268, 822, 280, 672, 276), sym(88, 283, 827, 293, 660, 298),
           sym(87, 295, 824, 303, 660, 314), sym(76, 301, 812, 307, 676, 320), sym(56, 296, 794, 300, 704, 306)]
    piece("Capuche_col", tube([anneau(k, tour(48), 2.2) for k in adoucir(adoucir(col, .22), .22)]), "Hoodie", "col", "capuche", angle=60)

    b = bvh(dehors)
    r = rangs[15]
    couture = np.vstack([r[24:], r[:21]])                            # couture de l'ourlet, interrompue sous le menton
    piece("Couture_capuche", fil(couture, 1.6), "Trait", "capuche", "capuche")
    enc = [("dos", [(1229, 40), (1229, 110), (1229, 176)], 2.8), ("dos", [(1140, 214), (1168, 234), (1200, 244)], 3.6), ("dos", [(1318, 214), (1290, 234), (1258, 244)], 3.6),
           ("dos", [(1150, 120), (1162, 150), (1182, 172)], 3), ("dos", [(1308, 120), (1296, 150), (1276, 172)], 3)]
    pro = [([(742, 236), (730, 200), (738, 160)], 3.8), ([(700, 250), (684, 214), (688, 184)], 3.4), ([(790, 236), (776, 214), (772, 190)], 3)]
    piece("Dessin_capuche_encre", fusion(*[poser(trait(l, w), v, b, 1.4, 4) for v, l, w in enc], *[double_tir(trait(l, w), b, 1.4) for l, w in pro]), "Trait", "capuche", "capuche", dessin=True)
    pro = [[(742, 238), (728, 200), (738, 158), (742, 200)], [(700, 252), (682, 214), (688, 182), (694, 216)]]
    omb = [("dos", [(1138, 212), (1168, 230), (1202, 243), (1168, 240)]), ("dos", [(1320, 212), (1290, 230), (1256, 243), (1290, 240)])]
    piece("Dessin_capuche_ombre", fusion(*[poser(p, v, b, 1.1, 5) for v, p in omb], *[double_tir(p, b, 1.1) for p in pro]), "HoodieOmbre", "capuche", "capuche", dessin=True)


def double_tir(forme, b, h):
    """Motif de profil tiré de chaque côté : la capuche n'est pas symétrique."""
    return fusion(poser(forme, "profil", b, h, 4), poser(forme, "autre_profil", b, h, 4))


# ------------------------------------------------------------------ ailes
def ailes():
    plan = Polygon([(0, -48), (0, 44), (14, 72), (62, 112), (240, 322), (196, 218), (112, 96), (156, 112), (78, 27), (100, 22)])

    p, t, dist = remplir(plan, 11)
    ep = 7 * np.sqrt(np.clip(1 - (1 - np.clip(dist / 26, 0, 1)) ** 2, 0, 1))
    n = np.array([.42, .93, 0]) / math.hypot(.42, .93)
    base = np.array([(340 + u * .93, 692 - u * .42, 345 - v) for u, v in p])
    v = np.vstack([base + n * ep[:, None], base - n * ep[:, None]])
    k = len(p)
    aile = (v, [tuple(q) for q in t] + [tuple(q[::-1] + k) for q in t])
    piece("Ailes", double(aile), "Noir", "ailes", "ailes", angle=40, souder=True)


def tout():
    PIECES.clear()
    tenue()
    main_ = corps.main()
    piece("Mains", main_, "Peau", "mains", "humain", angle=70, alleger=900, miroir=True)
    piece("Mains_ombre", main_, "Noir", "mains", "ombre", angle=70, alleger=900, miroir=True)
    visage()
    cheveux()
    ombre()
    capuche_baissee()
    capuche_mise()
    ailes()
    territoire.tout(piece)
    return PIECES
