"""Les gestes de la mue : sur le toit, entre la seconde phase et la dernière. À bout de forces, il se replie sur lui-même,
l'encre se referme, et il en sort dans sa dernière forme.

Le jeu les joue dans `src/cinematique/mue/`. Même écriture que `animations_duel.py` : les places des mains sont à sa gauche,
devant lui, depuis le sol, en mètres.
"""
import animations
from animations import LIBRE, pose
from animations_duel import I, plus, vivant
from animations_rue import mains

C = {}


def ajout(nom, duree, suite, boucle=False):
    C[nom] = (suite if callable(suite) else animations.cles(suite, boucle, duree)), duree, boucle, 0


def clips():
    # À bout : voûté, une main sur les côtes, les jambes mal assurées, le souffle lourd.
    las = mains(pose(I, depl=[14, 10, -62], bassin=[10, 4, -10], dos=[14, 4, 4], torse=[14, 6, 8], tete=[12, -6, -6], epauleD=[6, -6], poing=.45,
                     pasG=[112, 60, 68], planteG=[0, 20, 0], pasD=[108, -90, 68], planteD=[0, 30, 0]),
                g=(-.04, .2, .86), d=(-.34, .1, .66))
    ajout("Mue vacille", 1.9, vivant(las, 3.0, brasD=[4, 0, 0]), True)

    # Il se replie : il se tient la tête, les genoux cèdent l'un après l'autre, puis il se roule autour de ses bras.
    tete_ = mains(pose(las, depl=[0, 10, -90], dos=[6], torse=[2], tete=[-14, 8, 10], poing=.15, epaule=[10, 14]), g=(.16, .2, 1.3), d=(-.16, .2, 1.3))
    tord = mains(pose(tete_, depl=[-10, 0, -130], bassin=[6, -6, 16], torse=[-12, -8, -18], tete=[-30, -10, -14]), g=(.2, .12, 1.22), d=(-.12, .2, 1.18))
    un_genou = mains(pose(LIBRE, depl=[0, 0, -268], bassin=[24, 0, 8], dos=[20], torse=[18, 0, 6], tete=[20], poing=.9, caleG=1, caleD=1,
                          pasG=[108, 120, 68], planteG=[0, 16, 0], pasD=[112, -160, 110], planteD=[52, 20, 0]),
                     g=(-.12, .3, .66), d=(.12, .32, .6))
    roule = mains(pose(un_genou, depl=[0, -55, -312], bassin=[16, 0, 0], dos=[24], torse=[24], tete=[30], epaule=[18, 8], poing=1,
                       pasG=[104, -110, 108], planteG=[50, 16, 0], pasD=[108, -170, 108]),
                  g=(-.2, .22, .56), d=(.2, .24, .5))
    ajout("Mue plie", 3.4, [(0, las), (.18, tete_), (.34, tord), (.56, un_genou), (.8, roule), (.9, plus(roule, torse=[-6, 0, 0], tete=[-10, 0, 0])), (1, roule)])
    ajout("Mue couve", 1.5, vivant(roule, 4.0), True)

    # Il éclate : un dernier tassement, puis tout le corps s'ouvre d'un coup, et il retombe ramassé comme une bête.
    tasse = plus(roule, depl=[0, 0, -18], torse=[8, 0, 0], tete=[8, 0, 0])
    ouvert = pose(LIBRE, depl=[0, 0, -40], bassin=[-14], dos=[-18], torse=[-24], tete=[-34], brasG=[28, 62, 30], brasD=[28, 62, 30], coude=24, poing=0, epaule=[-18, 14],
                  cuisseG=[-30, 14, 0], genouG=62, cuisseD=[-6, 12, 0], genouD=54, pied=[30])
    retombe = mains(pose(LIBRE, depl=[0, 30, -300], bassin=[30, 0, -14], dos=[22], torse=[18, 0, -10], tete=[-30, 0, 14], poing=0, caleG=1, caleD=1,
                         pasG=[140, 180, 68], planteG=[0, 24, 0], pasD=[140, -170, 90], planteD=[30, 40, 0]),
                    g=(.3, .5, .09), d=(-.52, -.12, .52))
    bete = plus(retombe, depl=[0, 0, 26], tete=[-6, 0, 0])
    ajout("Mue eclate", 2.2, [(0, tasse), (.08, tasse), (.2, ouvert), (.34, plus(ouvert, tete=[-6, 8, 0], torse=[-4, 0, 0])), (.56, retombe), (.7, plus(retombe, depl=[0, 0, -24])), (1, bete)])
    ajout("Mue bete", 2.2, vivant(bete, 2.6, brasD=[4, 0, 0]), True)

    # Il se redresse sans ses mains, les épaules d'abord, la tête en dernier. Ses bras pendent, ouverts : les armes y poussent.
    monte = mains(pose(I, depl=[0, 6, -110], bassin=[16], dos=[18], torse=[16], tete=[30], poing=0, pasG=[116, 90, 68], planteG=[0, 20, 0], pasD=[116, -100, 68], planteD=[0, 34, 0]),
                  g=(.4, .1, .6), d=(-.4, .1, .6))
    craque = mains(pose(monte, depl=[0, 0, -52], bassin=[6], dos=[6], torse=[-4], tete=[14, -22, 8], epaule=[-10, 16]), g=(.46, -.02, .74), d=(-.46, -.02, .74))
    maitre = mains(pose(monte, depl=[0, 0, -44], bassin=[6, 0, -14], dos=[8, 0, 4], torse=[8, 0, 8], tete=[14, 8, 6], epaule=[2, 10]), g=(.42, .16, .76), d=(-.44, -.02, .7))
    ajout("Mue dresse", 2.6, [(0, bete), (.34, monte), (.58, craque), (.72, craque), (1, maitre)])
    ajout("Mue maitre", 2.4, vivant(maitre, 1.8, brasD=[3, 0, 0]), True)
    return C
