import { POLICY_DATE, PRIVACY } from '../../src/ui/legal';
import { DurableObject } from 'cloudflare:workers';
import { PROTOCOL, type FromServer, type Mode, type RoomRules, type Seat, type StartInfo, type ToQueue, type ToServer } from '../../src/net/protocol';

// FIGHT SHIFT online: matchmaking, private rooms, connection set-up and ratings.
// The fights themselves run on the players' phones. The server introduces players to each other and, when two
// phones cannot reach each other directly, passes their packets along.

export interface Env {
  ROOM: DurableObjectNamespace<Room>; QUEUE: DurableObjectNamespace<Queue>; LADDER: DurableObjectNamespace<Ladder>;
  TURN_KEY_ID?: string; TURN_KEY_TOKEN?: string;
  /** shown on the privacy page, e.g. an email address */ CONTACT?: string;
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'content-type' };
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', ...CORS } });
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => LETTERS[b % LETTERS.length]).join('');
const isMode = (m: string | null): m is Mode => m === 'solo' || m === 'duo' || m === 'team';
const seatsOf = (m: Mode) => (m === 'team' ? [0, 2, 1, 3] : [0, 2]);
const DEFAULT_RULES: RoomRules = { rounds: 2, time: 60, rule: 'one', stage: -1, fill: 0 };

const BAD = /(fuck|shit|cunt|nigg|fagg|rape|nazi|hitler|porn|whore|bitch|dick|penis|vagina|pussy|slut)/i;
export const cleanName = (n: unknown): string => { const s = String(n ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14); return !s || BAD.test(s.replace(/[^a-z]/gi, '')) ? 'NIGHT WORKER' : s; };
const cleanPick = (a: unknown): number[] => (Array.isArray(a) ? a.slice(0, 2).map((v) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 64 ? (v as number) : 0)) : [0]);

/** the page Google Play links to; the text is the same as inside the app */
function privacyPage(env: Env): Response {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!); const contact = env.CONTACT ? `<h2>Contact</h2><p>${esc(env.CONTACT)}</p>` : '';
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FIGHT SHIFT privacy policy</title><style>body{font:17px/1.55 system-ui,sans-serif;max-width:42rem;margin:2rem auto;padding:0 1.2rem;color:#1d1436;background:#fdf3df}h1{font-size:1.7rem}h2{font-size:1.1rem;margin:1.6rem 0 .2rem}p{margin:.2rem 0}</style><h1>FIGHT SHIFT privacy policy</h1>${PRIVACY.map(([a, b]) => (a ? `<h2>${esc(a)}</h2>` : '') + `<p>${esc(b)}</p>`).join('')}${contact}<p><small>Last changed ${POLICY_DATE}.</small></p></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url), path = url.pathname.split('/').filter(Boolean);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (path[0] === 'privacy' || path[0] === undefined) return privacyPage(env);
    if (path[0] === 'health') return json({ ok: true, protocol: PROTOCOL });
    if (path[0] === 'ladder') { const r = await env.LADDER.getByName('main').top(url.searchParams.get('id') ?? ''); return json(r); }
    if (path[0] === 'forget' && req.method === 'POST') { const b = (await req.json().catch(() => ({}))) as { id?: string; key?: string }; return json({ ok: await env.LADDER.getByName('main').forget(String(b.id ?? ''), String(b.key ?? '')) }); }
    if (path[0] === 'new' && req.method === 'POST') {
      const mode = url.searchParams.get('mode'); if (!isMode(mode)) return json({ error: 'mode' }, 400);
      for (let i = 0; i < 6; i++) { const code = newCode(); if (await env.ROOM.getByName(code).open(code, mode, false)) return json({ code }); } return json({ error: 'busy' }, 503);
    }
    if (req.headers.get('Upgrade') === 'websocket') {
      if (path[0] === 'find') { const mode = url.searchParams.get('mode'); if (!isMode(mode)) return json({ error: 'mode' }, 400); const region = String((req.cf as { continent?: string } | undefined)?.continent ?? 'XX'); return env.QUEUE.getByName(`${mode}:${region}`).fetch(req); }
      if (path[0] === 'room' && /^[A-Z0-9]{5}$/.test(path[1] ?? '')) return env.ROOM.getByName(path[1]).fetch(req);
    }
    return json({ error: 'not found' }, 404);
  },
} satisfies ExportedHandler<Env>;

// ------------------------------------------------------------------------------------------------ matchmaking

interface Waiting { id: string; name: string; rating: number; since: number; chars: number[]; skins: number[]; mode: Mode }

