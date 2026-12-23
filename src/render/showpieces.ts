import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowSprite, propMesh, type Part } from './props';
import { light, paint } from './shade';

// The big things that crash into a super move: a tram, doors, loudspeakers, a clock face and so on. All modelled in code.

const STEEL = 0xb4bdca, BRASS = 0xe2ae3e, RUBBER = 0x17171d;
const rb = (x: number, y: number, z: number, r: number, px = 0, py = 0, pz = 0, seg = 3) => new RoundedBoxGeometry(x, y, z, seg, r).translate(px, py, pz);
const box = (x: number, y: number, z: number, px = 0, py = 0, pz = 0) => new THREE.BoxGeometry(x, y, z).translate(px, py, pz);
const cylX = (r: number, l: number, x: number, y: number, z: number, seg = 22) => new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2).translate(x, y, z);
const cylZ = (r: number, l: number, x: number, y: number, z: number, seg = 28) => new THREE.CylinderGeometry(r, r, l, seg).rotateX(Math.PI / 2).translate(x, y, z);
const cylY = (r: number, l: number, x: number, y: number, z: number, seg = 16) => new THREE.CylinderGeometry(r, r, l, seg).translate(x, y, z);
const latheZ = (pts: [number, number][], seg = 36) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2);
const tube = (pts: [number, number, number][], r: number, seg = 24, rad = 7, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed), seg, r, rad, closed);

/** parts that shine by themselves */
function glow(parts: [THREE.BufferGeometry, THREE.ColorRepresentation, number?][]): THREE.Mesh {
  const c = new THREE.Color(); const g = mergeGeometries(parts.map(([g0, col, k = 1]) => { const q = g0.index ? g0.toNonIndexed() : g0; for (const n of Object.keys(q.attributes)) if (n !== 'position') q.deleteAttribute(n); c.set(col).multiplyScalar(k); const a = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; }))!;
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); m.frustumCulled = false; return m;
}
/** a flat picture drawn on the spot, for signs, labels and dials */
function print(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, o: { lit?: boolean; see?: boolean; k?: number } = {}): THREE.Mesh {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * px); cv.height = Math.round(h * px); draw(cv.getContext('2d')!, cv.width, cv.height); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const geo = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(geo, o.lit ? new THREE.MeshBasicMaterial({ map: t, transparent: !!o.see, color: new THREE.Color().setScalar(o.k ?? 1) }) : paint({ map: t, rough: 0.7, transparent: !!o.see })); m.frustumCulled = false; return m;
}
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
const FONT = 'Bungee, Impact, sans-serif';

