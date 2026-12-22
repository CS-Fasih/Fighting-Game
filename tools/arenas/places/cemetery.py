from common import *
def grave(K, x, z, kind, r, mat='tomb', yaw=0, lean=0):
    with K.at((x, 0, z), yaw=yaw, roll=lean):
        w, h, d = r.uniform(.6, .85), r.uniform(.8, 1.25), .17
        K.box(mat, w + .24, .16, d + .26, 0, 0, 0, bevel=.03)
        if kind == 0: K.prism(mat, [(-w / 2, .1), (w / 2, .1), (w / 2, h * .62)] + [(w / 2 * math.cos(a), h * .62 + w / 2 * math.sin(a)) for a in np.linspace(.2, math.pi - .2, 9)] + [(-w / 2, h * .62)], d, 0, 0, -d / 2)
        elif kind == 1: K.prism(mat, [(-w / 2, .1), (w / 2, .1), (w / 2, h * .8), (0, h * 1.05), (-w / 2, h * .8)], d, 0, 0, -d / 2)
        elif kind == 2: K.box(mat, .2, h * 1.35, d, 0, .1, 0, bevel=.02); K.box(mat, w, .2, d, 0, h * .85, 0, bevel=.02)
        else: K.box(mat, w, h * .8, d, 0, .1, 0, bevel=.03); K.box(mat, w + .14, .1, d + .1, 0, h * .88, 0, bevel=.02); K.ball(mat, .13, 0, h * .88 + .2, 0, 10)
        if kind != 2: K.board(r.choice(['epi0', 'epi1', 'epi2', 'epi3']), w * .7, h * .3, 0, h * .42, d / 2, d=.015)
def deadtree(K, x, z, h, r, mat='bark', leaves=None):
    def go(p, dr, L, rad, dep):
        q = [p]; n = 4
        for i in range(n): dr = dr + np.array([r.uniform(-.25, .25), r.uniform(-.05, .2), r.uniform(-.25, .25)]); dr /= np.linalg.norm(dr); q.append(q[-1] + dr * L / n)
        for i in range(n): K.tube(mat, [q[i], (q[i] + q[i + 1]) / 2, q[i + 1]], rad * (1 - .16 * i), 6 if dep < 2 else 4)
        if dep < 3:
            for k in range(3 if dep else 4): a = r.uniform(0, 6.28); nd = dr * .55 + np.array([math.cos(a), r.uniform(.0, .55), math.sin(a)]) * .85; go(q[-1] if k else q[-2], nd / np.linalg.norm(nd), L * r.uniform(.5, .72), rad * .52, dep + 1)
    go(np.array([x, -.1, z], float), np.array([r.uniform(-.15, .15), 1., 0]), h * .5, h * .045, 0)
