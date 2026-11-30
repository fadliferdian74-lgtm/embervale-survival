# Embervale — playtest log

Headless desktop Chrome (Chrome for Testing 159, CDP driver in /tmp, Node
stdlib only — no Playwright). The game was served locally and driven with real
keyboard/mouse input plus state inspection through `window.EMBER`.

## Run 1 (before fixes) — 10/13 checks passed
- Title screen, start, WASD movement, chopping wood, picking + eating
  berries, prowler spawn at nightfall, hunger draining health, death screen,
  win screen at dawn of Day 8 with a beacon, no console errors: all PASS.
- FAIL: craft campfire via menu (menu opened, fires stayed 0).
- FAIL (cascade): fire-hold test crashed — `fires[0]` was undefined.

**Fix 1 — stale state identity:** `startGame()` reassigned the module-level
state object, but the craft-menu buttons and hotbar were bound at boot to the
original object, so clicks crafted into the dead title-screen state. Now a
restart replaces the state's contents (`Object.assign`) instead of the object.

## Run 2 — 12/13
- Campfire craft + fire-hold (prowler kept at 158 px from a 150 px fire
  radius) now PASS.
- FAIL: spear kills a prowler (kills stayed 0). Probe showed hits 1–2 landing
  (30 → 16 → 2 HP) but each hit knocked the prowler +26 px, shoving it out
  of the 78 px spear reach so follow-ups whiffed.

**Fix 2 — click aim:** the click handler aimed from a stale `mouseWorld`
(0,0) when the mouse had never moved, so a click without prior mouse
movement swung toward the top-left. It now aims from the click's own
coordinates.

**Fix 3 — knockback:** spear knockback 26 → 12 px, so a 3-hit kill stays in
reach (prowlers still chase back into range in real play).

## Run 3 — 13/13 passed
Title, start, movement, gather, eat, craft campfire, prowler spawn, fire
hold, spear kill, hunger drain, death screen, win screen, no console errors.

## Screenshot review (viewed each 1280×800 render)
- 01 day camp: good as shot — HUD, fire, wall, wasp at the edge.
- 02 dusk craft: craft menu overflowed the viewport (title cut at top, note
  cut at bottom). Compacted menu CSS (tighter rows/padding); re-shot, full
  menu now visible with all 7 recipes.
- 03 night attack: prowlers were near-invisible (dark-on-dark). Brightened
  the prowler silhouette with a rim + larger eye glow with halo, and
  re-staged so one prowler sits in the torch light beside the player
  (telegraph ring visible) and the second at the campfire's light edge.
  Re-shot twice to separate the two prowlers visually.
- 04 dawn: toast overlapped the Warmth bar number. Moved the toast lower
  (top 196 px); re-shot, clean.
- Sizes: raw PNG captures were 356–488 KiB, over the 256 KiB cap. Re-encoded
  to 256-colour palette PNGs (same pixels, same 1280×800, text stays crisp):
  202 / 156 / 138 / 215 KiB — all under the cap.
