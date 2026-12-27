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


# La fin de ses vols : un pied touche, l'autre jambe suit, et la course la reprend dans la même foulée. Ses bras restent près d'elle et la freinent.
ARRIVE = P(bassin=[2, 0, 0], dos=[8], torse=[8, 0, -4], tete=[4, 0, 2], brasG=[34, 24, 0], coudeG=38, brasD=[14, 26, 0], coudeD=50, main=[-20, 0, 0], poing=.2,
           cuisseG=[-58, 6, 0], genouG=34, piedG=[-10], cuisseD=[-22, 7, 0], genouD=62, piedD=[18])
# Juste avant : la jambe gauche cherche le bord, l'autre se plie derrière, et ses bras équilibrent ses jambes.
CHERCHE = P(bassin=[-10, 0, 0], dos=[14], torse=[13, 0, 5], tete=[6, 0, -4], brasG=[48, 30, 0], coudeG=22, brasD=[-4, 30, 0], coudeD=48, main=[-24, 0, 0], poing=.2,
            cuisseG=[-94, 7, 0], genouG=30, piedG=[-12], cuisseD=[-28, 9, 0], genouD=88, piedD=[24])
# La fin d'un élan sans but : elle retombe, ramassée, prête à chercher le sol.
RETOMBE = P(bassin=[8, 0, 4], dos=[8], torse=[8, 0, 4], tete=[2, 0, -4], brasG=[24, 26, 0], coudeG=54, brasD=[8, 26, 0], coudeD=50, poing=.35,
            cuisseG=[-72, 8, 0], genouG=84, piedG=[12], cuisseD=[-42, 8, 0], genouD=84, piedD=[28])
# Elle retombe de haut : l'air lui remonte les bras, et ses jambes descendent chercher le sol.
RETOMBE_LOIN = P(bassin=[18, 0, 6], dos=[8, 0, -2], torse=[5, 0, -6], tete=[2, 0, 0], brasG=[50, 32, 0], brasD=[66, 30, 0], coudeG=38, coudeD=22, main=[-24, 0, 0], poing=.12,
                 cuisseG=[-80, 10, 0], genouG=58, piedG=[12], cuisseD=[-32, 11, 0], genouD=38, piedD=[34])


