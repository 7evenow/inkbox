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


def deux_fois(*suite):
    """Un geste d'un côté, puis de l'autre, en boucle. Les places données vont de 0 à .5."""
    return [*suite, *((u + .5, miroir(p)) for u, p in suite)]


# La fin de ses vols. D'un pied, l'autre jambe suit ; des deux pieds, assise sur son élan ; de côté, en dérapant ; ou basse, une main vers le sol. Ses bras restent près d'elle et la freinent.
ARRIVE = P(bassin=[2, 0, 0], dos=[8], torse=[8, 0, -4], tete=[4, 0, 2], brasG=[34, 24, 0], coudeG=38, brasD=[14, 26, 0], coudeD=50, main=[-20, 0, 0], poing=.2,
           cuisseG=[-58, 6, 0], genouG=34, piedG=[-10], cuisseD=[-22, 7, 0], genouD=62, piedD=[18])
ARRIVE_D = P(bassin=[2, 0, 4], dos=[8], torse=[8, 0, 4], tete=[4, 0, -2], brasG=[12, 26, 0], coudeG=52, brasD=[36, 24, 0], coudeD=34, main=[-20, 0, 0], poing=.2,
             cuisseG=[-24, 7, 0], genouG=64, piedG=[18], cuisseD=[-60, 6, 0], genouD=32, piedD=[-10])
ARRIVE_ASSISE = P(bassin=[-12, 0, 0], dos=[20], torse=[20], tete=[8], brasG=[48, 28, 0], coudeG=20, brasD=[40, 30, 0], coudeD=28, main=[-34, 0, 0], poing=.05,
                  cuisseG=[-92, 9, 0], genouG=56, piedG=[-14], cuisseD=[-82, 11, 0], genouD=64, piedD=[-8])
ARRIVE_COTE = P(bassin=[8, -10, 58], dos=[12, 0, -8], torse=[10, 0, -22], tete=[-4, 0, -34], brasG=[22, 34, 0], coudeG=46, brasD=[54, 28, 0], coudeD=16, main=[-30, 0, 0], poing=.1,
                cuisseG=[-76, 14, 0], genouG=94, piedG=[12], cuisseD=[-26, 42, 0], genouD=16, piedD=[-6])
ARRIVE_BASSE = P(bassin=[30, 0, 10], dos=[22], torse=[18, 0, 14], tete=[-32, 0, -18], brasG=[62, 32, 0], coudeG=14, mainG=[-40, 0, 0], brasD=[-54, 12, 0], coudeD=18, mainD=[-44, 0, 0], poing=.05,
                 cuisseG=[-108, 14, 0], genouG=96, piedG=[2], cuisseD=[-46, 22, 0], genouD=70, piedD=[24])
# La fin d'un élan sans but : elle retombe, ramassée, prête à chercher le sol.
RETOMBE = P(bassin=[8, 0, 4], dos=[8], torse=[8, 0, 4], tete=[2, 0, -4], brasG=[24, 26, 0], coudeG=54, brasD=[8, 26, 0], coudeD=50, poing=.35,
            cuisseG=[-72, 8, 0], genouG=84, piedG=[12], cuisseD=[-42, 8, 0], genouD=84, piedD=[28])
# En boule, les genoux contre la poitrine.
BOULE = P(dos=[30], torse=[28], tete=[34], brasG=[-54, 8, -8], brasD=[-46, 10, -8], coude=94, poing=.7, cuisseG=[-128, 7, 0], genouG=134, cuisseD=[-120, 9, 0], genouD=130, pied=[14])


