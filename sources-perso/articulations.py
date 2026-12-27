"""Les articulations du squelette commun : ce que chacune peut faire, et ce qui l'empêche d'aller plus loin. Tous les persos passent par ici, image par image (`Corps.poser`, dans animations.py).

Les amplitudes sont celles d'un vrai corps, un peu larges, comme chez un acrobate. Près de sa limite, une articulation freine au lieu de buter : le mouvement reste rond.
Repère : X vers la gauche du perso, -Y devant, Z en haut. Angles en degrés, comptés depuis le repos. Pour un membre, `s` vaut 1 à gauche, -1 à droite : « dehors » s'éloigne du corps des deux côtés.

  - Le bras et la cuisse ont une boule : la direction du membre (deux angles), puis sa vrille autour de lui-même. Les deux se limitent à part, sinon l'épaule et la hanche se retournent.
  - Le coude et le genou sont des charnières : un seul angle, un seul sens.
  - La clavicule monte avec le bras, et la moitié de la vrille du bras se perd le long du deltoïde : c'est ce qui garde une épaule ronde.
  - La tête partage tout ce qu'elle fait avec le cou.
"""
import math

import numpy as np

BAS = np.array([0, 0, -1.])
# Autour de X, de Y et de Z, dans un sens puis dans l'autre. (Penché devant, penché derrière), (de côté), (tour).
TRONC = {"dos": ((45, 32), (32, 32), (36, 36)), "torse": ((42, 34), (30, 30), (46, 46))}
TETE = ((58, 72), (46, 46), (82, 82))              # la tête et son cou, ensemble
PART_DU_COU = .42
CLAVICULE = ((24, 24), (48, 18), (44, 30))         # (roulée), (levée, baissée), (devant, derrière)
COUDE, GENOU = (0, 148), (0, 150)
POIGNET = ((78, 72), (32, 26))                     # (plié vers la paume, cassé vers le dos), (vers le petit doigt, vers le pouce)
AVANT_BRAS = 82                                    # la paume se retourne : c'est tout l'avant-bras qui vrille
PART_DE_L_AVANT_BRAS = .5
VRILLE_DU_BRAS = (105, 100)                        # vers l'intérieur, vers l'extérieur
PART_DU_DELTOIDE = .5
HANCHE = ((138, 95), (85, 32))                     # (levée devant, derrière), (écartée, croisée). Derrière, bien plus qu'un vrai corps : ses fentes de combat sont immenses
CROISEE_DERRIERE = 80                              # derrière, elle passe sans toucher l'autre jambe
VRILLE_DE_LA_CUISSE = (48, 52)
CHEVILLE = ((58, 44), (30, 30), (34, 34))          # (pointe tendue, pointe levée), (couchée de côté), (tournée)
DOUX = .8                                          # à partir de là, elle freine


def rot(v):
    """Rotation d'un vecteur : son axe, et sa longueur en degrés."""
    a = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    if a < 1e-9:
        return np.eye(3)
    x, y, z = v[0] / a, v[1] / a, v[2] / a
    a = math.radians(a)
    c, s = math.cos(a), math.sin(a)
    t = 1 - c
    return np.array([[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]])


def vecteur(R):
    """L'inverse de `rot`, de 0 à 180 degrés."""
    w = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    sinus = math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]) / 2
    a = math.atan2(sinus, (R[0, 0] + R[1, 1] + R[2, 2] - 1) / 2)                 # juste aussi pour un angle minuscule : un calcul qui cherche un bras avance à tout petits pas
    if a < 1e-14:
        return np.zeros(3)
    if math.pi - a < 1e-3:                         # demi-tour : l'axe se lit autrement
        k = np.maximum(0, (np.diag(R) + 1) / 2) ** .5
        i = int(np.argmax(k))
        v = (R[i] + np.eye(3)[i]) / (2 * k[i])
        v = v if v @ w >= 0 else -v
        return v / np.linalg.norm(v) * math.degrees(a)
    return w / (2 * sinus) * math.degrees(a)


def aligner(a, b):
    """La plus petite rotation qui amène la direction a sur b."""
    v, c = np.cross(a, b), float(a @ b)
    if c < -.99999:
        return rot(np.array([180., 0, 0]))
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def frein(r, doux=DOUX):
    """De quoi multiplier ce qui est à la part `r` de sa limite, pour ne jamais la passer."""
    return 1. if r <= doux else (doux + (1 - doux) * math.tanh((r - doux) / (1 - doux))) / r


def part(v, bornes):
    """À quelle part de ses limites est ce vecteur : 1, il y est."""
    return math.sqrt(sum((x / (b[0] if x >= 0 else b[1])) ** 2 for x, b in zip(v, bornes)))


