from common import *
def rack(K, x, z, w=4., yaw=0, r=None, levels=3):
    with K.at((x, 0, z), yaw=yaw):
        for a in (-w / 2, 0, w / 2): [K.box('orange', .09, 4.3, .09, a, 0, q) for q in (-.45, .45)]
        for k in range(levels):
            yy = .1 + 1.42 * k; [K.box('orange', w, .12, .07, 0, yy, q) for q in (-.45, .45)]; K.box('plank', w - .1, .04, .95, 0, yy + .1, 0); cx = -w / 2 + .1
            while cx < w / 2 - .4: ww = r.uniform(.38, .74); h = r.uniform(.3, .78); K.carton(r.choice(['carton', 'carton2', 'carton', 'teal']), ww, h, r.uniform(.5, .8), cx + ww / 2, yy + .14, r.uniform(-.06, .06), r.uniform(-3, 3), 'tape'); (r.random() < .4) and h < .55 and K.carton('carton2', ww * .7, .3, .4, cx + ww / 2, yy + .15 + h, 0, r.uniform(-9, 9), 'tape'); cx += ww + r.uniform(.03, .1)
def belt(K, name, x0, x1, y, z, speed, r, n=7):
    L = x1 - x0; K.box('steel', L, .12, .9, (x0 + x1) / 2, y - .14, z); K.box('rubber', L, .03, .78, (x0 + x1) / 2, y - .02, z); [K.box('tealp', L, .22, .05, (x0 + x1) / 2, y - .1, z + s * .47) for s in (-1, 1)]
    for a in np.arange(x0 + .6, x1, 1.9): [K.box('steel', .07, y - .14, .07, a, 0, z + s * .36) for s in (-1, 1)]; K.box('steel', .05, .05, .8, a, y * .4, z)
    step = L / n
    for g in range(1):
        K.push((0, 0, 0)); K.moving(name, kind='belt', length=step, speed=speed)
        for i in range(-1, n + 1): q = random.Random(5); ww, h = .58, .4; K.carton('carton', ww, h, .5, x0 + step * (i + .5), y + .01, z, 6, 'tape')
        K.moving(None); K.pop()
