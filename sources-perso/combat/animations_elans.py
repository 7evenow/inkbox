"""Les coups qui partent d'un mouvement de parkour : en chute, depuis un mur, en glissade, en course d'encre.

En chute, le jeu tient la pose du plongeon (à .23) tant qu'il tombe, puis lâche le coup au dernier instant. Mêmes poses clés que animations_coups.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Où chacun touche, de 0 à 1. À garder d'accord avec coups-elances.ts.
IMPACT = {"Chute poing": .42, "Chute lame": .42, "Chute massue": .42, "Mur pied": .42, "Glisse fauche": .4, "Encre belier": .38}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=10):
        fn = cles(suite, False, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    # Le poing : cambré, il l'arme loin au-dessus de son épaule, l'autre main montre où il tombe. Puis un genou et un poing dans le sol
    vole = pose(LIBRE, depl=[0, 0, 60], bassin=[6, 0, -14], dos=[-6], torse=[-10, 0, -12], tete=[8, 0, 20], poing=1, brasD=[-70, 50, 0], coudeD=80, brasG=[-60, 50, 0], coudeG=60,
                cuisseG=[-70, 8, 0], genouG=84, piedG=[20], cuisseD=[-30, 10, 0], genouD=96, piedD=[36])
    arme = pose(LIBRE, depl=[0, 20, 110], bassin=[28, 0, -30], dos=[-12, 0, -8], torse=[-20, 0, -30], tete=[4, 0, 60], poing=1, brasD=[-164, 40, 0], coudeD=92, epauleD=[-20, 24], brasG=[-74, 6, 0], coudeG=10, epauleG=[24, 0], poingG=-.2,
                cuisseG=[-84, 8, 0], genouG=104, piedG=[24], cuisseD=[14, 8, 0], genouD=88, piedD=[46])
    sol = pose(depl=[0, 40, -262], bassin=[34, 0, 18], dos=[16, 0, 6], torse=[22, 0, 16], tete=[-30, 0, -34], poing=1, pasG=[112, 210, 68], planteG=[0, 10, 0], pasD=[104, -200, 116], planteD=[54, 20, 0],
               brasD=[-82, 0, 0], coudeD=4, epauleD=[20, -14], brasG=[44, 62, 0], coudeG=20, epauleG=[-14, 8])
    ajout("Chute poing", .9, [
        (0, vole),
        (.12, plus(arme, depl=[0, -10, -10], bassin=[-14, 0, 6], brasD=[14, 0, 0], brasG=[-20, 10, 0], coudeG=20)),
        (.23, arme),
        (.36, plus(arme, bassin=[14, 0, 4], torse=[-4, 0, -6], brasD=[-8, 0, 0], cuisseD=[8, 0, 0])),
        (.42, sol),
        (.48, plus(sol, depl=[0, 8, -26], bassin=[6, 0, 2], torse=[5, 0, 2], tete=[-6, 0, 0], brasD=[4, 0, 0], brasG=[12, 6, 0])),
        (.64, plus(sol, depl=[0, 4, -14], bassin=[3, 0, 0], torse=[2, 0, 0], tete=[-12, 0, 0], brasG=[6, 2, 0])),
        (.8, plus(sol, depl=[0, 0, 96], bassin=[-12, 0, -14], dos=[-4, 0, -4], torse=[-8, 0, -16], tete=[12, 0, 34], brasD=[36, 14, 0], coudeD=60, epauleD=[-14, 12], brasG=[-50, -20, 0], coudeG=50, pasD=[-10, 40, -30])),
        (1, GARDE)], 12)

    # La lame : levée des deux mains, puis pointée sous lui. Il descend tout droit derrière elle, et l'enfonce
    haut = pose(LIBRE, depl=[0, 0, 90], bassin=[-8], dos=[-10], torse=[-14], tete=[18], poing=1, brasD=[-168, -4, 0], coudeD=24, epauleD=[0, 26], brasG=[-158, -14, 0], coudeG=40, epauleG=[4, 22],
                cuisseG=[-40, 8, 0], genouG=90, cuisseD=[-10, 8, 0], genouD=96, pied=[40])
    pointe = pose(LIBRE, depl=[0, 0, 130], bassin=[10], dos=[8], torse=[12], tete=[14], poing=1, brasD=[-46, -10, 0], coudeD=4, epauleD=[18, -10], brasG=[-54, -26, 0], coudeG=24, epauleG=[20, -8],
                  cuisseG=[-88, 16, 0], genouG=128, piedG=[30], cuisseD=[-66, 18, 0], genouD=130, piedD=[36])
    plantee = pose(depl=[0, 0, -236], bassin=[26], dos=[14], torse=[18], tete=[-40], poing=1, pasG=[124, 190, 68], planteG=[0, 18, 0], pasD=[116, -150, 110], planteD=[50, 24, 0],
                   brasD=[-92, -8, 0], coudeD=16, epauleD=[18, -4], brasG=[-96, -24, 0], coudeG=34, epauleG=[18, -4])
    ajout("Chute lame", .94, [
        (0, plus(vole, brasD=[-30, 0, 0])),
        (.12, haut),
        (.23, pointe),
        (.36, plus(pointe, depl=[0, 0, 20], tete=[8, 0, 0], cuisse=[-6, 0, 0], brasD=[4, 0, 0], brasG=[4, 0, 0])),
        (.42, plantee),
        (.48, plus(plantee, depl=[0, 10, -40], bassin=[6, 0, 0], torse=[6, 0, 0], tete=[-8, 0, 0], coudeD=10, coudeG=10)),
        (.66, plus(plantee, depl=[0, 6, -26], bassin=[3, 0, 0], torse=[3, 0, 0], tete=[-4, 0, 0], coude=6)),
        (.8, plus(plantee, depl=[0, -30, 70], bassin=[-10, 0, -20], torse=[-8, 0, -12], tete=[14, 0, 28], brasD=[46, 30, 0], coudeD=10, brasG=[50, 40, 0], coudeG=30)),
        (1, GARDE_LAME)], 12)

    # Les tentacules : grand ouvert, tout son corps en arc sous eux, puis plié en deux. Il les abat, il ne tombe pas avec
    arc = pose(LIBRE, depl=[0, -20, 120], bassin=[-22], dos=[-18], torse=[-26], tete=[30], poing=.4, bras=[-190, 18, 0], coude=8, epaule=[-6, 28], cuisseG=[34, 14, 0], genouG=84, cuisseD=[24, 14, 0], genouD=100, pied=[48])
    abat = pose(depl=[0, -30, -250], bassin=[52], dos=[18], torse=[22], tete=[-70], poing=.6, pasG=[150, 90, 68], planteG=[0, 26, 0], pasD=[150, -40, 68], planteD=[0, 34, 0], bras=[-124, 14, 0], coude=4, epaule=[24, -6])
    ajout("Chute massue", .96, [
        (0, plus(vole, bras=[-30, 0, 0])),
        (.12, plus(arc, bassin=[8, 0, 0], torse=[8, 0, 0], bras=[40, 14, 0], coude=16)),
        (.23, arc),
        (.35, plus(arc, bassin=[10, 0, 0], torse=[-4, 0, 0], tete=[-4, 0, 0], cuisse=[6, 0, 0])),
        (.42, abat),
        (.48, plus(abat, depl=[0, 6, -34], bassin=[5, 0, 0], torse=[4, 0, 0], tete=[-6, 0, 0], bras=[14, 6, 0])),
        (.64, plus(abat, depl=[0, 4, -18], bassin=[2, 0, 0], tete=[-6, 0, 0], bras=[10, 10, 0])),
        (.8, plus(abat, depl=[0, 14, 70], bassin=[-20, 0, 0], torse=[-8, 0, 0], tete=[26, 0, 0], bras=[70, 26, 0], coude=14)),
        (1, GARDE_TENTACULES)], 12)

    # Depuis un mur : ramassé contre lui, puis tout s'ouvre d'un coup. Une jambe tendue comme une lance, l'autre repliée dessous
    ramasse = pose(LIBRE, depl=[0, -40, 40], bassin=[20, 0, -20], dos=[18], torse=[22, 0, -12], tete=[-24, 0, 26], poing=1, brasG=[-60, 30, 0], coudeG=96, brasD=[30, 40, 0], coudeD=80, cuisseG=[-110, 8, 0], genouG=126, piedG=[20], cuisseD=[-90, 10, 0], genouD=132, piedD=[20])
    lance = pose(LIBRE, depl=[0, 40, 120], bassin=[-40, -10, 20], dos=[-2, 0, 0], torse=[10, 0, -10], tete=[26, 6, -10], poing=1, brasG=[-40, 40, 0], coudeG=74, epauleG=[10, 4], brasD=[56, 46, 0], coudeD=12, epauleD=[-16, 6],
                 cuisseD=[-44, 0, 0], genouD=2, piedD=[-14], cuisseG=[-88, 20, 0], genouG=134, piedG=[30])
    ajout("Mur pied", .8, [
        (0, ramasse),
        (.13, plus(ramasse, depl=[0, 30, 20], bassin=[14, 0, 0], brasG=[-50, 0, 0], coudeG=-50, cuisseD=[80, 0, 0], genouD=-70, cuisseG=[40, 0, 0])),
        (.27, plus(lance, bassin=[18, 0, -20], cuisseD=[-44, 0, 0], genouD=84, piedD=[10], brasD=[-20, 0, 0])),
        (.36, plus(lance, depl=[0, -10, 0], cuisseD=[-2, 0, 0], genouD=8)),
        (.42, lance),
        (.52, plus(lance, depl=[0, 30, -20], bassin=[-4, 0, 6], brasD=[10, 8, 0], genouD=4)),
        (.66, pose(depl=[0, 40, -230], bassin=[26, 0, 14], dos=[10], torse=[12, 0, 8], tete=[-40, 0, -20], poing=1, pasD=[90, 200, 68], planteD=[0, 10, 0], pasG=[100, -150, 104], planteG=[40, 20, 0], brasG=[-30, 56, 0], coudeG=40, brasD=[30, 50, 0], coudeD=30)),
        (1, GARDE)], 14)

    # En glissade : assis sur un talon, une main au sol, l'autre jambe fait le tour par devant, tendue, au ras du sol. Un demi-tour, pas plus
    bas = dict(depl=[0, 20, -306], dos=[14], poing=.6)
    part = pose(LIBRE, **bas, bassin=[-46, 0, -56], torse=[18, 0, -20], tete=[24, 0, 66], cuisseG=[-96, 14, 0], genouG=132, piedG=[6], cuisseD=[-30, 26, 0], genouD=30, piedD=[-6], brasG=[-50, 40, 0], coudeG=50, brasD=[48, 34, 0], coudeD=14)
    passe = pose(LIBRE, **bas, bassin=[-44, 6, 12], torse=[20, 0, 4], tete=[20, 0, -10], cuisseG=[-98, 18, 0], genouG=134, piedG=[8], cuisseD=[-42, 4, 0], genouD=3, piedD=[-24], brasG=[42, 44, 0], coudeG=8, brasD=[-60, 54, 0], coudeD=30)
    sorti = pose(LIBRE, **bas, bassin=[-34, 6, 78], torse=[22, 0, 14], tete=[14, 0, -82], cuisseG=[-104, 14, 0], genouG=134, piedG=[14], cuisseD=[-46, -4, 0], genouD=16, piedD=[-14], brasG=[40, 34, 0], coudeG=8, brasD=[-64, 40, 0], coudeD=50)
    ajout("Glisse fauche", .72, [
        (0, pose(LIBRE, depl=[0, 0, -306], bassin=[-54, 0, 14], dos=[14], torse=[16, 0, 8], tete=[26, 0, -16], cuisseG=[-34, 4, 0], genouG=6, piedG=[-4], cuisseD=[-74, 12, 0], genouD=106, piedD=[18], brasD=[52, 34, 0], coudeD=18, brasG=[-62, 46, 0], coudeG=34)),
        (.22, part),
        (.32, plus(part, bassin=[2, 0, 32], tete=[0, 0, -34], cuisseD=[-10, -10, 0], genouD=-24)),
        (.4, passe),
        (.54, sorti),
        (.72, pose(depl=[0, 10, -250], bassin=[24, 0, 40], dos=[10], torse=[12, 0, 10], tete=[-34, 0, -46], poing=1, pasG=[90, 90, 68], planteG=[0, 14, 0], pasD=[100, -110, 96], planteD=[30, 30, 0], brasG=[-20, 50, 0], coudeG=50, brasD=[-46, 30, 0], coudeD=70)),
        (1, GARDE)], 8)

    # En course d'encre : il en ressort tête baissée, les bras croisés devant lui comme un bouclier, puis tout s'ouvre
    croise = pose(depl=[0, 60, -210], bassin=[44], dos=[14], torse=[20], tete=[-40], poing=1, pasG=[80, 200, 68], planteG=[0, 6, 0], pasD=[90, -240, 130], planteD=[56, 10, 0],
                  brasG=[-104, -26, 0], coudeG=98, epauleG=[20, 6], brasD=[-118, -26, 0], coudeD=92, epauleD=[20, 10])
    ouvre = pose(depl=[0, 130, -130], bassin=[4], dos=[-10], torse=[-20], tete=[6], poing=1, pasG=[92, 290, 68], planteG=[-6, 8, 0], pasD=[98, -170, 118], planteD=[52, 14, 0], bras=[-78, 84, 0], coude=6, epaule=[-14, 12])
    ajout("Encre belier", .82, [
        (0, plus(croise, depl=[0, -40, -60], bassin=[14, 0, 0])),
        (.16, croise),
        (.3, plus(croise, depl=[0, 40, 20], torse=[8, 0, 0], tete=[-6, 0, 0], brasG=[0, -8, 0], brasD=[0, -8, 0], pasG=[0, 60, 30], coude=8)),
        (.38, ouvre),
        (.46, plus(ouvre, depl=[0, 24, -10], torse=[-8, 0, 0], tete=[4, 0, 0], bras=[24, 6, 0])),
        (.62, plus(ouvre, depl=[0, 20, -40], bassin=[6, 0, 0], torse=[4, 0, 0], bras=[34, -10, 0], coude=10)),
        (1, plus(GARDE, depl=[0, 120, 0], pasG=[0, 120, 0], pasD=[0, 120, 0]))], 14)
    return C


def installer(animations):
    """À appeler après celles des formes : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
