"""De quoi écrire ses gestes de combat : des poses, et entre elles un corps qui ne bouge jamais d'un seul bloc.

Les places sont en pixels du dessin, 1000 font 1,79 m : (côté, devant, haut). Côté : positif à sa gauche. Elle fait 923 de haut, ses épaules sont à 700, ses hanches à 420, son bras tendu fait 310.
Chaque geste est écrit pour son côté droit ; le jeu a les miroirs. Le moment où il touche est une de ses poses : `coups.ts`, dans le jeu, donne le même.
"""
import math

import numpy as np
from animations import IPS, NEUTRE, complet, miroir, pose, rx, ry, rz
from scipy.interpolate import PchipInterpolator
from articulations import rot, vecteur
from tendre import Bras, Jambe, _angles, courbe as courbe_du_rig, reglages

G, D = "G", "D"
# Un coup part des jambes : ses hanches tournent d'abord, son dos les suit, puis ses épaules, son coude, et son poing arrive le dernier, en claquant. L'avance de chacun sur son poing, en secondes.
# Chez de vraies personnes, ses hanches ont 120 ms d'avance et ses épaules 50 (MOUVEMENT.md). Ici un peu moins : ses coups sont deux fois plus courts.
AVANCE = {"bassin": .075, "depl": .04, "dos": .045, "torse": .03, "tete": .03, "epauleG": .012, "epauleD": .012}
AVANCE |= {k + c: a for k, a in (("pas", .022), ("plante", .022), ("cale", .022), ("cuisse", .012)) for c in (G, D)}
# Quand elle tourne sur elle-même, ses pieds, eux, ne peuvent pas rester si loin derrière ses hanches : de tant de degrés au plus.
RETARD_DES_PIEDS = 26
# La hauteur de ses hanches, debout.
HANCHES = 423
# Ses mains, elles, traînent derrière ses poignets.
TRAINE = {"mainG": .018, "mainD": .018, "poingG": .01, "poingD": .01}
# Un poing qui frappe. Juste avant, il est armé derrière sa cible, le poignet droit. Il y arrive lancé. Puis le bras reste verrouillé pendant que le corps continue de pousser : c'est ce temps-là qui fait le poids du coup.
ARME = .062                                         # de combien il est armé en avance, en secondes
VERROU = .085                                       # combien de temps le bras reste verrouillé, en secondes
POUSSE = .34                                        # la part de son dernier élan que le corps continue, bras verrouillé
SERRE = .11                                         # le poignet se raidit tant de temps avant
LE_CORPS = ("depl", "bassin", "dos", "torse", "tete")


def P(ou, avant=0, gauche=0, tour=0, regarde=0, menton=8, vire=0, partage=(.42, .22, .36), bosse=8, g=None, d=None, cg=None, cd=None, frappe=None, hanches=None, **r):
    """`ou` : de combien ses hanches se déplacent. `avant`, `gauche` : là où penche son buste, vu de l'autre, quel que soit son `tour` (positif : vers sa gauche).
    `vire` : tout son corps a déjà tourné de cet angle, en plus. Sa tête reste sur l'autre, le menton rentré. `bosse` : les épaules remontées, comme une bête.
    `tour` : là où regardent ses épaules. `hanches` : là où regardent ses hanches, quand elles sont en avance ou en retard sur elles.
    `frappe` : le poing qui touche ici, "g" ou "d". Le geste l'arme, raidit son poignet, le verrouille sur ce qu'il touche et fait pousser le corps derrière. Le reste : comme `pose`."""
    tours = [part * tour for part in partage] if hanches is None else [hanches, .38 * (tour - hanches), .62 * (tour - hanches)]
    tronc, t = [], vire
    for part, a in zip(partage, tours):
        t += a
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        tronc.append([part * (gauche * s + avant * c), part * (gauche * c - avant * s), a])
    tronc[0][2] += vire
    q = dict(epaule=[4, bosse], poing=1) | r
    return pose(depl=list(ou), bassin=tronc[0], dos=tronc[1], torse=tronc[2], tete=[menton - .85 * avant, -.8 * gauche, max(-88, min(88, regarde - .95 * tour))], **q), dict(g=g, d=d, cg=cg, cd=cd) | (dict(frappe=frappe) if frappe else {})


def pieds(g, d, tg=(0, 12, 0), td=(0, 12, 0)):
    """Ses deux chevilles : (écart, devant, haut), et comment sont tournés ses pieds."""
    return dict(pasG=list(g), planteG=list(tg), pasD=list(d), planteD=list(td))


