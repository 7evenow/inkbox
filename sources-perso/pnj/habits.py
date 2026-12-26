"""Les habits des PNJ : des hauts, des bas, des chaussures, et ce qu'ils portent. Mêmes volumes et même coupe que la tenue du premier perso."""
import math

import numpy as np

import construire_corps as corps
import pieces
from construire_corps import anneau, sym, tour
from outils import adoucir, bvh, disque, double, fusion, meche, miroir, courbe, poser, trait, tube

AXE = 310
# Le tronc, du bas vers le cou, comme `corps.torse` : demi-largeur et hauteur, devant (profondeur, hauteur), derrière.
BOUFFANT = [(88, 500, 848, 492, 704, 490), (91, 490, 852, 480, 700, 476), (112, 458, 871, 451, 682, 452), (90, 403, 841, 402, 686, 405), (80, 375, 836, 372, 690, 372),
            (75, 335, 831, 335, 694, 330), (76, 298, 823, 302, 699, 300), (71, 272, 808, 282, 708, 279), (56, 262, 795, 274, 718, 266), (36, 262, 785, 268, 732, 262), (30, 275, 780, 280, 738, 275)]
HAUT_DU_TRONC = BOUFFANT[5:]


def droit(bas, evase=0.0):
    """Un tronc qui tombe droit jusqu'à cette hauteur."""
    e = 1 + evase
    return [(101 * e, bas, 857 + 40 * evase, bas - 6, 690 - 40 * evase, bas - 4), (99, 460, 855, 454, 690, 456), (88, 403, 841, 402, 688, 405), (80, 372, 836, 372, 690, 372), *HAUT_DU_TRONC]


def tronc(cles, seg=28, ferme=(False, False), gonfle=0.0):
    return tube([anneau(sym(c[0] + gonfle, c[1], c[2] + gonfle, c[3], c[4] - gonfle, c[5]), tour(seg), 2.6) for c in adoucir(cles, .2)], ferme)


def ouvert(cles, epais=9, gonfle=9, seg=30, de=9.0, a=26.0):
    """Le même tronc, ouvert devant : l'étoffe a une épaisseur. `de` et `a` : l'ouverture, au cou et en bas, en degrés."""
    rangs = []
    cles = adoucir(cles, .2)
    for k, c in enumerate(cles):
        f = math.radians(a + (de - a) * k / (len(cles) - 1))
        t = np.linspace(math.pi / 2 + f, math.pi / 2 + 2 * math.pi - f, seg)
        dehors = anneau(sym(c[0] + gonfle, c[1], c[2] + gonfle, c[3], c[4] - gonfle, c[5]), t, 2.6)
        dedans = anneau(sym(c[0] + gonfle - epais, c[1], c[2] + gonfle - epais, c[3], c[4] - gonfle + epais, c[5]), t, 2.6)
        rangs.append(np.vstack([dehors, dedans[::-1]]))
    n = 2 * seg
    v, f = tube(rangs)
    for r in (0, len(rangs) - 1):
        f += [(r * n + j, r * n + j + 1, r * n + n - 2 - j, r * n + n - 1 - j) for j in range(seg - 1)]
    return v, f


MANCHE = [(376, 268, 366, 335, 786, 300, 706, 300), (415, 310, 384, 372, 773, 340, 702, 335), (446, 342, 391, 392, 765, 362, 692, 366), (451, 363, 394, 404, 762, 380, 689, 380), (476, 380, 398, 428, 765, 402, 678, 400),
          (500, 411, 403, 456, 772, 430, 663, 432), (526, 446, 412, 484, 781, 460, 646, 465), (524, 467, 431, 511, 776, 484, 655, 487), (517, 488, 468, 521, 742, 504, 678, 504)]
DROITE = [*MANCHE[:3], (468, 386, 402, 424, 757, 398, 690, 398), (490, 414, 424, 452, 754, 428, 682, 428), (512, 462, 448, 494, 752, 474, 676, 474), (526, 504, 470, 531, 747, 514, 676, 514)]


