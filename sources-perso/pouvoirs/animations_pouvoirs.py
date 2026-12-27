"""Animations des pouvoirs : le fouet qui le lance, le bord qui le propulse, la course d'encre, le rail et le vol plané.

Mêmes poses clés et mêmes réglages que animations_parkour.py : le jeu porte le corps, et le tourne.
La main gauche est celle du fouet ; le jeu a la version en miroir.
"""
import math

from animations import LIBRE, TAU, allure, cles, foulee, pose


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ---------------------------------------------------------------- le fouet, un élastique. La main gauche tient, le jeu a le miroir.
    # Au sol : 0 le bras jeté vers la prise, .4 il a tiré d'un coup sec, 1 il a tendu de toutes ses forces, à deux mains, assis dans son appui
    sol = dict(pasD=[84, 168, 74], planteD=[-14, 8, 0], pasG=[98, -78, 74], planteG=[6, 30, 0])
    C["Tendre"] = cles([
        (0, pose(sol, pasD=[84, 128, 68], planteD=[0, 8, 0], pasG=[92, -128, 92], planteG=[24, 18, 0], depl=[0, 40, -60], bassin=[16, 0, -18], dos=[6], torse=[4, 0, -22], tete=[-16, 0, 16],
                 brasG=[-118, 2, 0], coudeG=4, poingG=.95, epauleG=[0, 14], brasD=[44, 34, 0], coudeD=52, poingD=.4)),
        (.18, pose(sol, depl=[0, 20, -66], bassin=[8, 0, -14], dos=[4], torse=[2, 0, -18], tete=[-12, 0, 12],
                   brasG=[-112, 2, 0], coudeG=2, poingG=.95, epauleG=[0, 16], brasD=[20, 42, 0], coudeD=50, poingD=.4)),
        (.4, pose(sol, depl=[0, -46, -104], bassin=[-16, 0, 20], dos=[4, 0, 8], torse=[6, 0, 26], tete=[-2, 0, -38],
                  brasG=[46, 24, 0], coudeG=106, poingG=.95, brasD=[-70, 26, 0], coudeD=26, poingD=.1)),
        (1, pose(sol, pasD=[88, 196, 82], planteD=[-20, 8, 0], depl=[0, -112, -196], bassin=[-32, 0, 26], dos=[14, 0, 6], torse=[16, 0, 20], tete=[6, 0, -34],
                 brasG=[44, 26, 0], coudeG=116, poingG=.95, brasD=[-48, 4, -10], coudeD=84, poingD=.95))], False, 1), 1, False, 2
    # En l'air : 0 le bras jeté, 1 il a tiré, tout son corps ramassé derrière
    ajout("Tendre en l'air", .4, [
        (0, pose(LIBRE, bassin=[12, 0, -8], dos=[-4], torse=[-6, 0, -18], tete=[-14, 0, 12], brasG=[-126, 4, 0], coudeG=4, poingG=.95, epauleG=[0, 14], brasD=[32, 34, 0], coudeD=48, poingD=.2,
                 cuisseG=[14, 6, 0], genouG=52, cuisseD=[-34, 8, 0], genouD=74, pied=[36])),
        (1, pose(LIBRE, bassin=[-14, 0, 20], dos=[14, 0, 6], torse=[14, 0, 26], tete=[-2, 0, -36], brasG=[48, 26, 0], coudeG=108, poingG=.95, brasD=[-74, 34, 0], coudeD=24, poingD=.1,
                 cuisseG=[-66, 12, 0], genouG=104, cuisseD=[-104, 10, 0], genouD=92, pied=[18]))], vent=2)
    # L'élastique l'emporte : 0 arraché, la poitrine d'abord, .35 il file, les bras qui traînent le long du corps, .7 il se regroupe, 1 les pieds devant pour se poser
    ajout("Catapulte", .9, [
        (0, pose(LIBRE, bassin=[16], dos=[-16], torse=[-24, 0, 12], tete=[-10, 0, -8], brasG=[52, 22, 0], coudeG=26, poingG=.9, brasD=[42, 24, 0], coudeD=28, poingD=.5,
                 cuisseG=[36, 6, 0], genouG=22, cuisseD=[20, 8, 0], genouD=58, pied=[48])),
        (.35, pose(LIBRE, bassin=[10, 0, -6], dos=[-10], torse=[-14, 0, -8], tete=[-12], brasG=[28, 18, 0], coudeG=34, poingG=.8, brasD=[44, 20, 0], coudeD=40, poingD=.6,
                   cuisseG=[24, 8, 0], genouG=46, cuisseD=[-34, 10, 0], genouD=82, pied=[42])),
        (.7, pose(LIBRE, bassin=[6, 0, -10], dos=[10], torse=[10, 0, -12], tete=[-12, 0, 10], brasG=[-60, 14, -10], coudeG=70, poingG=.8, brasD=[4, 20, 0], coudeD=66, poingD=.6,
                  cuisseG=[-78, 10, 0], genouG=104, cuisseD=[-98, 10, 0], genouD=104, pied=[20])),
        (1, pose(LIBRE, bassin=[-4], dos=[10], torse=[10], tete=[-8], brasG=[-38, 26, 0], coudeG=58, poingG=.6, brasD=[6, 28, 0], coudeD=54, poingD=.5,
                 cuisseG=[-92, 10, 0], genouG=58, piedG=[2], cuisseD=[-64, 10, 0], genouD=66, piedD=[10]))], vent=9)

    # propulsé du rebord, un bond vers l'avant : 0 ramassé sur le bord, les bras en arrière, .08 il pousse de tout son corps et jette les bras devant lui, .16 il file, étiré,
    # .32 il s'ouvre, .54 un genou devant en haut de l'arc, les bras reviennent, .76 il se ramasse, 1 ses jambes redescendent chercher le sol : la pose de « Chute ».
    # Les bras ne restent jamais grands ouverts : de dos, ils le mettraient en croix.
    ajout("Propulsion", 1.5, [
        (0, pose(LIBRE, depl=[0, 0, -190], bassin=[46], dos=[16], torse=[10], tete=[-58], brasG=[58, 18, 0], brasD=[50, 22, 0], coude=24, poing=.5,
                 cuisseG=[-128, 12, 0], genouG=124, piedG=[18], cuisseD=[-96, 14, 0], genouD=128, piedD=[30])),
        (.08, pose(LIBRE, bassin=[14], dos=[-10], torse=[-16], tete=[-22], brasG=[-164, 18, 20], brasD=[-150, 26, 20], coude=12, poing=.3,
                   cuisseG=[30, 6, 0], genouG=10, cuisseD=[18, 6, 0], genouD=30, pied=[50])),
        (.16, pose(LIBRE, bassin=[14, -2, 2], dos=[-10], torse=[-16, -2, 0], tete=[-20, 2, 0], brasG=[-154, 30, 14], brasD=[-136, 40, 12], coude=10, poing=.2,
                   cuisseG=[22, 10, 0], genouG=12, cuisseD=[26, 10, 0], genouD=40, pied=[48])),
        (.32, pose(LIBRE, bassin=[8, -8, 6], dos=[-8], torse=[-12, -6, 0], tete=[-10, 8, 0], brasG=[-84, 40, 0], brasD=[-50, 42, 0], coude=40, poing=.05,
                   cuisseG=[-44, 24, 0], genouG=38, cuisseD=[28, 18, 0], genouD=56, pied=[42])),
        (.54, pose(LIBRE, bassin=[14, -4, 8], dos=[2], torse=[0, -2, 10], tete=[-16, 2, -8], brasG=[-22, 38, 0], coudeG=48, brasD=[-60, 34, -6], coudeD=52, poing=.3,
                   cuisseG=[-98, 12, 0], genouG=94, piedG=[18], cuisseD=[16, 10, 0], genouD=66, piedD=[46])),
        (.76, pose(LIBRE, bassin=[14, -2, 8], dos=[10], torse=[8, 0, 10], tete=[-12, 0, -10], brasG=[22, 26, 0], coudeG=66, brasD=[-42, 20, -6], coudeD=68, poing=.5,
                   cuisseG=[-92, 9, 0], genouG=102, piedG=[14], cuisseD=[-20, 8, 0], genouD=84, piedD=[38])),
        (1, pose(LIBRE, bassin=[10, 0, 4], dos=[8], torse=[8, 0, 4], tete=[2, 0, -4], brasG=[16, 26, 0], coudeG=62, brasD=[-24, 24, 0], coudeD=58, poing=.4,
                 cuisseG=[-62, 8, 0], genouG=66, piedG=[4], cuisseD=[-14, 8, 0], genouD=52, piedD=[24]))], vent=12)

    # ---------------------------------------------------------------- la course d'encre : couché sur sa vitesse, les bras qui traînent derrière lui comme deux rubans
    f = foulee(140, 372, .22, [(0, -7), (.2, 0), (.5, 0), (.75, 22), (1, 52)],
               [(.29, -250, 210, 82), (.42, -150, 290, 90), (.55, 40, 286, 54), (.69, 190, 226, 4), (.92, 192, 124, -14)], (40, 52))

    def corps(u):
        c, s = math.cos(TAU * (u + .06)), math.sin(TAU * u)
        w = math.cos(2 * TAU * (u - .1))
        return dict(depl=[6 * s, 0, -34 - 20 * w], bassin=[25 + 2 * w, 4 * s, -12 * c], dos=[14 + 2 * w, -2 * s, 7 * c],
                    torse=[13 + 3 * math.cos(2 * TAU * (u - .15)), -3 * s, 14 * math.cos(TAU * (u + .02))],
                    tete=[-40 - 4 * math.cos(2 * TAU * (u - .18)), 2 * s, -9 * math.cos(TAU * (u - .01))], poing=.12, serre=.6, main=[-10 + 12 * s, 0, 0], aile=[18, 62, 8, 30])
    C["Course encre"] = allure(f, lambda k: [74 + 13 * k, 24 + 7 * k, 4 - 8 * k], lambda k: 16 - 10 * k, corps, .1, 1.0), .42, True, 372 / (.22 * .42) * (1.70 / 948)

    # ---------------------------------------------------------------- le rail d'encre : de profil comme sur une planche, un pied devant l'autre, bas sur ses jambes. Le jeu a le miroir.
    # La main de devant est tendue, paume ouverte : l'encre en jaillit, et la fait trembler. L'autre bras garde l'équilibre derrière lui.
    rail = dict(pasG=[6, 150, 68], planteG=[0, -52, 0], pasD=[6, -165, 68], planteD=[0, 74, 0], serre=[0], bassin=[10, 0, -38], tete=[-4, 0, 40], coudeG=8, poingG=0, epauleG=[0, 10], poingD=.15)
    ajout("Rail", 1.1, [
        (0, pose(rail, depl=[0, -8, -178], dos=[12, 0, -4], torse=[10, 2, -5], brasG=[-30, 52, 0], coudeG=30, mainG=[0, 40, 0], brasD=[30, 44, 0], coudeD=50)),
        (.27, pose(rail, depl=[0, 0, -166], dos=[11, 2, -3], torse=[9, 3, -3], brasG=[-34, 56, 0], coudeG=26, mainG=[4, 36, 0], brasD=[24, 40, 0], coudeD=56)),
        (.5, pose(rail, depl=[0, -4, -156], dos=[10, 0, -4], torse=[8, 0, -5], brasG=[-28, 54, 0], coudeG=32, mainG=[-3, 42, 0], brasD=[28, 42, 0], coudeD=48)),
        (.76, pose(rail, depl=[0, -10, -168], dos=[12, -2, -5], torse=[10, -1, -7], brasG=[-32, 50, 0], coudeG=28, mainG=[2, 38, 0], brasD=[34, 48, 0], coudeD=44))], boucle=True, vent=12)

    # ---------------------------------------------------------------- il plane : couché en avant, un genou ramené, les bras en arrière et ouverts, les paumes poussent l'encre vers le bas.
    plane = dict(LIBRE, bassin=[36, 0, 0], dos=[8], torse=[6], tete=[-44], poing=0, main=[18, 0, 0], cuisseG=[-108, 8, 0], genouG=104, piedG=[34], cuisseD=[-42, 8, 0], genouD=92, piedD=[46])
    ajout("Planer", 1.2, [
        (0, pose(plane, depl=[0, 0, 0], brasG=[34, 40, 0], coudeG=16, brasD=[30, 42, 0], coudeD=20)),
        (.25, pose(plane, depl=[4, 0, 10], bassin=[34, 3, 0], brasG=[38, 44, 0], coudeG=12, brasD=[34, 38, 0], coudeD=14, genouD=84)),
        (.5, pose(plane, depl=[0, 0, 2], bassin=[37, 0, 0], brasG=[30, 41, 0], coudeG=20, brasD=[35, 43, 0], coudeD=15, genouG=98)),
        (.75, pose(plane, depl=[-4, 0, 12], bassin=[34, -3, 0], brasG=[35, 37, 0], coudeG=13, brasD=[38, 45, 0], coudeD=12, genouD=98))], boucle=True, vent=10)
    return C


def installer(animations):
    """À appeler après celles du parkour : elles se calculent de la même façon, dans les airs."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
