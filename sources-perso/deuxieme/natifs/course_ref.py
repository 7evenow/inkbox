"""La course, d'après le dessin donné par Théo (huit images de profil) : poings qui pompent, buste penché, talon qui remonte.

Usage : python course_ref.py ATELIER.blend SORTIE.blend
Les points sont relevés sur le dessin (en pixels, elle y avance vers la droite, y vers le bas) : seules les directions des membres comptent,
reportées sur ses longueurs à elle. Quatre images relevées, les quatre autres sont les mêmes avec les côtés échangés.
"""
import math
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import poses_cles as poses  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

# s : la jambe qui vient de se poser ; o : l'autre. avant, arriere : le bras en avant et en arrière (lequel des deux côtés, voir AVANT).
# jambe : (hanche, genou, cheville, pointe du pied vers le bas en degrés, posée).
# bras : (le haut du bras, l'avant-bras), en degrés depuis la verticale vers le bas, + vers l'avant. Relevés puis repliés : sur elle, un coude presque tendu fait raide.
# buste : de combien il penche. haut : à quelle hauteur passe la semelle la plus basse, en mètres.
IMAGES = [
    dict(nom="Contact", buste=26, haut=0, tourne=9,
         s=((385, 400), (465, 560), (508, 718), -28, True), o=((385, 400), (255, 550), (88, 478), 102, False),
         avant=(45, 128), arriere=(-72, -6)),
    dict(nom="Appui", buste=27, haut=0, tourne=7,
         s=((390, 420), (458, 622), (386, 742), 0, True), o=((375, 420), (308, 628), (170, 522), 165, False),
         avant=(42, 122), arriere=(-64, 0)),
    dict(nom="Passage", buste=21, haut=0, tourne=0,
         s=((330, 405), (298, 582), (190, 716), 20, True), o=((335, 400), (432, 518), (272, 494), 140, False),
         avant=(8, 95), arriere=(-34, 48)),
    dict(nom="Envol", buste=29, haut=.085, tourne=-9,
         s=((335, 405), (218, 538), (84, 630), 108, False), o=((350, 400), (502, 480), (362, 568), 35, False),
         avant=(55, 128), arriere=(-80, -8)),
]
# De quel côté est le bras qui est devant, sur la première moitié : à l'opposé de la jambe posée, sauf à l'envol où les bras ont croisé.
AVANT = ("o", "o", "o", "s")


def vers(a, b):
    """La direction d'un point du dessin à un autre, dans l'atelier : elle avance vers -y, le haut est z."""
    d = np.array([0, -(b[0] - a[0]), -(b[1] - a[1])], float)
    return d / np.linalg.norm(d)


def angle(a):
    """La direction d'un bras à `a` degrés de la verticale vers le bas, + vers l'avant."""
    return np.array([0, -math.sin(math.radians(a)), -math.cos(math.radians(a))])


def poser(arm, r, k, s):
    """L'image k, avec la jambe `s` posée."""
    o = "D" if s == "G" else "G"
    cotes, signe = {"s": s, "o": o}, {"G": 1, "D": -1}
    jambe, _, cheville, demi = poses.mesures(arm)
    os = arm.data.bones
    lean, twist = r["buste"], r["tourne"] * (1 if s == "G" else -1)
    poses.placer(arm, np.array([0, 0, jambe + cheville - .08]), poses.angles(penche=lean * .4, tourne=-twist * .5))
    poses.tourner(arm, "dos", poses.angles(penche=lean * .75))
    poses.tourner(arm, "torse", poses.angles(penche=lean, tourne=twist))
    poses.tourner(arm, "cou", poses.angles(penche=lean * .5, tourne=twist * .4))
    poses.tourner(arm, "tete", poses.angles(penche=4))
    bpy.context.view_layer.update()
    for qui in ("s", "o"):
        c = cotes[qui]
        h, g, ch, tangage, _ = r[qui]
        hanche = np.array(arm.pose.bones[f"cuisse.{c}"].head)
        genou = hanche + vers(h, g) * os[f"cuisse.{c}"].length + [signe[c] * .01, 0, 0]
        bas = genou + vers(g, ch) * os[f"mollet.{c}"].length
        pied, pli = bpy.data.objects[f"pied.{c}"], bpy.data.objects[f"mollet.{c} pli"]
        pied.location = bas.tolist()
        creux = genou - (hanche + bas) / 2
        pli.location = (genou + creux / np.linalg.norm(creux) * .5).tolist()
        v = bas - genou
        suit = math.degrees(math.atan2(v[1], -v[2]))
        tangage = min(max(tangage, suit - 40), suit + 40) if not r[qui][4] else tangage
        rot = poses.angles(tourne=signe[c] * 5) * poses.R.from_euler("x", tangage, degrees=True)
        pied.rotation_quaternion = (poses.m(rot) @ os[f"pied.{c}"].matrix_local.to_3x3()).to_quaternion()
    devant = cotes[AVANT[k]]
    for c in ("G", "D"):
        haut, bas_ = r["avant" if c == devant else "arriere"]
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        coude = epaule + angle(haut) * os[f"bras.{c}"].length + [signe[c] * (.03 if c == devant else .055), 0, 0]
        # Le coude un peu dehors, l'avant-bras en biais vers le milieu du corps : devant comme derrière.
        dedans = .1 if c == devant else .06
        poignet = coude + angle(bas_) * os[f"avantbras.{c}"].length - [signe[c] * dedans, 0, 0]
        poses.viser(arm, c, poignet, coude)
        atelier.fermer(arm, c, "poing")
    # Tout le corps monte ou descend pour que la semelle la plus basse soit à sa hauteur. Les poignées suivent le bassin.
    for _ in range(2):
        bpy.context.view_layer.update()
        ecart = r["haut"] - min(poses.semelle("G"), poses.semelle("D"))
        b = arm.pose.bones["bassin"]
        cible = b.matrix.copy()
        cible.translation.z += ecart
        b.matrix = cible
        for o_ in bpy.data.objects:
            if o_.type == "EMPTY":
                o_.location.z += ecart


def main(blend, sortie):
    arm = atelier.ouvrir(blend)
    scene = bpy.context.scene
    for image in range(1, 9):
        k, s = (image - 1) % 4, "G" if image <= 4 else "D"
        scene.frame_set(image)
        for b in arm.pose.bones:
            b.matrix_basis = Matrix()
        poser(arm, IMAGES[k], k, s)
        poses.figer(arm, image)
        scene.timeline_markers.new(f"Course {image} : {IMAGES[k]['nom']}", frame=image)
        print(image, IMAGES[k]["nom"], f"semelles {poses.semelle('G'):+.3f} {poses.semelle('D'):+.3f}", f"hanche {arm.pose.bones['bassin'].head.z:.2f}")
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
