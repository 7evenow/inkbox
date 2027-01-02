"""Le blocage du freinage, sur le fichier ouvert : « Dérapage » (24) et « Dérapage fin » (29) sont les poses de Théo, on accorde autour.

L'arrivée sur 24 devient franche, le buste et la tête suivent à peine pendant le blocage, et elle se relève en posant un pied après l'autre.
Se rejoue quand Théo retouche le « Dérapage » : sa retouche est reportée sur « Dérapage fin » (buste, bassin, pieds ; les bras de la fin restent les siens).
`exec` dans son Blender, ou `blender FICHIER --python blocage.py`, puis enregistrer.
"""
import math

import bpy
from mathutils import Matrix

arm = bpy.data.objects["Perso"]
scene = bpy.context.scene
courbes = arm.animation_data.action.layers[0].strips[0].channelbags[0].fcurves


def des(os_, quoi=None):
    chemin = f'pose.bones["{os_}"].'
    return [c for c in courbes if c.data_path.startswith(chemin) and (quoi is None or c.data_path.endswith(quoi))]


def valeurs(os_, image):
    return {(c.data_path, c.array_index): c.evaluate(image) for c in des(os_)}


def noter(os_, image, v):
    for c in des(os_):
        k = c.keyframe_points.insert(image, v[c.data_path, c.array_index])
        k.interpolation, k.handle_left_type, k.handle_right_type = "BEZIER", "AUTO_CLAMPED", "AUTO_CLAMPED"
        c.update()


def pencher(os_, image, degres):
    """Un peu plus vers l'avant à cette image, à partir de la pose tenue."""
    scene.frame_set(image)
    bpy.context.view_layer.update()
    b = arm.pose.bones[os_]
    ici = b.matrix.translation.copy()
    b.matrix = Matrix.Translation(ici) @ Matrix.Rotation(math.radians(degres), 4, "X") @ Matrix.Translation(-ici) @ b.matrix
    b.keyframe_insert("rotation_quaternion", frame=image)


def pas(pied, depart, arrivee, fin, hauteur):
    """Un pas : posé jusqu'à `depart`, en l'air au milieu, puis à sa place finale dès `arrivee`."""
    pose, but = valeurs(pied, 29), valeurs(pied, fin)
    for c in des(pied):
        for k in [k for k in c.keyframe_points if 29.5 < k.co.x < 59.5][::-1]:
            c.keyframe_points.remove(k)
        c.update()
    noter(pied, depart, pose)
    noter(pied, arrivee, but)
    milieu = (depart + arrivee) // 2
    noter(pied, milieu, {cle: (pose[cle] + but[cle]) / 2 for cle in pose})
    scene.frame_set(milieu)
    bpy.context.view_layer.update()
    b = arm.pose.bones[pied]
    m = b.matrix.copy()
    m.translation.z += hauteur
    b.matrix = m
    b.keyframe_insert("location", frame=milieu)


# Ce qu'il a retouché sur le Dérapage vaut aussi pour sa fin : le corps bloque, seuls les bras bougent.
for os_ in ("bassin", "dos", "torse", "Pied droit", "Pied gauche"):
    noter(os_, 29, valeurs(os_, 24))
# Les petits mouvements d'une fois d'avant s'effacent : ils se recalculent depuis la nouvelle pose.
for os_, image in (("torse", 26), ("tete", 27)):
    for c in des(os_):
        for k in [k for k in c.keyframe_points if abs(k.co.x - image) < .01]:
            c.keyframe_points.remove(k)
        c.update()

# Le corps reste en retrait pendant qu'elle ramène son pied avant : la jambe arrière, encore posée, reste à portée.
scene.frame_set(40)
bpy.context.view_layer.update()
b = arm.pose.bones["bassin"]
m = b.matrix.copy()
m.translation.y, m.translation.z = .05, .64
b.matrix = m
b.keyframe_insert("location", frame=40)

pas("Pied droit", 30, 40, 60, .09)
pas("Pied gauche", 40, 50, 60, .07)

pencher("torse", 26, 3)
pencher("tete", 27, 4)

# Arrêt franc : elle arrive sur le Dérapage à pleine vitesse, sans ralentir avant.
for c in courbes:
    for k in c.keyframe_points:
        if abs(k.co.x - 24) < .01:
            k.handle_left_type = "VECTOR"
    c.update()
scene.frame_set(0)
