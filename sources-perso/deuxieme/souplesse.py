"""Ce qui bouge avec quoi : le squelette commun, et les os souples qui ne sont qu'à lui (src/affichage/souplesse.ts les fait vivre)."""
import numpy as np
from outils import degre

from mesures import face

X = lambda s, x: 310 + s * (x - 310)
# le bas de sa veste, devant et dans le dos : chacun s'écarte d'elle de son côté
OS = {"ourlet.devant": ("torse", (310, 790, 330), (310, 812, 437)), "ourlet.dos": ("torse", (310, 712, 330), (310, 694, 437))}
for cote, s, macaron in (("G", 1, face((375, 134))), ("D", -1, face((222.5, 126.5)))):
    mx, my = macaron
    OS |= {f"macaron.{cote}": ("tete", (X(s, 366), 718, my + 6), (float(mx), 697, float(my))),
           f"flamme.{cote}": (f"macaron.{cote}", (float(mx), 697, float(my)), (float(mx) + s * 52, 682, float(my) + 4)),
           f"pan1.{cote}": (f"cuisse.{cote}", (X(s, 404), 786, 528), (X(s, 424), 788, 618)),
           f"pan2.{cote}": (f"pan1.{cote}", (X(s, 424), 788, 618), (X(s, 412), 812, 706)),
           f"cloche.{cote}": (f"bras.{cote}", (X(s, 424), 726, 372), (X(s, 460), 712, 440)),
           f"lien.{cote}": ("torse", (X(s, 353), 828, 313), (X(s, 353), 832, 349))}

# Un dessin reprend les poids de la pièce sur laquelle il est posé.
SUPPORTS = {"veste2": ["Veste2"], "col3": ["Col2"], "bras2": ["Brassards2"], "short3": ["Short2"], "pantalon3": ["Pantalon2"], "pans3": ["Pans2"]}


