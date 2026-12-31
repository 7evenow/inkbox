"""Les habits, conçus comme de vraies pièces de tissu.

Une pièce part des mailles du corps qu'elle couvre : elles se gonflent jusqu'à la forme voulue (celle de l'habit déjà validé). Elle est donc d'un seul tenant,
ses boucles tombent aux articulations, et elle plie avec les poids de la peau qui est dessous : la peau ne peut pas la traverser, et elle n'a de trou qu'à ses bords.
"""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from outils import degre
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree


def triangles(f):
    return [(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)]


def surface(*pieces):
    pts, tri, n = [], [], 0
    for v, f in pieces:
        pts.append(np.asarray(v))
        tri += [tuple(int(i) + n for i in t) for t in triangles(f)]
        n += len(v)
    return BVHTree.FromPolygons([Vector(p) for p in np.concatenate(pts)], tri)


def bords(f):
    """Les arêtes qui n'ont qu'un carreau."""
    vus = {}
    for q in f:
        for a, b in zip(q, (*q[1:], q[0])):
            vus.setdefault((min(a, b), max(a, b)), []).append((int(a), int(b)))
    return [e[0] for e in vus.values() if len(e) == 1]


def normales(v, f):
    n = np.zeros_like(v)
    for q in f:
        a, b, c, d = v[q[0]], v[q[1]], v[q[2]], v[q[-1]]
        n[list(q)] += np.cross(c - a, d - b) if len(q) == 4 else np.cross(b - a, c - a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def voisins(n, f):
    """La moyenne des voisins : au bord, seulement ceux du bord, pour qu'il ne rétrécisse pas vers le milieu."""
    a = np.unique(np.sort(np.array([(x, y) for q in f for x, y in zip(q, (*q[1:], q[0]))]), 1), axis=0)
    b = np.array(bords(f), int).reshape(-1, 2)
    au_bord = np.zeros(n, bool)
    au_bord[b.ravel()] = True
    a = np.concatenate([a, a[:, ::-1]])
    a = a[~au_bord[a[:, 0]]]
    a = np.concatenate([a, b, b[:, ::-1]])
    m = coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (n, n)).tocsr()
    m.data[:] = 1
    return m.multiply(1 / np.maximum(np.asarray(m.sum(1)), 1)).tocsr(), au_bord


def tailler(v, f, P, pris, cible, marge=2.5, loin=80, ourlets=(), lisse=14):
    """La pièce qui couvre les carreaux `pris` de la peau, gonflée jusqu'à la surface `cible`. `ourlets` : des lignes de points où ses bords s'arrêtent."""
    if ((v[f].mean(1) - v.mean(0)) * np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])).sum() < 0:
        f = f[:, ::-1]                                                         # l'endroit dehors
    qui, ou = np.unique(f[pris], return_inverse=True)
    f2 = ou.reshape(-1, 4)
    p0, moyenne = v[qui], None
    moyenne, au_bord = voisins(len(qui), f2)
    n0 = normales(v, f)[qui]
    n = n0.copy()
    for _ in range(8):
        n = n * .4 + moyenne @ n * .6
        n /= np.linalg.norm(n, axis=1, keepdims=True)
    d = np.full(len(qui), np.nan)
    for i, (p, m) in enumerate(zip(p0, n)):
        o, u, reste = Vector(p - m * 1.5), Vector(m), 0.
        while reste < loin:                                                    # la première étoffe rencontrée, et celles qui la touchent ; pas la manche d'en face, vue depuis le flanc
            la, _, _, k = cible.ray_cast(o, u, loin - reste)
            if la is None or not np.isnan(d[i]) and k > 7:
                break
            reste += k + .05
            d[i] = reste - 1.5
            o = la + u * .05
    connu = ~np.isnan(d)
    d[~connu] = np.median(d[connu])
    for _ in range(60):
        d[~connu] = (moyenne @ d)[~connu]
    for _ in range(3):
        d = d * .5 + moyenne @ d * .5
    p = p0 + n * d[:, None]
    lignes = [cKDTree(l) for l in ourlets]
    bord = np.nonzero(au_bord)[0]

    def poser(p, part):
        for i in range(len(p)):
            la, _, _, k = cible.find_nearest(Vector(p[i]))
            if la is not None and k < 30:
                p[i] += (np.array(la) - p[i]) * part
        for l in lignes:
            k, j = l.query(p[bord])
            ici = k < 40
            p[bord[ici]] = l.data[j[ici]]
        e = ((p - p0) * n0).sum(1)
        return p + n0 * np.maximum(0, marge - e)[:, None]
    p = poser(p, 1)
    for k in range(lisse):
        p = p * .45 + moyenne @ p * .55
        p = poser(p, .9 if k < lisse - 2 else .75)
    return dict(v=p, f=[tuple(map(int, q)) for q in f2], W=P[qui].copy(), qui=qui, bord=au_bord)