/** the last tram of the night, 9 metres of steel; drives toward +x and -x alike */
export function tram(): THREE.Group {
  const L = 9, W = 1.95, p: Part[] = [], g: [THREE.BufferGeometry, THREE.ColorRepresentation, number?][] = [], BLUE = 0x1f3f9e, CREAM = 0xf1e6cc, DARK = 0x232838;
  p.push([rb(L, 1.02, W, 0.14, 0, 0.98), BLUE, 0.15, 0.3], [rb(L - 0.06, 1.2, W - 0.02, 0.16, 0, 1.98), CREAM, 0.1, 0.32], [rb(L - 0.2, 0.42, W - 0.16, 0.18, 0, 2.72), 0x3a4562, 0.4, 0.5], [rb(L + 0.02, 0.13, W + 0.035, 0.05, 0, 1.4), 0xf4c02c, 0.1, 0.3], [rb(L + 0.02, 0.05, W + 0.03, 0.02, 0, 0.62), 0xf4c02c, 0.1, 0.3], [rb(L - 0.5, 0.3, W - 0.14, 0.05, 0, 0.36), DARK, 0.5, 0.6]);
  for (const x of [-2.6, 0.4, 2.9]) p.push([rb(1.3, 0.26, 1.1, 0.07, x, 3.0), 0x8a94a8, 0.6, 0.45], ...[-0.45, -0.22, 0, 0.22, 0.45].map((d) => [box(0.05, 0.06, 1.12, x + d, 3.13), 0x5c667c, 0.6, 0.5] as Part));
  // windows and doors on both sides
  for (const s of [-1, 1]) {
    const z = s * (W / 2), T = (w: number, h: number, x: number, y: number, out = 0.02) => { p.push([rb(w + 0.13, h + 0.13, 0.05, 0.05, x, y, z + s * (out - 0.012)), DARK, 0.3, 0.35], [rb(w + 0.05, h + 0.05, 0.05, 0.04, x, y, z + s * out), STEEL, 1, 0.3]); g.push([rb(w, h, 0.05, 0.05, x, y, z + s * (out + 0.006)), 0xffdf9a, 1.25]); };
    for (const x of [-3.75, -1.0, 0.18, 1.36]) T(0.98, 0.74, x, 1.98); T(0.7, 0.8, 4.0, 1.96);
    for (const d of [-2.4, 2.75]) { p.push([rb(1.34, 1.98, 0.06, 0.05, d, 1.5, z + s * 0.012), 0x17307c, 0.2, 0.3]); for (const q of [-0.31, 0.31]) T(0.44, 1.1, d + q, 1.82, 0.034); p.push([box(0.03, 1.94, 0.08, d, 1.5, z + s * 0.03), RUBBER, 0, 0.7], [cylY(0.018, 0.9, d - 0.6, 1.4, z + s * 0.09), 0xf4c02c, 0.2, 0.3], [cylY(0.018, 0.9, d + 0.6, 1.4, z + s * 0.09), 0xf4c02c, 0.2, 0.3], [rb(1.3, 0.06, 0.16, 0.02, d, 0.44, z + s * 0.06), STEEL, 1, 0.45]); }
    // passengers on their way home
    for (const [x, k] of [[-3.95, 1], [-3.5, 0.92], [-0.85, 1.04], [0.3, 0.94], [1.2, 1], [1.6, 0.9], [-2.7, 1]] as const) g.push([new THREE.SphereGeometry(0.1 * k, 12, 10).scale(1, 1.18, 0.12).translate(x, 2.12 * k * 0.98, z + s * 0.045), 0x6b4a2c, 0.8], [new THREE.CylinderGeometry(0.1, 0.21, 0.36, 14).scale(1, 1, 0.1).translate(x, 1.8, z + s * 0.045), 0x4a3626, 0.8]);
    for (let i = 0; i < 22; i++) p.push([new THREE.SphereGeometry(0.018, 6, 5).translate(-4.2 + i * 0.4, 0.78, z + s * 0.012), 0x8ea0d8, 0.8, 0.3]);
    for (const x of [-3.1, -2.2, 2.2, 3.1]) p.push([cylZ(0.34, 0.14, x, 0.34, s * 0.78), 0x4b5262, 1, 0.4], [new THREE.TorusGeometry(0.33, 0.045, 8, 26).translate(x, 0.34, s * 0.85), 0x9aa4b6, 1, 0.25], [cylZ(0.1, 0.1, x, 0.34, s * 0.86), 0x2a2e3a, 0.8, 0.4]);
  }
  // both noses: windscreen, lamps, bumper, wipers
  for (const s of [-1, 1]) {
    const x = s * (L / 2); p.push([rb(0.1, 1.06, W - 0.22, 0.05, x + s * 0.0, 1.99), DARK, 0.3, 0.3], [rb(0.2, 0.2, W - 0.06, 0.08, x + s * 0.05, 0.5), 0xd3dae6, 1, 0.25], [rb(0.14, 0.12, W - 0.5, 0.05, x + s * 0.12, 0.5), RUBBER, 0, 0.7], [rb(0.1, 0.36, 1.3, 0.05, x - s * 0.01, 2.69), 0x11131b, 0, 0.4]);
    g.push([rb(0.06, 0.86, W - 0.4, 0.05, x + s * 0.03, 1.98), 0xffe2a4, 1.05]); for (const z of [-0.33, 0.33]) p.push([box(0.02, 0.66, 0.02, x + s * 0.07, 1.86, z).rotateX(0), RUBBER, 0, 0.5]); p.push([box(0.075, 0.9, 0.05, x + s * 0.035, 1.98, 0), DARK, 0.3, 0.3]);
    for (const z of [-0.68, 0.68]) { p.push([new THREE.TorusGeometry(0.17, 0.035, 10, 26).rotateY(Math.PI / 2).translate(x + s * 0.02, 0.98, z), 0xe6ebf4, 1, 0.15], [new THREE.TorusGeometry(0.075, 0.02, 8, 18).rotateY(Math.PI / 2).translate(x + s * 0.02, 0.98, z * 0.6), 0xe6ebf4, 1, 0.15]); g.push([new THREE.SphereGeometry(0.155, 18, 12).scale(0.35, 1, 1).translate(x + s * 0.02, 0.98, z), 0xfff6dc, 2.4], [new THREE.SphereGeometry(0.066, 12, 8).scale(0.35, 1, 1).translate(x + s * 0.02, 0.98, z * 0.6), 0xff5030, 1.6]); }
    p.push([cylX(0.05, 0.2, x + s * 0.12, 0.32, 0), 0x444a58, 1, 0.4]);
  }
  p.push([tube([[-0.5, 3.12, 0], [0.5, 3.62, 0], [-0.2, 4.1, 0]], 0.03, 12), 0xc23a2a, 0.4, 0.4], [tube([[-0.2, 4.1, -0.8], [-0.2, 4.15, 0], [-0.2, 4.1, 0.8]], 0.03, 10), STEEL, 1, 0.3]);
  const out = group(propMesh(p, 2.2), glow(g)); for (const s of [-1, 1]) { const t = print(1.26, 0.27, 260, (q, a, b) => { q.fillStyle = '#0a0c12'; q.fillRect(0, 0, a, b); q.fillStyle = '#ffb52e'; q.font = `${b * 0.62}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('LAST STOP', a / 2, b * 0.54); }, { lit: true, k: 1.5 }); t.rotation.y = (s * Math.PI) / 2; t.position.set(s * (L / 2 + 0.05), 2.69, 0); out.add(t); }
  return out;
}

/** a front door with panels, brass and its frame */
export function door(i: number): THREE.Group {
  const C = [0xb23327, 0x27664c, 0x23509a, 0xd08f1e, 0x6a3a8a, 0x8a5a34, 0x2b2f3c][i % 7], p: Part[] = [[rb(0.92, 2.06, 0.07, 0.012), C, 0.05, 0.38], [rb(0.1, 2.22, 0.16, 0.02, -0.53, 0.05), 0xe9dcc0, 0, 0.5], [rb(0.1, 2.22, 0.16, 0.02, 0.53, 0.05), 0xe9dcc0, 0, 0.5], [rb(1.16, 0.12, 0.18, 0.02, 0, 1.13), 0xe9dcc0, 0, 0.5], [rb(1.16, 0.05, 0.24, 0.015, 0, -1.05), 0x7a6a55, 0, 0.7]], D = new THREE.Color(C).multiplyScalar(0.72), H = new THREE.Color(C).lerp(new THREE.Color(0xffffff), 0.12);
  for (const s of [-1, 1]) {
    const z = s * 0.036; for (const [x, y, w, h] of [[-0.21, 0.52, 0.3, 0.72], [0.21, 0.52, 0.3, 0.72], [-0.21, -0.55, 0.3, 0.62], [0.21, -0.55, 0.3, 0.62]]) p.push([rb(w, h, 0.02, 0.008, x, y, z), D, 0.05, 0.45], [rb(w - 0.09, h - 0.09, 0.035, 0.014, x, y, z), H, 0.05, 0.35]);
    p.push([rb(0.075, 0.24, 0.02, 0.01, 0.38, -0.04, z), BRASS, 1, 0.25], [cylZ(0.016, 0.09, 0.38, 0, z + s * 0.04, 12), BRASS, 1, 0.25], [new THREE.SphereGeometry(0.044, 18, 14).scale(1, 1, 0.8).translate(0.38, 0, z + s * 0.09), 0xffdc84, 1, 0.16], [cylZ(0.012, 0.03, 0.38, -0.1, z + s * 0.002, 10), 0x1a1410, 0, 0.6], [rb(0.26, 0.05, 0.02, 0.01, 0, 0.0, z), BRASS, 1, 0.3], [rb(0.7, 0.13, 0.012, 0.005, 0, -0.95, z), BRASS, 1, 0.35], [new THREE.TorusGeometry(0.05, 0.01, 8, 20).translate(0, 0.98, z), BRASS, 1, 0.25]);
  }
  for (const y of [0.75, 0, -0.75]) p.push([cylY(0.018, 0.13, -0.47, y, 0.05, 10), BRASS, 1, 0.3]); const o = propMesh(p, 1.8), n = print(0.2, 0.13, 420, (g, w, h) => { g.fillStyle = '#ffdc84'; g.font = `${h * 0.9}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String((i * 7 + 4) % 90 + 7), w / 2, h * 0.55); }, { see: true, lit: true }); n.position.set(0, 0.88, 0.052); return group(o, n);
}

