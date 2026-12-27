"""Les coups lourds des tentacules, chacun avec sa charge, et le second coup rapide gardé.

Une charge n'est jamais une attente : il porte, il tire, il bat, ou il se tord. Mêmes règles que animations_lourds.py, mêmes poses clés que animations_coups.py.
Le mouvement des tentacules eux-mêmes est dans src/affichage/formes/gestes.ts, aux mêmes moments.
"""
from animations import LIBRE, cles, miroir, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_TENTACULES
from animations_lourds import RETENU, charge
from animations_tentacules import tourne

# Où chaque coup touche, de 0 à 1 dans son animation. À garder d'accord avec coups-lourds.ts. « Cyclone » : quand il les soulève. « Attrape » : quand il l'écrase devant lui
IMPACT = {"Paume": .28, "Fronde": .3, "Cyclone": .24, "Attrape": .64, "Soleil": .36}
# Il bat au sol celui qu'il tient chaque fois qu'il a chargé de tant : à sa droite, à sa gauche. Et le plus longtemps qu'il puisse charger. Comme dans ecrasement.ts et combat.ts
BAT, CHARGE_MAX = .5, 2.2


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu, coup=True)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    g = GARDE_TENTACULES

    # ================================================================ la paume
    # Cambré, les deux bras au ciel, il porte une main plus grande que lui. Plus elle grandit, plus elle pèse : ses jambes ploient
    porte = pose(depl=[0, -10, -128], bassin=[2], dos=[-10], torse=[-20], tete=[-6], poing=.1, pasG=[136, 130, 68], planteG=[0, 24, 0], pasD=[136, -120, 70], planteD=[2, 34, 0],
                 bras=[-172, 30, 0], coude=16, epaule=[-2, 28])
    ploie = dict(depl=[0, -34, -92], bassin=[-2, 0, 0], dos=[-4, 0, 0], torse=[-6, 0, 0], tete=[4, 0, 0], bras=[-6, 6, 0], coude=14)
    ajout("Charge paume", RETENU, [
        (0, plus(porte, depl=[0, 30, -70], bassin=[24, 0, 0], dos=[14, 0, 0], torse=[22, 0, 0], tete=[-20, 0, 0], bras=[110, 10, 0])),
        *charge(porte, ploie, dict(depl=[0, 0, -10], dos=[-1, 0, 0], torse=[-2, 0, 0], coude=2))], vent=2)

    # Il se hausse sous elle, la tire derrière sa tête, et la jette au sol de tout son poids. Il y reste appuyé
    abat = pose(depl=[0, 170, -250], bassin=[30], dos=[10], torse=[14], tete=[-34], poing=.1, pasG=[126, 390, 68], planteG=[0, 20, 0], pasD=[118, -110, 116], planteD=[48, 30, 0],
                bras=[-112, 14, 0], coude=2, epaule=[30, -4])
    ajout("Paume", .92, [
        (0, plus(porte, **ploie)),
        (.12, plus(porte, depl=[0, -10, 96], bassin=[-12, 0, 0], dos=[-6, 0, 0], torse=[-8, 0, 0], tete=[10, 0, 0], bras=[-16, 0, 0], pasG=[-10, 0, 22], planteG=[26, 0, 0], pasD=[-10, 0, 30], planteD=[30, 0, 0])),
        (.2, plus(porte, depl=[0, 90, -10], bassin=[18, 0, 0], dos=[14, 0, 0], torse=[20, 0, 0], tete=[-24, 0, 0], bras=[26, -10, 0], pasG=[-14, 150, 40], pasD=[-14, 0, 34], planteD=[34, 0, 0])),
        (.28, abat),
        (.35, plus(abat, depl=[0, 10, -22], bassin=[5, 0, 0], torse=[4, 0, 0], tete=[-6, 0, 0], bras=[6, 0, 0])),
        (.54, plus(abat, depl=[0, 6, -14], bassin=[3, 0, 0], tete=[-3, 0, 0])),
        (.72, pose(depl=[0, 120, -130], bassin=[-2], dos=[-4], torse=[-12], tete=[2], poing=0, pasG=[112, 370, 72], planteG=[-4, 18, 0], pasD=[106, -40, 92], planteD=[26, 26, 0], bras=[-120, 62, 0], coude=18, epaule=[-6, 20])),
        (1, plus(g, depl=[0, 150, 0], pasG=[0, 150, 0], pasD=[0, 150, 0]))], vent=8)

    # ================================================================ la fronde
    # Ses tentacules plantés loin devant lui, il se couche en arrière de tout son poids et recule, les talons dans le sol : l'élastique, c'est lui
    tire = pose(depl=[0, -70, -190], bassin=[-20], dos=[6], torse=[12], tete=[2], poing=.8, pasG=[104, 190, 72], planteG=[-10, 12, 0], pasD=[112, 60, 72], planteD=[-6, 26, 0],
                bras=[-74, 34, 0], coude=4, epaule=[26, -6])
    couche = dict(depl=[0, -96, -64], bassin=[-15, 0, 0], dos=[2, 0, 0], torse=[2, 0, 0], tete=[11, 0, 0], bras=[8, -4, 0], pasG=[0, 50, 4], planteG=[-8, 0, 0], pasD=[0, 40, 4], planteD=[-8, 0, 0])
    ajout("Charge fronde", RETENU, [
        # il les jette d'abord des deux bras, puis se laisse aller en arrière
        (0, pose(depl=[0, 110, -140], bassin=[28], dos=[8], torse=[12], tete=[-34], poing=.2, pasG=[96, 230, 68], planteG=[0, 14, 0], pasD=[100, -80, 88], planteD=[24, 28, 0], bras=[-112, 26, 0], coude=4, epaule=[28, 2])),
        *charge(tire, couche, dict(depl=[0, -10, -5], bassin=[-2, 0, 0], tete=[1, 0, 0], bras=[1, 0, 0]))], vent=2)

    # Lâché : il part comme une pierre, en vrille, les deux pieds les premiers. Il les plante dans l'autre, et repart en salto arrière
    fleche = pose(LIBRE, depl=[0, 40, 136], bassin=[-82, 360, 0], dos=[6], torse=[8], tete=[34], poing=.6, bras=[-150, 24, 0], coude=6, epaule=[0, 20], cuisse=[-12, 4, 0], genou=3, pied=[-16])
    ajout("Fronde", .84, [
        (0, plus(tire, **couche)),
        (.07, pose(LIBRE, depl=[0, 20, -30], bassin=[-34, 24, 0], dos=[14], torse=[18], tete=[8], poing=.6, bras=[-104, 30, 0], coude=6, epaule=[26, 0], cuisse=[-106, 6, 0], genou=120, pied=[10])),
        (.15, pose(LIBRE, depl=[0, 30, 90], bassin=[-62, 130, 0], dos=[12], torse=[16], tete=[16], poing=.6, bras=[-120, 28, 0], coude=8, epaule=[14, 10], cuisse=[-84, 5, 0], genou=96, pied=[4])),
        (.24, plus(fleche, depl=[0, -10, -6], bassin=[6, -70, 0], cuisse=[-20, 0, 0], genou=22)),
        (.3, fleche),
        (.36, plus(fleche, depl=[0, 20, 6], bassin=[-4, 0, 0], cuisse=[-24, 0, 0], genou=40)),
        (.49, pose(LIBRE, depl=[0, 0, 230], bassin=[-160, 360, 0], dos=[-14], torse=[-20], tete=[-22], poing=.1, bras=[-110, 64, 0], coude=14, epaule=[0, 14], cuisse=[-10, 8, 0], genou=18, pied=[44])),
        (.62, pose(LIBRE, depl=[0, 0, 210], bassin=[-256, 360, 0], dos=[26], torse=[28], tete=[16], poing=.6, bras=[-50, 40, 0], coude=50, cuisse=[-114, 8, 0], genou=116, pied=[24])),
        (.76, pose(LIBRE, depl=[0, 0, 50], bassin=[-338, 360, 0], dos=[8], torse=[10], tete=[-16], poing=.2, bras=[-30, 78, 0], coude=16, cuisse=[-46, 8, 0], genou=46, pied=[14])),
        (.85, pose(depl=[0, 10, -238], bassin=[-326, 360, 0], dos=[14], torse=[16], tete=[-46], poing=.2, pasG=[108, 90, 68], planteG=[0, 24, 0], pasD=[108, -80, 74], planteD=[8, 30, 0], bras=[18, 70, 0], coude=14, epaule=[0, 12])),
        (1, plus(g, bassin=[-360, 360, 0]))], vent=9)

    # ================================================================ celui qu'il attrape
    # Le bras droit l'accroche, le gauche le ligote aussi, et il s'assoit sur ses appuis pour l'arracher du sol
    jette = pose(depl=[10, 150, -150], bassin=[32, 0, 26], dos=[6, 0, 8], torse=[10, 0, 22], tete=[-40, 0, -48], poing=-.5, pasG=[92, 290, 68], planteG=[0, 6, 0], pasD=[92, -150, 104], planteD=[38, 26, 0],
                 brasD=[-118, 8, 0], coudeD=2, epauleD=[28, 4], brasG=[52, 44, 0], coudeG=16)
    serre = pose(depl=[-10, -100, -226], bassin=[0, 0, -16], dos=[4, 0, -4], torse=[8, 0, -12], tete=[-14, 0, 28], poing=1, pasG=[122, 150, 78], planteG=[-10, 20, 0], pasD=[130, -80, 68], planteD=[0, 44, 0],
                 brasD=[-66, 20, 0], coudeD=34, epauleD=[-4, 4], brasG=[-74, 18, 0], coudeG=26, epauleG=[8, 2])
    leve = pose(depl=[0, 0, -120], bassin=[-6], dos=[-6], torse=[-10], tete=[2], poing=1, pasG=[132, 110, 72], planteG=[4, 24, 0], pasD=[134, -80, 74], planteD=[8, 38, 0], bras=[-130, 8, 0], coude=16, epaule=[8, 16])
    vole = pose(LIBRE, depl=[0, 20, 250], bassin=[-22], dos=[-14], torse=[-26], tete=[6], poing=1, bras=[-178, 12, 0], coude=14, epaule=[6, 30], cuisseG=[-40, 12, 0], genouG=88, piedG=[30], cuisseD=[22, 14, 0], genouD=74, piedD=[40])
    ecrase = pose(depl=[0, 110, -262], bassin=[54], dos=[20], torse=[26], tete=[-70], poing=1, pasG=[122, 230, 68], planteG=[0, 20, 0], pasD=[114, -90, 110], planteD=[42, 28, 0], bras=[-64, 6, 0], coude=4, epaule=[24, 0])
    ajout("Attrape", 1.16, [
        (0, g),
        (.08, pose(depl=[-16, -50, -150], bassin=[12, 0, -36], dos=[0, 0, -8], torse=[-4, 0, -22], tete=[-14, 0, 60], poing=.4, pasG=[96, 130, 82], planteG=[-8, 0, 0], pasD=[98, -130, 68], planteD=[0, 50, 0], brasD=[52, 70, 0], coudeD=30, epauleD=[-14, 10], brasG=[-50, 20, 0], coudeG=40)),
        (.14, jette),
        (.2, plus(jette, depl=[0, -10, -6], bassin=[2, 0, -10], torse=[0, 0, -10], tete=[0, 0, 20], brasD=[6, 0, 0], coudeD=6, brasG=[-150, -20, 0])),
        (.28, serre),
        (.36, leve),
        (.46, vole),
        (.55, plus(vole, depl=[0, 20, 26], bassin=[4, 0, 0], torse=[-6, 0, 0], bras=[-10, 0, 0], cuisse=[-8, 0, 0])),
        (.64, ecrase),
        (.7, plus(ecrase, depl=[0, 8, -14], bassin=[4, 0, 0])),
        (.85, plus(ecrase, depl=[0, -20, 90], bassin=[-26, 0, 0], torse=[-10, 0, 0], tete=[26, 0, 0], bras=[14, 26, 0], coude=16)),
        (1, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=5)

    # Touche gardée, il s'en sert comme d'une masse : au-dessus de sa tête, puis contre le sol à sa droite, puis à sa gauche, encore et encore
    haut = pose(depl=[0, 0, -34], bassin=[-8], dos=[-10], torse=[-18], tete=[-2], poing=1, pasG=[168, 40, 86], planteG=[18, 30, 0], pasD=[168, -20, 86], planteD=[18, 34, 0], bras=[-178, 8, 0], coude=8, epaule=[4, 30])
    a_droite = pose(depl=[-104, 10, -246], bassin=[42, 0, -50], dos=[16, 0, -10], torse=[20, 0, -24], tete=[-50, 0, 8], poing=1, pasD=[196, 30, 68], planteD=[0, 66, 0], pasG=[150, -10, 100], planteG=[36, -22, 0],
                    bras=[-74, 4, 0], coude=2, epaule=[26, 0])
    a_gauche = miroir(a_droite)
    cote = {-1: a_droite, 1: a_gauche}
    suite, sens = [(0, leve), (.33, plus(haut, depl=[14, 0, 0], bassin=[0, 0, 8], torse=[0, 6, 6]))], -1
    for n in range(1, 5):
        ici = cote[sens]
        suite += [(n * BAT, ici), (n * BAT + .1, plus(ici, depl=[8 * sens, 0, -16], bassin=[4, 0, 0], torse=[4, 0, 0]))]
        suite += [(min(CHARGE_MAX, n * BAT + .33), plus(haut, depl=[-14 * sens, 0, 0], bassin=[0, 0, -8 * sens], torse=[0, -6 * sens, -6 * sens]))]
        sens = -sens
    ajout("Charge battage", RETENU, [(c / CHARGE_MAX, p) for c, p in suite], vent=5)

    # ================================================================ le cyclone
    # Tordu sur une jambe comme un ressort, les deux tentacules enroulés autour de lui. Il s'y tord encore
    tordu = pose(depl=[0, 10, -216], bassin=[30, 0, -72], dos=[14, 0, -14], torse=[18, 0, -38], tete=[-38, 0, 94], poing=.8, pasG=[92, 110, 72], planteG=[4, -40, 0], pasD=[104, -100, 88], planteD=[26, 30, 0],
                 brasD=[30, 26, 0], coudeD=70, brasG=[-72, -40, 50], coudeG=80, epaule=[12, -6])
    ajout("Charge cyclone", RETENU, [
        (0, plus(tordu, depl=[0, 0, 96], bassin=[-12, 0, 44], torse=[-6, 0, 22], tete=[14, 0, -54], brasG=[0, 40, 0])),
        *charge(tordu, dict(depl=[0, -8, -52], bassin=[8, 0, -26], dos=[2, 0, -5], torse=[4, 0, -12], tete=[-8, 0, 32], brasD=[8, -6, 0], brasG=[4, -6, 8]),
                dict(depl=[0, 0, -9], bassin=[1, 0, -3], torse=[2, 0, -2], tete=[-2, 0, 4]))], vent=2)

    # Il se dévrille d'un coup et ne s'arrête plus : quatre tours, de plus en plus haut, porté par son propre vent. À la fin il s'ouvre, et tout part
    toupie = pose(LIBRE, depl=[0, 0, 10], bassin=[8], dos=[0], torse=[-4], tete=[-8, 0, 26], poing=.1, bras=[-16, 78, 0], coude=6, epaule=[6, 14], cuisseG=[-86, 14, 0], genouG=118, piedG=[34], cuisseD=[4, 4, 0], genouD=6, piedD=[52])
    ajout("Cyclone", 1.34, [
        (0, plus(tordu, depl=[0, -8, -52], bassin=[8, 0, -26], dos=[2, 0, -5], torse=[4, 0, -12], tete=[-8, 0, 32], brasD=[8, -6, 0], brasG=[4, -6, 8])),
        (.08, tourne(toupie, 40, depl=[0, 0, -150], bassin=[10, 0, 0], cuisseG=[20, 0, 0], cuisseD=[-50, 0, 0], genouD=70, bras=[10, -20, 0])),
        (.16, tourne(toupie, 260, depl=[0, 0, -40])),
        (.24, tourne(toupie, 500, depl=[0, 0, 50])),
        (.34, tourne(toupie, 800, depl=[0, 0, 170], bras=[-20, 10, 0])),
        (.44, tourne(toupie, 1090, depl=[0, 0, 280], bras=[-50, 14, 0])),
        (.53, tourne(toupie, 1330, depl=[0, 0, 350], bras=[-86, 4, 0], epaule=[0, 10])),
        (.6, tourne(pose(toupie, bassin=[-10], dos=[-10], torse=[-20], tete=[10], bras=[-60, 108, 0], coude=0, epaule=[-10, 22], cuisseG=[-30, 22, 0], genouG=70, cuisseD=[16, 16, 0], genouD=30), 1430, depl=[0, 0, 360])),
        (.68, tourne(pose(toupie, bassin=[-4], dos=[-6], torse=[-14], tete=[0], bras=[-40, 104, 0], coude=4, cuisseG=[-44, 14, 0], genouG=60, cuisseD=[-10, 14, 0], genouD=40), 1452, depl=[0, 0, 250])),
        (.79, plus(g, bassin=[16, 0, 1444], depl=[0, 0, -130], torse=[8, 0, 0], tete=[-16, 0, 0], bras=[-10, 24, 0], pasG=[14, 30, 0], pasD=[14, -20, 0])),
        (1, tourne(g, 1440))], vent=9)

    # ================================================================ coup rapide gardé, une fois sur deux : le soleil
    # Il s'écrase sur ses appuis, bascule en arrière, et son pied droit monte sous le menton de l'autre. Il finit son tour avec lui, en l'air
    fauche = pose(LIBRE, depl=[0, 60, 60], bassin=[-74, 0, 0], dos=[-6], torse=[-8], tete=[20], poing=.8, brasG=[-150, 40, 0], brasD=[-140, 50, 0], coude=16, epaule=[0, 18],
                  cuisseD=[-62, 2, 0], genouD=2, piedD=[-18], cuisseG=[-16, 8, 0], genouG=96, piedG=[36])
    ajout("Soleil", .7, [
        (0, GARDE),
        (.17, pose(depl=[6, 10, -232], bassin=[38, 0, 16], dos=[16, 0, 4], torse=[18, 0, 12], tete=[-50, 0, -30], poing=.8, pasG=[88, 120, 68], planteG=[0, 14, 0], pasD=[92, -90, 84], planteD=[20, 32, 0], brasG=[46, 30, 0], coudeG=30, brasD=[30, 34, 0], coudeD=40)),
        (.27, pose(LIBRE, depl=[0, 40, -40], bassin=[-22, 0, 6], dos=[-10], torse=[-18, 0, 4], tete=[4], poing=.8, bras=[-150, 30, 0], coude=22, epaule=[0, 18], cuisseG=[-14, 6, 0], genouG=14, piedG=[50], cuisseD=[24, 6, 0], genouD=76, piedD=[36])),
        (.36, fauche),
        (.44, plus(fauche, depl=[0, 10, 60], bassin=[-54, 0, 0], dos=[-6, 0, 0], torse=[-10, 0, 0], tete=[-30, 0, 0], cuisseD=[-4, 0, 0], cuisseG=[24, 0, 0], genouG=-30)),
        (.58, pose(LIBRE, depl=[0, 20, 130], bassin=[-222], dos=[14], torse=[18], tete=[0], poing=.9, bras=[-90, 40, 0], coude=50, cuisseD=[-60, 6, 0], genouD=50, piedD=[20], cuisseG=[-92, 8, 0], genouG=110, piedG=[26])),
        (.74, pose(LIBRE, depl=[0, 30, 80], bassin=[-318], dos=[12], torse=[14], tete=[-6], poing=.9, bras=[-60, 48, 0], coude=56, cuisse=[-92, 8, 0], genou=106, pied=[24])),
        (1, pose(LIBRE, depl=[0, 40, 20], bassin=[-354, 0, 4], dos=[4], torse=[2, 0, 4], tete=[-6, 0, -6], poing=.9, brasD=[-86, 30, 0], coudeD=74, brasG=[-30, 44, 0], coudeG=78,
                 cuisseG=[-74, 8, 0], genouG=92, piedG=[18], cuisseD=[-24, 8, 0], genouD=76, piedD=[34]))], vent=6)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
