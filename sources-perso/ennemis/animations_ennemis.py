"""Les gestes des ennemis, en plus de ceux qu'ils partagent avec les mannequins (encaisser, voler, tomber, se relever) et avec tout le monde (marcher, courir).

Réglages des poses : voir animations.py. Une arme se tient dans la main droite. Plutôt que de régler ses bras à la main, on dit où est la main et où va
l'arme (`arme`), ou où est la main gauche (`gauche`) : les angles se calculent. À deux mains (`deux_mains`), la gauche reste sur le manche à chaque image.
Repère de ces places : à sa gauche, devant lui, vers le haut, depuis le sol, en pixels du dessin (1,70 m = 948).
"""
import math

import numpy as np
from scipy.optimize import least_squares

import animations
import construire_perso as commun
from animations import DEBOUT, TAU, complet, course, marche, pose, rx, ry, rz
from animations_pnj import par_dessus
from armes import LONG, PAUME
from outils import degre

C = {}
ECH = 1.70 / 948
# Où chaque attaque touche, de 0 à 1 dans son geste. Le jeu s'en sert : à garder d'accord avec `TOUCHE`, dans mannequin.ts.
IMPACT = .65
# Celui qu'il tient par le col est à cette distance, face à lui. À garder d'accord avec `A_BOUT_DE_BRAS`, dans src/simulation/ennemis/.
COL = .74 / ECH

_corps = None
PAUMES = {"D": np.array([PAUME[0] - commun.CX, commun.CD - PAUME[1], commun.SOL - PAUME[2]]), "G": np.array([commun.CX - PAUME[0], commun.CD - PAUME[1], commun.SOL - PAUME[2]])}
SENS = np.array([0, -LONG[1], -LONG[2]])


def cles(suite, boucle, duree, tendu=False):
    """Sans le petit retard des coudes et des mains : une arme doit être exactement là où on l'a mise."""
    return animations.cles(suite, boucle, duree * 1e6, tendu)


def ajout(nom, duree, suite, boucle=False, vitesse=0, tendu=False):
    C[nom] = suite if callable(suite) else cles(suite, boucle, duree, tendu), duree, boucle, vitesse


def plus(P, **r):
    return animations.ajoute(P, **pose(**r))


def corps():
    global _corps
    if _corps is None:
        v = lambda q: np.array([q[0] - commun.CX, commun.CD - q[1], commun.SOL - q[2]], float)
        _corps = animations.Corps({k: (p, v(a), v(b)) for k, (p, a, b) in commun.OS.items()})
    return _corps


OS_DU_BRAS = ("racine", "bassin", "dos", "torse", "epaule.", "bras.", "avantbras.", "main.")


def ou(P, c="D"):
    """Le creux de cette main, et vers où pointe ce qu'elle tient."""
    return bras_de(P, c)(P)


def bras_de(P, c):
    """Le même calcul que `Corps.poser`, pour un seul bras : son tronc ne bouge pas, et tout le reste du corps est laissé de côté."""
    k, s = corps(), 1 if c == "G" else -1
    A, B = k.bras[c]
    place = {n: k.os[n + c if n.endswith(".") else n][1] for n in OS_DU_BRAS}
    R, T = np.eye(3), place["racine"] + np.array([P["depl"][0], -P["depl"][1], P["depl"][2]])
    for avant, n in zip(OS_DU_BRAS, OS_DU_BRAS[1:4]):
        x, y, z = P[n]
        T, R = T + R @ (place[n] - place[avant]), R @ rz(z) @ ry(y) @ rx(x)
    T = T + R @ (place["epaule."] - place["torse"])
    av, ha = P["epaule" + c]
    monte = rz(-s * av) @ ry(-s * ha)
    creux = PAUMES[c] - place["main."]

    def ou_est(Q):
        p, e, y = Q["bras" + c]
        W = rz(s * y) @ rx(p) @ ry(-s * e)
        haut = min(1, max(0, (math.degrees(math.acos(min(1, max(-1, W[2, 2])))) - 30) / 150))
        E = monte @ animations.melange(np.eye(3), animations.aligner(np.array([s * .55, 0, -.83]), animations.unit(-W[:, 2]) + np.array([s * .3, 0, 0])), .34 * haut)
        t = T + R @ E @ (place["bras."] - place["epaule."])
        r = R @ W @ A
        t = t + r @ (place["avantbras."] - place["bras."])
        r = r @ A.T @ rx(-float(Q["coude" + c][0])) @ B
        t = t + r @ (place["main."] - place["avantbras."])
        mx, my, mz = Q["main" + c]
        r = r @ B.T @ rz(s * mz) @ rx(mx) @ ry(-s * my) @ B
        return (t + r @ creux) * (1, -1, 1), (r @ SENS) * (1, -1, 1)
    return ou_est


