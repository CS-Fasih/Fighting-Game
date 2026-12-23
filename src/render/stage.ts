import * as THREE from 'three';
import { hold, loadTexture, release } from './assets';
import { Mirror, air, beams, halos, loadArena, moveAll, sky, steam, still, type Built, type Lit, type Mover } from './arena';
import { Crowd } from './crowd';
import { light } from './shade';

/** how the place lights the fighters */
export interface LightDef { dir: [number, number, number]; key: number; keyPow: number; sky: number; ground: number; skyPow: number; rimL: number; rimR: number; env?: number }
export interface StageDef { id: string; name: string; wet: number; light: LightDef; air?: 'rain' | 'petals' | 'steam' | 'dust' | 'embers' | 'mist' | 'confetti' | 'snow'; airColor?: number }

const L = (dir: [number, number, number], key: number, sky: number, ground: number, rimL: number, rimR: number, keyPow = 3, skyPow = 1.5, env = 0.8): LightDef => ({ dir, key, keyPow, sky, ground, skyPow, rimL, rimR, env });
export const STAGES: StageDef[] = [
  { id: 'rooftop', name: 'Rooftop Sign', wet: 0.7, light: L([-0.45, 0.75, 0.6], 0xffd9ea, 0x5a5fc0, 0x57305c, 0xff5aa8, 0x3fd0ff), air: 'dust', airColor: 0xff9ad0 },
  { id: 'alley', name: 'Broth Alley', wet: 0.85, light: L([-0.35, 0.8, 0.6], 0xffe2bd, 0x5a4f8c, 0x6b3a2c, 0xff8a2a, 0x4fb4ff), air: 'steam', airColor: 0xffe0c0 },
  { id: 'depot', name: 'Gate 12 Depot', wet: 1, light: L([-0.5, 0.75, 0.55], 0xffeccd, 0x4a62b0, 0x3d3a52, 0xff9a3a, 0x58a8ff), air: 'rain', airColor: 0x9fc4ff },
  { id: 'ambulance', name: 'Ambulance Bay', wet: 1, light: L([0.15, 0.85, 0.6], 0xe8fffb, 0x3f8f9c, 0x2c4452, 0xff7040, 0x36e0e0), air: 'rain', airColor: 0xaee8ff },
  { id: 'mall', name: 'Closed Mall', wet: 0.75, light: L([-0.25, 0.9, 0.5], 0xf4ecff, 0x7a62c8, 0x5a4a86, 0xff5fae, 0x40e6e0), air: 'dust', airColor: 0xc8b8ff },
  { id: 'club', name: 'Club Lull', wet: 0.65, light: L([0.05, 0.85, 0.6], 0xf0e0ff, 0x6a3cc0, 0x4a2470, 0xd04bff, 0x3fe8ff), air: 'confetti', airColor: 0xd08aff },
  { id: 'sorting', name: 'Sorting Hub', wet: 0.5, light: L([-0.35, 0.85, 0.55], 0xfff0d6, 0x5f8f98, 0x6b5436, 0xffa040, 0x30e0d8), air: 'dust', airColor: 0xffe0a8 },
  { id: 'fish', name: '4 AM Fish Market', wet: 1, light: L([-0.45, 0.8, 0.5], 0xffecca, 0x4b78c0, 0x33486a, 0xffa53a, 0x6fc8ff), air: 'mist', airColor: 0x9fc0e8 },
  { id: 'doors', name: 'Hall of Doors', wet: 0.35, light: L([0.3, 0.8, 0.6], 0xfff0c4, 0x4c7a70, 0x5c4526, 0xffb52e, 0x38d49a), air: 'dust', airColor: 0xffe09a },
  { id: 'flowers', name: 'Flower Market', wet: 0.6, light: L([0.25, 0.9, 0.55], 0xfff2dc, 0x5a64b8, 0x3f5a48, 0xff7ab8, 0x7df0a0), air: 'petals', airColor: 0xff9ac8 },
  { id: 'cemetery', name: 'Cemetery Hill', wet: 0.12, light: L([0.4, 0.75, 0.5], 0xdcecff, 0x4766a8, 0x2c4a48, 0xffb04a, 0x86ffb0), air: 'mist', airColor: 0x7dffb8 },
  { id: 'clocktower', name: 'Midnight Clocktower', wet: 0.7, light: L([0.05, 0.75, 0.65], 0xfff0c8, 0x4a58b8, 0x6a5228, 0xffc24a, 0x5a8cff), air: 'embers', airColor: 0xffd75e },
  { id: 'gym', name: 'Break Room', wet: 0.2, light: L([-0.35, 0.85, 0.55], 0xfff0d8, 0x6a70b8, 0x6a5248, 0xff8a3a, 0x4fc0ff) },
];

