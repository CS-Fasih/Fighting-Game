// Which recorded motion plays for which attack. Several takes of the same blow keep the fighters from all
// moving alike. Attacks that nobody ever recorded (swinging a tuna, for one) stay hand-animated in clips.ts.

export interface Take {
  /** recordings to pick from, one per fighter */
  m: string[];
  /** which limb lands the blow: lead / rear hand, lead / rear foot */
  limb: 'l' | 'r' | 'a' | 'b';
  /** how much of the recovery keeps the blow stretched out */
  hold?: number;
  /** hands open */
  open?: boolean;
  /** share of the recording that is skipped at the start (long run-ups) */
  skip?: number;
  /** hands do not matter for the hit: let the pose go up in the air */
  air?: boolean;
}

export const TAKES: Record<string, Take> = {
  jab: { m: ['jab1', 'jab2', 'jab3'], limb: 'l' },
  cross: { m: ['cross1', 'cross3', 'cross2'], limb: 'r' },
  hook: { m: ['hook1'], limb: 'l' },
  rhook: { m: ['rhook1', 'rhook2'], limb: 'r' },
  overhand: { m: ['over1', 'over2'], limb: 'r' },
  upper: { m: ['upper1', 'upper2', 'upper3'], limb: 'r', hold: 0.1 },
  body: { m: ['body1'], limb: 'r' },
  palm: { m: ['lunge1', 'cross2', 'lunge2'], limb: 'r', open: true, skip: 0.2 },
  gut: { m: ['lunge2', 'lunge1'], limb: 'r', hold: 0.3, skip: 0.2 },
  front: { m: ['front1', 'front3', 'front2'], limb: 'b' },
  side: { m: ['side1', 'side2'], limb: 'a', hold: 0.1 },
  round: { m: ['round1', 'round2'], limb: 'b' },
  mid: { m: ['round2', 'round1'], limb: 'b' },
  low: { m: ['low1', 'low2'], limb: 'b' },
  knee: { m: ['knee2'], limb: 'b' },
  flyknee: { m: ['fly1'], limb: 'b', air: true },
  rise: { m: ['high1'], limb: 'a' },
  axe: { m: ['axe1'], limb: 'a' },
  hookk: { m: ['side2'], limb: 'a' },
  flykick: { m: ['fly1'], limb: 'b', air: true },
  tornado: { m: ['spin1', 'butter1'], limb: 'a', air: true, open: true },
  spinK: { m: ['spin1'], limb: 'a', air: true },
  cart: { m: ['wheel1'], limb: 'a', open: true, air: true },
  flash: { m: ['flip1'], limb: 'b', open: true, air: true },
};

export const take = (anim: string, who: number): { name: string; t: Take } | null => { const t = TAKES[anim]; return t ? { name: t.m[who % t.m.length], t } : null; };