def manche(cles, gonfle=0.0, seg=16):
    rangs = []
    for c in adoucir(cles, .14):
        r = anneau(c, tour(seg), 2.2)
        m = r.mean(0)
        rangs.append(m + (r - m) * (1 + gonfle))
    return tube(rangs, (False, False))


def membre(pts, rayons, seg=10, bouts=(False, False)):
    """Un bras ou une jambe, nu."""
    c = courbe(pts, 3)
    r = np.interp(np.linspace(0, 1, len(c)), np.linspace(0, 1, len(rayons)), rayons)
    return meche(c, r, r, (0, 1, 0), seg, bouts[0])


BRAS = lambda: membre([(396, 742, 316), (424, 728, 364), (455, 712, 412), (482, 711, 470), (507, 710, 528)], [21, 21, 18.5, 17.5, 13], 11)


def bande(y, rayon, haut, epais=6, seg=22, creux=8, centre=762):
    """Un col autour du cou, plus bas devant."""
    rangs = []
    for r, dy in ((rayon, 0), (rayon - 1, -haut), (rayon - epais, -haut), (rayon - epais, 0)):
        a = tour(seg)
        rangs.append(np.stack([310 + r * np.cos(a), centre + r * 1.06 * np.sin(a), y + dy + creux * np.clip(np.sin(a), -.4, 1)], -1))
    return tube([*rangs, rangs[0]])


def plis(bt, bm):
    """Les plis dessinés sur un haut : sous la poitrine, aux aisselles, au coude."""
    encre = [poser(trait([(262, 474), (300, 463), (352, 450)], 3.2), "face", bt, 1.3, 7), poser(trait([(1153, 448), (1185, 416), (1243, 389)], 3), "dos", bt, 1.3, 7)]
    if bm:
        encre += [double(poser(trait([(406, 348), (428, 357), (450, 365)], 3.4, (True, False)), "face", bm, 1.3, 7)), double(poser(trait([(704, 327), (722, 304), (742, 292), (757, 308), (771, 335)], 2.6), "profil", bm, 1.3, 7)),
                  double(poser(trait([(456, 510), (466, 492), (480, 479), (497, 472)], 2.6, (False, True)), "face", bm, 1.3, 7))]
    ombre = [poser([(262, 476), (300, 464), (350, 450), (367, 461), (322, 472), (285, 478)], "face", bt, 1, 8), poser([(1180, 478), (1225, 455), (1248, 456), (1236, 466), (1205, 474)], "dos", bt, 1, 8)]
    return fusion(*encre), fusion(*ombre)


