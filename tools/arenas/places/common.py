"""Materials and set pieces that several arenas share."""
from kit import *
def basics(K):
    m = K.mat
    m('dark', 'Metal046B', '#4a4a55', 1.5, rough=.5, metal=.6); m('frame', 'PaintedMetal012', '#3a3f4a', 2, mix=1); m('steel', 'Metal032', '#9aa2ad', 1.5, rough=.35, metal=.8); m('acwhite', 'PaintedPlaster017', '#d8dbd6', 2)
    m('wood', 'Wood066', '#ffffff', 1.6); m('woodl', 'WoodFloor040', '#ffffff', 1.6); m('woodd', 'Planks037A', '#ffffff', 2.4); m('plank', 'Planks021', '#e2b98a', 1.8); m('crate', 'Planks021', '#c99a62', 1.2); m('carton', 'Cardboard004', '#ffffff', 1.2); m('tape', None, '#d8c79a')
    m('concrete', 'Concrete034', '#a9a9b2', 3); m('concreted', 'Concrete031', '#8a8a96', 3); m('rubber', 'Rubber004', '#555560', 1); m('black', None, '#14121c'); m('white', None, '#eceae4'); m('red', None, '#c4231f'); m('gold', 'Metal048A', '#e8b64a', 1, metal=1, rough=.3); m('rust', 'Rust009', '#ffffff', 2)
    m('bulbw', None, '#ffe2ae', emit=7.); m('bulbc', None, '#d9f1ff', emit=6.); m('glassw', None, '#ffcf8a', emit=1.5); m('glassc', None, '#8fd6ff', emit=1.1); m('glassd', None, '#1b2436')
def rooms(K, name='rooms', warm=('#ffb765', '#ffd9a0', '#ff9d57'), cool=('#7fc7ff', '#9ab4ff'), dark='#141a2a', cols=4, rows=4, lit=.55, seed=3, emit=1.3):
    """pictures of windows with rooms behind them; returns list of material names"""
    r = random.Random(seed); out = []
    for i in range(cols * rows):
        W, H = 128, 160; on = r.random() < lit; c = r.choice(warm if r.random() < .75 else cool); im = Image.new('RGB', (W, H), c if on else dark); d = ImageDraw.Draw(im)
        if on:
            for y in range(H): k = .55 + .45 * (1 - y / H); d.line([(0, y), (W, y)], fill=tuple(int(q * k) for q in hexc(c)))
            t = r.randrange(5)
            if t == 0: d.rectangle([0, 0, W * .22, H], fill=tuple(int(q * .7) for q in hexc(c))); d.rectangle([W * .78, 0, W, H], fill=tuple(int(q * .7) for q in hexc(c)))
            if t == 1: [d.rectangle([0, y, W, y + 5], fill=tuple(int(q * .62) for q in hexc(c))) for y in range(0, int(H * r.uniform(.4, .9)), 11)]
            if t == 2: d.ellipse([W * .4, H * .25, W * .62, H * .42], fill='#2a1d1a'); d.rounded_rectangle([W * .3, H * .42, W * .72, H], 18, fill='#2a1d1a')
            if t == 3: d.rectangle([W * .55, H * .62, W * .9, H * .66], fill='#3a2820'); [d.rectangle([W * (.57 + k * .06), H * (.5 + .03 * (k % 3)), W * (.61 + k * .06), H * .62], fill=r.choice(['#7a3b2a', '#2f5a6a', '#4a6a3a', '#8a6a2a'])) for k in range(5)]
            if t == 4: d.polygon([(W * .3, 0), (W * .7, 0), (W * .5, H * .16)], fill='#fff1c9')
        else: d.polygon([(0, H * .2), (W * .7, 0), (W, 0), (0, H * .55)], fill='#222b44')
        out.append(K.picture(f'{name}{i}', im.filter(ImageFilter.GaussianBlur(1)), emit=emit if on else .35))
    return out
