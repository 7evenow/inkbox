"""Construit le corps commun à essayer : sa peau, son squelette, les poses extrêmes, ses mains, et quelques gestes déjà dans le jeu, tels quels.

Usage : python construire_commun.py DOSSIER_DE_SORTIE     (mêmes modules que construire_perso.py ; environ une minute)
Dans le fichier : « Pose … », « Main … » (les doigts seuls), et les gestes sous leur nom. Les os d'aide n'ont pas d'animation : c'est la page, et plus tard le jeu, qui les tourne.
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "deuxieme")]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import animations  # noqa: E402
import construire_perso as commun  # noqa: E402
import squelette as S  # noqa: E402
from poses import POSES  # noqa: E402

DE_TOUS = ["Repos", "Marche", "Course", "Sprint", "Saut", "Salto", "Roulade", "Glissade"]
DU_DEUXIEME = ["Grand swing", "Crochet lourd", "Tibia haut", "Semelle", "Reprise de volee", "Garde fermee", "Parfaite vrille", "Son baillement"]


def animer_tout(arm, corps, sans):
    """Les gestes déjà faits, les poses extrêmes, puis les mains seules. `sans` : les os qu'aucune animation ne tient."""
    import animations_bagarre
    siens = animations_bagarre.clips(corps, DU_DEUXIEME)
    tous = animations.clips()
    doucement = getattr(corps, "doucement", lambda clip: clip)                # habillé, il écarte ses mains de son pantalon
    commun.animer(arm, corps, {n: doucement(tous[n]) for n in DE_TOUS} | {n: doucement(siens[n]) for n in DU_DEUXIEME}, sans)
    fige = lambda P: (lambda u: animations.complet(P), 2 / animations.IPS, False, 0)
    for nom, (P, mains) in POSES.items():
        corps.mains = dict(zip("GD", mains))
        commun.animer(arm, corps, {f"Pose {nom}": doucement(fige(P))}, sans)
    reste = tuple(n for n in commun.OS if not n.startswith((*S.DOIGTS, "pouce")))
    for nom in S.MAINS:
        corps.mains = {"G": nom, "D": nom}
        commun.animer(arm, corps, {f"Main {nom}": fige(POSES["Debout"][0])}, reste)


def construire(sortie):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = animations.IPS
    v, f, noms, W = S.peau()
    corps = S.corps_anime(v, noms, W)
    en_px = lambda p: tuple(S.M.en_pixels(p))
    commun.OS = {n: (parent, en_px(a), en_px(b)) for n, (parent, a, b) in S.os_du_corps().items()}

    me = bpy.data.meshes.new("Corps")
    me.from_pydata(commun.monde(S.M.en_pixels(v)).tolist(), [], [tuple(map(int, q)) for q in f])
    me.shade_smooth()
    m = bpy.data.materials.new("Peau")
    me.materials.append(m)
    ob = bpy.data.objects.new("Corps", me)
    bpy.context.collection.objects.link(ob)
    for j, n in enumerate(noms):
        ici = np.nonzero(W[:, j])[0]
        if len(ici):
            g = ob.vertex_groups.new(name=n)
            for i in ici:
                g.add([int(i)], float(W[i, j]), "REPLACE")
    arm = commun.squelette()
    ob.parent = arm
    ob.modifiers.new("Squelette", "ARMATURE").object = arm

    animer_tout(arm, corps, tuple(S.AIDES))
    me.calc_loop_triangles()
    print("TRIANGLES", len(me.loop_triangles), "OS", len(commun.OS))
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / "commun.glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_skins=True,
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
