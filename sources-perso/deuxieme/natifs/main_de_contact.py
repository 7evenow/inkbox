"""La main arrière de Contact, ramenée vers le chemin qui va d'Envol à Tassement bis. Seuls changent cette main et son coude, à Contact et à son miroir.

`part` : 0 la pose de Théo, 1 tout à fait sur le chemin.
"""
import autour_d_envol as a
import bpy
from mathutils import Quaternion


def adoucir(main=.75, coude=0, tour=.4):
    arm, scene = bpy.data.objects["Perso"], bpy.context.scene
    ici = scene.frame_current
    for nom, quoi, part in (("Main droite", "location", main), ("Coude droit", "location", coude), ("Main droite", "rotation_quaternion", tour)):
        c = a.courbes(arm, nom, quoi)
        la = [f.evaluate(a.PAS) for f in c]
        # Le chemin sans cette pose : une courbe qui passe par les deux d'avant et les deux d'après.
        v = lambda f, k: f.evaluate(k % a.TOUR)
        vise = [(-v(f, 20) + 4 * v(f, 30) + 4 * v(f, 50) - v(f, 60)) / 6 for f in c]
        if quoi == "rotation_quaternion":
            q, w = Quaternion(la).normalized(), Quaternion(vise).normalized()
            if q.dot(w) < 0:
                w.negate()
            a.ecrire(arm, nom, quoi, a.PAS, q.slerp(w, part))
        else:
            a.ecrire(arm, nom, quoi, a.PAS, [x + (y - x) * part for x, y in zip(la, vise)])
    a.finir(arm)
    a.miroir(arm, a.PAS, 0, ["Main gauche", "Coude gauche"])
    a.boucler(arm)
    a.finir(arm)
    scene.frame_set(ici)
