"""Le redressement du freinage, dans l'élan du Dérapage : elle pousse sur ses jambes et se redresse, encore dans l'action.

Sur le fichier ouvert (après `blocage.py`) : tout ce qui suit « Dérapage fin » (29) est recalculé à partir de lui, jusqu'à l'image 48.
Elle ne vise pas son attente : même orientation, jambes écartées et fléchies, les bras en retard. Le retour à l'attente, c'est le fondu du jeu.
Ses retouches éventuelles après 29 sont remplacées.
"""
import math

import bpy
from mathutils import Matrix, Quaternion, Vector

arm = bpy.data.objects["Perso"]
scene = bpy.context.scene
courbes = arm.animation_data.action.layers[0].strips[0].channelbags[0].fcurves
BLOQUE, POUSSE, FIN = 29, 38, 48
MAINS = {"Main gauche": "avantbras.G", "Main droite": "avantbras.D"}

par_os = {}
for c in courbes:
    par_os.setdefault(c.data_path.split('"')[1], []).append(c)


def voir():
    bpy.context.view_layer.update()
    return arm.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones


def placer(nom, place=None, q=None):
    bpy.context.view_layer.update()
    b = arm.pose.bones[nom]
    b.matrix = Matrix.LocRotScale(Vector(place) if place is not None else b.matrix.translation, q or b.matrix.to_quaternion(), None)


def redresser(nom, garde_tour, garde_penche):
    """Le même os, qui garde cette part de son orientation (autour de la verticale) et cette part de son inclinaison."""
    bpy.context.view_layer.update()
    repos = arm.data.bones[nom].matrix_local.to_quaternion()
    ecart = depart[nom] @ repos.inverted()
    tour = Quaternion((ecart.w, 0, 0, ecart.z))
    tour.normalize()
    penche = ecart @ tour.inverted()
    q = Quaternion().slerp(penche, garde_penche) @ Quaternion().slerp(tour, garde_tour)
    placer(nom, q=q @ repos)


def noter(nom, image):
    b = arm.pose.bones[nom]
    for c in par_os[nom]:
        quoi = c.data_path.rsplit(".", 1)[1]
        k = c.keyframe_points.insert(image, getattr(b, quoi)[c.array_index])
        k.interpolation, k.handle_left_type, k.handle_right_type = "BEZIER", "AUTO_CLAMPED", "AUTO_CLAMPED"
        c.update()


# Ce que montre la fin du blocage, et l'orientation de ses pieds à plat.
scene.frame_set(FIN)
plats = {p: (voir()[p].matrix.to_quaternion(), voir()["pointe." + c].matrix.translation - voir()["pied." + c].matrix.translation)
         for p, c in (("Pied gauche", "G"), ("Pied droit", "D"))}
scene.frame_set(BLOQUE)
os_ = voir()
depart = {n: os_[n].matrix.to_quaternion() for n in ("bassin", "dos", "torse", "cou", "tete")}
prises = {m: os_[a].matrix.to_quaternion().inverted() @ os_[m].matrix.to_quaternion() for m, a in MAINS.items()}
au_bloc = {n: {(c.data_path, c.array_index): c.evaluate(BLOQUE) for c in cs} for n, cs in par_os.items()}

for c in courbes:
    for k in [k for k in c.keyframe_points if k.co.x > BLOQUE + .5][::-1]:
        c.keyframe_points.remove(k)
    c.update()


def reprendre():
    for nom, v in au_bloc.items():
        b = arm.pose.bones[nom]
        for (chemin, i), x in v.items():
            getattr(b, chemin.rsplit(".", 1)[1])[i] = x


def pied(nom, place, lacet):
    q, sens = plats[nom]
    ici = math.degrees(math.atan2(sens.x, -sens.y))
    placer(nom, place, Matrix.Rotation(math.radians(lacet - ici), 3, "Z").to_quaternion() @ q)


POSES = {
    POUSSE: dict(bassin=(.04, .04, .55), dos=(.92, .6), torse=(.92, .55), tete=(.8, .5),
                 pieds={"Pied droit": ((-.22, -.30, .12), 34), "Pied gauche": ((.22, .40, .12), 70)},
                 mains={"Main droite": (-.22, -.34, .72), "Main gauche": (.52, .08, .58)},
                 autres={"Coude droit": (-.50, .25, .80), "Coude gauche": (.72, .36, .66), "Genou droit": (-.20, -.95, .55), "Genou gauche": (.70, -.10, .55)}),
    FIN: dict(bassin=(.02, -.01, .65), dos=(.8, .25), torse=(.75, .2), tete=(.45, .3),
              pieds={"Pied droit": ((-.22, -.30, .12), 28), "Pied gauche": ((.22, .22, .12), 58)},
              mains={"Main droite": (-.38, -.28, .92), "Main gauche": (.46, .14, .86)},
              autres={"Coude droit": (-.62, .14, .96), "Coude gauche": (.66, .34, .90), "Genou droit": (-.34, -.95, .52), "Genou gauche": (.72, -.26, .50)}),
}
for image, p in POSES.items():
    scene.frame_set(BLOQUE)
    reprendre()
    placer("bassin", p["bassin"])
    redresser("bassin", p["dos"][0], p["dos"][1])
    for n in ("dos", "torse"):
        redresser(n, *p[n])
    for n in ("cou", "tete"):
        redresser(n, *p["tete"])
    for n, place in [*p["autres"].items(), *p["mains"].items()]:
        placer(n, place)
    for m, avant in MAINS.items():
        os_ = voir()
        placer(m, q=os_[avant].matrix.to_quaternion() @ prises[m])
    for n, (place, lacet) in p["pieds"].items():
        pied(n, place, lacet)
    pose = {n: arm.pose.bones[n].matrix_basis.copy() for n in par_os}
    for n in par_os:
        arm.pose.bones[n].matrix_basis = pose[n]
        noter(n, image)

# Un pied après l'autre : posé, levé au milieu de son pas, reposé.
for nom, depart_, arrivee, hauteur in (("Pied droit", BLOQUE + 1, POUSSE, .07), ("Pied gauche", POUSSE, FIN - 1, .06)):
    valeurs = {}
    for image in (depart_, arrivee):
        a = BLOQUE if nom == "Pied droit" and image < POUSSE else POUSSE if image < FIN - 1 else FIN
        valeurs[image] = [c.evaluate(a) for c in par_os[nom]]
    for image, v in valeurs.items():
        for c, x in zip(par_os[nom], v):
            c.keyframe_points.insert(image, x).handle_right_type = "AUTO_CLAMPED"
            c.update()
    milieu = (depart_ + arrivee) // 2
    scene.frame_set(milieu)
    bpy.context.view_layer.update()
    b = arm.pose.bones[nom]
    m = b.matrix.copy()
    m.translation.z += hauteur
    b.matrix = m
    b.keyframe_insert("location", frame=milieu)

for m in [m for m in scene.timeline_markers if m.frame > BLOQUE]:
    scene.timeline_markers.remove(m)
scene.timeline_markers.new("5 Poussée", frame=POUSSE)
scene.timeline_markers.new("6 Redressement", frame=FIN)
arm.animation_data.action.frame_end = FIN
scene.frame_end = FIN + 20
scene.frame_set(0)
