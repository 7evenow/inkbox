"""Sa garde, et ce qu'elle fait d'un coup qu'elle a vu venir.

Les contres commencent tous par ce coup-là : elle l'arrête au moment DEVIE, comme dans `contres.ts`, et le même geste finit l'autre.
"""
import numpy as np
from animations import complet
from bagarre import CHARGEE, P, finit, pieds, retourne

DEVIE = .34


def couverte(a, ou, avant, gauche, tour, jambes, mains=(72, 64, 120), coudes=(190, 92, 10), **r):
    """Rentrée dans ses épaules, les deux mains sur le crâne, les coudes ouverts : même de dos, on les voit. Où que passe sa tête, ses mains y restent."""
    q, _ = P(ou, avant, gauche, tour, **dict(menton=0, bosse=24, poing=.7) | r, **jambes)
    corps = a.bagarre.corps
    R, T = corps.monde(*corps.poser(complet(q)))

    def la(sens, cote, devant, haut):
        x, y, z = T["tete"] + sens @ np.array([cote, -devant, haut], float)
        return float(x), float(-y), float(z)
    (mc, md, mh), (cc, cd, ch) = mains, coudes
    return q, dict(g=la(R["tete"], mc, md, mh), d=la(R["tete"], -mc, md, mh), cg=la(R["torse"], cc, cd, ch), cd=la(R["torse"], -cc, cd, ch))


