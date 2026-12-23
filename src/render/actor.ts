import * as THREE from 'three';
import { Rig, type ModelMeta } from './rigging';
import { addBundle, hold, loadTexture, memory, release, touch, type Bundle } from './assets';
import { ink, paint, quick, swift, type Bones, type Paint } from './shade';

const TYPES = { f32: Float32Array, i8: Int8Array, u16: Uint16Array, u8: Uint8Array, u32: Uint32Array, i16: Int16Array } as const;
export interface PartMaps { color: THREE.Texture; normal: THREE.Texture; surface: THREE.Texture }
export interface ModelAsset { meta: ModelMeta; geo: THREE.BufferGeometry[]; /** the same bodies for the ink line */ ink: THREE.BufferGeometry[]; maps: PartMaps[]; bundle: Bundle; /** made for the quick paint */ quick: boolean }
const cache = new Map<string, Promise<ModelAsset>>();
interface Swap { body: boolean; g: THREE.BufferGeometry; full: THREE.BufferAttribute; light: THREE.BufferAttribute }
const swaps = new Set<Swap>();
/** the fighters themselves are always drawn with every triangle. On weaker phones the ink line around them uses the lighter version: same points, about a third of the triangles */
export function setLight(on: boolean) { if (memory.light === on) return; memory.light = on; for (const s of swaps) if (!s.body) s.g.setIndex(on ? s.light : s.full); }
/** the very weakest phones use the lighter version for the bodies as well */
export function setLean(on: boolean) { if (memory.lean === on) return; memory.lean = on; for (const s of swaps) if (s.body) s.g.setIndex(on ? s.light : s.full); }

