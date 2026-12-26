"""Ses cheveux : une masse souple, une frange en longues mèches, et deux macarons en spirale d'où partent des flammes.

Les bords des mèches sont relevés sur son dessin. Rien n'est tout à fait pareil à gauche et à droite.
"""
import math

import numpy as np
from outils import fusion, meche, poser, trait
from scipy.interpolate import PchipInterpolator

from formes import bvh, corne, degre, etirer, lame, tube
from mesures import DOS, E, dos, face, haut, tete as profondeur

# hauteur, demi-largeur, devant, derrière : la surface de ses cheveux
MASSE = np.array([(54, 6, 797, 770), (55.5, 22, 806, 744), (59, 35, 816, 726), (64, 45, 827, 712), (71, 54, 838, 701), (80, 61, 849, 693), (92, 66, 860, 687), (107, 69, 868, 683), (128, 72, 874, 681),
                  (150, 76, 875, 683), (165, 78, 873, 686), (176, 78, 869, 690), (186, 77, 863, 694), (194, 75, 857, 696), (201, 73, 851, 697), (210, 70, 846, 697), (220, 68, 842, 694),
                  (232, 68, 838, 688), (246, 71, 834, 682), (262, 76, 830, 676), (290, 82, 826, 668)], float)
_masse = PchipInterpolator(MASSE[:, 0], MASSE[:, 1:], axis=0)
ROND = 2.15


def mesure(y):
    return _masse(np.clip(y, 54, 290)).T


def profondeur_de(x, y, sens):
    """Vue de face (sens = 1) ou de dos (-1) : à quelle profondeur est la surface de ses cheveux."""
    large, avant, arriere = mesure(y)
    u = np.clip(np.abs(np.asarray(x, float) - 310) / large, 0, .965)
    return (avant + arriere) / 2 + sens * (avant - arriere) / 2 * (1 - u ** ROND) ** (1 / ROND)


def nappe(creux, sens):
    """Une surface donnée par sa profondeur, avec ses normales."""
    def place(p):
        x, y = p.T
        d = creux(x, y)
        dx, dy = (creux(x + 1, y) - creux(x - 1, y)) / 2, (creux(x, y + 1) - creux(x, y - 1)) / 2
        n = np.stack([-dx, np.ones(len(p)), -dy], -1) * sens
        return np.stack([x, d, y], -1), n / np.linalg.norm(n, axis=1)[:, None]
    return place


def bas(deg):
    """Où s'arrête la masse, tout autour de sa tête : 0 devant, 180 derrière. Elle laisse voir ses oreilles."""
    d = abs((deg + 180) % 360 - 180)
    return float(PchipInterpolator([0, 30, 46, 60, 74, 90, 104, 116, 125, 135, 150, 180], [150, 150, 156, 165, 168, 167, 167, 171, 214, 240, 243, 222])(d))


def calotte():
    n, m = 72, 22
    angles = np.linspace(0, 2 * math.pi, n, endpoint=False)
    fin = np.array([bas(math.degrees(a)) for a in angles])

    def rang(y, rentre=0.0):
        large, avant, arriere = mesure(y)
        c, s = np.cos(angles), np.sin(angles)
        k = (np.abs(c) ** ROND + np.abs(s) ** ROND) ** (-1 / ROND)
        x, d = (large - rentre) * k * s, (avant + arriere) / 2 + ((avant - arriere) / 2 - rentre) * k * c
        return np.stack([310 + x, d, y], -1)
    rangs = [rang(54 + (fin - 54) * (i / m) ** 1.25) for i in range(m + 1)]
    rangs += [rang(fin + 4, 6), rang(fin - 2, 14), rang(fin - 26, 20)]        # le bord revient vers la tête
    return tube(rangs, (True, False))


