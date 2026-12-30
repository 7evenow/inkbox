"""La silhouette d'un perso : le corps commun reste le même pour tous, chacun l'arrondit un peu où il veut.

Les réglages sont dans le dossier du perso (`forme.json`), en pixels de plus de chaque côté ; sans ce fichier, ou à zéro, le corps commun ne bouge pas d'un sommet.
La peau et les habits sont poussés par la même fonction : ils gardent leurs sommets, leurs os, leurs poids et leur ordre, donc animations et habits se copient d'un perso à l'autre.
"""
import json

import numpy as np

import modele as M
from outils import degre

REGLAGES = {"hanches": 0, "fesses": 0, "cuisses": 0}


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
    cuisse = r["cuisses"] * degre(h, 268, 350) * degre(h, 500, 430)
    hanche = r["hanches"] * degre(h, 330, 425) * degre(h, 520, 455)
    fesse = r["fesses"] * degre(h, 370, 425) * degre(h, 515, 460)
    dx = np.where(ex > 0, cuisse + hanche, .35 * cuisse) * ex * degre(x, 0, 15)      # vers l'autre jambe, à peine : elles ne se touchent pas
    dd = np.where(ed > 0, .6 * cuisse, .8 * cuisse + fesse) * ed
    return v + np.c_[np.sign(v[:, 0]) * dx * ici, dd * ici, np.zeros(len(v))]
