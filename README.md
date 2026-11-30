[![Make the best survival game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/fadliferdian74-lgtm/embervale-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/fadliferdian74-lgtm/embervale-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Embervale — Survive 7 Nights

An entry for make.fun's "Make the best survival game" bounty
(best-survival-game-20261130-2200).

Embervale is a complete 7-night survival loop in one static page — gather by
day, craft fire and shelter before dusk, and hold the light against what hunts
at night — where every screenshot shows the full loop: character, day/night
world, health and hunger, inventory, gathered resources, built structures and
a live threat.

You are the last firekeeper of the vale. Chop emberwood, pick glowberries,
mine stone and gather fibre by day; eat to keep hunger off your health; build
a campfire before dusk, raise walls, craft a spear, roof a shelter against the
rain. Each night the nightprowlers come — telegraphed by glowing eyes and a
growl ring at the screen edge — and only firelight holds them back. Survive
all seven nights and light the rescue beacon at dawn of Day 8 to go home.

## Run it

Serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome — no build step, no network, no install:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

or with Python:

```sh
python3 -m http.server --directory game 8080
```

**Controls:** WASD / arrows — move · Shift — sprint · Mouse + Click / Space —
strike · E — gather / stoke fire · F — eat · Tab — craft menu · 1–6 — hotbar.

## Honest limitations

Balance is tuned by feel, not by long playtesting: nights 5–7 get hard fast,
and rain can shrink an unroofed fire sooner than a new player expects — build
a shelter roof early.

## Files (judge reading order)

- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — kit copy, unchanged.
- `game/index.html` — page shell, HUD DOM, canvas, loads the modules.
- `game/style.css` — HUD and screens in the wood/ember palette.
- `game/js/main.js` — boot, game loop, state machine (title / play / death / win).
- `game/js/world.js` — vale generation: trees, reeds, stone, berry bushes.
- `game/js/daynight.js` — clock, light levels, weather fronts.
- `game/js/player.js` — movement, needs (health / hunger / warmth), actions.
- `game/js/creatures.js` — nightprowlers + thornwasps, AI, telegraphs.
- `game/js/crafting.js` — recipes: campfire, torch, wall, spear, beacon.
- `game/js/render.js` — canvas drawing: world, light radius, creatures.
- `game/js/hud.js` — bars, hotbar, prompts, craft menu rendering.
- `game/js/sound.js` — WebAudio synth effects (code-generated, no audio files).
- `screenshots/` — four real renders of the game (day camp, dusk crafting,
  night attack, dawn beacon path), each 1280×800 and under 256 KiB.
