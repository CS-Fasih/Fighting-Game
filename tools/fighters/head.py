"""Detailed head -> fitted to the body, coloured, reduced, with a moving face.
python head.py HEAD_DIR BODY_DIR PORTRAIT.png [tris]   (portrait = the cut-out picture the head was sculpted from)"""
import sys, json, time, subprocess, os, cv2, numpy as np; sys.path.insert(0, 't2')
from bake import *; from facefind import find, picture, lift; from body import taubin, up
from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree; from PIL import Image
UPIN = [191, 80, 81, 82, 13, 312, 311, 310, 415]; LOIN = [95, 88, 178, 87, 14, 317, 402, 318, 324]; UPOUT = [185, 40, 39, 37, 0, 267, 269, 270, 409]; LOOUT = [146, 91, 181, 84, 17, 314, 405, 321, 375]; CORN = [61, 78, 291, 308]
EYE = {'R': ([33, 246, 161, 160, 159, 158, 157, 173, 133], [33, 7, 163, 144, 145, 153, 154, 155, 133], [46, 53, 52, 65, 55]), 'L': ([362, 398, 384, 385, 386, 387, 388, 466, 263], [362, 382, 381, 380, 374, 373, 390, 249, 263], [285, 295, 282, 283, 276])}
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
MOODS = {  # face muscles per expression: (muscle, amount)
 'angry': [('eyebrows-left-down', 1.5), ('eyebrows-right-down', 1.5), ('nose-compression', 1.6), ('eye-left-slit', .7), ('eye-right-slit', .7), ('nose-left-elevation', .7), ('nose-right-elevation', .7), ('mouth-depression', .35)],
 'open': [('mouth-open', 1.05), ('mouth-upward-retraction', .35), ('nose-left-elevation', .5), ('nose-right-elevation', .5)],
 'teeth': [('mouth-part-later', .5), ('mouth-upward-retraction', 1.1), ('mouth-retraction', .8), ('nose-left-elevation', .8), ('nose-right-elevation', .8)],
 'smile': [('mouth-corner-puller', 1.25), ('eye-left-slit', .45), ('eye-right-slit', .45), ('mouth-elevation', .15)],
 'sad': [('eyebrows-left-inner-up', 1.7), ('eyebrows-right-inner-up', 1.7), ('mouth-depression', 1.1), ('eye-left-slit', .6), ('eye-right-slit', .6), ('eyebrows-left-down', .35), ('eyebrows-right-down', .35)]}
SOFT = dict(joule='bob', lullaby='bob', dirtnap='bob', sameday='bob', brine='beard', bramble='afro', broth='bun', velvet='bun')
SHADES = {'curfew'}
CHEEK = [50, 280, 205, 425, 118, 347, 101, 330, 36, 266, 187, 411]
def tg_of(tri, f, n):
    o = np.zeros(n, int); o[f[:, 0]] = tri; o[f[:, 1]] = tri; o[f[:, 2]] = tri; return o
t0 = time.time()
def L(*a): print(f"[{time.time() - t0:5.1f}]", *a, flush=True)
sm = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
def similarity(A, B, base):
    w = base.copy()
    for it in range(12):
        q = w / w.sum(); ca, cb = (q[:, None] * A).sum(0), (q[:, None] * B).sum(0); X, Y = A - ca, B - cb; U, S, Vt = np.linalg.svd((X * q[:, None]).T @ Y); D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); R = Vt.T @ D @ U.T; s = np.trace(D @ np.diag(S)) / (q * (X ** 2).sum(1)).sum(); t = cb - s * R @ ca; r = np.linalg.norm(s * A @ R.T + t - B, axis=1); w = base / (1 + (r / (np.median(r) * 1.5 + 1e-9)) ** 2)
    return s, R, t, r
def colours(hv, hn, hc, bv, bn, bc, tol):
    """3x4 colour matrix that brings the head to the colours of the body"""
    r = np.random.default_rng(1); i = r.choice(len(hv), min(60000, len(hv)), replace=False); d, j = cKDTree(bv).query(hv[i], workers=-1); k = (d < tol) & ((hn[i] * bn[j]).sum(1) > .6); X, Y = hc[i][k] / 255., bc[j][k] / 255.; X1 = np.c_[X, np.ones(len(X))]; w = np.ones(len(X)); I = np.eye(4)[:, :3]; lam = np.diag([.02, .02, .02, .08]) * len(X)
    for it in range(15): M = np.linalg.solve((X1 * w[:, None]).T @ X1 + lam, (X1 * w[:, None]).T @ Y + lam @ I); e = np.linalg.norm(X1 @ M - Y, axis=1); w = 1 / (1 + (e / .08) ** 2)
    L(f"colours matched on {len(X)} spots, left over {np.median(e):.3f}"); return M
def seam(P, D, C, cam, h):
    """exact line between the lips: the deepest, darkest crease near the detected one"""
    k, c, W, H, R = cam; mid = np.array([P[78], *[(P[a] + P[b]) / 2 for a, b in zip(UPIN, LOIN)], P[308]]); mid = mid[np.argsort(mid[:, 0])]; xs = np.linspace(mid[0, 0], mid[-1, 0], 48); zs = np.interp(xs, mid[:, 0], mid[:, 2]); off = np.linspace(-.032, .032, 49) * h; px = (xs - c[0]) * k + W / 2
    get = lambda A: np.stack([ndi.map_coordinates(A, [H / 2 - (zs + o - c[2]) * k - .5, px - .5], order=1, mode='nearest') for o in off]); G = ndi.gaussian_filter(np.nan_to_num(D, nan=np.nanmax(D)), 1.2); rec = get(G - ndi.gaussian_filter(G, 9)) / (h * .004); dark = -get(ndi.gaussian_filter(C, 1.2)) * 5; S = rec + dark - (off[:, None] / (.014 * h)) ** 2; best = np.zeros_like(S); bk = np.zeros(S.shape, int); best[:, 0] = S[:, 0]
    for i in range(1, len(xs)):
        q = best[:, i - 1][None] - ((np.arange(49)[:, None] - np.arange(49)[None]) / 2.2) ** 2; bk[:, i] = q.argmax(1); best[:, i] = q.max(1) + S[:, i]
    j = best[:, -1].argmax(); out = np.zeros(len(xs))
    for i in range(len(xs) - 1, -1, -1): out[i] = zs[i] + off[j]; j = bk[j, i]
    return xs, ndi.gaussian_filter1d(out, 1.5, mode='nearest')
def cut(v, f, s, x, xl, xr, ok):
    """split the mesh along s = 0 between xl and xr; ok: triangles that may be cut. returns new mesh, side per point (+1 up, -1 down, 0 elsewhere)"""
    v = [*map(np.array, v)]; pt = {}; cutf = {}
    def cross(a, b):
        k = (min(a, b), max(a, b))
        if k not in pt: a, b = k; t = s[a] / (s[a] - s[b]); p = v[a] * (1 - t) + v[b] * t; q = x[a] * (1 - t) + x[b] * t; pt[k] = (p, xl < q < xr)
        return pt[k]
    full = np.zeros(len(f), int); E = {}
    for i in np.nonzero(ok)[0]:
        t = f[i]; g = [(t[a], t[(a + 1) % 3]) for a in range(3) if s[t[a]] * s[t[(a + 1) % 3]] < 0]
        if len(g) != 2: continue
        c = [cross(*e)[1] for e in g]
        if any(c): cutf[i] = g; full[i] = sum(c)
        for e in g: E.setdefault((min(e), max(e)), []).append(i)
    up_, lo_ = {}, {}
    for k, fs in E.items():
        p, inside = pt[k]
        if not inside: continue
        n = len(v); v.append(p); up_[k] = n
        if all(full[i] == 2 for i in fs): v.append(p.copy()); lo_[k] = n + 1
        else: lo_[k] = n
    F = []; side = {}
    for i, t in enumerate(f):
        if i not in cutf: F.append(t); continue
        g = {(min(e), max(e)) for e in cutf[i]}; ring = []
        for a in range(3):
            ring.append(('v', t[a])); k = (min(t[a], t[(a + 1) % 3]), max(t[a], t[(a + 1) % 3]))
            if k in g and k in up_: ring.append(('e', k))
        if full[i] == 2:
            for sg, mp in ((1, up_), (-1, lo_)):
                q = [z[1] if z[0] == 'v' else mp[z[1]] for z in ring if z[0] == 'e' or s[z[1]] * sg > 0]; F += [np.array([q[0], q[a], q[a + 1]]) for a in range(1, len(q) - 1)]
                for z in q: side[z] = side.get(z, 0) + sg
        else:
            q = [z[1] if z[0] == 'v' else up_[z[1]] for z in ring]; j = next(a for a, z in enumerate(ring) if z[0] == 'e'); q = q[j:] + q[:j]; F += [np.array([q[0], q[a], q[a + 1]]) for a in range(1, len(q) - 1)]
    sd = np.zeros(len(v)); rim = np.zeros(len(v), bool)
    for k in up_:
        if lo_[k] != up_[k]: sd[up_[k]] = 1; sd[lo_[k]] = -1; rim[[up_[k], lo_[k]]] = True
    return np.array(v), np.array(F, np.int32), sd, rim
