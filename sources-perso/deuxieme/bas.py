"""Le bas de sa tenue : la ceinture, le short, les deux pans orange, les cuisses nues, le pantalon ouvert et les chaussures."""
import math

import numpy as np
from outils import disque, double, fusion, poser, trait
from scipy.interpolate import PchipInterpolator
from shapely.geometry import Polygon, box

from construire_corps import superellipse, sym
from formes import Etoffe, anneau, bvh, contour, courbe, degre, lisse, tour, tube
from mesures import DOS, E, FACE, corps as buste, face, haut, pied as cheville
from veste import boule

ECART = 11                                          # ses jambes dessinées, ramenées sur celles du squelette


def gauche(pts, plus=0.0):
    """La jambe à gauche du dessin de face est sa droite : on la modèle à gauche, le miroir fait l'autre."""
    return [(310 + (FACE - x) * E + plus, float(haut(y))) for x, y in pts]


def de_dos(pts, plus=0.0):
    """À gauche du dessin de dos, c'est son côté gauche. L'outil attend le repère de dos du premier perso."""
    return [(1229 + (x - DOS) * E - plus, float(haut(y))) for x, y in pts]


def de_profil(pts, sens=buste):
    return [(float(sens(d)), float(haut(y))) for d, y in pts]


def creux(vue, e, ligne, ombre, l=3.0, h=1.4):
    """Un pli du tissu : son trait, et l'ombre qu'il porte."""
    return e.poser(trait(ligne, l), vue, h + .5, 5), e.poser(contour(ombre), vue, h, 5)


# ------------------------------------------------------------------ la ceinture
def ceinture():
    dehors = [sym(80, 490, 836, 486.6, 706, 487), sym(82.4, 492.6, 838.4, 488.6, 703.4, 489), sym(91, 509, 842, 503, 699, 503.6), sym(100, 525.6, 844.6, 516.6, 694.6, 517), sym(99.6, 528.6, 844, 519.4, 695, 520)]
    dedans = [sym(94, 528, 838, 518, 701, 518.6), sym(82, 512, 830, 508, 708, 508)]
    d = [anneau(c, tour(64), 2.5) for c in lisse(dehors, 14)]
    return d, tube(d + [anneau(c, tour(64), 2.5) for c in dedans])


def orner_la_ceinture(piece, d, b):
    """Une bride menthe part de devant, passe sur la hanche et finit en pointe dans le dos. Au-dessus d'elle, un pan orange."""
    e, bb = Etoffe(d), bvh(b)
    devant = lambda pts: e.lire(gauche(pts), "face")
    derriere = lambda pts: e.lire(de_dos(pts), "dos") - ((1, 0) if e.lire(de_dos(pts[:1]), "dos")[0, 0] > .5 else (0, 0))
    dessous = np.vstack([devant([(240, 508), (226, 520)]), [(0, .8)], derriere([(1112.6, 521)])])
    pointe = derriere([(1122.6, 508.8), (1118, 504), (1113.2, 507.4)])
    dessus = np.vstack([[(0, .46)], devant([(217.4, 507.4), (229, 500), (241, 491)])])
    menthe = np.vstack([devant([(241, 491), (255, 489.6), (252.6, 497)]), dessous, pointe, dessus[:-1]])
    orange = np.vstack([dessus[::-1], pointe[::-1][:2], derriere([(1122.6, 508.8), (1130, 499), (1139, 489.4)]), [(0, .06)]])
    piece("Dessin2_ceinture_bord", double(fusion(e.decoupe(orange, 1.2, 4, 1.7), e.decoupe(menthe, 1.2, 4, 1.7))), "Trait", "bassin", dessin=True)
    piece("Dessin2_ceinture_orange", double(e.decoupe(orange, 1.6, 4)), "Orange", "bassin", dessin=True)
    piece("Dessin2_ceinture_menthe_bord", double(e.decoupe(menthe, 1.8, 4, 1.7)), "Trait", "bassin", dessin=True)
    piece("Dessin2_ceinture_menthe", double(e.decoupe(menthe, 2.1, 4)), "Menthe", "bassin", dessin=True)
    piece("Dessin2_ceinture_ligne", double(poser(trait(gauche([(258, 503), (251, 508), (243, 514)]), 2, (True, True)), "face", bb, 1.4, 4)), "Trait", "bassin", dessin=True)
    rivets = []
    for q in ((259.6, 495.4), (236.6, 515)):
        x, y = gauche([q])[0]
        lieu, n, *_ = bb.ray_cast((x, 2000, y), (0, -1, 0))
        n = np.array(n) * (1 if n[1] > 0 else -1)
        rivets.append(boule(np.array(lieu) + n * 1.4, 5.7, n, .7))
    piece("Rivets2", double(fusion(*rivets)), "Orange", "bassin", angle=80)


