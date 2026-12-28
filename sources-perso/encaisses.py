"""Ce que fait un perso qu'on joue quand un coup le touche : il recule, il bascule, il est soulevé ou fauché, il tape le sol et se relève.

Mêmes poses clés que animations.py. Deux façons de se tenir, « lui » et « elle » : les mêmes moments, jamais tout à fait les mêmes gestes.
Le jeu (simulation/mouvements/encaisser.ts) le déplace ; ici, il ne fait que se plier autour de ses hanches.
- « Choc recul », « Choc dos », « Choc cote » : sur ses pieds, le temps du coup.
- « Choc bascule », « Choc envol », « Choc balaye » : en l'air. Ce n'est pas le temps qui les mène, mais sa chute : 0 au départ, 0,5 au plus haut, 1 quand il touche.
- « Choc au sol » : il tape, rebondit, reste étendu. « Choc releve » : il repart.
Un coup de côté vient de sa gauche ; le miroir vient de sa droite.
"""
from animations import LIBRE, cles, miroir, pose

# Ce que dit une pose de ses hanches quand il est étendu : le sol le porte, à son point le plus bas.
AU_SOL = dict(depl=[0, 0, -395], sol=1)

# En garde, bas sur ses jambes : d'où tout part, et où tout revient.
GARDES = {
    "lui": pose(depl=[0, 0, -62], bassin=[10, 0, -14], dos=[8, 0, -4], torse=[9, 0, -10], tete=[-12, 0, 24], poing=1,
                pasG=[76, 96, 68], planteG=[0, 10, 0], pasD=[86, -104, 76], planteD=[12, 32, 0],
                brasG=[-46, 24, 8], coudeG=88, brasD=[-16, 26, 0], coudeD=114),
    "elle": pose(depl=[0, 6, -80], bassin=[16, 0, -18], dos=[10, 0, -4], torse=[10, 0, -12], tete=[-18, 0, 30], poing=1, epaule=[4, 10],
                 pasG=[104, 112, 68], planteG=[0, 14, 0], pasD=[106, -116, 82], planteD=[16, 40, 0],
                 brasG=[-62, 30, 12], coudeG=108, brasD=[-34, 34, 0], coudeD=122),
}


def pieds(g, d, tg=(0, 12, 0), td=(0, 16, 0)):
    return dict(pasG=list(g), planteG=list(tg), pasD=list(d), planteD=list(td))


def sur_ses_pieds(G):
    """Les trois coups qu'il encaisse debout."""
    # En pleine face : la tête claque, les bras s'ouvrent, un pied décroche, puis l'autre le rattrape.
    recul = [
        (0, G),
        (.1, pose(G, depl=[2, -46, -30], bassin=[-12, 0, -8], dos=[-16, 0, -4], torse=[-24, 3, -10], tete=[-42, 6, -14], poing=.2,
                  brasG=[-78, 52, 0], coudeG=40, brasD=[-62, 46, 0], coudeD=34, **pieds((90, 90, 68), (96, -150, 104), td=(30, 26, 0)))),
        (.3, pose(G, depl=[8, -86, -66], bassin=[-20, 3, -14], dos=[-10, 2, -6], torse=[-12, 6, -16], tete=[-14, 4, -18], poing=.2,
                  brasG=[-96, 62, 0], coudeG=26, brasD=[-40, 70, 0], coudeD=24, **pieds((102, 30, 110), (98, -230, 68), tg=(-18, 14, 0)))),
        (.55, pose(G, depl=[-6, -96, -116], bassin=[18, -3, -8], dos=[12, 0, -4], torse=[16, -3, -6], tete=[14, -6, 0], poing=.6,
                   brasG=[-30, 40, 0], coudeG=60, brasD=[-12, 46, 0], coudeD=56, **pieds((88, -30, 68), (100, -218, 68)))),
        (1, G)]
    # Dans le dos : le ventre part devant, la tête reste, et il court après son équilibre.
    dos = [
        (0, G),
        (.1, pose(G, depl=[0, 58, -36], bassin=[-8, 0, 0], dos=[-26, 0, 0], torse=[-28, 0, 4], tete=[-30, 0, 6], poing=.2,
                  brasG=[44, 40, 0], coudeG=30, brasD=[52, 34, 0], coudeD=26, **pieds((88, 96, 68), (96, -100, 96), td=(34, 24, 0)))),
        (.32, pose(G, depl=[-4, 108, -70], bassin=[30, -3, 8], dos=[14, 0, 4], torse=[8, -4, 8], tete=[-10, -6, 0], poing=.2,
                   brasG=[-88, 46, 0], coudeG=30, brasD=[-34, 62, 0], coudeD=30, **pieds((96, 120, 68), (104, 170, 120), td=(-10, 12, 0)))),
        (.58, pose(G, depl=[0, 118, -140], bassin=[38, 0, 0], dos=[20, 0, 0], torse=[20, 0, 0], tete=[-22, 0, 0], poing=.5,
                   brasG=[-58, 30, 0], coudeG=56, brasD=[-42, 36, 0], coudeD=60, **pieds((104, 130, 68), (110, 186, 68)))),
        (1, G)]
    # De sa gauche : la tête et les côtes partent à droite, la jambe droite passe derrière et le retient.
    cote = [
        (0, G),
        (.1, pose(G, depl=[-52, -6, -32], bassin=[0, -12, -16], dos=[-4, -18, -10], torse=[-8, -26, -22], tete=[-12, -38, -34], poing=.2,
                  brasG=[-22, 96, 0], coudeG=30, brasD=[-46, 22, 0], coudeD=72, **pieds((106, 60, 100), (100, -90, 68), tg=(-8, 16, 0)))),
        (.32, pose(G, depl=[-104, -20, -92], bassin=[6, -18, -28], dos=[4, -12, -12], torse=[2, -16, -24], tete=[6, -14, -18], poing=.3,
                   brasG=[-60, 84, 0], coudeG=26, brasD=[-18, 66, 0], coudeD=34, **pieds((-10, 20, 118), (188, -62, 68), tg=(0, 0, 0)))),
        (.58, pose(G, depl=[-96, -18, -134], bassin=[20, -6, -14], dos=[10, 6, -4], torse=[12, 8, -8], tete=[6, 12, 0], poing=.6,
                   brasG=[-38, 40, 0], coudeG=72, brasD=[-22, 44, 0], coudeD=66, **pieds((24, 82, 68), (182, -70, 68)))),
        (1, G)]
    return recul, dos, cote


