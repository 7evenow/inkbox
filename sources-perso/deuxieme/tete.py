"""Sa tête : le visage, les oreilles, les yeux rouges à moitié fermés, un grain de beauté sous chacun."""
import numpy as np
from shapely.affinity import scale
from shapely.geometry import box

import construire_corps as corps
from construire_corps import sym
from outils import disque, double, fusion, poser, trait

from formes import bvh, contour, degre, volume
from mesures import face, haut, tete as profondeur


def crane():
    v, f = volume([sym(6, 258, 831, 257.6, 808, 254), sym(20, 250, 836, 250.5, 786, 243), sym(32, 242.5, 839, 244, 768, 233), sym(44, 231.5, 841, 234, 752, 219),
                   sym(52.5, 219, 842, 219, 735, 205), sym(58, 206, 842, 206, 717, 195), sym(61.5, 190, 842, 190, 703, 181), sym(64, 162, 841, 162, 694, 156),
                   sym(62.5, 126, 837, 126, 696, 126), sym(50, 99, 822, 99, 714, 99), sym(28, 83, 798, 83, 742, 83), sym(8, 77, 776, 77, 762, 77)], 46, 72, 2.2, (True, True))
    x, d, y = v[:, 0] - 310, v[:, 1].copy(), v[:, 2]
    devant = degre(d, 796, 830)
    bosse = lambda h, x0, sx, y0, s1, s2: h * np.exp(-((x - x0) / sx) ** 2) * np.exp(-((y - y0) / np.where(y < y0, s1, s2)) ** 2)
    relief = bosse(11.5, 0, 7, 209.5, 13, 5) + bosse(3.2, 0, 13, 232.5, 5, 4) - bosse(1.4, 0, 12, 238.6, 2.6, 2.6) + bosse(2.4, 0, 13, 247, 6, 6)
    for s in (-1, 1):
        relief += bosse(-3.6, 33 * s, 16, 190, 13, 12) + bosse(1.6, 33 * s, 14, 217, 10, 10)
    v[:, 1] += relief * devant
    return v, f


def oreille():
    """Lue sur son profil. Elle dépasse un peu : ses cheveux passent devant et derrière."""
    p = [(715.5, 200), (717.5, 191.5), (722.5, 186.6), (729, 187), (734.5, 191.5), (737.5, 200), (737.5, 212), (737.5, 224), (735.5, 232), (731.5, 233.6), (726, 229), (720.5, 220.5), (716.6, 210)]
    return contour([(float(profondeur(d)), float(haut(y))) for d, y in p])


