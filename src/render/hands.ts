import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The painted hands are too small to sell a punch, so fighters wear modelled ones on top.

function pill(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, shade = 1): THREE.BufferGeometry {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
  const g = new THREE.CapsuleGeometry(r, a.distanceTo(b), 4, 10);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q); const m = a.add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z);
  return tint(g, shade);
}
function tint(g: THREE.BufferGeometry, s: number) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(s);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function lump(x: number, y: number, z: number, sx: number, sy: number, sz: number, shade = 1) {
  const g = new THREE.SphereGeometry(1, 14, 10); g.scale(sx, sy, sz); g.translate(x, y, z); return tint(g, shade);
}

/** Along +y: from the wrist to the knuckles. Palm faces +z (the painter's side), thumb toward +x. Unit = one palm width. */
function fistGeo(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [lump(0, 0.42, 0, 0.47, 0.50, 0.36), pill(0, -0.25, 0, 0, 0.1, 0, 0.27, 0.96)];
  for (let i = 0; i < 4; i++) {
    const x = 0.345 - i * 0.23, k = 0.80 - Math.abs(i - 1.2) * 0.045;
    p.push(pill(x, k, -0.20, x, k + 0.02, 0.16, 0.135));                 // first joint, over the knuckle
    p.push(pill(x, k - 0.03, 0.27, x, k - 0.36, 0.30, 0.118, 0.93));     // tucked finger
  }
  p.push(pill(0.46, 0.25, 0.10, 0.36, 0.60, 0.36, 0.125, 1.02), pill(0.34, 0.62, 0.40, 0.02, 0.60, 0.44, 0.115, 1.02));
  return mergeGeometries(p)!;
}
function openGeo(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [lump(0, 0.45, 0, 0.46, 0.52, 0.22), pill(0, -0.25, 0, 0, 0.1, 0, 0.26, 0.96)];
  for (let i = 0; i < 4; i++) {
    const x = 0.33 - i * 0.22, s = (1.5 - i) * 0.07, l = [0.44, 0.52, 0.48, 0.36][i];
    p.push(pill(x, 0.84, 0, x + s * 0.5, 0.84 + l * 0.55, 0.03, 0.118), pill(x + s * 0.5, 0.84 + l * 0.55, 0.03, x + s, 0.84 + l, 0.12, 0.104, 0.97));
  }
  p.push(pill(0.42, 0.28, 0.06, 0.70, 0.62, 0.18, 0.125), pill(0.70, 0.62, 0.18, 0.76, 0.86, 0.24, 0.105, 0.97));
  return mergeGeometries(p)!;
}
let F: THREE.BufferGeometry | null = null, O: THREE.BufferGeometry | null = null;
export const fist = () => (F ??= fistGeo());
export const palm = () => (O ??= openGeo());
