from common import *
def tram(K, name, L=11., livery='#c8322a', num='12', moving=None, lit=True):
    """a tram, side view toward the camera, wheels on the ground at the origin"""
    r = random.Random(num); nm = 'tram' + name
    if nm not in K.mats:
        W, H = 1536, 420; im = Image.new('RGB', (W, H), livery); win = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); w2 = ImageDraw.Draw(win); d.rectangle([0, H * .60, W, H * .66], fill='#f2e6cf'); d.rectangle([0, 0, W, H * .10], fill='#f2e6cf'); f = fnt('Bungee', 58)
        for i in range(8):
            x = W * (.045 + i * .118); dr = i in (2, 5); w = W * .095
            if dr: d.rounded_rectangle([x, H * .16, x + w, H * .96], 10, fill='#3a1512'); w2.rounded_rectangle([x + 8, H * .20, x + w / 2 - 4, H * .74], 8, fill='#ffd694'); w2.rounded_rectangle([x + w / 2 + 4, H * .20, x + w - 8, H * .74], 8, fill='#ffd694')
            else: d.rounded_rectangle([x, H * .18, x + w, H * .55], 12, fill='#2a1010'); w2.rounded_rectangle([x + 7, H * .20, x + w - 7, H * .53], 9, fill='#ffd694'); [w2.ellipse([x + w * q - 13, H * .33, x + w * q + 13, H * .43], fill='#5a3a28') or w2.rounded_rectangle([x + w * q - 20, H * .42, x + w * q + 20, H * .53], 8, fill='#5a3a28') for q in (.3, .7) if r.random() < .55]
        d.text((W * .5, H * .8), 'GATE 12 LINE', font=f, fill='#f2e6cf', anchor='mm'); [d.ellipse([W * q - 34, H * .8 - 34, W * q + 34, H * .8 + 34], fill='#f2e6cf') or d.text((W * q, H * .8), num, font=fnt('Bungee', 40), fill=livery, anchor='mm') for q in (.05, .95)]
        K.picture(nm, im); K.picture(nm + 'w', win, emit=1.5, alpha=1); K.mat(nm + 'c', 'PaintedMetal012', livery, 2)
    K.quad(nm, (-L / 2, .45, 1.2), (L / 2, .45, 1.2), (L / 2, 3.15, 1.2), (-L / 2, 3.15, 1.2), uv=(0, 0, 1, 1)); K.quad(nm + 'w', (-L / 2, .45, 1.215), (L / 2, .45, 1.215), (L / 2, 3.15, 1.215), (-L / 2, 3.15, 1.215), uv=(0, 0, 1, 1)); K.light('area', (0, 2.2, 1.5), '#ffd694', 45, w=L * .9, h=.8, to=(0, .8, 5)) if name == 'a' else None; K.box(nm + 'c', L, 2.7, 2.35, 0, .45, 0, skip='fb'); K.box('acwhite', L - .4, .22, 2.0, 0, 3.15, 0, bevel=.08); K.box('dark', L - .2, .3, 2.1, 0, .18, 0); [K.cyl('steel', .33, .14, x, .33, 1.02, 16, axis='z') for x in (-L * .36, -L * .24, L * .24, L * .36)]; K.box('acwhite', 1.6, .3, 1.2, -1.8, 3.37, 0, bevel=.04); K.tube('dark', [(1, 3.37, 0), (.2, 4.1, 0), (.9, 4.75, 0)], .03, 5); K.box('dark', .08, .04, 1.4, .9, 4.74, 0)
    for s in (-1, 1): K.box(nm + 'c', .35, 2.4, 2.1, s * (L / 2 + .12), .5, 0, bevel=.12); K.ball('bulbw', .09, s * (L / 2 + .3), .95, .75, 8); K.glow((s * (L / 2 + .3), .95, .8), '#ffe9c0', 1.6)