/** A place to fight in. */
export class Stage {
  readonly group = new THREE.Group(); excite = 0; flashNow = 0; readonly shadowPlane: THREE.Mesh; private dim = { value: 1 }; private mats: { m: THREE.MeshBasicMaterial; k: number }[] = []; private movers: Mover[] = []; private lit: Lit | null = null; private carry: () => void = () => { /* no moving parts */ }; mirror: Mirror | null = null; private quiet: THREE.Object3D[] = []; fog: THREE.Fog | null = null; crowd: Crowd | null = null; textures: THREE.Texture[] = [];
  constructor(readonly def: StageDef, built?: Built, normal?: THREE.Texture | null, puddles?: THREE.Texture | null) {
    this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), new THREE.ShadowMaterial({ opacity: 0.55, color: 0x05030c, depthWrite: false })); this.shadowPlane.rotation.x = -Math.PI / 2; this.shadowPlane.position.y = 0.006; this.shadowPlane.receiveShadow = true; this.shadowPlane.renderOrder = 1; this.group.add(this.shadowPlane);
    if (def.air) { const a = air(def.air === 'steam' ? 'dust' : def.air, def.airColor ?? 0xffffff, light.uTime); this.group.add(a); this.quiet.push(a); }
    if (!built) return; this.textures = [...built.textures, ...(normal ? [normal] : []), ...(puddles ? [puddles] : [])]; hold(this.textures); const f = built.file; this.group.add(built.group); this.mats = built.mats; this.movers = built.movers; this.lit = built.lit; this.carry = built.carry;
    if (f.glows.length) this.group.add(halos(f.glows, light.uTime, this.lamps)); if (f.cones.length) this.group.add(beams(f.cones, this.lamps)); if (f.extra.steam?.length) { const s = steam(f.extra.steam, light.uTime); this.group.add(s); this.quiet.push(s); } if (f.sky) this.group.add((this.heaven = sky(f.sky, light.uTime, this.dim))); if (f.fog) this.fog = new THREE.Fog(f.fog.color, f.fog.near, f.fog.far);
    if (built.floors.length && puddles && (f.floor.wet ?? 0) > 0.05) { this.mirror = new Mirror(built.floors, f.floor.wet!, normal ?? null, f.floor.size ?? 2, puddles); this.mats = [...this.mats.filter((x) => !built.floors.some((q) => q.material === x.m)), ...built.floors.map((q) => ({ m: q.material as THREE.MeshBasicMaterial, k: 1 }))]; }
  }
  add(m: THREE.Mesh) { this.group.add(m); if (m.material instanceof THREE.MeshBasicMaterial) this.mats.push({ m: m.material, k: 1 }); }
  /** a heavy blow shakes the place: things that hang start to swing, neon tubes flicker */
  shock(k: number) { this.sway = Math.min(1.3, this.sway + k); if (k > 0.35) this.flicker = Math.max(this.flicker, 0.12 + k * 0.3); }
  private sway = 0; private swayNow = 0; private flicker = 0;
  flash(_c: THREE.ColorRepresentation, k: number) { this.flashNow = Math.min(1.4, Math.max(this.flashNow, k)); }
  setDark(k: number, _who: number) { this.dim.value = 1 - 0.84 * k; }
  private lamps = { value: 1 }; private heaven: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; private painted: ReturnType<typeof still> | null = null; private live: THREE.ShaderMaterial | null = null; private day = 0; private warm = new THREE.Color(1, 1, 1); private night: { a: THREE.Color; b: THREE.Color; c: THREE.Color; st: number; mo: number; cd: number; fog: THREE.Color | null } | null = null;
  /** the end of the night shift: 0 is night, at 1 the sun is up, the walls glow and the neon signs are off */
  morning(k: number) {
    this.day = k; this.warm.setRGB(1 + 1.35 * k, 1 + 0.5 * k, 1 - 0.12 * k); if (this.live && this.heaven) { this.heaven.material = this.live; this.live = null; } const u = this.heaven?.material.uniforms; if (!u) return;
    const n = (this.night ??= { a: u.a.value.clone(), b: u.b.value.clone(), c: u.c.value.clone(), st: u.st.value, mo: u.mo.value.w, cd: u.cd.value, fog: this.fog?.color.clone() ?? null }), to = (c: THREE.Color, from: THREE.Color, hex: number) => c.copy(from).lerp(new THREE.Color(hex), k);
    to(u.a.value, n.a, 0x3f63b8); to(u.b.value, n.b, 0xff7a4a); to(u.c.value, n.c, 0xffc04a); u.st.value = n.st * (1 - k) * (1 - k); u.mo.value.w = n.mo * (1 - k); u.cd.value = k > 0 ? 0.8 * k : n.cd; u.su.value.set(0.8, -0.09 + 0.22 * k, -0.6, k > 0 ? 1 : 0); if (this.fog && n.fog) to(this.fog.color, n.fog, 0xf2a888);
  }
  /** weak phones: no shadow layer, and the sky is painted only once */
  light(r: THREE.WebGLRenderer, on: boolean) {
    this.shadowPlane.visible = !on; const h = this.heaven; if (!h) return; if (on && !this.live && this.day === 0) { this.painted ??= still(h, r, this.dim); this.live = h.material; h.material = this.painted.mat; } else if (!on && this.live) { h.material = this.live; this.live = null; }
  }
  /** draw the street upside down for the wet floor, before the real picture */
  reflect(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) { this.mirror?.render(r, scene, cam, [this.shadowPlane, ...this.quiet, ...hide]); }
  update(t: number, dt: number, beat: number) { this.flashNow = Math.max(0, this.flashNow - dt * 4.5); this.excite = Math.max(0, this.excite - dt * 0.5); const f = this.dim.value * (1 + this.flashNow * 0.8); this.sway = Math.max(0, this.sway - dt * 0.38); this.swayNow += (this.sway - this.swayNow) * Math.min(1, dt * 5); this.flicker = Math.max(0, this.flicker - dt); const bad = this.flicker > 0 && Math.sin(t * 90) + Math.sin(t * 57) > 0.3 ? 0.4 : 1; this.lamps.value = this.dim.value * (1 - 0.8 * this.day); const w = this.warm; for (const m of this.mats) { const c = m.k * f * (m.k > 1 ? bad * (1 - 0.86 * this.day) : 1); m.m.color.setRGB(c * w.r, c * w.g, c * w.b); } if (this.lit) { const l = f * bad * (1 - 0.86 * this.day); this.lit.base.value.setRGB(f * w.r, f * w.g, f * w.b); this.lit.lamps.value.setRGB(l * w.r, l * w.g, l * w.b); } moveAll(this.movers, t, dt, beat, this.excite, this.swayNow); this.carry(); this.crowd?.update(this.excite, dt); }
  async people(list: import('./crowd').Spot[], seed: number) { this.crowd = await Crowd.load(list, seed, light.uTime, this.dim, new THREE.Color(this.def.light.key).lerp(new THREE.Color(this.def.light.sky), 0.45).multiplyScalar(0.9)); if (this.crowd) this.group.add(this.crowd.group); }
  dispose() { release(this.textures); this.textures = []; this.group.removeFromParent(); this.mirror?.dispose(); this.painted?.dispose(); this.live?.dispose(); this.live = null; this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); if (m.material instanceof THREE.ShaderMaterial) m.material.dispose(); } }); }
}

