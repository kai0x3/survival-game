# EMBERFALL — Survive the Ashwood

[![Bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/kai0x3/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/kai0x3/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original 2D survival game for the make.fun bounty [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200). You wake in the Ashwood — a seeded forest of meadows, pinewoods, reed marshes, stone hills and one burnt ashfield — with empty hands and a long day ahead of you.

**Gather by day.** Chop pines and oaks for logs, break boulders for stone, strip berry thickets and marsh reeds. **Craft the answers before dusk:** a stone axe and pick, a torch, reed bandages, timber walls, a lean-to shelter — and above all a campfire. **Hold the firelight by night:** hunger and cold drain you, cooked venison restores you, and ash wolves hunt everything that strays from the light but will not cross a campfire's glow. Cinder mites skitter through the ashfield by day; ash deer graze the meadows and feed the pot.

## Play it

Serve `game/` with any static file server and open `game/index.html` in desktop Chrome — it plays fully offline, no network request, no build step:

```
node -e "require('http').createServer((q,s)=>{const f=require('fs').readFile('.'+q.url,s,(e,d)=>{if(e){s.writeHead(404);s.end()}else{s.writeHead(200,{'content-type':q.url.endsWith('.js')?'text/javascript':'text/html'});s.end(d)}})}).listen(8080)"
```

Controls: **WASD / arrows** move · **mouse** aims · **click** gathers and fights · **Shift** runs · **E** eats or uses the selected item · **C** crafting · **I** pack · **1–6** hotbar · **P** pause.

## Layout

- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to the output and writes `dossier.json` with `vendor/makefun-game.ts`.
- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/main.js` — the game: state, clock, weather, interaction, camera.
- `game/src/world.js` — the seeded Ashwood: five biomes, harvestable trees, rocks, thickets and reeds, built structures.
- `game/src/player.js` — the survivor: health, hunger and warmth, tools, the day-night clock.
- `game/src/creatures.js` — ash deer, cinder mites and the night wolves, and how each one thinks.
- `game/src/items.js` — every item, the crafting recipes and the pack.
- `game/src/render.js` — canvas drawing of the world and creatures, the night lighting, rain and embers.
- `game/src/ui.js` — the HUD gauges and day dial, hotbar, pack and crafting panels, title and death screens.
- `game/src/audio.js` — all sound synthesised with WebAudio; there are no audio files.
- `game/src/input.js` — keyboard and mouse.
- `game/src/rng.js` — the seeded generator the world grows from.
- `screenshots/` — real renders of this game, staged with its own `?stage=` scenes.

All art is drawn in code and all sound is synthesised; the game loads no images, fonts or audio files. MIT licensed — see `LICENSE`.
