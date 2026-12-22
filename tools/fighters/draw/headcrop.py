"""Head part of a finished front drawing, as the reference for the big head portrait.  python kl/headcrop.py ids..."""
import sys, numpy as np; sys.path.insert(0, 't2')
from PIL import Image
from joints import detect
for i in sys.argv[1:]:
    im = Image.open(f'kl/o/{i}_f.png').convert('RGB'); a = np.asarray(im); k, s = detect(a); al = np.asarray(Image.open(f't2/in/{i}_r.png'))[..., 3]
    # the cut-out starts 8 pixels above the figure: find where it sits in the drawing
    bg = np.abs(a.astype(int) - a[4:8, :].mean((0, 1))).sum(-1) > 40; top = np.nonzero(bg.sum(1) > 6)[0].min(); sh = (k[5][1] + k[6][1]) / 2; cx = (k[0][0] + (k[3][0] + k[4][0]) / 2) / 2; side = (sh - top) * 1.12 + 16; x0 = cx - side / 2; y0 = top - 10
    c = im.crop((int(x0), int(max(0, y0)), int(x0 + side), int(max(0, y0) + side))).resize((768, 768), Image.LANCZOS); c.save(f'kl/o/{i}_hc.png'); print(i, int(side), 'px')
