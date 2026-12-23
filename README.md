# FIGHT SHIFT

A tag-team fighting game for Android and the browser. The tower clock stopped at midnight, the sun has not come up, and thirteen night-shift workers want to go home.

![FIGHT SHIFT](store/graphics/feature-1024x500.png)

* 13 fighters with about 30 moves each, their own job powers, passive ability, finisher, voice and ending
* 13 arenas, arcade ladder, versus, tag team, online (1v1, two each, four players), lessons and practice
* Fully sculpted 3D fighters with skeletons, moving faces and motion capture moves
* Every arena is a modelled 3D place with ray-traced light, wet mirror floors, moving parts and a cheering audience
* An opening film made with the game's own fighters and places (Settings plays it again)
* The last knockout of a match is shown once more in slow motion from another side
* Offline against the computer by default, online with rollback netcode
* Outfits, daily tasks, night pass, ads and Google Play purchases. Nothing for sale makes a fighter stronger

## Run it

Needs Node 24 (22 works for everything except the Android commands).

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. Keyboard: `A D W S` to move, `J` punch, `K` kick, `U` heavy, `I` power, `L` dodge, `O` swap, `H` throw, `Y` finisher. Gamepads and touch work too.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Game with live reload |
| `npm test` | Rules, netcode, lessons, shop, and checks that every model and arena is complete |
| `npm run build` | Checks types and builds the web version into `dist/` |
| `npm run android:sync` | Builds and copies the game into the Android project |
| `cd android && ./gradlew assemblePreview` | App for trying on a phone, as fast as the release (after `android:sync`) |
| `npm run server:dev` | Online server on this computer |
| `npm run server:deploy` | Puts the online server on Cloudflare |
| `npm run balance` | Plays many computer fights and prints win rates |
| `npm run tune` | Searches for damage and toughness values that make them even |

## Guides

* [Publishing on Google Play](docs/PUBLISHING.md)
* [Switching on online play](docs/ONLINE.md)
* [Adding or changing fighters, arenas and sound](docs/CONTENT.md)
* [Privacy](docs/PRIVACY.md)

## Where things are

| Folder | Contents |
|---|---|
| `src/sim` | The fight itself: whole numbers only, same result on every phone. Fighters are in `roster.ts` |
| `src/render` | 3D models, animation, stages, effects, camera |
| `src/net` | Rollback netcode and the online client |
| `src/game` | A running fight, lessons |
| `src/ui` | Menus, fight display, touch buttons |
| `src/audio` | Sound player and which sound belongs to what |
| `src/meta` | Save file, prices, shop, ads |
| `server` | Matchmaking, rooms and ladder for Cloudflare Workers |
| `android` | The Android app |
| `art`, `tools` | Drawings and the scripts that turn them into models, arenas and motions |
| `store` | Texts and pictures for the Play Store |
