"""Les coups de tentacules, au sol et en l'air.

Le corps est le manche, ses bras sont les fouets : la hanche part d'abord, puis l'épaule, et tout se dévide jusqu'au bout. L'élan est court, le claquement sec.
Il ne frappe jamais deux fois de suite du même bras : la fin d'un coup arme déjà l'autre. Mêmes poses clés que animations_coups.py.
Le mouvement des tentacules eux-mêmes est dans src/affichage/formes/gestes.ts, aux mêmes moments.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus
from animations_formes import GARDE_TENTACULES

# Où chaque coup touche, de 0 à 1 dans son animation. À garder d'accord avec coups-formes.ts. « Mitraille » : le premier de ses cinq coups.
# « Attrape » : quand il écrase au sol celui qu'il a saisi.
IMPACT = {"Fouette": .31, "Fouette revers": .3, "Claque": .38, "Mitraille": .16, "Ciseaux": .36, "Pique": .3, "Toupie": .4, "Attrape": .64,
          "Pieux": .36, "Couronne": .4, "Harpon": .46, "Echasses": .48,
          "Air fouet": .36, "Air ciseaux": .4, "Massue": .48}

# Enroulé vers sa gauche, le bras gauche déjà loin derrière lui : la fin du fouet, et l'élan du retour
ENROULE_A_GAUCHE = pose(depl=[36, 112, -160], bassin=[22, 0, 66], dos=[8, 0, 16], torse=[14, 0, 48], tete=[-28, 0, -112], poing=0, pasG=[104, 220, 68], planteG=[0, 34, 0], pasD=[92, -120, 108], planteD=[42, 22, 0],
                        brasD=[-78, -36, 0], coudeD=22, epauleD=[24, 0], brasG=[42, 92, 0], coudeG=16, epauleG=[-18, 14])
# Puis vers sa droite, un pas plus loin
ENROULE_A_DROITE = pose(depl=[-32, 170, -156], bassin=[20, 0, -66], dos=[8, 0, -16], torse=[14, 0, -48], tete=[-26, 0, 112], poing=0, pasD=[100, 280, 68], planteD=[0, 34, 0], pasG=[94, -50, 106], planteG=[42, 24, 0],
                        brasG=[-78, -36, 0], coudeG=22, epauleG=[24, 0], brasD=[42, 92, 0], coudeD=16, epauleD=[-18, 14])


def tourne(P, tour, **r):
    """La même pose, tournée de tant de degrés vers sa gauche, et de petits écarts."""
    return plus(P, **{**r, "bassin": [a + b for a, b in zip(r.get("bassin", [0, 0, 0]), [0, 0, tour])]})


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ au sol
    g = GARDE_TENTACULES

    # Le fouet : un coup de hanche, et le bras droit claque à plat, de droite à gauche
    arme = pose(depl=[-26, -10, -146], bassin=[16, 0, -46], dos=[6, 0, -12], torse=[6, 0, -36], tete=[-20, 0, 86], poing=.3, pasG=[94, 140, 82], planteG=[-8, -8, 0], pasD=[106, -110, 68], planteD=[0, 54, 0],
                brasD=[34, 102, 0], coudeD=20, epauleD=[-20, 16], brasG=[-66, 2, 0], coudeG=30, epauleG=[12, 0])
    touche = pose(depl=[18, 100, -152], bassin=[20, 0, 34], dos=[8, 0, 12], torse=[12, 0, 30], tete=[-28, 0, -68], poing=-.2, pasG=[104, 220, 68], planteG=[0, 20, 0], pasD=[92, -130, 104], planteD=[38, 26, 0],
                  brasD=[-88, 34, 0], coudeD=4, epauleD=[26, 6], brasG=[30, 74, 0], coudeG=18, epauleG=[-12, 10])
    ajout("Fouette", .58, [
        (0, g),
        (.15, arme),
        (.23, plus(arme, depl=[24, 60, -8], bassin=[2, 0, 52], torse=[2, 0, 10], tete=[-2, 0, -58], pasG=[6, 60, -14], planteG=[8, 16, 0], brasD=[-20, -4, 0])),
        (.31, touche),
        (.42, ENROULE_A_GAUCHE),
        (.6, plus(ENROULE_A_GAUCHE, depl=[4, 4, -4], bassin=[0, 0, 5], brasG=[4, 4, 0])),
        (1, plus(g, depl=[0, 100, 0], pasG=[0, 100, 0], pasD=[0, 100, 0]))], vent=8)

    # Le retour : un pas du pied droit, le corps se dévrille d'un coup, et le gauche claque dans l'autre sens
    touche = pose(depl=[-16, 156, -146], bassin=[18, 0, -34], dos=[8, 0, -12], torse=[12, 0, -30], tete=[-26, 0, 68], poing=-.2, pasD=[100, 280, 68], planteD=[0, 20, 0], pasG=[94, -50, 102], planteG=[38, 26, 0],
                  brasG=[-88, 34, 0], coudeG=4, epauleG=[26, 6], brasD=[30, 74, 0], coudeD=18, epauleD=[-12, 10])
    ajout("Fouette revers", .56, [
        (0, ENROULE_A_GAUCHE),
        (.12, plus(ENROULE_A_GAUCHE, depl=[2, 10, -14], bassin=[2, 0, 4], brasG=[4, 6, 0], pasD=[4, 60, 40])),
        (.21, plus(ENROULE_A_GAUCHE, depl=[-20, 40, 14], bassin=[0, 0, -56], torse=[0, 0, -14], tete=[0, 0, 64], pasD=[8, 300, 10], planteD=[-46, 0, 0], brasG=[-20, 0, 0], brasD=[40, 30, 0])),
        (.3, touche),
        (.41, ENROULE_A_DROITE),
        (.6, plus(ENROULE_A_DROITE, depl=[-4, 4, -4], bassin=[0, 0, -5], brasD=[4, 4, 0])),
        (1, plus(g, depl=[0, 160, 0], pasG=[0, 160, 0], pasD=[0, 160, 0]))], vent=8)

    # La claque : il saute, les deux bras jetés derrière la tête, cambré comme un arc, et les abat ensemble devant lui
    cambre = pose(LIBRE, depl=[0, 90, 140], bassin=[-18], dos=[-16], torse=[-28], tete=[14], poing=-.3, bras=[-200, 26, 0], coude=20, epaule=[-8, 28],
                  cuisseG=[-36, 12, 0], genouG=104, piedG=[36], cuisseD=[28, 12, 0], genouD=84, piedD=[50])
    abat = pose(depl=[0, 200, -240], bassin=[50], dos=[18], torse=[22], tete=[-62], poing=.1, pasG=[110, 330, 68], planteG=[0, 20, 0], pasD=[106, -40, 108], planteD=[42, 28, 0],
                bras=[-96, 10, 0], coude=2, epaule=[28, 0])
    ajout("Claque", .8, [
        (0, ENROULE_A_DROITE),
        (.12, pose(depl=[0, 120, -212], bassin=[34, 0, -10], dos=[12], torse=[14, 0, -6], tete=[-42, 0, 14], poing=0, pasG=[96, 190, 72], planteG=[0, 14, 0], pasD=[100, 20, 76], planteD=[10, 26, 0],
                   bras=[44, 40, 0], coude=16, epaule=[-14, 6])),
        (.24, plus(cambre, depl=[0, -14, -30], bassin=[4, 0, 0], brasG=[20, 0, 0], brasD=[20, 0, 0])),
        (.31, cambre),
        (.38, abat),
        (.47, plus(abat, depl=[0, 12, -18], bassin=[6], torse=[6], tete=[-8], bras=[34, 8, 0])),
        (.66, plus(abat, depl=[0, 4, 8], bras=[40, 20, 0], coude=12)),
        (1, plus(g, depl=[0, 170, 0], pasG=[0, 170, 0], pasD=[0, 170, 0]))], vent=8)

    # La rafale : planté bas sur ses jambes, les épaules comme des pistons, un bras puis l'autre, et pour finir les deux avec tout son poids
    assise = pose(depl=[0, 90, -186], bassin=[24], dos=[8], torse=[8], tete=[-36], poing=-.2, pasG=[118, 230, 68], planteG=[0, 24, 0], pasD=[112, -130, 88], planteD=[24, 34, 0], bras=[36, 56, 0], coude=92, epaule=[-14, 10])
    droite = plus(assise, depl=[14, 30, -6], bassin=[2, 0, 18], torse=[4, 0, 32], tete=[-4, 0, -48], brasD=[-130, -46, 0], coudeD=-90, epauleD=[44, -4])
    gauche = plus(assise, depl=[-14, 34, -6], bassin=[2, 0, -18], torse=[4, 0, -32], tete=[-4, 0, 48], brasG=[-130, -46, 0], coudeG=-90, epauleG=[44, -4])
    ajout("Mitraille", .98, [
        (0, ENROULE_A_DROITE),
        (.09, plus(assise, bassin=[0, 0, -20], torse=[-4, 0, -22], tete=[0, 0, 40], depl=[-10, -40, 20])),
        (.16, droite),
        (.26, gauche),
        (.36, plus(droite, depl=[0, 14, -4])),
        (.46, plus(gauche, depl=[0, 18, -4])),
        (.53, plus(assise, depl=[0, -40, 24], bassin=[-20], torse=[-18], tete=[22], bras=[10, 14, 0], coude=10)),
        (.6, pose(depl=[0, 240, -206], bassin=[36], dos=[12], torse=[14], tete=[-50], poing=-.5, pasG=[112, 420, 68], planteG=[0, 14, 0], pasD=[104, -130, 118], planteD=[48, 24, 0], bras=[-112, 12, 0], coude=2, epaule=[34, 4])),
        (.7, pose(depl=[0, 256, -212], bassin=[38], dos=[12], torse=[16], tete=[-52], poing=-.5, pasG=[112, 420, 68], planteG=[0, 14, 0], pasD=[104, -124, 120], planteD=[50, 24, 0], bras=[-110, 16, 0], coude=2, epaule=[36, 4])),
        (1, plus(g, depl=[0, 200, 0], pasG=[0, 200, 0], pasD=[0, 200, 0]))], vent=8)

    # La pique : il s'efface, le bras droit armé derrière la tête, puis tout son corps se dévrille derrière la pointe. Le gauche part en arrière
    arme = pose(depl=[-30, -80, -160], bassin=[8, 0, -46], dos=[-2, 0, -10], torse=[-10, 0, -30], tete=[-10, 0, 78], poing=.6, pasG=[84, 170, 84], planteG=[-14, 4, 0], pasD=[104, -160, 68], planteD=[0, 58, 0],
                brasD=[34, 104, 0], coudeD=70, epauleD=[-16, 20], brasG=[-70, 14, 0], coudeG=24, epauleG=[12, 0])
    lance = pose(depl=[14, 230, -222], bassin=[46, 0, 34], dos=[8, 0, 10], torse=[10, 0, 26], tete=[-52, 0, -62], poing=-.4, pasG=[84, 400, 68], planteG=[0, 4, 0], pasD=[84, -190, 122], planteD=[52, 20, 0],
                 brasD=[-146, 8, 0], coudeD=2, epauleD=[32, 8], brasG=[66, 34, 0], coudeG=12, epauleG=[-14, 6])
    ajout("Pique", .64, [
        (0, g),
        (.12, plus(arme, depl=[0, 30, 34], brasD=[-20, -14, 0], coudeD=-10)),
        (.2, arme),
        (.24, plus(arme, depl=[0, -8, -14], torse=[-4, 0, -6], brasD=[6, 0, 0])),
        (.3, lance),
        (.37, plus(lance, depl=[0, 16, -8], bassin=[2, 0, 3])),
        (.5, plus(lance, depl=[0, 10, -4], brasD=[3, 0, 0])),
        (.68, pose(depl=[0, 130, -130], bassin=[14, 0, 0], dos=[4], torse=[2, 0, -6], tete=[-22, 0, 8], poing=.4, pasG=[92, 290, 68], planteG=[0, 14, 0], pasD=[92, -30, 84], planteD=[18, 26, 0], brasD=[-20, 70, 0], coudeD=30, brasG=[10, 60, 0], coudeG=20)),
        (1, plus(g, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))], vent=8)

    # Les ciseaux : les deux bras s'ouvrent très loin derrière lui, la poitrine offerte, puis se croisent devant d'un seul claquement
    ouvert = pose(depl=[0, -60, -130], bassin=[-4], dos=[-14], torse=[-26], tete=[14], poing=-.3, pasG=[104, 150, 76], planteG=[-10, 16, 0], pasD=[108, -140, 68], planteD=[0, 40, 0],
                  bras=[50, 88, 0], coude=8, epaule=[-24, 12])
    croise = pose(depl=[0, 170, -200], bassin=[28], dos=[12], torse=[16], tete=[-38], poing=.8, pasG=[108, 320, 68], planteG=[0, 14, 0], pasD=[98, -130, 116], planteD=[46, 22, 0],
                  bras=[-116, -26, 30], coude=6, epaule=[30, 0])
    ajout("Ciseaux", .76, [
        (0, g),
        (.16, ouvert),
        (.26, plus(ouvert, depl=[0, -14, 14], torse=[-6], bras=[8, 4, 0])),
        (.36, croise),
        (.45, plus(croise, depl=[0, 14, -14], bassin=[4], bras=[14, -16, 0])),
        (.62, plus(croise, depl=[0, 4, 14], bras=[26, -10, 0], coude=16)),
        (1, plus(g, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))], vent=8)

    # Entouré : il bondit en tournant, les deux bras grands ouverts, et ils fauchent en cercle comme une hélice
    helice = pose(LIBRE, depl=[0, 30, 70], bassin=[6], dos=[-2], torse=[-6], tete=[-6, 0, 30], poing=-.4, bras=[-24, 92, 0], coude=4, epaule=[4, 20],
                  cuisseG=[-78, 10, 0], genouG=112, piedG=[36], cuisseD=[8, 8, 0], genouD=24, piedD=[54])
    ajout("Toupie", 1.02, [
        (0, g),
        (.13, pose(depl=[0, 10, -230], bassin=[36, 0, -66], dos=[16, 0, -12], torse=[20, 0, -36], tete=[-44, 0, 90], poing=.6, pasG=[96, 130, 80], planteG=[0, -34, 0], pasD=[104, -90, 68], planteD=[0, 40, 0],
                   brasD=[40, 50, 0], coudeD=30, brasG=[-60, -26, 40], coudeG=60, epaule=[8, -4])),
        (.21, tourne(helice, 40, depl=[0, -10, -70])),
        (.31, tourne(helice, 240)),
        (.4, tourne(helice, 440)),
        (.51, tourne(helice, 606, depl=[0, 0, 10])),
        (.62, tourne(helice, 690, depl=[0, 0, -50], cuisseG=[30, 0, 0], genouG=-50)),
        (.72, plus(g, bassin=[14, 0, 720], depl=[0, 20, -100], torse=[8, 0, 0], tete=[-14, 0, 0], bras=[-20, 26, 0], pasG=[10, 60, 0], pasD=[10, -50, 0])),
        (.83, plus(g, bassin=[12, 0, 722], depl=[0, 20, -92], torse=[8, 0, 0], tete=[-14, 0, 0], bras=[-10, 16, 0], pasG=[10, 60, 0], pasD=[10, -50, 0])),
        (1, tourne(g, 720))], vent=9)

    # Pour finir, les pieux : dressé sur la pointe des pieds, les deux bras au ciel, il les plante dans le sol devant lui. Ils ressortent plus loin, sous l'autre
    dresse = pose(depl=[0, 10, 4], bassin=[-12], dos=[-12], torse=[-22], tete=[12], poing=-.3, pasG=[96, 120, 102], planteG=[32, 10, 0], pasD=[98, -90, 106], planteD=[36, 22, 0], bras=[-196, 22, 0], coude=12, epaule=[-6, 28])
    plante = pose(depl=[0, 130, -284], bassin=[54], dos=[20], torse=[26], tete=[-70], poing=.6, pasG=[112, 250, 68], planteG=[0, 18, 0], pasD=[102, -110, 118], planteD=[50, 24, 0], bras=[-108, 10, 0], coude=4, epaule=[30, -4])
    ajout("Pieux", .88, [
        (0, g),
        (.19, dresse),
        (.24, plus(dresse, depl=[0, 40, -60], bassin=[24], torse=[10], tete=[-34], bras=[20, -4, 0], coude=-6)),
        (.31, plante),
        (.36, plus(plante, depl=[0, 8, -14], bassin=[5], torse=[4], tete=[-8])),
        (.52, plus(plante, depl=[0, 2, -2], bassin=[1], tete=[-2])),
        (.66, pose(depl=[0, 60, -120], bassin=[-8], dos=[-8], torse=[-18], tete=[10], poing=-.3, pasG=[108, 240, 68], planteG=[0, 18, 0], pasD=[102, -80, 84], planteD=[18, 26, 0], bras=[-150, 56, 0], coude=16, epaule=[-6, 24])),
        (1, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))], vent=8)

    # Entouré, la couronne : il bondit, cambré, et retombe les deux poings dans le sol. Les pieux sortent tout autour de lui
    haut = pose(LIBRE, depl=[0, 10, 340], bassin=[-20], dos=[-14], torse=[-26], tete=[16], poing=-.4, bras=[-190, 40, 0], coude=16, epaule=[-6, 26], cuisseG=[-34, 14, 0], genouG=112, piedG=[40], cuisseD=[18, 14, 0], genouD=100, piedD=[50])
    plaque = pose(depl=[0, 30, -304], bassin=[50], dos=[20], torse=[24], tete=[-50], poing=1, pasG=[196, 90, 68], planteG=[0, 40, 0], pasD=[196, -70, 76], planteD=[12, 44, 0], bras=[-96, 24, 0], coude=6, epaule=[30, -6])
    ajout("Couronne", 1.04, [
        (0, g),
        (.16, pose(depl=[0, -10, -232], bassin=[36], dos=[14], torse=[16], tete=[-46], poing=.4, pasG=[104, 70, 68], planteG=[0, 18, 0], pasD=[104, -70, 72], planteD=[6, 26, 0], bras=[58, 40, 0], coude=20)),
        (.26, haut),
        (.33, plus(haut, depl=[0, 6, 16], bassin=[12], tete=[-18], cuisse=[-16, 0, 0])),
        (.4, plaque),
        (.5, plus(plaque, depl=[0, 0, -12], bassin=[4], torse=[4])),
        (.62, plaque),
        (.77, pose(depl=[0, 10, -130], bassin=[-6], dos=[-8], torse=[-18], tete=[8], poing=-.4, pasG=[170, 80, 68], planteG=[0, 30, 0], pasD=[170, -60, 72], planteD=[6, 36, 0], bras=[-70, 108, 0], coude=10, epaule=[-8, 22])),
        (1, g)], vent=8)

    # Le harpon : le bras droit l'accroche, il se vrille en arrière pour l'arracher du sol, et sa ruade le cueille en plein vol
    lance = pose(depl=[10, 150, -150], bassin=[32, 0, 26], dos=[6, 0, 8], torse=[10, 0, 22], tete=[-40, 0, -48], poing=-.5, pasG=[92, 290, 68], planteG=[0, 6, 0], pasD=[92, -150, 104], planteD=[38, 26, 0],
                 brasD=[-118, 8, 0], coudeD=2, epauleD=[28, 4], brasG=[52, 44, 0], coudeG=16)
    ruade = pose(caleD=0, depl=[0, 130, -74], bassin=[64, 0, -184], dos=[0, 0, -2], torse=[-6, 0, -12], tete=[-34, 0, -58], poing=.8, pasG=[10, 90, 88], planteG=[22, -178, 0], planteD=[0, 180, 0], cuisseD=[34, 6, 0], genouD=2, piedD=[-24],
                 brasD=[14, 56, 0], coudeD=40, brasG=[-76, 44, 0], coudeG=36)
    ajout("Harpon", .92, [
        (0, g),
        (.19, pose(depl=[-16, -50, -150], bassin=[12, 0, -36], dos=[0, 0, -8], torse=[-4, 0, -22], tete=[-14, 0, 60], poing=.4, pasG=[96, 130, 82], planteG=[-8, 0, 0], pasD=[98, -130, 68], planteD=[0, 50, 0], brasD=[52, 70, 0], coudeD=30, epauleD=[-14, 10], brasG=[-50, 20, 0], coudeG=40)),
        (.26, lance),
        (.3, plus(lance, depl=[0, -10, -6], bassin=[2, 0, -4], brasD=[6, 0, 0], coudeD=6)),
        (.36, pose(depl=[-16, 0, -196], bassin=[10, 0, -72], dos=[6, 0, -10], torse=[10, 0, -34], tete=[-18, 0, 96], poing=1, pasG=[40, 170, 68], planteG=[0, -60, 0], pasD=[104, -110, 88], planteD=[20, 66, 0], brasD=[-24, 40, 0], coudeD=100, epauleD=[-18, 8], brasG=[-74, 20, 0], coudeG=50)),
        (.415, pose(caleD=0, depl=[0, 90, -104], bassin=[40, 0, -158], dos=[6, 0, -4], torse=[8, 0, -10], tete=[-20, 0, -58], poing=1, pasG=[14, 100, 74], planteG=[6, -150, 0], planteD=[0, 150, 0], cuisseD=[-76, 8, 0], genouD=122, piedD=[-10],
                   brasD=[-40, 36, 0], coudeD=100, brasG=[-56, 36, 0], coudeG=80)),
        (.46, ruade),
        (.56, plus(ruade, depl=[0, 12, -8], bassin=[4, 0, -6], cuisseD=[5, 0, 0])),
        (.7, pose(depl=[0, 130, -140], bassin=[20, 0, -292], dos=[8], torse=[10, 0, -10], tete=[-28, 0, -34], poing=.4, pasG=[70, 60, 78], planteG=[10, -310, 0], pasD=[84, 200, 70], planteD=[2, 300, 0], brasD=[-20, 60, 0], coudeD=40, brasG=[10, 60, 0], coudeG=30)),
        (1, plus(tourne(g, -360), depl=[0, 120, 0], pasG=[0, 120, 0], pasD=[0, 120, 0], planteG=[0, -360, 0], planteD=[0, 360, 0]))], vent=8)

    # Les échasses : ses deux bras se plantent dans le sol et le soulèvent. De là-haut il se laisse tomber sur l'autre, à pieds joints
    perche = pose(LIBRE, depl=[0, 40, 1120], bassin=[12], dos=[4], torse=[4], tete=[-40], poing=.4, bras=[-14, 42, 0], coude=4, epaule=[0, 34], cuisseG=[-94, 12, 0], genouG=112, piedG=[30], cuisseD=[-46, 12, 0], genouD=100, piedD=[44])
    tombe = pose(LIBRE, depl=[0, 190, 600], bassin=[-16], dos=[8], torse=[10], tete=[-24], poing=1, bras=[-158, 48, 0], coude=22, epaule=[0, 28], cuisse=[-26, 5, 0], genou=20, pied=[-10])
    ecrase = pose(depl=[0, 200, -284], bassin=[44], dos=[18], torse=[20], tete=[-62], poing=.4, pasG=[96, 230, 68], planteG=[0, 24, 0], pasD=[96, 170, 68], planteD=[0, 26, 0], bras=[-40, 74, 0], coude=16, epaule=[14, 6])
    ajout("Echasses", .96, [
        (0, g),
        (.2, pose(depl=[0, 10, -226], bassin=[32], dos=[12], torse=[12], tete=[-40], poing=.3, pasG=[92, 60, 68], planteG=[0, 14, 0], pasD=[92, -50, 72], planteD=[6, 22, 0], bras=[-34, 62, 0], coude=12, epaule=[12, -8])),
        (.265, plus(perche, depl=[0, -30, -560], bassin=[4], cuisse=[52, 0, 0], genou=-70)),
        (.34, perche),
        (.41, plus(perche, depl=[0, 80, 70], bassin=[10], torse=[10], cuisseG=[-20, 0, 0], genouG=14, cuisseD=[-66, 0, 0], genouD=26, bras=[-90, 20, 0], coude=20)),
        (.48, tombe),
        (.55, ecrase),
        (.64, plus(ecrase, depl=[0, 2, -16], bassin=[6], torse=[4], bras=[14, 6, 0])),
        (.78, plus(ecrase, depl=[0, -4, 60], bassin=[-12], tete=[12], bras=[10, 0, 0])),
        (1, plus(g, depl=[0, 160, 0], pasG=[0, 160, 0], pasD=[0, 160, 0]))], vent=9)

    # Touche gardée : le bras droit l'accroche, il s'assoit sur ses appuis pour l'arracher, saute avec lui, cambré, et l'abat de tout son poids
    jette = pose(depl=[10, 150, -150], bassin=[32, 0, 26], dos=[6, 0, 8], torse=[10, 0, 22], tete=[-40, 0, -48], poing=-.5, pasG=[92, 290, 68], planteG=[0, 6, 0], pasD=[92, -150, 104], planteD=[38, 26, 0],
                 brasD=[-118, 8, 0], coudeD=2, epauleD=[28, 4], brasG=[52, 44, 0], coudeG=16)
    tire = pose(depl=[-20, -110, -226], bassin=[2, 0, -34], dos=[4, 0, -6], torse=[8, 0, -26], tete=[-16, 0, 56], poing=1, pasG=[104, 170, 80], planteG=[-10, 14, 0], pasD=[112, -90, 68], planteD=[0, 50, 0],
                brasD=[-62, 26, 0], coudeD=40, epauleD=[-10, 6], brasG=[-50, 34, 0], coudeG=40)
    vole = pose(LIBRE, depl=[0, 20, 250], bassin=[-22, 0, -10], dos=[-14, 0, -4], torse=[-24, 0, -12], tete=[4, 0, 18], poing=1, brasD=[-176, 14, 0], coudeD=14, epauleD=[8, 30], brasG=[-30, 84, 0], coudeG=20,
                cuisseG=[-40, 12, 0], genouG=88, piedG=[30], cuisseD=[22, 14, 0], genouD=74, piedD=[40])
    abat = pose(depl=[0, 100, -258], bassin=[56, 0, 14], dos=[20, 0, 4], torse=[24, 0, 12], tete=[-72, 0, -20], poing=1, pasG=[112, 220, 68], planteG=[0, 18, 0], pasD=[104, -90, 110], planteD=[42, 26, 0],
                brasD=[-60, 4, 0], coudeD=4, epauleD=[22, 0], brasG=[44, 60, 0], coudeG=20)
    ajout("Attrape", 1.16, [
        (0, g),
        (.08, pose(depl=[-16, -50, -150], bassin=[12, 0, -36], dos=[0, 0, -8], torse=[-4, 0, -22], tete=[-14, 0, 60], poing=.4, pasG=[96, 130, 82], planteG=[-8, 0, 0], pasD=[98, -130, 68], planteD=[0, 50, 0], brasD=[52, 70, 0], coudeD=30, epauleD=[-14, 10], brasG=[-50, 20, 0], coudeG=40)),
        (.14, jette),
        (.21, plus(jette, depl=[0, -10, -6], bassin=[2, 0, -4], brasD=[6, 0, 0], coudeD=6)),
        (.29, tire),
        (.35, plus(tire, depl=[0, 40, 40], bassin=[-10, 0, 10], torse=[-16, 0, 8], brasD=[-60, -8, 0], coudeD=-20)),
        (.45, vole),
        (.54, plus(vole, depl=[0, 20, 26], bassin=[4], torse=[-6], brasD=[-10, 0, 0], cuisse=[-8, 0, 0])),
        (.64, abat),
        (.7, plus(abat, depl=[0, 8, -14], bassin=[4])),
        (.85, plus(abat, depl=[0, -20, 90], bassin=[-26], torse=[-10], tete=[26], brasD=[14, 26, 0], coudeD=16, brasG=[-24, 0, 0])),
        (1, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=5)

    # ================================================================ en l'air
    # Un : le bras droit claque de haut en bas, tout le corps se referme derrière lui
    ajout("Air fouet", .46, [
        (0, pose(LIBRE, bassin=[6, 0, -20], torse=[4, 0, -20], tete=[-14, 0, 40], poing=.2, brasD=[-20, 60, 0], coudeD=50, brasG=[-50, 40, 0], coudeG=30, cuisseG=[-80, 8, 0], genouG=96, piedG=[18], cuisseD=[-24, 8, 0], genouD=88, piedD=[34])),
        (.19, pose(LIBRE, bassin=[-16, 6, -34], dos=[-12, 4, -8], torse=[-20, 8, -26], tete=[0, -6, 62], poing=.3, brasD=[-196, 40, 0], coudeD=30, epauleD=[-8, 26], brasG=[-76, 30, 0], coudeG=16,
                   cuisseG=[-60, 10, 0], genouG=80, piedG=[20], cuisseD=[24, 12, 0], genouD=84, piedD=[46])),
        (.36, pose(LIBRE, depl=[0, 30, 0], bassin=[34, 0, 24], dos=[14, 0, 10], torse=[18, 0, 24], tete=[-46, 0, -44], poing=-.3, brasD=[-120, 0, 0], coudeD=2, epauleD=[28, 4], brasG=[50, 60, 0], coudeG=14,
                   cuisseG=[-40, 12, 0], genouG=90, piedG=[34], cuisseD=[14, 10, 0], genouD=40, piedD=[50])),
        (.52, pose(LIBRE, depl=[0, 34, 0], bassin=[44, 0, 40], dos=[18, 0, 10], torse=[22, 0, 24], tete=[-54, 0, -54], poing=-.1, brasD=[-56, -14, 0], coudeD=6, epauleD=[24, 0], brasG=[56, 66, 0], coudeG=14,
                   cuisseG=[-60, 12, 0], genouG=100, piedG=[30], cuisseD=[-4, 10, 0], genouD=60, piedD=[46])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[10], tete=[-22], poing=.2, bras=[10, 66, 0], coude=24, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-44, 8, 0], genouD=94, pied=[26]))], vent=8)

    # Deux : renversé en arrière, les deux bras partent de dehors et se referment sur lui, les jambes contrebalancent
    ajout("Air ciseaux", .54, [
        (0, pose(LIBRE, bassin=[14], dos=[8], torse=[10], tete=[-22], poing=.2, bras=[10, 66, 0], coude=24, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-44, 8, 0], genouD=94, pied=[26])),
        (.22, pose(LIBRE, depl=[0, -10, 0], bassin=[-22], dos=[-16], torse=[-28], tete=[8], poing=-.4, bras=[40, 98, 0], coude=6, epaule=[-24, 16], cuisseG=[14, 14, 0], genouG=80, cuisseD=[30, 14, 0], genouD=96, pied=[48])),
        (.4, pose(LIBRE, depl=[0, 40, 0], bassin=[28], dos=[16], torse=[24], tete=[-40], poing=.8, bras=[-116, -24, 30], coude=4, epaule=[30, 0], cuisseG=[-88, 16, 0], genouG=40, cuisseD=[-66, 18, 0], genouD=58, pied=[24])),
        (.54, pose(LIBRE, depl=[0, 44, 0], bassin=[34], dos=[18], torse=[26], tete=[-46], poing=.8, bras=[-96, -40, 34], coude=20, epaule=[28, -4], cuisseG=[-96, 14, 0], genouG=70, cuisseD=[-80, 16, 0], genouD=84, pied=[24])),
        (1, pose(LIBRE, bassin=[4], dos=[0], torse=[-4], tete=[-14], poing=.6, bras=[-130, 24, 0], coude=50, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-50, 8, 0], genouD=100, pied=[26]))], vent=8)

    # Trois : il lève les deux bras, ils se tressent en une seule masse, et tout son corps la jette au sol
    leve = pose(LIBRE, depl=[0, -10, 30], bassin=[-26], dos=[-20], torse=[-30], tete=[14], poing=1, bras=[-192, 4, 0], coude=10, epaule=[-4, 28], cuisseG=[24, 10, 0], genouG=92, cuisseD=[36, 10, 0], genouD=108, pied=[48])
    jette = pose(LIBRE, depl=[0, 40, 10], bassin=[50], dos=[24], torse=[32], tete=[-70], poing=1, bras=[-104, -14, 0], coude=2, epaule=[26, 0], cuisseG=[-70, 12, 0], genouG=60, cuisseD=[-50, 12, 0], genouD=76, pied=[36])
    ajout("Massue", .66, [
        (0, pose(LIBRE, bassin=[4], dos=[0], torse=[-4], tete=[-14], poing=.6, bras=[-130, 24, 0], coude=50, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-50, 8, 0], genouD=100, pied=[26])),
        (.24, leve),
        (.36, plus(leve, depl=[0, -4, 10], torse=[-6], bras=[-10, 0, 0])),
        (.48, jette),
        (.6, plus(jette, bassin=[14], torse=[4], bras=[40, 0, 0], cuisse=[-16, 0, 0])),
        (.78, plus(jette, bassin=[4], bras=[44, 10, 0], coude=10, cuisse=[-10, 0, 0])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-12], poing=.3, bras=[0, 62, 0], coude=24, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=8)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
