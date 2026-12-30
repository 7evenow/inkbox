"""Le corps commun à tous les persos : une seule peau, de la tête aux pieds, sans couture. On l'habille et on le peint ensuite.

Il se modèle comme le ferait un artiste : une cage de grands carreaux, faite de boucles qui tournent autour des membres, puis lissée une fois (Catmull-Clark). Les boucles sont serrées
aux coudes, aux genoux, aux épaules et aux phalanges : c'est là que la peau plie. On ne modèle que la moitié gauche (G), l'autre est son miroir.

Cotes en pixels du dessin, comme partout : X depuis l'axe du corps, D devant l'axe, H au-dessus du sol (1000 = 1,79 m). `en_pixels` rend le repère des autres pièces (x, d, y).
"""
import math
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI.parent), str(ICI.parent / "deuxieme")]
from construire_corps import CD, CX, SOL  # noqa: E402


def en_pixels(v):
    return np.asarray(v, float) * (1, 1, -1) + (CX, CD, SOL)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def arrondi(a, n):
    """Un point sur un ovale plus ou moins carré (n = 2 : une ellipse)."""
    c, s = np.cos(a), np.sin(a)
    r = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n)
    return r * c, r * s


class Cage:
    def __init__(self):
        self.v, self.f, self.qui = [], [], []

    def points(self, pts, qui):
        """`qui` : la partie du corps et le numéro de la boucle. Chaque sommet le retient, avec sa place dans la boucle : c'est de là que viennent ses poids."""
        n = len(self.v)
        self.v += [np.asarray(p, float) for p in pts]
        self.qui += [(*qui, k) for k in range(len(self.v) - n)]
        return list(range(n, len(self.v)))

    def bande(self, a, b, ferme=True, sauf=()):
        """Des carreaux entre deux boucles."""
        n = len(a)
        for i in range(n if ferme else n - 1):
            if i not in sauf:
                j = (i + 1) % n
                self.f.append((a[i], a[j], b[j], b[i]))


# ------------------------------------------------------------------ le tronc
DEMI = 12                                          # carreaux d'un demi-tour de tronc, du devant au dos
TOUR = np.radians([0, 13, 27, 42, 60, 76, 92, 108, 124, 140, 154, 167, 180])
# Hauteur des côtés, demi-largeur, (devant : profondeur, hauteur), (dos : profondeur, hauteur), rondeur
TRONC = [(406, 84, 39.5, 396, -49, 394, 3.1), (432, 83, 39, 426, -51, 424, 2.7), (460, 77, 39, 456, -47, 456, 2.3), (488, 67.5, 37, 486, -38, 488, 2.3), (516, 60.5, 35, 515, -32, 518, 2.35),
         (546, 59, 36, 546, -32, 548, 2.4), (578, 61.5, 40, 578, -37, 579, 2.45), (610, 65, 43.5, 610, -43, 610, 2.5), (640, 67, 45, 641, -46, 641, 2.5), (665, 66, 43, 666, -46, 668, 2.5), (690, 64, 38, 688, -43, 693, 2.45),
         (714, 57, 32, 700, -39.5, 710, 2.3), (721, 40.5, 27.5, 709, -36, 723, 2.1), (729.5, 28.5, 23.5, 719, -31, 734, 2)]
AISSELLE, EPAULE = 8, 11                           # les rangs entre lesquels le bras sort
BORD = (4, 8)                                      # et les colonnes


def rang(cle, tour=TOUR):
    hc, large, fd, fh, bd, bh, n = cle
    c, s = arrondi(tour, n)
    d = (fd + bd) / 2 + (fd - bd) / 2 * c
    h = np.sin(tour) ** 2 * hc + np.cos(tour) ** 2 * np.where(np.cos(tour) > 0, fh, bh)
    return np.stack([large * np.abs(s), d, h], -1)


