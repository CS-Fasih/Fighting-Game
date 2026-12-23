import * as THREE from 'three';
import * as SP from './showpieces';
import { M, type Obj } from '../sim/types';
import { Ob } from '../sim/kit';
import { Particles, Tile as T } from './particles';
import { PROPS, glowSprite, propMesh, free } from './props';
import { light } from './shade';

const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const PAL: Record<string, [number, number, number]> = { hit: [0xffffff, 0xffc23a, 0xff6a1a], heavy: [0xffffff, 0xff8a2a, 0xff2d4a], slash: [0xffffff, 0xbfe8ff, 0x5fb4ff], volt: [0xffffff, 0xff7ad0, 0xff8a2a], fire: [0xfff2b0, 0xffa02a, 0xff3a1a], ice: [0xffffff, 0xaef0ff, 0x4fb8ff], water: [0xffffff, 0x9fe4ff, 0x3f8fff], sound: [0xffffff, 0x9af6ff, 0xb06bff], leaf: [0xf4ffd8, 0x8fe05a, 0xff7ab8], ghost: [0xffffff, 0x9dffb8, 0x36d07a], time: [0xffffff, 0xffe28a, 0x5a78ff], gold: [0xffffff, 0xffe07a, 0xffae1a], heal: [0xffffff, 0xa8ffb8, 0x3fe07a] };
const BITS: Record<string, number[]> = { volt: [T.bolt], fire: [T.flame], ice: [T.ice], water: [T.drop, T.bubble], sound: [T.note], leaf: [T.leaf, T.petal], ghost: [T.ghost, T.bone], time: [T.clock, T.bit], gold: [T.key, T.coin], hit: [], heavy: [], slash: [], heal: [T.plus] };

/** Turns engine events into light and colour. */
export class Fx {
  readonly parts = new Particles(); readonly group = new THREE.Group(); shake = 0; private objs = new Map<number, { k: number; g: THREE.Group; t: number }>();
  constructor() { this.group.add(this.parts.mesh); }

