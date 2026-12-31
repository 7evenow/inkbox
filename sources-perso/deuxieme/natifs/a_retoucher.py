"""Le sprint ou la course, dans un fichier Blender que Théo peut retoucher : huit poses clés sur la timeline, une poignée de couleur par partie du corps.

Usage : python a_retoucher.py ATELIER.blend SORTIE.blend [sprint|course|attente]     écrit le fichier, et dit de combien le chemin entre les poses s'écarte du sprint du jeu
L'écran se range ensuite dans un vrai Blender (`ecran_de_retouche.py`), qui sait changer ses panneaux.
Les poignées sont des os du squelette, pour que tout tienne dans une seule action. Le corps se relit avec `atelier.cuire`.
"""
import math
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import attente  # noqa: E402
import bpy  # noqa: E402
import course  # noqa: E402
import foulee  # noqa: E402
import sequence as s  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

# geste : (son module, secondes pour une boucle comme dans le jeu, main (None : le geste ferme les siennes), images entre deux poses)
GESTES = {"sprint": (course, .5, "poing", 10), "course": (foulee, .62, "souple", 10), "attente": (attente, 6.4, None, 48)}
COTES = {"G": "gauche", "D": "droite"}
LIBELLES = {"bassin": "Bassin", "dos": "Dos", "torse": "Buste", "cou": "Cou", "tete": "Tête", "epaule.G": "Épaule gauche", "epaule.D": "Épaule droite"}
CORPS = {"bassin": .17, "dos": .15, "torse": .19, "cou": .08, "tete": .2}

GUIDE = """LIRE : barre d'espace, pour lire et arrêter

LA TIMELINE, EN BAS
  Une colonne de points = une pose clé.
  Entre deux poses, Blender calcule le chemin.
  Poses rapprochées : rapide. Écartées : lent.
  Flèche haut / bas : pose suivante / d'avant
  Flèche gauche / droite : image par image
  Poses 1 à 4 : celles que tu retouches.
  Poses « bis » : l'autre côté, n'y touche pas.

TOURNER AUTOUR DU PERSO
  Clic molette + bouger : tourner
  Molette : zoomer
  Maj + clic molette : déplacer

RETOUCHER UNE POSE
  1. Flèche haut ou bas, pour être sur une pose.
  2. Clique une poignée de couleur.
  3. G pour déplacer, R pour tourner.
     Clic gauche : valider. Clic droit : annuler.
  La pose est notée toute seule.

  Rouge : son côté droit. Bleu : son côté gauche.
  Carrés : mains et pieds (G et R)
  Boules : coudes et genoux (G)
  Anneaux : épaules, tête, buste, bassin (R)

SE TROMPER : Ctrl + Z    ENREGISTRER : Ctrl + S
Puis dis à Claude : « c'est prêt ».
"""


def forme(nom, points, aretes):
    m = bpy.data.meshes.new(nom)
    m.from_pydata(points, aretes, [])
    o = bpy.data.objects.new(nom, m)
    o.use_fake_user = True
    return o


def formes():
    n = 32
    rond = [(math.cos(2 * math.pi * i / n), 0, math.sin(2 * math.pi * i / n)) for i in range(n)]
    tour = [(i, (i + 1) % n) for i in range(n)]
    cube = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    boule = rond + [(x, z, 0) for x, _, z in rond] + [(0, x, z) for x, _, z in rond]
    return {
        "anneau": forme("Poignée anneau", rond, tour),
        "carre": forme("Poignée carré", cube, [(a, b) for a in range(8) for b in range(a) if sum(p != q for p, q in zip(cube[a], cube[b])) == 1]),
        "boule": forme("Poignée boule", boule, [(a + k * n, b + k * n) for k in range(3) for a, b in tour]),
    }