def vols():
    """Ses vols : à 0 elle est ramassée sur ses paumes, l'explosion la frappe avant .1, et à 1 un pied touche le bord."""
    # Projetée : l'explosion fait un arc de tout son corps, puis tout se replie d'un coup. Elle s'ouvre, un bras lancé haut, et ses jambes passent devant.
    ajout("Jetee", .75, [
        (0, P(bassin=[24, 0, -12], dos=[18], torse=[16, 0, -14], tete=[-28, 0, 18], brasG=[36, 22, 0], brasD=[30, 26, 0], coude=74, main=[-40, 0, 0], poing=.1, cuisseG=[-100, 8, 0], genouG=120, cuisseD=[-66, 10, 0], genouD=106, pied=[14])),
        (.08, P(bassin=[60, 0, 8], dos=[-16], torse=[-24, 0, 8], tete=[-32, 0, -8], brasG=[76, 18, 0], brasD=[66, 22, 0], coude=3, main=[-78, 0, 0], poing=0, epaule=[-26, 6], cuisseG=[14, 6, 0], genouG=22, piedG=[56], cuisseD=[30, 8, 0], genouD=46, piedD=[58])),
        (.21, P(bassin=[54, 0, 16], dos=[-6], torse=[-10, 0, 14], tete=[-30, 0, -16], brasG=[60, 28, 0], coudeG=18, brasD=[38, 28, 0], coudeD=40, main=[-48, 0, 0], poing=.05, epaule=[-14, 4], cuisseG=[-42, 6, 0], genouG=84, piedG=[44], cuisseD=[24, 8, 0], genouD=80, piedD=[54])),
        (.37, P(bassin=[30, -14, 26], dos=[18], torse=[16, -4, 18], tete=[-14, 6, -30], brasG=[8, 28, 0], coudeG=78, brasD=[-34, 20, -10], coudeD=88, main=[-10, 0, 0], poing=.4, cuisseG=[-112, 8, 0], genouG=128, piedG=[20], cuisseD=[-74, 10, 0], genouD=122, piedD=[34])),
        (.55, P(bassin=[-2, 8, -14], dos=[-10], torse=[-18, 2, -12], tete=[-10, -4, 14], brasG=[44, 28, 0], coudeG=22, brasD=[-128, 24, 0], coudeD=44, main=[-24, 0, 0], poing=.05, epauleD=[0, 10], cuisseG=[-14, 8, 0], genouG=98, piedG=[40], cuisseD=[4, 10, 0], genouD=78, piedD=[46])),
        (.77, P(bassin=[-24, 2, 4], dos=[22], torse=[20, 0, 8], tete=[16, 0, -6], brasG=[58, 24, 0], coudeG=14, brasD=[-18, 26, 0], coudeD=40, main=[-26, 0, 0], poing=.1, cuisseG=[-100, 6, 0], genouG=22, piedG=[-10], cuisseD=[-76, 9, 0], genouD=54, piedD=[4])),
        (1, ARRIVE)], vent=8)

    # En boule : le souffle passe sous elle, ses jambes la dépassent, elle tourne serrée, puis s'ouvre en grand.
    ajout("Boulet", .85, [
        (0, P(bassin=[20], dos=[20], torse=[18], tete=[-22], bras=[26, 22, 0], coude=78, main=[-46, 0, 0], poing=.1, cuisseG=[-92, 8, 0], genouG=116, cuisseD=[-78, 10, 0], genouD=112, pied=[14])),
        (.07, P(bassin=[58], dos=[-18], torse=[-24], tete=[-30], brasG=[72, 18, 0], brasD=[64, 20, 0], coude=4, main=[-76, 0, 0], poing=0, epaule=[-24, 6], cuisseG=[26, 6, 0], genouG=28, cuisseD=[12, 8, 0], genouD=40, pied=[56])),
        (.18, tour(P(BOULE, dos=[14], torse=[14], tete=[6], brasG=[20, 22, 0], brasD=[6, 22, 0], coude=62, cuisseG=[-72, 8, 0], genouG=104, cuisseD=[-88, 9, 0], genouD=112, pied=[34]), 112)),
        (.32, tour(BOULE, 200)),
        (.47, tour(P(BOULE, cuisseG=[-122, 7, 0], cuisseD=[-126, 9, 0]), 294)),
        (.61, P(bassin=[354, 0, 4], dos=[2], torse=[-4], tete=[-8], brasG=[26, 34, 0], coudeG=44, brasD=[-24, 34, 0], coudeD=62, poing=.25, cuisseG=[-82, 8, 0], genouG=92, piedG=[24], cuisseD=[-30, 10, 0], genouD=100, piedD=[38])),
        (.76, P(bassin=[384, 0, 8], dos=[-14], torse=[-16, 0, 6], tete=[-22, 0, -8], brasG=[60, 26, 0], coudeG=10, brasD=[48, 28, 0], coudeD=18, main=[-40, 0, 0], poing=.05, cuisseG=[-40, 8, 0], genouG=72, piedG=[30], cuisseD=[6, 8, 0], genouD=58, piedD=[46])),
        (1, tour(ARRIVE_ASSISE, 360))], vent=7)

    # En vrille autour de sa route : une main la lance, l'autre la relance à mi-tour. Le jeu a le miroir.
    ajout("Tonneau", .8, [
        (0, P(bassin=[26, -14, -34], dos=[14, 0, -8], torse=[10, 0, -24], tete=[-22, 0, 44], brasD=[40, 26, 0], coudeD=72, mainD=[-44, 0, 0], poingD=0, brasG=[-30, 12, 24], coudeG=104, poingG=.7, cuisseG=[-94, 8, 0], genouG=116, cuisseD=[-58, 10, 0], genouD=104, pied=[16])),
        (.08, P(bassin=[62, 16, -6], dos=[-14, 0, 6], torse=[-20, 0, 16], tete=[-32, 0, -8], brasD=[80, 14, 0], coudeD=2, mainD=[-78, 0, 0], poingD=0, epauleD=[-26, 6], brasG=[-22, 12, 30], coudeG=112, poingG=.8, cuisseG=[22, 5, 0], genouG=26, cuisseD=[34, 6, 0], genouD=50, pied=[56])),
        (.24, P(bassin=[70, 112, 4], dos=[-4, 0, 8], torse=[-6, 0, 20], tete=[-34, 0, -20], brasD=[56, 18, 0], coudeD=40, mainD=[-50, 0, 0], poingD=.2, brasG=[-6, 14, 26], coudeG=104, poingG=.6, cuisseG=[-18, 6, 0], genouG=66, cuisseD=[14, 7, 0], genouD=78, pied=[50])),
        (.42, P(bassin=[66, 214, 6], dos=[-8, 0, -4], torse=[-12, 0, -16], tete=[-34, 0, 14], brasG=[74, 14, 0], coudeG=3, mainG=[-76, 0, 0], poingG=0, epauleG=[-24, 6], brasD=[-14, 14, 26], coudeD=108, poingD=.7, cuisseG=[6, 6, 0], genouG=54, cuisseD=[-34, 7, 0], genouD=84, pied=[50])),
        (.62, P(bassin=[50, 316, 10], dos=[6, 0, 0], torse=[4, 0, 6], tete=[-22, 0, -14], brasG=[44, 24, 0], coudeG=34, brasD=[-20, 22, 10], coudeD=90, poing=.35, cuisseG=[-46, 8, 0], genouG=96, cuisseD=[-88, 9, 0], genouD=112, pied=[34])),
        (.8, P(bassin=[18, 368, 30], dos=[12, 0, -4], torse=[10, 0, -10], tete=[-8, -4, -18], brasG=[38, 32, 0], coudeG=40, brasD=[34, 32, 0], coudeD=36, main=[-30, 0, 0], poing=.15, cuisseG=[-92, 11, 0], genouG=104, piedG=[20], cuisseD=[-66, 24, 0], genouD=56, piedD=[4])),
        (1, tour(ARRIVE_COTE, 0, 360))], vent=8)

    # Soufflée en arrière : dos à sa route, les bras encore tendus vers l'explosion, puis elle se retourne ramassée.
    ajout("Soufflee", .85, [
        (0, P(bassin=[14, 0, 52], dos=[12], torse=[12, 0, 26], tete=[4, 0, 30], bras=[-52, 14, 0], coude=86, main=[52, 0, 0], poing=0, cuisseG=[-78, 10, 0], genouG=96, cuisseD=[-52, 10, 0], genouD=92, pied=[6])),
        (.09, P(bassin=[-26, 0, 150], dos=[22], torse=[24, 0, 14], tete=[14, 0, 12], bras=[-84, 13, 0], coude=3, main=[76, 0, 0], poing=0, epaule=[16, 0], cuisseG=[-84, 9, 0], genouG=14, cuisseD=[-58, 11, 0], genouD=34, pied=[36])),
        (.24, P(bassin=[-46, -8, 190], dos=[16], torse=[18, 0, 6], tete=[12, 0, 4], brasG=[-66, 24, 0], brasD=[-80, 18, 0], coudeG=26, coudeD=14, main=[50, 0, 0], poing=.05, epaule=[10, 0], cuisseG=[-92, 9, 0], genouG=48, cuisseD=[-50, 11, 0], genouD=60, pied=[40])),
        (.42, P(bassin=[-22, -20, 262], dos=[24], torse=[24, 0, 26], tete=[14, 0, 40], brasG=[-30, 24, 0], brasD=[-44, 16, 0], coudeG=84, coudeD=92, poing=.4, cuisseG=[-116, 9, 0], genouG=122, cuisseD=[-96, 11, 0], genouD=120, pied=[24])),
        (.6, P(bassin=[14, -8, 344], dos=[12], torse=[10, 0, 14], tete=[-10, 4, 10], brasG=[34, 30, 0], coudeG=44, brasD=[-18, 28, 0], coudeD=72, poing=.3, cuisseG=[-88, 8, 0], genouG=94, piedG=[16], cuisseD=[-44, 10, 0], genouD=104, piedD=[38])),
        (.8, P(bassin=[4, 4, 384], dos=[-4], torse=[-8, 0, 18], tete=[-10, 0, -22], brasG=[56, 28, 0], coudeG=14, brasD=[-96, 22, 0], coudeD=46, main=[-20, 0, 0], poing=.05, cuisseG=[-100, 8, 0], genouG=84, piedG=[8], cuisseD=[-10, 12, 0], genouD=74, piedD=[36])),
        (1, tour(ARRIVE_BASSE, 0, 0, 360))], vent=6)

    # D'une main : de profil à sa route, un bras tendu vers l'explosion, l'autre en garde. Puis ses hanches tournent et ses jambes fauchent devant. Le jeu a le miroir.
    ajout("Une main", .8, [
        (0, P(bassin=[18, 6, -36], dos=[12, 0, -6], torse=[8, 0, -16], tete=[-14, 0, 44], brasD=[10, 34, 0], coudeD=88, mainD=[-40, 0, 0], poingD=0, brasG=[-34, 20, 10], coudeG=104, poingG=.8, cuisseG=[-92, 14, 0], genouG=112, cuisseD=[-74, 14, 0], genouD=110, pied=[14])),
        (.08, P(bassin=[22, 34, -78], dos=[-4, 10, -4], torse=[-6, 12, -8], tete=[-10, -14, 66], brasD=[14, 84, 0], coudeD=3, mainD=[-30, 60, 0], poingD=0, epauleD=[-8, 14], brasG=[-48, 18, 24], coudeG=112, poingG=.9, cuisseG=[-30, 6, 0], genouG=40, cuisseD=[8, 34, 0], genouD=20, pied=[50])),
        (.25, P(bassin=[26, 40, -70], dos=[4, 8, 0], torse=[2, 8, 2], tete=[-14, -12, 60], brasD=[24, 70, 0], coudeD=18, mainD=[-30, 40, 0], poingD=.05, epauleD=[-8, 10], brasG=[-40, 24, 20], coudeG=104, poingG=.8, cuisseG=[-78, 10, 0], genouG=94, cuisseD=[-20, 26, 0], genouD=64, pied=[42])),
        (.44, P(bassin=[18, 18, -26], dos=[14, 0, 6], torse=[12, 0, 14], tete=[-10, -4, 22], brasD=[38, 40, 0], coudeD=40, poingD=.2, brasG=[-14, 28, 6], coudeG=86, poingG=.5, cuisseG=[-104, 12, 0], genouG=120, cuisseD=[-84, 14, 0], genouD=108, pied=[26])),
        (.64, P(bassin=[0, -10, 12], dos=[12], torse=[10, 0, 14], tete=[2, 4, -18], brasD=[48, 28, 0], coudeD=24, brasG=[-26, 28, 0], coudeG=66, poing=.25, cuisseG=[-66, 10, 0], genouG=106, piedG=[26], cuisseD=[-100, 8, 0], genouD=54, piedD=[-2])),
        (.82, P(bassin=[-18, -8, 20], dos=[14], torse=[14, 0, 10], tete=[10, 2, -18], brasG=[-10, 30, 0], coudeG=56, brasD=[58, 26, 0], coudeD=12, main=[-30, 0, 0], poing=.1, cuisseG=[-58, 9, 0], genouG=88, piedG=[20], cuisseD=[-98, 7, 0], genouD=20, piedD=[-10])),
        (1, ARRIVE_D)], vent=8)

    # Un vol court : poussée, un genou qui passe devant, et déjà le bord. Le jeu a le miroir.
    ajout("Bond", .45, [
        (0, P(bassin=[22, 0, -10], dos=[16], torse=[14, 0, -14], tete=[-24, 0, 16], brasG=[34, 22, 0], brasD=[28, 26, 0], coude=70, main=[-40, 0, 0], poing=.1, cuisseG=[-88, 8, 0], genouG=112, cuisseD=[-56, 10, 0], genouD=100, pied=[16])),
        (.12, P(bassin=[50, 0, 8], dos=[-14], torse=[-20, 0, 10], tete=[-30, 0, -10], brasG=[72, 20, 0], brasD=[60, 24, 0], coude=6, main=[-72, 0, 0], poing=0, epaule=[-20, 6], cuisseG=[-34, 7, 0], genouG=76, piedG=[40], cuisseD=[28, 8, 0], genouD=34, piedD=[56])),
        (.36, P(bassin=[30, 6, 16], dos=[4], torse=[2, 0, 16], tete=[-18, 0, -18], brasG=[52, 28, 0], coudeG=30, brasD=[4, 26, 0], coudeD=70, main=[-24, 0, 0], poing=.2, cuisseG=[-102, 8, 0], genouG=116, piedG=[22], cuisseD=[6, 9, 0], genouD=78, piedD=[48])),
        (.66, P(bassin=[0, 2, 8], dos=[12], torse=[10, 0, 10], tete=[4, 0, -12], brasG=[56, 28, 0], coudeG=18, brasD=[34, 30, 0], coudeD=36, main=[-28, 0, 0], poing=.1, cuisseG=[-100, 7, 0], genouG=62, piedG=[-4], cuisseD=[-44, 9, 0], genouD=102, piedD=[34])),
        (1, ARRIVE)], vent=8)

    # Un vol court, de flanc : ses deux jambes passent ensemble sur le côté, comme par-dessus une barrière. Le jeu a le miroir.
    ajout("Flanc", .45, [
        (0, P(bassin=[20, 6, -24], dos=[14, 0, -4], torse=[10, 0, -16], tete=[-16, 0, 34], brasD=[28, 30, 0], coudeD=76, mainD=[-40, 0, 0], poingD=0, brasG=[-16, 22, 0], coudeG=90, poingG=.5, cuisseG=[-88, 10, 0], genouG=110, cuisseD=[-70, 12, 0], genouD=108, pied=[16])),
        (.12, P(bassin=[36, 24, -40], dos=[-6, 4, -4], torse=[-10, 6, -4], tete=[-18, -8, 40], brasD=[52, 44, 0], coudeD=4, mainD=[-60, 20, 0], poingD=0, epauleD=[-14, 8], brasG=[-30, 20, 16], coudeG=100, poingG=.7, cuisseG=[-26, 6, 0], genouG=54, cuisseD=[-6, 12, 0], genouD=40, pied=[52])),
        (.38, P(bassin=[10, 34, -52], dos=[12, 4, 0], torse=[10, 6, 4], tete=[-8, -12, 44], brasD=[56, 40, 0], coudeD=18, mainD=[-40, 0, 0], poingD=.05, brasG=[-26, 26, 6], coudeG=78, poingG=.4, cuisseG=[-104, 8, 0], genouG=104, cuisseD=[-96, 14, 0], genouD=100, pied=[30])),
        (.68, P(bassin=[-10, 14, -30], dos=[16], torse=[16, 0, 8], tete=[6, -4, 18], brasG=[20, 30, 0], coudeG=46, brasD=[54, 30, 0], coudeD=14, main=[-30, 0, 0], poing=.1, cuisseG=[-98, 8, 0], genouG=46, piedG=[-2], cuisseD=[-88, 12, 0], genouD=60, piedD=[4])),
        (1, ARRIVE_ASSISE)], vent=8)

    # Vers le haut : elle s'étire d'un coup, monte en tire-bouchon, puis ramène un genou pour passer le bord.
    ajout("Montee", .8, [
        (0, P(bassin=[22, 0, -24], dos=[16], torse=[14, 0, -16], tete=[-36, 0, 20], bras=[10, 22, 0], coude=72, main=[-46, 0, 0], poing=0, epaule=[0, 12], cuisseG=[-104, 9, 0], genouG=124, cuisseD=[-84, 10, 0], genouD=118, pied=[18])),
        (.08, P(bassin=[6, 0, 14], dos=[-12], torse=[-18, 0, 8], tete=[-34, 0, -4], brasG=[16, 13, 0], brasD=[12, 15, 0], coude=2, main=[-80, 0, 0], poing=0, epaule=[0, -14], cuisseG=[6, 4, 0], genouG=10, cuisseD=[16, 4, 0], genouD=26, pied=[60])),
        (.25, P(bassin=[8, 6, 136], dos=[-8], torse=[-12, 0, 16], tete=[-30, 0, 14], brasG=[20, 16, 0], brasD=[8, 18, 0], coude=8, main=[-64, 0, 0], poing=.05, epaule=[0, -8], cuisseG=[-10, 4, 0], genouG=34, cuisseD=[12, 4, 0], genouD=52, pied=[56])),
        (.44, P(bassin=[8, -4, 278], dos=[2], torse=[0, 0, 14], tete=[-20, 0, 18], brasG=[22, 24, 0], brasD=[-10, 22, 0], coudeG=34, coudeD=58, main=[-24, 0, 0], poing=.2, cuisseG=[-62, 7, 0], genouG=88, cuisseD=[-6, 6, 0], genouD=74, pied=[44])),
        (.62, P(bassin=[10, 0, 352], dos=[10], torse=[8, 0, 8], tete=[-14, 0, 2], brasG=[36, 28, 0], coudeG=34, brasD=[-28, 26, 0], coudeD=70, poing=.3, cuisseG=[-108, 9, 0], genouG=112, piedG=[14], cuisseD=[-26, 8, 0], genouD=80, piedD=[36])),
        (.82, P(bassin=[4, 0, 364], dos=[8], torse=[8, 0, 2], tete=[2, 0, -4], brasG=[44, 28, 0], coudeG=26, brasD=[14, 28, 0], coudeD=42, poing=.15, cuisseG=[-84, 6, 0], genouG=52, piedG=[-4], cuisseD=[-26, 8, 0], genouD=68, piedD=[20])),
        (1, tour(ARRIVE, 0, 0, 360))], vent=3)

    # Vers le bas : la tête la première, les bras le long du dos, puis elle passe par-dessus et cherche le sol du talon.
    ajout("Plongee", .8, [
        (0, P(bassin=[30], dos=[16], torse=[14], tete=[-10], bras=[30, 24, 0], coude=86, main=[-40, 0, 0], poing=0, cuisseG=[-88, 9, 0], genouG=110, cuisseD=[-70, 10, 0], genouD=106, pied=[14])),
        (.1, P(bassin=[104, 0, 6], dos=[-10], torse=[-16, 0, 6], tete=[-30, 0, -6], brasG=[62, 16, 0], brasD=[54, 18, 0], coude=3, main=[-76, 0, 0], poing=0, epaule=[-20, 4], cuisseG=[-14, 6, 0], genouG=34, cuisseD=[18, 6, 0], genouD=16, pied=[58])),
        (.32, P(bassin=[126, 10, 12], dos=[-2], torse=[-6, 0, 10], tete=[-32, 0, -10], brasG=[46, 20, 0], brasD=[34, 24, 0], coude=18, main=[-50, 0, 0], poing=.05, epaule=[-10, 4], cuisseG=[-52, 7, 0], genouG=84, cuisseD=[10, 7, 0], genouD=46, pied=[54])),
        (.5, tour(P(BOULE, tete=[20]), 226)),
        (.66, P(bassin=[330], dos=[20], torse=[18], tete=[14], brasG=[24, 34, 0], coudeG=54, brasD=[-20, 34, 0], coudeD=70, poing=.3, cuisseG=[-116, 8, 0], genouG=84, piedG=[4], cuisseD=[-88, 10, 0], genouD=112, piedD=[22])),
        (.84, P(bassin=[354], dos=[10], torse=[10], tete=[10], brasG=[46, 30, 0], coudeG=24, brasD=[30, 30, 0], coudeD=32, poing=.1, cuisseG=[-74, 6, 0], genouG=24, piedG=[-10], cuisseD=[-44, 8, 0], genouD=70, piedD=[12])),
        (1, tour(ARRIVE_ASSISE, 360))], vent=4)


