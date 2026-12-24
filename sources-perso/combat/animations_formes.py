"""Animations de ses deux formes : le bras droit en lame, puis les deux bras en tentacules.

Mêmes poses clés que animations_coups.py. La lame et les tentacules ne sont pas dans le modèle : le jeu les fait pousser de ses bras,
et elles suivent leur mouvement avec du retard. Les gestes sont donc amples, partent des hanches, et le bras finit tendu.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus

# Où chaque coup touche, de 0 à 1 dans son animation. « Attrape » : quand il écrase au sol celui qu'il a saisi.
IMPACT = {"Lame taille": .4, "Lame revers": .38, "Lame fendoir": .52, "Fouette": .5, "Pique": .42, "Attrape": .7}
# Quand les tentacules crèvent ses bras, puis claquent au sol
ECLOSION = [.31, .64]

# La lame pend devant lui, en travers, la pointe près du sol : son poids lui tire l'épaule vers le bas
GARDE_LAME = pose(depl=[0, 0, -92], bassin=[10, 0, -10], dos=[8, 0, 4], torse=[10, 6, 8], tete=[-22, -6, 4], poing=1,
                  pasG=[84, 110, 68], planteG=[0, 14, 0], pasD=[98, -100, 72], planteD=[6, 40, 0],
                  brasD=[-24, 40, 0], coudeD=44, epauleD=[6, -4], brasG=[-24, 30, 10], coudeG=70)

# Là où finissent ses deux premiers coups, et d'où partent les suivants : la lame à sa gauche après la taille, puis au-dessus de son épaule droite après le revers
LAME_CROISEE = pose(depl=[-16, 130, -132], bassin=[16, -2, 62], dos=[8, 0, 14], torse=[12, -2, 34], tete=[-22, 2, -92], poing=1,
                    pasG=[92, 200, 68], planteG=[0, 30, 0], pasD=[80, -90, 90], planteD=[26, 30, 0],
                    brasD=[-78, -30, 30], coudeD=22, epauleD=[20, 0], brasG=[30, 56, 0], coudeG=64)
LAME_HAUTE = pose(depl=[8, 130, -110], bassin=[8, 2, -34], dos=[2, 0, -8], torse=[2, 4, -26], tete=[-18, -2, 64], poing=1, pasG=[84, 210, 68], planteG=[0, 0, 0], pasD=[94, -70, 84], planteD=[18, 44, 0],
                  brasD=[-146, 40, 0], coudeD=30, epauleD=[6, 20], brasG=[-50, 30, 10], coudeG=70)

# Les bras pendent loin du corps, les épaules hautes, le dos rond : ce sont eux qui le portent
GARDE_TENTACULES = pose(depl=[0, 0, -96], bassin=[18], dos=[12], torse=[14], tete=[-34], poing=.2,
                        pasG=[96, 70, 68], planteG=[0, 22, 0], pasD=[96, -70, 72], planteD=[6, 26, 0],
                        bras=[-8, 52, 0], coude=16, epaule=[4, 14])


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ la lame
    g = GARDE_LAME
    ajout("Garde lame", 1.5, [
        (0, g),
        (.3, plus(g, depl=[4, 4, -14], bassin=[2, 0, 2], torse=[3, 0, 3], tete=[-4, 0, -4], brasD=[-4, 3, 0], brasG=[4, 0, 0], coudeG=5)),
        (.55, plus(g, depl=[8, 0, -4], bassin=[1, 1, 0], torse=[-1, 0, -2], tete=[0, -1, 2], brasD=[3, -2, 0], brasG=[-4, 2, 0])),
        (.8, plus(g, depl=[4, -2, 6], bassin=[-2, 0, -2], torse=[-2, 0, -3], tete=[3, 0, 4], brasD=[5, 0, 0], brasG=[-2, 0, 0], coudeG=-4))], True, 1)

    # En courant ou en l'air, seuls ses bras viennent d'ici : la lame file derrière lui, la pointe basse
    c = pose(g, brasD=[58, 36, 0], coudeD=10, epauleD=[-12, 6])
    ajout("Lame en course", .62, [(0, c), (.25, plus(c, brasD=[-7, 3, 0], coudeD=4)), (.5, plus(c, brasD=[2, -3, 0])), (.75, plus(c, brasD=[-6, -2, 0], coudeD=5))], True)

    # Il serre son poing contre lui, puis jette le bras sur le côté, vers le bas : la lame en jaillit, déjà dans le bon sens
    ouvre = pose(depl=[-18, 10, -64], bassin=[2, 6, -22], dos=[-4, 4, -4], torse=[-6, 8, -14], tete=[-10, -8, 12], poing=1,
                 pasG=[92, 120, 68], planteG=[0, 12, 0], pasD=[104, -100, 68], planteD=[0, 44, 0],
                 brasD=[-26, 70, 0], coudeD=8, epauleD=[6, 14], brasG=[16, 48, 0], coudeG=50)
    ajout("Lame pousse", .86, [
        (0, plus(g, brasD=[0, -14, 0], coudeD=10)),
        (.24, pose(depl=[4, 34, -190], bassin=[34, 0, 14], dos=[18, 0, 4], torse=[22, 0, 12], tete=[-14, 0, -20], poing=1, pasG=[86, 120, 68], planteG=[0, 12, 0], pasD=[94, -100, 86], planteD=[20, 38, 0],
                   brasD=[-52, 14, 0], coudeD=96, epauleD=[14, -6], brasG=[-66, -6, 20], coudeG=92)),
        (.42, ouvre),
        (.54, plus(ouvre, depl=[-6, -6, -4], bassin=[-2, 2, -6], torse=[-3, 2, -5], brasD=[2, 8, 0], tete=[-2, 0, 6])),
        # le poids de la lame le rattrape : elle retombe devant lui
        (.76, plus(g, depl=[-4, 6, -40], bassin=[8, 2, 2], torse=[6, 2, 2], tete=[-8, 0, 0], brasD=[-4, 4, 0], coudeD=-4)),
        (1, g)], vent=3)

    # Un : il la jette derrière lui, puis fauche à plat de droite à gauche, tout son corps se dévrille avec elle
    touche = pose(depl=[10, 120, -150], bassin=[20, 4, 36], dos=[8, 2, 12], torse=[10, 4, 22], tete=[-26, -4, -60], poing=1,
                  pasG=[88, 232, 68], planteG=[0, 14, 0], pasD=[82, -150, 112], planteD=[42, 20, 0],
                  brasD=[-74, 46, 10], coudeD=6, epauleD=[18, 4], brasG=[40, 48, 0], coudeG=60)
    croise = LAME_CROISEE
    ajout("Lame taille", .62, [
        (0, g),
        (.22, pose(depl=[-10, -20, -152], bassin=[20, 0, -54], dos=[8, 0, -12], torse=[8, 2, -34], tete=[-24, 0, 92], poing=1, pasG=[80, 190, 92], planteG=[-10, 0, 0], pasD=[96, -130, 76], planteD=[10, 44, 0],
                   brasD=[30, 66, 0], coudeD=8, epauleD=[-8, 8], brasG=[-70, 30, 30], coudeG=54)),
        (.4, touche),
        (.53, plus(croise, depl=[0, 4, -8], brasD=[2, -10, 0])),
        (.72, plus(croise, brasD=[4, -14, 0], depl=[0, 0, 4])),
        (1, croise)], vent=8)

    # Deux : le revers. Il se dévrille dans l'autre sens, et la lame remonte à travers eux, de gauche à droite
    haut = pose(depl=[14, 160, -96], bassin=[4, 6, -12], dos=[0, 4, -6], torse=[-2, 8, -14], tete=[-14, -6, 28], poing=1,
                pasG=[88, 220, 68], planteG=[0, 6, 0], pasD=[94, -80, 100], planteD=[34, 40, 0],
                brasD=[-94, 14, 0], coudeD=4, epauleD=[16, 10], brasG=[24, 60, 0], coudeG=40)
    ouvert = plus(haut, depl=[4, -4, 6], bassin=[-2, 2, -30], dos=[0, 0, -6], torse=[-2, 2, -22], tete=[0, 0, 50], brasD=[-26, 64, 0])
    ajout("Lame revers", .58, [
        (0, croise),
        (.2, plus(croise, depl=[-6, 0, -44], bassin=[6, 0, 14], torse=[4, 0, 10], tete=[0, 0, -10], brasD=[12, -12, 0], coudeD=10)),
        (.38, haut),
        (.5, ouvert),
        (.72, plus(ouvert, depl=[0, -4, -8], bassin=[2, 0, -4], brasD=[-10, 4, 0], coudeD=8)),
        (1, LAME_HAUTE)], vent=8)

    # La fin : il s'envole, la lame passe derrière son dos, et il l'abat des deux mains jusque dans le sol
    fend = pose(depl=[0, 190, -176], bassin=[46, 0, 6], dos=[18, 0, 0], torse=[20, 0, -4], tete=[-56, 0, 2], poing=1,
                pasG=[84, 330, 68], planteG=[0, 4, 0], pasD=[86, -60, 104], planteD=[42, 24, 0],
                brasD=[-150, 6, 0], coudeD=4, epauleD=[20, 0], brasG=[-146, -14, 20], coudeG=26)
    ajout("Lame fendoir", 1.02, [
        (0, plus(g, brasD=[-110, 0, 0], depl=[0, 0, -10])),
        (.14, pose(depl=[0, 30, -214], bassin=[34, 0, -20], dos=[14, 0, -4], torse=[14, 0, -14], tete=[-42, 0, 34], poing=1, pasG=[80, 130, 68], pasD=[88, -90, 84], planteD=[20, 34, 0],
                   brasD=[40, 40, 0], coudeD=10, brasG=[30, 40, 0], coudeG=40)),
        (.28, pose(LIBRE, depl=[0, 80, 170], bassin=[6, 0, -14], dos=[-8, 0, -4], torse=[-12, 0, -10], tete=[-10, 0, 24], poing=1, cuisseG=[-70, 8, 0], genouG=100, piedG=[26], cuisseD=[20, 6, 0], genouD=50, piedD=[50],
                   brasD=[-170, 30, 0], coudeD=20, brasG=[-150, 10, 0], coudeG=30)),
        (.4, pose(LIBRE, depl=[0, 130, 250], bassin=[-14, 0, -4], dos=[-14], torse=[-20, 0, -4], tete=[14, 0, 6], poing=1, cuisseG=[-40, 10, 0], genouG=110, piedG=[40], cuisseD=[24, 8, 0], genouD=96, piedD=[50],
                  brasD=[-206, 8, 0], coudeD=40, brasG=[-196, -6, 10], coudeG=46)),
        (.47, pose(LIBRE, depl=[0, 170, 96], bassin=[26, 0, 0], dos=[8], torse=[12], tete=[-34, 0, 2], poing=1, cuisseG=[-80, 6, 0], genouG=60, piedG=[4], cuisseD=[10, 6, 0], genouD=60, piedD=[40],
                   brasD=[-184, 6, 0], coudeD=10, brasG=[-178, -10, 14], coudeG=26)),
        (.52, fend),
        (.6, plus(fend, depl=[0, 8, -26], bassin=[6, 0, 0], torse=[4, 0, 0], brasD=[6, 0, 0])),
        (.76, plus(fend, depl=[0, -2, 4])),
        (.88, plus(fend, depl=[0, -50, 50], bassin=[-24, 0, -16], torse=[-6, 0, -6], tete=[26, 0, 20], brasD=[90, 20, 0], brasG=[80, 30, 0], coudeG=40, pasG=[0, -20, 0])),
        (1, plus(g, depl=[0, 130, 0], pasG=[0, 130, 0], pasD=[0, 130, 0]))], vent=8)

    # ================================================================ les tentacules
    g = GARDE_TENTACULES
    ajout("Garde tentacules", 1.8, [
        (0, g),
        (.25, plus(g, depl=[8, 0, -12], bassin=[2, 2, 3], torse=[2, 1, 4], tete=[-3, -2, -5], brasG=[-6, 5, 0], brasD=[5, -3, 0], coudeG=6)),
        (.5, plus(g, depl=[0, 4, 4], bassin=[-2], torse=[-3], tete=[4], bras=[4, 4, 0])),
        (.75, plus(g, depl=[-8, 0, -10], bassin=[2, -2, -3], torse=[2, -1, -4], tete=[-3, 2, 5], brasG=[5, -3, 0], brasD=[-6, 5, 0], coudeD=6))], True, 1)

    # En courant ou en l'air, ses bras partent en arrière, et elles flottent derrière lui
    c = pose(g, bras=[40, 42, 0], coude=10, epaule=[-10, 10])
    ajout("Tentacules en course", .62, [(0, c), (.25, plus(c, brasG=[-10, 4, 0], brasD=[8, 0, 0])), (.5, c), (.75, plus(c, brasG=[8, 0, 0], brasD=[-10, 4, 0]))], True)

    # Il se referme sur ses bras, l'encre y bout ; elles crèvent d'un coup, le cambrent, montent très haut, et il les abat au sol
    serre = pose(depl=[0, 40, -214], bassin=[40, 0, -4], dos=[22], torse=[28, 0, 6], tete=[-2, 0, -6], poing=1, pasG=[92, 96, 68], planteG=[0, 18, 0], pasD=[92, -80, 88], planteD=[22, 26, 0],
                 brasG=[-66, -26, 30], brasD=[-54, -22, 30], coude=112, epaule=[16, -10])
    creve = pose(depl=[0, -10, -54], bassin=[-8], dos=[-14], torse=[-24], tete=[-22], poing=-.5, pasG=[108, 90, 68], planteG=[0, 24, 0], pasD=[108, -90, 72], planteD=[6, 32, 0],
                 bras=[34, 66, 0], coude=10, epaule=[-14, 14])
    monte = pose(depl=[0, 0, 26], bassin=[-6], dos=[-8], torse=[-14], tete=[2], poing=-.3, pasG=[104, 86, 94], planteG=[28, 24, 0], pasD=[104, -84, 98], planteD=[32, 30, 0],
                 bras=[-30, 146, 0], coude=14, epaule=[0, 30])
    abat = pose(depl=[0, 60, -222], bassin=[44], dos=[16], torse=[20], tete=[-50], poing=.2, pasG=[112, 150, 68], planteG=[0, 26, 0], pasD=[108, -110, 96], planteD=[32, 32, 0],
                bras=[-30, 76, 0], coude=4, epaule=[14, 0])
    ajout("Tentacules poussent", 1.15, [
        (0, plus(g, coude=10)),
        (.18, serre),
        (.29, plus(serre, depl=[0, 6, -18], bassin=[4], torse=[5], coude=8)),
        (.36, creve),
        (.42, plus(creve, depl=[0, -10, 8], torse=[-6], tete=[-6], bras=[6, 8, 0])),
        (.54, monte),
        (.57, plus(monte, depl=[0, -6, 6], torse=[-4], bras=[-6, 6, 0])),
        (.64, abat),
        (.7, plus(abat, depl=[0, 6, -18], bassin=[5], torse=[4])),
        (.84, plus(g, depl=[0, 6, 26], bassin=[-6], torse=[-6], tete=[8], bras=[4, 12, 0])),
        (1, g)], vent=3)

    # Le fouet : il s'enroule sur sa hanche droite, le bras loin derrière ; la hanche part d'abord, puis l'épaule, puis le bras, et tout se dévide à plat
    arme = pose(depl=[-34, -50, -176], bassin=[18, 0, -58], dos=[6, 0, -14], torse=[6, 0, -40], tete=[-18, 0, 100], poing=.4, pasG=[92, 170, 84], planteG=[-12, -14, 0], pasD=[106, -130, 68], planteD=[0, 58, 0],
                brasD=[44, 96, 0], coudeD=10, epauleD=[-20, 14], brasG=[-72, 0, 0], coudeG=36, epauleG=[12, 0])
    touche = pose(depl=[24, 110, -168], bassin=[22, 0, 36], dos=[8, 0, 14], torse=[12, 0, 34], tete=[-28, 0, -76], poing=-.2, pasG=[104, 240, 68], planteG=[0, 20, 0], pasD=[92, -150, 108], planteD=[40, 26, 0],
                  brasD=[-86, 34, 0], coudeD=4, epauleD=[24, 6], brasG=[48, 52, 0], coudeG=16, epauleG=[-12, 4])
    suit = plus(touche, depl=[8, 14, -14], bassin=[2, 0, 24], torse=[4, 0, 14], tete=[0, 0, -24], brasD=[6, -58, 0], coudeD=14)
    ajout("Fouette", .92, [
        (0, g),
        (.28, arme),
        (.35, plus(arme, depl=[4, 6, -12], bassin=[0, 0, -4], torse=[0, 0, -6], brasD=[4, 4, 0])),
        (.43, plus(arme, depl=[34, 70, 0], bassin=[2, 0, 74], torse=[2, 0, 6], tete=[0, 0, -66], pasG=[8, 60, -16], planteG=[12, 24, 0], brasD=[-20, 0, 0])),
        (.5, touche),
        (.6, suit),
        (.72, plus(suit, depl=[0, 4, 6], bassin=[0, 0, 4], brasD=[14, -4, 0], coudeD=12)),
        (1, plus(g, depl=[0, 80, 0], pasG=[0, 80, 0], pasD=[0, 80, 0]))], vent=6)

    # La pique : il s'efface, le bras droit armé derrière la tête, puis tout son corps se dévrille derrière la pointe. Le gauche part en arrière
    arme = pose(depl=[-30, -80, -160], bassin=[8, 0, -46], dos=[-2, 0, -10], torse=[-10, 0, -30], tete=[-10, 0, 78], poing=.6, pasG=[84, 170, 84], planteG=[-14, 4, 0], pasD=[104, -160, 68], planteD=[0, 58, 0],
                brasD=[34, 104, 0], coudeD=70, epauleD=[-16, 20], brasG=[-70, 14, 0], coudeG=24, epauleG=[12, 0])
    lance = pose(depl=[14, 230, -222], bassin=[46, 0, 34], dos=[8, 0, 10], torse=[10, 0, 26], tete=[-52, 0, -62], poing=-.4, pasG=[84, 400, 68], planteG=[0, 4, 0], pasD=[84, -190, 122], planteD=[52, 20, 0],
                 brasD=[-146, 8, 0], coudeD=2, epauleD=[32, 8], brasG=[66, 34, 0], coudeG=12, epauleG=[-14, 6])
    ajout("Pique", .95, [
        (0, g),
        (.2, plus(arme, depl=[0, 30, 34], brasD=[-20, -14, 0], coudeD=-10)),
        (.33, arme),
        (.37, plus(arme, depl=[0, -8, -14], torse=[-4, 0, -6], brasD=[6, 0, 0])),
        (.42, lance),
        (.48, plus(lance, depl=[0, 16, -8], bassin=[2, 0, 3])),
        (.59, plus(lance, depl=[0, 10, -4], brasD=[3, 0, 0])),
        (.74, pose(depl=[0, 130, -130], bassin=[14, 0, 0], dos=[4], torse=[2, 0, -6], tete=[-22, 0, 8], poing=.4, pasG=[92, 290, 68], planteG=[0, 14, 0], pasD=[92, -30, 84], planteD=[18, 26, 0], brasD=[-20, 70, 0], coudeD=30, brasG=[10, 60, 0], coudeG=20)),
        (1, plus(g, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))], vent=8)

    # Attrapé : le bras droit l'accroche, il s'assoit sur ses appuis pour l'arracher, saute avec lui, cambré, et l'abat de tout son poids
    jette = pose(depl=[10, 150, -150], bassin=[32, 0, 26], dos=[6, 0, 8], torse=[10, 0, 22], tete=[-40, 0, -48], poing=-.5, pasG=[92, 290, 68], planteG=[0, 6, 0], pasD=[92, -150, 104], planteD=[38, 26, 0],
                 brasD=[-118, 8, 0], coudeD=2, epauleD=[28, 4], brasG=[52, 44, 0], coudeG=16)
    tire = pose(depl=[-20, -110, -226], bassin=[2, 0, -34], dos=[4, 0, -6], torse=[8, 0, -26], tete=[-16, 0, 56], poing=1, pasG=[104, 170, 80], planteG=[-10, 14, 0], pasD=[112, -90, 68], planteD=[0, 50, 0],
                brasD=[-62, 26, 0], coudeD=40, epauleD=[-10, 6], brasG=[-50, 34, 0], coudeG=40)
    vole = pose(LIBRE, depl=[0, 20, 250], bassin=[-22, 0, -10], dos=[-14, 0, -4], torse=[-24, 0, -12], tete=[4, 0, 18], poing=1, brasD=[-176, 14, 0], coudeD=14, epauleD=[8, 30], brasG=[-30, 84, 0], coudeG=20,
                cuisseG=[-40, 12, 0], genouG=88, piedG=[30], cuisseD=[22, 14, 0], genouD=74, piedD=[40])
    abat = pose(depl=[0, 100, -258], bassin=[56, 0, 14], dos=[20, 0, 4], torse=[24, 0, 12], tete=[-72, 0, -20], poing=1, pasG=[112, 220, 68], planteG=[0, 18, 0], pasD=[104, -90, 110], planteD=[42, 26, 0],
                brasD=[-60, 4, 0], coudeD=4, epauleD=[22, 0], brasG=[44, 60, 0], coudeG=20)
    ajout("Attrape", 1.6, [
        (0, g),
        (.09, pose(depl=[-16, -50, -150], bassin=[12, 0, -36], dos=[0, 0, -8], torse=[-4, 0, -22], tete=[-14, 0, 60], poing=.4, pasG=[96, 130, 82], planteG=[-8, 0, 0], pasD=[98, -130, 68], planteD=[0, 50, 0], brasD=[52, 70, 0], coudeD=30, epauleD=[-14, 10], brasG=[-50, 20, 0], coudeG=40)),
        (.18, jette),
        (.26, plus(jette, depl=[0, -10, -6], bassin=[2, 0, -4], brasD=[6, 0, 0], coudeD=6)),
        (.36, tire),
        (.42, plus(tire, depl=[0, 40, 40], bassin=[-10, 0, 10], torse=[-16, 0, 8], brasD=[-60, -8, 0], coudeD=-20)),
        (.52, vole),
        (.6, plus(vole, depl=[0, 20, 26], bassin=[4], torse=[-6], brasD=[-10, 0, 0], cuisse=[-8, 0, 0])),
        (.7, abat),
        (.75, plus(abat, depl=[0, 8, -14], bassin=[4])),
        (.88, plus(abat, depl=[0, -20, 90], bassin=[-26], torse=[-10], tete=[26], brasD=[14, 26, 0], coudeD=16, brasG=[-24, 0, 0])),
        (1, plus(g, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=5)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
