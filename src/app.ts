import { App as Native } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { audio, type Track } from './audio/audio';
import { Fight, type FightOpts } from './game/fight';
import { Input } from './input';
import { betweenFights } from './meta/ads';
import { flush, save } from './meta/save';
import { GameView } from './render/gameView';
import { Lobby } from './render/lobby';
import { ROSTER } from './sim/roster';
import { clear, h, layout, view } from './ui/dom';
import { Hud } from './ui/hud';
import { modal, navigate, refreshTips, setOverlay, topModal } from './ui/kit';
import { TouchPad } from './ui/touch';
import { versusCard } from './ui/versus';
import { pauseMenu } from './ui/pause';

export interface Screen { el: HTMLElement; enter?(): void; leave?(): void; tick?(dt: number): void; back?(): void; music?: Track; }
export type MakeScreen = (app: App) => Screen;

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const HINTS = ['Hold away from your opponent to block.', 'Standing still blocks high and middle attacks. Walking forward does not.', 'Hold down and away to block low attacks.', 'Punch and Kick together is a throw. It beats blocking.', 'Down + Heavy sends people into the air. Keep hitting them.', 'Every direction with Power is a different job power.', 'When the bar is full, press Heavy + Power for your finisher.', 'A partner waiting off-screen slowly gets health back.', 'Dodge into the screen to let straight attacks miss.', 'Break a throw by pressing Punch or Kick as it lands.', 'Below a quarter of health you work OVERTIME and hit harder.'];

/** Owns the screen: 3D view, interface layers, the running fight and the main loop. */
export class App {
  readonly input = new Input(); readonly canvas = h('canvas'); readonly view: GameView; readonly lobby: Lobby; readonly hud = new Hud(); readonly pad: TouchPad;
  private ui = h('div', { class: 'ui' }); private over = h('div', { class: 'over' }); private door = h('div', { class: 'shutter' }, h('div', { class: 'slats' }), h('div', { class: 'sign' }, h('b', null, 'BACK IN A MINUTE'), h('p'))); private fps = h('div', { class: 'fps' });
  screen: Screen | null = null; fight: Fight | null = null; /** the player's buttons do nothing while a menu is open */ locked = true; private last = 0; private busy = false; private fpsT = 0; private fpsN = 0; private pauseEl: { close(): void } | null = null; private afterFight: MakeScreen | null = null;

