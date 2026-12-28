"""Les gestes de la scène du duel, sur le toit du parking : se toiser, accuser, ricaner, sortir ses mains, puis se poser, glisser,
s'écraser, rester affalé et se relever.

Tous les persos les partagent (même squelette). Le jeu les joue dans `src/cinematique/duel/`. Les coups, les parades et les vols viennent
des persos eux-mêmes et des mannequins : ici, seulement ce qui manquait. Réglages des poses : voir animations.py. Les places des mains :
à sa gauche, devant lui, vers le haut, depuis le sol, en mètres.
"""
import math

import numpy as np

import animations
from animations import LIBRE, TAU, ajoute, complet, pose
from animations_rue import M, mains

C = {}


def ajout(nom, duree, suite, boucle=False):
    """Les moments sont en parts de la durée."""
    C[nom] = (suite if callable(suite) else animations.cles(suite, boucle, duree)), duree, boucle, 0


def plus(P, **r):
    return ajoute(P, **pose(**r))


def vivant(P, souffle=1.0, **r):
    """Une pose tenue qui respire : jamais de statue. `r` : ce qui bat en plus, par réglage, en amplitude."""
    base = complet(P)

    def fn(u):
        Q = {k: v.copy() for k, v in base.items()}
        a, b = math.sin(TAU * u), math.sin(TAU * u - .9)
        Q["torse"] = Q["torse"] + [2.2 * souffle * a, 0, 0]
        Q["tete"] = Q["tete"] + [-1.2 * souffle * b, 0, 0]
        for c in "GD":
            Q["epaule" + c] = Q["epaule" + c] + [0, 2.5 * souffle * a]
        Q["depl"] = Q["depl"] + [0, 0, -4 * souffle * (1 + a) / 2]
        for k, v in r.items():
            Q[k] = Q[k] + np.r_[v, np.zeros(len(Q[k]) - len(v))] * b
        return Q
    return fn


# Debout, droit, les bras le long du corps.
I = pose(depl=[0, 0, -10], torse=[2], bras=[0, 8, 0], coude=14, pas=[86, 0, 68], plante=[0, 10, 0], poing=.35)
# Il n'a pas encore sorti les mains de ses poches.
POCHE = mains(pose(I, poing=.8), g=(.128, .045, .725), d=(-.128, .045, .725))


