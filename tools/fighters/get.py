import os; os.environ["HF_HUB_DISABLE_PROGRESS_BARS"]="1"
from huggingface_hub import hf_hub_download, snapshot_download, list_repo_files
D="/work/t2"
snapshot_download("microsoft/TRELLIS.2",repo_type="space",local_dir=D+"/code",allow_patterns=["trellis2/**","app.py","requirements.txt","LICENSE*","README.md"])
print("code ok",flush=True)
for f in ("pipeline.json","texturing_pipeline.json"):
    try: hf_hub_download("microsoft/TRELLIS.2-4B",f,local_dir=D+"/w")
    except Exception as e: print(f,e)
W=["ss_flow_img_dit_1_3B_64_bf16","shape_dec_next_dc_f16c32_fp16","tex_dec_next_dc_f16c32_fp16","slat_flow_img2shape_dit_1_3B_512_bf16","slat_flow_imgshape2tex_dit_1_3B_512_bf16","slat_flow_img2shape_dit_1_3B_1024_bf16","slat_flow_imgshape2tex_dit_1_3B_1024_bf16"]
for w in W:
    for e in (".json",".safetensors"): hf_hub_download("microsoft/TRELLIS.2-4B","ckpts/"+w+e,local_dir=D+"/w")
    print(w,flush=True)
for e in (".json",".safetensors"): hf_hub_download("microsoft/TRELLIS-image-large","ckpts/ss_dec_conv3d_16l8_fp16"+e,local_dir=D+"/w")
fs=list_repo_files("Comfy-Org/TRELLIS.2"); print([f for f in fs if 'dino' in f.lower()],flush=True)
for f in fs:
    if 'dino' in f.lower() and f.endswith('.safetensors'): hf_hub_download("Comfy-Org/TRELLIS.2",f,local_dir=D+"/dino")
print("ALL",flush=True)
