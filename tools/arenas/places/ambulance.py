from common import *
def van(K, name, x, z, yaw):
    if 'vanside' not in K.mats:
        for f in (0, 1):
            W, H = 1100, 440; im = Image.new('RGB', (W, H), '#f3f5f2'); d = ImageDraw.Draw(im); d.rectangle([0, H * .56, W, H * .78], fill='#d9f23a'); [d.rectangle([W * i / 11, H * (.56 if i % 2 else .67), W * (i + 1) / 11, H * (.67 if i % 2 else .78)], fill='#1f9a55') for i in range(11)]; t = 'AMBULANCE'; g = fnt('Bungee', 84); q = Image.new('RGBA', (W, 120), (0, 0, 0, 0)); ImageDraw.Draw(q).text((W * .44, 60), t, font=g, fill='#c8322a', anchor='mm'); im.paste(q, (0, int(H * .2)), q)
            c = (W * (.84), H * .32); d.rounded_rectangle([c[0] - 50, c[1] - 16, c[0] + 50, c[1] + 16], 5, fill='#1f6fd0'); d.rounded_rectangle([c[0] - 16, c[1] - 50, c[0] + 16, c[1] + 50], 5, fill='#1f6fd0'); K.picture('vanside', im)
        im = Image.new('RGB', (420, 440), '#f3f5f2'); d = ImageDraw.Draw(im); d.rectangle([14, 20, 205, 420], outline='#a8b0b4', width=5); d.rectangle([215, 20, 406, 420], outline='#a8b0b4', width=5); [d.rounded_rectangle([a, 52, a + 140, 190], 12, fill='#17283a') for a in (38, 242)]; d.rectangle([14, 246, 406, 330], fill='#d9f23a'); [d.polygon([(14 + 56 * i, 330), (42 + 56 * i, 246), (70 + 56 * i, 246), (42 + 56 * i, 330)], fill='#e0402a') for i in range(7)]; K.picture('vanback', im)
        K.mat('vanw', 'PaintedPlaster017', '#eef0ee', 2); K.mat('tyre', None, '#17171d'); K.mat('blueL', None, '#4a8cff', emit=7.); K.mat('redL', None, '#ff3b2a', emit=6.)
    with K.at((x, 0, z), yaw=yaw):
        K.box('vanw', 4.0, 2.15, 2.1, 0, .5, 0, bevel=.06); K.quad('vanside', (-1.95, .55, 1.06), (1.95, .55, 1.06), (1.95, 2.55, 1.06), (-1.95, 2.55, 1.06), uv=(0, 0, 1, 1)); K.quad('vanback', (-2.01, .55, -1.0), (-2.01, .55, 1.0), (-2.01, 2.55, 1.0), (-2.01, 2.55, -1.0), uv=(0, 0, 1, 1)); K.box('vanw', 1.5, 1.0, 2.0, 2.7, .5, 0, bevel=.1); K.prism('glassd', [(1.98, 1.5), (3.1, 1.5), (2.55, 2.35), (1.98, 2.35)], 1.9, 0, 0, -.95); K.box('vanw', .7, .1, 1.9, 2.2, 2.33, 0); K.box('dark', 5.6, .22, 1.9, .7, .32, 0)
        for a in (-1.25, 2.55): K.cyl('tyre', .4, .3, a, .4, .82, 20, axis='z'); K.cyl('steel', .2, .32, a, .4, .82, 14, axis='z')
        K.box('dark', .5, .07, 1.7, 1.7, 2.65, 0)
        for s, mt, c in ((-1, 'redL', '#ff3b2a'), (1, 'blueL', '#4a8cff')):
            with K.at((1.7, 2.72, s * .55)): K.moving(f'{name}{mt}', kind='spin', axis='y', speed=7. * s); K.box(mt, .34, .15, .1, 0, 0, 0); K.moving(None); K.glow((0, .1, 0), c, 3.4, 2 if s > 0 else 1, .9)
        [K.ball('bulbw', .1, 3.45, .85, s * .7, 8) for s in (-1, 1)]; K.glow((3.5, .85, .7), '#fff2d0', 2.2); K.box('dark', .06, .3, 1.5, 3.46, .55, 0); K.box('steel', .5, .06, 1.6, -2.3, .42, 0)
