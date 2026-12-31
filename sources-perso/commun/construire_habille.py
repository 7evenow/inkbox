"""Construit le deuxième perso sur le corps commun : la peau peinte, ses habits ajustés (habiller.py), le squelette et les mêmes gestes d'essai que le corps nu.

Usage : python construire_habille.py DOSSIER_DE_SORTIE     (une trentaine de secondes)
Pour le jeu : python construire_habille.py DOSSIER 2048 revers jeu, puis npm run alleger-perso -- DOSSIER/deuxieme-commun.glb src/persos/deuxieme/deuxieme.glb
(sans les gestes d'essai : le jeu transpose ceux qui existent déjà, voir src/affichage/transposition.ts ; et les pans n'y sont que de la toile, sans leurs os).
"""
import json
import math
import re
import sys
import tempfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "deuxieme")]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
import animations  # noqa: E402
import cartes  # noqa: E402
import doigts  # noqa: E402
import construire_perso as commun  # noqa: E402
import habiller
import plis  # noqa: E402
import texturer  # noqa: E402
from construire_commun import animer_tout  # noqa: E402
from poses import POSES  # noqa: E402

M, S = habiller.M, habiller.S
TEINTES = ICI.parent.parent / "src" / "persos" / "deuxieme" / "teintes.ts"


def teintes():
    """Les couleurs du jeu, au soleil et à l'ombre."""
    return {n: (json.loads(a), json.loads(b)) for n, a, b in re.findall(r"(\w+): \{ clair: (\[[^\]]*\]), ombre: (\[[^\]]*\])", TEINTES.read_text())}


def matiere_peinte(nom, images):
    """Les couleurs au soleil dans « Base Color », les couleurs à l'ombre dans « Emission » : c'est la matière du jeu qui choisit entre les deux."""
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    noeuds, liens = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in noeuds if n.type == "BSDF_PRINCIPLED")
    b.inputs["Emission Strength"].default_value = 1
    for entree, image in zip(("Base Color", "Emission Color"), images):
        n = noeuds.new("ShaderNodeTexImage")
        n.image = image
        liens.new(n.outputs["Color"], b.inputs[entree])


