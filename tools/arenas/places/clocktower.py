from common import *
ROM = 'XII I II III IV V VI VII VIII IX X XI'.split()
def dial(K, name, S=1024, bg='#ffe9b8', ink='#2a1c10', emit=1.7):
    im = Image.new('RGB', (S, S), '#20160e'); d = ImageDraw.Draw(im); c = S / 2; A, Bb = np.array(hexc('#fff4d2'), float), np.array(hexc('#f0b04a'), float)
    for q in range(int(c * .97), 0, -3): t = q / c; d.ellipse([c - q, c - q, c + q, c + q], fill=tuple(int(v) for v in A * (1 - t ** 2.2) + Bb * t ** 2.2))
    for q, w in ((.95, 14), (.72, 9), (.68, 5), (.34, 7)): d.ellipse([c - q * c, c - q * c, c + q * c, c + q * c], outline=ink, width=w)
    f = fnt('Bungee', 84)
    for i, t in enumerate(ROM):
        a = i * math.pi / 6; g = Image.new('RGBA', (300, 130), (0, 0, 0, 0)); ImageDraw.Draw(g).text((150, 65), t, font=f, fill=ink, anchor='mm'); g = g.resize((int(300 * (.62 if len(t) > 3 else .8)), 130)).rotate(-math.degrees(a), expand=True, resample=Image.BICUBIC); im.paste(g, (int(c + math.sin(a) * c * .835 - g.width / 2), int(c - math.cos(a) * c * .835 - g.height / 2)), g)
    for i in range(60): a = i * math.pi / 30; r1 = .70 if i % 5 else .62; d.line([(c + math.sin(a) * c * r1, c - math.cos(a) * c * r1), (c + math.sin(a) * c * .72, c - math.cos(a) * c * .72)], fill=ink, width=4 if i % 5 else 12)
    for i in range(12): a = i * math.pi / 6; d.line([(c + math.sin(a) * c * .34, c - math.cos(a) * c * .34), (c + math.sin(a) * c * .60, c - math.cos(a) * c * .60)], fill='#b9781f', width=6)
    return K.picture(name, im, emit=emit)