# ------------------------------------------------------------------ se parler
def parole():
    # Il la toise : campé, les poings serrés bas, la tête en avant.
    toise = mains(pose(I, depl=[0, 6, -26], bassin=[3, 0, 0], dos=[6], torse=[8], tete=[2], epaule=[4, 14], poing=1, pasG=[104, 34, 68], planteG=[0, 18, 0], pasD=[104, -34, 68], planteD=[0, 18, 0]),
                  g=(.3, .03, .78), d=(-.3, .03, .78))
    ajout("Duel toise", 2.6, vivant(toise, 1.4, poingG=[.0]), True)

    # Le doigt qui accuse : le bras part sec, tout le buste suit, puis retombe.
    arme_ = mains(pose(toise, torse=[2, 0, -10], tete=[0, 0, 6], poingD=.6), d=(-.2, .1, 1.12))
    pointe = mains(pose(toise, depl=[0, 40, -34], bassin=[6, 0, 14], dos=[8, 0, 6], torse=[10, 0, 16], tete=[-2, 0, -10], poingD=.55), d=(-.1, .62, 1.22))
    ajout("Duel accuse", 2.4, [(0, toise), (.1, arme_), (.2, pointe), (.3, plus(pointe, brasD=[5, 0, 0])), (.42, pointe), (.66, plus(pointe, torse=[2, 0, 0], tete=[4, 0, 0])), (1, toise)])

    # Le poing qui monte devant sa poitrine, serré à en trembler.
    monte = mains(pose(toise, torse=[10, 0, 12], tete=[12, 0, -4], poing=1), d=(-.08, .24, 1.06))
    ajout("Duel poing", 2.4, [(0, toise), (.2, monte), (.3, plus(monte, brasD=[2, 0, 0], tete=[2, 0, 0])), (.38, monte), (.46, plus(monte, brasD=[2, 0, 0])), (.54, monte),
                              (.76, plus(monte, tete=[-14, 0, 6])), (1, toise)])

    # Il baisse la tête, les épaules sautent d'un rire sans joie, puis il la regarde de haut.
    bas = pose(POCHE, dos=[6], torse=[8], tete=[24, 0, 0])
    saute = plus(bas, epaule=[0, 14], torse=[-3, 0, 0], tete=[-3, 0, 0])
    haut = pose(POCHE, torse=[-6, 0, 0], tete=[-14, 8, 0])
    ajout("Duel ricane", 2.8, [(0, POCHE), (.16, bas), (.24, saute), (.32, bas), (.4, saute), (.48, bas), (.7, haut), (.86, haut), (1, POCHE)])

    # Il sort les mains de ses poches, roule les épaules, fait craquer son cou d'un côté puis de l'autre.
    dehors = mains(pose(I, poing=.2), g=(.27, .08, .78), d=(-.27, .08, .78))
    roule = mains(pose(I, torse=[-10, 0, 0], tete=[-8, 0, 0], epaule=[-16, 20], poing=.1), g=(.36, -.14, .84), d=(-.36, -.14, .84))
    cou_g = pose(dehors, tete=[2, 24, 0], epauleD=[0, -6])
    cou_d = pose(dehors, tete=[2, -24, 0], epauleG=[0, -6])
    serre = mains(pose(dehors, depl=[0, 0, -22], torse=[8], tete=[8, 0, 0], poing=1), g=(.3, .12, .8), d=(-.3, .12, .8))
    ajout("Duel sort", 3.2, [(0, POCHE), (.16, dehors), (.3, roule), (.42, dehors), (.52, cou_g), (.6, cou_g), (.7, cou_d), (.78, cou_d), (.88, dehors), (1, serre)])

    # Sa garde à lui : de trois quarts, basse, la main gauche ouverte devant, la droite en arrière, prête à pousser son encre.
    pret = mains(pose(depl=[0, -10, -88], bassin=[6, 0, -30], dos=[8, 0, 8], torse=[10, 0, 10], tete=[2, 0, 16], poingG=.15, poingD=.9,
                      pasG=[104, 150, 68], planteG=[0, 4, 0], pasD=[120, -130, 68], planteD=[0, 46, 0]),
                 g=(.1, .46, 1.02), d=(-.44, -.16, .7))
    ajout("Duel pret", 1.8, vivant(pret, 1.6, brasG=[3, 0, 0]), True)

    # Du revers de la main, elle essuie sa bouche, et crache de côté.
    garde = mains(pose(I, depl=[0, 0, -30], torse=[10], tete=[10], poing=.8, pasG=[104, 40, 68], pasD=[104, -40, 68], planteD=[0, 24, 0]), g=(.28, .1, .8), d=(-.28, .1, .8))
    bouche = mains(pose(garde, tete=[14, -10, -14], poingD=.5), d=(.05, .2, 1.34))
    essuie = mains(pose(bouche, tete=[8, -4, 12]), d=(-.22, .2, 1.3))
    releve = pose(garde, tete=[-4, 0, 0], torse=[4])
    ajout("Duel essuie", 1.8, [(0, garde), (.22, bouche), (.34, bouche), (.5, essuie), (.66, releve), (1, releve)])


