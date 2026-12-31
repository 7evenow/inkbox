"""Les mains du corps commun dans Blender : des plis propres, des os qu'on ne peut pas disloquer, et une poignée au bout de chaque doigt (IK).

    blender COPIE.blend --background --python doigts.py                       les plis, les limites et les poignées, puis enregistre (copie `-avant-doigts`)
    blender COPIE.blend --background --python doigts.py -- --seule MAIN.blend la main gauche seule, à essayer, dans un autre fichier

Sur chaque poignée `doigt_...`, la propriété `IK` : 1, on déplace la poignée et le doigt se plie ; 0, on tourne les phalanges une à une.
Le jeu ne voit que les rotations des os des doigts : les os de commande (`cmd_`, `rel_`, `doigt_`) ne déforment rien.
"""
import shutil
import sys
from math import degrees, radians
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import squelette as S  # noqa: E402

DOIGTS = (*S.DOIGTS, "pouce")
MARQUE = "doigts-appliques"
# Flexion permise à chaque phalange, en degrés (de la base au bout), et écartement à la base.
FLEXION = {"doigt": ((-12, 95), (0, 105), (0, 75)), "pouce": ((-25, 60), (-15, 70), (-10, 80))}
ECART = {"doigt": 15, "pouce": 30}


def degre(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def repeser(arm, o, demi=.012):
    """Le long de chaque doigt, le poids passe d'une phalange à la suivante juste sur l'articulation. La part de la paume et des doigts voisins ne change pas.
    Au petit doigt, deux boucles à un demi-millimètre avaient des poids différents : la peau s'y étirait huit fois."""
    rang = {g.name: g.index for g in o.vertex_groups}
    vers_arm = arm.matrix_world.inverted() @ o.matrix_world
    n = 0
    for c in "GD":
        for d in DOIGTS:
            os_ = [arm.data.bones[f"{d}{i}.{c}"] for i in (1, 2, 3)]
            idx = [rang[b.name] for b in os_]
            j1, j2 = os_[1].head_local, os_[2].head_local
            axe1 = (j1 - os_[0].head_local).normalized() + (j2 - j1).normalized()
            axe2 = (j2 - j1).normalized() + (os_[2].tail_local - j2).normalized()
            h1, h2 = (min(demi, .48 * b.length) for b in os_[:2])
            for v in o.data.vertices:
                w = {e.group: e.weight for e in v.groups}
                total = sum(w.get(i, 0) for i in idx)
                if total < 1e-4:
                    continue
                p = vers_arm @ v.co
                a = degre((p - j1).dot(axe1.normalized()), -h1, h1)
                b = degre((p - j2).dot(axe2.normalized()), -h2, h2)
                for i, q in zip(idx, (total * (1 - a), total * a * (1 - b), total * a * b)):
                    if q > 1e-3:
                        o.vertex_groups[i].add([v.index], float(q), "REPLACE")
                    elif i in w:
                        o.vertex_groups[i].remove([v.index])
                n += 1
    for v in o.data.vertices:                             # quatre os par sommet au plus, comme dans le jeu
        trop = sorted(v.groups, key=lambda e: -e.weight)[4:]
        if not trop:
            continue
        for i in [e.group for e in trop]:
            o.vertex_groups[i].remove([v.index])
        total = sum(e.weight for e in v.groups)
        for e in v.groups:
            e.weight /= total
    return n


def axes_de_flexion(arm, c):
    """Pour chaque os de doigt, l'axe (dans l'armature) autour duquel tourner en positif ferme la main."""
    s = 1 if c == "G" else -1
    monde = lambda v: Vector((s * v[0], -v[1], v[2]))
    plie = monde(S.M.LONG).cross(-monde(S.M.DOS_DE_LA_MAIN)).normalized()
    axes = {f"{d}{i}.{c}": plie for d in S.DOIGTS for i in (1, 2, 3)}
    poing = S.main_posee("poing", c)                      # le pouce : chaque phalange vers sa place dans le poing
    tourne = Matrix.Identity(3)
    for i in (1, 2, 3):
        n = f"pouce{i}.{c}"
        os_ = arm.data.bones[n]
        repos = (os_.tail_local - os_.head_local).normalized()
        local = Matrix(poing[n].tolist())
        avant, apres = tourne @ repos, tourne @ local @ repos
        axe = tourne.transposed() @ avant.cross(apres)
        axes[n] = axe.normalized() if axe.length > 1e-4 else plie
        tourne = tourne @ local
    return axes


def angles_du_jeu(arm, nom):
    """Les angles (XYZ, degrés) que prennent les os dans toutes les mains du jeu."""
    d, i, c = nom[:-3], nom[-3], nom[-1]
    r = arm.data.bones[nom].matrix_local.to_3x3()
    mains = [*S.MAINS, *(S.main_du_poing(float(f)) for f in np.linspace(0, 1, 21))]
    a = [(r.transposed() @ Matrix(S.main_posee(h, c)[nom].tolist()) @ r).to_euler("XYZ") for h in mains]
    a = np.degrees(np.array([list(e) for e in a]))
    return a.min(0), a.max(0)


def commander(arm):
    """Les os de commande et les poignées."""
    bpy.context.view_layer.objects.active = arm
    arm.hide_set(False)
    bpy.ops.object.mode_set(mode="EDIT")
    E = arm.data.edit_bones

    def neuf(nom, tete, queue, parent, z):
        b = E.new(nom)
        b.head, b.tail, b.parent, b.use_deform = tete, queue, parent, False
        b.align_roll(z)
        return b

    for c in "GD":
        axes = axes_de_flexion(arm, c)
        for d in DOIGTS:
            parent = E[f"main.{c}"]
            for i in (1, 2, 3):
                os_ = E[f"{d}{i}.{c}"]
                y = (os_.tail - os_.head).normalized()
                x = axes[os_.name] - y * axes[os_.name].dot(y)
                cmd = neuf(f"cmd_{d}{i}.{c}", os_.head.copy(), os_.tail.copy(), parent, x.normalized().cross(y))
                neuf(f"rel_{d}{i}.{c}", os_.head.copy(), os_.tail.copy(), cmd, os_.z_axis.copy())
                parent = cmd
            bout = E[f"{d}3.{c}"].tail.copy()
            neuf(f"doigt_{d}.{c}", bout, bout + (bout - E[f"{d}3.{c}"].head).normalized() * .012, E[f"main.{c}"], E[f"{d}3.{c}"].z_axis.copy())
    bpy.ops.object.mode_set(mode="POSE")


def verrouiller_et_limiter(arm, ik):
    P = arm.pose.bones
    for c in "GD":
        for d in DOIGTS:
            sorte = "pouce" if d == "pouce" else "doigt"
            poignee = P[f"doigt_{d}.{c}"]
            poignee["IK"] = float(ik)
            poignee.id_properties_ui("IK").update(min=0.0, max=1.0, description="1 : la poignée plie le doigt ; 0 : on tourne les phalanges")
            poignee.lock_rotation = (True, True, True)
            poignee.lock_scale = (True, True, True)
            poignee.lock_rotation_w = True
            for i in (1, 2, 3):
                nom = f"{d}{i}.{c}"
                for n in (nom, "cmd_" + nom, "rel_" + nom):
                    P[n].lock_location = (True, True, True)
                    P[n].lock_scale = (True, True, True)
                bas, haut = angles_du_jeu(arm, nom)
                limite = P[nom].constraints.new("LIMIT_ROTATION")     # à la main : large autour de tout ce que font les mains du jeu, rien au-delà
                limite.name, limite.owner_space, limite.use_transform_limit = "Limite naturelle", "LOCAL", True
                for axe, k in zip("xyz", range(3)):
                    jeu = 6
                    mini, maxi = min(bas[k] - jeu, -jeu), max(haut[k] + jeu, jeu)
                    setattr(limite, "use_limit_" + axe, True)
                    setattr(limite, "min_" + axe, radians(mini))
                    setattr(limite, "max_" + axe, radians(maxi))
                suit = P[nom].constraints.new("COPY_ROTATION")
                suit.name, suit.target, suit.subtarget = "IK", arm, "rel_" + nom
                suit.owner_space = suit.target_space = "POSE"
                pilote = suit.driver_add("influence").driver
                pilote.type = "AVERAGE"
                v = pilote.variables.new()
                v.targets[0].id, v.targets[0].data_path = arm, f'pose.bones["{poignee.name}"]["IK"]'

                cmd = P["cmd_" + nom]
                cmd.rotation_mode = "XYZ"
                mini, maxi = FLEXION[sorte][i - 1]
                cmd.rotation_euler.x = radians(5)                     # un doigt tout droit ne sait pas de quel côté plier
                cmd.use_ik_limit_x, cmd.ik_min_x, cmd.ik_max_x = True, radians(mini), radians(maxi)
                cmd.lock_ik_y = True
                if i == 1:
                    cmd.use_ik_limit_z, cmd.ik_min_z, cmd.ik_max_z = True, radians(-ECART[sorte]), radians(ECART[sorte])
                else:
                    cmd.lock_ik_z = True
            suivi = P[f"cmd_{d}3.{c}"].constraints.new("IK")
            suivi.target, suivi.subtarget, suivi.chain_count, suivi.iterations = arm, poignee.name, 3, 200


def ranger(arm):
    """Les collections d'os : « Poignées des doigts » et « Doigts » visibles, la mécanique cachée."""
    A = arm.data
    cols = {n: A.collections.get(n) or A.collections.new(n) for n in ("Poignées des doigts", "Doigts", "Mécanique des doigts")}
    for b in A.bones:
        base = b.name.split("_")[-1][:-2].rstrip("123")
        if base not in DOIGTS:
            continue
        if b.name.startswith("doigt_"):
            cols["Poignées des doigts"].assign(b)
            b.color.palette = "THEME09"
        elif b.name.startswith(("cmd_", "rel_")):
            cols["Mécanique des doigts"].assign(b)
        else:
            cols["Doigts"].assign(b)
    cols["Mécanique des doigts"].is_visible = False
    cols["Poignées des doigts"].is_visible = cols["Doigts"].is_visible = True


def appliquer(arm, ik=False):
    """`ik` : les poignées mènent-elles les doigts d'emblée. Faux dans un fichier d'animation, pour que ses clés de doigts restent jouées."""
    if MARQUE in bpy.data.texts:
        print("DOIGTS déjà appliqués")
        return
    bpy.data.texts.new(MARQUE)
    peau = bpy.data.objects["Peau"]
    print("DOIGTS", repeser(arm, peau), "sommets repesés")
    commander(arm)
    verrouiller_et_limiter(arm, ik)
    ranger(arm)


def main_seule(arm, sortie):
    """La main gauche seule, au repos, vue de près : pour l'essayer sans toucher au reste."""
    if arm.animation_data:
        arm.animation_data.action = None              # seulement les clés : les pilotes de la propriété IK doivent rester
    for p in arm.pose.bones:
        if not p.name.startswith(("cmd_", "rel_", "doigt_")):
            p.matrix_basis.identity()
    peau = bpy.data.objects["Peau"]
    for o in list(bpy.data.objects):
        if o not in (arm, peau):
            bpy.data.objects.remove(o)
    g = {v.index: v.name for v in peau.vertex_groups}
    garde = lambda v: sum(e.weight for e in v.groups if g[e.group].endswith(".G") and (g[e.group] == "main.G" or g[e.group][:-3] in DOIGTS)) > .5
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(peau.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[v.index] for v in peau.data.vertices if not garde(v)], context="VERTS")
    bm.to_mesh(peau.data)
    bm.free()
    for col in arm.data.collections_all:
        col.is_visible = col.name in ("Poignées des doigts", "Doigts")
    for b in arm.data.bones:
        cache = not (b.name.endswith(".G") and b.name.split("_")[-1][:-2].rstrip("123") in DOIGTS and not b.name.startswith(("cmd_", "rel_")))
        (arm.pose.bones[b.name] if hasattr(arm.pose.bones[b.name], "hide") else b).hide = cache
    arm.show_in_front = True
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True, copy=True)
    print("MAIN SEULE", sortie)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    appliquer(arm, ik="--seule" in args)
    if "--seule" in args:
        main_seule(arm, Path(args[args.index("--seule") + 1]).resolve())
    elif bpy.data.filepath:
        fichier = Path(bpy.data.filepath)                      # le fichier d'avant reste à côté
        copie = fichier.with_name(fichier.stem + "-avant-doigts.blend")
        if not copie.exists():
            shutil.copy2(fichier, copie)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_mainfile(compress=True)
