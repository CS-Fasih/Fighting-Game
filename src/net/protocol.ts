// Messages between the game and the online server. Shared by both sides.

export const PROTOCOL = 1;
/** solo: one fighter each. duo: two players, two fighters each. team: four players, two against two. */
export type Mode = 'solo' | 'duo' | 'team';

export interface Seat { seat: number; name: string; chars: number[]; skins: number[]; ready: boolean; rating: number; away?: boolean; }
export interface RoomRules { rounds: number; time: number; rule: 'one' | 'all'; stage: number; fill: number; }
export interface StartInfo { seed: number; stage: number; rules: RoomRules; seats: Seat[]; mode: Mode; n: number; }

export type ToServer =
  | { t: 'hi'; v: number; id: string; key: string; name: string; chars: number[]; skins: number[] }
  | { t: 'pick'; chars: number[]; skins: number[] }
  | { t: 'rules'; rules: RoomRules }
  | { t: 'seat'; seat: number }
  | { t: 'ready'; on: boolean }
  | { t: 'go' }
  | { t: 'sig'; to: number; d: unknown }
  | { t: 'cut'; p: number; f: number }
  /** "I have not heard from player p for a while" */
  | { t: 'mute'; p: number }
  | { t: 'res'; w: number; h: number }
  | { t: 'again' }
  | { t: 'emote'; n: number }
  | { t: 'ping'; c: number };

export type FromServer =
  | { t: 'room'; code: string; you: number; host: number; mode: Mode; open: boolean; phase: 'lobby' | 'fight' | 'after'; rules: RoomRules; seats: Seat[]; ice: unknown[] }
  | { t: 'start'; info: StartInfo }
  | { t: 'sig'; from: number; d: unknown }
  | { t: 'left'; seat: number }
  | { t: 'cut'; p: number; f: number }
  | { t: 'rated'; seats: { seat: number; rating: number; change: number }[] }
  | { t: 'again'; seats: number[] }
  | { t: 'emote'; seat: number; n: number }
  | { t: 'pong'; c: number }
  | { t: 'err'; m: string }
  // matchmaking
  | { t: 'wait'; waiting: number }
  | { t: 'found'; code: string; seat: number };

export type ToQueue = { t: 'find'; v: number; id: string; key: string; name: string; chars: number[]; skins: number[] };
