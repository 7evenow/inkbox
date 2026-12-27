"""Animations du perso : poses clés, pieds calés au sol, et pièces souples qui suivent avec du retard.

Repère : X vers la gauche du perso (côté G), -Y vers l'avant, Z vers le haut, en pixels du dessin, origine au sol.
Une pose est un dictionnaire de réglages (voir NEUTRE). Angles en degrés :
  membres = [tangage (négatif : vers l'avant), écart (positif : vers l'extérieur), tour (positif : vers l'extérieur)]
  tronc   = [penché en avant, penché de côté, tour sur soi]
Ce que chaque articulation peut faire est dans articulations.py : une pose qui demande trop est ramenée à ce que peut un corps.
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

import articulations

IPS = 60
COTES = (("G", 1), ("D", -1))
NEUTRE = {"depl": [0, 0, 0], "bassin": [0, 0, 0], "dos": [0, 0, 0], "torse": [0, 0, 0], "tete": [0, 0, 0], "sol": [0], "serre": [0]}
for _c, _ in COTES:
    NEUTRE |= {f"bras{_c}": [2, 7, 0], f"coude{_c}": [14], f"main{_c}": [0, 0, 0], f"poing{_c}": [.35], f"epaule{_c}": [0, 0],      # bras
               f"cuisse{_c}": [0, 3, 0], f"genou{_c}": [6], f"pied{_c}": [0, 0, 0],                          # jambe libre
               f"pas{_c}": [84, 0, 68], f"plante{_c}": [0, 9, 0], f"cale{_c}": [1],                          # jambe calée : cheville (côté, avant, haut)
               f"aile{_c}": [0, 0, 0, 0]}                                                                    # lever, repli, lever du bout, repli du bout
LIBRE = {"caleG": 0, "caleD": 0}


# ------------------------------------------------------------------ rotations
def rx(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def unit(v):
    return v / max(np.linalg.norm(v), 1e-9)


def aligner(a, b):
    """Plus petite rotation qui amène la direction a sur b."""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -.9999:
        return rx(180)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def quat(R):
    from mathutils import Matrix
    return np.array(Matrix(R.tolist()).to_quaternion())


def melange(A, B, t):
    from mathutils import Matrix
    if t <= 0:
        return A
    if t >= 1:
        return B
    q = Matrix(A.tolist()).to_quaternion().slerp(Matrix(B.tolist()).to_quaternion(), t)
    return np.array(q.to_matrix())


# ------------------------------------------------------------------ poses et clips
DOUBLES = ("bras", "coude", "main", "poing", "epaule", "cuisse", "genou", "pied", "pas", "plante", "cale", "aile")


def pose(*bases, **r):
    """Fusionne des poses ; un réglage sans côté (« bras ») vaut pour les deux, sauf si le côté est précisé (« brasG »)."""
    P = {}
    for b in (*bases, r):
        P |= {k + c: v for k, v in b.items() if k in DOUBLES for c, _ in COTES}
        P |= {k: v for k, v in b.items() if k not in DOUBLES}
    return P


def complet(P):
    r = {}
    for k, v in NEUTRE.items():
        x = np.atleast_1d(np.array(P.get(k, v), float))
        r[k] = np.r_[x, np.zeros(len(v) - len(x))]
    return r


def miroir(P):
    r = {}
    for k, v in P.items():
        if k[-1] in "GD" and k[:-1] + "G" in NEUTRE:
            r[k[:-1] + ("D" if k[-1] == "G" else "G")] = v
        elif k in ("bassin", "dos", "torse", "tete"):
            v = np.r_[np.array(v, float), np.zeros(3 - len(v))]
            r[k] = v * [1, -1, -1]
        elif k == "depl":
            r[k] = np.array(v, float) * [-1, 1, 1]
        else:
            r[k] = v
    return r


RETARD = {"tete": .035, "mainG": .05, "mainD": .05, "coudeG": .025, "coudeD": .025, "torse": .012}


def pres_du_corps(P):
    """Un bras qui ne frappe pas s'ouvre à peine, le coude souple : jamais les bras en croix. Un bras jeté devant ou levé garde ses angles."""
    P = dict(P)
    for c, _ in COTES:
        p, e, y = P["bras" + c]
        pend = np.clip((78 - abs(p)) / 26, 0, 1) * min(1, max(0, e - 46) / 20)
        P["bras" + c] = np.array([p, e + pend * (46 + 18 * math.tanh((e - 46) / 34) - e), y])
        P["coude" + c] = P["coude" + c] + pend * 16 * np.clip(1 - P["coude" + c] / 60, 0, 1)
    return P


AVANCE_DES_HANCHES = .075                          # en secondes : dans un vrai coup, elles tournent bien avant les épaules
ECART_DES_HANCHES = 22                             # et jamais plus loin d'elles que ça, en degrés


def cles(suite, boucle, duree, tendu=False, coup=False):
    """Passe une courbe douce par les poses clés ; tête, coudes et mains suivent avec un léger retard.
    `coup` : ses hanches tournent d'abord, et entraînent le reste. Son buste et ses poings restent où les poses les mettent."""
    t = np.array([k for k, _ in suite], float)
    P = [complet(p) for _, p in suite]
    if coup:
        P = [pres_du_corps(p) for p in P]
    f = {}
    for k in NEUTRE:
        y = np.array([p[k] for p in P])
        if boucle:
            f[k] = CubicSpline(np.r_[t, t[0] + 1], np.vstack([y, y[:1]]), bc_type="periodic") if not tendu else \
                PchipInterpolator(np.r_[t[-1] - 1, t, t[0] + 1, t[1] + 1], np.vstack([y[-1:], y, y[:2]]))
        else:
            f[k] = PchipInterpolator(t, y)

    def fn(u):
        r = {}
        for k, g in f.items():
            v = u - RETARD.get(k, 0) / duree
            r[k] = np.array(g(v % 1 if boucle else min(1, max(0, v))))
        if coup and not boucle:
            # Rien au début ni à la fin, pour que les gestes se suivent. Une jambe en l'air les retient : c'est elle qui donne le coup.
            part = min(1, u / .12, (1 - u) / .2) * (.3 + .7 * float(np.clip(min(r["caleG"][0], r["caleD"][0]), 0, 1)))
            plus = f["bassin"](min(1, u + AVANCE_DES_HANCHES / duree))[2] - r["bassin"][2]
            plus = max(0, part) * ECART_DES_HANCHES * math.tanh(plus / ECART_DES_HANCHES)
            r["bassin"][2] += plus
            r["dos"][2] -= .5 * plus
            r["torse"][2] -= .5 * plus
        return r
    return fn


def appui(avance, tangage):
    """Cheville d'un pied posé : il pivote sur la pointe quand le talon se lève, sur le talon quand la pointe se lève."""
    c, s = math.cos(math.radians(tangage)), math.sin(math.radians(tangage))
    p = 95 if tangage > 0 else -50
    return avance + p - p * c + 68 * s, 68 * c + p * s


def foulee(depart, longueur, tenue, tangages, vol, cote):
    """Trajet périodique d'une cheville : appui à vitesse constante (aucun glissement), puis retour en l'air."""
    ta, pa = np.array(tangages).T
    pit = PchipInterpolator(ta * tenue, pa)
    n = 9
    pts = []
    for u in np.linspace(0, tenue, n):
        a, h = appui(depart - longueur * u / tenue, float(pit(u)))
        pts.append((u, a, h, float(pit(u)), cote[0]))
    pts += [(u, a, h, p, cote[1]) for u, a, h, p in vol]
    pts = np.array(pts)
    c = CubicSpline(np.r_[pts[:, 0], 1], np.vstack([pts[:, 1:], pts[:1, 1:]]), bc_type="periodic")

    def fn(u):
        u %= 1
        if u <= tenue:
            p = float(pit(u))
            a, h = appui(depart - longueur * u / tenue, p)
            return np.array([a, h, p, c(u)[3]])
        return np.array(c(u))
    return fn


