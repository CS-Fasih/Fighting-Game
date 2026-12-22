"""quick look at an arena without Blender lighting (or with, when it exists): python shade.py alley out.jpg [lit]"""
import sys, json, numpy as np; sys.path.insert(0, "/work/t2"); from show import raster
from PIL import Image
B = "/work/ar/"
def see(name, cam=(0, 1.5, 7), look=(0, 1.3, 0), fov=34, W=1500, H=700, light=None):
    z = np.load(B + f'out/{name}.npz'); J = json.load(open(B + f'out/{name}.json')); v, f = z['v'], z['f']; c, l = np.array(cam, float), np.array(look, float); F = l - c; F /= np.linalg.norm(F); R = np.cross(F, [0, 1, 0]); R /= np.linalg.norm(R); U = np.cross(R, F); p = v - c; X, Y, D = p @ R, p @ U, p @ F; near = .15; ok = (D[f] > near).all(1); k = H / 2 / np.tan(np.radians(fov / 2)); d = np.maximum(D, near); P = np.stack([X / d * k + W / 2, H / 2 - Y / d * k, d], 1).astype(np.float32); iw = 1 / d
    A = np.concatenate([z['uv'] * iw[:, None], z['uv2'] * iw[:, None], iw[:, None]], 1).astype(np.float32); O, Zb, T = raster(P, f[ok].astype(np.int32)[:, ::1], A, W, H); idx = np.nonzero(ok)[0]; hit = T >= 0; t = idx[np.maximum(T, 0)]; w = O[..., 4:5] + 1e-12; uv = O[..., :2] / w; u2 = O[..., 2:4] / w; img = np.zeros((H, W, 3)); m = z['mat'][t]
    for i in np.unique(m[hit]):
        q = J['info'][J['mats'][i]]; s = np.asarray(Image.open(q['file']).convert('RGB')).astype(float) / 255; k2 = hit & (m == i); a = uv[k2]; h, ww = s.shape[:2]; c0 = s[((1 - a[:, 1] % 1) * h).astype(int) % h, ((a[:, 0] % 1) * ww).astype(int) % ww] ** 2.2; img[k2] = c0 * (q['emit'] or 1)
    if light is not None:
        e = np.array([bool(J['info'][n]['emit']) if n in J['info'] else False for n in J['mats']]); k2 = hit & ~e[m]; S = light.shape[0]; a = u2[k2]; img[k2] *= light[np.clip(((1 - a[:, 1]) * S).astype(int), 0, S - 1), np.clip((a[:, 0] * S).astype(int), 0, S - 1)]
    img = img * 1.; img = img / (1 + img * .35) if light is not None else img; return (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
if __name__ == '__main__':
    L = np.load(B + f'out/{sys.argv[1]}_light.npy').astype(float) if len(sys.argv) > 3 else None; Image.fromarray(see(sys.argv[1], light=L)).save(sys.argv[2], quality=90)