def retourne(Q):
    """La même pose, de l'autre côté."""
    q, lieux = Q
    envers = {"g": "d", "d": "g", "cg": "cd", "cd": "cg"}
    if "frappe" in lieux:
        lieux = lieux | {"frappe": envers[lieux["frappe"]]}
    return miroir(q), {envers.get(k, k): v if v is None or isinstance(v, str) else (-v[0], *v[1:]) for k, v in lieux.items()}


def pivote(Q, bascule=0, vire=0, roule=0):
    """La même pose, tout son corps tourné d'un bloc autour de ses hanches. `bascule` : cul par-dessus tête, positif vers l'avant. `vire` : sur elle-même, positif vers sa gauche.
    `roule` : autour de sa route, comme un tonneau, positif vers sa gauche. En degrés. Ses jambes doivent être libres."""
    q, lieux = Q
    x, y, z = np.array(q["bassin"], float)
    tourne = rz(z + vire) @ ry(y + roule) @ rx(x + bascule) @ (rz(z) @ ry(y) @ rx(x)).T
    cote, devant, haut = q["depl"]
    autour, sens = np.array([cote, devant, HANCHES + haut], float), np.array([1, -1, 1])
    lieux = {k: v if v is None or isinstance(v, str) else tuple(float(n) for n in autour + sens * (tourne @ (sens * (np.array(v, float) - autour)))) for k, v in lieux.items()}
    return pose(q, bassin=[x + bascule, y + roule, z + vire]), lieux


def courbe(suite, boucle=False):
    """D'une valeur à l'autre sans jamais la dépasser."""
    t = np.array([u for u, _ in suite], float)
    y = np.array([v for _, v in suite], float)
    if boucle:
        t, y = np.r_[t[-1] - 1, t, t[0] + 1, t[1] + 1], np.vstack([y[-1:], y, y[:2]])
    return PchipInterpolator(t, y)


def rampe(u, a, b):
    x = min(1, max(0, (u - a) / (b - a)))
    return x * x * (3 - 2 * x)


def etale(images, c, s, fixes):
    """Un bras qui ferait un trop grand saut d'une image à l'autre le partage avec ses voisines. Les images où il touche (`fixes`) ne bougent pas."""
    B, K = "bras" + c, "coude" + c
    W = [rz(s * P[B][2]) @ rx(P[B][0]) @ ry(-s * P[B][1]) for P in images]
    k = [float(P[K][0]) for P in images]
    bouge = set()
    for _ in range(12):
        sauts = [i for i in range(len(W) - 1) if max(np.linalg.norm(vecteur(W[i].T @ W[i + 1])), abs(k[i + 1] - k[i])) > SAUT]
        if not sauts:
            break
        for i in sauts:
            a, b, ka, kb = W[i], W[i + 1], k[i], k[i + 1]
            pas = vecteur(a.T @ b)
            if i not in fixes and i:
                W[i], k[i] = a @ rot(.22 * pas), ka + .22 * (kb - ka)
                bouge.add(i)
            if i + 1 not in fixes and i + 2 < len(W):
                W[i + 1], k[i + 1] = b @ rot(-.22 * pas), kb - .22 * (kb - ka)
                bouge.add(i + 1)
    for i in bouge:
        images[i][B], images[i][K] = np.array(_angles(W[i], s), float), np.array([k[i]])


SAUT = 46                                          # en degrés par image


