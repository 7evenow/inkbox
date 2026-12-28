"""Les gestes des cinématiques : se balader en discutant, parler avec les mains, s'asseoir au bord d'un toit.

Tous les persos les partagent (même squelette). Le jeu les joue dans `src/cinematique/` : les marches bouclent à la vitesse écrite ici, les gestes
de la parole ne prennent que les bras et la tête, par-dessus la marche ou l'assise. Réglages des poses : voir animations.py. Les places des mains :
à sa gauche, devant lui, vers le haut, depuis le sol, en mètres.
"""
import math

import numpy as np

import animations
from animations import LIBRE, TAU, ajoute, complet, foulee, pose
from animations_rue import M, mains

C = {}
ECH = 1.70 / 948

# Debout, détendu : le repos d'où partent tous les gestes de la parole, et où ils reviennent.
I = pose(depl=[0, 0, -10], bassin=[0, 0, 0], dos=[2], torse=[2], tete=[0], bras=[0, 8, 0], coude=14, pas=[86, 0, 68], plante=[0, 10, 0], poing=.35)
# Les mains dans les poches de son jean : les poignets au bord de la poche, les doigts cachés dedans, les coudes un peu au large.
POCHE = mains(pose(I, poing=.8), g=(.128, .045, .725), d=(-.128, .045, .725))
BRAS = ("brasG", "brasD", "coudeG", "coudeD", "mainG", "mainD", "poingG", "poingD", "epauleG", "epauleD")


def ajout(nom, duree, suite, boucle=False, vitesse=0):
    """Les moments sont en parts de la durée."""
    C[nom] = (suite if callable(suite) else animations.cles(suite, boucle, duree)), duree, boucle, vitesse


def plus(P, **r):
    return ajoute(P, **pose(**r))


# ------------------------------------------------------------------ se balader
def balade(longueur, tenue, duree, corps, bras):
    """Un pas de promenade : plus court et plus posé que la marche du jeu. `corps` et `bras` disent comment chacun se tient, à l'instant u du cycle."""
    ratio = longueur / 400
    f = foulee(150 * ratio, longueur, tenue, [(0, -16), (.12, 0), (.5, 0), (.78, 16), (1, 38)],
               [(.66, -150 * ratio, 148, 46), (.78, -4, 124, 22), (.9, 156 * ratio, 100, -12)], (54, 60))

    def fn(u):
        P = complet(pose(**corps(u)))
        for c, d in (("G", 0), ("D", .5)):
            a, h, p, x = f(u + d)
            P["pas" + c], P["plante" + c] = np.array([x, a, h]), np.array([p, 9, 0])
        for k, v in bras(u).items():
            P[k] = np.array(np.atleast_1d(v), float)
        return complet(P)
    return fn, longueur / (tenue * duree) * ECH


def marches():
    # Lui : les mains dans les poches, les épaules qui roulent à peine, la tête qui reste droite.
    def corps_lui(u):
        c, s = math.cos(TAU * (u + .03)), math.sin(TAU * u)
        w = math.cos(2 * TAU * (u - .06))
        return dict(depl=[11 * math.sin(TAU * (u + .02)), 0, -14 - 8 * w], bassin=[2 + .6 * w, -3 * s, -8 * c], dos=[3, 2 * s, 4 * c],
                    torse=[2 + 1.2 * math.cos(2 * TAU * (u - .12)), 3 * s, 9 * c], tete=[-1 + 2 * math.cos(2 * TAU * (u - .18)), -1.5 * s, -7 * c], poing=.6)

    def bras_lui(u):
        r = {k: complet(POCHE)[k] for k in BRAS}
        s = math.sin(TAU * (u - .1))
        r["brasG"] = r["brasG"] + [2.2 * s, 0, 0]
        r["brasD"] = r["brasD"] + [-2.2 * s, 0, 0]
        return r
    fn, v = balade(320, .6, 1.04, corps_lui, bras_lui)
    ajout("Cine balade lui", 1.04, fn, True, v)

    # Elle : le pas plus dansant, les bras qui balancent, un peu de hanches.
    def corps_elle(u):
        c, s = math.cos(TAU * (u + .03)), math.sin(TAU * u)
        w = math.cos(2 * TAU * (u - .06))
        return dict(depl=[16 * math.sin(TAU * (u + .02)), 0, -12 - 13 * w], bassin=[3 + w, -7 * s, -11 * c], dos=[0, 4 * s, 6 * c],
                    torse=[-2 + 1.8 * math.cos(2 * TAU * (u - .12)), 6 * s, 15 * c], tete=[-4 + 3 * math.cos(2 * TAU * (u - .18)), -3 * s, -9 * c], poing=.3)

    def bras_elle(u):
        r = {}
        for c, d in (("G", 0), ("D", .5)):
            k = math.cos(TAU * (u + d - .05))
            r["bras" + c] = [3 + 19 * k, 14 + 2 * k, -4 + 4 * k]
            r["coude" + c] = [24 - 10 * math.cos(TAU * (u + d - .16))]
            r["main" + c] = [-9 * math.cos(TAU * (u + d - .26)), 0, 0]
            r["epaule" + c] = [-7 * k, 2]
            r["poing" + c] = [.3]
        return r
    fn, v = balade(320, .6, 1.04, corps_elle, bras_elle)
    ajout("Cine balade elle", 1.04, fn, True, v)


