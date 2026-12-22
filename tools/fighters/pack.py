"""Write one fighter for the game: python pack.py id body_dir [head_dir]"""
import sys, json, os, numpy as np; from PIL import Image
OUT = "/home/user/Fighting-Game/public/assets/models/"
def fewer(v, n, f, share, lock=None):
    """index of a lighter version that uses the same points; seams stay closed"""
    import ctypes as ct; from meshoptimizer._loader import lib
    g = lib.meshopt_simplifyWithAttributes; pf, pu, pb, z_ = ct.POINTER(ct.c_float), ct.POINTER(ct.c_uint), ct.POINTER(ct.c_ubyte), ct.c_size_t; g.restype = z_; g.argtypes = [pu, pu, z_, pf, z_, z_, pf, z_, pf, z_, pb, z_, ct.c_float, ct.c_uint, pf]
    idx = np.ascontiguousarray(f.astype(np.uint32).ravel()); dst = np.zeros_like(idx); vv = np.ascontiguousarray(v.astype(np.float32)); nn = np.ascontiguousarray(n.astype(np.float32)); aw = np.full(3, .3, np.float32); e = ct.c_float(0)
    k = g(dst.ctypes.data_as(pu), idx.ctypes.data_as(pu), len(idx), vv.ctypes.data_as(pf), len(vv), 12, nn.ctypes.data_as(pf), 12, aw.ctypes.data_as(pf), 3, None if lock is None else np.ascontiguousarray(lock.astype(np.uint8)).ctypes.data_as(pb), int(len(f) * share) * 3, 1., 0, ct.byref(e)); return dst[:k].copy()
def part(z, sk, name, blob, off, keep=None, moved=None):
    v, n, uv, f = (z["v"] if moved is None else moved).astype(np.float32), z["n"], z["uv"], z["f"]; lay = {}; j, w = sk["j"], sk["w"]; M = {k[2:]: z[k] for k in z.files if k.startswith('m_')}
    if keep is not None: f = f[keep]; u, i = np.unique(f, return_inverse=True); f = i.reshape(-1, 3); v, n, uv, j, w = v[u], n[u], uv[u], j[u], w[u]; M = {k: m[u] for k, m in M.items()}
    def put(k, a, t, size):
        nonlocal off
        b = a.tobytes(); b += b"\0" * (-len(b) % 4); lay[k] = dict(o=off, n=int(a.size), t=t, s=size); blob.append(b); off += len(b)
    put("position", v, "f32", 3); put("normal", np.concatenate([np.clip(n * 127, -127, 127).round(), np.zeros((len(n), 1))], 1).astype(np.int8), "i8", 4); put("uv", np.clip(uv * 65535, 0, 65535).round().astype(np.uint16), "u16", 2)
    q = np.floor(w * 255).astype(int); q[np.arange(len(q)), w.argmax(1)] += 255 - q.sum(1); put("skinIndex", j.astype(np.uint8), "u8", 4); put("skinWeight", q.astype(np.uint8), "u8", 4); put("index", f.astype(np.uint32).ravel(), "u32", 1)
    if len(f) > 9000: lk = None if not M else np.max([np.linalg.norm(m, axis=1) for m in M.values()], 0) > .0006; put("lod", fewer(v, n, f, .36 if lk is None else .5, lk), "u32", 1)
    for k, m in M.items(): put('m_' + k, np.clip(m * 200000, -32767, 32767).round().astype(np.int16), 'i16', 3)
    r = dict(name=name, layout=lay, verts=len(v), tris=len(f), light=lay['lod']['n'] // 3 if 'lod' in lay else len(f))
    if M: r['morphs'] = list(M)
    return r, off
if __name__ == "__main__":
    i, dirs = sys.argv[1], sys.argv[2:]; o = OUT + i; os.makedirs(o, exist_ok=True); blob, off, parts = [], 0, []; g = json.load(open(dirs[0] + "/game.json")); b = json.load(open(dirs[0] + "/bones.json")); keep = np.load(dirs[0] + '/keep.npy') if len(dirs) > 1 else None
    for k, d in enumerate(dirs):
        nm = "body" if k == 0 else "head"; p, off = part(np.load(d + "/game.npz"), np.load(d + "/skin.npz"), nm, blob, off, keep if k == 0 else None, np.load(d + '/push.npy') if k == 0 and len(dirs) > 1 and os.path.exists(d + '/push.npy') else None); parts.append(p)
        Image.open(d + "/color.png").save(f"{o}/{nm}_c.webp", quality=90, method=5)
        if i.startswith('fan'): continue
        Image.open(d + "/normal.png").save(f"{o}/{nm}_n.webp", quality=92, method=5)
        m = Image.open(d + "/mra.png"); (m.resize((m.width // 2, m.height // 2), Image.BOX)).save(f"{o}/{nm}_m.webp", quality=88, method=5)
    meta = dict(id=i, height=g["height"], parts=parts, joints=b)
    if i.startswith('fan'): meta['plain'] = True
    if len(dirs) > 1 and os.path.exists(dirs[1] + '/face.json'): meta['face'] = json.load(open(dirs[1] + '/face.json'))
    if len(dirs) > 1 and os.path.exists(dirs[1] + '/extra.json'):
        x_ = json.load(open(dirs[1] + '/extra.json'))
        if x_: meta['extra'] = x_
    open(o + "/mesh.bin", "wb").write(b"".join(blob)); json.dump(meta, open(o + "/meta.json", "w")); print({f: os.path.getsize(o + "/" + f) // 1024 for f in sorted(os.listdir(o))})
    if not i.startswith('fan'): sys.stdout.flush(); os.system(f'{sys.executable} t2/tint.py {i}')
