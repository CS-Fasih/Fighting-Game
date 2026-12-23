#!/usr/bin/env python3
"""Where the puddles are on every wet floor: one small picture (48 x 28 metres, 32 dots per metre) instead of noise that is calculated for every dot in every frame."""
import os
import numpy as np
from PIL import Image
f = lambda v: v - np.floor(v); h = lambda x, y: f(np.sin(x * 41.3 + y * 289.1) * 43758.5453)
def n2(x, y):
    i, j = np.floor(x), np.floor(y); a, b = x - i, y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b
W, H = 1536, 896; x, z = np.meshgrid((np.arange(W) + .5) / 32 - 24, (np.arange(H) + .5) / 32 - 16); v = n2(x * .55, z * .55) * .65 + n2(x * 1.7 + 7, z * 1.7 + 7) * .35
v = np.clip((v - .4) / .28, 0, 1); Image.fromarray((v * 255 + .5).astype(np.uint8)).convert('RGB').save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/surfaces/puddles.webp'), quality=92)
