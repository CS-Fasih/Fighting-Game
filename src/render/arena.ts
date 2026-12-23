import * as THREE from 'three';
import { loadTexture } from './assets';

// Reads an arena that was modelled and lit in Blender (see tools/arenas) and turns it into meshes.

export interface ArenaFile {
  id: string; lightScale: number;
  mats: Record<string, { file: string; emit: number; alpha: number; double: boolean; w: number; h: number }>;
  groups: ({ name: string; kind: string; pivot: [number, number, number]; [k: string]: unknown } | null)[];
  meshes: { mat: string; group: number; pos: [number, number]; uv: [number, number]; uv2: [number, number]; index: [number, number] }[];
  glows: [number, number, number, string, number, number, number][]; cones: [number, number, number, string, number, number, number][]; crowd: import('./crowd').Spot[];
  sky: { top: string; mid: string; low: string; stars?: number; moon?: [number, number, number, number]; sun?: [number, number, number]; clouds?: number } | null; fog: { color: string; near: number; far: number } | null;
  floor: { mat?: string; wet?: number; normal?: string; size?: number; tiles?: number }; extra: { steam?: [number, number, number][]; [k: string]: unknown };
}
export interface Mover { node: THREE.Object3D; base: THREE.Vector3; a: Record<string, any> }
export interface Built { group: THREE.Group; mats: { m: THREE.MeshBasicMaterial; k: number }[]; floors: THREE.Mesh[]; movers: Mover[]; file: ArenaFile; textures: THREE.Texture[] }

export async function loadArena(id: string, base = import.meta.env.BASE_URL): Promise<Built> {
  const dir = `${base}assets/arenas/${id}/`; const [file, buf] = await Promise.all([fetch(dir + 'arena.json').then((r) => { if (!r.ok) throw new Error('no arena ' + id); return r.json() as Promise<ArenaFile>; }), fetch(dir + 'mesh.bin').then((r) => r.arrayBuffer())]);
  const group = new THREE.Group(), mats: Built['mats'] = [], floors: THREE.Mesh[] = [], movers: Mover[] = []; const lm = await loadTexture(dir + 'light.webp', { channel: 1, mips: false });
  const tex = new Map<string, THREE.Texture>(); await Promise.all([...new Set(Object.values(file.mats).map((m) => m.file))].map(async (f) => { tex.set(f, await loadTexture(`${base}assets/surfaces/${f}`, { wrap: true })); }));
  const nodes = file.groups.map((g) => { if (!g) return group; const n = new THREE.Group(); n.position.set(...g.pivot); group.add(n); movers.push({ node: n, base: n.position.clone(), a: g }); return n; });
  const made = new Map<string, THREE.MeshBasicMaterial>();
  for (const m of file.meshes) {
    const d = file.mats[m.mat]; let mat = made.get(m.mat); if (!mat) { mat = new THREE.MeshBasicMaterial({ map: tex.get(d.file)!, side: d.double ? THREE.DoubleSide : THREE.FrontSide, transparent: d.alpha === 2, alphaTest: d.alpha === 1 ? 0.5 : 0 }); const k = d.emit || 1; if (!d.emit) { mat.lightMap = lm; mat.lightMapIntensity = file.lightScale * Math.PI; } mat.color.setScalar(k); made.set(m.mat, mat); mats.push({ m: mat, k }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, m.pos[0], m.pos[1]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, m.uv[0], m.uv[1]), 2)); if (!d.emit) g.setAttribute('uv1', new THREE.BufferAttribute(new Uint16Array(buf, m.uv2[0], m.uv2[1]), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.index[0], m.index[1]), 1)); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mat); const gr = file.groups[m.group]; if (gr) { g.translate(-gr.pivot[0], -gr.pivot[1], -gr.pivot[2]); g.computeBoundingSphere(); } nodes[m.group].add(o); if (m.mat === file.floor.mat && !gr) floors.push(o);
  }
  return { group, mats, floors, movers, file, textures: [lm, ...tex.values()] };
}

