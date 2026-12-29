"""Construit les gestes de la fuite : un squelette et ses mouvements, sans corps.

Usage : python construire_fuite.py DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py)
Puis : npm run alleger-gestes -- DOSSIER_DE_SORTIE/fuite.glb src/cinematique/fuite/gestes.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent / "rue"), str(ICI.parent / "ennemis"), str(ICI.parent / "pnj"), str(ICI.parent / "combat"), str(ICI.parent)]
import construire_pnj  # noqa: E402

# Un corps ne sert qu'à caler les pieds : il n'entre pas dans le jeu.
SEMELLES = {"", "sweat", "capuche_baissee", "ample", "lacets"}

if __name__ == "__main__":
    construire_pnj.construire(Path(sys.argv[1]).resolve(), "fuite", ("visages", "coiffures", "habits"), "animations_fuite", lambda formes, matiere: matiere if formes in SEMELLES else None)
