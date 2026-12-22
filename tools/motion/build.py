"""Pick list → public/assets/motions.bin + motions.json"""
import numpy as np, json, os, sys
D = os.path.dirname(os.path.abspath(__file__)) + "/"; sys.path.insert(0, D); from load import JI; from convert import piece, BONES
OUT = "/home/user/Fighting-Game/public/assets/motions"
TIP = dict(LH='lhand', RH='rhand', LF='lfoot', RF='rfoot'); ROOT = dict(LH='lhumerus', RH='rhumerus', LF='lfemur', RF='rfemur')
def full(c):
    import glob; m = glob.glob(D + f'npz/{c}-*.npz'); assert len(m) == 1, (c, m); return os.path.basename(m[0])[:-4]
def direction(c, k, limb):
    p = np.load(f'{D}npz/{c}.npz')['p']
    if isinstance(limb, (int, float)):       # angle in degrees relative to where the hips point at frame k
        s = p[k, JI['lfemur']] - p[k, JI['rfemur']]; s[1] = 0; f = np.cross(s, [0, 1, 0]); a = np.radians(limb); return np.array([f[0] * np.cos(a) + f[2] * np.sin(a), 0, -f[0] * np.sin(a) + f[2] * np.cos(a)])
    if isinstance(limb, tuple): v = p[limb[1], JI['root']] - p[limb[0], JI['root']]; return v * (limb[2] if len(limb) > 2 else 1)      # way travelled
    if limb == 'feet': v = p[k, JI['lfoot']] - p[k, JI['rfoot']]; return v
    if limb == 'chest': s = p[k, JI['lhumerus']] - p[k, JI['rhumerus']]; s[1] = 0; return np.cross(s, [0, 1, 0])
    return p[k, JI[TIP[limb]]] - p[k, JI[ROOT[limb]]]
def build(table):
    blob, meta, off = [], {}, 0
    for name, r in table.items():
        c, a, h, b, limb = r[:5]; o = r[5] if len(r) > 5 else {}; c = full(c); m = piece(c, a, b, direction(c, h, limb), mirror=o.get('mirror', False), base=o.get('base', 'line')); q, hip, foot, grip = m['q'], m['hip'], m['foot'], m['grip']
        if o.get('loop'):                    # close the loop: hand the last frames over to the first ones
            n, k = len(q), min(len(q) // 3, 14); w = (np.arange(k) + 1) / (k + 1)
            for i in range(k):
                j = n - k + i; ww = w[i] * w[i] * (3 - 2 * w[i]); pre = piece(c, a - k + i, a - k + i + 1, direction(c, h, limb), mirror=o.get('mirror', False), base=o.get('base', 'line')) if a - k >= 0 else None
                t = pre['q'][0] if pre else q[0]; t = t * np.sign((t * q[j]).sum(1, keepdims=True) + 1e-9); q[j] = q[j] * (1 - ww) + t * ww; q[j] /= np.linalg.norm(q[j], axis=1, keepdims=True); hip[j] = hip[j] * (1 - ww) + hip[0] * ww; foot[j] = foot[j] * (1 - ww) + foot[0] * ww
        arr = np.concatenate([q.reshape(len(q), -1) * 32767, hip * 4096, foot * 4096, grip * 32767], 1); arr = np.clip(np.round(arr), -32767, 32767).astype(np.int16); s = o.get('step', 1); arr = arr[::s]
        blob.append(arr.tobytes()); meta[name] = dict(o=off, n=len(arr), fps=60 // s, hit=round((h - a) / s, 2), **({'loop': 1} if o.get('loop') else {})); off += arr.size
    open(OUT + '.bin', 'wb').write(b''.join(blob)); json.dump(meta, open(OUT + '.json', 'w'), separators=(',', ':')); print(len(meta), 'clips', os.path.getsize(OUT + '.bin') // 1024, 'KB')
if __name__ == '__main__':
    T = {}
    exec(open(D + 'table.py').read()); build(T)
