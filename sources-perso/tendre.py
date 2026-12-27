"""Le bras va où on lui dit : on place un poing, le rig trouve l'épaule, le coude et la vrille, comme un vrai bras.

On ne cherche le bras qu'aux poses clés. Entre deux, c'est l'épaule et le coude qui tournent, portés par le torse : le poing dessine un arc, et rien ne se retourne en route.
Un bras tient en quatre nombres, tous dans leurs limites et sans demi-tour caché : où va le coude (deux angles, comptés depuis `MILIEU`), la vrille du bras, la pliure du coude.
Pour toutes les poses d'un geste à la fois, on choisit la suite de bras la plus simple : coude naturel, hors du corps, et le moins de chemin de l'une à l'autre.
"""
import math

import animations
import articulations as art
import numpy as np
from articulations import BAS, MILIEU, SANS_VRILLE
from scipy.interpolate import PchipInterpolator, PPoly

TOURS = np.radians(np.arange(0, 360, 6))            # les places qu'on essaie pour le coude, tout autour de la ligne de l'épaule au poing
PAUME = .75                                         # le poing est là, le long de l'os de la main
LE_LONG = np.linspace(.45, 1, 4)                    # où on regarde si le bras entre dans le corps ; près de l'épaule, il le touche forcément
COUDE_HAUT = 12                                     # un coude ne dépasse son épaule que de tant, en pixels : mesuré sur 249 vrais coups de poing (MOUVEMENT.md)
AU_DESSUS = 110                                     # sauf si le poing lui-même est levé plus haut que ça : une massue, un marteau
LANCE = 1.5                                         # à quel point un bras qui frappe arrive encore lancé sur ce qu'il touche : 1, à sa vitesse moyenne
AUTOUR = {s: (np.array([s * math.cos(math.pi / 4), math.sin(math.pi / 4), 0]), np.array([0, 0, 1.])) for s in (1, -1)}      # depuis MILIEU : vers dehors et l'arrière, vers le haut


def _direction(q, s):
    """La direction du bras, de ses deux premiers nombres. Vaut pour plusieurs bras à la fois."""
    e1, e2 = AUTOUR[s]
    a = np.radians(q[..., :2])
    r = np.linalg.norm(a, axis=-1, keepdims=True)
    v = a[..., :1] * e1 + a[..., 1:2] * e2
    return np.cos(r) * MILIEU[s] + np.where(r > 1e-6, np.sin(r) / np.maximum(r, 1e-9), 1.) * v


def _nombres(d, s):
    e1, e2 = AUTOUR[s]
    r = math.acos(min(1, max(-1, float(d @ MILIEU[s]))))
    v = np.array([d @ e1, d @ e2])
    return np.degrees(v / max(1e-9, np.linalg.norm(v)) * r)


def matrice(q, s):
    """Le bras par rapport au torse, comme `Corps.un_bras` l'attend."""
    return art.epaule_libre(_direction(q, s), s) @ art.rot(BAS * s * q[2])


def reglages(q, s):
    """Les mêmes, en réglages de pose : [tangage, écart, tour] et le coude."""
    W = matrice(q, s)
    return _angles(W, s), np.array([q[3]])


# Où va un poing quand il ne touche personne : vu de son épaule, portée par le buste, (dehors, devant, haut), puis où sort le coude, pareil. Un bras tendu fait 300.
# Le buste tourne, penche, plonge : ces places le suivent. Une place dans le monde, elle, se garde pour ce qu'on touche.
PLACES = {
    "garde": ((-50, 125, 70), (40, 60, -110)),              # devant la joue, le coude qui couvre les côtes
    "joue": ((0, 105, 62), (62, 10, -112)),                # contre la joue, prêt à partir droit devant
    "hanche": ((40, 0, -190), (60, -100, -90)),             # au creux de la hanche, le coude derrière
    "arme": ((125, -75, 20), (110, -85, -55)),              # derrière l'épaule, le coude ouvert mais dessous : tout l'élan d'un swing
    "traine": ((150, -110, -20), (120, -50, 10)),           # le buste est déjà parti, le bras le suit encore
    "loin": ((120, -150, -130), (90, -90, -50)),            # loin derrière et bas, à demi plié
    "large": ((235, 30, -40), (128, -15, -20)),             # au large, à l'horizontale
    "vise": ((-20, 250, 30), (50, 110, -50)),               # tendu vers l'autre, pas tout à fait
    "travers": ((-190, 150, -60), (-20, 125, -20)),         # passé de l'autre côté, après un coup
    "travers bas": ((-150, 130, -190), (-10, 90, -90)),
    "ventre": ((-90, 95, -170), (55, 10, -118)),            # devant le ventre
    "balance": ((170, -60, -150), (95, -50, -75)),          # il équilibre, un peu ouvert
    "derriere": ((70, -190, -170), (60, -80, -85)),         # rejeté derrière
    "haut": ((10, 40, 250), (45, 15, 120)),                 # au-dessus de la tête
    "pend": ((35, 25, -265), (35, -15, -125)),
}


