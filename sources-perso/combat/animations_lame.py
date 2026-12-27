"""Les coups de lame, au sol et en l'air.

Une lame longue comme lui se manie avec tout le corps : il tourne avec elle, court derrière sa pointe, se laisse emporter par son poids.
Les gestes sont amples, partent des hanches, et le bras finit tendu. Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus
from animations_formes import GARDE_LAME

# Où chaque coup touche, de 0 à 1 dans son animation. À garder d'accord avec coups-formes.ts. « Lame hachure » et « Lame air roue » : le premier de leurs coups.
# « Lame eclair » : quand il passe à travers l'autre.
IMPACT = {"Lame taille": .36, "Lame revers": .34, "Lame vrille": .46, "Lame estoc": .34, "Lame remonte": .36, "Lame hachure": .17, "Lame ruee": .4,
          "Lame fendoir": .5, "Lame eclair": .3, "Lame moisson": .46, "Lame air taille": .34, "Lame air vrille": .44, "Lame air roue": .24, "Lame plongeon": .46}

# Là où finissent ses deux premiers coups, et d'où partent les suivants : la lame à sa gauche après la taille, puis au-dessus de son épaule droite après le revers
LAME_CROISEE = pose(depl=[-16, 130, -132], bassin=[16, -2, 62], dos=[8, 0, 14], torse=[12, -2, 34], tete=[-22, 2, -92], poing=1,
                    pasG=[92, 200, 68], planteG=[0, 30, 0], pasD=[80, -90, 90], planteD=[26, 30, 0],
                    brasD=[-78, -30, 30], coudeD=22, epauleD=[20, 0], brasG=[30, 56, 0], coudeG=64)
LAME_HAUTE = pose(depl=[8, 130, -110], bassin=[8, 2, -34], dos=[2, 0, -8], torse=[2, 4, -26], tete=[-18, -2, 64], poing=1, pasG=[84, 210, 68], planteG=[0, 0, 0], pasD=[94, -70, 84], planteD=[18, 44, 0],
                  brasD=[-146, 40, 0], coudeD=30, epauleD=[6, 20], brasG=[-50, 30, 10], coudeG=70)


def tourne(P, tour, **r):
    """La même pose, tournée de tant de degrés vers sa gauche, et de petits écarts."""
    return plus(P, **{**r, "bassin": [a + b for a, b in zip(r.get("bassin", [0, 0, 0]), [0, 0, tour])]})


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu, coup=True)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ au sol
    g = GARDE_LAME

    # Un : il la jette derrière lui, puis fauche à plat de droite à gauche, tout son corps se dévrille avec elle
    a_plat = touche = pose(depl=[10, 120, -150], bassin=[20, 4, 36], dos=[8, 2, 12], torse=[10, 4, 22], tete=[-26, -4, -60], poing=1,
                  pasG=[88, 232, 68], planteG=[0, 14, 0], pasD=[82, -150, 112], planteD=[42, 20, 0],
                  brasD=[-74, 46, 10], coudeD=6, epauleD=[18, 4], brasG=[40, 48, 0], coudeG=60)
    croise = LAME_CROISEE
    ajout("Lame taille", .54, [
        (0, g),
        (.19, pose(depl=[-10, -20, -152], bassin=[20, 0, -54], dos=[8, 0, -12], torse=[8, 2, -34], tete=[-24, 0, 92], poing=1, pasG=[80, 190, 92], planteG=[-10, 0, 0], pasD=[96, -130, 76], planteD=[10, 44, 0],
                   brasD=[30, 66, 0], coudeD=8, epauleD=[-8, 8], brasG=[-70, 30, 30], coudeG=54)),
        (.36, touche),
        (.49, plus(croise, depl=[0, 4, -8], brasD=[2, -10, 0])),
        (.7, plus(croise, brasD=[4, -14, 0], depl=[0, 0, 4])),
        (1, croise)], vent=8)

    # Deux : le revers. Il se dévrille dans l'autre sens, et la lame remonte à travers eux, de gauche à droite
    haut = pose(depl=[14, 160, -96], bassin=[4, 6, -12], dos=[0, 4, -6], torse=[-2, 8, -14], tete=[-14, -6, 28], poing=1,
                pasG=[88, 220, 68], planteG=[0, 6, 0], pasD=[94, -80, 100], planteD=[34, 40, 0],
                brasD=[-94, 14, 0], coudeD=4, epauleD=[16, 10], brasG=[24, 60, 0], coudeG=40)
    ouvert = plus(haut, depl=[4, -4, 6], bassin=[-2, 2, -30], dos=[0, 0, -6], torse=[-2, 2, -22], tete=[0, 0, 50], brasD=[-26, 64, 0])
    ajout("Lame revers", .54, [
        (0, croise),
        (.17, plus(croise, depl=[-6, 0, -44], bassin=[6, 0, 14], torse=[4, 0, 10], tete=[0, 0, -10], brasD=[12, -12, 0], coudeD=10)),
        (.34, haut),
        (.46, ouvert),
        (.7, plus(ouvert, depl=[0, -4, -8], bassin=[2, 0, -4], brasD=[-10, 4, 0], coudeD=8)),
        (1, LAME_HAUTE)], vent=8)

    # La fin : il s'envole, la lame passe derrière son dos, et il l'abat des deux mains jusque dans le sol
    fend = pose(depl=[0, 190, -176], bassin=[46, 0, 6], dos=[18, 0, 0], torse=[20, 0, -4], tete=[-56, 0, 2], poing=1,
                pasG=[84, 330, 68], planteG=[0, 4, 0], pasD=[86, -60, 104], planteD=[42, 24, 0],
                brasD=[-150, 6, 0], coudeD=4, epauleD=[20, 0], brasG=[-146, -14, 20], coudeG=26)
    ajout("Lame fendoir", .88, [
        (0, plus(g, brasD=[-110, 0, 0], depl=[0, 0, -10])),
        (.12, pose(depl=[0, 30, -214], bassin=[34, 0, -20], dos=[14, 0, -4], torse=[14, 0, -14], tete=[-42, 0, 34], poing=1, pasG=[80, 130, 68], pasD=[88, -90, 84], planteD=[20, 34, 0],
                   brasD=[40, 40, 0], coudeD=10, brasG=[30, 40, 0], coudeG=40)),
        (.26, pose(LIBRE, depl=[0, 80, 170], bassin=[6, 0, -14], dos=[-8, 0, -4], torse=[-12, 0, -10], tete=[-10, 0, 24], poing=1, cuisseG=[-70, 8, 0], genouG=100, piedG=[26], cuisseD=[20, 6, 0], genouD=50, piedD=[50],
                   brasD=[-170, 30, 0], coudeD=20, brasG=[-150, 10, 0], coudeG=30)),
        (.38, pose(LIBRE, depl=[0, 130, 250], bassin=[-14, 0, -4], dos=[-14], torse=[-20, 0, -4], tete=[14, 0, 6], poing=1, cuisseG=[-40, 10, 0], genouG=110, piedG=[40], cuisseD=[24, 8, 0], genouD=96, piedD=[50],
                  brasD=[-206, 8, 0], coudeD=40, brasG=[-196, -6, 10], coudeG=46)),
        (.45, pose(LIBRE, depl=[0, 170, 96], bassin=[26, 0, 0], dos=[8], torse=[12], tete=[-34, 0, 2], poing=1, cuisseG=[-80, 6, 0], genouG=60, piedG=[4], cuisseD=[10, 6, 0], genouD=60, piedD=[40],
                   brasD=[-184, 6, 0], coudeD=10, brasG=[-178, -10, 14], coudeG=26)),
        (.5, fend),
        (.58, plus(fend, depl=[0, 8, -26], bassin=[6, 0, 0], torse=[4, 0, 0], brasD=[6, 0, 0])),
        (.74, plus(fend, depl=[0, -2, 4])),
        (.86, plus(fend, depl=[0, -50, 50], bassin=[-24, 0, -16], torse=[-6, 0, -6], tete=[26, 0, 20], brasD=[90, 20, 0], brasG=[80, 30, 0], coudeG=40, pasG=[0, -20, 0])),
        (1, plus(g, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], vent=8)

    # De loin : il court plié en deux derrière sa pointe, la lame armée contre sa hanche, puis il s'ouvre en grand et la plante droit devant
    rue = pose(LIBRE, depl=[0, 70, -96], bassin=[44, 0, -30], dos=[10, 0, -8], torse=[10, 0, -26], tete=[-56, 0, 58], poing=1,
               brasD=[-6, 26, 0], coudeD=126, epauleD=[-16, 6], brasG=[-124, 6, 10], coudeG=16, epauleG=[16, 0],
               cuisseG=[-96, 6, 0], genouG=72, piedG=[6], cuisseD=[24, 6, 0], genouD=34, piedD=[52])
    plante = pose(depl=[0, 240, -190], bassin=[26, 0, 30], dos=[6, 0, 8], torse=[6, 0, 22], tete=[-30, 0, -56], poing=1,
                  pasG=[84, 410, 68], planteG=[0, 4, 0], pasD=[80, -180, 122], planteD=[52, 18, 0],
                  brasD=[-89, 90, 0], coudeD=2, epauleD=[10, 6], brasG=[56, 40, 0], coudeG=10, epauleG=[-14, 6])
    ajout("Lame ruee", .7, [
        (0, g),
        (.1, plus(rue, depl=[0, -30, -40], bassin=[-8, 0, 0])),
        (.22, rue),
        (.32, plus(rue, depl=[0, 20, 16], bassin=[4, 0, 0], brasD=[6, 0, 0], cuisseG=[10, 0, 0], genouG=-26, cuisseD=[10, 0, 0], genouD=16)),
        (.4, plante),
        (.5, plus(plante, depl=[0, 20, -10], bassin=[3, 0, 4], torse=[3, 0, 4])),
        (.62, plus(plante, depl=[0, 14, 0], brasD=[4, 0, 0])),
        # il l'arrache en se dévrillant : elle finit à sa gauche, prête pour le revers
        (.8, plus(LAME_CROISEE, depl=[0, 40, -30], bassin=[8, 0, 0], pasG=[0, 100, 0], brasD=[14, 10, 0])),
        (1, plus(LAME_CROISEE, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=9)

    # Troisième coup : il part avec le poids de la lame, fait un tour entier en l'air, et elle retombe en travers d'eux
    fauche = pose(depl=[6, 150, -184], bassin=[28, 6, 30], dos=[8, 4, 10], torse=[12, 6, 20], tete=[-36, -6, -50], poing=1,
                  pasG=[96, 290, 68], planteG=[0, 14, 0], pasD=[88, -140, 116], planteD=[46, 20, 0],
                  brasD=[-62, 26, 0], coudeD=4, epauleD=[20, 0], brasG=[50, 66, 0], coudeG=24)
    vole = pose(LIBRE, depl=[0, 110, 120], bassin=[8, 14, 0], dos=[2, 6, 0], torse=[2, 10, 0], tete=[-12, -14, 40], poing=1,
                brasD=[-34, 96, 0], coudeD=4, epauleD=[0, 16], brasG=[-40, 70, 0], coudeG=34,
                cuisseG=[-74, 12, 0], genouG=108, piedG=[30], cuisseD=[18, 16, 0], genouD=70, piedD=[48])
    ajout("Lame vrille", .8, [
        (0, LAME_HAUTE),
        (.15, pose(depl=[-10, 60, -216], bassin=[30, 0, -72], dos=[12, 0, -12], torse=[12, 0, -34], tete=[-36, 0, 96], poing=1, pasG=[88, 200, 88], planteG=[-8, -30, 0], pasD=[100, -80, 68], planteD=[0, 50, 0],
                   brasD=[34, 74, 0], coudeD=8, epauleD=[-12, 10], brasG=[-76, 20, 20], coudeG=50)),
        (.24, tourne(vole, 40, depl=[0, -30, -60], tete=[0, 0, 20])),
        (.34, tourne(vole, 196)),
        (.41, tourne(vole, 316, depl=[0, 24, -90], tete=[0, 0, -20], brasD=[-10, -20, 0], cuisseG=[16, 0, 0], genouG=-50, genouD=-20)),
        (.46, tourne(fauche, 360)),
        (.56, tourne(fauche, 392, depl=[0, 6, -14], torse=[2, 0, 16], tete=[0, 0, -30], brasD=[14, -46, 0])),
        (.74, tourne(fauche, 390, depl=[0, 0, 14], torse=[0, 0, 14], tete=[0, 0, -30], brasD=[10, -46, 0], coudeD=14)),
        (1, tourne(LAME_CROISEE, 360, depl=[0, 20, 0], pasG=[0, 20, 0], pasD=[0, 20, 0]))], vent=9)

    # Entouré : au ras du sol, deux tours sur un pied, la lame grande ouverte. Tout ce qui est autour part avec
    ras = pose(caleD=0, depl=[0, 20, -196], bassin=[16, 10, 0], dos=[6, 6, 0], torse=[6, 10, 0], tete=[-24, -14, 50], poing=1, pasG=[40, 20, 72], planteG=[8, 0, 0],
               cuisseD=[-24, 62, 0], genouD=16, piedD=[26], brasD=[-46, 72, 0], coudeD=2, epauleD=[4, 8], brasG=[-10, 84, 0], coudeG=16)

    def rase(tour, **r):
        return tourne(ras, tour, planteG=[0, tour, 0], **r)
    ajout("Lame moisson", 1.16, [
        (0, g),
        (.16, pose(depl=[-20, -10, -210], bassin=[26, 0, -78], dos=[10, 0, -12], torse=[10, 0, -32], tete=[-34, 0, 100], poing=1, pasG=[78, 130, 84], planteG=[0, -40, 0], pasD=[104, -110, 68], planteD=[0, 40, 0],
                   brasD=[30, 80, 0], coudeD=8, epauleD=[-10, 10], brasG=[-84, 20, 24], coudeG=40)),
        (.26, rase(30, depl=[0, 0, -10])),
        (.36, rase(235)),
        (.46, rase(442)),
        (.57, rase(600, depl=[0, 0, 24])),
        (.68, rase(700, depl=[0, 0, 10])),
        # il freine, un genou presque au sol, la lame qui l'a dépassé
        (.78, tourne(LAME_CROISEE, 720, depl=[0, -90, -92], bassin=[12, 0, 10], torse=[8, 0, 0], tete=[-14, 0, 0], brasD=[20, -4, 0], pasD=[20, -90, 30], planteD=[20, 0, 0])),
        (.88, tourne(LAME_CROISEE, 720, depl=[0, -90, -84], bassin=[10, 0, 6], torse=[6, 0, 0], tete=[-12, 0, 0], brasD=[18, -4, 0], pasD=[20, -90, 30], planteD=[20, 0, 0])),
        (1, tourne(g, 720, depl=[0, 20, 0], pasG=[0, 20, 0], pasD=[0, 20, 0]))], vent=9)

    # L'estoc : la lame reculée contre sa hanche, l'autre main qui vise, puis tout le bras file d'un bloc. Il l'arrache vers sa gauche
    perce = pose(depl=[0, 190, -180], bassin=[24, 0, 32], dos=[6, 0, 8], torse=[6, 0, 24], tete=[-28, 0, -62], poing=1,
                 pasG=[84, 350, 68], planteG=[0, 4, 0], pasD=[80, -150, 120], planteD=[50, 18, 0],
                 brasD=[-89, 90, 0], coudeD=2, epauleD=[10, 6], brasG=[54, 42, 0], coudeG=12, epauleG=[-14, 6])
    ajout("Lame estoc", .62, [
        (0, g),
        (.18, pose(depl=[-16, -26, -162], bassin=[20, 0, -62], dos=[8, 0, -14], torse=[8, 0, -40], tete=[-26, 0, 108], poing=1, pasG=[84, 170, 90], planteG=[-12, 4, 0], pasD=[100, -130, 72], planteD=[6, 50, 0],
                   brasD=[26, 30, 0], coudeD=112, epauleD=[-18, 8], brasG=[-98, 8, 20], coudeG=14, epauleG=[14, 0])),
        (.34, perce),
        (.46, plus(perce, depl=[0, 14, -8], bassin=[2, 0, 4], torse=[2, 0, 4])),
        (.6, plus(perce, depl=[0, 8, 0], brasD=[4, 0, 0])),
        (.8, plus(LAME_CROISEE, depl=[0, 50, -30], bassin=[8, 0, 0], pasG=[0, 80, 0], pasD=[0, 40, 0], brasD=[14, 10, 0])),
        (1, plus(LAME_CROISEE, depl=[0, 50, 0], pasG=[0, 50, 0], pasD=[0, 50, 0]))], vent=9)

    # Elle remonte : accroupi, la lame qui traîne à sa gauche, il se détend d'un coup et l'arrache vers le ciel, jusqu'à quitter le sol
    monte = pose(LIBRE, depl=[0, 170, 56], bassin=[-12, 0, -8], dos=[-10, 0, -4], torse=[-16, 0, -12], tete=[-6, 0, 22], poing=1, brasD=[-146, 12, 0], coudeD=2, epauleD=[10, 20], brasG=[42, 58, 0], coudeG=18,
                 cuisseG=[-64, 8, 0], genouG=88, piedG=[24], cuisseD=[26, 10, 0], genouD=14, piedD=[54])
    ajout("Lame remonte", .58, [
        (0, croise),
        (.18, pose(depl=[-20, 100, -242], bassin=[36, 6, 58], dos=[12, 4, 12], torse=[14, 6, 32], tete=[-40, -8, -90], poing=1, pasG=[100, 210, 68], planteG=[0, 30, 0], pasD=[92, -90, 100], planteD=[32, 26, 0],
                   brasD=[-30, -30, 20], coudeD=12, epauleD=[16, -8], brasG=[20, 62, 0], coudeG=50)),
        (.29, pose(caleD=.4, depl=[-10, 140, -110], bassin=[14, 4, 26], dos=[2, 2, 6], torse=[2, 2, 14], tete=[-24, -4, -36], poing=1, pasG=[90, 220, 84], planteG=[22, 14, 0], pasD=[88, -60, 120], planteD=[44, 20, 0], cuisseD=[10, 8, 0], genouD=30, piedD=[50],
                   brasD=[-84, -14, 10], coudeD=4, epauleD=[18, 6], brasG=[34, 60, 0], coudeG=30)),
        (.36, monte),
        (.48, plus(monte, depl=[0, 8, 36], bassin=[-6, 0, -14], torse=[-4, 0, -12], tete=[2, 0, 20], brasD=[-34, 14, 0], coudeD=14)),
        (.72, plus(LAME_HAUTE, depl=[0, 60, -50], pasG=[0, 50, 0], pasD=[0, 80, 0], bassin=[10, 0, 0], tete=[-6, 0, 0])),
        (1, plus(LAME_HAUTE, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=9)

    # Les hachures : campé, il la fait aller et venir en diagonale, quatre fois, comme on hachure un dessin. Puis un grand trait à plat pour finir
    socle = pose(depl=[0, 150, -160], bassin=[18], dos=[6], torse=[8], tete=[-28], poing=1, pasG=[106, 260, 68], planteG=[0, 20, 0], pasD=[106, -70, 88], planteD=[22, 38, 0], brasG=[8, 70, 0], coudeG=60)
    en_bas = pose(socle, depl=[12, 164, -182], bassin=[26, 5, 30], dos=[8, 2, 10], torse=[14, 4, 28], tete=[-36, -5, -66], brasD=[-46, -18, 20], coudeD=6, epauleD=[20, -8], brasG=[28, 74, 0])
    en_haut = pose(socle, depl=[-6, 150, -136], bassin=[8, -4, -22], dos=[0, -2, -8], torse=[-4, -4, -28], tete=[-16, 4, 58], brasD=[-152, 38, 0], coudeD=12, epauleD=[6, 20], brasG=[-30, 60, 0])
    ajout("Lame hachure", 1.0, [
        (0, LAME_HAUTE),
        (.11, plus(en_haut, depl=[0, -30, 6], brasD=[-20, 0, 0])),
        (.21, en_bas), (.31, en_haut), (.41, plus(en_bas, depl=[0, 14, 0])), (.51, plus(en_haut, depl=[0, 10, 0])),
        (.6, pose(depl=[-20, 90, -200], bassin=[24, 0, -72], dos=[10, 0, -12], torse=[10, 0, -36], tete=[-30, 0, 104], poing=1, pasG=[92, 280, 96], planteG=[-12, -10, 0], pasD=[108, -60, 70], planteD=[4, 52, 0],
                  brasD=[24, 80, 0], coudeD=6, epauleD=[-8, 10], brasG=[-80, 24, 24], coudeG=44)),
        (.68, plus(a_plat, depl=[0, 130, -20], pasG=[0, 150, 0], pasD=[0, 120, 0], brasD=[0, 6, 0])),
        (.78, plus(LAME_CROISEE, depl=[0, 130, -30], pasG=[0, 180, 0], pasD=[0, 140, 0], bassin=[6, 0, 8], brasD=[2, -10, 0])),
        (1, plus(LAME_CROISEE, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], vent=8)

    # L'éclair, pour finir : la lame rangée contre sa hanche gauche, il ne bouge plus. Puis il est de l'autre côté, dos à l'autre.
    # Un silence. Il se redresse, chasse l'encre de sa lame, et c'est là que l'autre éclate
    range_ = pose(depl=[14, -10, -222], bassin=[42, 0, 46], dos=[14, 0, 12], torse=[16, 0, 32], tete=[-46, 0, -84], poing=1, pasD=[84, 120, 68], planteD=[0, 8, 0], pasG=[104, -170, 88], planteG=[22, 46, 0],
                  brasD=[-34, -40, 30], coudeD=26, epauleD=[22, -8], brasG=[26, 24, 0], coudeG=96)
    passe = pose(depl=[-10, 40, -220], bassin=[32, 0, -30], dos=[8, 0, -10], torse=[10, 0, -32], tete=[-34, 0, 64], poing=1, pasD=[98, 250, 68], planteD=[0, 10, 0], pasG=[96, -210, 122], planteG=[52, 20, 0],
                 brasD=[-52, 84, 0], coudeD=2, epauleD=[0, 12], brasG=[44, 50, 0], coudeG=30)
    ajout("Lame eclair", 1.44, [
        (0, g),
        (.1, range_),
        (.23, plus(range_, depl=[0, -14, -12], bassin=[3, 0, 8], torse=[2, 0, 6], tete=[-2, 0, -12])),
        (.265, pose(LIBRE, depl=[0, 60, -120], bassin=[58, 0, 20], dos=[8, 0, 6], torse=[8, 0, 16], tete=[-62, 0, -40], poing=1, cuisseD=[-104, 6, 0], genouD=60, piedD=[6], cuisseG=[30, 6, 0], genouG=20, piedG=[54],
                    brasD=[-60, -20, 20], coudeD=10, epauleD=[20, 0], brasG=[40, 40, 0], coudeG=50)),
        (.3, passe),
        (.36, plus(passe, depl=[0, 30, -8], bassin=[0, 0, -10], torse=[0, 0, -12], tete=[0, 0, 18], brasD=[14, 6, 0])),
        (.54, plus(passe, depl=[0, 34, -4], bassin=[-1, 0, -10], torse=[-1, 0, -12], tete=[4, 0, 18], brasD=[16, 6, 0])),
        # il se relève, la tête basse, et sa lame fouette l'air vers le sol
        (.63, pose(depl=[-6, 90, -90], bassin=[8, 0, -30], dos=[4, 0, -4], torse=[4, 0, -14], tete=[0, 0, 40], poing=1, pasD=[92, 220, 68], planteD=[0, 10, 0], pasG=[92, 0, 84], planteG=[18, 26, 0],
                   brasD=[-60, 40, 0], coudeD=36, brasG=[10, 30, 0], coudeG=30)),
        (.69, pose(depl=[0, 100, -44], bassin=[2, 0, -14], dos=[0], torse=[-2, 0, -8], tete=[14, 0, 16], poing=1, pasD=[88, 170, 68], planteD=[0, 14, 0], pasG=[88, 60, 68], planteG=[0, 16, 0],
                   brasD=[6, 52, 0], coudeD=4, epauleD=[-4, -6], brasG=[4, 18, 0], coudeG=20)),
        (.86, pose(depl=[0, 100, -40], bassin=[2, 0, -10], dos=[0], torse=[-2, 0, -6], tete=[16, 0, 10], poing=1, pasD=[88, 170, 68], planteD=[0, 14, 0], pasG=[88, 60, 68], planteG=[0, 16, 0],
                   brasD=[4, 48, 0], coudeD=6, epauleD=[-4, -6], brasG=[4, 16, 0], coudeG=20)),
        (1, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=10)

    # ================================================================ en l'air
    # Un : cambré, la lame loin derrière, puis elle remonte en diagonale et l'emporte avec elle
    ramasse = pose(LIBRE, bassin=[10, 0, -40], dos=[2, 0, -10], torse=[0, 0, -34], tete=[-14, 0, 78], poing=1, brasD=[52, 60, 0], coudeD=6, epauleD=[-14, 8], brasG=[-90, 16, 20], coudeG=30,
                   cuisseG=[-84, 10, 0], genouG=100, piedG=[20], cuisseD=[-6, 14, 0], genouD=86, piedD=[40])
    ouvre = pose(LIBRE, depl=[0, 30, 0], bassin=[-4, 8, 36], dos=[-6, 6, 12], torse=[-10, 10, 28], tete=[-10, -8, -66], poing=1, brasD=[-116, 20, 0], coudeD=2, epauleD=[18, 12], brasG=[56, 62, 0], coudeG=14,
                 cuisseG=[-30, 22, 0], genouG=70, piedG=[34], cuisseD=[40, 14, 0], genouD=20, piedD=[52])
    ajout("Lame air taille", .5, [
        (0, plus(ramasse, bassin=[4, 0, 16], brasD=[-20, -10, 0], coudeD=30)),
        (.17, ramasse),
        (.34, ouvre),
        (.46, plus(ouvre, depl=[0, 6, 0], bassin=[-4, 4, 20], torse=[-4, 2, 10], tete=[0, 0, -24], brasD=[-34, -20, 0])),
        (.7, plus(ouvre, bassin=[0, 2, 18], torse=[0, 0, 8], tete=[0, 0, -20], brasD=[-30, -20, 0], coudeD=10, cuisseG=[-10, 0, 0], cuisseD=[-20, 0, 0], genouD=30)),
        (1, pose(LIBRE, bassin=[10, 0, 48], dos=[4, 0, 10], torse=[4, 0, 26], tete=[-16, 0, -78], poing=1, brasD=[-104, -24, 0], coudeD=26, epauleD=[16, 4], brasG=[10, 50, 0], coudeG=50,
                 cuisseG=[-70, 8, 0], genouG=92, piedG=[20], cuisseD=[-34, 8, 0], genouD=90, piedD=[32]))], vent=8)

    # Deux : couché dans l'air, il roule sur lui-même vers sa droite, et la lame trace un cercle entier autour de lui
    couche = pose(LIBRE, depl=[0, 20, 10], bassin=[20, -26, 0], dos=[4, -6, 0], torse=[4, -8, 0], tete=[-20, 12, -10], poing=1, brasD=[-30, 98, 0], coudeD=2, epauleD=[0, 16], brasG=[-24, 30, 0], coudeG=90,
                  cuisseG=[-48, 10, 0], genouG=84, piedG=[34], cuisseD=[-4, 22, 0], genouD=30, piedD=[48])
    ajout("Lame air vrille", .62, [
        (0, pose(LIBRE, bassin=[10, 0, 48], dos=[4, 0, 10], torse=[4, 0, 26], tete=[-16, 0, -78], poing=1, brasD=[-104, -24, 0], coudeD=26, epauleD=[16, 4], brasG=[10, 50, 0], coudeG=50,
                 cuisseG=[-70, 8, 0], genouG=92, piedG=[20], cuisseD=[-34, 8, 0], genouD=90, piedD=[32])),
        (.16, pose(LIBRE, bassin=[18, -10, 66], dos=[8, 0, 14], torse=[8, 0, 34], tete=[-22, 0, -96], poing=1, brasD=[-78, -40, 0], coudeD=50, epauleD=[20, 0], brasG=[-20, 40, 0], coudeG=84,
                   cuisse=[-86, 8, 0], genou=108, pied=[26])),
        (.3, tourne(couche, -70)),
        (.44, tourne(couche, -230)),
        (.58, tourne(couche, -350, bassin=[-4, 8, 0])),
        (.76, tourne(couche, -400, bassin=[-10, 20, 0], brasD=[-30, -20, 0], coudeD=20, genouD=40)),
        (1, pose(LIBRE, bassin=[-6, 0, -360], dos=[-6], torse=[-10], tete=[-14], poing=1, brasD=[-172, 16, 0], coudeD=40, epauleD=[0, 20], brasG=[-160, 6, 10], coudeG=56,
                 cuisseG=[-60, 8, 0], genouG=96, cuisseD=[-30, 8, 0], genouD=104, pied=[34]))], vent=8)

    # La roue : ramassé en boule, la lame tendue au bout du bras, il tourne vers l'avant comme une scie, et elle mord à chaque tour
    roue = pose(LIBRE, depl=[0, 10, 24], bassin=[0], dos=[14], torse=[18], tete=[6], poing=1, brasD=[-168, 6, 0], coudeD=4, epauleD=[6, 20], brasG=[-70, 24, 0], coudeG=92, cuisse=[-114, 8, 0], genou=122, pied=[30])
    ajout("Lame air roue", .84, [
        (0, pose(LIBRE, bassin=[10, 0, 48], dos=[4, 0, 10], torse=[4, 0, 26], tete=[-16, 0, -78], poing=1, brasD=[-104, -24, 0], coudeD=26, epauleD=[16, 4], brasG=[10, 50, 0], coudeG=50,
                 cuisseG=[-70, 8, 0], genouG=92, piedG=[20], cuisseD=[-34, 8, 0], genouD=90, piedD=[32])),
        (.12, plus(roue, bassin=[-24, 0, 0], dos=[-20, 0, 0], torse=[-26, 0, 0], brasD=[-26, 0, 0], cuisse=[60, 0, 0], genou=-30)),
        (.24, plus(roue, bassin=[56, 0, 0])),
        (.35, plus(roue, bassin=[240, 0, 0])),
        (.46, plus(roue, bassin=[416, 0, 0])),
        (.57, plus(roue, bassin=[596, 0, 0])),
        (.72, plus(roue, bassin=[690, 0, 0], dos=[-14, 0, 0], torse=[-20, 0, 0], cuisse=[40, 0, 0], genou=-30)),
        (1, pose(LIBRE, bassin=[714], dos=[-6], torse=[-10], tete=[-14], poing=1, brasD=[-172, 16, 0], coudeD=40, epauleD=[0, 20], brasG=[-160, 6, 10], coudeG=56,
                 cuisseG=[-60, 8, 0], genouG=96, cuisseD=[-30, 8, 0], genouD=104, pied=[34]))], vent=9)

    # Trois : il monte la lame à deux mains au-dessus de lui, bascule, et tombe avec elle, la pointe la première
    dresse = pose(LIBRE, depl=[0, -10, 30], bassin=[-20], dos=[-16], torse=[-24], tete=[4], poing=1, brasD=[-198, 8, 0], coudeD=30, epauleD=[0, 26], brasG=[-190, -8, 10], coudeG=44, epauleG=[0, 20],
                  cuisseG=[10, 10, 0], genouG=100, cuisseD=[26, 10, 0], genouD=112, pied=[46])
    pique = pose(LIBRE, depl=[0, 20, 10], bassin=[30], dos=[16], torse=[20], tete=[-34], poing=1, brasD=[-56, -8, 0], coudeD=4, epauleD=[20, -8], brasG=[-60, -20, 24], coudeG=22, epauleG=[16, -6],
                 cuisseG=[-94, 14, 0], genouG=106, piedG=[30], cuisseD=[-72, 14, 0], genouD=116, piedD=[36])
    ajout("Lame plongeon", .7, [
        (0, pose(LIBRE, bassin=[-6], dos=[-6], torse=[-10], tete=[-14], poing=1, brasD=[-172, 16, 0], coudeD=40, epauleD=[0, 20], brasG=[-160, 6, 10], coudeG=56,
                 cuisseG=[-60, 8, 0], genouG=96, cuisseD=[-30, 8, 0], genouD=104, pied=[34])),
        (.26, dresse),
        (.34, plus(dresse, depl=[0, 0, 8], bassin=[-4], torse=[-4])),
        (.46, pique),
        (.6, plus(pique, depl=[0, 0, -10], bassin=[8], torse=[6], brasD=[14, 0, 0], brasG=[14, 0, 0])),
        (.8, plus(pique, brasD=[16, 6, 0], brasG=[10, 10, 0], cuisse=[14, 0, 0])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-12], poing=1, brasD=[20, 44, 0], coudeD=20, brasG=[-28, 60, 0], coudeG=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=8)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
