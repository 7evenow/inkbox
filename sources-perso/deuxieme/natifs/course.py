"""Sa course, construite sur les principes d'animation plutôt que copiée image par image.

La vitesse se lit à la ligne du corps (du pied qui pousse jusqu'à la tête, en diagonale), à la grande foulée et aux bras qui pompent.
Les torsions restent petites : de grandes torsions font un trot, pas un sprint.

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


# Les quatre poses importantes d'un pas, à fond (le sprint). Le reste se calcule entre elles.
# moment : la part du pas. bas : le bassin monte (+) ou descend. penche : le buste vers l'avant.
# appui : (devant(-) ou derrière(+), hauteur, pointe vers le bas) du pied qui porte. libre : le même pour l'autre.
CLES = [
    dict(nom="Appui", moment=.00, bas=-.012, penche=43, appui=(-.14, .00, -8), libre=(.50, .34, 90)),
    dict(nom="Tassement", moment=.22, bas=-.046, penche=49, appui=(.13, .00, 8), libre=(.34, .40, 100)),
    dict(nom="Poussée", moment=.50, bas=.000, penche=44, appui=(.46, .03, 55), libre=(-.08, .05, 35)),
    dict(nom="Envol", moment=.76, bas=.042, penche=39, appui=(.58, .36, 100), libre=(-.38, .16, -4)),
]


def _un_pas(nom):
    return courbe([(c["moment"], c[nom]) for c in CLES])


def _le_pied(i):
    """Sur un cycle de deux pas : le pied porte pendant le premier, il est libre pendant le second."""
    return courbe([(c["moment"] / 2, c["appui"][i]) for c in CLES] + [(.5 + c["moment"] / 2, c["libre"][i]) for c in CLES])


HAUTEUR, _PENCHE = _un_pas("bas"), _un_pas("penche")
# Le buste garde presque le même angle : il ne hoche pas à chaque pas.
PENCHE = lambda x: 44 + .35 * (_PENCHE(x % 1) - 44)
PIED_Y, PIED_H, POINTE = _le_pied(0), _le_pied(1), _le_pied(2)
POSE = .27


def courir(arm, u, fort=1.0):
    """`fort` : de 1 (le sprint, les poses à fond) à moins (la course : buste relevé, foulée et bras plus petits)."""
    jambe, _, cheville, _ = poses.mesures(arm)
    os_ = arm.data.bones
    pas = (2 * u) % 1
    # Les hanches : la hanche du pied qui touche est devant. Le buste tourne à l'opposé, un temps plus tard.
    hanches = 8 * fort * onde(u, .0)
    buste = 10 * fort * onde(u, .05)
    # Du côté de la jambe en l'air, la hanche tombe ; les épaules compensent. +1 : appui à gauche.
    appui = onde(u, .12)
    plus = 50 * (fort - 1)
    penche, bas = PENCHE(pas) + plus, HAUTEUR(pas) * .5
    poses.placer(arm, np.array([.012 * appui, .06, jambe + cheville - .10 + .08 * (1 - fort) + bas]), poses.angles(penche=penche * .45, tourne=-hanches, cote=-6 * appui))
    poses.tourner(arm, "dos", poses.angles(penche=PENCHE(pas - .03) * .75 + plus, tourne=-hanches * .1, cote=-appui))
    poses.tourner(arm, "torse", poses.angles(penche=PENCHE(pas - .07) + plus, tourne=buste, cote=3 * onde(u, .17)))
    poses.tourner(arm, "cou", poses.angles(penche=PENCHE(pas - .12) * .5, tourne=buste * .15, cote=onde(u, .2)))
    # La tête regarde devant, et hoche un peu après le choc.
    poses.tourner(arm, "tete", poses.angles(penche=8, tourne=0, cote=0))
    bpy.context.view_layer.update()

    for c in "GD":
        q = u % 1 if c == "G" else (u + .5) % 1
        ou = np.array([SIGNE[c] * .03, PIED_Y(q) * fort, cheville + max(0, PIED_H(q)) * fort])
        poses.poser_pied(arm, c, ou, POINTE(q) * (.4 + .6 * fort), SIGNE[c] * 6, releve=75)
        poses.au_sol(arm, c, pose=q <= POSE, mini=max(0, PIED_H(q)) * fort)

    for c in "GD":
        # Le bras part à l'opposé de sa jambe : le droit est devant quand le pied gauche touche.
        t = u if c == "D" else u + .5
        va = lambda retard: onde(t - retard, .03)
        # Plus vif en passant en bas, plus posé aux deux bouts.
        lance = lambda v: v + .14 * v * (1 - v * v)
        a, b, main = lance(va(0)), lance(va(.045)), lance(va(.09))
        haut = -26 * fort + 66 * fort * a                       # le haut du bras, depuis la verticale, + devant
        coude_plie = 88 + 12 * b - 20 * (1 - b * b)      # plié devant et derrière, il s'ouvre en passant en bas
        bas_ = -26 * fort + 66 * fort * b + coude_plie
        devant = max(0, a)
        ecart = .045 + .03 * (1 - devant) + .02 * (1 - a * a)
        rentre = .035 + .085 * max(0, b)
        # L'épaule accompagne : elle s'avance avec le bras qui monte devant, se lève avec celui qui tire en arrière.
        poses.tourner(arm, f"epaule.{c}", poses.angles(tourne=-SIGNE[c] * 10 * a) * R.from_euler("y", -SIGNE[c] * (7 * max(0, -a)), degrees=True))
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
