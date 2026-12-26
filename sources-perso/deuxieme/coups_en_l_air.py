"""Ceux d'en l'air. Une explosion l'y porte, une autre la jette autour de lui, et la dernière le renvoie au sol."""
from bagarre import CHARGEE, EN_VOL, LIBRES, P, finit, finit_en_vol, pieds, pivote


def en_l_air(a):
    # ================================================================ elle va le chercher
    # Elle colle une paume au sol, et l'explosion la fait monter derrière son poing.
    a.ajout("Fusee poing", .6, [
        (0, CHARGEE),
        (.14, P((-6, 70, -300), 58, 0, -44, menton=-8, bosse=16, g=(190, 130, 130), d=(-200, -60, 330), cg=(280, 10, 310), cd=(-290, -130, 460), poingG=0, mainG=[-50, 0, 0], **pieds((106, 200, 68), (110, -150, 104), (0, 12, 0), (42, 30, 0)))),
        (.32, P((-4, 110, 40), 2, -8, -40, menton=16, bosse=8, g=(210, -110, 260), d=(-150, 110, 520), cg=(260, -60, 500), cd=(-240, -50, 600), poingG=0, mainG=[-60, 0, 0], cuisseG=[-58, 8, 0], genouG=84, piedG=[44], cuisseD=[24, 8, 0], genouD=30, piedD=[62], **LIBRES)),
        (.5, P((10, 150, 130), -22, -12, 52, menton=28, bosse=12, g=(250, -150, 360), d=(-10, 270, 1160), cg=(290, -80, 600), cd=(-100, 230, 930), epauleD=[12, 34], poingG=0, mainG=[-60, 0, 0], cuisseG=[-116, 6, 0], genouG=122, piedG=[30], cuisseD=[26, 6, 0], genouD=10, piedD=[66], **LIBRES)),
        (.62, P((24, 150, 150), -26, -8, 86, menton=24, bosse=10, g=(260, -190, 420), d=(140, 150, 1130), cg=(290, -120, 630), cd=(40, 200, 950), epauleD=[10, 34], poingG=.3, cuisseG=[-96, 8, 0], genouG=112, piedG=[34], cuisseD=[34, 6, 0], genouD=44, piedD=[60], **LIBRES)),
        (.84, finit_en_vol(20, 30)),
        (1, finit_en_vol())], vent=10)

    # Les deux paumes au sol, la tête en bas : l'explosion la fait monter les pieds devant, toute droite, et ses deux semelles le cueillent par-dessous.
    droite = dict(menton=-34, bosse=30, g=(110, 170, 980), d=(-110, 170, 980), cg=(170, 160, 760), cd=(-170, 160, 760), poing=0, main=[-70, 0, 0], pied=[8], **LIBRES)
    a.ajout("Fusee pieds", .62, [
        (0, CHARGEE),
        (.13, P((0, 130, -170), 104, 0, 0, menton=-20, bosse=10, g=(130, 400, 20), d=(-130, 400, 20), cg=(240, 300, 190), cd=(-240, 300, 190), poing=0, main=[-70, 0, 0], **pieds((90, 100, 80), (100, -200, 116), (12, 12, 0), (46, 20, 0)))),
        (.27, pivote(P((0, 190, 0), 10, 0, 0, **droite, cuisseG=[-50, 8, 0], genouG=70, cuisseD=[-16, 8, 0], genouD=50), 128)),
        (.38, pivote(P((0, 170, 30), 0, 0, 0, **droite, cuisse=[-40, 5, 0], genou=64), 168)),
        (.5, pivote(P((0, 150, 90), -8, 0, 0, **droite, cuisse=[2, 4, 0], genou=3), 184)),
        (.6, pivote(P((0, 150, 60), 10, 0, 0, **droite, cuisse=[-52, 8, 0], genou=74), 226)),
        (.74, pivote(P((0, 110, 10), 34, 0, 20, menton=4, bosse=12, g=(210, 220, 600), d=(-210, 220, 600), cg=(260, 60, 600), cd=(-260, 60, 600), cuisse=[-98, 10, 0], genou=112, pied=[24], **LIBRES), 304)),
        (.88, finit_en_vol(20, 10, bascule=360)),
        (1, finit_en_vol(bascule=360))], vent=10)

    # ================================================================ elle le travaille en l'air
    # Le crochet : l'explosion lui part derrière le poing.
    a.ajout("Air crochet", .52, [
        (0, EN_VOL),
        (.2, P((-24, 20, -20), 20, -26, -112, menton=6, bosse=14, g=(110, 320, 820), d=(-330, -190, 780), cg=(180, 200, 700), cd=(-330, -40, 760), epauleD=[-20, 16], cuisseG=[-78, 14, 0], genouG=110, piedG=[24], cuisseD=[34, 16, 0], genouD=78, piedD=[54], **LIBRES)),
        (.42, P((34, 140, 0), 18, 32, 64, menton=4, g=(280, -50, 630), d=(-20, 630, 850), cg=(300, -120, 640), cd=(-170, 460, 860), epauleD=[38, 18], poingG=.5, cuisseG=[-26, 18, 0], genouG=94, piedG=[46], cuisseD=[-30, 26, 0], genouD=66, piedD=[50], **LIBRES)),
        (.54, P((70, 170, -40), 30, 46, 122, menton=2, g=(290, -170, 520), d=(330, 360, 640), cg=(300, -180, 580), cd=(180, 430, 720), poingG=.5, cuisseG=[-10, 20, 0], genouG=84, piedG=[50], cuisseD=[-72, 18, 0], genouD=96, piedD=[34], **LIBRES)),
        (.82, finit_en_vol(30, -10)),
        (1, finit_en_vol())], vent=10)

    # Les genoux : gauche, droite, et le droit de toutes ses forces.
    genou = dict(cuisseG=[-122, 2, 0], genouG=134, piedG=[46], cuisseD=[26, 8, 0], genouD=50, piedD=[62], **LIBRES)
    autre = dict(cuisseD=[-122, 2, 0], genouD=134, piedD=[46], cuisseG=[26, 8, 0], genouG=50, piedG=[62], **LIBRES)
    a.ajout("Air genoux", .74, [
        (0, EN_VOL),
        (.17, P((14, 170, 50), -12, 6, -34, menton=16, bosse=10, g=(230, 60, 620), d=(-150, 330, 830), cg=(280, 0, 660), cd=(-230, 210, 740), **genou)),
        (.35, P((-14, 180, 60), -12, -6, 34, menton=16, bosse=10, d=(-230, 60, 640), g=(150, 330, 850), cd=(-280, 0, 680), cg=(230, 210, 760), **autre)),
        (.46, P((0, 70, 10), 26, 0, -46, menton=2, bosse=14, g=(180, 330, 780), d=(-220, 240, 760), cg=(230, 180, 660), cd=(-280, 60, 700), cuisseG=[-40, 8, 0], genouG=88, piedG=[40], cuisseD=[52, 10, 0], genouD=84, piedD=[58], **LIBRES)),
        (.57, P((6, 240, 110), -34, -6, 44, menton=36, bosse=4, g=(260, -200, 560), d=(-250, -170, 620), cg=(290, -130, 700), cd=(-290, -110, 740), cuisseD=[-128, 0, 0], genouD=138, piedD=[50], cuisseG=[42, 6, 0], genouG=22, piedG=[66], **LIBRES)),
        (.67, P((10, 240, 90), -14, 0, 60, menton=22, bosse=6, g=(270, -160, 540), d=(-220, 60, 700), cg=(290, -110, 670), cd=(-270, 0, 740), cuisseD=[-112, 6, 0], genouD=112, piedD=[44], cuisseG=[34, 8, 0], genouG=50, piedG=[62], **LIBRES)),
        (.86, finit_en_vol(20, 10)),
        (1, finit_en_vol())], vent=9)

    # La massue : l'explosion la fait passer par-dessus lui, et tout son poids tombe derrière son coude.
    boule = dict(menton=10, bosse=16, g=(170, 330, 560), d=(-170, 330, 560), cg=(240, 170, 560), cd=(-240, 170, 560), cuisse=[-112, 8, 0], genou=126, pied=[20], **LIBRES)
    a.ajout("Air massue", .58, [
        (0, EN_VOL),
        (.12, P((0, 60, 10), 4, 0, -20, menton=12, bosse=8, g=(220, 60, 330), d=(-220, 20, 330), cg=(270, 40, 530), cd=(-270, 10, 530), poing=0, main=[-60, 0, 0], cuisseG=[-60, 8, 0], genouG=80, cuisseD=[10, 8, 0], genouD=50, pied=[50], **LIBRES)),
        (.22, pivote(P((0, 60, 60), 36, 0, 0, **boule), 96)),
        (.3, pivote(P((0, 60, 60), 44, 0, 0, **boule), 200)),
        (.38, pivote(P((0, 60, 60), 20, 0, -40, menton=0, bosse=20, g=(200, 330, 760), d=(-150, 40, 960), cg=(240, 190, 660), cd=(-290, 90, 960), cuisse=[-60, 10, 0], genou=96, pied=[40], **LIBRES), 306)),
        (.5, pivote(P((0, 130, 0), 66, 0, 40, menton=-14, bosse=8, g=(250, -20, 560), d=(40, 330, 600), cg=(290, -110, 600), cd=(-40, 520, 560), epauleD=[34, 6], cuisseG=[-10, 14, 0], genouG=96, piedG=[52], cuisseD=[24, 14, 0], genouD=60, piedD=[58], **LIBRES), 360)),
        (.62, pivote(P((10, 150, -90), 84, 0, 62, menton=-20, bosse=6, g=(260, -40, 430), d=(70, 330, 400), cg=(300, -110, 500), cd=(20, 510, 330), epauleD=[34, 4], cuisseG=[-30, 14, 0], genouG=104, piedG=[50], cuisseD=[10, 14, 0], genouD=76, piedD=[56], **LIBRES), 360)),
        (.84, finit_en_vol(10, -30, bascule=360)),
        (1, finit_en_vol(bascule=360))], vent=9)

    # La faux : l'explosion la fait passer dans son dos, et son tibia lui casse les reins.
    hanche = dict(partage=(.86, .07, .07))
    a.ajout("Air faux", .52, [
        (0, EN_VOL),
        (.18, P((-40, 40, 10), 26, -40, -86, menton=4, bosse=12, g=(60, 330, 700), d=(-330, -90, 520), cg=(150, 190, 620), cd=(-330, -60, 660), poingD=0, mainD=[-40, 0, 0], cuisseG=[-88, 10, 0], genouG=112, piedG=[26], cuisseD=[-20, 20, 0], genouD=110, piedD=[44], **LIBRES)),
        (.36, P((0, 80, 50), 14, 24, -40, menton=4, regarde=-6, g=(220, 220, 560), d=(-240, 60, 760), cg=(270, 90, 560), cd=(-280, -40, 710), cuisseG=[-14, 8, 0], genouG=78, piedG=[48], cuisseD=[26, 50, 0], genouD=112, piedD=[36], **LIBRES)),
        (.48, P((70, 190, 90), -2, 74, 72, menton=2, regarde=-10, g=(330, 160, 330), d=(-90, -130, 730), cg=(330, 40, 400), cd=(-120, -140, 850), cuisseG=[30, -4, 0], genouG=70, piedG=[54], cuisseD=[-12, 82, 0], genouD=2, piedD=[30], **hanche, **LIBRES)),
        (.6, P((90, 200, 40), 6, 70, 138, menton=2, regarde=-10, g=(340, 40, 260), d=(80, -200, 640), cg=(340, -60, 370), cd=(-10, -240, 740), cuisseG=[-14, 6, 0], genouG=78, piedG=[44], cuisseD=[-14, 66, 0], genouD=30, piedD=[30], **hanche, **LIBRES)),
        (.84, finit_en_vol(20, -10)),
        (1, finit_en_vol())], vent=9)

    # ================================================================ elle le renvoie au sol
    # La détonation : elle lui plonge dessus la tête la première, la paume sur lui, l'autre main qui tient le poignet. Il part comme une météorite, et le recul la renverse.
    vise = dict(poing=0, mainD=[62, 0, 0], mainG=[30, 0, 0])
    a.ajout("Detonation", .86, [
        (0, EN_VOL),
        (.13, pivote(P((-20, 40, 60), -16, -14, -104, menton=14, bosse=12, g=(70, 450, 640), d=(-300, -260, 800), cg=(160, 280, 680), cd=(-330, -90, 820), poing=0, mainD=[40, 0, 0], cuisseG=[-104, 12, 0], genouG=118, piedG=[26], cuisseD=[26, 14, 0], genouD=96, piedD=[54], **LIBRES), 14)),
        (.26, pivote(P((0, 120, 40), 30, 0, 26, menton=-14, bosse=18, g=(20, 460, 520), d=(-20, 520, 480), cg=(210, 330, 580), cd=(-190, 350, 570), epauleD=[26, 4], **vise, cuisseG=[-58, 12, 0], genouG=104, piedG=[46], cuisseD=[-6, 14, 0], genouD=70, piedD=[58], **LIBRES), 46)),
        (.34, pivote(P((0, 130, 20), 30, 0, 32, menton=-16, bosse=22, g=(20, 480, 520), d=(-20, 550, 480), cg=(220, 340, 580), cd=(-200, 370, 570), epauleD=[32, 4], **vise, cuisseG=[-48, 12, 0], genouG=112, piedG=[48], cuisseD=[8, 14, 0], genouD=78, piedD=[60], **LIBRES), 56)),
        (.42, P((0, 10, 110), -12, 0, 10, menton=26, bosse=6, g=(210, 290, 820), d=(-160, 360, 880), cg=(270, 130, 740), cd=(-250, 180, 780), poing=0, main=[40, 0, 0], cuisseG=[-84, 16, 0], genouG=56, piedG=[50], cuisseD=[-58, 16, 0], genouD=48, piedD=[50], **LIBRES)),
        (.52, pivote(P((0, 0, 130), -20, 0, 0, menton=20, bosse=6, g=(260, 60, 960), d=(-250, 100, 980), cg=(290, 0, 800), cd=(-290, 20, 810), poing=.1, cuisseG=[-96, 16, 0], genouG=60, cuisseD=[-80, 16, 0], genouD=56, pied=[44], **LIBRES), -84)),
        (.64, pivote(P((0, 0, 100), 30, 0, 0, **boule), -196)),
        (.76, pivote(P((0, 0, 60), 30, 0, 0, **boule), -300)),
        (.9, pivote(P((0, 10, 10), 16, 0, 20, menton=6, bosse=10, g=(260, 90, 560), d=(-260, 60, 600), cg=(280, 0, 620), cd=(-280, -20, 650), poing=.3, cuisseG=[-40, 12, 0], genouG=60, piedG=[40], cuisseD=[-74, 12, 0], genouD=84, piedD=[30], **LIBRES), -360)),
        (1, pivote(P((0, 10, 0), 10, 0, 20, menton=6, bosse=8, g=(250, 70, 520), d=(-250, 40, 560), cg=(280, -10, 610), cd=(-280, -30, 640), poing=.3, cuisseG=[-24, 12, 0], genouG=40, piedG=[36], cuisseD=[-60, 12, 0], genouD=70, piedD=[30], **LIBRES), -360))], vent=9)

    # Le pilon : les deux semelles sur lui, ses mains explosent vers le ciel, et elle descend dessus jusqu'au sol, ramassée. Elle reste ainsi tant qu'il tombe.
    monte = dict(poing=0, main=[-50, 0, 0], **LIBRES)
    a.ajout("Pilon", .9, [
        (0, EN_VOL),
        (.14, P((0, 60, 140), -10, 0, -10, menton=16, bosse=10, g=(210, 130, 1000), d=(-210, 110, 1000), cg=(270, 130, 800), cd=(-270, 110, 800), poing=.2, cuisse=[-124, 8, 0], genou=134, pied=[0], **LIBRES)),
        (.24, P((0, 70, 160), 16, 0, 0, menton=-10, bosse=20, g=(190, 40, 1090), d=(-190, 40, 1090), cg=(270, 90, 930), cd=(-270, 90, 930), **monte, cuisse=[-130, 8, 0], genou=138, pied=[-6])),
        (.34, P((0, 60, 60), 14, 0, 0, menton=-16, bosse=22, g=(200, -40, 1010), d=(-200, -40, 1010), cg=(280, 40, 870), cd=(-280, 40, 870), **monte, cuisse=[-20, 7, 0], genou=24, pied=[-4])),
        (.385, P((0, 20, -190), 34, 0, 14, menton=-8, bosse=26, g=(270, -170, 730), d=(-240, -210, 720), cg=(320, -50, 590), cd=(-310, -80, 580), **monte, cuisse=[-112, 22, 0], genou=130, pied=[24])),
        (.5, P((0, 26, -210), 44, 0, 20, menton=-12, bosse=28, g=(300, -200, 640), d=(-260, -240, 640), cg=(330, -60, 530), cd=(-320, -100, 530), **monte, cuisse=[-114, 26, 0], genou=136, pied=[26])),
        (.66, P((0, 30, -216), 40, 0, 22, menton=-10, bosse=28, g=(280, -210, 680), d=(-240, -260, 670), cg=(330, -70, 550), cd=(-310, -110, 540), **monte, cuisse=[-116, 26, 0], genou=138, pied=[26])),
        (.72, P((0, 70, -276), 72, 0, 22, menton=-24, bosse=18, g=(230, 150, 330), d=(-220, 260, 110), cg=(300, 60, 440), cd=(-300, 110, 330), poingG=.6, poingD=1, **pieds((130, 40, 72), (120, 10, 72), (0, 26, 0), (0, 26, 0)))),
        (.8, P((0, 74, -262), 62, 0, 24, menton=-16, bosse=16, g=(240, 130, 380), d=(-220, 250, 160), cg=(300, 40, 480), cd=(-300, 90, 360), poingG=.6, poingD=1, **pieds((130, 60, 72), (120, -30, 74), (0, 24, 0), (6, 28, 0)))),
        (.92, finit(-60, -30)),
        (1, finit(-80))], vent=9)