  hit(x: number, y: number, kind: string, power: number, dir: number) {
    const [a, b, c] = PAL[kind] ?? PAL.hit, P = this.parts, s = 0.5 + power * 0.42;
    if (power > 1) for (let i = 0; i < 5; i++) P.add({ x: x + rnd(-0.15, 0.15), y: y + rnd(-0.15, 0.15), z: 0.12, vx: dir * rnd(0.2, 1.6), vy: rnd(-0.3, 0.8), drag: 3, s0: 0.25, s1: rnd(0.7, 1.15), rot: rnd(6), spin: rnd(-1.5, 1.5), life: rnd(0.3, 0.55), tile: T.puff, color: 0x9a92a8, add: 0, a: 0.28 }); // smoke first, so that the flash shines on top
    P.add({ x, y, s0: s * 1.1, s1: s * 2.5, life: 0.16, tile: T.star, color: c, rot: rnd(6), a: 0.95 }); P.add({ x, y, z: 0.28, s0: s * 0.8, s1: s * 1.7, life: 0.13, tile: T.star, color: b, rot: rnd(6) }); P.add({ x, y, z: 0.3, s0: s * 1.5, s1: s * 0.7, life: 0.12, tile: T.star2, color: a, rot: rnd(-0.5, 0.5), stretch: 0 });
    P.add({ x, y, s0: s * 1.4, s1: s * 3.4, life: 0.24, tile: T.glow, color: c, a: 0.5 }); P.add({ x, y, s0: s * 0.4, s1: s * 2.6, life: 0.24, tile: T.ring, color: b, a: 0.6, lift: -0.9 }); if (power > 1) { P.add({ x, y, z: 0.05, s0: s * 0.6, s1: s * 4.2, life: 0.34, tile: T.ring2, color: c, a: 0.4, lift: -1 }); }
    const n = Math.round(6 + power * 7); for (let i = 0; i < n; i++) { const an = rnd(-1.1, 1.1) + (dir > 0 ? 0 : Math.PI), v = rnd(2.5, 8) * (0.7 + power * 0.4); P.add({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v + 1, g: 7, drag: 3, s0: 0.13 + power * 0.03, s1: 0.03, life: rnd(0.2, 0.45), tile: T.streak, color: i % 3 ? b : a, stretch: 0.32 }); }
    const bits = BITS[kind] ?? []; if (bits.length) for (let i = 0; i < 4 + power * 4; i++) P.add({ x, y, vx: dir * rnd(0.4, 4) + rnd(-1, 1), vy: rnd(0.5, 4.5), g: kind === 'fire' || kind === 'ghost' ? -1.5 : 9, drag: 1.4, s0: rnd(0.12, 0.26), s1: 0.06, rot: rnd(6), spin: rnd(-9, 9), life: rnd(0.35, 0.8), tile: bits[i % bits.length], color: i % 2 ? b : c, add: kind === 'fire' || kind === 'volt' || kind === 'ghost' ? 0.7 : 0 });
  }
  block(x: number, y: number, dir: number, kind = 'slash') { const b = PAL[kind]?.[1] ?? 0x9fd8ff; this.parts.add({ x: x - dir * 0.12, y, s0: 0.35, s1: 1.2, life: 0.17, tile: T.ring2, color: 0x7fd4ff, a: 0.9, lift: 0.8 }); this.parts.add({ x: x - dir * 0.12, y, s0: 0.5, s1: 0.75, life: 0.1, tile: T.star2, color: 0xe8f8ff, rot: rnd(6), add: 0 }); for (let i = 0; i < 7; i++) this.parts.add({ x: x - dir * 0.1, y, vx: -dir * rnd(1, 5), vy: rnd(-2, 4), g: 8, drag: 3, s0: 0.1, s1: 0.02, life: rnd(0.15, 0.3), tile: T.streak, color: i % 2 ? b : 0xffffff, stretch: 0.3 }); }
  /** on a wet floor feet splash instead of raising dust */
  wet = false;
  private splash(x: number, n: number, dir: number, s: number) {
    const P = this.parts, big = s > 1, w = big ? 0.75 : 0.16; for (let i = 0; i < (big ? 4 : 2); i++) P.add({ x: x + rnd(-w, w), y: 0.018, z: rnd(-0.1, 0.3), s0: 0.15, s1: rnd(0.8, 1.3) * s, life: 0.45 + i * 0.1, delay: i * 0.05, tile: T.ring, color: 0xcfe6ff, flat: true, a: 0.36 });
    for (let i = 0; i < n * (big ? 4 : 2); i++) { const u = rnd(-1, 1); P.add({ x: x + u * w, y: 0.03, z: rnd(-0.2, 0.42), vx: dir * rnd(0.2, 1.4) + u * 1.6 + rnd(-0.7, 0.7), vy: rnd(1.1, big ? 4 : 2.8), vz: rnd(-0.3, 0.7), g: 10, drag: 0.4, s0: rnd(0.07, 0.15) * s, s1: 0.04, life: rnd(0.3, big ? 0.65 : 0.45), tile: T.streak, stretch: 0.22, color: i % 3 ? 0xc6e2ff : 0xffffff, add: 0.6, a: 0.95 }); }
    for (let i = 0; i < (big ? 5 : 2); i++) P.add({ x: x + rnd(-w, w), y: 0.14, z: rnd(0, 0.35), vx: dir * 0.5 + rnd(-0.5, 0.5), vy: rnd(0.3, 0.9), drag: 2, s0: 0.25 * s, s1: 0.85 * s, rot: rnd(6), life: rnd(0.35, 0.55), tile: T.puff, color: 0xbcd6ee, add: 0.25, a: 0.24 });
  }
  dust(x: number, n = 6, dir = 0, s = 1) { if (this.wet) { this.splash(x, n, dir, s); return; } for (let i = 0; i < n; i++) this.parts.add({ x: x + rnd(-0.2, 0.2), y: 0.1, z: rnd(-0.2, 0.4), vx: dir * rnd(0.3, 1.8) + rnd(-1.2, 1.2), vy: rnd(0.2, 1), drag: 3.5, s0: 0.22 * s, s1: rnd(0.55, 0.95) * s, rot: rnd(6), spin: rnd(-1.4, 1.4), life: rnd(0.4, 0.75), tile: T.puff, color: i % 2 ? 0xa59c94 : 0x7f7a80, add: 0, a: 0.34 }); }
  /** dust and crumbs shaken loose from above */
  crumbs(x: number, n: number) { for (let i = 0; i < n; i++) { const X = x + rnd(-3.4, 3.4), z = rnd(-2.6, -0.4); this.parts.add({ x: X, y: rnd(3.2, 4.4), z, vx: rnd(-0.1, 0.1), vy: -rnd(0, 0.6), g: rnd(5, 8), drag: 0.6, s0: rnd(0.03, 0.06), s1: 0.03, rot: rnd(6), spin: rnd(-6, 6), life: rnd(0.8, 1.15), tile: T.puff, color: i % 2 ? 0x8d857c : 0xb8aea2, add: 0, a: 0.9 }); if (i % 3 === 0) this.parts.add({ x: X, y: rnd(3, 4), z, vy: -0.5, drag: 1.2, g: 1, s0: 0.12, s1: rnd(0.5, 0.8), life: rnd(1, 1.6), tile: T.puff, color: 0x9a9288, add: 0, a: 0.16 }); } }
  ring(x: number, y: number, c: number, s = 3, life = 0.4, flat = true) { this.parts.add({ x, y, z: 0, s0: 0.4, s1: s, life, tile: T.ring2, color: c, flat, a: flat ? 1 : 0.5, lift: -1 }); this.parts.add({ x, y, z: 0, s0: 0.2, s1: s * 0.8, life: life * 1.1, tile: T.ring, color: 0xffffff, flat, a: 0.7, lift: -0.95 }); }
  burst(x: number, y: number, kind: string, n: number, v = 4, s = 1) { const [a, b, c] = PAL[kind] ?? PAL.hit, bits = BITS[kind]?.length ? BITS[kind] : [T.streak]; for (let i = 0; i < n; i++) { const an = rnd(6.283), q = rnd(0.4, 1) * v; this.parts.add({ x, y, vx: Math.cos(an) * q, vy: Math.sin(an) * q + 1, g: 4, drag: 1.6, s0: rnd(0.14, 0.32) * s, s1: 0.05, rot: rnd(6), spin: rnd(-8, 8), life: rnd(0.4, 1), tile: bits[i % bits.length], color: [a, b, c][i % 3], add: kind === 'volt' || kind === 'fire' || kind === 'ghost' ? 0.7 : 0 }); } }
  crack(x: number) { this.parts.add({ x, y: 0.02, z: 0.1, s0: 1.9, s1: 2.1, life: 1.6, tile: T.crack, color: 0x120c22, add: 0, flat: true, rot: rnd(6) }); this.parts.add({ x, y: 0.021, z: 0.1, s0: 1.2, s1: 2.4, life: 0.35, tile: T.glow, color: 0xffa050, flat: true }); }
  icon(x: number, y: number, tile: number, color: number, s = 0.3, vy = 0.8, life = 0.9) { this.parts.add({ x: x + rnd(-0.15, 0.15), y, vx: rnd(-0.3, 0.3), vy, s0: s * 0.6, s1: s, life, tile, color, add: 0, rot: rnd(-0.3, 0.3) }); }

