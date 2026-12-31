"""L'atelier des gestes natifs : le squelette du jeu dans Blender, avec des poignées, et de quoi cuire puis exporter ce qu'on y anime.

Le squelette n'est pas importé du jeu : il est construit par le même script que le corps (`../../commun/construire_habille.py`), donc avec les mêmes axes.
`aller_retour.py` le prouve : un geste exporté d'ici prend dans le jeu la pose que montrait Blender.
"""
import json
import math
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(RACINE / "sources-perso" / "commun")]
import bpy  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

IPS = 60
MEMBRES = {"pied": "mollet", "main": "avantbras"}
AIDES = {"hanche": "cuisse", "genou": "mollet", "coude": "avantbras", "boule": "bras"}
PHALANGES = ("pouce", "index", "majeur", "annulaire", "petit")
# Le jeu les tourne lui-même à chaque image (src/affichage/articulations.ts) : les exporter ne servirait à rien.
AUTOMATIQUES = ("hanche.", "genou.", "coude.", "boule.", "manche", "pouce", "index", "majeur", "annulaire", "petit")


def preparer(fichier):
    """Construit le corps une fois (une demi-minute) et le range dans `fichier`. Ensuite, on l'ouvre."""
    import tempfile
    import construire_habille
    with tempfile.TemporaryDirectory() as ici:
        construire_habille.construire(Path(ici), 1024, "revers", "jeu")
    bpy.context.scene.render.fps = IPS
    arm = squelette()
    arm["mains"] = json.dumps(releve_des_mains(arm))
    peindre(construire_habille.teintes())
    arm.animation_data_clear()
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    if "animations" in arm:
        del arm["animations"]
    for b in arm.pose.bones:
        b.matrix_basis = Matrix()
        b.rotation_mode = "QUATERNION"
    poignees(arm)
    import doigts
    doigts.appliquer(arm)                                                     # poignées et limites des doigts, débrayées : IK à 1 pour s'en servir
    fichier.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(fichier), compress=True)


def releve_des_mains(arm):
    """Les trois mains du corps (plate, naturelle, poing) : le jeu les pose tout seul, ici il faut le faire pour les voir."""
    arm.animation_data_create()
    for piste in arm.animation_data.nla_tracks:
        piste.mute = True
    mains = {}
    for act in bpy.data.actions:
        if not act.name.startswith("Main "):
            continue
        arm.animation_data.action = act
        if not arm.animation_data.action_slot:
            arm.animation_data.action_slot = act.slots[0]
        bpy.context.scene.frame_set(0)
        mains[act.name[5:]] = {b.name: list(b.rotation_quaternion) for b in arm.pose.bones if b.name.startswith(PHALANGES)}
    arm.animation_data.action = None
    return mains


def peindre(teintes):
    """Les couleurs du jeu sur les matières, pour que les images de l'atelier lui ressemblent."""
    for m in bpy.data.materials:
        nom = m.name.split("__")[0]
        if nom in teintes:
            m.diffuse_color = (*(v ** 2.2 for v in en_unites(teintes[nom][0])), 1)


def en_unites(couleur):
    return [v / 255 for v in couleur] if max(couleur) > 1 else couleur


def fermer(arm, cote, main):
    """La main `cote` (G ou D) prend la pose « plate », « naturelle », « poing », ou « souple » : à demi fermée."""
    mains = json.loads(arm["mains"])
    for nom, q in mains["poing" if main == "souple" else main].items():
        if nom.endswith("." + cote):
            q = Quaternion(q)
            arm.pose.bones[nom].rotation_quaternion = Quaternion(mains["naturelle"][nom]).slerp(q, .55) if main == "souple" else q


def ouvrir(fichier):
    if not fichier.exists():
        preparer(fichier)
    bpy.ops.wm.open_mainfile(filepath=str(fichier))
    return squelette()


def squelette():
    return next(o for o in bpy.data.objects if o.type == "ARMATURE")