ESSAIS = [(-60, 20, 0, 60), (-90, 60, 40, 30), (-40, -10, 60, 100), (-150, 20, 0, 60), (20, 40, 0, 80)]


def resoudre(P, c, main, vers, pliure=1.0, serre=.6, partout=False):
    """Les angles du bras qui amènent la main là, l'arme dans ce sens, sans trop s'éloigner de la pose donnée. `partout` : il cherche aussi depuis d'autres poses."""
    P = complet(P)
    noms = [("bras", 3), ("coude", 1), ("main", 3)]
    depart = np.concatenate([P[n + c][:t] for n, t in noms])
    main, vers = np.array(main, float), None if vers is None else np.array(vers, float) / np.linalg.norm(vers)

    def avec(x):
        Q, i = dict(P), 0
        for n, t in noms:
            Q[n + c] = np.array(x[i:i + t], float)
            i += t
        return Q

    ou_est = bras_de(P, c)

    def ecart(x):
        p, s = ou_est(avec(x))
        r = [(p - main) / 6, (x[4:] / 60) ** 3 * pliure, (x - depart) / 260 * serre]
        if vers is not None:
            r.append((s - vers) * 9)
        return np.concatenate(r)
    bornes = np.array([(-230, 95), (-45, 120), (-110, 110), (0, 150), (-75, 75), (-50, 50), (-85, 85)], float).T
    departs = [depart] + ([np.array([*d, 0, 0, 0], float) for d in ESSAIS] if partout else [])
    trouves = [least_squares(ecart, np.clip(d, bornes[0] + 1, bornes[1] - 1), bounds=bornes, ftol=1e-4, xtol=1e-4, max_nfev=30) for d in departs]
    choix = min(trouves, key=lambda t: t.cost)
    if partout and __debug__:
        p, s = ou_est(avec(choix.x))
        if np.linalg.norm(p - main) > 25 or (vers is not None and s @ vers < .9):
            print(f"Hors de portée : {main} -> {p.round()}, {None if vers is None else vers.round(2)} -> {s.round(2)}")
    return avec(choix.x)


def arme(P, main, vers, **r):
    return resoudre(P, "D", main, vers, partout=True, **r)


def gauche(P, main, vers=None, **r):
    return resoudre(P, "G", main, vers, partout=True, **r)


def deux_mains(suite, boucle, duree, prise=46):
    """La main gauche suit le manche, sous la droite."""
    fn, avant = cles(suite, boucle, duree), {}

    def f(u):
        P = fn(u)
        if avant:
            P |= {k: v for k, v in avant.items()}
        p, s = ou(P)
        P = resoudre(P, "G", p - s * prise, s, pliure=.4, serre=.25)
        avant.update({k: P[k] for k in ("brasG", "coudeG", "mainG")})
        return P
    return f


def pas_de_garde(garde, cote=0):
    """En garde, il se déplace à petits pas sans jamais croiser les pieds : vers l'avant, ou vers sa gauche. À l'envers, il recule, ou va à droite."""
    G = complet(garde)

    def f(u):
        P = dict(G)
        for c, d, s in (("G", 0, 1), ("D", .5, -1)):
            v = (u + d) % 1
            sol = v < .56
            k = .5 - v / .56 if sol else degre(v, .56, 1) - .5                   # l'appui recule, puis le pied revient
            haut = 0 if sol else 44 * math.sin(math.pi * (v - .56) / .44)
            x, a, h = P["pas" + c]
            P["pas" + c] = np.array([x + s * cote * k * LONGUEUR, a + (1 - cote) * k * LONGUEUR, h + haut])
        w = math.cos(2 * TAU * u)
        P["depl"] = P["depl"] + [cote * 5 * math.cos(TAU * u), 0, 7 * w]
        P["torse"] = P["torse"] + [2 * w, 0, 3 * math.cos(TAU * u)]
        P["tete"] = P["tete"] - [2 * w, 0, 3 * math.cos(TAU * u)]
        for c in "GD":
            P["bras" + c] = P["bras" + c] + [3 * math.cos(2 * TAU * u - .8), 0, 0]
        return P
    return f


LONGUEUR = 150


def clips():
    gardes = poings() | couteau() | batte() | tuyau()
    for nom, g in gardes.items():
        ajout("Avance " + nom, .62, pas_de_garde(g), True, LONGUEUR / (.56 * .62) * ECH)
        ajout("Contourne " + nom, .62, pas_de_garde(g, 1), True, LONGUEUR / (.56 * .62) * ECH)
    rue()
    return C


