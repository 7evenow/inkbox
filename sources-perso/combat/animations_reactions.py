"""Ce que les coups font à celui qui les reçoit, et ses propres attaques.

Mêmes poses clés que animations_combat.py. Chaque coup se lit sur celui qui le prend : sa tête part, il se plie, il tourne, il s'effondre.
Le premier instant est le plus violent, puis le corps suit. Le jeu le pousse ; ici, il chancelle et retrouve ses appuis.
Les durées sont à garder d'accord avec `ENCAISSE` dans mannequin.ts, et l'instant où ses attaques touchent (0,65) avec `TOUCHE`.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus

# Debout, surpris : d'où partent toutes ces réactions
DROIT = pose(depl=[0, 0, -40], bassin=[6, 0, 0], dos=[6], torse=[8], tete=[-6], poing=.5, bras=[-20, 24, 0], coude=46, pasG=[90, 50, 68], planteG=[0, 14, 0], pasD=[92, -50, 68], planteD=[0, 24, 0])


def recule(P, de, **r):
    """La même pose, tant de pixels plus loin en arrière."""
    return plus(P, depl=[0, -de, 0], pasG=[0, -de, 0], pasD=[0, -de, 0], **r)


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu, coup=True)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ---------------------------------------------------------------- debout
    # En plein visage : la tête claque en arrière, les bras s'ouvrent, et ses pieds courent après lui
    ajout("Encaisse visage", .56, [
        (0, DROIT),
        (.08, plus(DROIT, depl=[4, -50, 6], bassin=[-20, 0, -8], dos=[-18, 0, -4], torse=[-24, 0, -10], tete=[-46, 0, -12], brasG=[-64, 44, 0], brasD=[-76, 30, 0], coude=-30, poing=-.8)),
        (.26, plus(DROIT, depl=[10, -130, -14], bassin=[-26, 5, -14], dos=[-16, 0, 0], torse=[-22, 7, -14], tete=[-30, 10, -18], brasG=[-80, 64, 0], brasD=[-92, 52, 0], coude=-26,
                      pasG=[0, -20, 96], planteG=[-22, 0, 0], pasD=[8, -150, 0], poing=-.9)),
        (.48, plus(DROIT, depl=[-12, -170, -52], bassin=[-4, -5, -6], torse=[6, -5, -4], tete=[18, -12, 0], brasG=[-20, 50, 0], brasD=[-10, 44, 0], coude=-14, pasG=[0, -230, 0], pasD=[8, -130, 16], planteD=[12, 0, 0], poing=-.6)),
        (.74, recule(DROIT, 160, bassin=[8, 0, 0], dos=[4, 0, 0], torse=[8, 0, 0], tete=[14, 4, 0])),
        (1, recule(DROIT, 150))], vent=3)

    # Dans le ventre : il se plie autour du coup, ses pieds quittent le sol, puis il se tient les côtes
    plie = pose(LIBRE, depl=[0, -60, 26], bassin=[32, 0, 0], dos=[26], torse=[36], tete=[26], poing=-.4, bras=[-98, 16, 0], coude=12, epaule=[22, 0], cuisseG=[-76, 8, 0], genouG=20, cuisseD=[-60, 10, 0], genouD=32, pied=[26])
    ajout("Encaisse ventre", .6, [
        (0, DROIT),
        (.09, plie),
        (.24, plus(plie, depl=[0, -56, 4], bassin=[6, 0, 0], tete=[10, 0, 0], bras=[14, 0, 0])),
        (.42, pose(depl=[0, -150, -150], bassin=[46], dos=[22], torse=[28], tete=[16], poing=.4, bras=[-38, -10, 0], coude=108, epaule=[14, 0], pasG=[96, -80, 68], planteG=[0, 16, 0], pasD=[98, -210, 78], planteD=[12, 26, 0])),
        (.72, pose(depl=[0, -156, -112], bassin=[30], dos=[18], torse=[22], tete=[4], poing=.5, bras=[-34, -4, 0], coude=98, epaule=[10, 0], pasG=[94, -90, 68], planteG=[0, 16, 0], pasD=[96, -200, 68], planteD=[0, 26, 0])),
        (1, recule(DROIT, 150))], vent=3)

    # Fauché de côté, venu de sa gauche : il fait un tour complet sur lui-même, bras ouverts, et finit penché
    tour = pose(LIBRE, depl=[-30, -90, 14], bassin=[-10, 14, -170], dos=[-6, 4, -10], torse=[-8, 8, -26], tete=[-14, 16, -40], poing=-.5, brasG=[-44, 98, 0], brasD=[-26, 84, 0], coude=12,
                cuisseG=[-34, 22, 0], genouG=56, piedG=[26], cuisseD=[12, 18, 0], genouD=44, piedD=[36])
    ajout("Encaisse tour", .62, [
        (0, DROIT),
        (.08, plus(DROIT, depl=[-22, -34, 2], bassin=[-8, 9, -46], dos=[-6, 6, -14], torse=[-8, 12, -34], tete=[-16, 26, -56], brasG=[-30, 70, 0], brasD=[-20, 50, 0], coude=-24, poing=-.7)),
        (.26, tour),
        (.44, plus(tour, depl=[10, -46, -56], bassin=[20, -6, -108], dos=[10, 0, 4], torse=[16, -4, 12], tete=[20, -8, 18], cuisseG=[-10, -4, 0], genouG=12, cuisseD=[-28, 0, 0], genouD=14)),
        (.62, pose(depl=[-6, -160, -140], bassin=[34, 0, -346], dos=[14], torse=[20, 0, -8], tete=[10, 0, -6], poing=0, brasG=[-14, 64, 0], brasD=[-4, 54, 0], coude=26, pasG=[116, -80, 68], planteG=[0, 24, 0], pasD=[112, -220, 80], planteD=[14, 30, 0])),
        (1, recule(DROIT, 150, bassin=[0, 0, -360]))], vent=6)

    # Par-dessus : tout s'écrase vers le bas, un genou et les deux mains au sol, puis il se relève lourdement
    bas = pose(depl=[0, -20, -300], bassin=[56], dos=[20], torse=[26], tete=[18], poing=-.6, bras=[-62, 24, 0], coude=16, epaule=[8, 0], pasG=[104, 60, 68], planteG=[0, 24, 0], pasD=[98, -190, 128], planteD=[58, 16, 0])
    ajout("Encaisse dessus", .74, [
        (0, DROIT),
        (.07, plus(DROIT, depl=[0, -10, -120], bassin=[26, 0, 0], dos=[14, 0, 0], torse=[22, 0, 0], tete=[36, 0, 0], bras=[10, 40, 0], coude=-26, poing=-.8)),
        (.17, bas),
        (.27, plus(bas, depl=[0, -4, 26], bassin=[-6, 0, 0], tete=[-8, 0, 0], bras=[-4, 4, 0])),
        (.42, plus(bas, depl=[0, -4, 4])),
        (.72, pose(depl=[0, -60, -170], bassin=[34], dos=[16], torse=[20], tete=[0], poing=.2, bras=[-26, 26, 0], coude=34, pasG=[98, 40, 68], planteG=[0, 18, 0], pasD=[96, -170, 90], planteD=[24, 26, 0])),
        (1, recule(DROIT, 60))], vent=3)

    # Une petite secousse, quand les coups pleuvent : il n'a pas le temps de se remettre
    ajout("Encaisse secousse", .34, [
        (0, DROIT),
        (.2, plus(DROIT, depl=[-14, -34, -12], bassin=[-12, 4, -14], dos=[-12, 5, -8], torse=[-16, 10, -24], tete=[-20, 18, -36], brasG=[-40, 50, 0], brasD=[-28, 34, 0], coude=-26, poing=-.6)),
        (.5, plus(DROIT, depl=[-20, -50, -36], bassin=[4, 3, -8], torse=[6, 5, -12], tete=[12, 8, -14], brasG=[-16, 34, 0], brasD=[-10, 24, 0], coude=-14, poing=-.4)),
        (1, recule(DROIT, 50))], vent=2)

    # Un coup lourd : il s'envole, plié, retombe loin sur ses pieds et glisse, une main qui racle le sol
    file = plus(plie, depl=[0, -10, 40], bassin=[-8, 0, 0], bras=[-12, 6, 0], cuisseG=[-10, 0, 0], cuisseD=[-14, 0, 0])
    glisse = pose(depl=[-20, -170, -230], bassin=[38, 0, -24], dos=[14, 0, -4], torse=[18, 6, -14], tete=[-30, -4, 38], poing=-.6, brasG=[30, 84, 0], coudeG=14, brasD=[-56, 30, 0], coudeD=6, epauleD=[10, -10],
                  pasG=[122, 10, 68], planteG=[-14, 26, 0], pasD=[118, -270, 86], planteD=[22, 40, 0])
    ajout("Encaisse fort", .84, [
        (0, DROIT),
        (.06, plie),
        (.2, file),
        (.36, glisse),
        (.56, plus(glisse, depl=[0, -14, 14], bassin=[-4, 0, 0], tete=[2, 0, 0])),
        (.78, pose(depl=[-6, -190, -130], bassin=[24, 0, -12], dos=[10], torse=[14, 0, -8], tete=[-16, 0, 20], poing=.3, bras=[-24, 40, 0], coude=40, pasG=[104, -80, 68], planteG=[0, 16, 0], pasD=[104, -250, 74], planteD=[8, 30, 0])),
        (1, recule(DROIT, 180))], vent=5)

    # Tranché : la lame est passée, et il ne le sait pas encore. Raide, un frisson, la tête qui se relève trop tard
    raide = pose(depl=[0, 0, -26], bassin=[-2, 0, 0], dos=[-4], torse=[-6], tete=[-10], poing=-.5, bras=[4, 22, 0], coude=16, pasG=[88, 40, 68], planteG=[0, 14, 0], pasD=[90, -40, 68], planteD=[0, 22, 0])
    ajout("Encaisse coupe", 1.0, [
        (0, DROIT),
        (.05, plus(raide, bassin=[-6, 0, -10], torse=[-8, 0, -14], tete=[-12, 0, 0], bras=[-14, 22, 0])),
        (.14, raide),
        (.34, plus(raide, depl=[0, 0, -4], tete=[4, 3, 0], bras=[2, 0, 0])),
        (.52, plus(raide, depl=[0, 8, -16], bassin=[6, 0, 0], torse=[6, 0, 0], tete=[18, 8, 0], bras=[-4, -4, 0])),
        (1, plus(raide, depl=[0, 30, -90], bassin=[24, 0, 0], dos=[8, 0, 0], torse=[14, 0, 0], tete=[30, 12, 0], bras=[-10, -4, 0]))], vent=1)

    # ---------------------------------------------------------------- en l'air, à chaque coup
    # Cambré : la poitrine part d'abord, les bras et les jambes restent tendus vers le coup, puis tout s'ouvre et flotte
    ouvert = pose(LIBRE, bassin=[-30, 0, 0], dos=[-10], torse=[-12], tete=[-22], poing=-.6, brasG=[-10, 86, 0], brasD=[8, 80, 0], coude=16, cuisseG=[-14, 26, 0], genouG=42, cuisseD=[20, 24, 0], genouD=26, pied=[40])
    ajout("Air cambre", 1.1, [
        (0, plus(ouvert, bassin=[6, 0, 0], dos=[-12, 0, 0], torse=[-16, 0, 0], tete=[-26, 0, 0], brasG=[-54, -30, 0], brasD=[-66, -26, 0], coude=-10, cuisseG=[-44, -8, 0], genouG=-24, cuisseD=[-62, -6, 0], genouD=-8)),
        (.09, plus(ouvert, bassin=[-6, 0, 0], dos=[-8, 0, 0], torse=[-10, 0, 0], tete=[-16, 0, 0], brasG=[-20, 6, 0], brasD=[-34, 6, 0], cuisseG=[-24, 0, 0], genouG=-10, cuisseD=[-30, 0, 0])),
        (.28, ouvert),
        (.6, plus(ouvert, bassin=[-4, 6, 0], brasG=[10, 8, 0], brasD=[-10, 4, 0], cuisseG=[-8, 0, 0], genouG=10, tete=[-4, 6, 0])),
        (1, plus(ouvert, bassin=[-2, -4, 0], brasG=[4, -8, 0], brasD=[8, -10, 0], cuisseD=[-10, 0, 0], genouD=12, tete=[4, -4, 0]))], vent=5)
    # Plié en deux autour du coup, les mains et les pieds devant lui, puis il se déplie à moitié
    autour = pose(LIBRE, bassin=[4, 0, 0], dos=[18], torse=[22], tete=[26], poing=-.4, brasG=[-58, 46, 0], brasD=[-40, 52, 0], coude=20, cuisseG=[-58, 22, 0], genouG=46, cuisseD=[-34, 20, 0], genouD=52, pied=[34])
    ajout("Air plie", 1.1, [
        (0, plus(autour, bassin=[-16, 0, 0], dos=[14, 0, 0], torse=[20, 0, 0], tete=[14, 0, 0], brasG=[-58, -26, 0], brasD=[-66, -26, 0], coude=-14, cuisseG=[-36, -8, 0], genouG=-36, cuisseD=[-50, -6, 0], genouD=-36)),
        (.1, plus(autour, bassin=[-14, 0, 0], dos=[8, 0, 0], torse=[14, 0, 0], tete=[10, 0, 0], brasG=[-36, -10, 0], brasD=[-46, -10, 0], cuisseG=[-26, 0, 0], genouG=-22, cuisseD=[-34, 0, 0], genouD=-20)),
        (.32, autour),
        (.65, plus(autour, bassin=[6, 5, 0], brasG=[14, 6, 0], brasD=[8, 6, 0], cuisseG=[10, 0, 0], tete=[4, 6, 0])),
        (1, plus(autour, bassin=[8, -3, 0], brasG=[18, -4, 0], brasD=[22, -2, 0], cuisseG=[14, 0, 0], cuisseD=[8, 0, 0], tete=[2, -4, 0]))], vent=5)

    # ---------------------------------------------------------------- en vol
    # En vrille : le corps à plat, il tourne comme une toupie couchée, bras et jambes arrachés
    vrille = pose(LIBRE, depl=[0, 0, 20], bassin=[-70, 0, 0], dos=[-8], torse=[-12], tete=[-24], poing=-.4, brasG=[-30, 88, 0], brasD=[-150, 40, 0], coude=16, cuisseG=[-30, 22, 0], genouG=46, cuisseD=[10, 16, 0], genouD=24, pied=[40])
    ajout("Vole vrille", 1.3, [
        (0, plus(vrille, bassin=[34, 10, -30], dos=[6, 8, -10], torse=[4, 14, -20], tete=[0, 20, -30])),
        (.1, plus(vrille, bassin=[4, 150, 0])),
        (.24, plus(vrille, bassin=[-10, 400, 0], brasG=[-10, 0, 0], brasD=[20, 20, 0])),
        (.42, plus(vrille, bassin=[-14, 640, 0], brasG=[-30, 0, 0], brasD=[50, 30, 0], cuisseG=[-14, 0, 0])),
        (.68, plus(vrille, bassin=[-18, 900, 0], brasG=[-40, 0, 0], brasD=[70, 36, 0], cuisseG=[-20, 0, 0], cuisseD=[-20, 0, 0])),
        (1, plus(vrille, bassin=[-18, 1080, 0], brasG=[-40, 0, 0], brasD=[90, 40, 0], cuisseG=[-20, 0, 0], cuisseD=[-24, 0, 0]))], vent=9)
    # En culbutes : il part les pieds devant, et tourne en arrière, encore et encore
    boule = pose(LIBRE, bassin=[0], dos=[14], torse=[18], tete=[14], poing=-.2, brasG=[-110, 40, 0], brasD=[-84, 54, 0], coude=24, cuisseG=[-80, 12, 0], genouG=46, cuisseD=[-56, 14, 0], genouD=60, pied=[24])
    ajout("Vole culbute", 1.3, [
        (0, plus(boule, bassin=[-10, 0, 0], brasG=[20, -10, 0], cuisseG=[-10, 0, 0], genouG=-26)),
        (.14, plus(boule, bassin=[-130, 0, 0], dos=[-10, 0, 0], torse=[-14, 0, 0])),
        (.3, plus(boule, bassin=[-310, 0, 0])),
        (.48, plus(boule, bassin=[-480, 0, 0], dos=[-12, 0, 0], torse=[-16, 0, 0], brasG=[-40, 0, 0], brasD=[-60, 0, 0], cuisseD=[30, 0, 0])),
        (.72, plus(boule, bassin=[-660, 0, 0])),
        (1, plus(boule, bassin=[-808, 0, 0], dos=[-14, 0, 0], torse=[-20, 0, 0], tete=[-10, 0, 0], cuisseG=[30, 0, 0], cuisseD=[30, 0, 0]))], vent=9)
    # Arrivé vite : il tape du dos, rebondit, passe cul par-dessus tête, et finit à plat ventre
    ajout("Roule", .9, [
        (0, pose(LIBRE, depl=[0, 40, -390], bassin=[-96, 0, 0], dos=[14], torse=[20], tete=[34], poing=-.2, brasG=[-80, 70, 0], brasD=[-70, 60, 0], coude=20, cuisseG=[-70, 14, 0], genouG=30, cuisseD=[-54, 12, 0], genouD=44, pied=[30])),
        (.12, pose(LIBRE, depl=[0, 0, -210], bassin=[-150, 0, 6], dos=[20], torse=[26], tete=[36], poing=-.2, brasG=[-120, 60, 0], brasD=[-100, 70, 0], coude=30, cuisseG=[-94, 12, 0], genouG=54, cuisseD=[-70, 12, 0], genouD=70, pied=[24])),
        (.26, pose(LIBRE, depl=[0, -20, -170], bassin=[-222, 0, 10], dos=[10], torse=[12], tete=[14], poing=-.2, brasG=[-150, 50, 0], brasD=[-130, 64, 0], coude=24, cuisseG=[-60, 14, 0], genouG=50, cuisseD=[-34, 12, 0], genouD=60, pied=[34])),
        (.4, pose(LIBRE, depl=[0, -30, -372], bassin=[-262, 0, 12], dos=[-6], torse=[-10], tete=[-24], poing=-.3, brasG=[-150, 60, 0], brasD=[-120, 80, 0], coude=50, cuisseG=[-10, 16, 0], genouG=60, cuisseD=[4, 14, 0], genouD=36, pied=[48])),
        (.54, pose(LIBRE, depl=[0, -30, -350], bassin=[-268, 0, 12], dos=[-4], torse=[-6], tete=[-14], poing=0, brasG=[-150, 62, 0], brasD=[-60, 60, 0], coude=44, cuisseG=[-6, 18, 0], genouG=34, cuisseD=[2, 14, 0], genouD=20, pied=[50])),
        (.7, pose(LIBRE, depl=[0, -30, -402], bassin=[-270, 0, 12], dos=[-2], torse=[-2], tete=[-6, 14, 0], poing=.05, brasG=[-156, 60, 0], brasD=[-30, 50, 0], coude=40, cuisseG=[-4, 20, 0], genouG=16, cuisseD=[0, 14, 0], genouD=8, pied=[52])),
        (1, pose(LIBRE, depl=[0, -30, -402], bassin=[-270, 0, 12], dos=[-2], torse=[-2], tete=[-4, 22, 0], poing=.05, brasG=[-158, 60, 0], brasD=[-24, 46, 0], coude=38, cuisseG=[-4, 20, 0], genouG=12, cuisseD=[0, 14, 0], genouD=6, pied=[52]))], vent=4)

    # ---------------------------------------------------------------- il se reforme
    # Il sort de sa flaque : d'abord une boule, puis le dos, la tête en dernier, et un sursaut qui le met en garde
    ajout("Revient", .7, [
        (0, pose(depl=[0, 0, -400], bassin=[78], dos=[30], torse=[36], tete=[34], poing=.1, bras=[-50, 16, 0], coude=20, pasG=[84, 40, 68], planteG=[0, 20, 0], pasD=[84, -70, 100], planteD=[34, 26, 0])),
        (.36, pose(depl=[0, 0, -270], bassin=[64], dos=[28], torse=[32], tete=[34], poing=.1, bras=[-40, 26, 0], coude=20, pasG=[88, 60, 68], planteG=[0, 20, 0], pasD=[90, -90, 90], planteD=[24, 28, 0])),
        (.64, pose(depl=[0, 0, -100], bassin=[16], dos=[8], torse=[6], tete=[10], poing=-.6, bras=[16, 52, 0], coude=16, pasG=[88, 90, 68], planteG=[0, 14, 0], pasD=[90, -110, 76], planteD=[10, 32, 0])),
        (.78, pose(depl=[0, 0, -54], bassin=[-6, 0, -8], dos=[-6], torse=[-10, 0, -4], tete=[-20, 0, 12], poing=-.6, brasG=[10, 66, 0], brasD=[20, 62, 0], coude=28, pasG=[80, 110, 68], planteG=[0, 12, 0], pasD=[88, -120, 78], planteD=[12, 34, 0])),
        (1, GARDE)], vent=2)

    # ---------------------------------------------------------------- ses attaques
    # Le pied : il se tasse en ressort, tourné, les bras en arrière. Puis il arrive en vol, la jambe la première
    ressort = pose(depl=[-16, -110, -196], bassin=[26, 0, -44], dos=[10, 0, -8], torse=[12, 0, -26], tete=[-36, 0, 74], poing=1, pasG=[84, 110, 68], planteG=[0, 10, 0], pasD=[104, -200, 86], planteD=[20, 48, 0],
                   brasG=[-74, 6, 10], coudeG=34, brasD=[46, 54, 0], coudeD=54)
    jambe = pose(LIBRE, depl=[0, 130, 70], bassin=[-44, 12, 56], dos=[-4, 4, 0], torse=[10, 0, -14], tete=[20, -6, -40], poing=1, cuisseD=[-88, 12, 0], genouD=3, piedD=[-20], cuisseG=[-44, 18, 0], genouG=122, piedG=[32],
                 brasG=[-54, 52, 0], coudeG=78, brasD=[44, 60, 0], coudeD=26)
    ajout("Attaque pied", 1.2, [
        (0, GARDE),
        (.12, plus(GARDE, depl=[0, 14, -50], bassin=[8, 0, 0], torse=[6, 0, 0], tete=[-10, 0, 0])),
        (.3, ressort),
        (.44, plus(ressort, depl=[-4, -14, -16], bassin=[3, 0, -6], torse=[3, 0, -6], tete=[-3, 0, 10], brasD=[8, 4, 0])),
        (.55, plus(ressort, depl=[-6, -20, -30], bassin=[4, 0, -12], torse=[4, 0, -10], tete=[-4, 0, 18], brasD=[14, 8, 0])),
        (.61, pose(LIBRE, depl=[0, 40, 20], bassin=[4, 0, 10], dos=[8], torse=[14, 0, -4], tete=[-20, 0, -6], poing=1, cuisseD=[-104, 14, 0], genouD=116, piedD=[-4], cuisseG=[20, 8, 0], genouG=30, piedG=[50],
                   brasG=[-60, 30, 0], coudeG=80, brasD=[10, 50, 0], coudeD=60)),
        (.65, jambe),
        (.73, plus(jambe, depl=[0, 24, -20], bassin=[-4, 0, 6])),
        (.84, pose(depl=[0, 150, -190], bassin=[24, 0, 10], dos=[10], torse=[14, 0, 0], tete=[-34, 0, -8], poing=.9, pasG=[90, 60, 78], planteG=[14, 12, 0], pasD=[88, 250, 68], planteD=[0, 10, 0], brasG=[-20, 56, 0], coudeG=60, brasD=[20, 52, 0], coudeD=50)),
        (1, plus(GARDE, depl=[0, 120, 0], pasG=[0, 120, 0], pasD=[0, 120, 0]))], vent=6)
    # Les deux poings : il se dresse, les mains jointes derrière la tête, cambré à se rompre. Puis il s'abat de tout son poids
    dresse = pose(depl=[0, -90, -36], bassin=[-22, 0, 0], dos=[-14], torse=[-24], tete=[12], poing=1, bras=[-200, -8, 0], coude=56, epaule=[-4, 26], pasG=[84, 160, 68], planteG=[0, 10, 0], pasD=[92, -160, 74], planteD=[8, 32, 0])
    masse = pose(depl=[0, 210, -226], bassin=[48], dos=[18], torse=[24], tete=[-58], poing=1, bras=[-84, -16, 0], coude=4, epaule=[28, 0], pasG=[98, 330, 68], planteG=[0, 14, 0], pasD=[88, -80, 124], planteD=[52, 18, 0])
    ajout("Attaque double", 1.2, [
        (0, GARDE),
        (.12, plus(GARDE, depl=[0, 14, -56], bassin=[10, 0, 14], torse=[8, 0, 10], tete=[-12, 0, -20], bras=[24, 10, 0])),
        (.3, dresse),
        (.44, plus(dresse, depl=[0, -12, 12], bassin=[-4, 0, 0], torse=[-4, 0, 0], tete=[4, 0, 0], bras=[-6, 0, 0])),
        (.55, plus(dresse, depl=[0, -24, 26], bassin=[-8, 0, 0], torse=[-8, 0, 0], tete=[8, 0, 0], bras=[-14, 0, 0], coude=14, pasG=[0, 0, 70], planteG=[-16, 0, 0])),
        (.65, masse),
        (.72, plus(masse, depl=[0, 14, -22], bassin=[8, 0, 0], torse=[8, 0, 0], tete=[-8, 0, 0], bras=[26, 0, 0])),
        (.84, plus(masse, depl=[0, -10, 40], bassin=[-14, 0, 0], torse=[-8, 0, 0], tete=[16, 0, 0], bras=[40, 26, 0], coude=50)),
        (1, plus(GARDE, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], vent=6)
    return C


def installer(animations):
    """À appeler après animations_combat : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