def tower(K, x, z, w, d, h, tex=1, y=0, lit=1.6, tint=.32):
    """far building with lit windows"""
    n = f'tower{tex}'
    if n not in K.mats:
        i = '021 022 023 024 025'.split()[tex % 5]; c = Image.open(TEX + f'Facade{i}A_color.jpg').convert('RGB').resize((1024, 1024)); e = Image.open(TEX + f'Facade{i}A_emission.jpg').convert('RGB').resize((1024, 1024)); a = np.asarray(c).astype(float) / 255 * tint * np.array([.75, .85, 1.35]); b = np.asarray(e).astype(float) / 255; b = np.clip(b / max(.05, np.percentile(b, 99.5)), 0, 1); r = np.random.RandomState(tex); g = np.kron(r.rand(24, 24), np.ones((43, 43)))[:1024, :1024, None]; g = np.pad(g, ((0, 1024 - g.shape[0]), (0, 1024 - g.shape[1]), (0, 0)), mode='edge'); col = np.where(g < .5, np.array([1., .72, .38]), np.where(g < .75, np.array([.55, .8, 1.]), np.array([1., .5, .66]))); K.picture(n, Image.fromarray((np.clip(a + b * col * (g > .12) * lit, 0, 1) * 255).astype(np.uint8)), emit=1.); K.mats[n]['size'] = 14.
    K.box(n, w, h, d, x, y, z, skip='kb')
def lantern(K, x, y, z, r=.24, h=.42, color='#ff5a2a', text='#fff1d0', swing=True, drop=.5):
    n = 'lan' + color.strip('#')
    if n not in K.mats:
        W, H = 512, 256; im = Image.new('RGB', (W, H), color); d = ImageDraw.Draw(im); c = np.array(hexc(color), float)
        for y0 in range(H): k = .62 + .75 * math.exp(-((y0 / H - .5) / .34) ** 2); d.line([(0, y0), (W, y0)], fill=tuple(int(min(255, q * k + 28 * k)) for q in c))
        [d.line([(0, y0), (W, y0)], fill=tuple(int(q * .55) for q in c), width=3) for y0 in range(0, H, 26)]; f = fnt('Bungee', 60); d.text((W * .7, H * .5), 'HOT', font=f, fill=tuple(int(q * .3) for q in c), anchor='mm'); K.picture(n, im, emit=2.3); K.mats[n]['size'] = 1
    prof = [(r * math.sin(a) ** .55 if 0 < a < math.pi else .05, -h / 2 * math.cos(a)) for a in np.linspace(.18, math.pi - .18, 8)]
    with K.at((x, y, z)):
        P = np.array(prof); seg = 14; V, U, F = [], [], []
        for k in range(seg + 1):
            a = 2 * math.pi * k / seg
            for i, (q, yy) in enumerate(prof): V.append([q * math.cos(a), yy, -q * math.sin(a)]); U.append([k / seg, i / (len(prof) - 1)])
        n2 = len(prof)
        for k in range(seg):
            for i in range(n2 - 1): a, b = k * n2 + i, (k + 1) * n2 + i; F += [[a, b, b + 1], [a, b + 1, a + 1]]
        K.add(n, V, F, U); K.cyl('black', r * .45, .04, 0, h / 2 - .03, 0, 10); K.cyl('black', r * .45, .04, 0, -h / 2 - .01, 0, 10); K.cyl('black', .006, drop, 0, h / 2, 0, 4, caps=False); K.glow((0, 0, 0), color, r * 5.2, 1)
def noren(K, mat, w, h, x, y, z, n=4):
    """short split curtain over a doorway"""
    for i in range(n): a = x - w / 2 + w * i / n; b = a + w / n - .03; K.quad(mat, (a, y, z), (b, y, z), (b, y + h, z), (a, y + h, z), uv=(i / n, 0, (i + 1) / n, 1))
