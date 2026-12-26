"""Sa veste : courte, un grand col ouvert doublé d'orange, des brassards à cœurs, des manches en cloche, et de gros poignets orange."""
import math

import numpy as np
from outils import courbe, disque, double, fusion, poser, trait
from scipy.interpolate import PchipInterpolator
from scipy.spatial import Delaunay, cKDTree
from shapely.geometry import LineString, Point, Polygon

import construire_corps as corps
from construire_corps import superellipse, sym
from formes import Etoffe, anneau, bvh, contour, degre, lisse, orienter, tour, tube
from mesures import E, FACE, dos, face, haut


def en_face(pts):
    return [tuple(q) for q in face(pts)]


def trace(pts, l=2.6, bouts=(True, True), souple=True):
    return trait(en_face(pts), l, bouts, souple)


# ------------------------------------------------------------------ le buste
MAILLOT = [sym(60, 330, 816, 334, 704, 326), sym(67, 380, 825, 382, 700, 378), sym(68, 424, 831, 424, 707, 424), sym(68.6, 446, 832, 446, 712, 446), sym(66.4, 462, 831, 460, 714, 462),
           sym(68, 478, 831, 476, 712, 478), sym(72, 494, 828, 492, 708, 492), sym(76, 512, 824, 510, 706, 508)]


def maillot():
    """Le haut qu'il porte dessous, serré à la taille."""
    return tube([anneau(c, tour(48), 2.4) for c in lisse(MAILLOT, 26)])


def ombre_du_maillot():
    """L'ombre de la veste sur sa taille : une bande qui en fait le tour d'un seul trait, plus courte au milieu du ventre."""
    phi = tour(64)
    rangs = np.array([anneau(c, phi, 2.4) for c in lisse(MAILLOT, 26)])
    devant, cote = np.sin(phi) > 0, np.abs(np.cos(phi))
    bas = np.where(devant, 435.5 + 14 * cote ** 1.6, 450 - .5 * cote)
    dehors = np.stack([np.cos(phi), np.sin(phi), 0 * phi], -1) * 1.3
    return tube([np.stack([[np.interp(416 + (b - 416) * t, r[:, 2], r[:, k]) for k in range(3)] for r, b in zip(rangs.transpose(1, 0, 2), bas)]) + dehors for t in np.linspace(0, 1, 8)])


def col_du_maillot():
    cles = [sym(35, 300, 803, 308, 724, 296), sym(28, 284, 799, 292, 735, 278), sym(26.4, 270, 797.6, 276, 739, 262), sym(26, 264.4, 797, 269, 740, 257), sym(23.8, 264.6, 794, 269, 743, 257.4), sym(22.4, 276, 791, 282, 745, 270)]
    return tube([anneau(c, tour(36), 2.1) for c in lisse(cles, 14)])


OURLET = sym(100.4, 437, 856.6, 429, 672, 444)
HAUT_BRASSARD, BAS_BRASSARD = (436.6, 312.4, 387, 333, 768, 320, 682, 319), (467, 358, 395.6, 394, 765, 371, 658.6, 368)


VESTE = [sym(40, 288, 800, 300, 712, 290), sym(56, 297, 808, 306, 697, 296), sym(66, 309, 816.6, 314, 687, 304), sym(72, 324, 823, 326, 681, 318), sym(75.4, 340, 831, 342, 678.4, 338), sym(79.4, 366, 839, 366, 676.4, 366),
         sym(84, 392, 846.6, 392, 674.4, 394), sym(91, 417, 852.6, 412, 673, 423), OURLET]
COUPE = PchipInterpolator(np.arange(len(VESTE)), np.array(VESTE, float), axis=0)
HAUTEURS = np.linspace(0, len(VESTE) - 1, 400)
AU_COTE = COUPE(HAUTEURS)[:, 1]                    # la hauteur de chaque rang, sur le côté
CARRE = 1.35                                       # un degré autour d'elle, en pixels
# la ligne de son épaule sur le dessin, en pixels au-dessus du plus court chemin : elle grimpe dans l'épaisseur du col, puis descend en pente douce jusqu'au brassard
EPAULE = PchipInterpolator([0, .155, .28, .387, .5, .68, .84, 1], [0, 4, 15, 25, 20, 12, 7, 0])
PART_DU_BRAS = []                                  # rempli par veste(), lu par part_du_bras()