# ------------------------------------------------------------------ le bras
EPAULE_, COUDE, POIGNET, PAUME = (np.array(p, float) for p in ((78, -26, 698), (145, -56, 591), (195, -58, 483), (235, -65, 413)))
AUTOUR = np.radians((np.arange(14) - 3) * 360 / 14)     # 3 : dessus (le dos de la main), 10 : dessous (la paume), 13 et 0 : devant (le pouce)
# Les premières boucles tournent autour de l'aisselle : (dessous X, H), (dessus X, H), profondeur, demi-largeur
RACINE = [((67, 641), (60, 717), -11, 27.5), ((70.5, 649), (83, 716.5), -16, 27), ((74, 656.5), (101, 704), -20.5, 25.6)]
# Puis elles suivent les os : (où, rayon dehors, rayon dedans, demi-largeur)
BRAS = [(.24, 21, 19.5, 23.5), (.45, 18.6, 18.4, 21.4), (.66, 17, 17.4, 19.6), (.83, 16.2, 16.6, 18.4), (.925, 16.6, 16, 18.4), (1, 17.2, 15.6, 18.6)]
AVANT_BRAS = [(.08, 16.8, 16, 19), (.19, 17, 17, 20), (.36, 16.4, 17, 19.8), (.55, 14.6, 15.4, 18), (.74, 12.4, 13, 16), (.89, 11, 11.4, 14.8)]

# ------------------------------------------------------------------ la main
# Son repère : le long de la main (l), vers le pouce (p), vers le dos de la main (o). Trois doigts et un pouce, comme sur les dessins.
LONG = unit(PAUME - POIGNET)
VERS_LE_POUCE = unit(np.array([0, 1., 0]) - LONG * LONG[1])
DOS_DE_LA_MAIN = np.cross(LONG, VERS_LE_POUCE)
DOS_DE_LA_MAIN *= np.sign(DOS_DE_LA_MAIN[0])


def main(l, p, o):
    return POIGNET + LONG * l + VERS_LE_POUCE * p + DOS_DE_LA_MAIN * o


# le long, milieu et demi-largeur, dos, paume, carré (0 : rond comme le poignet, 1 : plat comme la paume)
PAUME_ = [(0, 0, 14.4, 10.6, -10.6, 0), (9, .6, 16.4, 10.6, -11.6, .35), (21, 1, 20.4, 10.4, -13, .8), (33, .4, 22.6, 10.2, -12.6, 1), (43, 0, 23, 10.4, -10.6, 1), (50.5, 0, 22.6, 7.6, -8, 1)]
# Chaque doigt : (sa place vers le pouce, là-bas au bout, son rayon) ; puis où sont ses trois articulations et son bout, le long de la main
DOIGTS = {"index": (15.4, 18.2, 7.5, (43.5, 66, 80.5, 93)), "majeur": (0, 0, 7.7, (44.5, 69, 84.5, 98)), "petit": (-15.2, -18.6, 7, (42.5, 62.5, 75.5, 87))}
POUCE = dict(racine=(12, 9, -3), vers=(.70, .64, -.31), jointures=(27, 43.5), bout=59.5)
PENTE = .055                                       # au repos, les doigts se courbent un peu vers la paume


def axe_du_doigt(nom, l):
    p0, p1, r, j = DOIGTS[nom]
    t = (l - j[0]) / (j[3] - j[0])
    return np.array([l, p0 + (p1 - p0) * t, -.6 - PENTE * max(0, l - j[0]) - .0016 * max(0, l - j[1]) ** 2])


HEXA = [(.93, .62), (0, 1.02), (-.93, .62), (-.93, -.62), (0, -1.02), (.93, -.62)]


