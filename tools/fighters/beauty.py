import sys, numpy as np; sys.path.insert(0, "t2")
from show import raster
from PIL import Image
import scipy.ndimage as ndi
def beauty(v, f, n, col, ang, H, W, lo, hi, ss=2, bgc=(.075, .07, .12)):
    a = np.radians(ang); R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); c = (lo + hi) / 2; k = (H * .92) * ss / (hi[2] - lo[2])
    p = (v - c) @ R.T; P = np.stack([p[:, 0] * k + W * ss / 2, H * ss / 2 - p[:, 2] * k, p[:, 1]], 1).astype(np.float32); m = (n @ R.T).astype(np.float32)
    O, Z, T = raster(P, f.astype(np.int32), np.concatenate([m, col.astype(np.float32)], 1), W * ss, H * ss); hit = T >= 0; N = O[..., :3] / (np.linalg.norm(O[..., :3], axis=-1, keepdims=True) + 1e-9); C = np.clip(O[..., 3:6], 0, 1) ** 2.2
    Zs = np.where(hit, Z, 9); ao = np.zeros_like(Z)
    for r in (4, 10, 22): b = ndi.gaussian_filter(np.where(hit, Z, Z[hit].max()), r); ao += np.clip((Z - b) * k / r * .55, 0, .55) * hit
    ao = np.clip(1 - ao * .8, .35, 1)[..., None]
    key = np.clip(N @ np.array([-.42, -.72, .55]), 0, 1)[..., None]; sky = (N[..., 2:3] * .5 + .5); fres = np.clip(1 + N[..., 1:2], 0, 1)
    rimO = (fres ** 2.2) * np.clip(-N[..., 0:1] + .15, 0, 1) * np.array([1., .45, .1]) * 1.5; rimB = (fres ** 2.2) * np.clip(N[..., 0:1] + .15, 0, 1) * np.array([.12, .5, 1.]) * 1.7
    L = C * ((key * np.array([2.1, 1.95, 1.75]) + (.18 + .42 * sky) * np.array([.75, .8, 1.])) * ao) + (rimO + rimB) * (.25 + C) * ao
    L = L / (1 + L * .22); y, x = np.mgrid[0:H * ss, 0:W * ss]; g = np.exp(-(((x / ss - W / 2) / (W * .55)) ** 2 + ((y / ss - H * .5) / (H * .5)) ** 2)); bg = np.array(bgc) + g[..., None] * np.array([.10, .07, .16]); fl = np.exp(-(((x / ss - W / 2) / (W * .33)) ** 2 + ((y / ss - H * .955) / (H * .022)) ** 2)); bg = bg * (1 - .75 * fl[..., None])
    im = np.where(hit[..., None], np.clip(L, 0, 1) ** (1 / 2.2), bg); return im.reshape(H, ss, W, ss, 3).mean((1, 3))
if __name__ == "__main__":
    d, out = sys.argv[1], sys.argv[2]; z = np.load(d + "/hi.npz"); v, f, n, a = z["v"], z["f"], z["n"], z["a"][:, :3] / 255.; lo, hi = v.min(0), v.max(0); H = 1000
    ims = [beauty(v, f, n, a, g, H, 640, lo, hi) for g in (0, 50, 90, 180)]; Image.fromarray((np.concatenate(ims, 1) * 255).astype(np.uint8)).save(out, quality=93)
