import sys, json, numpy as np; sys.path.insert(0,'t2')
from paint import *; from PIL import Image
d,h=sys.argv[1],float(sys.argv[2]); z=np.load(d+'/hi.npz'); v,f,a=z['v'],z['f'],z['a']; face=np.load(d+'/face3d_b.npy'); a,_=clean(v,f,a,skin_of(v,a,face),h,70.); view=front_view(v,f,a); import os
v,a=mend(v,f,a,view,Image.open(f"t2/in/{os.path.basename(d)}.png"),face[152,2]-.01,print,d+'/mend.jpg')
