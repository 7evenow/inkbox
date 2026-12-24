"""Outils de modelage : tout est en pixels du dessin (x de face, d profondeur du profil, y vers le bas)."""
import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import Delaunay
from shapely import contains_xy, distance, points
from shapely.geometry import LineString, Polygon

from construire_corps import adoucir, tube  # noqa: F401  (réexportés)

AXE, AXE_DOS = 310, 1229


def miroir(piece):
    v, f = piece
    v = np.array(v, float)
    v[:, 0] = 2 * AXE - v[:, 0]
    return v, [tuple(q[::-1]) for q in f]


def fusion(*pieces):
    vs, fs, n = [], [], 0
    for v, f in pieces:
        vs.append(np.asarray(v, float))
        fs += [tuple(int(i) + n for i in q) for q in f]
        n += len(v)
    return np.concatenate(vs), fs


def double(piece):
    return fusion(piece, miroir(piece))


def bvh(*pieces):
    v, f = fusion(*pieces)
    return BVHTree.FromPolygons([Vector(p) for p in v], f)


def courbe(pts, n=8, ferme=False):
    """Catmull-Rom passant par les points."""
    p = np.asarray(pts, float)
    p = np.vstack([p[-1], p, p[0], p[1]]) if ferme else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    r = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        r.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    r = np.vstack(r)
    return r if ferme else np.vstack([r, p[-2]])


def trait(pts, l=3.0, effile=(True, True), lisse=True):
    """Trait d'encre : une ligne épaisse, effilée aux bouts demandés."""
    p = courbe(pts, 6) if lisse else np.asarray(pts, float)
    p = np.array(LineString(p).segmentize(4).coords)
    d = np.gradient(p, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], -1) / np.maximum(1e-6, np.linalg.norm(d, axis=1))[:, None]
    s = np.linspace(0, 1, len(p))
    w = np.full(len(p), l / 2)
    if effile[0]:
        w *= np.clip(s / .35, .12, 1)
    if effile[1]:
        w *= np.clip((1 - s) / .35, .12, 1)
    return Polygon(np.vstack([p + n * w[:, None], (p - n * w[:, None])[::-1]])).buffer(0)


def disque(x, y, rx, ry=None, n=20):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    return Polygon(np.stack([x + rx * np.cos(a), y + (ry or rx) * np.sin(a)], -1))


def remplir(forme, pas):
    """Triangule un polygone 2D avec des points intérieurs, et donne la distance au bord."""
    morceaux = list(forme.geoms) if hasattr(forme, "geoms") else [forme]
    P, T, D, n = [], [], [], 0
    for g in morceaux:
        g = g.simplify(.15)
        bords = [np.array(LineString(r.coords).segmentize(pas).coords)[:-1] for r in (g.exterior, *g.interiors)]
        x0, y0, x1, y1 = g.bounds
        X, Y = np.meshgrid(np.arange(x0, x1, pas), np.arange(y0, y1, pas * .87))
        X[1::2] += pas / 2
        q = np.stack([X.ravel(), Y.ravel()], -1)
        q = q[contains_xy(g.buffer(-pas * .45), q[:, 0], q[:, 1])] if len(q) else q
        p = np.vstack([*bords, q])
        t = Delaunay(p).simplices
        c = p[t].mean(1)
        u, v = p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]
        aire = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
        t = t[contains_xy(g, c[:, 0], c[:, 1]) & (np.abs(aire) > 1e-3)]
        P.append(p)
        T.append(t + n)
        D.append(distance(points(p), g.boundary))
        n += len(p)
    return np.vstack(P), np.vstack(T), np.concatenate(D)


# vue -> (origine du rayon, direction)
VUES = {
    "face": (lambda p: (p[0], 2000, p[1]), (0, -1, 0)), "dos": (lambda p: (AXE - (p[0] - AXE_DOS), -1000, p[1]), (0, 1, 0)),
    "profil": (lambda p: (2000, p[0], p[1]), (-1, 0, 0)), "interieur": (lambda p: (AXE, p[0], p[1]), (1, 0, 0)),
    "autre_profil": (lambda p: (-2000, p[0], p[1]), (1, 0, 0)), "dessus": (lambda p: (p[0], p[1], -1000), (0, 0, 1)),
}


def poser(forme, vue, cible, h=1.2, pas=5.0, bombe=0.0, rayon=None, fond=None):
    """Projette un motif 2D sur `cible` (BVH). `h` = décollement, `bombe` = épaisseur arrondie au centre.

    `fond` remplace la cible par une fonction (a, b) -> profondeur, pour les pièces qui flottent.
    """
    if not hasattr(forme, "exterior") and not hasattr(forme, "geoms"):
        forme = Polygon(forme).buffer(0)
    p, t, dist = remplir(forme, pas)
    orig, dr = VUES[vue]
    dr = Vector(dr)
    v, normales, touche = [], [], []
    for q in p:
        o = Vector(orig(q))
        if fond:
            v.append(fond(*q))
            normales.append(-dr)
            touche.append(True)
            continue
        lieu, nm, *_ = cible.ray_cast(o, dr)
        touche.append(lieu is not None)
        normales.append(-dr if lieu is None else nm if nm.dot(dr) < 0 else -nm)
        if lieu is None:
            axe = [i for i in range(3) if dr[i]][0]
            pr = cible.find_nearest(Vector([o[i] if i != axe else 770 for i in range(3)]))[0]
            o[axe] = pr[axe]
            lieu = o
        v.append(lieu)
    v = np.array([tuple(q) for q in v], float)
    haut = np.full(len(v), h, float)
    if bombe:
        r = rayon or dist.max()
        haut += bombe * np.sqrt(np.clip(1 - (1 - np.clip(dist / r, 0, 1)) ** 2, 0, 1))
    if bombe or fond:
        v -= np.array(dr)[None] * haut[:, None]
    else:                                # simple dessin : il suit la surface et s'arrête au bord de la pièce
        v += np.array([tuple(q) for q in normales]) * haut[:, None]
        cotes = np.stack([np.linalg.norm(v[t[:, i]] - v[t[:, i - 1]], axis=1) for i in range(3)], 1).max(1)
        t = t[np.array(touche)[t].all(1) & (cotes < 28)]
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    # le repère pixel est indirect (y vers le bas) : la face visible a un produit vectoriel orienté comme le rayon
    inverse = n @ np.array(dr) < 0
    t[inverse] = t[inverse][:, ::-1]
    return v, [tuple(q) for q in t]


def repere(chemin, haut):
    """Tangentes, normales et binormales le long d'un chemin, en gardant `haut` comme référence."""
    c = np.asarray(chemin, float)
    t = np.gradient(c, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    haut = np.broadcast_to(np.asarray(haut, float), c.shape)
    n = haut - (haut * t).sum(1)[:, None] * t
    n /= np.maximum(1e-6, np.linalg.norm(n, axis=1))[:, None]
    return t, n, np.cross(t, n)


def meche(chemin, larg, epais, haut, seg=6, bouchon=True):
    """Tube plat et effilé : `larg` et `epais` sont les demi-dimensions le long du chemin."""
    _, n, b = repere(chemin, haut)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    k = len(chemin)
    larg, epais = np.broadcast_to(larg, k), np.broadcast_to(epais, k)
    r = [chemin[i] + np.outer(np.cos(a) * larg[i], b[i]) + np.outer(np.sin(a) * epais[i], n[i]) for i in range(k)]
    return tube(r, (bouchon, bouchon))


def bezier(p0, p1, p2, n):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2 = (np.asarray(p, float) for p in (p0, p1, p2))
    return (1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t**2 * p2


def degre(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
