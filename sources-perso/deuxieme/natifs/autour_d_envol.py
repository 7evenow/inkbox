"""Théo cale la pose Envol du fichier de `a_retoucher.py` : les autres poses s'y accordent, puis l'autre pas devient le miroir du premier.

Ne dépend que de Blender : se lance aussi dans le sien, sur le fichier ouvert (`adapter()`). Envol n'est pas touché.
Envol est le bout du balancier : un bras au plus loin derrière, l'autre au plus loin devant. Le chemin d'un bout à l'autre s'en déduit.
"""
import bpy
from mathutils import Matrix, Quaternion, Vector

ENVOL, PAS, TOUR = 30, 40, 80
# Où en est le balancier à Contact, Tassement, Poussée : 1 le bras droit devant, -1 derrière (Envol).
BUSTE = {0: .62, 10: -.08, 20: -.78}
# Le poignet droit : la part de celui d'Envol, aux poses voisines. Et de combien la main traîne quand le bras va le plus vite.
POIGNET = {0: 0, 10: .12, 20: .5, 40: .5, 50: .12, 60: 0, 70: 0}
TRAINE = .3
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


def miroir(arm, de, vers, noms):
    """La pose `de`, vue dans une glace, à l'image `vers`."""
    pose, repos = montrer(arm, de), arm.data.bones
    bpy.context.scene.frame_set(vers)
    for nom in noms:
        depuis = autre(nom)
        ecart = pose[depuis] @ repos[depuis].matrix_local.inverted()
        vu = MIROIR @ ecart @ MIROIR @ repos[nom].matrix_local
        vu.translation = MIROIR @ pose[depuis].translation  # au repos, les poignées des coudes ne sont pas en face l'une de l'autre
        arm.pose.bones[nom].matrix = vu
        bpy.context.view_layer.update()
    for nom in noms:
        noter(arm, nom, vers)


def orienter(arm, nom, image, q):
    ecrire(arm, nom, "rotation_quaternion", image, q)


def local(arm, nom, parent, q_parent, q):
    """L'orientation propre d'un os, pour qu'il soit vu tourné comme `q` sous un parent vu tourné comme `q_parent`."""
    r = arm.data.bones
    repos = r[parent].matrix_local.to_quaternion().inverted() @ r[nom].matrix_local.to_quaternion()
    return repos.inverted() @ q_parent.inverted() @ q


def vus(arm, image, *noms):
    p = montrer(arm, image)
    return [p[n].to_quaternion() for n in noms]


def plier(arm, image, avant_, main, ouvert, traine):
    """La main dans l'axe de son avant-bras, plus une part `ouvert` du poignet qu'a posé Théo sur Envol, et `traine` : elle suit avec retard."""
    p = montrer(arm, image)
    q = p[avant_].to_quaternion()
    r = arm.data.bones
    droit = r[avant_].matrix_local.to_quaternion().inverted() @ r["main" + avant_[-2:]].matrix_local.to_quaternion()
    m = (q @ droit @ Quaternion().slerp(ouvert[0], ouvert[1])).to_matrix().to_4x4()
    if traine.length:
        m = (Quaternion(traine.normalized(), traine.length) @ m.to_quaternion()).to_matrix().to_4x4()
    m.translation = p[avant_].translation + q @ Vector((0, r[avant_].length, 0))
    bpy.context.scene.frame_set(image)
    b = arm.pose.bones[main]
    b.matrix = m
    ecrire(arm, main, "rotation_quaternion", image, b.rotation_quaternion)