/** everything that moves by itself: fans, swinging signs, gears, passing trains */
export function moveAll(ms: Mover[], t: number, dt: number, beat: number, excite: number, sway = 0) {
  for (const { node: n, base: b, a } of ms) switch (a.kind) {
    case 'spin': n.rotation[(a.axis as 'x' | 'y' | 'z') ?? 'z'] += dt * a.speed; break;
    case 'swing': n.rotation[(a.axis as 'x' | 'y' | 'z') ?? 'z'] = Math.sin(t * a.speed + (a.phase ?? 0)) * a.amp + sway * Math.sin(t * 7.5 + (a.phase ?? 0) * 1.7 + b.x) * 0.16; break;
    case 'bob': n.position.y = b.y + Math.sin(t * a.speed + (a.phase ?? 0)) * a.amp; if (a.turn) n.rotation.y = Math.sin(t * a.speed * 0.6 + (a.phase ?? 0)) * a.turn; break;
    case 'pass': { const p = (t + (a.phase ?? 0)) % a.every, u = p / a.time; n.visible = u < 1; n.position.x = b.x + a.from + (a.to - a.from) * u; break; }
    case 'belt': { const L = a.length as number; n.position.x = b.x + ((t * a.speed + (a.phase ?? 0)) % L) - (a.speed < 0 ? 0 : 0); break; }
    case 'tick': { const s = Math.floor(t * (a.rate ?? 1)), f = Math.min(1, (t * (a.rate ?? 1) - s) * 6); n.rotation.z = -(s - 1 + f * f * (3 - 2 * f)) * a.step; break; }
    case 'pulse': n.scale.setScalar(1 + (a.amp ?? 0.05) * Math.pow(1 - (beat % 1), 3) * (1 + excite)); break;
    case 'door': { const o = Math.min(1, Math.max(0, Math.sin(t * (a.speed ?? 6.283 / (a.every ?? 8)) + (a.phase ?? 0)) * 1.7 + 0.35)); n.rotation.y = o * (a.open ?? 1); break; }
  }
}

// ---------------------------------------------------------------------------------------------- wet floor
/** a floor that mirrors the street: lamps smear in the wet, sharper in the puddles */
export class Mirror {
  readonly target: THREE.WebGLRenderTarget; private cam = new THREE.PerspectiveCamera(); private mat = { value: new THREE.Matrix4() }; private tex: { value: THREE.Texture | null }; readonly on = { value: 0 };
  constructor(private floors: THREE.Mesh[], wet: number, normal: THREE.Texture | null, size: number) {
    this.target = new THREE.WebGLRenderTarget(512, 256, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.tex = { value: this.target.texture };
    for (const f of floors) { const m = (f.material as THREE.MeshBasicMaterial).clone(); f.material = m; m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uRef: this.tex, uRefMat: this.mat, uRefOn: this.on, uWet: { value: wet }, uNor: { value: normal }, uNs: { value: 1 / size } });
      s.vertexShader = 'uniform mat4 uRefMat; varying vec4 vRef; varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vRef = uRefMat * vec4( vW, 1. );');
      s.fragmentShader = /* glsl */`uniform sampler2D uRef, uNor; uniform float uRefOn, uWet, uNs; varying vec4 vRef; varying vec3 vW;
float h2( vec2 p ){ return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }
float n2( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
` + s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`{
  float pud = smoothstep( .46, .62, n2( vW.xz * .55 ) * .65 + n2( vW.xz * 1.7 + 7. ) * .35 ) * uWet; vec2 nr = ${normal ? 'texture2D( uNor, vW.xz * vec2( 1., -1. ) * uNs ).xy * 2. - 1.' : 'vec2( 0. )'}; nr *= 1. - pud * .9;
  vec3 V = normalize( cameraPosition - vW ); float fr = pow( 1. - max( V.y, 0. ), 3.2 ); vec2 q = vRef.xy / vRef.w + nr * .022; float lod = mix( 3.4, 1.2, pud );
  vec3 r = vec3( 0. ); if ( uRefOn > 0. ) r = textureLod( uRef, q, lod ).rgb * .6 + textureLod( uRef, q + vec2( 0., .012 ), lod + 1. ).rgb * .4; r *= 1. + 1.7 * pow( min( 1., max( r.r, max( r.g, r.b ) ) ), 3. ); float k = uRefOn * uWet * mix( .16, .5, pud ) * ( .25 + 1.6 * fr );
  outgoingLight = outgoingLight * ( 1. - .38 * pud * uWet ) + r * k;
}
#include <opaque_fragment>`);
    }; m.customProgramCacheKey = () => 'wet' + (normal ? 1 : 0); }
  }
  size(h: number, aspect: number) { this.target.setSize(Math.max(2, Math.round(h * aspect)), Math.max(2, h)); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) {
    const c = this.cam; c.copy(cam, false); cam.updateMatrixWorld(); P.setFromMatrixPosition(cam.matrixWorld); L.set(0, 0, -1).applyQuaternion(cam.quaternion).add(P); c.position.set(P.x, -P.y, P.z); c.up.set(cam.up.x, cam.up.y, cam.up.z); c.lookAt(L.x, -L.y, L.z); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld();
    this.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const vis = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); this.floors.forEach((f) => (f.visible = false)); const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, tm = r.toneMapping; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.target); r.clear(); r.render(scene, c); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; r.toneMapping = tm; this.floors.forEach((f) => (f.visible = true)); hide.forEach((o, i) => (o.visible = vis[i])); this.on.value = 1;
  }
  dispose() { this.target.dispose(); }
}
const P = new THREE.Vector3(), L = new THREE.Vector3();

