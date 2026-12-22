import * as THREE from 'three';
import { loadTexture } from './model';
import { propMesh, softGlow, glowSprite } from './props';
import { light } from './toon';

export interface StageDef {
  id: string; name: string; plate: string; board: string; boardColor: string; boardInk: string;
  floor: (g: CanvasRenderingContext2D, w: number, h: number) => void; wet: number; tint: number;
  key: [number, number, number]; lit: number; shade: number; rimL: number; rimR: number;
  crowd: 0 | 1 | 2; crowdTint: number; air?: 'rain' | 'petals' | 'steam' | 'dust' | 'embers' | 'mist' | 'confetti'; airColor?: number;
  walls: 'crates' | 'speakers' | 'tanks' | 'graves' | 'pots' | 'doors' | 'cones' | 'gears';
  extra?: string;
}

// ------------------------------------------------------------------------------------------------ floors
type G = CanvasRenderingContext2D;
const R = (s: number) => { let x = s | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; };
const speck = (g: G, w: number, h: number, n: number, a: number, seed = 5) => { const r = R(seed); for (let i = 0; i < n; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * 1.6 * r()})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s * (1 + r() * 3), s); } };
const cracks = (g: G, w: number, h: number, n: number, c: string) => { const r = R(11); g.strokeStyle = c; g.lineWidth = 2.5; for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 130; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); } };
const big = (g: G, t: string, x: number, y: number, size: number, c: string, sx = 1.5) => { g.save(); g.translate(x, y); g.scale(sx, 1); g.font = `${size}px Bungee`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };
const wear = (g: G, w: number, h: number, seed = 3) => { const r = R(seed); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.5})`; g.fillRect(r() * w, r() * h, 2 + r() * 12, 1 + r() * 3); } g.globalCompositeOperation = 'source-over'; };
/** paint markings on their own layer so they can look worn */
const layer = (g: G, w: number, h: number, f: (l: G) => void, a = 1, seed = 3) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const l = c.getContext('2d')!; f(l); wear(l, w, h, seed); g.globalAlpha = a; g.drawImage(c, 0, 0); g.globalAlpha = 1; };
const hazard = (g: G, x: number, y: number, w: number, h: number, a: string, b: string) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = b; for (let i = -h; i < w + h; i += h * 1.6) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h * 0.8, y + h); g.lineTo(x + i + h * 1.8, y); g.lineTo(x + i + h, y); g.fill(); } g.restore(); };

const asphalt = (c = '#2a2740') => (g: G, w: number, h: number) => { g.fillStyle = c; g.fillRect(0, 0, w, h); speck(g, w, h, 9000, 0.1); cracks(g, w, h, 16, 'rgba(10,8,24,.55)'); };
const F = {
  roof: (g: G, w: number, h: number) => { asphalt('#3a2b4e')(g, w, h); g.strokeStyle = 'rgba(14,8,28,.8)'; g.lineWidth = 5; for (let x = 0; x < w; x += 170) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } layer(g, w, h, (l) => { l.strokeStyle = '#ff6a2b'; l.lineWidth = 20; l.beginPath(); l.ellipse(w / 2, h * 0.52, 330, 215, 0, 0, 7); l.stroke(); l.strokeStyle = '#ff3fa4'; l.lineWidth = 8; l.beginPath(); l.ellipse(w / 2, h * 0.52, 290, 186, 0, 0, 7); l.stroke(); big(l, 'OPEN ALL NIGHT', w / 2, h * 0.85, 92, '#ffd9b8'); }, 0.85); },
  cobble: (a: string, b: string, mark?: (l: G, w: number, h: number) => void) => (g: G, w: number, h: number) => { g.fillStyle = '#15111f'; g.fillRect(0, 0, w, h); const r = R(9); for (let y = 0; y < h; y += 30) for (let x = -40 + ((y / 30) % 2) * 28; x < w; x += 56) { g.fillStyle = r() > 0.5 ? a : b; g.globalAlpha = 0.72 + r() * 0.28; g.beginPath(); g.roundRect(x + 2, y + 2, 51 - r() * 5, 25, 8); g.fill(); g.globalAlpha = 0.16; g.fillStyle = '#fff'; g.fillRect(x + 8, y + 5, 30, 3); } g.globalAlpha = 1; if (mark) layer(g, w, h, (l) => mark(l, w, h), 0.75); },
  rails: (g: G, w: number, h: number) => { asphalt('#26243a')(g, w, h); for (const y of [h * 0.2, h * 0.32, h * 0.74, h * 0.86]) { g.fillStyle = '#0c0b16'; g.fillRect(0, y - 12, w, 24); g.fillStyle = '#8d93ad'; g.fillRect(0, y - 4, w, 8); g.fillStyle = '#e8ecff'; g.fillRect(0, y - 4, w, 2); } layer(g, w, h, (l) => { hazard(l, 0, h * 0.44, w, 26, '#f2c230', '#1a1626'); hazard(l, 0, h * 0.62, w, 26, '#f2c230', '#1a1626'); big(l, 'GATE 12', w / 2, h * 0.545, 78, '#f4ead0', 1.7); }, 0.9); },
  bay: (g: G, w: number, h: number) => { asphalt('#22304a')(g, w, h); layer(g, w, h, (l) => { l.strokeStyle = '#e8f7ff'; l.lineWidth = 14; for (let i = -3; i <= 3; i++) { l.beginPath(); l.moveTo(w / 2 + i * 330, 0); l.lineTo(w / 2 + i * 330 - 90, h * 0.42); l.stroke(); } big(l, 'KEEP CLEAR', w / 2, h * 0.66, 120, '#ffd23f'); hazard(l, 0, h * 0.9, w, 34, '#ff5a3c', '#fff4e6'); }, 0.88); },
  check: (g: G, w: number, h: number) => { const s = 128; for (let y = 0; y * s < h; y++) for (let x = 0; x * s < w; x++) { g.fillStyle = (x + y) % 2 ? '#2a2f5e' : '#b9b4d8'; g.fillRect(x * s, y * s, s, s); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x * s + 6, y * s + 6, s - 12, 10); } g.fillStyle = 'rgba(26,18,60,.42)'; g.fillRect(0, 0, w, h); speck(g, w, h, 3000, 0.08); layer(g, w, h, (l) => { l.strokeStyle = '#ff5fae'; l.lineWidth = 16; l.beginPath(); l.ellipse(w / 2, h * 0.55, 380, 230, 0, 0, 7); l.stroke(); }, 0.7); },
  dance: (g: G, w: number, h: number) => { const s = 128, r = R(21); const cs = ['#5a2ca0', '#7a34c8', '#1f6fa8', '#24308a', '#a0308a']; for (let y = 0; y * s < h; y++) for (let x = 0; x * s < w; x++) { g.fillStyle = '#0d0a1c'; g.fillRect(x * s, y * s, s, s); g.fillStyle = cs[Math.floor(r() * cs.length)]; g.globalAlpha = 0.55 + r() * 0.45; g.beginPath(); g.roundRect(x * s + 6, y * s + 6, s - 12, s - 12, 12); g.fill(); g.globalAlpha = 0.25; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x * s + 16, y * s + 14, s - 32, 14, 6); g.fill(); g.globalAlpha = 1; } },
  hub: (g: G, w: number, h: number) => { asphalt('#33344c')(g, w, h); layer(g, w, h, (l) => { hazard(l, 0, h * 0.08, w, 36, '#18d5d0', '#191a2c'); hazard(l, 0, h * 0.88, w, 36, '#ff2f8e', '#191a2c'); l.fillStyle = '#f7f3e4'; for (let i = 0; i < 7; i++) { const x = 180 + i * 290; l.beginPath(); l.moveTo(x, h * 0.42); l.lineTo(x + 90, h * 0.42); l.lineTo(x + 90, h * 0.34); l.lineTo(x + 170, h * 0.5); l.lineTo(x + 90, h * 0.66); l.lineTo(x + 90, h * 0.58); l.lineTo(x, h * 0.58); l.fill(); } }, 0.6); },
  dock: (g: G, w: number, h: number) => { g.fillStyle = '#141c30'; g.fillRect(0, 0, w, h); const r = R(4); for (let y = 0; y < h; y += 92) for (let x = -80 + ((y / 92) % 2) * 100; x < w; x += 210) { g.fillStyle = ['#37486a', '#2f3f5f', '#42547a'][Math.floor(r() * 3)]; g.fillRect(x + 4, y + 4, 202, 84); g.fillStyle = 'rgba(200,235,255,.10)'; g.fillRect(x + 10, y + 8, 180, 6); } speck(g, w, h, 6000, 0.12); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(215,244,255,${0.25 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 16, 4 + r() * 6, r() * 3, 0, 7); g.fill(); } },
  planks: (g: G, w: number, h: number) => { const r = R(8); for (let y = 0; y < h; y += 58) { let x = -r() * 300; while (x < w) { const L = 260 + r() * 320; g.fillStyle = ['#5a4526', '#4d3a20', '#66502c'][Math.floor(r() * 3)]; g.fillRect(x, y, L - 4, 54); g.strokeStyle = 'rgba(20,12,4,.35)'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, y + 10 + k * 16); g.bezierCurveTo(x + L * 0.3, y + 4 + k * 17, x + L * 0.6, y + 18 + k * 15, x + L - 4, y + 10 + k * 16); g.stroke(); } x += L; } } layer(g, w, h, (l) => { l.strokeStyle = '#e0a21b'; l.lineWidth = 14; l.beginPath(); l.ellipse(w / 2, h * 0.55, 360, 220, 0, 0, 7); l.stroke(); l.fillStyle = '#e0a21b'; l.beginPath(); l.ellipse(w / 2, h * 0.5, 80, 50, 0, 0, 7); l.fill(); l.beginPath(); l.moveTo(w / 2 - 30, h * 0.52); l.lineTo(w / 2 + 30, h * 0.52); l.lineTo(w / 2 + 62, h * 0.68); l.lineTo(w / 2 - 62, h * 0.68); l.fill(); }, 0.7); },
  glass: (g: G, w: number, h: number) => { g.fillStyle = '#17241f'; g.fillRect(0, 0, w, h); const r = R(14); for (let y = 0; y < h; y += 74) for (let x = 0; x < w; x += 148) { g.fillStyle = ['#3e5a4c', '#36503f', '#4a6656'][Math.floor(r() * 3)]; g.fillRect(x + 3, y + 3, 142, 68); } speck(g, w, h, 3000, 0.1); for (let i = 0; i < 240; i++) { g.fillStyle = ['#ff7ab8', '#ffb3d4', '#e8427f'][Math.floor(r() * 3)]; g.beginPath(); g.ellipse(r() * w, r() * h, 11, 6, r() * 6, 0, 7); g.fill(); } },
  yard: (g: G, w: number, h: number) => { g.fillStyle = '#26402f'; g.fillRect(0, 0, w, h); const r = R(31); for (let i = 0; i < 5200; i++) { g.strokeStyle = ['#355c3e', '#1c3324', '#4a7a4e'][Math.floor(r() * 3)]; g.lineWidth = 3; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 12, y - 8 - r() * 14); g.stroke(); } for (let i = 0; i < 190; i++) { const y = h * (0.28 + r() * 0.5), x = r() * w; g.fillStyle = ['#4e5570', '#5d6583', '#444a63'][Math.floor(r() * 3)]; g.beginPath(); g.ellipse(x, y, 44 + r() * 26, 20 + r() * 9, (r() - 0.5) * 0.4, 0, 7); g.fill(); g.strokeStyle = '#141826'; g.lineWidth = 4; g.stroke(); } },
  brass: (g: G, w: number, h: number) => { g.fillStyle = '#1a2148'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 128) { g.fillStyle = x % 256 ? '#222b5c' : '#1c2450'; g.fillRect(x, 0, 124, h); } layer(g, w, h, (l) => { l.translate(w / 2, h * 0.52); l.scale(1.55, 1); l.strokeStyle = '#ffd75e'; l.lineWidth = 12; l.beginPath(); l.arc(0, 0, 262, 0, 7); l.stroke(); l.lineWidth = 5; l.beginPath(); l.arc(0, 0, 196, 0, 7); l.stroke(); l.font = '44px Bungee'; l.fillStyle = '#ffe9a0'; l.textAlign = 'center'; l.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * 6.283; l.fillText(t, Math.sin(a) * 229, -Math.cos(a) * 229); }); }, 0.85, 77); speck(g, w, h, 2500, 0.1); },
  gym: (g: G, w: number, h: number) => { g.fillStyle = '#3b3f58'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 102.4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 102.4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } big(g, 'BREAK ROOM', w / 2, h * 0.6, 120, 'rgba(255,122,43,.8)'); },
};

export const STAGES: StageDef[] = [
  { id: 'rooftop', name: 'Rooftop Sign', plate: 'rooftop', board: '', boardColor: '', boardInk: '', floor: F.roof, wet: 0.7, tint: 0xffffff, key: [-0.4, 0.8, 0.5], lit: 0xffeef8, shade: 0x35205c, rimL: 0xff5aa8, rimR: 0x3fd0ff, crowd: 0, crowdTint: 0xffffff, air: 'dust', airColor: 0xff9ad0, walls: 'tanks', extra: 'sign' },
  { id: 'alley', name: 'Broth Alley', plate: 'alley', board: 'EAT LATE  EAT GREAT', boardColor: '#b3261e', boardInk: '#ffe3b3', floor: F.cobble('#5b4a4a', '#4a3d47'), wet: 0.85, tint: 0xffffff, key: [-0.3, 0.85, 0.5], lit: 0xffe9cc, shade: 0x3a1c38, rimL: 0xff8a2a, rimR: 0x4fb4ff, crowd: 1, crowdTint: 0xe0b0a0, air: 'steam', airColor: 0xffe0c0, walls: 'crates', extra: 'lanterns' },
  { id: 'depot', name: 'Gate 12 Depot', plate: 'depot', board: 'STAND CLEAR OF THE DOORS', boardColor: '#1c3c8c', boardInk: '#ffe08a', floor: F.rails, wet: 1.0, tint: 0xffffff, key: [-0.5, 0.75, 0.5], lit: 0xfff0d8, shade: 0x1e2350, rimL: 0xff9a3a, rimR: 0x58a8ff, crowd: 1, crowdTint: 0x9fb0e0, air: 'rain', airColor: 0x9fc4ff, walls: 'cones', extra: 'tram' },
  { id: 'ambulance', name: 'Ambulance Bay', plate: 'ambulance', board: 'QUIET PLEASE  PATIENTS SLEEPING', boardColor: '#0f6f78', boardInk: '#eafffb', floor: F.bay, wet: 1.0, tint: 0xffffff, key: [0.1, 0.85, 0.5], lit: 0xeefffb, shade: 0x14304e, rimL: 0xff7040, rimR: 0x36e0e0, crowd: 1, crowdTint: 0x8fc4d0, air: 'rain', airColor: 0xaee8ff, walls: 'cones', extra: 'sirens' },
  { id: 'mall', name: 'Closed Mall', plate: 'mall', board: 'CLOSED  CLOSED  CLOSED', boardColor: '#5a2a8c', boardInk: '#ffd3f0', floor: F.check, wet: 0.75, tint: 0xffffff, key: [-0.2, 0.9, 0.4], lit: 0xf4ecff, shade: 0x2a2062, rimL: 0xff5fae, rimR: 0x40e6e0, crowd: 0, crowdTint: 0xb0a0e0, air: 'dust', airColor: 0xc8b8ff, walls: 'pots' },
  { id: 'club', name: 'Club Lull', plate: 'club', board: 'LOUDER  LOUDER  LOUDER', boardColor: '#2b1450', boardInk: '#5ef2ff', floor: F.dance, wet: 0.65, tint: 0xffffff, key: [0, 0.9, 0.45], lit: 0xf6eaff, shade: 0x32165a, rimL: 0xd04bff, rimR: 0x3fe8ff, crowd: 1, crowdTint: 0x9a6ad8, air: 'confetti', airColor: 0xd08aff, walls: 'speakers', extra: 'lasers' },
  { id: 'sorting', name: 'Sorting Hub', plate: 'sorting', board: 'HANDLE WITH CARE', boardColor: '#0f8f8a', boardInk: '#fff6d8', floor: F.hub, wet: 0.5, tint: 0xffffff, key: [-0.35, 0.85, 0.45], lit: 0xfff2dc, shade: 0x272648, rimL: 0xffa040, rimR: 0x30e0d8, crowd: 1, crowdTint: 0xb0a8b0, air: 'dust', airColor: 0xffe0a8, walls: 'crates', extra: 'belt' },
  { id: 'fish', name: '4 AM Fish Market', plate: 'fish', board: 'FRESH AT FOUR', boardColor: '#0d4a86', boardInk: '#ffffff', floor: F.dock, wet: 1.0, tint: 0xffffff, key: [-0.45, 0.8, 0.45], lit: 0xfff1d6, shade: 0x18305c, rimL: 0xffa53a, rimR: 0x6fc8ff, crowd: 1, crowdTint: 0x8fb0d8, air: 'mist', airColor: 0x9fc0e8, walls: 'crates' },
  { id: 'doors', name: 'Hall of Doors', plate: 'doors', board: '', boardColor: '', boardInk: '', floor: F.planks, wet: 0.35, tint: 0xffffff, key: [0.3, 0.8, 0.5], lit: 0xfff3cf, shade: 0x1e2c30, rimL: 0xffb52e, rimR: 0x38d49a, crowd: 0, crowdTint: 0xffffff, air: 'dust', airColor: 0xffe09a, walls: 'doors' },
  { id: 'flowers', name: 'Flower Market', plate: 'flowers', board: 'PLEASE DO NOT TRAMPLE THE ROSES', boardColor: '#2c6e3a', boardInk: '#ffd9ea', floor: F.glass, wet: 0.6, tint: 0xffffff, key: [0.2, 0.9, 0.45], lit: 0xf6ffee, shade: 0x1c3a40, rimL: 0xff7ab8, rimR: 0x7df0a0, crowd: 1, crowdTint: 0xa0c8b0, air: 'petals', airColor: 0xff9ac8, walls: 'pots' },
  { id: 'cemetery', name: 'Cemetery Hill', plate: 'cemetery', board: '', boardColor: '', boardInk: '', floor: F.yard, wet: 0.12, tint: 0xffffff, key: [0.35, 0.8, 0.4], lit: 0xeef6ff, shade: 0x16264e, rimL: 0xffb04a, rimR: 0x86ffb0, crowd: 2, crowdTint: 0x7dffb0, air: 'mist', airColor: 0x7dffb8, walls: 'graves', extra: 'ghosts' },
  { id: 'clocktower', name: 'Midnight Clocktower', plate: 'clocktower', board: '', boardColor: '', boardInk: '', floor: F.brass, wet: 0.7, tint: 0xffffff, key: [0, 0.8, 0.55], lit: 0xfff4d6, shade: 0x141c56, rimL: 0xffc24a, rimR: 0x5a8cff, crowd: 0, crowdTint: 0xffffff, air: 'embers', airColor: 0xffd75e, walls: 'gears', extra: 'pendulum' },
  { id: 'gym', name: 'Break Room', plate: 'mall', board: '', boardColor: '', boardInk: '', floor: F.gym, wet: 0.2, tint: 0x9aa0c8, key: [-0.3, 0.85, 0.5], lit: 0xffffff, shade: 0x2c3058, rimL: 0xff8a3a, rimR: 0x4fc0ff, crowd: 0, crowdTint: 0xffffff, walls: 'crates' },
];
export const stageIndex = (id: string) => Math.max(0, STAGES.findIndex((s) => s.id === id));

const NOISE = /* glsl */`float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const PW = 27, PZ = -9.5;

