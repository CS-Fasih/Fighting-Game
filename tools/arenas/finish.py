"""light map clean-up and export for the game: python finish.py alley"""
import sys, json, os, hashlib, numpy as np, time; sys.path.insert(0, "/work/t2")
import numba as nb; from bake import uvraster; from PIL import Image; import scipy.ndimage as ndi
B = "/work/ar/"; OUT = "/home/user/Fighting-Game/public/assets/"
@nb.njit(parallel=True, cache=True, fastmath=True)
def smooth(C, P, N, H, step, sp, sc):
    """edge aware blur: only mixes spots that are neighbours in the real place"""
    h, w, _ = C.shape; O = C.copy(); K = np.array([1., 4., 6., 4., 1.])
    for y in nb.prange(h):
        for x in range(w):
            if not H[y, x]: continue
            a0 = a1 = a2 = ws = 0.; l0 = (C[y, x, 0] + C[y, x, 1] + C[y, x, 2]) / 3
            for j in range(-2, 3):
                for i in range(-2, 3):
                    yy, xx = y + j * step, x + i * step
                    if yy < 0 or xx < 0 or yy >= h or xx >= w or not H[yy, xx]: continue
                    d = (P[y, x, 0] - P[yy, xx, 0]) ** 2 + (P[y, x, 1] - P[yy, xx, 1]) ** 2 + (P[y, x, 2] - P[yy, xx, 2]) ** 2; n = N[y, x, 0] * N[yy, xx, 0] + N[y, x, 1] * N[yy, xx, 1] + N[y, x, 2] * N[yy, xx, 2]
                    if n < .8: continue
                    l = (C[yy, xx, 0] + C[yy, xx, 1] + C[yy, xx, 2]) / 3; g = K[j + 2] * K[i + 2] * np.exp(-d / (sp * step) ** 2 - abs(l - l0) / (sc * (.03 + l0))); a0 += g * C[yy, xx, 0]; a1 += g * C[yy, xx, 1]; a2 += g * C[yy, xx, 2]; ws += g
            O[y, x, 0], O[y, x, 1], O[y, x, 2] = a0 / ws, a1 / ws, a2 / ws
    return O