// ---------------------------------------------------------------------------------------------- air and light
const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
/** halos around lamps and signs: one draw call for all of them */
export function halos(list: ArenaFile['glows'], time: { value: number }, dim: { value: number }): THREE.Mesh {
  const g = QUAD(), n = list.length, p = new Float32Array(n * 4), c = new Float32Array(n * 4), k = new THREE.Color(); list.forEach((e, i) => { p.set([e[0], e[1], e[2], e[4]], i * 4); k.set(e[3]); c.set([k.r * e[6], k.g * e[6], k.b * e[6], e[5]], i * 4); }); g.setAttribute('ip', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, d: dim }, vertexShader: 'attribute vec4 ip, ic; uniform float t; varying vec2 u; varying vec3 c; void main(){ u = position.xy; float f = ic.a < .5 ? 1. : ic.a < 1.5 ? .86 + .14 * sin( t * 3. + ip.x * 5. ) : step( .12, fract( sin( floor( t * 11. ) * 12.98 + ip.x ) * 43758.5 ) ) * ( .7 + .3 * sin( t * 31. ) ); c = ic.rgb * f; vec4 v = viewMatrix * vec4( ip.xyz, 1. ); v.xyz += normalize( -v.xyz ) * .25; v.xy += position.xy * ip.w * 1.6; gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform float d; varying vec2 u; varying vec3 c; void main(){ float r = length( u ) * 2.; float a = max( 0., 1. - r ); gl_FragColor = vec4( c * ( a * a * .42 + pow( a, 6. ) * .5 ) * d, 1. ); }' })); m.frustumCulled = false; m.renderOrder = 6; return m;
}
/** visible beams under lamps */
export function beams(list: ArenaFile['cones'], dim: { value: number }): THREE.Group {
  const g = new THREE.Group(); for (const [x, y, z, col, h, r, k] of list) { const c = new THREE.CylinderGeometry(r * 0.08, r, h, 24, 1, true).translate(0, -h / 2, 0); const m = new THREE.Mesh(c, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col).multiplyScalar(k) }, h: { value: h }, d: dim }, vertexShader: 'varying float y; varying vec3 n, v; void main(){ y = position.y; n = normalize( normalMatrix * normal ); vec4 p = modelViewMatrix * vec4( position, 1. ); v = normalize( -p.xyz ); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; uniform float h, d; varying float y; varying vec3 n, v; void main(){ float f = pow( abs( dot( normalize( n ), v ) ), 1.6 ); gl_FragColor = vec4( c * f * pow( 1. + y / h, 1.5 ) * d, 1. ); }' })); m.position.set(x, y, z); m.renderOrder = 5; g.add(m); } return g;
}
export type AirKind = 'rain' | 'petals' | 'steam' | 'dust' | 'embers' | 'mist' | 'confetti' | 'snow';
/** things that drift through the air; all motion happens on the graphics chip */
export function air(kind: AirKind, color: THREE.ColorRepresentation, time: { value: number }): THREE.Mesh {
  const N = { rain: 900, petals: 130, steam: 0, dust: 170, embers: 150, mist: 26, confetti: 170, snow: 300 }[kind], g = QUAD(), s = new Float32Array(N * 4); for (let i = 0; i < N; i++) s.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N; const id = ['rain', 'petals', 'steam', 'dust', 'embers', 'mist', 'confetti', 'snow'].indexOf(kind);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: kind === 'petals' || kind === 'confetti' ? THREE.NormalBlending : THREE.AdditiveBlending, defines: { K: id }, uniforms: { t: time, c: { value: new THREE.Color(color) } }, vertexShader: /* glsl */`attribute vec4 s; uniform float t; varying vec2 u; varying float a; varying vec4 vs;
mat2 r2( float a ){ float c = cos( a ), s = sin( a ); return mat2( c, -s, s, c ); }
void main(){ u = position.xy; vs = s; vec3 p; vec2 q = position.xy; a = 1.; vec4 v;
#if K == 0
  p = vec3( ( s.x - .5 ) * 26., 7. - fract( s.y + t * ( 1.5 + s.w * .5 ) ) * 8., -9. + s.z * 14. ); v = viewMatrix * vec4( p, 1. ); v.xy += vec2( q.x * .012 + q.y * .03, q.y * ( .55 + s.w * .4 ) ); a = .5;
#elif K == 1 || K == 6
  float f = fract( s.y + t * ( .05 + .05 * s.w ) ); p = vec3( ( s.x - .5 ) * 18. + sin( t * .7 + s.z * 20. ) * .8 + f * 1.5, 5.5 * ( 1. - f ), -5.4 + s.z * 6.7 ); vec3 o = vec3( q * ( .07 + .045 * s.w ) * ( p.z > .3 ? .6 : 1. ), 0. ); o.yz = r2( t * ( 1. + s.w * 3. ) + s.x * 9. ) * o.yz; o.xy = r2( t * ( .6 + s.z * 2. ) ) * o.xy; v = viewMatrix * vec4( p + o, 1. );
#elif K == 5
  p = vec3( mod( s.x * 30. + t * ( .15 + .2 * s.w ), 30. ) - 15., .25 + s.y * .7, -8. + s.z * 9. ); v = viewMatrix * vec4( p, 1. ); v.xy += q * vec2( 6.5, 1.9 ) * ( .7 + .6 * s.w ); a = .1 * smoothstep( 15., 10., abs( p.x ) );
#else
  float f = fract( s.y + t * ( K == 4 ? .09 + .08 * s.w : K == 7 ? -.06 - .05 * s.w : .012 + .012 * s.w ) ); p = vec3( ( s.x - .5 ) * 17. + sin( t * .5 + s.z * 30. ) * .5, .1 + 5. * f, -6. + s.z * 9.5 ); v = viewMatrix * vec4( p, 1. ); v.xy += q * ( K == 4 ? .035 + .03 * s.w : K == 7 ? .05 + .04 * s.w : .022 + .03 * s.w ); a = sin( f * 3.14159 ) * ( K == 4 ? 1. : .55 + .45 * sin( t * 1.3 + s.x * 40. ) );
#endif
  gl_Position = projectionMatrix * v; }`, fragmentShader: /* glsl */`uniform vec3 c; varying vec2 u; varying float a; varying vec4 vs; void main(){ float r = length( u ) * 2.;
#if K == 0
  gl_FragColor = vec4( c * a * ( 1. - abs( u.y ) * 2. ) * .5, 1. );
#elif K == 1
  if ( r > 1. - .45 * abs( u.x ) * 2. ) discard; gl_FragColor = vec4( c * ( .55 + .6 * vs.w ) * ( .8 + .4 * u.y ), 1. );
#elif K == 6
  vec3 h = .55 + .45 * cos( 6.283 * ( vs.x + vec3( 0., .33, .67 ) ) ); gl_FragColor = vec4( h, 1. );
#elif K == 5
  gl_FragColor = vec4( c * a * pow( max( 0., 1. - r ), 1.5 ), 1. );
#else
  gl_FragColor = vec4( c * a * pow( max( 0., 1. - r ), 1.6 ), 1. );
#endif
}` })); m.frustumCulled = false; m.renderOrder = 7; return m;
}
/** steam columns over pots and vents */
export function steam(at: [number, number, number][], time: { value: number }, color: THREE.ColorRepresentation = 0xffffff): THREE.Mesh {
  const per = 9, g = QUAD(), n = at.length * per, s = new Float32Array(n * 4), o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { s.set([Math.random(), i / per % 1, Math.random(), Math.random()], i * 4); o.set(at[Math.floor(i / per)], i * 3); } g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, c: { value: new THREE.Color(color) } }, vertexShader: 'attribute vec4 s; attribute vec3 o; uniform float t; varying vec2 u; varying float a; void main(){ float f = fract( s.y + t * .22 ); vec3 p = o + vec3( sin( t * .9 + s.x * 9. ) * .12 * f + .15 * f * f, f * 1.5, 0. ); vec4 v = viewMatrix * vec4( p, 1. ); float r = s.z * 6.28 + t * .3, z = .22 + f * .75; v.xy += mat2( cos( r ), -sin( r ), sin( r ), cos( r ) ) * position.xy * z; u = position.xy; a = smoothstep( 0., .15, f ) * ( 1. - f ) * .24; gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform vec3 c; varying vec2 u; varying float a; void main(){ float r = length( u ) * 2.; gl_FragColor = vec4( c, a * pow( max( 0., 1. - r ), 1.3 ) ); }' })); m.frustumCulled = false; m.renderOrder = 4; return m;
}
/** night or morning sky with stars and an optional moon */
export function sky(d: NonNullable<ArenaFile['sky']>, time: { value: number }, dim: { value: number }): THREE.Mesh {
  const mo = d.moon ?? [0, 0, 0, 0], su = d.sun ?? [0, 1, 0]; const m = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(d.top) }, b: { value: new THREE.Color(d.mid) }, c: { value: new THREE.Color(d.low) }, st: { value: d.stars ?? 0 }, mo: { value: new THREE.Vector4(...mo) }, su: { value: new THREE.Vector4(su[0], su[1], su[2], d.sun ? 1 : 0) }, cd: { value: d.clouds ?? 0 }, t: time, dd: dim }, vertexShader: 'varying vec3 p; void main(){ p = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); gl_Position.z = gl_Position.w * .999999; /* behind everything */ }', fragmentShader: /* glsl */`uniform vec3 a, b, c; uniform float st, t, dd, cd; uniform vec4 mo, su; varying vec3 p; float h( vec3 q ){ return fract( sin( dot( q, vec3( 12.99, 78.23, 37.7 ) ) ) * 43758.5 ); }
float n3( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( vec3( i, 0. ) ), h( vec3( i + vec2( 1, 0 ), 0. ) ), f.x ), mix( h( vec3( i + vec2( 0, 1 ), 0. ) ), h( vec3( i + vec2( 1, 1 ), 0. ) ), f.x ), f.y ); }
void main(){ vec3 d = normalize( p ); float y = d.y; vec3 k = mix( c, b, smoothstep( -.04, .2, y ) ); k = mix( k, a, smoothstep( .16, .62, y ) ); vec3 q = floor( d * 130. ); float s = step( .9965, h( q ) ) * smoothstep( .06, .3, y ); k += s * st * ( .5 + .5 * sin( t * 2. + h( q + 3. ) * 20. ) );
if ( mo.w > 0. ) { float m = dot( d, normalize( mo.xyz ) ); float r = acos( clamp( m, -1., 1. ) ) / mo.w; k += vec3( 1., .96, .84 ) * ( smoothstep( 1., .93, r ) * ( 1.15 - .28 * n3( d.xy * 60. ) ) + exp( -r * .85 ) * .28 ); }
float cl = n3( d.xz / max( y, .08 ) * 1.3 + t * .01 ) * .6 + n3( d.xz / max( y, .08 ) * 3.1 - t * .014 ) * .4; if ( su.w > 0. ) { float sd = acos( clamp( dot( d, normalize( su.xyz ) ), -1., 1. ) ); vec2 q2 = d.xz / max( y, .06 ); float f = cl * .55 + n3( q2 * 6.3 + 7. - t * .02 ) * .28 + n3( q2 * 13.1 + t * .02 ) * .17; k = mix( k, mix( vec3( 1. ), c, .55 ), smoothstep( .44, .72, f ) * smoothstep( .015, .16, y ) * cd * .9 ); k += vec3( 1., .92, .72 ) * ( smoothstep( .062, .045, sd ) * 1.5 + exp( -sd * 4.6 ) * .5 ); }
else k = mix( k, k * .55 + b * .5, smoothstep( .5, .8, cl ) * smoothstep( .05, .25, y ) * .6 );
gl_FragColor = vec4( k * dd, 1. );
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 10; return m; // last of the solid things: only where nothing stands in front of it
}
