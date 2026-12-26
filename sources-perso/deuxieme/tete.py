"""Sa tête et son cou, d'un seul tenant, d'après son profil et sa vue de face ; ses oreilles, ses yeux rouges à moitié fermés, et un grain de beauté sous chacun."""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator
from shapely.geometry import box

from outils import disque, double, fusion, poser, trait

from formes import bvh, contour, degre, lisse, tube
from mesures import face, haut, tete as profondeur

# Sa tête, tranche par tranche, du sommet du crâne au menton. Pour chaque hauteur : sa demi-largeur (vue de face), sa profondeur devant, sans le nez ni les lèvres (vue de profil),
# la profondeur où elle est la plus large, et jusqu'où elle va de trois quarts : c'est cette dernière mesure qui lui fait des joues rondes.
TRANCHES = np.array([(77, 2, 772, 770, 2.7), (78.5, 14, 784, 770.5, 15.1), (83, 29, 799, 770, 29.8), (90, 41.5, 813, 769, 43.2), (99, 50.5, 823, 768, 53.6), (112, 57.5, 830.4, 766.7, 61.2), (126, 62, 835, 765.8, 66.6), (142, 64, 836, 765.3, 69),
                     (161, 65.4, 835, 764.5, 71.2), (175, 66, 834.5, 764.5, 72.9), (188, 66, 835, 765.5, 74), (194, 65.2, 835.6, 765.5, 74.2), (200, 63.4, 836.8, 764.6, 74), (206, 60.3, 838, 760.6, 73.3), (212, 57, 839, 752.2, 72),
                     (218, 53.5, 839.6, 750.6, 70), (222, 51, 839.6, 752.6, 68.2), (228, 47.3, 839.2, 757.8, 64.9), (234.4, 41.8, 838.3, 766, 60.6), (237.6, 38.3, 837.8, 771.5, 58.4), (240.7, 34.2, 837.2, 778, 56), (243.8, 29.4, 836.4, 785.5, 53.2),
                     (247, 23, 835.4, 795, 50), (249, 17.6, 834.4, 803.5, 47.6), (250.6, 12, 832.8, 816.5, 45), (251.8, 6.4, 831, 824.5, 41.4), (252.4, .6, 829.4, 828.8, 35.6)])
COIN, MENTON = 218, 252.4                           # au-dessous du lobe, le visage s'arrête sur l'arête de sa mâchoire : un seul trait, du lobe au menton
# Derrière, pour chaque hauteur des côtés : la profondeur, et de combien la tranche descend vers la nuque.
DERRIERE = np.array([(77, 768, 0), (78.5, 757, 0), (83, 741, 0), (90, 725, 0), (99, 713.5, 0), (112, 703, 0), (126, 696.5, 0), (142, 694.6, -1), (161, 694, -3), (175, 694.7, -7), (188, 695.8, -13.5), (199, 698, -19), (207, 701.5, -21.5), (218, 706, -18)])
# Du bas du cou à la mâchoire : demi-largeur, hauteur des côtés, devant (profondeur, hauteur), derrière (profondeur, hauteur).
COU = [(27, 300, 795, 304, 740, 296), (23.5, 284, 791, 288, 743, 280), (22, 272, 789.6, 275, 745, 266), (22, 262, 790, 264, 745, 254), (22.4, 250, 792, 256, 743, 238), (24, 234.5, 796, 246.3, 739, 214)]
# La ligne de son profil, relevée sur le dessin : hauteur, profondeur, et sur quelle largeur le relief s'étale. Le nez, la lèvre, la bouche, le menton.
PROFIL = np.array([(182, 835, 5), (190, 838.4, 5), (195, 842, 5), (200, 846, 5.4), (205, 850.4, 6), (208.4, 853, 6.6), (210.6, 853, 7), (214, 851.4, 7.4), (218.6, 849, 8), (222.4, 847.4, 9.4), (225.4, 847.4, 11),
                   (228, 846.6, 12), (230.6, 844.6, 12.6), (232.6, 842.7, 13), (235, 842, 13), (237.6, 841.4, 13), (240.6, 840, 13), (244, 838.8, 13), (248, 836.3, 12), (250.4, 834.3, 11), (251.8, 831.6, 10), (252.4, 829.4, 10)])