def allure(f, bras, coude, corps, avance=0.0, souple=0.0):
    """Marche et course : jambe G posée à u = 0, D à u = .5 ; bras opposés.
    `souple` : l'épaule part d'abord, puis le bras, le coude, le poignet ; le poing dessine un huit au lieu d'un aller-retour."""
    def fn(u):
        P = complet(pose(**corps(u)))
        for c, d in (("G", 0), ("D", .5)):
            a, h, p, x = f(u + d)
            P["pas" + c], P["plante" + c] = np.array([x, a, h]), np.array([p, 6, 0])

            def onde(retard):
                w = 2 * math.pi * (u + d + avance - retard)
                return math.cos(w + .42 * souple * math.sin(w))       # reste un peu devant, fouette vers l'arrière
            v = 2 * math.pi * (u + d + avance)
            k = onde(.04)
            P["bras" + c] = np.array(bras(k), float) + souple * np.array([0, 5 * math.cos(2 * v + .5), 9 * math.sin(v)])
            P["coude" + c] = np.array([coude(onde(.09 + .05 * souple)) + 9 * souple * math.cos(2 * v - 1.1)], float)
            P["main" + c] = np.array([(8 + 18 * souple) * onde(.2 + .04 * souple), 0, 8 * souple * math.sin(v - 1)])
            P["epaule" + c] = souple * np.array([-13 * onde(-.02), 4 + 6 * math.cos(2 * v + .9)])
        return P
    return fn


TAU = 2 * math.pi


def marche():
    """Marcher : de grands pas tranquilles. Les épaules roulent à l'inverse des hanches, les mains suivent en retard."""
    f = foulee(150, 400, .58, [(0, -22), (.12, 0), (.5, 0), (.78, 20), (1, 50)],
               [(.66, -150, 176, 62), (.78, -4, 148, 30), (.9, 156, 112, -14)], (50, 58))

    def corps(u):
        c, s = math.cos(TAU * (u + .03)), math.sin(TAU * u)
        w = math.cos(2 * TAU * (u - .06))
        return dict(depl=[17 * math.sin(TAU * (u + .02)), 0, -20 - 13 * w], bassin=[4 + w, -5 * s, -12 * c], dos=[2, 3 * s, 7 * c],
                    torse=[1 + 1.5 * math.cos(2 * TAU * (u - .12)), 5 * s, 18 * c], tete=[-2 + 3 * math.cos(2 * TAU * (u - .18)), -2 * s, -12 * c], poing=.42, serre=.2)
    return allure(f, lambda k: [3 + 27 * k, 12 + 2 * k, -4 + 4 * k], lambda k: 20 - 8 * k, corps, 0, .6)


# Relevé sur de vraies courses, tous les douzièmes de cycle, depuis le moment où son pied gauche touche le sol. Le bras gauche : [tangage, écart, tour, coude]. Le droit fait la même chose un demi-cycle plus tard.
COURSE_BRAS = [(30, 8, -2, 107), (9, 4, -9, 110), (-5, 4, -10, 115), (-7, 10, -12, 120), (-1, 18, -17, 122), (11, 20, -15, 118),
               (22, 19, -7, 110), (33, 21, 5, 104), (38, 23, 7, 104), (43, 22, 7, 104), (45, 17, 6, 103), (41, 10, 2, 102)]
# Le demi-cycle du pied gauche ; l'autre est son miroir : (hanches de côté, haut, hanches penchées de côté, tour des hanches, tour des épaules).
COURSE_TRONC = [(6, -20, 2, 0, 17), (14, -44, -5, 6, 13), (15, -36, -7, 13, -1), (10, -8, -6, 14, -14), (3, 14, -7, 11, -20), (0, 4, -5, 5, -18)]


def course(duree, tenue, long, elan=0.0):
    """Courir, relevé sur de vrais coureurs (jambes : captures de parkour, Apache 2.0 ; bras et buste : Carnegie Mellon), puis grossi. Il tombe en avant et se rattrape : le pied se pose sous lui, pousse loin derrière, le talon remonte vers la fesse et repasse bas sous lui.
    Jambe G posée à u = 0, D à u = .5 ; chaque bras part avec la jambe d'en face, le coude plié. `elan` : 0 il court, 1 il sprinte."""
    def e(a, b):
        return np.array(a, float) * (1 - elan) + np.array(b, float) * elan

    # la cheville en l'air, au plus haut derrière lui
    temps = np.array([.07, .19, .33, .45, .58, .70, .82, .92])
    vol = e([(-236, 154, 84), (-262, 226, 104), (-216, 272, 104), (-122, 262, 78), (-4, 210, 34), (102, 158, 2), (168, 122, -16), (142, 92, -10)],
            [(-268, 180, 96), (-286, 282, 122), (-216, 346, 124), (-92, 326, 92), (58, 262, 34), (168, 208, 2), (218, 160, -18), (164, 104, -8)])
    pas = foulee(float(e(62, 46)), long, tenue, [(0, float(e(-6, 6))), (.3, 0), (.5, float(e(3, 4))), (.75, float(e(22, 26))), (1, float(e(52, 62)))],
                 [(tenue + (1 - tenue) * t, *cheville) for t, cheville in zip(temps, vol)], e((40, 60), (32, 58)))
    fort = float(e(1.2, 1.5))

    def bras(i):
        p, ecart, tour, coude = COURSE_BRAS[i % 12]
        avant = (18 - p) / 27                                                      # 1 : la main devant sa poitrine ; -1 : le coude derrière lui
        return dict(bras=[18 + (p - 18) * fort, ecart + 4, tour], coude=[coude - 6 * elan], main=[-10 * avant, 0, 0], epaule=[10 * avant, 5 - 2 * avant], poing=[.6])

    def moment(i):
        cote, haut, roulis, hanches, epaules = COURSE_TRONC[i % 6]
        s = 1 if i < 6 else -1
        reste = epaules * fort - hanches * fort
        bassin, dos, torse = e((8, 5, 6), (15, 9, 9))
        tour = s * epaules * fort
        G, D = bras(i), bras(i + 6)
        return pose(depl=[s * cote, 0, haut * float(e(1, 1.1))], bassin=[bassin, s * roulis, s * hanches * fort], dos=[dos, -s * roulis * .5, s * reste * .4], torse=[torse, -s * roulis * .5, s * reste * .6],
                    tete=[6 - .95 * (bassin + dos + torse), 0, -.95 * tour], serre=.6, aile=[18, 62, 8, 30], **{n + "G": v for n, v in G.items()}, **{n + "D": v for n, v in D.items()})
    haut = cles([(i / 12, moment(i)) for i in range(12)], True, duree)

    def fn(u):
        P = haut(u)
        for c, d in (("G", 0), ("D", .5)):
            a, h, p, x = pas(u + d)
            P["pas" + c], P["plante" + c] = np.array([x, a, h]), np.array([p, 6, 0])
        return P
    return fn


# Poses réutilisées
DEBOUT = pose(depl=[-17, 0, -15], bassin=[0, -4.5, 6], dos=[1, 3, -2], torse=[2, 3.5, -5], tete=[2, -5, 3], brasG=[5, 9, -4], brasD=[-1, 12, -6], coudeG=16, coudeD=22,
              pasG=[98, 26, 68], planteG=[0, 24, 0], pasD=[74, -10, 68], planteD=[0, 10, 0], poing=.42)
