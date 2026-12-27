"""De quoi écrire ses gestes de combat : des poses, et entre elles un corps qui ne bouge jamais d'un seul bloc.

Les places sont en pixels du dessin, 1000 font 1,79 m : (côté, devant, haut). Côté : positif à sa gauche. Elle fait 923 de haut, ses épaules sont à 700, ses hanches à 420, son bras tendu fait 310.
Chaque geste est écrit pour son côté droit ; le jeu a les miroirs. Le moment où il touche est une de ses poses : `coups.ts`, dans le jeu, donne le même.
"""
import math

import numpy as np
from animations import IPS, NEUTRE, complet, miroir, pose, rx, ry, rz
from scipy.interpolate import CubicHermiteSpline, PchipInterpolator
from scipy.optimize import least_squares

G, D = "G", "D"
# Un coup part des jambes : ses hanches tournent d'abord, son dos les suit, puis ses épaules, son coude, et son poing arrive le dernier, en claquant. L'avance de chacun sur son poing, en secondes.
AVANCE = {"bassin": .036, "depl": .028, "dos": .022, "torse": .01, "tete": .02, "epauleG": .006, "epauleD": .006}
AVANCE |= {k + c: a for k, a in (("pas", .022), ("plante", .022), ("cale", .022), ("cuisse", .012)) for c in (G, D)}
DU_COUDE = .014
# La hauteur de ses hanches, debout.
HANCHES = 423
# Ses mains, elles, traînent derrière ses poignets.
TRAINE = {"mainG": .018, "mainD": .018, "poingG": .01, "poingD": .01}
# Où vont ses poings (g, d) et ses coudes (cg, cd). Un coude qu'on ne précise pas suit.
LIEUX = ("g", "d", "cg", "cd")


def P(ou, avant=0, gauche=0, tour=0, regarde=0, menton=8, vire=0, partage=(.42, .22, .36), bosse=8, g=None, d=None, cg=None, cd=None, **r):
    """`ou` : de combien ses hanches se déplacent. `avant`, `gauche` : là où penche son buste, vu de l'autre, quel que soit son `tour` (positif : vers sa gauche).
    `vire` : tout son corps a déjà tourné de cet angle, en plus. Sa tête reste sur l'autre, le menton rentré. `bosse` : les épaules remontées, comme une bête. Le reste : comme `pose`."""
    tronc, t = [], vire
    for part in partage:
        t += part * tour
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        tronc.append([part * (gauche * s + avant * c), part * (gauche * c - avant * s), part * tour])
    tronc[0][2] += vire
    q = dict(epaule=[4, bosse], poing=1) | r
    return pose(depl=list(ou), bassin=tronc[0], dos=tronc[1], torse=tronc[2], tete=[menton - .85 * avant, -.8 * gauche, max(-88, min(88, regarde - .95 * tour))], **q), dict(g=g, d=d, cg=cg, cd=cd)


def pieds(g, d, tg=(0, 12, 0), td=(0, 12, 0)):
    """Ses deux chevilles : (écart, devant, haut), et comment sont tournés ses pieds."""
    return dict(pasG=list(g), planteG=list(tg), pasD=list(d), planteD=list(td))


def retourne(Q):
    """La même pose, de l'autre côté."""
    q, lieux = Q
    envers = {"g": "d", "d": "g", "cg": "cd", "cd": "cg"}
    return miroir(q), {envers[k]: None if v is None else (-v[0], *v[1:]) for k, v in lieux.items()}


def pivote(Q, bascule=0, vire=0, roule=0):
    """La même pose, tout son corps tourné d'un bloc autour de ses hanches. `bascule` : cul par-dessus tête, positif vers l'avant. `vire` : sur elle-même, positif vers sa gauche.
    `roule` : autour de sa route, comme un tonneau, positif vers sa gauche. En degrés. Ses jambes doivent être libres."""
    q, lieux = Q
    x, y, z = np.array(q["bassin"], float)
    tourne = rz(z + vire) @ ry(y + roule) @ rx(x + bascule) @ (rz(z) @ ry(y) @ rx(x)).T
    cote, devant, haut = q["depl"]
    autour, sens = np.array([cote, devant, HANCHES + haut], float), np.array([1, -1, 1])
    lieux = {k: None if v is None else tuple(float(n) for n in autour + sens * (tourne @ (sens * (np.array(v, float) - autour)))) for k, v in lieux.items()}
    return pose(q, bassin=[x + bascule, y + roule, z + vire]), lieux