def shrink(v, f, n, target, lock=None):
    """fewer triangles (meshoptimizer), locked points stay; keeps a subset of the original points"""
    import ctypes as ct; from meshoptimizer._loader import lib
    g = lib.meshopt_simplifyWithAttributes; pf, pu, pb, z_ = ct.POINTER(ct.c_float), ct.POINTER(ct.c_uint), ct.POINTER(ct.c_ubyte), ct.c_size_t; g.restype = z_; g.argtypes = [pu, pu, z_, pf, z_, z_, pf, z_, pf, z_, pb, z_, ct.c_float, ct.c_uint, pf]
    idx = np.ascontiguousarray(f.astype(np.uint32).ravel()); dst = np.zeros_like(idx); vv = np.ascontiguousarray(v.astype(np.float32)); nn = np.ascontiguousarray(n.astype(np.float32)); aw = np.full(3, .35, np.float32); lk = np.zeros(len(v), np.uint8) if lock is None else lock.astype(np.uint8); e = ct.c_float(0)
    k = g(dst.ctypes.data_as(pu), idx.ctypes.data_as(pu), len(idx), vv.ctypes.data_as(pf), len(vv), 12, nn.ctypes.data_as(pf), 12, aw.ctypes.data_as(pf), 3, lk.ctypes.data_as(pb), int(target) * 3, 1., 0, ct.byref(e)); q = dst[:k].reshape(-1, 3).astype(np.int64); q = q[(q[:, 0] != q[:, 1]) & (q[:, 1] != q[:, 2]) & (q[:, 0] != q[:, 2])]; u, i = np.unique(q, return_inverse=True); return v[u], i.reshape(-1, 3).astype(np.int32), n[u]
def grid(P): a, b = P.shape[:2]; i = (np.arange(a - 1)[:, None] * b + np.arange(b - 1)).ravel(); return P.reshape(-1, P.shape[-1]), np.concatenate([np.stack([i, i + b, i + b + 1], 1), np.stack([i, i + b + 1, i + 1], 1)])