def poings():
    from combat.animations_combat import GARDE
    # Les coudes serrés, le menton rentré : il a déjà boxé.
    g = pose(GARDE, depl=[0, 6, -58], bassin=[10, 0, -24], dos=[9, 0, -4], torse=[12, 0, -14], tete=[-12, 0, 40], epaule=[10, 12], brasG=[-66, 10, 6], coudeG=104, brasD=[-34, 8, 2], coudeD=128, poing=1)
    ajout("Garde poings", .96, [(0, g), (.25, plus(g, depl=[7, 4, -12], torse=[2, 0, 5], brasG=[5, 0, 0], brasD=[3, 0, 0])), (.5, plus(g, depl=[12, 0, 5], bassin=[0, 2, 0], brasG=[-5, 0, 0], coudeG=-6, tete=[1, -2, 2])), (.75, plus(g, depl=[4, -4, -12], torse=[2, 0, -5], brasD=[6, 0, 0]))], True)
    # Un crochet : tout le corps se tord en arrière, puis le poing passe devant lui à hauteur de tête.
    tord = pose(g, depl=[-24, -60, -110], bassin=[10, -4, -58], dos=[4, -2, -16], torse=[4, -6, -40], tete=[-14, 4, 98], brasD=[36, 74, -20], coudeD=84, brasG=[-84, 10, 16], coudeG=70, pasG=[82, 150, 68], pasD=[98, -170, 74], planteD=[8, 44, 0])
    passe = pose(g, depl=[14, 170, -96], bassin=[14, 6, 44], dos=[6, 2, 16], torse=[8, 8, 46], tete=[-16, -8, -86], brasD=[-88, 34, 74], coudeD=42, brasG=[30, 30, 0], coudeG=110, pasG=[86, 280, 68], planteG=[0, 10, 0], pasD=[76, -90, 116], planteD=[48, 10, 0])
    ajout("Attaque crochet", 1.2, [(0, g), (.12, plus(g, depl=[0, 14, -30])), (.32, tord), (.5, plus(tord, depl=[-6, -14, -14], bassin=[0, 0, -8], torse=[0, 0, -8], brasD=[8, 4, 0])), (.6, plus(tord, depl=[20, 120, 10], bassin=[2, 4, 50], torse=[2, 4, 40], tete=[0, 0, -80], pasG=[0, 110, 0])),
                                   (IMPACT, passe), (.73, plus(passe, depl=[6, 14, -12], bassin=[2, 2, 14], torse=[2, 2, 16], tete=[0, 0, -20], brasD=[10, -20, 26], coudeD=26)), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))])
    return {"poings": g}


def couteau():
    # Bas sur ses jambes, le couteau en avant, l'autre main ouverte pour écarter les coups.
    g = pose(depl=[0, 12, -104], bassin=[16, 0, 20], dos=[10, 0, 4], torse=[14, 0, 12], tete=[-22, 0, -30], pasD=[76, 118, 68], planteD=[0, 8, 0], pasG=[90, -128, 82], planteG=[16, 34, 0], poingD=1, poingG=.08, brasG=[-56, 34, -20], coudeG=84, mainG=[-24, 0, 0], brasD=[-34, 20, 6], coudeD=56, epaule=[8, 8])
    g = arme(g, (-120, 250, 508), (.32, 1, .16))
    fouette = arme(g, (-150, 262, 548), (.6, .8, .32))
    ajout("Garde couteau", 1.3, [(0, g), (.22, plus(g, depl=[9, 6, -14], brasG=[6, 4, 0], torse=[2, 0, 4])), (.45, plus(fouette, depl=[14, 0, 4], tete=[0, -3, 3])), (.6, plus(g, depl=[8, 2, -10], brasG=[-6, 0, 0])), (.8, plus(g, depl=[-8, -6, 2], brasG=[-3, 6, 0], coudeG=-8, torse=[-1, 0, -4]))], True)
    # L'estoc : la main recule contre sa hanche, puis tout s'allonge.
    recule = arme(pose(g, depl=[-10, -70, -120], bassin=[14, 0, -40], dos=[6, 0, -8], torse=[8, 0, -26], tete=[-20, 0, 74], brasG=[-86, 8, 10], coudeG=30, brasD=[50, 24, 0], coudeD=100, pasG=[84, 130, 68], planteG=[0, 10, 0], pasD=[96, -170, 76], planteD=[8, 40, 0]), (-150, -120, 470), (.1, 1, .05))
    tendu = arme(pose(g, depl=[6, 220, -150], bassin=[28, 0, 30], dos=[8, 0, 10], torse=[8, 0, 30], tete=[-34, 0, -60], brasG=[52, 34, 0], coudeG=40, brasD=[-84, 6, 20], coudeD=8, pasG=[88, 340, 68], planteG=[0, 10, 0], pasD=[84, -90, 122], planteD=[50, 12, 0]), (-6, 610, 610), (0, 1, .04))
    ajout("Estoc", 1.2, [(0, g), (.12, plus(g, depl=[0, 12, -16])), (.32, recule), (.56, plus(recule, depl=[-4, -20, -18], torse=[2, 0, -6])), (IMPACT, tendu), (.75, plus(tendu, depl=[0, 12, -10])), (.88, plus(g, depl=[0, 90, -10], pas=[0, 110, 0])), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))])
    # La taillade : du haut de son épaule gauche jusqu'à sa hanche droite.
    arme_haut = arme(pose(g, depl=[14, -50, -84], bassin=[4, 4, 40], dos=[0, 0, 12], torse=[-2, 4, 36], tete=[-6, -4, -76], brasG=[-20, 50, 0], coudeG=70, brasD=[-130, -10, 70], coudeD=90, pasG=[92, -150, 74], planteG=[8, 40, 0], pasD=[80, 150, 68]), (120, 130, 800), (.7, -.35, .7))
    tranche = arme(pose(g, depl=[-10, 190, -140], bassin=[24, -6, -30], dos=[8, 0, -10], torse=[12, -4, -30], tete=[-30, 4, 60], brasG=[-40, 60, 0], coudeG=60, brasD=[-70, 40, 10], coudeD=14, pasD=[86, 320, 68], planteD=[0, 10, 0], pasG=[78, -90, 118], planteG=[48, 12, 0]), (-90, 520, 640), (-.15, 1, -.1))
    fin = arme(plus(tranche, depl=[-8, 14, -22], torse=[4, 0, -16], bassin=[2, 0, -8]), (-330, 300, 420), (-.9, .3, -.4))
    ajout("Taillade", 1.2, [(0, g), (.12, plus(g, depl=[0, 8, -14])), (.32, arme_haut), (.57, plus(arme_haut, depl=[4, -16, 10], torse=[-3, 0, 8])), (IMPACT, tranche), (.74, fin), (.88, plus(fin, depl=[4, -20, 30], torse=[-4, 0, 14])), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))])
    return {"couteau": g}


