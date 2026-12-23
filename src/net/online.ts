import type { MatchCfg } from '../sim/types';
import { PROTOCOL, type FromServer, type Mode, type RoomRules, type Seat, type StartInfo, type ToServer } from './protocol';
import { RollbackSession } from './rollback';

/** Set VITE_SERVER when building, or window.FIGHT_SHIFT_SERVER, to point at your own server. */
export const SERVER: string = (globalThis as any).FIGHT_SHIFT_SERVER ?? import.meta.env.VITE_SERVER ?? '';

export interface Identity { id: string; key: string; name: string; }
export interface Pick { chars: number[]; skins: number[]; }
type RoomMsg = Extract<FromServer, { t: 'room' }>;

export interface OnlineEvents {
  wait?(n: number): void; room?(r: RoomMsg): void; start?(info: StartInfo, session: RollbackSession): void; left?(seat: number, name: string): void;
  rated?(m: Extract<FromServer, { t: 'rated' }>): void; again?(seats: number[]): void; emote?(seat: number, n: number): void; error?(why: string): void; closed?(): void; link?(direct: number, total: number): void;
}

const wsUrl = (p: string) => SERVER.replace(/^http/, 'ws') + p;

/** the fight's settings, worked out the same way on every phone */
export function configFor(info: StartInfo): { cfg: MatchCfg; humans: number[] } {
  const { mode, seats, rules } = info; const who = (n: number) => seats.find((p) => p.seat === n); const humans = seats.map((p) => p.seat); let r = info.seed; const rnd = (n: number) => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return (r >> 8) % n; };
  const chars = [-1, -1, -1, -1], owner = [0, 0, 2, 2], ai = [0, 0, 0, 0];
  if (mode === 'team') { for (let i = 0; i < 4; i++) { const p = who(i); chars[i] = p ? p.chars[0] : rnd(12); owner[i] = i; if (!p) ai[i] = Math.max(1, rules.fill); } }
  else for (const t of [0, 1]) { const p = who(t * 2)!; chars[t * 2] = p.chars[0]; if (mode === 'duo') chars[t * 2 + 1] = p.chars[1] ?? p.chars[0]; }
  // mirror matches inside one team are fine, the same fighter twice is not
  for (const t of [0, 1]) if (chars[t * 2] === chars[t * 2 + 1]) chars[t * 2 + 1] = (chars[t * 2] + 1 + rnd(11)) % 13;
  return { cfg: { chars, owner, ai, rounds: rules.rounds, time: rules.time, rule: rules.rule, stage: info.stage, seed: info.seed || 1 }, humans };
}

/** One direct line to another player. Falls back to the room relay until (or unless) it opens. */
class Line {
  pc: RTCPeerConnection | null = null; dc: RTCDataChannel | null = null; open = false; private queue: RTCIceCandidateInit[] = []; private remote = false;
  constructor(readonly seat: number, readonly polite: boolean, ice: unknown[], private sig: (d: unknown) => void, private got: (d: ArrayBuffer) => void, private change: () => void) {
    if (typeof RTCPeerConnection === 'undefined') return;
    try {
      const pc = (this.pc = new RTCPeerConnection({ iceServers: ice as RTCIceServer[] })); this.dc = pc.createDataChannel('fight', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); this.dc.binaryType = 'arraybuffer';
      this.dc.onopen = () => { this.open = true; this.change(); }; this.dc.onclose = () => { this.open = false; this.change(); }; this.dc.onmessage = (e) => { if (e.data instanceof ArrayBuffer) this.got(e.data); };
      pc.onicecandidate = (e) => { if (e.candidate) this.sig({ c: e.candidate.toJSON() }); }; if (!polite) void this.offer();
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { this.open = false; this.change(); if (!polite) { pc.restartIce(); void this.offer(); } } };
    } catch { this.pc = null; }
  }
  private async offer() { try { const o = await this.pc!.createOffer(); await this.pc!.setLocalDescription(o); this.sig({ d: this.pc!.localDescription }); } catch { /* relay only */ } }
  async signal(d: any) {
    const pc = this.pc; if (!pc) return; try {
      if (d.d) { await pc.setRemoteDescription(d.d); this.remote = true; for (const c of this.queue) await pc.addIceCandidate(c); this.queue = []; if (d.d.type === 'offer') { const a = await pc.createAnswer(); await pc.setLocalDescription(a); this.sig({ d: pc.localDescription }); } }
      else if (d.c) { if (this.remote) await pc.addIceCandidate(d.c); else this.queue.push(d.c); }
    } catch { /* relay only */ }
  }
  close() { this.open = false; try { this.dc?.close(); this.pc?.close(); } catch { /* fine */ } }
}

