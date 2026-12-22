import index from './index.json';

// All sound. Effects and voices live in "sprites": one MP3 per group with many sounds in a row.
// Each sprite starts with a short blip; MP3 decoders add a little silence, and the blip shows exactly how much.

type Sprite = Record<string, number[]>;
const SFX = index.sfx as unknown as Sprite, VOICE = index.voice as unknown as Record<string, Sprite>, MUSIC = index.music as Record<string, number>;
export type Track = 'menu' | 'fightA' | 'fightB' | 'fightC' | 'fightD' | 'boss';

class Audio {
  private ctx: AudioContext | null = null; private out!: { music: GainNode; sfx: GainNode; voice: GainNode; duck: GainNode };
  private bufs = new Map<string, Promise<{ b: AudioBuffer; off: number } | null>>(); private ready = new Map<string, { b: AudioBuffer; off: number }>();
  private song: { name: string; src: AudioBufferSourceNode; g: GainNode } | null = null; private want: Track | null = null; private last = new Map<string, number>(); private talk = new Map<string, { src: AudioBufferSourceNode; until: number }>(); private vol = { music: 0.6, sfx: 0.9, voice: 1 };

  /** browsers only allow sound after the first touch */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; } const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C({ latencyHint: 'interactive' })); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.12; lim.connect(c.destination);
    const g = (to: AudioNode) => { const n = c.createGain(); n.connect(to); return n; }; const duck = g(lim); this.out = { duck, music: g(duck), sfx: g(lim), voice: g(lim) }; this.volumes(this.vol); void c.resume(); void this.load('sfx'); void this.load('v_ann'); if (this.want) { const w = this.want; this.want = null; this.music(w); }
  }
  volumes(v: { music: number; sfx: number; voice: number }) { this.vol = { music: v.music, sfx: v.sfx, voice: v.voice }; if (!this.ctx) return; this.out.music.gain.value = v.music * v.music * 0.75; this.out.sfx.gain.value = v.sfx * v.sfx * 0.9; this.out.voice.gain.value = v.voice * v.voice * 1.1; }
  sleep(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  private load(name: string): Promise<{ b: AudioBuffer; off: number } | null> {
    let p = this.bufs.get(name); if (p || !this.ctx) return p ?? Promise.resolve(null); const c = this.ctx;
    p = fetch(`./assets/audio/${name}.mp3`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((a) => new Promise<AudioBuffer>((ok, no) => { const q = c.decodeAudioData(a, ok, no); if (q) q.catch(no); })).then((b) => {
      let off = 0; if (!name.startsWith('m_')) { const d = b.getChannelData(0), n = Math.floor(b.sampleRate * 0.2); let top = 0; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > top) { top = v; off = i / b.sampleRate; } } } const e = { b, off }; this.ready.set(name, e); return e;
    }).catch(() => { this.bufs.delete(name); return null; }); this.bufs.set(name, p); return p;
  }
  /** fetch the voices of the fighters about to play and forget the others */
  cast(ids: string[]) { const keep = new Set(['sfx', 'v_ann', ...ids.map((i) => 'v_' + i)]); for (const k of [...this.bufs.keys()]) if (k.startsWith('v_') && !keep.has(k)) { this.bufs.delete(k); this.ready.delete(k); } return Promise.all(ids.map((i) => this.load('v_' + i))); }

  private play(file: string, at: number[], bus: AudioNode, vol: number, rate: number, pan: number, wait = 0) {
    const c = this.ctx!, e = this.ready.get(file); if (!e || !at) return null; const s = c.createBufferSource(); s.buffer = e.b; s.playbackRate.value = rate; const g = c.createGain(); g.gain.value = vol; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); g.connect(p); p.connect(bus); } else g.connect(bus); s.start(c.currentTime + wait, e.off + at[0], at[1] + 0.03); return s;
  }
  sfx(name: string, vol = 1, o: { rate?: number; pan?: number; vary?: number; gap?: number; wait?: number } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const now = c.currentTime + (o.wait ?? 0); if (now - (this.last.get(name) ?? -9) < (o.gap ?? 0.035)) return; this.last.set(name, now);
    this.play('sfx', SFX[name], this.out.sfx, vol, (o.rate ?? 1) * (1 + (Math.random() - 0.5) * (o.vary ?? 0)), o.pan ?? 0, o.wait);
  }
  /** a spoken line. A speaker never talks over themselves; "keep" lets a running line finish. */
  say(who: string, line: string, o: { vol?: number; keep?: boolean; wait?: number; pan?: number } = {}) {
    const c = this.ctx, at = VOICE[who]?.[line]; if (!c || c.state !== 'running' || !at) return 0; const t = this.talk.get(who); if (t && t.until > c.currentTime + (o.wait ?? 0)) { if (o.keep) return 0; try { t.src.stop(c.currentTime + (o.wait ?? 0)); } catch { /* already over */ } }
    const s = this.play('v_' + who, at, this.out.voice, o.vol ?? 1, 1, o.pan ?? 0, o.wait); if (!s) return 0; this.talk.set(who, { src: s, until: c.currentTime + (o.wait ?? 0) + at[1] }); if (who === 'ann') this.duck(0.55, at[1] + (o.wait ?? 0)); return at[1];
  }
  length(who: string, line: string) { return VOICE[who]?.[line]?.[1] ?? 0; }
  hush() { for (const t of this.talk.values()) try { t.src.stop(); } catch { /* already over */ } this.talk.clear(); }
  private duck(to: number, secs: number) { const g = this.out.duck.gain, t = this.ctx!.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.05); g.setTargetAtTime(1, t + secs, 0.25); }

  music(name: Track | null, fade = 0.6) {
    if (this.want === name) return; this.want = name; const c = this.ctx; if (!c) return; const old = this.song; this.song = null;
    if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, fade / 3); old.src.stop(c.currentTime + fade * 1.6); if (old.name !== 'menu') { this.bufs.delete('m_' + old.name); this.ready.delete('m_' + old.name); } }
    if (!name) return; void this.load('m_' + name).then((e) => { if (!e || this.want !== name || this.song) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = e.b; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + MUSIC[name]; g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, 0.12); s.connect(g); g.connect(this.out.music); s.start(0, 0.12); this.song = { name, src: s, g }; });
  }
  /** muffles the music while the game is paused */
  dim(on: boolean) { if (this.ctx) this.out.duck.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, 0.08); }
}
export const audio = new Audio();
