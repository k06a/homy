# Homy: architecture, where a new system goes, how it is tested

The short version: **the world is a pure function of the seed; everything else is a small, separate rule set that plugs into a
few shared hooks; every feature ships its own test and its own screenshot script; a PR merges only when the whole suite is green.**

## 1. The shape of the code

The game is one file, `index.html`, built by `build/build.mjs` from:

| What | Where | Notes |
|---|---|---|
| Game code | `src/game/NN_name.js` | Concatenated in file-name order into one strict-mode scope. The number is the layer: a file may use what lower numbers define at load time, anything at run time. |
| Page and styles | `src/index.html`, `src/style.css` | |
| Catalog items | `build/items/*.mjs` via `build/dsl.mjs` | Descriptions, not voxels: models are generated at startup (`60_lib.js`). An item's `meta` carries the hooks of other systems (`sit` points, `aq` water life, `rs` resizable, `draw` parts, …). |
| Languages | `i18n/<id>.json`, `build/lang.mjs` | `ru` and `en` live in the code as `tr('ru', 'en')`; the build fails when a language lacks a key. See memory note *homy-i18n*. |
| Rust/WASM twins | `wasm/` (`core`, `flow`, `fall`, `light`, `unpack`) | Hot kernels with a JS twin each; carried as base64 (`CORE_B64`, …). A test compares each kernel with its twin (`boomw`, `meshw`, `lava`). |
| Release notes | `build/notes.mjs` | ru + en, with emoji, one entry per build. |

The layers of `src/game`, bottom up:

| Range | Layer | Examples |
|---|---|---|
| `00–10` | Utilities, materials, packs, Rust core, the voxel mesher | `00_util` (also runs in workers), `09_core`, `10_vox` |
| `15–25` | Sound, music, renderer, sky, sea, weather | `20_gl`, `21_sun`, `23_sea`, `25_wx` |
| `30–39` | **The world generator**: blocks, terrain, land streaming, flora, settlements, roads, bridges, tunnels, rail, architecture, cultures, town plans, airports, squares | `31_terrain`, `32_land` (LodPool workers), `34_settle`, `35_roads`, `36_arch`, `37_urban`, `38_air` |
| `40–50` | The house and its lot: house and villa plans, furniture, shops, venues, building interiors, the start-screen model | `40_house`, `41_villa`, `45_furnish`, `49_dwell` |
| `59–69` | Catalog, item models, edit history, the quality controller | `60_lib`, `62_items`, `68_hist`, `69_quality` |
| `70–71` | The player and the shared core of the living world: walking/building, the Ent store, Lock, navigation, simulation radius | `70_walk`, `71_ent`, `71_lock`, `71_nav`, `71_sim` |
| `72–79` | **Living systems**, each its own rule set: animals, water life, drivers and vehicle classes, maps, street life, saves, seed, gestures, neighbours, VR, gravity, ferry, flood, townsfolk, planes, crashes, driving, sitting, events, fire, repairs, jets, lava, police, characters, taxi, trains, volcanoes… | `73_pilot`, `74_town`, `76_life`, `77_folk`, `78_drive`, `79_*` |
| `80–83` | Catalog UI, multiplayer, voice, friends | `81_net`, `82_voice`, `83_pals` |
| `90–99` | Start screen, the main loop | `90_ui_start`, `99_main` (`window.G`: the debug handle every test uses) |

## 2. The rules every system follows

1. **The world is the seed.** Terrain, settlements, roads, houses, who lives where and what they do at a given hour are pure functions
   of the seed and the world clock. Nothing generated is stored. Never `Math.random`, `Date` or the frame's `dt` in generation or in
   rules that must agree across devices.
2. **Hierarchical generation.** Coarse levels first (regions, road net, settlements), finer levels refine them, so the same world can be
   drawn far (big map, ray-traced horizon) and near. A new generator layer reads only coarser layers.
3. **Compact rule sets, light compute.** A life is a combination of separate rule sets per aspect. Systems never read each other's
   internals; they meet at the shared hooks below.
4. **Fix the generator, not the symptom.** A wrong house, road or car is fixed where it is made, never patched afterwards.

## 3. Where a new system plugs in

