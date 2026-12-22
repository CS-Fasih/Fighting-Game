"""Recoloured outfits. Skin, eyes and hair stay, cloth changes.  python tint.py [ids...] [--show]"""
import sys, os, json, numpy as np, cv2; from PIL import Image
OUT = "/home/user/Fighting-Game/public/assets/models/"
# ('h', hue from, hue to, new hue, saturation x, brightness x, least saturation)  or  ('n', darkest, lightest, new hue, new saturation, brightness x, brightness +, most saturation) for greys, black and white
LATE = {
 'joule': [('h', 160, 215, 288, 1., 1.05, .2), ('n', .15, .75, 250, .38, .8, 0, .22)], 'broth': [('h', 335, 372, 168, .9, .95, .5)], 'terminus': [('h', 200, 250, 350, 1.1, 1.15, .22), ('h', 350, 374, 44, 1., 1.3, .55)], 'stat': [('h', 52, 95, 16, 1., 1., .36, .5), ('h', 205, 250, 275, .9, 1.1, .25)],
 'suds': [('h', 195, 230, 102, .8, 1., .22), ('h', 340, 372, 212, 1., 1., .45), ('h', 42, 62, 328, .9, 1., .45)], 'velvet': [('h', 325, 372, 158, .9, 1.1, .3)], 'sameday': [('h', 165, 200, 50, 1., 1.02, .3), ('h', 310, 348, 262, .95, 1., .35)], 'lullaby': [('h', 250, 300, 344, 1.05, 1.05, .2)],
 'brine': [('h', 40, 60, 352, .95, .95, .5), ('h', 120, 180, 214, 1.1, 1.1, .22)], 'latch': [('h', 33, 50, 338, .8, .9, .6), ('h', 110, 180, 232, 1.05, 1.15, .2)], 'bramble': [('h', 70, 150, 292, .85, 1.2, .18)], 'dirtnap': [('n', 0., .4, 268, .6, 1.5, .05, .4)], 'curfew': [('h', 205, 255, 356, 1., 1.1, .2)]}
OFF = {
 'joule': [('h', 160, 215, 338, .8, 1.25, .2), ('h', 8, 40, 172, .85, 1., .72), ('n', .15, .75, 210, .5, .75, 0, .22)], 'broth': [('n', .62, 1., 230, .45, .34, 0, .2), ('h', 335, 372, 44, .95, 1.2, .5)], 'terminus': [('h', 200, 250, 150, .8, 1.35, .22), ('h', 350, 374, 28, 1., 1.2, .55)], 'stat': [('h', 52, 95, 330, .8, 1., .36, .5), ('h', 205, 250, 200, .3, 2.6, .25)],
 'suds': [('h', 195, 230, 20, .7, .7, .22), ('h', 340, 372, 140, .8, .8, .45), ('h', 42, 62, 15, .95, 1., .45), ('h', 100, 165, 46, 1., 1.5, .25)], 'velvet': [('h', 325, 372, 224, 1.05, 1.25, .3)], 'sameday': [('h', 165, 200, 264, .75, .75, .3), ('h', 310, 348, 84, .9, 1.02, .35)], 'lullaby': [('h', 250, 300, 176, 1., 1.15, .2), ('n', 0., .3, 200, .15, 1., .55, .35)],
 'brine': [('h', 40, 60, 18, 1., .95, .5), ('n', .5, 1., 160, .5, .55, 0, .3)], 'latch': [('h', 33, 50, 356, .9, .75, .6), ('h', 110, 180, 30, .5, .9, .2)], 'bramble': [('h', 70, 150, 44, .95, 1.35, .18), ('h', 325, 355, 205, .8, 1., .3)], 'dirtnap': [('n', 0., .4, 340, .55, 1.6, .1, .4)], 'curfew': [('h', 205, 255, 40, .12, 4.2, .2)]}
