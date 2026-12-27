"""Animations du contre : il dévie le coup qui arrive, avec ce qu'il a en main.

Trois temps : il l'attend, il le dévie (DEVIE), et le geste l'arme déjà pour finir l'autre.
Le jeu étire la première moitié pour qu'elle arrive pile avec le coup, et enchaîne la fin sans pause.
"""
from animations import cles, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Quand il dévie le coup, de 0 à 1. À garder d'accord avec src/simulation/combat/contre.ts.
DEVIE = .5


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, suite, vent):
        fn = cles(suite, False, .4, False, coup=True)
        fn.porte = True
        C[nom] = fn, .4, False, vent

    # À mains nues : l'avant-bras gauche balaie le poing vers l'extérieur, le droit est déjà armé à la hanche
    ajout("Contre poing", [
        (0, GARDE),
        (.3, pose(depl=[-20, -30, -118], bassin=[8, 0, -44], dos=[4, 0, -14], torse=[4, 0, -34], tete=[-10, 0, 88], poing=.6,
                  pasG=[74, 150, 74], planteG=[-6, 0, 0], pasD=[92, -140, 78], planteD=[12, 44, 0], brasG=[-70, -30, 30], coudeG=104, brasD=[-20, 34, 0], coudeD=104)),
        (DEVIE, pose(depl=[14, 44, -146], bassin=[14, 4, 18], dos=[6, 2, 8], torse=[4, 4, 26], tete=[-16, -4, -46], poing=.35,
                     pasG=[84, 196, 68], planteG=[0, 14, 0], pasD=[88, -120, 92], planteD=[28, 34, 0], brasG=[-96, 40, -10], coudeG=52, epauleG=[12, 14], brasD=[28, 36, 0], coudeD=100)),
        (.68, pose(depl=[24, 52, -168], bassin=[18, 6, 30], dos=[6, 2, 10], torse=[6, 6, 34], tete=[-20, -6, -66], poing=.5,
                   pasG=[86, 200, 68], planteG=[0, 18, 0], pasD=[88, -120, 96], planteD=[32, 34, 0], brasG=[-78, 78, -10], coudeG=30, epauleG=[4, 10], brasD=[44, 34, 0], coudeD=108)),
        (1, pose(depl=[4, 40, -150], bassin=[18, 0, -18], dos=[8, 0, -6], torse=[10, 0, -20], tete=[-24, 0, 40], poing=1,
                 pasG=[80, 170, 68], planteG=[0, 10, 0], pasD=[88, -130, 84], planteD=[18, 36, 0], brasG=[-60, 44, 0], coudeG=60, brasD=[30, 30, 0], coudeD=112))], 5)
    # À la lame : elle remonte en travers, le coup glisse dessus et part vers l'extérieur
    ajout("Contre lame", [
        (0, GARDE_LAME),
        (.3, pose(depl=[14, -16, -160], bassin=[16, -2, 40], dos=[8, 0, 10], torse=[10, -2, 26], tete=[-22, 2, -74], poing=1,
                  pasG=[84, 160, 68], planteG=[0, 20, 0], pasD=[88, -120, 84], planteD=[18, 34, 0], brasD=[-52, -24, 30], coudeD=26, epauleD=[16, 0], brasG=[-40, 40, 0], coudeG=80)),
        (DEVIE, pose(depl=[4, 40, -128], bassin=[8, 4, 6], dos=[2, 2, 0], torse=[0, 4, -6], tete=[-12, -4, 2], poing=1,
                     pasG=[84, 196, 68], planteG=[0, 10, 0], pasD=[92, -110, 90], planteD=[26, 38, 0], brasD=[-112, 6, 10], coudeD=34, epauleD=[14, 16], brasG=[-64, 30, 20], coudeG=88)),
        (.68, pose(depl=[-10, 44, -136], bassin=[8, 4, -26], dos=[2, 4, -8], torse=[0, 6, -24], tete=[-14, -6, 58], poing=1,
                   pasG=[86, 200, 68], planteG=[0, 6, 0], pasD=[94, -110, 88], planteD=[22, 42, 0], brasD=[-92, 70, 0], coudeD=10, epauleD=[4, 14], brasG=[-10, 56, 0], coudeG=60)),
        (1, plus(GARDE_LAME, depl=[0, 30, -30], bassin=[4, 0, -14], torse=[2, 0, -10], tete=[0, 0, 22]))], 6)
    # Aux tentacules : ils se croisent devant lui, puis s'ouvrent d'un coup, et le poing part avec eux
    ajout("Contre tentacules", [
        (0, GARDE_TENTACULES),
        (.3, pose(depl=[0, -26, -176], bassin=[26, 0, -10], dos=[16, 0, 0], torse=[20, 0, -4], tete=[-34, 0, 14], poing=.6,
                  pasG=[96, 110, 68], planteG=[0, 20, 0], pasD=[100, -110, 80], planteD=[14, 34, 0], bras=[-74, -26, 30], coude=70, epaule=[20, 0])),
        (DEVIE, pose(depl=[0, 44, -104], bassin=[0, 0, -4], dos=[-6, 0, 0], torse=[-12, 0, 0], tete=[-2, 0, 4], poing=.1,
                     pasG=[100, 180, 68], planteG=[0, 20, 0], pasD=[104, -110, 88], planteD=[24, 34, 0], bras=[-88, 58, 0], coude=14, epaule=[4, 16])),
        (.68, pose(depl=[0, 50, -112], bassin=[-2, 0, -4], dos=[-8, 0, 0], torse=[-14, 0, 0], tete=[2, 0, 4], poing=.1,
                   pasG=[100, 184, 68], planteG=[0, 20, 0], pasD=[104, -110, 90], planteD=[26, 34, 0], bras=[-62, 88, 0], coude=8, epaule=[-10, 14])),
        (1, plus(GARDE_TENTACULES, depl=[0, 24, -26], bassin=[4, 0, 0], torse=[2, 0, 0]))], 6)
    return C


def installer(animations):
    """À appeler après animations_formes."""
    avant = animations.clips
    animations.clips = lambda: {**avant(), **clips()}
