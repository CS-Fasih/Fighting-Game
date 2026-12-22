#!/usr/bin/env python3
"""Draws the FIGHT SHIFT logo as SVG from the Bungee font outlines. usage: logo.py Bungee.ttf outdir
The G is the stopped tower clock and the I below it is its pendulum, which is why SHIFT is shifted."""
import sys, math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
F=TTFont(sys.argv[1]); out=sys.argv[2]; gs=F.getGlyphSet(); cm=F.getBestCmap(); S=.2
def glyph(ch,x,y,sx=1.): p=SVGPathPen(gs,lambda v:f"{v:.1f}"); gs[cm[ord(ch)]].draw(TransformPen(p,(S*sx,0,0,-S,x,y))); b=BoundsPen(gs); gs[cm[ord(ch)]].draw(b); return p.getCommands(),[v*S for v in b.bounds]
def word(w,y,gap=5): 
    x=0; o=[]
    for ch in w: d,b=glyph(ch,0,0); x-=b[0]; d,_=glyph(ch,x,y); o.append((ch,d,x+b[0],x+b[2],y-b[3],y-b[1])); x+=b[2]+gap
    return o
A=word("FIGHT",0); hgt=A[0][5]-A[0][4]; B=word("SHIFT",hgt+13)
g=A[2]; R=hgt/2*1.17; T=hgt*.265; cy=(g[4]+g[5])/2
# make room for the round clock, then slide SHIFT so its I hangs under the clock
gx=g[2]+R; move=(gx+R)-g[3]; cx=gx
fight=[]; 
def shift(ch,y,x0):  # redraw a letter with its left edge at x0
    d,b=glyph(ch,0,0); d,_=glyph(ch,x0-b[0],y); return d
for i,l in enumerate(A):
    if i==2: continue
    fight.append(shift(l[0],0,l[2]+(move if i>2 else 0)))
I=B[2]; dx=cx-(I[2]+I[3])/2; sh=[shift(l[0],hgt+13,l[2]+dx) for l in B]
def P(a,r): return cx+math.cos(math.radians(a))*r, cy+math.sin(math.radians(a))*r
r1,r0=R,R-T; a0,a1=-38,360-90-90  # ring is open between -38 and 0 degrees
x1,y1=P(-40,r1); x2,y2=P(0,r1); x3,y3=P(0,r0); x4,y4=P(-40,r0); bar=T*.92
ring=f"M{x1:.1f} {y1:.1f}A{r1:.1f} {r1:.1f} 0 1 0 {cx+math.sqrt(r1*r1-bar*bar):.1f} {cy+bar:.1f}L{cx+r1:.1f} {cy-bar*.12:.1f}L{cx+r0*.24:.1f} {cy-bar*.12:.1f}L{cx+r0*.24:.1f} {cy+bar:.1f}L{cx+math.sqrt(r0*r0-bar*bar):.1f} {cy+bar:.1f}A{r0:.1f} {r0:.1f} 0 1 1 {x4:.1f} {y4:.1f}Z"
hand=lambda w,l,b:f"M{cx-w:.1f} {cy+b:.1f}L{cx-w*.7:.1f} {cy-l+w:.1f}L{cx:.1f} {cy-l:.1f}L{cx+w*.7:.1f} {cy-l+w:.1f}L{cx+w:.1f} {cy+b:.1f}Z"
hands=hand(T*.26,r0*.93,T*.3)
allp=" ".join(fight+[ring]+sh); x0=min(A[0][2],B[0][2]+dx); x9=max(A[-1][3]+move,B[-1][3]+dx); pad=26; W=x9-x0+pad*2; H=(hgt*2+13)+pad*2+(R-hgt/2); vb=f"{x0-pad:.1f} {g[4]-pad-(R-hgt/2):.1f} {W:.1f} {H:.1f}"
ex="".join(f'<use href="#lg" x="{i*.9:.1f}" y="{i*1.15:.1f}" fill="#0d0a18" stroke="#0d0a18" stroke-width="13" stroke-linejoin="round"/>' for i in range(1,11,2))
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="FIGHT SHIFT"><defs><g id="lf"><path d="{" ".join(fight)}"/><path d="{ring}"/></g><path id="ls" d="{" ".join(sh)}"/><g id="lg"><use href="#lf"/><use href="#ls"/></g>
<linearGradient id="g1" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="{g[4]:.0f}" y2="{g[5]:.0f}"><stop offset="0" stop-color="#ffe45c"/><stop offset=".5" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff6a1f"/></linearGradient><linearGradient id="g2" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="{g[5]+13:.0f}" y2="{g[5]+13+hgt:.0f}"><stop offset="0" stop-color="#ff7ac0"/><stop offset=".55" stop-color="#ff3fa4"/><stop offset="1" stop-color="#c21c86"/></linearGradient>
<pattern id="ht" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="3" cy="3" r="1.35" fill="#0d0a18"/></pattern><linearGradient id="hm" x1="0" x2="0" y1="0" y2="1"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="hk" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#hm)"/></mask></defs>
{ex}<use href="#lg" fill="#fdf3df" stroke="#0d0a18" stroke-width="13" stroke-linejoin="round"/><use href="#lg" fill="#fdf3df" stroke="#fdf3df" stroke-width="6.4" stroke-linejoin="round"/>
<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r0+1:.1f}" fill="#1d1436"/>{"".join(f'<circle cx="{cx+math.sin(math.radians(a))*r0*.78:.1f}" cy="{cy-math.cos(math.radians(a))*r0*.78:.1f}" r="{2.2 if a%90 else 3.2}" fill="#8f7fc4"/>' for a in range(30,360,30) if a not in (90,))}
<use href="#lf" fill="url(#g1)"/><use href="#ls" fill="url(#g2)"/><g opacity=".2"><use href="#lf" fill="url(#ht)" mask="url(#hk)"/><use href="#ls" fill="url(#ht)" mask="url(#hk)"/></g>
<g class="hands"><path d="{hands}" fill="#fff" stroke="#0d0a18" stroke-width="2.6" stroke-linejoin="round"/><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{T*.3:.1f}" fill="#ff3fa4" stroke="#0d0a18" stroke-width="2.4"/></g></svg>'''
os.makedirs(out,exist_ok=True); open(f"{out}/logo.svg","w").write(svg); print(vb,"clock at",round(cx,1),round(cy,1),"r",round(R,1),len(svg)//1024,"KB")
