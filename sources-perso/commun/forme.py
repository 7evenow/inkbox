"""La silhouette d'un perso : le corps commun reste le même pour tous, chacun l'arrondit un peu où il veut.

Les réglages sont dans le dossier du perso (`forme.json`), en pixels de plus de chaque côté (en moins, s'ils sont négatifs) ; sans ce fichier, ou à zéro, le corps commun ne bouge pas d'un sommet.
La peau et les habits ajustés sont poussés par la même fonction ; un habit ample ne bouge que là où le corps a pris toute la place libre (`laisser_tomber`).
Tout garde ses sommets, ses os, ses poids et son ordre, donc animations et habits se copient d'un perso à l'autre.
"""
import json

import numpy as np

import modele as M
from outils import degre

REGLAGES = {"hanches": 0, "fesses": 0, "cuisses": 0, "genoux": 0, "mollets": 0}


def lire(dossier):
    fichier = dossier / "forme.json"
    lus = json.loads(fichier.read_text()) if fichier.exists() else {}
    if inconnus := set(lus) - set(REGLAGES):
        raise ValueError(f"réglages inconnus : {inconnus}")
    return REGLAGES | lus


def former(v, r):
    """Ces points du repos (repère du corps), poussés selon les réglages. Plus on est loin de l'axe de la cuisse, moins on est poussé de plus que son voisin : rien ne se croise."""
    if not any(r.values()):
        return v
    x, d, h = np.abs(v[:, 0]), v[:, 1], v[:, 2]
    ici = degre(x, 185, 150)                                                  # pas les mains, qui pendent à côté
    t = np.clip((M.HANCHE[2] - h) / (M.HANCHE[2] - M.GENOU[2]), 0, 1)
    axe = M.HANCHE + t[:, None] * (M.GENOU - M.HANCHE)
    ex, ed = np.tanh((x - axe[:, 0]) / 30), np.tanh((d - axe[:, 1]) / 30)
    # Une seule ligne, du genou à la taille : fin au genou, le plus plein en haut de la cuisse, puis l'arrière et la hanche prennent la suite.
    cuisse = r["cuisses"] * degre(h, 318, 382) * degre(h, 500, 425)
    hanche = r["hanches"] * degre(h, 335, 420) * degre(h, 520, 455)
    fesse = r["fesses"] * degre(h, 355, 432) * degre(h, 520, 462)
    pres = degre(np.hypot(x - axe[:, 0], d - axe[:, 1]), 62, 32)                # le genou s'affine, pas le tissu large autour
    genou = r["genoux"] * degre(h, 352, 298) * degre(h, 216, 248) * pres      # le genou seul : juste dessous, le mollet reprend sa forme
    mollet = r["mollets"] * degre(h, 252, 212) * degre(h, 138, 200) * pres     # son galbe : plein au tiers du haut, derrière et sur les côtés, et rien à la cheville
    dedans = degre(x, 0, 15)                                                  # près de l'autre jambe, à peine : elles ne se touchent pas
    ventre = degre(h, 470, 415) * degre(x, 4, 28)                             # devant, la cuisse rejoint le ventre sans le gonfler
    dx = np.where(ex > 0, cuisse + hanche + .45 * genou + .7 * mollet, .95 * cuisse * degre(h, 455, 400) + genou + .7 * mollet) * ex * dedans
    dd = np.where(ed > 0, .95 * cuisse * ventre + .6 * genou, .75 * cuisse + fesse + .85 * genou + mollet) * ed      # une cuisse est ronde : autant d'avant en arrière que d'un côté à l'autre
    return v + np.c_[np.sign(v[:, 0]) * dx * ici, dd * ici, np.zeros(len(v))]


def laisser_tomber(v, r, libre, marge=5):
    """Un habit ample : `libre` dit combien de place il y a entre chaque point et ce qu'il recouvre. Il n'est poussé que de ce qui manque, avec une petite marge."""
    pousse = former(v, r) - v
    long = np.linalg.norm(pousse, axis=1)
    return v + pousse * (np.clip(long + marge - libre, 0, long) / np.maximum(long, 1e-9))[:, None]