def stool(K, x, z, seat='red', h=.68): K.cyl('steel', .03, h, x, 0, z, 8); K.cyl('steel', .17, .02, x, 0, z, 12); K.cyl(seat, .18, .07, x, h, z, 14)
def awning(K, mat, w, d, x, y, z, drop=.45, valance=.22):
    K.quad(mat, (x - w / 2, y - drop, z + d), (x + w / 2, y - drop, z + d), (x + w / 2, y, z), (x - w / 2, y, z)); K.quad(mat, (x - w / 2, y - drop - valance, z + d), (x + w / 2, y - drop - valance, z + d), (x + w / 2, y - drop, z + d), (x - w / 2, y - drop, z + d)); K.quad(mat, (x + w / 2, y - drop - .01, z + d), (x - w / 2, y - drop - .01, z + d), (x - w / 2, y - .01, z), (x + w / 2, y - .01, z))
def stripes(K, name, a, b, n=8, emit=0.):
    im = Image.new('RGB', (256, 64), a); d = ImageDraw.Draw(im); [d.rectangle([256 * i / n, 0, 256 * (i + .5) / n, 64], fill=b) for i in range(n)]; K.picture(name, im, emit=emit); K.mats[name]['size'] = 1.2; return name
def vending(K, x, z, yaw=0, tint='#1d5fd0', name='vend'):
    if name not in K.mats:
        im = Image.new('RGB', (300, 560), tint); d = ImageDraw.Draw(im); d.rectangle([18, 20, 282, 330], fill='#eaf6ff'); r = random.Random(4); [d.rounded_rectangle([28 + c * 42, 30 + q * 74, 58 + c * 42, 92 + q * 74], 6, fill=r.choice(['#e23b2e', '#2f8be0', '#f2b21a', '#2aa860', '#8a4fd0', '#ff7ab0'])) for q in range(4) for c in range(6)]; d.rectangle([18, 345, 282, 420], fill='#0f2a5a'); d.text((150, 383), 'COLD ONE', font=fnt('Bungee', 40), fill='#ffffff', anchor='mm'); d.rectangle([40, 450, 260, 530], fill='#0b1220'); K.picture(name, im, emit=1.5)
    with K.at((x, 0, z), yaw=yaw): K.box('white', 1., 1.85, .7, bevel=.03); K.board(name, .92, 1.72, 0, .07, .355, d=.02); K.glow((0, 1.2, .5), '#9ad0ff', 2.2, 0, .5)
def pipes(K, mat, x, y0, y1, z, n=2, r=.04, gap=.11): [ (K.cyl(mat, r, y1 - y0, x + i * gap, y0, z, 8, caps=False), [K.cyl(mat, r * 1.35, .05, x + i * gap, q, z, 8) for q in np.arange(y0 + .6, y1, 1.6)]) for i in range(n)]
def letters(K, text, mat, h, x, y, z, d=.18, gap=.16, side='dark', tube=None, font='Bungee'):
    """solid letters standing in space; tube = a glowing outline in front"""
    from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties; from shapely.geometry import Polygon
    import glob; fnt(font, 20); fp = FontProperties(fname=B + 'img/' + font + '.ttf'); cx = 0; out = []
    for ch in text:
        if ch == ' ': cx += h * .4; continue
        tp = TextPath((0, 0), ch, size=100, prop=fp); P = [p for p in tp.to_polygons() if len(p) > 3]; a = np.concatenate(P); s = h / (a[:, 1].max() - a[:, 1].min()) if ch not in 'QJ,.' else h / 72.; mn = a.min(0); out.append(([(p - mn) * s for p in P], cx, (a[:, 0].max() - mn[0]) * s)); cx += (a[:, 0].max() - mn[0]) * s + gap * h
    W = cx - gap * h; big = lambda p: abs(Polygon(p).area)
    for polys, ox, w in out:
        polys = sorted(polys, key=big, reverse=True); hulls = []
        for p in polys:
            q = Polygon(p).buffer(0); host = next((H for H in hulls if Polygon(H[0]).buffer(0).contains(q.representative_point())), None); host[1].append(p) if host is not None and not any(Polygon(i).buffer(0).contains(q.representative_point()) for i in host[1]) else hulls.append([p, []])
        for outer, inner in hulls:
            with K.at((x - W / 2 + ox, y, z)): solid(K, mat, outer, inner, d, side)
            if tube:
                for r in [outer, *inner]: r = np.array(r)[:-1] if np.allclose(r[0], r[-1]) else np.array(r); K.tube(tube, [(x - W / 2 + ox + a, y + b, z + d + .05) for a, b in resample(r, .16)], .032, 6, closed=True)
    return W
