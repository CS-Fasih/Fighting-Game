import { audio } from '../audio/audio';
import { save } from '../meta/save';
import { ROSTER } from '../sim/roster';
import { clear, h, icon, local, put, view, type ICON } from './dom';

// Shared parts of the menus.

export type Ic = keyof typeof ICON;
export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const face = (id: string) => `./assets/portraits/${id}_face.webp`;
export const portrait = (id: string) => `./assets/portraits/${id}.webp`;
export const STAGE_NAMES = ['Rooftop Sign', 'Broth Alley', 'Gate 12 Depot', 'Ambulance Bay', 'Closed Mall', 'Club Lull', 'Sorting Hub', '4 AM Fish Market', 'Hall of Doors', 'Flower Market', 'Cemetery Hill', 'Midnight Clocktower', 'Break Room'];
export const STAGE_FILES = ['rooftop', 'alley', 'depot', 'ambulance', 'mall', 'club', 'sorting', 'fish', 'doors', 'flowers', 'cemetery', 'clocktower', 'gym'];
export const LEVELS = ['Trainee', 'Temp', 'Part-timer', 'Regular', 'Night crew', 'Supervisor', 'Shift boss', 'Sleepless'];

export function btn(label: string | Node, go: (() => void) | null, cls = '', ic?: Ic) { return h('button', { class: 'btn ' + cls, onclick: go ? () => go() : null, disabled: !go }, ic ? icon(ic) : null, typeof label === 'string' ? h('span', null, label) : label); }
export function back(go: () => void) { return h('button', { class: 'backb', 'aria-label': 'Back', 'data-s': 'back', onclick: go }, icon('back')); }
export function tips() { return h('div', { class: 'tips' }, icon('tip'), h('b', { 'data-tips': '' }, num(save().tips))); }
export const refreshTips = (root: ParentNode) => { for (const e of root.querySelectorAll('[data-tips]')) e.textContent = num(save().tips); };
export function price(n: number) { return h('span', { class: 'price' }, icon('tip'), num(n)); }

/** picks one of several values with arrows, or by tapping through them */
export function stepper<T>(label: string, vals: T[], at: number, text: (v: T, i: number) => string, set: (v: T, i: number) => void) {
  let i = Math.max(0, at); const out = h('b', null, text(vals[i], i)); const go = (d: number) => { i = (i + d + vals.length) % vals.length; out.textContent = text(vals[i], i); set(vals[i], i); };
  const el = h('div', { class: 'step' }, h('small', null, label), h('div', null, h('button', { 'aria-label': `${label}: previous`, onclick: () => go(-1) }, icon('back')), h('button', { class: 'val', onclick: () => go(1) }, out), h('button', { class: 'nx', 'aria-label': `${label}: next`, onclick: () => go(1) }, icon('back')))); return el;
}
export function toggle(label: string, on: boolean, set: (v: boolean) => void, sub = '') { const b = h('button', { class: 'tog' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), onclick: () => { on = !on; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); set(on); } }, h('span', null, label, sub ? h('small', null, sub) : null), h('i')); return b; }
export function slider(label: string, v: number, min: number, max: number, set: (v: number) => void, show = (x: number) => Math.round(x * 100) + '%') {
  const out = h('b', null, show(v)), fill = h('i'), knob = h('u'), bar = h('div', { class: 'bar', tabindex: '0', role: 'slider', 'aria-label': label }, fill, knob); const draw = () => { const p = (v - min) / (max - min); fill.style.width = p * 100 + '%'; knob.style.left = p * 100 + '%'; out.textContent = show(v); }; const upd = (x: number) => { v = Math.max(min, Math.min(max, x)); draw(); set(v); };
  const at = (e: PointerEvent) => { const r = bar.getBoundingClientRect(); const p = view.turned ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; upd(min + Math.max(0, Math.min(1, p)) * (max - min)); };
  bar.addEventListener('pointerdown', (e) => { try { bar.setPointerCapture(e.pointerId); } catch { /* synthetic */ } at(e); }); bar.addEventListener('pointermove', (e) => { if (e.buttons) at(e); }); bar.addEventListener('nav', (e: any) => upd(v + (e.detail as number) * (max - min) * 0.1)); draw(); return h('div', { class: 'slide' }, h('span', null, label), bar, out);
}

