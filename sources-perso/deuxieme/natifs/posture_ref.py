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


def main_dessinee(arm, c, long_, dos, plis, ecarts=(0, 0, 0, 0), pouce=None):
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
            pli = t[i - 1] if isinstance(t, tuple) else t  # un pli par phalange, ou le même pour les trois
            q = Quaternion(mains["plate"][n]).slerp(Quaternion(mains["poing"][n]), pli)
            if i == 1 and e:
                axe = os[n].matrix_local.to_3x3().inverted() @ repos.col[1]
                q = Quaternion(axe, np.radians(e * s)) @ q
            arm.pose.bones[n].rotation_quaternion = q
    for i in (1, 2, 3):
        arm.pose.bones[f"pouce{i}.{c}"].rotation_quaternion = mains["plate" if pouce else "naturelle"][f"pouce{i}.{c}"]
    if pouce:  # le pouce entier tourne à sa base pour viser `pouce`
        b = os[f"pouce1.{c}"]
        vise = tour.inverted() @ Vector(pouce).normalized()
        base = b.matrix_local.to_quaternion()
        arm.pose.bones[f"pouce1.{c}"].rotation_quaternion = base.inverted() @ (b.tail_local - b.head_local).rotation_difference(vise) @ base


def plier(vers, paume, angle):
    """La direction `vers` tournée de `angle` degrés vers la paume (négatif : vers le dos de la main)."""
    v = Vector(vers).normalized()
    cote = Vector(paume) - v * v.dot(Vector(paume))
    a = np.radians(angle)
    return v * np.cos(a) + cote.normalized() * np.sin(a)


def viser_doigt(arm, doigt, *vers):
    """Le doigt `doigt` (« index.G ») : ses trois phalanges vont chacune vers la direction donnée, dans le monde."""
    nom, c = doigt.split(".")
    for i, v in enumerate(vers, 1):
        bpy.context.view_layer.update()
        os = arm.pose.bones[f"{nom}{i}.{c}"]
        tour = (os.tail - os.head).rotation_difference(Vector(v)).to_matrix().to_4x4()
        os.matrix = Matrix.Translation(os.head) @ tour @ Matrix.Translation(-os.head) @ os.matrix


def poser(arm, vie=None):
    """`vie` : ce qui bouge quand elle respire : souffle (degrés), poids (m), tete (degrés), main (m). Sans lui, la pose de base."""
    souffle, poids, tete, libre = (vie[k] for k in ("souffle", "poids", "tete", "main")) if vie else (0, 0, 0, 0)
    jambe, _, cheville, demi = poses.mesures(arm)
    haut = jambe + cheville - .012
    for _ in range(4):
        # Le bassin poussé sur la jambe gauche, sa hanche droite qui tombe ; le buste revient, l'épaule gauche plus haute ; la tête se rattrape.
        poses.placer(arm, np.array([.075 + poids, 0, haut + souffle * .002]), poses.angles(tourne=-4, cote=-9 - poids * 60))
        poses.tourner(arm, "dos", poses.angles(penche=-2 - souffle * .5, cote=-6))
        poses.tourner(arm, "torse", poses.angles(penche=-4 - souffle * 1.4, tourne=3 + tete * .25, cote=-9 - poids * 30))
        poses.tourner(arm, "cou", poses.angles(cote=-1, tourne=6))
        poses.tourner(arm, "tete", poses.angles(penche=3 + souffle * .8, tourne=12 + tete, cote=10 - tete * .3))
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
    # La main gauche, comme sur la photo de Théo : à la taille, juste au-dessus de la ceinture, le dos vers l'avant,
    # les quatre doigts longs et séparés posés devant vers l'intérieur, à peine courbés, le pouce parti dans le dos.
    epaule = np.array(arm.pose.bones["bras.G"].head)
    poses.viser(arm, "G", np.array([.252 + poids, -.028, .94 + souffle * .002]), epaule + [.3, .07, -.22])
    main_dessinee(arm, "G", (-.82, -.48, -.31), (.4, -.88, .26), (0, 0, 0, 0), pouce=(-.35, .9, .15))
    # Les quatre doigts en éventail, l'index en haut : chaque phalange a sa direction, les bouts reviennent vers la taille.
    # Les écarts inégaux de la photo : l'index à part, le majeur et l'annulaire serrés, le petit doigt un peu à part.
# Puis on les plie, chacun un peu plus que le précédent : la jointure monte, les deux phalanges du bout redescendent vers la taille.
    paume = (-.2, .72, -.66)
    for doigt, vers, plis in (("index.G", (-.82, -.54, .22), (-20, 18, 46)), ("majeur.G", (-.85, -.52, -.14), (-18, 22, 50)),
                              ("annulaire.G", (-.82, -.55, -.19), (-15, 24, 52)), ("petit.G", (-.7, -.6, -.42), (-12, 26, 54))):
        viser_doigt(arm, doigt, *(plier(vers, paume, a) for a in plis))
    # Le bras droit pend, un peu écarté, la main souple.
    bpy.context.view_layer.update()
    epaule = np.array(arm.pose.bones["bras.D"].head)
    poses.viser(arm, "D", epaule + [-.13 - libre, -.06 - libre, -.43], epaule + [-.1, .04, -.22])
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


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]))
