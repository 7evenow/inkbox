"""Ses poings, ses coudes et son front.

Elle ne boxe pas, elle se jette. Chaque coup part des jambes, et l'emporte trop loin : ce trop loin est déjà l'élan du suivant. Presque tous la font avancer d'un pas, et le pied claque au sol en même temps que le poing.
"""
from bagarre import CHARGEE, P, finit, pieds


def poings(a):
    # Le grand swing : le même ordre que le crochet relevé (« Crochet lourd »), mais le bras presque ouvert, parti de loin derrière elle. Les hanches l'emmènent, il traîne, puis il fauche, et tout son poids passe avec.
    a.ajout("Grand swing", .5, [
        (0, CHARGEE),
        (.12, P((-34, 216, -180), 20, -16, -96, hanches=-34, menton=6, bosse=12, g=(10, 560, 650), cg=(100, 420, 570), d=(-330, 10, 500), cd=(-270, -90, 550),
                **pieds((126, 330, 110), (120, -20, 110), (-14, 6, 0), (30, 48, 0)))),
        (.21, P((-18, 276, -150), 20, -4, -52, hanches=18, menton=6, bosse=12, g=(100, 540, 640), cg=(180, 400, 560), d=(-390, 130, 560), cd=(-290, 20, 580),
                **pieds((128, 410, 72), (124, 20, 104), (0, 8, 0), (28, 34, 0)))),
        (.28, P((0, 310, -110), 16, 4, 14, hanches=50, menton=4, g=(190, 400, 620), cg=(240, 260, 540), d=(-350, 430, 670), cd=(-270, 270, 630),
                **pieds((128, 412, 68), (126, 50, 114), (0, 14, 0), (36, 18, 0)))),
        (.34, P((12, 336, -84), 16, 8, 66, hanches=62, menton=4, g=(220, 250, 600), cg=(270, 120, 520), d=(-20, 770, 730), cd=(-130, 600, 690), epauleD=[28, 8],
                **pieds((128, 412, 68), (126, 70, 122), (0, 20, 0), (44, 4, 0)))),
        (.46, P((26, 360, -120), 28, 14, 108, hanches=80, menton=2, g=(230, 200, 560), cg=(280, 70, 500), d=(210, 680, 640), cd=(60, 620, 640), epauleD=[26, 4],
                **pieds((128, 412, 70), (122, 96, 134), (0, 28, 0), (52, -8, 0)))),
        (.7, finit(56, 0, pasD=[90, 250, 120], planteD=[20, 10, 0])),
        (1, finit(20))], vent=9, releve=True)

    # Le direct d'épaule. Relevé sur un vrai direct du bras arrière (karaté, capture libre de droits), puis grossi : le pas claque, ses hanches tournent, l'autre bras se retire, ses épaules suivent, et le poing part le dernier, tout droit, le coude sous lui.
    a.ajout("Casse nez", .5, [
        (0, CHARGEE),
        (.12, P((-20, 236, -170), 26, -8, -86, hanches=-22, menton=4, bosse=12, g=(-30, 610, 640), cg=(70, 470, 570), d=(-206, 90, 590), cd=(-190, -66, 530),
                **pieds((130, 400, 92), (120, 0, 120), (-14, 4, 0), (34, 50, 0)))),
        (.22, P((-10, 290, -134), 24, 4, -46, hanches=24, menton=4, bosse=12, g=(60, 590, 610), cg=(150, 450, 540), d=(-180, 270, 590), cd=(-176, 110, 540),
                **pieds((130, 424, 70), (124, 40, 104), (0, 2, 0), (24, 44, 0)))),
        (.29, P((0, 318, -96), 20, 10, 28, hanches=44, menton=4, g=(170, 420, 580), cg=(210, 290, 500), d=(-90, 530, 660), cd=(-150, 390, 600),
                **pieds((124, 424, 68), (126, 60, 112), (0, 6, 0), (32, 30, 0)))),
        (.36, P((8, 336, -62), 20, 10, 62, hanches=48, menton=4, g=(210, 240, 580), cg=(270, 120, 500), d=(-14, 764, 696), cd=(-62, 600, 672), epauleD=[30, 6],
                **pieds((122, 424, 68), (128, 70, 116), (0, 8, 0), (36, 22, 0)))),
        (.47, P((12, 362, -76), 25, 10, 76, hanches=54, menton=4, g=(220, 210, 560), cg=(280, 90, 490), d=(-4, 788, 684), cd=(-48, 628, 656), epauleD=[30, 6],
                **pieds((122, 424, 68), (124, 84, 124), (0, 10, 0), (44, 16, 0)))),
        (.7, finit(50, 30, pasD=[90, 250, 120], planteD=[20, 10, 0])),
        (1, finit(20))], vent=8, releve=True)

    # Le crochet de chantier. Relevé sur un vrai crochet (boxe, capture de l'université Carnegie Mellon), puis grossi : tout son poids part de la jambe arrière, les hanches puis les épaules tournent, le bras plié reste accroché au buste et le poing traverse. Le coude ne dépasse jamais l'épaule.
    a.ajout("Crochet lourd", .54, [
        (0, CHARGEE),
        (.12, P((-34, 226, -190), 22, -14, -90, hanches=-30, menton=4, bosse=12, g=(-10, 560, 640), cg=(80, 420, 570), d=(-290, 60, 500), cd=(-250, -60, 560),
                **pieds((130, 390, 90), (124, 0, 116), (-12, 6, 0), (32, 46, 0)))),
        (.22, P((-20, 276, -150), 20, -2, -46, hanches=20, menton=4, bosse=12, g=(90, 540, 650), cg=(170, 400, 570), d=(-350, 190, 560), cd=(-270, 60, 580),
                **pieds((130, 410, 70), (126, 40, 104), (0, 8, 0), (26, 30, 0)))),
        (.29, P((-4, 302, -120), 14, 8, 24, hanches=52, menton=4, g=(190, 400, 650), cg=(240, 260, 560), d=(-320, 450, 650), cd=(-250, 300, 620),
                **pieds((130, 410, 68), (128, 62, 112), (0, 16, 0), (34, 14, 0)))),
        (.36, P((10, 316, -100), 12, 14, 74, hanches=62, menton=4, g=(220, 270, 650), cg=(270, 130, 560), d=(-40, 660, 712), cd=(-150, 530, 660), epauleD=[18, 6],
                **pieds((130, 410, 68), (130, 76, 120), (0, 22, 0), (42, 2, 0)))),
        (.46, P((20, 326, -110), 16, 16, 104, hanches=74, menton=4, g=(230, 230, 640), cg=(280, 90, 550), d=(170, 610, 700), cd=(40, 580, 650), epauleD=[20, 6],
                **pieds((130, 410, 68), (128, 90, 126), (0, 28, 0), (48, -8, 0)))),
        (.7, finit(50, 20, pasD=[90, 250, 120], planteD=[20, 10, 0])),
        (1, finit(20))], vent=9, releve=True)

    # Le coude retourné : l'élan continue. Elle tourne sur un pied, basse et large comme un compas, le regard et les épaules d'abord, et le coude arrive avec tout le tour, l'autre main qui pousse derrière.
    a.ajout("Coude retourne", .54, [
        (0, CHARGEE),
        (.13, P((-10, 190, -226), 34, 0, -42, menton=2, vire=-74, bosse=12, g=(-150, 260, 560), d=(20, 120, 560), cg=(-150, 110, 500), cd=(-70, 20, 520), pasG=[0, 252, 74], planteG=[4, -60, 0], pasD=[10, -170, 112], planteD=[36, 84, 0])),
        (.26, P((-26, 200, -196), 20, 16, -44, menton=2, vire=-156, regarde=-62, bosse=12, g=(40, 60, 590), d=(180, 170, 620), cg=(-60, 0, 510), cd=(220, 320, 610), pasG=[-6, 226, 84], planteG=[22, -150, 0], pasD=[-220, 20, 140], planteD=[30, 170, 0])),
        (.4, P((-6, 280, -120), 16, 6, -44, menton=2, vire=-236, regarde=-110, bosse=10, g=(170, 430, 650), d=(130, 520, 700), cg=(280, 320, 590), cd=(-20, 660, 720), epauleD=[-6, 18], pasG=[60, 110, 124], planteG=[46, -236, 0], pasD=[-10, 410, 68], planteD=[0, 262, 0])),
        (.5, P((-34, 306, -170), 24, -16, -56, menton=2, vire=-282, regarde=-70, bosse=10, g=(130, 330, 640), d=(-90, 500, 670), cg=(240, 210, 560), cd=(-250, 510, 640), pasG=[84, 40, 150], planteG=[54, -284, 0], pasD=[60, 400, 68], planteD=[0, 306, 0])),
        (.78, finit(50, -10, vire=-360)),
        (1, finit(20, vire=-360))], vent=9)

    # Du sol. Relevé sur un vrai uppercut (boxe, Carnegie Mellon), puis grossi : elle se ramasse sur ses jambes, le poing bas derrière la cuisse, et ce sont ses jambes qui le montent, dans le ventre puis jusqu'au-dessus de sa tête.
    a.ajout("Du sol", .56, [
        (0, CHARGEE),
        (.13, P((-6, 214, -262), 40, -14, -74, hanches=-40, menton=-2, bosse=12, g=(40, 540, 560), cg=(120, 400, 480), d=(-250, 60, 300), cd=(-230, -40, 420),
                **pieds((128, 340, 72), (124, -40, 116), (0, 10, 0), (36, 40, 0)))),
        (.24, P((-6, 260, -230), 34, -4, -34, hanches=12, menton=0, bosse=12, g=(130, 500, 580), cg=(200, 360, 490), d=(-250, 210, 280), cd=(-230, 80, 390),
                **pieds((128, 346, 68), (124, 20, 112), (0, 16, 0), (34, 26, 0)))),
        (.31, P((-2, 286, -160), 20, 6, 20, hanches=44, menton=2, g=(200, 380, 620), cg=(250, 240, 530), d=(-170, 460, 400), cd=(-200, 300, 440),
                **pieds((126, 346, 68), (122, 40, 120), (0, 22, 0), (42, 14, 0)))),
        (.37, P((4, 300, -96), 8, 10, 56, hanches=58, menton=4, g=(230, 280, 650), cg=(270, 140, 560), d=(-50, 620, 580), cd=(-130, 480, 500),
                **pieds((124, 346, 70), (120, 56, 130), (0, 26, 0), (50, 6, 0)))),
        (.48, P((6, 312, 6), -14, 10, 86, hanches=70, menton=10, g=(240, 200, 700), cg=(280, 70, 600), d=(20, 480, 1000), cd=(-10, 520, 810), epauleD=[10, 26],
                **pieds((120, 340, 104), (112, 90, 170), (32, 30, 0), (62, 0, 0)))),
        (.6, P((6, 316, -20), -10, 8, 82, hanches=64, menton=8, g=(240, 200, 690), cg=(280, 70, 590), d=(50, 450, 980), cd=(20, 510, 800), epauleD=[10, 24],
                **pieds((116, 300, 96), (106, 160, 150), (24, 26, 0), (48, 4, 0)))),
        (.82, finit(46, 0)),
        (1, finit(20))], vent=8, releve=True)

    # Le coude qui tombe : elle grimpe, le genou devant, l'avant-bras plié contre la tête, et le coude lui descend sur la nuque avec tout son poids. Les hanches cassent d'abord, le coude suit.
    a.ajout("Coude marteau", .56, [
        (0, CHARGEE),
        (.18, P((-14, 210, 40), -8, -8, -44, hanches=-14, menton=8, bosse=14, g=(120, 480, 760), cg=(190, 350, 670), d=(-120, 130, 960), cd=(-160, 250, 880), epauleD=[0, 26],
                caleG=0, caleD=0, cuisseG=[-84, 8, 0], genouG=104, piedG=[30], cuisseD=[20, 8, 0], genouD=52, piedD=[54])),
        (.28, P((-4, 262, -30), 16, 0, -6, hanches=10, menton=2, bosse=14, g=(180, 420, 700), cg=(230, 280, 610), d=(-90, 300, 940), cd=(-110, 430, 870), epauleD=[10, 24],
                **pieds((112, 350, 90), (108, -20, 150), (-8, 12, 0), (52, 14, 0)))),
        (.37, P((6, 300, -120), 42, 6, 26, hanches=20, menton=0, g=(210, 290, 600), cg=(250, 150, 520), d=(-60, 470, 820), cd=(-30, 570, 690), epauleD=[24, 6],
                **pieds((114, 360, 68), (106, -30, 140), (0, 14, 0), (52, 10, 0)))),
        (.48, P((14, 316, -230), 62, 8, 34, hanches=24, menton=-4, g=(220, 220, 480), cg=(270, 80, 430), d=(-50, 500, 540), cd=(10, 560, 400), epauleD=[22, -4],
                **pieds((116, 362, 68), (104, -30, 150), (0, 18, 0), (56, 8, 0)))),
        (.62, P((14, 304, -240), 58, 8, 44, hanches=30, menton=-2, g=(220, 210, 470), cg=(270, 70, 430), d=(-30, 480, 510), cd=(20, 510, 380), epauleD=[20, -4],
                **pieds((114, 300, 74), (100, 120, 130), (14, 22, 0), (30, 4, 0)))),
        (.84, finit(46, -30)),
        (1, finit(20))], vent=9, releve=True)

    # La mitraille : le front contre son épaule, et elle lui travaille les côtes. Droite, gauche, puis la droite de tout son poids. Le même ordre que les vrais crochets relevés, à chaque coup : les hanches repartent avant que le poing d'avant soit revenu.
    a.ajout("Mitraille", .74, [
        (0, CHARGEE),
        (.08, P((-34, 240, -200), 32, -12, -62, hanches=-6, menton=14, bosse=16, g=(60, 440, 620), cg=(150, 300, 520), d=(-260, 120, 450), cd=(-240, -10, 510),
                **pieds((122, 340, 70), (122, -60, 98), (0, 12, 0), (30, 42, 0)))),
        (.16, P((20, 290, -180), 32, 10, 46, hanches=48, menton=14, bosse=16, g=(180, 330, 620), cg=(230, 200, 520), d=(-30, 620, 590), cd=(-150, 470, 550), epauleD=[24, 4],
                **pieds((122, 344, 68), (120, -40, 116), (0, 22, 0), (46, 12, 0)))),
        (.24, P((36, 300, -200), 34, 14, 40, hanches=6, menton=14, bosse=16, g=(270, 190, 460), cg=(250, 50, 520), d=(-90, 460, 620), cd=(-170, 320, 530),
                **pieds((122, 344, 72), (120, -20, 100), (4, 26, 0), (34, 20, 0)))),
        (.32, P((-18, 310, -180), 32, -10, -44, hanches=-46, menton=14, bosse=16, g=(30, 630, 590), cg=(150, 480, 550), d=(-180, 330, 620), cd=(-230, 200, 520), epauleG=[24, 4],
                **pieds((120, 344, 96), (120, -10, 74), (30, -4, 0), (8, 38, 0)))),
        (.42, P((-40, 308, -210), 34, -16, -78, hanches=-24, menton=12, bosse=16, g=(70, 460, 620), cg=(160, 320, 530), d=(-280, 90, 440), cd=(-260, -40, 510),
                **pieds((120, 360, 82), (120, -10, 84), (8, 8, 0), (22, 42, 0)))),
        (.49, P((-4, 326, -170), 28, 0, -10, hanches=36, menton=10, bosse=14, g=(170, 390, 620), cg=(220, 250, 530), d=(-250, 310, 520), cd=(-240, 160, 540),
                **pieds((120, 398, 68), (118, 20, 110), (0, 12, 0), (36, 24, 0)))),
        (.54, P((22, 346, -140), 24, 10, 62, hanches=62, menton=8, bosse=12, g=(220, 230, 600), cg=(270, 100, 520), d=(-20, 700, 670), cd=(-110, 550, 630), epauleD=[32, 6],
                **pieds((120, 400, 68), (116, 40, 124), (0, 18, 0), (46, 8, 0)))),
        (.63, P((34, 366, -160), 30, 16, 92, hanches=78, menton=6, bosse=10, g=(230, 190, 580), cg=(280, 60, 510), d=(90, 690, 640), cd=(-20, 560, 610), epauleD=[30, 4],
                **pieds((120, 400, 70), (114, 60, 134), (0, 24, 0), (52, 0, 0)))),
        (.84, finit(70, -10)),
        (1, finit(30))], vent=8, releve=True)

    # La batte : les deux mains nouées, armées derrière l'épaule. Le pied se pose, les hanches s'ouvrent, les mains traînent encore, puis tout fauche à plat. L'ordre d'un vrai coup de batte.
    a.ajout("Batte", .54, [
        (0, CHARGEE),
        (.13, P((-44, 190, -170), 14, -14, -110, hanches=-50, menton=6, bosse=12, g=(-210, 50, 680), cg=(-70, 180, 630), d=(-270, 10, 670), cd=(-290, -100, 600),
                **pieds((124, 290, 130), (120, -90, 90), (-10, 6, 0), (26, 56, 0)))),
        (.22, P((-20, 260, -140), 14, -6, -72, hanches=14, menton=6, bosse=12, g=(-230, 170, 700), cg=(-70, 300, 650), d=(-290, 130, 690), cd=(-300, 10, 620),
                **pieds((126, 392, 70), (122, -30, 100), (0, 10, 0), (28, 40, 0)))),
        (.3, P((4, 296, -116), 16, 4, 2, hanches=54, menton=4, bosse=10, g=(-160, 480, 720), cg=(30, 470, 660), d=(-220, 460, 700), cd=(-250, 300, 630),
               **pieds((126, 394, 68), (122, 10, 112), (0, 18, 0), (38, 18, 0)))),
        (.36, P((20, 312, -110), 18, 10, 56, hanches=68, menton=4, bosse=10, g=(0, 680, 750), cg=(150, 520, 680), d=(-40, 665, 725), cd=(-140, 500, 650), epauleD=[28, 8], epauleG=[8, 8],
                **pieds((126, 394, 68), (120, 40, 122), (0, 24, 0), (46, 2, 0)))),
        (.47, P((44, 330, -150), 26, 22, 108, hanches=90, menton=2, bosse=8, g=(300, 490, 680), cg=(300, 320, 610), d=(256, 515, 655), cd=(110, 460, 600), epauleD=[28, 4],
                **pieds((126, 394, 74), (116, 80, 136), (6, 36, 0), (54, -12, 0)))),
        (.62, P((44, 316, -180), 26, 16, 92, hanches=78, menton=2, bosse=8, g=(320, 320, 560), cg=(310, 170, 540), d=(170, 480, 600), cd=(50, 390, 560),
                **pieds((122, 300, 86), (106, 220, 120), (20, 28, 0), (20, -4, 0)))),
        (.82, finit(40, -10)),
        (1, finit(20))], vent=9, releve=True)

    # Le coup de boule : elle l'attrape par le col, se cambre, tape du pied, et le tire sur son front. Ce sont ses hanches et son dos qui frappent, la nuque raide.
    a.ajout("Coup de boule", .46, [
        (0, CHARGEE),
        (.14, P((-8, 206, -170), -14, 0, -10, hanches=-4, menton=12, bosse=6, g=(90, 550, 650), cg=(180, 410, 560), d=(-90, 550, 650), cd=(-180, 410, 560), poing=.85,
                **pieds((114, 350, 76), (112, 20, 104), (-6, 10, 0), (34, 14, 0)))),
        (.24, P((0, 268, -146), 2, 0, 0, hanches=12, menton=20, bosse=6, g=(100, 500, 630), cg=(200, 350, 540), d=(-100, 500, 630), cd=(-200, 350, 540), poing=.95,
                **pieds((114, 372, 68), (112, 30, 116), (0, 12, 0), (42, 14, 0)))),
        (.32, P((0, 322, -110), 40, 0, 6, hanches=16, menton=40, bosse=4, g=(130, 420, 590), cg=(230, 270, 520), d=(-130, 420, 590), cd=(-230, 270, 520),
                **pieds((114, 372, 68), (110, 50, 130), (0, 14, 0), (50, 12, 0)))),
        (.42, P((4, 344, -136), 48, 0, 14, hanches=20, menton=40, bosse=4, g=(150, 380, 540), cg=(240, 230, 490), d=(-140, 400, 540), cd=(-240, 250, 490),
                **pieds((114, 372, 68), (108, 80, 140), (0, 16, 0), (54, 8, 0)))),
        (.8, finit(56, -10)),
        (1, finit(20))], vent=8, releve=True)

    # Dans les reins : une main claque sur le côté, elle lui tourne autour couchée dans le virage, une main au ras du sol. Et le poing lui rentre dans le dos, en crochet au corps.
    a.ajout("Dans les reins", .6, [
        (0, CHARGEE),
        (.12, P((60, 90, -270), 40, 46, -30, menton=0, g=(260, 250, 230), d=(-250, 90, 500), cg=(260, 170, 420), cd=(-240, -40, 570), poingG=.1, **pieds((170, 130, 68), (60, -160, 110), (0, 30, 0), (40, 20, 0)))),
        (.28, P((110, 80, -180), 30, 54, -30, menton=2, bosse=12, g=(330, 230, 160), d=(-140, 160, 640), cg=(330, 150, 350), cd=(-180, 20, 640), poingG=.1, mainG=[-40, 0, 0], caleG=0, caleD=0, cuisseG=[-74, 10, 0], genouG=104, piedG=[24], cuisseD=[-6, 40, 0], genouD=40, piedD=[40])),
        (.41, P((-20, 190, -200), 26, -8, -60, hanches=0, menton=4, bosse=12, g=(80, 480, 620), cg=(160, 340, 530), d=(-280, 60, 440), cd=(-250, -60, 520), **pieds((118, 370, 84), (116, -70, 100), (-6, 14, 0), (28, 40, 0)))),
        (.47, P((0, 250, -176), 24, 0, -4, hanches=44, menton=4, bosse=10, g=(160, 400, 620), cg=(220, 260, 530), d=(-250, 340, 510), cd=(-230, 190, 530), **pieds((118, 392, 68), (114, -40, 112), (0, 14, 0), (38, 20, 0)))),
        (.52, P((16, 284, -156), 22, 6, 58, hanches=62, menton=4, g=(210, 260, 610), cg=(260, 120, 520), d=(-10, 710, 600), cd=(-110, 560, 580), epauleD=[32, 0], **pieds((118, 392, 68), (110, -10, 124), (0, 18, 0), (46, 6, 0)))),
        (.62, P((28, 306, -170), 28, 12, 86, hanches=78, menton=2, g=(230, 200, 590), cg=(280, 70, 510), d=(80, 700, 590), cd=(-20, 570, 580), epauleD=[30, 0], **pieds((118, 392, 70), (108, 20, 134), (0, 24, 0), (52, -2, 0)))),
        (.84, finit(44, -10)),
        (1, finit(20))], vent=9, releve=True)

    # La torpille : l'explosion part dans son dos, et elle vole droit sur lui, tout le corps à plat derrière son poing. Le même ordre que le direct relevé (« Casse nez ») : elle se ramasse, la jambe arrière pousse, les hanches s'ouvrent, l'autre bras se retire, et le poing part le dernier.
    a.ajout("Torpille", .8, [
        (0, CHARGEE),
        (.18, P((-24, 70, -286), 50, -14, -92, hanches=-38, menton=0, bosse=14, g=(-10, 500, 440), cg=(80, 370, 410), d=(-240, -90, 430), cd=(-240, -160, 540), poingG=.6,
                **pieds((116, 250, 68), (116, -170, 112), (0, 10, 0), (44, 46, 0)))),
        (.26, P((-12, 140, -170), 52, -8, -72, hanches=0, menton=-6, bosse=12, g=(60, 560, 580), cg=(150, 430, 510), d=(-240, 10, 500), cd=(-250, -90, 580), poingG=.6,
                caleG=0, cuisseG=[-70, 8, 0], genouG=88, piedG=[24], pasD=[112, -200, 150], planteD=[60, 34, 0])),
        (.34, P((0, 190, -10), 60, 0, -20, hanches=36, menton=-14, g=(170, 440, 680), cg=(240, 320, 590), d=(-220, 330, 660), cd=(-260, 190, 610), caleG=0, caleD=0, cuisseG=[-56, 8, 0], genouG=104, piedG=[34], cuisseD=[30, 6, 0], genouD=10, piedD=[56])),
        (.42, P((14, 220, 50), 70, 6, 62, hanches=50, menton=-20, g=(240, 150, 590), cg=(270, 20, 650), d=(-6, 880, 760), cd=(-50, 730, 736), epauleD=[36, 6], caleG=0, caleD=0, cuisseG=[-26, 10, 0], genouG=96, piedG=[50], cuisseD=[20, 6, 0], genouD=6, piedD=[56])),
        (.54, P((22, 270, 6), 72, 10, 84, hanches=60, menton=-20, g=(250, 130, 560), cg=(280, 0, 620), d=(10, 900, 660), cd=(-30, 750, 650), epauleD=[36, 6], caleG=0, caleD=0, cuisseG=[-10, 10, 0], genouG=92, piedG=[50], cuisseD=[4, 6, 0], genouD=30, piedD=[50])),
        (.7, P((24, 260, -250), 50, 10, 84, hanches=62, menton=0, g=(250, 60, 460), cg=(280, -50, 560), d=(150, 580, 380), cd=(70, 480, 420), **pieds((112, 60, 130), (100, 330, 68), (52, 34, 0), (0, -6, 0)))),
        (.88, finit(40, -40)),
        (1, finit(20))], vent=9, releve=True)

    # Elle l'écrase : une explosion sous elle la jette au-dessus de lui, cambrée comme un arc, et les deux poings tombent avec tout son corps.
    a.ajout("Ecrase", .84, [
        (0, CHARGEE),
        (.12, P((0, 130, -310), 60, 0, -8, menton=0, bosse=16, g=(230, -120, 280), d=(-230, -120, 280), cg=(270, -80, 440), cd=(-270, -80, 440), poing=.2, main=[-40, 0, 0], **pieds((112, 190, 68), (112, 40, 76), (0, 12, 0), (12, 14, 0)))),
        (.27, P((0, 90, 300), 4, 0, 0, menton=4, bosse=20, g=(130, 180, 1200), d=(-130, 180, 1200), cg=(200, 120, 1080), cd=(-200, 120, 1080), caleG=0, caleD=0, cuisseG=[24, 4, 0], genouG=34, piedG=[56], cuisseD=[-56, 4, 0], genouD=96, piedD=[50])),
        (.4, P((0, 110, 470), -42, 0, 0, menton=10, partage=(.3, .3, .4), g=(30, -180, 1360), d=(-30, -180, 1360), cg=(150, -60, 1360), cd=(-150, -60, 1360), epaule=[-8, 30], main=[-40, 0, 0], caleG=0, caleD=0, cuisse=[26, 12, 0], genou=116, pied=[50])),
        (.54, P((0, 230, 60), 62, 0, 0, menton=-6, g=(30, 560, 780), d=(-30, 560, 780), cg=(130, 420, 800), cd=(-130, 420, 800), epaule=[26, 2], caleG=0, caleD=0, cuisse=[-40, 14, 0], genou=84, pied=[30])),
        (.62, P((0, 262, -330), 88, 0, 0, menton=-20, g=(40, 500, 60), d=(-40, 500, 60), cg=(160, 400, 220), cd=(-160, 400, 220), epaule=[22, -8], **pieds((140, 180, 68), (140, 120, 80), (0, 30, 0), (10, 30, 0)))),
        (.78, P((0, 256, -310), 78, 0, 6, menton=-14, g=(70, 480, 80), d=(-60, 470, 80), cg=(180, 370, 240), cd=(-170, 360, 240), epaule=[20, -8], **pieds((140, 190, 68), (140, 100, 84), (0, 30, 0), (12, 30, 0)))),
        (1, finit(20))], vent=9)

    # L'arrache : l'uppercut relevé (« Du sol »), mais elle racle le sol du poing, et ses jambes le remontent si fort que ça l'arrache du sol : elle décolle aussi.
    a.ajout("Arrache", .74, [
        (0, CHARGEE),
        (.17, P((-10, 200, -300), 46, -16, -80, hanches=-44, menton=0, bosse=12, g=(60, 500, 520), cg=(140, 360, 430), d=(-260, 40, 210), cd=(-240, -50, 350), poingG=.6,
                **pieds((128, 330, 68), (124, -50, 112), (0, 12, 0), (38, 44, 0)))),
        (.28, P((-6, 262, -230), 30, -4, -24, hanches=22, menton=2, bosse=12, g=(150, 480, 580), cg=(210, 340, 480), d=(-230, 290, 270), cd=(-220, 140, 390),
                **pieds((128, 336, 68), (122, 0, 112), (0, 18, 0), (36, 24, 0)))),
        (.38, P((0, 292, -120), 8, 6, 44, hanches=56, menton=4, g=(230, 280, 640), cg=(270, 140, 550), d=(-30, 620, 600), cd=(-110, 480, 490), epauleD=[18, 10],
                **pieds((126, 336, 72), (118, 40, 130), (4, 24, 0), (54, 6, 0)))),
        (.5, P((10, 300, 130), -26, 8, 78, hanches=64, menton=4, g=(230, 230, 760), cg=(280, 100, 660), d=(10, 400, 1180), cd=(-20, 450, 980), epauleD=[6, 30], caleG=0, caleD=0, cuisseG=[16, 6, 0], genouG=22, piedG=[56], cuisseD=[-70, 6, 0], genouD=108, piedD=[46])),
        (.66, P((14, 300, 80), -20, 10, 80, hanches=66, menton=4, g=(230, 230, 710), cg=(280, 100, 610), d=(30, 400, 1110), cd=(0, 450, 910), epauleD=[6, 26], caleG=0, caleD=0, cuisseG=[4, 6, 0], genouG=40, piedG=[52], cuisseD=[-54, 6, 0], genouD=100, piedD=[40])),
        (.86, finit(60, -30)),
        (1, finit(30))], vent=9, releve=True)