MONTE = 2.4                                         # ses yeux sont plus hauts sur son profil que sur sa vue de face : entre les deux


def rondeur(large, long, milieu, vise, vue=math.radians(35)):
    """À quel point une tranche est ronde ou carrée, pour qu'elle aille juste jusque-là de trois quarts."""
    a, b = np.full(len(large), 1.05), np.full(len(large), 14.0)
    for _ in range(40):
        n = (a + b) / 2
        q = n / (n - 1)
        va = (milieu - 768) * math.sin(vue) + ((large * math.cos(vue)) ** q + (long * math.sin(vue)) ** q) ** (1 / q)
        a, b = np.where(va < vise, n, a), np.where(va < vise, b, n)
    return (a + b) / 2


def visage():
    """Rend sa forme, le creux derrière ses oreilles, la ligne de sa mâchoire (d'un lobe à l'autre, par le menton) et le bas de sa nuque."""
    y = np.r_[np.linspace(77, 90, 6)[:-1], np.linspace(90, 182, 15)[:-1], np.linspace(182, COIN, 22)[:-1], COIN + (MENTON - COIN) * (1 - (1 - np.linspace(0, 1, 23)) ** 1.6)]
    coin = int(np.argmin(np.abs(y - COIN)))
    large, devant, milieu, trois_quarts = PchipInterpolator(TRANCHES[:, 0], TRANCHES[:, 1:])(y).T
    n = rondeur(large, devant - milieu, milieu, trois_quarts)[:, None]
    u = np.linspace(-1, 1, 47)
    a = np.sign(u) * np.abs(u) ** 1.35 * math.pi / 2                        # serré au milieu, là où est le nez
    s, c = np.abs(np.sin(a)), np.abs(np.cos(a))
    r = (s ** n + c ** n) ** (-1 / n)
    x, d = large[:, None] * np.sign(a) * r * s, milieu[:, None] + (devant - milieu)[:, None] * r * c
    yy = np.repeat(y[:, None], len(u), 1)
    # le relief du milieu : ce qui manque à ces tranches lisses pour rejoindre la ligne du dessin
    vers = np.clip(y, PROFIL[0, 0], MENTON)
    relief = (PchipInterpolator(PROFIL[:, 0], PROFIL[:, 1])(vers) - devant)[:, None] * np.exp(-(np.abs(x) / PchipInterpolator(PROFIL[:, 0], PROFIL[:, 2])(vers)[:, None]) ** 1.9) * degre(yy, 174, 182)
    for cote in (-1, 1):                                                    # le creux de l'œil
        relief += -2 * np.exp(-((x - 32 * cote) / 17) ** 2 - ((yy - 191) / 13) ** 2)
    d = d + relief * degre(d, 790, 822)
    # derrière, jusqu'à la nuque
    b = np.linspace(0, math.pi, 22)[1:-1]
    s, c = np.sin(b), np.cos(b)
    r = (np.abs(s) ** 2.2 + np.abs(c) ** 2.2) ** (-1 / 2.2)
    fond, chute = PchipInterpolator(DERRIERE[:, 0], DERRIERE[:, 1:])(y[:coin + 1]).T
    h = slice(0, coin + 1)
    dos = np.stack([large[h, None] * r * c, milieu[h, None] - (milieu[h] - fond)[:, None] * r * s, y[h, None] + chute[:, None] * s * s], -1)
    vers_le_cou = .6 * degre(y[h], 190, COIN)[:, None] * s ** .6             # sous ses cheveux, la nuque rentre vers le cou
    for axe, but in ((0, 24 * c), (1, 767 - 28 * s)):
        dos[..., axe] += (but - dos[..., axe]) * vers_le_cou
    face_ = np.stack([x, d, yy], -1)
    m, k = len(u), len(b)
    v, f, creux = [], [], []
    debut = []
    for i in range(len(y)):
        debut.append(len(v))
        v += [*face_[i], *(dos[i] if i <= coin else [])]
    for i in range(len(y) - 1):
        tour_ = m + k if i < coin else m
        for j in range(tour_ if i < coin else m - 1):
            p, q = j, (j + 1) % tour_
            coins = (debut[i] + p, debut[i] + q, debut[i + 1] + q, debut[i + 1] + p)
            (creux if i < coin and y[i] > 182 and j >= m - 1 + (y[i] < 210) and j < m + k - (y[i] < 210) else f).append(coins)
    v = np.array(v) + (310, 0, 0)
    ligne = np.vstack([face_[coin:, -1], face_[coin:-1, 0][::-1]]) + (310, 0, 0)
    return garder(v, f), garder(v, creux), ligne, dos[coin] + (310, 0, 0)


