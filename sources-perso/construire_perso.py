"""Construit le perso complet : pièces, squelette, poids, animations d'essai, puis exporte .glb et .blend.

Usage : python construire_perso.py DOSSIER_DE_SORTIE     (modules : bpy, numpy, scipy, scikit-image, shapely)
"""
import json
import math
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from construire_corps import CD, CX, ECH, SOL, lineaire, monde  # noqa: E402
from outils import degre  # noqa: E402
import animations  # noqa: E402
import pieces  # noqa: E402

COULEURS = {
    "Hoodie": (150, 105, 210), "HoodieOmbre": (88, 52, 137), "Pantalon": (52, 49, 54), "PantalonOmbre": (20, 18, 23), "Ceinture": (34, 32, 36),
    "Metal": (224, 224, 228), "Os": (250, 243, 232), "Basket": (252, 247, 240), "Semelle": (240, 232, 222), "Peau": (253, 226, 209),
    "PeauOmbre": (232, 170, 150), "Cheveux": (249, 246, 241), "TraitCheveux": (74, 60, 54), "Trait": (8, 7, 11), "Noir": (6, 5, 9), "Blanc": (255, 255, 255),
    "Criniere": (250, 247, 242), "Iris": (170, 140, 214), "IrisFonce": (118, 86, 176),
}

# nom : (parent, tête, queue), en pixels du dessin
OS = {"racine": (None, (310, 768, 1003), (310, 768, 940)), "bassin": ("racine", (310, 768, 580), (310, 766, 515)), "dos": ("bassin", (310, 766, 515), (310, 764, 430)),
      "torse": ("dos", (310, 764, 430), (310, 762, 285)), "cou": ("torse", (310, 760, 290), (310, 762, 248)), "tete": ("cou", (310, 762, 248), (310, 768, 80))}
for cote, s in (("G", 1), ("D", -1)):
    X = lambda x, s=s: CX + s * (x - CX)
    OS |= {f"epaule.{cote}": ("torse", (X(334), 752, 292), (X(388), 742, 305)), f"bras.{cote}": (f"epaule.{cote}", (X(388), 742, 305), (X(455), 712, 412)), f"deltoide.{cote}": (f"bras.{cote}", (X(388), 742, 305), (X(421), 727, 358)), f"avantbras.{cote}": (f"bras.{cote}", (X(455), 712, 412), (X(505), 710, 520)),
           f"main.{cote}": (f"avantbras.{cote}", (X(505), 710, 520), (X(545), 703, 590)), f"cuisse.{cote}": ("bassin", (X(368), 768, 585), (X(398), 757, 765)),
           f"mollet.{cote}": (f"cuisse.{cote}", (X(398), 757, 765), (X(402), 742, 935)), f"pied.{cote}": (f"mollet.{cote}", (X(402), 742, 935), (X(402), 837, 985)),
           f"pointe.{cote}": (f"pied.{cote}", (X(402), 837, 985), (X(402), 882, 985)), f"bas.{cote}": (f"mollet.{cote}", (X(402), 745, 852), (X(402), 742, 942)),
           f"toile1.{cote}": (f"cuisse.{cote}", (X(376), 762, 585), (X(398), 757, 765)), f"toile2.{cote}": (f"mollet.{cote}", (X(398), 750, 765), (X(402), 742, 935)),
           f"manche.{cote}": (f"avantbras.{cote}", (X(455), 712, 412), (X(505), 710, 520)),
           f"doigts.{cote}": (f"main.{cote}", (X(534), 706, 553), (X(541), 704, 573)), f"bouts.{cote}": (f"doigts.{cote}", (X(541), 704, 573), (X(549), 702, 596)),
           f"pouce.{cote}": (f"main.{cote}", (X(504), 719, 534), (X(508), 726, 569)), f"cote.{cote}": ("tete", (X(402), 768, 120), (X(414), 772, 215)),
           f"cordon.{cote}": ("torse", (X(337), 838, 338), (X(336), 840, 389)),
           f"aile1.{cote}": ("torse", (X(340), 692, 335), (X(425), 654, 240)), f"aile2.{cote}": (f"aile1.{cote}", (X(425), 654, 240), (X(560), 592, 30))}
