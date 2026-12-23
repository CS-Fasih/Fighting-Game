import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ink, paint as lit } from './shade';

// Work tools, modelled in code. Long tools point along +y, with the grip at the origin.

/** shape, colour, how much it is metal, how rough it is */
export type Part = [THREE.BufferGeometry, THREE.ColorRepresentation, number?, number?];
const c = new THREE.Color();
function paint(parts: Part[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(([g0, col, metal = 0, rough = 0.55]) => {
    const g = g0.index ? g0.toNonIndexed() : g0; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'own'].includes(k)) g.deleteAttribute(k);
    c.set(col); const own = g.attributes.own, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r * (own ? own.getX(i) : 1); a[i * 3 + 1] = c.g * (own ? own.getY(i) : 1); a[i * 3 + 2] = c.b * (own ? own.getZ(i) : 1); } if (own) g.deleteAttribute('own');
    const q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { q[i * 2] = metal; q[i * 2 + 1] = rough; } g.setAttribute('stuff', new THREE.BufferAttribute(q, 2));
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  }))!;
}
const cyl = (r1: number, r2: number, h: number, y: number, seg = 12) => new THREE.CylinderGeometry(r1, r2, h, seg).translate(0, y, 0);
const box = (x: number, y: number, z: number, px = 0, py = 0, pz = 0) => new THREE.BoxGeometry(x, y, z).translate(px, py, pz);
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z);

export function propMesh(parts: Part[], line = 1.5): THREE.Group {
  const g = paint(parts), grp = new THREE.Group();
  const m = new THREE.Mesh(g, lit({ vertexColors: true, stuff: true })), l = new THREE.Mesh(g, ink(line));
  m.frustumCulled = l.frustumCulled = false; m.castShadow = true; grp.add(m, l); return grp;
}

const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const tube = (pts: [number, number, number][], r: number, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), seg, r, rad);
const flat = (s: THREE.Shape, d: number, bevel: number, seg = 3) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 18 }).translate(0, 0, -d / 2);
const both = (g: THREE.Group) => { g.children.forEach((m) => { const mt = (m as THREE.Mesh).material as THREE.Material; if (mt instanceof THREE.MeshStandardMaterial || (mt as THREE.Material & { userData: { u?: unknown } }).userData.u) mt.side = THREE.DoubleSide; }); return g; };
const STEEL = 0xb9c2cf, BRASS = 0xe8b84a, WOOD = 0xa9713c, DARK = 0x22222c;

