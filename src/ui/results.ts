import type { App } from '../app';
import { audio } from '../audio/audio';
import type { Fight, Tally } from '../game/fight';
import { canReward, reward } from '../meta/ads';
import { LEVEL_XP, earn, level, rankName, type Task } from '../meta/economy';
import { save } from '../meta/save';
import { clear, h, icon, num, tips, refreshTips, toast } from './kit';

type Pay = { pay: { tips: number; xp: number; points: number; lines: [string, number][] }; done: Task[]; before: number } | null;
export interface ReportOpts { title?: string; buttons: [string, () => void, string?][]; extra?: Node | null; }

/** the shift report: a form that fills itself in next to the winner */
export function report(app: App, f: Fight, t: Tally, r: Pay, o: ReportOpts) {
  app.locked = true; app.pad.release(); app.view.offset = 0.17; app.hud.el.classList.remove('on'); const stamp = o.title ?? (t.draw ? 'NOBODY WINS' : t.won ? 'HIRED!' : 'FIRED!'); if (!o.title && !t.draw) window.setTimeout(() => audio.say('ann', t.won ? 'hired' : 'fired'), 900);
  const secs = Math.round(t.frames / 60), rows: [string, string][] = [['Rounds', `${t.rounds[0]} to ${t.rounds[1]}`], ['Longest combo', t.combo > 1 ? `${t.combo} hits` : 'none'], ['Best combo damage', String(t.damage)], ['Counter hits', String(t.counters)], ['Finishers', String(t.finishers)], ['Time worked', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`]];
  const table = h('table', null, rows.map(([a, b]) => h('tr', null, h('td', null, a), h('td', null, b)))), money = h('table', { class: 'pay' }), total = h('b', null, '0'), bar = h('u'), lv = h('span'); const xp = r ? h('div', { class: 'xpline' }, lv, h('i', { class: 'xp' }, bar)) : null;
  const acts = h('div', { class: 'acts' }); const el = h('div', { class: 'scr report on' }, h('div', { class: 'paper form' }, h('header', null, h('h2', null, 'Shift report'), h('small', null, 'Halogen City Night Office')), h('div', { class: 'cols' }, table, r ? h('div', null, money, h('div', { class: 'total' }, h('span', null, 'Tips'), icon('tip'), total), xp) : null), o.extra ?? null, r?.done.length ? h('ul', { class: 'donetasks' }, r.done.map((d) => h('li', null, icon('check'), d.text, h('b', null, `+${d.tips}`)))) : null, h('em', { class: 'stamp big ' + (stamp.length > 9 ? 'long ' : '') + (t.draw ? '' : t.won || o.title ? 'win' : 'lose') }, stamp)), h('div', { class: 'foot2' }, r ? tips() : null, acts));
  const layer = h('div', { class: 'reportlay' }, el); (app as any).ui.append(layer); refreshTips(el);
  const buttons = () => { clear(acts); o.buttons.forEach(([label, go, cls], i) => { const b = h('button', { class: 'btn ' + (cls ?? ''), onclick: () => { layer.classList.add('off'); window.setTimeout(() => layer.remove(), 250); app.view.offset = 0; go(); } }, h('span', null, label)); if (!i) b.dataset.first = '1'; acts.append(b); }); if (r && canReward()) acts.append(h('button', { class: 'btn ad', onclick: async (e: Event) => { (e.currentTarget as HTMLButtonElement).disabled = true; audio.sleep(true); const ok = await reward(); audio.sleep(false); if (ok) { earn(r.pay.tips); audio.sfx('coin'); refreshTips(document); toast(`+${r.pay.tips} tips`, 'tip'); (e.target as HTMLElement).closest('button')?.remove(); } } }, icon('ad'), h('span', null, `Double: +${r.pay.tips}`))); if (app.input.lastUsed !== 'touch') acts.querySelector('button')?.focus(); };
  window.setTimeout(() => audio.sfx('stamp'), 420); let sum = 0; if (r) { const show = (x: number) => { lv.textContent = `${rankName(level(x))}, level ${level(x)}`; bar.style.width = ((x % LEVEL_XP) / LEVEL_XP) * 100 + '%'; }; show(r.before); r.pay.lines.forEach(([a, n], i) => window.setTimeout(() => { if (!el.isConnected) return; money.append(h('tr', null, h('td', null, a), h('td', null, '+' + n))); sum += n; total.textContent = num(sum); audio.sfx('tick', 0.8, { gap: 0 }); }, 700 + i * 260)); window.setTimeout(() => { audio.sfx('coin', 0.7); show(save().xp); if (level(save().xp) > level(r.before)) { audio.sfx('unlock', 0.8); toast(`Promoted: ${rankName()}, level ${level()}`, 'star'); } }, 800 + r.pay.lines.length * 260); }
  window.setTimeout(buttons, 650); void f;
}
