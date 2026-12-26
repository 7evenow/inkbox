"""Construit le chat perdu : assis, sur son propre squelette. Le jeu le fait bouger lui-même (`src/affichage/rue/chat.ts`).

Usage : python construire_chat.py DOSSIER_DE_SORTIE     (les modules de construire_perso.py, et scikit-image)
Puis : npm run alleger-perso -- DOSSIER_DE_SORTIE/chat.glb src/chat/chat.glb

Tout est en millimètres : x vers sa gauche, d devant lui, y vers le haut.
"""
import json
import math
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI.parent)]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from shapely.geometry import Polygon  # noqa: E402
from skimage.measure import marching_cubes  # noqa: E402
from outils import courbe, degre, disque, meche, remplir, trait  # noqa: E402

MATIERES = "Poil Raye Blanc Rose Trait Iris Pupille Eclat Collier Grelot".split()
# Sa queue part derrière lui, remonte, et s'enroule au bout.
QUEUE = courbe([(6, -128, 34), (16, -176, 40), (24, -216, 72), (22, -232, 122), (10, -222, 172), (-6, -206, 214), (-12, -214, 252), (-4, -238, 270)], 5)
OS_QUEUE = 6
OS = {
    "racine": (None, (0, -60, 0), (0, -60, 40)),
    "corps": ("racine", (0, -70, 60), (0, -10, 160)),
    "poitrine": ("corps", (0, -10, 160), (0, 40, 262)),
    "tete": ("poitrine", (0, 48, 288), (0, 66, 400)),
    "oreilleG": ("tete", (42, 58, 408), (62, 52, 470)),
    "oreilleD": ("tete", (-42, 58, 408), (-62, 52, 470)),
    # Aplatis, ils sont fermés.
    "yeux": ("tete", (0, 110, 349), (0, 110, 369)),
    "bouche": ("tete", (0, 132, 322), (0, 132, 302)),
}
for n in range(OS_QUEUE):
    a, b = (QUEUE[round(i * (len(QUEUE) - 1) / OS_QUEUE)] for i in (n, n + 1))
    OS[f"queue{n + 1}"] = (f"queue{n}" if n else "corps", tuple(a), tuple(b))
TETE = np.array([0, 66, 352.])


# Son corps : des volumes qui se fondent les uns dans les autres.
def boule(p, c, r):
    q = (p - np.array(c, float)) / np.array(r, float)
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * k / np.maximum(1e-6, np.linalg.norm(q / np.array(r, float), axis=-1))


def membre(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)


def fondre(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def corps(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])                        # les deux côtés sont pareils
    s = boule(q, (0, -62, 92), (84, 92, 92))
    s = fondre(s, membre(q, (0, -30, 130), (0, 28, 218), 72, 56), 40)
    s = fondre(s, membre(q, (0, 26, 220), (0, 52, 300), 54, 44), 26)
    s = fondre(s, boule(q, (0, 58, 205), (44, 34, 54)), 24)            # le poitrail
    s = fondre(s, boule(q, (68, -34, 66), (38, 72, 62)), 16)           # la cuisse repliée
    s = fondre(s, boule(q, (82, 34, 19), (25, 50, 20)), 9)             # le pied
    s = fondre(s, membre(q, (38, 44, 180), (36, 66, 34), 32, 20), 15)  # la patte de devant
    return fondre(s, boule(q, (35, 82, 18), (25, 33, 19)), 9)


