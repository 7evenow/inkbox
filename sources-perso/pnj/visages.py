"""Les visages des PNJ : une tête de la même famille que celle du premier perso, et des yeux, des sourcils, des bouches à mélanger."""
import math

import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

import construire_corps as corps
from outils import bvh, courbe, degre, disque, double, fusion, meche, poser, trait
from pieces import tete_humaine

AXE = 310


def forme(pts, n=5):
    """Un contour fermé et souple."""
    return Polygon(courbe(pts, n, True)).buffer(0)


def cil(pts, l):
    return trait(pts, l, (True, True))


# Chaque regard : le blanc, l'iris (x, y, rayon, hauteur), les traits d'encre (chemin, épaisseur), la paupière. Tout est dessiné pour l'œil gauche.
REGARDS = {
    "calme": dict(blanc=[(323, 188), (359, 188), (357, 197), (350, 204), (339, 207), (329, 204), (324, 197)], iris=(339, 191, 11.5, 11.5),
                  encre=[([(320, 188), (333, 183), (349, 183), (360, 187), (369, 190)], 7), ([(359, 186), (359, 196), (352, 206)], 4), ([(329, 205), (339, 208.5), (350, 206)], 2.2)],
                  paupiere=[(323, 178), (338, 174), (354, 177)]),
    "ouvert": dict(blanc=[(322, 190), (325, 180), (334, 173), (346, 173), (356, 180), (359, 191), (355, 202), (346, 209), (334, 209), (325, 202)], iris=(341, 191, 13, 15),
                   encre=[([(319, 188), (326, 177), (339, 171), (353, 175), (362, 186), (369, 187)], 6.6), ([(330, 208), (340, 211.5), (351, 208)], 2.2)],
                   paupiere=[(327, 168), (340, 164), (353, 168)]),
    "amande": dict(blanc=[(321, 196), (328, 185), (341, 179), (354, 182), (363, 189), (357, 200), (345, 206), (331, 204)], iris=(342, 192, 12, 13),
                   encre=[([(317, 197), (326, 185), (340, 178), (355, 181), (365, 187), (373, 181)], 6.6), ([(358, 182), (367, 180), (373, 173)], 3.4), ([(332, 205), (344, 208.5), (356, 202)], 2)],
                   paupiere=[(326, 177), (340, 171), (355, 174)]),
    "severe": dict(blanc=[(321, 193), (336, 190), (351, 184), (361, 184), (358, 196), (347, 204), (331, 203)], iris=(343, 192, 11, 11),
                   encre=[([(318, 194), (335, 188), (351, 181), (364, 180), (371, 183)], 7.4), ([(331, 204.5), (346, 206.5), (357, 199)], 2.2)],
                   paupiere=[(325, 184), (338, 179), (352, 173)]),
    "las": dict(blanc=[(323, 192), (358, 193), (353, 202), (341, 206), (329, 203)], iris=(340, 193, 11, 11),
                encre=[([(320, 193), (339, 190), (358, 192), (367, 198)], 6), ([(330, 204.5), (341, 207.5), (353, 204)], 2), ([(330, 214), (341, 217), (352, 214)], 1.8)],
                paupiere=[(322, 182), (339, 178), (358, 183)]),
}
SOURCILS = {"fins": ([(319, 164), (334, 158), (356, 163)], 5), "epais": ([(317, 164), (336, 157), (360, 163)], 10), "fronces": ([(317, 170), (334, 163), (358, 157)], 8), "hauts": ([(320, 157), (337, 149), (357, 157)], 6)}
BOUCHES = {"neutre": [[(302, 235), (310, 233.6), (318, 235)]], "sourire": [[(299, 231), (304, 235.5), (310, 237), (316, 235.5), (321, 231)]], "moue": [[(301, 236.5), (310, 232.6), (319, 236.5)]],
           "coin": [[(301, 235), (310, 236), (317, 234), (322, 229.5)]]}


