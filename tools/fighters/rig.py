"""Skeleton + soft skin weights. python rig.py dir"""
import sys, json, time, numpy as np, numba as nb; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import scipy.ndimage as ndi
BONES = ['hips','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR']
PARENT = [-1,0,1,2,3,2,5,6,7,2,9,10,11,0,13,14,15,0,17,18,19]
def skeleton(g, V):
    """bone start points from the detected joints (metres, y up, facing +z)"""
    J = {k: np.array(v) for k, v in g['joints'].items()}; H = g['height']; P = {}
    hip = (J['hipL'] + J['hipR']) / 2; sh = (J['shL'] + J['shR']) / 2; ears = (J['earL'] + J['earR']) / 2
    for s, k in (('L', 1), ('R', -1)):
        P['arm' + s], P['fore' + s], P['hand' + s] = J['sh' + s], J['el' + s], J['wr' + s]
        d = P['hand' + s] - P['fore' + s]; P['handTip' + s] = P['hand' + s] + d / np.linalg.norm(d) * H * .075
        P['thigh' + s] = J['hip' + s]; P['shin' + s] = J['kn' + s]; P['foot' + s] = J['an' + s].copy()
        near = V[np.linalg.norm((V - P['foot' + s])[:, [0, 2]], axis=1) < H * .16]; near = near[(near[:, 1] < H * .07) & (np.sign(near[:, 0]) == np.sign(P['foot' + s][0]))]; tip = near[near[:, 2] > np.percentile(near[:, 2], 98)].mean(0); heel = near[near[:, 2] < np.percentile(near[:, 2], 4)].mean(0)
        P['foot' + s][2] = heel[2] + (tip[2] - heel[2]) * .30; P['toe' + s] = heel + (tip - heel) * .72; P['toe' + s][1] = H * .012; P['toeTip' + s] = tip.copy(); P['toeTip' + s][1] = H * .012; P['clav' + s] = np.array([sh[0] + k * H * .018, sh[1] + H * .012, sh[2] + H * .005])
    mid = lambda a, b, t: a * (1 - t) + b * t
    P['hips'] = hip + [0, H * .015, -H * .004]; P['neck'] = sh + [0, H * .03, -H * .004]; P['head'] = np.array([ears[0], mid(P['neck'], ears, .62)[1], mid(P['neck'], ears, .55)[2]]); P['top'] = np.array([ears[0], V[:, 1].max(), ears[2]])
    P['spine'] = mid(P['hips'], P['neck'], .24); P['chest'] = mid(P['hips'], P['neck'], .56); return P
def segs(P):
    m = lambda a, b, t: P[a] * (1 - t) + P[b] * t
    S = dict(hips=[(m('hips', 'thighL', .55), m('hips', 'thighR', .55)), (P['hips'], P['spine'])], spine=[(P['spine'], P['chest'])], chest=[(P['chest'], P['neck'])], neck=[(P['neck'], P['head'])], head=[(P['head'], P['top'])])
    for s in 'LR':
        S['clav' + s] = [(P['clav' + s], m('clav' + s, 'arm' + s, .8))]; S['arm' + s] = [(P['arm' + s], P['fore' + s])]; S['fore' + s] = [(P['fore' + s], P['hand' + s])]; S['hand' + s] = [(P['hand' + s], P['handTip' + s])]
        S['thigh' + s] = [(P['thigh' + s], P['shin' + s])]; S['shin' + s] = [(P['shin' + s], P['foot' + s])]; S['foot' + s] = [(P['foot' + s], P['toe' + s])]; S['toe' + s] = [(P['toe' + s], P['toeTip' + s])]
    return S
@nb.njit(cache=True)
def spread(solid, seed, cell):
    """walking distance inside the body from the seeds (26 directions, ordered relaxation)"""
    X, Y, Z = solid.shape; D = np.where(seed >= 0, seed, 1e9).astype(np.float32); OFF = [(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) if (i, j, k) != (0, 0, 0)]
    for it in range(60):
        ch = False
        for sx in (1, -1):
            for sy in (1, -1):
                for sz in (1, -1):
                    for i0 in range(X):
                        i = i0 if sx > 0 else X - 1 - i0
                        for j0 in range(Y):
                            j = j0 if sy > 0 else Y - 1 - j0
                            for k0 in range(Z):
                                k = k0 if sz > 0 else Z - 1 - k0
                                if not solid[i, j, k]: continue
                                b = D[i, j, k]
                                for (a, c, e) in OFF:
                                    x, y, z = i + a, j + c, k + e
                                    if 0 <= x < X and 0 <= y < Y and 0 <= z < Z and solid[x, y, z]:
                                        d = D[x, y, z] + cell * np.sqrt(a * a + c * c + e * e)
                                        if d < b - 1e-7: b = d; ch = True
                                D[i, j, k] = b
        if not ch: break
    return D
