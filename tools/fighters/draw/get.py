import os; os.environ["HF_HUB_DISABLE_PROGRESS_BARS"]="1"
from huggingface_hub import snapshot_download
snapshot_download("black-forest-labs/FLUX.2-klein-4B",local_dir="/work/kl/w",allow_patterns=["*.json","text_encoder/*","transformer/*","vae/*","tokenizer/*","scheduler/*","LICENSE*"],max_workers=3)
print("ALL",flush=True)