/** loudspeaker cabinet; its first child is the cone that can jump */
export function speaker(i: number): THREE.Group {
  const face = new THREE.Shape(); face.moveTo(-0.62, -0.55); face.lineTo(0.62, -0.55); face.lineTo(0.62, 0.55); face.lineTo(-0.62, 0.55); face.closePath(); const hole = new THREE.Path(); hole.absarc(0, 0, 0.47, 0, Math.PI * 2, true); face.holes.push(hole);
  const p: Part[] = [[rb(1.34, 1.2, 0.7, 0.05, 0, 0, -0.08), 0x2a2244, 0.05, 0.6], [new THREE.ExtrudeGeometry(face, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, 0.27), 0x1a1530, 0, 0.75]], ring = i % 2 ? 0x5ef2ff : 0xc26bff;
  for (const x of [-1, 1]) for (const y of [-1, 1]) p.push([rb(0.16, 0.16, 0.9, 0.05, x * 0.6, y * 0.53), 0x9aa2b4, 1, 0.35], [new THREE.SphereGeometry(0.02, 8, 6).translate(x * 0.6, y * 0.53, 0.46), 0xe0e6f0, 1, 0.2]);
  p.push([latheZ([[0.5, 0.44], [0.52, 0.47], [0.47, 0.485], [0.45, 0.45]]), 0xc7cedb, 1, 0.22], [new THREE.CylinderGeometry(0.06, 0.06, 0.12, 14).rotateZ(Math.PI / 2).translate(-0.69, 0, 0), 0x777f90, 1, 0.4]); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283 + 0.2; p.push([new THREE.SphereGeometry(0.017, 8, 6).translate(Math.cos(a) * 0.486, Math.sin(a) * 0.486, 0.488), 0x2a2e3a, 0.8, 0.4]); }
  const cone = propMesh([[latheZ([[0.45, 0.455], [0.42, 0.49], [0.385, 0.455], [0.36, 0.44], [0.13, 0.36], [0.12, 0.355]]), 0x5a4f86, 0, 0.5], [latheZ([[0.14, 0.355], [0.125, 0.4], [0.075, 0.43], [0.001, 0.44]], 28), 0xb9a8ee, 0.8, 0.18]], 0.8); (cone.children[0] as THREE.Mesh).material = Object.assign(paint({ vertexColors: true, stuff: true }), { side: THREE.DoubleSide });
  return group(cone, propMesh(p, 1.8), glow([[new THREE.TorusGeometry(0.535, 0.014, 8, 52).translate(0, 0, 0.462), ring, 1.9]]));
}

/** a big rose-like bloom with two rings of petals, stamens and leaves */
export function bloom(i: number): THREE.Group {
  const petal = (len: number, w: number, up: number, a: number, col: number, tip: number): Part => { const g = new THREE.PlaneGeometry(1, 1, 8, 8), q = g.attributes.position, own: number[] = [], c0 = new THREE.Color(col), c1 = new THREE.Color(tip), c = new THREE.Color(); for (let k = 0; k < q.count; k++) { const u = q.getX(k) * 2, v = q.getY(k) + 0.5, r = Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.12)) ** 0.7, x = u * w * r * 0.5, y = v * len; q.setXYZ(k, x, up * Math.sin(v * 1.9) * len + 0.09 * u * u * r - 0.16 * v * v * v * len, y); } g.computeVertexNormals(); g.rotateY(a); const n = g.toNonIndexed(), ix = g.index!; for (let k = 0; k < ix.count; k++) { const j = ix.getX(k), v = 1 - Math.floor(j / 9) / 8; c.copy(c0).lerp(c1, v * v); own.push(c.r, c.g, c.b); } n.setAttribute('own', new THREE.Float32BufferAttribute(own, 3)); return [n, 0xffffff, 0, 0.5]; };
  const [a, b] = [[0xd61e6a, 0xff9acb], [0xb8143c, 0xff6a7a], [0xe8579a, 0xffe0ee]][i % 3], p: Part[] = []; for (let k = 0; k < 7; k++) p.push(petal(0.62, 0.62, 0.25, (k / 7) * 6.283, a, b)); for (let k = 0; k < 6; k++) p.push(petal(0.44, 0.46, 0.62, (k / 6) * 6.283 + 0.4, a, b)); for (let k = 0; k < 5; k++) p.push(petal(0.26, 0.3, 1.1, (k / 5) * 6.283 + 0.9, a, a));
  for (let k = 0; k < 14; k++) { const t = (k / 14) * 6.283, r = 0.05 + 0.03 * (k % 3); p.push([cylY(0.008, 0.2, Math.cos(t) * r, 0.2, Math.sin(t) * r, 5), 0xffe28a, 0, 0.5], [new THREE.SphereGeometry(0.024, 8, 6).translate(Math.cos(t) * r, 0.31, Math.sin(t) * r), 0xffc02e, 0, 0.4]); } for (let k = 0; k < 4; k++) p.push(petal(0.85, 0.36, -0.06, k * 1.57 + 0.8, 0x1f6a34, 0x7fd05a));
  const o = propMesh(p, 1.6); (((o.children[0] as THREE.Mesh).material) as THREE.Material).side = THREE.DoubleSide; return o;
}