export class Online {
  room: RoomMsg | null = null; session: RollbackSession | null = null; info: StartInfo | null = null; private ws: WebSocket | null = null; private lines = new Map<number, Line>(); private names = new Map<number, string>(); private gone = new Set<number>(); private leaving = new Set<number>(); private reported = false; private dead = false; private beat = 0; ping = 0; private pings = new Map<number, number>();
  /** testing aid: pretend direct lines are impossible */ static relayOnly = false;
  constructor(private me: Identity, public on: OnlineEvents) {}
  get direct() { let n = 0; for (const l of this.lines.values()) if (l.open) n++; return n; }

  /** look for an opponent */
  find(mode: Mode, pick: Pick) {
    this.close(false); this.dead = false; const ws = (this.ws = new WebSocket(wsUrl(`/find?mode=${mode}`))); let found = false;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'find', v: PROTOCOL, ...this.me, ...pick })); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)) as FromServer; if (m.t === 'wait') this.on.wait?.(m.waiting); else if (m.t === 'found') { found = true; ws.onclose = null; ws.close(); this.join(m.code, pick, m.seat); } else if (m.t === 'err') { found = true; this.on.error?.(m.m); } };
    ws.onclose = () => { if (!found && !this.dead && this.ws === ws) this.on.error?.('offline'); }; ws.onerror = () => { /* onclose follows */ };
  }
  async create(mode: Mode, pick: Pick) { try { const r = await fetch(`${SERVER}/new?mode=${mode}`, { method: 'POST' }); const d = (await r.json()) as { code?: string }; if (!d.code) throw 0; this.join(d.code, pick); } catch { this.on.error?.('offline'); } }

  join(code: string, pick: Pick, seat = -1) {
    this.close(false); this.dead = false; const ws = (this.ws = new WebSocket(wsUrl(`/room/${code.toUpperCase()}?seat=${seat}`))); ws.binaryType = 'arraybuffer'; let err = false;
    ws.onopen = () => this.send({ t: 'hi', v: PROTOCOL, ...this.me, ...pick });
    ws.onmessage = (e) => { if (e.data instanceof ArrayBuffer) { this.session?.receive(e.data.slice(1)); return; } const m = JSON.parse(String(e.data)) as FromServer; if (m.t === 'err') err = true; this.handle(m); };
    ws.onclose = () => { if (this.ws !== ws || this.dead) return; if (!err) this.on.closed?.(); };
    clearInterval(this.beat); this.beat = window.setInterval(() => { if (ws.readyState === 1) { const c = Math.floor(performance.now()); this.pings.set(c, performance.now()); this.send({ t: 'ping', c }); } this.supervise(); }, 1000);
  }
  send(m: ToServer) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }

  private handle(m: FromServer) {
    switch (m.t) {
      case 'room': { this.room = m; for (const p of m.seats) this.names.set(p.seat, p.name); this.connect(); this.on.room?.(m); break; }
      case 'sig': void this.lines.get(m.from)?.signal(m.d); break;
      case 'pong': { const t = this.pings.get(m.c); if (t) { this.ping = performance.now() - t; this.pings.clear(); } break; }
      case 'start': this.begin(m.info); break;
      case 'left': this.leaving.add(m.seat); this.supervise(); break;
      case 'cut': { const s = this.session; if (s) { const mate = m.p ^ 1; s.cut(m.p, m.f, s.humans.includes(mate) && !this.gone.has(mate) ? mate : m.p); } break; }
      case 'rated': this.on.rated?.(m); break; case 'again': this.on.again?.(m.seats); break; case 'emote': this.on.emote?.(m.seat, m.n); break; case 'err': this.dead = true; this.on.error?.(m.m); break;
    }
  }
  private connect() {
    const r = this.room!; for (const p of r.seats) if (p.seat !== r.you && !p.away && !this.lines.has(p.seat)) this.lines.set(p.seat, new Line(p.seat, r.you > p.seat, Online.relayOnly ? [] : r.ice, (d) => this.send({ t: 'sig', to: p.seat, d }), (d) => this.session?.receive(d), () => this.on.link?.(this.direct, this.lines.size)));
    for (const [k, l] of this.lines) if (!r.seats.some((p) => p.seat === k)) { l.close(); this.lines.delete(k); }
  }

  private begin(info: StartInfo) {
    this.info = info; this.reported = false; this.gone.clear(); this.leaving.clear(); const { cfg, humans } = configFor(info), me = this.room!.you; for (const p of info.seats) this.names.set(p.seat, p.name);
    // short trips need less cushion: 1 frame on great connections, up to 4 on slow ones
    const delay = this.ping < 45 ? 1 : this.ping < 95 ? 2 : this.ping < 170 ? 3 : 4;
    this.session = new RollbackSession(cfg, me, humans, (d) => this.broadcast(d), delay); this.session.onDesync = () => console.warn('fight out of sync'); this.on.start?.(info, this.session);
  }
  private broadcast(d: ArrayBuffer) {
    let relay = 0; for (const p of this.session!.humans) { if (p === this.room!.you || this.gone.has(p)) continue; const l = this.lines.get(p); if (!Online.relayOnly && l?.open && l.dc!.bufferedAmount < 20000) { try { l.dc!.send(d); continue; } catch { /* use the relay */ } } relay |= 1 << p; }
    if (relay && this.ws?.readyState === 1 && this.ws.bufferedAmount < 60000) { const u = new Uint8Array(d.byteLength + 1); u[0] = relay; u.set(new Uint8Array(d), 1); this.ws.send(u); }
  }

  /** a player vanished: everybody shares what they last heard, then the lowest seat names the frame */
  private settle(seat: number) {
    const s = this.session; if (!s || !s.humans.includes(seat)) return; const left = s.humans.filter((p) => !this.gone.has(p));
    window.setTimeout(() => { if (this.session === s && Math.min(...left) === this.room!.you) this.send({ t: 'cut', p: seat, f: s.lastFrom(seat) + 1 }); }, 700);
  }
  /** decides who is really gone. Losing the server while the direct line still works is not a reason to stop a fight. */
  private supervise() {
    const s = this.session; for (const p of [...this.leaving]) { const l = this.lines.get(p); if (s && s.cur.ph !== 4 && l?.open && s.lastHeard(p) < 2) continue; this.leaving.delete(p); if (this.gone.has(p)) continue; this.gone.add(p); l?.close(); this.lines.delete(p); this.on.left?.(p, this.names.get(p) ?? ''); this.settle(p); }
    if (s && s.cur.ph !== 4 && s.frame > 60) for (const p of s.humans) if (p !== this.room?.you && !this.gone.has(p) && !this.leaving.has(p) && s.lastHeard(p) > 5) this.send({ t: 'mute', p });
  }
  /** seconds since the slowest opponent was last heard, for the "waiting" sign */
  silence(): number { const s = this.session; return s ? Math.max(0, ...s.humans.filter((p) => p !== this.room?.you && !this.gone.has(p)).map((p) => s.lastHeard(p))) : 0; }
  /** true when a whole side has walked away, so the fight cannot continue */
  forfeit(): number { const s = this.session; if (!s) return -1; const out = [0, 1].map((t) => { const h = s.humans.filter((p) => p >> 1 === t); return h.length > 0 && h.every((p) => this.gone.has(p)); }); return out[0] && !out[1] ? 1 : out[1] && !out[0] ? 0 : -1; }
  /** the server knows how it ended */
  get told() { return this.reported; }
  report(winner: number, hash: number) { if (this.reported) return; this.reported = true; this.send({ t: 'res', w: winner, h: hash }); }
  name(seat: number) { return this.names.get(seat) ?? ''; }
  isGone(seat: number) { return this.gone.has(seat); }
  setRules(rules: RoomRules) { this.send({ t: 'rules', rules }); }
  leaveFight() { this.session = null; }
  close(final = true) { if (final) this.dead = true; clearInterval(this.beat); for (const l of this.lines.values()) l.close(); this.lines.clear(); this.gone.clear(); this.session = null; const w = this.ws; this.ws = null; this.room = null; try { w?.close(); } catch { /* fine */ } }
}
export type { Seat };