export function pips(n: number, of = 5) { return h('span', { class: 'pp' }, Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' }))); }
export function statBlock(c: number) { const s = ROSTER[c].stats; return h('dl', { class: 'stats' }, (['power', 'speed', 'reach', 'defense', 'tricks'] as const).map((k) => [h('dt', null, k), h('dd', null, pips(s[k]))])); }

let layer: HTMLElement; export const setOverlay = (e: HTMLElement) => { layer = e; };
export interface Modal { el: HTMLElement; close: () => void; }
const open: Modal[] = []; export const topModal = () => open[open.length - 1];
/** a card on top of everything. Buttons close it unless they return true. */
export function modal(title: string, body: (Node | string)[], buttons: [string, (() => boolean | void) | null, string?][] = [['OK', null]], cls = ''): Modal {
  const m = {} as Modal & { cancel?: () => void }; const prev = document.activeElement as HTMLElement | null; m.close = () => { const i = open.indexOf(m); if (i >= 0) open.splice(i, 1); m.el.classList.remove('on'); window.setTimeout(() => m.el.remove(), 180); prev?.focus?.({ preventScroll: true }); };
  m.el = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-label': title }, h('div', { class: 'sheet' }, title ? h('h2', null, title) : null, h('div', { class: 'body' }, body), buttons.length ? h('div', { class: 'acts' }, buttons.map(([t, f, c]) => h('button', { class: 'btn ' + (c ?? ''), onclick: () => { if (!f || f() !== true) m.close(); } }, h('span', null, t)))) : null));
  layer.append(m.el); void m.el.offsetWidth; m.el.classList.add('on'); open.push(m); return m;
}
export const say = (text: string) => modal('', [h('p', { class: 'lead' }, text)]);
let toasts = 0;
export function toast(text: string, ic: Ic = 'star', ms = 2600) { const e = h('div', { class: 'toast', style: { '--n': toasts++ } }, icon(ic), h('span', null, text)); layer.append(e); window.setTimeout(() => { e.classList.add('off'); window.setTimeout(() => { e.remove(); toasts = Math.max(0, toasts - 1); }, 250); }, ms); }

/** drag to scroll. The browser does it by itself except when the whole game is turned sideways. */
export function scroller(el: HTMLElement, axis: 'x' | 'y' = 'y') {
  el.classList.add('scroll', 's' + axis); let id = -1, from = 0, start = 0, moved = false, v = 0, last = 0, lt = 0;
  el.addEventListener('pointerdown', (e) => { if (!view.turned && e.pointerType === 'touch') return; id = e.pointerId; const q = local(e); from = last = axis === 'y' ? q.y : q.x; start = axis === 'y' ? el.scrollTop : el.scrollLeft; moved = false; v = 0; lt = e.timeStamp; });
  addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const q = local(e), p = axis === 'y' ? q.y : q.x; if (!moved && Math.abs(p - from) < 8) return; moved = true; if (axis === 'y') el.scrollTop = start - (p - from); else el.scrollLeft = start - (p - from); const dt = e.timeStamp - lt; if (dt > 0) v = v * 0.6 + ((p - last) / dt) * 0.4; last = p; lt = e.timeStamp; });
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; if (!moved) return; const stop = (c: Event) => { c.stopPropagation(); c.preventDefault(); }; el.addEventListener('click', stop, { capture: true, once: true }); window.setTimeout(() => el.removeEventListener('click', stop, true), 30); const glide = () => { if (id !== -1 || Math.abs(v) < 0.02) return; if (axis === 'y') el.scrollTop -= v * 16; else el.scrollLeft -= v * 16; v *= 0.94; requestAnimationFrame(glide); }; glide(); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); if (axis === 'x') el.addEventListener('wheel', (e) => { if (!e.deltaX) { el.scrollLeft += e.deltaY; } }, { passive: true }); return el;
}

/** moves the focus with arrow keys or a gamepad: nearest button in that direction */
export function navigate(root: HTMLElement, dir: 'up' | 'down' | 'left' | 'right') {
  const cur = document.activeElement as HTMLElement; if (cur?.getAttribute('role') === 'slider' && root.contains(cur) && (dir === 'left' || dir === 'right')) { cur.dispatchEvent(new CustomEvent('nav', { detail: dir === 'left' ? -1 : 1 })); return; }
  const all = [...root.querySelectorAll<HTMLElement>('button:not([disabled]),input,[tabindex="0"]')].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden'); if (!all.length) return;
  if (!cur || !all.includes(cur)) { (root.querySelector<HTMLElement>('[data-first]') ?? all[0]).focus(); audio.sfx('move', 0.5); return; }
  const box = (e: HTMLElement) => { const r = e.getBoundingClientRect(); const a = local({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); return a; }; const a = box(cur); let best: HTMLElement | null = null, bs = 1e9;
  for (const e of all) { if (e === cur) continue; const b = box(e), dx = b.x - a.x, dy = b.y - a.y; const [f, s] = dir === 'left' ? [-dx, dy] : dir === 'right' ? [dx, dy] : dir === 'up' ? [-dy, dx] : [dy, dx]; if (f < 4) continue; const d = f + Math.abs(s) * 2.2; if (d < bs) { bs = d; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); audio.sfx('move', 0.5); }
}
export { clear, h, icon, put };
