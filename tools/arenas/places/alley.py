from common import *
def build():
    K = Kit('alley', 5); basics(K); m = K.mat; r = K.rng
    m('cobble', 'PavingStones142', '#b9a7a0', 2.6, rough=.35, shine=.9); m('brick', 'Bricks097', '#d9a08c', 2.2); m('brick2', 'Bricks074', '#c98f86', 2.4); m('plaster', 'PaintedPlaster016', '#e0b79a', 3.4); m('plaster2', 'PaintedPlaster015', '#7fa3a8', 3.2); m('tilew', 'Tiles133A', '#cfe0d8', 1.1); m('roof', 'RoofingTiles006', '#8a5a4a', 1.4); m('shut', 'CorrugatedSteel005', '#6f86a0', 1.8); m('shutr', 'CorrugatedSteel005', '#a8503a', 1.8)
    W = rooms(K, cols=4, rows=4, lit=.62, seed=5); stripes(K, 'aw1', '#c8321f', '#f2e2c4'); stripes(K, 'aw2', '#1f6a5a', '#efe6cc')
    K.sky = dict(top='#0c0a26', mid='#33205a', low='#8a3f4e', ambient='#3a3560', power=.55, stars=.5); K.fog = dict(color='#38203f', near=16, far=75); K.floor = dict(mat='cobble', wet=.85, normal='PavingStones142', size=2.6)
    K.plane('cobble', -22, 22, -34, 9); [K.box('dark', .3, .012, 2.6, 0, 0, -6 - 5 * k) for k in range(5)]; K.box('dark', 44, .012, .16, 0, 0, -3.1)
    # ---- left: the noodle bar
    f0 = -4.3; K.box('concrete', 11.6, .16, 1.0, -8.9, 0, f0 + .45); xl = -8.4
    K.wall('brick', 11.6, 3.4, -8.9, 0, f0, holes=[(.55, .0, 6.2, 2.75), (-4.5, .0, 1.1, 2.3)])
    with K.at((xl, 0, f0)):                                      # inside of the bar
        K.quad('tilew', (-3.1, 0, -2.6), (3.1, 0, -2.6), (3.1, 2.9, -2.6), (-3.1, 2.9, -2.6)); K.quad('tilew', (-3.1, 0, 0), (-3.1, 0, -2.6), (-3.1, 2.9, -2.6), (-3.1, 2.9, 0)); K.quad('tilew', (3.1, 0, -2.6), (3.1, 0, 0), (3.1, 2.9, 0), (3.1, 2.9, -2.6)); K.quad('concrete', (-3.1, .01, 0), (3.1, .01, 0), (3.1, .01, -2.6), (-3.1, .01, -2.6)); K.quad('woodd', (-3.1, 2.75, -2.6), (3.1, 2.75, -2.6), (3.1, 2.75, 0), (-3.1, 2.75, 0))
        K.box('woodd', 6.1, .95, .5, 0, .0, -.35); K.box('wood', 6.3, .07, .72, 0, .95, -.3, bevel=.015); [K.box('plank', .5, .8, .03, -2.7 + k * .6, .08, -.085) for k in range(10)]
        for k in range(3): K.box('wood', 5.4, .05, .3, 0, 1.45 + .42 * k, -2.42); [K.cyl(r.choice(['red', 'white', 'glassd', 'gold', 'crate']), .05 + .02 * r.random(), .16 + .12 * r.random(), -2.6 + j * .27 + r.random() * .08, 1.5 + .42 * k, -2.42, 9) for j in range(20) if r.random() < .85]
        for x in (-1.9, -.6): K.cyl('steel', .27, .42, x, 1.02, -.95, 16); K.cyl('steel', .29, .03, x, 1.42, -.95, 16); K.extra.setdefault('steam', []).append(K.world((x, 1.5, -.95)).round(2).tolist())
        K.box('steel', 2.6, 1.0, .6, -1.2, 0, -.98); [K.lathe('white', [(.05, 0), (.075, .01), (.13, .08), (.135, .085)], x, 1.02, -.25, 12) for x in (-2.4, -1.2, .4, 1.5, 2.5)]; [K.cyl('red', .11, .005, x, 1.085, -.25, 12) for x in (-2.4, .4, 2.5)]
        noren(K, K.picture('nor', cloth('NOODLES', '#1d3f7a', '#f4ead0')), 5.9, .62, 0, 2.08, .04, 6); [K.lampcone('red', 'bulbw', x, 2.0, -.45, .72) for x in (-2.1, 0, 2.1)]; [stool(K, x, .75) for x in (-2.5, -1.4, -.2, 1.1, 2.4)]
        K.light('area', (0, 2.6, -1.1), '#ffc27a', 190, w=5, h=1.4, to=(0, 0, -.6)); [K.light('point', (x, 1.95, -.4), '#ffb867', 26, .08) for x in (-2.1, 0, 2.1)]
        sg = K.sign('BROTH', 4.6, .95, '#2a0f12', '#ff5a2a', emit=2.4, neon=True); K.board(sg, 4.6, .95, -.2, 2.95, .26, frame='dark'); K.glow((-.2, 3.4, .5), '#ff6a30', 5.5, 0, .5); K.light('area', (-.2, 3.4, .5), '#ff6a3a', 70, w=4.4, h=.8, to=(-.2, 1.5, 4)); awning(K, 'aw1', 6.6, 1.15, 0, 2.92, .02)
    K.box('wood', 1.02, 2.24, .06, -13.4, 0, f0 - .1); K.box('gold', .04, .16, .05, -13.02, 1.0, f0 - .05); sg = K.sign('OPEN\n25 HRS', .9, .6, '#101a2a', '#5ef2ff', emit=2.2, neon=True); K.board(sg, .9, .6, -13.4, 2.45, f0 + .06, frame='black'); K.glow((-13.4, 2.75, f0 + .3), '#5ef2ff', 1.8, 1, .6)
    upper(K, -8.9, 3.4, f0, 11.6, 'plaster', W, r, 2); K.box('roof', 12.2, .3, 1.0, -8.9, 9.2, f0 + .1)
    # ---- right: shuttered shop, stairs, machines
    K.box('concrete', 11.6, .16, 1.0, 8.9, 0, f0 + .45); K.wall('plaster2', 11.6, 3.4, 8.9, 0, f0, holes=[(-3.6, .1, 3.2, 2.55), (.6, .1, 2.6, 2.4), (3.9, .1, 1.1, 2.2)])
    K.shutter('shutr', 3.2, 2.55, 5.3, .1, f0 - .1); K.board(K.picture('graf', graffiti()), 2.9, 1.6, 5.3, .55, f0 - .03, d=.02)
    with K.at((9.5, 0, f0)):
        K.quad('tilew', (-1.3, 0, -1.8), (1.3, 0, -1.8), (1.3, 2.6, -1.8), (-1.3, 2.6, -1.8)); K.quad('tilew', (-1.3, 0, 0), (-1.3, 0, -1.8), (-1.3, 2.6, -1.8), (-1.3, 2.6, 0)); K.quad('tilew', (1.3, 0, -1.8), (1.3, 0, 0), (1.3, 2.6, 0), (1.3, 2.6, -1.8)); K.box('white', 2.4, .95, .5, 0, .1, -.4); K.box('steel', 2.5, .06, .6, 0, 1.05, -.38); K.light('area', (0, 2.35, -.8), '#bfe6ff', 70, w=2.2, h=.8, to=(0, 0, -.6)); K.box('bulbc', 2.0, .05, .1, 0, 2.36, -.6)
        for k in range(4): K.lathe('plank', [(.0, 0), (.2, 0), (.2, .1), (.19, .11)], -.8 + (k % 2) * .5, 1.11 + (k // 2) * .115, -.38, 14)
        K.extra['steam'].append(K.world((-.4, 1.45, -.38)).round(2).tolist()); awning(K, 'aw2', 3.1, .95, 0, 2.72, .02, drop=.36); sg = K.sign('DUMPLINGS', 2.7, .56, '#0f3a34', '#ffe9a8', emit=1.7); K.board(sg, 2.7, .56, 0, 2.82, .16, frame='woodd')
    K.box('woodd', 1.04, 2.2, .06, 12.8, .1, f0 - .1); vending(K, 7.3, f0 + .62); vending(K, 11.6, f0 + .62, tint='#c4303a', name='vend2'); upper(K, 8.9, 3.4, f0, 11.6, 'brick2', W, r, 5); K.box('roof', 12.2, .3, 1.0, 8.9, 9.2, f0 + .1)
    # ---- the alley between them
    for s, mt in ((-1, 'brick'), (1, 'plaster')):
        x = s * 3.1
        a, b = ((x, 0, f0), (x, 0, -30)) if s < 0 else ((x, 0, -30), (x, 0, f0))
        K.quad(mt, a, b, (b[0], 9.2, b[2]), (a[0], 9.2, a[2]))
        with K.at((x, 0, 0), yaw=-90 * s):
            for k in range(5):
                z = (-7 - 4.6 * k) * -s * 1.; u = 7 + 4.6 * k; u = -u if s < 0 else u; u *= -1
                q = K.stack[-1]; K.box('dark', 1.3, 2.4, .1, u, 0, .03); K.board(r.choice(W), 1.0, 1.4, u, .75, .05, d=.1); K.window(1.1, 1.3, u - 1.9, 3.9, .1, cols=2, rows=1, glass=r.choice(W), sill='concrete'); K.window(1.1, 1.3, u + .4, 6.5, .1, cols=2, rows=1, glass=r.choice(W), sill='concrete'); K.ac(u + 1.2, 3.6, .2) if k % 2 else pipes(K, 'rust', u + 1.3, 0, 8.6, .08)
                if k < 4: t, c, bgc = [('LATE', '#ff4f9a', '#200a1a'), ('24H', '#5ef2ff', '#08202a'), ('TEA', '#9bff7a', '#0b200f'), ('BATH', '#ffb52e', '#241405'), ('KARAOKE', '#b58bff', '#160c2a'), ('SOUP', '#ff7a2b', '#240e05'), ('ROOMS', '#ff5470', '#26070d'), ('NAILS', '#7fd0ff', '#0a1a2a')][k * 2 + (s > 0)]; n = K.sign('\n'.join(t), .52, .5 * len(t) * .9 + .3, bgc, c, emit=2.6, neon=True, name=f'v{k}{s > 0:d}'); hh = .5 * len(t) * .9 + .3
        if True:
            for k in range(4):
                t = ['LATE', '24H', 'TEA', 'BATH', 'KARAOKE', 'SOUP', 'ROOMS', 'NAILS'][k * 2 + (s > 0)]; hh = .5 * len(t) * .9 + .3; z = -6.2 - 4.4 * k - (1.6 if s > 0 else 0); y = 2.9 + (k % 2) * .7; px = x - s * .62; K.board(f'v{k}{s > 0:d}', .52, hh, px, y, z, d=.14, frame='black'); K.box('dark', .4, .04, .04, x - s * .2, y + hh - .2, z); K.box('dark', .4, .04, .04, x - s * .2, y + .2, z); col = K.mats[f'v{k}{s > 0:d}']; c = ['#ff4f9a', '#5ef2ff', '#9bff7a', '#ffb52e', '#b58bff', '#ff7a2b', '#ff5470', '#7fd0ff'][k * 2 + (s > 0)]; K.glow((px, y + hh / 2, z + .25), c, 2.6, k == 1, .6); K.light('point', (px, y + hh / 2, z + .5), c, 34, .3)
    tower(K, 0, -34, 9, 4, 17, 1, lit=1.4); tower(K, -10, -38, 12, 6, 24, 3, lit=1.3); tower(K, 10, -40, 13, 6, 21, 4, lit=1.3); tower(K, -20, -30, 10, 6, 15, 2); tower(K, 21, -30, 10, 6, 17, 5)
    sg = K.sign('EAT LATE', 5.2, 1.5, '#1a0710', '#ff3f7a', emit=2.6, neon=True, sub='EAT GREAT'); K.board(sg, 5.2, 1.5, 0, 6.4, -31.6, frame='dark'); K.glow((0, 7.1, -31), '#ff3f7a', 9, 0, .6)
    # lanterns and bulbs over the street
    for k, z in enumerate((-4.6, -8.2, -12, -16.5, -21.5)):
        K.cable('black', (-3.1, 5.0, z), (3.1, 5.0, z), .35); n = 5 if k < 3 else 4
        for j in range(n): t = (j + .5) / n; xx = -3.1 + 6.2 * t; K.moving(f'lan{k}{j}', kind='swing', amp=.05 + .03 * r.random(), speed=.9 + .5 * r.random(), phase=r.random() * 6) if False else None; lantern(K, xx, 5.0 - .35 * 4 * t * (1 - t) - .55, z, r=.19, h=.34, color=['#ff5a2a', '#ffb02e', '#ff3f5a'][(j + k) % 3], drop=.4)
        K.light('point', (-1.4, 4.0, z), '#ffa060', 130, .3); K.light('point', (1.4, 4.0, z), '#ffa060', 130, .3)
    K.bulbs('black', 'bulbw', (-14.5, 5.6, f0 + 1.9), (-1, 5.9, f0 + 2.3), .7, 16); K.bulbs('black', 'bulbw', (1, 5.9, f0 + 2.3), (14.5, 5.6, f0 + 1.9), .7, 16); [K.cable('black', (-14 + 5 * k, 7.6, f0 + .3), (-9 + 5.4 * k, 6.6 + r.random(), f0 - 6 * r.random()), .5) for k in range(5)]
    # clutter
    for x, z, y in ((-2.75, f0 + .2, 0), (-2.75, f0 + .2, .42), (-3.3, f0 + .5, 0)): K.crate('crate', .62, .4, .46, x - .3, y, z + .3, r.uniform(-12, 12), 'woodd')
    for x in (3.5, 4.05): K.cyl('steel', .24, .78, x, 0, f0 + .75, 14); K.cyl('dark', .26, .05, x, .78, f0 + .75, 14)
    K.carton('carton', .55, .42, .4, 14, .16, f0 + .5, 10, 'tape'); K.carton('carton', .45, .36, .4, 13.9, .58, f0 + .5, -8, 'tape')
    for s in (-1, 1):                                             # ends of the fighting ground
        for k in range(7): K.crate('crate', .74, .5, .56, s * (6.25 + (k % 2) * .06), .5 * (k // 3) if k < 6 else 1.0, -1.5 + (k % 3) * .75 if k < 6 else -.7, 90 + r.uniform(-7, 7), 'woodd')
    K.light('sun', (0, 10, 0), '#8a8cff', .6, .2, to=(3, 0, -4)); K.light('area', (0, 7.5, 2.5), '#ffcfa0', 560, w=12, h=2, to=(0, 0, 0)); K.light('area', (-8, 6, 5), '#ff8a4a', 90, w=2, h=2, to=(-3, 0, 0)); K.light('area', (8, 6, 5), '#4fa8ff', 110, w=2, h=2, to=(3, 0, 0))
    for x, z in ((-2.4, -5.4), (-1.6, -5.9), (-.7, -5.5), (.3, -6.0), (1.2, -5.4), (2.2, -5.9), (-2.0, -7.3), (-.9, -7.6), (.2, -7.2), (1.4, -7.7), (2.4, -7.3), (-4.6, -3.3), (-12.3, -3.2), (-11.5, -3.4), (4.6, -3.2), (6.0, -3.3), (12.6, -3.2), (13.5, -3.4)): K.people((x, 0 if abs(x) < 3.1 else .16, z), r.uniform(-14, 14))
    return K
def cloth(t, bg, fg):
    im = Image.new('RGB', (1200, 130), bg); d = ImageDraw.Draw(im); f = fnt('Bungee', 86)
    for i, c in enumerate(t): d.text((1200 * (i + .5) / len(t), 66), c, font=f, fill=fg, anchor='mm')
    return im
def graffiti():
    im = Image.new('RGB', (900, 500), '#8f4632'); d = ImageDraw.Draw(im); r = random.Random(2)
    for _ in range(26): x, y, q = r.random() * 900, r.random() * 500, r.uniform(20, 90); d.ellipse([x - q, y - q, x + q, y + q], fill=r.choice(['#8f4632', '#9b5038', '#82402d', '#a85a40']))
    for off, col in ((16, '#160b1e'), (0, '#ffd23f')): d.text((450 + off * .4, 235 + off * .6), 'NIGHT', font=fnt('Bungee', 170), fill=col, anchor='mm', stroke_width=18 if off else 8, stroke_fill='#160b1e' if off else '#ff3fa4')
    d.text((450, 400), 'SHIFT', font=fnt('Bungee', 110), fill='#5ef2ff', anchor='mm', stroke_width=9, stroke_fill='#160b1e'); [d.line([(x, 300), (x, 300 + r.uniform(30, 130))], fill='#ff3fa4', width=7) for x in (180, 330, 560, 700)]; return im
def upper(K, x, y, z, w, mat, W, r, seed):
    H = []; n = 5
    for fl in range(2):
        for i in range(n): H.append((-w / 2 + w * (i + .5) / n, .75 + 2.85 * fl, 1.15, 1.45))
    K.wall(mat, w, 5.8, x, y, z, holes=H); K.box('concrete', w + .1, .16, .18, x, y - .05, z + .06); K.box('concrete', w + .1, .16, .18, x, y + 2.85, z + .06)
    for i, (c, q, a, b) in enumerate(H):
        K.window(a, b, x + c, y + q, z, glass=r.choice(W), cols=2, rows=2, sill='concrete')
        if i % 5 in (1, 3) and (i + seed) % 3: K.box('concrete', 1.9, .12, .85, x + c, y + q - .5, z + .45); K.push((x + c, 0, z + .85)); K.rail('dark', 1.9, .95, 0, y + q - .38, 0); K.pop(); K.box('dark', .03, .95, .8, x + c - .94, y + q - .38, z + .45); K.box('dark', .03, .95, .8, x + c + .94, y + q - .38, z + .45); [K.lathe('red', [(.0, 0), (.09, 0), (.12, .2), (.11, .2)], x + c - .6 + .5 * j, y + q - .37, z + .6, 10) for j in range(2)]
        elif (i + seed) % 4 == 0: K.ac(x + c, y + q - .72, z + .2)
        elif (i + seed) % 5 == 0:
            K.cable('black', (x + c - .9, y + q - .05, z + .5), (x + c + .9, y + q - .05, z + .5), .05); [K.quad(mt, (x + c - .8 + .55 * j, y + q - .75, z + .5), (x + c - .35 + .55 * j, y + q - .75, z + .5), (x + c - .35 + .55 * j, y + q - .08, z + .5), (x + c - .8 + .55 * j, y + q - .08, z + .5)) for j, mt in enumerate(('white', 'red', 'aw2'))]
    pipes(K, 'rust', x - w / 2 + .3, .16, 9.1, z + .08, 1)
