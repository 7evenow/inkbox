"""Animations du combat : trois coups qui s'enchaînent, celui qui envoie en l'air, trois coups en l'air, ceux qu'on encaisse, et l'esquive.

Mêmes poses clés et mêmes réglages que animations_parkour.py : le jeu porte le corps, et le tourne vers sa cible.
Chaque coup a quatre temps : il s'arme, il touche (IMPACT), il va un peu trop loin, puis il revient en garde.
La garde de la fin d'un coup est l'élan du suivant : enchaînés, ils ne font qu'un seul geste.
"""
from animations import LIBRE, ajoute, cles, pose

# Où chaque coup touche, de 0 à 1 dans son animation. Le jeu s'en sert : à garder d'accord avec lui.
IMPACT = {"Direct": .3, "Crochet": .32, "Retourne": .4, "Uppercut": .36, "Air direct": .3, "Air pied": .4, "Marteau": .42, "Attaque": .65}


def plus(P, **r):
    """Une pose et de petits écarts. Un réglage sans côté (« coude ») vaut pour les deux."""
    return ajoute(P, **pose(r))


# En garde, le pied gauche devant, bas sur ses jambes, prêt à repartir
GARDE = pose(depl=[0, 10, -74], bassin=[12, 0, -20], dos=[8, 0, -4], torse=[10, 0, -14], tete=[-16, 0, 36], poing=1,
             pasG=[70, 118, 68], planteG=[0, 10, 0], pasD=[84, -130, 82], planteD=[16, 34, 0],
             brasG=[-52, 22, 10], coudeG=92, brasD=[-14, 24, 0], coudeD=122)


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}
    garde = GARDE

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ---------------------------------------------------------------- au sol
    # Il attend son moment : il danse d'un pied sur l'autre, les épaules vivantes
    ajout("Garde", 1.1, [
        (0, garde),
        (.25, plus(garde, depl=[8, 4, -16], bassin=[2, 1, 3], torse=[2, 1, 4], tete=[-3, -1, -6], brasG=[4, 0, 0], brasD=[4, 0, 0], coudeG=6)),
        (.5, plus(garde, depl=[14, 0, 6], bassin=[-1, 2, 0], torse=[-1, 0, -2], tete=[1, -2, 2], brasG=[-5, 2, 0], coudeG=-5, brasD=[-4, 2, 0])),
        (.75, plus(garde, depl=[4, -4, -14], bassin=[2, 0, -3], torse=[2, -1, -4], tete=[-3, 1, 6], brasG=[3, 0, 0], brasD=[5, 0, 0], coudeD=-5))], True, 1)

    # Direct du droit : tout part du pied arrière, passe par la hanche, et finit dans le poing
    touche = pose(depl=[0, 96, -112], bassin=[18, 0, 34], dos=[8, 0, 14], torse=[10, 0, 30], tete=[-22, 0, -70], poing=1,
                  pasG=[74, 196, 68], planteG=[0, 6, 0], pasD=[66, -196, 116], planteD=[44, 16, 0],
                  brasD=[-112, -4, 74], coudeD=3, epauleD=[24, 6], brasG=[44, 26, 0], coudeG=112)
    ajout("Direct", .46, [
        (0, garde),
        (.14, pose(garde, depl=[0, -26, -92], bassin=[8, 0, -40], dos=[4, 0, -12], torse=[4, 0, -30], tete=[-12, 0, 70], pasG=[70, 150, 108], planteG=[-14, 8, 0],
                   brasD=[34, 40, 0], coudeD=128, brasG=[-84, 14, 26], coudeG=44)),
        (.3, touche),
        (.42, plus(touche, depl=[0, 16, -6], torse=[2, 0, 7], tete=[0, 0, -7], brasD=[0, 0, 4], pasD=[0, 16, 14])),
        (.62, plus(touche, depl=[0, 4, 4], torse=[-2, 0, -4], tete=[2, 0, 4], brasD=[10, 4, 0], coudeD=22)),
        # il reste vrillé vers sa gauche : c'est l'élan du crochet
        (1, pose(depl=[-10, 50, -88], bassin=[14, 0, 26], dos=[8, 0, 8], torse=[10, 0, 20], tete=[-18, 0, -52], poing=1, pasG=[76, 150, 68], planteG=[0, 12, 0], pasD=[78, -110, 84], planteD=[18, 24, 0],
                 brasD=[-60, 14, 26], coudeD=96, brasG=[14, 48, 0], coudeG=108))], vent=6)

    # Crochet du gauche : le corps se dévrille d'un coup, le poing fait un grand arc à plat
    touche = pose(depl=[-34, 104, -96], bassin=[12, -7, -46], dos=[6, -4, -16], torse=[8, -5, -36], tete=[-14, 8, 88], poing=1,
                  pasG=[86, 150, 88], planteG=[24, -52, 0], pasD=[92, 34, 68], planteD=[0, 30, 0],
                  brasG=[-8, 90, -10], coudeG=82, epauleG=[22, 10], brasD=[-34, 20, 10], coudeD=126)
    ajout("Crochet", .5, [
        (0, pose(depl=[-10, 50, -88], bassin=[14, 0, 26], dos=[8, 0, 8], torse=[10, 0, 20], tete=[-18, 0, -52], poing=1, pasG=[76, 150, 68], planteG=[0, 12, 0], pasD=[78, -110, 84], planteD=[18, 24, 0],
                 brasD=[-60, 14, 26], coudeD=96, brasG=[14, 48, 0], coudeG=108)),
        (.15, pose(depl=[18, 40, -122], bassin=[18, 8, 44], dos=[8, 4, 14], torse=[10, 6, 34], tete=[-20, -8, -84], poing=1, pasG=[80, 150, 68], planteG=[0, 20, 0], pasD=[80, -30, 128], planteD=[26, 18, 0],
                   brasD=[-72, 10, 30], coudeD=104, brasG=[30, 74, 26], coudeG=74)),
        (.32, touche),
        (.45, plus(touche, bassin=[0, 0, -10], torse=[2, 0, -14], tete=[0, 0, 20], brasG=[0, 0, -22], coudeG=14)),
        (.64, plus(touche, bassin=[0, 0, -12], torse=[0, 0, -10], tete=[0, 0, 18], brasG=[-18, -30, -24], coudeG=22, depl=[0, 0, 8])),
        # tourné loin vers sa droite, ramassé : c'est l'élan du coup de pied
        (1, pose(depl=[-10, 60, -118], bassin=[16, 0, -56], dos=[10, 0, -12], torse=[12, 0, -26], tete=[-18, 0, 84], poing=1, pasG=[80, 110, 68], planteG=[0, -30, 0], pasD=[92, 4, 72], planteD=[4, 40, 0],
                 brasG=[-70, 6, -10], coudeG=96, brasD=[30, 34, 0], coudeD=88))], vent=6)

    # Coup de pied retourné : il décolle, la jambe fauche à hauteur de tête, et le tour l'emmène jusqu'en garde
    tendu = pose(LIBRE, depl=[0, 120, 92], bassin=[-6, 40, 96], dos=[4, 10, 6], torse=[4, 12, 14], tete=[-4, -34, -76], poing=1,
                 cuisseD=[-10, 62, 0], genouD=3, piedD=[24], cuisseG=[-34, 12, 0], genouG=96, piedG=[34],
                 brasD=[26, 50, 0], coudeD=26, brasG=[-66, 40, 0], coudeG=80)
    ajout("Retourne", .74, [
        (0, pose(depl=[-10, 60, -118], bassin=[16, 0, -56], dos=[10, 0, -12], torse=[12, 0, -26], tete=[-18, 0, 84], poing=1, pasG=[80, 110, 68], planteG=[0, -30, 0], pasD=[92, 4, 72], planteD=[4, 40, 0],
                 brasG=[-70, 6, -10], coudeG=96, brasD=[30, 34, 0], coudeD=88)),
        (.12, pose(depl=[0, 76, -164], bassin=[22, 4, -40], dos=[12, 0, 0], torse=[14, 0, 4], tete=[-22, 0, 36], poing=1, pasG=[80, 120, 68], planteG=[0, -10, 0], pasD=[90, -40, 96], planteD=[36, 30, 0],
                   brasG=[-96, 30, 30], coudeG=54, brasD=[40, 44, 0], coudeD=50)),
        (.27, pose(LIBRE, depl=[0, 104, 30], bassin=[4, 20, 34], dos=[4, 4, 14], torse=[2, 6, 26], tete=[-12, -14, -50], poing=1, cuisseD=[-58, 44, 0], genouD=108, piedD=[30], cuisseG=[18, 6, 0], genouG=16, piedG=[48],
                   brasG=[-60, 74, 20], coudeG=40, brasD=[10, 62, 0], coudeD=44)),
        (.4, tendu),
        (.5, plus(tendu, depl=[0, 6, -4], bassin=[0, -4, 44], tete=[0, 6, -10], cuisseD=[6, -4, 0], genouD=6)),
        (.66, pose(LIBRE, depl=[0, 110, 20], bassin=[10, 12, 236], dos=[8], torse=[8, 0, 16], tete=[-10, -8, 30], poing=.9, cuisseD=[-26, 24, 0], genouD=62, piedD=[20], cuisseG=[-22, 8, 0], genouG=44, piedG=[20],
                   brasD=[-20, 56, 0], coudeD=60, brasG=[10, 52, 0], coudeG=52)),
        (.8, pose(garde, depl=[0, 96, -136], bassin=[26, 0, 334], dos=[12], torse=[12, 0, -6], tete=[-28, 0, 26], brasG=[-40, 48, 0], coudeG=62, brasD=[20, 50, 0], coudeD=60, pasG=[84, 176, 68], pasD=[92, -50, 72])),
        (1, plus(garde, bassin=[0, 0, 360], depl=[0, 80, 0], pasG=[0, 80, 0], pasD=[0, 80, 0]))], vent=8)

    # Coup gardé : il s'écrase sur ses appuis, puis tout son corps monte derrière le poing
    leve = pose(LIBRE, depl=[0, 60, 40], bassin=[-8, -4, 26], dos=[-10, -4, 8], torse=[-16, -8, 18], tete=[-18, 6, -36], poing=1,
                brasD=[-172, -4, 0], coudeD=6, epauleD=[6, 22], brasG=[34, 26, 0], coudeG=84,
                cuisseG=[-86, 8, 0], genouG=112, piedG=[26], cuisseD=[24, 4, 0], genouD=10, piedD=[50])
    ajout("Uppercut", .66, [
        (0, garde),
        (.2, pose(depl=[-16, 20, -206], bassin=[30, 6, -34], dos=[18, 4, -10], torse=[18, 6, -30], tete=[-40, -8, 60], poing=1, pasG=[88, 116, 68], planteG=[0, 14, 0], pasD=[92, -96, 84], planteD=[18, 36, 0],
                  brasD=[22, 26, 0], coudeD=58, brasG=[-72, 20, 10], coudeG=84)),
        (.29, pose(caleD=1, depl=[-6, 50, -128], bassin=[14, 2, 4], dos=[6, 0, 4], torse=[4, 0, 6], tete=[-30, 0, -10], poing=1, pasG=[82, 130, 78], planteG=[22, 10, 0], pasD=[80, -76, 108], planteD=[42, 20, 0],
                   brasD=[-66, 6, 10], coudeD=88, brasG=[-20, 26, 0], coudeG=92)),
        (.36, plus(leve, depl=[0, -6, -44], cuisseG=[24, 0, 0], genouG=-20, brasD=[10, 0, 0], coudeD=10)),
        (.48, leve),
        (.68, plus(leve, depl=[0, 0, 10], bassin=[2, 0, 8], torse=[2, 0, 4], brasD=[4, 4, 0], coudeD=8, cuisseG=[6, 0, 0], cuisseD=[-14, 0, 0], genouD=26)),
        (1, pose(LIBRE, depl=[0, 40, 20], bassin=[6, 0, 4], dos=[4], torse=[2, 0, 4], tete=[-6, 0, -6], poing=.9, brasD=[-86, 30, 0], coudeD=74, brasG=[-30, 44, 0], coudeG=78,
                 cuisseG=[-74, 8, 0], genouG=92, piedG=[18], cuisseD=[-24, 8, 0], genouD=76, piedD=[34]))], vent=5)

    # ---------------------------------------------------------------- en l'air : ramassé, puis grand ouvert à l'impact
    ramasse = pose(LIBRE, bassin=[12, 0, -14], dos=[8], torse=[8, 0, -14], tete=[-16, 0, 26], poing=1, brasG=[-58, 26, 0], coudeG=84, brasD=[6, 30, 0], coudeD=118,
                   cuisseG=[-82, 8, 0], genouG=98, piedG=[18], cuisseD=[-30, 8, 0], genouD=88, piedD=[34])
    touche = pose(LIBRE, depl=[0, 40, 0], bassin=[44, 0, 26], dos=[4, 0, 12], torse=[2, 0, 30], tete=[-44, 0, -50], poing=1, brasD=[-128, -2, 62], coudeD=3, epauleD=[24, 8], brasG=[48, 34, 0], coudeG=86,
                  cuisseG=[-46, 6, 0], genouG=96, piedG=[34], cuisseD=[24, 6, 0], genouD=24, piedD=[50])
    ajout("Air direct", .42, [
        (0, ramasse),
        (.13, plus(ramasse, bassin=[-8, 0, -16], torse=[-6, 0, -22], tete=[8, 0, 34], brasD=[34, 12, 0], coudeD=8, brasG=[-28, -8, 10], coudeG=-30)),
        (.3, touche),
        (.44, plus(touche, depl=[0, 12, 0], torse=[0, 0, 8], tete=[0, 0, -8], cuisseD=[6, 0, 0])),
        (1, pose(LIBRE, bassin=[14, 0, 30], dos=[8, 0, 6], torse=[8, 0, 20], tete=[-20, 0, -48], poing=1, brasD=[-50, 24, 10], coudeD=86, brasG=[20, 42, 0], coudeG=90,
                 cuisseG=[-58, 8, 0], genouG=88, piedG=[20], cuisseD=[-44, 8, 0], genouD=96, piedD=[30]))], vent=8)

    # il se retourne en l'air et fauche du pied gauche : l'autre côté que le coup de pied au sol
    tendu = pose(LIBRE, depl=[0, 30, 0], bassin=[-4, -44, -96], dos=[4, -8, -6], torse=[4, -10, -12], tete=[-4, 34, 74], poing=1, cuisseG=[-8, 60, 0], genouG=3, piedG=[24], cuisseD=[-44, 12, 0], genouD=106, piedD=[34],
                 brasG=[24, 54, 0], coudeG=28, brasD=[-62, 42, 0], coudeD=76)
    ajout("Air pied", .56, [
        (0, pose(LIBRE, bassin=[14, 0, 30], dos=[8, 0, 6], torse=[8, 0, 20], tete=[-20, 0, -48], poing=1, brasD=[-50, 24, 10], coudeD=86, brasG=[20, 42, 0], coudeG=90,
                 cuisseG=[-58, 8, 0], genouG=88, piedG=[20], cuisseD=[-44, 8, 0], genouD=96, piedD=[30])),
        (.2, pose(LIBRE, bassin=[10, -18, -20], dos=[8, 0, -8], torse=[6, -4, -22], tete=[-16, 12, 40], poing=1, brasD=[-64, 40, 0], coudeD=62, brasG=[12, 66, 0], coudeG=50,
                  cuisseG=[-70, 40, 0], genouG=116, piedG=[28], cuisseD=[-40, 8, 0], genouD=92, piedD=[34])),
        (.4, tendu),
        (.52, plus(tendu, bassin=[0, 6, -46], tete=[0, -6, 8], cuisseG=[6, -4, 0], genouG=8)),
        (.76, pose(LIBRE, bassin=[10, -8, -262], dos=[8], torse=[8, 0, -10], tete=[-14, 4, 20], poing=1, brasG=[-40, 44, 0], coudeG=70, brasD=[-30, 48, 0], coudeD=66,
                   cuisseG=[-70, 14, 0], genouG=94, piedG=[20], cuisseD=[-60, 10, 0], genouD=100, piedD=[28])),
        (1, pose(LIBRE, bassin=[8, 0, -360], dos=[2], torse=[-2], tete=[-14], poing=1, bras=[-120, 16, 0], coude=70, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-50, 8, 0], genouD=100, pied=[24]))], vent=8)

    # les deux poings joints, cambré comme un arc, puis refermé d'un coup vers le sol
    ajout("Marteau", .6, [
        (0, pose(LIBRE, bassin=[8], dos=[2], torse=[-2], tete=[-14], poing=1, bras=[-120, 16, 0], coude=70, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-50, 8, 0], genouD=100, pied=[24])),
        (.26, pose(LIBRE, depl=[0, -10, 16], bassin=[-14], dos=[-18], torse=[-26], tete=[-2], poing=1, bras=[-196, -10, 0], coude=62, epaule=[0, 18], cuisseG=[24, 8, 0], genouG=88, cuisseD=[12, 8, 0], genouD=104, pied=[40])),
        (.42, pose(LIBRE, depl=[0, 24, 0], bassin=[36], dos=[22], torse=[28], tete=[-52], poing=1, bras=[-76, -16, 0], coude=4, epaule=[18, 0], cuisseG=[-76, 8, 0], genouG=58, cuisseD=[-58, 8, 0], genouD=70, pied=[34])),
        (.55, pose(LIBRE, depl=[0, 30, -6], bassin=[52], dos=[28], torse=[34], tete=[-60], poing=1, bras=[-34, -10, 0], coude=8, epaule=[14, 0], cuisseG=[-96, 8, 0], genouG=82, cuisseD=[-80, 8, 0], genouD=94, pied=[28])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-12], poing=.6, brasG=[-36, 60, 0], brasD=[-28, 66, 0], coude=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=7)

    # ---------------------------------------------------------------- celui qui les reçoit
    # Un coup vu de face, venu de sa gauche : la tête part d'abord, le reste suit. Le jeu a le miroir.
    droit = pose(depl=[0, 0, -40], bassin=[6, 0, 0], dos=[6], torse=[8], tete=[-6], poing=.5, bras=[-20, 24, 0], coude=46, pasG=[90, 50, 68], planteG=[0, 14, 0], pasD=[92, -50, 68], planteD=[0, 24, 0])
    ajout("Encaisse", .5, [
        (0, droit),
        (.08, plus(droit, depl=[-26, -40, -6], bassin=[-14, 6, -18], dos=[-12, 6, -10], torse=[-16, 12, -28], tete=[-20, 26, -52], brasG=[-26, 50, 0], brasD=[-34, 34, 0], coude=-24, poing=-.4)),
        (.26, plus(droit, depl=[-46, -96, -22], bassin=[-18, 9, -30], dos=[-14, 8, -14], torse=[-18, 14, -32], tete=[-10, 20, -44], brasG=[-10, 58, 0], brasD=[10, 40, 0], coude=-16, pasG=[0, -30, 70], planteG=[34, 0, 0], pasD=[8, -110, 0], poing=-.45)),
        (.5, plus(droit, depl=[-34, -92, -52], bassin=[4, 6, -18], dos=[4, 6, -8], torse=[8, 8, -16], tete=[8, 10, -20], brasG=[6, 26, 0], brasD=[16, 18, 0], pasG=[0, -84, 8], planteG=[8, 0, 0], pasD=[6, -104, 0], poing=-.2)),
        (.72, plus(droit, depl=[-12, -84, -26], bassin=[4, 1, -6], dos=[4], torse=[6, 2, -4], tete=[8, 2, -4], pasG=[0, -86, 0], pasD=[4, -94, 0])),
        (1, plus(droit, depl=[0, -80, 0], pasG=[0, -80, 0], pasD=[0, -80, 0]))], vent=2)
    # Soulevé : cambré, les bras et les jambes qui traînent en dessous
    mou = pose(LIBRE, bassin=[-38, 0, 0], dos=[-14], torse=[-18], tete=[-30], poing=.05, brasG=[10, 62, 0], brasD=[24, 50, 0], coude=18, cuisseG=[-8, 12, 0], genouG=38, cuisseD=[14, 10, 0], genouD=24, pied=[40])
    ajout("Souleve", 1.0, [
        (0, mou), (.25, plus(mou, bassin=[-4, 5, 0], brasG=[10, 10, 0], brasD=[-8, 6, 0], cuisseG=[-8, 0, 0], genouG=12, tete=[-4, 6, 0])),
        (.5, plus(mou, bassin=[-2, 0, 4], brasG=[-4, 14, 0], brasD=[6, 10, 0], cuisseD=[-10, 0, 0], genouD=14)),
        (.75, plus(mou, bassin=[2, -5, 0], brasG=[-10, 2, 0], brasD=[8, -4, 0], cuisseG=[8, 0, 0], tete=[2, -6, 0]))], True, 4)
    # Emporté par le coup de pied : plié en deux, les bras et les jambes restent en arrière
    plie = pose(LIBRE, bassin=[-10, 0, 0], dos=[26], torse=[30], tete=[26], poing=.05, brasG=[-92, 20, 0], brasD=[-80, 26, 0], coude=8, cuisseG=[-84, 10, 0], genouG=16, cuisseD=[-68, 12, 0], genouD=26, pied=[22])
    ajout("Emporte", .5, [
        (0, plie), (.5, plus(plie, brasG=[10, 8, 0], brasD=[-8, 4, 0], cuisseG=[8, 0, 0], cuisseD=[-8, 0, 0], genouD=10, tete=[-8, 4, 0]))], True, 8)
    # Écrasé au sol : il tape du dos, rebondit mollement, et retombe à plat
    plat = pose(LIBRE, depl=[0, 60, -400], bassin=[-88, 0, 0], dos=[-2], torse=[-4], tete=[-6], poing=.05, brasG=[-8, 74, 0], brasD=[-20, 82, 0], coude=16, cuisseG=[-10, 14, 0], genouG=22, cuisseD=[-4, 16, 0], genouD=10, pied=[36])
    ajout("Ecrase", .8, [
        (0, plus(plat, dos=[14, 0, 0], torse=[20, 0, 0], tete=[34, 0, 0], brasG=[-62, 0, 0], brasD=[-54, 0, 0], cuisseG=[-64, 0, 0], cuisseD=[-52, 0, 0])),
        (.12, plus(plat, tete=[-10, 0, 0], brasG=[0, 14, 0], brasD=[0, 10, 0], cuisseG=[-34, 0, 0], genouG=30, cuisseD=[-26, 0, 0], genouD=24)),
        (.34, plus(plat, depl=[0, 0, 120], bassin=[6, 0, 6], dos=[-10, 0, 0], torse=[-12, 0, 0], tete=[-16, 0, 0], brasG=[16, -10, 0], brasD=[18, -14, 0], cuisseG=[6, 0, 0], cuisseD=[10, 0, 0])),
        (.6, plus(plat, depl=[0, 0, 0], cuisseG=[-12, 0, 0], genouG=16, tete=[0, 10, 0])),
        (1, plus(plat, tete=[0, 16, 0], brasG=[4, 6, 0]))], vent=3)

    # ---------------------------------------------------------------- l'attaque de l'adversaire
    # Il se cabre, le poing très haut derrière lui, l'autre main qui vise : on doit la lire de loin. Puis tout s'abat d'un coup.
    arme = pose(depl=[-20, -90, -96], bassin=[-8, -4, -52], dos=[-6, -2, -14], torse=[-10, -6, -34], tete=[-2, 6, 92], poing=1,
                pasG=[78, 170, 76], planteG=[-8, 6, 0], pasD=[96, -190, 68], planteD=[4, 46, 0],
                brasD=[-150, 66, 40], coudeD=74, epauleD=[-10, 26], brasG=[-88, 6, 20], coudeG=14)
    abat = pose(depl=[10, 190, -140], bassin=[24, 6, 36], dos=[8, 4, 14], torse=[10, 6, 36], tete=[-28, -4, -70], poing=1,
                pasG=[86, 310, 68], planteG=[0, 10, 0], pasD=[74, -110, 122], planteD=[50, 14, 0],
                brasD=[-116, 8, 58], coudeD=10, epauleD=[26, 4], brasG=[44, 40, 0], coudeG=78)
    ajout("Attaque", 1.2, [
        (0, garde),
        (.12, plus(garde, depl=[0, 20, -50], bassin=[8, 0, 0], torse=[8, 0, 6], tete=[-10, 0, 0], brasD=[20, 0, 0], brasG=[10, 0, 0])),
        (.3, arme),
        (.42, plus(arme, depl=[-6, -14, 14], bassin=[-3, 0, -5], torse=[-4, 0, -5], tete=[2, 0, 8], brasD=[-8, 4, 0])),
        (.55, plus(arme, depl=[-8, -26, -22], bassin=[-4, 0, -10], torse=[-4, 0, -8], tete=[4, 0, 14], brasD=[-14, 6, 0], coudeD=12, pasG=[0, 0, 40])),
        (.65, abat),
        (.72, plus(abat, depl=[0, 24, -34], bassin=[14, 0, 10], torse=[14, 0, 14], tete=[-14, 0, -12], brasD=[44, -8, 10], coudeD=10)),
        (.84, plus(abat, depl=[0, 4, 26], bassin=[-6, 0, -10], torse=[-4, 0, -16], tete=[10, 0, 18], brasD=[72, 10, -30], coudeD=54)),
        (1, plus(garde, depl=[0, 120, 0], pasG=[0, 120, 0], pasD=[0, 120, 0]))], vent=6)
    # Son coup est parti dans le vide : il titube, la tête qui tourne, les bras qui pendent
    vague = pose(depl=[0, 20, -58], bassin=[14, 0, 0], dos=[12], torse=[16], tete=[14], poing=.1, brasG=[-26, 12, 0], brasD=[-20, 14, 0], coude=16,
                 pasG=[104, 40, 68], planteG=[0, 24, 0], pasD=[108, -40, 68], planteD=[0, 28, 0])
    ajout("Sonne", 1.1, [
        (0, plus(vague, depl=[34, 0, 0], bassin=[0, 7, 6], torse=[0, 8, 8], tete=[0, 16, 10], brasG=[4, 16, 0], brasD=[6, -4, 0])),
        (.25, plus(vague, depl=[0, 34, -14], bassin=[8, 0, 0], torse=[10, 0, 0], tete=[16, 0, 0], brasG=[-18, 0, 0], brasD=[-16, 0, 0])),
        (.5, plus(vague, depl=[-34, 0, 0], bassin=[0, -7, -6], torse=[0, -8, -8], tete=[0, -16, -10], brasG=[6, -4, 0], brasD=[4, 16, 0])),
        (.75, plus(vague, depl=[0, -30, 8], bassin=[-12, 0, 0], dos=[-10, 0, 0], torse=[-16, 0, 0], tete=[-26, 0, 0], brasG=[20, 6, 0], brasD=[18, 6, 0]))], True, 1)

    # ---------------------------------------------------------------- l'esquive : le jeu le déplace, il tourne autour de ses hanches
    # Vers sa gauche : une roue sans les mains. Le jeu a le miroir.
    ajout("Esquive", .54, [
        (0, garde),
        (.13, pose(depl=[70, 0, -186], bassin=[18, 22, -10], dos=[8, 10, 0], torse=[10, 14, 10], tete=[-24, -20, 10], poing=.6, pasG=[120, 40, 68], planteG=[0, 26, 0], pasD=[110, -60, 84], planteD=[10, 24, 0],
                   brasG=[-20, 70, 0], coudeG=40, brasD=[-60, 60, 0], coudeD=50)),
        (.3, pose(LIBRE, depl=[60, 0, 128], bassin=[10, 104, 0], dos=[4, 14, 0], torse=[4, 16, 0], tete=[-14, 10, 0], poing=.3, brasG=[-50, 36, 0], coudeG=70, brasD=[-70, 30, 0], coudeD=64,
                  cuisseG=[-20, 34, 0], genouG=14, piedG=[40], cuisseD=[8, 74, 0], genouD=6, piedD=[42])),
        (.5, pose(LIBRE, depl=[20, 0, 220], bassin=[14, 204, 0], dos=[8, 8, 0], torse=[10, 10, 0], tete=[-20, 6, 0], poing=.4, brasG=[-64, 20, 0], coudeG=92, brasD=[-56, 26, 0], coudeD=86,
                  cuisseG=[-50, 62, 0], genouG=46, piedG=[36], cuisseD=[-24, 48, 0], genouD=38, piedD=[36])),
        (.7, pose(LIBRE, depl=[0, 0, 110], bassin=[14, 308, 0], dos=[6], torse=[8], tete=[-16, -6, 0], poing=.5, brasG=[-40, 64, 0], coudeG=40, brasD=[-20, 80, 0], coudeD=26,
                  cuisseG=[-46, 26, 0], genouG=52, piedG=[14], cuisseD=[-30, 40, 0], genouD=60, piedD=[20])),
        (.83, pose(garde, depl=[-26, 0, -186], bassin=[24, 356, -16], dos=[10, -4, 0], torse=[14, -6, -10], tete=[-30, 4, 26], poing=.7, brasG=[-30, 60, 0], coudeG=40, brasD=[10, 62, 0], coudeD=36,
                   pasG=[96, 96, 68], pasD=[116, -110, 72])),
        (1, plus(garde, bassin=[0, 360, 0]))], vent=8)
    # En arrière : il se jette sur ses mains, et ses jambes passent par-dessus
    ajout("Esquive arriere", .6, [
        (0, garde),
        (.13, pose(depl=[0, -60, -190], bassin=[20, 0, 0], dos=[14], torse=[16], tete=[-26], poing=.2, pasG=[76, 60, 68], pasD=[78, -20, 68], bras=[56, 14, 0], coude=10)),
        (.29, pose(LIBRE, depl=[0, -40, 40], bassin=[-74, 0, 0], dos=[-18], torse=[-22], tete=[-34], poing=-.2, bras=[-168, 12, 0], coude=8, epaule=[0, 18], cuisseG=[14, 6, 0], genouG=14, cuisseD=[22, 8, 0], genouD=20, pied=[48])),
        (.47, pose(LIBRE, depl=[0, 0, 128], bassin=[-172, 0, 0], dos=[-12], torse=[-14], tete=[-30], poing=-.4, bras=[-176, 8, 0], coude=6, epaule=[0, 22], cuisseG=[-14, 10, 0], genouG=22, cuisseD=[16, 12, 0], genouD=30, pied=[46])),
        (.66, pose(LIBRE, depl=[0, 0, 88], bassin=[-272, 0, 0], dos=[10], torse=[14], tete=[-10], poing=0, bras=[-150, 22, 0], coude=16, cuisseG=[-74, 10, 0], genouG=34, cuisseD=[-60, 12, 0], genouD=46, pied=[20])),
        (.82, pose(garde, depl=[0, 24, -196], bassin=[-326, 0, -8], dos=[14], torse=[14, 0, -6], tete=[-36, 0, 16], poing=.4, brasG=[-60, 44, 0], coudeG=30, brasD=[-30, 60, 0], coudeD=34, pasG=[84, 110, 68], pasD=[96, -90, 74])),
        (1, plus(garde, bassin=[-360, 0, 0]))], vent=8)
    # En avant : les mains sur les épaules de l'autre, il passe par-dessus la tête en bas
    ajout("Esquive avant", .68, [
        (0, garde),
        (.12, pose(depl=[0, 40, -176], bassin=[26, 0, 0], dos=[12], torse=[14], tete=[-40], poing=.1, pasG=[74, 110, 68], pasD=[78, -90, 92], planteD=[34, 10, 0], bras=[40, 20, 0], coude=24)),
        (.27, pose(LIBRE, depl=[0, 20, 20], bassin=[66, 0, 0], dos=[4], torse=[4], tete=[-40], poing=-.3, bras=[-150, 10, 0], coude=14, cuisseG=[26, 8, 0], genouG=18, cuisseD=[8, 8, 0], genouD=46, pied=[46])),
        (.43, pose(LIBRE, depl=[0, 0, 40], bassin=[162, 0, 0], dos=[-8], torse=[-10], tete=[-26], poing=-.4, bras=[-172, 12, 0], coude=8, epaule=[0, 20], cuisseG=[-20, 40, 0], genouG=12, cuisseD=[-12, 44, 0], genouD=14, pied=[46])),
        (.6, pose(LIBRE, depl=[0, 0, 40], bassin=[262, 0, 0], dos=[14], torse=[16], tete=[10], poing=.2, bras=[-70, 44, 0], coude=40, cuisseG=[-88, 14, 0], genouG=84, cuisseD=[-78, 14, 0], genouD=94, pied=[28])),
        (.74, pose(LIBRE, depl=[0, 0, 20], bassin=[334, 0, 0], dos=[6], torse=[6], tete=[-14], poing=.3, brasG=[-40, 72, 0], brasD=[-20, 80, 0], coude=24, cuisseG=[-42, 12, 0], genouG=44, cuisseD=[-20, 12, 0], genouD=50, pied=[18])),
        (.85, pose(garde, depl=[0, 10, -190], bassin=[384, 0, -10], dos=[10], torse=[12, 0, -8], tete=[-34, 0, 22], poing=.6, brasG=[-30, 60, 0], coudeG=36, brasD=[6, 64, 0], coudeD=34)),
        (1, plus(garde, bassin=[360, 0, 0]))], vent=8)
    return C


def installer(animations):
    """À appeler après celles du parkour : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
