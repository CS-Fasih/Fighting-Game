"""Turntable picture of a cleaned model, properly rasterised with a small z-buffer renderer (numba)."""
import sys, numpy as np, numba as nb
from PIL import Image
@nb.njit(cache=True, fastmath=True)
def raster(P, F, A, W, H):
    """P: xy pixel + depth, A: per point attributes. returns attributes + depth"""
    K = A.shape[1]; Z = np.full((H, W), 1e9, np.float32); O = np.zeros((H, W, K), np.float32); T = np.full((H, W), -1, np.int32)
    for t in range(len(F)):
        a, b, c = F[t]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if ar >= -1e-9: continue
        lx, hx = max(0, int(np.floor(min(x0, x1, x2)))), min(W - 1, int(np.ceil(max(x0, x1, x2)))); ly, hy = max(0, int(np.floor(min(y0, y1, y2)))), min(H - 1, int(np.ceil(max(y0, y1, y2))))
        for y in range(ly, hy + 1):
            for x in range(lx, hx + 1):
                px, py = x + .5, y + .5
                w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar; w2 = 1 - w0 - w1
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                z = w0 * z0 + w1 * z1 + w2 * z2
                if z < Z[y, x]:
                    Z[y, x] = z; T[y, x] = t
                    for k in range(K): O[y, x, k] = w0 * A[a, k] + w1 * A[b, k] + w2 * A[c, k]
    return O, Z, T
def view(v, f, n, col, ang, H, top=1., pad=12, ss=2, focus=None, clay=False, lo=None, hi=None):
    a = np.radians(ang); R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
    lo, hi = v.min(0) if lo is None else lo, v.max(0) if hi is None else hi; c = (lo + hi) / 2; h = (hi[2] - lo[2]) * top; k = (H - 2 * pad) * ss / h; wid = max(hi[0] - lo[0], hi[1] - lo[1]) if top == 1 else h * .62
    W = int(wid * k + 2 * pad * ss); HH = H * ss; zc = hi[2] - h / 2; p = (v - [c[0], c[1], zc] if focus is None else v - focus) @ R.T
    P = np.stack([p[:, 0] * k + W / 2, HH / 2 - p[:, 2] * k, p[:, 1]], 1).astype(np.float32); m = (n @ R.T).astype(np.float32)
    O, Z, T = raster(P, f.astype(np.int32), np.concatenate([m, col.astype(np.float32)], 1), W, HH); hit = T >= 0
    N = O[..., :3] / (np.linalg.norm(O[..., :3], axis=-1, keepdims=True) + 1e-9); C = O[..., 3:6]
    key = np.clip(N @ (np.array([-.45, -.7, .55]) / 1.0), 0, 1); fill = np.clip(N @ np.array([.6, -.6, .2]), 0, 1); sky = N[..., 2] * .5 + .5; rim = np.clip(1 + N[..., 1], 0, 1) ** 3
    base = np.full_like(C, .62) if clay else (np.clip(C, 0, 1)) ** 2.2
    L = base * (key[..., None] * np.array([1.9, 1.8, 1.65]) + fill[..., None] * np.array([.35, .42, .6]) + (.25 + .35 * sky)[..., None]) + rim[..., None] * .10 * np.array([.6, .8, 1.])
    L = L / (1 + L * .25); im = np.where(hit[..., None], np.clip(L, 0, 1) ** (1 / 2.2), np.array([.33, .35, .39])); return im.reshape(H, ss, W // ss * ss // ss, -1, 3).mean((1, 3)) if W % ss == 0 else im[:, :W // ss * ss].reshape(H, ss, W // ss, ss, 3).mean((1, 3))
if __name__ == "__main__":
    d = sys.argv[1]; H = int(sys.argv[2]) if len(sys.argv) > 2 else 700; top = float(sys.argv[3]) if len(sys.argv) > 3 else 1.; z = np.load(d + "/hi.npz"); v, f, n, a = z["v"], z["f"], z["n"], z["a"][:, :3] / 255.
    rows = [np.concatenate([view(v, f, n, a, g, H, top, clay=cl) for g in (0, 45, 90, 180, 270)], 1) for cl in (False, True)]
    Image.fromarray((np.concatenate(rows) * 255).astype(np.uint8)).save(d + "/show.jpg", quality=92)