def sur_la_veste(p):
    """Un point du patron : l'angle autour d'elle (0 : le côté, 90 : devant), et la hauteur de son rang, lue sur le côté."""
    p = np.atleast_2d(np.asarray(p, float))
    return np.array([anneau(COUPE(np.interp(y, AU_COTE, HAUTEURS)), np.array([math.radians(a)]), 2.6)[0] for a, y in p])


def sous_le_bras(phi):
    """0 sur l'épaule, 1 tout en bas de l'aisselle, sur le tour de sa manche. 0 : en haut, 90° : devant, comme sur ses anneaux."""
    return degre(np.abs(np.angle(-np.exp(1j * phi))), math.radians(84), 0)


def couture(phi):
    """Où la manche est cousue au brassard : à son bord du haut, et jusqu'en bas du côté du corps. 0 : en haut, 1 : en bas."""
    return .97 * sous_le_bras(phi)


def emmanchure(phi):
    """Le bord du trou où passe son bras, dans le patron : un grand œuf penché vers l'arrière, qui descend sous le bras jusqu'au bas du brassard. La manche part du flanc, et elle est épaisse."""
    phi = phi + .22 * np.sin(2 * phi) * degre(-np.cos(phi), 0, .5)      # plus serré sur les côtés : la manche y arrive bien en face du brassard
    c = np.cos(phi)
    return np.stack([-5 + 50 * np.sin(phi) - 6.5 * (1 - c), 346 - 42 * c], -1)


def suit_le_bras(p, trou):
    """De combien le corps de la veste suit le bras, autour du trou : à peine sur l'épaule, de plus en plus sous l'aisselle. Quand le bras se lève, le flanc monte avec lui et se tend, en arc."""
    a, y = p.T
    autour = .35 * degre([trou.distance(Point(q)) for q in p * (CARRE, 1)], 30, 0) * degre(y, 288, 312)
    flanc = .92 * np.clip((441 - y) / 53, 0, 1) ** 2.2 * degre(np.abs(a + 14), 70, 22) * degre(y, 300, 350)
    return np.maximum(autour, flanc)


