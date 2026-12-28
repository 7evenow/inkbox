import sys
from dir import *
from scipy.optimize import minimize
def viser(P,c,bras,av):
    """Rend bras, coude pour ce côté."""
    P=dict(P);u=lambda v:np.array(v)/np.linalg.norm(v)
    s=1 if c=='G' else -1
    b0,a0=u(bras),u(av)
    def f(x):
        Q=dict(P);Q['bras'+c]=list(x[:3]);Q['coude'+c]=x[3]
        r=avant2(Q,c);return ((r[0]-b0)**2).sum()+1.4*((r[1]-a0)**2).sum()+1e-6*(x[0]**2+x[1]**2+x[2]**2)
    best=min((minimize(f,x0,method='Nelder-Mead',options=dict(maxiter=4000,xatol=.01,fatol=1e-7)) for x0 in([-60,10,20,90],[-30,30,50,90],[-90,-10,10,60],[-60,-20,70,100])),key=lambda r:r.fun+ (10 if not(0<=r.x[3]<=145) else 0))
    r=avant2({**P,'bras'+c:list(best.x[:3]),'coude'+c:best.x[3]},c)
    print(c,np.round(best.x).astype(int),'err',round(best.fun,3),np.round(r,2).tolist())
def avant2(P,c):
    P=complet(P);corps=np.eye(3)
    for n in ("bassin","dos","torse"):
        x,y,z=P[n];corps=corps@rz(z)@ry(y)@rx(x)
    s=1 if c=='G' else -1
    p,e,y=P["bras"+c];W=rz(s*y)@rx(p)@ry(-s*e)
    f=lambda v:np.array([-v[0],-v[1],v[2]])
    return f(corps@W@np.array([0,0,-1.])),f(corps@W@rx(-float(P["coude"+c][0]))@np.array([0,0,-1.]))
if __name__=='__main__':
    print('lame');viser(g.HAUTE_LAME,'D',[.4,.5,-.6],[-.75,.42,.52]);viser(g.HAUTE_LAME,'G',[-.35,.5,-.7],[.35,.6,.6])
    print('poing');viser(g.HAUTE_POING,'D',[.2,.6,-.7],[-.15,.2,.96]);viser(g.HAUTE_POING,'G',[-.15,.75,-.6],[.12,.15,.97])
    print('tent');viser(g.HAUTE_TENTACULES,'D',[.2,.8,-.45],[-.45,.7,.5]);viser(g.HAUTE_TENTACULES,'G',[-.2,.8,-.45],[.45,.7,.5])