def vols():
    """Ses vols : à 0 elle est ramassée sur ses paumes, l'explosion la frappe avant .1, et à 1 son pied gauche touche le bord. Le jeu a les miroirs.
    Elle se laisse emporter : ses hanches et sa poitrine ne regardent jamais du même côté, ses jambes s'ouvrent, pliées, l'une devant l'autre, et ses deux bras ne font pas la même chose.
    'Bond', 'Culbute', 'Toupie' et 'Virage' ont les mêmes moments : le jeu les mélange. C'est lui, aussi, qui la couche dans ses virages et sur sa pente."""
    # De loin, elle fait un tour entier en deux explosions. La première la fait basculer par-dessus elle-même, jambes ouvertes, jusqu'à finir la tête en bas, face à ce qu'elle quitte.
    ajout("Renversee", .8, [
        (0, P(bassin=[30, 10, 14], dos=[18, -4, -8], torse=[18, -6, -16], tete=[-36, 0, 12], brasG=[38, 26, 0], brasD=[34, 34, 0], coude=64, main=[-44, 0, 0], poing=.05, cuisseG=[-104, 20, 0], genouG=118, cuisseD=[-62, 24, 0], genouD=112, pied=[14])),
        (.08, P(bassin=[64, 12, 12], dos=[-14, -4, -8], torse=[-23, -6, -14], tete=[-30, 0, 10], brasG=[80, 24, 0], brasD=[66, 32, 0], coude=2, main=[-78, 0, 0], poing=0, epaule=[-26, 4], cuisseG=[-30, 24, 0], genouG=74, piedG=[46], cuisseD=[18, 28, 0], genouD=52, piedD=[58])),
        (.2, P(bassin=[104, 16, 10], dos=[2, -5, -8], torse=[2, -8, -16], tete=[-6, -6, 8], brasG=[56, 40, 0], brasD=[20, 48, 0], coudeG=14, coudeD=34, main=[-50, 0, 0], poing=.04, epaule=[-10, 4], cuisseG=[-72, 34, 0], genouG=92, piedG=[38], cuisseD=[20, 34, 0], genouD=78, piedD=[54])),
        (.36, P(bassin=[140, 18, 10], dos=[2, -6, -9], torse=[0, -9, -18], tete=[-14, -5, 10], brasG=[-30, 40, 0], coudeG=20, mainG=[10, 0, 0], brasD=[20, 66, 0], coudeD=28, mainD=[-30, 0, 0], poing=.02, cuisseG=[-84, 42, 0], genouG=78, piedG=[38], cuisseD=[24, 42, 0], genouD=74, piedD=[54])),
        (.5, P(bassin=[172, 20, 10], dos=[2, -7, -10], torse=[0, -10, -20], tete=[-22, -4, 12], brasG=[-88, 30, 0], coudeG=8, mainG=[64, 0, 0], brasD=[18, 74, 0], coudeD=26, mainD=[-20, 0, 0], poing=0, epauleG=[12, 2], cuisseG=[-86, 46, 0], genouG=70, piedG=[36], cuisseD=[24, 44, 0], genouD=74, piedD=[54])),
        (1, P(bassin=[210, 10, 4], dos=[6], torse=[6], tete=[-10], brasG=[-80, 28, 0], coudeG=24, brasD=[0, 60, 0], coudeD=44, poing=.1, cuisseG=[-88, 42, 0], genouG=84, cuisseD=[8, 40, 0], genouD=88, pied=[34]))], vent=8)

    # La seconde, tête en bas : ses deux paumes tendues vers ce qu'elle quitte, le souffle lui renvoie le buste, et ses jambes passent par-dessus pour chercher le bord.
    ajout("Relancee", .8, [
        (0, P(bassin=[182, 14, 4], dos=[10, -4, -4], torse=[12, -6, -10], tete=[-26, -4, 6], brasG=[-60, 24, 0], brasD=[-54, 28, 0], coude=92, main=[60, 0, 0], poing=0, cuisseG=[-104, 34, 0], genouG=112, cuisseD=[-50, 36, 0], genouD=112, pied=[24])),
        (.055, P(bassin=[190, 14, 2], dos=[13, -4, -3], torse=[15, -6, -8], tete=[-28, -4, 6], brasG=[-64, 22, 0], brasD=[-58, 26, 0], coude=104, main=[64, 0, 0], poing=0, cuisseG=[-112, 34, 0], genouG=120, cuisseD=[-64, 36, 0], genouD=118, pied=[22])),
        (.08, P(bassin=[204, 12, 0], dos=[2, 0, 0], torse=[-2, 0, 0], tete=[-20, 0, 4], brasG=[-90, 16, 0], brasD=[-84, 20, 0], coude=2, main=[78, 0, 0], poing=0, epaule=[16, 0], cuisseG=[-58, 34, 0], genouG=60, piedG=[44], cuisseD=[-6, 36, 0], genouD=52, piedD=[54])),
        (.2, P(bassin=[262, 18, -8], dos=[-6, 4, 6], torse=[-8, 6, 12], tete=[-8, 6, 0], brasG=[-96, 34, 0], brasD=[-60, 40, 0], coudeG=16, coudeD=34, main=[46, 0, 0], poing=.03, epaule=[6, 0], cuisseG=[-88, 36, 0], genouG=92, piedG=[34], cuisseD=[8, 34, 0], genouD=84, piedD=[54])),
        (.5, P(bassin=[352, 20, 10], dos=[2, -4, -6], torse=[0, -8, -14], tete=[-12, -8, 6], brasG=[50, 44, 0], coudeG=20, mainG=[-46, 0, 0], brasD=[-54, 26, 0], coudeD=26, mainD=[-30, 0, 0], poing=.05, cuisseG=[-116, 32, 0], genouG=100, piedG=[18], cuisseD=[2, 28, 0], genouD=98, piedD=[48])),
        (.67, P(bassin=[366, 8, 6], dos=[8], torse=[7], tete=[-6, -4, -4], brasG=[52, 38, 0], brasD=[-20, 32, 0], coudeG=24, coudeD=40, main=[-34, 0, 0], poing=.12, cuisseG=[-108, 18, 0], genouG=80, piedG=[4], cuisseD=[-16, 18, 0], genouD=96, piedD=[42])),
        (.83, tour(CHERCHE, 360)),
        (1, tour(ARRIVE, 360))], vent=6)

    # Le salto : le souffle lui fauche les jambes, elle se referme autour d'un genou, l'autre jambe fouette, et elle s'ouvre pour chercher le bord. Le tour, c'est le jeu qui le donne, d'un seul élan.
    ajout("Culbute", .8, [
        (0, P(bassin=[30, 10, 14], dos=[18, -4, -8], torse=[18, -6, -16], tete=[-36, 0, 12], brasG=[38, 26, 0], brasD=[34, 34, 0], coude=64, main=[-44, 0, 0], poing=.05, cuisseG=[-104, 20, 0], genouG=118, cuisseD=[-62, 24, 0], genouD=112, pied=[14])),
        (.08, P(bassin=[50, 10, 12], dos=[-12, -4, -8], torse=[-20, -6, -14], tete=[-30, 0, 10], brasG=[80, 24, 0], brasD=[66, 32, 0], coude=2, main=[-78, 0, 0], poing=0, epaule=[-26, 4], cuisseG=[-40, 24, 0], genouG=80, piedG=[44], cuisseD=[20, 28, 0], genouD=56, piedD=[58])),
        (.2, P(bassin=[34, 12, 8], dos=[20, -4, -6], torse=[22, -6, -12], tete=[16, -4, 6], brasG=[-58, 26, 0], coudeG=58, mainG=[10, 0, 0], brasD=[34, 56, 0], coudeD=22, mainD=[-40, 0, 0], poing=.1, cuisseG=[-124, 22, 0], genouG=126, piedG=[24], cuisseD=[-66, 34, 0], genouD=96, piedD=[46])),
        (.36, P(bassin=[24, 14, 8], dos=[14, -5, -7], torse=[12, -7, -14], tete=[4, -5, 6], brasG=[-66, 22, 0], coudeG=72, brasD=[48, 62, 0], coudeD=14, mainD=[-46, 0, 0], poing=.1, cuisseG=[-126, 26, 0], genouG=122, piedG=[26], cuisseD=[-18, 38, 0], genouD=60, piedD=[54])),
        (.5, P(bassin=[22, 14, 10], dos=[4, -5, -8], torse=[0, -7, -16], tete=[-12, -6, 6], brasG=[-10, 48, 0], coudeG=38, brasD=[-46, 30, 0], coudeD=26, mainD=[-30, 0, 0], poing=.06, cuisseG=[-114, 28, 0], genouG=108, piedG=[22], cuisseD=[6, 32, 0], genouD=82, piedD=[52])),
        (.67, P(bassin=[13, 8, 8], dos=[7, -2, 0], torse=[6, -2, 0], tete=[-10, -4, -4], brasG=[52, 38, 0], brasD=[-20, 32, 0], coudeG=24, coudeD=40, main=[-34, 0, 0], poing=.12, cuisseG=[-110, 18, 0], genouG=88, piedG=[8], cuisseD=[-14, 18, 0], genouD=96, piedD=[42])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # La vrille : couchée sur sa route comme une balle, un bras devant, l'autre qui pousse encore derrière. Le jeu la fait rouler autour de sa route.
    ajout("Toupie", .8, [
        (0, P(bassin=[30, 10, 14], dos=[18, -4, -8], torse=[18, -6, -16], tete=[-36, 0, 12], brasG=[38, 26, 0], brasD=[34, 34, 0], coude=64, main=[-44, 0, 0], poing=.05, cuisseG=[-104, 20, 0], genouG=118, cuisseD=[-62, 24, 0], genouD=112, pied=[14])),
        (.08, P(bassin=[66, 8, 18], dos=[-14, -4, -10], torse=[-22, -6, -20], tete=[-34, 0, 12], brasG=[84, 22, 0], brasD=[70, 30, 0], coude=2, main=[-78, 0, 0], poing=0, epaule=[-26, 4], cuisseG=[-30, 18, 0], genouG=70, piedG=[48], cuisseD=[20, 22, 0], genouD=40, piedD=[60])),
        (.2, P(bassin=[82, 6, 22], dos=[-10, -3, -12], torse=[-14, -4, -24], tete=[-38, 0, 14], brasG=[78, 18, 0], coudeG=4, mainG=[-70, 0, 0], brasD=[-140, 20, 0], coudeD=18, mainD=[-10, 0, 0], poing=.04, epauleG=[-20, 4], cuisseG=[-46, 16, 0], genouG=92, piedG=[46], cuisseD=[18, 18, 0], genouD=26, piedD=[62])),
        (.5, P(bassin=[60, 6, 16], dos=[-6, -3, -8], torse=[-8, -4, -18], tete=[-30, 0, 10], brasG=[66, 38, 0], coudeG=14, mainG=[-54, 0, 0], brasD=[-84, 30, 0], coudeD=34, mainD=[-20, 0, 0], poing=.05, cuisseG=[-86, 24, 0], genouG=104, piedG=[30], cuisseD=[14, 26, 0], genouD=58, piedD=[56])),
        (.67, P(bassin=[17, 8, 8], dos=[7, -2, 0], torse=[6, -2, 0], tete=[-12, -4, -4], brasG=[52, 38, 0], brasD=[-20, 32, 0], coudeG=24, coudeD=40, main=[-34, 0, 0], poing=.12, cuisseG=[-110, 18, 0], genouG=88, piedG=[8], cuisseD=[-14, 18, 0], genouD=90, piedD=[42])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # Un vol court : la même poussée, et déjà le genou qui passe devant.
    ajout("Bond", .45, [
        (0, P(bassin=[24], dos=[14], torse=[14], tete=[-28], brasG=[38, 24, 0], brasD=[32, 27, 0], coude=60, main=[-42, 0, 0], poing=.05, cuisseG=[-86, 8, 0], genouG=112, cuisseD=[-50, 10, 0], genouD=92, pied=[16])),
        (.08, P(bassin=[56, 10, 14], dos=[-14, -3, -7], torse=[-23, -5, -14], tete=[-34, 0, 8], brasG=[76, 21, 0], brasD=[70, 23, 0], coude=3, main=[-76, 0, 0], poing=0, epaule=[-24, 4], cuisseG=[-40, 20, 0], genouG=76, piedG=[46], cuisseD=[24, 24, 0], genouD=46, piedD=[60])),
        (.2, P(bassin=[54, 20, 18], dos=[-9, -5, -8], torse=[-15, -7, -16], tete=[-34, -6, 6], brasG=[63, 32, 0], brasD=[56, 34, 0], coudeG=6, coudeD=11, main=[-61, 0, 0], poing=.02, epaule=[-17, 4], cuisseG=[-78, 27, 0], genouG=100, piedG=[36], cuisseD=[26, 27, 0], genouD=62, piedD=[60])),
        (.5, P(bassin=[30, 16, 14], dos=[-1, -4, -5], torse=[-4, -6, -14], tete=[-22, -6, 4], brasG=[56, 42, 0], brasD=[-50, 28, 0], coudeG=16, coudeD=24, mainG=[-46, 0, 0], mainD=[-30, 0, 0], poing=.07, epaule=[-8, 4], cuisseG=[-104, 26, 0], genouG=98, piedG=[18], cuisseD=[10, 24, 0], genouD=80, piedD=[54])),
        (.67, P(bassin=[11, 6, 6], dos=[8], torse=[7, -2, 0], tete=[-8, 0, -4], brasG=[45, 36, 0], brasD=[18, 36, 0], coudeG=20, coudeD=38, main=[-32, 0, 0], poing=.13, cuisseG=[-100, 8, 0], genouG=62, piedG=[2], cuisseD=[-12, 10, 0], genouD=80, piedD=[42])),
        (.83, P(CHERCHE, bassin=[-3, 0, 0], cuisseG=[-84, 7, 0], genouG=28, cuisseD=[-22, 9, 0], genouD=86)),
        (1, ARRIVE)], vent=8)

    # Elle change de route, vers sa gauche : sa main droite se tend vers l'explosion et pousse, l'autre reste contre elle. Ses hanches virent, ses jambes traînent au dehors, puis se balancent sous elle.
    ajout("Virage", .8, [
        (0, P(bassin=[44, -20, -10], dos=[7, -6, -5], torse=[4, -8, -15], tete=[-30, 12, 32], brasD=[22, 56, 0], coudeD=92, mainD=[-46, 12, 0], poingD=0, epauleD=[-8, 6], brasG=[-34, 12, 16], coudeG=80, poingG=.45, cuisseG=[-90, 24, 0], genouG=104, cuisseD=[-74, -10, 0], genouD=100, pied=[24])),
        (.055, P(bassin=[45, -28, -16], dos=[8, -8, -7], torse=[4, -10, -20], tete=[-30, 16, 40], brasD=[20, 62, 0], coudeD=100, mainD=[-46, 14, 0], poingD=0, epauleD=[-10, 8], brasG=[-40, 10, 20], coudeG=88, poingG=.55, cuisseG=[-98, 26, 0], genouG=112, cuisseD=[-84, -14, 0], genouD=108, pied=[22])),
        (.08, P(bassin=[53, 10, -22], dos=[-8, 0, -4], torse=[-16, 4, -10], tete=[-30, -6, 38], brasD=[48, 66, 0], coudeD=2, mainD=[-70, 16, 0], poingD=0, epauleD=[-20, 8], brasG=[-24, 18, 14], coudeG=92, poingG=.55, cuisseG=[-52, 8, 0], genouG=86, piedG=[40], cuisseD=[18, 28, 0], genouD=14, piedD=[60])),
        (.2, P(bassin=[60, 20, 0], dos=[-10, 2, 5], torse=[-16, 4, 13], tete=[-38, -8, 16], brasD=[58, 52, 0], coudeD=4, mainD=[-64, 0, 0], poingD=0, epauleD=[-22, 6], brasG=[4, 32, 4], coudeG=58, poingG=.3, cuisseG=[-62, 8, 0], genouG=100, piedG=[34], cuisseD=[22, 30, 0], genouD=26, piedD=[60])),
        (.5, P(bassin=[50, 5, 10], dos=[-6, 0, 6], torse=[-11, -5, 12], tete=[-34, 4, 0], brasD=[56, 42, 0], coudeD=9, mainD=[-56, 0, 0], poingD=.03, epauleD=[-16, 5], brasG=[32, 44, 0], coudeG=20, mainG=[-46, 0, 0], poingG=.06, epauleG=[-8, 2], cuisseG=[-84, 11, 0], genouG=112, piedG=[24], cuisseD=[14, 22, 0], genouD=48, piedD=[58])),
        (.67, P(bassin=[19, 0, 7], dos=[8, 0, 2], torse=[6, 0, 9], tete=[-15, 0, -7], brasD=[36, 39, 0], coudeD=26, brasG=[36, 41, 0], coudeG=26, main=[-36, 0, 0], poing=.12, cuisseG=[-108, 10, 0], genouG=98, piedG=[8], cuisseD=[-26, 14, 0], genouD=92, piedD=[42])),
        (.83, CHERCHE),
        (1, ARRIVE)], vent=8)

    # Elle repart en arrière, encore face à l'explosion : les deux mains tendues vers elle, le souffle la plie et l'emporte à reculons. Le jeu la retourne pendant qu'elle est ramassée.
    ajout("Volte", .9, [
        (0, P(bassin=[-4], dos=[14], torse=[14], tete=[0], bras=[-38, 20, 0], coude=106, main=[54, 0, 0], poing=0, cuisseG=[-66, 10, 0], genouG=82, cuisseD=[-32, 10, 0], genouD=62, pied=[4])),
        (.08, P(bassin=[-20], dos=[24], torse=[26], tete=[12], bras=[-88, 16, 0], coude=2, main=[76, 0, 0], poing=0, epaule=[16, 0], cuisseG=[-90, 9, 0], genouG=14, cuisseD=[-68, 11, 0], genouD=26, pied=[38])),
        (.2, P(bassin=[-30, 0, 6], dos=[19], torse=[19, 0, 8], tete=[12, 0, 14], brasG=[-72, 24, 0], brasD=[-82, 20, 0], coudeG=24, coudeD=12, main=[46, 0, 0], poing=.02, epaule=[10, 0], cuisseG=[-100, 9, 0], genouG=52, cuisseD=[-64, 11, 0], genouD=58, pied=[36])),
        (.44, P(bassin=[2, 0, 10], dos=[20], torse=[18, 0, 24], tete=[2, 0, 38], brasG=[-6, 24, 0], coudeG=84, brasD=[-42, 14, 10], coudeD=94, poing=.4, cuisseG=[-116, 9, 0], genouG=122, cuisseD=[-92, 11, 0], genouD=118, pied=[24])),
        (.66, P(bassin=[17, 0, 7], dos=[8], torse=[5, 0, 12], tete=[-14, 0, 0], brasG=[38, 37, 0], coudeG=30, brasD=[14, 35, 0], coudeD=54, main=[-28, 0, 0], poing=.2, cuisseG=[-104, 9, 0], genouG=98, piedG=[8], cuisseD=[-34, 10, 0], genouD=102, piedD=[38])),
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
        P(depl=[0, 0, 200], bassin=[48, 5, -8], dos=[-8, 0, 2], torse=[-12, -4, 7], tete=[-37, 0, 2], brasG=[42, 42, 0], brasD=[37, 45, 0], coudeG=10, coudeD=20, main=[-62, 0, 0], poing=0, epaule=[-16, 4],
          cuisseG=[-68, 9, 0], genouG=110, piedG=[28], cuisseD=[0, 10, 0], genouD=66, piedD=[54]), 4.6, 5,
        depl=[34, 14, 30], bassin=[3, 4, 4], torse=[3, 3, 4], tete=[3, 3, 4], bras=[6, 5, 0], coude=9, main=[8, 4, 0], cuisse=[9, 3, 0], genou=12, pied=[8]), boucle=True, vent=16)
    # L'explosion du départ, et la pleine vitesse : tout son corps s'allonge, les bras claqués derrière.
    fond = P(depl=[0, 0, 195], bassin=[62, 0, 0], dos=[-10], torse=[-18], tete=[-46], bras=[52, 31, 0], coude=3, main=[-76, 0, 0], poing=0, epaule=[-24, 2], cuisseG=[-14, 8, 0], genouG=60, cuisseD=[12, 9, 0], genouD=32, pied=[60])
    ajout("File a fond", 3.4, vivant(fond, 3.4, 11, depl=[20, 10, 16], bassin=[2, 3, 2], torse=[2, 2, 3], bras=[3, 4, 0], coude=4, cuisse=[5, 2, 0], genou=8), boucle=True, vent=18)
    # Le virage vers sa gauche : la main du dedans descend vers le sol, l'autre pousse loin derrière. Le jeu a le miroir, et la couche.
    virage = P(depl=[0, 0, 150], bassin=[40, 0, 10], dos=[-4, 0, 6], torse=[-8, -8, 14], tete=[-28, 8, 22], brasG=[4, 40, 0], coudeG=16, mainG=[-50, 10, 0], brasD=[64, 30, 0], coudeD=3, mainD=[-76, 0, 0], poing=0, epauleG=[0, -4], epauleD=[-26, 2],
               cuisseG=[-98, 12, 0], genouG=116, piedG=[16], cuisseD=[2, 22, 0], genouD=28, piedD=[56])
    ajout("File virage", 3, vivant(virage, 3, 23, depl=[14, 10, 14], torse=[2, 2, 3], bras=[4, 4, 0], coude=5, cuisse=[5, 3, 0], genou=8), boucle=True, vent=14)
    # Elle repart dans l'autre sens : déjà retournée, elle glisse encore, ramassée sur un pied, l'autre jambe tendue vers là d'où elle vient, comme ses deux bras.
    derape = P(depl=[0, 40, -330], bassin=[38, -4, -14], dos=[4, 0, 4], torse=[2, 0, 10], tete=[-36, 0, 2], brasG=[66, 34, 0], brasD=[58, 38, 0], coude=4, main=[-74, 0, 0], poing=0, epaule=[-24, 4],
               cuisseG=[-128, 14, 0], genouG=112, piedG=[-22], cuisseD=[8, 20, 0], genouD=16, piedD=[10])
    ajout("File derape", 1, [(0, derape), (.5, derape)], boucle=True, vent=10)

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
