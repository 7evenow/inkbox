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
import animations  # noqa: E402
import construire_perso as commun  # noqa: E402
import coudre  # noqa: E402
import modele as M  # noqa: E402
import squelette as S  # noqa: E402
from formes import Etoffe  # noqa: E402
from outils import degre, fusion  # noqa: E402
from scipy.ndimage import gaussian_filter1d, maximum_filter1d  # noqa: E402

PEINTES = ("Tete2", "Cou2", "Oreilles2", "Cuisses2", "Mains2", "Sous_manches2", "Maillot2", "Col_maillot2", "Dessin2_maillot")       # la peau commune les remplace
SERREES = ("Short2", "Ceinture2")              # au plus près du corps : il plie comme lui
TETE = ("tete", "macaron", "flamme", "arriere", "cote", "frange")
DEUX_FACES = {"Dedans_col2": "Col2", "Dedans_pantalon2": "Pantalon2", "Dedans_tiges2": "Tiges2"}      # l'envers d'un tissu, et son endroit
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
        self.serrer_la_taille()
        self.pull(rang)
        par_nom = {q["nom"]: q for q in self.pieces}
        for q in self.pieces:
            if q["nom"] in SERREES:
                self.plier_comme_lui(q, self.sur_la_peau(q["v"])[3], rang)
        self.brassards(par_nom, rang)
        for debut, tenu in (("Dessin2_short", "Short2"), ("Dessin2_ceinture", "Ceinture2"), ("Rivets2", "Ceinture2")):
            for q in self.pieces:                                             # une couture, un motif plie avec l'étoffe qui le porte
                if q["nom"].startswith(debut):
                    q["W"] = self.poids_de(par_nom[tenu], q["v"])
        for envers, endroit in DEUX_FACES.items():
            self.retourner(par_nom[envers], par_nom[endroit])
        self.envers_du_pull(par_nom)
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
        # le brassard cache la couture de l'ancienne manche : il en donne la forme, un peu en dedans
        b = par_nom["Brassards2"]
        dedans = b["v"] - coudre.normales(b["v"], b["f"]) * 2.5
        cible = coudre.surface(*[(q["v"], q["f"]) for q in anciens], (dedans, b["f"]))
        ourlet = coudre.ligne_de_bord(anciens[0]["v"], anciens[0]["f"], lambda p: p[2] < 625 and abs(p[0]) < 115)
        manches = coudre.ligne_de_bord(anciens[1]["v"], anciens[1]["f"], lambda p: p[2] < 600)
        q = coudre.tailler(v, f, P, pris, cible, ourlets=(ourlet, manches))
        p, W = q["v"], q["W"]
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
        veste = anciens[0]
        ancienne = coudre.surface(*[(a["v"], a["f"]) for a in anciens])
        for d in self.pieces:
            if d["nom"].startswith(("Dessin2_veste", "Dessin2_bandes")):
                coudre.reposer(d, ancienne, p, q["f"])
                d["W"] = self.poids_de(q, d["v"])
        self.pieces = [a for a in self.pieces if a["nom"] not in ("Cloches2",)]
        self.manche_du_pull = du_bras[pris]
        veste.update(nom="Veste2", v=p, f=q["f"], W=W, angle=70)

    def envers_du_pull(self, pieces):
        """Une seule surface : orange à l'envers du buste, sombre dans les manches. Sans deuxième couche, rien ne perce dans un pli."""
        q = pieces["Veste2"]
        q["envers"] = ["CharbonOmbre" if m else "Orange" for m in self.manche_du_pull]
        self.pieces = [p for p in self.pieces if p["nom"] not in ("Doublure2", "Dedans_cloches2")]
        for nom in ("Veste2", "Brassards2"):                                  # Blender regarde ce repère dans un miroir : l'endroit s'y tourne dans l'autre sens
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
        manche = np.zeros(len(k), bool)
        manche[np.unique(np.array(pull["f"])[self.manche_du_pull])] = True
        tenu = (manche * degre(k - depart(a), -.24, -.04) * (1 - degre(k - depart(a), .34, .55)))[:, None]
        T = np.zeros_like(pull["W"])
        for c, s in (("G", 1), ("D", -1)):
            T[pull["v"][:, 0] * s > 0, rang["bras." + c]] = 1
        pull["W"] = pull["W"] * (1 - tenu) + T * tenu
        # dessous, il commence plus bas : c'est là que la manche quitte le buste
        v, f, dessus = coudre.enfiler((pull["v"], pull["f"]), (M.EPAULE_, M.COUDE), lambda a: long * depart(a), long * .36)
        q["v"], q["f"] = coudre.en_miroir(v, f)
        q["W"], q["angle"] = self.poids_de(pull, q["v"]), 60
        e = Etoffe(dessus)
        n = 11                                                                # une ligne menthe, et ses coeurs tout autour
        motifs = fusion(e.ruban([(i / 64, .3) for i in range(65)], 4.8, .9), *[e.motif(coeur(6.2), (i + .5) / n, .66, .9, 2.4) for i in range(n)])
        d["v"], d["f"] = coudre.en_miroir(*motifs[:2])
        d["W"] = self.poids_de(q, d["v"])

    @staticmethod
    def retourner(envers, endroit):
        """L'envers d'un tissu devient l'endroit lui-même, vu de l'autre côté : les mêmes points et les mêmes poids, à un cheveu dedans. L'un ne peut plus traverser l'autre."""
        v, f = endroit["v"], endroit["f"]
        tri = [t for q in envers["f"] for t in ((q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1))]
        arbre = BVHTree.FromPolygons([Vector(x) for x in envers["v"]], tri)
        bas, haut = envers["v"][:, 2].min() - 3, envers["v"][:, 2].max() + 3
        pris, vers = [], []
        for t in f:
            c = v[list(t)].mean(0)
            if bas <= c[2] <= haut:
                la, _, _, loin = arbre.find_nearest(Vector(c))
                if loin < 20:
                    pris.append(t)
                    vers.append(np.array(la) - c)
        n = np.zeros_like(v)
        faces = np.array([np.cross(v[t[1]] - v[t[0]], v[t[2]] - v[t[0]]) for t in pris])
        for t, m in zip(pris, faces):
            n[list(t)] += m
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        dedans = np.sign((faces * np.array(vers)).sum())
        qui, ou = np.unique(np.concatenate([np.array(t) for t in pris]), return_inverse=True)
        plat, k = [], 0
        for t in pris:
            plat.append(tuple(int(i) for i in ou[k:k + len(t)][::-1]))
            k += len(t)
        envers.update(v=v[qui] + 1.2 * dedans * n[qui], f=plat, W=endroit["W"][qui].copy(), angle=endroit["angle"])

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
        return W / W.sum(1, keepdims=True)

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

        def sous(rang):                                                       # sous ce tour du cou (modele.COU) : la couleur change le long d'une boucle, sans escalier
            _, ys, fd, fy, bd, by = M.COU[rang]
            return h < np.interp(d, [bd - M.CD, (fd + bd) / 2 - M.CD, fd - M.CD], M.SOL - np.array([by, ys, fy]))
        ton[(h > 736) & (x < 60) & sous(2)] = "PeauBruneCou"
        ton[(h > 620) & sous(1)] = "Nuit"                                     # tout ce que le col et le bas de la veste laissent voir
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
                    entre = float(((lu + [16, 16, 13, 9] - r) * bord).max())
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