  constructor(root: HTMLElement) {
    view.root = root; root.append(this.canvas); layout(); this.view = new GameView(this.canvas); this.view.onSound = (name, vol, rate, wait, pan) => audio.sfx(name, vol, { rate, wait, pan }); this.lobby = new Lobby(this.view.renderer); this.pad = new TouchPad(this.input, save().set);
    root.append(h('div', { class: 'vig' }), this.hud.el, this.pad.el, this.ui, this.over, this.door, this.fps); setOverlay(this.over); this.applySettings();
    const fit = () => { layout(); this.view.resize(); this.pad.place(); }; addEventListener('resize', fit); addEventListener('orientationchange', () => window.setTimeout(fit, 120));
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) audio.sfx(b.dataset.s ?? 'ok', 0.7); }, true); root.addEventListener('contextmenu', (e) => e.preventDefault()); root.addEventListener('pointerdown', () => audio.unlock(), true); this.input.onAny = () => audio.unlock();
    this.input.onMenu = (k) => this.key(k); this.hud.onPause = () => this.pause(); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(true); audio.sleep(true); flush(); } else audio.sleep(false); });
    if (Capacitor.isNativePlatform()) { void Native.addListener('backButton', () => this.key('back')); void Native.addListener('pause', () => { this.pause(true); audio.sleep(true); flush(); }); void Native.addListener('resume', () => audio.sleep(false)); }
    // the phone took the graphics memory away while the game was in the background: start fresh, progress is saved
    this.canvas.addEventListener('webglcontextlost', () => { flush(); const again = () => { if (!document.hidden) location.reload(); }; document.addEventListener('visibilitychange', again); window.setTimeout(again, 400); });
    this.last = performance.now(); const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)); this.last = t; if (dt > 0.004 && dt < 0.03) { const v = this.view; v.period += (Math.min(dt, v.period * 1.15) - v.period) * 0.05; } this.step(dt); }; requestAnimationFrame(loop);
  }
  applySettings() { const s = save().set; audio.volumes(s); this.pad.prefs = s; this.pad.place(); this.view.setQuality(s.quality); this.lobby.rich(this.view.level !== 'low'); this.fps.classList.toggle('on', s.fps); }

  private work = 0;
  private step(dt: number) {
    const began = performance.now(); this.turn(dt); this.work += performance.now() - began;
    if (save().set.fps) { this.fpsT += dt; if (++this.fpsN === 30) { const v = this.view, c = this.canvas; this.fps.textContent = `${Math.round(30 / this.fpsT)} fps  |  game ${(this.work / 30).toFixed(1)} ms  |  chip ${v.speed.picture ? v.speed.picture.toFixed(1) + (v.speed.small !== v.speed.picture ? ' / ' + v.speed.small.toFixed(1) : '') + ' ms' : '-'}  |  ${c.width} x ${c.height} ${v.level}  |  ${v.chip}`; this.fpsN = this.fpsT = this.work = 0; } }
  }
  private turn(dt: number) {
    this.input.pollMenu(); if (this.fight) this.fight.tick(dt); else if (!this.busy) this.lobby.frame(dt); this.screen?.tick?.(dt); const touch = this.input.lastUsed === 'touch'; this.pad.el.classList.toggle('on', !!this.fight && !this.locked && touch);
  }
  private key(k: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause') {
    if (this.fight && !this.locked && !topModal()) { if (k === 'pause' || k === 'back') this.pause(); return; } const m = topModal(), root = m ? m.el : this.pauseEl ? this.over : this.ui;
    if (k === 'up' || k === 'down' || k === 'left' || k === 'right') navigate(root, k); else if (k === 'ok') { const a = document.activeElement as HTMLElement; if (a && root.contains(a) && a.tagName === 'BUTTON') a.click(); else navigate(root, 'down'); }
    else if (m) { audio.sfx('back', 0.7); m.close(); } else if (this.pauseEl) { this.pauseEl.close(); } else if (this.screen?.back) { audio.sfx('back', 0.7); this.screen.back(); } else if (k === 'back' && Capacitor.isNativePlatform() && this.screen) modal('Going home?', [h('p', null, 'Your progress is saved.')], [['Leave the game', () => { flush(); void Native.exitApp(); }], ['Stay', null, 'go']]);
  }

  /** show another screen */
  go(make: MakeScreen) { const old = this.screen; old?.leave?.(); const s = make(this); this.screen = s; if (old) { old.el.classList.add('out'); window.setTimeout(() => old.el.remove(), 220); } this.ui.append(s.el); void s.el.offsetWidth; s.el.classList.add('on'); refreshTips(s.el); if (s.music) audio.music(s.music); s.enter?.(); if (this.input.lastUsed !== 'touch') s.el.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); }
  /** the roller shutter: comes down with a bang, hides the loading, goes up again */
  async shutter(down: boolean) { const p = this.door.querySelector('p')!; if (down) { p.textContent = HINTS[Math.floor(Math.random() * HINTS.length)]; this.door.className = 'shutter down'; audio.sfx('grab', 0.7, { rate: 0.7 }); window.setTimeout(() => audio.sfx('wall', 0.5, { rate: 1.3 }), 250); await wait(330); } else { this.door.className = 'shutter up'; audio.sfx('dash', 0.5, { rate: 0.7 }); await wait(300); this.door.className = 'shutter'; } }

  /** load a fight behind the versus card, then start it */
  async start(o: FightOpts, card = true) {
    if (this.busy) return; this.busy = true; this.locked = true; const old = this.screen; old?.leave?.(); this.screen = null; const ids = o.cfg.chars.filter((c) => c >= 0).map((c) => ROSTER[c].id); let vs: ReturnType<typeof versusCard> | null = null;
    if (card) { vs = versusCard(o); this.over.append(vs.el); void vs.el.offsetWidth; vs.el.classList.add('on'); audio.sfx('stamp', 0.9); audio.music(null, 0.3); await wait(380); } else await this.shutter(true);
    old?.el.remove(); clear(this.ui); this.stopFight(); this.lobby.clear(); const t0 = performance.now();
    try { await Promise.all([this.view.load(o.cfg, o.looks), audio.cast([...new Set(ids)]), this.hud.ready(ids)]); if (vs) { vs.speak(); await Promise.race([wait(Math.max(0, 2500 - (performance.now() - t0))), vs.skipped]); } }
    catch (e) { console.error(e); this.busy = false; vs?.el.remove(); await this.shutter(false); this.afterFight && this.go(this.afterFight); return; }
    const f = (this.fight = new Fight(this, o)); this.hud.reset(f.cur, o.names); this.hud.el.classList.add('on'); this.pad.release(); this.pad.place(); f.tick(1 / 60); this.locked = false; this.busy = false; if (vs) { vs.el.classList.add('gone'); audio.sfx('dash', 0.6, { rate: 0.8 }); window.setTimeout(() => vs.el.remove(), 420); } else await this.shutter(false);
  }
  private stopFight() { for (const e of this.hud.el.querySelectorAll('.trainbar,.lesson')) e.remove(); this.pauseEl?.close(); this.pauseEl = null; this.fight = null; this.hud.el.classList.remove('on'); this.hud.film(false); this.pad.release(); this.view.unload(); this.lobby.rich(this.view.level !== 'low'); audio.hush(); audio.dim(false); }
  /** leave the arena and show a menu */
  async leave(to: MakeScreen, ad = false) { if (this.busy) return; this.busy = true; this.locked = true; await this.shutter(true); this.stopFight(); this.screen?.leave?.(); clear(this.ui); this.screen = null; if (ad) await betweenFights(); this.busy = false; this.go(to); await this.shutter(false); }

  pause(quiet = false) {
    const f = this.fight; if (!f || f.done || this.pauseEl || this.busy) return; if (quiet && f.o.online) return; if (f.canPause) f.session.paused = true; this.locked = true; this.pad.release(); audio.dim(true); if (!quiet) audio.sfx('back', 0.7);
    const p = pauseMenu(this, f, () => { p.el.remove(); this.pauseEl = null; if (this.fight === f && !f.done) { f.session.paused = false; this.locked = false; } audio.dim(false); }); this.pauseEl = p; this.over.append(p.el); void p.el.offsetWidth; p.el.classList.add('on'); if (this.input.lastUsed !== 'touch') p.el.querySelector<HTMLElement>('[data-first]')?.focus();
  }
}
