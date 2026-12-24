"""La suite des gestes d'arme : ce que ses poings ne pourraient pas faire.

Une lame longue comme lui se manie avec tout le corps : il tourne avec elle, court derrière sa pointe, se laisse emporter par son poids.
Les tentacules, eux, partent des deux bras à la fois : il les ouvre, les croise, les fait tourner autour de lui, les tresse en massue.
Mêmes poses clés que animations_formes.py.
"""
from animations import LIBRE, cles, pose
from animations_combat import plus
from animations_formes import GARDE_LAME, GARDE_TENTACULES, LAME_CROISEE, LAME_HAUTE

# Où chaque coup touche, de 0 à 1 dans son animation. À garder d'accord avec coups-formes.ts.
IMPACT = {"Lame ruee": .42, "Lame vrille": .48, "Lame moisson": .46, "Lame air taille": .34, "Lame air vrille": .44, "Lame plongeon": .46,
          "Ciseaux": .48, "Toupie": .44, "Air fouet": .36, "Air ciseaux": .4, "Massue": .48}


def tourne(P, tour, **r):
    """La même pose, tournée de tant de degrés vers sa gauche, et de petits écarts."""
    return plus(P, **{**r, "bassin": [a + b for a, b in zip(r.get("bassin", [0, 0, 0]), [0, 0, tour])]})


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}

    def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
        fn = cles(suite, boucle, duree, tendu)
        fn.porte = True
        C[nom] = fn, duree, boucle, vent

    # ================================================================ la lame, au sol
    g = GARDE_LAME

    # De loin : il court plié en deux derrière sa pointe, la lame armée contre sa hanche, puis il s'ouvre en grand et la plante droit devant
    rue = pose(LIBRE, depl=[0, 70, -96], bassin=[44, 0, -30], dos=[10, 0, -8], torse=[10, 0, -26], tete=[-56, 0, 58], poing=1,
               brasD=[-6, 26, 0], coudeD=126, epauleD=[-16, 6], brasG=[-124, 6, 10], coudeG=16, epauleG=[16, 0],
               cuisseG=[-96, 6, 0], genouG=72, piedG=[6], cuisseD=[24, 6, 0], genouD=34, piedD=[52])
    plante = pose(depl=[0, 240, -190], bassin=[26, 0, 30], dos=[6, 0, 8], torse=[6, 0, 22], tete=[-30, 0, -56], poing=1,
                  pasG=[84, 410, 68], planteG=[0, 4, 0], pasD=[80, -180, 122], planteD=[52, 18, 0],
                  brasD=[-89, 90, 0], coudeD=2, epauleD=[10, 6], brasG=[56, 40, 0], coudeG=10, epauleG=[-14, 6])
    ajout("Lame ruee", .78, [
        (0, g),
        (.12, plus(rue, depl=[0, -30, -40], bassin=[-8, 0, 0])),
        (.24, rue),
        (.34, plus(rue, depl=[0, 20, 16], bassin=[4, 0, 0], brasD=[6, 0, 0], cuisseG=[10, 0, 0], genouG=-26, cuisseD=[10, 0, 0], genouD=16)),
        (.42, plante),
        (.52, plus(plante, depl=[0, 20, -10], bassin=[3, 0, 4], torse=[3, 0, 4])),
        (.64, plus(plante, depl=[0, 14, 0], brasD=[4, 0, 0])),
        # il l'arrache en se dévrillant : elle finit à sa gauche, prête pour le revers
        (.8, plus(LAME_CROISEE, depl=[0, 40, -30], bassin=[8, 0, 0], pasG=[0, 100, 0], brasD=[14, 10, 0])),
        (1, plus(LAME_CROISEE, depl=[0, 60, 0], pasG=[0, 60, 0], pasD=[0, 60, 0]))], vent=9)

    # Troisième coup : il part avec le poids de la lame, fait un tour entier en l'air, et elle retombe en travers d'eux
    fauche = pose(depl=[6, 150, -184], bassin=[28, 6, 30], dos=[8, 4, 10], torse=[12, 6, 20], tete=[-36, -6, -50], poing=1,
                  pasG=[96, 290, 68], planteG=[0, 14, 0], pasD=[88, -140, 116], planteD=[46, 20, 0],
                  brasD=[-62, 26, 0], coudeD=4, epauleD=[20, 0], brasG=[50, 66, 0], coudeG=24)
    vole = pose(LIBRE, depl=[0, 110, 120], bassin=[8, 14, 0], dos=[2, 6, 0], torse=[2, 10, 0], tete=[-12, -14, 40], poing=1,
                brasD=[-34, 96, 0], coudeD=4, epauleD=[0, 16], brasG=[-40, 70, 0], coudeG=34,
                cuisseG=[-74, 12, 0], genouG=108, piedG=[30], cuisseD=[18, 16, 0], genouD=70, piedD=[48])
    ajout("Lame vrille", .88, [
        (0, LAME_HAUTE),
        (.17, pose(depl=[-10, 60, -216], bassin=[30, 0, -72], dos=[12, 0, -12], torse=[12, 0, -34], tete=[-36, 0, 96], poing=1, pasG=[88, 200, 88], planteG=[-8, -30, 0], pasD=[100, -80, 68], planteD=[0, 50, 0],
                   brasD=[34, 74, 0], coudeD=8, epauleD=[-12, 10], brasG=[-76, 20, 20], coudeG=50)),
        (.26, tourne(vole, 40, depl=[0, -30, -60], tete=[0, 0, 20])),
        (.36, tourne(vole, 196)),
        (.43, tourne(vole, 316, depl=[0, 24, -90], tete=[0, 0, -20], brasD=[-10, -20, 0], cuisseG=[16, 0, 0], genouG=-50, genouD=-20)),
        (.48, tourne(fauche, 360)),
        (.58, tourne(fauche, 392, depl=[0, 6, -14], torse=[2, 0, 16], tete=[0, 0, -30], brasD=[14, -46, 0])),
        (.76, tourne(fauche, 390, depl=[0, 0, 14], torse=[0, 0, 14], tete=[0, 0, -30], brasD=[10, -46, 0], coudeD=14)),
        (1, tourne(LAME_CROISEE, 360, depl=[0, 20, 0], pasG=[0, 20, 0], pasD=[0, 20, 0]))], vent=9)

    # Entouré : au ras du sol, deux tours sur un pied, la lame grande ouverte. Tout ce qui est autour part avec
    ras = pose(caleD=0, depl=[0, 20, -196], bassin=[16, 10, 0], dos=[6, 6, 0], torse=[6, 10, 0], tete=[-24, -14, 50], poing=1, pasG=[40, 20, 72], planteG=[8, 0, 0],
               cuisseD=[-24, 62, 0], genouD=16, piedD=[26], brasD=[-46, 72, 0], coudeD=2, epauleD=[4, 8], brasG=[-10, 84, 0], coudeG=16)

    def rase(tour, **r):
        return tourne(ras, tour, planteG=[0, tour, 0], **r)
    ajout("Lame moisson", 1.16, [
        (0, g),
        (.16, pose(depl=[-20, -10, -210], bassin=[26, 0, -78], dos=[10, 0, -12], torse=[10, 0, -32], tete=[-34, 0, 100], poing=1, pasG=[78, 130, 84], planteG=[0, -40, 0], pasD=[104, -110, 68], planteD=[0, 40, 0],
                   brasD=[30, 80, 0], coudeD=8, epauleD=[-10, 10], brasG=[-84, 20, 24], coudeG=40)),
        (.26, rase(30, depl=[0, 0, -10])),
        (.36, rase(235)),
        (.46, rase(442)),
        (.57, rase(600, depl=[0, 0, 24])),
        (.68, rase(700, depl=[0, 0, 10])),
        # il freine, un genou presque au sol, la lame qui l'a dépassé
        (.78, tourne(LAME_CROISEE, 720, depl=[0, -90, -92], bassin=[12, 0, 10], torse=[8, 0, 0], tete=[-14, 0, 0], brasD=[20, -4, 0], pasD=[20, -90, 30], planteD=[20, 0, 0])),
        (.88, tourne(LAME_CROISEE, 720, depl=[0, -90, -84], bassin=[10, 0, 6], torse=[6, 0, 0], tete=[-12, 0, 0], brasD=[18, -4, 0], pasD=[20, -90, 30], planteD=[20, 0, 0])),
        (1, tourne(g, 720, depl=[0, 20, 0], pasG=[0, 20, 0], pasD=[0, 20, 0]))], vent=9)

    # ================================================================ la lame, en l'air
    # Un : cambré, la lame loin derrière, puis elle remonte en diagonale et l'emporte avec elle
    ramasse = pose(LIBRE, bassin=[10, 0, -40], dos=[2, 0, -10], torse=[0, 0, -34], tete=[-14, 0, 78], poing=1, brasD=[52, 60, 0], coudeD=6, epauleD=[-14, 8], brasG=[-90, 16, 20], coudeG=30,
                   cuisseG=[-84, 10, 0], genouG=100, piedG=[20], cuisseD=[-6, 14, 0], genouD=86, piedD=[40])
    ouvre = pose(LIBRE, depl=[0, 30, 0], bassin=[-4, 8, 36], dos=[-6, 6, 12], torse=[-10, 10, 28], tete=[-10, -8, -66], poing=1, brasD=[-116, 20, 0], coudeD=2, epauleD=[18, 12], brasG=[56, 62, 0], coudeG=14,
                 cuisseG=[-30, 22, 0], genouG=70, piedG=[34], cuisseD=[40, 14, 0], genouD=20, piedD=[52])
    ajout("Lame air taille", .5, [
        (0, plus(ramasse, bassin=[4, 0, 16], brasD=[-20, -10, 0], coudeD=30)),
        (.17, ramasse),
        (.34, ouvre),
        (.46, plus(ouvre, depl=[0, 6, 0], bassin=[-4, 4, 20], torse=[-4, 2, 10], tete=[0, 0, -24], brasD=[-34, -20, 0])),
        (.7, plus(ouvre, bassin=[0, 2, 18], torse=[0, 0, 8], tete=[0, 0, -20], brasD=[-30, -20, 0], coudeD=10, cuisseG=[-10, 0, 0], cuisseD=[-20, 0, 0], genouD=30)),
        (1, pose(LIBRE, bassin=[10, 0, 48], dos=[4, 0, 10], torse=[4, 0, 26], tete=[-16, 0, -78], poing=1, brasD=[-104, -24, 0], coudeD=26, epauleD=[16, 4], brasG=[10, 50, 0], coudeG=50,
                 cuisseG=[-70, 8, 0], genouG=92, piedG=[20], cuisseD=[-34, 8, 0], genouD=90, piedD=[32]))], vent=8)

    # Deux : couché dans l'air, il roule sur lui-même vers sa droite, et la lame trace un cercle entier autour de lui
    couche = pose(LIBRE, depl=[0, 20, 10], bassin=[20, -26, 0], dos=[4, -6, 0], torse=[4, -8, 0], tete=[-20, 12, -10], poing=1, brasD=[-30, 98, 0], coudeD=2, epauleD=[0, 16], brasG=[-24, 30, 0], coudeG=90,
                  cuisseG=[-48, 10, 0], genouG=84, piedG=[34], cuisseD=[-4, 22, 0], genouD=30, piedD=[48])
    ajout("Lame air vrille", .62, [
        (0, pose(LIBRE, bassin=[10, 0, 48], dos=[4, 0, 10], torse=[4, 0, 26], tete=[-16, 0, -78], poing=1, brasD=[-104, -24, 0], coudeD=26, epauleD=[16, 4], brasG=[10, 50, 0], coudeG=50,
                 cuisseG=[-70, 8, 0], genouG=92, piedG=[20], cuisseD=[-34, 8, 0], genouD=90, piedD=[32])),
        (.16, pose(LIBRE, bassin=[18, -10, 66], dos=[8, 0, 14], torse=[8, 0, 34], tete=[-22, 0, -96], poing=1, brasD=[-78, -40, 0], coudeD=50, epauleD=[20, 0], brasG=[-20, 40, 0], coudeG=84,
                   cuisse=[-86, 8, 0], genou=108, pied=[26])),
        (.3, tourne(couche, -70)),
        (.44, tourne(couche, -230)),
        (.58, tourne(couche, -350, bassin=[-4, 8, 0])),
        (.76, tourne(couche, -400, bassin=[-10, 20, 0], brasD=[-30, -20, 0], coudeD=20, genouD=40)),
        (1, pose(LIBRE, bassin=[-6, 0, -360], dos=[-6], torse=[-10], tete=[-14], poing=1, brasD=[-172, 16, 0], coudeD=40, epauleD=[0, 20], brasG=[-160, 6, 10], coudeG=56,
                 cuisseG=[-60, 8, 0], genouG=96, cuisseD=[-30, 8, 0], genouD=104, pied=[34]))], vent=8)

    # Trois : il monte la lame à deux mains au-dessus de lui, bascule, et tombe avec elle, la pointe la première
    dresse = pose(LIBRE, depl=[0, -10, 30], bassin=[-20], dos=[-16], torse=[-24], tete=[4], poing=1, brasD=[-198, 8, 0], coudeD=30, epauleD=[0, 26], brasG=[-190, -8, 10], coudeG=44, epauleG=[0, 20],
                  cuisseG=[10, 10, 0], genouG=100, cuisseD=[26, 10, 0], genouD=112, pied=[46])
    pique = pose(LIBRE, depl=[0, 20, 10], bassin=[30], dos=[16], torse=[20], tete=[-34], poing=1, brasD=[-56, -8, 0], coudeD=4, epauleD=[20, -8], brasG=[-60, -20, 24], coudeG=22, epauleG=[16, -6],
                 cuisseG=[-94, 14, 0], genouG=106, piedG=[30], cuisseD=[-72, 14, 0], genouD=116, piedD=[36])
    ajout("Lame plongeon", .7, [
        (0, pose(LIBRE, bassin=[-6], dos=[-6], torse=[-10], tete=[-14], poing=1, brasD=[-172, 16, 0], coudeD=40, epauleD=[0, 20], brasG=[-160, 6, 10], coudeG=56,
                 cuisseG=[-60, 8, 0], genouG=96, cuisseD=[-30, 8, 0], genouD=104, pied=[34])),
        (.26, dresse),
        (.34, plus(dresse, depl=[0, 0, 8], bassin=[-4], torse=[-4])),
        (.46, pique),
        (.6, plus(pique, depl=[0, 0, -10], bassin=[8], torse=[6], brasD=[14, 0, 0], brasG=[14, 0, 0])),
        (.8, plus(pique, brasD=[16, 6, 0], brasG=[10, 10, 0], cuisse=[14, 0, 0])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-12], poing=1, brasD=[20, 44, 0], coudeD=20, brasG=[-28, 60, 0], coudeG=40, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=8)

    # ================================================================ les tentacules, au sol
    g = GARDE_TENTACULES

    # Troisième coup : les deux bras s'ouvrent très loin derrière lui, la poitrine offerte, puis se croisent devant d'un seul claquement
    ouvert = pose(depl=[0, -60, -130], bassin=[-4], dos=[-14], torse=[-26], tete=[14], poing=-.3, pasG=[104, 150, 76], planteG=[-10, 16, 0], pasD=[108, -140, 68], planteD=[0, 40, 0],
                  bras=[50, 88, 0], coude=8, epaule=[-24, 12])
    croise = pose(depl=[0, 170, -200], bassin=[28], dos=[12], torse=[16], tete=[-38], poing=.8, pasG=[108, 320, 68], planteG=[0, 14, 0], pasD=[98, -130, 116], planteD=[46, 22, 0],
                  bras=[-116, -26, 30], coude=6, epaule=[30, 0])
    ajout("Ciseaux", .92, [
        (0, g),
        (.24, ouvert),
        (.36, plus(ouvert, depl=[0, -14, 14], torse=[-6], bras=[8, 4, 0])),
        (.48, croise),
        (.57, plus(croise, depl=[0, 14, -14], bassin=[4], bras=[14, -16, 0])),
        (.72, plus(croise, depl=[0, 4, 14], bras=[26, -10, 0], coude=16)),
        (1, plus(g, depl=[0, 110, 0], pasG=[0, 110, 0], pasD=[0, 110, 0]))], vent=8)

    # Entouré : il bondit en tournant, les deux bras grands ouverts, et ils fauchent en cercle comme une hélice
    helice = pose(LIBRE, depl=[0, 30, 70], bassin=[6], dos=[-2], torse=[-6], tete=[-6, 0, 30], poing=-.4, bras=[-24, 92, 0], coude=4, epaule=[4, 20],
                  cuisseG=[-78, 10, 0], genouG=112, piedG=[36], cuisseD=[8, 8, 0], genouD=24, piedD=[54])
    ajout("Toupie", 1.2, [
        (0, g),
        (.15, pose(depl=[0, 10, -230], bassin=[36, 0, -66], dos=[16, 0, -12], torse=[20, 0, -36], tete=[-44, 0, 90], poing=.6, pasG=[96, 130, 80], planteG=[0, -34, 0], pasD=[104, -90, 68], planteD=[0, 40, 0],
                   brasD=[40, 50, 0], coudeD=30, brasG=[-60, -26, 40], coudeG=60, epaule=[8, -4])),
        (.24, tourne(helice, 40, depl=[0, -10, -70])),
        (.34, tourne(helice, 240)),
        (.44, tourne(helice, 440)),
        (.55, tourne(helice, 606, depl=[0, 0, 10])),
        (.65, tourne(helice, 690, depl=[0, 0, -50], cuisseG=[30, 0, 0], genouG=-50)),
        (.74, plus(g, bassin=[14, 0, 720], depl=[0, 20, -100], torse=[8, 0, 0], tete=[-14, 0, 0], bras=[-20, 26, 0], pasG=[10, 60, 0], pasD=[10, -50, 0])),
        (.84, plus(g, bassin=[12, 0, 722], depl=[0, 20, -92], torse=[8, 0, 0], tete=[-14, 0, 0], bras=[-10, 16, 0], pasG=[10, 60, 0], pasD=[10, -50, 0])),
        (1, tourne(g, 720))], vent=9)

    # ================================================================ les tentacules, en l'air
    # Un : le bras droit claque de haut en bas, tout le corps se referme derrière lui
    ajout("Air fouet", .5, [
        (0, pose(LIBRE, bassin=[6, 0, -20], torse=[4, 0, -20], tete=[-14, 0, 40], poing=.2, brasD=[-20, 60, 0], coudeD=50, brasG=[-50, 40, 0], coudeG=30, cuisseG=[-80, 8, 0], genouG=96, piedG=[18], cuisseD=[-24, 8, 0], genouD=88, piedD=[34])),
        (.19, pose(LIBRE, bassin=[-16, 6, -34], dos=[-12, 4, -8], torse=[-20, 8, -26], tete=[0, -6, 62], poing=.3, brasD=[-196, 40, 0], coudeD=30, epauleD=[-8, 26], brasG=[-76, 30, 0], coudeG=16,
                   cuisseG=[-60, 10, 0], genouG=80, piedG=[20], cuisseD=[24, 12, 0], genouD=84, piedD=[46])),
        (.36, pose(LIBRE, depl=[0, 30, 0], bassin=[34, 0, 24], dos=[14, 0, 10], torse=[18, 0, 24], tete=[-46, 0, -44], poing=-.3, brasD=[-120, 0, 0], coudeD=2, epauleD=[28, 4], brasG=[50, 60, 0], coudeG=14,
                   cuisseG=[-40, 12, 0], genouG=90, piedG=[34], cuisseD=[14, 10, 0], genouD=40, piedD=[50])),
        (.52, pose(LIBRE, depl=[0, 34, 0], bassin=[44, 0, 40], dos=[18, 0, 10], torse=[22, 0, 24], tete=[-54, 0, -54], poing=-.1, brasD=[-56, -14, 0], coudeD=6, epauleD=[24, 0], brasG=[56, 66, 0], coudeG=14,
                   cuisseG=[-60, 12, 0], genouG=100, piedG=[30], cuisseD=[-4, 10, 0], genouD=60, piedD=[46])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[10], tete=[-22], poing=.2, bras=[10, 66, 0], coude=24, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-44, 8, 0], genouD=94, pied=[26]))], vent=8)

    # Deux : renversé en arrière, les deux bras partent de dehors et se referment sur lui, les jambes contrebalancent
    ajout("Air ciseaux", .6, [
        (0, pose(LIBRE, bassin=[14], dos=[8], torse=[10], tete=[-22], poing=.2, bras=[10, 66, 0], coude=24, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-44, 8, 0], genouD=94, pied=[26])),
        (.22, pose(LIBRE, depl=[0, -10, 0], bassin=[-22], dos=[-16], torse=[-28], tete=[8], poing=-.4, bras=[40, 98, 0], coude=6, epaule=[-24, 16], cuisseG=[14, 14, 0], genouG=80, cuisseD=[30, 14, 0], genouD=96, pied=[48])),
        (.4, pose(LIBRE, depl=[0, 40, 0], bassin=[28], dos=[16], torse=[24], tete=[-40], poing=.8, bras=[-116, -24, 30], coude=4, epaule=[30, 0], cuisseG=[-88, 16, 0], genouG=40, cuisseD=[-66, 18, 0], genouD=58, pied=[24])),
        (.54, pose(LIBRE, depl=[0, 44, 0], bassin=[34], dos=[18], torse=[26], tete=[-46], poing=.8, bras=[-96, -40, 34], coude=20, epaule=[28, -4], cuisseG=[-96, 14, 0], genouG=70, cuisseD=[-80, 16, 0], genouD=84, pied=[24])),
        (1, pose(LIBRE, bassin=[4], dos=[0], torse=[-4], tete=[-14], poing=.6, bras=[-130, 24, 0], coude=50, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-50, 8, 0], genouD=100, pied=[26]))], vent=8)

    # Trois : il lève les deux bras, ils se tressent en une seule masse, et tout son corps la jette au sol
    leve = pose(LIBRE, depl=[0, -10, 30], bassin=[-26], dos=[-20], torse=[-30], tete=[14], poing=1, bras=[-192, 4, 0], coude=10, epaule=[-4, 28], cuisseG=[24, 10, 0], genouG=92, cuisseD=[36, 10, 0], genouD=108, pied=[48])
    jette = pose(LIBRE, depl=[0, 40, 10], bassin=[50], dos=[24], torse=[32], tete=[-70], poing=1, bras=[-104, -14, 0], coude=2, epaule=[26, 0], cuisseG=[-70, 12, 0], genouG=60, cuisseD=[-50, 12, 0], genouD=76, pied=[36])
    ajout("Massue", .74, [
        (0, pose(LIBRE, bassin=[4], dos=[0], torse=[-4], tete=[-14], poing=.6, bras=[-130, 24, 0], coude=50, cuisseG=[-70, 8, 0], genouG=96, cuisseD=[-50, 8, 0], genouD=100, pied=[26])),
        (.24, leve),
        (.36, plus(leve, depl=[0, -4, 10], torse=[-6], bras=[-10, 0, 0])),
        (.48, jette),
        (.6, plus(jette, bassin=[14], torse=[4], bras=[40, 0, 0], cuisse=[-16, 0, 0])),
        (.78, plus(jette, bassin=[4], bras=[44, 10, 0], coude=10, cuisse=[-10, 0, 0])),
        (1, pose(LIBRE, bassin=[14], dos=[8], torse=[8], tete=[-12], poing=.3, bras=[0, 62, 0], coude=24, cuisseG=[-60, 8, 0], genouG=68, piedG=[8], cuisseD=[-34, 8, 0], genouD=70, piedD=[20]))], vent=8)
    return C


def installer(animations):
    """Ajoute ces animations à celles du perso."""
    avant = animations.clips
    animations.clips = lambda: avant() | clips()
