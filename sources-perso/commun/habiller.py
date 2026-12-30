"""Habille le corps commun avec les affaires d'un perso déjà fait : ses pièces sont celles de son dossier, ramenées de l'ancien squelette au nouveau, puis ajustées à la peau.

Ce qui collait au corps (tête, cou, maillot, manches fines, gants, cuisses) n'est plus une pièce : c'est la peau commune, peinte. Le reste garde sa forme, ses couleurs et ses os souples.
`Habille()` prépare tout ; `construire_habille.py` en fait un .glb.
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / "deuxieme")]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import construire_perso as commun  # noqa: E402
import modele as M  # noqa: E402
import squelette as S  # noqa: E402
from outils import degre  # noqa: E402

PEINTES = ("Tete2", "Cou2", "Oreilles2", "Cuisses2", "Mains2", "Sous_manches2", "Maillot2", "Col_maillot2", "Dessin2_maillot")       # la peau commune les remplace
SERREES = ("Short2",)              # au plus près du corps : il plie comme lui
TETE = ("tete", "macaron", "flamme", "arriere", "cote", "frange")
LIBRES = ("ourlet", "macaron", "flamme", "pan", "cloche", "lien", "arriere", "cote", "frange", "toile", "bas")


def en_corps(p):
    return (np.asarray(p, float) - (M.CX, M.CD, M.SOL)) * (1, 1, -1)


def aligner(a, b):
    a, b = M.unit(a), M.unit(b)
    v, c = np.cross(a, b), a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


class Habille:
    def __init__(self):
        self.pieces, anciens = self.d_avant()
        v, f, self.noms_peau, W = S.peau()
        nouveaux = S.os_du_corps()
        self.anciens = anciens
        self.cartes(anciens, nouveaux)
        self.os = nouveaux | {n: (p, self.porter(n, a), self.porter(n, b)) for n, (p, a, b) in anciens.items() if n.startswith(LIBRES)}
        self.noms = [n for n in self.os if n != "racine"]
        rang = {n: i for i, n in enumerate(self.noms)}
        P = np.zeros((len(v), len(self.noms)))
        P[:, [rang[n] for n in self.noms_peau]] = W
        self.peau = v, np.asarray(f), P
        self.arbre = BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, q)) for q in f])
        self.normales = self.lisses(v, f)
        for q in self.pieces:
            self.ajuster(q, rang)
        self.peindre()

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
        for i, q in enumerate(D.PIECES):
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
        if q["nom"] in SERREES:
            self.plier_comme_lui(q, Wp, rang)

    def plier_comme_lui(self, q, Wp, rang):
        libre = np.array([n.startswith(LIBRES) for n in self.noms])
        souple = q["W"][:, libre].sum(1, keepdims=True)
        W = q["W"] * libre + Wp * (1 - souple)
        # d'un point à l'autre, le plus proche de la peau peut sauter : on étale
        a = np.unique(np.sort(np.array([(x, y) for f in q["f"] for x, y in zip(f, f[1:] + f[:1])]), 1), axis=0)
        val = np.maximum(np.bincount(a.ravel(), minlength=len(W)), 1)[:, None]
        for _ in range(6):
            T = np.zeros_like(W)
            np.add.at(T, a[:, 0], W[a[:, 1]])
            np.add.at(T, a[:, 1], W[a[:, 0]])
            W = W * .4 + T / val * .6
        q["W"] = W

    def cachee(self, c, ou):
        """Les carreaux de peau d'où l'on ne voit dehors dans aucune direction. Leurs voisins aussi doivent l'être : au bord d'un habit, la peau continue dessous."""
        v, f, _ = self.peau
        pts, tri, n = [], [], 0
        for q in self.pieces:
            if not q["dessin"]:
                pts.append(q["v"])
                tri += [tuple(i + n for i in t) for t in q["f"]]
                n += len(q["v"])
        habits = BVHTree.FromPolygons([Vector(p) for p in np.concatenate(pts)], tri)
        k = np.arange(48) + .5
        a, z = np.pi * (1 + 5 ** .5) * k, 1 - 2 * k / 48
        dirs = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], -1)
        nor = self.normales[f].mean(1)
        r = np.zeros(len(f), bool)
        for i in np.nonzero(ou)[0]:
            o = Vector(c[i] + nor[i] * .3)
            r[i] = all(habits.ray_cast(o, Vector(d))[0] is not None for d in dirs[dirs @ nor[i] > .12])
        libre = np.zeros(len(v), bool)
        libre[f[~r & ou]] = True
        return r & ~libre[f].any(1)

    def peindre(self):
        """La peau, découpée en couleurs, sans ce que les habits cachent toujours."""
        v, f, P = self.peau
        c = v[f].mean(1)
        x, d, h = np.abs(c[:, 0]), c[:, 1], c[:, 2]
        t = lambda a, b: (c * (1, 1, 1) * np.where(c[:, :1] < 0, (-1, 1, 1), 1) - a) @ (b - a) / ((b - a) @ (b - a))
        bras, avant, main = t(M.EPAULE_, M.COUDE), t(M.COUDE, M.POIGNET), t(M.POIGNET, M.POIGNET + M.LONG * 80)
        du_bras = (x > 95) & (h < 720) & (h > 300) & (x > 95 + .35 * np.maximum(0, h - 640))
        ton = np.full(len(f), "Charbon", object)
        ton[h > 736] = "PeauBrune"
        cou = (h > 736) & (x < 30) & (d < 34) & (h < 775 + .0 * d) & (np.hypot(x, d + 2) < 31)
        ton[cou] = "PeauBruneCou"
        ton[(h > 700) & (h <= 742) & (x < 40)] = "Nuit"
        ton[du_bras & (main < .06)] = "Nuit"
        ton[(h < 470) & ~du_bras] = "PeauBrune"
        garde = ~((h > 640) & (h < 722) & ~du_bras & (x > 34) | (h > 640) & (h < 712) & ~du_bras)
        garde &= ~(du_bras & (bras < .5))
        garde &= ~(~du_bras & (h < 500) & (h > 432))                          # sous le short
        garde &= ~(self.cachee(c, (h < 430) & ~du_bras & garde))             # au fond du pantalon
        garde &= ~(~du_bras & (h < 262))                                      # passé le genou, le pantalon et les chaussures cachent tout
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
        return type(c)({n: (p, monde(a), monde(b)) for n, (p, a, b) in self.os.items()}, np.concatenate(pts), {n: W[:, i] for i, n in enumerate(self.noms) if W[:, i].any()})
