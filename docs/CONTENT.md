# Changing the content

## Tune a fighter

Everything about a fighter is in `src/sim/roster.ts`. One line is one move:

```ts
m('P1', 'P', 'Punch Ticket', 'jab', 27, [h(11, 2, 'H', 94, 44, 8, 2)], { sc: true, next: [n('P', 'P2', 14, 26)] })
```

Key, button, name, animation, length in frames, then the hits: first active frame, how many frames, height (H high, M middle, L low), reach in centimetres, damage, advantage when it hits, advantage when it is blocked. Sixty frames are one second, full health is 1000.

`hp` is toughness in percent, `power` is damage in percent. After changing moves run `npm test`, then `npm run balance`. `npm run tune` suggests new values.

## How a fighter is made

Every fighter is a complete 3D model with a skeleton, soft skin and a moving face. The scripts are in `tools/fighters`; they expect one big working folder (called `/work` in the scripts) with Python 3.13, torch, transformers, diffusers, numba, opencv, xatlas, fast-simplification, meshoptimizer and mediapipe. No graphics card is needed, but a good processor is: a body takes about 20 minutes, a head about 15.

1. **Draw.** `draw/chars.py front NAME` writes the drawing order, `draw/draw.py` draws it with FLUX.2 klein. `draw/heads.sh NAME` adds the big portrait.
2. **Body.** `make.sh NAME HEIGHT` cuts the figure out (SAM 2.1), sculpts it (TRELLIS.2), closes the skin, finds the joints (ViTPose), reduces it to 56,000 triangles, paints it with the drawing, builds the skeleton and writes `public/assets/models/NAME`.
3. **Head.** `makehead.sh NAME` does the same for the portrait at higher detail, fits the head to the body, cuts the lips open, adds mouth, teeth and tongue and creates the expressions `shut`, `angry`, `open`, `teeth`, `smile` and `sad`.
4. Add the name to `MODELS` in `src/render/models.ts`.

5. `tools/fighters/swift.py NAME` paints folds, relief and gloss into one picture. Weak phones use it with the quick light in `swift()` in `src/render/shade.ts` instead of the three pictures of the film light.

`redo.sh NAME HEIGHT` repeats everything after the sculpting, `headonly.sh NAME` only the head. `makefan.sh` makes the small spectators.

What to look at when something is wrong:

| Picture or program | Shows |
|---|---|
| `mend.jpg` | red and green spots: dents and pinholes of the sculpt that were closed and painted like the drawing |
| `match.jpg` | how well the drawing lies on the model |
| `chkw.py NAME` | counts points near hands and feet that hang on the wrong bone; every number should be 0 |
| `tint.py NAME` | makes the recoloured outfits; the colour rules are at the top of the file |

`npm test` also checks that every fighter and arena is complete. `RELEASE=1 npm test` fails while anything is missing.

Then the fighter needs an entry in `src/sim/roster.ts`, a stance and victory pose in `src/render/looks.ts`, a portrait (`art/portraits`, green background, then `tools/art/portraits.py`), a voice in `tools/audio/lines.ts`, an ending in `src/ui/endings.ts` and a price in `src/meta/economy.ts`. The computer opponent learns the new moves by itself. Online, both players need the same version: raise `PROTOCOL` in `src/net/protocol.ts` whenever fighters, moves or rules change.

## Moves

Recorded moves come from the free CMU motion capture library. `tools/motion/table.py` lists which part of which recording is used, `build.py` converts them into `public/assets/motions.bin`. `src/render/moves.ts` says which recording plays for which attack. Attacks nobody ever recorded, such as swinging a frozen tuna, are written by hand in `src/render/clips.ts`.

Hand tools are modelled in `src/render/props.ts`, the big things of the super moves and everything that is thrown or placed in `src/render/showpieces.ts`.

## Places

Each arena is a small program in `tools/arenas/places` that builds real geometry with the kit in `tools/arenas/kit.py`. `arena.sh NAME` puts it together, calculates the light with Blender Cycles and writes `public/assets/arenas/NAME`. Colours, lamps and moving parts are all in that one file. How the place lights the fighters is in `src/render/stage.ts`.

What breaks loose when somebody crashes into the edge (planks, cans, parcels, sardines) is modelled in `src/render/debris.ts`, one list per arena. Open `/dev/debris.html` to see all of it, and `/dev/fight.html?stage=1&ev=wall` to see it fly.

The replay of the last knockout is in `src/game/replay.ts`; its camera is `film` in `src/render/gameView.ts`.

## Keeping it smooth

A picture may take 16 ms, on the cheapest phone too. What helps with that:

* The solid parts of a place go to the graphics chip in three or four packets (`packet` in `src/render/arena.ts`), not one by one.
* Behind the loading shutter everything that can appear in the fight is drawn once (`rehearse` in `src/render/gameView.ts`). Whatever is only created during a fight freezes the picture for a moment.
* Then the game measures how long the phone needs for one picture (`tune`) and chooses the size of the picture and the level.
* Health bars touch the page only when a value changes (`Bar` in `src/ui/hud.ts`).

Settings, "Show frame rate" shows pictures per second, the time of the game and of the graphics chip, the size of the picture and the name of the chip.

## Look at your changes

With `npm run dev` running:

| Page | Shows |
|---|---|
| `/dev/actor.html?id=joule&clips=jab1,round1` | recorded moves on a model |
| `/dev/face.html?id=joule` | all expressions |
| `/dev/looks.html` | stances and poses of everyone |
| `/dev/moves.html?a=0&b=1` | every move of fighter 0 against fighter 1 |
| `/dev/fight.html?a=0&b=1&stage=3` | a computer fight as a contact sheet |
| `/dev/show.html`, `/dev/show.html?small=1` | all big and small props |
| `/dev/poster.html?who=joule:0:0:win0` | a fighter on a clear background |

Four programs play the game by themselves in a browser (they need Playwright and `npm run dev`):

| Program | Checks |
|---|---|
| `node tools/check/finale.mjs` | the boss fight through the real menus: fight, replay, report, sunrise |
| `node tools/check/online.mjs quick end` | two phones find each other, fight to the end and play again (also `room leave`, `team`; needs `npm run server:dev`) |
| `node tools/check/phone.mjs "Mali-G52 MC2"` | menus and a fight as on a phone with this graphics chip, and what the game decides for it |
| `node tools/check/soak.mjs` | many fights in a row; the graphics memory must not grow |

## Sound

* `tools/audio/sfx.py` creates every effect, `tools/audio/music.py` every song. They are programs, not recordings.
* `tools/audio/lines.ts` lists the spoken lines, `voices.mjs` speaks them with the open Kokoro model.
* `tools/audio/pack.py WORKDIR` cleans, packs and compresses everything into `public/assets/audio`.

## Pictures

`tools/art/logo.py` draws the logo, `store.mjs` the icon and banner from the 3D models (needs `npm run dev`), `android_icons.py` the launcher icons, `screens.mjs` the store screenshots.
