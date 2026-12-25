"""Sa forme dans son territoire : la version noire des dessins, poussée à fond.

Ses cheveux blancs poussent en crinière, son visage est d'encre avec les grands yeux du dessin, ses mains deviennent
des griffes, et le squelette de son pantalon se dessine sur tout son corps.
Même repère que les autres pièces : les pixels du dessin en trois vues.
"""
import json
import math
from pathlib import Path

import numpy as np
from mathutils import Vector
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import transform, unary_union
from skimage.measure import marching_cubes

import construire_corps as corps
from construire_corps import adoucir, anneau, sym, tour, tube
from outils import bvh, courbe, degre, double, fusion, miroir, poser, repere

FORME = "territoire"


# ------------------------------------------------------------------ la crinière
NOMBRE = 64                               # places de mèches dans la seconde coordonnée


class Meches:
    """Les mèches d'une même masse. Chaque sommet garde sa place le long de la mèche, de 0 à 1, et en travers : le jeu y peint l'encre du bout."""

    def __init__(self, debut=0):
        self.liste, self.rang = [], debut

    def une(self, pts, larg, epais, haut=None, n=6, racine=.55, ventre=.42, bout=1.0, sur=None, colle=(.2, .45), marge=(3.5, 3.5), nait=1.0):
        """Une arête nette sur le dessus, des bords coupants, un dessous creux, une pointe tranchante.

        `larg` et `epais` : demi-largeur et épaisseur au plus gros. `racine` : sa largeur au départ. `ventre` : où elle est
        la plus large. `bout` : plus il est grand, plus la pointe est fine. `nait` : plus il est grand, plus son trait commence tard.
        `sur` : une masse sur laquelle elle se couche, au lieu d'y entrer. `marge` : de combien elle la dépasse, au milieu puis
        à la pointe. `colle` : elle la suit jusque-là, puis s'en détache peu à peu jusque-là.
        """
        c = courbe(pts, n)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        s /= s[-1]
        t = np.clip((s - ventre) / (1 - ventre), 0, 1)
        monte = np.clip(s / ventre, 0, 1) ** (1 if racine > .1 else 2.1)          # une racine fine sort de la masse comme un fer de lance
        l = np.where(s < ventre, racine + (1 - racine) * np.sin(np.pi / 2 * monte), (1 - t ** 1.6) ** bout)
        l = np.maximum(l, .012)
        tient = degre(s, colle[1], colle[0]) if sur else np.zeros(len(c))         # 1 : couchée sur la masse
        if sur:
            c = self.coucher(c, larg * l, sur, marge[0] + (marge[1] - marge[0]) * degre(s, .5, 1) - 7 * degre(s, .12, 0), tient)
        if haut is None:                  # le dessus regarde à l'opposé du milieu de la tête
            haut = c - np.array([310, 770, 190])
            haut = haut / np.linalg.norm(haut, axis=1)[:, None]
        _, no, bi = repere(c, haut)
        coupe = np.array([(-1, 0), (-.52, .7), (0, 1), (.52, .7), (1, 0), (.5, -.3), (0, -.38), (-.5, -.3)])
        dessous = coupe[:, 1] < 0
        e = epais * np.maximum(l, .02) ** .9
        quille = 26 * tient * degre(s, .95, .7)                                   # dessous, elle descend dans la masse : aucun jour
        rangs = []
        for i in range(len(c)):
            galbe = tient[i] * (coupe[:, 0] * larg * l[i]) ** 2 / 190             # ses bords suivent la rondeur de la tête
            p = c[i] + np.outer(coupe[:, 0] * larg * l[i], bi[i]) + np.outer(coupe[:, 1] * (e[i] + dessous * quille[i]) - galbe, no[i])
            rangs.append(np.column_stack([p, np.full(8, max(s[i] ** nait, .001)), (self.rang + .5 + .45 * coupe[:, 0]) / NOMBRE]))
        self.rang += 1
        self.liste.append(tube(rangs, (True, True)))
        return self.liste[-1]

    @staticmethod
    def coucher(c, larg, masse, marge, tient):
        coeur = np.array([310, 770, 150.0])
        vers = c - coeur
        loin = np.linalg.norm(vers, axis=1)
        vers /= loin[:, None]
        cotes = np.cross(np.gradient(c, axis=0), vers)
        cotes /= np.linalg.norm(cotes, axis=1)[:, None]
        for i in range(len(c)):
            touches = []
            for k in (-1, -.7, -.35, 0, .35, .7, 1):
                w = c[i] + cotes[i] * k * larg[i] - coeur
                w /= np.linalg.norm(w)
                touche = masse.ray_cast(Vector(coeur + 400 * w), Vector(-w), 400)[0]
                if touche:
                    touches.append((np.array(touche) - coeur) @ vers[i])
            if touches:
                pose = max(touches) + marge[i]
                loin[i] = tient[i] * pose + (1 - tient[i]) * max(loin[i], pose)
        for _ in range(6):
            bord = np.r_[2 * loin[0] - loin[1], loin, loin[-1]]
            loin = bord[:-2] / 4 + loin / 2 + bord[2:] / 4
        return coeur + vers * loin[:, None]

    def deux(self, pts, *a, **k):
        """Une de chaque côté, jamais tout à fait pareilles : l'écart grandit vers la pointe."""
        pts = np.array(pts, float)
        hasard = np.random.default_rng(self.rang)
        autre = pts * (-1, 1, 1) + (620, 0, 0) + hasard.uniform(-1, 1, 3) * (13, 11, 15) * np.linspace(0, 1, len(pts))[:, None] ** 1.5
        self.une(pts, *a, **k)
        self.une(autre, *a, **k)

    def masse(self):
        return fusion(*self.liste)