def resample(p, step):
    p = np.array(p); q = np.vstack([p, p[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; n = max(8, int(s[-1] / step)); t = np.linspace(0, s[-1], n, endpoint=False); return np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])]
def solid(K, mat, outer, inner, depth, side):
    from shapely.geometry import Polygon; import shapely
    pg = Polygon(outer, inner).buffer(0); T = []
    for g in (pg.geoms if hasattr(pg, 'geoms') else [pg]):
        for t in shapely.constrained_delaunay_triangles(g).geoms: c = np.array(t.exterior.coords)[:3]; T.append(c if (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]) > 0 else c[::-1])
    T = np.array(T).reshape(-1, 2); f = np.arange(len(T)).reshape(-1, 3); sz = K.mats[mat]['size']; K.add(mat, np.c_[T, np.full(len(T), depth)], f, T / sz); K.add(side, np.c_[T, np.zeros(len(T))], f[:, ::-1], T / sz)
    for g in (pg.geoms if hasattr(pg, 'geoms') else [pg]):
        for ring in [g.exterior, *g.interiors]:
            r = np.array(ring.coords)[:-1]; ccw = shapely.is_ccw(ring) == (ring is g.exterior) if False else ring.is_ccw; r = r if ccw == (ring is g.exterior or ring.equals(g.exterior)) else r[::-1]
            for i in range(len(r)): a, b = r[i], r[(i + 1) % len(r)]; K.quad(side, (a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], depth), (a[0], a[1], depth))
def fan(K, name, r, x, y, z, mat='dark', blades=5, speed=6., tilt=0):
    with K.at((x, y, z)):
        K.moving(name, kind='spin', axis='z', speed=speed)
        for i in range(blades):
            with K.at((0, 0, 0), roll=360 / blades * i): K.quad(mat, (-.02 * r, .1 * r, .02), (.3 * r, .12 * r, -.05), (.34 * r, .94 * r, -.05), (.02 * r, .98 * r, .02))
        K.cyl(mat, r * .14, .08, 0, 0, -.04, 10, axis='z'); K.moving(None)
def truss(K, mat, x0, x1, y, z, h=.6, step=.9, r=.03, d=.0):
    K.box(mat, x1 - x0, r * 2.4, r * 2.4, (x0 + x1) / 2, y, z); K.box(mat, x1 - x0, r * 2.4, r * 2.4, (x0 + x1) / 2, y + h, z); n = int((x1 - x0) / step)
    for i in range(n): a = x0 + (x1 - x0) * i / n; b = x0 + (x1 - x0) * (i + 1) / n; K.tube(mat, [(a, y, z), ((a + b) / 2, y + h, z)], r * .7, 4); K.tube(mat, [((a + b) / 2, y + h, z), (b, y, z)], r * .7, 4)
def gear(K, name, r, x, y, z, d=.22, teeth=18, mat='gold', speed=.4, spokes=6, side=None):
    from shapely.geometry import Polygon; import shapely.affinity as af; t = np.linspace(0, 2 * math.pi, teeth * 4, endpoint=False); k = np.array([1.1, 1.1, .94, .94] * teeth) * r; pts = np.c_[np.cos(t) * k, np.sin(t) * k]; ring = Polygon(pts).difference(Polygon([(math.cos(a) * r * .74, math.sin(a) * r * .74) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)])); hub = Polygon([(math.cos(a) * r * .24, math.sin(a) * r * .24) for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)])
    s = ring.union(hub)
    for i in range(spokes): s = s.union(af.rotate(Polygon([(-.05 * r, .1 * r), (.05 * r, .1 * r), (.08 * r, .82 * r), (-.08 * r, .82 * r)]), 360 / spokes * i, origin=(0, 0)))
    with K.at((x, y, z)):
        if speed: K.moving(name, kind='spin', axis='z', speed=speed)
        solid(K, mat, np.array(s.exterior.coords)[:-1], [np.array(q.coords)[:-1] for q in s.interiors], d, side or mat); K.cyl('dark', r * .09, d + .16, 0, 0, -.08, 12, axis='z'); K.moving(None)
