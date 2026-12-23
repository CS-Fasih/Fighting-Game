import type { App } from '../app';
import { lookFor, wearing } from '../meta/economy';
import { save } from '../meta/save';
import { charIndex } from '../sim/roster';

/** three of the crew in the neon alley: behind the title and the job offer */
export function crewScene(app: App, cut = false) {
  const me = save().main, p = (id: string) => ({ c: charIndex(id), look: lookFor(charIndex(id), wearing(id)) }), crew = [me, ...['velvet', 'broth', 'sameday', 'joule', 'dirtnap'].filter((i) => i !== me)];
  app.lobby.dark = 0; void app.lobby.setStage(1); app.lobby.cast({ a: { ...p(crew[0]), x: 0.1, z: 0.7, face: 1, pose: 'win' }, b: { ...p(crew[1]), x: 1.0, z: -1.15, face: -1 }, c: { ...p(crew[2]), x: 1.72, z: -0.35, face: -1 } }); app.lobby.aim([0.35, 0.72, 4.6], [0.3, 1.12, 0], -0.17, cut);
}
