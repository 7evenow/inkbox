"""Théo cale la pose Envol du fichier de `a_retoucher.py` : les autres poses s'y accordent, puis l'autre pas devient le miroir du premier.

Ne dépend que de Blender : se lance aussi dans le sien, sur le fichier ouvert (`adapter()`). Envol n'est pas touché.
Envol est le bout du balancier : un bras au plus loin derrière, l'autre au plus loin devant. Le chemin d'un bout à l'autre s'en déduit.
"""
import bpy
from mathutils import Matrix, Quaternion, Vector

ENVOL, PAS, TOUR = 30, 40, 80
# Où en est le balancier à Contact, Tassement, Poussée : 1 le bras droit devant, -1 derrière (Envol).
# Le buste mène, le bras suit, l'avant-bras traîne, la main encore plus : c'est ce retard qui donne le poids.
BUSTE = {0: .62, 10: -.08, 20: -.78}
BRAS = {0: .71, 10: 0, 20: -.71}
AVANT_BRAS = {0: .85, 10: .22, 20: -.56}
MAIN = {0: .93, 10: .4, 20: -.42}
MIROIR = Matrix.Diagonal((-1, 1, 1, 1))
HAUT_DU_CORPS = ["bassin", "dos", "torse", "cou", "tete", "epaule.G", "epaule.D"]
BOUTS = [f"{quoi} {cote}" for quoi, cotes in (("Pied", ("gauche", "droit")), ("Genou", ("gauche", "droit")), ("Main", ("gauche", "droite")), ("Coude", ("gauche", "droit"))) for cote in cotes]


def autre(nom):
    for a, b in ((".G", ".D"), (" gauche", " droite" if nom.startswith("Main") else " droit")):
        if nom.endswith(a):
            return nom[:-len(a)] + b
        if nom.endswith(b):
            return nom[:-len(b)] + a
    return nom


def courbes(arm, nom, quoi):
    chemin = f'pose.bones["{nom}"].{quoi}'
    return sorted((f for f in arm.animation_data.action.layers[0].strips[0].channelbags[0].fcurves if f.data_path == chemin), key=lambda f: f.array_index)


def ecrire(arm, nom, quoi, image, valeurs):
    """Change la valeur d'une clé qui existe déjà, sans rien ajouter à la timeline."""
    for f in courbes(arm, nom, quoi):
        k = next(k for k in f.keyframe_points if round(k.co.x) == image)
        v = valeurs[f.array_index]
        k.co.y = v


def finir(arm):
    """Les quaternions voisins du même signe, et des courbes lisses."""
    for nom in HAUT_DU_CORPS + BOUTS:
        c = courbes(arm, nom, "rotation_quaternion")
        avant = None
        for i in range(len(c[0].keyframe_points) if c else 0):
            q = Quaternion([f.keyframe_points[i].co.y for f in c]).normalized()
            if avant and avant.dot(q) < 0:
                q.negate()
            avant = q
            for f, v in zip(c, q):
                f.keyframe_points[i].co.y = v
        for f in c + courbes(arm, nom, "location"):
            for k in f.keyframe_points:
                k.interpolation, k.handle_left_type, k.handle_right_type = "BEZIER", "AUTO", "AUTO"
            f.update()


def montrer(arm, image):
    bpy.context.scene.frame_set(image)
    vu = arm.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return {b.name: b.matrix.copy() for b in vu.pose.bones}


def noter(arm, nom, image):
    b = arm.pose.bones[nom]
    if courbes(arm, nom, "location"):
        ecrire(arm, nom, "location", image, b.location)
    if courbes(arm, nom, "rotation_quaternion"):
        ecrire(arm, nom, "rotation_quaternion", image, b.rotation_quaternion)


