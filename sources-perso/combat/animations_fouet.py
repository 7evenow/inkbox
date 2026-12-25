"""Le fouet dans un combat : l'encre s'enroule autour de l'autre, l'arrache du sol, et il arrive sur lui de tout son élan.

La main gauche tient l'encre. Le jeu le porte jusqu'à l'autre : la pose, elle, ne fait que voler. Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME

# Où chacun touche, de 0 à 1. À garder d'accord avec coups-au-fouet.ts
IMPACT = {"Fouet pieds": .42, "Fouet poing": .42, "Fouet lame": .42}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=10):
        fn = cles(suite, False, duree, False)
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
    return C


def installer(animations):
    """À appeler après celles des formes : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
