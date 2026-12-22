import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { FIGHTER_PRICE, SKINS, canPlay, giveFighter, guests, lookFor, ownsFighter, ownsSkin, pay, wearing } from '../meta/economy';
import { commit, save, type Setup } from '../meta/save';
import type { Spot } from '../render/lobby';
import { ROSTER } from '../sim/roster';
import { startVersus } from './flows';
import { home } from './home';
import { LEVELS, STAGE_NAMES, back, btn, clear, face, h, hex, icon, modal, price, put, refreshTips, statBlock, stepper, tips, toast } from './kit';
import { shop } from './shop';

export interface PickOpts {
  title: string; mine: number[]; foes?: number[]; /** labels of the two sides */ sides?: [string, string]; stage?: number; bar?: (Node | null)[]; go: string; onGo: () => void; back: () => void; /** any fighter may be used, owned or not */ free?: boolean; onChange?: () => void; note?: string;
}

/** spend tips on a fighter, with a way out when there are not enough */
export function unlock(app: App, c: number, then: () => void) {
  const d = ROSTER[c], p = FIGHTER_PRICE[d.id] ?? 0; if (save().tips < p) { modal(d.name, [h('p', null, `${d.name} costs ${p.toLocaleString('en-US')} tips and you have ${save().tips.toLocaleString('en-US')}. You earn tips in every fight, from daily tasks and from the punch card.`)], [['Get more tips', () => app.go(shop), 'go'], ['Not now', null]]); return; }
  modal(`Hire ${d.name}?`, [h('p', { class: 'lead' }, price(p)), h('p', null, 'They stay on your crew for good.')], [['Hire', () => { if (!pay(p)) return; giveFighter(d.id); audio.sfx('unlock'); audio.say('ann', 'n_' + d.id, { wait: 0.4 }); toast(`${d.name} joined your crew`, 'user'); then(); }, 'go'], ['Not now', null]]);
}

/** the fighter picker used by every mode */
export function picker(app: App, o: PickOpts): Screen {
  let side = 0, slot = 0; const lists = [o.mine, o.foes ?? []]; const tiles: HTMLElement[] = []; const free = guests(); const panels = [h('div', { class: 'who l' }), h('div', { class: 'who r' })]; const goB = btn(o.go, () => { if (!ok()) return; o.onGo(); }, 'go big', 'play'); goB.dataset.s = 'punch';
  const ok = () => o.free || o.mine.every((c) => canPlay(ROSTER[c].id)); const pickAt = () => lists[side][slot];
  const tabs = h('div', { class: 'sidetabs' }); const sideLabel = o.sides ?? ['You', 'Opponent'];
  const cast = () => {
    const spots: Record<string, Spot | null> = {}; const two = !!o.foes; o.mine.forEach((c, i) => { spots['a' + i] = { c, look: lookFor(c, wearing(ROSTER[c].id)), x: (two ? -1.42 : 0.1) + i * (two ? 0.86 : -0.95), z: -i * 1.05, face: 1 }; });
    (o.foes ?? []).forEach((c, i) => { spots['b' + i] = c < 0 ? null : { c, look: lookFor(c, o.mine.includes(c) && wearing(ROSTER[c].id) !== 1 ? 1 : 0), x: 1.42 - i * 0.86, z: -i * 1.05, face: -1 }; }); app.lobby.cast(spots);
  };
  const panel = (k: number) => {
    const el = panels[k]; clear(el); const l = lists[k]; if (!l.length) return; const c = l[side === k ? Math.min(slot, l.length - 1) : 0]; if (l.length > 1) el.append(h('div', { class: 'slots' }, l.map((q, i) => h('button', { class: side === k && slot === i ? 'on' : '', 'aria-label': `${sideLabel[k]} ${i + 1}`, onclick: () => { side = k; slot = i; draw(); } }, q < 0 ? h('b', null, '?') : h('img', { src: face(ROSTER[q].id), alt: ROSTER[q].name }), h('i', null, String(i + 1))))));
    if (c < 0) { el.append(h('h2', null, 'ANYONE'), h('p', null, 'A surprise from the night crew.')); return; } const d = ROSTER[c], sk = wearing(d.id); const own = SKINS.map((_, i) => i).filter((i) => ownsSkin(d.id, i));
    el.style.setProperty('--c', hex(d.color)); put(el, h('h2', null, d.name), h('p', { class: 'job' }, d.job), k === 0 || !o.foes ? statBlock(c) : null, h('p', { class: 'tr' }, h('b', null, d.trait.name + '. '), d.trait.desc));
    if (k === 0 && !o.free && !canPlay(d.id)) el.append(btn(h('span', null, 'Hire for ', price(FIGHTER_PRICE[d.id] ?? 0)), () => unlock(app, c, draw), 'gold')); else if (k === 0 && own.length > 1) el.append(stepper('Outfit', own, own.indexOf(sk), (i) => SKINS[i].name, (i) => { save().wear[d.id] = i; commit(); cast(); }));
  };
  const draw = () => {
    panel(0); panel(1); tiles.forEach((t, i) => { const c = i < ROSTER.length ? i : -1; t.classList.toggle('on', pickAt() === c); t.classList.toggle('p1', c >= 0 && o.mine.includes(c)); t.classList.toggle('p2', c >= 0 && !!o.foes?.includes(c)); t.classList.toggle('lock', c >= 0 && side === 0 && !o.free && !canPlay(ROSTER[c].id)); if (c < 0) (t as HTMLButtonElement).disabled = side === 0; });
    clear(tabs); if (o.foes) for (const k of [0, 1]) tabs.append(h('button', { class: 'st' + k + (side === k ? ' on' : ''), onclick: () => { side = k; slot = 0; draw(); } }, sideLabel[k])); goB.toggleAttribute('disabled', !ok()); goB.querySelector('span')!.textContent = ok() ? o.go : 'Not hired yet'; cast(); refreshTips(el);
  };
  const choose = (c: number) => {
    const l = lists[side]; const j = l.indexOf(c); if (c >= 0 && j >= 0 && j !== slot) { l[j] = l[slot]; } l[slot] = c; if (c >= 0) { audio.say('ann', 'n_' + ROSTER[c].id, { vol: 0.8 }); app.lobby.cheer((side ? 'b' : 'a') + slot); } o.onChange?.(); if (l.length > 1 && slot === 0) slot = 1; draw();
  };
  const grid = h('div', { class: 'faces' }, [...ROSTER.map((d, i) => { const t = h('button', { class: 'face', style: { '--c': hex(d.color) }, 'aria-label': d.name, 'data-s': 'move', onclick: () => choose(i) }, h('img', { src: face(d.id), alt: '' }), h('i', { class: 'lk' }, icon('lock')), free.includes(d.id) && !ownsFighter(d.id) ? h('i', { class: 'fr' }, 'Free today') : null); tiles.push(t); return t; }), (() => { const t = h('button', { class: 'face any', 'aria-label': 'Anyone', 'data-s': 'move', onclick: () => choose(-1) }, h('b', null, '?')); tiles.push(t); return t; })()]); tiles[o.mine[0]]?.setAttribute('data-first', '1');
  const el = h('div', { class: 'scr select' + (o.foes ? '' : ' solo') }, h('header', null, back(o.back), h('h1', { class: 'neon' }, o.title), h('div', { class: 'grow' }), o.bar ?? null, o.foes ? null : tips()), panels[0], h('div', { class: 'pickbox' }, tabs, grid, o.note ? h('p', { class: 'fine' }, o.note) : null), h('div', { class: 'rcol' }, panels[1], goB));
  app.lobby.dark = 0; void app.lobby.setStage(o.stage === undefined || o.stage < 0 ? 0 : o.stage); app.lobby.aim(o.foes ? [0, 1.12, 5.7] : [0, 1.08, 4.9], o.foes ? [0, 0.84, 0] : [0, 0.86, 0], o.foes ? 0 : 0.02); draw(); return { el, back: o.back, music: 'menu' };
}

