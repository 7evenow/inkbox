"""Planche d'un geste, avec Blender sans écran : le perso vu de face, de profil et de dos, à plusieurs instants.

    python outils/blender/planche.py deuxieme "Crochet lourd"          (module bpy installé par pip)
    blender -b -P outils/blender/planche.py -- premier Coude           (Blender installé)

Voir LISEZMOI.md.
"""
import argparse
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

DEPOT = Path(__file__).resolve().parents[2]
PERSOS = DEPOT / 'src' / 'persos'
# Les pièces montrées quand un modèle a plusieurs tenues (voir src/persos/premier/affichage/corps.ts).
FORMES = {'premier': 'humain+sans_capuche+ailleurs'}
# D'où regarde la caméra. Le perso est tourné vers -Y.
VUES = {'face': (0, -1), 'profil': (-1, 0), 'dos': (0, 1), 'troisquarts': (-1, -1)}
IMAGES_PAR_SECONDE = 60


def lire_les_options():
    brut = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(description="Planche d'un geste.")
    p.add_argument('perso', choices=['premier', 'deuxieme'])
    p.add_argument('geste', nargs='?', help='son nom exact ; sans lui, la liste des gestes')
    p.add_argument('--instants', type=int, default=6, help='colonnes, réparties sur le geste')
    p.add_argument('--vues', default='face,profil,dos', help=','.join(VUES))
    p.add_argument('--formes', help='pour le premier : par exemple territoire+sans_capuche')
    p.add_argument('--hauteur', type=int, default=640, help="hauteur d'une case, en pixels")
    p.add_argument('--sortie', default='planche.png')
    return p.parse_args(brut)


def importer(source, dossier):
    """Décompresse puis importe un .glb du jeu ; rend les objets et les gestes arrivés."""
    clair = dossier / f'{source.parent.name}-{source.stem}.glb'
    subprocess.run(['node', str(DEPOT / 'outils' / 'blender' / 'preparer.mjs'), str(source), str(clair)], check=True, cwd=DEPOT)
    avant, deja = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=str(clair))
    return set(bpy.data.objects) - avant, set(bpy.data.actions) - deja


def charger(perso, dossier):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = IMAGES_PAR_SECONDE  # avant d'importer : les instants des gestes en dépendent
    objets, actions = importer(PERSOS / perso / f'{perso}.glb', dossier)
    armature = next(o for o in objets if o.type == 'ARMATURE')
    gestes = {a.name: a for a in actions}
    # Les gestes rangés à part : ceux que tous partagent, puis les siens.
    a_part = [DEPOT / 'src' / 'affichage' / 'mouvements.glb', *sorted((PERSOS / perso).glob('*.glb'))]
    for fichier in a_part:
        if fichier.name == f'{perso}.glb':
            continue
        en_trop, nouvelles = importer(fichier, dossier)
        for action in nouvelles:
            gestes[action.name.rsplit('.', 1)[0] if action.name[-4:-3] == '.' else action.name] = action
        for objet in en_trop:
            bpy.data.objects.remove(objet)
    return armature, [o for o in objets if o.type == 'MESH'], gestes


def aplat(nom, couleur, contour=False):
    """Une couleur unie, sans lumière, comme dans le jeu. Le contour ne montre que l'envers de la coque."""
    matiere = bpy.data.materials.new(nom)
    matiere.use_nodes = True
    arbre = matiere.node_tree
    arbre.nodes.clear()
    sortie = arbre.nodes.new('ShaderNodeOutputMaterial')
    teinte = arbre.nodes.new('ShaderNodeEmission')
    teinte.inputs['Color'].default_value = couleur
    if not contour:
        arbre.links.new(teinte.outputs[0], sortie.inputs['Surface'])
        return matiere
    face = arbre.nodes.new('ShaderNodeNewGeometry')
    vide = arbre.nodes.new('ShaderNodeBsdfTransparent')
    choix = arbre.nodes.new('ShaderNodeMixShader')
    arbre.links.new(face.outputs['Backfacing'], choix.inputs['Fac'])
    arbre.links.new(teinte.outputs[0], choix.inputs[1])
    arbre.links.new(vide.outputs[0], choix.inputs[2])
    arbre.links.new(choix.outputs[0], sortie.inputs['Surface'])
    return matiere


def habiller(pieces, formes):
    """Cache les pièces des autres tenues, peint les autres en aplat, et cerne celles qui ne sont pas des dessins."""
    trait = aplat('Contour', (0, 0, 0, 1), contour=True)
    peintes = {}
    visibles = []
    for piece in pieces:
        voulu = set(filter(None, str(piece.get('formes', '')).split('+')))
        if not piece.data.materials or not voulu <= formes:  # sans matière : la boule qui figure les os
            piece.hide_render = True
            continue
        for i, matiere in enumerate(piece.data.materials):
            if matiere.name not in peintes:
                peintes[matiere.name] = aplat(f'aplat {matiere.name}', tuple(matiere.diffuse_color))
            piece.data.materials[i] = peintes[matiere.name]
        if str(piece.get('dessin', '0')) != '1':
            piece.data.materials.append(trait)
            coque = piece.modifiers.new('contour', 'SOLIDIFY')
            coque.thickness = 0.006
            coque.offset = 1
            coque.use_flip_normals = True
            coque.use_rim = False
            coque.material_offset = len(piece.data.materials) - 1
        visibles.append(piece)
    return visibles