/** One queue per mode and continent, so people are matched with neighbours and the connection stays short. */
export class Queue extends DurableObject<Env> {
  override async fetch(req: Request): Promise<Response> {
    const mode = new URL(req.url).searchParams.get('mode') as Mode; const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); pair[1].serializeAttachment({ mode }); return new Response(null, { status: 101, webSocket: pair[0] });
  }
  private all() { return this.ctx.getWebSockets().map((ws) => ({ ws, w: ws.deserializeAttachment() as Waiting })).filter((x) => x.w?.id && x.ws.readyState === WebSocket.READY_STATE_OPEN).sort((a, b) => a.w.since - b.w.since); }
  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 2000) return; let m: ToQueue; try { m = JSON.parse(raw); } catch { return; } if (m.t !== 'find') return;
    if (m.v !== PROTOCOL) { ws.send(JSON.stringify({ t: 'err', m: 'update' } satisfies FromServer)); return ws.close(4000, 'update'); }
    const me = await this.env.LADDER.getByName('main').hello(String(m.id).slice(0, 40), String(m.key).slice(0, 80), cleanName(m.name)); if (!me) { ws.send(JSON.stringify({ t: 'err', m: 'identity' } satisfies FromServer)); return ws.close(4001, 'identity'); }
    const { mode } = ws.deserializeAttachment() as { mode: Mode }; for (const o of this.all()) if (o.w.id === m.id) o.ws.close(4002, 'again');
    ws.serializeAttachment({ id: m.id, name: cleanName(m.name), rating: me.rating, since: Date.now(), chars: cleanPick(m.chars), skins: cleanPick(m.skins), mode } satisfies Waiting);
    await this.match(mode); await this.ctx.storage.setAlarm(Date.now() + 4000);
  }
  override async alarm() { const a = this.all(); if (!a.length) return; await this.match(a[0].w.mode); if (this.all().length) await this.ctx.storage.setAlarm(Date.now() + 4000); }
  private async match(mode: Mode) {
    const need = mode === 'team' ? 4 : 2; let q = this.all(); const now = Date.now();
    while (q.length >= 2) {
      const first = q[0], wait = (now - first.w.since) / 1000, range = 120 + wait * 35;
      const near = q.slice(1).sort((a, b) => Math.abs(a.w.rating - first.w.rating) - Math.abs(b.w.rating - first.w.rating)).filter((x) => mode !== 'solo' || Math.abs(x.w.rating - first.w.rating) <= range);
      // four-player fights may start with computer partners when it is quiet
      const take = [first, ...near.slice(0, need - 1)]; if (take.length < need && !(mode === 'team' && wait > 18 && take.length >= 2)) break;
      const code = newCode(); if (!(await this.env.ROOM.getByName(code).open(code, mode, true, take.length))) continue; const seats = seatsOf(mode);
      take.forEach((x, i) => { try { x.ws.send(JSON.stringify({ t: 'found', code, seat: seats[i] } satisfies FromServer)); x.ws.close(1000, 'found'); } catch { /* gone */ } x.ws.serializeAttachment({}); }); q = q.filter((x) => !take.includes(x));
    }
    for (const x of q) try { x.ws.send(JSON.stringify({ t: 'wait', waiting: q.length } satisfies FromServer)); } catch { /* gone */ }
  }
  override async webSocketClose(ws: WebSocket) { try { ws.close(); } catch { /* already closed */ } }
}

// ------------------------------------------------------------------------------------------------ rooms

interface Saved { code: string; mode: Mode; quick: boolean; expect: number; rules: RoomRules; phase: 'lobby' | 'fight' | 'after'; n: number; seats: Seat[]; ids: Record<number, string>; again: number[]; res: Record<number, { w: number; h: number }>; cuts: Record<number, number>; made: number; rated: boolean }

