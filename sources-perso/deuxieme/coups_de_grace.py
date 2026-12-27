"""Ses coups de grâce : des scènes réglées à deux, comme des cascades. Un seul geste du premier choc au dernier, sans jamais s'arrêter.

Les moments sont en secondes, et zéro est celui où elle le touche : c'est l'horloge des partitions du jeu, `scenes-des-poings.ts` et `scenes-des-pieds.ts`. Là où elle va, et quand elle quitte le sol, c'est la partition qui le dit : ici, il n'y a que son corps.
"""
from bagarre import CHARGEE, LIBRES, P, finit, pieds, pivote


def scene(a, nom, arrive, duree, suite, vent=9, mains=None):
    """`arrive` : elle commence ce temps-là avant de le toucher. `duree` : elle finit celui-ci après."""
    def part(quand):
        return (arrive + quand) / (arrive + duree)
    a.ajout(nom, arrive + duree, [(part(t), q) for t, q in suite], vent=vent, mains={k: [(part(t), ou) for t, ou in v] for k, v in (mains or {}).items()})


def coups_de_grace(a):
    # Le passage à tabac : son front, puis droite au ventre, gauche au large, et une droite qu'une explosion lance ; elle le fait reculer d'un pas à chaque coup.
    # Une autre dans sa gauche le décolle. Il retombe plié sur sa paume tendue, elle s'enfonce sous lui, et elle lâche tout. Le recul la jette en arrière, une main par terre.
    scene(a, "Passage a tabac", .2, 1.75, [
        (-.2, CHARGEE),
        (-.1, P((-10, 150, -250), 26, 0, -14, menton=22, bosse=8, g=(80, 600, 700), d=(-90, 560, 730), cg=(200, 420, 610), cd=(-220, 380, 640), poing=.1, main=[-24, 0, 0], **pieds((104, 300, 70), (100, -60, 190), (0, 14, 0), (34, 20, 0)))),
        (-.045, P((-6, 190, -200), -24, 0, -4, menton=30, bosse=4, g=(76, 560, 780), d=(-76, 560, 780), cg=(240, 420, 700), cd=(-240, 420, 700), **pieds((104, 180, 80), (98, 220, 170), (14, 14, 0), (8, 12, 0)))),
        (0, P((0, 330, -90), 50, 0, 8, menton=60, bosse=-6, g=(84, 640, 780), d=(-84, 640, 780), cg=(280, 520, 690), cd=(-280, 520, 690), **pieds((104, -110, 170), (96, 360, 68), (60, 18, 0), (0, 6, 0)))),
        (.05, P((0, 350, -136), 62, -6, -10, menton=52, bosse=-2, g=(70, 660, 740), d=(-190, 420, 620), cg=(260, 520, 640), cd=(-310, 260, 600), **pieds((104, 60, 190), (96, 330, 68), (50, 18, 0), (0, 6, 0)))),
        # La droite au ventre, très bas, sa gauche encore dans son col.
        (.11, P((-70, 220, -260), 44, -34, -92, menton=8, bosse=18, g=(50, 650, 720), d=(-350, -40, 420), cg=(190, 480, 600), cd=(-330, -90, 500), poingG=1, mainD=[-30, 0, 0], **pieds((108, 330, 90), (104, 150, 68), (-6, 14, 0), (18, 26, 0)))),
        (.17, P((40, 310, -230), 44, 14, 62, menton=10, bosse=16, g=(150, 500, 740), d=(-20, 730, 560), cg=(280, 330, 640), cd=(-190, 540, 540), epauleD=[36, 0], **pieds((108, 380, 68), (84, -170, 140), (0, 16, 0), (60, 4, 0)))),
        # La gauche au large, à toute volée.
        (.24, P((92, 250, -250), 34, 46, 100, menton=4, bosse=16, g=(400, -60, 560), d=(150, 560, 560), cg=(340, -90, 610), cd=(10, 460, 560), mainG=[-40, 0, 0], **pieds((112, 270, 68), (92, 90, 180), (4, 30, 0), (30, 6, 0)))),
        (.31, P((-34, 270, -110), 14, -30, -56, menton=4, bosse=10, g=(60, 680, 810), d=(-280, 40, 700), cg=(210, 480, 800), cd=(-300, -80, 620), epauleG=[28, 24], mainG=[10, 0, 0], poingD=.6, **pieds((92, -120, 150), (104, 370, 72), (60, 18, 0), (10, 30, 0)))),
        # Toute tordue, le poing droit loin derrière : l'explosion part dans son dos et le lance.
        (.385, P((-104, 210, -240), 16, -50, -132, menton=8, bosse=16, g=(-250, 440, 700), d=(-330, -330, 620), cg=(-60, 520, 690), cd=(-320, -190, 660), poingG=.6, mainD=[-46, 0, 0], **pieds((108, 160, 190), (112, 280, 68), (10, 6, 0), (10, 52, 0)))),
        (.45, P((30, 330, -120), 34, 24, 74, menton=0, bosse=8, g=(270, -40, 640), d=(-6, 780, 810), cg=(280, -150, 610), cd=(-120, 590, 800), epauleD=[42, 16], poingG=.6, mainD=[8, 0, 0], **pieds((104, 420, 68), (56, -230, 190), (0, 14, 0), (66, -6, 0)))),
        (.51, P((70, 350, -210), 56, 46, 126, menton=-4, bosse=8, g=(240, -200, 740), d=(330, 580, 520), cg=(280, -200, 620), cd=(180, 590, 630), epauleD=[30, -6], poingG=.5, mainD=[34, 0, 0], **pieds((108, 380, 68), (60, 0, 270), (6, 30, 0), (60, -14, 0)))),
        # Le poing gauche racle le sol, et remonte sous son menton : une explosion dedans.
        (.56, P((74, 260, -340), 66, 34, 104, menton=-4, bosse=14, g=(340, 0, 90), d=(60, 530, 420), cg=(330, -60, 300), cd=(-40, 420, 480), poingD=.3, mainG=[-36, 0, 0], **pieds((116, 180, 80), (108, 250, 110), (20, 40, 0), (0, 10, 0)))),
        (.62, P((10, 290, -90), 8, 12, -46, menton=6, g=(10, 640, 760), d=(-260, 40, 620), cg=(130, 450, 580), cd=(-290, -80, 600), epauleG=[24, 6], poingD=.6, mainG=[-20, 0, 0], **pieds((92, -60, 150), (104, 330, 76), (58, 12, 0), (10, 22, 0)))),
        (.675, P((-14, 260, 0), -30, -12, -80, menton=-6, bosse=6, g=(-20, 350, 1200), d=(-300, -120, 560), cg=(-10, 380, 980), cd=(-300, -170, 640), epauleG=[6, 34], poingD=.2, mainD=[-30, 0, 0], **pieds((92, 40, 160), (104, 330, 110), (58, 10, 0), (36, 24, 0)))),
        # Il retombe sur sa paume. Elle encaisse son poids, puis s'enfonce sous lui, l'autre main serrée sur son poignet.
        (.74, P((-20, 330, -190), 16, -6, 58, menton=2, bosse=10, g=(140, 420, 700), d=(-10, 780, 810), cg=(290, 260, 640), cd=(-120, 560, 730), epauleD=[40, 12], poingD=0, poingG=.4, mainD=[-70, 0, 0], **pieds((112, -230, 72), (104, 440, 68), (30, 30, 0), (0, 10, 0)))),
        (.83, P((-26, 330, -262), 14, -10, 62, menton=0, bosse=20, g=(-10, 590, 680), d=(-10, 760, 850), cg=(230, 440, 520), cd=(-130, 560, 730), epauleD=[38, 18], poingD=0, poingG=.9, mainD=[-76, 0, 0], **pieds((116, -260, 70), (106, 440, 68), (24, 34, 0), (0, 10, 0)))),
        (.94, P((-30, 310, -290), 10, -14, 66, menton=0, bosse=26, g=(-14, 590, 700), d=(-14, 770, 880), cg=(230, 430, 530), cd=(-140, 560, 750), epauleD=[40, 20], poingD=0, poingG=1, mainD=[-80, 0, 0], **pieds((118, -270, 68), (106, 440, 68), (20, 36, 0), (0, 10, 0)))),
        (.98, P((-20, 330, -250), 18, -8, 74, menton=0, bosse=18, g=(0, 610, 700), d=(0, 830, 870), cg=(230, 450, 540), cd=(-110, 610, 760), epauleD=[46, 18], poingD=0, poingG=1, mainD=[-84, 0, 0], **pieds((118, -260, 72), (106, 440, 68), (28, 34, 0), (0, 10, 0)))),
        # Le recul lui jette le bras derrière la tête et la plie en arrière. Puis elle se rattrape, une main par terre, et racle le sol.
        (1.05, P((-10, 120, -190), -34, -10, -30, menton=26, bosse=10, g=(260, 300, 720), d=(-260, -60, 1130), cg=(300, 120, 700), cd=(-300, 40, 930), epauleD=[0, 34], poingG=.3, poingD=0, mainD=[-40, 0, 0], **pieds((112, -60, 130), (108, 420, 90), (-20, 20, 0), (-40, 10, 0)))),
        (1.17, P((34, 40, -290), 62, 18, -76, menton=-12, bosse=16, g=(150, 430, 34), d=(-250, -300, 860), cg=(270, 270, 230), cd=(-270, -190, 740), epauleG=[24, -6], epauleD=[-20, 20], poingG=0, poingD=.1, mainG=[-60, 0, 0], mainD=[-30, 0, 0], **pieds((120, -400, 96), (150, 270, 68), (44, 26, 0), (0, -20, 0)))),
        (1.38, P((40, 70, -306), 70, 22, -70, menton=-18, bosse=18, g=(170, 460, 34), d=(-290, -250, 760), cg=(290, 300, 230), cd=(-290, -160, 660), epauleG=[24, -6], epauleD=[-16, 14], poingG=0, poingD=.3, mainG=[-62, 0, 0], mainD=[-20, 0, 0], **pieds((116, -360, 90), (150, 290, 68), (46, 24, 0), (0, -20, 0)))),
        (1.75, finit())],
        mains=dict(d=[(.42, (-290, 330, 830))], g=[(.275, (380, 330, 730)), (.595, (190, 480, 300))]))

    # La tornade : sa paume le soulève du sol, et elle s'arrache derrière lui, des deux mains. Elle monte en spirale autour de lui, bascule au-dessus, tout enroulée, et replonge en vrille.
    # Sa paume le prend au vol et l'enfonce dans le sol, elle à la renverse au-dessus. Le souffle la rejette en l'air, cul par-dessus tête.
    scene(a, "Tornade", .2, 1.75, [
        (-.2, CHARGEE),
        (-.1, P((-34, 120, -300), 50, -20, -96, menton=4, bosse=16, g=(110, 500, 520), d=(-330, -230, 230), cg=(200, 310, 480), cd=(-340, -110, 400), poingD=0, mainD=[-30, 0, 0], **pieds((112, 290, 70), (104, -130, 84), (0, 16, 0), (24, 34, 0)))),
        (-.045, P((-10, 230, -320), 52, 4, -20, menton=6, bosse=14, g=(230, 330, 470), d=(-210, 220, 210), cg=(270, 170, 480), cd=(-290, 110, 400), poingD=0, mainD=[-50, 0, 0], **pieds((112, 330, 68), (96, -120, 110), (0, 20, 0), (40, 20, 0)))),
        (0, P((20, 330, -150), 2, -8, 52, menton=20, bosse=6, g=(290, 60, 560), d=(-10, 590, 850), cg=(300, -40, 600), cd=(-120, 470, 600), epauleD=[34, 22], poingD=0, mainD=[-76, 0, 0], **pieds((106, 340, 70), (82, -170, 140), (0, 14, 0), (58, 4, 0)))),
        (.055, P((14, 330, 10), -22, -6, 80, menton=36, bosse=4, g=(290, -110, 500), d=(10, 400, 1170), cg=(310, -110, 580), cd=(-70, 340, 900), epauleD=[16, 40], poingD=0, mainD=[-30, 0, 0], **pieds((104, 300, 120), (70, 10, 190), (24, 16, 0), (60, 0, 0)))),
        (.13, P((0, 130, -330), 84, 0, 4, menton=-44, bosse=22, g=(190, 330, 36), d=(-190, 330, 36), cg=(290, 200, 230), cd=(-290, 200, 230), poing=0, main=[-66, 0, 0], **pieds((112, 140, 70), (110, -290, 110), (0, 20, 0), (50, 24, 0)))),
        (.165, P((0, 140, -286), 74, 0, 0, menton=-44, bosse=12, g=(190, 330, 36), d=(-190, 330, 36), cg=(280, 210, 230), cd=(-280, 210, 230), poing=0, main=[-66, 0, 0], **pieds((112, 60, 100), (106, -260, 130), (30, 20, 0), (60, 20, 0)))),
        # Elle monte autour de lui : la main gauche pousse, la droite la tire vers le haut.
        (.23, pivote(P((0, 60, 40), -4, 0, 6, menton=30, bosse=4, g=(250, -80, 330), d=(-210, 60, 420), cg=(290, -80, 530), cd=(-280, 0, 570), poing=0, main=[50, 0, 0], cuisseG=[6, 8, 0], genouG=14, piedG=[62], cuisseD=[-36, 8, 0], genouD=70, piedD=[56], **LIBRES), 6, 0, -20)),
        (.33, pivote(P((0, 60, 40), -10, -16, 34, menton=24, bosse=8, g=(390, -40, 540), d=(-70, 200, 1150), cg=(350, -60, 640), cd=(-150, 160, 900), poingG=0, mainG=[60, 0, 0], poingD=.3, cuisseG=[26, 16, 0], genouG=36, piedG=[62], cuisseD=[-56, 10, 0], genouD=100, piedD=[50], **LIBRES), 4, 0, -46)),
        (.43, pivote(P((0, 40, 40), 16, 0, -30, menton=4, bosse=12, g=(300, -260, 560), d=(-190, 260, 980), cg=(330, -140, 660), cd=(-230, 160, 820), poingG=0, mainG=[50, 0, 0], poingD=.2, cuisseG=[-30, 14, 0], genouG=90, piedG=[54], cuisseD=[10, 12, 0], genouD=60, piedD=[58], **LIBRES), 62, 10, -26)),
        # Au-dessus de lui, la tête en bas, tout enroulée sur sa paume.
        (.54, pivote(P((0, 10, 60), 36, 0, -90, menton=-6, bosse=22, g=(-170, 300, 600), d=(-300, -210, 590), cg=(60, 370, 640), cd=(-330, -40, 640), poingD=0, poingG=.4, mainD=[-40, 0, 0], cuisseG=[-112, 6, 0], genouG=124, piedG=[34], cuisseD=[-44, 12, 0], genouD=112, piedD=[50], **LIBRES), 142, 60, -4)),
        (.62, pivote(P((0, 10, 60), 40, 0, -106, menton=-6, bosse=24, g=(-190, 290, 580), d=(-280, -240, 560), cg=(40, 380, 630), cd=(-330, -60, 630), poingD=0, poingG=.4, mainD=[-40, 0, 0], cuisseG=[-120, 4, 0], genouG=130, piedG=[34], cuisseD=[-34, 12, 0], genouD=116, piedD=[54], **LIBRES), 176, 130)),
        (.72, pivote(P((0, 20, 60), 14, 0, -74, menton=-14, bosse=12, g=(70, 260, 960), d=(-330, -230, 520), cg=(200, 260, 790), cd=(-330, -120, 660), poingG=.2, poingD=0, mainD=[-40, 0, 0], cuisseG=[-84, 10, 0], genouG=112, piedG=[46], cuisseD=[20, 10, 0], genouD=60, piedD=[62], **LIBRES), 182, 380)),
        (.8, pivote(P((0, 30, 60), 0, 0, -6, menton=-20, bosse=10, g=(290, 110, 780), d=(-290, 60, 850), cg=(310, 0, 700), cd=(-300, -20, 730), poingG=.2, poingD=0, mainD=[-40, 0, 0], cuisseG=[-56, 12, 0], genouG=96, piedG=[54], cuisseD=[30, 8, 0], genouD=36, piedD=[66], **LIBRES), 182, 590)),
        (.86, pivote(P((0, 30, 40), -4, 0, 52, menton=-26, bosse=10, g=(300, -210, 520), d=(-10, 180, 1010), cg=(310, -140, 640), cd=(-110, 130, 850), epauleD=[10, 46], poingG=.2, poingD=0, mainD=[-60, 0, 0], cuisseG=[-66, 14, 0], genouG=104, piedG=[56], cuisseD=[32, 6, 0], genouD=30, piedD=[66], **LIBRES), 180, 720)),
        # Enfoncé dans le sol, tout son poids sur ce bras-là.
        (.94, pivote(P((0, 20, 90), 14, 0, 44, menton=-20, bosse=24, g=(330, -60, 700), d=(-10, 210, 920), cg=(320, -110, 640), cd=(-190, 90, 830), epauleD=[8, 40], poingG=.1, poingD=0, mainD=[-80, 0, 0], cuisseG=[-88, 20, 0], genouG=88, piedG=[50], cuisseD=[22, 16, 0], genouD=70, piedD=[60], **LIBRES), 178, 720)),
        # Le souffle.
        (1.0, pivote(P((0, -30, 60), -36, 0, 6, menton=30, bosse=8, g=(300, 90, 950), d=(-210, 210, 980), cg=(290, 0, 820), cd=(-220, 80, 850), poing=0, main=[-30, 0, 0], cuisseG=[18, 16, 0], genouG=60, piedG=[60], cuisseD=[34, 12, 0], genouD=40, piedD=[62], **LIBRES), 208, 720)),
        (1.11, pivote(P((0, -10, 40), -12, 0, -10, menton=16, bosse=10, g=(340, 60, 790), d=(-320, 60, 860), cg=(310, -30, 720), cd=(-300, 0, 760), poing=.1, cuisseG=[-46, 14, 0], genouG=50, piedG=[56], cuisseD=[-6, 12, 0], genouD=70, piedD=[56], **LIBRES), 276, 720)),
        (1.23, pivote(P((0, 10, 0), 36, 0, -20, menton=0, bosse=14, g=(250, 300, 520), d=(-310, -90, 620), cg=(290, 150, 560), cd=(-310, -80, 700), poing=.1, cuisseG=[-96, 12, 0], genouG=98, piedG=[26], cuisseD=[-38, 14, 0], genouD=92, piedD=[44], **LIBRES), 338, 720)),
        (1.36, pivote(P((20, 0, -316), 64, 12, -44, menton=-18, bosse=18, g=(190, 330, 30), d=(-310, -200, 520), cg=(300, 190, 230), cd=(-320, -130, 580), poingG=0, poingD=.2, mainG=[-62, 0, 0], **pieds((132, 150, 72), (190, -320, 88), (0, 26, 0), (42, -8, 0))), 360, 720)),
        (1.5, pivote(P((24, 20, -308), 60, 14, -50, menton=-16, bosse=18, g=(200, 340, 30), d=(-300, -210, 480), cg=(300, 200, 230), cd=(-320, -130, 560), poingG=0, poingD=.4, mainG=[-62, 0, 0], **pieds((130, 170, 70), (180, -300, 86), (0, 24, 0), (42, 0, 0))), 360, 720)),
        (1.75, pivote(finit(), 360, 720))],
        mains=dict(d=[(-.07, (-290, 40, 180))]))

    # Le marteau : la main droite se ferme sur sa cheville, la paume gauche lui explose dans le ventre. Il part à la renverse, mais elle ne le lâche pas.
    # Assise en arrière de tout son poids, le bras tendu, elle tourne sur ses talons, et sa main libre explose derrière elle à chaque pas. Puis elle se jette en avant, et tout part dans la main qui le tenait.
    # Ce qu'il lui reste d'élan la fait tourner une dernière fois, une jambe au ras du sol.
    tire = dict(poingD=1, poingG=0, mainG=[-50, 0, 0])
    scene(a, "Marteau", .2, 1.75, [
        (-.2, CHARGEE),
        (-.1, P((-10, 170, -290), 46, -10, -56, menton=8, bosse=14, g=(220, 60, 560), d=(-300, -160, 270), cg=(300, -110, 570), cd=(-330, -60, 420), poing=.1, mainG=[-40, 0, 0], **pieds((108, 290, 70), (104, -120, 90), (0, 18, 0), (28, 30, 0)))),
        (-.045, P((0, 270, -330), 58, -4, -6, menton=2, bosse=16, g=(200, 270, 560), d=(-130, 400, 130), cg=(290, 90, 560), cd=(-250, 260, 230), poingG=0, poingD=.3, mainG=[-60, 0, 0], **pieds((112, 390, 68), (100, -140, 100), (0, 18, 0), (40, 24, 0)))),
        (0, P((10, 330, -290), 42, 0, -44, menton=-4, bosse=12, g=(20, 650, 610), d=(-50, 540, 160), cg=(190, 490, 480), cd=(-200, 380, 200), epauleG=[30, 16], poingG=0, poingD=1, mainG=[-76, 0, 0], **pieds((112, 430, 68), (92, -190, 130), (0, 16, 0), (56, 14, 0)))),
        # Sa main libre part derrière. Lui aussi, mais au bout de son bras.
        (.055, P((10, 330, -220), 8, 10, 24, menton=8, bosse=8, g=(330, 40, 900), d=(-50, 640, 470), cg=(330, 80, 740), cd=(-150, 510, 440), epauleD=[26, 0], **tire, **pieds((116, 400, 68), (98, -90, 110), (0, 20, 0), (46, 14, 0)))),
        (.14, P((36, -110, -220), -34, 12, 14, menton=26, bosse=4, g=(390, -240, 560), d=(-40, 100, 590), cg=(360, -240, 580), cd=(-120, -60, 530), epauleD=[26, 0], **tire, **pieds((140, 250, 84), (130, 0, 68), (-24, 36, 0), (0, 20, 0)))),
        # Elle tourne : couchée en arrière de tout son poids, puis sur un seul talon, puis assise encore, de plus en plus vite.
        (.3, P((20, -190, -210), -42, 8, -8, menton=28, bosse=6, g=(330, -130, 640), d=(-44, -30, 540), cg=(340, -260, 560), cd=(-130, -190, 490), epauleD=[28, 0], **tire, **pieds((170, 130, 80), (140, 60, 74), (-20, 40, 0), (-10, 26, 0)))),
        (.44, P((50, -210, -110), -46, 18, 18, menton=30, bosse=2, g=(400, -370, 640), d=(-30, -50, 700), cg=(370, -340, 640), cd=(-130, -220, 620), epauleD=[28, 8], **tire, **pieds((100, 70, 76), (200, -30, 420), (-14, 14, 0), (30, 24, 0)))),
        (.58, P((16, -200, -230), -44, 4, -12, menton=28, bosse=6, g=(320, -110, 560), d=(-50, -40, 520), cg=(330, -260, 500), cd=(-140, -200, 470), epauleD=[28, 0], **tire, **pieds((180, 120, 80), (150, 90, 80), (-20, 44, 0), (-20, 30, 0)))),
        (.7, P((56, -220, -110), -50, 22, 22, menton=32, bosse=2, g=(400, -400, 660), d=(-30, -60, 700), cg=(370, -370, 650), cd=(-130, -230, 620), epauleD=[28, 8], **tire, **pieds((90, 80, 78), (220, 10, 460), (-16, 10, 0), (24, 24, 0)))),
        (.81, P((14, -210, -240), -46, 4, -14, menton=28, bosse=8, g=(320, -120, 520), d=(-50, -50, 510), cg=(330, -270, 470), cd=(-140, -210, 460), epauleD=[28, 0], **tire, **pieds((190, 110, 80), (160, 100, 82), (-20, 44, 0), (-20, 34, 0)))),
        # Le bras loin derrière elle, tout au bout : elle va le faire passer devant.
        (.92, P((0, -150, -250), -30, -16, -66, menton=14, bosse=12, g=(200, 180, 600), d=(-270, -90, 560), cg=(320, -10, 540), cd=(-290, -200, 520), epauleD=[10, 0], **tire, **pieds((150, 220, 90), (150, -120, 68), (-20, 20, 0), (0, 50, 0)))),
        # Tout son corps suit son bras.
        (1.0, P((0, 230, -270), 30, -10, 14, menton=-4, bosse=16, g=(300, 90, 620), d=(-70, 640, 520), cg=(330, -40, 600), cd=(-170, 440, 440), epauleD=[34, 6], poingG=.3, poingD=1, **pieds((116, 420, 72), (100, -230, 90), (0, 18, 0), (40, 30, 0)))),
        (1.05, P((0, 400, -300), 50, -4, 96, menton=-16, bosse=16, g=(230, -80, 700), d=(10, 960, 520), cg=(300, 0, 620), cd=(-100, 730, 470), epauleD=[44, 12], poingG=.7, poingD=0, mainD=[-80, 0, 0], **pieds((110, 480, 68), (86, -270, 130), (0, 12, 0), (60, 6, 0)))),
        # Le recul, puis un dernier tour au ras du sol.
        (1.12, P((-10, 150, -180), -28, -8, -20, menton=22, bosse=10, g=(280, 260, 760), d=(-270, 10, 1110), cg=(310, 90, 720), cd=(-300, 70, 920), epauleD=[0, 34], poingG=.3, poingD=0, mainD=[-40, 0, 0], **pieds((112, 60, 100), (108, 370, 90), (-10, 20, 0), (-30, 10, 0)))),
        (1.23, P((-60, 20, -330), 40, -24, -30, menton=-6, bosse=18, g=(330, 160, 640), d=(-250, 230, 36), cg=(330, 20, 600), cd=(-320, 100, 230), epauleD=[20, -6], poingD=0, poingG=.3, mainD=[-60, 0, 0], **pieds((330, 330, 80), (96, -60, 80), (0, 60, 0), (40, 30, 0)))),
        (1.36, P((-50, 10, -320), 44, -18, -40, menton=-10, bosse=18, g=(340, 90, 560), d=(-240, 260, 36), cg=(340, -20, 560), cd=(-310, 120, 230), epauleD=[20, -6], poingD=0, poingG=.4, mainD=[-60, 0, 0], **pieds((310, 170, 74), (100, -120, 90), (0, 50, 0), (44, 26, 0)))),
        (1.75, finit())],
        mains=dict(d=[(-.07, (-260, 160, 170))], g=[(-.02, (190, 480, 560))]))

    # Plus vite que lui : le pied à plat, couchée en l'air, elle l'envoie droit devant. Elle lui passe par-dessus, et l'attend déjà de l'autre côté, sur les mains : sa semelle le cueille dans le dos.
    # Ses paumes la jettent là-haut avant lui, la jambe levée jusqu'au ciel. Le talon tombe comme une hache, ses deux mains explosent vers le haut, et il s'écrase.
    boule = dict(menton=10, bosse=14, g=(170, 250, 500), d=(-170, 250, 500), cg=(270, 110, 580), cd=(-270, 110, 580), poing=.8, cuisse=[-112, 9, 0], genou=124, pied=[28])
    hanche = dict(partage=(.8, .1, .1))
    scene(a, "Plus vite que lui", .2, 1.7, [
        (-.2, CHARGEE),
        (-.1, P((6, 190, -160), 26, 12, 10, menton=6, bosse=14, g=(170, 350, 640), d=(-250, -230, 420), cg=(230, 180, 600), cd=(-300, -130, 540), poingD=.2, mainD=[-50, 0, 0], **pieds((98, 200, 74), (60, 130, 230), (10, 40, 0), (20, 10, 0)))),
        (-.05, P((10, 210, 20), -20, 26, 56, menton=8, bosse=10, g=(260, 220, 700), d=(-190, -260, 470), cg=(290, 80, 640), cd=(-270, -160, 580), poingD=0, mainD=[-60, 0, 0], **pieds((70, 60, 210), (0, 330, 470), (50, 40, 0), (-40, 10, 0)), **hanche)),
        (0, P((10, 240, 80), -84, 6, 70, menton=44, bosse=8, g=(210, 60, 640), d=(-170, -330, 440), cg=(280, -70, 560), cd=(-210, -260, 560), poingD=0, mainD=[-60, 0, 0], poingG=.8, **pieds((96, 90, 330), (0, 610, 560), (80, 50, 0), (-84, 4, 0)), **hanche)),
        (.05, P((14, 240, 74), -80, 10, 82, menton=40, bosse=8, g=(250, -20, 600), d=(-140, -340, 450), cg=(290, -110, 560), cd=(-190, -270, 560), poing=0, main=[-60, 0, 0], **pieds((100, 70, 320), (6, 604, 540), (80, 54, 0), (-80, 4, 0)), **hanche)),
        # Elle lui passe par-dessus.
        (.1, pivote(P((0, 130, 60), 24, 0, 20, menton=-6, bosse=8, g=(210, -230, 470), d=(-200, -240, 470), cg=(280, -120, 590), cd=(-270, -130, 590), poing=0, main=[-40, 0, 0], cuisseG=[-70, 8, 0], genouG=90, cuisseD=[-20, 8, 0], genouD=50, pied=[50], **LIBRES), 44)),
        (.17, pivote(P((0, 60, 60), 36, 0, 0, **boule, **LIBRES), 170)),
        (.24, pivote(P((0, 40, 40), 24, 0, 0, menton=8, bosse=12, g=(240, 170, 560), d=(-240, 120, 580), cg=(290, 50, 600), cd=(-290, 20, 610), poing=.3, cuisseG=[-90, 12, 0], genouG=84, cuisseD=[-50, 12, 0], genouD=90, pied=[30], **LIBRES), 300)),
        # Déjà là. Elle racle le sol, et s'enroule sur ses mains.
        (.32, pivote(P((30, -60, -286), 58, 16, -40, menton=-14, bosse=18, g=(220, 200, 30), d=(-300, -160, 420), cg=(310, 90, 230), cd=(-320, -90, 520), poingG=0, mainG=[-60, 0, 0], poingD=.2, **pieds((126, -110, 72), (250, 190, 74), (0, 30, 0), (0, 30, 0))), 360)),
        (.385, pivote(P((10, -30, -260), -46, 6, 6, menton=30, bosse=10, g=(230, -330, 36), d=(-230, -330, 36), cg=(290, -240, 220), cd=(-290, -240, 220), poing=0, main=[60, 0, 0], **pieds((116, 170, 74), (-10, 170, 250), (-10, 16, 0), (-30, 6, 0))), 360)),
        # Sa semelle, à la verticale.
        (.44, pivote(P((0, 40, -70), -80, 0, 6, menton=50, bosse=4, g=(220, -300, 36), d=(-220, -300, 36), cg=(270, -250, 210), cd=(-270, -250, 210), poing=0, main=[70, 0, 0], **pieds((104, 210, 84), (-4, 190, 690), (-6, 14, 0), (-150, 0, 0))), 360)),
        (.49, pivote(P((0, 20, -40), -88, 0, 4, menton=54, bosse=2, g=(220, -290, 36), d=(-220, -290, 36), cg=(270, -250, 200), cd=(-270, -250, 200), poing=0, main=[70, 0, 0], **pieds((100, 190, 130), (0, 60, 730), (30, 12, 0), (-170, 0, 0))), 360)),
        # Ses paumes la jettent là-haut, les pieds devant.
        (.56, pivote(P((0, 60, 60), -8, 0, 0, menton=20, bosse=4, g=(210, -60, 960), d=(-210, -60, 960), cg=(260, -60, 800), cd=(-260, -60, 800), poing=0, main=[20, 0, 0], cuisseG=[-40, 8, 0], genouG=70, cuisseD=[-14, 6, 0], genouD=16, pied=[56], **LIBRES), 222)),
        (.65, pivote(P((0, 40, 40), 40, 0, 0, **boule, **LIBRES), 92)),
        (.74, pivote(P((0, 20, 40), 6, 0, -14, menton=10, bosse=10, g=(270, 40, 820), d=(-260, 60, 850), cg=(300, 0, 740), cd=(-290, 0, 770), poing=0, main=[-20, 0, 0], **pieds((92, -110, 230), (-10, 330, 620), (50, 10, 0), (-20, 4, 0))), 0)),
        # La jambe jusqu'au ciel.
        (.81, P((0, 60, 70), -50, 0, -10, menton=40, bosse=6, g=(330, -330, 700), d=(-330, -320, 720), cg=(320, -230, 640), cd=(-310, -220, 650), poing=0, main=[-30, 0, 0], **pieds((66, 0, 120), (-6, 200, 1200), (66, 12, 0), (0, 0, 0)))),
        (.87, P((0, 70, 76), -66, 0, -14, menton=48, bosse=6, g=(330, -420, 640), d=(-330, -410, 660), cg=(320, -290, 580), cd=(-310, -280, 590), poing=0, main=[-40, 0, 0], **pieds((62, -10, 120), (-6, 130, 1220), (70, 12, 0), (8, 0, 0)))),
        (.93, P((0, 80, 10), 44, 0, 10, menton=-8, bosse=20, g=(270, -260, 940), d=(-260, -240, 950), cg=(310, -110, 840), cd=(-300, -100, 850), poing=0, main=[-60, 0, 0], **pieds((96, -150, 260), (-4, 600, 520), (60, 12, 0), (-30, 0, 0)))),
        (.99, P((0, 90, -40), 78, 0, 16, menton=-22, bosse=22, g=(270, -230, 720), d=(-260, -220, 740), cg=(310, -80, 660), cd=(-300, -70, 670), poing=0, main=[-50, 0, 0], **pieds((100, -160, 270), (-4, 420, 60), (66, 12, 0), (10, 0, 0)))),
        # Elle tombe avec lui, fait un tour sur elle-même, et se plante à côté.
        (1.08, pivote(P((0, 20, 20), 40, 0, 0, **boule, **LIBRES), 150)),
        (1.17, pivote(P((0, 20, 0), 24, 0, 10, menton=4, bosse=12, g=(270, 60, 640), d=(-270, 60, 660), cg=(310, -20, 640), cd=(-310, -20, 650), poing=.4, cuisseG=[-84, 18, 0], genouG=80, cuisseD=[-56, 18, 0], genouD=80, pied=[24], **LIBRES), 316)),
        (1.24, pivote(P((-10, 60, -270), 60, -8, 30, menton=-16, bosse=18, g=(320, -170, 620), d=(-90, 330, 34), cg=(330, -130, 640), cd=(-210, 200, 220), epauleD=[20, -8], poingG=.4, poingD=1, **pieds((128, 260, 70), (130, -270, 90), (0, 24, 0), (40, 16, 0))), 360)),
        (1.38, pivote(P((-10, 70, -262), 56, -6, 24, menton=-14, bosse=18, g=(310, -150, 600), d=(-90, 340, 36), cg=(330, -130, 630), cd=(-210, 210, 220), epauleD=[20, -8], poingG=.6, poingD=1, **pieds((126, 264, 70), (126, -260, 88), (0, 22, 0), (40, 18, 0))), 360)),
        (1.7, pivote(finit(), 360))], vent=10)

    # Le retourné : un coup de pied entre les jambes le plie en deux, le genou l'attend au bout, une explosion derrière. Il décolle, et elle passe dessous.
    # Le dos tourné, ses deux paumes l'arrachent du sol à la renverse : couchée sur le dos dans l'air, une jambe monte, l'autre reste armée, et les deux se croisent d'un coup. Son pied le prend au-dessus d'elle.
    arme = dict(cuisseG=[-92, 6, 0], genouG=8, piedG=[60], cuisseD=[46, 12, 0], genouD=104, piedD=[66])
    scene(a, "Retourne", .2, 1.6, [
        (-.2, CHARGEE),
        (-.1, P((0, 70, -130), 24, 6, -36, menton=6, bosse=14, g=(40, 340, 690), d=(-250, -160, 560), cg=(230, 230, 620), cd=(-310, -10, 620), poing=.8, **pieds((100, 170, 68), (112, -370, 220), (0, 20, 0), (64, 10, 0)))),
        (-.045, P((4, 70, -130), 8, 8, -6, menton=8, bosse=12, g=(110, 330, 690), d=(-250, -140, 560), cg=(260, 190, 620), cd=(-300, 0, 620), poing=.8, **pieds((100, 60, 68), (60, -60, 150), (0, 24, 0), (56, 6, 0)), **hanche)),
        (0, P((8, 40, -56), -30, 10, 26, menton=30, bosse=10, g=(170, 300, 730), d=(-270, -200, 580), cg=(280, 120, 640), cd=(-300, -60, 640), poing=.8, **pieds((100, -30, 68), (-8, 440, 440), (0, 28, 0), (6, 0, 0)), **hanche)),
        (.05, P((8, 50, -30), -38, 12, 30, menton=34, bosse=8, g=(190, 270, 720), d=(-270, -230, 560), cg=(290, 90, 640), cd=(-290, -100, 630), poing=.8, **pieds((100, -20, 74), (-10, 420, 600), (10, 28, 0), (-10, 0, 0)), **hanche)),
        # Sa main gauche lui prend la nuque et tire, l'autre explose dans son dos.
        (.12, P((0, 190, -90), 14, 0, 24, menton=8, bosse=14, g=(40, 500, 740), d=(-250, -170, 560), cg=(220, 330, 700), cd=(-310, -30, 620), poingG=.6, poingD=0, mainD=[-50, 0, 0], **pieds((98, -190, 140), (104, 340, 84), (58, 14, 0), (0, 8, 0)))),
        (.19, P((0, 300, 40), -12, -4, -14, menton=14, bosse=12, g=(40, 470, 600), d=(-210, -80, 480), cg=(230, 340, 620), cd=(-290, 60, 590), poingG=.8, poingD=0, mainD=[-60, 0, 0], **pieds((10, 380, 330), (104, 190, 96), (66, 0, 0), (40, 8, 0)), **hanche)),
        (.245, P((0, 330, 100), -24, -6, -8, menton=0, bosse=6, g=(150, 480, 700), d=(-230, -110, 520), cg=(270, 330, 650), cd=(-300, 40, 620), poingG=.2, poingD=0, mainD=[-60, 0, 0], **pieds((10, 440, 420), (104, 200, 130), (60, 0, 0), (56, 8, 0)), **hanche)),
        # Dessous, le dos tourné, les deux paumes au sol.
        (.33, P((-10, 70, -240), 40, -8, -34, menton=-20, bosse=16, g=(250, 290, 260), d=(-260, 40, 300), cg=(320, 130, 340), cd=(-320, -60, 420), poing=.1, **pieds((116, 330, 80), (116, -170, 90), (0, 20, 0), (40, 18, 0)))),
        (.39, P((0, -50, -296), 52, 0, 0, menton=-48, bosse=18, g=(200, 100, 36), d=(-200, 100, 36), cg=(290, -30, 230), cd=(-290, -30, 230), poing=0, main=[-66, 0, 0], **pieds((118, 260, 70), (110, -270, 96), (0, 20, 0), (46, 20, 0)))),
        # À la renverse.
        (.46, pivote(P((0, 20, 30), -14, 0, 0, menton=-14, bosse=0, g=(230, -120, 380), d=(-230, -120, 380), cg=(290, -70, 590), cd=(-290, -70, 590), poing=0, main=[40, 0, 0], cuisseG=[-76, 8, 0], genouG=76, piedG=[40], cuisseD=[16, 8, 0], genouD=24, piedD=[68], **LIBRES), -26)),
        (.54, pivote(P((0, 20, 40), -18, 0, 0, menton=-26, bosse=-4, g=(300, -190, 520), d=(-300, -190, 520), cg=(310, -80, 640), cd=(-310, -80, 640), poing=0, main=[20, 0, 0], cuisseG=[-92, 7, 0], genouG=40, piedG=[50], cuisseD=[34, 10, 0], genouD=84, piedD=[64], **LIBRES), -56)),
        (.63, pivote(P((0, 20, 40), -30, 0, 0, menton=-36, bosse=-8, g=(270, -330, 500), d=(-270, -330, 500), cg=(300, -200, 620), cd=(-300, -200, 620), poing=0, main=[10, 0, 0], **arme, **LIBRES), -76)),
        (.71, pivote(P((0, 20, 40), -36, 0, 0, menton=-42, bosse=-10, g=(280, -370, 540), d=(-280, -370, 540), cg=(300, -240, 630), cd=(-300, -240, 630), poing=0, main=[0, 0, 0], **arme, **LIBRES), -84)),
        (.76, pivote(P((0, 20, 40), 30, 0, -10, menton=-4, bosse=14, g=(300, -40, 520), d=(-310, -90, 540), cg=(330, -20, 660), cd=(-330, -60, 670), poing=0, main=[-30, 0, 0], cuisseG=[4, 12, 0], genouG=62, piedG=[56], cuisseD=[-100, 0, 0], genouD=2, piedD=[40], **LIBRES), -116)),
        (.83, pivote(P((0, 20, 40), 44, 0, -14, menton=4, bosse=18, g=(290, 60, 500), d=(-310, -20, 520), cg=(330, 20, 640), cd=(-330, -30, 650), poing=0, cuisseG=[20, 14, 0], genouG=84, piedG=[60], cuisseD=[-124, 0, 0], genouD=4, piedD=[50], **LIBRES), -152)),
        # Elle finit son tour, se retourne, et se plante face à lui.
        (.93, pivote(P((0, 20, 40), 40, 0, 0, **boule, **LIBRES), -232)),
        (1.02, pivote(P((0, 10, 10), 26, 0, 10, menton=0, bosse=12, g=(280, 60, 620), d=(-270, 60, 600), cg=(310, -30, 620), cd=(-310, -30, 620), poing=.3, cuisseG=[-86, 18, 0], genouG=82, cuisseD=[-46, 18, 0], genouD=84, pied=[24], **LIBRES), -320)),
        (1.1, pivote(P((16, 60, -290), 60, 8, -34, menton=-18, bosse=18, g=(130, 360, 34), d=(-320, -150, 560), cg=(250, 220, 220), cd=(-330, -100, 590), epauleG=[20, -8], poingG=0, poingD=.3, mainG=[-60, 0, 0], **pieds((126, 270, 70), (136, -290, 92), (0, 24, 0), (42, 14, 0))), -360)),
        (1.28, pivote(P((16, 60, -276), 54, 8, -30, menton=-16, bosse=18, g=(140, 370, 36), d=(-310, -150, 540), cg=(260, 230, 220), cd=(-330, -100, 580), epauleG=[20, -8], poingG=0, poingD=.5, mainG=[-60, 0, 0], **pieds((124, 270, 70), (130, -280, 90), (0, 22, 0), (42, 16, 0))), -360)),
        (1.6, pivote(finit(), -360))])

    # Le feu d'artifice : elle lui court dessus, un pied sur la hanche, un sur la poitrine, le dernier sous le menton, et bascule en arrière.
    # La tête en bas, portée par ses deux paumes, elle le reprend sur ses semelles et le mitraille vers le haut. Elle se tasse, les genoux contre elle, et ses deux pieds l'envoient dans le ciel. Il y explose quand elle retombe.
    renversee = dict(g=(230, 60, 1150), d=(-230, 60, 1150), cg=(290, 0, 900), cd=(-290, 0, 900), poing=0, main=[60, 0, 0])

    def piston(gauche, roule, vire=0, tasse=0):
        haut, bas = dict(cuisse=[8, 5, 0], genou=3, pied=[-14]), dict(cuisse=[-118 - tasse, 8, 0], genou=126, pied=[10])
        jambes = {k + c: v for c, un in (("G", haut if gauche else bas), ("D", bas if gauche else haut)) for k, v in un.items()}
        return pivote(P((0, 0, 0), -8, 0, vire, menton=-26, bosse=-4, **renversee, **jambes, **LIBRES), -180, 0, roule)

    scene(a, "Feu d'artifice", .2, 1.9, [
        (-.2, CHARGEE),
        (-.1, P((0, 110, -170), 26, 6, -30, menton=4, bosse=14, g=(50, 350, 660), d=(-270, -190, 560), cg=(230, 210, 610), cd=(-320, -40, 610), poing=.5, **pieds((100, 230, 70), (108, -260, 170), (0, 20, 0), (54, 14, 0)))),
        # Trois pas sur lui.
        (0, P((-6, 110, 30), 4, 6, 26, menton=2, bosse=10, g=(150, 380, 700), d=(-270, -170, 560), cg=(270, 220, 640), cd=(-310, -30, 630), poing=.4, **pieds((92, -110, 120), (10, 400, 400), (60, 10, 0), (-24, 4, 0)), **hanche)),
        (.055, P((0, 150, 70), -6, 0, 0, menton=4, bosse=8, g=(250, 210, 560), d=(-250, 180, 580), cg=(300, 70, 600), cd=(-300, 60, 610), poing=.4, **pieds((60, 260, 320), (30, 330, 130), (20, 6, 0), (10, 4, 0)), **hanche)),
        (.11, P((6, 90, 60), -22, -6, -26, menton=16, bosse=8, g=(260, -110, 560), d=(-150, 340, 720), cg=(300, 0, 620), cd=(-270, 180, 660), poing=.4, **pieds((-10, 410, 350), (92, 160, 60), (-30, 4, 0), (40, 6, 0)), **hanche)),
        (.165, pivote(P((0, 60, 50), -18, 0, 6, menton=14, bosse=6, g=(280, -60, 600), d=(-280, -40, 620), cg=(310, -30, 660), cd=(-310, -20, 660), poing=.2, cuisseG=[-60, 6, 0], genouG=60, piedG=[20], cuisseD=[-96, 6, 0], genouD=80, piedD=[-10], **LIBRES), -22)),
        (.22, pivote(P((0, 60, 50), -30, 0, 16, menton=20, bosse=2, g=(290, -160, 640), d=(-300, -120, 660), cg=(310, -90, 680), cd=(-310, -60, 690), poing=.1, cuisseG=[-14, 8, 0], genouG=60, piedG=[50], cuisseD=[-92, 2, 0], genouD=2, piedD=[-8], **LIBRES), -46)),
        # Elle bascule.
        (.31, pivote(P((0, 30, 40), -36, 0, 0, menton=-20, bosse=-6, g=(240, -60, 1100), d=(-240, -60, 1100), cg=(290, -60, 880), cd=(-290, -60, 880), poing=0, main=[40, 0, 0], cuisseG=[-20, 10, 0], genouG=40, piedG=[56], cuisseD=[-74, 6, 0], genouD=20, piedD=[56], **LIBRES), -118)),
        (.42, pivote(P((0, 0, 0), 14, 0, 0, menton=-30, bosse=8, g=(230, 130, 1060), d=(-230, 130, 1060), cg=(320, 30, 860), cd=(-320, 30, 860), poing=0, main=[60, 0, 0], cuisse=[-104, 8, 0], genou=118, pied=[14], **LIBRES), -178)),
        (.47, piston(True, 6, 14)), (.505, piston(True, 2, 4, 6)),
        (.54, piston(False, -7, -14)), (.575, piston(False, -2, -4, 6)),
        (.61, piston(True, 7, 14)), (.645, piston(True, 2, 4, 6)),
        (.68, piston(False, -7, -14)), (.715, piston(False, -2, -4, 6)),
        (.75, piston(True, 6, 12)),
        # Tassée sous lui, puis d'un seul bloc.
        (.84, pivote(P((0, 0, 0), 26, 0, 0, menton=-24, bosse=16, g=(240, 150, 1040), d=(-240, 150, 1040), cg=(320, 40, 860), cd=(-320, 40, 860), poing=0, main=[60, 0, 0], cuisse=[-128, 9, 0], genou=136, pied=[-10], **LIBRES), -168)),
        (.92, pivote(P((0, 0, 0), 32, 0, 0, menton=-22, bosse=18, g=(240, 170, 1010), d=(-240, 170, 1010), cg=(320, 60, 850), cd=(-320, 60, 850), poing=0, main=[60, 0, 0], cuisse=[-134, 9, 0], genou=140, pied=[-14], **LIBRES), -162)),
        (.96, pivote(P((0, 0, 0), -20, 0, 0, menton=-34, bosse=-10, g=(200, -60, 1180), d=(-200, -60, 1180), cg=(270, -60, 910), cd=(-270, -60, 910), poing=0, main=[70, 0, 0], cuisse=[16, 3, 0], genou=0, pied=[-4], **LIBRES), -154)),
        (1.04, pivote(P((0, 0, 0), -26, 0, 0, menton=-36, bosse=-10, g=(240, -100, 1140), d=(-240, -100, 1140), cg=(290, -90, 890), cd=(-290, -90, 890), poing=0, main=[60, 0, 0], cuisseG=[4, 6, 0], genouG=6, cuisseD=[22, 6, 0], genouD=30, pied=[60], **LIBRES), -196)),
        (1.14, pivote(P((0, 20, 40), 40, 0, 0, **boule, **LIBRES), -264)),
        (1.22, pivote(P((0, 10, 10), 24, 0, -10, menton=0, bosse=12, g=(280, 60, 620), d=(-270, 60, 600), cg=(310, -30, 620), cd=(-310, -30, 620), poing=.3, cuisseG=[-46, 18, 0], genouG=84, cuisseD=[-86, 18, 0], genouD=82, pied=[24], **LIBRES), -330)),
        (1.3, pivote(P((-14, 50, -290), 56, -6, 30, menton=-14, bosse=18, g=(320, -170, 580), d=(-120, 350, 34), cg=(330, -110, 600), cd=(-250, 210, 220), epauleD=[20, -8], poingD=0, poingG=.4, mainD=[-60, 0, 0], **pieds((140, -270, 92), (128, 270, 70), (42, 14, 0), (0, 24, 0))), -360)),
        # Elle se redresse, et ne le regarde même pas.
        (1.46, pivote(P((-10, 40, -240), 36, -4, 22, menton=8, bosse=16, g=(270, 0, 480), d=(-210, 210, 330), cg=(330, -60, 580), cd=(-310, 60, 470), poing=.5, **pieds((130, -230, 88), (120, 250, 70), (40, 16, 0), (0, 22, 0))), -360)),
        (1.9, pivote(finit(), -360))])
