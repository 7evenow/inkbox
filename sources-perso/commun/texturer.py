"""Met les habits à plat et peint leurs dessins dans une image, au lieu de les poser en petites plaques sur le tissu.

Chaque pièce est dépliée comme un patron (un devant, un dos, des bandes), toutes rangées sur une seule image. Il y en a deux : les couleurs au soleil, et les mêmes à l'ombre. Un trait peint dans le tissu ne peut ni s'y enfoncer, ni s'en décoller, ni scintiller dessus.
"""
from multiprocessing import Pool

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import distance_transform_edt

import coudre

# Le tissu, et les dessins qu'il porte.
PORTE = {
    "Veste2": ("Dessin2_veste", "Dessin2_bandes", "Dessin2_col"), "Col2": ("Dessin2_col",), "Embleme2": ("Dessin2_embleme",),
    "Brassards2": ("Dessin2_brassards",), "Manchettes2": ("Dessin2_manchettes",), "Ceinture2": ("Dessin2_ceinture",), "Short2": ("Dessin2_short",),
    "Pantalon2": ("Dessin2_pantalon",), "Pans2": ("Dessin2_pans",), "Semelles2": ("Dessin2_semelles",), "Chaussures2": ("Dessin2_chaussures",), "Tiges2": ("Dessin2_chaussures",),
}
DEVANT_ET_DOS = {"Veste2": -20, "Short2": -5, "Pantalon2": 0}                 # la couture des côtés : à quelle profondeur
DESSUS, DESSOUS = 7, 3                                                        # à combien de pixels au-dessus ou au-dessous du tissu on cherche son dessin
FIN = 2                                                                       # points calculés par point de l'image, dans chaque sens : des bords sans escalier


def triangles(f):
    """Les facettes en triangles, avec la place de chaque coin dans la liste de tous les coins."""
    t, k = [], 0
    for q in f:
        t += [(q[0], q[i], q[i + 1], k, k + i, k + i + 1) for i in range(1, len(q) - 1)]
        k += len(q)
    return np.array(t)


def deplier(pieces):
    """Où tombe chaque coin de chaque facette sur l'image, de 0 à 1."""
    v = np.concatenate([p["v"] for p in pieces])
    f, classe, k = [], [], 0
    for i, p in enumerate(pieces):
        y = DEVANT_ET_DOS.get(p["nom"])
        for q in p["f"]:
            f.append([int(a) + k for a in q])
            classe.append(-1 - i if y is None else i * 2 + (p["v"][list(q), 1].mean() > y))
        k += len(p["v"])
    me = bpy.data.meshes.new("patron")
    me.from_pydata((v * .01).tolist(), [], f)
    me.uv_layers.new(name="UV")
    classe = np.array(classe)
    cotes = {}
    for i, p in enumerate(me.polygons):
        for e in p.edge_keys:
            cotes.setdefault(e, []).append(classe[i])
    for e in me.edges:
        e.use_seam = len(set(cotes.get(tuple(sorted(e.vertices)), ()))) > 1
    ob = bpy.data.objects.new("patron", me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    for grand in (True, False):
        me.polygons.foreach_set("select", (classe >= 0) == grand)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.context.tool_settings.mesh_select_mode = (False, False, True)
        if grand:
            bpy.ops.uv.unwrap(method="MINIMUM_STRETCH", iterations=60, margin=.002)
        else:
            bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=.002)
        bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.zeros(len(me.loops) * 2)
    me.uv_layers[0].data.foreach_get("uv", uv)
    bpy.data.objects.remove(ob)
    uv = uv.reshape(-1, 2)
    fin = np.cumsum([sum(map(len, p["f"])) for p in pieces])
    return np.split(uv, fin[:-1])