class Bras:
    """Un des deux bras de ce corps."""

    def __init__(self, corps, c):
        o = corps.os
        self.corps, self.c, self.s = corps, c, 1 if c == "G" else -1
        self.attache, self.tete = o["epaule." + c][1], o["bras." + c][1]
        self.l1 = np.linalg.norm(o["avantbras." + c][1] - o["bras." + c][1])
        self.l2 = np.linalg.norm(o["main." + c][1] - o["avantbras." + c][1])
        self.main = corps.bras[c][1] @ (o["main." + c][2] - o["main." + c][1]) * PAUME

    def place(self, nom, plus=(0, 0, 0)):
        """Le poing et le coude d'une place connue, vus depuis le torse au repos. `plus` : décalés d'autant."""
        poing, coude = (self.tete + np.array([self.s * (a + b), -(c + d), e + f]) for (a, c, e), (b, d, f) in ((PLACES[nom][0], plus), (PLACES[nom][1], np.array(plus) * .4)))
        return poing, coude

    def os(self, P, q):
        """L'épaule, le coude, le poignet et le poing, vus depuis le torse au repos."""
        b, k = reglages(q, self.s)
        L = self.corps.un_bras(P | {"place" + self.c: [1], "bras" + self.c: b, "coude" + self.c: k}, self.c, self.s)
        o, c = self.corps.os, self.c
        R = L["epaule." + c]
        lieux = [self.attache + R @ (self.tete - self.attache)]
        for avant, n in (("bras.", "avantbras."), ("avantbras.", "main.")):
            R = R @ L[avant + c]
            lieux.append(lieux[-1] + R @ (o[n + c][1] - o[avant + c][1]))
        lieux.append(lieux[-1] + R @ L["main." + c] @ (o["main." + c][2] - o["main." + c][1]) * PAUME)
        return np.array(lieux)

    def essais(self, P, poing, coude, sur, haut=None):
        """Tous les bras qui mettent le poing là, et ce que coûte chacun. `coude` : où on aimerait le coude, et `sur`, à quel point."""
        s = self.s
        mx, my, mz = P["main" + self.c]
        plie = art.poignet(animations.rz(s * mz) @ animations.rx(mx) @ animations.ry(-s * my), s)[1]
        g = np.array([0, 0, -self.l2]) + plie @ self.main                        # du coude au poing, poignet compris
        l2, casse = np.linalg.norm(g), math.degrees(math.atan2(g[1], -g[2]))
        pres = math.radians(180 - art.COUDE[1] + 3 + casse)                      # le coude ne plie pas plus : un poing trop près de son épaule s'en écarte
        pres = math.sqrt(self.l1 ** 2 + l2 ** 2 - 2 * self.l1 * l2 * math.cos(pres))
        epaule, un = self.tete, None
        for _ in range(3):                                                       # l'épaule accompagne le bras, qui part donc d'un peu plus loin
            v = poing - epaule
            n = min(max(np.linalg.norm(v), pres), (self.l1 + l2) * .992)
            v = animations.unit(v)
            u = np.cross(v, [0, 0, 1.]) if abs(v[2]) < .95 else np.cross(v, [0, -1., 0])
            u = animations.unit(u)
            w = np.cross(v, u)
            ca = np.clip((self.l1 ** 2 + n * n - l2 * l2) / (2 * self.l1 * n), -1, 1)
            sort = np.cos(TOURS)[:, None] * u + np.sin(TOURS)[:, None] * w       # de quel côté sort le coude
            d = v * ca + sort * math.sqrt(1 - ca * ca)
            pli = 180 - math.degrees(math.acos(np.clip((self.l1 ** 2 + l2 ** 2 - n * n) / (2 * self.l1 * l2), -1, 1))) + casse
            y = sort * ca - v * math.sqrt(1 - ca * ca)                           # l'arrière du coude, juste même quand le poing est tout près de l'épaule
            W = np.stack([np.cross(y, -d), y, -d], 2)
            if un is None:                                                       # d'abord avec un coude au hasard, puis avec le plus naturel
                un = int(np.argmin(self.gene(d, W, epaule, poing, coude, sur, haut)[0]))
            Q = P | {"place" + self.c: [1], "bras" + self.c: _angles(W[un], s), "coude" + self.c: [pli]}
            E = self.corps.un_bras(Q, self.c, s)["epaule." + self.c]
            epaule = self.attache + E @ (self.tete - self.attache)
        cout, vrille = self.gene(d, W, epaule, poing, coude, sur, haut)
        return np.stack([*np.array([_nombres(x, s) for x in d]).T, vrille, np.full(len(d), pli)], 1), cout

    def gene(self, d, W, epaule, poing, coude, sur, haut=None):
        """Ce que coûte chaque bras : hors de ses limites, dans le corps, ou un coude qui n'est pas là où on le voit."""
        s = self.s
        vrille = np.array([s * art.vrille(art.epaule_libre(x, s).T @ w, BAS) for x, w in zip(d, W)])
        borne = np.where(vrille >= 0, *art.VRILLE_DU_BRAS)
        cout = (vrille / 90) ** 2 * .5 + 60 * np.maximum(0, abs(vrille) / borne - art.DOUX) ** 2
        tordu = np.array([math.degrees(math.acos(min(1, float(x @ art.direction_du_bras(x, s))))) for x in d])
        cout = cout + (np.maximum(0, tordu - 2) / 6) ** 2
        k = epaule + d * self.l1
        cout = cout + .35 * np.maximum(0, d[:, 2] - .15)                         # un coude ne monte que si on le demande
        if haut is not None and (poing - epaule) @ haut < AU_DESSUS:
            cout = cout + 2.2 * (np.maximum(0, (k - epaule) @ haut - COUDE_HAUT) / 40) ** 2
        if sur > 0:
            cout = cout + sur * 1.4 * ((k - coude) ** 2).sum(1) / 90 ** 2
        points = np.concatenate([epaule + (k - epaule)[:, None] * LE_LONG[:, None], k[:, None] + (poing - k)[:, None] * LE_LONG[:-1, None]], 1)
        prof, _ = art.dedans(points)
        return cout + ((prof / 14) ** 2).sum(1), vrille

    def chemin(self, qa, qb):
        """Ce que coûte de passer de chacun de ces bras à chacun de ceux-là : leur distance, et ce qu'on traverse en route."""
        A, B = qa[:, None], qb[None]
        cout = (((A - B) / (70, 70, 70, 110)) ** 2).sum(-1) * .55
        for t in (.25, .5, .75):
            m = A * (1 - t) + B * t
            d = _direction(m, self.s)
            k = self.tete + d * self.l1
            # l'avant-bras, vite : la pliure tourne autour de l'axe du coude, qu'on lit de la vrille
            y = _pli(d, m[..., 2], self.s)
            c = np.radians(m[..., 3:4])
            f = d * np.cos(c) - y * np.sin(c)
            for ou, r in ((k, 0), (k, .5), (k, 1.)):
                prof, _ = art.dedans(ou + f * (self.l2 + 40) * r)
                cout = cout + (prof / 14) ** 2 * .7
        return cout

    def suite(self, cles):
        """La meilleure suite de bras pour ces poses : [(P, poing, coude ou None, à quel point, la verticale)], tout étant vu depuis le torse."""
        tout = [self.essais(P, hors(poing), coude if coude is not None else poing, sur if coude is not None else 0, haut) for P, poing, coude, sur, haut in cles]
        total, venu = tout[0][1], []
        for (qa, _), (qb, cb) in zip(tout, tout[1:]):
            c = total[:, None] + self.chemin(qa, qb)
            venu.append(c.argmin(0))
            total = c.min(0) + cb
        i = [int(total.argmin())]
        for v in reversed(venu):
            i.append(int(v[i[-1]]))
        return [q[j] for (q, _), j in zip(tout, reversed(i))]