def tout(piece):
    tete = tete_humaine()
    b = bvh(tete)
    piece("Tete", tete, "Peau", "tete", angle=80, alleger=1500)
    piece("Cou", corps.cou(), "Peau", "cou", angle=80)
    oreille = poser(disque(748, 196, 16, 25, 18), "profil", b, 1, 6, bombe=9, rayon=9)
    piece("Oreilles", double(oreille), "Peau", "tete", "oreilles", angle=80)
    bo = bvh(oreille)
    piece("Dessin_oreilles", double(fusion(poser(trait([(740, 190), (746, 183), (754, 188)], 2), "profil", bo, 1, 4), poser(trait([(753, 190), (747, 198), (757, 209)], 2), "profil", bo, 1, 4))), "TraitCheveux", "tete", "oreilles", dessin=True)

    def deux(nom, matiere, regard, h, *formes):
        piece(f"Dessin_{regard}_{nom}", double(fusion(*[poser(f, "face", b, h, 4) for f in formes])), matiere, "tete", regard, dessin=True)

    for nom, r in REGARDS.items():
        blanc = forme(r["blanc"])
        x, y, rx, ry = r["iris"]
        deux("blanc", "Blanc", nom, 1.0, blanc)
        deux("tour", "Trait", nom, 1.4, disque(x, y, rx + 1.8, ry + 1.8).intersection(blanc))
        deux("iris", "Iris", nom, 1.8, disque(x, y, rx, ry).intersection(blanc))
        deux("fonce", "IrisFonce", nom, 2.2, disque(x, y - ry * .55, rx, ry * .75).intersection(disque(x, y, rx, ry)).intersection(blanc))
        deux("pupille", "Trait", nom, 2.5, disque(x, y, rx * .36, ry * .42, 12).intersection(blanc))
        deux("reflet", "Blanc", nom, 2.8, disque(x + rx * .36, y - ry * .1, 2.7, 3.2, 12))
        deux("encre", "Trait", nom, 3.2, unary_union([cil(*e) for e in r["encre"]]))
        deux("paupiere", "PeauOmbre", nom, 1.0, trait(r["paupiere"], 1.8))
    # Des yeux qui sourient, fermés.
    deux("encre", "Trait", "rieur", 2.0, unary_union([cil([(321, 197), (330, 188), (341, 185), (352, 188), (362, 197)], 5.4), cil([(355, 190), (365, 190)], 2.6)]))

    for nom, (pts, l) in SOURCILS.items():
        arc = trait(pts, l, (False, True))
        piece(f"Dessin_{nom}_bord", double(poser(arc.buffer(1.1), "face", b, 1.2, 5)), "TraitCheveux", "tete", nom, dessin=True)
        piece(f"Dessin_{nom}", double(poser(arc, "face", b, 1.8, 5)), "Cheveux", "tete", nom, dessin=True)
    for nom, traits in BOUCHES.items():
        piece(f"Dessin_{nom}", fusion(*[poser(trait(t, 2.2), "face", b, 1.3, 4) for t in traits]), "TraitPeau", "tete", nom, dessin=True)
    # Ce qui donne un âge ou une humeur.
    piece("Dessin_rousseur", double(fusion(*[poser(disque(x, y, 1.7, n=8), "face", b, 1.2, 4) for x, y in ((330, 217), (338, 220), (346, 216), (335, 225), (343, 225))])), "PeauOmbre", "tete", "rousseur", dessin=True)
    piece("Dessin_rides", double(fusion(*[poser(trait(t, 1.7), "face", b, 1.2, 4) for t in ([(326, 222), (333, 229), (335, 238)], [(362, 205), (368, 207)], [(361, 209), (366, 213)])])), "TraitPeau", "tete", "rides", dessin=True)
    piece("Dessin_joues", double(poser(disque(350, 219, 9, 4.6, 14), "face", b, 1.1, 5)), "PeauOmbre", "tete", "joues", dessin=True)

    barbes(piece, tete, b)
    lunettes(piece, b)


