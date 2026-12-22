"""High detail skin -> game mesh: fewer triangles, texture coordinates, painted colour + surface detail maps."""
import numpy as np, numba as nb, time
from scipy.spatial import cKDTree
import scipy.ndimage as ndi
import fast_simplification, xatlas
from hull import normals

def reduce(v, f, target, agg=4):
    v2, f2 = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=int(target), agg=agg)
    a = np.linalg.norm(np.cross(v2[f2[:, 1]] - v2[f2[:, 0]], v2[f2[:, 2]] - v2[f2[:, 0]]), axis=1); f2 = f2[a > 1e-12]
    u, i = np.unique(f2, return_inverse=True); return v2[u], i.reshape(-1, 3).astype(np.int32)

def unwrap(v, f, n, size=2048, pad=6, weight=None):
    at = xatlas.Atlas(); at.add_mesh(v, f.astype(np.uint32), n)
    c = xatlas.ChartOptions(); c.max_iterations = 2; c.normal_deviation_weight = 1.6; c.normal_seam_weight = 1.; c.roundness_weight = .02; c.straightness_weight = 3.; c.max_cost = 3.2
    p = xatlas.PackOptions(); p.resolution = size; p.padding = pad; p.bilinear = True; p.create_image = False; p.bruteForce = False; p.rotate_charts = True
    at.generate(c, p); m, i, uv = at[0]
    return m.astype(np.int64), i.astype(np.int32), uv.astype(np.float32), at

@nb.njit(cache=True)
def uvraster2(uv, F, S, H):
    T = np.full((H, S), -1, np.int32); B = np.zeros((H, S, 2), np.float32)
    for t in range(len(F)):
        a, b, c = F[t]; x0, y0 = uv[a, 0] * S, uv[a, 1] * H; x1, y1 = uv[b, 0] * S, uv[b, 1] * H; x2, y2 = uv[c, 0] * S, uv[c, 1] * H
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-9: continue
        for y in range(max(0, int(np.floor(min(y0, y1, y2) - .5))), min(H - 1, int(np.ceil(max(y0, y1, y2) + .5))) + 1):
            for x in range(max(0, int(np.floor(min(x0, x1, x2) - .5))), min(S - 1, int(np.ceil(max(x0, x1, x2) + .5))) + 1):
                px, py = x + .5, y + .5
                w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar; w2 = 1 - w0 - w1; e = -.02
                if w0 < e or w1 < e or w2 < e: continue
                T[y, x] = t; B[y, x, 0] = w0; B[y, x, 1] = w1
    return T, B

@nb.njit(cache=True)
def owners(uv, F, dep, S, H):
    """flat picture where the nearest triangle wins. returns per triangle: dots it covers, dots it owns"""
    T = np.full((H, S), -1, np.int32); D = np.full((H, S), 1e9, np.float32); al = np.zeros(len(F), np.int64)
    for t in range(len(F)):
        a, b, c = F[t]; x0, y0 = uv[a, 0] * S, uv[a, 1] * H; x1, y1 = uv[b, 0] * S, uv[b, 1] * H; x2, y2 = uv[c, 0] * S, uv[c, 1] * H; ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-9: continue
        for y in range(max(0, int(np.floor(min(y0, y1, y2) - .5))), min(H - 1, int(np.ceil(max(y0, y1, y2) + .5))) + 1):
            for x in range(max(0, int(np.floor(min(x0, x1, x2) - .5))), min(S - 1, int(np.ceil(max(x0, x1, x2) + .5))) + 1):
                px, py = x + .5, y + .5; w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar; w2 = 1 - w0 - w1
                if w0 < 0 or w1 < 0 or w2 < 0: continue
                al[t] += 1; d = w0 * dep[a] + w1 * dep[b] + w2 * dep[c]
                if d < D[y, x]: D[y, x] = d; T[y, x] = t
    ow = np.zeros(len(F), np.int64)
    for y in range(H):
        for x in range(S):
            if T[y, x] >= 0: ow[T[y, x]] += 1
    return al, ow
def uvraster(uv, F, S): return uvraster2(uv, F, S, S)
def bake(v, f, n, uv, hv, hn, ha, size=2048, k=6, log=print):
    """v,f,n,uv: game mesh. hv,hn,ha: detailed points with normals and colours (0..255). returns colour, normal map, extra"""
    t0 = time.time(); SW, SH = size if isinstance(size, tuple) else (size, size); T, B = uvraster2(uv, f, SW, SH); hit = T >= 0; ti = T[hit]; w = np.empty((len(ti), 3), np.float32); w[:, :2] = B[hit]; w[:, 2] = 1 - w[:, 0] - w[:, 1]
    fv = f[ti]; P = (v[fv] * w[..., None]).sum(1); N = (n[fv] * w[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    d, i = cKDTree(hv).query(P, k=k, workers=-1); dot = np.einsum('nkc,nc->nk', hn[i], N); q = (1 / (d + d[:, :1] * .3 + 1e-6)) ** 3 * np.where(dot > .15, 1, 1e-4); q /= q.sum(1, keepdims=True)
    col = np.einsum('nk,nkc->nc', q, ha[i].astype(np.float32)); hN = np.einsum('nk,nkc->nc', q, hn[i]); hN /= np.linalg.norm(hN, axis=1, keepdims=True) + 1e-9
    e1, e2 = v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]; u1, u2 = uv[f[:, 1]] - uv[f[:, 0]], uv[f[:, 2]] - uv[f[:, 0]]; det = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)
    Tg = (e1 * u2[:, 1:2] - e2 * u1[:, 1:2]) / det[:, None]; Bg = (e2 * u1[:, 0:1] - e1 * u2[:, 0:1]) / det[:, None]; t = Tg[ti]; t = t - N * (t * N).sum(1, keepdims=True); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12; b = Bg[ti]; b = b - N * (b * N).sum(1, keepdims=True) ; b /= np.linalg.norm(b, axis=1, keepdims=True) + 1e-12
    nm = np.stack([(hN * t).sum(1), (hN * b).sum(1), np.maximum((hN * N).sum(1), .15)], 1); nm /= np.linalg.norm(nm, axis=1, keepdims=True)
    C = np.zeros((SH, SW, ha.shape[1]), np.float32); C[hit] = col; M = np.zeros((SH, SW, 3), np.float32); M[..., 2] = 1; M[hit] = nm; pos = np.zeros((SH, SW, 3), np.float32); pos[hit] = P; Nn = np.zeros((SH, SW, 3), np.float32); Nn[hit] = N
    idx = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True); C = C[idx[0], idx[1]]; M = M[idx[0], idx[1]]; log(f"  baked {hit.mean():.2f} filled {time.time()-t0:.1f}s")
    return C, M, hit, pos, Nn
