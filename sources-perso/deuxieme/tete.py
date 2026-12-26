"""Sa tête et son cou, d'un seul tenant, d'après son profil et sa vue de face ; ses oreilles, ses yeux rouges à moitié fermés, et un grain de beauté sous chacun."""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator
from shapely.geometry import box

from outils import disque, double, fusion, poser, trait

from formes import bvh, contour, degre, lisse, tube
from mesures import face, haut, tete as profondeur

# Du bas du cou au sommet du crâne : demi-largeur, hauteur des côtés, devant (profondeur, hauteur), derrière (profondeur, hauteur), et à quel point le devant est plat.
FORME = [(27, 300, 795, 304, 740, 296, 2), (23.5, 284, 791, 288, 743, 280, 2), (22, 272, 789.6, 275, 745, 266, 2), (22, 262, 790, 264, 745, 254, 2), (22.4, 254, 792.4, 256.6, 743, 244, 2),
         (24, 247.6, 797, 252, 739, 235, 1.95), (27.4, 242.5, 808, 251.6, 733, 226, 1.85), (33.6, 237.6, 820, 252.8, 727, 218.5, 1.78), (40.4, 233, 828.6, 253.8, 722, 212, 1.74),
         (46, 227.5, 834, 249.6, 717, 205, 1.78), (50.6, 222, 836.5, 242.6, 712, 199, 1.86), (54.4, 216.5, 838, 236, 708, 193.5, 2), (57.4, 211.5, 839, 230, 704.5, 189, 2.18),
         (59.2, 207, 839.6, 224, 701.5, 185.5, 2.35), (61.6, 203, 839.6, 218, 699.5, 182.5, 2.55), (63.4, 199, 839, 212, 698, 180, 2.7), (64.8, 195.5, 838, 206, 697, 178, 2.75),
         (65.6, 192, 836.8, 200, 696.3, 176.5, 2.8), (66, 188, 835.6, 194, 695.8, 174.5, 2.8), (66.2, 182, 834.6, 186, 695.2, 171.5, 2.8), (66, 173.5, 834.4, 176, 694.6, 167, 2.75),
         (65.4, 161, 835, 162, 694, 158, 2.6), (64, 142, 836, 142, 694.6, 141, 2.4), (62, 126, 835, 126, 696.5, 126, 2.3), (57.5, 112, 830.4, 112, 703, 112, 2.2), (50.5, 99, 823, 99, 713.5, 99, 2.2),
         (41.5, 90, 813, 90, 725, 90, 2.2), (29, 83, 799, 83, 741, 83, 2.2), (14, 78.5, 784, 78.5, 757, 78.5, 2.2), (2, 77, 772, 77, 768, 77, 2.2)]
# La ligne de son profil, relevée sur le dessin : hauteur, profondeur, et sur quelle largeur le relief s'étale. Le nez, la lèvre, la bouche, le menton.
PROFIL = np.array([(182, 835, 5), (190, 838.4, 5), (195, 842, 5), (200, 846, 5.4), (205, 850.4, 6), (208.4, 853, 6.6), (210.6, 853, 7), (214, 851.4, 7.4), (218.6, 849, 8), (222.4, 847.4, 9.4), (225.4, 847.4, 11),
                   (228, 846.6, 12), (230.6, 844.6, 12.6), (232.6, 842.7, 13), (235, 842, 13), (237.6, 841.4, 13), (240.6, 840, 13), (244, 838.8, 13), (248, 836.6, 12), (251.6, 833.4, 11), (253.4, 830, 11)])


MONTE = 2.4                                         # ses yeux sont plus hauts sur son profil que sur sa vue de face : entre les deux


