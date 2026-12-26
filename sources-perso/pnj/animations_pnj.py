"""Les gestes des PNJ. Tous les partagent : le jeu choisit selon ce qui leur arrive (src/pnj/gestes.ts). Pour marcher et courir, ils ont les mouvements communs.

Réglages des poses : voir animations.py. Bras : négatif devant ou en l'air, positif derrière. Le troisième chiffre, négatif, ramène la main vers le milieu du corps.
"""
import math

import animations
from animations import DEBOUT, TAU, cles, complet, course, marche, pose

C = {}
ECH = 1.70 / 948


def ajout(nom, duree, suite, boucle=True, vitesse=0, tendu=False):
    C[nom] = suite if callable(suite) else cles(suite, boucle, duree, tendu), duree, boucle, vitesse


def ajoute(P, **r):
    """Une pose, un peu changée. « coude » vaut pour les deux."""
    return animations.ajoute(P, **pose(**r))


def par_dessus(fn, **fixes):
    """Un mouvement connu, mais une partie du corps fait autre chose. Chaque valeur est une pose, ou une fonction du temps."""
    def f(u):
        P = fn(u)
        for k, v in fixes.items():
            P[k] = complet({k: v(u) if callable(v) else v})[k]
        return P
    return f


def clips():
    I = pose(DEBOUT, brasG=[3, 9, 0], brasD=[1, 10, 0], coude=16, poing=.4)
    # Il attend, une hanche basse, puis passe son poids sur l'autre jambe.
    droite = pose(I, depl=[14, 0, -13], bassin=[0, 5, -5], dos=[1, -3, 2], torse=[2, -4, 4], tete=[3, 5, -6], pasG=[78, -8, 68], planteG=[0, 12, 0], pasD=[96, 24, 68], planteD=[0, 24, 0])
    ajout("Attend", 6.4, [(0, I), (.12, ajoute(I, depl=[1, 0, -5], torse=[2, 0, 0], tete=[2, 0, 6])), (.3, ajoute(I, tete=[-2, 0, 22], torse=[0, 0, 6])), (.42, ajoute(I, tete=[-1, 0, 20], torse=[1, 0, 5], depl=[0, 0, -4])),
                          (.54, ajoute(droite, depl=[0, 0, -4])), (.68, ajoute(droite, tete=[2, 0, -18], torse=[1, 0, -4])), (.82, ajoute(droite, tete=[1, 0, -14], depl=[0, 0, -4])), (.93, ajoute(I, depl=[12, 0, -6]))])
    # Il a froid sous la pluie : il se serre dans ses bras, et piétine.
    froid = pose(I, depl=[0, -6, -26], bassin=[4, 0, 0], dos=[8], torse=[10], tete=[2, 0, 0], brasG=[-34, 2, -40], brasD=[-26, 2, -42], coudeG=104, coudeD=110, epaule=[16, 12], poing=.5, pas=[62, 0, 68], plante=[0, 8, 0])
    ajout("Froid", 2.6, [(0, ajoute(froid, depl=[-9, 0, 0], bassin=[0, -3, 0], pasD=[0, 0, 10])), (.18, ajoute(froid, coude=5, tete=[3, 0, 8])), (.34, ajoute(froid, coude=-4)), (.5, ajoute(froid, depl=[9, 0, 0], bassin=[0, 3, 0], pasG=[0, 0, 10])),
                         (.68, ajoute(froid, coude=5, tete=[3, 0, -8])), (.84, ajoute(froid, coude=-4))])
    # Il regarde son téléphone, le fait défiler, lève les yeux un instant.
    tel = pose(I, dos=[4], torse=[6, 2, -4], tete=[24, 2, 10], brasG=[-34, 6, -20], coudeG=92, mainG=[-14, 0, 10], poingG=.62, brasD=[4, 10, 0], coudeD=28)
    pouce = pose(tel, brasD=[-34, 4, -34], coudeD=94, poingD=.55, mainD=[6, 0, 0])
    ajout("Telephone", 7, [(0, tel), (.12, ajoute(tel, depl=[1, 0, -4], tete=[3, 0, 0])), (.24, pouce), (.3, ajoute(pouce, brasD=[-4, 0, 0])), (.36, pouce), (.42, ajoute(pouce, brasD=[-4, 0, 0])), (.52, tel),
                           (.66, ajoute(tel, tete=[-26, -2, -26], torse=[-4, 0, -4], coudeG=-8)), (.76, ajoute(tel, tete=[-25, -2, -22], torse=[-4, 0, -3], coudeG=-8)), (.88, tel)])
    # Les mains dans les poches.
    poches = pose(I, brasG=[14, 13, -20], brasD=[12, 14, -20], coudeG=42, coudeD=44, poing=.9, dos=[3], torse=[4], epaule=[2, 7], tete=[0, 0, 0])
    ajout("Poches", 5.6, [(0, poches), (.2, ajoute(poches, depl=[0, 0, -5], tete=[4, 0, 10])), (.42, ajoute(poches, depl=[20, 0, 0], bassin=[0, 7, -5], tete=[-3, 3, 24], torse=[0, -5, 5])), (.62, ajoute(poches, depl=[20, 0, -5], bassin=[0, 7, -5], tete=[0, 3, 18], torse=[1, -5, 5])), (.84, ajoute(poches, tete=[2, 0, -14]))])

    # Il a peur : ramassé sur lui-même, les mains devant son visage, il tremble.
    peur = pose(depl=[0, -34, -92], bassin=[16, 0, 8], dos=[16], torse=[16, 0, 6], tete=[-14, 6, -12], brasG=[-74, 6, -34], brasD=[-64, 10, -30], coudeG=104, coudeD=112, epaule=[14, 20], poing=.12, main=[-22, 0, 0], pasG=[92, 34, 68], planteG=[0, 14, 0], pasD=[84, -52, 74], planteD=[8, 22, 0])
    ajout("Peur", 1.5, [(k / 12, ajoute(peur, depl=[(1.6 if k % 2 else -1.6), 0, -3 * math.sin(TAU * k / 12)], tete=[(1.5 if k % 2 else -1.5), 0, 12 * math.sin(TAU * k / 12)], coude=(2.4 if k % 2 else -2.4), torse=[2 * math.sin(TAU * k / 12), 0, 0])) for k in range(12)])
    # Il appelle à l'aide : une main près de la bouche, l'autre bras balaie l'air au-dessus de lui.
    crie = pose(I, depl=[0, 4, -10], bassin=[-2], dos=[-4], torse=[-6, 0, 8], tete=[-10, 0, -4], brasG=[-76, 14, -34], coudeG=116, mainG=[-10, 0, 0], poingG=.1, brasD=[-158, 14, 0], coudeD=22, poingD=0, pas=[88, 0, 68], plante=[0, 14, 0])
    ajout("Appelle", .9, [(0, ajoute(crie, brasD=[0, -22, 0], torse=[0, 5, 0], depl=[-8, 0, 0])), (.25, ajoute(crie, coudeD=16, depl=[0, 0, 16], tete=[-6, 0, 0])), (.5, ajoute(crie, brasD=[0, 30, 0], torse=[0, -6, 0], depl=[8, 0, 0])), (.75, ajoute(crie, coudeD=16, depl=[0, 0, 16]))])
    # Il remercie : il s'incline, se redresse, une main sur le cœur, et fait signe.
    salut = pose(I, depl=[0, -22, -18], bassin=[26], dos=[20], torse=[16], tete=[16], brasG=[-30, 8, 0], brasD=[-30, 8, 0], coude=20, poing=.1, pas=[72, 0, 68], plante=[0, 10, 0])
    coeur = pose(I, dos=[-3], torse=[-4], tete=[-6, 0, 4], brasG=[-34, 4, -44], coudeG=116, poingG=.1, brasD=[-128, 22, 0], coudeD=52, poingD=0, pas=[76, 0, 68], plante=[0, 12, 0])
    ajout("Remercie", 3.2, [(0, I), (.12, salut), (.26, ajoute(salut, bassin=[4, 0, 0])), (.42, coeur), (.5, ajoute(coeur, brasD=[0, 16, 0], tete=[0, 6, 0])), (.58, ajoute(coeur, brasD=[0, -10, 0], tete=[0, -4, 0])), (.66, ajoute(coeur, brasD=[0, 16, 0], tete=[0, 6, 0])),
                          (.74, ajoute(coeur, brasD=[0, -10, 0], tete=[0, -4, 0])), (.82, ajoute(coeur, brasD=[0, 12, 0])), (1, I)], False)
    # Il s'arrête net et se retourne sur ce qui vient de passer.
    surpris = pose(I, depl=[0, 26, -20], bassin=[-6], dos=[-6], torse=[-8], tete=[-6], bras=[-30, 34, 0], coude=62, epaule=[-6, 14], poing=0, pasG=[84, 40, 68], planteG=[0, 18, 0], pasD=[84, -44, 72], planteD=[6, 18, 0])
    ajout("Surpris", 1.7, [(0, surpris), (.2, ajoute(surpris, depl=[0, 4, -4], coude=6)), (.5, ajoute(surpris, depl=[0, -10, 4], bras=[14, -10, 0], coude=-22)), (1, I)], False)

    # Marcher en lisant son téléphone, ou les mains dans les poches. Fuir en se retournant.
    pas = marche()
    long = 400 / (.58 * .74) * ECH
    ajout("Marche telephone", .74, par_dessus(pas, tete=lambda u: [22 + 2 * math.cos(2 * TAU * u), 0, 8], torse=lambda u: [5, 2 * math.sin(TAU * u), 7 * math.cos(TAU * u)], brasG=[-34, 6, -20], coudeG=lambda u: [92 + 2 * math.sin(2 * TAU * u)], mainG=[-14, 0, 10], poingG=[.62], epauleG=[0, 2]), True, long)
    ajout("Marche poches", .74, par_dessus(pas, dos=[4, 0, 0], brasG=lambda u: [12 + 3 * math.cos(TAU * u), 13, -20], brasD=lambda u: [12 - 3 * math.cos(TAU * u), 13, -20], coudeG=[43], coudeD=[43], poingG=[.9], poingD=[.9], mainG=[0, 0, 0], mainD=[0, 0, 0], epauleG=[3, 7], epauleD=[3, 7]), True, long)
    court = course(.44, .22, 330)
    ajout("Fuite", .44, par_dessus(court, tete=lambda u: [-12, 0, 16 + 6 * math.sin(TAU * u)], epauleG=[4, 14], epauleD=[4, 14], poingG=[.1], poingD=[.1],
                                   brasG=lambda u: [-34 - 26 * math.cos(TAU * u), 24, -6], brasD=lambda u: [-34 + 26 * math.cos(TAU * u), 24, -6], coudeG=lambda u: [96 + 12 * math.cos(TAU * u)], coudeD=lambda u: [96 - 12 * math.cos(TAU * u)]), True, 330 / (.22 * .44) * ECH)
    return C

