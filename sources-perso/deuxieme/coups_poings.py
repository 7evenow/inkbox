"""Ses poings, ses coudes et son front.

Elle ne boxe pas, elle se jette. Chaque coup part des jambes, et l'emporte trop loin : ce trop loin est déjà l'élan du suivant. Presque tous la font avancer d'un pas, et le pied claque au sol en même temps que le poing.
"""
from bagarre import CHARGEE, P, finit, pieds


def poings(a):
    # Le grand swing : elle se cambre, le poing loin derrière la tête, et se jette tout entière dessus. Le poing s'écrase, le bras verrouillé derrière, et tout son poids continue : elle manque de tomber avec, une jambe en l'air.
    a.ajout("Grand swing", .5, [
        (0, CHARGEE),
        (.15, P((-46, 70, -120), -4, -16, -96, menton=10, bosse=10, g="vise", d="arme", poingG=.3, mainD=[-20, 0, 0],
                **pieds((106, 262, 130), (108, -170, 72), (-22, 6, 0), (6, 52, 0)))),
        (.25, P((-6, 176, -90), 10, -12, -20, menton=6, bosse=8, g="garde", d="traine+10 0 90", mainD=[-30, 0, 0],
                **pieds((104, 372, 72), (86, -160, 104), (-6, 12, 0), (44, 26, 0)))),
        (.34, P((26, 262, -44), 16, -10, 62, menton=6, bosse=4, frappe="d", g="hanche", d=(-10, 780, 730), cd=(-130, 480, 690), epauleD=[34, 4],
                **pieds((104, 372, 68), (74, -130, 140), (0, 14, 0), (62, 0, 0)))),
        (.72, P((44, 290, -160), 38, 6, 100, menton=0, g="loin", d="garde+-20 60 -60",
                **pieds((106, 340, 76), (58, 20, 190), (14, 28, 0), (52, -4, 0)))),
        (1, finit(20))], vent=9)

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

    # Le coude retourné : l'élan continue. Elle tourne sur un pied, basse et large comme un compas, et le coude arrive avec tout le tour, l'autre main qui pousse derrière.
    a.ajout("Coude retourne", .54, [
        (0, CHARGEE),
        (.13, P((-10, 190, -256), 50, 0, -42, menton=2, vire=-74, bosse=14, g=(-130, 270, 590), d=(50, 170, 650), cg=(-160, 170, 480), pasG=[0, 252, 74], planteG=[4, -60, 0], pasD=[10, -170, 112], planteD=[36, 84, 0])),
        (.26, P((-30, 196, -226), 30, 26, -40, menton=2, vire=-156, regarde=-62, bosse=14, g=(110, 130, 640), d=(120, 270, 760), cg=(170, 20, 560), cd=(190, 370, 730), pasG=[-6, 226, 84], planteG=[22, -150, 0], pasD=[-220, 20, 140], planteD=[30, 170, 0])),
        (.4, P((-6, 276, -176), 36, 8, -44, menton=0, vire=-236, regarde=-110, bosse=14, g=(80, 470, 760), d=(110, 480, 790), cg=(260, 370, 690), cd=(-20, 670, 780), epauleD=[-6, 24], pasG=[50, 90, 130], planteG=[46, -236, 0], pasD=[-10, 410, 68], planteD=[0, 262, 0])),
        (.5, P((-46, 300, -226), 42, -30, -56, menton=0, vire=-282, regarde=-70, bosse=10, g=(110, 340, 720), d=(-140, 470, 700), cg=(270, 240, 650), cd=(-280, 450, 650), pasG=[84, 20, 170], planteG=[54, -284, 0], pasD=[60, 400, 68], planteD=[0, 306, 0])),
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

    # Le coude qui tombe : elle grimpe sur lui, se cambre, et le coude lui descend sur la nuque avec tout son poids.
    a.ajout("Coude marteau", .56, [
        (0, CHARGEE),
        (.18, P((-24, 180, 60), -16, -16, -60, menton=8, bosse=18, g=(80, 330, 980), d=(-170, 60, 1130), cg=(150, 200, 880), cd=(-220, -10, 1000), epauleD=[-8, 32], poingG=.3, mainD=[-30, 0, 0],
                caleG=0, caleD=0, cuisseG=[-88, 8, 0], genouG=108, piedG=[30], cuisseD=[24, 8, 0], genouD=66, piedD=[54])),
        (.37, P((6, 292, -120), 50, 8, 40, menton=-2, g=(230, 60, 680), d=(-30, 370, 1000), cg=(270, -50, 620), cd=(-20, 530, 810), epauleD=[26, 10], poingG=.5,
                **pieds((108, 336, 68), (78, -90, 170), (0, 14, 0), (58, 8, 0)))),
        (.48, P((22, 310, -290), 78, 14, 60, menton=-8, g=(250, -40, 520), d=(20, 400, 480), cg=(280, -90, 520), cd=(20, 500, 290), epauleD=[24, -10], poingG=.5,
                **pieds((112, 340, 68), (72, -60, 200), (0, 20, 0), (64, 0, 0)))),
        (.62, P((20, 290, -300), 74, 14, 60, menton=-6, g=(250, -60, 420), d=(30, 380, 430), cg=(280, -80, 460), cd=(40, 460, 270), epauleD=[24, -10],
                **pieds((110, 230, 74), (86, 140, 140), (14, 22, 0), (26, 0, 0)))),
        (.82, finit(46, -30)),
        (1, finit(20))], vent=9)

    # La mitraille : le front contre son épaule, et elle lui travaille les côtes. Droite, gauche, puis la droite de tout son poids, sans relever la tête.
    a.ajout("Mitraille", .74, [
        (0, CHARGEE),
        (.08, P((-60, 210, -230), 44, -20, -66, menton=20, bosse=20, g=(110, 380, 600), d=(-320, 130, 470), cg=(190, 240, 530), cd=(-310, -20, 570), mainD=[-20, 0, 0],
                **pieds((120, 330, 68), (120, -130, 92), (0, 20, 0), (30, 42, 0)))),
        (.16, P((36, 280, -206), 44, 14, 52, menton=22, bosse=20, g=(300, 150, 500), d=(-40, 620, 590), cg=(300, 0, 560), cd=(-210, 460, 600), epauleD=[26, 6],
                **pieds((118, 340, 68), (110, -90, 130), (4, 26, 0), (52, 10, 0)))),
        (.24, P((62, 290, -240), 46, 20, 68, menton=22, bosse=20, g=(340, 170, 480), d=(40, 520, 590), cg=(310, 10, 560), cd=(-120, 400, 570), mainG=[-20, 0, 0],
                **pieds((118, 340, 74), (108, -40, 110), (10, 30, 0), (44, 14, 0)))),
        (.32, P((-34, 300, -204), 44, -14, -50, menton=22, bosse=20, g=(40, 640, 590), d=(-310, 160, 490), cg=(210, 480, 600), cd=(-300, 20, 560), epauleG=[26, 6],
                **pieds((112, 330, 110), (114, 20, 72), (40, 0, 0), (10, 34, 0)))),
        (.42, P((-74, 300, -270), 54, -34, -92, menton=18, bosse=22, g=(-10, 500, 560), d=(-390, 40, 350), cg=(130, 390, 540), cd=(-350, -70, 470), mainD=[-30, 0, 0],
                **pieds((114, 330, 80), (118, -10, 74), (14, 14, 0), (18, 44, 0)))),
        (.54, P((36, 340, -160), 38, 8, 66, menton=16, bosse=16, g=(300, 90, 580), d=(-20, 710, 680), cg=(300, -40, 570), cd=(-150, 520, 620), epauleD=[36, 6],
                **pieds((108, 400, 68), (78, -100, 170), (0, 16, 0), (64, 0, 0)))),
        (.62, P((62, 364, -196), 48, 24, 104, menton=10, bosse=12, g=(290, 10, 560), d=(160, 670, 630), cg=(300, -80, 570), cd=(30, 530, 590), epauleD=[34, 0], mainD=[20, 0, 0],
                **pieds((108, 400, 68), (70, -40, 210), (4, 22, 0), (70, -6, 0)))),
        (.84, finit(70, -10)),
        (1, finit(30))], vent=8, mains=dict(d=[(.48, (-270, 380, 480))]))

    # La batte : les deux mains nouées, elle le frappe comme on défonce une porte de voiture.
    a.ajout("Batte", .54, [
        (0, CHARGEE),
        (.17, P((-76, 70, -176), 0, -32, -132, menton=8, bosse=16, g=(-190, -160, 790), d=(-230, -190, 770), cg=(-80, 60, 770), cd=(-310, -60, 740), mainD=[-20, 0, 0],
                **pieds((112, 250, 170), (118, -170, 76), (-22, 8, 0), (10, 60, 0)))),
        (.36, P((40, 226, -150), 20, 22, 72, menton=4, g=(0, 660, 790), d=(-30, 640, 760), cg=(170, 470, 760), cd=(-160, 440, 720), epauleD=[30, 14], epauleG=[10, 10],
                **pieds((112, 350, 72), (90, -90, 150), (8, 24, 0), (62, -10, 0)))),
        (.46, P((76, 256, -214), 40, 50, 132, menton=2, g=(370, 270, 650), d=(340, 300, 620), cg=(340, 90, 660), cd=(170, 380, 640), epauleD=[34, 0],
                **pieds((114, 348, 90), (70, 40, 220), (26, 46, 0), (50, -16, 0)))),
        (.6, P((62, 260, -240), 48, 40, 120, menton=2, g=(350, 170, 520), d=(320, 230, 490), cg=(330, 20, 580), cd=(210, 310, 540),
               **pieds((112, 240, 96), (96, 230, 110), (28, 34, 0), (10, -6, 0)))),
        (.8, finit(40, -10)),
        (1, finit(20))], vent=9, mains=dict(d=[(.27, (-330, 220, 790))], g=[(.27, (-290, 240, 810))]))

    # Le coup de boule : elle rejette la tête, tape du pied, et le front lui remonte dans le menton avec toutes ses jambes. Rien de plus sale.
    a.ajout("Coup de boule", .46, [
        (0, CHARGEE),
        (.15, P((-14, 90, -240), -30, 0, -30, menton=26, bosse=4, g=(270, 200, 470), d=(-290, 110, 440), cg=(290, 40, 480), cd=(-300, -20, 460), poing=.4, main=[-20, 0, 0],
                **pieds((112, 280, 70), (104, 70, 200), (-6, 14, 0), (24, 20, 0)))),
        (.32, P((0, 320, -86), 46, 0, 18, menton=60, bosse=-6, g=(270, -110, 640), d=(-270, -110, 640), cg=(290, -40, 560), cd=(-290, -40, 560), poing=.6, main=[20, 0, 0],
                **pieds((104, -110, 170), (96, 360, 68), (60, 18, 0), (0, 6, 0)))),
        (.42, P((6, 356, -130), 62, 0, 30, menton=56, bosse=-6, g=(290, -160, 720), d=(-290, -160, 720), cg=(300, -70, 620), cd=(-300, -70, 620), poing=.6, main=[30, 0, 0],
                **pieds((106, -60, 220), (96, 360, 68), (68, 20, 0), (0, 8, 0)))),
        (.56, P((22, 320, -170), 44, 12, 64, menton=20, bosse=10, g=(270, 40, 640), d=(-90, 460, 620), cg=(290, -50, 570), cd=(-220, 260, 580),
                **pieds((108, 100, 190), (96, 350, 68), (44, 22, 0), (0, 8, 0)))),
        (.8, finit(56, -10)),
        (1, finit(20))], vent=8)

    # ================================================================ avec une explosion
    # Dans les reins : une main claque sur le côté, elle lui tourne autour couchée dans le virage, une main au ras du sol. Et le poing lui rentre dans le dos.
    a.ajout("Dans les reins", .6, [
        (0, CHARGEE),
        (.12, P((60, 90, -270), 40, 46, -30, menton=0, g=(260, 250, 230), d=(-300, 60, 560), cg=(260, 170, 420), cd=(-250, 0, 640), epauleD=[0, 16], poingG=.1, **pieds((170, 130, 68), (60, -160, 110), (0, 30, 0), (40, 20, 0)))),
        (.3, P((130, 60, -180), 30, 62, -30, menton=2, bosse=14, g=(340, 210, 130), d=(-220, 0, 740), cg=(340, 130, 340), poingG=.1, mainG=[-40, 0, 0], caleG=0, caleD=0, cuisseG=[-74, 10, 0], genouG=104, piedG=[24], cuisseD=[-6, 40, 0], genouD=40, piedD=[40])),
        (.41, P((-40, 130, -230), 44, -32, -96, menton=2, bosse=14, g=(50, 400, 660), d=(-330, -90, 400), cg=(130, 260, 560), cd=(-310, -110, 560), poingG=.3, mainD=[-40, 0, 0], **pieds((112, 320, 110), (112, -140, 90), (-12, 14, 0), (24, 50, 0)))),
        (.52, P((18, 262, -180), 34, -8, 72, menton=2, g=(270, -20, 640), d=(-6, 710, 600), cg=(280, -110, 580), epauleD=[36, -2], poingG=.6, **pieds((106, 390, 68), (74, -210, 150), (0, 14, 0), (64, -2, 0)))),
        (.62, P((34, 286, -200), 42, 10, 102, menton=2, g=(250, -120, 640), d=(110, 670, 600), cg=(280, -150, 570), epauleD=[34, -2], poingG=.5, **pieds((106, 390, 68), (66, -160, 200), (0, 20, 0), (70, -8, 0)))),
        (.84, finit(44, -10)),
        (1, finit(20))], vent=9)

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

    # L'arrache : elle racle le sol du poing, et le remonte dans le ventre avec toutes ses jambes. Ça l'arrache du sol, et elle décolle aussi.
    a.ajout("Arrache", .74, [
        (0, CHARGEE),
        (.2, P((-64, 110, -330), 68, -22, -96, menton=-2, bosse=14, g=(100, 450, 560), d=(-300, -240, 110), cg=(180, 300, 430), cd=(-300, -200, 330), poingG=.2, mainD=[-40, 0, 0], **pieds((114, 290, 68), (122, -180, 108), (0, 14, 0), (42, 56, 0)))),
        (.38, P((-6, 270, -110), 14, -12, 48, menton=4, g=(260, 30, 660), d=(-6, 620, 600), cg=(280, -90, 600), cd=(-110, 430, 430), epauleD=[22, 2], poingG=.6, mainD=[-20, 0, 0], **pieds((104, 260, 90), (92, -20, 140), (24, 22, 0), (58, -12, 0)))),
        (.5, P((14, 284, 130), -34, 10, 74, menton=-6, g=(260, -120, 580), d=(10, 340, 1210), cg=(280, -170, 640), epauleD=[6, 32], poingG=.4, mainD=[20, 0, 0], caleG=0, caleD=0, cuisseG=[20, 6, 0], genouG=22, piedG=[56], cuisseD=[-70, 6, 0], genouD=108, piedD=[46])),
        (.66, P((16, 284, 80), -26, 12, 78, menton=-2, g=(260, -140, 560), d=(30, 350, 1150), cg=(280, -170, 620), epauleD=[6, 28], poingG=.4, caleG=0, caleD=0, cuisseG=[6, 6, 0], genouG=40, piedG=[52], cuisseD=[-54, 6, 0], genouD=100, piedD=[40])),
        (.86, finit(60, -30)),
        (1, finit(30))], vent=9, mains=dict(d=[(.29, (-280, 330, 200))]))
