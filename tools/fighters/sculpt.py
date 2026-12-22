"""Image(s) -> complete textured 3D model with TRELLIS.2 on the processor.  python sculpt.py out_dir seed img1.png [img2.png ...] [--res 512|1024]"""
import os, sys, time, json, gc, argparse
os.environ.update(ATTN_BACKEND="sdpa", SPARSE_ATTN_BACKEND="sdpa", SPARSE_CONV_BACKEND="cpu")
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D + "/code")
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image
torch.set_grad_enabled(False)
from trellis2.modules.sparse import SparseTensor
import trellis2.models as M
from trellis2.pipelines import samplers
P = json.load(open(D + "/w/pipeline.json"))["args"]
T0 = time.time()
def log(*a): print(f"[{time.time()-T0:6.0f}s]", *a, flush=True)

def load(name, dtype=None):
    from safetensors.torch import load_file
    cfg = json.load(open(f"{D}/w/ckpts/{name}.json"))
    args = dict(cfg["args"])
    if dtype is torch.float32: args["use_fp16"] = False
    cls = getattr(M, cfg["name"])
    has = 'initialize_weights' in cls.__dict__ or hasattr(cls, 'initialize_weights'); init = getattr(cls, 'initialize_weights', None)
    if has: cls.initialize_weights = lambda self: None
    keep = nn.Linear.reset_parameters, nn.modules.conv._ConvNd.reset_parameters
    nn.Linear.reset_parameters = nn.modules.conv._ConvNd.reset_parameters = lambda self: None
    m = cls(**args)
    nn.Linear.reset_parameters, nn.modules.conv._ConvNd.reset_parameters = keep
    if has: cls.initialize_weights = init
    sd = load_file(f"{D}/w/ckpts/{name}.safetensors")
    own = {k: v.dtype for k, v in m.state_dict().items()}; sd = {k: v.to(dtype or own[k]) for k, v in sd.items() if k in own}
    miss = m.load_state_dict(sd, strict=False, assign=True)
    assert not miss.unexpected_keys, miss.unexpected_keys[:4]
    if [k for k in miss.missing_keys if 'freqs' not in k and 'rope_phases' not in k]: log("missing", miss.missing_keys[:4])
    return m.eval()

def quick(m):
    """decoders: heavy sums in 16 bit, everything that adds up stays in 32 bit"""
    from trellis2.modules.sparse.conv.conv import SparseConv3d
    for w in m.modules():
        if isinstance(w, SparseConv3d): w.fast = True
        if type(w) is nn.Linear and w.weight.shape[0] * w.weight.shape[1] >= 64 * 256:
            w._w16 = w.weight.to(torch.bfloat16)
            def fwd(x, w=w):
                if x.shape[0] < 512: return F.linear(x, w.weight, w.bias)
                o = F.linear(x.to(torch.bfloat16), w._w16).float(); return o + w.bias if w.bias is not None else o
            w.forward = fwd
    return m

def dino():
    from transformers import DINOv3ViTConfig, DINOv3ViTModel
    from safetensors.torch import load_file
    c = DINOv3ViTConfig(hidden_size=1024, intermediate_size=4096, num_hidden_layers=24, num_attention_heads=16, num_register_tokens=4, patch_size=16, image_size=224)
    m = DINOv3ViTModel(c); sd = load_file(D + "/dino/clip_vision/dino_v3_vit_l.safetensors")
    own = m.state_dict(); fix = {}
    for k, v in sd.items():
        t = k if k in own else ("model." + k if "model." + k in own else None)
        if t is None: log("unused", k); continue
        fix[t] = v
    r = m.load_state_dict(fix, strict=False); left = [k for k in r.missing_keys if 'inv_freq' not in k]
    if left: log("dino missing", left[:5])
    return m.eval()

def conds(imgs, sizes):
    m = dino(); out = {}
    layers = m.model.layer
    mean, std = torch.tensor([.485, .456, .406])[:, None, None], torch.tensor([.229, .224, .225])[:, None, None]
    for s in sizes:
        out[s] = []
        for im in imgs:
            x = torch.from_numpy(np.asarray(im.resize((s, s), Image.LANCZOS).convert("RGB")).astype(np.float32) / 255).permute(2, 0, 1)
            x = ((x - mean) / std)[None]
            h = m.embeddings(x, bool_masked_pos=None); pos = m.rotary_emb(x)
            for l in layers: h = l(h, position_embeddings=pos)
            if isinstance(h, tuple): h = h[0]
            out[s].append(F.layer_norm(h, h.shape[-1:]))
    return out

