"""Les gestes du deuxième perso quand ses explosions la déplacent. Dans les airs, ses bras poussent toujours : jamais en croix.

Réglages des poses : voir animations.py. Bras : négatif devant ou en l'air, positif derrière. Cuisse : négatif, le genou monte.
Le bassin tourne tout le corps : [bascule en avant, sur le côté, tour sur elle-même], jusqu'à un tour complet et plus.

Rien ne s'arrête sur une pose : une courbe passe par les poses clés sans y ralentir, et le corps suit en vague. Ses hanches partent,
puis sa poitrine et ses cuisses, puis ses genoux et sa tête, et ses mains et ses pieds arrivent après.
"""
import numpy as np
from animations import LIBRE, NEUTRE, cles, complet, miroir, pose
from scipy.interpolate import CubicHermiteSpline

C = {}
# Le retard de chaque partie du corps sur ses hanches, en secondes.
VAGUE = {"depl": 0, "bassin": 0, "dos": .012, "torse": .024, "epaule": .028, "bras": .036, "coude": .056, "main": .078, "poing": .078, "tete": .05,
         "cuisse": .018, "genou": .042, "pied": .068}


def pentes(t, y):
    """À quelle vitesse passer par chaque pose : jamais à l'arrêt, sans s'emballer non plus."""
    h, s = np.diff(t), np.diff(y, axis=0) / np.diff(t)[:, None]
    m = np.zeros_like(y)
    for i in range(1, len(t) - 1):
        moyenne = (h[i - 1] * s[i] + h[i] * s[i - 1]) / (h[i - 1] + h[i])
        moindre = np.minimum(abs(s[i - 1]), abs(s[i]))
        meme = s[i - 1] * s[i] > 0
        m[i] = np.where(meme, np.clip(moyenne, -2.4 * moindre, 2.4 * moindre), np.clip(.4 * moyenne, -.6 * moindre, .6 * moindre))
    return m


def souple(suite, boucle, duree, vague=1.0):
    """Une courbe par les poses clés. `vague` : à 1, le corps suit ses hanches avec les retards de VAGUE ; à 0, tout arrive ensemble."""
    t = np.array([u for u, _ in suite], float)
    P = [complet(p) for _, p in suite]
    f = {}
    for k in NEUTRE:
        y = np.array([p[k] for p in P])
        if boucle:
            autour = np.r_[t[-2:] - 1, t, t[:3] + 1]
            y = np.vstack([y[-2:], y, y[:3]])
            f[k] = CubicHermiteSpline(autour, y, pentes(autour, y))
        else:
            m = pentes(t, y)
            m[0] = .5 * (y[1] - y[0]) / (t[1] - t[0])                # elle est déjà en mouvement quand le geste commence
            f[k] = CubicHermiteSpline(t, y, m)

    def fn(u):
        r = {}
        for k, g in f.items():
            v = u - vague * VAGUE.get(k.rstrip("GD") if k[-1] in "GD" else k, 0) / duree
            r[k] = np.array(g(v % 1 if boucle else min(1, max(0, v))))
        return r
    return fn


def ajout(nom, duree, suite, boucle=False, vent=0, vague=1.0):
    C[nom] = souple(suite, boucle, duree, vague), duree, boucle, vent


def P(*bases, **r):
    return pose(LIBRE, *bases, **r)


def tour(p, bascule=0, cote=0, lacet=0):
    """La même pose, tout le corps tourné de ces angles en plus."""
    return pose(p, bassin=list(complet(p)["bassin"] + [bascule, cote, lacet]))


# La fin de ses vols, comme à la réception d'un vrai saut : un pied touche presque sous elle, le genou déjà souple, l'autre jambe suit, et la course la reprend dans la même foulée.
ARRIVE = P(bassin=[10, 0, 0], dos=[7], torse=[7, 0, -4], tete=[-6, 0, 2], brasG=[22, 16, 0], coudeG=46, brasD=[-14, 16, 0], coudeD=62, main=[-8, 0, 0], poing=.25,
           cuisseG=[-46, 5, 0], genouG=30, piedG=[-4], cuisseD=[-2, 6, 0], genouD=70, piedD=[26])
# Juste avant : sa jambe gauche descend chercher le bord, genou plié, l'autre traîne derrière elle, et ses bras retombent.
CHERCHE = P(bassin=[8, 0, 0], dos=[9], torse=[9, 0, 5], tete=[-4, 0, -4], brasG=[30, 22, 0], coudeG=36, brasD=[-20, 20, 0], coudeD=56, main=[-12, 0, 0], poing=.2,
            cuisseG=[-70, 6, 0], genouG=58, piedG=[2], cuisseD=[-14, 8, 0], genouD=78, piedD=[30])
# La fin d'un élan sans but : elle retombe, ramassée, prête à chercher le sol.
RETOMBE = P(bassin=[8, 0, 4], dos=[8], torse=[8, 0, 4], tete=[2, 0, -4], brasG=[24, 26, 0], coudeG=54, brasD=[8, 26, 0], coudeD=50, poing=.35,
            cuisseG=[-72, 8, 0], genouG=84, piedG=[12], cuisseD=[-42, 8, 0], genouD=84, piedD=[28])
# Elle retombe de haut : l'air lui remonte les bras, et ses jambes descendent chercher le sol.
RETOMBE_LOIN = P(bassin=[18, 0, 6], dos=[8, 0, -2], torse=[5, 0, -6], tete=[2, 0, 0], brasG=[30, 30, 0], brasD=[46, 28, 0], coudeG=46, coudeD=34, main=[-24, 0, 0], poing=.12,
                 cuisseG=[-80, 10, 0], genouG=58, piedG=[12], cuisseD=[-32, 11, 0], genouD=38, piedD=[34])