def rebonds():
    """Ses rebonds : elle plonge vers le bord jusqu'à .2, ses mains le tiennent jusqu'à .34, et l'explosion la relance de là."""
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

    # En balle : un salto sur les mains, mais elle en sort toute droite, les pieds devant, en tournant comme une balle, puis elle se ramasse. Le jeu a le miroir.
    ajout("Balle", 1.0, [
        (0, P(bassin=[18, 0, -8], dos=[4], torse=[2, 0, -10], tete=[-12, 0, 10], brasG=[-70, 18, 0], coudeG=70, brasD=[-104, 18, 0], coudeD=40, main=[10, 0, 0], poing=.1, cuisseG=[-20, 8, 0], genouG=60, cuisseD=[-52, 8, 0], genouD=70, pied=[24])),
        (.11, P(bassin=[84, -10, -6], dos=[-6], torse=[-8, 0, -12], tete=[-34, 0, 10], brasG=[-138, 13, 0], coudeG=30, brasD=[-156, 13, 0], coudeD=8, main=[-30, 0, 0], poing=0, cuisseG=[18, 7, 0], genouG=34, cuisseD=[-28, 7, 0], genouD=62, pied=[48])),
        (.2, P(bassin=[140, -8, 0], dos=[6], torse=[2], tete=[-26], bras=[-166, 13, 0], coude=26, main=[-62, 0, 0], poing=0, epaule=[0, 8], cuisseG=[0, 6, 0], genouG=40, cuisseD=[-34, 6, 0], genouD=70, pied=[48])),
        (.33, P(bassin=[178], dos=[20], torse=[12], tete=[-8], bras=[-150, 16, 0], coude=92, main=[-50, 0, 0], poing=0, epaule=[0, 10], cuisseG=[-104, 5, 0], genouG=126, cuisseD=[-108, 5, 0], genouD=128, pied=[18])),
        (.4, P(bassin=[226, 20, 0], dos=[-8], torse=[-12, 0, 10], tete=[-20, 0, 10], brasG=[-172, 11, 0], brasD=[-160, 13, 0], coude=4, main=[-72, 0, 0], poing=0, epaule=[0, 16], cuisseG=[4, 2, 0], genouG=4, cuisseD=[8, 2, 0], genouD=10, pied=[62])),
        (.52, P(bassin=[262, 150, 0], dos=[-4], torse=[-6, 0, 18], tete=[-10, 0, 24], brasG=[-50, 8, 34], coudeG=118, brasD=[-40, 8, 30], coudeD=112, poing=.8, cuisseG=[0, 2, 0], genouG=8, cuisseD=[6, 2, 0], genouD=16, pied=[60])),
        (.64, P(bassin=[290, 290, 0], dos=[2], torse=[0, 0, 14], tete=[-8, 0, 16], brasG=[-40, 10, 28], coudeG=112, brasD=[-24, 12, 24], coudeD=104, poing=.7, cuisseG=[-22, 4, 0], genouG=34, cuisseD=[-4, 4, 0], genouD=42, pied=[52])),
        (.77, P(bassin=[340, 366, 6], dos=[12], torse=[10, 0, 6], tete=[-4, 0, -8], brasG=[20, 32, 0], coudeG=50, brasD=[-24, 30, 0], coudeD=74, poing=.3, cuisseG=[-104, 9, 0], genouG=104, piedG=[16], cuisseD=[-50, 9, 0], genouD=104, piedD=[36])),
        (.89, P(bassin=[370, 360, 8], dos=[-2], torse=[-2, 0, 8], tete=[-14, 0, -8], brasG=[42, 30, 0], coudeG=26, brasD=[30, 30, 0], coudeD=34, poing=.1, cuisseG=[-86, 8, 0], genouG=98, piedG=[20], cuisseD=[-22, 8, 0], genouD=82, piedD=[40])),
        (1, tour(RETOMBE, 360, 360))], vent=6)


