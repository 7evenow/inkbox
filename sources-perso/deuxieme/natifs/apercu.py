"""La vidéo d'essai de la séquence : un .blend où les gestes cuits défilent (arrêt, marche, course), le sol qui passe sous ses pieds.

Usage : python apercu.py ATELIER.blend SORTIE.blend     (le rendu se fait ensuite sur le PC de Théo, à 30 images par seconde)
"""
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import sequence as s  # noqa: E402
from mathutils import Matrix  # noqa: E402


def main(blend, sortie):
    arm = atelier.ouvrir(blend)
    tm = s.tables_de_marche()
    foulee_m = tm["appui"][1][-1] - tm["appui"][1][0]
    attente = s.cuire(arm, 192, lambda u: s.attendre(arm, u))[:-1]
    foulee = s.cuire(arm, 30, lambda u: s.marcher(arm, tm, 8 * u))[:-1]
    def pas(fort):
        def a(u):
            s.course.courir(arm, u + .12, fort)
            s.doigts(arm, "poing")
        return a

    course = s.cuire(arm, 15, pas(.72))[:-1]
    sprint = s.cuire(arm, 14, pas(1.0))[:-1]
    # (images à 30 par seconde, vitesse du sol en m/s)
    suite = [(p, 0) for p in attente] + [(p, 2 * foulee_m) for p in foulee * 5] + [(p, 7.0 * .5) for p in course * 8] + [(p, 11.43 * 14 / 30) for p in sprint * 9]

    # Plus de poignées : chaque os reçoit directement sa pose cuite.
    for b in arm.pose.bones:
        for c in list(b.constraints):
            b.constraints.remove(c)
        b.matrix_basis = Matrix()
    arm.animation_data_clear()
    for o in [o for o in bpy.data.objects if o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    os_ = arm.data.bones
    avant = {}
    for k, (pose, _) in enumerate(suite, 1):
        for b in arm.pose.bones:
            parent = os_[b.name].parent
            repos = parent.matrix_local.inverted() @ os_[b.name].matrix_local if parent else os_[b.name].matrix_local
            ici = pose[parent.name].inverted() @ pose[b.name] if parent else pose[b.name]
            place, q, _ = (repos.inverted() @ ici).decompose()
            if b.name in avant and avant[b.name].dot(q) < 0:
                q.negate()
            avant[b.name] = q.copy()
            b.location, b.rotation_quaternion = place, q
            b.keyframe_insert("rotation_quaternion", frame=k)
            b.keyframe_insert("location", frame=k)

    # Des bandes au sol, qui reculent à sa vitesse : un pied posé doit les suivre.
    mat = bpy.data.materials.new("bande")
    mat.diffuse_color = (.25, .25, .28, 1)
    maille = bpy.data.meshes.new("bande")
    maille.from_pydata([(-.6, -.04, 0), (.6, -.04, 0), (.6, .04, 0), (-.6, .04, 0)], [], [(0, 1, 2, 3)])
    maille.materials.append(mat)
    loin, roule = 0.0, []
    for _, v in suite:
        roule.append(loin)
        loin += v / 30
    for i in range(8):
        bande = bpy.data.objects.new(f"bande{i}", maille)
        bpy.context.scene.collection.objects.link(bande)
        for k, d in enumerate(roule, 1):
            bande.location = (0, (i * .5 + d) % 4 - 2, -.002)
            bande.keyframe_insert("location", frame=k)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1, len(suite)
    scene.frame_set(1)
    print("images", len(suite))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)


main(*(Path(a).resolve() for a in sys.argv[1:3]))
