"""Ce que tout le monde sait faire dans la rue : ramasser un sac, le rendre, prendre un chat, le porter, et recevoir l'un ou l'autre. Tous les corps partagent ces gestes.

Les objets ne sont pas ici : le jeu les pose dans les mains (src/affichage/rue/portage.ts), aux moments écrits plus bas. Quand l'un change, l'autre change.
On dit où sont les mains, et les bras se calculent : voir `arme` et `gauche`, dans ennemis/animations_ennemis.py. À sa gauche, devant lui, vers le haut, depuis le sol.
"""
import math

import animations
from animations import DEBOUT, TAU, pose
from animations_ennemis import arme, gauche

C = {}
M = 948 / 1.70                                      # un mètre, en pixels du dessin

# Le sac, ou le chat, est par terre à cette distance devant lui.
DEVANT = .44 * M
# Rendre : l'objet passe d'une main à l'autre à cet instant, en secondes, entre deux personnes à .92 m. À garder d'accord avec `DONNE`, dans simulation/mouvements/donner.ts.
CHANGE = .86
TEND = .47 * M


def ajout(nom, duree, suite, boucle=False):
    """Les moments sont en secondes. Rien ne traîne : les mains tiennent vraiment quelque chose."""
    C[nom] = animations.cles([(t / duree, P) for t, P in suite], boucle, duree * 1e6), duree, boucle, 0


def plus(P, **r):
    return animations.ajoute(P, **pose(**r))


def mains(P, g=None, d=None):
    """Ses mains à ces deux endroits, en mètres."""
    if g:
        P = gauche(P, [v * M for v in g])
    if d:
        P = arme(P, [v * M for v in d], None)
    return P


def clips():
    le_sac()
    le_chat()
    return C


