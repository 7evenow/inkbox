"""Le fouet dans un combat : l'encre s'enroule autour de l'autre, l'arrache du sol, et il arrive sur lui de tout son élan.

La main gauche tient l'encre. Le jeu le porte jusqu'à l'autre : la pose, elle, ne fait que voler. Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME

# Où chacun touche, de 0 à 1. À garder d'accord avec coups-au-fouet.ts. Et le coup de reins, quand il attire : COUP_DE_REINS, dans attraper.ts
IMPACT = {"Fouet pieds": .42, "Fouet poing": .42, "Fouet lame": .42, "Fouet attire": .34, "Ramene": .34}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=10):
        fn = cles(suite, False, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    # Arraché du sol : la poitrine d'abord, le bras gauche tendu sur l'encre, tout le reste traîne derrière
    file = pose(LIBRE, depl=[0, 20, 60], bassin=[62, 0, -14], dos=[-8], torse=[-10, 0, -16], tete=[-46, 0, 22], poing=1, brasG=[-158, 2, 0], coudeG=4, epauleG=[10, 22],
                cuisseG=[14, 5, 0], genouG=16, piedG=[52], cuisseD=[-14, 8, 0], genouD=58, piedD=[44])

    # Les pieds joints : il tire sur l'encre, ses genoux passent sous lui, et ses deux talons partent dans la poitrine de l'autre
    tasse = pose(LIBRE, depl=[0, -20, 110], bassin=[-26, 0, 0], dos=[20], torse=[22], tete=[8], poing=1, brasG=[-74, 10, 0], coudeG=70, epauleG=[8, 6], brasD=[-50, 40, 0], coudeD=70, cuisse=[-124, 5, 0], genou=130, pied=[-8])
    ruade = pose(LIBRE, depl=[0, 40, 150], bassin=[-72, 0, 0], dos=[-2], torse=[2], tete=[42], poing=.7, brasG=[-8, 66, 0], coudeG=22, brasD=[14, 78, 0], coudeD=14, cuisse=[-24, 3, 0], genou=2, pied=[-8])
    ajout("Fouet pieds", .76, [
        (0, plus(file, brasD=[34, 48, 0], coudeD=26)),
        (.16, plus(file, bassin=[-10, 0, 8], brasG=[14, 0, 0], brasD=[30, 56, 0], coudeD=20)),
        (.31, tasse),
        (.42, ruade),
        (.5, plus(ruade, depl=[0, 16, 4], bassin=[-4, 0, 0], brasG=[-14, 12, 0], brasD=[-10, 8, 0], cuisse=[-6, 0, 0], genou=12)),
        (.63, pose(LIBRE, depl=[0, -20, 90], bassin=[-24], dos=[14], torse=[16], tete=[2], poing=.6, bras=[-60, 62, 0], coude=28, cuisse=[-96, 8, 0], genou=100, pied=[12])),
        (.77, pose(GARDE, depl=[0, 0, -196], bassin=[26, 0, -8], dos=[12], torse=[12, 0, -6], tete=[-36, 0, 18], brasG=[-40, 60, 0], coudeG=34, brasD=[-6, 64, 0], coudeD=34)),
        (1, GARDE)])

    # Le poing : il l'arme loin derrière pendant tout le vol, le corps tordu comme un ressort, puis tout se dévrille d'un coup
    arme = pose(file, bassin=[52, -6, -34], dos=[-10, 0, -10], torse=[-12, 0, -34], tete=[-38, 0, 66], brasD=[58, 40, 0], coudeD=96, epauleD=[-24, 10])
    cogne = pose(LIBRE, depl=[0, 90, 30], bassin=[38, 6, 40], dos=[4, 0, 12], torse=[4, 4, 32], tete=[-34, -4, -74], poing=1, brasD=[-128, 2, 72], coudeD=3, epauleD=[34, 8], brasG=[52, 36, 0], coudeG=78, epauleG=[-18, 6],
                 cuisseD=[-66, 6, 0], genouD=96, piedD=[24], cuisseG=[30, 6, 0], genouG=14, piedG=[54])
    ajout("Fouet poing", .68, [
        (0, plus(file, brasD=[44, 44, 0], coudeD=60)),
        (.17, arme),
        (.3, plus(arme, depl=[0, 0, 10], bassin=[-8, 0, -8], torse=[-4, 0, -10], tete=[4, 0, 16], brasG=[20, 0, 0], brasD=[10, 4, 0], coudeD=14)),
        (.42, cogne),
        (.52, plus(cogne, depl=[0, 26, -30], bassin=[4, 0, 10], torse=[4, 0, 8], tete=[-4, 0, -14])),
        (.72, pose(depl=[-6, 170, -190], bassin=[28, 4, 34], dos=[8, 0, 8], torse=[12, 2, 20], tete=[-36, -2, -50], poing=1, pasD=[74, 270, 68], planteD=[0, 10, 0], pasG=[84, -90, 104], planteG=[38, 22, 0],
                   brasD=[-70, 6, 40], coudeD=40, epauleD=[16, 4], brasG=[20, 46, 0], coudeG=70)),
        (1, plus(GARDE, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))])

    # La lame : elle traîne loin derrière lui et bas, puis tout son corps la ramène en travers, du sol jusqu'au-dessus de son épaule gauche
    traine = pose(file, bassin=[50, -8, -40], dos=[-8, 0, -10], torse=[-8, 0, -30], tete=[-36, 0, 66], brasD=[36, 58, 0], coudeD=6, epauleD=[-20, 0])
    fend = pose(LIBRE, depl=[6, 100, 40], bassin=[24, 6, 26], dos=[4, 2, 10], torse=[4, 6, 22], tete=[-28, -6, -52], poing=1, brasD=[-84, 38, 10], coudeD=5, epauleD=[20, 8], brasG=[46, 56, 0], coudeG=46, epauleG=[-12, 6],
                cuisseG=[-84, 8, 0], genouG=88, piedG=[22], cuisseD=[24, 8, 0], genouD=30, piedD=[52])
    leve = pose(LIBRE, depl=[-6, 120, 10], bassin=[10, 0, 64], dos=[0, 0, 14], torse=[-4, 0, 36], tete=[-20, 0, -100], poing=1, brasD=[-138, -26, 40], coudeD=16, epauleD=[20, 20], brasG=[54, 60, 0], coudeG=34,
                cuisseG=[-60, 10, 0], genouG=70, piedG=[16], cuisseD=[12, 12, 0], genouD=50, piedD=[46])
    ajout("Fouet lame", .74, [
        (0, plus(file, brasD=[40, 60, 0], coudeD=10)),
        (.17, traine),
        (.31, plus(traine, bassin=[-10, 0, -6], torse=[-2, 0, -8], tete=[4, 0, 12], brasG=[24, 0, 0], brasD=[-4, 4, 0])),
        (.42, fend),
        (.52, leve),
        (.6, plus(leve, depl=[0, 10, -40], bassin=[6, 0, 6])),
        (.76, pose(depl=[-10, 170, -186], bassin=[24, 0, 44], dos=[10, 0, 10], torse=[12, 0, 20], tete=[-34, 0, -64], poing=1, pasG=[88, 260, 68], planteG=[0, 24, 0], pasD=[84, -60, 100], planteD=[36, 30, 0],
                   brasD=[-96, -10, 20], coudeD=30, epauleD=[16, 10], brasG=[20, 56, 0], coudeG=50)),
        (1, plus(GARDE_LAME, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))])

    # Il l'attire. D'abord il va chercher l'encre loin devant, des deux mains, tout le poids sur le pied avant.
    # Puis le coup de reins : le bassin part le premier, le dos suit, et ses deux mains passent devant lui jusque derrière sa hanche droite
    cherche = pose(depl=[0, 90, -150], bassin=[30, 0, -30], dos=[12, 0, -4], torse=[18, 0, -8], tete=[-40, 0, 40], poing=1, pasG=[70, 220, 68], planteG=[0, 14, 0], pasD=[88, -150, 96], planteD=[30, 40, 0],
                   brasG=[-88, -4, 0], coudeG=6, epauleG=[24, 0], brasD=[-84, -22, 0], coudeD=24, epauleD=[22, 0])
    tend = pose(depl=[0, -60, -190], bassin=[-14, 0, -44], dos=[-4, 0, -4], torse=[-2, 0, -10], tete=[2, 0, 54], poing=1, pasG=[74, 230, 68], planteG=[-14, 14, 0], pasD=[92, -170, 68], planteD=[0, 60, 0],
                brasG=[-92, -8, 0], coudeG=3, epauleG=[30, 0], brasD=[-84, -30, 0], coudeD=26, epauleD=[20, 0])
    reins = pose(depl=[-20, -150, -210], bassin=[-20, 0, -84], dos=[-4, 0, -14], torse=[2, 0, -34], tete=[-2, 0, 116], poing=1, pasG=[60, 220, 74], planteG=[-22, 0, 0], pasD=[96, -210, 68], planteD=[0, 84, 0],
                 brasG=[-66, -40, 0], coudeG=50, epauleG=[22, 0], brasD=[-4, 40, 0], coudeD=92, epauleD=[-20, 8])
    ajout("Fouet attire", .5, [
        (0, plus(cherche, depl=[0, -20, 60], bassin=[-12, 0, 0], dos=[-6, 0, 0], torse=[-12, 0, -16], tete=[22, 0, 16], brasG=[-10, 6, 0], brasD=[118, 56, 0], coudeD=30, epauleD=[-30, 6])),
        (.16, plus(cherche, depl=[0, 24, -14], bassin=[4, 0, 0])),
        (.34, tend),
        (.46, plus(reins, depl=[6, 50, 14], bassin=[2, 0, 18], torse=[0, 0, 14], tete=[0, 0, -32], brasG=[-14, 18, 0], coudeG=-24, brasD=[-34, -30, 0], coudeD=-30)),
        (.62, reins),
        (.78, plus(reins, depl=[-6, -16, -10], bassin=[8, 0, -12], torse=[8, 0, -10], tete=[-8, 0, 18], brasG=[18, -10, 0], coudeG=20, brasD=[20, 6, 0])),
        (1, plus(GARDE, bassin=[4, 0, -16], torse=[2, 0, -10], tete=[-4, 0, 22]))], 6)

    # En l'air, il n'a pas d'appui : il s'étire de tout son long vers l'autre, puis se replie d'un coup sur l'encre, les genoux et les mains à la rencontre
    long = pose(LIBRE, bassin=[34, 0, -16], dos=[-6, 0, -4], torse=[-6, 0, -12], tete=[-30, 0, 30], poing=1, brasG=[-122, -2, 0], coudeG=3, epauleG=[24, 8], brasD=[-112, -16, 0], coudeD=18, epauleD=[20, 4],
                cuisseG=[26, 6, 0], genouG=30, piedG=[48], cuisseD=[6, 8, 0], genouD=56, piedD=[44])
    replie = pose(LIBRE, depl=[0, -30, 20], bassin=[-26, 0, -52], dos=[16, 0, -12], torse=[20, 0, -32], tete=[0, 0, 88], poing=1, brasG=[-44, -36, 0], coudeG=66, epauleG=[16, 0], brasD=[26, 40, 0], coudeD=96, epauleD=[-20, 8],
                  cuisseG=[-112, 8, 0], genouG=96, piedG=[10], cuisseD=[-78, 14, 0], genouD=112, piedD=[20])
    ajout("Fouet attire en l'air", .5, [
        (0, plus(long, bassin=[-20, 0, 8], torse=[-6, 0, -10], tete=[14, 0, 4], brasD=[142, 60, 0], coudeD=24, epauleD=[-28, 4], cuisseD=[-34, 0, 0])),
        (.17, long),
        (.34, plus(long, depl=[0, 20, 0], bassin=[4, 0, 0], torse=[-8, 0, 0], tete=[2, 0, 0], brasG=[-6, 0, 0], brasD=[-6, 0, 0], coudeD=-8, cuisse=[14, 0, 0])),
        (.52, replie),
        (.7, plus(replie, depl=[0, -14, 0], bassin=[-4, 0, -12], torse=[4, 0, -8], tete=[0, 0, 18], brasG=[14, -10, 0], coudeG=14, brasD=[12, 4, 0])),
        (1, pose(LIBRE, bassin=[6, 0, -20], dos=[6], torse=[8, 0, -14], tete=[-10, 0, 32], poing=1, brasG=[-56, 26, 0], coudeG=76, brasD=[4, 40, 0], coudeD=100, cuisseG=[-70, 8, 0], genouG=84, piedG=[14], cuisseD=[-14, 10, 0], genouD=70, piedD=[34]))], 6)

    # Celui qu'il ramène : l'encre lui prend la poitrine, ses talons raclent, puis il décolle. Tout le reste traîne derrière, et ses pieds repassent devant pour retomber
    ajout("Ramene", .5, [
        (0, pose(depl=[0, 0, -90], bassin=[14], dos=[10], torse=[14], tete=[10], poing=.2, brasG=[-40, 26, 0], coudeG=80, brasD=[-34, 30, 0], coudeD=84, pasG=[84, 80, 68], planteG=[0, 10, 0], pasD=[88, -90, 76], planteD=[10, 24, 0])),
        (.34, pose(LIBRE, depl=[0, 60, -80], bassin=[26, 0, 6], dos=[-14], torse=[-24, 0, 6], tete=[30, 0, -4], poing=-.2, brasG=[34, 44, 0], coudeG=30, brasD=[44, 36, 0], coudeD=36, cuisseG=[-14, 8, 0], genouG=44, piedG=[34], cuisseD=[18, 8, 0], genouD=40, piedD=[48])),
        (.52, pose(LIBRE, depl=[0, 40, -40], bassin=[58, 0, 8], dos=[-18], torse=[-24, 0, 4], tete=[24, 6, 0], poing=-.3, brasG=[62, 36, 0], coudeG=20, brasD=[72, 28, 0], coudeD=26, cuisseG=[16, 10, 0], genouG=36, cuisseD=[30, 8, 0], genouD=24, pied=[52])),
        (.76, pose(LIBRE, depl=[0, 10, -40], bassin=[44, 0, 4], dos=[-10], torse=[-10, 0, 0], tete=[-6, -4, 0], poing=-.2, brasG=[30, 60, 0], coudeG=24, brasD=[40, 54, 0], coudeD=30, cuisseG=[-40, 10, 0], genouG=70, cuisseD=[4, 8, 0], genouD=60, pied=[30])),
        (1, pose(depl=[0, -30, -210], bassin=[36, 0, 0], dos=[22], torse=[28], tete=[4], poing=.1, brasG=[-40, 34, 0], coudeG=30, brasD=[-30, 40, 0], coudeD=36, pasG=[88, 130, 68], planteG=[-10, 14, 0], pasD=[92, -60, 84], planteD=[18, 26, 0]))], 6)
    return C


def installer(animations):
    """À appeler après celles des formes : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
