"""Les gestes d'un perso qui encaisse (encaisses.py). Rangés à part : son modèle reste tel quel, le jeu les ajoute aux siens.

Usage : python construire_encaisses.py lui|elle DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py)
Puis : npm run alleger-gestes -- DOSSIER_DE_SORTIE/perso.glb src/persos/premier/encaisses.glb
  ou : npm run alleger-gestes -- DOSSIER_DE_SORTIE/deuxieme.glb src/persos/deuxieme/encaisses.glb
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI / "deuxieme")]
import animations  # noqa: E402
import encaisses  # noqa: E402

if __name__ == "__main__":
    qui, sortie = sys.argv[1], Path(sys.argv[2]).resolve()
    if qui == "elle":
        import animations_bagarre
        import animations_explosions
        import construire_deuxieme

        animations_bagarre.clips = lambda corps: encaisses.clips("elle")
        animations_explosions.clips = lambda: {}
        construire_deuxieme.construire(sortie)
    else:
        import construire_perso

        animations.clips = lambda: encaisses.clips("lui")
        construire_perso.construire(sortie)