def disc(K, mat, r, x, y, z, seg=64): a = np.linspace(0, 2 * math.pi, seg, endpoint=False); K.add(mat, [[x, y, z], *[[x + r * math.cos(t), y + r * math.sin(t), z] for t in a]], [[0, 1 + i, 1 + (i + 1) % seg] for i in range(seg)], [[.5, .5], *[[.5 + .5 * math.cos(t), .5 + .5 * math.sin(t)] for t in a]])
def build():
    K = Kit('clocktower', 41); basics(K); m = K.mat; r = K.rng
    m('floor', 'Tiles138', '#c8c4e8', 3.0, rough=.2); m('stone', 'Bricks089', '#9a90b0', 2.4); m('stoned', 'Concrete031', '#8a80a4', 2.6); m('brass', 'Metal048A', '#f0b43c', 1.2, metal=1.); m('copper', 'Metal021', '#d8804a', 1.2, metal=1.); m('iron', 'Metal046B', '#5a5a70', 1.4, metal=.6); m('beam', 'WoodFloor043', '#b08a6a', 2.2); m('gemb', None, '#6fa8ff', emit=4.); m('brassl', None, '#c08a2c', emit=.85); m('brassh', None, '#f2c968', emit=1.1); dial(K, 'dial')
    im = Image.new('RGB', (256, 512)); d = ImageDraw.Draw(im); A, Bb = np.array(hexc('#0e1a4a'), float), np.array(hexc('#5a7ae0'), float); [d.line([(0, y), (256, y)], fill=tuple(int(q) for q in A * (1 - y / 511) + Bb * (y / 511))) for y in range(512)]; [d.ellipse([x, y, x + 2, y + 2], fill='#dfe8ff') for x, y in [(r.randrange(256), r.randrange(330)) for _ in range(60)]]; x = 0
    while x < 256: w = r.randrange(16, 44); h = r.randrange(60, 190); d.rectangle([x, 512 - h, x + w, 512], fill='#0b1238'); [d.rectangle([x + 4 + 7 * i, 512 - h + 8 + 11 * j, x + 7 + 7 * i, 512 - h + 13 + 11 * j], fill='#ffd98a') for i in range(w // 7 - 1) for j in range(h // 11) if r.random() < .34]; x += w
    K.picture('night', im, emit=1.35)
    K.sky = dict(top='#070a24', mid='#1a2460', low='#4a5ab0', ambient='#4a58a0', power=.6, stars=1.); K.fog = dict(color='#2a2f6a', near=15, far=60); K.floor = dict(mat='floor', wet=.95, normal='Tiles138', size=3.)
    K.plane('floor', -20, 20, -11, 9)
    im = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); d = ImageDraw.Draw(im); g = '#e0a63a'; [d.ellipse([512 - q, 512 - q, 512 + q, 512 + q], outline=g, width=w) for q, w in ((500, 12), (470, 4), (360, 5), (350, 2), (150, 6))]; f = fnt('Bungee', 74)
    for i, t in enumerate(ROM): a = i * math.pi / 6; q = Image.new('RGBA', (300, 120), (0, 0, 0, 0)); ImageDraw.Draw(q).text((150, 60), t, font=f, fill=g, anchor='mm'); q = q.rotate(-math.degrees(a), expand=True, resample=Image.BICUBIC); im.paste(q, (int(512 + math.sin(a) * 415 - q.width / 2), int(512 - math.cos(a) * 415 - q.height / 2)), q); d.line([(512 + math.sin(a) * 160, 512 - math.cos(a) * 160), (512 + math.sin(a) * 340, 512 - math.cos(a) * 340)], fill=g, width=4)
    K.picture('inlay', im, alpha=1); K.quad('inlay', (-3.2, .012, 2.6), (3.2, .012, 2.6), (3.2, .012, -3.8), (-3.2, .012, -3.8), uv=(0, 0, 1, 1))
    # back wall with the great clock
    cx, cy, R = 0, 4.15, 3.55; a = np.linspace(0, 2 * math.pi, 48, endpoint=False); from shapely.geometry import Polygon, box as sbox; hole = [(cx + (R + .1) * math.cos(t), cy + (R + .1) * math.sin(t)) for t in a]; w = [(-15, 0), (15, 0), (15, 10), (-15, 10)]; K.push((0, 0, -9)); solid(K, 'stone', w, [np.array(hole)[::-1]] + [np.array([(s * x0 + q, y0) for q, y0 in ((-.75, 1.0), (.75, 1.0), (.75, 4.4), (.53, 5.0), (0, 5.3), (-.53, 5.0), (-.75, 4.4))])[::-1] for s in (-1, 1) for x0 in (6.2, 9.6, 13)], .5, 'stoned'); K.pop()
    disc(K, 'dial', R + .15, cx, cy, -8.85); K.tube('brass', [(cx + (R + .12) * math.cos(t), cy + (R + .12) * math.sin(t), -8.42) for t in a], .13, 8, closed=True); K.tube('iron', [(cx + (R - .12) * math.cos(t), cy + (R - .12) * math.sin(t), -8.6) for t in a], .06, 6, closed=True)
    for i in range(12): t = i * math.pi / 6; K.tube('iron', [(cx + math.cos(t) * 1.22, cy + math.sin(t) * 1.22, -8.66), (cx + math.cos(t) * R, cy + math.sin(t) * R, -8.66)], .035, 5)
    for nm, L, wd, sp, ph in (('hourh', 1.75, .2, 0, .0), ('minh', 2.75, .13, 11., .0)):      # it stopped at midnight; the minute hand trembles
        K.push((cx, cy, -8.5 + (.06 if nm == 'minh' else 0)), roll=math.degrees(ph)); K.moving(nm, kind='swing', axis='z', amp=.012 if sp else 0, speed=sp, phase=0); K.prism('iron', [(-wd / 2, -.35), (wd / 2, -.35), (wd * .7, L * .55), (wd * 1.5, L * .7), (0, L), (-wd * 1.5, L * .7), (-wd * .7, L * .55)], .05); K.moving(None); K.pop()
    K.cyl('brass', .3, .2, cx, cy, -8.5, 24, axis='z'); K.glow((cx, cy, -8.2), '#ffd27a', 13, 0, .45); K.light('area', (cx, cy, -8.3), '#ffd48a', 1150, w=6, h=6, to=(0, .8, 0))
    for s in (-1, 1):
        for x0 in (6.2, 9.6, 13): K.quad('night', (s * x0 - .8, .9, -9.05), (s * x0 + .8, .9, -9.05), (s * x0 + .8, 5.4, -9.05), (s * x0 - .8, 5.4, -9.05), uv=(0, 0, 1, 1)); [K.box('iron', .05, 4.4, .05, s * x0 + q, .95, -8.9) for q in (-.26, .26)]; [K.box('iron', 1.5, .05, .05, s * x0, q, -8.9) for q in (2.1, 3.2, 4.3)]; K.light('area', (s * x0, 3, -8.4), '#6f8cff', 90, w=1.4, h=4, to=(s * x0 * .7, 0, -3))
    # wheels at work
    G = [(-5.3, 3.9, -7.6, 1.5, 24, 'brass', .32), (-7.9, 5.2, -7.8, 1.35, 22, 'copper', -.35), (-7.2, 2.4, -7.5, .95, 15, 'iron', .5), (-9.5, 3.2, -7.4, 1.25, 20, 'brass', -.38), (-10.9, 5.9, -7.9, 1.6, 26, 'iron', .3), (5.3, 3.7, -7.6, 1.45, 24, 'copper', -.33), (7.7, 5.1, -7.8, 1.3, 21, 'brass', .37), (7.1, 2.2, -7.5, .9, 14, 'brass', -.53), (9.4, 3.3, -7.4, 1.3, 21, 'iron', .37), (11, 5.8, -7.9, 1.55, 25, 'copper', -.31), (-3.9, 7.5, -7.6, 1.1, 18, 'iron', -.43), (3.9, 7.5, -7.6, 1.15, 18, 'brass', .42), (-6.5, .75, -5.6, .85, 14, 'brass', .55), (-7.95, 1.2, -5.55, .6, 10, 'copper', -.77), (6.6, .8, -5.6, .9, 14, 'copper', -.52), (8.15, 1.3, -5.55, .62, 10, 'iron', .75)]
    for i, (x, y, z, q, n, mt, sp) in enumerate(G): gear(K, f'g{i}', q, x, y, z, .2, n, mt, sp, 5 + i % 3, 'iron'); K.box('beam', .22, .22, 1.4, x, y - .11, z - .7) if y > 1.5 else K.box('beam', .3, y, .3, x, 0, z - .25)
    for x0, x1, y in ((-12.4, -3.6, 1.35), (3.6, 12.4, 1.35)): pass
    # pendulum, chains with weights, bells
    K.light('area', (0, 3.4, -3.0), '#ffd9a0', 150, w=1.6, h=1.6, to=(0, 2.2, -6.2))
    K.push((0, 9.2, -6.2)); K.moving('pend', kind='swing', axis='z', amp=.3, speed=1.9, phase=0); K.box('brassl', .09, 6.7, .05, 0, -6.7, 0); K.box('brassh', .28, .08, .06, 0, -5.4, 0); disc(K, 'brassl', .62, 0, -7.0, .1, 32); disc(K, 'brassh', .5, 0, -7.0, .106, 32); disc(K, 'brassl', .44, 0, -7.0, .112, 32); K.cyl('brass', .62, .2, 0, -7.0, -.1, 32, axis='z'); disc(K, 'gemb', .2, 0, -7.0, .125, 20); K.moving(None); K.pop()
    for i, x in enumerate((-2.9, 2.9, -4.2, 4.2)):
        K.push((x, 2.2 + .5 * (i % 2), -6.6)); K.moving(f'wt{i}', kind='bob', amp=.4, speed=.5, phase=i * 1.6); K.lathe('iron', [(0, 0), (.2, .02), (.24, .1), (.24, .75), (.17, .85), (0, .88)], 0, 0, 0, 16); [K.tube('brass', [(.035 * (-1) ** k, .9 + .13 * k, 0), (.035 * (-1) ** k, 1.0 + .13 * k, 0)], .014, 4) for k in range(48)]; K.moving(None); K.pop()
    for x in (-1.9, 0, 1.9): K.push((x, 9.0 if x else 9.6, -4.4)); K.moving(f'bell{x}', kind='swing', axis='x', amp=.06, speed=1.1, phase=x); K.lathe('brass', [(.09, -.05), (.3, -.12), (.38, -.45), (.5, -.85), (.62, -1.0), (.57, -1.02), (.4, -.8), (.2, -.3)], 0, 0, 0, 22); K.ball('iron', .09, 0, -.98, 0, 8); K.moving(None); K.pop()
    # columns, arches, gallery and lamps
    for s in (-1, 1):
        for x0, z in ((4.55, -6.9), (11.4, -6.6)):
            K.lathe('stoned', [(.62, 0), (.62, .3), (.5, .38), (.52, .5), (.4, .62), (.37, 6.2), (.44, 6.3), (.6, 6.6), (.62, 6.9)], s * x0, 0, z, 18); K.tube('brass', [(s * x0 + .44 * math.cos(t), .9, z + .44 * math.sin(t)) for t in np.linspace(0, 6.28, 20, endpoint=False)], .03, 5, closed=True)
            with K.at((s * x0, 2.5, z + .5)): K.tube('brass', [(0, -.2, 0), (0, -.1, .22), (0, .06, .24)], .025, 6); K.lathe('brass', [(.03, 0), (.1, .05), (.09, .08)], 0, .05, .24, 10); K.lathe('glassw', [(.075, 0), (.1, .1), (.06, .26)], 0, .13, .24, 10); K.lathe('brass', [(.11, 0), (.05, .1), (.001, .16)], 0, .39, .24, 10); K.glow((0, .28, .3), '#ffc868', 2.6, 2, .8); K.light('point', (0, .3, .55), '#ffc060', 110, .12)
    K.box('beam', 30, .4, .5, 0, 7.0, -6.7); K.box('beam', 30, .35, .4, 0, 7.6, -3.2); [K.box('beam', .3, .3, 7, x, 7.7, -5) for x in range(-12, 13, 4)]
    for s in (-1, 1): K.quad('stone', *(((-14, 0, 6), (-14, 0, -9), (-14, 10, -9), (-14, 10, 6)) if s < 0 else ((14, 0, -9), (14, 0, 6), (14, 10, 6), (14, 10, -9)))); pipes(K, 'copper', s * 12.6, 0, 8, -8.3, 3, .07, .2)
    for s in (-1, 1): [K.box('stoned', .5, .75, .5, s * 6.35, 0, -1.8 + 1.5 * k, bevel=.05) or K.ball('brass', .17, s * 6.35, .92, -1.8 + 1.5 * k, 14) for k in range(3)]; [K.tube('brass', [(s * 6.35, .55, -1.8 + 1.5 * k), (s * 6.35, .55, -.3 + 1.5 * k)], .035, 6) for k in range(2)]
    K.light('area', (0, 7.4, 4.6), '#fff0d0', 400, w=12, h=2, to=(0, 0, 0)); K.light('area', (-10, 5, 4), '#ffc040', 150, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 5, 4), '#5a86ff', 190, w=2, h=2, to=(4, 0, 0))
    return K
