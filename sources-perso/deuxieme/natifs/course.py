"""La course, écrite comme la marche que Théo a validée : quatre poses par pas, le même chemin entre elles,
les poses exagérées comme en animation 2D (Théo : un corps chibi dans un monde anime), les hanches qui mènent, le buste puis la tête qui suivent un peu après, les bras un rien en retard, les pieds presque sur une ligne.

Un pas est écrit (pied gauche posé), l'autre est son miroir. `fort` : 1 pour le sprint, moins pour la course (tout en plus petit).
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline

import bpy
import poses_cles as poses

SIGNE = {"G": 1, "D": -1}
# s : la jambe d'appui, o : l'autre : (avant(-) ou arrière(+) en m, hauteur de la semelle, pointe vers le bas en degrés).
# haut : le bassin monte ou descend (peu : Théo refuse un buste qui rebondit). cote : les hanches vers l'appui.
# roulis : la hanche libre tombe. tour : le bassin tourne. penche : le buste vers l'avant, presque constant.
# bras : le balancement du bras d'en face de la jambe d'appui, de 1 (devant) à -1 (derrière). L'autre fait l'inverse.
CLES = [
    dict(nom="Contact", s=(-.15, 0, -10), o=(.44, .42, 100), haut=-.004, cote=.008, roulis=4, tour=13, penche=37, bras=0.6),
    dict(nom="Tassement", s=(.13, 0, 8), o=(.18, .33, 95), haut=-.024, cote=.018, roulis=8, tour=8, penche=40, bras=-0.05),
    dict(nom="Poussée", s=(.42, .03, 60), o=(-.16, .13, 30), haut=.0, cote=.016, roulis=4, tour=-6, penche=37, bras=-0.75),
    dict(nom="Envol", s=(.56, .38, 100), o=(-.42, .13, -12), haut=.018, cote=.006, roulis=0, tour=-15, penche=34, bras=-1),
]


def boucle(v):
    """La courbe fermée qui passe par ces valeurs, une par pose clé."""
    s = CubicSpline(np.arange(len(v) + 1), np.append(v, v[0]), bc_type="periodic")
    return lambda p: float(s(p % len(v)))


def tables(cles):
    """Les courbes d'une foulée entière, à partir des quatre poses d'un pas."""
    t = {nom: boucle([r[nom] for r in cles] * 2) for nom in ("haut", "penche")}
    for nom, signe in (("cote", 1), ("roulis", -1), ("tour", -1)):
        t[nom] = boucle([signe * r[nom] for r in cles] + [-signe * r[nom] for r in cles])
    for i, nom in enumerate(("y", "h", "pointe")):
        t[nom] = boucle([r["s"][i] for r in cles] + [r["o"][i] for r in cles])
    # Le bras d'en face de la jambe d'appui, puis l'autre : un balancier, l'un le miroir de l'autre.
    libre = [r["bras"] for r in cles]
    autre = [-v for v in libre]
    t["bras.D"], t["bras.G"] = boucle(libre + autre), boucle(autre + libre)
    return t


T = tables(CLES)
APPUI = (np.arange(3), [r["s"][0] for r in CLES[:3]])


def courir(arm, u, fort=1.0):
    """À la part `u` (0 à 1) d'une foulée : à 0 le pied gauche touche, à 0,5 le droit."""
    jambe, bras, cheville, _ = poses.mesures(arm)
    p = (8 * u) % 8
    penche = lambda retard: T["penche"](p - retard) * (.35 + .65 * fort)
    poses.placer(arm, np.array([.55 * T["cote"](p), .05, jambe + cheville - .085 + .03 * (1 - fort) + T["haut"](p) * fort]),
                 poses.angles(penche=penche(0) * .5, tourne=T["tour"](p) * fort, cote=T["roulis"](p)))
    tour, roulis = T["tour"](p - .3) * fort, T["roulis"](p - .3)
    # La ligne des épaules suit les bras : celle du bras qui monte devant avance, l'autre recule, et le torse tourne avec elles.
    # + : l'épaule droite devant. Le buste est couché : il se tord autour de sa propre colonne. Tourné autour de la verticale,
    # il balancerait de gauche à droite au lieu de se tordre (à la marche, buste droit, les deux reviennent au même).
    epaules = 18 * T["bras.D"](p - .12) * fort
    tordu = lambda penche_, cote, tour_: poses.angles(penche=penche_, cote=cote) * poses.angles(tourne=tour_)
    torse = tordu(penche(.3), -roulis * .7, epaules)
    poses.tourner(arm, "dos", tordu(penche(.2) * .8, -roulis * .4, epaules * .35 - tour * .2))
    poses.tourner(arm, "torse", torse)
    poses.tourner(arm, "cou", poses.angles(penche=penche(.5) * .55, tourne=epaules * .3, cote=-T["roulis"](p - .5) * .3))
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

    os_ = arm.data.bones
    vers = lambda d: np.array([0, -math.sin(math.radians(d)), -math.cos(math.radians(d))])  # depuis la verticale, + devant
    for c in "GD":
        a = T[f"bras.{c}"](p - .15) * fort
        # L'avant-bras traîne un peu derrière le haut du bras : c'est lui qui donne le poids.
        b = T[f"bras.{c}"](p - .45) * fort
        haut = -6 + 50 * a
        plie = 84 + 14 * b
        # L'épaule accompagne : elle avance avec le bras qui monte devant.
        # `tourner` donne une orientation entière : l'os de l'épaule part donc de celle du torse, et y ajoute son avancée.
        poses.tourner(arm, f"epaule.{c}", torse * poses.angles(tourne=-SIGNE[c] * 24 * a))
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        # Le coude reste près du corps, la main rentre un peu vers le milieu devant.
        coude = epaule + vers(haut) * os_[f"bras.{c}"].length + [SIGNE[c] * (.05 + .03 * (1 - max(0, a))), 0, 0]
        poignet = coude + vers(haut + plie) * os_[f"avantbras.{c}"].length - [SIGNE[c] * (.035 + .07 * max(0, a)), 0, 0]
        poses.viser(arm, c, poignet, coude)