def tete(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    s = boule(q, TETE, (82, 70, 66))
    s = fondre(s, boule(q, (40, 84, 330), (44, 42, 34)), 20)           # les joues
    s = fondre(s, boule(q, (15, 124, 322), (23, 21, 17)), 12)          # le museau
    s = fondre(s, boule(q, (0, 118, 306), (17, 16, 12)), 9)            # le menton
    return fondre(s, boule(q, (0, 128, 340), (12, 16, 14)), 16)        # le nez


def mailler(champ, bas, haut, pas):
    axes = [np.arange(a, b, pas) for a, b in zip(bas, haut)]
    v = champ(np.stack(np.meshgrid(*axes, indexing="ij"), -1))
    s, f, *_ = marching_cubes(v, 0, spacing=(pas,) * 3)
    return s + np.array(bas), f


def alleger(v, f, cible):
    me = bpy.data.meshes.new("a")
    me.from_pydata(v.tolist(), [], f.tolist())
    ob = bpy.data.objects.new("a", me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.modifiers.new("a", "DECIMATE").ratio = cible / len(f)
    bpy.ops.object.modifier_apply(modifier="a")
    v = np.array([s.co for s in ob.data.vertices])
    f = np.array([tuple(p.vertices) for p in ob.data.polygons])
    bpy.data.objects.remove(ob)
    return v, f


def normales(champ, p):
    e = 1.
    n = np.stack([champ(p + e * u) - champ(p - e * u) for u in np.eye(3)], -1)
    return n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]


def couper(v, n, f, motif):
    """Coupe les triangles le long du bord d'un motif (positif dedans) : un bord net, sans changer la forme."""
    s = motif(v)
    s[np.abs(s) < 1e-3] = 1e-3
    v, n, dedans, dehors, milieux = list(v), list(n), [], [], {}

    def milieu(a, b):
        cle = (min(a, b), max(a, b))
        if cle not in milieux:
            t = s[a] / (s[a] - s[b])
            milieux[cle] = len(v)
            v.append(v[a] + (v[b] - v[a]) * t)
            n.append(n[a] + (n[b] - n[a]) * t)
        return milieux[cle]
    for t in f:
        signes = [s[i] > 0 for i in t]
        if all(signes) or not any(signes):
            (dedans if signes[0] else dehors).append(tuple(t))
            continue
        seul = next(i for i in range(3) if signes.count(signes[i]) == 1)
        a, b, c = (int(t[(seul + i) % 3]) for i in range(3))
        ab, ac = milieu(a, b), milieu(a, c)
        ici, la = (dedans, dehors) if signes[seul] else (dehors, dedans)
        ici.append((a, ab, ac))
        la.extend([(ab, b, c), (ab, c, ac)])
    return np.array(v), np.array(n), np.array(dedans, int).reshape(-1, 3), np.array(dehors, int).reshape(-1, 3)


# Les dessins de son pelage : positifs là où ils sont, à peu près en millimètres.
def bande(x, centre, large):
    return large - np.abs(x - centre)


def blanc_du_corps(p):
    x, d, y = p.T
    poitrail = np.minimum(np.minimum(30 - np.abs(x) + .1 * (y - 200), d - 40), y - 112)
    chaussettes = np.where(d > 20, 44 - y, -30)
    return np.maximum(poitrail, chaussettes)


def raye_du_corps(p):
    x, d, y = p.T
    vers_l_arriere = (d + 40) * .35 + y                       # elles descendent en biais, du dos vers les flancs
    onde = 5 * np.sin(d / 34)
    flanc = np.minimum(np.cos((vers_l_arriere + onde) / 42 * 2 * math.pi) * 14 - 7 + 5 * np.sin(d / 40 + 1), np.minimum(np.abs(x) - 18, 14 - d))
    flanc = np.minimum(flanc, np.minimum(y - 62, 252 - y))
    dos = np.minimum(np.minimum(10 - np.abs(x), -d - 14), y - 40)      # une ligne le long du dos
    pattes = np.minimum(np.minimum(np.cos((y + 4 * np.sin(x / 8)) / 30 * 2 * math.pi) * 9 - 5, np.minimum(d - 44, np.abs(x) - 30)), np.minimum(y - 56, 138 - y))
    return np.maximum(np.maximum(flanc, dos), pattes)


def blanc_de_la_tete(p):
    x, d, y = p.T
    masque = 1 - np.sqrt((x / 38) ** 2 + ((y - 312) / 27) ** 2)
    liste = np.minimum(9 - np.abs(x) - .1 * (y - 340), 392 - y)       # une pointe entre les yeux
    return np.minimum(np.maximum(masque * 25, np.where(y > 318, liste, -20)), d - 88)


def raye_de_la_tete(p):
    x, d, y = p.T
    e = np.abs(x)
    m = np.maximum(bande(e, 14 + .28 * (y - 385), 5.2), bande(e, 38 + .3 * (y - 385), 4.6))
    front = np.minimum(np.minimum(m, y - 384), d + 6)
    crane = np.minimum(np.cos((y + .2 * d) / 25 * 2 * math.pi) * 8 - 4, np.minimum(-d + 24, y - 300))
    joues = np.minimum(np.maximum(bande(y - .22 * e, 316, 4.4), bande(y - .22 * e, 298, 4)), np.minimum(e - 60, d - 24))
    return np.maximum(np.maximum(front, crane), joues)


def pelage(nom, champ, v, f, blanc, raye):
    n = normales(champ, v)
    v, n, f_blanc, reste = couper(v, n, f, blanc)
    v, n, f_raye, f_poil = couper(v, n, reste, raye)
    return [(f"{nom}_{matiere.lower()}", v, n, t, matiere, nom) for matiere, t in (("Poil", f_poil), ("Raye", f_raye), ("Blanc", f_blanc)) if len(t)]


# Ses traits, posés sur sa tête vue de face : (x, y).
def sur_la_tete(forme, pas=3., h=.8):
    p, t, _ = remplir(forme, pas)
    o = np.stack([p[:, 0], np.full(len(p), 190.), p[:, 1]], -1)
    for _ in range(60):
        o[:, 1] -= .8 * tete(o)
    n = normales(tete, o)
    v = o + n * h
    face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])[:, 1] < 0
    t[face] = t[face][:, ::-1]
    return v, n, t