# ------------------------------------------------------------------ la frange et la nuque
def frange():
    """Vue de face, de droite à gauche. Chacune : ses deux bords, de la racine à la pointe, et de combien elle passe devant les autres."""
    meches = [
        ([(236, 150), (241, 166), (243, 178), (241, 188), (235, 194), (227.5, 198)], [(268, 146), (271, 160), (269, 171), (264, 179), (256, 186), (246, 193), (236, 197.5), (227.5, 198)], 0),
        ([(260, 146), (267, 160), (267.5, 172), (265, 181), (262, 188), (260, 195)], [(286, 144), (285.4, 160), (281, 172), (276, 181), (268, 190), (260, 195)], 4),
        ([(283, 142), (285, 158), (286.6, 174), (286, 190), (283.4, 203), (277.5, 214.5)], [(306, 142), (305, 162), (302, 181), (296, 198), (288, 209), (277.5, 214.5)], 6),
        ([(290, 140), (290, 160), (290.6, 180), (290.6, 196), (288.6, 208), (284, 216.8)], [(320, 140), (319.6, 160), (317, 176), (313, 189), (307, 200), (300, 208.5), (292, 214.5), (284, 216.8)], 9),
        ([(318.6, 142), (320, 155), (322.4, 165), (327, 176), (333, 186), (341, 194), (349, 198.8), (356, 200.4)], [(350, 142), (356, 158), (358.4, 171), (359.4, 183), (358.6, 193), (356, 200.4)], 4),
    ]
    r = []
    for a, b, avance in meches:
        r.append(lame(face(a), face(b), nappe(lambda x, y, a=avance: profondeur_de(x, y, 1) + a * .6 - np.interp(y, [140, 156, 176, 200, 216], [5, 10, 15, 17, 10]), 1), 8, 9, 20, 14, (9, .3), 0))
    return fusion(*r)


def cote_de(s):
    """Un côté de sa tête : `s` vaut 1 à gauche, -1 à droite. Écart au milieu, profondeur, hauteur."""
    return lambda x, d, y: (310 + s * x, d, y)


def tempes():
    """Devant ses oreilles : une mèche couchée vers l'arrière, et deux qui tombent sur ses joues."""
    r = []
    for s in (-1, 1):
        p = cote_de(s)
        r.append(corne([p(52, 802, 118), p(65, 803, 150), p(68, 799, 174), p(65, 796, 192), p(56, 799, 207), p(41, 807, 219)], 13, 9, (s, .3, 0), 20, 10, .42, 1.7))
        r.append(corne([p(56, 780, 120), p(72.6, 777, 154), p(76, 773, 178), p(74, 770, 196), p(68, 772, 208), p(57, 779, 219)], 13, 9, (s, .1, 0), 20, 10, .42, 1.7))
        r.append(corne([p(42, 844, 130), p(64, 828, 147), p(74, 806, 161), p(79, 787, 173), p(80.5, 764, 185)], 15, 8, (s, .2, 0), 18, 10, .3, 1.4))
    return fusion(*r)


def nuque():
    """Derrière, vues de dos : une rangée qui descend dans le col, puis les mèches qui la recouvrent."""
    dessous = [([(1126, 196), (1128, 214), (1127, 232), (1123, 246), (1115, 257)], [(1148, 196), (1149, 214), (1146, 232), (1137, 248), (1115, 257)], 0),
               ([(1140, 198), (1143, 218), (1143, 238), (1137, 264)], [(1164, 198), (1163, 218), (1158, 238), (1150, 252), (1137, 264)], 3),
               ([(1160, 198), (1166, 218), (1167, 238), (1161, 264)], [(1192, 198), (1191, 218), (1187, 236), (1178, 252), (1161, 264)], 6),
               ([(1189, 198), (1191.6, 218), (1196, 236), (1205, 252), (1222, 264)], [(1218, 198), (1217, 218), (1219, 238), (1221, 252), (1222, 264)], 3),
               ([(1246, 198), (1249, 216), (1254, 232), (1263, 245), (1280.5, 251.5)], [(1268, 198), (1266, 214), (1267, 230), (1272, 243), (1280.5, 251.5)], 2),
               ([(1206, 196), (1210, 212), (1217, 228), (1227, 240), (1243, 248)], [(1236, 196), (1233, 212), (1233, 226), (1236, 238), (1243, 248)], 9),
               ([(1226, 186), (1228, 202), (1233, 216), (1241, 228), (1254, 236)], [(1254, 186), (1251, 202), (1249, 214), (1250, 226), (1254, 236)], 14),
               ([(1126, 184), (1130, 200), (1133, 214), (1131, 226), (1122, 235)], [(1158, 184), (1157, 200), (1153, 214), (1144, 227), (1134, 233), (1122, 235)], 9)]
    dessus = [([(1134, 158), (1139, 170), (1141, 181), (1138, 189), (1129, 195)], [(1176, 156), (1171, 170), (1162, 181), (1152, 189.6), (1141, 194), (1129, 195)], 15),
              ([(1166, 158), (1167, 174), (1170, 190), (1177, 204), (1184, 216), (1188, 232)], [(1208, 156), (1205, 176), (1200, 194), (1196.6, 208), (1193.6, 220), (1188, 232)], 18),
              ([(1210, 160), (1216, 174), (1222, 186), (1228, 196), (1233, 207)], [(1246, 160), (1245, 174), (1242, 186), (1238.6, 197), (1233, 207)], 19)]
    r = []
    for a, b, avance in dessous + dessus:
        r.append(lame(dos(a), dos(b), nappe(lambda x, y, a=avance: derriere(x, y) - a + 4, -1), 9, 9, 18, 12, (avance + 15, .42), 5))
    return fusion(*r)