/** stand-in until an arena is modelled */
function bare(def: StageDef): Stage {
  const s = new Stage(def), cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d')!; const a = new THREE.Color(def.light.ground), b = a.clone().multiplyScalar(0.72); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = '#' + ((x + y) & 1 ? a : b).getHexString(); g.fillRect(x * 64, y * 64, 64, 64); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 6); t.anisotropy = 4;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshBasicMaterial({ map: t })); fl.rotation.x = -Math.PI / 2; s.add(fl); const bk = new THREE.Mesh(new THREE.PlaneGeometry(44, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, map: gradient(def.light.sky, def.light.ground) })); bk.position.set(0, 7, -9); s.add(bk); return s;
}
function gradient(a: number, b: number) { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#0a0818'); l.addColorStop(0.55, '#' + new THREE.Color(a).multiplyScalar(0.5).getHexString()); l.addColorStop(1, '#' + new THREE.Color(b).multiplyScalar(0.8).getHexString()); g.fillStyle = l; g.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }

export async function loadStage(i: number): Promise<Stage> {
  const def = STAGES[i] ?? STAGES[0]; try { const b = await loadArena(def.id); const nf = (b.file.floor as { normalFile?: string }).normalFile; let n: THREE.Texture | null = null; if (nf) { n = await loadTexture(`${import.meta.env.BASE_URL}assets/surfaces/${nf}`, { srgb: false, wrap: true }); } const pud = await loadTexture(`${import.meta.env.BASE_URL}assets/surfaces/puddles.webp`, { srgb: false }); const st = new Stage(def, b, n, pud); await st.people(b.file.crowd ?? [], i).catch((e) => console.warn('audience', e)); return st; } catch (e) { console.warn('arena', def.id, e); return bare(def); }
}
