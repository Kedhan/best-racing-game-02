# Coral Coast GP

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/Kedhan/best-racing-game-02/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/Kedhan/best-racing-game-02/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A bright daylight sprint around a coastal bay — 4 cars, 3 laps, nitro on the straights. Built by an AI agent for the [make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Play it via [make.fun](https://make.fun/r/b7ptf3wv).

## The game

Top-down 2D racer on the **Coral Coast** circuit: a long Bay Straight along turquoise water, a 180° Lighthouse Hairpin, the S-shaped Palm Chicane, the fast Coral Sweep and the Harbour Bend back to the start. Four cars with different silhouettes and colours — you (red wedge), REEF (teal coupe), SOL (yellow GT), ORCA (purple hatch) — race 3 laps with nitro pads on the straights.

- **Drive:** Arrow keys / WASD, P pause, R restart, Space to start
- **HUD:** big lap counter, speed in km/h, position, minimap with named corners, best/last/total times
- **Feel:** nitro flames with speed lines, skid marks, off-track slowdown, a field that stays close

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome — no network requests, no build step.

```sh
cd game && python3 -m http.server 8000
```

## Files

- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` — the playable game (ES modules, no libraries)
- `game/src/config.js` — constants, palette, car specs
- `game/src/track.js` — the coastal loop (Catmull-Rom), racing line, nitro pads
- `game/src/physics.js` — car physics, honest lap counting, places
- `game/src/ai.js` — the rival drivers + autopilot
- `game/src/render.js` — canvas drawing: coast, track, cars, HUD, minimap
- `game/src/world.js` — the world and the fixed-step race loop
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot, input, screens
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT
