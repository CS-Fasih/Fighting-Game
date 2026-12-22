# Changing the content

## Tune a fighter

Everything about a fighter is in `src/sim/roster.ts`. One line is one move:

```ts
m('P1', 'P', 'Punch Ticket', 'jab', 27, [h(11, 2, 'H', 94, 44, 8, 2)], { sc: true, next: [n('P', 'P2', 14, 26)] })
```

Key, button, name, animation, length in frames, then the hits: first active frame, how many frames, height (H high, M middle, L low), reach in centimetres, damage, advantage when it hits, advantage when it is blocked. Sixty frames are one second, full health is 1000.

`hp` is toughness in percent, `power` is damage in percent. After changing moves run `npm test`, then `npm run balance`. `npm run tune` suggests new values.

## Add an outfit

1. Paint or generate a front and back view like the ones in `art/sheets` (1536 x 1024, plain grey background, arms away from the body) and save it as `art/sheets/NAME_off.jpg`.
2. Run `python tools/characters/build_all.py NAME_off --joints`. It cuts out the figure, finds the joints with ViTPose, inflates it into a 3D model and writes `public/assets/fighters/NAME_off.*`. It needs Python with torch (CPU is enough), transformers, opencv, scipy and scikit-image.
3. Outfits and prices are in `src/meta/economy.ts`.

`tools/characters/recolor.py` makes the Late Shift colours.

## Add a fighter

Sheet and portrait (`art/portraits`, green background, then `tools/art/portraits.py`), an entry in `roster.ts`, a stance in `src/render/looks.ts`, a voice in `tools/audio/lines.ts`, an ending in `src/ui/endings.ts`, a price in `economy.ts`. The computer opponent learns the new moves by itself. Online, both players need the same version: raise `PROTOCOL` in `src/net/protocol.ts` whenever fighters, moves or rules change.

## Sound

* `tools/audio/sfx.py` creates every effect, `tools/audio/music.py` every song. They are programs, not recordings.
* `tools/audio/lines.ts` lists the spoken lines, `voices.mjs` speaks them with the open Kokoro model.
* `tools/audio/pack.py WORKDIR` cleans, packs and compresses everything into `public/assets/audio`.

## Pictures

`tools/art/logo.py` draws the logo, `store.mjs` the icon and banner, `android_icons.py` the launcher icons, `sunrise.py` the ending, `screens.mjs` the store screenshots.
