import os, sys, time; os.environ.update(ATTN_BACKEND="sdpa", SPARSE_ATTN_BACKEND="sdpa", SPARSE_CONV_BACKEND="cpu"); sys.path.insert(0, "/work/t2/code"); sys.path.insert(0, "/work/t2")
import torch; torch.set_grad_enabled(False)
from sculpt import load; from trellis2.modules.sparse import SparseTensor
m = load("slat_flow_img2shape_dit_1_3B_1024_bf16"); m.blocks = m.blocks[:3]; N = 6300
co = torch.cat([torch.zeros(N, 1), torch.randint(0, 64, (N, 3))], 1).int(); x = SparseTensor(feats=torch.randn(N, 32), coords=co); c = torch.randn(1, 4101, 1024); t = torch.tensor([500.])
m(x, t, c); t0 = time.time(); m(x, t, c); print("3 blocks", round(time.time() - t0, 2), "s")
from torch.profiler import profile, ProfilerActivity
with profile(activities=[ProfilerActivity.CPU]) as p: m(x, t, c)
print(p.key_averages().table(sort_by="self_cpu_time_total", row_limit=14, max_name_column_width=40))
