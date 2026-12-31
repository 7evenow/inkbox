"""Les gestes complets de la première séquence (arrêt, marche, course), à partir des poses clés validées par Théo, et leur export pour le jeu.

Usage : python sequence.py ATELIER.blend SORTIE-brut.glb
Puis  : npm run alleger-gestes -- SORTIE-brut.glb src/persos/deuxieme/natifs.glb
Entre deux poses clés, chaque valeur suit une courbe fermée. Le buste, la tête et les mains suivent les hanches avec un léger retard.
Un pied posé recule à la vitesse annoncée au jeu : il ne glisse pas à la marche.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation as R

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
import course_ref as course  # noqa: E402
import marche_ref as marche  # noqa: E402
import poses_cles as poses  # noqa: E402
import posture_ref as posture  # noqa: E402
from mathutils import Matrix, Quaternion  # noqa: E402

SIGNE = {"G": 1, "D": -1}
# De combien l'os « doigts » tourne pour fermer la main au point voulu (voir `src/affichage/articulations.ts`).
FERME = {"naturelle": .35, "poing": 1.0}


def boucle(v):
    """La courbe fermée qui passe par ces valeurs, une par pose clé."""
    s = CubicSpline(np.arange(len(v) + 1), np.append(v, v[0]), bc_type="periodic")
    return lambda p: float(s(p % len(v)))


def doigts(arm, main, voir=True):
    """La fermeture que le jeu lira. `voir` : la montrer aussi dans Blender, où rien ne tourne les phalanges tout seul."""
    for c in "GD":
        if voir:
            atelier.fermer(arm, c, main)
        arm.pose.bones[f"doigts.{c}"].rotation_quaternion = Quaternion((1, 0, 0), math.radians(84 * FERME[main]))


# ---------------------------------------------------------------- la marche
def tables_de_marche():
    pas = marche.PAS
    y = [r["s"][0] for r in pas] + [r["o"][0] for r in pas]
    h = [r["s"][1] for r in pas] + [r["o"][1] for r in pas]
    pointe = [r["s"][2] for r in pas] + [r["o"][2] for r in pas]
    t = {nom: boucle([r[nom] for r in pas] * 2) for nom in ("haut",)}
    for nom, signe in (("cote", 1), ("roulis", -1), ("tour", -1)):
        t[nom] = boucle([signe * r[nom] for r in pas] + [-signe * r[nom] for r in pas])
    libre, autre = [r["libre"] for r in pas], [r["autre"] for r in pas]
    for c, suite in (("D", libre + autre), ("G", autre + libre)):
        t[f"devant.{c}"], t[f"dehors.{c}"] = boucle([v[0] for v in suite]), boucle([v[1] for v in suite])
    t.update(y=boucle(y), h=boucle(h), pointe=boucle(pointe), appui=(np.arange(5), y[:5]))
    return t


def marcher(arm, t, p):
    """À la phase `p` (0 à 8) : à 0 le pied gauche touche, à 4 le droit."""
    jambe, bras, cheville, _ = poses.mesures(arm)
    poses.placer(arm, np.array([.55 * t["cote"](p), 0, jambe + cheville - .045 + t["haut"](p)]), poses.angles(penche=2, tourne=t["tour"](p), cote=t["roulis"](p)))
    tour, roulis = t["tour"](p - .3), t["roulis"](p - .3)
    poses.tourner(arm, "dos", poses.angles(penche=3, tourne=-tour * .2, cote=-roulis * .4))
    poses.tourner(arm, "torse", poses.angles(penche=3, tourne=-tour * .8, cote=-roulis * .7))
    poses.tourner(arm, "cou", poses.angles(penche=3, cote=-t["roulis"](p - .5) * .3))
    poses.tourner(arm, "tete", poses.angles(penche=8, tourne=5, cote=-3))
    bpy.context.view_layer.update()
    for c in "GD":
        q = p % 8 if c == "G" else (p + 4) % 8
        if q <= 4:  # posé : il recule d'un pas régulier, à la vitesse annoncée
            y, h, pointe = float(np.interp(q, *t["appui"])), 0, t["pointe"](q)
        else:
            y, h, pointe = t["y"](q), max(0, t["h"](q)), t["pointe"](q)
        # Ses pieds se posent l'un devant l'autre, sur une ligne. Celui qui avance contourne l'autre.
        x = .012 + (0 if q <= 4 else .08 * math.sin(math.pi * (q - 4) / 4))
        poses.poser_pied(arm, c, np.array([SIGNE[c] * x, y, cheville + h]), pointe, SIGNE[c] * 6, releve=55)
        poses.au_sol(arm, c, pose=q <= 4, mini=h)
    for c in "GD":
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        devant, dehors = t[f"devant.{c}"](p - .4), t[f"dehors.{c}"](p - .4)
        chute = np.sqrt(max(0, (bras * .965) ** 2 - devant ** 2 - dehors ** 2))
        main = epaule + [SIGNE[c] * dehors, devant, -chute]
        poses.viser(arm, c, main, (epaule + main) / 2 + [SIGNE[c] * .03, .16, 0])
        poignee = bpy.data.objects[f"main.{c}"]
        evase = R.from_euler("y", -SIGNE[c] * t[f"dehors.{c}"](p - .7) * 190, degrees=True)
        poignee.rotation_quaternion = poses.m(evase).to_quaternion() @ poignee.rotation_quaternion
    doigts(arm, "naturelle")


# ---------------------------------------------------------------- la course
def degres(a, b):
    """Le segment du dessin, en degrés depuis la verticale vers le bas, + vers l'avant."""
    return math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))


