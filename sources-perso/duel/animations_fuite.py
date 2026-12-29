"""Les gestes du boss pendant sa fuite : à genoux après le final, il rappelle son encre, se relève blessé, lui parle, et s'éparpille.

Le jeu les joue dans `src/cinematique/fuite/`. Chacun part de la pose où finit le précédent ; le premier, de celle où le final
le laisse (`Final releve`). Ses mains sont alors des mains : sa lame et son tentacule sont rentrés.
"""
import animations
import animations_final
from animations import pose
from animations_duel import plus, vivant

C = {}


def ajout(nom, duree, suite, boucle=False):
    C[nom] = (suite if callable(suite) else animations.cles(suite, boucle, duree)), duree, boucle, 0


def clips():
    # Là où le final le laisse : à un genou, la tête relevée vers elle.
    a_genoux = animations_final.clips()["Final releve"][0](1.0)
    pied_avant = dict(pasG=[110, 120, 68], planteG=[0, 16, 0])

    # Il baisse la tête, pose ses deux mains au sol, les ouvre grand, et ramène tout à lui : son encre vient avec.
    pose_au_sol = plus(a_genoux, depl=[0, 6, -30], torse=[16], dos=[6], tete=[52], brasG=[-24, -4, 0], coudeG=-10, brasD=[-8, 2, 0])
    ouvre = plus(a_genoux, depl=[0, -4, -8], torse=[-4], tete=[34], brasG=[6, 34, 0], coudeG=-6, brasD=[26, 40, 0])
    tire = plus(a_genoux, depl=[0, -10, 16], bassin=[-6], torse=[-18], dos=[-8], tete=[-8], brasG=[-44, 10, 0], coudeG=62,
                brasD=[-20, 30, 0], coudeD=70)
    serre = plus(tire, depl=[0, 0, -14], torse=[24], dos=[8], tete=[30], brasG=[-4, -14, 0], coudeG=24, brasD=[0, -14, 0], coudeD=20)
    ajout("Fuite appelle", 4.0, [(0, a_genoux), (.18, pose_au_sol), (.3, plus(pose_au_sol, torse=[3])), (.5, ouvre), (.76, tire),
                                 (.86, plus(tire, torse=[-3], tete=[-4])), (1, serre)])

    # Debout, et il le paie : il pousse sur son genou, ramène son pied, chancelle, et reste plié, la main sur les côtes.
    blesse = pose(depl=[14, 8, -92], bassin=[12, 7, -8], dos=[16, 6, 0], torse=[14, 8, 6], tete=[20, -10, 0], poing=.35, **pied_avant,
                  pasD=[104, -74, 68], planteD=[0, 30, 0], brasG=[-22, 4, 0], coudeG=112, epauleG=[10, -4], brasD=[-8, 14, 0], coudeD=18, epauleD=[0, -10])
    pousse = plus(serre, depl=[0, 24, 40], bassin=[14], torse=[10], tete=[6], brasG=[-30, 6, 0], coudeG=16, brasD=[10, 26, 0], coudeD=26)
    monte = pose(depl=[-18, 34, -168], bassin=[26, -4, 0], dos=[20], torse=[20, -6, 0], tete=[24], poing=.35, **pied_avant,
                 pasD=[108, -112, 172], planteD=[30, 26, 0], brasG=[-34, 10, 0], coudeG=60, brasD=[6, 34, 0], coudeD=30)
    chancelle = plus(blesse, depl=[-42, -14, 34], bassin=[-10, -12, 0], torse=[-16, -12, 0], tete=[-12, 14, 0], brasD=[-20, 36, 0], coudeD=10)
    ajout("Fuite releve", 3.2, [(0, serre), (.2, pousse), (.42, monte), (.66, chancelle), (.84, plus(blesse, depl=[10, 6, -18], torse=[8])), (1, blesse)])

    ajout("Fuite blesse", 2.2, vivant(blesse, 3.6, brasD=[3, 2, 0]), True)

    # Il relève la tête, se redresse autant qu'il peut pour le lui dire, et retombe.
    toise = plus(blesse, depl=[0, -4, 22], bassin=[-4], dos=[-8], torse=[-10, -4, 0], tete=[-32, 12, 4], brasD=[-4, 4, 0])
    ajout("Fuite parle", 4.4, [(0, blesse), (.2, plus(blesse, depl=[0, 0, -10], torse=[6])), (.45, toise), (.62, plus(toise, tete=[6])),
                               (.8, plus(toise, torse=[-3], tete=[-4])), (1, plus(blesse, tete=[-24, 8, 4]))])

    # Il se ramasse sur lui-même, puis tout s'ouvre d'un coup : la tête partie en arrière, les bras jetés.
    ramasse = plus(blesse, depl=[0, 4, -44], bassin=[8, -6, 8], torse=[14, -8, -4], dos=[6], tete=[24, 8, 0], brasG=[-10, -8, 0],
                   brasD=[-36, -24, 0], coudeD=96)
    ouvert = pose(depl=[4, -12, -40], bassin=[-16], dos=[-16], torse=[-24], tete=[-30], poing=0, **pied_avant,
                  pasD=[104, -74, 68], planteD=[0, 30, 0], bras=[14, 74, 0], coude=12, epaule=[-8, 16])
    ajout("Fuite eparpille", 2.2, [(0, plus(blesse, tete=[-24, 8, 4])), (.34, ramasse), (.44, plus(ramasse, depl=[0, 0, -10], torse=[4])),
                                   (.6, ouvert), (1, plus(ouvert, torse=[-4], tete=[-4], bras=[4, 4, 0]))])
    return C
