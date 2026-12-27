"""Ses deux façons d'arrêter une voiture : de face, à deux paumes, et sur le capot, une main dans le moteur.

Les moments, de 0 à 1, sont ceux de `MOMENTS` dans `vue.ts` : c'est le jeu qui dit où elle en est, et à quelle vitesse.
"""
from bagarre import CHARGEE, LIBRES, P, finit, pieds, pivote


def voitures(a):
    # De face. Elle recule d'un appui, les paumes ouvertes. Au choc, tout son corps se tasse derrière ses bras. Elle pousse d'une épaule, puis de l'autre, de plus en plus bas,
    # et la dernière lui ouvre les bras d'un coup : ils partent en arrière, son buste se redresse, et elle retombe sur ses appuis.
    ouvertes = dict(poing=0, main=[-72, 0, 0])
    a.ajout("Arrete une voiture", 2.0, [
        (0, P((0, 60, -110), 18, 0, -16, menton=6, bosse=8, g=(210, 300, 640), d=(-240, 180, 600), poing=.1, main=[-30, 0, 0], **pieds((108, 180, 72), (108, -160, 90), (0, 14, 0), (22, 26, 0)))),
        (.08, P((0, -40, -190), 12, 0, -10, menton=14, bosse=14, g=(200, 230, 610), d=(-210, 170, 590), cg=(290, 20, 520), cd=(-300, -20, 520), **ouvertes, **pieds((118, 210, 84), (118, -250, 100), (-8, 16, 0), (34, 28, 0)))),
        (.15, P((0, 80, -210), 34, 0, -4, menton=8, bosse=10, g=(150, 480, 520), d=(-150, 470, 520), cg=(270, 270, 500), cd=(-270, 260, 500), **ouvertes, **pieds((122, 230, 70), (120, -320, 112), (0, 18, 0), (46, 28, 0)))),
        # Le choc : ses coudes plient, ses épaules lui remontent aux oreilles.
        (.2, P((0, 10, -250), 40, 0, 0, menton=4, bosse=28, g=(150, 340, 530), d=(-150, 340, 530), cg=(320, 170, 470), cd=(-320, 170, 470), **ouvertes, **pieds((126, 190, 74), (122, -340, 118), (-10, 20, 0), (50, 28, 0)))),
        (.31, P((-24, 50, -262), 48, -4, 20, menton=2, bosse=18, g=(140, 330, 530), d=(-150, 350, 540), cg=(330, 180, 480), cd=(-290, 210, 460), epauleD=[26, 10], **ouvertes, **pieds((128, 170, 70), (124, -390, 122), (0, 22, 0), (54, 28, 0)))),
        (.42, P((26, 40, -276), 50, 6, -20, menton=2, bosse=20, g=(150, 350, 540), d=(-140, 330, 530), cg=(290, 210, 460), cd=(-330, 180, 480), epauleG=[26, 10], **ouvertes, **pieds((130, 150, 70), (126, -410, 124), (0, 24, 0), (56, 28, 0)))),
        (.53, P((-20, 50, -290), 54, -4, 18, menton=0, bosse=22, g=(140, 330, 530), d=(-150, 350, 540), cg=(330, 190, 470), cd=(-290, 220, 450), epauleD=[28, 10], **ouvertes, **pieds((130, 140, 70), (128, -420, 126), (0, 24, 0), (58, 28, 0)))),
        # Elle s'enroule derrière ses paumes, tout en bas.
        (.61, P((0, 0, -316), 50, 0, 0, menton=-2, bosse=32, g=(130, 310, 510), d=(-130, 310, 510), cg=(330, 130, 440), cd=(-330, 130, 440), **ouvertes, **pieds((132, 130, 70), (130, -400, 122), (0, 26, 0), (56, 28, 0)))),
        (.65, P((0, 150, -190), 46, 0, 0, menton=2, bosse=4, g=(140, 530, 600), d=(-140, 530, 600), cg=(240, 330, 560), cd=(-240, 330, 560), epaule=[34, 4], poing=0, main=[-80, 0, 0], **pieds((128, 150, 70), (126, -400, 140), (0, 22, 0), (62, 26, 0)))),
        (.71, P((0, -30, -150), -16, 0, 10, menton=22, bosse=8, g=(370, 40, 860), d=(-370, 0, 900), cg=(330, -60, 720), cd=(-330, -80, 740), poing=0, main=[-30, 0, 0], **pieds((128, 170, 82), (126, -330, 100), (-14, 22, 0), (30, 28, 0)))),
        (.82, P((10, 20, -240), 26, 0, -14, menton=4, bosse=14, g=(320, 90, 480), d=(-330, -40, 500), cg=(320, -70, 560), cd=(-320, -130, 590), poing=.1, main=[-34, 0, 0], **pieds((126, 180, 70), (124, -300, 92), (0, 22, 0), (30, 30, 0)))),
        (1, finit())], vent=7)

    # Sur le capot. Jetée les jambes ramassées, elle s'y pose accroupie, la main gauche dans la tôle. La droite monte loin derrière sa tête, et descend avec tout son dos.
    # Le moteur la jette en arrière, bras et jambes ouverts : elle se ramasse, fait le tour, et se reçoit sur trois appuis.
    grippe = dict(poingG=.55, mainG=[-60, 0, 0])
    a.ajout("Creve le moteur", 2.1, [
        (0, P((0, 60, 0), 40, 0, 14, menton=-8, bosse=4, g=(290, -230, 600), d=(-290, -260, 580), poing=.1, main=[-50, 0, 0], cuisseG=[-60, 10, 0], genouG=90, piedG=[50], cuisseD=[24, 10, 0], genouD=40, piedD=[60], **LIBRES)),
        (.09, P((0, 40, 60), 20, 0, -16, menton=2, bosse=8, g=(230, 330, 760), d=(-320, -90, 700), poing=.1, main=[-30, 0, 0], cuisseG=[-100, 16, 0], genouG=112, piedG=[36], cuisseD=[-46, 14, 0], genouD=104, piedD=[50], **LIBRES)),
        (.19, P((0, 0, 20), 30, 0, -14, menton=-2, bosse=12, g=(190, 380, 500), d=(-330, -30, 780), poing=.1, main=[-40, 0, 0], cuisseG=[-98, 22, 0], genouG=84, piedG=[14], cuisseD=[-84, 22, 0], genouD=78, piedD=[14], **LIBRES)),
        (.25, P((0, -30, -306), 62, 0, -8, menton=-10, bosse=18, g=(170, 330, 40), d=(-320, -20, 560), cg=(300, 170, 220), cd=(-330, -130, 610), poingD=.1, **grippe, **pieds((170, 90, 74), (176, -70, 80), (4, 34, 0), (12, 38, 0)))),
        (.31, P((-10, -20, -270), 34, -8, -56, menton=0, bosse=12, g=(150, 340, 40), d=(-260, -150, 960), cg=(290, 200, 240), cd=(-300, -190, 760), epauleD=[-10, 34], poingD=0, mainD=[-30, 0, 0], **grippe, **pieds((172, 90, 70), (178, -80, 74), (0, 34, 0), (10, 38, 0)))),
        (.385, P((-20, -30, -236), 18, -12, -74, menton=4, bosse=12, g=(150, 340, 44), d=(-220, -190, 1060), cg=(280, 210, 260), cd=(-300, -200, 840), epauleD=[-14, 40], poingD=0, mainD=[-50, 0, 0], **grippe, **pieds((172, 90, 70), (178, -90, 84), (0, 34, 0), (18, 38, 0)))),
        (.42, P((0, 60, -320), 80, 0, 34, menton=-24, bosse=14, g=(230, 200, 60), d=(-30, 370, 30), cg=(320, 90, 260), cd=(-190, 260, 260), epauleD=[34, 0], poingD=0, mainD=[-80, 0, 0], poingG=.3, mainG=[-60, 0, 0], **pieds((172, 90, 70), (178, -90, 100), (0, 34, 0), (34, 36, 0)))),
        (.45, pivote(P((0, -20, -40), -10, 0, 10, menton=20, bosse=16, g=(340, 60, 860), d=(-310, 160, 920), cg=(320, -40, 740), cd=(-310, 20, 760), poing=0, main=[-20, 0, 0], cuisseG=[-46, 20, 0], genouG=60, piedG=[50], cuisseD=[-20, 20, 0], genouD=46, piedD=[56], **LIBRES), -24)),
        (.5, pivote(P((0, -10, 40), -24, 0, 6, menton=26, bosse=8, g=(330, 40, 960), d=(-320, 60, 960), cg=(310, -30, 800), cd=(-310, -20, 800), poing=0, cuisseG=[-14, 16, 0], genouG=50, piedG=[62], cuisseD=[10, 14, 0], genouD=36, piedD=[64], **LIBRES), -74)),
        (.58, pivote(P((0, 10, 50), 30, 0, 0, menton=0, bosse=12, g=(220, 280, 520), d=(-220, 280, 520), poing=.3, cuisseG=[-112, 12, 0], genouG=126, piedG=[36], cuisseD=[-104, 12, 0], genouD=122, piedD=[40], **LIBRES), -168)),
        (.66, pivote(P((0, 10, 40), 28, 0, 0, menton=0, bosse=12, g=(230, 280, 520), d=(-230, 270, 520), poing=.3, cuisseG=[-104, 14, 0], genouG=116, piedG=[36], cuisseD=[-92, 14, 0], genouD=112, piedD=[40], **LIBRES), -262)),
        (.75, pivote(P((0, 0, 20), 16, 0, -14, menton=0, bosse=8, g=(330, 110, 740), d=(-340, -60, 780), poing=.1, cuisseG=[-66, 18, 0], genouG=56, piedG=[34], cuisseD=[-14, 18, 0], genouD=50, piedD=[44], **LIBRES), -336)),
        (.83, pivote(P((20, 10, -300), 62, 10, -40, menton=-14, bosse=18, g=(180, 330, 34), d=(-320, -210, 560), cg=(300, 190, 230), cd=(-320, -140, 600), poingG=0, poingD=.2, mainG=[-62, 0, 0], **pieds((136, 150, 72), (186, -310, 88), (0, 26, 0), (42, -8, 0))), -360)),
        (.91, pivote(P((22, 20, -312), 60, 12, -44, menton=-18, bosse=18, g=(188, 340, 32), d=(-310, -230, 520), cg=(300, 200, 230), cd=(-320, -140, 580), poingG=0, poingD=.4, mainG=[-62, 0, 0], **pieds((134, 160, 70), (184, -320, 88), (0, 24, 0), (42, -4, 0))), -360)),
        (1, pivote(finit(), -360))], vent=8)
