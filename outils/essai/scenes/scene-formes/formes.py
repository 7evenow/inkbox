# construit seulement les animations de combat, pour les regarder vite
import sys,time
from pathlib import Path
R=Path('/home/user/inkbox/sources-perso'); sys.path[:0]=[str(R/'combat'),str(R/'pouvoirs'),str(R),str(R/'parkour')]
import animations, animations_parkour, animations_combat, construire_perso
animations.calculer=animations_parkour.dans_les_airs(animations.calculer)
import animations_coups,animations_formes;animations.clips=lambda:animations_combat.clips()|animations_coups.clips()|animations_formes.clips()
t=time.time();construire_perso.construire(Path('/tmp/essai/cf'));print('fait',round(time.time()-t))