# ------------------------------------------------------------------ le short et les cuisses
def short():
    demi, entre = 22, 9                             # segments du demi-bassin, segments de l'entrejambe
    a = np.linspace(math.pi / 2, -math.pi / 2, demi + 1)
    bassin = [sym(80, 500, 832, 500, 706, 500), sym(86, 526, 836, 522, 700, 524), sym(89, 552, 837, 550, 696, 552), sym(90.4, 572, 837, 570, 694, 574), sym(90.6, 582, 836.6, 580, 693.4, 586)]
    rangs = []
    bassin = lisse(bassin, 12)
    for k, cle in enumerate(bassin):
        arc = anneau(cle, a, 2.5 + .4 * k / (len(bassin) - 1))
        t = np.linspace(0, 1, entre + 1)[1:-1, None]
        fond = arc[-1] * (1 - t) + arc[0] * t
        fond[:, 2] += 9 * np.sin(np.pi * t[:, 0])
        rangs.append(np.vstack([arc, fond]))
    jambe = [(400.6, 582, 311, 588, 836.6, 580, 693.4, 586), (401, 592, 313.6, 594, 837, 590, 693, 597), (401, 601, 316, 601, 837.6, 597, 692.6, 606), (400.6, 609, 317.6, 607.4, 837.6, 602.6, 692.6, 614.6), (398, 610.4, 320, 608.6, 834.6, 604, 695.6, 616), (394, 606, 324, 604, 829, 599, 701, 611)]
    b = np.concatenate([np.linspace(math.pi / 2, -math.pi / 2, demi + 1), np.linspace(-math.pi / 2, math.pi / 2 - 2 * math.pi, entre + 1)[1:-1]])
    n = demi + entre
    r2 = [anneau(c, b, 2.3) for c in [*lisse(jambe[:4], 10)[1:], *jambe[4:]]]
    for q in r2:
        q[:, 0] = np.maximum(q[:, 0], 310.8)
    for q, t in zip(r2, np.linspace(.12, 1, 9)):    # du bassin à la jambe, en douceur
        q[:, :2] = rangs[-1][:, :2] * (1 - degre(t, 0, 1)) + q[:, :2] * degre(t, 0, 1)
    rangs += r2
    v = np.concatenate(rangs)
    nb = len(bassin)
    f = [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(len(rangs) - 1) for j in range(n) if not (k < nb - 1 and j >= demi)]
    return (v, f), r2[:9]


def cuisse():
    cles = [(396, 578, 322, 580, 816, 576, 708, 580), (399, 612, 319, 612, 817, 608, 705, 614), (403, 640, 323, 640, 816, 640, 704, 640), (405, 666, 329, 666, 814, 666, 706, 666), (405, 694, 339, 694, 812, 694, 709, 694), (405, 720, 348, 720, 808, 720, 712, 720),
            (408, 748, 358, 748, 801, 748, 714, 748), (414, 780, 366, 780, 793, 780, 712, 780), (420, 830, 372, 830, 778, 830, 704, 830), (422, 876, 376, 876, 768, 876, 714, 876)]
    return tube([anneau(c, tour(32), 2.15) for c in lisse(cles, 26)])


def orner_le_short(piece, s, jambe):
    b, e = bvh(double(s)), Etoffe(jambe)
    ligne = lambda pts, l=2.4, bouts=(True, True): trait(gauche(pts), l, bouts)
    encre = [poser(ligne([(285.6, 521), (285.4, 540), (286.4, 556), (288.4, 570)]), "face", b, 1.2, 4), poser(ligne([(269, 525.6), (277, 524.6), (284, 524.8), (288, 522.6), (286.6, 519)], 2.6), "face", b, 1.2, 4), poser(ligne([(275, 575), (282, 578.4), (290, 580), (296, 580)], 2.6), "face", b, 1.2, 4),
             poser(trait(de_dos([(1144.6, 524.6), (1158, 523.6), (1170, 523), (1182.6, 523)]), 2.6), "dos", b, 1.2, 4), poser(trait(de_dos([(1147, 580), (1162, 582), (1178, 580.6), (1192.6, 577)]), 2.6), "dos", b, 1.2, 4)]
    milieu = [poser(trait(de_dos([(1193.3, 518), (1193.3, 548), (1193.3, 577)]), 2.4, (False, False)), "dos", b, 1.2, 4)]
    piece("Dessin2_short", fusion(double(fusion(*encre)), *milieu), "Trait", "short3", dessin=True)
    poche = Polygon(gauche([(222, 516), (254, 516), (252, 527), (246.6, 546.6), (243, 548.4), (222, 550.6)]))
    ourlet = np.vstack([e.lire(gauche([(237, 587), (239, 589.4), (239.4, 604)]), "face"), e.lire(de_dos([(1128.6, 604), (1128, 589.4), (1126, 587)]), "dos")])
    piece("Dessin2_short_bord", double(fusion(poser(poche.buffer(1.7), "face", b, 1.2, 4), e.decoupe(ourlet, 1.2, 4, 1.7))), "Trait", "short3", dessin=True)
    piece("Dessin2_short_cuir", double(fusion(poser(poche, "face", b, 1.7, 4), e.decoupe(ourlet, 1.7, 4))), "Cuir", "short3", dessin=True)
    piece("Dessin2_short_menthe", double(poser(Polygon(gauche([(229.6, 520), (242.6, 520), (241, 523), (229, 537)])), "face", b, 2.0, 4)), "Menthe", "short3", dessin=True)
    x, y = gauche([(225.6, 577)])[0]
    piece("Dessin2_short_rivet_bord", double(poser(disque(x, y, 5.6, 6), "face", b, 1.4, 4)), "Trait", "short3", dessin=True)
    piece("Dessin2_short_rivet", double(poser(disque(x, y, 3.9, 4.3), "face", b, 1.9, 4)), "Orange", "short3", dessin=True)


