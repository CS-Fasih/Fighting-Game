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
};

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
export type Paint = THREE.MeshStandardMaterial & { userData: { u: PaintUniforms } };

export interface PaintOpts { map?: THREE.Texture | null; normalMap?: THREE.Texture | null; surface?: THREE.Texture | null; color?: THREE.ColorRepresentation; emissive?: THREE.ColorRepresentation; emissiveMap?: THREE.Texture | null; rough?: number; metal?: number; rim?: number; soft?: number; vertexColors?: boolean; /** metal and roughness come with every point */ stuff?: boolean; side?: THREE.Side; transparent?: boolean; bump?: number }

/** lit surface used for fighters and the things they hold */
export function paint(o: PaintOpts = {}): Paint {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, map: o.map ?? null, normalMap: o.normalMap ?? null, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0, emissive: o.emissive ?? 0, emissiveMap: o.emissiveMap ?? null, vertexColors: !!o.vertexColors, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, envMapIntensity: 0.75 }) as unknown as Paint;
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

/** thin ink line: the mesh again, grown a little on screen and turned inside out */
export function ink(width = 1.5, color: THREE.ColorRepresentation = 0x0b0812): THREE.ShaderMaterial {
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
