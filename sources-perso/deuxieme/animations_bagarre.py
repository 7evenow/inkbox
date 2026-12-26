"""Ses coups, au corps à corps : de la bagarre de rue. Des poings, des coudes, des genoux et des pieds, lourds et sales, jamais un geste propre de salle de sport.

Chaque coup est écrit pour son côté droit ; le jeu a les miroirs, et les alterne. Elle part « chargée » à droite (CHARGEE : le pied gauche devant, tout le corps tourné vers la droite),
frappe en passant le pied droit devant, et finit chargée à gauche, la même pose en miroir. N'importe quel coup en appelle donc n'importe quel autre, et elle avance à chaque fois sur l'autre.

Quatre temps : elle s'arme, elle touche (IMPACT), son poids l'emporte trop loin, et ce trop loin est déjà l'élan du suivant.

Réglages des poses : voir animations.py. Les places sont en pixels du dessin, 1000 font 1,79 m : (côté, devant, haut). Côté : positif à sa gauche. Elle fait 923 de haut, son menton est à 770, son ventre à 570.
"""
import math

import numpy as np
from animations import IPS, NEUTRE, complet, miroir, pose
from scipy.interpolate import PchipInterpolator
from scipy.optimize import least_squares

# Où chaque coup touche, de 0 à 1 dans son animation. Le jeu s'en sert (simulation/combat/coups.ts) : à garder d'accord avec lui.
IMPACT = {"Droite": .34, "Crochet lourd": .36, "Au foie": .36, "Coup de coude": .34, "Remontant": .36, "Marteau de poing": .4, "Grande droite": .42, "Deux poings": .44,
          "Tibia bas": .36, "Semelle": .38, "Genou au ventre": .36, "Tibia haut": .4, "Talon lourd": .42, "Balayette": .42, "Genou vole": .42}

G, D = "G", "D"
# Le retard de sa tête et de ses mains sur le reste, en secondes. Son coude et son poing arrivent ensemble : c'est tout son poids qui tape.
RETARD = {"tete": .02, "mainG": .03, "mainD": .03}
# Où vont ses poings (g, d) et ses coudes (cg, cd). Un coude qu'on ne précise pas suit.
LIEUX = ("g", "d", "cg", "cd")


def P(ou, avant=0, gauche=0, tour=0, regarde=0, menton=8, partage=(.42, .22, .36), g=None, d=None, cg=None, cd=None, **r):
    """`ou` : de combien ses hanches se déplacent. `avant`, `gauche` : là où penche son buste, vu de l'autre, quel que soit son `tour` (positif : vers sa gauche).
    Sa tête reste sur l'autre, le menton rentré. Le reste : comme `pose`."""
    tronc, t = [], 0
    for part in partage:
        t += part * tour
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        tronc.append([part * (gauche * s + avant * c), part * (gauche * c - avant * s), part * tour])
    return pose(depl=list(ou), bassin=tronc[0], dos=tronc[1], torse=tronc[2], tete=[menton - .85 * avant, -.8 * gauche, max(-88, min(88, regarde - .95 * tour))], poing=1, **r), dict(g=g, d=d, cg=cg, cd=cd)


def retourne(Q):
    """La même pose, de l'autre côté."""
    q, lieux = Q
    envers = {"g": "d", "d": "g", "cg": "cd", "cd": "cg"}
    return miroir(q), {envers[k]: None if v is None else (-v[0], *v[1:]) for k, v in lieux.items()}


def courbe(suite, boucle):
    t = np.array([u for u, _ in suite], float)
    y = np.array([v for _, v in suite], float)
    if boucle:
        t, y = np.r_[t[-1] - 1, t, t[0] + 1, t[1] + 1], np.vstack([y[-1:], y, y[:2]])
    return PchipInterpolator(t, y)


