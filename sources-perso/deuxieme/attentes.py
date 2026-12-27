"""Ce qu'elle fait quand on la laisse tranquille. Une bagarreuse qui s'ennuie vite : déhanchée, un poing sur la hanche, puis elle se cherche de quoi s'occuper.

Les appuis et les transferts de poids viennent de vraies personnes qui attendent (Carnegie Mellon 137_28, 137_41 : un poids sur une jambe, les mains à la hanche),
et l'étirement d'un vrai bâillement (111_32). Les instants où ça claque sont repris dans `affichage/attentes.ts`.
"""
import numpy as np
from animations import complet
from bagarre import P, pieds

# Le poids sur sa jambe droite, la gauche lâche, devant et le pied ouvert.
APPUIS = pieds((112, 72, 68), (68, -24, 68), (0, 30, 0), (0, 10, 0))


def debout(dx=-34, dz=-14, avant=-3, gauche=4, tour=5, regarde=0, menton=-4, bosse=6, d=(-168, 6, 396), cd=(-196, -46, 524), g=None, cg=None, ouvre=.25, **r):
    """Sa façon à elle d'attendre : le poing gauche sur la hanche, qui suit ses hanches, le bras droit qui pend."""
    g = g or (86 + dx + 34, -4, 464 + dz + 14)
    cg = cg or (228 + dx + 34, -66, 556 + dz + 14)
    reglages = dict(poingG=.9, poingD=ouvre, hanches=-7) | r
    return P((dx, 0, dz), avant, gauche, tour, regarde, menton=menton, bosse=bosse, g=g, cg=cg, d=d, cd=cd, **APPUIS, **reglages)


def derriere_la_tete(a, ou, avant, gauche, mains, coudes, menton, bosse=4, **r):
    """Les doigts croisés sur la nuque, sous ses macarons : où qu'aille sa tête, ses mains y sont."""
    jambes = pieds((104, 34, 68), (92, -30, 68), (0, 22, 0), (0, 14, 0))
    q, _ = P(ou, avant, gauche, 0, menton=menton, bosse=bosse, poing=.15, **jambes, **r)
    corps = a.bagarre.corps
    R, T = corps.monde(*corps.poser(complet(q)))

    def la(os, cote, devant, haut):
        x, y, z = T[os] + R[os] @ np.array([cote, -devant, haut], float)
        return float(x), float(-y), float(z)
    (mc, md, mh), (cc, cd, ch) = mains, coudes
    return q, dict(g=la("tete", mc, md, mh), d=la("tete", -mc, md, mh), cg=la("torse", cc, cd, ch), cd=la("torse", -cc, cd, ch))


