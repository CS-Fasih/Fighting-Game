#!/usr/bin/env python3
"""Make the 'Late Shift' colour variants: move chosen hues, leave skin, hair and ink alone."""
import cv2, numpy as np, os
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",".."); d=f"{root}/public/assets/fighters"
# fighter: [(hue from, hue to, new hue, saturation x, value x, minimum saturation)]   hues in degrees
MAP={"joule":[(165,215,288,1.0,1.15,.25)],"broth":[(345,372,168,.95,1.0,.55)],"terminus":[(205,245,350,1.15,1.05,.25),(345,370,44,1,1.3,.5)],"stat":[(58,92,16,1.0,1.0,.35),(205,240,275,.9,1.05,.25)],
"suds":[(195,225,102,.85,1.0,.25),(345,370,212,1.0,1.0,.4),(44,60,328,.9,1.0,.5)],"velvet":[(330,365,158,.95,1.1,.35)],"sameday":[(172,200,50,1.0,1.02,.3),(312,345,262,.95,1.0,.35)],"lullaby":[(255,300,344,1.05,1.05,.18)],
"brine":[(42,58,352,.95,.95,.55),(135,175,214,1.1,1.1,.25)],"latch":[(33,46,338,.85,.92,.70),(130,175,232,1.05,1.15,.2)],"bramble":[(75,135,292,.85,1.2,.18)],"dirtnap":[],"curfew":[(210,250,356,1.0,1.1,.22)]}
for n,rules in MAP.items():
    im=cv2.imread(f"{d}/{n}.webp").astype(np.float32)/255; hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); H,S,V=hsv[...,0].copy(),hsv[...,1].copy(),hsv[...,2].copy(); nh,ns,nv=H.copy(),S.copy(),V.copy()
    for a,b,t,sm,vm,ms in rules:
        c=(a+b)/2; half=(b-a)/2; diff=(H-c+180)%360-180; w=np.clip((half+6-np.abs(diff))/8,0,1)*np.clip((S-ms)/.12+.5,0,1)*np.clip((V-.06)/.06,0,1)
        k=w>.02; nh=np.where(k,(t+diff*.6)%360,nh); ns=np.where(k,np.clip(S*(1+(sm-1)*w),0,1),ns); nv=np.where(k,np.clip(V*(1+(vm-1)*w),0,1),nv)
    if n=="dirtnap":   # black to midnight violet, bones to ghost green
        g=(S<.32); dark=g&(V<.45); nh=np.where(dark,268,nh); ns=np.where(dark,.55,ns); nv=np.where(dark,np.clip(V*1.5+.05,0,1),nv)
        h,w=V.shape; torso=np.zeros_like(V,bool); torso[int(h*.24):int(h*.42),:w//2]=True; bone=torso&(V>.7)&(S<.2); nh=np.where(bone,140,nh); ns=np.where(bone,.5,ns)
    out=cv2.cvtColor(np.dstack([nh,ns,nv]).astype(np.float32),cv2.COLOR_HSV2BGR); cv2.imwrite(f"{d}/{n}_late.webp",np.clip(out*255,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
print("recoloured",len(MAP))
