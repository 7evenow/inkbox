"""Les gestes des finishers qui n'existent dans aucun autre coup. Leurs scènes sont dans src/simulation/combat/scenes-*.ts : elles disent quand chacun commence, et où sont les deux.

Mêmes poses clés que animations_ripostes.py. Ici, c'est la scène qui le porte en l'air : la pose ne monte presque pas toute seule.
"""
from animations import LIBRE, cles, pose
from animations_air import BOULE
from animations_combat import GARDE, plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES

# Où chacun touche, de 0 à 1. « Final tempete » : au milieu de chaque traversée, une fois sur deux du revers.
IMPACT = {"Final comete": (.33, .46), "Final tempete": (.25, .75), "Final couperet": (.6,), "Final broche": (.059, .69, .894), "Final eclair": (.36, .72), "Final fleau": (.083, .296, .515, .775), "Final dechire": (.108, .231, .538, .677), "Final poigne": (.127, .545)}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, vent=9):
        fn = cles(suite, False, duree, False)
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

    # La broche : il la lui plante dans le ventre et court avec, de tout son poids. Il freine, le soulève à bout de bras, tourne avec lui au bout de la lame, s'en débarrasse vers le ciel, et le tour d'après passe à plat
    T = 1.7
    bras = dict(brasD=[-142, 28, 0], coudeD=3, epauleD=[18, 10], brasG=[-122, 2, 20], coudeG=48)
    court = pose(LIBRE, depl=[0, 40, -76], bassin=[34, 0, 14], dos=[6, 0, 8], torse=[6, 0, 34], tete=[-38, 0, -50], poing=1, **bras)
    gauche = dict(cuisseG=[-94, 4, 0], genouG=62, piedG=[0], cuisseD=[28, 4, 0], genouD=20, piedD=[54])
    droite = dict(cuisseD=[-94, 4, 0], genouD=62, piedD=[0], cuisseG=[28, 4, 0], genouG=20, piedG=[54])
    passe_g = dict(cuisseG=[-26, 4, 0], genouG=26, piedG=[6], cuisseD=[-34, 4, 0], genouD=120, piedD=[40])
    passe_d = dict(cuisseD=[-26, 4, 0], genouD=26, piedD=[6], cuisseG=[-34, 4, 0], genouG=120, piedG=[40])
    pas = lambda jambes, **r: plus(pose(court, **jambes), **r)
    plante = pose(depl=[14, 110, -206], bassin=[28, 0, 24], dos=[8, 0, 8], torse=[10, 0, 24], tete=[-36, 0, -50], poing=1, pasG=[86, 300, 68], planteG=[0, 4, 0], pasD=[84, -190, 120], planteD=[48, 20, 0], **bras)
    freine = pose(depl=[0, -70, -210], bassin=[8, 0, 16], dos=[2, 0, 6], torse=[4, 0, 26], tete=[-18, 0, -40], poing=1, pasG=[110, 230, 84], planteG=[-20, 14, 0], pasD=[112, -110, 68], planteD=[0, 40, 0], **{**bras, 'brasD': [-108, 30, 0], 'brasG': [-96, 4, 20]})
    leve = pose(depl=[0, 0, -40], bassin=[-12, 0, 2], dos=[-10], torse=[-20, 0, 4], tete=[-24], poing=1, pasG=[98, 130, 90], planteG=[26, 14, 0], pasD=[98, -100, 92], planteD=[28, 34, 0],
                brasD=[-160, 8, 0], coudeD=4, epauleD=[4, 24], brasG=[-150, -10, 16], coudeG=26, epauleG=[4, 18])
    tient = pose(depl=[0, -70, -150], bassin=[-10, 0, 6], dos=[-6], torse=[-10, 0, 8], tete=[-6, 0, -6], poing=1, pasG=[104, 120, 84], planteG=[18, 14, 0], pasD=[104, -70, 68], planteD=[0, 34, 0],
                 brasD=[-78, 6, 0], coudeD=2, epauleD=[22, 2], brasG=[-76, -16, 20], coudeG=18, epauleG=[16, 0])
    lache = pose(depl=[0, 30, -70], bassin=[-8, 0, 14], dos=[-8, 0, 4], torse=[-18, 0, 12], tete=[-22, 0, -12], poing=1, pasG=[100, 150, 84], planteG=[18, 14, 0], pasD=[100, -90, 92], planteD=[28, 34, 0],
                 brasD=[-150, 20, 0], coudeD=4, epauleD=[8, 22], brasG=[-110, 30, 0], coudeG=30)
    ramasse = pose(depl=[-10, -20, -230], bassin=[30, 0, -44], dos=[10, 0, -10], torse=[12, 0, -34], tete=[-36, 0, 84], poing=1, pasG=[104, 130, 84], planteG=[-10, 10, 0], pasD=[110, -110, 68], planteD=[0, 44, 0],
                   brasD=[30, 78, 0], coudeD=4, epauleD=[-10, 8], brasG=[-80, 20, 24], coudeG=44)
    fauche = pose(depl=[6, 100, -226], bassin=[26, 4, 34], dos=[8, 2, 12], torse=[10, 4, 22], tete=[-32, -4, -58], poing=1, pasG=[104, 240, 68], planteG=[0, 14, 0], pasD=[96, -180, 112], planteD=[42, 20, 0],
                  brasD=[-76, 46, 10], coudeD=2, epauleD=[18, 4], brasG=[46, 62, 0], coudeG=26)
    ajout("Final broche", T, [(t / T, P) for t, P in [
        (0, pose(depl=[-10, 0, -190], bassin=[24, 0, -34], dos=[8, 0, -8], torse=[8, 0, -26], tete=[-30, 0, 64], poing=1, pasG=[84, 220, 88], planteG=[-10, 6, 0], pasD=[92, -150, 72], planteD=[6, 40, 0],
                 brasD=[24, 30, 0], coudeD=104, epauleD=[-14, 6], brasG=[-90, 10, 10], coudeG=30)),
        (.1, plante), (.16, plus(plante, depl=[0, 20, 20], bassin=[4, 0, 0])),
        (.23, pas(droite)), (.295, pas(passe_d, depl=[0, 0, -34])), (.36, pas(gauche)), (.425, pas(passe_g, depl=[0, 0, -34])), (.49, pas(droite, bassin=[2, 0, 0])),
        (.56, freine), (.63, plus(freine, depl=[0, -10, -40], bassin=[8, 0, -4], brasD=[10, 0, 0], brasG=[8, 0, 0])),
        (.74, leve), (.84, plus(leve, depl=[0, 0, -10], bassin=[-3, 0, 0], torse=[-4, 0, 0])),
        (.94, tient), (1.08, plus(tient, depl=[0, -10, 14], pasG=[0, -30, 30], brasD=[-4, 0, 0])), (1.24, plus(tient, depl=[0, -14, -20])),
        (1.33, lache), (1.43, ramasse), (1.52, fauche),
        (1.6, plus(fauche, depl=[-10, 20, -8], bassin=[0, 0, 26], dos=[0, 0, 4], torse=[2, 0, 14], tete=[0, 0, -30], brasD=[-4, -76, 20], coudeD=18)),
        (T, plus(g, depl=[0, 130, -20], pasG=[0, 130, 0], pasD=[0, 130, 0], brasD=[-20, -20, 0]))]], 9)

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
    # Embroché : il se plie autour de la lame, puis pend au bout, les bras et les jambes qui traînent. À partir de .5, soulevé : il est à plat ventre dessus, tout retombe de chaque côté
    plie = pose(LIBRE, bassin=[6, 0, 0], dos=[20], torse=[24], tete=[30], poing=-.3, brasG=[-86, 26, 0], brasD=[-74, 34, 0], coude=14, cuisseG=[-40, 12, 0], genouG=20, cuisseD=[-22, 14, 0], genouD=44, pied=[40])
    pend = pose(LIBRE, bassin=[-6, 0, 0], dos=[16], torse=[18], tete=[44], poing=.05, brasG=[-112, 16, 0], brasD=[-96, 22, 0], coude=10, cuisseG=[-46, 10, 0], genouG=24, cuisseD=[-30, 12, 0], genouD=36, pied=[36])
    ajout("Embroche", 1, [
        (0, plus(plie, bassin=[8, 0, 0], tete=[14, 0, 0], brasG=[-24, 0, 0], brasD=[-26, 0, 0], cuisse=[-24, 0, 0])),
        (.14, plie),
        (.3, plus(plie, brasG=[8, 10, 0], brasD=[-6, 4, 0], cuisseG=[14, 0, 0], genouG=16, cuisseD=[-14, 0, 0], tete=[-8, 6, 0])),
        (.44, plus(plie, brasG=[-6, 4, 0], brasD=[8, 8, 0], cuisseG=[-8, 0, 0], cuisseD=[10, 0, 0], tete=[4, -6, 0])),
        (.6, pend),
        (.8, plus(pend, brasG=[10, 4, 0], brasD=[-6, 0, 0], cuisseG=[-6, 0, 0], tete=[6, 4, 0])),
        (1, plus(pend, brasG=[-4, 0, 0], brasD=[8, 4, 0], cuisseD=[-8, 0, 0]))], 2)
    return C


def installer(animations):
    """À appeler après celles des coups : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
