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
IMPACT = {"Grand swing": .34, "Casse nez": .29, "Crochet lourd": .34, "Coude retourne": .4, "Du sol": .37, "Coude marteau": .38,
          "Semelle": .37, "Tibia bas": .35, "Tibia haut": .38, "Talon lourd": .42, "Genou au ventre": .35, "Ruade": .38,
          "Dans le dos": .52, "Dans les reins": .52, "Torpille": .42, "Ecrase": .54, "Boulet": .4, "Balayette": .42, "Arrache": .38}

G, D = "G", "D"
# Le retard de sa tête et de ses mains sur le reste, en secondes. Son coude et son poing arrivent ensemble : c'est tout son poids qui tape.
RETARD = {"tete": .02, "mainG": .03, "mainD": .03}
# Où vont ses poings (g, d) et ses coudes (cg, cd). Un coude qu'on ne précise pas suit.
LIEUX = ("g", "d", "cg", "cd")


def P(ou, avant=0, gauche=0, tour=0, regarde=0, menton=8, vire=0, partage=(.42, .22, .36), g=None, d=None, cg=None, cd=None, **r):
    """`ou` : de combien ses hanches se déplacent. `avant`, `gauche` : là où penche son buste, vu de l'autre, quel que soit son `tour` (positif : vers sa gauche).
    `vire` : tout son corps a déjà tourné de cet angle, en plus. Sa tête reste sur l'autre, le menton rentré. Le reste : comme `pose`."""
    tronc, t = [], vire
    for part in partage:
        t += part * tour
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        tronc.append([part * (gauche * s + avant * c), part * (gauche * c - avant * s), part * tour])
    tronc[0][2] += vire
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

    # Tout part d'ici et y revient. Chargée à droite : presque à genoux, jetée sur sa jambe avant, tout le corps tordu, le poing droit qui traîne loin derrière.
    # Un coup de la droite la laisse dans la même pose en miroir : n'importe lequel suit donc n'importe lequel, poing ou pied.
    chargee = P((-24, 170, -206), 42, -12, -80, menton=2, g=(10, 390, 600), d=(-230, -100, 430), cg=(90, 260, 520), cd=(-250, -90, 560),
                **pieds((104, 270, 68), (98, -130, 108), (0, 14, 0), (38, 34, 0)))
    fin = retourne(chargee)

    def finit(devant=0, bas=0, vire=0, d=None, **r):
        """Chargée à gauche, un peu plus loin devant, ou après un tour entier. `d` : son poing droit n'est pas encore revenu."""
        q, lieux = fin
        q = pose(q, **r)
        q["depl"] = list(np.array(q["depl"], float) + [0, devant, bas])
        q["bassin"] = list(np.array(q["bassin"], float) + [0, 0, vire])
        for c, sens in ((G, 1), (D, -1)):
            q["pas" + c] = list(np.array(q["pas" + c], float) + [0, 0 if "pas" + c in r else devant, 0])
            q["plante" + c] = list(np.array(q["plante" + c], float) + [0, sens * vire, 0])
        lieux = {k: (v[0], v[1] + devant, v[2] + bas) for k, v in lieux.items()}
        return q, lieux if d is None else lieux | {"d": d, "cd": None}

    # ================================================================ les poings et les coudes
    # Le grand swing : elle lui montre son dos, le poing haut derrière la tête, et se jette tout entière dessus. Une seule ligne, du talon au poing.
    ajout("Grand swing", .44, [
        (0, chargee),
        (.15, P((-46, 60, -120), -2, -28, -100, menton=6, g=(60, 370, 760), d=(-180, -240, 900), cg=(110, 240, 660), cd=(-230, -140, 790), epauleD=[-20, 24], **pieds((110, 300, 150), (108, -160, 72), (-20, 6, 0), (6, 56, 0)))),
        (.34, P((22, 224, -152), 34, 12, 66, menton=2, g=(180, 60, 500), d=(-6, 700, 770), cg=(230, -50, 560), epauleD=[34, 12], **pieds((104, 372, 68), (70, -236, 142), (0, 14, 0), (62, 0, 0)))),
        (.46, P((44, 260, -226), 58, 28, 104, menton=0, g=(170, 40, 470), d=(240, 580, 450), cg=(230, -70, 560), cd=(100, 540, 560), epauleD=[28, -4], **pieds((106, 372, 68), (62, -170, 180), (0, 20, 0), (66, -6, 0)))),
        (.72, finit(40, -30, d=(130, 480, 500))),
        (1, finit(20))], vent=9)

    # Le direct d'épaule : bas, sec, l'épaule devant comme on enfonce une porte, et le poing au bout. Le plus vif.
    ajout("Casse nez", .38, [
        (0, chargee),
        (.12, P((-34, 120, -226), 46, -20, -92, menton=2, g=(10, 400, 660), d=(-240, -60, 640), cg=(90, 260, 540), cd=(-260, -110, 640), **pieds((104, 300, 90), (104, -150, 74), (-8, 12, 0), (6, 46, 0)))),
        (.29, P((26, 230, -186), 30, -6, 74, menton=2, g=(170, 100, 600), d=(-10, 710, 740), cg=(230, 0, 540), epauleD=[36, 8], **pieds((100, 372, 68), (76, -220, 126), (0, 12, 0), (56, 2, 0)))),
        (.42, P((34, 256, -196), 34, 4, 92, menton=2, g=(180, 60, 580), d=(40, 700, 700), cg=(230, -40, 540), epauleD=[34, 6], **pieds((100, 372, 68), (76, -200, 136), (0, 16, 0), (58, 0, 0)))),
        (.7, finit(36, -10, d=(70, 480, 600))),
        (1, finit(16))], vent=8)

    # Le crochet de chantier : le bras presque tendu, à l'horizontale, comme une barre de fer, et tout le corps qui bascule derrière.
    ajout("Crochet lourd", .46, [
        (0, chargee),
        (.17, P((-70, 130, -240), 30, -48, -92, menton=4, g=(20, 370, 700), d=(-380, -40, 600), cg=(100, 240, 560), cd=(-330, -60, 640), **pieds((112, 290, 68), (120, -130, 104), (0, 14, 0), (34, 50, 0)))),
        (.34, P((20, 210, -120), 12, 30, 44, menton=4, g=(190, 90, 640), d=(-90, 640, 800), cg=(240, -20, 580), cd=(-190, 450, 780), epauleD=[26, 20], **pieds((110, 330, 80), (80, -150, 132), (18, 30, 0), (56, -10, 0)))),
        (.46, P((64, 230, -170), 28, 52, 112, menton=2, g=(200, 20, 560), d=(330, 440, 620), cg=(250, -90, 560), cd=(180, 470, 700), epauleD=[30, 8], **pieds((112, 330, 96), (76, -60, 170), (32, 46, 0), (60, -20, 0)))),
        (.72, finit(30, -20, d=(230, 400, 520))),
        (1, finit(10))], vent=9)

    # Le coude retourné : l'élan continue, elle passe dos à lui, et le coude arrive avec tout le tour.
    ajout("Coude retourne", .5, [
        (0, chargee),
        (.17, P((-10, 200, -230), 46, 0, -40, menton=2, vire=-90, g=(-150, 220, 620), d=(40, 150, 680), cg=(-170, 130, 540), pasG=[50, 250, 72], planteG=[4, -90, 0], pasD=[60, 80, 150], planteD=[30, 110, 0])),
        (.29, P((-4, 214, -160), 22, 8, -30, menton=2, vire=-162, regarde=-60, g=(120, 120, 690), d=(130, 270, 790), cg=(150, 20, 640), cd=(170, 380, 760), pasG=[36, 236, 80], planteG=[20, -170, 0], pasD=[-90, 300, 170], planteD=[20, 200, 0])),
        (.4, P((0, 250, -140), 20, 4, -36, menton=0, vire=-226, regarde=-110, g=(210, 60, 560), d=(110, 440, 790), cg=(220, -40, 640), cd=(-10, 590, 780), epauleD=[-4, 20], pasG=[70, 130, 104], planteG=[42, -234, 0], pasD=[20, 390, 72], planteD=[0, 270, 0])),
        (.52, P((-20, 262, -180), 26, -14, -40, menton=0, vire=-270, regarde=-70, g=(220, 30, 520), d=(-130, 480, 700), cg=(230, -70, 600), cd=(-200, 430, 690), pasG=[90, 40, 124], planteG=[54, -286, 0], pasD=[84, 380, 68], planteD=[0, 310, 0])),
        (.76, finit(50, -10, vire=-360, d=(-10, 420, 640))),
        (1, finit(20, vire=-360))], vent=9)

    # Du sol : une main par terre, le poing qui racle derrière, et tout remonte dans le foie, en vrille, jusqu'au-dessus de sa tête.
    ajout("Du sol", .5, [
        (0, chargee),
        (.18, P((56, 180, -344), 70, 20, -76, menton=-6, g=(190, 450, 40), d=(-310, -110, 240), cg=(230, 300, 230), cd=(-280, -120, 430), epauleG=[24, -10], **pieds((130, 300, 68), (120, -190, 118), (0, 26, 0), (50, 40, 0)))),
        (.37, P((-10, 266, -150), 24, -20, 58, menton=2, g=(210, 60, 640), d=(-4, 650, 600), cg=(250, -40, 580), cd=(-120, 440, 470), epauleD=[28, 2], **pieds((108, 280, 100), (92, -60, 116), (36, 40, 0), (48, -20, 0)))),
        (.5, P((-16, 276, 0), -18, -4, 100, menton=0, g=(220, -30, 560), d=(80, 420, 1090), cg=(240, -120, 620), epauleD=[10, 30], **pieds((100, 240, 150), (90, 60, 170), (58, 50, 0), (60, -30, 0)))),
        (.76, finit(40, 60, d=(110, 380, 760))),
        (1, finit(20))], vent=8)

    # Le coude qui tombe : elle saute sur lui, et le coude lui descend sur la nuque avec tout son poids.
    ajout("Coude marteau", .54, [
        (0, chargee),
        (.19, P((-20, 190, 40), -10, -14, -58, menton=4, g=(60, 330, 960), d=(-150, 100, 1130), cg=(130, 200, 860), cd=(-180, 60, 990), epauleD=[-4, 28], caleG=0, caleD=0, cuisseG=[-84, 8, 0], genouG=104, piedG=[30], cuisseD=[20, 8, 0], genouD=60, piedD=[52])),
        (.38, P((6, 290, -120), 50, 6, 36, menton=-2, g=(200, 130, 600), d=(-20, 380, 1000), cg=(250, 40, 560), cd=(-20, 530, 810), epauleD=[26, 10], **pieds((108, 330, 68), (80, -110, 150), (0, 14, 0), (56, 10, 0)))),
        (.5, P((14, 300, -276), 72, 10, 50, menton=-8, g=(210, 100, 470), d=(10, 400, 520), cg=(260, 10, 480), cd=(10, 500, 330), epauleD=[24, -8], **pieds((112, 340, 68), (92, -60, 140), (0, 18, 0), (56, 6, 0)))),
        (.76, finit(50, -60)),
        (1, finit(20))], vent=9)

    # ================================================================ les pieds et les genoux
    # La semelle : le genou contre la poitrine, puis toute la jambe à plat dans le ventre, le buste jeté en arrière. Un piston.
    ajout("Semelle", .5, [
        (0, chargee),
        (.2, P((0, 130, -120), 34, 6, -24, menton=4, g=(120, 330, 700), d=(-190, 220, 660), cg=(210, 200, 580), cd=(-250, 70, 560), pasG=[84, 190, 70], planteG=[0, 30, 0], pasD=[-60, 270, 440], planteD=[-20, 0, 0])),
        (.37, P((26, 190, -50), -40, 14, 40, menton=20, g=(230, 60, 620), d=(-240, -40, 520), cg=(290, -40, 600), cd=(-250, -120, 610), pasG=[78, 130, 92], planteG=[26, 58, 0], pasD=[0, 700, 580], planteD=[-80, 4, 0])),
        (.49, P((28, 220, -60), -36, 14, 46, menton=20, g=(240, 30, 600), d=(-240, -60, 500), cg=(290, -70, 590), cd=(-240, -140, 600), pasG=[78, 130, 104], planteG=[36, 60, 0], pasD=[0, 716, 560], planteD=[-76, 4, 0])),
        (.72, finit(60, 20, pasD=[96, 420, 120], planteD=[-10, 10, 0])),
        (1, finit(30))], vent=7)

    # Le tibia : une batte dans la cuisse. La hanche s'ouvre, elle se couche de l'autre côté, et la jambe fauche en travers.
    hanche = dict(partage=(.86, .07, .07), caleD=0)
    ajout("Tibia bas", .44, [
        (0, chargee),
        (.17, P((30, 130, -150), 24, 16, -26, menton=2, g=(60, 370, 720), d=(-230, 110, 700), cg=(160, 240, 600), cd=(-280, -20, 600), caleD=0, cuisseD=[36, 40, 0], genouD=92, piedD=[30], pasG=[92, 220, 68], planteG=[0, 44, 0])),
        (.35, P((74, 190, -96), 0, 50, 82, menton=4, regarde=-6, g=(330, 190, 600), d=(-150, -130, 520), cg=(330, 60, 560), cd=(-190, -130, 640), cuisseD=[-16, 34, 0], genouD=4, piedD=[24], pasG=[84, 160, 96], planteG=[34, 96, 0], **hanche)),
        (.47, P((80, 204, -120), 10, 44, 124, menton=4, regarde=-6, g=(330, 100, 600), d=(20, -170, 540), cg=(330, -20, 570), cd=(-70, -220, 640), cuisseD=[-16, 24, 0], genouD=24, piedD=[20], pasG=[84, 150, 100], planteG=[36, 124, 0], **hanche)),
        (.72, finit(40, 0, pasD=[110, 330, 110], planteD=[4, 10, 0])),
        (1, finit(20))], vent=8)

    # Le tibia dans la tête : elle est couchée à l'horizontale, et la jambe arrive de tout là-haut.
    ajout("Tibia haut", .5, [
        (0, chargee),
        (.19, P((40, 130, -110), 16, 24, -16, menton=2, g=(90, 350, 740), d=(-220, 140, 700), cg=(190, 210, 620), cd=(-270, 10, 600), caleD=0, cuisseD=[-20, 66, 0], genouD=120, piedD=[30], pasG=[82, 210, 72], planteG=[6, 50, 0])),
        (.38, P((60, 180, 26), -6, 66, 86, menton=2, regarde=-6, g=(340, 150, 520), d=(-110, -110, 560), cg=(340, 20, 520), cd=(-150, -130, 700), cuisseD=[-14, 78, 0], genouD=2, piedD=[26], pasG=[66, 160, 124], planteG=[54, 100, 0], **hanche)),
        (.5, P((60, 196, 10), 0, 60, 126, menton=2, regarde=-6, g=(330, 60, 540), d=(60, -170, 560), cg=(330, -60, 540), cd=(-30, -230, 680), cuisseD=[-12, 70, 0], genouD=16, piedD=[24], pasG=[66, 150, 126], planteG=[56, 126, 0], **hanche)),
        (.74, finit(50, 20, pasD=[110, 330, 200], planteD=[10, 16, 0])),
        (1, finit(20))], vent=9)

    # Le talon : la jambe monte plus haut que sa tête, et retombe comme une hache. Elle s'écrase avec.
    ajout("Talon lourd", .56, [
        (0, chargee),
        (.24, P((20, 150, 10), -30, 12, 6, menton=16, g=(230, 170, 760), d=(-230, 60, 700), cg=(290, 30, 660), cd=(-270, -50, 660), pasG=[72, 130, 116], planteG=[44, 34, 0], pasD=[-20, 430, 1080], planteD=[-40, 0, 0])),
        (.42, P((14, 250, -80), 16, 8, 24, menton=2, g=(230, 170, 560), d=(-230, -30, 520), cg=(290, 40, 560), cd=(-250, -90, 610), pasG=[78, 110, 100], planteG=[34, 36, 0], pasD=[-6, 620, 740], planteD=[-40, 4, 0])),
        (.53, P((10, 310, -250), 66, 4, 34, menton=-6, g=(230, 170, 380), d=(-210, 60, 380), cg=(300, 60, 460), cd=(-260, -50, 500), **pieds((100, 40, 130), (92, 520, 68), (56, 34, 0), (-4, 4, 0)))),
        (.76, finit(90, -40)),
        (1, finit(50))], vent=8)

    # Le genou plongeant : elle se jette dedans, les deux coudes tirés en arrière, tout le corps derrière le genou.
    ajout("Genou au ventre", .46, [
        (0, chargee),
        (.16, P((-10, 180, -190), 46, 0, -40, menton=2, g=(130, 480, 740), d=(-130, 440, 740), cg=(210, 320, 620), cd=(-230, 260, 600), **pieds((96, 280, 68), (100, -120, 130), (0, 14, 0), (50, 24, 0)))),
        (.35, P((20, 300, 40), -30, 6, 34, menton=20, g=(210, 40, 470), d=(-200, 60, 480), cg=(250, -110, 580), cd=(-250, -90, 600), caleG=0, caleD=0, cuisseD=[-112, -6, 0], genouD=128, piedD=[46], cuisseG=[34, 6, 0], genouG=14, piedG=[54])),
        (.47, P((24, 330, 24), -34, 6, 40, menton=20, g=(220, 10, 450), d=(-210, 30, 460), cg=(250, -140, 570), cd=(-250, -120, 590), caleG=0, caleD=0, cuisseD=[-120, -6, 0], genouD=126, piedD=[46], cuisseG=[40, 6, 0], genouG=30, piedG=[54])),
        (.74, finit(80, -10)),
        (1, finit(40))], vent=7)

    # La ruade : elle lui tourne le dos, les mains presque au sol, et le talon part droit derrière elle, comme une mule.
    ajout("Ruade", .52, [
        (0, chargee),
        (.2, P((10, 170, -190), 40, 6, -40, menton=2, vire=-96, regarde=-20, g=(-120, 260, 520), d=(80, 160, 560), pasG=[60, 230, 72], planteG=[4, -100, 0], pasD=[10, 190, 260], planteD=[10, 130, 0])),
        (.38, P((20, 190, -70), -66, 0, -20, menton=14, vire=-172, regarde=-60, g=(170, 40, 330), d=(-60, -40, 380), cg=(230, 60, 500), pasG=[40, 180, 100], planteG=[34, -190, 0], pasD=[0, 740, 640], planteD=[-60, 176, 0])),
        (.5, P((20, 214, -80), -62, 0, -20, menton=14, vire=-184, regarde=-60, g=(180, 60, 320), d=(-60, -30, 370), cg=(230, 70, 490), pasG=[40, 180, 110], planteG=[42, -200, 0], pasD=[0, 750, 610], planteD=[-56, 176, 0])),
        (.76, finit(60, 0, vire=-360, pasD=[100, 400, 100], planteD=[-6, 360, 0])),
        (1, finit(30, vire=-360))], vent=8)

    # ================================================================ avec une explosion
    # Dans son dos : une main claque sur le côté, elle lui tourne autour couchée dans le virage, une main au ras du sol. Et le genou, ou le poing, lui rentre dans les reins.
    vire = [
        (0, chargee),
        (.12, P((60, 90, -270), 40, 46, -30, menton=0, g=(260, 250, 230), d=(-300, 60, 560), cg=(260, 170, 420), cd=(-250, 0, 640), epauleD=[0, 16], **pieds((170, 130, 68), (60, -160, 110), (0, 30, 0), (40, 20, 0)))),
        (.32, P((120, 60, -170), 30, 62, -10, menton=2, g=(330, 210, 140), d=(-200, 40, 760), cg=(330, 130, 340), caleG=0, caleD=0, cuisseG=[-74, 10, 0], genouG=104, piedG=[24], cuisseD=[-6, 40, 0], genouD=40, piedD=[40]))]
    ajout("Dans le dos", .6, [
        *vire,
        (.42, P((40, 120, -80), 30, 14, -26, menton=0, g=(200, 360, 760), d=(-240, 280, 760), cg=(250, 210, 680), cd=(-290, 130, 700), caleG=0, caleD=0, cuisseG=[-20, 8, 0], genouG=60, piedG=[40], cuisseD=[-50, 6, 0], genouD=110, piedD=[40])),
        (.52, P((10, 270, 50), -28, 4, 20, menton=16, g=(200, 40, 560), d=(-200, 60, 560), cg=(240, -100, 640), cd=(-250, -90, 640), caleG=0, caleD=0, cuisseD=[-118, -4, 0], genouD=130, piedD=[48], cuisseG=[34, 6, 0], genouG=24, piedG=[54])),
        (.62, P((10, 306, 36), -34, 4, 26, menton=18, g=(220, 0, 540), d=(-230, 20, 540), cg=(240, -130, 640), cd=(-250, -120, 640), caleG=0, caleD=0, cuisseD=[-124, -4, 0], genouD=126, piedD=[48], cuisseG=[40, 8, 0], genouG=36, piedG=[54])),
        (.82, finit(40, 0)),
        (1, finit(20))], vent=9)
    ajout("Dans les reins", .6, [
        *vire,
        (.42, P((-30, 130, -210), 40, -30, -88, menton=2, g=(40, 380, 640), d=(-300, -90, 420), cg=(110, 250, 540), cd=(-290, -110, 560), **pieds((112, 310, 90), (110, -140, 90), (-8, 14, 0), (22, 48, 0)))),
        (.52, P((14, 246, -180), 34, -8, 70, menton=2, g=(200, 60, 560), d=(-6, 700, 600), cg=(240, -40, 540), epauleD=[34, -2], **pieds((106, 380, 68), (76, -220, 134), (0, 14, 0), (60, 0, 0)))),
        (.62, P((26, 270, -196), 40, 8, 98, menton=2, g=(200, 20, 540), d=(110, 660, 600), cg=(240, -80, 540), epauleD=[32, -2], **pieds((106, 380, 68), (72, -190, 146), (0, 18, 0), (62, -4, 0)))),
        (.82, finit(40, -10)),
        (1, finit(20))], vent=9)

    # La torpille : l'explosion part dans son dos, et elle vole droit sur lui, tout le corps à plat derrière son poing.
    ajout("Torpille", .8, [
        (0, chargee),
        (.18, P((-30, 40, -280), 58, -14, -92, menton=0, g=(20, 330, 420), d=(-260, -230, 380), cg=(100, 200, 400), cd=(-270, -170, 480), **pieds((108, 190, 68), (112, -190, 100), (0, 14, 0), (36, 44, 0)))),
        (.3, P((-6, 130, -90), 62, -10, -40, menton=-10, g=(90, 330, 560), d=(-290, -60, 640), cg=(170, 190, 560), cd=(-270, -60, 660), caleG=0, caleD=0, cuisseG=[-60, 6, 0], genouG=90, piedG=[30], cuisseD=[30, 8, 0], genouD=20, piedD=[54])),
        (.42, P((16, 210, 60), 74, 6, 62, menton=-20, g=(210, 60, 620), d=(-6, 860, 780), cg=(240, 0, 700), epauleD=[38, 10], caleG=0, caleD=0, cuisseG=[24, 10, 0], genouG=70, piedG=[54], cuisseD=[10, 6, 0], genouD=6, piedD=[56])),
        (.54, P((26, 270, 10), 76, 10, 92, menton=-20, g=(220, 60, 580), d=(60, 880, 660), cg=(250, 0, 660), epauleD=[36, 6], caleG=0, caleD=0, cuisseG=[16, 10, 0], genouG=80, piedG=[50], cuisseD=[4, 6, 0], genouD=24, piedD=[52])),
        (.7, P((26, 260, -260), 60, 10, 92, menton=0, g=(210, -20, 440), d=(160, 560, 330), cg=(260, -70, 540), cd=(80, 480, 420), **pieds((112, 60, 120), (100, 330, 68), (50, 34, 0), (0, -6, 0)))),
        (1, finit(20))], vent=9)

    # Elle l'écrase : une explosion sous elle la jette au-dessus de lui, cambrée comme un arc, et les deux poings tombent avec tout son corps.
    ajout("Ecrase", .88, [
        (0, chargee),
        (.12, P((0, 130, -300), 58, 0, 0, menton=0, g=(210, -120, 300), d=(-210, -120, 300), cg=(260, -80, 450), cd=(-260, -80, 450), **pieds((112, 190, 68), (112, 40, 76), (0, 12, 0), (12, 14, 0)))),
        (.27, P((0, 90, 300), 6, 0, 0, menton=4, g=(120, 180, 1200), d=(-120, 180, 1200), cg=(190, 120, 1080), cd=(-190, 120, 1080), caleG=0, caleD=0, cuisseG=[20, 4, 0], genouG=30, piedG=[56], cuisseD=[-50, 4, 0], genouD=90, piedD=[50])),
        (.4, P((0, 110, 470), -40, 0, 0, menton=10, partage=(.3, .3, .4), g=(30, -170, 1370), d=(-30, -170, 1370), cg=(150, -60, 1360), cd=(-150, -60, 1360), epaule=[-8, 30], caleG=0, caleD=0, cuisse=[24, 10, 0], genou=112, pied=[50])),
        (.54, P((0, 230, 60), 62, 0, 0, menton=-6, g=(30, 560, 780), d=(-30, 560, 780), cg=(130, 420, 800), cd=(-130, 420, 800), epaule=[26, 2], caleG=0, caleD=0, cuisse=[-40, 14, 0], genou=84, pied=[30])),
        (.62, P((0, 262, -330), 88, 0, 0, menton=-20, g=(40, 500, 60), d=(-40, 500, 60), cg=(160, 400, 220), cd=(-160, 400, 220), epaule=[22, -8], **pieds((140, 180, 68), (140, 120, 80), (0, 30, 0), (10, 30, 0)))),
        (.78, P((0, 256, -316), 80, 0, 0, menton=-14, g=(60, 480, 70), d=(-60, 480, 70), cg=(170, 370, 240), cd=(-170, 370, 240), epaule=[20, -8], **pieds((140, 180, 68), (140, 120, 80), (0, 30, 0), (10, 30, 0)))),
        (1, finit(20))], vent=9)

    # Le boulet : ramassée, les deux mains ouvertes derrière elle. L'explosion la jette, elle part toute droite derrière ses deux semelles, couchée en l'air.
    ajout("Boulet", .8, [
        (0, chargee),
        (.17, P((0, 60, -270), 60, 0, -10, menton=0, g=(220, -110, 360), d=(-230, -120, 360), cg=(260, -50, 520), cd=(-270, -60, 520), **pieds((106, 170, 68), (110, -60, 92), (0, 12, 0), (30, 24, 0)))),
        (.27, P((0, 110, -60), 20, 0, 0, menton=8, g=(190, -200, 470), d=(-190, -200, 470), cg=(250, -110, 600), cd=(-250, -110, 600), caleG=0, caleD=0, cuisse=[-124, 8, 0], genou=128, pied=[6])),
        (.4, P((0, 230, 130), -84, 0, 0, menton=34, g=(260, 20, 420), d=(-260, 20, 420), cg=(290, 20, 580), cd=(-290, 20, 580), caleG=0, caleD=0, cuisse=[-84, 4, 0], genou=4, pied=[-22])),
        (.52, P((0, 270, 110), -86, 0, 0, menton=34, g=(270, 40, 410), d=(-270, 40, 410), cg=(290, 40, 570), cd=(-290, 40, 570), caleG=0, caleD=0, cuisse=[-82, 6, 0], genou=10, pied=[-16])),
        (.7, P((0, 160, -230), 20, 0, 10, menton=8, g=(230, 60, 380), d=(-220, 60, 380), cg=(290, 0, 500), cd=(-280, 0, 500), **pieds((116, 210, 72), (116, 240, 80), (0, 14, 0), (4, 10, 0)))),
        (1, finit(20))], vent=9)

    # La faux : une main au sol, elle tourne au ras du béton, et sa jambe lui prend les deux chevilles.
    ajout("Balayette", .68, [
        (0, chargee),
        (.2, P((40, 170, -330), 60, 10, -50, menton=-4, g=(200, 430, 40), d=(-210, 150, 520), cg=(240, 290, 220), pasG=[110, 250, 68], planteG=[4, 20, 0], pasD=[-260, -80, 100], planteD=[20, -40, 0])),
        (.42, P((60, 160, -330), 50, 30, 50, menton=-2, g=(330, 260, 40), d=(-170, -60, 620), cg=(330, 150, 230), cd=(-210, -80, 640), pasG=[104, 190, 76], planteG=[16, 70, 0], pasD=[-20, 640, 96], planteD=[14, 40, 20])),
        (.55, P((60, 160, -326), 50, 30, 120, menton=-2, g=(340, 200, 40), d=(20, -120, 640), cg=(340, 100, 230), pasG=[104, 170, 84], planteG=[24, 110, 0], pasD=[330, 440, 100], planteD=[14, 100, 20])),
        (.78, finit(10, -60)),
        (1, finit(10))], vent=8)

    # L'arrache : elle racle le sol du poing, et le remonte dans le ventre avec toutes ses jambes. Ça l'arrache du sol, et elle décolle aussi.
    ajout("Arrache", .74, [
        (0, chargee),
        (.2, P((-60, 110, -320), 64, -20, -90, menton=-2, g=(90, 440, 560), d=(-280, -230, 130), cg=(170, 290, 430), cd=(-290, -190, 340), **pieds((114, 290, 68), (120, -170, 104), (0, 14, 0), (40, 54, 0)))),
        (.38, P((-6, 266, -110), 14, -10, 44, menton=4, g=(180, 90, 620), d=(-6, 610, 600), cg=(230, -20, 570), cd=(-110, 420, 430), epauleD=[20, 2], **pieds((104, 260, 90), (92, -40, 130), (24, 22, 0), (56, -12, 0)))),
        (.52, P((14, 280, 120), -30, 8, 66, menton=-6, g=(220, -40, 540), d=(0, 340, 1200), cg=(240, -130, 600), epauleD=[6, 30], caleG=0, caleD=0, cuisseG=[16, 6, 0], genouG=20, piedG=[56], cuisseD=[-60, 6, 0], genouD=100, piedD=[46])),
        (.66, P((16, 280, 80), -24, 10, 64, menton=-2, g=(220, -40, 530), d=(6, 350, 1150), cg=(240, -130, 590), epauleD=[6, 28], caleG=0, caleD=0, cuisseG=[4, 6, 0], genouG=36, piedG=[50], cuisseD=[-50, 6, 0], genouD=96, piedD=[40])),
        (.84, finit(60, -30, d=(20, 420, 760))),
        (1, finit(30))], vent=9)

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
