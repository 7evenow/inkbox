"""Les gestes des finishers qui n'existent dans aucun autre coup. Leurs scènes sont dans src/simulation/combat/scenes-*.ts : elles disent quand chacun commence, et où sont les deux.

Mêmes poses clés que animations_ripostes.py. Ici, c'est la scène qui le porte en l'air : la pose ne monte presque pas toute seule.
"""
from animations import LIBRE, cles, pose
from animations_air import BOULE
from animations_combat import GARDE, plus

# Où chacun touche, de 0 à 1.
IMPACT = {"Final comete": (.33, .46)}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=9):
        fn = cles(suite, False, duree, False)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    # La comète : il lui passe au-dessus en boule, puis se laisse tomber sur lui, tout droit, à pieds joints. Au sol, il s'écrase sur ses jambes, et repart d'un salto arrière
    droit = pose(LIBRE, depl=[0, 0, 0], bassin=[354], dos=[4], torse=[4], tete=[30], poing=1, bras=[-158, 34, 0], coude=16, epaule=[0, 26], cuisse=[-10, 1, 0], genou=8, pied=[-6])
    dessus = pose(depl=[0, -40, -150], bassin=[384], dos=[10], torse=[12], tete=[-6], poing=1, bras=[-120, 60, 0], coude=24, epaule=[4, 20], pasG=[44, 40, 68], planteG=[0, 10, 0], pasD=[44, -30, 68], planteD=[0, 10, 0])
    ecrase = pose(depl=[0, -60, -352], bassin=[402], dos=[16], torse=[20], tete=[-58], poing=1, brasG=[-30, 76, 0], coudeG=18, brasD=[44, 66, 0], coudeD=14, epaule=[8, 4], pasG=[72, 70, 68], planteG=[0, 24, 0], pasD=[72, -40, 68], planteD=[0, 26, 0])
    ajout("Final comete", 1.1, [
        (0, plus(BOULE, bassin=[0, 0, 0])),
        (.1, plus(BOULE, bassin=[84, 0, 0], dos=[6, 0, 0], cuisse=[-24, 0, 0], genou=16, bras=[-20, 0, 0])),
        (.2, plus(BOULE, bassin=[250, 0, 0], dos=[8, 0, 0], cuisseG=[-26, 0, 0], cuisseD=[-66, 0, 0], genou=18, bras=[-40, 20, 0], tete=[30, 0, 0])),
        (.28, droit),
        (.33, dessus),
        (.4, plus(dessus, depl=[0, 0, -30], bras=[-30, -10, 0])),
        (.46, ecrase),
        (.52, plus(ecrase, depl=[0, 0, -14], bassin=[5], torse=[4], brasG=[10, 6, 0], brasD=[8, 6, 0])),
        (.6, pose(LIBRE, depl=[0, -60, 30], bassin=[340], dos=[-8], torse=[-14], tete=[-10], poing=.8, bras=[-160, 30, 0], coude=12, epaule=[0, 22], cuisse=[14, 4, 0], genou=14, pied=[52])),
        (.7, pose(LIBRE, depl=[0, -40, 60], bassin=[206], dos=[22], torse=[24], tete=[18], poing=.9, bras=[-64, 22, 0], coude=72, cuisse=[-114, 8, 0], genou=116, pied=[26])),
        (.8, pose(LIBRE, depl=[0, 0, 30], bassin=[62], dos=[8], torse=[10], tete=[-10], poing=.6, bras=[-40, 64, 0], coude=30, cuisse=[-60, 8, 0], genou=62, pied=[14])),
        (.88, pose(GARDE, depl=[0, 0, -196], bassin=[28, 0, -10], dos=[12], torse=[12, 0, -6], tete=[-36, 0, 18], brasG=[-40, 56, 0], coudeG=36, brasD=[-10, 62, 0], coudeD=36)),
        (1, GARDE)])
    return C


def installer(animations):
    """À appeler après celles des coups : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
