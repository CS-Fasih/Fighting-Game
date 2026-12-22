"""raw sculpt -> clean outer skin (one closed layer, normals pointing out) with colours per point."""
import numpy as np, numba as nb, scipy.ndimage as ndi, time
OFF = np.array([[[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]])

@nb.njit(cache=True)
def flood(wall, free, seed_all, steps):
    """Walk over grid corners without crossing the surface. wall[x,y,z] bit a = edge from this corner along axis a is cut."""
    X, Y, Z = wall.shape; q = np.empty(X * Y * Z, np.int64); h = t = 0
    out = np.zeros((X, Y, Z), np.uint8)
    for i in range(X):
        for j in range(Y):
            for k in range(Z):
                if seed_all[i, j, k]: out[i, j, k] = 1; q[t] = (i * Y + j) * Z + k; t += 1
    end = t; s = 0
    while h < t and (steps < 0 or s < steps):
        while h < end:
            c = q[h]; h += 1; k = c % Z; j = (c // Z) % Y; i = c // Z // Y
            for a in range(3):
                for d in (-1, 1):
                    x, y, z = i + (d if a == 0 else 0), j + (d if a == 1 else 0), k + (d if a == 2 else 0)
                    if x < 0 or y < 0 or z < 0 or x >= X or y >= Y or z >= Z or out[x, y, z] or not free[x, y, z]: continue
                    w = wall[i, j, k] if d == 1 else wall[x, y, z]
                    if w >> a & 1: continue
                    out[x, y, z] = 1; q[t] = (x * Y + y) * Z + z; t += 1
        end = t; s += 1
    return out

@nb.njit(inline='always')
def _cut(wall, i, j, k, a, d):
    if a == 0: return wall[i if d > 0 else i - 1, j, k] & 1
    if a == 1: return wall[i, j if d > 0 else j - 1, k] >> 1 & 1
    return wall[i, j, k if d > 0 else k - 1] >> 2 & 1
ORD = np.array([[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]])
@nb.njit(inline='always')
def _open(wall, i, j, k, dx, dy, dz):
    D = (dx, dy, dz)
    for o in range(6):
        x, y, z = i, j, k; ok = True
        for q in range(3):
            a = ORD[o, q]; d = D[a]
            if d == 0: continue
            if _cut(wall, x, y, z, a, d): ok = False; break
            if a == 0: x += d
            elif a == 1: y += d
            else: z += d
        if ok: return True
    return False
@nb.njit(parallel=True, cache=True)
def escape(wall, floor, below):
    """for every grid corner: in how many of 26 directions can it see out of the box without crossing the surface (floor: through the bottom only where the slice below is outside the neck)"""
    X, Y, Z = wall.shape; cnt = np.zeros((X, Y, Z), np.uint8); vis = np.zeros((X, Y, Z), np.uint8)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                if dx == 0 and dy == 0 and dz == 0: continue
                if dx != 0:
                    for q in range(X):
                        i = X - 1 - q if dx > 0 else q; ii = i + dx
                        for jp in nb.prange(Y):
                            j = np.int64(jp)
                            for k in range(Z):
                                jj, kk = j + dy, k + dz
                                if kk < 0 and floor and 0 <= ii < X and 0 <= jj < Y: v = 1 if below[ii, jj] and _open(wall, i, j, k, dx, dy, 0) else 0
                                elif ii < 0 or ii >= X or jj < 0 or jj >= Y or kk < 0 or kk >= Z: v = 1
                                else: v = 1 if vis[ii, jj, kk] and _open(wall, i, j, k, dx, dy, dz) else 0
                                vis[i, j, k] = v; cnt[i, j, k] += v
                else:
                    for ip in nb.prange(X):
                        i = np.int64(ip)
                        for q in range(Y):
                            j = Y - 1 - q if dy > 0 else q
                            for r in range(Z):
                                k = Z - 1 - r if dz > 0 else r; jj, kk = j + dy, k + dz
                                if kk < 0 and floor and 0 <= jj < Y: v = 1 if below[i, jj] and (dy == 0 or _open(wall, i, j, k, 0, dy, 0)) else 0
                                elif jj < 0 or jj >= Y or kk < 0 or kk >= Z: v = 1
                                else: v = 1 if vis[i, jj, kk] and _open(wall, i, j, k, 0, dy, dz) else 0
                                vis[i, j, k] = v; cnt[i, j, k] += v
    return cnt

def outer(path, close=2, log=print, cut=0, see=0):
    """cut: height in cells above the lowest point where an open neck is sliced off; the slice itself counts as closed"""
    r = np.load(path); c = r["c"].astype(np.int64); d = r["d"]; I = r["i"]; w = r["w"]; res = int(r["res"]); A = r["a"]; t0 = time.time()
    if cut: k = c[:, 2] >= c[:, 2].min() + cut; c, d, I, w, A = c[k], d[k], I[k], w[k], A[k]
    lo = c.min(0) - close - 5; hi = c.max(0) + close + 7
    if cut: lo[2] = c[:, 2].min()
    S = hi - lo; cc = c - lo
    idx = np.full(S, -1, np.int32); idx[cc[:, 0], cc[:, 1], cc[:, 2]] = np.arange(len(c))
    # corner of the cut edge that belongs to cell c and axis a
    base = np.array([[0, 1, 1], [1, 0, 1], [1, 1, 0]]); wall = np.zeros(S, np.uint8)
    E = []
    for a in range(3):
        if cut and a < 2: ok = cc[:, 2] + base[a][2] < S[2]
        e = cc[I[:, a]] + base[a]; wall[e[:, 0], e[:, 1], e[:, 2]] |= 1 << a; E.append(e)
    near = wall > 0
    for a in range(3): near[tuple((E[a] + np.eye(3, dtype=int)[a]).T)] = True
    free = ~(ndi.binary_dilation(near, ndi.generate_binary_structure(3, 1), iterations=close - 1) if close > 1 else near)
    if see:
        w2 = wall[:, :, :1] & 3; s2 = np.zeros((S[0], S[1], 1), bool); s2[0, 0, 0] = True; below = flood(w2, np.ones_like(s2), s2, -1)[:, :, 0].astype(bool); log(f"  slice outside {below.mean():.2f}"); n = escape(wall, bool(cut), below); far = (n >= see) & free; log(f"  sees out {time.time()-t0:.1f}s"); del n
    else: seed = np.zeros(S, bool); seed[0, 0, 0] = True; far = flood(wall, free, seed, -1)
    out = flood(wall, np.ones(S, bool), far.astype(bool), close + 1).astype(bool); log(f"  outside {out.mean():.2f} {time.time()-t0:.1f}s")
    Q, fl = [], []
    for a in range(3):                                          # every grid edge between outside and inside gets a quad, cut or not: always closed
        e1 = np.eye(3, dtype=int)[a]; m = np.zeros(S, bool); sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3; sl0[a] = slice(0, -1); sl1[a] = slice(1, None)
        m[tuple(sl0)] = out[tuple(sl0)] != out[tuple(sl1)]; e = np.argwhere(m); e = e[(e - base[a]).min(1) >= 0]; cell = e - base[a]
        Q.append(np.stack([np.ravel_multi_index(tuple((cell + OFF[a][k]).T), S) for k in range(4)], 1)); fl.append(np.stack([out[tuple((e + e1).T)], np.full(len(e), a)], 1))
    Q = np.concatenate(Q); fl = np.concatenate(fl); used, inv = np.unique(Q, return_inverse=True); Q = inv.reshape(-1, 4); g = np.stack(np.unravel_index(used, S), 1)
    old = idx[g[:, 0], g[:, 1], g[:, 2]]; has = old >= 0; n = len(used); log(f"  cells {n}, patched {100 * (~has).mean():.1f}%")
    v = g + .5 + lo; v[has] = c[old[has]] + d[old[has]]; col = np.zeros((n, A.shape[1]), np.float32); col[has] = A[old[has]]; ww = np.ones(n, np.float32); ww[has] = w[old[has]]
    if (~has).any():                                            # patches: relax into the surroundings, colour from the nearest real skin
        from scipy.sparse import coo_matrix; from scipy.spatial import cKDTree
        i = Q[:, [0, 1, 2, 3]].ravel(); j = Q[:, [1, 2, 3, 0]].ravel(); G = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); G = G + G.T; G.data[:] = 1
        sub = np.nonzero(~has)[0]; Gs = G[sub]; k = np.maximum(np.asarray(Gs.sum(1)).ravel(), 1)[:, None]
        q = np.nonzero(has)[0]; q = q[::3] if len(q) > 6e5 else q; dd, ii = cKDTree(v[q]).query(v[sub], k=6, workers=-1); ww2 = 1 / (dd + .5) ** 2; col[sub] = (col[q[ii]] * ww2[..., None]).sum(1) / ww2.sum(1, keepdims=True)
        for it in range(30): v[sub] = np.clip(.5 * v[sub] + .5 * (Gs @ v) / k, g[sub] + lo - .5, g[sub] + lo + 1.5); col[sub] = .5 * col[sub] + .5 * (Gs @ col) / k if it < 12 else col[sub]
    s2 = ww[Q[:, 0]] * ww[Q[:, 2]] > ww[Q[:, 1]] * ww[Q[:, 3]]
    T = np.where(s2[:, None], Q[:, [0, 1, 2, 0, 2, 3]], Q[:, [0, 1, 3, 3, 1, 2]]).reshape(-1, 3)
    turn = np.repeat(fl[:, 0].astype(bool), 2); T[turn] = T[turn][:, ::-1]      # quads face -axis by construction
    return (v / res - .5).astype(np.float32), T.astype(np.int32), np.clip(col, 0, 255).astype(np.uint8), res

def pieces(v, f, a, keep=.004):
    """Drop loose crumbs."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(v); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]]); g = coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), (n, n))
    k, lab = connected_components(g, directed=False); cnt = np.bincount(lab); ok = cnt[lab] >= keep * n; used = np.nonzero(ok)[0]; m = np.full(n, -1); m[used] = np.arange(len(used))
    return v[used], m[f[ok[f[:, 0]]]], a[used]

def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for i in range(3):
        for k in range(3): n[:, k] += np.bincount(f[:, i], fn[:, k], len(v)).astype(np.float32)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