# ------------------------------------------------------------------ se battre
def chocs():
    # Tombé de haut : un genou presque au sol, un poing planté, puis il se redresse sans se presser.
    plie = mains(pose(depl=[0, 14, -300], bassin=[26, 0, 8], dos=[20], torse=[18, 0, 8], tete=[14], poing=1, pasG=[110, 120, 68], planteG=[0, 16, 0], pasD=[112, -150, 110], planteD=[52, 20, 0]),
                 d=(-.1, .4, .08), g=(.52, -.18, .62))
    ecrase = plus(plie, depl=[0, 0, -26], torse=[6, 0, 0], tete=[10, 0, 0])
    regarde = plus(plie, tete=[-44, 0, 0], torse=[-4, 0, 0])
    debout = mains(pose(I, depl=[0, 0, -20], torse=[4], poing=1, pasG=[104, 30, 68], pasD=[104, -30, 68]), g=(.3, .04, .78), d=(-.3, .04, .78))
    air = mains(pose(LIBRE, depl=[0, 0, 0], torse=[10], tete=[14], cuisseG=[-64, 14, 0], genouG=100, cuisseD=[-20, 14, 0], genouD=120, poing=.8), g=(.55, -.05, 1.28), d=(-.3, .3, 1.0))
    ajout("Duel tombe", .8, vivant(air, .6, genouG=[8], genouD=[10]), True)
    ajout("Duel atterrit", 2.0, [(0, ecrase), (.1, ecrase), (.26, plie), (.44, regarde), (.62, regarde), (1, debout)])

    # Repoussé : il glisse en arrière sur ses semelles, une main qui racle le sol.
    glisse = mains(pose(depl=[0, -40, -250], bassin=[22, 0, -18], dos=[20, 0, 6], torse=[20, 0, 8], tete=[-34, 0, 10], poingG=1, poingD=.05,
                        pasG=[108, 190, 68], planteG=[-18, 10, 0], pasD=[120, -150, 70], planteD=[20, 50, 0]),
                   d=(-.34, .26, .06), g=(.4, .26, .9))
    secoue = plus(glisse, depl=[0, 0, -16], torse=[5, 0, 0], tete=[6, 0, 0])
    ajout("Duel glisse", 1.4, [(0, secoue), (.12, glisse), (.24, secoue), (.4, glisse), (1, plus(glisse, depl=[0, 30, 30], tete=[10, 0, 0]))])

    # Il s'écrase dos contre quelque chose : cambré, les bras jetés, la tête qui part en arrière, puis tout retombe.
    cambre = pose(LIBRE, depl=[0, 0, -110], bassin=[-18], dos=[-18], torse=[-20], tete=[-30, 6, 0], brasG=[-64, 78, 0], brasD=[-50, 86, 0], coude=24, poing=.1,
                  cuisseG=[-62, 20, 0], genouG=52, cuisseD=[-34, 18, 0], genouD=30, pied=[24])
    rebond = pose(cambre, depl=[0, 46, -96], bassin=[4], dos=[10], torse=[16], tete=[26], brasG=[-70, 36, 0], brasD=[-60, 40, 0], coude=40, cuisseG=[-80, 20, 0], cuisseD=[-56, 18, 0])
    # Assis par terre contre la tôle, la tête qui pend.
    affale = mains(pose(LIBRE, depl=[0, 0, -318], bassin=[-20, 0, 6], dos=[8], torse=[14, 8, 0], tete=[34, 12, 0], poing=.3, cuisseG=[-108, 20, 0], genouG=28, cuisseD=[-98, 14, 0], genouD=104, pied=[-6]),
                   g=(.42, .12, .06), d=(-.26, .34, .5))
    ajout("Duel ecrase", 1.5, [(0, cambre), (.1, cambre), (.22, rebond), (.5, pose(affale, tete=[10, 0, 0], torse=[-4, 0, 0])), (.66, affale), (1, affale)])
    ajout("Duel affale", 3.0, vivant(affale, 1.8), True)

    # Il se relève : une main au sol, un genou, debout, et la tête qui remonte la dernière.
    appui_ = mains(pose(depl=[0, -20, -262], bassin=[30, 0, 16], dos=[18], torse=[14, 0, 14], tete=[22], poingG=.1, poingD=.8, pasG=[108, 130, 68], pasD=[108, -120, 100], planteD=[46, 20, 0]),
                   g=(.3, .34, .07), d=(-.16, .3, .56))
    genou = mains(pose(appui_, depl=[0, 0, -200], bassin=[16, 0, 4], dos=[12], torse=[12], tete=[18]), g=(.18, .34, .6), d=(-.3, .08, .66))
    monte = mains(pose(I, depl=[0, 0, -70], bassin=[10], dos=[10], torse=[10], tete=[14], poing=.8, pasG=[104, 50, 68], pasD=[104, -50, 68]), g=(.3, .08, .72), d=(-.3, .08, .72))
    droit = mains(pose(I, depl=[0, 0, -16], tete=[-6], poing=1, pasG=[104, 36, 68], pasD=[104, -36, 68]), g=(.3, .04, .8), d=(-.3, .04, .8))
    ajout("Duel debout", 2.2, [(0, affale), (.2, appui_), (.42, genou), (.66, monte), (.84, pose(droit, tete=[16, 0, 0])), (1, droit)])


def clips():
    parole()
    chocs()
    return C
