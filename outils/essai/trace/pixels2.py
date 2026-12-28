import glob,sys,numpy as np
from PIL import Image
dos=sys.argv[1]
L=lambda f:np.asarray(Image.open(f).convert('RGB')).astype(int)
r=[]
for f in sorted(glob.glob(dos+'/ref-*_*.png')):
    a,b=L(f),L(f.replace('ref-','neuf-')); d=np.abs(a-b).max(axis=2); r.append((int((d>24).sum()),int((d>0).sum()),f.split('/')[-1]))
r.sort(reverse=True); print(len(r),'photos, identiques :',sum(x[1]==0 for x in r)); print(r[:10])
