"""La course de tous les jours, entre la marche et le sprint : ses propres poses clés, pas un sprint atténué.

De la marche elle garde les hanches qui roulent, les pieds presque sur une ligne et les bras souples ;
du sprint elle prend les coudes pliés, le buste qui se tord et le talon qui remonte derrière. Le corps est peu penché, l'appui dure plus longtemps.
Un pas est écrit (pied gauche posé), l'autre est son miroir. Mêmes conventions que `course.py`.
"""
import math

import numpy as np

import bpy
import course
import poses_cles as poses

SIGNE = course.SIGNE
CLES = [
    dict(nom="Contact", s=(-.21, 0, -14), o=(.35, .27, 82), haut=-.002, cote=.014, roulis=5, tour=11, penche=19, bras=.7),
    dict(nom="Tassement", s=(.0, 0, 0), o=(.19, .24, 72), haut=-.028, cote=.028, roulis=9, tour=6, penche=21, bras=.12),
    dict(nom="Poussée", s=(.21, 0, 34), o=(-.12, .16, 26), haut=.002, cote=.022, roulis=5, tour=-5, penche=20, bras=-.62),
    dict(nom="Envol", s=(.40, .17, 72), o=(-.31, .13, -6), haut=.024, cote=.008, roulis=0, tour=-12, penche=17, bras=-1),
]
T = course.tables(CLES)
LEVE = 2.4  # le pied quitte le sol un peu après la Poussée (en huitièmes de foulée)


def courir(arm, u):
    """À la part `u` (0 à 1) d'une foulée : à 0 le pied gauche touche, à 0,5 le droit."""
    jambe, _, cheville, _ = poses.mesures(arm)
    p = (8 * u) % 8
    penche = lambda retard: T["penche"](p - retard)
    poses.placer(arm, np.array([.7 * T["cote"](p), .02, jambe + cheville - .066 + T["haut"](p)]), poses.angles(penche=penche(0) * .5, tourne=T["tour"](p), cote=T["roulis"](p)))
    tour, roulis = T["tour"](p - .3), T["roulis"](p - .3)
    # Le buste se tord autour de sa propre colonne (voir `course.py`), un peu après les hanches et à l'opposé d'elles.
    epaules = 13 * T["bras.D"](p - .2)
    tordu = lambda penche_, cote, tour_: poses.angles(penche=penche_, cote=cote) * poses.angles(tourne=tour_)
    torse = tordu(penche(.3), -roulis * .7, epaules)
    poses.tourner(arm, "dos", tordu(penche(.2) * .8, -roulis * .4, epaules * .35 - tour * .2))
    poses.tourner(arm, "torse", torse)
    poses.tourner(arm, "cou", poses.angles(penche=penche(.5) * .6, tourne=epaules * .25, cote=-T["roulis"](p - .5) * .3))
    poses.tourner(arm, "tete", poses.angles(penche=8))
    bpy.context.view_layer.update()

    for c in "GD":
        q = p if c == "G" else (p + 4) % 8
        pose = q <= LEVE
        if pose:  # posé : il recule d'un pas régulier
            y, h = CLES[0]["s"][0] + .21 * q, 0
        else:
            y, h = T["y"](q), max(0, T["h"](q))
        x = .024 + (0 if pose else .045 * math.sin(math.pi * (q - LEVE) / (8 - LEVE)))
        poses.poser_pied(arm, c, np.array([SIGNE[c] * x, y, cheville + h]), T["pointe"](q), SIGNE[c] * 6, releve=70)
        poses.au_sol(arm, c, pose=pose, mini=h)

    os_ = arm.data.bones
    vers = lambda d: np.array([0, -math.sin(math.radians(d)), -math.cos(math.radians(d))])  # depuis la verticale, + devant
    for c in "GD":
        a, b = T[f"bras.{c}"](p - .2), T[f"bras.{c}"](p - .75)
        haut = -9 + 31 * a
        # Le coude s'ouvre quand le bras redescend, se referme devant : l'avant-bras suit avec du poids.
        plie = 74 + 20 * b
        poses.tourner(arm, f"epaule.{c}", torse * poses.angles(tourne=-SIGNE[c] * 14 * a))
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        coude = epaule + vers(haut) * os_[f"bras.{c}"].length + [SIGNE[c] * (.05 + .025 * max(0, -a)), 0, 0]
        poignet = coude + vers(haut + plie) * os_[f"avantbras.{c}"].length - [SIGNE[c] * (.02 + .06 * max(0, b)), 0, 0]
        poses.viser(arm, c, poignet, coude)
        # La main traîne derrière l'avant-bras, souple.
        v = T[f"bras.{c}"](p + .1) - T[f"bras.{c}"](p - .5)
        poignee = bpy.data.objects[f"main.{c}"]
        poignee.rotation_quaternion = poses.m(poses.angles(penche=-22 * -v)).to_quaternion() @ poignee.rotation_quaternion
