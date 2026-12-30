"""Le squelette du corps commun, et ce que chaque os tient de peau.

Les os sont ceux de tous les persos, à la même place : les animations déjà faites marchent telles quelles. Ce qui est neuf : chaque doigt a ses trois os et le pouce aussi, au lieu d'un seul bloc.
Neufs aussi : les os d'aide (`AIDES`), à mi-chemin d'une articulation. Ils tournent toujours de la moitié de ce que fait l'os d'après, et ce n'est jamais une animation qui les tient :
un genou, un coude, une hanche ou une épaule pliés à fond gardent leur épaisseur au lieu de s'écraser.
Les poids se donnent boucle par boucle sur la cage (modele.py), puis le lissage les répartit comme il répartit la peau.
"""
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]
import construire_perso as commun  # noqa: E402
import modele as M  # noqa: E402
from outils import degre  # noqa: E402

DOIGTS = tuple(M.DOIGTS)
TENUS = ("bassin", "dos", "torse", "cou", "tete", "epaule", "bras", "deltoide", "avantbras", "main", "cuisse", "mollet", "pied", "pointe")


# nom -> l'os dont il fait la moitié du chemin. Il est à la même place, et a le même parent.
AIDES = {"hanche": "cuisse", "genou": "mollet", "coude": "avantbras", "boule": "bras"}


def os_du_corps():
    """nom -> (parent, tête, queue), en X, D, H."""
    corps = lambda p: tuple((np.asarray(p, float) - (M.CX, M.CD, M.SOL)) * (1, 1, -1))
    r = {n: (parent, corps(a), corps(b)) for n, (parent, a, b) in commun.OS.items() if n == "racine" or n.split(".")[0] in TENUS}
    for c, s in (("G", 1), ("D", -1)):
        cote = lambda p: tuple(np.asarray(p) * (s, 1, 1))
        for nom in DOIGTS:
            pts = [cote(M.main(*M.axe_du_doigt(nom, l))) for l in M.DOIGTS[nom][3]]
            for i in range(3):
                r[f"{nom}{i + 1}.{c}"] = (f"{nom}{i}.{c}" if i else f"main.{c}", pts[i], pts[i + 1])
        racine, sens = np.array(M.POUCE["racine"], float), M.unit(M.POUCE["vers"])
        pts = [cote(M.main(*(racine + sens * t))) for t in (0, *M.POUCE["jointures"], M.POUCE["bout"])]
        for i in range(3):
            r[f"pouce{i + 1}.{c}"] = (f"pouce{i}.{c}" if i else f"main.{c}", pts[i], pts[i + 1])
        for nom, de in AIDES.items():
            r[f"{nom}.{c}"] = r[f"{de}.{c}"]
    return r


def _partage(*parts):
    """Des parts prises l'une après l'autre sur ce qui reste : (os, part), …, os du reste."""
    w, reste = {}, 1.
    for nom, q in parts[:-1]:
        w[nom] = w.get(nom, 0) + reste * float(q)
        reste *= 1 - float(q)
    w[parts[-1]] = w.get(parts[-1], 0) + reste
    return w


# À quel point chaque boucle suit l'os d'après
COUDE = {("bras", 2): .02, ("bras", 3): .12, ("bras", 4): .32, ("bras", 5): .5, ("avantbras", 0): .7, ("avantbras", 1): .92}
GENOU = {2: .02, 3: .1, 4: .3, 5: .43, 6: .57, 7: .74, 8: .93}
RACINE = {0: ((.40, .56), (.72, .10)), 1: ((.08, .77), (.42, .14)), 2: ((.0, .60), (.14, .12)), 3: ((.0, .25), (0, 0)), 4: ((.0, .06), (0, 0))}         # (torse, clavicule), dessus puis dessous ; le reste au bras


