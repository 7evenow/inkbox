"""Les poses clés de la première séquence (arrêt, marche, course), à faire valider par Théo avant d'animer.

Usage : python poses_cles.py ATELIER.blend CAPTURES SORTIE.blend
CAPTURES : le dossier des .bvh de Carnegie Mellon (https://github.com/una-dinosauria/cmu-mocap), jamais dans le dépôt.
Chaque pose part d'un instant mesuré, ramené à ses proportions, puis grossi selon son caractère : une bagarreuse, lourde sur ses appuis, le menton bas.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation as R

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import bvh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

# nom : (capture, images du cycle ou des instants, réglages). Pour un cycle, les phases se comptent d'une pose du pied gauche à la suivante.
MARCHE = dict(capture="104_28", cycle=(136, 251), phases=(0, .11, .27, .45), noms=("Contact", "Appui", "Passage", "Poussée"),
              foulee=1.0, leve=1.15, hanches=2.2, torse=2.1, penche=9, menton=10, bras=1.45, coudes=.14, avance=.08, main="poing", bas=.05, ouvert=16, large=.05)
COURSE = dict(capture="104_37", cycle=(28, 117), phases=(0, .12, .28, .43), noms=("Contact", "Appui", "Poussée", "Envol"),
              foulee=1.3, leve=1.25, hanches=1.7, torse=1.8, penche=25, menton=-6, bras=1.5, coudes=.12, avance=.04, main="poing", bas=.07)
ELAN = dict(COURSE, arriere=True, torse=1.2, penche=34, menton=-14, bas=.09)
# L'attente : les jambes et le poids viennent de vraies personnes qui attendent ; les mains et la tête sont à elle.
# mains : (devant, dehors, hauteur) depuis la hanche du même côté, en mètres ; tete : (menton, tourne, penche) en degrés.
APPUIS = ((.24, -.25, 20), (-.21, .18, -48))
ATTENTE = [
    dict(nom="Ancrage", poids=-.07, pieds=APPUIS, bas=.14, bassin=(2, -30, 7), torse=(17, 18, -7), tete=(17, -4, 4), G=(.29, .13, .14), D=(-.13, .26, .06), mains=("poing", "poing")),
    dict(nom="Roule les épaules", poids=-.06, pieds=APPUIS, bas=.035, bassin=(-2, -12, 6), torse=(-9, 8, -7), tete=(-10, -6, -20), G=(-.02, .25, .07), D=(-.11, .24, .08), mains=("plate", "plate"), epaules=22),
    dict(nom="Poing dans la paume", poids=.06, pieds=APPUIS, bas=.09, bassin=(4, -8, -5), torse=(13, -4, 3), tete=(12, 7, -4), G=(.28, .025, .37), D=(.27, .0, .36), mains=("plate", "poing")),
    dict(nom="Main à la nuque", poids=-.095, pieds=APPUIS, bas=.055, bassin=(-2, -26, 9), torse=(-2, -6, -8), tete=(2, -50, 10), G=(.09, .2, .0), D=(-.06, .1, .72), mains=("naturelle", "naturelle")),
]

CHEVILLE = (18, 25)  # degrés : pointe relevée, pointe tendue
C = R.from_matrix([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
CAPTURES = {}


def lire(nom, dossier):
    """La capture dans le repère de l'atelier (haut z, elle avance vers -y)."""
    if nom not in CAPTURES:
        P, Q, _ = bvh.lire(dossier / f"{nom}.bvh")
        P = {k: C.apply(v) for k, v in P.items()}
        av = P["Hips"][-1] - P["Hips"][0]
        cap = R.from_euler("z", -math.pi / 2 - math.atan2(av[1], av[0]))
        CAPTURES[nom] = {k: cap.apply(v) for k, v in P.items()}, {k: cap * C * v * C.inv() for k, v in Q.items()}
    return CAPTURES[nom]


def m(rotation):
    return Matrix(rotation.as_matrix().tolist())


def tourner(arm, nom, rotation):
    """Tourne un os, depuis son repos, d'une rotation dite dans les axes du perso."""
    b = arm.pose.bones[nom]
    bpy.context.view_layer.update()
    repos = arm.data.bones[nom].matrix_local
    cible = (m(rotation) @ repos.to_3x3()).to_4x4()
    cible.translation = b.matrix.translation
    b.matrix = cible


