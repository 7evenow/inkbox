"""Les coups à mains nues, au sol, et ceux qui varient en l'air.

Il ne revient pas en garde entre deux coups. Un coup de la droite le laisse vrillé vers sa gauche (`A_GAUCHE`), et c'est l'élan du coup de la gauche,
qui le laisse vrillé vers sa droite (`A_DROITE`). Il frappe avec tout le corps : bas sur ses jambes, le pied arrière loin derrière,
et une seule ligne du talon jusqu'au poing. La tête, elle, ne quitte pas l'autre des yeux.

Le buste vrillé, « pencher en avant » ne penche plus vers l'autre : c'est le côté qui le fait. Vers sa droite (négatif) derrière le poing droit.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus

# Où chaque coup touche, de 0 à 1 dans son animation. « Rafale », « Tornade » et « Air rafale » : le premier de leurs coups.
IMPACT = {"Gauche": .28, "Direct": .3, "Crochet": .34, "Revers": .4, "Foie": .36, "Genou": .38, "Pied": .38, "Haut": .4, "Talon": .44, "Roue": .46, "Rafale": .13,
          "Boulet": .44, "Tornade": .34, "Air rafale": .2, "Air talon": .46}

# Le poing droit vient de passer : le poids sur la jambe gauche, le gauche déjà armé loin derrière
A_GAUCHE = pose(depl=[26, 150, -172], bassin=[18, -4, 48], dos=[8, -2, 14], torse=[12, -4, 30], tete=[-28, 4, -84], poing=1,
                pasG=[94, 250, 68], planteG=[0, 20, 0], pasD=[80, -120, 112], planteD=[42, 10, 0],
                brasD=[-76, -18, 34], coudeD=70, epauleD=[18, 0], brasG=[38, 60, 0], coudeG=86, epauleG=[-12, 8])
# Le gauche vient de passer : l'inverse, le poids sur la jambe droite
A_DROITE = pose(depl=[-26, 140, -172], bassin=[18, 4, -54], dos=[8, 2, -14], torse=[12, 4, -32], tete=[-28, -4, 92], poing=1,
                pasG=[86, 190, 96], planteG=[32, -34, 0], pasD=[98, -50, 68], planteD=[0, 40, 0],
                brasG=[-76, -18, 34], coudeG=70, epauleG=[18, 0], brasD=[40, 58, 0], coudeD=90, epauleD=[-12, 8])


def avance(P, de, **r):
    """La même pose, tant de pixels plus loin en avant."""
    return plus(P, **{**r, **{nom: [a, b + de, c] for nom in ("depl", "pasG", "pasD") for a, b, c in [r.get(nom, [0, 0, 0])]}})


def tour(P, angle):
    """La même pose, après avoir tourné sur lui-même de cet angle vers sa gauche."""
    return plus(P, bassin=[0, 0, angle], planteG=[0, angle, 0], planteD=[0, -angle, 0])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ au sol, les premiers coups
    # Le gauche, sec : un pas immense, le bras part tout droit, et le droit est déjà armé derrière
    touche = pose(depl=[-10, 176, -112], bassin=[16, 8, -36], dos=[2, 3, -12], torse=[-2, 6, -28], tete=[-18, -6, 74], poing=1,
                  pasG=[72, 316, 68], planteG=[0, -4, 0], pasD=[82, -156, 122], planteD=[52, 16, 0],
                  brasG=[-128, 0, 74], coudeG=2, epauleG=[30, 8], brasD=[30, 40, 0], coudeD=122, epauleD=[-12, 6])
    ajout("Gauche", .36, [
        (0, GARDE),
        (.12, plus(GARDE, depl=[8, 40, -50], bassin=[8, 0, 20], torse=[2, 0, 14], tete=[-8, 0, -24], brasG=[16, 16, 0], coudeG=26, pasG=[0, 90, 34], planteG=[-14, 0, 0], pasD=[0, 0, 14])),
        (.28, touche),
        (.42, plus(touche, depl=[-4, 14, -6], bassin=[0, 0, -6], torse=[2, 0, -8], tete=[0, 0, 12])),
        (.66, plus(A_DROITE, depl=[4, 30, 10], bassin=[2, 0, 14], tete=[0, 0, -12], brasG=[-20, 6, 16], coudeG=-20)),
        (1, A_DROITE)], vent=8)

    # Le droit : le pied arrière pousse, la hanche s'ouvre, puis l'épaule, puis le poing. Tout s'aligne derrière lui
    touche = pose(depl=[18, 200, -134], bassin=[18, -10, 36], dos=[2, -4, 14], torse=[-2, -8, 32], tete=[-20, 8, -82], poing=1,
                  pasG=[90, 330, 68], planteG=[0, 6, 0], pasD=[56, -176, 132], planteD=[58, -6, 0],
                  brasD=[-136, 0, 80], coudeD=2, epauleD=[32, 8], brasG=[58, 34, 0], coudeG=92, epauleG=[-16, 8])
    ajout("Direct", .42, [
        (0, GARDE),
        (.13, pose(depl=[-14, 36, -156], bassin=[14, 8, -44], dos=[6, 2, -14], torse=[4, 6, -34], tete=[-22, -8, 92], poing=1, pasG=[80, 220, 100], planteG=[-14, 0, 0], pasD=[92, -140, 70], planteD=[2, 42, 0],
                   brasD=[52, 50, 0], coudeD=120, epauleD=[-16, 10], brasG=[-104, 8, 44], coudeG=16, epauleG=[20, 0])),
        (.3, touche),
        (.43, plus(touche, depl=[4, 18, -8], bassin=[0, 0, 6], torse=[2, -2, 10], tete=[0, 0, -10], brasD=[4, 0, 6])),
        (.68, plus(A_GAUCHE, depl=[0, 40, -4], brasD=[-24, 10, 24], coudeD=-34)),
        (1, A_GAUCHE)], vent=8)

    # Le crochet : tout son corps tourne autour de sa jambe droite, et le bras gauche fait un arc immense
    arme = pose(depl=[40, 140, -196], bassin=[20, 12, 60], dos=[8, 6, 16], torse=[10, 8, 36], tete=[-30, -14, -96], poing=1, pasG=[98, 250, 68], planteG=[0, 34, 0], pasD=[86, -90, 118], planteD=[42, 6, 0],
                brasG=[10, 98, -30], coudeG=30, epauleG=[-20, 10], brasD=[-84, 4, 40], coudeD=74)
    touche = pose(depl=[-26, 176, -108], bassin=[8, 8, -34], dos=[0, 4, -14], torse=[-2, 6, -30], tete=[-12, -10, 84], poing=1, pasG=[90, 230, 112], planteG=[46, -58, 0], pasD=[104, -40, 72], planteD=[4, 34, 0],
                  brasG=[-116, 12, 92], coudeG=30, epauleG=[24, 12], brasD=[44, 46, 0], coudeD=96, epauleD=[-14, 6])
    ajout("Crochet", .46, [
        (0, A_GAUCHE),
        (.16, arme),
        (.34, touche),
        (.47, plus(touche, depl=[-14, 4, -10], bassin=[2, 4, -26], torse=[2, 2, -16], tete=[0, -2, 40], brasG=[6, -10, -30], coudeG=16)),
        (.7, plus(A_DROITE, depl=[-8, 16, -14], bassin=[2, 4, -14], tete=[0, 0, 12], brasG=[-10, -8, -10])),
        (1, A_DROITE)], vent=8)

    # Le revers : il lui tourne le dos une fraction de seconde, et le bras droit arrive avec toute la vitesse du tour
    touche = pose(caleD=0, depl=[-6, 150, -118], bassin=[4, -6, -226], dos=[0, -4, -10], torse=[2, -8, -20], tete=[-4, 6, -84], poing=1, pasG=[34, 150, 88], planteG=[28, -230, 0], cuisseD=[14, 34, 0], genouD=58, piedD=[30],
                  brasD=[-94, 0, 104], coudeD=3, epauleD=[-6, 14], brasG=[-24, 74, 0], coudeG=44)
    ajout("Revers", .54, [
        (0, A_GAUCHE),
        (.17, pose(caleD=0, depl=[14, 150, -176], bassin=[22, 0, -40], dos=[10, 0, -6], torse=[14, 0, -18], tete=[-14, 0, -40], poing=1, pasG=[60, 210, 74], planteG=[12, -50, 0], cuisseD=[-30, 16, 0], genouD=84, piedD=[20],
                   brasD=[-70, -34, 0], coudeD=112, epauleD=[20, 0], brasG=[-40, 50, 0], coudeG=74)),
        (.3, pose(caleD=0, depl=[4, 146, -140], bassin=[12, -2, -142], dos=[6, 0, -8], torse=[8, -4, -14], tete=[-10, 4, -92], poing=1, pasG=[40, 170, 84], planteG=[24, -140, 0], cuisseD=[0, 26, 0], genouD=78, piedD=[26],
                  brasD=[-84, -6, 40], coudeD=78, epauleD=[10, 6], brasG=[-30, 66, 0], coudeG=60)),
        (.4, touche),
        (.52, plus(touche, depl=[0, 4, -10], bassin=[2, 0, -44], tete=[0, 0, 26], planteG=[0, -40, 0], brasD=[4, 4, 12])),
        (.72, plus(tour(A_DROITE, -360), depl=[0, 6, 12], bassin=[-4, 0, 26], brasD=[-60, 26, 40], coudeD=-60)),
        (1, tour(A_DROITE, -360))], vent=9)

    # Au foie : il plonge sous la garde, la main presque au sol, et remonte en vrille
    plonge = pose(depl=[70, 130, -262], bassin=[30, 20, 52], dos=[12, 10, 14], torse=[16, 14, 32], tete=[-38, -24, -90], poing=1, pasG=[112, 260, 68], planteG=[0, 36, 0], pasD=[84, -90, 122], planteD=[46, 10, 0],
                  brasG=[34, 48, 0], coudeG=70, epauleG=[-14, -8], brasD=[-80, 4, 34], coudeD=96)
    touche = pose(depl=[-14, 196, -150], bassin=[10, 4, -34], dos=[2, 2, -14], torse=[0, 4, -32], tete=[-16, -4, 82], poing=1, pasG=[92, 262, 100], planteG=[38, -52, 0], pasD=[98, -10, 70], planteD=[2, 34, 0],
                  brasG=[-66, 30, 40], coudeG=62, epauleG=[26, 2], brasD=[30, 34, 0], coudeD=112, epauleD=[-12, 4])
    ajout("Foie", .5, [
        (0, A_GAUCHE),
        (.17, plonge),
        (.36, touche),
        (.48, plus(touche, depl=[-10, 10, 44], bassin=[-12, -2, -18], torse=[-10, 0, -18], tete=[4, 0, 30], brasG=[-44, 4, 0], coudeG=6)),
        (.7, plus(A_DROITE, depl=[4, 26, 40], bassin=[-8, 0, -6], brasG=[-50, 6, 0], coudeG=10)),
        (1, A_DROITE)], vent=8)

    # ================================================================ au sol, les coups qui ferment un enchaînement
    # Le genou : il lui saisit la tête, saute, et la ramène dessus
    tire = pose(LIBRE, depl=[0, 176, 74], bassin=[-20, 0, 22], dos=[14, 0, 0], torse=[26, 0, -8], tete=[-2, 0, -14], poing=.9,
                cuisseD=[-132, 0, 0], genouD=134, piedD=[40], cuisseG=[30, 4, 0], genouG=12, piedG=[54],
                bras=[-44, 2, -12], coude=58, epaule=[6, 0])
    ajout("Genou", .54, [
        (0, A_DROITE),
        (.2, pose(depl=[0, 120, -140], bassin=[26, 0, -10], dos=[2, 0, 0], torse=[-2, 0, -2], tete=[-28, 0, 10], poing=.1, pasG=[70, 230, 68], planteG=[0, 6, 0], pasD=[74, -110, 130], planteD=[56, 10, 0],
                  bras=[-132, 8, -6], coude=8, epaule=[22, 10])),
        (.38, tire),
        (.5, plus(tire, depl=[0, 10, 22], bassin=[-6, 0, 4], cuisseD=[-8, 0, 0], torse=[8, 0, 0], bras=[20, 10, 0], cuisseG=[6, 0, 0])),
        (.74, pose(depl=[6, 190, -156], bassin=[22, 0, 24], dos=[8, 0, 6], torse=[10, 0, 12], tete=[-32, 0, -36], poing=.9, pasG=[86, 190, 84], planteG=[18, 10, 0], pasD=[80, 220, 80], planteD=[8, 4, 0],
                   brasG=[20, 60, 0], coudeG=54, brasD=[-20, 50, 0], coudeD=60)),
        (1, avance(A_GAUCHE, 60, brasD=[20, 10, 0]))], vent=7)

    # Le pied : la hanche se retourne, le buste bascule loin en arrière, et la jambe part droit comme un piston
    pousse = pose(caleD=0, depl=[30, 100, -14], bassin=[-4, 56, 86], dos=[0, 10, 4], torse=[4, 14, -4], tete=[4, -50, -70], poing=1, pasG=[48, 60, 104], planteG=[36, 116, 0], cuisseD=[-6, 50, 0], genouD=2, piedD=[-18],
                  brasG=[-30, 66, 0], coudeG=64, brasD=[24, 40, 0], coudeD=20, epauleD=[0, 8])
    ajout("Pied", .56, [
        (0, A_DROITE),
        (.2, pose(caleD=0, depl=[10, 80, -110], bassin=[14, 8, 30], dos=[14, 0, 4], torse=[18, 0, 0], tete=[-24, -10, -30], poing=1, pasG=[60, 90, 70], planteG=[4, 60, 0], cuisseD=[-112, 20, 0], genouD=132, piedD=[-10],
                  brasG=[-80, 20, 0], coudeG=92, brasD=[-40, 24, 0], coudeD=100)),
        (.38, pousse),
        (.52, plus(pousse, depl=[4, 16, 0], bassin=[0, 5, 4], tete=[0, -4, 0])),
        (.72, pose(caleD=0, depl=[14, 120, -96], bassin=[8, 16, 70], dos=[8, 0, 0], torse=[12, 0, -6], tete=[-20, -12, -60], poing=1, pasG=[60, 80, 72], planteG=[6, 90, 0], cuisseD=[-84, 22, 0], genouD=96, piedD=[0],
                   brasG=[-40, 50, 0], coudeG=74, brasD=[10, 44, 0], coudeD=60)),
        (1, avance(A_GAUCHE, 40, pasD=[0, 220, -30], planteD=[-36, 0, 0], pasG=[0, -140, 20]))], vent=8)

    # À la tête : il se couche sur le côté, et la jambe droite fauche le ciel
    fauche = pose(caleD=0, depl=[34, 120, 20], bassin=[-6, 62, 84], dos=[2, 12, 4], torse=[6, 14, 6], tete=[2, -54, -64], poing=1, pasG=[54, 120, 122], planteG=[52, 98, 0], cuisseD=[-14, 76, 0], genouD=2, piedD=[26],
                  brasG=[-54, 62, 0], coudeG=52, brasD=[50, 50, 0], coudeD=12, epauleD=[-10, 8])
    ajout("Haut", .58, [
        (0, A_DROITE),
        (.2, pose(caleD=0, depl=[6, 100, -120], bassin=[12, 14, -4], dos=[8, 2, 0], torse=[12, 4, -8], tete=[-22, -14, 14], poing=1, pasG=[62, 140, 72], planteG=[6, 26, 0], cuisseD=[-56, 58, 0], genouD=126, piedD=[14],
                  brasG=[-86, 30, 0], coudeG=80, brasD=[-10, 56, 0], coudeD=70)),
        (.4, fauche),
        (.52, plus(fauche, depl=[-6, 8, 0], bassin=[0, -4, 34], tete=[0, 4, -12], planteG=[0, 20, 0], cuisseD=[2, -2, 0], genouD=8)),
        (.74, pose(caleD=0, depl=[0, 130, -104], bassin=[12, 10, 92], dos=[8], torse=[12, 0, -10], tete=[-20, -8, -60], poing=1, pasG=[66, 110, 74], planteG=[10, 86, 0], cuisseD=[-60, 26, 0], genouD=84, piedD=[6],
                   brasG=[-30, 56, 0], coudeG=70, brasD=[24, 50, 0], coudeD=50)),
        (1, avance(A_GAUCHE, 40, pasD=[0, 230, -30], planteD=[-36, 0, 0], pasG=[0, -140, 20]))], vent=9)

    # Le talon : la jambe monte droit au ciel, y reste un instant, et tombe comme une hache
    ciel = pose(caleD=0, depl=[0, 90, 20], bassin=[-28, 8, 10], dos=[-6], torse=[-6, 0, -4], tete=[20, -4, -4], poing=-.2, pasG=[40, 80, 116], planteG=[46, 30, 0], cuisseD=[-162, 4, 0], genouD=2, piedD=[-18],
                brasG=[-30, 96, 0], coudeG=14, brasD=[10, 92, 0], coudeD=12)
    ajout("Talon", .68, [
        (0, A_DROITE),
        (.18, pose(depl=[0, 90, -178], bassin=[24, 0, -10], dos=[10], torse=[14, 0, -6], tete=[-36, 0, 14], poing=.6, pasG=[66, 170, 68], planteG=[0, 10, 0], pasD=[76, -110, 124], planteD=[50, 14, 0], brasG=[10, 60, 0], coudeG=40, brasD=[20, 64, 0], coudeD=40)),
        (.32, plus(ciel, depl=[0, 0, -20], bassin=[8, 0, -4], cuisseD=[34, 0, 0], tete=[-6, 0, 0])),
        (.38, ciel),
        (.44, pose(caleD=0, depl=[0, 120, -6], bassin=[-10, 6, 14], dos=[6], torse=[12, 0, -6], tete=[2, 0, -10], poing=1, pasG=[44, 80, 96], planteG=[28, 34, 0], cuisseD=[-116, 2, 0], genouD=2, piedD=[-20],
                   brasG=[-30, 78, 0], coudeG=24, brasD=[40, 70, 0], coudeD=16)),
        (.54, pose(caleD=.6, depl=[0, 190, -176], bassin=[28, 0, 18], dos=[14], torse=[20, 0, 0], tete=[-46, 0, -14], poing=1, pasG=[66, 30, 116], planteG=[50, 20, 0], cuisseD=[-66, 4, 0], genouD=20, piedD=[-6], pasD=[68, 340, 68], planteD=[-8, 4, 0],
                   brasG=[50, 60, 0], coudeG=20, brasD=[70, 50, 0], coudeD=16)),
        (.72, pose(depl=[4, 206, -190], bassin=[28, 0, 24], dos=[12, 0, 4], torse=[16, 0, 6], tete=[-42, 0, -30], poing=1, pasG=[76, 30, 118], planteG=[50, 20, 0], pasD=[72, 340, 68], planteD=[0, 4, 0],
                   brasG=[40, 62, 0], coudeG=50, brasD=[20, 54, 0], coudeD=50)),
        (1, avance(A_GAUCHE, 50, pasD=[0, 230, -40], planteD=[-40, 0, 0], pasG=[0, -190, 40], planteG=[40, 0, 0]))], vent=9)

    # La roue : il se jette sur ses mains, de côté, et la jambe droite passe par-dessus pour lui tomber sur la tête
    mains = pose(LIBRE, depl=[0, 60, 84], bassin=[0, 172, -84], dos=[0, 6, 0], torse=[-4, 8, 0], tete=[-30, 0, 0], poing=-.4, brasG=[-168, 20, 0], brasD=[-172, 24, 0], coude=6, epaule=[0, 22],
                 cuisseD=[-6, 72, 0], genouD=3, piedD=[14], cuisseG=[8, 66, 0], genouG=22, piedG=[40])
    ajout("Roue", .78, [
        (0, A_GAUCHE),
        (.16, pose(depl=[30, 130, -214], bassin=[24, 40, -20], dos=[8, 16, -8], torse=[10, 18, -10], tete=[-30, -20, 20], poing=-.3, pasG=[80, 240, 68], planteG=[0, 10, 0], pasD=[70, -120, 140], planteD=[60, 0, 0],
                   brasG=[-120, 40, 0], coudeG=14, brasD=[-150, 60, 0], coudeD=20)),
        (.32, pose(LIBRE, depl=[10, 110, -10], bassin=[6, 118, -72], dos=[2, 10, 0], torse=[0, 14, 0], tete=[-30, -10, 10], poing=-.4, brasG=[-166, 24, 0], brasD=[-168, 40, 0], coude=8, epaule=[0, 18],
                   cuisseD=[0, 60, 0], genouD=10, piedD=[34], cuisseG=[-10, 20, 0], genouG=40, piedG=[44])),
        (.46, mains),
        (.58, plus(mains, depl=[0, 30, -10], bassin=[0, 40, 0], cuisseD=[0, 6, 0], cuisseG=[0, 8, 0])),
        (.74, pose(LIBRE, depl=[-10, 120, -30], bassin=[4, 286, -60], dos=[6, 0, 0], torse=[8, -6, 0], tete=[-20, 0, 10], poing=.4, brasG=[-120, 60, 0], brasD=[-60, 80, 0], coude=24, cuisseD=[-24, 30, 0], genouD=36, piedD=[-6], cuisseG=[10, 60, 0], genouG=40, piedG=[30])),
        (.87, plus(GARDE, depl=[0, 130, -116], bassin=[16, 360, -20], torse=[8, 0, -10], tete=[-20, 0, 24], pasG=[0, 90, 0], pasD=[0, 160, 0], brasG=[20, 40, 0], coudeG=-40, brasD=[10, 40, 0], coudeD=-60)),
        (1, avance(plus(GARDE, bassin=[0, 360, 0]), 110))], vent=9)

    # La rafale : bas sur ses jambes, les épaules comme des pistons, cinq coups, puis un pas immense et le droit avec tout son poids
    assise = pose(depl=[0, 120, -160], bassin=[16], dos=[2], torse=[4], tete=[-22], poing=1, pasG=[112, 230, 68], planteG=[0, 22, 0], pasD=[110, -110, 92], planteD=[26, 34, 0], bras=[24, 46, 0], coude=116, epaule=[-14, 8])
    droite = plus(assise, depl=[14, 26, -4], bassin=[0, -8, 26], torse=[0, -8, 38], tete=[0, 8, -60], brasD=[-146, -44, 70], coudeD=-114, epauleD=[46, 4])
    gauche = plus(assise, depl=[-14, 28, -4], bassin=[0, 8, -26], torse=[0, 8, -38], tete=[0, -8, 60], brasG=[-146, -44, 70], coudeG=-114, epauleG=[46, 4])
    fonce = pose(depl=[14, 290, -146], bassin=[20, -10, 42], dos=[2, -4, 14], torse=[-2, -8, 34], tete=[-22, 8, -88], poing=1, pasG=[88, 430, 68], planteG=[0, 6, 0], pasD=[60, -90, 132], planteD=[60, -4, 0],
                 brasD=[-138, 0, 82], coudeD=2, epauleD=[34, 8], brasG=[60, 36, 0], coudeG=90, epauleG=[-16, 8])
    ajout("Rafale", .86, [
        (0, A_DROITE),
        (.06, plus(assise, bassin=[0, 0, -20], torse=[0, 0, -26], tete=[0, 0, 42], brasD=[20, 0, 0])),
        (.13, droite), (.22, gauche), (.31, plus(droite, depl=[0, 10, 0], brasD=[8, 0, 0])), (.4, plus(gauche, depl=[0, 14, 0], brasG=[-10, 0, 0])), (.49, plus(droite, depl=[0, 20, 0], tete=[0, 4, 0])),
        (.58, plus(assise, depl=[-20, 0, -30], bassin=[-2, 4, -46], torse=[-4, 4, -38], tete=[2, -4, 78], brasD=[34, 6, 0], brasG=[-124, -30, 40], coudeG=-96, pasG=[0, 60, 40], planteG=[-14, 0, 0])),
        (.68, fonce),
        (.76, plus(fonce, depl=[2, 16, -6], torse=[2, -2, 8], tete=[0, 0, -8])),
        (1, avance(A_GAUCHE, 110))], vent=8)

    # ================================================================ pour finir
    # Le boulet : il ramasse tout son corps derrière son poing gauche, et le lâche d'un coup
    charge = pose(depl=[50, 60, -238], bassin=[26, 12, 70], dos=[10, 6, 18], torse=[14, 8, 40], tete=[-36, -14, -108], poing=1, pasG=[104, 190, 68], planteG=[0, 40, 0], pasD=[92, -120, 100], planteD=[30, 20, 0],
                  brasG=[64, 46, 0], coudeG=50, epauleG=[-24, 4], brasD=[-110, 6, 60], coudeD=22, epauleD=[22, 4])
    lache = pose(LIBRE, depl=[-16, 240, -10], bassin=[24, 14, -46], dos=[0, 4, -16], torse=[-4, 8, -36], tete=[-22, -10, 94], poing=1, cuisseG=[-70, 6, 0], genouG=40, piedG=[10], cuisseD=[40, 6, 0], genouD=10, piedD=[54],
                 brasG=[-134, 2, 88], coudeG=2, epauleG=[36, 8], brasD=[56, 44, 0], coudeD=60, epauleD=[-18, 8])
    ajout("Boulet", .82, [
        (0, A_GAUCHE),
        (.22, charge),
        (.33, plus(charge, depl=[6, -14, -10], bassin=[2, 0, 8], torse=[0, 0, 6], tete=[0, 0, -12], brasG=[8, 4, 0])),
        (.44, lache),
        (.54, plus(lache, depl=[-4, 24, -10], bassin=[2, 0, -8], torse=[0, 0, -10], tete=[0, 0, 14])),
        (.74, avance(A_DROITE, 150, depl=[0, 0, -20], bassin=[4, 0, -6], brasG=[-30, 6, 20], coudeG=-30)),
        (1, avance(GARDE, 150))], vent=9)

    # Entouré, la tornade : il plonge sur ses mains et tourne la tête en bas, les jambes grandes ouvertes
    mains = pose(LIBRE, depl=[0, 40, 116], bassin=[178, 0, 0], dos=[-6], torse=[-8], tete=[-34], poing=-.4, brasG=[-172, 22, 0], brasD=[-172, 22, 0], coude=8, epaule=[0, 22],
                 cuisseG=[-14, 78, 0], genouG=4, piedG=[30], cuisseD=[10, 74, 0], genouD=4, piedD=[30])
    ajout("Tornade", 1.08, [
        (0, GARDE),
        (.12, pose(depl=[0, 40, -210], bassin=[44, 0, -60], dos=[16], torse=[18, 0, -16], tete=[-34, 0, 30], poing=-.2, pasG=[74, 90, 68], pasD=[84, -60, 92], planteD=[26, 20, 0], brasG=[-90, 20, 0], brasD=[-70, 30, 0], coude=14)),
        (.22, pose(LIBRE, depl=[0, 60, 10], bassin=[128, 0, 20], dos=[4], torse=[2], tete=[-36], poing=-.4, bras=[-164, 18, 0], coude=18, epaule=[0, 16], cuisseG=[-40, 40, 0], genouG=60, cuisseD=[20, 50, 0], genouD=30, pied=[34])),
        (.34, plus(mains, bassin=[0, 0, 170])),
        (.46, plus(mains, bassin=[0, 0, 350], depl=[0, 0, 6])),
        (.58, plus(mains, bassin=[0, 0, 530])),
        (.7, plus(mains, bassin=[2, 0, 690], cuisseG=[-20, -20, 0], cuisseD=[-20, -20, 0], genou=30)),
        (.82, pose(LIBRE, depl=[0, 30, 60], bassin=[262, 0, 720], dos=[14], torse=[14], tete=[-6], poing=.1, bras=[-90, 40, 0], coude=30, cuisse=[-92, 14, 0], genou=90, pied=[20])),
        (.91, pose(GARDE, depl=[0, 40, -200], bassin=[384, 0, 712], dos=[12], torse=[14, 0, -8], tete=[-36, 0, 22], poing=.7, brasG=[-36, 60, 0], coudeG=36, brasD=[0, 64, 0], coudeD=34)),
        (1, plus(GARDE, bassin=[360, 0, 720]))], vent=9)

    # ================================================================ en l'air
    # Il pédale sur lui, couché sur le dos dans le vide : trois coups de pied, et le dernier des deux
    pedale = pose(LIBRE, depl=[0, 0, 0], bassin=[-46], dos=[12], torse=[18], tete=[30], poing=1, brasG=[-26, 62, 0], coudeG=70, brasD=[4, 72, 0], coudeD=50, cuisse=[-76, 6, 0], genou=112, pied=[6])
    droit = plus(pedale, bassin=[-4, 0, 16], torse=[0, 0, -8], cuisseD=[30, 0, 0], genouD=-110, piedD=[-22], cuisseG=[-24, 0, 0])
    gauche = plus(pedale, bassin=[-4, 0, -16], torse=[0, 0, 8], cuisseG=[30, 0, 0], genouG=-110, piedG=[-22], cuisseD=[-24, 0, 0])
    ajout("Air rafale", .82, [
        (0, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-16], poing=1, brasG=[-50, 30, 0], brasD=[-30, 36, 0], coude=86, cuisse=[-64, 8, 0], genou=96, pied=[22])),
        (.1, pedale),
        (.2, droit), (.31, gauche), (.42, plus(droit, depl=[0, 6, 6])),
        (.52, plus(pedale, depl=[0, -30, 0], bassin=[10, 0, 0], cuisse=[-26, 0, 0], genou=12)),
        (.62, plus(pedale, depl=[0, 50, 6], bassin=[-20, 0, 0], torse=[-6, 0, 0], cuisse=[42, -2, 0], genou=-110, pied=[-20], brasG=[30, 10, 0], brasD=[20, 10, 0], coude=-40)),
        (.72, plus(pedale, depl=[0, 56, 0], bassin=[-24, 0, 0], torse=[-6, 0, 0], cuisse=[44, -2, 0], genou=-108, pied=[-18], brasG=[34, 12, 0], brasD=[24, 12, 0], coude=-40)),
        (1, pose(LIBRE, bassin=[4], dos=[4], torse=[2], tete=[-10], poing=1, bras=[-90, 26, 0], coude=66, cuisseG=[-70, 8, 0], genouG=94, cuisseD=[-50, 8, 0], genouD=100, pied=[24]))], vent=8)
    # Un salto serré, et le talon l'écrase au sol avec toute la vitesse du tour
    frappe = pose(LIBRE, depl=[0, 20, 10], bassin=[316, 0, 6], dos=[10], torse=[14, 0, -6], tete=[22], poing=1, cuisseD=[-52, 0, 0], genouD=2, piedD=[-16], cuisseG=[-40, 14, 0], genouG=116, piedG=[34], brasG=[-16, 76, 0], coudeG=24, brasD=[30, 70, 0], coudeD=20)
    ajout("Air talon", .7, [
        (0, pose(LIBRE, bassin=[4], dos=[4], torse=[2], tete=[-10], poing=1, bras=[-90, 26, 0], coude=66, cuisseG=[-70, 8, 0], genouG=94, cuisseD=[-50, 8, 0], genouD=100, pied=[24])),
        (.14, pose(LIBRE, depl=[0, 0, 30], bassin=[40], dos=[-6], torse=[-10], tete=[-10], poing=.7, bras=[-176, 16, 0], coude=16, cuisse=[10, 6, 0], genou=40, pied=[48])),
        (.28, pose(LIBRE, depl=[0, 0, 40], bassin=[158], dos=[26], torse=[30], tete=[24], poing=1, bras=[-60, 16, 0], coude=90, cuisse=[-120, 5, 0], genou=124, pied=[34])),
        (.38, pose(LIBRE, depl=[0, 10, 30], bassin=[246, 0, 4], dos=[18], torse=[20], tete=[26], poing=1, bras=[-40, 50, 0], coude=50, cuisseD=[-64, 0, 0], genouD=14, piedD=[-6], cuisseG=[-104, 10, 0], genouG=126, piedG=[32])),
        (.46, frappe),
        (.56, plus(frappe, depl=[0, 6, -20], bassin=[26, 0, 0], tete=[-20, 0, 0], cuisseD=[12, 0, 0], cuisseG=[16, 0, 0])),
        (1, pose(LIBRE, bassin=[374], dos=[8], torse=[8], tete=[-12], poing=.6, brasG=[-36, 60, 0], brasD=[-28, 66, 0], coude=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=8)
    return C


def installer(animations):
    """À appeler après animations_combat : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