def poids_d_un_sommet(p, qui):
    partie, n, k, c = qui
    x, d, h = abs(p[0]), p[1], p[2]
    c = c or "G"
    o = lambda nom: f"{nom}.{c}"
    if partie in ("tete", "oreille"):
        return {"tete": 1}
    if partie == "cou":
        haut = degre(h, 742, 772) if n < 3 else .72 + .28 * degre(d, -10, 20)
        return _partage(("tete", haut), ("cou", degre(h, 706, 734)), "torse")
    if (partie in ("tronc", "fourche") and h < 480) or (partie == "jambe" and n <= 2):
        # la hanche : la cuisse prend peu à peu, plus vite dehors et devant ; l'entrejambe reste au bassin
        derriere = degre(d, 10, -40)
        q = degre(h, 446 + 22 * derriere, 352 - 14 * derriere) * degre(x, 0, 30)
        w = _partage((o("cuisse"), q), ("dos", degre(h, 455, 520)), "bassin")
        return w
    if partie in ("jambe", "pied"):
        if partie == "jambe":
            t, cheville = GENOU.get(n, 1), {11: .05, 12: .22}.get(n, 0)
        else:
            t, cheville = 1, {0: .55, 1: .86}.get(n, 1)
        w = _partage((o("mollet"), t), o("cuisse"))
        m = w.pop(o("mollet"), 0)
        bout = degre(d, 50, 86) if partie == "pied" else 0
        return w | {o("mollet"): m * (1 - cheville), o("pied"): m * cheville * (1 - bout), o("pointe"): m * cheville * bout}
    if partie == "racine" or (partie == "tronc" and x > 52 and h > 636 and 4 <= k <= 8 and 8 <= n <= 11):
        n = n if partie == "racine" else 0
        haut = max(np.clip((h - 645) / 66, 0, 1), .75 * degre(d, -20, 8))        # dessus et devant, la peau se tasse quand le bras se lève : elle le suit de plus loin
        (t1, e1), (t0, e0) = RACINE[n]
        t, e = t0 + (t1 - t0) * haut, e0 + (e1 - e0) * haut
        b = 1 - t - e
        return {"torse": t, o("epaule"): e, o("deltoide"): b}
    if partie == "tronc":
        e = .55 * degre(x, 24, 62) * degre(h, 640, 712)
        dos = degre(h, 462, 522)
        torse = degre(h, 536, 610)
        w = _partage(("cou", .6 * degre(h, 712, 738)), (o("epaule"), e), ("torse", torse), ("dos", dos), "bassin")
        return w
    if partie in ("bras", "avantbras"):
        q = COUDE.get((partie, n), 0 if partie == "bras" else 1)
        haut = 1 - degre(M.BRAS[n][0], .2, .75) if partie == "bras" else 0
        poignet = {4: .02, 5: .14}.get(n, 0) if partie == "avantbras" else 0
        e = 0
        if partie == "bras" and n < 2:
            e = RACINE[n + 3][0][1] * max(0, np.cos(M.AUTOUR[k]), .7 * np.cos(M.AUTOUR[k] + np.pi / 2))
        return {o("epaule"): e, o("deltoide"): (1 - q - e) * haut, o("bras"): (1 - q - e) * (1 - haut), o("avantbras"): q * (1 - poignet), o("main"): q * poignet}
    if partie == "paume":
        if n <= 1:
            q = (.55, .92)[n]
            return {o("avantbras"): 1 - q, o("main"): q}
        w = {}
        if n in (2, 3):                              # la base du pouce : la chair de la paume le suit un peu
            pouce = {13: .42, 12: .34, 11: .12, 0: .26, 1: .08}.get(k, 0) * (1 if n == 2 else .8)
            w = {o("pouce1"): pouce, o("main"): 1 - pouce}
            if n == 3:
                return w
        if n >= 4:                                   # les jointures : chaque doigt prend son carreau, deux voisins partagent leur bord
            t = {4: .42, 5: .86}[n]
            col = k if k < 7 else 13 - k
            i = min(2, col // 2)
            voisins = [i] if col % 2 or col in (0, 6) else [col // 2 - 1, col // 2]
            t *= 1 if len(voisins) == 1 else .82
            return {o(DOIGTS[v] + "1"): t / len(voisins) for v in voisins} | {o("main"): 1 - t}
        return w or {o("main"): 1}
    if partie == "pouce":
        a, b = {0: 0, 1: .3, 2: .85}.get(n, 1), {3: .2, 4: .8}.get(n, 0 if n < 3 else 1)
        tient = .74 if n == 0 else 1
        return {o("main"): 1 - tient, o("pouce1"): tient * (1 - a), o("pouce2"): tient * a * (1 - b), o("pouce3"): tient * a * b}
    if partie in DOIGTS:
        a, b = {0: 0, 1: .2, 2: .8}.get(n, 1), {3: .2, 4: .8}.get(n, 0 if n < 3 else 1)
        return {o(partie + "1"): 1 - a, o(partie + "2"): a * (1 - b), o(partie + "3"): a * b}
    raise ValueError(qui)


def fondre(W, f, zone, tours, force=.5):
    """Étale les poids de proche en proche, là où deux parties du corps se rejoignent."""
    n = len(W)
    aretes = np.unique(np.sort(np.stack([f, np.roll(f, -1, 1)], -1).reshape(-1, 2), 1), axis=0)
    val = np.zeros(n)
    for k in (0, 1):
        np.add.at(val, aretes[:, k], 1)
    for _ in range(tours):
        S = np.zeros_like(W)
        np.add.at(S, aretes[:, 0], W[aretes[:, 1]])
        np.add.at(S, aretes[:, 1], W[aretes[:, 0]])
        W = W + (S / val[:, None] - W) * (force * zone)[:, None]
    return W


def aider(W, rang, tendue):
    """La part qui revient aux os d'aide : à mi-chemin entre deux os, c'est l'aide qui porte tout. `tendue` : là où la peau se tend d'un os à l'autre au lieu de s'arrondir (l'aisselle, l'entrejambe), l'aide porte moins."""
    W = W.copy()
    for c in "GD":
        for aide, suite in (("boule", ("deltoide", "bras", "coude", "avantbras", "main")), ("coude", ("avantbras", "main")), ("hanche", ("cuisse", "genou", "mollet", "pied", "pointe")), ("genou", ("mollet", "pied", "pointe"))):
            apres = np.zeros(W.shape[1], bool)
            apres[[rang[f"{n}.{c}"] for n in suite]] = True
            if aide in ("boule", "coude"):
                apres[[i for n, i in rang.items() if n.endswith("." + c) and n[:-3] in (*DOIGTS, "pouce")]] = True
            t = W[:, apres].sum(1)
            q = (1 - np.abs(2 * t - 1)) * (1 - .75 * tendue if aide in ("boule", "hanche") else 1)
            ici = (t > 1e-6) & (t < 1 - 1e-6)
            k = np.where(ici, (t - q / 2) / np.maximum(t, 1e-9), 1), np.where(ici, (1 - t - q / 2) / np.maximum(1 - t, 1e-9), 1)
            W = W * np.where(apres, k[0][:, None], k[1][:, None])
            W[:, rang[f"{aide}.{c}"]] += np.where(ici, q, 0)
    return W


def peau():
    """La peau et ses poids : (sommets, carreaux, noms des os, poids), quatre os par sommet au plus."""
    v, f, cage_f, qui = M.corps()
    but, _, _ = M.cage()
    noms = [n for n in os_du_corps() if n != "racine"]
    rang = {n: i for i, n in enumerate(noms)}
    W = np.zeros((len(but), len(noms)))
    for i, (p, q) in enumerate(zip(but, qui)):
        for nom, w in poids_d_un_sommet(p, q).items():
            W[i, rang[nom]] += w
    g = np.asarray(cage_f)
    epaules = np.array([q[0] == "racine" or (q[0] == "tronc" and q[1] >= 6) or (q[0] == "bras" and q[1] == 0) for q in qui], float)
    hanches = np.array([(q[0] == "tronc" and q[1] <= 4) or q[0] == "fourche" or (q[0] == "jambe" and q[1] <= 2) for q in qui], float)
    W = fondre(W, g, np.maximum(epaules, hanches), 2)
    dessous = [q[0] in ("racine", "tronc") and p[2] > 600 and degre(p[2], 700, 650) or q[0] in ("tronc", "fourche", "jambe") and p[2] < 480 and degre(abs(p[0]), 34, 6) for p, q in zip(but, qui)]
    W = M.lisser(np.c_[W, np.array(dessous, float)], cage_f)[0]
    W = aider(W[:, :-1], rang, W[:, -1])
    # les deux côtés se touchent au milieu : on garde les quatre os qui comptent
    ordre = np.argsort(-W, 1)
    W[np.arange(len(W))[:, None], ordre[:, 4:]] = 0
    W[W < .012] = 0
    return v, np.asarray(f), noms, W / W.sum(1, keepdims=True)


# ------------------------------------------------------------------ poser
def tourner_autour(axe, a):
    axe = np.asarray(axe, float) / np.linalg.norm(axe)
    a = np.radians(a)
    K = np.array([[0, -axe[2], axe[1]], [axe[2], 0, -axe[0]], [-axe[1], axe[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


# Une main se dit doigt par doigt : (plié à la jointure, au milieu, au bout, écarté vers le pouce). Le pouce, lui, dit où vont ses trois os : (vers le bout de la main, vers le côté du pouce, vers le dos de la main).
_REPLIE = ((0.18, 0.33, -0.93), (0.62, -0.43, -0.65), (0.68, -0.73, 0.06))
MAINS = {
    "naturelle": dict(index=(12, 18, 10, 0), majeur=(16, 22, 12, 0), petit=(22, 26, 14, 0), pouce=((.74, .54, -.40), (.86, .30, -.40), (.90, .12, -.42))),
    "ouverte": dict(index=(-8, 0, 0, 13), majeur=(-10, 0, 0, 0), petit=(-8, 0, 0, -15), pouce=((.55, .82, -.15), (.60, .80, 0), (.66, .75, .05))),
    "plate": dict(index=(-2, -3, -3, -3), majeur=(-2, -3, -3, 0), petit=(-2, -3, -3, 4), pouce=((.80, .52, -.30), (.95, .28, -.14), (.99, .10, -.08))),
    "poing": dict(index=(82, 98, 62, -2), majeur=(84, 98, 62, 0), petit=(86, 98, 60, 2), pouce=_REPLIE),
    "pointe": dict(index=(-2, 4, 2, 0), majeur=(82, 98, 62, 0), petit=(86, 98, 60, 2), pouce=((0.53, 0.37, -0.76), (0.5, -0.45, -0.74), (0.26, -0.95, -0.2))),
    "griffe": dict(index=(-14, 62, 44, 11), majeur=(-16, 62, 44, 0), petit=(-12, 62, 44, -13), pouce=((.60, .66, -.46), (.78, .30, -.55), (.82, -.12, -.56))),
    "prise": dict(index=(48, 52, 30, 1), majeur=(52, 54, 30, 0), petit=(56, 54, 30, -1), pouce=((.64, .46, -.62), (.55, .05, -.83), (.55, -.42, -.72))),
    "victoire": dict(index=(-4, 2, 0, 13), majeur=(-4, 2, 0, -9), petit=(84, 98, 60, 0), pouce=((0.91, -0.03, -0.41), (0.35, -0.37, -0.86), (-0.53, -0.75, -0.39))),
    "pouce leve": dict(index=(82, 98, 62, -2), majeur=(84, 98, 62, 0), petit=(86, 98, 60, 2), pouce=((.42, .90, -.10), (.10, 1, .02), (-.08, 1, .08))),
}


def main_posee(nom, c):
    """Les rotations des os d'une main, dans le repère des animations (X à gauche, -Y devant, Z en haut)."""
    s = 1 if c == "G" else -1
    monde = lambda v: np.array([s * v[0], -v[1], v[2]])
    long_, pouce_, dos = monde(M.LONG), monde(M.VERS_LE_POUCE), monde(M.DOS_DE_LA_MAIN)
    H = MAINS[nom] if isinstance(nom, str) else nom
    vers = lambda a, b: np.cross(a, b) / np.linalg.norm(np.cross(a, b))          # l'axe qui mène de a vers b
    L = {}
    for d in DOIGTS:
        a, b, e, ecart = H[d]
        plie = vers(long_, -dos)
        L[f"{d}1.{c}"] = tourner_autour(vers(long_, pouce_), ecart) @ tourner_autour(plie, a)
        L[f"{d}2.{c}"], L[f"{d}3.{c}"] = tourner_autour(plie, b), tourner_autour(plie, e)
    sens = lambda v: M.unit(long_ * v[0] + pouce_ * v[1] + dos * v[2])
    tourne, avant = np.eye(3), sens(M.POUCE["vers"])
    for i, v in enumerate(H["pouce"]):
        import articulations
        plus = articulations.aligner(tourne @ avant, sens(v))                     # chaque os part de là où le précédent l'a mis
        L[f"pouce{i + 1}.{c}"] = tourne.T @ plus @ tourne
        tourne = plus @ tourne
    return L


def main_du_poing(f):
    """La main qui répond au réglage « poing » des animations déjà faites : 0, tendue ; 0,35, naturelle ; 1, fermée."""
    a, b, t = ("plate", "naturelle", f / .35) if f < .35 else ("naturelle", "poing", (f - .35) / .65)
    t = float(np.clip(t, 0, 1))
    A, B = MAINS[a], MAINS[b]
    r = {d: tuple(np.array(A[d]) * (1 - t) + np.array(B[d]) * t) for d in DOIGTS}
    return r | {"pouce": tuple(M.unit(np.array(p) * (1 - t) + np.array(q) * t) for p, q in zip(A["pouce"], B["pouce"]))}


def moitie(R):
    import articulations
    return articulations.rot(articulations.vecteur(R) / 2)


def corps_anime(v=None, noms=(), W=None):
    """Le squelette de calcul des animations : celui de tous, avec ses vrais doigts et ses os d'aide. `v`, `W` : la peau, pour trouver le point le plus bas."""
    import animations

    class Corps(animations.Corps):
        mains = {}                                    # « G » ou « D » -> le nom d'une main ; sinon, celle que dit la pose

        def un_bras(self, P, c, s):
            L = super().un_bras(P, c, s)
            return L | main_posee(self.mains.get(c) or main_du_poing(float(np.clip(P["poing" + c][0], 0, 1))), c)

        def monde(self, L, base):
            L.update({f"{aide}.{c}": moitie(L[f"{de}.{c}"]) for aide, de in AIDES.items() for c in "GD" if f"{de}.{c}" in L})
            return super().monde(L, base)

    monde = lambda p: np.array([p[0], -p[1], p[2]], float)
    en_corps = lambda p: monde((np.asarray(p, float) - (M.CX, M.CD, M.SOL)) * (1, 1, -1))
    os_ = {n: (parent, monde(a), monde(b)) for n, (parent, a, b) in os_du_corps().items()}
    os_ |= {n: (parent, en_corps(a), en_corps(b)) for n, (parent, a, b) in commun.OS.items() if n.startswith("toile")}       # le calcul des jambes les demande
    if v is None:
        return Corps(os_, np.zeros((1, 3)), {"bassin": np.zeros(1)})
    return Corps(os_, (v * (1, -1, 1))[::7], {n: W[::7, i] for i, n in enumerate(noms)})


class Mannequin:
    def __init__(self):
        self.v, self.f, self.noms, self.W = peau()
        self.corps = corps_anime()
        self.os = self.corps.os
        self.repos = self.v * (1, -1, 1)

    def poser(self, P, mains=(None, None)):
        """La peau dans cette pose (celles d'animations.py), en X, D, H. `mains` : leurs noms dans MAINS, à gauche puis à droite."""
        import animations
        self.corps.mains = dict(zip("GD", mains))
        return self.peau(*self.corps.poser(animations.complet(P)))

    def peau(self, L, base):
        R, T = self.corps.monde(L, base)
        v = np.zeros_like(self.repos)
        for j, n in enumerate(self.noms):
            i = np.nonzero(self.W[:, j])[0]
            v[i] += self.W[i, j, None] * ((self.repos[i] - self.os[n][1]) @ R[n].T + T[n])
        return v * (1, -1, 1)
