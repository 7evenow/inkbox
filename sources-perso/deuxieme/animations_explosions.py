"""Les gestes du deuxième perso quand ses explosions la déplacent. Dans les airs, ses bras poussent toujours : jamais en croix.

Réglages des poses : voir animations.py. Bras : négatif devant ou en l'air, positif derrière. Cuisse : négatif, le genou monte.
"""
from animations import LIBRE, cles, pose

C = {}


def ajout(nom, duree, suite, boucle=False, vent=0, tendu=False):
    fn = cles(suite, boucle, duree, tendu)
    fn.porte = True
    C[nom] = fn, duree, boucle, vent


# La fin de chaque élan : ramassée, prête à chercher le sol. Ses bras restent près d'elle.
RETOMBE = pose(LIBRE, bassin=[8, 0, 4], dos=[8], torse=[8, 0, 4], tete=[2, 0, -4], brasG=[14, 26, 0], coudeG=64, brasD=[-22, 24, 0], coudeD=60, poing=.4,
               cuisseG=[-62, 8, 0], genouG=66, piedG=[4], cuisseD=[-14, 8, 0], genouD=52, piedD=[24])


def clips():
    # Vers l'avant : 0 les deux paumes claquent derrière ses hanches, la poitrine part la première ; .16 elle file, un genou devant ; .5 le recul lui ramène les bras ; 1 elle retombe
    ajout("Propulsion avant", .62, [
        (0, pose(LIBRE, bassin=[30, 0, -8], dos=[-14], torse=[-20, 0, -10], tete=[-16, 0, 14], brasG=[40, 26, 0], brasD=[36, 28, 0], coude=34, main=[-50, 0, 0], poing=0, epaule=[-14, 6],
                 cuisseG=[-40, 8, 0], genouG=88, piedG=[30], cuisseD=[10, 8, 0], genouD=70, piedD=[44])),
        (.1, pose(LIBRE, bassin=[44, 0, 6], dos=[-10], torse=[-12, 0, 8], tete=[-38, 0, -8], brasG=[66, 20, 0], brasD=[62, 22, 0], coude=4, main=[-74, 0, 0], poing=0, epaule=[-24, 4],
                  cuisseG=[-92, 6, 0], genouG=112, piedG=[34], cuisseD=[24, 6, 0], genouD=22, piedD=[52])),
        (.3, pose(LIBRE, bassin=[40, 0, 8], dos=[-6], torse=[-8, 0, 10], tete=[-34, 0, -10], brasG=[58, 22, 0], brasD=[54, 24, 0], coude=12, main=[-60, 0, 0], poing=.05, epaule=[-18, 4],
                  cuisseG=[-96, 6, 0], genouG=116, piedG=[30], cuisseD=[20, 6, 0], genouD=34, piedD=[50])),
        (.62, pose(LIBRE, bassin=[24, 0, 8], dos=[4], torse=[4, 0, 8], tete=[-20, 0, -8], brasG=[30, 24, 0], brasD=[6, 26, 0], coude=52, main=[-20, 0, 0], poing=.35,
                   cuisseG=[-86, 8, 0], genouG=98, piedG=[18], cuisseD=[-4, 8, 0], genouD=62, piedD=[38])),
        (1, RETOMBE)], vent=9)

    # Vers le haut : 0 ramassée, les paumes sous elle ; .1 les bras claquent vers le bas, tout son corps s'étire ; .35 les genoux remontent
    ajout("Propulsion haut", .7, [
        (0, pose(LIBRE, bassin=[18], dos=[14], torse=[12], tete=[-34], bras=[8, 20, 0], coude=64, main=[-46, 0, 0], poing=0, epaule=[0, 12], cuisseG=[-94, 10, 0], genouG=118, cuisseD=[-70, 10, 0], genouD=112, pied=[24])),
        (.1, pose(LIBRE, bassin=[4], dos=[-10], torse=[-14], tete=[-34], brasG=[14, 17, 0], brasD=[12, 19, 0], coude=2, main=[-78, 0, 0], poing=0, epaule=[0, -10], cuisseG=[-24, 6, 0], genouG=46, cuisseD=[12, 5, 0], genouD=12, pied=[54])),
        (.34, pose(LIBRE, bassin=[6, 0, 5], dos=[-6], torse=[-8, 0, 4], tete=[-26, 0, -6], brasG=[18, 20, 0], brasD=[12, 22, 0], coude=12, main=[-60, 0, 0], poing=.05, epaule=[0, -4], cuisseG=[-80, 8, 0], genouG=102, piedG=[30], cuisseD=[6, 6, 0], genouD=36, piedD=[50])),
        (.66, pose(LIBRE, bassin=[10, 0, 6], dos=[4], torse=[4, 0, 6], tete=[-12, 0, -6], brasG=[16, 24, 0], brasD=[-12, 24, 0], coude=50, main=[-14, 0, 0], poing=.35, cuisseG=[-88, 8, 0], genouG=100, piedG=[16], cuisseD=[-14, 8, 0], genouD=66, piedD=[36])),
        (1, RETOMBE)], vent=5)

    # Vers le bas : les paumes tirent vers le ciel, elle descend les pieds devant, une jambe tendue comme un marteau
    ajout("Propulsion bas", .6, [
        (0, pose(LIBRE, bassin=[-6], dos=[10], torse=[8], tete=[14], brasG=[-150, 20, 0], brasD=[-140, 24, 0], coude=60, main=[30, 0, 0], poing=0, cuisseG=[-96, 10, 0], genouG=116, cuisseD=[-70, 10, 0], genouD=100, pied=[10])),
        (.12, pose(LIBRE, bassin=[-14, 0, 8], dos=[8], torse=[6, 0, 8], tete=[20, 0, -8], brasG=[-172, 16, 0], brasD=[-166, 20, 0], coude=6, main=[66, 0, 0], poing=0, epaule=[0, 14], cuisseG=[-94, 8, 0], genouG=118, piedG=[14], cuisseD=[-22, 4, 0], genouD=6, piedD=[-6])),
        (.55, pose(LIBRE, bassin=[-10, 0, 8], dos=[8], torse=[8, 0, 8], tete=[18, 0, -8], brasG=[-150, 20, 0], brasD=[-140, 24, 0], coude=26, main=[40, 0, 0], poing=.1, cuisseG=[-88, 8, 0], genouG=106, piedG=[12], cuisseD=[-20, 5, 0], genouD=16, piedD=[0])),
        (1, RETOMBE)], vent=2)

    # Elle change de route : son corps regarde déjà la nouvelle, son buste arrive d'ailleurs. Une main explose en travers, l'autre bras se replie, et elle se déroule. Le jeu a le miroir.
    ajout("Volte", .62, [
        (0, pose(LIBRE, bassin=[10, -14, -54], dos=[6, 0, -14], torse=[4, 0, -22], tete=[-8, 0, 62], brasG=[-24, 46, 0], coudeG=70, mainG=[-40, 0, 0], poingG=0, brasD=[-52, 6, 40], coudeD=92, poingD=.8,
                 cuisseG=[-74, 14, 0], genouG=106, cuisseD=[-50, 12, 0], genouD=108, pied=[30])),
        (.13, pose(LIBRE, bassin=[24, -22, -26], dos=[0, 0, -6], torse=[-6, 0, -4], tete=[-22, 8, 36], brasG=[52, 40, 0], coudeG=2, mainG=[-76, 0, 0], poingG=0, epauleG=[-20, 6], brasD=[-46, 4, 34], coudeD=100, poingD=.8,
                   cuisseG=[6, 14, 0], genouG=30, piedG=[50], cuisseD=[-98, 8, 0], genouD=116, piedD=[26])),
        (.34, pose(LIBRE, bassin=[32, -10, 6], dos=[-4], torse=[-6, 0, 8], tete=[-28, 4, -4], brasG=[58, 28, 0], coudeG=8, mainG=[-62, 0, 0], poingG=0, brasD=[-10, 18, 14], coudeD=84, poingD=.6,
                   cuisseG=[18, 10, 0], genouG=32, piedG=[50], cuisseD=[-94, 8, 0], genouD=112, piedD=[26])),
        (.66, pose(LIBRE, bassin=[20, 0, 8], dos=[4], torse=[4, 0, 8], tete=[-18, 0, -8], brasG=[28, 24, 0], coudeG=50, brasD=[2, 24, 0], coudeD=60, poing=.4, cuisseG=[-40, 8, 0], genouG=66, piedG=[36], cuisseD=[-66, 8, 0], genouD=92, piedD=[22])),
        (1, RETOMBE)], vent=7)

    # Le super saut : 0 au plus bas, les bras armés derrière ; .06 ses paumes frappent sous elle ; .14 une fusée, toute droite, les jambes serrées ; .6 un genou monte ; 1 elle retombe
    ajout("Fusee", 1.15, [
        (0, pose(LIBRE, depl=[0, 0, -150], bassin=[44], dos=[18], torse=[10], tete=[-52], bras=[48, 22, 0], coude=50, main=[-40, 0, 0], poing=.1, cuisseG=[-112, 12, 0], genouG=122, cuisseD=[-100, 12, 0], genouD=124, pied=[16])),
        (.06, pose(LIBRE, bassin=[12], dos=[-4], torse=[-8], tete=[-34], bras=[14, 16, 0], coude=6, main=[-78, 0, 0], poing=0, epaule=[0, -12], cuisseG=[-12, 5, 0], genouG=20, cuisseD=[4, 5, 0], genouD=14, pied=[52])),
        (.16, pose(LIBRE, bassin=[4], dos=[-8], torse=[-14], tete=[-32], bras=[16, 13, 0], coude=2, main=[-80, 0, 0], poing=0, epaule=[0, -14], cuisseG=[4, 3, 0], genouG=10, cuisseD=[10, 3, 0], genouD=18, pied=[60])),
        (.42, pose(LIBRE, bassin=[5, 0, 3], dos=[-6], torse=[-12, 0, 2], tete=[-28, 0, -4], brasG=[18, 15, 0], brasD=[14, 16, 0], coude=6, main=[-70, 0, 0], poing=0, epaule=[0, -10], cuisseG=[-8, 4, 0], genouG=30, cuisseD=[10, 4, 0], genouD=22, pied=[56])),
        (.66, pose(LIBRE, bassin=[8, 0, 6], dos=[0], torse=[-2, 0, 6], tete=[-14, 0, -8], brasG=[22, 22, 0], brasD=[2, 24, 0], coude=34, main=[-34, 0, 0], poing=.15, cuisseG=[-84, 8, 0], genouG=104, piedG=[24], cuisseD=[8, 6, 0], genouD=44, piedD=[46])),
        (.86, pose(LIBRE, bassin=[12, 0, 6], dos=[8], torse=[8, 0, 6], tete=[0, 0, -6], brasG=[18, 26, 0], brasD=[-20, 24, 0], coude=58, poing=.4, cuisseG=[-82, 8, 0], genouG=92, piedG=[12], cuisseD=[-10, 8, 0], genouD=60, piedD=[34])),
        (1, RETOMBE)], vent=3)

    # La charge : un bond par explosion. 0 la paume gauche explose derrière elle, le genou droit part devant ; .25 le bond ; .5 l'autre côté.
    def bond(a, b, sens):
        """`a` : la main qui explose et la jambe qui pousse. `b` : l'autre côté."""
        buste = dict(LIBRE, tete=[-40, 0, 0], poing=0)
        coup = pose(buste, depl=[0, 0, -40], bassin=[42, 0, -10 * sens], dos=[-4, 0, 4 * sens], torse=[-2, 0, 26 * sens], tete=[-38, 0, -20 * sens],
                    **{f"bras{a}": [70, 22, 0], f"coude{a}": 2, f"main{a}": [-76, 0, 0], f"epaule{a}": [-24, 4], f"bras{b}": [-34, 12, 16], f"coude{b}": 96, f"poing{b}": .75,
                       f"cuisse{a}": [34, 5, 0], f"genou{a}": 16, f"pied{a}": [54], f"cuisse{b}": [-104, 6, 0], f"genou{b}": 104, f"pied{b}": [12]})
        file = pose(buste, depl=[0, 0, 60], bassin=[44, 0, -2 * sens], dos=[0], torse=[2, 0, 10 * sens], tete=[-42, 0, -8 * sens],
                    **{f"bras{a}": [46, 24, 0], f"coude{a}": 34, f"main{a}": [-46, 0, 0], f"poing{a}": .1, f"bras{b}": [-4, 18, 8], f"coude{b}": 84, f"poing{b}": .4,
                       f"cuisse{a}": [8, 6, 0], f"genou{a}": 78, f"pied{a}": [48], f"cuisse{b}": [-86, 6, 0], f"genou{b}": 70, f"pied{b}": [4]})
        arrive = pose(buste, depl=[0, 0, -20], bassin=[44, 0, 8 * sens], dos=[4, 0, -4 * sens], torse=[4, 0, -14 * sens], tete=[-44, 0, 10 * sens],
                      **{f"bras{a}": [6, 20, 6], f"coude{a}": 80, f"main{a}": [-10, 0, 0], f"poing{a}": .5, f"bras{b}": [34, 22, 0], f"coude{b}": 60, f"main{b}": [-50, 0, 0],
                         f"cuisse{a}": [-46, 6, 0], f"genou{a}": 112, f"pied{a}": [30], f"cuisse{b}": [-38, 5, 0], f"genou{b}": 22, f"pied{b}": [6]})
        return coup, file, arrive
    g, d = bond("G", "D", 1), bond("D", "G", -1)
    ajout("Charge", .54, [(0, g[0]), (.2, g[1]), (.4, g[2]), (.5, d[0]), (.7, d[1]), (.9, d[2])], boucle=True, vent=14, tendu=True)

    # Sur un mur, face à lui : une main explose vers le bas, le genou d'en face monte, l'autre main touche le mur au-dessus d'elle.
    def appui(a, b, sens):
        corps = dict(LIBRE, poing=0)
        coup = pose(corps, depl=[0, 0, 0], bassin=[10, 0, 8 * sens], dos=[-6], torse=[-10, 0, 14 * sens], tete=[-36, 0, -10 * sens],
                    **{f"bras{a}": [24, 18, 0], f"coude{a}": 2, f"main{a}": [-78, 0, 0], f"epaule{a}": [0, -12], f"bras{b}": [-142, 14, 0], f"coude{b}": 34, f"main{b}": [-30, 0, 0], f"epaule{b}": [0, 14],
                       f"cuisse{a}": [10, 8, 0], f"genou{a}": 14, f"pied{a}": [46], f"cuisse{b}": [-104, 16, 0], f"genou{b}": 112, f"pied{b}": [6]})
        passe = pose(corps, depl=[0, 0, 0], bassin=[14], dos=[4], torse=[2], tete=[-36],
                     **{f"bras{a}": [-40, 22, 0], f"coude{a}": 90, f"main{a}": [-30, 0, 0], f"bras{b}": [-74, 20, 0], f"coude{b}": 84, f"main{b}": [-30, 0, 0],
                        f"cuisse{a}": [-52, 14, 0], f"genou{a}": 96, f"pied{a}": [24], f"cuisse{b}": [-66, 12, 0], f"genou{b}": 74, f"pied{b}": [14]})
        return coup, passe
    g, d = appui("G", "D", 1), appui("D", "G", -1)
    ajout("Charge murale", .54, [(0, g[0]), (.16, pose(g[0], depl=[0, 0, 20])), (.36, g[1]), (.5, d[0]), (.66, pose(d[0], depl=[0, 0, 20])), (.86, d[1])], boucle=True, vent=2, tendu=True)

    # Le vol : debout sur ses deux explosions, les paumes vers le bas, un genou monté. Chaque main donne un coup à son tour, et tout son corps le sent.
    vole = dict(LIBRE, dos=[-2], tete=[-22, 0, 0], poing=0, cuisseG=[-74, 8, 0], genouG=94, piedG=[28], cuisseD=[-6, 7, 0], genouD=40, piedD=[48])
    ajout("Vol", .44, [
        (0, pose(vole, depl=[-4, 0, 10], bassin=[16, 4, 4], torse=[-4, 2, 5], brasG=[24, 24, 0], coudeG=22, mainG=[-60, 0, 0], brasD=[20, 28, 0], coudeD=6, mainD=[-76, 0, 0])),
        (.25, pose(vole, depl=[0, 0, 0], bassin=[18, 0, 0], torse=[-2, 0, 0], brasG=[22, 26, 0], coudeG=12, mainG=[-68, 0, 0], brasD=[22, 26, 0], coudeD=12, mainD=[-68, 0, 0], genouG=98, genouD=46)),
        (.5, pose(vole, depl=[4, 0, 10], bassin=[16, -4, -4], torse=[-4, -2, -5], brasG=[20, 28, 0], coudeG=6, mainG=[-76, 0, 0], brasD=[24, 24, 0], coudeD=22, mainD=[-60, 0, 0])),
        (.75, pose(vole, depl=[0, 0, 0], bassin=[18, 0, 0], torse=[-2, 0, 0], brasG=[22, 26, 0], coudeG=12, mainG=[-68, 0, 0], brasD=[22, 26, 0], coudeD=12, mainD=[-68, 0, 0], genouG=98, genouD=46))], boucle=True, vent=4)

    # Elle charge son super saut : seuls ses bras jouent ce geste, par-dessus sa course ou sa pose ramassée. Armés derrière elle, les paumes vers le sol.
    ajout("Se charge", .5, [
        (0, pose(LIBRE, bras=[30, 20, 0], coude=40, main=[-30, 0, 0], poing=.3)),
        (1, pose(LIBRE, bras=[54, 24, 0], coude=16, main=[-68, 0, 0], poing=0, epaule=[-20, 6]))])
    return C