def installer(arm):
    """Les repères de l'atelier deviennent des os : rend {os-poignée: repère qu'il remplace}."""
    remplace = {}
    for c, nom in COTES.items():
        remplace[f"Main {nom}"] = f"main.{c}", f"main.{c}"
        remplace[f"Pied {nom.replace('droite', 'droit')}"] = f"pied.{c}", f"pied.{c}"
        remplace[f"Coude {nom.replace('droite', 'droit')}"] = f"avantbras.{c} pli", None
        remplace[f"Genou {nom.replace('droite', 'droit')}"] = f"mollet.{c} pli", None
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    for nom, (repere, os) in remplace.items():
        b = eb.new(nom)
        b.head = Vector((0, 0, 0))
        b.tail = Vector((0, .1, 0))
        if os:
            b.matrix = arm.data.edit_bones[os].matrix
        else:
            b.translate(bpy.data.objects[repere].location)
        b.use_deform = False
        # Les mains et les coudes suivent le buste : le tourner emmène les bras.
        if nom.startswith(("Main", "Coude")):
            b.parent = eb["torse"]
    bpy.ops.object.mode_set(mode="POSE")
    for b in arm.pose.bones:
        for k in b.constraints:
            for quoi, sous in (("target", "subtarget"), ("pole_target", "pole_subtarget")):
                o = getattr(k, quoi, None)
                nom = next((n for n, (r, _) in remplace.items() if o and o.name == r), None)
                if nom:
                    setattr(k, quoi, arm)
                    setattr(k, sous, nom)
    return {n: r for n, (r, _) in remplace.items()}


def habiller(arm, reperes):
    f = formes()
    b_ = arm.pose.bones
    noms = list(CORPS) + [f"epaule.{c}" for c in COTES] + list(reperes)
    vues = arm.data.collections.new("Poignées")
    # Un os rangé nulle part resterait visible : tous les autres vont dans une boîte cachée.
    caches = arm.data.collections.new("Os du corps")
    for b in arm.data.bones:
        if b.name not in noms:
            caches.assign(b)
    for col in list(arm.data.collections):
        col.is_visible = col == vues
    for nom in noms:
        b = b_[nom]
        for col in list(b.bone.collections):
            col.unassign(b.bone)
        vues.assign(b.bone)
        b.rotation_mode = "QUATERNION"
        b.use_custom_shape_bone_size = False
        b.custom_shape_wire_width = 3
        droite, gauche = nom.endswith(("droite", "droit", ".D")), nom.endswith(("gauche", ".G"))
        b.color.palette = "CUSTOM"
        teinte = (1, .15, .12) if droite else (.2, .55, 1) if gauche else (1, .75, .1)
        b.color.custom.normal, b.color.custom.select, b.color.custom.active = teinte, (1, 1, 1), (1, 1, 1)
        if nom in CORPS:
            b.custom_shape, taille = f["anneau"], CORPS[nom]
            if nom == "tete":  # autour du crâne, pas du cou
                b.custom_shape_translation = (0, .2, 0)
        elif nom.startswith("epaule"):
            b.custom_shape, taille = f["anneau"], .12
            b.custom_shape_transform = b_["bras" + nom[-2:]]
        elif nom.startswith(("Main", "Pied")):
            b.custom_shape, taille = f["carre"], .085
        else:
            b.custom_shape, taille = f["boule"], .04
            b.lock_rotation, b.lock_rotation_w = (True,) * 3, True
        b.custom_shape_scale_xyz = (taille,) * 3
        b.lock_scale = (True,) * 3
        if nom != "bassin" and nom not in reperes:
            b.lock_location = (True,) * 3
    return noms


def relever(arm):
    """La pose de l'atelier : ce que les os reçoivent, où sont les repères, et ce qu'on voit."""
    bpy.context.view_layer.update()
    return ({b.name: b.matrix_basis.copy() for b in arm.pose.bones}, {o.name: o.matrix_world.copy() for o in bpy.data.objects if o.type == "EMPTY"}, atelier.poser(arm))


