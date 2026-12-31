"""Théo refait la pose 1 de l'attente : les sept autres repartent d'elle, avec le même petit mouvement qu'avant (souffle, poids, regard).

Usage : python suivre_repos.py AVANT.blend RETOUCHE.blend SORTIE.json     écrit les clés des poses 2 à 8, à poser dans le fichier ouvert. La pose 1 ne change pas.
"""
import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import autour_d_envol as a  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402

IMAGES = range(48, 384, 48)
MOBILES = [n for n in a.HAUT_DU_CORPS + a.BOUTS if not n.startswith(("Pied", "Genou"))]


def lire(fichier):
    bpy.ops.wm.open_mainfile(filepath=str(fichier))
    arm = bpy.data.objects["Perso"]
    return arm, {k: a.montrer(arm, k) for k in (0, *IMAGES)}


def adapter(avant, retouche):
    _, vieux = lire(avant)
    arm, la = lire(retouche)
    for k in IMAGES:
        bpy.context.scene.frame_set(k)
        for nom in MOBILES:  # les parents d'abord : chaque os bouge comme avant, vu de l'extérieur, mais depuis la nouvelle pose
            v0, v, t0 = vieux[0][nom], vieux[k][nom], la[0][nom]
            tour = v.to_quaternion() @ v0.to_quaternion().inverted() @ t0.to_quaternion()
            arm.pose.bones[nom].matrix = Matrix.LocRotScale(t0.translation + v.translation - v0.translation, tour, None)
            bpy.context.view_layer.update()
        for nom in MOBILES:
            a.noter(arm, nom, k)
    a.finir(arm)
    return arm


if __name__ == "__main__":
    avant, retouche, sortie = (Path(p).resolve() for p in sys.argv[1:4])
    arm = adapter(avant, retouche)
    cles = [[f.data_path, f.array_index, [k.co.y for k in f.keyframe_points]] for f in arm.animation_data.action.layers[0].strips[0].channelbags[0].fcurves]
    sortie.write_text(json.dumps(cles))
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie.with_suffix(".blend")), compress=True)
