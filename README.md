# Ember Kart GP

An original top-down 2D kart racer that plays offline in a desktop browser
from its own static files. Eight karts on the grid (you start 8th), three
laps of the Ember Circuit, a dirt shortcut, drift with mini-turbo, and item
boxes with mushrooms, shells, bananas and stars. All art is drawn on canvas
and all sounds are synthesized with WebAudio — no external assets.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

- **Arrows / WASD** — drive · **Shift** — drift (release for mini-turbo)
- **Space / E** — use held item · **R** — restart · **M** — mute
- **Enter** — start / race again

## Layout

- `game/index.html` — the page; `game/game.css` — page chrome
- `game/src/` — one job per file: `config`, `track`, `kart`, `physics`,
  `items`, `ai`, `input`, `audio`, `render`, `scenery` (v2: trackside
  dressing), `hud`, `race`, `shots`, `main`
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  `dossier.json`); `serve.ts` — local static server
- `screenshots/` — four real renders of the game (see `game/src/shots.js`
  for how each staged scene is set up and then driven by real physics)

## v2 (23 Dec 2026)

- Camera zooms in 1.3× so karts read big and frames stay dense.
- Trackside scenery: trees, bushes, flowers, grass tufts, pennant flags,
  tyre stacks at the hard corners, and a grandstand with a waving crowd
  beside the start straight — all placed from a fixed seed, clear of the
  road.
- Game feel: bigger drift smoke, speed lines at high speed, camera shake
  while boosting.
- Shots 2 and 3 re-staged with the pack spread out (v1 shot 2 was a
  pile-up; v1 shot 3 had the player alone on an empty dirt strip).

## License

MIT — see `LICENSE`.
