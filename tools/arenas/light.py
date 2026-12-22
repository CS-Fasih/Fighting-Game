"""Blender: light the arena with real light bounces and store it.  python light.py alley [samples] [size]"""
import bpy, sys, json, numpy as np, time, math
B = "/work/ar/"; name = sys.argv[1]; spp = int(sys.argv[2]) if len(sys.argv) > 2 else 96; size = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; t0 = time.time()
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
z = np.load(B + f'out/{name}.npz'); J = json.load(open(B + f'out/{name}.json')); Z = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)
lin = lambda h: [((int(h[i:i + 2], 16) / 255.) ** 2.2) for i in (1, 3, 5)]
V, F = Z(z['v']).astype(np.float32), z['f'].astype(np.int32); me = bpy.data.meshes.new('arena'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F), dtype=np.int32) * 3)
for nme, k in (('tex', 'uv'), ('light', 'uv2')): u = me.uv_layers.new(name=nme); u.data.foreach_set('uv', z[k][F.ravel()].astype(np.float32).ravel())
me.uv_layers.active = me.uv_layers['light']; order = sorted(J['info'], key=lambda m: J['mats'].index(m)); slot = {J['mats'].index(m): i for i, m in enumerate(order)}
target = bpy.data.images.new('light', size, size, float_buffer=True, alpha=False)
for m in order:
    d = J['info'][m]; M = bpy.data.materials.new(m); M.use_nodes = True; N, Lk = M.node_tree.nodes, M.node_tree.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(d['file']); uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'tex'; Lk.new(uv.outputs[0], im.inputs[0])
    if d['emit']:
        e = N.new('ShaderNodeEmission'); e.inputs[1].default_value = d['emit']; Lk.new(im.outputs[0], e.inputs[0]); out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); Lk.new(e.outputs[0], out.inputs[0])
    else: Lk.new(im.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0
    if d['alpha']:                                              # light passes where the picture is empty
        out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket; tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); Lk.new(im.outputs['Alpha'], mx.inputs[0]); Lk.new(tr.outputs[0], mx.inputs[1]); Lk.new(src, mx.inputs[2]); Lk.new(mx.outputs[0], out.inputs[0])
    b = N.new('ShaderNodeTexImage'); b.image = target; N.active = b; me.materials.append(M)
me.polygons.foreach_set('material_index', np.array([slot[i] for i in z['mat']], np.int32)); me.update(); me.validate(); ob = bpy.data.objects.new('arena', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
from mathutils import Vector
for l in J['lights']:
    kind = {'point': 'POINT', 'spot': 'SPOT', 'area': 'AREA', 'sun': 'SUN'}[l['kind']]; L = bpy.data.lights.new('l', kind); L.color = lin(l['color']); L.energy = l['power']; o = bpy.data.objects.new('l', L); o.location = Z(np.array(l['pos'])); bpy.context.scene.collection.objects.link(o)
    if kind == 'POINT': L.shadow_soft_size = l['size']
    if kind == 'SPOT': L.shadow_soft_size = l['size']; L.spot_size = math.radians(l['spot']); L.spot_blend = .6
    if kind == 'SUN': L.angle = l['size']
    if kind == 'AREA': L.shape = 'RECTANGLE'; L.size = l['w'] or 1; L.size_y = l['h'] or 1
    if l['to'] is not None: d = Vector(Z(np.array(l['to']))) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.max_bounces = 5; c.diffuse_bounces = 4; c.sample_clamp_indirect = 4; c.use_light_tree = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; sk = J['sky'] or {}; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = [*lin(sk.get('ambient', '#1a2040')), 1]; bg.inputs[1].default_value = sk.get('power', .4)
b = sc.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 3; b.target = 'IMAGE_TEXTURES'; print('baking', len(F), round(time.time() - t0, 1), flush=True)
bpy.ops.object.bake(type='DIFFUSE'); a = np.zeros(size * size * 4, np.float32); target.pixels.foreach_get(a); np.save(B + f'out/{name}_light.npy', a.reshape(size, size, 4)[::-1, :, :3].astype(np.float16)); print('lit in', round(time.time() - t0, 1), 's')