def derriere(x, y):
    """La surface de sa nuque : sur les côtés, elle reste derrière ses oreilles au lieu de les couvrir."""
    d, bord = profondeur_de(x, y, -1), 713 - 6 * degre(y, 200, 250)
    return bord - 6 * np.logaddexp(0, (bord - d) / 6)


def cotes():
    """Derrière ses oreilles : des pointes qui rebiquent vers l'extérieur."""
    r = []
    for s, y1, y2, y3 in ((1, 221, 240, 267), (-1, 215, 238, 271)):
        p = cote_de(s)
        r += [corne([p(60, 716, 160), p(68, 712, 180), p(72, 708, y1 - 21), p(79, 703, y1 - 8), p(97, 695, y1)], 14, 9, (s, -.4, 0), ventre=.3, pointe=1.25),
              corne([p(56, 718, 190), p(64, 712, 208), p(67, 706, y2 - 18), p(74, 697, y2 - 6), p(90, 683, y2)], 13, 8, (s, -.5, 0), ventre=.3, pointe=1.25),
              # derrière son oreille, sans la couvrir, la pointe tournée vers sa joue
              corne([p(44, 708, 200), p(49, 712, 218), p(51, 721, 233), p(50, 738, 242), p(46, 764, 246)], 11, 7, (s, 0, 0), ventre=.36, pointe=1.3),
              # contre son cou, pour qu'on ne voie pas le jour entre les autres
              corne([p(32, 716, 196), p(31, 725, 216), p(27, 731, 236), p(20, 734, 254), p(11, 735, 272)], 15, 7, (s, -.3, 0), ventre=.4, pointe=1.6),
              # celle-là passe par-dessus le col
              corne([p(50, 704, 200), p(60, 696, 221), p(71, 690, 236), p(79, 684, 244), p(85, 676, y3 - 10), p(96, 666, y3)], 10, 6.5, (.6 * s, -.6, -.6), ventre=.4, pointe=1.5)]
    return fusion(*r)


# ------------------------------------------------------------------ le volume du dessus
def sur(az, y, h=0.0):
    """Un point de la surface de ses cheveux, `h` au-dessus. `az` : 0 devant, 90 à sa gauche, 180 derrière."""
    large, avant, arriere = mesure(y)
    a, demi = math.radians(az), (avant - arriere) / 2
    c, s = math.cos(a), math.sin(a)
    k = (abs(c) ** ROND + abs(s) ** ROND) ** (-1 / ROND)
    p = np.array([large * k * s, demi * k * c, 0])
    leve = np.interp(y, [54, 70, 100, 140], [1, .72, .3, 0])                # au sommet, « au-dessus » est vers le haut
    n = np.array([p[0] / large ** 2, p[1] / demi ** 2, 0])
    n = n / (np.linalg.norm(n) + 1e-9) * math.sqrt(1 - leve ** 2) + (0, 0, -leve)
    return np.array([310, (avant + arriere) / 2, y]) + p + n * h


