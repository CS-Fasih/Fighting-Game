import * as THREE from 'three';

// Colours stay exactly as painted: no gamma juggling between texture, shader and screen.
THREE.ColorManagement.enabled = false;

/** Lighting shared by every fighter and prop on a stage. */
export const light = {
  uKey: { value: new THREE.Vector3(-0.45, 0.75, 0.55).normalize() },
  uShade: { value: new THREE.Color(0x2b2350) },
  uLit: { value: new THREE.Color(0xfff1dc) },
  uRimL: { value: new THREE.Color(0xff7a1a) },
  uRimR: { value: new THREE.Color(0x3fb6ff) },
  uRimPow: { value: 1.0 },
  uRes: { value: new THREE.Vector2(1280, 720) },
  uTime: { value: 0 },
};

export interface ToonOpts { map?: THREE.Texture | null; color?: THREE.ColorRepresentation; emissive?: THREE.ColorRepresentation; rim?: number; side?: THREE.Side; vertexColors?: boolean; transparent?: boolean; mirror?: boolean; }

const vert = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vHead;
#ifdef MIRROR
varying float vWy;
#endif
#ifdef VCOL
attribute vec3 color; varying vec3 vCol;
#endif
void main(){
  vUv = uv;
  #ifdef VCOL
  vCol = color;
  #endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
    objectNormal = mat3(instanceMatrix) * objectNormal; transformed = (instanceMatrix * vec4(transformed,1.)).xyz;
  #endif
  vN = normalize(normalMatrix * objectNormal);
  vec4 mv = modelViewMatrix * vec4(transformed,1.);
  #ifdef MIRROR
  vec4 wp = modelMatrix * vec4(transformed,1.); vWy = wp.y; wp.y = -wp.y; mv = viewMatrix * wp;
  #endif
  vP = mv.xyz;
  vHead = 0.;
  #ifdef USE_SKINNING
  vHead = abs(skinIndex.x - 4.) < .5 ? smoothstep(.5,.9,skinWeight.x) : 0.;
  #endif
  gl_Position = projectionMatrix * mv;
}`;

const frag = /* glsl */`
uniform sampler2D map; uniform vec3 uColor, uEmis, uShade, uLit, uRimL, uRimR, uKey, uFlash;
uniform float uRim, uRimPow, uFlashAmt, uDissolve, uTime, uOpacity; uniform vec2 uRes;
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vHead;
#ifdef MIRROR
varying float vWy;
#endif
#ifdef VCOL
varying vec3 vCol;
#endif
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 base = uColor;
  #ifdef MAP
  vec4 tx = texture2D(map, vUv); base *= tx.rgb;
  #endif
  #ifdef VCOL
  base *= vCol;
  #endif
  #ifdef GOLD
  { float l = dot(base, vec3(.32,.52,.16)); vec3 g = mix(vec3(.24,.10,.02), vec3(1.,.80,.30), smoothstep(.03,.75,l)) + vec3(1.,.95,.7)*pow(l,4.)*.45; base = mix(g, base, vHead*.72); }
  #endif
  if (uDissolve > 0.) { float n = noise(gl_FragCoord.xy*.05)*.6 + noise(gl_FragCoord.xy*.17)*.4; if (n < uDissolve) discard; }
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vP);
  vec3 K = normalize((viewMatrix * vec4(uKey, 0.)).xyz);
  float brush = noise(vUv*vec2(90.,60.)) - .5;                      // painterly wobble on the shadow edge
  float nl = dot(N, K) + brush*.16;
  nl = mix(nl, nl*.6 + .30, vHead);                                 // keep faces readable
  float lit = smoothstep(.02,.07,nl);
  float mid = smoothstep(-.34,-.28,nl);
  // comic halftone where light turns to shadow
  vec2 g = mat2(.866,.5,-.5,.866) * gl_FragCoord.xy / (uRes.y/150.);
  float dotR = length(fract(g)-.5);
  float tone = smoothstep(-.30,.04,nl);
  float ht = step(dotR, tone*.62);
  vec3 dark = base * mix(uShade*1.35, vec3(1.), .30);
  vec3 half_ = base * mix(uShade*1.9, vec3(1.), .58);
  vec3 col = mix(dark, half_, mid*ht);
  col = mix(col, base*uLit, lit);
  // two-colour rim light, hard edged, thicker where the surface turns away from the lamp
  // distance to the silhouette in pixels, so the line has the same weight on a wrist and on a belly
  float nv = max(dot(N,V),0.);
  float px = nv / max(length(vec2(dFdx(nv), dFdy(nv))), 1e-4);
  float wide = uRes.y / 720. * (6.5 + brush*3.);
  float rim = smoothstep(wide, wide*.72, px) * smoothstep(.62,.42,nv);
  float rl = rim * smoothstep(.10,.34,-N.x), rr = rim * smoothstep(.10,.34,N.x);
  col = mix(col, uRimL + base*.25, rl*uRim*uRimPow);
  col = mix(col, uRimR + base*.25, rr*uRim*uRimPow);
  col += uEmis;
  col = mix(col, uFlash, uFlashAmt);
  #ifdef MIRROR
  col = base * .55 * uOpacity * smoothstep(1.7, 0., vWy) * (.75 + .5*noise(gl_FragCoord.xy*vec2(.02,.14)));
  #endif
  gl_FragColor = vec4(col, uOpacity);
}`;

export function toon(o: ToonOpts = {}): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    defines: { ...(o.map ? { MAP: 1 } : {}), ...(o.vertexColors ? { VCOL: 1 } : {}), ...(o.mirror ? { MIRROR: 1 } : {}) },
    uniforms: {
      ...light,
      map: { value: o.map ?? null }, uColor: { value: new THREE.Color(o.color ?? 0xffffff) }, uEmis: { value: new THREE.Color(o.emissive ?? 0) },
      uRim: { value: o.rim ?? 1 }, uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashAmt: { value: 0 }, uDissolve: { value: 0 }, uOpacity: { value: 1 },
    },
    side: o.side ?? THREE.FrontSide, transparent: !!o.transparent,
  });
  return m;
}

/** Ink line: the mesh again, slightly grown and turned inside out. Width is constant on screen. */
export function ink(width = 2.6, color: THREE.ColorRepresentation = 0x0d0a18): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uW; uniform vec2 uRes;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
    objectNormal = mat3(instanceMatrix) * objectNormal; transformed = (instanceMatrix * vec4(transformed,1.)).xyz;
  #endif
  vec4 p = projectionMatrix * modelViewMatrix * vec4(transformed,1.);
  vec3 n = normalize(normalMatrix * objectNormal);
  vec2 d = normalize(n.xy + 1e-5);
  float w = uW * uRes.y / 720.;
  p.xy += d * w * 2. / uRes * p.w;
  p.z += .0006 * p.w;
  gl_Position = p;
}`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uDissolve;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){ if (uDissolve > 0.) { float n = noise(gl_FragCoord.xy*.05)*.6 + noise(gl_FragCoord.xy*.17)*.4; if (n < uDissolve) discard; } gl_FragColor = vec4(uColor,1.); }`,
    uniforms: { uRes: light.uRes, uW: { value: width }, uColor: { value: new THREE.Color(color) }, uDissolve: { value: 0 } },
    side: THREE.BackSide,
  });
}