ACCROUPI = pose(depl=[0, -26, -150], bassin=[26, 0, 0], dos=[14, 0, 0], torse=[12, 0, 0], tete=[-34, 0, 0], bras=[42, 16, 0], coude=28, pas=[88, 6, 68], plante=[0, 14, 0], poing=.7)
GROUPE = pose(LIBRE, cuisse=[-126, 6, 0], genou=128, pied=[12], dos=[30], torse=[30], tete=[34], bras=[-58, 6, -8], coude=84, poing=.9)
RECEPTION = pose(depl=[0, -30, -178], bassin=[34, 0, 0], dos=[16], torse=[12], tete=[-32], bras=[-34, 48, 0], coude=34, pas=[104, 10, 68], plante=[0, 22, 0], poing=.2)


def ajoute(P, **r):
    q = dict(P)
    for k, v in r.items():
        a, b = np.atleast_1d(np.array(q.get(k, NEUTRE[k]), float)), np.atleast_1d(np.array(v, float))
        n = max(len(a), len(b))
        q[k] = np.r_[a, np.zeros(n - len(a))] + np.r_[b, np.zeros(n - len(b))]
    return q


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vitesse d'avance en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vitesse=0, tendu=False):
        C[nom] = suite if callable(suite) else cles(suite, boucle, duree, tendu), duree, boucle, vitesse
    ech = 1.70 / 948
    I = DEBOUT
    # au repos il marque le rythme : hanches, épaules et tête ne tombent pas en même temps
    ajout("Repos", 2.8, [(0, I), (.25, ajoute(I, depl=[1, 0, -8], torse=[2, 0, 1], tete=[5, 1, 0], brasG=[2, 1, 0], brasD=[2, 1, 0])),
                         (.5, ajoute(I, depl=[2, 0, -1], torse=[-2, 0, 1], tete=[-2, 1, 2], brasG=[-1, 2, 0], brasD=[-1, 2, 0], coudeD=4)),
                         (.75, ajoute(I, depl=[1, 0, -9], torse=[2, -1, 0], tete=[6, 0, 1], brasG=[2, 1, 0], brasD=[2, 1, 0]))], True)
    pointe = dict(zip(("a", "h"), appui(-34, 32)))
    B = pose(I, pasG=[92, pointe["a"], pointe["h"]], planteG=[32, 20, 0], depl=[-24, 0, -13])
    ajout("Attente", 5.2, [(0, I), (.08, ajoute(I, tete=[0, 0, 22], torse=[0, 0, 6])), (.2, ajoute(I, tete=[-4, -4, 48], torse=[0, 0, 14], depl=[-3, 0, 0])),
                           (.27, ajoute(I, tete=[-3, -4, 46], torse=[0, 0, 13], depl=[-3, 0, -2])), (.4, ajoute(B, tete=[2, 5, -46], torse=[0, 0, -10])),
                           (.47, ajoute(B, tete=[0, 5, -44], torse=[0, 0, -9])),
                           (.56, pose(B, depl=[-12, -14, -34], bassin=[6, 0, 0], dos=[8], torse=[10], tete=[14], bras=[-40, 14, -20], coude=86, pasG=[92, 0, 68], planteG=[0, 16, 0])),
                           (.66, pose(I, depl=[0, 6, 2], bassin=[-6, 0, 0], dos=[-9], torse=[-12], tete=[-18, 0, 0], bras=[-172, 12, 0], coude=16, pas=[78, 0, 68], poing=.95)),
                           (.77, pose(I, depl=[0, 6, 2], bassin=[-6, 0, 0], dos=[-9, 5, 0], torse=[-13, 9, 0], tete=[-18, 6, 0], bras=[-176, 14, 0], coude=10, pas=[78, 0, 68], poing=1)),
                           (.88, pose(I, depl=[-10, 0, -28], torse=[9], tete=[11], bras=[-24, 26, 0], coude=30))], True, tendu=True)
    ajout("Marche", .74, marche(), True, 400 / (.58 * .74) * ech)
    ajout("Course", .475, course(.475, .23, 341), True, 341 / (.23 * .475) * ech)
    ajout("Sprint", .41, course(.41, .14, 366, 1), True, 366 / (.14 * .41) * ech)

    # sauts : on se ramasse, on s'étire, on se groupe, on cherche le sol, on encaisse
    envol = pose(LIBRE, depl=[0, 30, 30], bassin=[14], dos=[-4], torse=[-6], tete=[-12], brasG=[-122, 16, 0], brasD=[-102, 20, 0], coude=44, cuisseD=[22, 4, 0], genouD=16, piedD=[46],
                 cuisseG=[-58, 4, 0], genouG=74, piedG=[24], poing=.5)
    sommet = pose(LIBRE, depl=[0, 0, 330], bassin=[14, 0, -8], dos=[10], torse=[8, 0, 14], tete=[-16, 0, -6], brasG=[-50, 30, 0], brasD=[-12, 34, 0], coudeG=66, coudeD=58, cuisseG=[-104, 10, 0], genouG=106, piedG=[14],
                  cuisseD=[-34, 8, 0], genouD=92, piedD=[34], poing=.3)
    tombe = pose(LIBRE, depl=[0, -10, 150], bassin=[4], dos=[8], torse=[6], tete=[6], brasG=[-34, 40, 0], brasD=[-14, 38, 0], coudeG=52, coudeD=46, cuisseG=[-44, 8, 0], genouG=38, piedG=[-4], cuisseD=[-16, 8, 0], genouD=30, piedD=[14], poing=.05)
    touche = pose(depl=[0, -6, -34], bassin=[10], dos=[8], torse=[6], tete=[0], brasG=[-30, 34, 0], brasD=[-18, 34, 0], coude=46, pas=[92, 8, 68], plante=[0, 14, 0], poing=.05)
    fin = pose(I, depl=[-10, 0, -34], torse=[8], tete=[2], bras=[8, 20, 0], coude=24)
    ajout("Saut", 1.25, [(0, I), (.15, ACCROUPI), (.2, ajoute(ACCROUPI, depl=[0, 0, -6])), (.3, envol), (.46, sommet), (.6, tombe), (.68, touche), (.76, RECEPTION), (.9, fin), (1, I)])
    course0 = pose(depl=[0, 0, -34], bassin=[10, 0, -12], dos=[7, 0, 8], torse=[7, 0, 20], tete=[-18, 0, -14], brasG=[56, 16, 6], coudeG=94, brasD=[-48, 9, -30], coudeD=76, poing=1,
                   pasG=[42, 118, 70], planteG=[-8, 6, 0], pasD=[50, -200, 210], planteD=[84, 6, 0], serre=.6)
    ajout("Saut en course", .86, [(0, course0), (.1, pose(course0, depl=[0, 10, -58], pasG=[42, 0, 68], planteG=[0, 6, 0], pasD=[50, -40, 258], planteD=[70, 6, 0], brasG=[20, 16, 0], brasD=[-8, 12, 0])),
                                  (.22, pose(LIBRE, depl=[0, 40, 70], bassin=[12, 0, 8], dos=[-2], torse=[0, 0, -16], tete=[-14, 0, 6], brasG=[-104, 20, 0], coudeG=58, brasD=[48, 34, 0], coudeD=50, cuisseG=[34, 4, 0], genouG=18, piedG=[48],
                                             cuisseD=[-96, 4, 0], genouD=92, piedD=[8], poing=.7)),
                                  (.44, pose(LIBRE, depl=[0, 20, 300], bassin=[14, 0, 10], dos=[6], torse=[6, 0, -18], tete=[-16, 0, 8], brasG=[-60, 24, 0], coudeG=58, brasD=[36, 30, 0], coudeD=52, cuisseG=[24, 6, 0], genouG=78, piedG=[40],
                                             cuisseD=[-92, 6, 0], genouD=36, piedD=[0], poing=.25)),
                                  (.68, pose(LIBRE, depl=[0, 0, 150], bassin=[8, 0, 12], dos=[8], torse=[8, 0, -20], tete=[-6, 0, 8], brasG=[-32, 30, 0], coudeG=60, brasD=[22, 32, 0], coudeD=60, cuisseG=[4, 6, 0], genouG=96, piedG=[34],
                                             cuisseD=[-50, 4, 0], genouD=16, piedD=[-10], poing=.3)),
                                  (.82, ajoute(miroir(course0), depl=[0, 0, -16])), (.91, pose(miroir(course0), depl=[0, -4, -86], torse=[16, 0, -10], pasD=[42, 10, 68], planteD=[0, 6, 0], pasG=[50, -120, 262], planteG=[88, 6, 0], brasD=[20, 26, 0], brasG=[-20, 26, 0])),
                                  (1, pose(miroir(course0), depl=[0, 0, -40], pasD=[42, -110, 78], planteD=[24, 6, 0], pasG=[50, 90, 230], planteG=[30, 6, 0], brasD=[-20, 12, 0], brasG=[20, 12, 0]))], vitesse=4.4)
    # une longue chute : un genou devant, les bras pliés près du corps, qui cherchent son équilibre
    chute = pose(LIBRE, depl=[0, 0, 60], bassin=[10, 0, 4], dos=[8], torse=[8, 0, 4], tete=[2, 0, -4], brasG=[16, 26, 0], coudeG=62, brasD=[-24, 24, 0], coudeD=58, poing=.4,
                 cuisseG=[-62, 8, 0], genouG=66, piedG=[4], cuisseD=[-14, 8, 0], genouD=52, piedD=[24])
    ajout("Chute", .7, [(0, chute), (.25, ajoute(chute, brasG=[-10, 5, 0], coudeG=-8, brasD=[8, -3, 0], coudeD=8, cuisseG=[10, 0, 0], genouG=-8, cuisseD=[-10, 0, 0], genouD=8, torse=[0, 3, 0])),
                        (.5, ajoute(chute, brasG=[4, 3, 0], brasD=[8, 3, 0], cuisseG=[4, 0, 0], cuisseD=[-4, 0, 0])),
                        (.75, ajoute(chute, brasG=[10, -4, 0], coudeG=8, brasD=[-10, 5, 0], coudeD=-8, cuisseG=[-10, 0, 0], genouG=8, cuisseD=[10, 0, 0], genouD=-8, torse=[0, -3, 0]))], True)
    ajout("Atterrissage", .62, [(0, touche), (.2, RECEPTION), (.34, ajoute(RECEPTION, depl=[0, 0, -8])), (.72, fin), (1, I)])

    def tourne(P, a, **r):
        return ajoute(pose(P, **r), bassin=[a, 0, 0])
    ajout("Salto", 1.2, [(0, I), (.14, ACCROUPI), (.19, ACCROUPI), (.29, pose(envol, depl=[0, 20, 70], bassin=[34], cuisseG=[-20, 4, 0], genouG=30, brasD=[-150, 14, 0])),
                         (.38, tourne(GROUPE, 120, depl=[0, 0, 300])), (.48, tourne(GROUPE, 232, depl=[0, 0, 350])), (.57, tourne(GROUPE, 318, depl=[0, 0, 250])),
                         (.655, tourne(touche, 350, depl=[0, -10, 10])), (.73, tourne(RECEPTION, 360)), (.88, tourne(fin, 360)), (1, tourne(I, 360))])
    ajout("Salto arriere", 1.2, [(0, I), (.14, ACCROUPI), (.19, ACCROUPI), (.29, pose(envol, depl=[0, -10, 90], bassin=[-34], torse=[-14], tete=[-24], brasG=[-168, 10, 0], brasD=[-168, 10, 0], cuisseG=[8, 4, 0], genouG=20, piedG=[40])),
                                 (.38, tourne(GROUPE, -122, depl=[0, 0, 310], tete=[-10])), (.48, tourne(GROUPE, -234, depl=[0, 0, 350], tete=[-14])), (.57, tourne(GROUPE, -312, depl=[0, 0, 240], tete=[0])),
                                 (.655, tourne(touche, -354, depl=[0, 0, 0])), (.73, tourne(RECEPTION, -360)), (.88, tourne(fin, -360)), (1, tourne(I, -360))])
    vr = pose(LIBRE, cuisseG=[-30, 2, 0], genouG=52, cuisseD=[-4, 2, 0], genouD=24, pied=[34], bras=[-52, 2, -44], coude=112, poing=1, tete=[4])
    ajout("Vrille", 1.15, [(0, I), (.14, ajoute(ACCROUPI, torse=[0, 0, -34], dos=[0, 0, -12])), (.19, ajoute(ACCROUPI, torse=[0, 0, -38], dos=[0, 0, -14])),
                           (.29, pose(envol, depl=[0, 10, 80], bassin=[4, 0, 60], torse=[0, 0, 30], brasG=[-74, 34, 0], brasD=[-74, 30, 0])),
                           (.4, pose(vr, depl=[0, 0, 300], bassin=[-6, 14, 210], torse=[0, 0, 16], tete=[4, 0, 26])), (.5, pose(vr, depl=[0, 0, 330], bassin=[-6, 14, 390], tete=[4, 0, 26])),
                           (.6, pose(vr, depl=[0, 0, 190], bassin=[0, 6, 580], tete=[4, 0, 20], bras=[-40, 50, 0], coude=60)), (.68, ajoute(touche, bassin=[0, 0, 690], tete=[0, 0, 12])),
                           (.76, ajoute(RECEPTION, bassin=[0, 0, 720])), (.9, ajoute(fin, bassin=[0, 0, 720])), (1, ajoute(I, bassin=[0, 0, 720]))])

    # au sol : le point le plus bas du corps est ramené sur le sol (« sol »)
    boule = pose(GROUPE, sol=1, cuisse=[-128, 10, 0], genou=134, tete=[44], dos=[34], torse=[34], bras=[-66, 14, -14], coude=70)
    plonge = pose(LIBRE, depl=[0, 120, -36], bassin=[74], dos=[4], torse=[2], tete=[-26], bras=[-168, 10, 0], coude=12, cuisseG=[2, 5, 0], genouG=22, cuisseD=[18, 5, 0], genouD=10, pied=[44], poing=0)
    ajout("Roulade", 1.0, [(0, pose(depl=[0, 0, -52], bassin=[22], dos=[10], torse=[10], tete=[-14], brasG=[46, 22, 0], brasD=[20, 22, 0], coude=50, pasG=[64, 84, 68], pasD=[62, -110, 96], planteD=[24, 6, 0])),
                           (.1, pose(depl=[0, 46, -128], bassin=[44], dos=[12], torse=[12], tete=[-34], bras=[-50, 18, 0], coude=34, pasG=[64, 20, 74], planteG=[8, 6, 0], pasD=[62, -190, 150], planteD=[60, 6, 0], poing=.2)),
                           (.24, plonge), (.32, ajoute(plonge, depl=[0, 30, -40], bassin=[16, 0, 0], tete=[14, 0, 0])),
                           (.42, pose(LIBRE, sol=1, depl=[0, 150, 0], bassin=[116], dos=[22], torse=[26], tete=[46], bras=[-140, 16, 0], coude=52, cuisse=[-50, 6, 0], genou=62, pied=[34], poing=0)),
                           (.52, ajoute(boule, depl=[0, 130, 0], bassin=[186, 0, 8])), (.62, ajoute(boule, depl=[0, 96, 0], bassin=[250, 0, 8])), (.72, ajoute(boule, depl=[0, 60, 0], bassin=[314, 0, 2])),
                           (.82, pose(ACCROUPI, depl=[0, 0, -190], bassin=[390], bras=[-50, 26, 0], coude=40, pasG=[80, 50, 68], pasD=[80, -10, 68])),
                           (1, pose(depl=[0, 0, -40], bassin=[372], dos=[8], torse=[8], tete=[-16], brasG=[46, 24, 0], brasD=[-36, 22, 0], coude=86, poing=1, pasG=[60, 90, 68], pasD=[56, -110, 104], planteD=[28, 6, 0]))], vitesse=4.6)
    gl = pose(LIBRE, sol=1, bassin=[-54, 0, 14], dos=[14], torse=[16, 0, 8], tete=[26, 0, -16], cuisseG=[-34, 4, 0], genouG=6, piedG=[-4], cuisseD=[-74, 12, 0], genouD=106, piedD=[18],
              brasD=[52, 34, 0], coudeD=18, brasG=[-62, 46, 0], coudeG=34, poingG=.2, poingD=.1)
    ajout("Glissade", .5, [(0, gl), (.25, ajoute(gl, brasG=[-7, 5, 0], torse=[2, 1, 0], tete=[2, 0, 0])), (.5, ajoute(gl, brasG=[2, -4, 0], torse=[0, 2, 0])), (.75, ajoute(gl, brasG=[7, 3, 0], torse=[2, -1, 0], tete=[-2, 0, 0]))], True, 4.4)
    ajout("Frein", .5, [(0, pose(depl=[0, -56, -96], bassin=[-20, 0, 26], dos=[14, 0, -6], torse=[14, 0, -10], tete=[-8, 0, -12], brasG=[-38, 36, 0], brasD=[22, 36, 0], coudeG=48, coudeD=56, pasG=[80, 146, 78], planteG=[-14, 12, 0],
                                 pasD=[96, -22, 68], planteD=[0, 44, 0], poing=.1)),
                         (.5, pose(depl=[0, -58, -104], bassin=[-22, 0, 28], dos=[16, 0, -6], torse=[16, 0, -10], tete=[-8, 0, -12], brasG=[-46, 40, 0], brasD=[30, 34, 0], coudeG=42, coudeD=60, pasG=[80, 148, 78], planteG=[-14, 12, 0],
                                   pasD=[96, -22, 68], planteD=[0, 44, 0], poing=.1))], True, 2.4)

    # murs et obstacles
    base = course(.46, .27, 290)

    def mur(u):
        """Mur à sa droite (côté D) : les pieds poussent dessus, le buste reste presque droit, un peu dégagé du mur."""
        P = base(u)
        s = math.sin(TAU * u)
        P["bassin"], P["torse"], P["tete"] = P["bassin"] + [0, 5, 0], P["torse"] + [0, 2, 0], P["tete"] + [0, -5, 0]
        P["depl"] = P["depl"] + [6, 0, 84]
        P["brasD"], P["coudeD"], P["poingD"] = np.array([-34 + 12 * s, 50 + 4 * s, 4]), np.array([54. - 8 * s]), np.array([.05])
        P["mainD"] = np.array([-20, 0, 0])
        for c, x, rol in (("G", -50, -26), ("D", 66, 26)):
            P["pas" + c] = P["pas" + c] + [0, 0, 80]
            P["pas" + c][0] = x
            P["plante" + c][2] = rol
        return P
    ajout("Mur", .46, mur, True, 4.2)
    g1 = pose(LIBRE, depl=[0, 0, 20], bassin=[-2, 6, 8], dos=[4, 3, -4], torse=[4, 4, -10], tete=[-26, -6, 0], brasG=[-164, 14, 0], coudeG=14, brasD=[-104, 22, 0], coudeD=84, cuisseG=[-24, 14, 0], genouG=40, piedG=[-4],
              cuisseD=[-108, 26, 0], genouD=108, piedD=[-14], poing=.6)
    ajout("Grimpe", .72, [(0, g1), (.25, pose(LIBRE, depl=[0, 6, 52], bassin=[0], dos=[2], torse=[0], tete=[-26], bras=[-138, 20, 0], coude=48, cuisse=[-66, 20, 0], genou=74, pied=[-8], poing=.3)),
                          (.5, miroir(g1)), (.75, pose(LIBRE, depl=[0, 6, 52], bassin=[0], dos=[2], torse=[0], tete=[-26], bras=[-138, 20, 0], coude=48, cuisse=[-66, 20, 0], genou=74, pied=[-8], poing=.3))], True)
    ajout("Hisse", 1.05, [(0, pose(LIBRE, depl=[0, 0, 90], tete=[-28], bras=[-174, 10, 0], coude=8, cuisseG=[-30, 6, 0], genouG=50, cuisseD=[-6, 6, 0], genouD=26, pied=[26], poing=.8)),
                          (.12, pose(LIBRE, depl=[0, 0, 74], tete=[-30], bras=[-176, 10, 0], coude=2, cuisseG=[-8, 6, 0], genouG=30, cuisseD=[8, 6, 0], genouD=34, pied=[30], poing=.8)),
                          (.36, pose(LIBRE, depl=[0, 6, 280], bassin=[8], dos=[8], torse=[8], tete=[-24], bras=[-104, 22, 0], coude=112, cuisseG=[-86, 8, 0], genouG=94, cuisseD=[-22, 8, 0], genouD=58, pied=[14], poing=.5)),
                          (.56, pose(LIBRE, depl=[0, 30, 442], bassin=[42], dos=[16], torse=[14], tete=[-46], bras=[-10, 22, 0], coude=10, cuisseG=[-112, 18, 0], genouG=112, cuisseD=[10, 8, 0], genouD=24, pied=[30], poing=0)),
                          (.76, pose(LIBRE, depl=[0, 80, 420], bassin=[34], dos=[16], torse=[12], tete=[-30], bras=[-8, 26, 0], coude=34, cuisseG=[-116, 12, 0], genouG=128, piedG=[-20], cuisseD=[-60, 12, 0], genouD=112, piedD=[20], poing=.3)),
                          (1, pose(LIBRE, depl=[0, 100, 510], bassin=[4], dos=[4], torse=[4], tete=[-4], bras=[6, 14, 0], coude=26, cuisse=[-6, 4, 0], genou=12, pied=[-4]))])
    ajout("Passe", .62, [(0, pose(depl=[0, 0, -50], bassin=[18], dos=[10], torse=[10], tete=[-20], bras=[-54, 16, 0], coude=30, pasG=[60, 90, 68], pasD=[60, -120, 110], planteD=[34, 6, 0], poing=.2)),
                         (.22, pose(LIBRE, depl=[0, 0, 90], bassin=[38, 16, -8], dos=[12, 6, 0], torse=[10, 8, -8], tete=[-34, -14, 0], brasD=[-46, 20, 0], coudeD=6, poingD=0, brasG=[-34, 38, 0], coudeG=58, cuisseG=[-64, 26, 0], genouG=66, cuisseD=[-30, 10, 0], genouD=70, pied=[24])),
                         (.46, pose(LIBRE, depl=[-40, 0, 214], bassin=[22, 38, -18], dos=[8, 8, 0], torse=[8, 10, -10], tete=[-24, -30, 0], brasD=[4, 34, 0], coudeD=4, poingD=0, brasG=[-30, 44, 0], coudeG=56, cuisseG=[-104, 22, 0], genouG=34, cuisseD=[-96, 0, 0], genouD=92, pied=[22])),
                         (.7, pose(LIBRE, depl=[-10, 0, 150], bassin=[2, 14, -6], dos=[8], torse=[8], tete=[-6, -8, 0], brasD=[42, 24, 0], coudeD=20, brasG=[-60, 40, 0], coudeG=50, cuisseG=[-80, 6, 0], genouG=34, piedG=[-4], cuisseD=[-44, 6, 0], genouD=74, piedD=[20])),
                         (.86, pose(depl=[0, 0, -74], bassin=[20], dos=[10], torse=[10], tete=[-22], brasG=[34, 18, 0], brasD=[-40, 16, 0], coude=66, pasG=[64, 104, 68], pasD=[60, -130, 130], planteD=[50, 6, 0], poing=.8)),
                         (1, pose(depl=[0, 0, -34], bassin=[14], dos=[8], torse=[8], tete=[-18], brasG=[44, 14, 0], brasD=[-50, 10, 0], coude=86, pasG=[56, 0, 68], pasD=[56, -90, 220], planteD=[70, 6, 0], poing=1))], vitesse=3.9)
    ajout("Dash", .42, [(0, pose(LIBRE, depl=[0, 0, 30], bassin=[30], dos=[10], torse=[8], tete=[-30], bras=[20, 14, 0], coude=60, cuisseG=[-80, 4, 0], genouG=90, cuisseD=[10, 4, 0], genouD=50, pied=[20], poing=1)),
                        (.25, pose(LIBRE, depl=[0, 60, 40], bassin=[62], dos=[8], torse=[4], tete=[-52], bras=[44, 18, 0], coude=8, cuisseG=[-70, 4, 0], genouG=106, piedG=[24], cuisseD=[18, 4, 0], genouD=20, piedD=[44], poing=.1)),
                        (.7, pose(LIBRE, depl=[0, 50, 36], bassin=[58], dos=[8], torse=[4], tete=[-48], bras=[40, 22, 0], coude=10, cuisseG=[-62, 4, 0], genouG=100, piedG=[24], cuisseD=[14, 4, 0], genouD=26, piedD=[44], poing=.1)),
                        (1, pose(LIBRE, depl=[0, 10, 20], bassin=[26], dos=[8], torse=[6], tete=[-26], bras=[10, 22, 0], coude=60, cuisseG=[-50, 4, 0], genouG=60, cuisseD=[-4, 4, 0], genouD=50, pied=[16], poing=.8))], vitesse=9)

    # ailes : l'épaule de l'aile part, le bout traîne ; le corps remonte quand elles poussent
    vol = pose(LIBRE, depl=[0, 0, 170], bassin=[24], dos=[4], torse=[-4], tete=[-24], bras=[24, 34, 0], coude=26, cuisseG=[-30, 5, 0], genouG=48, cuisseD=[-2, 5, 0], genouD=30, pied=[36], poing=.2)
    ajout("Vol", .84, [(0, ajoute(pose(vol, aile=[34, 4, 0, 0]), depl=[0, 0, -16], torse=[-3, 0, 0])), (.2, ajoute(pose(vol, aile=[-18, -10, 34, 0]), torse=[4, 0, 0], brasG=[8, -6, 0], brasD=[8, -6, 0], depl=[0, 0, -10])),
                       (.42, ajoute(pose(vol, aile=[-78, -14, 10, 0]), depl=[0, 0, 26], torse=[7, 0, 0], tete=[-4, 0, 0], brasG=[12, -12, 0], brasD=[12, -12, 0], cuisseG=[-8, 0, 0], cuisseD=[-8, 0, 0])),
                       (.62, ajoute(pose(vol, aile=[-52, 20, -44, 16]), depl=[0, 0, 22], torse=[2, 0, 0], cuisseG=[4, 0, 0], cuisseD=[4, 0, 0])), (.82, pose(vol, aile=[4, 24, -46, 20]))], True, 5)
    pl = pose(LIBRE, depl=[0, 0, 250], bassin=[72], dos=[-4], torse=[-8], tete=[-52], bras=[34, 40, 0], coude=10, cuisseG=[6, 6, 0], genouG=18, cuisseD=[0, 6, 0], genouD=30, pied=[44], poing=.05, aile=[-34, 2, -8, 4])
    ajout("Plane", 2.0, [(0, pl), (.25, ajoute(pl, bassin=[0, 9, 0], depl=[0, 0, 10], aileG=[7, 0, 5, 0], aileD=[-5, 0, 3, 0], tete=[0, -5, 0])), (.5, ajoute(pl, bassin=[-3, 0, 0], depl=[0, 0, 16])),
                         (.75, ajoute(pl, bassin=[0, -9, 0], depl=[0, 0, 8], aileG=[-5, 0, 3, 0], aileD=[7, 0, 5, 0], tete=[0, 5, 0]))], True, 7)

    # attitude
    sp = pose(depl=[-12, 0, -34], bassin=[2, 0, -14], dos=[4], torse=[4, 0, -20], tete=[-4, 4, 28], brasD=[-86, 8, 10], coudeD=14, poingD=.8, brasG=[4, 26, 0], coudeG=72, poingG=.7, pasG=[112, 40, 68], planteG=[0, 28, 0], pasD=[96, -40, 68], planteD=[0, 24, 0])
    ajout("Spray", 1.5, [(0, sp), (.25, ajoute(sp, brasD=[-28, 6, 14], torse=[-3, 0, 12], depl=[8, 0, 8], coudeD=8)), (.5, ajoute(sp, brasD=[4, 18, 46], torse=[2, 3, 26], depl=[22, 0, -8], tete=[4, 0, -8])),
                         (.75, ajoute(sp, brasD=[34, 2, 18], torse=[7, 0, 10], depl=[8, 0, -26], tete=[8, 0, 0], coudeD=4))], True)

    def danse(sens):
        a = pose(depl=[-26, 0, -58], bassin=[8, -7, 16], dos=[6, 4, -4], torse=[8, 5, -20], tete=[4, -6, 10], brasG=[-74, 20, -20], coudeG=100, brasD=[28, 30, 0], coudeD=84, poing=.95, pasG=[118, 34, 68], planteG=[0, 22, 0], pasD=[60, -14, 68], planteD=[0, 8, 0])
        h, k = appui(20, 30)
        b = pose(LIBRE, caleD=1, depl=[-34, 0, -8], bassin=[0, -5, 8], dos=[-2, 2, 0], torse=[-4, 4, -8], tete=[-12, -4, 4], brasG=[-40, 34, -10], coudeG=112, brasD=[-24, 26, 0], coudeD=104, poing=.95, cuisseG=[-78, 16, 0], genouG=84, piedG=[8], pasD=[66, -14, 68], planteD=[0, 8, 0])
        return [a, b] if sens > 0 else [miroir(a), miroir(b)]
    (a, b), (c, d) = danse(1), danse(-1)
    ajout("Danse", 1.0, [(0, a), (.25, b), (.5, c), (.75, d)], True)
    vi = pose(depl=[-10, 0, -20], bassin=[-4, 0, 0], dos=[-4], torse=[-6, 0, 10], tete=[-12, 5, 4], brasD=[-168, 14, 0], coudeD=14, poingD=1, brasG=[10, 44, 0], coudeG=104, poingG=.8, pasG=[112, 18, 68], planteG=[0, 24, 0], pasD=[84, -10, 68])
    ajout("Victoire", 1.7, [(0, I), (.16, ajoute(ACCROUPI, depl=[0, 0, 50])), (.32, pose(LIBRE, depl=[0, 0, 170], bassin=[-6, 0, 0], torse=[-12], dos=[-6], tete=[-16], brasD=[-172, 10, 0], coudeD=6, brasG=[0, 50, 0], coudeG=90, cuisse=[-10, 12, 0], genou=[70], pied=[40], poing=1)),
                            (.44, ajoute(vi, depl=[0, 0, -62], torse=[14, 0, 0], tete=[10, 0, 0], brasD=[30, 0, 0], coudeD=60)), (.54, vi), (.68, ajoute(vi, brasD=[10, 0, 0], coudeD=26, depl=[0, 0, -8])), (.8, vi), (1, I)])
    x = pose(LIBRE, sol=1, bassin=[-14], dos=[8], torse=[8], tete=[6], cuisseG=[-88, 10, 0], genouG=84, piedG=[4], cuisseD=[-62, 14, 0], genouD=20, piedD=[-6], brasG=[34, 20, 0], coudeG=6, brasD=[-46, 14, -10], coudeD=36, poingG=0, poingD=.3)
    ajout("Assis", 3.2, [(0, x), (.25, ajoute(x, torse=[2, 0, 0], tete=[4, 3, 10])), (.5, ajoute(x, tete=[-6, 0, 18], torse=[-1, 0, 3], piedD=[-14, 0, 0])), (.75, ajoute(x, torse=[2, 0, 0], tete=[2, -2, -10], piedD=[6, 0, 0]))], True)
    return C