class Bagarre:
    """Ses gestes, écrits en disant où vont ses poings. Aux poses clés, le rig trouve les bras qui y vont (tendre.py). Entre deux, ses épaules et ses coudes tournent, portés par son buste. `corps` : le squelette de calcul."""

    def __init__(self, corps):
        self.corps = corps
        self.bras = {c: Bras(corps, c) for c in (G, D)}
        self.jambes = {c: Jambe(corps, c) for c in (G, D)}

    def dans_le_torse(self, P, *places):
        """Ces places, (côté, devant, haut), vues depuis son torse au repos."""
        R, T = self.corps.monde(*self.corps.poser(P))
        return [None if p is None else R["torse"].T @ (np.array([p[0], -p[1], p[2]], float) - T["torse"]) + self.corps.os["torse"][1] for p in places]

    def haut(self, P):
        """La verticale du monde, vue de son torse."""
        return self.corps.monde(*self.corps.poser(P))[0]["torse"].T @ np.array([0, 0, 1.])

    def geste(self, duree, suite, boucle, mains=None, releve=False):
        """`mains` : par où ses poings ou ses coudes passent en plus, entre deux poses : {"d": [(moment, place), …]}.
        `releve` : ses poses viennent d'un vrai mouvement enregistré. Elles disent déjà ce qui part en premier : rien ne prend d'avance en plus."""
        touches = [(u, lieux["frappe"], min(VERROU / duree, .55 * (min([v for v, _ in suite if v > u], default=1) - u))) for u, (_, lieux) in suite if lieux.get("frappe")]
        fn = {k: courbe([(u, complet(q)[k]) for u, (q, _) in suite], boucle) for k in NEUTRE}
        for k in LE_CORPS if touches else ():                                    # bras verrouillé, le corps pousse encore
            pousse = [(u + v, fn[k](u) + POUSSE * (fn[k](u) - fn[k](u - ARME / duree))) for u, _, v in touches]
            fn[k] = courbe(sorted([(u, complet(q)[k]) for u, (q, _) in suite] + pousse, key=lambda x: x[0]))
        for c, cote in ((G, "g"), (D, "d")):                                     # son épaule, elle, reste derrière le poing
            tient = [(u + v, complet(q)["epaule" + c]) for t, k, v in touches if k == cote for u, (q, _) in suite if u == t]
            if tient:
                fn["epaule" + c] = courbe(sorted([(u, complet(q)["epaule" + c]) for u, (q, _) in suite] + tient, key=lambda x: x[0]))

        lacet = np.array([complet(q)["bassin"][2] for _, (q, _) in suite], float)
        moments = np.array([u for u, _ in suite], float) * duree
        vite = max(abs(np.diff(lacet) / np.diff(moments)), default=0) if len(suite) > 1 else 0
        avance = AVANCE | {"bassin": min(AVANCE["bassin"], max(.036, .022 + RETARD_DES_PIEDS / max(vite, 1)))}

        def tot(u):
            """Ce que gagne ici ce qui part en avance : rien au tout début ni à la fin, pour que les gestes se suivent."""
            return rampe(u, 0, .09) * (1 - rampe(u, .8, 1)) / duree

        def en(u):
            if boucle:
                return {k: np.array(f((u - TRAINE.get(k, 0) / duree) % 1)) for k, f in fn.items()}
            P = {k: np.array(f(min(1, max(0, u + (0 if releve else avance.get(k, 0)) * tot(u) - TRAINE.get(k, 0) / duree)))) for k, f in fn.items()}
            for c, k in ((G, "g"), (D, "d")) if touches else ():
                r = raide(u, k)
                P["main" + c], P["poing" + c] = P["main" + c] * (1 - r), P["poing" + c] * (1 - r) + r
            return P

        def raide(u, k):
            """À quel point ce poignet est raide et ce poing serré : tout à fait, du moment où il s'arme à celui où il se relâche."""
            return max([rampe(u, t - SERRE / duree, t - .5 * ARME / duree) * (1 - rampe(u, t + v, t + v + .06 / duree)) for t, c, v in touches if c == k], default=0)
        bras = {}
        for c, k in ((G, "g"), (D, "d")):
            siens = [(u, v) for u, c_, v in touches if c_ == k]
            coudes = {u: lieux["c" + k] for u, (_, lieux) in suite} | dict((mains or {}).get("c" + k, []))
            dits = {u: lieux[k] for u, (_, lieux) in suite if lieux[k] is not None} | dict((mains or {}).get(k, []))
            cles = []
            for u in sorted(dits):
                P = en(u)
                haut = self.haut(P)
                if isinstance(dits[u], str):
                    nom, *plus = dits[u].split("+")
                    poing, coude = self.bras[c].place(nom, [float(x) for x in plus[0].split()] if plus else (0, 0, 0))
                    cles.append((P, poing, coude, 1, haut))
                else:
                    poing, coude = self.dans_le_torse(P, dits[u], coudes.get(u))
                    cles.append((P, poing, coude, 3 if any(u == t for t, _ in siens) else .5, haut))       # quand il frappe, le coude compte autant que le poing
            if cles:
                moments, trouves = sorted(dits), self.bras[c].suite(cles)
                for u, v in siens:
                    i = moments.index(u)
                    if i and u - moments[i - 1] > 1.6 * ARME / duree:            # armé, son bras attend que le corps soit parti
                        moments.insert(i, u - ARME / duree)
                        trouves.insert(i, trouves[i - 1])
                        i += 1
                    moments.insert(i + 1, u + v)
                    trouves.insert(i + 1, trouves[i])
            bras[c] = courbe_du_rig(moments, trouves, boucle, [u for u, _ in siens]) if cles else None
        # Un pied qui reste au sol y est tenu. Dès qu'il se lève, sa jambe tourne depuis la hanche, d'une pose à l'autre.
        poses = [(u, en(u)) for u, _ in suite]
        leve = {c: [P["cale" + c][0] < .5 or P["pas" + c][2] > LEVE for _, P in poses] for c in (G, D)}
        jambes = {c: courbe_du_rig([u for u, _ in poses], [self.jambes[c].nombres(P) for _, P in poses], boucle) for c in (G, D)}
        n = round(duree * IPS)
        images = []
        for i in range(n + 1):
            u = i / n
            P = en(u)
            for c, s in ((G, 1), (D, -1)):
                if bras[c] is not None:
                    P["place" + c] = np.array([2.])                # voir `Corps.un_bras`
                    P["bras" + c], P["coude" + c] = reglages(bras[c](u % 1 if boucle else u), s)
                i_ = max(k for k, (v, _) in enumerate(poses) if v <= u + 1e-9)
                if leve[c][i_] or leve[c][(i_ + 1) % len(poses)]:
                    P = self.jambes[c].au_sol(P | self.jambes[c].reglages(jambes[c](u % 1 if boucle else u)), SOUS_LE_PIED)
            images.append(P)
        for c, s, k in ((G, 1, "g"), (D, -1, "d")):
            if bras[c] is not None:
                etale(images, c, s, {round(u * n) for u, k_, _ in touches if k_ == k})
        return lambda u: {k: v.copy() for k, v in images[round(u * n) % (n + 1)].items()}


