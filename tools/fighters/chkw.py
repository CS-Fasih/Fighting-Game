"""counts points near the hands and feet that hang on the wrong part of the body: python chkw.py ID..."""
import sys, json, numpy as np
B=['hips','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR']
for i in sys.argv[1:]:
    J=json.load(open(f't2/out/{i}_r/bones.json')); z=np.load(f't2/out/{i}_r/game.npz'); s=np.load(f't2/out/{i}_r/skin.npz'); v=z['v']; j,w=s['j'].astype(int),s['w']; W=np.zeros((len(v),21)); [np.add.at(W,(np.arange(len(v)),j[:,c]),w[:,c]) for c in range(4)]; out=[]
    for part,ok,r in (('hand',('arm','fore','hand'),.18),('foot',('thigh','shin','foot','toe'),.16)):
        for sd in 'LR':
            h=np.array(J[part+sd]); h=(h+np.array(J['handTip'+sd]))/2 if part=='hand' else h; k=np.linalg.norm(v-h,axis=1)<r; oth=[b for b in range(21) if B[b][:-1] not in ok or B[b][-1]!=sd]; o=W[k][:,oth]; bad=o.sum(1)>.1; out.append(f"{part}{sd} {int(bad.sum())}/{int(k.sum())}")
    print(i,'wrong points:',', '.join(out))
