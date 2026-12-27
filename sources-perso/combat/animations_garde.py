"""Animations de la garde : touche tenue, il se couvre avec ce qu'il a en main, et l'instant où il arrête un coup.

« Garde haute … » tourne en boucle tant qu'il se couvre. « Bloque … » part de l'instant du choc, et finit dans la boucle.
"""
from animations import cles, pose
from animations_combat import plus

# Quand le choc le tasse le plus, puis quand il l'a avalé, de 0 à 1
TASSE, AVALE = .16, .55

# À mains nues : ramassé derrière ses deux avant-bras debout, les coudes serrés, le menton rentré
HAUTE_POING = pose(depl=[0, -6, -120], bassin=[14, 0, -16], dos=[14, 0, -4], torse=[14, 0, -8], tete=[-20, 0, 26], poing=1,
                   pasG=[80, 130, 68], planteG=[0, 10, 0], pasD=[90, -120, 78], planteD=[14, 36, 0],
                   brasG=[-101, 83, -51], coudeG=118, epauleG=[14, 6], brasD=[-71, 66, -76], coudeD=130, epauleD=[12, 6])

# À la lame : elle barre son corps en travers, la pointe en haut à sa gauche, la main gauche derrière elle
HAUTE_LAME = pose(depl=[-6, -6, -128], bassin=[14, 0, 14], dos=[8, 0, 6], torse=[10, 0, 12], tete=[-20, 0, -30], poing=1,
                  pasG=[88, 130, 68], planteG=[0, 16, 0], pasD=[94, -120, 80], planteD=[14, 38, 0],
                  brasD=[-43, 57, -12], coudeD=117, epauleD=[14, 6], brasG=[-48, 62, -70], coudeG=107, epauleG=[10, 4])

# Aux tentacules : ses coudes rentrés devant lui. Elles se replient debout devant son visage, comme deux avant-bras de boxeur : voir src/affichage/formes/gestes.ts
HAUTE_TENTACULES = pose(depl=[0, -10, -140], bassin=[16, 0, -8], dos=[12, 0, -2], torse=[14, 0, -2], tete=[-24, 0, 12], poing=.8,
                        pasG=[90, 120, 68], planteG=[0, 14, 0], pasD=[96, -110, 78], planteD=[14, 34, 0],
                        brasD=[-20, 81, -81], coudeD=22, brasG=[-33, 76, -59], coudeG=22, epaule=[14, 4])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0):
        fn = cles(suite, boucle, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    def garde(nom, g, souffle, recule):
        """`souffle` : l'écart au milieu de sa respiration. `recule` : l'écart au plus fort du choc."""
        ajout("Garde haute " + nom, 1.3, [(0, g), (.28, plus(g, depl=[5, 0, -10], bassin=[1, 0, 1], torse=[2, 0, 2], tete=[-2, 0, -2])),
                                          (.55, plus(g, **souffle)), (.8, plus(g, depl=[-5, 0, 2], torse=[-1, 0, -2], tete=[1, 0, 2]))], True, 1)
        # Le coup est déjà là : la première image est au contact
        ajout("Bloque " + nom, .36, [(0, plus(g, depl=[0, -12, -10], torse=[2, 0, 0])), (TASSE, plus(g, **recule)),
                                     (AVALE, plus(g, depl=[0, -14, -22], bassin=[3], torse=[3], tete=[-4])), (1, g)], vent=4)

    garde("poing", HAUTE_POING, dict(depl=[0, 2, 6], torse=[-2], bras=[3, 2, 0], coude=-3),
          dict(depl=[0, -64, -40], bassin=[-4, 0, -4], dos=[-4, 0, 0], torse=[-10, 0, -8], tete=[12, 0, 6], bras=[10, -4, 6], coude=10, epaule=[-10, 4]))
    garde("lame", HAUTE_LAME, dict(depl=[0, 2, 6], torse=[-2], brasD=[3, 0, -2], coudeD=-3, brasG=[3, 0, 0]),
          dict(depl=[0, -66, -36], bassin=[-4, 0, 4], dos=[-4, 0, 2], torse=[-10, 0, 10], tete=[10, 0, -8], brasD=[12, 0, 4], coudeD=16, brasG=[10, 0, 4], coudeG=20, epaule=[-10, 0]))
    garde("tentacules", HAUTE_TENTACULES, dict(depl=[0, 2, 8], torse=[-3], coude=-4),
          dict(depl=[0, -58, -46], bassin=[-4], dos=[-6], torse=[-10], tete=[12], coude=20, epaule=[-12, 2]))
    return C


def installer(animations):
    """À appeler après animations_formes."""
    avant = animations.clips
    animations.clips = lambda: {**avant(), **clips()}
