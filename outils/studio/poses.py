"""Écrit `poses.json`, que le studio montre : les poses clés de chaque geste de combat du deuxième perso, lues dans ses sources. Rien n'est recopié à la main.

Usage : python outils/studio/poses.py     (mêmes modules que construire_perso.py)
"""
import json
import sys
from pathlib import Path

import numpy as np

import ecriture

sys.dont_write_bytecode = True
sys.path[:0] = [str(ecriture.DOSSIER), str(ecriture.SOURCES)]
import animations_bagarre  # noqa: E402
import bagarre  # noqa: E402
import construire_perso as commun  # noqa: E402
from animations import Corps, complet  # noqa: E402


class Carnet:
    """À la place de l'atelier : il note ce qu'on lui demande, sans rien calculer."""

    def __init__(self, corps, _=None):
        self.bagarre, self.faits = bagarre.Bagarre(corps), {}

    def ajout(self, nom, duree, suite, boucle=False, vent=0, mains=None, releve=False):
        self.faits[nom] = duree, suite, boucle, mains or {}, releve


def simple(v):
    return [round(float(x), 2) for x in np.atleast_1d(np.array(v, float))]


def squelette():
    v = lambda q: np.array([q[0] - commun.CX, commun.CD - q[1], commun.SOL - q[2]], float)
    return Corps({nom: (parent, v(a), v(b)) for nom, (parent, a, b) in commun.OS.items() if not nom.startswith(("crin_", "aile", "meche"))})


def lire():
    animations_bagarre.Atelier = Carnet
    ecrits, sortie = ecriture.gestes(), {}
    for nom, (duree, suite, boucle, mains, releve) in animations_bagarre.clips(squelette()).items():
        ou = ecrits.get(nom)
        sources = ou["poses"] if ou and ou["poses"] and len(ou["poses"]) == len(suite) else [None] * len(suite)
        poses = []
        for (u, (q, lieux)), source in zip(suite, sources):
            c = complet(q)
            pose = dict(u=round(float(u), 4), tronc=[simple(c[k]) for k in ("bassin", "dos", "torse")], tete=simple(c["tete"]), cale=[float(c["caleG"][0]), float(c["caleD"][0])])
            pose["lieux"] = {k: simple(v) for k, v in lieux.items() if v is not None and not isinstance(v, str)}
            pose["noms"] = {k: v for k, v in lieux.items() if isinstance(v, str) and k != "frappe"}
            if source is not None:
                v = {k: ecriture.nombre(n) for k, n in ecriture.valeurs(source).items() if k in ecriture.RETOUCHABLES and not ecriture.nommee(n)}
                # Ce qui n'est pas écrit vaut ce que dit P(...). Ce qui est calculé ne se retouche pas.
                calcules = [k for k, x in v.items() if x is None]
                pose |= dict(ligne=source.lineno, valeurs={k: x if isinstance(x, (int, float)) else list(x) for k, x in v.items() if x is not None}, calcules=calcules)
                pose |= {k: ecriture.nombre(ecriture.valeurs(source)[k]) for k in ("vire", "partage", "hanches") if k in ecriture.valeurs(source)}
            poses.append(pose)
        sortie[nom] = dict(duree=round(float(duree), 4), boucle=bool(boucle), fichier=ou["fichier"].name if ou else None, poses=poses,
                           passages={k: [round(float(u), 4) for u, _ in v] for k, v in mains.items()}, **({"releve": True} if releve else {}))
    # Du poignet au poing, comme `PAUME`, dans tendre.py : une partie de la longueur de sa main.
    os_ = squelette().os
    poing = {c: simple((os_["main." + c][2] - os_["main." + c][1]) * .75 * [1, -1, 1]) for c in "GD"}
    return dict(echelle=commun.ECH, avance=bagarre.AVANCE, poing=poing, gestes=sortie)


if __name__ == "__main__":
    vers = Path(__file__).with_name("poses.json")
    tout = lire()
    vers.write_text(json.dumps(tout, ensure_ascii=False, separators=(",", ":")), "utf8")
    poses = [p for g in tout["gestes"].values() for p in g["poses"]]
    print(len(tout["gestes"]), "gestes,", len(poses), "poses, dont", sum("valeurs" in p for p in poses), "à retoucher,", vers.stat().st_size // 1000, "ko")