class Bagarre:
    """Ses gestes, écrits en disant où vont ses poings : à chaque image, on cherche comment tourner ses bras pour qu'ils y soient. `corps` : le squelette de calcul."""

    def __init__(self, corps):
        self.corps = corps

    def poing(self, P, c, r, torse, epaule):
        """Où sont son poing et son coude, avec ce bras-là."""
        os_ = self.corps.os
        L = self.corps.un_bras(P | {"bras" + c: r[:3], "coude" + c: r[3:4]}, c, 1 if c == G else -1)
        tourne = torse @ L["epaule." + c]
        la = epaule + tourne @ (os_["bras." + c][1] - os_["epaule." + c][1])
        tourne = tourne @ L["bras." + c]
        plie = la + tourne @ (os_["avantbras." + c][1] - os_["bras." + c][1])
        tourne = tourne @ L["avantbras." + c]
        poignet = plie + tourne @ (os_["main." + c][1] - os_["avantbras." + c][1])
        return poignet + tourne @ L["main." + c] @ (os_["main." + c][2] - os_["main." + c][1]) * .75, plie

    def bras(self, P, c, but, coude, sur, departs, pres, tire=500):
        """Ce bras-là, le poing à cette place. `sur` : à quel point son coude compte, de 0 à 1. `pres` : le bras dont il s'éloigne le moins possible, et `tire` : plus petit, il y tient plus."""
        vise, vers = np.array([but[0], -but[1], but[2]]), np.array([coude[0], -coude[1], coude[2]])
        R, T = self.corps.monde(*self.corps.poser(P))
        Rt, epaule = R["torse"], T["epaule." + c]

        def ecart(r):
            poing, plie = self.poing(P, c, r, Rt, epaule)
            return np.concatenate([(poing - vise) / 30, (plie - vers) * sur * .4 / 30, (r - pres) / tire])
        essais = [least_squares(ecart, np.clip(depart, *BORNES), bounds=BORNES, max_nfev=40, xtol=1e-4, ftol=1e-4) for depart in departs]
        return min(essais, key=lambda r: r.cost).x

    def geste(self, duree, suite, boucle):
        fn = {k: courbe([(u, complet(q)[k]) for u, (q, _) in suite], boucle) for k in NEUTRE}
        lieux = {}
        for k in LIEUX:
            dits = [(u, l[k]) for u, (_, l) in suite if l[k] is not None] or [(0, (0, 0, 0))]
            if len(dits) == 1:
                dits.append((1, dits[0][1]))
            lieux[k] = courbe(dits, boucle)
        surs = {k: courbe([(u, [0. if l[k] is None else 1.]) for u, (_, l) in suite], boucle) for k in ("cg", "cd")}

        def en(u):
            return {k: np.array(f((u - RETARD.get(k, 0) / duree) % 1 if boucle else max(0, u - RETARD.get(k, 0) / duree))) for k, f in fn.items()}
        # D'abord les poses clés, puis ce qu'il y a entre elles : un bras ne change pas de façon de se plier en chemin.
        bras = {}
        for c, k in ((G, "g"), (D, "d")):
            vus, pres = [], DEPARTS[0]
            for i, (u, _) in enumerate(suite):
                pres = self.bras(en(u), c, lieux[k](u), lieux["c" + k](u), float(surs["c" + k](u)[0]), [pres, *DEPARTS], pres, 5000 if i == 0 else 260)
                vus.append((u, pres))
            bras[c] = courbe(vus, boucle)
        n = round(duree * IPS)
        images = []
        for i in range(n + 1):
            u = i / n
            P = en(u)
            for c, k in ((G, "g"), (D, "d")):
                pres = bras[c](u % 1 if boucle else u)
                r = self.bras(P, c, lieux[k](u), lieux["c" + k](u), float(surs["c" + k](u)[0]), [pres], pres, 120)
                P["bras" + c], P["coude" + c] = r[:3], r[3:4]
            images.append(P)
        return lambda u: {k: v.copy() for k, v in images[round(u * n) % (n + 1)].items()}


BORNES = ([-200, -60, -80, 2], [90, 115, 110, 142])
DEPARTS = [np.array(d, float) for d in ([-70, 20, 60, 40], [30, 40, 0, 80], [-120, 20, 30, 60], [-60, 70, 0, 90], [-90, 0, 90, 15], [-80, 85, 20, 15], [-60, 0, 90, 50])]


