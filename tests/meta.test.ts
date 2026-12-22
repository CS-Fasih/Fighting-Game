import { beforeEach, describe, expect, it } from 'vitest';
import * as E from '../src/meta/economy';
import { PRODUCTS, product } from '../src/meta/shop';
import { fresh, save, wipe } from '../src/meta/save';
import { ROSTER } from '../src/sim/roster';

beforeEach(() => { wipe(); });

describe('progress and shop', () => {
  it('starts with a crew that can fight in every mode', () => { const s = fresh(); expect(s.owned.length).toBeGreaterThanOrEqual(4); for (const id of s.owned) expect(ROSTER.some((d) => d.id === id)).toBe(true); expect(s.key.length).toBeGreaterThanOrEqual(16); });
  it('gives every fighter who is not owned a price', () => { for (const d of ROSTER) if (!save().owned.includes(d.id)) expect(E.FIGHTER_PRICE[d.id]).toBeGreaterThan(0); });
  it('offers two different fighters to try each day, never one with a paid-only story', () => { const g = E.guests(); expect(new Set(g).size).toBe(2); for (const id of g) { expect(id).not.toBe('curfew'); expect(E.canPlay(id)).toBe(true); expect(E.ownsFighter(id)).toBe(false); } });
  it('never lets tips go below zero', () => { save().tips = 100; expect(E.pay(500)).toBe(false); expect(save().tips).toBe(100); expect(E.pay(100)).toBe(true); expect(save().tips).toBe(0); });
  it('pays the punch card once a day', () => { const a = E.punch(); expect(a).toBe(E.CARD[0]); expect(E.punch()).toBe(0); expect(save().card).toBe(1); });
  it('makes three different tasks a day and pays each once', () => { E.newDay(); const m = save().missions; expect(new Set(m.map((q) => q.id)).size).toBe(3); const t = E.task(m[0].id), before = save().tips; expect(E.progress(t.id, t.goal)).toHaveLength(1); expect(E.progress(t.id, 5)).toHaveLength(0); expect(save().tips).toBe(before + t.tips); });
  it('has thirty night pass steps, and Plus rewards need Plus', () => {
    expect(E.PASS).toHaveLength(30); save().pass.points = 3000; expect(E.passTier()).toBe(30); expect(E.claim(0, true)).toBeNull(); expect(E.claim(0, false)).toEqual({ tips: 100 }); expect(E.claim(0, false)).toBeNull(); product('night_pass_1')!.give(); for (let i = 0; i < 30; i++) expect(E.claim(i, true)).not.toBeNull(); expect(E.passWaiting()).toBeGreaterThan(0);
    for (const s of E.PASS) for (const r of [s.free, s.plus]) { if (r?.skin) { expect(ROSTER.some((d) => d.id === r.skin![0])).toBe(true); expect(E.SKINS[r.skin[1]]).toBeDefined(); } if (r?.fighter) expect(ROSTER.some((d) => d.id === r.fighter)).toBe(true); }
  });
  it('hands out what each product promises', () => { for (const p of PRODUCTS) { wipe(); const before = { tips: save().tips, owned: save().owned.length }; p.give(); const s = save(); if (p.id.startsWith('tips')) expect(s.tips - before.tips).toBe(Number(p.text.replace(/\D/g, ''))); if (p.id === 'full_crew') expect(s.owned.length).toBe(ROSTER.length); if (p.id === 'no_ads') expect(s.noAds).toBe(true); if (p.id === 'night_pass_1') expect(s.pass.premium).toBe(true); if (p.id === 'starter_kit') { expect(s.owned).toContain('terminus'); expect(s.tips - before.tips).toBe(1500); } } });
  it('a normal player can hire a new fighter within a few evenings', () => { const perFight = (E.wage({ won: true, online: false, arcade: false, level: 3, perfects: 0, combo: 5 }).tips + E.wage({ won: false, online: false, arcade: false, level: 3, perfects: 0, combo: 4 }).tips) / 2; const perDay = perFight * 8 + 150 * 2 + 200; const cheapest = Math.min(...Object.values(E.FIGHTER_PRICE)); expect(cheapest / perDay).toBeLessThan(4); });
});