def hauts(piece):
    def haut(nom, corps_, manches, matiere="Haut", dessins=True, poids="torse", angle=60, sorte="haut"):
        piece(f"Torse_{nom}", corps_, matiere, poids, nom, angle=angle, alleger=1000)
        supports = [f"Torse_{nom}"]
        if manches is not None:
            piece(f"Manches_{nom}", double(manches), matiere, "bras", nom, angle=angle, alleger=700)
            supports.append(f"Manches_{nom}")
        bt, bm = bvh(corps_), bvh(manches) if manches is not None else None
        if dessins:
            encre, ombre = plis(bt, bm)
            piece(f"Dessin_{nom}_encre", encre, "Trait", "haut", nom, dessin=True, support=supports)
            piece(f"Dessin_{nom}_ombre", ombre, matiere + "Ombre", "haut", nom, dessin=True, support=supports)
        return bt, bm, supports

    # Le sweat, avec sa poche et sa capuche dans le dos.
    bord = lambda: tube([anneau(c, tour(28), 2.6) for c in adoucir([sym(86, 510, 844, 498, 706, 502), sym(93, 516, 853, 503, 698, 507), sym(93, 493, 854, 483, 698, 479), sym(86, 490, 846, 480, 706, 476)], .1)])
    poignet = lambda: tube([anneau(c, tour(16), 2.6) for c in adoucir([(512, 490, 473, 516, 736, 503, 684, 503), (519, 489, 469, 522, 742, 506, 677, 506), (529, 512, 482, 541, 743, 527, 677, 527), (521, 511, 487, 532, 734, 522, 686, 522), (512, 498, 480, 518, 730, 508, 690, 508)], .1)])
    for nom in ("sweat", "pull"):
        bt, _, s = haut(nom, tronc(BOUFFANT), manche(MANCHE))
        piece(f"Bord_{nom}", bord(), "Haut", "torse", nom, angle=60)
        piece(f"Poignets_{nom}", double(poignet()), "Haut", "bras", nom)
        if nom == "sweat":
            poche = [(310, 407), (364, 406), (378, 436), (394, 459), (381, 487)]
            piece("Dessin_poche", double(poser(trait(poche, 3.4, (False, False), False), "face", bt, 1.4, 7)), "Trait", "haut", nom, dessin=True, support=s)
        else:
            piece("Col_pull", bande(290, 41, 30), "Haut", "torse", nom, angle=60)
            piece("Rayures", fusion(*[poser([(x, y0), (x + 24, y0), (x + 24, y0 + 18), (x, y0 + 18)], v, bt, 1.2, 9) for v, xs in (("face", range(228, 392, 24)), ("dos", range(1147, 1311, 24))) for x in xs for y0 in (352, 392, 432)]), "Dessous", "haut", nom, dessin=True, support=s)
    # La capuche du premier, sur les épaules ou sur la tête.
    garde = pieces.PIECES
    pieces.PIECES = []
    pieces.capuche_baissee()
    pieces.capuche_mise()
    for q in pieces.PIECES:
        baissee = "sans_capuche" in q["formes"]
        q["formes"] = "capuche_baissee" if baissee else "capuche"
        q["matiere"] = {"Hoodie": "Haut", "HoodieOmbre": "HautOmbre"}.get(q["matiere"], q["matiere"])
        q["alleger"] = {"Capuche": 1500, "Capuche_baissee": 1300, "Capuche_col": 700, "Couture_capuche": 200, "Couture_capuche_baissee": 200}.get(q["nom"], 0)
        if q["dessin"]:
            q["support"] = ["Capuche_baissee" if baissee else "Capuche"]
        if q["nom"] in ("Capuche", "Capuche_col", "Capuche_interieur", "Capuche_baissee", "Capuche_baissee_interieur") or q["nom"].startswith(("Dessin_capuche", "Couture")):
            piece(**{k: x for k, x in q.items() if k != "piece"}, p=q["piece"])
    pieces.PIECES = garde

    # Le t-shirt : des manches courtes, les bras nus.
    courte = [*MANCHE[:3], (462, 366, 396, 412, 768, 384, 684, 384), (478, 396, 408, 440, 770, 410, 680, 410)]
    bt, _, s = haut("tshirt", tronc(droit(524)), manche(courte, .02), dessins=False)
    piece("Bras_nus", double(BRAS()), "Peau", "bras_nus", "bras_nus", angle=80)
    piece("Col_tshirt", bande(286, 40, 9), "Haut", "torse", "tshirt", angle=60)
    piece("Dessin_tshirt", fusion(poser(trait([(262, 494), (300, 482), (352, 470)], 3), "face", bt, 1.3, 7), poser(trait([(1160, 470), (1190, 440), (1240, 416)], 2.8), "dos", bt, 1.3, 7), poser(trait([(372, 372), (356, 396), (352, 420)], 2.6), "face", bt, 1.3, 7)), "Trait", "haut", "tshirt", dessin=True, support=s)
    from shapely.geometry import Point, Polygon
    rond = disque(310, 384, 27, n=24)
    motifs = {"motif_rond": rond.difference(disque(310, 384, 15, n=20)), "motif_eclair": Polygon([(322, 350), (286, 392), (308, 392), (298, 424), (336, 378), (314, 378)]),
              "motif_etoile": Polygon([(310 + (30 if k % 2 == 0 else 12.5) * math.sin(k * math.pi / 5), 386 - (30 if k % 2 == 0 else 12.5) * math.cos(k * math.pi / 5)) for k in range(10)])}
    for nom, forme in motifs.items():
        piece(f"Dessin_{nom}", poser(forme, "face", bt, 1.4, 6), "Dessous", "haut", nom, dessin=True, support=s)

    # Une veste ouverte, sur le t-shirt. Le manteau est la même, qui descend aux genoux.
    piece("Chemise", tronc(droit(514), gonfle=-3), "Dessous", "torse", "chemise", angle=60)
    piece("Col_chemise", bande(286, 39, 10), "Dessous", "torse", "chemise", angle=60)
    long = [(126, 716, 880, 708, 664, 712), (112, 610, 866, 604, 676, 606), (100, 520, 856, 514, 690, 516), *droit(500)[1:]]
    for nom, cles in (("veste", droit(530)), ("manteau", long)):
        c = ouvert(cles)
        bt, _, s = haut(nom, c, manche(DROITE, .07), poids="torse" if nom == "veste" else "manteau")
        revers = [(300 - 58, 268), (290, 276), (294, 300), (283, 352), (248, 306), (258, 296), (240, 286)]
        g = poser(revers, "face", bt, 2, 6, bombe=4, rayon=6)
        piece(f"Revers_{nom}", fusion(g, miroir(g)), "Haut", "torse", nom, angle=50)
        col = [np.array([310 + r * math.sin(t), 760 + r * 1.02 * math.cos(t), y]) for t in (0,) for r, y in ((0, 0),)]
        del col
        piece(f"Col_{nom}", tube([np.array([(310 + r * math.sin(t), 760 + r * math.cos(t), y + 9 * math.cos(t)) for t in np.linspace(math.radians(38), math.radians(322), 20)]) for r, y in ((48, 288), (53, 258), (59, 256), (76, 292), (70, 298))], (False, False)), "Haut", "torse", nom, angle=50)
        poches = [(256, 462), (240, 476)] if nom == "veste" else [(244, 520), (216, 540)]
        p = poser(trait([*poches], 4, (False, False), False), "face", bt, 1.4, 6)
        piece(f"Dessin_{nom}_poches", fusion(p, miroir(p)), "Trait", "haut", nom, dessin=True, support=s)

    # La doudoune : des boudins, fermée jusqu'au menton.
    def boudins(cles, bourrelets, creux):
        """Resserre l'étoffe à chaque couture."""
        c = np.array(cles, float)
        t = np.linspace(0, len(c) - 1, bourrelets * 4 + 1)
        r = np.stack([np.interp(t, np.arange(len(c)), c[:, k]) for k in range(c.shape[1])], -1)
        return r, creux * np.abs(np.sin(np.linspace(0, bourrelets * math.pi, len(r)))) ** .6
    r, g = boudins([(94, 520, 850, 512, 696, 514), (98, 452, 856, 448, 690, 450), (90, 390, 846, 388, 688, 390), (80, 330, 834, 330, 692, 328), (76, 298, 823, 302, 699, 300)], 4, 13)
    torse = tube([anneau(sym(c[0] + e, c[1], c[2] + e, c[3], c[4] - e, c[5]), tour(26), 2.5) for c, e in zip(r, g)] + [anneau(sym(*c), tour(26), 2.4) for c in BOUFFANT[7:]])
    c = np.array(DROITE, float)
    t = np.linspace(0, len(c) - 1, 21)
    m = [anneau([np.interp(q, np.arange(len(c)), c[:, k]) for k in range(8)], tour(14), 2.2) for q in t]
    m = tube([q.mean(0) + (q - q.mean(0)) * (.98 + .2 * abs(math.sin(k * math.pi / 4)) ** .6) for k, q in enumerate(m)])
    bt, _, s = haut("doudoune", torse, m, dessins=False, angle=70)
    piece("Col_doudoune", bande(292, 50, 32, 11, creux=4), "Haut", "torse", "doudoune", angle=70)
    piece("Dessin_zip", poser(trait([(310, 286), (310, 516)], 4, (False, False), False), "face", bt, 1.6, 8), "Trait", "haut", "doudoune", dessin=True, support=s)


