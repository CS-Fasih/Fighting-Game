# Switching on online play

The game server is in `server/`. It finds opponents, holds private rooms, keeps the ladder and helps two phones connect directly. It runs on Cloudflare Workers with Durable Objects.

## 1. Put it online

You need a free Cloudflare account and Node 24.

```bash
npx wrangler login
```

```bash
npm run server:deploy
```

The command prints an address such as `https://fight-shift-online.YOURNAME.workers.dev`. Open it with `/health` at the end. You should see `{"ok":true,"protocol":1}`.

Before you go public, put an address players can write to into `CONTACT` in `server/wrangler.jsonc` and deploy again. It appears on the privacy page.

## 2. Tell the game where it is

Create a file called `.env.production.local` in the project folder (git ignores it):

```
VITE_SERVER=https://fight-shift-online.YOURNAME.workers.dev
```

Then build the app again (`npm run android:sync`). Without this line the game works, but the Online screen says it is not switched on.

## Trying it on your own computer

```bash
npm run server:dev
```

```bash
VITE_SERVER=http://127.0.0.1:8787 npm run dev
```

Open the game in two browser windows.

## How it hides the delay

* Your own buttons act after 1 to 4 frames (17 to 67 ms), whatever the connection is like. The game picks the number from the ping.
* The other player's next buttons are predicted. When the real ones arrive and differ, the game rewinds up to 10 frames, replays them and carries on within the same frame. This is called rollback, and it is what modern fighting games use.
* Phones talk to each other directly (WebRTC). If a network does not allow that, the room on the server passes the messages on.
* Every packet repeats the last 14 frames of buttons, so a lost packet usually changes nothing.
* Both phones compare a fingerprint of the fight twice a second to make sure they show the same one.

A poor connection still shows. Above roughly 200 ms you will see fighters correct their position now and then. No game can remove that; people are matched by continent to keep it rare.

## Cost

The free Cloudflare plan is enough to start. The things that count are requests and the time a room is open. Direct connections cost nothing on the server. Check the current limits at <https://developers.cloudflare.com/durable-objects/platform/pricing/> before a big launch.

## Players behind very strict networks

They already work through the room's relay. For lower delay you can add Cloudflare's TURN service: create a TURN key in the Cloudflare dashboard (Realtime, TURN), then store both values as secrets.

```bash
npx wrangler secret put TURN_KEY_ID --config server/wrangler.jsonc
```

```bash
npx wrangler secret put TURN_KEY_TOKEN --config server/wrangler.jsonc
```

## What the server stores

One row per player: a random number made by the phone, a scrambled secret, the name they typed, rating, wins, losses and the date they last played. Rows are deleted when the player taps Delete my data, or after a year without playing.