CH = [(311, 690, 175), (317, 614, 160), (340, 632, 44), (338, 508, 18), (314, 420, 112)]
OS |= {"arriere": ("tete", (310, 712, 140), (310, 660, 246)), "frange": ("tete", (310, 836, 96), (310, 862, 176)), "epi": ("tete", (304, 762, 62), (364, 822, 8)),
       "sac": ("torse", (310, 706, 292), (310, 640, 350)), "capuchon": ("tete", (310, 690, 150), (310, 598, 232)), "pan": ("bassin", (340, 848, 538), (416, 840, 590))}
# Sa crinière, dans son territoire. Aucune animation ne la tient : le jeu la fait vivre (src/affichage/criniere.ts).
CRINS = {"crin_milieu": [(310, 650, 150), (311, 596, 260), (312, 590, 370), (316, 568, 500)], "crin_crete": [(309, 716, 10), (316, 656, 16), (321, 602, 24), (314, 530, -2)]}
for cote, s in (("G", 1), ("D", -1)):
    for nom, pts in (("crin_dos", [(366, 655, 160), (375, 604, 262), (380, 600, 360), (396, 576, 462)]), ("crin_cote", [(400, 684, 170), (424, 646, 260), (440, 640, 330), (486, 616, 400)]),
                     ("crin_haut", [(384, 692, 44), (418, 644, 92), (442, 604, 142), (480, 556, 172)])):
        CRINS[nom + cote] = [(CX + s * (x - CX), d, y) for x, d, y in pts]
for nom, pts in CRINS.items():
    for i in range(3):
        OS[f"{nom}{i + 1}"] = (f"{nom}{i}" if i else "tete", pts[i], pts[i + 1])
for i in range(4):
    OS[f"meche{i + 1}"] = ("tete" if i == 0 else f"meche{i}", CH[i], CH[i + 1])


# ------------------------------------------------------------------ poids
def chaine(p, os_, rayons):
    """Répartit les points le long d'une suite d'os, avec un fondu autour de chaque articulation."""
    w, reste = {}, np.ones(len(p))
    for nom, suivant, r in zip(os_, os_[1:], rayons):
        j = np.array(OS[suivant][1], float)
        d1, d2 = (np.subtract(OS[n][2], OS[n][1]).astype(float) for n in (nom, suivant))
        n = d2 / np.linalg.norm(d2)
        if OS[suivant][0] == nom and np.allclose(OS[nom][2], j):   # os bout à bout : plan bissecteur ; sinon (hanche, épaule) plan de l'os qui part
            n = n + d1 / np.linalg.norm(d1)
        n /= np.linalg.norm(n)
        s = degre((p - j) @ n, -r, r)
        w[nom] = reste * (1 - s)
        reste = reste * s
    w[os_[-1]] = reste
    return w


def deux_cotes(p, fn, flou):
    """Applique fn(côté) à gauche et à droite, avec un fondu de largeur `flou` au milieu."""
    g = np.where(flou > .5, degre(p[:, 0], CX - np.maximum(flou, .5), CX + np.maximum(flou, .5)), (p[:, 0] >= CX).astype(float))
    w = {}
    for c, part in (("G", g), ("D", 1 - g)):
        for k, v in fn(c).items():
            w[k] = w.get(k, 0) + v * part
    return w


