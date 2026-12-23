import * as THREE from 'three';

// Light and paint shared by everything on stage. Fighters are lit like film characters: one warm key lamp
// with real shadows, soft light from the sky and floor, and the orange / blue edge light of the poster.

export const light = {
  /** direction toward the key lamp */
  uKey: { value: new THREE.Vector3(-0.45, 0.8, 0.6).normalize() },
  uRimL: { value: new THREE.Color(0xff7a1a) }, uRimR: { value: new THREE.Color(0x3fa6ff) }, uRimPow: { value: 1 },
  uRes: { value: new THREE.Vector2(1280, 720) }, uTime: { value: 0 },
  /** 0..1 dims the world during finishers */
  uDim: { value: 0 },
  /** the same lamps for the quick paint: colour of the key lamp, and the soft light that comes from left, right, below, above, behind and in front */
  uKeyCol: { value: new THREE.Color(1, 1, 1) }, uSoftBox: { value: new Float32Array(18).fill(0.3) },
};

/** true on weak phones: fighters and props get the quick paint instead of the film light. Chosen before anything is loaded */
export const quick = { on: false };

const PHYS = THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float nl0 = dot( geometryNormal, directLight.direction ); float dotNL = mix( saturate( nl0 ), smoothstep( -.04, .42, nl0 ) * ( .7 + .3 * saturate( nl0 ) ), uSoft );');
const EDGE = /* glsl */`
{
  // the edge light follows the shape of the body, not every stitch, and leaves folds alone that are only a pixel or two wide: there it would glitter
  vec3 V = normalize( vViewPosition ), eN = normalize( mix( nonPerturbedNormal, normal, .35 ) ); float nv = saturate( dot( eN, V ) ), fr = pow( 1. - nv, 2.6 ); float edge = mix( fr, smoothstep( .16, .34, fr ), .55 );
  edge *= ( 1. - smoothstep( .3, .8, length( fwidth( nonPerturbedNormal ) ) ) ) * smoothstep( .0, .1, dot( nonPerturbedNormal, V ) ); float side = eN.x + .18 * eN.y; vec3 rim = uRimL * smoothstep( .02, .62, -side ) + uRimR * smoothstep( .02, .62, side );
  outgoingLight += rim * edge * uRim * uRimPow * ( .3 + 1.1 * diffuseColor.rgb ) * uAoKeep;
  outgoingLight = mix( outgoingLight, uFlash * 1.5, uFlashAmt * ( .1 + .62 * smoothstep( .2, .8, 1. - nv ) ) ); outgoingLight += uFlash * diffuseColor.rgb * uFlashAmt * .4;
}
#include <opaque_fragment>`;

export interface PaintUniforms { uFlash: { value: THREE.Color }; uFlashAmt: { value: number }; uRim: { value: number }; uSoft: { value: number }; uDissolve: { value: number } }
export type Paint = (THREE.MeshStandardMaterial | THREE.ShaderMaterial) & { userData: { u: PaintUniforms } };

export interface PaintOpts { map?: THREE.Texture | null; normalMap?: THREE.Texture | null; surface?: THREE.Texture | null; color?: THREE.ColorRepresentation; emissive?: THREE.ColorRepresentation; emissiveMap?: THREE.Texture | null; rough?: number; metal?: number; rim?: number; soft?: number; vertexColors?: boolean; /** metal and roughness come with every point */ stuff?: boolean; side?: THREE.Side; transparent?: boolean; bump?: number }