def oeil():
    """Une amande un peu relevée vers l'oreille."""
    return Polygon(courbe([(13, 345), (20, 364), (39, 375), (58, 367), (64, 351), (52, 335), (30, 332)], 6, True))


def visage():
    amande = oeil()
    iris = amande.buffer(-2.6)
    faits = []

    def poser(nom, forme, matiere, os_="tete", h=.8, pas=3.):
        for cote in (1, -1) if nom.startswith("Oeil") else (1,):
            if cote < 0:
                from shapely.affinity import scale
                forme = scale(forme, -1, 1, origin=(0, 0))
            v, n, t = sur_la_tete(forme, pas, h)
            faits.append((f"{nom}{'' if cote > 0 else '_autre'}", v, n, t, matiere, "Dessin", "yeux" if nom.startswith("Oeil") else os_))
    poser("Oeil", amande.union(trait([(56, 368), (66, 371), (73, 378)], 5, (False, True))), "Trait")
    poser("OeilIris", iris, "Iris", h=1.2)
    poser("OeilPupille", disque(38.5, 353, 11, 17).intersection(iris), "Pupille", h=1.6)
    poser("OeilEclat", disque(45.5, 362, 5.4, 6), "Eclat", h=2, pas=2)
    poser("OeilPetitEclat", disque(32.5, 344, 2.8), "Eclat", h=2, pas=2)
    poser("Nez", Polygon(courbe([(-10, 341), (0, 343.5), (10, 341), (5, 333), (0, 329.5), (-5, 333)], 5, True)), "Rose", h=1.4, pas=2)
    for cote in (1, -1):
        poser(f"Sourire{cote}", trait([(0, 330), (cote * 1.5, 321), (cote * 9, 315.5), (cote * 18, 319)], 3, (False, True)), "Trait", h=1, pas=2)
    # Sa bouche ne s'ouvre que quand il miaule : au repos, le jeu l'aplatit.
    poser("Bouche", Polygon(courbe([(-10, 318), (0, 321), (10, 318), (8, 305), (0, 299), (-8, 305)], 5, True)), "Trait", "bouche", h=1.6, pas=2)
    poser("Langue", Polygon(courbe([(-5.5, 308), (0, 310), (5.5, 308), (4, 303), (0, 301.5), (-4, 303)], 5, True)), "Rose", "bouche", h=2.2, pas=2)
    return faits