# ------------------------------------------------------------------ parler
def parole():
    """Des gestes courts, qui partent du repos et y reviennent : le jeu les mêle à la marche ou à l'assise."""
    # Il explique : la paume ouverte monte, marque deux temps, retombe.
    prepare = mains(plus(I, tete=[3, 0, -4]), d=(-.2, .2, .96))
    temps1 = mains(plus(I, torse=[2, 0, -5], tete=[5, 3, -6], poingD=-.3), d=(-.25, .34, 1.06))
    retient = mains(plus(I, tete=[1, 2, -4], poingD=-.25), d=(-.2, .28, 1.02))
    temps2 = mains(plus(I, torse=[1, 0, -3], tete=[5, -2, -2], poingD=-.3), d=(-.32, .28, 1.04))
    ajout("Cine explique", 2.6, [(0, I), (.16, prepare), (.34, temps1), (.47, retient), (.6, temps2), (.76, retient), (1, I)])

    # Les deux mains : « et voilà le problème ».
    deux = mains(plus(I, torse=[4, 0, 0], tete=[6, 0, 0], poing=-.3), g=(.24, .3, 1.02), d=(-.24, .3, 1.02))
    ajout("Cine insiste", 2.2, [(0, I), (.22, mains(plus(I, poing=-.1), g=(.18, .2, .95), d=(-.18, .2, .95))), (.42, deux), (.55, plus(deux, brasG=[5, 0, 0], brasD=[5, 0, 0], tete=[5, 0, 0])), (.66, deux), (1, I)])

    # Les épaules qui montent, les paumes en l'air, la tête penchée.
    hausse = mains(plus(I, epaule=[0, 24], torse=[-3, 0, 0], tete=[-4, 9, 0], poing=-.35), g=(.36, .18, .98), d=(-.36, .18, .98))
    ajout("Cine hausse", 1.9, [(0, I), (.3, hausse), (.56, plus(hausse, tete=[2, 2, 0])), (1, I)])

    # Il montre là-haut, devant : le regard suit le bras.
    vise = mains(plus(I, torse=[-6, 0, -14], tete=[-20, 0, 8], poingD=.45), d=(-.3, .5, 1.5))
    ajout("Cine pointe", 2.4, [(0, I), (.14, mains(I, d=(-.22, .14, .9))), (.34, vise), (.44, plus(vise, brasD=[-4, 0, 0])), (.54, vise), (.74, plus(vise, tete=[14, 0, -18])), (1, I)])

    # « Moi ? » : la main sur la poitrine.
    moi = mains(plus(I, torse=[-4, 0, 0], tete=[-6, 7, 0], poingD=-.2, epauleD=[6, 6]), d=(-.02, .2, 1.14))
    ajout("Cine moi", 2.0, [(0, I), (.28, moi), (.4, plus(moi, brasD=[-5, 0, 0])), (.5, moi), (.66, moi), (1, I)])

    # Les mains croisées derrière la nuque, les coudes au large.
    nuque = mains(plus(I, torse=[-9, 0, 0], tete=[-8, 0, 0], epaule=[-4, 18], poing=.2), g=(.14, -.13, 1.47), d=(-.14, -.13, 1.47))
    ajout("Cine nuque", 3.8, [(0, I), (.18, mains(I, g=(.28, .1, 1.1), d=(-.28, .1, 1.1))), (.34, nuque), (.52, plus(nuque, tete=[4, 8, 0], torse=[0, 4, 0])), (.72, plus(nuque, tete=[0, -6, 0], torse=[0, -3, 0])), (.86, mains(I, g=(.28, .1, 1.1), d=(-.28, .1, 1.1))), (1, I)])

    # Deux doigts à la tempe, qui s'envolent : « salut ». De la main gauche : la droite passerait devant son visage, la caméra étant de ce côté.
    tempe = mains(plus(I, tete=[4, -8, 0], torse=[0, 0, 6], poingG=.55), g=(.2, .14, 1.45))
    envol = mains(plus(I, tete=[-6, -4, 0], torse=[-2, 0, 2], poingG=.1), g=(.38, .26, 1.46))
    ajout("Cine salut", 1.6, [(0, I), (.28, tempe), (.42, tempe), (.56, envol), (.68, envol), (1, I)])

    # Elle rit : les épaules sautent, la tête part en arrière.
    haut = plus(I, torse=[-9, 0, 0], tete=[-16, 6, 0], epaule=[0, 14])
    bas = plus(I, torse=[4, 0, 0], tete=[4, 2, 0], epaule=[0, 2])
    ajout("Cine rit", 1.8, [(0, I), (.16, haut), (.28, bas), (.4, haut), (.52, bas), (.64, plus(haut, torse=[3, 0, 0])), (1, I)])