/** lit surface used for fighters and the things they hold */
export function paint(o: PaintOpts = {}): Paint {
  if (quick.on && !o.normalMap) return swift(o) as Paint;
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, map: o.map ?? null, normalMap: o.normalMap ?? null, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0, emissive: o.emissive ?? 0, emissiveMap: o.emissiveMap ?? null, vertexColors: !!o.vertexColors, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, envMapIntensity: 0.75 }) as THREE.MeshStandardMaterial & { userData: { u: PaintUniforms } };
  if (o.normalMap) m.normalScale.setScalar(o.bump ?? 1);
  if (o.surface) { m.roughnessMap = o.surface; m.metalnessMap = o.surface; m.roughness = o.rough ?? 1; m.metalness = o.metal ?? 1; }
  const u: PaintUniforms = { uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashAmt: { value: 0 }, uRim: { value: o.rim ?? 1 }, uSoft: { value: o.soft ?? 0.7 }, uDissolve: { value: 0 } }; m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uRimL: light.uRimL, uRimR: light.uRimR, uRimPow: light.uRimPow });
    s.fragmentShader = 'uniform vec3 uFlash, uRimL, uRimR; uniform float uFlashAmt, uRim, uRimPow, uSoft, uDissolve;\n' + s.fragmentShader.replace('#include <lights_physical_pars_fragment>', PHYS).replace('#include <opaque_fragment>', EDGE.replace('uAoKeep', o.surface ? 'smoothstep( .04, .5, surf.b )' : '1.'))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if ( uDissolve > 0. ) { vec2 g = floor( gl_FragCoord.xy / 3. ); if ( fract( sin( dot( g, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ) < uDissolve ) discard; }');
    // surface texture: red = metal, green = roughness, blue = shade in the folds
    if (o.surface) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness; vec4 surf = texture2D( roughnessMap, vRoughnessMapUv ); roughnessFactor *= clamp( surf.g, .18, 1. );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * smoothstep( .35, .8, surf.r );').replace('#include <aomap_fragment>', '{ float ao = mix( surf.b, .8, 1. - smoothstep( .015, .035, surf.b ) ); /* zero marks the inside of the mouth */ reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix( 1., ao, .35 ); }');
  };
  if (o.stuff) { m.metalness = 1; m.roughness = 1; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.vertexShader = 'attribute vec2 stuff; varying vec2 vStuff;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStuff = stuff;'); s.fragmentShader = 'varying vec2 vStuff;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vStuff.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStuff.x;'); }; }
  m.customProgramCacheKey = () => 'paint' + (o.surface ? 1 : 0) + (o.stuff ? 's' : ''); return m;
}