def solidify(V, F, cell):
    from show import raster
    lo = V.min(0) - 3 * cell; S = np.ceil((V.max(0) + 3 * cell - lo) / cell).astype(int); vote = np.zeros(S, np.int8)
    for ax in range(3):       # parity along three axes, majority
        o = [i for i in range(3) if i != ax]; g = (V - lo) / cell; cross = {}
        W, H = S[o[0]], S[o[1]]; P = np.stack([g[:, o[0]], g[:, o[1]], g[:, ax]], 1); d = np.zeros((W, H, S[ax] + 1), np.int32); par(P, F.astype(np.int64), W, H, S[ax], d); ins = (np.cumsum(d, 2)[:, :, :-1] > 0); vote += np.moveaxis(ins, (0, 1, 2), (o[0], o[1], ax)).astype(np.int8)
    return vote >= 2, lo
@nb.njit(cache=True)
def par(P, F, W, H, D, out):
    for t in range(len(F)):
        a, b, c = F[t]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]; ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-12: continue
        for x in range(max(0, int(np.floor(min(x0, x1, x2) - .5))), min(W - 1, int(max(x0, x1, x2))) + 1):
            for y in range(max(0, int(np.floor(min(y0, y1, y2) - .5))), min(H - 1, int(max(y0, y1, y2))) + 1):
                px, py = x + .5013, y + .5017; w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar; w2 = 1 - w0 - w1
                if w0 < 0 or w1 < 0 or w2 < 0: continue
                z = int(min(max(w0 * z0 + w1 * z1 + w2 * z2 + .5, 0), D)); out[x, y, z] += 1 if ar < 0 else -1
def join(solid, log=print):
    """loose pieces (a glove behind a thin cuff, a shoe) are tied to the closest part of the body with a small bridge"""
    from scipy.spatial import cKDTree
    solid = solid.copy(); lb, n = ndi.label(solid, np.ones((3, 3, 3))); size = np.bincount(lb.ravel()); size[0] = 0; main = size.argmax(); todo = [c for c in np.argsort(-size) if c != main and size[c] >= 4]; solid &= (lb == main) | np.isin(lb, todo); M = np.argwhere(lb == main); made = 0
    while todo:                                                 # always the piece that is closest next
        T = cKDTree(M); best = min(((T.query(np.argwhere(lb == c))[0].min(), c) for c in todo)); c = best[1]; I = np.argwhere(lb == c); d, i = T.query(I); k = d.argmin(); a, b = I[k], M[i[k]]
        for t in np.linspace(0, 1, int(d[k] * 2) + 2): q = np.round(a + (b - a) * t).astype(int); solid[q[0], q[1], q[2]] = True; solid[q[0], min(q[1] + 1, solid.shape[1] - 1), q[2]] = True
        M = np.concatenate([M, I]); todo.remove(c); made += 1
    log(f"  loose pieces tied on: {made}"); return solid
