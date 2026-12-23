import * as THREE from 'three';

// Pictures and models that live in graphics memory. What is on screen is held. Everything else stays loaded for
// quick reuse until the budget is used up; then the things nobody has looked at for the longest time go first.

/** half: pictures at half size, light: models with fewer triangles, budget: megabytes of graphics memory */
export const memory = { half: false, light: false, /** the last reserve, see setLean in actor.ts */ lean: false, budget: 520 };

interface Slot { key: string; p: Promise<THREE.Texture>; tex: THREE.Texture | null; mb: number; holds: number; used: number }
const slots = new Map<string, Slot>(), of = new WeakMap<THREE.Texture, Slot>(); let clock = 0;
export interface TextureOpts { srgb?: boolean; /** repeats like wallpaper */ wrap?: boolean; mips?: boolean; /** which set of picture coordinates */ channel?: number; /** never at half size, not even on small phones */ keep?: boolean }

export function loadTexture(url: string, o: TextureOpts = {}): Promise<THREE.Texture> {
  const half = memory.half && !o.keep, key = url + (half ? '|h' : ''), old = slots.get(key); if (old) { old.used = ++clock; return old.p; }
  const slot: Slot = { key, tex: null, mb: 0, holds: 0, used: ++clock, p: null! };
  slot.p = (async () => {
    const res = await fetch(url); if (!res.ok) throw new Error('no picture ' + url); let img = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    if (half && img.width > 1024) { const s = img; img = await createImageBitmap(s, { resizeWidth: s.width >> 1, resizeHeight: s.height >> 1, resizeQuality: 'high' }); s.close(); }
    const t = new THREE.Texture(img), mips = o.mips !== false; t.flipY = false; t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mips ? 4 : 1; t.channel = o.channel ?? 0; if (o.wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // the graphics chip has its own copy after the first use, so the unpacked picture can go
    t.onUpdate = () => { t.onUpdate = null; img.close(); }; t.needsUpdate = true; slot.tex = t; slot.mb = (img.width * img.height * 4 * (mips ? 1.333 : 1)) / 1048576; of.set(t, slot); return t;
  })(); slots.set(key, slot); slot.p.catch(() => slots.delete(key)); return slot.p;
}
/** Many pictures of one size in a single texture, so that a whole place can be drawn at once. Every layer repeats like wallpaper. */
export class Stack extends THREE.ExternalTexture {
  private gl: WebGL2RenderingContext | null = null; private ready = false;
  constructor(readonly w: number, readonly h: number, private sheets: ImageBitmap[]) { super(null as never); this.wrapS = this.wrapT = THREE.RepeatWrapping; }
  /** hands the layers to the graphics chip, with a breath in between if wanted */
  *fill(r: THREE.WebGLRenderer): Generator<void> {
    if (this.ready) return; this.ready = true; const gl = (this.gl = r.getContext() as WebGL2RenderingContext), T = gl.TEXTURE_2D_ARRAY, tex = gl.createTexture()!; const L = Math.floor(Math.log2(Math.max(this.w, this.h))) + 1, plain = () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); };
    const use = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, tex); }; use(); gl.texStorage3D(T, L, gl.SRGB8_ALPHA8, this.w, this.h, this.sheets.length);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(T, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, r.capabilities.getMaxAnisotropy()));
    for (let i = 0; i < this.sheets.length; i++) { use(); plain(); gl.texSubImage3D(T, 0, 0, 0, i, this.w, this.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.sheets[i]); this.sheets[i].close(); r.resetState(); yield; }
    use(); gl.generateMipmap(T); r.resetState(); this.sheets = []; this.sourceTexture = tex;
  }
  /** plain: a little softer at a flat angle, but quicker */
  filter(r: THREE.WebGLRenderer, plain: boolean) { const gl = this.gl, e = gl?.getExtension('EXT_texture_filter_anisotropic'); if (!gl || !e || !this.sourceTexture) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.sourceTexture as WebGLTexture); gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, plain ? 1 : Math.min(4, r.capabilities.getMaxAnisotropy())); r.resetState(); }
  /** for whoever could not wait */
  now(r: THREE.WebGLRenderer) { if (!this.ready) for (const _ of this.fill(r)) void _; }
  override dispose() { if (this.gl && this.sourceTexture) this.gl.deleteTexture(this.sourceTexture as WebGLTexture); this.sourceTexture = null as never; super.dispose(); }
}
/** loads pictures into one stack; they are brought to the size of the stack */
export function loadStack(key: string, urls: string[], w: number, h: number): Promise<Stack> {
  const old = slots.get(key); if (old) { old.used = ++clock; return old.p as Promise<Stack>; } const slot: Slot = { key, tex: null, mb: 0, holds: 0, used: ++clock, p: null! };
  slot.p = Promise.all(urls.map(async (u) => { const res = await fetch(u); if (!res.ok) throw new Error('no picture ' + u); const i = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); if (i.width === w && i.height === h) return i; const o = await createImageBitmap(i, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); i.close(); return o; })).then((l) => { const t = new Stack(w, h, l); slot.tex = t; slot.mb = (w * h * 4 * 1.333 * urls.length) / 1048576; of.set(t, slot); return t; });
  slots.set(key, slot); slot.p.catch(() => slots.delete(key)); return slot.p as Promise<Stack>;
}
type List = Iterable<THREE.Texture | null | undefined>;
export function hold(list: List) { for (const t of list) { const s = t && of.get(t); if (s) { s.holds++; s.used = ++clock; } } }
export function release(list: List) { for (const t of list) { const s = t && of.get(t); if (s) { s.holds--; s.used = ++clock; } } }

/** something bigger that can be thrown away as a whole, like a model with its pictures */
export interface Bundle { holds: number; used: number; free(): void }
const bundles = new Set<Bundle>();
export const addBundle = (b: Bundle) => { b.used = ++clock; bundles.add(b); };
export const touch = (b: Bundle) => { b.used = ++clock; };

const sent = new WeakSet<THREE.Texture>();
/** hands pictures to the graphics chip one by one, with a breath in between, so nothing stutters when they first appear */
export async function prime(r: THREE.WebGLRenderer, list: List) { for (const t of list) { if (!t || sent.has(t)) continue; sent.add(t); if (t instanceof Stack) { for (const _ of t.fill(r)) { void _; await breathe(4); } } else r.initTexture(t); await breathe(4); } }

let since = 0, share = 1;
/** Lets the picture run on, but only once a job has used up its share of time. On a device where one picture takes long, the shares grow, so loading never drags on. */
export async function breathe(ms = 10) { const a = performance.now(); if (a - since < ms * share) return; await new Promise((q) => setTimeout(q)); since = performance.now(); share = Math.max(1, Math.min(12, (since - a) / 16)); }

let loads = 0;
/** nothing is thrown away while something is being loaded; call the returned function when the new things are in use */
export function begin(): () => void { loads++; let open = true; return () => { if (!open) return; open = false; if (--loads === 0) tidy(); }; }
export const inUse = () => { let mb = 0; for (const s of slots.values()) mb += s.mb; return mb; };
function tidy() {
  if (inUse() <= memory.budget) return;
  for (const b of [...bundles].filter((q) => q.holds <= 0).sort((a, b) => a.used - b.used)) { b.free(); bundles.delete(b); sweep(); if (inUse() <= memory.budget) return; }
}
function sweep() { for (const s of [...slots.values()].filter((q) => q.tex && q.holds <= 0).sort((a, b) => a.used - b.used)) { if (inUse() <= memory.budget) return; s.tex!.dispose(); slots.delete(s.key); } }
