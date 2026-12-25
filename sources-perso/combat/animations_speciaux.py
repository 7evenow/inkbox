"""Les coups spéciaux : il traverse tout le groupe, d'un ennemi à l'autre.

Le jeu le porte de l'un à l'autre. Aux poings et à la lame, on ne le voit qu'au moment où il frappe : c'est cette pose-là qui compte.
Une ligne claire par coup, jamais deux fois la même. Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Où chacun touche, de 0 à 1. À garder d'accord avec coups-speciaux.ts.
IMPACT = {"Trait poing": .3, "Trait coude": .3, "Trait pied": .3, "Trait crochet": .3, "Trait final": .26, "Elan droit": .4, "Elan gauche": .4, "Elan final": .34, "Lame trait": .36}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=12):
        fn = cles(suite, False, duree, False)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    def trait(nom, arme, frappe, suit, fin=GARDE):
        """Il est déjà armé quand il reprend corps ; le coup passe, et l'emporte un peu plus loin."""
        ajout(nom, .44, [(0, arme), (.18, arme), (.3, frappe), (.46, plus(frappe, **suit)), (1, fin)])

    # Le poing droit, tout le corps derrière : une seule ligne, du talon arrière jusqu'aux phalanges
    trait("Trait poing",
          pose(depl=[0, 30, -170], bassin=[26, 0, -44], dos=[8, 0, -8], torse=[10, 0, -26], tete=[-30, 0, 70], poing=1, pasG=[80, 210, 68], pasD=[90, -190, 110], planteD=[48, 20, 0], brasD=[36, 34, 0], coudeD=118, epauleD=[-24, 8], brasG=[-96, 4, 0], coudeG=20),
          pose(depl=[0, 170, -190], bassin=[34, 0, 34], dos=[8, 0, 10], torse=[10, 0, 30], tete=[-40, 0, -66], poing=1, pasG=[80, 330, 68], planteG=[0, 8, 0], pasD=[84, -210, 122], planteD=[58, 14, 0], brasD=[-140, 0, 66], coudeD=2, epauleD=[34, 8], brasG=[46, 34, 0], coudeG=84, epauleG=[-18, 6]),
          dict(depl=[0, 24, -12], bassin=[3, 0, 8], torse=[2, 0, 6], tete=[-2, 0, -12]))
    # Le coude gauche, tout bas, en se vissant : il passe sous la garde
    trait("Trait coude",
          pose(depl=[0, 20, -210], bassin=[26, 0, 40], dos=[8, 0, 8], torse=[12, 0, 26], tete=[-28, 0, -60], poing=1, pasG=[110, 90, 68], pasD=[110, -130, 80], planteD=[16, 30, 0], brasG=[-40, 70, 0], coudeG=130, brasD=[-60, 10, 0], coudeD=110),
          pose(depl=[-10, 110, -236], bassin=[28, 6, -56], dos=[8, 4, -12], torse=[10, 6, -34], tete=[-32, -6, 92], poing=1, pasG=[150, 200, 68], planteG=[0, 30, 0], pasD=[130, -160, 84], planteD=[24, 50, 0], brasG=[-108, 62, 0], coudeG=142, epauleG=[24, 14], brasD=[30, 52, 0], coudeD=90, epauleD=[-20, 6]),
          dict(depl=[-6, 18, -8], bassin=[2, 0, -16], torse=[0, 0, -12], tete=[0, 0, 24]))
    # La jambe droite, haute et droite, le corps couché de l'autre côté : une diagonale
    trait("Trait pied",
          pose(caleD=0, depl=[0, 0, -90], bassin=[4, 10, 26], dos=[6], torse=[12, 0, 6], tete=[-14, 0, -24], poing=1, pasG=[30, 40, 68], planteG=[0, 40, 0], cuisseD=[-96, 26, 0], genouD=124, piedD=[10], brasG=[-50, 40, 0], coudeG=90, brasD=[20, 40, 0], coudeD=80),
          pose(caleD=0, depl=[20, 60, -70], bassin=[-34, 26, 44], dos=[0, 8, 0], torse=[8, 10, -8], tete=[26, -14, -28], poing=1, pasG=[20, 60, 74], planteG=[6, 80, 0], cuisseD=[-78, 26, 0], genouD=2, piedD=[-6], brasG=[-30, 74, 0], coudeG=50, brasD=[36, 60, 0], coudeD=14, epauleD=[-14, 6]),
          dict(depl=[4, 14, 4], bassin=[-4, 4, 14], tete=[0, 0, -10], cuisseD=[-6, 4, 0]))
    # Le crochet du gauche qui remonte : il s'accroupit d'un côté et ressort de l'autre, le poing au-dessus de l'épaule
    trait("Trait crochet",
          pose(depl=[40, 20, -250], bassin=[30, 14, 34], dos=[8, 6, 6], torse=[14, 10, 24], tete=[-34, -14, -52], poing=1, pasG=[150, 60, 68], pasD=[120, -110, 78], planteD=[14, 24, 0], brasG=[24, 40, 0], coudeG=70, epauleG=[-20, -8], brasD=[-60, 10, 0], coudeD=116),
          pose(depl=[-40, 110, -90], bassin=[2, -14, -40], dos=[-6, -8, -10], torse=[-10, -12, -30], tete=[0, 16, 76], poing=1, pasG=[120, 40, 110], planteG=[50, -20, 0], pasD=[110, 170, 68], planteD=[0, -20, 0], brasG=[-124, 10, -30], coudeG=74, epauleG=[24, 26], brasD=[34, 44, 0], coudeD=96, epauleD=[-20, 0]),
          dict(depl=[-10, 14, 20], bassin=[-4, 0, -12], torse=[-6, 0, -10], tete=[2, 0, 20], brasG=[-26, 0, 0]))

    # Le dernier : les deux poings ensemble, lancé si bas que ses genoux frôlent le sol. Il glisse encore, les bras tendus, pendant qu'ils partent tous
    arme = pose(depl=[0, 40, -220], bassin=[36], dos=[14], torse=[18], tete=[-50], poing=1, pasG=[90, 200, 68], pasD=[90, -200, 120], planteD=[54, 14, 0], bras=[44, 26, 0], coude=126, epaule=[-26, 10])
    double = pose(depl=[0, 190, -246], bassin=[44], dos=[4], torse=[4], tete=[-48], poing=1, pasG=[110, 330, 68], planteG=[0, 10, 0], pasD=[104, -230, 126], planteD=[62, 14, 0], brasG=[-142, -4, 0], brasD=[-142, -4, 0], coude=2, epaule=[36, 10])
    ajout("Trait final", .86, [
        (0, arme), (.15, arme), (.26, double),
        (.36, plus(double, depl=[0, 30, -14], bassin=[4, 0, 0], tete=[-4, 0, 0])),
        (.56, plus(double, depl=[0, 24, 0], torse=[-4, 0, 0], bras=[14, 14, 0], coude=12)),
        (1, plus(GARDE, depl=[0, 140, 0], pasG=[0, 140, 0], pasD=[0, 140, 0]))], 14)

    # Aux tentacules : un bras l'arrache vers l'avant, il vole couché derrière lui, et l'autre bras fauche au passage. Puis l'inverse
    def elan(nom, a, b, s):
        """a : le bras qui le tire. b : celui qui frappe. s : +1 si b est le droit."""
        vole = pose(LIBRE, depl=[0, 30, 40], bassin=[54, 0, -14 * s], dos=[-8], torse=[-10, 0, -16 * s], tete=[-40, 0, 24 * s], poing=.3, **{f"bras{a}": [-160, 4, 0], f"coude{a}": 6, f"epaule{a}": [12, 22], f"bras{b}": [50, 50, 0], f"coude{b}": 16, f"epaule{b}": [-18, 6],
                    f"cuisse{a}": [10, 8, 0], f"genou{a}": 30, f"cuisse{b}": [-20, 10, 0], f"genou{b}": 80}, pied=[44])
        fauche = pose(LIBRE, depl=[0, 40, 60], bassin=[12, 14 * s, 44 * s], dos=[2, 0, 8 * s], torse=[2, 8 * s, 30 * s], tete=[-20, -10 * s, -70 * s], poing=.4, **{f"bras{b}": [-104, 24, 0], f"coude{b}": 6, f"epaule{b}": [28, 8], f"bras{a}": [40, 66, 0], f"coude{a}": 20,
                      f"cuisse{a}": [-86, 14, 0], f"genou{a}": 100, f"cuisse{b}": [16, 12, 0], f"genou{b}": 60}, pied=[34])
        ajout(nom, .5, [
            (0, plus(vole, bassin=[-24, 0, 0], tete=[10, 0, 0])), (.2, vole), (.4, fauche),
            (.54, plus(fauche, bassin=[-4, 0, 22 * s], torse=[0, 0, 14 * s], tete=[2, 0, -30 * s], **{f"bras{b}": [6, -30, 0]})),
            (1, GARDE_TENTACULES)])
    elan("Elan droit", "G", "D", 1)
    elan("Elan gauche", "D", "G", -1)

    # Le dernier : tout en haut de l'arc, grand ouvert, puis il abat les deux en retombant
    haut = pose(LIBRE, depl=[0, 0, 80], bassin=[-16], dos=[-14], torse=[-22], tete=[22], poing=.4, bras=[-186, 26, 0], coude=10, epaule=[-6, 28], cuisseG=[-30, 12, 0], genouG=96, cuisseD=[20, 12, 0], genouD=92, pied=[44])
    abat = pose(depl=[0, 40, -226], bassin=[40], dos=[16], torse=[20], tete=[-56], poing=.6, pasG=[130, 200, 68], planteG=[0, 20, 0], pasD=[130, -140, 96], planteD=[36, 30, 0], bras=[-128, 16, 0], coude=4, epaule=[26, -4])
    ajout("Elan final", .94, [
        (0, plus(haut, bassin=[40, 0, 0], bras=[40, 0, 0])), (.2, haut), (.28, plus(haut, torse=[-4, 0, 0])), (.34, abat),
        (.42, plus(abat, depl=[0, 8, -26], bassin=[5, 0, 0], bras=[14, 6, 0])),
        (.62, plus(abat, depl=[0, 6, -8], bassin=[-2, 0, 0], tete=[-4, 0, 0], bras=[12, 12, 0])),
        (1, GARDE_TENTACULES)], 14)

    # La lame : ramassé sur elle, contre sa hanche gauche. Puis il est de l'autre côté, un genou presque à terre, le bras grand ouvert : le trait est derrière lui
    range_ = pose(depl=[0, -10, -216], bassin=[34, 0, 40], dos=[12, 0, 8], torse=[16, 0, 26], tete=[-44, 0, -70], poing=1, pasG=[90, -150, 90], planteG=[30, 24, 0], pasD=[96, 180, 68], planteD=[0, -14, 0], brasD=[-56, -44, 0], coudeD=60, epauleD=[16, 0], brasG=[10, 34, 0], coudeG=100)
    passe = pose(depl=[0, 60, -236], bassin=[30, 0, -40], dos=[8, 0, -8], torse=[8, 0, -30], tete=[-36, 0, 66], poing=1, pasG=[110, -210, 116], planteG=[54, 20, 0], pasD=[110, 230, 68], planteD=[0, -24, 0], brasD=[-20, 92, 0], coudeD=4, epauleD=[-16, 10], brasG=[-50, 30, 0], coudeG=84)
    ajout("Lame trait", 1, [
        (0, plus(range_, depl=[0, 0, 60], bassin=[-14, 0, -14])), (.12, range_), (.2, plus(range_, depl=[0, 20, -14], bassin=[6, 0, 4])),
        (.36, passe),
        (.46, plus(passe, depl=[0, 20, -14], torse=[2, 0, -6], brasD=[14, 0, 0])),
        # il se redresse déjà quand ils s'ouvrent
        (.62, plus(passe, depl=[0, 10, 24], bassin=[-6, 0, 6], brasD=[24, -10, 0])),
        (1, plus(GARDE_LAME, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], 14)
    return C


def installer(animations):
    """À appeler après celles des formes : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