def weights(V, F, P, cell, wv, wf, power=3.2, smooth=6, log=print):
    solid, lo = solidify(V, F, cell); solid = join(solid, log); log("  inside", int(solid.sum()), solid.shape); S = segs(P); D = np.zeros((len(BONES), *solid.shape), np.float32); idx = np.argwhere(solid); C = lo + (idx + .5) * cell
    for b, n in enumerate(BONES):
        d = np.full(len(C), 1e9)
        for a, e in S[n]: t = np.clip(((C - a) @ (e - a)) / max((e - a) @ (e - a), 1e-9), 0, 1); d = np.minimum(d, np.linalg.norm(C - a - t[:, None] * (e - a), axis=1))
        seed = np.full(solid.shape, -1., np.float32); k = d < max(cell * 1.5, d.min() + cell); seed[tuple(idx[k].T)] = d[k]; q = spread(solid, seed, cell); far = np.full(solid.shape, 1e9, np.float32); far[tuple(idx.T)] = d * 1.6 + .02; D[b] = np.where(q > 1e8, far, q)
    # read at the skin: nearest inside cell
    near = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True); g = np.clip(((wv - lo) / cell).astype(int), 0, np.array(solid.shape) - 1); q = near[:, g[:, 0], g[:, 1], g[:, 2]]; d = D[:, q[0], q[1], q[2]].T
    # how thick is each part of the body? a spot 14 cm from the arm bone is far away for an arm, but close for a belly
    near_ = d.argmin(1); r = np.zeros(len(BONES)); H = V[:, 1].max(); perp = {}
    for b, n in enumerate(BONES):
        A, E = S[n][0]; t = ((wv - A) @ (E - A)) / max((E - A) @ (E - A), 1e-9); mk = (near_ == b) & (t > .25) & (t < .85); mk = mk if mk.sum() > 30 else near_ == b; r[b] = np.clip(np.median(d[mk, b]), .02 * H, .2 * H) if mk.sum() > 10 else .05 * H; perp[b] = np.linalg.norm(wv - A - np.clip(t, 0, 1)[:, None] * (E - A), axis=1)
    for a_, b_ in (('armL', 'armR'), ('foreL', 'foreR'), ('handL', 'handR'), ('thighL', 'thighR'), ('shinL', 'shinR'), ('footL', 'footR'), ('toeL', 'toeR'), ('clavL', 'clavR')): i, j = BONES.index(a_), BONES.index(b_); r[i] = r[j] = (r[i] + r[j]) / 2
    log('  thickness cm', {n: round(float(r[b]) * 100, 1) for b, n in enumerate(BONES) if n[-1] != 'R'}); dn = d / r[None]; m = dn.min(1, keepdims=True); w = 1 / (dn / (m + .06) + .02) ** (2 * power); w[d > 1e8] = 0
    arms = [BONES.index(n) for n in ('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR')]; rest = [b for b in range(len(BONES)) if b not in arms]; mine, alt = d[:, arms].min(1), d[:, rest].min(1); e = np.clip((alt / np.maximum(mine, 1e-6) - 1.5) / 1.1, 0, 1); own = e * e * (3 - 2 * e)      # own: nothing but the arm is close, like a fist or a wide sleeve
    for b in arms: q = np.clip((perp[b] / r[b] - 1.45) / .7, 0, 1); w[:, b] *= 1 - q * q * (3 - 2 * q) * (1 - own)
    lone = np.zeros_like(w); lone[:, arms] = 1 / np.maximum(d[:, arms] / np.maximum(mine, .02)[:, None], .5) ** (2 * power); w = w / np.maximum(w.sum(1, keepdims=True), 1e-12) * (1 - own[:, None]) + lone / np.maximum(lone.sum(1, keepdims=True), 1e-12) * own[:, None]      # there, only arm bones hold the skin, by real distance
    w[w.sum(1) < 1e-12] = 1e-6
    return w, d
def finish(w, wf, n, smooth, keep=4):
    from scipy.sparse import coo_matrix, diags
    i = wf[:, [0, 1, 2]].ravel(); j = wf[:, [1, 2, 0]].ravel(); G = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); G = ((G + G.T) > 0).astype(np.float32); G = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
    w = w / w.sum(1, keepdims=True)
    for _ in range(smooth): w = .5 * w + .5 * (G @ w)
    k = np.argsort(-w, 1)[:, :keep]; ww = np.take_along_axis(w, k, 1); ww[ww < .015] = 0; return k.astype(np.uint8), (ww / ww.sum(1, keepdims=True)).astype(np.float32)
if __name__ == "__main__":
    d = sys.argv[1]; t = time.time(); z = np.load(d + "/game.npz"); g = json.load(open(d + "/game.json")); wv, wf = z["wv"], z["wf"]; P = skeleton(g, wv)
    for k in P: print(f"{k:9s}", np.round(P[k], 3))
    w, dist = weights(wv, wf, P, g["height"] / 150, wv, wf, log=lambda *a: print(*a, flush=True)); k, ww = finish(w, wf, len(wv), 8); print("weights", round(time.time() - t, 1), "s")
    m = z["src"]; np.savez(d + "/skin.npz", j=k[m], w=ww[m]); json.dump({n: np.asarray(p).tolist() for n, p in P.items()}, open(d + "/bones.json", "w"), indent=1)
