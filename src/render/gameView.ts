import * as THREE from 'three';
import { act, who } from '../sim/kit';
import { ROSTER } from '../sim/roster';
import { BEAT } from '../sim/traits';
import { M, Ph, St, type GameEvent, type Match, type MatchCfg } from '../sim/types';
import { INTRO_FIRST, createMatch } from '../sim/engine';
import { FighterView } from './fighterView';
import { Debris } from './debris';
import { Fx, Spectacle } from './fx';
import { loadModel, loadTint, setLean, setLight, type ModelAsset } from './actor';
import { Stack, begin, breathe, memory, prime } from './assets';
import { chipName, guess, remember, setMemory, type Quality } from './device';
import { loadMotions } from './motion';
import { modelId } from './models';
import { Pace, sharpness } from './pace';
import { Sun } from './sun';
import { Tile, Trail } from './particles';
import { loadStage, type Stage } from './stage';
import { light, quick } from './shade';

export type { Quality };
/** what a fighter wears: another outfit (model), recoloured clothes (tint) or solid gold */
export interface Look3D { model?: string; tint?: string; gold?: boolean; }

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const io = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** Renders a match. It only ever reads the simulation. */
/** arenas under an open sky */
const SKY = new Set(['rooftop', 'depot', 'ambulance', 'fish', 'flowers', 'cemetery', 'clocktower']);

