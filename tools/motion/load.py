"""Read the motion capture skeletons: local rotations, joint positions."""
import json, struct, glob, os, sys, numpy as np
D = os.path.dirname(os.path.abspath(__file__)) + "/"
J = ['root','lhipjoint','lfemur','ltibia','lfoot','ltoes','ltoes_end','rhipjoint','rfemur','rtibia','rfoot','rtoes','rtoes_end','lowerback','upperback','thorax','lowerneck','upperneck','head','head_end','lclavicle','lhumerus','lradius','lwrist','lhand','lfingers','lfingers_end','lthumb','lthumb_end','rclavicle','rhumerus','rradius','rwrist','rhand','rfingers','rfingers_end','rthumb','rthumb_end']
JI = {n: i for i, n in enumerate(J)}
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qrot(q, v):
    t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20+n]); bin_ = b[20+n+8:]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; dt = {5126:np.float32,5123:np.uint16,5122:np.int16,5120:np.int8}[a['componentType']]
        o = v.get('byteOffset',0)+a.get('byteOffset',0); st = v.get('byteStride', 0); 
        r = np.frombuffer(bin_, dt, a['count']*k, o).reshape(-1, k) if not st or st == k*np.dtype(dt).itemsize else np.stack([np.frombuffer(bin_, dt, k, o+j*st) for j in range(a['count'])])
        return r.astype(np.float32) / (32767. if a.get('normalized') and dt==np.int16 else 1.)
    nodes = g['nodes']; par = [-1]*len(nodes)
    for i, nd in enumerate(nodes):
        for c in nd.get('children', []): par[c] = i
    off = np.array([nd.get('translation', [0,0,0]) for nd in nodes], np.float32); an = g['animations'][0]
    T = max(g['accessors'][s['input']]['count'] for s in an['samplers']); times = None
    for s in an['samplers']:
        if g['accessors'][s['input']]['count'] == T: times = acc(s['input'])[:,0]; break
    N = len(times); q = np.zeros((N, len(nodes), 4), np.float32); q[..., 3] = 1; pos = np.repeat(off[None], N, 0)
    for i, nd in enumerate(nodes):
        if 'rotation' in nd: q[:, i] = nd['rotation']
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; t = acc(s['input'])[:,0]; v = acc(s['output']); i = c['target']['node']
        if len(t) != N or not np.allclose(t, times): 
            k = np.clip(np.searchsorted(t, times), 1, len(t)-1) if len(t) > 1 else None
            if k is None: v = np.repeat(v[:1], N, 0)
            else:
                w = np.clip((times - t[k-1]) / np.maximum(t[k]-t[k-1], 1e-6), 0, 1)[:,None]; a, b2 = v[k-1], v[k]
                if v.shape[1] == 4: b2 = np.where((a*b2).sum(1, keepdims=True) < 0, -b2, b2)
                v = a*(1-w)+b2*w
        if c['target']['path'] == 'rotation': q[:, i] = v / np.linalg.norm(v, axis=1, keepdims=True)
        elif c['target']['path'] == 'translation': pos[:, i] = v
    gq = np.zeros_like(q); gp = np.zeros_like(pos)
    for i in range(len(nodes)):
        if par[i] < 0: gq[:, i] = q[:, i]; gp[:, i] = pos[:, i]
        else: gq[:, i] = qmul(gq[:, par[i]], q[:, i]); gp[:, i] = gp[:, par[i]] + qrot(gq[:, par[i]], pos[:, i])
    return [nd['name'] for nd in nodes], times, gq, gp, off
if __name__ == '__main__':
    os.makedirs(D+'npz', exist_ok=True); fs = sorted(glob.glob(D+'skel/*.glb')); part, of = int(sys.argv[1]), int(sys.argv[2]); bad = 0
    for p in fs[part::of]:
        o = D+'npz/'+os.path.basename(p)[:-4]+'.npz'
        if os.path.exists(o): continue
        try:
            nm, t, gq, gp, off = read(p); assert nm == J, nm; np.savez(o, q=gq.astype(np.float32), p=gp.astype(np.float32), off=off, dt=float(np.median(np.diff(t))) if len(t) > 1 else 1/60)
        except Exception as e: bad += 1; print(os.path.basename(p), repr(e)[:120])
    print('ok', len(os.listdir(D+'npz')), 'bad', bad)
