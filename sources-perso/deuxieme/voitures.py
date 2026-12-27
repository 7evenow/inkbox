"""Ses façons d'arrêter une voiture : de face à deux paumes, sur le capot une main dans le moteur, par derrière en la retenant, et d'une paume sur le flanc.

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

    # Par derrière. Jetée de tout son long, les mains devant, elle agrippe l'arrière. Traînée, elle se renverse en arrière, les talons plantés loin devant, d'une épaule puis de l'autre,
    # et la dernière traction la redresse : ses mains lâchent, elle retombe sur ses appuis.
    a.ajout("Retient une voiture", 2.1, [
        (0, P((0, 60, -90), 34, 0, 0, menton=-8, bosse=8, g=(190, 380, 640), d=(-190, 380, 640), cg=(280, 140, 520), cd=(-280, 130, 520), poing=.1, main=[-50, 0, 0], **pieds((110, -40, 150), (110, -190, 190), (0, 14, 0), (34, 26, 0)))),
        (.12, P((0, 30, -40), 46, 0, 0, menton=-14, bosse=6, g=(150, 520, 560), d=(-150, 520, 560), cg=(250, 300, 560), cd=(-250, 300, 560), poing=0, main=[-60, 0, 0], **pieds((112, -120, 190), (112, -280, 210), (0, 16, 0), (48, 26, 0)))),
        (.2, P((0, -20, -130), 16, 0, 0, menton=6, bosse=20, g=(140, 500, 520), d=(-140, 500, 520), cg=(300, 240, 470), cd=(-300, 240, 470), poing=.8, **pieds((120, 110, 74), (118, -110, 80), (-8, 18, 0), (18, 24, 0)))),
        (.3, P((-14, -60, -170), -6, -4, 14, menton=16, bosse=18, g=(140, 500, 540), d=(-150, 490, 530), cg=(310, 240, 450), cd=(-290, 260, 460), poing=.9, **pieds((124, 160, 74), (120, -60, 74), (-16, 22, 0), (10, 28, 0)))),
        (.41, P((14, -80, -186), -12, 4, -16, menton=18, bosse=18, g=(150, 490, 530), d=(-140, 500, 550), cg=(300, 260, 460), cd=(-310, 240, 450), poing=.9, **pieds((120, 20, 74), (124, 180, 76), (8, 28, 0), (-18, 22, 0)))),
        (.52, P((-14, -90, -196), -14, -4, 14, menton=20, bosse=20, g=(140, 500, 540), d=(-150, 490, 520), cg=(310, 240, 440), cd=(-290, 270, 450), poing=.9, **pieds((126, 190, 76), (120, 0, 70), (-20, 24, 0), (10, 28, 0)))),
        (.66, P((0, -80, -210), -18, 0, 0, menton=22, bosse=24, g=(130, 480, 540), d=(-130, 480, 540), cg=(330, 220, 440), cd=(-330, 220, 440), poing=.9, **pieds((132, 180, 76), (128, 80, 74), (-20, 26, 0), (-10, 26, 0)))),
        (.75, P((0, -40, -190), -6, 0, 0, menton=12, bosse=10, g=(320, 40, 720), d=(-320, 40, 720), cg=(330, -60, 640), cd=(-330, -60, 640), poing=0, main=[-24, 0, 0], **pieds((124, 160, 72), (122, -90, 84), (-10, 22, 0), (20, 28, 0)))),
        (.85, P((10, 10, -240), 24, 0, -12, menton=4, bosse=14, g=(320, 80, 480), d=(-330, -40, 500), cg=(320, -70, 560), cd=(-320, -130, 590), poing=.1, main=[-34, 0, 0], **pieds((126, 170, 70), (124, -240, 90), (0, 22, 0), (30, 30, 0)))),
        (1, finit())], vent=8)

    # Sur le flanc. Elle fond dessus ramassée, la paume droite loin derrière. Le pied gauche se plante, les hanches passent, la paume claque contre la tôle et le bras reste tendu.
    # Le souffle la renvoie en arrière : elle pivote sur le pied d'appui, et se reprend.
    a.ajout("Frappe le flanc", 1.5, [
        (0, P((0, 20, -80), 30, 0, -20, menton=0, bosse=12, g=(210, 280, 640), d=(-300, -120, 620), cd=(-320, -80, 600), poing=.1, main=[-30, 0, 0], cuisseG=[-58, 12, 0], genouG=80, piedG=[36], cuisseD=[20, 12, 0], genouD=60, piedD=[50], **LIBRES)),
        (.2, P((0, 30, -110), 34, 0, -46, menton=2, bosse=18, g=(130, 360, 660), d=(-290, -260, 640), cd=(-320, -150, 620), epauleD=[-8, 22], poing=0, main=[-60, 0, 0], cuisseG=[-76, 14, 0], genouG=90, piedG=[30], cuisseD=[10, 14, 0], genouD=84, piedD=[52], **LIBRES)),
        (.34, P((-30, 60, -260), 36, -8, -52, menton=2, bosse=18, g=(150, 340, 640), d=(-250, -270, 660), cd=(-310, -170, 610), epauleD=[-10, 26], poing=0, main=[-70, 0, 0], **pieds((130, 190, 72), (150, -230, 90), (-6, 22, 0), (38, 30, 0)))),
        (.43, P((10, 180, -240), 34, 6, 38, menton=-2, bosse=14, g=(330, -90, 640), d=(-80, 560, 600), cg=(330, -40, 640), epauleD=[36, 6], poing=0, main=[-80, 0, 0], **pieds((132, 210, 70), (146, -250, 104), (6, 24, 0), (56, 28, 0)))),
        (.5, P((20, 200, -262), 38, 8, 50, menton=-4, bosse=16, g=(320, -150, 600), d=(-40, 570, 570), cg=(330, -90, 620), epauleD=[40, 4], poing=0, main=[-84, 0, 0], **pieds((134, 210, 70), (146, -270, 108), (8, 26, 0), (60, 28, 0)))),
        (.62, P((0, -60, -190), -10, 0, 6, menton=18, bosse=8, g=(370, 40, 780), d=(-330, 120, 820), cg=(330, -40, 700), cd=(-320, 0, 700), poing=0, main=[-30, 0, 0], **pieds((128, 140, 76), (130, -190, 80), (-12, 22, 0), (24, 30, 0)))),
        (.78, P((10, -20, -230), 24, 0, -14, menton=4, bosse=14, g=(320, 90, 490), d=(-330, -30, 520), cg=(320, -60, 560), cd=(-320, -120, 590), poing=.1, main=[-34, 0, 0], **pieds((126, 170, 70), (126, -240, 90), (0, 22, 0), (30, 30, 0)))),
        (1, finit())], vent=8)