class Jambe:
    """Une des deux jambes de ce corps. Un pied posé est tenu par le sol. Une jambe levée, elle, tourne depuis la hanche, portée par le bassin, comme un bras depuis l'épaule."""

    def __init__(self, corps, c):
        self.corps, self.c, self.s = corps, c, 1 if c == "G" else -1

    def nombres(self, P):
        """Cette jambe, telle que la pose la place : où va la cuisse (deux angles), sa vrille, la pliure du genou, et les trois angles du pied."""
        k, s, c = self.corps, self.s, self.c
        L, base = k.poser(P)
        A, B = k.jambe[c]
        x, y, z = P["bassin"]
        W = (animations.rz(z) @ animations.ry(y) @ animations.rx(x)).T @ L["bassin"] @ L["cuisse." + c] @ A.T       # le bassin a pu suivre : on compte depuis celui de la pose
        d = W @ BAS
        genou = art.vecteur(A @ L["mollet." + c] @ B.T)[0]
        px, py, pz = _angles(B @ L["pied." + c], s)
        vx, vy, _ = art.vecteur(art.aligner(BAS, d / np.linalg.norm(d)))
        return np.array([vx, vy, art.vrille(art.cuisse_libre(d, s).T @ W, BAS), genou, px, py, pz])

    def reglages(self, q):
        d = art.rot(np.array([q[0], q[1], 0])) @ BAS
        W = art.cuisse_libre(d, self.s) @ art.rot(BAS * q[2])
        p, e, y = _angles(W, self.s)
        return {"cuisse" + self.c: np.array([p, e, y]), "genou" + self.c: np.array([q[3]]), "pied" + self.c: np.array([q[4], q[6], q[5]]), "cale" + self.c: np.array([0.])}

    def au_sol(self, P, bas):
        """La même jambe, sa cheville remontée si elle passait sous `bas`."""
        k, s, c = self.corps, self.s, self.c
        L, base = k.poser(P)
        R, T = k.monde(L, base)
        x, y, z = T["pied." + c]
        if z >= bas:
            return P
        px, py, pz = _angles(R["pied." + c], s)
        return P | {"pas" + c: np.array([s * x, k.os["pied." + c][1][1] - y, bas]), "plante" + c: np.array([px, pz, py]), "cale" + c: np.array([1.])}


