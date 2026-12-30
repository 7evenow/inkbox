"""Le corps commun à tous les persos : une seule peau, de la tête aux pieds, sans couture. On l'habille et on le peint ensuite.

Le tronc, les bras et les jambes viennent du modèle que Théo a choisi (base.json : sa cage et ses poids, à notre taille, lissée une fois). La tête est celle, déjà validée, du deuxième perso, retaillée en boucles.
Les mains sont neuves : quatre doigts et un pouce. Le tout est cousu au cou et aux poignets, puis lissé (Catmull-Clark). On ne monte que la moitié gauche (G), l'autre est son miroir.

Cotes en pixels du dessin, comme partout : X depuis l'axe du corps, D devant l'axe, H au-dessus du sol (1000 = 1,79 m). `en_pixels` rend le repère des autres pièces (x, d, y).
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI.parent), str(ICI.parent / "deuxieme")]
from construire_corps import CD, CX, SOL  # noqa: E402
from outils import degre  # noqa: E402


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


TOUR = np.radians([0, 13, 27, 42, 60, 76, 92, 108, 124, 140, 154, 167, 180])      # un demi-tour de cou ou de tête, du devant au dos

# ------------------------------------------------------------------ le modèle de départ
# Ses articulations, à notre taille : ce sont celles du corps commun.
HANCHE, GENOU, CHEVILLE, ORTEILS = (np.array(p, float) for p in ((41.3, -5.2, 462.4), (56.6, 4.1, 259.3), (63.6, -13.1, 68.7), (63.6, 47.5, 11.3)))
EPAULE_, COUDE, POIGNET = (np.array(p, float) for p in ((84.3, -22.9, 690.8), (165.6, -24.6, 599.3), (247.5, 2.3, 491.6)))
LE_COU, LE_POIGNET = 746, 14                       # où on le coupe : au bas du cou, et passé le poignet
GONFLE = .55                                       # le lissage fait fondre les membres : on lui en rend une part


def fondre_la_forme(v, f, force, tours):
    """Chaque point va vers le milieu de ses voisins, là où `force` le dit."""
    paires = np.unique(np.sort(np.array([(a, b) for q in f for a, b in zip(q, q[1:] + q[:1])]), 1), axis=0)
    val = np.maximum(1, np.bincount(paires.ravel(), minlength=len(v)))[:, None]
    for _ in range(tours):
        S = np.zeros_like(v)
        np.add.at(S, paires[:, 0], v[paires[:, 1]])
        np.add.at(S, paires[:, 1], v[paires[:, 0]])
        v = v + (S / val - v) * np.asarray(force)[:, None]
    return v


def detendre(v, f):
    """Deux arêtes trop vives pour un perso lissé : le pli sous les pectoraux et celui du coude."""
    a = np.abs(v) * (1, 0, 1) + v * (0, 1, 0)
    buste = degre(a[:, 1], 28, 48) * degre(a[:, 2], 600, 640) * degre(a[:, 2], 712, 690) * degre(a[:, 0], 80, 60)
    coude = degre(np.linalg.norm(a - COUDE, axis=1), 34, 20)
    return fondre_la_forme(v, f, np.maximum(.55 * buste, .4 * coude), 2)


def base():
    """Le corps du modèle, lissé une fois, sans sa tête ni ses mains : (sommets, facettes, noms des os, poids), côté gauche seulement."""
    b = json.loads((ICI / "base.json").read_text())
    v, f = np.array(b["sommets"]), a_l_endroit([tuple(q) for q in b["carreaux"]])
    noms = sorted({n for w in b["poids"] for n in w})
    W = np.array([[w.get(n, 0) for n in noms] for w in b["poids"]])
    v = detendre(v, f)
    cage_ = v.copy()
    for _ in range(4):
        cage_ += .6 * (v - lisser(cage_, f)[0][:len(v)])
    membre = np.maximum(degre(np.abs(v[:, 0]), 78, 120), degre(v[:, 2], 440, 380))
    cage_ = v + (cage_ - v) * GONFLE * (.25 + .75 * membre)[:, None]
    long_ = (np.abs(v) * (1, 1, 1) - POIGNET) @ unit(POIGNET - COUDE)
    ote = ((np.abs(v[:, 0]) < 60) & (v[:, 2] > LE_COU - 12 * degre(v[:, 1], -8, 0))) | ((np.abs(v[:, 0]) > 190) & (v[:, 2] < 560) & (long_ > LE_POIGNET))
    p, q, de = lisser(np.c_[cage_, W], f, origine=True)
    garde = [i for i in range(len(q)) if not any(ote[k] for k in f[de[i]]) and p[q[i], 0].min() > -1e-6]
    q = [tuple(map(int, q[i])) for i in garde]
    p[:, 2] = np.maximum(p[:, 2], 1)                                          # la semelle est plate
    return p[:, :3], q, noms, p[:, 3:]


def bords(f):
    """Les bords ouverts, en chaînes de sommets."""
    suivant = {}
    aretes = {(a, b) for q in f for a, b in zip(q, q[1:] + q[:1])}
    for a, b in aretes:
        if (b, a) not in aretes:
            suivant[a] = b
    chaines = []
    while suivant:
        a = next((x for x in suivant if x not in set(suivant.values())), next(iter(suivant)))
        c = [a]
        while c[-1] in suivant:
            c.append(suivant.pop(c[-1]))
        chaines.append(c)
    return chaines


def coudre(C, a, b, ferme):
    """Une bande entre deux boucles qui n'ont pas le même nombre de points : des carreaux tant qu'ils avancent ensemble, un triangle quand l'une rattrape l'autre."""
    if ferme:
        va, vb = np.array([C.v[i] for i in a]), np.array([C.v[i] for i in b])
        plan = unit(sum(np.cross(p - vb.mean(0), q - vb.mean(0)) for p, q in zip(vb, np.roll(vb, -1, 0))))
        if sum(np.cross(p - va.mean(0), q - va.mean(0)) for p, q in zip(va, np.roll(va, -1, 0))) @ plan < 0:
            a = a[::-1]
            va = va[::-1]
        sens = unit(vb[0] - vb.mean(0))
        k = int(np.argmax([unit(p - va.mean(0)) @ sens for p in va]))
        a = [*a[k:], *a[:k + 1]]
        b = [*b, b[0]]
    part = lambda ids: np.r_[0, np.cumsum([np.linalg.norm(C.v[p] - C.v[q]) for p, q in zip(ids, ids[1:])])]
    pa, pb = part(a), part(b)
    pa, pb = pa / pa[-1], pb / pb[-1]
    i = j = 0
    while i < len(a) - 1 or j < len(b) - 1:
        x, y = pa[i + 1] if i < len(a) - 1 else 9, pb[j + 1] if j < len(b) - 1 else 9
        if x < 9 and y < 9 and abs(x - y) < .55 / max(len(a), len(b)):
            C.f.append((a[i], a[i + 1], b[j + 1], b[j]))
            i, j = i + 1, j + 1
        elif x < y:
            C.f.append((a[i], a[i + 1], b[j]))
            i += 1
        else:
            C.f.append((a[i], b[j + 1], b[j]))
            j += 1


# ------------------------------------------------------------------ la main
# Son repère : le long de la main (l), vers le pouce (p), vers le dos de la main (o). Quatre doigts et un pouce.
LONG = unit((.47, .15, -.87))
N = 18                                             # carreaux du tour de main
AUTOUR = np.radians((np.arange(N) - 4) * 360 / N)  # 4 : dessus (le dos de la main), 13 : dessous (la paume), 17 et 0 : devant (le pouce)
VERS_LE_POUCE = unit(np.array([0, 1., 0]) - LONG * LONG[1])
DOS_DE_LA_MAIN = np.cross(LONG, VERS_LE_POUCE)
DOS_DE_LA_MAIN *= np.sign(DOS_DE_LA_MAIN[0])


def main(l, p, o):
    return POIGNET + LONG * l + VERS_LE_POUCE * p + DOS_DE_LA_MAIN * o


# le long, milieu et demi-largeur, dos, paume, carré (0 : rond comme le poignet, 1 : plat comme la paume)
PAUME_ = [(10, .4, 16.6, 10.8, -11.4, .3), (22, .8, 21.2, 10.4, -12.6, .8), (34, .4, 24, 10.2, -12.2, 1), (44, 0, 24.8, 10, -10.2, 1), (51, 0, 24.6, 7.2, -7.6, 1)]
# Chaque doigt : (sa place vers le pouce, là-bas au bout, son rayon) ; puis où sont ses trois articulations et son bout, le long de la main
DOIGTS = {"index": (18.6, 21.6, 6.5, (43.5, 66, 80.5, 92)), "majeur": (6.3, 7.2, 6.7, (45, 69.5, 85, 97.5)), "annulaire": (-6.1, -7.2, 6.5, (44, 67, 82, 94)), "petit": (-18.2, -21.2, 5.8, (41.5, 59.5, 71.5, 82))}
POUCE = dict(racine=(12, 10.5, -3), vers=(.62, .72, -.31), jointures=(28, 45.5), bout=61.5)
PENTE = .055                                       # au repos, les doigts se courbent un peu vers la paume


def axe_du_doigt(nom, l):
    p0, p1, r, j = DOIGTS[nom]
    t = (l - j[0]) / (j[3] - j[0])
    return np.array([l, p0 + (p1 - p0) * t, -.6 - PENTE * max(0, l - j[0]) - .0016 * max(0, l - j[1]) ** 2])


HEXA = [(.93, .62), (0, 1.02), (-.93, .62), (-.93, -.62), (0, -1.02), (.93, -.62)]


def faire_la_main(C, poignet):
    """Du poignet (la dernière boucle du bras) au bout des doigts."""
    boucles = []
    for n, (l, m, a, o, b, carre) in enumerate(PAUME_, 1):
        pts = []
        for k in range(N):
            c, s = arrondi(AUTOUR[k], 2.2)                                  # c : dos (+), s : de l'autre côté du pouce (+)
            t = (4 - k) / 4 if k < 9 else (k - 13) / 4                      # à plat : du pouce (+1) au petit doigt (-1)
            bombe = 1 - .34 * abs(t) ** 2.6
            p, h = -s * (1 - carre) + t * carre, c * (1 - carre) + (bombe if k < 9 else -bombe) * carre
            entre = n == 5 and k in (2, 4, 6, 11, 13, 15)                   # entre deux doigts, la peau rentre
            if n == 4 and k in (1, 3, 5, 7):                                # les jointures
                h *= 1.09
            pts.append(main(l - 3.5 * entre - 2.5 * (n > 3) * max(0, -t) ** 2, m + a * p, h * (o if h > 0 else -b) * (.74 if entre else 1)))
        boucles.append(C.points(pts, ("paume", n)))
    coudre(C, poignet, boucles[0], True)
    for i, (a, b) in enumerate(zip(boucles, boucles[1:])):
        C.bande(a, b, sauf=(N - 1,) if i in (0, 1) else ())
    fin = boucles[-1]
    for i, nom in enumerate(DOIGTS):
        r, (j0, j1, j2, j3) = DOIGTS[nom][2:]
        avant = [fin[2 * i], fin[2 * i + 1], fin[2 * i + 2], fin[N - 3 - 2 * i], fin[N - 2 - 2 * i], fin[N - 1 - 2 * i]]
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
    a, b, c = boucles[:3]
    avant = [a[0], b[0], c[0], c[-1], b[-1], a[-1]]
    sens, racine = unit(POUCE["vers"]), np.array(POUCE["racine"], float)
    large = unit(np.array([1., 0, 0]) - sens * sens[0])                      # vers le bout de la main
    haut = np.cross(sens, large)
    haut *= np.sign(haut[2])
    j1, j2 = POUCE["jointures"]
    for n, (t, rl, rh, biais) in enumerate(((21, 9.8, 9, 10), (29.5, 8.6, 8.4, 5), (j1 + 8, 8.6, 8.2, 2), (j2 - 3.4, 8.2, 7.9, 0), (j2 + 3.4, 8.1, 7.6, 0), (POUCE["bout"] - 5, 6.8, 6.4, 0), (POUCE["bout"] - .4, 3.4, 3.2, 0))):     # le biais : la peau entre le pouce et l'index
        o = racine + sens * t
        b = C.points([main(*(o - sens * x * biais - large * x * rl * .93 + haut * y * rh * .93)) for x, y in HEXA], ("pouce", n))
        C.bande(avant, b)
        avant = b
    C.f += [(avant[0], avant[1], avant[4], avant[5]), (avant[1], avant[2], avant[3], avant[4])]


def suite(C, avant, pts, qui):
    b = C.points(pts, qui)
    C.bande(avant, b)
    return b


# ------------------------------------------------------------------ la tête : le visage déjà validé, retaillé en boucles
AZIMUT = np.radians([0, 7, 15.5, 27, 41, 57, 74, 91, 111, 130, 148, 165, 180])
# Le cou, au-dessus de celui du modèle : demi-largeur, puis côté, devant (d, y) et derrière (d, y), dans l'image
COU = [(26, 260, 782, 271, 730, 256), (24.4, 251.5, 787.5, 260, 735, 249), (24, 243, 793, 251, 738.5, 242), (24.4, 234.5, 796, 246.3, 739, 234)]
# Les rangs du visage, du menton au front : hauteur dans l'image, sur l'axe. Serrés à la bouche et au nez.
VISAGE = [252.4, 247, 239, 231.5, 226, 219, 210.5, 203, 192, 178, 160, 140, 120, 103, 91]
NUQUE = 166                                        # d'ici, le crâne rejoint le cou
OREILLE = (7, 1, 4)                                # sa colonne, ses rangs


def faire_la_tete(C, avant):
    import tete as T
    from outils import bvh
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
    for w, ys, fd, fy, bd, by in COU:
        c, s = np.cos(TOUR), np.sin(TOUR)
        cou.append(np.stack([CX + w * s, (fd + bd) / 2 + (fd - bd) / 2 * c, s * s * ys + c * c * np.where(c > 0, fy, by)], -1))
    pli = cou[-1] * .5 + rangs[0] * .5 - np.outer(1.6 * np.clip(np.cos(TOUR), 0, 1) + 3 * np.clip(-np.cos(TOUR), 0, 1), (0, 0, 1))
    rangs = [*cou, pli, *rangs]
    j0 = len(cou) + 1                                                       # le rang de la mâchoire
    en_corps = lambda p: (np.asarray(p) - (CX, CD, SOL)) * (1, 1, -1)
    ids = [None]
    for i, r in enumerate(rangs):
        ids.append(C.points(en_corps(r), ("cou" if i < j0 else "tete", i)))
    col, r0, r1 = OREILLE
    coudre(C, avant, ids[1], False)
    for i, (a, d) in enumerate(zip(ids, ids[1:])):
        if not i:
            continue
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
    p, q, _, _ = base()
    ids = {i: k for k, i in enumerate(sorted({i for r in q for i in r}))}
    C.points([p[i] * (abs(p[i, 0]) > .01, 1, 1) for i in ids], ("base", 0))
    C.qui = [("base", i, 0) for i in ids]
    C.f = [tuple(ids[i] for i in r) for r in q]
    ouverts = bords(C.f)
    poignet = next(c[:-1] for c in ouverts if c[0] == c[-1] and C.v[c[0]][0] > 150)
    axe = next(c for c in ouverts if c[0] != c[-1] or C.v[c[0]][0] < 150)
    if axe[0] == axe[-1]:
        axe = axe[:-1]
    # sur le bord de la moitié, le cou est ce qui n'est pas sur l'axe
    k = next(i for i in range(len(axe)) if C.v[axe[i]][0] < 1e-6 and C.v[axe[(i + 1) % len(axe)]][0] > 1e-6)
    axe = axe[k:] + axe[:k]
    cou = axe[:next(i for i in range(1, len(axe)) if C.v[axe[i]][0] < 1e-6) + 1]
    if C.v[cou[0]][1] < C.v[cou[-1]][1]:
        cou = cou[::-1]
    faire_la_main(C, poignet)
    faire_la_tete(C, cou)
    v = np.array(C.v)
    # les deux coutures, fondues dans la peau
    long_ = (v - POIGNET) @ LONG
    couture = np.maximum(degre(v[:, 0], 215, 230) * degre(np.abs(long_ - 3), 17, 8), degre(np.abs(v[:, 0]), 40, 30) * degre(np.abs(v[:, 2] - 738 - .4 * np.maximum(0, -v[:, 1])), 18, 9))
    v = fondre_la_forme(v, C.f, .5 * couture, 3) * np.where(np.abs(v[:, :1]) < 1e-6, (0, 1, 1), 1)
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


def lisser(v, f, origine=False):
    """Catmull-Clark, une fois : que des carreaux à la sortie. Les premiers sommets rendus sont ceux de la cage, à la même place dans la liste. `v` peut porter autre chose que des places : les poids passent par là aussi.
    `origine` : rend aussi, pour chaque carreau, la facette d'où il vient."""
    n, m = len(v), len(f)
    tailles = np.array([len(q) for q in f])
    plat = np.concatenate([np.asarray(q, int) for q in f])                    # tous les coins, à la suite
    debut = np.r_[0, np.cumsum(tailles)[:-1]]
    face = np.repeat(np.arange(m), tailles)
    place = np.arange(len(plat)) - debut[face]
    apres = plat[debut[face] + (place + 1) % tailles[face]]
    aretes = np.sort(np.stack([plat, apres], 1), 1)
    uniques, ou, combien = np.unique(aretes, axis=0, return_inverse=True, return_counts=True)
    ou = ou.ravel()
    if (combien != 2).any():
        raise ValueError(f"la peau est trouée ou mal cousue : {uniques[combien != 2][:8]} {v[uniques[combien != 2][:8]]}")
    faces = np.add.reduceat(v[plat], debut) / tailles[:, None]
    autour = np.zeros((len(uniques), v.shape[1]))
    np.add.at(autour, ou, faces[face])
    bords_ = (v[uniques].sum(1) + autour) / 4
    val, F, R = np.zeros(n), np.zeros((n, v.shape[1])), np.zeros((n, v.shape[1]))
    np.add.at(val, plat, 1)
    np.add.at(F, plat, faces[face])
    demi = v[uniques].mean(1)
    for k in (0, 1):
        np.add.at(R, uniques[:, k], demi)
    val = np.maximum(val, 1)[:, None]
    sommets = (F / val + 2 * R / val + (val - 3) * v) / val
    e = n + ou
    avant = e[debut[face] + (place - 1) % tailles[face]]
    q = np.stack([plat, e, n + len(uniques) + face, avant], 1)
    r = np.vstack([sommets, bords_, faces]), q
    return (*r, face) if origine else r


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
