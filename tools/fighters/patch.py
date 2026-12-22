"""Make the TRELLIS.2 code run on a processor without a graphics card."""
import re, pathlib
R = pathlib.Path("/work/t2/code/trellis2")
def sub(p, a, b, n=1):
    f = R / p; s = f.read_text()
    if b in s: return
    assert a in s, (p, a); f.write_text(s.replace(a, b, n))

sub("modules/sparse/config.py", "['none', 'spconv', 'torchsparse', 'flex_gemm']:", "['none', 'spconv', 'torchsparse', 'flex_gemm', 'cpu']:")
sub("modules/sparse/config.py", "['xformers', 'flash_attn', 'flash_attn_3']:", "['xformers', 'flash_attn', 'flash_attn_3', 'sdpa']:")
sub("modules/sparse/attention/full_attn.py", "    else:\n        raise ValueError(f\"Unknown attention module: {config.ATTN}\")",
"""    elif config.ATTN == 'sdpa':
        assert len(q_seqlen) == 1, 'cpu path handles one object at a time'
        if num_all_args == 1:
            q, k, v = qkv.unbind(dim=1)
        elif num_all_args == 2:
            k, v = kv.unbind(dim=1)
        q, k, v = (t.transpose(0, 1)[None] for t in (q, k, v))
        out = torch.nn.functional.scaled_dot_product_attention(q, k, v)[0].transpose(0, 1)
    else:
        raise ValueError(f"Unknown attention module: {config.ATTN}")""")
(R / "modules/sparse/conv/conv_cpu.py").write_text('''import math
import torch
import torch.nn as nn
import torch.nn.functional as F
from .. import SparseTensor

def sparse_conv3d_init(self, in_channels, out_channels, kernel_size, stride=1, dilation=1, padding=None, bias=True, indice_key=None):
    assert stride == 1 and padding is None and kernel_size == 3 and dilation == 1
    self.in_channels, self.out_channels = in_channels, out_channels
    self.weight = nn.Parameter(torch.empty((out_channels, 3, 3, 3, in_channels)))
    if bias: self.bias = nn.Parameter(torch.empty(out_channels))
    else: self.register_parameter("bias", None)

def neighbours(coords):
    c = coords[:, 1:].long() + 1; S = int(c.max()) + 2
    code = (c[:, 0] * S + c[:, 1]) * S + c[:, 2]
    order = torch.argsort(code); sc = code[order]; N = len(code)
    out = torch.empty(N, 27, dtype=torch.int64)
    for t in range(27):
        d, h, w = t // 9 - 1, t // 3 % 3 - 1, t % 3 - 1
        q = code + (d * S + h) * S + w
        p = torch.searchsorted(sc, q).clamp_(max=N - 1)
        out[:, t] = torch.where(sc[p] == q, order[p], N)
    return out

def sparse_conv3d_forward(self, x: SparseTensor) -> SparseTensor:
    nb = x.get_spatial_cache('cpu_nb')
    if nb is None:
        nb = neighbours(x.coords); x.register_spatial_cache('cpu_nb', nb)
    f = torch.cat([x.feats, x.feats.new_zeros(1, x.feats.shape[1])])
    N, Ci = x.feats.shape; Co = self.out_channels
    W = self.weight.reshape(Co, 27 * Ci); step = max(256, int(2 ** 25 // (27 * Ci)))
    out = x.feats.new_empty(N, Co)
    for s in range(0, N, step):
        g = f.index_select(0, nb[s:s + step].reshape(-1)).reshape(-1, 27 * Ci)
        out[s:s + step] = F.linear(g, W, self.bias)
    return x.replace(out)

def sparse_inverse_conv3d_init(self, *a, **k): raise NotImplementedError
def sparse_inverse_conv3d_forward(self, x): raise NotImplementedError
''')
sub("models/sc_vaes/fdg_vae.py", "from o_voxel.convert import flexible_dual_grid_to_mesh", '''
def flexible_dual_grid_to_mesh(coords, dual_vertices, intersected_flag, split_weight, aabb, grid_size, train=False):
    """Dual-grid surface: one vertex in each active cell, one quad over each crossed cell edge."""
    assert not train
    aabb = torch.tensor(aabb); size = (aabb[1] - aabb[0]) / grid_size
    c = coords.long(); S = int(c.max()) + 3
    code = (c[:, 0] * S + c[:, 1]) * S + c[:, 2]
    order = torch.argsort(code); sc = code[order]
    off = torch.tensor([[[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
                        [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
                        [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]])
    v = (c.float() + dual_vertices.float()) * size + aabb[0]
    quads = []
    for a in range(3):
        cc = c[intersected_flag[:, a].bool()]
        q = cc[:, None] + off[a][None]
        k = (q[..., 0] * S + q[..., 1]) * S + q[..., 2]
        p = torch.searchsorted(sc, k).clamp_(max=len(sc) - 1)
        ok = (sc[p] == k).all(1)
        quads.append(order[p][ok])
    quads = torch.cat(quads)
    w = split_weight.float().reshape(-1)[quads]
    first = (w[:, 0] * w[:, 2] > w[:, 1] * w[:, 3])[:, None]
    f = torch.where(first, quads[:, [0, 1, 2, 0, 2, 3]], quads[:, [0, 1, 3, 3, 1, 2]]).reshape(-1, 3)
    return v, f
''')
sub("representations/mesh/base.py", "import cumesh\nfrom flex_gemm.ops.grid_sample import grid_sample_3d", "cumesh = grid_sample_3d = None")
print("patched")