def batte():
    corps_ = pose(depl=[0, 0, -70], bassin=[10, 0, -34], dos=[6, 0, -6], torse=[8, 0, -16], tete=[-12, 0, 52], pasG=[86, 110, 68], planteG=[0, 6, 0], pasD=[92, -120, 78], planteD=[12, 40, 0], poing=1, brasD=[-20, 40, 0], coudeD=110, brasG=[-50, 0, -40], coudeG=90)
    g = arme(corps_, (-150, 110, 640), (-.34, -.42, .84))
    ajout("Garde batte", 1.4, deux_mains([(0, g), (.25, arme(plus(g, depl=[8, 3, -12], torse=[2, 0, 4]), (-146, 112, 632), (-.42, -.3, .86))), (.5, plus(g, depl=[13, 0, 4], tete=[1, -2, 2])), (.75, arme(plus(g, depl=[4, -4, -12], torse=[2, 0, -4]), (-152, 106, 630), (-.26, -.5, .82)))], True, 1.4), True)
    # À l'horizontale, comme au stade.
    chargee = arme(pose(corps_, depl=[-20, -80, -96], bassin=[6, -4, -66], dos=[2, 0, -16], torse=[2, -4, -44], tete=[-10, 4, 110], pasG=[84, 170, 76], pasD=[98, -180, 68], planteD=[4, 50, 0]), (-250, -90, 690), (-.2, -.75, .62))
    frappe = arme(pose(corps_, depl=[8, 150, -120], bassin=[18, 4, 30], dos=[6, 0, 12], torse=[8, 4, 26], tete=[-24, -4, -56], pasG=[90, 300, 68], pasD=[80, -100, 116], planteD=[46, 14, 0]), (10, 340, 640), (-.25, 1, -.04))
    finit = arme(pose(corps_, depl=[20, 170, -110], bassin=[14, 6, 74], dos=[4, 0, 20], torse=[4, 6, 50], tete=[-16, -8, -100], pasG=[90, 300, 68], pasD=[70, -80, 124], planteD=[54, -6, 0]), (250, 230, 700), (.75, -.5, .3))
    ajout("Batte cote", 1.2, deux_mains([(0, g), (.12, plus(g, depl=[0, 8, -14])), (.33, chargee), (.56, plus(chargee, depl=[-6, -16, -10], bassin=[0, 0, -8], torse=[0, 0, -8])), (.61, arme(plus(frappe, depl=[-8, -40, 10], bassin=[0, 0, -40], torse=[0, 0, -30], tete=[0, 0, 50]), (-190, 190, 640), (-.95, .25, .1))), (IMPACT, frappe), (.75, finit), (.88, plus(finit, depl=[-4, -10, 20], bassin=[0, 0, -10])), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))], False, 1.2))
    # De haut en bas, de toutes ses forces.
    leve = arme(pose(corps_, depl=[0, -80, -30], bassin=[-18, 0, -10], dos=[-10], torse=[-18, 0, -4], tete=[8, 0, 16], pasG=[84, 160, 74], pasD=[92, -160, 72], planteD=[8, 34, 0], bras=[-170, 10, 0], coude=70), (-30, -10, 960), (0, -.95, -.1))
    abat = arme(pose(corps_, depl=[0, 200, -200], bassin=[42, 0, 0], dos=[14], torse=[20], tete=[-50, 0, 0], pasG=[96, 320, 68], pasD=[88, -90, 122], planteD=[50, 16, 0], bras=[-80, 0, 0], coude=8), (-20, 450, 560), (0, .96, .1))
    ajout("Batte dessus", 1.2, deux_mains([(0, g), (.12, plus(g, depl=[0, 10, -20])), (.33, leve), (.56, plus(leve, depl=[0, -18, 16], bassin=[-5, 0, 0], torse=[-5, 0, 0])), (.61, arme(plus(leve, depl=[0, 130, -30], bassin=[24, 0, 0], torse=[24, 0, 0], tete=[-30, 0, 0], pasG=[0, 130, 0]), (-20, 330, 860), (0, .3, .95))), (IMPACT, abat),
                                          (.74, arme(plus(abat, depl=[0, 8, -20], torse=[6, 0, 0]), (-20, 440, 420), (0, .93, -.3))), (.88, arme(plus(abat, depl=[0, -30, 50], bassin=[-14, 0, 0]), (-60, 400, 440), (-.1, .95, -.15))), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))], False, 1.2))
    # Le coup arrive : la batte en travers, devant son visage.
    pare = arme(pose(corps_, depl=[0, -10, -96], bassin=[8, 0, -6], dos=[8], torse=[8, 0, -4], tete=[-6, 0, 10]), (-190, 250, 730), (.96, .1, .28))
    ajout("Bloque batte", 1.0, bloque([(0, pare), (.5, plus(pare, depl=[5, 0, -8], torse=[2, 0, 1]))], True, 1.0), True)
    ajout("Bloque touche batte", .34, bloque([(0, plus(pare, depl=[0, -34, -14], bassin=[-6, 0, 0], torse=[-8, 0, 0], tete=[-6, 0, 0])), (.35, plus(pare, depl=[0, -46, -26], bassin=[-4, 0, 0], torse=[-4, 0, 0])), (1, pare)], False, .34))
    return {"batte": g}


