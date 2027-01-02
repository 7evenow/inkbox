"""Lit une capture BVH (CMU, 120 images/s) et rend la place et la rotation de chaque articulation, en mètres, haut = z, avance = -y (comme l'atelier)."""
import re, numpy as np
from scipy.spatial.transform import Rotation as R
E = .0254 / .45
def lire(f):
    t = open(f).read().split('MOTION'); os, pile, nom, ordre = {}, [], None, []
    for l in t[0].splitlines():
        m = l.split()
        if not m: continue
        if m[0] in ('ROOT', 'JOINT'): nom = m[1]; os[nom] = dict(p=pile[-1] if pile else None); ordre.append(nom)
        elif m[0] == 'End': nom = pile[-1] + '_bout'; os[nom] = dict(p=pile[-1], c=[]); ordre.append(nom)
        elif m[0] == '{': pile.append(nom)
        elif m[0] == '}': pile.pop()
        elif m[0] == 'OFFSET': os[nom]['o'] = np.array(m[1:4], float) * E
        elif m[0] == 'CHANNELS': os[nom]['c'] = m[2:]
    L = t[1].strip().splitlines(); dt = float(L[1].split()[-1])
    D = np.array([l.split() for l in L[2:]], float); P, Q, k = {}, {}, 0
    for n in ordre:
        o = os[n]; c = o['c']; v = D[:, k:k + len(c)]; k += len(c)
        loc = np.tile(o['o'], (len(D), 1)); rot = R.identity(len(D))
        r = [i for i, x in enumerate(c) if 'rot' in x]
        if len(c) == 6: loc = loc + v[:, [c.index('Xposition'), c.index('Yposition'), c.index('Zposition')]] * E
        if r: rot = R.from_euler(''.join(c[i][0] for i in r), v[:, r], degrees=True)
        if o['p']: Q[n] = Q[o['p']] * rot; P[n] = P[o['p']] + Q[o['p']].apply(loc)
        else: Q[n], P[n] = rot, loc
    return P, Q, dt
