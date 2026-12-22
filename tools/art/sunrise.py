#!/usr/bin/env python3
"""The ending picture: the game's own rooftop, the morning after. usage: sunrise.py"""
import os, cv2, numpy as np
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",".."); im=cv2.imread(f"{R}/art/stages/rooftop.jpg").astype(np.float32)/255; H,W=im.shape[:2]; rng=np.random.default_rng(4)
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); h,s,v=hsv[...,0],hsv[...,1],hsv[...,2]; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); u,w=xx/W,yy/H
mixc=lambda a,b,t:a+(b-a)*np.clip(t,0,1)[...,None]
C=lambda x:np.array([int(x[i:i+2],16) for i in (5,3,1)],np.float32)/255
# what is sky and skyline: violet, not too dark, above the parapet
hor=.735; air=((h>236)&(h<318)&(s>.18)&(v>.165)).astype(np.float32); air*=np.clip((hor+.015-w)/.03,0,1); air=cv2.morphologyEx(air,cv2.MORPH_CLOSE,np.ones((3,3))); air=cv2.GaussianBlur(cv2.medianBlur((air*255).astype(np.uint8),3).astype(np.float32)/255,(0,0),.8)
# the neon sign: very bright, very saturated tubes and their glow
sign=((w>.18)&(w<.52)&(u>.24)&(u<.74)); tube=(sign&(v>.62)&(s>.30)&((h>298)|(h<215))).astype(np.float32); glow=cv2.GaussianBlur(tube,(0,0),16); tube=np.clip(cv2.GaussianBlur(tube,(0,0),1.2)*1.4,0,1)
# buildings are lighter than the sky behind them and full of windows
blur=cv2.GaussianBlur(v,(0,0),2.2); city=np.clip((w-.40)/.06,0,1)*np.clip((np.abs(cv2.Laplacian(cv2.GaussianBlur(v,(0,0),1.),cv2.CV_32F))-.004)/.02,0,1); city=np.clip(cv2.GaussianBlur(city,(0,0),7)*2.6,0,1)*np.clip((w-.43)/.05,0,1)
sx,sy=.615*W,.600*H; dist=np.hypot(xx-sx,(yy-sy)*1.05); ang=np.arctan2(yy-sy,xx-sx)
sky=mixc(C('#3f86c9'),C('#8fc4dc'),w/.24); sky=mixc(sky,C('#ffd9a0'),(w-.18)/.26); sky=mixc(sky,C('#ffb25e'),(w-.42)/.16); sky=mixc(sky,C('#ff8a4a'),(w-.58)/.15)
sky=mixc(sky,C('#fff0b8'),np.exp(-(dist/(.24*W))**2)*.95); rays=np.clip(.5+.5*np.sin(ang*22+.6),0,1)**3*np.exp(-dist/(.42*W))*np.clip((dist-.05*W)/(.05*W),0,1); sky=mixc(sky,C('#fff3c9'),rays*.55); disc=np.clip((.052*W-dist)/2.,0,1); sky=mixc(sky,C('#fffbe6'),disc)
for _ in range(9):                                                      # thin morning clouds
    cy,cx,l,t=rng.uniform(.08,.44)*H,rng.uniform(0,1)*W,rng.uniform(.10,.24)*W,rng.uniform(4,10); c=np.exp(-((xx-cx)/l)**2-((yy-cy-6*np.sin((xx-cx)/60))/t)**2); sky=mixc(sky,C('#fff1dc'),c*.55)
det=np.clip((v-blur)*2.2+.5,0,1); hz=mixc(C('#c96a55'),C('#ffb377'),1-np.clip((dist/(.5*W)),0,1)); town=hz*(.80+.36*(blur/(blur.max()+1e-6)))[...,None]; town=town*(1+(det-.5)*.5)[...,None]; town=mixc(town,C('#ffd592'),np.exp(-(dist/(.15*W))**2)*.75)
back=mixc(sky,town,city)
# the roof itself in daylight: neutral greys, warm light from behind
g=im.copy(); grey=g@np.array([.114,.587,.299],np.float32); day=mixc(g,np.repeat(grey[...,None],3,2),np.full_like(w,.42)); day=np.clip(day*np.array([.78,1.04,1.34],np.float32),0,1)**.70; day*=(.94+.34*np.exp(-(dist/(.40*W))**2))[...,None]; day=mixc(day,C('#ffcf8d'),np.exp(-(dist/(.30*W))**2)*.34*np.clip((hor-w)/.1+.4,0,1)*np.clip(grey*3,0,1)); floor=np.clip((w-hor)/.04,0,1); refl=np.exp(-((xx-sx)/(.17*W))**2)*floor*np.exp(-(w-hor)*5); day=mixc(day,C('#ffd58c'),refl*.55*np.clip(grey*2.6,0,1))
# tubes switched off: plain milky glass
off=mixc(C('#8d8478'),C('#efe6d2'),np.clip((cv2.GaussianBlur(grey,(0,0),1.)-.35)*2,0,1)); pink=np.clip(glow*2,0,1)*(1-tube); day=mixc(day,np.repeat((day.mean(2))[...,None],3,2)*np.array([.86,.98,1.12],np.float32),pink*.8); day=mixc(day,off,tube)
out=mixc(day,back,air*(1-tube)); out=out+(np.exp(-dist/(.16*W))*.22)[...,None]*C('#ffe2a6'); 
o=(np.clip(out,0,1)*255).astype(np.uint8)
for i in range(11):                                                     # birds
    a,b=rng.uniform(.10,.52)*W,rng.uniform(.07,.30)*H; z=rng.uniform(7,15); t=rng.uniform(-.35,.35); p=np.array([[a-z,b-z*.42+t*z],[a-z*.45,b-z*.62+t*z*.4],[a,b],[a+z*.45,b-z*.62-t*z*.4],[a+z,b-z*.38-t*z]]).astype(np.int32); cv2.polylines(o,[p],False,(48,34,58),2,cv2.LINE_AA)
o=o[int(H*.04):int(H*.985)]; cv2.imwrite(f"{R}/art/key/sunrise.png",o); cv2.imwrite(f"{R}/public/assets/ui/sunrise.webp",o,[cv2.IMWRITE_WEBP_QUALITY,84]); print(o.shape, os.path.getsize(f"{R}/public/assets/ui/sunrise.webp")//1024,"KB")