def en_l_air():
    """Après une explosion, tant que rien ne l'attend : des gestes lents, qui ne s'arrêtent jamais. Ses jambes n'alternent pas : elle ne court pas dans le vide."""
    # Elle se renverse : la poitrine s'ouvre vers le ciel, un genou monte, et elle passe lentement la tête en bas, les bras abandonnés derrière elle.
    ajout("Renversee", 1.25, [
        (0, tour(RETOMBE, 0)),
        (.16, P(bassin=[-26, 4, -8], dos=[-10], torse=[-20, 0, -10], tete=[-14, 0, 12], brasG=[52, 30, 0], coudeG=22, brasD=[30, 34, 0], coudeD=40, main=[-20, 0, 0], poing=.1, cuisseG=[-94, 8, 0], genouG=96, piedG=[24], cuisseD=[-14, 9, 0], genouD=54, piedD=[44])),
        (.36, P(bassin=[-104, 8, -14], dos=[-16], torse=[-24, 0, -8], tete=[-30, 0, 10], brasG=[-150, 34, 0], coudeG=30, brasD=[-112, 34, 0], coudeD=44, main=[-20, 0, 0], poing=.05, cuisseG=[-88, 9, 0], genouG=102, piedG=[34], cuisseD=[8, 8, 0], genouD=24, piedD=[56])),
        (.56, P(bassin=[-196, 4, -8], dos=[-6], torse=[-10, 0, 4], tete=[-24, 0, 0], brasG=[-156, 30, 0], coudeG=40, brasD=[-172, 26, 0], coudeD=20, main=[-20, 0, 0], poing=.05, cuisseG=[-70, 9, 0], genouG=108, piedG=[36], cuisseD=[-6, 8, 0], genouD=40, piedD=[54])),
        (.76, P(bassin=[-286, -4, 0], dos=[14], torse=[12, 0, 10], tete=[2, 0, -10], brasG=[-70, 28, 0], coudeG=66, brasD=[-104, 30, 0], coudeD=46, poing=.25, cuisseG=[-112, 9, 0], genouG=112, piedG=[20], cuisseD=[-66, 9, 0], genouD=92, piedD=[36])),
        (.9, P(bassin=[-340, 0, 4], dos=[8], torse=[6, 0, 6], tete=[0, 0, -6], brasG=[30, 32, 0], coudeG=48, brasD=[-8, 32, 0], coudeD=64, poing=.2, cuisseG=[-90, 9, 0], genouG=86, piedG=[14], cuisseD=[-46, 9, 0], genouD=92, piedD=[34])),
        (1, tour(RETOMBE, -360))], vent=5)

    # En toupie : ses épaules partent, ses hanches suivent, et ses jambes s'enroulent derrière. Un seul tour, penchée, les bras tout près d'elle. Le jeu a le miroir.
    ajout("Enroulee", 1.15, [
        (0, tour(RETOMBE, 0)),
        (.18, P(bassin=[18, -10, 44], dos=[4, 0, 10], torse=[0, 0, 34], tete=[-10, 0, 40], brasG=[46, 26, 0], coudeG=34, brasD=[-38, 12, 30], coudeD=96, main=[-16, 0, 0], poing=.4, cuisseG=[-46, 10, 0], genouG=96, piedG=[34], cuisseD=[-88, 9, 0], genouD=100, piedD=[18])),
        (.4, P(bassin=[24, -14, 156], dos=[0, 0, 8], torse=[-6, 0, 28], tete=[-14, 0, 40], brasG=[20, 18, 10], coudeG=88, brasD=[-20, 14, 30], coudeD=108, poing=.6, cuisseG=[-14, 7, 0], genouG=62, piedG=[48], cuisseD=[-60, 6, 0], genouD=104, piedD=[34])),
        (.62, P(bassin=[18, -6, 272], dos=[2, 0, 0], torse=[-4, 0, 14], tete=[-14, 0, 26], brasG=[34, 26, 0], coudeG=56, brasD=[12, 24, 10], coudeD=80, poing=.35, cuisseG=[-30, 8, 0], genouG=52, piedG=[46], cuisseD=[-22, 8, 0], genouD=88, piedD=[44])),
        (.82, P(bassin=[6, 4, 350], dos=[-6], torse=[-10, 0, -8], tete=[-10, 0, 2], brasG=[56, 30, 0], coudeG=16, brasD=[46, 32, 0], coudeD=24, main=[-26, 0, 0], poing=.05, cuisseG=[-82, 9, 0], genouG=74, piedG=[14], cuisseD=[-4, 9, 0], genouD=66, piedD=[44])),
        (1, tour(RETOMBE, 0, 0, 360))], vent=5)

    # Elle monte encore, ou plane : ses hanches roulent, son buste s'ouvre puis se ramasse, un genou devant.
    ajout("Portee", 1.2, [
        (0, P(bassin=[18, -9, 16], dos=[4], torse=[0, 0, 18], tete=[-14, 4, -24], brasG=[46, 28, 0], coudeG=26, brasD=[-28, 28, 0], coudeD=82, main=[-24, 0, 0], poing=.2, cuisseG=[-98, 9, 0], genouG=104, piedG=[20], cuisseD=[-14, 9, 0], genouD=76, piedD=[40])),
        (.27, P(bassin=[-10, 4, 2], dos=[-12], torse=[-20, 0, -4], tete=[-8, 0, 2], brasG=[66, 28, 0], coudeG=8, brasD=[48, 32, 0], coudeD=18, main=[-38, 0, 0], poing=.05, cuisseG=[-50, 9, 0], genouG=94, piedG=[34], cuisseD=[14, 9, 0], genouD=40, piedD=[52])),
        (.54, P(bassin=[10, 11, -16], dos=[4], torse=[0, 0, -22], tete=[-14, -5, 26], brasG=[-24, 28, 0], coudeG=82, brasD=[60, 28, 0], coudeD=12, main=[-28, 0, 0], poing=.15, cuisseG=[-84, 11, 0], genouG=78, piedG=[8], cuisseD=[-22, 11, 0], genouD=98, piedD=[42])),
        (.78, P(bassin=[32, 0, 0], dos=[18], torse=[16, 0, 2], tete=[-16, 0, -4], brasG=[10, 28, 0], coudeG=72, brasD=[4, 30, 0], coudeD=70, main=[-10, 0, 0], poing=.45, cuisseG=[-116, 9, 0], genouG=124, piedG=[18], cuisseD=[-66, 10, 0], genouD=112, piedD=[32]))], boucle=True, vent=6)

    # Elle retombe : les yeux vers le sol, l'air lui remonte les bras dans le dos et les genoux vers la poitrine.
    ajout("Retombe", .9, [
        (0, P(bassin=[26, -8, 12], dos=[12], torse=[8, 0, 14], tete=[0, 4, -18], brasG=[86, 30, 0], coudeG=10, brasD=[50, 34, 0], coudeD=44, main=[-20, 0, 0], poing=.1, cuisseG=[-98, 13, 0], genouG=94, piedG=[10], cuisseD=[-44, 14, 0], genouD=96, piedD=[30])),
        (.34, P(bassin=[10, 6, -4], dos=[-2], torse=[-10, 0, -4], tete=[8, 0, 2], brasG=[62, 38, 0], coudeG=32, brasD=[82, 32, 0], coudeD=8, main=[-26, 0, 0], poing=.05, cuisseG=[-66, 13, 0], genouG=64, piedG=[18], cuisseD=[-20, 13, 0], genouD=70, piedD=[38])),
        (.67, P(bassin=[30, 5, -10], dos=[16], torse=[14, 0, -14], tete=[-4, -4, 16], brasG=[50, 32, 0], coudeG=52, brasD=[70, 30, 0], coudeD=26, main=[-16, 0, 0], poing=.25, cuisseG=[-92, 14, 0], genouG=112, piedG=[16], cuisseD=[-70, 13, 0], genouD=106, piedD=[26]))], boucle=True, vent=2)


