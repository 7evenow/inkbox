"""La course, écrite comme la marche que Théo a validée : quatre poses par pas, le même chemin entre elles,
les poses exagérées comme en animation 2D (Théo : un corps chibi dans un monde anime), les hanches qui mènent, le buste puis la tête qui suivent un peu après, les bras un rien en retard, les pieds presque sur une ligne.

Un pas est écrit (pied gauche posé), l'autre est son miroir. `fort` : 1 pour le sprint, moins pour la course (tout en plus petit).
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation as R

import bpy
import poses_cles as poses

SIGNE = {"G": 1, "D": -1}
# s : la jambe d'appui, o : l'autre : (avant(-) ou arrière(+) en m, hauteur de la semelle, pointe vers le bas en degrés).
# haut : le bassin monte ou descend (peu : Théo refuse un buste qui rebondit). cote : les hanches vers l'appui.
# roulis : la hanche libre tombe. tour : le bassin tourne. penche : le buste vers l'avant, presque constant.
# libre, autre : la main d'en face de la jambe d'appui, puis l'autre : (devant(-) ou derrière(+), sous l'épaule, écartée), en parts du bras.
CLES = [
    dict(nom="Contact", s=(-.15, 0, -10), o=(.44, .42, 100), haut=-.004, cote=.008, roulis=4, tour=13, penche=37, libre=(-.44, .36, .06), autre=(.44, .52, .22)),
    dict(nom="Tassement", s=(.13, 0, 8), o=(.14, .46, 100), haut=-.024, cote=.018, roulis=8, tour=8, penche=40, libre=(.04, .70, .17), autre=(-.18, .62, .11)),
    dict(nom="Poussée", s=(.42, .03, 60), o=(-.28, .30, 30), haut=.0, cote=.016, roulis=4, tour=-6, penche=37, libre=(.65, .38, .22), autre=(-.58, .24, .02)),
    dict(nom="Envol", s=(.56, .38, 100), o=(-.42, .13, -12), haut=.018, cote=.006, roulis=0, tour=-15, penche=34, libre=(.82, .22, .26), autre=(-.68, .06, -.01)),
]
# La main quand le bras passe le long du corps : la course atténuée reste plus près d'elle.
PASSAGE = np.array([-.07, .72, .14])


def boucle(v):
    """La courbe fermée qui passe par ces valeurs, une par pose clé."""
    s = CubicSpline(np.arange(len(v) + 1), np.append(v, v[0]), bc_type="periodic")
    return lambda p: float(s(p % len(v)))


def _tables():
    t = {nom: boucle([r[nom] for r in CLES] * 2) for nom in ("haut", "penche")}
    for nom, signe in (("cote", 1), ("roulis", -1), ("tour", -1)):
        t[nom] = boucle([signe * r[nom] for r in CLES] + [-signe * r[nom] for r in CLES])
    for i, nom in enumerate(("y", "h", "pointe")):
        t[nom] = boucle([r["s"][i] for r in CLES] + [r["o"][i] for r in CLES])
    libre, autre = [r["libre"] for r in CLES], [r["autre"] for r in CLES]
    for c, suite in (("D", libre + autre), ("G", autre + libre)):
        t[f"main.{c}"] = [boucle([v[i] for v in suite]) for i in range(3)]
    return t


T = _tables()
APPUI = (np.arange(3), [r["s"][0] for r in CLES[:3]])


def courir(arm, u, fort=1.0):
    """À la part `u` (0 à 1) d'une foulée : à 0 le pied gauche touche, à 0,5 le droit."""
    jambe, bras, cheville, _ = poses.mesures(arm)
    p = (8 * u) % 8
    penche = lambda retard: T["penche"](p - retard) * (.35 + .65 * fort)
    poses.placer(arm, np.array([.55 * T["cote"](p), .05, jambe + cheville - .085 + .03 * (1 - fort) + T["haut"](p) * fort]),
                 poses.angles(penche=penche(0) * .5, tourne=T["tour"](p) * fort, cote=T["roulis"](p)))
    tour, roulis = T["tour"](p - .3) * fort, T["roulis"](p - .3)
    poses.tourner(arm, "dos", poses.angles(penche=penche(.2) * .8, tourne=-tour * .3, cote=-roulis * .4))
    poses.tourner(arm, "torse", poses.angles(penche=penche(.3), tourne=-tour * 1.6, cote=-roulis * .7))
    poses.tourner(arm, "cou", poses.angles(penche=penche(.5) * .55, tourne=-tour * .4, cote=-T["roulis"](p - .5) * .3))
    poses.tourner(arm, "tete", poses.angles(penche=9, tourne=0, cote=0))
    bpy.context.view_layer.update()

    for c in "GD":
        q = p if c == "G" else (p + 4) % 8
        pose = q <= 2
        if pose:  # posé : il recule d'un pas régulier
            y, h = float(np.interp(q, *APPUI)), 0
        else:
            y, h = T["y"](q), max(0, T["h"](q))
        pointe = T["pointe"](q)
        # Ses pieds se posent presque sur une ligne. Celui qui revient contourne l'autre.
        x = .022 + (0 if pose else .04 * math.sin(math.pi * (q - 2) / 6))
        poses.poser_pied(arm, c, np.array([SIGNE[c] * x, y * fort, cheville + h * fort]), pointe * (.4 + .6 * fort), SIGNE[c] * 6, releve=75)
        poses.au_sol(arm, c, pose=pose, mini=h * fort)

    for c in "GD":
        devant, sous, dehors = PASSAGE + (np.array([f(p - .15) for f in T[f"main.{c}"]]) - PASSAGE) * fort
        # L'épaule accompagne la main : elle avance avec elle, recule avec elle.
        poses.tourner(arm, f"epaule.{c}", poses.angles(tourne=SIGNE[c] * 26 * devant))
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        main = epaule + bras * np.array([SIGNE[c] * dehors, devant, -sous])
        # Le coude part derrière, près du corps : c'est lui qui donne le poids du bras.
        poses.viser(arm, c, main, (epaule + main) / 2 + [SIGNE[c] * .07, .24, .08])
