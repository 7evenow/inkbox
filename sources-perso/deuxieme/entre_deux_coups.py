"""Ce qu'elle fait entre deux coups : attendre le suivant, en prendre un, bondir sur quelqu'un."""
import numpy as np
from bagarre import P, pieds

# Basse, les épaules qui roulent, les poings ouverts puis serrés. Rien de sage.
GARDE = P((-10, 20, -84), 22, -4, -30, bosse=12, g=(90, 250, 700), d=(-140, 140, 600), cg=(200, 120, 570), cd=(-260, 0, 560), **pieds((112, 130, 68), (116, -120, 76), (0, 12, 0), (8, 44, 0)))


def bouge(mains=(0, 0, 0), **r):
    """Sa garde, un peu ailleurs."""
    q, lieux = GARDE
    q = dict(q)
    for k, v in r.items():
        q[k] = list(np.array(q[k], float) + v)
    return q, {k: tuple(np.array(v, float) + np.array(mains) * (1 if k in ("g", "cg") else .7) + q["depl"] - GARDE[0]["depl"]) for k, v in lieux.items()}


def entre_deux(a):
    a.ajout("Garde de rue", 1.2, [
        (0, GARDE),
        (.25, bouge((8, 16, -20), depl=[18, 8, -22], torse=[3, 3, 6], tete=[-2, -3, -6])),
        (.5, bouge((0, -8, 18), depl=[32, 0, 8], bassin=[-1, 4, 2], torse=[-2, 2, 4], tete=[2, -4, -4])),
        (.75, bouge((-10, 8, -6), depl=[10, -8, -16], torse=[2, -2, -4], tete=[-2, 2, 5]))], boucle=True, vent=1)

    # Un coup la prend au visage : sa tête part, son pied recule d'un pas, et elle revient dessus. Le coup vient de sa gauche ; le jeu a le miroir.
    a.ajout("Sonnee", .42, [
        (0, GARDE),
        (.12, P((-60, -50, -86), -18, -22, -58, regarde=-46, menton=-8, g=(150, 130, 540), d=(-280, -40, 620), poing=.4, **pieds((112, 100, 78), (116, -150, 70), (12, 12, 0), (4, 48, 0)))),
        (.4, P((-54, -80, -134), 8, -26, -50, regarde=-26, menton=6, g=(130, 180, 560), d=(-240, -10, 510), poing=.7, **pieds((112, 70, 70), (122, -240, 72), (0, 12, 0), (6, 50, 0)))),
        (1, GARDE)], vent=2)

    # Le bond : une seule explosion sèche dans le dos, et elle est sur lui. Ramassée, l'épaule la première, le poing droit déjà armé, le pied gauche qui cherche le sol devant.
    a.ajout("Bond de rue", .34, [
        (0, P((0, 0, -120), 36, 0, -20, g=(210, 90, 440), cg=(236, -70, 560), d=(-200, -140, 460), cd=(-216, -200, 610), **pieds((100, 110, 68), (106, -130, 96), (0, 10, 0), (34, 30, 0)))),
        (.22, P((0, 60, -40), 52, 0, -50, menton=0, bosse=14, g=(110, 270, 520), cg=(210, 60, 560), d=(-230, -170, 480), cd=(-230, -200, 640), poingG=.4, caleG=0, caleD=0, cuisseG=[-84, 8, 0], genouG=112, piedG=[20], cuisseD=[14, 10, 0], genouD=50, piedD=[54])),
        (.62, P((0, 70, -30), 36, -8, -70, bosse=14, g=(120, 300, 560), cg=(220, 90, 590), d=(-240, -160, 520), cd=(-240, -190, 670), poingG=.4, caleG=0, caleD=0, cuisseG=[-104, 8, 0], genouG=92, piedG=[2], cuisseD=[0, 12, 0], genouD=86, piedD=[48])),
        (1, P((-24, 70, -130), 26, -16, -78, bosse=14, g=(120, 300, 580), cg=(220, 100, 590), d=(-236, -150, 500), cd=(-240, -190, 640), poingG=.4, **pieds((108, 200, 68), (114, -130, 92), (-6, 10, 0), (24, 50, 0))))], vent=8)
