"""Construit le perso avec toutes ses animations : à pied, parkour et pouvoirs.

Usage : python construire_avec_pouvoirs.py DOSSIER_DE_SORTIE

Les autres modules sont à côté, dans le dossier du dessus, ou dans son dossier « parkour ».
Le résultat (perso.glb) est ensuite allégé pour le jeu : npm run decouper-premier -- chemin/vers/perso.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "parkour")]
import animations  # noqa: E402
import animations_parkour  # noqa: E402
import animations_pouvoirs  # noqa: E402
import construire_perso  # noqa: E402

animations_parkour.installer(animations)
animations_pouvoirs.installer(animations)
construire_perso.construire(Path(sys.argv[1]).resolve())