def oreille(cote):
    """Un cornet : large à la base, pointu, ouvert vers l'avant."""
    def cornet(gonfle, recule, bas, matiere, nom):
        rangs, tours = 7, 18
        v = []
        for i in range(rangs):
            t = i / (rangs - 1)
            r = (1 - t) ** .82 * gonfle
            c = np.array([cote * (45 + 21 * t), 58 - 10 * t - recule, bas + (468 - bas) * t - recule * .4])
            for j in range(tours):
                a = 2 * math.pi * j / tours
                devant = math.cos(a)
                v.append(c + np.array([cote * 34 * r * math.sin(a), (15 if devant < 0 else 4) * r * devant + 3 * r, 6 * r * math.sin(a)]))
        f = []
        for i in range(rangs - 1):
            for j in range(tours):
                a, b = i * tours + j, i * tours + (j + 1) % tours
                f += [(a, b, b + tours), (a, b + tours, a + tours)]
        v, f = np.array(v), np.array(f)
        centre = np.repeat(v.reshape(rangs, tours, 3).mean(1), tours, 0)
        n = v - centre
        n /= np.maximum(1e-6, np.linalg.norm(n, axis=1))[:, None]
        if (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * n[f[:, 0]]).sum() < 0:
            f = f[:, ::-1]
        return nom, v, n, f, matiere, nom.split("_")[0]
    os_ = "oreilleG" if cote > 0 else "oreilleD"
    dehors = cornet(1, 0, 396, "Poil", f"{os_.capitalize()}_poil")
    # Le creux rose : le même devant, plus petit, posé juste dessus.
    p, t, _ = remplir(Polygon(courbe([(cote * 25, 411), (cote * 45, 407), (cote * 65, 411), (cote * 65, 434), (cote * 63.5, 456), (cote * 44, 434)], 5, True)), 4)
    h = np.clip((p[:, 1] - 396) / 72, 0, 1)
    r = (1 - h) ** .82
    v = np.stack([p[:, 0], 58 - 10 * h + 7 * r + 1.4, p[:, 1]], -1)
    face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])[:, 1] < 0
    t[face] = t[face][:, ::-1]
    return [(*dehors, os_), (f"{os_.capitalize()}_creux", v, np.tile([0, 1., .1], (len(v), 1)), t, "Rose", "Dessin", os_)]


def tuyau(chemin, rayons, tours=14):
    chemin = np.asarray(chemin, float)
    r = np.broadcast_to(rayons, len(chemin))
    v, f = meche(chemin, r, r, (1, 0, 0) if abs(np.gradient(chemin, axis=0)[:, 0]).max() < 6 else (0, 0, 1), tours)
    f = [t for q in f for t in ([q] if len(q) == 3 else [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)])]
    return np.asarray(v, float), np.array(f)