def boule(R, bornes):
    v = vecteur(R)
    return rot(v * frein(part(v, bornes)))


def charniere(a, bornes):
    m, d = (bornes[0] + bornes[1]) / 2, (bornes[1] - bornes[0]) / 2
    x = (float(a) - m) / d
    k = .94                                        # une jambe tendue l'est vraiment
    return m + d * (x if abs(x) <= k else math.copysign(k + (1 - k) * math.tanh((abs(x) - k) / (1 - k)), x))


def autour(R, axe):
    """De combien R tourne autour de cet axe, en degrés."""
    w = 1 + R[0, 0] + R[1, 1] + R[2, 2]
    v = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    return math.degrees(2 * math.atan2(float(v @ axe), w)) if w > 1e-9 or abs(v @ axe) > 1e-9 else 0.


def vrille(R, axe):
    """`autour`, entre -180 et 180."""
    return (autour(R, axe) + 180) % 360 - 180


# ------------------------------------------------------------------ le tronc et la tête
def tronc(nom, R):
    return boule(R, TRONC[nom])


def tete(R):
    """Le cou, puis la tête : à eux deux, ils font R."""
    R = boule(R, TETE)
    cou = rot(vecteur(R) * PART_DU_COU)
    return cou, cou.T @ R


# ------------------------------------------------------------------ le bras
# Bras tendu entre devant et dehors, l'avant-bras plié monte vers le visage : le milieu de ce que peut l'épaule. De là, le bras va partout où il peut aller sans se vriller.
def _milieu(s):
    return np.array([s * math.sin(math.radians(45)), -math.cos(math.radians(45)), 0])


MILIEU = {s: _milieu(s) for s in (1, -1)}
SANS_VRILLE = {s: aligner(BAS, MILIEU[s]) for s in (1, -1)}


def epaule_libre(d, s):
    """Comment est tourné le bras quand il va dans la direction d sans forcer."""
    return aligner(MILIEU[s], d) @ SANS_VRILLE[s]


def _plus(x, mini, large=.12):
    """Au moins `mini`, en arrondissant."""
    t = (x - mini) / large
    return x if t > 6 else mini + large * math.log1p(math.exp(max(-40, t)))


def direction_du_bras(d, s):
    """Le bras ne passe pas derrière la tête, ni dans le dos, ni dans la poitrine."""
    dehors, devant, haut = s * d[0], -d[1], d[2]
    for _ in range(3):
        # Loin derrière quand il pend, presque pas quand il est à l'horizontale, un peu au-dessus de la tête.
        recule = np.interp(haut, [-1, -.62, 0, .7, 1], [-.95, -.8, -.42, -.34, -.3])
        # Il croise devant la poitrine, pas dans le dos.
        croise = np.interp(devant, [-.8, -.2, .2, .7, 1], [.06, -.04, -.3, -.68, -.7])
        devant, dehors = _plus(devant, recule, .05), _plus(dehors, croise, .05)
        n = math.sqrt(dehors * dehors + devant * devant + haut * haut)
        dehors, devant, haut = dehors / n, devant / n, haut / n
    return np.array([s * dehors, -devant, haut])


def bras(W, s):
    """Le bras voulu par rapport au torse, ramené à ce que peut l'épaule. Rend le bras, et sa vrille."""
    d = W @ BAS
    d = d / np.linalg.norm(d)
    bon = direction_du_bras(d, s)
    W = aligner(d, bon) @ W
    libre = epaule_libre(bon, s)
    v = s * vrille(libre.T @ W, BAS)               # positif : vers l'intérieur
    juste = v * frein(abs(v) / VRILLE_DU_BRAS[0 if v >= 0 else 1])
    return libre @ rot(BAS * s * juste), juste


COUDE_SOUS_L_EPAULE = 6                            # en pixels : plus haut que ça, il retombe, sauf si la main est plus haute encore
RETOMBE = 100                                      # autant qu'il peut retomber, en degrés
EPAISSEUR = 14                                     # l'avant-bras entre un peu dans la manche et le sweat ; au-delà, il s'écarte


