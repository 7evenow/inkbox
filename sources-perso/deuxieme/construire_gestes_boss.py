"""Les gestes ajoutés depuis les combats de boss : sa grande vrille, sa grosse explosion à distance, et les gestes du final. Son modèle, lui, ne change pas : le jeu ajoute ces gestes aux siens.

Usage : python construire_gestes_boss.py DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py)
Puis : npm run alleger-gestes -- DOSSIER_DE_SORTIE/deuxieme.glb src/persos/deuxieme/boss.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import animations_bagarre  # noqa: E402
import animations_explosions  # noqa: E402
import construire_deuxieme  # noqa: E402

GESTES = {"Grande vrille", "Tir", "Tir charge", "Final pied", "Final poing", "Final mains", "Final propulsion", "Final retombee", "Final envol", "Final jet D", "Final jet G", "Final dash", "Final frein"}

if __name__ == "__main__":
    tous = animations_bagarre.clips
    animations_bagarre.clips = lambda corps: tous(corps, GESTES)
    animations_explosions.clips = lambda: {}
    construire_deuxieme.construire(Path(sys.argv[1]).resolve())
