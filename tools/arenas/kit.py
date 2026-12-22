"""A small building kit: real geometry in metres (y up, the camera looks from +z), later lit in Blender."""
import numpy as np, math, os, json, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageChops
B = "/work/ar/"; TEX = B + "tex/"; FONT = "/home/user/Fighting-Game/public/assets/fonts/"
def rot(yaw=0, pitch=0, roll=0):
    a, b, c = map(math.radians, (yaw, pitch, roll)); Y = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); X = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); return Y @ X @ Z
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
class Kit:
    def __init__(s, name, seed=1):
        s.name = name; s.mats = {}; s.parts = {}; s.stack = [(np.eye(3), np.zeros(3))]; s.grp = None; s.groups = {}; s.lights = []; s.glows = []; s.lamps = []; s.cones = []; s.crowd = []; s.sky = None; s.fog = None; s.rng = random.Random(seed); s.signs = []; s.props = []; s.floor = {}; s.weight = 1.; s.extra = {}
    # ---- materials
    def mat(s, name, tex=None, tint='#ffffff', size=2., emit=0., rough=.8, metal=0., alpha=0, img=None, mix=1., bright=1., double=False, shine=0.):
        s.mats[name] = dict(tex=tex, tint=tint, size=size, emit=emit, rough=rough, metal=metal, alpha=alpha, img=img, mix=mix, bright=bright, double=double, shine=shine); return name
    def push(s, pos=(0, 0, 0), yaw=0, pitch=0, roll=0, scale=1.): R, t = s.stack[-1]; r = rot(yaw, pitch, roll) * scale; s.stack.append((R @ r, R @ np.array(pos, float) + t)); return s
    def pop(s): s.stack.pop(); return s
    def __enter__(s): return s
    def __exit__(s, *a): s.stack.pop()
    def at(s, *a, **k): return s.push(*a, **k)
    def world(s, p): R, t = s.stack[-1]; return R @ np.array(p, float) + t
    def moving(s, name, **anim):
        """parts added after this belong to a moving group; pivot = current origin. moving(None) ends it"""
        if name is None: s.grp = None; return
        s.grp = name; s.groups[name] = dict(pivot=s.world((0, 0, 0)).tolist(), **anim)
    def add(s, mat, v, f, uv, nosmooth=True):
        R, t = s.stack[-1]; v = np.asarray(v, float) @ R.T + t; f = np.asarray(f, int); 
        if np.linalg.det(R) < 0: f = f[:, ::-1]
        assert mat in s.mats, mat; s.parts.setdefault((s.grp, mat), []).append((v, f, np.asarray(uv, float), s.weight))
    # ---- shapes
    def quad(s, mat, a, b, c, d, uv=None):
        """corners counter-clockwise seen from the front"""
        P = np.array([a, b, c, d], float); z = s.mats[mat]['size'] or 1.
        if uv is None: w = np.linalg.norm(P[1] - P[0]); h = np.linalg.norm(P[3] - P[0]); o = (P[0] @ np.array([.37, 0, .61]), P[0][1]); U = np.array([[0, 0], [w, 0], [w, h], [0, h]]) / z + np.array(o) / z
        else: u0, v0, u1, v1 = uv; U = np.array([[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
        s.add(mat, P, [[0, 1, 2], [0, 2, 3]], U)
    def box(s, mat, w, h, d, x=0, y=0, z=0, skip='', top=None, front=None, bevel=0.):
        """y is the underside; skip any of: + - x sides (r l), t b, f k(back)"""
        a, b, c = w / 2, h, d / 2; q = s.quad; m = mat
        with s.at((x, y, z)):
            if bevel:
                e = min(bevel, a * .6, c * .6, b * .4)
                for sx in (-1, 1): q(m, *( [(sx*a, e, c-e), (sx*(a-e), e, c), (sx*(a-e), b-e, c), (sx*a, b-e, c-e)][::-sx] )); q(m, *( [(sx*a, e, -c+e), (sx*(a-e), e, -c), (sx*(a-e), b-e, -c), (sx*a, b-e, -c+e)][::sx] ))
                q(m, (-a+e, b-e, c), (a-e, b-e, c), (a-e, b, c-e), (-a+e, b, c-e)); q(m, (a-e, b-e, -c), (-a+e, b-e, -c), (-a+e, b, -c+e), (a-e, b, -c+e)); q(m, (a, b-e, c-e), (a, b-e, -c+e), (a-e, b, -c+e), (a-e, b, c-e)); q(m, (-a, b-e, -c+e), (-a, b-e, c-e), (-a+e, b, c-e), (-a+e, b, -c+e))
                q(m, (-a+e, 0, c), (a-e, 0, c), (a-e, b-e, c), (-a+e, b-e, c)); q(m, (a-e, 0, -c), (-a+e, 0, -c), (-a+e, b-e, -c), (a-e, b-e, -c)); q(m, (a, 0, c-e), (a, 0, -c+e), (a, b-e, -c+e), (a, b-e, c-e)); q(m, (-a, 0, -c+e), (-a, 0, c-e), (-a, b-e, c-e), (-a, b-e, -c+e)); q(top or m, (-a+e, b, c-e), (a-e, b, c-e), (a-e, b, -c+e), (-a+e, b, -c+e)); return
            if 'f' not in skip: q(front or m, (-a, 0, c), (a, 0, c), (a, b, c), (-a, b, c))
            if 'k' not in skip: q(m, (a, 0, -c), (-a, 0, -c), (-a, b, -c), (a, b, -c))
            if 'r' not in skip: q(m, (a, 0, c), (a, 0, -c), (a, b, -c), (a, b, c))
            if 'l' not in skip: q(m, (-a, 0, -c), (-a, 0, c), (-a, b, c), (-a, b, -c))
            if 't' not in skip: q(top or m, (-a, b, c), (a, b, c), (a, b, -c), (-a, b, -c))
            if 'b' not in skip: q(m, (-a, 0, -c), (a, 0, -c), (a, 0, c), (-a, 0, c))
    def plane(s, mat, x0, x1, z0, z1, y=0., step=2.):
        nx, nz = max(1, round((x1 - x0) / step)), max(1, round((z1 - z0) / step)); X, Z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1)); V = np.stack([X.ravel(), np.full(X.size, y), Z.ravel()], 1); i = (np.arange(nz)[:, None] * (nx + 1) + np.arange(nx)).ravel(); F = np.concatenate([np.stack([i, i + nx + 1, i + nx + 2], 1), np.stack([i, i + nx + 2, i + 1], 1)]); s.add(mat, V, F, np.stack([V[:, 0], -V[:, 2]], 1) / s.mats[mat]['size'])
    def cyl(s, mat, r, h, x=0, y=0, z=0, seg=14, r2=None, caps=True, arc=360, axis='y'):
        r2 = r if r2 is None else r2; n = seg; t = np.linspace(0, math.radians(arc), n + 1); sz = s.mats[mat]['size']; c, k = np.cos(t), np.sin(t); lo = np.stack([c * r, 0 * c, -k * r], 1); hi = np.stack([c * r2, 0 * c + h, -k * r2], 1); per = max(r, r2) * t; V = np.concatenate([lo, hi]); U = np.concatenate([np.stack([per / sz, 0 * per], 1), np.stack([per / sz, 0 * per + h / sz], 1)]); F = []
        for i in range(n): F += [[i, i + 1, n + 2 + i], [i, n + 2 + i, n + 1 + i]]
        if caps:
            for ring, yy, up in ((lo, 0, 0), (hi, h, 1)):
                o = len(V); V = np.concatenate([V, [[0, yy, 0]], ring]); U = np.concatenate([U, [[0, 0]], ring[:, [0, 2]] / sz]); F += [[o, o + 1 + i, o + 2 + i] if up else [o, o + 2 + i, o + 1 + i] for i in range(n)]
        A = {'y': np.eye(3), 'x': rot(roll=-90), 'z': rot(pitch=90)}[axis]; s.add(mat, V @ A.T + [x, y, z], F, U)
    def tube(s, mat, pts, r=.02, seg=6, closed=False):
        P = np.array(pts, float); n = len(P); sz = s.mats[mat]['size']; T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; up = np.array([0, 1, 0.]) if abs(T[0][1]) < .9 else np.array([1., 0, 0]); V, U, F = [], [], []; L = 0
        for i in range(n):
            N = up - T[i] * (up @ T[i]); N /= np.linalg.norm(N); up = N; Bn = np.cross(T[i], N); L += 0 if i == 0 else np.linalg.norm(P[i] - P[i - 1])
            for k in range(seg + 1): a = 2 * math.pi * k / seg; V.append(P[i] + r * (N * math.cos(a) + Bn * math.sin(a))); U.append([k / seg * 2 * math.pi * r / sz, L / sz])
        m = n if closed else n - 1; w = seg + 1
        for i in range(m):
            for k in range(seg): a, b = i * w + k, ((i + 1) % n) * w + k; F += [[a, a + 1, b + 1], [a, b + 1, b]]
        s.add(mat, V, F, U)
    def lathe(s, mat, prof, x=0, y=0, z=0, seg=18):
        P = np.array(prof, float); n = len(P); sz = s.mats[mat]['size']; V, U, F = [], [], []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        for k in range(seg + 1):
            a = 2 * math.pi * k / seg
            for i in range(n): V.append([P[i][0] * math.cos(a) + x, P[i][1] + y, -P[i][0] * math.sin(a) + z]); U.append([k / seg * 2 * math.pi * max(P[:, 0]) / sz, L[i] / sz])
        for k in range(seg):
            for i in range(n - 1): a, b = k * n + i, (k + 1) * n + i; F += [[a, b, b + 1], [a, b + 1, a + 1]]
        s.add(mat, V, F, U)
    def prism(s, mat, shape, depth, x=0, y=0, z=0, side=None):
        """2D outline (x,y counter-clockwise) pushed out along +z"""
        from shapely.geometry import Polygon; from shapely.ops import triangulate
        P = np.array(shape, float); n = len(P); sz = s.mats[mat]['size']; pg = Polygon(P); T = []
        for t in triangulate(pg):
            if pg.contains(t.representative_point()): c = np.array(t.exterior.coords)[:3]; T.append(c if (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]) > 0 else c[::-1])
        if T:
            T = np.array(T).reshape(-1, 2); f = np.arange(len(T)).reshape(-1, 3); s.add(mat, np.c_[T, np.full(len(T), depth)] + [x, y, z], f, T / sz); s.add(mat, np.c_[T, np.zeros(len(T))] + [x, y, z], f[:, ::-1], T / sz)
        for i in range(n): a, b = P[i], P[(i + 1) % n]; s.quad(side or mat, (a[0] + x, a[1] + y, z), (b[0] + x, b[1] + y, z), (b[0] + x, b[1] + y, z + depth), (a[0] + x, a[1] + y, z + depth))
    def ball(s, mat, r, x=0, y=0, z=0, seg=12, sy=1.): t = np.linspace(-math.pi / 2, math.pi / 2, seg // 2 + 2); s.lathe(mat, [(max(r * math.cos(a), 1e-4), r * math.sin(a) * sy) for a in t], x, y, z, seg)
    # ---- pictures and signs
    def picture(s, name, im, emit=0., double=False, alpha=0): p = B + f"img/{s.name}_{name}.png"; os.makedirs(B + "img", exist_ok=True); im.save(p); return s.mat(name, img=p, size=1, emit=emit, double=double, alpha=alpha)
    def sign(s, text, w, h, bg='#b3261e', fg='#ffe3b3', emit=1.6, font='Bungee', px=200, border=None, name=None, sub=None, neon=False, vertical=False):
        name = name or 'sg%d' % len(s.signs); W, H = int(w * px), int(h * px); im = Image.new('RGB', (W, H), bg); d = ImageDraw.Draw(im); L = text.split('\n')
        if border: d.rectangle([px * .04, px * .04, W - px * .04, H - px * .04], outline=border, width=max(3, int(px * .025)))
        area = H * (.62 if sub else .84); 
        for size in range(int(area), 6, -2):
            f = fnt(font, size); bb = [d.textbbox((0, 0), l, font=f) for l in L]; tw = max(b[2] - b[0] for b in bb); th = sum(b[3] - b[1] for b in bb) + (len(L) - 1) * size * .22
            if tw < W * .9 and th < area: break
        def draw(dr, col, grow=0):
            y = (H * (.44 if sub else .5)) - th / 2
            for l, b in zip(L, bb): dr.text(((W - (b[2] - b[0])) / 2 - b[0], y - b[1]), l, font=f, fill=col, stroke_width=grow, stroke_fill=col); y += b[3] - b[1] + size * .22
        if neon:
            g = Image.new('RGB', (W, H), (0, 0, 0)); draw(ImageDraw.Draw(g), fg, 4); g = g.filter(ImageFilter.GaussianBlur(px * .06)); c_ = [v / 255 for v in hexc(fg)]; lum = .3 * c_[0] + .59 * c_[1] + .11 * c_[2]; deep = Image.new('RGB', (W, H), tuple(int(255 * (v ** 1.7)) for v in c_)); g = ImageChops.multiply(g, deep) if lum > .55 else g; im = ImageChops.add(im, ImageEnhance.Brightness(g).enhance(1.5 * max(.55, min(1., .5 / lum)))); d = ImageDraw.Draw(im); draw(d, fg, 2); draw(d, '#ffffff')
        else: draw(d, fg)
        if sub: f2 = fnt(font, int(H * .17)); b = d.textbbox((0, 0), sub, font=f2); d.text(((W - b[2] + b[0]) / 2, H * .76), sub, font=f2, fill=fg)
        s.signs.append(name); return s.picture(name, im, emit=emit)
    def board(s, mat, w, h, x=0, y=0, z=0, d=.08, frame=None):
        """a flat box whose front shows a whole picture"""
        a, c = w / 2, d / 2; s.quad(mat, (x - a, y, z + c), (x + a, y, z + c), (x + a, y + h, z + c), (x - a, y + h, z + c), uv=(0, 0, 1, 1))
        if frame: s.box(frame, w + .06, h + .06, d, x, y - .03, z - .012)
    # ---- light
    def light(s, kind, pos, color='#ffffff', power=100., size=.3, to=None, spot=70, w=None, h=None): s.lights.append(dict(kind=kind, pos=s.world(pos).tolist(), color=color, power=power, size=size, to=None if to is None else s.world(to).tolist(), spot=spot, w=w, h=h))
    def glow(s, pos, color, size=1., flick=0, k=1.): s.glows.append([*[round(float(q), 3) for q in s.world(pos)], color, size, flick, k])
    def cone(s, pos, color, h=3., r=1.2, k=.35): s.cones.append([*[round(float(q), 3) for q in s.world(pos)], color, h, r, k])
    def prop(s, id, pos=(0, 0, 0), yaw=0, h=None, group=None): R, t = s.stack[-1]; s.props.append(dict(id=id, R=(R @ rot(yaw)).tolist(), t=s.world(pos).tolist(), h=h, group=s.grp))
    def people(s, pos, yaw=0, kind=None): s.crowd.append([*[round(float(q), 3) for q in s.world(pos)], round(yaw + math.degrees(math.atan2(s.stack[-1][0][0, 2], s.stack[-1][0][2, 2])), 1), s.rng.randrange(1000) if kind is None else kind])
    # ---- bigger pieces
    def rail(s, mat, w, h=1., x=0, y=0, z=0, step=.13, bar=.012, top=.025):
        for k in (0., .5, 1.): s.box(mat, w, top * (1.4 if k == 1 else .8), top * 1.4, x, y + (h - top) * k, z) if k != .5 else None
        n = max(2, int(w / step)); [s.box(mat, bar, h, bar, x - w / 2 + w * i / n, y, z, skip='tb') for i in range(n + 1)]
    def window(s, w, h, x, y, z, frame='frame', glass='glass', cols=2, rows=2, sill=None, depth=.12):
        s.quad(glass, (x - w / 2, y, z - depth), (x + w / 2, y, z - depth), (x + w / 2, y + h, z - depth), (x - w / 2, y + h, z - depth), uv=(0, 0, 1, 1)); t = .05
        for i in range(cols + 1): s.box(frame, t, h, depth, x - w / 2 + w * i / cols, y, z - depth / 2, skip='k')
        for j in range(rows + 1): s.box(frame, w + t, t, depth, x, y + h * j / rows - t / 2, z - depth / 2, skip='k')
        if sill: s.box(sill, w + .24, .07, .2, x, y - .09, z + .05)
    def wall(s, mat, w, h, x=0, y=0, z=0, holes=(), d=.0):
        """front-facing wall with rectangular holes [(cx, y0, w, h)]"""
        xs = sorted({-w / 2, w / 2, *[c - a / 2 for c, _, a, _ in holes], *[c + a / 2 for c, _, a, _ in holes]}); ys = sorted({0, h, *[q for _, q, _, _ in holes], *[q + b for _, q, _, b in holes]})
        for i in range(len(xs) - 1):
            for j in range(len(ys) - 1):
                cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
                if xs[i] < -w / 2 - 1e-6 or xs[i + 1] > w / 2 + 1e-6 or any(abs(cx - c) < a / 2 and q < cy < q + b for c, q, a, b in holes): continue
                s.quad(mat, (x + xs[i], y + ys[j], z), (x + xs[i + 1], y + ys[j], z), (x + xs[i + 1], y + ys[j + 1], z), (x + xs[i], y + ys[j + 1], z))
        for c, q, a, b in holes:
            e = .14
            for P in (((c - a / 2, q, 0), (c - a / 2, q, -e), (c - a / 2, q + b, -e), (c - a / 2, q + b, 0)), ((c + a / 2, q, -e), (c + a / 2, q, 0), (c + a / 2, q + b, 0), (c + a / 2, q + b, -e)), ((c - a / 2, q + b, 0), (c - a / 2, q + b, -e), (c + a / 2, q + b, -e), (c + a / 2, q + b, 0)), ((c - a / 2, q, -e), (c - a / 2, q, 0), (c + a / 2, q, 0), (c + a / 2, q, -e))): s.quad(mat, *[(p[0] + x, p[1] + y, p[2] + z) for p in P])
    def shutter(s, mat, w, h, x=0, y=0, z=0, step=.11):
        n = int(h / step)
        for i in range(n): a, b = y + h * i / n, y + h * (i + 1) / n; m = (a + b) / 2; s.quad(mat, (x - w / 2, a, z), (x + w / 2, a, z), (x + w / 2, m, z + .03), (x - w / 2, m, z + .03)); s.quad(mat, (x - w / 2, m, z + .03), (x + w / 2, m, z + .03), (x + w / 2, b, z), (x - w / 2, b, z))
    def ac(s, x, y, z, body='acwhite', dark='dark'):
        with s.at((x, y, z)): s.box(body, .86, .58, .32, 0, 0, 0, bevel=.02); s.cyl(dark, .2, .02, -.15, .29, .165, 16, axis='z'); [s.box(body, .012, .4, .01, -.15 + k * .06, .09, .19) for k in range(-3, 4)]; s.box(dark, .5, .03, .03, 0, -.04, .1); s.box(dark, .5, .03, .03, 0, -.04, -.1)
    def crate(s, mat, w=.6, h=.4, d=.45, x=0, y=0, z=0, yaw=0, dark=None):
        with s.at((x, y, z), yaw=yaw):
            n = 3
            for k in range(n): yy = h * k / n; s.box(mat, w, h / n * .78, .02, 0, yy, d / 2); s.box(mat, w, h / n * .78, .02, 0, yy, -d / 2); s.box(mat, .02, h / n * .78, d, w / 2, yy, 0); s.box(mat, .02, h / n * .78, d, -w / 2, yy, 0)
            for a in (-1, 1):
                for b in (-1, 1): s.box(mat, .04, h, .04, a * (w / 2 - .03), 0, b * (d / 2 - .03))
            s.box(dark or mat, w - .04, .02, d - .04, 0, .01, 0)
    def carton(s, mat, w=.5, h=.4, d=.4, x=0, y=0, z=0, yaw=0, tape=None):
        with s.at((x, y, z), yaw=yaw): s.box(mat, w, h, d, bevel=.008); s.box(tape, .06, .004, d * .96, 0, h, 0, skip='b') if tape else None
    def lampcone(s, mat, bulb, x, y, z, drop=1., color='#ffd9a0', r=.26):
        s.tube(mat, [(x, y + drop, z), (x, y + .1, z)], .008, 4); s.lathe(mat, [(.03, .14), (.05, .12), (r, 0), (r - .01, -.005), (.04, .1)], x, y, z, 16); s.ball(bulb, .055, x, y + .02, z, 8); s.glow((x, y, z), color, r * 4.2)
    def cable(s, mat, a, b, sag=.4, r=.012, n=14): a, b = np.array(a, float), np.array(b, float); s.tube(mat, [a + (b - a) * t - np.array([0, sag * 4 * t * (1 - t), 0]) for t in np.linspace(0, 1, n)], r, 4)
    def bulbs(s, mat, bulb, a, b, sag=.4, n=10, color='#ffd28a', size=.3, flick=0):
        s.cable(mat, a, b, sag); a, b = np.array(a, float), np.array(b, float)
        for t in (np.arange(n) + .5) / n: p = a + (b - a) * t - np.array([0, sag * 4 * t * (1 - t) + .06, 0]); s.ball(bulb, .035, *p, 6); s.glow(p, color, size, flick)
def fnt(name, size):
    import glob
    c = sorted([p for p in glob.glob(FONT + '*') if name.lower() in os.path.basename(p).lower()], key=lambda p: (os.path.basename(p).split('.')[0].lower() != name.lower(), p)); p = c[0]
    if p.endswith('woff2'):
        t = B + 'img/' + os.path.basename(p)[:-6] + '.ttf'; os.makedirs(B + 'img', exist_ok=True)
        if not os.path.exists(t): from fontTools.ttLib import TTFont; f = TTFont(p); f.flavor = None; f.save(t)
        p = t
    return ImageFont.truetype(p, size)
