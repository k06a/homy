# Architecture rules

General rules that come out of Anton's remarks and measurements. Each names the system it governs and the test that enforces it.

## Light

- **No light in view is dropped for a lack of room; the cost per pixel follows the lights that reach it.** Moving lights (head lights,
  brake lamps, beacons, torches, landing lights: `src/game/57_beam.js`) are binned on a grid of ground tiles around the eye
  (`Beam.tiles`), and a pixel loops only over the lights of its own tile (`vlight()` in `FS_MAIN`, `src/game/20_gl.js`). A fixed short list
  of the "best N" lights makes lights pop in and out as soon as a scene has more of them than the list holds. Test: `tools/tiles.test.mjs`.
- **Still lights that must not shine through walls stay in the light volume** (`src/game/35_light.js`): its flood fill is what stops lamp
  light at a wall. Tiles have no occlusion, so they are for moving lights only (which light only open-sky faces when they stand under the sky).
- **Move work to the GPU only where the frame spends it.** Measured on 2026-12-02 (M5 Max, `?lbench`, `src/game/99_zbench.js`): particles,
  waves (already in a shader) and clouds cost < 0.2 ms of a ~24 ms CPU frame, so WebGPU compute cannot win there; WebGL2 and WebGPU share
  no resources, so a WebGPU result reaches a WebGL texture only through the CPU. Measure before porting (`?lbench`, a GPU timer per frame,
  the two ways by turns).

## Robustness

- **A cached count or flag is reset in the same place as the thing it counts.** `pl.vn` (posed units of another player's vehicle) is
  derived from `pl.vu` in `Net.tick`; `Net.rideIn` dropped `pl.vu` but kept `pl.vn`, and every reader of `pl.vn ? pl.vu[i]` threw until
  the next tick (build 392 freeze). Whoever clears the source clears what is derived from it. Test: `tools/netride.test.mjs` (random
  join/ride/tick sequences keep `!pl.vn || pl.vu.length >= pl.vn`).
- **No loop dies from one system's error.** `frame()` (`src/game/99_main.js`) asks for its next frame in `finally`; `Bg.step` runs its
  parts (`Bg.parts`: world, own body, animations, network) each in its own `try`, so a throwing world never stops the network step that
  heals the shared state. An error is logged once a second per message (`errOnce`), not once per frame. Test: `tools/netride.test.mjs` parts 2 and 3.
