"""Les coups à mains nues en l'air : une suite avec les poings, une avec les pieds.

Vus de loin, ce qui compte est la ligne du corps, et chaque coup a la sienne : couché dans l'air derrière son poing, bras ouverts en tournant,
renversé, un pied vers le ciel, cambré comme un arc, couché derrière son talon, en hélice, en roue.
Là où un coup laisse la place au suivant (`suite` dans coups.ts), il est déjà dans l'élan de celui-ci : le corps continue sur sa lancée.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus

# Où chaque coup touche, de 0 à 1 dans son animation. « Air helice » : le premier de ses trois coups.
IMPACT = {"Air direct": .3, "Air revers": .38, "Air fleche": .36, "Marteau": .4, "Air pied": .36, "Air helice": .2, "Air talon": .46}

# Ramassé, prêt à repartir
BOULE = pose(LIBRE, bassin=[12, 0, 0], dos=[10], torse=[10], tete=[-18], poing=1, brasG=[-52, 30, 0], coudeG=84, brasD=[-34, 36, 0], coudeD=92,
             cuisseG=[-84, 8, 0], genouG=104, piedG=[20], cuisseD=[-40, 8, 0], genouD=98, piedD=[32])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=8):
        fn = cles(suite, False, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    # ================================================================ les poings
    # Le droit : il plonge dans l'air de tout son long, une seule ligne du talon jusqu'au poing
    touche = pose(LIBRE, depl=[0, 70, -20], bassin=[72, 0, 10], dos=[2, 5, 12], torse=[-6, 9, 22], tete=[-56, -8, -34], poing=1,
                  brasD=[-168, 2, 0], coudeD=2, epauleD=[8, 26], brasG=[50, 30, 0], coudeG=88, epauleG=[-14, 0],
                  cuisseD=[12, 5, 0], genouD=5, piedD=[56], cuisseG=[-36, 8, 0], genouG=106, piedG=[40])
    ajout("Air direct", .38, [
        (0, BOULE),
        (.12, pose(LIBRE, depl=[0, -10, 10], bassin=[34, 0, -26], dos=[6, 0, -14], torse=[4, 0, -30], tete=[-32, 0, 66], poing=1, brasD=[50, 50, 0], coudeD=116, epauleD=[-16, 8], brasG=[-124, 6, 30], coudeG=12, epauleG=[20, 6],
                   cuisseG=[-100, 8, 0], genouG=116, piedG=[22], cuisseD=[-46, 10, 0], genouD=110, piedD=[36])),
        (.3, touche),
        (.42, plus(touche, depl=[0, 24, 0], bassin=[2, 0, 6], torse=[0, 0, 6], cuisseG=[10, 0, 0], genouG=-20)),
        (.64, pose(LIBRE, depl=[0, 30, 0], bassin=[34, -6, 70], dos=[8, 0, 12], torse=[8, 0, 20], tete=[-24, 0, -70], poing=1, brasD=[-70, 10, 20], coudeD=84, brasG=[-30, 40, 0], coudeG=104,
                   cuisseG=[-66, 10, 0], genouG=104, piedG=[24], cuisseD=[-30, 10, 0], genouD=84, piedD=[36])),
        (1, BOULE)])

    # Le revers : il tourne sur lui-même, serré, et s'ouvre d'un coup. Du pied droit au poing gauche, une seule ligne penchée sur l'autre
    touche = pose(LIBRE, depl=[0, 60, 0], bassin=[6, 26, 238], dos=[2, 6, 10], torse=[0, 8, 26], tete=[-4, -26, 66], poing=1,
                  brasG=[-6, 126, 0], coudeG=2, epauleG=[-8, 16], brasD=[20, 40, 0], coudeD=30,
                  cuisseG=[-66, 10, 0], genouG=104, piedG=[34], cuisseD=[8, 20, 0], genouD=5, piedD=[52])
    ajout("Air revers", .5, [
        (0, BOULE),
        (.15, pose(LIBRE, depl=[0, 10, 0], bassin=[22, -4, 130], dos=[10, 0, 10], torse=[10, 0, 14], tete=[-16, 0, 40], poing=1, brasG=[-66, 16, -20], coudeG=122, brasD=[-60, 16, 0], coudeD=112,
                   cuisseG=[-88, 8, 0], genouG=118, piedG=[24], cuisseD=[-60, 8, 0], genouD=112, piedD=[34])),
        (.38, touche),
        (.5, plus(touche, depl=[0, 10, 0], bassin=[0, -6, 40], brasG=[8, -8, 0], tete=[0, 6, -20])),
        (.66, pose(LIBRE, depl=[0, 0, -20], bassin=[30, 0, 350], dos=[10], torse=[12, 0, 4], tete=[-34, 0, 4], poing=1, brasG=[-60, 40, 0], brasD=[-20, 46, 0], coude=70,
                   cuisseD=[30, 6, 0], genouD=108, piedD=[44], cuisseG=[-40, 8, 0], genouG=84, piedG=[34])),
        (1, plus(BOULE, bassin=[0, 0, 360]))])

    # La flèche : il se renverse, et sa jambe droite part vers le ciel. Les deux jambes ne font qu'un trait
    touche = pose(LIBRE, depl=[0, 60, 30], bassin=[-48, 0, 12], dos=[-4], torse=[-6, 0, -6], tete=[30, 0, -4], poing=1, bras=[34, 52, 0], coude=14, epaule=[-10, 0],
                  cuisseD=[-92, 0, 0], genouD=1, piedD=[-16], cuisseG=[62, 4, 0], genouG=6, piedG=[62])
    ajout("Air fleche", .46, [
        (0, BOULE),
        (.14, pose(LIBRE, depl=[0, 0, -30], bassin=[26, 0, 0], dos=[10], torse=[14, 0, 0], tete=[-34, 0, 0], poing=1, bras=[-50, 40, 0], coude=66,
                   cuisseD=[26, 6, 0], genouD=112, piedD=[44], cuisseG=[-46, 8, 0], genouG=88, piedG=[34])),
        (.36, touche),
        (.48, plus(touche, depl=[0, 10, 30], bassin=[-8, 0, 0], tete=[4, 0, 0])),
        (.66, pose(LIBRE, depl=[0, 0, 40], bassin=[-28], dos=[-12], torse=[-18], tete=[-2], poing=1, bras=[-150, 24, 0], coude=52, epaule=[0, 16],
                   cuisseD=[-30, 8, 0], genouD=70, piedD=[34], cuisseG=[24, 6, 0], genouG=50, piedG=[50])),
        (1, BOULE)], 7)

    # Le marteau : cambré comme un arc, les deux poings derrière la tête, puis tout se referme vers le sol, et l'élan l'emporte dans un tour
    arc = pose(LIBRE, depl=[0, -10, 30], bassin=[-34], dos=[-18], torse=[-26], tete=[-4], poing=1, bras=[-202, -8, 0], coude=66, epaule=[0, 20],
               cuisseG=[30, 8, 0], genouG=84, piedG=[50], cuisseD=[16, 8, 0], genouD=108, piedD=[44])
    touche = pose(LIBRE, depl=[0, 40, 0], bassin=[64], dos=[16], torse=[20], tete=[-48], poing=1, bras=[-146, -15, 0], coude=3, epaule=[16, 6],
                  cuisseG=[8, 6, 0], genouG=40, piedG=[48], cuisseD=[-6, 6, 0], genouD=64, piedD=[44])
    ajout("Marteau", .62, [
        (0, BOULE),
        (.18, arc),
        (.4, touche),
        (.5, plus(touche, depl=[0, 10, -10], bassin=[34, 0, 0], tete=[26, 0, 0], bras=[56, 0, 0], cuisse=[-30, 0, 0], genou=20)),
        (.64, pose(LIBRE, depl=[0, 20, 0], bassin=[214], dos=[26], torse=[30], tete=[24], poing=1, bras=[-56, 20, 0], coude=84, cuisse=[-116, 6, 0], genou=124, pied=[30])),
        (.78, pose(LIBRE, depl=[0, 10, 0], bassin=[318], dos=[18], torse=[20], tete=[6], poing=.8, bras=[-50, 46, 0], coude=54, cuisseG=[-96, 8, 0], genouG=96, cuisseD=[-76, 8, 0], genouD=104, pied=[24])),
        (1, pose(LIBRE, bassin=[368], dos=[8], torse=[8], tete=[-12], poing=.6, brasG=[-36, 60, 0], brasD=[-28, 66, 0], coude=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))])

    # ================================================================ les pieds
    # Couché sur le côté dans l'air, tout son corps derrière son talon droit
    touche = pose(LIBRE, depl=[0, 40, -10], bassin=[0, 70, 88], dos=[0, 4, 2], torse=[2, 6, -6], tete=[4, -46, -70], poing=1, cuisseD=[-4, 24, 0], genouD=2, piedD=[-18], cuisseG=[-88, 14, 0], genouG=128, piedG=[34],
                  brasD=[18, 36, 0], coudeD=16, brasG=[-40, 92, 0], coudeG=40)
    ajout("Air pied", .48, [
        (0, BOULE),
        (.144, pose(LIBRE, depl=[0, -20, 0], bassin=[10, 24, 44], dos=[10, 0, 6], torse=[12, 0, 0], tete=[-14, -14, -46], poing=1, cuisseD=[-116, 22, 0], genouD=138, piedD=[-8], cuisseG=[-70, 8, 0], genouG=112, piedG=[30],
                    brasD=[-40, 24, 0], coudeD=96, brasG=[-70, 26, 0], coudeG=88)),
        (.36, touche),
        (.48, plus(touche, depl=[0, 24, 0], bassin=[0, 3, 6], tete=[0, 0, -4])),
        (.66, pose(LIBRE, depl=[0, 30, 0], bassin=[-4, 24, 226], dos=[2], torse=[2, 0, 14], tete=[-4, 0, 60], poing=1, cuisseD=[-20, 58, 0], genouD=50, piedD=[20], cuisseG=[-36, 44, 0], genouG=80, piedG=[30],
                   bras=[-20, 60, 0], coude=60)),
        (1, plus(BOULE, bassin=[0, 0, 360]))])

    # L'hélice : droit dans l'air et penché loin de l'autre, les jambes à l'horizontale. Un demi-tour, un coup
    ouvert = pose(LIBRE, depl=[0, 0, 20], dos=[0], torse=[0], poing=1, cuisse=[-6, 80, 0], genou=3, pied=[20], brasG=[-10, 74, 0], brasD=[-10, 74, 0], coude=30, epaule=[0, 8])

    def helice(tour, regard, **r):
        """Penché loin de l'autre où qu'il en soit de son tour."""
        from math import cos, radians, sin
        return plus(ouvert, bassin=[-22 * cos(radians(tour)), 22 * sin(radians(tour)), tour], tete=[0, 0, regard], **r)
    ajout("Air helice", .72, [
        (0, plus(BOULE, bassin=[-10, 0, -100])),
        (.08, helice(-30, 20, genou=30)),
        (.2, helice(90, -60)),
        (.29, helice(180, 0)),
        (.38, helice(270, 60)),
        (.47, helice(360, 0)),
        (.56, helice(450, -60, cuisseD=[0, 6, 0], cuisseG=[0, -30, 0], genouG=60)),
        (.66, helice(560, -40, cuisse=[-20, -20, 0], genou=40)),
        (.8, plus(BOULE, bassin=[-10, 0, 690], bras=[-60, 0, 0], coude=-30, cuisse=[20, 0, 0], genou=-20)),
        (1, plus(BOULE, bassin=[0, 0, 720]))], 9)

    # La roue : un tour serré, et le talon l'écrase au sol avec toute sa vitesse
    touche = pose(LIBRE, depl=[0, 20, 10], bassin=[316, 0, 6], dos=[10], torse=[14, 0, -6], tete=[22], poing=1, cuisseD=[-52, 0, 0], genouD=2, piedD=[-16], cuisseG=[-40, 14, 0], genouG=116, piedG=[34],
                  brasG=[-16, 76, 0], coudeG=24, brasD=[30, 70, 0], coudeD=20)
    ajout("Air talon", .62, [
        (0, BOULE),
        (.18, pose(LIBRE, depl=[0, 0, 30], bassin=[70], dos=[14], torse=[16], tete=[6], poing=1, bras=[-110, 16, 0], coude=60, cuisse=[-70, 6, 0], genou=104, pied=[38])),
        (.28, pose(LIBRE, depl=[0, 0, 40], bassin=[158], dos=[26], torse=[30], tete=[24], poing=1, bras=[-60, 16, 0], coude=90, cuisse=[-120, 5, 0], genou=124, pied=[34])),
        (.38, pose(LIBRE, depl=[0, 10, 30], bassin=[246, 0, 4], dos=[18], torse=[20], tete=[26], poing=1, bras=[-40, 50, 0], coude=50, cuisseD=[-64, 0, 0], genouD=14, piedD=[-6], cuisseG=[-104, 10, 0], genouG=126, piedG=[32])),
        (.46, touche),
        (.56, plus(touche, depl=[0, 6, -20], bassin=[26, 0, 0], tete=[-20, 0, 0], cuisseD=[12, 0, 0], cuisseG=[16, 0, 0])),
        (1, pose(LIBRE, bassin=[374], dos=[8], torse=[8], tete=[-12], poing=.6, brasG=[-36, 60, 0], brasD=[-28, 66, 0], coude=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))])
    return C


def installer(animations):
    """À appeler après animations_combat : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