// ---------------------------------------------------------------------------------------------- quick paint
/** The bones of a body, three rows each, ready for the graphics chip. Shared by everything that is drawn with this body. */
export interface Bones { value: Float32Array }
const SKIN_PARS = /* glsl */`
#ifdef BONES
attribute vec4 skinIndex, skinWeight; uniform vec4 uB[ BONES ];
#endif
void body( inout vec3 p, inout vec3 n ){
#ifdef BONES
  ivec4 b = ivec4( skinIndex + .5 ) * 3; vec4 w = skinWeight; vec4 a0 = uB[ b.x ] * w.x + uB[ b.y ] * w.y + uB[ b.z ] * w.z + uB[ b.w ] * w.w, a1 = uB[ b.x + 1 ] * w.x + uB[ b.y + 1 ] * w.y + uB[ b.z + 1 ] * w.z + uB[ b.w + 1 ] * w.w, a2 = uB[ b.x + 2 ] * w.x + uB[ b.y + 2 ] * w.y + uB[ b.z + 2 ] * w.z + uB[ b.w + 2 ] * w.w;
  vec4 q = vec4( p, 1. ); p = vec3( dot( a0, q ), dot( a1, q ), dot( a2, q ) ); n = vec3( dot( a0.xyz, n ), dot( a1.xyz, n ), dot( a2.xyz, n ) );
#else
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  p = ( m * vec4( p, 1. ) ).xyz; n = mat3( m ) * n;
#endif
}`;
const DISSOLVE = 'if ( uDissolve > 0. ) { vec2 g = floor( gl_FragCoord.xy / 3. ); if ( fract( sin( dot( g, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ) < uDissolve ) discard; }';
/** The look of paint() for a fraction of the work: folds, relief and gloss are already in the picture (tools/fighters/swift.py), light is a handful of multiplications. */
export function swift(o: PaintOpts & { bones?: Bones } = {}): THREE.ShaderMaterial & { userData: { u: PaintUniforms & { uGold: { value: number } } } } {
  const u = { uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashAmt: { value: 0 }, uRim: { value: o.rim ?? 1 }, uSoft: { value: o.soft ?? 0.7 }, uDissolve: { value: 0 }, uGold: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, defines: { ...(o.bones ? { BONES: o.bones.value.length / 4 } : {}), ...(o.map ? { MAP: 1 } : {}), ...(o.bones ? { BAKED: 1 } : {}), ...(o.vertexColors ? { TINTS: 1 } : {}), ...(o.stuff ? { STUFF: 1 } : {}) },
    uniforms: { ...u, uKey: light.uKey, uKeyCol: light.uKeyCol, uSoftBox: light.uSoftBox, uRimL: light.uRimL, uRimR: light.uRimR, uRimPow: light.uRimPow, map: { value: o.map ?? null }, uCol: { value: new THREE.Color(o.color ?? 0xffffff) }, uStuff: { value: new THREE.Vector2(o.metal ?? 0, o.rough ?? 0.72) }, ...(o.bones ? { uB: o.bones } : {}) },
    vertexShader: /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
${SKIN_PARS}
varying vec2 vU; varying vec3 vN, vP;
#ifdef TINTS
attribute vec3 color; varying vec3 vC;
#endif
#ifdef STUFF
attribute vec2 stuff; varying vec2 vS;
#endif
void main(){
  vec3 transformed = position, n = normal;
  #include <morphtarget_vertex>
  body( transformed, n ); vU = uv; vN = n; vP = transformed;
#ifdef TINTS
  vC = color;
#endif
#ifdef STUFF
  vS = stuff;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4( transformed, 1. );
}`,
    fragmentShader: /* glsl */`
uniform vec3 uKey, uKeyCol, uSoftBox[ 6 ], uRimL, uRimR, uFlash, uCol; uniform vec2 uStuff; uniform float uRimPow, uFlashAmt, uRim, uSoft, uDissolve, uGold; uniform sampler2D map; varying vec2 vU; varying vec3 vN, vP;
#ifdef TINTS
varying vec3 vC;
#endif
#ifdef STUFF
varying vec2 vS;
#endif
vec3 box( vec3 n ){ vec3 q = n * n; return q.x * ( n.x < 0. ? uSoftBox[ 0 ] : uSoftBox[ 1 ] ) + q.y * ( n.y < 0. ? uSoftBox[ 2 ] : uSoftBox[ 3 ] ) + q.z * ( n.z < 0. ? uSoftBox[ 4 ] : uSoftBox[ 5 ] ); }
void main(){
  ${DISSOLVE}
  vec3 base = uCol; float metal = uStuff.x, rough = uStuff.y, alpha = 1.;
#ifdef MAP
  vec4 t = texture2D( map, vU ); base *= t.rgb;
  #ifdef BAKED
    metal = step( .5, t.a ); rough = 1. - ( t.a - metal * .5 ) * 2.;
  #else
    alpha = t.a;
  #endif
#endif
#ifdef TINTS
  base *= vC;
#endif
#ifdef STUFF
  metal = vS.x; rough = vS.y;
#endif
  if ( uGold > 0. ) { base = vec3( 1., .584, .102 ) * ( .3 + 1.1 * smoothstep( .0, .55, dot( base, vec3( .3, .59, .11 ) ) ) ); metal = 1.; rough = .3; }
  rough = clamp( rough, .3, 1. );
  vec3 N = normalize( vN ), V = normalize( cameraPosition - vP ); if ( ! gl_FrontFacing ) N = - N;
  float nl = dot( N, uKey ), nv = clamp( dot( N, V ), 0., 1. ), wrap = mix( clamp( nl, 0., 1. ), smoothstep( -.04, .42, nl ) * ( .7 + .3 * clamp( nl, 0., 1. ) ), uSoft );
  vec3 H = normalize( uKey + V ), R = reflect( - V, N ); float nh = clamp( dot( N, H ), 0., 1. ), lh = clamp( dot( uKey, H ), 0., 1. ), a2 = rough * rough; a2 *= a2; float d = nh * nh * ( a2 - 1. ) + 1.00001;
  vec3 f0 = mix( vec3( .04 ), base, metal ), soft = box( R ); float near = smoothstep( .75 - rough * .55, 1.05, max( dot( R, vec3( -.86, .27, -.43 ) ), dot( R, vec3( .86, .27, -.43 ) ) ) ) * ( 1. - rough ), g = 1. - rough, fr = ( 1. - nv ) * ( 1. - nv ); fr *= fr;
  vec3 color = base * ( 1. - metal ) * ( uKeyCol * wrap + box( N ) );
  color += f0 * uKeyCol * wrap * min( 4., a2 / ( d * d * max( .1, lh * lh ) * ( rough * 4. + 2. ) ) );
  color += ( soft + ( R.x < 0. ? uRimL : uRimR ) * near * 1.6 ) * ( f0 * ( .45 + .55 * g ) + ( 1. - metal ) * fr * g * .5 );
  // the edge light of the poster, see EDGE above
  float e = pow( 1. - nv, 2.6 ); e = mix( e, smoothstep( .16, .34, e ), .55 ) * ( 1. - smoothstep( .3, .8, dot( fwidth( N ), vec3( .6 ) ) ) ) * smoothstep( .0, .1, nv );
  float side = dot( N, vec3( viewMatrix[ 0 ].x, viewMatrix[ 1 ].x, viewMatrix[ 2 ].x ) ) + .18 * dot( N, vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y ) );
  color += ( uRimL * smoothstep( .02, .62, - side ) + uRimR * smoothstep( .02, .62, side ) ) * e * uRim * uRimPow * ( .3 + 1.1 * base );
  if ( uFlashAmt > 0. ) color = mix( color, uFlash * 1.5, uFlashAmt * ( .1 + .62 * smoothstep( .2, .8, 1. - nv ) ) ) + uFlash * base * uFlashAmt * .4;
  gl_FragColor = vec4( color, alpha );
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }) as ReturnType<typeof swift>; m.userData.u = u; return m;
}

