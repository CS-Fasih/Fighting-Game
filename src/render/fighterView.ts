import * as THREE from 'three';
import { INTRO_FIRST } from '../sim/engine';
import { ROSTER } from '../sim/roster';
import { BEAT } from '../sim/traits';
import { M, St, type Fighter, type Match, type Move } from '../sim/types';
import { CLIPS, THROWS, type Clip } from './clips';
import { LOOKS, type Look } from './looks';
import { FighterModel, type FighterAsset } from './model';
import { BASE, POSE_KEYS, clonePose, lerpPose, setPose, type Pose, type PosePart } from './pose';
import { PROPS, glowSprite, neonCoil } from './props';
import { light } from './toon';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const out = (t: number) => 1 - (1 - t) * (1 - t);
const inn = (t: number) => t * t * (0.35 + 0.65 * t);
const io = (t: number) => t * t * (3 - 2 * t);
const turn = (v: number) => Math.round(v / 360) * 360;

type Key = { t: number; p: Pose; e: (t: number) => number };

/** Draws one fighter: reads the simulation state, never writes to it. */
export class FighterView {
  readonly model: FighterModel;
  readonly group = new THREE.Group();
  readonly look: Look;
  readonly id: string;
  private cur = clonePose(BASE); private goal = clonePose(BASE); private from = clonePose(BASE); private stance: Pose; private tmp = clonePose(BASE);
  private lastKey = ''; private blend = 1; private blendLen = 0.07; private clock = Math.random() * 9;
  private tool: THREE.Group | null = null; private toolName = ''; private toolCache: Record<string, THREE.Group> = {};
  private paddles: THREE.Group[] = []; private wokBack: THREE.Group | null = null;
  private glow: THREE.Sprite; private ice: THREE.Mesh; private bubble: THREE.Mesh; private coils: THREE.Group[] = []; private cups: THREE.Sprite[] = [];
  private flash = 0; private flashColor = new THREE.Color(1, 1, 1); private keys: Key[] = [];
  /** world positions of the limb ends, for trails and effects */
  readonly tips = { l: new THREE.Vector3(), r: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), w: new THREE.Vector3(), wm: new THREE.Vector3(), lm: new THREE.Vector3(), rm: new THREE.Vector3(), am: new THREE.Vector3(), bm: new THREE.Vector3(), chest: new THREE.Vector3(), head: new THREE.Vector3() };
  trail: { limb: 'l' | 'r' | 'a' | 'b' | 'w'; on: boolean } = { limb: 'r', on: false };
  zOff = 0; hidden = false; readonly shadow: THREE.Mesh;
  private legRun = 0; private lastX = 0;

  constructor(asset: FighterAsset, readonly c: number, tex?: THREE.Texture, handColor?: THREE.ColorRepresentation) {
    const d = ROSTER[c]; this.id = d.id; this.look = LOOKS[d.id];
    this.model = new FighterModel(asset, tex, handColor ?? asset.meta.hand, d.power >= 107 ? 1.16 : 1);
    this.stance = setPose(clonePose(BASE), BASE, this.look.stance);
    setPose(this.cur, this.stance); setPose(this.from, this.stance);
    this.group.add(this.model.group);
    const rig = this.model.rig, J = asset.meta.joints;
    this.glow = glowSprite(d.accent, 2.6, 0); this.glow.position.y = J.chest[1] * 0.8; this.glow.position.z = -0.25; this.group.add(this.glow);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.62, color: 0x05030f })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 1;
    this.ice = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1).scale(0.85, 1.35, 0.8), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false })); this.ice.position.y = 0.92; this.ice.visible = false; this.group.add(this.ice);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.0, 28, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: light.uTime }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float t;varying vec3 n,v;void main(){float f=1.-abs(dot(n,v));vec3 c=.5+.5*cos(6.28*(f*1.4+vec3(0.,.33,.67))+t*2.);gl_FragColor=vec4(c*pow(f,2.2)*.9+pow(max(dot(n,normalize(vec3(-.4,.7,.6))),0.),40.),1.);}' })); this.bubble.visible = false; this.bubble.position.y = 0.95; this.group.add(this.bubble);

    // always-worn gear
    const on = (bone: string, o: THREE.Object3D) => rig.bones[rig.index(bone)].add(o);
    if (d.id === 'joule') for (const S of ['L', 'R'] as const) {
      const a = new THREE.Vector3(...J['fore' + S]), b = new THREE.Vector3(...J['hand' + S]); const g = neonCoil(S === 'L' ? 0xff7a1a : 0xff3fa4, 0.17, 0.058);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.position.copy(b.sub(a).multiplyScalar(0.66)); const s = glowSprite(S === 'L' ? 0xff7a1a : 0xff3fa4, 0.5, 0.5); g.add(s); g.userData.sprite = s; on('fore' + S, g); this.coils.push(g);
    }
    if (d.id === 'lullaby') { const h = PROPS.headphones(); const top = J.top[1] - J.head[1]; h.position.set(0, top * 0.46, 0); h.scale.setScalar(top * 3.6); on('head', h); for (const x of [-0.2, 0.2]) { const s = glowSprite(0x5ef2ff, 0.34, 0.5); s.position.set(x, 0, 0); h.add(s); this.cups.push(s); } }
    if (d.id === 'sameday') { const b = PROPS.bag(); b.position.set(-0.17, 0.06, 0.13); b.rotation.set(0.1, -0.5, 0.12); on('hips', b); }
    if (d.id === 'broth') { this.wokBack = PROPS.wok(); this.wokBack.position.set(0, 0.0, -0.3); this.wokBack.rotation.x = 0; this.wokBack.rotation.y = Math.PI; on('chest', this.wokBack); }
    if (d.id === 'stat') for (const S of ['L', 'R']) { const p = PROPS.paddles(); p.visible = false; const a = new THREE.Vector3(...J['hand' + S]), b = new THREE.Vector3(...J['tip' + S]); p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); on('hand' + S, p); this.paddles.push(p); }
  }

  hit(color: THREE.ColorRepresentation = 0xffffff, amount = 1) { this.flash = amount; this.flashColor.set(color); }

  // ------------------------------------------------------------------------------------------------ poses

  private put(t: number, part: PosePart | null, e: (t: number) => number, base = this.stance) {
    const prev = this.keys[this.keys.length - 1]?.p; const p = setPose(clonePose(base), base, part ?? undefined);
    if (prev) { if (part?.spin === undefined) p.spin = turn(prev.spin); if (part?.flip === undefined) p.flip = turn(prev.flip); }
    this.keys.push({ t, p, e });
  }
  private sample(t: number, o: Pose) {
    const k = this.keys; let i = 0; while (i < k.length - 1 && t >= k[i + 1].t) i++;
    if (i >= k.length - 1) return setPose(o, k[k.length - 1].p);
    const a = k[i], b = k[i + 1]; return lerpPose(o, a.p, b.p, b.e(clamp01((t - a.t) / Math.max(1e-3, b.t - a.t))));
  }

  /** place wind-up, contact and follow-through on the move's frame data */
  private attack(m: Move, clip: Clip, k: number, o: Pose, base: Pose) {
    this.keys.length = 0;
    const h0 = m.hits[0], hl = m.hits[m.hits.length - 1];
    const cue = m.on ? Math.min(...Object.keys(m.on).map(Number)) : 0;
    const at = m.grab ? h0.at : h0 ? h0.at : m.parry ? 5 : cue || Math.round(m.total * 0.35), end = hl ? hl.at + hl.len : at + 3, T = m.total;
    this.put(0, null, io, base);
    this.put(Math.max(1.5, at * 0.52), clip.w, out, base);
    for (const [f, p] of clip.extra ?? []) if (f * T < at - 1) this.put(f * T, p, io, base);
    this.put(Math.max(2.5, at - 0.6), clip.c, inn, base);
    const hold = end + (T - end) * (clip.hold ?? 0.08);
    this.put(hold, clip.c, io, base);
    if (clip.f) this.put(hold + Math.min(9, (T - hold) * 0.42), { ...clip.c, ...clip.f }, out, base);
    for (const [f, p] of clip.extra ?? []) if (f * T > hold + 2) this.put(f * T, { ...p }, io, base);
    this.put(T, null, io, base);
    this.sample(k, o);
    if (clip.run && m.go) for (const [a, b] of m.go) if (k > a && k < Math.min(b, at - 2) && b - a > 8) this.runLegs(o, k * 0.62, 1);
    this.trail.limb = clip.trail || 'r'; this.trail.on = !!clip.trail && k > at * 0.55 && k < end + 5;
  }

  private runLegs(o: Pose, p: number, amt: number) {
    const s = Math.sin(p), c = Math.cos(p);
    o.ax += (0.1 + 0.5 * s - o.ax) * amt; o.ay += (Math.max(0, c) * 0.42 - o.ay) * amt; o.bx += (-0.02 - 0.5 * s - o.bx) * amt; o.by += (Math.max(0, -c) * 0.42 - o.by) * amt; o.ap = 20 + 20 * Math.max(0, c); o.bp = 20 + 20 * Math.max(0, -c); o.hw = 76; o.hy = 0.86 + 0.04 * Math.abs(c); o.az = -0.06; o.bz = 0.06;
  }

  private setTool(name: string) {
    if (name === this.toolName) return; if (this.tool) this.tool.visible = false; this.toolName = name; this.tool = null;
    if (name && PROPS[name]) { this.tool = this.toolCache[name] ??= PROPS[name](); if (!this.tool.parent) this.group.add(this.tool); this.tool.visible = true; }
  }

  private statePose(s: Match, f: Fighter, o: Fighter, a: number, g: Pose): string {
    const L = this.look, st = f.st, k = f.sf + a - 1, B = this.stance; let key = 's' + st;
    const breathe = this.clock * L.tempo * 3.2, bob = Math.sin(breathe * (L.bounce > 0.025 ? 2 : 1)) * L.bounce, sw = Math.sin(breathe * 0.5) * L.sway;
    this.trail.on = false;
    const idle = () => { setPose(g, B); g.hy += bob - Math.abs(L.bounce) * 0.6; g.ly += bob * 1.4; g.ry += bob * 1.2 + Math.sin(breathe + 1) * 0.008; g.cw += sw; g.hw += sw * 0.6; g.nw += sw * 0.4; g.lx += Math.sin(breathe * 0.9) * 0.012; };
    const crouch = (): PosePart => ({ hy: 0.52, hl: 8, cl: 22, nl: 8, ax: 0.42, bx: -0.38, ak: 26, bk: 40, lx: B.lx * 0.9, ly: B.ly + 0.02, rx: B.rx, ry: B.ry });
    const lying = (): PosePart => ({ flip: 90, hy: 0.96, lift: -0.88, hw: 34, cw: 24, nw: 10, cl: 0, hl: 0, lx: 0.1, ly: 0.35, lz: -0.6, le: 90, rx: 0.1, ry: 0.4, rz: 0.55, re: 90, ax: 0.22, ay: 0.02, bx: 0.02, by: 0, ak: 40, bk: 40, ap: 10, bp: 10 });
    switch (st) {
      case St.Idle: case St.Bench: idle(); break;
      case St.WalkF: case St.WalkB: {
        idle(); const p = this.legRun, dir = st === St.WalkF ? 1 : -1, sn = Math.sin(p), cs = Math.cos(p);
        g.ax += 0.13 * sn; g.ay = Math.max(0, cs * dir) * 0.09; g.bx += 0.13 * Math.sin(p - 2.2); g.by = Math.max(0, Math.cos(p - 2.2) * dir) * 0.09; g.hy -= 0.015 + 0.015 * Math.abs(cs); g.cl += dir * 3; g.hx += dir * 0.02; break;
      }
      case St.Crouch: idle(); { const e = out(clamp01(k / 6)); lerpPose(g, g, setPose(this.tmp, B, crouch()), e); g.hy += bob * 0.4; } break;
      case St.DashF: idle(); this.runLegs(g, k * 0.6, clamp01(k / 3)); g.cl = 24; g.hx = 0.1; g.nl = 12; g.lx *= 0.9; g.rx *= 0.8; break;
      case St.DashB: { idle(); const e = Math.sin(clamp01(k / 18) * Math.PI); g.lift = 0.08 * e; g.cl = -8 * e + B.cl; g.hy -= 0.08 * e; g.ax += 0.16 * e; g.ay = 0.14 * e; g.bx -= 0.1 * e; g.by = 0.05 * e; break; }
      case St.Side: { idle(); const e = Math.sin(clamp01(k / 22) * Math.PI); g.hy -= 0.13 * e; g.ct = (f.r3 ? 18 : -18) * e; g.ht = (f.r3 ? 8 : -8) * e; g.cl += 8 * e; g.ay = 0.09 * Math.abs(Math.sin(k * 0.45)); g.by = 0.09 * Math.abs(Math.cos(k * 0.45)); g.hw += 22 * e; break; }
      case St.PreJump: case St.Land: setPose(g, B, { hy: 0.62, cl: 18, lx: 0.2, ly: -0.3, rx: 0.1, ry: -0.3 }); break;
      case St.Air: { const up = clamp01(f.vy / 1000 * 0.5 + 0.5); setPose(g, B, { hy: 0.96, ax: 0.2, ay: 0.2 + 0.36 * up, bx: -0.24, by: 0.12 + 0.3 * up, ap: 34, bp: 44, cl: 10, lx: 0.46, ly: 0.1 + 0.3 * (1 - up), rx: 0.2, ry: 0.1 + 0.4 * (1 - up) }); break; }
      case St.Atk: {
        const m = ROSTER[f.c].moves[f.mv]; key = 'm' + f.n; if (!m) { idle(); break; }
        const clip = CLIPS[m.anim] ?? CLIPS.jab; const base = m.air ? setPose(this.from2, B, { hy: 0.96, ax: 0.2, ay: 0.4, bx: -0.24, by: 0.3, ap: 34, bp: 44, cl: 10 }) : B;
        this.attack(m, clip, f.mf + a - 1, g, base);
        if (m.anim === 'dig' && f.mf > 14 && f.mf < 47) { g.lift = -2.6; }
        if (m.anim === 'tele' && f.mf > 9 && f.mf < 16) g.lift = -4;
        break;
      }
      case St.BlockS: case St.BlockC: {
        const e = out(clamp01(k / 3)), sh = Math.max(0, 1 - k / 9); idle(); const low = st === St.BlockC;
        lerpPose(g, g, setPose(this.tmp, B, { ...(low ? crouch() : { hy: 0.86 }), lx: 0.46, ly: 0.22, lz: 0.24, le: 64, rx: 0.42, ry: 0.24, rz: -0.12, re: 64, cl: (low ? 16 : -3) - 8 * sh, hx: -0.05 - 0.05 * sh, nl: 12 }), e); break;
      }
      case St.HitS: case St.HitC: {
        const n = Math.max(12, f.stun + f.sf), e = Math.min(1, k / 2.2) * (1 - io(clamp01((k - n * 0.35) / (n * 0.6)))), w = 0.7 + f.hs * 0.24; idle(); if (st === St.HitC) lerpPose(g, g, setPose(this.tmp, B, crouch()), 1);
        const p: PosePart = f.hl === 0 ? { cl: g.cl - 26 * w, nl: g.nl - 38 * w, nw: g.nw + 24, cw: g.cw - 16, hl: -6, hx: -0.1 * w, lx: 0.2, ly: -0.14, rx: 0.02, ry: -0.24, hy: g.hy - 0.03 } : f.hl === 1 ? { cl: g.cl + 32 * w, nl: g.nl + 24, hx: -0.2 * w, hy: g.hy - 0.09, lx: 0.46, ly: -0.2, rx: 0.42, ry: -0.24, hl: 8 } : { hy: g.hy - 0.13, ay: 0.1, ax: 0.16, cl: g.cl + 18, hl: 10, nl: 20, lx: 0.4, ly: -0.3 };
        lerpPose(g, g, setPose(this.tmp, g, p), e); key = 'h' + f.combo + '.' + st; break;
      }
      case St.AirHit: case St.Ko: {
        if (f.y <= 0 && st === St.Ko && f.sf > 6) { setPose(g, B, lying()); key = 'ko'; break; }
        const v = clamp01(0.5 - f.vy / 1500), spinny = f.used & 4 ? 1 : 0;
        setPose(g, B, { flip: 34 + 60 * v + spinny * 14, hy: 0.92, lift: -0.2 * v, hw: 40, cw: 36, nw: 24, cl: 8 - 18 * v, nl: -18, lx: 0.66, ly: 0.5 - 0.2 * v, lz: -0.3, rx: 0.56, ry: 0.4, rz: 0.4, ax: 0.5, ay: 0.28, bx: 0.14, by: 0.3, ap: 30, bp: 40, ak: 20, bk: 40 }); key = 'air' + f.combo; break;
      }
      case St.Down: { setPose(g, B, lying()); if (k < 7) g.lift += Math.sin(clamp01(k / 7) * Math.PI) * 0.09; break; }
      case St.GetUp: {
        this.keys.length = 0; this.put(0, lying(), io);
        if (f.r2) { const d = f.r2 < 0 ? 1 : -1; this.put(9, { flip: d > 0 ? 230 : -120, hy: 0.6, lift: -0.36, cl: 44, nl: 30, ax: 0.2, ay: 0.4, bx: 0.1, by: 0.4, lx: 0.3, ly: -0.4, rx: 0.3, ry: -0.4 }, io); this.put(17, { flip: d > 0 ? 360 : -360, ...crouch() }, out); }
        else { this.put(8, { flip: 44, hy: 0.5, lift: -0.28, cl: 26, rx: -0.4, ry: -0.7, ax: 0.44, bx: -0.1, by: 0.06 }, io); this.put(15, { flip: 0, ...crouch() }, out); }
        this.put(22, null, io); this.sample(k, g); break;
      }
      case St.Splat: setPose(g, B, { flip: -6, hy: 0.96, hw: 52, cw: 50, nw: 20, cl: -8, nl: -16, lx: -0.3, ly: 0.36, lz: -0.72, le: 90, rx: -0.3, ry: 0.36, rz: 0.72, re: 90, ax: 0.1, ay: 0.06, bx: -0.12, by: 0.1, bk: 50, ak: 40 }); break;
      case St.Crumple: {
        const n = f.stun + f.sf; this.keys.length = 0; this.put(0, { cl: 30, nl: 26, hx: -0.12, hy: 0.84, lx: 0.4, ly: -0.3, rx: 0.4, ry: -0.3 }, io); this.put(n * 0.35, { hy: 0.42, cl: 34, nl: 34, ax: 0.18, bx: -0.24, by: 0.03, ak: 20, lx: 0.2, ly: -0.7, rx: 0.2, ry: -0.7 }, io); this.put(n * 0.72, { hy: 0.4, cl: 20, nl: 40, ax: 0.18, bx: -0.24, by: 0.03, lx: 0, ly: -0.8, rx: 0, ry: -0.8 }, io); this.put(n, lying(), inn); this.sample(k, g); break;
      }
      case St.Grab: case St.Grabbed: { this.throwPose(s, f, o, a, g); key = 'g' + (st === St.Grab ? f.n : o.n); break; }
      case St.TagOut: setPose(g, B, { hy: 0.9, cl: -4, ax: 0.34, ay: 0.24, bx: -0.2, by: 0.3, ap: 30, bp: 40, lx: 0.7, ly: 0.3, rx: 0.1, ry: 0.5 }); break;
      case St.TagIn: idle(); this.runLegs(g, k * 0.7, 1); g.cl = 30; g.nl = 14; g.hx = 0.1; g.rx = -0.2; g.ry = -0.2; if (k > f.guardT - 3) lerpPose(g, g, B, 0.5); break;
      case St.Frozen: return this.lastKey;
      case St.Asleep: idle(); { const z = Math.sin(this.clock * 2.4); setPose(g, B, { hy: 0.86 + 0.01 * z, cl: 24 + 3 * z, nl: 46 + 4 * z, hw: 40, cw: 36, nw: 24, lx: 0.1, ly: -0.94, rx: 0.06, ry: -0.94, ax: 0.2, bx: -0.2, hx: 0.02 * z }); } break;
      case St.Bubble: setPose(g, B, { flip: k * 2.6, hy: 0.62, cl: 40, nl: 34, ax: 0.24, ay: 0.3, bx: 0.1, by: 0.26, lx: 0.4, ly: -0.3, lz: 0.2, rx: 0.4, ry: -0.3, rz: -0.2, lift: 0.1 }); break;
      case St.Rooted: idle(); { const z = Math.sin(this.clock * 17); g.cw += z * 14; g.cl += 14; g.hy -= 0.08; g.lx = 0.5 + z * 0.2; g.rx = 0.4 - z * 0.2; g.ly = -0.2; g.ry = -0.2; g.nw += z * 10; } break;
      case St.Cine: this.cine(s, f, o, a, g); key = f.mv >= 0 ? 'c' + Math.floor(f.sf / 9) : 'cv'; break;
      case St.Win: { idle(); const e = io(clamp01((k - 14) / 24)); lerpPose(g, g, setPose(this.tmp, B, L.win[0]), e); g.hy += bob * 0.4 * e; g.ly += bob * e; g.ry += bob * e; break; }
      case St.Intro: {
        idle(); if (s.round === 1 && L.intro.length) { const T = INTRO_FIRST, p = s.pf + a; const e0 = 1 - io(clamp01((p - T * 0.46) / 22)), e1 = io(clamp01((p - T * 0.5) / 20)) * (1 - io(clamp01((p - T * 0.8) / 18))); lerpPose(g, g, setPose(this.tmp, B, L.intro[0]), e0); if (L.intro[1]) lerpPose(g, g, setPose(this.tmp, B, L.intro[1]), e1); } break;
      }
      default: idle();
    }
    return key;
  }
  private from2 = clonePose(BASE);

  private throwPose(s: Match, f: Fighter, o: Fighter, a: number, g: Pose) {
    const atk = f.st === St.Grab ? f : o, m = ROSTER[atk.c].moves[atk.mv]; const ks = THROWS[m?.grab?.anim ?? 'slamT'], dur = m?.grab?.dur ?? 56;
    const t = clamp01((atk.sf + a - 1) / dur); let i = 0; while (i < ks.length - 2 && t >= ks[i + 1].t) i++;
    const A = ks[i], Bk = ks[i + 1], e = io(clamp01((t - A.t) / (Bk.t - A.t)));
    if (f.st === St.Grab) { this.keys.length = 0; for (const q of ks) this.put(q.t, q.a, io); this.put(1.3, null, io); this.sample((f.sf + a - 1) / dur, g); }
    else {
      const flip = A.flip + (Bk.flip - A.flip) * e; setPose(g, this.stance, { flip, spin: (A.spin ?? 0) + ((Bk.spin ?? 0) - (A.spin ?? 0)) * e, hy: 0.95, cl: 8, nl: 10, hw: 40, cw: 36, nw: 24, lx: 0.4, ly: 0.1, lz: -0.3, rx: 0.4, ry: 0.1, rz: 0.4, ax: 0.2, ay: 0.12 * Math.min(1, Math.abs(flip) / 40), bx: -0.04, by: 0.16 * Math.min(1, Math.abs(flip) / 40), ap: 30, bp: 30 });
      this.grabX = A.dx + (Bk.dx - A.dx) * e; this.grabY = A.dy + (Bk.dy - A.dy) * e; g.lift = -0.0;
    }
  }
  private grabX = 0; private grabY = 0;

  /** finisher choreography */
  private cine(s: Match, f: Fighter, o: Fighter, a: number, g: Pose) {
    const atk = f.mv >= 0 && ROSTER[f.c].moves[f.mv]?.super ? f : o, m = ROSTER[atk.c].moves[atk.mv], c = m?.super; const me = atk === f; if (!c) { setPose(g, this.stance); return; }
    const k = atk.sf + a - 1, every = Math.floor((c.dur - 24) / c.hits), n = Math.floor((k - 14) / every), ph = ((k - 14) % every) / every, last = n >= c.hits - 1;
    if (me) {
      const seq = m.anim === 'super1' ? ['cross', 'mid', 'hook', 'elbow', 'round', 'jab', 'knee', 'spinfist'] : m.anim === 'super2' ? ['hook', 'rhook', 'body', 'overhand', 'upper'] : ['castU', 'cast2', 'castU'];
      const tool = this.look.tool ? ['wH', 'wV', 'wB', 'wU', 'wT'] : null; const nm = last ? (this.look.tool ? 'wV' : m.anim === 'super3' ? 'castD' : m.anim === 'super2' ? 'slam2' : 'upper') : (tool && m.anim !== 'super1' ? tool : seq)[Math.max(0, n) % (tool && m.anim !== 'super1' ? tool.length : seq.length)];
      const clip = CLIPS[nm]; const t = k < 14 ? 0 : last ? clamp01((k - 14 - (c.hits - 1) * every) / every) : ph;
      const w = setPose(this.tmp, this.stance, clip.w), q = clonePose(w); setPose(q, this.stance, clip.c); if (clip.c.spin) { q.spin = 0; w.spin = 0; }
      if (k < 14) setPose(g, this.stance, { hy: 0.8, cl: 20, lx: 0.4, rx: 0.3 }); else lerpPose(g, w, q, t < 0.7 ? io(clamp01(t / 0.62)) : 1 - 0.5 * io((t - 0.7) / 0.3)); this.trail.limb = clip.trail || 'r'; this.trail.on = t > 0.2 && t < 0.95 && !!clip.trail;
      if (k > c.dur - 14) lerpPose(g, g, setPose(this.tmp, this.stance, this.look.win[0]), 0.4);
    } else {
      const w = k < 14 ? 0 : 1 - ph, sg = n % 2 ? 1 : -1; const lift = m.anim === 'super2' && n >= 1 ? 0.12 : 0;
      setPose(g, this.stance, { cl: (n % 3 === 0 ? -34 : 26) * w + 6, nl: (n % 3 === 0 ? -40 : 28) * w, nw: 30 + 30 * sg * w, cw: 40 + 26 * sg * w, hx: -0.12 * w, hy: 0.84 - 0.08 * w, lx: 0.2 + 0.4 * w, ly: -0.3 + 0.3 * w, lz: -0.3 * w, rx: 0.1 + 0.4 * w, ry: -0.3 + 0.2 * w, rz: 0.3 * w, lift: lift * Math.sin(ph * Math.PI) });
      if (last) { g.cl = 34; g.nl = 40; g.hy = 0.62; }
    }
  }

  // ------------------------------------------------------------------------------------------------ frame

  update(s: Match, f: Fighter, prev: Fighter, o: Fighter, a: number, dt: number) {
    const stopped = f.stop > 0 || s.freeze > 0; const al = stopped ? 1 : a;
    this.clock += dt * (f.slow > 0 ? 0.5 : 1); const seen = f.st !== St.Bench || f.sf < 1; this.group.visible = seen && !this.hidden; this.shadow.visible = this.group.visible; if (!this.group.visible) { this.lastX = f.x; return; }
    const jump = Math.abs(f.x - prev.x) > 0.6 * M; let x = (jump ? f.x : prev.x + (f.x - prev.x) * al) / M, y = (prev.y + (f.y - prev.y) * al) / M;
    this.legRun += ((x - this.lastX) * f.face / Math.max(0.3, this.model.rig.legLen)) * 7.5; this.lastX = x;
    const key = this.statePose(s, f, o, al, this.goal);
    if (key !== this.lastKey) { setPose(this.from, this.cur); this.blend = 0; const quick = f.st === St.Atk || f.st === St.BlockS || f.st === St.HitS || f.st === St.HitC || f.st === St.AirHit; this.blendLen = f.st === St.Cine ? 0.035 : quick ? 0.045 : f.st === St.Idle ? 0.13 : 0.085; this.lastKey = key; }
    if (f.st !== St.Frozen) {
      if (this.blend < 1) {
        this.blend = Math.min(1, this.blend + dt / this.blendLen);
        this.from.spin += turn(this.goal.spin - this.from.spin); this.from.flip += turn(this.goal.flip - this.from.flip);
        lerpPose(this.cur, this.from, this.goal, io(this.blend));
      } else setPose(this.cur, this.goal);
    }
    // sidestep swings the fighter around the opponent, toward or away from the camera
    const zt = f.st === St.Side ? Math.sin(clamp01((f.sf + al) / 22) * Math.PI) * (f.r3 ? 0.62 : -0.62) : f.st === St.TagOut ? -0.35 : 0; this.zOff += (zt - this.zOff) * Math.min(1, dt * 26);
    if (f.st === St.Grabbed) { x = o.x / M + o.face * this.grabX; y = this.grabY; }
    const shake = f.stop > 0 && (f.st === St.HitS || f.st === St.HitC || f.st === St.AirHit || f.st === St.Ko || f.st === St.BlockS || f.st === St.BlockC || f.st === St.Cine) ? (f.stop & 1 ? 1 : -1) * 0.022 * Math.min(1.6, f.stop / 6) : 0;
    this.group.position.set(x + shake, y, this.zOff);
    this.model.rig.apply(this.cur, f.face as 1 | -1);
    const lead = f.face > 0 ? 'L' : 'R', rear = f.face > 0 ? 'R' : 'L';

    // hands: open or closed, tools
    let ol = !!this.look.ol, or = !!this.look.or, tool = this.look.tool ?? ''; const m = f.st === St.Atk && f.mv >= 0 ? ROSTER[f.c].moves[f.mv] : null;
    if (m) { const clip = CLIPS[m.anim]; ol = !!clip?.ol; or = !!clip?.or; if (this.look.tools?.[m.anim] && !(m.anim === 'wT' && !m.cmd.includes('S') && this.id === 'latch')) tool = this.look.tools[m.anim]; }
    if (f.st === St.Cine && f.mv >= 0) { const sm = ROSTER[f.c].moves[f.mv]; if (this.look.tools?.[sm.anim]) tool = this.look.tools[sm.anim]; }
    if (f.st === St.Grab || f.st === St.Grabbed || f.st === St.Splat || f.st === St.AirHit) ol = or = true;
    if (f.st === St.Grab || f.st === St.Bubble) tool = tool === this.look.tool ? tool : '';
    this.model.open(f.face > 0 ? ol : or, f.face > 0 ? or : ol); this.setTool(tool);
    this.group.updateMatrixWorld(true);
    const rig = this.model.rig, T = this.tips;
    rig.jointPos('hand' + lead, T.l); rig.jointPos('hand' + rear, T.r); rig.jointPos('foot' + lead, T.a); rig.jointPos('foot' + rear, T.b); rig.jointPos('fore' + lead, T.lm); rig.jointPos('fore' + rear, T.rm); rig.jointPos('shin' + lead, T.am); rig.jointPos('shin' + rear, T.bm); rig.jointPos('chest', T.chest); rig.jointPos('head', T.head);
    if (this.tool) this.placeTool(f.face, T);
    const pad = m?.anim === 'dbl' && this.id === 'stat' && m.cmd === 'S'; for (const p of this.paddles) p.visible = pad; if (this.wokBack) this.wokBack.visible = this.toolName !== 'wok';

    // looks: flashes, power glows, status effects
    const U = this.model.mat.uniforms, HU = this.model.handMat.uniforms; this.flash = Math.max(0, this.flash - dt * 7);
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 9); let fl = this.flash, col = this.flashColor;
    if (f.st === St.Frozen) { fl = 0.5; col = C.set(0x9fe8ff); } else if (f.burn > 0 && fl < 0.1) { fl = 0.12 + 0.1 * pulse; col = C.set(0xff6a1a); } else if (f.pois > 0 && fl < 0.1) { fl = 0.14 + 0.08 * pulse; col = C.set(0x74e34a); } else if (f.slow > 0 && fl < 0.1) { fl = 0.16; col = C.set(0xffd75e); }
    for (const u of [U, HU]) { u.uFlash.value.copy(col); u.uFlashAmt.value = Math.min(0.85, fl); }
    const over = f.hp * 4 <= 1000 && f.hp > 0; const gm = this.glow.material as THREE.SpriteMaterial; const want = f.pow > 0 ? 0.5 : over ? 0.26 + 0.14 * pulse : 0; gm.opacity += (want - gm.opacity) * Math.min(1, dt * 8); gm.color.set(over && f.pow <= 0 ? 0xff3b2f : ROSTER[f.c].accent);
    this.ice.visible = f.st === St.Frozen; this.bubble.visible = f.st === St.Bubble; if (this.bubble.visible) this.bubble.scale.set(1 + 0.03 * Math.sin(this.clock * 5), 1 + 0.03 * Math.cos(this.clock * 5), 1);
    for (const g of this.coils) { const on = 0.45 + f.r0 * 0.12 + (f.r0 >= 5 ? 0.3 * pulse : 0); ((g.userData.glow as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = on * 0.8; (g.userData.sprite as THREE.Sprite).material.opacity = on * 0.6; (g.userData.sprite as THREE.Sprite).scale.setScalar(0.4 + f.r0 * 0.09); }
    if (this.cups.length) { const p = 1 - (s.f % BEAT) / BEAT; for (const c of this.cups) { c.material.opacity = 0.25 + 0.75 * p * p; c.scale.setScalar(0.24 + 0.3 * p * p); } }
    this.shadow.position.set(x, 0.012, this.zOff + 0.02); const sh = 1 / (1 + y * 0.9); this.shadow.scale.set((f.st === St.Down || (f.st === St.Ko && y <= 0) ? 1.35 : 1) * sh, sh, 1); (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.62 * sh * (this.cur.lift < -1.5 ? 0 : 1);
  }

  private placeTool(face: number, T: FighterView['tips']) {
    const t = this.tool!; const L = V1.copy(T.l), R = V2.copy(T.r); const two = this.toolName !== 'horn' && this.toolName !== 'bowl' && this.toolName !== 'wok';
    if (two) {
      V3.copy(L).sub(R); if (V3.lengthSq() < 0.0025) V3.set(face, 0.2, 0); V3.normalize(); t.quaternion.setFromUnitVectors(Y, V3);
      const size = this.toolName === 'tuna' ? 1.12 : 1; t.scale.setScalar(size); t.position.copy(R).addScaledVector(V3, this.toolName === 'mop' || this.toolName === 'shovel' ? 0.08 : 0); this.group.worldToLocal(t.position);
      T.w.copy(R).addScaledVector(V3, 1.28 * size); T.wm.copy(R).addScaledVector(V3, 0.7 * size);
    } else {
      V3.copy(L).add(R).multiplyScalar(0.5); this.group.worldToLocal(V3); t.position.copy(V3); t.quaternion.identity();
      if (this.toolName === 'horn') { t.scale.set(-face, 1, 1); t.position.x += face * 0.1; } else if (this.toolName === 'wok') { t.rotation.y = face * 1.1; t.position.x += face * 0.12; t.position.z += 0.05; } else { t.rotation.z = face * 0.5; }
    }
  }
  /** put the fighter somewhere without a simulation, e.g. on the select screen */
  show(p: PosePart, face: 1 | -1, dt: number, tool = this.look.tool ?? '') {
    this.clock += dt; const L = this.look, b = this.clock * L.tempo * 3.2, bob = Math.sin(b * (L.bounce > 0.025 ? 2 : 1)) * L.bounce; setPose(this.goal, this.stance, p); this.goal.hy += bob * 0.7; this.goal.ly += bob; this.goal.ry += bob; this.goal.cw += Math.sin(b * 0.5) * L.sway;
    const k = Math.min(1, dt * 9); this.from.spin = 0; lerpPose(this.cur, this.cur, this.goal, k); this.model.rig.apply(this.cur, face); const lead = face > 0 ? 'L' : 'R', rear = face > 0 ? 'R' : 'L'; this.setTool(tool); this.model.open(face > 0 ? !!L.ol : !!L.or, face > 0 ? !!L.or : !!L.ol);
    this.group.updateMatrixWorld(true); this.model.rig.jointPos('hand' + lead, this.tips.l); this.model.rig.jointPos('hand' + rear, this.tips.r); if (this.tool) this.placeTool(face, this.tips); this.shadow.position.set(this.group.position.x, this.group.position.y + 0.012, this.group.position.z);
  }
  snap() { setPose(this.cur, this.goal); this.blend = 1; }
}

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
let shTex: THREE.Texture | null = null;
function shadowTex() {
  if (shTex) return shTex; const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d')!; const g = x.createRadialGradient(64, 32, 4, 64, 32, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.setTransform(1, 0, 0, 0.5, 0, 16); x.fillStyle = g; x.fillRect(0, -64, 128, 192); return (shTex = new THREE.CanvasTexture(cv));
}
void POSE_KEYS;