def poids(groupe, p):
    un = np.ones(len(p))
    zero = np.zeros(len(p))
    tronc = lambda: chaine(p, ["bassin", "dos", "torse"], [38, 45])
    x, d, y = p.T
    ecart = np.abs(x - CX)

    def bras(c):
        w = chaine(p, [f"epaule.{c}", f"bras.{c}", f"avantbras.{c}", f"main.{c}"], [30, 32, 12])
        t = degre(ecart, 78, 54)                        # la racine de la manche tient au buste
        w = {k: v * (1 - t) for k, v in w.items()} | {"torse": t}
        a, z = np.array(OS[f"avantbras.{c}"][1], float), np.array(OS[f"avantbras.{c}"][2], float)
        k = (p - a) @ (z - a) / ((z - a) @ (z - a))       # le gras de la manche ballotte entre le coude et le poignet
        q = w[f"avantbras.{c}"] * degre(k, .02, .4) * degre(k, .92, .66) * .9
        return w | {f"avantbras.{c}": w[f"avantbras.{c}"] - q, f"manche.{c}": q}

    def part(w, nom, q):                                # donne la fraction q du poids à un os souple
        return {k: v * (1 - q) for k, v in w.items()} | {nom: q}
    if groupe == "bras":
        return deux_cotes(p, bras, zero)
    if groupe == "torse":
        w = tronc()
        q = lambda c: degre(ecart, 42, 74) * degre(y, 356, 305) * ((x > CX) == (c == "G")) * .85 * w["torse"]
        g, r = q("G"), q("D")
        return w | {"torse": w["torse"] - g - r, "epaule.G": g, "epaule.D": r}
    if groupe == "mains":
        def main(c):
            w = chaine(p, [f"avantbras.{c}", f"main.{c}"], [12])
            doigt = degre((ecart - 224) * .25 + (y - 553) * .97, -6, 6) * degre((ecart - 199) * .95 - (y - 540) * .22, 2, 14)
            bout = degre((ecart - 231) * .25 + (y - 574) * .97, -5, 5)
            pouce = degre(y, 530, 542) * degre((ecart - 199) * .95 - (y - 540) * .22, 13, 3)
            m = w[f"main.{c}"]
            return {f"avantbras.{c}": w[f"avantbras.{c}"], f"doigts.{c}": m * doigt * (1 - bout), f"bouts.{c}": m * doigt * bout,
                    f"pouce.{c}": m * pouce * (1 - doigt), f"main.{c}": m * (1 - doigt) * (1 - pouce)}
        return deux_cotes(p, main, zero)
    if groupe == "cheveux":                             # les pointes traînent, les racines tiennent au crâne
        az = np.abs(np.degrees(np.arctan2(x - CX, d - 757)))
        n = degre(y, 85, 215)
        ar = n * degre(az, 105, 145) * .95
        co = n * degre(az, 35, 70) * degre(az, 145, 105) * .8
        return {"tete": 1 - ar - co, "arriere": ar, "cote.G": co * (x > CX), "cote.D": co * (x <= CX)}
    if groupe == "epi":
        return part({"tete": un}, "epi", degre(y, 66, 34))
    if groupe == "frange":
        return part({"tete": un}, "frange", degre(y, 104, 190) * .85)
    if groupe == "cordons":
        return deux_cotes(p, lambda c: part({"torse": un}, f"cordon.{c}", degre(y, 334, 350)), zero)
    if groupe == "pan":
        return part({"bassin": un}, "pan", degre(x, 336, 392))
    if groupe == "bassin":
        return {"bassin": un}
    if groupe == "tete":
        return {"tete": un}
    if groupe == "cou":
        s = degre(p[:, 2], 285, 245)
        return {"tete": s, "torse": 1 - s}
    if groupe == "col":
        return part({"torse": un}, "sac", degre(d, 712, 655) * .95)
    if groupe == "capuche":
        s = degre(p[:, 2], 262, 236)
        return part({"tete": s, "torse": 1 - s}, "capuchon", degre(d, 700, 600) * .95)
    if groupe == "ourlet":                              # le haut tient au sweat, le reste suit la hanche
        t = degre(y, 492, 560)
        w = tronc()
        cuisse = t * .55 * degre(ecart, 8, 40)
        return {k: v * (1 - t) for k, v in w.items()} | {"bassin": w["bassin"] * (1 - t) + t - cuisse, "cuisse.G": cuisse * (x > CX), "cuisse.D": cuisse * (x <= CX)}
    if groupe == "crin":                                # par endroits, pas par mèches : les voisines bougent ensemble et ne se traversent pas
        w, total = {}, 1e-9
        for nom, pts in CRINS.items():
            pts = np.array(pts, float)
            loin, ou = np.full(len(p), 1e9), np.zeros(len(p))
            for i in range(3):
                e = pts[i + 1] - pts[i]
                t = np.clip((p - pts[i]) @ e / (e @ e), 0, 1)
                ici = np.linalg.norm(p - pts[i] - t[:, None] * e, axis=1)
                ou, loin = np.where(ici < loin, i + t, ou), np.minimum(loin, ici)
            force = np.exp(-(loin / 62) ** 2) + 1e-6
            total = total + force
            libre, a, b = degre(ou, 0, .7), degre(ou, .6, 1.4), degre(ou, 1.6, 2.4)          # avant le premier os, elle tient à la tête
            for i, part_ in enumerate((libre * (1 - a), a * (1 - b), a * b)):
                w[f"{nom}{i + 1}"] = force * part_
        w = {k: v / total for k, v in w.items()}
        return w | {"tete": 1 - sum(w.values())}
    if groupe == "crin_devant":
        cote_ = degre(ecart, 80, 96) * degre(y, 180, 300) * .6                   # seules les pointes bougent, le reste tient au crâne
        front = degre(ecart, 90, 70) * degre(y, 125, 170) * degre(d, 800, 850) * .25
        return {"tete": 1 - cote_ - front, "frange": front, "cote.G": cote_ * (x > CX), "cote.D": cote_ * (x <= CX)}
    if groupe == "meche":
        return chaine(p, ["tete", "meche1", "meche2", "meche3", "meche4"], [16, 22, 14, 16])
    if groupe == "ailes":
        return deux_cotes(p, lambda c: chaine(p, ["torse", f"aile1.{c}", f"aile2.{c}"], [22, 45]), zero)
    if groupe == "pieds":
        return deux_cotes(p, lambda c: part({f"pied.{c}": un}, f"pointe.{c}", degre(d, 816, 858)), zero)
    if groupe == "jambes":
        flou = 26 * degre(y, 684, 655)
        fourche = .75 * degre(ecart, 62, 8) * degre(y, 705, 650)   # l'entrejambe suit le bassin, pas une des deux jambes

        def jambe(c):
            w = chaine(p, ["bassin", f"cuisse.{c}", f"mollet.{c}"], [40, 44])
            q = w[f"mollet.{c}"] * degre(y, 852, 925) * .9
            w = w | {f"mollet.{c}": w[f"mollet.{c}"] - q, f"bas.{c}": q}
            w = {k: v * (1 - fourche) for k, v in w.items()}
            # la toile a ses propres os, au bout de la chaîne : on peut l'amincir sans toucher au pied
            return {"bassin": w["bassin"] + fourche, f"toile1.{c}": w[f"cuisse.{c}"], f"toile2.{c}": w[f"mollet.{c}"], f"bas.{c}": w[f"bas.{c}"]}
        return deux_cotes(p, jambe, flou)
    raise ValueError(groupe)


