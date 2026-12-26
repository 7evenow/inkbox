"""Construit les ennemis : les pièces des PNJ qui leur vont, les leurs, leurs armes, et leurs gestes.

Usage : python construire_ennemis.py DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py)
Puis : npm run alleger-perso -- DOSSIER_DE_SORTIE/ennemi.glb src/ennemis/ennemi.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent / "pnj"), str(ICI.parent)]
import construire_pnj  # noqa: E402

DES_PNJ = {"", "severe", "las", "amande", "epais", "fronces", "fins", "moue", "coin", "neutre", "oreilles", "barbe", "moustache", "solaires", "ras", "pics", "queue", "tresses", "casquette", "bonnet", "dessous_courts",
           "sweat", "capuche", "capuche_baissee", "sous_capuche", "tshirt", "bras_nus", "ample", "droit", "fusele", "ceinture", "lacets", "bottes"}
A_EUX = {"foulard", "crane", "cagoule", "crete", "cicatrice", "pansement", "costaud", "debardeur", "collier", "blouson", "gilet", "clous", "tatouages", "tatouages_costaud", "bandes", "poignets_cloutes",
         "poches_cargo", "bandes_jogging", "dechire", "chaine", "brassard", "brassard_nu", "couteau", "batte", "batte_cloutee", "tuyau", "poing"}

# Sous un gilet, un maillot n'est pas de la même couleur. Un crâne rasé tire sur la peau.
AUTREMENT = {("tshirt", "Haut"): "Maillot", ("ras", "Cheveux"): "Rase"}


def etoffe(formes, matiere):
    if formes not in DES_PNJ | A_EUX:
        return None
    return AUTREMENT.get((formes, matiere), matiere)


if __name__ == "__main__":
    construire_pnj.construire(Path(sys.argv[1]).resolve(), "ennemi", ("visages", "coiffures", "habits", "tetes", "tenues", "armes"), "animations_ennemis", etoffe)