def en_l_air(style, G):
    """Ses trois envols. L'instant 0 est celui du choc, 1 celui où le sol arrive."""
    elle = style == "elle"
    plat = pose(LIBRE, bassin=[-86, 0, 0], dos=[-2, 0, 0], torse=[-4, 0, 0], tete=[14, 0, 0], poing=.2, brasG=[-30, 68, 0], coudeG=30, brasD=[-20, 74, 0], coudeD=24,
                cuisseG=[-24, 14, 0], genouG=34, cuisseD=[-8, 16, 0], genouD=16, pied=[30])
    # Un coup qu'on ne pare pas : il se casse en deux autour, les pieds quittent le sol, et il part sur le dos.
    bascule = [
        (0, pose(LIBRE, depl=[0, -20, 10], bassin=[-6, 0, 0], dos=[22, 0, 0], torse=[30, 0, -8], tete=[30, 0, 0], poing=.3,
                 brasG=[-92, 22, 0], coudeG=24, brasD=[-82, 30, 0], coudeD=18, cuisseG=[-58, 8, 0], genouG=24, cuisseD=[-34, 12, 0], genouD=38, pied=[24])),
        (.3, pose(LIBRE, depl=[0, 0, 24], bassin=[-44, 0, -6], dos=[-10, 0, 0], torse=[-16, 0, -8], tete=[-30, 4, 0], poing=.1,
                  brasG=[-128, 42, 0], coudeG=20, brasD=[-104 if elle else -76, 60, 0], coudeD=14, cuisseG=[-88, 10, 0], genouG=18, cuisseD=[-52, 18, 0], genouD=56, pied=[36])),
        (.65, pose(LIBRE, depl=[0, 0, -90], bassin=[-72, 4 if elle else 0, -10 if elle else 0], dos=[-12, 0, 0], torse=[-12, 0, 0], tete=[-18, 0, 0], poing=.1,
                   brasG=[-140, 56, 0], coudeG=34, brasD=[-96, 78, 0], coudeD=22, cuisseG=[-70 if elle else -52, 18, 0], genouG=34, cuisseD=[-28, 22, 0], genouD=60, pied=[34])),
        (1, pose(plat, depl=[0, 0, -330], cuisseG=[-44, 14, 0], cuisseD=[-22, 16, 0], brasG=[-72, 66, 0], brasD=[-60, 72, 0]))]
    # Les pics sous lui : propulsé raide, puis il bat des bras et des jambes en criant, et retombe à la renverse.
    envol = [
        (0, pose(LIBRE, depl=[0, 0, 26], bassin=[-4, 0, 0], dos=[-14, 0, 0], torse=[-22, 0, 0], tete=[-34, 0, 0], poing=.1, brasG=[28, 30, 0], coudeG=16, brasD=[36, 26, 0], coudeD=14,
                 cuisseG=[6, 6, 0], genouG=10, cuisseD=[-4, 6, 0], genouD=20, pied=[46])),
        (.22, pose(LIBRE, depl=[0, 0, 36], bassin=[-18, 8, 10 if elle else 0], dos=[-14, 4, 0], torse=[-18, 6, 8], tete=[-36, 8, 0], poing=0,
                   brasG=[-154, 46, 0], coudeG=34, brasD=[-118, 64, 0], coudeD=58, cuisseG=[-66, 20, 0], genouG=88, cuisseD=[12, 16, 0], genouD=34, pied=[30])),
        (.45, pose(LIBRE, depl=[0, 0, 24], bassin=[-32, -8, -12 if elle else -4], dos=[-8, -4, 0], torse=[-10, -6, -10], tete=[-20, -12, 0], poing=0,
                   brasG=[-104, 90, 0], coudeG=60, brasD=[-160, 36, 0], coudeD=26, cuisseG=[-8, 26, 0], genouG=36, cuisseD=[-82 if elle else -68, 18, 0], genouD=92, pied=[24])),
        (.7, pose(LIBRE, depl=[0, 0, -30], bassin=[-58, 6, 8], dos=[-6, 0, 0], torse=[-6, 0, 6], tete=[4, 6, 0], poing=0,
                  brasG=[-140, 58, 0], coudeG=44, brasD=[-88, 86, 0], coudeD=52, cuisseG=[-58, 22, 0], genouG=64, cuisseD=[-30, 24, 0], genouD=30, pied=[30])),
        (1, pose(plat, depl=[0, 0, -320], cuisseG=[-48, 16, 0], cuisseD=[-26, 18, 0], brasG=[-96, 60, 0], brasD=[-80, 68, 0]))]
    # Fauché de sa gauche : les jambes filent d'un côté, le haut du corps bascule de l'autre, et il tombe de tout son long.
    balaye = [
        (0, pose(LIBRE, depl=[-18, 0, -16], bassin=[0, -24, -18], dos=[0, -14, -8], torse=[-4, -20, -18], tete=[-8, -30, -26], poing=.1,
                 brasG=[-30, 112, 0], coudeG=22, brasD=[-52, 24, 0], coudeD=48, cuisseG=[-14, 26, 0], genouG=18, cuisseD=[6, -6, 0], genouD=30, pied=[20])),
        (.35, pose(LIBRE, depl=[-20, 0, -10], bassin=[-6, -66, -30 if elle else -18], dos=[0, -8, -6], torse=[-4, -10, -12], tete=[4, 14, -12], poing=0,
                   brasG=[-84, 128, 0], coudeG=40, brasD=[-118, 36, 0], coudeD=20, cuisseG=[-30, 46, 0], genouG=28, cuisseD=[-12, 8, 0], genouD=66 if elle else 46, pied=[30])),
        (.7, pose(LIBRE, depl=[-10, 0, -130], bassin=[-40, -82, -16], dos=[-4, -4, 0], torse=[-6, -6, -8], tete=[4, 22, 0], poing=0,
                  brasG=[-104, 100, 0], coudeG=36, brasD=[-150, 26, 0], coudeD=28, cuisseG=[-46, 32, 0], genouG=42, cuisseD=[-22, 12, 0], genouD=30, pied=[30])),
        (1, pose(plat, depl=[0, 0, -320], bassin=[-72, -40, -10], tete=[14, 14, 0], brasG=[-60, 76, 0], cuisseG=[-30, 24, 0], cuisseD=[-12, 14, 0]))]
    return bascule, envol, balaye


