"""Habille le corps commun avec les affaires d'un perso déjà fait : ses pièces sont celles de son dossier, ramenées de l'ancien squelette au nouveau, puis ajustées à la peau.

Ce qui collait au corps (tête, cou, maillot, manches fines, gants, cuisses) n'est plus une pièce : c'est la peau commune, peinte. Le reste garde sa forme, ses couleurs et ses os souples.
`Habille()` prépare tout ; `construire_habille.py` en fait un .glb.
"""
import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "deuxieme")]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import animations  # noqa: E402
import construire_perso as commun  # noqa: E402
import coudre  # noqa: E402
import forme  # noqa: E402
import modele as M  # noqa: E402
import squelette as S  # noqa: E402
from formes import Etoffe  # noqa: E402
from outils import degre, double, fusion  # noqa: E402
from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter, maximum_filter1d  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402

PEINTES = ("Tete2", "Cou2", "Oreilles2", "Cuisses2", "Mains2", "Sous_manches2", "Maillot2", "Col_maillot2", "Dessin2_maillot")       # la peau commune les remplace
SERREES = ("Ceinture2",)                       # au plus près du corps : elle plie comme lui
TETE = ("tete", "macaron", "flamme", "arriere", "cote", "frange")
AMPLES = ("Pantalon2", "Dessin2_pantalon", "Languettes2", "Pans2", "Dessin2_pans")       # ces habits-là tombent d'eux-mêmes : la silhouette ne les pousse que si elle les touche
ENVERS = {"Col2": "OrangeOmbre", "Short2": "CharbonOmbre", "Pantalon2": "CharbonOmbre", "Tiges2": "CharbonOmbre"}      # un tissu est une seule surface : la couleur de son autre côté
DOUBLURES = ("Doublure2", "Dedans_col2", "Dedans_cloches2", "Dedans_pantalon2", "Dedans_tiges2")       # ces deuxièmes couches n'existent donc plus
# Ses pans : deux fils de trois os chacun, l'un vers l'avant, l'autre vers l'arrière. Ils partent de la ceinture, et rien d'autre ne les tient. « manche » : le poids de la manche, qui descend sous le bras.
MORCEAUX = 5                                   # un pan se plie en autant de morceaux, de la ceinture à la pointe
POINTES = (.14, .68)                           # où passe chacune de ses deux pointes dans la largeur du pan
LIBRES = ("manche", "ourlet", "macaron", "flamme", "pan", "cloche", "lien", "arriere", "cote", "frange", "toile", "bas")


def en_corps(p):
    return (np.asarray(p, float) - (M.CX, M.CD, M.SOL)) * (1, 1, -1)


def aligner(a, b):
    a, b = M.unit(a), M.unit(b)
    v, c = np.cross(a, b), a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


