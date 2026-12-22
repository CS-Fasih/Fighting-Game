"""Quick look at a raw sculpt from several sides: python look.py dir [height] [zoom top fraction]"""
import sys, numpy as np
from PIL import Image
d = sys.argv[1]; H = int(sys.argv[2]) if len(sys.argv) > 2 else 700; top = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
z = np.load(d + "/raw.npz"); v, f, col = z["v"], z["f"], z["a"][:, :3].astype(np.float32) / 255
n = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
for i in range(3): np.add.at(n, f[:, i], fn)
n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2; print("size", hi - lo, "verts", len(v), "faces", len(f))
span = (hi[2] - lo[2]) * top; cz = hi[2] - span / 2; k = (H - 20) / span; W = int(min(max(hi[0] - lo[0], hi[1] - lo[1]) * k + 30, H * 1.1))
rows = []
for mode in ("paint", "clay"):
    ims = []
    for ang in (0, 45, 90, 180, 270):
        a = np.radians(ang); R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
        p = (v - [c[0], c[1], cz]) @ R.T; m = n @ R.T
        vis = m[:, 1] < 0.05; q, m, cc = p[vis], m[vis], col[vis]        # looking along +y
        L = np.array([-.4, -.7, .6]); L = L / np.linalg.norm(L); sh = np.clip(m @ L, 0, 1)
        im = np.full((H, W, 3), .82 if mode == "paint" else .25, np.float32)
        rgb = cc * (.55 + .6 * sh)[:, None] if mode == "paint" else np.repeat((.12 + .8 * sh)[:, None], 3, 1)
        x = q[:, 0] * k + W / 2; y = H / 2 - q[:, 2] * k; r = max(1, int(np.ceil(k / z["res"] * .75)))
        off = [(i, j) for i in range(-r + 1, r + 1) for j in range(-r + 1, r + 1)]
        X = np.concatenate([(x + i).astype(int) for i, _ in off]); Y = np.concatenate([(y + j).astype(int) for _, j in off])
        o = np.tile(np.arange(len(q)), len(off)); dep = q[o, 1]; ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H); X, Y, o, dep = X[ok], Y[ok], o[ok], dep[ok]
        s = np.argsort(-dep, kind="stable"); im[Y[s], X[s]] = rgb[o[s]]; ims.append(im)
    rows.append(np.concatenate(ims, 1))
out = (np.clip(np.concatenate(rows, 0), 0, 1) * 255).astype(np.uint8); Image.fromarray(out).save(d + "/look.jpg", quality=90); print(out.shape)
