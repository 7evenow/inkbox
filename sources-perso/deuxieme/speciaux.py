"""Ses deux pouvoirs de déplacement : le boulet de canon, et la traînée qu'elle sème. Leurs durées et leurs moments sont ceux de `boulet.ts` et de `trainee.ts`.

Tout son corps y passe : elle se tasse vraiment, puis elle n'est plus qu'un projectile. En l'air, ses jambes sont libres ; le jeu la couche sur sa route et la fait rouler autour.
"""
from bagarre import LIBRES, P, pieds, pivote, retourne


def speciaux(a):
    # Elle s'enroule autour de ses deux mains, dans son dos, comme un ressort : le menton relevé vers là où elle va partir.
    a.ajout("Canon arme", .2, [
        (0, P((0, 20, -120), 26, 0, -10, menton=-4, bosse=10, g=(240, -20, 480), d=(-240, -40, 480), cg=(270, -90, 600), cd=(-270, -100, 600), poing=.1, main=[-40, 0, 0], **pieds((104, 140, 70), (104, -170, 110), (0, 14, 0), (34, 26, 0)))),
        (.55, P((0, -60, -262), 60, -6, -34, menton=-24, bosse=4, g=(120, -400, 400), d=(-240, -400, 420), cg=(240, -220, 520), cd=(-290, -200, 520), poing=0, main=[-72, 0, 0], epaule=[-24, 6], **pieds((118, 190, 70), (128, -250, 120), (0, 18, 0), (46, 30, 0)))),
        (1, P((0, -90, -300), 72, -8, -44, menton=-32, bosse=2, g=(60, -440, 360), d=(-250, -430, 390), cg=(220, -260, 470), cd=(-300, -220, 480), poing=0, main=[-80, 0, 0], epaule=[-28, 6], **pieds((124, 200, 68), (134, -270, 128), (0, 20, 0), (52, 32, 0))))], vent=6)

    # Lancée : la poitrine et le regard devant, les deux bras claqués loin derrière, les paumes ouvertes, une jambe tendue et l'autre repliée. Rien n'est tenu : l'air la secoue.
    def file(tour, g, d, cg, cd, haut=0, **jambes):
        return pivote(P((0, 0, haut), -8, 0, tour, menton=-34, bosse=-4, g=g, d=d, cg=cg, cd=cd, poing=0, main=[-66, 0, 0], epaule=[-26, 0], **jambes, **LIBRES), 82)
    un = file(16, (190, -130, 330), (-230, -70, 320), (220, -110, 520), (-250, -80, 520), cuisseG=[-96, 10, 0], genouG=122, piedG=[30], cuisseD=[14, 5, 0], genouD=12, piedD=[62])
    deux = file(4, (220, -80, 320), (-190, -140, 330), (240, -90, 520), (-230, -110, 520), 16, cuisseG=[-80, 14, 0], genouG=112, piedG=[40], cuisseD=[6, 9, 0], genouD=30, piedD=[58])
    trois = file(24, (170, -170, 340), (-250, -50, 325), (210, -130, 530), (-260, -70, 520), -8, cuisseG=[-104, 7, 0], genouG=126, piedG=[24], cuisseD=[18, 8, 0], genouD=6, piedD=[64])
    a.ajout("Canon", .62, [(0, un), (.3, deux), (.68, trois)], boucle=True, vent=20)

    # Ses pieds passent devant et le mur la reçoit : ses genoux s'écrasent contre sa poitrine, une main plaquée sur lui, l'autre déjà derrière. Puis tout se détend.
    def au_mur(recul, bascule, genou, cuisse, g, d, tour=-20):
        return pivote(P((0, recul, 60), 20, 0, tour, menton=0, bosse=12, g=g, d=d, poing=0, main=[-50, 0, 0], cuisseG=[-cuisse, 16, 0], genouG=genou, piedG=[-24], cuisseD=[-cuisse + 14, 20, 0], genouD=genou - 16, piedD=[-20], **LIBRES), bascule)
    a.ajout("Canon mur", .18, [
        (0, au_mur(-330, -52, 40, 74, (250, 330, 840), (-300, 60, 760))),
        (.4, au_mur(-150, -38, 118, 124, (220, 250, 700), (-320, -120, 560))),
        (.72, au_mur(-120, -34, 126, 130, (200, 240, 660), (-320, -220, 520), -34)),
        (1, au_mur(-250, -24, 70, 98, (260, 60, 620), (-300, -260, 500), -10))], vent=8)

    # La traînée : elle tombe sur ses deux paumes, comme au départ d'une course, et le sol part sous elle.
    a.ajout("Seme pose", .18, [
        (0, P((0, 40, -150), 40, 0, 0, menton=-10, bosse=12, g=(230, 200, 420), d=(-230, 200, 420), poing=.1, main=[-40, 0, 0], **pieds((104, 150, 70), (104, -160, 110), (0, 14, 0), (36, 24, 0)))),
        (.5, P((0, 60, -262), 82, 0, 10, menton=-44, bosse=20, g=(230, 380, 30), d=(-220, 330, 30), cg=(320, 260, 250), cd=(-310, 220, 250), poing=0, main=[-74, 0, 0], **pieds((116, 80, 90), (110, -330, 120), (24, 18, 0), (56, 22, 0)))),
        (1, P((0, 150, -230), 86, 0, -6, menton=-46, bosse=6, g=(280, 120, 70), d=(-280, 90, 70), cg=(330, 130, 270), cd=(-330, 110, 270), poing=0, main=[-60, 0, 0], **pieds((112, -120, 120), (106, -430, 130), (44, 18, 0), (66, 20, 0))))], vent=8)

    # Elle file presque couchée, et sème d'une main puis de l'autre : celle du dedans racle le sol, l'autre claque derrière. Ses épaules roulent d'un côté à l'autre, ses jambes balaient.
    def seme(roule, g, d, cg, cd, **jambes):
        return pivote(P((0, 0, -96), 0, 0, 30, menton=-42, bosse=0, g=g, d=d, cg=cg, cd=cd, poing=0, main=[-56, 0, 0], **jambes, **LIBRES), 68, roule=roule)
    gauche = seme(26, (330, 330, 650), (-250, -300, 520), (320, 160, 690), (-290, -140, 620), cuisseG=[-104, 16, 0], genouG=118, piedG=[20], cuisseD=[6, 14, 0], genouD=24, piedD=[60])
    passe = seme(4, (330, 60, 560), (-330, 100, 640), (320, 0, 640), (-320, 20, 680), cuisseG=[-58, 14, 0], genouG=92, piedG=[34], cuisseD=[-44, 14, 0], genouD=88, piedD=[40])
    a.ajout("Seme", .74, [(0, gauche), (.25, passe), (.5, retourne(gauche)), (.75, retourne(passe))], boucle=True, vent=18)
