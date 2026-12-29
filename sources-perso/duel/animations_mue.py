"""Les gestes de la mue : sur le toit, entre la seconde phase et la dernière. À bout de forces, il se replie sur lui-même,
l'encre se referme, et il en sort dans sa dernière forme.

Le jeu les joue dans `src/cinematique/mue/`. Le reste de la scène vient des gestes du premier perso (`Flaque tentacules`,
`Tentacules poussent`, `Garde tentacules`, `Lame pousse`, `Garde lame`) : ici, seulement deux poses tenues, tirées des siennes.
Ses bras restent loin du corps : ce sont des tentacules, ils partent de l'épaule vers la main.

Même écriture que `animations_duel.py` : les places des mains sont à sa gauche,
devant lui, depuis le sol, en mètres.
"""
import animations
import numpy as np
from scipy.interpolate import PchipInterpolator

import animations
from animations import complet, pose
from animations_duel import plus, vivant
from animations_formes import GARDE_LAME, GARDE_TENTACULES

C = {}


def ajout(nom, duree, suite, boucle=False):
    C[nom] = (suite if callable(suite) else animations.cles(suite, boucle, duree)), duree, boucle, 0


def pivote(P, tour, pivot):
    """La même pose, tournée de `tour` degrés vers sa gauche autour d'un point du sol (à sa gauche, devant), en pixels."""
    Q = {k: v.copy() for k, v in complet(P).items()}
    a = np.radians(tour)
    c, s = np.cos(a), np.sin(a)

    def tourne(gauche, devant):
        x, y = gauche - pivot[0], devant - pivot[1]
        return pivot[0] + x * c + y * s, pivot[1] - x * s + y * c
    Q["depl"][0], Q["depl"][1] = tourne(Q["depl"][0], Q["depl"][1])
    for cote, sens in (("G", 1), ("D", -1)):
        gauche, devant = tourne(sens * Q["pas" + cote][0], Q["pas" + cote][1])
        Q["pas" + cote][0], Q["pas" + cote][1] = sens * gauche, devant
        Q["plante" + cote][1] += sens * tour
    Q["bassin"][2] += tour
    return Q


def trace():
    """Le cercle : un seul tour, bas et lent au départ, comme un coup de pinceau. Il se ramasse à l'envers, pose la pointe de sa
    lame au sol à sa droite, et pivote sur son pied gauche : la tête part la première, les épaules, les hanches, et la lame traîne.
    L'autre pied rase le sol. Il finit face à elle, là où il a commencé."""
    g = GARDE_LAME
    arme = pose(depl=[10, 30, -180], bassin=[20, 0, -10], dos=[10, 0, -6], torse=[14, 0, -14], tete=[-20, 0, 18], poing=1,
                pasG=[66, 96, 68], planteG=[0, 12, 0], pasD=[150, -190, 74], planteD=[10, 30, 0],
                brasD=[-34, 30, 0], coudeD=40, epauleD=[10, -6], brasG=[-40, 34, 0], coudeG=60)
    bas = pose(depl=[16, 40, -226], bassin=[20, -8, 0], dos=[9, -6, 0], torse=[11, -10, 0], tete=[-38, 0, 0], poing=1,
               pasG=[62, 100, 68], planteG=[0, 12, 0], pasD=[160, -176, 70], planteD=[6, 34, 0],
               brasD=[14, 85, 0], coudeD=6, epauleD=[0, -2], brasG=[-26, 78, 0], coudeG=24)
    pivot = (62, 100)
    # Le tour, puis la tête par rapport aux épaules (elle la garde d'abord sur elle, puis le devance), et les épaules.
    tour = PchipInterpolator([0, .14, .22, .3, .46, .62, .76, .86, 1], [0, -22, -30, -16, 100, 250, 352, 366, 360])
    tete = PchipInterpolator([0, .22, .34, .46, .56, .72, .86, 1], [0, 26, -34, -8, 44, 22, -4, 0])
    epaules = PchipInterpolator([0, .2, .34, .52, .72, .86, 1], [0, -10, 4, 16, 6, -4, 0])
    corps = animations.cles([(0, g), (.14, arme), (.27, bas), (.52, plus(bas, depl=[0, 0, -8], brasD=[0, -4, 0])), (.66, plus(bas, brasD=[0, 16, 0])), (.78, plus(bas, brasD=[0, 10, 0])),
                             (.89, plus(bas, depl=[-8, -10, 30], bassin=[-6], torse=[-6, 6, 0], tete=[10])), (1, g)], False, 3.6)

    def fn(u):
        P = corps(u)
        P["tete"] = np.r_[P["tete"][:2], P["tete"][2] + float(tete(u))]
        P["torse"] = np.r_[P["torse"][:2], P["torse"][2] + float(epaules(u))]
        return pivote(P, float(tour(u)), pivot)
    return fn