def tables_de_course():
    img = course.IMAGES
    suite = {"G": [r["s"] for r in img] + [r["o"] for r in img], "D": [r["o"] for r in img] + [r["s"] for r in img]}
    t = {}
    for c, jambes in suite.items():
        cuisse, mollet, pointe = [], [], []
        for hanche, genou, cheville, tangage, posee in jambes:
            a1, a2 = degres(hanche, genou), degres(genou, cheville)
            cuisse.append(a1)
            mollet.append(a2)
            pointe.append(tangage if posee else min(max(tangage, -a2 - 40), -a2 + 40))
        t[f"cuisse.{c}"], t[f"mollet.{c}"], t[f"pointe.{c}"] = boucle(cuisse), boucle(mollet), boucle(pointe)
    t["buste"] = boucle([r["buste"] for r in img] * 2)
    t["monte"] = boucle([r["haut"] for r in img] * 2)
    t["tourne"] = boucle([r["tourne"] for r in img] + [-r["tourne"] for r in img])
    return t


def balancier(p, c):
    """Où en est le bras `c` à la phase `p` : 0 tout en arrière, 1 tout devant. Il va et vient sans s'arrêter,
    à l'opposé de sa jambe, avec un léger retard."""
    return (1 - math.cos(2 * math.pi * (p - (1 if c == "G" else 5)) / 8)) / 2


# Ses bras à la course, aux deux bouts du balancier : (haut du bras, avant-bras, coude écarté, poignet rentré). Relevés sur le dessin.
DERRIERE, DEVANT = (-66, -4, .055, .06), (48, 122, .03, .1)