def _angles(W, s):
    """[tangage, écart, tour] d'une rotation : W = rz(s·tour) · rx(tangage) · ry(-s·écart)."""
    p = math.asin(min(1, max(-1, W[2, 1])))
    return np.degrees([p, -s * math.atan2(-W[2, 0], W[2, 2]), s * math.atan2(-W[0, 1], W[1, 1])])


def _pli(d, t, s):
    """L'axe Y du bras (derrière le coude), pour plusieurs bras à la fois."""
    M = MILIEU[s]
    y0 = SANS_VRILLE[s] @ np.array([0, 1., 0])
    v, c = np.cross(M, d), (d @ M)[..., None]
    y = y0 + np.cross(v, y0) + np.cross(v, np.cross(v, y0)) / np.maximum(1 + c, 1e-3)
    a = np.radians(s * t)[..., None]
    return y * np.cos(a) + np.cross(d, y) * np.sin(a)


def hors(p, marge=6):
    """Un poing demandé dans le corps se pose dessus."""
    p = np.array(p, float)
    for _ in range(12):
        prof, sortie = art.dedans(p)
        if prof < .5:
            return p
        p = p + sortie * (prof + marge)
    return p


def courbe(moments, bras, boucle, touches=()):
    """D'un bras à l'autre, sans jamais dépasser. `touches` : les moments où il frappe. Il y arrive lancé, et s'y verrouille net."""
    t, y = np.array(moments, float), np.array(bras, float)
    if boucle:
        t, y = np.r_[t[-1] - 1, t, t[0] + 1, t[1] + 1], np.vstack([y[-1:], y, y[:2]])
    elif len(t) == 1:
        t, y = np.r_[t, t + 1], np.vstack([y, y])
    pente = PchipInterpolator(t, y).derivative()(t)
    for bout, voisin in ((0, 1), (-1, -2)):                                      # aux deux bouts, il ne part ni n'arrive jamais plus vite que sa moyenne
        moyenne = abs((y[voisin] - y[bout]) / (t[voisin] - t[bout]))
        pente[bout] = np.clip(pente[bout], -moyenne, moyenne)
    entre, sort = pente.copy(), pente.copy()
    for u in touches:
        i = int(abs(t - u).argmin())
        if i:
            entre[i], sort[i] = LANCE * (y[i] - y[i - 1]) / (t[i] - t[i - 1]), 0
    h = np.diff(t)[:, None]
    m, p, q = np.diff(y, axis=0) / h, sort[:-1], entre[1:]
    return PPoly(np.array([(p + q - 2 * m) / h ** 2, (3 * m - 2 * p - q) / h, p, y[:-1]]), t)
