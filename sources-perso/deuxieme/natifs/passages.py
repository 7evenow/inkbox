"""Elle accélère de l'arrêt au sprint puis ralentit : un .blend à filmer, où les allures se mêlent comme dans le jeu (`courir`, `src/affichage/gestes.ts`).

Usage : python passages.py ATELIER.blend SORTIE.blend [arret]     (`arret` : l'attente, la marche, et retour ; 60 images par seconde ; le jeu, lui, repose en plus les pieds au sol)
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import course  # noqa: E402
import foulee  # noqa: E402
import numpy as np  # noqa: E402
import sequence as s  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

# (seconde, vitesse) : la marche, la course au clavier, le sprint, et retour.
VITESSES = [(0, 1.4), (1.6, 1.7), (2.3, 8.8), (4.6, 8.8), (5.3, 12.2), (7, 12.2), (7.6, 8.8), (8.8, 8.8), (9.4, 1.7), (11, 1.4)]
ARRET = [(0, 0), (1.5, 0), (1.9, 1.7), (4, 1.7), (4.4, 0), (6, 0), (6.4, 1.7), (7.3, 1.7), (7.7, 0), (9, 0)]
SEULES = [("Repos", .2), ("Marche", 1.7), ("Course", 8.8), ("Sprint", 11.8)]
CADENCE = 1.35


def main(blend, sortie, quoi=""):
    vitesses = ARRET if quoi else VITESSES
    arm = atelier.ouvrir(blend)
    tm = s.tables_de_marche()
    pas = 2 * (tm["appui"][1][-1] - tm["appui"][1][0])

    def cycle(allure, main_):
        def a(u):
            allure.courir(arm, u + .12)
            s.doigts(arm, main_)
        return a

    allures = {
        "Repos": (s.attente_de_theo(arm, 384), 6.4, 1),
        "Marche": (s.cuire(arm, 40, lambda u: s.marcher(arm, tm, 8 * u)), 1.0, pas),
        "Course": (s.de_theo(arm, "course", s.cuire(arm, 40, cycle(foulee, "souple")), .12), 37 / 60, 7.4),
        "Sprint": (s.de_theo(arm, "sprint", s.cuire(arm, 40, cycle(course, "poing")), .12), .5, 11.43),
    }
    os_ = arm.data.bones
    repos = {b.name: (b.parent.matrix_local.inverted() @ b.matrix_local if b.parent else b.matrix_local.copy()) for b in os_}
    propres = {nom: [{b.name: (repos[b.name].inverted() @ ((p[b.parent.name].inverted() @ p[b.name]) if b.parent else p[b.name])).decompose()[:2] for b in os_} for p in images]
               for nom, (images, *_) in allures.items()}
    for b in arm.pose.bones:
        for c in list(b.constraints):
            b.constraints.remove(c)
        b.matrix_basis = Matrix()
    for o in [o for o in bpy.data.objects if o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    phase, avant = 0, {}
    for k in range(int(vitesses[-1][0] * 60)):
        v = float(np.interp(k / 60, *zip(*vitesses)))
        poids = np.interp(v, [x for _, x in SEULES], [0, 1, 2, 3])
        parts = {nom: max(0, 1 - abs(poids - i)) for i, (nom, _) in enumerate(SEULES)}
        phase = (phase + sum(p * min(CADENCE, v / allures[n][2]) / allures[n][1] for n, p in parts.items() if n != "Repos") / 60) % 1
        for b in arm.pose.bones:
            place, tour, fait = Vector(), None, 0
            for nom, part in parts.items():
                if not part:
                    continue
                i = k / 60 % 6.4 * 60 if nom == "Repos" else phase * 40
                (l0, q0), (l1, q1) = propres[nom][int(i)][b.name], propres[nom][int(i) + 1][b.name]
                l, q = l0.lerp(l1, i % 1), q0.slerp(q1, i % 1)
                place += l * part
                fait += part
                tour = q.copy() if tour is None else tour.slerp(q, part / fait)
            if b.name in avant and avant[b.name].dot(tour) < 0:
                tour.negate()
            avant[b.name] = tour
            b.location, b.rotation_quaternion = place, tour
            b.keyframe_insert("location", frame=k)
            b.keyframe_insert("rotation_quaternion", frame=k)
    scene = bpy.context.scene
    scene.render.fps, scene.frame_start, scene.frame_end = 60, 0, k
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)
    print("images", k)


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]), *sys.argv[3:4])