/** One room per match: up to four players, their choices, connection set-up, relay and result. */
export class Room extends DurableObject<Env> {
  private s: Saved | null = null; private ice: unknown[] | null = null; private seen = new Map<number, number>();
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get<Saved>('s')) ?? null; }); }
  private save() { return this.ctx.storage.put('s', this.s); }

  async open(code: string, mode: Mode, quick: boolean, expect = 2): Promise<boolean> {
    if (this.s && Date.now() - this.s.made < 6 * 3600e3) return false;
    this.s = { code, mode, quick, expect, rules: { ...DEFAULT_RULES, fill: mode === 'team' ? 5 : 0 }, phase: 'lobby', n: 0, seats: [], ids: {}, again: [], res: {}, cuts: {}, made: Date.now(), rated: false }; await this.save(); await this.ctx.storage.setAlarm(Date.now() + 6 * 3600e3); return true;
  }
  override async alarm() { for (const w of this.ctx.getWebSockets()) w.close(1000, 'closed'); this.s = null; await this.ctx.storage.deleteAll(); }

  override async fetch(req: Request): Promise<Response> {
    const pair = new WebSocketPair(); if (!this.s) { pair[1].accept(); pair[1].send(JSON.stringify({ t: 'err', m: 'noroom' } satisfies FromServer)); pair[1].close(4004, 'noroom'); return new Response(null, { status: 101, webSocket: pair[0] }); }
    const want = Number(new URL(req.url).searchParams.get('seat') ?? -1); this.ctx.acceptWebSocket(pair[1]); pair[1].serializeAttachment({ seat: -1, want }); return new Response(null, { status: 101, webSocket: pair[0] });
  }
  private at(seat: number) { return this.ctx.getWebSockets().find((w) => (w.deserializeAttachment() as { seat: number })?.seat === seat && w.readyState === WebSocket.READY_STATE_OPEN); }
  private tell(seat: number, m: FromServer) { try { this.at(seat)?.send(JSON.stringify(m)); } catch { /* gone */ } }
  private all(m: FromServer, but = -1) { for (const p of this.s!.seats) if (p.seat !== but) this.tell(p.seat, m); }
  private host() { return Math.min(...this.s!.seats.map((p) => p.seat), 9); }
  private async servers(): Promise<unknown[]> {
    if (this.ice) return this.ice; const base: unknown[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
    if (this.env.TURN_KEY_ID && this.env.TURN_KEY_TOKEN) try { const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${this.env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${this.env.TURN_KEY_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 14400 }) }); if (r.ok) { const d = (await r.json()) as { iceServers?: unknown }; if (d.iceServers) base.push(...(Array.isArray(d.iceServers) ? d.iceServers : [d.iceServers])); } } catch { /* the room relay still works */ }
    return (this.ice = base);
  }
  private async state(seat?: number) { const s = this.s!, ice = await this.servers(); for (const p of s.seats) if (seat === undefined || p.seat === seat) this.tell(p.seat, { t: 'room', code: s.code, you: p.seat, host: this.host(), mode: s.mode, open: !s.quick, phase: s.phase, rules: s.rules, seats: s.seats, ice }); }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const s = this.s; if (!s) return; const a = ws.deserializeAttachment() as { seat: number; want: number }; this.seen.set(a.seat, Date.now());
    if (typeof raw !== 'string') {                                         // relay: first byte says who should get it (bit per seat)
      if (a.seat < 0 || raw.byteLength > 600 || raw.byteLength < 2) return; const u = new Uint8Array(raw), mask = u[0]; u[0] = a.seat; for (const p of s.seats) if (p.seat !== a.seat && mask & (1 << p.seat)) try { this.at(p.seat)?.send(u); } catch { /* gone */ } return;
    }
    if (raw.length > 20000) return; let m: ToServer; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'ping') { ws.send(JSON.stringify({ t: 'pong', c: m.c } satisfies FromServer)); return; }
    if (m.t === 'hi') {
      const no = (why: string) => { ws.send(JSON.stringify({ t: 'err', m: why } satisfies FromServer)); ws.close(4000, why); };
      if (m.v !== PROTOCOL) return no('update'); const me = await this.env.LADDER.getByName('main').hello(String(m.id).slice(0, 40), String(m.key).slice(0, 80), cleanName(m.name)); if (!me) return no('identity');
      let seat = -1; for (const [k, v] of Object.entries(s.ids)) if (v === m.id && s.seats.some((p) => p.seat === +k)) seat = +k;                   // coming back
      if (seat >= 0) { this.at(seat)?.close(4002, 'again'); } else { const free = seatsOf(s.mode).filter((q) => !s.seats.some((p) => p.seat === q)); if (s.phase !== 'lobby' || !free.length) return no('full'); seat = s.quick && free.includes(a.want) ? a.want : free[0]; s.seats.push({ seat, name: '', chars: [0], skins: [0], ready: false, rating: 0 }); s.seats.sort((x, y) => x.seat - y.seat); }
      const p = s.seats.find((q) => q.seat === seat)!; p.name = cleanName(m.name); p.chars = cleanPick(m.chars); p.skins = cleanPick(m.skins); p.rating = me.rating; p.away = false; s.ids[seat] = m.id; ws.serializeAttachment({ seat, want: a.want }); await this.save(); await this.state();
      if (s.quick && s.phase === 'lobby' && s.seats.length >= s.expect) await this.go(); return;
    }
    const p = s.seats.find((q) => q.seat === a.seat); if (!p) return;
    switch (m.t) {
      case 'pick': if (s.phase === 'fight') return; p.chars = cleanPick(m.chars); p.skins = cleanPick(m.skins); break;
      case 'ready': p.ready = !!m.on; break;
      case 'rules': if (a.seat !== this.host() || s.quick || s.phase === 'fight') return; { const r = m.rules; s.rules = { rounds: [1, 2, 3].includes(r.rounds) ? r.rounds : 2, time: [0, 40, 60, 99].includes(r.time) ? r.time : 60, rule: r.rule === 'all' ? 'all' : 'one', stage: Number.isInteger(r.stage) && r.stage >= -1 && r.stage < 32 ? r.stage : -1, fill: Number.isInteger(r.fill) ? Math.max(0, Math.min(8, r.fill)) : 0 }; } break;
      case 'seat': if (s.phase === 'fight' || s.quick || !seatsOf(s.mode).includes(m.seat) || s.seats.some((q) => q.seat === m.seat)) return; { const old = a.seat; p.seat = m.seat; s.ids[m.seat] = s.ids[old]; delete s.ids[old]; ws.serializeAttachment({ ...a, seat: m.seat }); s.seats.sort((x, y) => x.seat - y.seat); } break;
      case 'go': if (a.seat !== this.host() || s.phase === 'fight') return; if (s.seats.length < 2 && !(s.mode === 'team' && s.rules.fill)) return; if (s.mode === 'team' && s.seats.length < 4 && !s.rules.fill) return; if (s.seats.some((q) => !q.ready && q.seat !== a.seat)) return; return this.go();
      case 'sig': this.tell(Number(m.to), { t: 'sig', from: a.seat, d: m.d }); return;
      case 'emote': this.all({ t: 'emote', seat: a.seat, n: Number(m.n) | 0 }, a.seat); return;
      // when somebody drops out, the last button press the others received from them decides from where the partner takes over
      case 'cut': { const gone = s.seats.find((q) => q.seat === m.p); if (s.phase !== 'fight' || !gone?.away || s.cuts[m.p] !== undefined) return; s.cuts[m.p] = Number(m.f) | 0; await this.save(); this.all({ t: 'cut', p: m.p, f: s.cuts[m.p] }); return; }
      // a phone that lost its network may leave its socket hanging open: believe the others once we have not heard from it either
      case 'mute': { const q = Number(m.p); if (s.phase !== 'fight' || q === a.seat || Date.now() - (this.seen.get(q) ?? 0) < 4500) return; const w = this.at(q); if (w) { await this.gone(w, true); } return; }
      case 'res': if (s.phase !== 'fight') return; s.res[a.seat] = { w: Number(m.w) | 0, h: Number(m.h) >>> 0 }; await this.save(); return this.finish();
      case 'again': if (s.phase !== 'after' || s.again.includes(a.seat)) return; s.again.push(a.seat); this.all({ t: 'again', seats: s.again }); if (s.seats.every((q) => q.away || s.again.includes(q.seat)) && s.seats.filter((q) => !q.away).length >= 2) return this.go(); break;
      default: return;
    }
    await this.save(); await this.state();
  }

  private async go() {
    const s = this.s!; s.seats = s.seats.filter((p) => !p.away); s.phase = 'fight'; s.n++; s.res = {}; s.cuts = {}; s.again = []; s.rated = false; const r = crypto.getRandomValues(new Uint32Array(2)); const info: StartInfo = { seed: r[0] & 0x7fffffff, stage: s.rules.stage >= 0 ? s.rules.stage : r[1] % 12, rules: s.rules, seats: s.seats, mode: s.mode, n: s.n }; await this.save(); this.all({ t: 'start', info });
  }

  private async finish() {
    const s = this.s!; const here = s.seats.filter((p) => !p.away); if (here.some((p) => !s.res[p.seat])) return; const w = here.map((p) => s.res[p.seat].w); const agree = here.length > 0 && w.every((x) => x === w[0]); s.phase = 'after'; for (const p of s.seats) p.ready = false;
    if (agree && s.quick && s.mode === 'solo' && !s.rated && w[0] < 2 && s.ids[0] && s.ids[2]) { s.rated = true; const win = w[0] === 0 ? 0 : 2, lose = win === 0 ? 2 : 0; const r = await this.env.LADDER.getByName('main').result(s.ids[win], s.ids[lose]); if (r) { for (const p of s.seats) p.rating = p.seat === win ? r.win : r.lose; this.all({ t: 'rated', seats: [{ seat: win, rating: r.win, change: r.gain }, { seat: lose, rating: r.lose, change: -r.loss }] }); } }
    await this.save(); await this.state();
  }

  override async webSocketClose(ws: WebSocket) { await this.gone(ws); }
  override async webSocketError(ws: WebSocket) { await this.gone(ws); }
  private async gone(ws: WebSocket, force = false) {
    try { ws.close(); } catch { /* already closed */ } const s = this.s, a = ws.deserializeAttachment() as { seat: number } | null; if (!s || !a || a.seat < 0) return; const other = this.at(a.seat); if (other && other !== ws && !force) return; ws.serializeAttachment({ seat: -1, want: -1 });
    const p = s.seats.find((q) => q.seat === a.seat); if (!p) return; this.all({ t: 'left', seat: a.seat }, a.seat);
    if (s.phase === 'fight') { p.away = true; await this.save(); if (s.seats.every((q) => q.away)) { s.phase = 'after'; s.seats = []; await this.save(); } else await this.finish(); }
    else { s.seats = s.seats.filter((q) => q !== p); delete s.ids[a.seat]; await this.save(); if (s.seats.length) await this.state(); }
  }
}