def adapter(torsion, tetes):
    """Accorde les poses à l'Envol de Théo, sans remplacer une seule de ses retouches de place.

    `torsion` : de combien il a tordu le buste sur Envol, en plus de ce qu'il y avait (autour de la colonne, en radians).
    `tetes` : {image: (cou, tete)}, l'orientation vue du cou et de la tête avant ses retouches : le regard reste droit devant.
    """
    arm, scene = bpy.data.objects["Perso"], bpy.context.scene
    ici = scene.frame_current
    # Le buste : sa torsion en plus monte et redescend avec le balancier. Attention au signe : BUSTE vaut -1 sur Envol, où elle est entière.
    for k, part in BUSTE.items():
        q = Quaternion([f.evaluate(k) for f in courbes(arm, "torse", "rotation_quaternion")]).normalized()
        orienter(arm, "torse", k, q @ Quaternion((0, 1, 0), part * torsion))
    finir(arm)
    # Le bras droit qui revient d'Envol, tel que Théo l'a posé sur Contact bis, est aussi le bras gauche de Contact.
    droit = {(n, q): [next(k.co.y for k in f.keyframe_points if round(k.co.x) == PAS) for f in courbes(arm, n, q)]
             for n, q in (("Main droite", "location"), ("Main droite", "rotation_quaternion"), ("Coude droit", "location"))}
    for k in (0, 10, 20, ENVOL):
        miroir(arm, k, k + PAS, [n for n in HAUT_DU_CORPS + BOUTS])
    for (n, q), v in droit.items():
        ecrire(arm, n, q, PAS, v)
    finir(arm)
    miroir(arm, PAS, 0, ["Main gauche", "Coude gauche"])
    boucler(arm)
    finir(arm)

    # Les poignets : celui de Théo sur Envol s'ouvre et se referme en passant par ses voisines, et la main traîne derrière l'avant-bras.
    p = montrer(arm, ENVOL)
    r = arm.data.bones
    axe = r["avantbras.D"].matrix_local.to_quaternion().inverted() @ r["main.D"].matrix_local.to_quaternion()
    pose = axe.inverted() @ p["avantbras.D"].to_quaternion().inverted() @ p["main.D"].to_quaternion()
    vitesse = {}
    for k in POIGNET:
        a, b = montrer(arm, (k - 3) % TOUR), montrer(arm, (k + 3) % TOUR)
        d = lambda m: (m["torse"].inverted() @ m["main.D"]).translation
        ici_, v = montrer(arm, k), d(b) - d(a)
        q = ici_["torse"].to_quaternion()
        vitesse[k] = (ici_["avantbras.D"].to_quaternion() @ Vector((0, 1, 0))).cross(q @ v)
    fort = max(v.length for v in vitesse.values())
    for k, part in POIGNET.items():
        plier(arm, k, "avantbras.D", "Main droite", (pose, part), -vitesse[k] / fort * TRAINE)
    finir(arm)
    for k in POIGNET:
        miroir(arm, k, (k + PAS) % TOUR, ["Main gauche"])
    boucler(arm)
    finir(arm)

    # Le regard ne suit pas le buste.
    for k in range(0, TOUR, 10):
        torse = vus(arm, k, "torse")[0]
        cou, tete = tetes[k]
        orienter(arm, "cou", k, local(arm, "cou", "torse", torse, cou))
        orienter(arm, "tete", k, local(arm, "tete", "cou", cou, tete))
    boucler(arm)
    finir(arm)
    scene.frame_set(ici)


def boucler(arm):
    """La dernière image est la première."""
    for nom in HAUT_DU_CORPS + BOUTS:
        for quoi in ("location", "rotation_quaternion"):
            c = courbes(arm, nom, quoi)
            if c:
                ecrire(arm, nom, quoi, TOUR, {f.array_index: next(k.co.y for k in f.keyframe_points if round(k.co.x) == 0) for f in c})


def assouplir(part=.62):
    """À n'employer qu'avec l'accord de Théo : le bras droit de Poussée et de Contact bis quitte la place qu'il lui a donnée, pour se trouver sur le chemin d'Envol.

    `part` : où en est le balancier à ces deux poses, de 0 (au milieu) à 1 (tout au bout, Envol).
    """
    arm, scene = bpy.data.objects["Perso"], bpy.context.scene
    ici = scene.frame_current
    suite = (("torse", "bras.D"), ("bras.D", "avantbras.D"), ("avantbras.D", "main.D"))
    propre = lambda k: [q[a].inverted() @ q[b] for q in ({n: m.to_quaternion() for n, m in montrer(arm, k).items()},) for a, b in suite]
    bout = propre(ENVOL)
    for k, voisine in ((20, 10), (PAS, 50)):
        q_bras, q_avant, q_main = (v.slerp(b, part) for v, b in zip(propre(voisine), bout))
        p = montrer(arm, k)
        bras = p["torse"].to_quaternion() @ q_bras
        avant = bras @ q_avant
        epaule = p["bras.D"].translation
        pli = epaule + bras @ Vector((0, arm.data.bones["bras.D"].length, 0))
        main = pli + avant @ Vector((0, arm.data.bones["avantbras.D"].length, 0))
        milieu = (epaule + main) / 2
        m = (avant @ q_main).to_matrix().to_4x4()
        m.translation = main
        scene.frame_set(k)
        arm.pose.bones["Main droite"].matrix = m
        arm.pose.bones["Coude droit"].matrix = Matrix.Translation(milieu + (pli - milieu).normalized() * .5)
        noter(arm, "Main droite", k)
        noter(arm, "Coude droit", k)
    finir(arm)
    for k in (20, PAS):
        miroir(arm, k, (k + PAS) % TOUR, ["Main gauche", "Coude gauche"])
    boucler(arm)
    finir(arm)
    scene.frame_set(ici)