def coude_lourd(W, coude, epaule, l1, l2, s):
    """Un coude pend sous la ligne de l'épaule à la main, par son propre poids. La main reste où elle est ; puis `sorti_du_corps`.
    `epaule` : où elle est, vue depuis le torse au repos. `l1`, `l2` : les longueurs du bras et de l'avant-bras."""
    pli = math.radians(charniere(coude, COUDE))
    avant = np.array([0, -math.sin(pli), -math.cos(pli)])          # l'avant-bras, vu depuis le bras
    d, f = W @ BAS, W @ avant
    main = l1 * d + l2 * f
    n = np.linalg.norm(main)
    axe = main / n
    creux = l1 * d - axe * (l1 * d @ axe)
    r = np.linalg.norm(creux)
    if r > 1:
        bas = BAS - axe * (BAS @ axe)                               # par où il pend
        b = np.linalg.norm(bas)
        if b > .05:
            u = bas / b
            angle = math.atan2(axe @ np.cross(u, creux), u @ creux)
            permis = COUDE_SOUS_L_EPAULE + .6 * max(0, main[2])
            cosinus = ((l1 * d @ axe) * axe[2] - permis) / (r * b)   # à quel point il doit pendre pour ne pas dépasser
            juste = math.acos(min(1, max(-1, cosinus)))
            trop = max(0, abs(angle) - juste) * min(1, (b - .05) / .25) * min(1, r / 40)
            trop *= min(1, (math.pi - abs(angle)) / .5)             # juste au-dessus, il ne sait pas de quel côté tomber
            trop = math.radians(RETOMBE) * math.tanh(trop / math.radians(RETOMBE))
            W = rot(axe * -math.degrees(math.copysign(trop, angle))) @ W
    return sorti_du_corps(W, coude, epaule, l1, l2)


def sorti_du_corps(W, coude, epaule, l1, l2):
    """L'avant-bras et la main sortent du corps s'ils y entrent : tout le bras s'écarte depuis l'épaule."""
    pli = math.radians(charniere(coude, COUDE))
    avant = np.array([0, -math.sin(pli), -math.cos(pli)])
    for _ in range(3):
        d, f = W @ BAS, W @ avant
        points = epaule + l1 * d + f * l2 * np.array([[.35], [.7], [1.], [1.25]])
        prof, sortie = dedans(points)
        i = int(prof.argmax())
        if prof[i] <= EPAISSEUR:
            break
        levier = points[i] - epaule
        W = rot(np.degrees(np.cross(levier, sortie[i])) * .8 * (prof[i] - EPAISSEUR) / max(60 ** 2, levier @ levier)) @ W
    return W


def clavicule(E, s):
    x, y, z = vecteur(E)
    x, y, z = np.array([x, -s * y, -s * z]) * frein(part((x, -s * y, -s * z), CLAVICULE))
    return rot(np.array([x, -s * y, -s * z]))


def poignet(M, s):
    """La main voulue par rapport à l'avant-bras : la part de l'avant-bras qui vrille, et le reste au poignet."""
    axe = np.array([0, 0, 1.])
    t = vrille(M, axe)
    t = t * frein(abs(t) / AVANT_BRAS)
    x, y, _ = vecteur(M @ rot(axe * vrille(M, axe)).T)
    k = frein(part((x, s * y), POIGNET))
    plie = rot(np.array([x * k, y * k, 0]))
    return rot(axe * t * PART_DE_L_AVANT_BRAS), rot(axe * -t * PART_DE_L_AVANT_BRAS) @ plie @ rot(axe * t)


# ------------------------------------------------------------------ la jambe
def _hanche(leve, ecarte):
    """À quelle part de ses limites est la hanche : 1, elle y est. Vaut pour plusieurs cuisses à la fois."""
    derriere = np.clip(-leve / 30, 0, 1)
    croisee = HANCHE[1][1] + (CROISEE_DERRIERE - HANCHE[1][1]) * derriere * derriere * (3 - 2 * derriere)
    return np.hypot(leve / np.where(leve >= 0, *HANCHE[0]), ecarte / np.where(ecarte >= 0, HANCHE[1][0], croisee))


def direction_de_la_cuisse(d, s):
    """Le fémur dans le bassin : il monte devant, un peu derrière, s'écarte, et croise à peine."""
    x, y, _ = vecteur(aligner(BAS, d))             # x négatif : devant ; s * y négatif : dehors
    k = frein(float(_hanche(-x, -s * y)), .88)
    return rot(np.array([x * k, y * k, 0])) @ BAS


def cuisse_libre(d, s):
    """Comment est tournée la cuisse quand elle va dans la direction d sans forcer : le devant du genou regarde devant quand elle pend, en haut quand elle est à l'horizontale."""
    dehors, avant = s * d[0], -d[1]
    haut = math.sqrt(max(0, 1 - d[2] * d[2])) * math.tanh((avant + .45 * abs(dehors)) / .12)
    devant = np.array([0, d[2], haut])             # du devant quand elle pend, du haut quand elle se lève
    devant = devant - d * (d @ devant)
    devant = devant / np.linalg.norm(devant)
    return np.stack([np.cross(devant, d), -devant, -d], 1)


