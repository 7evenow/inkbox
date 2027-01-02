"""Les manchettes du deuxième, en plusieurs modèles : mêmes couleurs, mêmes détails, plus ou moins de volume. « bloc » est celle de son dossier, gardée telle quelle.

Chacune est un tissu fin et creux autour du poignet. `s` : où l'on est le long de l'avant-bras, en pixels ; 0 au poignet, moins vers le coude.
"""
import numpy as np

import modele as M
from construire_corps import superellipse, tour, tube
from formes import Etoffe, lisse
from outils import fusion
from veste import coeur, zigzag

AXE = M.unit(M.POIGNET - M.COUDE)
LARGE = M.unit(np.array([1., 0, 0]) - AXE[0] * AXE)
PROFOND = np.cross(AXE, LARGE) * np.sign(np.cross(AXE, LARGE)[1])
SEG = 56


def _rangs(cles, n, carre, creux=0.):
    """Des anneaux le long du bras : (place, demi-largeur, demi-profondeur, de combien les coins dépassent). `creux` : le même, plus près du bras."""
    c = tour(SEG) + np.pi / SEG
    x, y = superellipse(c, carre)
    coin = np.abs(np.sin(2 * c)) ** 2.4
    return [M.POIGNET + np.outer(x * (a - creux), LARGE) + np.outer(y * (b - creux), PROFOND) + np.outer(s + leve * coin, AXE) for s, a, b, leve in lisse(cles, n)]


def _coque(cles, n, carre, epais=1.6):
    """Le tissu, dehors puis dedans, bords fermés. De la main vers le coude."""
    dehors = _rangs(cles, n, carre)
    v, f = tube(dehors + _rangs(cles, n, carre, epais)[::-1])
    a = len(v) - SEG
    f = [*map(tuple, f), *((a + i, a + (i + 1) % SEG, (i + 1) % SEG, i) for i in range(SEG))]
    c = v - v.mean(0)
    if sum(np.dot(c[q[0]], np.cross(c[q[1]], c[q[2]]) + np.cross(c[q[2]], c[q[3]])) for q in f) < 0:
        f = [q[::-1] for q in f]
    return dehors, (v, f)


def revers():
    """Celle du dessin, choisie par Théo : une seule épaisseur de tissu, serrée au poignet, ouverte vers l'avant-bras, quatre pointes à chaque bord. Le zigzag en haut, deux traits à chaque coin du bas."""
    d = _rangs([(7, 29, 29, 7), (-2, 24, 24.5, 3), (-13, 21.5, 22, 0), (-28, 24, 24.5, -1), (-44, 30, 30, -5), (-55, 35, 34.5, -11)], 26, 2.9)
    v, f = tube(d)
    dehors = v - np.repeat([r.mean(0) for r in d], SEG, 0)
    if sum(np.dot(dehors[q[0]], np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]])) for q in f) < 0:
        f = [tuple(q[::-1]) for q in f]
    e = Etoffe(d)
    coins = [e.ruban([(k / 4 + .125 - .5 / SEG + c * x, y) for x, y in ((.085, .01), (.012, bas))], 2.6, 1.1, pas=3) for k in range(4) for c in (-1, 1) for bas in (.2, .1)]
    return (v, f), fusion(zigzag(e, .8, .1, 12, 3.6, 1.1), *coins)


def bracelet():
    """Le petit frère des brassards : une bande étroite, son liseré, ses cœurs."""
    d, tissu = _coque([(-3, 20, 21, 0), (-8, 21.5, 22.5, 0), (-26, 23.5, 24, 0), (-32, 23, 23.5, 0)], 12, 2.1)
    e = Etoffe(d)
    return tissu, fusion(e.ruban([(k / 40, .8) for k in range(41)], 3, 1.1, pas=5), *[e.motif(coeur(4.4), k / 7, .4, 1.1) for k in range(7)])


def pointes():
    """Courte, et coupée en quatre pointes qui s'écartent vers l'avant-bras, comme un col."""
    d, tissu = _coque([(1, 21, 22, 0), (-8, 20.5, 21.5, 0), (-20, 25, 25.5, -6), (-31, 33, 32.5, -17)], 18, 2.4)
    e = Etoffe(d)
    return tissu, fusion(e.ruban([(k / 40, .1) for k in range(41)], 3, 1.1, pas=5), e.ruban([(k / 56, .84) for k in range(57)], 3, 1.1, pas=4))


MODELES = {"revers": revers, "bracelet": bracelet, "pointes": pointes}
