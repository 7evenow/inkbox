"""Essai : des articulations qui ne déforment plus le membre d'au-dessus, et des coudes de pull qui ne s'écrasent plus, sur une copie, avec l'ancien pli à côté pour comparer.

Le pli mêlait le haut du bras et l'avant-bras sur une bande étroite, et le ballant du bord (« cloche ») retenait le bas de la manche avec le haut du bras.
Ici la manche passe de l'un à l'autre en douceur, par l'os d'aide du coude. Sur le corps, dessous (`Peau`), coudes, poignets, genoux et chevilles passent d'un os à l'autre sur quelques centimètres seulement (`PLIS`). Seuls les poids de `Veste2` et de `Peau` changent : ni le modèle, ni les os, ni les gestes.

Usage : blender FICHIER.blend --background --python coudes.py -- COPIE.blend [IMAGES]
Le fichier d'origine n'est jamais enregistré. Avec IMAGES : des vues de près des deux coudes pliés (avant, après), de face, de dos et de profil.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

ECART = .95      # où se tient la copie d'avant, à côté d'elle, en mètres


def degre(x,a,b):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)

def corriger(arm, o, demi=.5, bout=.12, haut="manche", bas="manchebout"):
    """La pièce passe du haut du bras (`haut`) à l'avant-bras (`bas`) en douceur, par l'os d'aide du coude. La manche : ses os à elle ; la peau : `bras` et `avantbras`."""
    d=arm.data.bones
    noms=[g.name for g in o.vertex_groups]
    for c in "GD":
        for n in (f"{haut}.{c}",f"coude.{c}",f"{bas}.{c}",*([f"cloche.{c}"] if bout else [])):
            if n not in noms: o.vertex_groups.new(name=n); noms.append(n)
    W=np.zeros((len(o.data.vertices),len(noms)))
    for v in o.data.vertices:
        for g in v.groups: W[v.index,g.group]=g.weight
    V=np.array([v.co for v in o.data.vertices]); i={n:k for k,n in enumerate(noms)}
    W/=np.maximum(W.sum(1,keepdims=True),1e-9); neuf=W.copy()
    for c in "GD":
        E=np.array(d[f"avantbras.{c}"].head_local); S=np.array(d[f"bras.{c}"].head_local); Wr=np.array(d[f"avantbras.{c}"].tail_local)
        u=(E-S)/np.linalg.norm(E-S); f=(Wr-E)/np.linalg.norm(Wr-E)
        axe=(u+f)/np.linalg.norm(u+f)                       # à travers le coude, à mi-angle
        k=1+((V-E)@axe)/np.linalg.norm(E-S)
        bras=[i[n] for n in (f"bras.{c}",f"manche.{c}",f"coude.{c}",f"avantbras.{c}",f"manchebout.{c}",f"cloche.{c}") if n in i]
        part=W[:,bras].sum(1)
        la=degre(k,1-demi-.15,1-demi)*degre(part,.5,.9)*(np.sign(V[:,0])==np.sign(E[0]))
        t=degre(k,1-demi,1+demi)
        q=np.zeros_like(W)
        q[:,i[f"{haut}.{c}"]]=np.maximum(1-2*t,0)
        q[:,i[f"coude.{c}"]]=1-np.abs(2*t-1)
        q[:,i[f"{bas}.{c}"]]=np.maximum(2*t-1,0)
        # au bout de la manche, il reste un peu de « cloche » : le bord ballotte encore
        x=bout*degre(k,1.2,1.38)
        if bout:
            q*=(1-x)[:,None]; q[:,i[f"cloche.{c}"]]+=x
        q*=part[:,None]
        reste=W.copy(); reste[:,bras]=0
        cible=reste+q
        neuf=neuf*(1-la)[:,None]+cible*la[:,None]
    # quatre os par sommet, comme le jeu
    ordre=np.argsort(-neuf,1); neuf[np.arange(len(neuf))[:,None],ordre[:,4:]]=0
    neuf/=neuf.sum(1,keepdims=True)
    change=np.where(np.abs(neuf-W).max(1)>1e-3)[0]
    for v in change.tolist():
        for k,n in enumerate(noms):
            g=o.vertex_groups[n]
            if neuf[v,k]>1e-3: g.add([v],float(neuf[v,k]),"REPLACE")
            elif W[v,k]>0: g.remove([v])
    return len(change)