def poids(groupe, p, commun, anciens):
    """Les groupes propres au deuxième perso ; les autres sont ceux du premier."""
    x, d, y = p.T
    un = np.ones(len(p))
    ecart = np.abs(x - 310)
    nom, _, cote = groupe.partition(".")

    def part(w, os_, q):
        return {k: v * (1 - q) for k, v in w.items()} | {os_: q}
    if nom == "masse":                                  # les racines tiennent au crâne, les pointes traînent un peu
        az = np.abs(np.degrees(np.arctan2(x - 310, d - 757)))
        n = degre(y, 150, 262)
        ar = n * degre(az, 100, 145) * .8
        co = n * degre(az, 35, 70) * degre(az, 145, 100) * .6
        pose = degre(y, 212, 252) * degre(az, 80, 108) * .85             # celles qui touchent le col y restent, au lieu d'y entrer
        return {"tete": (1 - ar - co) * (1 - pose), "arriere": ar * (1 - pose), "cote.G": co * (1 - pose) * (x > 310), "cote.D": co * (1 - pose) * (x <= 310), "torse": pose}
    if nom == "tete2":                                  # le bas du cou reste dans le col
        t = degre(y, 288, 256)
        return {"tete": t, "torse": 1 - t}
    if nom == "frange":
        return part({"tete": un}, "frange", degre(y, 130, 215) * .55)
    if nom == "macaron":
        return {groupe: un}
    if nom == "flammes":
        a, b = (np.array(OS[f"macaron.{cote}"][2], float), None)
        return part({f"macaron.{cote}": un}, f"flamme.{cote}", degre(np.hypot(x - a[0], y - a[2]), 26, 84))
    if nom == "veste":                                  # d'un seul tissu : du buste au bras, sans cassure
        from veste import part_du_bras
        q = part_du_bras(p)
        buste_, bras_ = (poids(g, p, commun, anciens) for g in ("torse2", "manche2"))
        w = {o: buste_.get(o, 0) * (1 - q) + bras_.get(o, 0) * q for o in {*buste_, *bras_}}
        dans_le_col, col = degre(ecart, 94, 82) * degre(y, 308, 299), poids("col2", p, commun, anciens)     # ce qui passe dans l'épaisseur du col bouge avec lui : rien ne ressort dans la doublure
        w = {o: w.get(o, 0) * (1 - dans_le_col) + col.get(o, 0) * dans_le_col for o in {*w, *col}}
        libre, devant = w["torse"] * degre(y, 338, 437) * (1 - q), degre(d, 722, 806)
        return w | {"torse": w["torse"] - libre, "ourlet.devant": libre * devant, "ourlet.dos": libre * (1 - devant)}
    if nom == "doublure":                               # elle suit la veste, mais les bras qui se lèvent l'entraînent à peine : elle reste derrière le tissu
        w = commun.poids_du_support(["Veste2"], p)
        rendu = {o: v * .75 for o, v in w.items() if o.startswith(("epaule", "deltoide", "bras"))}
        return {o: v - rendu.get(o, 0) + (sum(rendu.values()) if o == "torse" else 0) for o, v in w.items()}
    if nom in ("torse2", "col2"):                       # le tronc plie ; aux épaules, le tissu suit un peu le bras qui se lève
        w = anciens("torse", p) if nom == "torse2" else {"torse": un}
        if nom == "col2":
            q = degre(y, 268, 300) * degre(ecart, 52, 80) * .45
            w = {"torse": 1 - q, "epaule.G": q * (x > 310), "epaule.D": q * (x <= 310)}
        return w
    if nom == "short2":                                 # l'entrejambe suit le bassin, pas une des deux jambes
        fourche = .85 * degre(ecart, 52, 6) * degre(y, 645, 588)

        def jambe(c):
            w = commun.chaine(p, ["bassin", f"cuisse.{c}"], [36])
            return {"bassin": w["bassin"] * (1 - fourche) + fourche, f"cuisse.{c}": w[f"cuisse.{c}"] * (1 - fourche)}
        return commun.deux_cotes(p, jambe, 22 * degre(y, 612, 586))
    if nom == "cuisse2":
        return commun.deux_cotes(p, lambda c: commun.chaine(p, ["bassin", f"cuisse.{c}", f"mollet.{c}"], [30, 40]), 0 * un)
    if nom == "pantalon2":                              # cousu à la ceinture, il suit le short ; plus bas, la toile a ses propres os : on peut l'amincir quand la jambe se plie
        def jambe(c):
            w = commun.chaine(p, ["bassin", f"cuisse.{c}", f"mollet.{c}"], [36, 44])
            q, libre = w[f"mollet.{c}"] * degre(y, 850, 920) * .9, degre(y, 610, 700)
            return {"bassin": w["bassin"], f"cuisse.{c}": w[f"cuisse.{c}"] * (1 - libre), f"toile1.{c}": w[f"cuisse.{c}"] * libre, f"toile2.{c}": w[f"mollet.{c}"] - q, f"bas.{c}": q}
        return commun.deux_cotes(p, jambe, 0 * un)
    if nom == "pans":                                   # posé sur le pantalon, il le suit partout ; ses pointes, elles, flottent
        w = commun.poids_du_support(["Pantalon2"], p)
        q, bas = degre(y, 536, 640) * .8, degre(y, 596, 650)
        return {k: v * (1 - q) for k, v in w.items()} | {f"pan{n}.{c}": q * t * ((x > 310) == (c == "G")) for c in "GD" for n, t in ((1, 1 - bas), (2, bas))}
    if nom == "bas2":
        return commun.deux_cotes(p, lambda c: {f"mollet.{c}": 1 - degre(y, 890, 925), f"pied.{c}": degre(y, 890, 925)}, 0 * un)
    if nom == "tige2":
        return commun.deux_cotes(p, lambda c: {f"mollet.{c}": 1 - degre(y, 898, 936), f"pied.{c}": degre(y, 898, 936)}, 0 * un)
    if nom == "liens":
        return commun.deux_cotes(p, lambda c: part({"torse": un}, f"lien.{c}", degre(y, 316, 330)), 0 * un)
    if nom in ("manche2", "cloche2", "avantbras2", "manchette"):
        def bras(c):
            w = commun.chaine(p, [f"epaule.{c}", f"bras.{c}", f"avantbras.{c}", f"main.{c}"], [30, 24, 12])
            a, z = np.array(commun.OS[f"bras.{c}"][1], float), np.array(commun.OS[f"bras.{c}"][2], float)
            k = (p - a) @ (z - a) / ((z - a) @ (z - a))     # où on en est le long du bras : 0 à l'épaule, 1 au coude
            haut_ = {f"epaule.{c}": 1 - degre(k, -.25, .25), f"bras.{c}": degre(k, -.25, .25)}
            if nom in ("manche2", "cloche2"):               # la racine de la manche tient au buste ; sous le bras, le tissu reste un peu en arrière, et se tend
                t = np.maximum(degre(ecart, 82, 56), .38 * degre(ecart, 114, 80) * degre(y, 318, 338))
                haut_ = {o: v * (1 - t) for o, v in haut_.items()} | {"torse": t}
            if nom == "manche2":
                return haut_
            if nom == "cloche2":                            # son bord suit à moitié l'avant-bras, et ballotte ; devant, l'avant-bras plié le pousse
                q, pousse = degre(k, .62, 1.2), degre(d, 690, 748)
                return {o: v * (1 - q * (.8 + .1 * pousse)) for o, v in haut_.items()} | {f"cloche.{c}": q * (.4 - .3 * pousse), f"avantbras.{c}": q * (.4 + .4 * pousse)}
            if nom == "manchette":
                t = degre((p - np.array([505, 0, 520]) * (1, 0, 1)) @ np.array([.393, 0, .9195]), 4, 44) * .3 if c == "G" else degre((p - np.array([115, 0, 520])) @ np.array([-.393, 0, .9195]), 4, 44) * .3
                return {f"avantbras.{c}": 1 - t, f"main.{c}": t}
            return w
        return commun.deux_cotes(p, bras, 0 * un)
    return anciens(groupe, p)
