"""Find calm pieces that loop: fighting stance, breathing, walking in guard."""
import numpy as np, glob, os, sys, re
D = os.path.dirname(os.path.abspath(__file__)) + "/"; sys.path.insert(0, D); from load import JI; from find import feats
from scipy.ndimage import gaussian_filter1d as gf
def loops(path, lo=50, hi=170, vmax=2.6, guard=True):
    f = feats(path); 
    if f is None: return []
    P, p, dt = f['P'], f['p'], f['dt']; n = len(p); rel = p - f['hip'][:, None] * [1, 0, 1]; ang = np.arctan2(f['fwd'][:, 0], f['fwd'][:, 2]); c, s = np.cos(-ang), np.sin(-ang)
    R = np.stack([rel[..., 0] * c[:, None] + rel[..., 2] * s[:, None], rel[..., 1], -rel[..., 0] * s[:, None] + rel[..., 2] * c[:, None]], -1)[:, [JI[k] for k in ('lhand', 'rhand', 'lradius', 'rradius', 'head', 'thorax', 'ltibia', 'rtibia', 'lfoot', 'rfoot', 'root')]]
    V = np.gradient(gf(R, 2, axis=0), dt, axis=0); hs = np.linalg.norm(V[:, :2], axis=-1).max(1); hh = (np.minimum(P('lhand')[:, 1], P('rhand')[:, 1]) - f['g']) / f['leg']; ok = (hs < vmax) & ((hh > 1.15) if guard else True); out = []
    a = 0
    while a < n - lo:
        if not ok[a]: a += 1; continue
        b = a
        while b < n - 1 and ok[b]: b += 1
        if b - a >= lo:
            best = None
            for i in range(a, b - lo, 4):
                j = np.arange(i + lo, min(b, i + hi), 2)
                if not len(j): continue
                e = np.linalg.norm(R[j] - R[i], axis=-1).max(1) + .06 * np.linalg.norm(V[j] - V[i], axis=-1).max(1); k = int(np.argmin(e)); sc = e[k]
                if best is None or sc < best[0]: best = (float(sc), i, int(j[k]))
            if best: mv = f['hip'][best[2]] - f['hip'][best[1]]; amp = float((R[best[1]:best[2], 10, 1].max() - R[best[1]:best[2], 10, 1].min())); w = float(np.linalg.norm((P('lfoot') - P('rfoot'))[best[1]:best[2], ::2], axis=1).mean() / f['leg']); out.append((round(best[0], 3), os.path.basename(path)[:-4], best[1], best[2], 'move %.2f' % np.linalg.norm(mv[::2]), 'bob %.3f' % amp, 'width %.2f' % w, 'hip %.2f' % float(((f['hip'][best[1]:best[2], 1] - f['g']) / f['leg']).mean())))
        a = b + 1
    return out
if __name__ == '__main__':
    pat = re.compile(sys.argv[1]); g = sys.argv[2] == '1'; R = []
    for p in sorted(glob.glob(D + 'npz/*.npz')):
        if pat.search(os.path.basename(p)): R += loops(p, guard=g)
    R.sort(); [print(*r) for r in R[:int(sys.argv[3])]]
