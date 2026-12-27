"""Son pouvoir de déplacement : elle s'éclipse. La durée est celle de `eclipse.ts`, mais le temps y est presque suspendu : le joueur voit chaque moment du geste.
"""
from bagarre import P, pieds


def speciaux(a):
    # Elle se ramasse, la tête baissée. Ses mains s'ouvrent à ses hanches et s'allument, tout son corps s'enroule un peu plus autour d'elles. Puis les deux bras claquent loin en arrière, et tout part vers l'avant.
    a.ajout("Eclipse", .2, [
        (0, P((0, 20, -70), 16, 0, 0, menton=4, bosse=8, g=(330, -10, 430), d=(-330, -10, 430), poing=.1, main=[-20, 0, 0], **pieds((106, 120, 70), (106, -160, 100), (0, 14, 0), (30, 24, 0)))),
        (.3, P((0, 20, -200), 40, 0, 8, menton=22, bosse=20, g=(370, 20, 350), d=(-370, 0, 340), cg=(400, -120, 480), cd=(-400, -130, 480), poing=0, main=[-50, 0, 0], **pieds((116, 170, 70), (122, -230, 118), (0, 18, 0), (44, 28, 0)))),
        (.66, P((0, 0, -262), 52, 0, 12, menton=26, bosse=24, g=(390, 10, 270), d=(-390, -10, 260), cg=(420, -150, 420), cd=(-420, -160, 410), poing=0, main=[-64, 0, 0], epaule=[-6, 8], **pieds((122, 190, 70), (130, -260, 124), (0, 20, 0), (50, 30, 0)))),
        (.84, P((0, 40, -270), 62, 0, -4, menton=-10, bosse=8, g=(330, -330, 350), d=(-330, -350, 350), cg=(330, -170, 440), cd=(-330, -180, 440), poing=0, main=[-76, 0, 0], epaule=[-22, 8], **pieds((122, 190, 70), (130, -280, 130), (0, 20, 0), (54, 30, 0)))),
        (1, P((0, 150, -236), 74, 0, -8, menton=-34, bosse=0, g=(260, -390, 520), d=(-260, -400, 510), cg=(290, -200, 580), cd=(-290, -210, 580), poing=0, main=[-80, 0, 0], epaule=[-30, 6], **pieds((118, 170, 78), (126, -330, 136), (14, 18, 0), (62, 28, 0))))], vent=8)
