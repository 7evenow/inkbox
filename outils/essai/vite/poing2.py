from dir import *
from vise import avant2
from scipy.optimize import minimize
def pres(P,c,bras,av,x0,poids=2e-5):
    u=lambda v:np.array(v)/np.linalg.norm(v);b0,a0=u(bras),u(av);x0=np.array(x0,float)
    def f(x):
        r=avant2({**P,'bras'+c:list(x[:3]),'coude'+c:x[3]},c)
        return ((r[0]-b0)**2).sum()+1.4*((r[1]-a0)**2).sum()+poids*((x-x0)**2).sum()/10+(1e-2*min(0,x[3])**2)
    r=minimize(f,x0,method='Nelder-Mead',options=dict(maxiter=6000,xatol=.01,fatol=1e-8));e=avant2({**P,'bras'+c:list(r.x[:3]),'coude'+c:r.x[3]},c)
    print(c,np.round(r.x).astype(int).tolist(),np.round(e,2).tolist())
b=dict(bassin=[-8,0,24],dos=[-8,0,10],torse=[-12,0,22])
r=dict(bassin=[14,6,50],dos=[8,2,14],torse=[10,4,34])
f=dict(bassin=[20,8,4],dos=[5,3,-2],torse=[6,6,2])
c=dict(bassin=[26,10,-44],dos=[2,4,-16],torse=[-2,8,-34])
j=dict(bassin=[-6,0,34],dos=[-6,0,12],torse=[-10,0,28])
print('brandit');pres(b,'G',[-.55,-.7,.1],[-.4,-.85,.3],[-110,45,35,10]);pres(b,'D',[.1,.8,.6],[.05,.85,.52],[-120,10,40,5])
print('jette');pres(j,'G',[-.4,-.85,.25],[-.25,-.9,.35],[-110,45,35,10]);pres(j,'D',[.05,.75,.65],[.0,.8,.6],[-120,10,40,5])
print('ramasse');pres(r,'G',[-.25,-.9,.3],[-.1,-.92,.38],[-115,40,40,4]);pres(r,'D',[.1,.95,.25],[.0,.97,.2],[-120,10,50,5])
print('fauche');pres(f,'G',[-.98,-.1,.05],[-.97,.2,.02],[-120,35,50,6])
print('canon');pres(c,'G',[-.1,.98,-.02],[-.02,.99,.0],[-128,24,70,4])