def clips():
    # À bout : sa garde à tentacules, affaissée. La tête tombe, le dos se voûte, le souffle est lourd.
    las = plus(GARDE_TENTACULES, depl=[10, 0, -46], bassin=[5, 3, -6], dos=[10, 3, 0], torse=[10, 5, 4], tete=[30, -5, -4], bras=[-4, 30, 0])
    ajout("Mue vacille", 1.9, vivant(las, 3.0, brasD=[4, 0, 0]), True)

    # Il se replie, d'après « Flaque tentacules » mais sans hâte : il ouvre grand, puis tout son poids descend et ses deux
    # tentacules s'abattent de chaque côté. La pose qui le laisse là est la sienne.
    plonge = pose(depl=[0, 10, -230], bassin=[36], dos=[14], torse=[16], tete=[-46], poing=.3, pasG=[160, 90, 68], planteG=[0, 28, 0],
                  pasD=[160, -50, 68], planteD=[0, 34, 0], bras=[-42, 80, 0], coude=6, epaule=[6, 4])
    ouvert = pose(depl=[0, 0, -40], bassin=[-4], dos=[-6], torse=[-12], tete=[-6], poing=.2, pasG=[130, 60, 68], planteG=[0, 24, 0],
                  pasD=[130, -40, 68], planteD=[0, 30, 0], bras=[-30, 100, 0], coude=24, epaule=[-4, 18])
    ajout("Mue plie", 2.2, [(0, las), (.3, ouvert), (.4, plus(ouvert, torse=[-4], tete=[-6])), (.64, plonge), (.76, plus(plonge, depl=[0, 0, -26], bassin=[4], torse=[4])),
                            (1, plus(plonge, depl=[0, 0, -22], bassin=[4], torse=[4]))])

    bas = plus(plonge, depl=[0, 0, -30], bassin=[4], dos=[8], torse=[6], tete=[62])
    ajout("Mue couve", 4.8, [(0, plus(plonge, depl=[0, 0, -22], bassin=[4], torse=[4])), (.14, plus(bas, tete=[-18])), (.3, bas),
                             (.42, plus(bas, torse=[-5], tete=[-4], depl=[0, 0, 10])), (.55, bas), (.67, plus(bas, torse=[-6], tete=[-4], depl=[0, 0, 12])),
                             (.78, bas), (.87, plus(bas, torse=[-7], depl=[0, 0, 14])), (1, plus(bas, depl=[0, 0, -14], torse=[6]))])

    # Sorti du cocon, il se redresse : la tête roule d'une épaule à l'autre, la poitrine s'ouvre, puis il la regarde par en dessous.
    g = GARDE_TENTACULES
    roule_g = plus(g, depl=[14, 0, 20], bassin=[-4, 4, 6], torse=[-10, 6, 8], tete=[18, 20, 14], bras=[-4, 12, 0])
    haut = plus(g, depl=[0, -6, 66], bassin=[-14], dos=[-14], torse=[-24], tete=[2, -10, -6], bras=[6, 26, 0], coude=14, epaule=[-10, 12])
    toise = plus(g, depl=[-10, 4, 34], bassin=[-6, -3, -8], torse=[-6, -5, -10], tete=[44, -8, 0], bras=[-2, 8, 0])
    ajout("Mue dresse", 3.0, [(0, g), (.22, roule_g), (.5, haut), (.66, plus(haut, torse=[-4], tete=[-10, 14])), (.86, toise), (1, plus(g, depl=[0, 0, 8]))])
    ajout("Mue trace", 3.6, trace())
    return C
