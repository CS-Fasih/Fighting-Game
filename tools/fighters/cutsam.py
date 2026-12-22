"""Cut a rendered character out of its backdrop with SAM 2.1 (box around the figure + points on the body).  python cutsam.py in.png out.png ..."""
import sys, numpy as np, torch, cv2, scipy.ndimage as ndi; sys.path.insert(0, 't2')
from PIL import Image
from transformers import Sam2Model, Sam2Processor
from joints import detect
N = "facebook/sam2.1-hiera-base-plus"; torch.set_grad_enabled(False); M = Sam2Model.from_pretrained(N).eval(); Pc = Sam2Processor.from_pretrained(N)
def cut(src, dst, head=False):
    im = Image.open(src).convert("RGB"); a = np.asarray(im); h, w = a.shape[:2]
    lab = cv2.cvtColor(a.astype(np.float32) / 255, cv2.COLOR_RGB2LAB); bg = np.median(np.concatenate([lab[:, :6].reshape(-1, 3), lab[:, -6:].reshape(-1, 3)]), 0); d = np.sqrt((((lab - bg) * [.5, 1.5, 1.5]) ** 2).sum(-1)) > 14; d = ndi.binary_opening(d, iterations=2); ys, xs = np.nonzero(d); box = [float(max(0, xs.min() - 6)), float(max(0, ys.min() - 6)), float(min(w - 1, xs.max() + 6)), float(min(h - 1, ys.max() + 6))]
    if head: cx = (box[0] + box[2]) / 2; pts = [[cx, h * .35], [cx, h * .5], [cx, h * .65], [cx, h * .12 + box[1] * .8], [cx, box[3] - 14]]
    else:
        k, s = detect(a); q = {i: k[i] for i in range(17) if s[i] > .3}; pts = [q[i].tolist() for i in (0, 5, 6, 9, 10, 11, 12, 15, 16) if i in q]
        if 5 in q and 12 in q: pts.append(((q[5] + q[12]) / 2).tolist())
        if 6 in q and 11 in q: pts.append(((q[6] + q[11]) / 2).tolist())
    x = Pc(images=im, input_boxes=[[box]], input_points=[[pts]], input_labels=[[[1] * len(pts)]], return_tensors="pt"); o = M(**x, multimask_output=False); m = Pc.post_process_masks(o.pred_masks, x["original_sizes"], binarize=False)[0][0, 0].numpy()
    # soft edge from the logits, sharpened with the picture edges
    fg = m > 0; l, n = ndi.label(fg); s = ndi.sum(fg, l, range(n + 1)); fg = np.isin(l, [i for i in range(1, n + 1) if s[i] > .004 * s.max()]); hole, n = ndi.label(~fg); sz = ndi.sum(~fg, hole, range(n + 1))
    for i in range(1, n + 1):
        z = hole == i
        if sz[i] < h * w * .0012 and not (z[0].any() or z[-1].any() or z[:, 0].any() or z[:, -1].any()): fg |= z
    t = np.full((h, w), cv2.GC_PR_BGD, np.uint8); t[fg] = cv2.GC_PR_FGD; t[ndi.binary_erosion(fg, iterations=4)] = cv2.GC_FGD; t[~ndi.binary_dilation(fg, iterations=4)] = cv2.GC_BGD; al = cv2.GaussianBlur((fg * 255).astype(np.uint8), (5, 5), 0); al = np.clip((al.astype(float) - 96) * 255 / 110, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(fg); p = 8; out = np.dstack([a, al])[max(0, ys.min() - p):ys.max() + p, max(0, xs.min() - p):xs.max() + p]; Image.fromarray(out).save(dst); r = out[..., 3:] / 255; Image.fromarray((out[..., :3] * r + np.array([255, 0, 255]) * (1 - r)).astype(np.uint8)).save(dst[:-4] + "_chk.jpg"); print(dst, out.shape, flush=True)
if __name__ == "__main__":
    A = [x for x in sys.argv[1:] if x != 'head']
    for i in range(0, len(A), 2): cut(A[i], A[i + 1], 'head' in sys.argv)