| You add… | Plug into | How |
|---|---|---|
| Anything that changes what the generator makes | **GENV versioning** (`src/game/75_seed.js`) | Old worlds must look the same forever. Put the new rule behind a bump: `GENV.gw` (world), `gh` (house), `gl` (lot); write the history line above `GENV`; name the version as a constant next to its rule (`const HOME_GW = 32`) and gate the code on the world's own version (`Terr.gw >= HOME_GW`, which comes from the world's seed, never from the current `GENV`). Then add a golden world for it: `UPDATE=1 node tools/gen.test.mjs golden`. An unintended change of an old world's look is a bug the golden test catches. |
| A new generator layer (roads, towns, landforms…) | `30–39` files, `Terr.*` / `Settle.*` / `Roads.*` hooks | Must also run in a worker (no `document`, see `00_util.js` `IN_WORKER`): `tools/gen/load.mjs` runs the generator in node without a browser, so `gen:*` tests cover it. |
| Something that moves and must survive a reload | **Ent store** (`71_ent.js`) | `Ent.reg('kind', { v, q, save(w) → rows, load(rows, v, w) })`. Store only the difference from the seed. |
| An agent that must be the same on every screen (taxi, police, builders, traffic) | **Lock** (`71_lock.js`) | `Lock.reg(k, { make, step, on, hash?, view?, gone? })`; pure functions of state, tick, event and seed; math through `Dm.*`; decisions travel as stamped events. |
| A person, animal or vehicle that walks or drives | `71_nav.js`, `73_pilot.js`, `73_vcls.js`, `78_drive.js` | One physics for every vehicle: an AI driver produces only throttle/brake/steer like the player; nobody passes through walls, houses or cars. |
| Reactions to happenings ("a neighbour sees a fire and calls the brigade") | **Evt bus** (`79_evt.js`) | `Evt.emit({ k, x, z, … })`; answer through the `Evt.on.emit` / `Evt.on.call` hooks (wrap the previous handler, as `79_mind.js` does); characters (`79_mind.js`) colour the reaction. |
| A catalog item or a new ability of items | `build/items/*.mjs`, its `meta` | Add a `meta` field and read it in your system; the catalog test and scale checks pick the item up. |
| A user-visible string | `tr('по-русски', 'in English')` | Then `node build/lang.mjs --missing`, translate all languages, `--merge`. |
| A setting | Prefer none | The owner's rule is minimalism: automatic adaptation over options. If a switch is needed, it lives in the ☰ menu tab it belongs to. |
| Debug access for tests | `window.G` in `99_main.js` | Export the module object there; tests drive the game only through `G`. |

## 4. Tests: every feature ships its own

- **Each feature adds `tools/<feature>.test.mjs`.** The runner `tools/test.mjs` discovers it by name; there is nothing to register.
  - Node tests (no browser) are preferred for generators and rules: load the code in a `vm` like `tools/gen/load.mjs` or `tools/city.mjs`.
  - Browser tests use puppeteer on the built `index.html`; import `./chrome.mjs` before puppeteer. Wait for frames or for state, never
    for fixed sleeps (cloud machines draw at ~1 fps).
  - Split a test over ~5 minutes into pieces: `// @parts VAR=a,b,c` in its first lines (one CI job per piece).
  - `// @needs A,B` for a test that needs inputs most runs don't have.
  - Pick test spots by a property (flat dry ground, an empty street), never "the 5th tree" or a generated house: the generator moves them.
- **Tests stay.** A test is never deleted, skipped or loosened to get green; a red test means a regression to fix at the root. If the
  test is wrong (it aimed at geometry the generator legitimately moved), fix the test and say so in the commit.
- **Generator safety net:** `node tools/gen.test.mjs` (determinism, workers vs main thread, houses, towns, land, roads, statistics over
  many seeds, golden hashes per layer); `tools/gen/known.mjs` lists known problems with a ceiling.
- **Every feature ships its screenshot script:** `tools/shots/<build>.mjs` (format in `tools/shots/lib.mjs`). The `release` workflow
  takes the pictures after the merge, attaches them to the GitHub release `v<build>` and comments on the PR. Screenshots never go into git.

Running locally: `node tools/test.mjs` (all), `node tools/test.mjs boom hud:map` (some), `--list`, `-j N`, `--shard i/n`.

## 5. The merge gate

`.github/workflows/tests.yml` runs on every PR and every push to main:

1. **bundle**: rebuilds `index.html` with the committed build number and stamp and fails if it differs from the committed file (Pages
   serves the committed file, so it must be exactly the build of the sources), and fails on conflict markers.
2. **test**: builds `index.html` from the sources, then all tests in 12 shares side by side, balanced by the CI times in
   `tools/test-times.json` (browser jobs one after another, node jobs on the other cores). About 13 minutes.
3. **tests ok**: the one check that sums it up. **A PR merges only when "tests ok" is green.**

Threads merge their own PRs (project rule), through the gate:

```
node tools/merge.mjs <pr> --wait
```

It waits for "tests ok" on the PR's head and merges that head. A race for the build number (merge main, renumber, rebuild) does not
need a second 13-minute run: when an earlier head of the PR passed every test and the PR's own changes, apart from the release files
(`index.html`, `version.json`, `build/notes.mjs`, `tools/shots/`), are the same now, the workflow counts that run and only re-checks the
bundle (about 2 minutes). Open the PR as soon as the work is ready for tests, so the run starts early.

The hard lock is a ruleset on `main` (Settings → Rules → Rulesets) that requires the status check "tests ok"; without it the gate is
`tools/merge.mjs` and this rule.

To check a fix quickly on a branch without a PR: Actions → tests → Run workflow, with `tests` = the names (each gets a runner of its own):
`gh api -X POST repos/k06a/homy/actions/workflows/tests.yml/dispatches -f ref=<branch> -f "inputs[tests]=taxi boom"`.

After a test's time changes a lot, refresh its entry in `tools/test-times.json` (the CI log prints each job's time) so the shares stay even.

## 6. Release flow (unchanged)

Rebase on main → bump `BUILD_N` → add the note in `build/notes.mjs` and `tools/shots/<build>.mjs` → `BUILD_N=<n> node build/build.mjs`
→ commit `index.html` and `version.json` → push → `node tools/merge.mjs <pr> --wait`. Pages deploys main; the `release` workflow makes the
release and the screenshots.