def dans_le_triangle(uv, cote):
    """Les points de l'image que couvre ce triangle, et leur place dedans."""
    a, b, c = uv * cote
    bas, haut = np.floor(np.min([a, b, c], 0) - .5).astype(int), np.ceil(np.max([a, b, c], 0) + .5).astype(int)
    x, y = np.meshgrid(np.arange(max(bas[0], 0), min(haut[0], cote)), np.arange(max(bas[1], 0), min(haut[1], cote)))
    p = np.stack([x.ravel() + .5, y.ravel() + .5], 1)
    m = np.stack([b - a, c - a], 1)
    d = np.linalg.det(m)
    if abs(d) < 1e-9 or not len(p):
        return np.zeros((0, 2), int), np.zeros((0, 3))
    s = (p - a) @ np.linalg.inv(m).T
    w = np.stack([1 - s.sum(1), s[:, 0], s[:, 1]], 1)
    ici = (w > -.02).all(1)
    return np.stack([x.ravel(), y.ravel()], 1)[ici], w[ici]


def peindre_une(args):
    """La pièce, point par point : le dessin le plus haut qui passe juste au-dessus, sinon le tissu."""
    v, f, uv, fond, dessins, cote = args
    n = -coudre.normales(v, f)                                                # ce repère est un miroir : l'endroit est de l'autre côté
    arbres = [(couleur, BVHTree.FromPolygons([Vector(p) for p in dv], [tuple(map(int, t)) for t in df])) for couleur, dv, df in dessins]
    ou, quoi = [], []
    for t in triangles(f):
        q, m = v[t[:3]], n[t[:3]]
        px, w = dans_le_triangle(uv[t[3:]], cote)
        if not len(px):
            continue
        c = np.full(len(px), fond)
        centre = q.mean(0)
        rayon = np.linalg.norm(q - centre, axis=1).max() + DESSUS + 1
        pres = [(couleur, a) for couleur, a in arbres if a.find_nearest(Vector(centre), rayon)[0] is not None]
        if pres:
            p, d = w @ q, w @ m
            d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
            haut = p + d * DESSUS
            for i in range(len(p)):
                o, vers = Vector(haut[i]), Vector(-d[i])
                for couleur, a in pres:                                       # du plus haut au plus bas
                    if a.ray_cast(o, vers, DESSUS + DESSOUS)[0] is not None:
                        c[i] = couleur
                        break
        ou.append(px)
        quoi.append(c)
    return np.concatenate(ou), np.concatenate(quoi)


def texturer(pieces, teintes, taille=2048):
    """Donne `uv` à chaque tissu, rend les deux images, les pièces sans leurs dessins, et la matière peinte en chaque point (la première ligne en bas)."""
    tissus = [p for p in pieces if p["nom"] in PORTE]
    noms = list(teintes)
    travaux, partis = [], set()
    cote = taille * FIN
    for p, uv in zip(tissus, deplier(tissus)):
        p["uv"] = uv
        siens = sorted((d for d in pieces if d["dessin"] and d["nom"].startswith(PORTE[p["nom"]])), key=lambda d: -d["couche"])
        partis |= {d["nom"] for d in siens}
        travaux.append((p["v"], p["f"], uv, noms.index(p["matiere"]), [(noms.index(d["matiere"]), d["v"], d["f"]) for d in siens], cote))
    image = np.full((cote, cote), -1, np.int16)
    ordre = sorted(range(len(travaux)), key=lambda i: -len(travaux[i][1]))
    with Pool(4) as bassin:
        for px, c in bassin.imap_unordered(peindre_une, [travaux[i] for i in ordre], chunksize=1):
            image[px[:, 1], px[:, 0]] = c
    vide = image < 0
    y, x = distance_transform_edt(vide, return_distances=False, return_indices=True)       # les couleurs débordent autour de chaque morceau : pas de liseré aux coutures
    image = image[y, x]
    sorties = []
    for ton in (0, 1):
        plan = np.array([teintes[n][ton] for n in noms], np.float32)[image]
        plan = plan.reshape(taille, FIN, taille, FIN, 3).mean((1, 3))
        sorties.append(Image.fromarray(np.round(plan[::-1]).astype(np.uint8)))
    return sorties, [p for p in pieces if p["nom"] not in partis], image
