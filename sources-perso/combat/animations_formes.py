"""Animations de ses deux formes : comment la lame et les tentacules poussent, sa garde avec chacune, et ses bras quand il court.

Mêmes poses clés que animations_coups.py. La lame et les tentacules ne sont pas dans le modèle : le jeu les fait pousser de ses bras.
Leurs coups sont dans animations_lame.py et animations_tentacules.py.
"""
from animations import cles, pose
from animations_combat import plus

# Quand les tentacules crèvent ses bras, puis claquent au sol
ECLOSION = [.31, .64]

# La lame pend devant lui, en travers, la pointe près du sol : son poids lui tire l'épaule vers le bas
GARDE_LAME = pose(depl=[0, 0, -92], bassin=[10, 0, -10], dos=[8, 0, 4], torse=[10, 6, 8], tete=[-22, -6, 4], poing=1,
                  pasG=[84, 110, 68], planteG=[0, 14, 0], pasD=[98, -100, 72], planteD=[6, 40, 0],
                  brasD=[-24, 40, 0], coudeD=44, epauleD=[6, -4], brasG=[-24, 30, 10], coudeG=70)

# Les bras pendent loin du corps, les épaules hautes, le dos rond : ce sont eux qui le portent
GARDE_TENTACULES = pose(depl=[0, 0, -96], bassin=[18], dos=[12], torse=[14], tete=[-34], poing=.2,
                        pasG=[96, 70, 68], planteG=[0, 22, 0], pasD=[96, -70, 72], planteD=[6, 26, 0],
                        bras=[-8, 52, 0], coude=16, epaule=[4, 14])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu, coup=True)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ la lame
    g = GARDE_LAME
    ajout("Garde lame", 1.5, [
        (0, g),
        (.3, plus(g, depl=[4, 4, -14], bassin=[2, 0, 2], torse=[3, 0, 3], tete=[-4, 0, -4], brasD=[-4, 3, 0], brasG=[4, 0, 0], coudeG=5)),
        (.55, plus(g, depl=[8, 0, -4], bassin=[1, 1, 0], torse=[-1, 0, -2], tete=[0, -1, 2], brasD=[3, -2, 0], brasG=[-4, 2, 0])),
        (.8, plus(g, depl=[4, -2, 6], bassin=[-2, 0, -2], torse=[-2, 0, -3], tete=[3, 0, 4], brasD=[5, 0, 0], brasG=[-2, 0, 0], coudeG=-4))], True, 1)

    # En courant ou en l'air, seuls ses bras viennent d'ici : la lame file derrière lui, la pointe basse
    c = pose(g, brasD=[58, 36, 0], coudeD=10, epauleD=[-12, 6])
    ajout("Lame en course", .62, [(0, c), (.25, plus(c, brasD=[-7, 3, 0], coudeD=4)), (.5, plus(c, brasD=[2, -3, 0])), (.75, plus(c, brasD=[-6, -2, 0], coudeD=5))], True)

    # Il serre son poing contre lui, puis jette le bras sur le côté, vers le bas : la lame en jaillit, déjà dans le bon sens
    ouvre = pose(depl=[-18, 10, -64], bassin=[2, 6, -22], dos=[-4, 4, -4], torse=[-6, 8, -14], tete=[-10, -8, 12], poing=1,
                 pasG=[92, 120, 68], planteG=[0, 12, 0], pasD=[104, -100, 68], planteD=[0, 44, 0],
                 brasD=[-26, 70, 0], coudeD=8, epauleD=[6, 14], brasG=[16, 48, 0], coudeG=50)
    ajout("Lame pousse", .86, [
        (0, plus(g, brasD=[0, -14, 0], coudeD=10)),
        (.24, pose(depl=[4, 34, -190], bassin=[34, 0, 14], dos=[18, 0, 4], torse=[22, 0, 12], tete=[-14, 0, -20], poing=1, pasG=[86, 120, 68], planteG=[0, 12, 0], pasD=[94, -100, 86], planteD=[20, 38, 0],
                   brasD=[-52, 14, 0], coudeD=96, epauleD=[14, -6], brasG=[-66, -6, 20], coudeG=92)),
        (.42, ouvre),
        (.54, plus(ouvre, depl=[-6, -6, -4], bassin=[-2, 2, -6], torse=[-3, 2, -5], brasD=[2, 8, 0], tete=[-2, 0, 6])),
        # le poids de la lame le rattrape : elle retombe devant lui
        (.76, plus(g, depl=[-4, 6, -40], bassin=[8, 2, 2], torse=[6, 2, 2], tete=[-8, 0, 0], brasD=[-4, 4, 0], coudeD=-4)),
        (1, g)], vent=3)

    # ================================================================ les tentacules
    g = GARDE_TENTACULES
    ajout("Garde tentacules", 1.8, [
        (0, g),
        (.25, plus(g, depl=[8, 0, -12], bassin=[2, 2, 3], torse=[2, 1, 4], tete=[-3, -2, -5], brasG=[-6, 5, 0], brasD=[5, -3, 0], coudeG=6)),
        (.5, plus(g, depl=[0, 4, 4], bassin=[-2], torse=[-3], tete=[4], bras=[4, 4, 0])),
        (.75, plus(g, depl=[-8, 0, -10], bassin=[2, -2, -3], torse=[2, -1, -4], tete=[-3, 2, 5], brasG=[5, -3, 0], brasD=[-6, 5, 0], coudeD=6))], True, 1)

    # En courant ou en l'air, ses bras partent en arrière, et elles flottent derrière lui
    c = pose(g, bras=[40, 42, 0], coude=10, epaule=[-10, 10])
    ajout("Tentacules en course", .62, [(0, c), (.25, plus(c, brasG=[-10, 4, 0], brasD=[8, 0, 0])), (.5, c), (.75, plus(c, brasG=[8, 0, 0], brasD=[-10, 4, 0]))], True)

    # Il se referme sur ses bras, l'encre y bout ; elles crèvent d'un coup, le cambrent, montent très haut, et il les abat au sol
    serre = pose(depl=[0, 40, -214], bassin=[40, 0, -4], dos=[22], torse=[28, 0, 6], tete=[-2, 0, -6], poing=1, pasG=[92, 96, 68], planteG=[0, 18, 0], pasD=[92, -80, 88], planteD=[22, 26, 0],
                 brasG=[-66, -26, 30], brasD=[-54, -22, 30], coude=112, epaule=[16, -10])
    creve = pose(depl=[0, -10, -54], bassin=[-8], dos=[-14], torse=[-24], tete=[-22], poing=-.5, pasG=[108, 90, 68], planteG=[0, 24, 0], pasD=[108, -90, 72], planteD=[6, 32, 0],
                 bras=[34, 66, 0], coude=10, epaule=[-14, 14])
    monte = pose(depl=[0, 0, 26], bassin=[-6], dos=[-8], torse=[-14], tete=[2], poing=-.3, pasG=[104, 86, 94], planteG=[28, 24, 0], pasD=[104, -84, 98], planteD=[32, 30, 0],
                 bras=[-30, 146, 0], coude=14, epaule=[0, 30])
    abat = pose(depl=[0, 60, -222], bassin=[44], dos=[16], torse=[20], tete=[-50], poing=.2, pasG=[112, 150, 68], planteG=[0, 26, 0], pasD=[108, -110, 96], planteD=[32, 32, 0],
                bras=[-30, 76, 0], coude=4, epaule=[14, 0])
    ajout("Tentacules poussent", 1.15, [
        (0, plus(g, coude=10)),
        (.18, serre),
        (.29, plus(serre, depl=[0, 6, -18], bassin=[4], torse=[5], coude=8)),
        (.36, creve),
        (.42, plus(creve, depl=[0, -10, 8], torse=[-6], tete=[-6], bras=[6, 8, 0])),
        (.54, monte),
        (.57, plus(monte, depl=[0, -6, 6], torse=[-4], bras=[-6, 6, 0])),
        (.64, abat),
        (.7, plus(abat, depl=[0, 6, -18], bassin=[5], torse=[4])),
        (.84, plus(g, depl=[0, 6, 26], bassin=[-6], torse=[-6], tete=[8], bras=[4, 12, 0])),
        (1, g)], vent=3)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
