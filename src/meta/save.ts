import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

// Everything the player owns lives on their phone. Nothing here is personal data: the id is random.

export interface Settings { music: number; sfx: number; voice: number; quality: 'auto' | 'low' | 'medium' | 'high'; size: number; opacity: number; fixed: boolean; swap: boolean; haptics: boolean; fps: boolean; /** show the knockout once more */ replay: boolean; }
/** the last fight that was set up, so the next one is one tap away */
export interface Setup { a: number[]; b: number[]; lv: number; rounds: number; time: number; rule: 'one' | 'all'; stage: number; }
/** a Night Shift in progress */
export interface Run { c: number; skin: number; lv: number; at: number; foes: number[]; stages: number[]; seed: number; tries: number; }
export interface Mission { id: string; have: number; done: boolean; }
export interface Save {
  v: 1; id: string; key: string; name: string; named: boolean; tips: number; xp: number; main: string;
  owned: string[]; skins: string[]; wear: Record<string, number>; arcade: Record<string, number>;
  stats: { fights: number; wins: number; streak: number; bestStreak: number; combo: number; finishers: number; perfects: number; online: number; onlineWins: number };
  day: string; card: number; cardDay: string; missions: Mission[]; adsToday: number;
  pass: { points: number; premium: boolean; got: number[]; gotP: number[] }; noAds: boolean; bought: string[]; receipts: string[]; lessons: number; set: Settings; seen: string[]; vs: Setup; tag: Setup; run: Run | null; online: { a: number[]; mode: string };
}

const KEY = 'fightshift.save';
const word = (n: number) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => b.toString(36).padStart(2, '0')).join(''); };
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function fresh(): Save {
  return {
    v: 1, id: word(12), key: word(20), name: '', named: false, tips: 600, xp: 0, main: 'joule', owned: ['joule', 'broth', 'stat', 'velvet', 'dirtnap', 'sameday'], skins: [], wear: {}, arcade: {},
    stats: { fights: 0, wins: 0, streak: 0, bestStreak: 0, combo: 0, finishers: 0, perfects: 0, online: 0, onlineWins: 0 }, day: '', card: 0, cardDay: '', missions: [], adsToday: 0, pass: { points: 0, premium: false, got: [], gotP: [] }, noAds: false, bought: [], receipts: [], lessons: 0,
    set: { music: 0.6, sfx: 0.9, voice: 1, quality: 'auto', size: 1, opacity: 0.8, fixed: false, swap: false, haptics: true, fps: false, replay: true }, seen: [], vs: { a: [0], b: [5], lv: 3, rounds: 2, time: 60, rule: 'one', stage: 0 }, tag: { a: [0, 1], b: [3, 5], lv: 3, rounds: 2, time: 60, rule: 'one', stage: 5 }, run: null, online: { a: [0, 1], mode: 'solo' },
  };
}
/** fill in anything an older version did not have yet */
function mend(d: any): Save { const f = fresh(); const o = { ...f, ...d }; o.stats = { ...f.stats, ...d.stats }; o.set = { ...f.set, ...d.set }; o.pass = { ...f.pass, ...d.pass }; o.vs = { ...f.vs, ...d.vs }; o.tag = { ...f.tag, ...d.tag }; o.online = { ...f.online, ...d.online }; for (const k of ['owned', 'skins', 'missions', 'bought', 'receipts', 'seen'] as const) if (!Array.isArray(o[k])) (o as any)[k] = f[k]; if (!Number.isFinite(o.tips)) o.tips = 0; return o; }

let data: Save = fresh(); let timer: ReturnType<typeof setTimeout> | undefined; const subs = new Set<() => void>();
export const save = () => data;
export async function loadSave(): Promise<Save> {
  let raw: string | null = null; try { raw = localStorage.getItem(KEY); } catch { /* storage may be blocked in a preview */ }
  if (!raw && Capacitor.isNativePlatform()) raw = (await Preferences.get({ key: KEY }).catch(() => ({ value: null }))).value;
  if (raw) try { const d = JSON.parse(raw); if (d?.v === 1) data = mend(d); } catch { /* damaged file: start over */ }
  return data;
}
/** call after every change; writing to disk is batched */
export function commit() { for (const f of subs) f(); clearTimeout(timer); timer = setTimeout(flush, 250); }
export function flush() { const s = JSON.stringify(data); try { localStorage.setItem(KEY, s); } catch { /* preview */ } if (Capacitor.isNativePlatform()) void Preferences.set({ key: KEY, value: s }); }
export function onSave(f: () => void) { subs.add(f); return () => subs.delete(f); }
export function wipe() { const { id, key } = data; data = fresh(); flush(); return { id, key }; }
