"""Animations du combat, la suite : de quoi varier les coups, finir un adversaire, et ce que fait celui qui les reçoit.

Mêmes temps et même garde que animations_combat.py. Chaque coup part d'une garde et y revient : ils s'enchaînent dans tous les ordres.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus

# Où chaque coup touche, de 0 à 1 dans son animation. « Lasso » : quand il lâche celui qu'il fait tourner.
IMPACT = {"Revers": .36, "Genou": .38, "Pied": .4, "Salto marteau": .54, "Genou saute": .4, "Coude": .42, "Balayage": .46, "Repousse": .36, "Appui": .36, "Lasso": .74}


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ---------------------------------------------------------------- pour varier l'enchaînement
    # Revers du droit : le bras replié contre lui se déplie comme un fouet
    touche = pose(depl=[-10, 110, -104], bassin=[12, 0, -8], dos=[6, 0, -4], torse=[8, 0, -16], tete=[-18, 0, 30], poing=1,
                  pasG=[78, 190, 68], planteG=[0, 0, 0], pasD=[80, -120, 100], planteD=[34, 26, 0],
                  brasD=[-86, 30, 0], coudeD=6, epauleD=[16, 8], brasG=[30, 34, 0], coudeG=100)
    ajout("Revers", .5, [
        (0, GARDE),
        (.18, pose(depl=[-6, 30, -122], bassin=[16, 0, 44], dos=[8, 0, 14], torse=[10, 0, 34], tete=[-20, 0, -88], poing=1, pasG=[78, 150, 68], planteG=[0, 16, 0], pasD=[78, -90, 92], planteD=[26, 20, 0],
                   brasD=[-84, -30, 40], coudeD=122, epauleD=[20, 0], brasG=[-30, 40, 0], coudeG=104)),
        (.36, touche),
        (.48, plus(touche, bassin=[0, 0, -12], torse=[0, 0, -14], tete=[0, 0, 24], brasD=[14, 36, 0], coudeD=6)),
        (.68, plus(touche, bassin=[2, 0, -16], torse=[2, 0, -12], tete=[-2, 0, 24], brasD=[34, 26, 0], coudeD=50, depl=[0, -10, 8])),
        (1, plus(GARDE, depl=[0, 80, 0], pasG=[0, 80, 0], pasD=[0, 80, 0]))], vent=7)

    # Genou : il attrape la tête des deux mains et la ramène sur son genou
    tire = pose(caleD=0, depl=[0, 130, -34], bassin=[-12, 0, 26], dos=[12, 0, 0], torse=[22, 0, -8], tete=[-6, 0, -18], poing=.9,
                pasG=[50, 130, 92], planteG=[26, 10, 0], cuisseD=[-122, 2, 0], genouD=126, piedD=[36],
                bras=[-52, 0, -14], coude=66, epaule=[8, 0])
    ajout("Genou", .54, [
        (0, GARDE),
        (.2, pose(depl=[0, 40, -100], bassin=[8, 0, -20], dos=[2, 0, 0], torse=[2, 0, -4], tete=[-12, 0, 24], poing=.1, pasG=[66, 130, 68], planteG=[0, 8, 0], pasD=[78, -130, 116], planteD=[44, 20, 0],
                  bras=[-124, 6, -8], coude=22, epaule=[16, 8])),
        (.38, tire),
        (.5, plus(tire, depl=[0, 6, 10], cuisseD=[-6, 0, 0], torse=[6, 0, 0], bras=[14, 6, 0])),
        (.72, pose(depl=[0, 100, -90], bassin=[14, 0, 10], dos=[8], torse=[10, 0, 0], tete=[-24, 0, -4], poing=.9, pasG=[64, 130, 68], planteG=[0, 10, 0], pasD=[80, 110, 124], planteD=[10, 10, 0],
                   brasG=[-40, 30, 0], coudeG=90, brasD=[-24, 30, 0], coudeD=100)),
        (1, plus(GARDE, depl=[0, 80, 0], pasG=[0, 80, 0], pasD=[0, 80, 0]))], vent=5)

    # Coup de pied droit devant : le genou monte, puis la jambe claque
    claque = pose(caleD=0, depl=[0, 40, -26], bassin=[-34, 6, 34], dos=[-2, 0, 0], torse=[6, 0, -12], tete=[12, -4, -22], poing=1,
                  pasG=[56, 60, 72], planteG=[4, 44, 0], cuisseD=[-74, 6, 0], genouD=3, piedD=[-14],
                  brasG=[-60, 34, 0], coudeG=86, brasD=[28, 52, 0], coudeD=40)
    ajout("Pied", .58, [
        (0, GARDE),
        (.22, pose(caleD=0, depl=[0, 40, -54], bassin=[-6, 0, 8], dos=[8], torse=[14, 0, -8], tete=[-16, 0, 0], poing=1, pasG=[60, 60, 68], planteG=[0, 24, 0], cuisseD=[-116, 8, 0], genouD=122, piedD=[-6],
                   brasG=[-70, 24, 0], coudeG=96, brasD=[-20, 34, 0], coudeD=96)),
        (.4, claque),
        (.5, plus(claque, depl=[0, 10, 4], bassin=[-4, 0, 4], genouD=3)),
        (.68, pose(caleD=0, depl=[0, 60, -44], bassin=[-4, 0, 14], dos=[6], torse=[12, 0, -6], tete=[-14, 0, -8], poing=1, pasG=[60, 60, 68], planteG=[0, 30, 0], cuisseD=[-96, 8, 0], genouD=104, piedD=[4],
                   brasG=[-60, 30, 0], coudeG=92, brasD=[0, 40, 0], coudeD=70)),
        (1, plus(GARDE, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=6)

    # ---------------------------------------------------------------- selon où est l'autre
    # Loin devant : il arrive en vol, le genou le premier
    vol = pose(LIBRE, depl=[0, 60, 170], bassin=[2, 0, 18], dos=[4], torse=[8, 0, 10], tete=[-14, 0, -26], poing=1, cuisseD=[-122, 4, 0], genouD=132, piedD=[40], cuisseG=[36, 6, 0], genouG=34, piedG=[50],
               brasG=[-96, 16, 0], coudeG=92, brasD=[46, 26, 0], coudeD=50)
    ajout("Genou saute", .62, [
        (0, pose(LIBRE, depl=[0, 40, -20], bassin=[34, 0, -10], dos=[8], torse=[8, 0, -14], tete=[-40, 0, 20], poing=1, cuisseG=[-70, 4, 0], genouG=70, piedG=[10], cuisseD=[30, 4, 0], genouD=40, piedD=[46],
                 brasG=[30, 24, 0], coudeG=60, brasD=[-60, 20, 0], coudeD=80)),
        (.2, pose(LIBRE, depl=[0, 50, 80], bassin=[22, 0, 0], dos=[4], torse=[2, 0, -6], tete=[-28, 0, 4], poing=1, cuisseG=[6, 4, 0], genouG=14, piedG=[50], cuisseD=[-40, 4, 0], genouD=112, piedD=[40],
                  brasG=[-40, 34, 0], coudeG=80, brasD=[10, 40, 0], coudeD=60)),
        (.4, vol),
        (.54, plus(vol, depl=[0, 0, -10], bassin=[4, 0, 4], cuisseD=[6, 0, 0], cuisseG=[-10, 0, 0], genouG=20)),
        (.76, pose(GARDE, depl=[0, 70, -170], bassin=[26, 0, -6], dos=[10], torse=[12, 0, -8], tete=[-34, 0, 20], brasG=[-40, 44, 0], coudeG=64, brasD=[10, 50, 0], coudeD=60, pasG=[80, 176, 68], pasD=[88, -60, 72])),
        (1, plus(GARDE, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=9)

    # Dans son dos : le jeu l'a déjà tourné vers lui, il part donc de dos, et le coude arrive avant ses yeux
    coude = pose(depl=[-20, 90, -108], bassin=[10, -8, 58], dos=[4, -4, 10], torse=[6, -6, 22], tete=[-10, 6, -84], poing=1,
                 pasG=[96, -40, 68], planteG=[0, 70, 0], pasD=[40, 170, 72], planteD=[0, -30, 0],
                 brasD=[-6, 88, 0], coudeD=142, epauleD=[10, 14], brasG=[-70, 10, -20], coudeG=116)
    ajout("Coude", .56, [
        (0, pose(LIBRE, depl=[0, 0, -70], bassin=[10, 0, 180], dos=[6], torse=[8, 0, 0], tete=[-12, 0, -40], poing=1, cuisseG=[-40, 10, 0], genouG=54, piedG=[-4], cuisseD=[8, 12, 0], genouD=46, piedD=[-24],
                 brasG=[-52, 22, 10], coudeG=92, brasD=[-30, 24, 0], coudeD=112)),
        (.2, pose(LIBRE, depl=[0, 20, -96], bassin=[16, 0, 146], dos=[8, 0, 10], torse=[10, 0, 20], tete=[-16, 0, -86], poing=1, cuisseG=[-46, 14, 0], genouG=66, piedG=[-6], cuisseD=[-14, 24, 0], genouD=60, piedD=[-22],
                  brasG=[-76, 10, 0], coudeG=100, brasD=[-76, -10, 0], coudeD=134)),
        (.42, coude),
        (.54, plus(coude, depl=[-6, 16, -6], bassin=[0, -4, -14], torse=[0, 0, -8], tete=[0, 0, 22], brasD=[0, 4, 0])),
        (.76, plus(GARDE, depl=[0, 60, -30], bassin=[4, 0, 16], pasG=[0, 40, 0], pasD=[0, 70, 0], brasD=[-10, 30, 0])),
        (1, plus(GARDE, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=6)

    # Plusieurs autour de lui : accroupi, une main au sol, sa jambe fait tout le tour
    fauche = pose(caleD=0, depl=[0, 20, -262], bassin=[16, 16, 96], dos=[14, 10, 0], torse=[16, 14, 10], tete=[-24, -20, -70], poing=.2,
                  pasG=[40, 10, 82], planteG=[24, 96, 0], cuisseD=[-30, 74, 0], genouD=2, piedD=[10],
                  brasG=[-34, 44, 0], coudeG=8, brasD=[-40, 84, 0], coudeD=24)
    ajout("Balayage", .76, [
        (0, GARDE),
        (.2, pose(caleD=0, depl=[0, 10, -214], bassin=[26, 0, -34], dos=[14], torse=[16, 0, -20], tete=[-34, 0, 44], poing=.4, pasG=[60, 40, 72], planteG=[8, -20, 0], cuisseD=[-50, 30, 0], genouD=100, piedD=[20],
                  brasG=[-50, 60, 0], coudeG=20, brasD=[10, 64, 0], coudeD=40)),
        (.34, plus(fauche, bassin=[0, 0, -76], tete=[0, 0, 56], planteG=[0, -70, 0], cuisseD=[-6, -6, 0], genouD=10)),
        (.46, fauche),
        (.62, plus(fauche, bassin=[0, 0, 124], tete=[0, 0, 50], planteG=[0, 124, 0])),
        (.78, pose(caleD=0, depl=[0, 20, -196], bassin=[22, 6, 306], dos=[14], torse=[14], tete=[-32, 0, 24], poing=.7, pasG=[64, 60, 72], planteG=[8, 310, 0], cuisseD=[-34, 40, 0], genouD=70, piedD=[10],
                   brasG=[-40, 50, 0], coudeG=50, brasD=[-10, 60, 0], coudeD=60)),
        (1, plus(GARDE, bassin=[0, 0, 360], planteG=[0, 360, 0]))], vent=8)

    # ---------------------------------------------------------------- pour finir
    # Salto marteau : un salto avant, et à la sortie la jambe droite s'abat tendue, avec toute la vitesse du tour
    frappe = pose(LIBRE, depl=[0, 110, 262], bassin=[318, 0, 6], dos=[10], torse=[14, 0, -6], tete=[22, 0, 0], poing=1, cuisseD=[-46, 0, 0], genouD=2, piedD=[-16], cuisseG=[-46, 14, 0], genouG=116, piedG=[34],
                  brasG=[-16, 76, 0], coudeG=24, brasD=[30, 70, 0], coudeD=20)
    ajout("Salto marteau", .94, [
        (0, GARDE),
        (.13, pose(depl=[0, 40, -214], bassin=[36, 0, -10], dos=[16], torse=[18, 0, -6], tete=[-46, 0, 14], poing=.6, pasG=[72, 110, 68], pasD=[78, -70, 82], planteD=[20, 20, 0], bras=[54, 24, 0], coude=24)),
        (.24, pose(LIBRE, depl=[0, 60, 110], bassin=[30, 0, 0], dos=[-4], torse=[-6], tete=[-20], poing=.6, bras=[-168, 14, 0], coude=16, cuisseG=[-8, 4, 0], genouG=16, cuisseD=[18, 4, 0], genouD=28, pied=[52])),
        (.36, pose(LIBRE, depl=[0, 80, 372], bassin=[142, 0, 0], dos=[26], torse=[30], tete=[24], poing=.9, bras=[-66, 16, 0], coude=84, cuisse=[-118, 5, 0], genou=122, pied=[34])),
        (.46, pose(LIBRE, depl=[0, 100, 380], bassin=[242, 0, 4], dos=[18], torse=[20], tete=[26], poing=1, bras=[-40, 50, 0], coude=50, cuisseD=[-58, 0, 0], genouD=14, piedD=[-6], cuisseG=[-104, 10, 0], genouG=126, piedG=[32])),
        (.54, frappe),
        (.6, plus(frappe, depl=[0, 14, -190], bassin=[34, 0, 0], tete=[-20, 0, 0], cuisseD=[-4, 0, 0], cuisseG=[24, 0, 0])),
        (.68, pose(depl=[0, 130, -258], bassin=[398, 0, 10], dos=[18], torse=[20, 0, 4], tete=[-52, 0, -10], poing=1, pasD=[72, 260, 68], pasG=[84, -110, 104], planteG=[38, 22, 0],
                   brasG=[40, 60, 0], coudeG=30, brasD=[50, 54, 0], coudeD=24)),
        (.82, pose(depl=[0, 130, -214], bassin=[390, 0, 8], dos=[14], torse=[16], tete=[-44, 0, -6], poing=1, pasD=[72, 260, 68], pasG=[84, -110, 100], planteG=[36, 22, 0],
                   brasG=[14, 52, 0], coudeG=56, brasD=[24, 46, 0], coudeD=56)),
        (1, plus(GARDE, bassin=[360, 0, 0], depl=[0, 80, 0], pasG=[0, 80, 0], pasD=[0, 80, 0]))], vent=9)

    # Un mur derrière l'autre : les deux paumes, avec tout son poids. Il y reste collé
    paumes = pose(depl=[0, 200, -140], bassin=[26, 0, 0], dos=[8], torse=[12], tete=[-38], poing=-.5, pasG=[70, 300, 68], planteG=[0, 4, 0], pasD=[70, -120, 118], planteD=[48, 12, 0],
                  bras=[-104, 2, -10], coude=6, epaule=[26, 4], main=[-58, 0, 0])
    ajout("Repousse", .66, [
        (0, GARDE),
        (.22, pose(depl=[0, -30, -176], bassin=[18, 0, 0], dos=[6], torse=[2], tete=[-24], poing=-.2, pasG=[74, 130, 90], planteG=[-10, 6, 0], pasD=[84, -130, 68], planteD=[0, 28, 0],
                   bras=[36, 22, 0], coude=128, main=[-50, 0, 0], epaule=[-10, 6])),
        (.36, paumes),
        (.54, plus(paumes, depl=[0, 14, -8], torse=[3, 0, 0], bras=[-12, 0, 0])),
        (1, plus(GARDE, depl=[0, 120, 0], pasG=[0, 120, 0], pasD=[0, 120, 0]))], vent=8)

    # Il lui grimpe dessus à pieds joints, pousse, et repart en salto arrière. Le jeu le recule pendant qu'il tourne
    ajout("Appui", .86, [
        (0, pose(LIBRE, depl=[0, 30, 10], bassin=[20], dos=[8], torse=[4], tete=[-26], poing=.7, bras=[-70, 30, 0], coude=50, cuisse=[-60, 6, 0], genou=84, pied=[14])),
        (.2, pose(LIBRE, depl=[0, 40, 150], bassin=[-34], dos=[16], torse=[20], tete=[12], poing=.6, bras=[-40, 60, 0], coude=40, cuisse=[-104, 6, 0], genou=112, pied=[-10])),
        (.36, pose(LIBRE, depl=[0, 40, 170], bassin=[-62], dos=[2], torse=[4], tete=[30], poing=.4, bras=[-20, 84, 0], coude=16, cuisse=[-34, 5, 0], genou=6, pied=[-4])),
        (.5, pose(LIBRE, depl=[0, 0, 210], bassin=[-150], dos=[-12], torse=[-18], tete=[-24], poing=.2, bras=[-120, 50, 0], coude=16, cuisse=[-14, 8, 0], genou=20, pied=[40])),
        (.64, pose(LIBRE, depl=[0, 0, 200], bassin=[-252], dos=[26], torse=[26], tete=[16], poing=.7, bras=[-60, 20, 0], coude=70, cuisse=[-112, 8, 0], genou=112, pied=[24])),
        (.78, pose(LIBRE, depl=[0, 0, 60], bassin=[-338], dos=[6], torse=[8], tete=[-14], poing=.4, bras=[-34, 66, 0], coude=28, cuisse=[-46, 8, 0], genou=46, pied=[14])),
        (.87, pose(GARDE, depl=[0, 0, -196], bassin=[-334, 0, -8], dos=[12], torse=[12, 0, -6], tete=[-36, 0, 18], brasG=[-40, 56, 0], coudeG=36, brasD=[-10, 62, 0], coudeD=36)),
        (1, plus(GARDE, bassin=[-360, 0, 0]))], vent=8)

    # Au fouet : il le tient au bout de son encre, le fait tourner autour de lui, et le lâche sur les autres
    tourne = pose(LIBRE, depl=[0, -20, -60], bassin=[-12, 0, 0], dos=[-2], torse=[-4], tete=[4], poing=1, bras=[-84, -14, 0], coude=8, epaule=[20, 0], cuisseG=[-40, 16, 0], genouG=44, piedG=[4], cuisseD=[-6, 18, 0], genouD=40, piedD=[-20])
    lache = pose(depl=[0, 170, -120], bassin=[28, 0, 380], dos=[10, 0, 6], torse=[14, 0, 14], tete=[-40, 0, -30], poing=.2, pasG=[72, 130, 82], planteG=[10, 0, 0], pasD=[60, 230, 68], planteD=[0, 0, 0],
                 brasD=[-112, 0, 10], coudeD=4, epauleD=[28, 6], brasG=[-96, 14, 0], coudeG=10)
    ajout("Lasso", 1.16, [
        (0, pose(GARDE, bras=[-88, 0, 0], coude=10, epaule=[20, 0])),
        (.14, pose(depl=[0, -60, -150], bassin=[-4, 0, -34], dos=[-2, 0, -6], torse=[-4, 0, -14], tete=[-4, 0, 48], poing=1, pasG=[80, 130, 84], planteG=[-14, 6, 0], pasD=[90, -120, 68], planteD=[0, 34, 0],
                   bras=[-66, -10, 0], coude=66)),
        (.3, plus(tourne, bassin=[0, 0, 50])),
        (.44, plus(tourne, bassin=[-4, 6, 160], depl=[0, 0, 16])),
        (.56, plus(tourne, bassin=[-2, 0, 262])),
        (.65, plus(tourne, bassin=[6, 0, 330], bras=[-40, 10, 0], coude=16, depl=[0, 40, 10])),
        (.74, lache),
        (.84, plus(lache, depl=[0, 10, -16], bassin=[8, 0, 6], bras=[34, 6, 0], tete=[-6, 0, 0])),
        (1, plus(GARDE, bassin=[0, 0, 360], depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))], vent=8)

    # ---------------------------------------------------------------- celui qui les reçoit
    # Il se couvre : les deux avant-bras devant le visage, tassé derrière
    bloque = pose(depl=[0, -10, -120], bassin=[20, 0, -8], dos=[12], torse=[14, 0, -4], tete=[-22, 0, 10], poing=1, pasG=[84, 100, 68], planteG=[0, 12, 0], pasD=[92, -120, 72], planteD=[6, 34, 0],
                  bras=[-86, -4, -24], coude=112, epaule=[18, 10])
    ajout("Bloque", 1.0, [(0, bloque), (.5, plus(bloque, depl=[6, 0, -10], torse=[2, 0, 2], bras=[3, 0, 0]))], True, 1)
    ajout("Bloque touche", .34, [
        (0, plus(bloque, depl=[0, -24, -6], torse=[-10, 0, 0], tete=[8, 0, 0], bras=[-10, 4, 0], coude=12)),
        (.3, plus(bloque, depl=[0, -60, -20], bassin=[-4, 0, 0], torse=[-4, 0, 0], pasG=[0, -40, 0], pasD=[0, -40, 0])),
        (1, plus(bloque, depl=[0, -60, 0], pasG=[0, -60, 0], pasD=[0, -60, 0]))], vent=2)
    # Le coup gardé lui ouvre les bras : tout devant lui est à découvert
    ouvert = pose(depl=[0, -70, -40], bassin=[-22, 0, 10], dos=[-14], torse=[-20, 0, 10], tete=[-22, 0, 0], poing=-.4, brasG=[-140, 60, 0], coudeG=30, brasD=[-120, 74, 0], coudeD=36,
                  pasG=[86, 90, 100], planteG=[-24, 14, 0], pasD=[92, -120, 68], planteD=[0, 30, 0])
    ajout("Garde cassee", .9, [
        (0, bloque),
        (.1, ouvert),
        (.3, plus(ouvert, depl=[0, -60, -20], bassin=[-4, 0, -6], pasG=[0, -190, -32], planteG=[24, 0, 0], brasG=[30, 20, 0], brasD=[20, 14, 0])),
        (.62, pose(depl=[-20, -150, -110], bassin=[20, 0, 0], dos=[14], torse=[20], tete=[16], poing=0, bras=[-10, 24, 0], coude=20, pasG=[90, -100, 68], pasD=[96, -210, 68], planteD=[0, 26, 0])),
        (1, plus(GARDE, depl=[0, -150, 0], pasG=[0, -150, 0], pasD=[0, -150, 0]))], vent=4)
    # Balayé : ses jambes partent, il bascule, et tombe à plat dos. « Ecrase » prend la suite
    ajout("Fauche", .46, [
        (0, pose(LIBRE, depl=[0, 0, -40], bassin=[6], dos=[6], torse=[8], tete=[-6], poing=.4, bras=[-20, 24, 0], coude=46, cuisseG=[-24, 6, 0], genouG=30, cuisseD=[4, 6, 0], genouD=30, pied=[4])),
        (.34, pose(LIBRE, depl=[0, 30, -60], bassin=[-48, 8, 6], dos=[10], torse=[14], tete=[24], poing=-.3, brasG=[-60, 80, 0], brasD=[-80, 66, 0], coude=14, cuisseG=[-46, 10, 0], genouG=12, cuisseD=[-24, 14, 0], genouD=20, pied=[20])),
        (1, pose(LIBRE, depl=[0, 60, -390], bassin=[-88], dos=[12], torse=[16], tete=[28], poing=.05, brasG=[-70, 74, 0], brasD=[-74, 82, 0], coude=16, cuisseG=[-74, 14, 0], genouG=22, cuisseD=[-56, 16, 0], genouD=10, pied=[36]))], vent=6)
    # Contre le mur : le dos claque, les bras s'ouvrent, puis il glisse jusqu'au sol
    ajout("Plaque", 1.0, [
        (0, pose(LIBRE, depl=[0, 0, 60], bassin=[-10], dos=[-10], torse=[-12], tete=[-26], poing=-.4, brasG=[-30, 96, 0], brasD=[-16, 104, 0], coude=24, cuisseG=[-26, 16, 0], genouG=30, cuisseD=[-6, 18, 0], genouD=26, pied=[34])),
        (.12, pose(LIBRE, depl=[0, 0, 60], bassin=[-4], dos=[-4], torse=[-4], tete=[22], poing=-.2, brasG=[-26, 80, 0], brasD=[-20, 86, 0], coude=30, cuisseG=[-34, 14, 0], genouG=40, cuisseD=[-12, 16, 0], genouD=34, pied=[30])),
        (.36, pose(LIBRE, depl=[0, 0, 0], bassin=[0], dos=[2], torse=[4], tete=[30], poing=.1, bras=[-14, 54, 0], coude=24, cuisseG=[-40, 12, 0], genouG=48, cuisseD=[-22, 14, 0], genouD=40, pied=[16])),
        (.78, pose(LIBRE, depl=[0, 0, -330], bassin=[-10, 0, 4], dos=[10], torse=[14, 4, 0], tete=[34, 6, 0], poing=.05, bras=[-8, 28, 0], coude=16, cuisseG=[-76, 18, 0], genouG=26, cuisseD=[-84, 14, 0], genouD=50, pied=[10])),
        (1, pose(LIBRE, depl=[0, 0, -336], bassin=[-12, 0, 6], dos=[12], torse=[16, 8, 0], tete=[38, 10, 0], poing=.05, bras=[-6, 24, 0], coude=14, cuisseG=[-74, 20, 0], genouG=20, cuisseD=[-82, 16, 0], genouD=46, pied=[10]))], vent=3)
    return C


def installer(animations):
    """À appeler après animations_combat : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
