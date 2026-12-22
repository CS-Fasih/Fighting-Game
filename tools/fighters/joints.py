"""Find the skeleton inside a sculpt: pose detector on a front picture of the model, depth from the model itself."""
import sys, json, numpy as np; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from show import raster
_m = None
def detect(img):
    global _m
    import torch
    from transformers import AutoProcessor, VitPoseForPoseEstimation
    if _m is None: n = "usyd-community/vitpose-base-simple"; _m = (AutoProcessor.from_pretrained(n), VitPoseForPoseEstimation.from_pretrained(n))
    h, w = img.shape[:2]; i = _m[0](img, boxes=[[[0, 0, w, h]]], return_tensors="pt")
    with torch.no_grad(): o = _m[1](**i)
    r = _m[0].post_process_pose_estimation(o, boxes=[[[0, 0, w, h]]])[0][0]; return r["keypoints"].numpy(), r["scores"].numpy()
def front(v, f, n, a, H=1024):
    """picture seen from the front (camera at -y looking +y, z up) and the nearest / farthest depth per pixel"""
    lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2; k = (H - 60) / (hi[2] - lo[2]); W = int((hi[0] - lo[0]) * k + 60)
    P = np.stack([(v[:, 0] - c[0]) * k + W / 2, H / 2 - (v[:, 2] - c[2]) * k, v[:, 1]], 1).astype(np.float32)
    O, Z, T = raster(P, f, np.concatenate([n, a[:, :3] / 255.], 1).astype(np.float32), W, H)
    Q = P.copy(); Q[:, 2] *= -1; O2, Z2, T2 = raster(Q, f[:, ::-1].copy(), np.zeros((len(v), 1), np.float32), W, H)
    sh = np.clip(O[..., :3] @ np.array([-.3, -.8, .5]), 0, 1) * .6 + .5; im = np.where((T >= 0)[..., None], O[..., 3:] * sh[..., None], .8); return (np.clip(im, 0, 1) * 255).astype(np.uint8), np.where(T >= 0, Z, np.nan), np.where(T2 >= 0, -Z2, np.nan), lambda p: np.array([(p[0] - W / 2) / k + c[0], (H / 2 - p[1]) / k + c[2]]), lambda x, z: ((x - c[0]) * k + W / 2, H / 2 - (z - c[2]) * k)
KP = ["nose", "eyeL", "eyeR", "earL", "earR", "shL", "shR", "elL", "elR", "wrL", "wrR", "hipL", "hipR", "knL", "knR", "anL", "anR"]
def find(d):
    z = np.load(d + "/hi.npz"); v, f, n, a = z["v"], z["f"], z["n"], z["a"]; im, zn, zf, inv, fwd = front(v, f, n, a); k, s = detect(im); J = {}; from scipy import ndimage as ndi; ix = ndi.distance_transform_edt(np.isnan(zn) | np.isnan(zf), return_distances=False, return_indices=True); zn, zf = zn[ix[0], ix[1]], zf[ix[0], ix[1]]      # beside the outline: take the nearest part of the body
    for nme, p, c in zip(KP, k, s):
        x, zz = inv(p); u, w = int(round(p[0])), int(round(p[1])); u, w = np.clip(u, 0, im.shape[1] - 1), np.clip(w, 0, im.shape[0] - 1); r = 4
        near, far = np.nanmedian(zn[w - r:w + r + 1, u - r:u + r + 1]), np.nanmedian(zf[w - r:w + r + 1, u - r:u + r + 1]); J[nme] = [float(x), float((near + far) / 2), float(zz), float(c), float(near), float(far)]
    from PIL import Image, ImageDraw
    g = Image.fromarray(im); dr = ImageDraw.Draw(g)
    for nme, p in zip(KP, k): dr.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], outline=(255, 0, 255), width=3)
    g.save(d + "/joints.jpg"); json.dump(J, open(d + "/joints.json", "w"), indent=1); return J
if __name__ == "__main__":
    J = find(sys.argv[1]); [print(k, [round(x, 3) for x in v]) for k, v in J.items()]
