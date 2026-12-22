// Runs a computer-vs-computer fight and stops at chosen moments. /dev/fight.html?a=joule&b=velvet&stage=0&at=600 or &ev=super&n=1&plus=40
import { copyMatch, createMatch, step } from '../src/sim/engine';
import { charIndex } from '../src/sim/roster';
import { GameView } from '../src/render/gameView';

const q = new URLSearchParams(location.search), v = new GameView(document.getElementById('c') as HTMLCanvasElement);
const cfg = { chars: [charIndex(q.get('a') ?? 'joule'), q.get('a2') ? charIndex(q.get('a2')!) : -1, charIndex(q.get('b') ?? 'velvet'), q.get('b2') ? charIndex(q.get('b2')!) : -1], owner: [0, 0, 2, 2], ai: [+(q.get('lv') ?? 6), 0, +(q.get('lv') ?? 6), 0], rounds: 2, time: 60, rule: 'one' as const, stage: +(q.get('stage') ?? 0), seed: +(q.get('seed') ?? 5) };
await v.load(cfg); v.setQuality('high'); const s = createMatch(cfg), p = createMatch(cfg); if (q.get('meter')) { s.fs[0].meter = s.fs[2].meter = 1000; }
const adv = (n: number) => { for (let i = 0; i < n; i++) { copyMatch(p, s); step(s, [0, 0, 0, 0]); v.events(s.ev, s); v.frame(s, p, 1, 1 / 60); } };
(window as any).adv = (n: number) => adv(n); (window as any).sim = s;
// run ahead without drawing, then draw the last second for real
const ev = q.get('ev'), nth = +(q.get('n') ?? 1), plus = +(q.get('plus') ?? 0); let at = +(q.get('at') ?? 400);
if (ev) { const t = createMatch(cfg); if (q.get('meter')) { t.fs[0].meter = t.fs[2].meter = 1000; } let k = 0; for (let i = 0; i < 20000; i++) { step(t, [0, 0, 0, 0]); if (t.ev.some((e) => e.t === ev) && ++k === nth) { at = t.f + plus; break; } } }
while (s.f < at - +(q.get('pre') ?? 50)) { copyMatch(p, s); step(s, [0, 0, 0, 0]); } adv(Math.max(1, at - s.f)); (window as any).ready = true;