/** a tombstone that pushes out of the ground, with earth, grass and a candle */
export function grave(name = 'NAP TIME'): THREE.Group {
  const s = new THREE.Shape(); s.moveTo(-0.58, 0); s.lineTo(-0.58, 1.1); s.quadraticCurveTo(-0.58, 1.26, -0.44, 1.28); s.quadraticCurveTo(-0.4, 1.72, 0, 1.74); s.quadraticCurveTo(0.4, 1.72, 0.44, 1.28); s.quadraticCurveTo(0.58, 1.26, 0.58, 1.1); s.lineTo(0.58, 0); s.closePath(); const stone = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -0.11), q = stone.attributes.position, own = new Float32Array(q.count * 3), c = new THREE.Color(), A = new THREE.Color(0x8d96b4), B = new THREE.Color(0x4f7a4a);
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), n = Math.sin(x * 9 + y * 5) * Math.sin(y * 11 - x * 3); c.copy(A).multiplyScalar(0.86 + 0.16 * n).lerp(B, Math.max(0, Math.min(0.85, 0.75 - y * 0.9 + 0.35 * n))); own.set([c.r, c.g, c.b], i * 3); } stone.setAttribute('own', new THREE.BufferAttribute(own, 3)); const p: Part[] = [[stone, 0xffffff, 0, 0.85], [rb(1.5, 0.22, 0.6, 0.05, 0, 0.1), 0x6f7896, 0, 0.85]];
  const mound = new THREE.SphereGeometry(1.15, 30, 12, 0, 6.283, 0, 1.57), m = mound.attributes.position; for (let i = 0; i < m.count; i++) { const x = m.getX(i), z = m.getZ(i), b = 0.5 + 0.5 * Math.sin(x * 13 + z * 7) * Math.cos(z * 11 - x * 5); m.setXYZ(i, x * 1.05, m.getY(i) * 0.2 + 0.05 * b, z * 0.75 + 0.2); } mound.computeVertexNormals(); p.push([mound, 0x4a3524, 0, 0.95]);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.75 + 0.4 * ((i * 0.37) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7 + 0.2; for (let k = 0; k < 3; k++) p.push([new THREE.ConeGeometry(0.014, 0.16 + 0.07 * k, 4).rotateZ((k - 1) * 0.35).translate(x + k * 0.02, 0.13, z), k % 2 ? 0x5f9a4a : 0x3f7a3c, 0, 0.8]); }
  p.push([cylY(0.045, 0.22, 0.72, 0.24, 0.42), 0xf2e8d0, 0, 0.5], [new THREE.IcosahedronGeometry(0.09, 0).translate(-0.8, 0.14, 0.45), 0x7c84a0, 0, 0.9], [new THREE.IcosahedronGeometry(0.06, 0).translate(-0.62, 0.12, 0.62), 0x7c84a0, 0, 0.9]);
  const t = print(0.92, 0.92, 300, (g, w, h) => { g.fillStyle = 'rgba(38,42,64,.92)'; g.textAlign = 'center'; g.font = `${h * 0.27}px ${FONT}`; g.fillText('R.I.P.', w / 2, h * 0.48); g.font = `${h * 0.12}px ${FONT}`; g.fillText(name, w / 2, h * 0.66); g.strokeStyle = 'rgba(38,42,64,.8)'; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(w * 0.72, 0); g.lineTo(w * 0.66, h * 0.12); g.lineTo(w * 0.78, h * 0.2); g.lineTo(w * 0.7, h * 0.3); g.stroke(); g.lineWidth = h * 0.03; g.beginPath(); g.moveTo(w / 2, h * 0.04); g.lineTo(w / 2, h * 0.24); g.moveTo(w * 0.42, h * 0.1); g.lineTo(w * 0.58, h * 0.1); g.stroke(); }, { see: true }); t.position.set(0, 0.98, 0.149);
  const f = glow([[new THREE.SphereGeometry(0.03, 10, 10).scale(1, 2.1, 1).translate(0.72, 0.4, 0.42), 0x9dffc0, 2]]), l = glowSprite(0x7dffb0, 0.7, 0.8); l.position.set(0.72, 0.4, 0.44); return group(propMesh(p, 1.8), t, f, l);
}

