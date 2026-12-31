"""Les poses qui poussent le corps à bout : s'il plie bien là, il plie bien partout. nom -> (pose, mains : gauche, droite)."""
from animations import LIBRE, pose

POSES = {
    "Debout": (pose(), ("naturelle", "naturelle")),
    "Bras en croix": (pose(bras=[0, 90, 0], coude=0), ("plate", "ouverte")),
    "Bras au ciel": (pose(bras=[-172, 12, 0], coude=8), ("ouverte", "poing")),
    "Bras ramenés": (pose(bras=[-62, -22, -30], coude=108), ("poing", "poing")),
    "Coup de poing": (pose(bassin=[4, 0, -24], dos=[6, 0, -16], torse=[4, 0, -26], brasG=[-92, 4, 0], coudeG=2, brasD=[-20, 20, 0], coudeD=135, pasG=[80, 140, 68], pasD=[90, -150, 80], planteD=[14, 40, 0], depl=[0, 20, -60]), ("poing", "poing")),
    "Accroupi": (pose(depl=[0, -26, -300], bassin=[30], dos=[14], torse=[10], tete=[-30], bras=[-60, 16, 0], coude=40, pas=[104, 10, 68], plante=[0, 24, 0]), ("prise", "prise")),
    "Coup de pied haut": (pose(LIBRE, bassin=[-14, 0, 0], cuisseG=[-128, 4, 0], genouG=6, cuisseD=[6, 3, 0], genouD=8, brasG=[30, 40, 0], brasD=[-50, 30, 0], coude=60), ("poing", "poing")),
    "En boule": (pose(LIBRE, cuisse=[-130, 6, 0], genou=140, pied=[12], dos=[30], torse=[30], tete=[34], bras=[-58, 6, -8], coude=84), ("poing", "poing")),
    "Grand écart": (pose(LIBRE, cuisseG=[-88, 4, 0], genouG=4, cuisseD=[80, 4, 0], genouD=6, pied=[40], bras=[0, 80, 0], coude=10), ("ouverte", "ouverte")),
    "Écart de côté": (pose(LIBRE, cuisse=[0, 80, 0], genou=4, pied=[30], bras=[-30, 60, 0], coude=30), ("plate", "griffe")),
    "Torsion": (pose(bassin=[0, 0, -30], dos=[10, 10, 34], torse=[10, 12, 44], tete=[0, 0, 60], brasG=[40, 50, 0], brasD=[-80, -10, 0], coude=70), ("griffe", "pointe")),
    "Cambré": (pose(LIBRE, bassin=[-20], dos=[-32], torse=[-34], tete=[-50], bras=[-170, 20, 0], coude=20, cuisse=[40, 6, 0], genou=60, pied=[50]), ("ouverte", "ouverte")),
}
