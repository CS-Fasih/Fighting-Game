"""Presses things that stick out behind the elbows into the arm and paints them like the skin around them.  python lumps.py DIR [side ...]"""
import sys, json, numpy as np, cv2, os, shutil
from scipy.spatial import cKDTree
D = sys.argv[1]; z = dict(np.load(D + '/game.npz')); J = json.load(open(D + '/bones.json')); v, wv, wf, f, src, uv = z['v'], z['wv'].copy(), z['wf'], z['f'], z['src'], z['uv']
for n in ('game.npz', 'color.png', 'normal.png', 'mra.png'):
    if not os.path.exists(f'{D}/{n}.before'): shutil.copy(f'{D}/{n}', f'{D}/{n}.before')
col, nor, mra = (cv2.imread(f'{D}/{n}.png') for n in ('color', 'normal', 'mra')); T = col.shape[0]; bad_all = np.zeros(len(wv), bool); RN = np.zeros_like(wv)
for sd in sys.argv[2:] or 'LR':
    a, e, h = (np.array(J[k + sd], float) for k in ('arm', 'fore', 'hand')); u, w = (e - a) / np.linalg.norm(e - a), (h - e) / np.linalg.norm(h - e); near = np.nonzero(np.linalg.norm(wv - e, axis=1) < .15)[0]; P = wv[near]
    # along the bent arm: distance from the axis and position on it, 0 at the elbow
    tu, tw = (P - e) @ u, (P - e) @ w; du = np.linalg.norm(P - e - np.minimum(tu, 0)[:, None] * u, axis=1); dw = np.linalg.norm(P - e - np.maximum(tw, 0)[:, None] * w, axis=1); up = du < dw; s = np.where(up, np.minimum(tu, 0), np.maximum(tw, 0)); C = e + np.where(up[:, None], np.minimum(tu, 0)[:, None] * u, np.maximum(tw, 0)[:, None] * w); r = P - C; d = np.linalg.norm(r, axis=1); front = r[:, 2] > -.2 * d
    lim = np.array([np.median(d[front & (np.abs(s - q) < .018)]) if (front & (np.abs(s - q) < .018)).sum() > 5 else np.median(d[front]) for q in s]); bad = (d > lim * 1.22) & ~front & (np.abs(s) < .1)
    if bad.sum() < 6: print(sd, 'nothing sticks out'); continue
    # with their closest neighbours, so that the seam goes in too
    G = cKDTree(P); bad |= np.array([bad[q].mean() > .34 for q in G.query_ball_point(P, .012)]) & ~front; k = near[bad]; bad_all[k] = True; wv[k] = C[bad] + r[bad] / d[bad][:, None] * (lim[bad] * .985)[:, None]; RN[k] = r[bad] / d[bad][:, None]; print(sd, 'pressed in', int(bad.sum()), 'points, deepest', round(float((d[bad] - lim[bad]).max() * 100), 1), 'cm')
v2 = wv[src]; hit = bad_all[src]; F = np.nonzero(hit[f].any(1))[0]; z['v'] = v2.astype(v.dtype); z['wv'] = wv.astype(z['wv'].dtype)
# new normals for everything that moved
fn = np.cross(wv[wf[:, 1]] - wv[wf[:, 0]], wv[wf[:, 2]] - wv[wf[:, 0]]); N = np.zeros_like(wv); [np.add.at(N, wf[:, k], fn) for k in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); m = np.zeros(len(wv), bool); m[wf[bad_all[wf].any(1)].ravel()] = True; N[bad_all] = RN[bad_all]; z['n'] = z['n'].copy(); z['n'][m[src]] = N[src][m[src]]
# paint: every texel of the moved faces takes the colour of the closest untouched skin
mask = np.zeros((T, T), np.uint8); [cv2.fillConvexPoly(mask, np.round(np.stack([uv[t, 0], (1 - uv[t, 1]) if False else uv[t, 1]], 1) * T).astype(np.int32), 255) for t in f[F]]; ok = np.nonzero(~m[src])[0]; tr = cKDTree(v2[ok]); tx = np.clip((uv * T).astype(int), 0, T - 1); near_col = cv2.GaussianBlur(col, (0, 0), 4)
for t in f[F]:
    c = v2[t].mean(0); q = ok[tr.query(c, 40)[1]]; q = q[(z['n'][q] @ z['n'][t].mean(0)) > .2] if ((z['n'][q] @ z['n'][t].mean(0)) > .2).any() else q; tone = np.median(near_col[tx[q, 1], tx[q, 0]], 0); p = np.round(uv[t] * T).astype(np.int32); cv2.fillConvexPoly(col, p, tone.tolist()); cv2.polylines(col, [p], True, tone.tolist(), 2); cv2.fillConvexPoly(nor, p, (255, 128, 128)); mm = np.median(mra[tx[q, 1] * mra.shape[0] // T, tx[q, 0] * mra.shape[1] // T], 0); cv2.fillConvexPoly(mra, np.round(uv[t] * mra.shape[0]).astype(np.int32), mm.tolist())
soft = cv2.GaussianBlur(col, (0, 0), 5); k = cv2.dilate(mask, np.ones((5, 5), np.uint8)) > 0; col[k] = soft[k]; [cv2.imwrite(f'{D}/{n}.png', q) for n, q in (('color', col), ('normal', nor), ('mra', mra))]; np.savez(D + '/game.npz', **z); print('faces repainted', len(F))
