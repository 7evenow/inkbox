"""Les cartes des matières d'un perso sur le corps commun : l'occlusion (les creux), la rugosité (mat ou brillant), le métal, et le relief (normal map).

L'occlusion est mesurée par des rayons lancés depuis chaque sommet : elle vaut pour toutes ses pièces, peau comprise. La rugosité et le métal sont une valeur par matière ; les pièces
peintes les portent point par point dans une image (R : occlusion, G : rugosité, B : métal), rangée comme leurs couleurs. Le relief ne concerne qu'elles : coutures rentrées et
bandes cousues en épaisseur. Rien n'y brille de soi-même : pas de carte d'émission.
"""
import json
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

import coudre
from texturer import dans_le_triangle, triangles

RAYONS, PORTEE, CREUX = 64, 30, 1.25        # par sommet ; jusqu'où on cherche ce qui le couvre, en pixels du dessin ; la force
PLUS_SOMBRE = .35                           # un creux n'est jamais plus noir que ça
# Le dessin, dans la même voie que les creux : à la distance du jeu, c'est lui qu'on voit (une normal map seule ne bouge presque rien sous des ombres à deux tons).
CONTRASTE, COUTURE, PLI = 1.6, .4, .55      # l'occlusion mesurée, plus marquée ; l'assombrissement d'une couture et d'un pli
# Sur un habit noir, un trait sombre ne se voit pas : chaque couture et chaque pli a aussi son liseré clair, rangé dans la voie du métal (moins de la moitié : un liseré ; 1 : du métal).
LISERE = .36
SANS_LISERE = ("Short2",)                   # un short noir moulant : ses liserés y dessinaient deux T à l'envers
# Là où la moindre pente abîme l'image : des taches sur les pans qui volent, une ombre déchirée sur les manches, un reflet en morceaux sur les chaussures.
SANS_RELIEF = ("Pans2", "Veste2", "Chaussures2", "Manchettes2", "Brassards2")

# Ce que chaque matière et chaque pièce de ce perso renvoie : (rugosité, métal). De 0, un miroir, à 1, tout à fait mat. Le métal de ses attaches,
# le cuir de ses chaussures, la gomme de ses semelles. Chaque perso a son fichier.
TABLE = json.loads((Path(__file__).resolve().parent.parent / "deuxieme" / "matieres.json").read_text())
MATIERES, PIECES = TABLE["matieres"], TABLE["pieces"]
AUTRES = (.8, 0)


def matiere_de(piece, matiere):
    return PIECES.get(piece) or MATIERES.get(matiere, AUTRES)


def hemisphere(n):
    """Des directions sur une demi-sphère autour de +z, plus serrées près du haut : chacune compte autant."""
    k = np.arange(n) + .5
    r, a = np.sqrt(k / n), k * np.pi * (3 - 5 ** .5)
    return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r ** 2)], 1)


_ARBRE = None


def _planter(v, f):
    global _ARBRE
    _ARBRE = BVHTree.FromPolygons([Vector(p) for p in v], f)


def _mesurer(args):
    sommets, normales = args
    rayons = hemisphere(RAYONS)
    sortie = np.ones(len(sommets))
    for i, (p, n) in enumerate(zip(sommets, normales)):
        u = np.cross(n, (1, 0, 0) if abs(n[0]) < .9 else (0, 1, 0))
        u /= np.linalg.norm(u)
        base = np.stack([u, np.cross(n, u), n], 1)
        depart = Vector(p + n * .7)
        cache = 0.
        for d in rayons @ base.T:
            touche = _ARBRE.ray_cast(depart, Vector(d), PORTEE)
            if touche[0] is not None:
                cache += 1 - (touche[3] / PORTEE) ** 2
        sortie[i] = max(1 - CREUX * cache / RAYONS, PLUS_SOMBRE)
    return sortie


def occlusion(morceaux):
    """`morceaux` : (sommets, facettes) de tout ce qui se couvre. Rend, pour chacun, de 1 (à l'air) à `PLUS_SOMBRE` (au fond d'un creux)."""
    tout = np.concatenate([v for v, _ in morceaux])
    debut = np.cumsum([0] + [len(v) for v, _ in morceaux])
    faces = [[int(a) + debut[i] for a in q] for i, (_, f) in enumerate(morceaux) for q in f]
    normales = np.concatenate([-coudre.normales(v, f) for v, f in morceaux])    # ce repère est un miroir : l'endroit est de l'autre côté
    lots = np.array_split(np.arange(len(tout)), 32)
    with Pool(4, initializer=_planter, initargs=(tout, faces)) as bassin:
        ao = np.concatenate(bassin.map(_mesurer, [(tout[k], normales[k]) for k in lots]))
    rendus = []
    for i, (v, f) in enumerate(morceaux):
        siens = ao[debut[i]:debut[i + 1]]
        cotes = np.unique(np.sort(np.array([(a, b) for q in f for a, b in zip(q, (*q[1:], q[0]))]), 1), axis=0)
        for _ in range(2):                                                      # un voisin calme le bruit des rayons
            somme, combien = siens.copy(), np.ones(len(v))
            for a, b in (cotes.T, cotes.T[::-1]):
                np.add.at(somme, a, siens[b])
                np.add.at(combien, a, 1)
            siens = somme / combien
        rendus.append(siens)
    return rendus