LEVE = 118                                          # une cheville plus haute que ça : le pied a quitté le sol
SOUS_LE_PIED = 70


class Atelier:
    """Où ses gestes se rangent. `seulement` : pour un essai rapide, le nom de ceux qu'on veut."""

    def __init__(self, corps, seulement=None):
        self.bagarre, self.seulement = Bagarre(corps), seulement
        self.faits = {}

    def ajout(self, nom, duree, suite, boucle=False, vent=0, mains=None, releve=False):
        """`mains`, `releve` : voir `Bagarre.geste`."""
        if self.seulement and nom not in self.seulement:
            return
        fn = self.bagarre.geste(duree, suite, boucle, mains, releve)
        self.faits[nom] = fn, duree, boucle, vent


# Tout part d'ici et y revient. Chargée à droite : presque à genoux, jetée sur sa jambe avant, tout le corps tordu, le poing droit qui traîne loin derrière.
# Un coup de la droite la laisse dans la même pose en miroir : n'importe lequel suit donc n'importe lequel, poing ou pied.
CHARGEE = P((-24, 170, -196), 34, -12, -80, menton=2, g="garde", d=(-222, 10, 440), cd=(-226, -100, 520),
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
    lieux = {k: v if v is None or isinstance(v, str) else (v[0], v[1] + devant, v[2] + bas) for k, v in lieux.items()}
    return q, lieux if d is None else lieux | {"d": d, "cd": None}


# En l'air, la même chose, sans sol sous ses pieds : ramassée, un genou haut, l'autre jambe repliée derrière elle.
LIBRES = dict(caleG=0, caleD=0)
EN_VOL = P((-14, 40, -30), 34, -8, -74, menton=4, bosse=12, g="garde", d=(-212, -115, 600), cd=(-216, -225, 680),
           cuisseG=[-98, 10, 0], genouG=106, piedG=[22], cuisseD=[10, 12, 0], genouD=92, piedD=[52], **LIBRES)


def finit_en_vol(devant=0, haut=0, vire=0, bascule=0):
    """Ramassée, armée à gauche, un peu plus loin ou plus haut, ou après un tour entier."""
    q, lieux = retourne(EN_VOL)
    q = pose(q, depl=list(np.array(q["depl"], float) + [0, devant, haut]))
    lieux = {k: v if v is None or isinstance(v, str) else (v[0], v[1] + devant, v[2] + haut) for k, v in lieux.items()}
    return pivote((q, lieux), bascule, vire) if bascule or vire else (q, lieux)