def faire_la_main(C, poignet):
    """Du poignet au bout des doigts. Rend la dernière boucle avant la paume."""
    boucles = [poignet]
    for n, (l, m, a, o, b, carre) in enumerate(PAUME_[1:], 1):
        pts = []
        for k in range(14):
            c, s = arrondi(AUTOUR[k], 2.2)                                  # c : dos (+), s : de l'autre côté du pouce (+)
            t = (3 - k) / 3 if k < 7 else (k - 10) / 3                      # à plat : du pouce (+1) au petit doigt (-1)
            bombe = 1 - .34 * abs(t) ** 2.4
            p, h = -s * (1 - carre) + t * carre, c * (1 - carre) + (bombe if k < 7 else -bombe) * carre
            if l == 43 and k in (1, 3, 5):                                  # les jointures
                h *= 1.09
            if l > 50 and k in (2, 4, 9, 11):                               # entre deux doigts, la peau rentre
                h *= .72
            pts.append(main(l - (3.5 if l > 50 and k in (2, 4, 9, 11) else 0), m + a * p, h * (o if h > 0 else -b)))
        boucles.append(C.points(pts, ("paume", n)))
    for i, (a, b) in enumerate(zip(boucles, boucles[1:])):
        C.bande(a, b, sauf=(13,) if i in (1, 2) else ())
    fin = boucles[-1]
    for i, nom in enumerate(DOIGTS):
        r, (j0, j1, j2, j3) = DOIGTS[nom][2:]
        avant = [fin[2 * i], fin[2 * i + 1], fin[2 * i + 2], fin[11 - 2 * i], fin[12 - 2 * i], fin[13 - 2 * i]]
        for n, (l, k) in enumerate(((j0 + 13.5, .97), (j1 - 4, .98), (j1 + 3, 1), (j2 - 3, .95), (j2 + 3, .93), (j3 - 4.6, .8), (j3 - .3, .42))):
            ici, plus = axe_du_doigt(nom, l), axe_du_doigt(nom, l + 1)
            sens = unit(plus - ici)
            cote = unit(np.array([0, 1., 0]) - sens * sens[1])
            haut = np.cross(sens, cote)
            haut *= np.sign(haut[2])
            b = C.points([main(*(ici + cote * x * r * k + haut * y * r * k)) for x, y in HEXA], (nom, n))
            C.bande(avant, b)
            avant = b
        C.f += [(avant[0], avant[1], avant[4], avant[5]), (avant[1], avant[2], avant[3], avant[4])]
    # le pouce sort du côté de la paume
    a, b, c = boucles[1:4]
    avant = [a[0], b[0], c[0], c[13], b[13], a[13]]
    sens, racine = unit(POUCE["vers"]), np.array(POUCE["racine"], float)
    large = unit(np.array([1., 0, 0]) - sens * sens[0])                      # vers le bout de la main
    haut = np.cross(sens, large)
    haut *= np.sign(haut[2])
    j1, j2 = POUCE["jointures"]
    for n, (t, rl, rh, biais) in enumerate(((21.5, 9.8, 9, 7.5), (28, 9, 8.6, 3), (j1 + 6.5, 8.6, 8.2, .5), (j2 - 3.4, 8.2, 7.9, 0), (j2 + 3.4, 8.1, 7.6, 0), (POUCE["bout"] - 5, 6.8, 6.4, 0), (POUCE["bout"] - .4, 3.4, 3.2, 0))):     # le biais : la peau entre le pouce et l'index
        o = racine + sens * t
        b = C.points([main(*(o - sens * x * biais - large * x * rl + haut * y * rh)) for x, y in HEXA], ("pouce", n))
        C.bande(avant, b)
        avant = b
    C.f += [(avant[0], avant[1], avant[4], avant[5]), (avant[1], avant[2], avant[3], avant[4])]


def faire_le_bras(C, trou):
    avant = trou
    for n, ((dx, dh), (hx, hh), d, large) in enumerate(RACINE[1:], 1):
        avant = suite(C, avant, [((hx + dx) / 2 + (hx - dx) / 2 * c, d - large * s, (hh + dh) / 2 + (hh - dh) / 2 * c) for c, s in zip(*arrondi(AUTOUR, 2.15))], ("racine", n))
    for (a, b, cles), (_, autre) in (((EPAULE_, COUDE, BRAS), (0, POIGNET - COUDE)), ((COUDE, POIGNET, AVANT_BRAS), (0, COUDE - EPAULE_))):
        sens = b - a
        for n, (t, dehors, dedans, large) in enumerate(cles):
            pli = max(0, 1 - abs(t - (1 if a is EPAULE_ else 0)) / .3) * .5          # au coude, la boucle est à mi-chemin des deux os
            axe = unit(unit(sens) * (1 - pli) + unit(autre) * pli)
            u = unit(np.array([-axe[2], 0, axe[0]]))                                 # dehors, dans le plan de face
            avant = suite(C, avant, [a + sens * t + u * (c * (dehors if c > 0 else dedans)) - np.array([0, 1., 0]) * s * large for c, s in zip(*arrondi(AUTOUR, 2.15))], ("bras" if a is EPAULE_ else "avantbras", n))
    c, s = arrondi(AUTOUR, 2.2)
    l, m, a, o, b, _ = PAUME_[0]
    return suite(C, avant, [main(l, m - a * y, x * o) for x, y in zip(c, s)], ("paume", 0))