# Chaque mèche : d'où elle part, par où elle passe, où elle finit (angle autour de la tête, hauteur, écart à la surface), puis sa demi-largeur.
# Elles partent toutes de l'épi, au sommet, et se recouvrent comme des tuiles. Leurs pointes rebiquent : ce sont les accroche-cœurs du dessin.
BOUCLES = [
    # le bas, sous les autres
    ([(-52, 112, -8), (-60, 140, 6), (-70, 164, 10), (-84, 166, 17)], 16), ([(50, 110, -8), (58, 138, 6), (70, 160, 10), (84, 160, 17)], 16),
    ([(-160, 112, -8), (-158, 142, 6), (-163, 168, 10), (-176, 172, 18)], 17), ([(166, 110, -8), (162, 140, 6), (160, 164, 10), (150, 170, 16)], 16),
    ([(184, 116, -8), (180, 146, 7), (184, 172, 11), (196, 178, 18)], 15),
    ([(-74, 118, -8), (-79, 138, 6), (-88, 160, 10), (-102, 159, 17)], 15), ([(76, 116, -8), (80, 136, 6), (88, 156, 10), (102, 153, 17)], 15),
    ([(-94, 96, -8), (-97, 116, 6), (-104, 138, 10), (-117, 138, 17)], 14), ([(93, 98, -8), (97, 118, 6), (105, 139, 10), (117, 137, 17)], 14),
    # le milieu
    ([(-16, 82, -8), (-32, 104, 9), (-42, 130, 13), (-34, 141, 19)], 17), ([(16, 80, -8), (26, 100, 9), (42, 122, 14), (60, 120, 22)], 17),
    ([(-56, 80, -8), (-68, 102, 9), (-80, 124, 13), (-94, 124, 21)], 16), ([(58, 78, -8), (68, 100, 9), (82, 118, 13), (97, 112, 22)], 16),
    ([(0, 88, -8), (-3, 108, 8), (-10, 128, 12), (-1, 137, 17)], 12),
    ([(-168, 84, -8), (-166, 108, 9), (-172, 134, 14), (-187, 138, 21)], 17), ([(158, 82, -8), (156, 104, 9), (150, 126, 13), (140, 128, 20)], 15),
    # le tour de l'épi
    ([(-74, 58, -6), (-79, 72, 11), (-88, 96, 16), (-104, 98, 24)], 17), ([(78, 58, -6), (82, 72, 11), (90, 94, 16), (106, 93, 24)], 17),
    ([(-30, 58, -6), (-34, 72, 11), (-52, 92, 16), (-70, 90, 24)], 16), ([(40, 58, -6), (42, 70, 11), (58, 88, 16), (74, 82, 24)], 16),
    ([(-8, 60, -6), (-12, 72, 11), (-24, 92, 15), (-14, 104, 21)], 14), ([(10, 60, -6), (14, 74, 11), (24, 92, 15), (38, 92, 22)], 14),
    ([(-110, 58, -6), (-112, 72, 11), (-124, 94, 16), (-142, 92, 24)], 16), ([(110, 58, -6), (112, 70, 11), (124, 90, 16), (142, 86, 24)], 16),
    ([(-170, 59, -6), (-172, 74, 11), (-182, 98, 16), (-198, 100, 23)], 16),
]


def boucle(chemin, large, gras=.52, rangs=17, seg=8):
    t = 1 - (1 - np.linspace(0, 1, rangs)) ** 1.15
    c = etirer([sur(*q) for q in chemin], t)
    f = np.maximum(np.where(t < .42, .72 + .28 * degre(t, 0, .42), 1 - np.clip((t - .42) / .58, 0, 1) ** 1.55), .012)
    dehors = c - np.array([310, 777, 0])
    dehors[:, 2] = np.interp(c[:, 2], [50, 80, 130], [-90, -45, -12])
    return meche(c, large * f, large * gras * f ** .85, dehors, seg)


def epi():
    """Au sommet : trois pointes dressées, la plus grande devant."""
    return [corne([(303, 774, 68), (299, 769, 53), (301, 773, 41), (309, 783, 34.6), (320, 794, 35)], 12, 8, (1, 0, 0), ventre=.3, pointe=1.25),
            corne([(312, 764, 68), (322, 758, 55), (333, 756, 46), (345, 760, 43)], 10, 7, (.3, .9, 0), ventre=.3, pointe=1.25),
            corne([(298, 762, 68), (289, 754, 56), (279, 748, 48.6), (267, 744, 47.6)], 10, 7, (.3, -.9, 0), ventre=.3, pointe=1.25)]


# ------------------------------------------------------------------ les macarons
MACARONS = {"G": (375, 134), "D": (222.5, 126.5)}                          # leur milieu, sur le dessin de face
RECUL = float(profondeur(683))
BIAIS = math.sqrt(.5)


def repere(c):
    """Un macaron s'écarte de sa tête en biais, vers l'arrière : son milieu, le sens où il s'écarte, et celui où regarde sa spirale."""
    s = 1 if c == "G" else -1
    x, y = face(MACARONS[c])
    return s, np.array([x, RECUL, y]), np.array([s * BIAIS, -BIAIS, 0]), np.array([s * BIAIS, BIAIS, 0])


TOURS = 2.2