export class Stage {
  readonly group = new THREE.Group();
  readonly def: StageDef;
  excite = 0;
  private time = { value: 0 }; private exciteU = { value: 0 }; private dark = { value: 0 }; private flashU = { value: new THREE.Color(0, 0, 0) }; private beat = { value: 0 };
  private tick: ((t: number, dt: number) => void)[] = [];
  private disposables: { dispose(): void }[] = [];

  constructor(def: StageDef, plate: THREE.Texture, crowd: THREE.Texture | null) {
    this.def = def; const own = <T extends { dispose(): void }>(d: T) => (this.disposables.push(d), d);
    light.uKey.value.set(...def.key).normalize(); light.uLit.value.set(def.lit); light.uShade.value.set(def.shade); light.uRimL.value.set(def.rimL); light.uRimR.value.set(def.rimR);
    const img = plate.image as { width: number; height: number }, PH = (PW * img.height) / img.width;
    plate.wrapS = THREE.MirroredRepeatWrapping;

    // painted backdrop
    const back = new THREE.Mesh(own(new THREE.PlaneGeometry(PW * 1.6, PH)), own(new THREE.ShaderMaterial({
      uniforms: { map: { value: plate }, tint: { value: new THREE.Color(def.tint) }, dark: this.dark, fl: this.flashU }, depthWrite: false,
      vertexShader: 'varying vec2 u;void main(){u=vec2((uv.x-.5)*1.6+.5,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 tint,fl;uniform float dark;varying vec2 u;void main(){vec3 c=texture2D(map,u).rgb*tint;c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.35,.3,.6),dark*.6)*(1.-dark*.62)+fl*c*2.;gl_FragColor=vec4(c,1.);}',
    }))); back.position.set(0, PH / 2, PZ); back.renderOrder = -10; this.group.add(back);
    const sky = new THREE.Mesh(own(new THREE.PlaneGeometry(PW * 2, 8)), own(new THREE.MeshBasicMaterial({ color: 0x0a0718, depthWrite: false }))); sky.position.set(0, PH + 3.9, PZ - 0.05); sky.renderOrder = -11; this.group.add(sky);

    // painted floor with a mirrored, rippled copy of the backdrop in the puddles
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; def.floor(cv.getContext('2d')!, 2048, 1024);
    const ft = own(new THREE.CanvasTexture(cv)); ft.wrapS = THREE.MirroredRepeatWrapping; ft.wrapT = THREE.MirroredRepeatWrapping; ft.anisotropy = 8;
    const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(40, 14)), own(new THREE.ShaderMaterial({
      uniforms: { map: { value: ft }, plate: { value: plate }, wet: { value: def.wet }, t: this.time, dark: this.dark, fl: this.flashU, pl: { value: new THREE.Vector3(PW, PH, PZ) }, rl: light.uRimL, rr: light.uRimR, club: { value: def.id === 'club' ? 1 : 0 }, beat: this.beat },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map,plate;uniform float wet,t,dark,club,beat;uniform vec3 pl,rl,rr,fl;varying vec3 w;${NOISE}
void main(){
  vec3 b=texture2D(map,vec2(w.x/20.+.5,.5-(w.z+.9)/10.)).rgb;
  if(club>.5){vec2 c=floor(vec2(w.x/20.+.5,(w.z+.9)/10.+.5)*vec2(16.,8.));float on=step(.55,h1(c+floor(beat)));b*=.55+on*1.1*(1.-fract(beat)*.6);}
  float pud=ns(w.xz*vec2(.5,.9)+3.)*.65+ns(w.xz*vec2(1.7,2.6))*.35; float wt=wet*(.30+.70*smoothstep(.42,.60,pud));
  vec3 V=normalize(w-cameraPosition);
  vec3 n=normalize(vec3((ns(w.xz*vec2(2.2,7.)+t*.15)-.5)*.10,1.,(ns(w.xz*vec2(3.,11.)-t*.1)-.5)*.20*(1.25-smoothstep(.45,.62,pud))));
  vec3 r=reflect(V,n); float k=(pl.z-w.z)/min(r.z,-.02); vec2 h=w.xy+r.xy*k; vec3 rf=texture2D(plate,vec2(h.x/pl.x+.5,clamp(h.y/pl.y,.02,.98))).rgb;
  float fr=.22+.78*pow(1.-max(-V.y,0.),2.2);
  float pool=smoothstep(6.5,.6,length(w.xz*vec2(.62,1.)));
  vec3 c=b*(.34+.72*pool)*(1.-wt*.38)+rf*rf*wt*fr*1.75+rf*wt*fr*.35;
  c+=rl*.05*smoothstep(1.,-6.,w.x)*pool+rr*.05*smoothstep(-1.,6.,w.x)*pool;
  c*=mix(1.,.42,smoothstep(-4.5,-9.,w.z)*.8)*(1.-dark*.6); c+=fl*c*1.5; gl_FragColor=vec4(c,1.);}`,
    }))); floor.rotation.x = -Math.PI / 2; floor.position.z = -2.5; floor.renderOrder = -6; this.group.add(floor);

    if (def.crowd && crowd) this.addCrowd(crowd, own);
    this.addWalls(def.walls); if (def.air) this.addAir(def, own); this.addExtra(def.extra, own, PH);
  }

  private addCrowd(tex: THREE.Texture, own: <T extends { dispose(): void }>(d: T) => T) {
    const { def } = this; const ghosts = def.crowd === 2; tex.wrapS = THREE.RepeatWrapping;
    const mk = (z: number, y: number, h: number, shift: number, shade: number) => {
      const w = h * (1600 / 417) * 3; const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h, 90, 1)), own(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: ghosts ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: tex }, t: this.time, ex: this.exciteU, tint: { value: new THREE.Color(def.crowdTint).multiplyScalar(shade) }, sh: { value: shift }, dark: this.dark, gh: { value: ghosts ? 1 : 0 } },
        vertexShader: 'uniform float t,ex,sh;varying vec2 u;void main(){u=vec2(uv.x*3.+sh,uv.y);vec3 p=position;float id=floor(u.x*7.+.5);float a=sin(t*(3.+mod(id*1.7,2.))+id*2.1);p.y+=(abs(a)*(.03+.16*ex)+a*.012)*uv.y;p.x+=sin(t*1.3+id)*.02*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
        fragmentShader: 'uniform sampler2D map;uniform vec3 tint;uniform float dark,gh,t;varying vec2 u;void main(){vec4 c=texture2D(map,u);if(c.a<.05)discard;vec3 k=c.rgb*tint;if(gh>.5){float l=dot(c.rgb,vec3(.3,.6,.1));k=tint*(.10+l*.42)*smoothstep(0.,.5,u.y);}gl_FragColor=vec4(k*(1.-dark*.7),c.a);}',
      }))); m.position.set(0, y + h / 2, z); m.renderOrder = -3; this.group.add(m);
    };
    if (ghosts) { mk(-4.4, 0.12, 1.9, 0.2, 0.9); mk(-5.6, 0.3, 1.8, 0.63, 0.6); return; }
    mk(-5.3, 0.32, 1.95, 0.37, 0.5); mk(-4.3, 0, 1.95, 0, 0.86);
    // boards in front of the crowd
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96; const g = cv.getContext('2d')!; g.fillStyle = def.boardColor; g.fillRect(0, 0, 1024, 96); g.fillStyle = 'rgba(0,0,0,.22)'; for (let x = 0; x < 1024; x += 14) for (let y = 60; y < 96; y += 12) { g.beginPath(); g.arc(x + (y % 24 ? 7 : 0), y, (y - 54) / 9, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 1024, 8); g.fillStyle = def.boardInk; g.font = '44px Bungee'; g.textBaseline = 'middle'; g.textAlign = 'center'; const tw = g.measureText(def.board).width; g.save(); g.translate(512, 50); if (tw > 960) g.scale(960 / tw, 1); g.fillText(def.board, 0, 0); g.restore();
    const bt = own(new THREE.CanvasTexture(cv)); bt.anisotropy = 4;
    for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(own(new THREE.BoxGeometry(5.6, 0.62, 0.1)), own(new THREE.MeshBasicMaterial({ map: bt }))); b.position.set(i * 5.72, 0.31, -3.55); b.renderOrder = -2; this.group.add(b); const e = new THREE.Mesh(own(new THREE.BoxGeometry(5.66, 0.05, 0.14)), own(new THREE.MeshBasicMaterial({ color: 0x0d0a18 }))); e.position.set(i * 5.72, 0.64, -3.55); this.group.add(e); }
  }

  /** something solid at both ends to be thrown into */
  private addWalls(kind: StageDef['walls']) {
    const box = (x: number, y: number, z: number, px: number, py: number, pz: number, ry = 0) => new THREE.BoxGeometry(x, y, z).rotateY(ry).translate(px, py, pz);
    const cyl = (a: number, b: number, h: number, px: number, py: number, pz: number, s = 18) => new THREE.CylinderGeometry(a, b, h, s).translate(px, py, pz);
    for (const s of [-1, 1]) {
      const p: [THREE.BufferGeometry, THREE.ColorRepresentation][] = []; const c = (a: number, b: number) => (s < 0 ? a : b);
      if (kind === 'crates') for (const [x, y, z, k, r] of [[0.5, 0.45, -0.3, 0.9, 0.1], [0.62, 1.32, -0.35, 0.82, -0.16], [0.5, 0.42, -1.4, 0.84, 0.3], [0.7, 2.06, -0.5, 0.62, 0.4], [1.5, 0.5, 0.2, 1, 0]]) { p.push([box(k, k, k, s * x, y, z, r), c(0xb9793a, 0x2f86c8)], [box(k * 1.04, k * 0.12, k * 1.04, s * x, y + k * 0.36, z, r), c(0x7c4b20, 0x1c5c94)], [box(k * 1.04, k * 0.12, k * 1.04, s * x, y - k * 0.36, z, r), c(0x7c4b20, 0x1c5c94)]); }
      else if (kind === 'speakers') for (const [y, h] of [[0.6, 1.2], [1.75, 1.1], [2.8, 1]]) { p.push([box(1.1, h, 0.9, s * 0.6, y, -0.5, s * -0.3), 0x1a1530]); for (const q of [-0.22, 0.26]) p.push([new THREE.CylinderGeometry(0.24, 0.24, 0.08, 22).rotateX(Math.PI / 2).translate(0, h * q, 0.48).rotateY(s * -0.3).translate(s * 0.6, y, -0.5), q < 0 ? 0x5ef2ff : 0xb06bff], [new THREE.CylinderGeometry(0.15, 0.1, 0.1, 18).rotateX(Math.PI / 2).translate(0, h * q, 0.51).rotateY(s * -0.3).translate(s * 0.6, y, -0.5), 0x0d0a18]); }
      else if (kind === 'tanks') p.push([cyl(0.62, 0.66, 1.9, s * 0.8, 1.35, -0.5, 24), 0x7c4038], [cyl(0.7, 0.7, 0.08, s * 0.8, 0.75, -0.5, 24), 0x2b2036], [cyl(0.68, 0.68, 0.08, s * 0.8, 1.8, -0.5, 24), 0x2b2036], [new THREE.ConeGeometry(0.76, 0.42, 24).translate(s * 0.8, 2.5, -0.5), 0x4c2a38], ...[[-0.4, -0.8], [0.4, -0.8], [-0.4, -0.1], [0.4, -0.1]].map(([a, b]) => [box(0.09, 0.5, 0.09, s * 0.8 + a, 0.25, b), 0x2b2036] as [THREE.BufferGeometry, number]));
      else if (kind === 'graves') for (const [x, z, h, r] of [[0.35, -0.2, 1.2, 0.12], [0.9, -1.1, 1.5, -0.1], [1.3, 0.1, 1, 0.2]]) { p.push([new THREE.BoxGeometry(0.62, h, 0.2).translate(0, h / 2, 0).rotateZ(r * s).translate(s * x, 0, z), 0x6c7594], [new THREE.CylinderGeometry(0.31, 0.31, 0.2, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, h, 0).rotateZ(r * s).translate(s * x, 0, z), 0x7c86a6]); }
      else if (kind === 'pots') for (const [x, z, k] of [[0.4, -0.3, 1], [1.1, -1, 1.25], [1.2, 0.3, 0.9]]) { p.push([cyl(0.36 * k, 0.26 * k, 0.6 * k, s * x, 0.3 * k, z), 0xc05a34], [cyl(0.4 * k, 0.4 * k, 0.1 * k, s * x, 0.62 * k, z), 0xd9744a]); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.24 * k; p.push([new THREE.SphereGeometry(0.24 * k, 10, 8).translate(s * x + Math.sin(a) * r, (0.9 + (i % 3) * 0.2) * k, z + Math.cos(a) * r), i % 3 ? 0x3f8a46 : this.def.id === 'flowers' ? 0xff7ab8 : 0x2f6e4a]); } }
      else if (kind === 'doors') for (const [x, z, r, col] of [[0.35, -0.5, 0.5, 0xb3342a], [1.15, -1.2, 0.15, 0x2c6b52]]) { const g = (b: THREE.BufferGeometry) => b.rotateY(-s * r).translate(s * x, 0, z); p.push([g(box(1.06, 2.35, 0.08, 0, 1.17, -0.04)), 0x2a1c12], [g(box(0.9, 2.16, 0.1, 0, 1.1, 0.02)), col], [g(box(0.62, 0.72, 0.03, 0, 1.6, 0.08)), 0x000000 + col], [g(box(0.62, 0.72, 0.03, 0, 0.62, 0.08)), col], [g(new THREE.SphereGeometry(0.06, 10, 8).translate(0.34, 1.08, 0.12)), 0xffd75e]); }
      else if (kind === 'cones') { for (const [x, z] of [[0.3, 0.2], [0.75, -0.7], [1.25, 0]]) p.push([new THREE.ConeGeometry(0.2, 0.72, 18).translate(s * x, 0.4, z), 0xff6a2b], [cyl(0.135, 0.165, 0.13, s * x, 0.42, z), 0xfff4e6], [box(0.46, 0.06, 0.46, s * x, 0.03, z), 0x2b2036]); p.push([box(0.3, 3.4, 0.3, s * 1.0, 1.7, -1.3), 0x3a4368], [box(0.44, 0.2, 0.44, s * 1.0, 0.1, -1.3), 0x232a48]); }
      else { p.push([new THREE.TorusGeometry(0.95, 0.2, 8, 30).translate(s * 1.05, 1.0, -0.7), 0xb8862e], [cyl(0.2, 0.2, 0.3, 0, 0, 0).rotateX(Math.PI / 2).translate(s * 1.05, 1.0, -0.7), 0xffd75e]); for (let i = 0; i < 12; i++) p.push([box(0.24, 0.3, 0.26, 0, 1.2, 0).rotateZ((i / 12) * 6.283).translate(s * 1.05, 1.0, -0.7), 0xb8862e]); for (let i = 0; i < 4; i++) p.push([box(0.12, 1.8, 0.14, 0, 0, 0).rotateZ((i / 4) * 3.1416).translate(s * 1.05, 1.0, -0.7), 0x8c6420]); }
      const m = propMesh(p, 3); m.position.x = s * 5.75; this.group.add(m);
    }
  }

  private addAir(def: StageDef, own: <T extends { dispose(): void }>(d: T) => T) {
    const K = { rain: [420, 0, -11, 0.05, 34, 1], petals: [90, 0.5, -0.7, 0.8, 26, 2], steam: [26, 0.15, 0.5, 0.5, 300, 3], dust: [70, 0.12, 0.1, 0.4, 9, 0], embers: [90, 0.2, 0.55, 0.5, 11, 0], mist: [22, 0.35, 0.02, 0.4, 420, 3], confetti: [90, 0.2, -0.8, 0.6, 14, 4] }[def.air!]; const [n, vx, vy, sway, size, shape] = K;
    const g = own(new THREE.BufferGeometry()), p = new Float32Array(n * 3), r = R(77); for (let i = 0; i < n; i++) { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, own(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: shape === 2 || shape === 4 ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: this.time, col: { value: new THREE.Color(def.airColor ?? 0xffffff) }, v: { value: new THREE.Vector3(vx, vy, sway) }, sz: { value: size }, res: light.uRes, sh: { value: shape } },
      vertexShader: `uniform float t,sz,sh;uniform vec3 v;uniform vec2 res;varying float a,k;void main(){k=fract(position.x*7.3+position.y*3.1);vec3 s=vec3(16.,sh>2.5&&sh<3.5?2.2:6.,sh>2.5&&sh<3.5?3.:7.);vec3 p=position*s;p.x+=v.x*t*(.6+k)+sin(t*(.7+k)+k*20.)*v.z;p.y+=v.y*t*(.7+.6*k);p.z+=cos(t*.6+k*30.)*v.z*.5;p=mod(p,s)-vec3(8.,sh>2.5&&sh<3.5?.2:0.,sh>2.5&&sh<3.5?6.:5.);p.x+=cameraPosition.x*.8;a=smoothstep(0.,.8,p.y+.4)*smoothstep(s.y,s.y*.7,p.y+.2);if(sh>2.5&&sh<3.5)a*=.5+.5*sin(t*.5+k*9.);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=sz*(.6+.8*k)*res.y/720.*6./-q.z;}`,
      fragmentShader: `uniform vec3 col;uniform float sh,t;varying float a,k;void main(){vec2 c=gl_PointCoord-.5;float o;vec3 q=col;if(sh<.5)o=smoothstep(.5,0.,length(c));else if(sh<1.5)o=smoothstep(.045,0.,abs(c.x+c.y*.08))*smoothstep(.5,.1,abs(c.y))*.34;else if(sh<2.5){float an=t*2.*(k-.5)+k*6.;c=mat2(cos(an),-sin(an),sin(an),cos(an))*c;c.y*=1.+abs(sin(t*3.+k*9.))*1.5;o=step(length(c*vec2(1.,1.9)),.42);q*=.75+.5*k;}else if(sh<3.5)o=smoothstep(.5,0.,length(c))*.055;else{float an=t*3.*(k-.5)+k*6.;c=mat2(cos(an),-sin(an),sin(an),cos(an))*c;c.y*=1.+abs(sin(t*5.+k*9.))*3.;o=step(max(abs(c.x),abs(c.y)),.3);q=.55+.45*cos(6.28*(k+vec3(0.,.33,.67)));}if(o*a<.01)discard;gl_FragColor=vec4(q,o*a);}`,
    }))); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m);
  }

  private addExtra(kind: string | undefined, own: <T extends { dispose(): void }>(d: T) => T, PH: number) {
    const glow = (c: number, x: number, y: number, z: number, s: number) => { const g = glowSprite(c, s, 0.5); g.position.set(x, y, z); g.renderOrder = -4; this.group.add(g); return g; };
    if (kind === 'sign') { const a = glow(0xff3fa4, -2.3, PH * 0.66, PZ + 0.3, 7), b = glow(0x3fe8ff, 3.4, PH * 0.64, PZ + 0.3, 5.5); this.tick.push((t) => { a.material.opacity = 0.42 + 0.1 * Math.sin(t * 2) - (Math.sin(t * 31) > 0.93 ? 0.3 : 0); b.material.opacity = 0.34 + 0.1 * Math.sin(t * 2.4 + 1) - (Math.sin(t * 23 + 2) > 0.95 ? 0.3 : 0); }); }
    if (kind === 'lanterns') for (const [x, y, s] of [[-11.8, 8, 4], [11.9, 8.2, 4], [-4.6, 6.8, 2.6], [6.6, 6.2, 2.8], [-7.4, 6.4, 2.2]]) { const g = glow(0xff5a2a, x, y, PZ + 0.3, s); this.tick.push((t) => { g.material.opacity = 0.34 + 0.08 * Math.sin(t * 3 + x); }); }
    if (kind === 'sirens') for (const [x, c, o] of [[-9, 0x2a6cff, 0], [-6.9, 0xff7a1a, 1.6], [8.7, 0x2a6cff, 1], [10.6, 0xff7a1a, 2.6]] as [number, number, number][]) { const g = glow(c, x, 3.6, PZ + 0.3, 5); this.tick.push((t) => { g.material.opacity = Math.pow(Math.max(0, Math.sin(t * 5 + o * 2)), 3) * 0.95; }); }
    if (kind === 'lasers') { const ls: THREE.Mesh[] = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(own(new THREE.PlaneGeometry(0.09, 13).translate(0, 6.5, 0)), own(new THREE.MeshBasicMaterial({ color: i % 2 ? 0xc04bff : 0x35e6ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }))); m.position.set((i - 2.5) * 0.9, 2.4, -7.6); m.renderOrder = -4; this.group.add(m); ls.push(m); } this.tick.push((t) => ls.forEach((m, i) => { m.rotation.z = Math.sin(t * (0.5 + i * 0.13) + i * 1.3) * 0.9; (m.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.3 * (1 - (this.beat.value % 1)); })); }
    if (kind === 'tram') { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d')!; g.fillStyle = '#16224f'; g.beginPath(); g.roundRect(6, 24, 1012, 206, 26); g.fill(); g.fillStyle = '#f2c230'; g.fillRect(6, 164, 1012, 12); for (let i = 0; i < 9; i++) { g.fillStyle = i % 4 === 1 ? '#0e1737' : '#ffd98a'; g.beginPath(); g.roundRect(38 + i * 107, 54, 84, 88, 10); g.fill(); if (i % 4 !== 1) { g.fillStyle = '#1a1436'; g.beginPath(); g.arc(70 + i * 107, 108, 15, 0, 7); g.fill(); g.fillRect(50 + i * 107, 120, 40, 22); } } g.fillStyle = '#0b1026'; g.fillRect(40, 226, 944, 14); const tx = own(new THREE.CanvasTexture(cv)); const m = new THREE.Mesh(own(new THREE.PlaneGeometry(12, 3)), own(new THREE.MeshBasicMaterial({ map: tx, transparent: true }))); m.position.set(-40, 1.65, -6.8); m.renderOrder = -4; this.group.add(m); const l = glow(0xffe3a0, -40, 1.4, -6.6, 6); this.tick.push((t) => { const p = (t * 0.55) % 9; m.position.x = -26 + p * 26; l.position.x = m.position.x + 6; }); }
    if (kind === 'belt') { const im = new THREE.InstancedMesh(own(new THREE.BoxGeometry(0.7, 0.5, 0.5)), own(new THREE.MeshBasicMaterial({ color: 0xa8743a })), 14); im.renderOrder = -4; const M4 = new THREE.Matrix4(); const rail = new THREE.Mesh(own(new THREE.BoxGeometry(40, 0.14, 0.7)), own(new THREE.MeshBasicMaterial({ color: 0x18213a }))); rail.position.set(0, 2.72, -7.3); rail.renderOrder = -4; this.group.add(rail, im); im.frustumCulled = false; this.tick.push((t) => { for (let i = 0; i < 14; i++) { const x = ((i * 2.1 + t * 1.4) % 29) - 14.5; M4.makeRotationY(i * 0.7).setPosition(x, 3.05 + (i % 3) * 0.03, -7.3); im.setMatrixAt(i, M4); } im.instanceMatrix.needsUpdate = true; }); }
    if (kind === 'ghosts') for (let i = 0; i < 6; i++) { const g = glow(0x7dffb0, 0, 1, -3.4, 1.7); this.tick.push((t) => { g.position.set(Math.sin(t * 0.2 + i * 2.1) * 7, 1 + Math.sin(t * 0.8 + i) * 0.5, -3 - (i % 3)); g.material.opacity = 0.16 + 0.1 * Math.sin(t * 1.4 + i * 3); }); }
    if (kind === 'pendulum') { const p = propMesh([[new THREE.CylinderGeometry(0.06, 0.06, 7, 10).translate(0, -3.5, 0), 0x8c6420], [new THREE.CylinderGeometry(0.85, 0.85, 0.2, 34).rotateX(Math.PI / 2).translate(0, -7, 0), 0xd9a441], [new THREE.CylinderGeometry(0.6, 0.6, 0.24, 30).rotateX(Math.PI / 2).translate(0, -7, 0), 0xffe08a]], 3); p.position.set(0, 9.4, -5.4); this.group.add(p); this.tick.push((t) => { p.rotation.z = Math.sin(t * 1.15) * 0.5; }); glow(0xffc24a, 0, PH * 0.45, PZ + 0.3, 11).material.opacity = 0.2; }
    void softGlow;
  }

  update(t: number, dt: number, beat: number) {
    this.time.value = t; this.beat.value = beat; this.excite = Math.max(0, this.excite - dt * 0.9); this.exciteU.value += (Math.min(1, this.excite) - this.exciteU.value) * Math.min(1, dt * 8);
    this.flashU.value.multiplyScalar(Math.max(0, 1 - dt * 7)); for (const f of this.tick) f(t, dt);
  }
  setDark(v: number, k = 1) { this.dark.value += (v - this.dark.value) * k; }
  flash(c: THREE.ColorRepresentation, a = 0.5) { this.flashU.value.set(c).multiplyScalar(a); }
  dispose() { this.group.removeFromParent(); for (const d of this.disposables) d.dispose(); }
}

const plates = new Map<string, Promise<THREE.Texture>>();
const get = (n: string) => { let p = plates.get(n); if (!p) { p = loadTexture(`./assets/stages/${n}.webp`); plates.set(n, p); } return p; };
export async function loadStage(i: number): Promise<Stage> {
  const d = STAGES[i] ?? STAGES[0]; await document.fonts?.load('40px Bungee').catch(() => {}); const [p, c] = await Promise.all([get(d.plate), d.crowd ? get('crowd') : Promise.resolve(null)]); return new Stage(d, p, c);
}