def build():
    K = Kit('sorting', 13); basics(K); m = K.mat; r = K.rng
    m('floor', 'Concrete036', '#b3aa9a', 3.4, rough=.3); m('wallc', 'CorrugatedSteel009', '#7f9aa0', 2.4); m('tealp', 'PaintedMetal012', '#1f9a94', 2); m('orange', 'PaintedMetal012', '#e87a22', 2); m('carton2', 'Cardboard004', '#d9a86a', 1.2); m('teal', 'Cardboard004', '#5fb8b0', 1.2); m('warn', 'PaintedMetal016', '#ffffff', 1.); m('dock', 'CorrugatedSteel005', '#4a7a88', 2); m('yell', None, '#f0b428'); m('beam', 'PaintedMetal012', '#2f5a62', 2); m('sun', None, '#ffb060', emit=2.6)
    K.sky = dict(top='#14223a', mid='#3a4a60', low='#e08a4a', ambient='#4a5a68', power=.7, stars=0); K.fog = dict(color='#3f4a50', near=18, far=80); K.floor = dict(mat='floor', wet=.5, normal='Concrete036', size=3.4)
    K.plane('floor', -20, 20, -22, 9); [K.box('yell', .12, .006, 20, x, 0, -6) for x in (-6.05, 6.05)]; K.box('yell', 12.2, .006, .12, 0, 0, -3.1); [K.box('yell', .5, .006, .5, -5.4 + 1.2 * k, 0, -3.5) for k in range(10)]
    belt(K, 'b1', -14, 14, .95, -4.9, .9, r, 9); belt(K, 'b2', -16, 16, 2.7, -8.6, -1.3, r, 9); [K.box('beam', .16, 2.6, .16, x, 0, z, bevel=.02) for x in (-12, -6, 0, 6, 12) for z in (-8.1, -9.1)]
    with K.at((0, 0, -4.9)):                                        # scanner arch
        [K.box('tealp', .5, 2.5, 1.3, s * 1.25, 0, 0, bevel=.05) for s in (-1, 1)]; K.box('tealp', 3.0, .55, 1.3, 0, 2.5, 0, bevel=.05); sg = K.sign('HANDLE WITH CARE', 2.8, .42, '#0c3a38', '#fff6d8', emit=1.6); K.board(sg, 2.8, .42, 0, 2.56, .67, d=.04); K.box('bulbc', 1.9, .03, .06, 0, 2.47, 0); K.glow((0, 1.9, .3), '#8ff0ff', 3, 2, .5); [K.quad('rubber', (-.95 + .24 * k, 1.0, .5), (-.73 + .24 * k, 1.0, .5), (-.73 + .24 * k, 2.5, .5), (-.95 + .24 * k, 2.5, .5)) for k in range(8) if k % 3 == 0]; K.light('area', (0, 2.4, .2), '#a0f4ff', 40, w=1.8, h=1, to=(0, .9, .1))
    rack(K, -9.4, -11.6, 5.4, 0, r); rack(K, -3.6, -11.8, 5.4, 0, r); rack(K, 3.0, -11.8, 5.4, 0, r); rack(K, 9.0, -11.6, 5.4, 0, r); rack(K, -13.4, -7, 5, 62, r); rack(K, 13.6, -7, 5, -62, r)
    # wall with loading docks at dawn
    H = [(-12 + 6 * k, .6, 3.8, 3.4) for k in range(5)]; K.wall('wallc', 40, 8.6, 0, 0, -15.4, holes=H)
    for k, h in enumerate(H):
        if k in (1, 3): K.quad('sun', (h[0] - 1.9, .6, -15.7), (h[0] + 1.9, .6, -15.7), (h[0] + 1.9, 4, -15.7), (h[0] - 1.9, 4, -15.7)); K.light('area', (h[0], 2.4, -15.2), '#ffb060', 420, w=3.6, h=3.2, to=(h[0] * .5, 0, -3)); K.glow((h[0], 2.4, -15), '#ffb060', 8, 0, .4)
        else: K.shutter('dock', 3.8, 3.4, h[0], .6, -15.55, .22)
        n = K.sign(str(k + 1), .8, .8, '#f0b428', '#1a1a1a', emit=.9); K.board(n, .8, .8, h[0], 4.25, -15.3, d=.05); [K.box('warn', .16, 3.6, .3, h[0] + s * 2.05, .5, -15.3) for s in (-1, 1)]
    for z in (-4.5, -9.5, -14): truss(K, 'beam', -19, 19, 6.6, z, .9, 1.5, .05)
    for x in (-11, -5.5, 0, 5.5, 11): K.lampcone('dark', 'bulbw', x, 5.2, -4.4, 1.4, '#ffe0a8', .42); K.cone((x, 5.2, -4.4), '#ffd8a0', 5.2, 2.1, .16); K.light('spot', (x, 5.1, -4.4), '#ffdcaa', 560, .12, to=(x, 0, -3.4), spot=95)
    K.quad('wallc', (-19, 7.6, -16), (19, 7.6, -16), (19, 8.8, 3), (-19, 8.8, 3))
    # forklift
    with K.at((7.6, 0, -3.9), yaw=-150):
        K.box('orange', 1.5, .62, 1.0, -.2, .3, 0, bevel=.07); K.box('orange', .55, .5, .96, -.75, .9, 0, bevel=.07); K.box('dark', .5, .12, .6, -.1, .92, 0); K.box('dark', .1, .55, .6, -.42, 1.0, 0); [K.box('dark', .06, 1.35, .06, a, .9, b) for a in (-.6, .45) for b in (-.42, .42)]; K.box('orange', 1.2, .06, .96, -.08, 2.25, 0); [K.cyl('black', .24, .16, a, .24, b, 16, axis='z') for a in (-.75, .5) for b in (-.55, .4)]; [K.box('dark', .08, 2.3, .08, .78, .1, b) for b in (-.32, .32)]; [K.box('steel', 1.0, .05, .13, 1.3, .16, b) for b in (-.25, .25)]; K.box('steel', .05, .5, .8, .84, .15, 0); K.box('plank', .95, .12, .95, 1.35, .22, 0); K.carton('carton', .8, .62, .8, 1.35, .34, 0, 4, 'tape'); K.ball('sun', .06, -.6, 2.36, 0, 8); K.glow((-.6, 2.4, 0), '#ffa030', 1.8, 2, .9)
    for x, z, w, h in ((-7.2, -3.8, .7, .5), (-6.5, -4.0, .55, .42), (-6.9, -3.9, .5, .4)): K.carton('carton', w, h, .55, x, .5 if w == .5 else 0, z, r.uniform(-16, 16), 'tape')
    with K.at((-10.6, 0, -4.1), yaw=20): K.box('steel', 1.2, .08, .8, 0, .2, 0); K.box('orange', .06, 1.1, .7, -.6, .2, 0); [K.cyl('black', .09, .07, a, .09, b, 10, axis='z') for a in (-.5, .5) for b in (-.36, .3)]; K.carton('teal', .7, .5, .6, .1, .28, 0, 3, 'tape'); K.carton('carton', .5, .36, .5, .05, .78, 0, -7, 'tape')
    K.board(poster(K, 'ps', '0 DAYS', 'SINCE THE LAST PUNCH', '#f0b428', '#1a1a1a', '#c8322a', art='fist'), .9, 1.25, -8.6, 1.4, -8.98 + .0, d=.02) if False else None
    for s in (-1, 1):
        for k in range(3): K.carton('carton', .8, .62, .8, s * 6.35, 0, -1.7 + .95 * k, r.uniform(-6, 6), 'tape'); k < 2 and K.carton('carton2', .66, .5, .62, s * 6.35, .62, -1.3 + .95 * k, r.uniform(-9, 9), 'tape')
    K.light('area', (0, 7, 4.5), '#fff0d8', 430, w=13, h=2, to=(0, 0, 0)); K.light('area', (-10, 4.5, 4), '#ffa040', 120, w=2, h=2, to=(-4, 0, 0)); K.light('area', (10, 4.5, 4), '#30e0d8', 120, w=2, h=2, to=(4, 0, 0))
    for x, z in ((-4.6, -5.95), (-3.4, -6.1), (3.6, -6.0), (4.9, -6.2), (-8.4, -5.9), (8.8, -6.0), (-1.9, -6.6), (2.2, -6.7), (-11.6, -5.2), (10.9, -4.6)): K.people((x, 0, z), r.uniform(-14, 14))
    return K
