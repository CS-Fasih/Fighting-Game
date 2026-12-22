// The fight simulation. Everything in src/sim is deterministic: whole numbers only, no Date, no Math.random,
// no trigonometry. Two phones that feed it the same inputs always get the same fight, which is what rollback
// netcode relies on.

/** One metre in simulation units. */
export const M = 10000;
export const FPS = 60;
export const MAX_HP = 1000;
export const MAX_METER = 1000;

export const BTN = { L: 1, R: 2, U: 4, D: 8, P: 16, K: 32, H: 64, S: 128, X: 256, T: 512 } as const;

/** Fighter states. */
export const St = {
  Idle: 0, WalkF: 1, WalkB: 2, Crouch: 3, DashF: 4, DashB: 5, PreJump: 6, Air: 7, Land: 8, Side: 9,
  Atk: 10, BlockS: 11, BlockC: 12, HitS: 13, HitC: 14, AirHit: 15, Down: 16, GetUp: 17, Splat: 18, Crumple: 19,
  Grab: 20, Grabbed: 21, TagOut: 22, TagIn: 23, Bench: 24, Frozen: 25, Asleep: 26, Bubble: 27, Ko: 28, Win: 29,
  Intro: 30, Cine: 31, Rooted: 32,
} as const;
export type StId = (typeof St)[keyof typeof St];

/** Match phases. */
export const Ph = { Intro: 0, Fight: 1, Ko: 2, RoundEnd: 3, Over: 4 } as const;

export type Level = 'H' | 'M' | 'L';
export type Fx = 'hit' | 'heavy' | 'slash' | 'volt' | 'fire' | 'ice' | 'water' | 'sound' | 'leaf' | 'ghost' | 'time' | 'gold' | 'heal';

export interface Hit {
  /** first active frame (1 = the frame after pressing) and how long it stays active */
  at: number; len: number;
  lvl: Level;
  /** centimetres from the attacker's centre to the end of the limb */
  reach: number;
  dmg: number;
  /** frame advantage on hit and on block */
  oh: number; ob: number;
  /** push on hit / block, in units per frame at impact */
  kb?: number; bkb?: number;
  /** sends a standing opponent flying: [forward, up] units per frame */
  launch?: [number, number];
  /** what it does to an opponent who is already airborne */
  jx?: number; jy?: number;
  /** knocks down, blows back to the wall, bounces off the floor (once per combo) */
  kd?: boolean; blow?: boolean; bound?: boolean;
  /** folds the opponent for n frames */
  crumple?: number;
  /** follows a sidestep */
  track?: boolean;
  /** height range (cm) in which airborne opponents are caught */
  lo?: number; hi?: number;
  /** can pick opponents off the floor */
  otg?: boolean;
  /** cannot be blocked */
  unblock?: boolean;
  /** on counter hit */
  ch?: 'launch' | 'crumple';
  /** drags the opponent in: resulting distance in cm */
  pull?: number;
  stop?: number;
  fx?: Fx;
  status?: (s: Match, a: Fighter, d: Fighter) => void;
}

export interface Follow { cmd: string; to: string; from: number; till: number; onHit?: boolean; }

export interface Grab {
  /** frames until the throw connects with the floor, damage, where the victim ends up and how it flies */
  dur: number; dmg: number; side?: boolean; vx: number; vy: number; tech: number; anim: string; fx?: Fx;
  onEnd?: (s: Match, a: Fighter, d: Fighter) => void;
}

export type Script = (s: Match, f: Fighter, o: Fighter) => void;