# ------------------------------------------------------------------ les pans orange
def par_dessus(G, marge=7.0):
    """Écarte une étoffe de la jambe, juste assez pour qu'elle repose sur le pantalon."""
    A, lieu = toile()
    r = np.empty_like(G)
    for i, j in np.ndindex(*G.shape[:2]):
        x, d, y = G[i, j]
        q = lieu(y, plis=0)[:, :2]
        q = q[np.argsort(A)]
        centre = (q.max(0) + q.min(0)) / 2
        sens = np.unwrap(np.arctan2(*(q - centre).T[::-1]))                  # à quel endroit du tour de jambe elle se trouve
        k = np.interp((math.atan2(d - centre[1], x - centre[0]) - sens[32] + math.pi) % (2 * math.pi) - math.pi + sens[32], sens, np.arange(len(q)))
        lu = lambda t: np.array([np.interp(t, np.arange(len(q)), q[:, c]) for c in (0, 1)])
        le_long = lu(min(k + 1.5, 63)) - lu(max(k - 1.5, 0))
        dehors = np.array([le_long[1], -le_long[0]]) / np.linalg.norm(le_long)
        ecart = (np.array([x, d]) - lu(k)) @ dehors
        r[i, j] = (*(lu(k) + dehors * (marge + 3 * np.logaddexp(0, (ecart - marge) / 3))), y)
    k = degre(G[..., 2:], 526, 572)
    return G * (1 - k) + r * k


