"""Après le freinage, elle revient à son attente en deux petits pas : sans cela, ses pieds glisseraient pendant que le jeu fond d'une pose à l'autre.

Usage : python retour.py FREIN.blend ATTENTE.blend  (écrit `retour.json`, que `sequence.py` met dans le jeu)
Part de sa dernière pose (« Redressement », 48) et finit sur « 1 Repos ». Ses fichiers ne sont pas modifiés.
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import bpy  # noqa: E402
import relire  # noqa: E402

DEPART, FIN = 48, 84
# Pied par pied : quand il quitte le sol, quand il s'y repose.
PAS = {"Pied droit": (48, 65), "Pied gauche": (66, 82)}
HAUTEUR = .06


def pose(fichier, image):
    bpy.ops.wm.open_mainfile(filepath=str(fichier))
    bpy.context.scene.frame_set(image)
    return {b.name: b.matrix_basis.copy() for b in bpy.data.objects["Perso"].pose.bones}


def main(frein, attente):
    repos = pose(attente, 0)
    la = pose(frein, DEPART)  # ce fichier reste ouvert, et n'est pas enregistré
    arm, scene = bpy.data.objects["Perso"], bpy.context.scene
    arm.animation_data_clear()

    def noter(nom, image, m):
        b = arm.pose.bones[nom]
        b.rotation_mode = "QUATERNION"
        b.matrix_basis = m
        for quoi in ("location", "rotation_quaternion"):
            b.keyframe_insert(quoi, frame=image)

    for nom in la:
        depart, arrivee = PAS.get(nom, (DEPART, FIN))
        noter(nom, DEPART, la[nom])
        noter(nom, depart, la[nom])
        noter(nom, arrivee, repos[nom])
        noter(nom, FIN, repos[nom])
    for nom, (depart, arrivee) in PAS.items():
        milieu = (depart + arrivee) // 2
        scene.frame_set(milieu)
        bpy.context.view_layer.update()
        b = arm.pose.bones[nom]
        m = b.matrix.copy()
        m.translation.z += HAUTEUR
        b.matrix = m
        b.keyframe_insert("location", frame=milieu)
    temporaire = ICI / "retour-temporaire.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(temporaire), copy=True)
    relire.tout(temporaire, "retour", 1, FIN, debut=DEPART)
    temporaire.unlink()


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]))