def suite(C, avant, pts, qui):
    b = C.points(pts, qui)
    C.bande(avant, b)
    return b


# ------------------------------------------------------------------ la jambe
AUTOUR_J = np.radians((np.arange(14) - 2.5) * 360 / 14)  # 2,5 : devant, 6 : dehors, 9,5 : derrière, 13 : dedans
# Hauteur, milieu, demi-largeur, devant, derrière, rondeur. Le genou est à 238.
JAMBE = [(376, 44.5, 41, 37.5, -46, 2.3), (348, 51, 39.6, 37.5, -42, 2.15), (314, 62, 36, 34, -37, 2.1), (282, 74, 32, 26, -34, 2.1), (259, 82.4, 28.6, 19.6, -32, 2.1), (246, 86, 27, 17.4, -31, 2.1), (232, 88.4, 26, 16, -31.6, 2.1),
         (217, 89.4, 25, 12.6, -34, 2.1), (195, 90, 25.6, 7.4, -40.6, 2.1), (167, 90.6, 25, 2.6, -44, 2.1), (136, 91.2, 21.4, -2.4, -42, 2.1), (108, 92, 17.6, -6.6, -40, 2.1), (86, 92, 15.8, -8.4, -41.4, 2.1)]
# Le pied tourne autour du cou-de-pied : (dessus : profondeur, hauteur), (dessous), milieu, demi-largeur
PIED = [((-5, 71), (-47, 58), 92, 16.6), ((3, 61), (-55, 38), 92, 18.6), ((13, 53), (-56, 13), 92.4, 21), ((27, 45), (-42, 1.4), 93, 23), ((45, 36.5), (-8, 2.4), 94.4, 26.4), ((64, 29), (32, 2), 95.6, 30), ((82, 24), (66, 1.4), 96, 31.4), ((97, 18.5), (90, 3), 95, 28)]


def faire_la_jambe(C, avant):
    c, s = arrondi(AUTOUR_J, 2)
    for i, (h, x, large, devant, derriere, n) in enumerate(JAMBE):
        c, s = arrondi(AUTOUR_J, n)
        avant = suite(C, avant, [(max(x + large * b, 2.2), (devant + derriere) / 2 + (devant - derriere) / 2 * a, h) for a, b in zip(c, s)], ("jambe", i))
    c, s = arrondi(AUTOUR_J, 2.5)
    for i, ((d1, h1), (d0, h0), x, large) in enumerate(PIED):
        avant = suite(C, avant, [(x + large * b, (d1 + d0) / 2 + (d1 - d0) / 2 * a, (h1 + h0) / 2 + (h1 - h0) / 2 * a) for a, b in zip(c, s)], ("pied", i))
    v = C.v
    milieu = C.points([(v[avant[i]] + v[avant[12 - i]]) / 2 + (0, 7.5, -1) for i in range(1, 5)], ("pied", len(PIED)))
    haut, bas = avant[0:6], avant[7:13][::-1]
    ligne = [avant[13], *milieu, avant[6]]
    C.bande(haut, ligne, False)
    C.bande(ligne, bas, False)


# ------------------------------------------------------------------ la tête : le visage déjà validé, retaillé en boucles
AZIMUT = np.radians([0, 7, 15.5, 27, 41, 57, 74, 91, 111, 130, 148, 165, 180])
# Les rangs du visage, du menton au front : hauteur dans l'image, sur l'axe. Serrés à la bouche et au nez.
VISAGE = [252.4, 247, 239, 231.5, 226, 219, 210.5, 203, 192, 178, 160, 140, 120, 103, 91]
NUQUE = 166                                        # d'ici, le crâne rejoint le cou
OREILLE = (7, 1, 4)                                # sa colonne, ses rangs


