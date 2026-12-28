"""Ses esquives : elle ne danse pas, une paume explose et la jette hors du coup. Elle finit au ras du sol, une main par terre, les semelles qui raclent, prête à repartir.

Chacune est écrite vers sa gauche ; le jeu a les miroirs. C'est lui qui la déplace. Leurs durées sont celles d'`esquive.ts`.
"""
from bagarre import LIBRES, P, finit, pieds, pivote

DUREE = dict(cote=.42, recul=.42, tour=.5, avant=.4, parfaite=.78, dessus=.84, grande=.82)


def bras(haut, g, d, cg, cd):
    """Ses poings et ses coudes, écrits comme si elle était debout, alors que ses hanches sont à `haut` au-dessus."""
    return {nom: (x, y, z + haut) for nom, (x, y, z) in dict(g=g, d=d, cg=cg, cd=cd).items()}


def esquives(a):
    # De côté : la paume droite explose loin d'elle, et tout son corps part de l'autre côté, presque couché. Sa main gauche racle le sol.
    a.ajout("Esquive cote", DUREE["cote"], [
        (0, P((50, 10, -214), 30, 40, -22, menton=4, bosse=16, g=(300, 170, 380), d=(-370, -10, 450), cg=(270, 50, 480), cd=(-250, -40, 560), poingG=.2, poingD=0, mainD=[-70, 0, 0], **pieds((196, 60, 110), (196, -30, 84), (0, 20, 0), (20, 40, 0)))),
        (.2, P((56, 10, -236), 24, 66, -14, menton=2, bosse=14, g=(430, 120, 90), d=(-300, -40, 590), cg=(380, 40, 280), cd=(-160, -90, 560), poingG=0, mainG=[-50, 0, 0], poingD=0, mainD=[-60, 0, 0], **pieds((90, 60, 120), (400, -30, 170), (0, 26, 0), (30, 50, 0)))),
        (.44, P((14, 10, -270), 34, 58, 4, menton=0, bosse=12, g=(400, 170, 24), d=(-260, -160, 640), cg=(380, 50, 230), cd=(-200, -170, 460), poingG=0, mainG=[-64, 0, 0], poingD=.2, **pieds((110, 90, 72), (430, -20, 78), (0, 30, 0), (6, 54, 0)))),
        (.68, P((-10, 60, -258), 46, 30, 26, menton=2, bosse=16, g=(320, 250, 60), d=(-280, 10, 470), cg=(340, 90, 280), cd=(-290, -70, 560), poingG=.1, mainG=[-50, 0, 0], poingD=.8, **pieds((116, 170, 68), (320, -90, 84), (0, 20, 0), (24, 46, 0)))),
        (.88, finit(-10, -26)),
        (1, finit())], vent=10)

    # En arrière : sa paume lui part à la figure, et le recul l'emporte. Couchée en arrière, un talon planté devant, l'autre main qui racle derrière elle.
    a.ajout("Esquive recul", DUREE["recul"], [
        (0, P((0, 0, -176), 12, 0, 40, menton=6, bosse=12, g=(280, -140, 480), d=(-40, 500, 690), cg=(290, -170, 590), cd=(-90, 280, 690), epauleD=[34, 10], poingD=0, mainD=[-74, 0, 0], poingG=.2, **pieds((112, -130, 90), (92, 230, 84), (20, 40, 0), (-6, 8, 0)))),
        (.2, P((0, -70, -196), -34, 8, 56, menton=20, bosse=10, g=(290, -400, 300), d=(-80, 400, 830), cg=(300, -260, 440), cd=(-140, 170, 750), epauleD=[26, 10], poingD=0, mainD=[-66, 0, 0], poingG=0, mainG=[-40, 0, 0], **pieds((118, -40, 90), (90, 300, 170), (10, 44, 0), (-34, 6, 0)))),
        (.44, P((0, -60, -276), -36, 14, 48, menton=22, bosse=12, g=(290, -390, 30), d=(-160, 270, 640), cg=(330, -290, 220), cd=(-220, 70, 580), poingD=.1, mainD=[-50, 0, 0], poingG=0, mainG=[-60, 0, 0], **pieds((124, 20, 74), (92, 330, 84), (10, 46, 0), (-26, 8, 0)))),
        (.68, P((6, 10, -262), 22, 10, 40, menton=8, bosse=16, g=(330, -190, 180), d=(-190, 260, 440), cg=(340, -150, 380), cd=(-250, 80, 500), poing=.8, **pieds((116, 40, 74), (100, 200, 72), (14, 30, 0), (0, 16, 0)))),
        (.88, finit(-20, -24)),
        (1, finit())], vent=10)

    # Autour de lui : elle rentre sous son bras et lui roule contre le flanc, dos à lui. Le jeu la fait tourner sur elle-même.
    a.ajout("Esquive tour", DUREE["tour"], [
        (0, P((30, 30, -216), 50, 24, -26, menton=0, bosse=20, g=(240, 330, 420), d=(-300, -260, 420), cg=(280, 180, 480), cd=(-280, -120, 520), poingD=0, mainD=[-70, 0, 0], poingG=.4, **pieds((118, 260, 72), (108, -200, 120), (0, 14, 0), (44, 30, 0)))),
        (.24, P((40, 40, -246), 50, 34, 34, menton=0, bosse=20, g=(360, -40, 360), d=(-160, 270, 400), cg=(330, -10, 500), cd=(-250, 130, 440), poing=.6, **pieds((130, 90, 72), (40, 240, 110), (0, 26, 0), (0, 10, 0)))),
        (.48, P((0, -10, -226), 14, -6, 40, menton=12, bosse=18, g=(330, -160, 470), d=(-120, 280, 600), cg=(320, -160, 560), cd=(-250, 170, 540), poing=.8, **pieds((150, -40, 76), (120, 150, 72), (0, 34, 0), (0, 20, 0)))),
        (.7, P((-20, 20, -262), 44, -30, -10, menton=4, bosse=16, g=(250, 180, 470), d=(-350, 140, 40), cg=(290, 50, 520), cd=(-350, 20, 250), poingD=0, mainD=[-60, 0, 0], poingG=.9, **pieds((240, -30, 80), (120, 150, 72), (10, 40, 0), (0, 24, 0)))),
        (.88, finit(0, -26)),
        (1, finit())], vent=9)

    # Vers lui, de loin : ses deux paumes explosent dans son dos, et elle passe dessous, le menton au ras du sol.
    a.ajout("Esquive avant", DUREE["avant"], [
        (0, P((0, 0, -190), 60, 0, -8, menton=-16, bosse=10, g=(260, -300, 420), d=(-260, -300, 420), cg=(290, -110, 500), cd=(-290, -110, 500), poing=0, main=[-66, 0, 0], **pieds((104, 200, 84), (104, -230, 140), (0, 12, 0), (54, 22, 0)))),
        (.26, P((0, 40, -250), 84, 0, 0, menton=-30, bosse=8, g=(230, -120, 420), d=(-230, -120, 420), cg=(280, 50, 440), cd=(-280, 50, 440), poing=0, main=[-50, 0, 0], **pieds((104, 260, 90), (104, -330, 150), (0, 12, 0), (66, 16, 0)))),
        (.54, P((10, 40, -282), 74, 8, 16, menton=-22, bosse=12, g=(290, 330, 40), d=(-270, -60, 420), cg=(320, 240, 220), cd=(-300, 60, 500), poingG=0, mainG=[-60, 0, 0], poingD=.6, **pieds((118, 250, 70), (110, -290, 104), (0, 18, 0), (54, 26, 0)))),
        (.86, finit(20, -30)),
        (1, finit(10))], vent=11)

    # ================================================================ au tout dernier moment
    # La vrille : sa paume droite explose contre le sol, et elle part à plat, la tête devant, en tournant autour de sa route. Le poing de l'autre ne trouve que l'explosion.
    droite = dict(bosse=20, **LIBRES)
    a.ajout("Parfaite vrille", DUREE["parfaite"], [
        (0, P((-10, 10, -250), 44, 14, -20, menton=0, bosse=18, g=(300, 220, 420), d=(-300, 90, 60), cg=(290, 70, 480), cd=(-320, 0, 260), poingD=0, mainD=[-60, 0, 0], poingG=.3, **pieds((150, 110, 72), (170, -90, 90), (0, 20, 0), (24, 40, 0)))),
        (.1, pivote(P((60, 0, -60), 10, 0, 0, menton=-10, g=(180, 120, 900), d=(-250, -110, 520), cg=(240, 60, 760), cd=(-290, -60, 640), poing=.1, cuisseG=[-60, 10, 0], genouG=80, piedG=[40], cuisseD=[10, 16, 0], genouD=30, piedD=[58], **droite), 46, 62, -30)),
        (.24, pivote(P((40, 0, 150), 6, 0, 0, menton=-12, g=(120, 150, 640), d=(-130, 130, 590), cg=(220, 20, 560), cd=(-230, 20, 560), poing=.6, cuisseG=[-20, 8, 0], genouG=50, piedG=[56], cuisseD=[8, 8, 0], genouD=24, piedD=[60], **droite), 84, 92, 100)),
        (.4, pivote(P((0, 0, 190), 4, 0, 0, menton=-10, g=(110, 160, 620), d=(-110, 150, 620), cg=(210, 20, 550), cd=(-210, 20, 550), poing=.8, cuisseG=[2, 7, 0], genouG=30, piedG=[60], cuisseD=[-18, 8, 0], genouD=52, piedD=[56], **droite), 88, 92, 226)),
        (.54, pivote(P((-10, 0, 90), 16, 0, 0, menton=-10, g=(230, 200, 800), d=(-240, -60, 600), cg=(270, 90, 700), cd=(-280, -80, 680), poing=.1, cuisseG=[-46, 10, 0], genouG=66, piedG=[40], cuisseD=[-6, 14, 0], genouD=40, piedD=[50], **droite), 64, 74, 330)),
        (.66, pivote(P((10, 10, -272), 36, 56, 4, menton=0, bosse=12, g=(400, 170, 24), d=(-240, -170, 660), cg=(380, 50, 230), cd=(-190, -170, 470), poingG=0, mainG=[-64, 0, 0], poingD=.2, **pieds((110, 90, 72), (430, -20, 78), (0, 30, 0), (6, 54, 0))), 0, 0, 360)),
        (.8, pivote(P((-10, 50, -262), 46, 30, 26, menton=2, bosse=16, g=(320, 250, 60), d=(-280, 10, 470), cg=(340, 90, 280), cd=(-290, -70, 560), poingG=.1, mainG=[-50, 0, 0], poingD=.8, **pieds((116, 170, 68), (320, -90, 84), (0, 20, 0), (24, 46, 0))), 0, 0, 360)),
        (.92, pivote(finit(-10, -20), 0, 0, 360)),
        (1, pivote(finit(), 0, 0, 360))], vent=10)

    # Le recul de canon : ses deux paumes lui explosent à la figure. Elle part en arrière, à plat ventre dans l'air, les bras encore tendus vers lui, et retombe en raclant le sol.
    a.ajout("Parfaite recul", DUREE["parfaite"], [
        (0, P((0, 20, -216), 34, 0, 0, menton=0, bosse=22, g=(90, 430, 560), d=(-90, 430, 560), cg=(230, 230, 500), cd=(-230, 230, 500), poing=0, main=[-70, 0, 0], **pieds((112, 210, 68), (112, -150, 100), (0, 14, 0), (34, 30, 0)))),
        (.08, P((0, 30, -150), 26, 0, 0, menton=0, bosse=6, g=(64, 610, 730), d=(-64, 610, 730), cg=(130, 400, 680), cd=(-130, 400, 680), epaule=[36, 8], poing=0, main=[-78, 0, 0], **pieds((112, 190, 76), (112, -190, 110), (-6, 14, 0), (40, 30, 0)))),
        (.22, pivote(P((0, -60, 60), -10, 0, 0, menton=-6, bosse=8, g=(110, 170, 990), d=(-110, 170, 990), cg=(170, 100, 850), cd=(-170, 100, 850), poing=0, main=[-50, 0, 0], cuisseG=[6, 10, 0], genouG=34, piedG=[56], cuisseD=[-14, 10, 0], genouD=60, piedD=[52], **LIBRES), 62)),
        (.4, pivote(P((0, -60, 130), -16, 0, 0, menton=-14, bosse=8, g=(150, 130, 980), d=(-130, 150, 990), cg=(200, 50, 850), cd=(-190, 70, 850), poing=.1, main=[-30, 0, 0], cuisseG=[14, 12, 0], genouG=22, piedG=[60], cuisseD=[2, 12, 0], genouD=44, piedD=[56], **LIBRES), 76)),
        (.53, pivote(P((0, -40, -40), 4, 0, 0, menton=-10, bosse=12, g=(240, 60, 900), d=(-170, 190, 860), cg=(260, -20, 780), cd=(-250, 90, 760), poing=.1, main=[-40, 0, 0], cuisseG=[-30, 14, 0], genouG=60, piedG=[30], cuisseD=[-4, 14, 0], genouD=36, piedD=[34], **LIBRES), 50)),
        (.64, P((0, 0, -276), 66, 0, 24, menton=-10, bosse=12, g=(330, -130, 610), d=(-170, 330, 24), cg=(320, -20, 560), cd=(-260, 230, 210), poingD=0, mainD=[-64, 0, 0], poingG=.2, **pieds((130, 80, 80), (150, -260, 92), (0, 24, 0), (36, 34, 0)))),
        (.8, P((0, 30, -262), 60, 0, 16, menton=-6, bosse=16, g=(300, -40, 520), d=(-190, 340, 60), cg=(320, -20, 560), cd=(-270, 200, 260), poingD=0, mainD=[-60, 0, 0], poingG=.6, **pieds((122, 130, 70), (130, -210, 100), (0, 20, 0), (40, 32, 0)))),
        (.92, finit(-10, -24)),
        (1, finit())], vent=11)

    # Par-dessus lui : elle plonge par-dessus son coup, une main sur son crâne, la tête en bas. Elle y tourne d'un demi-tour, l'explosion le plie en deux, et ses pieds retombent dans son dos.
    # Le jeu la retourne quand elle est à l'envers : elle finit de basculer dans le même sens, face à lui.
    a.ajout("Parfaite par-dessus", DUREE["dessus"], [
        (0, P((0, 60, -256), 54, 0, 0, menton=-10, bosse=10, g=(250, -170, 380), d=(-250, -170, 380), cg=(300, -60, 480), cd=(-300, -60, 480), poing=.2, **pieds((108, 160, 68), (108, -90, 92), (0, 14, 0), (26, 24, 0)))),
        (.1, pivote(P((0, 60, 40), 10, 0, 0, menton=-6, bosse=8, poingG=.2, poingD=0, mainD=[-40, 0, 0], cuisseG=[-50, 10, 0], genouG=74, piedG=[44], cuisseD=[16, 8, 0], genouD=24, piedD=[60], **bras(40, (230, 60, 580), (-110, 260, 900), (270, -60, 680), (-210, 200, 740)), **LIBRES), 34)),
        (.23, pivote(P((0, 0, 560), 0, 0, 0, menton=-16, bosse=6, poingG=0, mainG=[-30, 0, 0], poingD=0, mainD=[-60, 0, 0], cuisseG=[-24, 12, 0], genouG=70, piedG=[56], cuisseD=[26, 10, 0], genouD=38, piedD=[60], **bras(560, (220, 120, 740), (-90, 200, 980), (270, 10, 740), (-180, 160, 830)), **LIBRES), 98)),
        (.34, pivote(P((0, 0, 900), -6, 0, 0, menton=-24, bosse=4, poingG=0, mainG=[-30, 0, 0], poingD=0, mainD=[-80, 0, 0], cuisseG=[-46, 22, 0], genouG=62, piedG=[50], cuisseD=[34, 14, 0], genouD=52, piedD=[60], **bras(900, (260, 120, 700), (-60, 80, 1010), (290, 0, 740), (-150, 80, 870)), **LIBRES), 152)),
        (.43, pivote(P((0, 0, 976), -8, 0, 0, menton=-26, bosse=4, poingG=0, mainG=[-30, 0, 0], poingD=0, mainD=[-84, 0, 0], cuisseG=[-64, 30, 0], genouG=50, piedG=[50], cuisseD=[30, 18, 0], genouD=74, piedD=[56], **bras(976, (280, 90, 660), (-50, 30, 990), (300, -30, 720), (-170, 30, 850)), **LIBRES), 182)),
        (.54, pivote(P((0, 0, 790), 10, 0, 0, menton=-8, bosse=14, poing=0, main=[-50, 0, 0], cuisseG=[-40, 16, 0], genouG=66, piedG=[50], cuisseD=[-14, 14, 0], genouD=50, piedD=[56], **bras(790, (240, 170, 700), (-120, 170, 980), (290, 60, 700), (-220, 120, 830)), **LIBRES), 128)),
        (.65, pivote(P((0, 20, 300), 24, 0, 0, menton=4, bosse=18, poing=.2, cuisseG=[-64, 14, 0], genouG=46, piedG=[8], cuisseD=[-30, 14, 0], genouD=34, piedD=[16], **bras(300, (270, 200, 600), (-240, 190, 640), (300, 60, 600), (-290, 60, 640)), **LIBRES), 44)),
        (.75, P((0, 20, -286), 58, 0, 20, menton=-6, bosse=14, g=(320, -110, 560), d=(-180, 320, 30), cg=(320, -30, 540), cd=(-270, 200, 220), poingD=0, mainD=[-64, 0, 0], poingG=.3, **pieds((140, 170, 70), (150, -170, 92), (0, 26, 0), (30, 36, 0)))),
        (.9, finit(0, -30)),
        (1, finit())], vent=10)

    # ================================================================ face à la grosse attaque d'un boss
    # La grande vrille : sa paume droite explose contre le sol, et elle part très loin sur sa gauche, la tête devant. Elle monte, se serre pour tourner plus vite,
    # s'ouvre en étoile au bout de son deuxième tour, et retombe en raclant le sol, face à lui. La durée est celle de `grande-esquive.ts`.
    serre = dict(menton=-12, poingG=.9, poingD=.9, bosse=16, **LIBRES)
    a.ajout("Grande vrille", DUREE["grande"], [
        (0, P((-30, 10, -286), 48, 20, -26, menton=0, bosse=22, g=(330, 250, 400), d=(-300, 60, 26), cg=(310, 80, 470), cd=(-320, -10, 250), poingD=0, mainD=[-70, 0, 0], poingG=.3, **pieds((170, 120, 72), (190, -100, 92), (0, 22, 0), (24, 42, 0)))),
        (.08, pivote(P((60, 0, -30), 8, 0, 0, menton=-10, g=(170, 110, 920), d=(-260, -130, 480), cg=(240, 60, 780), cd=(-300, -80, 620), poing=.1, main=[-40, 0, 0], cuisseG=[-58, 10, 0], genouG=82, piedG=[40], cuisseD=[14, 18, 0], genouD=24, piedD=[58], bosse=18, **LIBRES), 40, 54, -36)),
        (.2, pivote(P((30, 0, 250), 4, 0, 0, menton=-12, g=(150, 130, 1000), d=(-140, 140, 990), cg=(230, 40, 880), cd=(-220, 50, 880), poing=.4, cuisseG=[-14, 8, 0], genouG=36, piedG=[58], cuisseD=[10, 8, 0], genouD=20, piedD=[60], bosse=10, **LIBRES), 76, 90, 100)),
        (.32, pivote(P((0, 0, 350), 14, 0, 0, g=(30, 170, 1000), d=(-30, 190, 990), cg=(230, 90, 900), cd=(-230, 90, 900), cuisseG=[-52, 6, 0], genouG=96, piedG=[50], cuisseD=[-24, 6, 0], genouD=70, piedD=[54], **serre), 90, 92, 290)),
        (.44, pivote(P((0, 0, 360), 12, 0, 0, g=(30, 180, 1000), d=(-30, 190, 1000), cg=(230, 90, 910), cd=(-230, 90, 910), cuisseG=[-38, 6, 0], genouG=80, piedG=[52], cuisseD=[-6, 6, 0], genouD=44, piedD=[58], **serre), 92, 92, 500)),
        (.56, pivote(P((0, 0, 230), -6, 0, 0, menton=-16, g=(440, 40, 990), d=(-440, 60, 970), cg=(300, 20, 880), cd=(-300, 30, 870), poing=0, main=[-34, 0, 0], cuisseG=[4, 26, 0], genouG=22, piedG=[60], cuisseD=[-12, 26, 0], genouD=40, piedD=[58], bosse=6, **LIBRES), 76, 92, 640)),
        (.66, pivote(P((-10, 0, 30), 18, 0, 0, menton=-8, g=(300, 180, 700), d=(-300, -40, 620), cg=(310, 80, 660), cd=(-320, -60, 640), poing=.2, cuisseG=[-52, 14, 0], genouG=62, piedG=[36], cuisseD=[-12, 16, 0], genouD=38, piedD=[44], bosse=12, **LIBRES), 44, 56, 710)),
        (.75, pivote(P((14, 0, -300), 40, 58, 4, menton=-4, bosse=14, g=(420, 180, 20), d=(-250, -190, 680), cg=(390, 60, 220), cd=(-200, -180, 480), poingG=0, mainG=[-66, 0, 0], poingD=.2, **pieds((120, 100, 72), (450, -10, 78), (0, 32, 0), (6, 56, 0))), 0, 0, 720)),
        (.86, pivote(P((-8, 40, -274), 46, 32, 26, menton=2, bosse=16, g=(330, 250, 56), d=(-290, 10, 480), cg=(350, 90, 280), cd=(-300, -70, 560), poingG=.1, mainG=[-50, 0, 0], poingD=.8, **pieds((118, 170, 68), (330, -90, 84), (0, 20, 0), (24, 46, 0))), 0, 0, 720)),
        (.95, pivote(finit(-10, -22), 0, 0, 720)),
        (1, pivote(finit(), 0, 0, 720))], vent=10)
