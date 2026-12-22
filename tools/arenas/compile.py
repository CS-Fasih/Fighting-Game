"""python compile.py alley : arena description -> one mesh with light map coordinates, ready for Blender"""
import sys, importlib, json, os, time, numpy as np, xatlas
B = "/work/ar/"; sys.path.insert(0, B); sys.path.insert(0, B + "arenas")
from kit import *
def surface(m, size=1024):
    """picture of one material: photo or drawn sign, tinted, with a hand-painted touch"""
    import cv2
    if m['img']: return Image.open(m['img']).convert('RGBA' if m['alpha'] else 'RGB')
    if not m['tex']: return Image.new('RGB', (8, 8), m['tint'])
    p = TEX + m['tex'] + '_color.jpg'; k = ('%s_%s_%s_%s_%d' % (m['tex'], m['tint'].strip('#'), m['mix'], m['bright'], size)); c = B + 'img/s_' + k + '.png'; os.makedirs(B + 'img', exist_ok=True)
    if os.path.exists(c): return Image.open(c)
    im = cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB); im = cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA); pad = 24; w = cv2.copyMakeBorder(im, pad, pad, pad, pad, cv2.BORDER_WRAP); w = cv2.edgePreservingFilter(w, flags=1, sigma_s=9, sigma_r=.22)[pad:-pad, pad:-pad]; x = w.astype(np.float32) / 255
    g = x.mean((0, 1), keepdims=True); x = np.clip(g + (x - g) * 1.18, 0, 1); t = np.array(hexc(m['tint'])) / 255.; l = x.mean(2, keepdims=True); x = np.clip((x * (1 - (1 - t) * m['mix'])) * m['bright'], 0, 1); y = Image.fromarray((x * 255).astype(np.uint8)); y.save(c); return y
def run(name):
    t0 = time.time(); K = importlib.import_module(name).build(); V, F, U, MI, GI, W = [], [], [], [], [], []; mats = list(K.mats); used = []; grs = [None, *K.groups]; o = 0
    for (g, m), L in K.parts.items():
        for v, f, uv, w in L: V.append(v); F.append(f + o); U.append(uv); o += len(v); MI.append(np.full(len(f), mats.index(m))); GI.append(np.full(len(f), grs.index(g))); W.append(np.full(len(v), w))
    for p in K.props:
        z = np.load(B + f"props/{p['id']}.npz"); v = z['v'] * ((p['h'] / z['v'][:, 1].max()) if p['h'] else 1); n = 'prop_' + p['id']
        if n not in K.mats: K.mats[n] = dict(tex=None, tint='#ffffff', size=1, emit=0., rough=.7, metal=0., alpha=0, img=B + f"props/{p['id']}.png", mix=1, bright=1, double=False, shine=0.); mats.append(n)
        V.append(v @ np.array(p['R']).T + p['t']); F.append(z['f'] + o); U.append(z['uv']); o += len(v); MI.append(np.full(len(z['f']), mats.index(n))); GI.append(np.full(len(z['f']), grs.index(p['group']))); W.append(np.full(len(v), .55))
    V, F, U, MI, GI, W = map(np.concatenate, (V, F, U, MI, GI, W)); print(name, 'points', len(V), 'triangles', len(F), 'materials', len(set(MI)))
    lit = np.array([not K.mats[m]['emit'] for m in mats])[MI]; L = F[lit]; ids, inv = np.unique(L, return_inverse=True); P = V[ids].copy(); f = inv.reshape(-1, 3); P *= W[ids][:, None]; n = np.zeros_like(P); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); [np.add.at(n, f[:, i], fn) for i in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    at = xatlas.Atlas(); at.add_mesh(P.astype(np.float32), f.astype(np.uint32), n.astype(np.float32)); c = xatlas.ChartOptions(); c.max_iterations = 1; c.max_cost = 4; c.normal_deviation_weight = 2.; q = xatlas.PackOptions(); q.resolution = 2048; q.padding = 3; q.bilinear = True; q.rotate_charts = True; at.generate(c, q); m, i, uv2 = at[0]; print('  light map', at.width, at.height, 'pieces', at.chart_count, 'use', round(float(np.atleast_1d(at.utilization)[0]), 2), round(time.time() - t0, 1), 's')
    # rebuild: every lit corner gets its own light map spot
    src = ids[m]; vv = np.concatenate([V[src], V]); uu = np.concatenate([U[src], U]); u2 = np.concatenate([uv2, np.zeros((len(V), 2), np.float32)]); ff = np.zeros_like(F); ff[lit] = i; ff[~lit] = F[~lit] + len(src); keep, inv = np.unique(ff, return_inverse=True); ff = inv.reshape(-1, 3)
    np.savez(B + f'out/{name}.npz', v=vv[keep], uv=uu[keep], uv2=u2[keep], f=ff, mat=MI, grp=GI); used = sorted(set(MI.tolist())); os.makedirs(B + f'img/{name}', exist_ok=True); info = {}
    for k in used: mm = dict(K.mats[mats[k]]); s = surface(mm); p = B + f'img/{name}/{mats[k]}.png'; s.save(p); mm['file'] = p; info[mats[k]] = mm
    json.dump(dict(mats=mats, info=info, groups=[None, *[dict(name=g, **a) for g, a in K.groups.items()]], lights=K.lights, glows=K.glows, cones=K.cones, crowd=K.crowd, sky=K.sky, fog=K.fog, floor=K.floor, extra=K.extra), open(B + f'out/{name}.json', 'w')); print('  ready', round(time.time() - t0, 1), 's')
os.makedirs(B + 'out', exist_ok=True)
for a in sys.argv[1:]: run(a)