def garder(v, f):
    """Ces faces-là, avec leurs seuls sommets."""
    utiles = sorted({i for q in f for i in q})
    rang = {i: k for k, i in enumerate(utiles)}
    return v[utiles], [tuple(rang[i] for i in q) for q in f]


def cou(ligne, nuque):
    """Il monte se coudre à l'arête de sa mâchoire et à sa nuque : le dessous de son menton est plat."""
    n = len(nuque) + 1
    a = np.r_[np.linspace(0, math.pi, 27)[:-1], np.linspace(math.pi, 2 * math.pi, n + 1)[:-1]]
    c, s = np.cos(a), np.sin(a)
    rangs = [np.stack([310 + w * c, (fd + bd) / 2 + (fd - bd) / 2 * s, c * c * ys + s * s * np.where(s > 0, fy, by)], -1) for w, ys, fd, fy, bd, by in lisse(COU, 15)]
    pas = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ligne, axis=0), axis=1))]
    bord = np.stack([np.interp(np.linspace(0, 1, 27), pas / pas[-1], ligne[:, i]) for i in range(3)], -1)
    bord[1:-1] += (np.array([310, 772, 238]) - bord[1:-1]) * .02            # à peine en retrait : c'est l'arête du visage qui se voit
    bord = np.vstack([bord, nuque[::-1]])
    haut_ = rangs[-1]
    return tube(rangs + [haut_ + (bord - haut_) * t - np.outer(1.4 * np.clip(s, 0, 1) + 9 * np.clip(-s, 0, 1) ** .5, (0, 0, math.sin(math.pi * t))) for t in (.25, .5, .75, 1)])


def oreille():
    """Lue sur son profil. Elle dépasse un peu : ses cheveux passent devant et derrière."""
    p = [(715.5, 200), (717.5, 191.5), (722.5, 186.6), (729, 187), (734.5, 191.5), (737.5, 200), (737.5, 212), (737.5, 224), (735.5, 232), (731.5, 233.6), (726, 229), (720.5, 220.5), (716.6, 210)]
    return contour([(float(profondeur(d)), float(haut(y))) for d, y in p])


