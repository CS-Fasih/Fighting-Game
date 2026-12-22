// Finds damage and toughness values that make computer-vs-computer matches even. Run: npm run tune
// The parent process nudges the values, four children play the matches at different skill levels.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createMatch, step } from '../src/sim/engine';
import { ROSTER } from '../src/sim/roster';
import { Ph } from '../src/sim/types';

const N = ROSTER.length, LEVELS = [3, 5, 6, 8], LO = 84, HI = 130;
if (process.send) {
  process.on('message', (q: any) => {
    ROSTER.forEach((d, i) => { d.power = q.p[i]; d.hp = q.h[i]; }); const w = new Array(N).fill(0); let g = 0, rounds = 0, frames = 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b) { const s = createMatch({ chars: [a, -1, b, -1], owner: [0, 0, 2, 2], ai: [q.lv, 0, q.lv, 0], rounds: 1, time: 60, rule: 'one', stage: 0, seed: q.seed + a * 911 + b * 37 }); for (let i = 0; i < 9000 && s.ph !== Ph.Over; i++) step(s, [0, 0, 0, 0]); g++; rounds++; frames += s.f; const x = s.winner === 0 ? 1 : s.winner === 1 ? 0 : 0.5; w[a] += x; w[b] += 1 - x; }
    process.send!({ w: w.map((v) => v / ((N - 1) * 2)), secs: frames / rounds / 60 - 5 });
  });
} else {
  const kids = LEVELS.map(() => fork(fileURLToPath(import.meta.url), [], { stdio: 'inherit' })); const p = ROSTER.map((d) => d.power), h = ROSTER.map((d) => d.hp); const end = Date.now() + (+(process.argv[2] ?? 60)) * 1000; const avg = new Array(N).fill(0.5), per = LEVELS.map(() => new Array(N).fill(0.5)); let it = 0, secs = 0;
  while (Date.now() < end) {
    const r = await Promise.all(kids.map((k, i) => new Promise<{ w: number[]; secs: number }>((ok) => { k.once('message', (m) => ok(m as any)); k.send({ p, h, lv: LEVELS[i], seed: 1 + it * 104729 }); }))); secs = r.reduce((a, q) => a + q.secs, 0) / r.length; const step_ = Math.max(4, 26 * 0.93 ** it);
    for (let i = 0; i < N; i++) { r.forEach((q, l) => { per[l][i] = it < 3 ? q.w[i] : per[l][i] * 0.85 + q.w[i] * 0.15; }); const w = r.reduce((a, q) => a + q.w[i], 0) / r.length; avg[i] = it < 3 ? w : avg[i] * 0.7 + w * 0.3; const d = (0.5 - avg[i]) * step_; p[i] = Math.max(LO, Math.min(HI, p[i] + d)); h[i] = Math.max(LO, Math.min(HI, h[i] + d)); } it++;
  }
  for (const k of kids) k.kill(); console.log(`${it} passes, round ${secs.toFixed(1)} s`); ROSTER.forEach((d, i) => console.log(`${d.id} ${Math.round(p[i])} ${Math.round(h[i])} ${(avg[i] * 100).toFixed(0)}%   by level ${LEVELS.map((l, k) => l + ':' + (per[k][i] * 100).toFixed(0)).join('  ')}`));
}
