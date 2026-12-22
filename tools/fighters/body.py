"""Body skin + joints -> game mesh with textures (before rigging). python body.py out_dir height_m [tris]"""
import sys, json, time, numpy as np; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from bake import *; from PIL import Image
from scipy.sparse import coo_matrix, diags
def taubin(v, f, it=8, lam=.5, mu=-.52, w=None):
    n = len(v); i = f[:, [0, 1, 2]].ravel(); j = f[:, [1, 2, 0]].ravel(); G = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); G = ((G + G.T) > 0).astype(np.float32); G = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
    v = v.astype(np.float32).copy(); k = np.ones((n, 1), np.float32) if w is None else w[:, None].astype(np.float32)
    for _ in range(it): v += lam * k * (G @ v - v); v += mu * k * (G @ v - v)
    return v
def up(p): p = np.asarray(p, np.float32); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
if __name__ == "__main__":
    d, height = sys.argv[1], float(sys.argv[2]); tris = int(sys.argv[3]) if len(sys.argv) > 3 else 56000; SZ = int(sys.argv[4]) if len(sys.argv) > 4 else 2048; t = time.time(); L = lambda *a: print(f"[{time.time()-t:5.1f}]", *a, flush=True)
    import os; from paint import *; from facefind import find
    z = np.load(d + "/hi.npz"); v, f, a = z["v"], z["f"], z["a"]; face = np.load(d + "/face3d_b.npy") if os.path.exists(d + "/face3d_b.npy") else find(d, .2, "_b"); more = float(os.environ.get('BLEED', 70)); skc = skin_of(v, a, face); L("skin", skc.round()); a, _ = clean(v, f, a, skc, height, more, L) if more > 0 else (a.astype(np.float32), None); view = front_view(v, f, a); L("paint cleaned"); v, a = mend(v, f, a, view, Image.open(f"t2/in/{os.path.basename(d)}.png"), face[152, 2] - .01, L, d + '/mend.jpg') if os.environ.get('MEND', '1') == '1' else (v, a); view = front_view(v, f, a); v = taubin(v, f, 6); s = height / (v[:, 2].max() - v[:, 2].min()); g = v[:, 2].min(); T = lambda p: (up(np.asarray(p) - [0, 0, g])) * s
    V = T(v); N = normals(V, f); L("smoothed"); lv, lf = reduce(V, f, tris); L("tris", len(lf), "points", len(lv)); ln = normals(lv, lf)
    m, i, uv, at = unwrap(lv, lf, ln, SZ, 6 if SZ > 1000 else 3); L("unwrapped", at.chart_count, "charts, use", round(float(at.utilization if np.isscalar(at.utilization) else at.utilization[0]), 2)); gv, gn = lv[m], ln[m]
    C, M, hit, pos, Nn = bake(gv, i, gn, uv, V, N, a, SZ, log=L)
    drw = Image.open(f"t2/in/{os.path.basename(d)}.png"); q = pos[hit]; qn = Nn[hit]; q = np.stack([q[:, 0] / s, -q[:, 2] / s, q[:, 1] / s + g], 1); qn = np.stack([qn[:, 0], -qn[:, 2], qn[:, 1]], 1); C, repaint = project(C, hit, q, qn, view, drw, L, d + "/match.jpg"); np.save(d + '/hi_col.npy', repaint(a[:, :3]).round().astype(np.uint8)); ix = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True); C = C[ix[0], ix[1]]
    Image.fromarray(np.clip(C[..., :3], 0, 255).astype(np.uint8)).save(d + "/color.png"); Image.fromarray((np.clip(M * .5 + .5, 0, 1) * 255).round().astype(np.uint8)).save(d + "/normal.png"); Image.fromarray(np.clip(C[..., 3:6], 0, 255).astype(np.uint8)).save(d + "/mra.png")
    J = {k: T(x[:3]).tolist() for k, x in json.load(open(d + "/joints.json")).items()}
    np.savez(d + "/game.npz", v=gv, n=gn, uv=uv, f=i, src=m, wv=lv, wf=lf); json.dump(dict(height=height, scale=float(s), ground=float(g), joints=J), open(d + "/game.json", "w"), indent=1); L("saved")
