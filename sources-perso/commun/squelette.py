"""Le squelette du corps commun, et ce que chaque os tient de peau.

Les os sont ceux de tous les persos, sous les mêmes noms, aux articulations du modèle de départ : les animations déjà faites se recalculent dessus. Ce qui est neuf : chaque doigt a ses trois os et le pouce aussi, au lieu d'un seul bloc.
Neufs aussi : les os d'aide (`AIDES`), à mi-chemin d'une articulation. Ils tournent toujours de la moitié de ce que fait l'os d'après, et ce n'est jamais une animation qui les tient :
un genou, un coude, une hanche ou une épaule pliés à fond gardent leur épaisseur au lieu de s'écraser.
Le corps garde les poids du modèle de départ (`du_modele` les range sous nos os) ; la tête et les mains, neuves, ont les leurs, boucle par boucle. Puis le lissage les répartit comme il répartit la peau.
"""
import re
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
    for nom, a, b in (("bassin", 452, 520), ("dos", 520, 597), ("torse", 597, 718)):
        r[nom] = (r[nom][0], (0, -2, a), (0, -2, b))
    for c, s in (("G", 1), ("D", -1)):
        cote = lambda p: tuple(np.asarray(p) * (s, 1, 1))
        for nom, a, b in (("epaule", (20, -10, 706), M.EPAULE_), ("bras", M.EPAULE_, M.COUDE), ("deltoide", M.EPAULE_, (M.EPAULE_ + M.COUDE) / 2), ("avantbras", M.COUDE, M.POIGNET), ("main", M.POIGNET, M.POIGNET + M.LONG * 80),
                          ("cuisse", M.HANCHE, M.GENOU), ("mollet", M.GENOU, M.CHEVILLE), ("pied", M.CHEVILLE, M.ORTEILS), ("pointe", M.ORTEILS, M.ORTEILS + (0, 45, 0))):
            r[f"{nom}.{c}"] = (r[f"{nom}.{c}"][0], cote(a), cote(b))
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


# Ses os -> les nôtres. Sa colonne se partage par hauteur.
SIENS = {"collar": "epaule", "upper_arm": "deltoide", "upper_arm.001": "bras", "forearm": "avantbras", "forearm.001": "avantbras", "hand": "main", "pelvis": "bassin",
         "thigh": "cuisse", "thigh.001": "cuisse", "shin": "mollet", "shin.001": "mollet", "foot": "pied", "toe": "pointe", "heel.02": "pied", "neck": "cou", "neck.001": "cou", "head": "tete"}


def du_modele(p, w):
    """Les poids d'un sommet du modèle, rangés sous nos os."""
    x, d, h = p
    r = {}
    for nom, q in w.items():
        m = re.fullmatch(r"(.+?)\.([LR])(\.\d+)?", nom)
        court, c = (m[1] + (m[3] or ""), "GD"[m[2] == "R"]) if m else (nom, "")
        if court.startswith("spine"):
            for n, k in _partage(("torse", degre(h, 566, 632)), ("dos", degre(h, 484, 552)), "bassin").items():
                r[n] = r.get(n, 0) + q * k
            continue
        n = "main" if court.startswith(("f_", "palm")) else SIENS[court]
        n = n if n in ("bassin", "cou", "tete") else f"{n}.{c}"
        r[n] = r.get(n, 0) + q
    if x < 85 and h < 660:                            # le ventre et les côtes ne suivent jamais le bras
        r = {n: q for n, q in r.items() if n[:-2] not in ("bras", "deltoide", "avantbras", "epaule", "main")}
        r = {n: q / sum(r.values()) for n, q in r.items()}
    if h < 600 or x > 150:
        return r
    # L'épaule : chez lui, le bras emportait la poitrine. Ici le bras prend peu à peu en passant l'articulation, et la clavicule porte le dessus.
    ici = (np.array(p) - M.EPAULE_) @ np.array([.9, 0, -.43])
    devant = degre(d, -14, 6)                         # devant, la peau se tasse quand le bras se lève : elle change d'os sur plus long
    b = float(degre(ici, -16 - 10 * devant, 56 + 16 * devant)) * float(degre(h, 606, 640) if x < 100 else 1)
    haut = max(np.clip((h - 645) / 66, 0, 1), .2 * degre(d, -20, 8) * degre(h, 640, 680) * degre(x, 58, 80))
    e = haut * (.9 * degre(x, 18, 76) * degre(h, 690, 712) + .8 * degre(x, 40, 84) * (1 - degre(h, 690, 712))) + (1 - haut) * .2 * degre(x, 50, 80)
    coude = r.get("avantbras.G", 0) + r.get("main.G", 0) if x > 110 else 0
    t = degre((np.array(p) - M.EPAULE_) @ (M.COUDE - M.EPAULE_) / np.linalg.norm(M.COUDE - M.EPAULE_) ** 2, .2, .75)
    cou = min(1, r.get("cou", 0) + r.get("tete", 0)) * degre(h, 700, 735)
    n = dict(_partage(("cou", cou), ("epaule.G", e), ("torse", degre(h, 566, 632)), "dos"))
    n = {k: q * (1 - b) for k, q in n.items()} | {"deltoide.G": b * (1 - coude) * (1 - t), "bras.G": b * (1 - coude) * t, "avantbras.G": b * coude}
    k = float(degre(h, 600, 625)) if x < 100 else float(degre(x, 150, 135))       # et de proche en proche on retrouve les siens
    return {c: n.get(c, 0) * k + r.get(c, 0) * (1 - k) for c in {*n, *r}}