def calotte():
    """Sous les mèches : le crâne ne se voit jamais entre elles."""
    cles = [sym(58, 214, 742, 206, 690, 222), sym(84, 198, 772, 190, 666, 200), sym(93, 160, 800, 156, 653, 160), sym(91, 118, 826, 116, 657, 116), sym(76, 66, 822, 74, 680, 68), sym(46, 34, 798, 38, 722, 34), sym(8, 24, 768, 24, 758, 24)]
    v, f = tube([anneau(k, tour(36), 2.2) for k in adoucir(adoucir(cles, .25), .25)], (False, True))
    return np.column_stack([v, np.full(len(v), .001), np.full(len(v), (NOMBRE - .5) / NOMBRE)]), f


def criniere():
    m = Meches()
    # dessous : les plus longues, dans le dos, par-dessus la capuche baissée
    m.une([(310, 705, 130), (310, 640, 170), (311, 598, 260), (314, 588, 350), (304, 598, 430), (318, 566, 512)], 44, 24)
    m.deux([(338, 705, 140), (362, 645, 185), (372, 606, 270), (374, 598, 350), (388, 604, 415), (398, 574, 474)], 40, 22)
    m.deux([(362, 718, 150), (398, 676, 195), (420, 644, 266), (426, 638, 332), (446, 638, 380), (470, 610, 414)], 36, 20)
    # milieu
    m.une([(332, 716, 58), (351, 645, 96), (366, 594, 196), (366, 578, 276), (382, 584, 330), (400, 552, 384)], 39, 22)
    m.une([(288, 716, 58), (263, 647, 98), (246, 600, 200), (242, 588, 270), (222, 594, 316), (200, 562, 352)], 38, 22)
    m.une([(314, 714, 54), (312, 630, 86), (300, 570, 188), (294, 548, 280), (302, 550, 350), (286, 516, 416)], 41, 25)
    m.deux([(350, 728, 62), (393, 667, 100), (416, 616, 194), (424, 602, 274), (444, 604, 326), (460, 572, 362)], 37, 22)
    m.deux([(372, 752, 76), (420, 712, 112), (448, 674, 196), (456, 664, 258), (482, 662, 300), (508, 638, 326)], 33, 19)
    # dessus : elles naissent sur les mèches de devant, fines comme un trait, longent le crâne et partent en arrière
    devant = [(v[:, :3], f) for v, f in (franges(), calotte())]
    r = dict(racine=.03, ventre=.42, sur=bvh(*devant), colle=(.3, .62), marge=(3, 3))
    m.deux([(338, 796, 16), (360, 746, 24), (380, 694, 42), (398, 644, 74), (412, 602, 122), (430, 564, 150), (458, 532, 144)], 34, 16, **r)
    m.deux([(360, 806, 32), (386, 762, 36), (408, 714, 54), (430, 682, 92), (450, 652, 142), (468, 616, 182), (498, 582, 192)], 32, 16, **r)
    m.deux([(386, 812, 54), (406, 776, 56), (420, 742, 74), (440, 724, 114), (455, 698, 168), (465, 662, 214), (492, 628, 252)], 30, 15, **r)
    # la crête : une seule finit en l'air, deux feraient des oreilles
    m.une([(326, 792, 12), (336, 754, 12), (348, 708, 20), (362, 656, 32), (378, 606, 52), (392, 564, 64), (412, 530, 58)], 27, 15, **r)
    m.une([(286, 796, 12), (274, 758, 12), (258, 714, 22), (246, 668, 36), (232, 622, 60), (216, 584, 80), (196, 552, 86)], 27, 15, **r)
    m.une([(303, 806, 14), (304, 768, 8), (308, 720, 10), (314, 664, 16), (322, 608, 24), (322, 560, 18), (310, 518, -12)], 32, 17, **r)
    return m.masse()