// ------------------------------------------------------------------------------------------------ ratings

interface Row extends Record<string, SqlStorageValue> { id: string; hash: string; name: string; rating: number; wins: number; losses: number }

const DAY = 86400e3;
/** Player ratings. A player is an anonymous number made up by their phone plus a secret; no personal data. */
export class Ladder extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.blockConcurrencyWhile(async () => { ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, hash TEXT NOT NULL, name TEXT NOT NULL, rating INTEGER NOT NULL, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL)'); ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS by_rating ON players (rating DESC)'); }); }
  private row(id: string) { return this.ctx.storage.sql.exec<Row>('SELECT id, hash, name, rating, wins, losses FROM players WHERE id = ?', id).toArray()[0]; }
  private async hash(k: string) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fight-shift:' + k)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
  async hello(id: string, key: string, name: string): Promise<{ rating: number } | null> {
    if (id.length < 8 || key.length < 16) return null; const h = await this.hash(key), r = this.row(id); if (r && r.hash !== h) return null;
    if (!r) this.ctx.storage.sql.exec('INSERT INTO players (id, hash, name, rating, seen) VALUES (?, ?, ?, 1000, ?)', id, h, name, Date.now()); else this.ctx.storage.sql.exec('UPDATE players SET name = ?, seen = ? WHERE id = ?', name, Date.now(), id);
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + DAY);
    return { rating: r?.rating ?? 1000 };
  }
  /** once a day: forget everybody who has not played for a year, as the privacy policy promises */
  override async alarm() { this.sweep(Date.now()); if (this.ctx.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM players').one().n) await this.ctx.storage.setAlarm(Date.now() + DAY); }
  private sweep(now: number) { this.ctx.storage.sql.exec('DELETE FROM players WHERE seen < ?', now - 365 * DAY); }
  async result(win: string, lose: string): Promise<{ win: number; lose: number; gain: number; loss: number } | null> {
    const a = this.row(win), b = this.row(lose); if (!a || !b) return null; const e = 1 / (1 + 10 ** ((b.rating - a.rating) / 400)); const k = (r: Row) => (r.wins + r.losses < 15 ? 48 : 28); const gain = Math.max(1, Math.round(k(a) * (1 - e))), loss = Math.min(b.rating - 100, Math.max(1, Math.round(k(b) * (1 - e) * 0.9)));
    this.ctx.storage.sql.exec('UPDATE players SET rating = rating + ?, wins = wins + 1 WHERE id = ?', gain, win); this.ctx.storage.sql.exec('UPDATE players SET rating = rating - ?, losses = losses + 1 WHERE id = ?', loss, lose); return { win: a.rating + gain, lose: b.rating - loss, gain, loss };
  }
  async top(id: string) {
    const top = this.ctx.storage.sql.exec<{ id: string; name: string; rating: number; wins: number; losses: number }>('SELECT id, name, rating, wins, losses FROM players WHERE wins + losses > 0 ORDER BY rating DESC LIMIT 50').toArray().map(({ id: q, ...r }) => ({ ...r, me: q === id })); const me = id ? this.row(id) : undefined;
    return { top, me: me ? { rating: me.rating, wins: me.wins, losses: me.losses, place: 1 + this.ctx.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM players WHERE rating > ? AND wins + losses > 0', me.rating).one().n } : null };
  }
  /** delete everything the server knows about a player */
  async forget(id: string, key: string): Promise<boolean> { const r = this.row(id); if (!r || r.hash !== (await this.hash(key))) return false; this.ctx.storage.sql.exec('DELETE FROM players WHERE id = ?', id); return true; }
}