export const PROPS: Record<string, () => THREE.Group> = {
  mop() {
    const p: Part[] = [[cyl(0.0165, 0.018, 1.42, 0.36, 16), 0xc98a45, 0, 0.42], [cyl(0.022, 0.022, 0.09, -0.36, 16), 0x2f86ff, 0, 0.35], [ball(0.022, 0, -0.41), 0x2f86ff, 0, 0.35], [cyl(0.03, 0.022, 0.12, 1.02, 16), STEEL, 1, 0.28], [box(0.2, 0.035, 0.07, 0, 1.1), 0x1c4fb0, 0, 0.35], [cyl(0.012, 0.012, 0.1, 1.1, 10).rotateZ(0), STEEL, 1, 0.3]];
    for (let i = 0; i < 46; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 46), x = Math.cos(a) * q * 0.1, z = Math.sin(a) * q * 0.045, b = 0.5 + 0.5 * Math.sin(i * 1.7), l = 0.2 + 0.07 * b; p.push([tube([[x, 1.1, z], [x * 1.5, 1.17, z * 1.8 + 0.01], [x * 2.0 + 0.02 * Math.sin(i), 1.12 + l * 0.7, z * 2.6 + 0.02 * Math.cos(i * 2)], [x * 2.1 + 0.03 * Math.sin(i * 1.3), 1.1 + l, z * 2.8]], 0.0105 + 0.003 * b, 7, 5), i % 3 ? 0xece8da : 0xcfd6e4, 0, 0.95]); }
    return propMesh(p);
  },
  shovel() {
    const b = new THREE.PlaneGeometry(0.25, 0.4, 12, 14), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) / 0.125, v = (q.getY(i) + 0.2) / 0.4, w = v < 0.6 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.6) / 0.4) ** 2)); q.setXYZ(i, u * 0.125 * w, 0.97 + v * 0.38, 0.045 * u * u * w - 0.03 * Math.sin(v * 2.6)); } b.computeVertexNormals();
    return both(propMesh([[cyl(0.019, 0.021, 1.32, 0.32, 16), WOOD, 0, 0.5], [tube([[-0.055, -0.36, 0], [-0.06, -0.45, 0], [0, -0.47, 0], [0.06, -0.45, 0], [0.055, -0.36, 0], [0, -0.33, 0]], 0.014, 26), DARK, 0.4, 0.4], [cyl(0.016, 0.016, 0.115, 0, 12).rotateZ(Math.PI / 2).translate(0, -0.455, 0), WOOD, 0, 0.45], [lathe([[0.024, 0.8], [0.027, 0.86], [0.034, 0.98], [0.02, 1.08], [0.001, 1.16]], 16), 0x8d97a8, 1, 0.42], [b, 0xa7b2c4, 1, 0.36], [ball(0.007, 0.012, 0.88, 0.024), STEEL, 1, 0.3], [ball(0.007, -0.012, 0.93, 0.024), STEEL, 1, 0.3]]));
  },
  clockhand() {
    const s = new THREE.Shape(); s.moveTo(-0.026, 0.05); s.lineTo(-0.02, 0.62); s.quadraticCurveTo(-0.13, 0.74, -0.03, 0.9); s.lineTo(-0.075, 1.02); s.quadraticCurveTo(-0.03, 1.2, 0, 1.48); s.quadraticCurveTo(0.03, 1.2, 0.075, 1.02); s.lineTo(0.03, 0.9); s.quadraticCurveTo(0.13, 0.74, 0.02, 0.62); s.lineTo(0.026, 0.05); s.closePath(); const o = new THREE.Path(); o.absellipse(0, 0.755, 0.034, 0.075, 0, Math.PI * 2, true); s.holes.push(o);
    return propMesh([[flat(s, 0.016, 0.008), BRASS, 1, 0.22], [new THREE.TorusGeometry(0.095, 0.02, 12, 34).translate(0, -0.04, 0), 0xffdf8c, 1, 0.2], [new THREE.TorusGeometry(0.058, 0.009, 10, 28).translate(0, -0.04, 0), 0x9a6a1c, 1, 0.3], [ball(0.036, 0, -0.04, 0, 1, 1, 0.7), 0x2f4bb0, 0.2, 0.12], [cyl(0.02, 0.013, 0.24, -0.24, 16), 0x23233a, 0.3, 0.35], [ball(0.024, 0, -0.37), BRASS, 1, 0.22]]);
  },
  key() {
    const w: Part[] = [[cyl(0.03, 0.033, 1.12, 0.5, 20), BRASS, 1, 0.26], [cyl(0.052, 0.052, 0.045, 0.0, 22), 0xffdf8c, 1, 0.2], [cyl(0.046, 0.046, 0.03, 0.07, 22), 0xb07a22, 1, 0.3], [cyl(0.044, 0.044, 0.03, 0.78, 22), 0xffdf8c, 1, 0.2], [ball(0.034, 0, 1.07), BRASS, 1, 0.24]];
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 2.1 + Math.PI; w.push([new THREE.TorusGeometry(0.085, 0.024, 12, 26).translate(Math.sin(a) * 0.1, -0.17 + Math.cos(a) * 0.1 * (i === 1 ? -1 : 1) * 0.9, 0), i === 1 ? 0xffdf8c : BRASS, 1, 0.22]); }
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.2, 0); s.lineTo(0.2, 0.07); s.lineTo(0.12, 0.07); s.lineTo(0.12, 0.1); s.lineTo(0.17, 0.1); s.lineTo(0.17, 0.17); s.lineTo(0.09, 0.17); s.lineTo(0.09, 0.2); s.lineTo(0.2, 0.2); s.lineTo(0.2, 0.25); s.lineTo(0, 0.25); s.closePath(); w.push([flat(s, 0.03, 0.006, 2).translate(0.015, 0.8, 0), BRASS, 1, 0.28]); return propMesh(w);
  },
  tuna() {
    // a frozen tuna: body with a dark back and a silver belly, fins, frost and lumps of ice
    const n = 26, seg = 22, pos: number[] = [], col: number[] = [], idx: number[] = [], C1 = new THREE.Color(0x1f4470), C2 = new THREE.Color(0x7fa9c6), C3 = new THREE.Color(0xeef4f6), q = new THREE.Color();
    for (let i = 0; i <= n; i++) { const t = i / n, w = Math.pow(Math.sin(Math.PI * Math.min(0.985, Math.max(0.01, Math.pow(t, 0.82)))), 0.85), r = 0.185 * w + (t < 0.08 ? 0.018 : 0); for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, d = Math.cos(a); pos.push(Math.sin(a) * r * 0.72, t * 1.24, d * r); q.copy(d > 0.1 ? C2 : C2).lerp(d > 0 ? C1 : C3, Math.min(1, Math.abs(d) * 1.5)); if (d > -0.2 && Math.sin(t * 70) * Math.sin(a * 9) > 0.72) q.multiplyScalar(0.7); col.push(q.r, q.g, q.b); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); const body = g.toNonIndexed(); body.setAttribute('own', new THREE.Float32BufferAttribute(idx.flatMap((i) => [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]]), 3));
    const fin = (p: [number, number][], th = 0.008) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return flat(s, th, 0.004, 1).rotateY(-Math.PI / 2); };
    return both(propMesh([[body, 0xffffff, 0.15, 0.24], [fin([[0, 0.05], [0.2, -0.14], [0.05, -0.02], [-0.05, -0.02], [-0.2, -0.14]]), 0x24507c, 0.1, 0.35], [fin([[0.16, 0.86], [0.31, 0.66], [0.15, 0.62]]), 0x24507c, 0.1, 0.35], [fin([[-0.15, 0.72], [-0.29, 0.5], [-0.14, 0.52]]), 0xd8c04a, 0.1, 0.35], [fin([[0.14, 0.52], [0.24, 0.38], [0.12, 0.4]]), 0xd8c04a, 0.1, 0.35], ...[0.33, 0.26, 0.2].map((y) => [ball(0.014, 0, y, 0.09 - (0.33 - y) * 0.4), 0xe0c84a, 0, 0.4] as Part), ...[-1, 1].flatMap((s) => [[ball(0.026, s * 0.082, 1.03, 0.03, 0.5, 1, 1), 0xf2efe2, 0, 0.1], [ball(0.015, s * 0.093, 1.03, 0.03, 0.5, 1, 1), 0x0c0f18, 0, 0.06]] as Part[]), ...Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, y = 0.25 + ((i * 37) % 10) * 0.08; return [new THREE.IcosahedronGeometry(0.03 + 0.02 * ((i * 13) % 5) / 5, 0).rotateX(i).translate(Math.sin(a) * 0.12, y, Math.cos(a) * 0.16), 0xdff4ff, 0, 0.06] as Part; })], 1.8));
  },
  wok() {
    const R = 0.36, out: [number, number][] = [], inn: [number, number][] = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 1.22; out.push([Math.sin(a) * R + 0.001, (1 - Math.cos(a)) * R]); inn.unshift([Math.sin(a) * R * 0.965 + 0.001, (1 - Math.cos(a)) * R * 0.98 + 0.011]); }
    const top = out[out.length - 1]; const rim: [number, number][] = [[top[0] + 0.012, top[1] + 0.006], [top[0] + 0.012, top[1] + 0.014], [top[0] - 0.004, top[1] + 0.016]]; const w = lathe([...out, ...rim, ...inn], 40).rotateX(-Math.PI / 2);
    return both(propMesh([[w, 0x3c3f4a, 0.9, 0.34], [cyl(0.014, 0.018, 0.1, 0, 14).translate(0, -0.37, -0.235), STEEL, 1, 0.3], [lathe([[0.001, -0.62], [0.02, -0.61], [0.024, -0.54], [0.018, -0.44], [0.021, -0.4], [0.001, -0.395]], 16).translate(0, 0, -0.235), WOOD, 0, 0.42], [tube([[-0.07, 0.335, -0.22], [-0.06, 0.4, -0.225], [0.06, 0.4, -0.225], [0.07, 0.335, -0.22]], 0.011, 18), STEEL, 1, 0.3]]));
  },
  horn() {
    const g = lathe([[0.024, 0], [0.028, 0.06], [0.04, 0.16], [0.07, 0.27], [0.125, 0.36], [0.17, 0.4], [0.176, 0.405], [0.165, 0.4], [0.118, 0.355], [0.06, 0.26], [0.02, 0.1], [0.001, 0.09]], 30).rotateZ(Math.PI / 2).translate(-0.05, 0, 0);
    return both(propMesh([[g, BRASS, 1, 0.2], [new THREE.TorusGeometry(0.172, 0.009, 10, 34).rotateY(Math.PI / 2).translate(-0.452, 0, 0), 0xffe7a6, 1, 0.16], [ball(0.062, 0.02, 0, 0, 1.15, 1, 1), DARK, 0, 0.55], [cyl(0.03, 0.03, 0.03, 0, 18).rotateZ(Math.PI / 2).translate(-0.05, 0, 0), 0xffe7a6, 1, 0.2]]));
  },
  headphones() {
    const band = new THREE.TorusGeometry(0.165, 0.02, 12, 34, Math.PI).translate(0, 0.02, 0), cup = (s: number): Part[] => [[lathe([[0.001, -0.04], [0.06, -0.04], [0.078, -0.02], [0.078, 0.02], [0.06, 0.036], [0.001, 0.036]], 26).rotateZ(Math.PI / 2).translate(s * 0.168, 0, 0), 0x2a2444, 0.2, 0.3], [new THREE.TorusGeometry(0.052, 0.009, 8, 26).rotateY(Math.PI / 2).translate(s * 0.208, 0, 0), 0x5ef2ff, 0, 0.3], [new THREE.TorusGeometry(0.055, 0.022, 10, 26).rotateY(Math.PI / 2).translate(s * 0.13, 0, 0), 0x14121f, 0, 0.8]];
    return propMesh([[band, 0x24203a, 0.3, 0.3], ...cup(1), ...cup(-1)], 1.6);
  },
  bag() {
    return propMesh([[new RoundedBoxGeometry(0.32, 0.3, 0.17, 4, 0.045), 0xff2f8e, 0, 0.62], [new RoundedBoxGeometry(0.335, 0.13, 0.185, 4, 0.05).translate(0, 0.085, 0.004), 0xd01f72, 0, 0.58], [new RoundedBoxGeometry(0.2, 0.1, 0.04, 3, 0.018).translate(0, -0.07, 0.09), 0xd01f72, 0, 0.6], [box(0.3, 0.02, 0.012, 0, -0.005, 0.093), 0xe9edf2, 0.3, 0.25], [box(0.05, 0.05, 0.016, 0, 0.03, 0.1), 0xfff2b0, 0.4, 0.3]], 1.6);
  },
  bowl() {
    return both(propMesh([[lathe([[0.001, 0], [0.055, 0], [0.056, 0.014], [0.085, 0.03], [0.125, 0.07], [0.152, 0.128], [0.146, 0.13], [0.118, 0.076], [0.08, 0.042], [0.001, 0.036]], 32), 0xf4f0e6, 0, 0.16], [new THREE.TorusGeometry(0.149, 0.0065, 10, 36).rotateX(Math.PI / 2).translate(0, 0.128, 0), 0xd8322a, 0, 0.18], [cyl(0.138, 0.138, 0.006, 0.108, 30), 0xb8521c, 0, 0.1], ...Array.from({ length: 12 }, (_, i) => { const a = i * 0.9, r = 0.03 + (i % 4) * 0.022; return [new THREE.TorusGeometry(r, 0.0055, 6, 18, 4).rotateX(Math.PI / 2).rotateY(a).translate(Math.cos(a) * 0.035, 0.113, Math.sin(a) * 0.035), 0xf2d27a, 0, 0.4] as Part; }), [ball(0.03, 0.07, 0.114, 0.03, 1, 0.45, 0.8), 0xfbf6ea, 0, 0.3], [ball(0.014, 0.07, 0.126, 0.03, 1, 0.4, 1), 0xf09a2a, 0, 0.3], [box(0.05, 0.075, 0.003, -0.07, 0.14, -0.06), 0x15301f, 0, 0.6]], 1.4));
  },
  paddles() { return propMesh([[new RoundedBoxGeometry(0.15, 0.045, 0.14, 4, 0.018).translate(0, 0.1, 0), 0xffd23f, 0, 0.3], [box(0.12, 0.006, 0.11, 0, 0.126, 0), 0xc9d0da, 1, 0.22], [new RoundedBoxGeometry(0.05, 0.09, 0.05, 3, 0.02).translate(0, 0.045, 0), DARK, 0, 0.5], [cyl(0.009, 0.009, 0.02, 0, 10).rotateX(Math.PI / 2).translate(0, 0.07, 0.03), 0xff3a2a, 0, 0.3]], 1.6); },
};