def clips(corps, seulement=None):
    """`seulement` : pour un essai rapide, le nom de ceux qu'on veut."""
    C = {}
    bagarre = Bagarre(corps)

    def ajout(nom, duree, suite, boucle=False, vent=0):
        if seulement and nom not in seulement:
            return
        fn = bagarre.geste(duree, suite, boucle)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    def pieds(g, d, tg=(0, 12, 0), td=(0, 12, 0)):
        """Ses deux chevilles : (écart, devant, haut), et comment sont tournés ses pieds."""
        return dict(pasG=list(g), planteG=list(tg), pasD=list(d), planteD=list(td))

    # Chargée à droite : basse, large, tordue sur sa jambe arrière. Le poing droit traîne à la hanche, le gauche devant son visage.
    chargee = P((-18, 30, -92), 24, -8, -52, g=(70, 230, 760), d=(-190, -60, 480), cg=(150, 130, 610), cd=(-250, -110, 590),
                **pieds((104, 150, 68), (112, -150, 84), (0, 10, 0), (16, 46, 0)))
    fin = retourne(chargee)

    def finit(devant=0, bas=0, d=None, **r):
        """Chargée à gauche, un peu plus loin devant. `d` : son poing droit n'est pas encore revenu."""
        q, lieux = fin
        q = pose(q, **r)
        q["depl"] = list(np.array(q["depl"], float) + [0, devant, bas])
        for c in (G, D):
            q["pas" + c] = list(np.array(q["pas" + c], float) + [0, 0 if "pas" + c in r else devant, 0])
        lieux = {k: (v[0], v[1] + devant, v[2] + bas) for k, v in lieux.items()}
        return q, lieux if d is None else lieux | {"d": d, "cd": None}

    # ================================================================ les poings
    # La droite : elle part de la hanche, tout le corps jeté derrière, et l'épaule finit dans le menton. Elle ne revient pas : elle traverse.
    ajout("Droite", .5, [
        (0, chargee),
        (.15, P((-34, 50, -118), 16, -16, -74, g=(60, 270, 740), d=(-240, -130, 560), cg=(140, 160, 590), cd=(-260, -120, 640), **pieds((104, 160, 68), (110, -120, 92), (0, 10, 0), (24, 50, 0)))),
        (.34, P((24, 200, -56), 26, 12, 62, g=(150, 90, 600), d=(-6, 664, 772), cg=(210, 20, 560), epauleD=[24, 10], **pieds((104, 90, 74), (96, 150, 92), (12, 20, 0), (-6, -4, 0)))),
        (.45, P((44, 240, -96), 40, 26, 92, g=(170, 50, 560), d=(170, 580, 640), cg=(230, -20, 560), cd=(-20, 500, 690), epauleD=[26, 6], **pieds((104, 20, 92), (100, 230, 68), (28, 34, 0), (0, 0, 0)))),
        (.7, finit(56, -14, d=(60, 330, 600))),
        (1, finit(40))], vent=6)

    # Le crochet : le bras très large, le coude à hauteur d'épaule, et tout le buste qui tourne avec. Il arrive de l'extérieur, là où on ne l'attend pas.
    ajout("Crochet lourd", .54, [
        (0, chargee),
        (.17, P((-44, 60, -130), 18, -26, -70, g=(60, 260, 750), d=(-330, 0, 690), cg=(140, 150, 600), cd=(-270, 30, 720), **pieds((108, 170, 68), (112, -110, 90), (0, 12, 0), (22, 50, 0)))),
        (.36, P((26, 180, -56), 20, 6, 58, g=(140, 120, 640), d=(20, 540, 800), cg=(210, 30, 580), cd=(-190, 400, 780), epauleD=[18, 16], **pieds((106, 100, 74), (100, 130, 84), (10, 24, 0), (10, -20, 0)))),
        (.47, P((48, 210, -96), 30, 24, 104, g=(160, 40, 600), d=(260, 440, 700), cg=(230, -30, 570), cd=(60, 470, 760), epauleD=[26, 10], **pieds((106, 40, 92), (104, 210, 68), (28, 40, 0), (0, -10, 0)))),
        (.72, finit(40, -16, d=(120, 280, 640))),
        (1, finit(30))], vent=7)

    # Au foie : elle plonge sous le coude, presque à genoux, et remonte le poing dans les côtes en poussant sur ses jambes.
    ajout("Au foie", .54, [
        (0, chargee),
        (.17, P((-60, 90, -186), 34, -30, -62, g=(70, 300, 700), d=(-250, -20, 330), cg=(150, 180, 560), cd=(-270, -60, 450), **pieds((112, 190, 68), (116, -100, 96), (0, 14, 0), (28, 48, 0)))),
        (.36, P((-10, 240, -110), 26, -14, 52, g=(110, 190, 780), d=(0, 610, 580), cg=(190, 90, 640), cd=(-110, 400, 510), epauleD=[22, -4], **pieds((106, 130, 72), (104, 150, 82), (8, 24, 0), (6, -20, 0)))),
        (.47, P((14, 250, -70), 12, 0, 78, g=(130, 140, 740), d=(60, 540, 720), cg=(210, 40, 620), epauleD=[24, 4], **pieds((106, 80, 90), (104, 214, 68), (26, 34, 0), (0, -12, 0)))),
        (.72, finit(40, 6, d=(20, 340, 720))),
        (1, finit(30))], vent=5)

    # Le coude : collée à l'autre, le bras replié comme une masse, elle lui passe le coude en travers du visage.
    ajout("Coup de coude", .48, [
        (0, chargee),
        (.15, P((-30, 80, -120), 14, -14, -72, g=(80, 250, 720), d=(-120, 60, 770), cg=(160, 140, 590), cd=(-250, -40, 720), **pieds((104, 170, 68), (108, -90, 88), (0, 12, 0), (20, 48, 0)))),
        (.34, P((14, 250, -54), 24, 10, 66, g=(150, 130, 620), d=(60, 290, 790), cg=(210, 40, 560), cd=(-14, 450, 790), epauleD=[26, 14], **pieds((104, 120, 76), (98, 170, 84), (12, 24, 0), (0, -10, 0)))),
        (.45, P((36, 262, -104), 34, 22, 100, g=(170, 80, 580), d=(200, 200, 700), cg=(230, -20, 560), cd=(130, 390, 740), epauleD=[28, 8], **pieds((104, 60, 94), (102, 236, 68), (28, 38, 0), (0, -4, 0)))),
        (.7, finit(56, -10, d=(80, 260, 640))),
        (1, finit(40))], vent=6)

    # Le remontant : ramassée sous lui, elle se déplie d'un coup, le poing sous le menton. Ses talons décollent presque.
    ajout("Remontant", .54, [
        (0, chargee),
        (.17, P((-40, 110, -196), 36, -16, -56, g=(70, 300, 680), d=(-190, 40, 300), cg=(150, 180, 540), cd=(-240, -60, 420), **pieds((108, 190, 68), (112, -90, 96), (0, 12, 0), (30, 46, 0)))),
        (.36, P((10, 220, -44), -4, -2, 40, menton=2, g=(150, 100, 620), d=(-20, 420, 790), cg=(210, 20, 570), cd=(-70, 330, 640), epauleD=[16, 14], **pieds((102, 130, 88), (98, 160, 84), (24, 22, 0), (14, -10, 0)))),
        (.47, P((18, 224, -20), -14, 6, 56, menton=0, g=(170, 40, 600), d=(10, 370, 960), cg=(220, -40, 570), epauleD=[12, 26], **pieds((102, 90, 104), (98, 200, 80), (34, 28, 0), (12, -10, 0)))),
        (.74, finit(44, 4, d=(-20, 320, 840))),
        (1, finit(36))], vent=5)

    # Le marteau : le poing monte au-dessus de sa tête, et s'abat sur la nuque comme on enfonce un pieu. Elle finit pliée en deux dessus.
    ajout("Marteau de poing", .58, [
        (0, chargee),
        (.2, P((-20, 90, -50), -12, -16, -46, menton=4, g=(80, 290, 760), d=(-130, 0, 1010), cg=(150, 170, 620), cd=(-190, 20, 860), epauleD=[-6, 26], **pieds((104, 170, 68), (108, -90, 104), (0, 12, 0), (36, 40, 0)))),
        (.4, P((14, 220, -120), 40, 8, 34, g=(150, 120, 560), d=(-6, 480, 790), cg=(220, 20, 520), epauleD=[26, 8], **pieds((106, 130, 74), (100, 180, 80), (10, 20, 0), (0, 0, 0)))),
        (.5, P((26, 250, -190), 62, 16, 50, menton=0, g=(180, 90, 470), d=(40, 460, 420), cg=(250, 10, 480), cd=(-60, 440, 540), epauleD=[22, -6], **pieds((108, 90, 86), (106, 240, 68), (22, 30, 0), (0, 0, 0)))),
        (.74, finit(56, -60, d=(0, 320, 460))),
        (1, finit(44))], vent=6)

    # Pour en finir, la grande droite : elle arme jusqu'à lui montrer son dos, et y met tout. Le poing traverse, et l'emporte elle aussi d'un pas de trop.
    ajout("Grande droite", .74, [
        (0, chargee),
        (.24, P((-60, 40, -150), 12, -22, -104, g=(40, 290, 760), d=(-150, -270, 600), cg=(110, 200, 610), cd=(-170, -210, 720), epauleD=[-24, 8], **pieds((112, 200, 68), (118, -170, 84), (0, 14, 0), (18, 64, 0)))),
        (.34, P((-20, 130, -140), 24, -6, -40, g=(110, 230, 680), d=(-300, 0, 700), cg=(190, 90, 590), cd=(-240, 0, 740), **pieds((110, 160, 68), (112, -40, 110), (0, 16, 0), (30, 40, 0)))),
        (.42, P((36, 270, -70), 30, 16, 68, g=(180, 60, 560), d=(0, 730, 765), cg=(240, -30, 540), epauleD=[30, 8], **pieds((108, 100, 80), (98, 230, 88), (18, 26, 0), (-6, -4, 0)))),
        (.54, P((66, 310, -170), 48, 36, 122, menton=2, g=(150, -50, 560), d=(290, 520, 520), cg=(210, -130, 560), cd=(110, 520, 610), epauleD=[28, 0], **pieds((110, 40, 104), (110, 370, 68), (36, 44, 0), (0, -8, 0)))),
        (.78, finit(110, -40, d=(120, 340, 520))),
        (1, finit(80))], vent=8)

    # Les deux poings joints : elle se cambre, et l'écrase au sol de tout son poids.
    ajout("Deux poings", .76, [
        (0, chargee),
        (.26, P((-6, 80, -30), -26, -6, -18, menton=-2, partage=(.34, .28, .38), g=(10, -40, 1040), d=(-40, -50, 1040), cg=(120, 60, 960), cd=(-150, 40, 960), epaule=[-4, 28], **pieds((106, 170, 72), (108, -60, 110), (0, 12, 0), (40, 32, 0)))),
        (.44, P((6, 220, -130), 48, 2, 8, g=(24, 480, 770), d=(-16, 484, 770), cg=(120, 330, 690), cd=(-110, 330, 690), epaule=[22, 4], **pieds((112, 150, 70), (108, 170, 76), (6, 18, 0), (4, 14, 0)))),
        (.53, P((8, 250, -240), 82, 2, 8, menton=-10, g=(26, 420, 210), d=(-14, 424, 210), cg=(130, 330, 300), cd=(-120, 330, 300), epaule=[16, -8], **pieds((120, 130, 72), (118, 230, 68), (8, 24, 0), (0, 20, 0)))),
        (.7, P((8, 240, -220), 72, 2, 8, menton=-4, g=(60, 390, 240), d=(-50, 394, 240), **pieds((120, 120, 74), (118, 230, 68), (10, 24, 0), (0, 20, 0)))),
        (1, finit(80, -20))], vent=7)

    # ================================================================ les pieds et les genoux
    def frappe_du_pied(ou, avant, gauche, tour, cheville, pied, appui, **r):
        """Debout sur la jambe gauche, le pied droit à cette place."""
        (x, a, h), (pit, yaw) = appui
        return P(ou, avant, gauche, tour, pasG=[x, a, h], planteG=[pit, yaw, 0], pasD=[-cheville[0], cheville[1], cheville[2]], planteD=list(pied), **r)

    # Le tibia dans la cuisse : une batte. La hanche ouvre, la jambe tombe en travers, et elle repose le pied devant, déjà sur l'autre.
    ajout("Tibia bas", .54, [
        (0, chargee),
        (.17, frappe_du_pied((20, 80, -96), 16, -4, -34, (-190, -90, 170), (50, -30, 0), ((90, 150, 68), (0, 40)), g=(60, 270, 740), d=(-150, 120, 740), cg=(150, 160, 600), cd=(-250, 30, 600))),
        (.36, frappe_du_pied((56, 130, -84), 4, 22, 62, (-20, 470, 300), (40, 60, 10), ((84, 130, 74), (8, 74)), g=(190, 210, 760), d=(-210, -90, 520), cg=(270, 100, 640), cd=(-250, -60, 640))),
        (.47, frappe_du_pied((62, 150, -96), 10, 22, 92, (110, 440, 250), (40, 80, 10), ((84, 120, 78), (12, 84)), g=(210, 170, 740), d=(-150, -130, 520), cg=(280, 60, 620))),
        (.72, finit(44, -14, pasD=[100, 190, 92], planteD=[4, 10, 0])),
        (1, finit(36))], vent=5)

    # La semelle : le genou remonte contre sa poitrine, puis toute la jambe part à plat dans le ventre, comme on enfonce une porte.
    ajout("Semelle", .58, [
        (0, chargee),
        (.2, frappe_du_pied((10, 60, -70), 20, 4, -10, (-60, 200, 420), (-20, 0, 0), ((82, 120, 68), (0, 26)), g=(110, 250, 740), d=(-140, 230, 700), cg=(200, 130, 600), cd=(-230, 90, 580))),
        (.38, frappe_du_pied((26, 170, -48), -20, 12, 30, (0, 580, 490), (-78, 4, 0), ((80, 110, 84), (20, 46)), menton=14, g=(210, 130, 700), d=(-230, 20, 560), cg=(270, 20, 600), cd=(-250, -60, 620))),
        (.48, frappe_du_pied((28, 196, -56), -16, 12, 34, (0, 600, 470), (-74, 4, 0), ((80, 110, 90), (26, 48)), menton=14, g=(220, 110, 680), d=(-230, 0, 540), cg=(270, 0, 590), cd=(-250, -80, 610))),
        (.72, finit(70, -30, pasD=[104, 260, 78], planteD=[-10, 10, 0])),
        (1, finit(60))], vent=6)

    # Le genou : elle rentre dedans, les deux coudes qui tirent en arrière, et le genou monte dans l'estomac.
    ajout("Genou au ventre", .52, [
        (0, chargee),
        (.16, P((-6, 80, -130), 28, -6, -44, g=(100, 330, 760), d=(-90, 270, 720), cg=(180, 200, 620), cd=(-220, 110, 580), **pieds((96, 170, 68), (104, -110, 110), (0, 14, 0), (40, 30, 0)))),
        (.36, P((26, 220, -20), -14, 8, 38, menton=16, g=(170, 60, 500), d=(-160, 90, 520), cg=(230, -60, 580), cd=(-230, -40, 600), caleD=0, cuisseD=[-112, -6, 0], genouD=118, piedD=[44], pasG=[74, 110, 96], planteG=[32, 24, 0])),
        (.46, P((30, 240, -8), -18, 8, 44, menton=18, g=(180, 20, 480), d=(-170, 60, 500), cg=(230, -90, 570), cd=(-230, -70, 590), caleD=0, cuisseD=[-122, -6, 0], genouD=122, piedD=[46], pasG=[74, 110, 104], planteG=[38, 26, 0])),
        (.72, finit(60, -20, pasD=[104, 220, 96], planteD=[-4, 10, 0])),
        (1, finit(50))], vent=5)

    # Le tibia dans les côtes : la hanche passe devant, le corps bascule de l'autre côté, et la jambe arrive à plat, sans élégance.
    ajout("Tibia haut", .6, [
        (0, chargee),
        (.2, frappe_du_pied((34, 80, -90), 10, 6, -24, (-230, 0, 330), (50, -30, 0), ((86, 150, 68), (0, 46)), g=(100, 260, 740), d=(-130, 160, 720), cg=(190, 140, 600), cd=(-240, 50, 580))),
        (.4, frappe_du_pied((76, 130, -30), -14, 40, 74, (-10, 480, 680), (46, 60, 40), ((78, 110, 92), (26, 92)), menton=4, g=(250, 200, 680), d=(-240, -90, 520), cg=(300, 80, 600), cd=(-230, -50, 640))),
        (.5, frappe_du_pied((80, 140, -44), -8, 38, 106, (150, 430, 620), (46, 86, 40), ((78, 100, 96), (28, 108)), menton=4, g=(260, 150, 660), d=(-160, -160, 520), cg=(300, 40, 590))),
        (.74, finit(50, -24, pasD=[104, 200, 110], planteD=[6, 16, 0])),
        (1, finit(40))], vent=7)

    # Le talon : la jambe monte haut, et retombe comme une hache sur l'épaule. Le sol le sent.
    ajout("Talon lourd", .62, [
        (0, chargee),
        (.22, frappe_du_pied((20, 100, -36), -14, 14, 14, (-60, 380, 800), (-10, 0, 0), ((82, 130, 84), (18, 34)), menton=12, g=(190, 200, 720), d=(-220, 90, 640), cg=(270, 80, 610), cd=(-260, 0, 600))),
        (.42, frappe_du_pied((20, 190, -66), 14, 8, 26, (-10, 470, 640), (-34, 4, 0), ((84, 120, 78), (12, 36)), g=(230, 160, 620), d=(-230, -60, 560), cg=(280, 40, 570), cd=(-250, -80, 640))),
        (.54, P((12, 250, -170), 44, 6, 30, menton=0, g=(210, 170, 500), d=(-190, 20, 480), cg=(280, 60, 520), cd=(-250, -50, 560), **pieds((104, 100, 90), (90, 360, 72), (24, 36, 0), (-6, 4, 0)))),
        (.76, finit(90, -50)),
        (1, finit(70))], vent=6)

    # Pour en finir, la balayette : accroupie, une main presque au sol, la jambe rase tout et lui prend les deux pieds.
    ajout("Balayette", .72, [
        (0, chargee),
        (.22, frappe_du_pied((40, 70, -200), 34, 0, -40, (-250, -70, 90), (30, -30, 0), ((100, 150, 68), (0, 40)), g=(170, 280, 420), d=(-170, 120, 620), cg=(230, 160, 510), cd=(-270, 20, 540))),
        (.42, frappe_du_pied((70, 90, -226), 26, 34, 56, (-30, 470, 100), (24, 40, 20), ((104, 110, 76), (8, 72)), g=(300, 160, 230), d=(-230, 10, 620), cg=(310, 100, 350), cd=(-270, -60, 650))),
        (.54, frappe_du_pied((66, 100, -214), 26, 30, 116, (230, 340, 110), (24, 100, 20), ((104, 90, 84), (14, 110)), g=(300, 60, 260), d=(-90, -70, 640), cg=(320, 30, 380))),
        (.78, finit(20, -80)),
        (1, finit(20))], vent=7)

    # Et le genou volé : elle saute dedans, tout le corps derrière le genou, en plein visage.
    ajout("Genou vole", .72, [
        (0, chargee),
        (.2, P((-6, 90, -190), 40, 0, -30, g=(130, 180, 480), d=(-180, 60, 420), cg=(210, 40, 520), cd=(-250, -60, 510), **pieds((100, 170, 68), (106, -80, 104), (0, 14, 0), (36, 30, 0)))),
        (.42, P((16, 260, 150), -10, 4, 22, menton=16, g=(170, 20, 540), d=(-170, 60, 540), cg=(220, -80, 640), cd=(-220, -60, 650), caleG=0, caleD=0, cuisseD=[-128, -4, 0], genouD=128, piedD=[48], cuisseG=[24, 6, 0], genouG=48, piedG=[52])),
        (.54, P((20, 290, 130), -20, 4, 26, menton=18, g=(210, -10, 560), d=(-210, 20, 560), cg=(230, -110, 650), cd=(-230, -90, 660), caleG=0, caleD=0, cuisseD=[-122, -4, 0], genouD=120, piedD=[46], cuisseG=[30, 8, 0], genouG=66, piedG=[50])),
        (.78, finit(110, -110)),
        (1, finit(90))], vent=6)

    # ================================================================ entre deux coups
    # Elle attend le suivant, basse, les épaules qui roulent, les poings ouverts puis serrés. Rien de sage.
    garde = P((-10, 20, -70), 20, -4, -26, g=(90, 240, 690), d=(-130, 150, 600), cg=(190, 110, 570), cd=(-250, 10, 560), **pieds((108, 120, 68), (112, -110, 74), (0, 12, 0), (6, 42, 0)))

    def bouge(mains=(0, 0, 0), **r):
        q, lieux = garde
        q = dict(q)
        for k, v in r.items():
            q[k] = list(np.array(q[k], float) + v)
        return q, {k: tuple(np.array(v, float) + np.array(mains) * (1 if k in ("g", "cg") else .7) + q["depl"] - garde[0]["depl"]) for k, v in lieux.items()}
    ajout("Garde de rue", 1.3, [
        (0, garde),
        (.25, bouge((6, 14, -14), depl=[14, 6, -16], torse=[3, 3, 5], tete=[-2, -3, -5])),
        (.5, bouge((0, -6, 14), depl=[24, 0, 4], bassin=[-1, 3, 2], torse=[-2, 2, 3], tete=[2, -4, -3])),
        (.75, bouge((-8, 6, -4), depl=[8, -6, -12], torse=[2, -2, -3], tete=[-2, 2, 4]))], boucle=True, vent=1)

    # Un coup la prend au visage : sa tête part, son pied recule d'un pas, et elle revient dessus. Le coup vient de sa gauche ; le jeu a le miroir.
    ajout("Sonnee", .42, [
        (0, garde),
        (.12, P((-50, -40, -80), -14, -18, -52, regarde=-40, menton=-8, g=(130, 150, 560), d=(-260, -20, 600), **pieds((108, 90, 74), (112, -150, 70), (10, 12, 0), (4, 46, 0)))),
        (.4, P((-46, -70, -120), 6, -22, -46, regarde=-26, menton=6, g=(120, 180, 560), d=(-220, 0, 520), **pieds((108, 60, 70), (118, -230, 72), (0, 12, 0), (6, 48, 0)))),
        (1, garde)], vent=2)

    # Le bond : une seule explosion sèche dans le dos, et elle est sur lui. Ramassée, l'épaule la première, le poing droit déjà armé, le pied gauche qui cherche le sol devant.
    ajout("Bond de rue", .34, [
        (0, P((0, 0, -120), 36, 0, -20, g=(110, 60, 480), d=(-190, -140, 500), **pieds((100, 110, 68), (106, -130, 96), (0, 10, 0), (34, 30, 0)))),
        (.22, P((0, 60, -40), 50, 0, -44, menton=0, g=(50, 250, 640), d=(-220, -150, 520), cd=(-230, -140, 640), caleG=0, caleD=0, cuisseG=[-84, 8, 0], genouG=112, piedG=[20], cuisseD=[10, 10, 0], genouD=46, piedD=[54])),
        (.62, P((0, 70, -30), 34, -6, -60, g=(60, 270, 690), d=(-240, -130, 560), cd=(-250, -120, 660), caleG=0, caleD=0, cuisseG=[-104, 8, 0], genouG=92, piedG=[2], cuisseD=[-6, 12, 0], genouD=82, piedD=[46])),
        (1, P((-20, 60, -124), 24, -14, -66, g=(60, 260, 740), d=(-240, -110, 540), cd=(-260, -120, 640), **pieds((106, 190, 68), (112, -120, 92), (-6, 10, 0), (24, 48, 0))))], vent=8)
    return C
