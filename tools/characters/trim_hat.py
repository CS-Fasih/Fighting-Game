#!/usr/bin/env python3
"""Narrows the brim of a wide hat in a character sheet, because the 3D builder turns a wide brim into a ball. usage: trim_hat.py sheet.jpg [how much wider than the crown]"""
import sys, cv2, numpy as np
from scipy.ndimage import gaussian_filter1d as gf
p=sys.argv[1]; k=float(sys.argv[2]) if len(sys.argv)>2 else 1.12; im=cv2.imread(p).astype(np.float32); H,W=im.shape[:2]; out=im.copy()
for x0,x1 in ((0,W//2),(W//2,W)):
    v=im[:,x0:x1]; bg=np.median(np.concatenate([v[:,:12],v[:,-12:]],1),1,keepdims=True); m=np.abs(v-bg).max(2)>26; m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5)))>0
    rows=np.nonzero(m.any(1))[0]; top=rows[0]; hgt=rows[-1]-top; zone=np.arange(top,top+int(hgt*.13)); cx=np.mean([np.nonzero(m[y])[0].mean() for y in zone[:25]]); half=np.array([max(cx-np.nonzero(m[y])[0].min(),np.nonzero(m[y])[0].max()-cx) for y in zone]); peak=int(np.argmax(half)); crown=half[max(4,int(peak*.45))]
    s=np.ones(H); T=crown*k; h=np.full(H,T); h[zone]=np.maximum(half,T); h=gf(h,2.); s=T/h; a=T*.84     # inside a nothing moves; a..brim is squeezed into a..T
    yy,xx=np.mgrid[0:H,0:v.shape[1]].astype(np.float32); d=np.abs(xx-cx); q=((h-a)/(T-a))[:,None]; far=np.where(d<=a,d,np.where(d<=T,a+(d-a)*q,h[:,None]+(d-T))); mx=cx+np.sign(xx-cx)*far; w=cv2.remap(v,mx.astype(np.float32),yy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); r=s<.995; out[:,x0:x1][r]=w[r]; print(p.split('/')[-1],'view',x0>0,'top',top,'crown',round(float(crown)),'brim',round(float(half.max())),'->',round(float(T)))
cv2.imwrite(p,np.clip(out,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,95])