/** the tower clock; child 'min' and child 'hour' are the hands */
export function clock(): THREE.Group {
  const p: Part[] = [[latheZ([[2.02, -0.12], [2.3, -0.12], [2.36, -0.04], [2.3, 0.08], [2.2, 0.13], [2.1, 0.08], [2.02, 0.05]], 72), BRASS, 1, 0.24], [latheZ([[1.98, 0.03], [2.03, 0.06], [2.0, 0.09]], 72), 0x7a5216, 1, 0.35], [cylZ(2.05, 0.08, 0, 0, -0.06, 60), 0x101642, 0.2, 0.4]]; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; p.push([new THREE.SphereGeometry(0.045, 10, 8).translate(Math.cos(a) * 2.24, Math.sin(a) * 2.24, 0.12), 0xffe09a, 1, 0.18]); }
  const dial = print(4.04, 4.04, 230, (g, w) => { const R = w / 2; g.translate(R, R); const rg = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R); rg.addColorStop(0, '#fff6d4'); rg.addColorStop(0.7, '#ffe2a0'); rg.addColorStop(1, '#e0a850'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, R * 0.99, 0, 7); g.fill(); g.strokeStyle = '#1a2260'; g.fillStyle = '#1a2260'; g.lineWidth = R * 0.012; for (const r of [0.96, 0.88, 0.6]) { g.beginPath(); g.arc(0, 0, R * r, 0, 7); g.stroke(); } for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * 6.2832); g.fillRect(-R * (i % 5 ? 0.005 : 0.014), -R * 0.955, R * (i % 5 ? 0.01 : 0.028), R * 0.07); g.restore(); } const N = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; g.font = `bold ${R * 0.2}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; N.forEach((n, i) => { g.save(); g.rotate((i / 12) * 6.2832); g.translate(0, -R * 0.735); g.scale(0.82, 1.12); g.fillText(n, 0, 0); g.restore(); }); for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * 6.2832); g.beginPath(); g.moveTo(0, -R * 0.58); g.quadraticCurveTo(R * 0.1, -R * 0.35, 0, -R * 0.12); g.quadraticCurveTo(-R * 0.1, -R * 0.35, 0, -R * 0.58); g.lineWidth = R * 0.006; g.stroke(); g.restore(); } }, { lit: true, see: true, k: 1.1 }); dial.position.z = 0.0;
  const hand = (len: number, w: number, z: number, name: string) => { const s = new THREE.Shape(); s.moveTo(-w * 0.35, -len * 0.2); s.lineTo(-w * 0.5, len * 0.55); s.quadraticCurveTo(-w * 2.1, len * 0.68, -w * 0.4, len * 0.8); s.lineTo(0, len); s.lineTo(w * 0.4, len * 0.8); s.quadraticCurveTo(w * 2.1, len * 0.68, w * 0.5, len * 0.55); s.lineTo(w * 0.35, -len * 0.2); s.closePath(); const h = propMesh([[new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, z), 0x1b2466, 0.6, 0.25]], 1.6); h.name = name; return h; };
  return group(propMesh(p, 2), dial, hand(1.05, 0.12, 0.05, 'hour'), hand(1.62, 0.09, 0.11, 'min'), propMesh([[latheZ([[0.15, 0.1], [0.15, 0.2], [0.08, 0.26], [0.001, 0.28]], 26), BRASS, 1, 0.2]], 1.2));
}

/** a parcel with tape, label and dented corners */
export function parcel(i: number): THREE.Group {
  const k = 0.8 + 0.5 * ((i * 0.37) % 1), w = 0.46 * k, h = 0.34 * k, d = 0.38 * k, col = [0xc68f56, 0xb97f48, 0xd2a06a][i % 3], p: Part[] = [[rb(w, h, d, 0.012, 0, 0, 0, 2), col, 0, 0.8], [rb(w + 0.004, h + 0.004, 0.07, 0.006, 0, 0, 0, 1), i % 2 ? 0xff2f8e : 0xe9d6a8, 0, 0.3], [box(0.004, h + 0.002, d + 0.003), 0x8a5c30, 0, 0.9]];
  const l = print(w * 0.62, h * 0.62, 420, (g, W, H) => { g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, W, H); g.fillStyle = '#18181e'; g.font = `${H * 0.2}px ${FONT}`; g.fillText('SAME DAY', W * 0.07, H * 0.25); for (let x = W * 0.07, n = 0; x < W * 0.9; n++) { const b = W * (0.012 + 0.018 * ((n * 7) % 3)); g.fillRect(x, H * 0.36, b, H * 0.34); x += b * 1.9; } g.fillStyle = '#ff2f8e'; g.fillRect(W * 0.07, H * 0.78, W * 0.5, H * 0.13); }); l.position.set(-w * 0.12, h * 0.05, d / 2 + 0.004); return group(propMesh(p, 1.3), l);
}

/** one half of the stage curtain, hanging from y = 0 downward */
export function curtain(side: -1 | 1): THREE.Group {
  const W = 4.4, H = 5.6, g = new THREE.PlaneGeometry(W, H, 90, 14), q = g.attributes.position, own = new Float32Array(q.count * 3), c = new THREE.Color(0xa01238), d = new THREE.Color(0x3a0418), t = new THREE.Color();
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), v = 0.5 - y / H, f = Math.sin(x * 10.5 + 0.5 * Math.sin(v * 3 + x)) * 0.62 + Math.sin(x * 23) * 0.2; q.setZ(i, f * (0.07 + 0.1 * v)); q.setX(i, x + side * 0.12 * v * Math.sin(v * 5)); t.copy(d).lerp(c, Math.max(0, Math.min(1, 0.52 + f * 0.6))); own.set([t.r, t.g, t.b], i * 3); } g.computeVertexNormals(); g.setAttribute('own', new THREE.BufferAttribute(own, 3)); const p: Part[] = [[g, 0xffffff, 0, 0.7]];
  const y0 = -H / 2; for (let i = 0; i < 26; i++) { const x = -W / 2 + ((i + 0.5) / 26) * W, z = Math.sin(x * 10.5) * 0.12; p.push([cylY(0.045, 0.2, x, y0 + 0.06, z + 0.02, 8), 0xf0c050, 0.5, 0.35], [new THREE.SphereGeometry(0.052, 10, 8).translate(x, y0 + 0.17, z + 0.02), 0xffdf8a, 0.6, 0.3]); }
  const o = propMesh(p, 1.2); ((o.children[0] as THREE.Mesh).material as THREE.Material).side = THREE.DoubleSide; return o;
}
/** gold-edged valance above the stage */
export function valance(): THREE.Group {
  const p: Part[] = []; for (let i = 0; i < 6; i++) { const x = -5 + i * 2, g = new THREE.PlaneGeometry(2.1, 1, 24, 12), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const u = q.getX(k) / 1.05, v = 0.5 - q.getY(k); q.setXYZ(k, u * 1.05 + x, -v * (0.95 - 0.55 * u * u) + 0.5, 0.16 * Math.sin(v * 13) * (1 - u * u) + 0.1); } g.computeVertexNormals(); p.push([g, 0x8a1030, 0, 0.65], [tube(Array.from({ length: 9 }, (_, k) => { const u = -1 + k / 4; return [u * 1.05 + x, -(0.95 - 0.55 * u * u) + 0.5, 0.12] as [number, number, number]; }), 0.04, 26, 6), 0xf0c050, 0.6, 0.3]); }
  const o = propMesh(p, 1.2); ((o.children[0] as THREE.Mesh).material as THREE.Material).side = THREE.DoubleSide; return o;
}

/** a breaking wave of soapy water; travels toward +x */
export function wave(): THREE.Mesh {
  const prof: [number, number][] = [[-3.6, 0], [-2.6, 0.22], [-1.7, 0.75], [-0.95, 1.55], [-0.3, 2.2], [0.35, 2.52], [0.95, 2.42], [1.3, 2.05], [1.32, 1.72], [1.05, 1.62], [0.75, 1.45], [0.6, 1.05], [0.72, 0.5], [1.1, 0.12], [1.7, 0]], curve = new THREE.CatmullRomCurve3(prof.map(([x, y]) => new THREE.Vector3(x, y, 0))), n = 72, m = 26, pos: number[] = [], uv: number[] = [], ix: number[] = [], P = curve.getPoints(n);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const z = (j / m - 0.5) * 4.4, k = 1 - 0.14 * (z / 2.2) ** 2; pos.push(P[i].x - 0.35 * (z / 2.2) ** 2, P[i].y * k, z); uv.push(i / n, j / m); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  // the side that faces the camera: water inside, foam along the edge
  const Q = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, d = Math.min(0.26, 0.04 + q.y * 0.16); return new THREE.Vector2(q.x + ((b.y - a.y) / l) * d, Math.max(0.01, q.y - ((b.x - a.x) / l) * d)); }), base = pos.length / 3, z1 = 2.2, sh = (q: { x: number; y: number }) => [q.x - 0.35, q.y * 0.86, z1];
  for (let i = 0; i <= n; i++) { pos.push(...sh(P[i])); uv.push(i / n, 2); } for (let i = 0; i <= n; i++) { pos.push(...sh(Q[i])); uv.push(i / n, 3); } for (let i = 0; i < n; i++) { const a = base + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } for (const t of THREE.ShapeUtils.triangulateShape(Q, [])) ix.push(base + n + 1 + t[0], base + n + 1 + t[1], base + n + 1 + t[2]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: light.uTime, a: { value: 0 } },
    vertexShader: 'uniform float t;varying vec2 u;varying vec3 n,w;void main(){u=uv;vec3 p=position;float k=smoothstep(.1,.6,uv.x);p+=normal*(.07*sin(p.z*4.+t*8.+uv.x*14.)+.05*sin(p.z*9.-t*11.))*k;n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `uniform float t,a;varying vec2 u;varying vec3 n,w;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 V=normalize(cameraPosition-w),m=normalize(n);if(dot(m,V)<0.)m=-m;vec2 q=vec2(u.x*16.-t*2.2,u.y*9.);float f=N(q)*.5+N(q*2.3+3.)*.3+N(q*5.1)*.2;float crest=smoothstep(.36,.5,u.x)*(1.-smoothstep(.6,.74,u.x)),foot=smoothstep(.86,.97,u.x)+(1.-smoothstep(0.,.1,u.x));float foam=smoothstep(.62-.42*crest-.4*foot,.8-.4*crest-.4*foot,f);float cell=smoothstep(.03,.0,abs(fract(N(q*1.7)*6.)-.5)-.44)*.0;
