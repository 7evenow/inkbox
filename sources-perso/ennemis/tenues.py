"""Les habits des ennemis, et ce qui les rend inquiétants. Mêmes volumes et même coupe que ceux des PNJ, avec une carrure de plus."""
import math

import numpy as np
from shapely.geometry import LineString, Point, Polygon, box

import construire_corps as corps
from construire_corps import anneau, sym, tour
from habits import BOUFFANT, BRAS, DROITE, MANCHE, TAILLE, bande, droit, jambe, jambes_de, manche, membre, ouvert, tronc
from outils import adoucir, bvh, courbe, disque, double, fusion, meche, miroir, poser, trait, tube

# Un torse de colosse : le ventre en avant, des épaules qui débordent, presque pas de cou.
COLOSSE = [(104, 522, 876, 514, 688, 518), (120, 478, 900, 470, 676, 474), (122, 430, 896, 428, 668, 430), (119, 384, 882, 384, 662, 382), (120, 342, 878, 342, 658, 340), (114, 304, 860, 312, 664, 298),
           (94, 270, 830, 288, 688, 268), (62, 247, 800, 274, 710, 246), (39, 236, 788, 262, 730, 236), (30, 244, 782, 266, 736, 244)]
BRAS_DE_COLOSSE = lambda gonfle=0: membre([(390, 745, 298), (430, 732, 342), (448, 721, 384), (459, 712, 416), (484, 711, 462), (507, 710, 528)], [45 + gonfle, 46 + gonfle, 41 + gonfle, 32 + gonfle, 35 + gonfle, 19 + gonfle], 16)


def marque(cx, cy, t):
    """Leur signe : un œil barré, dans un cercle ouvert."""
    cercle = LineString([(cx + t * math.cos(a), cy + t * math.sin(a)) for a in np.linspace(-1.1, 4.5, 30)]).buffer(t * .1)
    oeil = Polygon([(cx - t * .66, cy), (cx, cy - t * .36), (cx + t * .66, cy), (cx, cy + t * .36)]).difference(Point(cx, cy).buffer(t * .17))
    barre = LineString([(cx - t * .95, cy + t * 1.05), (cx + t * .95, cy - t * 1.05)])
    return cercle.union(oeil).difference(barre.buffer(t * .16)).union(barre.buffer(t * .08))


def pointe(ou, vers, r, h):
    """Un clou d'acier : un petit cône."""
    ou, vers = np.array(ou, float), np.array(vers, float) / np.linalg.norm(vers)
    return meche(np.array([ou - vers * 2, ou + vers * h * .5, ou + vers * h]), np.array([r, r * .55, .3]), np.array([r, r * .55, .3]), (0, 1, 0) if abs(vers[1]) < .8 else (1, 0, 0), 7)


def tout(piece):
    colosse(piece)
    vestes(piece)
    details(piece)
    bas(piece)