def tout(piece):
    t = crane()
    b = bvh(t)
    piece("Tete2", t, "PeauBrune", "tete", angle=80)
    piece("Cou2", corps.cou(), "PeauBrune", "cou", angle=80)
    racine = lambda d, y: (310 + float(np.interp(y, [150, 180, 200, 212, 224], [62, 59.6, 56, 52, 45])), d, y)     # son lobe rejoint la mâchoire
    o = poser(oreille(), "profil", b, 2, 3, bombe=12, rayon=10, fond=racine)
    piece("Oreilles2", double(o), "PeauBrune", "tete", angle=80)
    bo = bvh(o)
    plis = [[(720.6, 202), (722.4, 197.6), (727, 196.6), (731.4, 200.6)], [(734.6, 203.4), (729.4, 208), (728.6, 214.6), (731.6, 219.4), (735, 221.4)]]
    piece("Dessin2_oreilles", double(fusion(*[poser(trait([(float(profondeur(d)), float(haut(y))) for d, y in p], 2.2), "profil", bo, 1, 3) for p in plis])), "TraitBrun", "tete", dessin=True)

    def deux(nom, matiere, h, *formes):
        """Un motif de son œil gauche, à droite du dessin, et son reflet de l'autre côté."""
        piece("Dessin2_" + nom, double(fusion(*[poser(f, "face", b, h, 2.6) for f in formes])), matiere, "tete", dessin=True)
    m = lambda pts: contour([(*face(p[:2]), *p[2:]) for p in pts])
    rond = lambda x, y, rx, ry=None, n=28: disque(*face((x, y)), rx * 1.0464, (ry or rx) * 1.0464, n)
    ligne = lambda pts, l, bouts=(True, True): trait([tuple(face(p)) for p in pts], l, bouts)

    joue = rond(336, 229.5, 11, 5.6)
    deux("joues", "PeauBruneRose", .8, joue)
    blanc = m([(312.4, 207.5, 1), (313.2, 211.5), (315.6, 215.2), (319.2, 218.4), (324, 220), (329.5, 220.4), (334.5, 219.7), (339.2, 217.4), (343.4, 214.4), (346.8, 211.2), (348, 207.5),
               (348.4, 204, 1), (346.5, 200.2), (343, 198), (338, 196.5), (330, 196.5), (322, 198.5), (316.5, 203)])
    deux("oeil_blanc", "Blanc", 1.0, blanc)
    tour = rond(328.9, 203, 12.2)
    iris = rond(328.9, 203, 10.7)
    deux("oeil_tour", "Trait", 1.4, tour.intersection(blanc))
    deux("oeil_iris", "IrisRouge", 1.8, iris.intersection(blanc))
    x0, y0 = face((300, 180))
    x1, y1 = face((360, 204.6))
    deux("oeil_fonce", "IrisRougeFonce", 2.1, iris.intersection(blanc).intersection(box(x0, y0, x1, y1)))
    deux("oeil_clair", "IrisRougeClair", 2.3, rond(327.6, 210.6, 5.4, 3.3).intersection(iris))
    deux("oeil_pupille", "Trait", 2.6, rond(327.9, 202.6, 3.3, 4.7).intersection(blanc))
    deux("oeil_reflet", "Blanc", 2.9, rond(331.4, 200.9, 1.6, 1.8, 14))
    deux("oeil_cils", "Trait", 3.2,
         m([(311, 208.8, 1), (313.4, 204), (317, 199.8), (321, 196.8), (325, 194.7), (329.5, 193.3), (334, 192.6), (339, 192.9), (343, 194.2), (347, 195.9), (351, 197.6), (356, 199.8, 1),
            (352.8, 201.7), (351.4, 204), (349.8, 207), (347.2, 210, 1), (348.1, 206.5), (347.9, 203.4), (346, 201), (342.5, 199.3), (338, 198.7), (332, 198.8), (326.5, 199.6), (322, 201.1), (318.3, 203.2), (315, 205.4)]),
         ligne([(320.8, 220), (328, 221.3), (335.6, 220)], 1.9), ligne([(336.8, 219), (340.8, 216.2)], 1.7))
    deux("paupieres", "TraitBrun", 1.4, ligne([(314, 197.4), (318, 195.2), (323.5, 192.4), (328.9, 191)], 1.9))
    sourcil = m([(317, 181.4, 1), (321, 178.4), (327, 177.2), (333, 178), (338, 180.2), (342.4, 183.4, 1), (336, 182.2), (329, 180.8), (323, 180.9)])
    deux("sourcils_bord", "TraitBrun", 1.2, sourcil.buffer(1.1))
    deux("sourcils", "Sable", 1.7, sourcil)
    deux("grains", "Trait", 1.4, rond(327.6, 227.4, 1.6, 1.9, 14))
    centre = [ligne([(289.8, 247.7), (293, 247.4), (296, 247.5)], 1.35), ligne([(297.4, 247.5), (300.4, 247.4), (303.8, 247.7)], 1.35), scale(rond(296.7, 230.4, .9, .9, 10), 1.2, 1)]
    piece("Dessin2_bouche", fusion(*[poser(c, "face", b, 1.3, 2.6) for c in centre]), "TraitBrun", "tete", dessin=True)
