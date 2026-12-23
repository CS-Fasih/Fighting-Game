from common import *
def build():
    K = Kit('doors', 23); basics(K); m = K.mat; r = K.rng
    m('floor', 'WoodFloor051', '#d9a868', 2.6, rough=.3); m('goldt', 'Metal048A', '#e8b64a', 1.2, metal=1.); m('panelw', 'Wood060', '#8a5a34', 2.); m('wallg', None, '#174a3e'); m('ceilg', None, '#0f3028'); m('rug', None, '#7a1f2a'); K.mats['woodd']['tint'] = '#a07850'
    W, H = 512, 512; im = Image.new('RGB', (W, H), '#16483c'); d = ImageDraw.Draw(im)
    for i in range(4):
        for j in range(4):
            cx, cy = (i + .5 * (j % 2) + .5) * W / 4, (j + .5) * H / 4
            for ox in (0, -W, W): d.ellipse([cx + ox - 26, cy - 34, cx + ox + 26, cy + 18], outline='#c79a3e', width=4); d.ellipse([cx + ox - 10, cy - 18, cx + ox + 10, cy + 2], fill='#c79a3e'); d.polygon([(cx + ox - 7, cy), (cx + ox + 7, cy), (cx + ox + 11, cy + 44), (cx + ox - 11, cy + 44)], fill='#c79a3e')
    for x in range(0, W, W // 4): d.line([(x, 0), (x, H)], fill='#1d5a4b', width=5)
    K.picture('paper', im); K.mats['paper']['size'] = 1.7; W2 = 1024; im = Image.new('RGB', (W2, 256), '#7a1a28'); d = ImageDraw.Draw(im); d.rectangle([0, 10, W2, 26], fill='#d9a63c'); d.rectangle([0, 230, W2, 246], fill='#d9a63c'); [d.polygon([(x, 128), (x + 32, 84), (x + 64, 128), (x + 32, 172)], fill='#d9a63c') or d.polygon([(x + 12, 128), (x + 32, 100), (x + 52, 128), (x + 32, 156)], fill='#1c5a4a') for x in range(0, W2, 64)]; K.picture('runner', im)
    K.sky = dict(top='#0c2a24', mid='#174a3e', low='#c79a3e', ambient='#3a7a66', power=.6, stars=0); K.fog = dict(color='#1d4a3c', near=14, far=60); K.floor = dict(mat='floor', wet=.55, size=2.6)
    K.plane('floor', -20, 20, -26, 9); [K.quad('runner', (x, .012, -.9), (x + 6.4, .012, -.9), (x + 6.4, .012, -2.5), (x, .012, -2.5), uv=(0, 0, 1, 1)) for x in (-16, -9.6, -3.2, 3.2, 9.6)]
    cols = {'dred': '#b8321f', 'dteal': '#1f8f86', 'dyel': '#e0a92a', 'dpink': '#d85a8a', 'dblue': '#2f63b8', 'dgrn': '#4f9a3a', 'dpur': '#6f4ab0', 'dwht': '#e9e2d0', 'dorg': '#e0702a'}; [m(k, 'PaintedPlaster017', v, 2.) for k, v in cols.items()]; D = list(cols)
    # what waits behind the doors
    beh = []
    for i, (a, b, kind) in enumerate((('#ffe9a8', '#ff9a3a', 'sun'), ('#7fe0ff', '#1f5fd0', 'sea'), ('#ffb0e0', '#a03ad0', 'star'), ('#c8ffb0', '#1f8a5a', 'sun'), ('#fff6e0', '#ffc85a', 'none'))):
        im = Image.new('RGB', (128, 256)); d = ImageDraw.Draw(im); A, Bb = np.array(hexc(a), float), np.array(hexc(b), float); [d.line([(0, y), (128, y)], fill=tuple(int(q) for q in A * (1 - y / 255) + Bb * (y / 255))) for y in range(256)]
        if kind == 'sun': d.ellipse([30, 60, 98, 128], fill='#ffffff')
        if kind == 'sea': [d.arc([x, 170 + 16 * k, x + 32, 186 + 16 * k], 180, 360, fill='#ffffff', width=3) for k in range(4) for x in range(-16 * (k % 2), 128, 32)]
        if kind == 'star': [d.regular_polygon((r.randrange(10, 118), r.randrange(10, 240), r.randrange(3, 9)), 4, fill='#ffffff') for _ in range(18)]
        beh.append(K.picture(f'beh{i}', im, emit=1.15))
    # back wall, two floors of doors with a gallery
    K.quad('paper', (-18, 1.0, -7), (18, 1.0, -7), (18, 8.2, -7), (-18, 8.2, -7)); K.box('panelw', 36, 1.0, .1, 0, 0, -7); K.box('goldt', 36, .06, .16, 0, 1.0, -6.98); [K.box('woodd', 1.1, .62, .03, -17.2 + 1.35 * k, .2, -6.93) for k in range(27)]
    P = [K.sign(t, .3, .16, '#e8b64a', '#22180a', emit=0., px=300) for t in ('13', '7B', 'NO', '404', 'EXIT', '1/2', '12', 'IN', 'OUT', '99')]; i = 0
    for k, x in enumerate((-12.4, -9.9, -7.4, -4.9, -2.4, 2.4, 4.9, 7.4, 9.9, 12.4)):
        mv = k in (1, 3, 6, 8); door(K, D[k % 9], x, 0, -6.9, 1.15, 2.35, 'goldt', open_=62 if mv else 0, glow=beh[k % 5] if mv else None, name=f'dr{k}' if mv else None, plate=P[k], phase=k * .37); mv and (K.glow((x, 1.3, -6.5), ['#ffd98a', '#8fe0ff', '#ffb0e0'][k % 3], 2.6, 0, .5), K.light('area', (x, 1.3, -6.8), ['#ffd98a', '#8fe0ff', '#ffb0e0'][k % 3], 40, w=.8, h=1.8, to=(x, .8, 0)))
        if k in (0, 2, 4, 5, 7, 9): xx = x + 1.25; K.tube('goldt', [(xx, 2.0, -6.9), (xx, 2.0, -6.7), (xx, 2.12, -6.66)], .02, 6); K.lathe('glassw', [(.05, 0), (.13, .16), (.12, .17)], xx, 2.1, -6.64, 12); K.glow((xx, 2.25, -6.5), '#ffd08a', 1.7, 0, .7); K.light('point', (xx, 2.3, -6.45), '#ffc070', 34, .12)
    # the big double door in the middle
    with K.at((0, 0, -6.9)): K.box('goldt', 2.9, .16, .5, 0, 0, .3); [door(K, 'dred', s * .62, .16, .06, 1.2, 2.9, 'goldt') for s in (-1, 1)]; sg = K.sign('NO WAY OUT', 2.8, .5, '#143c32', '#ffd23f', emit=2.0, neon=True); K.board(sg, 2.8, .5, 0, 3.25, .2, d=.08, frame='goldt'); K.glow((0, 3.5, .5), '#ffd23f', 3.4, 0, .5); K.light('area', (0, 3.4, .5), '#ffd98a', 60, w=2.6, h=.5, to=(0, .4, 4))
    K.box('panelw', 36, .3, 1.8, 0, 4.0, -6.2); K.box('goldt', 36, .06, .06, 0, 4.12, -5.28); K.push((0, 4.3, -5.4)); [K.box('goldt', .05, .95, .05, -17.6 + 1.6 * k, 0, 0) for k in range(23)]; K.box('panelw', 35.4, .07, .1, 0, .95, 0); [K.lathe('goldt', [(.012, 0), (.035, .2), (.012, .45), (.035, .7), (.012, .95)], -17.4 + .4 * k, 0, 0, 5) for k in range(88) if k % 4]; K.pop()
    for k, x in enumerate((-11, -8.4, -5.8, -3.2, 0, 3.2, 5.8, 8.4, 11)): door(K, D[(k * 4 + 3) % 9], x, 4.3, -6.9, 1.1, 2.2, 'goldt', open_=50 if k in (2, 7) else 0, glow=beh[(k + 2) % 5] if k in (2, 7) else None, name=f'du{k}' if k in (2, 7) else None, phase=k * .51)
    # doors that float where no door should be
    for k, (x, y, z, yaw, roll) in enumerate(((-7.0, 2.5, -4.2, 24, 10), (6.6, 2.7, -4.4, -28, -9), (-10.8, 3.2, -3.4, 38, -14), (10.6, 3.3, -3.6, -36, 12), (-2.8, 4.7, -4.9, 14, -20), (3.2, 5.0, -5.0, -18, 16))):
        K.push((x, y, z), yaw=yaw, roll=roll); K.moving(f'fl{k}', kind='bob', amp=.13, speed=.6 + .1 * k, phase=k * 1.3); door(K, D[(k * 2 + 1) % 9], 0, -1.05, 0, 1.0, 2.1, 'goldt', open_=0, plate=P[(k + 3) % 10]); K.quad('panelw', (.5, -1.05, -.04), (-.5, -1.05, -.04), (-.5, 1.05, -.04), (.5, 1.05, -.04)); K.moving(None); K.pop()
    # keys on strings and chandeliers
    for k in range(26):
        x, z = r.uniform(-12, 12), r.uniform(-6.2, -3.2); L = r.uniform(1.6, 3.6); s = r.uniform(.8, 1.4); K.push((x, 7.6, z)); K.moving(f'key{k}', kind='swing', axis='z', amp=.08, speed=1 + r.random(), phase=r.random() * 6); K.tube('goldt', [(0, 0, 0), (0, -L, 0)], .006, 3); K.tube('goldt', [(math.cos(a) * .07 * s, -L - .07 * s + math.sin(a) * .07 * s, 0) for a in np.linspace(0, 2 * math.pi, 10, endpoint=False)], .014 * s, 5, closed=True); K.box('goldt', .022 * s, .22 * s, .02 * s, 0, -L - .36 * s, 0); K.box('goldt', .07 * s, .03 * s, .02 * s, .035 * s, -L - .35 * s, 0); K.box('goldt', .05 * s, .03 * s, .02 * s, .03 * s, -L - .29 * s, 0); K.moving(None); K.pop()
    for x in (-7.6, 0, 7.6):
        with K.at((x, 5.6, -3.4)): K.tube('goldt', [(0, 0, 0), (0, 2.4, 0)], .02, 5); K.lathe('goldt', [(.02, .5), (.08, .4), (.04, .2), (.12, .05), (.03, -.1)], 0, 0, 0, 10); [K.tube('goldt', [(0, .1, 0), (math.cos(a) * .4, -.08, math.sin(a) * .4), (math.cos(a) * .72, .1, math.sin(a) * .72)], .018, 5) or K.cyl('white', .025, .16, math.cos(a) * .72, .1, math.sin(a) * .72, 6) or K.ball('bulbw', .035, math.cos(a) * .72, .3, math.sin(a) * .72, 6, 1.6) for a in np.arange(0, 6.28, .785)]; K.glow((0, .3, 0), '#ffd08a', 3.6, 0, .8); K.light('point', (0, .1, 0), '#ffcf8a', 260, .5)
    K.quad('ceilg', (-18, 7.9, -7.2), (18, 7.9, -7.2), (18, 7.9, 4), (-18, 7.9, 4))
    for s in (-1, 1): K.quad('paper', *(((-15.5, 0, 6), (-15.5, 0, -7), (-15.5, 8, -7), (-15.5, 8, 6)) if s < 0 else ((15.5, 0, -7), (15.5, 0, 6), (15.5, 8, 6), (15.5, 8, -7))))
    for s in (-1, 1): [K.box('panelw', .5, .9, 1.0, s * 6.3, 0, -1.7 + 1.5 * k, bevel=.04) or K.ball('goldt', .16, s * 6.3, 1.02, -1.7 + 1.5 * k, 12) for k in range(3)]; [K.cable('rug', (s * 6.3, .8, -1.7 + 1.5 * k), (s * 6.3, .8, -.2 + 1.5 * k), .2, .035) for k in range(2)]
    K.light('area', (0, 7, 4.4), '#fff0cc', 420, w=13, h=2, to=(0, 0, 0)); K.light('area', (-10, 5, 4), '#ffb040', 130, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 5, 4), '#40e0a8', 150, w=2, h=2, to=(4, 0, 0))
    for x, z, y in ((-8.6, -5.7, 4.3), (-6.9, -5.7, 4.3), (-4.4, -5.7, 4.3), (-1.4, -5.7, 4.3), (1.6, -5.7, 4.3), (4.6, -5.7, 4.3), (7.1, -5.7, 4.3), (9.6, -5.7, 4.3), (-1.7, -5.2, 0), (1.9, -5.1, 0), (-6.1, -5.6, 0), (6.2, -5.5, 0)): K.people((x, y, z), r.uniform(-14, 14))
    return K
