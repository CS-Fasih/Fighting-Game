import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ink, paint as lit } from './shade';

// Work tools, modelled in code. Long tools point along +y, with the grip at the origin.

type Part = [THREE.BufferGeometry, THREE.ColorRepresentation];
const c = new THREE.Color();
function paint(parts: Part[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(([g0, col]) => {
    const g = g0.index ? g0.toNonIndexed() : g0; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  }))!;
}
const cyl = (r1: number, r2: number, h: number, y: number, seg = 12) => new THREE.CylinderGeometry(r1, r2, h, seg).translate(0, y, 0);
const box = (x: number, y: number, z: number, px = 0, py = 0, pz = 0) => new THREE.BoxGeometry(x, y, z).translate(px, py, pz);
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z);

export function propMesh(parts: Part[], line = 1.5): THREE.Group {
  const g = paint(parts), grp = new THREE.Group();
  const m = new THREE.Mesh(g, lit({ vertexColors: true, rough: 0.55 })), l = new THREE.Mesh(g, ink(line));
  m.frustumCulled = l.frustumCulled = false; m.castShadow = true; grp.add(m, l); return grp;
}

export const PROPS: Record<string, () => THREE.Group> = {
  mop() {
    const p: Part[] = [[cyl(0.017, 0.017, 1.45, 0.38), 0xd9a441], [cyl(0.05, 0.05, 0.05, 1.1), 0x2f86ff], [cyl(0.07, 0.05, 0.05, 1.14), 0x1c4fb0]];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, r = 0.045 + (i % 3) * 0.012; const g = new THREE.CapsuleGeometry(0.02, 0.2, 3, 6); g.rotateX(0.35 + (i % 4) * 0.12); g.rotateY(a); g.translate(Math.sin(a) * r, 1.27, Math.cos(a) * r); p.push([g, i % 2 ? 0xf2f0e6 : 0xd8dce8]); }
    return propMesh(p);
  },
  shovel() {
    const blade = new THREE.Shape(); blade.moveTo(-0.1, 0); blade.lineTo(0.1, 0); blade.lineTo(0.115, 0.2); blade.quadraticCurveTo(0.09, 0.32, 0, 0.37); blade.quadraticCurveTo(-0.09, 0.32, -0.115, 0.2); blade.closePath();
    const b = new THREE.ExtrudeGeometry(blade, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }).translate(0, 0.98, -0.01);
    return propMesh([[cyl(0.02, 0.02, 1.35, 0.32), 0x7a4b2a], [new THREE.TorusGeometry(0.06, 0.016, 8, 14).translate(0, -0.4, 0), 0x2b2b38], [cyl(0.028, 0.034, 0.12, 0.96), 0x5b6272], [b, 0x9aa7bd]]);
  },
  clockhand() {
    const s = new THREE.Shape(); s.moveTo(-0.03, 0.05); s.lineTo(-0.02, 0.9); s.lineTo(-0.07, 1.0); s.lineTo(0, 1.45); s.lineTo(0.07, 1.0); s.lineTo(0.02, 0.9); s.lineTo(0.03, 0.05); s.closePath();
    const b = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }).translate(0, 0, -0.01);
    return propMesh([[b, 0xffd75e], [new THREE.TorusGeometry(0.09, 0.022, 8, 20).translate(0, -0.04, 0), 0xffe9a0], [ball(0.035, 0, -0.04), 0x23306e], [cyl(0.02, 0.014, 0.2, -0.2), 0xc79a2a]]);
  },
  key() {
    return propMesh([[cyl(0.035, 0.035, 1.15, 0.5), 0xf2c230], [new THREE.TorusGeometry(0.15, 0.04, 10, 22).translate(0, -0.2, 0), 0xffdc6b], [box(0.17, 0.07, 0.05, 0.1, 0.98), 0xe0a21b], [box(0.13, 0.07, 0.05, 0.08, 0.82), 0xe0a21b], [box(0.19, 0.06, 0.05, 0.11, 1.08), 0xffdc6b], [cyl(0.055, 0.055, 0.05, 0.02), 0xc98a10]]);
  },
  tuna() {
    const body = new THREE.SphereGeometry(1, 22, 14).scale(0.16, 0.62, 0.2).translate(0, 0.62, 0);
    const tail = new THREE.ConeGeometry(0.2, 0.26, 4).scale(0.3, 1, 1).translate(0, -0.06, 0);
    const fin = new THREE.ConeGeometry(0.09, 0.26, 4).scale(0.3, 1, 1).rotateX(1.1).translate(0, 0.72, 0.22);
    return propMesh([[body, 0x5fa9d6], [new THREE.SphereGeometry(1, 18, 12).scale(0.135, 0.56, 0.16).translate(0.045, 0.6, 0.02), 0xdff4ff], [tail, 0x2f6fa3], [fin, 0x2f6fa3], [ball(0.03, 0.1, 1.02, 0.07), 0x10131f], [ball(0.05, 0.02, 1.2, 0.06), 0xffffff], [box(0.09, 0.09, 0.09, -0.12, 0.5, 0.1), 0xe9fbff], [box(0.07, 0.1, 0.08, 0.12, 0.3, -0.08), 0xe9fbff]], 2.6);
  },
  wok() {
    const pts: THREE.Vector2[] = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * 1.25; pts.push(new THREE.Vector2(Math.sin(a) * 0.36, (1 - Math.cos(a)) * 0.36)); }
    const w = new THREE.LatheGeometry(pts, 26).rotateX(-Math.PI / 2);
    const inner = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q.x * 0.96, q.y + 0.012)), 26).rotateX(-Math.PI / 2);
    const g = propMesh([[w, 0x3a3d4b], [inner, 0x595e70], [box(0.05, 0.3, 0.035, 0, -0.47, -0.22), 0x8a5a30]]); g.children.forEach((m) => { const mt = (m as THREE.Mesh).material as THREE.Material; if (mt instanceof THREE.MeshStandardMaterial) mt.side = THREE.DoubleSide; }); return g;
  },
  horn() {
    const g = new THREE.CylinderGeometry(0.03, 0.15, 0.34, 18).rotateZ(Math.PI / 2).translate(-0.28, 0, 0);
    return propMesh([[g, 0xf2c230], [new THREE.TorusGeometry(0.15, 0.018, 8, 20).rotateY(Math.PI / 2).translate(-0.45, 0, 0), 0xffe79a], [ball(0.07, -0.02), 0x23242f]]);
  },
  headphones() {
    const band = new THREE.TorusGeometry(0.165, 0.02, 8, 24, Math.PI).translate(0, 0.02, 0);
    return propMesh([[band, 0x24203a], [cyl(0.075, 0.075, 0.07, 0, 18).rotateZ(Math.PI / 2).translate(0.165, 0, 0), 0x5ef2ff], [cyl(0.075, 0.075, 0.07, 0, 18).rotateZ(Math.PI / 2).translate(-0.165, 0, 0), 0x5ef2ff], [cyl(0.058, 0.058, 0.08, 0, 18).rotateZ(Math.PI / 2).translate(0.17, 0, 0), 0x24203a], [cyl(0.058, 0.058, 0.08, 0, 18).rotateZ(Math.PI / 2).translate(-0.17, 0, 0), 0x24203a]], 1.8);
  },
  bag() {
    return propMesh([[new THREE.BoxGeometry(0.3, 0.26, 0.15, 1, 1, 1), 0xff2f8e], [box(0.32, 0.1, 0.17, 0, 0.09, 0), 0xc41a68], [box(0.05, 0.06, 0.02, 0, 0.02, 0.09), 0xfff2b0]], 2);
  },
  bowl() {
    const pts: THREE.Vector2[] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * 1.35; pts.push(new THREE.Vector2(0.03 + Math.sin(a) * 0.13, (1 - Math.cos(a)) * 0.14)); }
    return propMesh([[new THREE.LatheGeometry(pts, 20), 0xf4f0e6], [cyl(0.145, 0.145, 0.012, 0.11, 20), 0xd9682a], [new THREE.TorusGeometry(0.15, 0.012, 8, 22).rotateX(Math.PI / 2).translate(0, 0.115, 0), 0xe5322d]]);
  },
  paddles() { return propMesh([[box(0.13, 0.05, 0.13, 0, 0.1, 0), 0xffd23f], [cyl(0.03, 0.03, 0.09, 0.05), 0x2b2b38]], 1.8); },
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
export function glowSprite(color: THREE.ColorRepresentation, size: number, opacity = 1): THREE.Sprite {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softGlow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(size); return sp;
}
