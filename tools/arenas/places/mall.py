from common import *
def build():
    K = Kit('mall', 9); basics(K); m = K.mat; r = K.rng
    m('floor', 'Tiles074', '#d9c9f2', 2.6, rough=.2); m('marble', 'Marble012', '#cbbbe8', 2.4); m('wallp', 'PaintedPlaster017', '#8f79c0', 3); m('shutv', 'CorrugatedSteel005', '#8a7fb8', 1.8); m('railm', 'Metal032', '#b9b0e0', 1.5); m('stepm', 'DiamondPlate009', '#8a86a8', .8); m('ceil', 'PaintedPlaster017', '#5c4a94', 3); m('pinkl', None, '#ff6ac0', emit=5.); m('cyanl', None, '#50f0e8', emit=5.); m('panelg', None, '#1c1838'); leafmat(K)
    K.sky = dict(top='#0f0a2a', mid='#241a55', low='#3a2a78', ambient='#4a3a90', power=.7, stars=.7); K.fog = dict(color='#33246a', near=16, far=60); K.floor = dict(mat='floor', wet=.8, size=2.6)
    K.plane('floor', -20, 20, -22, 9); K.box('marble', 40, .02, .5, 0, 0, -3.4)
    shops = [('PRETZELS', '#ff7a2b', -15.6), ('SOCKS ETC', '#5ef2ff', -10.4), ('DISCO SHOES', '#ff4fa8', -5.2), ('HAIR HAIR', '#9bff7a', 5.2), ('CD WORLD', '#ffd23f', 10.4), ('GAME OVER', '#b58bff', 15.6)]
    def front(t, c, x, y, z, w=4.6, open_=False, i=0):
        with K.at((x, y, z)):
            K.wall('wallp', 5.2, 3.6, 0, 0, 0, holes=[(0, .1, w - .5, 2.5)]); 
            if open_:
                K.quad('marble', (-2, .1, -2), (2, .1, -2), (2, 2.6, -2), (-2, 2.6, -2)); K.quad('wallp', (-2, .1, 0), (-2, .1, -2), (-2, 2.6, -2), (-2, 2.6, 0)); K.quad('wallp', (2, .1, -2), (2, .1, 0), (2, 2.6, 0), (2, 2.6, -2)); K.quad('marble', (-2, .1, 0), (2, .1, 0), (2, .1, -2), (-2, .1, -2)); K.light('area', (0, 2.5, -.9), c, 60, w=3.4, h=1, to=(0, 0, -.7)); [K.box('railm', 3.6, .04, .4, 0, .7 + .6 * k, -1.7) for k in range(3)]; [K.box(r.choice(['red', 'white', 'cyanl', 'gold', 'pinkl', 'glassd']), .2 + .1 * r.random(), .2 + .18 * r.random(), .24, -1.6 + j * .36, .74 + .6 * k, -1.7) for k in range(3) for j in range(10) if r.random() < .75]; [K.box('glassc', .03, 2.5, .03, q, .1, 0) for q in ()]
            else: K.shutter('shutv', w - .5, 2.5, 0, .1, -.1, .13); n = K.sign('CLOSED', 1.3, .4, '#1a1236', '#ff6a8a', emit=1.2, name='closed') if 'closed' not in K.mats else 'closed'; K.board(n, 1.3, .4, 0, 1.3, -.03, d=.04)
            n = K.sign(t, 3.9, .62, '#120c28', c, emit=2.5, neon=True); K.board(n, 3.9, .62, 0, 2.78, .12, d=.14, frame='panelg'); K.glow((0, 3.1, .5), c, 4.4, 1 if i == 3 else 0, .5); K.light('area', (0, 3.0, .5), c, 45, w=3.6, h=.5, to=(0, .4, 3)); [K.box('marble', .5, 3.6, .3, s * 2.6, 0, .1, bevel=.04) for s in (-1, 1)]
    for i, (t, c, x) in enumerate(shops): front(t, c, x, 0, -8.6, open_=i in (1, 4), i=i)
    # back of the hall: escalators going up between the shops
    K.quad('wallp', (-2.6, 0, -15), (2.6, 0, -15), (2.6, 8.4, -15), (-2.6, 8.4, -15)); K.quad('wallp', (-2.6, 0, -8.6), (-2.6, 0, -15), (-2.6, 3.8, -15), (-2.6, 3.8, -8.6)); K.quad('wallp', (2.6, 0, -15), (2.6, 0, -8.6), (2.6, 3.8, -8.6), (2.6, 3.8, -15)); K.quad('wallp', (-2.6, 3.8, -9.8), (-2.6, 3.8, -15), (-2.6, 8.4, -15), (-2.6, 8.4, -9.8)); K.quad('wallp', (2.6, 3.8, -15), (2.6, 3.8, -9.8), (2.6, 8.4, -9.8), (2.6, 8.4, -15)); [K.quad('wallp', (a, 3.94, -9.8), (b, 3.94, -9.8), (b, 8.4, -9.8), (a, 8.4, -9.8)) for a, b in ((-5.0, -2.6), (2.6, 5.0))]
    for s in (-1, 1):
        with K.at((s * 1.2, 0, -7.4)):
            n = 20; [K.box('stepm', 1.0, .19 * (k + 1), .3, 0, 0, -.3 * k, skip='kb') for k in range(n)]
            for q in (-.6, .6): K.prism('panelg', [(0, 0), (.6, 0), (6.6, 3.8), (6.6, 4.6), (6.0, 4.6), (0, .8)], .06, 0, 0, 0) if False else None; K.tube('black', [(q, .95, .6), (q, .98, 0), (q, 4.75, -6.0), (q, 4.75, -6.6)], .045, 6); K.quad('glassc', (q, .1, .3), (q, .1, 0), (q, .9, 0), (q, .9, .3)) if False else None; [K.tube('cyanl' if s < 0 else 'pinkl', [(q, .28, .2), (q, 4.1, -5.9)], .018, 4)]
            K.glow((0, 1.4, -1), '#50f0e8' if s < 0 else '#ff6ac0', 3.2, 0, .4)
    n = K.sign('LEVEL 2', 2.2, .5, '#1a1236', '#ffffff', emit=1.4); K.board(n, 2.2, .5, 0, 4.6, -8.3, d=.1, frame='panelg'); [K.tube('dark', [(q, 5.1, -8.3), (q, 8, -8.3)], .015, 4) for q in (-.8, .8)]
    # gallery above
    for s in (-1, 1): K.box('marble', 15.6, .34, 3.4, s * 10.4, 3.6, -7.9); K.box('pinkl' if s < 0 else 'cyanl', 15.6, .05, .04, s * 10.4, 3.62, -6.18); K.push((s * 10.4, 3.94, -6.3)); K.rail('railm', 15.6, 1.0, step=.5, bar=.02); K.pop(); K.light('area', (s * 9, 3.5, -5.9), '#ff8ad0' if s < 0 else '#70f0e8', 70, w=10, h=.2, to=(s * 9, 0, -3)); [K.glow((s * (4 + 4 * k), 3.64, -6.0), '#ff6ac0' if s < 0 else '#50f0e8', 2.2, 0, .3) for k in range(4)]
    for i, (t, c, x) in enumerate((('MATTRESS', '#7fd0ff', -13), ('VINYL', '#ff5470', -7.6), ('ARCADE', '#5ef2ff', 7.6), ('PERFUME', '#ff9ad0', 13))): front(t, c, x, 3.94, -9.8, i=i + 3)
    # ceiling with skylight
    [K.box('ceil', .22, .3, 14, x, 8.4, -8) for x in range(-18, 19, 4)]; [K.box('ceil', 40, .2, .2, 0, 8.45, z) for z in (-14, -10, -6, -2)]; K.quad('ceil', (-20, 8.7, -16), (-4, 8.7, -16), (-4, 8.7, 2), (-20, 8.7, 2)); K.quad('ceil', (4, 8.7, -16), (20, 8.7, -16), (20, 8.7, 2), (4, 8.7, 2))
    # fountain and plants
    K.lathe('marble', [(0, 0), (1.5, 0), (1.55, .45), (1.4, .45), (1.35, .2), (0, .2)], 0, 0, -5.6, 28); K.mat('water', None, '#4ad0e8', emit=.7); K.cyl('water', 1.36, .02, 0, .34, -5.6, 28); K.lathe('marble', [(.16, .3), (.12, 1.0), (.6, 1.12), (.62, 1.18), (.1, 1.12), (.08, 1.55), (.3, 1.62), (.05, 1.7)], 0, 0, -5.6, 20); K.light('point', (0, .8, -5.0), '#50e0ff', 60, .3); K.extra['steam'] = [[0, 1.6, -5.6]]
    for i, (x, z, h) in enumerate(((-3.6, -5.2, 2.1), (3.6, -5.2, 2.1), (-8, -5.6, 1.7), (8, -5.6, 1.7), (-12.5, -5.4, 2.2), (12.5, -5.4, 2.2))): plant(K, x, z, h, 'marble', seed=i, n=14)
    for x, t, bg, c in ((-6.4, 'SALE\nENDED', '#ff3fa4', '#ffffff'), (6.4, 'EVERY\nTHING\nGONE', '#1fb8b0', '#fff6c0')): n = K.sign(t, 1.7, 2.6, bg, c, emit=0., border='#ffffff'); K.mats[n]['double'] = True; K.push((x, 6.4, -4.6)); K.moving('ban' + str(x), kind='swing', axis='x', amp=.045, speed=.8, phase=x); K.quad(n, (-.85, -2.6, 0), (.85, -2.6, 0), (.85, 0, 0), (-.85, 0, 0), uv=(0, 0, 1, 1)); K.box('railm', 1.8, .05, .05, 0, 0, 0); K.moving(None); K.pop()
    for x, yaw in ((-10.4, 0), (10.8, 0)): K.box('wood', 2.0, .08, .5, x, .42, -4.7, bevel=.02); [K.box('railm', .08, .42, .44, x + q, 0, -4.7) for q in (-.8, .8)]
    for s in (-1, 1):
        for k in range(3): K.box('marble', .55, .62, 1.2, s * 6.35, 0, -1.7 + 1.3 * k, bevel=.05); [K.ball('leaf', .24, s * 6.35, .78, -1.7 + 1.3 * k + q, 8, .8) for q in (-.35, 0, .35)]
    K.light('area', (0, 8, -2), '#cfc0ff', 420, w=7, h=10, to=(0, 0, -3)); K.light('area', (0, 6, 5), '#f4e8ff', 360, w=12, h=2, to=(0, 0, 0)); K.light('area', (-9, 5, 4), '#ff6ab8', 130, w=2, h=2, to=(-4, 0, 0)); K.light('area', (9, 5, 4), '#48e8e0', 150, w=2, h=2, to=(4, 0, 0))
    for x, z, y_ in ((-7.7, -4.7, 12), (-6.7, -5.3, -8), (-3.9, -6.2, 6), (3.7, -6.3, -5), (6.7, -5.2, 10), (7.6, -4.6, -14), (9.6, -5.0, -20), (-9.5, -5.1, 18), (12.2, -4.8, -18), (-12.4, -4.9, 20)): K.people((x, 0, z), y_)
    return K
