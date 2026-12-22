"""Measure how the 478 face points move for every MakeHuman (CC0) face muscle -> mh/face_targets.npz"""
import sys, gzip, glob, os, json, subprocess, numpy as np; sys.path.insert(0, 't2')
from facefind import picture, lift; from hull import normals; from PIL import Image; from scipy.spatial import cKDTree
z = np.load('mh/human.npz', allow_pickle=True); co = z['co'].astype(np.float32); W = json.loads(str(z['weights'])); print(co.shape, co.min(0), co.max(0)); F = []
body = set(i for i, w in W.get('body', []))
for q in z['faces']:
    if body and not all(i in body for i in q): continue
    F += [[q[0], q[1], q[2]]] + ([[q[0], q[2], q[3]]] if len(q) == 4 else [])
F = np.array(F, np.int32); head = co[:, 2] > np.percentile(co[sorted(body)][:, 2], 0) + (co[:, 2].max() - co[:, 2].min()) * .845; F = F[head[F].all(1)]; used = np.unique(F); m = np.full(len(co), -1); m[used] = np.arange(len(used)); v, f = co[used], m[F]; n = normals(v, f); a = np.full((len(v), 3), 190, np.uint8); print('head', v.min(0), v.max(0), len(v))
im, Z, T, cam = picture(v, f.astype(np.int32), n, a); Image.fromarray(im).save('mh/front.png'); print(subprocess.run(['mpv/bin/python', 'mh/face_points.py', 'mh/front.png', 'mh/face2d.json'], capture_output=True, text=True).stdout[-60:]); px = np.array(json.load(open('mh/face2d.json')))[:, :2]; P = lift(px, Z, T, cam)
UP = [191, 80, 81, 82, 13, 312, 311, 310, 415]; LO = [95, 88, 178, 87, 14, 317, 402, 318, 324]; Q = P.copy(); h = P[:, 2].max() - P[:, 2].min(); Q[UP, 2] += .012 * h; Q[LO, 2] -= .012 * h; vis = np.unique(f[T[T >= 0]]); 
def read(p):
    D = np.zeros_like(co)
    for l in gzip.open(p, 'rt'):
        if l.startswith('#') or not l.strip(): continue
        k, x, y, zz = l.split(); D[int(k)] = [float(x), -float(zz), float(y)]           # file is y up, z front
    return D
DIR = 'mh/mpfb/data/targets/expression/units/caucasian/'; jaw = np.linalg.norm(read(DIR + 'mouth-open.target.gz'), axis=1)[used]; top = jaw[vis].max(); LOW = LO + [146, 91, 181, 84, 17, 314, 405, 321, 375]; UPP = UP + [185, 40, 39, 37, 0, 267, 269, 270, 409]; idx = np.zeros((478, 3), int); w = np.zeros((478, 3))
for st, ok in ((sorted(set(range(478)) - set(LOW) - set(UPP)), np.ones(len(vis), bool)), (LOW, jaw[vis] > .6 * top), (UPP, jaw[vis] < .3 * top)): q = vis[ok]; d, i = cKDTree(v[q]).query(Q[st], k=3); ww = 1 / (d + 1e-5) ** 2; w[st] = ww / ww.sum(1, keepdims=True); idx[st] = used[q[i]]
out = dict(P=P); 
for p in sorted(glob.glob('mh/mpfb/data/targets/expression/units/caucasian/*.target.gz')):
    D = read(p)
    out[os.path.basename(p)[:-10]] = (D[idx] * w[..., None]).sum(1) * .1
mir = cKDTree(P).query(P * [-1, 1, 1])[1]
for k in list(out):
    if k == 'P': continue
    D = out[k]
    if not ('left' in k or 'right' in k):                       # both sides of the face do the same: keep the clearer reading
        E = D[mir] * [-1, 1, 1]; a, b = np.linalg.norm(D, axis=1), np.linalg.norm(E, axis=1); far = np.abs(a - b) > .35 * np.maximum(a, b); D = np.where(far[:, None], np.where((a > b)[:, None], D, E), (D + E) / 2)
    for row in (UP, LO, [185, 40, 39, 37, 0, 267, 269, 270, 409], [146, 91, 181, 84, 17, 314, 405, 321, 375]):
        q = np.array(row); m = D[q].copy()
        for i in range(1, len(q) - 1): D[q[i]] = np.median(m[max(0, i - 2):i + 3] if 1 < i < len(q) - 2 else m[i - 1:i + 2], 0)
        m = D[q].copy()
        for i in range(1, len(q) - 1): D[q[i]] = .5 * m[i] + .25 * (m[i - 1] + m[i + 1])
    out[k] = D
np.savez('mh/face_targets.npz', **out); [print(k, np.abs(q).max(0).round(4), 'at', int(np.linalg.norm(q, axis=1).argmax())) for k, q in out.items() if k != 'P']; print('face height', h)