const TIMES = [40, 60, 99, 0];
export function rulesModal(q: { rounds: number; time: number; rule: 'one' | 'all' }, tag: boolean, on: () => void) {
  modal('Rules', [stepper('Rounds to win', [1, 2, 3], q.rounds - 1, (v) => String(v), (v) => { q.rounds = v; on(); }), stepper('Round time', TIMES, TIMES.indexOf(q.time), (v) => (v ? v + ' seconds' : 'No limit'), (v) => { q.time = v; on(); }), tag ? stepper('A round is lost when', ['one', 'all'] as const as any, q.rule === 'one' ? 0 : 1, (v) => (v === 'one' ? 'one partner is down' : 'both partners are down'), (v: any) => { q.rule = v; on(); }) : null].filter(Boolean) as Node[], [['Done', null, 'go']]);
}

export function select(app: App, kind: 'vs' | 'tag'): Screen {
  const s = save(), tag = kind === 'tag', q: Setup = tag ? s.tag : s.vs; if (tag) { while (q.a.length < 2) q.a.push(q.a[0] === 1 ? 0 : 1); while (q.b.length < 2) q.b.push(-1); } let local = false; const n = STAGE_NAMES.length - 1;
  const places = [-1, ...Array.from({ length: n }, (_, i) => i)], lv = stepper('Level', LEVELS, q.lv - 1, (v) => v, (_, i) => { q.lv = i + 1; commit(); });
  const mode = h('button', { class: 'chip', onclick: () => { local = !local; mode.lastChild!.textContent = local ? '2 players' : 'Computer'; lv.classList.toggle('hide', local); if (local) toast('Player 2: arrow keys and number pad, or a second gamepad', 'user', 4200); } }, icon('user'), h('span', null, 'Computer')); const can = () => app.input.pads > 0 || !matchMedia('(pointer: coarse)').matches; mode.classList.toggle('hide', !can());
  return picker(app, { title: tag ? 'TAG TEAM' : 'VERSUS', mine: q.a, foes: q.b, stage: q.stage, onChange: () => { if (!tag && q.a[0] >= 0 && canPlay(ROSTER[q.a[0]].id)) s.main = ROSTER[q.a[0]].id; commit(); }, bar: [mode, stepper('Place', places, places.indexOf(q.stage), (v) => (v < 0 ? 'Anywhere' : STAGE_NAMES[v]), (v) => { q.stage = v; commit(); void app.lobby.setStage(v < 0 ? 0 : v); }), lv, h('button', { class: 'chip', onclick: () => rulesModal(q, tag, commit) }, icon('O'), h('span', null, 'Rules'))], go: 'Fight', onGo: () => { commit(); startVersus(app, tag, local); }, back: () => app.go(home) });
}
