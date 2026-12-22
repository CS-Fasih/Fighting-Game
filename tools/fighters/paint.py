"""Better paint for a sculpt: take out skin that shines through the clothes, and lay the original drawing over the front."""
import numpy as np, cv2, scipy.ndimage as ndi; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
sm = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
lab = lambda c: cv2.cvtColor(np.clip(np.asarray(c, np.float32) / 255, 0, 1).reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3)
CHEEK = [50, 280, 205, 425, 118, 347, 101, 330, 36, 266, 187, 411]
def skin_of(v, a, face):
    """colour of the skin on the cheeks"""
    i = np.unique(np.concatenate(cKDTree(v).query_ball_point(face[CHEEK], np.ptp(v[:, 2]) * .004))).astype(int); return np.median(a[i][:, :3], 0)
def clean(v, f, a, skin, size, most=70., log=print, also=()):
    """v in model units (height = size metres), a: colours 0..255. Spots of skin smaller than `most` cm2 with cloth all around them get the colour of the cloth.  also: further colours that shine through"""
    a = a.astype(np.float32).copy(); s = size / np.ptp(v[:, 2]); n = len(v); r = np.random.default_rng(0); sub = r.choice(n, min(n, 60000), replace=False); T = cKDTree(v[sub]); L = lab(a[:, :3]); Ls = L[sub]; ar = np.zeros(n); t = .5 * np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) * s * s * 1e4; [np.add.at(ar, f[:, k], t / 3) for k in range(3)]
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]]); fixed = np.zeros(n, bool)
    for sk in (skin, *also):
        ls = lab(sk)[0]; like = lambda q: np.sqrt((((q - ls) * [.55, 1, 1]) ** 2).sum(-1))
        # neighbours within 4.5 cm: median cloth colour among those that are not skin
        d, j = T.query(v, k=48, distance_upper_bound=.045 / s, workers=-1); ok = j < len(sub); jj = np.where(ok, j, 0); q = Ls[jj]; far = ok & (like(q) > 24); w = far.sum(1); q = np.where(far[..., None], q, np.nan); q[w == 0] = 0; med = np.nanmedian(q, 1); share = w / np.maximum(ok.sum(1), 1)
        dv = ls - med; dl = (dv ** 2).sum(1); m = L - med; mix = np.where(dl > 14 ** 2, (m * dv).sum(1) / np.maximum(dl, 1), 0); left = np.linalg.norm(m - mix[:, None] * dv, axis=1); S = (mix > .16) & (left < 13 + 10 * np.clip(mix, 0, 1)) & (w > 3)
        k = S[e[:, 0]] & S[e[:, 1]]; g = coo_matrix((np.ones(k.sum(), np.int8), (e[k, 0], e[k, 1])), (n, n)); _, c = connected_components(g, directed=False); area = np.bincount(c, ar); inn = np.bincount(c, share * ar) / np.maximum(area, 1e-9); bad = S & (area[c] < most) & (inn[c] > .45)
        # a rim of one centimetre around the spots, where the mix is weak
        bt = cKDTree(v[bad]) if bad.any() else None
        if bt is None: continue
        near = bt.query(v, distance_upper_bound=.012 / s, workers=-1)[0] < np.inf; bad |= near & (mix > .035) & (left < 9) & ~S; new = cv2.cvtColor(med[bad].reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_LAB2RGB).reshape(-1, 3) * 255
        # keep the light and dark of the cloth itself
        a[bad, :3] = np.clip(new, 0, 255); fixed |= bad; L = lab(a[:, :3]); Ls = L[sub]
    log(f"skin shining through: {ar[fixed].sum():.0f} cm2 repaired"); return a, fixed
def front_view(v, f, a, H=1024, pad=30):
    from show import raster
    lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2; k = (H - 2 * pad) / (hi[2] - lo[2]); W = int((hi[0] - lo[0]) * k + 2 * pad); P = np.stack([(v[:, 0] - c[0]) * k + W / 2, H / 2 - (v[:, 2] - c[2]) * k, v[:, 1]], 1).astype(np.float32); O, Z, T = raster(P, f.astype(np.int32), a[:, :3].astype(np.float32), W, H); return np.where((T >= 0)[..., None], O, 0), np.where(T >= 0, Z, np.nan), T >= 0, (k, c, W, H)
def palette(x, y, cell=9., least=25):
    """x, y: the same spots in two colourings (Lab). returns a function that carries any colour of the first over to the second"""
    key = np.floor(x / cell).astype(int); u, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); mx = np.stack([np.bincount(inv, x[:, j]) for j in range(3)], 1) / cnt[:, None]; my = np.stack([np.bincount(inv, y[:, j]) for j in range(3)], 1) / cnt[:, None]; k = cnt > least; mx, my, cnt = mx[k], my[k], cnt[k]; tr = cKDTree(mx)
    def f(rgb):
        L0 = lab(rgb); out = np.empty_like(L0)
        for i in range(0, len(L0), 400000): d, j = tr.query(L0[i:i + 400000], k=min(8, len(mx)), workers=-1); w = cnt[j] ** .35 / (d + 4) ** 2.5; w /= w.sum(1, keepdims=True); out[i:i + 400000] = L0[i:i + 400000] * .85 + ((my - .85 * mx)[j] * w[..., None]).sum(1)
        return np.clip(cv2.cvtColor(out.reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_LAB2RGB).reshape(-1, 3) * 255, 0, 255)
    return f
