"""Le freinage, en poses clés à retoucher dans Blender : de son sprint (la pose 1) à son attente (« 1 Repos »), les deux de Théo.

Usage : python frein.py ATTENTE-retouche.blend SPRINT-retouche.blend SORTIE.blend
Les deux fichiers viennent de `a_retoucher.py` : mêmes os, mêmes poignées. Un geste qui ne boucle pas, cinq poses, une seconde.
"""
import json
import math
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import a_retoucher as ar  # noqa: E402
import bpy  # noqa: E402
import poses_cles as poses  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

DOIGTS = ("index", "majeur", "annulaire", "petit", "pouce", "doigts")
MAINS, PIEDS = ("Main gauche", "Main droite"), ("Pied gauche", "Pied droit")
AUTRES = ("Coude gauche", "Coude droit", "Genou gauche", "Genou droit")
BRAS = {"Main gauche": "avantbras.G", "Main droite": "avantbras.D"}
# Elle regarde vers -y, sa gauche est +x. `corps` : os -> (penché en avant, penché vers sa gauche, tourné vers sa gauche), en degrés.
# `pieds` : place de la cheville, lacet (vers sa gauche), pointe levée. Image à 60 par seconde.
POSES = [
    dict(nom="Élan", image=0),
    dict(nom="Plante", image=10, bassin=(0, .09, .60), corps={"bassin": (-10, 0, 22), "dos": (-13, 2, 28), "torse": (-17, 4, 34), "cou": (-4, 0, 12), "tete": (10, 0, 2)},
         pieds={"Pied droit": ((-.12, -.46, .15), 18, 32), "Pied gauche": ((.15, .25, .14), 48, -8)},
         mains={"Main droite": (-.30, -.31, 1.10), "Main gauche": (.50, .24, 1.06)},
         autres={"Coude droit": (-.62, -.02, .80), "Coude gauche": (.55, .55, .80), "Genou droit": (-.20, -.90, .55), "Genou gauche": (.60, -.30, .45)}),
    dict(nom="Dérapage", image=24, bassin=(.05, .12, .43), corps={"bassin": (10, 16, 58), "dos": (20, 28, 52), "torse": (28, 38, 46), "cou": (0, -4, 14), "tete": (-6, 4, 2)},
         pieds={"Pied droit": ((-.08, -.48, .12), 52, 12), "Pied gauche": ((.22, .40, .12), 78, 0)},
         mains={"Main droite": (-.46, -.36, .98), "Main gauche": (.62, .20, .24)},
         autres={"Coude droit": (-.66, .12, .80), "Coude gauche": (.75, .40, .55), "Genou droit": (.02, -.95, .60), "Genou gauche": (.75, .02, .55)}),
    dict(nom="Redressement", image=40, bassin=(.05, -.03, .66), corps={"bassin": (10, -4, 12), "dos": (15, -3, 8), "torse": (18, -3, 4), "cou": (4, 0, 0), "tete": (6, 0, 0)},
         pieds={"Pied droit": ((-.22, -.20, .12), -22, 0), "Pied gauche": ((.19, .07, .12), 14, 0)},
         mains={"Main droite": (-.30, -.30, .82), "Main gauche": (.34, -.24, .88)},
         autres={"Coude droit": (-.55, .25, .95), "Coude gauche": (.55, .25, .95), "Genou droit": (-.45, -.70, .45), "Genou gauche": (.30, -.70, .45)}),
    dict(nom="Repos", image=60),
]


def voir(arm):
    bpy.context.view_layer.update()
    return arm.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones


def relever(fichier):
    """La pose 1 d'un fichier retouché : chaque poignée et chaque doigt, et la main par rapport à son avant-bras."""
    bpy.ops.wm.open_mainfile(filepath=str(fichier))
    arm = bpy.data.objects["Perso"]
    bpy.context.scene.frame_set(0)
    os_ = voir(arm)
    noms = list(ar.CORPS) + ["epaule.G", "epaule.D", *MAINS, *PIEDS, *AUTRES]
    base = {n: arm.pose.bones[n].matrix_basis.copy() for n in noms + [b.name for b in arm.pose.bones if b.name.startswith(DOIGTS)]}
    mains = {m: os_[a].matrix.to_quaternion().inverted() @ os_[m].matrix.to_quaternion() for m, a in BRAS.items()}
    pieds = {p: os_[p].matrix.to_quaternion() for p in PIEDS}
    return base, mains, pieds


def mettre(arm, nom, place=None, q=None):
    b = arm.pose.bones[nom]
    bpy.context.view_layer.update()
    b.matrix = Matrix.LocRotScale(Vector(place) if place is not None else b.matrix.translation, q or b.matrix.to_quaternion(), None)