/** thin ink line: the mesh again, grown a little on screen and turned inside out */
export function ink(width = 1.5, color: THREE.ColorRepresentation = 0x0b0812, bones?: Bones): THREE.ShaderMaterial {
  if (bones) return new THREE.ShaderMaterial({
    defines: { BONES: bones.value.length / 4 }, side: THREE.BackSide, uniforms: { uB: bones, uRes: light.uRes, uW: { value: width }, uColor: { value: new THREE.Color(color) }, uDissolve: { value: 0 } },
    vertexShader: `#include <common>\n#include <morphtarget_pars_vertex>\n${SKIN_PARS}\nuniform float uW; uniform vec2 uRes;\nvoid main(){ vec3 transformed = position, n = normal;\n#include <morphtarget_vertex>\n body( transformed, n ); vec4 p = projectionMatrix * viewMatrix * vec4( transformed, 1. ); vec2 v = ( mat3( viewMatrix ) * normalize( n ) ).xy, d = v / max( length( v ), .25 ); p.xy += d * uW * uRes.y / 720. * 2. / uRes * p.w; p.z += .0009 * p.w; gl_Position = p; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uDissolve; void main(){ ${DISSOLVE} gl_FragColor = vec4( uColor, 1. ); }`,
  });
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
uniform float uW; uniform vec2 uRes;
void main(){
  #include <morphinstance_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
    objectNormal = mat3( instanceMatrix ) * objectNormal; transformed = ( instanceMatrix * vec4( transformed, 1. ) ).xyz;
  #endif
  vec4 p = projectionMatrix * modelViewMatrix * vec4( transformed, 1. ); vec3 n = normalize( normalMatrix * objectNormal ); vec2 d = n.xy / max( length( n.xy ), .25 );
  p.xy += d * uW * uRes.y / 720. * 2. / uRes * p.w; p.z += .0009 * p.w; gl_Position = p;
}`,
    fragmentShader: 'uniform vec3 uColor; uniform float uDissolve; void main(){ if ( uDissolve > 0. ) { vec2 g = floor( gl_FragCoord.xy / 3. ); if ( fract( sin( dot( g, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ) < uDissolve ) discard; } gl_FragColor = vec4( uColor, 1. ); }',
    uniforms: { uRes: light.uRes, uW: { value: width }, uColor: { value: new THREE.Color(color) }, uDissolve: { value: 0 } }, side: THREE.BackSide,
  });
}
