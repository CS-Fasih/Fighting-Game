import * as THREE from 'three';
import { loadModel } from './actor';
import { breathe } from './assets';
import { FANS } from './models';
import { BASE, clonePose, setPose, type Pose } from './pose';
import { Rig } from './rigging';
import { Body } from './skeleton';
import { solve } from './solve';

// The people around the ring. Each kind of spectator is one small 3D model; its movements are worked out once
// and stored in a texture, so the graphics chip can move a whole crowd without help.

/** x, y, z, turn, which person, light at that spot */
export type Spot = [number, number, number, number, number, number?, number?, number?];
const N = 12, LOOPS = 4, W = 2048;

/** loop 0 waits, 1 throws both arms up, 2 claps, 3 pumps a fist; t runs from 0 to 1 */
function act(loop: number, t: number, o: Pose): Pose {
  const a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), s2 = Math.sin(a * 2), up = Math.max(0, s2);
  const stand = { hw: 0, cw: 0, nw: 0, hl: 0, cl: 1, nl: 4, ht: 0, ct: 0, nt: 0, ax: 0.17, az: 0.05, bx: -0.17, bz: 0, ak: 12, bk: -12, hy: 0.985, lx: 0.14, ly: -0.95, lz: 0.12, le: 30, rx: -0.14, ry: -0.95, rz: 0.12, re: 30 };
  if (loop === 0) return setPose(o, BASE, { ...stand, hx: 0.03 * s, hw: 5 * s, cw: 8 * s, nw: 14 * c, hy: 0.975 + 0.006 * s2, lx: 0.16 + 0.02 * s, rx: -0.16 + 0.02 * s, lz: 0.14 + 0.03 * c, rz: 0.14 - 0.03 * c });
  if (loop === 1) return setPose(o, BASE, { ...stand, hy: 0.9 + 0.09 * up, lift: 0.07 * up, cw: 7 * s, nl: -8, lx: 0.26 + 0.06 * s, ly: 0.82 + 0.13 * s2, lz: 0.14, le: 60, rx: -0.26 + 0.06 * s, ry: 0.82 + 0.13 * s2, rz: 0.14, re: 60 });
  if (loop === 2) { const k = Math.abs(Math.sin(a * 2)); return setPose(o, BASE, { ...stand, hy: 0.965 + 0.012 * s2, cl: 6, cw: 4 * s, nw: 6 * s, lx: -0.2 + 0.2 * k, ly: -0.02, lz: 0.56, le: 70, rx: 0.2 - 0.2 * k, ry: -0.02, rz: 0.56, re: 70 }); }
  return setPose(o, BASE, { ...stand, hy: 0.93 + 0.04 * up, lift: 0.03 * up, cw: -12 + 6 * s, nw: -4, nl: -4, lx: 0.3, ly: -0.42, lz: 0.36, le: 60, rx: -0.12, ry: 0.72 + 0.24 * s2, rz: 0.26, re: 50 });
}