  // ------------------------------------------------------------------------------------------------ projectiles, traps
  private build(k: number): THREE.Group {
    const g = new THREE.Group(), glow = (c: number, s: number, o = 0.8) => { const q = glowSprite(c, s, o); g.add(q); return q; };
    const basic = (geo: THREE.BufferGeometry, color: number, o = 1, add = false) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: o < 1 || add, opacity: o, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !(o < 1 || add), side: THREE.DoubleSide })); g.add(m); return m; };
    switch (k) {
      case Ob.Bolt: { glow(0xff4aa8, 0.95, 0.5); const c = basic(new THREE.TorusGeometry(0.17, 0.035, 8, 22), 0xffffff); const d = basic(new THREE.TorusGeometry(0.17, 0.075, 8, 22), 0xff7a2a, 0.6, true); c.name = d.name = 'spin'; break; }
      case Ob.Soup: { g.add(SP.soup()); break; }
      case Ob.Shock: { glow(0x8fc0ff, 1.3, 0.6); const m = basic(new THREE.TorusGeometry(0.36, 0.09, 8, 20, Math.PI), 0xdfeaff, 0.9); m.name = 'pulse'; break; }
      case Ob.Bubble: { const m = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 16), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: light.uTime }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float t;varying vec3 n,v;void main(){float f=1.-abs(dot(n,v));vec3 c=.5+.5*cos(6.28*(f*1.4+vec3(0.,.33,.67))+t*2.);gl_FragColor=vec4(c*pow(f,1.8)+pow(max(dot(n,normalize(vec3(-.4,.7,.6))),0.),30.),1.);}' })); m.name = 'wob'; g.add(m); break; }
      case Ob.Sign: { g.add(SP.wetSign()); break; }
      case Ob.Parcel: { const b = SP.parcel(1); b.scale.setScalar(0.85); b.position.y = 0.16; b.name = 'tumble'; g.add(b); glow(0xff5a5a, 0.8, 0).name = 'fuse'; break; }
      case Ob.Wave: case Ob.Pulse: { for (let i = 0; i < 3; i++) { const m = basic(new THREE.TorusGeometry(0.24 + i * 0.12, 0.03, 8, 26, Math.PI).rotateZ(-Math.PI / 2), i % 2 ? 0x7a2bff : 0x18b8ff, 0.62, true); m.position.x = i * 0.13 - 0.12; m.name = 'face'; const core = basic(new THREE.TorusGeometry(0.24 + i * 0.12, 0.009, 6, 26, Math.PI).rotateZ(-Math.PI / 2), 0xe8fbff, 0.8, true); core.position.x = m.position.x; core.name = 'face'; } glow(0x9a7bff, 1.2, 0.5); break; }
      case Ob.Speaker: { g.add(SP.boombox()); const q = glow(0x9a7bff, 1.4, 0.4); q.position.y = 0.45; q.name = 'beat'; break; }
      case Ob.Ice: { g.add(SP.ice()); break; }
      case Ob.Door: { g.add(SP.trapdoor(this.objs.size)); const q = glow(0xffd75e, 1.5, 0.6); q.position.y = 0.2; q.name = 'beat'; break; }
      case Ob.Thorn: { const m = SP.thorn(); m.name = 'face'; g.add(m); glow(0x9be36a, 0.55, 0.5); break; }
      case Ob.Vines: { g.add(SP.vines()); const m = basic(new THREE.CircleGeometry(0.9, 22).rotateX(-Math.PI / 2).scale(1, 1, 0.5), 0x1d3a20, 0.5); m.position.y = 0.013; break; }
      case Ob.Hand: { const m = SP.spook(); m.name = 'rise'; g.add(m); const q = glow(0x7dffb0, 1.5, 0.5); q.position.y = 0.3; const s = basic(new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2).scale(1, 1, 0.5), 0x0a1a12, 0.85); s.position.y = 0.012; break; }
      case Ob.Ghost: { const m = SP.ghost(); m.name = 'float'; g.add(m); glow(0x7dffb0, 1.6, 0.45); break; }
      case Ob.Clock: { const m = group3(SP.clock(), 0.165); m.name = 'clock'; g.add(m); glow(0xffd75e, 1.6, 0.6); break; }
      case Ob.Pollen: { for (let i = 0; i < 6; i++) { const q = glow(i % 2 ? 0xd8f05a : 0xff9ac8, 1.5, 0.3); q.position.set(rnd(-0.6, 0.6), rnd(0.3, 1.5), rnd(-0.3, 0.3)); q.name = 'cloud'; } break; }
    }
    return g;
  }
  objects(list: Obj[], alpha: number, time: number, dt: number, prevX: Map<number, number>) {
    list.forEach((q, i) => {
      let e = this.objs.get(i); if (q.life <= 0) { if (e) { this.give(e); this.objs.delete(i); } return; }
      if (q.k === Ob.Blast || q.k === Ob.Splash) return; if (e && (e.k !== q.k || q.t < e.t)) { this.give(e); this.objs.delete(i); e = undefined; } if (!e) { e = { k: q.k, g: this.take(q.k), t: q.t }; this.objs.set(i, e); this.group.add(e.g); }
      e.t = q.t; const x = (q.x + q.vx * (alpha - 1)) / M, y = (q.y + q.vy * (alpha - 1)) / M, dir = q.vx ? Math.sign(q.vx) : q.st, t = q.t + alpha; e.g.position.set(x, y, 0.05); const born = Math.min(1, t / 7), die = Math.min(1, q.life / 8); const grd = q.k === Ob.Ice || q.k === Ob.Soup || q.k === Ob.Vines || q.k === Ob.Sign || q.k === Ob.Speaker; e.g.scale.setScalar(grd ? born * (0.3 + 0.7 * die) : 1);
      for (const c of e.g.children) {
        if (c.name === 'spin') { c.rotation.set(time * 9, time * 13, 0); } else if (c.name === 'pulse') c.scale.setScalar(0.8 + 0.3 * Math.sin(time * 30)); else if (c.name === 'wob') c.scale.set(1 + 0.08 * Math.sin(time * 6), 1 + 0.08 * Math.cos(time * 6), 1); else if (c.name === 'tumble') { if (q.vx || q.y > 0) c.rotation.z = -dir * t * 0.16; else { c.rotation.z = 0; c.scale.setScalar(1 + 0.12 * Math.sin(t * 0.8 + t * t * 0.004)); } } else if (c.name === 'fuse') (c as THREE.Sprite).material.opacity = q.life < 40 ? 0.5 + 0.5 * Math.sin(t) : 0;
        else if (c.name === 'face') { c.scale.x = dir; if (q.k === Ob.Pulse) c.scale.setScalar(1 + t * 0.4); } else if (c.name === 'beat') (c as THREE.Sprite).material.opacity = 0.3 + 0.5 * Math.pow(1 - ((t + 24) % 64) / 64, 2); else if (c.name === 'rise') { const r = Math.min(1, Math.max(0, (t - 16) / 9)); c.position.y = -0.8 + 0.85 * r; c.rotation.z = 0.12 * Math.sin(t * 0.7); } else if (c.name === 'float') { c.position.y = Math.sin(time * 5) * 0.06; c.rotation.y = dir * 0.7; c.rotation.z = -dir * 0.16; } else if (c.name === 'clock') { c.rotation.z = -t * 0.05; c.rotation.y = Math.sin(time * 3) * 0.4; } else if (c.name === 'cloud') { c.position.x += Math.sin(time * 2 + c.position.y * 5) * dt * 0.3; (c as THREE.Sprite).material.opacity = 0.32 * Math.min(1, q.life / 20) * born; }
      }
      if (q.k === Ob.Bolt && Math.random() < 0.6) this.parts.add({ x: x - dir * 0.1, y: y + rnd(-0.12, 0.12), vx: -dir * rnd(0.5, 2), vy: rnd(-1, 1), s0: 0.2, s1: 0.04, life: 0.25, tile: T.bolt, color: Math.random() < 0.5 ? 0xff7ad0 : 0xffb04a, rot: rnd(6) });
      if (q.k === Ob.Soup && Math.random() < 0.16) this.parts.add({ x: x + rnd(-0.6, 0.6), y: 0.1, vy: 0.7, s0: 0.1, s1: 0.4, life: 0.8, tile: T.puff, color: 0xffd8b0, a: 0.25, add: 0.3 });
      if (q.k === Ob.Thorn && Math.random() < 0.3) this.parts.add({ x, y, s0: 0.12, s1: 0.03, life: 0.3, tile: T.petal, color: 0xff7ab8, add: 0, g: 3 });
      if (q.k === Ob.Shock && Math.random() < 0.7) this.dust(x, 1, -dir, 0.8);
    });
    for (const [i, e] of this.objs) if (i >= list.length) { this.give(e); this.objs.delete(i); } void prevX;
  }
  clear() { for (const [, e] of this.objs) this.give(e); this.objs.clear(); }
  // things that fly around are made while the fight loads and used again and again
  private pool = new Map<number, THREE.Group[]>();
  private take(k: number) { const g = this.pool.get(k)?.pop() ?? this.build(k); g.visible = true; return g; }
  private give(e: { k: number; g: THREE.Group }) { e.g.removeFromParent(); const l = this.pool.get(e.k); if (l) l.push(e.g); else this.pool.set(e.k, [e.g]); }
  stock(ids: string[]) { for (const id of ids) for (const k of THROWS[id] ?? []) if (!this.pool.get(k)?.length) this.give({ k, g: this.build(k) }); }
  /** puts everything into the scene, unseen, so that the graphics chip can prepare for it */
  lay(on: boolean) { for (const l of this.pool.values()) for (const g of l) if (on) { g.visible = false; this.group.add(g); } else g.removeFromParent(); }
  empty() { this.clear(); for (const l of this.pool.values()) l.forEach(free); this.pool.clear(); }
}

