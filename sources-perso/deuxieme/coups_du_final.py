"""Les gestes du final du boss : trois coups en l'air contre trois voitures, ses poussées d'une place à l'autre, et la retombée face à lui.

Les coups frappent au milieu exact du geste (0,5) : le jeu fige la scène juste avant, puis lâche le coup.

Elle ne bouge en l'air que par ses explosions (Théo, 29 décembre : « on la voit pas trop utiliser ses explosions pour se déplacer »). Chaque poussée
a donc son geste : les paumes partent d'un coup à l'opposé de sa route, le jeu y fait claquer l'explosion, et le reste du corps suit.
"""
from bagarre import EN_VOL, LIBRES, P, finit_en_vol, pieds, pivote, retourne


def du_final(a):
    # Le coup de pied retourné. Relevé sur un coup de pied arrière sauté : elle tourne le dos, la tête passe la première et le cherche par-dessus l'épaule,
    # le genou vient contre elle, et la jambe part droit en arrière, talon devant, le buste couché à l'opposé pour lui faire contrepoids.
    bras = dict(g=(190, 240, 620), d=(-160, 270, 640), cg=(250, 130, 620), cd=(-240, 150, 630))
    a.ajout("Final pied", 1.0, [
        (0, EN_VOL),
        (.16, pivote(P((0, 30, -10), 22, 0, -20, menton=6, bosse=12, **bras, cuisse=[-84, 10, 0], genou=112, pied=[30], **LIBRES), vire=-35)),
        (.32, pivote(P((0, 20, 0), 30, 0, 30, regarde=70, menton=10, bosse=12, **bras, cuisseD=[-96, 6, 0], genouD=130, piedD=[0], cuisseG=[-40, 10, 0], genouG=96, piedG=[40], **LIBRES), vire=95)),
        (.42, pivote(P((0, 0, 10), 52, 0, 10, regarde=88, menton=12, bosse=14, g=(230, 300, 520), d=(-140, 330, 560), cg=(260, 180, 570), cd=(-230, 200, 580), cuisseD=[-78, 4, 0], genouD=128, piedD=[-18], cuisseG=[-58, 12, 0], genouG=104, piedG=[40], **LIBRES), vire=165)),
        (.5, pivote(P((0, -40, 20), 74, 0, 6, regarde=88, menton=14, bosse=10, g=(260, 340, 420), d=(-90, 390, 470), cg=(280, 220, 480), cd=(-200, 270, 510), cuisseD=[44, 4, 0], genouD=4, piedD=[-24], cuisseG=[-82, 12, 0], genouG=116, piedG=[36], **LIBRES), vire=180)),
        (.62, pivote(P((0, -60, 10), 72, 0, 8, regarde=88, menton=14, bosse=10, g=(280, 320, 430), d=(-110, 380, 480), cg=(290, 200, 490), cd=(-210, 260, 520), cuisseD=[40, 6, 0], genouD=12, piedD=[-16], cuisseG=[-76, 12, 0], genouG=108, piedG=[38], **LIBRES), vire=195)),
        (.8, pivote(P((0, -10, 10), 30, 0, 16, menton=8, bosse=10, **bras, cuisseD=[-50, 10, 0], genouD=110, piedD=[30], cuisseG=[-20, 12, 0], genouG=60, piedG=[40], **LIBRES), vire=285)),
        (1, finit_en_vol(vire=360))], vent=10)

    # Le poing : l'explosion dans son dos la lance, le poing armé loin derrière, et tout son corps passe derrière lui.
    a.ajout("Final poing", .9, [
        (0, EN_VOL),
        (.18, P((0, -20, 0), -6, -10, -62, menton=10, bosse=16, g=(70, 400, 660), d=(-250, -190, 700), cg=(200, 250, 610), cd=(-320, -90, 690), poingD=1, cuisseG=[-96, 10, 0], genouG=112, piedG=[30], cuisseD=[22, 10, 0], genouD=100, piedD=[50], **LIBRES)),
        (.36, P((0, 80, 20), 22, -10, -54, menton=4, bosse=14, g=(160, 330, 640), d=(-270, -170, 730), cg=(260, 180, 600), cd=(-330, -60, 700), poingD=1, cuisseG=[-70, 10, 0], genouG=90, piedG=[34], cuisseD=[38, 10, 0], genouD=84, piedD=[56], **LIBRES)),
        (.5, P((0, 190, 10), 44, 10, 50, menton=-14, bosse=12, g=(250, -110, 560), d=(-30, 570, 690), cg=(300, -10, 590), cd=(-110, 380, 690), epauleD=[36, 14], frappe="d", cuisseG=[-28, 10, 0], genouG=66, piedG=[50], cuisseD=[44, 10, 0], genouD=36, piedD=[60], **LIBRES)),
        (.64, P((10, 210, 0), 48, 20, 72, menton=-14, bosse=12, g=(270, -160, 520), d=(70, 520, 570), cg=(310, -60, 560), cd=(-40, 390, 640), epauleD=[38, 12], poingD=1, cuisseG=[-16, 12, 0], genouG=70, piedG=[50], cuisseD=[30, 12, 0], genouD=54, piedD=[60], **LIBRES)),
        (.84, finit_en_vol(60, 10)),
        (1, finit_en_vol())], vent=10)

    # Les deux mains : elle arrive cambrée, les paumes ramenées à la taille, et les lui plaque dessus. La grosse part, le recul la plie et la rejette.
    paumes = dict(poing=0, main=[55, 0, 0])
    a.ajout("Final mains", 1.1, [
        (0, EN_VOL),
        (.2, P((0, -30, 40), -26, 0, 0, menton=18, bosse=6, g=(250, -130, 520), d=(-250, -130, 520), cg=(330, -100, 650), cd=(-330, -100, 650), poing=0, main=[-30, 0, 0], cuisse=[14, 8, 0], genou=104, pied=[50], **LIBRES)),
        (.38, P((0, 20, 40), -18, 0, 0, menton=10, bosse=12, g=(150, -40, 520), d=(-150, -40, 520), cg=(300, -80, 620), cd=(-300, -80, 620), **paumes, cuisse=[-30, 10, 0], genou=90, pied=[40], **LIBRES)),
        (.5, P((0, 130, 20), 34, 0, 0, menton=-12, bosse=22, g=(75, 530, 610), d=(-75, 530, 610), cg=(210, 340, 610), cd=(-210, 340, 610), epaule=[30, 16], **paumes, cuisse=[-58, 14, 0], genou=70, pied=[44], **LIBRES)),
        (.66, P((0, 90, 20), 46, 0, 0, menton=-14, bosse=26, g=(95, 500, 640), d=(-95, 500, 640), cg=(250, 320, 640), cd=(-250, 320, 640), epaule=[20, 22], **paumes, cuisse=[-86, 14, 0], genou=96, pied=[40], **LIBRES)),
        (.84, P((0, -60, 20), -16, 0, 0, menton=20, bosse=8, g=(280, 190, 850), d=(-280, 190, 850), cg=(310, 90, 710), cd=(-310, 90, 710), poing=.2, cuisse=[-90, 14, 0], genou=74, pied=[44], **LIBRES)),
        (1, finit_en_vol())], vent=10)

    # D'une voiture à l'autre : une paume en arrière, qui détone, et elle file tendue, en vrillant sur elle-même.
    file = dict(g=(110, 330, 720), cg=(200, 200, 670), d=(-240, -200, 450), cd=(-290, -100, 560), poingD=0, mainD=[-60, 0, 0], **LIBRES)
    a.ajout("Final propulsion", .8, [
        (0, EN_VOL),
        (.22, P((0, 0, 0), 34, -6, -30, menton=-6, bosse=16, **file, cuisseG=[-108, 8, 0], genouG=126, piedG=[36], cuisseD=[-70, 8, 0], genouD=118, piedD=[44])),
        (.45, pivote(P((0, 40, 0), 30, 0, 14, menton=-18, bosse=8, **file, cuisseG=[-20, 8, 0], genouG=34, piedG=[56], cuisseD=[30, 8, 0], genouD=52, piedD=[64]), 30)),
        (.72, pivote(P((0, 40, 0), 16, 0, 26, menton=-12, bosse=8, **file, cuisseG=[-40, 8, 0], genouG=62, piedG=[52], cuisseD=[20, 8, 0], genouD=60, piedD=[60]), 22)),
        (1, EN_VOL)], vent=10)

    # Elle retombe face à lui : les jambes cherchent le sol, elle l'encaisse bas, une main au sol, puis se relève sans le quitter des yeux.
    sol = pieds((116, 130, 68), (130, -110, 100), (0, 16, 0), (30, 32, 0))
    a.ajout("Final retombee", 1.6, [
        (0, EN_VOL),
        (.2, P((0, 0, 40), -8, 0, 0, menton=10, bosse=8, g=(330, 60, 700), d=(-330, 60, 700), cg=(320, 0, 610), cd=(-320, 0, 610), poing=.3, cuisseG=[-60, 10, 0], genouG=74, piedG=[30], cuisseD=[-20, 10, 0], genouD=56, piedD=[40], **LIBRES)),
        (.34, P((0, 10, -160), 26, 0, -14, menton=-8, bosse=16, g=(300, 90, 470), d=(-170, 200, 260), cg=(310, 0, 500), cd=(-260, 90, 380), poingG=.6, poingD=0, **sol)),
        (.44, P((0, 20, -232), 46, 0, -18, menton=-22, bosse=20, g=(330, -40, 380), d=(-110, 260, 40), cg=(320, -20, 420), cd=(-230, 160, 200), poingG=.6, poingD=0, **sol)),
        (.66, P((0, 16, -205), 34, 0, -16, menton=-20, bosse=14, g=(300, 0, 400), d=(-120, 240, 110), cg=(300, -10, 450), cd=(-240, 140, 250), poingG=.8, poingD=0, **sol)),
        (.84, P((0, 20, -90), 18, 0, -26, menton=-6, bosse=10, g=(150, 280, 560), d=(-250, 60, 430), cg=(250, 150, 520), cd=(-290, 0, 530), **sol)),
        (1, P((0, 20, -60), 12, 0, -30, menton=2, bosse=10, g="garde", d=(-230, 80, 520), cd=(-280, -10, 580), **sol))], vent=9)
    poussees(a)


