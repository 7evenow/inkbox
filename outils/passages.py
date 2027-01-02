# python -I passages.py DOSSIER : les plus grands a-coups (changement de vitesse d'un os d'une image a la suivante, cm), corps retire
import json, math, sys, glob
D = sys.argv[1]
NOMS = ['orteils G', 'orteils D', 'pied G', 'pied D', 'main G', 'main D', 'epaule G', 'epaule D', 'tete']
for f in sorted(glob.glob(D + '/jeu-*.json')):
    d = json.load(open(f))
    r = []
    for x in d:
        c = [(x['pied'][6][i] + x['pied'][7][i]) / 2 for i in range(3)]
        r.append([[p[0] - c[0], p[1], p[2] - c[2]] for p in x['pied']])
    acc = []
    for i in range(2, len(d)):
        a, n, k = max((100 * math.dist([r[i][k][j] - r[i-1][k][j] for j in range(3)], [r[i-1][k][j] - r[i-2][k][j] for j in range(3)]), NOMS[k], k) for k in range(9))
        acc.append((a, i, n, 100 * math.dist(r[i][k], r[i-1][k])))
    pris = []
    for a, i, n, dep in sorted(acc, reverse=True):
        if all(abs(i - j[1]) > 12 for j in pris): pris.append((a, i, n, dep))
        if len(pris) == 6: break
    print('==', f.split('jeu-')[1][:-5])
    for a, i, n, dep in pris:
        av, ap = d[i-2], d[i]
        print(f"   t={d[i]['t']:.2f} {n}: a-coup {a:.0f} cm, deplacement {dep:.0f} cm | {av['m']} {av['pistes']} -> {ap['m']} {ap['pistes']} v={ap['v']}")
