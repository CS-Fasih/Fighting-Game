"""Cut a rendered character out of its plain backdrop: python cutr.py in.png out.png"""
import sys, numpy as np, cv2, scipy.ndimage as ndi
from PIL import Image
im = np.asarray(Image.open(sys.argv[1]).convert("RGB")); h, w = im.shape[:2]
# backdrop is a smooth grey gradient: fit a smooth surface to the border, then refine with GrabCut
lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_RGB2GRAY), (3, 3), 0); ed = cv2.Canny(g, 30, 80) > 0
yy, xx = np.mgrid[0:h, 0:w]; A = np.stack([np.ones(h * w), xx.ravel() / w, yy.ravel() / h, (xx.ravel() / w) ** 2, (yy.ravel() / h) ** 2, xx.ravel() * yy.ravel() / w / h, (yy.ravel() / h) ** 3], 1)
bgm = np.zeros((h, w), bool); bgm[:, :int(w * .1)] = bgm[:, -int(w * .1):] = True; bgm[:int(h * .02)] = True
for _ in range(4):
    X, _, _, _ = np.linalg.lstsq(A[bgm.ravel()], lab.reshape(-1, 3)[bgm.ravel()], rcond=None); fit = (A @ X).reshape(h, w, 3); dif = np.sqrt((((lab - fit) * [0.7, 1.5, 1.5]) ** 2).sum(-1)); bgm = dif < 9
m = np.full((h, w), cv2.GC_PR_BGD, np.uint8); m[dif > 16] = cv2.GC_PR_FGD; m[dif > 34] = cv2.GC_FGD
far = ndi.distance_transform_edt(~(ndi.binary_opening(dif > 16, iterations=2))) > 14; m[far] = cv2.GC_BGD
cv2.grabCut(cv2.cvtColor(im, cv2.COLOR_RGB2BGR), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
fg = (m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)
# soft floor shadow: colourless and only a little darker than the backdrop
ch = np.hypot(lab[..., 1] - fit[..., 1], lab[..., 2] - fit[..., 2]); sh = (ch < 5) & (lab[..., 0] < fit[..., 0]) & (lab[..., 0] > fit[..., 0] * .55) & (yy > h * .86) & ~ndi.binary_dilation(ed, iterations=1); fg &= ~sh
fg = ndi.binary_opening(fg, iterations=1); l, n = ndi.label(fg); s = ndi.sum(fg, l, range(n + 1)); fg = np.isin(l, [i for i in range(1, n + 1) if s[i] > .02 * s.max()])
hole, n = ndi.label(~fg)
for i, z in enumerate(ndi.find_objects(hole), 1):
    k = hole[z] == i
    edge = z[0].start == 0 or z[1].start == 0 or z[0].stop == h or z[1].stop == w
    if not edge and ('solid' in sys.argv or k.sum() < 60 or (k.sum() < 4000 and np.median(dif[z][k]) > 8)): fg[z][k] = True
a = cv2.GaussianBlur((fg * 255).astype(np.uint8), (3, 3), 0); ys, xs = np.nonzero(fg); p = 8
o = np.dstack([im, a])[max(0, ys.min() - p):ys.max() + p, max(0, xs.min() - p):xs.max() + p]; Image.fromarray(o).save(sys.argv[2])
t = o[..., 3:] / 255; Image.fromarray((o[..., :3] * t + np.array([255, 0, 255]) * (1 - t)).astype(np.uint8)).save(sys.argv[2][:-4] + "_chk.jpg"); print(o.shape)