def paint(im, rules, keep):
    hsv = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_RGB2HSV); H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]; o = [H.copy(), S.copy(), V.copy()]; done = np.zeros(H.shape, bool)
    for r in rules:
        if r[0] == 'h': _, a, b, t, sm, vm, ms = r[:7]; mv = r[7] if len(r) > 7 else .04; c = (a + b) / 2; half = (b - a) / 2; d = (H - c + 180) % 360 - 180; w = np.clip((half + 8 - np.abs(d)) / 9, 0, 1) * np.clip((S - ms) / .1 + .5, 0, 1) * np.clip((V - mv) / .05, 0, 1); nh, ns, nv = (t + d * .4) % 360, np.clip(S * sm, 0, 1), np.clip(V * vm, 0, 1)
        else: _, lo, hi, t, sat, vm, va, mx = r; w = np.clip((V - lo) / .04 + .5, 0, 1) * np.clip((hi - V) / .04 + .5, 0, 1) * np.clip((mx - S) / .06 + .5, 0, 1); nh, ns, nv = np.full_like(H, t), np.full_like(S, sat), np.clip(V * vm + va, 0, 1)
        w = w * (1 - keep) * ~done; n_, lab_, st_, _ = cv2.connectedComponentsWithStats((w > .4).astype(np.uint8), connectivity=8)      # tattoos: small spots inside skin stay
        for q in range(1, n_):
            if 12 < st_[q, 4] < 5000:
                x, y, ww, hh = st_[q, :4]; y0, x0 = max(0, y - 4), max(0, x - 4); c_ = lab_[y0:y + hh + 4, x0:x + ww + 4] == q; ring = cv2.dilate(c_.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool) & ~c_
                if keep[y0:y + hh + 4, x0:x + ww + 4][ring].mean() > .45: w[y0:y + hh + 4, x0:x + ww + 4][c_] = 0
        k = w > .5; o[0] = np.where(k, nh, o[0]); o[1] = o[1] * (1 - w) + ns * w; o[2] = o[2] * (1 - w) + nv * w; done |= w > .35
    return np.clip(cv2.cvtColor(np.dstack(o).astype(np.float32), cv2.COLOR_HSV2RGB) * 255, 0, 255).astype(np.uint8)
def run(i):
    d = OUT + i + '/'; m = json.load(open(d + 'meta.json')); m['tints'] = {}; skin = None; sh = []
    for q in sorted(m['parts'], key=lambda q: q['name'] != 'head'):
        im = np.asarray(Image.open(d + q['name'] + '_c.webp').convert('RGB')); lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
        if q['name'] == 'head': h_, w_ = im.shape[:2]; f = lab[int(h_ * .28):int(h_ * .42), int(w_ * .1):int(w_ * .26)].reshape(-1, 3); skin = np.median(f, 0)
        dl = np.sqrt((((lab - skin) * [.45, 1, 1]) ** 2).sum(-1)) if skin is not None else np.full(im.shape[:2], 99.); keep = np.clip((24 - dl) / 8, 0, 1)
        if q['name'] == 'head':
            keep[:int(h_ * .62), :int(w_ * .345)] = np.maximum(keep[:int(h_ * .62), :int(w_ * .345)], 0 if i in HAT else 1)      # the face itself never changes
            if i not in HAT: continue
        for nm, tb in (('late', LATE), ('off', OFF)):
            if i not in tb: continue
            r = tb[i]; r = [x for x in r if q['name'] != 'head' or x[0] == 'h']; o = paint(im, r, keep); Image.fromarray(o).save(f"{d}{q['name']}_{nm}.webp", quality=88, method=5); m['tints'].setdefault(nm, []).append(q['name']); sh.append(o)
    json.dump(m, open(d + 'meta.json', 'w')); print(i, m['tints']); return sh
HAT = {'broth', 'terminus', 'brine'}
if __name__ == '__main__':
    ids = [a for a in sys.argv[1:] if a[0] != '-'] or [x for x in sorted(os.listdir(OUT)) if x in LATE and os.path.exists(OUT + x + '/meta.json')]; [run(i) for i in ids]