def le_sac():
    I = DEBOUT
    # Un genou plie, le buste suit, le bras s'allonge : c'est tout le corps qui descend, pas seulement le dos.
    descend = mains(pose(I, depl=[-6, 40, -120], bassin=[22, 0, 10], dos=[10, 0, 4], torse=[10, 0, 8], tete=[-8, 0, -6], pasG=[88, 130, 68], planteG=[0, 10, 0], pasD=[84, -90, 78], planteD=[16, 24, 0], brasG=[-30, 18, 0], coudeG=60, poing=.2),
                    d=(-.12, .46, .52))
    bas = mains(pose(descend, depl=[-8, 78, -262], bassin=[40, 0, 14], dos=[18, 0, 6], torse=[16, 0, 14], tete=[-26, 0, -12], pasG=[88, 150, 68], pasD=[84, -104, 108], planteD=[44, 14, 0], poingD=.1), g=(.17, .36, .58), d=(-.05, .44, .2))
    prend = pose(bas, poingD=.95)
    # Il se redresse en le tirant devant lui : la sangle est dans son poing, le sac pend dessous.
    tire = mains(pose(descend, depl=[-8, 44, -84], bassin=[12, 0, 0], dos=[4], torse=[2, 0, -6], tete=[4, 0, 6], poingD=.95, brasG=[-24, 16, 0], coudeG=56), d=(-.06, .4, 1.06))
    # La sangle passe par-dessus sa tête, qu'il baisse, et tombe sur son épaule droite. L'autre main pousse le sac sur sa hanche.
    passe = mains(pose(I, depl=[-12, 14, -44], bassin=[6, -2, 0], dos=[4, 0, 0], torse=[4, 4, 10], tete=[20, 10, 0], poingD=.95, pasG=[92, 70, 68], pasD=[80, -50, 72], planteD=[10, 14, 0]), g=(.27, .1, .96), d=(-.05, .22, 1.8))
    ajuste = mains(pose(I, depl=[-14, 4, -30], bassin=[2, -3, 4], dos=[2, 0, 0], torse=[2, 2, -6], tete=[4, -2, 6], poingD=.8, pasG=[96, 40, 68], pasD=[76, -24, 68]), g=(.29, -.04, .95), d=(-.09, .24, 1.3))
    ajout("Ramasse le sac", 1.05, [(0, I), (.16, descend), (.32, bas), (.38, prend), (.54, tire), (.7, passe), (.84, ajuste), (.92, plus(ajuste, depl=[0, 0, 6], brasD=[4, 0, 0])), (1.05, I)])

    # En pleine course, il n'y a que le haut du corps : ses jambes continuent.
    cueille = mains(pose(depl=[0, 0, 0], bassin=[10, 0, 0], dos=[26, -6, -10], torse=[30, -8, -14], tete=[-30, 4, 10], poing=.2, brasG=[40, 24, 0], coudeG=50), d=(-.3, .3, .55))
    leve = mains(pose(bassin=[8], dos=[2], torse=[2, 6, 8], tete=[14, 8, 0], poingD=.95, brasG=[20, 20, 0], coudeG=70), d=(-.06, .2, 1.78))
    pose_ = mains(pose(bassin=[8], dos=[5], torse=[6], tete=[-6], poingD=.7, brasG=[10, 18, 0], coudeG=80), d=(-.09, .25, 1.3))
    ajout("Cueille", .62, [(0, cueille), (.08, pose(cueille, poingD=.95)), (.3, leve), (.48, pose_), (.62, pose_)])

    # Rendre. La main droite attrape la sangle sur sa poitrine, elle repasse par-dessus sa tête, et il tend le sac à deux mains.
    vers = dict(pasG=[90, 84, 68], pasD=[80, -40, 70], planteD=[8, 14, 0])
    saisit = mains(pose(I, depl=[-12, 6, -30], torse=[4, 0, 6], tete=[8, 0, 8], poing=.8, **vers), g=(.29, -.03, .95), d=(-.08, .24, 1.28))
    ote = mains(pose(I, depl=[-10, 14, -42], bassin=[4, 0, 0], dos=[4], torse=[4, 4, 8], tete=[20, 10, 0], poing=.9, **vers), g=(.24, .2, .98), d=(-.04, .24, 1.8))
    devant = mains(pose(I, depl=[-8, 24, -34], bassin=[6], dos=[4], torse=[4], tete=[6], poing=.5, **vers), g=(.13, .32, .98), d=(-.13, .32, 1.02))
    tend = mains(pose(I, depl=[-6, 50, -46], bassin=[12], dos=[6], torse=[8], tete=[-8], poing=.45, **vers), g=(.13, .49, 1.04), d=(-.13, .49, 1.04))
    lache = mains(pose(tend, poing=0, tete=[-10, 0, 0]), g=(.2, .45, 1.0), d=(-.2, .45, 1.0))
    salue = pose(I, depl=[-14, 6, -20], bassin=[2], torse=[6], tete=[14], pasG=[94, 50, 68], pasD=[76, -20, 68])
    ajout("Rend le sac", 1.6, [(0, I), (.14, saisit), (.34, ote), (.54, devant), (.74, tend), (CHANGE, plus(tend, depl=[0, 6, -4])), (1.02, lache), (1.24, salue), (1.6, I)])

    # Recevoir. Les mains jointes, puis tendues ; il serre le sac contre lui, s'incline, et fait signe.
    J = pose(I, dos=[-2], torse=[-2])
    espere = mains(pose(J, depl=[-10, 6, -18], bassin=[2], dos=[4], torse=[4], tete=[-8, 0, 0], poing=.6, epaule=[8, 14]), g=(.03, .24, 1.2), d=(-.03, .25, 1.18))
    recoit = mains(pose(J, depl=[-8, 44, -38], bassin=[10], dos=[6], torse=[6], tete=[0], poing=.1, **vers), g=(.16, .47, .98), d=(-.16, .47, .98))
    a_lui = mains(pose(recoit, depl=[-8, 26, -30], bassin=[4], poing=.6), g=(.15, .32, 1.04), d=(-.15, .32, 1.04))
    serre = mains(pose(J, depl=[-12, 0, -22], bassin=[0], dos=[6], torse=[8, 4, 8], tete=[20, 8, 0], poing=.5, epaule=[14, 14], pasG=[90, 40, 68]), g=(-.1, .33, 1.1), d=(.1, .35, 1.16))
    salut = mains(pose(serre, depl=[-6, -40, -24], bassin=[15], dos=[9], torse=[8], tete=[12], pas=[74, 0, 68]), g=(-.1, .4, 1.0), d=(.1, .42, 1.06))
    signe = mains(pose(serre, dos=[-2], torse=[-3, 0, 0], tete=[-6, 4, 4], brasD=[-120, 24, 0], coudeD=60, poingD=0, epauleD=[0, 14]), g=(-.08, .33, 1.08))
    ajout("Recoit le sac", 4.6, [(0, espere), (.34, plus(espere, depl=[0, 0, -4], tete=[4, 0, 0])), (.7, recoit), (CHANGE, plus(recoit, depl=[0, 4, -4]) | dict(poingG=[.4], poingD=[.4])), (1.12, a_lui), (1.45, serre), (1.7, plus(serre, torse=[2, -4, -6], depl=[8, 0, -6])), (1.95, plus(serre, torse=[0, 2, 4])),
                                 (2.3, salut), (2.6, plus(salut, bassin=[4, 0, 0])), (3.0, signe), (3.15, plus(signe, brasD=[0, 16, 0], tete=[0, 5, 0])), (3.3, plus(signe, brasD=[0, -10, 0])), (3.45, plus(signe, brasD=[0, 16, 0], tete=[0, 5, 0])), (3.6, plus(signe, brasD=[0, -10, 0])), (3.8, signe),
                                 (4.15, mains(pose(I, tete=[14, 6, 0], poing=.8), g=(.27, .1, 1.0), d=(-.05, .24, 1.55))), (4.6, I)])
    # Le voleur le serre sous son bras gauche, et court avec.
    sous_le_bras = mains(pose(I, brasG=[14, 40, 0], coudeG=80, poingG=.7, epauleG=[4, 10]), g=(.17, .25, 1.0))
    ajout("Serre un sac", 1, [(0, sous_le_bras), (1, sous_le_bras)])