def jambes_de(cles_hautes, cles, seg=18, entre=8):
    """Un pantalon plus simple que celui du premier : un bassin, deux jambes. Même façon de le tenir au squelette."""
    a = np.linspace(math.pi / 2, -math.pi / 2, seg // 2 + 1)
    haut = []
    for c in cles_hautes:
        arc = anneau(sym(*c), a, 2.5)
        t = np.linspace(0, 1, entre + 1)[1:-1, None]
        fond = arc[-1] * (1 - t) + arc[0] * t
        fond[:, 2] += 12 * np.sin(np.pi * t[:, 0])
        haut.append(np.vstack([arc, fond]))
    b = np.concatenate([np.linspace(2.3, -2.3, seg // 2 + 1), np.linspace(-2.3, 2.3 - 2 * math.pi, entre + 1)[1:-1]])
    bas = [anneau(c, b, 2.3) for c in cles]
    for r in bas:
        r[:, 0] = np.maximum(r[:, 0], AXE + .8)
    v, n = np.concatenate([*haut, *bas]), seg // 2 + entre
    f = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(len(haut) + len(bas) - 1) for j in range(n) if not (k < len(haut) - 1 and j >= seg // 2)]
    return double((v, f))


TAILLE = [(88, 508, 840, 508, 704, 508), (95, 548, 842, 546, 701, 548), (106, 590, 845, 594, 696, 600), (112, 622, 845, 618, 690, 626), (115, 646, 844, 636, 690, 646)]


def jambe(y, dehors, dedans, devant, derriere):
    return dehors, y, dedans, y, devant, y, derriere, y


def bas(piece):
    ample = double(corps.pantalon())
    piece("Pantalon_ample", ample, "Bas", "jambes", "ample", souder=True, alleger=2000)
    b = bvh(ample)
    from pieces import Polygon  # noqa: F401
    plis = [("face", [(424, 811), (448, 815), (475, 799), (461, 850), (441, 831)]), ("face", [(312, 838), (324, 847), (346, 838), (378, 821), (389, 823), (399, 830), (380, 829), (355, 848), (331, 868)]),
            ("face", [(321, 917), (352, 905), (386, 884), (409, 878), (380, 897), (356, 915), (342, 931)]), ("profil", [(716, 741), (690, 755), (669, 773), (666, 803), (690, 776)]),
            ("profil", [(681, 849), (716, 858), (752, 846), (792, 829), (792, 839), (752, 856), (715, 866)]), ("dos", [(1243, 843), (1290, 812), (1317, 812), (1321, 836), (1300, 842), (1262, 839)])]
    piece("Dessin_ample_plis", double(fusion(*[poser(p, v, b, 2.2, 7) for v, p in plis])), "BasOmbre", "bas", "ample", dessin=True, support=["Pantalon_ample"])
    couture = [("profil", [(771, 548), (757, 620), (745, 680), (740, 718), (715, 745), (668, 805)], 2.6), ("profil", [(803, 548), (797, 575), (784, 596), (760, 611)], 3)]
    piece("Dessin_ample_encre", double(fusion(*[poser(trait(l, w, (False, True)), v, b, 1.3, 7) for v, l, w in couture])), "Trait", "bas", "ample", dessin=True, support=["Pantalon_ample"])

    formes = {"droit": [jambe(684, 432, 312, 842, 690), jambe(724, 436, 326, 834, 692), jambe(766, 440, 340, 820, 688), jambe(820, 444, 346, 806, 678), jambe(880, 448, 348, 800, 666), jambe(930, 452, 350, 806, 660), jambe(944, 451, 351, 806, 660), jambe(936, 442, 360, 796, 670)],
              "fusele": [jambe(684, 428, 312, 838, 694), jambe(724, 430, 330, 826, 700), jambe(766, 430, 350, 808, 696), jambe(824, 434, 362, 792, 682), jambe(880, 434, 368, 780, 684), jambe(920, 432, 372, 780, 692), jambe(910, 424, 380, 772, 700)],
              "short": [jambe(684, 434, 313, 843, 688), jambe(720, 442, 322, 838, 684), jambe(752, 448, 328, 836, 680), jambe(764, 449, 329, 836, 679), jambe(756, 440, 338, 826, 690)]}
    for nom, cles in formes.items():
        p = jambes_de(TAILLE, cles)
        piece(f"Pantalon_{nom}", p, "Bas", "jambes_droites", nom, souder=True, angle=60)
        b = bvh(p)
        l = [("profil", [(771, 520), (762, 600), (758, 680), (754, 740)], 2.6), ("face", [(338, 524), (346, 562), (384, 580)], 2.8), ("face", [(340, 668), (366, 682), (398, 684)], 2.8)]
        if nom != "short":
            l += [("face", [(366, 760), (392, 772), (424, 764)], 2.8), ("face", [(362, 884), (392, 896), (430, 884)], 2.6), ("dos", [(1290, 776), (1316, 786), (1344, 774)], 2.8)]
        piece(f"Dessin_{nom}", fusion(double(fusion(*[poser(trait(q, w), v, b, 1.3, 7) for v, q, w in l])), poser(trait([(310, 512), (310, 640)], 2.6, (False, True), False), "face", b, 1.3, 7)), "Trait", "bas", nom, dessin=True, support=[f"Pantalon_{nom}"])

    nue = membre([(366, 768, 600), (386, 764, 690), (398, 760, 765), (401, 744, 850), (402, 742, 958)], [41, 37, 30.5, 28.5, 20], 14)
    piece("Jambes_nues", double(nue), "Peau", "jambes_droites", "jambes_nues", angle=80)
    piece("Collants", double(membre([(366, 768, 600), (386, 764, 690), (398, 760, 765), (401, 744, 850), (402, 742, 958)], [42, 38, 31.5, 29.5, 21], 14)), "Collant", "jambes_droites", "collants", angle=80)
    piece("Chaussettes", double(membre([(401, 744, 862), (402, 742, 910), (402, 742, 958)], [32, 28, 26], 12, (True, True))), "Dessous", "jambes_droites", "chaussettes", angle=60)

    # Les jupes : des plis creux tout autour.
    def jupe(cles, plis_, creux):
        a = tour(plis_ * 2)
        rangs = []
        for k, c in enumerate(cles):
            r = anneau(sym(*c), a, 2.4)
            m = r.mean(0)
            r[:, :2] = m[:2] + (r[:, :2] - m[:2]) * (1 - creux * k / (len(cles) - 1) * (np.arange(len(a)) % 2))[:, None]
            rangs.append(r)
        fin = rangs[-1].copy()
        m = fin.mean(0)
        fin[:, :2] = m[:2] + (fin[:, :2] - m[:2]) * .95
        fin[:, 2] -= 5
        return tube([*rangs, fin])
    piece("Jupe_plissee", jupe([(86, 500, 838, 498, 706, 500), (100, 556, 850, 554, 694, 556), (122, 632, 868, 630, 672, 632), (138, 706, 884, 704, 654, 706)], 17, .1), "Bas", "jupe", "jupe", angle=24)
    longue = tube([anneau(sym(*c), tour(26), 2.3) for c in ((86, 500, 838, 498, 706, 500), (104, 560, 852, 558, 690, 560), (118, 660, 862, 660, 676, 660), (126, 770, 866, 770, 664, 770), (136, 868, 868, 868, 652, 868), (128, 866, 860, 866, 660, 866))])
    piece("Jupe_longue", longue, "Bas", "jupe", "jupe_longue", angle=60)
    b = bvh(longue)
    piece("Dessin_jupe_longue", fusion(*[poser(trait(l, 3, (True, True)), v, b, 1.4, 7) for v, l in (("face", [(262, 640), (250, 750), (244, 852)]), ("face", [(340, 600), (356, 730), (352, 850)]), ("dos", [(1190, 620), (1180, 740), (1176, 850)]), ("dos", [(1262, 660), (1276, 760), (1284, 856)]), ("profil", [(760, 620), (752, 740), (756, 850)]))]), "Trait", "bas", "jupe_longue", dessin=True, support=["Jupe_longue"])
    piece("Ceinture", tube([anneau(c, tour(28), 2.5) for c in (sym(91, 506, 843, 500, 702, 504), sym(97, 510, 850, 502, 696, 506), sym(98, 534, 850, 527, 695, 531), sym(92, 536, 843, 530, 702, 534))]), "Cuir", "bassin", "ceinture", angle=40)
    piece("Boucle", poser(disque(310, 516, 15, 11, 4).buffer(2), "face", bvh(corps.ceinture()), 3, 8, bombe=5, rayon=4), "Metal", "bassin", "ceinture", angle=40)


def chaussures(piece):
    tige, semelle = corps.basket(), corps.semelle()
    b = bvh(tige)
    piece("Chaussures", double(tige), "Chaussure", "pieds", angle=60, alleger=900)
    piece("Semelles", double(semelle), "Semelle", "pieds", alleger=520)
    bouts = [("face", [(350, 975), (356, 962), (368, 952), (402, 948), (436, 952), (448, 962), (453, 975)], 2.6)]
    for v in ("profil", "interieur"):
        bouts += [(v, [(778, 978), (794, 960), (811, 949), (838, 952), (858, 949)], 2.6), (v, [(784, 902), (786, 918), (798, 936), (812, 942)], 2.6)]
    piece("Dessin_chaussures", double(fusion(*[poser(trait(p, w, (False, False)), v, b, 1, 6) for v, p, w in bouts])), "Trait", "pieds", dessin=True)
    lacets = []
    for d in (811, 826, 842):
        c = np.array([(402 + x, d + 1.5 * abs(x / 29) ** 3, b.ray_cast((402 + x, d, 0), (0, 0, 1))[0][2] - 3) for x in np.linspace(-28, 28, 7)])
        lacets.append(meche(c, 5.5, 4.4, (0, 0, -1), 6))
    piece("Lacets", double(fusion(*lacets)), "Semelle", "pieds", "lacets", angle=70, alleger=260)
    botte = tube([anneau((402 + r, y, 402 - r, y, 745 + r * 1.12, y, 742 - r * 1.1, y), tour(14), 2.2) for r, y in ((40, 922), (39, 880), (43, 846), (45, 832), (39, 834))])
    piece("Tiges", double(botte), "Chaussure", "jambes_droites", "bottes", angle=60)


def accessoires(piece):
    # Une écharpe : un anneau, et un pan qui tombe.
    a = tour(22)
    tours = []
    for t in np.linspace(0, 2 * math.pi, 11)[:-1]:
        r = 50 + 17 * math.cos(t)
        tours.append(np.stack([310 + r * 1.08 * np.cos(a), 763 + r * 1.08 * np.sin(a), 276 + 24 * math.sin(t) + 10 * np.sin(a) + 3 * np.sin(a * 3)], -1))
    piece("Echarpe", tube([*tours, tours[0]]), "Accent", "torse", "echarpe", angle=70)
    c = courbe([(340, 826, 280), (352, 848, 312), (354, 858, 360), (352, 872, 416)], 4)
    piece("Pan_echarpe", meche(c, np.linspace(17, 23, len(c)), 6.5, (0, 1, 0), 8), "Accent", "torse", "echarpe", angle=60)
    # Un sac à dos, ses bretelles posées sur la poitrine.
    cles = [(48, 470, 0, 0, 0, 0)]
    del cles
    sac = tube([anneau((310 + w, y, 310 - w, y, 712, y, 712 - p, y), tour(18), 3.2) for w, y, p in ((30, 288, 26), (58, 296, 52), (66, 330, 72), (70, 400, 84), (70, 452, 82), (60, 470, 62), (30, 476, 40))], (True, True))
    piece("Sac", sac, "Accent", "torse", "sac", angle=50)
    poche = tube([anneau((310 + w, y, 310 - w, y, 650, y, 632 - p, y), tour(14), 3.2) for w, y, p in ((36, 384, 6), (48, 392, 18), (50, 440, 20), (40, 452, 8))], (True, True))
    piece("Poche_sac", poche, "Accent", "torse", "sac", angle=50)
    s = np.linspace(0, 1, 12)
    bretelle = courbe([(352, 700, 304), (356, 742, 254), (362, 800, 272), (368, 846, 330), (380, 838, 392), (396, 770, 430)], 4)
    piece("Bretelles", double(meche(bretelle, 10, 5, bretelle - np.array([310, 765, 380]), 6)), "Cuir", "torse", "sac", angle=50)
    # Une sacoche à la hanche, sa sangle en travers.
    sangle = [anneau(sym(97, 0, 868, 0, 680, 0), tour(30), 2.6)[:, :2]]
    p = sangle[0]
    y = 392 + (p[:, 0] - 310) * 1.12
    boucle = np.column_stack([p, y])
    ouvre = .55 + .45 * np.clip((y - 290) / 130, 0, 1)
    boucle[:, 0] = 310 + (boucle[:, 0] - 310) * ouvre
    boucle[:, 1] = 768 + (boucle[:, 1] - 768) * (.8 + .2 * ouvre)
    piece("Sangle", meche(np.vstack([boucle, boucle[:2]]), 7, 4, np.vstack([boucle, boucle[:2]]) - np.array([310, 768, 400]), 6), "Cuir", "torse", "sacoche", angle=50)
    sacoche = tube([anneau((x1, y1, x0, y1, 822, y1, 726, y1), tour(16), 4) for x0, x1, y1 in ((412, 430, 498), (406, 442, 506), (406, 446, 566), (412, 440, 576))], (True, True))
    piece("Sacoche", sacoche, "Cuir", "bassin", "sacoche", angle=40)
    # Un téléphone dans la main gauche.
    tel = lambda e, h: tube([np.array([(533 + e * dx, d, 560 + dy) for dx, dy in ((-3, -h), (3, -h), (3, h), (-3, h))]) for d in (724, 727)], (True, True))
    del tel
    g = [(545, 724, 548), (521, 731, 548), (524, 731, 602), (548, 724, 602)]
    g = np.array(g, float)
    n = np.cross(g[1] - g[0], g[3] - g[0])
    n = n / np.linalg.norm(n)
    n *= np.sign(n[1])
    plaque = lambda e, un, deux: tube([g.mean(0) + (g - g.mean(0)) * e + n * h for h in (un, deux)], (True, True))
    piece("Telephone", plaque(1, 0, 6), "Monture", "main", "telephone", angle=30)
    piece("Ecran", plaque(.86, 5.5, 6.8), "Ecran", "main", "telephone", angle=30)


def tout(piece):
    hauts(piece)
    bas(piece)
    chaussures(piece)
    accessoires(piece)
    piece("Mains", double(corps.main()), "Peau", "mains", angle=70, alleger=720)