def queue():
    c = courbe(QUEUE[::2], 5)
    t = np.linspace(0, 1, len(c))
    rayon = 17.5 - 3 * t + 3.5 * np.sin(np.pi * t) ** 2
    fin = np.linspace(0, 1, 7)[1:]                          # le bout est rond
    bout = c[-1] + np.outer(fin * rayon[-1], (c[-1] - c[-2]) / np.linalg.norm(c[-1] - c[-2]))
    c, rayon = np.vstack([c, bout]), np.concatenate([rayon, rayon[-1] * np.sqrt(np.clip(1 - fin**2, .02, 1))])
    v, f = tuyau(c, rayon, 16)
    proche = np.argmin(np.linalg.norm(v[:, None] - c[None], axis=2), 1)
    n = v - c[proche]
    n /= np.maximum(1e-6, np.linalg.norm(n, axis=1))[:, None]
    if (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * n[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])

    def le_long(p):
        # Sa place le long de la queue, sans marche d'un anneau à l'autre.
        ecarts = np.linalg.norm(p[:, None] - c[None], axis=2)
        w = 1 / np.maximum(1e-3, ecarts) ** 6
        return (w * long).sum(1) / w.sum(1)
    total = long[-1]
    return [(*q, "queue") for q in pelage_direct("Queue", v, n, f, lambda p: le_long(p) - total + 46, lambda p: np.minimum(np.cos(le_long(p) / 44 * 2 * math.pi) * 14 - 4, le_long(p) - 40))]


def pelage_direct(nom, v, n, f, blanc, raye):
    v, n, f_blanc, reste = couper(v, n, f, blanc)
    v, n, f_raye, f_poil = couper(v, n, reste, raye)
    return [(f"{nom}_{m.lower()}", v, n, t, m, nom) for m, t in (("Poil", f_poil), ("Raye", f_raye), ("Blanc", f_blanc))]