def le_chat():
    I = DEBOUT
    # Contre son épaule gauche, comme on porte un bébé : le chat regarde derrière lui. L'avant-bras dessous, l'autre main sur son dos.
    dessous, dos = (.06, .24, .98), (.1, .32, 1.17)
    porte = mains(pose(I, dos=[-3], torse=[-4, -2, 4], tete=[4, 5, 8], poingG=.35, poingD=.2, epaule=[6, 8]), g=dessous, d=dos)
    ajout("Porte le chat", 2.6, [(0, porte), (.65, plus(porte, brasD=[2, 0, 0], torse=[1, 0, 0])), (1.3, mains(porte, d=(.1, .31, 1.25))), (1.95, mains(porte, d=(.1, .32, 1.12)))], True)

    approche = mains(pose(I, depl=[-4, 20, -110], bassin=[18], dos=[8], torse=[8], tete=[2], pasG=[86, 60, 68], pasD=[84, -80, 78], planteD=[18, 16, 0], poing=.1), g=(.16, .38, .62), d=(-.12, .46, .5))
    tend = mains(pose(approche, depl=[-4, 34, -330], bassin=[30], dos=[14], torse=[10], tete=[-14, 6, 0], pasG=[92, 104, 68], pasD=[88, -96, 116], planteD=[52, 10, 0]), g=(.17, .36, .46), d=(-.02, .42, .36))
    prend = mains(pose(tend, depl=[-4, 40, -350], poing=.3), g=(.13, .44, .16), d=(-.13, .44, .16))
    leve = mains(pose(approche, depl=[-8, 20, -110], bassin=[10], dos=[4], torse=[2], tete=[8], poing=.35), g=(.13, .36, .84), d=(-.11, .37, .86))
    contre = mains(pose(I, depl=[-12, 6, -26], dos=[-2], torse=[-3, 0, 2], tete=[8, 5, 10], poing=.35), g=(.1, .27, 1.0), d=(.04, .33, 1.1))
    ajout("Prend le chat", 1.5, [(0, I), (.2, approche), (.42, tend), (.52, plus(tend, brasD=[4, 0, 0])), (.7, prend), (.82, plus(prend, depl=[0, 0, 8])), (1.06, leve), (1.28, contre), (1.5, porte)])

    vers = dict(pasG=[90, 84, 68], pasD=[80, -40, 70], planteD=[8, 14, 0])
    devant = mains(pose(I, depl=[-8, 20, -30], bassin=[4], dos=[2], torse=[2], tete=[6], poing=.35, **vers), g=(.12, .32, 1.02), d=(-.12, .32, 1.02))
    donne = mains(pose(I, depl=[-6, 50, -44], bassin=[12], dos=[6], torse=[8], tete=[-6], poing=.35, **vers), g=(.12, .48, 1.04), d=(-.12, .48, 1.04))
    lache = mains(pose(donne, poing=0), g=(.2, .44, .98), d=(-.2, .44, .98))
    caresse = mains(pose(I, depl=[-10, 30, -30], bassin=[6], dos=[4], torse=[4, 0, 10], tete=[4, 6, 0], poing=.2, brasG=[6, 12, 0], coudeG=24, pasG=[94, 60, 68], pasD=[78, -24, 68]), d=(-.08, .54, 1.3))
    ajout("Rend le chat", 2.1, [(0, porte), (.24, devant), (.7, donne), (CHANGE, plus(donne, depl=[0, 6, -4])), (1.02, lache), (1.34, caresse), (1.5, plus(caresse, brasD=[8, 0, 0])), (1.66, caresse), (2.1, I)])

    J = pose(I, dos=[-2], torse=[-2])
    tend_les_bras = mains(pose(J, depl=[-8, 36, -34], bassin=[8], dos=[4], torse=[4], tete=[-2, 0, 0], poing=.05, epaule=[8, 6], **vers), g=(.2, .45, 1.06), d=(-.2, .45, 1.06))
    recoit = mains(pose(tend_les_bras, depl=[-8, 46, -40], poing=.3), g=(.14, .44, 1.0), d=(-.14, .44, 1.0))
    a_lui = mains(pose(J, depl=[-8, 20, -28], tete=[8, 4, 0], poing=.35, pasG=[90, 60, 68], pasD=[80, -20, 68]), g=(.1, .3, 1.05), d=(-.04, .33, 1.1))
    calin = plus(porte, tete=[14, 12, 14], torse=[3, -5, -4], depl=[10, 0, -8])
    ajout("Recoit le chat", 5, [(0, tend_les_bras), (.4, plus(tend_les_bras, depl=[0, 0, 8], tete=[-4, 0, 0])), (.72, recoit), (CHANGE, recoit), (1.16, a_lui), (1.5, calin), (2.1, plus(calin, depl=[-22, 0, 0], torse=[0, 8, 6], tete=[0, -3, 0])), (2.7, calin), (3.3, plus(calin, depl=[-22, 0, 0], torse=[0, 8, 6], tete=[0, -3, 0])),
                                (3.7, plus(porte, tete=[-8, -4, -8])), (3.95, plus(porte, tete=[10, -4, -8], dos=[4], torse=[6])), (4.3, plus(porte, tete=[-6, -4, -8])), (5, porte)])


if __name__ == "__main__":
    clips()