def charges():
    """En charge, comme un patineur : chaque explosion part d'une main, la jette de l'autre côté et lui étend la jambe, puis tout se ramasse et l'autre main prend la suite.
    Ses bras restent derrière elle. À 0, la main droite explose ; à .5, la gauche."""
    ramassee = P(depl=[-150, 0, 140], bassin=[48, -14, 8], dos=[12], torse=[8, -2, -14], tete=[-44, 6, 8], brasD=[46, 20, 0], coudeD=62, mainD=[-60, 0, 0], brasG=[58, 24, 0], coudeG=22, mainG=[-40, 0, 0], poing=0, epaule=[-12, 4],
                 cuisseD=[-98, 8, 0], genouD=120, piedD=[14], cuisseG=[-56, 12, 0], genouG=112, piedG=[38])
    ajout("Charge", .76, deux_fois(
        (0, ramassee),
        (.07, P(depl=[-35, 0, 230], bassin=[28, 17, -8], dos=[-8, 0, 4], torse=[-15, 4, 20], tete=[-24, -8, -14], brasD=[74, 32, 0], coudeD=2, mainD=[-78, 0, 0], brasG=[42, 22, 0], coudeG=62, mainG=[-40, 0, 0], poing=0, epauleD=[-24, 8], epauleG=[-8, 2],
                cuisseD=[18, 24, 0], genouD=14, piedD=[56], cuisseG=[-100, 6, 0], genouG=116, piedG=[16])),
        (.2, P(depl=[135, 0, 335], bassin=[30, 27, -6], dos=[-4, 0, 4], torse=[-10, 5, 14], tete=[-24, -14, -10], brasD=[62, 36, 0], coudeD=20, mainD=[-50, 0, 0], brasG=[36, 24, 0], coudeG=74, mainG=[-44, 0, 0], poing=.05, epaule=[-14, 5],
               cuisseD=[8, 30, 0], genouD=46, piedD=[52], cuisseG=[-88, 7, 0], genouG=106, piedG=[24])),
        (.37, P(depl=[195, 0, 240], bassin=[41, 20, 0], dos=[6], torse=[0, 2, 0], tete=[-36, -10, 0], brasD=[58, 26, 0], coudeD=30, mainD=[-40, 0, 0], brasG=[40, 21, 0], coudeG=72, mainG=[-54, 0, 0], poing=.05, epaule=[-12, 4],
                cuisseD=[-24, 20, 0], genouD=100, piedD=[44], cuisseG=[-84, 8, 0], genouG=112, piedG=[24]))), boucle=True, vent=14)

    # De temps en temps, un tour complet au ras du sol, le long de sa route : la main droite la lance, la gauche la relance à mi-chemin. Le jeu a le miroir.
    ajout("Charge vrille", .76, [
        (0, ramassee),
        (.07, P(depl=[-30, 0, 250], bassin=[38, 26, -4], dos=[-8, 0, 4], torse=[-14, 4, 22], tete=[-30, -8, -10], brasD=[74, 30, 0], coudeD=2, mainD=[-78, 0, 0], brasG=[20, 18, 14], coudeG=94, mainG=[-30, 0, 0], poingD=0, poingG=.4, epauleD=[-24, 8],
                cuisseD=[18, 14, 0], genouD=18, piedD=[56], cuisseG=[-60, 6, 0], genouG=100, piedG=[34])),
        (.22, P(depl=[30, 0, 410], bassin=[62, 92, 0], dos=[-8, 0, 2], torse=[-12, 0, 18], tete=[-34, 0, -8], brasD=[62, 22, 0], coudeD=16, mainD=[-50, 0, 0], brasG=[0, 14, 24], coudeG=108, poing=.4, cuisseD=[16, 7, 0], genouD=44, piedD=[54], cuisseG=[-20, 7, 0], genouG=74, piedG=[46])),
        (.37, P(depl=[50, 0, 440], bassin=[68, 172, 0], dos=[-4], torse=[-6, 0, 4], tete=[-30, 0, 0], brasD=[50, 20, 0], coudeD=40, brasG=[26, 18, 6], coudeG=82, mainG=[-40, 0, 0], poing=.2, cuisseD=[-14, 7, 0], genouD=74, piedD=[48], cuisseG=[8, 7, 0], genouG=56, piedG=[52])),
        (.5, P(depl=[40, 0, 400], bassin=[64, 236, 0], dos=[4], torse=[2, 0, -10], tete=[-30, 0, 6], brasG=[42, 20, 0], coudeG=64, mainG=[-60, 0, 0], brasD=[30, 18, 8], coudeD=76, poing=.05, cuisseG=[-46, 7, 0], genouG=94, piedG=[36], cuisseD=[-34, 8, 0], genouD=92, piedD=[40])),
        (.57, P(depl=[20, 0, 400], bassin=[56, 272, 0], dos=[-8], torse=[-14, 0, -18], tete=[-32, 0, 10], brasG=[76, 24, 0], coudeG=2, mainG=[-78, 0, 0], epauleG=[-24, 8], brasD=[14, 18, 14], coudeD=96, poingG=0, poingD=.4, cuisseG=[16, 10, 0], genouG=22, piedG=[56], cuisseD=[-56, 7, 0], genouD=100, piedD=[34])),
        (.72, P(depl=[-40, 0, 340], bassin=[44, 330, 2], dos=[-2], torse=[-6, 0, -12], tete=[-32, 0, 8], brasG=[66, 30, 0], coudeG=16, mainG=[-48, 0, 0], brasD=[36, 24, 0], coudeD=76, mainD=[-44, 0, 0], poing=.1, cuisseG=[8, 14, 0], genouG=56, piedG=[50], cuisseD=[-88, 8, 0], genouD=108, piedD=[22])),
        (.87, P(depl=[-160, 0, 235], bassin=[43, 350, 5], dos=[7], torse=[2, -1, -8], tete=[-38, 4, 6], brasG=[60, 26, 0], coudeG=24, mainG=[-40, 0, 0], brasD=[42, 22, 0], coudeD=70, mainD=[-54, 0, 0], poing=.05, epaule=[-10, 4], cuisseG=[-26, 16, 0], genouG=98, piedG=[44], cuisseD=[-90, 8, 0], genouD=114, piedD=[20])),
        (1, tour(ramassee, 0, 360))], vent=14)

    # Elle arrive face à un mur : un pied s'y pose à plat, elle s'y écrase, et tout se retourne vers le haut, les paumes armées sous elle. Le jeu a le miroir.
    ajout("Pied au mur", .3, [
        (0, P(depl=[0, 0, 30], bassin=[14, 0, -10], dos=[-4], torse=[-8, 0, -12], tete=[-14, 0, 14], brasG=[60, 24, 0], brasD=[52, 28, 0], coude=16, main=[-44, 0, 0], poing=.05, cuisseG=[-98, 5, 0], genouG=30, piedG=[-26], cuisseD=[6, 10, 0], genouD=70, piedD=[46])),
        (.36, P(depl=[0, 0, -80], bassin=[2, 0, 6], dos=[18], torse=[18, 0, 8], tete=[-34, 0, -6], brasG=[44, 26, 0], brasD=[34, 28, 0], coude=48, main=[-50, 0, 0], poing=0, cuisseG=[-112, 6, 0], genouG=92, piedG=[-36], cuisseD=[-56, 10, 0], genouD=108, piedD=[30])),
        (.7, P(depl=[0, 0, -110], bassin=[-10, 0, 8], dos=[18], torse=[14, 0, 8], tete=[-56, 0, -8], bras=[18, 22, 0], coude=70, main=[-60, 0, 0], poing=0, epaule=[0, 12], cuisseG=[-116, 6, 0], genouG=108, piedG=[-36], cuisseD=[-84, 9, 0], genouD=118, piedD=[20])),
        (1, P(depl=[0, 0, -70], bassin=[-14, 0, 4], dos=[8], torse=[4], tete=[-46, 0, 0], bras=[16, 20, 0], coude=40, main=[-70, 0, 0], poing=0, epaule=[0, 4], cuisseG=[-96, 6, 0], genouG=84, piedG=[-20], cuisseD=[-80, 9, 0], genouD=104, piedD=[24]))], vent=2)

    # Droit vers le haut d'un mur, par bonds d'un pied sur l'autre : le buste loin de lui, le regard en haut. À 0, la main droite explose et le pied droit pousse ; à .5, la gauche.
    ajout("Charge murale", .76, deux_fois(
        (0, P(depl=[-55, 0, -40], bassin=[-4, -8, 8], dos=[12], torse=[12, 0, -14], tete=[-40, 6, 8], brasD=[14, 18, 0], coudeD=66, mainD=[-60, 0, 0], brasG=[28, 20, 0], coudeG=18, mainG=[-50, 0, 0], poing=0,
              cuisseD=[-106, 8, 0], genouD=108, piedD=[-10], cuisseG=[-46, 10, 0], genouG=88, piedG=[40])),
        (.07, P(depl=[-10, 0, 20], bassin=[-22, 12, -8], dos=[-8, 0, 4], torse=[-14, 4, 20], tete=[-18, -8, -14], brasD=[28, 26, 0], coudeD=2, mainD=[-80, 0, 0], brasG=[10, 22, 0], coudeG=72, mainG=[-50, 0, 0], poing=0, epauleD=[0, -10],
                cuisseD=[-10, 10, 0], genouD=6, piedD=[46], cuisseG=[-108, 8, 0], genouG=104, piedG=[4])),
        (.2, P(depl=[50, 0, 60], bassin=[-24, 15, -6], dos=[-4, 0, 4], torse=[-10, 4, 14], tete=[-18, -10, -10], brasD=[32, 30, 0], coudeD=18, mainD=[-56, 0, 0], brasG=[6, 24, 0], coudeG=80, mainG=[-50, 0, 0], poing=.05,
               cuisseD=[2, 14, 0], genouD=34, piedD=[52], cuisseG=[-100, 9, 0], genouG=96, piedG=[4])),
        (.37, P(depl=[75, 0, 15], bassin=[-12, 8, 0], dos=[6], torse=[4, 2, 0], tete=[-32, -8, 0], brasD=[30, 22, 0], coudeD=26, mainD=[-50, 0, 0], brasG=[10, 20, 0], coudeG=74, mainG=[-56, 0, 0], poing=.05,
                cuisseD=[-24, 12, 0], genouD=78, piedD=[46], cuisseG=[-104, 8, 0], genouG=106, piedG=[-4]))), boucle=True, vent=4)