def bloque(suite, boucle, duree):
    """Les mains écartées sur le manche."""
    return deux_mains(suite, boucle, duree, -300)


def tuyau():
    # D'une main, le tuyau bas derrière lui, l'autre bras devant.
    g = arme(pose(depl=[0, 6, -76], bassin=[10, 0, -24], dos=[7, 0, -4], torse=[9, 0, -14], tete=[-14, 0, 40], pasG=[80, 116, 68], planteG=[0, 8, 0], pasD=[90, -124, 80], planteD=[14, 36, 0], poingD=1, poingG=.7, brasG=[-60, 16, 0], coudeG=86, brasD=[10, 40, 0], coudeD=70, epaule=[6, 8]), (-260, 60, 560), (-.3, -.2, .92))
    ajout("Garde tuyau", 1.2, [(0, g), (.25, arme(plus(g, depl=[8, 4, -12], torse=[2, 0, 4]), (-262, 74, 544), (-.2, .1, .97))), (.5, plus(g, depl=[13, 0, 5], tete=[1, -2, 2], brasG=[-4, 0, 0])), (.75, arme(plus(g, depl=[4, -4, -10], torse=[1, 0, -4]), (-258, 48, 556), (-.4, -.45, .8)))], True)
    leve = arme(pose(g, depl=[-14, -76, -70], bassin=[-6, -4, -46], dos=[-4, 0, -12], torse=[-8, -4, -32], tete=[-4, 6, 86], pasG=[80, 166, 74], pasD=[96, -180, 70], planteD=[6, 46, 0], brasG=[-88, 8, 18], coudeG=20, brasD=[-150, 50, 30], coudeD=80), (-190, -110, 950), (-.1, -.8, .5))
    abat = arme(pose(g, depl=[8, 190, -140], bassin=[26, 4, 30], dos=[8, 0, 12], torse=[12, 4, 30], tete=[-32, -4, -62], pasG=[88, 310, 68], pasD=[76, -100, 120], planteD=[50, 14, 0], brasG=[44, 40, 0], coudeG=74, brasD=[-90, 10, 30], coudeD=8), (-30, 500, 600), (.05, 1, .05))
    apres = arme(plus(abat, depl=[4, 16, -30], bassin=[10, 0, 8], torse=[10, 0, 12], tete=[-12, 0, -14]), (60, 430, 380), (.2, .9, -.5))
    ajout("Tuyau dessus", 1.2, [(0, g), (.12, plus(g, depl=[0, 10, -16])), (.32, leve), (.56, plus(leve, depl=[-6, -20, 10], torse=[-4, 0, -6])), (.61, arme(plus(abat, depl=[-8, -50, 30], bassin=[-10, 0, -20], torse=[-10, 0, -20], tete=[10, 0, 30]), (-130, 330, 850), (0, .35, .9))), (IMPACT, abat), (.74, apres), (.88, plus(apres, depl=[-2, -16, 36], torse=[-8, 0, -14])), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))])
    # Le revers : le bras s'enroule autour de lui, puis tout se déroule.
    enroule = arme(pose(g, depl=[16, -50, -104], bassin=[12, 4, 52], dos=[4, 0, 16], torse=[6, 4, 46], tete=[-16, -4, -106], pasG=[96, -140, 76], planteG=[10, 40, 0], pasD=[84, 150, 68], planteD=[0, 6, 0], brasG=[20, 40, 0], coudeG=80, brasD=[-80, -20, 80], coudeD=90), (190, 60, 660), (.45, -.85, .25))
    deroule = arme(pose(g, depl=[-8, 180, -116], bassin=[14, -4, -20], dos=[4, 0, -8], torse=[6, -4, -20], tete=[-18, 4, 46], pasD=[88, 320, 68], planteD=[0, 10, 0], pasG=[80, -90, 116], planteG=[46, 12, 0], brasG=[-10, 70, 0], coudeG=50, brasD=[-80, 40, 0], coudeD=8), (-120, 480, 640), (-.1, 1, .08))
    ouvert = arme(plus(deroule, depl=[-10, 6, -6], bassin=[0, 0, -26], torse=[0, 0, -28], tete=[0, 0, 40]), (-440, 170, 690), (-.75, -.5, .4))
    ajout("Tuyau revers", 1.2, [(0, g), (.12, plus(g, depl=[0, 8, -14])), (.33, enroule), (.56, plus(enroule, depl=[4, -14, -12], torse=[0, 0, 8])), (IMPACT, deroule), (.74, ouvert), (.88, plus(ouvert, depl=[4, -16, 20], torse=[0, 0, 12])), (1, plus(g, depl=[0, 120, 0], pas=[0, 120, 0]))])
    return {"tuyau": g}