def main(d, b, portrait, tris=20000):
    z = np.load(d + '/hi.npz'); hv, hf, ha = z['v'], z['f'], z['a'].astype(np.float32); P = np.load(d + '/face3d.npy') if os.path.exists(d + '/face3d.npy') else find(d); B = np.load(b + '/face3d_b.npy') if os.path.exists(b + '/face3d_b.npy') else find(b, .2, '_b'); L("face points")
    g = json.load(open(b + '/game.json')); s0, gr = g['scale'], g['ground']; Tm = lambda p: up(np.asarray(p, np.float32) - np.array([0, 0, gr], np.float32)) * s0
    base = np.ones(478); base[UPIN + LOIN + UPOUT + LOOUT + CORN] = .25; base[OVAL] = .4; s, R, t, r = similarity(P, B, base); L(f"fit: scale {s:.3f}, tilt {np.degrees(np.arccos((np.trace(R) - 1) / 2)):.1f} deg, off by {np.median(r) * s0 * 1000:.1f} mm"); fit = lambda p: (s * np.asarray(p) @ R.T + t).astype(np.float32)
    zb = np.load(b + '/hi.npz'); bv, bn, ba = zb['v'], zb['n'], zb['a']; ba = np.load(b + '/hi_col.npy') if os.path.exists(b + '/hi_col.npy') else ba; keep = bv[:, 2] > fit(hv[::50])[:, 2].min(); hv = taubin(hv, hf, 5); fh = P[OVAL, 2].max() - P[OVAL, 2].min(); ft = P[[70, 63, 105, 66, 107, 46, 53, 52, 65, 55, 300, 293, 334, 296, 336, 276, 283, 282, 295, 285, 98, 97, 2, 326, 327, 64, 294, *EYE['R'][0], *EYE['R'][1], *EYE['L'][0], *EYE['L'][1], *UPIN, *LOIN, *UPOUT, *LOOUT, *CORN]]; df = cKDTree(ft).query(hv, workers=-1)[0] / fh; dl_ = cKDTree(P[:468]).query(hv, workers=-1)[0] / fh; skc = np.median(ha[(dl_ < .04) & (df > .06)][:, :3], 0); isk0 = np.linalg.norm(ha[:, :3] - skc, axis=1) < 60; hv = taubin(hv, hf, 40, w=sm(.03, .07, df) * (1 - sm(.18, .3, dl_)) * isk0); v2 = fit(hv); n2 = normals(v2, hf); M = colours(v2, n2, ha[:, :3], bv[keep], bn[keep], ba[keep][:, :3].astype(np.float32), .012 / s0); ha[:, :3] = np.clip(np.c_[ha[:, :3] / 255, np.ones(len(ha))] @ M, 0, 1) * 255
    # everything below in metres: x to the character's left, y up, z to the front
    V = Tm(v2); N = normals(V, hf); Q = Tm(fit(P)); h = Q[OVAL, 1].max() - Q[OVAL, 1].min(); w = Q[OVAL, 0].max() - Q[OVAL, 0].min(); hn0 = normals(hv, hf); im, D, Tt, cam = picture(hv, hf, hn0, ha); lum = np.asarray(Image.fromarray(im).convert('L')) / 255.; D = np.where(Tt >= 0, D, np.nan); L(f"face {w * 100:.1f} x {h * 100:.1f} cm, {len(V)} points")
    # depth of the front surface in metres at any (x, y), measured in the head's own frame
    k, c, W_, H_, _ = cam; Dn = np.nan_to_num(D, nan=np.nanmax(D)); inv = lambda q: (np.stack([q[:, 0] / s0, -q[:, 2] / s0, q[:, 1] / s0 + gr], 1) - t) @ R / s; fwd = lambda q: Tm(fit(q))
    def front(q, dy=0.):
        """points -> the same points laid on the visible front surface, dy metres in front of it"""
        o = inv(q); px, py = (o[:, 0] - c[0]) * k + W_ / 2, H_ / 2 - (o[:, 2] - c[2]) * k; y = ndi.map_coordinates(Dn, [py - .5, px - .5], order=1, mode='nearest'); return fwd(np.stack([o[:, 0], y - dy / s / s0, o[:, 2]], 1))
    # fewer triangles, more of them where the face moves
    hot = np.concatenate([Q[EYE['R'][0] + EYE['R'][1] + EYE['L'][0] + EYE['L'][1]], Q[UPIN + LOIN + UPOUT + LOOUT + CORN]]); brow = Q[EYE['R'][2] + EYE['L'][2] + [70, 63, 105, 66, 107, 300, 293, 334, 296, 336, 98, 97, 2, 326, 327, 64, 294]]
    def near(v, r1, r2, r3): return (cKDTree(hot).query(v, workers=-1)[0] < r1 * h) | (cKDTree(brow).query(v, workers=-1)[0] < r2 * h) | (cKDTree(Q[:468]).query(v, workers=-1)[0] < r3 * h)
    lv, lf, ln = shrink(V, hf, N, 130000); L("  first cut", len(lf)); lv, lf, ln = shrink(lv, lf, ln, max(int(tris * 1.75), 1), near(lv, .035, .012, 0)); L("  second cut", len(lf)); lv, lf, ln = shrink(lv, lf, ln, tris, near(lv, .05, .03, .05)); L("reduced to", len(lf), "triangles,", int(near(lv, .1, .1, .1).sum()), "points on the face")
    # lips
    xs, zs = seam(P, D, lum, cam, (P[OVAL, 2].max() - P[OVAL, 2].min())); lip = front(fwd(np.stack([xs, np.zeros(48), zs], 1))); o = inv(lv); xo = o[:, 0]; so = o[:, 2] - np.interp(xo, xs, zs); so = np.where(np.abs(so) < 1e-6, 1e-6, so); mw = xs[-1] - xs[0]; pad = .02 * mw
    from paint import lab as lab3
    vc_ = lab3(ha[cKDTree(V).query(lv, workers=-1)[1]][:, :3]); at_ = lambda ids: np.median(lab3(ha[cKDTree(V).query(Q[ids])[1]][:, :3]), 0); skL, liL, chL = at_(CHEEK), at_([0, 37, 267, 17, 84, 314]), at_([152, 175, 199, 200, 201, 421]); far_c = lambda x, y, wL: np.linalg.norm((x - y) * [wL, 1, 1], axis=-1); beard = far_c(chL, skL, .6) > 26; hairy = (far_c(vc_, skL, .6) > 28) & (far_c(vc_, liL, .6) > 20); mou = hairy & (so > -.3 * mw) & (so < .6 * mw) & (xo > xs[0] - .8 * mw) & (xo < xs[-1] + .8 * mw) & (not beard); L(f"  beard: {bool(beard)}, moustache points: {int(mou.sum())}") 
    nr = (np.abs(lv[:, 2] - front(lv)[:, 2]) < .022 * h / .2) & ~mou; box_ = (xo > xs[0] - .1 * mw) & (xo < xs[-1] + .1 * mw) & (np.abs(so) < .5 * mw) & nr; ok = box_[lf].all(1); no_ = len(lv); lv, lf, sd, rim = cut(lv, lf, so, xo, xs[0] + pad, xs[-1] - pad, ok); L("lips cut,", int(rim.sum()), "edge points"); nv = len(lv)
    # how the face moves
    Z = np.load('mh/face_targets.npz'); mh = Z['P']; sc = np.array([w / (mh[OVAL, 0].max() - mh[OVAL, 0].min()), w / (mh[OVAL, 0].max() - mh[OVAL, 0].min()), h / (mh[OVAL, 2].max() - mh[OVAL, 2].min())]); rng = np.random.default_rng(2); far = V[rng.choice(len(V), 9000, replace=False)]; far = far[cKDTree(Q).query(far)[0] > .17 * h]; far = far[rng.choice(len(far), min(260, len(far)), replace=False)]
    upset = np.array(sorted(set(range(468)) - set(LOIN + LOOUT))); loset = np.array(sorted(set(range(468)) - set(UPIN + UPOUT))); vo = inv(lv); sv = np.where(sd != 0, sd * 1e-3 * h, 0) + (vo[:, 2] - np.interp(vo[:, 0], xs, zs)) * s * s0; out_ = np.maximum(np.maximum(xs[0] + pad - vo[:, 0], vo[:, 0] - xs[-1] + pad), 0) * s * s0; u_ = np.where(out_ <= 0, (sv > 0).astype(float), sm(-1, 1, sv / (out_ * .9 + 1e-4))); u_[sd != 0] = sd[sd != 0] > 0
    if mou.sum() > 30:
        from scipy.sparse import coo_matrix as coo_, diags as di_
        fix = np.zeros(nv, bool); fix[:no_] = mou; up1 = np.maximum(u_, fix); i_, j_ = lf.ravel(), lf[:, [1, 2, 0]].ravel(); G_ = coo_((np.ones(len(i_)), (i_, j_)), (nv, nv)).tocsr(); G_ = ((G_ + G_.T) > 0).astype(float); G_ = di_(1 / np.maximum(np.asarray(G_.sum(1)).ravel(), 1)) @ G_; band = (cKDTree(lv[fix]).query(lv)[0] < .06 * h) & ~fix & (sd == 0)
        for _ in range(14): up1 = np.where(band, np.maximum(G_ @ up1 * .5 + up1 * .5, u_), up1)
        u_ = up1
    mix = np.nonzero((np.abs(u_[lf].max(1) - u_[lf].min(1)) > .9) & (out_[lf].max(1) <= 0))[0]; L("still tied to both lips:", len(mix))
    if os.environ.get('STOP'): np.savez('t2/dbg.npz', lv=lv, lf=lf, u=u_, sd=sd, rim=rim, vo=vo, xs=xs, zs=zs, P=P, sv=sv); sys.exit()
    pdz = P[:468, 2] - np.interp(P[:468, 0], xs, zs); inr = (P[:468, 0] > xs[0]) & (P[:468, 0] < xs[-1]); lim = .13 * (P[OVAL, 2].max() - P[OVAL, 2].min()); upset = np.array([q for q in upset if not (inr[q] and -lim < pdz[q] <= 0)]); loset = np.array([q for q in loset if not (inr[q] and 0 <= pdz[q] < lim)]); sq = np.linspace(1, 46, 16).astype(int); rows = [np.array([0, 0, 0]), np.array([0, 0, -.03 * h]), np.array([0, 0, -.09 * h])]
    def field(delta):
        """displacements at the 478 points -> displacement functions for points above and below the lips; both lips are held exactly along the seam"""
        d3 = np.stack([delta[:, 0], delta[:, 2], -delta[:, 1]], 1); F_ = []
        for st, inner, sg in ((upset, UPIN, -1), (loset, LOIN, 1)):
            c_ = np.array([78, *inner, 308]); c_ = c_[np.argsort(P[c_, 0])]; dl_ = np.stack([np.interp(xs[sq], P[c_, 0], d3[c_, j]) for j in range(3)], 1); more = [lip[sq] + r_ for r_ in rows] + [lip[sq] + np.array([0, sg * .02 * h, r_[2]]) for r_ in rows]; p = np.concatenate([Q[st], *more, far]); y = np.concatenate([d3[st], *[dl_] * len(more), np.zeros((len(far), 3))]); F_.append(RBFInterpolator(p, y, kernel='linear', smoothing=1e-6, degree=0))
        return F_
    act = cKDTree(Q).query(lv)[0] < .34 * h; mor = {}; fl = {}
    for m, mus in MOODS.items():
        dl = sum(Z[q] * a for q, a in mus) * sc; fu, fd = field(dl); fl[m] = (fu, fd); y = np.zeros((nv, 3)); q = lv[act]; y[act] = fu(q) * u_[act, None] + fd(q) * (1 - u_[act, None]); mor[m] = y
    if os.environ.get('STOP2'): np.savez('t2/dbg.npz', lv=lv, lf=lf, u=u_, sd=sd, rim=rim, vo=vo, xs=xs, zs=zs, sv=sv, mo=mor['open'], fz=front(lv)[:, 2]); sys.exit()
    # eyelids: the skin above the eye slides down over it
    sh = np.zeros((nv, 3)); vf = np.abs(lv[:, 2] - front(lv)[:, 2]) < .02
    for e, (U_, L_, Br) in EYE.items():
        a, bq, br = Q[U_], Q[L_], Q[Br]; a, bq, br = a[np.argsort(a[:, 0])], bq[np.argsort(bq[:, 0])], br[np.argsort(br[:, 0])]; x = lv[:, 0]; y = lv[:, 1]; uu, ll = np.interp(x, a[:, 0], a[:, 1]), np.interp(x, bq[:, 0], bq[:, 1]); op = np.maximum(uu - ll, 0) * ((x > a[0, 0]) & (x < a[-1, 0])); top = np.maximum(np.interp(x, br[:, 0], br[:, 1]) * .8 + uu * .2, uu + .035 * h); tt = np.clip((y - uu) / (top - uu), 0, 1); ny = np.where(y > uu, y - (1 - tt * tt * (3 - 2 * tt)) * op * .93, np.where(y > ll, ll + (y - ll) * .07, y)); i = np.nonzero(vf & (op > 0) & (y > ll - .003 * h) & (y < top) & (np.abs(ny - y) > 1e-6))[0]
        if len(i): p = lv[i].copy(); keepz = lv[i, 2] - front(lv[i])[:, 2]; p[:, 1] = ny[i]; q = front(p, .0035 * h); q[:, 2] += np.maximum(keepz, 0) * .5; sh[i] = np.stack([np.zeros(len(i)), ny[i] - y[i], q[:, 2] - lv[i, 2]], 1); L(f"  lid {e}: {len(i)} points, opening {op.max() * 1000:.1f} mm")
    if os.path.basename(d.rstrip('/')).rsplit('_', 1)[0] in SHADES: sh[:] = 0; L('  sunglasses: eyelids stay still')
    mor['shut'] = sh
    # inside of the mouth: a dark pocket, two rows of teeth and a tongue
    ww = lip[-1, 0] - lip[0, 0]; ctr = lip[24]; nu = 17; U = np.linspace(0, 1, nu); lx = np.interp(U, np.linspace(0, 1, 48), lip[:, 0]); ly = np.interp(U, np.linspace(0, 1, 48), lip[:, 1]); lz = np.interp(U, np.linspace(0, 1, 48), lip[:, 2]); fc = [(lv.astype(np.float64), lf)]; tag = [np.zeros(len(lf), int)]; ex = {m: [mor[m]] for m in mor}; o = nv; side = [u_]
    def add(P3, F3, kind, low):
        """low 0..1: how much a point goes with the lower jaw"""
        nonlocal o
        fc.append((P3, F3 + o)); tag.append(np.full(len(F3), kind)); o += len(P3); side.append(1 - low)
        for m in ex:
            if m == 'shut': ex[m].append(np.zeros_like(P3)); continue
            fu, fd = fl[m]
            if kind == 1: e = fu(P3) * (1 - low[:, None]) + fd(P3) * low[:, None]                        # pocket follows the lips
            else: J = fd(np.array([[ctr[0], ctr[1] - .22 * ww, ctr[2] - .02 * ww]])) if m == 'open' else np.zeros((1, 3)); e = np.repeat(J, len(P3), 0) * low[:, None] * .92
            ex[m].append(e)
    nw_ = 11; Vv = np.linspace(0, 1, nw_); pk = np.zeros((nu, nw_, 3)); lw = np.zeros((nu, nw_))
    for j, q in enumerate(Vv): bk = np.sin(np.pi * q); r_ = np.sin(np.pi * U) ** .5; pk[:, j] = np.stack([ctr[0] + (lx - ctr[0]) * (1 - .12 * bk), ly + np.cos(np.pi * q) * .10 * ww * r_ * bk ** .5 + (.004 * ww if q < .5 else -.004 * ww), lz - .035 * ww - bk * .62 * ww * r_], 1); lw[:, j] = sm(.15, .85, np.full(nu, q))
    p_, f_ = grid(pk); add(p_, f_[:, ::-1], 1, lw.ravel())
    def teeth(y0, y1, back, wd, low, n=15):
        a = np.linspace(-1, 1, n); R_ = []
        for yy, bb in ((y0, back + .05 * ww), (y0, back), (y1, back), (y1, back + .05 * ww)): R_.append(np.stack([ctr[0] + a * wd, np.full(n, yy) + (np.interp(ctr[0] + a * wd, lip[:, 0], lip[:, 1]) - ctr[1]) * .6, np.interp(ctr[0] + a * wd, lip[:, 0], lip[:, 2]) - bb - .10 * ww * a * a], 1))
        q, ff = grid(np.stack(R_, 1)); add(q, ff[:, ::-1] if y0 > y1 else ff, 2, np.full(len(q), low))
    teeth(ctr[1] + .11 * ww, ctr[1] - .028 * ww, .075 * ww, .37 * ww, 0.); teeth(ctr[1] - .13 * ww, ctr[1] - .032 * ww, .095 * ww, .33 * ww, 1.)
    A_, E_ = np.meshgrid(np.linspace(0, np.pi, 9), np.linspace(0, 2 * np.pi, 13), indexing='ij'); tg = np.stack([ctr[0] + .24 * ww * np.sin(A_) * np.cos(E_), ctr[1] - .115 * ww + .055 * ww * np.sin(A_) * np.sin(E_), ctr[2] - .36 * ww + .22 * ww * np.cos(A_)], -1); q, ff = grid(tg); add(q, ff, 3, np.ones(len(q)))
    AV = np.concatenate([p for p, _ in fc]).astype(np.float32); AF = np.concatenate([q for _, q in fc]).astype(np.int32); tag = np.concatenate(tag); mor = {m: np.concatenate(y) for m, y in ex.items()}; side = np.concatenate(side)
    # normals: across the lip cut and on every loose piece on its own
    AN = normals(AV, AF); q = np.nonzero(rim)[0]
    if len(q): pr = cKDTree(AV[q]).query_pairs(1e-7, output_type='ndarray'); a, b_ = q[pr[:, 0]], q[pr[:, 1]]; nn = AN[a] + AN[b_]; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; AN[a] = nn; AN[b_] = nn
    vn = normals(AV, AF); chk = (vn[AF[tag == 2]][:, 0] * [0, 0, 1]).sum(1).mean(); L("mouth built, teeth face front:", round(float(chk), 2))
    # texture plan: the left half belongs to the undivided face, the right half to hair, neck and mouth
    from matplotlib.path import Path
    SW, SH = 1536, 1024; ov = Q[OVAL][:, :2]; oc = ov.mean(0); big = Path(oc + (ov - oc) * 1.05); ct = AV[AF].mean(1); tn = np.cross(AV[AF[:, 1]] - AV[AF[:, 0]], AV[AF[:, 2]] - AV[AF[:, 0]]); tn /= np.linalg.norm(tn, axis=1, keepdims=True) + 1e-12; isf = (tag == 0) & big.contains_points(ct[:, :2]) & (tn[:, 2] > .08) & (np.abs(ct[:, 2] - front(ct)[:, 2]) < .012)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    q = AF[isf]; e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]]]); _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(AV), len(AV))), directed=False); cnt = np.bincount(lab[q[:, 0]]); good = np.isin(lab[q[:, 0]], np.nonzero(cnt > 60)[0]); isf[np.nonzero(isf)[0][~good]] = False
    u = np.unique(AF[isf]); mp = np.full(len(AV), -1); mp[u] = np.arange(len(u)); R_ = .66 * w; X_ = np.arcsin(np.clip((AV[u, 0] - oc[0]) / R_, -.98, .98)) * R_; Y_ = AV[u, 1]; k2 = min(516 / (X_.max() - X_.min()), (SH - 16) / (Y_.max() - Y_.min())); uvf = np.stack([(8 + (X_ - X_.min()) * k2) / SW, (8 + (Y_.max() - Y_) * k2) / SH], 1); L(f"face area {isf.sum()} triangles, {k2 / 1000:.1f} dots per mm")
    al, ow = owners(uvf.astype(np.float32), mp[AF[isf]].astype(np.int32), (-AV[u, 2]).astype(np.float32), SW, SH); bad = (al > 0) & (ow < .85 * al); isf[np.nonzero(isf)[0][bad]] = False; q = np.unique(AF[isf]); kk = np.isin(u, q); u, uvf = u[kk], uvf[kk]; mp[:] = -1; mp[u] = np.arange(len(u)); L(f"  {int(bad.sum())} hidden or doubled triangles moved away")
    rest = AF[~isf]; u2 = np.unique(rest); m2 = np.full(len(AV), -1); m2[u2] = np.arange(len(u2)); x0 = 8 + (X_.max() - X_.min()) * k2 + 10; RW = SW - x0 - 4; lo_t, hi_t, best = 400., 9000., None
    import xatlas
    at = xatlas.Atlas(); at.add_mesh(AV[u2], m2[rest].astype(np.uint32), AN[u2]); co_ = xatlas.ChartOptions(); co_.max_iterations = 3; co_.normal_deviation_weight = .35; co_.normal_seam_weight = .1; co_.roundness_weight = .01; co_.straightness_weight = 1.5; co_.max_cost = 16.
    at.generate(co_, xatlas.PackOptions())
    for it in range(8):
        tpu = (lo_t + hi_t) / 2; po = xatlas.PackOptions(); po.resolution = int(RW); po.padding = 3; po.bilinear = True; po.texels_per_unit = tpu; po.rotate_charts = True; at.generate(co_, po) if it == 0 else at.generate(co_, po)
        if at.atlas_count == 1 and at.height <= SH - 8 and at.width <= RW + 1: best = (tpu, at[0], at.width, at.height, at.chart_count); lo_t = tpu
        else: hi_t = tpu
    tpu, (mr, ir, uvr), wr, hr, nc = best; uvr = uvr * [wr, hr] + [x0, 4]; L(f"rest: {nc} charts, {tpu / 1000:.1f} dots per mm, {wr} x {hr}")
    m = np.concatenate([u, u2[mr.astype(int)]]); i = np.concatenate([mp[AF[isf]], ir.astype(int) + len(u)]).astype(np.int32); uv = np.concatenate([uvf, uvr / [SW, SH]]).astype(np.float32); tg_ = np.concatenate([tag[isf], tag[~isf]]); gv, gn = AV[m], AN[m]
    C, Mn, hit, pos, Nn = bake(gv, i, gn, uv, V, N, ha, (SW, SH), log=L); TT, _ = uvraster2(uv, i, SW, SH); kind = np.where(TT >= 0, tg_[np.maximum(TT, 0)], -1)
    # the portrait itself, laid over the front of the face
    im2 = np.asarray(Image.open(portrait).convert('RGB')).astype(np.float32); al = np.asarray(Image.open(portrait))[..., 3].astype(np.float32) / 255; tmp = d + '/portrait.png'; Image.fromarray((im2 * al[..., None] + 200 * (1 - al[..., None])).astype(np.uint8)).save(tmp); rr = subprocess.run(["mpv/bin/python", "mh/face_points.py", tmp, d + '/portrait.json'], capture_output=True, text=True)
    if 'faces 1' in rr.stdout:
        pp = np.array(json.load(open(d + '/portrait.json')))[:, :2]; o2 = np.load(d + '/face3d.npy'); st = np.arange(468); warp = RBFInterpolator(o2[st][:, [0, 2]], pp[st], kernel='thin_plate_spline', smoothing=2e-4, degree=1); f1 = hit & (kind == 0); q = pos[f1]; oq = inv(q); de = q[:, 2] - front(q)[:, 2]; hull = cKDTree(Q[:468]).query(q)[0] / h
        ov = Path(o2[OVAL][:, [0, 2]]); cen = o2[OVAL][:, [0, 2]].mean(0); inn = ov.contains_points(cen + (oq[:, [0, 2]] - cen) / .97); shr = np.clip(1 - np.maximum(0, np.array([0.])), 0, 1); near = inn & (np.abs(de) < .012) & (Nn[f1][:, 2] > .2); # where in the portrait does every dot of the front view come from: first the face points, then every visible edge
        from paint import match, front_view
        st8 = 8; gu, gv_ = np.meshgrid(np.arange(0, W_ + st8, st8), np.arange(0, H_ + st8, st8)); wx_ = np.stack([(gu.ravel() - W_ / 2) / k + c[0], (H_ / 2 - gv_.ravel()) / k + c[2]], 1); cg = warp(wx_).reshape(*gu.shape, 2).astype(np.float32); uu_, vv_ = np.meshgrid(np.arange(W_, dtype=np.float32), np.arange(H_, dtype=np.float32)); co2 = np.stack([cv2.remap(cg[..., j], uu_ / st8, vv_ / st8, cv2.INTER_LINEAR) for j in range(2)], -1); on_ = Tt >= 0; alb = np.where(on_[..., None], front_view(hv, hf, ha, H_, 20)[0][:H_, :W_] if False else np.asarray(im), 128); wpic = cv2.remap(np.dstack([im2 * al[..., None] + 128 * (1 - al[..., None])]).astype(np.float32), co2[..., 0], co2[..., 1], cv2.INTER_LINEAR, borderValue=(128, 128, 128)); fl_ = match(alb.astype(np.float32), wpic, on_, ((26, 14), (16, 9), (9, 6), (6, 4))); to_ = np.stack([uu_, vv_], -1) + fl_; co2 = np.stack([cv2.remap(co2[..., j], to_[..., 0], to_[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for j in range(2)], -1); cv2.imwrite(d + '/match.jpg', np.concatenate([alb, wpic, cv2.remap(im2, co2[..., 0], co2[..., 1], cv2.INTER_LINEAR)], 1)[..., ::-1].astype(np.uint8)); L(f"portrait moved by up to {np.linalg.norm(fl_[on_], axis=-1).max():.0f} dots")
        fpx = np.stack([(oq[:, 0] - c[0]) * k + W_ / 2 - .5, H_ / 2 - (oq[:, 2] - c[2]) * k - .5], 1); xy = np.stack([ndi.map_coordinates(co2[..., j], [fpx[:, 1], fpx[:, 0]], order=1, mode='nearest') for j in range(2)], 1); dj = np.where(on_, Dn, np.nanmax(Dn) + .1); jump = (ndi.maximum_filter(dj, 5) - ndi.minimum_filter(dj, 5)) > .03; ej_ = ndi.map_coordinates(ndi.distance_transform_edt(~jump & on_), [fpx[:, 1], fpx[:, 0]], order=1, mode='nearest'); near = (np.abs(de) < .012) & (Nn[f1][:, 2] > .15); smp = np.stack([ndi.map_coordinates(im2[..., j], [xy[:, 1] - .5, xy[:, 0] - .5], order=1, mode='nearest') for j in range(3)], 1); ai = ndi.map_coordinates(al, [xy[:, 1] - .5, xy[:, 0] - .5], order=1, mode='nearest')
        # weight: facing the front and well inside the face
        edge = np.zeros(len(q)); oo = o2[OVAL][:, [0, 2]]; oo = np.concatenate([oo * (1 - q_) + np.roll(oo, -1, 0) * q_ for q_ in np.linspace(0, 1, 12, endpoint=False)]); e_in = cKDTree(oo).query(oq[near][:, [0, 2]])[0]; edge[near] = 1.; edge *= sm(.5, 4, ej_); wt = near * edge * sm(.2, .6, Nn[f1][:, 2]) * (ai > .98)
        old = C[f1][:, :3]; lb_ = lambda c_: cv2.cvtColor(np.clip(np.asarray(c_, np.float32).reshape(-1, 1, 3) / 255, 0, 1), cv2.COLOR_RGB2LAB).reshape(-1, 3); fd0 = cKDTree(o2[[70, 63, 105, 66, 107, 46, 53, 52, 65, 55, 300, 293, 334, 296, 336, 276, 283, 282, 295, 285, 98, 97, 2, 326, 327, 64, 294, *EYE['R'][0], *EYE['R'][1], *EYE['L'][0], *EYE['L'][1], *UPIN, *LOIN, *UPOUT, *LOOUT, *CORN, *range(468, 478)]][:, [0, 2]]).query(oq[:, [0, 2]])[0] / (o2[OVAL, 2].max() - o2[OVAL, 2].min()); far2 = np.linalg.norm((lb_(old) - lb_(smp)) * [.8, 1, 1], axis=1); wt = wt * np.maximum(1 - sm(.02, .05, fd0), sm(52, 34, far2)); full_ = np.asarray(Image.open(portrait.replace('t2/in/', 'kl/o/')).convert('RGB')) if os.path.exists(portrait.replace('t2/in/', 'kl/o/')) else None; pap = lb_(np.median(np.concatenate([full_[:12].reshape(-1, 3), full_[12:200, :10].reshape(-1, 3)]), 0))[0] if full_ is not None else None
        if pap is not None:
            wp_ = cv2.remap(im2, co2[..., 0], co2[..., 1], cv2.INTER_LINEAR); near_p = lambda x: np.linalg.norm(lb_(x.reshape(-1, 3)) - pap, axis=1).reshape(H_, W_); out_o = ~Path((np.stack([(o2[OVAL, 0] - c[0]) * k + W_ / 2, H_ / 2 - (o2[OVAL, 2] - c[2]) * k], 1) - [W_ / 2, H_ / 2]) * 1. + [W_ / 2, H_ / 2]).contains_points(np.stack([uu_.ravel(), vv_.ravel()], 1)).reshape(H_, W_); rj = ndi.binary_opening((near_p(wp_) < 11) & (near_p(alb.astype(np.float32)) > 17) & out_o & on_, iterations=1); rj = np.clip(ndi.gaussian_filter(ndi.binary_dilation(rj, iterations=4).astype(np.float32), 1.5) * 1.3, 0, 1); wt = wt * (1 - ndi.map_coordinates(rj, [fpx[:, 1], fpx[:, 0]], order=1, mode='nearest'))
        skin = np.median(old[wt > .8], 0); isk = (np.linalg.norm(old - skin, axis=1) < 45) & (wt > .5) & (np.linalg.norm(smp - np.median(smp[wt > .8], 0), axis=1) < 60)
        # slow change of light in the portrait is taken out, fine detail stays: compare smoothed skin on a coarse grid of the front view
        gx = np.stack([(oq[:, 0] - c[0]) * k + W_ / 2, H_ / 2 - (oq[:, 2] - c[2]) * k], 1) / 6; gs = (int(H_ / 6) + 2, int(W_ / 6) + 2); ij = np.clip(gx.astype(int), 0, [gs[1] - 1, gs[0] - 1]); acc = np.zeros((*gs, 7)); np.add.at(acc, (ij[isk][:, 1], ij[isk][:, 0]), np.c_[old[isk], smp[isk], np.ones(isk.sum())]); acc = ndi.gaussian_filter(acc, (7, 7, 0)); far_ = acc[..., 6] < 1e-6; rat = (acc[..., :3] + 1e-3) / (acc[..., 3:6] + 1e-3); ix = ndi.distance_transform_edt(far_, return_distances=False, return_indices=True); rat = rat[ix[0], ix[1]]; ra = np.stack([ndi.map_coordinates(rat[..., j], [gx[:, 1] - .5, gx[:, 0] - .5], order=1, mode='nearest') for j in range(3)], 1); new = np.clip(smp * ra, 0, 255)
        # plain skin keeps only the fine grain of the portrait and a third of its shading; eyes, brows, lips and nostrils are taken as drawn
        hh = (o2[OVAL, 2].max() - o2[OVAL, 2].min()); pk_ = (pp[OVAL][:, 1].max() - pp[OVAL][:, 1].min()); g2 = ndi.gaussian_filter(im2, (.022 * pk_, .022 * pk_, 0)); blur = np.stack([ndi.map_coordinates(g2[..., j], [xy[:, 1] - .5, xy[:, 0] - .5], order=1, mode='nearest') for j in range(3)], 1); fine = np.clip(smp / np.maximum(blur, 4), .6, 1.5); base_ = ndi.gaussian_filter(acc[..., :3], (0, 0, 0)) / np.maximum(acc[..., 6:7], 1e-9); base_ = base_[ix[0], ix[1]]; bs = np.stack([ndi.map_coordinates(base_[..., j], [gx[:, 1] - .5, gx[:, 0] - .5], order=1, mode='nearest') for j in range(3)], 1); plain = np.clip((bs * .68 + new * .32) * fine, 0, 255)
        feat = [70, 63, 105, 66, 107, 46, 53, 52, 65, 55, 300, 293, 334, 296, 336, 276, 283, 282, 295, 285, 98, 97, 2, 326, 327, 64, 294, *EYE['R'][0], *EYE['R'][1], *EYE['L'][0], *EYE['L'][1], *UPIN, *LOIN, *UPOUT, *LOOUT, *CORN, *range(468, 478)]; fd_ = cKDTree(o2[feat][:, [0, 2]]).query(oq[:, [0, 2]])[0] / hh; sk_ = np.linalg.norm(old - skin, axis=1); fm = np.maximum(1 - sm(.018, .06, fd_), sm(38, 60, sk_)); new = new * fm[:, None] + plain * (1 - fm[:, None]); q3 = C[f1]; from paint import palette, lab as lab2; tk = wt > .75; sides = palette(lab2(old[tk]), lab2(new[tk]), 7.)(old) if tk.sum() > 3000 else old; q3[:, :3] = sides * (1 - wt[:, None]) + new * wt[:, None]; tone = lab2(q3[:, :3]); ref = np.median(tone[(wt > .8) & isk], 0) if ((wt > .8) & isk).sum() > 500 else np.median(tone[wt > .8], 0); sks = sm(34, 24, np.linalg.norm((tone - ref) * [.5, 1, 1], axis=1)); rg = np.random.default_rng(3); dens = np.where((uvraster2(uv, i, SW, SH)[0][f1] < isf.sum()), 1 / k2 ** 2, 1 / (tpu ** 2)); un = np.nonzero((wt < .5) & (sks > .5))[0]; cvd = np.nonzero((wt > .75) & (sks > .5))[0]
        if len(un) > 3000 and len(cvd) > 3000:
            pu_ = rg.choice(un, 30000, p=dens[un] / dens[un].sum()); pc_ = rg.choice(cvd, 6000, p=dens[cvd] / dens[cvd].sum()); vq = AV[:nv]; sg = .013 * h / .2; O_ = np.zeros((nv, 3)); wO = np.zeros(nv); tq = cKDTree(q[pu_]); dn, jn_ = tq.query(vq, k=160, distance_upper_bound=3 * sg, workers=-1); ko = jn_ < len(pu_); g_ = np.exp(-.5 * (dn / sg) ** 2) * ko; jn_ = np.where(ko, jn_, 0); wO = g_.sum(1); O_ = (q3[pu_][:, :3][jn_] * g_[..., None]).sum(1) / np.maximum(wO, 1e-9)[:, None]
            S_ = np.zeros((nv, 3))
            for a_ in range(0, nv, 2000): dd_ = ((vq[a_:a_ + 2000, None] - q[pc_][None]) ** 2).sum(-1); ws_ = 1 / (dd_ + (.006 * h / .2) ** 2) ** 2; S_[a_:a_ + 2000] = ws_ @ q3[pc_][:, :3] / ws_.sum(1, keepdims=True)
            Fv = np.where(wO[:, None] > .5, np.clip((S_ + 4) / (O_ + 4), .55, 1.9), 1.); dv_, jv_ = cKDTree(vq).query(q, k=4, workers=-1); wv_ = 1 / (dv_ + 1e-4); wv_ /= wv_.sum(1, keepdims=True); F_ = (Fv[jv_] * wv_[..., None]).sum(1); am = ((1 - wt) * sks)[:, None]; q3[:, :3] = np.clip(q3[:, :3] * (1 + (F_ - 1) * am), 0, 255); L("  complexion carried round the sides")
        C[f1] = q3; L(f"portrait laid on, {100 * (wt > .5).mean():.0f}% of the head")
    else: L("no face found in the portrait: colours stay as sculpted")
    # wet eyes, inside of the mouth
    f1 = hit & (kind == 0); q = pos[f1]; eye = np.zeros(len(q), bool)
    for e, (U_, L_, _) in EYE.items(): eye |= Path(np.concatenate([Q[U_], Q[L_][::-1]])[:, :2]).contains_points(q[:, :2]) & (np.abs(q[:, 2] - front(q)[:, 2]) < .008)
    q3 = C[f1]; sk = np.median(q3[cKDTree(Q[:468]).query(q)[0] < .05 * h][:, :3], 0); issk = np.linalg.norm(q3[:, :3] - sk, axis=1) < 70; q3[issk, 4] = 140; q3[issk, 3] = 0; q3[~issk & ~eye, 4] = np.maximum(q3[~issk & ~eye, 4], 118); q3[eye, 4] = 30; q3[eye, 3] = 0; C[f1] = q3
    for kd, col, ro in ((1, (124, 34, 40), 150), (2, (240, 234, 222), 60), (3, (196, 78, 82), 90)):
        q = kind == kd; C[q, :3] = col; C[q, 3] = 0; C[q, 4] = ro; C[q, 5] = 0; Mn[q] = (0, 0, 1)
        if kd == 1: C[q, :3] *= np.clip(1.15 - (ctr[2] - pos[q][:, 2:3]) / (.7 * ww), .5, 1.)
        if kd == 2: C[q, :3] *= np.clip(1.05 - np.abs(pos[q][:, :1] - ctr[0]) / (.55 * ww), .35, 1); C[q, :3] *= 1 - .55 * (np.abs(((pos[q][:, :1] - ctr[0]) / (.083 * ww) + .5) % 1 - .5) < .045)
    idx = ndi.distance_transform_edt(kind < 0, return_distances=False, return_indices=True); C = C[idx[0], idx[1]]; Mn = Mn[idx[0], idx[1]]
    Image.fromarray(np.clip(C[..., :3], 0, 255).astype(np.uint8)).save(d + '/color.png'); Image.fromarray((np.clip(Mn * .5 + .5, 0, 1) * 255).round().astype(np.uint8)).save(d + '/normal.png'); Image.fromarray(np.clip(C[..., 3:6], 0, 255).astype(np.uint8)).save(d + '/mra.png')
    # skeleton: head and neck
    J = json.load(open(b + '/bones.json')); BN = ['hips', 'spine', 'chest', 'neck', 'head']; jn = J['neck'] if isinstance(J, dict) and 'neck' in J else J[3]; jh = J['head'] if isinstance(J, dict) and 'head' in J else J[4]; jn, jh = np.array(jn, float)[:3], np.array(jh, float)[:3]; chin = Q[152]; onneck = (gv[:, 1] < chin[1] + .01) & (np.hypot(gv[:, 0] - jh[0], gv[:, 2] - jh[2]) < .085 * g['height'] / 1.75 * 1.25); y = gv[:, 1]; lo_, hi_ = jn[1] + .15 * (jh[1] - jn[1]), max(jh[1], jn[1] + .8 * (chin[1] - jn[1])); wh = np.where(onneck, sm(lo_, hi_, y), 1.); jx = np.zeros((len(gv), 4), int); wx = np.zeros((len(gv), 4), np.float32); jx[:, 0], jx[:, 1] = 4, 3; wx[:, 0], wx[:, 1] = wh, 1 - wh
    # hair, beard and topknot hang on soft bones and swing when the head moves
    who = os.path.basename(d.rstrip('/')).rsplit('_', 1)[0]; kindh = SOFT.get(who, ''); extra = []
    if kindh:
        px = np.clip((uv * [SW, SH]).astype(int), 0, [SW - 1, SH - 1]); vc = C[px[:, 1], px[:, 0], :3]; skc2 = np.median(vc[cKDTree(Q[CHEEK]).query(gv)[0] < .06 * h], 0); hair = (np.linalg.norm(vc - skc2, axis=1) > 38) & (tg_of(tg_, i, len(gv)) == 0); eyey = Q[[468, 473], 1].mean(); cx, cz = jh[0], (Q[OVAL, 2].min() + V[:, 2].min()) / 2; rad = np.hypot(gv[:, 0] - cx, gv[:, 2] - cz); ang = np.arctan2(gv[:, 0] - cx, gv[:, 2] - cz); inface = cKDTree(Q[:468]).query(gv)[0] < .05 * h
        def bone(name, at, to, soft, wt): extra.append(dict(name=name, parent='head', at=[float(q) for q in at], to=[float(q) for q in to], soft=soft)); return np.clip(wt, 0, 1)
        ws = []
        if kindh == 'bob':
            low = V[(V[:, 1] > chin[1] - .5 * h)][:, 1].min(); hang = hair & (~inface | (rad > .5 * w)); tip = np.percentile(gv[hang & (gv[:, 1] < eyey), 1], 4) if (hang & (gv[:, 1] < eyey)).sum() > 50 else chin[1]; f_ = sm(eyey + .12 * h, tip, gv[:, 1]) * hang * .85
            for nm, a0, x0, z0 in (('hairL', 1.35, .5 * w, .0), ('hairR', -1.35, -.5 * w, .0), ('hairB', np.pi, 0., -.55 * w)): da = np.abs((ang - a0 + np.pi) % (2 * np.pi) - np.pi); ws.append(bone(nm, (cx + x0, eyey + .1 * h, cz + z0), (cx + x0, tip, cz + z0), .55, f_ * sm(1.5, .5, da)))
        elif kindh == 'beard':
            f_ = sm(ctr[1] - .05 * h, chin[1] - .25 * h, gv[:, 1]) * hair * (gv[:, 2] > jh[2]) * .7; lo2 = gv[hair & (gv[:, 2] > jh[2]), 1].min(); ws.append(bone('beard', (chin[0], ctr[1], chin[2]), (chin[0], lo2, chin[2]), .8, f_))
        elif kindh == 'afro':
            c0 = np.array([cx, eyey + .25 * h, cz]); r_ = np.linalg.norm(gv - c0, axis=1); f_ = sm(.5 * w, 1.0 * w, r_) * hair * .55; ws.append(bone('hairB', c0, c0 + [0, .9 * h, 0], .8, f_))
        elif kindh == 'bun':
            ty = gv[hair, 1].max(); f_ = sm(ty - .42 * h, ty - .12 * h, gv[:, 1]) * hair * .9; ws.append(bone('hairB', (cx, ty - .42 * h, cz), (cx, ty, cz), .9, f_))
        T_ = np.array(ws); tot_ = np.maximum(T_.sum(0), 1e-9); T_ = np.where(tot_ > .92, T_ * .92 / tot_, T_); o2_ = np.argsort(-T_, 0)[:2]
        for c_, r_ in enumerate(o2_): jx[:, 2 + c_] = 21 + r_; wx[:, 2 + c_] = np.take_along_axis(T_, r_[None], 0)[0]
        rest_ = 1 - wx[:, 2:].sum(1); wx[:, 0] *= rest_; wx[:, 1] *= rest_; L(f"soft hair ({kindh}): {int((T_.sum(0) > .2).sum())} points swing")
    json.dump(extra, open(d + '/extra.json', 'w'))
    # what the body no longer needs: its own rough head
    zz = np.load(b + '/game.npz'); bV, bF = zz['v'].copy(), zz['f']; bC = np.asarray(Image.open(b + '/color.png').convert('RGB')).astype(np.float32); bu = np.clip((zz['uv'] * bC.shape[0]).astype(int), 0, bC.shape[0] - 1); bc = bC[bu[:, 1], bu[:, 0]]; lab = lambda c_: cv2.cvtColor(np.clip(np.asarray(c_, np.float32).reshape(-1, 1, 3) / 255, 0, 1), cv2.COLOR_RGB2LAB).reshape(-1, 3)
    tr = cKDTree(V[::2]); hN = N[::2]; dd, ii = tr.query(bV, workers=-1); off_ = ((bV - V[::2][ii]) * hN[ii]).sum(1); inside = off_ < 0; low = V[:, 1].min(); mm = g['height'] / 1.75; sk2 = lab(np.median(ha[cKDTree(V).query(Q[CHEEK])[1]][:, :3], 0))[0]; longhair = kindh in ('bob', 'beard'); hang = (V[:, 1] < ctr[1]) & (V[:, 1] > (chin[1] - .5 * h if longhair else chin[1] + .004)); hc = lab(ha[hang][::7, :3]); hc = hc[np.linalg.norm(hc - sk2, axis=1) > 25]; pal = cKDTree(hc) if len(hc) > 200 else None; bl = lab(bc); own = (np.linalg.norm((bl - sk2) * [.6, 1, 1], axis=1) < 21) | ((pal.query(bl)[0] < 7) & (longhair | (bV[:, 1] > chin[1] - .004)) if pal is not None else False)
    high = bV[:, 1] > ctr[1] + .01; near_ = np.hypot(bV[:, 0] - ctr[0], bV[:, 2] - jh[2]) < .3; top = bV[:, 1] > chin[1] + .002
    # everything of the old head that would show goes under the new skin, collars and clothes stay where they are; what is hidden completely is left out
    hairc = ((pal.query(bl)[0] < 7) if pal is not None else np.zeros(len(bV), bool)) & (np.linalg.norm((bl - sk2) * [.6, 1, 1], axis=1) > 21)
    push = (bV[:, 1] > low - .012) & (dd < np.where(top, .09, .05) * mm) & own & (off_ < np.where(top, .06, .02) * mm); b0, bN = zz['v'], zz['n'].copy(); band = lambda y, lo, hi: sm(low + lo * mm, low + hi * mm, y); cl_ = np.nonzero(V[::2][:, 1] > low + .012 * mm)[0]; i2 = cl_[cKDTree(V[::2][cl_]).query(bV, workers=-1)[1]]; at_h, nh = V[::2][i2], hN[i2]; nh = np.where((nh * bN).sum(1, keepdims=True) > .6, nh, bN); dep = .003 - .0075 * band(bV[:, 1], .006, .03); goal = at_h + nh * (dep * mm)[:, None]; kk = (band(bV[:, 1], -.012, .02) * push)[:, None]; bV = bV * (1 - kk) + goal * kk; bN = bN * (1 - kk) + nh * kk; bN /= np.linalg.norm(bN, axis=1, keepdims=True) + 1e-9; push &= bV[:, 1] > low + .03 * mm
    # the lower end of the new neck dives under the skin of the body and moves with it
    skb = np.nonzero(np.linalg.norm((bl - sk2) * [.6, 1, 1], axis=1) < 24)[0]; lowp = np.nonzero(gv[:, 1] < low + .04 * mm)[0]
    if len(skb) > 50 and len(lowp):
        bs = np.load(b + '/skin.npz'); q_, j_ = cKDTree(b0[skb]).query(gv[lowp]); j_ = skb[j_]; ww_ = (1 - band(gv[lowp, 1], .004, .034)) * sm(.045 * mm, .02 * mm, q_); pl = ((gv[lowp] - b0[j_]) * zz['n'][j_]).sum(1); tgt = gv[lowp] - zz['n'][j_] * (np.maximum(pl + .006 * mm, 0))[:, None]; gv = gv.copy(); gn = gn.copy(); gv[lowp] = gv[lowp] * (1 - ww_[:, None]) + tgt * ww_[:, None]; gn[lowp] = gn[lowp] * (1 - ww_[:, None]) + zz['n'][j_] * ww_[:, None]; gn[lowp] /= np.linalg.norm(gn[lowp], axis=1, keepdims=True) + 1e-9
        nb = 21 + len(extra); Wd = np.zeros((len(lowp), max(nb, int(bs['j'].max()) + 1))); r0 = np.arange(len(lowp)); [np.add.at(Wd, (r0, jx[lowp, c_]), wx[lowp, c_] * (1 - ww_)) for c_ in range(4)]; [np.add.at(Wd, (r0, bs['j'][j_, c_].astype(int)), bs['w'][j_, c_] * ww_) for c_ in range(4)]; t4 = np.argsort(-Wd, 1)[:, :4]; w4 = np.take_along_axis(Wd, t4, 1); jx[lowp] = t4; wx[lowp] = w4 / w4.sum(1, keepdims=True); L(f"neck joined: {len(lowp)} points of the neck, {int((kk[:, 0] > .01).sum())} of the body")
    np.save(b + '/pushn.npy', bN); hid = push | (off_ < -.003 * mm) & (dd < .12); f3 = bF; zone = (bV[:, 1] > chin[1] + .012 * mm) & (bV[:, 2] > jh[2] + .02) & (np.abs(bV[:, 0] - ctr[0]) < .26 * w) & (dd < .1); drop = (high & near_ | zone)[f3].any(1) | hid[f3].all(1) & (bV[f3][:, :, 1].max(1) > chin[1] - .012); gone = drop
    np.savez(d + '/game.npz', v=gv, n=gn, uv=uv, f=i, src=m, wv=AV, wf=AF, **{'m_' + a: b_[m].astype(np.float32) for a, b_ in mor.items()}); np.savez(d + '/skin.npz', j=jx, w=wx); np.save(b + '/push.npy', bV); kp = ~gone; f3 = bF[kp]
    from scipy.sparse import coo_matrix as cm_; from scipy.sparse.csgraph import connected_components as cc_
    wl_ = np.unique(np.round(b0, 5), axis=0, return_inverse=True)[1].ravel(); e_ = wl_[np.concatenate([f3[:, [0, 1]], f3[:, [1, 2]]])]; lb2 = cc_(cm_((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), (wl_.max() + 1,) * 2), directed=False)[1]; cn = np.bincount(lb2[wl_[f3[:, 0]]]); f3 = f3[cn[lb2[wl_[f3[:, 0]]]] > 250]      # crumbs of the old head
    sj = np.load(b + '/skin.npz'); jj_, wj_ = sj['j'], sj['w']; uv_ = zz['uv'].copy(); fi_ = hairc[f3].any(1) & (dd[f3].max(1) < .03 * mm) & (bV[f3][:, :, 1].min(1) > low - .01 * mm) if longhair else np.zeros(len(f3), bool); cloth = (dd < .08 * mm) & ~own & (bV[:, 1] > low - .05 * mm) & (bV[:, 1] < chin[1])
    if fi_.sum() and cloth.sum() > 20:
        want = np.median(bc[cloth], 0) * .42; uvd = uv_[np.linalg.norm(bc - want, axis=1).argmin()]; tri_ = f3[fi_]; q_ = tri_.ravel(); hs_ = hairc[q_]; pv_ = bV[q_].copy(); pv_[hs_] = V[::2][ii][q_][hs_] - hN[ii][q_][hs_] * .006 * mm; n0 = len(bV); bV = np.concatenate([bV, pv_]); bN = np.concatenate([bN, bN[q_]]); uv_ = np.concatenate([uv_, np.repeat(uvd[None], len(q_), 0)]); jj_ = np.concatenate([jj_, jj_[q_]]); wj_ = np.concatenate([wj_, wj_[q_]]); f3 = np.concatenate([f3[~fi_], n0 + np.arange(len(q_)).reshape(-1, 3)]); L(f"  {int(fi_.sum())} triangles close the gap behind the collar")
    np.savez(b + '/joined.npz', v=bV.astype(np.float32), n=bN.astype(np.float32), uv=uv_, f=f3.astype(np.int32)); np.savez(b + '/joined_skin.npz', j=jj_, w=wj_); json.dump(dict(mouth=ctr.tolist(), width=float(ww), chin=chin.tolist(), eyes=Q[[468, 473]].tolist() if len(Q) > 473 else None), open(d + '/face.json', 'w')); L(f"body loses {100 * (~kp).mean():.0f}% of its triangles; head has {len(i)} triangles, {len(gv)} points")
if __name__ == '__main__': main(sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 20000)
