"""Find strikes in the recordings: which limb, how far, how high, from where."""
import numpy as np, glob, os, sys, re, json
from scipy.ndimage import gaussian_filter1d as gf
from scipy.signal import find_peaks
D = os.path.dirname(os.path.abspath(__file__)) + "/"
sys.path.insert(0, D); from load import JI
def feats(path):
    z = np.load(path); p = z['p']; 
    if len(p) < 40: return None
    P = lambda n: p[:, JI[n]]; up = np.array([0, 1, 0.]); hip = (P('lfemur') + P('rfemur')) / 2; side = P('lfemur') - P('rfemur'); side[:, 1] = 0; side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    fwd = np.cross(side, up); fwd = gf(fwd, 3, axis=0); fwd /= np.linalg.norm(fwd, axis=1, keepdims=True) + 1e-9
    cs = P('lhumerus') - P('rhumerus'); cs[:, 1] = 0; cs /= np.linalg.norm(cs, axis=1, keepdims=True) + 1e-9; cf = np.cross(cs, up)
    leg = np.linalg.norm(z['off'][JI['ltibia']]) + np.linalg.norm(z['off'][JI['lfoot']]); arm = np.linalg.norm(z['off'][JI['lradius']]) + np.linalg.norm(z['off'][JI['lwrist']]); ground = np.percentile(np.minimum(P('lfoot')[:, 1], P('rfoot')[:, 1]), 5)
    return dict(p=p, P=P, hip=hip, fwd=fwd, cf=cf, leg=leg, arm=arm, g=ground, dt=float(z['dt']))
def strikes(path):
    f = feats(path)
    if f is None: return []
    P, dt, out = f['P'], f['dt'], []; n = os.path.basename(path)[:-4]
    for limb, tip, root, L in (('LH', 'lhand', 'lhumerus', f['arm']), ('RH', 'rhand', 'rhumerus', f['arm']), ('LF', 'lfoot', 'lfemur', f['leg']), ('RF', 'rfoot', 'rfemur', f['leg'])):
        t = gf(P(tip), 1.2, axis=0); v = np.gradient(t, dt, axis=0) - np.gradient(gf(f['hip'], 3, axis=0), dt, axis=0); sp = np.linalg.norm(v, axis=1); r = t - P(root); ext = np.linalg.norm(r, axis=1) / L; h = (t[:, 1] - f['g']) / f['leg']
        for k in find_peaks(sp, height=4.2 if limb[1] == 'H' else 5.0, distance=int(.22 / dt))[0]:
            a, b = k, min(len(t) - 1, k + int(.28 / dt)); e = a + int(np.argmax(ext[a:b + 1]))      # furthest reach after top speed
            if e >= len(t) - 2 or ext[e] < (.8 if limb[1] == 'H' else .78): continue
            if limb[1] == 'F' and h[e] < .25: continue
            d = r[e] / np.linalg.norm(r[e]); s = max(0, k - int(.45 / dt)); F = f['fwd'][e]; R = np.cross(F, [0, 1, 0]); u = v[k] / sp[k]; F0 = f['fwd'][s]; turn = np.degrees(np.unwrap(np.arctan2(f['fwd'][s:e + 1, 0], f['fwd'][s:e + 1, 2])))
            out.append(dict(c=n, limb=limb, s=s, k=int(k), e=e, speed=round(float(sp[k]), 1), ext=round(float(ext[e]), 2), h=round(float(h[e]), 2), up=round(float(d[1]), 2), fwd=round(float(d @ F), 2), side=round(float(d @ R), 2), vf=round(float(u @ F), 2), vs=round(float(u @ R), 2), vu=round(float(u[1]), 2), turn=int(turn[-1] - turn[0]), hipy=round(float((f['hip'][e, 1] - f['g']) / f['leg']), 2), other=round(float(min(P('lfoot')[e, 1], P('rfoot')[e, 1]) - f['g']), 2)))
    return out
if __name__ == '__main__':
    pat = re.compile(sys.argv[1]); R = []
    for p in sorted(glob.glob(D + 'npz/*.npz')):
        if pat.search(os.path.basename(p)): R += strikes(p)
    json.dump(R, open(D + 'strikes.json', 'w'), default=float); print(len(R))
    from collections import Counter; print(Counter((r['c'][:28], r['limb']) for r in R).most_common(70))