def veste():
    """Coupée court, elle s'ouvre vers le bas. Le corps, l'épaule et le haut de la manche sont d'un seul tissu : rien ne les sépare. Rend la moitié gauche."""
    phi = tour(64)
    trou = emmanchure(phi)
    metre = np.array([CARRE, 1])
    rangs = np.interp(np.linspace(0, len(VESTE) - 1, 36), HAUTEURS, AU_COTE)
    grille = np.array([(a, y) for y in rangs for a in np.linspace(-90, 90, 33)])
    dehors = Polygon(trou * metre)
    garde = np.array([not dehors.buffer(3.4).contains(Point(q)) for q in grille * metre])
    p = np.vstack([trou, grille[garde]])
    t = Delaunay(p * metre).simplices
    t = t[[not dehors.contains(Point(q)) for q in (p * metre)[t].mean(1)]]
    corps_ = sur_la_veste(p), [tuple(map(int, q)) for q in t]
    PART_DU_BRAS[:] = [(corps_[0], suit_le_bras(p, dehors))]

    # la manche part du bord du trou dans le sens du tissu. En haut, sous le col, elle prend tout de suite le sens du bras, un peu bombée ;
    # sous le bras, elle va droit du flanc au bas du brassard, où elle est cousue
    bas, dessus = sous_le_bras(phi)[:, None], degre(np.cos(phi), .2, .95)[:, None]
    haut_, bas_ = anneau(HAUT_BRASSARD, phi, 2.2), anneau(BAS_BRASSARD, phi, 2.2)
    cousu = couture(phi)[:, None]
    depart, arrivee = sur_la_veste(trou), haut_ + (bas_ - haut_) * cousu
    d = (np.roll(trou, -1, 0) - np.roll(trou, 1, 0)) * metre
    vers = np.stack([-d[:, 1], d[:, 0]], -1) / np.linalg.norm(d, axis=1)[:, None]
    vers *= 1 if dehors.contains(Point(trou[0] * metre + vers[0])) else -1
    unite = lambda q: q / np.linalg.norm(q, axis=1)[:, None]
    droit = unite(arrivee - depart)
    sens0 = unite(unite(sur_la_veste(trou + vers / metre * .5) - depart) * (1 - dessus) + droit * dessus)
    tout_droit = degre(np.cos(phi), .85, .1)[:, None]
    sens1 = unite(unite(bas_ - haut_) * (1 - tout_droit) + droit * tout_droit)
    loin = np.linalg.norm(arrivee - depart, axis=1)[:, None] * .9
    u = np.linspace(0, 1, 14)[:, None, None]
    cap = depart * (2 * u**3 - 3 * u**2 + 1) + sens0 * loin * (u**3 - 2 * u**2 + u) + arrivee * (3 * u**2 - 2 * u**3) + sens1 * loin * (u**3 - u**2)
    cap[..., 2] -= EPAULE(u)[..., 0] * dessus[:, 0]
    # puis le tissu se repose : chaque point va vers le milieu de ses voisins, sauf sur l'épaule, qui garde son arrondi, et tout en bas, où il reste ample
    for _ in range(40):
        milieu = (cap[2:, :] + cap[:-2, :] + np.roll(cap, 1, 1)[1:-1] + np.roll(cap, -1, 1)[1:-1]) / 4
        cap[1:-1] += (milieu - cap[1:-1]) * .6 * (1 - dessus) * (1 - .85 * bas)
    # son bord rentre dans le brassard : aucun jour entre les deux
    milieu = haut_.mean(0) + (bas_ - haut_).mean(0) * cousu
    cap = np.concatenate([cap, [milieu + (arrivee - milieu) * .84]])
    u = np.append(u[:, 0, 0], 1)
    au_bord = suit_le_bras(trou, dehors)
    PART_DU_BRAS.extend((r, au_bord + (1 - au_bord) * degre(k, 0, 1)) for k, r in zip(u, cap))
    return corps_, tube(cap)


def part_du_bras(p):
    """De combien chaque point de la veste suit le bras plutôt que le buste, de 0 à 1 : rien sur le corps, tout au brassard."""
    lieux, parts = (np.concatenate(q) for q in zip(*PART_DU_BRAS))
    gauche = np.asarray(p, float).copy()
    gauche[:, 0] = 310 + np.abs(gauche[:, 0] - 310)
    return parts[cKDTree(lieux).query(gauche)[1]]


def doublure():
    cles = [sym(98.4, 434.4, 854.4, 426.4, 674.2, 441.4), sym(94, 428, 849.6, 420, 679, 435), sym(82, 411, 838, 406, 690, 416), sym(66, 392, 822, 390, 704, 394)]
    return [anneau(c, tour(64), 2.6) for c in lisse(cles, 9)]


# ------------------------------------------------------------------ le col
FENTE = 20.6                                       # demi-ouverture du bord orange, devant
AU_BORD = sym(98.4, 247, 838, 263.6, 667.6, 246)
# Vu de profil, son bord descend vers l'avant : on voit sa mâchoire et son cou. Profondeur, puis hauteur du bord.
PENTE = np.array([(660, 246), (711, 248), (752, 252), (772, 257.4), (789, 262.6), (815, 269), (845, 275.6)])


def descendre(r):
    """Amène le haut du col sur cette ligne, sans toucher à son pied."""
    r = np.asarray(r, float)
    d, y = r[..., 1], r[..., 2]
    avant = np.clip((d - 752.8) / 85.2, 0, 1) ** 2.3
    voulu = np.interp(d, PENTE[:, 0], PENTE[:, 1]) - (246.6 + 17 * avant)
    r[..., 2] = y + voulu * np.clip((306 - y) / 42, 0, 1)
    return r


