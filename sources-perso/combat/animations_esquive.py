"""Animations de l'esquive. Elles remplacent celles d'animations_combat.py.

L'ordinaire est un pas glissé : court, bas, le buste qui s'efface, le visage toujours tourné vers l'autre.
La parfaite est un salto : il s'y suspend un instant, et c'est là (SUSPENDU) que le coup le traverse.
Le jeu porte le corps et le garde face à l'autre. Vers sa droite, il a le miroir.
"""
from animations import LIBRE, cles, pose
from animations_combat import GARDE, plus

# En secondes, comme dans src/simulation/combat/esquive.ts : à garder d'accord avec lui.
DUREES = {"Esquive": .42, "Esquive arriere": .42, "Esquive avant": .5, "Parfaite": .8, "Parfaite arriere": .8, "Parfaite avant": .8}
# Quand le coup traverse, de 0 à 1.
SUSPENDU = .425


def clips():
    """nom -> (fonction u → pose, durée en s, boucle ?, vent en m/s)"""
    C = {}
    garde = GARDE

    def ajout(nom, suite, vent):
        duree = DUREES[nom]
        fn = cles(suite, False, duree, False, coup=True)
        fn.porte = True
        C[nom] = fn, duree, False, vent

    # ---------------------------------------------------------------- l'ordinaire
    # Vers sa gauche : il pousse sur le pied droit, passe de profil, et le pied gauche l'arrête
    ajout("Esquive", [
        (0, garde),
        (.16, pose(depl=[44, 0, -168], bassin=[12, 14, -22], dos=[6, 8, -6], torse=[8, 8, -22], tete=[-20, -16, 50], poing=.9,
                   pasG=[96, 70, 112], planteG=[-6, 26, 0], pasD=[176, -56, 84], planteD=[20, 34, 0], brasG=[-66, 26, 14], coudeG=96, brasD=[-10, 52, 0], coudeD=70)),
        (.42, pose(depl=[14, -14, -150], bassin=[0, -8, -34], dos=[-4, -6, -10], torse=[-6, -8, -34], tete=[-4, 10, 76], poing=.7,
                   pasG=[164, 60, 84], planteG=[-8, 40, 0], pasD=[128, -50, 96], planteD=[30, 30, 0], brasG=[-58, 34, 16], coudeG=88, brasD=[-6, 66, 0], coudeD=44)),
        (.68, pose(depl=[-34, 0, -196], bassin=[18, -14, -26], dos=[10, -6, -6], torse=[12, -6, -22], tete=[-24, 14, 52], poing=.9,
                   pasG=[172, 84, 68], planteG=[0, 34, 0], pasD=[60, -96, 86], planteD=[22, 30, 0], brasG=[-50, 34, 10], coudeG=80, brasD=[-20, 44, 0], coudeD=88)),
        (1, garde)], 7)
    # En arrière : le buste part le premier, les pieds rasent le sol, et la jambe arrière le retient
    ajout("Esquive arriere", [
        (0, garde),
        (.16, pose(depl=[0, -44, -140], bassin=[-12, 0, -24], dos=[-4, 0, -6], torse=[-4, 0, -18], tete=[4, 0, 44], poing=.8,
                   pasG=[74, 168, 80], planteG=[14, 10, 0], pasD=[88, -140, 104], planteD=[10, 34, 0], brasG=[-74, 24, 10], coudeG=70, brasD=[-46, 28, 0], coudeD=92)),
        (.42, pose(depl=[0, -30, -132], bassin=[-24, 0, -30], dos=[-8, 0, -8], torse=[-10, 0, -20], tete=[22, 0, 52], poing=.6,
                   pasG=[74, 196, 84], planteG=[-18, 10, 0], pasD=[92, -96, 92], planteD=[14, 38, 0], brasG=[-84, 30, 8], coudeG=44, brasD=[-64, 36, 0], coudeD=62)),
        (.68, pose(depl=[0, 6, -206], bassin=[24, 0, -26], dos=[12, 0, -6], torse=[14, 0, -18], tete=[-34, 0, 44], poing=.9,
                   pasG=[78, 116, 68], planteG=[0, 10, 0], pasD=[98, -204, 92], planteD=[34, 34, 0], brasG=[-46, 34, 10], coudeG=74, brasD=[4, 40, 0], coudeD=80)),
        (1, garde)], 7)
    # Vers lui : il plonge sous son bras et le contourne par sa gauche, au ras du sol
    ajout("Esquive avant", [
        (0, garde),
        (.18, pose(depl=[30, 40, -246], bassin=[34, 10, -26], dos=[14, 6, -4], torse=[14, 6, -20], tete=[-46, -10, 46], poing=.7,
                   pasG=[120, 150, 84], planteG=[0, 24, 0], pasD=[120, -130, 90], planteD=[30, 34, 0], brasG=[-56, 40, 10], coudeG=70, brasD=[10, 50, 0], coudeD=70)),
        (.45, pose(depl=[30, 10, -286], bassin=[38, 18, -30], dos=[16, 10, -4], torse=[16, 10, -20], tete=[-50, -20, 50], poing=.3,
                   pasG=[186, 56, 68], planteG=[0, 40, 0], pasD=[150, -70, 90], planteD=[30, 36, 0], brasG=[-40, 50, 0], coudeG=24, brasD=[16, 74, 0], coudeD=40)),
        (.72, pose(depl=[-30, 0, -200], bassin=[20, -10, -26], dos=[10, -4, -6], torse=[12, -4, -20], tete=[-28, 8, 48], poing=.8,
                   pasG=[160, 90, 68], planteG=[0, 30, 0], pasD=[64, -100, 90], planteD=[26, 32, 0], brasG=[-50, 40, 10], coudeG=66, brasD=[-6, 52, 0], coudeD=72)),
        (1, garde)], 7)

    # ---------------------------------------------------------------- la parfaite
    prend = pose(depl=[0, -10, -206], bassin=[20, 0, -10], dos=[12], torse=[14, 0, -6], tete=[-30, 0, 16], poing=.3, pasG=[80, 90, 68], pasD=[84, -70, 80], planteD=[14, 24, 0], bras=[40, 26, 0], coude=24)
    recoit = pose(garde, depl=[0, 10, -204], bassin=[24, 0, -14], dos=[12], torse=[14, 0, -10], tete=[-36, 0, 26], poing=.5, brasG=[-34, 60, 0], coudeG=36, brasD=[6, 62, 0], coudeD=36, pasG=[88, 116, 68], pasD=[98, -110, 78])
    # Vers sa gauche : une roue sans les mains, ouverte en étoile
    ajout("Parfaite", [
        (0, garde),
        (.09, plus(prend, depl=[50, 0, 0], bassin=[0, 18, 0], torse=[0, 8, 0], tete=[0, -14, 0], pasD=[20, 0, 0])),
        (.21, pose(LIBRE, depl=[30, 0, 176], bassin=[8, 84, 0], dos=[4, 12, 0], torse=[4, 14, 0], tete=[-14, 4, 0], poing=.1, brasG=[-40, 60, 0], coudeG=30, brasD=[-40, 60, 0], coudeD=30,
                   cuisseG=[-14, 26, 0], genouG=30, piedG=[40], cuisseD=[6, 60, 0], genouD=10, piedD=[44])),
        (.32, pose(LIBRE, depl=[0, 0, 372], bassin=[4, 150, 0], dos=[-4, 6, 0], torse=[-6, 8, 0], tete=[-22, 0, 0], poing=0, bras=[-30, 84, 0], coude=16, cuisseG=[-24, 50, 0], genouG=24, cuisseD=[8, 54, 0], genouD=20, pied=[42])),
        (.53, pose(LIBRE, depl=[0, 0, 420], bassin=[4, 212, 0], dos=[-6, 4, 0], torse=[-8, 6, 0], tete=[-24, 0, 0], poing=0, bras=[-34, 92, 0], coude=20, cuisseG=[-34, 48, 0], genouG=40, cuisseD=[6, 46, 0], genouD=34, pied=[40])),
        (.68, pose(LIBRE, depl=[0, 0, 160], bassin=[14, 312, 0], dos=[6], torse=[8], tete=[-18, -4, 0], poing=.3, bras=[-34, 70, 0], coude=34, cuisseG=[-48, 24, 0], genouG=54, piedG=[14], cuisseD=[-26, 34, 0], genouD=56, piedD=[20])),
        (.81, plus(recoit, bassin=[0, 356, 0])),
        (1, plus(garde, bassin=[0, 360, 0]))], 6)
    # En arrière : le corps s'ouvre, le dos cambré, une jambe après l'autre
    ajout("Parfaite arriere", [
        (0, garde),
        (.09, prend),
        (.21, pose(LIBRE, depl=[0, -20, 150], bassin=[-66, 0, 0], dos=[-16], torse=[-18], tete=[-26], poing=0, bras=[-150, 26, 0], coude=16, cuisseG=[-20, 8, 0], genouG=40, cuisseD=[18, 8, 0], genouD=16, pied=[46])),
        (.32, pose(LIBRE, depl=[0, 0, 376], bassin=[-140, 0, 0], dos=[-14], torse=[-18], tete=[-26], poing=0, bras=[-120, 60, 0], coude=16, cuisseG=[-40, 14, 0], genouG=36, cuisseD=[24, 12, 0], genouD=24, pied=[44])),
        (.53, pose(LIBRE, depl=[0, 0, 420], bassin=[-206, 0, 0], dos=[-8], torse=[-12], tete=[-22], poing=0, bras=[-96, 78, 0], coude=24, cuisseG=[-54, 16, 0], genouG=52, cuisseD=[4, 14, 0], genouD=40, pied=[40])),
        (.68, pose(LIBRE, depl=[0, 0, 160], bassin=[-306, 0, 0], dos=[12], torse=[14], tete=[-20], poing=.3, bras=[-60, 64, 0], coude=34, cuisseG=[-70, 14, 0], genouG=56, cuisseD=[-44, 14, 0], genouD=60, pied=[20])),
        (.81, plus(recoit, bassin=[-352, 0, 0])),
        (1, plus(garde, bassin=[-360, 0, 0]))], 6)
    # Vers lui : un salto avant, et il lui passe au travers
    ajout("Parfaite avant", [
        (0, garde),
        (.09, plus(prend, depl=[0, 30, 0])),
        (.21, pose(LIBRE, depl=[0, 10, 150], bassin=[62, 0, 0], dos=[8], torse=[8], tete=[-30], poing=0, bras=[-120, 30, 0], coude=30, cuisseG=[14, 10, 0], genouG=30, cuisseD=[-10, 10, 0], genouD=60, pied=[44])),
        (.32, pose(LIBRE, depl=[0, 0, 372], bassin=[142, 0, 0], dos=[4], torse=[4], tete=[-22], poing=0, bras=[-90, 66, 0], coude=24, cuisseG=[-16, 22, 0], genouG=26, cuisseD=[-50, 18, 0], genouD=60, pied=[42])),
        (.53, pose(LIBRE, depl=[0, 0, 420], bassin=[208, 0, 0], dos=[8], torse=[8], tete=[-10], poing=0, bras=[-60, 76, 0], coude=30, cuisseG=[-40, 20, 0], genouG=50, cuisseD=[-66, 18, 0], genouD=76, pied=[36])),
        (.68, pose(LIBRE, depl=[0, 0, 160], bassin=[312, 0, 0], dos=[10], torse=[12], tete=[-12], poing=.3, bras=[-30, 70, 0], coude=34, cuisseG=[-52, 12, 0], genouG=50, cuisseD=[-30, 12, 0], genouD=56, pied=[20])),
        (.81, plus(recoit, bassin=[356, 0, 0])),
        (1, plus(garde, bassin=[360, 0, 0]))], 6)
    return C


def installer(animations):
    """À appeler après animations_combat."""
    avant = animations.clips
    animations.clips = lambda: {**avant(), **clips()}
