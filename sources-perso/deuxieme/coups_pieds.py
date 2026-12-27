"""Ses pieds et ses genoux : toute la hanche derrière, et le buste jeté de l'autre côté."""
from bagarre import CHARGEE, P, finit, pieds


def coups_de_pied(a):
    # La semelle. Relevée sur un vrai coup de pied de face (karaté, capture libre de droits), puis grossie : le genou monte d'abord, plié contre elle, ses hanches avancent dessous, la jambe se déplie la dernière, et le buste part en arrière pour lui faire contrepoids. Le pied d'appui pivote.
    a.ajout("Semelle", .56, [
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
    a.ajout("Tibia bas", .44, [
        (0, CHARGEE),
        (.17, P((30, 130, -150), 24, 16, -26, menton=2, g=(60, 370, 720), d=(-230, 110, 700), cg=(160, 240, 600), cd=(-280, -20, 600), caleD=0, cuisseD=[36, 40, 0], genouD=92, piedD=[30], pasG=[92, 220, 68], planteG=[0, 44, 0])),
        (.35, P((74, 190, -96), 0, 50, 82, menton=4, regarde=-6, g=(330, 190, 600), d=(-150, -130, 520), cg=(330, 60, 560), cd=(-190, -130, 640), cuisseD=[-16, 34, 0], genouD=4, piedD=[24], pasG=[84, 160, 96], planteG=[34, 96, 0], **hanche)),
        (.47, P((80, 204, -120), 10, 44, 124, menton=4, regarde=-6, g=(330, 100, 600), d=(20, -170, 540), cg=(330, -20, 570), cd=(-70, -220, 640), cuisseD=[-16, 24, 0], genouD=24, piedD=[20], pasG=[84, 150, 100], planteG=[36, 124, 0], **hanche)),
        (.72, finit(40, 0, pasD=[110, 330, 110], planteD=[4, 10, 0])),
        (1, finit(20))], vent=8)

    # Le tibia dans la tête : elle est couchée à l'horizontale, et la jambe arrive de tout là-haut.
    a.ajout("Tibia haut", .5, [
        (0, CHARGEE),
        (.19, P((40, 130, -110), 16, 24, -16, menton=2, g=(90, 350, 740), d=(-220, 140, 700), cg=(190, 210, 620), cd=(-270, 10, 600), caleD=0, cuisseD=[-20, 66, 0], genouD=120, piedD=[30], pasG=[82, 210, 72], planteG=[6, 50, 0])),
        (.38, P((60, 180, 26), -6, 66, 86, menton=2, regarde=-6, g=(340, 150, 520), d=(-110, -110, 560), cg=(340, 20, 520), cd=(-150, -130, 700), cuisseD=[-14, 78, 0], genouD=2, piedD=[26], pasG=[66, 160, 124], planteG=[54, 100, 0], **hanche)),
        (.5, P((60, 196, 10), 0, 60, 126, menton=2, regarde=-6, g=(330, 60, 540), d=(60, -170, 560), cg=(330, -60, 540), cd=(-30, -230, 680), cuisseD=[-12, 70, 0], genouD=16, piedD=[24], pasG=[66, 150, 126], planteG=[56, 126, 0], **hanche)),
        (.74, finit(50, 20, pasD=[110, 330, 200], planteD=[10, 16, 0])),
        (1, finit(20))], vent=9)

    # Le talon : la jambe monte plus haut que sa tête, et retombe comme une hache. Elle s'écrase avec.
    a.ajout("Talon lourd", .56, [
        (0, CHARGEE),
        (.24, P((20, 150, 10), -30, 12, 6, menton=16, g=(230, 170, 760), d=(-230, 60, 700), cg=(290, 30, 660), cd=(-270, -50, 660), pasG=[72, 130, 116], planteG=[44, 34, 0], pasD=[-20, 430, 1080], planteD=[-40, 0, 0])),
        (.42, P((14, 250, -80), 16, 8, 24, menton=2, g=(230, 170, 560), d=(-230, -30, 520), cg=(290, 40, 560), cd=(-250, -90, 610), pasG=[78, 110, 100], planteG=[34, 36, 0], pasD=[-6, 620, 740], planteD=[-40, 4, 0])),
        (.53, P((10, 310, -250), 66, 4, 34, menton=-6, g=(230, 170, 380), d=(-210, 60, 380), cg=(300, 60, 460), cd=(-260, -50, 500), **pieds((100, 40, 130), (92, 520, 68), (56, 34, 0), (-4, 4, 0)))),
        (.76, finit(90, -40)),
        (1, finit(50))], vent=8)

    # Le genou plongeant : elle se jette dedans, les deux coudes tirés en arrière, tout le corps derrière le genou.
    a.ajout("Genou au ventre", .46, [
        (0, CHARGEE),
        (.16, P((-10, 180, -190), 46, 0, -40, menton=2, g=(130, 480, 740), d=(-130, 440, 740), cg=(210, 320, 620), cd=(-230, 260, 600), **pieds((96, 280, 68), (100, -120, 130), (0, 14, 0), (50, 24, 0)))),
        (.35, P((20, 300, 40), -30, 6, 34, menton=20, g=(210, 40, 470), d=(-200, 60, 480), cg=(250, -110, 580), cd=(-250, -90, 600), caleG=0, caleD=0, cuisseD=[-112, -6, 0], genouD=128, piedD=[46], cuisseG=[34, 6, 0], genouG=14, piedG=[54])),
        (.47, P((24, 330, 24), -34, 6, 40, menton=20, g=(220, 10, 450), d=(-210, 30, 460), cg=(250, -140, 570), cd=(-250, -120, 590), caleG=0, caleD=0, cuisseD=[-120, -6, 0], genouD=126, piedD=[46], cuisseG=[40, 6, 0], genouG=30, piedG=[54])),
        (.74, finit(80, -10)),
        (1, finit(40))], vent=7)

    # La ruade : elle lui tourne le dos, les mains presque au sol, et le talon part droit derrière elle, comme une mule.
    a.ajout("Ruade", .52, [
        (0, CHARGEE),
        (.2, P((10, 170, -190), 40, 6, -40, menton=2, vire=-96, regarde=-20, g=(-120, 260, 520), d=(80, 160, 560), pasG=[60, 230, 72], planteG=[4, -100, 0], pasD=[10, 190, 260], planteD=[10, 130, 0])),
        (.38, P((20, 190, -70), -66, 0, -20, menton=14, vire=-172, regarde=-60, g=(170, 40, 330), d=(-60, -40, 380), cg=(230, 60, 500), pasG=[40, 180, 100], planteG=[34, -190, 0], pasD=[0, 740, 640], planteD=[-60, 176, 0])),
        (.5, P((20, 214, -80), -62, 0, -20, menton=14, vire=-184, regarde=-60, g=(180, 60, 320), d=(-60, -30, 370), cg=(230, 70, 490), pasG=[40, 180, 110], planteG=[42, -200, 0], pasD=[0, 750, 610], planteD=[-56, 176, 0])),
        (.76, finit(60, 0, vire=-360, pasD=[100, 400, 100], planteD=[-6, 360, 0])),
        (1, finit(30, vire=-360))], vent=8)

    # ================================================================ avec une explosion
    # Dans son dos : une main claque sur le côté, elle lui tourne autour couchée dans le virage, une main au ras du sol. Et le genou, ou le poing, lui rentre dans les reins.
    tourne_autour = [
        (0, CHARGEE),
        (.12, P((60, 90, -270), 40, 46, -30, menton=0, g=(260, 250, 230), d=(-300, 60, 560), cg=(260, 170, 420), cd=(-250, 0, 640), epauleD=[0, 16], **pieds((170, 130, 68), (60, -160, 110), (0, 30, 0), (40, 20, 0)))),
        (.32, P((120, 60, -170), 30, 62, -10, menton=2, g=(330, 210, 140), d=(-200, 40, 760), cg=(330, 130, 340), caleG=0, caleD=0, cuisseG=[-74, 10, 0], genouG=104, piedG=[24], cuisseD=[-6, 40, 0], genouD=40, piedD=[40]))]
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
        (.2, P((40, 170, -330), 60, 10, -50, menton=-4, g=(200, 430, 40), d=(-210, 150, 520), cg=(240, 290, 220), pasG=[110, 250, 68], planteG=[4, 20, 0], pasD=[-260, -80, 100], planteD=[20, -40, 0])),
        (.42, P((60, 160, -330), 50, 30, 50, menton=-2, g=(330, 260, 40), d=(-170, -60, 620), cg=(330, 150, 230), cd=(-210, -80, 640), pasG=[104, 190, 76], planteG=[16, 70, 0], pasD=[-20, 640, 96], planteD=[14, 40, 20])),
        (.55, P((60, 160, -326), 50, 30, 120, menton=-2, g=(340, 200, 40), d=(20, -120, 640), cg=(340, 100, 230), pasG=[104, 170, 84], planteG=[24, 110, 0], pasD=[330, 440, 100], planteD=[14, 100, 20])),
        (.78, finit(10, -60)),
        (1, finit(10))], vent=8)
