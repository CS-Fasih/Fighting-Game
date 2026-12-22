import type { Input } from '../input';
import { BTN } from '../sim/types';
import { h, icon, local, view } from './dom';

export interface TouchPrefs { size: number; opacity: number; fixed: boolean; swap: boolean; haptics: boolean; }
export const buzz = (ms: number, on = true) => { if (on) try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };

interface Btn { id: string; bits: number; x: number; y: number; r: number; el: HTMLElement; reach: number }

/** On-screen stick and buttons. Works with any number of fingers, and sliding from one button to the next. */
export class TouchPad {
  readonly el: HTMLElement; private stick: HTMLElement; private nub: HTMLElement; private btns: Btn[] = []; private held = new Map<number, 'stick' | 'btn'>(); private at = new Map<number, { x: number; y: number }>(); private cx = 0; private cy = 0; private dirs = 0; private rem = 12; private last = 0; private superOn = false; private tagOn = false;
  constructor(private input: Input, public prefs: TouchPrefs) {
    this.stick = h('div', { class: 'stick' }, h('i'), (this.nub = h('b')));
    const mk = (id: string, label: string, ic: any, bits: number) => { const el = h('div', { class: 'tb tb-' + id }, icon(ic), label ? h('span', null, label) : null); this.btns.push({ id, bits, x: 0, y: 0, r: 0, el, reach: 1 }); return el; };
    this.el = h('div', { class: 'touch' }, this.stick, mk('P', 'PUNCH', 'P', BTN.P), mk('K', 'KICK', 'K', BTN.K), mk('H', 'HEAVY', 'H', BTN.H), mk('S', 'POWER', 'S', BTN.S), mk('X', 'DODGE', 'X', BTN.X), mk('T', 'SWAP', 'T', BTN.T), mk('G', 'THROW', 'user', BTN.P | BTN.K), mk('F', 'FINISH', 'star', BTN.H | BTN.S));
    const e = this.el; e.addEventListener('pointerdown', (v) => this.start(v)); e.addEventListener('pointermove', (v) => this.move(v)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(n, (v) => this.end(v)); e.addEventListener('contextmenu', (v) => v.preventDefault());
    this.place();
  }
  place() {
    const p = this.prefs, k = (this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) * p.size), W = view.w, H = view.h, side = (x: number) => (p.swap ? W - x : x); const btnSafe = p.swap ? view.safeL : view.safeR, stickSafe = p.swap ? view.safeR : view.safeL;
    const X = W - 9.4 * k - btnSafe * 0.8, Y = H - 8.2 * k - view.safeB * 0.6, R = 4.25 * k; const pos: Record<string, [number, number, number]> = { P: [X - R, Y, 2.85], K: [X, Y + R, 2.85], H: [X, Y - R, 2.85], S: [X + R, Y, 2.85], X: [X - R * 2.02, Y + R * 0.98, 2.3], T: [X - R * 1.62, Y - R * 1.12, 2.35], G: [X - R * 0.62, Y + R * 0.62, 1.15], F: [X + R * 0.98, Y - R * 1.0, 1.9] };
    for (const b of this.btns) { const [x, y, r] = pos[b.id]; b.x = side(x); b.y = y; b.r = r * k; b.el.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.r * 2}px;height:${b.r * 2}px;font-size:${k}px`; }
    this.cx = side(9.2 * k + stickSafe * 0.8); this.cy = H - 8.4 * k - view.safeB * 0.6; this.stick.style.cssText = `width:${11.5 * k}px;height:${11.5 * k}px`; this.home(); this.el.style.setProperty('--op', String(p.opacity));
  }
  private home() { this.stick.style.left = this.cx + 'px'; this.stick.style.top = this.cy + 'px'; this.nub.style.transform = ''; this.stick.classList.remove('on'); }
  private isStick(x: number) { return this.prefs.swap ? x > view.w * 0.56 : x < view.w * 0.44; }
  private start(e: PointerEvent) {
    if ((e.target as HTMLElement).closest?.('.hudbtn')) return; e.preventDefault(); const q = local(e); try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.at.set(e.pointerId, q); this.input.lastUsed = 'touch';
    if (this.isStick(q.x) && ![...this.held.values()].includes('stick')) { this.held.set(e.pointerId, 'stick'); if (!this.prefs.fixed) { const m = 5.4 * this.rem; this.cxNow = Math.max(m, Math.min(view.w - m, q.x)); this.cyNow = Math.min(view.h - m * 0.8, Math.max(view.h * 0.42, q.y)); } else { this.cxNow = this.cx; this.cyNow = this.cy; } this.stick.style.left = this.cxNow + 'px'; this.stick.style.top = this.cyNow + 'px'; this.stick.classList.add('on'); }
    else this.held.set(e.pointerId, 'btn'); this.sync();
  }
  private cxNow = 0; private cyNow = 0;
  private move(e: PointerEvent) { if (!this.held.has(e.pointerId)) return; e.preventDefault(); this.at.set(e.pointerId, local(e)); this.sync(); }
  private end(e: PointerEvent) { const k = this.held.get(e.pointerId); if (!k) return; this.held.delete(e.pointerId); this.at.delete(e.pointerId); if (k === 'stick') this.home(); this.sync(); }
  private sync() {
    let bits = 0; const lit = new Set<string>();
    for (const [id, kind] of this.held) {
      const q = this.at.get(id)!;
      if (kind === 'stick') { const r = 3.9 * this.rem, dx = (q.x - this.cxNow) / r, dy = (q.y - this.cyNow) / r, l = Math.hypot(dx, dy) || 1, m = Math.min(1, l); this.nub.style.transform = `translate(${(dx / l) * m * r * 0.86}px,${(dy / l) * m * r * 0.86}px)`; if (l > 0.3) { const a = Math.atan2(dy, dx), c = Math.cos(a), s = Math.sin(a); if (c > 0.42) bits |= BTN.R; if (c < -0.42) bits |= BTN.L; if (s < -0.62 && l > 0.5) bits |= BTN.U; if (s > 0.46) bits |= BTN.D; } }
      else { const near = this.btns.filter((b) => (b.id !== 'F' || this.superOn) && (b.id !== 'T' || this.tagOn)).map((b) => ({ b, d: Math.hypot(q.x - b.x, q.y - b.y) / b.r })).sort((x, y) => x.d - y.d); const a = near[0]; if (a && a.d < 1.42) { bits |= a.b.bits; lit.add(a.b.id); if (a.b.id === 'G') { lit.add('P'); lit.add('K'); } if (a.b.id === 'F') { lit.add('H'); lit.add('S'); } } }
    }
    for (const b of this.btns) b.el.classList.toggle('on', lit.has(b.id)); const act = bits & ~15; if (act & ~this.last) buzz(9, this.prefs.haptics); this.last = act; this.dirs = bits & 15; this.input.touch = bits;
  }
  state(superOn: boolean, tag: boolean, tagReady: boolean) { if (superOn !== this.superOn) { this.superOn = superOn; this.el.classList.toggle('super', superOn); } if (tag !== this.tagOn) { this.tagOn = tag; this.el.classList.toggle('tag', tag); } this.el.classList.toggle('tagready', tagReady); }
  release() { this.held.clear(); this.at.clear(); this.input.touch = 0; this.home(); for (const b of this.btns) b.el.classList.remove('on'); }
}
