import { audio } from '../audio/audio';
import { FightSounds, SONG } from '../audio/fightSounds';
import type { Look3D } from '../render/gameView';
import { canTag, hashMatch } from '../sim/engine';
import { act, mate } from '../sim/kit';
import { ROSTER } from '../sim/roster';
import { MAX_METER, Ph, type GameEvent, type MatchCfg } from '../sim/types';
import type { Online } from '../net/online';
import type { RollbackSession } from '../net/rollback';
import type { App } from '../app';
import { save } from '../meta/save';
import { Replay } from './replay';
import { LocalSession, type Session } from './session';

/** what the player did in a fight; feeds pay, daily tasks and the shift report */
export interface Tally { won: boolean; draw: boolean; rounds: [number, number]; combo: number; damage: number; counters: number; finishers: number; perfects: number; powers: number; throws: number; walls: number; swaps: number; frames: number; }
export interface FightOpts {
  cfg: MatchCfg; looks: Look3D[]; names: (string | null)[]; kind: 'arcade' | 'versus' | 'local' | 'training' | 'lesson' | 'online' | 'show';
  /** the side of the person holding this phone */
  team: 0 | 1; online?: Online; session?: RollbackSession; song?: boolean;
  /** extra buttons for a player place each frame, e.g. the practice dummy */
  extra?: (place: number, bits: number) => number; onFrame?: (f: Fight, evs: GameEvent[], dt: number) => void; /** how to start the same thing again */ again?: () => void; onEnd: (t: Tally, f: Fight) => void;
}

export class Fight {
  readonly session: Session; readonly tally: Tally = { won: false, draw: false, rounds: [0, 0], combo: 0, damage: 0, counters: 0, finishers: 0, perfects: 0, powers: 0, throws: 0, walls: 0, swaps: 0, frames: 0 };
  done = false; private endT = 0; private sounds: FightSounds; private lastFrame = -1; walkover = -1;
  constructor(readonly app: App, readonly o: FightOpts) { this.session = o.session ?? new LocalSession(o.cfg); this.sounds = new FightSounds(o.kind === 'training' || o.kind === 'lesson'); if (o.song !== false) audio.music(SONG[o.cfg.stage] ?? 'fightA'); if (!o.session && !o.online && o.kind !== 'training' && o.kind !== 'lesson') this.replay = new Replay(o.cfg); }
  get cur() { return this.session.cur; }
  /** the last blow of a match is shown once more; not online, where both phones must keep the same time */
  private replay: Replay | null = null; private held: GameEvent[] = []; private quiet = 0; private tapped = false; private free = false; private readonly tap = () => { this.tapped = true; };
  private film(dt: number) {
    const { app } = this, R = this.replay!; if (app.locked) dt = 0; this.quiet += dt; const bits = app.input.read(0); if (!bits) this.free = true; /* a button still held from the fight does not count */ const skip = this.quiet > 0.5 && (this.tapped || (this.free && bits !== 0)), q = skip ? null : R.play(dt), v = app.view;
    if (q) { if (q.ev.length) { v.events(q.ev, q.cur); for (const e of q.ev) if (e.t === 'ko') { audio.sfx('superhit', 0.9, { rate: 0.55 }); audio.sfx('ooh', 0.6, { rate: 0.8 }); } else if (e.t === 'hit' || e.t === 'counter' || e.t === 'cinehit') audio.sfx('heavy1', 0.8, { rate: 0.6 }); else if (e.t === 'move') audio.sfx('whoosh2', 0.5, { rate: 0.6 }); } v.film!.t = q.t; v.frame(q.cur, q.prev, q.alpha, q.dt); return; }
    removeEventListener('pointerdown', this.tap); R.stop(); v.film = null; v.cut(); app.hud.film(false); audio.dim(false); this.session.paused = false; const evs = this.held; this.held = []; this.play(evs);
  }
  private play(evs: GameEvent[]) { const { app } = this, m = this.cur; app.view.events(evs, m); app.hud.events(evs, m, (x, y) => app.view.project(x, y)); this.sounds.events(evs, m); this.count(evs); }
  /** online fights carry on behind the pause menu */
  get canPause() { return !this.o.online; }

