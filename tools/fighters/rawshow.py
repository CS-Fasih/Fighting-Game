"""quick picture of the raw sculpt without closing it: every cut edge gives a two-sided quad"""
import sys, numpy as np; sys.path.insert(0, 't2')
from hull import OFF, normals
from show import raster
from PIL import Image
d = sys.argv[1]; H = int(sys.argv[2]) if len(sys.argv) > 2 else 700; r = np.load(d + '/raw.npz'); c = r['c'].astype(np.int64); I = r['i']; res = int(r['res']); S = c.max(0) + 3
idx = np.full(S, -1, np.int32); idx[c[:, 0], c[:, 1], c[:, 2]] = np.arange(len(c)); Q = []
for a in range(3):
    m = I[:, a]; cc = c[m]; q = np.stack([idx[tuple((cc + OFF[a][k]).T)] for k in range(4)], 1); Q.append(q[(q >= 0).all(1)])
Q = np.concatenate(Q); v = ((c + r['d']) / res - .5).astype(np.float32); col = r['a'][:, :3] / 255.; F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); print(len(Q), 'quads')
F2 = np.concatenate([F, F[:, ::-1]])
def view(ang, clay):
    a = np.radians(ang); R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); p = v @ R.T; k = H * .98; P = np.stack([p[:, 0] * k + H / 2, H / 2 - p[:, 2] * k, p[:, 1]], 1).astype(np.float32)
    O, Z, T = raster(P, F2.astype(np.int32), np.concatenate([p, col], 1).astype(np.float32), H, H); hit = T >= 0; t = F2[np.maximum(T, 0)]; n = np.cross(p[t[..., 1]] - p[t[..., 0]], p[t[..., 2]] - p[t[..., 0]]); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12; n = np.where(n[..., 1:2] > 0, -n, n)
    import scipy.ndimage as ndi; n = ndi.gaussian_filter(n, (1, 1, 0)); L = np.clip(n @ np.array([-.4, -.75, .5]), 0, 1) * .8 + .3; b = np.full(O[..., 3:6].shape, .7) if clay else O[..., 3:6]; return np.where(hit[..., None], np.clip(b * L[..., None] * 1.1, 0, 1), .35)
Image.fromarray((np.concatenate([np.concatenate([view(g, cl) for g in (0, 45, 90, 180)], 1) for cl in (False, True)]) * 255).astype(np.uint8)).save(d + '/raw.jpg', quality=90)
