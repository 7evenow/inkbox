"""Écrit dans les sources du deuxième perso les retouches faites à la main dans le studio : chaque nombre changé remplace le nombre écrit au même endroit, et rien d'autre ne bouge.

Usage : python outils/studio/retoucher.py retouches.json     (Python seul suffit ; --essai : montre sans écrire)
`retouches.json` : [{"geste": "Grand swing", "pose": 2, "valeurs": {"d": [10, 740, 800], "tour": 70}}, …], comme le studio les enregistre.
Ensuite : recalculer ces gestes, refaire `poses.json`, et reconstruire le studio.
"""
import json
import math
import sys
from pathlib import Path

import ecriture

TAILLES = {k: 1 if k in ("avant", "gauche", "tour", "regarde", "menton") else 3 for k in ecriture.RETOUCHABLES}


def ecrit(v):
    un = lambda x: f"{round(x)}"
    return un(v) if isinstance(v, (int, float)) else "(" + ", ".join(map(un, v)) + ")"


def verifier(nom, v):
    if nom not in TAILLES:
        raise SystemExit(f"« {nom} » ne se retouche pas")
    nombres = [v] if isinstance(v, (int, float)) else v
    if isinstance(v, bool) or not isinstance(nombres, list) or len(nombres) != TAILLES[nom] or not all(isinstance(x, (int, float)) and math.isfinite(x) and abs(x) < 3000 for x in nombres):
        raise SystemExit(f"valeur refusée pour « {nom} » : {v!r}")
    return v


def retoucher(retouches, essai=False):
    gestes, par_fichier = ecriture.gestes(), {}
    for r in retouches:
        ou = gestes.get(r["geste"])
        if not ou or not ou["poses"] or not 0 <= r["pose"] < len(ou["poses"]) or ou["poses"][r["pose"]] is None:
            raise SystemExit(f"« {r['geste']} », pose {r['pose']} : pas une pose qu'on peut retoucher")
        appel = ou["poses"][r["pose"]]
        la = ecriture.valeurs(appel)
        for nom, v in r["valeurs"].items():
            texte = ecrit(verifier(nom, v))
            noeud = la.get(nom)
            if noeud is None:
                # Rien n'était écrit : la valeur s'ajoute après les premières.
                fin = appel.args[-1]
                place = (fin.end_lineno, fin.end_col_offset, fin.end_lineno, fin.end_col_offset)
                avant, texte = "", f", {nom}={texte}"
            else:
                avant = noeud.value if ecriture.nommee(noeud) else ecriture.nombre(noeud)
                if avant is None:
                    raise SystemExit(f"« {r['geste']} », pose {r['pose']} : « {nom} » est calculé, à reprendre à la main")
                place = (noeud.lineno, noeud.col_offset, noeud.end_lineno, noeud.end_col_offset)
                avant = avant if isinstance(avant, str) else ecrit(avant)
            if texte != avant:
                par_fichier.setdefault(ou["fichier"], []).append((place, texte))
                print(f"{r['geste']}, pose {r['pose']} ({ou['fichier'].name}:{appel.lineno}) : {nom} {avant or '(rien)'} -> {texte.removeprefix(', ')}")
    for fichier, changements in par_fichier.items():
        # Python compte les colonnes en octets.
        lignes = fichier.read_bytes().split(b"\n")
        for (l1, c1, l2, c2), texte in sorted(changements, reverse=True):
            debut, suite = lignes[l1 - 1][:c1], lignes[l2 - 1][c2:]
            lignes[l1 - 1:l2] = [debut + texte.encode() + suite]
        if not essai:
            fichier.write_bytes(b"\n".join(lignes))
    print(sum(map(len, par_fichier.values())), "nombres changés" + (" (essai, rien d'écrit)" if essai else ""))


if __name__ == "__main__":
    fichiers = [a for a in sys.argv[1:] if a != "--essai"]
    retoucher(json.loads(Path(fichiers[0]).read_text("utf8")), "--essai" in sys.argv)