def courbe(suite, boucle=False):
    """D'une valeur à l'autre sans jamais la dépasser."""
    t = np.array([u for u, _ in suite], float)
    y = np.array([v for _, v in suite], float)
    if boucle:
        t, y = np.r_[t[-1] - 1, t, t[0] + 1, t[1] + 1], np.vstack([y[-1:], y, y[:2]])
    return PchipInterpolator(t, y)


def trajet(suite):
    """Un poing ne s'arrête pas à chaque pose : il passe par ces places en arrondissant, et garde sa vitesse."""
    t = np.array([u for u, _ in suite], float)
    y = np.array([v for _, v in suite], float)
    h, pente = np.diff(t), np.diff(y, axis=0) / np.diff(t)[:, None]
    m = np.zeros_like(y)
    m[1:-1] = (pente[:-1] * h[1:, None] + pente[1:] * h[:-1, None]) / (h[1:] + h[:-1])[:, None]
    m[0], m[-1] = pente[0] * .6, pente[-1] * .3
    return CubicHermiteSpline(t, y, m)


def rampe(u, a, b):
    x = min(1, max(0, (u - a) / (b - a)))
    return x * x * (3 - 2 * x)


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

    def geste(self, duree, suite, boucle, mains=None):
        """`mains` : par où ses poings ou ses coudes passent en plus, entre deux poses : {"d": [(moment, place), …]}."""
        fn = {k: courbe([(u, complet(q)[k]) for u, (q, _) in suite], boucle) for k in NEUTRE}
        lieux = {}
        for k in LIEUX:
            dits = [(u, l[k]) for u, (_, l) in suite if l[k] is not None] + list((mains or {}).get(k, []))
            dits = sorted(dits or [(0, (0, 0, 0))], key=lambda x: x[0])
            if len(dits) == 1:
                dits.append((1, dits[0][1]))
            lieux[k] = courbe(dits, True) if boucle else trajet(dits)
        surs = {k: courbe([(u, [0. if l[k] is None else 1.]) for u, (_, l) in suite], boucle) for k in ("cg", "cd")}

        def tot(u):
            """Ce que gagne ici ce qui part en avance : rien au tout début ni à la fin, pour que les gestes se suivent."""
            return rampe(u, 0, .09) * (1 - rampe(u, .8, 1)) / duree

        def en(u):
            if boucle:
                return {k: np.array(f((u - TRAINE.get(k, 0) / duree) % 1)) for k, f in fn.items()}
            return {k: np.array(f(min(1, max(0, u + AVANCE.get(k, 0) * tot(u) - TRAINE.get(k, 0) / duree)))) for k, f in fn.items()}

        def coude(k, u):
            v = u if boucle else min(1, u + DU_COUDE * tot(u))
            return lieux["c" + k](v), float(surs["c" + k](v)[0])
        # D'abord les poses clés, puis ce qu'il y a entre elles : un bras ne change pas de façon de se plier en chemin.
        moments = sorted({u for u, _ in suite} | {u for k in ("d", "g") for u, _ in (mains or {}).get(k, [])})
        bras = {}
        for c, k in ((G, "g"), (D, "d")):
            vus, pres = [], DEPARTS[0]
            for i, u in enumerate(moments):
                pres = self.bras(en(u), c, lieux[k](u), *coude(k, u), [pres, *DEPARTS], pres, 5000 if i == 0 else 260)
                vus.append((u, pres))
            bras[c] = courbe(vus, boucle)
        n = round(duree * IPS)
        images = []
        for i in range(n + 1):
            u = i / n
            P = en(u)
            for c, k in ((G, "g"), (D, "d")):
                pres = bras[c](u % 1 if boucle else u)
                r = self.bras(P, c, lieux[k](u), *coude(k, u), [pres], pres, 120)
                P["bras" + c], P["coude" + c] = r[:3], r[3:4]
            images.append(P)
        return lambda u: {k: v.copy() for k, v in images[round(u * n) % (n + 1)].items()}


