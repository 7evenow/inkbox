"""Les gestes du boss pendant le final : il appelle les voitures, les lance d'un bras puis de l'autre, puis des deux, pare, et plie sous elles.

Le jeu les joue dans `src/cinematique/final/`. Tout part de sa garde à tentacules et y revient. Une voiture est lâchée à 0,6 du geste.
"""
import animations
from animations import pose
from animations_duel import plus
from animations_formes import GARDE_TENTACULES

C = {}


def ajout(nom, duree, suite):
    C[nom] = animations.cles(suite, False, duree), duree, False, 0


def clips():
    g = GARDE_TENTACULES
    # Il tire les voitures du sol : il se tasse, les bras bas et ouverts comme s'il empoignait, puis tout son corps les soulève.
    empoigne = plus(g, depl=[0, 0, -90], bassin=[12], dos=[8], torse=[10], tete=[18], bras=[-22, 26, 0], coude=16)
    tire = plus(g, depl=[0, -6, -30], bassin=[2], dos=[-4], torse=[-8], tete=[6], bras=[-72, 30, 0], coude=50, epaule=[6, 14])
    leve = plus(g, depl=[0, -10, 74], bassin=[-18], dos=[-14], torse=[-18], tete=[8], bras=[-128, 14, 0], coude=8, epaule=[4, 18])
    ajout("Final appelle", 3.2, [(0, g), (.22, empoigne), (.34, plus(empoigne, depl=[0, 0, -10], torse=[4])), (.56, tire), (.8, leve),
                                 (.9, plus(leve, depl=[0, 0, 8], torse=[-4])), (1, leve)])

    # D'un bras : il l'arme loin derrière lui, les épaules tournées, puis le fouette devant, et tout son poids suit.
    arme = plus(g, depl=[-14, -34, -6], bassin=[-10, 0, -26], dos=[-6, 0, -16], torse=[-12, 0, -30], tete=[20, 0, 58],
                brasD=[58, 34, 0], coudeD=44, brasG=[-58, 10, 0], coudeG=30, epauleD=[-10, 8])
    haut = plus(g, depl=[0, 0, 40], bassin=[-12, 0, -8], torse=[-14, 0, -6], tete=[16, 0, 12], brasD=[-150, 24, 0], coudeD=50, brasG=[-30, 20, 0])
    jete = plus(g, depl=[16, 56, -66], bassin=[18, 0, 24], dos=[10, 0, 16], torse=[16, 0, 30], tete=[-4, 0, -52],
                brasD=[-62, -2, 0], coudeD=-8, brasG=[36, 30, 0], coudeG=40, epauleD=[14, 6])
    suit = plus(jete, depl=[2, 8, -16], torse=[6, 0, 8], brasD=[34, -8, 0])
    lance = [(0, g), (.3, arme), (.4, plus(arme, depl=[0, -6, -6], torse=[-3, 0, -4])), (.52, haut), (.62, jete), (.76, suit), (1, g)]
    ajout("Final lance D", 1.5, lance)
    ajout("Final lance G", 1.5, [(u, animations.miroir(animations.complet(p))) for u, p in lance])

    # Des deux : haut par-dessus la tête, cambré à en tomber, puis il abat tout.
    cambre = plus(g, depl=[0, -30, 66], bassin=[-20], dos=[-18], torse=[-24], tete=[24], bras=[-168, 16, 0], coude=44, epaule=[0, 20])
    abat = plus(g, depl=[0, 40, -110], bassin=[26], dos=[18], torse=[22], tete=[-38], bras=[-56, 8, 0], coude=0, epaule=[14, 4])
    ajout("Final lance deux", 1.8, [(0, g), (.18, plus(g, depl=[0, 0, -40], bras=[10, 8, 0])), (.42, cambre), (.5, plus(cambre, depl=[0, -6, 6], torse=[-5])),
                                    (.62, abat), (.78, plus(abat, depl=[0, 0, -18], torse=[6])), (1, g)])

    # Il pare de sa lame : le bras devant le visage, le choc le repousse, il revient.
    pare = plus(g, depl=[0, -10, -20], torse=[-2, 0, 14], tete=[10, 0, -10], brasD=[-92, -28, 0], coudeD=92, brasG=[-30, 24, 0], coudeG=50)
    choc = plus(pare, depl=[0, -52, -34], bassin=[-12], torse=[-16, 0, -8], tete=[-12], brasD=[14, 8, 0])
    ajout("Final pare", 1.1, [(0, g), (.3, pare), (.45, choc), (.7, plus(choc, depl=[0, 8, -20], torse=[14], tete=[10])), (1, g)])

    # Elles lui tombent dessus : il lève les bras, plie, et tout l'écrase.
    voit = plus(g, depl=[0, -12, 10], torse=[-14], tete=[52], bras=[-130, 24, 0], coude=40)
    # À un genou, plié sous le poids, sa lame plantée devant lui : battu, mais il tient.
    genou = pose(g, depl=[0, 14, -300], bassin=[26, 0, 8], dos=[20], torse=[18, 0, 8], tete=[14], pasG=[110, 120, 68], planteG=[0, 16, 0],
                 pasD=[112, -150, 110], planteD=[52, 20, 0], brasD=[-48, 4, 0], coudeD=18, brasG=[-20, 34, 0], coudeG=30)
    bas = plus(genou, depl=[0, 0, -26], torse=[8], tete=[12])
    ajout("Final ecrase", 1.4, [(0, g), (.35, voit), (.6, plus(voit, torse=[-6])), (.82, bas), (1, genou)])
    # Puis il relève la tête, et la cherche des yeux.
    ajout("Final releve", 2.4, [(0, genou), (.25, plus(genou, torse=[4], tete=[6])), (.62, plus(genou, depl=[0, 0, 30], torse=[-8], tete=[-44])), (1, plus(genou, depl=[0, 0, 22], torse=[-6], tete=[-40]))])
    return C