interface Baked { geo: THREE.BufferGeometry; pos: THREE.DataTexture; nor: THREE.DataTexture; map: THREE.Texture; rows: number; height: number }
const cache = new Map<string, Promise<Baked>>();
function bake(id: string): Promise<Baked> {
  let p = cache.get(id); if (p) return p;
  p = (async () => {
    const m = await loadModel(id); m.bundle.holds++; const g = m.geo[0], P = g.attributes.position.array as Float32Array, R = g.attributes.normal, J = g.attributes.skinIndex, K = g.attributes.skinWeight, n = P.length / 3, rows = Math.ceil(n / W), H = rows * N * LOOPS;
    const pos = new Uint16Array(W * H * 4), nor = new Uint8Array(W * H * 4), rig = new Rig(m.meta), body = new Body(), pose = clonePose(BASE), q = new THREE.Matrix4(), M = new Float32Array(16 * rig.bones.length), toH = THREE.DataUtils.toHalfFloat;
    for (let l = 0; l < LOOPS; l++) for (let f = 0; f < N; f++) {
      await breathe();
      solve(act(l, f / N, pose), body); body.fist[0] = body.fist[1] = l === 1 || l === 3 ? 1 : 0.2; rig.apply(body, 1); rig.root.updateMatrixWorld(true); rig.bones.forEach((b, i) => q.multiplyMatrices(b.matrixWorld, rig.skeleton.boneInverses[i]).toArray(M, i * 16));
      const base = (l * N + f) * rows * W;
      for (let i = 0; i < n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = R.getX(i), b = R.getY(i), c = R.getZ(i); let X = 0, Y = 0, Z = 0, A = 0, B = 0, C = 0;
        for (let k = 0; k < 4; k++) { const w = K.getComponent(i, k); if (w < 0.004) continue; const o = J.getComponent(i, k) * 16; X += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]); Y += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]); Z += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]); A += w * (M[o] * a + M[o + 4] * b + M[o + 8] * c); B += w * (M[o + 1] * a + M[o + 5] * b + M[o + 9] * c); C += w * (M[o + 2] * a + M[o + 6] * b + M[o + 10] * c); }
        const o = (base + i) * 4; pos[o] = toH(X); pos[o + 1] = toH(Y); pos[o + 2] = toH(Z); nor[o] = A * 127 + 128; nor[o + 1] = B * 127 + 128; nor[o + 2] = C * 127 + 128;
      }
    }
    const tp = new THREE.DataTexture(pos, W, H, THREE.RGBAFormat, THREE.HalfFloatType), tn = new THREE.DataTexture(nor, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); for (const t of [tp, tn]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
    return { geo: g, pos: tp, nor: tn, map: m.maps[0].color, rows, height: m.meta.height };
  })(); cache.set(id, p); p.catch(() => cache.delete(id)); return p;
}