def objet(nom, v, f, W, noms, matieres, angle=None, de=None, uv=None, cuit=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(commun.monde(M.en_pixels(v)).tolist(), [], [tuple(map(int, q)) for q in f])
    me.shade_smooth()
    if angle:
        me.set_sharp_from_angle(angle=math.radians(angle))
    for m in matieres:
        me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    if de is not None:
        me.polygons.foreach_set("material_index", de)
    if uv is not None:
        me.uv_layers.new(name="UV").data.foreach_set("uv", uv.ravel())
    if cuit is not None:                                                      # par sommet : occlusion, rugosité, métal (voir cartes.py)
        me.attributes.new("_CUIT", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.ascontiguousarray(cuit, np.float32).ravel())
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


def au_sol(devant):
    """`devant` : de combien de mètres, puis entre quelles hauteurs, du dessin vers le monde."""
    return [devant[0], *(float(commun.monde(M.en_pixels(np.array([[0., 0., h]])))[0][2]) for h in devant[1:])]


def construire(sortie, taille=2048, manchettes="revers", pour="essai"):
    H = habiller.Habille(manchettes)
    jeu = pour == "jeu"
    if jeu:                                                                   # la toile est posée par le jeu, en mètres depuis le bassin
        pans = next(q for q in H.pieces if q["nom"] == "Pans2")
        pans["W"] = np.zeros_like(pans["W"])
        pans["W"][:, H.noms.index("bassin")] = 1
        del pans["extras"]["pan"]
    corps = H.corps()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = animations.IPS
    commun.COULEURS = H.couleurs
    commun.matieres()
    commun.OS = {n: (p, tuple(M.en_pixels(a)), tuple(M.en_pixels(b))) for n, (p, a, b) in H.os.items()}
    if jeu:
        commun.OS = {n: o for n, o in commun.OS.items() if not n.startswith("pan")}
        for c in "GD":                                                        # un os qui ne porte rien : à quel point la main est fermée, comme le disent les gestes de tous
            commun.OS["doigts." + c] = (f"main.{c}", commun.OS[f"majeur1.{c}"][1], commun.OS[f"majeur1.{c}"][2])
    v, f, P = H.peau
    ton, garde = H.tons
    tons = list(dict.fromkeys(ton[garde]))
    qui, ou = np.unique(f[garde], return_inverse=True)
    peau, faces = v[qui], ou.reshape(-1, 4)
    couleurs = teintes()
    dessins, pieces, fond = texturer.texturer(H.pieces, couleurs, taille)
    ao = cartes.occlusion([(peau, faces), *((q["v"], q["f"]) for q in pieces if not q["dessin"])])
    creux = iter(ao[1:])
    aos = [np.ones(len(q["v"])) if q["dessin"] else next(creux) for q in pieces]
    par_sommet = lambda a, matieres: np.column_stack([a, matieres])
    obs = [objet("Peau", peau, faces, P[qui], H.noms, tons, de=[tons.index(t) for t in ton[garde]], cuit=par_sommet(ao[0], np.tile(cartes.MATIERES["PeauBrune"], (len(peau), 1))))]
    # Sous le pantalon, la jambe garde sa vraie forme ; vue de l'extérieur, elle passe derrière lui : un genou plié ne le perce pas.
    obs[0]["devant"] = au_sol([-.025, 322, 292])
    orm, relief = cartes.images(pieces, aos, list(couleurs), fond, taille)
    sortie.mkdir(parents=True, exist_ok=True)
    orm.save(sortie / "cartes-matiere.png")
    relief.save(sortie / "cartes-relief.png")
    images = []
    with tempfile.TemporaryDirectory() as ici:
        for nom, image in zip(("soleil", "ombre"), dessins):
            fichier = Path(ici) / f"habits-{nom}.png"
            image.quantize(256, dither=Image.Dither.NONE).save(fichier, optimize=True)
            images.append(bpy.data.images.load(str(fichier)))
            images[-1].pack()
    for q, a in zip(pieces, aos):
        envers = sorted(set(q.get("envers", ())))                             # « endroit__envers » : un seul tissu, deux couleurs
        matieres = [f"{q['matiere']}__{e}" for e in envers] or [q["matiere"]]
        if "uv" in q:
            matieres = [m if "__" in m else m + "__" for m in matieres]
            matieres = [m + "__peint" for m in matieres]
            for m in matieres:
                if m not in bpy.data.materials:
                    matiere_peinte(m, images)
        ob = objet(q["nom"], q["v"], q["f"], q["W"], H.noms, matieres, None if q["dessin"] else q["angle"], de=[envers.index(e) for e in q["envers"]] if envers else None, uv=q.get("uv"),
                   cuit=par_sommet(a, np.tile(cartes.matiere_de(q["nom"], q["matiere"]), (len(q["v"]), 1))))
        ob["dessin"], ob["couche"], ob["meme"] = int(q["dessin"]), q["couche"], q["meme"] or q["nom"]
        for n, valeur in q.get("extras", {}).items():
            ob[n] = au_sol(valeur) if n == "devant" else valeur
        obs.append(ob)
    arm = commun.squelette()
    total = 0
    for ob in obs:
        ob.parent = arm
        ob.modifiers.new("Squelette", "ARMATURE").object = arm
        ob.data.calc_loop_triangles()
        total += len(ob.data.loop_triangles)
    plis.appliquer(arm)                                                      # coudes, poignets et manches qui ne s'écrasent plus
    doigts.repeser(arm, obs[0])                                               # et des doigts qui plient sur leurs articulations
    print("TRIANGLES", total, "OS", len(commun.OS), "PIECES", len(obs))
    libres = tuple(n for n in habiller.LIBRES if n not in ("toile", "bas"))
    if jeu:
        reste = tuple(n for n in commun.OS if not n.startswith((*S.DOIGTS, "pouce")))
        for nom in ("plate", "naturelle", "poing"):
            corps.mains = {"G": nom, "D": nom}
            commun.animer(arm, corps, {f"Main {nom}": (lambda u: animations.complet(POSES["Debout"][0]), 2 / animations.IPS, False, 0)}, reste)
    else:
        animer_tout(arm, corps, (*S.AIDES, *libres))
    bpy.ops.export_scene.gltf(filepath=str(sortie / "deuxieme-commun.glb"), export_format="GLB", export_yup=True, export_texcoords=True, export_extras=True, export_skins=True, export_attributes=True,
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve(), *map(int, sys.argv[2:3]), *sys.argv[3:])
