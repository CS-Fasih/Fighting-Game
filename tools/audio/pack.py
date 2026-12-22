#!/usr/bin/env python3
"""Polish voices, pack effects and voices into sprites, encode everything to MP3. usage: pack.py workdir"""
import sys, os, json, subprocess, glob, numpy as np
sys.path.insert(0,os.path.dirname(__file__)); from dsp import *
from scipy.io import wavfile
from scipy.signal import resample_poly
W=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","public","assets","audio"); os.makedirs(OUT,exist_ok=True)
def load(p):
    r,x=wavfile.read(p); x=x.astype(float)/(32768 if x.dtype==np.int16 else 1); x=x.mean(1) if x.ndim>1 else x
    return x if r==SR else resample_poly(x,SR//100,r//100)
def trim(x,th=.018):
    e=np.convolve(np.abs(x),np.ones(400)/400,"same"); k=np.nonzero(e>th*max(e.max(),1e-6)*3)[0]; return x[max(0,k[0]-300):min(len(x),k[-1]+2200)] if len(k) else x
def pitch(x,semi):                                     # change pitch, keep length: granular overlap-add
    r=2**(semi/12); n=len(x); g=int(.045*SR); h=g//2; w=np.hanning(g); y=np.zeros(n+g); 
    for o in range(0,n-1,h):
        ix=o+np.arange(g)*r-(g*r-g)/2; y[o:o+g]+=np.interp(ix,np.arange(n),x,left=0,right=0)*w
    return y[:n]
def comp(x,a=3.): return drive(norm(x,1.),a)
STYLE={"brine":(-2.4,0),"curfew":(-2.2,.34),"broth":(-1.2,0),"terminus":(-1.6,0),"velvet":(-1.0,0),"dirtnap":(0,.10),"lullaby":(0,.12)}
def voice(n,x):
    who=n.split("_")[0]; x=trim(x)
    if who=="ann":
        x=pitch(x,-1.2); x=filt(filt(x,170,"high"),10500); x=comp(x,2.6); d=int(.085*SR); y=np.zeros(len(x)+d*3); y[:len(x)]+=x; y[d:d+len(x)]+=x*.16; y=verb(y,.55,.16,4200); return norm(trim(y,.006),.95)
    s,r=STYLE.get(who,(0,0)); x=pitch(x,s) if s else x; x=comp(filt(x,95,"high"),2.2); x=verb(x,.8,r) if r else x
    return norm(trim(x,.008),.8 if "hit" in n or "hurt" in n else .92)
MARK,LEAD=.05,.25
def sprite(name,items,rate):
    """Starts with a loud 2 kHz blip at 0.05 s. The player looks for it to learn how much silence its MP3 decoder added."""
    y=[np.zeros(int(LEAD*SR))]; k=int(.004*SR); i=int(MARK*SR); y[0][i:i+k]=np.sin(2*np.pi*2000*np.arange(k)/SR)*np.hanning(k); pos=LEAD; idx={}; c=MARK+.002
    for n,x in items: idx[n]=[round(pos-c,4),round(len(x)/SR,4)]; gap=np.zeros(int(.06*SR)); y+=[x,gap]; pos+=(len(x)+len(gap))/SR
    z=np.concatenate(y); p=f"{W}/{name}.wav"; wavfile.write(p,SR,(np.clip(z,-1,1)*32767).astype(np.int16)); mp3(p,f"{OUT}/{name}.mp3",rate); return idx
def mp3(a,b,rate,extra=()): subprocess.run(["ffmpeg","-y","-loglevel","error","-i",a,*extra,"-c:a","libmp3lame","-b:a",rate,b],check=True)
if __name__=="__main__":
    index={"music":{}}; index["sfx"]=sprite("sfx",[(os.path.basename(f)[:-4],load(f)) for f in sorted(glob.glob(f"{W}/sfx/*.wav"))],"112k")
    groups={}
    for f in sorted(glob.glob(f"{W}/raw/*.wav")): n=os.path.basename(f)[:-4]; groups.setdefault(n.split("_")[0],[]).append((n.split("_",1)[1],voice(n,load(f))))
    index["voice"]={g:sprite("v_"+g,v,"64k") for g,v in groups.items()}
    for f in sorted(glob.glob(f"{W}/music/*.wav")): n=os.path.basename(f)[:-4]; r,x=wavfile.read(f); index["music"][n]=round(len(x)/r-.24,5); mp3(f,f"{OUT}/m_{n}.mp3","112k")
    json.dump(index,open(os.path.join(OUT,"..","..","..","src","audio","index.json"),"w"),separators=(",",":")); print({k:len(v) for k,v in index.items()}, sum(os.path.getsize(f) for f in glob.glob(f"{OUT}/*"))//1024,"KB")
