#!/usr/bin/env python3
"""Synthesizes every sound effect. usage: sfx.py outdir"""
import sys, os, numpy as np
sys.path.insert(0,os.path.dirname(__file__)); from dsp import *
from scipy.io import wavfile
o=sys.argv[1]; os.makedirs(o,exist_ok=True)
def out(n,x,p=.9): x=fade(norm(x,p)); wavfile.write(f"{o}/{n}.wav",SR,(x*32767).astype(np.int16))
def thump(d,f0,f1,c=5.): return sweep(d,f0,f1,.45)*env(int(d*SR),.001,d,c)
def smack(d,lo,hi,c=6.): x=noise(d); return filt(x,[lo,hi],"band")*env(len(x),.0008,d,c)
def whoosh(d,f0,f1,q=.6):
    x=noise(d); n=len(x); y=np.zeros(n); k=24
    for i in range(k):
        a=int(i*n/k); b=min(n,int((i+2)*n/k)); f=f0+(f1-f0)*np.sin(np.pi*(i+.5)/k); seg=filt(x[max(0,a-400):b],[f*(1-q*.5),f*(1+q)],"band")[-(b-a):]; w=np.hanning(b-a); y[a:b]+=seg*w
    return y*np.hanning(n)**.7
out("whoosh1",whoosh(.17,500,1900)); out("whoosh2",whoosh(.24,300,1300),.95); out("whoosh3",mix((0,whoosh(.34,160,900),1),(0,whoosh(.3,900,2600),.25)))
for i,(f,g) in enumerate([(150,1),(170,1.05),(135,.95)]): out(f"hit{i+1}",drive(mix((0,thump(.16,f*1.6,f*.45),1.1),(0,smack(.07,900,4200),.9),(.002,smack(.12,300,1100),.7)),2.2))
for i,f in enumerate([120,105]): out(f"heavy{i+1}",verb(drive(mix((0,thump(.32,f*2,f*.32,4),1.4),(0,smack(.1,700,5200),1.),(.004,smack(.2,180,900),1.),(.012,smack(.05,2500,8000),.35)),3.),.3,.18))
out("block",drive(mix((0,thump(.1,240,120),.8),(0,smack(.06,1200,3200),.8),(0,fm(.12,310,1.41,3,20)*env(int(.12*SR),.001,.12),.35)),1.8)); out("armor",mix((0,fm(.3,420,2.76,5,12)*env(int(.3*SR),.001,.3),.7),(0,thump(.15,200,90),.8)))
out("parry",verb(mix((0,fm(.6,1250,1.5,2.2,6)*env(int(.6*SR),.001,.6,4),.8),(0,fm(.5,1870,2.,1.6,8)*env(int(.5*SR),.001,.5,5),.5),(0,smack(.04,3000,9000),.6)),.5,.3,9000)); out("counter",verb(mix((0,sweep(.2,1500,300,.5)*env(int(.2*SR),.001,.2),.4),(0,thump(.3,220,48,4),1.2),(0,smack(.12,600,6000),1.1)),.3,.22))
out("wall",verb(drive(mix((0,thump(.4,130,32,3.5),1.5),(0,smack(.25,200,2400,5),1.),(.05,smack(.3,1500,6000,6),.4),(.11,smack(.2,900,4000,8),.3)),3),.5,.3)); out("slam",verb(drive(mix((0,thump(.45,110,28,3.5),1.6),(0,smack(.2,150,1500,5),1.),(.02,smack(.1,2000,7000),.3)),3),.45,.25)); out("fall",drive(mix((0,thump(.22,120,45),1.1),(0,smack(.12,200,1200),.7)),2)); out("step",mix((0,thump(.07,140,60),.7),(0,smack(.05,400,1800),.5)),.6)
out("jump",whoosh(.2,300,1000)*.8,.6); out("dash",mix((0,whoosh(.22,400,1500),1),(0,smack(.08,300,1400),.3)),.75); out("grab",mix((0,smack(.08,500,2200),.9),(.05,smack(.1,250,1200),.8),(0,thump(.1,180,80),.6)))
out("ko",verb(drive(mix((0,thump(.9,150,24,3),1.8),(0,smack(.5,120,3000,4),1.2),(0,sweep(.5,2400,90,.4)*env(int(.5*SR),.001,.5,5),.35),(.03,smack(.3,3000,9000,6),.4)),3.4),1.3,.45)); out("superon",verb(mix((0,sweep(.7,110,1500,1.6,"saw")*np.linspace(0,1,int(.7*SR))**1.4,.35),(0,whoosh(.72,500,5200),.7),(.68,fm(.8,880,1.5,3,4)*env(int(.8*SR),.001,.8,4),.7),(.68,thump(.5,160,38,3.5),1.2)),.8,.35)); out("superhit",verb(drive(mix((0,thump(.7,170,26,3),1.7),(0,smack(.35,200,5000,5),1.2)),3),.8,.35))
def zap(d,f): x=t(d); s=np.sign(np.sin(2*np.pi*f*x+6*np.sin(2*np.pi*f*.37*x)))*(R.uniform(0,1,len(x))>.25); return filt(s,[600,7000],"band")*env(len(x),.001,d,4)
out("volt",drive(mix((0,zap(.32,130),.9),(0,thump(.15,220,70),.8),(.05,zap(.2,210),.5)),2)); x=noise(.55); out("fire",mix((0,filt(x,[120,1700],"band")*env(len(x),.02,.55,3.5)*(1+.5*np.sin(2*np.pi*23*t(.55))),1.),(0,thump(.2,150,50),.7))); out("ice",verb(mix(*[(R.uniform(0,.12),fm(.35,R.uniform(1800,5200),2.7,1.4,9)*env(int(.35*SR),.001,.35,7),.32) for _ in range(9)],(0,smack(.08,2500,9000),.7)),.35,.25,9000))
def blob(f): return sweep(.09,f,f*2.4,1.3)*env(int(.09*SR),.004,.09,4)
out("water",mix((0,filt(noise(.35),[500,3400],"band")*env(int(.35*SR),.01,.35,4),.7),*[(R.uniform(0,.25),blob(R.uniform(260,900)),.45) for _ in range(9)])); out("bubble",mix(*[(i*.05,blob(300+i*110),.6) for i in range(5)]),.7); out("sound",drive(mix((0,sweep(.45,95,38,.6)*env(int(.45*SR),.003,.45,3),1.4),(0,tone(.3,190,"saw")*env(int(.3*SR),.002,.3,5),.3)),2.6)); out("leaf",mix((0,whoosh(.2,1800,6000),.8),(.04,smack(.1,2600,7000),.5)),.7)
x=t(.8); out("ghost",verb(np.sin(2*np.pi*(420+90*np.sin(2*np.pi*5*x)-180*x)*x)*env(len(x),.12,.8,3)*.7+filt(noise(.8),[500,1500],"band")*env(len(x),.1,.8,3)*.5,.9,.5),.7); out("time",verb(mix(*[(i*.11,fm(.1,2100 if i%2 else 1650,1.4,1.2,30)*env(int(.1*SR),.001,.1,8),.8) for i in range(4)],(0,sweep(.6,900,120,.6)*env(int(.6*SR),.01,.6,4),.4)),.6,.35)); out("gold",verb(mix((0,fm(.35,1320,2.1,2,10)*env(int(.35*SR),.001,.35,6),.7),(.07,fm(.5,1980,2.1,2,8)*env(int(.5*SR),.001,.5,6),.7)),.35,.25,9000)); out("heal",verb(mix(*[(i*.08,fm(.5,[523,659,784,1046][i],2,1,5)*env(int(.5*SR),.01,.5,5),.5) for i in range(4)]),.5,.35),.7); out("boom",verb(drive(mix((0,thump(.7,120,25,3),1.7),(0,filt(noise(.7),1400)*env(int(.7*SR),.002,.7,4),1.3)),3),.7,.3))
out("tag",verb(mix((0,fm(.14,1175,1,1.5,8)*env(int(.14*SR),.002,.14,4),.7),(.13,fm(.3,1568,1,1.5,6)*env(int(.3*SR),.002,.3,5),.8),(0,whoosh(.3,400,2400),.7)),.3,.2)); out("overtime",mix(*[(i*.19,mix((0,tone(.16,740,"sq")*env(int(.16*SR),.004,.16,2),.4),(0,tone(.16,554,"sq")*env(int(.16*SR),.004,.16,2),.4)),1) for i in range(3)]),.55)
# interface
out("move",mix((0,thump(.05,520,300),.7),(0,smack(.03,2000,6000),.3)),.5); out("ok",mix((0,thump(.09,420,140),1),(0,smack(.05,800,3500),.7),(.045,fm(.16,1180,2,1.2,14)*env(int(.16*SR),.001,.16,6),.45)),.75); out("back",mix((0,thump(.1,260,120),1),(0,smack(.05,500,2000),.5)),.6); out("no",mix((0,tone(.1,160,"sq")*env(int(.1*SR),.002,.1,3),.6),(.1,tone(.16,130,"sq")*env(int(.16*SR),.002,.16,3),.6)),.45)
out("punch",verb(mix((0,smack(.05,700,3000),.9),(0,thump(.1,200,70),1.1),(.07,smack(.04,1800,6000),.6),(.13,fm(.9,1568,2.01,1.6,3)*env(int(.9*SR),.001,.9,4),.7),(.13,fm(.9,2093,2.01,1.2,4)*env(int(.9*SR),.001,.9,5),.35)),.4,.2,9000)); out("stamp",verb(drive(mix((0,thump(.16,170,50),1.5),(0,smack(.08,300,2200),.9)),2.4),.2,.12)); out("coin",mix(*[(i*.055,fm(.22,[1760,2217,2637,3136][i%4],2.4,1.5,14)*env(int(.22*SR),.001,.22,6),.6) for i in range(5)]),.7); out("unlock",verb(mix(*[(i*.1,fm(.6,[523,659,784,1046,1318][i],2,2,4)*env(int(.6*SR),.003,.6,4),.5) for i in range(5)],(.4,thump(.4,150,50,4),.8)),.7,.35)); out("tick",mix((0,fm(.05,1900,1.4,1,40)*env(int(.05*SR),.0005,.05,8),1)),.5)
out("chime",verb(mix((0,fm(1.1,784,1,.8,2)*env(int(1.1*SR),.004,1.1,3.5),.7),(.32,fm(1.3,587,1,.8,2)*env(int(1.3*SR),.004,1.3,3.5),.7)),.7,.3),.7)
# a crowd: many formant-shaped noise voices
def crowd(d,up,n=26):
    y=np.zeros(int(d*SR)); x=t(d)
    for _ in range(n):
        f=R.uniform(130,340); vib=1+.02*np.sin(2*np.pi*R.uniform(4,7)*x+R.uniform(0,6)); g=(1+up*x/d) if up else (1-.12*x/d); s=2*((np.cumsum(f*vib*g)/SR)%1)-1; fo=R.choice([[700,1150],[560,900],[640,1700]]); v=filt(s,[fo[0]*.8,fo[0]*1.25],"band",1)+.6*filt(s,[fo[1]*.85,fo[1]*1.2],"band",1); a=R.uniform(0,.25*d); e=np.clip((x-a)/.12,0,1)*np.exp(-np.maximum(0,x-a-.3*d)*R.uniform(1.2,2.6)); y+=v*e*R.uniform(.5,1)
    return y/n*6+filt(noise(d),[500,3200],"band")*np.clip(x/.15,0,1)*np.exp(-x*2/d)*.35
out("cheer",verb(crowd(1.9,.25),.5,.3),.7); out("ooh",verb(crowd(1.1,-.25,18),.4,.3),.6); amb=crowd(6,0,40)*.3+filt(noise(6),[200,1400],"band")*.5; k=int(.6*SR); amb[:k]=amb[:k]*np.linspace(0,1,k)+amb[-k:]*np.linspace(1,0,k); out("ambience",amb[:-k],.4)
print(len(os.listdir(o)),"sounds")