float fr=pow(1.-max(dot(m,V),0.),2.6);vec3 L=normalize(vec3(-.4,.8,.6));float sp=pow(max(dot(reflect(-L,m),V),0.),60.);vec3 deep=vec3(.02,.16,.5),lit=vec3(.12,.62,.95);vec3 c=mix(deep,lit,.35+.5*max(dot(m,L),0.)+.35*smoothstep(.3,.6,u.x));c+=vec3(.5,.8,1.)*fr*.7+sp*1.6+cell;c=mix(c,vec3(.94,.99,1.)*(.72+.4*max(dot(m,L),0.)),foam);if(u.y>1.5){float k=u.y-2.;float g=N(w.xy*3.4+vec2(-t*2.6,t*.7))*.6+N(w.xy*8.+vec2(-t*3.4,0.))*.4;float rim=1.-smoothstep(.12,.75,k+.3*(g-.5));c=mix(vec3(.02,.2,.62),vec3(.1,.66,.98),clamp(w.y*.38+.25*g,0.,1.));c+=vec3(.35,.7,.9)*smoothstep(.6,.72,g)*.35;c=mix(c,vec3(.95,.99,1.),max(rim,smoothstep(.7,.8,g+.25*(1.-w.y))*.8));gl_FragColor=vec4(c,a*(.82+.18*rim));}else{float e=smoothstep(0.,.06,u.y);gl_FragColor=vec4(c,a*(.8+.2*foam)*max(e,.35*foam));}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/** board and glass tubes behind the glowing words of JOULE's sign */
export function signBoard(w: number, h: number, a: number, b: number): THREE.Group {
  const p: Part[] = [[rb(w, h, 0.1, 0.05), 0x14121c, 0.3, 0.6]], ring = (k: number, z: number) => { const W = w / 2 - k, H = h / 2 - k, r = 0.16, pts: [number, number, number][] = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const t = (a0 + i / 4) * (Math.PI / 2); pts.push([sx * (W - r) + Math.cos(t) * r, sy * (H - r) + Math.sin(t) * r, z]); } return tube(pts, 0.022, 120, 8, true); };
  for (const x of [-1, 1]) for (const y of [-1, 1]) p.push([cylZ(0.04, 0.05, x * (w / 2 - 0.05), y * (h / 2 - 0.05), 0.06, 14), STEEL, 1, 0.3]); for (const x of [-w * 0.32, w * 0.32]) p.push([cylY(0.03, 1.6, x, h / 2 + 0.7, -0.05), 0x3a3f4e, 0.8, 0.5]); return group(propMesh(p, 1.8), glow([[ring(0.12, 0.09), a, 2], [ring(0.2, 0.09), b, 1.8]]));
}

// ---------------------------------------------------------------------------------------------- small things that lie around or fly
/** glowing see-through stuff: ghosts and what they are made of */
function spirit(color: THREE.ColorRepresentation, tail = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: light.uTime, c: { value: new THREE.Color(color) }, k: { value: tail } }, vertexShader: 'uniform float t,k;varying vec3 n,v,p;void main(){p=position;vec3 q=position;float w=k*smoothstep(.05,-.5,q.y);q.x+=w*.07*sin(q.y*16.+t*7.);q.z+=w*.05*cos(q.y*13.+t*6.);n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(q,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float t,k;uniform vec3 c;varying vec3 n,v,p;void main(){float d=abs(dot(normalize(n),v)),f=1.-d;float s=.5+.5*sin(p.y*22.-t*5.+p.x*9.);vec3 q=c*(.42+.3*d)+mix(c,vec3(1.),.55)*pow(f,1.7)*1.3+c*s*.09;float a=mix(.93,.5+.5*pow(f,1.2),k*smoothstep(.1,-.45,p.y))*mix(1.,smoothstep(-.62,-.3,p.y),k);gl_FragColor=vec4(q,a);\n#include <colorspace_fragment>\n}' });
}
const plain = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g0) => { const g = g0.index ? g0.toNonIndexed() : g0; for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); return g; }))!;
const cap = (r: number, l: number, x: number, y: number, z: number, rx = 0, rz = 0) => new THREE.CapsuleGeometry(r, l, 5, 12).rotateX(rx).rotateZ(rz).translate(x, y, z);
/** a flat puddle with a raised, uneven rim */
function puddle(r: number, seed: number, h = 0.035): THREE.BufferGeometry {
  const n = 40, m = 6, pos: number[] = [], ix: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = 1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 - seed * 2) + 0.05 * Math.sin(a * 9 + seed), k = j / m, q = Math.sin(Math.min(1, k * 1.0) * Math.PI * 0.5); pos.push(Math.cos(a) * r * b * q, h * (k > 0.98 ? 0 : k > 0.8 ? 1 : 0.72 + 0.1 * Math.sin(a * 4 + k * 9)), Math.sin(a) * r * b * q * 0.52); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/** yellow folding sign with a puddle around it */