export interface Move {
  key: string; name: string; anim: string; total: number;
  /** player input that starts it, e.g. "fP", "ffK", "dS", "HS"; empty for follow-ups */
  cmd: string;
  hits: Hit[];
  cost?: number;
  /** forward speed during frames [from, to, cm travelled] */
  go?: [number, number, number][];
  /** leaves the ground: [frame, forward units/frame, up units/frame] */
  hop?: [number, number, number];
  /** ducks under highs during these frames */
  low?: [number, number];
  /** ignores this many hits during these frames */
  armor?: [number, number];
  inv?: [number, number];
  air?: boolean;
  /** stance that answers an incoming hit with another move */
  parry?: { from: number; till: number; to: string; proj?: boolean };
  next?: Follow[];
  /** normals that can be cancelled into powers when they touch */
  sc?: boolean;
  /** launchers that can be cancelled into a partner swap */
  tagc?: boolean;
  grab?: Grab; grabReach?: number;
  on?: Record<number, Script>;
  onHit?: Script; onTouch?: Script;
  super?: { hits: number; dur: number; dmg: number; fx: Fx };
  desc?: string;
  /** hint for the AI: how it is used */
  use?: 'poke' | 'long' | 'proj' | 'anti' | 'trap' | 'buff' | 'heal' | 'parry' | 'tele' | 'grab' | 'charge' | 'none';
}

export interface FighterDef {
  id: string; name: string; job: string; title: string; home: string; style: string; bio: string;
  quote: { intro: string[]; win: string[]; lose: string };
  color: number; accent: number;
  /** half width cm, walk forward/back speed, dash length cm, weight % (100 = normal launch height) */
  half: number; walk: number; back: number; dash: number; weight: number; hp: number; power: number;
  stats: { power: number; speed: number; reach: number; defense: number; tricks: number };
  difficulty: 1 | 2 | 3;
  trait: { name: string; desc: string };
  moves: Move[];
  /** moves the AI strings together after a launcher */
  juggle: string[];
  range: number;
}

export interface Fighter {
  c: number; team: number; slot: number;
  x: number; y: number; vx: number; vy: number; face: number;
  hp: number; red: number; meter: number;
  st: number; sf: number;
  mv: number; mf: number; hm: number; res: number; q: number;
  stun: number; stop: number;
  combo: number; cdmg: number; jug: number; used: number; kbv: number;
  inp: number; prev: number;
  bP: number; bK: number; bH: number; bS: number; bX: number; bT: number;
  tapF: number; tapB: number; tapD: number;
  inv: number; burn: number; pois: number; slow: number; seal: number; pow: number; spd: number; wet: number;
  /** character specific registers */
  r0: number; r1: number; r2: number; r3: number;
  tagCd: number; airUsed: number; guardT: number;
  /** last hit taken, for the renderer: level 0 H 1 M 2 L, strength, height */
  hl: number; hs: number;
  /** counts moves started, so the renderer notices when the same move is used twice in a row */
  n: number;
  /** ring of past positions and health for the boss's rewind: 12 samples, 10 frames apart */
  h0: number; h1: number;
}

export interface Obj {
  k: number; own: number; x: number; y: number; vx: number; vy: number; t: number; life: number; n: number; st: number;
}

export interface AiMem { plan: number; t: number; hold: number; dir: number; seen: number; cool: number; step: number; }

export interface GameEvent { t: string; w: number; x: number; y: number; a: number; b: string; }

export interface MatchCfg {
  /** character index for each of the four places, -1 = empty: [team0 a, team0 b, team1 a, team1 b] */
  chars: number[];
  /** which input drives each place */
  owner: number[];
  /** AI level per input, 0 = human */
  ai: number[];
  rounds: number;
  /** seconds, 0 = no limit */
  time: number;
  /** 'one': a team loses the round as soon as one fighter falls; 'all': the partner fights on */
  rule: 'one' | 'all';
  stage: number;
  seed: number;
  training?: boolean;
  /** practice: the second side only guards while it holds away, so hits land on a dummy that stands still */
  open?: boolean;
  /** health percent per place, used by story bosses and handicaps */
  hp?: number[];
}

export interface Match {
  f: number; rng: number; ph: number; pf: number; round: number; w0: number; w1: number; timer: number;
  a0: number; a1: number; o: number[];
  fs: Fighter[]; ob: Obj[]; ai: AiMem[];
  freeze: number; freezeBy: number; stopT: number; stopBy: number; winner: number; perfect: number;
  hist: number[];
  /** filled during a step, read by the renderer and the sound system, never by the simulation */
  ev: GameEvent[];
  cfg: MatchCfg;
}