def match(a1, a2, on, steps=((46, 26), (30, 16), (18, 9), (10, 6)), bg=128):
    """how far every dot of picture a2 must move to lie on picture a1; only edges and outlines vote"""
    H, W = a1.shape[:2]; mx, my = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); g = lambda x: cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY); f1 = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f1.setFinestScale(1); f1.setPatchSize(12); f1.setPatchStride(4); G1 = cv2.GaussianBlur(g(a1), (0, 0), 1.); edge = lambda x: np.sqrt(cv2.Sobel(x.astype(np.float32), cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(x.astype(np.float32), cv2.CV_32F, 0, 1) ** 2); e1 = edge(G1) + 2 * edge((on * 90).astype(np.uint8)); tot = np.zeros((H, W, 2), np.float32)
    for rad, lim in steps:
        to = np.stack([mx, my], -1) + tot; wp = cv2.remap(a2.astype(np.float32), to[..., 0], to[..., 1], cv2.INTER_LINEAR, borderValue=(bg, bg, bg)); G2 = cv2.GaussianBlur(g(wp), (0, 0), 1.); fw = f1.calc(G1, G2, None); bw = f1.calc(G2, G1, None); back = cv2.remap(bw, mx + fw[..., 0], my + fw[..., 1], cv2.INTER_LINEAR); err = np.linalg.norm(fw + back, axis=-1); n_ = np.linalg.norm(fw, axis=-1)
        w = np.minimum(e1, 60) * np.exp(-(err / 1.6) ** 2) * (n_ < lim) * np.minimum(edge(G2), 60) / 60; sw = cv2.GaussianBlur(w.astype(np.float32), (0, 0), rad) + 1e-3; tot += np.stack([cv2.GaussianBlur((w * fw[..., j]).astype(np.float32), (0, 0), rad) / sw for j in range(2)], -1)
    return tot
def project(C, hit, q, qn, view, drawing, log=print, save=None):
    """C: texture (first three channels colour); q, qn: place and normal of every filled dot in sculpt space (z up, front -y); drawing: RGBA cut-out the sculpt was made from"""
    im, Z, on, (k, c, W, H) = view; D = np.asarray(drawing).astype(np.float32); al = D[..., 3] > 200; ys, xs = np.nonzero(al); yy, xx = np.nonzero(on); s = (ys.max() - ys.min()) / (yy.max() - yy.min()); ox, oy = (xs.min() + xs.max()) / 2 - s * (xx.min() + xx.max()) / 2, ys.min() - s * yy.min()
    mx, my = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); base = np.stack([mx * s + ox, my * s + oy], -1); Dc = D[..., :3] * (D[..., 3:] / 255); A = cv2.remap(Dc, base[..., 0].astype(np.float32), base[..., 1].astype(np.float32), cv2.INTER_AREA, borderValue=0); Am = cv2.remap((D[..., 3] / 255).astype(np.float32), base[..., 0].astype(np.float32), base[..., 1].astype(np.float32), cv2.INTER_LINEAR, borderValue=0)
    g = lambda x: cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY); bg = 128
    # match between the picture of the sculpt and the drawing: only edges and outlines vote, plain areas follow their surroundings
    a1, a2 = np.where(on[..., None], im, bg), np.where(Am[..., None] > .5, A, bg); f1 = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f1.setFinestScale(1); f1.setPatchSize(12); f1.setPatchStride(4); G1 = cv2.GaussianBlur(g(a1), (0, 0), 1.); edge = lambda x: np.sqrt(cv2.Sobel(x.astype(np.float32), cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(x.astype(np.float32), cv2.CV_32F, 0, 1) ** 2); e1 = edge(G1) + 2 * edge((on * 90).astype(np.uint8)); tot = np.zeros((H, W, 2), np.float32)
    for rad, lim in ((46, 26), (30, 16), (18, 9), (10, 6)):
        to = np.stack([mx, my], -1) + tot; wp = cv2.remap(a2.astype(np.float32), to[..., 0], to[..., 1], cv2.INTER_LINEAR, borderValue=(bg, bg, bg)); G2 = cv2.GaussianBlur(g(wp), (0, 0), 1.); fw = f1.calc(G1, G2, None); bw = f1.calc(G2, G1, None); back = cv2.remap(bw, mx + fw[..., 0], my + fw[..., 1], cv2.INTER_LINEAR); err = np.linalg.norm(fw + back, axis=-1); n_ = np.linalg.norm(fw, axis=-1)
        w = np.minimum(e1, 60) * np.exp(-(err / 1.6) ** 2) * (n_ < lim) * np.minimum(edge(G2), 60) / 60; sw = cv2.GaussianBlur(w.astype(np.float32), (0, 0), rad) + 1e-3; tot += np.stack([cv2.GaussianBlur((w * fw[..., j]).astype(np.float32), (0, 0), rad) / sw for j in range(2)], -1)
    to = np.stack([mx, my], -1) + tot; src = np.stack([to[..., 0] * s + ox, to[..., 1] * s + oy], -1).astype(np.float32); pic = cv2.remap(D[..., :3], src[..., 0], src[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); pa = cv2.remap((ndi.binary_erosion(al, iterations=2) * 255).astype(np.uint8), src[..., 0], src[..., 1], cv2.INTER_LINEAR) / 255.; dif = np.linalg.norm(cv2.GaussianBlur((lab(pic).reshape(H, W, 3) - lab(np.where(on[..., None], im, 0)).reshape(H, W, 3)).astype(np.float32), (0, 0), 4) * [.6, 1, 1], axis=-1); good = ndi.gaussian_filter(sm(42, 24, dif), 2); log(f"moved by up to {np.linalg.norm(tot[on], axis=-1).max():.1f} dots, fits on {100 * (good[on] > .5).mean():.0f}%")
    # palette: what every colour of the sculpt looks like in the drawing. It repaints the sides and the back as well
    use = on & (pa > .9) & (good > .5); Lp, Li = lab(pic).reshape(H, W, 3), lab(np.where(on[..., None], im, 0)).reshape(H, W, 3); inner = use & (ndi.distance_transform_edt(use) > 3); x, y = Li[inner], Lp[inner]; key = np.floor(x / [9, 9, 9]).astype(int); u, inv_, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv_ = inv_.ravel(); mx_ = np.stack([np.bincount(inv_, x[:, j]) for j in range(3)], 1) / cnt[:, None]; my_ = np.stack([np.bincount(inv_, y[:, j]) for j in range(3)], 1) / cnt[:, None]; keep = cnt > 25; mx_, my_, cnt = mx_[keep], my_[keep], cnt[keep]; tr = cKDTree(mx_)
    def repaint(rgb):
        L0 = lab(rgb); out = np.empty_like(L0)
        for i in range(0, len(L0), 400000): d_, j_ = tr.query(L0[i:i + 400000], k=min(8, len(mx_)), workers=-1); w_ = cnt[j_] ** .35 / (d_ + 4) ** 2.5; w_ /= w_.sum(1, keepdims=True); out[i:i + 400000] = L0[i:i + 400000] * .85 + ((my_ - .85 * mx_)[j_] * w_[..., None]).sum(1)
        return np.clip(cv2.cvtColor(out.reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_LAB2RGB).reshape(-1, 3) * 255, 0, 255)
    # studio light of the drawing goes out: slow changes of brightness follow the palette, a quarter of the shading stays
    goal = repaint(im[on]); T_ = np.zeros((H, W), np.float32); T_[on] = goal @ [.3, .59, .11]; Y = (pic @ np.array([.3, .59, .11])).astype(np.float32); acc = np.dstack([T_ * use, Y * use, use]).astype(np.float32); r = H * .013; q_ = cv2.GaussianBlur(acc, (0, 0), r) + .03 * cv2.GaussianBlur(acc, (0, 0), r * 4); rat = np.clip((q_[..., 0] + 3 * q_[..., 2] + 1e-6) / (q_[..., 1] + 3 * q_[..., 2] + 1e-6), .4, 2.4) ** .75; pic = np.clip(pic * rat[..., None], 0, 255)
    if save is not None: cv2.imwrite(save, np.concatenate([a1, a2, np.where(on[..., None], pic, bg), np.where(on[..., None], repaint(im.reshape(-1, 3)).reshape(H, W, 3), bg), np.repeat((good * pa * on)[..., None] * 255, 3, 2)], 1)[..., ::-1].astype(np.uint8))
    px, py = (q[:, 0] - c[0]) * k + W / 2 - .5, H / 2 - (q[:, 2] - c[2]) * k - .5; m = lambda x, o=1: ndi.map_coordinates(x, [py, px], order=o, mode='nearest'); Zf = np.where(on, np.nan_to_num(Z), 9.); near = q[:, 1] - m(Zf.astype(np.float32)) < .012; ed = ndi.distance_transform_edt(on & (pa > .9));
    # stay off depth jumps: an arm must not print on the belly
    zj = np.where(on, np.nan_to_num(Z), np.nanmax(Z) + .3); jump = (ndi.maximum_filter(zj, 5) - ndi.minimum_filter(zj, 5)) > .035; ej = ndi.distance_transform_edt(~jump); wt = near * m(good.astype(np.float32)) * sm(.3, .62, -qn[:, 1]) * sm(1.5, 5, m(ed.astype(np.float32))) * sm(.5, 3.5, m(ej.astype(np.float32))); n = np.stack([m(pic[..., j].astype(np.float32)) for j in range(3)], 1); o = C[hit]; o[:, :3] = repaint(o[:, :3]); o[:, :3] = o[:, :3] * (1 - wt[:, None]) + n * wt[:, None]; C[hit] = o; log(f"drawing laid over {100 * (wt > .5).mean():.0f}% of the surface"); return C, repaint
