"""De quoi sculpter à partir du dessin : des volumes qui passent par des mesures, et des mèches tendues entre leurs deux bords."""
import math

import numpy as np
from mathutils import Vector
from outils import bvh, courbe, meche
from scipy.interpolate import PchipInterpolator
from shapely.geometry import Polygon

from construire_corps import anneau, tour, tube


def degre(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def contour(pts, n=7):
    """Un contour fermé et souple. Un point (x, y, 1) est une pointe : la courbe s'y casse."""
    p = [tuple(q) for q in pts]
    pointes = [i for i, q in enumerate(p) if len(q) > 2]
    xy = np.array([q[:2] for q in p], float)
    if not pointes:
        return Polygon(courbe(xy, n, True)).buffer(0)
    r = [courbe(xy[np.arange(a, b + 1) % len(p)], n)[:-1] for a, b in zip(pointes, pointes[1:] + [pointes[0] + len(p)])]
    return Polygon(np.vstack(r)).buffer(0)


def lisse(cles, n):
    """Passe une courbe douce par des mesures : autant de lignes que demandé."""
    c = np.asarray(cles, float)
    return PchipInterpolator(np.arange(len(c)), c, axis=0)(np.linspace(0, len(c) - 1, n))


def volume(cles, rangs, seg=40, n=2.3, bouchons=(False, False)):
    """Un tube qui passe par des anneaux mesurés sur les trois vues."""
    return tube([anneau(k, tour(seg), n) for k in lisse(cles, rangs)], bouchons)


def etirer(pts, t):
    """La courbe qui passe par ces points, lue à ces parts de sa longueur."""
    c = courbe(pts, 10)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    return np.stack([np.interp(np.asarray(t) * s[-1], s, c[:, k]) for k in range(c.shape[1])], -1)


def lame(a, b, place, dessus, dessous, rangs=20, seg=14, racine=(0, 0), leve=0.0, plein=16.0):
    """Une mèche tendue entre ses deux bords, de sa racine à sa pointe, telle que le dessin les montre.

    `place(p)` rend les points et les normales de la surface où elle repose. `dessus` et `dessous` : son épaisseur de chaque côté,
    pleine quand elle est large de `plein` de part et d'autre de son milieu. `racine` : de combien elle s'enfonce au départ, et sur
    quelle part de sa longueur elle en sort. `leve` : de combien sa pointe se décolle.
    """
    t = 1 - (1 - np.linspace(0, 1, rangs)) ** 1.25
    pa, pb = etirer(a, t), etirer(b, t)
    r = []
    c = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    creux, part = racine
    for i in range(rangs):
        milieu, demi = (pa[i] + pb[i]) / 2, (pa[i] - pb[i]) / 2
        large = np.linalg.norm(demi)
        gras = min(1.0, large / plein) ** .75
        p = milieu + np.outer(np.cos(c), demi)
        q, n = place(p)
        h = np.sin(c) * np.where(np.sin(c) > 0, dessus, dessous) * gras + leve * t[i] ** 2
        if part:
            h = h - creux * (1 - degre(t[i], 0, part))
        r.append(q + n * h[:, None])
    return tube(r, (True, True))


def corne(pts, large, epais, dehors, rangs=18, seg=10, ventre=.32, pointe=1.5):
    """Une mèche libre, ronde, qui s'affine en pointe. `pts` : son chemin ; `ventre` : là où elle est la plus grosse."""
    t = 1 - (1 - np.linspace(0, 1, rangs)) ** 1.2
    c = etirer(pts, t)
    f = np.where(t < ventre, .8 + .2 * degre(t, 0, ventre), 1 - np.clip((t - ventre) / (1 - ventre), 0, 1) ** pointe)
    f = np.maximum(f, .012)
    return meche(c, large * f, epais * f ** .85, dehors, seg)


def lancer(cible, origines, direction):
    """Où des rayons touchent une forme, et la normale à cet endroit, tournée vers eux."""
    dr = Vector(direction)
    lieux, normales = [], []
    for o in origines:
        o = Vector(o)
        lieu, nm, *_ = cible.ray_cast(o, dr)
        if lieu is None:
            lieu, nm, *_ = cible.find_nearest(o + dr * (Vector((310, 760, o[2])) - o).dot(dr))
            lieu = Vector([lieu[i] if abs(dr[i]) > .5 else o[i] for i in range(3)])
        lieux.append(tuple(lieu))
        normales.append(tuple(-nm if nm.dot(dr) > 0 else nm))
    return np.array(lieux), np.array(normales)


__all__ = ["anneau", "bvh", "contour", "corne", "courbe", "degre", "etirer", "lame", "lancer", "lisse", "math", "tour", "tube", "volume"]


class Etoffe:
    """La surface d'un tube, dépliée : on y pose des motifs à plat. `u` fait le tour, de 0 à 1 ; `v` descend du premier anneau au dernier."""

    def __init__(self, rangs):
        self.g = np.array(rangs, float)
        self.milieu = self.g.mean(1)

    def lieu(self, u, v):
        n, m = self.g.shape[:2]
        a, b = np.asarray(u, float) % 1 * m, np.clip(np.asarray(v, float), 0, 1) * (n - 1)
        i, j = np.floor(a).astype(int) % m, np.minimum(np.floor(b).astype(int), n - 2)
        s, t = (a % 1)[..., None], (b - j)[..., None]
        k = (i + 1) % m
        return (self.g[j, i] * (1 - s) + self.g[j, k] * s) * (1 - t) + (self.g[j + 1, i] * (1 - s) + self.g[j + 1, k] * s) * t

    def normale(self, u, v):
        v = np.clip(np.asarray(v, float), .02, .98)
        n = np.cross(self.lieu(np.asarray(u) + .008, v) - self.lieu(np.asarray(u) - .008, v), self.lieu(u, v + .02) - self.lieu(u, v - .02))
        n /= np.maximum(1e-9, np.linalg.norm(n, axis=-1))[..., None]
        b = v * (len(self.g) - 1)
        axe = np.stack([np.interp(b, np.arange(len(self.g)), self.milieu[:, k]) for k in range(3)], -1)
        return n * np.where(((self.lieu(u, v) - axe) * n).sum(-1) < 0, -1, 1)[..., None]

    def motif(self, forme, u0, v0, h=1.4, pas=3.0, tourne=0.0):
        """Pose un contour dessiné en pixels autour de ce point : x suit le tour, y descend."""
        from outils import remplir
        p, t, _ = remplir(forme, pas)
        c, s = math.cos(tourne), math.sin(tourne)
        p = p @ np.array([[c, s], [-s, c]])
        pu = np.linalg.norm(self.lieu(u0 + .01, v0) - self.lieu(u0 - .01, v0)) / .02
        pv = np.linalg.norm(self.lieu(u0, min(1, v0 + .05)) - self.lieu(u0, max(0, v0 - .05))) / (min(1, v0 + .05) - max(0, v0 - .05))
        u, v = u0 + p[:, 0] / pu, v0 + p[:, 1] / pv
        return orienter(self.lieu(u, v) + self.normale(u, v) * h, t, self.normale(u, v))

    def lire(self, pts, vue):
        """Où sont, sur l'étoffe, des points relevés sur une vue du dessin : leurs (u, v), de proche en proche."""
        if not hasattr(self, "_grille"):
            u, v = (q.ravel() for q in np.meshgrid(np.linspace(0, 1, 481)[:-1], np.linspace(0, 1, 141), indexing="ij"))
            self._grille = u, v, self.lieu(u, v), self.normale(u, v)
        u, v, p, n = self._grille
        axe, regard = {"face": (0, (0, 1, 0)), "dos": (0, (0, -1, 0)), "profil": (1, (1, 0, 0)), "interieur": (1, (-1, 0, 0))}[vue]
        q = np.array([t[:2] for t in pts], float)
        if vue == "dos":                                                    # le repère de dos du premier perso
            q[:, 0] = 310 - (q[:, 0] - 1229)
        vu = n @ np.array(regard) > -.02
        u, v, p = u[vu], v[vu], p[vu][:, [axe, 2]]
        r = []
        for a in q:
            i = np.argmin(((p - a) ** 2).sum(1))
            w = np.array([u[i], v[i]])
            for _ in range(3):                                              # la grille est grosse : on finit le chemin à la main
                f = lambda k: self.lieu(*k)[[axe, 2]]
                J = np.stack([(f(w + (.002, 0)) - f(w - (.002, 0))) / .004, (f(w + (0, .004)) - f(w - (0, .004))) / .008], 1)
                pas = np.linalg.solve(J.T @ J + np.diag([900, 20]), J.T @ (a - f(w)))
                w = w + np.clip(pas, -.004, .004)
            w[1] = np.clip(w[1], 0, 1)
            if r:
                w[0] += round(r[-1][0] - w[0])
            r.append(w)
        return np.array(r)

    def decoupe(self, uv, h=1.4, pas=3.0, bord=0.0):
        """Pose un contour donné en (u, v). `bord` : de combien il déborde tout autour, en pixels."""
        from outils import remplir
        uv = np.asarray(uv, float)
        c = uv.mean(0)
        pu = np.linalg.norm(self.lieu(uv[:, 0] + .01, uv[:, 1]) - self.lieu(uv[:, 0] - .01, uv[:, 1]), axis=1).mean() / .02
        v0, v1 = np.clip(uv[:, 1] - .04, 0, 1), np.clip(uv[:, 1] + .04, 0, 1)
        pv = (np.linalg.norm(self.lieu(uv[:, 0], v1) - self.lieu(uv[:, 0], v0), axis=1) / (v1 - v0)).mean()
        forme = Polygon((uv - c) * (pu, pv)).buffer(0)
        if bord:
            forme = forme.buffer(bord)
        p, t, _ = remplir(forme, pas)
        u, v = c[0] + p[:, 0] / pu, c[1] + p[:, 1] / pv
        n = self.normale(u, v)
        return orienter(self.lieu(u, v) + n * h, t, n)

    def poser(self, forme, vue, h=1.4, pas=3.0):
        """Pose un motif relevé sur une vue. Il suit l'étoffe : sur les côtés, il ne se déchire pas."""
        from outils import fusion
        r = []
        for g in (forme.geoms if hasattr(forme, "geoms") else [forme]):
            pts = np.array(g.exterior.segmentize(4).coords)[:-1]
            r.append(self.decoupe(self.lire(pts, vue), h, pas))
        return fusion(*r)

    def ruban(self, pts, large, h=1.4, ferme=False, pas=4.0, effile=(False, False)):
        """Un trait le long d'un chemin donné en (u, v), de cette largeur."""
        q = np.array(pts, float)
        if ferme:
            q = np.vstack([q, q[:1] + (round(q[-1, 0] - q[0, 0]) or 1, 0)]) if ferme != "tour" else q
        r = [q[:1]]
        for a, b in zip(q, q[1:]):
            n = max(1, int(np.linalg.norm(self.lieu(*b) - self.lieu(*a)) / pas) if abs(b[0] - a[0]) < .3 else 60)
            r.append(a + (b - a) * np.linspace(0, 1, n + 1)[1:, None])
        q = np.vstack(r)
        lieu, n = self.lieu(q[:, 0], q[:, 1]), self.normale(q[:, 0], q[:, 1])
        sens = np.gradient(lieu, axis=0)
        cote = np.cross(n, sens)
        cote /= np.maximum(1e-9, np.linalg.norm(cote, axis=1))[:, None]
        s = np.linspace(0, 1, len(q))
        w = np.full(len(q), large / 2)
        for oui, part in zip(effile, (s, 1 - s)):
            if oui:
                w *= np.clip(part / .3, .1, 1)
        v = np.vstack([lieu + cote * w[:, None], lieu - cote * w[:, None]]) + np.vstack([n, n]) * h
        k = len(q)
        t = np.array([(i, i + 1, k + i + 1) for i in range(k - 1)] + [(i, k + i + 1, k + i) for i in range(k - 1)])
        return orienter(v, t, np.vstack([n, n]))


def orienter(v, t, n):
    """Tourne chaque triangle vers le dehors. Le repère des dessins est indirect : son produit vectoriel pointe vers le dedans."""
    t = np.array(t)
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    retourne = (c * n[t[:, 0]]).sum(1) > 0
    t[retourne] = t[retourne][:, ::-1]
    return v, [tuple(q) for q in t]


def epais(rangs_dehors, rangs_dedans):
    """Un tissu avec son revers : les anneaux du dehors, puis ceux du dedans, en un seul tube."""
    return tube(list(rangs_dehors) + list(rangs_dedans))
