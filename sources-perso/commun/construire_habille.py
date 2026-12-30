"""Construit le deuxième perso sur le corps commun : la peau peinte, ses habits ajustés (habiller.py), le squelette et les mêmes gestes d'essai que le corps nu.

Usage : python construire_habille.py DOSSIER_DE_SORTIE     (une trentaine de secondes)
"""
import math
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "deuxieme")]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import animations  # noqa: E402
import construire_perso as commun  # noqa: E402
import habiller  # noqa: E402
from construire_commun import animer_tout  # noqa: E402

M, S = habiller.M, habiller.S


def objet(nom, v, f, W, noms, matieres, angle=None, de=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(commun.monde(M.en_pixels(v)).tolist(), [], [tuple(map(int, q)) for q in f])
    me.shade_smooth()
    if angle:
        me.set_sharp_from_angle(angle=math.radians(angle))
    for m in matieres:
        me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    if de is not None:
        me.polygons.foreach_set("material_index", de)
    ob = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(ob)
    W = W.copy()
    np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1)
    W[W < .01] = 0
    W /= W.sum(1, keepdims=True)
    for j, n in enumerate(noms):
        ici = np.nonzero(W[:, j])[0]
        if len(ici):
            g = ob.vertex_groups.new(name=n)
            for i in ici:
                g.add([int(i)], float(W[i, j]), "REPLACE")
    return ob


def construire(sortie):
    H = habiller.Habille()
    corps = H.corps()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = animations.IPS
    commun.COULEURS = H.couleurs
    commun.matieres()
    commun.OS = {n: (p, tuple(M.en_pixels(a)), tuple(M.en_pixels(b))) for n, (p, a, b) in H.os.items()}
    v, f, P = H.peau
    ton, garde = H.tons
    tons = list(dict.fromkeys(ton[garde]))
    qui, ou = np.unique(f[garde], return_inverse=True)
    obs = [objet("Peau", v[qui], ou.reshape(-1, 4), P[qui], H.noms, tons, de=[tons.index(t) for t in ton[garde]])]
    for q in H.pieces:
        envers = sorted(set(q.get("envers", ())))                             # « endroit__envers » : un seul tissu, deux couleurs
        ob = objet(q["nom"], q["v"], q["f"], q["W"], H.noms, [f"{q['matiere']}__{e}" for e in envers] or [q["matiere"]], None if q["dessin"] else q["angle"], de=[envers.index(e) for e in q["envers"]] if envers else None)
        ob["dessin"], ob["couche"], ob["meme"] = int(q["dessin"]), q["couche"], q["meme"] or q["nom"]
        for n, valeur in q.get("extras", {}).items():
            ob[n] = valeur
        obs.append(ob)
    arm = commun.squelette()
    total = 0
    for ob in obs:
        ob.parent = arm
        ob.modifiers.new("Squelette", "ARMATURE").object = arm
        ob.data.calc_loop_triangles()
        total += len(ob.data.loop_triangles)
    print("TRIANGLES", total, "OS", len(commun.OS), "PIECES", len(obs))
    libres = tuple(n for n in habiller.LIBRES if n not in ("toile", "bas"))
    animer_tout(arm, corps, (*S.AIDES, *libres))
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / "deuxieme-commun.glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_extras=True, export_skins=True,
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