/** what each fighter throws or leaves on the floor */
const THROWS: Record<string, number[]> = { joule: [Ob.Bolt], broth: [Ob.Soup], terminus: [Ob.Shock], suds: [Ob.Bubble, Ob.Sign], sameday: [Ob.Parcel], lullaby: [Ob.Wave, Ob.Speaker, Ob.Pulse], brine: [Ob.Ice], latch: [Ob.Door], bramble: [Ob.Pollen, Ob.Thorn, Ob.Vines], dirtnap: [Ob.Ghost, Ob.Hand], curfew: [Ob.Clock] };

// ------------------------------------------------------------------------------------------------ finishers
/** One set piece per fighter, driven by the frame counter of the finisher */
const group3 = (o: THREE.Object3D, k: number) => { const g = new THREE.Group(); o.scale.setScalar(k); g.add(o); return g; };
export class Spectacle {
  readonly group = new THREE.Group(); private id = ''; private parts: THREE.Object3D[] = []; private fired = 0;
  constructor(private fx: Fx) { this.group.visible = false; }
  private kit = new Map<string, THREE.Object3D[]>();
  /** builds the props of these fighters before the fight starts */
  prepare(ids: string[]) { for (const id of ids) if (!this.kit.has(id)) { this.start(id); this.stop(); } }
  lay(on: boolean) { for (const l of this.kit.values()) for (const o of l) if (on) this.group.add(o); else o.removeFromParent(); }
  empty() { this.stop(); for (const l of this.kit.values()) l.forEach(free); this.kit.clear(); }
  start(id: string) { this.stop(); this.id = id; this.fired = 0; this.group.visible = true; const ready = this.kit.get(id); if (ready) { this.parts = ready; for (const o of ready) this.group.add(o); } else { this.make(id); this.kit.set(id, this.parts); } }
  private make(id: string) {
    const add = <T extends THREE.Object3D>(o: T) => (this.group.add(o), this.parts.push(o), o);
    const text = (t: string, font: string, c: string, glow: string, w = 1024, h = 320) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = glow; for (const b of [60, 34, 16]) { g.shadowBlur = b; g.fillStyle = c; g.fillText(t, w / 2, h / 2); } return new THREE.Mesh(new THREE.PlaneGeometry(w / 180, h / 180), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); };
    if (id === 'joule') { add(text('OPEN', '190px BungeeInline', '#ffd0ec', '#ff3fa4')).position.set(0, 2.4, -1.6); add(text('ALL NIGHT', '120px BungeeInline', '#ffe6c8', '#ff7a1a')).position.set(0, 1.5, -1.6); add(SP.signBoard(5.2, 2.3, 0xff3fa4, 0xffa23a)).position.set(0, 1.98, -1.74); }
    else if (id === 'broth') add(SP.bigBowl());
    else if (id === 'terminus') { add(SP.tram()); add(glowSprite(0xfff1c0, 4, 0.9)); }
    else if (id === 'velvet') { for (const s of [-1, 1] as const) add(SP.curtain(s)).position.set(s * 5, 2.5, -1.9); const cone = add(new THREE.Mesh(new THREE.ConeGeometry(1.7, 6, 30, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe6b8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); cone.position.y = 3; add(SP.valance()).position.set(0, 4.9, -1.75); }
    else if (id === 'brine') { const t = add(PROPS.tuna()); t.scale.setScalar(3.5); t.rotation.order = 'ZYX'; }
    else if (id === 'lullaby') { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const b = add(SP.speaker(i)); b.position.set(s * 2.6, 0.6 + i * 1.22, -1.7); b.rotation.y = -s * 0.32; } }
    else if (id === 'latch') { for (let i = 0; i < 7; i++) add(SP.door(i)); }
    else if (id === 'bramble') { for (let i = 0; i < 9; i++) add(SP.bloom(i)).position.set(Math.cos(i * 0.7) * (1 + (i % 3) * 0.7), 0.06, Math.sin(i * 0.7) * 0.8 - 0.4); }
    else if (id === 'dirtnap') { add(SP.grave()).position.z = -0.9; }
    else if (id === 'curfew') { add(SP.clock()).position.set(0, 2.25, -1.8); }
    else if (id === 'sameday') { for (let i = 0; i < 16; i++) add(SP.parcel(i)); }
    else if (id === 'suds') { const w = add(SP.wave()); w.name = 'wave'; }
    else if (id === 'stat') { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d')!; g.shadowColor = '#7dff3a'; g.shadowBlur = 26; g.strokeStyle = '#e8ffd0'; g.lineWidth = 11; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 140); for (let i = 0; i < 4; i++) { const x = i * 256; for (const [a, b] of [[60, 140], [84, 112], [104, 140], [122, 154], [142, 18], [164, 232], [184, 140], [214, 116], [236, 140], [256, 140]]) g.lineTo(x + a, b); } g.stroke(); const m = add(new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); m.position.set(0, 1.9, -1.6); }
  }
  /** k = frame of the finisher, dur = its length, x = between the fighters, face = attack direction */
  update(k: number, dur: number, x: number, vx: number, face: number, time: number, dt: number) {
    if (!this.id) return; const g = this.group, p = this.parts, t = k / dur, id = this.id; g.position.x = id === 'terminus' || id === 'suds' ? 0 : x; const io = (v: number) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    const op = (o: THREE.Object3D, v: number) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; m.opacity = v; };
    if (id === 'joule') { p.forEach((o, i) => { if (i < 2) op(o, t > 0.1 + i * 0.12 ? (Math.sin(time * 60 + i) > -0.4 || t > 0.4 ? 1 : 0.15) : 0); }); const e = io(t / 0.09) * (1 - io((t - 0.94) / 0.06)); p[2].position.y = 1.98 + (1 - e) * 3; p[2].scale.setScalar(Math.max(0.001, e)); }
    else if (id === 'stat') { op(p[0], 0.9 * Math.min(1, t * 6)); p[0].position.x = Math.sin(time * 2) * 0.3; }
    else if (id === 'broth') { const b = p[0], u = Math.max(0, Math.min(1, (t - 0.5) / 0.13)), f = u * u, spill = b.getObjectByName('spill')!; b.position.set(vx - x + face * 0.44, 6.4 * (1 - f), 0); b.visible = t > 0.5; const since = Math.max(0, k - dur * 0.63); b.rotation.z = u < 1 ? 0.22 * (1 - u) : 0.05 * Math.sin(since * 0.9) * Math.exp(-since * 0.06) + (this.fx.shake > 0.1 ? 0.02 * Math.sin(time * 70) : 0); spill.scale.setScalar(Math.max(0.001, io(since / 14))); if (u >= 1 && !this.fired) { this.fired = 1; this.fx.shake = 0.5; this.fx.burst(vx, 0.3, 'fire', 34, 7, 1.2); this.fx.dust(vx, 18, 0, 2); this.fx.ring(vx, 0.05, 0xffb04a, 5, 0.5); } if (u >= 1 && Math.random() < 0.35) this.fx.parts.add({ x: vx + (Math.random() - 0.5) * 2.4, y: 0.2 + Math.random(), vy: 0.9, s0: 0.3, s1: 1, life: 1.1, tile: T.puff, color: 0xffe2c0, a: 0.2, add: 0.3 }); }
    else if (id === 'terminus') { const q = (t - 0.5) / 0.3; const px = vx + face * (-13 + 26 * q); p[0].position.set(px, 0, -0.25); p[0].visible = q > 0 && q < 1.05; p[1].visible = p[0].visible; p[1].position.set(px + face * 4.7, 1, 0.75); if (q > 0.35 && !this.fired) { this.fired = 1; this.fx.shake = 0.5; this.fx.burst(vx, 1, 'heavy', 40, 9); this.fx.dust(vx, 16, face, 2); } }
    else if (id === 'velvet') { const c = io(t / 0.16) - io((t - 0.86) / 0.14); p[0].position.x = -5.4 + 3.05 * c; p[1].position.x = 5.4 - 3.05 * c; p[3].position.y = 6.2 - 1.3 * c; p[2].position.x = vx - x; op(p[2], 0.1 + 0.1 * Math.sin(time * 20) * (t > 0.2 ? 1 : 0)); }
    else if (id === 'brine') { const u = Math.max(0, Math.min(1, (t - 0.58) / 0.12)), f = u * u, since = Math.max(0, k - dur * 0.7), a = 1.0 + 0.09 * Math.sin(since * 0.55) * Math.exp(-since * 0.07), far = 1.24 * 3.5 + 8 * (1 - f); /* it dives in head first over the fisherman */ p[0].visible = u > 0; p[0].position.set(vx - x + face * (0.12 - Math.cos(a) * far), 0.6 + Math.sin(a) * far, 0.16); p[0].rotation.set(0, face * (1.35 + 0.5 * (1 - f)), Math.atan2(-face * Math.cos(a), -Math.sin(a))); if (f >= 1 && !this.fired) { this.fired = 1; this.fx.shake = 0.5; this.fx.burst(vx, 0.7, 'ice', 40, 7, 1.3); this.fx.crack(vx); } }
    else if (id === 'lullaby') p.forEach((o, i) => { const e = io((t - (i % 3) * 0.05) / 0.12); const b = Math.pow(1 - ((time * 4) % 1), 2); o.scale.setScalar(Math.max(0.001, e * (1 + 0.035 * b))); o.children[0].position.z = 0.07 * b * Math.sin(time * 90); if (Math.random() < 0.05 && t > 0.15) this.fx.icon(x + (i < 3 ? -2.3 : 2.3), 1 + (i % 3), T.note, i % 2 ? 0x5ef2ff : 0xb06bff, 0.4, 1.4); });
    else if (id === 'latch') p.forEach((o, i) => { const a = time * 1.6 + (i / p.length) * 6.283, e = io((t - i * 0.03) / 0.1) * (1 - io((t - 0.9) / 0.1)); o.position.set(vx - x + Math.cos(a) * 1.9, 1.15 + 0.12 * Math.sin(time * 5 + i), Math.sin(a) * 1.2 - 0.3); o.rotation.y = -a + Math.PI / 2; o.scale.setScalar(Math.max(0.001, e)); });
    else if (id === 'bramble') p.forEach((o, i) => { const e = io((t - 0.1 - i * 0.05) / 0.16) * (1 - io((t - 0.92) / 0.08)); o.scale.setScalar(Math.max(0.001, e * (1 + (i % 3) * 0.3))); o.rotation.y = time + i; if (Math.random() < 0.06 && e > 0.5) this.fx.icon(x + o.position.x, 0.6, T.petal, 0xff7ab8, 0.2, 1.8); });
    else if (id === 'dirtnap') { p[0].position.x = vx - x + face * 0.2; p[0].position.y = -2.2 + 2.2 * io((t - 0.12) / 0.16); if (Math.random() < 0.3) this.fx.icon(vx + (Math.random() - 0.5) * 2.6, 0.2, T.ghost, 0x9dffb8, 0.34, 2.2, 1.1); }
    else if (id === 'curfew') { const e = io(t / 0.12) * (1 - io((t - 0.94) / 0.06)); const c = p[0]; c.scale.setScalar(Math.max(0.001, e)); const n = t * 13, a = -(Math.floor(n) + io((n % 1) * 5)) * (6.283 / 12); c.getObjectByName('min')!.rotation.z = a - 0.012 * Math.sin(time * 60) * Math.exp(-(n % 1) * 7); c.getObjectByName('hour')!.rotation.z = a / 12 - 0.1; }
    else if (id === 'sameday') p.forEach((o, i) => { const q = (t * 3.2 + i * 0.137) % 1; o.visible = t > 0.12 && t < 0.92; o.position.set(vx - x + Math.sin(i * 2.4) * 1.1 * (1 - q * 0.6), 5.2 - 4.8 * q, Math.cos(i * 1.9) * 0.5); o.rotation.set(time * 5 + i, time * 4 + i * 2, 0); });
    else if (id === 'suds') { const w = p[0] as THREE.Mesh, u = (w.material as THREE.ShaderMaterial).uniforms; u.a.value = io(t / 0.12) * (1 - io((t - 0.86) / 0.14)); w.position.set(x + face * (-8 + 13 * t), 0, 0.1); w.scale.set(face, 0.82 + 0.1 * Math.sin(time * 4), 1); if (Math.random() < 0.5) this.fx.icon(w.position.x + (Math.random() - 0.5) * 3, 0.4 + Math.random() * 1.8, T.bubble, 0xcdf2ff, 0.4, 2, 1); }
    void dt;
  }
  stop() { for (const o of this.parts) o.removeFromParent(); this.parts = []; this.id = ''; this.group.visible = false; }
  get active() { return this.id !== ''; }
}
