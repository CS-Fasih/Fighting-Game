import { BTN } from './sim/types';

// Keyboard, gamepad and touch, all boiled down to the ten button bits the fight engine understands.

export type Bits = number;
type Map2 = Record<string, number>;
const KEYS1: Map2 = { KeyA: BTN.L, KeyD: BTN.R, KeyW: BTN.U, KeyS: BTN.D, KeyJ: BTN.P, KeyK: BTN.K, KeyU: BTN.H, KeyI: BTN.S, KeyL: BTN.X, Space: BTN.X, KeyO: BTN.T, KeyH: BTN.P | BTN.K, KeyY: BTN.H | BTN.S };
const KEYS2: Map2 = { ArrowLeft: BTN.L, ArrowRight: BTN.R, ArrowUp: BTN.U, ArrowDown: BTN.D, Numpad1: BTN.P, Numpad2: BTN.K, Numpad4: BTN.H, Numpad5: BTN.S, Numpad3: BTN.X, Numpad6: BTN.T, Numpad0: BTN.P | BTN.K, Numpad7: BTN.H | BTN.S };
// standard gamepad layout: 0 bottom, 1 right, 2 left, 3 top, 4/5 shoulders, 6/7 triggers, 12-15 d-pad
const PAD: Record<number, number> = { 2: BTN.P, 0: BTN.K, 3: BTN.H, 1: BTN.S, 5: BTN.X, 4: BTN.T, 6: BTN.P | BTN.K, 7: BTN.H | BTN.S, 12: BTN.U, 13: BTN.D, 14: BTN.L, 15: BTN.R };

export class Input {
  private down = new Set<string>(); touch: Bits = 0; lastUsed: 'touch' | 'keys' | 'pad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  /** in a local two-player match the arrow keys belong to player two */
  split = false; onMenu: ((k: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause') => void) | null = null; private padPrev: number[] = [0, 0, 0, 0]; onAny: (() => void) | null = null;
  constructor() {
    addEventListener('keydown', (e) => { if (e.repeat || (e.target as HTMLElement)?.tagName === 'INPUT') return; this.onAny?.(); this.down.add(e.code); this.lastUsed = 'keys'; const m = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyJ: 'ok', Escape: 'back', KeyP: 'pause' } as const)[e.code]; if (m) this.onMenu?.(m); if (/^(Arrow|Space|Numpad|Tab)/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.touch = 0; });
  }
  private keys(m: Map2) { let b = 0; for (const c of this.down) b |= m[c] ?? 0; return b; }
  private pad(i: number): Bits {
    const p = navigator.getGamepads?.()[i]; if (!p?.connected) return 0; let b = 0; p.buttons.forEach((q, n) => { if (q.pressed) b |= PAD[n] ?? 0; }); const [x, y] = p.axes; if (x < -0.45) b |= BTN.L; if (x > 0.45) b |= BTN.R; if (y < -0.55) b |= BTN.U; if (y > 0.5) b |= BTN.D; if (b) this.lastUsed = 'pad'; return b;
  }
  /** player: 0 or 1 on this device */
  read(player = 0): Bits {
    let b = player === 0 ? this.touch | this.keys(KEYS1) | this.pad(0) : this.keys(KEYS2) | this.pad(1); if (player === 0 && !this.split) b |= this.keys(KEYS2);
    if (b & BTN.L && b & BTN.R) b &= ~(BTN.L | BTN.R); if (b & BTN.U && b & BTN.D) b &= ~BTN.U; return b;
  }
  /** menus with a gamepad */
  pollMenu() {
    for (let i = 0; i < 2; i++) { const p = navigator.getGamepads?.()[i]; if (!p?.connected) continue; let b = 0; const on = (n: number) => p.buttons[n]?.pressed; if (on(12) || p.axes[1] < -0.6) b |= 1; if (on(13) || p.axes[1] > 0.6) b |= 2; if (on(14) || p.axes[0] < -0.6) b |= 4; if (on(15) || p.axes[0] > 0.6) b |= 8; if (on(0)) b |= 16; if (on(1)) b |= 32; if (on(9)) b |= 64; const d = b & ~this.padPrev[i]; this.padPrev[i] = b; if (!d) continue; this.lastUsed = 'pad'; this.onAny?.(); (['up', 'down', 'left', 'right', 'ok', 'back', 'pause'] as const).forEach((k, n) => { if (d & (1 << n)) this.onMenu?.(k); }); }
  }
  get pads() { return [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected).length; }
}