# Sur la peau : (os du haut, os d'aide, os du bas, demi-largeur du pli en mètres). Au-delà, rien ne bouge quand l'articulation plie.
PLIS = (("bras", "coude", "avantbras", .05), ("avantbras", None, "main", .045), ("cuisse", "genou", "mollet", .07), ("mollet", None, "pied", .04))


def articulations(arm, o):
    """Plier une articulation ne déforme plus le membre d'au-dessus : le passage d'un os à l'autre tient sur quelques centimètres autour du pli."""
    d = arm.data.bones
    noms = [g.name for g in o.vertex_groups]
    V = np.array([v.co for v in o.data.vertices])
    W = np.zeros((len(V), len(noms)))
    for v in o.data.vertices:
        for g in v.groups:
            W[v.index, g.group] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    neuf = W.copy()
    for haut, aide, bas, demi in PLIS:
        for c in "GD":
            a, b = d[f"{haut}.{c}"], d[f"{bas}.{c}"]
            pli = np.array(b.head_local)
            u = pli - np.array(a.head_local)
            long = np.linalg.norm(u)
            u /= long
            f = np.array(b.tail_local) - pli
            axe = u + f / np.linalg.norm(f)
            axe /= np.linalg.norm(axe)
            if bas == "pied":            # le pied part à l'équerre : le passage se mesure le long du tibia
                axe = u
            trio = [noms.index(n) for n in (f"{haut}.{c}", f"{aide}.{c}" if aide else None, f"{bas}.{c}") if n in noms]
            somme = neuf[:, trio].sum(1)
            le_long = (V - np.array(a.head_local)) @ u
            loin = np.linalg.norm(V - np.array(a.head_local) - np.outer(le_long, u), axis=1)
            ici = (somme > .1) & (np.sign(V[:, 0]) == np.sign(pli[0])) & (loin < .12) & (le_long > long * .2)
            t = degre((V - pli) @ axe, -demi, demi)
            parts = {f"{haut}.{c}": 1 - t, f"{bas}.{c}": t}
            if aide:
                parts = {f"{haut}.{c}": np.maximum(1 - 2 * t, 0), f"{aide}.{c}": 1 - np.abs(2 * t - 1), f"{bas}.{c}": np.maximum(2 * t - 1, 0)}
            for n, part in parts.items():
                neuf[ici, noms.index(n)] = (part * somme)[ici]
    ordre = np.argsort(-neuf, 1)
    neuf[np.arange(len(neuf))[:, None], ordre[:, 4:]] = 0
    neuf /= neuf.sum(1, keepdims=True)
    change = np.where(np.abs(neuf - W).max(1) > 1e-3)[0]
    for v in change.tolist():
        for k, n in enumerate(noms):
            if neuf[v, k] > 1e-3:
                o.vertex_groups[n].add([v], float(neuf[v, k]), "REPLACE")
            elif W[v, k] > 0:
                o.vertex_groups[n].remove([v])
    return len(change)


def anneaux(arm, o):
    """Des anneaux de plus autour des coudes, des poignets et des genoux : le pli a de quoi s'arrondir. Les poids suivent, repris ensuite par `articulations`."""
    d = arm.data.bones
    for haut, _, bas, demi in PLIS:
        if bas == "pied":
            continue
        for c in "GD":
            a, b = d[f"{haut}.{c}"], d[f"{bas}.{c}"]
            pli = b.head_local.copy()
            u = (pli - a.head_local).normalized()
            bm = bmesh.new()
            bm.from_mesh(o.data)

            def pres(e):
                m = (e.verts[0].co + e.verts[1].co) / 2 - pli
                v = e.verts[1].co - e.verts[0].co
                return (abs(m.dot(u)) < demi * 1.2 and (m - u * m.dot(u)).length < .08 and v.length > .008
                        and abs(v.normalized().dot(u)) > .7)

            aretes = [e for e in bm.edges if pres(e)]
            if aretes:
                bmesh.ops.subdivide_edges(bm, edges=aretes, cuts=1, use_grid_fill=True)
            bm.to_mesh(o.data)
            bm.free()
    o.data.update()