def build():
    K = Kit('ambulance', 7); basics(K); m = K.mat; r = K.rng
    m('road', 'Asphalt031', '#6f8794', 2.8, rough=.3); m('kerb', 'Concrete034', '#a4b4ba', 2.5); m('panel', 'PaintedPlaster017', '#b4d2d0', 3.2); m('tile', 'Tiles133A', '#bfe0dc', 1.4); m('tealm', 'PaintedMetal012', '#2f8f8c', 2.4); m('ceil', 'Metal049A', '#d6e6e4', 2); m('line', None, '#e9f2ea'); m('yell', None, '#e8c234'); m('lightp', None, '#e9fffb', emit=5.); m('hglass', None, '#c8f4ee', emit=.9)
    W = rooms(K, warm=('#d8fff6', '#fff0cc', '#bff0ff'), cool=('#7fc7d8',), cols=4, rows=3, lit=.6, seed=8, emit=1.2)
    K.sky = dict(top='#081424', mid='#12344c', low='#2a6a76', ambient='#2c5a6a', power=.6, stars=0); K.fog = dict(color='#153a48', near=15, far=80); K.floor = dict(mat='road', wet=1., normal='Asphalt031', size=2.8)
    K.plane('road', -24, 24, -20, 9); [K.box('line', .14, .006, 3.6, x, 0, -1.6) for x in (-9, -5.4, 5.4, 9)]; [K.box('yell', .5, .006, .5, -3.2 + k * .8, 0, -3.45) for k in range(9)]
    # hospital front with a glass entrance
    K.box('kerb', 30, .16, 3.4, 0, 0, -6.2); K.box('yell', 30, .165, .12, 0, 0, -4.5)
    K.wall('panel', 34, 4.0, 0, .16, -7.6, holes=[(0, 0, 6.4, 3.0), (-8.2, .8, 3.2, 1.6), (8.2, .8, 3.2, 1.6)])
    with K.at((0, .16, -7.6)):
        K.quad('tile', (-3.2, 0, -5), (3.2, 0, -5), (3.2, 3, -5), (-3.2, 3, -5)); K.quad('tile', (-3.2, 0, 0), (-3.2, 0, -5), (-3.2, 3, -5), (-3.2, 3, 0)); K.quad('tile', (3.2, 0, -5), (3.2, 0, 0), (3.2, 3, 0), (3.2, 3, -5)); K.quad('kerb', (-3.2, .01, 0), (3.2, .01, 0), (3.2, .01, -5), (-3.2, .01, -5)); K.quad('ceil', (-3.2, 2.98, -5), (3.2, 2.98, -5), (3.2, 2.98, 0), (-3.2, 2.98, 0)); [K.box('lightp', 1.3, .03, .4, x, 2.94, z) for x in (-1.7, 1.7) for z in (-1.3, -3.4)]
        K.box('tealm', 3.0, 1.05, .7, 0, 0, -3.9, bevel=.03); K.box('ceil', 3.1, .05, .8, 0, 1.05, -3.9); sg = K.sign('SIT DOWN. BREATHE.', 2.6, .5, '#0f6f78', '#eafffb', emit=1.3); K.board(sg, 2.6, .5, 0, 1.9, -4.9, d=.05)
        for x in (-2.7, 2.7): [K.box('tealm', .5, .06, .5, x, .42, -1.4 - .6 * k) or K.box('tealm', .06, .5, .5, x + (.25 if x > 0 else -.25), .42, -1.4 - .6 * k) for k in range(3)]
        for x in (-3.2, -1.6, 0, 1.6, 3.2): K.box('dark', .07, 3.0, .08, x, 0, .02)
        K.box('dark', 6.4, .1, .1, 0, 2.3, .02); K.box('dark', 6.4, .08, .08, 0, 0, .02); K.light('area', (0, 2.8, -2), '#dffff8', 260, w=5.6, h=3, to=(0, 0, -1.4)); K.light('area', (0, 1.6, .3), '#d0fff4', 90, w=5.6, h=2, to=(0, .4, 5))
    for x in (-8.2, 8.2): K.window(3.2, 1.6, x, .96, -7.6, 'dark', W[1] if x < 0 else W[2], 4, 1, 'kerb'); K.glow((x, 1.8, -7), '#cfeee6', 3.4, 0, .35)
    # canopy with light strips
    K.box('ceil', 15, .42, 4.6, 0, 3.75, -5.4, bevel=.04); K.box('tealm', 15.1, .5, .1, 0, 3.71, -3.06); [K.box('lightp', 2.4, .03, .26, x, 3.735, z) for x in (-5.2, -1.75, 1.75, 5.2) for z in (-4.1, -6.0)]; [K.box('kerb', .42, 3.7, .42, x, .1, -3.9, bevel=.05) or K.box('yell', .44, .5, .44, x, .3, -3.9) for x in (-6.6, 6.6)]
    sg = K.sign('EMERGENCY', 6.2, .84, '#a81f1a', '#ffffff', emit=2.1); K.board(sg, 6.2, .84, 0, 4.24, -3.2, d=.24, frame='dark'); K.glow((0, 4.65, -2.8), '#ff4a3a', 7, 0, .5); K.light('area', (0, 4.6, -2.9), '#ff5a48', 90, w=6, h=.7, to=(0, .5, 3)); [K.light('area', (x, 3.68, -5), '#e4fffa', 110, w=2.6, h=2.4, to=(x, 0, -4.4)) for x in (-5.2, -1.75, 1.75, 5.2)]
    sg = K.sign('QUIET PLEASE  PATIENTS SLEEPING', 5.2, .36, '#0f6f78', '#eafffb', emit=1.); K.board(sg, 5.2, .36, -11.2, 3.1, -7.5, d=.05); K.board(poster(K, 'pq', 'WASH YOUR FISTS', 'WARD 25', '#0f5a60', '#ffffff', '#5ef2e0', art='fist'), .8, 1.12, -5.2, 1.3, -7.5, d=.03); K.board(poster(K, 'pr', 'ICE PACKS', 'TAKE A NUMBER', '#e9f6f4', '#0f5a60', '#ff7040', art='star'), .8, 1.12, 5.2, 1.3, -7.5, d=.03)
    # upper floors
    H = [(-14.4 + 3.2 * i, .7 + 3.1 * f, 2.2, 1.7) for f in range(3) for i in range(10)]; K.wall('panel', 34, 9.6, 0, 4.16, -7.9, holes=H); [K.window(a, b, c, 4.16 + q, -7.9, 'dark', r.choice(W), 3, 1) for c, q, a, b in H]; [K.box('kerb', 34.2, .2, .3, 0, 4.1 + 3.1 * f, -7.85) for f in range(4)]
    sg = K.sign('+', 2.2, 2.2, '#0c2a30', '#36f0d8', emit=3., neon=True); K.board(sg, 2.2, 2.2, 10.6, 7.1, -7.6, d=.2, frame='dark'); K.glow((10.6, 8.2, -7.1), '#36f0d8', 7, 0, .6)
    van(K, 'va', -9.6, -4.2, 24); van(K, 'vb', 10.2, -4.0, 158)
    for x in (-4.4, -3.4, 3.4, 4.4): K.cyl('yell', .09, .95, x, .16, -4.75, 12); K.cyl('dark', .092, .16, x, .6, -4.75, 12, caps=False)
    with K.at((4.6, .16, -5.9), yaw=-12): K.box('ceil', 1.9, .12, .62, 0, .72, 0, bevel=.04); K.box('white', .5, .12, .55, -.65, .84, 0, bevel=.04); K.box('tealm', 1.2, .05, .6, .3, .84, 0); [K.tube('steel', [(x, .72, z), (x * .8, .12, z)], .02, 6) or K.cyl('tyre', .07, .05, x * .8, .07, z, 10, axis='z') for x in (-.8, .8) for z in (-.24, .24)]; K.tube('steel', [(.95, .8, -.28), (1.05, 1.15, -.28), (1.05, 1.15, .28), (.95, .8, .28)], .018, 6)
    for s in (-1, 1):
        for k in range(4): K.box('kerb', .4, .72, .98, s * 6.25, 0, -1.9 + 1.06 * k, bevel=.08); K.box('redL' if k % 2 else 'yell', .42, .12, .8, s * 6.25, .42, -1.9 + 1.06 * k)
    K.light('area', (0, 6, 5), '#e8fff8', 420, w=12, h=2, to=(0, 0, 0)); K.light('area', (-9, 4, 5), '#ff7a50', 100, w=2, h=2, to=(-4, 0, 0)); K.light('area', (9, 4, 5), '#40e0e0', 150, w=2, h=2, to=(4, 0, 0)); K.light('point', (-8.6, 3.1, -2.6), '#ff4a3a', 130, .2); K.light('point', (9.4, 3.1, -2.6), '#4a90ff', 170, .2)
    for x, z in ((-1.9, -5.7), (-1.0, -6.1), (1.2, -5.9), (2.3, -5.6), (-5.6, -5.2), (6.0, -5.5), (3.1, -6.4)): K.people((x, .16, z), r.uniform(-14, 14))
    return K
