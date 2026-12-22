"""Find 478 face points on a sculpted head: draw it from the front, detect, and lift the points back into 3D.  python facefind.py dir"""
import sys, json, subprocess, numpy as np; sys.path.insert(0, 't2')
from show import raster
from PIL import Image
import scipy.ndimage as ndi
def picture(v, f, n, a, H=900, ang=0., clay=0.):
    t = np.radians(ang); R = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]], np.float32); p = v @ R.T; m = n @ R.T; lo, hi = p.min(0), p.max(0); k = (H - 40) / (hi[2] - lo[2]); W = int((hi[0] - lo[0]) * k + 40); c = (lo + hi) / 2
    P = np.stack([(p[:, 0] - c[0]) * k + W / 2, H / 2 - (p[:, 2] - c[2]) * k, p[:, 1]], 1).astype(np.float32); O, Z, T = raster(P, f, np.concatenate([m, a[:, :3] / 255.], 1).astype(np.float32), W, H); hit = T >= 0
    N = O[..., :3] / (np.linalg.norm(O[..., :3], axis=-1, keepdims=True) + 1e-9); sh = np.clip(N @ np.array([-.3, -.85, .45]), 0, 1) * .75 + .4; C = O[..., 3:] * (1 - clay) + .75 * clay; return (np.clip(np.where(hit[..., None], C * sh[..., None], .8), 0, 1) * 255).astype(np.uint8), Z, T, (k, c, W, H, R)
def lift(px, Z, T, cam):
    """pixel -> 3D on the visible surface"""
    k, c, W, H, R = cam; z = np.where(T >= 0, Z, np.nan); i = ndi.distance_transform_edt(np.isnan(z), return_distances=False, return_indices=True); z = z[i[0], i[1]]; y = ndi.map_coordinates(z, [px[:, 1] - .5, px[:, 0] - .5], order=1, mode='nearest'); return np.stack([(px[:, 0] - W / 2) / k + c[0], y, (H / 2 - px[:, 1]) / k + c[2]], 1) @ R
def find(d, top=None, tag=""):
    """top: only the upper part of the model, as a share of its height"""
    from PIL import ImageDraw
    z = np.load(d + "/hi.npz"); v, f, n, a = z["v"], z["f"], z["n"], z["a"]
    if top: k = v[:, 2] > v[:, 2].max() - (v[:, 2].max() - v[:, 2].min()) * top; f = f[k[f].all(1)]; u = np.unique(f); m = np.full(len(v), -1); m[u] = np.arange(len(u)); v, n, a, f = v[u], n[u], a[u], m[f].astype(np.int32)
    for clay in (0., .4, .75, 1.):
        im, Z, T, cam = picture(v, f, n, a, clay=clay); Image.fromarray(im).save(d + f"/front{tag}.png"); r = subprocess.run(["mpv/bin/python", "mh/face_points.py", d + f"/front{tag}.png", d + f"/face2d{tag}.json"], capture_output=True, text=True)
        if "faces 1" in r.stdout: break
        print("no face with clay", clay, r.stderr[-120:])
    else: return None
    px = np.array(json.load(open(d + f"/face2d{tag}.json")), float)[:, :2]; P = lift(px, Z, T, cam); np.save(d + f"/face3d{tag}.npy", P)
    g = Image.open(d + f"/front{tag}.png").resize((cam[2] * 2, cam[3] * 2)); dr = ImageDraw.Draw(g); [dr.ellipse([x * 2 - 2, y * 2 - 2, x * 2 + 2, y * 2 + 2], fill=(0, 255, 90)) for x, y in px]; x0, x1, y0, y1 = px[:, 0].min() * 2 - 40, px[:, 0].max() * 2 + 40, px[:, 1].min() * 2 - 40, px[:, 1].max() * 2 + 40; g.crop((int(x0), int(y0), int(x1), int(y1))).save(d + f"/face{tag}.jpg", quality=90); return P
if __name__ == "__main__":
    P = find(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else None, sys.argv[3] if len(sys.argv) > 3 else ""); print("face points", None if P is None else P.shape)