def franges():
    """Devant : des mèches larges qui partent de l'arrière du crâne et se couchent sur le front, en pointe sur les yeux, puis d'autres qui longent les joues."""
    m = Meches(40)
    tete = bvh(visage(), (calotte()[0][:, :3], calotte()[1]))
    r = dict(racine=.05, ventre=.5, bout=1.05, nait=1.35, sur=tete)
    front = dict(r, colle=(2, 3))
    m.deux([(322, 702, 50), (335, 768, 22), (347, 820, 46), (355, 846, 86), (357, 850, 126), (345, 852, 164)], 27, 12, marge=(7, 3), **front)
    m.une([(306, 700, 50), (306, 765, 20), (310, 825, 45), (315, 855, 90), (315, 858, 130), (303, 856, 168)], 28, 14, marge=(11, 4), **front)
    m.deux([(336, 706, 54), (362, 756, 29), (380, 794, 53), (388, 814, 84), (386, 824, 113), (374, 834, 146)], 27, 14, marge=(10, 5), **front)
    # les côtés : elles longent les joues, puis tombent droit
    m.deux([(344, 712, 58), (384, 756, 36), (404, 790, 66), (410, 806, 112), (408, 812, 166), (397, 822, 218)], 23, 12, marge=(7, 5), colle=(.75, 1.1), **r)
    m.deux([(350, 722, 64), (398, 746, 56), (412, 758, 106), (414, 768, 170), (409, 784, 236), (394, 812, 296)], 23, 14, marge=(11, 8), colle=(.55, .85), **r)
    # la nuque : le bas du crâne finit en pointes
    m.deux([(392, 742, 128), (400, 738, 176), (399, 730, 222), (388, 716, 266)], 19, 11)
    m.deux([(376, 706, 140), (384, 698, 190), (383, 690, 236), (370, 680, 280)], 20, 12)
    return m.masse()


# ------------------------------------------------------------------ le visage
def visage():
    t = tube([anneau(k, tour(40), 2.15) for k in adoucir(adoucir([
        sym(8, 262, 834, 261, 800, 252), sym(28, 249, 846, 250, 768, 236), sym(50, 226, 852, 226, 730, 212), sym(68, 196, 853, 196, 694, 188), sym(75, 160, 851, 160, 675, 160),
        sym(72, 124, 844, 124, 679, 130), sym(57, 95, 827, 95, 700, 102), sym(32, 77, 798, 77, 735, 82), sym(9, 71, 776, 71, 760, 72)], .25), .25)], (True, True))
    return t


def oeil():
    """La lame blanche du dessin, posée sur le visage : elle en fait le tour jusqu'à la tempe."""
    dessus = courbe([(375, 112), (368, 136), (356, 158), (339, 181), (321, 197)], 8)
    dessous = courbe([(321, 197), (328, 205), (342, 208), (357, 202), (368, 185), (376, 160), (379, 136), (375, 112)], 6)
    return poser(Polygon(np.vstack([dessus, dessous[1:-1]])).buffer(0), "face", bvh(visage()), 1.5, 3, bombe=3, rayon=8)