def plant(K, x, z, h=1.6, pot='white', leaf='leaf', y=0, n=11, seed=1):
    r = random.Random(seed + int(x * 7) + int(z * 13)); K.lathe(pot, [(.0, 0), (.2, 0), (.27, .42), (.29, .42), (.29, .48), (.25, .48), (.24, .4), (0, .4)], x, y, z, 14)
    for i in range(n):
        a = i * 2.4 + r.random() * .4; L = h * r.uniform(.6, 1.05); w = .1 * h; P = [(x, y + .4, z)]; 
        for k in range(1, 6): t = k / 5; P.append((x + math.cos(a) * L * .62 * t ** 1.3, y + .4 + L * (t * 1.25 - .62 * t * t), z + math.sin(a) * L * .62 * t ** 1.3))
        s = np.array([-math.sin(a), 0, math.cos(a)]); V = []; U = []
        for k, p in enumerate(P): q = w * math.sin(math.pi * min(1, (k + .4) / 5.4)) ; V += [np.array(p) - s * q, np.array(p) + s * q]; U += [[0, k / 5], [1, k / 5]]
        K.add(leaf, V, [t for k in range(5) for t in ([2 * k, 2 * k + 1, 2 * k + 3], [2 * k, 2 * k + 3, 2 * k + 2])], U)
def leafmat(K, name='leaf', a='#2f8a4a', b='#7fd06a'):
    im = Image.new('RGB', (64, 256)); d = ImageDraw.Draw(im); A, C = np.array(hexc(a)), np.array(hexc(b))
    for y in range(256): t = 1 - y / 256; d.line([(0, y), (64, y)], fill=tuple(int(q) for q in A * (1 - t) + C * t))
    d.line([(32, 0), (32, 256)], fill=tuple(int(q * .8) for q in C), width=3); [d.line([(32, y), (0, y - 26)], fill=tuple(int(q * .8) for q in A), width=2) or d.line([(32, y), (64, y - 26)], fill=tuple(int(q * .8) for q in A), width=2) for y in range(20, 256, 26)]; K.picture(name, im, double=True); return name
def poster(K, name, title, sub, bg, fg, ac, w=256, h=360, art=None):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); r = random.Random(title); d.rectangle([10, 10, w - 10, h - 10], outline=ac, width=5)
    if art == 'star': c = (w / 2, h * .42); d.polygon([(c[0] + math.cos(i * math.pi / 9) * (105 if i % 2 == 0 else 62), c[1] + math.sin(i * math.pi / 9) * (105 if i % 2 == 0 else 62)) for i in range(18)], fill=ac)
    elif art == 'fist': d.rounded_rectangle([w * .28, h * .26, w * .74, h * .55], 26, fill=ac); [d.rounded_rectangle([w * (.28 + .115 * i), h * .22, w * (.385 + .115 * i), h * .4], 12, fill=ac, outline=bg, width=5) for i in range(4)]; d.rounded_rectangle([w * .36, h * .55, w * .66, h * .68], 6, fill=ac)
    else: [d.ellipse([w / 2 - q, h * .42 - q, w / 2 + q, h * .42 + q], outline=ac, width=9) for q in (30, 58, 86)]
    for t, yy, s in ((title, .8, .26), (sub, .91, .1)):
        for z in range(int(h * s), 8, -1):
            f = fnt('Bungee', z)
            if d.textlength(t, font=f) < w * .84: break
        d.text((w / 2, h * yy), t, font=f, fill=fg, anchor='mm')
    return K.picture(name, im)
