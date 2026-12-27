"""Retrouve, dans les fichiers de `sources-perso/deuxieme/`, l'endroit exact où chaque pose de combat est écrite. Sert à `poses.py` (lire) et à `retoucher.py` (écrire)."""
import ast
from pathlib import Path

SOURCES = Path(__file__).resolve().parents[2] / "sources-perso"
DOSSIER = SOURCES / "deuxieme"
FICHIERS = ("coups_poings", "coups_pieds", "coups_situations", "coups_en_l_air", "coups_elances", "entre_deux_coups", "garde_et_contres", "esquives", "coups_de_grace", "speciaux")
# Les premières valeurs de P(...), dans l'ordre, et celles de pieds(...).
EN_TETE = ("ou", "avant", "gauche", "tour", "regarde", "menton", "vire", "partage", "bosse")
PIEDS = ("pasG", "pasD", "planteG", "planteD")
# Ce qui se retouche dans le studio.
RETOUCHABLES = ("ou", "avant", "gauche", "tour", "regarde", "menton", "g", "d", "cg", "cd", "pasG", "pasD")


def nombre(noeud):
    """La valeur écrite là, si ce ne sont que des nombres. Un calcul ne se retouche pas."""
    try:
        return ast.literal_eval(noeud)
    except ValueError:
        return None


def nommee(noeud):
    """Une place qui a un nom, comme "garde" : voir `PLACES`, dans tendre.py. Une retouche la remplace par un point."""
    return isinstance(noeud, ast.Constant) and isinstance(noeud.value, str)


def valeurs(appel):
    """Les nombres écrits dans un P(...) : nom -> l'endroit du fichier où chacun est."""
    v = dict(zip(EN_TETE, appel.args))
    for k in appel.keywords:
        if k.arg:
            v[k.arg] = k.value
        elif isinstance(k.value, ast.Call) and getattr(k.value.func, "id", "") == "pieds":
            v |= dict(zip(PIEDS, k.value.args))
    return v


def gestes():
    """Chaque geste : son nom -> son fichier, et ses poses dans l'ordre. Une pose qui n'est pas un simple P(...) est partagée ou calculée : None."""
    trouves = {}
    for nom in FICHIERS:
        chemin = DOSSIER / f"{nom}.py"
        for appel in ast.walk(ast.parse(chemin.read_text("utf8"))):
            if not isinstance(appel, ast.Call):
                continue
            scene = getattr(appel.func, "id", "") == "scene"
            if not scene and getattr(appel.func, "attr", "") != "ajout":
                continue
            quoi, suite = (appel.args[1], appel.args[4]) if scene else (appel.args[0], appel.args[2])
            if not isinstance(quoi, ast.Constant) or not isinstance(suite, ast.List):
                continue
            poses = []
            for un in suite.elts:
                p = un.elts[1] if isinstance(un, ast.Tuple) else None
                poses.append(p if isinstance(p, ast.Call) and getattr(p.func, "id", "") == "P" else None)
            etoile = any(isinstance(un, ast.Starred) for un in suite.elts)
            trouves[quoi.value] = dict(fichier=chemin, ligne=appel.lineno, poses=None if etoile else poses)
    return trouves
