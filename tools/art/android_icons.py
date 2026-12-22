#!/usr/bin/env python3
"""Launcher icons and splash for Android from store/graphics. Run tools/art/store.mjs first."""
import os, shutil, glob
from PIL import Image, ImageDraw
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",".."); G=f"{R}/store/graphics"; A=f"{R}/android/app/src/main/res"; D={"mdpi":1,"hdpi":1.5,"xhdpi":2,"xxhdpi":3,"xxxhdpi":4}
fg=Image.open(f"{G}/adaptive-foreground.png").convert("RGBA"); bg=Image.open(f"{G}/adaptive-background.png").convert("RGB"); full=bg.convert("RGBA"); full.alpha_composite(fg); art=full.crop((72,72,360,360))
def shape(im,s,round_):
    k=4; im=im.resize((s*k,s*k),Image.LANCZOS); m=Image.new("L",im.size,0); d=ImageDraw.Draw(m); (d.ellipse if round_ else d.rounded_rectangle)(*(([0,0,s*k-1,s*k-1],) if round_ else ([0,0,s*k-1,s*k-1],s*k*.2)),fill=255); o=Image.new("RGBA",im.size); o.paste(im,(0,0),m); return o.resize((s,s),Image.LANCZOS)
# one-colour version for themed icons: the clock from the logo
mono=Image.new("RGBA",(864,864)); d=ImageDraw.Draw(mono); c=432; r=212; d.ellipse([c-r,c-r,c+r,c+r],fill=(255,)*4); d.ellipse([c-128,c-128,c+128,c+128],fill=(0,)*4); d.polygon([(c,c),(c+250,c-190),(c+260,c+2)],fill=(0,)*4); d.rounded_rectangle([c+8,c,c+r,c+66],10,fill=(255,)*4); d.rounded_rectangle([c-17,c-104,c+17,c+22],15,fill=(255,)*4)
for n,k in D.items():
    p=f"{A}/mipmap-{n}"; os.makedirs(p,exist_ok=True); shape(art,int(48*k),False).save(f"{p}/ic_launcher.png",optimize=True); shape(art,int(48*k),True).save(f"{p}/ic_launcher_round.png",optimize=True); s=int(108*k)
    fg.resize((s,s),Image.LANCZOS).save(f"{p}/ic_launcher_foreground.png",optimize=True); bg.resize((s,s),Image.LANCZOS).save(f"{p}/ic_launcher_background.png",optimize=True); mono.resize((s,s),Image.LANCZOS).save(f"{p}/ic_launcher_monochrome.png",optimize=True)
x='''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
'''
for n in ("ic_launcher","ic_launcher_round"): open(f"{A}/mipmap-anydpi-v26/{n}.xml","w").write(x)
# splash: the fighter inside the circle Android cuts out (inner two thirds of the picture)
os.makedirs(f"{A}/drawable-xxxhdpi",exist_ok=True); s=Image.new("RGBA",(1152,1152)); s.alpha_composite(shape(art,760,True),(196,196)); s.save(f"{A}/drawable-xxxhdpi/splash_icon.png",optimize=True)
print("icons written")
