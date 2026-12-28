"""Les gestes de la mue : sur le toit, entre la seconde phase et la dernière. À bout de forces, il se replie sur lui-même,
l'encre se referme, et il en sort dans sa dernière forme.

Le jeu les joue dans `src/cinematique/mue/`. Le reste de la scène vient des gestes du premier perso (`Flaque tentacules`,
`Tentacules poussent`, `Garde tentacules`, `Lame pousse`, `Garde lame`) : ici, seulement deux poses tenues, tirées des siennes.
Ses bras restent loin du corps : ce sont des tentacules, ils partent de l'épaule vers la main.

Même écriture que `animations_duel.py` : les places des mains sont à sa gauche,
devant lui, depuis le sol, en mètres.
"""
import animations
from animations import pose
from animations_duel import plus, vivant
from animations_formes import GARDE_TENTACULES

C = {}


def ajout(nom, duree, suite, boucle=False):
    C[nom] = (suite if callable(suite) else animations.cles(suite, boucle, duree)), duree, boucle, 0


def clips():
    # À bout : sa garde à tentacules, affaissée. La tête tombe, le dos se voûte, le souffle est lourd.
    las = plus(GARDE_TENTACULES, depl=[10, 0, -46], bassin=[5, 3, -6], dos=[10, 3, 0], torse=[10, 5, 4], tete=[30, -5, -4], bras=[-4, 30, 0])
    ajout("Mue vacille", 1.9, vivant(las, 3.0, brasD=[4, 0, 0]), True)

    # Il se replie, d'après « Flaque tentacules » mais sans hâte : il ouvre grand, puis tout son poids descend et ses deux
    # tentacules s'abattent de chaque côté. La pose qui le laisse là est la sienne.
    plonge = pose(depl=[0, 10, -230], bassin=[36], dos=[14], torse=[16], tete=[-46], poing=.3, pasG=[160, 90, 68], planteG=[0, 28, 0],
                  pasD=[160, -50, 68], planteD=[0, 34, 0], bras=[-42, 80, 0], coude=6, epaule=[6, 4])
    ouvert = pose(depl=[0, 0, -40], bassin=[-4], dos=[-6], torse=[-12], tete=[-6], poing=.2, pasG=[130, 60, 68], planteG=[0, 24, 0],
                  pasD=[130, -40, 68], planteD=[0, 30, 0], bras=[-30, 100, 0], coude=24, epaule=[-4, 18])
    ajout("Mue plie", 2.2, [(0, las), (.3, ouvert), (.4, plus(ouvert, torse=[-4], tete=[-6])), (.64, plonge), (.76, plus(plonge, depl=[0, 0, -26], bassin=[4], torse=[4])),
                            (1, plus(plonge, depl=[0, 0, -22], bassin=[4], torse=[4]))])

    bas = plus(plonge, depl=[0, 0, -30], bassin=[4], dos=[8], torse=[6], tete=[62])
    ajout("Mue couve", 4.8, [(0, plus(plonge, depl=[0, 0, -22], bassin=[4], torse=[4])), (.14, plus(bas, tete=[-18])), (.3, bas),
                             (.42, plus(bas, torse=[-5], tete=[-4], depl=[0, 0, 10])), (.55, bas), (.67, plus(bas, torse=[-6], tete=[-4], depl=[0, 0, 12])),
                             (.78, bas), (.87, plus(bas, torse=[-7], depl=[0, 0, 14])), (1, plus(bas, depl=[0, 0, -14], torse=[6]))])

    # Sorti du cocon, il se redresse : la tête roule d'une épaule à l'autre, la poitrine s'ouvre, puis il la regarde par en dessous.
    g = GARDE_TENTACULES
    roule_g = plus(g, depl=[14, 0, 20], bassin=[-4, 4, 6], torse=[-10, 6, 8], tete=[18, 20, 14], bras=[-4, 12, 0])
    haut = plus(g, depl=[0, -6, 66], bassin=[-14], dos=[-14], torse=[-24], tete=[2, -10, -6], bras=[6, 26, 0], coude=14, epaule=[-10, 12])
    toise = plus(g, depl=[-10, 4, 34], bassin=[-6, -3, -8], torse=[-6, -5, -10], tete=[44, -8, 0], bras=[-2, 8, 0])
    ajout("Mue dresse", 3.0, [(0, g), (.22, roule_g), (.5, haut), (.66, plus(haut, torse=[-4], tete=[-10, 14])), (.86, toise), (1, plus(g, depl=[0, 0, 8]))])
    return C
