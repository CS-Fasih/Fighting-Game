from common import *
def build():
    K = Kit('gym', 43); basics(K); m = K.mat; r = K.rng
    m('floor', 'WoodFloor040', '#ffe6c0', 2.6, rough=.35); m('mat1', 'PaintedPlaster017', '#2f6fd8', 1.6); m('mat2', 'PaintedPlaster017', '#e0483a', 1.6); m('wallw', 'Bricks060', '#cfcbd8', 2.4); m('wallt', 'PaintedPlaster017', '#2f8f9a', 3); m('leather', 'Fabric061', '#c83a2a', 1.); m('leatherb', 'Fabric061', '#2a2a34', 1.); m('ceil', 'PaintedPlaster017', '#c4c4d2', 3); m('tubeL', None, '#f4fbff', emit=7.); m('ropeR', None, '#e0402c'); m('ropeW', None, '#f2efe6'); m('ropeB', None, '#2f6fe0'); m('cork', 'Cardboard004', '#d8a468', 1.); leafmat(K)
    LC = {'lk0': '#e8772a', 'lk1': '#2fa89a', 'lk2': '#f2c230', 'lk3': '#d8447a', 'lk4': '#4a78d8'}; [m(k, 'PaintedPlaster017', v, 2.) for k, v in LC.items()]
    K.sky = dict(top='#0a0f30', mid='#2a2c70', low='#8a4a86', ambient='#6a70b8', power=.7, stars=1., moon=[.05, .3, -.95, .07], clouds=.4); K.fog = dict(color='#1c2048', near=26, far=120); K.floor = dict(mat='floor', wet=.45, size=2.6)
    K.plane('floor', -17, 17, -9, 9)
    rooms(K, cols=3, rows=3, seed=4)                                            # the city behind the windows
    for i, (x, z, w, h) in enumerate(((-34, -44, 11, 13), (-23, -40, 9, 17), (-13, -46, 10, 12), (-3.5, -42, 8, 15), (5.5, -48, 9, 19), (15, -42, 10, 13), (25, -46, 11, 18), (36, -42, 10, 12))): tower(K, x, z, w, 6, h, i % 5, lit=1.7)
    for ix in range(6):
        for iz in range(2): K.box('mat1' if (ix + iz) % 2 else 'mat2', 1.92, .035, 1.92, -4.85 + 1.94 * ix, -.031, -.95 + 1.94 * iz, bevel=.006)      # sunk in: the shadows lie 6 mm above the floor
    H = [(-9.2, 2.0, 3.0, 1.9), (9.2, 2.0, 3.0, 1.9), (0, 2.4, 4.2, 1.6)]; K.wall('wallw', 32, 6.4, 0, 0, -8, holes=H); K.box('wallt', 32, 1.15, .06, 0, 0, -7.98); K.box('lk0', 32, .07, .08, 0, 1.15, -7.97)
    for h in H: K.quad('glassp', (h[0] - h[2] / 2, h[1], -8.4), (h[0] + h[2] / 2, h[1], -8.4), (h[0] + h[2] / 2, h[1] + h[3], -8.4), (h[0] - h[2] / 2, h[1] + h[3], -8.4)) if False else None; [K.box('acwhite', .06, h[3], .08, h[0] + h[2] * (q - .5), h[1], -8.1) for q in (0, .25, .5, .75, 1)]; [K.box('acwhite', h[2] + .1, .06, .08, h[0], h[1] + h[3] * q, -8.1) for q in (0, .5, 1)]; [K.box('ceil', h[2] + .1, .012, .1, h[0], h[1] + h[3] - .05 - .075 * k, -7.9) for k in range(9 if h[0] else 6)]; K.light('area', (h[0], h[1] + .9, -7.7), '#fff4dc', 260, w=h[2], h=1.6, to=(h[0] * .6, 0, -1))
    # lockers
    for s, x0 in ((-1, -6.4), (1, 3.5)):
        for k in range(5 if s < 0 else 0): c = list(LC)[(k + (s > 0)) % 5]; x = x0 + .74 * k; K.box(c, .7, 2.05, .55, x, .08, -7.6, bevel=.015); K.box('dark', .72, .08, .5, x, 0, -7.6); [K.box('dark', .34, .02, .01, x, 1.72 + .06 * q, -7.32) for q in range(4)]; K.box('steel', .03, .16, .04, x + .26, 1.05, -7.31); K.board(K.sign(str(12 + k), .16, .12, '#f4efe0', '#22222a', emit=0., px=300), .16, .12, x, 1.5, -7.31, d=.01)
    K.box('wood', 3.4, .07, .42, -4.9, .45, -6.6, bevel=.015); [K.box('steel', .06, .45, .36, x, 0, -6.6) for x in (-6.3, -3.5)]; K.lathe('leather', [(0, 0), (.2, .0), (.24, .1), (.2, .26), (.1, .3), (0, .3)], -5.6, .52, -6.6, 12); K.cyl('white', .09, .04, -4.4, .52, -6.6, 12)
    # kitchen corner
    K.box('white', 3.9, .9, .62, 4.9, 0, -7.6, bevel=.01); K.box('wood', 4.0, .06, .68, 4.9, .9, -7.58, bevel=.012); [K.box('lk1', .88, .76, .03, 3.45 + .97 * k, .08, -7.27) or K.box('steel', .16, .025, .03, 3.45 + .97 * k, .74, -7.24) for k in range(4)]; K.box('steel', .62, .36, .42, 3.6, .96, -7.6, bevel=.02); K.box('glassd', .4, .26, .02, 3.53, 1.01, -7.38); K.box('bulbc', .1, .06, .01, 3.83, 1.2, -7.385); K.box('leatherb', .3, .42, .32, 4.5, .96, -7.6, bevel=.02); K.cyl('glassd', .09, .16, 4.5, .98, -7.4, 12); K.glow((4.6, 1.3, -7.3), '#ff4a3a', .5); [K.cyl(c, .05, .11, 5.1 + .17 * k, .96, -7.45, 10) for k, c in enumerate(('lk0', 'white', 'lk3', 'lk4'))]; K.box('lk3', .5, .06, .34, 6.2, .96, -7.5); [K.tube(c, [(6.05 + .15 * (k % 3) + .045 * math.cos(t), 1.045, -7.58 + .15 * (k // 3) + .045 * math.sin(t)) for t in np.linspace(0, 6.28, 9, endpoint=False)], .025, 5, closed=True) for k, c in enumerate(('lk3', 'plank', 'white', 'plank', 'lk3', 'lk2'))]
    vending(K, 7.7, -7.35); K.box('acwhite', .92, 1.95, .75, 8.95, 0, -7.55, bevel=.03); K.box('dark', .9, .015, .01, 8.95, 1.25, -7.17); [K.box('steel', .03, .3, .04, 8.6, q, -7.15) for q in (.85, 1.35)]; [K.box(c, .09, .07, .01, 8.8 + .13 * k, 1.5 + .1 * (k % 2), -7.17) for k, c in enumerate(('lk0', 'lk2', 'lk3', 'lk1'))]
    with K.at((2.5, 0, -7.5)): K.box('white', .34, .95, .34, 0, 0, 0, bevel=.02); K.lathe('glassc', [(.05, 0), (.06, .06), (.15, .12), (.15, .42), (.04, .47)], 0, .95, 0, 14); K.box('lk4', .05, .05, .06, -.06, .78, .18); K.box('lk0', .05, .05, .06, .06, .78, .18)
    # table with a half-finished lunch
    with K.at((8.9, 0, -4.9)): K.cyl('white', .72, .05, 0, .72, 0, 26); K.cyl('steel', .05, .72, 0, 0, 0, 10); K.cyl('steel', .34, .03, 0, 0, 0, 18); [stool(K, a, b, 'lk2', .46) for a, b in ((-1.05, .1), (.9, .5), (.2, -.95))]; K.box('cork', .34, .1, .34, -.15, .77, .05); K.cyl('lk0', .05, .12, .3, .77, .15, 10); K.cyl('white', .13, .02, .2, .77, -.25, 14)
    # bags, speed bag, weights, ropes
    for i, (x, z, c) in enumerate(((-9.6, -4.4, 'leather'), (-8.0, -5.4, 'leatherb'), (-11.2, -5.2, 'leather'))):
        K.push((x, 5.4, z)); K.moving(f'bag{i}', kind='swing', axis='z', amp=.05, speed=1.3 + .15 * i, phase=i * 1.8); [K.tube('steel', [(0, 0, 0), (a, -1.9, b)], .012, 4) for a, b in ((.16, .1), (-.16, .1), (0, -.18))]; K.lathe(c, [(0, -3.65), (.2, -3.6), (.25, -3.45), (.25, -2.1), (.2, -1.95), (0, -1.9)], 0, 0, 0, 18); [K.cyl('steel', .255, .05, 0, q, 0, 18, caps=False) for q in (-3.3, -2.25)]; K.moving(None); K.pop()
    K.box('wood', .9, .06, .7, 11.5, 2.4, -7.5); K.push((11.5, 2.4, -7.4)); K.moving('spd', kind='swing', axis='x', amp=.22, speed=6., phase=0); K.lathe('leather', [(0, -.5), (.12, -.44), (.16, -.32), (.05, -.08), (.02, 0)], 0, 0, 0, 12); K.moving(None); K.pop()
    for k in range(3): y = .35 + .45 * k; K.box('dark', 2.2, .05, .4, -11.6, y, -7.6); [K.cyl('leatherb', .11 + .02 * k, .1, -12.45 + .42 * j - .11, y + .17, -7.6, 8, axis='x') or K.cyl('leatherb', .11 + .02 * k, .1, -12.45 + .42 * j + .09, y + .17, -7.6, 8, axis='x') or K.cyl('steel', .02, .2, -12.45 + .42 * j - .08, y + .17, -7.6, 6, axis='x') for j in range(5)]
    [K.box('dark', .06, 1.6, .4, x, 0, -7.6) for x in (-12.7, -10.5)]
    for s in (-1, 1):
        for z in (-2.2, 2.4): K.cyl('leatherb', .1, 1.45, s * 6.3, 0, z, 12); K.cyl('leather' if s < 0 else 'mat1', .13, 1.1, s * 6.3, .3, z, 14)
        for y, c in ((.5, 'ropeR'), (.85, 'ropeW'), (1.2, 'ropeB')): K.cable(c, (s * 6.3, y, -2.2), (s * 6.3, y, 2.4), .05, .025)
    # walls: board, posters, punch clock, score
    n = K.sign('BREAK ROOM', 5.0, .95, '#1f6a74', '#ffe08a', emit=.8, border='#ffe08a', sub='TRAINING NEVER STOPS'); K.board(n, 5.0, .95, 0, 4.5, -7.9, d=.1, frame='dark'); n = K.sign('0', .6, .7, '#101418', '#ff4a3a', emit=2.2, neon=True); K.board(n, .6, .7, -.55 + 1.9, 1.35, -7.9, d=.06, frame='dark'); n = K.sign('DAYS SINCE\nTHE LAST PUNCH', 1.6, .7, '#f4c430', '#1a1a20', emit=0.); K.board(n, 1.6, .7, .1, 1.35, -7.9, d=.05, frame='dark')
    K.board(poster(K, 'pg1', 'GUARD UP', 'SHIFT RULE NO 1', '#d8447a', '#ffffff', '#ffe08a', art='fist'), .95, 1.3, -1.9, 1.3, -7.92, d=.03); K.board(poster(K, 'pg2', 'STAY SHARP', 'DRINK WATER', '#1f3a7a', '#ffffff', '#5ef2ff', art='star'), .95, 1.3, 2.45, 2.5, -7.92, d=.03) if False else None
    K.box('cork', 1.7, 1.1, .04, 6.3, 1.9, -7.94) if False else None; K.box('steel', .36, .46, .16, -2.75, 1.35, -7.9, bevel=.02); K.board(K.sign('07:59', .28, .14, '#101418', '#7dff9a', emit=2.), .28, .14, -2.75, 1.6, -7.8, d=.01)
    for x in (-13.5, 13.2, 1.7): plant(K, x, -6.9 if x != 1.7 else -7.4, 1.5, 'lk2', seed=int(x + 20))
    # ceiling
    K.quad('ceil', (-17, 6.4, -8), (17, 6.4, -8), (17, 6.4, 5), (-17, 6.4, 5))
    for x in (-9, -3, 3, 9):
        for z in (-5.2, -1.2): K.box('steel', 2.6, .08, .5, x, 5.8, z, bevel=.02); [K.box('tubeL', 2.4, .04, .07, x, 5.77, z + q) for q in (-.13, .13)]; [K.tube('steel', [(x + q, 5.88, z), (x + q, 6.4, z)], .008, 3) for q in (-1, 1)]; K.light('area', (x, 5.7, z), '#fff0dc', 105, w=2.4, h=.4, to=(x, 0, z))
    truss(K, 'dark', -16, 16, 5.4, -4.6, .5, 1., .03); fan(K, 'cf', .7, 0, 5.5, -3.6, 'dark', 5, 4.) if False else None
    for s in (-1, 1): K.quad('wallw', *(((-15, 0, 6), (-15, 0, -8), (-15, 6.4, -8), (-15, 6.4, 6)) if s < 0 else ((15, 0, -8), (15, 0, 6), (15, 6.4, 6), (15, 6.4, -8))))
    K.light('area', (0, 5.6, 4.8), '#fff0e0', 170, w=12, h=2, to=(0, 0, 0)); K.light('area', (-10, 4, 4), '#ff8a40', 190, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 4, 4), '#4aa8ff', 200, w=2, h=2, to=(4, 0, 0))
    for x, z in ((-2.6, -5.6), (-1.7, -6.1), (1.0, -6.3), (2.0, -5.8), (3.4, -5.7), (6.9, -5.4), (-7.0, -4.9), (4.4, -6.2)): K.people((x, 0, z), r.uniform(-16, 16))
    return K
