import sys, os, numpy as np, cv2
from PIL import Image
sys.path.insert(0, "/home/user/Fighting-Game/tools/characters")
from build_model import cutout
import scipy.ndimage as ndi
src, name = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")); h, w = im.shape[:2]
for i, half in enumerate((im[:, :w // 2], im[:, w // 2:])):
    m = cutout(half); a = cv2.GaussianBlur((m * 255).astype(np.uint8), (3, 3), 0)
    out = np.dstack([half, a]); ys, xs = np.nonzero(m); p = 6
    out = out[max(0, ys.min() - p):ys.max() + p, max(0, xs.min() - p):xs.max() + p]
    Image.fromarray(out).save(f"t2/in/{name}_{'fb'[i]}.png"); print(name, 'fb'[i], out.shape)
