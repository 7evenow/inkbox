"""Sa grosse explosion à distance : campée, les paumes ramassées à la hanche droite, elle la charge, puis la jette des deux mains.

De 0 à la moitié, elle charge : c'est ce qu'elle a chargé, dans le jeu, qui dit où elle en est. Ensuite, le temps de s'en remettre.
"""
from bagarre import P, finit, pieds


def tirs(a):
    ouvertes = dict(poing=0, main=[-70, 0, 0])
    a.ajout("Tir charge", 1.0, [
        (0, P((0, 0, -130), 20, 0, -20, menton=4, bosse=10, g=(120, 240, 560), d=(-260, 40, 520), poing=.1, main=[-40, 0, 0], **pieds((120, 90, 74), (130, -120, 84), (0, 16, 0), (24, 30, 0)))),
        (.22, P((-40, -20, -220), 30, -10, -46, menton=4, bosse=18, g=(-60, 220, 520), d=(-260, -60, 470), cg=(230, 220, 470), cd=(-330, -120, 560), **ouvertes, **pieds((150, 140, 72), (160, -150, 90), (0, 18, 0), (36, 30, 0)))),
        (.5, P((-60, -30, -270), 36, -14, -56, menton=2, bosse=26, g=(-90, 210, 470), d=(-250, -80, 430), cg=(220, 240, 440), cd=(-330, -140, 520), **ouvertes, **pieds((160, 150, 72), (170, -160, 92), (0, 18, 0), (40, 30, 0)))),
        # Lâchée : les deux paumes devant, tout son poids derrière.
        (.58, P((30, 90, -210), 30, 0, 6, menton=4, bosse=10, g=(80, 540, 610), d=(-80, 540, 580), cg=(220, 320, 560), cd=(-220, 320, 540), epaule=[30, 4], **ouvertes, **pieds((160, 200, 70), (170, -200, 100), (0, 18, 0), (44, 28, 0)))),
        # Le recul la redresse.
        (.72, P((0, -40, -180), 4, 0, 4, menton=12, bosse=12, g=(120, 470, 720), d=(-120, 470, 700), cg=(290, 240, 590), cd=(-290, 240, 570), **ouvertes, **pieds((160, 190, 70), (170, -190, 96), (0, 18, 0), (40, 28, 0)))),
        (1, finit())], vent=8)