def main(blend, sortie, geste="sprint"):
    allure, duree, main_, ECART = GESTES[geste]
    arm = atelier.ouvrir(blend)
    total = 8 * ECART
    vrai = []
    for k in range(total):
        allure.courir(arm, k / total)
        if main_:
            s.doigts(arm, main_)
        vrai.append(relever(arm))
    reperes = installer(arm)
    noms = habiller(arm, reperes)
    for o in [o for o in bpy.data.objects if o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    arm.animation_data_clear()
    for b in arm.pose.bones:
        b.rotation_mode = "QUATERNION"
        b.matrix_basis = vrai[0][0].get(b.name, Matrix())
    scene = bpy.context.scene
    avant = {}
    for k in range(9):
        base, rep, _ = vrai[(k % 8) * ECART]
        for nom in noms:
            if nom not in reperes:
                arm.pose.bones[nom].matrix_basis = base[nom]
        bpy.context.view_layer.update()
        for nom, r in reperes.items():
            arm.pose.bones[nom].matrix = rep[r] if nom.startswith(("Main", "Pied")) else Matrix.Translation(rep[r].translation)
        bpy.context.view_layer.update()
        for nom in noms:
            b = arm.pose.bones[nom]
            q = b.rotation_quaternion.copy()
            if nom in avant and avant[nom].dot(q) < 0:
                q.negate()
            b.rotation_quaternion = avant[nom] = q
            quoi = (["location"] if nom == "bassin" or nom in reperes else []) + ([] if nom.startswith(("Coude", "Genou")) else ["rotation_quaternion"])
            for q_ in quoi:
                b.keyframe_insert(q_, frame=k * ECART, group=LIBELLES.get(nom, nom),
                                  keytype="KEYFRAME" if k < 4 or k == 8 or len(allure.CLES) == 8 else "BREAKDOWN")
    act = arm.animation_data.action
    act.name = geste.capitalize()
    act.use_frame_range, act.use_cyclic, act.frame_start, act.frame_end = True, True, 0, total
    for fc in act.layers[0].strips[0].channelbags[0].fcurves:
        for p in fc.keyframe_points:
            p.interpolation, p.handle_left_type, p.handle_right_type = "BEZIER", "AUTO", "AUTO"
        fc.modifiers.new("CYCLES")
        fc.update()

    # Le chemin que Blender calcule entre les huit poses, contre celui du jeu.
    pire = {}
    for k in range(total):
        scene.frame_set(k)
        ici = atelier.poser(arm)
        for nom in ("torse", "tete", "bras.D", "avantbras.D", "main.D", "main.G", "pied.D", "pied.G", "mollet.D"):
            d = (ici[nom].translation - vrai[k][2][nom].translation).length * 100
            pire[nom] = max(pire.get(nom, (0, 0)), (round(d, 1), k))
        if k % ECART == 0:
            pire["aux poses"] = max(pire.get("aux poses", 0), max((ici[n].translation - vrai[k][2][n].translation).length * 100 for n in ici if n in vrai[k][2]))
    print("ECARTS cm", pire)

    presenter(arm, scene, total, geste, allure, duree)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)


def presenter(arm, scene, total, geste, allure, duree):
    """Ce qu'il voit en ouvrant : la pose 1, les poignées, toutes les poses en bas, le mode d'emploi à côté."""
    scene.name = f"{geste.capitalize()} à retoucher"
    scene.render.fps = round(total / duree)
    scene.sync_mode = "FRAME_DROP"
    scene.frame_start, scene.frame_end = 0, total - 1
    scene.timeline_markers.clear()
    for k in range(8):
        scene.timeline_markers.new(f"{k + 1} {allure.CLES[k % len(allure.CLES)]['nom']}" + (" bis" if k >= len(allure.CLES) else ""), frame=k * total // 8)
    ts = scene.tool_settings
    ts.use_keyframe_insert_auto = True
    ts.use_keyframe_cycle_aware = True
    for o in scene.objects:
        o.hide_select = o != arm
    arm.show_in_front = True
    texte = bpy.data.texts.new("MODE D'EMPLOI")
    texte.write(GUIDE if len(allure.CLES) == 4 else GUIDE.replace('''  Poses 1 à 4 : celles que tu retouches.
  Poses « bis » : l'autre côté, n'y touche pas.
''', '''  Les huit poses se retouchent toutes.
  La fin se recolle toute seule au début.
'''))
    texte.cursor_set(0)
    scene.frame_set(0)


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]), *sys.argv[3:4])