def col():
    """Il s'évase autour de sa tête. Le dehors est noir, son bord et sa doublure orange ; devant, le bord s'interrompt."""
    angles = tour(80) + math.pi / 2
    anneau_ = lambda c: anneau(c, angles, 2.3)
    pied = [sym(72, 304, 815, 312, 688, 304), sym(83, 291, 822, 303.6, 683, 296), sym(84.6, 284, 825, 298, 680.6, 287), sym(88, 274, 829, 290, 676.4, 274.6)]
    sous = sym(94.6, 260.6, 834.6, 277, 670.6, 260)                         # là où commence son bord orange
    dehors = [anneau_(c) for c in lisse(pied + [sous], 14)]
    creux = [anneau_(c) for c in (sym(93.4, 258.8, 833, 275, 672, 258.4), sym(90.6, 259.6, 829.6, 276, 675, 259.6), sym(80, 280, 818, 294, 684, 281), sym(66, 302, 804, 310, 700, 301))]
    # le bord : un boudin plat, ouvert devant
    a0 = math.asin((FENTE / 98.4) ** 1.15)
    ouvert = np.linspace(math.pi / 2 + a0 * 1.02, math.pi * 2.5 - a0 * 1.02, 81)
    profil = [sym(95.4, 261.6, 835.6, 278, 669.6, 261.4), sym(97.4, 254, 837.4, 270.6, 667.8, 253.6), AU_BORD, sym(97.6, 244.9, 837.2, 261.6, 668.6, 243.8), sym(95.2, 245, 834.6, 261.8, 671, 243.9),
              sym(93.8, 247.4, 833, 264.2, 672.6, 246.4), sym(91.6, 256, 830.6, 272.6, 674.6, 255.4), sym(90, 262.6, 829, 279, 676, 262.4)]
    r = np.array([anneau(c, ouvert, 2.3) for c in profil]).transpose(1, 0, 2)
    n = len(ouvert)
    bout = lambda i, j, part: r[i] * (1 - part) + r[j] * part
    rangs = [r[0], *r, r[-1]]
    del bout, n
    return [descendre(q) for q in dehors], [descendre(q) for q in creux], tube([descendre(q) for q in rangs], (True, True))


# ------------------------------------------------------------------ les manches
def brassard(phi, depuis=0):
    """Du haut vers le bas, un tour par rang. `depuis` : à quelle hauteur il commence, tout autour."""
    a, b = anneau(HAUT_BRASSARD, phi, 2.2), anneau(BAS_BRASSARD, phi, 2.2)
    return [a + (b - a) * (depuis + (1 - depuis) * t)[:, None] for t in np.linspace(np.zeros(len(phi)), 1, 9)]


def bords_brassard():
    """Ses deux bords reviennent dessous. Il commence là où la manche est cousue : rien ne dépasse du tissu."""
    m = lambda r, k, h: r.mean(0) + (r - r.mean(0)) * k + np.array([0, 0, h])
    dehors = brassard(tour(64), couture(tour(64)))
    haut_, bas_ = dehors[0], dehors[-1]
    return tube([m(haut_, .9, 3), m(haut_, .965, .4), *dehors, m(bas_, .965, 1.2), m(bas_, .88, -4)])


def cloche():
    """Elle sort du brassard et s'évase jusqu'au coude ; son bord est plus bas du côté du corps."""
    dehors = [(446, 336, 393, 360, 760, 346, 684, 340), (460, 358, 399, 388, 758, 372, 666, 366), (468, 371, 400.6, 401, 759, 386, 655.6, 380), (487, 386, 400, 425, 761.6, 411, 644, 402), (505, 401, 398.6, 447, 766, 435, 634.6, 425), (519.6, 414.6, 398.6, 464, 770, 455, 629, 445)]
    dedans = [(518, 417.6, 401, 467, 768, 458, 632, 448.6), (513.6, 415, 404, 463.6, 763, 454, 637, 445), (492, 397, 407, 436, 753, 424, 654, 414), (470, 380, 410, 408, 744, 396, 670, 390)]
    return [anneau(c, tour(44), 2.15) for c in lisse(dehors, 20)], [anneau(c, tour(44), 2.15) for c in dedans]