def miroir(arm, de, vers):
    """La pose `de`, vue dans une glace, à l'image `vers`."""
    pose, repos = montrer(arm, de), arm.data.bones
    bpy.context.scene.frame_set(vers)
    for nom in HAUT_DU_CORPS + BOUTS:
        depuis = autre(nom)
        ecart = pose[depuis] @ repos[depuis].matrix_local.inverted()
        vu = MIROIR @ ecart @ MIROIR @ repos[nom].matrix_local
        vu.translation = MIROIR @ pose[depuis].translation  # au repos, les poignées des coudes ne sont pas en face l'une de l'autre
        arm.pose.bones[nom].matrix = vu
        bpy.context.view_layer.update()
    for nom in HAUT_DU_CORPS + BOUTS:
        noter(arm, nom, vers)


def entre(a, b, part):
    """D'une orientation (part 1) à l'autre (part -1)."""
    return b.slerp(a, (part + 1) / 2)


def pres_du_corps(q, part):
    """Au milieu du balancier, le coude frôle le corps au lieu de s'en écarter ; aux deux bouts, rien ne change."""
    u = q @ Vector((0, 1, 0))
    v = Vector((u.x * (1 - .35 * (1 - part * part)), u.y, u.z))
    return u.rotation_difference(v) @ q


def adapter(torsion):
    """`torsion` : de combien Théo a tordu le buste sur Envol, en plus de ce qu'il y avait (autour de la colonne, en radians)."""
    arm, scene = bpy.data.objects["Perso"], bpy.context.scene
    ici = scene.frame_current
    # Le buste : sa torsion en plus se répartit le long du balancier.
    for k, part in BUSTE.items():
        q = Quaternion([f.evaluate(k) for f in courbes(arm, "torse", "rotation_quaternion")]).normalized()
        ecrire(arm, "torse", "rotation_quaternion", k, q @ Quaternion((0, 1, 0), -part * torsion))
    finir(arm)
    miroir(arm, ENVOL, ENVOL + PAS)
    finir(arm)

    # Les deux bouts du balancier, pour chaque bras : derrière ou devant, comptés depuis le buste.
    bouts = {}
    for k in (ENVOL, ENVOL + PAS):
        p = {n: m.to_quaternion() for n, m in montrer(arm, k).items()}
        for c in "GD":
            bouts[k, c] = [p[a].inverted() @ p[b] for a, b in (("torse", f"bras.{c}"), (f"bras.{c}", f"avantbras.{c}"), (f"avantbras.{c}", f"main.{c}"))]
    for k in BUSTE:
        pose = montrer(arm, k)
        for c, signe, main, coude in (("D", 1, "Main droite", "Coude droit"), ("G", -1, "Main gauche", "Coude gauche")):
            derriere, devant = (bouts[ENVOL, c], bouts[ENVOL + PAS, c]) if c == "D" else (bouts[ENVOL + PAS, c], bouts[ENVOL, c])
            q_bras, q_avant, q_main = (entre(a, b, signe * t[k]) for a, b, t in zip(devant, derriere, (BRAS, AVANT_BRAS, MAIN)))
            bras = pose["torse"].to_quaternion() @ pres_du_corps(q_bras, signe * BRAS[k])
            avant = bras @ q_avant
            epaule = pose[f"bras.{c}"].translation
            pli = epaule + bras @ Vector((0, arm.data.bones[f"bras.{c}"].length, 0))
            poignet = pli + avant @ Vector((0, arm.data.bones[f"avantbras.{c}"].length, 0))
            milieu = (epaule + poignet) / 2
            m = (avant @ q_main).to_matrix().to_4x4()
            m.translation = poignet
            arm.pose.bones[main].matrix = m
            arm.pose.bones[coude].matrix = Matrix.Translation(milieu + (pli - milieu).normalized() * .5)
            # Sans mise à jour avant de noter : Blender remettrait la pose de la timeline.
            noter(arm, main, k)
            noter(arm, coude, k)
    finir(arm)
    for k in BUSTE:
        miroir(arm, k, k + PAS)
    for nom in HAUT_DU_CORPS + BOUTS:
        for quoi in ("location", "rotation_quaternion"):
            c = courbes(arm, nom, quoi)
            if c:
                ecrire(arm, nom, quoi, TOUR, {f.array_index: next(k.co.y for k in f.keyframe_points if round(k.co.x) == 0) for f in c})
    finir(arm)
    scene.frame_set(ici)
