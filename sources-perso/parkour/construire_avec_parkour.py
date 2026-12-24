"""Construit le perso avec toutes ses animations, celles du parkour comprises.

Usage : python construire_avec_parkour.py DOSSIER_DE_SORTIE

Les autres modules (construire_perso.py, animations.py, pieces.py…) sont dans le dossier du dessus.
Le résultat (perso.glb) est ensuite allégé pour le jeu : node outils/alleger-perso.mjs perso.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import animations  # noqa: E402
import animations_parkour  # noqa: E402
import construire_perso  # noqa: E402

animations_parkour.installer(animations)
construire_perso.construire(Path(sys.argv[1]).resolve())