def cuisse(W, s):
    d = W @ BAS
    d = d / np.linalg.norm(d)
    bon = direction_de_la_cuisse(d, s)
    W = aligner(d, bon) @ W
    libre = cuisse_libre(bon, s)
    v = s * vrille(libre.T @ W, BAS)
    return libre @ rot(BAS * s * v * frein(abs(v) / VRILLE_DE_LA_CUISSE[0 if v >= 0 else 1]))


GENOUX = np.arange(-120, 121, 5.)                  # les places qu'on essaie pour le genou, autour de la ligne de la hanche à la cheville


def vers_le_genou(d, ca, vers, s, gene=True):
    """La cuisse qui mène à une cheville placée dans la direction d. `ca` : le cosinus de l'angle entre les deux. Le genou va devant, un peu vers là où pointe le pied (`vers`).
    Quand la hanche ne peut pas monter plus haut, il s'ouvre sur le côté, comme quand on s'accroupit. Tout est vu depuis le bassin. `gene` : sans, il va tout droit, quoi qu'en dise la hanche."""
    devant = -cuisse_libre(d, s)[:, 1]
    cote = np.cross(d, devant)
    x, y = float(vers @ devant), float(vers @ cote)
    tour = math.degrees(math.atan2(y, x))
    tour = 38 * math.tanh(.65 * tour / 38) * min(1, (180 - abs(tour)) / 70) * min(1, math.hypot(x, y) / .5)      # au-delà, c'est le pied qui pivote
    if gene:
        tour = _s_ouvre(d, ca, devant, cote, tour, s)
    v = rot(d * tour) @ devant
    g = d * ca + v * math.sqrt(1 - ca * ca)
    axe = np.cross(v, d)
    return np.stack([axe, np.cross(-g, axe), -g], 1)


def _s_ouvre(d, ca, devant, cote, tour, s):
    # Sans gêne, c'est là. Sinon, autour de la place la moins gênée, une moyenne : le genou glisse, il ne saute pas.
    a = np.radians(GENOUX)[:, None]
    genoux = d * ca + (devant * np.cos(a) + cote * np.sin(a)) * math.sqrt(1 - ca * ca)
    croise = np.stack([genoux[:, 1], -genoux[:, 0]], 1)                          # l'axe de `aligner(BAS, genou)`, qui est horizontal
    r = np.degrees(np.arccos(np.clip(-genoux[:, 2], -1, 1)))[:, None]
    croise = croise / np.maximum(np.linalg.norm(croise, axis=1, keepdims=True), 1e-9) * r
    leve, ecarte = -croise[:, 0], -s * croise[:, 1]
    hanche = _hanche(leve, ecarte)
    cout = ((GENOUX - tour) / 18) ** 2 + (np.maximum(0, hanche - .88) / .06) ** 2
    p = np.exp(-(cout - cout.min()) / 2 - ((GENOUX - GENOUX[cout.argmin()]) / 40) ** 2)
    return float((p * GENOUX).sum() / p.sum())


LE_BASSIN_SUIT = 42                                # au plus


def de_trop(g, s):
    """Ce que cette cuisse demande de plus que sa hanche : le bassin tournera d'autant. `g` : sa direction."""
    v = vecteur(aligner(BAS, g))
    r = float(_hanche(-v[0], -s * v[1]))
    return v * max(0, 1 - .86 / r) if r > .86 else np.zeros(3)


def pied(F):
    return boule(F, CHEVILLE)


# ------------------------------------------------------------------ le volume du corps
# Ce que l'axe d'un bras ne traverse pas, vu depuis le torse au repos : (milieu, demi-tailles). Un peu plus que le corps, pour que le bras ait son épaisseur.
VOLUMES = (((0, 2, 560), (92, 92, 165)), ((0, 4, 455), (112, 90, 90)), ((0, 0, 690), (84, 88, 80)), ((0, -6, 862), (98, 108, 112)))


def dedans(p):
    """De combien ces points entrent dans le corps, en pixels, et par où en sortir. `p` : (..., 3), vu depuis le torse au repos."""
    p = np.asarray(p, float)
    prof, sortie = np.zeros(p.shape[:-1]), np.zeros(p.shape)
    for milieu, taille in VOLUMES:
        q = (p - milieu) / taille
        r = np.sqrt((q ** 4).sum(-1)) ** .5 if taille[2] > 150 else np.sqrt((q ** 2).sum(-1))
        n = q / taille
        n = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        e = np.maximum(0, 1 - r) * np.minimum(taille[0], taille[1])
        plus = e > prof
        prof, sortie = np.where(plus, e, prof), np.where(plus[..., None], n, sortie)
    return prof, sortie
