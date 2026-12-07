[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sundalamoonron-ux/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sundalamoonron-ux/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Twilight Derby

Five-a-side soccer under the lights: the **Ember Foxes** against the **Harbour Gulls**.
A complete arcade match — kickoff, passing, pressing, shooting, stamina, a crowd that
erupts at every goal, and a final whistle at 90:00.

## Play

- **Move** — WASD or arrow keys.
- **Sprint** — Shift. Sprinting drains stamina; tired legs run slower.
- **Pass** — Space, to the best-placed teammate.
- **Shoot** — X, or click anywhere on the pitch to shoot at that spot.
- **Pause** — P or Esc. **Restart** — Space on the title or full-time screen.

You drive the Fox nearest the ball; control switches the moment possession changes, so
you always have someone useful under your fingers. The Gulls press, mark and shoot back,
and both keepers come off their line to meet a close threat.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files. `main.ts` hands the game in by
copying `game/` and `screenshots/` to `/output` and writing `/output/dossier.json` with
the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page and its canvas.
- `game/src/config.js` — every tuning number, colour and formation.
- `game/src/random.js` — seeded random, so screenshot scenes repeat.
- `game/src/audio.js` — synthesised whistle, kick and crowd (WebAudio, no files).
- `game/src/input.js` — keyboard and pointer input.
- `game/src/teams.js` — formations, movement, stamina and the team AI.
- `game/src/ball.js` — ball physics, dribbling, passes, rising shots, goals.
- `game/src/world.js` — the match: clock, score, kickoffs, goal banners, full time.
- `game/src/render.js` — stands, crowd, pitch, goals, players, scoreboard, screens.
- `game/src/shots.js` — the `?shot=start|play|goal|end` scenes for screenshots.
- `game/src/main.js` — boot and the one loop.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
