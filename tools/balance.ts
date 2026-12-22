// Plays many computer-vs-computer matches and prints win rates and pacing. Run: npm run balance
import { createMatch, step } from '../src/sim/engine';
import { ROSTER } from '../src/sim/roster';
import { Ph } from '../src/sim/types';

const N = ROSTER.length, LV = +(process.argv[2] ?? 6), REP = +(process.argv[3] ?? 3);
const win = Array.from({ length: N }, () => new Array(N).fill(0)), games = Array.from({ length: N }, () => new Array(N).fill(0));
let rounds = 0, frames = 0, timeouts = 0, maxCombo = 0, comboDmg = 0, supers = 0, sumBest = 0, stuck = 0;
const use: Record<string, number> = {}, dmgBy: Record<string, number> = {};
for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b) for (let r = 0; r < REP; r++) {
  const s = createMatch({ chars: [a, -1, b, -1], owner: [0, 0, 2, 2], ai: [LV, 0, LV, 0], rounds: 2, time: 60, rule: 'one', stage: 0, seed: 1 + a * 1000 + b * 37 + r * 7919 });
  let start = 0, best = 0;
  for (let i = 0; i < 60 * 60 * 6 && s.ph !== Ph.Over; i++) {
    step(s, [0, 0, 0, 0]);
    for (const e of s.ev) {
      if (e.t === 'fight') { start = s.f; best = 0; }
      if (e.t === 'timeup') timeouts++;
      if (e.t === 'win') { rounds++; frames += s.f - start; sumBest += best; }
      if (e.t === 'super') supers++;
      if (e.t === 'move') { const k = ROSTER[s.fs[e.w].c].moves[e.a].cmd || 'follow'; use[k] = (use[k] ?? 0) + 1; }
    }
    for (const f of [s.fs[0], s.fs[2]]) { if (f.combo > maxCombo) maxCombo = f.combo; if (f.combo > 1 && f.cdmg > comboDmg) comboDmg = f.cdmg; if (f.combo > 1 && f.cdmg > best) best = f.cdmg; }
  }
  if (s.ph !== Ph.Over) stuck++;
  games[a][b]++; games[b][a]++; if (s.winner === 0) win[a][b]++; else if (s.winner === 1) win[b][a]++; else { win[a][b] += .5; win[b][a] += .5; }
}
console.log(`level ${LV}: ${rounds} rounds, avg ${(frames / rounds / 60).toFixed(1)} s, time-outs ${(100 * timeouts / rounds).toFixed(1)}%, stuck ${stuck}, longest combo ${maxCombo} hits / ${comboDmg} dmg, avg best combo ${(sumBest / rounds).toFixed(0)}, finishers per round ${(supers / rounds).toFixed(2)}`);
const rate = ROSTER.map((d, i) => ({ id: d.id, w: win[i].reduce((x, y) => x + y, 0) / games[i].reduce((x, y) => x + y, 0), worst: Math.min(...win[i].map((v, j) => (games[i][j] ? v / games[i][j] : 1))) })).sort((x, y) => y.w - x.w);
for (const r of rate) console.log(`${r.id.padEnd(10)} ${(100 * r.w).toFixed(0).padStart(3)}%  ${'#'.repeat(Math.round(r.w * 50))}`);
console.log(Object.entries(use).sort((a, b) => b[1] - a[1]).slice(0, 34).map(([k, v]) => `${k}:${(v / rounds).toFixed(1)}`).join(' '));
void dmgBy;
