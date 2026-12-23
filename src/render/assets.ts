import * as THREE from 'three';

// Pictures and models that live in graphics memory. What is on screen is held. Everything else stays loaded for
// quick reuse until the budget is used up; then the things nobody has looked at for the longest time go first.

/** half: pictures at half size, light: models with fewer triangles, budget: megabytes of graphics memory */
export const memory = { half: false, light: false, budget: 520 };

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
export async function prime(r: THREE.WebGLRenderer, list: List) { for (const t of list) { if (!t || sent.has(t)) continue; sent.add(t); r.initTexture(t); await breathe(4); } }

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