def rue():
    I = pose(DEBOUT, poing=.8, brasG=[6, 14, 0], brasD=[4, 14, 0], coude=18)
    # Il traîne : le poids sur une hanche, le menton haut. L'arme sur l'épaule, ou qu'il fait sauter dans sa paume.
    fier = pose(I, depl=[14, -4, -16], bassin=[-4, 5, -8], dos=[-2, -3, 2], torse=[-4, -4, 8], tete=[-6, 4, -8], pasG=[80, 6, 68], planteG=[0, 18, 0], pasD=[104, 20, 68], planteD=[0, 30, 0])
    epaule = arme(pose(fier, poingD=1, brasD=[-20, 24, 0], coudeD=130, brasG=[14, 16, -22], coudeG=44), (-150, 130, 650), (-.05, -.72, .5))
    ajout("Traine epaule", 5.0, [(0, epaule), (.2, plus(epaule, depl=[0, 0, -4], tete=[2, 0, 16])), (.4, plus(epaule, depl=[-22, 0, 0], bassin=[0, -9, 4], torse=[2, 7, -4], tete=[4, -8, 24])), (.55, plus(epaule, depl=[-22, 0, -4], bassin=[0, -9, 4], torse=[2, 7, -4], tete=[0, -6, -10])), (.8, plus(epaule, tete=[-4, 0, -16], depl=[0, 0, -3]))], True)
    paume = gauche(arme(pose(fier, poingD=1, poingG=.15, brasD=[-20, 14, 0], coudeD=80, brasG=[-30, 6, -30], coudeG=80), (-130, 150, 500), (.62, .55, .5)), (40, 200, 520))
    tape = arme(paume, (-96, 160, 510), (.86, .5, .02))
    ajout("Traine paume", 3.0, [(0, paume), (.1, tape), (.18, tape), (.32, plus(paume, tete=[0, 0, 12])), (.42, plus(tape, tete=[2, 0, 14])), (.5, plus(tape, tete=[2, 0, 14])), (.66, plus(paume, depl=[-8, 0, -4], tete=[-2, 0, -14])), (.76, plus(tape, tete=[0, 0, -16])), (.84, plus(tape, tete=[0, 0, -12]))], True)
    # Loin du buste : le même geste doit aller aux maigres et aux colosses.
    bras = gauche(arme(pose(fier, brasG=[-40, 4, -46], coudeG=98, brasD=[-34, 6, -46], coudeD=104, epaule=[12, 6], poing=.8), (110, 182, 610), None), (-104, 168, 584), None)
    ajout("Traine bras croises", 5.6, [(0, bras), (.2, plus(bras, depl=[0, 0, -4], tete=[2, 0, 18])), (.36, plus(bras, tete=[2, 0, 16], torse=[-2, 0, 2])), (.55, plus(bras, depl=[-18, 0, 0], bassin=[0, -8, 2], torse=[0, 6, 0], tete=[0, -4, -20])), (.8, plus(bras, depl=[-14, 0, -4], bassin=[0, -6, 2], torse=[0, 5, 0], tete=[-3, -2, -10]))], True)
    # Il a vu quelqu'un : un pas en avant, il le montre du doigt, puis lui fait signe d'approcher.
    montre = gauche(pose(I, depl=[4, 40, -34], bassin=[8, 0, -24], dos=[2], torse=[4, 0, -22], tete=[-8, 0, 44], poingD=1, poingG=.55, brasG=[-92, 10, 10], coudeG=6, brasD=[24, 34, 0], coudeD=40, pasG=[80, 110, 68], pasD=[92, -90, 72], planteD=[8, 34, 0]), (60, 420, 740))
    signe = pose(montre, brasG=[-78, 14, 0], coudeG=52, mainG=[-50, 0, 0], poingG=0)
    ajout("Nargue", 1.5, [(0, I), (.16, montre), (.42, plus(montre, depl=[0, 10, -6], tete=[-4, 0, 0])), (.56, signe), (.65, plus(signe, mainG=[90, 0, 0], poingG=.8, coudeG=22)), (.74, signe), (.83, plus(signe, mainG=[90, 0, 0], poingG=.8, coudeG=22)), (1, plus(montre, brasG=[30, 10, 0], coudeG=60))])

    # Il marche vers quelqu'un en roulant des épaules, l'arme au bout du bras.
    pas = marche()
    ajout("Marche voyou", .8, par_dessus(pas, tete=lambda u: [6 + 2 * math.cos(2 * TAU * u), 0, -10 * math.cos(TAU * u)], dos=[8, 0, 0], torse=lambda u: [10, 7 * math.sin(TAU * u), 20 * math.cos(TAU * u)], brasG=lambda u: [4 + 30 * math.cos(TAU * u), 24, 0], brasD=lambda u: [6 - 22 * math.cos(TAU * u), 24, 0],
                                         coudeG=[30], coudeD=[24], poingG=[.9], poingD=[1], epauleG=[4, 8], epauleD=[4, 8]), True, 400 / (.58 * .8) * ECH)
    # Il détale, et regarde derrière lui.
    ajout("Detale", .42, par_dessus(course(.42, .2, 340), tete=lambda u: [-8, 0, 46 + 8 * math.sin(TAU * u)], torse=lambda u: [12, 0, 14 - 16 * math.cos(TAU * u)], brasG=lambda u: [-10 + 60 * math.cos(TAU * u), 26, 0], brasD=lambda u: [-10 - 60 * math.cos(TAU * u), 26, 0], coudeG=[78], coudeD=[78], poingG=[.6], poingD=[1]), True, 340 / (.2 * .42) * ECH)
    empoigner()
    vider()