def montees():
    """Droit vers le haut : son super saut, et ce qui l'envoie au-dessus d'un mur."""
    pliee = P(depl=[0, 0, -150], bassin=[44], dos=[18], torse=[10], tete=[-52], bras=[50, 22, 0], coude=52, main=[-40, 0, 0], poing=.1, cuisseG=[-112, 12, 0], genouG=122, cuisseD=[-100, 12, 0], genouD=124, pied=[16])
    fleche = P(bassin=[2, 0, 6], dos=[-10], torse=[-16, 0, 4], tete=[-32, 0, -4], bras=[14, 12, 0], coude=2, main=[-80, 0, 0], poing=0, epaule=[0, -14], cuisseG=[6, 2, 0], genouG=6, cuisseD=[12, 2, 0], genouD=14, pied=[62])
    # Une fusée : toute droite, elle part en vrille, les jambes serrées. Puis la vrille se fatigue, elle s'ouvre, et retombe.
    ajout("Fusee", 1.25, [
        (0, pliee),
        (.05, P(bassin=[14, 0, -14], dos=[-4], torse=[-8, 0, -8], tete=[-36, 0, 12], bras=[18, 16, 0], coude=10, main=[-78, 0, 0], poing=0, epaule=[0, -10], cuisseG=[-20, 5, 0], genouG=34, cuisseD=[2, 5, 0], genouD=20, pied=[50])),
        (.13, fleche),
        (.27, tour(P(fleche, tete=[-28, 0, 18]), 2, 0, 170)),
        (.41, tour(P(fleche, brasG=[24, 14, 0], coudeG=14, cuisseG=[-12, 3, 0], genouG=30, tete=[-22, 0, 18]), 4, 2, 372)),
        (.56, P(bassin=[-4, 4, 556], dos=[-10], torse=[-16, 0, 10], tete=[-16, 0, 12], brasG=[44, 28, 0], coudeG=24, brasD=[24, 26, 0], coudeD=44, main=[-34, 0, 0], poing=.1, cuisseG=[-66, 7, 0], genouG=88, piedG=[30], cuisseD=[10, 6, 0], genouD=36, piedD=[52])),
        (.72, P(bassin=[-10, -4, 672], dos=[-8], torse=[-14, 0, -6], tete=[-8, 0, 0], brasG=[60, 32, 0], coudeG=12, brasD=[46, 34, 0], coudeD=22, main=[-26, 0, 0], poing=.05, cuisseG=[-88, 9, 0], genouG=84, piedG=[16], cuisseD=[-2, 9, 0], genouD=62, piedD=[46])),
        (.87, P(bassin=[8, 0, 716], dos=[8], torse=[8, 0, -4], tete=[-2, 0, 2], brasG=[20, 30, 0], coudeG=52, brasD=[40, 30, 0], coudeD=34, poing=.25, cuisseG=[-98, 9, 0], genouG=106, piedG=[16], cuisseD=[-52, 9, 0], genouD=100, piedD=[32])),
        (1, tour(RETOMBE, 0, 0, 720))], vent=3)

    # Une fusée qui bascule : droite d'abord, puis elle se cambre et passe lentement la tête en bas, un genou monté.
    ajout("Fusee cambree", 1.3, [
        (0, pliee),
        (.05, P(bassin=[14, 0, 12], dos=[-4], torse=[-8, 0, 8], tete=[-36, 0, -10], bras=[18, 16, 0], coude=10, main=[-78, 0, 0], poing=0, epaule=[0, -10], cuisseG=[2, 5, 0], genouG=20, cuisseD=[-20, 5, 0], genouD=34, pied=[50])),
        (.13, miroir(fleche)),
        (.3, P(bassin=[-10, 0, -4], dos=[-14], torse=[-22, 0, -4], tete=[-30, 0, 4], brasG=[24, 20, 0], brasD=[34, 24, 0], coude=8, main=[-62, 0, 0], poing=0, epaule=[0, -8], cuisseG=[-30, 5, 0], genouG=56, piedG=[42], cuisseD=[20, 5, 0], genouD=22, piedD=[60])),
        (.47, P(bassin=[-70, 4, -8], dos=[-16], torse=[-26, 0, -6], tete=[-32, 0, 8], brasG=[-118, 28, 0], coudeG=36, brasD=[-150, 24, 0], coudeD=16, main=[-20, 0, 0], poing=.05, cuisseG=[-86, 8, 0], genouG=102, piedG=[30], cuisseD=[14, 6, 0], genouD=20, piedD=[60])),
        (.63, P(bassin=[-168, 6, -10], dos=[-10], torse=[-14, 0, 0], tete=[-28, 0, 2], brasG=[-152, 28, 0], coudeG=34, brasD=[-168, 24, 0], coudeD=18, main=[-20, 0, 0], poing=.05, cuisseG=[-80, 8, 0], genouG=108, piedG=[34], cuisseD=[4, 7, 0], genouD=30, piedD=[56])),
        (.79, P(bassin=[-270, 0, -4], dos=[12], torse=[10, 0, 8], tete=[0, 0, -8], brasG=[-78, 28, 0], coudeG=62, brasD=[-104, 28, 0], coudeD=46, poing=.25, cuisseG=[-112, 9, 0], genouG=116, piedG=[20], cuisseD=[-60, 9, 0], genouD=92, piedD=[36])),
        (.92, P(bassin=[-338, 0, 2], dos=[8], torse=[8, 0, 6], tete=[0, 0, -6], brasG=[24, 30, 0], coudeG=52, brasD=[-10, 30, 0], coudeD=62, poing=.25, cuisseG=[-90, 9, 0], genouG=92, piedG=[14], cuisseD=[-48, 9, 0], genouD=92, piedD=[32])),
        (1, tour(RETOMBE, -360))], vent=3)

    # Au-dessus d'un mur : étirée d'un coup, puis un salto arrière en boule, haut dans le ciel, et elle s'ouvre.
    ajout("Chandelle", .95, [
        (0, P(bassin=[18, 0, 10], dos=[16], torse=[14, 0, 10], tete=[-38, 0, -12], bras=[12, 22, 0], coude=70, main=[-46, 0, 0], poing=0, epaule=[0, 12], cuisseG=[-86, 9, 0], genouG=116, cuisseD=[-104, 9, 0], genouD=124, pied=[18])),
        (.08, P(bassin=[2, 0, -4], dos=[-12], torse=[-18, 0, -4], tete=[-34, 0, 6], brasG=[12, 15, 0], brasD=[16, 13, 0], coude=2, main=[-80, 0, 0], poing=0, epaule=[0, -14], cuisseG=[16, 4, 0], genouG=22, cuisseD=[6, 4, 0], genouD=8, pied=[60])),
        (.24, P(bassin=[-14, 0, -4], dos=[-14], torse=[-20, 0, -4], tete=[-26, 0, 4], brasG=[26, 22, 0], brasD=[18, 20, 0], coude=16, main=[-56, 0, 0], poing=.05, cuisseG=[4, 5, 0], genouG=54, cuisseD=[-34, 5, 0], genouD=66, pied=[52])),
        (.4, tour(P(BOULE, dos=[16], torse=[14], tete=[8], brasG=[-30, 14, 0], brasD=[-40, 12, 0], coude=76, cuisseG=[-96, 8, 0], genouG=112, cuisseD=[-110, 9, 0], genouD=120, pied=[24]), -96)),
        (.55, tour(BOULE, -218)),
        (.7, P(bassin=[-322, 0, -4], dos=[10], torse=[6, 0, -6], tete=[-2, 0, 6], brasG=[-40, 30, 0], coudeG=66, brasD=[-14, 32, 0], coudeD=54, poing=.3, cuisseG=[-62, 9, 0], genouG=104, piedG=[34], cuisseD=[-98, 9, 0], genouD=88, piedD=[14])),
        (.85, P(bassin=[-352, 0, -6], dos=[-6], torse=[-10, 0, -8], tete=[-10, 0, 8], brasG=[44, 32, 0], coudeG=24, brasD=[58, 30, 0], coudeD=14, main=[-26, 0, 0], poing=.05, cuisseG=[-12, 9, 0], genouG=72, piedG=[44], cuisseD=[-84, 9, 0], genouD=80, piedD=[14])),
        (1, tour(miroir(RETOMBE), -360))], vent=3)


