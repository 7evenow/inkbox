"""Ses explosions à distance. La petite : la main part devant, paume ouverte, et y reste un instant. La grosse : campée de profil, la main gauche vise, la droite se charge loin derrière, puis elle la jette.

La caméra la voit de dos : chaque pose doit se lire de là, les bras bien détachés du corps.
"""
from bagarre import P, finit, pieds


def tirs(a):
    ouverte = dict(poingD=0, mainD=[-75, 0, 0])
    # La petite, de la droite. Le coude recule d'un rien, le bras part droit devant et s'y arrête : c'est là que l'explosion naît.
    tendue = P((10, 60, -150), 14, 4, 22, menton=4, bosse=8, g=(330, -120, 520), d=(-290, 370, 730), epauleD=[30, 8], cg=(320, -20, 520), cd=(-290, 160, 660), poingG=.8, **ouverte,
               **pieds((120, -90, 84), (150, 160, 70), (10, 24, 0), (6, 14, 0)))
    a.ajout("Tir", .42, [
        (0, P((0, -10, -110), 8, -2, -24, menton=4, bosse=10, g=(180, 250, 640), d=(-300, -80, 640), cg=(280, 90, 540), cd=(-340, -150, 560), poingG=.6, **ouverte, **pieds((112, -30, 74), (120, 70, 72), (6, 20, 0), (10, 16, 0)))),
        (.2, tendue),
        # Le recul : sa main saute, son épaule recule, et elle tient.
        (.34, P((10, 30, -140), 6, 4, 16, menton=6, bosse=8, g=(330, -130, 530), d=(-290, 340, 790), epauleD=[24, 12], cg=(320, -30, 520), cd=(-300, 140, 700), poingG=.8, **ouverte, **pieds((120, -90, 84), (150, 160, 70), (10, 24, 0), (6, 14, 0)))),
        (.66, P((10, 34, -140), 8, 4, 18, menton=5, bosse=8, g=(320, -110, 530), d=(-290, 345, 775), epauleD=[25, 10], cg=(320, -30, 520), cd=(-300, 145, 692), poingG=.8, **ouverte, **pieds((120, -90, 84), (150, 160, 70), (10, 24, 0), (6, 14, 0)))),
        (1, finit())], vent=6)

    # La grosse. De 0 à la moitié, elle charge : bas sur ses jambes, la paume gauche vers lui, la droite loin derrière et de côté. Puis elle jette tout.
    ouvertes = dict(poing=0, main=[-70, 0, 0])
    campee = dict(pieds((190, -130, 92), (190, 170, 72), (-10, 40, 0), (20, 16, 0)))
    a.ajout("Tir charge", 1.0, [
        (0, P((0, 0, -150), 14, 0, -30, menton=4, bosse=10, g=(150, 300, 620), d=(-330, -60, 560), **ouvertes, **campee)),
        (.25, P((-20, -30, -240), 20, -6, -56, menton=2, bosse=18, g=(60, 400, 660), d=(-440, -170, 590), epauleG=[30, 4], cg=(230, 230, 620), cd=(-380, -170, 640), **ouvertes, **campee)),
        (.5, P((-30, -40, -272), 24, -8, -62, menton=0, bosse=22, g=(50, 410, 650), d=(-470, -200, 600), epauleG=[32, 4], cg=(230, 240, 610), cd=(-400, -200, 660), **ouvertes, **campee)),
        # Jetée : la droite devant, tout son dos derrière, la gauche part en arrière.
        (.57, P((20, 100, -220), 30, 4, 48, menton=2, bosse=10, g=(340, -190, 600), d=(-90, 470, 670), epauleD=[38, 6], cg=(330, -60, 570), cd=(-180, 210, 640), **ouvertes, **campee)),
        # Le recul la redresse, le bras saute, et elle tient.
        (.68, P((10, 20, -210), 4, 2, 18, menton=12, bosse=14, g=(350, -150, 560), d=(-290, 345, 850), epauleD=[24, 16], cg=(330, -60, 560), cd=(-300, 150, 730), **ouvertes, **campee)),
        (.86, P((10, 30, -220), 12, 2, 18, menton=8, bosse=12, g=(340, -130, 540), d=(-290, 355, 805), epauleD=[28, 10], cg=(330, -60, 550), cd=(-300, 155, 700), **ouvertes, **campee)),
        (1, finit())], vent=6)
