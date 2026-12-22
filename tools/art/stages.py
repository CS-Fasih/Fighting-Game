#!/usr/bin/env python3
"""Prepare painted stage art for the game: crop, fix the midnight clock, key out the crowd. usage: stages.py marker.ttf"""
import cv2, numpy as np, os, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",".."); src=f"{root}/art/stages"; out=f"{root}/public/assets/stages"; os.makedirs(out,exist_ok=True)
def save(name,img,q=80): cv2.imwrite(f"{out}/{name}.webp",img,[cv2.IMWRITE_WEBP_QUALITY,q]); print(name,img.shape[1],"x",img.shape[0],os.path.getsize(f"{out}/{name}.webp")//1024,"KB")
for n in ["rooftop","alley","depot","ambulance","mall","club","sorting","fish","doors","flowers","cemetery","clocktower"]:
    im=cv2.imread(f"{src}/{'clocktower2' if n=='clocktower' else n}.jpg"); h,w=im.shape[:2]
    if n=="clocktower":
        s=w/1200; c=np.array([599,278])*s; m=np.zeros((h,w),np.uint8)
        for tip,t in (((496,193),34),((708,128),40),((602,176),26)):
            cv2.line(m,tuple(int(v) for v in c),tuple(int(v*s) for v in tip),255,int(t*s*.62))
        cv2.circle(m,tuple(int(v) for v in c),int(20*s),255,-1)
        # borrow the hidden dial from its mirror image, then smooth the joins
        M=cv2.getRotationMatrix2D(tuple(float(v) for v in c),180,1); rot=cv2.warpAffine(im,M,(w,h),flags=cv2.INTER_CUBIC); inner=np.hypot(*(np.indices((h,w))[::-1]-c[:,None,None]))<96*s
        soft=cv2.GaussianBlur(m,(0,0),3)[...,None]/255.; im=np.where(inner[...,None],im*(1-soft)+rot*soft,im).astype(np.uint8); m2=m.copy(); m2[inner]=0
        im=cv2.inpaint(im,m2,7,cv2.INPAINT_TELEA)
        lay=np.zeros((h,w,3),np.uint8)
        def hand(L,W,col):
            p=np.array([[-W*.35,18],[W*.35,18],[W,-L*.62],[0,-L],[-W,-L*.62]])*s+c; cv2.fillPoly(lay,[p.astype(np.int32)],col,cv2.LINE_AA)
        hand(118,9,(150,215,255)); hand(80,13,(205,240,255)); cv2.circle(lay,tuple(int(v) for v in c),int(13*s),(150,215,255),-1,cv2.LINE_AA)
        glow=cv2.GaussianBlur(lay,(0,0),13*s/1.6).astype(float); a=(lay.max(-1,keepdims=True)>40)*1.
        im=np.clip(im+glow*np.array([.35,.7,1.])*1.1,0,255); im=(im*(1-a)+lay*a).astype(np.uint8); cv2.circle(im,tuple(int(v) for v in c),int(7*s),(40,60,110),-1,cv2.LINE_AA)
    lum=im.astype(float).mean((1,2)); bot=h
    while bot>h*.7 and lum[bot-1]<9: bot-=1
    im=im[4:bot-3]; save(n,cv2.resize(im,(1600,int(round(1600*im.shape[0]/w))),interpolation=cv2.INTER_AREA))
# crowd
im=cv2.imread(f"{src}/crowd1.jpg").astype(np.float32); b,g,r=im[...,0],im[...,1],im[...,2]
key=g-np.maximum(r,b); a=np.clip(1-(key-28)/70,0,1); im[...,1]=np.minimum(g,np.maximum(r,b)+8)
pil=Image.fromarray(cv2.cvtColor(np.clip(im,0,255).astype(np.uint8),cv2.COLOR_BGR2RGB)); font=lambda z:ImageFont.truetype(sys.argv[1],z)
for (x,y,rot,t,z) in ((764,152,5,"K.O.",30),(1297,110,4,"OUCH",19)):
    l=Image.new("RGBA",(220,90)); ImageDraw.Draw(l).text((110,45),t,font=font(z),fill=(24,16,40,255),anchor="mm"); l=l.rotate(rot,resample=Image.BICUBIC); pil.paste(l,(x-110,y-45),l)
rgb=cv2.cvtColor(np.array(pil),cv2.COLOR_RGB2BGR); ys=np.nonzero(a.max(1)>.5)[0]; y0,y1=ys.min()-4,ys.max()+2
rgba=np.dstack([rgb,(a*255).astype(np.uint8)])[y0:y1]; rgba[rgba[...,3]<8]=0; save("crowd",cv2.resize(rgba,(1600,int(1600*rgba.shape[0]/rgba.shape[1])),interpolation=cv2.INTER_AREA),84)