def en_vol():
    """Le vol court : penchée sur ses deux explosions, qui claquent une main après l'autre. Ses hanches se balancent, et ses jambes suivent avec du retard."""
    suite = []
    for i in range(8):
        a = i / 8 * 2 * np.pi
        roule, suit, traine = np.sin(a), np.sin(a - .8), np.sin(a - 1.5)
        G, D = (1, 0) if i % 2 == 0 else (0, 1)                      # la main qui claque
        suite.append((i / 8, P(depl=[70 * roule, 0, 24 * np.cos(2 * a)], bassin=[14 + 5 * np.cos(a), 13 * roule, 9 * suit], dos=[-2, 0, -3 * roule], torse=[-6 - 4 * G + 4 * D, -5 * roule, -13 * suit], tete=[-22, -8 * roule, 6 * suit],
                               brasG=[20 + 12 * G, 26 + 5 * roule, 0], coudeG=4 + 26 * D, mainG=[-76 + 16 * D, 0, 0], brasD=[20 + 12 * D, 26 - 5 * roule, 0], coudeD=4 + 26 * G, mainD=[-76 + 16 * G, 0, 0], poing=0,
                               cuisseG=[-66 + 20 * suit, 9 + 7 * roule, 0], genouG=88 + 22 * traine, piedG=[28 + 10 * traine], cuisseD=[-14 + 20 * suit, 9 - 7 * roule, 0], genouD=54 + 26 * traine, piedD=[46 + 8 * traine])))
    ajout("Vol", .88, suite, boucle=True, vent=4, vague=.6)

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
    en_vol()
    return C