def run(name):
    t = time.time(); z = np.load(B + f'out/{name}.npz'); J = json.load(open(B + f'out/{name}.json')); L = np.load(B + f'out/{name}_light.npy').astype(np.float32); S = L.shape[0]; v, f, uv2 = z['v'].astype(np.float32), z['f'], z['uv2'].copy(); lit = np.array([m in J['info'] and not J['info'][m]['emit'] for m in J['mats']])[z['mat']]
    fu = uv2.copy(); fu[:, 1] = 1 - fu[:, 1]; F = f[lit].astype(np.int32); T, Br = uvraster(fu, F, S); hit = T >= 0; k = np.maximum(T, 0); w = np.dstack([Br, 1 - Br.sum(2)]); P = sum(v[F[k, i]] * w[..., i:i + 1] for i in range(3)); fn = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-9; N = fn[k].astype(np.float32)
    has = L.sum(2) > 0; L = np.nan_to_num(np.clip(L, 0, 60)); hit2 = hit & has; px = np.median(np.linalg.norm(P[:, 1:] - P[:, :-1], axis=2)[hit[:, 1:] & hit[:, :-1]]); print('  texel', round(float(px), 4), 'm, filled', round(float(hit.mean()), 2))
    for s, c in ((1, 3.), (2, 2.), (4, 1.2)): L = smooth(L, P.astype(np.float32), N, hit2, s, float(px) * 2.2, c)
    i = ndi.distance_transform_edt(~hit2, return_distances=False, return_indices=True); L = L[i[0], i[1]]; scale = float(np.percentile(L[hit].max(1), 99.7)); E = np.clip(L / scale, 0, 1) ** (1 / 2.2); E += (np.random.rand(*E.shape) - .5) / 255; o = OUT + f'arenas/{name}/'; os.makedirs(o, exist_ok=True); os.makedirs(OUT + 'surfaces', exist_ok=True); Image.fromarray((np.clip(E, 0, 1) * 255 + .5).astype(np.uint8)).save(o + 'light.webp', quality=93, method=5)
    # light that falls on every spectator: read it from the floor around the feet
    from scipy.spatial import cKDTree
    fl_ = hit2 & (N[..., 1] > .8); pf, lf_ = P[fl_], L[fl_]; crowd = []; g_ = J['extra'].get('gain', 1.)
    for q in J['crowd']:
        k_ = np.abs(pf[:, 1] - q[1]) < .35; k_ &= (np.abs(pf[:, 0] - q[0]) < 1.1) & (np.abs(pf[:, 2] - q[2] - .5) < 1.1); c_ = np.median(lf_[k_], 0) if k_.sum() > 20 else np.median(lf_, 0); crowd.append([*q[:5], *[round(float(v_ * np.pi * g_), 3) for v_ in c_]])
    J['crowd'] = crowd
    blob, off, ms = [], 0, []; mats = {}
    def put(a): nonlocal off; b = a.tobytes(); b += b'\0' * (-len(b) % 4); blob.append(b); r = [off, int(a.size)]; off += len(b); return r
    for m in sorted(set(z['mat'].tolist())):
        n = J['mats'][m]; d = J['info'][n]; im = Image.open(d['file']); im = im if d['alpha'] else im.convert('RGB'); lim = 1024
        if max(im.size) > lim: im = im.resize((round(im.width * lim / max(im.size)), round(im.height * lim / max(im.size))), Image.LANCZOS)
        h = hashlib.md5(im.tobytes() + str(im.size).encode()).hexdigest()[:12] + '.webp'; p = OUT + 'surfaces/' + h
        if not os.path.exists(p): im.save(p, quality=88 if min(im.size) > 16 else 100, lossless=min(im.size) <= 16, method=5)
        mats[n] = dict(file=h, emit=d['emit'], alpha=d['alpha'], double=d['double'], w=im.width, h=im.height)
        for g in range(len(J['groups'])):
            k = (z['mat'] == m) & (z['grp'] == g)
            if not k.any(): continue
            ids, inv = np.unique(f[k], return_inverse=True); uu = z['uv'][ids].astype(np.float32).copy(); uu -= np.floor(uu.min(0)); uu[:, 1] = -uu[:, 1]      # pictures are stored top row first
            u2 = np.clip(np.stack([uv2[ids, 0], 1 - uv2[ids, 1]], 1) * 65535, 0, 65535).round().astype(np.uint16); ms.append(dict(mat=n, group=g, pos=put(v[ids]), uv=put(uu), uv2=put(u2), index=put(inv.astype(np.uint32).ravel())))
    fl = dict(J['floor']); 
    if fl.get('normal'): im = Image.open(B + f"tex/{fl['normal']}_normalgl.jpg").resize((512, 512), Image.LANCZOS); fl['normalFile'] = 'n_' + fl['normal'] + '.webp'; im.save(OUT + 'surfaces/' + fl['normalFile'], quality=90)
    open(o + 'mesh.bin', 'wb').write(b''.join(blob)); json.dump(dict(id=name, lightScale=round(scale * J['extra'].get('gain', 1.), 4), mats=mats, groups=J['groups'], meshes=ms, glows=J['glows'], cones=J['cones'], crowd=J['crowd'], sky=J['sky'], fog=J['fog'], floor=fl, extra=J['extra']), open(o + 'arena.json', 'w'), separators=(',', ':')); print(name, 'exported', len(ms), 'meshes', off // 1024, 'KB, light', os.path.getsize(o + 'light.webp') // 1024, 'KB', round(time.time() - t, 1), 's')
for a in sys.argv[1:]: run(a)
