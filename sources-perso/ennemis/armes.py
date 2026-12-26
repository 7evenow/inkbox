"""Leurs armes, dans la main droite, le poing fermé dessus. La pointe est vers l'avant quand le bras pend, un peu plus basse que la main."""
import math

import numpy as np
from shapely.geometry import Polygon

from outils import double, fusion, tube
from tenues import pointe

PAUME = np.array([98.0, 706.0, 566.0])                      # le creux de la main droite. `animations_ennemis.py` s'en sert aussi
ANGLE = math.radians(18)
LONG, LARGE, PLAT = np.array([0, math.cos(ANGLE), math.sin(ANGLE)]), np.array([0, -math.sin(ANGLE), math.cos(ANGLE)]), np.array([1.0, 0, 0])


def la(s, t=0, e=0):
    """`s` le long du manche, `t` vers le tranchant, `e` en travers. En pixels du dessin."""
    return PAUME + LONG * s + LARGE * t + PLAT * e


def tourne(profil, n=12, bouts=(True, True)):
    """Une forme ronde : distance le long du manche, rayon."""
    return tube([np.array([la(s, r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]) for s, r in profil], bouts)


def plaque(contour, epais, bord=0.0):
    """Une forme plate, plus fine au bord."""
    p = np.array(Polygon(contour).exterior.coords)[:-1]
    m = p.mean(0)
    rang = lambda e, k: np.array([la(*(m + (q - m) * k), e) for q in p])
    return tube([rang(-epais, 1 - bord), rang(0, 1), rang(epais, 1 - bord)], (True, True))


def tout(piece):
    # Le couteau : une grande lame, le dos cranté.
    piece("Lame", plaque([(38, -13), (76, -13), (82, -8), (90, -13), (98, -8), (106, -13), (142, -12), (176, 4), (152, 14), (118, 19), (38, 17)], 4, .16), "Lame", "main", "couteau", angle=20)
    piece("Garde_lame", tube([np.array([la(s, t * 24, e * 8) for t, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for s in (31, 39)], (True, True)), "Acier", "main", "couteau", angle=30)
    piece("Manche_couteau", tourne([(-38, 10), (-34, 12), (-16, 9.5), (8, 11), (31, 9.5)], 10), "Cuir", "main", "couteau", angle=60)
    # La batte, et la même avec des clous plantés au bout.
    piece("Batte", tourne([(-84, 13), (-78, 14.5), (-72, 9), (50, 9), (150, 14), (250, 21), (350, 24.5), (382, 23), (394, 14)], 14), "Bois", "main", "batte", angle=50)
    piece("Ruban_batte", tourne([(-72, 10.5), (44, 11)], 12, (False, False)), "Ruban", "main", "batte", angle=60)
    clous = [pointe(la(s, 20 * math.cos(a), 20 * math.sin(a)), LARGE * math.cos(a) + PLAT * math.sin(a), 4.4, 25) for k, s in enumerate((270, 306, 342, 374)) for a in np.linspace(0, 2 * math.pi, 5, endpoint=False) + k * .7]
    piece("Clous_batte", fusion(*clous), "Acier", "main", "batte_cloutee", angle=60)
    # Le bout de tuyau, avec son coude.
    piece("Tuyau", fusion(tourne([(-70, 11), (300, 11)], 12), tourne([(284, 17), (290, 19), (316, 19), (322, 16)], 12), tourne([(-74, 14), (-58, 14)], 12)), "Acier", "main", "tuyau", angle=50)
    coude = tube([np.array([la(320 + (26 - math.cos(a) * r) * math.sin(q), 26 - (26 - math.cos(a) * r) * math.cos(q), math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
                  for q, r in ((0, 13), (.5, 13), (1.0, 13), (1.57, 13), (1.571, 17), (1.9, 17))], (True, True))
    piece("Coude_tuyau", coude, "Acier", "main", "tuyau", angle=50)
    # Le poing américain, aux deux mains : quatre pointes devant les doigts.
    barre = tube([np.array([(x, d, y) for d, y in ((680, 554), (728, 557), (731, 566), (728, 575), (680, 573), (677, 563))]) for x in (546, 557)], (True, True))
    dents = [pointe((556, d, 565), (1, 0, .1), 6, 14) for d in (686, 698, 711, 723)]
    piece("Poing", double(fusion(barre, *dents)), "Laiton", "phalanges", "poing", angle=40)