# ------------------------------------------------------------------ attendre
def attente():
    """Lui, au bout du pont : sur une jambe, les mains dans les poches, il guette, regarde sa ville, revient au pont."""
    base = pose(POCHE, depl=[-22, 0, -16], bassin=[0, -4, 6], dos=[2, 3, -2], torse=[0, 3, -5], tete=[2, -4, 2], pasG=[100, 34, 68], planteG=[0, 24, 0], pasD=[76, -8, 68], planteD=[0, 10, 0])
    ajout("Cine attend", 8.0, [
        (0, base),
        (.12, plus(base, depl=[0, 0, 6], torse=[-2, 0, 0], tete=[-2, 0, 0])),
        (.26, plus(base, tete=[-6, 0, 44], torse=[0, 0, 12])),
        (.38, plus(base, tete=[-9, -4, 48], torse=[0, 0, 13], depl=[0, 0, 4])),
        (.52, plus(base, depl=[26, 0, 2], bassin=[0, 7, -10], dos=[0, -5, 0], tete=[10, 6, -8])),
        (.66, plus(base, depl=[30, 0, -2], bassin=[0, 8, -10], dos=[0, -6, 0], tete=[14, 4, -4])),
        (.78, plus(base, tete=[-12, 2, -34], torse=[-2, 0, -8])),
        (.9, plus(base, tete=[-4, 0, -28], torse=[0, 0, -6], depl=[0, 0, 4]))], True)


# ------------------------------------------------------------------ assis au bord d'un toit
# Les hanches restent à leur hauteur de repos (0,75 m) : le jeu pose le corps pour qu'elles soient sur le rebord.
ASSIS = pose(LIBRE, depl=[0, 0, 0], bassin=[-6], dos=[6], torse=[8], tete=[-2], cuisse=[-86, 9, 3], genou=84, pied=[8], poing=.15)


def assis():
    # Lui : penché en avant, les mains de chaque côté sur le rebord ; une jambe puis l'autre se balance.
    lui = mains(plus(ASSIS, torse=[6, 0, 0], epaule=[4, 10]), g=(.27, -.02, .7), d=(-.27, -.02, .7))

    def bouge(P, u, ampleur_g, ampleur_d, dephase, **r):
        Q = complet(P)
        a, b = math.sin(TAU * u), math.sin(TAU * u - dephase)
        Q["genouG"] = Q["genouG"] + ampleur_g * a
        Q["genouD"] = Q["genouD"] + ampleur_d * b
        Q["piedG"] = Q["piedG"] + [7 * math.sin(TAU * u - 1.1), 0, 0]
        Q["piedD"] = Q["piedD"] + [7 * math.sin(TAU * u - dephase - 1.1), 0, 0]
        souffle = math.sin(TAU * 2 * u)
        Q["torse"] = Q["torse"] + [1.6 * souffle, 0, 0]
        Q["tete"] = Q["tete"] + [-1.4 * math.sin(TAU * 2 * u - .7), 0, 0]
        for k, v in r.items():
            Q[k] = Q[k] + np.r_[v, np.zeros(len(Q[k]) - len(v))]
        return Q
    ajout("Cine assis lui", 4.6, lambda u: bouge(lui, u, 13, 6, 2.2), True)

    # Lui, pensif : les coudes sur les cuisses, les mains jointes.
    pensif = mains(plus(ASSIS, bassin=[8, 0, 0], dos=[14], torse=[14], tete=[-18], epaule=[10, 0]), g=(.04, .34, .94), d=(-.04, .34, .94))
    ajout("Cine assis pensif", 5.0, lambda u: bouge(pensif, u, 6, 5, 2.6, poingG=[.35], poingD=[.5]), True)

    # Elle : renversée sur ses mains, le nez en l'air, les jambes qui battent.
    elle = mains(plus(ASSIS, bassin=[-8, 0, 0], dos=[-8], torse=[-10], tete=[-4, 7, 0], epaule=[-10, 10]), g=(.25, -.25, .69), d=(-.25, -.25, .69))
    ajout("Cine assis elle", 3.2, lambda u: bouge(elle, u, 24, 24, math.pi), True)

    # Elle, redressée vers lui : une main sur le rebord, l'autre sur la cuisse.
    droite = mains(plus(ASSIS, torse=[2, 0, 0]), g=(.27, -.04, .7), d=(-.12, .24, .83))
    ajout("Cine assis droite", 3.6, lambda u: bouge(droite, u, 12, 16, math.pi), True)


def clips():
    marches()
    parole()
    attente()
    assis()
    return C
