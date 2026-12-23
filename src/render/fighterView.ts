import * as THREE from 'three';
import { INTRO_FIRST } from '../sim/engine';
import { ROSTER } from '../sim/roster';
import { BEAT } from '../sim/traits';
import { M, St, type Fighter, type Match, type Move } from '../sim/types';
import { Actor, type ModelAsset } from './actor';
import { CLIPS, THROWS, type Clip } from './clips';
import { LOOKS, type Look } from './looks';
import { hasMotion, motionInfo, sampleFrame } from './motion';
import { take } from './moves';
import { BASE, clonePose, lerpPose, setPose, type Pose, type PosePart } from './pose';
import { PROPS, glowSprite, neonCoil, free } from './props';
import { light } from './shade';
import { ALL, ARM_LEAD, ARM_REAR, B, Body, UPPER } from './skeleton';
import { solve } from './solve';

const NECK_HEAD = [B.neck, B.head], ONLY_HEAD = [B.head];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const out = (t: number) => 1 - (1 - t) * (1 - t);
const inn = (t: number) => t * t * (0.35 + 0.65 * t);
const io = (t: number) => t * t * (3 - 2 * t);
const turn = (v: number) => Math.round(v / 360) * 360;
type Key = { t: number; p: Pose; e: (t: number) => number };
/** a value on a spring: gives bodies weight when they are hit or stop */
class Spring { x = 0; v = 0; constructor(private k: number, private d: number) {} step(dt: number) { for (let h = Math.min(dt, 0.05); h > 1e-5; h -= 1 / 120) { const s = Math.min(h, 1 / 120); this.v += (-this.k * this.x - this.d * this.v) * s; this.x += this.v * s; } } }

