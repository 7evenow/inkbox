"""petit.py DOSSIER motif... : ne construit que ces animations-là"""
import sys, re
from pathlib import Path
RACINE=Path('/home/user/inkbox/sources-perso')
sys.path[:0]=[str(RACINE/'combat'),str(RACINE),str(RACINE/'parkour'),str(RACINE/'pouvoirs')]
sortie,motifs=sys.argv[1],sys.argv[2:]
src=(RACINE/'combat/construire_avec_combat.py').read_text().split('construire_perso.construire(')[0].replace('ICI = Path(__file__).resolve().parent',"ICI = Path('%s')"%(RACINE/'combat'))
exec(compile(src,'c','exec'))
tous=animations.clips()
choix={k:v for k,v in tous.items() if k=='Repos' or any(re.search(m,k) for m in motifs)}
print('CHOIX',list(choix))
animations.clips=lambda:choix
construire_perso.construire(Path(sortie))