def collier():
    """Autour du cou, un peu penché vers l'avant, avec un grelot."""
    c = np.array([0, 45, 279.])
    a = np.linspace(0, 2 * math.pi, 41)
    anneau = np.stack([np.sin(a), np.cos(a), -.32 * np.cos(a)], -1)
    chemin = []
    for u in anneau:                                        # il suit le cou
        r = 10.
        while corps((c + u * r)[None])[0] < 0 and r < 90:
            r += .5
        chemin.append(c + u * (r + 1.5))
    v, f = tuyau(np.array(chemin), 6.5, 10)
    m = np.array(chemin)
    n = v - m[np.argmin(np.linalg.norm(v[:, None] - m[None], axis=2), 1)]
    n /= np.maximum(1e-6, np.linalg.norm(n, axis=1))[:, None]
    if (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * n[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    la = np.array(chemin[0]) + [0, 7, -13]
    gv, gf = mailler(lambda p: boule(p, la, (12.5, 12.5, 12.5)), la - 16, la + 16, 4)
    gn = (gv - la) / np.linalg.norm(gv - la, axis=1)[:, None]
    gf = orienter(gv, gn, gf)
    return [("Collier", v, n, f, "Collier", "Collier", "cou"), ("Grelot", gv, gn, gf, "Grelot", "Grelot", "cou")]


def orienter(v, n, f):
    inverse = (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * n[f].mean(1)).sum(1) < 0
    f = f.copy()
    f[inverse] = f[inverse][:, ::-1]
    return f


def moustaches():
    faits = []
    for cote in (1, -1):
        for i, (haut, tombe) in enumerate(((326, 10), (320, -4), (314, -17))):
            t = np.linspace(0, 1, 7)
            c = np.stack([cote * (30 + 74 * t), 126 - 40 * t**1.4, haut + tombe * t - 7 * t**2], -1)
            v, f = tuyau(c, 1.5 * (1 - .8 * t), 5)
            n = np.tile([0, 1., 0], (len(v), 1))
            faits.append((f"Moustache_{i}{'g' if cote > 0 else 'd'}", v, n, f, "Eclat", "Moustache", "tete"))
    return faits


def poids(groupe, p):
    x, d, y = p.T
    un = np.ones(len(p))
    if groupe == "corps":
        haut = degre(y, 120, 215)
        cou = degre(y + .3 * (d - 40), 268, 300)
        pose = degre(y, 60, 10)                             # ses pattes ne quittent pas le sol
        return {"racine": pose, "corps": (1 - haut) * (1 - pose), "poitrine": haut * (1 - cou), "tete": haut * cou}
    if groupe == "cou":
        return {"poitrine": .5 * un, "tete": .5 * un}
    if groupe.startswith("oreille"):
        t = degre(y, 402, 424)
        return {"tete": 1 - t, groupe: t}
    if groupe == "queue":
        noeuds = np.array([OS[f"queue{n + 1}"][1] for n in range(OS_QUEUE)] + [OS[f"queue{OS_QUEUE}"][2]], float)
        fin = np.stack([np.linalg.norm(p - (a + b) / 2, axis=1) for a, b in zip(noeuds, noeuds[1:])], 1)
        w = np.exp(-(fin / 24) ** 2) + 1e-9
        w /= w.sum(1, keepdims=True)
        return {f"queue{n + 1}": w[:, n] for n in range(OS_QUEUE)}
    return {groupe: un}


monde = lambda p: np.asarray(p, float) @ np.diag([1, -1, 1.]) / 1000      # il regarde vers -y dans Blender, donc vers +z dans le jeu


def ajouter(rang, nom, v, n, f, matiere, meme, groupe):
    utiles, f = np.unique(f, return_inverse=True)
    v, n, f = v[utiles], n[utiles], f.reshape(-1, 3)
    me = bpy.data.meshes.new(nom)
    me.from_pydata(monde(v).tolist(), [], f[:, ::-1].tolist())
    ob = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(ob)
    me.shade_smooth()
    n = n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
    me.normals_split_custom_set_from_vertices((n @ np.diag([1, -1, 1.])).tolist())
    me.materials.append(bpy.data.materials[matiere])
    ob["formes"], ob["dessin"], ob["couche"], ob["meme"] = "", int(meme == "Dessin"), rang, meme
    for os_, w in poids(groupe, v).items():
        if np.max(w) < .01:
            continue
        g = ob.vertex_groups.new(name=os_)
        for i in np.nonzero(w > .01)[0]:
            g.add([int(i)], float(w[i]), "REPLACE")
    return ob


def construire(sortie):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, nom in enumerate(MATIERES):
        m = bpy.data.materials.new(nom)
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.1 + .08 * i, .9 - .07 * i, .3, 1)
    vc, fc = alleger(*mailler(corps, (-130, -180, -8), (130, 140, 330), 4), 6000)
    # Le cou finit dans la tête : ce qui y est caché ne sert à rien.
    garde = ~(tete(vc) < -9)[fc].all(1)
    vt, ft = alleger(*mailler(tete, (-105, -30, 265), (105, 170, 440), 4), 2600)
    fc, ft = orienter(vc, normales(corps, vc), fc[garde]), orienter(vt, normales(tete, vt), ft)
    toutes = [(*q, "corps") for q in pelage("Corps", corps, vc, fc, blanc_du_corps, raye_du_corps)]
    toutes += [(*q, "tete") for q in pelage("Tete", tete, vt, ft, blanc_de_la_tete, raye_de_la_tete)]
    toutes += queue() + collier() + oreille(1) + oreille(-1) + moustaches() + visage()
    obs = [ajouter(rang, *q) for rang, q in enumerate(toutes)]

    arm = bpy.data.objects.new("Chat", bpy.data.armatures.new("Squelette"))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for nom, (parent, a, b) in OS.items():
        e = arm.data.edit_bones.new(nom)
        # Tous dans le même sens que lui : le jeu les tourne sans avoir à y penser.
        e.head, e.tail = monde(a).tolist(), (monde(a) + [0, 0, .03]).tolist()
        e.roll = 0
        if parent:
            e.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    arm["animations"] = json.dumps({})
    total = 0
    for o in obs:
        o.parent = arm
        o.modifiers.new("Squelette", "ARMATURE").object = arm
        total += len(o.data.polygons)
    print("TOTAL", total, "PIECES", len(obs))
    sortie.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(sortie / "chat.glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_extras=True, export_skins=True, export_animations=False)


if __name__ == "__main__":
    construire(Path(sys.argv[1]).resolve())