const VS = /* glsl */`
attribute vec4 iPos, iWho; attribute vec3 iLight; uniform sampler2D tPos, tNor; uniform float t, ex; uniform int rows; varying vec2 u; varying vec3 vn, vl; varying float vh;
ivec2 at( int loop, int f ){ int k = gl_VertexID; return ivec2( k % ${W}, ( loop * ${N} + f ) * rows + k / ${W} ); }
vec3 spot( int loop, float p, out vec3 n ){ float f = fract( p ) * ${N}.; int a = int( f ), b = ( a + 1 ) % ${N}; n = texelFetch( tNor, at( loop, a ), 0 ).xyz * 2. - 1.; return mix( texelFetch( tPos, at( loop, a ), 0 ).xyz, texelFetch( tPos, at( loop, b ), 0 ).xyz, fract( f ) ); }
void main(){
  vec3 n0, n1; float mood = ex + .12 * sin( t * .5 + iWho.y * 40. ), k = smoothstep( iWho.x, iWho.x + .3, mood ); int loop = 1 + int( iWho.z );
  vec3 p = spot( 0, t * .3 * ( .8 + .4 * iWho.y ) + iWho.y * 7., n0 ), q = spot( loop, t * ( loop == 2 ? .95 : .78 ) * ( .85 + .3 * iWho.w ) + iWho.w * 5., n1 ); p = mix( p, q, k ); vec3 n = normalize( mix( n0, n1, k ) );
  float s = sin( iPos.w ), c = cos( iPos.w ), z = .94 + .12 * iWho.w; mat3 r = mat3( c, 0., -s, 0., 1., 0., s, 0., c ); vh = p.y; vn = r * n; vl = iLight; u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( r * p * z + iPos.xyz, 1. );
}`;
const FS = /* glsl */`
uniform sampler2D map; uniform float dd; varying vec2 u; varying vec3 vn, vl; varying float vh;
void main(){ vec3 n = normalize( vn ); float a = .34 + .3 * n.y + .5 * max( 0., n.z * .8 + n.y * .35 ) + .12 * abs( n.x ); a *= .55 + .45 * smoothstep( 0., 1.1, vh ); gl_FragColor = vec4( texture2D( map, u ).rgb * vl * a * dd, 1. );
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export class Crowd {
  readonly group = new THREE.Group(); private ex = { value: 0 };
  /** excite: how wild the fight is right now */
  update(excite: number, dt: number) { const g = Math.min(1.15, excite); this.ex.value += (g - this.ex.value) * Math.min(1, dt * (g > this.ex.value ? 7 : 1.4)); }
  private kinds: { g: THREE.InstancedBufferGeometry; at: number[]; m: THREE.Mesh }[] = []; private shade!: THREE.InstancedMesh;
  /** weak phones draw a part of the audience only */
  thin(part: number) { const n = Math.ceil(this.shade.instanceMatrix.count * part); this.shade.count = n; for (const k of this.kinds) { k.g.instanceCount = k.at.filter((i) => i < n).length; k.m.visible = k.g.instanceCount > 0; } }
  static async load(all: Spot[], seed: number, time: { value: number }, dim: { value: number }, tone: THREE.Color): Promise<Crowd | null> {
    if (!all.length || !FANS.length) return null; const spots = all.map((s, i) => ({ s, k: (Math.sin(i * 78.233 + 4) * 43758.5453) % 1 })).sort((a, b) => a.k - b.k).map((q) => q.s); // mixed, so that a thinner audience has no gaps
    const at: number[][] = [], c = new Crowd(), kinds = Math.min(FANS.length, 7), use = Array.from({ length: kinds }, (_, i) => FANS[(seed * 3 + i) % FANS.length]), lots: Spot[][] = use.map(() => []); spots.forEach((s, i) => { const k = (i * 5 + (s[4] >> 3)) % kinds; lots[k].push(s); (at[k] ??= []).push(i); });
    const rnd = (a: number) => { const x = Math.sin(a * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
    const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, color: 0x000000, opacity: 0.6 }), spots.length), mt = new THREE.Matrix4(); spots.forEach((s, i) => sh.setMatrixAt(i, mt.makeTranslation(s[0], s[1] + 0.012, s[2]))); sh.frustumCulled = false; sh.renderOrder = 1; c.group.add(sh); c.shade = sh;
    await Promise.all(use.map(async (id, k) => {
      const list = lots[k]; if (!list.length) return; const b = await bake(id), g = new THREE.InstancedBufferGeometry(); g.index = b.geo.index; g.setAttribute('position', b.geo.attributes.position); g.setAttribute('uv', b.geo.attributes.uv); g.instanceCount = list.length;
      const ip = new Float32Array(list.length * 4), iw = new Float32Array(list.length * 4), il = new Float32Array(list.length * 3);
      list.forEach((s, i) => { const q = s[4] + i * 17.3 + k * 91; ip.set([s[0], s[1], s[2], (s[3] * Math.PI) / 180], i * 4); iw.set([0.12 + 0.75 * rnd(q), rnd(q + 1), Math.floor(rnd(q + 2) * 2.999), rnd(q + 3)], i * 4); il.set(s[5] !== undefined ? [s[5]!, s[6]!, s[7]!] : [tone.r, tone.g, tone.b], i * 3); });
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 4)); g.setAttribute('iWho', new THREE.InstancedBufferAttribute(iw, 4)); g.setAttribute('iLight', new THREE.InstancedBufferAttribute(il, 3));
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { tPos: { value: b.pos }, tNor: { value: b.nor }, map: { value: b.map }, rows: { value: b.rows }, t: time, ex: c.ex, dd: dim } })); m.frustumCulled = false; c.group.add(m); c.kinds.push({ g, at: at[k], m });
    })); return c;
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
let bt: THREE.Texture | null = null;
function blob() { if (bt) return bt; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.55, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); bt = new THREE.CanvasTexture(c); return bt; }