def spirale(t):
    """Le rouleau, de dehors (0) vers le centre : son angle, son rayon, et ses demi-dimensions."""
    angle = -math.pi * .55 + 2 * math.pi * t
    rayon = np.interp(t, [0, .5, 1, 1.5, 2, TOURS], [26.5, 22, 15.4, 9.4, 3.6, 1.4])
    large = np.interp(t, [0, .5, 1, 1.5, 2, TOURS], [12, 11.4, 9.2, 7.6, 5.8, 4.6])
    epais = np.interp(t, [0, .5, 1, 1.5, 2, TOURS], [20, 21.6, 24, 26.6, 28.6, 28.6])
    return angle, rayon, large, epais


def sur_le_disque(c, angle, rayon):
    _, m, loin, _ = repere(c)
    descend = 5.5 * degre(rayon, 6, 26)                                     # le cœur de la spirale est un peu plus haut que son milieu
    return m + np.outer(np.cos(angle) * rayon, loin) + np.outer(np.sin(angle) * rayon * 1.13 + descend - 4.5, (0, 0, 1))


def macaron(c):
    """Un rouleau de cheveux enroulé sur lui-même, comme une brioche : la spirale se voit des deux côtés."""
    _, _, loin, pole = repere(c)
    n = 84
    t = np.linspace(0, TOURS, n)
    angle, rayon, large, epais = spirale(t)
    bout = np.interp(t, [0, .05, .16, TOURS], [.3, .72, 1, 1])              # le bout du rouleau s'affine
    axe = sur_le_disque(c, angle, rayon - (1 - bout) * 7)
    dehors = np.outer(np.cos(angle), loin) + np.outer(np.sin(angle), (0, 0, 1))
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    e = lambda q, k: np.sign(q) * np.abs(q) ** (2 / k)
    return tube([axe[i] + np.outer(e(np.cos(a), 2.1) * large[i] * bout[i], dehors[i]) + np.outer(e(np.sin(a), 2.0) * epais[i] * bout[i] ** .5, pole) for i in range(n)], (True, True))


def traits_du_macaron(c):
    """La spirale à l'encre, dans le creux du rouleau, sur ses deux faces."""
    _, _, loin, pole = repere(c)
    r = []
    for sens in (1, -1):
        t = np.linspace(.86, TOURS, 90)
        angle, rayon, large, epais = spirale(t)
        plein = np.interp(t, [.86, 1.05, 1.9, TOURS], [.1, 1, 1, .15]) * 1.8
        milieu = sur_le_disque(c, angle, rayon + large - 2.2) + np.outer(epais * .8 * sens, pole)
        dehors = np.outer(np.cos(angle), loin) + np.outer(np.sin(angle), (0, 0, 1))
        v = np.vstack([milieu + dehors * plein[:, None], milieu - dehors * plein[:, None]])
        n = len(t)
        f = [(i, i + 1, n + i + 1) for i in range(n - 1)] + [(i, n + i + 1, n + i) for i in range(n - 1)]
        a, b, k = (v[f[0][i]] for i in range(3))
        r.append((v, [q[::-1] for q in f] if np.cross(b - a, k - a) @ pole * sens > 0 else f))
    return fusion(*r)