def attentes(a):
    # Elle respire, fait passer son poids, regarde à gauche, à droite. Rien ne s'arrête tout à fait.
    a.ajout("Son attente", 6.4, [
        (0, debout()),
        (.2, debout(dz=-8, avant=-6, bosse=13, menton=-7, d=(-174, 8, 404))),
        (.4, debout(dx=-40, dz=-18, tour=8, regarde=30, menton=-2, gauche=6)),
        (.56, debout(dx=-16, dz=-10, gauche=-1, tour=1, regarde=16, avant=-1, d=(-160, 24, 398))),
        (.72, debout(dx=-24, dz=-6, gauche=1, avant=-6, bosse=13, regarde=-6, menton=-8, d=(-172, 14, 406))),
        (.86, debout(dx=-42, dz=-19, regarde=-24, tour=2, gauche=6, menton=0))], boucle=True)

    # Le poing dans la paume. Une fois pour se réveiller, une deuxième de toutes ses forces, puis elle roule des épaules.
    paume = dict(poingG=.05, poingD=1)
    face = pieds((118, 52, 68), (108, -54, 68), (0, 24, 0), (0, 22, 0))

    def face_a_toi(ou, avant, tour, menton, bosse, g, d, cg=(232, 62, 516), cd=(-240, 16, 540), gauche=0, **r):
        return P(ou, avant, gauche, tour, menton=menton, bosse=bosse, g=g, d=d, cg=cg, cd=cd, **face, **paume | r)
    a.ajout("Son poing dans la paume", 2.8, [
        (0, debout()),
        (.14, face_a_toi((0, 6, -26), 4, -10, 4, 10, g=(58, 186, 540), d=(-214, -36, 600), cd=(-268, -120, 566))),
        (.24, face_a_toi((-8, 0, -30), 2, -20, 6, 14, g=(52, 182, 552), d=(-232, -66, 626), cd=(-264, -150, 580))),
        (.31, face_a_toi((4, 18, -40), 8, 10, 8, 14, g=(26, 190, 560), d=(-18, 196, 566), cd=(-196, 52, 510))),
        (.4, face_a_toi((10, 22, -46), 10, 17, 12, 18, g=(8, 176, 540), d=(-34, 182, 546), cd=(-206, 40, 520), cg=(214, 60, 500), regarde=-12, gauche=-5)),
        (.5, face_a_toi((-4, 4, -30), 3, -8, 2, 8, g=(62, 180, 560), d=(-176, 24, 640), cd=(-270, -70, 570))),
        (.57, face_a_toi((-12, -4, -30), 0, -24, 0, 16, g=(70, 176, 566), d=(-236, -60, 650), cd=(-270, -156, 600))),
        (.64, face_a_toi((8, 26, -58), 13, 16, 12, 20, g=(30, 186, 540), d=(-14, 192, 546), cd=(-196, 40, 494))),
        (.74, face_a_toi((2, 14, -42), 6, 6, -6, 24, g=(62, 176, 548), d=(-84, 172, 562), cd=(-244, 30, 540), regarde=8, gauche=7)),
        (.86, P((-22, 4, -20), -7, -5, 2, menton=-12, bosse=-4, g=(176, -26, 420), cg=(216, -80, 560), d=(-176, -26, 420), cd=(-216, -80, 560), poing=.4, **APPUIS)),
        (1, debout())])

    # Elle fait crépiter sa paume comme on fait sauter une pièce, la referme d'un coup, secoue la main, et te regarde par-dessus son épaule.
    a.ajout("Ses petards", 3.6, [
        (0, debout()),
        (.12, debout(dz=-18, regarde=-24, menton=4, d=(-262, 96, 620), cd=(-250, -30, 494), ouvre=0)),
        (.22, debout(regarde=-38, menton=6, gauche=2, d=(-272, 108, 720), cd=(-270, -16, 548), ouvre=0)),
        (.32, debout(regarde=-40, menton=1, dz=-10, d=(-266, 112, 752), cd=(-270, -10, 572), ouvre=0, bosse=10)),
        (.42, debout(regarde=-38, menton=5, dz=-16, d=(-276, 108, 712), cd=(-272, -16, 544), ouvre=0)),
        (.52, debout(regarde=-34, menton=2, dz=-8, d=(-250, 106, 764), cd=(-276, -22, 584), ouvre=.1, bosse=12)),
        (.57, debout(regarde=-24, menton=10, dz=-28, avant=5, d=(-226, 118, 676), cd=(-262, -30, 526), ouvre=1)),
        (.66, debout(regarde=-10, menton=4, d=(-288, 66, 578), cd=(-252, -54, 530), ouvre=.1)),
        (.7, debout(regarde=4, d=(-228, 54, 462), cd=(-222, -62, 520), ouvre=.1)),
        (.74, debout(regarde=8, d=(-252, 62, 505), cd=(-236, -60, 516), ouvre=.1)),
        (.83, debout(dx=-20, tour=-40, regarde=-84, menton=-8, gauche=-2, d=(-170, -46, 402), cd=(-186, -100, 532), g=(96, 44, 462), cg=(236, 0, 556), hanches=-22, bosse=12)),
        (.91, debout(dx=-24, tour=-36, regarde=-80, menton=-2, d=(-172, -40, 398), cd=(-190, -96, 528), g=(94, 38, 462), cg=(236, -8, 556), hanches=-20, bosse=4)),
        (1, debout())])

    # Elle bâille sans se cacher : les mains montent derrière la nuque, elle se cambre, penche d'un côté puis de l'autre, et lâche tout.
    a.ajout("Son baillement", 4.2, [
        (0, debout()),
        (.12, P((-10, 0, -22), 3, 0, 0, menton=8, bosse=4, g=(236, 76, 540), cg=(262, -30, 500), d=(-236, 76, 540), cd=(-262, -30, 500), poing=.2, **pieds((106, 38, 68), (90, -32, 68), (0, 22, 0), (0, 14, 0)))),
        (.3, derriere_la_tete(a, (0, -4, -8), -8, 2, (34, -56, -6), (236, 10, 748), -14)),
        (.46, derriere_la_tete(a, (16, -8, -2), -15, 13, (34, -58, -2), (232, -46, 786), -24, bosse=10)),
        (.62, derriere_la_tete(a, (-18, -8, -4), -14, -13, (34, -58, -2), (232, -46, 786), -20, bosse=10)),
        (.72, derriere_la_tete(a, (0, -2, -12), -6, -2, (40, -50, 0), (240, -8, 752), -8)),
        (.84, P((0, 8, -40), 11, 0, 0, menton=20, bosse=-8, g=(206, 44, 396), cg=(240, -30, 520), d=(-206, 44, 396), cd=(-240, -30, 520), poing=.15, **pieds((106, 38, 68), (90, -32, 68), (0, 22, 0), (0, 14, 0)))),
        (1, debout())])
