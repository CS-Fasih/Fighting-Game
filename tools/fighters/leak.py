import sys, numpy as np; sys.path.insert(0,"t2")
from hull import *
import scipy.ndimage as ndi
r=np.load(sys.argv[1]+"/raw.npz"); c=r["c"].astype(int); I=r["i"]; lo=c.min(0)-6; S=c.max(0)+8-lo; cc=c-lo; base=np.array([[0,1,1],[1,0,1],[1,1,0]]); wall=np.zeros(S,np.uint8); near=np.zeros(S,bool)
for a in range(3):
    e=cc[I[:,a]]+base[a]; wall[e[:,0],e[:,1],e[:,2]]|=1<<a; near[tuple(e.T)]=True; near[tuple((e+np.eye(3,dtype=int)[a]).T)]=True
dist=ndi.distance_transform_edt(~near)
seed=np.zeros(S,bool); seed[0,0,0]=True
for k in (1,2,3,4,6,8,12):
    free=dist>=k; far=flood(wall,free,seed,-1).astype(bool)
    inside=(~far)&free; l,n=ndi.label(inside); s=np.sort(ndi.sum(inside,l,range(1,n+1)))[::-1][:5] if n else []
    print(k,"outside",round(far.mean(),4),"sealed inside pieces",[int(x) for x in s])