def colosse(piece):
    torse = tronc(COLOSSE, 34)
    b = bvh(torse)
    piece("Torse_costaud", torse, "Peau", "torse", "costaud", angle=80)
    piece("Bras_costaud", double(BRAS_DE_COLOSSE()), "Peau", "bras_nus", "costaud", angle=80)
    muscles = [("face", [(262, 366), (284, 380), (308, 374)]), ("face", [(358, 366), (336, 380), (312, 374)]), ("face", [(256, 282), (280, 292), (300, 290)]), ("face", [(364, 282), (340, 292), (320, 290)])]
    piece("Dessin_costaud", fusion(*[poser(trait(t, 3), v, b, 1.4, 6) for v, t in muscles]), "TraitPeau", "torse", "costaud", dessin=True, support=["Torse_costaud"])
    # Le débardeur : un tube jusqu'aux aisselles, et ce qui passe par les épaules.
    bas_ = [(c[0] + 4, c[1], c[2] + 4, c[3], c[4] - 4, c[5]) for c in ((105, 532, 876, 524, 688, 528), *COLOSSE[:4], (120, 366, 881, 366, 660, 364))]
    devant = Polygon([(196, 380), (208, 344), (244, 308), (250, 262), (272, 254), (278, 300), (294, 330), (310, 337), (326, 330), (342, 300), (348, 254), (370, 262), (376, 308), (412, 344), (424, 380)]).buffer(3).buffer(-3)
    dos = Polygon([(1115, 380), (1128, 344), (1164, 306), (1172, 256), (1194, 248), (1202, 292), (1229, 306), (1256, 292), (1264, 248), (1286, 256), (1294, 306), (1330, 344), (1343, 380)]).buffer(3).buffer(-3)
    piece("Debardeur", fusion(tronc(bas_, 34), poser(devant, "face", b, 4, 8), poser(dos, "dos", b, 4, 8)), "Haut", "torse", "debardeur", angle=65)
    bd = bvh(tronc(bas_, 34))
    piece("Dessin_debardeur", fusion(*[poser(trait(t, 3), "face", bd, 1.4, 7) for t in ([(222, 420), (250, 440), (296, 446)], [(398, 420), (372, 438), (330, 442)], [(232, 486), (276, 500), (330, 502)])]), "Trait", "torse", "debardeur", dessin=True, support=["Debardeur"])
    collier = trait([(268, 268), (280, 300), (310, 322), (340, 300), (352, 268)], 6, (False, False))
    piece("Collier", fusion(poser(collier, "face", b, 5, 6, bombe=3, rayon=3), poser(disque(310, 334, 12), "face", b, 6, 5, bombe=4, rayon=5)), "Laiton", "torse", "collier", angle=60)
    # De gros motifs sur ses bras et sa poitrine.
    ba = bvh(double(BRAS_DE_COLOSSE()))
    flammes = [Polygon([(706, 330), (722, 352), (716, 366), (738, 352), (752, 330), (756, 362), (740, 386), (758, 380), (744, 410), (722, 402), (704, 416), (712, 384), (696, 372)]), Polygon([(690, 436), (712, 446), (732, 434), (728, 458), (714, 470), (734, 478), (716, 494), (694, 484), (702, 462)])]
    piece("Tatouages_costaud", fusion(double(fusion(*[poser(f.buffer(1), "profil", ba, 1.2, 5) for f in flammes])), poser(marque(352, 330, 19), "face", b, 1.2, 4)), "Tatouage", "bras_nus", "tatouages_costaud", dessin=True)
    bb = bvh(double(BRAS()))
    piece("Tatouages_bras", double(fusion(poser(marque(724, 392, 15), "profil", bb, 1.2, 4), *[poser(box(690, y, 736, y + 6), "profil", bb, 1.2, 5) for y in (438, 450)])), "Tatouage", "bras_nus", "tatouages", dessin=True)