def arrondir(w, p):
    """Le cou et les deltoïdes prennent leur part : une nuque qui tourne en deux fois, et un bras qui vrille sans que l'épaule se pince."""
    w = dict(w)
    if "cou" not in w and "tete" in w and "torse" in w:                       # entre le buste et le crâne, c'est le cou qui porte
        tete, torse = (np.broadcast_to(w[k], len(p)).astype(float) for k in ("tete", "torse"))
        tout = np.maximum(tete + torse, 1e-9)
        t = tete / tout
        cou = 1 - np.abs(2 * t - 1)
        w |= {"tete": np.maximum(0, 2 * t - 1) * tout, "torse": np.maximum(0, 1 - 2 * t) * tout, "cou": cou * tout}
    for c in "GD":
        if f"bras.{c}" in w and f"deltoide.{c}" not in w:
            a, z = np.array(OS[f"bras.{c}"][1], float), np.array(OS[f"bras.{c}"][2], float)
            q = (1 - degre((p - a) @ (z - a) / ((z - a) @ (z - a)), .2, .75)) * w[f"bras.{c}"]
            w |= {f"bras.{c}": w[f"bras.{c}"] - q, f"deltoide.{c}": q}
    return w


# Un dessin reprend les poids du triangle sur lequel il est posé : il ne s'enfonce pas quand la pièce se plie.
SUPPORTS = {"jambes": ["Pantalon"], "tronc_bras": ["Torse", "Bord_cote", "Manches"], "bras": ["Poignets"], "torse": ["Noeud"], "capuche": ["Capuche"], "col": ["Capuche_baissee"], "cheveux": ["Cheveux"]}
FAITS = {}


