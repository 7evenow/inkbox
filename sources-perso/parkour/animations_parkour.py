"""Animations du parkour : mêmes poses clés et mêmes réglages que animations.py.

Ici le jeu porte le corps : les poses se dessinent autour de ses pieds, comme s'il flottait, sans sol sous lui.
Le jeu choisit aussi l'instant montré (hauteur restante, angle sur la barre…) : la durée ne compte que pour les boucles
et pour les cheveux et vêtements qui traînent. Il finit de poser les mains pile sur les prises.

Un mur en face est à MUR pixels devant lui. Un poteau est à sa gauche ; le jeu a la version en miroir pour l'autre côté.
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline

from animations import LIBRE, TAU, ajoute, cles, complet, miroir, pose

METRE = 948 / 1.70
MUR = .32 * METRE
# cheville d'un pied posé à plat sur le mur d'en face
SUR_LE_MUR = MUR - 53
FLOTTE = 2000


def a_plat(cote, haut, tangage=-78, dehors=14):
    """Jambe calée, la semelle contre le mur d'en face."""
    return [cote, SUR_LE_MUR, haut], [tangage, dehors, 0], [1]


def jambe_au_mur(c, *a):
    pas, plante, cale = a_plat(*a)
    return {f"pas{c}": pas, f"plante{c}": plante, f"cale{c}": cale}


def pas_sur_le_mur(haut, bas, tenue, recul, cote):
    """Trajet d'une cheville qui court à la verticale : le mur descend sous elle, puis elle remonte en passant en arrière."""
    pts = [(u, SUR_LE_MUR, haut - (haut - bas) * u / tenue, -80 + 26 * (u / tenue) ** 2, cote) for u in np.linspace(0, tenue, 7)]
    libre = 1 - tenue
    pts += [(tenue + .22 * libre, SUR_LE_MUR - recul * .75, bas + 6, -20, cote + 6), (tenue + .5 * libre, SUR_LE_MUR - recul, (haut + bas) / 2 + 20, -6, cote + 10),
            (tenue + .78 * libre, SUR_LE_MUR - recul * .55, haut + 24, -50, cote + 4)]
    pts = np.array(pts)
    c = CubicSpline(np.r_[pts[:, 0], 1], np.vstack([pts[:, 1:], pts[:1, 1:]]), bc_type="periodic")
    return lambda u: np.array(c(u % 1))


def grimpeur(pied, bras, corps, rythme=1.0):
    """Mouvement alterné contre un mur : le bras monte avec la jambe opposée."""
    def fn(u):
        P = complet(pose(**corps(u)))
        for c, d in (("G", 0), ("D", .5)):
            a, h, p, x = pied(u + d)
            P["pas" + c], P["plante" + c], P["cale" + c] = np.array([x, a, h]), np.array([p, 12, 0]), np.array([1.])
            for k, v in bras((u + d + .5) % 1).items():
                P[k + c] = np.atleast_1d(np.array(v, float))
        return P
    return fn


def course_verticale():
    """Il court à la verticale contre un mur, face à lui."""
    pied = pas_sur_le_mur(372, 96, .42, 150, 48)

    def bras(u):
        k = math.cos(TAU * (u - .08))                                # 1 : la main au plus haut
        return {"bras": [-128 - 38 * k, 16 - 4 * k, 0], "coude": [58 - 40 * k], "main": [-34, 0, 0], "poing": [.12], "epaule": [0, 10 * k]}

    def corps(u):
        s, c = math.sin(TAU * u), math.cos(TAU * u)
        return dict(depl=[5 * s, 4, 8 * math.cos(2 * TAU * u)], bassin=[-4, 6 * s, 8 * c], dos=[-3, -3 * s, -4 * c], torse=[-3, -5 * s, -9 * c], tete=[-26, 2 * s, 4 * c], serre=.4)
    return grimpeur(pied, bras, corps)