def composer(arm, p, sprint, repos):
    """Une pose écrite ici : le corps, puis les mains et les pieds, les doigts serrés du sprint."""
    for n, m in sprint[0].items():
        arm.pose.bones[n].matrix_basis = m
    mettre(arm, "bassin", p["bassin"])
    for n in ("bassin", "dos", "torse", "cou", "tete"):
        penche, cote, tour = p["corps"][n]
        poses.tourner(arm, n, poses.angles(penche=penche, cote=cote) * poses.angles(tourne=tour))
    for n, place in [*p["autres"].items(), *p["mains"].items()]:
        mettre(arm, n, place)
    for m, avant in BRAS.items():
        os_ = voir(arm)
        mettre(arm, m, q=os_[avant].matrix.to_quaternion() @ sprint[1][m])
    plat = {"Pied gauche": 6, "Pied droit": -32}  # leur lacet dans son attente, à plat
    for n, (place, lacet, pointe) in p["pieds"].items():
        axe = Matrix.Rotation(math.radians(lacet), 3, "Z")
        tour = Matrix.Rotation(math.radians(-pointe), 3, axe @ Vector((1, 0, 0))) @ Matrix.Rotation(math.radians(lacet - plat[n]), 3, "Z")
        mettre(arm, n, place, tour.to_quaternion() @ repos[2][n])
    ramener(arm)


def ramener(arm):
    """Une poignée posée hors de portée revient sur la main ou le pied : la pose ne change pas, la poignée se saisit."""
    for n in (*PIEDS, *MAINS):
        os_ = voir(arm)
        atteint = os_[("main" if n in MAINS else "pied") + (".G" if "gauche" in n else ".D")].matrix.translation.copy()
        if (atteint - os_[n].matrix.translation).length > .01:
            mettre(arm, n, atteint)


def main(attente, sprint_, sortie):
    sprint, repos = relever(sprint_), relever(attente)  # le second reste ouvert
    arm = bpy.data.objects["Perso"]
    scene = bpy.context.scene
    arm.animation_data_clear()
    avant = {}
    for p in POSES:
        if p["nom"] in ("Élan", "Repos"):
            for n, m in (sprint if p["nom"] == "Élan" else repos)[0].items():
                arm.pose.bones[n].matrix_basis = m
        else:
            composer(arm, p, sprint, repos)
        for n in repos[0]:
            b = arm.pose.bones[n]
            b.rotation_mode = "QUATERNION"
            q = b.rotation_quaternion.copy()
            if n in avant and avant[n].dot(q) < 0:
                q.negate()
            b.rotation_quaternion = avant[n] = q
            quoi = (["location"] if n == "bassin" or n in MAINS + PIEDS + AUTRES else []) + ([] if n in AUTRES else ["rotation_quaternion"])
            for q_ in quoi:
                b.keyframe_insert(q_, frame=p["image"], group="Doigts" if n.startswith(DOIGTS) else ar.LIBELLES.get(n, n))
    total = POSES[-1]["image"]
    act = arm.animation_data.action
    act.name = "Frein"
    act.use_frame_range, act.use_cyclic, act.frame_start, act.frame_end = True, False, 0, total
    for fc in act.layers[0].strips[0].channelbags[0].fcurves:
        for k in fc.keyframe_points:
            k.interpolation, k.handle_left_type, k.handle_right_type = "BEZIER", "AUTO_CLAMPED", "AUTO_CLAMPED"
        fc.update()
    scene.name = "Freinage à retoucher"
    scene.render.fps = 60
    scene.frame_start, scene.frame_end = 0, total + 20  # elle reste posée un instant avant de repartir
    scene.timeline_markers.clear()
    for i, p in enumerate(POSES):
        scene.timeline_markers.new(f"{i + 1} {p['nom']}", frame=p["image"])
    texte = bpy.data.texts["MODE D'EMPLOI"]
    texte.clear()
    debut, reste = ar.GUIDE.split("  Poses 1 à 4")
    texte.write(debut + "  Les cinq poses se retouchent toutes.\n  1 est ton sprint, 5 est ton repos.\n\nTOURNER AUTOUR DU PERSO" + reste.split("TOURNER AUTOUR DU PERSO")[1])
    texte.cursor_set(0)
    scene.frame_set(0)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)
    for p in POSES:
        scene.frame_set(p["image"])
        os_ = voir(arm)
        ecart = {n: round((os_[n.split()[0].lower().replace("pied", "pied") + (".G" if "gauche" in n else ".D")].matrix.translation - os_[n].matrix.translation).length * 100, 1)
                 for n in PIEDS}
        mains = {n: round((os_["main" + (".G" if "gauche" in n else ".D")].matrix.translation - os_[n].matrix.translation).length * 100, 1) for n in MAINS}
        print(p["nom"], "écart à la poignée, cm", ecart, mains, "pointe la plus basse", round(min(os_["pointe.G"].matrix.translation.z, os_["pointe.D"].matrix.translation.z), 3))


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:4]))
