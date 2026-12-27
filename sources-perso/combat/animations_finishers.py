"""Les gestes des finishers qui n'existent dans aucun autre coup. Leurs scènes sont dans src/simulation/combat/scenes-*.ts : elles disent quand chacun commence, et où sont les deux.

Mêmes poses clés que animations_ripostes.py. Ici, c'est la scène qui le porte en l'air : la pose ne monte presque pas toute seule.
"""
from animations import LIBRE, cles, pose
from animations_air import BOULE
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Où chacun touche, de 0 à 1. « Final tempete » : au milieu de chaque traversée, une fois sur deux du revers.
IMPACT = {"Final envol": (.156, .444, .522, .6, .678, .8), "Final comete": (.33, .46), "Final traine": (.08, .133, .647), "Final tempete": (.25, .75), "Final couperet": (.6,), "Final demesure": (.103, .559), "Final eclair": (.36, .72), "Final fleau": (.083, .296, .515, .775), "Final dechire": (.108, .231, .538, .677), "Final poigne": (.127, .545)}


# Il file, plié en deux, par immenses foulées : le pied droit loin devant, sous lui, puis le gauche
DROITE = dict(cuisseD=[-124, 4, 0], genouD=60, piedD=[0], cuisseG=[6, 4, 0], genouG=12, piedG=[58])
SOUS_LUI_D = dict(cuisseD=[-60, 4, 0], genouD=34, piedD=[6], cuisseG=[-58, 4, 0], genouG=128, piedG=[40])
GAUCHE = dict(cuisseG=[-124, 4, 0], genouG=60, piedG=[0], cuisseD=[6, 4, 0], genouD=12, piedD=[58])
SOUS_LUI_G = dict(cuisseG=[-60, 4, 0], genouG=34, piedG=[6], cuisseD=[-58, 4, 0], genouD=128, piedD=[40])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=9):
        fn = cles(suite, False, duree, False, coup=True)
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

    # L'envol : il plonge sous sa garde, et se détend comme une fusée, les deux paumes sous le menton. En l'air, il l'empoigne par le col, le martèle du droit, de plus en plus fort, et l'achève d'un coup de tête
    T = .9
    plonge = pose(depl=[0, 60, -290], bassin=[46], dos=[16], torse=[14], tete=[-58], poing=-.5, pasG=[108, 150, 72], planteG=[4, 16, 0], pasD=[114, -80, 94], planteD=[28, 36, 0], bras=[-30, 12, 0], coude=132, epaule=[2, -6])
    paumes = pose(depl=[0, 70, -20], bassin=[0], dos=[-6], torse=[-8], tete=[-22], poing=-.7, pasG=[92, 90, 108], planteG=[38, 12, 0], pasD=[94, 0, 116], planteD=[46, 14, 0], bras=[-146, 2, 0], coude=34, epaule=[14, 22])
    fusee = pose(LIBRE, depl=[0, 60, 20], bassin=[-4], dos=[-10], torse=[-12], tete=[-24], poing=-.7, bras=[-178, 4, 0], coude=4, epaule=[8, 30], cuisseG=[2, 3, 0], genouG=4, cuisseD=[12, 3, 0], genouD=8, pied=[60])
    arme = pose(LIBRE, depl=[0, 0, 0], bassin=[8, 0, -20], dos=[6, 0, -6], torse=[6, 0, -26], tete=[-14, 0, 46], poing=1, brasG=[-112, 6, 40], coudeG=10, epauleG=[22, 4], brasD=[24, 56, 0], coudeD=118, epauleD=[-14, 10],
                cuisseG=[-78, 20, 0], genouG=96, piedG=[24], cuisseD=[-44, 20, 0], genouD=84, piedD=[34])
    cogne = pose(arme, bassin=[14, 0, 18], dos=[6, 0, 8], torse=[10, 0, 28], tete=[-20, 0, -48], brasG=[-74, 16, 0], coudeG=86, epauleG=[-4, 6], brasD=[-132, 0, 56], coudeD=6, epauleD=[32, 6], cuisseG=[-60, 20, 0], cuisseD=[-62, 20, 0])
    cabre = pose(LIBRE, bassin=[-10], dos=[-14], torse=[-22], tete=[-34], poing=1, bras=[-76, 10, 10], coude=34, epaule=[18, 4], cuisseG=[-40, 18, 0], genouG=80, cuisseD=[-24, 18, 0], genouD=86, pied=[34])
    front = pose(LIBRE, depl=[0, 30, 0], bassin=[22], dos=[18], torse=[24], tete=[18], poing=1, bras=[-52, 16, 0], coude=104, epaule=[-6, 6], cuisseG=[-80, 18, 0], genouG=90, cuisseD=[-66, 18, 0], genouD=96, pied=[24])
    ajout("Final envol", T, [(t / T, P) for t, P in [
        (0, plus(GARDE, depl=[0, 20, -60], bassin=[8, 0, 10], tete=[-8, 0, -10])),
        (.08, plonge), (.14, paumes), (.19, fusee), (.26, plus(fusee, bassin=[6, 0, 0], brasG=[40, 0, 20], coudeG=20, brasD=[90, 30, 0], coudeD=60, cuisse=[-30, 8, 0], genou=40)),
        (.345, arme), (.4, cogne), (.435, arme), (.47, plus(cogne, bassin=[2, 0, 2])), (.505, plus(arme, torse=[0, 0, -4])), (.54, plus(cogne, bassin=[4, 0, 4])),
        (.575, plus(arme, bassin=[-4, 0, -8], torse=[-4, 0, -12], tete=[4, 0, 18], brasD=[16, 6, 0])), (.61, plus(cogne, depl=[0, 14, 0], bassin=[6, 0, 10], torse=[4, 0, 8], tete=[-4, 0, -16])),
        (.665, cabre), (.72, front), (.76, plus(front, depl=[0, 6, 0], bassin=[6, 0, 0], tete=[6, 0, 0])),
        (.84, plus(BOULE, bassin=[4, 0, 0], brasG=[-30, 0, 0], brasD=[-30, 0, 0])), (T, BOULE)]], 9)

    # La traînée : sa main se referme sur le visage, le couche par terre et l'y traîne en courant, plié en deux. Il freine, le brandit à bout de bras, le lance devant lui, et se tord : son poing gauche fait tout le tour
    T = 1.5
    saisit = pose(depl=[14, 190, -130], bassin=[20, -8, 34], dos=[2, -4, 12], torse=[0, -6, 28], tete=[-20, 6, -72], poing=-.6, pasG=[90, 330, 68], planteG=[0, 6, 0], pasD=[60, -170, 130], planteD=[58, -4, 0],
                  brasD=[-144, 2, 72], coudeD=4, epauleD=[32, 10], brasG=[54, 34, 0], coudeG=88, epauleG=[-16, 8])
    couche = pose(depl=[-10, 130, -262], bassin=[62, 0, 12], dos=[12, 0, 4], torse=[10, 0, 10], tete=[-66, 0, -20], poing=.3, pasG=[104, 240, 68], planteG=[0, 12, 0], pasD=[96, -190, 124], planteD=[54, 16, 0],
                  brasD=[-106, 22, 10], coudeD=4, epauleD=[24, -8], brasG=[64, 40, 0], coudeG=30, epauleG=[-14, 4])
    laboure = pose(LIBRE, depl=[0, 40, -180], bassin=[60, 0, 8], dos=[8, 0, 2], torse=[6, 0, 8], tete=[-64, 0, -14], poing=.3, brasD=[-98, 26, 10], coudeD=4, epauleD=[22, -8], brasG=[44, 44, 0], coudeG=36, epauleG=[-12, 4])
    freine = pose(depl=[-4, -20, -230], bassin=[24, 0, 4], dos=[8], torse=[10, 0, 4], tete=[-36, 0, -8], poing=.5, pasG=[110, 240, 84], planteG=[-20, 14, 0], pasD=[112, -120, 68], planteD=[0, 40, 0],
                  brasD=[-52, 22, 0], coudeD=6, epauleD=[14, -8], brasG=[10, 60, 0], coudeG=60)
    brandit = pose(depl=[0, 30, -70], bassin=[-8, 0, 24], dos=[-8, 0, 10], torse=[-12, 0, 22], tete=[-14, 0, -44], poing=1, poingD=.6, pasG=[98, 190, 72], planteG=[4, 10, 0], pasD=[100, -120, 84], planteD=[18, 36, 0],
                   brasD=[-104, 18, 35], coudeD=2, epauleD=[16, 26], brasG=[-109, 55, 25], coudeG=17, epauleG=[-14, 8])
    jette = pose(depl=[4, 80, -46], bassin=[-4, 0, 34], dos=[-6, 0, 12], torse=[-10, 0, 28], tete=[-12, 0, -62], poing=1, poingD=-.5, pasG=[98, 200, 68], planteG=[0, 14, 0], pasD=[100, -120, 112], planteD=[40, 34, 0],
                 brasD=[-117, 18, 46], coudeD=0, epauleD=[26, 22], brasG=[-119, 53, 18], coudeG=10, epauleG=[-22, 8])
    ramasse = pose(depl=[30, -10, -170], bassin=[14, 6, 50], dos=[8, 2, 14], torse=[10, 4, 34], tete=[-26, -8, -86], poing=1, poingD=-.3, pasG=[104, 190, 68], planteG=[0, 34, 0], pasD=[98, -120, 92], planteD=[24, 24, 0],
                   brasD=[-103, 35, 72], coudeD=3, epauleD=[30, 8], brasG=[-117, 40, 40], coudeG=2, epauleG=[-26, 6])
    fauche = pose(depl=[4, 130, -180], bassin=[18, 8, 4], dos=[5, 3, -2], torse=[6, 6, 2], tete=[-26, -10, -4], poing=1, pasG=[100, 310, 96], planteG=[-10, 14, 0], pasD=[98, -130, 108], planteD=[38, 24, 0],
                  brasG=[-108, 10, 78], coudeG=6, epauleG=[4, 6], brasD=[-20, 62, 20], coudeD=60)
    canon = pose(depl=[-16, 260, -170], bassin=[26, 10, -44], dos=[2, 4, -16], torse=[-2, 8, -34], tete=[-24, -8, 92], poing=1, pasG=[96, 400, 68], planteG=[0, -6, 0], pasD=[96, -150, 128], planteD=[56, 24, 0],
                 brasG=[-130, 22, 74], coudeG=1, epauleG=[36, 8], brasD=[60, 46, 0], coudeD=46, epauleD=[-18, 6])
    ajout("Final traine", T, [(t / T, P) for t, P in [
        (0, plus(GARDE, depl=[0, 40, -50], bassin=[10, 0, -20], torse=[4, 0, -20], tete=[-10, 0, 40], brasD=[40, 20, 0])),
        (.12, saisit), (.2, couche), (.27, pose(laboure, **DROITE)), (.335, pose(laboure, **SOUS_LUI_D)), (.4, pose(laboure, **GAUCHE)), (.46, pose(laboure, **SOUS_LUI_G)), (.53, pose(laboure, **DROITE)),
        (.61, freine), (.7, brandit), (.77, jette), (.87, ramasse), (.92, fauche), (.97, canon), (1.05, plus(canon, depl=[0, 14, -8], bassin=[2, 0, -6], torse=[0, 0, -6], tete=[0, 0, 10])),
        (1.18, plus(canon, depl=[0, -20, 14], bassin=[-6, 0, 12], torse=[0, 0, 10], tete=[4, 0, -20], brasG=[10, 4, -20], coudeG=16)),
        (T, GARDE)]], 9)

    # ================================================================ à la lame
    g = GARDE_LAME
    # La tempête : ramassé contre un mur qui n'existe pas, il se détend et file à plat, la lame grande ouverte. À l'autre bout, il est déjà ramassé pour repartir
    ouvert = pose(LIBRE, depl=[0, 0, 0], bassin=[40, 0, -40], dos=[10, 0, -8], torse=[10, 0, -30], tete=[-34, 0, 70], poing=1, brasD=[36, 74, 0], coudeD=6, epauleD=[-10, 8], brasG=[-86, 14, 20], coudeG=46, epauleG=[12, 0],
                  cuisseG=[-104, 8, 0], genouG=112, piedG=[14], cuisseD=[-72, 8, 0], genouD=108, piedD=[24])
    ferme = pose(LIBRE, depl=[0, 0, 0], bassin=[42, 0, 44], dos=[12, 0, 10], torse=[14, 0, 32], tete=[-36, 0, -78], poing=1, brasD=[-84, -38, 30], coudeD=22, epauleD=[22, 0], brasG=[26, 46, 0], coudeG=70, epauleG=[-8, 0],
                 cuisseG=[-76, 8, 0], genouG=110, piedG=[24], cuisseD=[-108, 8, 0], genouD=110, piedD=[14])
    file_ = pose(LIBRE, depl=[0, 0, 0], bassin=[74, 0, 6], dos=[0], torse=[-6, 0, 8], tete=[-60, 0, -14], poing=1, brasD=[-62, 78, 0], coudeD=2, epauleD=[10, 10], brasG=[56, 34, 0], coudeG=12, epauleG=[-12, 0],
                 cuisseG=[-22, 6, 0], genouG=54, piedG=[50], cuisseD=[16, 5, 0], genouD=6, piedD=[58])
    revers = plus(file_, bassin=[0, 0, -14], torse=[0, 0, -18], tete=[0, 0, 28], brasD=[-10, 4, 0], cuisseG=[38, 0, 0], genouG=-48, cuisseD=[-42, 0, 0], genouD=52)
    ajout("Final tempete", .4, [(0, ouvert), (.12, plus(ouvert, bassin=[22, 0, 8], cuisseG=[40, 0, 0], genouG=-40, cuisseD=[50, 0, 0], genouD=-60)), (.25, file_), (.36, plus(file_, bassin=[-6, 0, 24], torse=[4, 0, 16], tete=[6, 0, -34], brasD=[-10, -70, 10], cuisseG=[-30, 0, 0], genouG=30, cuisseD=[-60, 0, 0], genouD=60)),
                                (.5, ferme), (.62, plus(ferme, bassin=[22, 0, -8], cuisseG=[40, 0, 0], genouG=-60, cuisseD=[50, 0, 0], genouD=-40)), (.75, revers), (.86, plus(revers, bassin=[-6, 0, -18], torse=[4, 0, -14], tete=[4, 0, 30], brasD=[60, 0, 0], cuisseG=[-60, 0, 0], genouG=50, cuisseD=[-20, 0, 0], genouD=30)), (1, ouvert)], 9)

    # Le couperet : très haut, cambré comme un arc, la lame derrière sa tête. Il se referme d'un coup, tombe avec elle, et finit accroupi, la lame dans le sol. Puis il repart
    arc = pose(LIBRE, depl=[0, 0, 0], bassin=[-26, 0, 0], dos=[-18], torse=[-28], tete=[18], poing=1, brasD=[-206, 10, 0], coudeD=34, epauleD=[0, 28], brasG=[-198, -8, 10], coudeG=50, epauleG=[0, 22],
               cuisseG=[-8, 14, 0], genouG=106, piedG=[46], cuisseD=[24, 12, 0], genouD=118, piedD=[50])
    tranche = pose(LIBRE, depl=[0, 0, -40], bassin=[30], dos=[16], torse=[20], tete=[-40], poing=1, brasD=[-108, 2, 0], coudeD=2, epauleD=[24, 0], brasG=[-104, -16, 20], coudeG=24, epauleG=[16, 0],
                   cuisseG=[-88, 12, 0], genouG=84, piedG=[10], cuisseD=[-24, 12, 0], genouD=84, piedD=[34])
    plante = pose(depl=[0, 20, -262], bassin=[46, 0, 8], dos=[16, 0, 2], torse=[20, 0, -2], tete=[-52, 0, -4], poing=1, pasG=[112, 190, 68], planteG=[0, 16, 0], pasD=[118, -170, 96], planteD=[36, 34, 0],
                  brasD=[-70, 4, 0], coudeD=2, epauleD=[24, -4], brasG=[24, 74, 0], coudeG=16, epauleG=[-10, 6])
    ajout("Final couperet", 1, [
        (0, ouvert),
        (.18, plus(arc, bassin=[20, 0, 0], brasD=[50, 20, 0], brasG=[40, 20, 0], genou=-20)),
        (.34, arc),
        (.5, plus(arc, depl=[0, 0, 10], bassin=[-10, 0, 0], torse=[-6, 0, 0], tete=[4, 0, 0], bras=[-8, 0, 0], coude=10)),
        (.6, tranche),
        (.66, plante),
        (.72, plus(plante, depl=[0, 6, -16], bassin=[4, 0, 0], torse=[3, 0, 0], brasD=[6, 0, 0], brasG=[8, 6, 0])),
        (.84, plus(g, depl=[0, 40, -120], bassin=[14, 0, 10], torse=[8, 0, 0], tete=[-14, 0, -10], pasG=[0, 80, 0], pasD=[6, 0, 20], brasD=[-10, 20, 0])),
        (1, plus(g, depl=[0, 40, 0], pasG=[0, 40, 0], pasD=[0, 40, 0]))], 9)

    # La démesure : une botte en plein ventre l'envoie au loin. Il file derrière elle, plié en avant, la lame qui laboure le sol dans son dos et n'en finit pas de grandir.
    # Il plante son pied, tordu comme un ressort, et l'arrache à la terre jusqu'au ciel. Elle est si lourde qu'elle le soulève avec elle
    T = 1.36
    arme = pose(caleD=0, depl=[10, -10, -50], bassin=[-6, 0, 16], dos=[6], torse=[12, 0, -18], tete=[-10, 0, 4], poing=1, pasG=[86, -10, 70], planteG=[2, 26, 0],
                cuisseD=[-112, 6, 0], genouD=118, piedD=[6], brasD=[30, 44, 0], coudeD=20, epauleD=[-10, 6], brasG=[-70, 24, 10], coudeG=84)
    botte = pose(caleD=0, depl=[12, 90, -34], bassin=[-32, 0, 26], dos=[2], torse=[12, 0, -22], tete=[10, 0, -2], poing=1, pasG=[84, -10, 92], planteG=[26, 32, 0],
                 cuisseD=[-62, 0, 0], genouD=3, piedD=[-18], brasD=[66, 40, 0], coudeD=4, epauleD=[-18, 4], brasG=[-40, 44, 10], coudeG=88)
    fonce = pose(LIBRE, depl=[0, 40, -110], bassin=[54, 0, -12], dos=[6, 0, -6], torse=[4, 0, -20], tete=[-58, 0, 36], poing=1, brasD=[8, 18, 0], coudeD=2, epauleD=[-14, -2], brasG=[-112, 12, 10], coudeG=28, epauleG=[16, 0])
    tord = pose(depl=[-16, 0, -250], bassin=[34, 0, -46], dos=[8, 0, -12], torse=[10, 0, -34], tete=[-40, 0, 86], poing=1, pasG=[96, 260, 68], planteG=[0, -4, 0], pasD=[110, -190, 96], planteD=[30, 44, 0],
                brasD=[22, 40, 0], coudeD=3, epauleD=[-16, 0], brasG=[-96, 6, 24], coudeG=34, epauleG=[14, 0])
    racle = pose(depl=[-6, 60, -236], bassin=[28, 0, -12], dos=[8, 0, 0], torse=[10, 0, -6], tete=[-40, 0, 18], poing=1, pasG=[100, 240, 68], planteG=[0, 4, 0], pasD=[102, -160, 110], planteD=[42, 30, 0],
                 brasD=[-36, 16, 0], coudeD=2, epauleD=[10, -10], brasG=[-20, 54, 0], coudeG=34)
    coupe = pose(depl=[0, 120, -110], bassin=[10, 0, 10], dos=[0, 0, 4], torse=[2, 0, 10], tete=[-26, 0, -16], poing=1, pasG=[96, 270, 68], planteG=[0, 8, 0], pasD=[96, -90, 126], planteD=[54, 20, 0],
                 brasD=[-98, 4, 8], coudeD=2, epauleD=[22, 6], brasG=[26, 56, 0], coudeG=30)
    emporte = pose(LIBRE, depl=[0, 120, 30], bassin=[-14, 0, 22], dos=[-12, 0, 6], torse=[-20, 0, 14], tete=[-10, 0, -20], poing=1, brasD=[-176, 2, 0], coudeD=2, epauleD=[6, 28], brasG=[40, 54, 0], coudeG=22, epauleG=[-10, 0],
                   cuisseD=[-66, 8, 0], genouD=92, piedD=[24], cuisseG=[24, 6, 0], genouG=8, piedG=[58])
    retombe = pose(LIBRE, depl=[0, 120, 0], bassin=[10, 0, 8], dos=[4], torse=[6, 0, 4], tete=[-18, 0, -8], poing=1, brasD=[-120, 44, 0], coudeD=26, epauleD=[6, 14], brasG=[-40, 60, 0], coudeG=40,
                   cuisseG=[-62, 8, 0], genouG=48, piedG=[0], cuisseD=[-24, 10, 0], genouD=62, piedD=[34])
    ajout("Final demesure", T, [(t / T, P) for t, P in [
        (0, plus(g, depl=[0, -10, -30], bassin=[4, 0, 0], brasD=[20, 0, 0])),
        (.07, arme), (.14, botte), (.19, plus(botte, depl=[0, 30, -10], bassin=[8, 0, 0])),
        (.27, pose(fonce, **DROITE)), (.335, pose(fonce, **SOUS_LUI_D)), (.4, pose(fonce, **GAUCHE)), (.46, pose(fonce, **SOUS_LUI_G)), (.52, pose(fonce, **DROITE)),
        (.6, tord), (.66, plus(tord, depl=[-4, -8, -14], torse=[2, 0, -8], tete=[0, 0, 8])),
        (.72, racle), (.76, coupe), (.82, emporte),
        (.92, plus(emporte, depl=[0, 10, 10], bassin=[-8, 0, 14], torse=[-6, 0, 8], tete=[4, 0, -12], brasD=[-22, -14, 0], coudeD=14, cuisseD=[-14, 0, 0], genouD=16, cuisseG=[-10, 0, 0], genouG=34)),
        (1.06, retombe), (1.16, plus(g, depl=[0, 110, -110], bassin=[16, 0, 6], torse=[8, 0, 0], tete=[-16, 0, -6], brasD=[-20, 14, 0], pasG=[0, 130, 0], pasD=[4, 90, 20])),
        (T, plus(g, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))]], 9)

    # L'éclair : tassé au ras du sol, la lame rangée contre sa hanche gauche. Il n'est déjà plus là : il file de l'autre côté, bas et long, la lame ouverte derrière lui.
    # Il glisse encore quand il la fait claquer vers le sol, et repart en courant
    T = 1.28
    guette = pose(depl=[16, -30, -262], bassin=[50, 0, 42], dos=[14, 0, 12], torse=[14, 0, 34], tete=[-58, 0, -82], poing=1, pasD=[96, 190, 68], planteD=[0, 6, 0], pasG=[116, -190, 96], planteG=[30, 46, 0],
                  brasD=[-30, -44, 34], coudeD=22, epauleD=[24, -10], brasG=[4, 30, 40], coudeG=104)
    bondit = pose(LIBRE, depl=[0, 40, -170], bassin=[70, 0, 22], dos=[4, 0, 8], torse=[2, 0, 22], tete=[-66, 0, -46], poing=1, brasD=[-64, -18, 20], coudeD=6, epauleD=[20, 0], brasG=[50, 40, 0], coudeG=30,
                  cuisseD=[-96, 6, 0], genouD=52, piedD=[4], cuisseG=[34, 6, 0], genouG=10, piedG=[58])
    passe = pose(LIBRE, depl=[0, 40, -190], bassin=[62, 0, -16], dos=[4, 0, -8], torse=[4, 0, -24], tete=[-58, 0, 44], poing=1, brasD=[-58, 88, 0], coudeD=2, epauleD=[0, 12], brasG=[52, 44, 0], coudeG=24,
                 cuisseD=[-88, 8, 0], genouD=40, piedD=[-4], cuisseG=[40, 6, 0], genouG=8, piedG=[60])
    glisse = pose(depl=[-12, -20, -256], bassin=[36, 0, -34], dos=[8, 0, -10], torse=[10, 0, -34], tete=[-38, 0, 72], poing=1, pasD=[104, 210, 76], planteD=[-14, 12, 0], pasG=[104, -250, 122], planteG=[52, 16, 0],
                  brasD=[-34, 96, 0], coudeD=2, epauleD=[-6, 12], brasG=[-62, 30, 0], coudeG=10, epauleG=[12, -6])
    leve = pose(depl=[-4, 30, -150], bassin=[12, 0, -26], dos=[2, 0, -8], torse=[2, 0, -22], tete=[-10, 0, 52], poing=1, pasD=[98, 190, 68], planteD=[0, 12, 0], pasG=[98, -130, 104], planteG=[36, 24, 0],
                brasD=[-128, 58, 0], coudeD=40, epauleD=[4, 22], brasG=[10, 40, 0], coudeG=60)
    claque = pose(depl=[4, 60, -168], bassin=[20, 0, -8], dos=[6, 0, -2], torse=[10, 0, -2], tete=[-12, 0, 18], poing=1, pasD=[98, 190, 68], planteD=[0, 12, 0], pasG=[98, -90, 96], planteG=[28, 26, 0],
                  brasD=[-8, 58, 0], coudeD=2, epauleD=[8, -8], brasG=[24, 44, 0], coudeG=50)
    ajout("Final eclair", T, [(t / T, P) for t, P in [
        (0, plus(g, depl=[6, 0, -40], bassin=[8, 0, 14], torse=[2, 0, 12], tete=[-8, 0, -24])),
        (.13, guette), (.3, plus(guette, depl=[2, -26, -18], bassin=[4, 0, 6], torse=[3, 0, 8], tete=[-4, 0, -14], brasD=[4, -4, 0])),
        (.4, bondit), (.46, plus(passe, bassin=[4, 0, 26], torse=[0, 0, 24], tete=[0, 0, -46], brasD=[-8, -34, 0])), (.52, passe),
        (.62, glisse), (.76, plus(glisse, depl=[0, 10, 12], brasD=[4, 4, 0], pasG=[0, 30, 0])),
        (.84, leve), (.92, claque), (1, plus(claque, depl=[0, 10, 14], brasD=[6, 4, 0])),
        (T, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))]], 9)

    # ================================================================ aux tentacules
    g = GARDE_TENTACULES
    # Le fléau : il se jette en avant, les saisit, tire de tout son dos, et les abat d'un côté, puis de l'autre. Il se ramasse, saute, cambré comme un arc, et se referme en retombant
    T = 1.69
    jette = pose(depl=[0, 120, -190], bassin=[36], dos=[10], torse=[12], tete=[-44], poing=-.5, pasG=[104, 300, 68], planteG=[0, 10, 0], pasD=[98, -150, 112], planteD=[44, 24, 0], bras=[-116, 8, 0], coude=2, epaule=[32, 2])
    tire = pose(depl=[0, -50, -214], bassin=[6], dos=[2], torse=[-2], tete=[-14], poing=1, pasG=[110, 220, 84], planteG=[-18, 16, 0], pasD=[110, -130, 68], planteD=[0, 38, 0], bras=[-88, 10, 0], coude=34, epaule=[8, 6])
    en_haut = pose(depl=[14, 10, -34], bassin=[-12, -8, -8], dos=[-10, -5, -4], torse=[-20, -8, -10], tete=[-16, 0, 6], poing=1, pasG=[112, 150, 84], planteG=[18, 18, 0], pasD=[108, -90, 96], planteD=[30, 34, 0], bras=[-186, 16, 0], coude=6, epaule=[0, 28])
    a_gauche = pose(depl=[52, 60, -238], bassin=[42, 8, 40], dos=[14, 4, 10], torse=[18, 8, 30], tete=[-44, 0, -52], poing=1, pasG=[150, 170, 68], planteG=[0, 34, 0], pasD=[96, -150, 116], planteD=[46, 18, 0],
                    brasD=[-88, -26, 10], coudeD=4, epauleD=[28, 0], brasG=[-62, 44, 0], coudeG=6, epauleG=[10, -4])
    autre_cote = lambda P: {**P, "depl": [-P["depl"][0], *P["depl"][1:]], **{os: [P[os][0], -P[os][1], -P[os][2]] for os in ("bassin", "dos", "torse", "tete")},
                            **{nom + x: P[nom + y] for nom in ("pas", "plante", "bras", "coude", "epaule") for x, y in ("GD", "DG") if nom + y in P}}
    ramasse = pose(depl=[-20, -10, -276], bassin=[38, -4, -20], dos=[14, 0, -4], torse=[16, 0, -14], tete=[-40, 0, 24], poing=1, pasG=[110, 150, 72], planteG=[0, 20, 0], pasD=[118, -120, 84], planteD=[16, 34, 0], bras=[-50, 30, 0], coude=14, epaule=[8, -4])
    arc = pose(LIBRE, depl=[0, 0, 0], bassin=[-22], dos=[-18], torse=[-30], tete=[10], poing=1, bras=[-206, 26, 0], coude=14, epaule=[-6, 28], cuisseG=[-34, 14, 0], genouG=110, piedG=[38], cuisseD=[26, 14, 0], genouD=96, piedD=[50])
    abat = pose(depl=[0, 60, -270], bassin=[54], dos=[18], torse=[24], tete=[-68], poing=1, pasG=[122, 230, 68], planteG=[0, 26, 0], pasD=[114, -130, 110], planteD=[44, 30, 0], bras=[-92, 4, 0], coude=2, epaule=[30, -4])
    ajout("Final fleau", T, [(t / T, P) for t, P in [
        (0, plus(g, depl=[0, -10, -60], bassin=[6, 0, 0], torse=[4, 0, 0], tete=[-6, 0, 0], bras=[40, 14, 0])),
        (.14, jette), (.21, tire), (.34, en_haut), (.42, plus(en_haut, depl=[14, 10, -30], bassin=[14, 6, 10], torse=[8, 6, 14], bras=[24, 0, 0])),
        (.5, a_gauche), (.55, plus(a_gauche, depl=[4, 6, -14], bassin=[4, 0, 4], torse=[4, 0, 4])),
        (.73, autre_cote(en_haut)), (.79, plus(autre_cote(en_haut), depl=[-14, 10, -30], bassin=[14, -6, -10], torse=[8, -6, -14], bras=[24, 0, 0])),
        (.87, autre_cote(a_gauche)), (.92, plus(autre_cote(a_gauche), depl=[-4, 6, -14], bassin=[4, 0, -4], torse=[4, 0, -4])),
        (.98, ramasse), (1.12, plus(arc, bassin=[8, 0, 0], bras=[20, 0, 0], genou=-24)), (1.2, arc), (1.25, plus(arc, bassin=[-6, 0, 0], torse=[-6, 0, 0], bras=[-6, 0, 0])),
        (1.31, abat), (1.38, plus(abat, depl=[0, 8, -16], bassin=[5], torse=[4], tete=[-8])), (1.5, plus(abat, depl=[0, 4, 20], bassin=[-10], tete=[6], bras=[26, 14, 0], coude=14)),
        (T, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))]], 9)

    # L'écartèlement : il les jette en avant, le prend par les deux bouts, et le ramène d'un coup sur son genou. Il passe dessous, le monte à bout de bras, tire, décolle, et s'ouvre en croix : il le déchire. Puis il retombe, les deux bras jusqu'au sol
    T = 1.3
    genou = pose(caleD=0, depl=[0, 110, -40], bassin=[-14, 0, 14], dos=[12], torse=[20, 0, -6], tete=[-8, 0, -8], poing=1, pasG=[84, 70, 84], planteG=[18, 8, 0],
                 cuisseD=[-126, 4, 0], genouD=128, piedD=[36], bras=[14, 44, 0], coude=96, epaule=[-10, 4])
    dessous = pose(depl=[0, 10, -206], bassin=[12], dos=[-4], torse=[-8], tete=[-24], poing=1, pasG=[126, 100, 76], planteG=[8, 28, 0], pasD=[126, -70, 84], planteD=[16, 34, 0], bras=[-168, 28, 0], coude=58, epaule=[0, 18])
    ecarte = pose(depl=[0, 10, -56], bassin=[-4], dos=[-8], torse=[-14], tete=[-26], poing=1, pasG=[118, 60, 108], planteG=[36, 24, 0], pasD=[118, -40, 108], planteD=[36, 28, 0], bras=[-174, 46, 0], coude=16, epaule=[0, 30])
    croix = pose(LIBRE, depl=[0, 0, 0], bassin=[-14], dos=[-16], torse=[-28], tete=[-28], poing=1, bras=[-24, 98, 0], coude=4, epaule=[-18, 18], cuisseG=[-34, 46, 0], genouG=78, piedG=[40], cuisseD=[12, 46, 0], genouD=92, piedD=[44])
    plaque = pose(depl=[0, 40, -290], bassin=[42], dos=[12], torse=[18], tete=[-60], poing=1, pasG=[154, 130, 68], planteG=[0, 36, 0], pasD=[154, -90, 84], planteD=[16, 40, 0], bras=[-10, 60, 0], coude=4, epaule=[10, -14])
    ajout("Final dechire", T, [(t / T, P) for t, P in [
        (0, plus(g, depl=[0, -10, -60], bassin=[6, 0, 0], torse=[4, 0, 0], tete=[-6, 0, 0], bras=[40, 14, 0])),
        (.14, plus(jette, brasG=[-8, 14, 0], brasD=[34, 14, 0])),
        (.21, plus(tire, bras=[40, 30, 0], coude=50)), (.3, genou), (.36, plus(genou, depl=[0, 6, 10], bassin=[-4, 0, 0], torse=[6, 0, 0], cuisseD=[-6, 0, 0])),
        (.49, dessous), (.55, plus(dessous, depl=[0, 0, 16], torse=[-4, 0, 0])), (.62, ecarte), (.66, plus(ecarte, depl=[0, 0, 40], bras=[6, 14, 0], torse=[-6, 0, 0])),
        (.7, croix), (.76, plus(croix, bassin=[-6, 0, 0], torse=[-6, 0, 0], bras=[-14, 8, 0], cuisse=[-6, 6, 0])),
        (.88, plaque), (.94, plus(plaque, depl=[0, 6, -14], bassin=[5], torse=[4], tete=[-6])), (1.06, plus(plaque, depl=[0, 6, 60], bassin=[-14], tete=[14], bras=[-6, 8, 0], coude=10)),
        (T, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))]], 9)

    # La poigne : il lance ses deux bras, et la main géante avec. Il la soulève de tout son dos, le bras au ciel, puis se referme sur lui-même, les poings contre la poitrine : elle broie. Il s'ouvre d'un coup
    T = 1.1
    souleve = pose(depl=[0, 0, -150], bassin=[-6], dos=[-10], torse=[-16], tete=[-14], poing=.2, pasG=[118, 230, 70], planteG=[-4, 18, 0], pasD=[122, -130, 84], planteD=[16, 34, 0], bras=[-152, 18, 0], coude=8, epaule=[8, 26])
    serre_ = pose(depl=[0, 20, -262], bassin=[36], dos=[22], torse=[30], tete=[-30], poing=1, pasG=[118, 230, 68], planteG=[0, 22, 0], pasD=[122, -120, 96], planteD=[30, 38, 0], bras=[-44, 4, 0], coude=132, epaule=[10, 8])
    lache = pose(depl=[0, 40, -150], bassin=[4], dos=[-8], torse=[-14], tete=[-12], poing=-.6, pasG=[118, 230, 68], planteG=[0, 20, 0], pasD=[122, -110, 84], planteD=[18, 36, 0], bras=[24, 62, 0], coude=8, epaule=[-14, -4])
    ajout("Final poigne", T, [(t / T, P) for t, P in [
        (0, plus(g, depl=[0, -10, -60], bassin=[6, 0, 0], torse=[4, 0, 0], tete=[-6, 0, 0], bras=[40, 14, 0])),
        (.14, plus(jette, bras=[-4, -4, 0])), (.2, plus(jette, depl=[0, 6, -16], bassin=[4, 0, 0])),
        (.36, souleve), (.46, plus(souleve, depl=[0, -4, 24], bassin=[-4, 0, 0], torse=[-4, 0, 0])), (.53, plus(souleve, depl=[0, 0, -30], bassin=[10, 0, 0], torse=[14, 0, 0], bras=[30, 0, 0], coude=50, poing=.6)),
        (.6, serre_), (.68, plus(serre_, depl=[0, 0, -12], bassin=[4], torse=[4], tete=[-4])),
        (.8, lache), (.9, plus(lache, depl=[0, 6, 20], bras=[-10, -10, 0])),
        (T, plus(g, depl=[0, 90, 0], pasG=[0, 90, 0], pasD=[0, 90, 0]))]], 9)

    # ================================================================ et lui
    # Écartelé, à plat ventre au-dessus du vide : il pend, puis il se tend d'un bout à l'autre comme une corde. À partir de .62, il a cédé : tout bat dans le vide
    mou = pose(LIBRE, bassin=[-4, 0, 0], dos=[10], torse=[12], tete=[34], poing=-.2, brasG=[-104, 20, 0], brasD=[-88, 26, 0], coude=14, cuisseG=[-44, 10, 0], genouG=22, cuisseD=[-26, 12, 0], genouD=38, pied=[34])
    corde = pose(LIBRE, bassin=[4, 0, 0], dos=[-8], torse=[-10], tete=[-40], poing=-.7, bras=[-172, 12, 0], coude=4, epaule=[0, 26], cuisse=[6, 5, 0], genou=2, pied=[52])
    bat = pose(LIBRE, bassin=[-6, 0, 0], dos=[-12], torse=[-18], tete=[-30], poing=-.6, brasG=[-128, 70, 0], brasD=[-60, 84, 0], coude=24, cuisseG=[-62, 22, 0], genouG=46, cuisseD=[22, 26, 0], genouD=70, pied=[30])
    ajout("Ecartele", 1, [(0, plus(mou, bassin=[14, 0, 0], torse=[10, 0, 0], cuisse=[-20, 0, 0])), (.22, mou), (.44, plus(corde, torse=[6, 0, 0], tete=[12, 0, 0], genou=10, coude=10)), (.6, corde), (.68, bat), (.84, plus(bat, brasG=[30, 10, 0], brasD=[-40, 0, 0], cuisseG=[30, 0, 0], cuisseD=[-40, 0, 0], genou=-10)), (1, plus(bat, brasG=[-10, 0, 0], cuisseD=[-10, 0, 0]))], 3)
    # Serré dans un poing plus grand que lui : les bras plaqués, la tête et les pieds dépassent. À partir de .5, ça se referme
    serre = pose(LIBRE, bassin=[0, 0, 0], dos=[4], torse=[4], tete=[-14], poing=.6, bras=[6, 4, 0], coude=8, epaule=[0, 10], cuisseG=[-8, 2, 0], genouG=16, cuisseD=[4, 2, 0], genouD=30, pied=[44])
    ajout("Serre", 1, [(0, plus(serre, tete=[34, 0, 0], torse=[14, 0, 0], cuisse=[-30, 0, 0])), (.14, serre), (.3, plus(serre, tete=[-6, 14, 0], cuisseG=[-20, 0, 0], genouG=20)), (.46, plus(serre, tete=[4, -12, 10], cuisseD=[-22, 0, 0], genouD=16)),
                       (.6, plus(serre, tete=[-34, 0, 0], torse=[-10, 0, 0], epaule=[0, 16], cuisse=[10, 6, 0], genou=-10, pied=[10])), (1, plus(serre, tete=[-46, 0, 0], torse=[-16, 0, 0], epaule=[0, 24], cuisse=[14, 10, 0], genou=20, pied=[14]))], 2)
    # Tenu par le col, en l'air : la tête claque à chaque coup, à 0, .25, .5 et .75, de plus en plus fort. Le reste pend, et suit
    pend = pose(LIBRE, bassin=[-6, 0, 0], dos=[2], torse=[4], tete=[6], poing=-.2, brasG=[-34, 36, 0], brasD=[-22, 40, 0], coude=34, cuisseG=[-26, 12, 0], genouG=40, cuisseD=[-4, 14, 0], genouD=52, pied=[40])
    claque = lambda f: plus(pend, **{os: [x * f for x in v] for os, v in dict(bassin=[-8, 4, -12], dos=[-8, 4, -8], torse=[-14, 8, -24], tete=[-30, 22, -54], brasG=[-30, 40, 0], brasD=[-36, 30, 0], cuisseG=[-20, 0, 0], cuisseD=[-26, 0, 0]).items()}, coude=-18, genou=-12, poing=-.4)
    ajout("Martele", .4, [(quand, P) for i, f in enumerate((.8, .95, 1.1, 1.35)) for quand, P in ((i * .25, claque(f)), (i * .25 + .16, plus(pend, tete=[10, 0, -10], bassin=[4, 0, 0], cuisseG=[8, 0, 0])))] + [(1, plus(pend, tete=[14, 0, 0]))], 3)
    # Traîné par le visage : une main s'accroche au bras qui le tient, l'autre et les jambes battent derrière, à chaque bosse
    traine = pose(LIBRE, bassin=[0], dos=[-6], torse=[-8], tete=[-30], poing=.8, brasG=[-150, 10, 0], coudeG=84, brasD=[-10, 60, 0], coudeD=26, poingD=-.4, cuisseG=[-18, 14, 0], genouG=34, cuisseD=[-6, 16, 0], genouD=22, pied=[46])
    bosses = [plus(traine, brasD=[-40, 20, 0], cuisseG=[-34, 6, 0], genouG=30, cuisseD=[6, 0, 0], bassin=[-5, 5, 0]), plus(traine, brasD=[16, -14, 0], cuisseG=[10, 0, 0], cuisseD=[-44, 8, 0], genouD=44),
              plus(traine, brasD=[-60, 30, 0], cuisseG=[-20, 0, 0], genouG=10, cuisseD=[8, 4, 0], bassin=[4, -5, 0]), traine]
    ajout("Traine", .48, [(0, plus(traine, bras=[-30, 30, 0], cuisse=[-40, 0, 0], tete=[-10, 0, 0]))] + [((i + 1) / 7, bosses[i % 4]) for i in range(7)], 6)
    # Tenu à bout de bras par le visage : ses jambes passent devant, puis battent dans le vide, les deux mains sur le poignet
    leve = pose(LIBRE, bassin=[0], dos=[4], torse=[2], tete=[-24], poing=1, bras=[-148, 8, 0], coude=88, epaule=[6, 14], cuisseG=[-10, 8, 0], genouG=26, cuisseD=[8, 8, 0], genouD=34, pied=[46])
    ajout("Pendu", .5, [(0, plus(leve, cuisseG=[-40, 0, 0], cuisseD=[-50, 0, 0], genou=20)), (.24, plus(leve, bassin=[10, 0, 0], cuisseG=[44, 0, 0], genouG=20, cuisseD=[34, 0, 0])), (.5, plus(leve, cuisseG=[-36, 4, 0], genouG=40, cuisseD=[10, 0, 0])),
                        (.75, plus(leve, cuisseG=[14, 0, 0], cuisseD=[-46, 4, 0], genouD=44)), (1, leve)], 3)
    return C


def installer(animations):
    """À appeler après celles des coups : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