def poids_du_support(noms, p):
    from mathutils.bvhtree import BVHTree
    v, tri, w, n = [], [], {}, 0
    total = sum(len(FAITS[k][0]) for k in noms)
    for k in noms:
        px, t, poids_ = FAITS[k]
        v.append(px)
        tri += [tuple(i + n for i in q) for q in t]
        for os_, x in poids_.items():
            w.setdefault(os_, np.zeros(total))[n:n + len(px)] = x
        n += len(px)
    v, tri = np.concatenate(v), np.array(tri)
    arbre = BVHTree.FromPolygons([Vector(q) for q in v], tri.tolist())
    proche = [arbre.find_nearest(Vector(q)) for q in p]
    t = tri[[q[2] for q in proche]]
    lieu = np.array([tuple(q[0]) for q in proche])
    a, b, c = (v[t[:, i]] for i in range(3))
    nn = np.cross(b - a, c - a)
    d = np.maximum((nn * nn).sum(1), 1e-9)
    bary = np.stack([(np.cross(c - b, lieu - b) * nn).sum(1) / d, (np.cross(a - c, lieu - c) * nn).sum(1) / d,
                     (np.cross(b - a, lieu - a) * nn).sum(1) / d], 1).clip(0, 1)
    return {k: (x[t] * bary).sum(1) for k, x in w.items()}


