"""Des images du corps, sans carte graphique : argile et trait d'encre, avec ou sans les boucles. Sert aux planches."""
import math

import bpy
import numpy as np
from mathutils import Vector


def scene(large, haut, essais=12, fils=4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.render.threads_mode, s.render.threads = "FIXED", fils
    s.cycles.samples, s.cycles.use_denoising = essais, False
    s.cycles.max_bounces = 2
    s.render.resolution_x, s.render.resolution_y = large, haut
    s.view_settings.view_transform = "Standard"
    s.world = bpy.data.worlds.new("Ciel")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (.93, .94, .97, 1)
    s.world.node_tree.nodes["Background"].inputs[1].default_value = .85
    for d, f, a in (((-.5, .75, -1), 2.6, .12), ((.9, -.5, -.3), .8, .6)):
        l = bpy.data.objects.new("Lampe", bpy.data.lights.new("Lampe", "SUN"))
        l.data.energy, l.data.angle = f, a
        l.rotation_euler = Vector(d).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(l)
    c = bpy.data.objects.new("Oeil", bpy.data.cameras.new("Oeil"))
    c.data.type = "ORTHO"
    s.collection.objects.link(c)
    s.camera = c
    return s


def matiere(nom, couleur, emission=False):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    n = m.node_tree.nodes
    if emission:
        n.clear()
        e, o, t, g, x = (n.new("ShaderNode" + k) for k in ("Emission", "OutputMaterial", "BsdfTransparent", "NewGeometry", "MixShader"))
        e.inputs[0].default_value = (*couleur, 1)
        l = m.node_tree.links                          # l'envers seul se voit : c'est le trait
        l.new(g.outputs["Backfacing"], x.inputs[0])
        l.new(t.outputs[0], x.inputs[1])
        l.new(e.outputs[0], x.inputs[2])
        l.new(x.outputs[0], o.inputs[0])
    else:
        n["Principled BSDF"].inputs["Base Color"].default_value = (*couleur, 1)
        n["Principled BSDF"].inputs["Roughness"].default_value = .8
        n["Principled BSDF"].inputs["Specular IOR Level"].default_value = .15
    return m


def maillage(nom, v, f, mat, ou=(0, 0, 0)):
    me = bpy.data.meshes.new(nom)
    me.from_pydata((np.asarray(v) + ou).tolist(), [], [tuple(map(int, q)) for q in f])
    me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def tourner(v, lacet, tangage=0):
    """Ce que voit l'œil : lacet 0 de face, 90 depuis sa gauche, 180 de dos."""
    a, b = math.radians(-lacet), math.radians(tangage)
    c, s = math.cos(a), math.sin(a)
    v = np.asarray(v) @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
    c, s = math.cos(b), math.sin(b)
    return v @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T


def planche(chemin, vues, colonnes, case=(360, 640), hauteur=1000, essais=12, trait=1.6, boucles=False, fils=4):
    """`vues` : (sommets en X, D, H, carreaux, lacet, tangage, (centre x, centre h)). Chacune a sa case, sans perspective."""
    lignes = -(-len(vues) // colonnes)
    W, H = case[0] * colonnes, case[1] * lignes
    s = scene(W, H, essais, fils)
    pas_h = hauteur
    pas_l = hauteur * case[0] / case[1]
    s.camera.data.ortho_scale = max(pas_l * colonnes, pas_h * lignes)
    s.camera.location = (pas_l * (colonnes - 1) / 2, -3000, -pas_h * (lignes - 1) / 2)
    s.camera.rotation_euler = (math.pi / 2, 0, 0)
    s.camera.data.clip_end = 9000
    peau, encre, fil = matiere("Argile", (.55, .63, .74)), matiere("Encre", (.012, .01, .016), True), matiere("Fil", (.05, .12, .3))
    for i, (v, f, lacet, tangage, centre) in enumerate(vues):
        v = np.asarray(v, float) * (1, -1, 1)          # D devant : -Y
        p = tourner(v, lacet, tangage)
        ou = np.array([pas_l * (i % colonnes) - centre[0], 0, -pas_h * (i // colonnes) - centre[1]])
        ob = maillage(f"Corps{i}", p, f, peau, ou)
        n = np.empty(len(p) * 3)
        ob.data.vertices.foreach_get("normal", n)
        n = n.reshape(-1, 3)
        if trait:
            maillage(f"Trait{i}", p + n * trait, f, encre, ou).visible_shadow = False
        if boucles:
            w = maillage(f"Fil{i}", p + n * .25, f, fil, ou)
            m = w.modifiers.new("w", "WIREFRAME")
            m.thickness = .9
            w.visible_shadow = False
    s.render.filepath = str(chemin)
    bpy.ops.render.render(write_still=True)


def _case(a):
    chemin, vue, case, hauteur, reste = a
    planche(chemin, [vue], 1, case, hauteur, **reste)


def cases(chemin, vues, colonnes, case=(480, 480), hauteur=300, coeurs=4, **reste):
    """Comme `planche`, mais chaque case est une image à part : rien ne déborde sur la voisine. `hauteur` : une seule, ou une par case."""
    import tempfile
    from multiprocessing import get_context
    from PIL import Image
    d = tempfile.mkdtemp()
    h = hauteur if isinstance(hauteur, (list, tuple)) else [hauteur] * len(vues)
    with get_context("fork").Pool(coeurs) as p:
        p.map(_case, [(f"{d}/{i:03}.png", v, case, h[i], reste) for i, v in enumerate(vues)], 1)
    im = Image.new("RGB", (case[0] * colonnes, case[1] * -(-len(vues) // colonnes)))
    for i in range(len(vues)):
        im.paste(Image.open(f"{d}/{i:03}.png"), (case[0] * (i % colonnes), case[1] * (i // colonnes)))
    im.save(chemin)
