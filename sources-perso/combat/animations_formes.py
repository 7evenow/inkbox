"""Animations de ses deux formes : le bras droit en lame, puis les deux bras en tentacules.

Mêmes poses clés que animations_coups.py. La lame et les tentacules ne sont pas dans le modèle : le jeu les fait pousser de ses bras,
et elles suivent leur mouvement avec du retard. Les gestes sont donc amples, partent des hanches, et le bras finit tendu.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus

# Où chaque coup touche, de 0 à 1 dans son animation. « Attrape » : quand il écrase au sol celui qu'il a saisi.
IMPACT = {"Lame taille": .36, "Lame revers": .4, "Lame fendoir": .52, "Fouette": .55, "Pique": .36, "Attrape": .7}

# La lame est lourde : il la laisse traîner derrière lui, basse, et se tient de profil
GARDE_LAME = pose(depl=[0, 0, -112], bassin=[16, 0, -34], dos=[8, 0, -6], torse=[8, 4, -14], tete=[-20, -2, 52], poing=1,
                  pasG=[80, 150, 68], planteG=[0, 0, 0], pasD=[96, -130, 76], planteD=[10, 44, 0],
                  brasD=[18, 38, 0], coudeD=8, epauleD=[-4, -6], brasG=[-40, 30, 10], coudeG=84)

# Les bras pendent loin du corps, les épaules hautes, le dos rond : ce sont eux qui le portent
GARDE_TENTACULES = pose(depl=[0, 0, -96], bassin=[18], dos=[12], torse=[14], tete=[-34], poing=.2,
                        pasG=[96, 70, 68], planteG=[0, 22, 0], pasD=[96, -70, 72], planteD=[6, 26, 0],
                        bras=[-8, 52, 0], coude=16, epaule=[4, 14])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ la lame
    g = GARDE_LAME
    ajout("Garde lame", 1.5, [
        (0, g),
        (.3, plus(g, depl=[4, 4, -14], bassin=[2, 0, 2], torse=[3, 0, 3], tete=[-4, 0, -4], brasD=[-4, 3, 0], brasG=[4, 0, 0], coudeG=5)),
        (.55, plus(g, depl=[8, 0, -4], bassin=[1, 1, 0], torse=[-1, 0, -2], tete=[0, -1, 2], brasD=[3, -2, 0], brasG=[-4, 2, 0])),
        (.8, plus(g, depl=[4, -2, 6], bassin=[-2, 0, -2], torse=[-2, 0, -3], tete=[3, 0, 4], brasD=[5, 0, 0], brasG=[-2, 0, 0], coudeG=-4))], True, 1)

    # Il serre son poing contre lui, puis le jette vers le ciel : la lame en jaillit, et son poids le tire vers l'arrière
    ouvre = pose(depl=[-14, -20, -70], bassin=[-4, 8, -30], dos=[-8, 4, -8], torse=[-12, 8, -20], tete=[-14, -8, 34], poing=1,
                 pasG=[92, 140, 68], planteG=[0, 8, 0], pasD=[96, -110, 68], planteD=[0, 44, 0],
                 brasD=[-60, 118, 0], coudeD=4, epauleD=[4, 26], brasG=[24, 52, 0], coudeG=44)
    ajout("Lame pousse", .86, [
        (0, plus(g, brasD=[-30, -10, 0], coudeD=30)),
        (.24, pose(depl=[4, 34, -190], bassin=[34, 0, 14], dos=[18, 0, 4], torse=[22, 0, 12], tete=[-14, 0, -20], poing=1, pasG=[86, 140, 68], planteG=[0, 10, 0], pasD=[90, -110, 86], planteD=[20, 34, 0],
                   brasD=[-58, -8, 30], coudeD=112, epauleD=[14, -6], brasG=[-66, -6, 20], coudeG=92)),
        (.44, ouvre),
        (.56, plus(ouvre, depl=[-6, -10, -8], bassin=[-3, 2, -8], torse=[-4, 2, -6], brasD=[10, 10, 0], tete=[-2, 0, 8])),
        (.74, plus(ouvre, depl=[6, 14, -36], bassin=[14, -4, -4], torse=[14, -4, 0], tete=[-4, 4, 6], brasD=[64, -44, 0], brasG=[-40, -10, 0], coudeG=30)),
        (1, g)], vent=3)

    # Un : la lame part de derrière et fauche à plat, tout son corps se dévrille avec elle
    touche = pose(depl=[10, 120, -150], bassin=[20, 4, 36], dos=[8, 2, 12], torse=[10, 4, 22], tete=[-26, -4, -60], poing=1,
                  pasG=[88, 232, 68], planteG=[0, 14, 0], pasD=[82, -150, 112], planteD=[42, 20, 0],
                  brasD=[-74, 46, 10], coudeD=6, epauleD=[18, 4], brasG=[40, 48, 0], coudeG=60)
    croise = pose(depl=[-16, 130, -132], bassin=[16, -2, 62], dos=[8, 0, 14], torse=[12, -2, 34], tete=[-22, 2, -92], poing=1,
                  pasG=[92, 200, 68], planteG=[0, 30, 0], pasD=[80, -90, 90], planteD=[26, 30, 0],
                  brasD=[-78, -30, 30], coudeD=22, epauleD=[20, 0], brasG=[30, 56, 0], coudeG=64)
    ajout("Lame taille", .56, [
        (0, g),
        (.17, plus(g, depl=[-10, -20, -46], bassin=[4, 0, -22], dos=[0, 0, -6], torse=[0, 0, -20], tete=[-4, 0, 40], brasD=[12, 26, 0], brasG=[-30, 0, 20], coudeG=-30, pasG=[0, 40, 26], planteG=[-10, 0, 0])),
        (.36, touche),
        (.5, plus(croise, depl=[0, 4, -8], brasD=[2, -10, 0])),
        (.7, plus(croise, brasD=[4, -14, 0], depl=[0, 0, 4])),
        (1, croise)], vent=8)

    # Deux : il repart de l'autre côté en pivotant sur lui-même, la lame monte en diagonale
    haut = pose(depl=[14, 150, -86], bassin=[2, 6, 334], dos=[-2, 4, -6], torse=[-4, 8, -18], tete=[-12, -6, 46], poing=1,
                pasG=[86, 210, 68], planteG=[0, 0, 0], pasD=[92, -90, 104], planteD=[36, 40, 0],
                brasD=[-104, 62, 0], coudeD=6, epauleD=[10, 16], brasG=[30, 60, 0], coudeG=40)
    ajout("Lame revers", .66, [
        (0, croise),
        (.13, plus(croise, depl=[-6, 10, -46], bassin=[6, 0, 24], torse=[4, 0, 6], tete=[0, 0, 4], brasD=[10, -8, 0], coudeD=8)),
        (.26, pose(LIBRE, depl=[0, 146, -60], bassin=[14, 0, 196], dos=[6, 0, 6], torse=[8, 0, 10], tete=[-18, 0, 20], poing=1, cuisseG=[-30, 14, 0], genouG=50, piedG=[24], cuisseD=[-44, 20, 0], genouD=84, piedD=[30],
                   brasD=[-60, 50, 0], coudeD=10, brasG=[0, 50, 0], coudeG=70)),
        (.4, haut),
        (.52, plus(haut, depl=[4, -6, 6], bassin=[-2, 2, -14], torse=[-2, 2, -12], tete=[0, 0, 14], brasD=[-30, 26, 0])),
        (.72, plus(haut, depl=[4, -6, -6], bassin=[0, 0, -18], torse=[0, 0, -14], tete=[0, 0, 18], brasD=[-44, 20, 0], coudeD=14)),
        (1, pose(depl=[8, 130, -110], bassin=[8, 2, 326], dos=[2, 0, -6], torse=[2, 4, -16], tete=[-18, -2, 46], poing=1, pasG=[84, 210, 68], planteG=[0, 0, 0], pasD=[94, -70, 84], planteD=[18, 44, 0],
                 brasD=[-146, 40, 0], coudeD=30, epauleD=[6, 20], brasG=[-50, 30, 10], coudeG=70))], vent=8)

    # La fin : il s'envole, la lame passe derrière son dos, et il l'abat des deux mains jusque dans le sol
    fend = pose(depl=[0, 190, -176], bassin=[46, 0, 6], dos=[18, 0, 0], torse=[20, 0, -4], tete=[-56, 0, 2], poing=1,
                pasG=[84, 330, 68], planteG=[0, 4, 0], pasD=[86, -60, 104], planteD=[42, 24, 0],
                brasD=[-150, 6, 0], coudeD=4, epauleD=[20, 0], brasG=[-146, -14, 20], coudeG=26)
    ajout("Lame fendoir", 1.02, [
        (0, plus(g, brasD=[-120, 0, 0], coudeD=20, depl=[0, 0, -10])),
        (.14, pose(depl=[0, 30, -214], bassin=[34, 0, -20], dos=[14, 0, -4], torse=[14, 0, -14], tete=[-42, 0, 34], poing=1, pasG=[80, 130, 68], pasD=[88, -90, 84], planteD=[20, 34, 0],
                   brasD=[40, 40, 0], coudeD=10, brasG=[30, 40, 0], coudeG=40)),
        (.28, pose(LIBRE, depl=[0, 80, 170], bassin=[6, 0, -14], dos=[-8, 0, -4], torse=[-12, 0, -10], tete=[-10, 0, 24], poing=1, cuisseG=[-70, 8, 0], genouG=100, piedG=[26], cuisseD=[20, 6, 0], genouD=50, piedD=[50],
                   brasD=[-170, 30, 0], coudeD=20, brasG=[-150, 10, 0], coudeG=30)),
        (.4, pose(LIBRE, depl=[0, 130, 250], bassin=[-14, 0, -4], dos=[-14], torse=[-20, 0, -4], tete=[14, 0, 6], poing=1, cuisseG=[-40, 10, 0], genouG=110, piedG=[40], cuisseD=[24, 8, 0], genouD=96, piedD=[50],
                  brasD=[-206, 8, 0], coudeD=40, brasG=[-196, -6, 10], coudeG=46)),
        (.47, pose(LIBRE, depl=[0, 170, 96], bassin=[26, 0, 0], dos=[8], torse=[12], tete=[-34, 0, 2], poing=1, cuisseG=[-80, 6, 0], genouG=60, piedG=[4], cuisseD=[10, 6, 0], genouD=60, piedD=[40],
                   brasD=[-184, 6, 0], coudeD=10, brasG=[-178, -10, 14], coudeG=26)),
        (.52, fend),
        (.6, plus(fend, depl=[0, 8, -26], bassin=[6, 0, 0], torse=[4, 0, 0], brasD=[6, 0, 0])),
        (.76, plus(fend, depl=[0, -2, 4])),
        (.88, plus(fend, depl=[0, -50, 50], bassin=[-24, 0, -16], torse=[-6, 0, -6], tete=[26, 0, 20], brasD=[90, 20, 0], brasG=[80, 30, 0], coudeG=40, pasG=[0, -20, 0])),
        (1, plus(g, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], vent=8)

    # ================================================================ les tentacules
    g = GARDE_TENTACULES
    ajout("Garde tentacules", 1.8, [
        (0, g),
        (.25, plus(g, depl=[8, 0, -12], bassin=[2, 2, 3], torse=[2, 1, 4], tete=[-3, -2, -5], brasG=[-6, 5, 0], brasD=[5, -3, 0], coudeG=6)),
        (.5, plus(g, depl=[0, 4, 4], bassin=[-2], torse=[-3], tete=[4], bras=[4, 4, 0])),
        (.75, plus(g, depl=[-8, 0, -10], bassin=[2, -2, -3], torse=[2, -1, -4], tete=[-3, 2, 5], brasG=[5, -3, 0], brasD=[-6, 5, 0], coudeD=6))], True, 1)

    # Il croise les bras, se plie, puis les ouvre en grand : elles jaillissent et claquent au sol
    ouvre = pose(depl=[0, 10, -60], bassin=[-6], dos=[-10], torse=[-16], tete=[-6], poing=-.4, pasG=[104, 60, 68], planteG=[0, 24, 0], pasD=[104, -60, 68], planteD=[0, 30, 0],
                 bras=[-20, 116, 0], coude=6, epaule=[0, 24])
    ajout("Tentacules poussent", .9, [
        (0, plus(g, coude=10)),
        (.26, pose(depl=[0, 40, -196], bassin=[38], dos=[20], torse=[26], tete=[-10], poing=1, pasG=[94, 80, 68], planteG=[0, 20, 0], pasD=[94, -60, 84], planteD=[18, 26, 0], bras=[-62, -22, 30], coude=104, epaule=[14, -8])),
        (.46, ouvre),
        (.58, plus(ouvre, depl=[0, -8, 6], bassin=[-3], torse=[-4], bras=[6, 10, 0])),
        (.78, plus(g, depl=[0, 12, -44], bassin=[8], torse=[8], tete=[-10], bras=[-14, -4, 0])),
        (1, g)], vent=2)

    # Le grand coup de fouet : le bras droit va chercher derrière, et ramène tout à plat devant lui
    touche = pose(depl=[0, 70, -140], bassin=[18, 0, 40], dos=[8, 0, 14], torse=[12, 0, 30], tete=[-26, 0, -74], poing=.2, pasG=[96, 200, 68], planteG=[0, 20, 0], pasD=[90, -140, 104], planteD=[36, 24, 0],
                  brasD=[-88, 20, 0], coudeD=6, epauleD=[20, 6], brasG=[36, 60, 0], coudeG=20)
    ajout("Fouette", .72, [
        (0, g),
        (.22, pose(depl=[-10, -20, -140], bassin=[18, 0, -50], dos=[6, 0, -14], torse=[4, 0, -34], tete=[-22, 0, 88], poing=.2, pasG=[92, 150, 80], planteG=[-8, 0, 0], pasD=[98, -120, 68], planteD=[0, 46, 0],
                   brasD=[46, 78, 0], coudeD=8, epauleD=[-10, 12], brasG=[-60, 40, 0], coudeG=30)),
        (.4, touche),
        (.52, plus(touche, bassin=[2, 0, 16], torse=[2, 0, 12], tete=[0, 0, -24], brasD=[4, -44, 10], coudeD=10)),
        (.74, plus(touche, depl=[0, 0, 10], bassin=[0, 0, 10], torse=[2, 0, 4], tete=[0, 0, -12], brasD=[30, -34, 10], coudeD=24)),
        (1, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=5)

    # La pique : les deux bras partent ensemble droit devant, tout son corps derrière
    lance = pose(depl=[0, 170, -190], bassin=[52, 0, 8], dos=[8], torse=[10, 0, 4], tete=[-60, 0, -6], poing=-.3, pasG=[80, 330, 68], planteG=[0, 6, 0], pasD=[80, -190, 118], planteD=[50, 16, 0],
                 bras=[-122, 6, 0], coude=3, epaule=[28, 4])
    ajout("Pique", .78, [
        (0, g),
        (.2, pose(depl=[0, -50, -180], bassin=[24, 0, -10], dos=[2], torse=[-6, 0, -6], tete=[-22, 0, 12], poing=.6, pasG=[88, 140, 92], planteG=[-14, 8, 0], pasD=[94, -120, 68], planteD=[0, 36, 0],
                  bras=[62, 30, 0], coude=84, epaule=[-16, 8])),
        (.36, lance),
        (.56, plus(lance, depl=[0, 12, -6], bras=[-3, 0, 0])),
        (.76, plus(lance, depl=[0, -50, 40], bassin=[-20], torse=[0], tete=[20], bras=[50, 14, 0], coude=30)),
        (1, plus(g, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))], vent=8)

    # Attrapé : il lance ses bras, se cambre pour l'arracher du sol, le tient au-dessus de lui, et l'abat
    leve = pose(depl=[0, -30, -66], bassin=[-18], dos=[-12], torse=[-18], tete=[6], poing=1, pasG=[104, 110, 68], planteG=[0, 14, 0], pasD=[104, -110, 68], planteD=[0, 34, 0],
                bras=[-160, 38, 0], coude=8, epaule=[8, 26])
    abat = pose(depl=[0, 70, -226], bassin=[56], dos=[20], torse=[24], tete=[-72], poing=1, pasG=[104, 160, 68], planteG=[0, 14, 0], pasD=[100, -110, 100], planteD=[34, 26, 0],
                bras=[-52, 8, 0], coude=6, epaule=[18, 0])
    ajout("Attrape", 1.5, [
        (0, g),
        (.09, pose(depl=[0, -30, -150], bassin=[20], dos=[4], torse=[0], tete=[-22], poing=.2, pasG=[94, 110, 78], pasD=[96, -110, 68], planteD=[0, 30, 0], bras=[50, 40, 0], coude=50, epaule=[-10, 8])),
        (.19, pose(depl=[0, 110, -140], bassin=[34], dos=[8], torse=[10], tete=[-46], poing=-.4, pasG=[90, 210, 68], pasD=[90, -130, 100], planteD=[34, 22, 0], bras=[-108, 8, 0], coude=4, epaule=[24, 4])),
        (.32, pose(depl=[0, 60, -190], bassin=[28], dos=[10], torse=[12], tete=[-42], poing=1, pasG=[100, 150, 68], planteG=[0, 14, 0], pasD=[100, -120, 74], planteD=[6, 30, 0], bras=[-76, 10, 0], coude=34, epaule=[10, 0])),
        (.5, leve),
        (.6, plus(leve, depl=[0, -14, 14], bassin=[-4], torse=[-5], bras=[-12, 0, 0])),
        (.7, abat),
        (.76, plus(abat, depl=[0, 6, -20], bassin=[5], bras=[6, 0, 0])),
        (.87, plus(abat, depl=[0, -10, 20], bassin=[-10], tete=[10])),
        (1, plus(g, depl=[0, 30, 0], pasG=[0, 30, 0], pasD=[0, 30, 0]))], vent=4)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