def faire_la_tete(C, avant):
    import tete as T
    from outils import bvh, degre, fusion
    from mathutils import Vector
    forme, creux, ligne, nuque = T.visage()
    b = bvh(forme, creux)
    axe = 762.

    def vers(o, dr):
        lieu, *_ = b.ray_cast(Vector(o), Vector(dr))
        return np.array(lieu) if lieu else None
    # l'arête de la mâchoire, d'un lobe au menton, puis la nuque
    arete = np.vstack([ligne, nuque])
    arete = arete[arete[:, 0] >= CX - .01]
    az = np.arctan2(arete[:, 0] - CX, arete[:, 1] - axe)
    o = np.argsort(az)
    az, arete = az[o], arete[o]
    bas = np.stack([np.interp(AZIMUT, az, arete[:, k]) for k in range(3)], -1)
    bas[[0, -1], 0] = CX
    # Son crâne d'origine s'arrêtait net sous les cheveux. Ici la nuque descend d'une courbe jusqu'au cou.
    derriere = degre(np.degrees(AZIMUT), 90, 112)
    bas[:, 2] += (np.interp(np.degrees(AZIMUT), [90, 180], [219, 224]) - bas[:, 2]) * derriere
    sens = np.stack([np.sin(AZIMUT), np.cos(AZIMUT)], -1)
    occiput = np.array([np.linalg.norm(vers((CX, axe, NUQUE), (a, c, 0))[:2] - (CX, axe)) for a, c in sens])
    au_cou = 1 / np.sqrt((sens[:, 0] / 23.5) ** 2 + (sens[:, 1] / 24) ** 2)

    def nuque_(k, y):
        t = float(np.clip((y - NUQUE) / (238 - NUQUE), 0, 1)) ** 1.75
        return np.array([CX, axe]) + sens[k] * (occiput[k] * (1 - t) + au_cou[k] * t)
    for k in np.nonzero(derriere > 0)[0]:
        bas[k, :2] += (nuque_(k, bas[k, 2]) - bas[k, :2]) * derriere[k]
    part = (VISAGE[0] - np.array(VISAGE)) / (VISAGE[0] - VISAGE[-1])
    egal = np.linspace(0, 1, len(VISAGE))
    lache = degre(np.degrees(AZIMUT), 38, 88)
    rangs = [bas]
    for i in range(1, len(VISAGE)):
        s = part[i] * (1 - lache) + egal[i] * lache
        y = bas[:, 2] + (VISAGE[-1] - bas[:, 2]) * s
        r = []
        for k, a in enumerate(AZIMUT):
            p = vers((CX, axe, y[k]), (math.sin(a), math.cos(a), 0))
            p = rangs[-1][k] * (1, 1, 0) + (0, 0, y[k]) if p is None else p
            if derriere[k] > 0 and y[k] > NUQUE:
                p = np.r_[p[:2] + (nuque_(k, y[k]) - p[:2]) * derriere[k], y[k]]
            r.append(p)
        rangs.append(np.array(r))
    # le cou, tranche par tranche, puis le dessous de la mâchoire
    cou = []
    for w, ys, fd, fy, bd, by in (T.COU[3][:5] + (257,), T.COU[4][:5] + (247,), T.COU[5][:4] + (741, 236)):
        c, s = np.cos(TOUR), np.sin(TOUR)
        cou.append(np.stack([CX + w * s, (fd + bd) / 2 + (fd - bd) / 2 * c, s * s * ys + c * c * np.where(c > 0, fy, by)], -1))
    pli = cou[-1] * .5 + rangs[0] * .5 - np.outer(1.6 * np.clip(np.cos(TOUR), 0, 1) + 3 * np.clip(-np.cos(TOUR), 0, 1), (0, 0, 1))
    rangs = [*cou, pli, *rangs]
    j0 = len(cou) + 1                                                       # le rang de la mâchoire
    en_corps = lambda p: (np.asarray(p) - (CX, CD, SOL)) * (1, 1, -1)
    ids = [avant]
    for i, r in enumerate(rangs):
        ids.append(C.points(en_corps(r), ("cou" if i < j0 else "tete", i)))
    col, r0, r1 = OREILLE
    for i, (a, d) in enumerate(zip(ids, ids[1:])):
        trou = (col,) if j0 + 1 + r0 <= i < j0 + 1 + r1 else ()
        C.bande(a, d, False, sauf=trou)
    # le sommet du crâne : une grille, pas une étoile
    dernier = ids[-1]
    centre = np.array([CX, 768, 150.])
    haut = np.array([0, 0, -1.])
    grille = {}
    for a in range(0, 4):
        for d in range(-3, 4):
            m = max(a, abs(d))
            if m == 3:
                grille[a, d] = dernier[(a if d == 3 else 6 - d if a == 3 else 12 - a) if m else 0] if d != 3 else dernier[a]
                if a == 3:
                    grille[a, d] = dernier[6 - d]
                continue
            if m == 0:
                q = haut
            else:
                k = a if d == m else (2 * m - d if a == m else 4 * m - a)      # sa place sur le demi-tour, de 0 (devant) à 4 m (derrière)
                k = k * 3 / m
                i = int(min(11, k))
                bord = C.v[dernier[i]] * (1 - (k - i)) + C.v[dernier[min(12, i + 1)]] * (k - i)
                bord = unit(en_pixels(bord) - centre)
                q = unit(haut * (1 - m / 3) + bord * (m / 3))
            p = vers(centre, q)
            grille[a, d] = C.points([en_corps(p)], ("tete", 99))[0]
            if a == 0:
                C.v[-1][0] = 0
    for a in range(3):
        for d in range(-3, 3):
            C.f.append((grille[a, d], grille[a + 1, d], grille[a + 1, d + 1], grille[a, d + 1]))
    # l'oreille, tirée hors de la joue
    trou = [ids[j0 + 1 + r][col] for r in range(r0, r1 + 1)] + [ids[j0 + 1 + r][col + 1] for r in range(r1, r0 - 1, -1)]
    contour = [(757, 218), (760, 206), (760.5, 192), (756, 176), (739.5, 175.5), (736.5, 187), (739.5, 202), (747, 216)]
    milieu = np.array(contour).mean(0)
    avant = trou
    for n, (ecart, gros) in enumerate(((3.5, .8), (9.5, 1.06), (13.5, 1.0), (12.4, .74), (8, .5))):
        pts = []
        for i, q in zip(trou, contour):
            q = milieu + (np.array(q) - milieu) * gros
            x = C.v[i][0] + ecart * (.72 + .5 * np.clip((760 - q[0]) / 22, 0, 1)) * (1 - .5 * np.clip((q[1] - 200) / 18, 0, 1))
            pts.append(en_corps((CX + x, q[0], q[1])))
        avant = suite(C, avant, pts, ("oreille", n))
    C.bande(avant[:4], avant[4:][::-1], False)