def courir(arm, t, p):
    """À la phase `p` (0 à 8), comptée comme les images du dessin : à 0 la jambe gauche se pose."""
    jambe, _, cheville, _ = poses.mesures(arm)
    os = arm.data.bones
    lean, twist = t["buste"](p), t["tourne"](p - .3)
    poses.placer(arm, np.array([0, 0, jambe + cheville - .08]), poses.angles(penche=lean * .4, tourne=-t["tourne"](p) * .5))
    poses.tourner(arm, "dos", poses.angles(penche=t["buste"](p - .3) * .75))
    poses.tourner(arm, "torse", poses.angles(penche=t["buste"](p - .4), tourne=twist))
    poses.tourner(arm, "cou", poses.angles(penche=t["buste"](p - .5) * .5, tourne=twist * .4))
    poses.tourner(arm, "tete", poses.angles(penche=4))
    bpy.context.view_layer.update()
    for c in "GD":
        hanche = np.array(arm.pose.bones[f"cuisse.{c}"].head)
        genou = hanche + course.angle(t[f"cuisse.{c}"](p)) * os[f"cuisse.{c}"].length + [SIGNE[c] * .01, 0, 0]
        bas = genou + course.angle(t[f"mollet.{c}"](p)) * os[f"mollet.{c}"].length
        pied, pli = bpy.data.objects[f"pied.{c}"], bpy.data.objects[f"mollet.{c} pli"]
        pied.location = bas.tolist()
        creux = genou - (hanche + bas) / 2
        pli.location = (genou + creux / max(1e-6, np.linalg.norm(creux)) * .5).tolist()
        rot = poses.angles(tourne=SIGNE[c] * 5) * R.from_euler("x", t[f"pointe.{c}"](p), degrees=True)
        pied.rotation_quaternion = (poses.m(rot) @ os[f"pied.{c}"].matrix_local.to_3x3()).to_quaternion()
    for c in "GD":
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        # L'avant-bras suit le haut du bras avec un temps de retard : le coude se plie et se déplie en passant.
        w, suit = balancier(p, c), balancier(p - .5, c)
        haut, ecarte = (a + (b - a) * w for a, b in ((DERRIERE[0], DEVANT[0]), (DERRIERE[2], DEVANT[2])))
        bas, rentre = (a + (b - a) * suit for a, b in ((DERRIERE[1], DEVANT[1]), (DERRIERE[3], DEVANT[3])))
        coude = epaule + course.angle(haut) * os[f"bras.{c}"].length + [SIGNE[c] * ecarte, 0, 0]
        poignet = coude + course.angle(bas) * os[f"avantbras.{c}"].length - [SIGNE[c] * rentre, 0, 0]
        poses.viser(arm, c, poignet, coude)
    for _ in range(2):
        bpy.context.view_layer.update()
        ecart = max(0, t["monte"](p)) - min(poses.semelle("G"), poses.semelle("D"))
        b = arm.pose.bones["bassin"]
        cible = b.matrix.copy()
        cible.translation.z += ecart
        b.matrix = cible
        for o in bpy.data.objects:
            if o.type == "EMPTY":
                o.location.z += ecart
    doigts(arm, "poing")


# ---------------------------------------------------------------- l'arrêt
def attendre(arm, u):
    """À la part `u` (0 à 1) du geste d'attente : deux respirations, un transfert de poids, un regard."""
    tour = 2 * math.pi * u
    posture.poser(arm, dict(souffle=math.sin(2 * tour), poids=.009 * math.sin(tour), tete=7 * math.sin(tour - .9), main=.012 * math.sin(2 * tour - 1.1)))
    doigts(arm, "naturelle", voir=False)


def cuire(arm, nombre, poser):
    """`nombre` intervalles, plus la première pose redite à la fin pour que la boucle se ferme."""
    images = []
    for k in range(nombre):
        for b in arm.pose.bones:
            b.matrix_basis = Matrix()
        poser(k / nombre)
        bpy.context.view_layer.update()
        images.append(atelier.poser(arm))
    return images + images[:1]


def main(blend, sortie):
    arm = atelier.ouvrir(blend)
    ips = atelier.IPS
    tm, tc = tables_de_marche(), tables_de_course()
    # La marche : son cycle dure une seconde, comme la vidéo ; elle avance de deux pas.
    pas = tm["appui"][1][-1] - tm["appui"][1][0]
    foulee = cuire(arm, ips, lambda u: marcher(arm, tm, 8 * u))
    attente = cuire(arm, round(6.4 * ips), lambda u: attendre(arm, u))
    # La course commence sur l'appui gauche, comme les gestes du jeu : ils se mélangent pied à pied.
    courses = {nom: cuire(arm, n, lambda u: courir(arm, tc, 8 * u + 1)) for nom, n in (("Course", 36), ("Sprint", 30))}
    gestes = {
        "Repos": (attente, 6.4, True, 0),
        "Son attente": (attente, 6.4, True, 0),
        "Marche": (foulee, 1.0, True, 2 * pas),
        "Course": (courses["Course"], 36 / ips, True, 6.5),
        # En attendant un sprint à elle : la même course, plus vite.
        "Sprint": (courses["Sprint"], 30 / ips, True, 11.43),
    }
    # Sa main posée sur la taille, doigt par doigt : le jeu la tourne lui-même, il lui faut ce modèle.
    for b in arm.pose.bones:
        b.matrix_basis = Matrix()
    attendre(arm, 0)
    bpy.context.view_layer.update()
    main_ = atelier.poser(arm)
    gestes["Main posture"] = ([main_, main_], 1 / ips, False, 0)
    print(f"marche {2 * pas:.2f} m/s")
    atelier.exporter(arm, gestes, sortie, des_doigts=("Main posture",))


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]))