def plis(piece, v):
    """Les plis d'un vêtement ample, tirés de la place au repos de chaque point (`v` : à droite, en profondeur, en hauteur, en pixels du dessin) : leur creux et leur crête, de 0 à 1.
    Des arcs longs et peu nombreux, jamais un grain : (axe qui les traverse, où, autour de quoi ils tournent, sur quelle partie)."""
    a, d, h = v[:, 0], v[:, 1], v[:, 2]
    manche = np.abs(a) > 105
    if piece == "Veste2":
        # Au creux du coude et au-dessus du poignet ; et le bas du pull qui se tasse.
        lignes = [(np.abs(a), x, np.arctan2(h - 665, d), manche) for x in (146, 166, 212)] + [(h, x, np.arctan2(d, a), ~manche) for x in (562, 582)]
    elif piece == "Pantalon2":
        # Tassé sur la cheville, cassé au genou, tiré à l'aine.
        autour = np.arctan2(d, np.abs(a) - 45)
        lignes = [(h, x, autour, np.ones(len(h), bool)) for x in (150, 172, 244, 266, 405)]
    else:
        return np.zeros((len(a), 2))
    somme = np.zeros((len(a), 2))
    for k, (le_long, ou, autour, ici) in enumerate(lignes):
        ecart = le_long - ou - 9 * np.sin(autour + 2.3 * k)                      # de travers, pas en anneau
        arc = np.clip(1.6 * np.sin(autour * 2 + 1.9 * k) + .7, 0, 1)             # une partie du tour seulement
        somme = np.maximum(somme, np.stack([np.exp(-(ecart / 6) ** 2), np.exp(-((ecart - 11) / 5) ** 2)], 1) * (arc * ici)[:, None])
    return somme


def images(pieces, ao, noms, fond, taille):
    """Les deux images des pièces peintes : (occlusion, rugosité, métal) et le relief. `fond` : en chaque point de l'image des couleurs, la matière peinte là (`texturer`)."""
    fond = fond[::len(fond) // taille, ::len(fond) // taille]                    # rangée comme les couleurs, la première ligne en bas
    orm = np.zeros((taille, taille, 3), np.float32)
    couvert = np.zeros((taille, taille), np.int32)                               # quelle pièce couvre ce point, en comptant de 1
    hauteur = np.zeros((taille, taille), np.float32)
    bande = np.zeros((taille, taille), bool)
    pli = np.zeros((taille, taille, 2), np.float32)
    a_plat = np.zeros((taille, taille), bool)
    sans_lisere = np.zeros((taille, taille), bool)
    valeurs = np.array([MATIERES.get(n, AUTRES) for n in noms], np.float32)
    for i, p in enumerate(pieces):
        if "uv" not in p:
            continue
        for t in triangles(p["f"]):
            px, w = dans_le_triangle(p["uv"][t[3:]], taille)
            if not len(px):
                continue
            x, y = px[:, 0], px[:, 1]
            peint = fond[y, x]
            motif = peint != noms.index(p["matiere"])
            rm = np.broadcast_to(np.array(matiere_de(p["nom"], p["matiere"]), np.float32), (len(x), 2)).copy()
            if p["nom"] not in PIECES:
                rm[motif] = valeurs[peint[motif]]
            orm[y, x, 0] = np.clip(w @ ao[i][t[:3]], 0, 1) ** CONTRASTE
            pli[y, x] = plis(p["nom"], w @ np.asarray(p["v"])[t[:3]])
            a_plat[y, x] = p["nom"] in SANS_RELIEF
            sans_lisere[y, x] = p["nom"] in SANS_LISERE
            orm[y, x, 1:] = rm
            couvert[y, x] = i + 1
            bande[y, x] = motif
    dedans = couvert > 0
    bord = distance_transform_edt(dedans)                                        # à combien de points du bord de son morceau
    yy, xx = np.mgrid[0:taille, 0:taille]
    # Que des formes larges et lisses : le look tranche les ombres net, tout détail fin y ferait des points (pas de grain dans le relief).
    hauteur -= .9 * np.exp(-((bord - 4) / 2.2) ** 2)                            # la couture, rentrée
    hauteur += .9 * np.clip(distance_transform_edt(bande) / 5, 0, 1)            # ce qui est cousu dessus a son épaisseur
    # La couture se voit là où un morceau cousu rencontre son fond : un trait fin, à cheval sur le bord.
    lisiere = np.where(bande, distance_transform_edt(bande), distance_transform_edt(~bande))
    dehors = distance_transform_edt(~bande)
    couture = np.exp(-((lisiere - 1) / 1.7) ** 2) * (dehors < 9) * dedans
    le_long = np.exp(-((dehors - 8) / 3) ** 2) * ~bande * dedans                  # sur le fond, à côté du trait
    creux, crete = gaussian_filter(pli[..., 0], 1), gaussian_filter(pli[..., 1], 1)
    orm[..., 0] *= (1 - COUTURE * couture) * (1 - PLI * creux)
    orm[..., 2] = np.maximum(orm[..., 2], LISERE * np.maximum(.8 * le_long, crete) * ~sans_lisere)
    hauteur -= 1.2 * pli[..., 0]
    hauteur = gaussian_filter(np.where(dedans & ~a_plat, hauteur, 0), 1.6)
    dy, dx = np.gradient(hauteur)
    # Rangée comme les couleurs : retournée. La pente se prend ensuite dans l'image telle qu'elle sera lue, x vers la droite et v vers le bas.
    n = np.stack([-dx, dy, np.ones_like(dx)], 2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    y, x = distance_transform_edt(~dedans, return_distances=False, return_indices=True)    # les valeurs débordent autour de chaque morceau, comme les couleurs
    en_image = lambda a: Image.fromarray(np.round(a[y, x][::-1] * 255).astype(np.uint8))
    return en_image(orm), en_image(n * .5 + .5)