BORNES = ([-200, -60, -80, 2], [90, 115, 110, 142])
DEPARTS = [np.array(d, float) for d in ([-70, 20, 60, 40], [30, 40, 0, 80], [-120, 20, 30, 60], [-60, 70, 0, 90], [-90, 0, 90, 15], [-80, 85, 20, 15], [-60, 0, 90, 50])]


class Atelier:
    """Où ses gestes se rangent. `seulement` : pour un essai rapide, le nom de ceux qu'on veut."""

    def __init__(self, corps, seulement=None):
        self.bagarre, self.seulement = Bagarre(corps), seulement
        self.faits = {}

    def ajout(self, nom, duree, suite, boucle=False, vent=0, mains=None):
        """`mains` : voir `Bagarre.geste`."""
        if self.seulement and nom not in self.seulement:
            return
        fn = self.bagarre.geste(duree, suite, boucle, mains)
        fn.porte = True
        self.faits[nom] = fn, duree, boucle, vent


# Tout part d'ici et y revient. Chargée à droite : presque à genoux, jetée sur sa jambe avant, tout le corps tordu, le poing droit qui traîne loin derrière.
# Un coup de la droite la laisse dans la même pose en miroir : n'importe lequel suit donc n'importe lequel, poing ou pied.
CHARGEE = P((-24, 170, -206), 42, -12, -80, menton=2, g=(10, 390, 600), d=(-230, -100, 430), cg=(90, 260, 520), cd=(-250, -90, 560),
            **pieds((104, 270, 68), (98, -130, 108), (0, 14, 0), (38, 34, 0)))
FIN = retourne(CHARGEE)


def finit(devant=0, bas=0, vire=0, d=None, **r):
    """Chargée à gauche, un peu plus loin devant, ou après un tour entier. `d` : son poing droit n'est pas encore revenu."""
    q, lieux = FIN
    q = pose(q, **r)
    q["depl"] = list(np.array(q["depl"], float) + [0, devant, bas])
    q["bassin"] = list(np.array(q["bassin"], float) + [0, 0, vire])
    for c, sens in ((G, 1), (D, -1)):
        q["pas" + c] = list(np.array(q["pas" + c], float) + [0, 0 if "pas" + c in r else devant, 0])
        q["plante" + c] = list(np.array(q["plante" + c], float) + [0, sens * vire, 0])
    lieux = {k: (v[0], v[1] + devant, v[2] + bas) for k, v in lieux.items()}
    return q, lieux if d is None else lieux | {"d": d, "cd": None}


# En l'air, la même chose, sans sol sous ses pieds : ramassée, un genou haut, l'autre jambe repliée derrière elle.
LIBRES = dict(caleG=0, caleD=0)
EN_VOL = P((-14, 40, -30), 34, -8, -74, menton=4, bosse=12, g=(40, 350, 760), d=(-250, -110, 610), cg=(120, 230, 650), cd=(-280, -90, 730),
           cuisseG=[-98, 10, 0], genouG=106, piedG=[22], cuisseD=[10, 12, 0], genouD=92, piedD=[52], **LIBRES)


def finit_en_vol(devant=0, haut=0, vire=0, bascule=0):
    """Ramassée, armée à gauche, un peu plus loin ou plus haut, ou après un tour entier."""
    q, lieux = retourne(EN_VOL)
    q = pose(q, depl=list(np.array(q["depl"], float) + [0, devant, haut]))
    lieux = {k: None if v is None else (v[0], v[1] + devant, v[2] + haut) for k, v in lieux.items()}
    return pivote((q, lieux), bascule, vire) if bascule or vire else (q, lieux)
