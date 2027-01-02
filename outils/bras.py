# en jeu : hauteur des mains par rapport aux epaules pendant le vol (cm), et ce qui est montre a l'appui
import json, sys
for nom in ('lente', 'course', 'sprint', 'tape', 'appui'):
    t = json.load(open(f'{sys.argv[1]}/{sys.argv[2]}-{nom}.json'))
    air = [x for x in t if not x['sol']]
    if air:
        h = [[100 * (x['pied'][4 + c][1] - x['pied'][6 + c][1]) for x in air] for c in (0, 1)]
        print(f"{nom:7s} main G au plus {max(h[0]):+5.1f}  main D au plus {max(h[1]):+5.1f}  ({len(air)} images en l'air)")
    if nom in ('tape', 'appui'):
        vus = []
        for x in t:
            if x['sol'] and x['t'] >= .55:
                s = (x['m'], round(x['arme'], 2), tuple(p for p in x['pistes']))
                vus.append(s)
            if not x['sol']: break
        print('  avant le decollage :', vus)
