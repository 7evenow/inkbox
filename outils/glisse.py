# glissement des pieds au sol, par appui : deplacement horizontal du point le plus bas (pointe ou cheville) tant qu'il touche
import json, math, sys
for nom in ('lente', 'course', 'sprint'):
    t = json.load(open(f'{sys.argv[1]}/{sys.argv[2]}-{nom}.json'))
    saut = next(i for i, x in enumerate(t) if x['m'].startswith('saut'))
    pose = next(i for i in range(saut, len(t)) if t[i]['sol'])
    appuis = []
    for c, (p, ch) in enumerate(((0, 2), (1, 3))):
        cours = []
        for i, x in enumerate(t):
            P, C = x['pied'][p], x['pied'][ch]
            hp, hc = P[1] - .02, C[1] - .125
            q = P if hp <= hc else C
            if x['sol'] and min(hp, hc) < .025:
                cours.append((i, q, 'P' if q is P else 'C', x['pistes']))
            else:
                if len(cours) > 1: appuis.append((cours[0][0], 'GD'[c], cours))
                cours = []
    def glisse(a):
        tot = 0
        for (i, q, w, _), (j, r, w2, _) in zip(a, a[1:]):
            if w == w2: tot += math.hypot(r[0] - q[0], r[2] - q[2])
        return tot * 100
    print(f"== {nom}, {t[saut]['v']} m/s (saut image {saut}, pose image {pose})")
    for d, c, a in sorted(appuis):
        quoi = 'reception' if pose - 1 <= d < pose + 16 else 'appel' if d < saut <= d + len(a) + 2 else 'course avant' if saut - 40 < d < saut else None
        if quoi: print(f"  {quoi:13s} pied {c} images {d}-{a[-1][0]} : {glisse(a):5.1f} cm ({glisse(a) / (len(a) - 1):.1f} cm/image)")
