// Collects every spoken line. Bundle with esbuild and run to print JSON.
import { ROSTER } from '../../src/sim/roster';
const V: Record<string, [string, number]> = { joule: ['af_bella', 1.08], broth: ['am_santa', 1.05], terminus: ['bf_emma', 0.98], stat: ['am_michael', 1.12], suds: ['bm_lewis', 0.98], velvet: ['am_onyx', 0.95], sameday: ['af_jessica', 1.18], lullaby: ['af_nicole', 1.0], brine: ['am_adam', 1.0], latch: ['bm_george', 1.03], bramble: ['af_kore', 0.98], dirtnap: ['af_sky', 0.95], curfew: ['bm_daniel', 0.94] };
const A: [string, number] = ['am_fenrir', 1.08]; const out: object[] = [];
const say: Record<string, string> = { title: 'Fight Shift!', shift1: 'Shift one!', shift2: 'Shift two!', shift3: 'Shift three!', shift4: 'Shift four!', final: 'Final shift!', clockin: 'Clock in!', ko: 'Clocked out!', perfect: 'Perfect shift!', over: 'Shift over!', double: 'Double shift!', change: 'Shift change!', overtime: 'Overtime!', hired: "You're hired!", fired: "You're fired!", choose: 'Choose your worker!', wins: 'Wins!', versus: 'Versus!', ready: 'Punch in!' };
for (const [k, t] of Object.entries(say)) out.push({ id: 'ann_' + k, text: t, voice: A[0], speed: A[1] });
for (const d of ROSTER) {
  const [v, s] = V[d.id]; out.push({ id: `ann_n_${d.id}`, text: d.name[0] + d.name.slice(1).toLowerCase().replace(' broth', ' Broth') + '!', voice: A[0], speed: A[1] });
  d.quote.intro.forEach((t, i) => out.push({ id: `${d.id}_intro${i}`, text: t, voice: v, speed: s })); d.quote.win.forEach((t, i) => out.push({ id: `${d.id}_win${i}`, text: t, voice: v, speed: s })); out.push({ id: `${d.id}_lose`, text: d.quote.lose, voice: v, speed: s * 0.94 });
  out.push({ id: `${d.id}_super`, text: d.moves.find((m) => m.cmd === 'HS')!.name + '!', voice: v, speed: s * 1.08 }); ['Hah!', 'Hyah!', 'Hup!'].forEach((t, i) => out.push({ id: `${d.id}_hit${i}`, text: t, voice: v, speed: 1.3 })); ['Ugh!', 'Oof!'].forEach((t, i) => out.push({ id: `${d.id}_hurt${i}`, text: t, voice: v, speed: 1.35 }));
}
console.log(JSON.stringify(out));