def angles(penche=0, tourne=0, cote=0):
    """Se pencher en avant, tourner vers sa gauche, pencher vers sa gauche, en degrés."""
    return R.from_euler("z", tourne, degrees=True) * R.from_euler("y", cote, degrees=True) * R.from_euler("x", penche, degrees=True)


def placer(arm, hanches, rotation):
    """Le bassin tourné, et le milieu de ses hanches à cette place."""
    tourner(arm, "bassin", rotation)
    bpy.context.view_layer.update()
    b = arm.pose.bones["bassin"]
    milieu = (arm.pose.bones["cuisse.G"].head + arm.pose.bones["cuisse.D"].head) / 2
    cible = b.matrix.copy()
    cible.translation += Vector(hanches.tolist()) - milieu
    b.matrix = cible
    bpy.context.view_layer.update()


def viser(arm, cote, main, coude):
    """La main là, le coude vers là. La main suit son avant-bras."""
    os = arm.data.bones
    poignee, pli = bpy.data.objects[f"main.{cote}"], bpy.data.objects[f"avantbras.{cote} pli"]
    epaule = np.array(arm.pose.bones[f"bras.{cote}"].head)
    long = os[f"bras.{cote}"].length + os[f"avantbras.{cote}"].length
    vers = main - epaule
    main = epaule + vers * min(1, long * .985 / np.linalg.norm(vers))
    poignee.location = main.tolist()
    milieu = (epaule + main) / 2
    pli.location = (milieu + (coude - milieu) / np.linalg.norm(coude - milieu) * .5).tolist()
    bpy.context.view_layer.update()
    avant = arm.pose.bones[f"avantbras.{cote}"]
    repos = os[f"avantbras.{cote}"].tail_local - os[f"avantbras.{cote}"].head_local
    poignee.rotation_quaternion = repos.rotation_difference(avant.tail - avant.head) @ os[f"main.{cote}"].matrix_local.to_quaternion()


def poser_pied(arm, cote, ou, tangage=0, ouvert=0, releve=None):
    """Le pied là. `tangage` : la pointe vers le bas (+) ou le haut (-), tenu dans ce que permet la cheville."""
    os = arm.data.bones
    hanche = np.array(arm.pose.bones[f"cuisse.{cote}"].head)
    long = os[f"cuisse.{cote}"].length + os[f"mollet.{cote}"].length
    vers = ou - hanche
    ou = hanche + vers * min(1, long * .997 / np.linalg.norm(vers))
    pied = bpy.data.objects[f"pied.{cote}"]
    pied.location = ou.tolist()
    # Le genou regarde où regarde le pied, devant.
    devant = R.from_euler("z", ouvert, degrees=True).apply([0, -1, 0])
    bpy.data.objects[f"mollet.{cote} pli"].location = ((hanche + ou) / 2 + devant * .6).tolist()
    bpy.context.view_layer.update()
    tibia = arm.pose.bones[f"mollet.{cote}"]
    v = tibia.tail - tibia.head
    suit = math.degrees(math.atan2(v.y, -v.z))  # la cheville au neutre : le pied suit le tibia
    tangage = min(max(tangage, suit - (releve or CHEVILLE[0])), suit + (releve or CHEVILLE[1]))
    rotation = angles(tourne=ouvert) * R.from_euler("x", tangage, degrees=True)
    pied.rotation_quaternion = (m(rotation) @ os[f"pied.{cote}"].matrix_local.to_3x3()).to_quaternion()


def semelle(c):
    """Le point le plus bas de la chaussure, sur le maillage déformé."""
    arm = bpy.data.objects["Perso"]
    os = {f"pied.{c}", *(b.name for b in arm.data.bones[f"pied.{c}"].children_recursive)}
    graphe = bpy.context.evaluated_depsgraph_get()
    bas = math.inf
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        groupes = {g.index for g in o.vertex_groups if g.name in os}
        if not groupes:
            continue
        ids = [v.index for v in o.data.vertices if sum(g.weight for g in v.groups if g.group in groupes) > .6]
        if not ids:
            continue
        e = o.evaluated_get(graphe)
        me = e.to_mesh()
        bas = min(bas, min((e.matrix_world @ me.vertices[i].co).z for i in ids))
        e.to_mesh_clear()
    return bas