def tout(piece):
    forme, creux, ligne, nuque = visage()
    b = bvh(forme)
    piece("Tete2", forme, "PeauBrune", "tete2", angle=80)
    piece("Cou2", fusion(cou(ligne, nuque), creux), "PeauBruneCou", "tete2", angle=80, souder=True)        # à l'ombre de sa tête ; le trait entre les deux dessine sa mâchoire sous tous les angles
    racine = lambda d, y: (310 + float(np.interp(y, [150, 180, 200, 212, 224], [62.4, 62.6, 59, 55, 47])), d, y)     # son lobe rejoint la mâchoire
    o = poser(oreille(), "profil", b, 2, 3, bombe=12, rayon=10, fond=racine)
    piece("Oreilles2", double(o), "PeauBrune", "tete", angle=80, meme="Tete2")
    bo = bvh(o)
    plis = [[(720.6, 202), (722.4, 197.6), (727, 196.6), (731.4, 200.6)], [(734.6, 203.4), (729.4, 208), (728.6, 214.6), (731.6, 219.4), (735, 221.4)]]
    piece("Dessin2_oreilles", double(fusion(*[poser(trait([(float(profondeur(d)), float(haut(y))) for d, y in p], 2.2), "profil", bo, 1, 3) for p in plis])), "TraitBrun", "tete", dessin=True)

    def deux(nom, matiere, h, *formes):
        """Un motif de son œil gauche, à droite du dessin, et son reflet de l'autre côté."""
        piece("Dessin2_" + nom, double(fusion(*[poser(f, "face", b, h, 2.6) for f in formes])), matiere, "tete", dessin=True)
    leve = lambda p: tuple(face(p[:2]) - (0, MONTE))
    m = lambda pts: contour([(*leve(p), *p[2:]) for p in pts])
    rond = lambda x, y, rx, ry=None, n=28: disque(*leve((x, y)), rx * 1.0464, (ry or rx) * 1.0464, n)
    ligne = lambda pts, l, bouts=(True, True): trait([leve(p) for p in pts], l, bouts)

    blanc = m([(312.4, 207.5, 1), (313.2, 211.5), (315.6, 215.2), (319.2, 218.4), (324, 220), (329.5, 220.4), (334.5, 219.7), (339.2, 217.4), (343.4, 214.4), (346.8, 211.2), (348, 207.5),
               (348.4, 204, 1), (346.5, 200.2), (343, 198), (338, 196.5), (330, 196.5), (322, 198.5), (316.5, 203)])
    deux("oeil_blanc", "Blanc", 1.0, blanc)
    tour = rond(328.9, 203, 12.2)
    iris = rond(328.9, 203, 10.7)
    deux("oeil_tour", "Trait", 1.4, tour.intersection(blanc))
    deux("oeil_iris", "IrisRouge", 1.8, iris.intersection(blanc))
    x0, y0 = leve((300, 180))
    x1, y1 = leve((360, 204.6))
    deux("oeil_fonce", "IrisRougeFonce", 2.1, iris.intersection(blanc).intersection(box(x0, y0, x1, y1)))
    deux("oeil_clair", "IrisRougeClair", 2.3, rond(327.6, 210.6, 5.4, 3.3).intersection(iris))
    deux("oeil_pupille", "Trait", 2.6, rond(327.9, 202.6, 3.3, 4.7).intersection(blanc))
    deux("oeil_reflet", "Blanc", 2.9, rond(331.4, 200.9, 1.6, 1.8, 14))
    deux("oeil_cils", "Trait", 3.2,
         m([(311, 208.8, 1), (313.4, 204), (317, 199.8), (321, 196.8), (325, 194.7), (329.5, 193.3), (334, 192.6), (339, 192.9), (343, 194.2), (347, 195.9), (351, 197.6), (356, 199.8, 1),
            (352.8, 201.7), (351.4, 204), (349.8, 207), (347.2, 210, 1), (348.1, 206.5), (347.9, 203.4), (346, 201), (342.5, 199.3), (338, 198.7), (332, 198.8), (326.5, 199.6), (322, 201.1), (318.3, 203.2), (315, 205.4)]),
         ligne([(317.4, 217.8), (322, 220.2), (329, 221), (336, 219.6), (341, 216.4)], 1.7))
    deux("paupieres", "TraitBrun", 1.4, ligne([(314, 197.4), (318, 195.2), (323.5, 192.4), (328.9, 191)], 1.9))
    sourcil = m([(317, 181.4, 1), (321, 178.4), (327, 177.2), (333, 178), (338, 180.2), (342.4, 183.4, 1), (336, 182.2), (329, 180.8), (323, 180.9)])
    deux("sourcils_bord", "TraitBrun", 1.2, sourcil.buffer(1.1))
    deux("sourcils", "Sable", 1.7, sourcil)
    deux("grains", "Trait", 1.4, rond(327.6, 227.4, 1.6, 1.9, 14))
    ligne = lambda pts, l: trait([tuple(face(p)) for p in pts], l)
    centre = [ligne([(288.4, 247.9), (292, 247.4), (296, 247.5)], 1.35), ligne([(297.4, 247.5), (301.4, 247.4), (305, 247.9)], 1.35)]
    piece("Dessin2_bouche", fusion(*[poser(c, "face", b, 1.3, 2.6) for c in centre]), "TraitBrun", "tete", dessin=True)
