"""Take a well-made, fully rigged human hand from the free MakeHuman base (CC0)."""
import bpy, json, numpy as np, sys
import addon_utils; addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.rigservice import RigService
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
macro = TargetService.get_default_macro_info_dict(); print(macro)
sex = float(sys.argv[1]); mus = float(sys.argv[2]); wt = float(sys.argv[3]); age = float(sys.argv[4]); out = sys.argv[5]
macro.update(gender=sex, muscle=mus, weight=wt, age=age)
h = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(h, "game_engine"); bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get(); me = h.evaluated_get(dg).to_mesh() if False else h.data
print("verts", len(me.vertices), "groups", len(h.vertex_groups)); print([b.name for b in rig.data.bones])
# shape keys: bake the mix
co = np.zeros(len(me.vertices) * 3, np.float32)
if me.shape_keys:
    base = np.zeros_like(co); me.shape_keys.key_blocks[0].data.foreach_get("co", base); co = base.copy()
    for k in me.shape_keys.key_blocks[1:]:
        t = np.zeros_like(co); k.data.foreach_get("co", t); co += (t - base) * k.value
else: me.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
faces = [list(p.vertices) for p in me.polygons]; uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); li = [list(p.loop_indices) for p in me.polygons]
gn = {g.index: g.name for g in h.vertex_groups}; W = {}
for v in me.vertices:
    for g in v.groups:
        if g.weight > 1e-4: W.setdefault(gn[g.group], []).append((v.index, g.weight))
bones = {b.name: [list(rig.matrix_world @ b.head_local), list(rig.matrix_world @ b.tail_local)] for b in rig.data.bones}
np.savez(out, co=co, uv=uv, faces=np.array(faces, dtype=object), loops=np.array(li, dtype=object), weights=json.dumps({k: v for k, v in W.items()}), bones=json.dumps(bones), allow_pickle=True); print("saved", co.min(0), co.max(0), len(faces))
print(sorted(W)[:80])
