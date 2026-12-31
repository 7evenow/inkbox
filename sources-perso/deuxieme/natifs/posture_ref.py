"""La posture à l'arrêt, d'après le dessin donné par Théo : déhanchée, le poids sur sa jambe gauche, la droite ouverte, la main gauche sur la hanche.

Usage : python posture_ref.py ATELIER.blend SORTIE.blend
"""
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import poses_cles as poses  # noqa: E402
from mathutils import Matrix  # noqa: E402

# nom : (x, y, ouverture) de chaque pied : son x positif est sa gauche, elle regarde vers -y.
PIEDS = {"G": (.19, -.01, 6), "D": (-.25, -.03, -32)}


def poser(arm):
    jambe, _, cheville, demi = poses.mesures(arm)
    haut = jambe + cheville - .012
    for _ in range(4):
        # Le bassin poussé sur la jambe gauche, sa hanche droite qui tombe ; le buste revient, l'épaule gauche plus haute ; la tête se rattrape.
        poses.placer(arm, np.array([.075, 0, haut]), poses.angles(tourne=-4, cote=-9))
        poses.tourner(arm, "dos", poses.angles(penche=-2, cote=-6))
        poses.tourner(arm, "torse", poses.angles(penche=-4, tourne=3, cote=-9))
        poses.tourner(arm, "cou", poses.angles(cote=-1, tourne=6))
        poses.tourner(arm, "tete", poses.angles(penche=3, tourne=12, cote=10))
        bpy.context.view_layer.update()
        trop = 0
        for c, (x, y, _o) in PIEDS.items():
            hanche = np.array(arm.pose.bones[f"cuisse.{c}"].head)
            trop = max(trop, np.linalg.norm(hanche - [x, y, cheville]) - jambe * .992)
        if trop <= 0:
            break
        haut -= trop * 1.1
    for c, (x, y, ouvert) in PIEDS.items():
        poses.poser_pied(arm, c, np.array([x, y, cheville]), 0, ouvert, releve=45)
        poses.au_sol(arm, c)
    bpy.context.view_layer.update()
    # La main gauche sur la hanche, le coude franchement dehors.
    epaule = np.array(arm.pose.bones["bras.G"].head)
    hanche = np.array(arm.pose.bones["cuisse.G"].head)
    poses.viser(arm, "G", hanche + [.085, -.025, .115], epaule + [.21, .07, -.09])
    atelier.fermer(arm, "G", "naturelle")
    # Le bras droit pend, un peu écarté, la main souple.
    bpy.context.view_layer.update()
    epaule = np.array(arm.pose.bones["bras.D"].head)
    poses.viser(arm, "D", epaule + [-.1, -.035, -.445], epaule + [-.09, .045, -.22])
    atelier.fermer(arm, "D", "naturelle")


def main(blend, sortie):
    arm = atelier.ouvrir(blend)
    scene = bpy.context.scene
    scene.frame_set(1)
    for b in arm.pose.bones:
        b.matrix_basis = Matrix()
    poser(arm)
    poses.figer(arm, 1)
    scene.timeline_markers.new("Posture à l'arrêt", frame=1)
    print(f"semelles {poses.semelle('G'):+.3f} {poses.semelle('D'):+.3f}  hanche {arm.pose.bones['bassin'].head.z:.2f}")
    scene.frame_start = scene.frame_end = 1
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)


main(*(Path(a).resolve() for a in sys.argv[1:3]))
