"""L'attente (« l'ancrage ») vue par `a_retoucher.py` : huit poses clés sur les 6,4 s du geste du jeu. Deux respirations, le poids qui passe et revient, un regard."""
import sequence as s

CLES = [dict(nom=n) for n in ("Repos", "Inspire", "Poids sur sa gauche", "Expire", "Repos", "Inspire", "Poids au milieu", "Expire")]


def courir(arm, u):
    s.attendre(arm, u)
