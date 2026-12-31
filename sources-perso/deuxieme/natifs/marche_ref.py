"""La marche, d'après la vidéo donnée par Théo (huit dessins de face, une seconde le cycle) : des pas presque sur une ligne,
les hanches qui roulent, le corps qui monte et descend, les bras souples qui balancent près du corps.

Usage : python marche_ref.py ATELIER.blend SORTIE.blend
Un pas est écrit (pied gauche posé, quatre dessins), l'autre est son miroir. La vidéo ne montre que la face : la longueur du pas est la nôtre.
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

# s : la jambe d'appui, o : l'autre : (avant(-) ou arrière(+) en m, hauteur de la semelle, pointe vers le bas en degrés).
# haut : le bassin monte ou descend. cote : les hanches vers la jambe d'appui. roulis : la hanche libre tombe. tour : le bassin tourne.
# bras : où va la main d'en face de la jambe d'appui, puis l'autre (devant -, derrière +).
PAS = [
    dict(nom="Contact", s=(-.27, 0, -18), o=(.27, 0, 32), haut=-.005, cote=.012, roulis=2, tour=9, bras=(-.15, .11)),
    dict(nom="Le corps descend", s=(-.13, 0, 0), o=(.30, .085, 48), haut=-.03, cote=.035, roulis=7, tour=6, bras=(-.11, .08)),
    dict(nom="Passage", s=(.02, 0, 0), o=(.05, .10, 28), haut=.004, cote=.042, roulis=6, tour=0, bras=(-.01, .01)),
    dict(nom="Le corps monte", s=(.15, 0, 4), o=(-.17, .06, -8), haut=.022, cote=.022, roulis=3, tour=-6, bras=(.08, -.08)),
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
        poses.poser_pied(arm, c, np.array([signe[c] * .062, y, cheville + h]), pointe, signe[c] * 8, releve=55)
        poses.au_sol(arm, c, pose=h == 0, mini=h)
    for c, devant in ((o, r["bras"][0]), (s, r["bras"][1])):
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        main = epaule + [signe[c] * .115, devant, -(bras * .955 - abs(devant) * .25)]
        poses.viser(arm, c, main, (epaule + main) / 2 + [signe[c] * .1, .16, 0])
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


main(*(Path(a).resolve() for a in sys.argv[1:3]))