def vestes(piece):
    # Le blouson : bouffant, serré à la taille, un grand signe dans le dos.
    court = [(98, 494, 860, 486, 694, 486), (110, 462, 874, 456, 684, 456), (96, 403, 848, 402, 686, 405), *[(c[0] + 2, *c[1:]) for c in BOUFFANT[4:9]]]
    blouson, manches = ouvert(court, 10, 10, de=7, a=15), manche(MANCHE, .13)
    bt, bm = bvh(blouson), bvh(manches)
    piece("Torse_blouson", blouson, "Haut", "torse", "blouson", angle=60, alleger=1100)
    piece("Manches_blouson", double(manches), "Haut", "bras", "blouson", angle=60, alleger=760)
    piece("Bord_blouson", ouvert([(100, 512, 858, 504, 694, 506), (104, 508, 864, 500, 690, 502), (106, 490, 866, 482, 688, 484), (100, 484, 860, 476, 694, 478)], 8, 9, de=14, a=14), "HautOmbre", "torse", "blouson", angle=60)
    poignet = lambda: tube([anneau(c, tour(16), 2.6) for c in adoucir([(514, 490, 471, 516, 738, 503, 682, 503), (521, 489, 467, 522, 744, 506, 675, 506), (531, 512, 480, 541, 745, 527, 675, 527), (523, 511, 485, 532, 736, 522, 684, 522), (512, 498, 480, 518, 730, 508, 690, 508)], .1)])
    piece("Poignets_blouson", double(poignet()), "HautOmbre", "bras", "blouson")
    col = tube([np.array([(310 + r * math.sin(t), 760 + r * math.cos(t), y + 8 * math.cos(t)) for t in np.linspace(math.radians(26), math.radians(334), 22)]) for r, y in ((50, 288), (54, 254), (60, 246), (68, 252), (72, 296))], (False, False))
    piece("Col_blouson", col, "HautOmbre", "torse", "blouson", angle=50)
    plis = [("face", [(238, 430), (252, 408), (272, 396)]), ("face", [(382, 430), (368, 408), (348, 396)]), ("dos", [(1160, 462), (1184, 442), (1216, 436)]), ("dos", [(1298, 462), (1274, 442), (1242, 436)])]
    piece("Dessin_blouson", fusion(*[poser(trait(t, 3.2), v, bt, 1.4, 7) for v, t in plis], double(fusion(poser(trait([(404, 352), (430, 362), (452, 368)], 3.2), "face", bm, 1.4, 7), poser(trait([(458, 506), (470, 486), (494, 474)], 2.8), "face", bm, 1.4, 7)))), "Trait", "haut", "blouson", dessin=True, support=["Torse_blouson", "Manches_blouson"])
    piece("Marque_blouson", poser(marque(1229, 372, 46), "dos", bt, 1.6, 6), "Marque", "torse", "blouson", dessin=True, support=["Torse_blouson"])
    # Le gilet sans manches, des clous sur les épaules.
    gilet = ouvert([(102, 506, 858, 500, 688, 502), (99, 460, 855, 454, 690, 456), (89, 403, 842, 402, 688, 405), *BOUFFANT[4:9]], 9, 10, de=10, a=24)
    bg = bvh(gilet)
    piece("Torse_gilet", gilet, "Haut", "torse", "gilet", angle=60, alleger=1000)
    revers = [(252, 268), (290, 276), (294, 300), (281, 356), (246, 308), (258, 296), (238, 286)]
    r = poser(revers, "face", bg, 2, 6, bombe=4, rayon=6)
    piece("Revers_gilet", fusion(r, miroir(r)), "Haut", "torse", "gilet", angle=50)
    poches = [poser(trait([(240, 392), (274, 392), (274, 424), (240, 424), (240, 392)], 2.8, (False, False), False), "face", bg, 1.4, 6)]
    piece("Dessin_gilet", fusion(*poches, *[miroir(p) for p in poches], poser(trait([(1160, 470), (1229, 480), (1298, 470)], 3), "dos", bg, 1.4, 7)), "Trait", "torse", "gilet", dessin=True, support=["Torse_gilet"])
    piece("Marque_gilet", poser(marque(1229, 380, 46), "dos", bg, 1.6, 6), "Marque", "torse", "gilet", dessin=True, support=["Torse_gilet"])
    clous = [pointe((310 + s * x, d, y), (s * .45, 0, -1), 6.5, 21) for s in (-1, 1) for x, y in ((66, 262), (80, 277)) for d in (738, 762, 786)]
    piece("Clous", fusion(*clous), "Metal", "torse", "clous", angle=60)