def poignees(arm):
    """Aux pieds et aux mains : le bout du membre (place et rotation), et un repère vers lequel pointe le genou ou le coude."""
    for bout, os in MEMBRES.items():
        for c in "GD":
            b = arm.data.bones[f"{os}.{c}"]
            haut, pli, fin = b.parent.head_local, b.head_local, b.tail_local
            # Le repère du pli est dans le plan du membre au repos : ainsi, poignées au repos, le membre ne bouge pas.
            droit = (fin - haut).normalized()
            vers = (pli - haut) - droit * (pli - haut).dot(droit)
            cible, pole = repere(f"{bout}.{c}", fin, .06, "CUBE"), repere(f"{os}.{c} pli", pli + vers.normalized() * .5, .04, "SPHERE")
            ik = arm.pose.bones[b.name].constraints.new("IK")
            ik.target, ik.pole_target, ik.chain_count, ik.use_stretch = cible, pole, 2, False
            regler_le_pli(arm, ik, b.parent)
            # Le pied et la main gardent la rotation de leur poignée, quoi que fasse le membre.
            cible.rotation_mode = "QUATERNION"
            m = arm.data.bones[f"{bout}.{c}"].matrix_local.to_quaternion()
            cible.rotation_quaternion = m
            t = arm.pose.bones[f"{bout}.{c}"].constraints.new("COPY_ROTATION")
            t.target = cible


    # Les os d'aide suivent à moitié, comme dans le jeu : genoux et coudes gardent leur épaisseur ici aussi.
    for aide, de in AIDES.items():
        for c in "GD":
            suit = arm.pose.bones[f"{aide}.{c}"].constraints.new("COPY_ROTATION")
            suit.target, suit.subtarget, suit.influence = arm, f"{de}.{c}", .5
            suit.target_space = suit.owner_space = "LOCAL"


def repere(nom, ou, taille, forme):
    o = bpy.data.objects.new(nom, None)
    o.empty_display_type, o.empty_display_size, o.location = forme, taille, ou
    bpy.context.collection.objects.link(o)
    return o


def regler_le_pli(arm, ik, os):
    """Tourne le membre sur lui-même jusqu'à ce qu'il retrouve sa pose de repos : son pli regarde alors le repère."""
    repos = os.matrix_local.to_quaternion()

    def ecart(angle):
        ik.pole_angle = angle
        bpy.context.view_layer.update()
        return poser(arm)[os.name].to_quaternion().rotation_difference(repos).angle

    tour = [math.radians(d) for d in range(-180, 180, 10)]
    ici, pas = min(tour, key=ecart), math.radians(10)
    while pas > 1e-5:
        pas /= 2
        ici = min((ici - pas, ici, ici + pas), key=ecart)
    if ecart(ici) > math.radians(.5):
        raise ValueError(f"{os.name} : sa poignée ne retrouve pas le repos")


def poser(arm):
    """Ce que Blender montre à cette image, poignées comprises : la place de chaque os dans le squelette."""
    vu = arm.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return {b.name: b.matrix.copy() for b in vu.pose.bones}


def cuire(arm, debut, fin):
    """Le geste image par image, tel que Blender le montre : il ne dépend plus des poignées."""
    images = []
    for k in range(debut, fin + 1):
        bpy.context.scene.frame_set(k)
        images.append(poser(arm))
    return images


