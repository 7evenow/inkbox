"""Les coups lourds : d'abord la charge, touche gardée, puis le coup.

Une charge dure tant qu'il retient son coup : il se ramasse vite, s'enfonce encore, lentement, et à fond il ne fait plus que respirer.
Il ne tremble jamais. Elle finit dans la pose d'où part le coup qui la suit : lâché plus tôt, il part de là où il en est.
Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus
from animations_formes import GARDE_LAME
from animations_lame import LAME_HAUTE, tourne

# Où chaque coup touche, de 0 à 1 dans son animation. À garder d'accord avec coups-lourds.ts.
IMPACT = {"Lame guillotine": .4, "Lame croissant": .2, "Lame geyser": .22}
# Le plus longtemps qu'il puisse retenir un coup, en secondes, et la part de ce temps où il est chargé à fond. Comme RETENU dans combat.ts
RETENU, A_FOND = 1.21, .4545


def charge(P, enfonce, souffle):
    """Il prend la pose P, s'y enfonce de `enfonce`, puis y respire de `souffle`."""
    fond = plus(P, **enfonce)
    return [(.13, P), (.28, plus(P, **{k: [x * .62 for x in v] if isinstance(v, list) else v * .62 for k, v in enfonce.items()})), (A_FOND, fond),
            (.6, plus(fond, **souffle)), (.76, fond), (.9, plus(fond, **souffle)), (1, plus(fond, **{k: [x * .6 for x in v] if isinstance(v, list) else v * .6 for k, v in souffle.items()}))]


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    g = GARDE_LAME

    # ================================================================ la guillotine
    # Assis très bas sur ses jambes écartées, de biais, la lame dressée à deux mains au-dessus de son épaule droite. Elle grandit, il ploie dessous
    dresse = pose(depl=[-14, -40, -196], bassin=[8, 0, -34], dos=[-2, 0, -8], torse=[-2, -4, -22], tete=[-8, 2, 62], poing=1,
                  pasG=[104, 220, 68], planteG=[0, 6, 0], pasD=[122, -170, 70], planteD=[2, 58, 0],
                  brasD=[-66, 30, 0], coudeD=128, epauleD=[4, 18], brasG=[-84, -34, 26], coudeG=92, epauleG=[16, 6])
    enfonce = dict(depl=[-10, -46, -74], bassin=[4, 0, -16], dos=[0, 0, -4], torse=[-4, -4, -10], tete=[2, 0, 28], brasD=[-12, 6, 0], coudeD=8, brasG=[-6, -4, 0])
    ajout("Charge guillotine", RETENU, [
        (0, plus(LAME_HAUTE, depl=[0, -60, -40], brasD=[40, 0, 0], coudeD=50)),
        *charge(dresse, enfonce, dict(depl=[2, 0, -10], bassin=[1, 0, -2], torse=[-2, 0, -2], brasD=[-3, 0, 0], brasG=[-3, 0, 0]))], vent=2)

    # Il se détend, roule en l'air avec elle, un tour entier la tête la première, et elle s'abat à la fin du tour, jusque dans le sol
    fend = pose(depl=[0, 190, -186], bassin=[24, 0, 10], dos=[10, 0, 2], torse=[14, 0, -6], tete=[-34, 0, -4], poing=1,
                pasG=[104, 390, 68], planteG=[0, 10, 0], pasD=[112, -120, 118], planteD=[50, 30, 0],
                brasD=[-114, 4, 0], coudeD=4, epauleD=[20, -4], brasG=[-108, -18, 22], coudeG=26, epauleG=[14, -4])
    boule = pose(LIBRE, depl=[0, 120, 300], bassin=[0], dos=[14], torse=[16], tete=[8], poing=1, brasD=[-172, 6, 0], coudeD=10, epauleD=[6, 22], brasG=[-164, -10, 14], coudeG=30,
                 cuisseG=[-104, 10, 0], genouG=112, piedG=[30], cuisseD=[-78, 10, 0], genouD=118, piedD=[36])
    ajout("Lame guillotine", .92, [
        (0, plus(dresse, **enfonce)),
        (.07, pose(depl=[0, 40, -60], bassin=[10, 0, -14], dos=[-8], torse=[-16, 0, -6], tete=[-10, 0, 20], poing=1, pasG=[90, 200, 86], planteG=[18, 0, 0], pasD=[100, -120, 122], planteD=[50, 30, 0],
                   brasD=[-168, 16, 0], coudeD=46, epauleD=[4, 24], brasG=[-150, 0, 10], coudeG=50)),
        (.15, plus(boule, depl=[0, -30, -30], bassin=[60, 0, 0], dos=[-14, 0, 0], torse=[-22, 0, 0], cuisse=[50, 0, 0], genou=-50)),
        (.24, plus(boule, bassin=[196, 0, 0])),
        (.33, plus(boule, depl=[0, 30, 10], bassin=[330, 0, 0], brasD=[-14, 0, 0], coudeD=14, brasG=[-10, 0, 0], cuisseD=[40, 0, 0], genouD=-30)),
        (.4, plus(fend, bassin=[360, 0, 0])),
        (.47, plus(fend, depl=[0, 14, -44], bassin=[368, 0, 0], dos=[2, 0, 0], torse=[5, 0, 0], tete=[-8, 0, 0], brasD=[12, 0, 0], brasG=[12, 0, 0])),
        # il reste là, les deux mains sur sa lame plantée, puis l'arrache
        (.7, plus(fend, depl=[0, 8, -26], bassin=[364, 0, 0], torse=[3, 0, 0], tete=[-4, 0, 0], brasD=[10, 0, 0], brasG=[10, 0, 0])),
        (.84, plus(fend, depl=[0, -40, 40], bassin=[346, 0, -22], torse=[-6, 0, -8], tete=[14, 0, 26], brasD=[60, 26, 0], coudeD=16, brasG=[66, 34, 0], coudeG=40, pasG=[0, -40, 0])),
        (1, plus(g, bassin=[360, 0, 0], depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], vent=9)

    # ================================================================ le croissant
    # Presque au sol, tordu vers sa gauche, la lame tendue loin derrière lui, la tête basse. Il attend
    range_ = pose(depl=[20, 0, -226], bassin=[30, 0, 46], dos=[8, 0, 12], torse=[10, 0, 34], tete=[-30, 0, -92], poing=1, pasD=[96, 210, 68], planteD=[0, 6, 0], pasG=[118, -200, 92], planteG=[24, 50, 0],
                  brasD=[-108, -14, 0], coudeD=20, epauleD=[24, -4], brasG=[-10, 14, 30], coudeG=70, epauleG=[-6, 0])
    enfonce = dict(depl=[10, -30, -46], bassin=[6, 0, 14], dos=[2, 0, 4], torse=[2, 0, 8], tete=[-8, 0, -26], brasD=[-7, 0, 0], brasG=[6, 4, 0])
    ajout("Charge croissant", RETENU, [
        (0, plus(range_, depl=[0, 0, 80], bassin=[-14, 0, -30], torse=[-6, 0, -16], tete=[10, 0, 44], brasD=[-10, 30, 0], coudeD=20)),
        *charge(range_, enfonce, dict(depl=[0, 0, -9], bassin=[1, 0, 2], torse=[2, 0, 2], tete=[-2, 0, -4]))], vent=2)

    # Tout se dévrille d'un coup : un pas immense, le bras grand ouvert, la lame a déjà fini de l'autre côté. Il tient la pose, le temps que l'encre file
    tranche = pose(depl=[-6, 180, -206], bassin=[30, 0, -16], dos=[6, 0, -8], torse=[8, 0, -22], tete=[-32, 0, 44], poing=1, pasD=[96, 400, 68], planteD=[0, 6, 0], pasG=[104, -200, 122], planteG=[52, 24, 0],
                   brasD=[-78, 58, 0], coudeD=2, epauleD=[10, 10], brasG=[40, 60, 0], coudeG=24)
    ouvert = plus(tranche, depl=[-8, 26, -14], bassin=[2, 0, -30], dos=[0, 0, -8], torse=[0, 0, -24], tete=[0, 0, 56], brasD=[24, 34, 0], brasG=[8, 14, 0])
    ajout("Lame croissant", .92, [
        (0, plus(range_, **enfonce)),
        (.1, plus(range_, depl=[-4, 70, -20], bassin=[2, 0, -14], torse=[0, 0, 0], tete=[0, 0, 14], pasD=[2, 130, 14], planteD=[-10, 0, 0], planteG=[20, -16, 0])),
        (.2, tranche),
        (.27, ouvert),
        (.5, plus(ouvert, depl=[-2, 6, -8], bassin=[1, 0, -4], brasD=[4, 4, 0])),
        # il se redresse, et sa lame repasse au-dessus de son épaule
        (.76, plus(LAME_HAUTE, depl=[0, 40, -50], bassin=[8, 0, -14], tete=[-4, 0, 10], pasG=[0, -120, 0], pasD=[0, 200, -16], brasD=[30, 10, 0])),
        (1, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))], vent=10)

    # ================================================================ le geyser
    # Un genou presque à terre, il enfonce sa lame dans le sol des deux mains et pèse dessus de tout son poids : l'encre y descend
    plante = pose(depl=[-6, 30, -214], bassin=[20, 0, -8], dos=[8], torse=[10, 0, -8], tete=[-24, 0, 14], poing=1, pasG=[112, 230, 68], planteG=[0, 18, 0], pasD=[100, -150, 112], planteD=[58, 18, 0],
                  brasD=[-92, -4, 0], coudeD=4, epauleD=[18, -4], brasG=[-90, -24, 22], coudeG=28, epauleG=[16, -4])
    enfonce = dict(depl=[0, 16, -66], bassin=[6, 0, 0], dos=[3, 0, 0], torse=[5, 0, 0], tete=[-8, 0, 0], brasD=[-4, 0, 0], brasG=[-4, 0, 0])
    ajout("Charge geyser", RETENU, [
        # il la lève d'abord très haut, puis la plante d'un coup sec
        (0, pose(depl=[0, 30, -60], bassin=[-4, 0, -10], dos=[-8], torse=[-14, 0, -6], tete=[0, 0, 14], poing=1, pasG=[92, 190, 76], planteG=[6, 10, 0], pasD=[98, -120, 84], planteD=[16, 34, 0],
                 brasD=[-176, 10, 0], coudeD=40, epauleD=[0, 24], brasG=[-160, -8, 12], coudeG=56)),
        *charge(plante, enfonce, dict(depl=[0, 2, -8], bassin=[1, 0, 0], torse=[2, 0, 0], tete=[-2, 0, 0]))], vent=2)

    # Il l'arrache vers le ciel, en se dépliant des talons jusqu'au bout du bras. Le sol se déchire devant lui
    arrache = pose(depl=[0, 120, -70], bassin=[4, 0, -4], dos=[-4], torse=[-6, 0, -6], tete=[-16, 0, 8], poing=1, pasG=[96, 280, 68], planteG=[0, 10, 0], pasD=[98, -80, 124], planteD=[52, 22, 0],
                   brasD=[-112, 8, 0], coudeD=2, epauleD=[16, 8], brasG=[-108, -18, 20], coudeG=20, epauleG=[14, 4])
    ciel = pose(LIBRE, depl=[0, 150, 60], bassin=[-18, 0, -14], dos=[-14, 0, -4], torse=[-22, 0, -14], tete=[-2, 0, 26], poing=1, brasD=[-178, 14, 0], coudeD=6, epauleD=[4, 24], brasG=[20, 70, 0], coudeG=20,
                cuisseG=[-58, 10, 0], genouG=84, piedG=[26], cuisseD=[24, 10, 0], genouD=20, piedD=[54])
    ajout("Lame geyser", .9, [
        (0, plus(plante, **enfonce)),
        (.09, plus(plante, depl=[0, 20, -30], bassin=[4, 0, 0], brasD=[20, 0, 0], brasG=[20, 0, 0], coudeD=-14)),
        (.2, arrache),
        (.3, ciel),
        (.44, plus(ciel, depl=[0, 10, 30], bassin=[-4, 0, -10], torse=[-2, 0, -6], tete=[0, 0, 14], brasD=[-20, 10, 0], coudeD=20)),
        (.68, plus(LAME_HAUTE, depl=[0, 60, -60], pasG=[0, 60, 0], pasD=[0, 80, 0], bassin=[10, 0, 0], tete=[-6, 0, 0])),
        (1, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))], vent=9)
    # ================================================================ la toupie des tentacules
    # Tordu sur ses jambes comme un ressort, ses deux bras ramenés contre lui. La toupie part de là
    tordu = pose(depl=[0, 10, -230], bassin=[36, 0, -66], dos=[16, 0, -12], torse=[20, 0, -36], tete=[-44, 0, 90], poing=.6, pasG=[96, 130, 80], planteG=[0, -34, 0], pasD=[104, -90, 68], planteD=[0, 40, 0],
                 brasD=[40, 50, 0], coudeD=30, brasG=[-60, -26, 40], coudeG=60, epaule=[8, -4])
    ajout("Charge toupie", RETENU, [
        (0, plus(tordu, depl=[0, 0, 100], bassin=[-14, 0, 40], torse=[-6, 0, 20], tete=[16, 0, -50])),
        *charge(tordu, dict(depl=[0, -10, -44], bassin=[6, 0, -22], dos=[2, 0, -4], torse=[2, 0, -10], tete=[-6, 0, 28], brasD=[6, 6, 0], brasG=[0, -4, 6]),
                dict(depl=[0, 0, -9], bassin=[1, 0, -2], torse=[2, 0, -2], tete=[-2, 0, 3]))], vent=2)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
