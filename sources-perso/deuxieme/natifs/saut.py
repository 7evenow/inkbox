"""Le départ du saut court en course, en poses clés à retoucher dans Blender : de son sprint (la pose 1) à sa montée.

Usage : python saut.py ATTENTE-retouche.blend SPRINT-retouche.blend SORTIE.blend
Elle prend appel sur le pied gauche, celui que sa pose de sprint a au sol ; l'autre pied se fera en miroir.
Le jeu la fait décoller dès qu'Espace est lâché : l'appui se joue pendant que la touche est tenue.
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import frein  # noqa: E402

# Mêmes repères que dans `frein.py` : elle regarde vers -y, sa gauche est +x.
POSES = [
    dict(nom="Élan", image=0),
    dict(nom="Appui", image=5, bassin=(.01, -.02, .52), corps={"bassin": (14, 0, -6), "dos": (24, 0, -4), "torse": (32, 0, -2), "cou": (6, 0, 0), "tete": (2, 0, 0)},
         pieds={"Pied gauche": ((.07, -.15, .12), 4, 0), "Pied droit": ((-.09, .24, .36), -6, -35)},
         mains={"Main gauche": (.36, .36, .74), "Main droite": (-.38, .34, .76)},
         autres={"Coude gauche": (.55, .50, 1.05), "Coude droit": (-.55, .50, 1.05), "Genou gauche": (.14, -.95, .45), "Genou droit": (-.14, -.75, .30)}),
    dict(nom="Détente", image=10, bassin=(.02, -.14, .77), corps={"bassin": (6, 0, 10), "dos": (2, 0, 14), "torse": (-4, 0, 18), "cou": (-4, 0, -6), "tete": (-8, 0, -8)},
         pieds={"Pied gauche": ((.07, .12, .19), 4, -55), "Pied droit": ((-.10, -.34, .56), -8, -15)},
         mains={"Main gauche": (.26, -.42, 1.36), "Main droite": (-.46, .26, .98)},
         autres={"Coude gauche": (.62, -.20, .95), "Coude droit": (-.65, .45, 1.20), "Genou gauche": (.14, -.90, .50), "Genou droit": (-.14, -.95, .95)}),
    dict(nom="Montée", image=20, bassin=(.02, -.04, .74), corps={"bassin": (8, 0, 6), "dos": (7, 0, 8), "torse": (6, 0, 10), "cou": (0, 0, -4), "tete": (-6, 0, -4)},
         pieds={"Pied gauche": ((.09, .34, .34), 8, -50), "Pied droit": ((-.11, -.24, .42), -10, -25)},
         mains={"Main gauche": (.40, -.30, 1.34), "Main droite": (-.54, .10, 1.16)},
         autres={"Coude gauche": (.70, .05, .90), "Coude droit": (-.70, .35, .95), "Genou gauche": (.16, -.85, .35), "Genou droit": (-.16, -.95, .80)}),
]

GUIDE = "  Les poses 2, 3 et 4 sont à retoucher. 1 est ton sprint.\n\n"

if __name__ == "__main__":
    attente, sprint_, sortie = (Path(a).resolve() for a in sys.argv[1:4])
    frein.POSES = POSES
    frein.main(attente, sprint_, sortie)
    bpy = frein.bpy
    act = bpy.data.objects["Perso"].animation_data.action
    act.name = bpy.context.scene.name = "Saut court à retoucher"
    texte = bpy.data.texts["MODE D'EMPLOI"]
    lu = texte.as_string().replace("  Les cinq poses se retouchent toutes.\n  1 est ton sprint, 5 est ton repos.\n\n", GUIDE)
    texte.clear()
    texte.write(lu)
    texte.cursor_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)
