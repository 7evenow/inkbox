"""Construit les PNJ : toutes leurs pièces, à mélanger dans le jeu, posées sur le squelette commun, et les animations qu'ils partagent.
Les ennemis se construisent avec les mêmes outils : voir `ennemis/construire_ennemis.py`.

Usage : python construire_pnj.py DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py)
Puis : npm run alleger-perso -- DOSSIER_DE_SORTIE/pnj.glb src/pnj/pnj.glb
"""
import json
import os
import sys
from importlib import import_module
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import animations  # noqa: E402
import construire_perso as commun  # noqa: E402
from outils import degre  # noqa: E402

MATIERES = ("Peau PeauOmbre TraitPeau Cheveux TraitCheveux Haut HautOmbre Dessous Bas BasOmbre Collant Chaussure Semelle Accent Cuir Metal Monture Verre Ecran Iris IrisFonce Trait Blanc Masque Crete Marque Tatouage Acier Lame Bois Ruban Laiton Maillot Rase").split()
PIECES = []


def piece(nom, p, matiere, poids, formes="", dessin=False, support=None, alleger=0, **reglages):
    if support:
        commun.SUPPORTS["+".join(support)] = support
        poids = "+".join(support)
    triangles = sum(len(q) - 2 for q in p[1])
    if alleger and alleger < triangles:                     # `alleger` : le nombre de triangles qu'il doit en rester
        reglages["alleger"] = alleger / triangles * len(p[1])
    # Le jeu compte les pièces qui se voient ensemble : deux torses à choisir n'en font qu'une.
    if dessin or "_" in nom:
        reglages.setdefault("meme", "Dessin" if dessin else nom.split("_")[0])
    PIECES.append(dict(nom=nom, piece=p, matiere=matiere, poids=poids, formes=formes, dessin=dessin, **reglages))


def poids(groupe, p, anciens):
    """Comment les os portent les pièces que les persos principaux n'ont pas."""
    x, d, y = p.T
    cote = (x > commun.CX).astype(float)
    if groupe == "bras_nus":
        return commun.deux_cotes(p, lambda c: commun.chaine(p, [f"epaule.{c}", f"bras.{c}", f"avantbras.{c}", f"main.{c}"], [30, 26, 12]), np.zeros(len(p)))
    if groupe == "main":
        return {"main.G": cote, "main.D": 1 - cote}
    if groupe == "phalanges":
        return {"doigts.G": cote, "doigts.D": 1 - cote}
    if groupe == "jambes_droites":
        # Le même pantalon que celui du premier, sans la toile qui bouffe quand il court.
        return commun.deux_cotes(p, lambda c: droites(p, c), 26 * degre(y, 684, 655))
    if groupe in ("jupe", "manteau"):
        tronc = commun.chaine(p, ["bassin", "dos", "torse"], [38, 45])
        t = degre(y, 520, 620)
        bas_ = t * .62 * degre(y, 740, 860)
        g = degre(x, commun.CX - 62, commun.CX + 62)
        tient = 1 - t * .82
        return {k: v * tient for k, v in tronc.items()} | {"cuisse.G": (t * .82 - bas_) * g, "cuisse.D": (t * .82 - bas_) * (1 - g), "mollet.G": bas_ * g, "mollet.D": bas_ * (1 - g)}
    if groupe == "queue":
        n = degre(d, 668, 630) * .95
        return {"tete": 1 - n, "arriere": n}
    if groupe == "couettes":
        n = degre(np.abs(x - commun.CX), 100, 122) * .95
        return {"tete": 1 - n, "cote.G": n * cote, "cote.D": n * (1 - cote)}
    return anciens(groupe, p)


def droites(p, c):
    y, e = p[:, 2], np.abs(p[:, 0] - commun.CX)
    w = commun.chaine(p, ["bassin", f"cuisse.{c}", f"mollet.{c}"], [40, 40])
    f = .75 * degre(e, 62, 8) * degre(y, 705, 650)
    w = {k: v * (1 - f) for k, v in w.items()}
    return w | {"bassin": w["bassin"] + f}


def corps_anime():
    v = lambda q: np.array([q[0] - commun.CX, commun.CD - q[1], commun.SOL - q[2]], float)
    pts, poids_ = [], {k: [] for k in commun.OS}
    for nom in ("Semelles", "Pantalon_ample", "Torse_sweat", "Mains"):
        px, _, w = commun.FAITS[nom]
        pts.append(np.stack([px[:, 0] - commun.CX, commun.CD - px[:, 1], commun.SOL - px[:, 2]], 1)[::3])
        for k in commun.OS:
            poids_[k].append(w[k][::3] if k in w else np.zeros(len(pts[-1])))
    poids_ = {k: np.concatenate(q) for k, q in poids_.items()}
    return animations.Corps({k: (p, v(a), v(b)) for k, (p, a, b) in commun.OS.items()}, np.concatenate(pts), {k: q for k, q in poids_.items() if q.any()})


def construire(sortie, nom="pnj", modules=("visages", "coiffures", "habits"), gestes="animations_pnj", etoffe=lambda formes, matiere: matiere):
    """`etoffe` : la matière de chaque pièce, selon le nom qu'elle porte dans le jeu. Rien, si elle ne sert pas."""
    def choisir(nom, p, matiere, poids, formes="", **reglages):
        if voulue := etoffe(formes, matiere):
            piece(nom, p, voulue, poids, formes, **reglages)
    for module in modules:
        import_module(module).tout(choisir)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = animations.IPS
    # Leurs vraies couleurs sont dans le jeu. Ici, il suffit qu'elles soient toutes différentes : deux matières égales seraient fondues en une.
    commun.COULEURS = {nom: (40 + 7 * i, 200 - 6 * i, 90 + 5 * i) for i, nom in enumerate(MATIERES)}
    commun.OS = {nom: os_ for nom, os_ in commun.OS.items() if not nom.startswith(("crin_", "aile", "meche"))}
    anciens = commun.poids
    commun.poids = lambda groupe, p: poids(groupe, p, anciens)
    commun.matieres()
    obs = [commun.ajouter(q | {"couche": i}) for i, q in enumerate(PIECES)]
    arm = commun.squelette()
    total = 0
    for o in obs:
        o.parent = arm
        o.modifiers.new("Squelette", "ARMATURE").object = arm
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        total += n
        print(f"{o.name:30s} {n:6d}  {o['formes']}")
    print("TOTAL", total, "PIECES", len(obs))
    clips = {} if os.environ.get("SANS_CLIPS") else import_module(gestes).clips()
    if clips:
        commun.animer(arm, corps_anime(), clips, ())
    else:
        arm["animations"] = json.dumps({})
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / f"{nom}.glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_extras=True, export_skins=True,
                              export_animations=bool(clips), export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