def build():
    K = Kit('depot', 12); basics(K); m = K.mat; r = K.rng
    m('floor', 'Concrete036', '#8f94ad', 3.2, rough=.3); m('brick', 'Bricks089', '#a9a4b8', 2.6); m('iron', 'PaintedMetal006', '#5f8f8a', 1.8); m('beam', 'PaintedMetal012', '#3f5a74', 1.8); m('platform', 'PavingStones128', '#b9b9c9', 2.); m('warn', 'PaintedMetal016', '#ffffff', 1.0); m('roofm', 'CorrugatedSteel009', '#5c6b88', 2.); m('bench', 'WoodFloor040', '#d9a06a', 1.2)
    W = rooms(K, cols=3, rows=3, seed=2)
    K.sky = dict(top='#0a1130', mid='#1d2d63', low='#4a5a8c', ambient='#34477e', power=.6, stars=0); K.fog = dict(color='#26345f', near=14, far=70); K.floor = dict(mat='floor', wet=1., normal='Concrete036', size=3.2)
    K.plane('floor', -24, 24, -30, 9)
    for z in (-1.35, -2.75, -6.0, -7.4, -11.4, -12.8): K.box('steel', 48, .025, .07, 0, 0, z); K.box('dark', 48, .012, .1, 0, 0, z + .1)
    with K.at((-3.2, 0, -6.7)): tram(K, 'a', 11.5, '#c8322a', '12')
    with K.at((0, 0, -12.1)): K.moving('pass', kind='pass', every=17., time=5.5, **{'from': 34., 'to': -34.}, phase=9.); tram(K, 'b', 11.5, '#1f7a6a', '7'); K.moving(None)
    # platform on the right with benches, clock and gate
    K.box('platform', 12, .3, 3.2, 10.2, 0, -5.8); K.box('warn', 12, .305, .22, 10.2, 0, -4.3)
    for x in (6.6, 10.4): K.box('bench', 1.9, .06, .45, x, .74, -5.9); K.box('bench', 1.9, .4, .05, x, .85, -6.12); [K.box('iron', .06, .44, .4, x + q, .3, -5.9) for q in (-.8, .8)]
    with K.at((8.5, .3, -5.1)): K.tube('iron', [(0, 0, 0), (0, 2.7, 0)], .06, 8); K.cyl('iron', .46, .16, 0, 3.05, -.08, 26, axis='z'); K.board(face(K), .78, .78, 0, 2.66, .09, d=.02); K.glow((0, 3.05, .3), '#fff0c8', 1.8, 0, .5); K.lathe('iron', [(.0, 0), (.16, 0), (.12, .12), (.07, .2)], 0, 0, 0, 12)
    vending(K, 12.9, -5.7); [K.box('iron', .5, 1.05, .34, 3.4 + .95 * k, 0, -4.9, bevel=.04) for k in range(3)]; [K.box('glassc', .3, .05, .12, 3.4 + .95 * k, 1.05, -4.85) for k in range(3)]; [K.tube('steel', [(3.65 + .95 * k, .8, -4.75), (4.1 + .95 * k, .8, -4.75)], .025, 6) for k in range(2)]
    sg = K.sign('GATE 12', 3.6, .8, '#10204a', '#ffd23f', emit=1.9); K.board(sg, 3.6, .8, 4.6, 3.05, -4.95, frame='dark'); [K.tube('dark', [(4.6 + q, 3.85, -4.95), (4.6 + q, 5.6, -4.95)], .02, 4) for q in (-1.5, 1.5)]; K.glow((4.6, 3.45, -4.6), '#ffd23f', 4.2, 0, .45); K.light('area', (4.6, 3.4, -4.7), '#ffd98a', 60, w=3.2, h=.6, to=(4.6, .5, 0))
    sg = K.sign('STAND CLEAR OF THE DOORS', 5.6, .42, '#1c3c8c', '#ffe08a', emit=1.4); K.board(sg, 5.6, .42, -4.2, 3.95, -5.0, frame='dark'); [K.tube('dark', [(-4.2 + q, 4.37, -5), (-4.2 + q, 5.6, -5)], .02, 4) for q in (-2.4, 2.4)]
    # hall: columns, trusses, roof lights, back wall with arches
    for x in (-14.5, -8.6, 1.6, 8.6, 14.5):
        for z in (-9.4,): K.box('beam', .26, 5.7, .26, x, 0, z, bevel=.03); K.box('concrete', .5, .4, .5, x, 0, z, bevel=.04); [K.tube('beam', [(x, 4.6, z), (x + s * 1.1, 5.7, z)], .05, 5) for s in (-1, 1)]; K.box('warn', .28, .9, .28, x, .4, z)
    for z in (-4.0, -9.4, -14.5): truss(K, 'beam', -20, 20, 5.6, z, .9, 1.35, .05)
    for x in range(-18, 19, 6): K.box('beam', .12, .16, 18, x, 6.5, -8.5)
    K.quad('roofm', (-22, 6.8, -17), (22, 6.8, -17), (22, 7.6, 2), (-22, 7.6, 2)); H = [(-15 + 6 * k, 0, 3.6, 4.2) for k in range(6)]; K.wall('brick', 44, 7.2, 0, 0, -16.5, holes=H); [K.box('iron', 3.7, .12, .14, h[0], 2.6, -16.5) for h in H]
    for k, h in enumerate(H):
        [K.box('iron', .07, 4.2, .1, h[0] + q, 0, -16.55) for q in (-1.2, 0, 1.2)]; K.box('dark', 3.6, .1, .1, h[0], 4.15, -16.5)
    for i, (x, z, w, d, h) in enumerate(((-26, -44, 13, 8, 19), (-12, -50, 11, 8, 25), (3, -46, 12, 8, 21), (17, -52, 12, 8, 27), (30, -44, 13, 8, 20))): tower(K, x, z, w, d, h, i, lit=1.5)
    for x in (-10.5, -5, .6, 6.2, 11.6):
        K.lampcone('iron', 'bulbw', x, 4.5, -4.0, 1.2, '#ffd9a0', .34); K.cone((x, 4.5, -4), '#ffcf90', 4.4, 1.7, .2); K.light('spot', (x, 4.4, -4), '#ffd296', 420, .1, to=(x, 0, -3.4), spot=95); K.lampcone('iron', 'bulbc', x + 2.8, 4.6, -9.4, 1.0, '#a8c8ff', .3); K.light('point', (x + 2.8, 4.3, -9.2), '#9fc0ff', 90, .1)
    # clutter and the ends of the ring
    for s in (-1, 1):
        for k in range(3): K.box('concrete', .42, .8, 1.35, s * 6.25, 0, -1.7 + 1.45 * k, bevel=.09); K.box('warn', .44, .3, 1.2, s * 6.25, .3, -1.7 + 1.45 * k)
    for x, z in ((-6.9, -4.2), (-7.6, -3.9), (2.2, -4.3), (6.0, -3.7)): K.cyl('black', .19, .03, x, 0, z, 4 * 4); K.cyl('red', .14, .5, x, .03, z, 14, r2=.03); K.cyl('white', .1, .1, x, .22, z, 14, r2=.075, caps=False)
    K.box('beam', 1.5, 1.4, .8, -11.8, 0, -4.4, bevel=.04); K.board(poster(K, 'pw', 'MIND THE FISTS', 'GATE 12 TRANSIT', '#0f1e4a', '#ffffff', '#ffb52e', art='fist'), .74, 1.04, -11.8, .25, -3.98, d=.02); [K.board(poster(K, f'pp{i}', a, b, c, '#ffffff', e, art='star'), .8, 1.12, x, 1.2, -4.66 - 4.74 + .16, d=.02) for i, (x, a, b, c, e) in enumerate(((-8.6, 'LOST: ONE TOOTH', 'ASK AT THE GATE', '#7a1f2a', '#ffd23f'), (8.6, 'NIGHT LINE 7', 'RUNS TILL SUNRISE', '#0f5a52', '#5ef2ff')))]
    K.light('area', (0, 6.2, 4), '#ffe4c4', 380, w=13, h=2, to=(0, 0, 0)); K.light('area', (-10, 5, 4), '#ff9a4a', 110, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 5, 4), '#5a9aff', 150, w=2, h=2, to=(4, 0, 0)); K.light('area', (0, 5.5, -14), '#6a90ff', 200, w=26, h=2, to=(0, 0, -9))
    for x, z in ((6.2, -5.2), (7.4, -5.5), (9.4, -5.3), (11.4, -5.4), (10.6, -5.0), (2.6, -5.6), (-9.7, -4.6), (-10.6, -4.9), (13.4, -4.9)): K.people((x, .3 if x > 4.4 else 0, z), r.uniform(-14, 14))
    return K
def face(K):
    im = Image.new('RGB', (256, 256), '#fff6dc'); d = ImageDraw.Draw(im); d.ellipse([6, 6, 250, 250], outline='#22305a', width=9)
    for i in range(12): a = i * math.pi / 6; d.line([(128 + 92 * math.sin(a), 128 - 92 * math.cos(a)), (128 + 108 * math.sin(a), 128 - 108 * math.cos(a))], fill='#22305a', width=8)
    d.line([(128, 128), (128, 60)], fill='#22305a', width=11); d.line([(128, 128), (160, 48)], fill='#c8322a', width=6); return K.picture('clockface', im, emit=1.5)
