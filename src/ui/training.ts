import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import type { Fight } from '../game/fight';
import { LESSONS, type LessonState } from '../game/lessons';
import { earn, wearing } from '../meta/economy';
import { commit, save } from '../meta/save';
import { aiInput, newAi } from '../sim/ai';
import { act } from '../sim/kit';
import { ROSTER, charIndex } from '../sim/roster';
import { BTN, MAX_METER, St, type GameEvent, type Match, type MatchCfg } from '../sim/types';
import { home } from './home';
import { looksFor, seed } from './flows';
import { back, btn, h, icon, modal, stepper, toast, toggle } from './kit';
import { picker } from './select';

export function training(app: App): Screen {
  const s = save(); app.lobby.dark = 0.1; void app.lobby.setStage(12); app.lobby.cast({ me: { c: charIndex('dirtnap'), look: {}, x: 0.35, face: 1 } }); app.lobby.aim([0.1, 1.0, 4.4], [0, 1.0, 0], 0.2);
  const el = h('div', { class: 'scr breakroom' }, h('header', null, back(() => app.go(home)), h('h1', { class: 'neon' }, 'BREAK ROOM')), h('div', { class: 'notes2' }, (() => { const b = h('button', { class: 'post y', onclick: () => lessons(app) }, h('b', null, 'First day'), h('p', null, `${LESSONS.length} short lessons, about three minutes.`), h('small', null, s.lessons >= LESSONS.length ? 'Finished. Do it again any time.' : 'Pays 300 tips when you finish.')); b.dataset.first = '1'; return b; })(), h('button', { class: 'post b', onclick: () => app.go(choose) }, h('b', null, 'Free practice'), h('p', null, 'Any fighter against a dummy that does what you tell it to.'), h('small', null, 'Try fighters you have not hired yet.')))); return { el, back: () => app.go(home), music: 'menu' };
}
function choose(app: App): Screen { const mine = [charIndex(save().main)], foe = [5]; return picker(app, { title: 'FREE PRACTICE', mine, foes: foe, sides: ['You', 'Dummy'], stage: 12, free: true, go: 'Start', back: () => app.go(training), onGo: () => practice(app, mine[0], foe[0] < 0 ? 5 : foe[0]) }); }

