"""Étape 1 : volumes communs du perso (corps + tenue), mesurés sur les dessins en trois vues.

Usage : python construire_corps.py DOSSIER_DE_SORTIE     (modules : bpy, numpy, scikit-image)

Toutes les cotes sont en pixels du dessin « Personnage ombre au capuchon lilas, trois vues » :
  x = position dans la vue de face, d = profondeur dans la vue de profil, y = hauteur (vers le bas).
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from skimage.measure import marching_cubes

CX, CD, SOL = 310, 768, 1003          # axe de face, axe de profil, ligne de sol
ECH = 1.70 / (SOL - 55)               # 1,70 m du sol au sommet des cheveux

COULEURS = {
    "Hoodie": (150, 105, 210), "Pantalon": (49, 47, 50), "Ceinture": (30, 29, 31),
    "Peau": (253, 226, 209), "Basket": (251, 245, 238), "Semelle": (240, 232, 222),
}


def monde(p):
    """Pixels (x, d, y) -> mètres Blender (X à droite de l'image, -Y vers l'avant, Z en haut)."""
    p = np.asarray(p, float)
    return np.stack([(p[..., 0] - CX) * ECH, (CD - p[..., 1]) * ECH, (SOL - p[..., 2]) * ECH], -1)


def adoucir(cles, part=0.14):
    """Casse chaque angle du profil en deux : le pli reste net sans être coupant."""
    c = np.asarray(cles, float)
    r = [c[0]]
    for a, b, n in zip(c[:-2], c[1:-1], c[2:]):
        r += [b + (a - b) * part, b + (n - b) * part]
    return np.array(r + [c[-1]])


def superellipse(angles, n):
    c, s = np.cos(angles), np.sin(angles)
    return np.sign(c) * np.abs(c) ** (2 / n), np.sign(s) * np.abs(s) ** (2 / n)


def anneau(cle, angles, n=2.3):
    """cle = extérieur(x,y) intérieur(x,y) avant(d,y) arrière(d,y). Angle 0 = extérieur, 90° = avant."""
    ox, oy, ix, iy, fd, fy, bd, by = cle
    c, s = superellipse(angles, n)
    x = (ox + ix) / 2 + (ox - ix) / 2 * c
    d = (fd + bd) / 2 + (fd - bd) / 2 * s
    pc = np.cos(angles) ** 2
    y = pc * np.where(c > 0, oy, iy) + (1 - pc) * np.where(s > 0, fy, by)
    return np.stack([x, d, y], -1)


def tube(anneaux, bouchons=(False, False)):
    n = len(anneaux[0])
    v = np.concatenate(anneaux)
    f = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j)
         for k in range(len(anneaux) - 1) for j in range(n)]
    for fait, k in zip(bouchons, (0, len(anneaux) - 1)):
        if fait:
            v = np.vstack([v, v[k * n:(k + 1) * n].mean(0)])
            f += [(k * n + j, k * n + (j + 1) % n, len(v) - 1) for j in range(n)]
    return v, f


def tour(n):
    return np.linspace(0, 2 * math.pi, n, endpoint=False)


def sym(hw, ys, fd, fy, bd, by):
    return CX + hw, ys, CX - hw, ys, fd, fy, bd, by


# ---------------------------------------------------------------- pièces
def pantalon():
    demi, entre = 18, 9                # segments du demi-bassin, segments de l'entrejambe
    a = np.linspace(math.pi / 2, -math.pi / 2, demi + 1)
    bassin = adoucir([sym(88, 520, 838, 520, 706, 520), sym(93, 548, 841, 545, 703, 548),
                      sym(107, 590, 846, 596, 697, 602), sym(116, 624, 847, 618, 688, 628),
                      sym(121, 648, 847, 634, 686, 646)])
    rangs = []
    for k, cle in enumerate(bassin):
        arc = anneau(cle, a, 2.5)
        t = np.linspace(0, 1, entre + 1)[1:-1, None]
        fond = arc[-1] * (1 - t) + arc[0] * t
        fond[:, 2] += 14 * np.sin(np.pi * t[:, 0])
        rangs.append(np.vstack([arc, fond]))
    # l'entrejambe est haut (les jambes se touchent jusqu'à 690) : le pantalon reste large sans faire jupe en courant
    jambe = adoucir([(431, 649, 311, 654, 847, 645, 688, 650), (440, 682, 312, 688, 846, 676, 689, 682),
                     (441, 725, 319, 725, 837, 725, 678, 728), (459, 757, 321, 765, 829, 760, 667, 756),
                     (475, 790, 319, 797, 845, 800, 664, 777), (459, 850, 312, 838, 827, 840, 672, 805),
                     (467, 862, 329, 867, 834, 851, 654, 831), (481, 877, 318, 890, 842, 862, 646, 873),
                     (465, 917, 327, 920, 832, 884, 653, 901), (468, 928, 332, 932, 827, 893, 641, 920),
                     (455, 946, 343, 946, 820, 902, 655, 954), (446, 938, 351, 938, 812, 902, 664, 944)])
    b = np.concatenate([np.linspace(2.3, -2.3, demi + 1),
                        np.linspace(-2.3, 2.3 - 2 * math.pi, entre + 1)[1:-1]])
    n = demi + entre
    rangs += [anneau(c, b, 2.3) for c in jambe[1:]]
    for r in rangs[len(bassin):]:
        r[:, 0] = np.maximum(r[:, 0], CX + .8)       # chaque jambe reste de son côté : aucun point partagé sous l'entrejambe
    v = np.concatenate(rangs)
    nb = len(bassin)
    f = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j)
         for k in range(len(rangs) - 1) for j in range(n)
         if not (k < nb - 1 and j >= demi)]      # le bassin est ouvert vers l'autre moitié
    return v, f


def torse():
    cles = [sym(88, 500, 848, 492, 704, 490), sym(91, 490, 852, 480, 700, 476), sym(112, 458, 871, 451, 682, 452),
            sym(90, 403, 841, 402, 686, 405), sym(80, 375, 836, 372, 690, 372),
            sym(75, 335, 831, 335, 694, 330), sym(76, 298, 823, 302, 699, 300),
            sym(71, 272, 808, 282, 708, 279), sym(56, 262, 795, 274, 718, 266),
            sym(36, 262, 785, 268, 732, 262), sym(30, 275, 780, 280, 738, 275)]
    return tube([anneau(c, tour(44), 2.6) for c in adoucir(adoucir(cles, 0.2), 0.25)])


def bord_cote():
    """Bande élastique au bas du hoodie."""
    cles = [sym(86, 510, 844, 498, 706, 502), sym(93, 516, 853, 503, 698, 507),
            sym(93, 493, 854, 483, 698, 479), sym(86, 490, 846, 480, 706, 476)]
    return tube([anneau(c, tour(44), 2.6) for c in adoucir(cles, 0.1)])


def manche():
    cles = [(376, 268, 366, 335, 786, 300, 706, 300), (415, 310, 384, 372, 773, 340, 702, 335),
            (446, 342, 391, 392, 765, 362, 692, 366), (451, 363, 394, 404, 762, 380, 689, 380),
            (476, 380, 398, 428, 765, 402, 678, 400), (500, 411, 403, 456, 772, 430, 663, 432),
            (526, 446, 412, 484, 781, 460, 646, 465), (524, 467, 431, 511, 776, 484, 655, 487),
            (517, 488, 468, 521, 742, 504, 678, 504)]
    return tube([anneau(c, tour(26), 2.2) for c in adoucir(cles)])


def poignet():
    cles = [(512, 490, 473, 516, 736, 503, 684, 503), (519, 489, 469, 522, 742, 506, 677, 506),
            (529, 512, 482, 541, 743, 527, 677, 527), (521, 511, 487, 532, 734, 522, 686, 522),
            (512, 498, 480, 518, 730, 508, 690, 508)]
    return tube([anneau(c, tour(26), 2.6) for c in adoucir(cles, 0.1)])


def ceinture():
    cles = [sym(88, 510, 838, 499, 706, 504), sym(94, 510, 847, 499, 699, 504),
            sym(96, 547, 847, 541, 697, 543), sym(89, 547, 838, 541, 706, 543)]
    return tube([anneau(c, tour(48), 2.5) for c in adoucir(cles, 0.08)])


def main():
    """Main à quatre doigts : capsules fondues entre elles, puis maillées."""
    os_ = [((507, 712, 515), (531, 713, 556), 14, 13), ((507, 702, 515), (536, 700, 554), 13, 13),
           ((531, 717, 556), (538, 716, 587), 8, 6.5), ((537, 705, 558), (548, 703, 596), 8, 6.5),
           ((541, 692, 552), (555, 690, 577), 8, 6.5), ((503, 718, 530), (508, 726, 569), 9, 7.5)]
    pas = 1.5
    axes = [np.arange(*b, pas) for b in ((480, 575), (670, 745), (495, 615))]
    G = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    champ = 0
    for a, b, ra, rb in os_:
        a, b = np.array(a, float), np.array(b, float)
        t = np.clip(((G - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        champ = champ + np.exp(-(np.linalg.norm(G - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)) / 1.3)
    v, f, *_ = marching_cubes(-np.log(champ), 0, spacing=(pas,) * 3)
    return v + [ax[0] for ax in axes], [tuple(t) for t in f]


def semelle():
    rangs = []
    for y, r in ((1003, 8), (1003, 4), (999, 0), (974, 0), (969, 4), (969, 22)):
        a = tour(40)
        p = anneau((466 - r, y, 338 + r, y, 886 - r, y, 656 + r, y), a, 2.9)
        if y < 990:                    # le dessus de la semelle se creuse au milieu du pied
            p[:, 2] += 9 * np.exp(-((p[:, 1] - 775) / 45) ** 2)
        rangs.append(p)
    return tube(rangs, (True, True))


def basket():
    # profondeur, sommet : la tige est lue de l'arrière vers la pointe, sa largeur suit la semelle
    st = np.array([(661, 962), (662, 944), (666, 925), (675, 912), (705, 899), (760, 895), (800, 894), (817, 900),
                   (838, 923), (856, 935), (868, 943), (876, 953), (880, 963), (882, 976)], float)
    a = np.linspace(0, math.pi, 21)
    rangs = []
    for d, haut in adoucir(st, 0.2):
        c, s = superellipse(a, 2.15)
        w = 59 * max(0.0, 1 - abs((d - 771.5) / 111) ** 3) ** (1 / 3)
        rangs.append(np.stack([402 + w * c, np.full(21, d), 984 - (984 - haut) * s], -1))
    return tube(rangs, (True, True))


def tete():
    cles = [sym(9, 257, 828, 256, 800, 252), sym(29, 246, 839, 246, 768, 236), sym(48, 226, 846, 226, 733, 212),
            sym(63, 196, 849, 196, 707, 184), sym(69, 160, 848, 160, 694, 156), sym(65, 126, 842, 126, 696, 126),
            sym(50, 99, 824, 99, 714, 99), sym(28, 83, 798, 83, 742, 83), sym(8, 77, 776, 77, 762, 77)]
    c = adoucir(adoucir(cles, 0.25), 0.25)
    return tube([anneau(k, tour(36), 2.1) for k in c], (True, True))


def cou():
    return tube([anneau(sym(w, y, 768 + w, y, 768 - w, y), tour(20), 2) for y, w in ((222, 21), (262, 21), (292, 25))])


# ---------------------------------------------------------------- Blender
def lineaire(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def ajouter(nom, piece, matiere, miroir=False, angle=32, cible=None):
    v, f = piece
    me = bpy.data.meshes.new(nom)
    me.from_pydata(monde(v).tolist(), [], [tuple(map(int, q)) for q in f])
    ob = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    if cible:
        m = ob.modifiers.new("alleger", "DECIMATE")
        m.ratio = cible / len(f)
    if miroir:
        m = ob.modifiers.new("miroir", "MIRROR")
        m.use_clip = True
        m.merge_threshold = 0.0005
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(angle))
    ob.data.materials.append(bpy.data.materials[matiere])
    ob.select_set(False)
    return ob


def construire(sortie):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for nom, rgb in COULEURS.items():
        m = bpy.data.materials.new(nom)
        m.use_nodes = True
        c = (*[lineaire(v) for v in rgb], 1)
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = c
        b.inputs["Roughness"].default_value = 0.9
        m.diffuse_color = c
    ajouter("Tete", tete(), "Peau", angle=60)
    ajouter("Cou", cou(), "Peau", angle=60)
    ajouter("Torse", torse(), "Hoodie", angle=60)
    ajouter("BordCote", bord_cote(), "Hoodie", angle=60)
    ajouter("Manches", manche(), "Hoodie", True)
    ajouter("Poignets", poignet(), "Hoodie", True)
    ajouter("Mains", main(), "Peau", True, 70, 900)
    ajouter("Ceinture", ceinture(), "Ceinture")
    ajouter("Pantalon", pantalon(), "Pantalon", True)
    ajouter("Baskets", basket(), "Basket", True, 60)
    ajouter("Semelles", semelle(), "Semelle", True)
    total = 0
    for o in bpy.data.objects:
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        total += n
        print(f"{o.name:10s} {n:6d} triangles")
    print("Total", total)
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / "perso-etape-1.glb"), export_format="GLB", export_yup=True,
                              export_texcoords=False)
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie / "perso-etape-1.blend"), compress=True)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
