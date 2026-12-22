"""python look.py out.jpg n S per 'clip:a:b[:ang]' ... : strips of whole pieces, seen from the side"""
import sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from strip import draw; from build import full, direction
out, n, S, per = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]); rows = []
for s in sys.argv[5:]:
    q = s.split(':'); c = full(q[0]); T = len(np.load(f"{__file__.rsplit('/', 1)[0]}/npz/{c}.npz")['p']); a = int(q[1]) if len(q) > 1 and q[1] else 0; b = int(q[2]) if len(q) > 2 and q[2] else T - 1; fw = direction(c, a, float(q[3])) if len(q) > 3 else None; rows.append((c, a, b, fw, q[0]))
draw(rows, out, n=n, S=S, per=per)
