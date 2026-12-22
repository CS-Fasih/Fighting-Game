from common import *
def speaker(K, x, y, z, w=1.2, h=1.5, yaw=0):
    with K.at((x, y, z), yaw=yaw):
        K.box('cab', w, h, .8, 0, 0, 0, bevel=.03)
        for yy, q in ((h * .3, w * .36), (h * .76, w * .2)):
            K.push((0, yy, .4), pitch=90); K.lathe('coneout', [(q, 0), (q, .035), (q * .93, .05), (q * .88, .03)], 0, 0, 0, 24); K.lathe('conein', [(q * .88, .03), (q * .8, .036), (q * .34, -.07)], 0, 0, 0, 24); K.lathe('conecap', [(q * .34, -.07), (q * .3, -.03), (q * .16, .0), (0.001, .012)], 0, 0, 0, 16); K.pop()
def build():
    K = Kit('club', 11); basics(K); m = K.mat; r = K.rng
    m('floor', 'Marble006', '#a99ad8', 2.4, rough=.15); m('cab', 'Rubber004', '#3a3550', 1.2); m('coneout', None, '#6d6788'); m('conein', None, '#26222f', double=True); m('conecap', None, '#474057'); m('wallk', 'Concrete031', '#5a4488', 3); m('stage', 'Planks023A', '#6a58a0', 2); m('trussm', 'Metal032', '#a8a0c8', 1.4); m('pinkl', None, '#ff4fd0', emit=6.); m('cyanl', None, '#48e8ff', emit=6.); m('vio', None, '#9a5bff', emit=5.); m('curtain', 'Fabric030', '#7a3a9a', 1.5); K.mats['conein']['double'] = True
    K.sky = dict(top='#0a0418', mid='#14082c', low='#1c0c3c', ambient='#3a1c78', power=.5, stars=0); K.fog = dict(color='#241048', near=13, far=46); K.floor = dict(mat='floor', wet=.75, size=2.4)
    K.plane('floor', -18, 18, -16, 9)
    # glowing dance floor tiles
    cols = ['#ff3fa4', '#48d8ff', '#9a5bff', '#ffd23f', '#3f6bff', '#ff6a3a']
    for i, c in enumerate(cols):
        im = Image.new('RGB', (128, 128), '#120a24'); d = ImageDraw.Draw(im); [d.rounded_rectangle([6 + q, 6 + q, 122 - q, 122 - q], 14, fill=tuple(int(v * (.18 + .5 * q / 58)) for v in hexc(c))) for q in range(0, 58, 2)]; K.picture(f'ft{i}', im, emit=.62)
    for ix in range(-6, 6):
        for iz in range(4): c = r.randrange(6); K.quad(f'ft{c}', (ix * 1.0 + .03, .012, -4.4 + iz + .97), (ix + .97, .012, -4.4 + iz + .97), (ix + .97, .012, -4.4 + iz + .03), (ix + .03, .012, -4.4 + iz + .03), uv=(0, 0, 1, 1))
    [K.box('trussm', 12.1, .03, .05, 0, 0, z) for z in (-4.42, -.38)]
    # stage, DJ booth, screen
    K.box('stage', 13, .9, 5, 0, 0, -8.6); K.box('vio', 13, .06, .05, 0, .8, -6.08); K.box('cab', 13, .7, .04, 0, .04, -6.08); [K.box('stage', 1.6, .3 * (k + 1), .34, 4.6, 0, -5.3 - .3 * k) for k in range(2)]
    with K.at((0, .9, -7.6)):
        K.box('cab', 3.8, 1.05, 1.0, 0, 0, 0, bevel=.05); sg = K.sign('LULL', 3.4, .82, '#0b0618', '#48e8ff', emit=3., neon=True); K.board(sg, 3.4, .82, 0, .1, .52, d=.05); K.glow((0, .5, .9), '#48e8ff', 4.4, 0, .6); K.box('trussm', 3.6, .05, .9, 0, 1.05, 0); [K.cyl('black', .24, .03, x, 1.1, 0, 22) or K.cyl('trussm', .2, .035, x, 1.1, 0, 20) or K.cyl('pinkl', .05, .04, x, 1.1, 0, 10) for x in (-1.1, 1.1)]; K.box('black', .8, .06, .6, 0, 1.1, 0); [K.box(r.choice(['pinkl', 'cyanl', 'gold', 'vio']), .05, .02, .05, -.32 + .13 * i, 1.16, -.2 + .13 * j) for i in range(6) for j in range(4)]
    W, H = 1024, 420; im = Image.new('RGB', (W, H), '#0a0620'); d = ImageDraw.Draw(im); n = 40
    for i in range(n):
        v = (.35 + .6 * abs(math.sin(i * .37) * math.cos(i * .13 + 1))) * H * .9
        for q in range(0, int(v), 14): t = q / H; c = tuple(int(a * (1 - t) + b * t) for a, b in zip((90, 80, 255), (255, 70, 190))); d.rectangle([i * W / n + 3, H - q - 11, (i + 1) * W / n - 3, H - q], fill=c)
    for rr in range(3): d.ellipse([W / 2 - 150 + rr * 26, H * .42 - 150 + rr * 26, W / 2 + 150 - rr * 26, H * .42 + 150 - rr * 26], outline='#ffffff' if rr == 0 else '#48e8ff', width=6)
    d.text((W / 2, H * .42), 'zZz', font=fnt('Bungee', 90), fill='#ffffff', anchor='mm'); K.picture('screen', im, emit=2.); K.board('screen', 9.4, 3.85, 0, 1.5, -10.6, d=.2, frame='black'); K.light('area', (0, 3.4, -10.2), '#a060ff', 380, w=9, h=3.6, to=(0, .4, 0)); K.glow((0, 3.4, -10), '#9a5bff', 12, 0, .35)
    for s in (-1, 1):
        for k in range(3): speaker(K, s * 5.3, .9 + 1.52 * k, -7.2, 1.35, 1.5, -s * 14)
        speaker(K, s * 7.1, 0, -5.8, 1.7, 1.9, -s * 22); speaker(K, s * 7.2, 1.92, -5.9, 1.5, 1.5, -s * 22)
        for k in range(2): K.box('pinkl' if s < 0 else 'cyanl', .06, 4.4, .06, s * (3.95 + .0 * k), .9, -7.4) if k == 0 else None
        K.glow((s * 3.95, 3, -7.1), '#ff4fd0' if s < 0 else '#48e8ff', 3.6, 0, .5)
        K.quad('wallk', *(((-16, 0, 6), (-16, 0, -13), (-16, 7.4, -13), (-16, 7.4, 6)) if s < 0 else ((16, 0, -13), (16, 0, 6), (16, 7.4, 6), (16, 7.4, -13))))
    K.quad('curtain', (-16, 0, -11.2), (16, 0, -11.2), (16, 7.4, -11.2), (-16, 7.4, -11.2)); K.quad('wallk', (-16, 7.4, -12), (16, 7.4, -12), (16, 7.4, 6), (-16, 7.4, 6))
    # light rigs with moving heads
    for z in (-3.2, -6.6): truss(K, 'trussm', -9, 9, 5.5, z, .5, .8, .035); truss(K, 'trussm', -9, 9, 5.5, z - .5, .5, .8, .035)
    hc = ['#ff4fd0', '#48e8ff', '#ffd23f', '#9a5bff', '#ff6a3a', '#5effa0']
    for i, x in enumerate((-7.4, -4.6, -1.6, 1.6, 4.6, 7.4)):
        c = hc[i]; K.push((x, 5.35, -3.4)); K.box('black', .3, .16, .3, 0, 0, 0); K.moving(f'head{i}', kind='swing', axis='z', amp=.5, speed=.7 + .13 * i, phase=i * 1.3); K.cyl('black', .13, .34, 0, -.42, 0, 14); n = f'hb{i}'; K.mat(n, None, c, emit=8.); K.cyl(n, .11, .02, 0, -.44, 0, 14); K.moving(None); K.pop(); K.cone((x, 4.95, -3.4), c, 4.9, 1.15, .34); K.glow((x, 4.9, -3.4), c, 2.6, 0, .9); K.light('spot', (x, 4.9, -3.4), c, 500, .1, to=(x * .7, 0, -1.5), spot=44)
    with K.at((0, 5.0, -4.9)):                                     # mirror ball
        K.tube('black', [(0, .5, 0), (0, 1.2, 0)], .015, 4); K.moving('ball', kind='spin', axis='y', speed=.7); im = Image.new('RGB', (256, 128)); d = ImageDraw.Draw(im); [d.rectangle([x * 8, y * 8, x * 8 + 6, y * 8 + 6], fill=r.choice(['#ffffff', '#c8b8ff', '#8a7ad0', '#48405f', '#ff9ad8', '#9af0ff'])) for x in range(32) for y in range(16)]; K.picture('mirr', im, emit=1.1); K.mats['mirr']['size'] = 3.2; K.ball('mirr', .5, 0, 0, 0, 22); K.moving(None); K.glow((0, 0, .4), '#e0d0ff', 3., 1, .7)
    # bar on the right, seats on the left
    with K.at((12.2, 0, -4.4), yaw=-38): K.box('cab', 5, 1.05, .6, 0, 0, 0, bevel=.03); K.box('trussm', 5.2, .06, .8, 0, 1.05, 0); K.box('cyanl', 5, .04, .03, 0, .12, .31); [K.box('trussm', 4.8, .04, .26, 0, 1.6 + .5 * k, -1.5) for k in range(3)]; [K.cyl(r.choice(['pinkl', 'cyanl', 'gold', 'vio', 'glassd', 'red']), .045, .26 + .1 * r.random(), -2.3 + .2 * i, 1.64 + .5 * k, -1.5, 8) for k in range(3) for i in range(23) if r.random() < .8]; [stool(K, x, .8, 'pinkl', .74) for x in (-1.6, -.4, .9)]; K.glow((0, 2.3, -1.2), '#48e8ff', 6, 0, .4); K.light('area', (0, 2.6, -1.1), '#60e0ff', 90, w=4.6, h=1, to=(0, .8, .4))
    with K.at((-12.2, 0, -4.6), yaw=38): K.box('curtain', 4.6, .45, 1.0, 0, 0, 0, bevel=.08); K.box('curtain', 4.6, 1.2, .3, 0, 0, -.55, bevel=.08); K.cyl('trussm', .4, .04, 0, .6, 1.1, 18); K.cyl('trussm', .04, .6, 0, 0, 1.1, 8); K.box('pinkl', 4.6, .04, .03, 0, .06, .52); K.glow((0, .4, .9), '#ff4fd0', 4, 0, .4)
    for s in (-1, 1):
        for k in range(4): K.cyl('trussm', .05, .95, s * 6.3, 0, -1.9 + 1.15 * k, 10); K.cyl('trussm', .16, .03, s * 6.3, 0, -1.9 + 1.15 * k, 16)
        [K.cable('curtain', (s * 6.3, .9, -1.9 + 1.15 * k), (s * 6.3, .9, -.75 + 1.15 * k), .16, .025) for k in range(3)]
    K.light('area', (0, 6.6, 4.5), '#ead8ff', 330, w=12, h=2, to=(0, 0, 0)); K.light('area', (-10, 4, 4), '#ff4fd0', 200, w=2, h=2.4, to=(-4, 0, 0)); K.light('area', (10, 4, 4), '#40d8ff', 200, w=2, h=2.4, to=(4, 0, 0)); [K.light('point', (x, .5, -2.4), '#b070ff', 30, .6) for x in (-4, 0, 4)]
    for x in np.arange(-6.2, 6.3, .78):
        for z in (-4.95, -5.45): K.people((float(x) + r.uniform(-.16, .16) + (.36 if z < -5 else 0), 0, z), r.uniform(-20, 20)) if not (4 < x < 5.4) else None
    for x, z in ((-8.6, -3.6), (-9.4, -3.9), (8.6, -3.5), (9.5, -3.9), (-8.9, -4.7), (9.0, -4.8)): K.people((x, 0, z), 30 if x < 0 else -30)
    return K
