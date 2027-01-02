# python -I sauts_brusques.py DOSSIER PREFIXE scenario... : le plus grand deplacement d'un os d'une image a la suivante (cm, par rapport au corps)
import json, sys, math
D, P = sys.argv[1], sys.argv[2]
NOMS = ['pointeG', 'pointeD', 'piedG', 'piedD', 'mainG', 'mainD', 'brasG', 'brasD', 'tete']
for s in sys.argv[3:]:
    d = json.load(open(f'{D}/{P}-{s}.json'))
    # le corps lui-meme avance : on retire son deplacement, lu sur la moyenne des epaules
    def rel(x):
        c = [(x['pied'][6][i] + x['pied'][7][i]) / 2 for i in range(3)]
        return [[p[0] - c[0], p[1], p[2] - c[2]] for p in x['pied']]
    r = [rel(x) for x in d]
    saut = [max((100 * math.dist(a, b), n) for a, b, n in zip(r[i - 1], r[i], NOMS)) for i in range(1, len(d))]
    pires = sorted(range(len(saut)), key=lambda i: -saut[i][0])
    print('==', s, ' | '.join(f"image {i + 1} {saut[i][1]} {saut[i][0]:.0f}cm [{d[i + 1]['pistes'][-1][:-4]}]" for i in pires[:6]))
