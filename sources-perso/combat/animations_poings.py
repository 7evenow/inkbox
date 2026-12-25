"""D'autres coups à mains nues : de quoi composer des enchaînements qui ne se ressemblent pas.

Mêmes poses clés que animations_combat.py. Le corps alterne : un coup le tourne vers sa gauche, le suivant le ramène vers sa droite,
et l'élan de l'un sert à l'autre. Hauteurs et silhouettes changent aussi : le corps, la tête, le poing, la jambe, debout, accroupi, sur les mains.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus

# Où chaque coup touche, de 0 à 1 dans son animation. « Rafale », « Tornade » et « Air rafale » : le premier de leurs coups.
IMPACT = {"Gauche": .28, "Foie": .34, "Haut": .4, "Talon": .46, "Rafale": .13, "Tornade": .34, "Air rafale": .2, "Air talon": .46}


def avance(P, de, **r):
    """La même pose, tant de pixels plus loin en avant."""
    return plus(P, depl=[0, de, 0], pasG=[0, de, 0], pasD=[0, de, 0], **r)


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ---------------------------------------------------------------- au sol
    # Le gauche, sec : il part de la garde, sans élan, et revient aussi vite. Le droit est déjà armé derrière
    touche = pose(depl=[-6, 92, -96], bassin=[16, 0, -46], dos=[8, 0, -14], torse=[10, 0, -34], tete=[-20, 0, 88], poing=1, pasG=[66, 214, 68], planteG=[0, -6, 0], pasD=[84, -116, 92], planteD=[26, 30, 0],
                  brasG=[-112, -4, 74], coudeG=3, epauleG=[26, 6], brasD=[-14, 22, 0], coudeD=128)
    ajout("Gauche", .38, [
        (0, GARDE),
        (.12, plus(GARDE, depl=[4, 6, -14], bassin=[2, 0, 12], torse=[2, 0, 10], tete=[-2, 0, -14], brasG=[10, 8, 0], coudeG=22, pasG=[0, 30, 14])),
        (.28, touche),
        (.42, plus(touche, depl=[0, 6, 0], torse=[2, 0, -5], tete=[0, 0, 5])),
        (.64, plus(touche, depl=[0, -14, -4], bassin=[0, 0, 4], brasG=[34, 14, -44], coudeG=70, brasD=[20, 8, 0])),
        (1, pose(depl=[-6, 60, -96], bassin=[12, 0, -44], dos=[6, 0, -12], torse=[8, 0, -30], tete=[-16, 0, 76], poing=1, pasG=[70, 170, 68], planteG=[0, 6, 0], pasD=[84, -90, 84], planteD=[16, 34, 0],
                 brasD=[26, 36, 0], coudeD=126, brasG=[-70, 16, 20], coudeG=66))], vent=6)

    # Au foie : il plonge sous la garde, vers sa gauche, puis remonte en vrillant, le coude collé au corps
    plonge = pose(depl=[40, 60, -206], bassin=[26, 16, 44], dos=[12, 8, 14], torse=[14, 12, 30], tete=[-28, -18, -80], poing=1, pasG=[96, 160, 68], planteG=[0, 24, 0], pasD=[84, -70, 114], planteD=[38, 18, 0],
                  brasG=[26, 40, 0], coudeG=92, epauleG=[-10, -8], brasD=[-70, 8, 26], coudeD=112)
    touche = pose(depl=[-10, 140, -150], bassin=[18, -6, -30], dos=[8, -4, -14], torse=[10, -6, -34], tete=[-22, 8, 70], poing=1, pasG=[90, 196, 88], planteG=[24, -44, 0], pasD=[92, -10, 70], planteD=[2, 34, 0],
                  brasG=[-34, 46, -26], coudeG=84, epauleG=[22, -4], brasD=[-44, 14, 16], coudeD=126)
    ajout("Foie", .5, [
        (0, avance(GARDE, 40, bassin=[0, 0, 40], torse=[0, 0, 20], tete=[0, 0, -60])),
        (.17, plonge),
        (.34, touche),
        (.46, plus(touche, depl=[-8, 8, 26], bassin=[-6, -2, -14], torse=[-4, 0, -14], tete=[2, 0, 24], brasG=[-26, 4, 0])),
        (.66, plus(touche, depl=[-10, 6, 30], bassin=[-4, 0, -16], torse=[-2, 0, -12], tete=[0, 0, 22], brasG=[-10, -10, 0], coudeG=24)),
        (1, pose(depl=[-14, 110, -112], bassin=[14, 0, -58], dos=[8, 0, -12], torse=[10, 0, -28], tete=[-18, 0, 90], poing=1, pasG=[84, 180, 68], planteG=[0, -20, 0], pasD=[92, 10, 76], planteD=[8, 40, 0],
                 brasG=[-66, 6, 0], coudeG=100, brasD=[24, 36, 0], coudeD=100))], vent=6)

    # À la tête : planté sur le pied gauche, la hanche s'ouvre, et la jambe fauche à hauteur de visage
    fauche = pose(caleD=0, depl=[6, 76, -14], bassin=[-8, 40, 86], dos=[2, 8, 4], torse=[6, 10, 4], tete=[2, -32, -62], poing=1, pasG=[58, 110, 96], planteG=[28, 92, 0], cuisseD=[-14, 66, 0], genouD=3, piedD=[24],
                  brasG=[-70, 34, 0], coudeG=86, brasD=[34, 56, 0], coudeD=24)
    ajout("Haut", .62, [
        (0, avance(GARDE, 60, bassin=[0, 0, -26], torse=[0, 0, -10], tete=[0, 0, 36])),
        (.2, pose(caleD=0, depl=[4, 80, -84], bassin=[10, 12, 6], dos=[8, 2, 0], torse=[12, 2, -8], tete=[-18, -10, 6], poing=1, pasG=[60, 120, 70], planteG=[4, 24, 0], cuisseD=[-84, 46, 0], genouD=122, piedD=[12],
                  brasG=[-80, 26, 0], coudeG=88, brasD=[-16, 40, 0], coudeD=84)),
        (.4, fauche),
        (.5, plus(fauche, depl=[-4, 6, 0], bassin=[0, -4, 30], tete=[0, 4, -10], planteG=[0, 18, 0], cuisseD=[4, -2, 0], genouD=6)),
        (.7, pose(caleD=0, depl=[-4, 100, -74], bassin=[8, 12, 96], dos=[6], torse=[10, 0, -20], tete=[-14, -10, -50], poing=1, pasG=[62, 110, 72], planteG=[8, 84, 0], cuisseD=[-66, 34, 0], genouD=96, piedD=[8],
                  brasG=[-50, 40, 0], coudeG=80, brasD=[6, 50, 0], coudeD=60)),
        (1, pose(depl=[-6, 130, -96], bassin=[14, 0, 30], dos=[8, 0, 6], torse=[10, 0, 14], tete=[-18, 0, -44], poing=1, pasG=[80, 90, 74], planteG=[8, 30, 0], pasD=[78, 230, 68], planteD=[0, 6, 0],
                 brasG=[-30, 40, 0], coudeG=96, brasD=[-50, 20, 10], coudeD=100))], vent=8)

    # Le talon : la jambe monte droit au ciel, reste là un instant, et tombe comme une hache
    ciel = pose(caleD=0, depl=[0, 60, 6], bassin=[-26, 8, 14], dos=[-2], torse=[0, 0, -6], tete=[16, -4, -6], poing=.9, pasG=[44, 60, 108], planteG=[38, 34, 0], cuisseD=[-158, 6, 0], genouD=3, piedD=[-16],
                brasG=[-20, 74, 0], coudeG=30, brasD=[30, 66, 0], coudeD=20)
    ajout("Talon", .74, [
        (0, avance(GARDE, 40)),
        (.14, pose(depl=[0, 60, -150], bassin=[22, 0, -14], dos=[8], torse=[12, 0, -8], tete=[-30, 0, 20], poing=1, pasG=[66, 130, 68], planteG=[0, 10, 0], pasD=[78, -90, 108], planteD=[38, 20, 0], brasG=[-40, 40, 0], coudeG=60, brasD=[-60, 40, 0], coudeD=60)),
        (.3, plus(ciel, depl=[0, 0, -14], bassin=[6, 0, -8], cuisseD=[26, 0, 0])),
        (.4, ciel),
        (.46, pose(caleD=0, depl=[0, 84, -10], bassin=[-12, 6, 18], dos=[4], torse=[8, 0, -8], tete=[4, 0, -12], poing=1, pasG=[46, 60, 88], planteG=[20, 36, 0], cuisseD=[-116, 4, 0], genouD=2, piedD=[-20],
                   brasG=[-50, 60, 0], coudeG=50, brasD=[44, 54, 0], coudeD=24)),
        (.55, pose(caleD=.6, depl=[0, 130, -130], bassin=[18, 0, 22], dos=[10], torse=[16, 0, -4], tete=[-30, 0, -18], poing=1, pasG=[62, 20, 96], planteG=[32, 26, 0], cuisseD=[-66, 4, 0], genouD=20, piedD=[-6], pasD=[66, 280, 68], planteD=[-8, 4, 0],
                   brasG=[20, 56, 0], coudeG=40, brasD=[50, 46, 0], coudeD=30)),
        (.74, pose(depl=[0, 150, -138], bassin=[24, 0, 16], dos=[10], torse=[14, 0, 0], tete=[-32, 0, -14], poing=1, pasG=[74, 20, 100], planteG=[34, 24, 0], pasD=[68, 280, 68], planteD=[0, 4, 0],
                   brasG=[0, 50, 0], coudeG=60, brasD=[30, 46, 0], coudeD=54)),
        (1, avance(GARDE, 130))], vent=8)

    # La rafale : bas sur ses jambes, les épaules comme des pistons, cinq coups, puis un pas immense et le droit avec tout son poids
    assise = pose(depl=[0, 80, -158], bassin=[20], dos=[8], torse=[10], tete=[-32], poing=1, pasG=[100, 190, 68], planteG=[0, 18, 0], pasD=[102, -130, 86], planteD=[20, 32, 0], bras=[14, 40, 0], coude=120, epaule=[-10, 6])
    droite = plus(assise, depl=[8, 16, -4], bassin=[0, 0, 18], torse=[2, 0, 32], tete=[-2, 0, -46], brasD=[-124, -42, 62], coudeD=-116, epauleD=[36, 2])
    gauche = plus(assise, depl=[-8, 18, -4], bassin=[0, 0, -18], torse=[2, 0, -32], tete=[-2, 0, 46], brasG=[-124, -42, 62], coudeG=-116, epauleG=[36, 2])
    fonce = pose(depl=[0, 210, -164], bassin=[24, 0, 44], dos=[10, 0, 14], torse=[12, 0, 34], tete=[-28, 0, -86], poing=1, pasG=[86, 360, 68], planteG=[0, 8, 0], pasD=[72, -110, 124], planteD=[52, 14, 0],
                 brasD=[-112, -4, 74], coudeD=2, epauleD=[28, 6], brasG=[50, 30, 0], coudeG=112)
    ajout("Rafale", .92, [
        (0, avance(GARDE, 40)),
        (.06, plus(assise, bassin=[0, 0, -14], torse=[0, 0, -20], tete=[0, 0, 30], brasD=[14, 0, 0])),
        (.13, droite), (.22, gauche), (.31, plus(droite, depl=[0, 8, 0])), (.4, plus(gauche, depl=[0, 12, 0])), (.49, plus(droite, depl=[0, 16, 0], tete=[0, 4, 0])),
        (.58, plus(assise, depl=[-10, -30, -26], bassin=[-2, 0, -44], torse=[-2, 0, -36], tete=[0, 0, 70], brasD=[24, 0, 0], brasG=[-90, -10, 20], coudeG=-70)),
        (.68, fonce),
        (.76, plus(fonce, depl=[0, 14, -4], torse=[2, 0, 6], tete=[0, 0, -6])),
        (1, avance(GARDE, 190))], vent=7)

    # ---------------------------------------------------------------- pour finir, entouré
    # La tornade : il plonge sur ses mains et tourne la tête en bas, les jambes grandes ouvertes
    mains = pose(LIBRE, depl=[0, 40, 116], bassin=[178, 0, 0], dos=[-6], torse=[-8], tete=[-34], poing=-.4, brasG=[-172, 22, 0], brasD=[-172, 22, 0], coude=8, epaule=[0, 22],
                 cuisseG=[-14, 78, 0], genouG=4, piedG=[30], cuisseD=[10, 74, 0], genouD=4, piedD=[30])
    ajout("Tornade", 1.12, [
        (0, GARDE),
        (.12, pose(depl=[0, 40, -210], bassin=[44, 0, -60], dos=[16], torse=[18, 0, -16], tete=[-34, 0, 30], poing=-.2, pasG=[74, 90, 68], pasD=[84, -60, 92], planteD=[26, 20, 0], brasG=[-90, 20, 0], brasD=[-70, 30, 0], coude=14)),
        (.22, pose(LIBRE, depl=[0, 60, 10], bassin=[128, 0, 20], dos=[4], torse=[2], tete=[-36], poing=-.4, bras=[-164, 18, 0], coude=18, epaule=[0, 16], cuisseG=[-40, 40, 0], genouG=60, cuisseD=[20, 50, 0], genouD=30, pied=[34])),
        (.34, plus(mains, bassin=[0, 0, 170])),
        (.46, plus(mains, bassin=[0, 0, 350], depl=[0, 0, 6])),
        (.58, plus(mains, bassin=[0, 0, 530])),
        (.7, plus(mains, bassin=[2, 0, 690], cuisseG=[-20, -20, 0], cuisseD=[-20, -20, 0], genou=30)),
        (.82, pose(LIBRE, depl=[0, 30, 60], bassin=[262, 0, 720], dos=[14], torse=[14], tete=[-6], poing=.1, bras=[-90, 40, 0], coude=30, cuisse=[-92, 14, 0], genou=90, pied=[20])),
        (.91, pose(GARDE, depl=[0, 40, -200], bassin=[384, 0, 712], dos=[12], torse=[14, 0, -8], tete=[-36, 0, 22], poing=.7, brasG=[-36, 60, 0], coudeG=36, brasD=[0, 64, 0], coudeD=34)),
        (1, plus(GARDE, bassin=[360, 0, 720]))], vent=9)

    # ---------------------------------------------------------------- en l'air
    # Il pédale sur lui, couché sur le dos dans le vide : trois coups de pied, et le dernier des deux
    pedale = pose(LIBRE, depl=[0, 0, 0], bassin=[-46], dos=[12], torse=[18], tete=[30], poing=1, brasG=[-26, 62, 0], coudeG=70, brasD=[4, 72, 0], coudeD=50, cuisse=[-76, 6, 0], genou=112, pied=[6])
    droit = plus(pedale, bassin=[-4, 0, 16], torse=[0, 0, -8], cuisseD=[30, 0, 0], genouD=-110, piedD=[-22], cuisseG=[-24, 0, 0])
    gauche = plus(pedale, bassin=[-4, 0, -16], torse=[0, 0, 8], cuisseG=[30, 0, 0], genouG=-110, piedG=[-22], cuisseD=[-24, 0, 0])
    ajout("Air rafale", .82, [
        (0, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-16], poing=1, brasG=[-50, 30, 0], brasD=[-30, 36, 0], coude=86, cuisse=[-64, 8, 0], genou=96, pied=[22])),
        (.1, pedale),
        (.2, droit), (.31, gauche), (.42, plus(droit, depl=[0, 6, 6])),
        (.52, plus(pedale, depl=[0, -30, 0], bassin=[10, 0, 0], cuisse=[-26, 0, 0], genou=12)),
        (.62, plus(pedale, depl=[0, 50, 6], bassin=[-20, 0, 0], torse=[-6, 0, 0], cuisse=[42, -2, 0], genou=-110, pied=[-20], brasG=[30, 10, 0], brasD=[20, 10, 0], coude=-40)),
        (.72, plus(pedale, depl=[0, 56, 0], bassin=[-24, 0, 0], torse=[-6, 0, 0], cuisse=[44, -2, 0], genou=-108, pied=[-18], brasG=[34, 12, 0], brasD=[24, 12, 0], coude=-40)),
        (1, pose(LIBRE, bassin=[4], dos=[4], torse=[2], tete=[-10], poing=1, bras=[-90, 26, 0], coude=66, cuisseG=[-70, 8, 0], genouG=94, cuisseD=[-50, 8, 0], genouD=100, pied=[24]))], vent=8)
    # Un salto serré, et le talon l'écrase au sol avec toute la vitesse du tour
    frappe = pose(LIBRE, depl=[0, 20, 10], bassin=[316, 0, 6], dos=[10], torse=[14, 0, -6], tete=[22], poing=1, cuisseD=[-52, 0, 0], genouD=2, piedD=[-16], cuisseG=[-40, 14, 0], genouG=116, piedG=[34], brasG=[-16, 76, 0], coudeG=24, brasD=[30, 70, 0], coudeD=20)
    ajout("Air talon", .7, [
        (0, pose(LIBRE, bassin=[4], dos=[4], torse=[2], tete=[-10], poing=1, bras=[-90, 26, 0], coude=66, cuisseG=[-70, 8, 0], genouG=94, cuisseD=[-50, 8, 0], genouD=100, pied=[24])),
        (.14, pose(LIBRE, depl=[0, 0, 30], bassin=[40], dos=[-6], torse=[-10], tete=[-10], poing=.7, bras=[-176, 16, 0], coude=16, cuisse=[10, 6, 0], genou=40, pied=[48])),
        (.28, pose(LIBRE, depl=[0, 0, 40], bassin=[158], dos=[26], torse=[30], tete=[24], poing=1, bras=[-60, 16, 0], coude=90, cuisse=[-120, 5, 0], genou=124, pied=[34])),
        (.38, pose(LIBRE, depl=[0, 10, 30], bassin=[246, 0, 4], dos=[18], torse=[20], tete=[26], poing=1, bras=[-40, 50, 0], coude=50, cuisseD=[-64, 0, 0], genouD=14, piedD=[-6], cuisseG=[-104, 10, 0], genouG=126, piedG=[32])),
        (.46, frappe),
        (.56, plus(frappe, depl=[0, 6, -20], bassin=[26, 0, 0], tete=[-20, 0, 0], cuisseD=[12, 0, 0], cuisseG=[16, 0, 0])),
        (1, pose(LIBRE, bassin=[374], dos=[8], torse=[8], tete=[-12], poing=.6, brasG=[-36, 60, 0], brasD=[-28, 66, 0], coude=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=8)
    return C


def installer(animations):
    """À appeler après animations_combat : elles se calculent de la même façon."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