class Habille:
    def __init__(self, manchettes="revers"):
        self.pieces, anciens = self.d_avant()
        v, f, self.noms_peau, W = S.peau()
        nouveaux = S.os_du_corps()
        self.anciens = anciens
        self.cartes(anciens, nouveaux)
        self.os = nouveaux | {n: (p, self.porter(n, a), self.porter(n, b)) for n, (p, a, b) in anciens.items() if n.startswith(LIBRES)}
        self.os = {n: o for n, o in self.os.items() if not n.startswith("pan")}
        for c, s in (("G", 1), ("D", -1)):
            bras = self.os["bras." + c]
            self.os["manche." + c] = ("bras." + c, bras[1], bras[2])
            self.os["cloche." + c] = ("manche." + c, *self.os["cloche." + c][1:])
            avant = self.os["avantbras." + c]
            self.os["manchebout." + c] = ("avantbras." + c, avant[1], avant[2])      # la manche au-delà du coude : elle descend comme l'autre partie
            self.os |= {f"pan{i}.{c}": (f"pan{i - 1}.{c}" if i > 1 else "bassin", (s * 90, 0, 480), (s * 90, 0, 420)) for i in range(1, MORCEAUX + 1)}      # leur place vient avec l'étoffe (pans)
        self.noms = [n for n in self.os if n != "racine"]
        rang = {n: i for i, n in enumerate(self.noms)}
        P = np.zeros((len(v), len(self.noms)))
        P[:, [rang[n] for n in self.noms_peau]] = W
        self.peau = v, np.asarray(f), P
        self.arbre = BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, q)) for q in f])
        self.normales = self.lisses(v, f)
        for q in self.pieces:
            self.ajuster(q, rang)
        self.serrer_la_taille()
        self.pull(rang)
        self.short()
        self.arrondir()
        self.tomber_droit()
        self.border_le_pantalon()
        self.pans(rang)
        par_nom = {q["nom"]: q for q in self.pieces}
        for q in self.pieces:
            if q["nom"] in SERREES:
                self.plier_comme_lui(q, self.sur_la_peau(q["v"])[3], rang)
        self.brassards(par_nom, rang)
        for debut, tenu in (("Dessin2_short", "Short2"), ("Dessin2_ceinture", "Ceinture2"), ("Rivets2", "Ceinture2")):
            for q in self.pieces:                                             # une couture, un motif plie avec l'étoffe qui le porte
                if q["nom"].startswith(debut):
                    q["W"] = self.poids_de(par_nom[tenu], q["v"])
        self.col(par_nom, rang)
        if manchettes != "bloc":
            self.manchettes(manchettes, rang)
        self.une_seule_surface(par_nom)
        self.traits_du_maillot()
        self.peindre()
        self.cacher_le_bras()

    def border_le_pantalon(self):
        """Le haut du pantalon passe sur le short : là, il plie comme lui et reste par-dessus, sinon son bord rentre dans la cuisse qui se lève."""
        q, short = (next(p for p in self.pieces if p["nom"] == nom) for nom in ("Pantalon2", "Short2"))
        arbre = BVHTree.FromPolygons([Vector(p) for p in short["v"]], [tuple(map(int, t)) for t in short["f"]])
        comme = self.poids_de(short, q["v"])
        for i, p in enumerate(q["v"]):
            la, _, _, loin = arbre.find_nearest(Vector(p))
            la = np.array(la)
            axe = np.array([np.sign(p[0]) * M.HANCHE[0], M.HANCHE[1], la[2]])
            dehors = M.unit((la - axe) * (1, 1, 0))
            h = (p - la) @ dehors
            if loin > 16 or p[2] < la[2] - 14:
                continue
            q["v"][i] = p + dehors * max(0, 4.5 - h) * degre(p[2], la[2] - 14, la[2])
            part = degre(loin, 16, 7) * degre(p[2], 392, 425)
            q["W"][i] = q["W"][i] * (1 - part) + comme[i] * part

    def arrondir(self):
        """Sa silhouette à lui (forme.json, dans son dossier) : sa peau et ses habits, du même geste."""
        r = forme.lire(ICI.parent / "deuxieme")
        v, f, P = self.peau
        self.peau = forme.former(v, r), f, P
        self.arbre = BVHTree.FromPolygons([Vector(p) for p in self.peau[0]], [tuple(map(int, q)) for q in f])
        self.normales = self.lisses(self.peau[0], f)
        short = next(q for q in self.pieces if q["nom"] == "Short2")
        dessous = [coudre.surface((v, f)), coudre.surface((short["v"], short["f"]))]
        for q in self.pieces:
            if q["nom"].startswith(AMPLES):
                libre = np.array([min(a.find_nearest(Vector(p))[3] for a in dessous) for p in q["v"]])
                q["v"] = forme.laisser_tomber(q["v"], r, libre)
            else:
                q["v"] = forme.former(q["v"], r)

    def tomber_droit(self):
        """Les côtés du pantalon descendent en ligne presque droite de la ceinture au genou, comme sur le dessin : ce qui bombait vers dehors rentre dans la place libre, et les pans avec."""
        toile = next(q["v"] for q in self.pieces if q["nom"] == "Pantalon2")
        haut, bas = 476, 322
        hs = np.arange(bas - 12, haut + 13, 6.)
        x = np.abs(toile[:, 0])
        large = np.array([x[np.abs(toile[:, 2] - h) < 7].max() for h in hs])
        for _ in range(4):
            large[1:-1] = (large[:-2] + 2 * large[1:-1] + large[2:]) / 4
        droit = np.interp(hs, [bas, haut], np.interp([bas, haut], hs, large)) + 3 * np.sin(np.pi * np.clip((haut - hs) / (haut - bas), 0, 1))      # à peine galbé
        trop = np.maximum(0, large - droit)
        for q in self.pieces:
            if q["nom"].startswith(AMPLES):
                v, x = q["v"], np.abs(q["v"][:, 0])
                h = v[:, 2]
                part = np.clip((x - 55) / (np.interp(h, hs, large) - 55), 0, 1)      # le bord de l'ouverture, plus près de la jambe, bouge à peine
                v[:, 0] -= np.sign(v[:, 0]) * np.interp(h, hs, trop, 0, 0) * part

    def d_avant(self):
        """Ses pièces telles que son dossier les fait, avec leurs poids sur l'ancien squelette."""
        import construire_deuxieme as D
        import souplesse
        from importlib import import_module
        for module in ("tete", "cheveux", "veste", "bas"):
            import_module(module).tout(D.piece)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.couleurs = commun.COULEURS = D.COULEURS
        commun.OS = {n: o for n, o in commun.OS.items() if not n.startswith(("crin_", "aile", "meche"))} | souplesse.OS
        commun.SUPPORTS = souplesse.SUPPORTS
        premiers = commun.poids
        commun.poids = lambda groupe, p: souplesse.poids(groupe, p, commun, premiers)
        commun.matieres()
        r = []
        import bas
        fil = bas.pan()[0]                                                    # une seule épaisseur de tissu, en grille
        n, m = fil.shape[:2]
        fendu = lambda i, j: i == 13 and j >= 12                              # l'entaille entre ses deux pointes
        une = fil.reshape(-1, 3), [(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1) for i in range(n - 1) for j in range(m - 1) if not fendu(i, j)]
        self.grille_du_pan = n, m
        for i, q in enumerate(D.PIECES):
            if q["nom"] == "Pans2":
                q = q | {"piece": double(une), "angle": 180}
            ob = commun.ajouter(q | {"couche": i})
            if q["nom"] in PEINTES:
                continue
            me = ob.data
            co = np.empty(len(me.vertices) * 3)
            me.vertices.foreach_get("co", co)
            p = en_corps(np.stack([co[0::3] / commun.ECH + M.CX, M.CD - co[1::3] / commun.ECH, M.SOL - co[2::3] / commun.ECH], -1))
            groupes = [g.name for g in ob.vertex_groups]
            w = {}
            for k, s in enumerate(me.vertices):
                for g in s.groups:
                    w.setdefault(groupes[g.group], np.zeros(len(p)))[k] = g.weight
            r.append(dict(nom=q["nom"], v=p, f=[tuple(t.vertices) for t in me.polygons], w=w, matiere=q["matiere"], dessin=q["dessin"], couche=i, formes=q["formes"], meme=q.get("meme"), angle=q.get("angle", 32), groupe=q["poids"]))
        return r, {n: (p, en_corps(a), en_corps(b)) for n, (p, a, b) in commun.OS.items()}

    def cartes(self, anciens, nouveaux):
        """Pour chaque os : comment ce qu'il porte passe de l'ancien repos au nouveau. Un os souple suit celui qui le tient."""
        self.carte = {}
        for n, (parent, a, b) in anciens.items():
            m = n
            while m not in nouveaux or m.startswith(LIBRES):
                m = {"toile1": "cuisse", "toile2": "mollet", "bas": "mollet"}.get(m.split(".")[0], "") + m[-2:] if m.startswith(("toile", "bas.")) else anciens[m][0]
            _, a0, b0 = anciens[m]
            _, a1, b1 = (np.array(x, float) if i else x for i, x in enumerate(nouveaux[m]))
            a0, b0 = np.array(a0, float), np.array(b0, float)
            if m.startswith(("pied", "pointe")):                              # une chaussure ne s'étire pas
                c = m[-2:]
                T = np.array(nouveaux["pied" + c][1]) - anciens["pied" + c][1] + (0, -5, 0)
                self.carte[n] = np.eye(3), T * (1, 1, 0)
                continue
            c = -1 if m.endswith(".D") else 1
            if m.startswith("cuisse"):                                        # les habits se règlent sur l'entrejambe et le genou, pas sur l'articulation, qui est plus haute qu'avant
                a0, b0, a1, b1 = (np.array(q, float) * (c, 1, 1) for q in ((50, -2, 403), (88, -11, 238), (51, -5, 424), M.GENOU))
            elif m == "bassin":
                a0, b0, a1, b1 = (np.array(q, float) for q in ((0, -2, 403), (0, -2, 490), (0, -2, 424), (0, -2, 519)))
            elif m == "dos":
                a0, a1 = np.array((0, -2, 490.)), np.array((0, -2, 519.))
            u = M.unit(b0 - a0)
            R = aligner(b0 - a0, b1 - a1) @ (np.eye(3) + (np.linalg.norm(b1 - a1) / np.linalg.norm(b0 - a0) - 1) * np.outer(u, u))
            if m in ("racine", "cou", "tete"):
                R = np.eye(3)
            self.carte[n] = R, a1 - R @ a0 if m not in ("racine", "cou", "tete") else np.zeros(3)

    def porter(self, n, p):
        R, t = self.carte[n]
        return tuple(R @ np.asarray(p, float) + t)

    def lisses(self, v, f):
        f = np.asarray(f)
        n = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])
        N = np.zeros_like(v)
        for k in range(4):
            np.add.at(N, f[:, k], n)
        N *= np.sign((n * (v[f].mean(1) - v.mean(0))).sum())                  # vers dehors
        return N / np.linalg.norm(N, axis=1)[:, None]

    def sur_la_peau(self, p):
        """Pour chaque point : le plus proche sur la peau, sa normale, à quelle distance (négative dedans), et les poids de la peau à cet endroit."""
        v, f, P = self.peau
        lieu, nor, dist, W = np.empty_like(p), np.empty_like(p), np.empty(len(p)), np.empty((len(p), P.shape[1]))
        for i, q in enumerate(p):
            a, n, k, d = self.arbre.find_nearest(Vector(q))
            c = f[k]
            t = 1 / np.maximum(np.linalg.norm(v[c] - np.array(a), axis=1), 1e-3) ** 2
            t /= t.sum()
            n = M.unit(t @ self.normales[c])
            lieu[i], nor[i], W[i] = a, n, t @ P[c]
            dist[i] = d if (q - np.array(a)) @ n >= 0 else -d
        return lieu, nor, dist, W

    def ajuster(self, q, rang):
        """De l'ancien repos au nouveau, puis hors de la peau : ce qui la frôle s'en écarte, sans que l'ordre des étoffes change."""
        p = np.zeros_like(q["v"])
        for n, w in q["w"].items():
            R, t = self.carte[n]
            if q["groupe"] == "manchette":                                    # il remonte un peu sur le bras : on voit les mains, et un poing en sort
                c = np.array([1 if n[-1] == "G" else -1, 1, 1])
                a = "avantbras." + n[-1]
                R = aligner(*(np.subtract(o[a][2], o[a][1]) for o in (self.anciens, self.os)))
                t = (M.POIGNET - 24 * M.unit(M.POIGNET - M.COUDE)) * c - R @ np.array(self.anciens["main." + n[-1]][1])
            elif n.startswith(("toile", "bas.")):                             # ses jambes sont plus rapprochées : le pantalon est un peu moins large
                o = self.os[n]
                u = M.unit(np.subtract(o[2], o[1]))
                R, t = (Q := np.eye(3) * .9 + .1 * np.outer(u, u)) @ R, Q @ (t - o[1]) + o[1]
            p += w[:, None] * (q["v"] @ R.T + t)
        W = np.zeros((len(p), len(self.noms)))
        for n, w in q["w"].items():
            if n in rang:
                W[:, rang[n]] = w
        q["W"] = W
        q["v"] = p
        tete = all(n.startswith(TETE) or w.max() < .02 for n, w in q["w"].items())
        if tete and not q["dessin"] or q["groupe"] in ("pieds", "tige2"):
            return
        lieu, nor, dist, Wp = self.sur_la_peau(p)
        loin, pres = (3.4, .5) if tete else (11, 2.5)
        k = dist < loin
        q["v"][k] = lieu[k] + nor[k] * (pres + (loin - pres) * np.exp((dist[k] - loin) / (loin - pres)))[:, None]

    def plier_comme_lui(self, q, Wp, rang):
        libre = np.array([n.startswith(LIBRES) for n in self.noms])
        souple = q["W"][:, libre].sum(1, keepdims=True)
        W = q["W"] * libre + Wp * (1 - souple)
        # d'un point à l'autre, le plus proche de la peau peut sauter : on étale
        a = np.unique(np.sort(np.array([(x, y) for f in q["f"] for x, y in zip(f, f[1:] + f[:1])]), 1), axis=0)
        val = np.maximum(np.bincount(a.ravel(), minlength=len(W)), 1)[:, None]
        for _ in range(24):
            T = np.zeros_like(W)
            np.add.at(T, a[:, 0], W[a[:, 1]])
            np.add.at(T, a[:, 1], W[a[:, 0]])
            W = W * .4 + T / val * .6
        q["W"] = W

    def serrer_la_taille(self):
        """Sa taille est plus fine qu'avant, surtout devant : tout ce qui l'entoure se resserre ensemble, pour que la ceinture touche le ventre."""
        TOURS, MARGE = 48, 3.5
        angle = lambda p, c: (np.arctan2(p[:, 0], p[:, 1] - c) / 2 / np.pi * TOURS) % TOURS
        peau, short = self.peau[0], next(q for q in self.pieces if q["nom"] == "Short2")["v"]
        centre = -8.

        def tour(p, h):                                                       # à quelle distance de l'axe est cette étoffe, tout autour, à cette hauteur
            p = p[(np.abs(p[:, 2] - h) < 9) & (np.abs(p[:, 0]) < 120)]
            a, r = angle(p, centre), np.hypot(p[:, 0], p[:, 1] - centre)
            o = np.argsort(a)
            brut = np.array([r[np.abs((a - k + TOURS / 2) % TOURS - TOURS / 2) < 1.6].max(initial=0) for k in range(TOURS)])
            vide = brut == 0
            brut[vide] = np.interp(np.nonzero(vide)[0], np.nonzero(~vide)[0], brut[~vide], period=TOURS)
            for _ in range(3):
                brut = (np.roll(brut, 1) + 2 * brut + np.roll(brut, -1)) / 4
            return brut
        H = np.arange(450, 521, 10)
        k = np.array([np.minimum(1, (tour(peau, h) + MARGE) / tour(short, min(h, 495))) for h in H])
        for q in self.pieces:
            if not q["nom"].startswith(("Short2", "Dessin2_short", "Ceinture2", "Dessin2_ceinture", "Rivets2", "Pans2", "Dessin2_pans", "Pantalon2", "Dedans_pantalon2", "Dessin2_pantalon")):
                continue
            v = q["v"]
            i, j = np.clip((v[:, 2] - H[0]) / 10, 0, len(H) - 1.001), angle(v, centre)
            i0, j0 = i.astype(int), j.astype(int)
            lu = sum(k[i0 + di, (j0 + dj) % TOURS] * np.abs(1 - di - (i - i0)) * np.abs(1 - dj - (j - j0)) for di in (0, 1) for dj in (0, 1))
            lu = 1 + (lu - 1) * degre(v[:, 2], 425, 478)
            v[:, 0] *= lu
            v[:, 1] = centre + (v[:, 1] - centre) * lu

    def bras_de(self, p):
        """Où est un point le long d'un bras : 0 à l'épaule, 1 au coude, 2 au poignet ; et à quelle distance de lui."""
        q = np.abs(p * (1, 0, 0)) + p * (0, 1, 1)
        haut, bas = M.COUDE - M.EPAULE_, M.POIGNET - M.COUDE
        t, u = (q - M.EPAULE_) @ haut / (haut @ haut), (q - M.COUDE) @ bas / (bas @ bas)
        a, b = (np.linalg.norm(q - o - np.clip(k, 0 if o is M.COUDE else None, 1)[:, None] * w, axis=1) for o, k, w in ((M.EPAULE_, t, haut), (M.COUDE, u, bas)))
        return np.where((u > 0) & (b < a + 4), 1 + u, np.minimum(t, 1)), np.minimum(a, b)

    def short(self):
        """Taillé dans les mailles du corps, de la taille au haut des cuisses : une jambe qui monte ne peut plus passer au travers."""
        v, f, P = self.peau
        q = next(p for p in self.pieces if p["nom"] == "Short2")
        vieux, c, axe = q["v"], v[f].mean(1), np.array([48, -3.])
        epais = 2.5 + 5.5 * degre(-v[:, 2], -490, -450)                       # serré sous la ceinture, plus large en bas
        dehors = np.cos(np.arctan2(v[:, 1] - axe[1], np.abs(v[:, 0]) - axe[0]))
        epais -= 4 * degre(dehors, .3, .8) * degre(epais, 3, 7)               # sur le côté, le pantalon passe par-dessus
        ample = v + self.normales * epais[:, None]
        cible = coudre.surface((ample, [tuple(t) for t in f[(c[:, 2] < 520) & (c[:, 2] > 360) & (np.abs(c[:, 0]) < 100)]]))
        autour = lambda p: np.degrees(np.arctan2(p[:, 1] - axe[1], np.abs(p[:, 0]) - axe[0])) % 360
        tours = np.arange(0, 360, 6)
        hauteur = 410 + 7 * np.sin(np.radians(tours)) + 5 * np.cos(np.radians(tours))      # devant et dehors un peu plus haut, sans une dent
        ourlet = []
        for t, h in zip(np.radians(tours), hauteur):                          # l'ourlet : une boucle nette, à la même distance de la cuisse partout
            vers = np.array([np.cos(t), np.sin(t), 0])
            ourlet.append(np.array(cible.ray_cast(Vector((*axe, h)), Vector(vers))[0]) + vers)
        ourlet = np.array(ourlet)
        for _ in range(2):
            ourlet = (np.roll(ourlet, 1, 0) + 2 * ourlet + np.roll(ourlet, -1, 0)) / 4
        ourlet[:, 0] = np.maximum(ourlet[:, 0], 3)
        fin = np.concatenate([ourlet + (np.roll(ourlet, -1, 0) - ourlet) * t for t in np.linspace(0, 1, 6)[:-1]])
        pris = (c[:, 2] < 501) & (c[:, 2] > np.interp(autour(c), np.append(tours, 360), np.append(ourlet[:, 2], ourlet[0, 2])) - 2) & (np.abs(c[:, 0]) < 130) & (c[:, 2] > 380)
        du_bras = P[f][:, :, [i for i, n in enumerate(self.noms) if n.startswith(("bras", "avantbras", "main", "coude", *S.DOIGTS, "pouce"))]].sum((1, 2)) > .1
        neuf = coudre.pres_du_corps(v, f, P, pris & ~du_bras, epais, (fin, fin * (-1, 1, 1)))
        ancien = coudre.surface((vieux, q["f"]))
        for d in self.pieces:
            if d["nom"] == "Dessin2_short":                                   # sans les plis de l'entrejambe : ils étaient ceux d'un short froissé
                d["f"] = [t for t in d["f"] if (lambda m: m[2] > 447 or abs(m[0]) > 56)(d["v"][list(t)].mean(0))]
            if d["nom"].startswith("Dessin2_short"):
                coudre.reposer(d, ancien, neuf["v"], neuf["f"])
        W = self.sur_la_peau(neuf["v"])[3]                                    # ses poids sont ceux de la peau qu'il a juste dessous, là où il a fini
        moyenne, _ = coudre.voisins(len(W), neuf["f"])
        for _ in range(4):
            W = W * .5 + moyenne @ W * .5
        x, h = np.abs(neuf["v"][:, 0]), neuf["v"][:, 2]                       # entre les deux jambes du short, une fente fine qui se ferme en pointe, pas une encoche carrée
        neuf["v"][:, 0] *= 1 - .8 * degre(h, 403, 420) * degre(h, 436, 428) * degre(x, 13, 7)
        q.update(v=neuf["v"], f=neuf["f"], W=W, angle=70)

    @staticmethod
    def autour_du_bras(p):
        """De quel côté du bras : 0 devant, un quart de tour vers le dehors, trois quarts sous l'aisselle. Le même angle que coudre.enfiler."""
        u = M.unit(M.COUDE - M.EPAULE_)
        y = M.unit(np.array([0, 1., 0]) - u[1] * u)
        q = np.abs(p * (1, 0, 0)) + p * (0, 1, 1) - M.EPAULE_
        return np.arctan2(q @ np.cross(u, y), q @ y)

    def pull(self, rang):
        """D'un seul tenant : du pied du col à l'ourlet, et jusqu'au bout des deux manches."""
        v, f, P = self.peau
        par_nom = {q["nom"]: q for q in self.pieces}
        c = v[f].mean(1)
        poids = P[f].mean(1)
        bras = poids[:, [i for i, n in enumerate(self.noms) if n.split(".")[0] in ("bras", "deltoide", "boule", "avantbras", "coude", "main") or n.startswith((*S.DOIGTS, "pouce"))]].sum(1)
        k, _ = self.bras_de(c)
        du_bras = (np.abs(c[:, 0]) > 78) & (bras > .5)
        pris = np.where(du_bras, k < 1.44, (c[:, 2] > 598) & (c[:, 2] < 733) & (np.abs(c[:, 0]) < 130))
        anciens = [par_nom[n] for n in ("Veste2", "Cloches2")]
        for d in self.pieces:                                                 # un tissu lourd : sous la poitrine il tombe droit, au lieu de partir en cloche
            if d["nom"] == "Veste2" or d["nom"].startswith(("Dessin2_veste", "Dessin2_bandes")):
                self.tomber(d, rang)
        # le brassard cache la couture de l'ancienne manche : il en donne la forme, un peu en dedans
        b = par_nom["Brassards2"]
        dedans = b["v"] - coudre.normales(b["v"], b["f"]) * 2.5
        cible = coudre.surface(*[(q["v"], q["f"]) for q in anciens], (dedans, b["f"]))
        ourlet = coudre.ligne_de_bord(anciens[0]["v"], anciens[0]["f"], lambda p: p[2] < 625 and abs(p[0]) < 115)
        manches = coudre.ligne_de_bord(anciens[1]["v"], anciens[1]["f"], lambda p: p[2] < 600)
        q = coudre.tailler(v, f, P, pris, cible, ourlets=(ourlet, manches))
        p, W = q["v"], q["W"]
        self.manche_du_pull = du_bras[pris]
        manche = self.loin_du_buste(q["f"], len(p))
        moyenne, _ = coudre.voisins(len(p), q["f"])
        for _ in range(3):                                                    # un point parti chercher l'étoffe d'à côté revient avec ses voisins
            ecart = p - v[q["qui"]]
            autour = moyenne @ ecart
            seul = np.linalg.norm(ecart - autour, axis=1) > 14
            p[seul] += (autour - ecart)[seul]
        self.remonter_l_aisselle(p, manche, q, v[q["qui"]])
        self.peser(p, manche)
        k, _ = self.bras_de(p)
        coude = (degre(k, .7, .85) * (1 - degre(k, 1.2, 1.32)) * degre(manche, .8, 1))[:, None]
        for _ in range(12):                                                   # derrière le coude, l'ancienne manche avait une marche : le tissu s'y repliait sur lui-même
            p[:] = p * (1 - .6 * coude) + moyenne @ p * .6 * coude
        k, _ = self.bras_de(p)
        au_bras = np.array([any(n.startswith(x) for x in ("bras", "deltoide", "boule", "avantbras", "coude")) for n in self.noms])
        part = W[:, au_bras].sum(1)
        # l'ourlet pend du buste, et ballotte
        tronc = [rang[n] for n in ("torse", "dos", "bassin")]
        t = W[:, tronc].sum(1)
        libre, devant = t * degre(p[:, 2], 690, 596) * .9, degre(p[:, 1], -40, 40)
        W[:, tronc] = 0
        W[:, rang["torse"]], W[:, rang["ourlet.devant"]], W[:, rang["ourlet.dos"]] = t - libre, libre * devant, libre * (1 - devant)
        # le bout des manches suit à moitié l'avant-bras, et ballotte
        for cote, s in (("G", 1), ("D", -1)):
            m = (p[:, 0] * s > 0) & (part > .5)
            x, pousse = degre(k, .62, 1.3) * m, degre(p[:, 1], -60, 0)
            W *= (1 - x)[:, None]
            W[:, rang["cloche." + cote]] += x * (.45 - .3 * pousse)
            W[:, rang["avantbras." + cote]] += x * (.35 + .4 * pousse)
            W[:, rang["bras." + cote]] += x * (.2 - .1 * pousse)
        # le flanc ne monte pas avec le bras : seul le haut du buste le suit
        bas = (1 - manche) * degre(-p[:, 2], -668, -618) * .85
        for n, i in rang.items():
            if n.split(".")[0] in ("bras", "deltoide", "boule", "avantbras", "coude", "epaule"):
                W[:, rang["torse"]] += W[:, i] * bas
                W[:, i] *= 1 - bas
        veste = anciens[0]
        ancienne = coudre.surface(*[(a["v"], a["f"]) for a in anciens])
        for d in self.pieces:
            if d["nom"].startswith(("Dessin2_veste", "Dessin2_bandes")):
                coudre.reposer(d, ancienne, p, q["f"])
                d["W"] = self.poids_de(q, d["v"])
                self.allonger(d["v"], 1)
        self.allonger(p, 1 - manche)
        self.pieces = [a for a in self.pieces if a["nom"] not in ("Cloches2",)]
        veste.update(nom="Veste2", v=p, f=q["f"], W=W, angle=70)

    def col(self, pieces, rang):
        """Cousu au pull : il monte avec les épaules, au lieu d'y rester enfoui."""
        pull = pieces["Veste2"]
        for q in self.pieces:
            if q["groupe"] in ("col2", "col3"):
                W = self.poids_de(pull, q["v"])
                moyenne, _ = coudre.voisins(len(W), q["f"])
                for _ in range(12):
                    W = W * .5 + moyenne @ W * .5
                q["W"] = W / W.sum(1, keepdims=True)

    def tomber(self, q, rang):
        bras = sum(q["W"][:, rang[f"{n}.{c}"]] for n in ("bras", "deltoide", "epaule", "avantbras", "cloche") for c in "GD")
        v = q["v"]
        t = degre(v[:, 2], 690, 604) * (1 - degre(bras, .15, .6))
        v[:, 0] *= 1 - .03 * t
        v[:, 1] *= 1 - np.where(v[:, 1] > 0, .14, .02) * t

    @staticmethod
    def allonger(p, part):
        """Le bas du pull descend, le dos plus que le devant."""
        p[:, 2] -= (16 + 31 * degre(-p[:, 1], -15, 45)) * degre(-p[:, 2], -676, -600) * part

    def loin_du_buste(self, f, n):
        """1 sur la manche, 0 sur le buste, et entre les deux là où ils se rejoignent."""
        m = np.zeros(n)
        m[np.unique(np.array(f)[self.manche_du_pull])] = 1
        m[np.unique(np.array(f)[~self.manche_du_pull])] = 0
        moyenne, _ = coudre.voisins(n, f)
        for _ in range(6):
            m = m * .4 + moyenne @ m * .6
        return m

    def remonter_l_aisselle(self, p, manche, q, peau):
        """L'emmanchure se referme juste sous l'aisselle : plus bas, le tissu ferait une aile entre le bras et le flanc dès que le bras se lève."""
        moyenne, _ = coudre.voisins(len(p), q["f"])
        pres = ((manche > .04) & (manche < .96)).astype(float)
        dessous = -np.sin(self.autour_du_bras(peau))
        pres *= degre(dessous, .1, .5)
        for _ in range(5):
            pres = np.maximum(pres * .999, moyenne @ pres * .97)
        pres = (pres * degre(pres, .15, .8))[:, None]
        but = peau + coudre.normales(peau, q["f"]) * 9
        p[:] = p * (1 - pres) + but * pres
        for _ in range(6):
            p[:] = p * (1 - .5 * pres) + moyenne @ p * .5 * pres

    def peser(self, p, manche):
        """La manche est un tube rond et ample, sans bosse à l'épaule. Ses os (« manche », « manchebout ») la déplacent sans la rétrécir : dessous quand le bras se lève, vers le dehors quand il touche le flanc."""
        u = M.unit(M.COUDE - M.EPAULE_)
        cote = np.where(p[:, :1] < 0, -1, 1) * (1, 0, 0) + (0, 1, 1)
        q = p * cote - M.EPAULE_
        t = q @ u
        r = q - np.outer(t, u)
        long = np.linalg.norm(r, axis=1)
        k, haut = t / np.linalg.norm(M.COUDE - M.EPAULE_), np.sin(self.autour_du_bras(p))      # 1 sur le dessus du bras, -1 sous l'aisselle
        rond = np.interp(k, [.2, .45, .6, .9, 1.2, 1.5], [38, 41, 45, 59, 70, 76])      # aussi haute que profonde : la même ampleur, de quelque côté que tourne le bras
        epaule = np.where(haut > 0, np.minimum(long, np.interp(k, [0, .5], [33, 38])), long)
        tube = degre(k, .22, .6) * degre(manche, .5, .95)
        r *= ((epaule * (1 - tube) + (rond + (long - rond) * .15) * tube) / np.maximum(long, 1e-6))[:, None]
        p[:] = (r + np.outer(t, u) + M.EPAULE_) * cote

    def pans(self, rang):
        """Deux étoffes à part, cousues sous la ceinture et nulle part ailleurs : décollées du pantalon, elles pendent, ballottent, et glissent sur la cuisse."""
        q, toile = (next(p for p in self.pieces if p["nom"] == nom) for nom in ("Pans2", "Pantalon2"))
        n, m = self.grille_du_pan
        G = q["v"][:n * m].reshape(n, m, 3).copy()
        avant = G.reshape(-1, 3).copy()
        short = next(p for p in self.pieces if p["nom"] == "Short2")
        v, f, _ = self.peau
        f = f[(np.abs(v[f][:, :, 0]).max(1) < 125) & (v[f][:, :, 2].max(1) < 480)]
        arbre = coudre.surface((toile["v"], toile["f"]), (short["v"], short["f"]), (v, [tuple(t) for t in f]))
        hanche, genou = np.array(self.os["cuisse.G"][1]), np.array(self.os["cuisse.G"][2])
        long = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)], 1)       # où l'on est le long de chaque fil du tissu
        t = long / long[:, -1:]                                               # chaque fil tombe droit de la ceinture à sa pointe, à peine galbé : ce qui bombait vers dehors rentre
        G[..., 0] = np.minimum(G[..., 0], G[:, :1, 0] + (G[:, -1:, 0] - G[:, :1, 0]) * t + 5 * np.sin(np.pi * t))
        def sortir(p, garde):                                                 # à quelques pixels du pantalon, de plus en plus en descendant
            axe = hanche + (genou - hanche) * (p[2] - hanche[2]) / (genou[2] - hanche[2])
            vers = (p - axe) * (1, 1, 0)
            loin = np.linalg.norm(vers)
            vers /= loin
            dehors, reste = 0., 160.
            while (la := arbre.ray_cast(Vector(axe + vers * dehors), Vector(vers), reste))[0] is not None:
                dehors += la[3] + .1
                reste = 160 - dehors
            return axe + vers * max(loin, dehors + garde)
        depart = avant.reshape(n, m, 3)
        for tour in range(4):                                                 # c'est le déplacement qu'on lisse, dans les deux sens : le tissu reste d'une pièce, sans pli ni pointe
            G = np.array([[sortir(G[i, j], 2 + 6 * degre(long[i, j], 8, 60)) for j in range(m)] for i in range(n)])
            if tour < 3:
                G = depart + gaussian_filter1d(gaussian_filter1d(G - depart, 2.2, axis=0, mode="nearest"), 1.3, axis=1, mode="nearest")
        long = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)], 1)
        s = np.r_[np.linspace(0, .49, 14), np.linspace(.51, 1, 14)]
        W = np.zeros((n * m, len(self.noms)))
        fils = [int(np.abs(s - x).argmin()) for x in POINTES]
        bouts = np.linspace(12, min(long[i, -1] for i in fils), MORCEAUX + 1)
        la = [np.mean([[np.interp(b, long[i], G[i, :, k]) for k in range(3)] for i in fils], 0) for b in bouts]
        for c, cote in (("G", 1), ("D", -1)):
            for e in range(MORCEAUX):
                nom = f"pan{e + 1}.{c}"
                self.os[nom] = (self.os[nom][0], tuple(la[e] * (cote, 1, 1)), tuple(la[e + 1] * (cote, 1, 1)))
        passe = [degre(long, b - d, b + d) for b, d in zip(bouts[:-1], (10, *[18] * (MORCEAUX - 1)))]
        for e in range(MORCEAUX):
            W[:, rang[f"pan{e + 1}.G"]] = (passe[e] - (passe[e + 1] if e < MORCEAUX - 1 else 0)).ravel()
        W[:, rang["bassin"]] += (1 - passe[0]).ravel()
        autre = [rang[x[:-1] + {"G": "D", "D": "G"}[x[-1]]] if x[-2:] in (".G", ".D") else k for k, x in enumerate(self.noms)]
        D = np.zeros_like(W)
        D[:, autre] = W
        q["v"] = np.concatenate([G.reshape(-1, 3), G.reshape(-1, 3) * (-1, 1, 1)])
        q["W"] = np.concatenate([W, D])
        q["extras"] = {"pan": json.dumps(self.glisse_du_pan(G, long, bouts, la, toile)), "toile": json.dumps(self.toile_du_pan(G)), "devant": [.022, 472, 452]}      # `devant` : vu de l'endroit, il passe devant un pli du pantalon : de combien de mètres, et entre quelles hauteurs ça commence
        for d in self.pieces:
            if d["nom"].startswith("Dessin2_pans"):                           # ses bandes et son bord bougent avec le tissu
                miroir = np.where(d["v"][:, :1] < 0, -1, 1) * (1, 0, 0) + (0, 1, 1)
                loin, k = cKDTree(avant).query(d["v"] * miroir, 4)
                part = 1 / (loin + .1) ** 2
                d["v"] = d["v"] + ((G.reshape(-1, 3) - avant)[k] * (part / part.sum(1, keepdims=True))[..., None]).sum(1) * miroir
                d["W"] = self.poids_de(q, d["v"])

    def toile_du_pan(self, G):
        """Ce que toile.ts doit savoir : le tissu, fil par fil, et la surface du pantalon et du short sur laquelle il se pose (des rangs le long de la cuisse, de l'avant vers l'arrière), chaque point avec les os qui le portent."""
        a, b = (np.array(self.os["cuisse.G"][i], float) for i in (1, 2))
        u = M.unit(b - a)
        x = M.unit(np.array([1., 0, 0]) - u[0] * u)
        y = np.cross(u, x) * np.sign(np.cross(u, x)[1])
        habits = [p for p in self.pieces if p["nom"] in ("Pantalon2", "Short2")]
        arbres = [coudre.surface((p["v"], p["f"])) for p in habits]
        hauts, tours = np.arange(-22, 291, 14.), np.radians(np.arange(115, -126, -10.))
        rayon, qui = np.zeros((len(hauts), len(tours))), np.zeros((len(hauts), len(tours)), int)
        for i, j in np.ndindex(rayon.shape):
            o, d = a + u * hauts[i], np.cos(tours[j]) * x + np.sin(tours[j]) * y
            for k, arbre in enumerate(arbres):
                loin = 0.
                while loin < 110 and (t := arbre.ray_cast(Vector(o + d * loin), Vector(d), 110 - loin))[0] is not None:
                    loin += t[3] + .1
                    if loin > rayon[i, j]:
                        rayon[i, j], qui[i, j] = loin, k
            if not rayon[i, j]:
                rayon[i, j], qui[i, j] = (rayon[i - 1, j], qui[i - 1, j]) if i else (70, 1)
        large = gaussian_filter(maximum_filter(rayon, 3, mode="nearest"), 1, mode="nearest")       # une enveloppe douce : un tissu posé passe d'un pli à l'autre, et du pantalon au short, sans tomber dans la marche
        rayon = np.maximum(rayon, large)
        P = a + u * hauts[:, None, None] + rayon[..., None] * (np.cos(tours)[:, None] * x + np.sin(tours)[:, None] * y)
        P, qui = P.reshape(-1, 3), qui.ravel()
        W = np.zeros((len(P), len(self.noms)))
        for k, p in enumerate(habits):
            W[qui == k] = self.poids_de(p, P[qui == k])
        ordre = np.argsort(-W, 1)[:, :4]
        w = np.take_along_axis(W, ordre, 1)
        w[w < .02] = 0
        w /= w.sum(1, keepdims=True)
        os = sorted(set(ordre[w > 0].tolist()))
        n, m = self.grille_du_pan
        return {"fils": n, "long": m, "fente": [n // 2 - 1, 12], "grille": G.reshape(-1).round(2).tolist(), "rangs": len(hauts), "tours": len(tours), "surface": P.reshape(-1).round(1).tolist(),
                "os": [self.noms[k].replace(".", "") for k in os], "qui": [os.index(k) if v > 0 else 0 for k, v in zip(ordre.ravel(), w.ravel())], "poids": w.ravel().round(3).tolist()}

    def glisse_du_pan(self, G, long, bouts, la, toile):
        """Ce que souplesse.ts doit savoir pour que le pan repose sur le vrai pantalon, plis compris : autour de la cuisse, à quelle distance de son axe chaque bout doit rester,
        selon l'angle où il a glissé et la hauteur où il se trouve. En pixels et en degrés ; `h` descend le long de la cuisse, `angle` part du dehors et va vers l'avant."""
        a, b = (np.array(self.os["cuisse.G"][i], float) for i in (1, 2))
        u = M.unit(b - a)
        x = M.unit(np.array([1., 0, 0]) - u[0] * u)
        y = np.cross(u, x) * np.sign(np.cross(u, x)[1])
        surf = coudre.surface(*[(p["v"], p["f"]) for p in self.pieces if p["nom"] in ("Pantalon2", "Short2")])
        pas, T = 6, 90
        haut, bas = -48, 246
        H = (bas - haut) // pas + 1
        rayon = np.zeros((H, T))
        for i, j in np.ndindex(H, T):
            o, d = a + u * (haut + pas * i), np.cos(2 * np.pi * j / T) * x + np.sin(2 * np.pi * j / T) * y
            loin = 0.
            while loin < 110 and (t := surf.ray_cast(Vector(o + d * loin), Vector(d), 110 - loin))[0] is not None:
                loin += t[3] + .1
                rayon[i, j] = loin
        rayon = np.max([np.roll(rayon, k, 1) for k in (-1, 0, 1)], 0)
        cotes = lambda p: ((p - a) @ u, np.hypot((p - a) @ x, (p - a) @ y), np.arctan2((p - a) @ y, (p - a) @ x))
        tours, hauts = list(range(-70, 41, 10)), list(range(0, 201, 20))      # vers l'arrière, vers l'avant ; le long de la cuisse
        noeuds = []
        for e, (bout, p) in enumerate(zip(bouts, la)):
            h, r, angle = cotes(p)
            hh, rr, ang = cotes(G[np.abs(long - bout) < (14 if e == 0 else 24)])
            loin = [[round(float(max(0, np.percentile(rayon[np.clip((hh - h + v - haut) / pas, 0, H - 1).round().astype(int), ((ang + np.radians(t)) / 2 / np.pi * T).round().astype(int) % T] - (rr - r), 98) + 7)), 1) for v in hauts] for t in tours]
            noeuds.append({"p": p.round(2).tolist(), "h": round(float(h), 1), "angle": round(float(np.degrees(angle)), 1), "loin": loin})
        return {"a": a.round(2).tolist(), "b": b.round(2).tolist(), "tours": tours, "hauts": hauts, "noeuds": noeuds}

    def manchettes(self, modele, rang):
        """Un autre modèle à la place des blocs de son dossier, qui restent où ils sont."""
        import manchettes
        if modele == "sans":
            self.pieces = [q for q in self.pieces if not q["nom"].endswith(("Manchettes2", "_manchettes"))]
            return
        for nom, (v, f) in zip(("Manchettes2", "Dessin2_manchettes"), manchettes.MODELES[modele]()):
            q = next(p for p in self.pieces if p["nom"] == nom)
            q["v"], q["f"] = np.concatenate([v, v * (-1, 1, 1)]), [*map(tuple, f), *(tuple(i + len(v) for i in t[::-1]) for t in f)]
            q["W"] = np.zeros((len(q["v"]), len(self.noms)))
            main = .35 * degre((v - M.POIGNET) @ manchettes.AXE, -14, 6)          # le bord du bas suit un peu la main
            for c, ici in (("G", slice(None, len(v))), ("D", slice(len(v), None))):
                q["W"][ici, rang["avantbras." + c]], q["W"][ici, rang["main." + c]] = 1 - main, main
        if modele == "revers":                                                # une seule surface, comme le pull : sombre à l'intérieur (endroit retourné, voir une_seule_surface)
            q = next(p for p in self.pieces if p["nom"] == "Manchettes2")
            q["f"], q["envers"] = [tuple(t[::-1]) for t in q["f"]], ["OrangeOmbre"] * len(q["f"])

    def traits_du_maillot(self):
        """Un petit trait orange de chaque côté du ventre, juste au-dessus de la ceinture, posé sur le maillot."""
        v, f, P = self.peau
        a = np.radians(np.linspace(8, 47, 14))                                # du flanc vers le ventre
        grille = []
        for bord in (3, -3):
            for t in a:
                h = 531 + bord + 3 * (t - a[0]) / (a[-1] - a[0])
                d = np.array([np.cos(t), np.sin(t), 0])
                la, n, *_ = self.arbre.ray_cast(Vector(np.array([0, -8, h]) + d * 140), Vector(-d))
                grille.append(np.array(la) + d * .9)
        p, m = np.array(grille), len(a)
        quads = [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)]
        if np.cross(p[1] - p[0], p[m] - p[0]) @ p[0] < 0:
            quads = [q[::-1] for q in quads]
        tout = np.concatenate([p, p * (-1, 1, 1)])
        self.pieces.append(dict(nom="Dessin2_maillot", v=tout, f=quads + [tuple(i + 2 * m for i in q[::-1]) for q in quads], W=self.poids_de(dict(v=v, f=f, W=P), tout),
                                matiere="Orange", dessin=True, couche=0, meme=None, angle=32))

    def une_seule_surface(self, pieces):
        """Le pull est orange à l'envers du buste, sombre dans les manches ; les autres tissus n'ont qu'un envers. Sans deuxième couche, rien ne perce dans un pli."""
        for nom, couleur in ENVERS.items():
            pieces[nom]["envers"] = [couleur] * len(pieces[nom]["f"])
        pieces["Veste2"]["envers"] = ["CharbonOmbre" if m else "Orange" for m in self.manche_du_pull]
        self.pieces = [p for p in self.pieces if p["nom"] not in DOUBLURES]
        for nom in ("Veste2", "Brassards2", "Short2"):                        # Blender regarde ce repère dans un miroir : l'endroit s'y tourne dans l'autre sens
            pieces[nom]["f"] = [tuple(t[::-1]) for t in pieces[nom]["f"]]

    def brassards(self, pieces, rang):
        """Une bande enfilée sur la manche finie, sous l'aisselle : même largeur tout autour, toujours par-dessus, et elle plie avec le tissu qu'elle serre."""
        from veste import coeur
        pull, q, d = pieces["Veste2"], pieces["Brassards2"], pieces["Dessin2_brassards"]
        axe = M.COUDE - M.EPAULE_
        long = np.linalg.norm(axe)
        # la manche qu'il serre suit le bras d'un seul tenant
        depart = lambda a: .43 - .08 * np.sin(a)
        k, a = self.bras_de(pull["v"])[0], self.autour_du_bras(pull["v"])
        manche = degre(self.loin_du_buste(pull["f"], len(k)), .35, .8)
        tenu = (manche * degre(k - depart(a), -.24, -.04) * (1 - degre(k - depart(a), .34, .55)))[:, None]
        T = np.zeros_like(pull["W"])
        for c, s in (("G", 1), ("D", -1)):
            T[pull["v"][:, 0] * s > 0, rang["bras." + c]] = 1
        pull["W"] = pull["W"] * (1 - tenu) + T * tenu
        pese = manche * degre(k, .05, 1.1)                                     # ce qui tenait au bras tient à son os de manche : il descend quand le bras se lève
        for c in "GD":
            b, m = rang["bras." + c], rang["manche." + c]
            pull["W"][:, m] += pull["W"][:, b] * pese
            pull["W"][:, b] *= 1 - pese
            a, e = rang["avantbras." + c], rang["manchebout." + c]
            pull["W"][:, e] += pull["W"][:, a] * manche
            pull["W"][:, a] *= 1 - manche
        # dessous, il commence plus bas : c'est là que la manche quitte le buste
        seule = dict(v=pull["v"], f=[t for t, m in zip(pull["f"], self.manche_du_pull) if m], W=pull["W"])      # la manche sans le buste : bras baissé, le flanc est tout près
        v, f, dessus = coudre.enfiler((seule["v"], seule["f"]), (M.EPAULE_, M.COUDE), lambda a: long * depart(a), long * .36)
        q["v"], q["f"] = coudre.en_miroir(v, f)
        q["W"], q["angle"] = self.poids_de(seule, q["v"]), 60
        e = Etoffe(dessus)
        n = 11                                                                # une ligne menthe, et ses coeurs tout autour
        motifs = fusion(e.ruban([(i / 64, .3) for i in range(65)], 4.8, .9), *[e.motif(coeur(6.2), (i + .5) / n, .66, .9, 2.4) for i in range(n)])
        d["v"], d["f"] = coudre.en_miroir(*motifs[:2])
        d["W"] = self.poids_de(q, d["v"])

    @staticmethod
    def poids_de(q, p):
        """Les poids de la pièce `q`, là où elle passe le plus près de chaque point."""
        tri = np.array([t for f in q["f"] for t in ((f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1))])
        arbre = BVHTree.FromPolygons([Vector(x) for x in q["v"]], tri.tolist())
        W = np.zeros((len(p), q["W"].shape[1]))
        for i, x in enumerate(p):
            la, _, k, _ = arbre.find_nearest(Vector(x))
            a, b, c = q["v"][tri[k]]
            part = np.linalg.lstsq(np.stack([np.append(e, 200) for e in (a, b, c)], 1), np.append(la, 200), rcond=None)[0]
            W[i] = np.clip(part, 0, 1) @ q["W"][tri[k]]
        return W / np.maximum(W.sum(1, keepdims=True), 1e-9)

    def cacher_le_bras(self):
        """Sous la manche, son bras est un peu plus fin : un coude qui se plie ne perce pas le tissu. Il reprend son épaisseur avant l'ouverture."""
        v, f, P = self.peau
        k, loin = self.bras_de(v)
        cote = np.where(v[:, :1] < 0, -1, 1) * (1, 0, 0) + (0, 1, 1)
        q = v * cote
        axe = np.where(k[:, None] < 1, M.EPAULE_ + k[:, None] * (M.COUDE - M.EPAULE_), M.COUDE + (k[:, None] - 1) * (M.POIGNET - M.COUDE))
        part = .24 * degre(k, .3, .5) * (1 - degre(k, 1.15, 1.4)) * (np.abs(v[:, 0]) > np.where(v[:, 2] < 500, 140, 95))
        creux = 3.5 * degre(v[:, 2], 605, 640) * degre(v[:, 2], 728, 712) * degre(np.abs(v[:, 0]), 130, 110)      # sous le pull, le buste et l'épaule rentrent d'un rien : aucun point ne perce
        self.peau = (q + (axe - q) * part[:, None]) * cote - self.lisses(v, f) * creux[:, None], f, P

    def peindre(self):
        """La peau, découpée en couleurs, sans ce que les habits cachent toujours."""
        v, f, P = self.peau
        c = v[f].mean(1)
        x, d, h = np.abs(c[:, 0]), c[:, 1], c[:, 2]
        t = lambda a, b: (c * (1, 1, 1) * np.where(c[:, :1] < 0, (-1, 1, 1), 1) - a) @ (b - a) / ((b - a) @ (b - a))
        bras, avant, main = t(M.EPAULE_, M.COUDE), t(M.COUDE, M.POIGNET), t(M.POIGNET, M.POIGNET + M.LONG * 80)
        du_bras = (x > np.where(h < 500, 140, 95)) & (h < 720) & (h > 300) & (x > 95 + .35 * np.maximum(0, h - 640))
        ton = np.full(len(f), "Charbon", object)
        ton[h > 736] = "PeauBrune"

        def sous(rang):                                                       # sous ce tour du cou (modele.COU) : la couleur change le long d'une boucle, sans escalier
            _, ys, fd, fy, bd, by = M.COU[rang]
            return h < np.interp(d, [bd - M.CD, (fd + bd) / 2 - M.CD, fd - M.CD], M.SOL - np.array([by, ys, fy]))
        ton[(h > 736) & (x < 60) & sous(2)] = "PeauBruneCou"
        ton[(h > 620) & sous(1)] = "Nuit"
        ton[~du_bras & (h < 700)] = "Nuit"                                    # sous le pull, un seul maillot, du même noir : du cou à la ceinture et aux poignets
        ton[du_bras & (main < .06)] = "Nuit"
        ton[(h < 470) & ~du_bras] = "PeauBrune"
        # Il ne manque que ce qu'aucune ouverture ne montre : sous le short, et dans les chaussures.
        garde = ~(~du_bras & (h < 484) & (h > 436)) & ~(h < 128)
        self.tons = ton, garde

    def toutes(self):
        """Ce qui se voit : (nom, sommets, facettes, poids, matière, dessin)."""
        v, f, P = self.peau
        ton, garde = self.tons
        for m in dict.fromkeys(ton):
            ici = f[garde & (ton == m)]
            if len(ici):
                qui, ou = np.unique(ici, return_inverse=True)
                yield "Peau_" + m, v[qui], [tuple(t) for t in ou.reshape(-1, 4)], P[qui], m, False
        for q in self.pieces:
            yield q["nom"], q["v"], q["f"], q["W"], q["matiere"], q["dessin"]

    def corps(self):
        """Le squelette de calcul des animations, avec tous ses os."""
        monde = lambda p: np.array([p[0], -p[1], p[2]], float)
        c = S.corps_anime()
        pts, poids = [], []
        for nom, v, f, W, m, dessin in self.toutes():
            if not dessin:
                pts.append((v * (1, -1, 1))[::9])
                poids.append(W[::9])
        W = np.concatenate(poids)
        larges = np.concatenate([q["v"] for q in self.pieces if q["nom"] in ("Pantalon2", "Pans2", "Ceinture2")]) * (1, -1, 1)
        return mains_dehors(type(c))({n: (p, monde(a), monde(b)) for n, (p, a, b) in self.os.items()}, np.concatenate(pts), {n: W[:, i] for i, n in enumerate(self.noms) if W[:, i].any()}, larges)


