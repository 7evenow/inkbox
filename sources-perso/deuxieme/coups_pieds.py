"""Ses pieds et ses genoux : toute la hanche derrière, et le buste jeté de l'autre côté."""
from bagarre import CHARGEE, P, finit, pieds


def coups_de_pied(a):
    # La semelle. Relevée sur un vrai coup de pied de face (karaté, capture libre de droits), puis grossie : le genou monte d'abord, plié contre elle, ses hanches avancent dessous, la jambe se déplie la dernière, et le buste part en arrière pour lui faire contrepoids. Le pied d'appui pivote.
    a.ajout("Semelle", .5, [
        (0, CHARGEE),
        (.12, P((-10, 190, -130), 22, -8, -20, hanches=-24, menton=4, g=(110, 480, 690), cg=(190, 350, 590), d=(-190, 300, 640), cd=(-230, 150, 550),
                **pieds((70, 268, 68), (60, 30, 150), (0, 16, 0), (54, 24, 0)))),
        (.23, P((6, 236, -70), 6, -4, 20, hanches=2, menton=6, g=(130, 440, 740), cg=(200, 310, 630), d=(-150, 420, 640), cd=(-220, 270, 570),
                **pieds((52, 268, 68), (36, 420, 330), (0, 26, 0), (10, 6, 0)))),
        (.32, P((16, 268, -54), -18, 8, 42, hanches=30, menton=14, g=(190, 330, 740), cg=(240, 200, 630), d=(-210, 220, 520), cd=(-210, 120, 620),
                **pieds((52, 268, 68), (16, 600, 520), (0, 44, 0), (-40, 0, 0)))),
        (.4, P((22, 300, -58), -36, 12, 52, hanches=50, menton=20, g=(200, 230, 720), cg=(270, 100, 630), d=(-230, 30, 480), cd=(-210, 0, 600),
                **pieds((52, 268, 70), (0, 730, 590), (0, 60, 0), (-74, 4, 0)))),
        (.5, P((22, 312, -66), -40, 12, 54, hanches=54, menton=20, g=(210, 210, 700), cg=(270, 80, 620), d=(-230, 0, 470), cd=(-200, -20, 600),
                **pieds((52, 268, 70), (0, 742, 580), (0, 66, 0), (-74, 4, 0)))),
        (.64, P((6, 280, -80), -12, 4, 30, hanches=30, menton=10, g=(190, 330, 700), cg=(250, 200, 610), d=(-190, 230, 560), cd=(-230, 100, 600),
                **pieds((60, 250, 70), (50, 560, 330), (4, 50, 0), (-20, 4, 0)))),
        (.82, finit(60, 20)),
        (1, finit(30))], vent=7, releve=True)

    # Le tibia : une batte dans la cuisse. La hanche s'ouvre, elle se couche de l'autre côté, et la jambe fauche en travers.
    hanche = dict(partage=(.86, .07, .07), caleD=0)
    # Le tibia : une batte dans la cuisse. Relevé sur un vrai coup de pied circulaire bas (karaté) : le bras se jette devant, le genou monte plié sur le côté, les hanches s'ouvrent, puis la jambe fauche. Le pied d'appui tourne avec elles, et le bras droit part en arrière.
    hanche = dict(partage=(.86, .07, .07), caleD=0)
    a.ajout("Tibia bas", .48, [
        (0, CHARGEE),
        (.11, P((16, 180, -140), 10, 6, -30, hanches=-34, menton=4, g=(190, 330, 640), cg=(230, 180, 560), d=(-90, 380, 720), cd=(-190, 260, 610),
                **pieds((74, 262, 68), (120, 0, 150), (0, 20, 0), (56, 60, 0)))),
        (.22, P((40, 222, -100), -8, 14, 34, hanches=26, menton=6, g=(300, 180, 600), cg=(290, 40, 530), d=(-110, 450, 660), cd=(-150, 290, 610),
                **pieds((64, 262, 70), (170, 190, 330), (0, 44, 0), (30, 90, 0)))),
        (.31, P((40, 248, -96), -18, 30, 62, hanches=78, partage=(.8, .1, .1), menton=6, regarde=-6, g=(290, 230, 600), cg=(320, 80, 530), d=(-190, 260, 520), cd=(-150, 160, 580),
                pasG=[60, 262, 70], planteG=[2, 74, 0], caleD=0, cuisseD=[-31, 94, -21], genouD=85, piedD=[36])),
        (.4, P((34, 262, -104), -18, 38, 66, hanches=104, partage=(.8, .1, .1), menton=6, regarde=-6, g=(240, 300, 620), cg=(310, 160, 540), d=(-230, 60, 460), cd=(-170, 20, 580),
                pasG=[60, 262, 70], planteG=[2, 92, 0], caleD=0, cuisseD=[-38, 79, 10], genouD=8, piedD=[36])),
        (.5, P((30, 266, -112), -12, 34, 70, hanches=116, partage=(.8, .1, .1), menton=6, regarde=-6, g=(230, 310, 620), cg=(310, 170, 540), d=(-230, 30, 450), cd=(-170, -10, 570),
                pasG=[60, 262, 70], planteG=[2, 104, 0], caleD=0, cuisseD=[-36, 98, 2], genouD=34, piedD=[36])),
        (.66, P((14, 254, -120), 6, 14, 40, hanches=54, menton=4, g=(220, 330, 640), cg=(280, 190, 550), d=(-200, 230, 560), cd=(-230, 90, 580),
                **pieds((70, 240, 72), (60, 470, 240), (6, 60, 0), (20, 0, 0)))),
        (.84, finit(40, 0)),
        (1, finit(20))], vent=8, releve=True)

    # Le tibia dans la tête. Relevé sur un vrai coup de pied circulaire haut (karaté) : le genou monte plié jusqu'à sa poitrine, les hanches se retournent, le buste se couche de l'autre côté, et la jambe se déplie de tout là-haut. Le pied d'appui a fait un demi-tour.
    a.ajout("Tibia haut", .5, [
        (0, CHARGEE),
        (.11, P((16, 170, -120), 10, 4, -26, hanches=-28, menton=4, g=(180, 330, 680), cg=(230, 180, 590), d=(-90, 380, 780), cd=(-190, 260, 660),
                **pieds((70, 262, 68), (110, 10, 160), (0, 24, 0), (56, 50, 0)))),
        (.22, P((34, 216, -46), -16, 14, 38, hanches=34, menton=6, g=(290, 200, 680), cg=(290, 60, 590), d=(-130, 420, 760), cd=(-170, 260, 700),
                **pieds((58, 262, 70), (170, 300, 420), (0, 60, 0), (20, 50, 0)))),
        (.31, P((36, 244, -16), -34, 38, 56, hanches=96, partage=(.8, .1, .1), menton=6, regarde=-6, g=(330, 310, 660), cg=(370, 160, 560), d=(-200, 240, 600), cd=(-130, 170, 660),
                pasG=[52, 262, 72], planteG=[2, 104, 0], caleD=0, cuisseD=[-31, 100, 0], genouD=92, piedD=[36])),
        (.4, P((30, 256, -10), -38, 46, 60, hanches=122, partage=(.8, .1, .1), menton=6, regarde=-6, g=(350, 370, 640), cg=(400, 230, 540), d=(-210, 40, 520), cd=(-110, 20, 620),
                pasG=[52, 262, 74], planteG=[4, 124, 0], caleD=0, cuisseD=[-28, 114, 8], genouD=4, piedD=[36])),
        (.5, P((26, 258, -20), -34, 44, 62, hanches=130, partage=(.8, .1, .1), menton=6, regarde=-6, g=(350, 380, 630), cg=(400, 240, 530), d=(-210, 10, 510), cd=(-110, -10, 610),
                pasG=[52, 262, 74], planteG=[4, 130, 0], caleD=0, cuisseD=[-26, 110, 10], genouD=10, piedD=[36])),
        (.66, P((14, 248, -60), -8, 20, 38, hanches=62, menton=4, g=(230, 330, 640), cg=(280, 190, 560), d=(-200, 220, 620), cd=(-220, 90, 620),
                **pieds((66, 240, 74), (70, 480, 360), (6, 70, 0), (20, 0, 0)))),
        (.84, finit(50, 20)),
        (1, finit(20))], vent=9, releve=True)

    # Le talon : le genou monte plié d'abord, la jambe se déplie plus haut que sa tête, et retombe comme une hache. Le buste, qui reculait pour l'équilibrer, s'écrase avec.
    a.ajout("Talon lourd", .56, [
        (0, CHARGEE),
        (.14, P((4, 190, -110), 4, 4, -20, hanches=-10, menton=6, g=(170, 420, 690), cg=(220, 280, 600), d=(-160, 330, 690), cd=(-220, 180, 610), pasG=[76, 246, 70], planteG=[0, 24, 0], pasD=[70, 330, 330], planteD=[10, 4, 0])),
        (.26, P((18, 176, 8), -26, 10, 8, hanches=22, menton=16, g=(210, 270, 700), d=(-240, 60, 590), cg=(260, 120, 610), cd=(-230, -40, 660), pasG=[74, 180, 96], planteG=[28, 40, 0], pasD=[-14, 450, 1070], planteD=[-40, 0, 0])),
        (.42, P((14, 256, -80), 12, 8, 24, hanches=26, menton=4, g=(220, 250, 590), d=(-230, 30, 470), cg=(270, 100, 520), cd=(-230, -60, 560), pasG=[78, 160, 92], planteG=[28, 40, 0], pasD=[-6, 620, 740], planteD=[-40, 4, 0])),
        (.53, P((10, 310, -230), 48, 4, 34, hanches=24, menton=-2, g=(230, 230, 400), d=(-210, 80, 400), cg=(280, 90, 430), cd=(-240, -50, 480), **pieds((100, 80, 130), (92, 520, 68), (52, 34, 0), (-4, 4, 0)))),
        (.78, finit(90, -40)),
        (1, finit(50))], vent=8, releve=True)

    # Le genou plongeant : elle l'attrape à deux mains, pousse sur sa jambe arrière, et ses hanches avancent avec le genou pendant que ses mains le tirent dessus. Le talon vers la fesse, la pointe en bas.
    a.ajout("Genou au ventre", .46, [
        (0, CHARGEE),
        (.14, P((-6, 206, -170), 22, -4, -34, hanches=-20, menton=4, g=(110, 540, 720), d=(-110, 500, 720), cg=(200, 390, 630), cd=(-210, 340, 630), **pieds((100, 290, 68), (104, -90, 118), (0, 14, 0), (48, 24, 0)))),
        (.25, P((8, 266, -60), 14, 2, -2, hanches=10, menton=8, g=(110, 540, 700), d=(-110, 530, 700), cg=(210, 400, 620), cd=(-210, 390, 620), pasG=[94, 280, 78], planteG=[10, 18, 0], pasD=[70, 150, 260], planteD=[60, 6, 0])),
        (.35, P((18, 316, 34), -16, 6, 20, hanches=30, menton=18, g=(130, 420, 590), d=(-140, 440, 590), cg=(230, 270, 560), cd=(-240, 290, 560), caleG=0, caleD=0, cuisseD=[-108, -4, 0], genouD=128, piedD=[48], cuisseG=[24, 6, 0], genouG=12, piedG=[54])),
        (.47, P((22, 344, 20), -20, 6, 26, hanches=36, menton=18, g=(150, 380, 550), d=(-160, 400, 550), cg=(240, 230, 540), cd=(-250, 250, 540), caleG=0, caleD=0, cuisseD=[-116, -4, 0], genouD=126, piedD=[48], cuisseG=[32, 6, 0], genouG=22, piedG=[54])),
        (.74, finit(80, -10)),
        (1, finit(40))], vent=7, releve=True)

    # La ruade : le coup de pied retourné des ceintures noires mesurées. Le regard et les épaules tournent d'abord, le genou se ramasse, et le talon part droit derrière elle, le buste couché de l'autre côté, les mains contre elle.
    a.ajout("Ruade", .52, [
        (0, CHARGEE),
        (.13, P((0, 190, -160), 20, 2, -46, menton=4, vire=-50, regarde=-30, g=(30, 420, 620), d=(-200, 260, 560), cg=(120, 330, 530), cd=(-220, 110, 520), pasG=[70, 250, 70], planteG=[2, -50, 0], pasD=[80, 60, 130], planteD=[40, 70, 0])),
        (.25, P((14, 196, -110), 14, 0, -40, menton=6, vire=-126, regarde=-40, g=(-150, 220, 570), d=(-90, 60, 570), cg=(-170, 300, 480), cd=(-10, -30, 480), pasG=[56, 226, 74], planteG=[8, -130, 0], caleD=0, cuisseD=[-70, 4, 0], genouD=112, piedD=[-10])),
        (.38, P((20, 196, -56), -46, 0, -16, menton=14, vire=-174, regarde=-60, g=(-110, -80, 470), d=(110, -60, 470), cg=(-180, 20, 420), cd=(190, 40, 440), pasG=[40, 196, 92], planteG=[28, -186, 0], pasD=[0, 730, 620], planteD=[-60, 176, 0])),
        (.5, P((20, 214, -66), -44, 0, -18, menton=14, vire=-184, regarde=-60, g=(-110, -60, 470), d=(120, -40, 470), cg=(-180, 40, 420), cd=(200, 60, 440), pasG=[40, 196, 96], planteG=[32, -196, 0], pasD=[0, 730, 590], planteD=[-56, 176, 0])),
        (.62, P((10, 220, -100), 4, 0, -30, menton=8, vire=-250, regarde=-40, g=(120, 200, 600), d=(170, 330, 600), cg=(170, 80, 510), cd=(120, 440, 520), pasG=[60, 200, 84], planteG=[20, -260, 0], caleD=0, cuisseD=[-66, 10, 0], genouD=90, piedD=[10])),
        (.8, finit(60, 0, vire=-360)),
        (1, finit(30, vire=-360))], vent=8)

    # ================================================================ avec une explosion
    # Dans son dos : une main claque sur le côté, elle lui tourne autour couchée dans le virage, une main au ras du sol. Et le genou, ou le poing, lui rentre dans les reins.
    tourne_autour = [
        (0, CHARGEE),
        (.12, P((60, 90, -270), 40, 46, -30, menton=0, g=(260, 250, 230), d=(-250, 90, 500), cg=(260, 170, 420), cd=(-240, -40, 570), epauleD=[0, 16], **pieds((170, 130, 68), (60, -160, 110), (0, 30, 0), (40, 20, 0)))),
        (.32, P((120, 60, -170), 30, 62, -10, menton=2, g=(330, 210, 140), d=(-140, 160, 640), cg=(330, 130, 340), cd=(-180, 20, 640), caleG=0, caleD=0, cuisseG=[-74, 10, 0], genouG=104, piedG=[24], cuisseD=[-6, 40, 0], genouD=40, piedD=[40]))]
    a.ajout("Dans le dos", .6, [
        *tourne_autour,
        (.42, P((40, 120, -80), 30, 14, -26, menton=0, g=(200, 360, 760), d=(-240, 280, 760), cg=(250, 210, 680), cd=(-290, 130, 700), caleG=0, caleD=0, cuisseG=[-20, 8, 0], genouG=60, piedG=[40], cuisseD=[-50, 6, 0], genouD=110, piedD=[40])),
        (.52, P((10, 270, 50), -28, 4, 20, menton=16, g=(200, 40, 560), d=(-200, 60, 560), cg=(240, -100, 640), cd=(-250, -90, 640), caleG=0, caleD=0, cuisseD=[-118, -4, 0], genouD=130, piedD=[48], cuisseG=[34, 6, 0], genouG=24, piedG=[54])),
        (.62, P((10, 306, 36), -34, 4, 26, menton=18, g=(220, 0, 540), d=(-230, 20, 540), cg=(240, -130, 640), cd=(-250, -120, 640), caleG=0, caleD=0, cuisseD=[-124, -4, 0], genouD=126, piedD=[48], cuisseG=[40, 8, 0], genouG=36, piedG=[54])),
        (.82, finit(40, 0)),
        (1, finit(20))], vent=9)

    # Le boulet : ramassée, les deux mains ouvertes derrière elle. L'explosion la jette, elle part toute droite derrière ses deux semelles, couchée en l'air.
    a.ajout("Boulet", .8, [
        (0, CHARGEE),
        (.17, P((0, 60, -270), 60, 0, -10, menton=0, g=(220, -110, 360), d=(-230, -120, 360), cg=(260, -50, 520), cd=(-270, -60, 520), **pieds((106, 170, 68), (110, -60, 92), (0, 12, 0), (30, 24, 0)))),
        (.27, P((0, 110, -60), 20, 0, 0, menton=8, g=(190, -200, 470), d=(-190, -200, 470), cg=(250, -110, 600), cd=(-250, -110, 600), caleG=0, caleD=0, cuisse=[-124, 8, 0], genou=128, pied=[6])),
        (.4, P((0, 230, 130), -84, 0, 0, menton=34, g=(260, 20, 420), d=(-260, 20, 420), cg=(290, 20, 580), cd=(-290, 20, 580), caleG=0, caleD=0, cuisse=[-84, 4, 0], genou=4, pied=[-22])),
        (.52, P((0, 270, 110), -86, 0, 0, menton=34, g=(270, 40, 410), d=(-270, 40, 410), cg=(290, 40, 570), cd=(-290, 40, 570), caleG=0, caleD=0, cuisse=[-82, 6, 0], genou=10, pied=[-16])),
        (.7, P((0, 160, -230), 20, 0, 10, menton=8, g=(230, 60, 380), d=(-220, 60, 380), cg=(290, 0, 500), cd=(-280, 0, 500), **pieds((116, 210, 72), (116, 240, 80), (0, 14, 0), (4, 10, 0)))),
        (1, finit(20))], vent=9)

    # La faux : une main au sol, elle tourne au ras du béton, et sa jambe lui prend les deux chevilles.
    a.ajout("Balayette", .68, [
        (0, CHARGEE),
        (.2, P((40, 170, -330), 60, 10, -50, menton=-4, g=(200, 430, 40), d=(-200, 210, 420), cg=(240, 290, 220), cd=(-240, 60, 440), pasG=[110, 250, 68], planteG=[4, 20, 0], pasD=[-260, -80, 100], planteD=[20, -40, 0])),
        (.42, P((60, 160, -330), 50, 30, 50, menton=-2, g=(330, 260, 40), d=(-180, 190, 420), cg=(330, 150, 230), cd=(-200, 50, 450), pasG=[104, 190, 76], planteG=[16, 70, 0], pasD=[-20, 640, 96], planteD=[14, 40, 20])),
        (.55, P((60, 160, -326), 50, 30, 120, menton=-2, g=(340, 200, 40), d=(90, 390, 470), cg=(340, 100, 230), cd=(0, 260, 420), pasG=[104, 170, 84], planteG=[24, 110, 0], pasD=[330, 440, 100], planteD=[14, 100, 20])),
        (.78, finit(10, -60)),
        (1, finit(10))], vent=8)