def sous_manche():
    cles = [(462, 372, 420, 396, 734, 384, 690, 384), (476, 400, 436, 420, 733, 410, 690, 410), (489, 436, 446, 456, 732, 446, 689, 446), (502, 466, 462, 484, 730, 475, 690, 475), (518, 498, 482, 516, 729, 507, 691, 507), (524, 512, 490, 528, 728, 520, 692, 520)]
    return tube([anneau(c, tour(28), 2.1) for c in lisse(cles, 18)])


# le gant : une grosse manchette aux quatre coins relevés, comme un coussin pincé à la taille
AXE = np.array([.393, 0, .9195])
LARGE = np.array([.9195, 0, -.393])


def manchette():
    """Le long de l'avant-bras : place sur l'axe, demi-largeur, demi-profondeur, et de combien ses coins dépassent."""
    dehors = [(-39, 39, 43, -9), (-34, 37.6, 41, -8), (-24, 34.6, 37, -5), (-10, 32.4, 33.6, -1.6), (4, 32.6, 33.4, 1), (18, 35.6, 36, 5), (31, 41, 41, 9.6), (41, 46.6, 45, 13.6)]
    dedans = [(41.6, 44, 42.6, 13), (37, 39, 38, 11.4), (20, 32, 32, 5), (2, 27, 27, 0)]
    fond = [(-39.6, 36.6, 40.6, -8.6), (-34, 32, 35, -6), (-24, 25, 26, -3), (-18, 20, 20, 0)]
    c = tour(56) + math.pi / 56
    x, y = superellipse(c, 3.4)
    coin = np.abs(np.sin(2 * c)) ** 2.4
    milieu = np.array([499.6, 706, 518])

    def rang(q):
        z, large, profond, leve = q
        pince = 1 - .07 * (1 - coin)
        return milieu + np.outer(x * large * pince, LARGE) + np.outer(y * profond * pince, (0, 1, 0)) + np.outer(z + leve * coin - leve * .25, AXE)
    d = [rang(q) for q in lisse(dehors, 22)]
    return d, tube([rang(q) for q in reversed(fond)] + d + [rang(q) for q in dedans])


def coeur(r):
    a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
    x, y = 16 * np.sin(a) ** 3, -(13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a))
    return Polygon(np.stack([x, y], -1) * r / 16)


def zigzag(e, v, haut_, dents, large, h=1.6):
    u = np.arange(2 * dents) / (2 * dents)
    pts = [(a, v + (haut_ if k % 2 else 0)) for k, a in enumerate(u)] + [(1, v)]
    return e.ruban(pts, large, h, pas=5)


def boule(p, r, sens=(0, 1, 0), plat=.75):
    """Un bouton : une boule un peu aplatie."""
    n = np.array(sens, float) / np.linalg.norm(sens)
    a = np.cross(n, (0, 0, 1.))
    a /= np.linalg.norm(a)
    b = np.cross(n, a)
    t = np.linspace(.05, math.pi - .05, 8)
    return tube([np.array(p) + n * r * plat * math.cos(k) + r * math.sin(k) * (np.outer(np.cos(tour(14)), a) + np.outer(np.sin(tour(14)), b)) for k in t], (True, True))


