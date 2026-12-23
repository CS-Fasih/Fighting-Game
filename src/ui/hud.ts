import { act, mate } from '../sim/kit';
import { ROSTER } from '../sim/roster';
import { M, MAX_HP, MAX_METER, Ph, St, type Fighter, type GameEvent, type Match } from '../sim/types';
import { canTag } from '../sim/engine';
import { clear, h, icon } from './dom';

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const face = (id: string) => `./assets/portraits/${id}_face.webp`;
export const portrait = (id: string) => `./assets/portraits/${id}.webp`;

/** a bar that touches the page only when its length changes by more than a hair */
class Bar { private at = -1; constructor(readonly el: HTMLElement) {} set(v: number) { const n = Math.round(Math.max(0, Math.min(1, v)) * 400); if (n === this.at) return; this.at = n; this.el.style.transform = `scaleX(${n / 400})`; } }
/** a class that is only switched when it changes */
const mark = (el: HTMLElement, k: string, on: boolean, was: Map<string, boolean>) => { if (was.get(k) !== on) { was.set(k, on); el.classList.toggle(k, on); } };
interface Side { bars: { hp: Bar; red: Bar; ghost: Bar; meter: Bar; mate: Bar }; was: Map<string, boolean>; mateWas: Map<string, boolean>; won: number; hitN: number; dmgN: number; chipN: number;  root: HTMLElement; face: HTMLImageElement; name: HTMLElement; hp: HTMLElement; ghost: HTMLElement; red: HTMLElement; meter: HTMLElement; pips: HTMLElement; mate: HTMLElement; mateFace: HTMLImageElement; mateHp: HTMLElement; chips: HTMLElement; combo: HTMLElement; hits: HTMLElement; dmg: HTMLElement; ghostV: number; key: string; chipKey: string; comboT: number; best: number; mkey: string; at: number; mateAt: number; owner: HTMLElement; wait: number }

export class Hud {
  readonly el: HTMLElement; private L: Side; private R: Side; private clock: HTMLElement; private ring: SVGCircleElement; private big: HTMLElement; private calls: HTMLElement; private banner: HTMLElement; private notes: HTMLElement; private net: HTMLElement; private sec = -1; private mid: HTMLElement; private beat: HTMLElement; private training: HTMLElement; private flashT = 0;
  onPause: (() => void) | null = null;
  /** film bars and the word REPLAY instead of the bars and clock */
  film(on: boolean) { this.el.classList.toggle('film', on); if (on && !this.el.querySelector('.reel')) this.el.append(h('div', { class: 'reel' }, h('b', null, 'REPLAY'), h('span', null, 'Press anything to skip'))); } names: (string | null)[] = [null, null, null, null];
  constructor() {
    const side = (k: 'l' | 'r'): Side => {
      const q = {} as Side; q.root = h('div', { class: 'side ' + k },
        h('div', { class: 'badge' }, (q.face = h('img', { alt: '' }))),
        h('div', { class: 'bars' }, h('div', { class: 'nm' }, (q.name = h('span')), (q.owner = h('em'))), h('div', { class: 'hp' }, (q.red = h('i', { class: 'red' })), (q.ghost = h('i', { class: 'gh' })), (q.hp = h('i', { class: 'fill' }))), h('div', { class: 'row2' }, h('div', { class: 'pw' }, (q.meter = h('i')), h('span', null, 'FINISHER READY')), (q.pips = h('div', { class: 'pips' }))), (q.chips = h('div', { class: 'chips' }))),
        (q.mate = h('div', { class: 'mate' }, (q.mateFace = h('img', { alt: '' })), h('div', { class: 'mhp' }, (q.mateHp = h('i'))))));
      q.combo = h('div', { class: 'combo ' + k }, (q.hits = h('b')), h('span', null, 'HITS'), (q.dmg = h('em'))); q.ghostV = 1; q.key = ''; q.chipKey = ''; q.comboT = 0; q.best = 0; q.mkey = ''; q.wait = 0; q.bars = { hp: new Bar(q.hp), red: new Bar(q.red), ghost: new Bar(q.ghost), meter: new Bar(q.meter), mate: new Bar(q.mateHp) }; q.was = new Map(); q.mateWas = new Map(); q.won = q.hitN = q.dmgN = q.chipN = -1; return q;
    };
    this.L = side('l'); this.R = side('r'); const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.innerHTML = '<circle cx="50" cy="50" r="46" class="dial"/><circle cx="50" cy="50" r="41" class="track"/><circle cx="50" cy="50" r="41" class="prog" pathLength="100" transform="rotate(-90 50 50)"/>'; this.ring = s.querySelector('.prog')!;
    this.el = h('div', { class: 'hud' }, h('div', { class: 'top' }, this.L.root, (this.mid = h('div', { class: 'clock' }, s, (this.clock = h('b')), h('button', { class: 'hudbtn pausebtn', 'aria-label': 'Pause', onclick: () => this.onPause?.() }, icon('pause')))), this.R.root), (this.net = h('div', { class: 'net' })), this.L.combo, this.R.combo, (this.calls = h('div', { class: 'calls' })), (this.notes = h('div', { class: 'notes' })), (this.banner = h('div', { class: 'banner' })), (this.big = h('div', { class: 'big' })), (this.beat = h('div', { class: 'beatbar' })), (this.training = h('div', { class: 'trainbox' })));
  }
  reset(s: Match, names?: (string | null)[]) { this.names = names ?? [null, null, null, null]; for (const q of [this.L, this.R]) { q.key = ''; q.mkey = ''; q.ghostV = 1; q.comboT = 0; q.combo.classList.remove('on'); q.won = q.hitN = q.dmgN = q.chipN = -1; clear(q.pips); for (let i = 0; i < s.cfg.rounds; i++) q.pips.append(h('i')); } clear(this.calls); clear(this.notes); clear(this.big); this.banner.className = 'banner'; this.sec = -1; this.net.textContent = ''; this.el.classList.toggle('notime', !s.cfg.time); this.training.textContent = ''; }