def a_terre(style, G):
    """Il tape du dos, rebondit mollement, puis il repart : lui s'appuie sur un bras et passe par un genou, elle se jette sur ses pieds."""
    elle = style == "elle"
    plat = pose(LIBRE, **AU_SOL, bassin=[-88, 0, 0], dos=[-2, 0, 0], torse=[-4, 0, 0], tete=[24, 0, 0], poing=.15, brasG=[-6, 62, 0], coudeG=26, brasD=[-18, 70, 0], coudeD=40,
                cuisseG=[-12, 14, 0], genouG=26, cuisseD=[-4, 16, 0], genouD=10, pied=[34])
    choc = [
        (0, pose(plat, dos=[12, 0, 0], torse=[16, 0, 0], tete=[34, 0, 0], brasG=[-66, 58, 0], brasD=[-58, 66, 0], cuisseG=[-62, 16, 0], genouG=40, cuisseD=[-44, 18, 0], genouD=30)),
        (.2, plat),
        (.4, pose(plat, bassin=[-86, 0, 0], tete=[34, 0, 0], brasG=[-30, 56, 0], brasD=[-36, 62, 0], cuisseG=[-30, 14, 0], genouG=44, cuisseD=[-18, 16, 0], genouD=22)),
        (.66, plat),
        (1, pose(plat, tete=[20, -16, 0], brasG=[-4, 58, 0], coudeG=40, cuisseG=[-44, 14, 0], genouG=82, pied=[16]))]
    depart = choc[-1][1]
    if elle:
        # Les genoux à la poitrine, elle roule sur les épaules, puis claque des jambes et se retrouve debout.
        releve = [
            (0, depart),
            (.24, pose(LIBRE, depl=[0, -20, -318], sol=1, bassin=[-112, 0, 0], dos=[10, 0, 0], torse=[14, 0, 0], tete=[40, 0, 0], poing=.2, brasG=[-62, 30, 0], coudeG=104, brasD=[-62, 30, 0], coudeD=104,
                       cuisseG=[-118, 12, 0], genouG=96, cuisseD=[-108, 14, 0], genouD=88, pied=[30])),
            (.45, pose(LIBRE, depl=[0, 30, -150], bassin=[-52, 0, 0], dos=[-14, 0, 0], torse=[-16, 0, 0], tete=[10, 0, 0], poing=.6, brasG=[-84, 46, 0], coudeG=50, brasD=[-70, 52, 0], coudeD=44,
                       cuisseG=[-30, 14, 0], genouG=58, cuisseD=[-22, 18, 0], genouD=86, pied=[4])),
            (.66, pose(G, depl=[0, 20, -196], bassin=[34, 0, -10], dos=[18, 0, 0], torse=[20, 0, -6], tete=[-30, 0, 16], brasG=[-70, 40, 0], coudeG=70, brasD=[-20, 56, 0], coudeD=50,
                       **pieds((116, 76, 68), (118, -82, 68)))),
            (1, G)]
    else:
        # Il se redresse sur la main droite, ramène un genou sous lui, et se relève en poussant dessus.
        releve = [
            (0, depart),
            (.26, pose(LIBRE, depl=[0, 0, -356], sol=1, bassin=[-42, -10, -16], dos=[10, 0, 0], torse=[16, -10, -16], tete=[18, 0, 14], poing=.3, brasD=[52, 40, 0], coudeD=18, brasG=[-52, 22, 0], coudeG=70,
                       cuisseG=[-112, 12, 0], genouG=116, cuisseD=[-44, 22, 0], genouD=18, pied=[10])),
            (.38, pose(LIBRE, depl=[0, -6, -286], sol=1, bassin=[0, -8, -14], dos=[12, 0, 0], torse=[18, -6, -12], tete=[0, 0, 12], poing=.3, brasD=[34, 42, 0], coudeD=30, brasG=[-44, 28, 0], coudeG=76,
                       cuisseG=[-104, 14, 0], genouG=110, cuisseD=[-42, 18, 0], genouD=118, pied=[-6])),
            (.5, pose(G, depl=[0, -10, -262], sol=1, bassin=[26, 0, -10], dos=[16, 0, 0], torse=[20, 0, -8], tete=[-18, 0, 12], brasG=[-34, 34, 0], coudeG=80, brasD=[-6, 44, 0], coudeD=30,
                      poing=.4, **pieds((92, 74, 68), (92, -190, 134), td=(46, 14, 0)))),
            (.66, pose(G, depl=[0, -4, -196], bassin=[24, 0, -11], torse=[16, 0, -8], **pieds((86, 84, 68), (92, -150, 128), td=(28, 24, 0)))),
            (.74, pose(G, depl=[0, 0, -150], bassin=[22, 0, -12], torse=[14, 0, -8])),
            (1, G)]
    return choc, releve


def clips(style):
    """nom → (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    G = GARDES[style]
    recul, dos, cote = sur_ses_pieds(G)
    bascule, envol, balaye = en_l_air(style, G)
    choc, releve = a_terre(style, G)
    faits = {}

    def ajout(nom, duree, suite, vent=2):
        faits[nom] = cles(suite, False, duree), duree, False, vent

    envers = lambda suite: [(u, miroir(P)) for u, P in suite]
    ajout("Choc recul", .5, recul)
    ajout("Choc dos", .5, dos)
    ajout("Choc cote", .5, cote)
    ajout("Choc cote (miroir)", .5, envers(cote))
    ajout("Choc bascule", .5, bascule, 6)
    ajout("Choc envol", .7, envol, 7)
    ajout("Choc balaye", .45, balaye, 6)
    ajout("Choc balaye (miroir)", .45, envers(balaye), 6)
    ajout("Choc au sol", .45, choc, 0)
    ajout("Choc releve", .55, releve, 1)
    return faits
