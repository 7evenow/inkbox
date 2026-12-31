"""Le départ du saut court sur place, en poses clés à retoucher dans Blender : de son attente (« 1 Repos ») à sa montée.

Usage : python saut_sur_place.py ATTENTE-retouche.blend SORTIE.blend
Elle pousse des deux pieds, droit vers le haut ; les deux bras partent en arrière puis montent ensemble.
Le jeu la fait décoller dès qu'Espace est lâché : l'appui se joue pendant que la touche est tenue.
"""
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import frein  # noqa: E402

# Mêmes repères que dans `frein.py` : elle regarde vers -y, sa gauche est +x. Les pieds de l'appui ne quittent pas ceux de son attente.
POSES = [
    dict(nom="Repos", image=0),
    dict(nom="Appui", image=6, bassin=(0, .05, .50), corps={"bassin": (14, 0, 0), "dos": (23, 0, 0), "torse": (30, 0, 0), "cou": (8, 0, 0), "tete": (2, 0, 0)},
         pieds={"Pied gauche": ((.19, -.01, .12), 6, 0), "Pied droit": ((-.25, -.03, .12), -32, 0)},
         mains={"Main gauche": (.34, .34, .76), "Main droite": (-.34, .34, .76)},
         autres={"Coude gauche": (.48, .62, 1.12), "Coude droit": (-.48, .62, 1.12), "Genou gauche": (.40, -.90, .45), "Genou droit": (-.55, -.80, .45)}),
    dict(nom="Détente", image=11, bassin=(-.01, -.03, .80), corps={"bassin": (0, 0, 0), "dos": (-4, 0, 0), "torse": (-8, 0, 0), "cou": (-5, 0, 0), "tete": (-10, 0, 0)},
         pieds={"Pied gauche": ((.19, .02, .19), 6, -50), "Pied droit": ((-.25, 0, .19), -32, -50)},
         mains={"Main gauche": (.32, -.28, 1.48), "Main droite": (-.32, -.28, 1.48)},
         autres={"Coude gauche": (.75, -.05, 1.05), "Coude droit": (-.75, -.05, 1.05), "Genou gauche": (.35, -.90, .55), "Genou droit": (-.50, -.80, .55)}),
    dict(nom="Montée", image=20, bassin=(0, 0, .76), corps={"bassin": (4, 0, 0), "dos": (3, 0, 0), "torse": (0, 0, 0), "cou": (-2, 0, 0), "tete": (-6, 0, 0)},
         pieds={"Pied gauche": ((.15, .10, .34), 8, -40), "Pied droit": ((-.19, -.10, .40), -18, -25)},
         mains={"Main gauche": (.46, -.20, 1.42), "Main droite": (-.46, -.20, 1.42)},
         autres={"Coude gauche": (.75, .08, .95), "Coude droit": (-.75, .08, .95), "Genou gauche": (.28, -.90, .60), "Genou droit": (-.35, -.90, .75)}),
]

GUIDE = "  Les poses 2, 3 et 4 sont à retoucher. 1 est ton repos.\n\n"

if __name__ == "__main__":
    attente, sortie = (Path(a).resolve() for a in sys.argv[1:3])
    frein.POSES = POSES
    frein.main(attente, attente, sortie)
    bpy = frein.bpy
    act = bpy.data.objects["Perso"].animation_data.action
    act.name = bpy.context.scene.name = "Saut sur place à retoucher"
    texte = bpy.data.texts["MODE D'EMPLOI"]
    lu = texte.as_string().replace("  Les cinq poses se retouchent toutes.\n  1 est ton sprint, 5 est ton repos.\n\n", GUIDE)
    texte.clear()
    texte.write(lu)
    texte.cursor_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(sortie), compress=True)