export class GameView {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(30, 2, 0.1, 80);
  readonly sun = new Sun(); readonly fx = new Fx(); private show = new Spectacle(this.fx); stage: Stage | null = null; private debris: Debris | null = null; views: (FighterView | null)[] = [null, null, null, null]; private trails: (Trail | null)[] = [];
  private pos = new THREE.Vector3(0, 1.3, 6); private look = new THREE.Vector3(0, 1.05, 0); private mode = ''; private time = 0; private shakeT = 0; private dark = 0; private punch = 0;
  private quality: Quality = 'high'; private pace = new Pace(); private saving = false; private cineSeed = 0; showFps = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    const r = this.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0x0a0718); this.scene.add(this.fx.group, this.show.group, this.sun.group); this.resize();
  }
  /** 'auto' picks a level by the graphics chip and goes down a step when the game still runs slowly */
  setQuality(want: Quality | 'auto') { this.auto = want === 'auto'; if (want === 'auto') { this.best ??= guess(this.renderer); want = this.best; } setMemory(want); quick.on = want === 'low'; this.use(want); }
  get level() { return this.quality; }
  get chip() { return (this.chipIs ??= chipName(this.renderer).replace(/^ANGLE \((.*)\)$/, '$1').replace(/,\s*OpenGL.*$/, '').slice(0, 48)); }
  private chipIs: string | null = null;
  private auto = false; private best: Quality | null = null;
  private use(q: Quality) { if (q !== this.quality) this.pace = new Pace(); this.quality = q; this.pace.rest(); this.resize(); this.sun.quality(q); setLight(q !== 'high'); this.debris?.lines(q !== 'low'); this.stage?.crowd?.thin(q === 'low' ? 0.55 : 1); this.stage?.light(this.renderer, q === 'low'); if (q === 'low') this.spare(); else setLean(false); }
  resize() {
    const w = Math.max(2, this.canvas.clientWidth || innerWidth), h = Math.max(2, this.canvas.clientHeight || innerHeight); const full = sharpness(this.quality, h, devicePixelRatio || 1); this.pace.limit(this.quality, h, full);
    this.renderer.setPixelRatio(full * (this.saving ? this.pace.scale : 1)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.renderer.getDrawingBufferSize(light.uRes.value); this.stage?.mirror?.size(this.quality === 'high' ? 320 : 160, w / h);
  }
  async load(cfg: MatchCfg, looks: Look3D[] = []) {
    this.unload(); this.saving = true; let again = false; const done = begin(); try {
    const [stage, , ...as] = await Promise.all([loadStage(cfg.stage), loadMotions(), ...cfg.chars.map(async (c, i) => { if (c < 0) return null; const l = looks[i], a = await loadModel(modelId(l?.model ?? ROSTER[c].id)); return { a, t: l?.tint ? await loadTint(a.meta.id, l.tint) : undefined, g: l?.gold }; })]);
    await prime(this.renderer, [...(stage as Stage).textures, ...(as as ({ a: ModelAsset; t?: (THREE.Texture | undefined)[] } | null)[]).flatMap((e) => (e ? [...e.a.maps.flatMap((m) => [m.color, m.normal, m.surface]), ...(e.t ?? [])] : []))]);
    this.stage = stage as Stage; this.scene.add(this.stage.group); this.sun.setup(this.stage, this.renderer, this.scene);
    cfg.chars.forEach((c, i) => { const e = as[i] as { a: ModelAsset; t?: (THREE.Texture | undefined)[]; g?: boolean } | null; if (!e) { this.views[i] = null; this.trails[i] = null; return; } const v = new FighterView(e.a, c, e.t); if (e.g) v.model.gild(); this.views[i] = v; this.scene.add(v.group, v.shadow); const t = new Trail(v.look.trail); this.trails[i] = t; this.scene.add(t.mesh); });
    this.fx.wet = this.stage.def.wet >= 1; this.debris = new Debris(this.stage.def.id); this.scene.add(this.debris.group);
    this.use(this.quality); this.mode = ''; this.offset = this.offNow = 0; this.camera.clearViewOffset(); for (const c of this.slip) c.x = c.y = 0;
    const ids = cfg.chars.filter((c) => c >= 0).map((c) => ROSTER[c].id); for (const id of ids) { this.fx.stock([id]); this.show.prepare([id]); await breathe(); } for (const v of this.views) v?.pack();
    await this.rehearse(); if (await this.tune(cfg)) again = true;
    } finally { done(); }
    if (again) { quick.on = this.quality === 'low'; setMemory(this.quality); await this.load(cfg, looks); }
  }
  /**
   * Everything that can appear in this fight is drawn once, very small, while the shutter is down. The graphics chip builds its
   * programs and takes in its pictures now, and not in the middle of a super move, where it would freeze the fight.
   */
  private async rehearse() {
    const r = this.renderer, s = this.scene; s.fog = this.stage!.fog; this.fx.lay(true); this.show.lay(true); await r.compileAsync(s, this.camera).catch(() => { /* then they are built by the drawing below */ });
    const hid: THREE.Object3D[] = [], none: { count: number }[] = []; s.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.count === 0) { none.push(m); m.count = 1; } }); this.stage!.shadowPlane.visible = this.quality !== 'low';
    r.setViewport(0, 0, 48, 24); r.render(s, this.camera); this.settle(); this.resize(); for (const o of hid) o.visible = false; for (const m of none) m.count = 0; this.fx.lay(false); this.show.lay(false); await breathe();
  }
  private pixel = new Uint8Array(4);
  /** waits until the graphics chip has really finished */
  private settle() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel); }
  /** seconds between two pictures of this screen, set by the app */
  period = 1 / 60;
  /**
   * Measures how long this phone needs for one picture of this fight, still behind the shutter, and chooses how many pixels it can
   * draw with time to spare. Returns true if even the fewest pixels are too many and the level went down.
   */
  private async tune(cfg: MatchCfg): Promise<boolean> {
    const m = createMatch(cfg); m.ph = Ph.Fight; m.f = 1; const time = async (scale: number) => { this.pace.full = scale; this.resize(); let best = 1e9; for (let i = 0; i < 7; i++) { const t = performance.now(); this.frame(m, m, 1, 0.001); const sent = performance.now() - t; this.settle(); const all = performance.now() - t; if (i > 1) best = Math.min(best, all - sent * 0.5); if (i > 2 && best < 5) break; if (i > 3 && best > 60) break; if (i % 3 === 2) await breathe(); } return best; };
    // 60 pictures per second are a must. Screens that can show 90 or 120 get them if a slightly smaller picture is enough for that
    const must = 11.7, wish = Math.min(must, this.period * 700), floor = this.pace.floor; let a = await time(1), s = 1, end = a;
    if (a > wish && floor < 0.98) { const b = await time(floor), per = Math.max(0, a - b) / (1 - floor * floor), rest = a - per, goal = b <= wish ? wish : must; s = a <= goal ? 1 : per > 0 ? Math.max(floor, Math.min(1, Math.sqrt(Math.max(0, goal - rest) / per))) : floor; end = b; }
    // still too slow with the fewest pixels: lighter bodies, simpler filtering, fewer spectators. Once needed, it stays that way
    if (end > must && this.quality === 'low' && !memory.lean) { setLean(true); this.spare(); end = await time(floor); s = floor; if (a < end) a = end; }
    this.pace.full = s; this.speed = { picture: a, small: end, scale: s }; this.resize(); this.mode = ''; this.time = 0; for (const v of this.views) v?.snap();
    if (end > must * 1.35 && this.auto && this.quality !== 'low') { this.quality = this.best = this.quality === 'high' ? 'medium' : 'low'; remember(this.best); return true; } return false;
  }
  private spare() { if (!memory.lean || !this.stage) return; this.stage.crowd?.thin(0.35); for (const t of this.stage.textures) if (t instanceof Stack) t.filter(this.renderer, true); }
  /** what the last measurement said, in milliseconds; shown next to the frame rate */
  speed = { picture: 0, small: 0, scale: 1 };
  unload() { if (this.saving) { this.saving = false; this.resize(); } this.film = null; this.party = 0; this.stage?.dispose(); this.stage = null; this.fx.empty(); this.show.empty(); this.debris?.dispose(); this.debris = null; this.views.forEach((v, i) => { v?.dispose(); this.trails[i]?.dispose(); }); this.views = [null, null, null, null]; this.trails = []; }

  /** effects for things that just happened */
  events(evs: GameEvent[], s: Match) {
    const fx = this.fx, st = this.stage;
    for (const e of evs) {
      const x = e.x / M, y = e.y / M, f = s.fs[e.w], v = this.views[e.w]; const o = f ? act(s, 1 - f.team) : null, dir = f && o ? Math.sign(f.x - o.x) || 1 : 1, d = f && f.c >= 0 ? ROSTER[f.c] : null;
      const shake = (n: number) => { fx.shake = Math.max(fx.shake, n); };
      switch (e.t) {
        case 'hit': case 'counter': { const p = Math.min(2.1, e.a / 62) + (e.t === 'counter' ? 0.35 : 0); fx.hit(x, y, e.b, p, dir); v?.hit(e.t === 'counter' ? 0xffe0a0 : 0xffffff, 0.75); v?.impact(-1, y, 0.35 + p * 0.4); shake(0.018 + p * 0.028); if (st) { st.excite += p * 0.22; if (p > 1.3) st.flash(0xffffff, 0.1 * p); } break; }
        case 'cinehit': fx.hit(x, y + (Math.random() - 0.5) * 0.7, e.b, e.a === 2 ? 2.4 : 1.1, dir); v?.hit(0xffffff, e.a === 2 ? 0.8 : 0.45); v?.impact(-1, 0.8 + Math.random() * 0.8, e.a === 2 ? 1.3 : 0.7); shake(e.a === 2 ? 0.24 : 0.07); if (e.a === 2) { st?.flash(0xffffff, 0.7); st?.shock(1); fx.crumbs(x, 16); this.debris?.hop(x, 1.2); if (Math.abs(x) > 3.2) this.debris?.burst(x, Math.sign(x), 10); fx.crack(x); fx.burst(x, 1, e.b, 30, 7, 1.2); } break;
        case 'block': fx.block(x, y, dir, e.b); v?.impact(-1, 1, 0.28); shake(0.012); break;
        case 'armor': fx.block(x, y, dir, 'gold'); v?.hit(0xffc83a, 0.8); shake(0.03); break;
        case 'parry': fx.ring(x, y, 0x9fe8ff, 2.6, 0.35, false); fx.block(x, y, dir); shake(0.06); st?.flash(0x9fd8ff, 0.4); break;
        case 'launch': fx.dust(x, 7); shake(0.07); break;
        case 'wall': fx.hit(x, y, 'heavy', 1.7, -Math.sign(x)); fx.dust(x, 8, -Math.sign(x), 1.4); shake(0.2); if (st) { st.excite += 0.8; st.shock(0.8); } fx.crumbs(x, 12); this.debris?.hop(x, 0.6); this.debris?.burst(x, Math.sign(x) || 1, 16); break;
        case 'bounce': fx.crack(x); fx.dust(x, 9, 0, 1.3); shake(0.13); break;
        case 'fall': fx.dust(x, 8, dir, 1.1); shake(0.05); break;
        case 'slam': fx.hit(x, y + 0.3, e.b, 1.8, dir); fx.crack(x); fx.dust(x, 10, 0, 1.4); shake(0.2); if (st) { st.excite += 0.7; st.shock(0.6); } fx.crumbs(x, 9); this.debris?.hop(x, 1); if (Math.abs(x) > 3.4) this.debris?.burst(x, Math.sign(x), 7, 0.85); break;
        case 'quake': fx.crack(x); fx.ring(x, 0.05, d?.accent ?? 0xffffff, 4, 0.45); fx.dust(x, 8, 0, 1.3); shake(0.14); st?.shock(0.5); fx.crumbs(x, 8); this.debris?.hop(x, 0.9); break;
        case 'ko': fx.hit(x, y, 'heavy', 2.6, dir); fx.burst(x, y, 'gold', 18, 6); shake(0.3); st?.flash(0xffffff, 1.1); if (st) { st.excite = 1.6; st.shock(0.9); } this.debris?.hop(x, 0.8); this.punch = 1; break;
        case 'super': st?.flash(d?.accent ?? 0xffffff, 0.8); fx.ring(x, 1.1, d?.accent ?? 0xffffff, 6, 0.6, false); fx.burst(x, 1.1, s.fs[e.w] ? ROSTER[f.c].moves[e.a]?.super?.fx ?? 'gold' : 'gold', 26, 6, 1.1); if (st) st.excite += 1; break;
        case 'cine': this.show.start(d!.id); this.cineSeed++; break;
        case 'tag': fx.dust(x, 10, 0, 1.3); fx.ring(x, 1, d?.accent ?? 0xffffff, 3, 0.35, false); if (st) st.excite += 0.6; break;
        case 'dash': fx.dust(x, 4, -e.a * (f?.face ?? 1), 0.8); break; case 'jump': fx.dust(x, 4, 0, 0.8); break; case 'land': fx.dust(x, e.a ? 7 : 4, 0, e.a ? 1.1 : 0.8); break; case 'side': fx.dust(x, 4, 0, 0.7); break;
        case 'boom': fx.hit(x, y + 0.3, 'fire', 2.2, 1); fx.burst(x, y + 0.3, 'fire', 22, 6, 1.3); fx.dust(x, 10, 0, 1.6); fx.ring(x, 0.05, 0xff8a2a, 3.4, 0.4); shake(0.2); break;
        case 'clash': case 'pop': fx.burst(x, y, 'water', 12, 4); fx.ring(x, y, 0xffffff, 1.8, 0.3, false); break;
        case 'reflect': fx.ring(x, y, 0xffd75e, 2, 0.3, false); fx.block(x, y, dir, 'gold'); break;
        case 'freeze': fx.burst(x, 1, 'ice', 16, 3.4, 1.1); break; case 'root': fx.burst(x, 0.3, 'leaf', 14, 2.6); break; case 'slip': fx.burst(x, 0.2, 'water', 12, 3.6); break;
        case 'sleep': case 'bubble': fx.burst(x, 1.2, e.t === 'sleep' ? 'sound' : 'water', 10, 2.4); break;
        case 'pulse': fx.ring(x, y, 0xb06bff, 2.8, 0.35, false); break;
        case 'door': fx.ring(x, 1.1, 0xffd75e, 2.2, 0.3, false); fx.burst(x, 1, 'gold', 8, 3); break; case 'dig': fx.dust(x, 12, 0, 1.4); fx.crack(x); break;
        case 'rewind': fx.ring(x, 1, 0x7fa0ff, 2.6, 0.4, false); fx.burst(x, 1, 'time', 10, 3); break; case 'timestop': fx.ring(x, 1, 0xffd75e, 14, 0.7, false); st?.flash(0x6f8aff, 0.8); break;
        case 'buff': case 'boil': case 'undead': fx.ring(x, 0.05, d?.accent ?? 0xffffff, 3.4, 0.5); fx.burst(x, 1, e.t === 'boil' ? 'fire' : e.t === 'undead' ? 'ghost' : 'heal', 18, 4); v?.hit(d?.accent, 0.9); if (e.t === 'undead') { shake(0.2); st?.flash(0x7dffb0, 0.7); } break;
        case 'heal': for (let i = 0; i < 6; i++) fx.icon(x + (Math.random() - 0.5) * 0.6, 0.6 + Math.random(), Tile.plus, 0x7dffa0, 0.22, 1.2); break;
        case 'dot': fx.icon(x, y, e.b === 'fire' ? Tile.flame : Tile.leaf, e.b === 'fire' ? 0xff8a2a : 0x8fe05a, 0.2, 1); break; case 'sizzle': fx.icon(x, 0.2, Tile.flame, 0xff8a2a, 0.24, 1.2); break;
        case 'seal': case 'sealed': fx.icon(x, 1.7, Tile.lock, 0xffd75e, 0.34, 0.6); break; case 'slowed': fx.icon(x, 1.6, Tile.clock, 0xffe28a, 0.34, 0.6); break; case 'beat': fx.ring(x, 0.04, 0x5ef2ff, 1.8, 0.28); break;
        case 'thorns': fx.burst(x, 1.1, 'leaf', 6, 3); break; case 'gone': if (e.a === 3) fx.burst(x, y, 'water', 9, 3); break;
        case 'win': this.party = Math.max(s.w0, s.w1) >= s.cfg.rounds && e.w < 2 ? 5 : 0; break;
        case 'round': this.party = 0; this.show.stop(); fx.clear(); this.debris?.clear(); break;
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ camera
  private orbit = 0;
  /** the replay camera: low, close and from behind the winner; t runs from 0 to 1 */
  film: { side: 1 | -1; t: number } | null = null;
  /** jump to another moment: nothing may glide over from the old one */
  cut() { this.fx.clear(); this.show.stop(); this.debris?.clear(); this.mode = ''; this.fx.shake = 0; this.punch = 0; for (const v of this.views) v?.snap(); }
  private direct(s: Match, a: number, dt: number) {
    const A = act(s, 0), B = act(s, 1), P = T1, L = T2; let mode = 'fight', k = 7;
    const X = (f: typeof A) => this.views[who(f)]?.group.position.x ?? f.x / M, H = (f: typeof A) => this.views[who(f)]?.model.rig.height ?? 1.75;
    const ax = X(A), bx = X(B), sep = Math.abs(ax - bx), top = Math.max(A.y, B.y) / M, asp = this.camera.aspect; const need = (w: number) => w / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * asp);
    const tall = Math.max(H(A), H(B)); let mid = Math.max(-3.9, Math.min(3.9, (ax + bx) / 2)); let dist = Math.max(4.75 + (tall - 1.75) * 1.2, need(sep + 2.15)) + top * 0.85; P.set(mid, 1.26 + top * 0.3, dist); L.set(mid, 1.0 + (tall - 1.75) * 0.35 + top * 0.56, 0);
    // the camera walks around the pair: it turns toward the middle of the arena near the edges and swings along when somebody steps aside
    const za = this.views[who(A)]?.group.position.z ?? 0, zb = this.views[who(B)]?.group.position.z ?? 0, line = Math.atan2(zb - za, Math.max(0.9, sep)) * (bx >= ax ? 1 : -1); const want = mid * 0.032 + Math.max(-0.3, Math.min(0.3, line * 0.75)); this.orbit += (want - this.orbit) * Math.min(1, dt * (Math.abs(line) > 0.03 ? 6 : 2.2));
    P.x = mid + Math.sin(this.orbit) * dist + Math.sin(this.time * 0.61) * 0.018; P.z = Math.cos(this.orbit) * dist; P.y += Math.sin(this.time * 0.83) * 0.01;
    let dark = 0; const close = s.freeze > 0 && s.freezeBy >= 0; for (const f of [A, B]) { const v = this.views[who(f)]; if (v) v.hidden = close && s.freezeBy !== who(f); }
    if (this.film) { const { side, t } = this.film, yaw = side * (0.98 - 0.62 * io(t)), d = 4.15 - 0.35 * Math.sin(t * Math.PI) + (tall - 1.75) * 1.4 + top * 0.5 + Math.max(0, sep - 1.6) * 0.6; mode = 'film'; k = 12; P.set(Math.max(-6.2, Math.min(6.2, mid + Math.sin(yaw) * d)), 0.6 + 0.45 * t + top * 0.3, Math.cos(yaw) * d); L.set(mid + side * -0.1, 1.04 + (tall - 1.75) * 0.4 + top * 0.5 - 0.12 * t, 0); dark = 0.12; }
    else if (s.ph === Ph.Intro && s.round === 1) { const t = (s.pf + a) / INTRO_FIRST; const f = t < 0.4 ? A : B, h = H(f), x = X(f), q = t < 0.4 ? t / 0.4 : (t - 0.4) / 0.4; if (t < 0.8) { mode = t < 0.4 ? 'ia' : 'ib'; P.set(x + f.face * (0.55 - 0.3 * q), h * 0.8, 2.5 + 0.35 * q); L.set(x + f.face * 0.05, h * 0.72, 0); } else k = 5; }
    else if (s.freeze > 0 && s.freezeBy >= 0) { const f = s.fs[s.freezeBy], h = H(f), q = 1 - s.freeze / 44; mode = 'super'; P.set(X(f) + f.face * mix(1.25, 0.95, q), h * 0.86, mix(2.0, 1.75, q)); L.set(X(f) + f.face * 0.1, h * 0.85, 0); dark = 1; }
    else if (A.st === St.Cine || B.st === St.Cine) { const f = A.st === St.Cine && A.mv >= 0 ? A : B, dur = ROSTER[f.c].moves[f.mv]?.super?.dur ?? 150, n = Math.floor(f.sf / 38), last = f.sf > dur - 62; mode = 'cine' + this.cineSeed + (last ? 'L' : n); const v = last ? [0.12 * f.face, 6, 1.5] : [[0.62, 4.2, 1.0], [-0.5, 4.5, 1.7], [0.3, 3.7, 0.8], [-0.2, 4.9, 1.9]][n % 4]; const an = v[0] * f.face + (f.sf % 38) * 0.004; P.set(mid + Math.sin(an) * v[1], v[2], Math.cos(an) * v[1]); L.set(mid, 1.15, 0); dark = 0.85; k = 9; }
    else if (A.st === St.Grab || B.st === St.Grab) { P.z = Math.min(P.z, 4.3); P.x += 0.5 * (A.st === St.Grab ? A.face : B.face); P.y = 1.35; k = 5; }
    else if (s.ph === Ph.Ko) { P.z = Math.min(P.z, 4.7); k = 3.5; dark = s.pf < 50 ? 0.4 : 0; const l = A.hp <= 0 ? A : B; L.x = P.x = mix(mid, X(l), 0.4); }
    else if ((s.ph === Ph.RoundEnd || s.ph === Ph.Over) && s.winner >= 0) { const f = s.winner === 2 ? A : act(s, s.winner), h = H(f), q = io((s.pf + a) / 110); mode = 'win' + s.round; const z = this.views[who(f)]?.zOff ?? 0; P.set(X(f) + f.face * mix(-0.9, 0.35, q), h * 0.66, mix(4.25, 3.6, q) + z); L.set(X(f), h * 0.585, z); k = 6; }
    // hard cuts between shots, smooth inside a shot
    const cut = mode !== this.mode && (this.mode === '' || mode !== 'fight' || this.mode.startsWith('ib') === false && !this.mode.startsWith('win')); const soft = this.mode === 'ib' && mode === 'fight';
    if (cut && !soft) { this.pos.copy(P); this.look.copy(L); } this.mode = mode;
    const t = 1 - Math.exp(-k * dt); this.pos.lerp(P, t); this.look.lerp(L, 1 - Math.exp(-k * 1.25 * dt)); this.dark += (dark - this.dark) * Math.min(1, dt * 9);
    this.shakeT += dt * 46; const sh = this.fx.shake; this.fx.shake = Math.max(0, sh - dt * (0.4 + sh * 5)); this.punch = Math.max(0, this.punch - dt * 1.4);
    this.offNow += (this.offset - this.offNow) * Math.min(1, dt * 4); if (Math.abs(this.offNow) > 0.002) this.camera.setViewOffset(this.canvas.clientWidth, this.canvas.clientHeight, this.offNow * this.canvas.clientWidth, 0, this.canvas.clientWidth, this.canvas.clientHeight); else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    this.camera.position.set(this.pos.x + Math.sin(this.shakeT * 1.1) * sh, this.pos.y + Math.sin(this.shakeT * 1.7 + 1) * sh, this.pos.z - this.punch * 0.25); this.camera.up.set(Math.sin(this.shakeT * 1.3) * sh * 0.16, 1, 0); this.camera.lookAt(this.look.x + Math.sin(this.shakeT) * sh * 0.4, this.look.y + Math.cos(this.shakeT * 1.4) * sh * 0.4, 0);
  }

  /** pushes the picture sideways (-0.5..0.5 of the screen) so a panel can sit next to the winner */
  offset = 0; private offNow = 0; private slip: { x: number; y: number }[] = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));

  frame(cur: Match, prev: Match, alpha: number, dt: number, corrected = false) {
    this.time += dt; light.uTime.value = this.time; const s = cur;
    const stopped = (t: number) => s.stopT > 0 && s.stopBy !== t;
    this.views.forEach((v, i) => { if (!v) return; const f = s.fs[i], o = act(s, 1 - f.team); const g = v.group.position, ox = g.x, oy = g.y; v.update(s, f, prev.fs[i], o, alpha, stopped(f.team) ? 0 : dt, this.views[who(o)]);
      // a late packet moved this fighter: glide to the right place instead of jumping
      const c = this.slip[i]; if (corrected) { const dx = ox - g.x, dy = oy - g.y; if (Math.abs(dx) < 1.3 && Math.abs(dy) < 1.3) { c.x = dx; c.y = dy; } } if (c.x || c.y) { const k = Math.exp(-dt * 16); c.x *= k; c.y *= k; if (Math.abs(c.x) + Math.abs(c.y) < 0.004) c.x = c.y = 0; g.x += c.x; g.y += c.y; v.shadow.position.x += c.x; }
      const lim = v.trail.limb, T = v.tips; const tip = lim === 'w' ? T.w : T[lim], mid = lim === 'w' ? T.wm : lim === 'l' ? T.lm : lim === 'r' ? T.rm : lim === 'a' ? T.am : T.bm; if (f.stop <= 0 || !v.trail.on) this.trails[i]!.push(tip, mid, v.trail.on && v.group.visible, dt); });
    if (this.show.active) { const A = act(s, 0), B = act(s, 1), f = A.st === St.Cine && A.mv >= 0 ? A : B.st === St.Cine && B.mv >= 0 ? B : null; if (!f) this.show.stop(); else { const v = act(s, 1 - f.team), dur = ROSTER[f.c].moves[f.mv].super!.dur; this.show.update(f.sf + alpha, dur, (f.x + v.x) / 2 / M, v.x / M, f.face, this.time, dt); } }
    this.direct(s, alpha, dt);
    if (this.stage) { this.stage.setDark(Math.max(this.dark, s.stopT > 0 ? 0.7 : 0), 1); this.stage.update(this.time, dt, s.f / BEAT); } light.uRimPow.value = 1 + this.dark * 0.8; if (this.stage) this.sun.follow(this.look.x, this.dark, this.stage);
    this.fx.objects(s.ob, alpha, this.time, dt, EMPTY); this.weather(dt, s); this.fx.parts.update(dt); this.debris?.update(dt); this.scene.fog = this.stage?.fog ?? null; if (this.quality !== 'low' && this.stage?.mirror) this.stage.reflect(this.renderer, this.scene, this.camera, this.noMirror()); this.renderer.render(this.scene, this.camera);
    // keep the frame rate up on weaker phones, but never at the price of a blurred picture
    const slow = this.pace.frame(dt); if (slow === 'size') this.resize(); else if (slow === 'heavy' && this.auto && this.quality !== 'low') { this.best = this.quality === 'high' ? 'medium' : 'low'; this.use(this.best); }
  }
  /** the last win of a match: fireworks where there is a sky, confetti where there is a roof. In the rain it thunders now and then */
  onSound: ((name: string, vol: number, rate: number, wait: number, pan: number) => void) | null = null;
  private party = 0; private nextPop = 0; private bolt = 9; private bolt2 = 0;
  private weather(dt: number, s: Match) {
    const st = this.stage, P = this.fx.parts, R = (a: number, b: number) => a + Math.random() * (b - a); if (!st) return;
    if (st.def.air === 'rain' && !this.film) { this.bolt -= dt; if (this.bolt2 > 0 && (this.bolt2 -= dt) <= 0) st.flash(0xffffff, 0.45); if (this.bolt <= 0) { this.bolt = R(11, 26); if (s.ph === Ph.Fight) { st.flash(0xffffff, 0.75); this.bolt2 = 0.15; this.onSound?.('boom', 0.34, 0.36, R(0.3, 0.9), R(-0.5, 0.5)); } } }
    if (this.party <= 0) return; this.party -= dt; this.nextPop -= dt; if (this.nextPop > 0) return; const X = this.look.x, C = [0xff5aa8, 0x3fd0ff, 0xffd23f, 0x7dffb0, 0xff8a2a, 0xc48aff];
    if (SKY.has(st.def.id)) {
      this.nextPop = R(0.16, 0.42); const x = X + R(-6.5, 6.5), y = R(2.7, 4.6), z = R(-9, -7.5), c = C[Math.floor(Math.random() * C.length)], c2 = Math.random() < 0.5 ? 0xffffff : c, v = R(3.2, 5.4), n = 30; P.add({ x, y, z, s0: 1.4, s1: 6, life: 0.4, tile: Tile.glow, color: c, a: 0.85, lift: 2.2 }); P.add({ x, y, z, s0: 1, s1: 3.2, life: 0.2, tile: Tile.star, color: 0xffffff, lift: 2.2 });
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R(-0.1, 0.1), q = v * (i % 3 ? R(0.85, 1) : R(0.4, 0.7)); P.add({ x, y, z, vx: Math.cos(a) * q, vy: Math.sin(a) * q + 0.5, g: 2.6, drag: 1.5, s0: i % 2 ? 0.62 : 0.5, s1: 0.16, life: R(1, 1.7), tile: i % 2 ? Tile.streak : Tile.glow, stretch: i % 2 ? 0.25 : 0, lift: 2.2, color: i % 3 ? c : c2, add: 0.45 }); }
      st.flash(c, 0.22); this.onSound?.('boom', 0.16, R(1.5, 2.2), 0.12, R(-0.7, 0.7));
    } else { this.nextPop = 0.05; for (let i = 0; i < 4; i++) P.add({ x: X + R(-3.6, 3.6), y: R(3.2, 4.2), z: R(-2.6, 0.5), vx: R(-0.5, 0.5), vy: -R(0.4, 1), g: 0.7, drag: 0.9, s0: R(0.05, 0.1), s1: 0.06, rot: R(0, 6), spin: R(-7, 7), life: R(2.2, 3.2), tile: Tile.bit, color: C[Math.floor(Math.random() * C.length)], add: 0 }); }
  }
  private noMirror(): THREE.Object3D[] { const h = this.hideList; h.length = 0; for (const v of this.views) if (v) h.push(v.shadow, ...v.model.lines); return h; }
  private hideList: THREE.Object3D[] = [];
  /** screen position (0..1) of a point in the arena, for text callouts */
  project(x: number, y: number): { x: number; y: number } { T1.set(x, y, 0).project(this.camera); return { x: (T1.x + 1) / 2, y: (1 - T1.y) / 2 }; }
}
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), EMPTY = new Map<number, number>();