def build():
    K = Kit('cemetery', 37); basics(K); m = K.mat; r = K.rng
    m('floor', 'Ground054', '#7f9a78', 2.6); m('path', 'PavingStones046', '#a6b0b0', 2.4, rough=.5); m('tomb', 'Concrete024', '#a9b8b8', 1.6); m('tombd', 'Concrete047A', '#8a9c98', 1.8); m('moss', 'Grass004', '#5f8f52', 1.2); m('bark', 'Wood049', '#6f6272', 1.2); m('stoneb', 'Bricks089', '#96a4a8', 2.2); m('ironb', 'Metal046B', '#3a4048', 1.5, metal=.5); m('soil', 'Ground037', '#7a6050', 1.6); m('leaves', 'ScatteredLeaves009', '#c8a070', 2.); m('candle', None, '#f4ead0'); m('flame', None, '#ffb84a', emit=8.); m('green', None, '#7dffb0', emit=5.); m('pump', 'PaintedPlaster017', '#e87a24', 1.2); m('stain', None, '#6fe0a0', emit=2.4)
    for i, (a, b) in enumerate((('R.I.P.', 'HE DUCKED LATE'), ('HERE LIES', 'A GOOD PLAN'), ('GONE', 'ON A BREAK'), ('ROUND 3', 'TIME UP'))):
        im = Image.new('RGB', (220, 130), '#98a6a6'); d = ImageDraw.Draw(im); d.text((110, 44), a, font=fnt('Bungee', 40), fill='#37434a', anchor='mm'); f = fnt('Bungee', 18); d.text((110, 92), b, font=f, fill='#37434a', anchor='mm'); K.picture(f'epi{i}', im)
    K.sky = dict(top='#071226', mid='#123a4c', low='#2f7a6a', ambient='#2f5a70', power=.8, stars=1., moon=[-.2, .27, -.94, .17], clouds=.6); K.fog = dict(color='#1f4f54', near=13, far=70); K.floor = dict(mat='path', wet=.22, normal='PavingStones046', size=2.4)
    K.plane('path', -9, 9, -3.4, 9); K.plane('floor', -30, 30, -34, -3.4); K.plane('floor', -30, -9, -3.4, 9); K.plane('floor', 9, 30, -3.4, 9); K.plane('path', -1.3, 1.3, -20, -3.4, .012); [K.box('tomb', 1.0, .14, .22, -8.5 + 1.03 * k, 0, -3.45, bevel=.02) for k in range(17) if k not in (7, 8, 9)]; K.plane('leaves', 5.2, 8.6, -6.8, -4.6, .015); K.plane('leaves', -8.8, -5.8, -7.8, -5.4, .015)
    i = 0
    for z, xs in ((-4.6, (-7.6, -5.9, -4.2, -2.6, 2.7, 4.3, 7.8, 9.6, -9.6)), (-6.6, (-8.6, -6.6, -4.9, -3.0, 3.1, 5.1, 6.9, 8.8)), (-8.9, (-10, -7.6, -5.6, -3.6, 3.6, 5.8, 7.9, 10.2)), (-11.6, (-9, -6.6, -4.4, 4.5, 6.8, 9.3)), (-14.6, (-11, -8, -5, 5.2, 8.4, 11.4))):
        for x in xs: grave(K, x + r.uniform(-.2, .2), z + r.uniform(-.25, .25), i % 4, r, 'tomb' if i % 3 else 'tombd', r.uniform(-9, 9), r.uniform(-7, 7)); r.random() < .5 and K.ball('moss', .22, x + r.uniform(-.4, .4), .02, z + .22, 8, .5); i += 1
    # open grave, heap and shovel
    with K.at((6.0, 0, -4.5)): K.quad('black', (-.9, .02, .5), (.9, .02, .5), (.9, .02, -.5), (-.9, .02, -.5)); [K.box('soil', 2.1 if k < 2 else .16, .12, .16 if k < 2 else 1.2, 0 if k < 2 else (-1.0 if k == 2 else 1.0), 0, (.58 if k == 0 else -.58) if k < 2 else 0, bevel=.03) for k in range(4)]; K.lathe('soil', [(.95, 0), (.7, .3), (.35, .55), (.001, .66)], 2.0, 0, -.3, 14); K.push((1.9, .5, -.2), roll=-16, pitch=8); K.cyl('plank', .022, 1.15, 0, 0, 0, 7); K.box('steel', .26, .34, .03, 0, -.3, 0, bevel=.01); K.box('plank', .2, .04, .04, 0, 1.13, 0); K.pop()
    # chapel with green windows
    with K.at((0, 0, -21)):
        K.box('stoneb', 7.4, 5.2, 7, 0, 0, 0, skip='kb'); K.prism('tombd', [(-4.0, 5.1), (4.0, 5.1), (0, 9.2)], 7.4, 0, 0, -3.7); K.box('stoneb', 2.6, 9.6, 2.4, 0, 0, 3.0); K.cyl('tombd', 1.95, 4.2, 0, 9.6, 3.0, 4, r2=.02); K.tube('ironb', [(0, 13.6, 3), (0, 15.0, 3)], .05, 5); K.tube('ironb', [(-.4, 14.5, 3), (.4, 14.5, 3)], .05, 5); arch = lambda w, h: [(-w / 2, 0), (w / 2, 0), (w / 2, h * .66)] + [(w / 2 * math.cos(a), h * .66 + h * .34 * math.sin(a) ** .8) for a in np.linspace(.25, math.pi - .25, 7)] + [(-w / 2, h * .66)]
        K.prism('woodd', arch(1.5, 2.6), .1, 0, 0, 4.2); K.prism('stain', arch(.9, 1.7), .06, 0, 6.2, 4.18); [K.prism('stain', arch(.8, 2.2), .06, x, 1.7, 3.5) for x in (-2.6, 2.6)]; [K.glow((x, 2.8, 4.0), '#6fffa8', 4.5, 0, .55) for x in (-2.6, 2.6)]; K.glow((0, 7.1, 4.6), '#6fffa8', 5, 2, .6); K.light('area', (0, 3, 5), '#6fffb0', 260, w=6, h=2, to=(0, 0, 10))
    # iron fence and the gate
    for s in (-1, 1):
        K.push((s * 12.0, 0, -9), yaw=-90 * s); [K.tube('ironb', [(-6 + .3 * k, 0, 0), (-6 + .3 * k, 1.75, 0)], .018, 4) or K.cyl('ironb', .04, .12, -6 + .3 * k, 1.75, 0, 4, r2=.001) for k in range(41)]; [K.box('ironb', 12.2, .05, .04, 0, q, 0) for q in (.25, 1.5)]; K.pop()
        with K.at((s * 1.95, 0, -8.6)): K.box('stoneb', .7, 3.0, .7, 0, 0, 0); K.box('tomb', .9, .16, .9, 0, 3.0, 0, bevel=.03); K.lathe('ironb', [(.06, 0), (.2, .1), (.24, .5), (.1, .6), (.02, .75)], 0, 3.16, 0, 6); K.ball('green', .13, 0, 3.45, 0, 8); K.glow((0, 3.45, .2), '#7dffb0', 3.2, 2, .9); K.light('point', (0, 3.4, .6), '#7dffb0', 120, .2)
        for k in range(7): K.tube('ironb', [(s * (.12 + .22 * k), .1, -8.6), (s * (.12 + .22 * k), 2.2 + .5 * math.cos(k * .22), -8.6)], .02, 4)
    K.tube('ironb', [(1.7 * math.cos(a), 2.95 + 1.0 * math.sin(a), -8.6) for a in np.linspace(0, math.pi, 15)], .045, 6); sg = K.sign('LAST CALL', 2.4, .46, '#1a2a2c', '#a8ffc8', emit=1.5); K.board(sg, 2.4, .46, 0, 3.05, -8.6, d=.08, frame='ironb')
    # angel on a pedestal (left) and a crypt (right)
    with K.at((-8.7, 0, -5.4), yaw=14):
        K.box('tomb', 1.2, .3, 1.2, 0, 0, 0, bevel=.04); K.box('tomb', .9, 1.0, .9, 0, .3, 0, bevel=.03); K.lathe('tomb', [(.42, 1.3), (.36, 1.6), (.24, 2.3), (.27, 2.6), (.22, 2.85), (.09, 2.95), (.08, 3.05)], 0, 0, 0, 14); K.ball('tomb', .16, 0, 3.2, .02, 12, 1.15); [K.tube('tomb', [(s * .22, 2.78, 0), (s * .34, 2.5, .12), (s * .1, 2.45, .34)], .06, 6) for s in (-1, 1)]
        for s in (-1, 1): Q = [(s * .1, 2.75), (s * .55, 3.35), (s * .95, 3.3), (s * .85, 2.7), (s * .55, 2.1), (s * .2, 1.85)]; Q = Q if s < 0 else Q; pts = Q if sum((Q[(i + 1) % 6][0] - Q[i][0]) * (Q[(i + 1) % 6][1] + Q[i][1]) for i in range(6)) < 0 else Q[::-1]; K.prism('tomb', pts, .07, 0, 0, -.22)
    with K.at((10.6, 0, -6.0), yaw=-18):
        K.box('stoneb', 3.2, 2.6, 3, 0, 0, 0, skip='b'); K.prism('tombd', [(-1.8, 2.6), (1.8, 2.6), (0, 3.7)], 3.4, 0, 0, -1.7); [K.cyl('tomb', .15, 2.5, x, 0, 1.75, 12) for x in (-1.2, 1.2)]; K.box('tomb', 3.3, .24, .7, 0, 2.45, 1.7, bevel=.03); K.box('ironb', 1.1, 2.0, .08, 0, 0, 1.52); K.box('green', .05, 1.9, .02, 0, .05, 1.58); K.glow((0, 1.1, 1.9), '#7dffb0', 3.2, 2, .6); K.light('point', (0, 1.2, 2.2), '#7dffb0', 90, .3)
    deadtree(K, -10.8, -7.6, 7.2, r); deadtree(K, 8.6, -10.5, 7.8, r); deadtree(K, -5.2, -13.5, 7.5, r); deadtree(K, 14.5, -9, 7, r)
    # candles, pumpkins and lanterns
    for x, z in ((-4.5, -4.2), (-4.3, -4.15), (2.5, -4.2), (2.8, -4.25), (4.4, -4.15), (-2.7, -4.2), (-7.4, -4.2), (7.7, -4.2), (-5.0, -6.2), (3.2, -6.2)): h = r.uniform(.1, .26); K.cyl('candle', .04, h, x, 0, z, 8); K.ball('flame', .022, x, h + .04, z, 6, 1.8); K.glow((x, h + .05, z), '#ffb04a', .9, 2, .9)
    [K.light('point', (x, .35, z), '#ffa040', 16, .1) for x, z in ((-4.4, -4.0), (2.6, -4.0), (4.4, -4.0), (-7.4, -4.0), (7.7, -4.0))]
    for x, z, s in ((-6.9, -4.0, 1.), (-6.4, -3.9, .7), (3.6, -4.1, .85), (8.7, -4.0, 1.1)):
        with K.at((x, 0, z), yaw=r.uniform(-20, 20), scale=s): [K.ball('pump', .17, math.cos(a) * .11, .17, math.sin(a) * .11, 9, .95) for a in np.arange(0, 6.28, .9)]; K.cyl('moss', .025, .12, 0, .3, 0, 6); [K.add('flame', [(q - .045, .2, .285), (q + .045, .2, .285), (q, .27, .275)], [[0, 1, 2]], [[0, 0], [1, 0], [.5, 1]]) for q in (-.09, .09)]; K.add('flame', [(-.13, .15, .275), (.13, .15, .275), (.08, .08, .26), (-.08, .08, .26)], [[0, 2, 1], [0, 3, 2]], [[0, 1], [1, 1], [1, 0], [0, 0]]); K.glow((0, .18, .34), '#ffa030', 1.5, 2, .8)
    # ghosts
    for i, (x, y, z) in enumerate(((-3.4, 1.3, -7.6), (4.2, 1.5, -8.0), (-7.4, 1.8, -10.4), (7.2, 1.7, -12.4))):
        if 'ghost' not in K.mats:
            im = Image.new('RGBA', (256, 360), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([48, 20, 208, 200], fill=(190, 255, 220, 200)); d.polygon([(48, 110), (208, 110), (222, 330), (190, 296), (160, 340), (128, 300), (96, 340), (66, 296), (34, 330)], fill=(190, 255, 220, 170)); d.ellipse([86, 84, 114, 126], fill=(16, 60, 60, 235)); d.ellipse([142, 84, 170, 126], fill=(16, 60, 60, 235)); d.ellipse([114, 140, 142, 176], fill=(16, 60, 60, 235)); im = im.filter(ImageFilter.GaussianBlur(5)); K.picture('ghost', im, emit=1.1, alpha=2, double=True)
        K.push((x, y, z)); K.moving(f'gh{i}', kind='bob', amp=.22, speed=.9 + .2 * i, phase=i * 1.9); K.quad('ghost', (-.5, -.7, 0), (.5, -.7, 0), (.5, .7, 0), (-.5, .7, 0), uv=(0, 0, 1, 1)); K.moving(None); K.pop(); K.glow((x, y, z - .1), '#7dffb0', 2.6, 2, .4)
    for s in (-1, 1):
        for k in range(3): K.box('tomb', .5, .8, 1.15, s * 6.35, 0, -1.7 + 1.3 * k, bevel=.06); K.ball('moss', .2, s * 6.2, .8, -1.5 + 1.3 * k, 8, .4)
        K.lathe('ironb', [(.14, 0), (.12, .05), (.03, .1), (.03, .4)], s * 6.35, .8, .2, 6); K.ball('flame', .07, s * 6.35, 1.3, .2, 8); K.glow((s * 6.35, 1.3, .3), '#ffb04a', 2.2, 2, .8); K.light('point', (s * 5.9, 1.6, .4), '#ffa84a', 50, .15)
    K.light('sun', (0, 10, 0), '#b8d8ff', 1.7, .06, to=(2.2, -.5, 8.8)); K.light('area', (0, 6.5, 4.5), '#e0f0ff', 340, w=13, h=2, to=(0, 0, 0)); K.light('area', (-10, 4, 4), '#ffa040', 130, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 4, 4), '#6fffb0', 130, w=2, h=2, to=(4, 0, 0))
    return K