# ------------------------------------------------------------------ Blender
def ajouter(q):
    v, f = q["piece"]
    me = bpy.data.meshes.new(q["nom"])
    v, suivi = v[:, :3], v[:, 3:]                  # après la place de chaque sommet, ce que le jeu doit savoir de lui
    me.from_pydata(monde(v).tolist(), [], [tuple(map(int, t)) for t in f])
    if suivi.size:
        couche = me.uv_layers.new(name="suivi")
        for boucle in me.loops:
            couche.data[boucle.index].uv = suivi[boucle.vertex_index]
    ob = bpy.data.objects.new(q["nom"], me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    if q.get("alleger"):
        ob.modifiers.new("a", "DECIMATE").ratio = q["alleger"] / len(f)
    if q.get("miroir"):
        ob.modifiers.new("m", "MIRROR")
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    if q.get("souder"):
        bpy.ops.mesh.remove_doubles(threshold=.0004)
    if q["dessin"]:                               # feuilles ouvertes : déjà orientées, sauf le miroir du repère pixel
        pass
    else:
        bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.data.shade_smooth()
    if not q["dessin"]:
        ob.data.set_sharp_from_angle(angle=math.radians(q.get("angle", 32)))
    ob.data.materials.append(bpy.data.materials[q["matiere"]])
    ob["formes"], ob["dessin"], ob["couche"] = q["formes"], int(q["dessin"]), q["couche"]
    if q.get("meme"):                             # le jeu ne trace pas de trait entre elle et cette autre pièce
        ob["meme"] = q["meme"]
    ob.select_set(False)

    co = np.empty(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3) / ECH
    px = np.stack([co[:, 0] + CX, CD - co[:, 1], SOL - co[:, 2]], -1)
    w = poids_du_support(SUPPORTS[q["poids"]], px) if q["dessin"] and q["poids"] in SUPPORTS else arrondir(poids(q["poids"], px), px)
    noms = list(w)
    W = np.stack([np.broadcast_to(w[k], len(px)) for k in noms], 1).astype(float)
    ordre = np.argsort(-W, 1)
    W[np.arange(len(px))[:, None], ordre[:, 4:]] = 0
    W[W < .01] = 0
    W /= W.sum(1, keepdims=True)
    if not q["dessin"]:
        ob.data.calc_loop_triangles()
        FAITS[ob.name] = px, [tuple(t.vertices) for t in ob.data.loop_triangles], dict(zip(noms, W.T))
    for j, k in enumerate(noms):
        if W[:, j].any():
            g = ob.vertex_groups.new(name=k)
            for i in np.nonzero(W[:, j])[0]:
                g.add([int(i)], float(W[i, j]), "REPLACE")
    return ob


def squelette():
    arm = bpy.data.armatures.new("Squelette")
    ob = bpy.data.objects.new("Perso", arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (parent, a, b) in OS.items():
        e = arm.edit_bones.new(n)
        e.head, e.tail = monde(a).tolist(), monde(b).tolist()
        if parent:
            e.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def corps_anime(obs):
    """Squelette de calcul des animations, avec un échantillon de la surface pour trouver le point le plus bas."""
    v = lambda q: np.array([q[0] - CX, CD - q[1], SOL - q[2]], float)
    pts, poids_ = [], {k: [] for k in OS}
    for nom, pas in (("Semelles", 1), ("Pantalon", 7), ("Bord_cote", 6), ("Torse", 9), ("Manches", 9), ("Capuche_baissee", 11), ("Mains", 5)):
        px, _, w = FAITS[nom]
        pts.append(np.stack([px[:, 0] - CX, CD - px[:, 1], SOL - px[:, 2]], 1)[::pas])
        for k in OS:
            poids_[k].append(w[k][::pas] if k in w else np.zeros(len(pts[-1])))
    poids_ = {k: np.concatenate(x) for k, x in poids_.items()}
    return animations.Corps({k: (p, v(a), v(b)) for k, (p, a, b) in OS.items()}, np.concatenate(pts), {k: x for k, x in poids_.items() if x.any()})


def animer(ob, corps, clips=None, sans=("crin_",)):
    """`sans` : le début du nom des os que ces animations laissent tranquilles."""
    repos = {b.name: b.matrix_local.to_3x3() for b in ob.data.bones}
    ob.animation_data_create()
    infos = {}
    voulus = os.environ.get("CLIPS")                    # pour un essai rapide : CLIPS=Course,Saut
    for nom, clip in (clips or animations.clips()).items():
        if voulus and nom not in voulus.split(","):
            continue
        images = animations.calculer(corps, clip)
        n = len(images) - 1
        pas = 2 if clip[1] > 1.2 else 1
        act = bpy.data.actions.new(nom)
        ob.animation_data.action = act
        for b in ob.pose.bones:
            if b.name.startswith(sans):
                continue
            b.rotation_mode = "QUATERNION"
            r, avant = repos[b.name], None
            for k in [*range(0, n, pas), n]:
                tourne = np.eye(3) if b.name.startswith("toile") else images[k][0].get(b.name, np.eye(3))
                q = (r.transposed() @ Matrix(np.asarray(tourne).tolist()) @ r).to_quaternion()
                if avant and avant.dot(q) < 0:
                    q.negate()
                avant = q.copy()
                b.rotation_quaternion = q
                b.keyframe_insert("rotation_quaternion", frame=k)
                if b.name.startswith(("toile", "bas.")):
                    e = images[k][0]["ampleur"][b.name]
                    b.scale = e, 1, e
                    b.keyframe_insert("scale", frame=k)
                if b.name == "racine":
                    b.location = repos["racine"].transposed() @ Vector((images[k][1] * ECH).tolist())
                    b.keyframe_insert("location", frame=k)
        ob.animation_data.action = None
        piste = ob.animation_data.nla_tracks.new()
        piste.name = nom
        piste.strips.new(nom, 0, act)
        piste.mute = nom != "Repos"
        infos[nom] = {"duree": clip[1], "boucle": clip[2], "vitesse": round(clip[3], 2)}
    ob["animations"] = json.dumps(infos)
    for b in ob.pose.bones:
        b.matrix_basis = Matrix()


def matieres():
    for nom, rgb in COULEURS.items():
        m = bpy.data.materials.new(nom)
        m.use_nodes = True
        c = (*[lineaire(v) for v in rgb], 1)
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = c
        b.inputs["Roughness"].default_value = .9
        m.diffuse_color = c


def construire(sortie):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = animations.IPS
    matieres()
    obs = [ajouter(q | {"couche": i}) for i, q in enumerate(pieces.tout())]
    arm = squelette()
    formes = {"humain, capuche baissée": {"humain", "sans_capuche"}, "humain, capuche mise": {"humain", "capuche"},
              "noir, capuche baissée": {"ombre", "sans_capuche"}, "noir, capuche mise + ailes": {"ombre", "capuche", "ailes"}}
    total = {}
    for o in obs:
        o.parent = arm
        m = o.modifiers.new("Squelette", "ARMATURE")
        m.object = arm
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        print(f"{o.name:30s} {n:6d}")
        for k, actifs in formes.items():
            if set(filter(None, o["formes"].split("+"))) <= actifs:
                total[k] = total.get(k, 0) + n
        total["tout le fichier"] = total.get("tout le fichier", 0) + n
    animer(arm, corps_anime(obs))
    for k, n in total.items():
        print("TOTAL", k, n)
    print("OS", len(OS))
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / "perso.glb"), export_format="GLB", export_yup=True, export_texcoords=True, export_extras=True,
                              export_skins=True, export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie / "perso.blend"), compress=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