def mains_dehors(Base):
    """Ses gestes sont faits pour une taille mince, et son pantalon est large : une main qui y entrerait s'en écarte, le bras s'ouvre depuis l'épaule."""
    HAUTEURS, TOURS, AU_PLUS = 14, 24, 12                                     # découpage autour de la cuisse, et de combien un bras s'ouvre au plus, en degrés

    class Corps(Base):
        def __init__(self, os_, points, poids, larges):
            super().__init__(os_, points, poids)
            self.large = {}
            for c, s in (("G", 1), ("D", -1)):
                _, a, b = os_["cuisse." + c]
                t, ang, r = self.autour(larges[larges[:, 0] * s > 0], a, np.eye(3), b - a, s)
                g = np.zeros((HAUTEURS, TOURS))
                np.maximum.at(g, (np.clip((t + .4) / 1.6 * HAUTEURS, 0, HAUTEURS - 1).astype(int), (ang / 2 / np.pi * TOURS).astype(int) % TOURS), r * (np.abs(t - .4) < .8))
                for _ in range(2):                                            # sans marche d'une case à l'autre
                    g = np.maximum(g, (np.roll(g, 1, 1) + 2 * g + np.roll(g, -1, 1)) / 4)
                    g[1:-1] = np.maximum(g[1:-1], (g[:-2] + 2 * g[1:-1] + g[2:]) / 4)
                self.large[c] = g

        @staticmethod
        def autour(p, a, R, axe, s):
            """Où sont ces points autour de la cuisse : le long d'elle (0 : la hanche, 1 : le genou), de quel côté (0 : dehors) et à quelle distance."""
            q = (p - a) @ R
            u = axe / np.linalg.norm(axe)
            t = q @ u
            x = np.array([s, 0, 0]) - s * u[0] * u
            x /= np.linalg.norm(x)
            y = np.cross(u, x)
            return t / np.linalg.norm(axe), np.arctan2(q @ y, q @ x) % (2 * np.pi), np.hypot(q @ x, q @ y)

        def ouvrir(self, L, base, R, c, s, angle):
            e = "epaule." + c
            L["bras." + c] = R[e].T @ R["torse"] @ animations.ry(-s * angle) @ R["torse"].T @ R["bras." + c]

        def poser(self, P):
            L, base = super().poser(P)
            for c, s in (("G", 1), ("D", -1)):
                if P.get("ouvre" + c, 0) > .01:
                    self.ouvrir(L, base, self.monde(L, base)[0], c, s, P["ouvre" + c])
            return L, base

        def a_ouvrir(self, P):
            """De combien chaque bras doit s'ouvrir dans cette pose pour que sa main sorte du pantalon."""
            L, base = super().poser(P)
            ouverts = {}
            for c, s in (("G", 1), ("D", -1)):
                ouvert = 0
                for _ in range(5):
                    R, T = self.monde(L, base)
                    m = "main." + c
                    long = R[m] @ self.dir[m]
                    p = np.stack([T[m] - 26 * long, T[m] + 8 * long, T[m] + 34 * long, T[m] + 62 * long])
                    _, a, b = self.os["cuisse." + c]
                    t, ang, r = self.autour(p, T["cuisse." + c], R["cuisse." + c], b - a, s)
                    i, j = (t + .4) / 1.6 * HAUTEURS - .5, ang / 2 / np.pi * TOURS - .5
                    i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int)
                    lu = sum(self.large[c][np.clip(i0 + di, 0, HAUTEURS - 1), (j0 + dj) % TOURS] * np.abs(1 - di - (i - i0)) * np.abs(1 - dj - (j - j0)) for di in (0, 1) for dj in (0, 1))
                    bord = np.clip((t + .4) / .1, 0, 1) * np.clip((1.2 - t) / .1, 0, 1) * np.clip(np.cos(ang) * 2 + .6, 0, 1)      # du côté dehors seulement
                    entre = float(((lu + [18, 19, 18, 16] - r) * bord).max())
                    if entre < .5 or ouvert >= AU_PLUS:
                        break
                    angle = min(np.degrees(entre / np.linalg.norm(T[m] - T["bras." + c])), AU_PLUS - ouvert)
                    ouvert += angle
                    self.ouvrir(L, base, R, c, s, angle)
                ouverts[c] = ouvert
            return ouverts

        def doucement(self, clip):
            """Le même geste, les bras ouverts juste ce qu'il faut : ils s'ouvrent avant d'en avoir besoin et se referment après, sans à-coup."""
            fn, duree, boucle, vitesse = clip
            n = max(2, round(duree * animations.IPS))
            faut = np.array([list(self.a_ouvrir(fn(i / n)).values()) for i in range(n + (0 if boucle else 1))])
            if not faut.any():
                return clip
            mode = "wrap" if boucle else "nearest"
            courbe = gaussian_filter1d(maximum_filter1d(faut, 11, axis=0, mode=mode), 3, axis=0, mode=mode)

            def ouvert(u):
                x = u * n
                i = int(np.floor(x))
                lu = lambda k: courbe[k % n if boucle else min(max(k, 0), len(courbe) - 1)]
                g, d = lu(i) + (x - i) * (lu(i + 1) - lu(i))
                return fn(u) | {"ouvreG": g, "ouvreD": d}
            return ouvert, duree, boucle, vitesse

    return Corps