def poids_d_un_sommet(p, qui):
    partie, n, k, c = qui
    x, d, h = abs(p[0]), p[1], p[2]
    c = c or "G"
    o = lambda nom: f"{nom}.{c}"
    if partie in ("tete", "oreille"):
        return {"tete": 1}
    if partie == "cou":
        haut = degre(h, 742, 772) if n < 4 else .72 + .28 * degre(d, -10, 20)
        return _partage(("tete", haut), ("cou", degre(h, 706, 734)), "torse")
    if partie == "paume":
        if n == 1:
            return {o("avantbras"): .1, o("main"): .9}
        w = {}
        if n in (2, 3):                              # la base du pouce : la chair de la paume le suit un peu
            pouce = {17: .42, 16: .34, 15: .18, 14: .06, 0: .26, 1: .08}.get(k, 0) * (1 if n == 2 else .8)
            return {o("pouce1"): pouce, o("main"): 1 - pouce}
        t = {4: .42, 5: .86}[n]                      # les jointures : chaque doigt prend son carreau, deux voisins partagent leur bord
        col = k if k < 9 else 17 - k
        voisins = [min(3, col // 2)] if col % 2 or col in (0, 8) else [col // 2 - 1, col // 2]
        t *= 1 if len(voisins) == 1 else .82
        return {o(DOIGTS[v] + "1"): t / len(voisins) for v in voisins} | {o("main"): 1 - t}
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
    aretes = np.unique(np.sort(np.array([(a, b) for q in f for a, b in zip(q, (*q[1:], q[0]))]), 1), axis=0)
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
    _, _, siens, SW = M.base()
    autre = {"G": "D", "D": "G"}
    for i, (p, q) in enumerate(zip(but, qui)):
        if q[0] == "base":
            w = du_modele(np.abs(p) * (1, 0, 1) + p * (0, 1, 0), {n: k for n, k in zip(siens, SW[q[1]]) if k > 1e-4})
            if q[3] == "D":
                w = {n[:-1] + autre[n[-1]] if n[-2:] in (".G", ".D") else n: k for n, k in w.items()}
        else:
            w = poids_d_un_sommet(p, q)
        for nom, k in w.items():
            W[i, rang[nom]] += k
    W /= W.sum(1, keepdims=True)
    x, _, h = np.abs(but).T
    W = fondre(W, cage_f, degre(h, 610, 640) * degre(x, 30, 50) * degre(x, 140, 120), 2)
    dessous = np.maximum(degre(x, 60, 76) * degre(x, 116, 100) * degre(h, 700, 655) * degre(h, 600, 625), degre(x, 34, 6) * degre(h, 480, 440))
    W = M.lisser(np.c_[W, dessous], cage_f)[0]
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
_REPLIE = ((0.21, 0.37, -0.9), (0.68, -0.35, -0.64), (0.73, -0.68, 0.07))
MAINS = {
    "naturelle": dict(index=(12, 18, 10, 0), majeur=(16, 22, 12, 0), annulaire=(19, 24, 13, 0), petit=(22, 26, 14, 0), pouce=((.74, .54, -.40), (.86, .30, -.40), (.90, .12, -.42))),
    "ouverte": dict(index=(-8, 0, 0, 13), majeur=(-10, 0, 0, 0), annulaire=(-9, 0, 0, -8), petit=(-8, 0, 0, -15), pouce=((.55, .82, -.15), (.60, .80, 0), (.66, .75, .05))),
    "plate": dict(index=(-2, -3, -3, -3), majeur=(-2, -3, -3, 0), annulaire=(-2, -3, -3, 2), petit=(-2, -3, -3, 4), pouce=((.80, .52, -.30), (.95, .28, -.14), (.99, .10, -.08))),
    "poing": dict(index=(82, 98, 62, -2), majeur=(84, 98, 62, 0), annulaire=(85, 98, 61, 1), petit=(86, 98, 60, 2), pouce=_REPLIE),
    "pointe": dict(index=(-2, 4, 2, 0), majeur=(82, 98, 62, 0), annulaire=(84, 98, 61, 1), petit=(86, 98, 60, 2), pouce=((0.57, 0.47, -0.67), (0.48, -0.31, -0.82), (0.24, -0.94, -0.22))),
    "griffe": dict(index=(-14, 62, 44, 11), majeur=(-16, 62, 44, 0), annulaire=(-14, 62, 44, -6), petit=(-12, 62, 44, -13), pouce=((.60, .66, -.46), (.78, .30, -.55), (.82, -.12, -.56))),
    "prise": dict(index=(48, 52, 30, 1), majeur=(52, 54, 30, 0), annulaire=(54, 54, 30, 0), petit=(56, 54, 30, -1), pouce=((.64, .46, -.62), (.55, .05, -.83), (.55, -.42, -.72))),
    "victoire": dict(index=(-4, 2, 0, 13), majeur=(-4, 2, 0, -9), annulaire=(83, 98, 62, 0), petit=(84, 98, 60, 0), pouce=((0.47, 0.16, -0.86), (0.68, -0.61, -0.41), (-0.14, -0.97, -0.2))),
    "pouce leve": dict(index=(82, 98, 62, -2), majeur=(84, 98, 62, 0), annulaire=(85, 98, 61, 1), petit=(86, 98, 60, 2), pouce=((.42, .90, -.10), (.10, 1, .02), (-.08, 1, .08))),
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
    if a == "naturelle":                                                      # entre les deux, la main fait un tube : elle se ferme vite, un poing de garde (0,6) est déjà plein
        t = float(np.clip((f - .38) / .22, 0, 1))
        t = t * t * (3 - 2 * t)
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
