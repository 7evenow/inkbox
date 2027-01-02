"""Construit le deuxième perso : ses pièces, posées sur le squelette commun, et les animations qui ne sont qu'à elle. Pour le reste, elle joue celles que tous partagent.

Usage : python construire_deuxieme.py DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py)
Puis : npm run alleger-gestes -- DOSSIER_DE_SORTIE/deuxieme.glb src/persos/deuxieme/gestes.glb
Seuls ses gestes viennent d'ici : le jeu les transpose sur le corps commun. Son corps et ses habits viennent de ../commun/construire_habille.py.
"""
import os
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import animations  # noqa: E402
import animations_bagarre  # noqa: E402
import animations_explosions  # noqa: E402
import construire_perso as commun  # noqa: E402
import souplesse  # noqa: E402

COULEURS = {
    "PeauBrune": (189, 121, 97), "PeauBruneOmbre": (140, 76, 60), "PeauBruneCou": (166, 99, 78), "Sable": (228, 188, 153), "TraitSable": (92, 62, 42), "TraitBrun": (74, 36, 28),
    "IrisRouge": (206, 30, 14), "IrisRougeFonce": (140, 8, 4), "IrisRougeClair": (252, 92, 34), "Orange": (254, 110, 8), "OrangeOmbre": (178, 66, 4), "Menthe": (119, 249, 175), "MentheOmbre": (40, 150, 104),
    "Cuir": (78, 45, 16), "Charbon": (58, 55, 61), "CharbonOmbre": (25, 22, 29), "Nuit": (24, 21, 30), "Trait": (8, 7, 11), "Blanc": (255, 255, 255),
}
PIECES = []


def piece(nom, p, matiere, poids, formes="", dessin=False, **reglages):
    PIECES.append(dict(nom=nom, piece=p, matiere=matiere, poids=poids, formes=formes, dessin=dessin, **reglages))


def corps_anime():
    """Squelette de calcul des animations, avec un échantillon de sa surface pour trouver le point le plus bas."""
    v = lambda q: np.array([q[0] - commun.CX, commun.CD - q[1], commun.SOL - q[2]], float)
    pts, poids = [], {k: [] for k in commun.OS}
    for px, _, w in commun.FAITS.values():
        pts.append(np.stack([px[:, 0] - commun.CX, commun.CD - px[:, 1], commun.SOL - px[:, 2]], 1)[::9])
        for k in commun.OS:
            poids[k].append(w[k][::9] if k in w else np.zeros(len(pts[-1])))
    poids = {k: np.concatenate(x) for k, x in poids.items()}
    return animations.Corps({k: (p, v(a), v(b)) for k, (p, a, b) in commun.OS.items()}, np.concatenate(pts), {k: x for k, x in poids.items() if x.any()})


def construire(sortie):
    from importlib import import_module
    for module in os.environ.get("MODULES", "tete,cheveux,veste,bas").split(","):       # pour un essai rapide : MODULES=tete,cheveux
        import_module(module).tout(piece)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = animations.IPS
    commun.COULEURS = COULEURS
    commun.OS = {nom: os_ for nom, os_ in commun.OS.items() if not nom.startswith(("crin_", "aile", "meche"))} | souplesse.OS
    commun.SUPPORTS = souplesse.SUPPORTS
    anciens = commun.poids
    commun.poids = lambda groupe, p: souplesse.poids(groupe, p, commun, anciens)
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
        print(f"{o.name:30s} {n:6d}")
    print("TOTAL", total, "OS", len(commun.OS), "PIECES", len(obs))
    # Ses mèches et ses étoffes vivent dans le jeu (affichage/souplesse.ts) : aucune animation ne les tient.
    corps = corps_anime()
    commun.animer(arm, corps, animations_explosions.clips() | animations_bagarre.clips(corps), tuple(souplesse.OS))
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / "deuxieme.glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_extras=True, export_skins=True,
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie / "deuxieme.blend"), compress=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