def garde_et_contres(a):
    # ================================================================ sa garde
    appuis = pieds((112, 150, 68), (112, -140, 80), (0, 14, 0), (14, 42, 0))
    a.ajout("Garde fermee", 1.3, [
        (0, couverte(a, (0, 30, -150), 46, 0, -10, appuis)),
        (.25, couverte(a, (26, 34, -166), 48, 9, -4, appuis)),
        (.5, couverte(a, (0, 26, -146), 44, 0, -10, appuis)),
        (.75, couverte(a, (-26, 34, -166), 48, -9, -16, appuis))], boucle=True, vent=1)

    # Elle avance sous les coups : son buste passe d'un côté à l'autre, plus bas au milieu, et c'est ce qui la pousse.
    pas = [
        (0, couverte(a, (0, 40, -206), 52, 0, -6, pieds((88, 214, 70), (92, -206, 116), (-8, 12, 0), (44, 22, 0)))),
        (.125, couverte(a, (44, 44, -186), 50, 16, 8, pieds((92, 120, 68), (80, -170, 170), (0, 14, 0), (54, 16, 0)))),
        (.25, couverte(a, (70, 40, -136), 44, 25, 14, pieds((94, 6, 68), (66, 20, 140), (0, 16, 0), (20, 10, 0)))),
        (.375, couverte(a, (46, 40, -166), 48, 15, 6, pieds((94, -108, 76), (78, 170, 100), (18, 20, 0), (-10, 10, 0))))]
    a.ajout("Garde avance", .8, [*pas, *((u + .5, retourne(q)) for u, q in pas)], boucle=True, vent=3)

    # Le coup s'arrête sur ses avant-bras : elle se tasse, ses talons raclent, et elle revient dessus. Il vient de sa gauche ; le jeu a le miroir.
    a.ajout("Garde encaisse", .38, [
        (0, couverte(a, (0, 10, -160), 40, -4, -20, appuis)),
        (.2, couverte(a, (-34, -70, -222), 26, -16, -46, pieds((112, 126, 96), (118, -176, 70), (-16, 12, 0), (6, 50, 0)), menton=16, coudes=(176, 70, -14))),
        (.5, couverte(a, (-16, 20, -214), 58, -8, -22, pieds((112, 150, 68), (118, -190, 84), (0, 14, 0), (18, 46, 0)))),
        (1, couverte(a, (0, 30, -150), 46, 0, -10, appuis))], vent=3)

    # ================================================================ ses contres
    # Poing contre poing : son gauche part dans son coup, tout droit, et ça explose entre les deux. Ses hanches se retournent derrière, et le droit finit en pleine figure.
    a.ajout("Contre poing", .84, [
        (0, CHARGEE),
        (.2, P((-34, 56, -224), 34, -10, -20, menton=4, bosse=14, g="joue+30 -20 -30", d="hanche", **pieds((104, 300, 96), (104, -150, 84), (-10, 12, 0), (24, 40, 0)))),
        (DEVIE, P((-14, 250, -150), 20, -4, -92, menton=6, bosse=10, frappe="g", g=(10, 860, 700), d="hanche+20 -40 10", epauleG=[34, 4], **pieds((104, 400, 68), (98, -170, 88), (-14, 14, 0), (34, 34, 0)))),
        (.49, P((-6, 262, -190), 26, -12, -58, menton=4, bosse=12, g="vise+10 -80 -70", d="hanche+10 -20 40", **pieds((104, 404, 68), (90, -190, 112), (-4, 14, 0), (50, 22, 0)))),
        (.6, P((26, 350, -96), 20, -8, 70, menton=4, frappe="d", g="hanche", d=(-6, 940, 720), cd=(-110, 640, 640), epauleD=[38, 4], **pieds((106, 408, 68), (76, -110, 142), (0, 16, 0), (62, 0, 0)))),
        (.86, P((24, 330, -160), 34, -2, 88, menton=2, g="loin", d="garde+0 50 -30", **pieds((106, 408, 68), (72, -60, 160), (2, 18, 0), (60, -4, 0)))),
        (1, finit())], vent=9)

    # L'épaule : elle plonge sous le coup, les paumes au sol, et se relève d'un bloc. Il lui passe par-dessus.
    a.ajout("Contre epaule", .9, [
        (0, CHARGEE),
        (.15, P((0, 90, -250), 74, 0, -16, menton=-10, bosse=18, g=(190, 330, 240), d=(-200, 290, 240), cg=(260, 190, 380), cd=(-280, 140, 380), poing=0, main=[-50, 0, 0], **pieds((110, 230, 68), (112, -160, 104), (0, 14, 0), (38, 34, 0)))),
        (DEVIE, P((0, 240, -286), 98, 0, -6, menton=-24, bosse=10, g=(170, 470, 30), d=(-170, 440, 30), cg=(260, 340, 190), cd=(-270, 310, 190), poing=0, main=[-64, 0, 0], **pieds((112, 330, 72), (112, -60, 110), (4, 16, 0), (44, 30, 0)))),
        (.5, P((0, 340, -24), 20, 0, 0, menton=-4, bosse=30, g=(190, 250, 760), d=(-190, 250, 760), cg=(250, 110, 660), cd=(-250, 110, 660), poing=.1, main=[-20, 0, 0], **pieds((100, 380, 72), (100, 170, 84), (0, 12, 0), (16, 12, 0)))),
        (.61, P((0, 350, 44), -34, 0, 0, menton=30, bosse=30, g=(190, 40, 1010), d=(-190, 40, 1010), cg=(230, 110, 800), cd=(-230, 110, 800), poing=0, main=[40, 0, 0], **pieds((100, 380, 116), (100, 240, 128), (36, 12, 0), (42, 12, 0)))),
        (.75, P((-10, 230, -186), 38, 0, 34, menton=0, bosse=14, g=(260, -30, 560), d=(-220, 200, 420), cg=(300, -80, 620), cd=(-290, 70, 500), **pieds((112, 330, 68), (104, -40, 90), (0, 16, 0), (30, 30, 0)))),
        (.88, finit(30, -20)),
        (1, finit(10))], vent=9)

    # Il est dans son dos : elle laisse passer le coup par-dessus son épaule, et sa paume explose derrière elle. Elle n'a même pas regardé.
    a.ajout("Contre aveugle", .84, [
        (0, CHARGEE),
        (.16, P((30, 40, -150), 20, 18, -10, menton=12, g=(150, 320, 620), d=(-150, 260, 600), cg=(230, 180, 560), cd=(-250, 100, 560), **pieds((110, 210, 68), (106, -120, 84), (0, 16, 0), (22, 38, 0)))),
        (DEVIE, P((44, 60, -206), 46, 28, -44, menton=8, regarde=10, bosse=8, g=(190, 320, 420), d=(-190, -150, 560), cg=(260, 200, 480), cd=(-280, 0, 620), poingD=.1, mainD=[-30, 0, 0], **pieds((112, 240, 68), (108, -130, 90), (0, 16, 0), (28, 40, 0)))),
        (.48, P((20, 10, -176), 44, 16, -112, menton=4, regarde=30, g=(220, 330, 440), d=(-70, -560, 800), cg=(270, 150, 480), cd=(-110, -300, 770), epauleD=[-40, 14], poingD=0, mainD=[-74, 0, 0], **pieds((108, 300, 72), (112, -150, 84), (0, 20, 0), (18, 56, 0)))),
        (.6, P((30, 110, -220), 58, 12, -96, menton=0, regarde=28, g=(230, 330, 380), d=(-130, -400, 800), cg=(280, 120, 500), cd=(-210, -130, 720), epauleD=[-30, 14], poingD=.1, mainD=[-50, 0, 0], **pieds((112, 270, 68), (108, -170, 96), (0, 18, 0), (30, 46, 0)))),
        (.84, finit(-20, -10)),
        (1, finit(10))], vent=8)

    # Ils sont plusieurs : ses deux paumes claquent sur le coup, et tout saute autour d'elle.
    large = pieds((134, 270, 68), (132, -150, 92), (0, 24, 0), (26, 40, 0))
    a.ajout("Contre claque", .9, [
        (0, CHARGEE),
        (.17, P((0, 20, -176), -14, 0, 0, menton=16, bosse=20, g=(300, 90, 760), d=(-300, 90, 760), cg=(270, -90, 640), cd=(-270, -90, 640), poing=0, main=[-20, 0, 0], **pieds((130, 170, 68), (130, -130, 80), (0, 24, 0), (12, 40, 0)))),
        (DEVIE, P((0, 140, -206), 34, 0, 0, menton=0, bosse=24, g=(18, 520, 730), d=(-18, 520, 730), cg=(150, 350, 640), cd=(-150, 350, 640), poing=0, main=[-10, 0, 0], **large)),
        (.43, P((0, 120, -246), 46, 0, 0, menton=-6, bosse=24, g=(18, 440, 600), d=(-18, 440, 600), cg=(160, 300, 480), cd=(-160, 300, 480), poing=0, main=[-10, 0, 0], **large)),
        (.54, P((0, 90, -150), -32, 0, 0, menton=30, bosse=8, g=(300, -70, 520), d=(-300, -70, 520), cg=(280, -120, 660), cd=(-280, -120, 660), poing=0, main=[-70, 0, 0], **pieds((144, 270, 84), (144, -150, 76), (-20, 28, 0), (14, 44, 0)))),
        (.68, P((-10, 110, -216), 30, 0, 20, menton=0, bosse=16, g=(260, 60, 400), d=(-240, 180, 420), cg=(300, -20, 520), cd=(-300, 40, 520), poing=.6, **pieds((126, 230, 68), (120, -140, 90), (0, 20, 0), (26, 40, 0)))),
        (.87, finit(10, -10)),
        (1, finit())], vent=9)