export function wetSign(): THREE.Group {
  const s = new THREE.Shape(); s.moveTo(-0.23, 0); s.lineTo(-0.17, 0.66); s.quadraticCurveTo(-0.16, 0.74, -0.08, 0.74); s.lineTo(0.08, 0.74); s.quadraticCurveTo(0.16, 0.74, 0.17, 0.66); s.lineTo(0.23, 0); s.lineTo(0.13, 0); s.quadraticCurveTo(0.12, 0.06, 0, 0.06); s.quadraticCurveTo(-0.12, 0.06, -0.13, 0); s.closePath(); const o = new THREE.Path(); o.absellipse(0, 0.68, 0.06, 0.022, 0, 6.2832, true); s.holes.push(o);
  const face = () => new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 12 }), g = propMesh([[face().rotateX(-0.2).translate(0, 0.01, 0.145), 0xffcf26, 0, 0.32], [face().rotateX(0.2).translate(0, 0.01, -0.16), 0xe9b31a, 0, 0.32], [cylX(0.016, 0.26, 0, 0.73, -0.005, 12), 0x26262c, 0, 0.5]], 1.7);
  const p = print(0.3, 0.5, 480, (q, W, H) => { q.fillStyle = '#17141f'; q.textAlign = 'center'; q.font = `${H * 0.125}px ${FONT}`; q.fillText('OOPS', W / 2, H * 0.13); q.beginPath(); q.moveTo(W / 2, H * 0.2); q.lineTo(W * 0.96, H * 0.8); q.lineTo(W * 0.04, H * 0.8); q.closePath(); q.fill(); q.fillStyle = '#ffcf26'; q.beginPath(); q.arc(W * 0.42, H * 0.4, W * 0.055, 0, 7); q.fill(); q.strokeStyle = '#ffcf26'; q.lineCap = 'round'; q.lineJoin = 'round'; q.lineWidth = W * 0.06; q.beginPath(); q.moveTo(W * 0.46, H * 0.46); q.lineTo(W * 0.54, H * 0.6); q.lineTo(W * 0.72, H * 0.56); q.moveTo(W * 0.54, H * 0.6); q.lineTo(W * 0.66, H * 0.7); q.moveTo(W * 0.47, H * 0.48); q.lineTo(W * 0.3, H * 0.56); q.moveTo(W * 0.47, H * 0.48); q.lineTo(W * 0.64, H * 0.45); q.stroke(); q.lineWidth = W * 0.03; for (const k of [0, 1]) { q.beginPath(); q.moveTo(W * 0.2, H * (0.74 + k * 0.03)); q.lineTo(W * (0.5 + k * 0.2), H * (0.74 + k * 0.03)); q.stroke(); } q.fillStyle = '#17141f'; q.font = `${H * 0.1}px ${FONT}`; q.fillText('WET FLOOR', W / 2, H * 0.92); }, { see: true }); p.rotation.x = -0.2; p.position.set(0, 0.35, 0.106);
  const w = new THREE.Mesh(puddle(0.72, 2.1, 0.012), new THREE.MeshPhysicalMaterial({ color: 0x9fdcff, roughness: 0.05, transparent: true, opacity: 0.4, envMapIntensity: 2 })); w.position.y = 0.006; w.renderOrder = 1; return group(w, g, p);
}
/** spilled ramen: broth, noodles, egg, fish cake and spring onion */
export function soup(): THREE.Group {
  const broth = new THREE.Mesh(puddle(0.74, 0.7, 0.03), new THREE.MeshPhysicalMaterial({ color: 0xc8571a, emissive: 0x5a1e04, roughness: 0.12, envMapIntensity: 1.6 })); broth.position.y = 0.004; const p: Part[] = [];
  for (let i = 0; i < 9; i++) { const a = i * 0.8, r = 0.2 + 0.04 * (i % 4), pts: [number, number, number][] = []; for (let k = 0; k <= 8; k++) { const t = a + k * 0.42; pts.push([Math.cos(t) * r * (1 + 0.16 * Math.sin(k * 2 + i)) - 0.08, 0.035 + 0.014 * Math.sin(k * 1.7 + i), Math.sin(t) * r * 0.5 + 0.03]); } p.push([tube(pts, 0.013, 26, 6), 0xffdf8e, 0, 0.4]); }
  p.push([new THREE.SphereGeometry(0.1, 18, 12, 0, 6.283, 0, 1.57).scale(1.2, 0.55, 0.85).translate(0.33, 0.03, 0.08), 0xfffaf0, 0, 0.35], [new THREE.SphereGeometry(0.052, 14, 10).scale(1, 0.45, 0.8).translate(0.34, 0.082, 0.085), 0xffa31a, 0, 0.25], [cylY(0.075, 0.022, 0.05, 0.05, 0.17, 20), 0xfff6f2, 0, 0.45], [new THREE.TorusGeometry(0.034, 0.009, 6, 18, 5).rotateX(-1.57).translate(0.05, 0.063, 0.17), 0xff5f9c, 0, 0.4]);
  for (let i = 0; i < 12; i++) p.push([new THREE.TorusGeometry(0.018, 0.007, 6, 12).rotateX(-1.57).translate(Math.cos(i * 2.4) * (0.18 + 0.032 * i), 0.05, Math.sin(i * 2.4) * (0.1 + 0.018 * i)), i % 2 ? 0x57b84a : 0x9fe070, 0, 0.5]); return group(broth, propMesh(p, 1.1));
}
/** ice on the ground with a crown of crystals */
export function ice(): THREE.Group {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, emissive: 0x1c5a7c, roughness: 0.08, transparent: true, opacity: 0.82, flatShading: true, envMapIntensity: 2.2 }), base = new THREE.Mesh(puddle(0.86, 4.2, 0.03), new THREE.MeshPhysicalMaterial({ color: 0xd4f3ff, emissive: 0x2b7296, roughness: 0.16, transparent: true, opacity: 0.78, envMapIntensity: 2 })), c: THREE.BufferGeometry[] = []; base.position.y = 0.004; base.renderOrder = 1;
  for (let i = 0; i < 17; i++) { const a = i * 1.13, r = 0.5 + 0.28 * ((i * 0.41) % 1), h = 0.14 + 0.24 * ((i * 0.73) % 1), w = 0.028 + 0.03 * ((i * 0.31) % 1); c.push(plain([new THREE.CylinderGeometry(w * 0.8, w, h, 6), new THREE.ConeGeometry(w * 0.8, w * 2.4, 6).translate(0, h / 2 + w * 1.2, 0)]).translate(0, h / 2, 0).rotateZ(-Math.cos(a) * 0.55).rotateX(Math.sin(a) * 0.4).translate(Math.cos(a) * r, 0, Math.sin(a) * r * 0.52)); } const s = new THREE.Mesh(plain(c), m); s.renderOrder = 2; return group(base, s);
}
/** small stack of loudspeakers left on the ground */
export function boombox(): THREE.Group { const a = speaker(0), b = speaker(1); a.scale.setScalar(0.44); a.position.y = 0.27; b.scale.setScalar(0.3); b.position.set(0.02, 0.72, 0.02); b.rotation.y = -0.2; return group(a, b); }
/** a door in the floor */
export function trapdoor(i = 0): THREE.Group { const d = door(i); d.scale.setScalar(0.46); d.rotation.set(-Math.PI / 2, 0, Math.PI / 2); d.position.y = 0.03; return group(d); }
/** flying thorn, pointing at +x */
export function thorn(): THREE.Group { const p: Part[] = [[new THREE.LatheGeometry([[0.001, -0.02], [0.05, 0], [0.056, 0.05], [0.042, 0.16], [0.02, 0.33], [0.001, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 14).rotateZ(-Math.PI / 2).translate(-0.2, 0, 0), 0x7a3b22, 0, 0.35], [new THREE.ConeGeometry(0.022, 0.13, 10).rotateZ(-Math.PI / 2).translate(0.22, 0, 0), 0xffe2b0, 0, 0.25]]; for (let k = 0; k < 4; k++) p.push([new THREE.SphereGeometry(0.09, 10, 8).scale(1.3, 0.12, 0.5).translate(-0.1, 0, 0).rotateZ(-0.45).translate(-0.17, 0, 0).rotateX(k * 1.57 + 0.4), k % 2 ? 0x8fe05a : 0x4c9a3e, 0, 0.5]); return propMesh(p, 1.6); }
/** a nest of thorny vines with small blossoms */
export function vines(): THREE.Group {
  const p: Part[] = []; for (let i = 0; i < 8; i++) { const a = i * 0.785, r0 = 0.12, r1 = 0.62 + 0.16 * (i % 3), h = 0.24 + 0.12 * ((i * 5) % 3), pts: [number, number, number][] = [0, 0.25, 0.5, 0.75, 1].map((t) => [Math.cos(a + t * 1.1) * (r0 + (r1 - r0) * t), Math.sin(t * Math.PI) * h + 0.02, Math.sin(a + t * 1.1) * (r0 + (r1 - r0) * t) * 0.52]); const cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))); p.push([new THREE.TubeGeometry(cv, 22, 0.024, 7), i % 2 ? 0x3c7a38 : 0x2f6632, 0, 0.6]);
    for (let k = 1; k < 7; k++) { const t = k / 7.5, q = cv.getPoint(t), s = k % 2 ? 1 : -1; p.push([new THREE.ConeGeometry(0.014, 0.075, 6).translate(0, 0.045, 0).rotateZ(s * 0.7).rotateX(s * 0.4).translate(q.x, q.y, q.z), 0xd9c08a, 0, 0.4]); if (k % 3 === 0) p.push([new THREE.SphereGeometry(0.065, 10, 6).scale(1, 0.14, 0.55).rotateZ(s * 0.5).rotateY(k + i).translate(q.x + s * 0.05, q.y + 0.03, q.z), 0x7cc850, 0, 0.5]); }
    if (i % 2 === 0) { const q = cv.getPoint(0.5); for (let k = 0; k < 5; k++) p.push([new THREE.SphereGeometry(0.042, 8, 6).scale(1, 0.35, 0.7).translate(0.04, 0, 0).rotateZ(0.5).rotateY(k * 1.257).translate(q.x, q.y + 0.03, q.z), 0xff6aa8, 0, 0.45]); p.push([new THREE.SphereGeometry(0.02, 8, 6).translate(q.x, q.y + 0.05, q.z), 0xffd75e, 0, 0.4]); } } return propMesh(p, 1.4);
}
/** a ghostly hand that reaches out of the ground */
export function spook(): THREE.Object3D { const g: THREE.BufferGeometry[] = [cap(0.085, 0.34, 0, 0.1, 0), new RoundedBoxGeometry(0.3, 0.3, 0.13, 4, 0.06).translate(0, 0.42, 0)]; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.082, l = 0.1 + (i === 1 || i === 2 ? 0.03 : 0); g.push(cap(0.036, l, x * 1.08, 0.62, 0.012, 0.18, -(i - 1.5) * 0.1), cap(0.032, l * 0.85, x * 1.25, 0.72 + l * 0.35, 0.07, 0.85, -(i - 1.5) * 0.12), cap(0.027, l * 0.5, x * 1.3, 0.73 + l * 0.35, 0.155, 1.75, 0)); } g.push(cap(0.04, 0.12, -0.2, 0.44, 0.03, 0.2, 0.95), cap(0.035, 0.09, -0.29, 0.52, 0.08, 0.7, 0.35)); const m = new THREE.Mesh(plain(g), spirit(0x9dffc0)); m.frustumCulled = false; return m; }
/** a little ghost with a waving tail, looking toward +z */
export function ghost(): THREE.Group {
  const pts: [number, number][] = [[0.001, 0.27], [0.1, 0.25], [0.18, 0.18], [0.225, 0.06], [0.235, -0.08], [0.225, -0.22], [0.2, -0.36], [0.15, -0.5], [0.07, -0.62]], b = new THREE.LatheGeometry(new THREE.SplineCurve(pts.reverse().map(([x, y]) => new THREE.Vector2(x, y))).getPoints(34), 40), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), k = Math.max(0, -y - 0.1); q.setXYZ(i, x * (1 + 0.35 * k * Math.sin(a * 6)), y, z * (1 + 0.35 * k * Math.sin(a * 6))); } b.computeVertexNormals();
  const body = new THREE.Mesh(plain([b, cap(0.05, 0.13, -0.25, -0.02, 0.06, 0.5, 1.0), cap(0.05, 0.13, 0.25, -0.02, 0.06, 0.5, -1.0)]), spirit(0xb4ffd0, 1)); body.frustumCulled = false; return group(body, propMesh([[new THREE.SphereGeometry(0.047, 12, 10).scale(0.85, 1.5, 0.5).translate(-0.082, 0.07, 0.205), 0x08150f, 0, 0.12], [new THREE.SphereGeometry(0.047, 12, 10).scale(0.85, 1.5, 0.5).translate(0.082, 0.07, 0.205), 0x08150f, 0, 0.12], [new THREE.SphereGeometry(0.05, 12, 10).scale(1, 1.2, 0.45).translate(0, -0.075, 0.222), 0x0d2a1c, 0, 0.3], [new THREE.SphereGeometry(0.014, 8, 6).translate(-0.068, 0.1, 0.232), 0xffffff, 0, 0.2], [new THREE.SphereGeometry(0.014, 8, 6).translate(0.096, 0.1, 0.232), 0xffffff, 0, 0.2]], 0.8));
}
