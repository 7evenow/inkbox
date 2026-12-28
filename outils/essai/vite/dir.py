import sys
sys.path[:0]=['/home/user/inkbox/sources-perso/combat','/home/user/inkbox/sources-perso']
import numpy as np
from animations import *
import animations_garde as g
def avant(P):
    P=complet(P);out={}
    corps=np.eye(3)
    for n in ("bassin","dos","torse"):
        x,y,z=P[n];corps=corps@rz(z)@ry(y)@rx(x)
    for c,s in COTES:
        p,e,y=P["bras"+c];W=rz(s*y)@rx(p)@ry(-s*e)
        b=corps@W@np.array([0,0,-1.]);f=corps@W@rx(-float(P["coude"+c][0]))@np.array([0,0,-1.])
        out[c]=dict(bras=np.round([-b[0]*1,-b[1],b[2]],2),avantbras=np.round([-f[0]*1,-f[1],f[2]],2))
    return out
if __name__=='__main__':
    print(COTES)
    for n in('HAUTE_POING','HAUTE_LAME','HAUTE_TENTACULES'):print(n,avant(getattr(g,n)))