# Chaque flamme, vue de face : ses deux bords, de la racine à la pointe ; son épaisseur ; et de combien sa pointe se tourne vers l'arrière.
FLAMMES = {
    "D": [([(224, 118), (229, 90), (231, 79), (234, 70), (240, 62), (248, 56.5), (257, 54), (266, 55)], [(238, 122), (250, 100), (253, 82), (251.6, 70), (253, 64.6), (256.5, 60.5), (261, 57.4), (266, 55)], 11, -6),
          ([(230, 116), (243, 92), (251, 77.6), (256.6, 73), (262.6, 70.4), (269, 64.6)], [(240, 122), (255, 97), (263.4, 84), (266.6, 77.6), (268.4, 71.6), (269, 64.6)], 8, -4),
          ([(217, 108), (207, 94), (199, 88), (194, 80), (191.3, 71), (192.2, 65), (195, 60)], [(196, 124), (181, 115), (173, 107), (169, 99.6), (168, 92), (170, 83.4), (175.4, 74), (184, 65.6), (195, 60)], 12, 8),
          ([(208, 112), (192, 107), (183, 106.4), (175, 107), (167, 108.6), (161, 111.8), (154, 116), (146.6, 117.8), (135, 112.6)], [(208, 140), (194, 142), (183, 143), (172, 143.4), (163, 141.2), (153, 135.6), (144, 127), (135, 112.6)], 13, 10),
          ([(202, 130), (191, 137), (182, 141), (173, 145.5), (166, 153), (162.4, 161.6), (160.6, 172)], [(214, 148), (202, 155), (192, 157.4), (183, 157.6), (175, 159.8), (167.6, 164.6), (160.6, 172)], 9, 4),
          ([(200, 146), (194, 155), (190, 161), (187.4, 166.6), (185.8, 172.6), (184.6, 180)], [(214, 156), (208, 162.6), (202, 165.4), (196, 168.4), (190, 173), (184.6, 180)], 7, 0),
          ([(208, 150), (205, 160), (201.6, 168), (197.6, 174), (193, 180), (187.6, 184.4), (179.6, 187)], [(228, 154), (224.6, 169), (218, 178), (210, 183.4), (201, 187), (192, 188.4), (179.6, 187)], 10, -6)],
    "G": [([(364, 122), (361.6, 95), (364.6, 86), (368.6, 79.6), (371.2, 72), (371, 64), (366.6, 55.6)], [(382, 122), (379.4, 101), (381.4, 90), (382, 80), (379.2, 70), (374.6, 62.6), (366.6, 55.6)], 10, -4),
          ([(364, 120), (356, 99), (354.5, 91), (354.8, 83), (353, 74)], [(376, 120), (367, 98), (363, 89.6), (360.4, 84), (357.4, 79), (353, 74)], 7, -6),
          ([(374, 110), (383, 99), (392, 95.6), (400, 94.4), (408, 91.4), (415, 86), (419.6, 79), (420.6, 71.4)], [(382, 130), (392, 123), (401.5, 119.6), (408, 117.4), (415, 113), (421, 106), (425.2, 97), (426.6, 89), (424.8, 80), (420.6, 71.4)], 12, 10),
          ([(384, 118), (395, 120.6), (404, 124.6), (412, 129), (420, 130.8), (428, 129.6), (434, 126.2), (439, 120)], [(382, 150), (393, 156), (404, 158.8), (413, 158.4), (421, 155.4), (428.6, 149), (434.2, 140), (437.6, 130), (439, 120)], 13, 12),
          ([(388, 144), (398, 152.6), (405.4, 160), (413, 167), (420, 172.4), (427, 174.8), (434, 174)], [(371, 158), (375.4, 173), (383, 182.4), (391, 186.6), (401, 189), (411, 188.4), (421, 185), (428, 180.4), (434, 174)], 11, 6),
          ([(386, 162), (383.6, 174), (384.2, 183), (387.2, 191), (392, 197.4), (399, 202)], [(366, 160), (367.6, 178), (373, 190.6), (378, 196), (385, 199.8), (391, 201.6), (399, 202)], 9, -4)],
}


def flammes(c):
    """Elles s'ouvrent en éventail autour du macaron, dans son plan : de face, de dos ou de profil, on voit le même dessin.

    Une sur deux part vers l'avant, l'autre vers l'arrière : vu par la tranche, le macaron reste une boule de feu, pas une lame.
    """
    s, m, _, pole = repere(c)
    r = []
    for k, (a, b, gras, plie) in enumerate(FLAMMES[c]):
        portee = np.linalg.norm(face(a[-1]) - m[[0, 2]])

        def place(p, plie=plie, portee=portee, k=k):
            loin = np.hypot(p[:, 0] - m[0], p[:, 1] - m[2])
            q = np.stack([p[:, 0], m[1] - s * (p[:, 0] - m[0]) * .94, p[:, 1]], -1)
            q = q - pole * (plie * degre(loin / portee, .5, 1.05) + 1.2 * (k % 3 - 1))[:, None]
            return q + np.outer((-1) ** k * 17 * degre(loin / portee, .15, 1), (0, 1, 0)), np.tile(-pole, (len(p), 1))
        r.append(lame(face(a), face(b), place, gras * 1.3, gras * 1.3, 18, 12, plein=13))
    return fusion(*r)


def tout(piece):
    cap, avant, arriere = calotte(), frange(), nuque()
    piece("Cheveux2", fusion(cap, arriere), "Sable", "masse", angle=80)
    piece("Tempes2", fusion(tempes(), cotes(), *epi()), "Sable", "masse", angle=80)
    piece("Frange2", avant, "Sable", "frange", angle=80)
    piece("Boucles2", fusion(*[boucle(*q) for q in BOUCLES]), "Sable", "masse", angle=80)
    for c in "GD":
        piece("Macaron2_" + c, macaron(c), "Sable", "macaron." + c, angle=80)
        piece("Dessin2_macaron_" + c, traits_du_macaron(c), "TraitSable", "macaron." + c, dessin=True)
        piece("Flammes2_" + c, flammes(c), "Sable", "flammes." + c, angle=80)
