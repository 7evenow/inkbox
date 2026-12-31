"""La marche, d'après la vidéo donnée par Théo (huit dessins de face, une seconde le cycle) : des pas presque sur une ligne,
les hanches qui roulent, le corps qui monte et descend, les bras souples qui balancent près du corps.

Usage : python marche_ref.py ATELIER.blend SORTIE.blend
Un pas est écrit (pied gauche posé, quatre dessins), l'autre est son miroir. La vidéo ne montre que la face : la longueur du pas est la nôtre.
"""
import sys
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation as R

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import poses_cles as poses  # noqa: E402
from mathutils import Matrix  # noqa: E402

# s : la jambe d'appui, o : l'autre : (avant(-) ou arrière(+) en m, hauteur de la semelle, pointe vers le bas en degrés).
# haut : le bassin monte ou descend. cote : les hanches vers la jambe d'appui. roulis : la hanche libre tombe. tour : le bassin tourne.
# libre, autre : la main d'en face de la jambe d'appui, puis l'autre : (devant(-) ou derrière(+), écartée de l'épaule), en m.
PAS = [
    dict(nom="Contact", s=(-.23, 0, -14), o=(.23, 0, 28), haut=-.004, cote=.012, roulis=3, tour=6, libre=(-.14, .095), autre=(.075, .09)),
    dict(nom="Le corps descend", s=(-.11, 0, 0), o=(.25, .07, 40), haut=-.02, cote=.028, roulis=6, tour=4, libre=(-.15, .10), autre=(.08, .09)),
    dict(nom="Passage", s=(.02, 0, 0), o=(.04, .08, 22), haut=.004, cote=.036, roulis=5, tour=0, libre=(-.06, .095), autre=(.035, .095)),
    dict(nom="Le corps monte", s=(.13, 0, 4), o=(-.15, .05, -6), haut=.015, cote=.02, roulis=2, tour=-4, libre=(.025, .092), autre=(-.05, .098)),
]


def poser(arm, r, s):
    o = "D" if s == "G" else "G"
    signe = {"G": 1, "D": -1}
    g = signe[s]  # +1 : appui à gauche
    jambe, bras, cheville, demi = poses.mesures(arm)
    tour, roulis = -g * r["tour"], -g * r["roulis"]
    poses.placer(arm, np.array([g * r["cote"], 0, jambe + cheville - .045 + r["haut"]]), poses.angles(penche=2, tourne=tour, cote=roulis))
    poses.tourner(arm, "dos", poses.angles(penche=3, tourne=-tour * .2, cote=-roulis * .4))
    poses.tourner(arm, "torse", poses.angles(penche=3, tourne=-tour * .8, cote=-roulis * .7))
    poses.tourner(arm, "cou", poses.angles(penche=3, cote=-roulis * .3))
    poses.tourner(arm, "tete", poses.angles(penche=8, tourne=5, cote=-3))
    bpy.context.view_layer.update()
    for c, (y, h, pointe) in ((s, r["s"]), (o, r["o"])):
        poses.poser_pied(arm, c, np.array([signe[c] * .052, y, cheville + h]), pointe, signe[c] * 8, releve=55)
        poses.au_sol(arm, c, pose=h == 0, mini=h)
    for c, (devant, dehors) in ((o, r["libre"]), (s, r["autre"])):
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        chute = np.sqrt(max(0, (bras * .965) ** 2 - devant ** 2 - dehors ** 2))
        main = epaule + [signe[c] * dehors, devant, -chute]
        # Le coude reste près du corps : la main s'écarte plus que lui, en souplesse.
        poses.viser(arm, c, main, (epaule + main) / 2 + [signe[c] * .03, .16, 0])
        # Le poignet relevé, la main évasée vers l'extérieur, d'autant plus qu'elle est loin du corps.
        poignee = bpy.data.objects[f"main.{c}"]
        evase = R.from_euler("y", -signe[c] * dehors * 190, degrees=True)
        poignee.rotation_quaternion = poses.m(evase).to_quaternion() @ poignee.rotation_quaternion
        atelier.fermer(arm, c, "naturelle")


def main(blend, sortie):
    arm = atelier.ouvrir(blend)
    scene = bpy.context.scene
    for image in range(1, 9):
        k, s = (image - 1) % 4, "G" if image <= 4 else "D"
        scene.frame_set(image)
        for b in arm.pose.bones:
            b.matrix_basis = Matrix()
        poser(arm, PAS[k], s)
        poses.figer(arm, image)
        scene.timeline_markers.new(f"Marche {image} : {PAS[k]['nom']}", frame=image)
        print(image, PAS[k]["nom"], f"semelles {poses.semelle('G'):+.3f} {poses.semelle('D'):+.3f}")
    for act in bpy.data.actions:
        for couche in act.layers:
            for bande in couche.strips:
                for sac in bande.channelbags:
                    for courbe in sac.fcurves:
                        for point in courbe.keyframe_points:
                            point.interpolation = "CONSTANT"
    scene.frame_start, scene.frame_end = 1, 8
    scene.frame_set(1)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]))
