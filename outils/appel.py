# python -I appel.py DOSSIER PREFIXE : ce que le jeu affiche entre l'appui et le decollage (cm, relatif a l'image d'avant l'appui)
import json, sys
D, P = sys.argv[1], sys.argv[2]
for s in ('eclair', 'tape', 'appui', 'tenue'):
    d = json.load(open(f'{D}/{P}-{s}.json'))
    a = next(i for i, x in enumerate(d) if x['garde']); dec = next(i for i in range(a, len(d)) if not d[i]['sol'])
    r = d[a - 1]['pied']
    rel = next(i for i in range(a, len(d)) if not d[i]['garde'])
    print(f"== {s} : appui image {a}, relache {rel}, decollage {dec}  ->  {dec - a + 1} images apres l'appui ({(dec - a + 1) / 60:.3f} s)")
    for i in range(a, min(dec + 3, a + 26)):
        p = d[i]['pied']
        print(f"  {i - a + 1:2d} {'touche' if d[i]['garde'] else '      '} {'sol' if d[i]['sol'] else 'AIR'}  tete {100*(p[8][1]-r[8][1]):+5.1f}  main G y{100*(p[4][1]-r[4][1]):+6.1f} prof{100*(p[4][0]-r[4][0]):+6.1f}  pointe {100*(p[0][1]-r[0][1]):+5.1f}  {', '.join(d[i]['pistes'])}")