def au_sol(arm, c, pose=True, mini=0):
    """Un pied posé touche le sol ; un pied levé reste au moins à `mini` au-dessus."""
    for _ in range(3):
        bpy.context.view_layer.update()
        ecart = semelle(c) - (0 if pose else mini)
        if abs(ecart) < .002 or (not pose and ecart > 0):
            return
        bpy.data.objects[f"pied.{c}"].location.z -= ecart


def mesures(arm):
    os = arm.data.bones
    jambe = os["cuisse.G"].length + os["mollet.G"].length
    bras = os["bras.G"].length + os["avantbras.G"].length
    return jambe, bras, os["pied.G"].head_local.z, os["cuisse.G"].head_local.x


def d_une_capture(arm, dossier, r, image):
    """Une pose d'un cycle de marche ou de course."""
    P, Q = lire(r["capture"], dossier)
    a, b = r["cycle"]
    jambe, bras, cheville, demi = mesures(arm)
    lg = lambda x, y: np.linalg.norm(P[x][a] - P[y][a])
    s, sb = jambe / (lg("LeftUpLeg", "LeftLeg") + lg("LeftLeg", "LeftFoot")), bras / (lg("LeftArm", "LeftForeArm") + lg("LeftForeArm", "LeftHand"))
    hanche = lambda k: (P["LeftUpLeg"][k] + P["RightUpLeg"][k]) / 2
    sol = min(P["LeftFoot"][a:b + 1, 2].min(), P["RightFoot"][a:b + 1, 2].min())
    large = P["LeftUpLeg"][a:b + 1, 0].mean() - P["RightUpLeg"][a:b + 1, 0].mean()
    ecart = lambda n, k: (Q[n][k] * Q[n][a:b].mean().inv()).as_rotvec()
    # Le tronc : ce qui oscille autour de sa moyenne sur le cycle, grossi, plus son penchant à elle.
    placer(arm, np.array([(hanche(image)[0] - hanche(np.arange(a, b)).mean(0)[0]) * s, 0, (hanche(image)[2] - sol) * s + cheville - r["bas"]]),
           angles(penche=r["penche"] * .4) * R.from_rotvec(ecart("Hips", image) * r["hanches"]))
    for os, n, part in (("dos", "LowerBack", .7), ("torse", "Spine1", 1)):
        tourner(arm, os, angles(penche=r["penche"] * part) * R.from_rotvec(ecart(n, image) * r["torse"]))
    tourner(arm, "cou", angles(penche=r["penche"] * .3, tourne=0) * R.from_rotvec(ecart("Neck1", image) * .5))
    tourner(arm, "tete", angles(penche=r["menton"]) * R.from_rotvec(ecart("Head", image) * .4))
    for c, cap, signe in (("G", "Left", 1), ("D", "Right", -1)):
        rel = P[cap + "Foot"][image] - hanche(image)
        ou = np.array([signe * (demi + .015 + r.get("large", 0)) + (rel[0] - signe * large / 2) * s * .5, rel[1] * s * r["foulee"],
                       cheville + max(0, P[cap + "Foot"][image, 2] - sol - .015) * s * r["leve"]])
        # La pointe suit la capture autour de ce qu'elle fait à plat.
        v = P[cap + "ToeBase"][a:b] - P[cap + "Foot"][a:b]
        plat = v[np.argsort(P[cap + "Foot"][a:b, 2])[:len(v) // 4]].mean(0)
        maintenant = P[cap + "ToeBase"][image] - P[cap + "Foot"][image]
        tangage = math.degrees(math.atan2(maintenant[2], np.linalg.norm(maintenant[:2])) - math.atan2(plat[2], np.linalg.norm(plat[:2])))
        poser_pied(arm, c, ou, -tangage, signe * r.get("ouvert", 7))
        haut = max(0, P[cap + "Foot"][image, 2] - sol - .015)
        au_sol(arm, c, pose=haut < .08, mini=haut * s * .6)
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        main = P[cap + "Hand"][image] - P[cap + "Arm"][image]
        coude = P[cap + "ForeArm"][image] - P[cap + "Arm"][image]
        dehors = np.array([signe * r["coudes"], 0, 0])
        if r.get("arriere"):
            balance = main[1] * sb * .25
            la = epaule + [signe * .16, .3 + balance, -.22 + balance * .4]
            viser(arm, c, la, epaule + [signe * .24, .18, -.06])
            atelier.fermer(arm, c, "plate")
            continue
        la = epaule + main * sb * [1, r["bras"], 1] + dehors + [0, -r["avance"], 0]
        # La main ne passe pas devant la cuisse ni le short.
        la[0] = signe * max(signe * la[0], demi + .15) if r["main"] != "poing" or la[2] < epaule[2] - .3 else la[0]
        viser(arm, c, la, epaule + coude * sb * [1, r["bras"], 1] + dehors * 2)
        atelier.fermer(arm, c, r["main"])


def d_attente(arm, r):
    """Une pose d'attente. `poids` : de combien les hanches vont vers son pied gauche (+) ou droit (-)."""
    jambe, bras, cheville, demi = mesures(arm)
    placer(arm, np.array([r["poids"], 0, jambe + cheville - r["bas"]]), angles(*r["bassin"]))
    for os, part in (("dos", .5), ("torse", 1)):
        tourner(arm, os, angles(*(v * part for v in r["torse"])))
    tourner(arm, "cou", angles(*(v * .4 for v in r["tete"])))
    tourner(arm, "tete", angles(*r["tete"]))
    for c, signe, (x, y, ouvert) in (("G", 1, r["pieds"][0]), ("D", -1, r["pieds"][1])):
        poser_pied(arm, c, np.array([x, y, cheville]), 0, ouvert, releve=45)  # à l'arrêt, les deux semelles à plat
        au_sol(arm, c)
    for c, signe, main in (("G", 1, r["mains"][0]), ("D", -1, r["mains"][1])):
        if r.get("epaules"):
            tourner(arm, f"epaule.{c}", R.from_euler("y", -signe * r["epaules"], degrees=True))
        bpy.context.view_layer.update()
        devant, dehors, haut = r[c]
        hanche, epaule = np.array(arm.pose.bones[f"cuisse.{c}"].head), np.array(arm.pose.bones[f"bras.{c}"].head)
        la = hanche + [signe * dehors, -devant, haut]
        viser(arm, c, la, (epaule + la) / 2 + [signe * .2, .18, 0])
        atelier.fermer(arm, c, main)


def figer(arm, image):
    for b in arm.pose.bones:
        b.keyframe_insert("rotation_quaternion", frame=image)
        if b.name in ("racine", "bassin"):
            b.keyframe_insert("location", frame=image)
    for o in bpy.data.objects:
        if o.type == "EMPTY":
            o.keyframe_insert("location", frame=image)
            if o.rotation_mode == "QUATERNION":
                o.keyframe_insert("rotation_quaternion", frame=image)


def main(blend, dossier, sortie):
    arm = atelier.ouvrir(blend)
    scene, image, noms = bpy.context.scene, 1, []
    toutes = [("Attente", r["nom"], lambda r=r: d_attente(arm, r)) for r in ATTENTE]
    for titre, r in (("Marche", MARCHE), ("Course", COURSE), ("Course bras en arrière", ELAN)):
        a, b = r["cycle"]
        toutes += [(titre, n, lambda r=r, k=round(a + u * (b - a)): d_une_capture(arm, dossier, r, k)) for n, u in zip(r["noms"], r["phases"])]
    for titre, nom, faire in toutes:
        scene.frame_set(image)
        for b in arm.pose.bones:
            b.matrix_basis = Matrix()
        faire()
        figer(arm, image)
        noms.append(f"{titre} : {nom}")
        scene.timeline_markers.new(noms[-1], frame=image)
        image += 1
    for act in bpy.data.actions:
        for couche in act.layers:
            for bande in couche.strips:
                for sac in bande.channelbags:
                    for courbe in sac.fcurves:
                        for point in courbe.keyframe_points:
                            point.interpolation = "CONSTANT"
    scene.frame_start, scene.frame_end = 1, image - 1
    scene.frame_set(1)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)
    # Ce que les images ne disent pas : où sont les pieds.
    for k, nom in enumerate(noms, 1):
        scene.frame_set(k)
        p = atelier.poser(arm)
        print(f"{k:2d} {nom:28s} semelles {semelle('G'):+.3f} {semelle('D'):+.3f}  pied G {np.round(p['pied.G'].translation, 2)}  pied D {np.round(p['pied.D'].translation, 2)}  hanche {p['bassin'].translation.z:.2f}")


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:4]))