def grimpe_au_tuyau():
    """Les deux mains sur un tuyau devant lui, l'une après l'autre ; les pieds poussent le mur de chaque côté."""
    pied = pas_sur_le_mur(330, 130, .55, 62, 86)
    avance = .1 * METRE                                              # le mur est derrière le tuyau

    def pied_loin(u):
        a, h, p, x = pied(u)
        return np.array([a + avance, h, p, x])

    def bras(u):
        k = math.cos(TAU * u)
        return {"bras": [-126 - 32 * k, -4, 0], "coude": [70 - 48 * k], "main": [-6, 0, 0], "poing": [.8], "epaule": [6, 12 * k]}

    def corps(u):
        s, c = math.sin(TAU * u), math.cos(TAU * u)
        return dict(depl=[7 * s, 0, 6 * math.cos(2 * TAU * u)], bassin=[6, 8 * s, 9 * c], dos=[4, -5 * s, -5 * c], torse=[2, -8 * s, -12 * c], tete=[-30, 4 * s, 6 * c], serre=.5)
    return grimpeur(pied_loin, bras, corps)


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = suite if callable(suite) else cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ---------------------------------------------------------------- barre
    # 0 : au plus bas, il part vers l'avant ; .25 : devant, au plus haut ; .5 : au plus bas, il revient ; .75 : derrière, au plus haut
    b = pose(LIBRE, bras=[-176, 9, 66], coude=5, poing=.95, epaule=[0, 14], tete=[-8])
    ajout("Barre", 1.4, [(0, pose(b, depl=[0, 10, 0], bassin=[4], dos=[-9], torse=[-11], tete=[-10], cuisseG=[26, 5, 0], genouG=34, cuisseD=[14, 5, 0], genouD=46, pied=[40])),
                         (.12, pose(b, depl=[0, 6, 0], bassin=[-2], dos=[0], torse=[-4], tete=[-6], cuisseG=[-34, 5, 0], genouG=18, cuisseD=[-26, 5, 0], genouD=30, pied=[36])),
                         (.25, pose(b, depl=[0, 0, 0], bassin=[-10], dos=[13], torse=[10], tete=[2], cuisseG=[-92, 7, 0], genouG=34, cuisseD=[-78, 7, 0], genouD=56, pied=[30])),
                         (.38, pose(b, bassin=[-4], dos=[10], torse=[8], tete=[6], cuisseG=[-46, 5, 0], genouG=20, cuisseD=[-38, 5, 0], genouD=26, pied=[36])),
                         (.5, pose(b, depl=[0, -6, 0], bassin=[-2], dos=[6], torse=[4], tete=[4], cuisseG=[-14, 4, 0], genouG=10, cuisseD=[-20, 4, 0], genouD=18, pied=[42])),
                         (.75, pose(b, depl=[0, -4, 0], bassin=[8], dos=[-6], torse=[-10], tete=[-22], cuisseG=[20, 6, 0], genouG=58, cuisseD=[2, 6, 0], genouD=78, pied=[38]))], True, 2.5)

    # ---------------------------------------------------------------- poteau, à sa gauche
    p = pose(LIBRE, depl=[34, 0, 0], bassin=[16, 24, 6], dos=[4, 4, 8], torse=[2, 2, 16], tete=[-14, -18, 10],
             brasG=[-24, 132, 0], coudeG=16, poingG=.9, brasD=[-84, -30, 0], coudeD=26, poingD=.9,
             cuisseG=[-40, 8, 0], genouG=78, piedG=[26], cuisseD=[14, 12, 0], genouD=26, piedD=[42], serre=.3)
    ajout("Poteau", .8, [(0, p), (.25, ajoute(p, cuisseD=[6, 3, 0], genouD=8, cuisseG=[-6, 0, 0], genouG=6, torse=[0, 2, 0])), (.5, ajoute(p, cuisseD=[0, 5, 0], genouD=-6, cuisseG=[4, 2, 0])),
                         (.75, ajoute(p, cuisseD=[-6, 1, 0], genouD=4, cuisseG=[2, -2, 0], genouG=-6, torse=[0, -2, 0]))], True, 7)

    # ---------------------------------------------------------------- course à la verticale, grimpe au tuyau, glisse contre le mur, suspendu
    ajout("Verticale", .36, course_verticale(), True, 3)
    ajout("Gouttiere", .42, grimpe_au_tuyau(), True, 3)
    contre = pose(depl=[0, 14, 0], bassin=[-2, 0, 0], dos=[3], torse=[0, 0, 6], tete=[-8, -4, 40], bras=[-128, 26, 0], coude=66, main=[-44, 0, 0], poing=.05, serre=.5,
                  brasG=[-146, 22, 0], coudeG=40, **jambe_au_mur("G", 82, 236, -74, 20), **jambe_au_mur("D", 92, 128, -58, 22))
    ajout("Contre", .8, [(0, contre), (.25, ajoute(contre, depl=[0, 0, -5], coudeG=3, coudeD=4, tete=[2, 0, 0])), (.5, ajoute(contre, depl=[2, 0, 2], torse=[2, 0, 0])), (.75, ajoute(contre, depl=[0, 0, -3], coudeG=-3, tete=[-1, 0, 2]))], True, 1)
    s = pose(LIBRE, depl=[0, -6, 0], bassin=[-6, 0, 0], dos=[2], torse=[2], tete=[-24, 0, 0], bras=[-152, 8, 40], coude=10, main=[-26, 0, 0], poing=.55, epaule=[0, 16],
             **jambe_au_mur("G", 62, 214, -66, 10), cuisseD=[-14, 6, 0], genouD=38, piedD=[24], serre=.3)
    ajout("Suspendu", 2.4, [(0, s), (.25, ajoute(s, cuisseD=[-6, 0, 0], genouD=6, torse=[2, 1, 0], tete=[2, 2, 6])), (.5, ajoute(s, cuisseD=[2, 0, 0], depl=[0, 0, -5], tete=[0, 0, 2])),
                            (.75, ajoute(s, cuisseD=[8, 0, 0], genouD=-6, torse=[0, -1, 0], tete=[2, -2, -5]))], True)

    # ---------------------------------------------------------------- se hisser : l'instant dépend de la hauteur qu'il reste à monter
    ajout("Hisser", .6, [
        # il bondit vers le rebord, les mains devant
        (0, pose(LIBRE, bassin=[6], dos=[-4], torse=[-6], tete=[-26], bras=[-160, 8, 30], coude=16, main=[-20, 0, 0], poing=.2, cuisseG=[16, 4, 0], genouG=14, piedG=[46], cuisseD=[-78, 6, 0], genouD=92, piedD=[10], epaule=[0, 16])),
        # 1,82 m : il l'attrape, bras tendus, les genoux montent vers le mur
        (.2, pose(LIBRE, bassin=[-4], dos=[4], torse=[2], tete=[-26], bras=[-152, 8, 30], coude=8, main=[-24, 0, 0], poing=.6, cuisseG=[-42, 6, 0], genouG=64, piedG=[-6], cuisseD=[-84, 8, 0], genouD=84, piedD=[-16], epaule=[0, 14])),
        # 1,15 m : il tire, la poitrine arrive au bord, un pied pousse le mur
        (.42, pose(LIBRE, depl=[0, -40, 0], bassin=[8], dos=[8], torse=[6], tete=[-24], bras=[-58, 34, 10], coude=126, main=[-10, 0, 0], poing=.35, cuisseG=[-44, 8, 0], genouG=66, piedG=[-10], cuisseD=[-104, 12, 0], genouD=112, piedD=[-6])),
        # 0,72 m : bras tendus vers le bas, il bascule par-dessus
        (.62, pose(LIBRE, depl=[0, -76, 26], bassin=[34], dos=[12], torse=[8], tete=[-36], bras=[-58, 16, 0], coude=30, main=[-40, 0, 0], poing=.05, cuisseG=[10, 6, 0], genouG=16, piedG=[42], cuisseD=[-122, 18, 0], genouD=124, piedD=[-6])),
        # 0,35 m : un pied est posé dessus
        (.82, pose(LIBRE, caleD=1, depl=[0, 10, 6], bassin=[38], dos=[10], torse=[8], tete=[-34], bras=[-34, 24, 0], coude=34, poing=.2, cuisseG=[18, 4, 0], genouG=48, piedG=[34], pasD=[58, 104, 264], planteD=[-4, 12, 0])),
        # debout, déjà en train de courir
        (1, pose(LIBRE, caleD=1, depl=[0, 0, -36], bassin=[16, 0, 8], dos=[8], torse=[8, 0, -12], tete=[-20, 0, 6], brasD=[-48, 18, -10], brasG=[42, 20, 0], coude=84, poing=.8, cuisseG=[-58, 4, 0], genouG=92, piedG=[14], pasD=[48, -46, 72], planteD=[14, 6, 0]))], vent=4)

    # ---------------------------------------------------------------- obstacles
    # 0 : il décolle ; .3 : la main se pose ; .5 : les jambes passent ; .72 : la main pousse derrière lui ; 1 : il retombe dans sa course
    ajout("Franchir", .62, [
        (0, pose(LIBRE, depl=[0, 0, -26], bassin=[20, 4, -8], dos=[8], torse=[8, 4, 14], tete=[-22, 0, -4], brasD=[-58, 14, 0], coudeD=26, brasG=[30, 26, 0], coudeG=64, poing=.35,
                 cuisseG=[24, 4, 0], genouG=12, piedG=[46], cuisseD=[-70, 6, 0], genouD=84, piedD=[14])),
        (.3, pose(LIBRE, depl=[-14, 0, -12], bassin=[30, -18, -14], dos=[10, -6, 0], torse=[8, -8, 4], tete=[-32, 14, 4], brasD=[-54, 22, 0], coudeD=8, poingD=0, mainD=[-30, 0, 0], brasG=[-34, 66, 0], coudeG=44, poingG=.3,
                  cuisseG=[-98, 26, 0], genouG=98, cuisseD=[-112, 12, 0], genouD=112, pied=[24])),
        (.5, pose(LIBRE, depl=[-20, 0, -30], bassin=[14, -34, -16], dos=[8, -8, 0], torse=[8, -10, -4], tete=[-22, 28, 8], brasD=[-6, 26, 0], coudeD=6, poingD=0, mainD=[-34, 0, 0], brasG=[-30, 92, 0], coudeG=36, poingG=.2,
                  cuisseG=[-104, 20, 0], genouG=28, cuisseD=[-96, 4, 0], genouD=60, pied=[26])),
        (.72, pose(LIBRE, depl=[-8, 0, -14], bassin=[2, -14, -4], dos=[8, -2, 0], torse=[8, -2, 0], tete=[-6, 10, 2], brasD=[38, 26, 0], coudeD=20, poingD=.1, brasG=[-62, 48, 0], coudeG=48, poingG=.4,
                   cuisseG=[-84, 8, 0], genouG=26, piedG=[-2], cuisseD=[-48, 6, 0], genouD=78, piedD=[22])),
        (1, pose(LIBRE, depl=[0, 0, -30], bassin=[14, 0, 8], dos=[8], torse=[8, 0, -10], tete=[-18, 0, 4], brasG=[-26, 18, 0], brasD=[34, 18, 0], coude=70, poing=.8,
                 cuisseG=[-46, 4, 0], genouG=22, piedG=[-8], cuisseD=[6, 4, 0], genouD=92, piedD=[30]))], vent=6)

    # deux mains : 0 il pousse du pied, .22 il plonge, .42 les mains se posent, .6 les genoux passent entre les bras, 1 il ressort en l'air
    # Relevé sur un vrai saut de chat (capture de parkour, Apache 2.0) : le bassin passe plus haut que les épaules, les jambes traînent puis se groupent d'un coup sous la poitrine, et le buste se redresse en dernier.
    ajout("Plongeon", .62, [
        (0, pose(LIBRE, depl=[0, 0, -30], bassin=[36], dos=[12], torse=[10], tete=[-34], bras=[-70, 14, 0], coude=44, poing=.3, cuisseG=[14, 4, 0], genouG=10, piedG=[50], cuisseD=[-66, 4, 0], genouD=70, piedD=[20])),
        (.22, pose(LIBRE, depl=[0, 24, 16], bassin=[70], dos=[8], torse=[6], tete=[-52], bras=[-128, 12, 0], coude=16, poing=.05, main=[-14, 0, 0], cuisseG=[4, 6, 0], genouG=58, cuisseD=[-22, 8, 0], genouD=66, pied=[48])),
        (.42, pose(LIBRE, depl=[0, 14, 6], bassin=[84], dos=[10], torse=[8], tete=[-58], bras=[-98, 12, 0], coude=8, poing=0, main=[-62, 0, 0], cuisseG=[-46, 12, 0], genouG=82, cuisseD=[-58, 12, 0], genouD=96, pied=[34])),
        (.6, pose(LIBRE, depl=[0, 0, 10], bassin=[68], dos=[18], torse=[14], tete=[-52], bras=[-52, 16, 0], coude=6, poing=0, main=[-50, 0, 0], cuisseG=[-116, 12, 0], genouG=128, cuisseD=[-122, 12, 0], genouD=134, pied=[16])),
        (.78, pose(LIBRE, depl=[0, 0, 0], bassin=[34], dos=[16], torse=[12], tete=[-36], brasG=[-4, 30, 0], brasD=[4, 28, 0], coude=40, poing=.2, cuisseG=[-116, 10, 0], genouG=96, cuisseD=[-104, 10, 0], genouD=112, pied=[14])),
        (1, pose(LIBRE, bassin=[12], dos=[6], torse=[4], tete=[-14], brasG=[-44, 28, 0], brasD=[26, 30, 0], coude=62, poing=.4, cuisseG=[-88, 8, 0], genouG=46, piedG=[4], cuisseD=[-46, 8, 0], genouD=82, piedD=[26]))], vent=7)

    # bondir dessus : 0 il pousse du pied, .45 la main et le genou montent, .74 le pied est posé dessus, 1 il court
    ajout("Monter", .5, [
        (0, pose(LIBRE, depl=[0, 0, -26], bassin=[20, 0, 8], dos=[8], torse=[8, 0, -10], tete=[-22, 0, 4], brasG=[-50, 14, 0], coudeG=40, brasD=[36, 20, 0], coudeD=76, poing=.4, cuisseG=[24, 4, 0], genouG=12, piedG=[48], cuisseD=[-66, 5, 0], genouD=88, piedD=[8])),
        (.45, pose(LIBRE, depl=[0, 0, 6], bassin=[32, 4, 4], dos=[12], torse=[10, 0, -8], tete=[-30, 0, 2], brasG=[-62, 20, 0], coudeG=16, mainG=[-40, 0, 0], poingG=0, brasD=[20, 40, 0], coudeD=60, poingD=.4,
                   cuisseG=[4, 6, 0], genouG=62, piedG=[34], cuisseD=[-126, 10, 0], genouD=116, piedD=[-12])),
        (.74, pose(LIBRE, caleD=1, depl=[0, 6, -64], bassin=[38, 0, 0], dos=[12], torse=[10], tete=[-34], brasG=[-20, 30, 0], coudeG=36, brasD=[6, 36, 0], coudeD=60, poing=.4, cuisseG=[-20, 6, 0], genouG=96, piedG=[30], pasD=[54, 64, 74], planteD=[-4, 8, 0])),
        (1, pose(LIBRE, caleD=1, depl=[0, 0, -34], bassin=[18, 0, 8], dos=[8], torse=[8, 0, -12], tete=[-20, 0, 6], brasD=[-48, 18, -10], brasG=[42, 20, 0], coude=84, poing=.8, cuisseG=[-60, 4, 0], genouG=94, piedG=[14], pasD=[48, -52, 74], planteD=[16, 6, 0]))], vent=6)

    # ---------------------------------------------------------------- appui sur un mur : il est derrière lui
    ajout("Rebond", .5, [
        (0, pose(LIBRE, depl=[0, -20, -20], bassin=[34, 0, 6], dos=[12], torse=[8, 0, -8], tete=[-34], bras=[34, 26, 0], coude=52, poing=.5, cuisseD=[-22, 8, 0], genouD=96, piedD=[4], cuisseG=[-98, 12, 0], genouG=108, piedG=[10])),
        (.24, pose(LIBRE, depl=[0, 0, 0], bassin=[24, 0, 4], dos=[0], torse=[-6, 0, -6], tete=[-22], brasG=[-138, 18, 0], coudeG=26, brasD=[-96, 34, 0], coudeD=40, poing=.4, cuisseD=[34, 5, 0], genouD=8, piedD=[48], cuisseG=[-106, 8, 0], genouG=96, piedG=[12])),
        (.6, pose(LIBRE, bassin=[12, 0, 2], dos=[-2], torse=[-6, 0, -8], tete=[-14], brasG=[-112, 44, 0], coudeG=28, brasD=[-34, 74, 0], coudeD=34, poing=.25, cuisseD=[20, 6, 0], genouD=52, piedD=[42], cuisseG=[-84, 8, 0], genouG=74, piedG=[16])),
        (1, pose(LIBRE, bassin=[6], dos=[4], torse=[2, 0, -4], tete=[-6], brasG=[-56, 74, 0], brasD=[-20, 86, 0], coude=30, poing=.2, cuisseG=[-62, 8, 0], genouG=52, piedG=[10], cuisseD=[-16, 8, 0], genouD=60, piedD=[28]))], vent=6)

    # ---------------------------------------------------------------- lancé en l'air : 0 il monte, .5 au sommet, 1 il retombe
    ajout("Envol", .9, [
        (0, pose(LIBRE, bassin=[14], dos=[-8], torse=[-12], tete=[-14], brasG=[-146, 20, 0], brasD=[-128, 28, 0], coude=16, poing=.2, cuisseG=[26, 6, 0], genouG=34, cuisseD=[10, 6, 0], genouD=58, pied=[46])),
        (.3, pose(LIBRE, bassin=[18], dos=[-4], torse=[-8], tete=[-18], brasG=[-108, 52, 0], brasD=[-92, 60, 0], coude=20, poing=.1, cuisseG=[-22, 8, 0], genouG=70, cuisseD=[8, 8, 0], genouD=66, pied=[40])),
        (.55, pose(LIBRE, bassin=[14], dos=[6], torse=[2], tete=[-14], brasG=[-66, 78, 0], brasD=[-48, 84, 0], coude=24, poing=.1, cuisseG=[-92, 10, 0], genouG=88, piedG=[14], cuisseD=[-30, 8, 0], genouD=86, piedD=[32])),
        (1, pose(LIBRE, bassin=[4], dos=[8], torse=[6], tete=[4], brasG=[-30, 104, 0], brasD=[-26, 98, 0], coude=26, poing=.05, cuisseG=[-52, 8, 0], genouG=34, piedG=[-4], cuisseD=[-20, 8, 0], genouD=34, piedD=[14]))], vent=5)
    # ---------------------------------------------------------------- lâché d'une barre ou d'un poteau : 0 les jambes ont fouetté devant, .5 il se groupe, 1 il cherche la prise suivante
    ajout("Lache", .8, [
        (0, pose(LIBRE, bassin=[-6], dos=[-6], torse=[-14], tete=[-4], brasG=[-152, 26, 30], brasD=[-140, 32, 30], coude=18, poing=.15, cuisseG=[-46, 7, 0], genouG=22, cuisseD=[-30, 7, 0], genouD=44, pied=[38])),
        (.35, pose(LIBRE, bassin=[10], dos=[4], torse=[-4], tete=[-12], brasG=[-128, 40, 20], brasD=[-112, 48, 20], coude=26, poing=.1, cuisseG=[-88, 9, 0], genouG=82, piedG=[20], cuisseD=[-58, 9, 0], genouD=96, piedD=[34])),
        (.65, pose(LIBRE, bassin=[18], dos=[0], torse=[-6], tete=[-20], brasG=[-134, 24, 30], brasD=[-126, 28, 30], coude=20, poing=.05, cuisseG=[-40, 8, 0], genouG=74, cuisseD=[-6, 8, 0], genouD=78, pied=[38])),
        (1, pose(LIBRE, bassin=[14], dos=[2], torse=[0], tete=[-16], brasG=[-118, 40, 10], brasD=[-104, 48, 10], coude=24, poing=.05, cuisseG=[-46, 8, 0], genouG=48, cuisseD=[-6, 8, 0], genouD=58, pied=[24]))], vent=6)
    return C


def dans_les_airs(calculer):
    """Le calcul habituel pose le corps au sol. Ceux d'ici se calculent loin au-dessus, puis reviennent à leur place."""
    def calcul(corps, clip):
        fn, duree, boucle, vent = clip
        if not getattr(fn, "porte", False):
            return calculer(corps, clip)
        haut = np.array([0, 0, FLOTTE])

        def monte(u):
            P = fn(u)
            return P | {k: P[k] + haut for k in ("depl", "pasG", "pasD")}
        return [(L, base - haut) for L, base in calculer(corps, (monte, duree, boucle, vent))]
    return calcul


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
    animations.calculer = dans_les_airs(animations.calculer)


__all__ = ["installer", "miroir"]