def fish(K, mat, L, x, y, z, yaw=0, roll=0, pitch=0, belly=None, fat=.22):
    """a real little fish: body, tail, fins, eye; nose toward +x"""
    n, seg = (9, 10) if L > 1 else (7, 7); t = np.linspace(0, 1, n); prof = np.sin(np.pi * np.clip(t, .02, .97) ** .72) ** .8 * fat; V, U, F = [], [], []
    with K.at((x, y, z), yaw=yaw, roll=roll, pitch=pitch):
        for i in range(n):
            for k in range(seg + 1): a = 2 * math.pi * k / seg; V.append([(.5 - t[i]) * L, prof[i] * L * math.sin(a), prof[i] * .55 * L * math.cos(a)]); U.append([t[i], .5 + .5 * math.sin(a)])
        for i in range(n - 1):
            for k in range(seg): a, b = i * (seg + 1) + k, (i + 1) * (seg + 1) + k; F += [[a, b, b + 1], [a, b + 1, a + 1]]
        K.add(mat, V, np.array(F)[:, ::-1], U); w = .012 * L
        for q in (((-.44, 0), (-.68, .2), (-.6, 0), (-.68, -.2)), ((.12, prof.max() * .85), (-.16, prof.max() * 1.3), (-.2, prof.max() * .5), (0, prof.max() * .7))): P = [(a * L, b * L) for a, b in q]; [K.add(mat, [(P[0][0], P[0][1], s * w), (P[1][0], P[1][1], s * w), (P[2][0], P[2][1], s * w), (P[3][0], P[3][1], s * w)], [[0, 1, 2], [0, 2, 3]] if s > 0 else [[0, 2, 1], [0, 3, 2]], [[.9, .5], [1, .9], [.95, .5], [1, .1]]) for s in (-1, 1)]
        for s in ((-1, 1) if L > 1 else ()): K.ball('white', .022 * L, .34 * L, .03 * L, s * prof[1] * .42 * L + s * .02 * L, 6); K.ball('black', .013 * L, .345 * L, .032 * L, s * prof[1] * .42 * L + s * .034 * L, 6)
def fishmat(K, name, top, mid, low, spots=None, seed=1):
    im = Image.new('RGB', (256, 128)); d = ImageDraw.Draw(im); T, M_, L_ = [np.array(hexc(c), float) for c in (top, mid, low)]; r = random.Random(seed)
    for y in range(128): t = y / 127; c = T * (1 - t / .45) + M_ * (t / .45) if t < .45 else M_ * (1 - (t - .45) / .55) + L_ * ((t - .45) / .55); d.line([(0, y), (256, y)], fill=tuple(int(q) for q in c))
    for yy in range(20, 110, 7): [d.arc([x, yy, x + 9, yy + 8], 180, 360, fill=tuple(int(q * .86) for q in M_)) for x in range(-(yy % 2) * 4, 256, 9)]
    d.ellipse([27, 38, 40, 52], fill='#f4f2e6'); d.ellipse([30, 41, 37, 49], fill='#101018')
    if spots: [d.ellipse([x, y, x + 6, y + 5], fill=spots) for x, y in [(r.randrange(20, 230), r.randrange(8, 60)) for _ in range(40)]]
    return K.picture(name, im)
def flower(K, mat, x, y, z, r=.09, petals=6, eye='gold', tilt=(0, 0), cup=.45, layers=1):
    with K.at((x, y, z), yaw=tilt[0], pitch=tilt[1]):
        for l in range(layers):
            k = 1 - .3 * l; V, F, U = [], [], []
            for i in range(petals): a = 2 * math.pi * (i + .5 * l) / petals; b = math.pi / petals * 1.15; q = r * k; c = lambda t, rr, h: V.append([math.cos(t) * rr, h, math.sin(t) * rr]); o = len(V); c(a, q * .12, 0); c(a - b, q * .66, q * cup * .55); c(a, q * 1.0, q * cup * (.8 + .5 * l)); c(a + b, q * .66, q * cup * .55); U += [[.5, 0], [0, .6], [.5, 1], [1, .6]]; F += [[o, o + 2, o + 1], [o, o + 3, o + 2]]
            K.add(mat, V, F, U)
        K.cyl(eye, r * .22, r * .1, 0, r * .04, 0, 6, r2=r * .12)