def noter_la_reference(gestes, ips, sortie, sauf=()):
    """Ce que Blender montre, à huit instants de chaque geste : la place de chaque os, comptée comme dans le jeu (y en haut).
    `tests/natifs.test.ts` exige que le jeu retrouve ces places : un export qui perdrait un mouvement ne passe plus."""
    reference = {}
    for nom, (images, *_) in gestes.items():
        if nom in sauf:
            continue
        reference[nom] = [{"t": round(k / ips, 5), "os": {
            os.replace(".", ""): [round(m.translation.x, 4), round(m.translation.z, 4), round(-m.translation.y, 4)]
            for os, m in images[k].items() if not os.startswith(AUTOMATIQUES)}}
            for k in (len(images) * i // 8 for i in range(8))]
    sortie.write_text(json.dumps(reference, separators=(",", ":")))


def exporter(arm, gestes, sortie, des_doigts=()):
    """`gestes` : nom -> (images cuites, durée, boucle ?, vitesse en m/s). Un squelette neuf les porte, sans poignées ni contraintes.
    `des_doigts` : ceux de ces gestes qui ne sont qu'une main dessinée : ils ne portent que les phalanges."""
    os = arm.data.bones
    neuf = bpy.data.objects.new("Perso", arm.data.copy())
    bpy.context.collection.objects.link(neuf)
    bpy.context.view_layer.objects.active = neuf                              # les os de commande des doigts restent dans Blender
    bpy.ops.object.mode_set(mode="EDIT")
    for b in [b for b in neuf.data.edit_bones if b.name.startswith(("cmd_", "rel_", "doigt_"))]:
        neuf.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    neuf.matrix_world = arm.matrix_world
    bpy.context.view_layer.update()
    neuf.animation_data_create()
    for b in neuf.pose.bones:
        b.rotation_mode = "QUATERNION"
    for nom, (images, *_) in gestes.items():
        neuf.animation_data.action = act = bpy.data.actions.new(nom)
        avant, bougent = {}, set()
        # Les os qui changent de place, et pas seulement d'orientation, au moins à une image : leur place est notée à toutes.
        for pose in images:
            for b in neuf.pose.bones:
                parent = os[b.name].parent
                repos = parent.matrix_local.inverted() @ os[b.name].matrix_local if parent else os[b.name].matrix_local
                ici = pose[parent.name].inverted() @ pose[b.name] if parent else pose[b.name]
                if not parent or (ici.translation - repos.translation).length > 1e-4:
                    bougent.add(b.name)
        for k, pose in enumerate(images):
            for b in neuf.pose.bones:
                if not b.name.startswith(PHALANGES) if nom in des_doigts else b.name.startswith(AUTOMATIQUES):
                    continue
                parent = os[b.name].parent
                repos = parent.matrix_local.inverted() @ os[b.name].matrix_local if parent else os[b.name].matrix_local
                ici = pose[parent.name].inverted() @ pose[b.name] if parent else pose[b.name]
                place, q, _ = (repos.inverted() @ ici).decompose()
                if b.name in avant and avant[b.name].dot(q) < 0:
                    q.negate()
                avant[b.name] = q.copy()
                b.rotation_quaternion = q
                b.keyframe_insert("rotation_quaternion", frame=k)
                if b.name in bougent:
                    b.location = place
                    b.keyframe_insert("location", frame=k)
        neuf.animation_data.action = None
        piste = neuf.animation_data.nla_tracks.new()
        piste.name = nom
        piste.strips.new(nom, 0, act)
        piste.mute = True
        for b in neuf.pose.bones:
            b.matrix_basis = Matrix()
    neuf["animations"] = json.dumps({nom: {"duree": duree, "boucle": boucle, "vitesse": round(vitesse, 3)} for nom, (_, duree, boucle, vitesse) in gestes.items()})
    # Une petite pièce accompagne le squelette : `alleger-gestes` en a besoin pour le lire, puis la retire.
    piece = min((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices)).copy()
    bpy.context.collection.objects.link(piece)
    piece.parent = neuf
    next(m for m in piece.modifiers if m.type == "ARMATURE").object = neuf
    bpy.ops.object.select_all(action="DESELECT")
    neuf.select_set(True)
    piece.select_set(True)
    bpy.context.view_layer.objects.active = neuf
    bpy.ops.export_scene.gltf(filepath=str(sortie), export_format="GLB", use_selection=True, export_yup=True, export_extras=True, export_skins=True,
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)
    for o in (piece, neuf):
        bpy.data.objects.remove(o)