def poussees(a):
    """Le bras, ou les deux, jeté d'un coup et tenu verrouillé : c'est là que le jeu met l'explosion, à 0,3 du geste (0,36 pour le frein)."""
    souffle = dict(poing=0, main=[60, 0, 0])

    # Le décollage : elle se ramasse, les mains à la poitrine, puis les abat le long des cuisses, paumes au sol, et monte tendue.
    bas = dict(g=(230, -50, 395), d=(-230, -50, 395), cg=(200, -40, 540), cd=(-200, -40, 540), **souffle)
    a.ajout("Final envol", 1.0, [
        (0, EN_VOL),
        (.18, P((0, 0, -30), 30, 0, 0, menton=-4, bosse=18, g=(140, 160, 660), d=(-140, 160, 660), cg=(270, 30, 640), cd=(-270, 30, 640), cuisse=[-92, 10, 0], genou=118, pied=[20], **LIBRES)),
        (.3, P((0, 0, 20), -8, 0, 0, menton=-14, bosse=4, **bas, cuisse=[-6, 6, 0], genou=14, pied=[58], **LIBRES)),
        (.55, P((0, 0, 20), -12, 0, 0, menton=-20, bosse=4, **bas, cuisseG=[-40, 8, 0], genouG=62, piedG=[50], cuisseD=[2, 8, 0], genouD=30, piedD=[60], **LIBRES)),
        (.8, P((0, 0, 10), 4, 0, 0, menton=-10, bosse=8, g=(300, -20, 500), d=(-300, -20, 500), cuisseG=[-84, 10, 0], genouG=104, piedG=[34], cuisseD=[-6, 10, 0], genouD=70, piedD=[52], **LIBRES)),
        (1, finit_en_vol())], vent=12)

    # De côté : le bras droit part à l'horizontale vers sa droite, et l'explosion la jette à gauche, la tête la première, les jambes à la traîne.
    loin = dict(d=(-440, -20, 705), cd=(-290, -10, 710), poingD=0, mainD=[-70, 0, 0])
    plie = dict(g=(30, 190, 640), cg=(240, 70, 570), poingG=1)
    cote = [
        (0, EN_VOL),
        (.18, P((-30, 0, 0), 14, -12, -16, regarde=30, menton=2, bosse=16, d=(-90, 150, 660), cd=(-290, 40, 610), **plie, cuisseG=[-80, 8, 0], genouG=104, piedG=[30], cuisseD=[-56, 10, 0], genouD=110, piedD=[36], **LIBRES)),
        (.3, pivote(P((40, 0, 0), 8, 26, 14, regarde=52, menton=0, bosse=8, **loin, **plie, cuisseG=[-46, 4, 0], genouG=80, piedG=[46], cuisseD=[-4, 24, 0], genouD=24, piedD=[58], **LIBRES), roule=16)),
        (.62, pivote(P((50, 0, 0), 6, 30, 18, regarde=54, menton=0, bosse=8, **loin, **plie, cuisseG=[-30, 4, 0], genouG=66, piedG=[50], cuisseD=[8, 28, 0], genouD=36, piedD=[60], **LIBRES), roule=24)),
        (.84, P((20, 0, 0), 14, 10, -20, regarde=20, menton=4, bosse=10, g="garde", d=(-330, -40, 600), cuisseG=[-80, 10, 0], genouG=96, piedG=[30], cuisseD=[0, 14, 0], genouD=80, piedD=[52], **LIBRES)),
        (1, finit_en_vol())]
    a.ajout("Final jet D", .9, cote, vent=12)
    a.ajout("Final jet G", .9, [(0, EN_VOL)] + [(u, retourne(q)) for u, q in cote[1:-1]] + [(1, finit_en_vol())], vent=12)

    # La ruée : les deux paumes claquent derrière les hanches, et elle part la poitrine en avant, les jambes tendues derrière.
    arriere = dict(g=(180, -270, 545), d=(-180, -270, 545), cg=(200, -140, 640), cd=(-200, -140, 640), **souffle)
    a.ajout("Final dash", 1.0, [
        (0, EN_VOL),
        (.18, P((0, -30, 0), -4, 0, 0, menton=6, bosse=18, g=(110, 190, 660), d=(-110, 190, 660), cg=(270, 40, 630), cd=(-270, 40, 630), cuisse=[-96, 10, 0], genou=120, pied=[24], **LIBRES)),
        (.3, P((0, 60, 0), 52, 0, 0, menton=-30, bosse=16, **arriere, cuisseG=[-6, 8, 0], genouG=44, piedG=[56], cuisseD=[22, 8, 0], genouD=26, piedD=[64], **LIBRES)),
        (.68, P((0, 70, 0), 58, 0, 0, menton=-36, bosse=16, **arriere, cuisseG=[4, 8, 0], genouG=30, piedG=[60], cuisseD=[30, 8, 0], genouD=50, piedD=[62], **LIBRES)),
        (1, finit_en_vol(30))], vent=14)

    # Le frein : projetée le dos devant, les bras qui battent ; elle les ramène, puis les plante derrière elle, cambrée, et ses jambes partent devant.
    derriere = dict(g=(250, -255, 525), d=(-250, -255, 525), cg=(230, -130, 640), cd=(-230, -130, 640), **souffle)
    a.ajout("Final frein", 1.2, [
        (0, P((0, -20, 20), -24, 8, 20, menton=20, bosse=4, g=(350, 60, 900), d=(-300, -120, 760), poing=.2, cuisseG=[-62, 24, 0], genouG=60, piedG=[30], cuisseD=[-10, 20, 0], genouD=44, piedD=[40], **LIBRES)),
        (.2, P((0, -10, 0), 26, 0, 0, menton=4, bosse=18, g=(130, 140, 640), d=(-130, 140, 640), cg=(290, 30, 620), cd=(-290, 30, 620), cuisse=[-100, 10, 0], genou=122, pied=[20], **LIBRES)),
        (.36, P((0, 50, 0), -24, 0, 0, menton=26, bosse=10, **derriere, cuisseG=[-88, 14, 0], genouG=50, piedG=[6], cuisseD=[-64, 14, 0], genouD=36, piedD=[18], **LIBRES)),
        (.66, P((0, 40, 0), -18, 0, 0, menton=22, bosse=10, **derriere, cuisseG=[-70, 14, 0], genouG=68, piedG=[14], cuisseD=[-46, 14, 0], genouD=58, piedD=[26], **LIBRES)),
        (1, finit_en_vol())], vent=14)