def vider():
    """Il vide une vitrine cassée : la main gauche plonge dedans, et fourre ce qu'elle trouve dans le sac contre sa hanche. Entre deux, il regarde la rue."""
    base = pose(depl=[0, 30, -64], bassin=[14, 0, 0], dos=[8, 0, 0], torse=[10, 0, 6], tete=[-8, 0, -6], pasG=[88, 96, 68], planteG=[0, 10, 0], pasD=[96, -104, 76], planteD=[10, 36, 0], poingD=1, poingG=.2, brasD=[-6, 34, 0], coudeD=64, brasG=[-70, 10, 0], coudeG=40, epaule=[6, 6])
    base = arme(base, (-230, 110, 520), (-.2, .7, .5))
    plonge = lambda x, h, **r: gauche(pose(base, depl=[0, 74, -78], bassin=[22, 0, -12], torse=[14, 0, -16], tete=[-16, 0, 14], epauleG=[16, 6], **r), (x, 440, h))
    fourre = gauche(pose(base, depl=[-6, 0, -58], bassin=[8, 0, 16], torse=[12, 0, 16], tete=[14, 0, 6], poingG=1), (150, 130, 470))
    un, deux = plonge(30, 640), plonge(-40, 560, poingG=.1)
    ajout("Vide la vitrine", 2.4, [(0, fourre), (.14, un), (.22, plus(un, depl=[0, 8, -6], tete=[2, 0, 6]) | dict(poingG=1)), (.38, fourre), (.46, plus(fourre, depl=[0, 4, -10], brasG=[6, 0, 0])), (.58, deux), (.66, plus(deux, depl=[6, 6, -4]) | dict(poingG=1)), (.8, plus(fourre, tete=[-18, 0, 60], torse=[-4, 0, 12])), (.92, plus(fourre, tete=[-16, 0, 52], torse=[-4, 0, 10]))], True)


