#!/usr/bin/env python3
"""Cut painted portraits off their green backdrop and make the round face icons."""
import cv2, numpy as np, os
from scipy import ndimage as ndi
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",".."); src=f"{root}/art/portraits"; out=f"{root}/public/assets/portraits"; os.makedirs(out,exist_ok=True)
FACE={"bramble":(490,300,430),"brine":(415,190,380),"broth":(425,250,390),"curfew":(437,180,350),"dirtnap":(410,270,390),"joule":(422,232,380),"latch":(419,182,350),"lullaby":(430,240,420),"sameday":(455,175,390),"stat":(431,220,370),"suds":(416,250,430),"terminus":(440,195,400),"velvet":(407,215,370)}
for n,(cx,cy,sz) in FACE.items():
    im=cv2.imread(f"{src}/{n}.jpg").astype(np.float32); h,w=im.shape[:2]; b,g,r=im[...,0],im[...,1],im[...,2]
    bg=np.median(im[:40].reshape(-1,3),0); key=(g-np.maximum(r,b))/max(1,bg[1]-max(bg[0],bg[2]))
    a=np.clip(1-(key-.22)/.45,0,1)
    lab,k=ndi.label(a>.5); size=ndi.sum(a>.5,lab,np.arange(1,k+1)); keep=1+np.nonzero(size>max(size)*.004)[0]; m=np.isin(lab,keep); a*=ndi.binary_dilation(m,iterations=3)
    if n=="broth": a[600:,760:]=0; a[685:870,708:]=0
    im[...,1]=np.where(a<.999,np.minimum(g,np.maximum(r,b)*1.02+4),np.minimum(g,np.maximum(np.maximum(r,b)+40,g*.0+np.maximum(r,b)*1.35)))
    if n=="broth":                                                      # steam picked up the green of the backdrop
        z=im[:250,500:]; l=z@np.array([.114,.587,.299],np.float32); k=np.clip((z[...,1]-np.maximum(z[...,0],z[...,2])*.98)/12,0,1)[...,None]; im[:250,500:]=z*(1-k)+np.dstack([l*1.18,l*1.08,l*1.04])*k
    if n=="joule":                                                      # so did the glow of the left neon ring
        z=im[420:650,60:188]; l=z.max(2); k=np.clip((z[...,1]-z[...,2]*.62)/22,0,1)[...,None]; im[420:650,60:188]=z*(1-k)+np.dstack([l*.78,l*.34,l*1.0])*k
    a=cv2.GaussianBlur(a,(0,0),.7); a=np.clip((a-.12)/.8,0,1); rgba=np.dstack([np.clip(im,0,255),a*255]).astype(np.uint8); rgba[rgba[...,3]<6]=0
    cv2.imwrite(f"{out}/{n}.webp",cv2.resize(rgba,(680,int(680*h/w)),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82])
    s=sz//2; y0,x0=max(0,cy-s),max(0,min(w-sz,cx-s)); f=rgba[y0:y0+sz,x0:x0+sz]; cv2.imwrite(f"{out}/{n}_face.webp",cv2.resize(f,(192,192),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,84])
    print(n,os.path.getsize(f"{out}/{n}.webp")//1024,"KB",os.path.getsize(f"{out}/{n}_face.webp")//1024,"KB")