def a_cote(arm):
    """Le perso d'avant, à côté : les mêmes os (ses poignées bougent les deux), l'ancien pli."""
    groupe = bpy.data.node_groups.new("Décalage avant", "GeometryNodeTree")
    groupe.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    groupe.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    entree, sortie, deplacer = (groupe.nodes.new(t) for t in ("NodeGroupInput", "NodeGroupOutput", "GeometryNodeSetPosition"))
    deplacer.inputs["Offset"].default_value = (ECART, 0, 0)
    groupe.links.new(entree.outputs[0], deplacer.inputs["Geometry"])
    groupe.links.new(deplacer.outputs["Geometry"], sortie.inputs[0])
    collection = bpy.data.collections.new("Avant (comparaison)")
    bpy.context.scene.collection.children.link(collection)
    for o in [o for o in bpy.context.scene.objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]:
        double = o.copy()
        double.data = o.data.copy()
        double.name = f"avant {o.name}"
        double.modifiers.new("À côté", "NODES").node_group = groupe
        double.hide_select = True
        collection.objects.link(double)


def etiquette(texte, x):
    police = bpy.data.curves.new(texte, "FONT")
    police.body, police.size, police.align_x = texte, .13, "CENTER"
    o = bpy.data.objects.new(texte, police)
    o.location, o.rotation_euler, o.hide_select = (x, 0, 1.78), (math.pi / 2, 0, 0), True
    bpy.context.scene.collection.objects.link(o)


def photographier(arm, dossier):
    """Les deux coudes pliés à 90 puis 125 degrés, sans les poignées, avec le moteur d'affichage (la carte graphique)."""
    dossier.mkdir(parents=True, exist_ok=True)
    arm.animation_data_clear()
    for b in arm.pose.bones:
        b.matrix_basis = Matrix()
        for c in b.constraints:
            if c.type == "IK" or b.name.startswith(("main", "pied")):
                c.mute = True
    scene, d = bpy.context.scene, arm.data.bones
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light, scene.display.shading.color_type = "STUDIO", "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    camera = bpy.data.objects.new("photo", bpy.data.cameras.new("photo"))
    scene.collection.objects.link(camera)
    camera.data.type, camera.data.ortho_scale, scene.camera = "ORTHO", 1.9, camera
    habits = [o for o in scene.objects if o.type == "MESH" and o.name.removeprefix("avant ") != "Peau"]
    for degres, nu in ((90, False), (90, True), (125, False), (125, True)):
        for o in habits:
            o.hide_render = nu
        for c in "GD":
            bras, avant = d[f"bras.{c}"], d[f"avantbras.{c}"]
            haut, bas = avant.head_local - bras.head_local, avant.tail_local - avant.head_local
            axe = haut.cross(bas).normalized()
            if (Matrix.Rotation(.2, 3, axe) @ bas).y > bas.y:
                axe.negate()
            os_ = arm.pose.bones[avant.name]
            os_.rotation_mode = "QUATERNION"
            os_.rotation_quaternion = Quaternion(avant.matrix_local.to_3x3().inverted() @ axe, math.radians(degres) - haut.angle(bas))
        for nom, tour in (("face", 0), ("trois-quarts", 40), ("profil", 90), ("dos", 180)):
            vers = Matrix.Rotation(math.radians(tour), 3, "Z") @ Vector((0, -1, 0))
            milieu = Vector((ECART / 2, 0, 1.08))
            if nom in ("face", "dos"):
                camera.data.ortho_scale = 2.0
            else:
                camera.data.ortho_scale = 2.4
            camera.location = milieu + vers * 4
            camera.rotation_euler = (-vers).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = str(dossier / f"coudes-{degres}-{'bras-nu-' if nu else ''}{nom}.png")
            bpy.ops.render.render(write_still=True)


def principal():
    args = sys.argv[sys.argv.index("--") + 1:]
    origine, copie = Path(bpy.data.filepath).resolve(), Path(args[0]).resolve()
    if origine == copie:
        raise SystemExit("La copie doit avoir un autre nom que le fichier d'origine.")
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    a_cote(arm)
    print("COUDES manche", corriger(arm, bpy.data.objects["Veste2"]), "sommets repesés")
    anneaux(arm, bpy.data.objects["Peau"])
    print("ARTICULATIONS peau", articulations(arm, bpy.data.objects["Peau"]), "sommets repesés")
    etiquette("APRÈS", 0)
    etiquette("AVANT", ECART)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(copie), compress=True, copy=True)
    if len(args) > 1:
        photographier(arm, Path(args[1]))


if __name__ == "__main__":
    principal()