def tout(piece):
    v, m = double(fusion(*veste())), maillot()
    bv = bvh(v)
    piece("Maillot2", m, "Charbon", "torse2", angle=70)
    piece("Col_maillot2", col_du_maillot(), "Nuit", "cou", angle=70)
    piece("Veste2", v, "Charbon", "veste", angle=70, souder=True)
    piece("Doublure2", tube(doublure()), "Orange", "doublure", angle=70)
    dehors, creux, bord = col()
    c = tube(dehors + creux[:1])
    bc = bvh(c)
    piece("Col2", c, "Charbon", "col2", angle=60, meme="Veste2")
    piece("Dedans_col2", tube(creux), "OrangeOmbre", "col2", angle=70)
    piece("Bord_col2", bord, "Orange", "col2", angle=60)

    piece("Dessin2_maillot", ombre_du_maillot(), "CharbonOmbre", "torse2", dessin=True)

    # les coutures, devant et derrière
    encre = [poser(trace(p, l), "face", bv) for p, l in (
        ([(244.4, 310), (244.6, 318), (248, 325), (258, 329.6), (276, 330.4), (297, 330.4), (318, 330.4), (336, 329.6), (346, 325), (349.4, 318), (349.6, 310)], 2.4),
        ([(239, 310.4), (231, 311.8), (227, 315), (225.6, 325), (224, 340)], 2.4), ([(354.6, 310.4), (362.6, 311.8), (366.6, 315), (368, 325), (369.6, 340)], 2.4))]
    encre += [poser(trait([(1229 + (x - 1193.3) * E, float(haut(y))) for x, y in p], 2.6), "dos", bv) for p in ([(1131, 320), (1128, 334), (1123, 350), (1119, 366)], [(1255.6, 320), (1258.6, 334), (1263.6, 350), (1267.6, 366)])]
    piece("Dessin2_veste", fusion(*encre), "Trait", "veste2", dessin=True)
    plis = [poser([(1229 + (x - 1193.3) * E, float(haut(y))) for x, y in [(1144, 296), (1170, 299.4), (1193, 300), (1218, 299.4), (1244, 296), (1232, 303), (1214, 308.6), (1193, 310.6), (1172, 308.6), (1155, 303)]], "dos", bv, 1.6, 5)]
    piece("Dessin2_veste_plis", fusion(*plis), "CharbonOmbre", "veste2", dessin=True)
    encre = [poser(trace(p, 2.4), "face", bc) for p in ([(255, 286), (251.4, 293), (248.4, 300), (246.4, 309)], [(338.4, 286), (342, 293), (345, 300), (347, 309)])]
    piece("Dessin2_col", fusion(*encre), "Trait", "col3", dessin=True)

    # les bandes : menthe, brun, menthe
    haut_ = [(247.6, 324.4), (253.2, 328.6), (250.6, 341), (247.8, 353.6), (239.6, 344.6), (241.2, 335.6)]
    brun = [(239.8, 344), (248, 353), (244.6, 374), (241, 396), (237.4, 420), (229, 414), (232.4, 392), (236, 368)]
    bas_ = [(229.4, 413.4), (237.6, 419.4), (236.6, 426), (235.4, 434.6), (224.6, 434.6), (227, 424)]
    autre = lambda pts: [(2 * FACE - x, y) for x, y in pts]
    bandes = lambda l: fusion(*[poser(Polygon(en_face(q)).buffer(0), "face", bv, 1.8, 4) for p in l for q in (p, autre(p))])
    piece("Dessin2_bandes_bord", fusion(*[poser(Polygon(en_face(q)).buffer(1.7), "face", bv, 1.4, 4) for p in ([(247.6, 324.4), (253.2, 328.6), (250.6, 341), (247.4, 356), (244.6, 374), (241, 396), (237.6, 419.4), (235.4, 434.4), (224.6, 434.4), (229, 414), (232.4, 392), (236, 368), (239.8, 344), (241.2, 335.6)],) for q in (p, autre(p))]), "Trait", "veste2", dessin=True)
    piece("Dessin2_bandes", bandes([brun]), "Cuir", "veste2", dessin=True)
    piece("Dessin2_bandes_menthe", bandes([haut_, bas_]), "Menthe", "veste2", dessin=True)
    filet = [[(240.4, 341.4), (248.6, 349.8)], [(229.6, 416.4), (237.2, 422)]]
    piece("Dessin2_bandes_filet", fusion(*[poser(trait(en_face(q), 1.6, (False, False), False), "face", bv, 2.2, 4) for p in filet for q in (p, autre(p))]), "MentheOmbre", "veste2", dessin=True)

    # son emblème, ses boutons, ses deux cordons
    x, y = face((297.2, 345))
    rond = disque(float(x), float(y), 17.7 * E, n=40)
    e = poser(rond, "face", bv, 1.6, 4, bombe=4.4, rayon=6)
    be = bvh(e)
    piece("Embleme2", e, "Cuir", "torse", angle=50)
    tri = Polygon(en_face([(297.2, 333.4), (307.8, 350), (286.6, 350)]))
    piece("Dessin2_embleme_bord", poser(tri.buffer(1.8, join_style="mitre"), "face", be, 1.2, 4), "Trait", "torse", dessin=True)
    piece("Dessin2_embleme", poser(tri, "face", be, 1.6, 4), "Orange", "torse", dessin=True)
    piece("Dessin2_embleme_goutte", poser(disque(float(x), float(haut(344)), 1.5, 2.4, 14), "face", be, 2, 2), "Blanc", "torse", dessin=True)
    devant = lambda b, q: float(b.ray_cast((float(q[0]), 2000, float(q[1])), (0, -1, 0))[0][1])
    boutons, attaches, cordons = [], [], []
    for x0 in (260.2, 333.2):
        q = face((x0, 293))
        boutons.append(boule((q[0], devant(bc, q) + 1, q[1]), 4.6))
    for s in (-1, 1):
        q = face((FACE + s * 41, 321.6))
        d = devant(bv, q)
        attaches.append(boule((q[0], d + 2.4, q[1]), 4.8, plat=.9))
        chemin = [(FACE + s * 41.6, 323), (FACE + s * 43.4, 331), (FACE + s * 43.6, 341), (FACE + s * 42.6, 348.6), (FACE + s * 39.6, 351)]
        pts = [(*face(c)[:1], devant(bv, face(c)) + 3.4, face(c)[1]) for c in chemin]
        c = courbe([(float(a), float(b), float(z)) for a, b, z in pts], 6)
        k = np.linspace(0, 1, len(c))
        from outils import meche
        cordons.append(meche(c, 1.9 + .5 * k, 1.9 + .5 * k, (0, 1, 0), 8))
    piece("Boutons2", fusion(*boutons), "Orange", "col2", angle=80)
    piece("Attaches2", fusion(*attaches), "Orange", "torse", angle=80)
    piece("Cordons2", fusion(*cordons), "Orange", "liens", angle=80)

    # les manches
    eb = Etoffe(brassard(tour(48)))
    ouverte, revers = cloche()
    piece("Brassards2", double(bords_brassard()), "Orange", "manche2", angle=60)
    piece("Dessin2_brassards", double(fusion(eb.ruban([(k / 48, .47) for k in np.linspace(30.7, 65.3, 37)], 4.8, 1.2), *[eb.motif(coeur(6.6), (k + .5) / 8, .74, 1.4, 2.4) for k in (0, 1, 2, 5, 6, 7)])), "Menthe", "bras2", dessin=True)
    piece("Cloches2", double(tube(ouverte + revers[:1])), "Charbon", "cloche2", angle=70)
    piece("Dedans_cloches2", double(tube(revers)), "CharbonOmbre", "cloche2", angle=70)
    piece("Sous_manches2", double(sous_manche()), "Nuit", "avantbras2", angle=70)

    # les poignets et les mains
    dehors, manchettes = manchette()
    em = Etoffe(dehors)
    piece("Manchettes2", double(manchettes), "Orange", "manchette", angle=50)
    coins = [em.ruban([(k / 4 + .125 + d, .965), (k / 4 + .125 + d * .1, .87)], 2.6, 1.2) for k in range(4) for d in (-.07, .07)]
    piece("Dessin2_manchettes", double(fusion(zigzag(em, .07, .15, 12, 4.4, 1.2), *coins)), "Menthe", "manchette", dessin=True)
    piece("Mains2", double(corps.main()), "Charbon", "mains", angle=70, alleger=1800)


__all__ = ["LineString", "contour", "degre", "dos", "orienter", "tout"]