# ------------------------------------------------------------------ les griffes
GRIFFES = [((506, 713, 510), (533, 715, 556), 16, 15), ((506, 701, 510), (538, 699, 554), 15, 15),
           ((534, 719, 556), (543, 720, 585), 9.5, 8.5), ((543, 720, 585), (538, 723, 624), 8.5, 1.4), ((540, 705, 558), (552, 704, 592), 10, 9), ((552, 704, 592), (548, 703, 640), 9, 1.4),
           ((543, 690, 552), (556, 686, 580), 9, 8), ((556, 686, 580), (554, 683, 618), 8, 1.4), ((502, 721, 528), (505, 733, 560), 10, 9), ((505, 733, 560), (498, 743, 594), 9, 1.4)]


def griffes():
    """La même main, plus grande, dont chaque doigt finit en griffe."""
    pas = 1.4
    axes = [np.arange(*b, pas) for b in ((474, 584), (662, 762), (488, 652))]
    G = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    champ = 0
    for a, b, ra, rb in GRIFFES:
        a, b = np.array(a, float), np.array(b, float)
        t = np.clip(((G - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        champ = champ + np.exp(-(np.linalg.norm(G - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)) / 1.3)
    v, f, *_ = marching_cubes(-np.log(champ), 0, spacing=(pas,) * 3)
    return v + [ax[0] for ax in axes], [tuple(t) for t in f]


# ------------------------------------------------------------------ le tissu déchiré
def dents(longueurs, creux, n=8):
    """Le bord d'un tissu déchiré, tout autour : des pointes inégales. Rend l'angle et la longueur de chaque colonne."""
    a, l = [], []
    k = len(longueurs)
    for i, long in enumerate(longueurs):
        for t in np.linspace(0, 1, n, endpoint=False):
            pointe = 1 - abs(t - .56) / (.56 if t < .56 else .44)
            a.append(2 * math.pi * (i + t) / k)
            l.append(creux + (long - creux) * pointe ** 1.25)
    return np.array(a), np.array(l)


def tissu(place, longueurs, creux, rangs=6):
    """`place(angle, avance, part)` : où est le tissu, à cette distance du départ. Deux faces, la seconde un peu plus près du corps."""
    a, l = dents(longueurs, creux)
    faces = []
    for retrait in (0, 2.2):
        faces.append(tube([place(a, l * t, t, retrait) for t in np.linspace(0, 1, rangs)]))
    return faces


def poignet():
    axe, dehors, avant = np.array([.42, 0, .907]), np.array([.907, 0, -.42]), np.array([0, 1., 0])

    def place(a, s, t, retrait):
        r = 1 + .32 * t ** 1.4
        c = np.array([491, 710, 503.0]) + np.outer(s - 8, axe)
        return c + np.outer(np.cos(a) * (27 * r - retrait), dehors) + np.outer(np.sin(a) * (33 * r - retrait), avant)
    return tissu(place, (34, 52, 30, 44, 56, 28, 46, 38), 14)


def ourlet():
    """Le bas de son sweat : court devant, pour laisser voir la boucle, puis de plus en plus long derrière."""
    n = 15
    longs = []
    for i in range(n):
        de_face = abs((360 * (i + .5) / n - 90 + 180) % 360 - 180)           # 0 : devant, 180 : derrière
        longs.append(20 + 74 * float(degre(de_face, 30, 150)) + (12 if i % 2 else -6) * float(degre(de_face, 30, 60)))

    def place(a, s, t, retrait):
        c, k = corps.superellipse(a, 2.6)
        r = 1 + .0026 * s
        return np.stack([310 + (93 * r - retrait) * c, 776 + (79 * r - retrait) * k, 484 + s - 6 * (k > 0) * k], -1)
    return tissu(place, longs, 14)


# ------------------------------------------------------------------ son squelette
def os_long(a, b, r, tete):
    """Un os de dessin animé : une tige et deux boules à chaque bout."""
    a, b = np.array(a, float), np.array(b, float)
    u = (b - a) / np.linalg.norm(b - a)
    p = np.array([-u[1], u[0]])
    boules = [Point(*(c + s * p * tete * .72)).buffer(tete) for c in (a, b) for s in (-1, 1)]
    return unary_union([LineString([a, b]).buffer(r), *boules]).buffer(2).buffer(-4).buffer(2)


def cote(pts, large, bout):
    """Une côte : épaisse près de la colonne, fine au bout."""
    c = courbe(pts, 8)
    s = np.linspace(0, 1, len(c))
    return unary_union([LineString([c[i], c[i + 1]]).buffer(large + (bout - large) * s[i]) for i in range(len(c) - 1)])


def dos_de(forme):
    """D'un motif de face à la place qu'il a sur la vue de dos."""
    return transform(lambda x, y: (1539 - np.asarray(x), y), forme)


def squelette(piece):
    torse = bvh(corps.torse())
    bras = bvh(corps.manche())
    jambes = bvh(double(corps.pantalon()))
    sternum = unary_union([cote([(310, 316), (310, 346), (310, 376)], 6, 4.5), Point(310, 316).buffer(8)])
    cotes = [cote([(314, y), (336, y - 4), (358, y + 2), (374, y + 14), (381, y + 27)], 5, 3) for y in (320, 337, 354, 371)]
    devant = unary_union([sternum, *cotes, *[transform(lambda x, y: (620 - np.asarray(x), y), c) for c in cotes]]).buffer(1.5).buffer(-1.5)
    colonne = [unary_union([Point(1229, y).buffer(7), LineString([(1217, y + 2), (1241, y + 2)]).buffer(4)]).buffer(1.5).buffer(-1.5) for y in range(330, 480, 18)]
    cotes = [cote([(1238, y), (1258, y - 5), (1280, y), (1296, y + 12), (1303, y + 26)], 5, 3) for y in (336, 354, 372, 390)]
    derriere = [*colonne, *cotes, *[transform(lambda x, y: (2458 - np.asarray(x), y), c) for c in cotes]]
    piece("Os_torse", fusion(poser(devant, "face", torse, 2.4, 4), *[poser(f, "dos", torse, 2.4, 4) for f in derriere]), "Os", "tronc_bras", FORME, dessin=True)
    membres = [os_long((405, 326), (447, 396), 6, 8.5), os_long((449, 430), (478, 482), 4.5, 6.5), os_long((473, 414), (501, 466), 4.5, 6.5)]
    piece("Os_bras", double(fusion(*[poser(m, "face", bras, 2.4, 4) for m in membres], *[poser(dos_de(m), "dos", bras, 2.4, 4) for m in membres])), "Os", "bras", FORME, dessin=True)
    motif = json.loads(Path(__file__).with_name("os_pantalon.json").read_text())
    jambe = [dos_de(Polygon(motif[k][0], motif[k][1:]).buffer(0)) for k in ("femur", "tibia")]
    piece("Os_jambes", double(fusion(*[poser(m, "dos", jambes, 2.4, 4) for m in jambe])), "Os", "jambes", FORME, dessin=True)
    main = bvh(griffes())
    doigts = [((717, 528), (720, 552)), ((705, 526), (705, 554)), ((694, 526), (690, 549)), ((721, 563), (722, 584)), ((704, 566), (704, 592)), ((687, 559), (685, 580)), ((726, 536), (734, 560))]
    piece("Os_mains", double(fusion(*[poser(LineString(d).buffer(3.6), "profil", main, 1.6, 3) for d in doigts])), "Os", "mains", FORME, dessin=True)


def tout(piece):
    piece("Crane_territoire", visage(), "Noir", "tete", FORME, angle=80)
    piece("Cou_territoire", corps.cou(), "Noir", "cou", FORME, angle=80)
    piece("Calotte", calotte(), "Criniere", "tete", FORME, angle=80)
    piece("Criniere", criniere(), "Criniere", "crin", FORME, angle=32)
    piece("Franges", franges(), "Criniere", "crin_devant", FORME, angle=32)
    piece("Yeux_territoire", double(oeil()), "Blanc", "tete", FORME, angle=60)
    piece("Griffes", griffes(), "Noir", "mains", FORME, angle=70, alleger=1500, miroir=True)
    for nom, (dehors, dedans), poids, deux in (("Poignets", poignet(), "bras", double), ("Ourlet", ourlet(), "ourlet", lambda p: p)):
        piece(nom + "_dechires", deux(dehors), "Hoodie", poids, FORME, angle=60)
        piece(nom + "_dechires_dedans", deux(dedans), "HoodieOmbre", poids, FORME, angle=60)
    squelette(piece)
