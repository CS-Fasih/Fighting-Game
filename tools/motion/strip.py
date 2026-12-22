"""Draw stick figures of chosen moments: rows of (clip, frames) seen from the side the punch travels along."""
import numpy as np, sys, json, os
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)) + "/"; sys.path.insert(0, D); from load import JI
B = [('root','lowerback'),('lowerback','thorax'),('thorax','head_end'),('thorax','lhumerus'),('lhumerus','lradius'),('lradius','lhand'),('thorax','rhumerus'),('rhumerus','rradius'),('rradius','rhand'),('root','lfemur'),('lfemur','ltibia'),('ltibia','lfoot'),('lfoot','ltoes_end'),('root','rfemur'),('rfemur','rtibia'),('rtibia','rfoot'),('rfoot','rtoes_end')]
def draw(rows, out, n=9, S=150, per=1):
    """rows: list of (clip, start, end, forward vector or None, label)"""
    W = n * S + 120; cells = []; 
    im = Image.new('RGB', (W * per, S * ((len(rows) + per - 1) // per)), (24, 26, 34)); d = ImageDraw.Draw(im)
    for r, (c, a, b, fw, lab) in enumerate(rows):
        p = np.load(f'{D}npz/{c}.npz')['p']; ox, oy = (r % per) * W, (r // per) * S; a, b = max(0, a), min(len(p) - 1, b)
        fr = np.linspace(a, b, n).round().astype(int)
        if fw is None:
            m = (a + b) // 2; s = p[m, JI['lfemur']] - p[m, JI['rfemur']]; s[1] = 0; s /= np.linalg.norm(s); fw = np.cross(s, [0, 1, 0])
        fw = np.array(fw, float); fw[1] = 0; fw /= np.linalg.norm(fw); g = p[a:b + 1, :, 1].min(); d.text((ox + 4, oy + 4), lab, fill=(255, 220, 120)); d.text((ox + 4, oy + 20), f'{c[:18]}', fill=(150, 160, 180)); d.text((ox + 4, oy + 34), f'{a}-{b}', fill=(150, 160, 180))
        x0 = p[fr[0], 0] @ fw
        for i, k in enumerate(fr):
            q = p[k]; X = (q @ fw - q[0] @ fw) * S / 2.3 + ox + 110 + S * (i + .5); Y = oy + S - 8 - (q[:, 1] - g) * S / 2.15
            for u, v in B:
                col = (255, 140, 60) if u[0] == 'r' and u != 'root' or v[0] == 'r' and v != 'root' else (90, 200, 255) if u[0] == 'l' and u != 'lowerback' or v[0] == 'l' and v != 'lowerback' else (230, 230, 235)
                d.line([X[JI[u]], Y[JI[u]], X[JI[v]], Y[JI[v]]], fill=col, width=3)
    im.save(out, quality=88); print(im.size)
if __name__ == '__main__':
    R = json.load(open(D + 'strikes.json')); sel = eval(sys.argv[1]); L = [r for r in R if sel(r)]; key = eval(sys.argv[2]); L.sort(key=key); L = L[:int(sys.argv[3])]; print(len(L))
    rows = []
    for i, r in enumerate(L):
        r.update(s=int(r['s']), k=int(r['k']), e=int(r['e']))
        p = np.load(f"{D}npz/{r['c']}.npz")['p']; root = 'lhumerus' if r['limb'] == 'LH' else 'rhumerus' if r['limb'] == 'RH' else 'lfemur' if r['limb'] == 'LF' else 'rfemur'; tip = {'LH': 'lhand', 'RH': 'rhand', 'LF': 'lfoot', 'RF': 'rfoot'}[r['limb']]; v = p[r['e'], JI[tip]] - p[r['e'], JI[root]]
        rows.append((r['c'], r['e'] - 26, r['e'] + 18, v, f"{i} {r['limb']} v{r['speed']} h{r['h']} t{r['turn']}"))
    draw(rows, sys.argv[4], n=9, S=int(sys.argv[5]) if len(sys.argv) > 5 else 120, per=2)
