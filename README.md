# TIDEBREAKER

TIDEBREAKER is a 16-bit style jet-boat racing game for the browser. The camera sits behind the boat. The game draws the canal with 2D pixel art and a pseudo-3D projection.

The game has one canal track with three visual zones. The current visual pilot uses overgrown temple ruins: Temple Landing, Sunken Causeway, and High Temple. Temple Landing has the full landmark pass. The other two zones use ruin filler pieces until their art pass.

The player races a ghost rival named `VECTORUNIT_RALF` with a target time of `1:41.86`. Gold gate rings give a speed boost. A missed gate adds `+1.00s`. Red barrels slow the boat. The game fills the browser window with a responsive pixel canvas.

The current depth pass adds a visual crest with camera pitch and roll. All of Temple Landing has tall banks on both sides. A `14 m` cliff rises above the eye line on the right near the start. `10.5 m` cliff abutments hold both ends of the broken bridge. The pass also adds a raised left-bank terrace, one projected temple, a right-bank staircase, a drain outlet with a cascade, a world-space wake trail, a boat shadow, and wall and pier reflections. Scenery cards on the banks sit at the local terrain height. Bank filler cards run every `~13 m` on alternating sides, including terrace tops and cliff tops. Stone and cliff faces use clean flat blocks, fern tufts, and ragged vine curtains. Water glints and reflections use broad shapes with no single-pixel speckle.

The Hydro Thunder-style scenery pass reworks Temple Landing. The camera has a narrower field of view and a lower eye height. The canal runs through a tight canyon with high cliffs, carved wall props, hanging vines, and waterfalls. Overhead set pieces include a gateway arch, the bridge, two aqueduct arches, and a giant guardian gate. A covered rock gallery from `s = 1270` to `1410` has stone rib frames, a curved roof, open skylights, hanging roots, and a waterfall inside. Layered props fill the banks: wall reliefs and niches on cliff faces, ferns and canopy boughs on the rim, and rock spires and broken columns at the waterline. Large canopy boughs sweep over the boat at set points. The track line, physics, gates, barrels, and ghost time do not change.

Play the live game at [kwamedelafox.github.io/tidebreaker](https://kwamedelafox.github.io/tidebreaker/).

## Run the Game

```sh
cd tidebreaker
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in Chrome.

Other commands:

```sh
npm test        # run the Vitest suite
npm run build   # type-check and build for production
npm run preview # serve the production build
```

## Deploy

The game is hosted on GitHub Pages from the `main` branch. The workflow at `.github/workflows/deploy-pages.yml` runs the tests, builds the game, and publishes the `dist` folder on each push to `main`.

```sh
git push origin main
```

The live URL is `https://kwamedelafox.github.io/tidebreaker/`. The Vite `base` is `./`, so the built assets work at the repository subpath and at the local server root.

GitHub Pages requires a public repository on the GitHub Free plan. A private repository stops the Pages site until the repository becomes public again or the account upgrades to GitHub Pro.

## Controls

| Key | Action |
| --- | --- |
| `W` or `Up` | Throttle |
| `S` or `Down` | Brake |
| `A` / `D` or `Left` / `Right` | Steer |
| `Enter` or `Space` | Start a race or retry |
| `P` or `Esc` | Pause or resume |
| `R` | Restart the race |
| `M` | Mute or unmute audio |

## Gameplay

- The race lasts about 100 seconds. The canal has three zones: Temple Landing, Sunken Causeway, and High Temple.
- Ten gold gates cross the canal. A clean pass gives a speed boost for up to 2 seconds. A missed gate adds 1 second to your time.
- Twelve barrels sit in three clusters. A hit costs 40 percent of current speed and shakes the screen.
- The banks are soft walls. Contact slows the boat and moves it back toward the center.
- The ghost boat follows a fixed racing line and never collides. The HUD shows your live time gap to the ghost.
- The result screen compares your time with `1:41.86`. The best time stays in `localStorage`.

## Technical Notes

- Stack: Vite, TypeScript, and Canvas 2D. The app has no runtime dependencies.
- Canvas: the game fills the browser window. The base logical canvas is 640×360. The renderer scales by whole device-pixel factors and adds logical rows or columns on wider or taller windows. Pixels stay square and equal in size.
- Simulation: 60 fixed updates per second. Rendering uses `requestAnimationFrame`.
- Graphics: all sprites, ruins, scene cards, backdrops, water, gates, HUD icons, and effects use original pixel data and drawing functions in `src/art/` and `src/render/`. The reference screenshots are visual guides only. The ruins look uses a pixel-art stamp kit, scene cards, a layered parallax backdrop, curved shorelines, and shoreline detail pieces.
- Depth pilot: `src/render/depth.ts` handles elevation, camera pitch, roll, and crest visibility. `src/render/terrain.ts`, `architecture.ts`, `spans.ts`, `gallery.ts`, `waterfall.ts`, and `terrainTex.ts` draw projected stone geometry and water features. `src/render/sceneryBeats.ts` holds the set piece and prop data. `src/render/wake.ts` draws the wake trail from track samples.
- Audio: all engine, water, effect, and music sounds use the Web Audio API in `src/audio/audio.ts`. No audio files are used.
- Tests: 45 Vitest tests cover timing, gates, barrels, banks, boosts, ghost pace, race results, best-time storage, game phases, scenery layout, elevation bounds, camera limits, crest occlusion, cliff beats, bridge abutments, wall pinching, bank terrain slices, overhead span clearance, gallery clearance, layered props, and waterfalls.

### Project Layout

```text
src/
  main.ts              Game loop, phase flow, events, debug hook
  core/                Fixed-step loop, keyboard input, storage
  game/                Track, physics, race rules, ghost pacer, phase machine
  art/                 Palette, pixel helpers, ruins kit, scene cards, sprites, backdrop
  render/              Viewport, depth, projection, water, scenery, plan, beats, terrain, architecture, spans, gallery, waterfall, wake, objects, boat, effects, HUD, font
  audio/               Web Audio engine, effects, and music loop
  dev/artBoard.ts      Development-only art preview board
tests/
  race.test.ts         Game logic and pace tests
  scenery.test.ts      Scenery placement and landmark tests
  depth.test.ts        Elevation, camera, crest, bank, set piece, and geometry tests
```

### Development Hook

The dev server exposes `window.__game` for browser checks. Production builds do not include it.

```js
__game.start()
__game.skipCountdown()
__game.jumpTo(2400, 32)
__game.setSpeed(150, true)
__game.setDepth(false)   # compare with the flat baseline
__game.finish(true)
__game.pause()
__game.resume()
__game.snapshot()
__game.freeze(true)
__game.setProfiling(true)
__game.profile()
__game.tick(1)          # advance update and render without animation frames
__game.snapshot()
```

Open `http://127.0.0.1:5173/?depth=0` on the dev server to start with the flat baseline for comparison. Production builds ignore this flag.

### Art Preview

Open `http://127.0.0.1:5173/?art=1` on the dev server. Use the Left and Right arrow keys to move through the ruin scene cards. Each page shows the card at 1× size and a 2× detail crop. Production builds do not include this view.

## Out of Scope for the MVP

The MVP excludes AI rival physics, online leaderboards, extra tracks, extra boats, a free 3D camera, gamepad support, touch controls, mobile portrait layout, a track editor, and localization.