def empoigner():
    """Il tient quelqu'un par le col et le secoue, le poing ou l'arme levée. Les deux gestes vont ensemble : même durée, même instant."""
    # Le col, vu de l'agresseur : il le tire, puis le repousse. À gauche, devant, en haut.
    def col(u):
        a = math.sin(TAU * u * 2) + .4 * math.sin(TAU * u * 4 + 1)
        return np.array([8 * math.sin(TAU * u), COL - 74 + 26 * a, 705 + 9 * math.cos(TAU * u * 2)])

    def lui(P):
        """Ce que fait l'agresseur à l'instant `u`, la main sur le col."""
        fn, avant = cles(P, True, 2.4, True), {}

        def f(u):
            Q = fn(u) | avant
            a = (col(u)[1] - COL + 74) / 26
            Q["depl"] = Q["depl"] + [0, 13 * a, 0]
            Q = resoudre(Q, "G", col(u), None, serre=.5)
            avant.update({k: Q[k] for k in ("brasG", "coudeG", "mainG")})
            return Q
        return f
    base = pose(depl=[-6, 60, -50], bassin=[10, 0, -18], dos=[6, 0, -4], torse=[10, 0, -18], tete=[-4, 0, 36], pasG=[84, 130, 68], planteG=[0, 12, 0], pasD=[92, -120, 78], planteD=[12, 38, 0], poing=1, brasG=[-84, 6, 0], coudeG=50, brasD=[-40, 60, 0], coudeD=100, epauleG=[10, 6])
    leve = arme(base, (-250, 30, 800), (-.1, .35, .9))
    ajout("Empoigne arme", 2.4, lui([(0, leve), (.25, arme(base, (-236, 80, 790), (0, .75, .7))), (.5, plus(leve, tete=[6, 0, -4])), (.75, arme(base, (-240, 60, 812), (.1, .6, .8)))]), True)
    # À mains nues, il arme son poing, et cogne au ventre une fois par tour.
    poing = pose(base, brasD=[44, 50, 0], coudeD=100, torse=[8, 0, -34], bassin=[8, 0, -28], tete=[-6, 0, 62])
    cogne = arme(pose(base, depl=[-4, 90, -92], bassin=[18, 0, 14], dos=[8, 0, 8], torse=[14, 0, 20], tete=[-22, 0, -30]), (-20, COL - 120, 520), None)
    ajout("Empoigne poing", 2.4, lui([(0, poing), (.3, plus(poing, tete=[6, 0, 0], depl=[0, -6, -4])), (.5, plus(poing, brasD=[14, 6, 0], torse=[0, 0, -8])), (.57, cogne), (.64, plus(cogne, depl=[0, 4, -4])), (.82, pose(base, brasD=[10, 40, 0], coudeD=90))]), True)

    # Celui qu'il tient, tourné vers lui : cambré en arrière, sur la pointe des pieds, les deux mains sur le bras qui le tient.
    def victime(cles_):
        fn, avant = cles(cles_, True, 2.4, True), {"G": {}, "D": {}}

        def f(u):
            Q = fn(u)
            x, av, h = col(u)
            a = (av - COL + 74) / 26
            Q["depl"] = Q["depl"] + [-x * .7, -20 * a, 0]
            Q["torse"] = Q["torse"] + [-3 * a, 0, 0]
            Q["tete"] = Q["tete"] + [5 * math.cos(TAU * u * 2 - 1), 0, 4 * math.sin(TAU * u * 3)]
            for c, s, recul in (("G", 1, 74), ("D", -1, 108)):
                Q |= avant[c]
                Q = resoudre(Q, c, (-x + s * 26, COL - av + recul, h - 8 * s), None, serre=.5)
                avant[c] = {k + c: Q[k + c] for k in ("bras", "coude", "main")}
            return Q
        return f
    tenu = pose(depl=[0, -20, -8], bassin=[-4, 0, 0], dos=[-7], torse=[-8], tete=[-10, 0, 14], pasG=[70, 16, 84], planteG=[30, 12, 0], pasD=[76, -66, 88], planteD=[34, 18, 0], poing=.7, bras=[-60, 20, -30], coude=100, epaule=[4, 16])
    ajout("Tenu au col", 2.4, victime([(0, tenu), (.25, plus(tenu, tete=[-4, 0, -22])), (.5, plus(tenu, tete=[-2, 4, -6])), (.75, plus(tenu, tete=[-6, -4, -30]))]), True)
    plie = pose(tenu, depl=[0, -60, -50], bassin=[20], dos=[20], torse=[20], tete=[16], pasG=[78, -20, 74], planteG=[14, 12, 0], pasD=[84, -100, 80], planteD=[18, 18, 0])
    ajout("Tenu et cogne", 2.4, victime([(0, tenu), (.3, plus(tenu, tete=[-4, 0, -20])), (.55, tenu), (.6, plie), (.7, plus(plie, tete=[8, 0, 0], depl=[0, 6, -8])), (.88, plus(tenu, bassin=[6, 0, 0], torse=[8, 0, 0], tete=[10, 0, 0]))]), True)