def crane():
    n_front, n_dos = 46, 24
    u = np.linspace(-1, 1, n_front, endpoint=False)
    angles = np.r_[math.pi / 2 - np.sign(u) * np.abs(u) ** 1.5 * math.pi / 2, np.linspace(0, -math.pi, n_dos, endpoint=False)]        # serré devant, là où est le nez
    cles = np.array(FORME, float)
    rangs = []
    for w, ys, fd, fy, bd, by, n in lisse(cles, 88):
        c, s = np.cos(angles), np.sin(angles)
        k = np.where(s > 0, n, 2.2)
        x, d = w * np.sign(c) * np.abs(c) ** (2 / k), (fd + bd) / 2 + (fd - bd) / 2 * np.sign(s) * np.abs(s) ** (2 / k)
        rangs.append(np.stack([310 + x, d, c * c * ys + s * s * np.where(s > 0, fy, by)], -1))
    v, f = tube(rangs, (False, True))
    x, d, y = v[:, 0] - 310, v[:, 1].copy(), v[:, 2]
    # le relief du milieu : ce qui manque à la face, lisse, pour rejoindre la ligne du dessin
    lisse_ = PchipInterpolator(cles[8:22, 3][::-1], cles[8:22, 2][::-1])
    haut_, bas_ = PROFIL[0, 0], PROFIL[-1, 0]
    yy = np.clip(y, haut_, bas_)
    relief = PchipInterpolator(PROFIL[:, 0], PROFIL[:, 1])(yy) - lisse_(yy)
    large = PchipInterpolator(PROFIL[:, 0], PROFIL[:, 2])(yy)
    relief = relief * np.exp(-(np.abs(x) / large) ** 1.9) * degre(y, haut_ - 8, haut_) * degre(y, bas_ + 2.5, bas_)
    for s in (-1, 1):                                                       # le creux de l'œil, la pommette
        relief += -2 * np.exp(-((x - 32 * s) / 17) ** 2 - ((y - 191) / 13) ** 2) + 1.2 * np.exp(-((x - 34 * s) / 15) ** 2 - ((y - 215) / 9) ** 2)
    v[:, 1] += relief * degre(d, 790, 822)
    return v, f, len(angles) * 15                                           # les premières faces : son cou, jusque sous la mâchoire


def garder(v, f):
    """Ces faces-là, avec leurs seuls sommets."""
    utiles = sorted({i for q in f for i in q})
    rang = {i: k for k, i in enumerate(utiles)}
    return v[utiles], [tuple(rang[i] for i in q) for q in f]


def oreille():
    """Lue sur son profil. Elle dépasse un peu : ses cheveux passent devant et derrière."""
    p = [(715.5, 200), (717.5, 191.5), (722.5, 186.6), (729, 187), (734.5, 191.5), (737.5, 200), (737.5, 212), (737.5, 224), (735.5, 232), (731.5, 233.6), (726, 229), (720.5, 220.5), (716.6, 210)]
    return contour([(float(profondeur(d)), float(haut(y))) for d, y in p])


def tout(piece):
    v, f, cou = crane()
    b = bvh((v, f))
    piece("Tete2", garder(v, f[cou:]), "PeauBrune", "tete2", angle=80)
    piece("Cou2", garder(v, f[:cou]), "PeauBruneCou", "tete2", angle=80, meme="Tete2")       # à l'ombre de sa tête, sans trait entre les deux
    racine = lambda d, y: (310 + float(np.interp(y, [150, 180, 200, 212, 224], [62.4, 62.6, 58, 51.4, 43])), d, y)     # son lobe rejoint la mâchoire
    o = poser(oreille(), "profil", b, 2, 3, bombe=12, rayon=10, fond=racine)
    piece("Oreilles2", double(o), "PeauBrune", "tete", angle=80)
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
    centre = [ligne([(288.4, 247.9), (292, 247.4), (296, 247.5)], 1.35), ligne([(297.4, 247.5), (301.4, 247.4), (305, 247.9)], 1.35), disque(*face((296.7, 230.4)), 1.1, .94, 10)]
    piece("Dessin2_bouche", fusion(*[poser(c, "face", b, 1.3, 2.6) for c in centre]), "TraitBrun", "tete", dessin=True)
