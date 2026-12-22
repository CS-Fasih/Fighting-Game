#!/usr/bin/env python3
"""The soundtrack, written as code. usage: music.py outdir [track ...]
Every track is a seamless loop: note tails that run past the end are added to the beginning."""
import sys, os, numpy as np
sys.path.insert(0,os.path.dirname(__file__)); from dsp import *
from scipy.io import wavfile
N={'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'Gb':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11}
def hz(s): return 440*2**((N[s[:-1]]+12*(int(s[-1])+1)-69)/12)
def up(s,k): m=N[s[:-1]]+12*int(s[-1])+k; return [q for q,v in N.items() if v==m%12][0]+str(m//12)

class Track:
    def __init__(s,bpm,bars,swing=0.): s.bpm,s.bars,s.sw=bpm,bars,swing; s.st=60/bpm/4; s.n=int(round(bars*16*s.st*SR)); s.bus={k:np.zeros((s.n,2)) for k in ("drum","bass","keys","lead","fx")}; s.kicks=[]; s.memo={}
    def put(s,bus,bar,step,x,g=1.,pan=0.):
        t0=(bar*16+step+(s.sw if int(step)%2 and step==int(step) else 0))*s.st; i=int(t0*SR)%s.n; b=s.bus[bus]; l,r=np.cos((pan+1)*np.pi/4)*1.414,np.sin((pan+1)*np.pi/4)*1.414; k=0
        while k<len(x): m=min(len(x)-k,s.n-i); b[i:i+m,0]+=x[k:k+m]*g*l; b[i:i+m,1]+=x[k:k+m]*g*r; k+=m; i=0
    def c(s,key,f):
        if key not in s.memo: s.memo[key]=f()
        return s.memo[key]
    # --- drums
    def kick(s,b,st,g=1.,deep=False): s.kicks.append((b*16+st)*s.st); s.put("drum",b,st,s.c(("k",deep),lambda:drive(mix((0,sweep(.42 if deep else .26,165,41,.33)*env(int((.42 if deep else .26)*SR),.001,.42 if deep else .26,3.4),1.2),(0,filt(noise(.012),4000,"high"),.12)),1.8)*.85),g)
    def snare(s,b,st,g=1.): s.put("drum",b,st,s.c("sn",lambda:drive(mix((0,sweep(.12,250,170)*env(int(.12*SR),.001,.12,5),.7),(0,filt(noise(.22),[900,7500],"band")*env(int(.22*SR),.001,.22,5.5),.9)),1.6)*.6),g,.05)
    def clap(s,b,st,g=1.): s.put("drum",b,st,s.c("cl",lambda:mix(*[(o,filt(noise(.16 if o>.02 else .02),[900,5200],"band")*env(int((.16 if o>.02 else .02)*SR),.001,.16,6),.7) for o in (0,.011,.023)])),g,-.08)
    def hat(s,b,st,g=.5,op=False): s.put("drum",b,st,s.c(("h",op),lambda:filt(noise(.24 if op else .05),7200,"high",3)*env(int((.24 if op else .05)*SR),.0008,.24 if op else .05,4.5)*.4),g,.22)
    def tom(s,b,st,f=110,g=.8,pan=0.): s.put("drum",b,st,s.c(("t",f),lambda:drive(sweep(.38,f*1.7,f,.4)*env(int(.38*SR),.001,.38,4),1.5)*.8),g,pan)
    def rim(s,b,st,g=.5): s.put("drum",b,st,s.c("rm",lambda:fm(.05,820,1.7,1.6,40)*env(int(.05*SR),.0005,.05,7)),g,-.3)
    def tick(s,b,st,hi,g=.4): s.put("drum",b,st,s.c(("tk",hi),lambda:fm(.06,2450 if hi else 1780,1.41,1.3,45)*env(int(.06*SR),.0005,.06,7)),g,.45 if hi else -.45)
    # --- tuned
    def bass(s,b,st,note,ln=2.,g=1.,cut=620,dr=2.2):
        d=ln*s.st; s.put("bass",b,st,s.c(("b",note,ln,cut,dr),lambda:drive(fade(filt(tone(d+.05,hz(note),"saw",.003)*.55+tone(d+.05,hz(note))*.8,cut)*np.minimum(1,np.linspace(0,60,int((d+.05)*SR)))*np.clip((d+.05-t(d+.05))/.05,0,1),.002,.02),dr)*.62),g)
    def sub(s,b,st,note,ln=4.,g=1.,wob=0.):
        d=ln*s.st
        def f():
            x=t(d); a=tone(d,hz(note)); 
            if wob: m=.5-.5*np.cos(2*np.pi*wob*x); saw=tone(d,hz(note),"saw",.006)+tone(d,hz(up(note,12)),"saw",.004)*.5; lo,hi=filt(saw,180),filt(saw,2300); a=a*.75+(lo*(1-m)+hi*m)*.62
            return fade(drive(a,1.7)*.62,.004,.03)
        s.put("bass",b,st,s.c(("s",note,ln,wob),f),g)
    def ep(s,b,st,notes,ln=4.,g=.34):
        d=ln*s.st+.5
        for i,n in enumerate(notes): s.put("keys",b,st,s.c(("ep",n,ln),lambda n=n:(fm(d,hz(n),1,1.5,2.4)+.22*fm(d,hz(n),14,.6,9))*env(int(d*SR),.004,d,2.6)*(1+.14*np.sin(2*np.pi*4.6*t(d)))*np.clip((d-t(d))/.3,0,1)),g,(i/(max(1,len(notes)-1))-.5)*.7)
    def pad(s,b,notes,ln=16.,g=.13,cut=1100,choir=False):
        d=ln*s.st+.35
        for i,n in enumerate(notes):
            def f(n=n): x=tone(d,hz(n),"saw",.007); x=(filt(x,[560,900],"band")+.6*filt(x,[1000,1400],"band"))*1.5 if choir else filt(x,cut); return x*np.clip(t(d)/.28,0,1)*np.clip((d-t(d))/.4,0,1)
            s.put("keys",b,0,s.c(("p",n,ln,cut,choir),f),g,(i/(max(1,len(notes)-1))-.5)*1.3)
    def stab(s,b,st,notes,ln=1.5,g=.3,cut=3200):
        d=ln*s.st+.08
        for i,n in enumerate(notes): s.put("keys",b,st,s.c(("st",n,ln,cut),lambda n=n:filt(tone(d,hz(n),"saw",.006),cut)*env(int(d*SR),.004,d,2.4)*np.clip((d-t(d))/.05,0,1)),g,(i/(max(1,len(notes)-1))-.5)*.9)
    def arp(s,b,st,n,g=.2,pan=0.,cut=2600): d=1.6*s.st; s.put("lead",b,st,s.c(("a",n,cut),lambda:filt(tone(d,hz(n),"saw",.004),cut)*env(int(d*SR),.002,d,4)),g,pan)
    def pl(s,b,st,n,g=.55,ln=5.,pan=0.): d=min(1.2,ln*s.st); s.put("lead",b,st,s.c(("pl",n,d),lambda:fade(pluck(d,hz(n))*env(int(d*SR),.001,d,1.8),.001,.04)),g,pan)
    def ld(s,b,st,n,ln=2.,g=.2,shape="sq",frm=None,cut=2800):
        d=ln*s.st
        def f():
            x=t(d+.06); f1=hz(n); f0=hz(frm) if frm else f1; q=f1+(f0-f1)*np.exp(-x*28); q=q*(1+.006*np.sin(2*np.pi*5.6*x)*np.clip((x-.16)/.1,0,1)); ph=np.cumsum(q)/SR; y=np.tanh(3*np.sin(2*np.pi*ph)) if shape=="sq" else np.sin(2*np.pi*ph)+.3*np.sin(4*np.pi*ph)+filt(noise(d+.06),[1500,4000],"band")*.07 if shape=="fl" else 2*(ph%1)-1
            return filt(y,cut)*np.clip(x/.012,0,1)*np.clip((d+.06-x)/.06,0,1)
        s.put("lead",b,st,s.c(("l",n,ln,shape,frm,cut),f),g,.08)
    def bell(s,b,st,n,g=.4): s.put("fx",b,st,s.c(("bl",n),lambda:mix(*[(0,fm(3.2,hz(n)*r,1.4,.9,2)*env(int(3.2*SR),.002,3.2,d),a) for r,d,a in ((1,3,.8),(2.01,4,.4),(2.76,6,.3),(5.4,9,.12))])),g)
    def riser(s,b,st,ln,g=.25): d=ln*s.st; x=noise(d); y=np.zeros(len(x)); k=16
    def crash(s,b,g=.35): s.put("fx",b,0,s.c("cr",lambda:filt(noise(1.7),4200,"high")*env(int(1.7*SR),.001,1.7,3.4)*.5),g,-.2)
    def dust(s,g=.012): x=R.standard_normal(s.n)*(R.uniform(0,1,s.n)>.9994)*22; h=filt(R.standard_normal(s.n),[300,3800],"band")*.5; y=filt(x,5000)+h; s.bus["fx"]+=np.c_[y,np.roll(y,211)]*g
    # --- glue
    def echo(s,bus,steps,fb=.35,g=.3):
        b=s.bus[bus]; y=b.copy(); d=int(steps*s.st*SR); a=b.copy()
        for k in range(1,5): a=np.roll(a,d,0)[:,::-1]; y+=a*g*fb**(k-1)
        s.bus[bus]=y
    def room(s,bus,d=1.1,g=.2):
        b=s.bus[bus]; 
        for c in (0,1): ir=filt(noise(d)*np.exp(-t(d)*6/d),5200); ir/=np.sqrt((ir**2).sum()); w=fftconvolve(np.concatenate([b[-int(d*SR):,c],b[:,c]]),ir)[int(d*SR):int(d*SR)+s.n]; s.bus[bus][:,c]=b[:,c]+w*g
    def render(s,lv,duck=.55):
        e=np.ones(s.n); L=int(.24*SR); shape=1-duck*np.exp(-np.linspace(0,5,L))
        for k in set(round(v,4) for v in s.kicks): i=int(k*SR)%s.n; ix=(i+np.arange(L))%s.n; e[ix]=np.minimum(e[ix],shape)
        y=sum(s.bus[b]*lv.get(b,1.)*(e[:,None] if b in ("bass","keys") else 1) for b in s.bus); y=np.stack([filt(np.concatenate([y[-4000:,c],y[:,c]]),28,"high")[4000:] for c in (0,1)],1)
        y=s.master(y); y/=np.sqrt((y**2).mean())+1e-9; y=np.tanh(y*.215*1.25)/1.25; return y/np.abs(y).max()*.89
    def master(s,y):
        """Tone balance for phone speakers: pull the average spectrum towards a typical mix. Works on the whole loop at once, so it stays seamless."""
        F=np.fft.rfft(y,axis=0); f=np.fft.rfftfreq(s.n,1/SR); cs=40*2**(np.arange(0,27)/3); lv=[]
        for c in cs: k=(f>=c*2**(-1/6))&(f<c*2**(1/6)); lv.append(10*np.log10((np.abs(F[k])**2).sum()/s.n**2+1e-12))
        lv=np.array(lv); goal=np.interp(np.log2(cs),np.log2([40,63,100,200,500,1000,2000,4000,8000,16000]),[-9,-3,-2,-4,-6.5,-9,-12,-15,-18.5,-26]); w=(cs>60)&(cs<9000); d=goal-lv; d-=np.average(d[w]); d=np.clip(np.convolve(np.pad(d,2,"edge"),np.ones(5)/5,"valid")*.8,-9,10)
        g=np.interp(np.log2(np.maximum(f,20)),np.log2(cs),d); return np.fft.irfft(F*(10**(g/20))[:,None],s.n,axis=0)
def P(txt): return [(i,c) for i,c in enumerate(txt.replace(" ","").replace("|","")) if c!='.']

def menu():       # Punch In: lo-fi, D minor
    s=Track(90,16,.18); ch=[["D3","F3","A3","C4","E4"],["Bb2","D3","F3","A3"],["G2","Bb2","D3","F3","A3"],["A2","Db3","G3","C4"]]; ro=["D2","Bb1","G1","A1"]
    for b in range(16):
        c=ch[(b//1)%4]; r=ro[b%4]; s.ep(b,0,c,7,.3); s.ep(b,10,c[1:],4,.2)
        for i,k in P("x......x..x....."): s.kick(b,i,.95)
        for i in (4,12): s.snare(b,i,.75)
        if b%4==3: s.snare(b,15,.3)
        for i in range(0,16,2): s.hat(b,i,.34 if i%4 else .5); 
        s.hat(b,7,.2); s.bass(b,0,r,3,.9,480); s.bass(b,7,r,1.5,.6,480); s.bass(b,10,up(r,7) if b%2 else up(r,12),2,.7,480); s.bass(b,14,up(r,-2) if b%4!=3 else up(r,1),1.5,.55,480)
        if b%2: s.rim(b,6,.3); s.rim(b,11,.25)
    mel={8:[(0,"A4",3),(4,"C5",2),(6,"D5",5),(12,"C5",2),(14,"A4",2)],9:[(0,"F4",6),(8,"G4",2),(10,"A4",5)],10:[(0,"Bb4",3),(4,"A4",2),(6,"G4",4),(11,"F4",2),(14,"G4",2)],11:[(0,"E4",9)],12:[(0,"A4",3),(4,"C5",2),(6,"F5",5),(12,"E5",2),(14,"D5",2)],13:[(0,"D5",6),(8,"C5",2),(10,"A4",5)],14:[(0,"G4",3),(4,"A4",2),(6,"Bb4",4),(12,"A4",2),(14,"G4",2)],15:[(0,"A4",8)]}
    for b,l in mel.items():
        for st,n,ln in l: s.ld(b,st,n,ln,.17,"fl")
    s.dust(.02); s.echo("lead",3,.4,.34); s.room("keys",1.2,.2); s.room("lead",1.4,.25); s.room("drum",.5,.1); return s.render(dict(drum=1.,bass=.95,keys=.95,lead=1.,fx=1.),.4)

def fightA():     # Overtime: funky boom-bap, E minor
    s=Track(104,24,.12); riffs=["E..E.G..A..bB.d.","E..E.G..A.G.E.D."]; nm={'E':'E2','G':'G2','A':'A2','b':'Bb2','B':'B2','d':'D3','D':'D2'}
    for b in range(24):
        sec=b//8; B_=sec==1
        for i,k in P("x.....x..xx....." if b%2 else "x..x...x..x....."): s.kick(b,i,1.)
        for i in (4,12): s.snare(b,i,.9)
        for i in ((7,.22),(9,.18)) if b%2 else ((15,.3),): s.snare(b,*i)
        for i in range(16): s.hat(b,i,.42 if i%4==2 else .22 if i%2==0 else .14)
        if b%4==3: s.hat(b,14,.5,True)
        if not B_:
            tr=5 if b%4==2 else 0
            for i,k in P(riffs[b%2]): s.bass(b,i,up(nm[k],tr),1.5,1.,900,2.8)
            c=["E3","G3","B3","D4","Gb4"] if not tr else ["A3","Db4","E4","G4"]
            for i in (2,6,11) if b%2 else (2,10): s.stab(b,i,c,1.1,.2,2600)
        else:
            r,c=[("C2",["C3","E3","Bb3","D4"]),("B1",["B2","Eb3","A3","D4"]),("E2",["E3","G3","B3","D4"]),("E2",["E3","Ab3","D4","G4"])][b%4]; s.ep(b,0,c,10,.32); s.ep(b,11,c,3,.22)
            for i in (0,3,6,10,13): s.bass(b,i,r if i!=6 else up(r,12),2,.95,700)
    lick=[(0,"E5"),(2,"G5"),(3,"A5"),(6,"G5"),(8,"E5"),(10,"D5"),(11,"E5"),(14,"B4")]; lick2=[(0,"A5"),(2,"Bb5"),(3,"B5"),(6,"A5"),(8,"G5"),(11,"E5"),(12,"G5"),(14,"E5")]
    for b in (4,6,20,22): [s.pl(b,i,n,.5,4,.25) for i,n in lick]
    for b in (5,7,21,23): [s.pl(b,i,n,.5,4,-.25) for i,n in lick2]
    for b,l in {8:[(0,"G4",4),(4,"E5",6),(12,"D5",3)],9:[(0,"Eb5",6),(8,"B4",6)],10:[(0,"E5",3),(4,"G5",3),(8,"B5",7)],11:[(0,"Ab5",8),(10,"E5",5)],12:[(0,"G4",4),(4,"E5",6),(12,"G5",3)],13:[(0,"A5",6),(8,"Gb5",6)],14:[(0,"G5",3),(4,"E5",3),(8,"B4",7)],15:[(0,"E5",6),(6,"D5",2),(8,"B4",2),(10,"D5",2),(12,"E5",4)]}.items(): [s.ld(b,i,n,ln,.17) for i,n,ln in l]
    for b in (0,8,16): s.crash(b)
    for i in range(4): s.tom(15,12+i,[180,150,125,98][i],.6,(i-1.5)*.4); s.tom(23,12+i,[180,150,125,98][i],.6,(i-1.5)*.4)
    s.dust(.008); s.echo("lead",3,.35,.28); s.room("lead",.9,.18); s.room("keys",.8,.16); s.room("drum",.35,.12); return s.render(dict(drum=1.15,bass=1.,keys=.9,lead=1.,fx=.9),.45)

def fightB():     # Last Tram: electro break, C minor
    s=Track(128,32); pr=[("C2",["C4","Eb4","G4","Bb4"]),("Ab1",["C4","Eb4","Ab4","G4"]),("Eb2",["Bb3","Eb4","G4","D5"]),("Bb1",["Bb3","D4","F4","C5"])]
    for b in range(32):
        r,c=pr[(b//2)%4]; sec=b//8; brk=sec==2 and b<20
        if not brk:
            for i,k in P("x...x...x...x..." if sec%2 else "x..x..x...x..x.."): s.kick(b,i,1.)
            for i in (4,12): s.snare(b,i,.75); s.clap(b,i,.45)
            for i in range(16): s.hat(b,i,.34 if i%4==2 else .13)
            if b%2: s.hat(b,10,.4,True)
        else:
            for i in range(0,16,2): s.hat(b,i,.2)
            if b==19: [s.snare(b,i,.2+.045*i) for i in range(16)]
        for i in range(16):
            if not brk and i%4!=0: s.bass(b,i,r if i%3 else up(r,12),.9,.8,850 if sec!=3 else 1300,2.6)
        if brk: s.bass(b,0,r,14,.7,320)
        pat=[0,2,1,3,2,0,3,1]; oct_=12 if sec==3 else 0
        for i in range(16):
            if sec>0 or i%2==0: s.arp(b,i,up(c[pat[i%8]],oct_ if i%8<4 else oct_),.17 if i%4 else .24,(-1)**i*.45,1500+ (2200 if sec in(1,3) else 500*sec))
        s.pad(b,c,16,.1,1300)
    mel=[(8,0,"G5",3),(8,4,"Eb5",3),(8,8,"F5",3),(8,12,"G5",4),(9,4,"Bb5",6),(9,12,"G5",3),(10,0,"Ab5",3),(10,4,"G5",3),(10,8,"Eb5",7),(12,0,"G5",3),(12,4,"Bb5",3),(12,8,"D6",3),(12,12,"C6",4),(13,4,"Bb5",6),(13,12,"G5",3),(14,0,"F5",6),(14,8,"D5",6),(15,0,"F5",12)]
    for b,i,n,ln in mel: s.ld(b,i,n,ln,.16,"saw",None,3000); s.ld(b+16,i,n,ln,.15,"saw",None,4200); s.ld(b+16,i,up(n,-12),ln,.12,"sq",None,2400)
    for b in (0,8,20,24): s.crash(b)
    s.echo("lead",3,.45,.3); s.room("lead",1.3,.22); s.room("keys",1.4,.2); s.room("drum",.3,.1); return s.render(dict(drum=1.15,bass=.95,keys=1.,lead=.95,fx=.8),.6)

def fightC():     # Market Rush: plucked strings over heavy drums, A minor pentatonic
    s=Track(112,24,.08); L1=[(0,"A4"),(3,"C5"),(4,"D5"),(6,"E5"),(8,"G5"),(10,"E5"),(11,"D5"),(14,"C5")]; L2=[(0,"A4"),(2,"A4"),(4,"G5"),(6,"E5"),(8,"D5"),(9,"E5"),(10,"D5"),(12,"C5"),(14,"A4")]; L3=[(0,"E5"),(2,"G5"),(4,"A5"),(7,"G5"),(8,"E5"),(10,"D5"),(12,"E5")]; L4=[(0,"D5"),(2,"C5"),(4,"A4"),(6,"C5"),(8,"D5"),(11,"E5"),(12,"A4")]
    for b in range(24):
        sec=b//8; r=["A1","A1","F1","G1"][b%4]
        for i,k in P("x......x..x..x.." if b%2 else "x..x......x....."): s.kick(b,i,1.,True)
        for i in (4,12): s.snare(b,i,.7); s.clap(b,i,.5)
        for i in range(0,16): s.hat(b,i,.3 if i%2==0 else .12)
        if b%2: [s.hat(b,14+k/3,.22) for k in (0,1,2)]
        for i,f in ((2,150),(6,190),(9,150),(15,115)): s.tom(b,i,f,.34,.5 if f>150 else -.5)
        s.sub(b,0,r,6,.95); s.sub(b,7,r,2.5,.8); s.sub(b,10,up(r,12) if b%2 else r,4,.85)
        for k,(i,n) in enumerate([L1,L2,L3,L4][b%4]): s.pl(b,i,n,.62,6,(-1)**k*.25); 
        if sec==2: [s.pl(b,i,up(n,-12),.4,6,0) for i,n in [L1,L2,L3,L4][b%4]]
        if sec==1: s.pad(b,[["A3","E4","C5"],["A3","E4","C5"],["F3","C4","A4"],["G3","D4","B4"]][b%4],16,.13,1500)
    fl=[(8,0,"E5",6),(8,8,"G5",3),(8,12,"A5",4),(9,2,"G5",2),(9,4,"E5",10),(10,0,"D5",4),(10,4,"C5",4),(10,8,"A4",7),(11,0,"B4",4),(11,4,"D5",4),(11,8,"E5",8),(12,0,"A5",6),(12,8,"C6",3),(12,12,"A5",4),(13,2,"G5",2),(13,4,"E5",10),(14,0,"F5",4),(14,4,"E5",4),(14,8,"C5",7),(15,0,"D5",4),(15,4,"B4",4),(15,8,"A4",8)]
    for b,i,n,ln in fl: s.ld(b,i,n,ln,.24,"fl",None,4200)
    for b in (0,8,16): s.crash(b,.3)
    s.echo("lead",3,.4,.3); s.room("lead",1.2,.25); s.room("keys",1.4,.2); s.room("drum",.45,.14); return s.render(dict(drum=1.1,bass=1.,keys=.9,lead=1.,fx=.9),.5)

def fightD():     # Bassement: half-time club weight, F minor
    s=Track(140,32); w=[2.333,4.667,3.5,9.333]
    for b in range(32):
        sec=b//8; r=["F1","F1","Db1","Eb1"][(b//2)%4]; drop=sec in(1,3)
        for i,k in P("x.....x.....x..." if b%2 else "x..x............"): s.kick(b,i,1.,True)
        s.snare(b,8,1.); s.clap(b,8,.6)
        for i in range(0,16,2): s.hat(b,i,.3 if i%4 else .18)
        for k in range(3): s.hat(b,13+k*.667,.2)
        if b%4==3: s.snare(b,14,.35); s.rim(b,11,.5)
        if drop:
            for q in range(2): s.sub(b,q*8,r if q==0 or b%4!=3 else up(r,3),7.6,.95,w[(b+q)%4])
        else: s.sub(b,0,r,10,.9); s.sub(b,12,up(r,12),3,.6)
        c=[["F3","Ab3","C4","G4"],["F3","Ab3","C4","Eb4"],["Db3","F3","Ab3","C4"],["Eb3","G3","Bb3","F4"]][(b//2)%4]
        if b%2==0: s.pad(b,c,32,.13,900)
        for i in (3,6,14) if b%2 else (6,11): s.stab(b,i,[up(n,12) for n in c],.9,.13,2400)
    for b,i,n,ln in [(0,0,"C5",3),(0,6,"Ab4",3),(0,10,"G4",6),(2,0,"C5",3),(2,6,"Eb5",3),(2,10,"C5",6),(4,0,"F5",3),(4,6,"Eb5",3),(4,10,"C5",6),(6,0,"Bb4",6),(6,8,"G4",7)]:
        for o in (0,16): s.ld(b+o,i,n,ln,.2,"fl",None,3600)
        for o in (8,24): s.ld(b+o,i,up(n,12),ln,.1,"sq",None,2200)
    for b in (0,8,16,24): s.crash(b,.4)
    for i in range(8): s.snare(7,8+i,.15+.07*i); s.snare(23,8+i,.15+.07*i)
    s.echo("lead",3,.5,.4); s.echo("keys",3,.3,.2); s.room("lead",1.8,.3); s.room("keys",1.6,.25); s.room("drum",.5,.16); return s.render(dict(drum=1.1,bass=1.1,keys=.95,lead=1.,fx=.9),.5)

def boss():       # Midnight: ticking clock, choir and strings, D phrygian
    s=Track(150,32); pr=[("D2",["D3","A3","D4","F4"]),("Eb2",["Eb3","Bb3","Eb4","G4"]),("C2",["C3","G3","C4","Eb4"]),("D2",["D3","A3","D4","Gb4"])]; ost=["D4","Eb4","D4","A3","D4","Eb4","F4","Eb4","D4","Eb4","D4","Bb3","A3","Bb3","C4","Bb3"]
    for b in range(32):
        r,c=pr[(b//2)%4]; sec=b//8
        for i in range(0,16,4): s.tick(b,i,True,.55); s.tick(b,i+2,False,.45)
        if sec: 
            for i,k in P("x...x.x.x...x..." if b%2 else "x...x...x..xx..."): s.kick(b,i,1.,i==0)
            for i in (4,12): s.snare(b,i,.85)
            for i in range(0,16,2): s.hat(b,i,.22)
        else: s.kick(b,0,1.,True); s.tom(b,12,80,.7,-.3); s.tom(b,14,70,.8,.3)
        for i in range(16): s.arp(b,i,up(ost[i],{"D2":0,"Eb2":1,"C2":-2}[r]),.24 if i%4==0 else .16,(-1)**i*.35,1400+500*sec)
        for i in ((0,3,6,8,11,14) if sec else (0,8)): s.bass(b,i,r,2 if sec else 7,1.,700+150*sec,3.)
        if b%2==0: s.pad(b,c,32,.15,1000,True)
        if sec>1: [s.stab(b,i,[up(n,0) for n in c],2.2,.17,1700) for i in ((0,6,12) if b%2 else (0,10))]
        if b%4==0: s.bell(b,0,"D3",.42)
    for b,i,n,ln in [(8,0,"A4",6),(8,8,"Bb4",4),(8,12,"A4",4),(9,0,"F4",12),(10,0,"G4",6),(10,8,"Bb4",4),(10,12,"Eb5",4),(11,0,"D5",12),(12,0,"Eb5",6),(12,8,"D5",4),(12,12,"C5",4),(13,0,"G4",12),(14,0,"A4",6),(14,8,"D5",4),(14,12,"Gb5",4),(15,0,"A5",14)]: s.ld(b,i,n,ln,.19,"saw",None,2000); s.ld(b+16,i,n,ln,.17,"saw",None,3000); s.ld(b+16,i,up(n,-12),ln,.14,"sq",None,1800)
    for b in (8,16,24): s.crash(b,.45)
    for i in range(8): s.tom(7,8+i,[160,140,120,105,95,85,75,65][i],.5+.05*i,(i-3.5)*.2)
    s.echo("lead",3,.35,.25); s.room("lead",1.8,.3); s.room("keys",2.2,.35); s.room("drum",.6,.16); s.room("fx",2.,.2); return s.render(dict(drum=1.1,bass=1.,keys=1.05,lead=.95,fx=1.),.45)

T=dict(menu=menu,fightA=fightA,fightB=fightB,fightC=fightC,fightD=fightD,boss=boss)
if __name__=="__main__":
    o=sys.argv[1]; os.makedirs(o,exist_ok=True)
    for n in sys.argv[2:] or T:
        y=T[n](); pre=int(.12*SR); z=np.concatenate([y[-pre:],y,y[:pre]]); wavfile.write(f"{o}/{n}.wav",SR,(z*32767).astype(np.int16)); print(n,f"{len(y)/SR:.4f}s rms {20*np.log10(np.sqrt((y**2).mean())):.1f} dB peak {np.abs(y).max():.2f}",flush=True)