def details(piece):
    # Des bandes serrées autour des poings et des poignets.
    bandes = membre([(494, 711, 492), (504, 710, 520), (513, 709, 536), (527, 706, 553)], [23, 21, 21.5, 21.5], 14)
    piece("Bandes", double(bandes), "Ruban", "mains", "bandes", angle=70)
    piece("Dessin_bandes", double(fusion(*[poser(trait([(x - 20, y + 3), (x, y), (x + 20, y - 5)], 2.2), "face", bvh(bandes), 1.2, 5) for x, y in ((499, 506), (504, 522), (513, 538))])), "Trait", "mains", "bandes", dessin=True, support=["Bandes"])
    cuir = membre([(480, 711, 466), (492, 711, 490)], [22, 20.5], 14)
    ax = np.array([486, 711, 478.0])
    clous = [pointe(ax + 19 * np.array([math.cos(a) * .9, math.sin(a), -math.cos(a) * .42]), (math.cos(a) * .9, math.sin(a), -math.cos(a) * .42), 4, 11) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
    piece("Poignets_cuir", double(cuir), "Cuir", "bras_nus", "poignets_cloutes", angle=70)
    piece("Poignets_clous", double(fusion(*clous)), "Metal", "bras_nus", "poignets_cloutes", angle=60)
    # Un brassard à leur couleur, au bras gauche.
    for nom, r in (("brassard", 41), ("brassard_nu", 24)):
        piece(f"Brassard_{nom}", membre([(414, 730, 346), (434, 720, 380)], [r, r * .95], 16), "Marque", "bras_nus", nom, angle=70)


def bas(piece):
    ample = double(corps.pantalon())
    ba = bvh(ample)
    poche = poser(box(712, 668, 786, 742).buffer(4), "profil", ba, 5, 8, bombe=7, rayon=9)
    piece("Poches_cargo", double(poche), "Bas", "jambes", "poches_cargo", angle=50)
    piece("Dessin_cargo", double(poser(trait([(710, 688), (788, 688)], 3, (False, False), False), "profil", bvh(poche), 1.4, 6)), "Trait", "bas", "poches_cargo", dessin=True, support=["Pantalon_ample"])
    fusele = jambes_de(TAILLE, [jambe(684, 428, 312, 838, 694), jambe(724, 430, 330, 826, 700), jambe(766, 430, 350, 808, 696), jambe(824, 434, 362, 792, 682), jambe(880, 434, 368, 780, 684), jambe(920, 432, 372, 780, 692), jambe(910, 424, 380, 772, 700)])
    bf = bvh(fusele)
    cotes = [courbe([(772 - 8 * s, 526), (768 - 8 * s, 620), (764 - 8 * s, 730), (744 - 8 * s, 820), (740 - 8 * s, 908)], 6) for s in (0, 1.6)]
    piece("Dessin_jogging", double(fusion(*[poser(LineString(c).buffer(3.4), "profil", bf, 1.5, 7) for c in cotes])), "Marque", "bas", "bandes_jogging", dessin=True, support=["Pantalon_fusele"])
    large = jambes_de(TAILLE, [jambe(684, 432, 312, 842, 690), jambe(724, 436, 326, 834, 692), jambe(766, 440, 340, 820, 688), jambe(820, 444, 346, 806, 678), jambe(880, 448, 348, 800, 666), jambe(930, 452, 350, 806, 660), jambe(944, 451, 351, 806, 660), jambe(936, 442, 360, 796, 670)])
    bl = bvh(large)
    trous = [Polygon([(366, 742), (384, 748), (404, 741), (424, 749), (430, 764), (410, 772), (392, 768), (370, 774), (360, 758)]), Polygon([(356, 688), (376, 692), (394, 688), (390, 700), (372, 704)])]
    piece("Dessin_trous", double(fusion(*[poser(t, "face", bl, 1.6, 5) for t in trous])), "Peau", "bas", "dechire", dessin=True, support=["Pantalon_droit"])
    fils = [trait(t, 2.2) for t in ([(364, 754), (394, 757), (428, 754)], [(368, 764), (396, 763), (424, 766)], [(360, 742), (384, 748), (404, 741), (426, 750)], [(362, 772), (392, 768), (428, 768)])]
    piece("Dessin_fils", double(fusion(*[poser(f, "face", bl, 2.2, 5) for f in fils])), "Trait", "bas", "dechire", dessin=True, support=["Pantalon_droit"])
    # Une chaîne pend à sa hanche.
    c = courbe([(362, 846, 530), (396, 832, 592), (424, 786, 616), (420, 736, 580), (398, 708, 528)], 7)
    maille = np.where(np.arange(len(c)) % 2, 5.4, 2.6)
    piece("Chaine", meche(c, maille, maille[::-1] if len(c) % 2 == 0 else 8 - maille, (1, 0, 0), 6), "Metal", "bassin", "chaine", angle=60)