# ------------------------------------------------------------------ tout ensemble
def cage():
    """Les deux moitiés, cousues : (sommets, carreaux, d'où vient chaque sommet : partie, boucle, place, côté)."""
    C = Cage()
    rangs = [rang(k) for k in TRONC]
    # le trou du bras, dans le flanc
    c, s = arrondi(AUTOUR, 2.15)
    (dx, dh), (hx, hh), d, large = RACINE[0]
    trou = np.stack([(hx + dx) / 2 + (hx - dx) / 2 * c - 5 * np.abs(s) ** 2, d - large * s, (hh + dh) / 2 + (hh - dh) / 2 * c], -1)
    a, b = BORD
    place = {**{k: (EPAULE, a + k - 1) for k in range(1, 6)}, 6: (10, b), 7: (9, b), **{k: (AISSELLE, 16 - k) for k in range(8, 13)}, 13: (9, a), 0: (10, a)}
    for k, (i, j) in place.items():
        rangs[i][j] = trou[k]
    ids = [C.points(r, ("tronc", i)) for i, r in enumerate(rangs)]
    for i, (p, q) in enumerate(zip(ids, ids[1:])):
        C.bande(p, q, False, sauf=range(a, b) if AISSELLE <= i < EPAULE else ())
    faire_la_main(C, faire_le_bras(C, [ids[place[k][0]][place[k][1]] for k in range(14)]))
    faire_la_jambe(C, ids[0] + C.points([(0, -7, 379)], ("fourche", 0)))
    faire_la_tete(C, ids[-1])
    v = np.array(C.v)
    # le miroir, cousu sur l'axe
    axe = np.abs(v[:, 0]) < 1e-6
    vus = {i for q in C.f for i in q}
    autre, plus, qui = {}, [], [(*q, "" if a else "G") for q, a in zip(C.qui, axe)]
    for i in range(len(v)):
        if axe[i] or i not in vus:
            autre[i] = i
        else:
            autre[i] = len(v) + len(plus)
            plus.append(v[i] * (-1, 1, 1))
            qui.append((*C.qui[i], "D"))
    f = [tuple(q) for q in C.f] + [tuple(autre[i] for i in q[::-1]) for q in C.f]
    v, f = np.vstack([v, plus]), a_l_endroit(f)
    rang_ = {i: k for k, i in enumerate(sorted({i for q in f for i in q}))}
    return v[sorted(rang_)], [tuple(rang_[i] for i in q) for q in f], [qui[i] for i in sorted(rang_)]