def pres_du_corps(v, f, P, pris, epais, ourlets, lisse=10):
    """La pièce qui suit la peau, à `epais` pixels d'elle, sans prendre modèle sur un ancien habit. Entre les deux jambes, elle reste de son côté."""
    f = np.asarray(f)
    if ((v[f].mean(1) - v.mean(0)) * np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])).sum() < 0:
        f = f[:, ::-1]
    qui, ou = np.unique(f[pris], return_inverse=True)
    f2 = ou.reshape(-1, 4)
    p0, n0 = v[qui], normales(v, f)[qui]
    moyenne, au_bord = voisins(len(qui), f2)
    n = n0.copy()
    for _ in range(4):
        n = n * .5 + moyenne @ n * .5
        n /= np.linalg.norm(n, axis=1, keepdims=True)
    cote = np.sign(np.round(p0[:, 0]))
    vers_l_autre = np.maximum(-n[:, 0] * cote, 0)
    d = np.minimum(epais[qui], np.where(vers_l_autre > .05, .75 * np.abs(p0[:, 0]) / np.maximum(vers_l_autre, .05), 1e9))
    p = p0 + n * d[:, None]
    bord = np.nonzero(au_bord)[0]
    lignes = [(cKDTree(l), bord[cote[bord] == np.sign(l[:, 0].mean())]) for l in ourlets]      # chaque jambe a son ourlet
    lignes = [(l, b[np.min(np.linalg.norm(p0[b][:, None] - l.data[None], axis=2), 1) < 30]) for l, b in lignes]
    for _ in range(lisse):
        p = p * .5 + moyenne @ p * .5
        e = ((p - p0) * n0).sum(1)
        p += n0 * np.maximum(0, .6 * d - e)[:, None]
        p[:, 0] = np.where(cote == 0, 0, cote * np.maximum(p[:, 0] * cote, np.minimum(np.abs(p0[:, 0]) * .2, 3)))
        for l, b in lignes:
            p[b] = l.data[l.query(p[b])[1]]
    return dict(v=p, f=[tuple(map(int, q)) for q in f2], W=P[qui].copy(), qui=qui, bord=au_bord)


def ligne_de_bord(v, f, garde, pas=1.5):
    """Le bord d'un habit déjà fait, en points serrés."""
    r = []
    for a, b in bords(f):
        if garde(v[a]) and garde(v[b]):
            k = max(1, int(np.linalg.norm(v[b] - v[a]) / pas))
            r += [v[a] + (v[b] - v[a]) * t / k for t in range(k)]
    return np.array(r)


def reposer(dessin, surf, v, f):
    """Un motif posé sur l'ancien habit, reposé sur le nouveau, à la même hauteur au-dessus du tissu."""
    tri = triangles(f)
    neuf = BVHTree.FromPolygons([Vector(p) for p in v], tri)
    p = dessin["v"]
    for i in range(len(p)):
        la, _, _, k = surf.find_nearest(Vector(p[i]))
        ici, n, _, _ = neuf.find_nearest(Vector(p[i]))
        p[i] = np.array(ici) + np.array(n) * min(max(k, .8), 3)


def enfiler(tissu, axe, debut, large, epais=3.0, tours=64, rangs=9):
    """Une bande passée autour d'un tube de tissu (une manche, une jambe) : même largeur tout autour, posée dessus à `epais` de lui, ses deux bords repliés contre lui.
    `axe` : deux points au milieu du tube. `debut` : pour chaque angle autour de lui, où elle commence, en pixels le long de l'axe. Rend la pièce fermée, et sa grille du dessus."""
    a, b = (np.asarray(p, float) for p in axe)
    u = (b - a) / np.linalg.norm(b - a)
    y = np.array([0, 1., 0]) - u[1] * u
    y /= np.linalg.norm(y)
    z = np.cross(u, y)
    arbre = surface(tissu)
    ang = np.linspace(0, 2 * np.pi, tours, endpoint=False)
    vers = np.cos(ang)[:, None] * y + np.sin(ang)[:, None] * z
    t = np.linspace(0, 1, rangs)
    long = debut(ang)[None] + large * t[:, None]
    r = np.full((rangs, tours), np.nan)
    for i, j in np.ndindex(rangs, tours):
        k = arbre.ray_cast(Vector(a + u * long[i, j]), Vector(vers[j]), 200)[3]
        r[i, j] = k or np.nan
    r = np.where(np.isnan(r), np.nanmedian(r, axis=1, keepdims=True), r)
    lisse = r.copy()
    for _ in range(3):                                                         # tendue : elle saute les petits creux du tissu, et n'y entre jamais
        lisse = (np.roll(lisse, 1, 1) + 2 * lisse + np.roll(lisse, -1, 1)) / 4
        lisse[1:-1] = (lisse[:-2] + 2 * lisse[1:-1] + lisse[2:]) / 4
        lisse = np.maximum(lisse, r)
    lieu = lambda l, k: a + u * l[..., None] + vers * k[..., None]
    dessus = np.array([lieu(long[i], lisse[i] + epais) for i in range(rangs)])
    bord = lambda i, s: [lieu(long[i] + s * p, r[i] + e) for p, e in ((.9, epais * .55), (.6, .9))]      # jusqu'au tissu, jamais au travers : de l'intérieur on verrait son bord
    haut, bas = bord(0, -1), bord(-1, 1)
    tout = np.array([haut[1], haut[0], *dessus, bas[0], bas[1]])
    f = [(i * tours + j, (i + 1) * tours + j, (i + 1) * tours + (j + 1) % tours, i * tours + (j + 1) % tours) for i in range(len(tout) - 1) for j in range(tours)]
    v = tout.reshape(-1, 3)
    q = np.array(f)
    m = v[q].mean(1) - (a + np.outer((v[q].mean(1) - a) @ u, u))
    if (np.cross(v[q[:, 2]] - v[q[:, 0]], v[q[:, 3]] - v[q[:, 1]]) * m).sum() < 0:
        f = [t[::-1] for t in f]
    return v, f, dessus


def en_miroir(v, f):
    """Une pièce et sa jumelle de l'autre côté du corps."""
    n = len(v)
    return np.concatenate([v, v * (-1, 1, 1)]), list(f) + [tuple(i + n for i in t[::-1]) for t in f]