/** Draws one fighter: reads the simulation state, never writes to it. */
export class FighterView {
  readonly model: Actor; readonly group = new THREE.Group(); readonly look: Look; readonly id: string;
  private pose = clonePose(BASE); private stance: Pose; private tmp = clonePose(BASE); private from2 = clonePose(BASE); private keys: Key[] = [];
  readonly cur = new Body(); private goal = new Body(); private from = new Body(); private b1 = new Body(); private b2 = new Body(); private idleMean = new Body(); private idleClip = 'guard1';
  private lastKey = ''; private blend = 1; private blendLen = 0.07; private clock = Math.random() * 9;
  private tool: THREE.Group | null = null; private toolName = ''; private toolCache: Record<string, THREE.Group> = {};
  private paddles: THREE.Group[] = []; private wokBack: THREE.Group | null = null;
  private glow: THREE.Sprite; private ice: THREE.Mesh; private bubble: THREE.Mesh; private coils: THREE.Group[] = []; private cups: THREE.Sprite[] = [];
  private flash = 0; private flashColor = new THREE.Color(1, 1, 1);
  private lean = new Spring(170, 15); private twist = new Spring(170, 14); private nod = new Spring(260, 17); private shakeHead = new Spring(260, 16); private sink = new Spring(210, 19);
  /** world positions of the limb ends, for trails and effects */
  readonly tips = { l: new THREE.Vector3(), r: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), w: new THREE.Vector3(), wm: new THREE.Vector3(), lm: new THREE.Vector3(), rm: new THREE.Vector3(), am: new THREE.Vector3(), bm: new THREE.Vector3(), chest: new THREE.Vector3(), head: new THREE.Vector3() };
  trail: { limb: 'l' | 'r' | 'a' | 'b' | 'w'; on: boolean } = { limb: 'r', on: false };
  zOff = 0; hidden = false; readonly shadow: THREE.Mesh;
  private feet = [0, 1].map(() => ({ x: 0, z: 0, fx: 0, fz: 0, t: 1, len: 0.15, up: 0.07, ok: false })); private planted = 0; private runPhase = 0; private lastX = 0; private blink = 2; private mood = ''; private reachK = 0; private reachAt = new THREE.Vector3(); private grabX = 0; private grabY = 0; private legSwing = false;

  constructor(asset: ModelAsset, readonly c: number, colors?: (THREE.Texture | undefined)[]) {
    const d = ROSTER[c]; this.id = d.id; this.look = LOOKS[d.id]; this.model = new Actor(asset, colors); this.stance = setPose(clonePose(BASE), BASE, this.look.stance); this.idleClip = this.look.idle ?? 'guard1';
    solve(this.stance, this.cur); this.from.copy(this.cur); this.meanIdle(); this.group.add(this.model.group); const rig = this.model.rig, J = asset.meta.joints;
    this.glow = glowSprite(d.accent, 2.6, 0); this.glow.position.y = J.chest[1] * 0.9; this.glow.position.z = -0.3; this.group.add(this.glow);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.66), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.5, color: 0 })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 1;
    this.ice = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1).scale(0.85, 1.35, 0.8), new THREE.MeshPhysicalMaterial({ color: 0xa9e6ff, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0, emissive: 0x1d5f88, flatShading: true, depthWrite: false })); this.ice.position.y = 0.92; this.ice.visible = false; this.group.add(this.ice);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: light.uTime }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float t;varying vec3 n,v;void main(){float f=1.-abs(dot(n,v));vec3 c=.5+.5*cos(6.28*(f*1.4+vec3(0.,.33,.67))+t*2.);gl_FragColor=vec4(c*pow(f,2.2)*.8+pow(max(dot(n,normalize(vec3(-.4,.7,.6))),0.),40.),1.);}' })); this.bubble.visible = false; this.bubble.position.y = 0.95; this.group.add(this.bubble);
    this.wear(d.id, J); rig.settle();
    // the whole body is brought up to date once per picture, at the end of update() or show(); the 3D library would do it a second time
    const all = this.group.updateMatrixWorld.bind(this.group); rig.at = this.group.position; this.fresh = () => { all(true); for (const [h, b] of this.hooks) { h.matrixWorld.copy(b.matrixWorld); for (const c of h.children) c.updateMatrixWorld(true); } }; this.group.updateMatrixWorld = () => { /* see fresh */ };
  }
  private fresh: () => void; /** things worn on a bone */ private hooks: [THREE.Group, THREE.Bone][] = [];
  /** things a fighter always has on */
  private wear(id: string, J: ModelAsset['meta']['joints']) {
    const rig = this.model.rig, on = (bone: string, o: THREE.Object3D) => { this.own.push(o); const hook = new THREE.Group(); hook.add(o); this.group.add(hook); this.hooks.push([hook, rig.bones[rig.id(bone)]]); }, at = (n: string) => new THREE.Vector3(...J[n]);
    if (id === 'joule') for (const S of ['L', 'R'] as const) { const a = at('fore' + S), b = at('hand' + S), col = S === 'L' ? 0xff7a1a : 0xff3fa4; const g = neonCoil(col, 0.13, 0.05); g.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()); g.position.copy(b.sub(a).multiplyScalar(0.8)); const s = glowSprite(col, 0.42, 0.45); g.add(s); g.userData.sprite = s; on('fore' + S, g); this.coils.push(g); }
    if (id === 'lullaby') { const top = J.top[1] - J.head[1], h = PROPS.headphones(); h.position.set(0, top * 0.42, 0); h.scale.setScalar(top * 3.6); on('head', h); for (const x of [-0.2, 0.2]) { const s = glowSprite(0x5ef2ff, 0.3, 0.5); s.position.set(x, 0, 0); h.add(s); this.cups.push(s); } }
    if (id === 'broth') { this.wokBack = PROPS.wok(); this.wokBack.position.set(0, 0.02, -0.34); this.wokBack.rotation.y = Math.PI; on('chest', this.wokBack); }
    if (id === 'stat') for (const S of ['L', 'R']) { const p = PROPS.paddles(); p.visible = false; p.quaternion.setFromUnitVectors(Y, at('handTip' + S).sub(at('hand' + S)).normalize()); on('hand' + S, p); this.paddles.push(p); }
  }
  /** the average of the breathing loop: only its small movements are added to a fighter's own stance */
  private meanIdle() {
    const e = motionInfo(this.idleClip); if (!e) return; const s = new Float32Array(this.idleMean.q.length), b = this.b1; let h0 = 0, h1 = 0, h2 = 0; for (let i = 0; i < e.n; i += 2) { sampleFrame(this.idleClip, i, b); if (i === 0) { s.set(b.q); h0 = b.hip[0]; h1 = b.hip[1]; h2 = b.hip[2]; continue; } for (let k = 0; k < s.length; k += 4) { const d = s[k] * b.q[k] + s[k + 1] * b.q[k + 1] + s[k + 2] * b.q[k + 2] + s[k + 3] * b.q[k + 3], g = d < 0 ? -1 : 1; for (let j = 0; j < 4; j++) s[k + j] += b.q[k + j] * g; } h0 += b.hip[0]; h1 += b.hip[1]; h2 += b.hip[2]; }
    for (let k = 0; k < s.length; k += 4) { const l = Math.hypot(s[k], s[k + 1], s[k + 2], s[k + 3]) || 1; for (let j = 0; j < 4; j++) this.idleMean.q[k + j] = s[k + j] / l; } const n = Math.ceil(e.n / 2); this.idleMean.hip.set([h0 / n, h1 / n, h2 / n]);
  }
  /** add the small movements of the breathing loop on top of a pose */
  private alive(o: Body, amount: number, bones: readonly number[] = UPPER) {
    const e = motionInfo(this.idleClip); if (!e || amount <= 0) return; const b = sampleFrame(this.idleClip, this.clock * e.fps * (0.75 + 0.35 * this.look.tempo) * 0.8, this.b2), m = this.idleMean.q;
    for (const i of bones) { const k = i * 4; qa.set(b.q[k], b.q[k + 1], b.q[k + 2], b.q[k + 3]).multiply(qb.set(-m[k], -m[k + 1], -m[k + 2], m[k + 3])); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); qa.slerp(I, 1 - amount); qb.set(o.q[k], o.q[k + 1], o.q[k + 2], o.q[k + 3]).premultiply(qa); o.q[k] = qb.x; o.q[k + 1] = qb.y; o.q[k + 2] = qb.z; o.q[k + 3] = qb.w; }
    o.hip[0] += (b.hip[0] - this.idleMean.hip[0]) * amount * 0.7; o.hip[1] += (b.hip[1] - this.idleMean.hip[1]) * amount; o.hip[2] += (b.hip[2] - this.idleMean.hip[2]) * amount * 0.5;
  }

  hit(color: THREE.ColorRepresentation = 0xffffff, amount = 1) { this.flash = amount; this.flashColor.set(color); }
  /** knock the body about: dir = way the blow travels relative to where the fighter looks (-1 = from the front) */
  impact(dir: number, height: number, power: number) {
    const h = this.model.rig.height, hi = height > h * 0.72, lo = height < h * 0.32, s = Math.random() < 0.5 ? -1 : 1; this.sink.v -= power * (lo ? 1.7 : 0.7);
    if (hi) { this.nod.v += dir * power * 15; this.shakeHead.v += s * power * 12; this.lean.v += dir * power * 5; } else if (!lo) { this.lean.v -= dir * power * 6.5; this.nod.v -= dir * power * 5; this.twist.v += s * power * 6; } else { this.lean.v -= dir * power * 3.5; this.twist.v += s * power * 4; }
  }

  // ------------------------------------------------------------------------------------------------ poses

  private put(t: number, part: PosePart | null, e: (t: number) => number, base = this.stance) {
    const prev = this.keys[this.keys.length - 1]?.p; const p = setPose(clonePose(base), base, part ?? undefined); if (prev) { if (part?.spin === undefined) p.spin = turn(prev.spin); if (part?.flip === undefined) p.flip = turn(prev.flip); } this.keys.push({ t, p, e });
  }
  private sample(t: number, o: Pose) { const k = this.keys; let i = 0; while (i < k.length - 1 && t >= k[i + 1].t) i++; if (i >= k.length - 1) return setPose(o, k[k.length - 1].p); const a = k[i], b = k[i + 1]; return lerpPose(o, a.p, b.p, b.e(clamp01((t - a.t) / Math.max(1e-3, b.t - a.t)))); }

  /** hand-made attack: wind-up, contact and follow-through on the move's own frame data */
  private handmade(m: Move, clip: Clip, k: number, base: Pose, at: number, end: number) {
    if (this.madeFor === m && this.madeOn === base && this.madeKey === this.nowKey && this.keys.length) { this.sample(k, this.pose); solve(this.pose, this.goal); return; } this.madeFor = m; this.madeOn = base; this.madeKey = this.nowKey;
    this.keys.length = 0; const T = m.total; this.put(0, null, io, base); this.put(Math.max(1.5, at * 0.52), clip.w, out, base); for (const [f, p] of clip.extra ?? []) if (f * T < at - 1) this.put(f * T, p, io, base); this.put(Math.max(2.5, at - 0.6), clip.c, inn, base);
    const hold = end + (T - end) * (clip.hold ?? 0.08); this.put(hold, clip.c, io, base); if (clip.f) this.put(hold + Math.min(9, (T - hold) * 0.42), { ...clip.c, ...clip.f }, out, base); for (const [f, p] of clip.extra ?? []) if (f * T > hold + 2) this.put(f * T, { ...p }, io, base); this.put(T, null, io, base); this.sample(k, this.pose); solve(this.pose, this.goal);
  }
  private madeFor: Move | null = null; private madeOn: Pose | null = null; private madeKey = ''; private nowKey = '';
  /** recorded attack: the blow of the recording lands on the frame the engine checks */
  private recorded(name: string, k: number, at: number, end: number, T: number, hold: number, skip: number, out_: Body, back = true) {
    const e = motionInfo(name)!, first = e.hit * skip, stay = end + (T - end) * hold; let f: number; if (k <= at) { const t = clamp01(k / Math.max(1, at)); f = first + (e.hit - first) * (0.62 * t + 0.38 * t * t); } else if (k <= stay) f = e.hit + ((k - at) / Math.max(1, stay - at)) * 1.6; else f = e.hit + 1.6 + (e.n - 1 - e.hit - 1.6) * clamp01((k - stay) / Math.max(1, T - stay));
    sampleFrame(name, f, out_); if (back) { const w = io(clamp01((k - (T - Math.min(11, (T - stay) * 0.7))) / Math.min(11, (T - stay) * 0.7))); if (w > 0) { solve(this.stance, this.b1); out_.mix(out_, this.b1, w); } } out_.grip[0] = out_.grip[1] = 1;
  }
  private attack(m: Move, k: number, base: Pose) {
    const h0 = m.hits[0], hl = m.hits[m.hits.length - 1], cue = m.on ? Math.min(...Object.keys(m.on).map(Number)) : 0, at = h0 ? h0.at : m.parry ? 5 : cue || Math.round(m.total * 0.35), end = hl ? hl.at + hl.len : at + 3, T = m.total, clip = CLIPS[m.anim] ?? CLIPS.jab, r = m.air ? null : take(m.anim, this.c); this.legSwing = false;
    if (r && hasMotion(r.name)) { this.recorded(r.name, k, at, end, T, r.t.hold ?? 0.06, r.t.skip ?? 0, this.goal); this.trail.limb = r.t.limb; this.reachK = r.t.air ? 0 : bump(k, at, end); this.goal.fist[0] = this.goal.fist[1] = r.t.open ? 0 : 1; }
    else { this.handmade(m, clip, k, base, at, end); if (clip.run && m.go) for (const [a, b] of m.go) if (k > a && k < Math.min(b, at - 2) && b - a > 8) this.runLegs(this.goal, k * 0.75, clamp01((k - a) / 3)); this.trail.limb = clip.trail || 'r'; this.reachK = (clip.trail === 'l' || clip.trail === 'r') && !m.air ? bump(k, at, end) * 0.7 : 0; this.goal.fist[0] = clip.ol ? 0 : 1; this.goal.fist[1] = clip.or ? 0 : 1; }
    this.trail.on = (r ? true : !!clip.trail) && k > at * 0.55 && k < end + 5; this.reachLvl = h0?.lvl ?? 'M'; this.reachMax = h0 ? Math.max(...m.hits.map((h) => h.reach)) / 100 : 9;
  }
  private reachLvl: 'H' | 'M' | 'L' = 'M'; private reachMax = 9;
  private runLegs(o: Body, frame: number, amt: number) { if (!hasMotion('run') || amt <= 0) return; const b = sampleFrame('run', frame, this.b1); for (const i of [B.hips, B.thighL, B.shinL, B.footL, B.toeL, B.thighR, B.shinR, B.footR, B.toeR]) this.mixBone(o, b, i, amt); for (let i = 0; i < 6; i++) o.foot[i] += (b.foot[i] - o.foot[i]) * amt; for (let i = 0; i < 3; i++) o.hip[i] += (b.hip[i] - o.hip[i]) * amt; }
  private mixBone(o: Body, b: Body, i: number, t: number) { o.mixPart(b, t, [i]); }

  /** hard blows send the body flying like a corkscrew: a turn around its own long axis */
  private screw(o: Body, a: number) {
    qa.set(o.q[0], o.q[1], o.q[2], o.q[3]); V1.set(0, 1, 0).applyQuaternion(qa); qb.setFromAxisAngle(V1, a);
    for (let n = 0; n < o.q.length; n += 4) { qa.set(o.q[n], o.q[n + 1], o.q[n + 2], o.q[n + 3]).premultiply(qb); o.q[n] = qa.x; o.q[n + 1] = qa.y; o.q[n + 2] = qa.z; o.q[n + 3] = qa.w; }
  }
  /** the winner looks at the player, not at their own shoes */
  private meetEye(o: Body, k: number) { for (const [i, t] of [[B.neck, k * 0.5], [B.head, k]] as const) { const n = i * 4; qa.set(o.q[n], o.q[n + 1], o.q[n + 2], o.q[n + 3]).slerp(qb.set(-0.02, 0.07, 0, 1).normalize(), t); o.q[n] = qa.x; o.q[n + 1] = qa.y; o.q[n + 2] = qa.z; o.q[n + 3] = qa.w; } }

  private setTool(name: string) { if (name === this.toolName) return; if (this.tool) this.tool.visible = false; this.toolName = name; this.tool = null; if (name && PROPS[name]) { this.make(name); this.tool = this.toolCache[name]; this.tool.visible = true; } }
  private make(name: string) { if (this.toolCache[name]) return; const t = (this.toolCache[name] = PROPS[name]()); this.own.push(t); t.visible = false; this.group.add(t); }
  /** makes everything this fighter may ever take into their hands, before the fight */
  pack() { for (const n of [this.look.tool, ...Object.values(this.look.tools ?? {})]) if (n && PROPS[n]) this.make(n); }

  /** what the body should do right now; returns a key that changes whenever a new action starts */
  private act(s: Match, f: Fighter, o: Fighter, a: number): string {
    const L = this.look, st = f.st, k = f.sf + a - 1, S = this.stance, g = this.pose, G = this.goal; let key = 's' + st, life = 0; this.trail.on = false; this.reachK = 0; this.planted = 0; G.fist[0] = L.ol ? 0 : 1; G.fist[1] = L.or ? 0 : 1; this.mood = '';
    const breathe = this.clock * L.tempo * 3.2, bob = Math.sin(breathe * (L.bounce > 0.025 ? 2 : 1)) * L.bounce;
    const stand = () => { setPose(g, S); g.hy += bob - Math.abs(L.bounce) * 0.6; g.ly += bob; g.ry += bob; life = 1; this.planted = 1; };
    const crouch = (): PosePart => ({ hy: 0.52, hl: 8, cl: 22, nl: 8, ax: 0.42, bx: -0.38, ak: 26, bk: 40, lx: S.lx * 0.9, ly: S.ly + 0.02, rx: S.rx, ry: S.ry, bp: 22 });
    const done = () => { solve(g, G); };
    const play = (name: string, t: number) => { const e = motionInfo(name); if (!e) return false; sampleFrame(name, (e.n - 1) * clamp01(t), G); G.grip[0] = G.grip[1] = 1; return true; };
    switch (st) {
      case St.Idle: case St.Bench: stand(); done(); break;
      case St.WalkF: case St.WalkB: { stand(); const d = st === St.WalkF ? 1 : -1; g.cl += d * 4; g.hl += d * 2; g.hx += d * 0.03; g.hy -= 0.03; done(); break; }
      case St.Crouch: { stand(); lerpPose(g, g, setPose(this.tmp, S, crouch()), out(clamp01(k / 6))); g.hy += bob * 0.4; done(); break; }
      case St.DashF: { stand(); g.cl += 14; g.nl += 8; done(); this.planted = 0; this.runLegs(G, k * 1.55 + 6, io(clamp01(k / 3)) * (1 - io(clamp01((k - 15) / 5)))); break; }
      case St.DashB: { stand(); const e = Math.sin(clamp01(k / 18) * Math.PI); g.lift = 0.1 * e; g.cl = S.cl - 9 * e; g.hy -= 0.08 * e; g.ax += 0.2 * e; g.ay = 0.16 * e; g.bx -= 0.14 * e; g.by = 0.05 * e; g.ap = -14 * e; done(); this.planted = 0; break; }
      case St.Side: { stand(); const e = Math.sin(clamp01(k / 22) * Math.PI); g.hy -= 0.15 * e; g.ct = (f.r3 ? 20 : -20) * e; g.ht = (f.r3 ? 9 : -9) * e; g.cl += 8 * e; g.hw += 24 * e; done(); break; }
      case St.PreJump: case St.Land: setPose(g, S, { hy: 0.58, cl: 22, nl: 4, lx: 0.2, ly: -0.4, rx: 0.05, ry: -0.45, bp: 24 }); done(); this.planted = 1; break;
      case St.Air: { const up = clamp01((f.vy / 1000) * 0.5 + 0.5); setPose(g, S, { hy: 0.96, ax: 0.2, ay: 0.2 + 0.4 * up, bx: -0.24, by: 0.12 + 0.34 * up, ap: 34, bp: 44, cl: 10, lx: 0.46, ly: 0.1 + 0.3 * (1 - up), rx: 0.2, ry: 0.1 + 0.4 * (1 - up) }); done(); break; }
      case St.Atk: {
        const m = ROSTER[f.c].moves[f.mv]; key = this.nowKey = 'm' + f.n; if (!m) { stand(); done(); break; }
        const base = m.air ? setPose(this.from2, S, { hy: 0.96, ax: 0.2, ay: 0.4, bx: -0.24, by: 0.3, ap: 34, bp: 44, cl: 10 }) : S; this.attack(m, f.mf + a - 1, base); this.mood = 'fierce';
        if (m.anim === 'dig' && f.mf > 14 && f.mf < 47) G.hip[1] -= 3.6; if (m.anim === 'tele' && f.mf > 9 && f.mf < 16) G.hip[1] -= 5; break;
      }
      case St.BlockS: case St.BlockC: { const e = out(clamp01(k / 3)), sh = Math.max(0, 1 - k / 9), low = st === St.BlockC; stand(); lerpPose(g, g, setPose(this.tmp, S, { ...(low ? crouch() : { hy: 0.86 }), lx: 0.44, ly: 0.24, lz: 0.2, le: 58, rx: 0.4, ry: 0.26, rz: -0.1, re: 58, cl: (low ? 16 : -3) - 8 * sh, hx: -0.05 - 0.05 * sh, nl: 14 }), e); life = 0.3; done(); G.fist[0] = G.fist[1] = 1; this.mood = 'wince'; break; }
      case St.HitS: case St.HitC: {
        const n = Math.max(12, f.stun + f.sf), e = Math.min(1, k / 2.2) * (1 - io(clamp01((k - n * 0.35) / (n * 0.6)))), w = 0.7 + f.hs * 0.24; stand(); if (st === St.HitC) lerpPose(g, g, setPose(this.tmp, S, crouch()), 1);
        const p: PosePart = f.hl === 0 ? { cl: g.cl - 24 * w, nl: g.nl - 34 * w, nw: g.nw + 24, cw: g.cw - 16, hl: -6, hx: -0.1 * w, lx: 0.24, ly: -0.2, le: 60, rx: 0.02, ry: -0.4, re: 60, hy: g.hy - 0.03 } : f.hl === 1 ? { cl: g.cl + 32 * w, nl: g.nl + 24, hx: -0.2 * w, hy: g.hy - 0.1, lx: 0.3, ly: -0.34, lz: 0.2, rx: 0.3, ry: -0.36, rz: -0.2, hl: 8 } : { hy: g.hy - 0.14, cl: g.cl + 18, hl: 10, nl: 20, lx: 0.4, ly: -0.3 }; lerpPose(g, g, setPose(this.tmp, g, p), e); life = 0.4; done(); key = 'h' + f.combo + '.' + st; G.fist[0] = G.fist[1] = 0.4; this.mood = 'pain'; break;
      }
      case St.AirHit: case St.Ko: {
        this.mood = 'pain'; G.fist[0] = G.fist[1] = 0.25; const heavy = (f.used & 4) !== 0 || f.combo > 5, v = clamp01(0.5 - f.vy / 1500); if (f.y <= 0 && st === St.Ko && f.sf > 6) { this.lie(k); key = 'ko'; this.mood = 'out'; break; }
        if (!play('fallback', 0.16 + 0.7 * v)) { setPose(g, S, { flip: 34 + 60 * v }); done(); } G.hip[1] = 0.95 - 0.62 * v * v; for (const i of [1, 4]) G.foot[i] += 0; G.grip[0] = G.grip[1] = 0; const fl = Math.sin(this.clock * 13) * 0.14; G.turn(ARM_LEAD, fl, 0, 0.35 + fl).turn(ARM_REAR, -fl, 0, 0.35 - fl);
        const turns = (heavy ? 2 : 0) + (this.lastFall === 'tumble1' ? 1 : 0); if (turns) this.screw(G, (this.id.length & 1 ? 1 : -1) * Math.PI * turns * io(clamp01((v - 0.1) / 0.72))); key = 'air' + f.combo; break;
      }
      case St.Down: this.lie(k); this.mood = 'pain'; break;
      case St.GetUp: {
        const roll = f.r2 !== 0; if (roll && hasMotion('rollup')) { const e = motionInfo('rollup')!, t = clamp01(k / 19), fw = f.r2 > 0; sampleFrame('rollup', fw ? 24 + (e.n - 25) * t : e.n - 1 - (e.n - 26) * (1 - t) , G); if (!fw) { const p: PosePart = { flip: -300 * (1 - t), hy: 0.55 + 0.35 * t, cl: 50 * (1 - t), nl: 34 * (1 - t), ax: 0.2, ay: 0.3 * (1 - t), bx: 0.05, by: 0.3 * (1 - t), lx: 0.3, ly: -0.4, rx: 0.3, ry: -0.4 }; setPose(g, S, p); g.lift = -0.3 * (1 - t); done(); } }
        else if (hasMotion('getback')) { const e = motionInfo('getback')!; sampleFrame('getback', 26 + (e.n - 60) * io(clamp01(k / 20)), G); } G.grip[0] = G.grip[1] = 1; const w = io(clamp01((k - 14) / 8)); if (w > 0) { solve(S, this.b1); G.mix(G, this.b1, w); } break;
      }
      case St.Splat: setPose(g, S, { flip: -6, hy: 0.96, hw: 52, cw: 50, nw: 20, cl: -8, nl: -16, lx: -0.3, ly: 0.36, lz: -0.72, le: 90, rx: -0.3, ry: 0.36, rz: 0.72, re: 90, ax: 0.1, ay: 0.06, bx: -0.12, by: 0.1, bk: 50, ak: 40 }); done(); G.fist[0] = G.fist[1] = 0; this.mood = 'pain'; break;
      case St.Crumple: { const n = f.stun + f.sf; this.keys.length = 0; this.put(0, { cl: 30, nl: 26, hx: -0.12, hy: 0.84, lx: 0.3, ly: -0.36, lz: 0.24, rx: 0.3, ry: -0.36, rz: -0.24 }, io); this.put(n * 0.35, { hy: 0.42, cl: 34, nl: 34, ax: 0.18, bx: -0.24, by: 0.03, ak: 20, bp: 40, lx: 0.2, ly: -0.7, rx: 0.2, ry: -0.7 }, io); this.put(n * 0.72, { hy: 0.4, cl: 20, nl: 40, ax: 0.18, bx: -0.24, by: 0.03, bp: 40, lx: 0, ly: -0.8, rx: 0, ry: -0.8 }, io); this.sample(k, g); done(); const w = inn(clamp01((k - n * 0.72) / (n * 0.28))); if (w > 0 && hasMotion('lieface')) { sampleFrame('lieface', 0, this.b1); G.mix(G, this.b1, w); } this.mood = 'pain'; break; }
      case St.Grab: case St.Grabbed: this.throwPose(f, o, a); key = 'g' + (st === St.Grab ? f.n : o.n); this.mood = st === St.Grab ? 'fierce' : 'pain'; G.fist[0] = G.fist[1] = st === St.Grab ? 0.45 : 0.2; break;
      case St.TagOut: setPose(g, S, { hy: 0.9, cl: -4, ax: 0.34, ay: 0.24, bx: -0.2, by: 0.3, ap: 30, bp: 40, lx: 0.7, ly: 0.3, rx: 0.1, ry: 0.5 }); done(); break;
      case St.TagIn: { stand(); g.cl += 16; g.nl += 10; done(); this.planted = 0; this.runLegs(G, k * 1.4, 1); const b = sampleFrame('run', k * 1.4, this.b1); G.mixPart(b, 0.8, [...ARM_LEAD, ...ARM_REAR]); if (k > f.guardT - 3) { solve(S, this.b1); G.mix(G, this.b1, 0.5); } this.mood = 'fierce'; break; }
      case St.Frozen: return this.lastKey;
      case St.Asleep: { const z = Math.sin(this.clock * 2.4); setPose(g, S, { hy: 0.86 + 0.01 * z, cl: 24 + 3 * z, nl: 46 + 4 * z, hw: 40, cw: 36, nw: 24, lx: 0.1, ly: -0.94, rx: 0.06, ry: -0.94, ax: 0.2, bx: -0.2, hx: 0.02 * z }); done(); G.fist[0] = G.fist[1] = 0.2; this.mood = 'sleep'; break; }
      case St.Bubble: setPose(g, S, { flip: k * 2.6, hy: 0.62, cl: 40, nl: 34, ax: 0.24, ay: 0.3, bx: 0.1, by: 0.26, lx: 0.4, ly: -0.3, lz: 0.2, rx: 0.4, ry: -0.3, rz: -0.2, lift: 0.1 }); done(); this.mood = 'pain'; break;
      case St.Rooted: { stand(); const z = Math.sin(this.clock * 17); g.cw += z * 14; g.cl += 14; g.hy -= 0.08; g.lx = 0.5 + z * 0.2; g.rx = 0.4 - z * 0.2; g.ly = -0.2; g.ry = -0.2; g.nw += z * 10; done(); this.mood = 'fierce'; break; }
      case St.Cine: this.cine(f, o, a); key = f.mv >= 0 ? 'c' + Math.floor(f.sf / 9) : 'cv'; break;
      case St.Win: { stand(); const w = L.winMotion, e = io(clamp01((k - 14) / 20)); lerpPose(g, g, setPose(this.tmp, S, L.win[0]), e); done(); life = 0.8; if (w && hasMotion(w)) { const i = motionInfo(w)!, t = (Math.max(0, k - 14) / 60 + (w === 'flex' ? 1.7 : 0)) * i.fps; sampleFrame(w, Math.min(i.n - 1, t), this.b1); this.b1.grip[0] = this.b1.grip[1] = 1; G.mix(G, this.b1, e * (1 - io(clamp01((t - i.n + 24) / 24)))); G.fist[0] = G.fist[1] = 0.3; this.meetEye(G, e * (w === 'bow' ? 0 : w.startsWith('laugh') ? 0.45 : 0.72)); } this.mood = 'proud'; break; }
      case St.Intro: { stand(); if (s.round === 1 && L.intro.length) { const T = INTRO_FIRST, p = s.pf + a, e0 = 1 - io(clamp01((p - T * 0.46) / 22)), e1 = io(clamp01((p - T * 0.5) / 20)) * (1 - io(clamp01((p - T * 0.8) / 18))); lerpPose(g, g, setPose(this.tmp, S, L.intro[0]), e0); if (L.intro[1]) lerpPose(g, g, setPose(this.tmp, S, L.intro[1]), e1); } done(); life = 0.9; this.mood = 'proud'; break; }
      default: stand(); done();
    }
    if (life > 0) this.alive(G, life * (st === St.Idle ? 0.62 : 0.45)); return key;
  }
  private lie(k: number) { const G = this.goal, face = this.lastFall === 'tumble1'; const n = face ? 'lieface' : 'lieback'; if (hasMotion(n)) { sampleFrame(n, k * 0.5, G); G.grip[0] = G.grip[1] = 1; if (k < 9) { const e = Math.sin(clamp01(k / 9) * Math.PI); G.hip[1] += 0.12 * e; G.foot[1] += 0.16 * e; G.foot[4] += 0.1 * e; } } else { setPose(this.pose, this.stance, { flip: 90, hy: 0.96, lift: -0.88 }); solve(this.pose, G); } G.fist[0] = G.fist[1] = 0.25; }
  private lastFall = 'fallback';

  private throwPose(f: Fighter, o: Fighter, a: number) {
    const g = this.pose, atk = f.st === St.Grab ? f : o, m = ROSTER[atk.c].moves[atk.mv], ks = THROWS[m?.grab?.anim ?? 'slamT'], dur = m?.grab?.dur ?? 56, t = clamp01((atk.sf + a - 1) / dur); let i = 0; while (i < ks.length - 2 && t >= ks[i + 1].t) i++; const A = ks[i], Bk = ks[i + 1], e = io(clamp01((t - A.t) / (Bk.t - A.t)));
    if (f.st === St.Grab) { this.keys.length = 0; for (const q of ks) this.put(q.t, q.a, io); this.put(1.3, null, io); this.sample((f.sf + a - 1) / dur, g); }
    else { const flip = A.flip + (Bk.flip - A.flip) * e, w = Math.min(1, Math.abs(flip) / 40), z = Math.sin(this.clock * 11) * 0.12 * w; setPose(g, this.stance, { flip, spin: (A.spin ?? 0) + ((Bk.spin ?? 0) - (A.spin ?? 0)) * e, hy: 0.95, cl: 8 - 10 * w, nl: 10 - 14 * w, hw: 40, cw: 36, nw: 24, lx: 0.4, ly: 0.1 + 0.4 * w + z, lz: -0.3 - 0.2 * w, le: 80, rx: 0.4, ry: 0.1 + 0.4 * w - z, rz: 0.4 + 0.2 * w, re: 80, ax: 0.2 + 0.1 * w, ay: 0.16 * w + z * 0.5, bx: -0.04, by: 0.2 * w - z * 0.5, ap: 30, bp: 30 }); this.grabX = A.dx + (Bk.dx - A.dx) * e; this.grabY = A.dy + (Bk.dy - A.dy) * e; }
    solve(g, this.goal);
  }

  /** finisher: a rain of real blows, then the big one */
  private cine(f: Fighter, o: Fighter, a: number) {
    const G = this.goal, g = this.pose, S = this.stance, atk = f.mv >= 0 && ROSTER[f.c].moves[f.mv]?.super ? f : o, m = ROSTER[atk.c].moves[atk.mv], c = m?.super, me = atk === f; if (!c) { solve(S, G); return; }
    const k = atk.sf + a - 1, every = Math.floor((c.dur - 24) / c.hits), n = Math.floor((k - 14) / every), ph = clamp01(((k - 14) % every) / every), last = n >= c.hits - 1, tl = clamp01((k - 14 - (c.hits - 1) * every) / every);
    if (me) {
      const seq = m.anim === 'super1' ? ['cross', 'mid', 'hook', 'upper', 'round', 'jab', 'side', 'rhook'] : m.anim === 'super2' ? ['hook', 'rhook', 'body', 'overhand', 'upper'] : ['castU', 'cast2', 'castU'], tool = this.look.tool && m.anim !== 'super1' ? ['wH', 'wV', 'wB', 'wU', 'wT'] : null, list = tool ?? seq, nm = last ? (this.look.tool ? 'wV' : m.anim === 'super3' ? 'castD' : m.anim === 'super2' ? 'slam2' : 'spinK') : list[Math.max(0, n) % list.length], r = take(nm, this.c + n), clip = CLIPS[nm] ?? CLIPS.cross, t = k < 14 ? 0 : last ? tl : ph;
      if (k < 14) { setPose(g, S, { hy: 0.8, cl: 20, lx: 0.4, rx: 0.3 }); solve(g, G); }
      else if (r && hasMotion(r.name)) { const e = motionInfo(r.name)!; sampleFrame(r.name, t < 0.62 ? e.hit * (0.3 + 0.7 * (t / 0.62)) : e.hit + (t - 0.62) * 14, G); G.grip[0] = G.grip[1] = 1; this.trail.limb = r.t.limb; }
      else { const w = setPose(this.tmp, S, clip.w), q = setPose(this.from2, S, clip.c); if (clip.c.spin) { q.spin = 0; w.spin = 0; } lerpPose(g, w, q, t < 0.7 ? io(clamp01(t / 0.62)) : 1 - 0.4 * io((t - 0.7) / 0.3)); solve(g, G); this.trail.limb = clip.trail || 'r'; }
      this.trail.on = k >= 14 && t > 0.2 && t < 0.95; this.mood = 'fierce'; G.fist[0] = G.fist[1] = 1; if (k > c.dur - 14) { solve(setPose(g, S, this.look.win[0]), this.b1); G.mix(G, this.b1, 0.4); }
    } else {
      const w = k < 14 ? 0 : 1 - ph, sg = n % 2 ? 1 : -1, lift = m.anim === 'super2' && n >= 1 ? 0.12 : 0; setPose(g, S, { cl: (n % 3 === 0 ? -34 : 26) * w + 6, nl: (n % 3 === 0 ? -40 : 28) * w, nw: 30 + 30 * sg * w, cw: 40 + 26 * sg * w, hx: -0.12 * w, hy: 0.84 - 0.08 * w, lx: 0.2 + 0.4 * w, ly: -0.3 + 0.3 * w, lz: -0.3 * w, rx: 0.1 + 0.4 * w, ry: -0.3 + 0.2 * w, rz: 0.3 * w, lift: lift * Math.sin(ph * Math.PI) }); if (last) { g.cl = 34; g.nl = 40; g.hy = 0.62; } solve(g, G); this.mood = 'pain'; G.fist[0] = G.fist[1] = 0.3;
    }
  }

  // ------------------------------------------------------------------------------------------------ frame

  /** feet stay where they stand; when the body has moved too far they take a step */
  private walk(b: Body, x: number, z: number, face: number, dt: number, amount: number, speed: number) {
    const leg = this.model.rig.leg; for (let i = 0; i < 2; i++) {
      const s = this.feet[i], o = i * 3, gx = x + b.foot[o] * leg * face, gz = z + b.foot[o + 2] * leg, other = this.feet[1 - i]; const far = Math.hypot(gx - s.x, gz - s.z); if (!s.ok || far > 0.75) { s.x = gx; s.z = gz; s.t = 1; s.ok = true; }
      if (s.t < 1) { s.t = Math.min(1, s.t + dt / s.len); const e = io(s.t), ax = gx + speed * 0.05, h = Math.sin(s.t * Math.PI) * s.up; s.x = s.fx + (ax - s.fx) * e; s.z = s.fz + (gz - s.fz) * e; b.foot[o + 1] = h / leg; const k = (i === 0 ? B.footL : B.footR); qa.setFromAxisAngle(Z, (s.t < 0.5 ? -1 : 0.5) * Math.sin(s.t * Math.PI * 2) * 0.3); qb.set(b.q[k * 4], b.q[k * 4 + 1], b.q[k * 4 + 2], b.q[k * 4 + 3]).premultiply(qa); b.q[k * 4] = qb.x; b.q[k * 4 + 1] = qb.y; b.q[k * 4 + 2] = qb.z; b.q[k * 4 + 3] = qb.w; }
      else if (far > 0.1 + 0.05 * i && (other.t >= 1 || other.t > 0.7)) { const lead = Math.sign(speed * face) > 0 ? 0 : 1; if (far > 0.2 || i === lead || Math.abs(speed) < 0.2) { s.fx = s.x; s.fz = s.z; s.t = 0; s.len = 0.11 + 0.1 / (1 + Math.abs(speed)); s.up = 0.05 + Math.min(0.07, far * 0.2); } }
      const fx = ((s.x - x) * face) / leg, fz = (s.z - z) / leg; b.foot[o] += (fx - b.foot[o]) * amount; b.foot[o + 2] += (fz - b.foot[o + 2]) * amount;
    }
  }

  update(s: Match, f: Fighter, prev: Fighter, o: Fighter, a: number, dt: number, foe?: FighterView | null) {
    const stopped = f.stop > 0 || s.freeze > 0, al = stopped ? 1 : a, seen = f.st !== St.Bench; this.clock += dt * (f.slow > 0 ? 0.5 : 1); this.group.visible = seen && !this.hidden; if (!this.group.visible) { this.shadow.visible = false; this.lastX = f.x / M; this.feet[0].ok = this.feet[1].ok = false; return; }
    const jump = Math.abs(f.x - prev.x) > 0.6 * M; let x = (jump ? f.x : prev.x + (f.x - prev.x) * al) / M, y = (prev.y + (f.y - prev.y) * al) / M; const face = f.face as 1 | -1, speed = dt > 0 && !jump ? Math.max(-8, Math.min(8, (x - this.lastX) / dt)) : 0; this.lastX = x; if (f.st === St.AirHit && f.sf < 3) this.lastFall = f.combo % 3 === 2 ? 'tumble1' : 'fallback';
    const key = this.act(s, f, o, al), G = this.goal;
    if (key !== this.lastKey) { this.from.copy(this.cur); this.blend = 0; const quick = f.st === St.Atk || f.st === St.BlockS || f.st === St.HitS || f.st === St.HitC || f.st === St.AirHit; this.blendLen = f.st === St.Cine ? 0.05 : quick ? 0.055 : f.st === St.Idle ? 0.16 : 0.1; this.lastKey = key; }
    // sidestep swings the fighter around the opponent, toward or away from the camera
    const zt = f.st === St.Side ? Math.sin(clamp01((f.sf + al) / 22) * Math.PI) * (f.r3 ? 0.62 : -0.62) : f.st === St.TagOut ? -0.35 : f.st === St.Win && o.st === St.Ko && Math.abs(f.x - o.x) < 1.6 * M ? 0.66 /* the winner steps in front of whoever lies there */ : 0; this.zOff += (zt - this.zOff) * Math.min(1, dt * (f.st === St.Win ? 5 : 26)); if (f.st === St.Grabbed) { x = o.x / M + o.face * this.grabX; y = this.grabY; }
    if (this.planted && y <= 0.01) this.walk(G, x, this.zOff, face, dt, 1, speed); else { const leg = this.model.rig.leg; for (let i = 0; i < 2; i++) { const t = this.feet[i]; t.x = x + this.cur.foot[i * 3] * leg * face; t.z = this.zOff + this.cur.foot[i * 3 + 2] * leg; t.t = 1; t.ok = true; } }
    if (f.st !== St.Frozen) { if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendLen); this.cur.mix(this.from, G, io(this.blend)); } else this.cur.copy(G); }

    // weight: blows shove the body, heads lag behind
    this.lean.step(dt); this.twist.step(dt); this.nod.step(dt); this.shakeHead.step(dt); this.sink.step(dt); const C2 = this.cur, soft = this.b2.copy(C2); const ln = clampA(this.lean.x, 0.7), tw = clampA(this.twist.x, 0.7), nd = clampA(this.nod.x, 0.9), sk = clampA(this.shakeHead.x, 0.8);
    if (Math.abs(ln) + Math.abs(tw) + Math.abs(nd) + Math.abs(sk) > 0.004) { soft.turn(UPPER, 0, tw * 0.5, -ln * 0.55).turn(UPPER_CHEST, 0, tw * 0.5, -ln * 0.45).turn(NECK_HEAD, 0, sk * 0.5, -nd * 0.5).turn(ONLY_HEAD, 0, sk * 0.5, -nd * 0.5); } soft.hip[1] += Math.max(-0.16, Math.min(0.03, this.sink.x));

    const shake = f.stop > 0 && (f.st === St.HitS || f.st === St.HitC || f.st === St.AirHit || f.st === St.Ko || f.st === St.BlockS || f.st === St.BlockC || f.st === St.Cine) ? (f.stop & 1 ? 1 : -1) * 0.02 * Math.min(1.6, f.stop / 6) : 0; this.group.position.set(x + shake, y, this.zOff);
    // the last hand's breadth: the fist or foot goes exactly where the opponent is
    const rig = this.model.rig, limb = this.trail.limb; let opt: Parameters<typeof rig.apply>[3]; if (this.reachK > 0.02 && foe && foe.group.visible && limb !== 'w') {
      const T = foe.tips, t = this.reachLvl === 'L' ? T.am : this.reachLvl === 'H' ? T.head : T.chest; const p = V1.copy(t).sub(this.group.position), skin = this.reachLvl === 'H' ? 0.09 : 0.14; p.x -= face * skin;
      // a blow that is too short by the rules also looks too short: it stops where its reach ends
      const free = p.x * face, bent = Math.max(-0.2, Math.min(0.35, Math.abs(o.x - f.x) / M - free - skin)), far = Math.min(free, this.reachMax + ROSTER[o.c].half / 100 - bent - skin - 0.03); p.x = far * face; if (far > 0.25 && free < rig.leg * 2.1 + 0.4 && Math.abs(p.y - 1) < 1.2) { if (limb === 'a' || limb === 'b') { const i = limb === 'a' ? 0 : 3; const kx = far / rig.leg, ky = (p.y - rig.ankle) / rig.leg; const w = this.reachK * 0.75; soft.foot[i] += (kx - soft.foot[i]) * w * (kx < soft.foot[i] + 0.35 ? 1 : 0.4); soft.foot[i + 1] += (ky - soft.foot[i + 1]) * w; soft.foot[i + 2] += (0 - soft.foot[i + 2]) * w; const need = kx - 1.02; if (need > 0) soft.hip[0] += Math.min(0.3, need) * w; } else { const need = far - rig.arm * 1.12 - soft.hip[0] * rig.leg - 0.12; if (need > 0) soft.hip[0] += Math.min(0.26, need / rig.leg) * this.reachK; opt = limb === 'l' ? { lead: p, leadK: this.reachK * 0.85 } : { rear: p, rearK: this.reachK * 0.85 }; } } }
    rig.apply(soft, face, stopped ? 0 : dt, opt);

    // hands and tools
    let tool = this.look.tool ?? ''; const m = f.st === St.Atk && f.mv >= 0 ? ROSTER[f.c].moves[f.mv] : null; if (m && this.look.tools?.[m.anim] && !(m.anim === 'wT' && !m.cmd.includes('S') && this.id === 'latch')) tool = this.look.tools[m.anim]; if (f.st === St.Cine && f.mv >= 0) { const sm = ROSTER[f.c].moves[f.mv]; if (this.look.tools?.[sm.anim]) tool = this.look.tools[sm.anim]; } if (f.st === St.Grab || f.st === St.Bubble) tool = tool === this.look.tool ? tool : '';
    this.setTool(tool); this.fresh(); this.readTips(face); if (this.tool) { this.placeTool(face, this.tips); this.tool.updateMatrixWorld(true); } const pad = m?.anim === 'dbl' && this.id === 'stat' && m.cmd === 'S'; for (const p of this.paddles) p.visible = pad; if (this.wokBack) this.wokBack.visible = this.toolName !== 'wok';

    // looks: flashes, power glow, status effects
    this.flash = Math.max(0, this.flash - dt * 7); const pulse = 0.5 + 0.5 * Math.sin(this.clock * 9); let fl = this.flash * 0.8, col = this.flashColor;
    if (f.st === St.Frozen) { fl = 0.45; col = C.set(0x9fe8ff); } else if (f.burn > 0 && fl < 0.1) { fl = 0.1 + 0.1 * pulse; col = C.set(0xff6a1a); } else if (f.pois > 0 && fl < 0.1) { fl = 0.12 + 0.08 * pulse; col = C.set(0x74e34a); } else if (f.slow > 0 && fl < 0.1) { fl = 0.14; col = C.set(0xffd75e); } this.model.flash(col, Math.min(0.8, fl));
    const over = f.hp * 4 <= 1000 && f.hp > 0, gm = this.glow.material as THREE.SpriteMaterial, want = f.pow > 0 ? 0.42 : over ? 0.2 + 0.12 * pulse : 0; gm.opacity += (want - gm.opacity) * Math.min(1, dt * 8); this.glow.visible = gm.opacity > 0.01; gm.color.set(over && f.pow <= 0 ? 0xff3b2f : ROSTER[f.c].accent);
    this.ice.visible = f.st === St.Frozen; this.bubble.visible = f.st === St.Bubble; if (this.bubble.visible) this.bubble.scale.set(1 + 0.03 * Math.sin(this.clock * 5), 1 + 0.03 * Math.cos(this.clock * 5), 1);
    for (const g of this.coils) { const on = 0.45 + f.r0 * 0.12 + (f.r0 >= 5 ? 0.3 * pulse : 0); ((g.userData.glow as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = on * 0.8; (g.userData.sprite as THREE.Sprite).material.opacity = on * 0.6; (g.userData.sprite as THREE.Sprite).scale.setScalar(0.34 + f.r0 * 0.09); }
    if (this.cups.length) { const p = 1 - (s.f % BEAT) / BEAT; for (const c of this.cups) { c.material.opacity = 0.25 + 0.75 * p * p; c.scale.setScalar(0.22 + 0.26 * p * p); } } this.expression(dt); this.ground(x, y);
  }
  private readTips(face: number) { const rig = this.model.rig, T = this.tips, L = face > 0 ? 'L' : 'R', R = face > 0 ? 'R' : 'L'; rig.jointPos('hand' + L, T.l); rig.jointPos('hand' + R, T.r); rig.jointPos('toe' + L, T.a); rig.jointPos('toe' + R, T.b); rig.jointPos('fore' + L, T.lm); rig.jointPos('fore' + R, T.rm); rig.jointPos('shin' + L, T.am); rig.jointPos('shin' + R, T.bm); rig.jointPos('chest', T.chest); rig.jointPos('head', T.head); T.chest.y += 0.08; T.head.y += 0.07; T.l.addScaledVector(V2.copy(T.l).sub(T.lm).normalize(), 0.08); T.r.addScaledVector(V2.copy(T.r).sub(T.rm).normalize(), 0.08); }
  private ground(x: number, y: number) { this.shadow.visible = this.group.visible; const sh = 1 / (1 + y * 0.9); this.shadow.position.set(x + (this.cur.hip[0] * this.model.rig.leg * 0.5), 0.012, this.zOff + 0.02); this.shadow.scale.set(sh * (this.cur.hip[1] < 0.35 ? 1.5 : 1), sh, 1); (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.5 * sh * (this.cur.hip[1] < -1 ? 0 : 1); }
  /** faces: blinking, gritting teeth, crying out */
  private expression(dt: number) {
    const m = this.model, e = FACES[this.mood] ?? FACES.calm; this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.4; const b = this.blink < 0 ? Math.sin((-this.blink / 0.13) * Math.PI) : 0; for (const k of FACE_KEYS) { const v = this.faceNow[k] ?? 0, w = (e as Record<string, number>)[k] ?? 0, n = v + (w - v) * Math.min(1, dt * 16); this.faceNow[k] = n; m.face(k, k === 'shut' ? Math.max(n, b) : n); }
  }
  private faceNow: Record<string, number> = {};

  private placeTool(face: number, T: FighterView['tips']) {
    const t = this.tool!; const L = V1.copy(T.l), R = V2.copy(T.r), two = this.toolName !== 'horn' && this.toolName !== 'bowl' && this.toolName !== 'wok';
    if (two) { V3.copy(L).sub(R); if (V3.lengthSq() < 0.0025) V3.set(face, 0.2, 0); V3.normalize(); t.quaternion.setFromUnitVectors(Y, V3); const size = this.toolName === 'tuna' ? 1.12 : 1; t.scale.setScalar(size); t.position.copy(R).addScaledVector(V3, this.toolName === 'mop' || this.toolName === 'shovel' ? 0.08 : 0); this.group.worldToLocal(t.position); T.w.copy(R).addScaledVector(V3, 1.28 * size); T.wm.copy(R).addScaledVector(V3, 0.7 * size); }
    else { V3.copy(L).add(R).multiplyScalar(0.5); this.group.worldToLocal(V3); t.position.copy(V3); t.quaternion.identity(); if (this.toolName === 'horn') { t.scale.set(-face, 1, 1); t.position.x += face * 0.1; } else if (this.toolName === 'wok') { t.rotation.y = face * 1.1; t.position.x += face * 0.12; t.position.z += 0.05; } else t.rotation.z = face * 0.5; }
  }
  /** put the fighter somewhere without a simulation, e.g. on the select screen */
  show(p: PosePart, face: 1 | -1, dt: number, tool = this.look.tool ?? '') {
    this.clock += dt; const L = this.look, b = this.clock * L.tempo * 3.2, bob = Math.sin(b * (L.bounce > 0.025 ? 2 : 1)) * L.bounce; setPose(this.pose, this.stance, p); this.pose.hy += bob * 0.7; this.pose.ly += bob; this.pose.ry += bob; solve(this.pose, this.goal); this.goal.fist[0] = L.ol ? 0 : 1; this.goal.fist[1] = L.or ? 0 : 1; this.alive(this.goal, 0.75);
    this.cur.mix(this.cur, this.goal, Math.min(1, dt * 8)); this.model.rig.apply(this.cur, face, dt); this.setTool(tool); this.fresh(); this.readTips(face); if (this.tool) { this.placeTool(face, this.tips); this.tool.updateMatrixWorld(true); } this.mood = 'proud'; this.expression(dt); this.shadow.visible = true; this.shadow.position.set(this.group.position.x, this.group.position.y + 0.012, this.group.position.z);
  }
  snap() { this.cur.copy(this.goal); this.blend = 1; this.model.rig.settle(); }
  dispose() { this.shadow.removeFromParent(); this.shadow.geometry.dispose(); this.group.removeFromParent(); this.own.forEach(free); this.ice.geometry.dispose(); this.bubble.geometry.dispose(); this.model.dispose(); }
  /** tools and trinkets made for this fighter */
  private own: THREE.Object3D[] = [];
}

const bump = (k: number, at: number, end: number) => (k < at ? io(clamp01(1 - (at - k) / 4)) : 1 - io(clamp01((k - end) / 6))); const clampA = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);
const UPPER_CHEST = UPPER.filter((i) => i !== B.spine); void ALL;
const FACE_KEYS = ['shut', 'angry', 'open', 'teeth', 'smile', 'sad'] as const;
const FACES: Record<string, Partial<Record<(typeof FACE_KEYS)[number], number>>> = { calm: { angry: 0.25 }, fierce: { angry: 0.9, open: 0.35, teeth: 0.7 }, pain: { shut: 0.75, sad: 0.6, open: 0.6, teeth: 0.5 }, wince: { shut: 0.45, angry: 0.5, teeth: 0.6 }, sleep: { shut: 1 }, out: { shut: 1, open: 0.25 }, proud: { smile: 0.7, angry: 0.15 } };
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), C = new THREE.Color(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), I = new THREE.Quaternion();
let shTex: THREE.Texture | null = null;
function shadowTex() { if (shTex) return shTex; const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d')!; const g = x.createRadialGradient(64, 32, 4, 64, 32, 62); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.setTransform(1, 0, 0, 0.5, 0, 16); x.fillStyle = g; x.fillRect(0, -64, 128, 192); return (shTex = new THREE.CanvasTexture(cv)); }