def a_l_endroit(f):
    """Tous les carreaux tournés dans le même sens, de proche en proche ; le premier, sur le ventre, regarde dehors."""
    voisins = {}
    for i, q in enumerate(f):
        for a, b in zip(q, q[1:] + q[:1]):
            voisins.setdefault((min(a, b), max(a, b)), []).append(i)
    f, vus, file = list(f), {0}, [0]
    while file:
        q = f[file.pop()]
        for a, b in zip(q, q[1:] + q[:1]):
            for j in voisins[min(a, b), max(a, b)]:
                if j not in vus:
                    r = f[j]
                    if (a, b) in zip(r, r[1:] + r[:1]):
                        f[j] = r[::-1]
                    vus.add(j)
                    file.append(j)
    return f


def lisser(v, f):
    """Catmull-Clark, une fois. Les premiers sommets rendus sont ceux de la cage, à la même place dans la liste. `v` peut porter autre chose que des places : les poids passent par là aussi."""
    f = np.asarray(f)
    n = len(v)
    aretes = np.sort(np.stack([f, np.roll(f, -1, 1)], -1).reshape(-1, 2), 1)
    uniques, ou, combien = np.unique(aretes, axis=0, return_inverse=True, return_counts=True)
    ou = ou.reshape(len(f), 4)
    if (combien != 2).any():
        raise ValueError(f"la peau est trouée ou mal cousue : {uniques[combien != 2][:8]} {v[uniques[combien != 2][:8]]}")
    faces = v[f].mean(1)
    autour = np.zeros((len(uniques), v.shape[1]))
    np.add.at(autour, ou.ravel(), np.repeat(faces, 4, 0))
    bords = (v[uniques].sum(1) + autour) / 4
    val, F, R = np.zeros(n), np.zeros((n, v.shape[1])), np.zeros((n, v.shape[1]))
    np.add.at(val, f.ravel(), 1)
    np.add.at(F, f.ravel(), np.repeat(faces, 4, 0))
    demi = v[uniques].mean(1)
    for k in (0, 1):
        np.add.at(R, uniques[:, k], demi)
    m = val[:, None]
    sommets = (F / m + 2 * R / m + (m - 3) * v) / m
    e = n + ou
    c = n + len(uniques) + np.arange(len(f))
    g = [np.stack([f[:, i], e[:, i], c, e[:, i - 1]], 1) for i in range(4)]
    return np.vstack([sommets, bords, faces]), np.vstack(g)


def corps(tours=5):
    """Rend la peau, ses carreaux, et la cage (carreaux, origines). La peau lissée, qui passe par les cotes voulues : la cage est poussée d'autant que le lissage la rentre."""
    but, f, qui = cage()
    v = but.copy()
    for _ in range(tours):
        v += .8 * (but - lisser(v, f)[0][:len(v)])
    return *lisser(v, f), f, qui


if __name__ == "__main__":
    v, f, _ = cage()
    p, q, *_ = corps()
    print("cage", len(v), len(f), "peau", len(p), len(q), "carreaux", "hauteur", p[:, 2].min(), p[:, 2].max())