  tick(dt: number) {
    if (this.replay?.on) { this.film(dt); return; }
    const { app, o } = this, s = this.session; const two = o.kind === 'local';
    const evs = s.tick(dt, () => { const a = app.input.read(0); if (o.online) return [app.locked ? 0 : a, 0, 0, 0]; const b = two ? app.input.read(1) : 0; const b4 = [0, 0, 0, 0]; b4[o.team * 2] = app.locked ? 0 : a; if (two) b4[(1 - o.team) * 2] = app.locked ? 0 : b; if (o.extra) for (let i = 0; i < 4; i++) b4[i] = o.extra(i, b4[i]); return b4; });
    const m = s.cur; const R = this.replay; if (R) { if (m.ph === Ph.RoundEnd && m.pf <= 6 && R.ready && Math.max(m.w0, m.w1) >= m.cfg.rounds && evs.some((e) => e.t === 'win') && save().set.replay) { this.held = evs; s.paused = true; this.quiet = 0; this.tapped = this.free = false; window.setTimeout(() => { this.tapped = false; if (this.replay?.on) addEventListener('pointerdown', this.tap, { once: true }); }, 400); R.start(); app.view.film = { side: act(m, m.winner === 1 ? 1 : 0).x < act(m, m.winner === 1 ? 0 : 1).x ? -1 : 1, t: 0 }; app.view.cut(); app.hud.film(true); audio.dim(true); audio.sfx('dash', 0.6, { rate: 0.5 }); return; } R.record(m, evs); }
    if (evs.length) this.play(evs);
    app.view.frame(m, s.prev, s.alpha, dt, s.corrected); s.corrected = false; const on = o.online, r = o.session;
    app.hud.update(m, dt, on && r ? { ping: Math.round(r.stats.ping || on.ping), wait: on.silence() > 0.9 ? 'WAITING FOR THE OTHER SIDE' : '' } : null);
    const f = act(m, o.team), p = mate(m, f); app.pad.state(f.meter >= MAX_METER, p.c >= 0 && p.hp > 0, p.c >= 0 && canTag(m, f)); o.onFrame?.(this, evs, dt); if (this.done) return;
    if (on && r) { const w = on.forfeit(); if (w >= 0) { this.walkover = w; on.report(w, hashMatch(m)); this.finish(w); return; } if (r.settled) on.report(m.winner, hashMatch(m)); }
    if (m.ph === Ph.Over) { this.endT += dt; if (this.endT > (on && !on.told ? 4 : 0.5)) this.finish(m.winner); }
  }
  private finish(w: number) { this.done = true; const t = this.tally, m = this.cur, me = this.o.team; t.won = w === me; t.draw = w === 2 || w < 0; t.rounds = me ? [m.w1, m.w0] : [m.w0, m.w1]; t.frames = m.f; this.o.onEnd(t, this); }

  private count(evs: GameEvent[]) {
    const m = this.cur, me = this.o.team, t = this.tally; if (m.f <= this.lastFrame) return; this.lastFrame = m.f; const foe = act(m, 1 - me); if (foe.combo > t.combo) t.combo = foe.combo; if (foe.cdmg > t.damage) t.damage = foe.cdmg;
    for (const e of evs) {
      const f = m.fs[e.w], mine = f?.team === me; switch (e.t) {
        case 'counter': if (!mine) t.counters++; if (!mine && this.power()) t.powers++; break; case 'hit': if (!mine && this.power()) t.powers++; break; case 'cine': if (mine) t.finishers++; break; case 'win': if (e.w === me && e.a) t.perfects++; break;
        case 'slam': if (!mine) t.throws++; break; case 'wall': if (!mine) t.walls++; break; case 'tag': if (mine) t.swaps++; break;
      }
    }
  }
  private power() { const a = act(this.cur, this.o.team), mv = ROSTER[a.c].moves[a.mv]; return !!mv && mv.cmd.includes('S') && !mv.super; }
}
