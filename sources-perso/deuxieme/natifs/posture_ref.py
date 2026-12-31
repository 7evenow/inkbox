"""La posture à l'arrêt, d'après le dessin donné par Théo : déhanchée, le poids sur sa jambe gauche, la droite ouverte, la main gauche sur la hanche.

Usage : python posture_ref.py ATELIER.blend SORTIE.blend
"""
import json
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import poses_cles as poses  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

# nom : (x, y, ouverture) de chaque pied : son x positif est sa gauche, elle regarde vers -y.
PIEDS = {"G": (.19, -.01, 6), "D": (-.25, -.03, -32)}
DOIGTS = ("index", "majeur", "annulaire", "petit")


def reperer(long_, dos):
    """Un repère de main : le long des doigts, le dos de la main, et le troisième axe."""
    a = Vector(long_).normalized()
    b = Vector(dos)
    b = (b - a * b.dot(a)).normalized()
    return Matrix((a, b, a.cross(b))).transposed()


def main_dessinee(arm, c, long_, dos, plis, ecarts=(0, 0, 0, 0)):
    """La main `c` : ses doigts vont vers `long_`, son dos regarde `dos`, chaque doigt plié (0 tendu, 1 fermé) et écarté (degrés)."""
    os = arm.data.bones
    s = 1 if c == "G" else -1
    repos = reperer(os[f"main.{c}"].tail_local - os[f"main.{c}"].head_local, (s, 0, .5))
    tour = (reperer(long_, dos) @ repos.inverted()).to_quaternion()
    bpy.data.objects[f"main.{c}"].rotation_quaternion = tour @ os[f"main.{c}"].matrix_local.to_quaternion()
    mains = json.loads(arm["mains"])
    for d, t, e in zip(DOIGTS, plis, ecarts):
        for i in (1, 2, 3):
            n = f"{d}{i}.{c}"
            q = Quaternion(mains["plate"][n]).slerp(Quaternion(mains["poing"][n]), t)
            if i == 1 and e:
                axe = os[n].matrix_local.to_3x3().inverted() @ repos.col[1]
                q = Quaternion(axe, np.radians(e * s)) @ q
            arm.pose.bones[n].rotation_quaternion = q
    pouce = mains["naturelle"]
    for i in (1, 2, 3):
        arm.pose.bones[f"pouce{i}.{c}"].rotation_quaternion = pouce[f"pouce{i}.{c}"]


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
    # La main gauche posée sur la hanche (l'os, pas la taille), le coude franchement dehors.
    epaule = np.array(arm.pose.bones["bras.G"].head)
    hanche = np.array(arm.pose.bones["cuisse.G"].head)
    poses.viser(arm, "G", hanche + [.168, -.045, .055], epaule + [.22, .08, -.14])
    # La paume sur le côté de la hanche, les doigts qui descendent vers le devant de la cuisse, le pouce derrière.
    main_dessinee(arm, "G", (-.25, -.5, -.85), (.92, -.38, .1), (.18, .28, .36, .44), (8, 0, -6, -13))
    # Le bras droit pend, un peu écarté, la main souple.
    bpy.context.view_layer.update()
    epaule = np.array(arm.pose.bones["bras.D"].head)
    poses.viser(arm, "D", epaule + [-.13, -.06, -.43], epaule + [-.1, .04, -.22])
    # La main souple : le poignet un peu cassé, les doigts qui se déplient l'un après l'autre.
    main_dessinee(arm, "D", (-.28, -.2, -.95), (-.55, -.83, 0), (.08, .2, .32, .42), (10, 2, -5, -12))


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