/** glowing tubes for the neon sign fitter: a bright core inside a soft shell, both ignore the lights */
export function neonCoil(color: THREE.ColorRepresentation, len = 0.2, r = 0.062): THREE.Group {
  const g = new THREE.Group();
  class Helix extends THREE.Curve<THREE.Vector3> { override getPoint(t: number, o = new THREE.Vector3()) { const a = t * Math.PI * 6; return o.set(Math.cos(a) * r, (t - 0.5) * len, Math.sin(a) * r); } }
  const core = new THREE.Mesh(new THREE.TubeGeometry(new Helix(), 60, 0.0085, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const glow = new THREE.Mesh(new THREE.TubeGeometry(new Helix(), 60, 0.02, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(core, glow); g.userData.glow = glow; return g;
}

let glowTex: THREE.Texture | null = null;
export function softGlow(): THREE.Texture {
  if (glowTex) return glowTex;
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s; const x = cv.getContext('2d')!;
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s); glowTex = new THREE.CanvasTexture(cv); return glowTex;
}
/** gives back the graphics memory of something that was made on the spot. Materials stay, because their programs are shared */
export function free(o: THREE.Object3D) {
  o.removeFromParent(); o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const t = ((m.material as THREE.MeshBasicMaterial).map ?? (m.material as THREE.ShaderMaterial).uniforms?.map?.value) as THREE.CanvasTexture | null | undefined; if (t?.isCanvasTexture) t.dispose(); });
}
export function glowSprite(color: THREE.ColorRepresentation, size: number, opacity = 1): THREE.Sprite {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softGlow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(size); return sp;
}