def petalmat(K, name, inner, outer):
    im = Image.new('RGB', (32, 64)); d = ImageDraw.Draw(im); A, B_ = np.array(hexc(inner), float), np.array(hexc(outer), float); [d.line([(0, y), (32, y)], fill=tuple(int(q) for q in A * (y / 63) + B_ * (1 - y / 63))) for y in range(64)]; return K.picture(name, im, double=True)
def bouquet(K, pot, mats, x, y, z, n=9, r=.2, h=.5, seed=1, fr=.105, leaf='leaf', bucket=True):
    q = random.Random(seed); 
    if bucket: K.lathe(pot, [(0, 0), (.12, 0), (.17, .3), (.185, .3), (.185, .33), (.15, .33), (.14, .27), (0, .27)], x, y, z, 12)
    b = y + (.27 if bucket else 0)
    for i in range(n):
        a = i * 2.4; d = r * math.sqrt((i + .5) / n); px, pz = x + math.cos(a) * d, z + math.sin(a) * d; hh = h * q.uniform(.8, 1.1) - d * .35; K.tube(leaf, [(x + (px - x) * .3, b, z + (pz - z) * .3), (px, b + hh, pz)], .008, 3); flower(K, q.choice(mats), px, b + hh, pz, fr * q.uniform(.85, 1.2), 6, tilt=(math.degrees(-a) + 90, 12 + 90 * d), layers=2)
    for i in range(7): a = i * .9 + seed; L = h * .8; K.add(leaf, [(x, b, z), (x + math.cos(a - .25) * L * .3, b + L * .6, z + math.sin(a - .25) * L * .3), (x + math.cos(a) * L * .62, b + L * .72, z + math.sin(a) * L * .62), (x + math.cos(a + .25) * L * .3, b + L * .6, z + math.sin(a + .25) * L * .3)], [[0, 1, 2], [0, 2, 3]], [[.5, 0], [0, .5], [.5, 1], [1, .5]])
def panel(K, mat, w, h, x, y, z, frame='woodd', inset=.0): K.box(frame, w, h, .06, x, y, z); K.box(mat, w * .84, h * .9, .03, x, y + h * .05, z + .035)
def door(K, col, x, y, z, w=1., h=2.1, frame='gold', knob='gold', open_=0., glow=None, name=None, plate=None, amp=0., phase=0.):
    """a panelled door in its frame; open_ in degrees; a moving one swings by itself"""
    with K.at((x, y, z)):
        t = .1; K.box(frame, t, h + t, .16, -w / 2 - t / 2, 0, 0, bevel=.015); K.box(frame, t, h + t, .16, w / 2 + t / 2, 0, 0, bevel=.015); K.box(frame, w + 2.6 * t, t * 1.1, .2, 0, h, 0, bevel=.02)
        if glow: K.quad(glow, (-w / 2, 0, .007), (w / 2, 0, .007), (w / 2, h, .007), (-w / 2, h, .007), uv=(0, 0, 1, 1))      # in front of rails and panels of the wall, inside the closed leaf
        K.push((-w / 2, 0, .02), yaw=0)
        if name: K.moving(name, kind='door', open=round(math.radians(open_), 3), every=round(5 + phase * 3, 2), phase=round(phase * 7, 2))
        with K.at((0, 0, 0), yaw=0 if name else -open_):
            K.box(col, w, h, .05, w / 2, 0, 0); [(K.box(frame, w * .34 + .02, hh + .02, .012, w * qx, yy - .01, .025), K.box(col, w * .34 - .03, hh - .03, .02, w * qx, yy + .015, .028)) for qx in (.27, .73) for yy, hh in ((.18, h * .34), (h * .56, h * .34))]; K.ball(knob, .035, w - .09, h * .47, .07, 8); K.cyl(knob, .012, .05, w - .09, h * .47, .02, 6, axis='z')
            if plate: K.board(plate, .3, .16, w / 2, h * .82, .045, d=.02)
        if name: K.moving(None)
        K.pop()
