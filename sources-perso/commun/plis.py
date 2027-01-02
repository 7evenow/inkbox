"""Les plis des bras du corps commun (validés par Théo le 31 décembre) : plier un coude ou un poignet ne déforme plus le membre d'au-dessus,
et la manche du pull passe d'un os à l'autre sans s'écraser. Seuls des poids changent : ni le modèle, ni les os, ni les gestes. Les jambes restent d'origine, à sa demande.

`construire_habille.py` l'applique à chaque construction : le fichier du jeu et l'atelier des gestes l'ont donc tous les deux.
Pour un fichier Blender déjà construit, resté sur l'ancien pli (une seule fois par fichier : le script s'en souvient) :
    blender FICHIER.blend --background --python plis.py          (garde une copie `FICHIER-avant-plis.blend`, puis enregistre)
ou, dans Blender ouvert, exécuter ce script (rien n'est enregistré : Ctrl+Z annule, Ctrl+S garde).
"""
import shutil
from pathlib import Path

import bpy
import numpy as np


MARQUE = "plis-appliques"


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

# Les bras seulement : sur les jambes, Théo préfère les poids d'origine (31 décembre).
# Sur la peau : (os du haut, os d'aide, os du bas, demi-largeur du pli en mètres). Au-delà, rien ne bouge quand l'articulation plie.
PLIS = (("bras", "coude", "avantbras", .05), ("avantbras", None, "main", .045))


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


def appliquer(arm):
    """Sur le corps ouvert dans Blender : la manche, puis la peau."""
    if MARQUE in bpy.data.texts:                      # le repasser referait bouger la manche
        print("PLIS déjà appliqués")
        return
    bpy.data.texts.new(MARQUE)
    objets = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    print("PLIS manche", corriger(arm, objets["Veste2"]), "| peau", articulations(arm, objets["Peau"]), "sommets repesés")


if __name__ == "__main__":
    appliquer(next(o for o in bpy.data.objects if o.type == "ARMATURE"))
    if bpy.app.background and bpy.data.filepath:
        fichier = Path(bpy.data.filepath)
        copie = fichier.with_name(fichier.stem + "-avant-plis.blend")
        if not copie.exists():
            shutil.copy2(fichier, copie)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_mainfile(compress=True)