def square(im):
    """Crop to the figure and lay it on black, the way the model was trained."""
    assert im.mode == "RGBA"
    if max(im.size) > 1024: k = 1024 / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    a = np.asarray(im)[..., 3]; ys, xs = np.nonzero(a > 204)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); cx, cy, s = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0)
    im = im.crop((int(cx - s // 2), int(cy - s // 2), int(cx + s // 2), int(cy + s // 2)))
    n = np.asarray(im).astype(np.float32) / 255
    return Image.fromarray((n[..., :3] * n[..., 3:4] * 255).astype(np.uint8))

FAST = True
def multistep(s, model, x, cond, steps, rescale_t, guidance_interval, **kw):
    """second order: every step also uses the direction of the one before (Adams-Bashforth), so 8 steps are as exact as many more plain ones"""
    t = np.linspace(1, 0, steps + 1); t = (rescale_t * t / (1 + (rescale_t - 1) * t)).tolist(); old = hold = zone = None; lo, hi = guidance_interval
    for a, b in zip(t[:-1], t[1:]):
        h = a - b; v = s._get_model_prediction(model, x, a, cond, guidance_interval=guidance_interval, **kw)[2]; z = lo <= a <= hi
        d = v + (v - old) * (h / (2 * hold)) if old is not None and z == zone else v; x = x - d * h; old, hold, zone = v, h, z
    return x
class Views:
    """Use every view of the figure: average what the model sees from each one."""
    def __init__(self, base, cs, mode): self.base, self.cs, self.mode, self.i = base, cs, mode, 0
    def run(self, model, noise, key, **kw):
        p = dict(P[key]["params"]); p.update(kw.pop("params", {}))
        s = getattr(samplers, P[key]["name"])(**P[key]["args"]); n = len(self.cs)
        inner = s._inference_model
        if n > 1:
            pick = {"i": 0}
            raw = type(s).__mro__
            def many(mdl, x_t, t, cond, **k):
                if self.mode == "turns":
                    c = self.cs[pick["i"] % n]; pick["i"] += 1
                    return inner(mdl, x_t, t, c, **k)
                g = k.pop("guidance_strength"); lo, hi = k.pop("guidance_interval"); k.pop("neg_cond"); r = k.pop("guidance_rescale", 0)
                from trellis2.pipelines.samplers.flow_euler import FlowEulerSampler
                f = lambda c: FlowEulerSampler._inference_model(s, mdl, x_t, t, c, **k)
                pos = f(self.cs[0])
                for c in self.cs[1:]: pos = pos + f(c)
                pos = pos * (1 / n)
                if g == 1 or not lo <= t <= hi: return pos
                neg = f(self.cs[0][:, :1] * 0); pred = pos * g + neg * (1 - g)
                if r > 0:
                    a, b = s._pred_to_xstart(x_t, t, pos), s._pred_to_xstart(x_t, t, pred)
                    d = list(range(1, a.ndim)); sa, sb = a.std(dim=d, keepdim=True), b.std(dim=d, keepdim=True)
                    b = b * (sa / sb) * r + b * (1 - r); pred = s._xstart_to_pred(x_t, t, b)
                return pred
            s._inference_model = many
        if FAST and n == 1: return multistep(s, model, noise, cond=self.cs[0], neg_cond=self.cs[0][:, :1] * 0, **p, **kw)
        return s.sample(model, noise, cond=self.cs[0], neg_cond=self.cs[0][:, :1] * 0, verbose=False, **p, **kw).samples

def norm(slat, key, back=False):
    m, s = torch.tensor(P[key]["mean"])[None], torch.tensor(P[key]["std"])[None]
    return (slat - m) / s if back else slat * s + m

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("seed", type=int); ap.add_argument("imgs", nargs="+")
    ap.add_argument("--res", type=int, default=1024); ap.add_argument("--mode", default="mean"); ap.add_argument("--steps", type=int, default=8)
    ap.add_argument("--decode", action="store_true")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); o = a.out + "/"
    def finish(s, x, res):
        d = quick(load("shape_dec_next_dc_f16c32_fp16", torch.float32)); d.set_resolution(res); mesh, subs = d(s, return_subs=True); del d; gc.collect(); mesh = mesh[0]; log("mesh", len(mesh.vertices), len(mesh.faces))
        d = quick(load("tex_dec_next_dc_f16c32_fp16", torch.float32)); v = d(x, guide_subs=subs); v = v * .5 + .5; del d; gc.collect(); log("paint", len(v.coords))
        from trellis2.models.sc_vaes.fdg_vae import LAST
        assert torch.equal(LAST["c"], v.coords[:, 1:])
        np.savez(o + "raw.npz", c=LAST["c"].numpy().astype(np.int16), d=LAST["d"].float().numpy(), i=LAST["i"].numpy().astype(bool), w=LAST["w"].float().numpy().reshape(-1), a=(v.feats.clamp(0, 1) * 255).round().numpy().astype(np.uint8), res=res); log("done")
    if a.decode:
        sf, sc, res = torch.load(o + "shape.pt"); xf, xc = torch.load(o + "tex.pt"); finish(SparseTensor(feats=sf, coords=sc), SparseTensor(feats=xf, coords=xc), res); sys.exit()
    ims = [square(Image.open(p)) for p in a.imgs]
    for i, im in enumerate(ims): im.save(o + f"in{i}.png")
    c = conds(ims, [512, 1024] if a.res > 512 else [512]); gc.collect(); log("images read")
    torch.manual_seed(a.seed); st = {"params": {"steps": a.steps}}
    m = load("ss_flow_img_dit_1_3B_64_bf16")
    z = Views(None, c[512], a.mode).run(m, torch.randn(1, m.in_channels, m.resolution, m.resolution, m.resolution), "sparse_structure_sampler", **st); del m; gc.collect(); log("planned"); torch.save(z, o + "plan.pt")
    m = load("ss_dec_conv3d_16l8_fp16", torch.float32); occ = m(z.float()) > 0; del m; gc.collect()
    r = 32; q = occ.shape[2] // r; occ = F.max_pool3d(occ.float(), q, q, 0) > .5 if q > 1 else occ
    co = torch.argwhere(occ)[:, [0, 2, 3, 4]].int(); log("cells", len(co)); torch.save(co, o + "cells.pt")
    m = load("slat_flow_img2shape_dit_1_3B_512_bf16")
    s = Views(None, c[512], a.mode).run(m, SparseTensor(feats=torch.randn(len(co), m.in_channels), coords=co), "shape_slat_sampler", **st); del m; gc.collect()
    s = norm(s, "shape_slat_normalization"); log("rough shape")
    res = 512
    if a.res > 512:
        d = quick(load("shape_dec_next_dc_f16c32_fp16", torch.float32)); hc = d.upsample(s, upsample_times=4); del d; gc.collect()
        co = torch.cat([hc[:, :1], ((hc[:, 1:] + .5) / 512 * (a.res // 16)).int()], 1).unique(dim=0); log("fine cells", len(co)); res = a.res
        m = load("slat_flow_img2shape_dit_1_3B_1024_bf16")
        s = Views(None, c[1024], a.mode).run(m, SparseTensor(feats=torch.randn(len(co), m.in_channels), coords=co), "shape_slat_sampler", **st); del m; gc.collect()
        s = norm(s, "shape_slat_normalization"); log("fine shape")
    torch.save((s.feats, s.coords, res), o + "shape.pt")
    m = load(f"slat_flow_imgshape2tex_dit_1_3B_{512 if a.res == 512 else 1024}_bf16"); n = norm(s, "shape_slat_normalization", True)
    x = Views(None, c[512 if a.res == 512 else 1024], a.mode).run(m, n.replace(torch.randn(len(s.coords), m.in_channels - s.feats.shape[1])), "tex_slat_sampler", concat_cond=n, **st); del m; gc.collect()
    x = norm(x, "tex_slat_normalization"); torch.save((x.feats, x.coords), o + "tex.pt"); log("colours")
    finish(s, x, res)
