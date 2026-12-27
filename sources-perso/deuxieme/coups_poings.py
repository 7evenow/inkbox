"""Ses poings, ses coudes et son front.

Elle ne boxe pas, elle se jette. Chaque coup part des jambes, et l'emporte trop loin : ce trop loin est déjà l'élan du suivant. Presque tous la font avancer d'un pas, et le pied claque au sol en même temps que le poing.
"""
from bagarre import CHARGEE, P, finit, pieds


def poings(a):
    # Le grand swing : elle se cambre, le poing loin derrière la tête, et se jette tout entière dessus. Le poing passe, elle manque de tomber avec, une jambe en l'air derrière elle.
    a.ajout("Grand swing", .5, [
        (0, CHARGEE),
        (.15, P((-46, 70, -120), -4, -16, -96, menton=10, bosse=10, g="vise", d="arme", poingG=.3, mainD=[-20, 0, 0],
                **pieds((106, 262, 130), (108, -170, 72), (-22, 6, 0), (6, 52, 0)))),
        (.25, P((-6, 176, -90), 10, -12, -20, menton=6, bosse=8, g="garde", d="traine", mainD=[-30, 0, 0],
                **pieds((104, 372, 72), (86, -160, 104), (-6, 12, 0), (44, 26, 0)))),
        (.34, P((26, 262, -44), 16, -10, 66, menton=6, bosse=4, g="hanche", d=(-10, 780, 730), cd=(-110, 480, 640), epauleD=[34, 4],
                **pieds((104, 372, 68), (74, -130, 140), (0, 14, 0), (62, 0, 0)))),
        (.43, P((44, 290, -96), 30, 6, 102, menton=2, g="loin", d="travers", epauleD=[30, 0],
                **pieds((106, 372, 68), (66, -100, 180), (4, 20, 0), (66, -6, 0)))),
        (.58, P((40, 266, -180), 44, 16, 104, menton=0, g="loin", d="travers bas",
                **pieds((106, 300, 84), (56, 60, 190), (24, 32, 0), (40, -4, 0)))),
        (.8, finit(44, -20)),
        (1, finit(20))], vent=9)

    # Le direct d'épaule : elle se ramasse, et enfonce la porte. Le pied claque devant, l'épaule passe, et le poing au bout. Le plus vif.
    a.ajout("Casse nez", .42, [
        (0, CHARGEE),
        (.12, P((-38, 120, -262), 56, -20, -94, menton=0, bosse=14, g=(50, 420, 680), d=(-210, -60, 590), cg=(130, 270, 570), cd=(-270, -170, 640), poingG=.3, mainD=[-30, 0, 0],
                **pieds((104, 292, 68), (102, -90, 150), (0, 14, 0), (40, 34, 0)))),
        (.3, P((22, 262, -176), 30, -4, 68, menton=2, g=(220, 60, 620), d=(-20, 740, 730), cg=(270, -50, 600), cd=(-110, 560, 700), epauleD=[42, 12], mainD=[4, 0, 0],
               **pieds((92, -190, 140), (92, 356, 68), (58, 20, 0), (-6, 2, 0)))),
        (.41, P((52, 312, -204), 44, 24, 112, menton=0, g=(240, -100, 640), d=(190, 690, 610), cg=(280, -160, 600), cd=(70, 590, 640), epauleD=[38, 0], mainD=[30, 0, 0],
                **pieds((96, -130, 170), (92, 352, 68), (60, 24, 0), (0, 0, 0)))),
        (.56, P((40, 290, -180), 40, 24, 104, menton=0, g=(250, -110, 580), d=(270, 470, 500), cg=(290, -150, 570), cd=(220, 450, 590), mainD=[20, 0, 0],
                **pieds((110, 60, 180), (92, 330, 72), (50, 24, 0), (6, 0, 0)))),
        (.78, finit(54, -10)),
        (1, finit(20))], vent=8, mains=dict(d=[(.21, (-190, 260, 690))]))

    # Le crochet de chantier : tout son poids sur la hanche droite, et le bras part au large, à l'horizontale, comme une barre de fer. Le corps bascule derrière.
    a.ajout("Crochet lourd", .5, [
        (0, CHARGEE),
        (.15, P((-92, 110, -252), 26, -54, -104, menton=4, bosse=14, g=(50, 380, 740), d=(-410, -80, 540), cg=(120, 240, 600), cd=(-340, -100, 610), poingG=.3, mainD=[-40, 0, 0],
                **pieds((126, 290, 68), (128, -110, 90), (0, 18, 0), (26, 54, 0)))),
        (.34, P((34, 220, -128), 14, 34, 50, menton=4, g=(260, 30, 700), d=(-70, 660, 800), cg=(280, -90, 620), cd=(-210, 470, 800), epauleD=[26, 24], mainD=[10, 0, 0], poingG=.6,
                **pieds((112, 330, 76), (96, -60, 140), (14, 34, 0), (58, -20, 0)))),
        (.44, P((84, 250, -190), 32, 60, 122, menton=2, g=(260, -120, 660), d=(350, 430, 610), cg=(290, -150, 590), cd=(210, 480, 700), epauleD=[30, 8], mainD=[36, 0, 0], poingG=.5,
                **pieds((114, 330, 94), (60, 90, 200), (30, 50, 0), (40, -20, 0)))),
        (.6, P((60, 250, -226), 44, 40, 106, menton=2, g=(260, -160, 560), d=(330, 260, 480), cg=(290, -160, 570), cd=(260, 330, 560), mainD=[20, 0, 0],
               **pieds((110, 220, 100), (90, 270, 90), (30, 30, 0), (4, -4, 0)))),
        (.8, finit(36, -10)),
        (1, finit(14))], vent=9, mains=dict(d=[(.25, (-410, 280, 720))]))

    # Le coude retourné : l'élan continue. Elle tourne sur un pied, basse et large comme un compas, et le coude arrive avec tout le tour, l'autre main qui pousse derrière.
    a.ajout("Coude retourne", .54, [
        (0, CHARGEE),
        (.13, P((-10, 190, -256), 50, 0, -42, menton=2, vire=-74, bosse=14, g=(-130, 270, 590), d=(50, 170, 650), cg=(-160, 170, 480), pasG=[0, 252, 74], planteG=[4, -60, 0], pasD=[10, -170, 112], planteD=[36, 84, 0])),
        (.26, P((-30, 196, -226), 30, 26, -40, menton=2, vire=-156, regarde=-62, bosse=14, g=(110, 130, 640), d=(120, 270, 760), cg=(170, 20, 560), cd=(190, 370, 730), pasG=[-6, 226, 84], planteG=[22, -150, 0], pasD=[-220, 20, 140], planteD=[30, 170, 0])),
        (.4, P((-6, 276, -176), 36, 8, -44, menton=0, vire=-236, regarde=-110, bosse=14, g=(80, 470, 760), d=(110, 480, 790), cg=(260, 370, 690), cd=(-20, 670, 780), epauleD=[-6, 24], pasG=[50, 90, 130], planteG=[46, -236, 0], pasD=[-10, 410, 68], planteD=[0, 262, 0])),
        (.5, P((-46, 300, -226), 42, -30, -56, menton=0, vire=-282, regarde=-70, bosse=10, g=(110, 340, 720), d=(-140, 470, 700), cg=(270, 240, 650), cd=(-280, 450, 650), pasG=[84, 20, 170], planteG=[54, -284, 0], pasD=[60, 400, 68], planteD=[0, 306, 0])),
        (.78, finit(50, -10, vire=-360)),
        (1, finit(20, vire=-360))], vent=9)

    # Du sol : une main par terre, le poing qui racle derrière, et tout remonte dans le ventre, en vrille, jusqu'au-dessus de sa tête. Ses jambes la décollent.
    a.ajout("Du sol", .54, [
        (0, CHARGEE),
        (.17, P((76, 176, -360), 78, 26, -82, menton=-6, bosse=10, g=(210, 440, 34), d=(-340, -130, 220), cg=(240, 300, 220), cd=(-290, -130, 420), epauleG=[24, -10], poingG=.1, mainG=[-50, 0, 0], mainD=[-36, 0, 0],
                **pieds((134, 300, 68), (124, -190, 118), (0, 28, 0), (50, 42, 0)))),
        (.37, P((-8, 270, -168), 26, -22, 52, menton=2, g=(250, 60, 640), d=(-10, 650, 590), cg=(280, -70, 600), cd=(-130, 440, 460), epauleD=[28, 0], mainD=[-20, 0, 0], poingG=.6,
                **pieds((110, 270, 100), (96, 0, 130), (36, 40, 0), (50, -10, 0)))),
        (.48, P((-20, 290, 14), -24, -6, 104, menton=0, g=(250, -110, 600), d=(60, 400, 1100), cg=(280, -170, 640), cd=(40, 400, 910), epauleD=[6, 32], mainD=[20, 0, 0], poingG=.5,
                **pieds((104, 200, 156), (70, 230, 260), (62, 46, 0), (30, -10, 0)))),
        (.6, P((-16, 300, -20), -10, -4, 100, menton=2, g=(250, -140, 560), d=(150, 380, 1000), cg=(280, -170, 610), cd=(130, 390, 830), epauleD=[6, 24], mainD=[10, 0, 0],
               **pieds((108, 60, 140), (92, 300, 130), (56, 40, 0), (-6, -4, 0)))),
        (.82, finit(46, 0)),
        (1, finit(20))], vent=8, mains=dict(d=[(.28, (-250, 350, 200))]))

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

    # La torpille : l'explosion part dans son dos, et elle vole droit sur lui, tout le corps à plat derrière son poing.
    a.ajout("Torpille", .8, [
        (0, CHARGEE),
        (.18, P((-34, 30, -290), 60, -18, -98, menton=0, bosse=16, g=(20, 340, 420), d=(-270, -240, 370), cg=(110, 200, 400), cd=(-280, -170, 480), poingG=.2, mainD=[-40, 0, 0], **pieds((110, 190, 68), (114, -200, 104), (0, 14, 0), (38, 46, 0)))),
        (.3, P((-6, 130, -90), 62, -10, -50, menton=-10, bosse=14, g=(110, 330, 600), d=(-300, -80, 640), cg=(190, 190, 580), cd=(-280, -80, 660), caleG=0, caleD=0, cuisseG=[-64, 6, 0], genouG=96, piedG=[30], cuisseD=[32, 8, 0], genouD=24, piedD=[54])),
        (.42, P((16, 210, 60), 76, 6, 66, menton=-20, g=(240, 0, 620), d=(-6, 870, 780), cg=(270, -40, 700), epauleD=[40, 10], poingG=.5, caleG=0, caleD=0, cuisseG=[26, 10, 0], genouG=76, piedG=[56], cuisseD=[10, 6, 0], genouD=6, piedD=[56])),
        (.54, P((26, 270, 10), 78, 12, 100, menton=-20, g=(250, -40, 600), d=(60, 890, 660), cg=(280, -80, 690), epauleD=[38, 6], poingG=.4, caleG=0, caleD=0, cuisseG=[16, 10, 0], genouG=88, piedG=[54], cuisseD=[6, 6, 0], genouD=30, piedD=[54])),
        (.7, P((26, 260, -260), 62, 12, 98, menton=0, g=(240, -60, 460), d=(170, 560, 330), cg=(280, -100, 560), cd=(90, 480, 420), **pieds((112, 60, 130), (100, 330, 68), (52, 34, 0), (0, -6, 0)))),
        (1, finit(20))], vent=9)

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
