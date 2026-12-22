"""Small synthesizer toolbox used by sfx.py and music.py. Everything is generated, nothing is sampled."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; R=np.random.default_rng(7)
def t(d): return np.arange(int(d*SR))/SR
def env(n,a=.002,d=.2,c=4.): x=np.arange(n)/SR; e=np.minimum(1,x/max(a,1e-5))*np.exp(-np.maximum(0,x-a)*c/d); return e
def noise(d): return R.standard_normal(int(d*SR))
def filt(x,f,kind="low",o=2):
    w=np.clip(np.array(f,float)/(SR/2),1e-4,.999); w=float(w) if kind!="band" else w
    return sosfilt(butter(o,w,kind,output="sos"),x)
def sweep(d,f0,f1,p=1.,shape="sin"):
    x=t(d); u=(x/d)**p; f=f0*(f1/f0)**u; ph=2*np.pi*np.cumsum(f)/SR
    return np.sin(ph) if shape=="sin" else np.sign(np.sin(ph)) if shape=="sq" else 2*((ph/(2*np.pi))%1)-1
def tone(d,f,shape="sin",det=0.):
    x=t(d)
    def o(f):
        if shape=="sin": return np.sin(2*np.pi*f*x)
        if shape=="tri": return 2/np.pi*np.arcsin(np.sin(2*np.pi*f*x))
        s=np.zeros_like(x); k=1
        while k*f<9000 and k<40: s+=np.sin(2*np.pi*k*f*x)/k*(1 if shape=="saw" or k%2 else 0); k+=1
        return s*.6
    return o(f) if not det else (o(f*(1-det))+o(f*(1+det)))/2
def fm(d,f,ratio,idx,dec=3.): x=t(d); return np.sin(2*np.pi*f*x+idx*np.exp(-x*dec)*np.sin(2*np.pi*f*ratio*x))
def pluck(d,f,b=.5,dec=.996):
    n=max(2,int(SR/f)); buf=R.uniform(-1,1,n); buf=filt(buf,3500); out=np.zeros(int(d*SR)); 
    for i in range(len(out)): out[i]=buf[i%n]; j=(i+1)%n; buf[i%n]=dec*(b*buf[i%n]+(1-b)*buf[j])
    return out
def mix(*parts):
    n=max(int(o*SR)+len(x) for o,x,_ in parts); y=np.zeros(n)
    for o,x,g in parts: i=int(o*SR); y[i:i+len(x)]+=x*g
    return y
def drive(x,a): return np.tanh(x*a)/np.tanh(a)
def norm(x,p=.9): return x/(np.abs(x).max()+1e-9)*p
def verb(x,d=.6,g=.25,bright=5000):
    ir=filt(noise(d)*np.exp(-t(d)*7/d),bright); ir/=np.sqrt((ir**2).sum()); wet=fftconvolve(x,ir)*g; y=np.zeros(len(wet)); y[:len(x)]=x; return y+wet
def fade(x,a=.002,b=.02): n,m=int(a*SR),int(b*SR); x=x.copy(); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m); return x