def barbes(piece, tete, b):
    v, f = tete
    w = v.copy()
    bas = degre(w[:, 2], 196, 240)
    for k, c in ((0, 310), (1, 765)):
        w[:, k] = c + (w[:, k] - c) * (1.035 + .05 * bas)
    w[:, 2] += 7 * bas
    az = np.abs(np.degrees(np.arctan2(w[:, 0] - 310, w[:, 1] - 765)))
    haut = np.interp(az, [0, 11, 13, 24, 45, 70, 88], [243, 243, 226, 222, 213, 186, 168])
    dedans = (w[:, 2] > haut) & (az < 92)
    piece("Barbe", (w, [q for q in f if all(dedans[i] for i in q)]), "Cheveux", "tete", "barbe", angle=80, alleger=420)
    w = v.copy()
    for k, c in ((0, 310), (1, 765)):
        w[:, k] = c + (w[:, k] - c) * 1.07
    haut = np.interp(az, [0, 14, 40, 78], [205, 209, 207, 200])
    dedans = (w[:, 2] > haut) & (w[:, 2] < 256) & (az < 82)
    piece("Masque", (w, [q for q in f if all(dedans[i] for i in q)]), "Masque", "tete", "masque", angle=80, alleger=300)
    cordon = lambda y0, y1: meche(courbe([(368, 806, y0), (381, 778, (y0 + y1) / 2), (377, 744, y1)], 3), 1.7, 1.7, (1, 0, 0), 5)
    piece("Cordons_masque", double(fusion(cordon(209, 186), cordon(238, 212))), "Masque", "tete", "masque")
    piece("Moustache", double(poser(forme([(310, 224), (322, 221), (334, 227), (341, 235), (328, 233), (316, 231), (310, 231)]), "face", b, 1, 5, bombe=5, rayon=5)), "Cheveux", "tete", "moustache", angle=80)


def lunettes(piece, b):
    def devant(x, y):
        return 846 - .0062 * (x - 310) ** 2 - .02 * abs(y - 190)

    def monture(contour, r):
        c = courbe(contour, 5, True)
        c = np.vstack([c, c[:2]])
        p = np.array([(x, devant(x, y), y) for x, y in c])
        verre = double(poser(Polygon(c[:-2]).buffer(-.5), "face", None, 0, 9, fond=lambda x, y: (x, devant(x, y) - 1.5, y)))
        pont = np.array([(310 + x, devant(310 + x, 186) + 1, 186 - 3 * (1 - (x / 11) ** 2)) for x in np.linspace(-11, 11, 5)])
        bord = max(contour, key=lambda q: q[0])
        branche = np.array([(bord[0] - 1, devant(*bord), bord[1] - 3), (381, 800, 186), (380, 756, 185), (376, 742, 193)])
        return fusion(double(meche(p, r, r, (0, 1, 0), 6)), meche(pont, r * .8, r * .8, (0, 1, 0), 6), double(meche(courbe(branche, 3), r * .8, r * .8, (1, 0, 0), 6))), verre
    rond = [(340 + 23 * math.cos(a), 192 + 22 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 10, endpoint=False)]
    carre = [(320, 176), (341, 174), (364, 177), (365, 190), (360, 206), (340, 209), (323, 205), (319, 190)]
    for nom, contour, r in (("rondes", rond, 2.3), ("carrees", carre, 3.1)):
        m, _ = monture(contour, r)
        piece(f"Lunettes_{nom}", m, "Metal" if nom == "rondes" else "Monture", "tete", nom, angle=70, alleger=560)
    m, verre = monture(carre, 2.8)
    piece("Lunettes_solaires", m, "Monture", "tete", "solaires", angle=70, alleger=560)
    piece("Verres_solaires", verre, "Verre", "tete", "solaires", angle=80)
