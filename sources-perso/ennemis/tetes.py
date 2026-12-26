"""Ce que les ennemis ont sur la tête : un foulard, une cagoule, une crête, des marques. Dessous, le même visage que tout le monde."""
import math

import numpy as np
from mathutils import Vector

import construire_corps as corps
from coiffures import calotte, lisiere
from outils import bvh, double, fusion, meche, poser, trait, tube
from pieces import CH, polaire, tete_humaine
from shapely.geometry import box

R = math.radians


def autour(cible, haut, bas, marge, sous=None, rangs=9, n=40):
    """Une étoffe qui suit la tête à cette `marge`, entre deux lisières. `sous(angle)` : son rayon tout en bas, là où elle n'a plus rien à suivre."""
    def rayon(az, y):
        sens = Vector((math.sin(az), math.cos(az), 0))
        la = cible.ray_cast(Vector((CH[0], CH[1], y)) + sens * 200, -sens)[0]
        return 0 if la is None else math.hypot(la[0] - CH[0], la[1] - CH[1])
    tous = []
    for k in range(rangs + 1):
        rang = []
        for j in range(n):
            deg = 360 * j / n
            d = min(deg, 360 - deg)
            y = haut(d) + (bas(d) - haut(d)) * k / rangs
            r = rayon(R(deg), y) + marge
            if sous:
                t = min(1, max(0, (y - 232) / max(1, bas(d) - 232)))
                r = max(r if y < 250 else 0, rayon(R(deg), min(y, 232)) * (1 - t) + marge + (sous(d) - marge) * t)
            rang.append(polaire(R(deg), r, y))
        tous.append(np.array(rang))
    centre = np.array([*CH, 0])
    ourlet = tous[0] - (tous[0] - centre) * (.05, .05, 0) + (0, 0, 4)
    return tube([ourlet, *tous], (False, False))


def tout(piece):
    tete = tete_humaine()
    b = bvh(tete, corps.cou())

    # Un foulard noué derrière la tête : il cache le bas du visage et tombe en pointe sur la poitrine.
    haut = lisiere((0, 204), (14, 209), (40, 208), (78, 201), (120, 204), (180, 208))
    foulard = autour(b, haut, lisiere((0, 330), (26, 306), (55, 280), (100, 270), (180, 262)), 5, lisiere((0, 76), (30, 69), (60, 58), (100, 52), (180, 50)))
    piece("Foulard", foulard, "Masque", "cou", "foulard", angle=70)
    noeud = fusion(*[meche(np.array([(310, 668, 216), (310 + 24 * s, 652, 226), (310 + 30 * s, 650, 258), (310 + 38 * s, 646, 290)]), np.array([6, 13, 15, 3]), 4, (0, 1, 0), 6) for s in (-1, 1)])
    piece("Noeud_foulard", noeud, "Masque", "tete", "foulard", angle=60)
    bf = bvh(foulard)
    plis = [[(258, 232), (276, 252), (300, 262)], [(364, 230), (346, 252), (322, 264)], [(270, 268), (292, 286), (306, 304)], [(352, 266), (330, 284), (316, 300)]]
    piece("Dessin_foulard", fusion(*[poser(trait(t, 2.6, (True, True)), "face", bf, 1.3, 5) for t in plis]), "Trait", "cou", "foulard", dessin=True, support=["Foulard"])
    # Des dents de squelette, peintes dessus.
    dents = []
    for k in range(-3, 4):
        x, creux = 310 + k * 11.5, 1.3 * k * k * .5
        dents += [box(x - 4.6, 226 - creux, x + 4.6, 238 - creux).buffer(1.6), box(x - 4.4, 243.5 - creux, x + 4.4, 254 - creux).buffer(1.6)]
    nez = [box(302.5, 210, 306.5, 218).buffer(1.4), box(313.5, 210, 317.5, 218).buffer(1.4)]
    piece("Dessin_crane", fusion(*[poser(q, "face", bf, 1.5, 4) for q in dents + nez]), "Blanc", "cou", "crane", dessin=True, support=["Foulard"])

    # Une cagoule : elle ne laisse voir que les yeux.
    front = calotte(lisiere((0, 168), (44, 168), (62, 186), (80, 194), (180, 194)), .77, creux=4)
    menton = autour(b, lisiere((0, 213), (44, 212), (62, 196), (80, 186), (180, 186)), lisiere((0, 292), (60, 284), (180, 276)), 5.5, lisiere((0, 38), (90, 33), (180, 36)))
    piece("Cagoule", fusion(front, menton), "Masque", "cou", "cagoule", angle=75)
    piece("Dessin_cagoule", fusion(*[poser(trait(t, 2.4), "face", bvh(menton), 1.3, 5) for t in ([(296, 236), (310, 239), (324, 236)], [(268, 256), (286, 264), (300, 266)])], poser(trait([(310, 76), (310, 160)], 2.2), "face", bvh(front), 1.3, 5)), "Trait", "cou", "cagoule", dessin=True, support=["Cagoule"])

    # Une crête, du front à la nuque.
    ligne = [(838, 122), (828, 92), (805, 68), (772, 57), (736, 59), (704, 76), (684, 106), (676, 142), (680, 180)]
    pointes = []
    for k, (d, y) in enumerate(ligne):
        sens = np.array([0, d - 757, (y - 138) * 1.1])
        sens /= np.linalg.norm(sens)
        long = [46, 64, 78, 86, 88, 82, 70, 54, 36][k]
        racine = np.array([310, d, y]) - sens * 16
        c = np.array([racine, racine + sens * long * .55, racine + sens * long * .95 + (0, -12, -4), racine + sens * long * 1.2 + (0, -26, -2)])
        pointes.append(meche(c, np.array([19, 21, 12, .6]), np.array([10, 9, 5, .4]), (1, 0, 0), 8))
    piece("Crete", fusion(*pointes), "Crete", "tete", "crete", angle=70)

    piece("Dessin_cicatrice", fusion(poser(trait([(327, 146), (334, 176), (341, 206), (353, 240)], 4.2), "face", b, 1.6, 4), *[poser(trait([(x - 6, y + 2), (x + 6, y - 2)], 2.2), "face", b, 1.6, 4) for x, y in ((330, 158), (345, 218), (350, 231))]), "PeauOmbre", "tete", "cicatrice", dessin=True)
    piece("Pansement", poser(box(288, 209, 332, 219).buffer(2.5), "face", b, 1.5, 4, bombe=2, rayon=3), "Semelle", "tete", "pansement", angle=60)
