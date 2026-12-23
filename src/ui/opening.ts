import type { App, MakeScreen, Screen } from '../app';
import { audio } from '../audio/audio';
import { commit, save } from '../meta/save';
import { loadModel } from '../render/actor';
import type { Spot } from '../render/lobby';
import { modelId } from '../render/models';
import { charIndex, ROSTER } from '../sim/roster';
import { h } from './kit';

// The opening film: six shots with the game's own fighters and places. New players see it once; Settings shows it again.

type V = [number, number, number];
interface Shot { stage: number; cast: Record<string, Spot>; /** camera and what it looks at, from the first to the last picture */ p: [V, V]; l: [V, V]; secs: number; text: string; dark?: number; on?: () => void }
const who = (id: string, x: number, o: Partial<Spot> = {}): Spot => ({ c: charIndex(id), look: {}, x, face: 1, ...o });
const say = (id: string, line: string, at: number) => window.setTimeout(() => audio.say(id, line), at);
export const SHOTS: Shot[] = [
  { stage: 11, cast: {}, p: [[-1.6, 1.0, 6.6], [0.3, 1.9, 4.4]], l: [[0, 2.4, -6], [0, 4.3, -7]], secs: 4.4, text: 'The tower clock stopped at midnight.', on: () => { for (let i = 0; i < 4; i++) audio.sfx('tick', 0.9 - i * 0.12, { wait: 0.2 + i * 0.75, rate: 0.9 - i * 0.14 }); audio.sfx('boom', 0.8, { wait: 3.1, rate: 0.5 }); } },
  { stage: 0, cast: { a: who('joule', 0.95, { z: 0.1, face: -1, pose: 'stance' }) }, p: [[-3.4, 2.5, 5.2], [-0.2, 1.3, 4.1]], l: [[1.5, 2.2, -5], [0.62, 1.22, 0]], secs: 4, text: 'The sun has not come up since.', on: () => audio.sfx('volt', 0.5, { wait: 1.6 }) },
  { stage: 1, cast: { a: who('broth', -0.75, { z: 0.35, pose: 'win' }), b: who('sameday', 0.75, { z: -0.35, face: -1, pose: 'win' }) }, p: [[-2.1, 0.8, 4.2], [0.5, 1.2, 4.3]], l: [[-0.7, 1.2, 0], [0.05, 1.05, 0]], secs: 4.2, text: 'Everybody in Halogen City is still on the night shift.', on: () => audio.sfx('fire', 0.5, { wait: 0.4 }) },
  { stage: 2, cast: { a: who('terminus', -0.8, { z: 0.1, pose: 'intro' }), b: who('suds', 0.55, { z: 0.4, face: -1, pose: 'intro' }), c: who('velvet', 1.7, { z: -0.7, face: -1, pose: 'win' }) }, p: [[2.6, 1.7, 5.4], [0.7, 1.25, 4.4]], l: [[0.2, 1.3, 0], [0.3, 1.15, 0]], secs: 4, text: 'And everybody has had enough.', on: () => audio.sfx('ooh', 0.6, { wait: 0.8 }) },
  { stage: 11, cast: { a: who('curfew', 0, { z: 0.2, pose: 'intro' }) }, p: [[1.3, 0.85, 5.6], [0.5, 1.3, 2.9]], l: [[0.15, 2.45, 0], [0.02, 1.72, 0]], secs: 5, text: 'Only one man wants it to stay this way.', dark: 0.12, on: () => { say('curfew', 'intro0', 900); audio.sfx('time', 0.6, { wait: 0.2, rate: 0.7 }); } },
  { stage: 0, cast: { a: who('joule', 0, { z: 0.9, pose: 'win' }), b: who('velvet', -1.25, { z: 0, pose: 'intro' }), c: who('terminus', 1.3, { z: 0, face: -1, pose: 'intro' }), d: who('stat', 2.3, { z: -0.9, face: -1, pose: 'win' }), e: who('broth', -2.4, { z: -0.8, pose: 'win' }) }, p: [[0, 0.6, 6.9], [0, 1.0, 5.3]], l: [[0, 1.5, 0], [0, 1.25, 0]], secs: 3.8, text: 'Somebody has to go up there.', on: () => audio.sfx('cheer', 0.5, { wait: 1.2 }) },
];
const ease = (x: number) => x * x * (3 - 2 * x), wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms)), mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export const opening = (after: MakeScreen): MakeScreen => (app: App): Screen => {
  let over = false, shot: Shot | null = null, t = 0, next: (() => void) | null = null; const L = app.lobby;
  const line = h('p'), logo = h('img', { src: './assets/ui/logo.svg', alt: 'FIGHT SHIFT' }), finish = () => { if (over) return; over = true; const s = save(); if (!s.seen.includes('opening')) { s.seen.push('opening'); commit(); } app.go(after); };
  const el = h('div', { class: 'scr opening dim' }, h('i', { class: 'black' }), line, logo, h('button', { class: 'skip', 'data-first': '1', 'data-s': 'move', 'aria-label': 'Skip', onclick: finish }, h('span', null, 'Skip')));
  const run = async () => {
    for (let i = 0; i < SHOTS.length && !over; i++) {
      const s = SHOTS[i], n = SHOTS[i + 1]; el.classList.add('dim'); line.classList.remove('on'); await wait(i ? 240 : 0); if (over) return; shot = null; L.clear(); L.dark = s.dark ?? 0; await L.setStage(s.stage); if (over) return; L.cast(s.cast); L.aim(s.p[0], s.l[0], 0, true);
      for (let k = 0; k < 120 && !L.ready && !over; k++) await wait(60); await wait(280); if (over) return;
      t = 0; shot = s; line.textContent = s.text; el.classList.remove('dim'); void line.offsetWidth; line.classList.add('on'); s.on?.(); if (n) { L.ahead(n.stage); for (const q of Object.values(n.cast)) void loadModel(modelId(ROSTER[q.c].id)); }
      await new Promise<void>((r) => { next = r; });
    }
    if (over) return; el.classList.add('dim', 'end'); line.classList.remove('on'); audio.sfx('superhit', 1, { rate: 0.8 }); audio.say('ann', 'title', { wait: 0.35 }); await wait(2300); finish();
  };
  return { el, music: 'boss', back: finish, enter: () => { void run(); }, leave: () => { over = true; next?.(); L.forget(); }, tick: (dt) => { if (!shot || over) return; t += dt; const k = ease(Math.min(1, t / shot.secs)); L.aim(mix(shot.p[0], shot.p[1], k), mix(shot.l[0], shot.l[1], k), 0, true); if (t >= shot.secs) { const f = next; next = null; f?.(); } } };
};