def poser(armature, action, t):
    for os_ in armature.pose.bones:
        os_.matrix_basis.identity()
    anime = armature.animation_data or armature.animation_data_create()
    for piste in anime.nla_tracks:
        piste.mute = True
    anime.action = action
    if getattr(action, 'slots', None):
        anime.action_slot = action.slots[0]
    image = action.frame_range[0] + t * IMAGES_PAR_SECONDE
    bpy.context.scene.frame_set(int(image), subframe=image - int(image))


def bornes(pieces):
    """La boîte qui tient le perso tel qu'il est posé."""
    graphe = bpy.context.evaluated_depsgraph_get()
    points = []
    for piece in pieces:
        posee = piece.evaluated_get(graphe)
        points += [posee.matrix_world @ Vector(coin) for coin in posee.bound_box]
    return Vector(map(min, zip(*points))), Vector(map(max, zip(*points)))


def regler_le_rendu(largeur, hauteur):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12  # des aplats : il ne s'agit que d'adoucir les bords
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 1
    scene.cycles.transparent_max_bounces = 32
    scene.render.resolution_x, scene.render.resolution_y = largeur, hauteur
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('fond')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.35, 0.33, 0.30, 1)
    reglages = bpy.context.preferences.addons['cycles'].preferences
    for genre in ('HIP', 'OPTIX', 'CUDA', 'METAL', 'ONEAPI'):
        try:
            reglages.compute_device_type = genre
        except TypeError:
            continue
        reglages.get_devices()
        cartes = [c for c in reglages.devices if c.type == genre]
        if cartes:
            for c in reglages.devices:
                c.use = c.type == genre
            scene.cycles.device = 'GPU'
            print('Rendu sur la carte graphique :', ', '.join(c.name for c in cartes))
            return
    print('Pas de carte graphique trouvée : rendu au processeur.')


def poser_le_sol():
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.006))
    sol = bpy.context.object
    sol.scale = (40, 40, 0.012)
    sol.data.materials.append(aplat('sol', (0.08, 0.07, 0.06, 1)))


def main():
    options = lire_les_options()
    with tempfile.TemporaryDirectory() as temporaire:
        dossier = Path(temporaire)
        armature, pieces, gestes = charger(options.perso, dossier)
        if options.geste not in gestes:
            if options.geste:
                print(f'Geste inconnu : {options.geste}')
            print('\n'.join(sorted(gestes)))
            sys.exit(1 if options.geste else 0)
        formes = set(filter(None, (options.formes or FORMES.get(options.perso, '')).split('+')))
        visibles = habiller(pieces, formes)
        action = gestes[options.geste]
        duree = (action.frame_range[1] - action.frame_range[0]) / IMAGES_PAR_SECONDE
        n = max(1, options.instants)
        instants = [duree * i / max(1, n - 1) for i in range(n)]

        boites = []
        for t in instants:
            poser(armature, action, t)
            boites.append(bornes(visibles))
        bas = min(0, min(b[0].z for b in boites)) - 0.08
        haut = max(b[1].z for b in boites) + 0.08
        large = max(max(b[1].x - b[0].x, b[1].y - b[0].y) for b in boites) + 0.16
        hauteur = options.hauteur
        largeur = max(int(hauteur * 0.55), min(hauteur, int(hauteur * large / (haut - bas))))
        cadre = max(haut - bas, large * hauteur / largeur)  # côté vertical de l'image, en mètres

        regler_le_rendu(largeur, hauteur)
        poser_le_sol()
        camera = bpy.data.cameras.new('camera')
        camera.type = 'ORTHO'
        camera.sensor_fit = 'VERTICAL'
        camera.ortho_scale = cadre
        oeil = bpy.data.objects.new('camera', camera)
        bpy.context.scene.collection.objects.link(oeil)
        bpy.context.scene.camera = oeil

        vues = options.vues.split(',')
        planche = np.ones((hauteur * len(vues), largeur * n, 4), dtype=np.float32)
        for colonne, t in enumerate(instants):
            poser(armature, action, t)
            mini, maxi = bornes(visibles)
            centre = Vector(((mini.x + maxi.x) / 2, (mini.y + maxi.y) / 2, (bas + haut) / 2))
            for rang, vue in enumerate(vues):
                vers = Vector((*VUES[vue], 0)).normalized()
                oeil.location = centre + vers * 10
                oeil.rotation_euler = (math.pi / 2, 0, math.atan2(vers.x, -vers.y))
                bpy.context.scene.render.filepath = str(dossier / f'{colonne}-{vue}.png')
                bpy.ops.render.render(write_still=True)
                case = bpy.data.images.load(bpy.context.scene.render.filepath)
                pixels = np.empty(largeur * hauteur * 4, dtype=np.float32)
                case.pixels.foreach_get(pixels)
                bpy.data.images.remove(case)
                y = hauteur * (len(vues) - 1 - rang)  # l'image se remplit de bas en haut
                planche[y:y + hauteur, largeur * colonne:largeur * (colonne + 1)] = pixels.reshape(hauteur, largeur, 4)
                planche[y:y + hauteur, largeur * colonne, :3] = 0

        image = bpy.data.images.new('planche', largeur * n, hauteur * len(vues), alpha=True)
        image.pixels.foreach_set(planche.ravel())
        image.filepath_raw = str(Path(options.sortie).resolve())
        image.file_format = 'PNG'
        image.save()
        print(f'{options.sortie} : {options.geste}, {duree:.2f} s, instants {", ".join(f"{t:.2f}" for t in instants)} ; lignes {", ".join(vues)}')


main()
