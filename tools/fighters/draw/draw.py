"""Draw pictures locally with FLUX.2 klein (Apache 2.0).  python draw.py jobs.json
job: {"out": path, "prompt": text, "refs": [paths], "w": 1024, "h": 1024, "seed": 1}"""
import sys, json, time, gc, os, torch
from PIL import Image
torch.set_grad_enabled(False); T0 = time.time(); W = os.path.dirname(os.path.abspath(__file__)) + "/w"
def log(*a): print(f"[{time.time()-T0:5.0f}s]", *a, flush=True)
from diffusers import Flux2KleinPipeline
jobs = [j for j in json.load(open(sys.argv[1])) if not os.path.exists(j["out"])]
if not jobs: sys.exit()
p = Flux2KleinPipeline.from_pretrained(W, transformer=None, vae=None, torch_dtype=torch.bfloat16); log("words model")
em = {}
for j in jobs:
    if j["prompt"] not in em: em[j["prompt"]] = p.encode_prompt(prompt=j["prompt"], device="cpu")[0]
del p; gc.collect(); log("words read")
p = Flux2KleinPipeline.from_pretrained(W, text_encoder=None, tokenizer=None, torch_dtype=torch.bfloat16); p.vae.to(torch.float32); p.set_progress_bar_config(disable=True); log("painter ready")
enc, dec = p.vae.encode, p.vae.decode
p.vae.encode = lambda x, **k: enc(x.float(), **k); p.vae.decode = lambda z, **k: dec(z.float(), **k)
for j in jobs:
    refs = [Image.open(r).convert("RGB") for r in j.get("refs", [])]; os.makedirs(os.path.dirname(j["out"]) or ".", exist_ok=True)
    im = p(image=refs or None, prompt_embeds=em[j["prompt"]], width=j.get("w", 1024), height=j.get("h", 1024), num_inference_steps=j.get("steps", 4), guidance_scale=1.0, generator=torch.Generator().manual_seed(j.get("seed", 1))).images[0]
    im.save(j["out"], quality=95); log(j["out"])
