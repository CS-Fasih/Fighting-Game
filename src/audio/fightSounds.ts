import { act } from '../sim/kit';
import { ROSTER } from '../sim/roster';
import { M, MAX_HP, Ph, type GameEvent, type Match } from '../sim/types';
import { audio, type Track } from './audio';

/** which song belongs to which place */
export const SONG: Track[] = ['fightA', 'fightC', 'fightB', 'fightB', 'fightA', 'fightD', 'fightB', 'fightC', 'fightD', 'fightC', 'fightD', 'boss', 'fightA'];
const FX: Record<string, [string, number]> = { volt: ['volt', 0.7], fire: ['fire', 0.7], ice: ['ice', 0.6], water: ['water', 0.7], sound: ['sound', 0.8], leaf: ['leaf', 0.8], ghost: ['ghost', 0.55], time: ['time', 0.5], gold: ['gold', 0.5], slash: ['leaf', 0.6] };
const pick = (n: number) => Math.floor(Math.random() * n);

/** turns what happened in the fight into sound */
export class FightSounds {
  private low = new Set<number>(); private hits = 0;
  constructor(private quiet = false) {}
  events(evs: GameEvent[], s: Match) {
    for (const e of evs) {
      const f = s.fs[e.w], pan = (e.x / M) * 0.11, id = f && f.c >= 0 ? ROSTER[f.c].id : ''; const fx = (k: string, v = 1, o: any = {}) => audio.sfx(k, v, { pan, vary: 0.12, ...o }); const el = (t: string, k = 1) => { const q = FX[t]; if (q) fx(q[0], q[1] * k, { gap: 0.09 }); };
      switch (e.t) {
        case 'round': {
          this.low.clear(); const last = s.w0 === s.cfg.rounds - 1 && s.w1 === s.cfg.rounds - 1 && s.cfg.rounds > 1; if (this.quiet) break;
          if (e.a === 1) { [act(s, 0), act(s, 1)].forEach((q, t) => audio.say(ROSTER[q.c].id, 'intro' + ((s.cfg.seed + t) % ROSTER[q.c].quote.intro.length), { wait: 0.25 + t * 1.3, pan: t ? 0.3 : -0.3 })); audio.say('ann', last ? 'final' : 'shift1', { wait: 2.15 }); } else audio.say('ann', last ? 'final' : 'shift' + Math.min(4, e.a)); audio.sfx('chime', 0.4, { wait: e.a === 1 ? 2.1 : 0 }); break;
        }
        case 'fight': if (!this.quiet) audio.say('ann', 'clockin'); audio.sfx('punch', 0.8); break;
        case 'move': { const m = ROSTER[f.c].moves[e.a]; if (!m) break; const d = m.hits[0]?.dmg ?? 0; fx(d >= 80 ? 'whoosh3' : d >= 50 ? 'whoosh2' : 'whoosh1', 0.55); if (m.cmd.includes('S') ? Math.random() < 0.5 : Math.random() < (d >= 70 ? 0.4 : 0.14)) audio.say(id, 'hit' + pick(3), { vol: 0.62, keep: true, pan }); if (m.cmd.includes('S') && !m.hits.length) fx('gold', 0.3); break; }
        case 'hit': fx(e.a >= 70 ? 'heavy1' : 'hit' + (1 + (this.hits++ % 3)), e.a >= 70 ? 1 : 0.85); el(e.b); if (e.a >= 60 && Math.random() < 0.4) audio.say(id, 'hurt' + pick(2), { vol: 0.6, keep: true, pan }); break;
        case 'counter': fx('counter', 1); fx('heavy2', 0.8); el(e.b); audio.say(id, 'hurt' + pick(2), { vol: 0.7, keep: true, pan }); break;
        case 'heavy': fx('heavy2', 0.55, { gap: 0.08 }); break; case 'cinehit': fx(e.a === 2 ? 'superhit' : 'hit' + (1 + pick(3)), 1); el(e.b, 0.8); if (e.a === 2) audio.sfx('ooh', 0.7); break;
        case 'block': fx('block', 0.7); break; case 'armor': fx('armor', 0.9); break; case 'parry': fx('parry', 1); break; case 'tech': fx('parry', 0.7, { rate: 1.2 }); break; case 'reflect': fx('gold', 0.9); break;
        case 'wall': fx('wall', 1); audio.sfx('ooh', 0.45); break; case 'bounce': fx('slam', 0.7); break; case 'fall': fx('fall', 0.8); break; case 'slam': fx('slam', 1.1); el(e.b); audio.say(id, 'hurt0', { vol: 0.65, keep: true, pan }); break; case 'quake': fx('slam', 0.9, { rate: 0.8 }); break; case 'launch': fx('whoosh3', 0.8, { rate: 1.25 }); break;
        case 'grab': fx('grab', 0.8); break; case 'jump': fx('jump', 0.4); break; case 'dash': fx('dash', 0.45); break; case 'side': fx('whoosh1', 0.35, { rate: 0.8 }); break; case 'land': fx('step', e.a ? 0.8 : 0.5); break;
        case 'super': audio.sfx('superon', 1); audio.say(id, 'super', { wait: 0.12, vol: 1.1 }); break; case 'cine': audio.sfx('ooh', 0.4); break;
        case 'ko': audio.sfx('ko', 1.15); if (!this.quiet) audio.say('ann', 'ko', { wait: 0.35 }); audio.sfx('cheer', 0.8, { wait: 0.5 }); audio.say(id, 'lose', { wait: 1.25, vol: 0.85, pan }); break;
        case 'timeup': audio.say('ann', 'over'); audio.sfx('punch', 1); break;
        case 'win': if (this.quiet) break; if (e.w === 2) audio.say('ann', 'double'); else { const d = ROSTER[act(s, e.w).c]; if (e.a) audio.say('ann', 'perfect'); else { const l = audio.say('ann', 'n_' + d.id); audio.say('ann', 'wins', { wait: l * 0.86 }); } audio.say(d.id, 'win' + ((s.round + s.cfg.seed) % d.quote.win.length), { wait: 1.5 }); audio.sfx('cheer', 0.7, { gap: 0.4, wait: 0.3 }); } break;
        case 'tag': audio.sfx('tag', 1); if (!this.quiet) audio.say('ann', 'change', { vol: 0.8, keep: true }); break; case 'call': fx('tag', 0.4, { rate: 1.2 }); break; case 'down1': audio.sfx('ko', 0.7); break;
        case 'boom': fx('boom', 1); break; case 'spawn': fx('whoosh2', 0.4); break; case 'clash': fx('water', 0.5); break; case 'pop': fx('bubble', 0.8, { rate: 1.4 }); break; case 'bubble': fx('bubble', 0.8); break; case 'slip': fx('water', 0.8); break; case 'freeze': fx('ice', 0.9); break; case 'root': fx('leaf', 0.9); break; case 'sleep': fx('sound', 0.7, { rate: 0.8 }); break; case 'pulse': fx('sound', 0.8); break;
        case 'heal': fx('heal', 0.7); break; case 'boil': fx('fire', 1); break; case 'buff': fx('heal', 0.7); break; case 'undead': fx('ghost', 1); break; case 'timestop': fx('time', 1); break; case 'rewind': fx('time', 0.9, { rate: 1.3 }); break; case 'door': fx('step', 0.9, { rate: 0.7 }); fx('gold', 0.4); break; case 'dig': fx('slam', 0.7, { rate: 1.2 }); break;
        case 'seal': case 'key': fx('gold', 0.5, { rate: 1.2 }); break; case 'sealed': case 'nometer': audio.sfx('no', 0.5, { gap: 0.4 }); break; case 'slowed': fx('time', 0.6); break; case 'dot': fx('fire', 0.18, { rate: 1.5 }); break; case 'sizzle': fx('fire', 0.3, { rate: 1.3 }); break; case 'thorns': fx('leaf', 0.5); break; case 'trait': fx('volt', 0.3); break;
      }
    }
    if (s.ph === Ph.Fight) for (const t of [0, 1]) { const f = act(s, t), k = t * 2 + f.slot; if (f.hp > 0 && f.hp <= MAX_HP * 0.25 && !this.low.has(k)) { this.low.add(k); audio.sfx('overtime', 0.6); if (!this.quiet) audio.say('ann', 'overtime', { keep: true, vol: 0.85 }); } }
  }
}