def pan():
    """Une étoffe qui pend de la ceinture, sur le devant et le côté de la cuisse. Son bas est coupé en deux longues pointes."""
    # cinq fils, de l'avant vers l'arrière, lus de haut en bas : écart, profondeur, hauteur
    fils = [[(375, 821, 508), (386, 840, 546), (394, 839, 580), (401, 837.5, 610), (404.6, 838, 640), (405, 841, 668), (402, 846.6, 698)],
            [(384, 811, 510), (402, 826, 549), (412, 825.5, 584), (420, 825, 616), (424, 825, 648), (424, 826.5, 680), (420, 828, 712)],
            [(391, 799, 513), (414, 808, 552), (425, 807.6, 588), (433, 807, 620), (438, 806.6, 652), (437, 806, 684), (428, 806, 719)],
            [(396, 784, 515), (422, 786, 554), (434, 782, 590), (443, 777, 622), (447, 772.6, 654), (446, 768, 686), (440, 764, 716)],
            [(398, 770, 516), (426, 760, 556), (438, 751, 592), (446, 743, 624), (450, 736, 656), (450, 729, 688), (448, 722, 718)]]
    par_s = PchipInterpolator(np.linspace(0, 1, 5), np.array(fils, float), axis=0)
    s = np.r_[np.linspace(0, .49, 14), np.linspace(.51, 1, 14)]
    fin = np.interp(s, [0, .23, .41, .49, .51, .645, .82, 1], [1, .73, .62, .56, 1, .8, .64, .5])     # la première pointe, l'entaille, la seconde
    m, n = 21, len(s)
    lire = lambda b: np.r_[np.linspace(0, min(b, .56), 13), np.linspace(min(b, .56), b, 9)[1:]]          # jusqu'à l'entaille, les fils restent alignés
    G = np.array([PchipInterpolator(np.linspace(0, 1, 7), par_s(a), axis=0)(lire(b)) for a, b in zip(s, fin)])
    G = par_dessus(G)
    plein = par_dessus(np.array([PchipInterpolator(np.linspace(0, 1, 7), par_s(a), axis=0)(np.linspace(0, 1, 41)) for a in np.linspace(0, 1, 41)]))
    travers = np.cross(np.gradient(plein, axis=0), np.gradient(plein, axis=1))
    ou = lambda i, b: travers[int(round(s[i] * 40)), int(round(b * 40))]
    no = np.array([[ou(i, b) for b in lire(fin[i])] for i in range(n)])
    no /= np.maximum(1e-9, np.linalg.norm(no, axis=2))[..., None]
    if no[n // 2, 5, 0] < 0:
        no = -no
    dehors, dedans = G + no * 1.1, G - no * 1.1
    # ses deux faces, puis la tranche qui les relie ; au milieu, sous l'entaille, les deux pointes sont séparées
    f = []
    q = lambda i, j, cote: cote * n * m + i * m + j
    fendu = lambda i, j: i == 13 and j >= 12
    for i, j in np.ndindex(n - 1, m - 1):
        if not fendu(i, j):
            f += [(q(i, j, 0), q(i + 1, j, 0), q(i + 1, j + 1, 0), q(i, j + 1, 0)), (q(i, j, 1), q(i, j + 1, 1), q(i + 1, j + 1, 1), q(i + 1, j, 1))]
    bords = [[(0, j) for j in range(m)], [(n - 1, j) for j in range(m)], [(i, m - 1) for i in range(14)], [(i, m - 1) for i in range(14, n)], [(13, j) for j in range(12, m)], [(14, j) for j in range(12, m)]]
    for bord in bords:
        f += [(q(*a, 0), q(*b, 0), q(*b, 1), q(*a, 1)) for a, b in zip(bord, bord[1:])]
    return G, no, (np.vstack([dehors.reshape(-1, 3), dedans.reshape(-1, 3)]), f)


def bande_du_pan(G, no, haut_avant, haut_arriere, large):
    """Une bande en biais, de l'avant vers l'arrière, sur ses deux faces."""
    n, m = G.shape[:2]
    r = []
    for sens in (1, -1):
        v = []
        for i in range(n):
            y0 = haut_avant + (haut_arriere - haut_avant) * i / (n - 1)
            ligne, normale = G[i], no[i]
            for y in np.linspace(y0 - large / 2, y0 + large / 2, 3):
                q = np.array([np.interp(y, ligne[:, 2], ligne[:, k]) for k in range(3)])
                k = np.array([np.interp(y, ligne[:, 2], normale[:, k]) for k in range(3)])
                v.append(q + k * 2.3 * sens)
        v = np.array(v)
        f = []
        for i in range(n - 1):
            for j in range(2):
                a, b, c, d = i * 3 + j, i * 3 + j + 1, (i + 1) * 3 + j + 1, (i + 1) * 3 + j
                f += [(a, b, c), (a, c, d)] if sens < 0 else [(a, c, b), (a, d, c)]
        r.append((v, f))
    return fusion(*r)


# ------------------------------------------------------------------ le pantalon ouvert
def lignes_du_pantalon():
    """Sa silhouette, de face (dehors, dedans) et de profil (devant, derrière), selon la hauteur. Sous le genou, elle est relevée sur le dessin."""
    dehors = [(703, 155), (712, 157), (722, 161.6), (740, 158), (756, 152), (772, 143), (783, 137.4), (793, 141), (801, 146.6), (806, 142.4), (815, 142), (829, 149), (840, 163), (850, 184), (856, 192), (858, 196)]
    dedans = [(713, 279), (735, 289), (756, 294.6), (769, 290), (782, 294), (794, 291), (805, 294), (818, 290), (824, 285.6), (835, 291), (843, 289), (849, 278), (853, 266), (858, 252)]
    devant = [(700, 808), (720, 813), (735, 820), (750, 825), (766, 815.4), (780, 829), (790, 829), (815, 823), (830, 810), (842, 790), (850, 770), (855, 746), (858, 738)]
    derriere = [(697, 664), (728, 645), (745, 635), (758, 631), (772, 635), (795, 645), (810, 631), (820, 627), (830, 628), (843, 640), (853, 660), (858, 668)]
    f = lambda haut_, pts, sens: PchipInterpolator([y for y, _ in haut_] + [float(haut(y)) for y, _ in pts], [v for _, v in haut_] + [sens(v) for _, v in pts])
    # de profil, l'axe de sa jambe dessinée glisse vers l'arrière plus vite que celui du squelette
    axe = lambda y: np.interp(y, [650, 780, 855], [768 - buste(755), 757 - buste(733), 742 - buste(700)])
    de_face = lambda x: 310 + (FACE - x) * E + ECART
    return (f([(516, 405), (550, 411), (585, 421), (620, 435), (655, 450), (690, 463)], dehors, de_face), f([(516, 330), (600, 324), (660, 326), (700, 334)], dedans, de_face),
            f([(516, 834), (580, 834), (640, 828), (690, 824)], devant, lambda d: float(buste(d))), f([(516, 700), (580, 697), (640, 688), (680, 678)], derriere, lambda d: float(buste(d))), axe)


# La hauteur de son bord, tout autour de la jambe : 0 dehors, 90 devant, 180 dedans. Cousu à la ceinture sur la hanche, il descend d'un trait jusqu'au-dessus du genou, devant comme derrière.
BORD = PchipInterpolator(np.radians([-180, -150, -120, -95, -75, -58, -44, -30, 0, 28, 42, 55, 70, 88, 108, 130, 155, 180]), [748, 742, 723, 690, 638, 580, 534, 519, 517, 519, 534, 576, 634, 688, 721, 740, 748, 748])
BAS = float(haut(858))
# La toile pend de la hanche et tombe en longs plis, de dehors vers dedans. Chacun : son chemin autour de la jambe (angle, hauteur), son relief, sa largeur.
DRAPES = [([(16, 596), (38, 654), (66, 714), (98, 764), (132, 782)], 5.5, 20), ([(2, 690), (24, 738), (52, 786), (88, 816), (128, 812)], 6, 18),
          ([(-14, 600), (-40, 666), (-74, 726), (-112, 764), (-150, 770)], 5.5, 20), ([(-4, 706), (-32, 756), (-72, 800), (-118, 816), (-160, 800)], 6, 18)]


def drape(A, y):
    """De combien la toile gonfle à cet endroit : une bosse douce au-dessus de chaque pli, un creux juste dessous."""
    deg = np.degrees(A)
    r = np.zeros(np.broadcast(A, y).shape)
    for chemin, relief, large in DRAPES:
        a = np.array(chemin, float)
        a = a[np.argsort(a[:, 0])]
        s = (y - PchipInterpolator(a[:, 0], a[:, 1])(np.clip(deg, a[0, 0], a[-1, 0]))) / large
        bout = degre(deg, a[0, 0] - 2, a[0, 0] + 44) * degre(deg, a[-1, 0] + 2, a[-1, 0] - 44)
        r += relief * bout * (np.exp(-((s + .55) / .75) ** 2) - .35 * np.exp(-((s - .45) / .4) ** 2))
    return r


def toile():
    """La surface du pantalon : un tour de jambe, pour n'importe quelle hauteur."""
    ox, ix, fd, bd, axe = lignes_du_pantalon()
    a = tour(64)
    A = (a + math.pi) % (2 * math.pi) - math.pi

    def lieu(y, rentre=0.0, plis=1.0):
        y = np.broadcast_to(np.asarray(y, float), (len(a),))
        c, s = superellipse(a, 2.15)
        gonfle = plis * drape(A, y) - rentre
        x0, x1, d0, d1 = ox(y) + gonfle, ix(y) - gonfle * .5, fd(y) + axe(haut_inverse(y)) + gonfle, bd(y) + axe(haut_inverse(y)) - gonfle
        jambe = np.stack([(x0 + x1) / 2 + (x0 - x1) / 2 * c, (d0 + d1) / 2 + (d0 - d1) / 2 * s, y], -1)
        # sur la hanche, elle épouse le short avant de s'en écarter
        c, s = superellipse(np.clip(A, -1.4, 1.4) * .82, 2.5)
        large = np.interp(y, [510, 526, 552, 585, 640], [88, 91.6, 94, 97, 100]) - rentre
        hanche = np.stack([310 + large * c, 766 + (large - 19) * s, y], -1)
        h = degre(y, 640, 548)[:, None]
        return jambe * (1 - h) + hanche * h
    return A, lieu


def pantalon():
    A, lieu = toile()
    rim = BORD(A)
    dehors = [lieu(rim + (BAS - rim) * t) for t in np.linspace(0, 1, 46) ** 1.05]
    revers = [lieu(rim - 1.4, 2), lieu(rim + 1, 4.4), lieu(rim + 9, 7), lieu(rim + 21, 13), lieu(np.minimum(rim + 40, 800), 19, .4), lieu(np.minimum(rim + 70, 812), 24, .2), lieu(np.minimum(rim + 130, 850), 30, 0)]
    dessous = [lieu(np.full(len(A), BAS + 2.4), 5), lieu(np.full(len(A), BAS - 4), 12)]
    return dehors, dehors + dessous, revers


def sur_la_toile(pts):
    """Des points donnés par leur angle autour de la jambe et leur hauteur, dans le repère de l'étoffe."""
    a, y = np.array(pts, float).T
    bord = BORD(np.radians((a + 180) % 360 - 180))
    return np.stack([a / 360, np.clip((y - bord) / (BAS - bord), 0, 1) ** (1 / 1.05)], -1)


def haut_inverse(y):
    return 981 - (1003 - np.asarray(y, float)) / E


def orner_le_pantalon(piece, e):
    t, o = [], []
    # la couture de son bord
    tour_ = np.linspace(-180, 180, 97)
    t.append(e.ruban(sur_la_toile([(a, BORD(math.radians(a)) + 8.5) for a in tour_]), 1.7, 1.5, ferme="tour"))
    # les longs plis qui tombent de la hanche : le trait, puis l'ombre qui se glisse dessous
    for haut_, bas_ in (([(20, 612), (36, 658), (57, 703), (78, 736), (97, 754)], [(76, 750), (55, 725), (36, 684)]), ([(-34, 612), (-48, 664), (-72, 712), (-100, 748), (-128, 766)], [(-98, 764), (-70, 734), (-46, 694)]),
                        ([(-14, 536), (-12, 572), (-16, 606)], [(-9, 590), (-8, 560)]), ([(-28, 556), (-27, 590), (-33, 628), (-44, 664)], [(-27, 640), (-21, 604)]),
                        ([(134, 794), (124, 806), (111, 815), (94, 820)], [(108, 808), (122, 798)]), ([(-138, 776), (-127, 796), (-114, 810), (-100, 818)], [(-110, 804), (-124, 787)])):
        l = courbe(haut_, 8)
        t.append(e.ruban(sur_la_toile(l), 3.0, 1.9, effile=(True, True)))
        o.append(e.decoupe(sur_la_toile(np.vstack([l, courbe([haut_[-1], *bas_, haut_[0]], 8)[1:-1]])), 1.4, 5))
    f = lambda pts: gauche(pts, ECART)
    axe = lignes_du_pantalon()[4]
    g = lambda pts: [(float(buste(d)) + float(axe(y)), float(haut(y))) for d, y in pts]
    for vue, ligne, ombre in (
        ("face", f([(161, 721), (169, 738), (177, 757), (182.6, 776), (185.6, 795), (186.6, 811)]), f([(161, 721), (170, 740), (177.4, 757), (182.6, 776), (185.8, 797), (187, 814), (182, 807), (175, 788), (166, 769), (154.6, 754), (158, 742)])),
        ("face", f([(153, 807), (160, 815), (167, 823), (181, 823), (196, 819), (209, 812.6), (219, 807.6), (226, 806.6), (234, 809.4), (244, 815), (256, 821), (266, 824.8), (277, 825)]),
         f([(158, 812), (167, 823), (181, 823), (196, 819), (209, 812.6), (219, 807.6), (226, 806.6), (234, 809.4), (244, 815), (256, 821), (268, 825.6), (252, 825.4), (240, 820.6), (226, 814.6), (212, 819), (198, 827), (182, 830.4), (168, 828)])),
        ("face", f([(194.6, 854), (198, 845.6), (204, 840), (216, 839), (235, 841), (252, 842.6), (257.6, 847), (260.6, 852.6)]), f([(194, 854), (198, 845), (204, 839.6), (216, 838.6), (235, 840.6), (252, 842), (258, 847), (252, 845.6), (234, 843.8), (216, 842), (206, 843), (201, 847)])),
        ("profil", g([(727, 667), (723, 682), (714.6, 700), (700, 724), (685, 745), (668, 768), (656, 784), (645.6, 796)]), g([(727, 667), (723, 683), (700, 725), (668, 769), (645.6, 797), (649, 780), (660, 758), (675, 735), (692, 712), (712, 688)])),
        ("profil", g([(790, 780), (776, 791.4), (763, 800.6), (751, 804.8), (738, 803.8), (724.6, 800.6)]), g([(790, 779.6), (776, 792), (763, 801), (751, 805), (738, 804), (723, 800), (740, 791), (757, 782), (772, 777), (782, 776)])),
        ("profil", g([(664, 839), (668, 830), (676, 822), (694, 818.8), (711, 817.8), (720, 822), (728, 830), (735.6, 839)]), g([(664, 840), (668, 830), (676, 821.6), (694, 818.4), (711, 817.4), (720, 821.6), (728, 829.6), (738, 842), (722, 838), (704, 832), (686, 831), (673, 834)])),
        ("dos", de_dos([(1058, 721), (1066, 738), (1074, 757), (1080, 776), (1083, 797)], ECART), de_dos([(1058, 721), (1067, 740), (1074.6, 757), (1080.4, 777), (1084, 800), (1074, 784), (1064, 768), (1052, 755)], ECART)),
        ("dos", de_dos([(1050, 808), (1060, 818), (1072, 823), (1090, 820), (1108, 812), (1124, 808), (1140, 814), (1158, 822), (1174, 824)], ECART), de_dos([(1056, 814), (1072, 823), (1090, 820), (1108, 812), (1124, 808), (1140, 814), (1162, 823.4), (1142, 821), (1124, 815), (1108, 820), (1092, 827.6), (1072, 829)], ECART)),
        ("interieur", g([(772, 786), (758, 793), (742, 794), (722, 786)]), g([(772, 785.4), (758, 793.6), (742, 794.6), (720, 785), (742, 784), (758, 783)])),
        ("interieur", g([(780, 821), (762, 828), (740, 828), (712, 820), (690, 822), (668, 832)]), g([(780, 820.4), (762, 828), (740, 828), (712, 820), (690, 822), (668, 833), (690, 829), (712, 827), (740, 835), (764, 834)])),
    ):
        l, s = creux(vue, e, ligne, ombre)
        t.append(l)
        o.append(s)
    piece("Dessin2_pantalon_plis", double(fusion(*o)), "CharbonOmbre", "pantalon3", dessin=True)
    piece("Dessin2_pantalon", double(fusion(*t)), "Trait", "pantalon3", dessin=True)


def languette():
    """Le petit bout menthe qui dépasse de sous le pan, posé sur la toile."""
    _, lieu = toile()
    rangs = []
    for y in np.linspace(638, 688, 9):
        r = lieu(y)
        r = r[r[:, 0] > 400]
        r = r[np.argsort(r[:, 1])]
        t = (y - 638) / 50
        d = np.linspace(736.5 - 9 * t, 751.5 - 1.5 * t, 6)
        dehors = np.stack([np.interp(d, r[:, 1], r[:, 0]), d, np.full(6, y) + np.linspace(3, 0, 6) * t], -1)
        rangs.append(np.vstack([dehors + (5.6, 0, 0), dehors[::-1] + (2, 0, 0)]))
    return tube(rangs, (True, True))


# ------------------------------------------------------------------ les chaussettes et les chaussures
AXE_PIED = 402


def chaussette():
    a = [(429, 862, 375, 862, 784, 862, 702, 862), (428, 872, 376, 872, 783.6, 872, 701.6, 872), (427.4, 883, 376.6, 883, 776, 882, 703.6, 884), (424, 884.4, 380, 884.4, 772, 883.4, 708, 885.4), (421, 880, 383, 880, 768, 880, 712, 880)]
    b = [(424, 872, 380, 872, 771, 872, 712, 872), (424, 888, 380, 888, 771, 888, 712, 888), (425, 906, 379, 906, 773, 906, 711, 906)]
    return tube([anneau(c, tour(32), 2.3) for c in a]), tube([anneau(c, tour(28), 2.2) for c in b])


def tige():
    """Le haut de la chaussure : il s'ouvre en quatre pointes, se resserre, puis retombe sur le pied comme un petit rabat."""
    a = tour(48)
    ourlet = PchipInterpolator([691, 703, 714, 737, 753, 765, 790, 807], [943, 937.6, 934, 940, 945, 943, 931, 923])

    def rabat(large, avant, arriere, leve):
        q = anneau((401 + large, 0, 401 - large, 0, avant, 0, arriere, 0), a, 2.05)
        q[:, 2] = ourlet(np.clip(q[:, 1], 691, 807)) - leve
        return q
    cles = [(430.4, 920, 372.4, 920, 800.6, 911, 700, 926), (429, 911, 373.4, 911, 799, 907, 701.6, 919), (431, 904, 370, 904, 800, 903, 696, 913.4), (436, 897.6, 361, 893, 802.4, 898, 685.6, 908.6), (440.4, 891.6, 351.6, 885.6, 806.4, 894.6, 671.4, 905.4)]
    ex = [2.15, 2.1, 1.95, 1.75, 1.6]
    c, n = lisse(cles, 13), np.interp(np.linspace(0, 4, 13), np.arange(5), ex)
    dehors = [rabat(38.6, 807.6, 690.6, 0), rabat(38.4, 807.4, 691.4, 1.6), rabat(35.6, 805, 695, 10)] + [anneau(q, a, k) for q, k in zip(c, n)]
    dedans = [anneau(q, a, k) for q, k in (((436.6, 892.4, 355.4, 887, 802, 895, 677, 905.6), 1.65), ((424, 904, 378, 903, 790, 903, 704, 910), 2), ((422, 922, 380, 922, 786, 920, 708, 922), 2.1))]
    return tube([rabat(28, 798, 700, 6), rabat(35.6, 805, 694, 2)] + dehors), tube([dehors[-1]] + dedans, (False, True))


def plante(bord, large=7):
    """Le dessous de la semelle, tendu d'un bord à l'autre, du talon à la pointe : il plie avec ses orteils."""
    n = len(bord)
    t = np.linspace(0, 1, large)[:, None]
    rangs = [bord[k % n] * (1 - t) + bord[(n // 2 - k) % n] * t for k in range(3 * n // 4, 5 * n // 4 + 1)]
    f = [(k * large + j, k * large + j + 1, (k + 1) * large + j + 1, (k + 1) * large + j) for k in range(len(rangs) - 1) for j in range(large - 1)]
    return np.concatenate(rangs), f


LARGEUR = PchipInterpolator([692, 697, 712, 740, 775, 810, 840, 862, 873, 879], [16, 29, 37, 38, 41, 45.6, 46, 38, 26, 10])


def pied(piece):
    # l'empeigne, lue de l'arrière vers la pointe
    st = [(696, 958), (697, 944), (702, 934), (716, 926), (750, 920), (790, 917), (808, 921), (822, 929), (836, 936), (852, 940), (864, 941.6), (872, 946), (877, 955), (878.6, 968), (878, 978)]
    a = np.linspace(0, math.pi, 25)
    rangs = []
    for d, y in lisse(st, 34):
        c, s = superellipse(a, 2.35)
        w = float(LARGEUR(min(max(d, 693), 878.4))) - 2.4
        rangs.append(np.stack([AXE_PIED + w * c, np.full(25, d), 990 - (990 - y) * s], -1))
    empeigne = tube(rangs, (True, True))
    b = bvh(empeigne)
    piece("Chaussures2", double(empeigne), "Charbon", "pieds", angle=60)

    # la semelle, avec son talon qui remonte derrière
    dessus = PchipInterpolator([692, 718, 742, 769, 805, 837, 863, 880], [957.6, 958.6, 981, 985.4, 988, 987, 983.4, 980.6])
    dessous = PchipInterpolator([692, 697, 725, 735, 748, 785, 816, 863, 875, 880], [998, 1001, 1001, 997, 997, 1002, 1003, 1003, 1002, 999])
    n = 84
    u = tour(n)
    c, s = superellipse(u, 2.7)
    d = 786 + 93.4 * s
    cote = np.sign(c) * np.array([float(LARGEUR(q)) for q in np.clip(d, 692.4, 878.8)]) * np.minimum(1, np.abs(c) * 3)

    def tranche(y, gros, rentre=0):
        return np.stack([AXE_PIED + cote * (1 - rentre / 40) + np.sign(cote) * gros * np.minimum(1, np.abs(c) * 3), 786 + (d - 786) * (1 - rentre / 93) + gros * s, y], -1)
    h, l = dessus(np.clip(d, 692, 880)), dessous(np.clip(d, 692, 880))
    rangs = [tranche(l, 0, .8), tranche(l * .7 + h * .3, 1), tranche(l * .35 + h * .65, 1), tranche(h + 1.6, .4), tranche(h, 0, 1.4), tranche(h + 1, 0, 7)]
    semelle = fusion(tube(rangs), plante(rangs[0]))
    piece("Semelles2", double(semelle), "Orange", "pieds", angle=50, souder=True)
    e = Etoffe(np.array(rangs[:5]))
    menthes, noirs = [], []
    for deg in (28, 52, 74, 106, 128, 152):          # autour de la pointe
        q = deg / 360
        menthes.append(e.ruban([(q, .06), (q, .88)], 3.6, 1.3))
    for deg in (6, 174, 246, 270, 294):
        q = deg / 360
        noirs.append(e.ruban([(q, .02), (q, .88)], 1.8, 1.3))
    piece("Dessin2_semelles_menthe", double(fusion(*menthes)), "Menthe", "pieds", dessin=True)
    piece("Dessin2_semelles", double(fusion(*noirs)), "OrangeOmbre", "pieds", dessin=True)

    # la bride menthe, et les coutures du bout
    arc = np.linspace(math.radians(52), math.radians(128), 17)
    r = []
    for dd, y, gros in ((803, 920, 0), (804, 920.4, 3.6), (815, 925.4, 4), (827, 932, 3.6), (828, 932.6, 0)):
        c2, s2 = superellipse(arc, 2.35)
        w = float(LARGEUR(dd)) - 2.4
        r.append(np.stack([AXE_PIED + (w + gros) * c2, np.full(17, dd), 990 - (990 - y + gros) * s2], -1))
    milieu = np.array([AXE_PIED, 0, 990])
    sous = [q + (milieu * (1, 0, 1) - q * (1, 0, 1)) * .09 for q in r]
    rangs2 = [np.vstack([a_, b_[::-1]]) for a_, b_ in zip(r, sous)]
    piece("Brides2", double(tube(rangs2, (True, True))), "Menthe", "pieds", angle=50)
    f = lambda pts: gauche(pts, 13)
    p = lambda pts: de_profil(pts, cheville)
    coutures = [("face", f([(180, 949), (187, 943.6), (195, 938), (203, 934), (216, 933), (229, 933.4), (240, 936), (247, 941), (253, 951)])), ("profil", p([(753, 927), (762, 935), (775, 937), (789, 937.6), (802, 936), (811, 930), (819, 923.6)])), ("interieur", p([(753, 927), (762, 935), (775, 937), (789, 937.6), (802, 936), (811, 930), (819, 923.6)]))]
    piece("Dessin2_chaussures", double(fusion(*[poser(trait(q, 2.6), v, b, 1.2, 4) for v, q in coutures])), "Trait", "pieds", dessin=True)


def tout(piece):
    d, c = ceinture()
    piece("Ceinture2", c, "Cuir", "bassin", angle=50)
    orner_la_ceinture(piece, d, c)
    s, jambe = short()
    piece("Short2", double(s), "Charbon", "short2", angle=70, souder=True)
    orner_le_short(piece, s, jambe)
    piece("Cuisses2", double(cuisse()), "PeauBrune", "cuisse2", angle=80)
    e, dehors, revers = pantalon()
    j = tube(dehors)
    piece("Pantalon2", double(j), "Charbon", "pantalon2", angle=70)
    piece("Dedans_pantalon2", double(tube([dehors[0]] + revers)), "CharbonOmbre", "pantalon2", angle=70)
    orner_le_pantalon(piece, Etoffe(e))
    piece("Languettes2", double(languette()), "Menthe", "pantalon2", angle=50)
    G, no, p = pan()
    piece("Pans2", double(p), "Orange", "pans", angle=50)
    piece("Dessin2_pans_bord", double(fusion(bande_du_pan(G, no, 570, 550, 10.6), bande_du_pan(G, no, 631, 602, 10.6))), "Trait", "pans3", dessin=True)
    piece("Dessin2_pans", double(fusion(bande_du_pan(G, no, 570, 550, 6.8), bande_du_pan(G, no, 631, 602, 6.8))), "Menthe", "pans3", dessin=True)
    a, b = chaussette()
    piece("Chevilles2", double(a), "Orange", "bas2", angle=60)
    piece("Chaussettes2", double(b), "Nuit", "bas2", angle=60)
    pied(piece)
    a, b = tige()
    piece("Tiges2", double(a), "Charbon", "tige2", angle=60)
    piece("Dedans_tiges2", double(b), "CharbonOmbre", "tige2", angle=60)


__all__ = ["box", "tout"]
