"""Les gestes complets de la première séquence (arrêt, marche, course), à partir des poses clés validées par Théo, et leur export pour le jeu.

Usage : python sequence.py ATELIER.blend SORTIE-brut.glb
Puis  : npm run alleger-gestes -- SORTIE-brut.glb src/persos/deuxieme/natifs.glb
Entre deux poses clés, chaque valeur suit une courbe fermée. Le buste, la tête et les mains suivent les hanches avec un léger retard.
Un pied posé recule à la vitesse annoncée au jeu : il ne glisse pas à la marche.
"""
import json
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
import course  # noqa: E402
import foulee as foulee_  # noqa: E402
import marche_ref as marche  # noqa: E402
import poses_cles as poses  # noqa: E402
import posture_ref as posture  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

SIGNE = {"G": 1, "D": -1}
# De combien l'os « doigts » tourne pour fermer la main au point voulu (voir `src/affichage/articulations.ts`).
FERME = {"naturelle": .35, "souple": .7, "poing": 1.0}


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
        x = .022 + (0 if q <= 4 else .05 * math.sin(math.pi * (q - 4) / 4))
        poses.poser_pied(arm, c, np.array([SIGNE[c] * x, y, cheville + h]), pointe, SIGNE[c] * 6, releve=55)
        poses.au_sol(arm, c, pose=q <= 4, mini=h)
    for c in "GD":
        bpy.context.view_layer.update()
        epaule = np.array(arm.pose.bones[f"bras.{c}"].head)
        devant, dehors = t[f"devant.{c}"](p - .15), t[f"dehors.{c}"](p - .15)
        chute = np.sqrt(max(0, (bras * .965) ** 2 - devant ** 2 - dehors ** 2))
        main = epaule + [SIGNE[c] * dehors, devant, -chute]
        poses.viser(arm, c, main, (epaule + main) / 2 + [SIGNE[c] * .03, .16, 0])
        poignee = bpy.data.objects[f"main.{c}"]
        evase = R.from_euler("y", -SIGNE[c] * t[f"dehors.{c}"](p - .7) * 190, degrees=True)
        poignee.rotation_quaternion = poses.m(evase).to_quaternion() @ poignee.rotation_quaternion
    doigts(arm, "naturelle")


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


def de_theo(arm, geste, images, debut):
    """Le haut du corps retouché par Théo (`relire.py`), posé sur ces images."""
    haut = {nom: [Quaternion(q) for q in qs] for nom, qs in json.loads((ICI / f"{geste}.json").read_text()).items()}
    nombre, neuves = len(images) - 1, []
    for k, vieille in enumerate(images[:-1]):
        ou = (debut + k / nombre) * 80
        i, reste = int(ou) % 80, ou % 1
        neuve = {}
        for b in arm.data.bones:  # les parents d'abord
            if not b.parent:
                neuve[b.name] = vieille[b.name]
                continue
            propre = vieille[b.parent.name].inverted() @ vieille[b.name]
            if b.name in haut:
                place = propre.translation
                voulu = haut[b.name][i].slerp(haut[b.name][(i + 1) % 80], reste)
                propre = Matrix.LocRotScale(place, voulu, None)
            neuve[b.name] = neuve[b.parent.name] @ propre
        neuves.append(neuve)
    return neuves + neuves[:1]


def attente_de_theo(arm, nombre):
    """L'attente telle que Théo l'a posée (`relire.py`) : `nombre` intervalles, plus la première image redite."""
    ses_os, images = json.loads((ICI / "attente.json").read_text()), []
    for k in range(nombre):
        image = {}
        for b in arm.data.bones:  # les parents d'abord
            suite = ses_os[b.name]
            ou = k / nombre * len(suite)
            a, z = suite[int(ou)], suite[(int(ou) + 1) % len(suite)]
            propre = Matrix.LocRotScale(Vector(a[:3]).lerp(Vector(z[:3]), ou % 1), Quaternion(a[3:]).slerp(Quaternion(z[3:]), ou % 1), None)
            image[b.name] = image[b.parent.name] @ propre if b.parent else propre
        images.append(image)
    return images + images[:1]


def image_par_image(arm, nom, nombre):
    """Un geste qui se joue une fois, relu image par image : `frein` (`relire.py`) ou `retour` (`retour.py`)."""
    ses_os, images = json.loads((ICI / f"{nom}.json").read_text()), []
    for k in range(nombre):
        image = {}
        for b in arm.data.bones:  # les parents d'abord
            suite = ses_os[b.name]
            a = suite[min(k, len(suite) - 1)]
            propre = Matrix.LocRotScale(Vector(a[:3]), Quaternion(a[3:]), None)
            image[b.name] = image[b.parent.name] @ propre if b.parent else propre
        images.append(image)
    return images


def main(blend, sortie):
    arm = atelier.ouvrir(blend)
    ips = atelier.IPS
    tm = tables_de_marche()
    # La marche : son cycle dure une seconde, comme la vidéo ; elle avance de deux pas.
    pas = tm["appui"][1][-1] - tm["appui"][1][0]
    foulee = cuire(arm, ips, lambda u: marcher(arm, tm, 8 * u))
    attente = attente_de_theo(arm, round(6.4 * ips))
    # La course commence le pied gauche sous elle, comme les gestes du jeu : ils se mélangent pied à pied.
    def cycle(allure, main_):
        def a(u):
            allure.courir(arm, u + .12)
            doigts(arm, main_)
        return a

    courses = {
        "Course": de_theo(arm, "course", cuire(arm, 37, cycle(foulee_, "souple")), .12),
        "Sprint": de_theo(arm, "sprint", cuire(arm, 30, cycle(course, "poing")), .12),
    }
    gestes = {
        "Repos": (attente, 6.4, True, 0),
        "Son attente": (attente, 6.4, True, 0),
        "Marche": (foulee, 1.0, True, 2 * pas),
        # La course de tous les jours, avec ses propres poses, bras retouchés par Théo (le jeu la mêle à la marche en dessous, au sprint au-dessus).
        "Course": (courses["Course"], 37 / ips, True, 7.4),
        # Le sprint : les jambes de `course.py` à fond, et le haut du corps tel que Théo l'a posé.
        "Sprint": (courses["Sprint"], 30 / ips, True, 11.43),
        # De son sprint à son redressement : le jeu glisse ensuite vers son attente.
        "Freinage": (image_par_image(arm, "frein", 49), 48 / ips, False, 0),
        # Puis elle revient à son attente en deux petits pas : ses pieds ne glissent pas.
        "Retour de freinage": (image_par_image(arm, "retour", 37), 36 / ips, False, 0),
    }
    # Sa main posée sur la taille, doigt par doigt : le jeu la tourne lui-même, il lui faut ce modèle.
    main_ = attente[0]
    gestes["Main posture"] = ([main_, main_], 1 / ips, False, 0)
    print(f"marche {2 * pas:.2f} m/s")
    atelier.exporter(arm, gestes, sortie, des_doigts=("Main posture",))
    atelier.noter_la_reference(gestes, ips, ICI / "attendu.json", sauf=("Main posture",))


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]))
