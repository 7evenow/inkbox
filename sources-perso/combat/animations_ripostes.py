"""Les ripostes, qui suivent un coup dévié et mettent l'autre sur le dos : trois à mains nues, trois à la lame, trois aux tentacules. Et le finisher du dragon ; les autres sont dans animations_finishers.py.

Chaque riposte a sa façon à elle de dévier (« Contre … »), qui l'arme déjà : elle part de là où finit ce geste.
Et lui : sonné sur le dos, puis il se relève.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus
from animations_contre import DEVIE
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Où le dragon touche, de 0 à 1. À garder d'accord avec src/simulation/combat/scenes-poings.ts. Pour les ripostes, voir ripostes.ts.
IMPACT = {"Final dragon": (.2, .44)}


def tourne(P, tour, **r):
    """La même pose, tournée de tant de degrés vers sa gauche, et de petits écarts."""
    return plus(P, **{**r, "bassin": [a + b for a, b in zip(r.get("bassin", [0, 0, 0]), [0, 0, tour])]})


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=8):
        fn = cles(suite, False, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    def contre(nom, garde, attend, devie, arme):
        ajout("Contre " + nom, .4, [(0, garde), (.3, attend), (DEVIE, devie), (1, arme)], 6)
        return arme

    # ================================================================ à mains nues
    # Le dragon : le coude dans le ventre, il s'écrase au sol, puis tout remonte d'un coup derrière son poing, en vrille
    coude = pose(depl=[10, 210, -196], bassin=[14, 0, 66], dos=[4, 0, 12], torse=[8, 0, 26], tete=[-16, 0, -92], poing=1,
                 pasG=[96, 320, 68], planteG=[0, 40, 0], pasD=[84, -150, 112], planteD=[42, 0, 0],
                 brasD=[-10, 88, 0], coudeD=138, epauleD=[10, 4], brasG=[-40, 40, 10], coudeG=120)
    poing = pose(LIBRE, depl=[0, 170, 120], bassin=[-10, 0, 84], dos=[-8, 0, 8], torse=[-14, 0, 10], tete=[-14, 0, -30], poing=1,
                 brasD=[-176, 4, 0], coudeD=8, epauleD=[0, 26], brasG=[24, 34, 0], coudeG=104, cuisseG=[-96, 8, 0], genouG=116, piedG=[30], cuisseD=[12, 6, 0], genouD=12, piedD=[54])
    part = pose(depl=[4, 40, -150], bassin=[18, 0, -18], dos=[8, 0, -6], torse=[10, 0, -20], tete=[-24, 0, 40], poing=1,
                pasG=[80, 170, 68], planteG=[0, 10, 0], pasD=[88, -130, 84], planteD=[18, 36, 0], brasG=[-60, 44, 0], coudeG=60, brasD=[30, 30, 0], coudeD=112)
    ajout("Riposte coude", .6, [
        (0, part), (.16, plus(part, depl=[-6, 0, -26], bassin=[4, 0, -14], torse=[4, 0, -8], tete=[-4, 0, 22], brasD=[8, 20, 0], coudeD=16)),
        (.36, coude), (.5, plus(coude, depl=[0, 14, -10], torse=[4, 0, 4])),
        (.76, pose(depl=[0, 170, -110], bassin=[14, 0, 20], dos=[8, 0, 2], torse=[10, 0, 4], tete=[-22, 0, -14], poing=1, pasG=[80, 280, 68], planteG=[0, 20, 0], pasD=[86, -10, 90], planteD=[22, 24, 0], brasG=[-40, 30, 0], coudeG=90, brasD=[-14, 40, 0], coudeD=112)),
        (1, plus(GARDE, depl=[0, 150, 0], pasG=[0, 150, 0], pasD=[0, 150, 0]))])
    ajout("Final dragon", .98, [
        (0, pose(depl=[4, 40, -150], bassin=[18, 0, -18], dos=[8, 0, -6], torse=[10, 0, -20], tete=[-24, 0, 40], poing=1,
                 pasG=[80, 170, 68], planteG=[0, 10, 0], pasD=[88, -130, 84], planteD=[18, 36, 0], brasG=[-60, 44, 0], coudeG=60, brasD=[30, 30, 0], coudeD=112)),
        (.1, pose(depl=[0, 90, -176], bassin=[20, 0, -30], dos=[8, 0, -8], torse=[12, 0, -26], tete=[-24, 0, 58], poing=1, pasG=[88, 260, 92], planteG=[-10, 10, 0], pasD=[88, -140, 84], planteD=[20, 30, 0],
                  brasG=[-70, 40, 0], coudeG=60, brasD=[20, 60, 0], coudeD=130)),
        (.2, coude),
        (.26, plus(coude, depl=[0, 12, -10], torse=[4, 0, 4])),
        (.35, pose(depl=[0, 170, -300], bassin=[38, 0, 16], dos=[16, 0, 4], torse=[20, 0, 4], tete=[-58, 0, -14], poing=1, pasG=[104, 300, 68], planteG=[0, 24, 0], pasD=[92, -40, 104], planteD=[40, 24, 0],
                   brasD=[26, 26, 0], coudeD=92, brasG=[-70, 30, 0], coudeG=80)),
        (.44, poing),
        (.54, tourne(poing, 130, depl=[0, 10, 210], tete=[-6, 0, 10])),
        (.64, tourne(poing, 226, depl=[0, 10, 190], tete=[-6, 0, 10], cuisseG=[20, 0, 0], brasG=[0, 20, 0])),
        (.74, pose(LIBRE, depl=[0, 160, 60], bassin=[6, 0, 344], dos=[4], torse=[6], tete=[-16], poing=.8, brasD=[-120, 40, 0], coudeD=30, brasG=[10, 60, 0], coudeG=40, cuisseG=[-56, 8, 0], genouG=70, piedG=[20], cuisseD=[-10, 8, 0], genouD=50, piedD=[40])),
        (.84, tourne(GARDE, 360, depl=[0, 130, -90], bassin=[14, 0, 0], torse=[8, 0, 0], tete=[-18, 0, 0], pasG=[0, 130, 0], pasD=[0, 130, 0], brasD=[-20, 30, 0], brasG=[20, 30, 0], coude=-30)),
        (1, tourne(GARDE, 360, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], 9)

    # Les paumes : il rabat le bras de l'autre des deux mains, et le repousse des deux paumes
    arme = contre("poing voltige", GARDE,
                  pose(depl=[0, -10, -84], bassin=[2, 0, -6], dos=[-4], torse=[-6, 0, -4], tete=[-2, 0, 10], poing=0, pasG=[78, 130, 84], planteG=[-6, 8, 0], pasD=[88, -120, 72], planteD=[4, 30, 0], bras=[-128, 14, 0], coude=52),
                  pose(depl=[0, 70, -170], bassin=[26, 0, 0], dos=[10], torse=[16], tete=[-36], poing=0, pasG=[84, 200, 68], planteG=[0, 10, 0], pasD=[90, -110, 96], planteD=[30, 26, 0], bras=[-70, -8, 10], coude=16, epaule=[18, -6]),
                  pose(depl=[0, 80, -232], bassin=[38, 0, 0], dos=[14], torse=[16], tete=[-50], poing=0, pasG=[84, 200, 68], planteG=[0, 10, 0], pasD=[90, 40, 84], planteD=[24, 26, 0], bras=[-84, 4, 0], coude=34, epaule=[12, 0]))
    pousse = pose(depl=[0, 190, -168], bassin=[20, 0, 0], dos=[4], torse=[8], tete=[-28], poing=-.6, pasG=[88, 330, 68], planteG=[0, 8, 0], pasD=[90, -160, 120], planteD=[48, 24, 0], bras=[-104, -6, 0], coude=4, epaule=[30, 6])
    ajout("Riposte paumes", .62, [
        (0, arme),
        (.18, plus(arme, depl=[0, -10, -10], bassin=[2, 0, 0], bras=[40, 14, 0], coude=66, epaule=[-24, 0], poing=-.4)),
        (.36, pousse), (.52, plus(pousse, depl=[0, 14, -8], bassin=[3, 0, 0], torse=[3, 0, 0])),
        (.76, pose(depl=[0, 170, -104], bassin=[12, 0, -8], dos=[6], torse=[8, 0, -4], tete=[-18, 0, 12], poing=.4, pasG=[80, 290, 68], planteG=[0, 10, 0], pasD=[86, -10, 90], planteD=[22, 28, 0], bras=[-50, 20, 0], coude=84)),
        (1, plus(GARDE, depl=[0, 150, 0], pasG=[0, 150, 0], pasD=[0, 150, 0]))])

    # L'hélice : il chasse le poing d'un revers du pied, et l'élan l'emporte en l'air, la jambe à plat
    arme = contre("poing helices", GARDE,
                  pose(depl=[-14, -10, -120], bassin=[8, 0, -40], dos=[2, 0, -8], torse=[2, 0, -20], tete=[-10, 0, 66], poing=1, pasG=[86, 90, 68], planteG=[0, 10, 0], pasD=[96, -140, 84], planteD=[20, 40, 0], brasG=[-60, 40, 0], coudeG=80, brasD=[10, 50, 0], coudeD=60),
                  pose(caleD=0, depl=[0, 0, -40], bassin=[-12, 0, 30], dos=[4, 0, -6], torse=[8, 0, -16], tete=[-2, 0, -10], poing=1, pasG=[74, 60, 68], planteG=[0, 40, 0], cuisseD=[-94, 14, 0], genouD=10, piedD=[-20], brasG=[-40, 70, 0], coudeG=40, brasD=[40, 60, 0], coudeD=30),
                  pose(depl=[0, 60, -226], bassin=[32, 0, 66], dos=[12, 0, 10], torse=[14, 0, 26], tete=[-40, 0, -90], poing=1, pasG=[92, 90, 72], planteG=[14, 60, 0], pasD=[92, 130, 68], planteD=[0, -50, 0], brasG=[30, 60, 0], coudeG=50, brasD=[-60, 0, 20], coudeD=60))
    jambe = pose(LIBRE, depl=[0, 40, 170], bassin=[4, 22, 0], dos=[2, 8, 0], torse=[4, 10, 0], tete=[-8, -26, 60], poing=1, cuisseD=[-14, 92, 0], genouD=2, piedD=[14], cuisseG=[-70, 6, 0], genouG=118, piedG=[40],
                 brasG=[-50, 62, 0], coudeG=60, brasD=[20, 84, 0], coudeD=24)
    ajout("Riposte helice", .74, [
        (0, tourne(arme, -360)), (.24, tourne(jambe, -210, depl=[0, 0, -110], cuisseD=[-30, -50, 0], genouD=70, tete=[0, 0, -30])),
        (.33, tourne(jambe, -60, depl=[0, 0, -30])), (.42, jambe), (.53, tourne(jambe, 34, depl=[0, 6, -10])),
        (.7, pose(depl=[0, 70, -176], bassin=[24, 0, 30], dos=[10, 0, 4], torse=[14, 0, 6], tete=[-32, 0, -26], poing=1, pasG=[86, 130, 68], planteG=[0, 30, 0], pasD=[92, 10, 84], planteD=[18, 10, 0], brasG=[-20, 60, 0], coudeG=60, brasD=[10, 60, 0], coudeD=60)),
        (1, plus(GARDE, depl=[0, 40, 0], pasG=[0, 40, 0], pasD=[0, 40, 0]))], 9)

    # ================================================================ à la lame
    g = GARDE_LAME
    # L'épaule : il s'efface, et lui rentre dedans de tout son poids, la lame le long du corps
    epaule = pose(depl=[24, 200, -196], bassin=[26, 0, 62], dos=[8, 0, 8], torse=[14, 0, 20], tete=[-24, 0, -84], poing=1, pasG=[96, 340, 68], planteG=[0, 40, 0], pasD=[90, -160, 122], planteD=[48, 0, 0],
                  brasD=[24, 16, 10], coudeD=14, epauleD=[20, 10], brasG=[-70, 0, 30], coudeG=112)
    ajout("Riposte epaule", .6, [
        (0, plus(g, depl=[0, 30, -30], bassin=[4, 0, -14], torse=[2, 0, -10], tete=[0, 0, 22])),
        (.16, pose(depl=[-10, 0, -196], bassin=[26, 0, 10], dos=[8, 0, 0], torse=[10, 0, -4], tete=[-32, 0, -8], poing=1, pasG=[84, 220, 84], planteG=[-8, 16, 0], pasD=[92, -150, 72], planteD=[6, 34, 0], brasD=[30, 30, 0], coudeD=40, brasG=[-60, 20, 10], coudeG=100)),
        (.34, epaule), (.48, plus(epaule, depl=[4, 16, -10], bassin=[3, 0, 5])),
        (.76, plus(g, depl=[0, 160, -40], bassin=[6, 0, 24], tete=[-4, 0, -20], pasG=[0, 160, 0], pasD=[0, 110, 14], brasD=[14, 10, 0])),
        (1, plus(g, depl=[0, 150, 0], pasG=[0, 150, 0], pasD=[0, 150, 0]))])

    # Le croissant : la lame balaie le poing par en dessous, revient au ras du sol derrière lui, et remonte jusqu'au ciel
    arme = contre("lame lune", g,
                  pose(depl=[-10, -10, -176], bassin=[22, 0, -30], dos=[8, 0, -8], torse=[10, 0, -22], tete=[-28, 0, 56], poing=1, pasG=[84, 150, 68], planteG=[0, 10, 0], pasD=[92, -130, 80], planteD=[14, 40, 0], brasD=[-6, 56, 0], coudeD=8, epauleD=[-4, 0], brasG=[-50, 30, 20], coudeG=80),
                  pose(depl=[6, 40, -104], bassin=[2, 0, 24], dos=[-2, 0, 8], torse=[-6, 0, 20], tete=[-6, 0, -46], poing=1, pasG=[88, 190, 68], planteG=[0, 16, 0], pasD=[94, -110, 88], planteD=[24, 36, 0], brasD=[-118, 0, 20], coudeD=12, epauleD=[16, 14], brasG=[10, 60, 0], coudeG=50),
                  pose(depl=[-8, 30, -236], bassin=[36, 0, -26], dos=[14, 0, -6], torse=[16, 0, -20], tete=[-48, 0, 48], poing=1, pasG=[92, 170, 68], planteG=[0, 14, 0], pasD=[96, -100, 84], planteD=[20, 36, 0], brasD=[52, 28, 0], coudeD=6, epauleD=[-16, 0], brasG=[-76, 30, 10], coudeG=50))
    fend = pose(depl=[0, 80, -104], bassin=[4, 0, 6], dos=[0, 0, 4], torse=[-4, 0, 6], tete=[-14, 0, -10], poing=1, pasG=[88, 240, 68], planteG=[0, 14, 0], pasD=[94, -80, 100], planteD=[32, 30, 0], brasD=[-84, 6, 0], coudeD=2, epauleD=[24, 8], brasG=[10, 66, 0], coudeG=24)
    ajout("Riposte croissant", .64, [
        (0, arme), (.16, plus(arme, depl=[0, 10, -22], bassin=[4, 0, 0], brasD=[8, 0, 0])),
        (.34, fend),
        (.46, plus(fend, depl=[0, 10, 70], bassin=[-16, 0, 14], dos=[-10, 0, 0], torse=[-16, 0, 8], tete=[14, 0, -12], brasD=[-92, 8, 0], epauleD=[-10, 16], pasD=[0, 20, 10], planteD=[8, 0, 0])),
        (.6, plus(fend, depl=[0, 12, 64], bassin=[-15, 0, 16], dos=[-10, 0, 0], torse=[-16, 0, 8], tete=[14, 0, -14], brasD=[-104, 12, 0], coudeD=10, epauleD=[-10, 16], pasD=[0, 20, 8], planteD=[8, 0, 0])),
        (.8, plus(g, depl=[0, 100, -20], pasG=[0, 100, 0], pasD=[0, 60, 10], brasD=[-60, 30, 0])),
        (1, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))])

    # Le cercle : il dévie en tournant, la lame disparaît contre sa hanche. Puis un seul trait, tout autour
    arme = contre("lame iai", g,
                  pose(depl=[10, -20, -130], bassin=[10, 0, 30], dos=[4, 0, 8], torse=[6, 0, 18], tete=[-16, 0, -50], poing=1, pasG=[86, 130, 68], planteG=[0, 16, 0], pasD=[92, -120, 78], planteD=[12, 36, 0], brasD=[-76, -30, 30], coudeD=60, epauleD=[16, 4], brasG=[-40, 40, 0], coudeG=90),
                  pose(depl=[0, 30, -150], bassin=[12, 0, -24], dos=[4, 0, -8], torse=[6, 0, -20], tete=[-18, 0, 50], poing=1, pasG=[86, 170, 68], planteG=[0, 6, 0], pasD=[94, -110, 84], planteD=[20, 40, 0], brasD=[-90, 60, 0], coudeD=6, epauleD=[10, 10], brasG=[-20, 60, 0], coudeG=80),
                  pose(depl=[10, 20, -246], bassin=[34, 0, 56], dos=[12, 0, 12], torse=[16, 0, 26], tete=[-44, 0, -90], poing=1, pasD=[92, 180, 68], planteD=[0, -30, 0], pasG=[104, -120, 84], planteG=[18, 60, 0], brasD=[-34, -30, 70], coudeD=30, epauleD=[20, -6], brasG=[-10, 20, 40], coudeG=90))
    trait = pose(caleG=0, depl=[0, 20, -200], bassin=[18, -6, 0], dos=[6], torse=[6], tete=[-22, 0, 0], poing=1, pasD=[60, 20, 72], planteD=[14, 0, 0], cuisseG=[-30, 56, 0], genouG=30, piedG=[20],
                 brasD=[-70, 78, 0], coudeD=2, epauleD=[0, 10], brasG=[10, 70, 0], coudeG=30)
    fige = pose(depl=[0, 40, -250], bassin=[34, 0, -300], dos=[10, 0, -6], torse=[12, 0, -20], tete=[-20, 0, 6], poing=1, pasD=[96, 200, 68], planteD=[0, 0, 0], pasG=[110, -150, 86], planteG=[20, 40, 0],
                brasD=[-46, 92, 0], coudeD=2, epauleD=[-10, 6], brasG=[-60, 0, 30], coudeG=96)
    ajout("Riposte cercle", .78, [
        (0, arme), (.16, plus(arme, depl=[2, -8, -14], bassin=[3, 0, 8], torse=[2, 0, 4], tete=[0, 0, -10])),
        (.3, tourne(trait, 30, tete=[0, 0, -20], brasD=[16, 0, 0])), (.4, tourne(trait, -180, brasD=[16, 0, 0])), (.52, fige), (.64, plus(fige, depl=[0, 2, -6], bassin=[0, 0, -8])),
        (.84, plus(g, bassin=[4, 0, -366], depl=[0, 20, -30], brasD=[14, 24, 0], coudeD=-30)),
        (1, plus(g, bassin=[0, 0, -360]))], 9)

    # ================================================================ aux tentacules
    g = GARDE_TENTACULES
    # Le bélier : les deux se ramassent contre sa hanche, et partent droit dans son ventre
    charge = pose(depl=[-20, -30, -196], bassin=[24, 0, -46], dos=[8, 0, -12], torse=[10, 0, -34], tete=[-30, 0, 84], poing=.6, pasG=[94, 200, 84], planteG=[-8, 0, 0], pasD=[106, -150, 68], planteD=[0, 54, 0],
                  brasD=[30, 30, 0], coudeD=60, epauleD=[-14, 6], brasG=[-40, -40, 60], coudeG=50, epauleG=[20, 0])
    perce = pose(depl=[8, 170, -206], bassin=[30, 0, 10], dos=[8, 0, 2], torse=[10, 0, 4], tete=[-40, 0, -12], poing=-.2, pasG=[98, 340, 68], planteG=[0, 10, 0], pasD=[94, -170, 116], planteD=[46, 24, 0], bras=[-104, -10, 14], coude=4, epaule=[30, 0])
    ajout("Riposte belier", .7, [
        (0, plus(g, depl=[0, 24, -26], bassin=[4, 0, 0], torse=[2, 0, 0])), (.2, charge), (.36, perce), (.5, plus(perce, depl=[0, 24, -10], bassin=[3, 0, 0], torse=[3, 0, 0], tete=[-4, 0, 0])),
        (.78, plus(g, depl=[0, 160, -40], bras=[-24, 14, 0], pasG=[0, 190, 0], pasD=[0, 80, 10])),
        (1, plus(g, depl=[0, 150, 0], pasG=[0, 150, 0], pasD=[0, 150, 0]))])

    # L'arrachée : elles jaillissent du sol et le jettent vers le ciel
    arme = contre("tentacules etau", g,
                  pose(depl=[-10, -10, -120], bassin=[10, 0, -36], dos=[4, 0, -8], torse=[4, 0, -26], tete=[-16, 0, 64], poing=.2, pasG=[96, 120, 68], planteG=[0, 14, 0], pasD=[100, -110, 76], planteD=[10, 34, 0], brasD=[24, 80, 0], coudeD=16, brasG=[-60, 20, 0], coudeG=40),
                  pose(depl=[10, 50, -140], bassin=[16, 0, 26], dos=[6, 0, 8], torse=[8, 0, 22], tete=[-24, 0, -52], poing=0, pasG=[98, 180, 68], planteG=[0, 20, 0], pasD=[100, -110, 90], planteD=[26, 34, 0], brasD=[-84, 24, 0], coudeD=4, epauleD=[24, 4], brasG=[10, 60, 0], coudeG=20),
                  pose(depl=[0, 50, -262], bassin=[44, 0, 0], dos=[18], torse=[22], tete=[-58], poing=.2, pasG=[108, 180, 68], planteG=[0, 20, 0], pasD=[104, -100, 92], planteD=[28, 28, 0], bras=[-30, 34, 0], coude=8, epaule=[10, -6]))
    arrache = pose(depl=[0, 80, -30], bassin=[-8], dos=[-8], torse=[-16], tete=[-10], poing=-.3, pasG=[100, 190, 96], planteG=[30, 14, 0], pasD=[100, -60, 104], planteD=[38, 24, 0], bras=[-150, 22, 0], coude=6, epaule=[8, 22])
    ajout("Riposte arrache", .72, [
        (0, arme), (.18, plus(arme, depl=[0, 6, -20], bassin=[4])), (.36, arrache), (.5, plus(arrache, depl=[0, 4, 20], bassin=[-5], torse=[-5], bras=[-26, 8, 0])),
        (.78, plus(g, depl=[0, 100, -14], pasG=[0, 100, 0], pasD=[0, 70, 8], bras=[-40, 14, 0])),
        (1, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))])

    # Au ras du sol, un tour : elles fauchent toutes les jambes
    arme = contre("tentacules corolle", g,
                  pose(depl=[0, -20, -150], bassin=[18, 0, 40], dos=[8, 0, 10], torse=[12, 0, 26], tete=[-28, 0, -70], poing=.4, pasG=[98, 110, 68], planteG=[0, 40, 0], pasD=[100, -110, 80], planteD=[14, 10, 0], brasD=[-80, -30, 20], coudeD=40, brasG=[-30, 40, 0], coudeG=70),
                  pose(depl=[0, 30, -130], bassin=[8, 0, -30], dos=[2, 0, -8], torse=[2, 0, -24], tete=[-14, 0, 58], poing=0, pasG=[98, 170, 68], planteG=[0, 0, 0], pasD=[104, -110, 86], planteD=[22, 44, 0], brasD=[-60, 84, 0], coudeD=6, epauleD=[4, 14], brasG=[-90, 0, 20], coudeG=30),
                  pose(depl=[0, 20, -250], bassin=[34, 0, -76], dos=[14, 0, -14], torse=[18, 0, -36], tete=[-42, 0, 100], poing=.4, pasG=[104, 120, 80], planteG=[0, -40, 0], pasD=[108, -90, 68], planteD=[0, 50, 0], brasD=[36, 60, 0], coudeD=20, brasG=[-56, -30, 40], coudeG=50))
    ras = pose(caleD=0, depl=[0, 10, -236], bassin=[20, 0, 0], dos=[4], torse=[4], tete=[-26, 0, -30], poing=-.3, pasG=[40, 10, 74], planteG=[14, 0, 0], cuisseD=[-30, 60, 0], genouD=20, piedD=[24], bras=[-40, 82, 0], coude=4, epaule=[4, 6])
    ajout("Riposte ras", .78, [
        (0, arme), (.13, plus(arme, depl=[0, 0, -10], bassin=[0, 0, -8])), (.24, tourne(ras, 60)), (.36, tourne(ras, 280)), (.48, tourne(ras, 380, depl=[0, 0, 20])),
        (.72, tourne(g, 356, depl=[0, 0, -60], bassin=[10, 0, 0], torse=[6, 0, 0], tete=[-12, 0, 0], bras=[-16, 24, 0])),
        (1, tourne(g, 360))], 9)

    # ================================================================ et lui, au sol
    # Comme à la fin de « Ecrase », dans animations_combat.py : à plat dos. La tête roule, une main cherche son front, un genou remonte
    plat = pose(LIBRE, depl=[0, 60, -400], bassin=[-88, 0, 0], dos=[-2], torse=[-4], tete=[-6, 16, 0], poing=.05, brasG=[-4, 80, 0], brasD=[-20, 82, 0], coude=16, cuisseG=[-10, 14, 0], genouG=22, cuisseD=[-4, 16, 0], genouD=10, pied=[36])
    fn = cles([(0, plat), (.3, plus(plat, tete=[8, -30, 0], torse=[4, 0, 6], brasD=[-60, -30, 20], coudeD=84, cuisseG=[-26, 0, 0], genouG=40)),
               (.62, plus(plat, tete=[12, 6, 0], torse=[6, 0, -4], brasD=[-70, -34, 24], coudeD=100, cuisseG=[-34, 0, 0], genouG=56, brasG=[-6, -10, 0]))], True, 1.5, False)
    fn.porte = True
    C["Sonne au sol"] = fn, 1.5, True, 0
    # Il s'assoit sur un bras, bascule sur ses pieds, la tête en dernier, et secoue tout ça en retrouvant sa garde
    ajout("Se releve", .8, [
        (0, plus(plat, tete=[8, -16, 0], brasD=[-30, -20, 0], coudeD=50)),
        (.26, pose(LIBRE, depl=[0, 20, -352], bassin=[-34, 0, -10], dos=[14], torse=[22, 0, -10], tete=[26, 0, 0], poing=-.4, brasG=[44, 40, 0], coudeG=10, brasD=[-40, 30, 0], coudeD=50, cuisseG=[-70, 14, 0], genouG=60, cuisseD=[-84, 16, 0], genouD=104, pied=[6])),
        (.52, pose(depl=[0, 0, -270], bassin=[50, 0, -8], dos=[18], torse=[26], tete=[8], poing=-.3, brasG=[-30, 34, 0], coudeG=14, brasD=[-50, 20, 0], coudeD=30, pasG=[98, 70, 68], planteG=[0, 20, 0], pasD=[98, -90, 96], planteD=[28, 28, 0])),
        (.76, pose(depl=[-10, -20, -120], bassin=[24, 4, 4], dos=[12], torse=[16, 4, 0], tete=[6, 14, -10], poing=.1, brasG=[-14, 40, 0], coudeG=30, brasD=[-10, 34, 0], coudeD=40, pasG=[88, 90, 68], planteG=[0, 14, 0], pasD=[92, -100, 76], planteD=[10, 32, 0])),
        (1, GARDE)], 2)
    return C


def installer(animations):
    """À appeler après animations_contre."""
    avant = animations.clips
    animations.clips = lambda: {**avant(), **clips()}