# ------------------------------------------------------------------ squelette
class Corps:
    """Calcule la position des os pour une pose. `os_` : nom -> (parent, tête, queue) dans le repère du module."""

    coudes = True                                     # un coude trop haut retombe ; les ennemis, eux, le cherchent avec leur arme

    def __init__(self, os_, points=None, poids=None):
        self.os = os_
        self.dir = {k: unit(b - a) for k, (_, a, b) in os_.items()}
        self.points, self.poids = points, poids
        bas = np.array([0, 0, -1.])
        self.bras = {c: (aligner(self.dir["bras." + c], bas), aligner(self.dir["avantbras." + c], bas)) for c, _ in COTES}
        lieu = lambda n: np.array(os_[n][1], float)
        self.epaule = {c: lieu("bras." + c) for c, _ in COTES}
        self.longueurs = {c: (np.linalg.norm(lieu("avantbras." + c) - lieu("bras." + c)), np.linalg.norm(lieu("main." + c) - lieu("avantbras." + c))) for c, _ in COTES}
        self.jambe = {c: (aligner(self.dir["cuisse." + c], bas), aligner(self.dir["mollet." + c], bas)) for c, _ in COTES}

    def monde(self, L, base):
        R, T = {}, {}
        for n, (parent, a, _) in self.os.items():
            l = L.get(n, np.eye(3))
            if parent is None:
                R[n], T[n] = l, a + base
            else:
                R[n] = R[parent] @ l
                T[n] = T[parent] + R[parent] @ (a - self.os[parent][1])
        return R, T

    def un_bras(self, P, c, s):
        """Les os d'un bras, de l'épaule au bout des doigts."""
        L = {}
        p, e, y = P["bras" + c]
        A, B = self.bras[c]
        W, vrille = articulations.bras(rz(s * y) @ rx(p) @ ry(-s * e), s)      # bras voulu, par rapport au torse
        K = rx(-articulations.charniere(P["coude" + c][0], articulations.COUDE))
        voulue = np.eye(3)
        if self.coudes and "place" + c not in P:                                              # un geste écrit en places a déjà choisi son coude (tendre.py)
            avant = W @ K
            W, vrille = articulations.bras(articulations.coude_lourd(W, P["coude" + c][0], self.epaule[c], *self.longueurs[c], s), s)
            voulue = (W @ K).T @ avant                                        # le coude retombe, mais la main reste tournée pareil
        elif self.coudes and P["place" + c][0] > 1:                           # mais d'une pose à l'autre, il peut encore frôler le corps
            avant = W @ K
            W, vrille = articulations.bras(articulations.sorti_du_corps(W, P["coude" + c][0], self.epaule[c], *self.longueurs[c]), s)
            voulue = (W @ K).T @ avant
        haut = np.clip((math.degrees(math.acos(np.clip((W @ [0, 0, -1.])[2] * -1, -1, 1))) - 30) / 150, 0, 1)
        E = melange(np.eye(3), aligner(np.array([s * .55, 0, -.83]), unit(W @ [0, 0, -1.]) + np.array([s * .3, 0, 0])), .34 * haut)   # l'épaule accompagne le bras levé
        av, ha = P["epaule" + c]
        E = articulations.clavicule(rz(-s * av) @ ry(-s * ha) @ E, s)
        L["epaule." + c] = E
        L["bras." + c] = E.T @ W @ A
        L["deltoide." + c] = A.T @ articulations.rot(np.array([0, 0, s * vrille * (1 - articulations.PART_DU_DELTOIDE)])) @ A
        mx, my, mz = P["main" + c]
        tourne, plie = articulations.poignet(voulue @ rz(s * mz) @ rx(mx) @ ry(-s * my), s)
        L["avantbras." + c] = A.T @ K @ tourne @ B
        L["main." + c] = B.T @ plie @ B
        f = float(np.clip(P["poing" + c][0], 0, 1))
        L["doigts." + c], L["bouts." + c], L["pouce." + c] = ry(s * 84 * f), ry(s * 88 * f), rx(38 * f) @ ry(-s * 8 * f)
        return L

    def poser(self, P):
        L = {}
        for n in ("bassin", "dos", "torse", "tete"):
            x, y, z = P[n]
            L[n] = rz(z) @ ry(y) @ rx(x)
        L["cou"], L["tete"] = articulations.tete(L["tete"])
        base = np.array([P["depl"][0], -P["depl"][1], P["depl"][2]])
        for c, s in COTES:
            L |= self.un_bras(P, c, s)
            al, ar, bl, br = P["aile" + c]
            L["aile1." + c], L["aile2." + c] = rz(s * ar) @ ry(-s * al), rz(s * br) @ ry(-s * bl)
        L["bassin"], L["dos"], L["torse"], tourne = self.bassin_suit(P, L, base)
        R, T = self.monde(L, base)
        for c, s in COTES:
            A, B = self.jambe[c]
            p, e, y = P["cuisse" + c]
            W = articulations.cuisse(tourne.T @ rz(s * y) @ rx(p) @ ry(-s * e), s)
            K = rx(articulations.charniere(P["genou" + c][0], articulations.GENOU))
            fx, fy, fz = P["pied" + c]
            libre = W @ A, A.T @ K @ B, B.T @ articulations.pied(rz(s * fy) @ rx(fx) @ ry(-s * fz))
            k = float(np.clip(P["cale" + c][0], 0, 1))
            if k > 0:
                calee = self.caler(P, c, s, R["bassin"], T["cuisse." + c])
                libre = [melange(a, b, k * k * (3 - 2 * k)) for a, b in zip(libre, calee)]
            L["cuisse." + c], L["mollet." + c], L["pied." + c] = libre
            L["pointe." + c] = rx(-k * float(np.clip(P["plante" + c][0], 0, 42)))      # la semelle plie sur la pointe
            # jambe pliée : la toile se resserre autour de l'os au lieu de garder la largeur du repos
            f = math.degrees(math.acos(np.clip((np.trace(L["mollet." + c]) - 1) / 2, -1, 1)))
            g = np.clip((f - 14) / 56, 0, 1)
            g = max(g * g * (3 - 2 * g), float(P["serre"][0]))
            for n, k in (("toile1.", 1 - .12 * g), ("toile2.", 1 - .24 * g), ("bas.", 1 - .22 * g)):
                L.setdefault("ampleur", {})[n + c] = k
                if n != "bas.":
                    u = np.outer(self.dir[n + c], self.dir[n + c])
                    L[n + c] = u + k * (np.eye(3) - u)
        return L, base

    def bassin_suit(self, P, L, base):
        """Une jambe levée plus haut que ne va la hanche fait basculer le bassin ; le dos s'arrondit d'autant, et les épaules restent où on les a mises."""
        R, T = self.monde(L, base)
        plus = []
        for c, s in COTES:
            k = float(np.clip(P["cale" + c][0], 0, 1))
            p, e, y = P["cuisse" + c]
            v = (1 - k) * articulations.de_trop((rz(s * y) @ rx(p) @ ry(-s * e))[:, 2] * -1, s) if k < 1 else 0
            if k > 0:
                d, _, ca, vers, _, _ = self.cheville(P, c, s, R["bassin"], T["cuisse." + c])
                v = v + k * .6 * articulations.de_trop(articulations.vers_le_genou(d, ca, vers, s, False)[:, 2] * -1, s)
            plus.append(v)
        v = np.maximum(0, np.maximum(*plus)) + np.minimum(0, np.minimum(*plus))
        n = np.linalg.norm(v)
        if n < .01:
            return L["bassin"], articulations.tronc("dos", L["dos"]), articulations.tronc("torse", L["torse"]), np.eye(3)
        v = v * articulations.LE_BASSIN_SUIT * math.tanh(n / articulations.LE_BASSIN_SUIT) / n
        tourne = articulations.rot(v)
        dos = articulations.rot(-.6 * v) @ L["dos"]
        return L["bassin"] @ tourne, articulations.tronc("dos", dos), articulations.tronc("torse", dos.T @ tourne.T @ L["dos"] @ L["torse"]), tourne

    def cheville(self, P, c, s, Rb, H):
        """Où est la cheville voulue, vue de la hanche : sa direction, sa distance, et de combien le genou s'en écarte."""
        x, a, h = P["pas" + c]
        rep = self.os["pied." + c][1]
        but = np.array([s * x, rep[1] - a, h])
        l1 = np.linalg.norm(self.os["mollet." + c][1] - self.os["cuisse." + c][1])
        l2 = np.linalg.norm(rep - self.os["mollet." + c][1])
        yaw = P["plante" + c][1]
        d = Rb.T @ (but - H)                                          # tout se passe dans le bassin : il peut tourner comme il veut, le genou reste devant lui
        # Une cheville demandée trop près de la hanche s'écarte vers le bas : elle ne passe jamais au travers.
        court = math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(math.radians(180 - articulations.GENOU[1] * .97)))
        d = d + unit(np.array([0, -.25, -1])) * max(0, court - np.linalg.norm(d))
        n = min(np.linalg.norm(d), (l1 + l2) * .9985)
        d = unit(d)
        vers = Rb.T @ rz(s * (yaw * .8 + 4)) @ np.array([0, -1., 0])
        ca = np.clip((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1)
        return d, n, ca, vers, l1, l2

    def caler(self, P, c, s, Rb, H):
        """Jambe pliée pour que la cheville tombe exactement où on la veut."""
        d, n, ca, vers, l1, l2 = self.cheville(P, c, s, Rb, H)
        pit, yaw, rol = P["plante" + c]
        W1 = articulations.cuisse(articulations.vers_le_genou(d, ca, vers, s), s)
        # De là où la hanche a bien voulu mettre le genou, le tibia va vers la cheville, autant qu'une charnière le peut.
        q = W1.T @ (d * n) - np.array([0, 0, -l1])
        g = math.degrees(math.atan2(q[1], -q[2]))
        K = rx(articulations.charniere(g + 360 if g < -100 else g, articulations.GENOU))
        A, B = self.jambe[c]
        F = articulations.pied((W1 @ K).T @ Rb.T @ rz(s * yaw) @ rx(pit) @ ry(-s * rol))
        return W1 @ A, A.T @ K @ B, B.T @ F

    def bas(self, R, T):
        """Hauteur du point le plus bas du corps."""
        z = np.zeros(len(self.points))
        for n, w in self.poids.items():
            z += w * ((self.points - self.os[n][1]) @ R[n][2] + T[n][2])
        return z.min()


# ------------------------------------------------------------------ pièces souples
# nom : (raideur, amortissement, angle maximal, prise au vent, poids)
SOUPLES = {"arriere": (170, 13, 26, 1.1, .45), "cote.G": (190, 13, 17, .9, .35), "cote.D": (190, 13, 17, .9, .35), "frange": (260, 15, 10, 1.0, .25), "epi": (150, 8, 48, 1.4, .3),
           "sac": (210, 13, 26, .5, .7), "manche.G": (300, 12, 10, .5, .5), "manche.D": (300, 12, 10, .5, .5), "capuchon": (130, 9, 30, 1.0, .6), "cordon.G": (110, 7, 60, .9, 1.0), "cordon.D": (104, 7, 60, .9, 1.0), "pan": (120, 7, 55, .8, .9),
           "bas.G": (330, 17, 17, .5, .5), "bas.D": (330, 17, 17, .5, .5),
           "meche1": (230, 11, 34, .9, .1), "meche2": (180, 9, 42, 1.1, .1), "meche3": (140, 8, 48, 1.2, .1), "meche4": (110, 7, 54, 1.4, .1)}
PESANTEUR = 9.81 * 948 / 1.70


def calculer(corps, clip):
    """Toutes les images d'un clip : rotations locales par os et déplacement de la racine."""
    fn, duree, boucle, vitesse = clip
    n = round(duree * IPS)
    images = []
    for i in range(n + (0 if boucle else 1)):
        P = fn(i / n)
        L, base = corps.poser(P)
        k = float(np.clip(P["sol"][0], 0, 1))
        if k > 0:
            R, T = corps.monde(L, base)
            base = base - np.array([0, 0, k * corps.bas(R, T)])
        elif base[2] < 260:                               # rien ne passe sous le sol : à l'impulsion, c'est le pied qui pousse le corps
            R, T = corps.monde(L, base)
            base = base + np.array([0, 0, max(0, -6 - corps.bas(R, T))])
        images.append((L, base))
    os_ = corps.os
    etat = {}
    tours = 4 if boucle else 1
    h = 1 / IPS / 6
    vent = np.array([0, 1., 0]) * min(vitesse, 7) * 620
    sortie = [None] * len(images)
    suite = [(0, None)] * (0 if boucle else 30) + [(i, k) for k in range(tours) for i in range(len(images))]
    for i, k in suite:
        L, base = dict(images[i][0]), images[i][1]
        for nom, (raide, amorti, limite, prise, lourd) in SOUPLES.items():
            if nom not in os_:
                continue
            chaine, p = [], os_[nom][0]
            while p:
                chaine.append(p)
                p = os_[p][0]
            R, T = np.eye(3), base.copy()
            for q in reversed(chaine):
                pp = os_[q][0]
                T = T + (R @ (os_[q][1] - os_[pp][1]) if pp else os_[q][1])
                R = R @ L.get(q, np.eye(3))
            O = T + R @ (os_[nom][1] - os_[os_[nom][0]][1])
            long = np.linalg.norm(os_[nom][2] - os_[nom][1])
            D = R @ corps.dir[nom]
            but = O + D * long
            if nom not in etat:
                etat[nom] = [but.copy(), np.zeros(3), but.copy()]
            pos, vit, but0 = etat[nom]
            pesant = (np.array([0, 0, -1.]) - R @ np.array([0, 0, -1.])) * PESANTEUR * lourd
            w = vent * prise * (1 + .3 * math.sin(i * .9 + len(nom)) * (0 if boucle else 1))
            for j in range(6):
                b = but0 + (but - but0) * (j + 1) / 6
                vit += ((b - pos) * raide + pesant + w) * h
                vit *= math.exp(-amorti * h)
                pos += vit * h
            e = unit(pos - O)
            ang = math.degrees(math.acos(np.clip(e @ D, -1, 1)))
            if ang > limite:
                e = melange(np.eye(3), aligner(D, e), limite / ang) @ D
            pos[:] = O + e * long
            etat[nom] = [pos, vit, but]
            L[nom] = R.T @ aligner(D, e) @ R
        if k is not None:
            sortie[i] = (L, base)
    if boucle:
        sortie.append(sortie[0])
    return sortie
