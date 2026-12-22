from common import *
def build():
    K = Kit('rooftop', 3); basics(K); m = K.mat; r = K.rng
    m('tar', 'Asphalt031', '#8d86a6', 2.4, rough=.5); m('gravel', 'Gravel022', '#8f86a0', 2.2); m('brick', 'Bricks074', '#b98a92', 2.2); m('tank', 'Planks037A', '#c58f78', 1.6); m('hut', 'PaintedPlaster015', '#a98fb8', 3); m('pink', None, '#ff5aa8', emit=7.); m('cyan', None, '#4fe0ff', emit=6.); m('letter', 'PaintedMetal012', '#d9345f', 1.4); m('letter2', 'PaintedMetal012', '#2f7fd0', 1.4); m('redl', None, '#ff3030', emit=9.)
    W = rooms(K, cols=3, rows=2, seed=9)
    K.sky = dict(top='#0d0b2e', mid='#4a2a78', low='#d8587a', ambient='#4a3a78', power=.7, stars=.8, moon=[-.42, .34, -.84, .085]); K.fog = dict(color='#5a3272', near=22, far=120); K.floor = dict(mat='tar', wet=.75, normal='Asphalt031', size=2.4)
    K.plane('tar', -13, 13, -6.2, 9); K.plane('gravel', -13, 13, -9.6, -6.2, .02)
    for s in (-1, 1): K.box('brick', .34, 1.0, 19, s * 13, 0, 0); K.box('concrete', .46, .1, 19, s * 13, 1.0, 0)
    K.box('brick', 26, 1.0, .34, 0, 0, -9.7); K.box('concrete', 26.3, .1, .48, 0, 1.0, -9.7)
    # the big sign
    with K.at((0, 0, -7.6)):
        for x in np.linspace(-5, 5, 6): K.box('dark', .12, 5.5, .12, x, 0, -.3); K.tube('dark', [(x, 4.6, -.3), (x, 0, -1.7)], .05, 5)
        for y in (.95, 2.85, 4.75): K.box('dark', 10.6, .1, .1, 0, y, -.3)
        [K.tube('dark', [(-5 + 2 * i, .95 if i % 2 else 2.85, -.3), (-3 + 2 * i, 2.85 if i % 2 else .95, -.3)], .03, 4) for i in range(5)]; K.box('dark', 11, .05, .8, 0, .92, .1)
        letters(K, 'FIGHT', 'letter', 1.55, 0, 3.02, -.2, .22, tube='pink'); letters(K, 'SHIFT', 'letter2', 1.55, 0, 1.12, -.2, .22, tube='cyan')
        for x in (-3.6, -1.8, 0, 1.8, 3.6): K.glow((x, 3.8, .3), '#ff5aa8', 3.6, 0, .5); K.glow((x, 1.9, .3), '#4fd8ff', 3.4, 2 if x == 3.6 else 0, .5)
        K.light('area', (0, 3.8, .5), '#ff5aa8', 260, w=8, h=1.4, to=(0, 1.4, 8)); K.light('area', (0, 1.9, .5), '#4fd0ff', 200, w=8, h=1.4, to=(0, .2, 7))
    # water tower
    with K.at((8.6, 0, -7.4)):
        for a in (45, 135, 225, 315): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); K.tube('dark', [(c * 1.35, 0, s * 1.35), (c * 1.1, 2.3, s * 1.1)], .07, 6)
        for a in range(4): p = [(math.cos(math.radians(45 + 90 * q)) * 1.25, .3 if j == 0 else 2.0, math.sin(math.radians(45 + 90 * q)) * 1.25) for j, q in enumerate((a, a + 1))]; K.tube('dark', p, .025, 4)
        K.cyl('dark', 1.45, .12, 0, 2.3, 0, 20); K.cyl('tank', 1.3, 2.0, 0, 2.42, 0, 22); [K.cyl('dark', 1.32, .06, 0, q, 0, 22, caps=False) for q in (2.6, 3.3, 4.1)]; K.cyl('hut', 1.42, .9, 0, 4.42, 0, 22, r2=.06); K.ball('redl', .07, 0, 5.4, 0, 8); K.glow((0, 5.4, 0), '#ff3030', 1.6, 1)
    # stair hut
    with K.at((-9.2, 0, -7.2)):
        K.box('hut', 3.4, 2.9, 2.8, bevel=.02); K.box('concrete', 3.7, .16, 3.1, 0, 2.9, 0); K.box('letter2', 1.05, 2.1, .06, .5, 0, 1.42); K.box('gold', .05, .16, .06, .9, 1.0, 1.46); K.board(W[0], .5, .5, .5, 1.35, 1.47, d=.03); K.box('dark', .5, .08, .3, .5, 2.42, 1.5); K.box('bulbw', .34, .04, .16, .5, 2.39, 1.52); K.glow((.5, 2.3, 1.7), '#ffd9a0', 2.4); K.light('point', (.5, 2.2, 1.9), '#ffcf90', 55, .15); n = poster(K, 'po1', 'KNOCK IT OFF', 'THE NEIGHBOURS', '#1c2450', '#ffe28a', '#ff5a7a', art='fist'); K.board(n, .7, 1.0, -.95, 1.0, 1.44, d=.02)
        K.tube('steel', [(-1.2, 2.9, 0), (-1.2, 5.0, 0)], .03, 6); [K.tube('steel', [(-1.2 - .5 + .08 * k, 3.7 + .28 * k, 0), (-1.2 + .5 - .08 * k, 3.7 + .28 * k, 0)], .014, 4) for k in range(5)]
    # machines on the roof
    for i, (x, z, yaw) in enumerate(((-5.9, -5.4, 14), (6.1, -5.6, -10), (4.6, -8.9, 0))):
        with K.at((x, 0, z), yaw=yaw): K.box('acwhite', 1.7, 1.15, 1.1, 0, .16, 0, bevel=.03); K.box('dark', 1.5, .16, .9); K.cyl('dark', .42, .03, 0, .75, .55, 20, axis='z'); fan(K, f'fan{i}', .38, 0, .75, .6, 'steel', speed=5 + i * 2); [K.cyl('steel', q, .015, 0, .75, .63, 22, r2=q, caps=False, axis='z') for q in (.14, .27, .41)]; [K.box('dark', .5, .03, .02, .0, .28 + .07 * k, .56) for k in range(3)]; K.box('dark', .08, .7, .7, .87, .35, 0)
    for x, z in ((-3.4, -9), (2.4, -9.1), (10.8, -4.2)):
        K.cyl('steel', .16, .8, x, 0, z, 12); K.push((x, .98, z)); K.moving(f'vent{x}', kind='spin', axis='y', speed=3.); [K.quad('steel', (math.cos(a) * .24, -.16, math.sin(a) * .24), (math.cos(a + .35) * .24, -.16, math.sin(a + .35) * .24), (math.cos(a + .8) * .12, .2, math.sin(a + .8) * .12), (math.cos(a + .5) * .12, .2, math.sin(a + .5) * .12)) for a in np.arange(0, 6.28, .52)]; K.moving(None); K.pop()
    K.mats['steel']['double'] = True
    pipes(K, 'rust', -11.8, 0, .4, -5, 1); K.tube('rust', [(-12.4, .22, -4.4), (-7.6, .22, -4.4), (-7.3, .22, -5)], .07, 8); K.tube('steel', [(3, .14, -5.9), (12.4, .14, -5.9)], .05, 8)
    leafmat(K); [plant(K, x, z, 1.2, 'letter2' if i % 2 else 'red', seed=i) for i, (x, z) in enumerate(((-7.1, -4.9), (-11.7, -3.4), (11.6, -2.6), (8.2, -4.6)))]
    for x in (-11.2, -10.2): K.box('wood', .5, .05, .5, x, .45, -3.6); [K.box('dark', .03, .45, .03, x + a * .22, 0, -3.6 + b * .22) for a in (-1, 1) for b in (-1, 1)]; K.box('wood', .5, .45, .04, x, .5, -3.83)
    K.bulbs('black', 'bulbw', (-7.6, 2.95, -5.8), (-5.1, 5.3, -7.7), .35, 6, size=.45); K.bulbs('black', 'bulbw', (5.1, 5.3, -7.7), (8.0, 3.3, -6.4), .35, 6, size=.45); K.bulbs('black', 'bulbw', (-12.8, 2.2, -3), (-7.6, 2.95, -5.8), .4, 8, size=.45)
    for i, (x, z, w, d, h, y) in enumerate([(-34, -46, 15, 10, 52, -34), (-19, -52, 12, 10, 45, -34), (-8, -62, 13, 10, 54, -34), (5, -58, 11, 9, 47, -34), (17, -48, 13, 10, 50, -34), (31, -44, 14, 10, 44, -34), (-26, -30, 9, 9, 33, -30), (24, -28, 10, 9, 35, -30), (-13, -36, 9, 8, 32, -30), (12, -34, 8, 8, 33, -30), (46, -52, 14, 10, 52, -34), (-48, -50, 14, 10, 47, -34), (0, -38, 9, 8, 30, -30)]): tower(K, x, z, w, d, h, i % 5, y=y, lit=1.5, tint=.34); K.ball('redl', .16, x, y + h + .3, z, 6); K.glow((x, y + h + .3, z), '#ff3030', 2.6, 1, .7)
    for t, c, x, y, z, w, h in (('HOTEL', '#ffb02e', -24, 1.5, -25.4, 6, 1.7), ('NOODLES', '#ff4f9a', 21.5, 3, -23.4, 6.5, 1.7), ('OPEN', '#5ef2ff', 10.8, 1.4, -29.9, 4, 1.5)): n = K.sign(t, w, h, '#0d0a1e', c, emit=2.6, neon=True, px=60); K.board(n, w, h, x, y, z, frame='black'); K.glow((x, y + h / 2, z + .6), c, 7, 1 if t == 'OPEN' else 0, .6)
    for s in (-1, 1):
        for k in range(3): K.box('concrete', .5, .95, 1.5, s * 6.3, 0, -1.9 + k * 1.55, bevel=.05); K.box('letter' if k % 2 else 'white', .52, .16, 1.3, s * 6.3, .55, -1.9 + k * 1.55)
    K.light('area', (0, 7, 5), '#ffd0e8', 420, w=12, h=2, to=(0, 0, 0)); K.light('sun', (0, 20, 0), '#a0a4ff', .5, .1, to=(5, 0, 8)); K.light('area', (-10, 5, 4), '#ff6ab0', 160, w=2, h=3, to=(-4, 0, 0)); K.light('area', (10, 5, 4), '#4fc0ff', 170, w=2, h=3, to=(4, 0, 0)); K.light('point', (-6.4, 3.4, -6), '#ffd090', 60, .2)
    for x, z in ((-3.1, -5.5), (-4.0, -5.1), (-4.7, -5.8), (-7.6, -4.5), (3.2, -5.4), (4.1, -5.2), (4.9, -5.9), (8.6, -4.7), (9.6, -4.3), (-2.4, -6.2), (2.5, -6.1), (-8.5, -4.1)): K.people((x, 0, z), r.uniform(-16, 16))
    return K
