"""Sa course, construite sur les principes d'animation plutôt que copiée image par image.

- Le poids : elle tombe sur sa jambe et s'y tasse, puis pousse et s'envole. Le dos se ferme à la réception et s'ouvre en l'air.
- L'opposition : les hanches et le buste tournent et penchent en sens contraire.
- Le retard : le buste suit les hanches, la tête suit le buste, l'avant-bras suit le bras, la main suit l'avant-bras.
- L'élan : rien ne s'arrête. Les bras passent vite en bas et ralentissent aux deux bouts.
Son style : la poitrine en avant, le talon qui remonte haut, l'avant-bras qui revient vers le milieu, poings fermés.

`u` : la part du cycle (deux pas), de 0 à 1. À 0, le pied gauche vient de toucher le sol.
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation as R

import atelier
import bpy
import poses_cles as poses

SIGNE = {"G": 1, "D": -1}
TOUR = 2 * math.pi


def courbe(points):
    """La courbe fermée qui passe par ces (instant, valeur), l'instant allant de 0 à 1."""
    t, v = zip(*points)
    s = CubicSpline(np.append(t, t[0] + 1), np.append(v, v[0]), bc_type="periodic")
    return lambda x: float(s((x - t[0]) % 1 + t[0]))


def onde(u, sommet):
    """Entre -1 et 1, au plus haut à la part `sommet` du cycle."""
    return math.cos(TOUR * (u - sommet))


# Un pas : 0 le pied touche, .17 elle est au plus bas, .38 elle pousse, .72 elle est au plus haut.
HAUTEUR = courbe([(0, -.008), (.17, -.062), (.40, -.004), (.60, .058), (.74, .072), (.90, .040)])
# Le dos : fermé quand le poids arrive, ouvert en l'air.
PENCHE = courbe([(0, 25), (.22, 36), (.48, 26), (.75, 18), (.92, 22)])

# Le pied sur un cycle : posé de 0 à .30, puis il part derrière, remonte haut, passe sous elle, et va chercher devant.
PIED_Y = courbe([(0, -.20), (.10, -.03), (.20, .16), (.30, .33), (.45, .46), (.60, .16), (.72, -.16), (.84, -.34), (.93, -.30)])
PIED_H = courbe([(0, .0), (.10, .0), (.20, .0), (.30, .035), (.45, .36), (.60, .33), (.72, .25), (.84, .15), (.93, .06)])
POINTE = courbe([(0, -12), (.08, 2), (.20, 10), (.30, 48), (.45, 100), (.60, 65), (.72, 25), (.84, -6), (.93, -18)])
POSE = .27


def courir(arm, u, fort=1.0):
    """`fort` : 1 pour la course, plus pour le sprint (buste plus couché, gestes plus grands)."""
    jambe, _, cheville, _ = poses.mesures(arm)
    os_ = arm.data.bones
    pas = (2 * u) % 1
    # Les hanches : la hanche du pied qui touche est devant. Le buste tourne à l'opposé, un temps plus tard.
    hanches = 18 * onde(u, .0)
    buste = 37 * fort * onde(u, .05)
    # Du côté de la jambe en l'air, la hanche tombe ; les épaules compensent. +1 : appui à gauche.
    appui = onde(u, .12)
    penche, bas = PENCHE(pas) + 9 * (fort - 1) * 2, HAUTEUR(pas) * fort
    poses.placer(arm, np.array([.022 * appui, 0, jambe + cheville - .075 + bas]), poses.angles(penche=penche * .35, tourne=-hanches, cote=-9 * appui))
    poses.tourner(arm, "dos", poses.angles(penche=PENCHE(pas - .03) * .7 + 9 * (fort - 1) * 2, tourne=-hanches * .1, cote=-appui * 1.5))
    poses.tourner(arm, "torse", poses.angles(penche=PENCHE(pas - .07) + 9 * (fort - 1) * 2, tourne=buste, cote=8 * onde(u, .17)))
    poses.tourner(arm, "cou", poses.angles(penche=PENCHE(pas - .12) * .45, tourne=buste * .15, cote=2 * onde(u, .2)))
    # La tête regarde devant, et hoche un peu après le choc.
    poses.tourner(arm, "tete", poses.angles(penche=3 + 5 * onde(pas, .36), tourne=0, cote=0))
    bpy.context.view_layer.update()

    for c in "GD":
        q = u % 1 if c == "G" else (u + .5) % 1
        ou = np.array([SIGNE[c] * .045, PIED_Y(q) * (1 + .12 * (fort - 1) * 2), cheville + max(0, PIED_H(q))])
        poses.poser_pied(arm, c, ou, POINTE(q), SIGNE[c] * 6, releve=75)
        poses.au_sol(arm, c, pose=q <= POSE, mini=max(0, PIED_H(q)))

    for c in "GD":
        # Le bras part à l'opposé de sa jambe : le droit est devant quand le pied gauche touche.
        t = u if c == "D" else u + .5
        va = lambda retard: onde(t - retard, .03)
        # Plus vif en passant en bas, plus posé aux deux bouts.
        lance = lambda v: v + .14 * v * (1 - v * v)
        a, b, main = lance(va(0)), lance(va(.045)), lance(va(.09))
        haut = -16 + 56 * fort * a                       # le haut du bras, depuis la verticale, + devant
        coude_plie = 84 + 20 * b - 26 * (1 - b * b)      # plié devant et derrière, il s'ouvre en passant en bas
        bas_ = -16 + 56 * fort * b + coude_plie
        devant = max(0, a)
        ecart = .045 + .03 * (1 - devant) + .02 * (1 - a * a)
        rentre = .035 + .085 * max(0, b)
        # L'épaule accompagne : elle s'avance avec le bras qui monte devant, se lève avec celui qui tire en arrière.
        poses.tourner(arm, f"epaule.{c}", poses.angles(tourne=-SIGNE[c] * 13 * a) * R.from_euler("y", -SIGNE[c] * (7 * max(0, -a) + 4 * onde(pas, .25)), degrees=True))
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        vers = lambda d: np.array([0, -math.sin(math.radians(d)), -math.cos(math.radians(d))])
        coude = epaule + vers(haut) * os_[f"bras.{c}"].length + [SIGNE[c] * ecart, 0, 0]
        poignet = coude + vers(bas_) * os_[f"avantbras.{c}"].length - [SIGNE[c] * rentre, 0, 0]
        poses.viser(arm, c, poignet, coude)
        # La main traîne derrière le mouvement.
        traine = (lance(va(.09)) - lance(va(.02))) * 22
        poignee = bpy.data.objects[f"main.{c}"]
        poignee.rotation_quaternion = poses.m(R.from_euler("x", traine, degrees=True)).to_quaternion() @ poignee.rotation_quaternion
        atelier.fermer(arm, c, "poing")