  private side(q: Side, s: Match, team: number, dt: number) {
    const f = act(s, team), d = ROSTER[f.c], o = act(s, 1 - team);
    if (q.at !== f.c * 4 + f.slot || !q.key) { q.at = f.c * 4 + f.slot; q.key = f.c + '.' + f.slot; q.face.src = face(d.id); q.name.textContent = d.name; q.owner.textContent = this.names[team * 2 + f.slot] ?? ''; q.root.style.setProperty('--c', hex(d.color)); q.ghostV = f.hp / MAX_HP; q.root.classList.remove('swap'); void q.root.offsetWidth; q.root.classList.add('swap'); }
    const v = Math.max(0, f.hp) / MAX_HP, B = q.bars; B.hp.set(v); B.red.set(v + f.red / MAX_HP); if (o.combo > 0 || f.combo > 0) q.wait = 0.35; else q.wait -= dt; if (q.wait <= 0 || q.ghostV < v) q.ghostV += (v - q.ghostV) * Math.min(1, dt * 9); B.ghost.set(Math.max(v, q.ghostV)); mark(q.root, 'low', v <= 0.25 && v > 0, q.was);
    B.meter.set(f.meter / MAX_METER); mark(q.root, 'full', f.meter >= MAX_METER, q.was); const w = team ? s.w1 : s.w0; if (w !== q.won) { q.won = w; [...q.pips.children].forEach((p, i) => p.classList.toggle('won', i < w)); }
    const p = mate(s, f); if (p.c >= 0) { if (q.mateAt !== p.c * 4 + p.slot || !q.mkey || q.mkey === '-') { q.mateAt = p.c * 4 + p.slot; q.mkey = p.c + '.' + p.slot; q.mateFace.src = face(ROSTER[p.c].id); q.mate.classList.add('on'); } B.mate.set(p.hp / MAX_HP); mark(q.mate, 'out', p.hp <= 0, q.mateWas); mark(q.mate, 'ready', canTag(s, f), q.mateWas); } else if (q.mkey !== '-') { q.mkey = '-'; q.mate.classList.remove('on'); }
    // combo done to the opponent
    if (o.combo > 1 && s.ph <= Ph.Ko) { q.comboT = 1.1; if (q.hitN !== o.combo) { q.hitN = o.combo; q.hits.textContent = String(o.combo); q.combo.classList.remove('pop'); void q.combo.offsetWidth; q.combo.classList.add('on', 'pop'); } if (q.dmgN !== o.cdmg) { q.dmgN = o.cdmg; q.dmg.textContent = o.cdmg + ' damage'; } } else if (q.comboT > 0) { q.comboT -= dt; if (q.comboT <= 0) { q.combo.classList.remove('on'); q.hitN = -1; } }
    const cn = (f.burn > 0 ? 1 : 0) | (f.pois > 0 ? 2 : 0) | (f.slow > 0 ? 4 : 0) | (f.seal > 0 ? 8 : 0) | (f.wet > 60 ? 16 : 0) | (f.pow > 0 ? 32 : 0) | (f.spd > 0 ? 64 : 0) | (v <= 0.25 && v > 0 ? 128 : 0) | (f.r1 > 0 ? 256 : 0) | (Math.min(255, Math.max(0, f.r0)) << 9) | ((f.c + 1) << 17); if (cn === q.chipN) return; q.chipN = cn;
    const ch = [f.burn > 0 && 'BURN', f.pois > 0 && 'POISON', f.slow > 0 && 'SLOW', f.seal > 0 && 'LOCKED', f.wet > 60 && 'SOAKED', f.pow > 0 && 'STRONG', f.spd > 0 && 'FAST', f.r1 > 0 && d.id === 'broth' && 'BOILING', d.id === 'joule' && f.r0 >= 5 && 'CHARGED', d.id === 'terminus' && f.r0 > 0 && 'ARMOR', d.id === 'latch' && f.r0 > 0 && 'KEYS ' + f.r0, v <= 0.25 && v > 0 && 'OVERTIME'].filter(Boolean) as string[]; const ck = ch.join(); if (ck !== q.chipKey) { q.chipKey = ck; clear(q.chips); for (const c of ch) q.chips.append(h('i', { class: 'c-' + c.split(' ')[0].toLowerCase() }, c)); }
  }
  /** unpacks the portraits of a fight beforehand, so that no banner has to wait for its picture */
  async ready(ids: string[]) { this.kept = await Promise.all(ids.flatMap((id) => [portrait(id), face(id)]).map(async (u) => { const i = new Image(); i.src = u; await i.decode().catch(() => { /* shown when it is there */ }); return i; })); }
  private kept: HTMLImageElement[] = [];
  update(s: Match, dt: number, net?: { ping: number; wait: string } | null) {
    this.side(this.L, s, 0, dt); this.side(this.R, s, 1, dt); const t = Math.ceil(s.timer / 60); if (t !== this.sec) { this.sec = t; this.clock.textContent = s.cfg.time ? String(t).padStart(2, '0') : '∞'; this.ring.style.strokeDasharray = `${s.cfg.time ? (100 * s.timer) / (s.cfg.time * 60) : 100} 100`; this.mid.classList.toggle('hurry', s.cfg.time > 0 && t <= 10 && s.ph === Ph.Fight); }
    if (net) { const c = net.wait ? 'wait' : net.ping < 80 ? 'good' : net.ping < 160 ? 'ok' : 'bad'; this.net.className = 'net on ' + c; const x = net.wait || `${net.ping} ms`; if (this.net.textContent !== x) this.net.textContent = x; } else if (this.net.className !== 'net') this.net.className = 'net';
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.el.classList.remove('flash'); }
  }
  shout(text: string, sub = '', cls = '', ms = 1100) { clear(this.big); const e = h('div', { class: 'shout ' + cls }, h('div', { class: 't' }, ...text.split(' ').map((w) => h('span', null, w))), sub ? h('div', { class: 's' }, sub) : null); e.style.setProperty('--ms', ms + 'ms'); this.big.append(e); window.setTimeout(() => e.remove(), ms); }
  call(text: string, x: number, y: number, cls = '') { if (this.calls.childElementCount > 5) this.calls.firstElementChild?.remove(); const e = h('div', { class: 'call ' + cls }, text); e.style.left = Math.max(12, Math.min(88, x * 100)) + '%'; e.style.top = Math.max(26, Math.min(80, y * 100)) + '%'; this.calls.append(e); window.setTimeout(() => e.remove(), 900); }
  note(team: number, name: string, text: string, ms = 2600) { const e = h('div', { class: 'note ' + (team ? 'r' : 'l') }, h('b', null, name), h('p', null, text)); this.notes.append(e); window.setTimeout(() => e.remove(), ms); }

  events(evs: GameEvent[], s: Match, project: (x: number, y: number) => { x: number; y: number }) {
    for (const e of evs) {
      const at = () => project(e.x / M, e.y / M + 0.35), say = (t: string, c = '') => { const p = at(); this.call(t, p.x, p.y, c); }; const f: Fighter | undefined = s.fs[e.w];
      switch (e.t) {
        case 'round': { const last = s.w0 === s.cfg.rounds - 1 && s.w1 === s.cfg.rounds - 1 && s.cfg.rounds > 1; if (e.a === 1) { for (const [t, q] of [[0, act(s, 0)], [1, act(s, 1)]] as [number, Fighter][]) { const d = ROSTER[q.c]; window.setTimeout(() => this.note(t, d.name, d.quote.intro[(s.cfg.seed + t) % d.quote.intro.length], 1500), 250 + t * 1300); } window.setTimeout(() => this.shout(last ? 'FINAL SHIFT' : 'SHIFT 1', '', 'round', 900), 2150); } else this.shout(last ? 'FINAL SHIFT' : 'SHIFT ' + e.a, last ? 'Winner takes the night' : '', 'round', 1200); break; }
        case 'fight': this.shout('CLOCK IN!', '', 'go', 750); break;
        case 'ko': this.shout('CLOCKED OUT!', '', 'ko', 1700); this.el.classList.add('flash'); this.flashT = 0.12; break;
        case 'timeup': this.shout('SHIFT OVER', 'Out of time', 'round', 1500); break;
        case 'win': if (e.w === 2) this.shout('DOUBLE SHIFT', 'Both down', 'round', 1700); else { const d = ROSTER[act(s, e.w).c]; this.shout(e.a ? 'PERFECT SHIFT' : d.name + ' WINS', '', e.a ? 'perfect' : 'win', 2100); window.setTimeout(() => this.note(e.w, d.name, d.quote.win[(s.round + s.cfg.seed) % d.quote.win.length], 1900), 500); } break;
        case 'counter': say('COUNTER!', 'hot'); break; case 'punish': say('PUNISHED', 'cool'); break; case 'armor': say('ARMOR', 'gold'); break; case 'parry': say(e.b ? 'NOPE!' : 'PARRY', 'cool'); break; case 'reflect': say('RETURNED', 'gold'); break; case 'wall': say('WALL SPLAT', 'hot'); break; case 'tech': say('THROW BROKEN', 'cool'); break; case 'slip': say('SLIPPED!', 'cool'); break; case 'sleep': say('LIGHTS OUT', 'cool'); break; case 'seal': say('LOCKED', 'gold'); break; case 'sealed': say('POWERS LOCKED', 'gold'); break; case 'nometer': say('NOT ENOUGH POWER', ''); break; case 'undead': say('NOT YET!', 'hot'); break; case 'freeze': say('FROZEN', 'cool'); break; case 'boil': say('BOILING!', 'hot'); break; case 'timestop': say('TIME STOP', 'gold'); break; case 'call': say('TAG ME IN!', 'gold'); break;
        case 'tag': this.call(e.a ? 'SHIFT CHANGE COMBO!' : 'SHIFT CHANGE!', f!.team ? 0.82 : 0.18, 0.36, 'gold'); break;
        case 'super': { const d = ROSTER[f!.c]; clear(this.banner); this.banner.append(h('div', { class: 'stripe' }), h('img', { src: portrait(d.id), alt: '' }), h('div', { class: 'tx' }, h('small', null, d.name), h('b', null, e.b))); this.banner.style.setProperty('--c', hex(d.color)); this.banner.style.setProperty('--a', hex(d.accent)); this.banner.className = 'banner ' + (f!.team ? 'r' : 'l'); void this.banner.offsetWidth; this.banner.classList.add('on'); window.setTimeout(() => this.banner.classList.remove('on'), 950); break; }
      }
    }
  }
  info(t: string) { if (this.training.textContent !== t) this.training.textContent = t; }
}
void St;