const DUMMY = ['Stands still', 'Blocks everything', 'Blocks after a hit', 'Crouches', 'Jumps', 'Attacks low and high', 'Fights back'] as const;
export function practice(app: App, c: number, foe = c === 5 ? 1 : 5) {
  const cfg: MatchCfg = { chars: [c, -1, foe, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 1, time: 0, rule: 'one', stage: 12, seed: seed(), training: true, open: true }; let mode = 0, full = true, best = 0; const mem = newAi(); app.input.split = false;
  const bar = h('div', { class: 'trainbar' }, stepper('Dummy', [...DUMMY], 0, (v) => v, (_, i) => { mode = i; }), toggle('Full power', true, (v) => { full = v; }), h('p', null, 'No hits yet'));
  const info = bar.querySelector('p')!; void app.start({ cfg, looks: looksFor(cfg.chars, [wearing(ROSTER[c].id), 0, 0, 0]), names: [save().name || 'You', null, 'Dummy', null], kind: 'training', team: 0, onEnd: () => {}, again: () => practice(app, c, foe), extra: (p, b) => (p === 2 ? dummy(app.fight!.cur, mode, mem) : b),
    onFrame: (f) => { const s = f.cur, a = s.fs[0], d = s.fs[2]; if (full && a.st !== St.Atk && a.st !== St.Cine) a.meter = MAX_METER; if (d.combo > 1) { best = Math.max(best, d.cdmg); info.textContent = `${d.combo} hits, ${d.cdmg} damage. Best ${best}.`; } } }).then(() => { app.hud.el.append(bar); });
}
const away = (s: Match) => (s.fs[2].x > act(s, 0).x ? BTN.R : BTN.L), near = (s: Match) => (s.fs[2].x > act(s, 0).x ? BTN.L : BTN.R);
function dummy(s: Match, mode: number, mem: ReturnType<typeof newAi>): number {
  const d = s.fs[2], a = act(s, 0), gap = Math.abs(d.x - a.x) / 10000; switch (mode) { case 1: return away(s) | (lowComing(s) ? BTN.D : 0); case 2: return d.combo > 0 || d.st === St.BlockS || d.st === St.BlockC ? away(s) | (lowComing(s) ? BTN.D : 0) : 0; case 3: return BTN.D; case 4: return s.f % 70 < 3 ? BTN.U : 0; case 5: { if (gap > 1.15) return near(s); const t = s.f % 100; return t < 3 ? BTN.K | (Math.floor(s.f / 100) % 2 ? BTN.D : 0) : 0; } case 6: return aiInput(s, d, 4, mem); default: return 0; }
}
const lowComing = (s: Match) => { const a = act(s, 0); return a.st === St.Atk && a.mv >= 0 && ROSTER[a.c].moves[a.mv].hits.some((q) => q.lvl === 'L'); };

/** the first day at work: short lessons, each one checked by what really happens in the fight */
export function lessons(app: App, first = false) {
  const c = charIndex(save().main), foe = c === 5 ? 1 : 5, mate = [0, 1, 3].find((i) => i !== c && i !== foe)!; const cfg: MatchCfg = { chars: [c, mate, foe, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 1, time: 0, rule: 'one', stage: 12, seed: seed(), training: true, open: true }; app.input.split = false;
  let n = 0, wait = 0; const st: LessonState = { count: 0, t: 0, x0: 0, seen: new Set() }; const count = h('b'), title = h('h3'), text = h('p'), steps = h('i', { class: 'xp' }, h('u')); const note = h('div', { class: 'lesson' }, h('small', null), title, text, h('div', { class: 'cnt' }, count, steps), h('button', { class: 'skip hudbtn', onclick: () => next(true) }, 'Skip')); const over = () => n >= LESSONS.length;
  const set = () => { const l = LESSONS[n]; st.count = 0; st.t = 0; st.seen.clear(); st.x0 = app.fight?.cur.fs[0].x ?? 0; note.querySelector('small')!.textContent = `Lesson ${n + 1} of ${LESSONS.length}`; title.textContent = l.title; text.replaceChildren(...l.text(app.input.lastUsed)); draw(); note.classList.remove('in'); void note.offsetWidth; note.classList.add('in'); };
  const draw = () => { const l = LESSONS[n]; count.textContent = `${Math.min(l.goal, Math.floor(st.count))} / ${l.goal}`; (steps.firstChild as HTMLElement).style.width = Math.min(1, st.count / l.goal) * 100 + '%'; };
  const next = (skip = false) => { if (over()) return; if (!skip) { audio.sfx('stamp'); audio.sfx('coin', 0.6, { wait: 0.2 }); } n++; if (over()) { finish(); return; } set(); };
  const finish = () => { const s = save(), pays = s.lessons < LESSONS.length; s.lessons = LESSONS.length; commit(); if (pays) earn(300); audio.sfx('unlock'); app.locked = true; app.fight!.session.paused = true; modal('You are hired', [h('p', null, 'That is all you need. Everything else is timing.'), pays ? h('p', { class: 'lead' }, icon('tip'), ' +300 tips') : null as any].filter(Boolean), [['Start working', () => void app.leave(home), 'go']]); };
  void app.start({ cfg, looks: looksFor(cfg.chars, [wearing(ROSTER[c].id), 0, 0, 0]), names: [save().name || 'You', 'Partner', 'Dummy', null], kind: 'lesson', team: 0, onEnd: () => {}, extra: (p, b) => (p === 2 && !over() ? LESSONS[n].dummy(app.fight!.cur) : p === 0 ? b : 0),
    onFrame: (f: Fight, evs: GameEvent[], dt: number) => { if (over() || f.session.paused) return; const s = f.cur, l = LESSONS[n], a = act(s, 0); st.t += dt; if (l.full && a.st !== St.Atk && a.st !== St.Cine) a.meter = MAX_METER; if (wait > 0) { wait -= dt; if (wait <= 0) next(); return; } if (s.ph !== 1) return; const b = st.count; l.check(s, evs, st); if (st.count !== b) { draw(); if (Math.floor(st.count) > Math.floor(b)) audio.sfx('tick'); } if (st.count >= l.goal) wait = 0.7; } }).then(() => { app.hud.el.append(note); set(); }); void first;
}

/** the very first start: straight into the job */
export function welcome(app: App): Screen {
  app.lobby.dark = 0; const el = h('div', { class: 'scr welcome' }, h('div', { class: 'paper offer' }, h('h2', null, 'Job offer'), h('p', null, 'The tower clock stopped at midnight and the sun has not come up since. Everybody in Halogen City is still on the night shift.'), h('p', null, 'The Night Manager will not let anyone clock out. Somebody has to go up there and change his mind.'), h('div', { class: 'acts' }, (() => { const b = btn('Show me how to fight', () => lessons(app, true), 'go'); b.dataset.first = '1'; return b; })(), btn('I know how', () => { save().lessons = Math.max(save().lessons, 1); commit(); app.go(home); })))); return { el, music: 'menu' };
}
void toast;
