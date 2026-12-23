from common import *
def cart(K, x, z, yaw, col, mats, r, awn):
    with K.at((x, 0, z), yaw=yaw):
        K.box('woodp', 2.6, .5, 1.2, 0, .55, 0, bevel=.03); K.box(col, 2.7, .1, 1.3, 0, 1.03, 0); [K.box('woodp', .08, 1.6, .08, a, 1.05, b) for a in (-1.25, 1.25) for b in (-.55, .55)]; awning(K, awn, 3.0, 1.7, 0, 2.95, -.75, .3, .24)
        for a in (-.85, .85):
            for b in (-.66, .6): K.tube(col, [(a + math.cos(t) * .42, .42 + math.sin(t) * .42, b) for t in np.linspace(0, 2 * math.pi, 18, endpoint=False)], .035, 5, closed=True); [K.tube(col, [(a, .42, b), (a + math.cos(t) * .4, .42 + math.sin(t) * .4, b)], .014, 4) for t in np.arange(0, 6.28, .785)]; K.cyl('gold', .06, .1, a, .42, b - .03, 8, axis='z')
        for i, a in enumerate(np.linspace(-1.05, 1.05, 5)): bouquet(K, 'tin', [mats[(i + int(x * 3)) % len(mats)], mats[(i + 1) % len(mats)]], a, 1.12, .28, 15, .24, .42, seed=i + int(x * 10)); bouquet(K, 'tin', [mats[(i + 3) % len(mats)]], a, 1.3, -.28, 15, .25, .52, seed=i + 40)
