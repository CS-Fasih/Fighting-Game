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

def outer(path, close=2, log=print):
    r = np.load(path); c = r["c"].astype(np.int64); d = r["d"]; I = r["i"]; w = r["w"]; res = int(r["res"]); t0 = time.time()
    lo = c.min(0) - close - 5; hi = c.max(0) + close + 7; S = hi - lo; cc = c - lo
    idx = np.full(S, -1, np.int32); idx[cc[:, 0], cc[:, 1], cc[:, 2]] = np.arange(len(c))
    # corner of the cut edge that belongs to cell c and axis a
    base = np.array([[0, 1, 1], [1, 0, 1], [1, 1, 0]]); wall = np.zeros(S, np.uint8)
    E = []
    for a in range(3):
        e = cc[I[:, a]] + base[a]; wall[e[:, 0], e[:, 1], e[:, 2]] |= 1 << a; E.append(e)
    near = wall > 0
    for a in range(3): near[tuple((E[a] + np.eye(3, dtype=int)[a]).T)] = True
    free = ~(ndi.binary_dilation(near, ndi.generate_binary_structure(3, 1), iterations=close - 1) if close > 1 else near)
    seed = np.zeros(S, bool); seed[0, 0, 0] = True
    far = flood(wall, free, seed, -1)
    out = flood(wall, np.ones(S, bool), far.astype(bool), close + 1).astype(bool); log(f"  outside {out.mean():.2f} {time.time()-t0:.1f}s")
    Q, fl = [], []
    for a in range(3):                                          # every grid edge between outside and inside gets a quad, cut or not: always closed
        e1 = np.eye(3, dtype=int)[a]; m = np.zeros(S, bool); sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3; sl0[a] = slice(0, -1); sl1[a] = slice(1, None)
        m[tuple(sl0)] = out[tuple(sl0)] != out[tuple(sl1)]; e = np.argwhere(m); cell = e - base[a]
        Q.append(np.stack([np.ravel_multi_index(tuple((cell + OFF[a][k]).T), S) for k in range(4)], 1)); fl.append(np.stack([out[tuple((e + e1).T)], np.full(len(e), a)], 1))
    Q = np.concatenate(Q); fl = np.concatenate(fl); used, inv = np.unique(Q, return_inverse=True); Q = inv.reshape(-1, 4); g = np.stack(np.unravel_index(used, S), 1)
    old = idx[g[:, 0], g[:, 1], g[:, 2]]; has = old >= 0; n = len(used); log(f"  cells {n}, patched {100 * (~has).mean():.1f}%")
    v = g + .5 + lo; v[has] = c[old[has]] + d[old[has]]; col = np.zeros((n, r["a"].shape[1]), np.float32); col[has] = r["a"][old[has]]; ww = np.ones(n, np.float32); ww[has] = w[old[has]]
    if (~has).any():                                            # patches: relax into the surroundings
        from scipy.sparse import coo_matrix, diags
        i = Q[:, [0, 1, 2, 3]].ravel(); j = Q[:, [1, 2, 3, 0]].ravel(); G = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); G = G + G.T; G.data[:] = 1
        near_ = ~has; sub = np.nonzero(near_)[0]; Gs = G[sub]; k = np.maximum(np.asarray(Gs.sum(1)).ravel(), 1)[:, None]; kn = has.astype(np.float32)
        for it in range(30):
            v[sub] = np.clip(.5 * v[sub] + .5 * (Gs @ v) / k, g[sub] + lo - .5, g[sub] + lo + 1.5)
            q = Gs @ kn; ok = q > 0; new = (Gs @ (col * kn[:, None]))[ok] / q[ok, None]; col[sub[ok]] = new; kn[sub[ok]] = 1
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
