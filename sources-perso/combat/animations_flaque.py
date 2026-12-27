"""L'encre au sol : il la répand des deux mains, son arme y plonge et en ressort sous un autre, ou c'est lui qui y plonge.

Les quatre commencent et finissent dans sa garde. Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Où chacun touche le sol, de 0 à 1. À garder d'accord avec coups-flaque.ts.
IMPACT = {"Flaque": .34, "Flaque lame": .34, "Flaque tentacules": .32, "Flaque surgit": .5}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=6):
        fn = cles(suite, False, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    # La flaque : un petit bond, les deux bras levés, puis tout son poids dans ses deux paumes. L'encre part de là, ses bras s'ouvrent avec elle
    leve = pose(LIBRE, depl=[0, -10, 120], bassin=[-10], dos=[-10], torse=[-16], tete=[14], poing=0, bras=[-170, 16, 0], coude=26, epaule=[0, 26], cuisseG=[-66, 12, 0], genouG=104, cuisseD=[-40, 14, 0], genouD=110, pied=[34])
    paumes = pose(depl=[0, 30, -270], bassin=[48], dos=[18], torse=[24], tete=[-58], poing=-.3, pasG=[130, 150, 68], planteG=[0, 24, 0], pasD=[124, -170, 112], planteD=[52, 26, 0], bras=[-112, 8, 0], coude=6, epaule=[26, -14])
    ajout("Flaque", .6, [
        (0, GARDE),
        (.2, leve),
        (.34, paumes),
        (.44, plus(paumes, depl=[0, 4, -26], bassin=[4, 0, 0], torse=[4, 0, 0], tete=[-4, 0, 0], bras=[10, 26, 0], coude=8)),
        (.62, plus(paumes, depl=[0, 0, 30], bassin=[-10, 0, 0], torse=[-10, 0, 0], tete=[14, 0, 0], bras=[34, 48, 0], coude=10)),
        (.82, plus(paumes, depl=[0, -14, 170], bassin=[-28, 0, -10], dos=[-10, 0, 0], torse=[-14, 0, -8], tete=[36, 0, 14], bras=[70, 30, 0], coude=40)),
        (1, GARDE)])

    # La lame : il la retourne à deux mains et l'enfonce devant lui, puis il l'arrache vers le haut, comme un levier. C'est là-bas qu'elle sort
    haut = pose(depl=[0, -20, -20], bassin=[-6, 0, -16], dos=[-8], torse=[-10, 0, -14], tete=[12, 0, 24], poing=1, pasG=[96, 150, 68], pasD=[90, -140, 80], planteD=[24, 20, 0], brasD=[-164, 6, 0], coudeD=40, epauleD=[0, 24], brasG=[-150, -18, 0], coudeG=56, epauleG=[6, 20])
    plantee = pose(depl=[0, 20, -190], bassin=[34, 0, 8], dos=[14], torse=[18, 0, 6], tete=[-44, 0, -12], poing=1, pasG=[120, 220, 68], planteG=[0, 14, 0], pasD=[112, -180, 104], planteD=[48, 22, 0], brasD=[-84, -6, 0], coudeD=10, epauleD=[20, -8], brasG=[-92, -26, 0], coudeG=28, epauleG=[20, -6])
    arrache = plus(plantee, depl=[0, -50, 96], bassin=[-34, 0, -10], dos=[-20, 0, 0], torse=[-26, 0, -8], tete=[34, 0, 12], brasD=[-20, 10, 0], coudeD=34, brasG=[-14, 14, 0], coudeG=40)
    ajout("Flaque lame", .66, [
        (0, GARDE_LAME),
        (.18, haut),
        (.34, plantee),
        (.42, plus(plantee, depl=[0, 4, -30], bassin=[5, 0, 0], torse=[5, 0, 0])),
        (.56, arrache),
        (.7, plus(arrache, depl=[0, -4, 14], torse=[-4, 0, 0], tete=[-4, 0, 0])),
        (1, GARDE_LAME)])

    # Les tentacules : bras écartés, il les plonge de chaque côté de lui, puis il referme les mains et tire vers le haut : l'autre est pris
    ouvert = pose(depl=[0, 0, -30], bassin=[-8], dos=[-8], torse=[-14], tete=[18], poing=.2, pasG=[130, 60, 68], planteG=[0, 24, 0], pasD=[130, -40, 68], planteD=[0, 30, 0], bras=[-120, 66, 0], coude=30, epaule=[0, 22])
    plonge = pose(depl=[0, 10, -230], bassin=[36], dos=[14], torse=[16], tete=[-46], poing=.3, pasG=[160, 90, 68], planteG=[0, 28, 0], pasD=[160, -50, 68], planteD=[0, 34, 0], bras=[-70, 34, 0], coude=6, epaule=[20, -14])
    serre = plus(plonge, depl=[0, -30, 120], bassin=[-38, 0, 0], dos=[-18, 0, 0], torse=[-20, 0, 0], tete=[44, 0, 0], bras=[-12, 4, 0], coude=70, poing=.7)
    ajout("Flaque tentacules", .66, [
        (0, GARDE_TENTACULES),
        (.17, ouvert),
        (.32, plonge),
        (.42, plus(plonge, depl=[0, 0, -22], bassin=[4, 0, 0], torse=[4, 0, 0])),
        (.56, serre),
        (.74, plus(serre, depl=[0, -4, 10], torse=[-4, 0, 0], coude=6)),
        (1, GARDE_TENTACULES)])

    # Il plonge : ses genoux lâchent, ses bras restent en l'air, l'encre l'avale. Dessous, il se ramasse, puis il en jaillit de tout son long, le poing droit au ciel
    avale = pose(LIBRE, depl=[0, 0, -20], bassin=[-4], dos=[-4], torse=[-8], tete=[16], poing=0, bras=[-160, 26, 0], coude=20, epaule=[0, 24], cuisseG=[-20, 6, 0], genouG=34, cuisseD=[-8, 8, 0], genouD=30, pied=[30])
    ramasse = pose(LIBRE, depl=[0, 0, -60], bassin=[24, 0, -26], dos=[16], torse=[22, 0, -20], tete=[-24, 0, 26], poing=1, brasD=[26, 20, 0], coudeD=96, epauleD=[-10, -16], brasG=[-70, 14, 0], coudeG=84, cuisse=[-84, 10, 0], genou=112, pied=[20])
    jaillit = pose(LIBRE, depl=[0, 30, 250], bassin=[-10, -6, 24], dos=[-10, -4, 10], torse=[-14, -6, 22], tete=[30, 0, -22], poing=1, brasD=[-172, 2, 0], coudeD=4, epauleD=[10, 34], brasG=[30, 34, 0], coudeG=60, epauleG=[-8, -10], cuisseG=[-88, 6, 0], genouG=108, cuisseD=[6, 4, 0], genouD=10, pied=[44])
    ajout("Flaque surgit", .74, [
        (0, GARDE),
        (.12, avale),
        (.2, avale),
        (.32, ramasse),
        (.4, plus(ramasse, depl=[0, 0, 60], bassin=[-8, 0, 0])),
        (.5, jaillit),
        (.6, plus(jaillit, depl=[0, 0, 34], torse=[-3, 0, 4], brasG=[8, 6, 0])),
        (.8, plus(GARDE, depl=[0, 0, -70], bassin=[10, 0, 0], torse=[6, 0, 0], tete=[-10, 0, 0])),
        (1, GARDE)])
    return C


def installer(animations):
    """À appeler après celles des formes : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