def build():
    K = Kit('flowers', 31); basics(K); m = K.mat; r = K.rng
    m('floor', 'Tiles143', '#ffe9cf', 3.2, rough=.4); m('grass', 'Grass001', '#a8d070', 2.); m('woodp', 'Planks021', '#e8d0b0', 1.6); m('ironw', 'PaintedPlaster017', '#f4f7f0', 1.6); m('stonew', 'Marble012', '#e4e4d8', 2.2); m('tin', 'Metal032', '#b8c8c8', 1.); m('hedge', 'Grass004', '#5fa04a', .9); m('soil', 'Ground037', '#8a6a50', 1.4); m('glassp', None, '#dff4ff', emit=.9); m('pinkw', 'PaintedPlaster017', '#f29ab8', 2); m('mintw', 'PaintedPlaster017', '#8fd8b8', 2); m('terra', 'PaintedPlaster017', '#d8784a', 1.5); leafmat(K, 'leaf', '#2f8a3a', '#a4e070'); leafmat(K, 'leafd', '#1f6a3a', '#5fb45a'); stripes(K, 'awp', '#f07aa8', '#fff6f0'); stripes(K, 'awg', '#5fbf86', '#fdfbe8')
    P = [petalmat(K, 'p%d' % i, a, b) for i, (a, b) in enumerate((('#ffe070', '#ff5a9a'), ('#fff2b0', '#ffffff'), ('#ff7a3a', '#ffcf3a'), ('#7a2aa0', '#c88aff'), ('#a01030', '#ff3a4a'), ('#ffe0f0', '#ff9ad0'), ('#3a6ae0', '#8fd0ff')))]
    K.sky = dict(top='#0a1236', mid='#2c3484', low='#c4689c', ambient='#5c66b4', power=.8, stars=1., moon=[-.3, .36, -.88, .1], clouds=.5); K.fog = dict(color='#2c3164', near=24, far=120); K.floor = dict(mat='floor', wet=.55, normal='Tiles143', size=3.2)
    K.plane('floor', -20, 20, -12, 9); K.plane('grass', -60, 60, -70, -12, -.02, step=8)
    # glass house: ribs, panes, gallery
    for z in (-3.6, -7.4, -11.2):
        for s in (-1, 1): K.box('ironw', .18, 3.6, .18, s * 9.2, 0, z, bevel=.02); K.box('stonew', .5, .7, .5, s * 9.2, 0, z, bevel=.04)
        K.tube('ironw', [(9.2 * math.cos(a), 3.6 + 4.2 * math.sin(a), z) for a in np.linspace(0, math.pi, 25)], .075, 6); [K.tube('ironw', [(9.2 * math.cos(a) * .9, 3.6 + 4.2 * math.sin(a) * .9, z), (9.2 * math.cos(a), 3.6 + 4.2 * math.sin(a), z)], .03, 4) for a in np.linspace(.2, math.pi - .2, 14)]; K.tube('ironw', [(8.28 * math.cos(a), 3.6 + 3.78 * math.sin(a), z) for a in np.linspace(0, math.pi, 25)], .035, 5)
    for a in np.linspace(0, math.pi, 13): K.tube('ironw', [(9.2 * math.cos(a), 3.6 + 4.2 * math.sin(a), -3.6), (9.2 * math.cos(a), 3.6 + 4.2 * math.sin(a), -11.2)], .035, 5)
    for x in np.arange(-9.2, 9.3, 1.533): K.box('ironw', .07, 3.6 + 4.2 * math.sqrt(max(0, 1 - (x / 9.2) ** 2)), .07, x, 0, -11.2)
    for y in (1.2, 2.4, 3.6, 4.8, 6.0): w = 9.2 if y <= 3.6 else 9.2 * math.sqrt(max(0, 1 - ((y - 3.6) / 4.2) ** 2)); K.box('ironw', w * 2, .06, .06, 0, y, -11.2)
    sg = K.sign('BRAMBLE & BLOOM', 5.6, .8, '#2f6a4a', '#fff4d0', emit=.5, border='#ffd9a0'); K.board(sg, 5.6, .8, 0, 5.15, -3.5, d=.12, frame='ironw'); [K.tube('ironw', [(q, 5.95, -3.55), (q, 7.4, -3.6)], .02, 4) for q in (-2.2, 2.2)]
    # fountain in the middle
    K.lathe('stonew', [(0, 0), (1.7, 0), (1.75, .12), (1.62, .2), (1.66, .55), (1.78, .6), (1.74, .68), (1.5, .66), (1.46, .3), (0, .3)], 0, 0, -8.2, 30); m('water', None, '#5ef0e4', emit=1.7); K.cyl('water', 1.48, .02, 0, .5, -8.2, 28); K.lathe('stonew', [(.3, .3), (.16, .5), (.14, 1.1), (.8, 1.3), (.86, 1.38), (.1, 1.3), (.09, 1.8), (.42, 1.92), (.45, 1.98), (.06, 1.94), (.05, 2.2), (0.001, 2.26)], 0, 0, -8.2, 24); K.extra['steam'] = [[0, 2.2, -8.2]]; [bouquet(K, 'terra', [P[i % 7], P[(i + 2) % 7]], math.cos(a) * 2.2, 0, -8.2 + math.sin(a) * 1.9, 18, .3, .46, seed=i) for i, a in enumerate(np.linspace(.3, math.pi - .3, 6))]
    cart(K, -5.0, -4.7, 10, 'pinkw', P, r, 'awp'); cart(K, 5.2, -4.8, -10, 'mintw', P[::-1], r, 'awg'); cart(K, -11.6, -4.2, 26, 'mintw', P[2:] + P[:2], r, 'awg'); cart(K, 11.8, -4.2, -26, 'pinkw', P[3:] + P[:3], r, 'awp')
    # stepped stands along the back
    for s in (-1, 1):
        for st in range(3): K.box('woodp', 4.6, .36 + .36 * st, .5, s * 6.0, 0, -9.2 - .5 * st); [bouquet(K, 'terra' if (i + st) % 2 else 'tin', [P[(i + st * 2 + (s > 0)) % 7]], s * 6.0 - 2.0 + .57 * i, .36 + .36 * st, -9.2 - .5 * st, 11, .22, .42, seed=i + st * 9 + 70) for i in range(8)]
    # hanging baskets and vines
    for i, x in enumerate((-7.4, -4.6, -1.9, 1.9, 4.6, 7.4)):
        y = 3.9 - .25 * (i % 2); K.push((x, y + 1.6, -3.7)); K.moving(f'bask{i}', kind='swing', axis='z', amp=.05, speed=.8 + .1 * i, phase=i); [K.tube('dark', [(0, 0, 0), (math.cos(a) * .26, -1.3, math.sin(a) * .26)], .006, 3) for a in (0, 2.1, 4.2)]; K.lathe('woodp', [(0, -.28), (.2, -.22), (.3, 0), (.27, 0), (0, -.05)], 0, -1.3, 0, 12); bouquet(K, 'tin', [P[i % 7], P[(i + 3) % 7]], 0, -1.32, 0, 20, .34, .3, seed=i + 200, bucket=False)
        for v in range(7): a = v * .9; q = [(math.cos(a) * (.28 + .05 * k), -1.3 - .14 * k, math.sin(a) * (.28 + .05 * k)) for k in range(6)]; K.tube('leafd', q, .008, 3); [K.add('leafd', [np.array(p), np.array(p) + [.05, -.02, .03], np.array(p) + [.02, -.12, .05], np.array(p) + [-.05, -.03, .02]], [[0, 1, 2], [0, 2, 3]], [[.5, 0], [1, .5], [.5, 1], [0, .5]]) for p in q[1:]]
        K.moving(None); K.pop()
    for s in (-1, 1):                                   # climbing roses on the arches
        for z in (-3.6, -7.4):
            for a in np.arange(.02, 1.25, .085): x, y = s * 9.2 * math.cos(a), 3.6 + 4.2 * math.sin(a); K.ball('hedge', r.uniform(.16, .27), x, y, z + r.uniform(-.1, .1), 7, .8); flower(K, P[4 if z > -5 else 5], x - s * r.uniform(.05, .2), y - r.uniform(.0, .2), z + .24, r.uniform(.08, .13), 6, tilt=(r.uniform(-30, 30), 74), layers=2)
            for y in np.arange(.8, 3.7, .3): K.ball('hedge', r.uniform(.18, .27), s * 9.2, y, z + r.uniform(-.1, .1), 7, .8); flower(K, P[4 if z > -5 else 5], s * 9.2 + r.uniform(-.2, .2), y, z + .26, r.uniform(.08, .13), 6, tilt=(r.uniform(-30, 30), 78), layers=2)
    # hedges, trees and hills behind the glass
    for i in range(26): x = -30 + 2.4 * i + r.uniform(-.6, .6); z = -17 - 5 * r.random(); h = r.uniform(1.6, 3.4); K.cyl('woodd', .16, h, x, 0, z, 7); [K.ball('hedge', r.uniform(.9, 1.6), x + r.uniform(-.7, .7), h + r.uniform(-.2, 1.1), z + r.uniform(-.6, .6), 9, .86) for _ in range(4)]
    for x, z, a, h in ((-26, -64, 24, 9), (8, -70, 30, 12), (38, -62, 22, 8)): K.lathe('grass', [(a, -1), (a * .82, h * .35), (a * .5, h * .75), (a * .2, h * .96), (.001, h)], x, 0, z, 26)
    # low walls of blossom at both ends
    for s in (-1, 1):
        for k in range(4): K.box('stonew', .5, .5, 1.02, s * 6.35, 0, -1.9 + 1.06 * k, bevel=.03); K.box('soil', .4, .03, .9, s * 6.35, .49, -1.9 + 1.06 * k); bouquet(K, 'tin', [P[(k * 2) % 7], P[(k + 4) % 7]], s * 6.35, .45, -1.9 + 1.06 * k, 20, .36, .34, seed=k + (s > 0) * 9, bucket=False)
    with K.at((-2.6, 0, -4.4), yaw=20): K.lathe('tin', [(0, 0), (.16, 0), (.17, .3), (.12, .36), (0, .36)], 0, 0, 0, 14); K.tube('tin', [(.15, .1, 0), (.32, .22, 0), (.42, .4, 0)], .025, 6); K.tube('tin', [(-.12, .34, 0), (-.05, .5, 0), (.1, .46, 0), (.12, .34, 0)], .014, 5)
    K.box('woodp', .06, .78, .45, 2.7, 0, -4.44); n = K.sign('TODAY\nROSES\nBRUISES', .8, 1.0, '#26332c', '#fff6d8', emit=0.); K.push((2.7, .02, -4.15), pitch=-10); K.board(n, .8, 1.0, 0, 0, 0, d=.05, frame='woodp'); K.pop()
    # night in the glass house: fairy lights on the arches, lanterns on the carts, a glowing fountain
    for z in (-3.45, -7.25):
        for a in np.linspace(.1, math.pi - .1, 30 if z > -5 else 22): p = (8.72 * math.cos(a), 3.6 + 3.9 * math.sin(a), z); K.ball('bulbw', .045, *p, 6); K.glow(p, '#ffd28a', .42)
        for s in (-1, 1): [(K.ball('bulbw', .045, s * 8.72, y, z, 6), K.glow((s * 8.72, y, z), '#ffd28a', .42)) for y in (.9, 1.8, 2.7)]
    for x0, x1 in ((-8.4, -5.0), (-5.0, 0), (0, 5.2), (5.2, 8.4)): K.bulbs('dark', 'bulbw', (x0, 3.5 if abs(x0) > 1 else 7.1, -3.7 if abs(x0) < 1 else -4.2), (x1, 3.5 if abs(x1) > 1 else 7.1, -3.7 if abs(x1) < 1 else -4.2), .3, 9, size=.4)
    for x, z in ((-5.0, -4.5), (5.2, -4.6), (-11.6, -4.0), (11.8, -4.0)): K.ball('bulbw', .1, x, 2.55, z, 10); K.glow((x, 2.55, z + .1), '#ffcf90', 1.7); K.light('point', (x, 2.45, z + .25), '#ffc27a', 95, .15)
    for s in (-1, 1): K.light('point', (s * 6.0, 2.6, -8.4), '#ff9ad0', 70, .2)
    K.light('point', (0, 1.75, -7.2), '#5ef2e0', 110, .3); K.glow((0, 1.5, -7.8), '#5ef2e0', 2.6, 0, .7)
    K.light('sun', (0, 10, 0), '#a8b8ff', 1.5, .05, to=(3.2, 0.5, 5.6)); K.light('area', (0, 6.6, 4.6), '#ffe6c0', 270, w=13, h=2, to=(0, 0, 0)); K.light('area', (-10, 5, 4), '#ff7ab8', 200, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 5, 4), '#6cf0a0', 180, w=2, h=2, to=(4, 0, 0))
    for x, z in ((-2.4, -5.8), (-1.3, -6.1), (1.5, -5.9), (2.6, -5.7), (-7.8, -5.2), (7.9, -5.3), (-8.9, -3.8), (9.1, -3.8), (-3.6, -7.0), (3.7, -7.1)): K.people((x, 0, z), r.uniform(-16, 16))
    return K
