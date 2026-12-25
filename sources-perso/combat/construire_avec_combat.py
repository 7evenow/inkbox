"""Construit le perso avec toutes ses animations : à pied, parkour, pouvoirs et combat.

Usage : python construire_avec_combat.py DOSSIER_DE_SORTIE

Les autres modules sont dans le dossier du dessus, et dans ses dossiers « parkour » et « pouvoirs ».
Le résultat (perso.glb) est ensuite allégé pour le jeu : npm run alleger-perso -- chemin/vers/perso.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "parkour"), str(ICI.parent / "pouvoirs")]
import animations  # noqa: E402
import animations_air  # noqa: E402
import animations_combat  # noqa: E402
import animations_contre  # noqa: E402
import animations_coups  # noqa: E402
import animations_elans  # noqa: E402
import animations_esquive  # noqa: E402
import animations_finishers  # noqa: E402
import animations_formes  # noqa: E402
import animations_fouet  # noqa: E402
import animations_garde  # noqa: E402
import animations_lame  # noqa: E402
import animations_lourds  # noqa: E402
import animations_lourds_tentacules  # noqa: E402
import animations_parkour  # noqa: E402
import animations_poings  # noqa: E402
import animations_pouvoirs  # noqa: E402
import animations_reactions  # noqa: E402
import animations_ripostes  # noqa: E402
import animations_speciaux  # noqa: E402
import animations_tentacules  # noqa: E402
import construire_perso  # noqa: E402

animations_parkour.installer(animations)
animations_pouvoirs.installer(animations)
animations_combat.installer(animations)
animations_esquive.installer(animations)
animations_coups.installer(animations)
animations_poings.installer(animations)
animations_air.installer(animations)
animations_reactions.installer(animations)
animations_formes.installer(animations)
animations_lame.installer(animations)
animations_contre.installer(animations)
animations_garde.installer(animations)
animations_ripostes.installer(animations)
animations_fouet.installer(animations)
animations_elans.installer(animations)
animations_speciaux.installer(animations)
animations_finishers.installer(animations)
animations_tentacules.installer(animations)
animations_lourds.installer(animations)
animations_lourds_tentacules.installer(animations)
construire_perso.construire(Path(sys.argv[1]).resolve())
