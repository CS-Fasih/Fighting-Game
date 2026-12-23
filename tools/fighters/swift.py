#!/usr/bin/env python3
"""One picture per fighter for weak phones: colour with the soft shade of the folds and the fine relief already painted in,
gloss and metal in the alpha channel (0..0.5 cloth and skin, 0.5..1 metal).  swift.py [NAME ...]   writes <part>_f.webp and <part>_<tint>_f.webp"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/models')
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def load(p, size=None):
    i = Image.open(p).convert('RGB'); i = i if size is None or i.size == size else i.resize(size, Image.LANCZOS); return np.asarray(i).astype(np.float32) / 255
def part(d, name, tints):
    c = Image.open(f'{d}/{name}_c.webp').convert('RGB'); size = c.size; n = load(f'{d}/{name}_n.webp', size) * 2 - 1; m = load(f'{d}/{name}_m.webp', size)
    ao = m[..., 2]; ao = ao + (.8 - ao) * (1 - step(.015, .035, ao))                                # zero marks the inside of the mouth
    # relief that needs no direction: ridges catch light, grooves lose it
    k = size[0] / 2048; bend = np.gradient(gaussian_filter(n[..., 0], 1.1 * k), axis=1) - np.gradient(gaussian_filter(n[..., 1], 1.1 * k), axis=0); wide = np.gradient(gaussian_filter(n[..., 0], 4 * k), axis=1) - np.gradient(gaussian_filter(n[..., 1], 4 * k), axis=0)
    relief = np.clip(1 + np.clip(bend * 1.1, -.3, .22) + np.clip(wide * 3.2, -.22, .16), .5, 1.3) * (1 - .35 * (1 - np.clip(n[..., 2], 0, 1)))
    shade = (.3 + .7 * ao) * relief; metal = step(.35, .8, m[..., 0]); gloss = 1 - np.clip(m[..., 1], .18, 1); a = np.clip(gloss * .5 * (1 - metal) + metal * (.5 + .5 * gloss), 0, 1)
    out = []
    for src, dst in [(f'{name}_c', f'{name}_f')] + [(f'{name}_{t}', f'{name}_{t}_f') for t in tints]:
        col = lin(load(f'{d}/{src}.webp', size)); o = np.dstack([srgb(np.clip(col * shade[..., None], 0, 1)), a]); Image.fromarray((o * 255 + .5).astype(np.uint8), 'RGBA').save(f'{d}/{dst}.webp', quality=88, alpha_quality=60, method=4, exact=True); out.append(os.path.getsize(f'{d}/{dst}.webp'))
    return sum(out)
def model(i):
    d = f'{R}/{i}'; meta = json.load(open(d + '/meta.json'))
    if meta.get('plain'): return None
    return i, sum(part(d, p['name'], [t for t, l in meta.get('tints', {}).items() if p['name'] in l]) for p in meta['parts'])
if __name__ == '__main__':
    ids = sys.argv[1:] or sorted(os.listdir(R))
    with ProcessPoolExecutor(3) as ex:
        for r in ex.map(model, ids):
            if r: print(r[0], round(r[1] / 1024), 'KB', flush=True)