export function loadModel(id: string, base = import.meta.env.BASE_URL): Promise<ModelAsset> {
  const sw = quick.on, key = id + (memory.half ? '|h' : '') + (sw ? '|q' : ''); let p = cache.get(key); if (p) { void p.then((a) => touch(a.bundle)); return p; }
  p = (async () => {
    const dir = `${base}assets/models/${id}/`; const [meta, buf] = await Promise.all([fetch(dir + 'meta.json').then((r) => r.json() as Promise<ModelMeta>), fetch(dir + 'mesh.bin').then((r) => r.arrayBuffer())]);
    const own: Swap[] = [], ink: THREE.BufferGeometry[] = [], geo = meta.parts.map((part) => {
      const g = new THREE.BufferGeometry(), L = part.layout, arr = (k: string) => new TYPES[L[k].t](buf, L[k].o, L[k].n);
      g.setAttribute('position', new THREE.BufferAttribute(arr('position'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(arr('normal'), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(arr('uv'), 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(arr('skinIndex'), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(arr('skinWeight'), 4, true)); const full = new THREE.BufferAttribute(arr('index'), 1); g.setIndex(full);
      if (part.morphs?.length) { g.morphTargetsRelative = true; g.morphAttributes.position = part.morphs.map((n) => { const src = arr('m_' + n) as Int16Array, o = new Float32Array(src.length); for (let i = 0; i < o.length; i++) o[i] = src[i] / 200000; const a = new THREE.BufferAttribute(o, 3); a.name = n; return a; }); }
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.6);
      if (L.lod) { const i = new THREE.BufferGeometry(); i.attributes = g.attributes; i.morphAttributes = g.morphAttributes; i.morphTargetsRelative = g.morphTargetsRelative; i.boundingSphere = g.boundingSphere; const w = { body: false, g: i, full, light: new THREE.BufferAttribute(arr('lod'), 1) }, v = { ...w, body: true, g }; swaps.add(w).add(v); own.push(w, v); if (memory.lean) g.setIndex(w.light); i.setIndex(memory.light ? w.light : full); ink.push(i); } else ink.push(g);
      return g;
    });
    const maps = await Promise.all(meta.parts.map(async (q) => { if (meta.plain) { const color = await loadTexture(`${dir}${q.name}_c.webp`); return { color, normal: color, surface: color }; } if (sw) { const color = await loadTexture(`${dir}${q.name}_f.webp`, { keep: true }); return { color, normal: color, surface: color }; } const [color, normal, surface] = await Promise.all([loadTexture(`${dir}${q.name}_c.webp`, { keep: true }), loadTexture(`${dir}${q.name}_n.webp`, { srgb: false }), loadTexture(`${dir}${q.name}_m.webp`, { srgb: false })]); return { color, normal, surface }; }));
    const all = [...new Set(maps.flatMap((m) => [m.color, m.normal, m.surface]))]; hold(all); const bundle: Bundle = { holds: 0, used: 0, free: () => { cache.delete(key); release(all); for (const w of own) swaps.delete(w); for (const g of new Set([...geo, ...ink])) g.dispose(); } }; addBundle(bundle);
    return { meta, geo, ink, maps, bundle, quick: sw };
  })(); cache.set(key, p); p.catch(() => cache.delete(key)); return p;
}

/** recoloured clothes: one picture per part, parts without one keep theirs */
export async function loadTint(id: string, tint: string, base = import.meta.env.BASE_URL): Promise<(THREE.Texture | undefined)[]> { const a = await loadModel(id); return Promise.all(a.meta.parts.map((p) => (a.meta.tints?.[tint]?.includes(p.name) ? loadTexture(`${base}assets/models/${id}/${p.name}_${tint}${a.quick ? '_f' : ''}.webp`, { keep: true }) : undefined))); }

/** One fighter's body on screen. */
export class Actor {
  readonly rig: Rig; readonly group = new THREE.Group(); readonly meshes: THREE.Mesh[] = []; readonly lines: THREE.Mesh[] = []; readonly mats: Paint[] = []; private inkMat: THREE.ShaderMaterial; private inkHead: THREE.ShaderMaterial;
  private morph: Record<string, [THREE.Mesh, number][]> = {};
  private colors: (THREE.Texture | undefined)[];
  constructor(readonly asset: ModelAsset, colors?: (THREE.Texture | undefined)[]) {
    this.colors = colors ?? []; asset.bundle.holds++; hold(this.colors);
    this.rig = new Rig(asset.meta); this.group.add(this.rig.root); const I = new THREE.Matrix4();
    const bones: Bones | undefined = asset.quick ? { value: new Float32Array(this.rig.bones.length * 12) } : undefined; this.inkMat = ink(1.35, undefined, bones); this.inkHead = ink(0.45, undefined, bones);
    if (bones) { asset.geo.forEach((g, i) => {
      const mat = swift({ map: colors?.[i] ?? asset.maps[i].color, soft: asset.meta.parts[i].name === 'head' ? 0.85 : 0.7, bones }) as Paint, s = new THREE.Mesh(g, mat), l = new THREE.Mesh(asset.ink[i], asset.meta.parts[i].name === 'head' ? this.inkHead : this.inkMat); s.frustumCulled = l.frustumCulled = false; s.renderOrder = l.renderOrder = -2; this.mats.push(mat); this.meshes.push(s); this.lines.push(l); this.group.add(s, l);
      for (const [k, n] of Object.entries(s.morphTargetDictionary ?? {})) { (this.morph[k] ??= []).push([s, n]); l.morphTargetInfluences = s.morphTargetInfluences; }
    }); const first = this.lines[0], sk = this.rig.skeleton; const carry = () => { const o = bones.value; for (let i = 0; i < sk.bones.length; i++) { const a = sk.bones[i].matrixWorld.elements, b = sk.boneInverses[i].elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[i * 12 + r * 4 + c] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; } }; first.onBeforeRender = carry; this.meshes[0].onBeforeRender = carry; return; }
    asset.geo.forEach((g, i) => {
      const m = asset.maps[i], mat = paint({ map: colors?.[i] ?? m.color, normalMap: m.normal, surface: m.surface, soft: asset.meta.parts[i].name === 'head' ? 0.85 : 0.7 }); const s = new THREE.SkinnedMesh(g, mat); s.bind(this.rig.skeleton, I); s.castShadow = s.receiveShadow = true;
      const l = new THREE.SkinnedMesh(asset.ink[i], asset.meta.parts[i].name === 'head' ? this.inkHead : this.inkMat); l.bind(this.rig.skeleton, I); s.frustumCulled = l.frustumCulled = false; s.renderOrder = l.renderOrder = -2; /* first, so that nothing is painted behind them for nothing */ this.mats.push(mat); this.meshes.push(s); this.lines.push(l); this.group.add(s, l);
      for (const [k, n] of Object.entries(s.morphTargetDictionary ?? {})) { (this.morph[k] ??= []).push([s, n]); l.morphTargetInfluences = s.morphTargetInfluences; }
    });
  }
  /** face: how strongly one expression shows */
  face(name: string, v: number) { for (const [m, i] of this.morph[name] ?? []) m.morphTargetInfluences![i] = v; }
  flash(c: THREE.Color, k: number) { for (const m of this.mats) { m.userData.u.uFlash.value.copy(c); m.userData.u.uFlashAmt.value = k; } }
  dissolve(k: number) { for (const m of this.mats) m.userData.u.uDissolve.value = k; this.inkMat.uniforms.uDissolve.value = this.inkHead.uniforms.uDissolve.value = k; }
  /** the reward skin: cast in gold */
  gild() { for (const m of this.mats) { if (m instanceof THREE.ShaderMaterial) { m.uniforms.uGold.value = 1; continue; } m.map = m.map!; m.color.set(0xffc95a); m.metalness = 1; m.roughness = 0.34; m.envMapIntensity = 1.5; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot( sampledDiffuseColor.rgb, vec3( .3, .59, .11 ) ); diffuseColor.rgb = diffuse * ( .3 + 1.1 * smoothstep( .0, .55, l ) ); }').replace(/metalness \* smoothstep\( \.35, \.8, surf\.r \)/, 'metalness').replace('clamp( surf.g, .18, 1. )', '( .55 + .45 * surf.g )'); }; m.customProgramCacheKey = () => 'gold'; m.needsUpdate = true; } }
  dispose() { this.asset.bundle.holds--; touch(this.asset.bundle); release(this.colors); this.colors = []; this.group.removeFromParent(); this.mats.forEach((m) => m.dispose()); this.inkMat.dispose(); this.inkHead.dispose(); this.rig.skeleton.dispose(); }
}