# Ramassée sur ses deux paumes, au ras du sol, juste avant que l'explosion la lance.
RAMASSEE = P(bassin=[30, 8, 10], dos=[16, -3, -5], torse=[16, -4, -9], tete=[-34, 0, 8], brasG=[36, 18, 0], brasD=[32, 22, 0], coude=62, main=[-44, 0, 0], poing=.05,
             cuisseG=[-100, 13, 0], genouG=112, cuisseD=[-66, 14, 0], genouD=106, pied=[14])
# L'explosion la frappe : comme au départ d'un vrai salto, tout son corps s'allonge, jambes presque droites, le dos à peine creusé, les paumes encore derrière elle.
LANCEE = P(bassin=[46, 6, 8], dos=[-3, -2, -4], torse=[-6, -3, -8], tete=[-28, 0, 6], brasG=[58, 16, 0], brasD=[52, 20, 0], coude=6, main=[-74, 0, 0], poing=0, epaule=[-16, 2],
           cuisseG=[-22, 8, 0], genouG=22, piedG=[46], cuisseD=[8, 9, 0], genouD=12, piedD=[56])


def vols():
    """Ses vols : à 0 elle est ramassée sur ses paumes, l'explosion la frappe avant .1, et à 1 son pied gauche touche le bord. Le jeu a les miroirs.
    Relevés sur de vrais saltos et de vrais sauts (MOUVEMENT.md) : le corps part allongé, se groupe au milieu, les genoux à 120° et le dos rond, puis s'ouvre avant de toucher. Jamais le dos creusé, ni les talons aux fesses derrière elle.
    'Bond', 'Culbute', 'Toupie' et 'Virage' ont les mêmes moments : le jeu les mélange. C'est lui, aussi, qui la couche dans ses virages et sur sa pente."""
    # De loin, elle fait un tour entier en deux explosions. La première la fait basculer par-dessus elle-même : allongée, puis pliée, jusqu'à finir groupée la tête en bas, comme un ressort, face à ce qu'elle quitte.
    ajout("Renversee", .8, [
        (0, RAMASSEE),
        (.08, tour(LANCEE, 14)),
        (.2, P(bassin=[98, 8, 6], dos=[10, -3, -4], torse=[10, -4, -8], tete=[-14, -3, 6], brasG=[34, 24, 0], brasD=[18, 28, 0], coudeG=24, coudeD=36, main=[-40, 0, 0], poing=.1, cuisseG=[-62, 10, 0], genouG=48, piedG=[42], cuisseD=[-26, 11, 0], genouD=30, piedD=[54])),
        (.36, P(bassin=[138, 9, 6], dos=[20, -3, -4], torse=[18, -4, -8], tete=[2, -3, 6], brasG=[-24, 22, 0], coudeG=52, brasD=[-4, 26, 0], coudeD=50, main=[-10, 0, 0], poing=.15, cuisseG=[-108, 11, 0], genouG=98, piedG=[30], cuisseD=[-74, 12, 0], genouD=76, piedD=[44])),
        (.5, P(bassin=[168, 9, 5], dos=[24, -3, -4], torse=[22, -4, -7], tete=[2, -3, 6], brasG=[-46, 20, 0], coudeG=70, brasD=[-38, 22, 0], coudeD=70, main=[20, 0, 0], poing=.1, cuisseG=[-124, 11, 0], genouG=116, piedG=[24], cuisseD=[-104, 12, 0], genouD=104, piedD=[32])),
        (1, P(bassin=[204, 8, 4], dos=[18], torse=[16], tete=[-14], bras=[-56, 20, 0], coude=88, main=[50, 0, 0], poing=.05, cuisseG=[-120, 12, 0], genouG=120, cuisseD=[-106, 13, 0], genouD=114, pied=[24]))], vent=8)

    # La seconde, tête en bas : ses deux paumes vers ce qu'elle quitte, le souffle la détend d'un coup, ses jambes passent par-dessus, et elle se plie pour chercher le bord.
    ajout("Relancee", .8, [
        (0, P(bassin=[182, 8, 4], dos=[16, -3, -3], torse=[16, -4, -6], tete=[-18, -3, 5], brasG=[-60, 18, 0], brasD=[-54, 20, 0], coude=92, main=[60, 0, 0], poing=0, cuisseG=[-116, 12, 0], genouG=118, cuisseD=[-98, 13, 0], genouD=112, pied=[24])),
        (.055, P(bassin=[190, 8, 2], dos=[18, -3, -2], torse=[18, -4, -5], tete=[-20, -3, 5], brasG=[-64, 18, 0], brasD=[-58, 20, 0], coude=102, main=[64, 0, 0], poing=0, cuisseG=[-122, 12, 0], genouG=122, cuisseD=[-106, 13, 0], genouD=118, pied=[22])),
        (.08, P(bassin=[204, 8, 0], dos=[4, 0, 0], torse=[2, 0, 0], tete=[-14, 0, 4], brasG=[-92, 14, 0], brasD=[-86, 16, 0], coude=6, main=[76, 0, 0], poing=0, epaule=[14, 0], cuisseG=[-52, 9, 0], genouG=40, piedG=[44], cuisseD=[-24, 10, 0], genouD=24, piedD=[54])),
        (.2, P(bassin=[260, 10, -4], dos=[8, 3, 3], torse=[8, 3, 6], tete=[-4, 3, 0], brasG=[-74, 20, 0], brasD=[-56, 22, 0], coudeG=30, coudeD=40, main=[40, 0, 0], poing=.08, epaule=[6, 0], cuisseG=[-72, 9, 0], genouG=54, piedG=[38], cuisseD=[-34, 10, 0], genouD=38, piedD=[52])),
        (.5, P(bassin=[346, 8, 6], dos=[18, -2, -4], torse=[16, -3, -7], tete=[0, -3, 4], brasG=[-22, 22, 0], coudeG=62, brasD=[-46, 20, 0], coudeD=66, main=[0, 0, 0], poing=.2, cuisseG=[-116, 10, 0], genouG=106, piedG=[20], cuisseD=[-82, 11, 0], genouD=96, piedD=[34])),
        (.67, P(bassin=[364, 4, 3], dos=[13], torse=[12], tete=[-4, -2, -2], brasG=[14, 24, 0], brasD=[-32, 20, 0], coudeG=46, coudeD=58, main=[-10, 0, 0], poing=.2, cuisseG=[-98, 8, 0], genouG=88, piedG=[10], cuisseD=[-46, 9, 0], genouD=90, piedD=[32])),
        (.83, tour(CHERCHE, 360)),
        (1, tour(ARRIVE, 360))], vent=6)

    # Le salto : elle part allongée, ramène ses genoux et ses mains vers eux, le dos rond, puis s'ouvre pour chercher le bord. Le tour, c'est le jeu qui le donne, d'un seul élan.
    ajout("Culbute", .8, [
        (0, RAMASSEE),
        (.08, LANCEE),
        (.2, P(bassin=[36, 6, 5], dos=[18, -2, -3], torse=[17, -3, -6], tete=[14, -2, 4], brasG=[-34, 18, 0], coudeG=48, brasD=[-18, 22, 0], coudeD=44, main=[-6, 0, 0], poing=.2, cuisseG=[-98, 8, 0], genouG=90, piedG=[32], cuisseD=[-72, 9, 0], genouD=72, piedD=[42])),
        (.36, P(bassin=[28, 6, 4], dos=[27, -2, -3], torse=[25, -3, -5], tete=[22, -2, 4], brasG=[-54, 14, 0], coudeG=70, brasD=[-48, 16, 0], coudeD=66, main=[8, 0, 0], poing=.45, cuisseG=[-128, 9, 0], genouG=124, piedG=[22], cuisseD=[-116, 11, 0], genouD=118, piedD=[28])),
        (.5, P(bassin=[22, 5, 4], dos=[23, -2, -3], torse=[21, -3, -5], tete=[12, -2, 3], brasG=[-44, 16, 0], coudeG=66, brasD=[-46, 16, 0], coudeD=68, main=[4, 0, 0], poing=.4, cuisseG=[-122, 9, 0], genouG=116, piedG=[20], cuisseD=[-100, 10, 0], genouD=110, piedD=[30])),
        (.67, P(bassin=[13, 3, 3], dos=[14, -1, 0], torse=[13, -1, 0], tete=[0, -2, -2], brasG=[4, 24, 0], brasD=[-34, 20, 0], coudeG=48, coudeD=60, main=[-10, 0, 0], poing=.25, cuisseG=[-98, 7, 0], genouG=88, piedG=[10], cuisseD=[-52, 9, 0], genouD=94, piedD=[32])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # La vrille : allongée sur sa route comme une balle, les jambes serrées, un bras contre la poitrine et l'autre le long du corps, comme tous ceux qui vrillent. Le jeu la fait rouler autour de sa route.
    ajout("Toupie", .8, [
        (0, RAMASSEE),
        (.08, tour(LANCEE, 16)),
        (.2, P(bassin=[76, 4, 14], dos=[0, -2, -8], torse=[-2, -3, -16], tete=[-30, 0, 10], brasG=[-34, 6, -20], coudeG=96, mainG=[0, 0, 0], brasD=[30, 12, 0], coudeD=14, mainD=[-50, 0, 0], poing=.3, cuisseG=[-14, 5, 0], genouG=20, piedG=[54], cuisseD=[4, 5, 0], genouD=10, piedD=[60])),
        (.36, P(bassin=[68, 4, 10], dos=[2, -2, -6], torse=[0, -3, -12], tete=[-26, 0, 8], brasG=[-38, 6, -22], coudeG=102, brasD=[24, 12, 0], coudeD=26, mainD=[-40, 0, 0], poing=.35, cuisseG=[-26, 5, 0], genouG=34, piedG=[50], cuisseD=[0, 6, 0], genouD=20, piedD=[58])),
        (.5, P(bassin=[48, 4, 8], dos=[8, -2, -4], torse=[6, -2, -8], tete=[-20, 0, 6], brasG=[-24, 14, -10], coudeG=80, brasD=[6, 16, 0], coudeD=42, main=[-16, 0, 0], poing=.3, cuisseG=[-70, 7, 0], genouG=72, piedG=[34], cuisseD=[-16, 8, 0], genouD=48, piedD=[50])),
        (.67, P(bassin=[20, 3, 4], dos=[11, -1, 0], torse=[10, -1, 0], tete=[-10, -2, -2], brasG=[8, 22, 0], brasD=[-22, 20, 0], coudeG=50, coudeD=56, main=[-12, 0, 0], poing=.22, cuisseG=[-94, 7, 0], genouG=88, piedG=[12], cuisseD=[-28, 9, 0], genouD=82, piedD=[36])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # Un vol court : la même poussée, et déjà le genou qui passe devant, comme au-dessus d'un obstacle : une grande foulée, la jambe d'appui longue derrière elle.
    ajout("Bond", .45, [
        (0, P(RAMASSEE, bassin=[24, 0, 4], cuisseG=[-86, 8, 0], cuisseD=[-50, 9, 0], genouD=88)),
        (.08, tour(LANCEE, -6)),
        (.2, P(bassin=[36, 6, 9], dos=[2, -2, -5], torse=[1, -3, -10], tete=[-26, -3, 5], brasG=[44, 20, 0], brasD=[20, 22, 0], coudeG=26, coudeD=46, main=[-34, 0, 0], poing=.2, epaule=[-8, 2], cuisseG=[-70, 8, 0], genouG=72, piedG=[28], cuisseD=[12, 9, 0], genouD=24, piedD=[56])),
        (.5, P(bassin=[24, 5, 7], dos=[7, -2, -3], torse=[6, -3, -8], tete=[-18, -3, 4], brasG=[36, 22, 0], brasD=[-30, 18, 0], coudeG=38, coudeD=58, main=[-18, 0, 0], poing=.25, epaule=[-4, 2], cuisseG=[-94, 8, 0], genouG=78, piedG=[14], cuisseD=[8, 9, 0], genouD=46, piedD=[48])),
        (.67, P(bassin=[14, 3, 3], dos=[9], torse=[9, -1, 0], tete=[-10, 0, -2], brasG=[32, 22, 0], brasD=[-28, 20, 0], coudeG=36, coudeD=58, main=[-14, 0, 0], poing=.22, cuisseG=[-86, 7, 0], genouG=66, piedG=[8], cuisseD=[-2, 9, 0], genouD=68, piedD=[38])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # Elle change de route, vers sa gauche : sa main droite se tend vers l'explosion et pousse, l'autre reste contre elle. Ses hanches virent, ses jambes traînent au dehors, puis se balancent sous elle.
    ajout("Virage", .8, [
        (0, P(bassin=[36, -16, -8], dos=[12, -5, -4], torse=[10, -6, -12], tete=[-28, 10, 26], brasD=[18, 44, 0], coudeD=92, mainD=[-46, 12, 0], poingD=0, epauleD=[-8, 4], brasG=[-34, 10, 0], coudeG=84, poingG=.45, cuisseG=[-92, 14, 0], genouG=106, cuisseD=[-72, 2, 0], genouD=100, pied=[22])),
        (.055, P(bassin=[37, -20, -12], dos=[13, -6, -5], torse=[11, -8, -15], tete=[-28, 12, 30], brasD=[16, 48, 0], coudeD=100, mainD=[-46, 14, 0], poingD=0, epauleD=[-10, 6], brasG=[-38, 10, 0], coudeG=90, poingG=.55, cuisseG=[-100, 15, 0], genouG=112, cuisseD=[-82, 0, 0], genouD=108, pied=[22])),
        (.08, P(bassin=[44, 8, -16], dos=[0, 0, -3], torse=[-4, 3, -8], tete=[-26, -4, 28], brasD=[44, 48, 0], coudeD=6, mainD=[-70, 14, 0], poingD=0, epauleD=[-16, 4], brasG=[-30, 12, 0], coudeG=90, poingG=.55, cuisseG=[-54, 6, 0], genouG=66, piedG=[38], cuisseD=[6, 16, 0], genouD=14, piedD=[56])),
        (.2, P(bassin=[46, 14, 0], dos=[2, 2, 4], torse=[0, 3, 10], tete=[-28, -6, 12], brasD=[46, 38, 0], coudeD=10, mainD=[-60, 0, 0], poingD=.05, epauleD=[-14, 3], brasG=[-22, 16, 0], coudeG=78, poingG=.4, cuisseG=[-78, 7, 0], genouG=88, piedG=[30], cuisseD=[8, 18, 0], genouD=20, piedD=[56])),
        (.5, P(bassin=[34, 6, 7], dos=[7, 0, 4], torse=[6, -2, 9], tete=[-22, 3, 0], brasD=[34, 28, 0], coudeD=30, mainD=[-40, 0, 0], poingD=.15, epauleD=[-8, 2], brasG=[-6, 20, 0], coudeG=60, mainG=[-14, 0, 0], poingG=.3, cuisseG=[-98, 8, 0], genouG=94, piedG=[20], cuisseD=[2, 14, 0], genouD=44, piedD=[50])),
        (.67, P(bassin=[18, 0, 5], dos=[10, 0, 2], torse=[9, 0, 7], tete=[-12, 0, -5], brasD=[12, 24, 0], coudeD=46, brasG=[14, 22, 0], coudeG=46, main=[-16, 0, 0], poing=.22, cuisseG=[-94, 7, 0], genouG=84, piedG=[10], cuisseD=[-18, 10, 0], genouD=78, piedD=[38])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # Elle repart en arrière, encore face à l'explosion : les deux mains tendues vers elle, le souffle la plie et l'emporte à reculons. Le jeu la retourne pendant qu'elle est ramassée.
    ajout("Volte", .9, [
        (0, P(bassin=[6], dos=[12], torse=[12], tete=[-6], bras=[-40, 16, 0], coude=104, main=[54, 0, 0], poing=0, cuisseG=[-70, 8, 0], genouG=86, cuisseD=[-42, 9, 0], genouD=72, pied=[4])),
        (.08, P(bassin=[-12], dos=[20], torse=[22], tete=[4], bras=[-82, 13, 0], coude=8, main=[74, 0, 0], poing=0, epaule=[14, 0], cuisseG=[-66, 8, 0], genouG=36, cuisseD=[-42, 9, 0], genouD=30, pied=[34])),
        (.2, P(bassin=[-14, 0, 6], dos=[22], torse=[22, 0, 8], tete=[4, 0, 12], brasG=[-62, 16, 0], brasD=[-70, 14, 0], coudeG=40, coudeD=28, main=[42, 0, 0], poing=.1, epaule=[8, 0], cuisseG=[-94, 8, 0], genouG=74, cuisseD=[-66, 9, 0], genouD=66, pied=[32])),
        (.44, P(bassin=[8, 0, 9], dos=[22], torse=[20, 0, 20], tete=[2, 0, 30], brasG=[-22, 14, 0], coudeG=88, brasD=[-40, 10, 0], coudeD=94, poing=.4, cuisseG=[-116, 8, 0], genouG=118, cuisseD=[-94, 9, 0], genouD=112, pied=[24])),
        (.66, P(bassin=[16, 0, 6], dos=[12], torse=[11, 0, 10], tete=[-8, 0, 0], brasG=[14, 22, 0], coudeG=50, brasD=[-20, 20, 0], coudeD=62, main=[-12, 0, 0], poing=.25, cuisseG=[-98, 7, 0], genouG=90, piedG=[10], cuisseD=[-44, 9, 0], genouD=94, piedD=[34])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=6)


def rebonds():
    """Ses rebonds : elle plonge vers le bord jusqu'à .2, ses mains le tiennent jusqu'à .34, et l'explosion la relance de là. Son élan la fait passer par-dessus elles, et elle finit ce tour-là, pas un de plus."""
    # Le salto de mains : tassée sur ses deux mains, la tête en bas, puis ses pieds partent les premiers.
    ajout("Saut de mains", 1.0, [
        (0, P(bassin=[18], dos=[4], torse=[2], tete=[-12], bras=[-96, 18, 0], coude=52, main=[10, 0, 0], poing=.1, cuisseG=[-52, 8, 0], genouG=70, cuisseD=[-20, 8, 0], genouD=60, pied=[24])),
        (.11, P(bassin=[84], dos=[-6], torse=[-8], tete=[-34], bras=[-150, 13, 0], coude=14, main=[-30, 0, 0], poing=0, cuisseG=[-24, 7, 0], genouG=60, cuisseD=[16, 7, 0], genouD=38, pied=[48])),
        (.2, P(bassin=[138], dos=[6], torse=[2], tete=[-26], bras=[-166, 13, 0], coude=26, main=[-62, 0, 0], poing=0, epaule=[0, 8], cuisseG=[-58, 8, 0], genouG=88, cuisseD=[-8, 8, 0], genouD=60, pied=[42])),
        (.33, P(bassin=[176], dos=[20], torse=[12], tete=[-8], bras=[-150, 16, 0], coude=88, main=[-50, 0, 0], poing=0, epaule=[0, 10], cuisseG=[-112, 9, 0], genouG=126, cuisseD=[-100, 10, 0], genouD=124, pied=[18])),
        (.4, P(bassin=[214], dos=[-10], torse=[-16], tete=[-26], brasG=[-178, 11, 0], brasD=[-172, 13, 0], coude=2, main=[-72, 0, 0], poing=0, epaule=[0, 16], cuisseG=[2, 5, 0], genouG=6, cuisseD=[14, 5, 0], genouD=20, pied=[60])),
        (.53, P(bassin=[276, 0, 10], dos=[-12], torse=[-16, 0, 8], tete=[-24, 0, 4], brasG=[-150, 24, 0], brasD=[-128, 26, 0], coudeG=22, coudeD=40, main=[-30, 0, 0], poing=.1, cuisseG=[-46, 7, 0], genouG=40, cuisseD=[18, 6, 0], genouD=44, pied=[54])),
        (.67, P(bassin=[344, -6, 20], dos=[12], torse=[10, 0, 12], tete=[-2, 0, -14], brasG=[-40, 34, 0], coudeG=66, brasD=[10, 34, 0], coudeD=52, poing=.3, cuisseG=[-108, 9, 0], genouG=112, piedG=[18], cuisseD=[-42, 9, 0], genouD=106, piedD=[38])),
        (.82, P(bassin=[374, 0, 12], dos=[-4], torse=[-4, 0, 10], tete=[-18, 0, -12], brasG=[42, 30, 0], coudeG=26, brasD=[34, 30, 0], coudeD=32, poing=.1, cuisseG=[-88, 8, 0], genouG=98, piedG=[20], cuisseD=[-14, 8, 0], genouD=78, piedD=[40])),
        (1, tour(RETOMBE, 360))], vent=6)

    # La roue : de profil, une main puis l'autre, les jambes en grand écart au-dessus d'elle. L'explosion les referme, et elle retombe face à sa route. Le jeu a le miroir.
    ajout("Roue", 1.0, [
        (0, P(bassin=[14, -8, 24], dos=[4, -6, 6], torse=[2, -6, 14], tete=[-8, 0, -20], brasG=[-60, 34, 0], coudeG=50, brasD=[-120, 30, 0], coudeD=30, main=[-10, 0, 0], poing=.1, cuisseG=[-20, 10, 0], genouG=64, cuisseD=[-56, 10, 0], genouD=60, pied=[24])),
        (.11, P(bassin=[6, -66, 74], dos=[0, -10, 4], torse=[-2, -10, 6], tete=[-10, -10, -30], brasG=[-140, 36, 0], coudeG=22, brasD=[-152, 34, 0], coudeD=8, main=[-24, 0, 0], poing=0, cuisseG=[2, 40, 0], genouG=26, cuisseD=[-24, 32, 0], genouD=36, pied=[48])),
        (.2, P(bassin=[0, -130, 90], dos=[0, -6, 0], torse=[0, -8, 0], tete=[-20, -8, -10], brasG=[-164, 26, 0], coudeG=8, brasD=[-164, 24, 0], coudeD=26, main=[-60, 0, 0], poing=0, epaule=[0, 10], cuisseG=[2, 56, 0], genouG=16, cuisseD=[-14, 50, 0], genouD=24, pied=[54])),
        (.33, P(bassin=[0, -182, 90], dos=[14, 0, 0], torse=[10, 0, 0], tete=[-14, 0, 0], bras=[-152, 22, 0], coude=80, main=[-52, 0, 0], poing=0, epaule=[0, 10], cuisseG=[-84, 28, 0], genouG=110, cuisseD=[-92, 26, 0], genouD=112, pied=[22])),
        (.4, P(bassin=[-4, -222, 90], dos=[-10, 0, 0], torse=[-14, 0, 0], tete=[-24, 0, 0], bras=[-174, 13, 0], coude=2, main=[-72, 0, 0], poing=0, epaule=[0, 16], cuisseG=[4, 16, 0], genouG=12, cuisseD=[12, 12, 0], genouD=20, pied=[60])),
        (.55, P(bassin=[4, -290, 74], dos=[4, 0, -8], torse=[0, 0, -20], tete=[-14, 0, -24], brasG=[-96, 22, 0], coudeG=66, brasD=[-60, 24, 0], coudeD=82, main=[-10, 0, 0], poing=.3, cuisseG=[-66, 12, 0], genouG=98, cuisseD=[-40, 16, 0], genouD=88, pied=[34])),
        (.7, P(bassin=[10, -352, 30], dos=[10, 0, -2], torse=[8, 0, -14], tete=[-10, 0, -12], brasG=[8, 32, 0], coudeG=62, brasD=[36, 32, 0], coudeD=34, poing=.25, cuisseG=[-46, 9, 0], genouG=106, piedG=[36], cuisseD=[-104, 9, 0], genouD=108, piedD=[18])),
        (.85, P(bassin=[12, -364, -4], dos=[-6], torse=[-6, 0, 8], tete=[-18, 0, -8], brasG=[46, 28, 0], coudeG=20, brasD=[38, 30, 0], coudeD=28, main=[-30, 0, 0], poing=.1, cuisseG=[-18, 8, 0], genouG=80, piedG=[40], cuisseD=[-74, 8, 0], genouD=92, piedD=[22])),
        (1, tour(RETOMBE, 0, -360))], vent=6)


def en_l_air():
    """Sa figure finie, ou son saut lancé : elle passe par-dessus le haut de sa courbe d'un seul mouvement, sans jamais s'arrêter sur une pose. Sa vitesse vers le haut ou vers le bas dit où elle en est.
    Elle monte étirée, se ramasse en haut, bascule vers l'avant, et ses jambes passent dessous. Le jeu a le miroir."""
    ajout("Passe", 1.33, [
        (0, P(bassin=[1, 0, 2], dos=[-9], torse=[-15, 0, 5], tete=[-26, 0, 0], brasG=[27, 25, 0], brasD=[22, 27, 0], coudeG=8, coudeD=11, main=[-60, 0, 0], poing=.02, epaule=[-3, -3],
              cuisseG=[-34, 6, 0], genouG=58, piedG=[42], cuisseD=[11, 5, 0], genouD=32, piedD=[56])),
        (.2, P(bassin=[-2, 8, -20], dos=[-13, 0, -2], torse=[-18, 0, -14], tete=[-14, 0, 14], brasG=[62, 46, 0], brasD=[6, 40, 0], coudeG=10, coudeD=48, main=[-40, 0, 0], poing=.04, epaule=[-12, 2],
              cuisseG=[-94, 9, 0], genouG=112, piedG=[26], cuisseD=[26, 9, 0], genouD=58, piedD=[58])),
        (.4, P(bassin=[36, 12, 20], dos=[18, 0, 2], torse=[18, 0, -8], tete=[-6, 0, 4], brasG=[-6, 34, 0], brasD=[-50, 24, 0], coudeG=74, coudeD=64, main=[-10, 0, 0], poing=.24, epaule=[2, 4],
              cuisseG=[-122, 13, 0], genouG=126, piedG=[10], cuisseD=[-86, 14, 0], genouD=126, piedD=[26])),
        (.6, P(bassin=[50, -4, 4], dos=[-2, 0, 4], torse=[-10, 0, 16], tete=[-34, 0, -4], brasG=[-58, 34, 0], brasD=[8, 50, 0], coudeG=30, coudeD=24, main=[-34, 0, 0], poing=.02, epaule=[-6, 4],
              cuisseG=[-74, 14, 0], genouG=84, piedG=[34], cuisseD=[14, 16, 0], genouD=46, piedD=[58])),
        (.8, P(bassin=[30, -8, -14], dos=[-5, 0, 2], torse=[-10, 0, 8], tete=[-18, 0, -4], brasG=[2, 50, 0], brasD=[52, 40, 0], coudeG=22, coudeD=12, main=[-38, 0, 0], poing=.04, epaule=[-8, 6],
              cuisseG=[-44, 12, 0], genouG=30, piedG=[36], cuisseD=[-8, 16, 0], genouD=54, piedD=[48])),
        (1, P(RETOMBE_LOIN, bassin=[20, -2, 0], cuisseG=[-72, 11, 0], genouG=62))], vent=6)

    # La chute dure : l'air la secoue, elle se bat pour rester droite. Ses bras remontent, l'un puis l'autre, et ses jambes cherchent le sol.
    ajout("Retombe", 1.9, vivant(RETOMBE_LOIN, 1.9, 29,
        bassin=[9, 8, 12], torse=[9, 6, 14], tete=[8, 5, 10], bras=[30, 16, 0], coude=30, main=[16, 8, 0], cuisse=[24, 6, 0], genou=30, pied=[16]), boucle=True, vent=3)


def vivant(p, duree, graine, **bouge):
    """Une pose tenue, mais vivante : chaque partie du corps dérive un peu autour d'elle, à son propre rythme, sans jamais battre la mesure. `bouge` : de combien, réglage par réglage."""
    tirage = np.random.default_rng(graine)
    base, places = complet(p), np.arange(14) / 14
    derive = {}
    for k, ampleur in pose(bouge).items():
        phases, forces = tirage.uniform(0, 2 * np.pi, (3, len(NEUTRE[k]))), tirage.uniform(.5, 1, (3, len(NEUTRE[k])))
        forces /= forces.sum(0)
        ampleur = np.atleast_1d(np.array(ampleur, float))
        ampleur = np.r_[ampleur, np.zeros(len(NEUTRE[k]) - len(ampleur))]
        derive[k] = [ampleur * sum(forces[h] * np.sin(2 * np.pi * (h + 1) * u + phases[h]) for h in range(3)) for u in places]
    return [(u, {**base, **{k: base[k] + d[i] for k, d in derive.items()}}) for i, u in enumerate(places)]


def charges():
    """En charge, elle vole au ras du sol, stable : la poitrine en avant, le regard devant, les bras derrière elle, bien écartés, les deux paumes qui poussent.
    Le jeu mélange ces poses : la croisière, à fond, le virage, le dérapage. Rien ne se balance : c'est elle qui mène."""
    ajout("File", 4.6, vivant(
        P(depl=[0, 0, 200], bassin=[48, 5, -8], dos=[-3, 0, 2], torse=[-5, -4, 7], tete=[-37, 0, 2], brasG=[42, 30, 0], brasD=[37, 32, 0], coudeG=10, coudeD=20, main=[-62, 0, 0], poing=0, epaule=[-16, 4],
          cuisseG=[-62, 9, 0], genouG=78, piedG=[36], cuisseD=[2, 10, 0], genouD=26, piedD=[56]), 4.6, 5,
        depl=[34, 14, 30], bassin=[3, 4, 4], torse=[3, 3, 4], tete=[3, 3, 4], bras=[6, 5, 0], coude=9, main=[8, 4, 0], cuisse=[9, 3, 0], genou=12, pied=[8]), boucle=True, vent=16)
    # L'explosion du départ, et la pleine vitesse : tout son corps s'allonge, les bras claqués derrière.
    fond = P(depl=[0, 0, 195], bassin=[64, 0, 0], dos=[-4], torse=[-7], tete=[-46], bras=[50, 24, 0], coude=4, main=[-76, 0, 0], poing=0, epaule=[-22, 2], cuisseG=[-24, 7, 0], genouG=30, cuisseD=[4, 8, 0], genouD=12, pied=[60])
    ajout("File a fond", 3.4, vivant(fond, 3.4, 11, depl=[20, 10, 16], bassin=[2, 3, 2], torse=[2, 2, 3], bras=[3, 4, 0], coude=4, cuisse=[5, 2, 0], genou=8), boucle=True, vent=18)
    # Le virage vers sa gauche : la main du dedans descend vers le sol, l'autre pousse loin derrière. Le jeu a le miroir, et la couche.
    virage = P(depl=[0, 0, 150], bassin=[40, 0, 10], dos=[-4, 0, 6], torse=[-8, -8, 14], tete=[-28, 8, 22], brasG=[4, 40, 0], coudeG=16, mainG=[-50, 10, 0], brasD=[64, 30, 0], coudeD=3, mainD=[-76, 0, 0], poing=0, epauleG=[0, -4], epauleD=[-26, 2],
               cuisseG=[-98, 12, 0], genouG=116, piedG=[16], cuisseD=[2, 22, 0], genouD=28, piedD=[56])
    ajout("File virage", 3, vivant(virage, 3, 23, depl=[14, 10, 14], torse=[2, 2, 3], bras=[4, 4, 0], coude=5, cuisse=[5, 3, 0], genou=8), boucle=True, vent=14)
    # Elle repart dans l'autre sens : déjà retournée, elle glisse encore en arrière. Sa jambe droite se tend derrière elle et freine, elle s'écrase dessus, puis son poids repasse sur le genou de devant, prête à partir.
    # Le jeu avance ce geste à mesure qu'elle ralentit : à 0 elle pose les pieds, à 1 elle est arrêtée.
    freine = pose(caleG=1, caleD=1, brasG=[50, 20, 0], brasD=[44, 24, 0], main=[-70, 0, 0], poing=0, epaule=[-16, 2])
    ajout("File derape", .5, [
        (0, pose(freine, depl=[0, -90, -90], bassin=[14, -2, -8], dos=[8, 0, 3], torse=[8, 0, 8], tete=[-22, 0, 2], coude=22, pasG=[96, 60, 74], planteG=[0, 14, 0], pasD=[104, -470, 92], planteD=[24, 26, 0])),
        (.4, pose(freine, depl=[0, -110, -205], bassin=[28, -3, -12], dos=[11, 0, 4], torse=[11, 0, 9], tete=[-34, 0, 2], coude=10, pasG=[104, 130, 68], planteG=[0, 16, 0], pasD=[120, -600, 88], planteD=[22, 34, 0])),
        (.75, pose(freine, depl=[0, -30, -215], bassin=[37, -2, -8], dos=[8, 0, 2], torse=[8, 0, 6], tete=[-36, 0, 0], coude=8, pasG=[100, 140, 68], planteG=[0, 14, 0], pasD=[116, -590, 104], planteD=[36, 28, 0])),
        (1, pose(freine, depl=[0, 60, -165], bassin=[50, 0, -4], dos=[3, 0, 1], torse=[2, 0, 4], tete=[-42, 0, 0], coude=6, pasG=[96, 120, 74], planteG=[8, 10, 0], pasD=[110, -560, 128], planteD=[52, 18, 0]))], vent=10)

    # Elle arrive face à un mur : un pied s'y pose à plat, elle s'y écrase, et tout se retourne vers le haut, les paumes armées sous elle. Le jeu a le miroir.
    ajout("Pied au mur", .3, [
        (0, P(depl=[0, 0, 30], bassin=[14, 0, -10], dos=[-4], torse=[-8, 0, -12], tete=[-14, 0, 14], brasG=[60, 24, 0], brasD=[52, 28, 0], coude=16, main=[-44, 0, 0], poing=.05, cuisseG=[-98, 5, 0], genouG=30, piedG=[-26], cuisseD=[6, 10, 0], genouD=70, piedD=[46])),
        (.36, P(depl=[0, 0, -80], bassin=[2, 0, 6], dos=[18], torse=[18, 0, 8], tete=[-34, 0, -6], brasG=[44, 26, 0], brasD=[34, 28, 0], coude=48, main=[-50, 0, 0], poing=0, cuisseG=[-112, 6, 0], genouG=92, piedG=[-36], cuisseD=[-56, 10, 0], genouD=108, piedD=[30])),
        (.7, P(depl=[0, 0, -110], bassin=[-10, 0, 8], dos=[18], torse=[14, 0, 8], tete=[-56, 0, -8], bras=[18, 22, 0], coude=70, main=[-60, 0, 0], poing=0, epaule=[0, 12], cuisseG=[-116, 6, 0], genouG=108, piedG=[-36], cuisseD=[-84, 9, 0], genouD=118, piedD=[20])),
        (1, P(depl=[0, 0, -70], bassin=[-14, 0, 4], dos=[8], torse=[4], tete=[-46, 0, 0], bras=[16, 20, 0], coude=40, main=[-70, 0, 0], poing=0, epaule=[0, 4], cuisseG=[-96, 6, 0], genouG=84, piedG=[-20], cuisseD=[-80, 9, 0], genouD=104, piedD=[24]))], vent=2)

    # Droit vers le haut d'un mur : le même vol, dressé. Le buste loin de lui, le regard en haut, les deux paumes qui poussent vers le bas.
    ajout("File au mur", 4.2, vivant(
        P(depl=[0, 0, 0], bassin=[-12, 4, -6], dos=[-6, 0, 2], torse=[-12, -3, 6], tete=[-30, 0, 2], brasG=[28, 42, 0], brasD=[24, 46, 0], coudeG=10, coudeD=20, main=[-74, 0, 0], poing=0, epaule=[-6, 4],
          cuisseG=[-94, 10, 0], genouG=92, piedG=[-4], cuisseD=[-6, 11, 0], genouD=50, piedD=[50]), 4.2, 31,
        depl=[30, 20, 24], bassin=[3, 4, 4], torse=[3, 3, 4], tete=[3, 3, 4], bras=[5, 5, 0], coude=8, main=[6, 4, 0], cuisse=[9, 3, 0], genou=12, pied=[8]), boucle=True, vent=4)


def montees():
    """Son super saut : une fusée toute droite, les paumes vers le sol. Elle ne tourne pas : elle s'ouvre à mesure que son élan s'épuise, et plane en haut."""
    pliee = P(depl=[0, 0, -150], bassin=[44], dos=[18], torse=[10], tete=[-52], bras=[50, 22, 0], coude=52, main=[-40, 0, 0], poing=.1, cuisseG=[-112, 12, 0], genouG=122, cuisseD=[-100, 12, 0], genouD=124, pied=[16])
    fleche = P(bassin=[2, 0, 6], dos=[-10], torse=[-16, 0, 4], tete=[-32, 0, -4], bras=[14, 12, 0], coude=2, main=[-80, 0, 0], poing=0, epaule=[0, -14], cuisseG=[2, 2, 0], genouG=10, cuisseD=[12, 2, 0], genouD=16, pied=[62])
    ajout("Fusee", 1.25, [
        (0, pliee),
        (.05, P(bassin=[14, 0, -8], dos=[-4], torse=[-8, 0, -4], tete=[-36, 0, 6], bras=[18, 16, 0], coude=10, main=[-78, 0, 0], poing=0, epaule=[0, -10], cuisseG=[-20, 5, 0], genouG=34, cuisseD=[2, 5, 0], genouD=20, pied=[50])),
        (.13, fleche),
        (.36, P(fleche, bassin=[0, 0, 4], brasG=[20, 18, 0], brasD=[17, 20, 0], coude=5, cuisseG=[-14, 4, 0], genouG=34, cuisseD=[14, 3, 0], genouD=22)),
        (.6, P(bassin=[2, 0, -1], dos=[-9], torse=[-15, 0, 6], tete=[-24, 0, 0], brasG=[34, 32, 0], brasD=[27, 34, 0], coudeG=10, coudeD=16, main=[-54, 0, 0], poing=.03, epaule=[-4, -4], cuisseG=[-56, 7, 0], genouG=82, piedG=[38], cuisseD=[8, 7, 0], genouD=42, piedD=[56])),
        (.82, P(bassin=[22, 0, 2], dos=[-8, 0, 1], torse=[-14, 0, 6], tete=[-28, 0, -3], brasG=[42, 41, 0], brasD=[37, 43, 0], coudeG=12, coudeD=18, main=[-46, 0, 0], poing=.05, epaule=[-10, 2], cuisseG=[-62, 9, 0], genouG=82, piedG=[36], cuisseD=[10, 10, 0], genouD=26, piedD=[58])),
        (1, P(bassin=[38, 0, 5], dos=[-9, 0, 1], torse=[-15, 0, 5], tete=[-36, 0, -6], brasG=[48, 42, 0], brasD=[44, 44, 0], coudeG=8, coudeD=13, main=[-50, 0, 0], poing=.04, epaule=[-14, 4], cuisseG=[-62, 9, 0], genouG=68, piedG=[40], cuisseD=[8, 10, 0], genouD=12, piedD=[60]))], vent=3)

    # Elle charge son super saut : seuls ses bras jouent ce geste, par-dessus sa course ou sa pose ramassée. Armés derrière elle, les paumes vers le sol.
    C["Se charge"] = cles([
        (0, pose(LIBRE, bras=[30, 20, 0], coude=40, main=[-30, 0, 0], poing=.3)),
        (1, pose(LIBRE, bras=[54, 24, 0], coude=16, main=[-68, 0, 0], poing=0, epaule=[-20, 6]))], False, .5), .5, False, 0


def clips():
    vols()
    rebonds()
    en_l_air()
    charges()
    montees()
    return C
