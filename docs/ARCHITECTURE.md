# Homy: architecture, where a new system goes, how it is tested

The short version: **the world is a pure function of the seed; everything else is a small, separate rule set that plugs into a
few shared hooks; every feature ships its own test and its own screenshot script; a PR lands through the merge queue, tested as main will be.**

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
| `70–71` | The player and the shared core of the living world: walking/building, the Ent store, Lock, the ground, navigation, simulation radius | `70_walk`, `71_ent`, `71_lock`, `71_ground`, `71_nav`, `71_sim` |
| `72–79` | **Living systems**, each its own rule set: animals, water life, drivers and vehicle classes, maps, street life, saves, seed, gestures, neighbours, VR, gravity, ferry, flood, townsfolk, planes, crashes, driving, sitting, events, fire, repairs, jets, lava, police, characters, taxi, trains, volcanoes… | `73_pilot`, `74_town`, `76_life`, `77_folk`, `78_drive`, `79_*` |
| `80–83` | Catalog UI, multiplayer, voice, friends | `81_net`, `82_voice`, `83_pals` |
| `90–99` | Start screen, the main loop | `90_ui_start`, `99_main` (`window.G`: the debug handle every test uses) |

### The cost of reading: a contract or one member, never a whole file

Code is read far more often than it is written, and every reader pays for what it has to read before it may change one thing. At
build 533 the 50 latest pull requests that touched `src/game` changed 221 lines each (the median) in 6 files whose whole text is
336 KB; the members those lines sit in are 61 KB. So the unit of reading is the member, and the way to it is the map:

| Ask | Get |
|---|---|
| `node tools/api.mjs` | every file in one line: its size and what it declares |
| `node tools/api.mjs Town` | the contract of `Town`: the head of its file, each member with its lines and the comment over it, who uses it |
| `node tools/api.mjs Town.board` | the text of that one member |
| `node tools/api.mjs --rules taxi` | the sections of this document that name a word, with their lines |
| `node tools/api.mjs --cost` | the figures above, from the history, as they are now |

The map is made from the sources each time (the way of aider's repository map: names and signatures within a small budget), so it
is never stale and nothing of it is kept in git.

RULES:

- **Before a file is opened, the map is asked.** A change starts from `node tools/api.mjs Name`, then the members it needs by
  `Name.member` (or by their lines). A file is read whole only when the change is to the whole file.
- **The interface of a module is much smaller than what it hides** (Ousterhout, *A Philosophy of Software Design*: deep modules).
  Another file calls a few members that say what they give; it does not write into the fields of a module's objects and does not
  repeat what the module knows. A member that only passes its arguments on is not a member worth having.
- **What a reader cannot get from the code stands in a comment, once, where the map shows it**: the head of a file says what the
  module is and what it keeps true for everyone else (not its history: that is in git and the release notes); the comment over a
  member says what it gives, in what units, and what it must not be asked. A member another file calls has such a comment.
- **The layout the map reads is the layout of the code**: a declaration starts at column 0 (`const`, `let`, `var`, `class`,
  `function`), a member two spaces in, each on a line of its own with its comment over it.
- **A unit that must be read whole stays small.** No new file over 100 KB, no new member over 16 KB, no new line over 400
  characters: a part with a contract of its own goes into a file of its own, a long member is cut into named steps, each of which
  reads without the others. The ones there are (10 files, 12 members, 192 lines at build 533) are a debt that only goes down.
- **Instructions for whoever writes the code are short and say only what the code does not** (Gloaguen et al. 2026, *Evaluating
  AGENTS.md*: files that retell the repository made the work about 20% dearer and no better; only rules that cannot be seen in
  the code paid for themselves). `CLAUDE.md` is such a file: how to find a thing and how a change lands, nothing else. A rule of a
  system lives in its section here and is read by its lines.

`tools/read.test.mjs` holds it: the map reads a made-up file as it should, every file of the game has a head, every member the map
names lies inside its declaration, this document is cut into sections a word finds, and three numbers of
`tools/rules/ratchet.json` may only go down: `read.files`, `read.units`, `read.lines`.

- **What every thread reads first is one small page.** `docs/BRIEF.md` (under 8 KB) holds the rules of the work, how to run
  things and the checklist of a pull request, and points at the sections here instead of repeating them; `CLAUDE.md` sends
  every session to it. A rule that changes is changed here and there in the same PR. `tools/brief.test.mjs`: its size, and
  that every section and file it names exists.

## 2. The rules every system follows

1. **The world is the seed.** Terrain, settlements, roads, houses, who lives where and what they do at a given hour are pure functions
   of the seed and the world clock. Nothing generated is stored. Never `Math.random`, `Date` or the frame's `dt` in generation or in
   rules that must agree across devices.
2. **Hierarchical generation.** Coarse levels first (regions, road net, settlements), finer levels refine them, so the same world can be
   drawn far (big map, ray-traced horizon) and near. A new generator layer reads only coarser layers. The target design (levels, declared padding, keys,
   shared records, migration) is in `docs/WORLDGEN.md`.
3. **Compact rule sets, light compute.** A life is a combination of separate rule sets per aspect. Systems never read each other's
   internals; they meet at the shared hooks below.
4. **Fix the generator, not the symptom.** A wrong house, road or car is fixed where it is made, never patched afterwards.
5. **One name, one member.** No object literal of the game names a member twice: JavaScript keeps the last without a word, and a new
   helper that shares a name with an old one replaces it far from where it was written (`Fix.make`, `Fix.pack`; it also hid a VR head
   pitch number under the hands' palm table `VR.lp`). Test: `tools/dupkeys.test.mjs` (every object literal in `src/game`).
   The same holds for a class: a second method of a name replaces the first, and a field the class assigns (`this.name = ...`) hides
   a method of its name on every object (in the land class a camera setter `look` took the place of the column lookup `look`, and a
   method `held` could not be called beside the set `held`; nothing fails at load). Test: `tools/members.test.mjs` (every class in
   `src/game`: no method twice, none hidden by a field).
6. **Three layers, three dice.** The house, the lot and the world around each draw from their own seed. A thing of one layer that another
   layer may push aside is placed on sites drawn from its own seed alone, taken in order, and a site another layer covers is skipped, never
   searched again by the other layer's shape: so the big trees of a lot stand on Poisson-disk sites from the lot seed (`40_house.js`
   `LOTTREE_GL`, gl 9), and another house keeps most of them where they were (`tools/layers.test.mjs`: at least 70%, measured 190 of 240).

## 3. Where a new system plugs in

| You add… | Plug into | How |
|---|---|---|
| Anything that changes what the generator makes | **GENV versioning** (`src/game/75_seed.js`) | Old worlds must look the same forever. Put the new rule behind a bump: `GENV.gw` (world), `gh` (house), `gl` (lot); write the history line above `GENV`; name the version as a constant next to its rule (`const HOME_GW = 63`) and gate the code on the world's own version (`Terr.gw >= HOME_GW`, which comes from the world's seed, never from the current `GENV`). Then add a golden world for it: `UPDATE=1 node tools/gen.test.mjs golden`. An unintended change of an old world's look is a bug the golden test catches. Gates are temporary: see **Generator version floor** below. |
| A new generator layer (roads, towns, landforms…) | `30–39` files, `Terr.*` / `Settle.*` / `Roads.*` hooks | Must also run in a worker (no `document`, see `00_util.js` `IN_WORKER`): `tools/gen/load.mjs` runs the generator in node without a browser, so `gen:*` tests cover it. |
| Something that moves and must survive a reload | **Ent store** (`71_ent.js`) | `Ent.reg('kind', { v, q, save(w) → rows, load(rows, v, w) })`. Store only the difference from the seed. |
| An agent that must be the same on every screen (taxi, police, builders, traffic) | **Lock** (`71_lock.js`) | `Lock.reg(k, { make, step, on, hash?, view?, gone? })`; pure functions of state, tick, event and seed; math through `Dm.*`; decisions travel as stamped events. |
| A person, animal or vehicle that walks or drives | `71_nav.js`, `73_pilot.js`, `73_vcls.js`, `78_drive.js` | One physics for every vehicle: an AI driver produces only throttle/brake/steer like the player; nobody passes through walls, houses or cars. |
| Reactions to happenings ("a neighbour sees a fire and calls the brigade") | **Evt bus** (`79_evt.js`) | `Evt.emit({ k, x, z, … })`; answer through the `Evt.on.emit` / `Evt.on.call` hooks (wrap the previous handler, as `79_mind.js` does); characters (`79_mind.js`) colour the reaction. |
| A catalog item or a new ability of items | `build/items/*.mjs`, its `meta` | Add a `meta` field and read it in your system; the catalog test and scale checks pick the item up. |
| A user-visible string | `tr('по-русски', 'in English')` | Then `node build/lang.mjs --missing`, translate all languages, `--merge`. |
| A kind of thing the player can come across (an animal, a vehicle, an artifact, a landform, a venue) | **The book of finds** (`79_finds.js`) | Nothing to write for an item of the catalog: it is in the book under its shelf and is found when seen. A place joins when the hint line can name it (`Walk.where`) and its table of names is listed in `FINDS_PLACES`. See **Finds** below. |
| A setting | Prefer none | The owner's rule is minimalism: automatic adaptation over options. If a switch is needed, it lives in the ☰ menu tab it belongs to. |
| Debug access for tests | `window.G` in `99_main.js` | Export the module object there; tests drive the game only through `G`. |

## 4. Tests: every feature ships its own

- **Each feature adds `tools/<feature>.test.mjs`.** The runner `tools/test.mjs` discovers it by name; there is nothing to register.
  - Node tests (no browser) are preferred for generators and rules: load the code in a `vm` like `tools/gen/load.mjs` or `tools/city.mjs`.
  - A node test that loads game files by a list of its own keeps a copy of what those files need, and the copy rots without a word
    (build 485: `10_vox.js` began to read a constant of `09_core.js`, and four tests that listed the one without the other threw
    before their first check, on main, unseen). `tools/srclist.test.mjs` reads every such list in `tools/` and fails when a listed
    file needs at load time a name that no listed file declares and the test does not stand in for.
  - Browser tests use puppeteer on the built `index.html`; import `./chrome.mjs` before puppeteer. Wait for frames or for state, never
    for fixed sleeps (cloud machines draw at ~1 fps).
  - A test that compares two devices compares what the design keeps the same on both, never what each device decides from its own
    view (how far it has loaded, the quality it draws at, what it has made so far). Build 516: `tools/net.test.mjs` counted all the
    things of the owner's and the guest's world; the furniture of a neighbour's lot is not sent, each device puts it from the seed
    once its own loading has brought that lot whole (`Land.populate`), so on a run where the owner's land came sooner the owner had
    174 things more and the test was red without a defect. It counts the things outside the lots a device furnished itself.
  - Split a test over ~5 minutes into pieces: `// @parts VAR=a,b,c` in its first lines (one CI job per piece).
  - `// @needs A,B` for a test that needs inputs most runs don't have.
  - Pick test spots by a property (flat dry ground, an empty street), never "the 5th tree" or a generated house: the generator moves them.
  - The property is the one the check needs, all of it. A scene that asks for "the nearest road into a planned town" has not asked for
    traffic, and three tests of main went red with the worlds of `SIZE_GW` (build 517) without a defect: towns became fewer, the
    nearest road into one was now a dirt track from a village (one car in five minutes at its busiest hour, `Town.rdPeak`), and a
    minute of watching it showed no car to check. `tools/roadin.test.mjs` and `tools/rdfar.test.mjs` take the nearest road *with
    lanes*, at its peak hour; the check of `rdfar` that needs roads whose heights are a worker's runs where the page has profiled
    none. A check that found nothing to check fails as "nothing to check", never passes: that line is what told the two apart.
  - A band on the generator's statistics is the design written as numbers, so it moves with the design and only with it: the shares
    of villages, towns and cities in `tools/gen/stats.mjs` are those of the central places (`SIZE_GW`: at least half villages and
    hamlets, 8 to 35 % towns, 3 to 12 % cities, each smaller kind the more numerous), not "a tenth of each" as when every cell
    rolled its kind alike. What a change of design must not lose is measured apart: `tools/sizes.test.mjs` 8 holds that 95 in 100
    towns and cities with roads have a road with lanes (178 of 184; the traffic into towns did not thin out).
- **Tests stay.** A test is never deleted, skipped or loosened to get green; a red test means a regression to fix at the root. If the
  test is wrong (it aimed at geometry the generator legitimately moved), fix the test and say so in the commit.
- **Generator safety net:** `node tools/gen.test.mjs` (determinism, workers vs main thread, houses, towns, land, roads, statistics over
  many seeds, golden hashes per layer); `tools/gen/known.mjs` lists known problems with a ceiling.
  The golden hashes of the far tiles hold every byte a mesher writes, the wind byte and the matter too: a change of a mesher or of what
  is soft runs `golden` as well, though no land changes. New hashes are written only after the bytes of all golden worlds were compared
  with the build before and differ nowhere but in the byte that was meant (build 790: the wind byte alone, 197 tiles).
- **Ratchets for old debts.** A test that came in red holds its known faults in a ceiling file that may only go down
  (`tools/gen/known.mjs`; `tools/drive.known.json` for bridges and interchanges: one ceiling on runs with faults plus the kinds of
  fault seen): a new kind of fault or more faults fails, fewer asks for `UPDATE=1`, which lowers the ceilings and never raises one.
  Raising a ceiling is loosening the test.
- **Every feature ships its screenshot script:** `tools/shots/<build>.mjs` (format in `tools/shots/lib.mjs`). The `release` workflow
  takes the pictures after the merge, attaches them to the GitHub release `v<build>` and comments on the PR. Screenshots never go into git.

Running locally: `node tools/test.mjs` (all), `node tools/test.mjs boom hud:map` (some), `--list`, `-j N`, `--shard i/n`.

## 5. The merge queue

**A PR lands on main only through the merge queue.** A thread does one thing:

```
node tools/merge.mjs <pr> --wait
```

That puts the label `queue` on the PR. The queue (`tools/queue.mjs`, `.github/workflows/queue.yml`, one run at a time) then works in
trains until nobody waits:

1. **The train**: main's tip, then each waiting PR in the order it was queued (six at most), merged on top of the one before. The files
   that only say "which build is this" are made anew instead of merged: the PR's new release notes get the next free number, its
   screenshot list is renamed to that number, `index.html` and `version.json` are rebuilt. Lists every PR adds a line to are merged by
   meaning: flat JSON by key (the language packs, `tools/test-times.json`), the ratchets of `tools/rules/ratchet.json` by key and the
   lower number, the `EXPOSE` list of `tools/gen/load.mjs` by name, the `window.G` line of `99_main.js` by name, docs keeping both
   sides. Any other conflict is a real one: the PR leaves the queue with the files named.
2. **The tests**: every test (`tests.yml`: bundle check, 18 shares, about 25 minutes) on the tip of the train, which is exactly the
   state main will have. Failed jobs run once more; a test that passes the second time is written down as flaky.
   Every run of the shares does the same by itself (`RETRY=1`, tools/test.mjs). **What is red on main is not tried twice** (`tools/red.mjs`:
   the `red` list of `state.json` on the branch `queue-data`): its answer is known, and one such test, waiting a quarter of an hour each
   time, took a share past its limit of 70 minutes, where the log names no test and the round is lost. A run in which nothing else failed
   is not run again either. A test that is known to fail waits in `tools/skip.json`
   with the day and the reason: the shares leave it out, the summary of the run lists it, and the list only gets shorter
   (`tools/skip.test.mjs`). A bar in milliseconds is measured on a free machine; on a runner, where tests share the cores, it only
   catches a growth of several times. The bundle check compares what is in the page (`build/same.mjs`), not its bytes: zlib packs one
   text into other bytes on another processor.
   A clone without Git LFS has pointers in place of pictures: the build stops there (`git lfs pull --include "assets/icon-32.png"`).
3. **Green**: main moves to the tip, every PR of the train shows as merged, Pages deploys and the release screenshots start. The queue
   writes on each PR which build it became.
   **Red**: the failing tests are run on each step of the train; the first PR that turns them red leaves the queue with their names,
   the others go round again.
   **A failure without a name blames nobody.** A PR leaves the queue only for tests its share of the run names. A log GitHub has not
   stored yet (it answers with an XML error) is asked for again, and a share cut off at its time limit names no test: with one PR in
   the train the round ends for a person to look (`logFailed`, `tools/queue.test.mjs` part "logs").

So a thread **never merges main to get a build number, never renumbers, never waits for a run of its branch, and never merges with the
API itself**. Write the notes under the number that is next when you write them, name the screenshot list after it, and queue the PR:
the queue gives the real number (two PRs that both say "468" land as 468 and 469). `index.html` and `version.json` need not be
committed in a PR at all. Before queueing, `node tools/queue.mjs try <pr>` tells here, without pushing anything, whether the PR
combines with main and as which build.

When the queue puts a PR out, its comment says why:
- *conflicts with main in …*: merge main into the branch, settle those files (generator versions and golden hashes are the usual
  ones: two PRs that both bump `GENV.gw`), queue again;
- *a check of the whole source fails*: two PRs merged as text and not as meaning, usually a name one of them took away and the
  other still uses (build 481: the version floor dropped a constant the estates still read, and every town with an estate froze).
  Every combine runs `tools/undef.test.mjs`, `tools/members.test.mjs`, `tools/genv.test.mjs`, `tools/dupkeys.test.mjs`, `tools/quotes.test.mjs`, `tools/srclist.test.mjs`, `tools/vmfast.test.mjs` and `tools/swallow.test.mjs` (seconds), before any test run and
  also when PRs are put together by hand without CI; a check already red on the tip blames nobody;
- *these tests go red*: run them locally with main merged in, fix the cause, queue again;
- *changes workflow files*: the queue's token may not push those. Start the tests on the branch by hand (below, with no `tests`) and
  merge with `node tools/merge.mjs <pr> --direct --wait` once "tests ok" is green on the head.

**What blocks a train is a test that is green on main.** What is already red on main is kept in `state.json` on the branch
`queue-data` (`node tools/queue.mjs state` prints it with the last trains). A landing can only shrink that list: it becomes what failed
in the train that landed, so a test that was fixed is guarded from then on. The list is bugs with owners, never a licence: nobody adds
to it by hand, and a test on it is fixed at the root like any other.

A push to a PR starts no tests: the branch is not what lands, and a run per push of every open PR took all the runners (trains, Pages
and release screenshots waited an hour behind them on 2026-12-02). To check a branch on CI, start the tests by hand, only the ones you
name, each on a runner of its own:
`gh api -X POST repos/k06a/homy/actions/workflows/tests.yml/dispatches -f ref=<branch> -f "inputs[tests]=taxi boom"` (no `tests`: all).
**The tests, the critics and the perf comparison start by hand alone** (Actions → Run workflow), when somebody will read the result:
`tests.yml`, `critics.yml` and `perf.yml` have `workflow_dispatch` and no schedule, no push and no pull request
(`tools/noclock.test.mjs`). The whole set runs locally before a landing (`node tools/test.mjs`, in parts side by side), and so does the
perf comparison of a change that may cost frames (`node tools/perf.mjs <main.html> <new.html>`; on a runner: `perf.yml` with the number of
the PR in `pr`). A run after the landing comes too late to stop anything, a nightly run of a red main spent nine machine-hours to repeat
a known answer, and each red one is a mail. Pages and the release start by a push as before.

GitHub's own merge queue is not offered for a repository of a personal account, which is why this one is ours. The hard lock, if
wanted, is a ruleset on `main` that lets only the workflow push.

After a test's time changes a lot, refresh its entry in `tools/test-times.json` (the CI log prints each job's time) so the shares stay even.

## 6. Release flow

Work on the branch → the note in `build/notes.mjs` under the next number as you see it, the screenshots in `tools/shots/<that number>.mjs`
→ build and test locally (`BUILD_N=<n> node build/build.mjs`, the tests of what you touched) → push, open the PR →
`node tools/merge.mjs <pr> --wait`. The queue lands it under its real build number, Pages deploys main, and the `release` workflow makes
the release and the screenshots of that number and comments them on the PR.

Nothing in the repository or on GitHub quotes Anton without his consent (his rule, 2026-12-02): docs, comments, tests, PR and release
texts say what he asked for in their own words, with the date, never his message in quotation marks, in any language and translated
ones included. A log line or an error message he sent is not his words and may be quoted. `tools/quotes.test.mjs` finds quoted text
after his name and fails.

## 7. Architecture rules by system

General rules that come out of Anton's remarks and measurements. Each names the system it governs and the test that enforces it.

### Everything that moves

- **One body, one physics, one agent; a special job is a task, never a way round the rules.** Every vehicle, animal and person in the world
  goes through the same pipeline: a plan (a route, a timetable, the calendar of the fields, a call), then the one agent of its body working
  the controls with the inputs the player has (`Pilot` for wheels: throttle, brake, steering), then the one physics of its body
  (`Drive.phys` for wheels). Taxis, police, repair crews, tow trucks and the machines of the fields obey everything every car obeys: no
  driving through walls (`c.ghost`), no pose set from the clock near the player, no kinematics of their own. What makes them special is
  only the task their agent carries: where to go, when, with a siren on or a fare in the back (Anton, 2026-12-02: repair crews, taxis and the police obey the common rules for vehicles and people, only their special tasks differ).
- **Far from the player a plan may be followed exactly** (`PILOT_R`, 200 cells): nobody sees it and the world is not loaded to drive on, so
  it is where its plan says; near the player it is a real vehicle that keeps to the plan through the physics. So every device agrees on it.
- **Traits, not names.** Code asks what a vehicle *is* (`Veh.has(c, 'dry')`, `'fly'`, `'solo'`, `'steed'`, `'towed'`, `'roam'`,
  `'apart'`, `'unlit'`, `Veh.body(c)`), never which one it is (`c.kind === 'plane'`). The archetypes live in `VEH` (`src/game/73_veh.js`):
  a new vehicle is one `put` line there, and every rule that asks for a trait covers it.
- **The register.** `MOVERS` (`src/game/73_veh.js`) lists every kind of mover with its body, its physics today, its agent, its task and,
  where it still takes a way round, the thread that owns the fix. `node tools/movers.test.mjs --list` prints it.
- **Where a task sends a vehicle is within what its physics takes.** Roads climb no steeper than a car can (`CLIMB_GW`); a plot is a field
  only where the machines that work it can drive (`Terr.tillable`). The fix for a vehicle that cannot
  do its job is in the generator of the place, never a bypass in the vehicle.
- Tests: `tools/movers.test.mjs` (no browser) fails when a vehicle has no archetype, when a trait answers differently from the name lists
  it replaced, when a file puts a mover into the world and no row names it, when a row with a task has an agent of its own, and when the
  ratchet in `tools/rules/ratchet.json` goes up (`movers.debt`: movers off their body's physics or agent; `movers.namechecks`: checks by
  vehicle name in the code). Both numbers may only go down: lower them in the same PR.

### One concept, one way

- **The same thing is done one way, whoever does it.** Getting into a vehicle, the height a foot or a wheel stands on, whether a body fits
  somewhere, falling, sitting, a route, a network row, damage: each has one code path that the player, a resident, a taxi passenger, the
  police and a repair crew all go through. An actor adds agency (what it wants and when), never its own copy of the thing itself. Anton
  (2026-12-02): the taxi should open the door the player gets in by, and he asked whether there are many more such inconsistencies in the game
- **Getting in and out goes through the door of the seat taken, for everybody.** `Drive.board(u, seat, 'in' | 'out', at, q)` and
  `Drive.through(B, dt, o)`: from where they stand (`Drive.beside`) to the opening of the seat's door (`Drive.doorP`), that door opens
  (`Drive.door`), then into the seat; out the same steps backwards. The player, residents at their cars (in the still seconds at both ends
  of a drive), police officers and builders all use it; what differs is only who decides when. A taxi gives the free back seat nearest
  the player, so the door that opens is the one on their side. `tools/board.test.mjs` checks the geometry, the door and the taxi seat on
  a car turned four ways, and that no file takes a person out of a vehicle without it.
- **Nobody is put into a seat in view: to the way in first, then the place.** Whoever is seen getting into a vehicle goes to its way in
  with their body, and the vehicle waits for them. The officers of the car that takes an arrested player walk to the doors of their seats
  and get in by them (`Law.backTick`), and the car sets off when they are in (`Law.dep`; whoever is not back in half a minute comes on
  board unseen, so it never waits for ever); `Law.board` seats nobody. To the way in of a big vehicle the player is led along points by
  one walk, `Walk.lead(G, pace, dt)`: up the gangway of a ship (`Ships.board`), through the hall, up the stairs and along the aisle of a
  plane to the row (`Plane.lead`), then the seat by `Drive.enter`; the height follows the leg, the eyes look ahead, and Walk moves nobody
  who is led (`Walk.leader`). A new vehicle with a way in of its own gives its points to `Walk.lead` and never walks the player itself.
  Still apart (`split.enter`): bus passengers and coaster riders appear in a seat, train passengers walk to a coach by a path of their
  own, the prisoner of a helicopter is winched up by a rule of its own, a player on another device is placed. `tools/board.test.mjs`
  walks `Walk.lead` over two ways (pace, leg, height, heading, the end) and fails on a file that leads the player without it and on
  an arrest that seats the officers; `LAW=d node tools/law.test.mjs` watches the arrest in the built game.
- **The ground is asked in one place: `Ground` (`71_ground.js`).** The height a foot, a paw or a wheel stands on is found by
  `Ground.at(x, z, y, o)` and nowhere else; no module walks down a column of blocks by itself. Who asks says what it needs as data, never
  as code: `GROUND.walk` (a floor within a step or two, or the bottom of a pit; the default), `GROUND.sink`, `GROUND.roll`, `GROUND.fly`,
  `GROUND.hover` give how far up a floor still counts, how deep the search goes and what water is (waded, fallen into, passed, stood
  on). Around it: `Ground.drop` and `Ground.top` answer in whole cells (where an animal or a nest is put), `Ground.land` is the
  generator's answer where no blocks are made yet, `Ground.under` and `Ground.road` join the two for what comes from afar (a plane, a
  police car that drives into view; with a height given, `Ground.road` counts every deck within a climb of it, whatever road is the
  road of that place: a car on a viaduct stays on it where another road passes under, `tools/taxi.deck.test.mjs`), and `Ground.cell / roof / room` are the kernel in whole cells for the searches that walk thousands
  of columns (`Nav`, the walking grid of a lot, a driver's look ahead). So a rule about the ground is written once and holds for
  everybody: the sloped top of a road ramp, no digging through a hill for the cave under it, a vehicle that is put somewhere never
  under a slab with no room. A new body that stands on something adds a row to `GROUND` at most. `tools/ground.test.mjs` checks the
  meaning on columns built by hand and asks the finders that were folded in, kept in the test as they were written, the same questions on
  60 000 random columns: a refactor of the ground may not change an answer by accident.
- **Who asks for the ground says where it is; no place is the default.** A height is found from what the asker knows of its own
  place: the height it stood at a moment ago, the ground under the car it got out of, the road of the path it follows. A finder that
  falls back on one place of the world (the home street, the home town, the level of the lot) is right there and wrong everywhere
  else, and it throws in a world that has no such place: the people of a car that drove on into another town walked at the level of
  the home street, and where the world had no street to the home the frame threw for as long as they were in sight. So
  `Town.hAt(x, z, P, y)` answers by the path `P` or by the height `y` given, and takes the home street only for an asker of the home
  street, which gives neither; `Town.afoot` hands every visitor the ground under its car and then its own last step. The same holds
  for whatever a module keeps about "the" town, "the" street or "the" road: it is the nearest one, asked for, or it is not used.
  `tools/roadin.test.mjs` part 1 walks the people of a visiting car out to their goal with a home street and without one: no throw,
  and at every step a floor at the very level of their feet.
- **On foot there is one step: `Nav.feet`, with the body as data.** Where the feet of a walker land in a column is asked of
  `Nav.feet(X, Z, y, o)` and of nothing else: the search for a way, the walking grid of a home lot, animals, herds, pets on the leash
  and the birds of a square. The body is a row of numbers (`up` and `dn`, the step it takes up and down; `hh`, its height; `wade`, the
  water it walks through), never code of its own: `Nav.MAN`, `Nav.DOG`, `Nav.LOT`, the `c.no` of a creature, the bird of a square.
  `Nav.foot(c, x, z)` is the step of one walker: the same question, plus the floor that fell away under it (down to the bottom of the
  pit, out again over ledges as high as itself until it is back at the height it fell from). So a rule about walking is written once: a
  pond deeper than a cell is no way for a fox, a resident or a pigeon alike. A new kind of walker adds a profile, not a finder.
- **What is in the way of a body is asked in one place: `Ground.hit / clear / room`.** A body in the blocks is the question of the
  ground asked upwards, so the look up a column lives next to the look down it. What the body goes through is data (`soft`: nothing,
  foliage, whatever crumbles), and furniture is in the way of everybody. `Occ` (a vehicle at a pose, a body on foot), the search for a
  way, a seat, a trailer that is dragged, a board, a repair truck and a saucer's beam all ask it. `tools/foot.test.mjs` checks the
  meaning on columns built by hand, that a wall, deep water and a low roof stop every walker alike, and asks the finders that were
  folded in, kept in the test as they were written, the same questions on 60 000 random columns: the differences are counted and each
  one is a choice written down there. `split.room` counts the loops that still look for solid cells by hand.
- **Gravity is one number, and a body comes down in one way: `GRAV` and `Drop`.** A body that lost its floor used to fall by the
  rule of whoever moved it: an animal at 22 cells a second, a herd eased to its floor in a fifth of a second, a resident at 24, a walker stepping down at 16, a townsperson and a parked
  car under a gravity of 45, the player, a rider and a vehicle under 62; over water one came down to it and the next stood in the air.
  Now the world has one gravity (`GRAV`, `00_util.js`), and whoever brings a body down asks `Drop` (`71_drop.js`) with three things:
  where the body is (`o.y`), how fast it moves (`o.vy`) and the floor under it. `Drop.under` is what a body with nothing under it
  comes down to (the first thing below, the water too: nobody hangs in the air, and water a cell deep is waded), `Drop.to` one step of the fall, `Drop.feet` feet
  that follow their floor (up a step at one rate for everybody, down by falling), `Drop.v` the speed after a while in the air. The
  physics that do more than fall (the player, a ball, a board, a rolling car, the suspension) keep their own step and read the same
  `GRAV`. A number that is gravity on purpose but not the world's says why where it stands (`RP_G`, `KIN_G`: the real 9.81 m/s² of
  the formulas of rails and of tipping). `tools/drop.test.mjs` checks the meaning (the time and the speed of a fall, the floor at any
  length of a frame, the water), that a walker, a resident and an animal come down the same height in the same frames, and that no
  file writes a gravity as a number where it is used; `split.gravity` and `split.sink` count the steps of falling still written apart.
- **Where somebody appears follows from the world and from the subject: `Spawn`, and the level of a way: `Ground.way`.** Whoever
  made a vehicle used to choose where it stands too: one asked the height of the column with no level (so a car of a way that
  crosses a river got the river), one wrote the level of the home street, one asked the land of the generator, and several pushed
  their vehicle into the street past the door that keeps bodies out of each other. A taxi standing in the water under the bridge it
  was driving over was the visible end of it: where the blocks were not made yet the answer to "what is under my wheels" was the land
  of the column. Nobody chooses a place now. The world answers, and the subject is the question: its **body** (what has to be free
  around it: the door, `Occ.add`), its **medium** (a hull floats at its draft on the water of its own place, everything else stands
  on a floor) and **what it belongs to**, which decides the floor of a column that has several: a *way* (a road, a street, a deck, a
  bore: `Spawn.way`, by the level it comes from, by its road, or by its heading when nothing else is known), a *place* (it was left
  there: a parking place, a yard, a row of a saved world: `Spawn.place`), a *track* (rails, a cable, a route of the sea or the air, a
  hitch, another player's device: the track is its pose every frame: `Spawn.track`). A thing that stood as furniture and is taken
  as a vehicle (somebody sits down at its wheel, a trailer goes on the ball: `Drive.adopt`) is none of the three arrivals: it is the
  same matter under another name, so the thing is taken out first and the vehicle keeps its pose to the cell. Asked at the door it
  found its own matter in its place and was put aside, a car by a whole length, a trailer turned straight (`tools/camp.test.mjs`,
  parts angle and pack). The level of a way is known to the generator
  before any block is made (`Ground.way`: the land a road lies on, a deck, the floor of a bore), and `Ground.road` keeps a subject on
  it there and on the blocks where they are: a car that drives on out of the loaded land stays on its deck and in its bore. Where
  the land of a column is not told yet (its facts have not come from the workers, and nothing is made in a frame), the nature alone
  is known, and it is not the ground: a bridge stands over it, a town cut into a hill lies far under it. There the told records of the
  roads answer (`Ground.decks`: a road carries its heights), and who comes with a level that nothing known is near keeps that level
  until the land is told (`Ground.untold`). Before, a car on a bridge out there was given the water, and one on the street of a town in
  a hill was lifted onto the deck over it (`tools/taxi.deck.test.mjs`). The same
  holds for a remark about one case: when one subject is seen in the wrong place, the question to ask is which answer of the world it
  was given and who else is given the same one. `tools/spawn.test.mjs` is a critic over worlds (three fixed seeds and one drawn anew
  on every run): on every point of every road, wherever the world lays it, a subject that keeps to it by its level, by the road or by
  its heading is given the level of the road with no block made, and a drive from end to end never leaves it; the rules before are
  kept in the test and counted next to it (the land alone missed nine deck points in ten and every bore). It also fails on any file
  but `71_spawn.js` that opens the door or pushes into the street, and on a level of a driver taken from the land under it.
  `tools/taxi.bridge.test.mjs` drives a taxi over a bridge whose blocks are withheld.
  **Somebody alive is asked the same three questions** (`Spawn.life`, which gives the maker of an animal its level, or no level and
  then nobody is made). Its *medium* is how it moves: a swimmer is in the water of its own place (the surface over its column: the
  level of a mountain lake is not the level of the sea, and not the level of whichever column was asked last), a flyer in the air over
  the land or the water under it, the rest on a dry floor. *What it belongs to* decides which floor of a column: the one nearest to
  the level of its home, its pen or the saddle it leaves, and with none the one nearest to the land the generator lays there, so an
  animal stands on the ground under a crown or a roof and not on top of it (each maker used to take the first floor from eight to
  ten cells over the land down). Its *body*: the cells of its height are free over that floor and round it, and no vehicle stands
  there; leaves are no floor and no body is put into them (a low bush), while a crown over its head is free air; a resident with no
  room at its place by the door of its home is offered a few more places, each a little further out. Nobody appears in a land that is not made yet, and what a maker sets in the
  world it sets before who appears there: a thing asks cells and not bodies (`World.canPlace`), so the kennel of a new home goes
  down before its dog. What a track carries (a school of fish, a legend, the life of the night, the
  animals another player's device sends) is put by its track every frame. The test asks the law over a small world of blocks with
  the real `Ground`, `Occ` and `Nav`, and fails on a maker of an animal it does not know. **People and the player ask the same
  law**: a person is a subject with no item of an animal, on foot. A resident stands on the floor at the door of their home, a
  passenger on the platform of their station (`near`: not on the bed of the rails beside it), a player who joins on a free floor
  near the host, the player in the cell on its floor; somebody out of a car and the player brought home stand on a way (`way`:
  the level of the way, as for the car beside them, made or not); a crew seen on the horizon stands on the land of the generator
  until its blocks are made (`far`). A swimmer asked at a level is in the water that lies there (a duck of a new home on its pond:
  water the generator knows nothing of, `Ground.pool`). Townsfolk at the place of their hour and an officer on the rope are
  carried by a track, the player at the start of a world is where they were left: named in the test, which fails when a known
  place stops asking. `split.spawn` is empty. What a module still asks of the blocks for a body of its own (a step along a path of
  its own, the wheels of the player's vehicles) is counted by `split.stand`, and `split.bare` counts the ways asked of a column
  with nothing known about who asks; both only go down.
- **A field of a body belongs to one module.** An animal that fell into a crater was drawn upside down for ever: the step finder kept
  its "in a pit" mark in `c.pit`, and the drawing reads `c.pit` as the pitch of the body. A module that needs a mark on somebody
  else's object gives it a name of its own (`c.ldg`: the ledge it may take on its way out), writes it alone (`Nav.pit`) and ends it
  when its reason ends; a short name that another module may already read is a second meaning waiting to be drawn.
- **A record of several kinds has one reader of its kind.** What is within reach to get into (`Drive.find`) is a vehicle of the
  traffic or of a player (`{ u }`), an animal to ride (`{ beast }`), a model put down (`{ inst }`) or a thing of a resident, such as the
  bicycle one rides (`{ fprop }`). Whoever needs to name it asks `Drive.what(n)` for its catalog id; nobody walks the kinds with a chain of its own.
  Until build 671 three places listed the kinds themselves, and two of them (the label of the button in `Drive.tick` and the hint of
  the headset) were not told when the fourth kind came: beside a resident on a bicycle they read the unit of a record that has
  none, `Drive.tick` threw five times a second and the button to ride never showed. A new kind of a record is added in its maker
  and its one reader; `tools/board.test.mjs` (7) reads the kinds out of `Drive.find`, asks `Drive.what` for each and fails on a
  second reader in any file.
- **The inventory is a test.** `tools/split.test.mjs` lists every second way still in the code by concept (`--list` prints it) and counts
  inline ones (loops that walk down a column of blocks, loops that look for solid cells in the way of a body, places that integrate gravity, heights that come down at a rate of their own, ways asked of a column with nothing known about who asks). Their numbers live in
  `tools/rules/ratchet.json` (`split.*`) and may only go down: fold a second way into the shared one, delete its entry, lower the number.
  A way that was folded in is listed as `gone` and may not come back under its old name; the file of the shared way is the only one a
  detector does not count. Nor may a test or a screenshot recipe still call it: they reach the game through `G` and short names of its
  modules (`const T = G.Town`), which no check of the game's own source sees, so the same test reads every file of `tools/` for a call
  of a `gone` function under any such name.
- **One door for what a draw is told.** A mesh is drawn by whichever renderer has the frame (`Mesh.draw` hands it over), so what
  it is drawn with is state of the renderer that draws, never of one of the two. The flying cubes of a crater 750 cells from a home
  stood by the home, at the size of the last body drawn and rising out of the ground: the cubes told their matrix to the first
  renderer alone (a write to its uniform), and the second drew them on the matrix that the thing before them had left. The same
  held for the smoke, the first person's own body and tool, a load hanging from a crane, a jet, the marks of the block tools.
  The matrix of a mesh, its own light and the colours of its slots are told through `useModel`, `useLit` and `useSlots`
  (`20_gl.js`) and nowhere else: each tells the renderer that draws. No file outside the two renderers writes `uModel`, `uLit`,
  `uSlotCol` or `uSlotMat`, or calls `Wgpu.setModel`, `Wgpu.setLit`, `Wgpu.setSlots`. A new thing told to a draw (a new uniform
  of the main program that differs from mesh to mesh) gets a door of the same kind before its first caller.
  Test: `tools/drawdoor.test.mjs` (the sources; a cube and a puff of smoke far from the eye are drawn on their own matrices by
  both renderers, and the matrix of the blocks is back after them).

### Light

- **No light in view is dropped for a lack of room; the cost per pixel follows the lights that reach it.** Moving lights (head lights,
  brake lamps, beacons, torches, landing lights: `src/game/57_beam.js`) are binned on a grid of ground tiles around the eye
  (`Beam.tiles`), and a pixel loops only over the lights of its own tile (`vlight()` in `FS_MAIN`, `src/game/20_gl.js`). A fixed short list
  of the "best N" lights makes lights pop in and out as soon as a scene has more of them than the list holds. Test: `tools/tiles.test.mjs`.
- **Still lights that must not shine through walls stay in the light volume** (`src/game/35_light.js`): its flood fill is what stops lamp
  light at a wall. The tiles know the bodies and not the blocks (the next rule), so they are for moving lights only (which light only
  open-sky faces when they stand under the sky).
- **The light of a lamp stops at the first body in its way** (`src/game/19_shade.js`). A lamp lights a texel only when the straight way
  between them is free. Every body that is drawn as a mover (people, animals, vehicles and each of their units, trains, boats, planes,
  saucers, the player's own body, the other players) tells its box as it is drawn: the box of its model under the very matrix it is
  drawn with (`Shade.rec` beside `drawInst`), so the heading, the tilt on a slope and the bank of a turn are in it and no kind has a
  rule or a list of its own; a new kind of mover that is drawn through the same draw shades without a line written for it. A lamp
  gets the nearest bodies its light can reach (`Shade.pick`, kept beside the light in its row of the tiles' texture), and a texel
  asks the way to the lamp of each: the segment against the box in the frame of the box (`shade()` in `FS_MAIN`, its twin
  `Shade.hit`). Every light that is added on a surface asks: the moving lights of `57_beam.js`, the flame, the beam of a saucer; a
  new one takes `shade()` as it takes `seen()`. The body that carries a lamp never shades it (the box that holds the lamp), a body
  inside a larger one is part of it (a driver in a car), and a texel of a body itself is shaded by that body only when its face is
  turned away from the lamp, for a model is not its box. The boxes are of the frame they are used in: the movers' shadow pass draws
  the bodies before the views, and one it did not draw is taken from the frame before and moved on by its last step (a box a frame
  late would put the back of a moving car into its own shadow). (A report, 2026-12-04: at night the head lights of a car lit the car
  ahead of it on every side, and the road beyond it, as if it were not there; the moving lights were added by distance and cone
  alone.) A shadow map per light is the usual answer and costs a pass of the scene per lamp; boxes for bodies follow the capsules of
  Iwanicki, "Lighting Technology of The Last of Us" (SIGGRAPH 2013), and the test is the slab method (Kay and Kajiya 1986; Majercik
  et al., JCGT 2018): no pass, nothing for a texel no lamp reaches. Open: the blocks in the way of a moving light (today the open-sky
  rule above), and the bodies in the way of the lamps that stand still (their light is the flood fill of the volume, which has no
  direction to ask along). Test: `tools/lampshade.test.mjs` (`unit`: the law in numbers for a car, a person, an animal, a bus across
  the street, a tilted body, the lamp's own body, a body inside another, a body known from the last frame; `page`: a street at night).
- **The light in the air, the bloom and the tone are the light of the world seen once more, never lights of their own.** Three steps
  between the scene and the screen, in this order, each with a switch in the code and none in the menu (they are one look of the
  game): the air (`Shaft`, `src/game/58_shaft.js`), the bloom (`Glare`, `src/game/20_hdr.js`), the tone (`Tone`, `src/game/19_tone.js`).
  *The air* asks what already lights the ground: the shadow maps for the sun and the moon, the clouds over the point, the light
  volume for lamps that stand still, the list of moving lights with the bodies in their way. A new lamp gets its beam in the air by
  being in one of those, and nobody places a shaft or a cone by hand. It is walked at half the size of the picture with few steps,
  each pixel starting at another place, and the mean of the neighbours at the same depth hides the steps; the sky keeps a part of it
  only, for it is painted with the light of its own air. A beam is drawn from inside as well as from beside: its box by the far
  faces, whatever way it points. *The bloom adds as light adds*: squares of the picture values are summed, so a lamp has a halo in
  the dark and none on a sunlit wall; a sum of picture values had to be so weak not to wash the day out that a neon sign had no halo
  at all. *A halo is steady while the eye moves.* The picture has no anti-aliasing, so a lamp a pixel or two wide is one pixel now and
  two in the next frame, and anything made from one frame jumps with it: seen from a walk at night every lamp twinkled. So nothing
  that spreads the light of a few pixels over many may be made from one frame: what is over white is cut out pixel by pixel (a mean
  taken before the cut loses a lamp of one pixel), a pixel counts less the brighter it is (`GLOW.calm`), and the result is gathered
  over `GLOW.hold` seconds, each texel looking up where its place in the world was on the picture before (`Halo`), so a halo stays on
  its lamp through a turn. Nothing is kept over a cut, a leap or a change of size. *The tone* is one formula for every pixel (slope, offset, power, saturation, a gentle contrast), and its numbers are rows of
  a table by hour, cloud and land that are blended and eased, never switched. It keeps the order of greys and the strength of what
  shines. Both renderers read the same tables (`src/game/20_wgpu_air.js` is the twin; it has no cones of moving lamps because that
  renderer draws no moving lamps yet). What each costs on a device is a line of `?perf=gpu`. Built on Vos, "Volumetric Light Effects
  in Killzone: Shadow Fall" (GPU Pro 5, 2014), Kulla and Fajardo (EGSR 2012) for the steps in a beam, Jimenez (SIGGRAPH 2014) for the
  bloom, Karis, "High Quality Temporal Supersampling" (SIGGRAPH 2014) for its mean over time, the ASC CDL for the tone. Test: `tools/air.test.mjs` (`unit`: the ray in a cone against a walk along it, the winding of the
  box, the tone at every hour; `page`: the eye in the beam of a car at night;
  `halo`: the light of the halo of a tiny lamp from frame to frame, walking and turning), `tools/wgpu.test.mjs`.
- **Move work to the GPU only where the frame spends it.** Measured on 2026-12-02 (M5 Max, `?lbench`, `src/game/99_zbench.js`): particles,
  waves (already in a shader) and clouds cost < 0.2 ms of a ~24 ms CPU frame, so WebGPU compute cannot win there; WebGL2 and WebGPU share
  no resources, so a WebGPU result reaches a WebGL texture only through the CPU. Measure before porting (`?lbench`, a GPU timer per frame,
  the two ways by turns).
- **Whatever shines with a light of its own goes through one scale and one function** (`src/game/19_glow.js`). Its brightness is a
  number in one unit (1 = the white of the picture, linear light), kept in one table (`GLOW.lum` by material, `GLOW.sun/moon/flare`),
  and every program that draws a light turns it into colour with the same `emit()` of `GLOW_GLSL` (main, sky, lamp points). No shader
  pushes a colour over white any other way, and a new glowing thing is a row of the table, not a branch of its own. The picture before
  the post pass is a float target (`Glow.fmt`, the far layer too) so these values survive; the post pass alone decides what the screen
  gets: the values themselves on an HDR screen (`Hdr`, `src/game/20_hdr.js`), a bloom plus a tone curve that leaves every value up to
  white untouched on an ordinary one (`Glare`, `tone()` in `FS_POST`). A surface that is only lit gives back at most white, however many
  lamps shine on it; a part coloured over white (a brake lamp at 3× its red) means a brighter light, and that excess too goes through
  `emit()`. The player has one knob for all of it, ✨ Glow (`Glow.k`, 0 = nothing over white, no bloom, no HDR; up to ×2), and one
  switch, 🌈 HDR (`Hdr.user`), which on a screen without HDR only says so (Anton asked for an HDR setting, 2026-12-02): settings of light
  scale the one scale, never a kind of light. Test: `tools/glow.test.mjs` (`PART=set`: Glow 0 leaves no pixel over white).
- **The distance is a second thing the frame buys, and it is not paid in memory** (`Quality.rb`, `Quality.far`, `src/game/69_quality.js`).
  Two things that cost different resources are never tied to one number. The quality makes the near rings finer, and those are what
  the memory of a device holds; the distance adds far rings and the ray of the horizon, which weigh next to nothing. Measured (the
  meshes of a view from 120 m up): 1 km at quality 1.5 takes 22 MB, 2.9 km at quality 4.5 takes 74 MB, 2.9 km and 8 km at quality
  1.5 take 22 to 23 MB. With the view a function of the quality alone, a device with little memory saw as far as its memory let
  it and left most of its frame unused. So the view is that of the quality times a reach: the frames to spare go into the reach
  first (to `RB0`), then into the quality as far as the memory lets it, then into the reach again, up to the farthest the world is
  ever shown; when the rate falls the reach gives back before the quality does and stays under what failed for a while, and when
  the memory is over it is halved before the quality is lowered. It stays while the player moves (the far look of a still camera,
  `sb`, comes on top and only once neither has anywhere to grow). (The ⚖️ slider that moved the same budget between sharpness and
  distance is gone: see the next rule.) A new thing the frame can buy gets a number of its own the same way when it is paid in another resource
  than the ones there are. Test: `tools/fps.test.mjs` (a memory that holds the quality at 2: the view goes to the limit while the
  player moves; a reach that costs frames past ×8 settles under it and the quality is never lowered for it; from a low start the
  distance first; over the memory the reach is halved first; a frame too heavy: the reach goes, then the quality finds its level).
- **The pixels are the player's, the distance is whole** (`Quality.pick`, `Quality.k`, the slider 🔍 Resolution ↔ FPS of
  the ☰ menu). One number moved both the pixels and the view, and the controller's judgement of the pixels failed twice on fast
  devices: a browser that held 30 frames (above), and a phone that drew 60 frames a second in 2 ms of work each and was kept at
  264×478 of its 1320×2388 with two thirds of its memory free. How sharp a picture is against how many frames it leaves is a
  taste, and a taste is a setting, not something to guess: the picture is drawn at `k` screen pixels a game pixel (whole steps,
  `Render.plan`), the slider chooses `k` from 1 (the screen's own pixels) to the step that leaves `RES_MIN` pixels across, and
  every step towards FPS draws fewer pixels. Untouched it stands where a game pixel is about `RES_CSS` pixels of the page
  (`kd`). Distance, pixels and frames are a triangle, and it has one handle. On a flat
  screen the distance is not a lever of the frame rate: the world is shown as far as it is ever shown (`q` and `rb` rise to their
  ends, `Quality.tick`), a heavy frame shortens nothing, and what a frame costs is chosen with the pixels alone. That is honest
  only because everything that depends on distance is measured in game pixels (the law of sight and of detail): a coarser
  picture needs coarser far things, so the one slider moves the detail too. Measured before it was decided: the whole distance
  against a view of 1700 cells costs a flight 11 ms of a frame's work on a machine 6 to 14 times slower than a phone. The choice is exact: the picture
  is the size the slider shows, and no weighing of memory refuses a step or coarsens it afterwards (a first version did both
  and marked it with a lock; a slider that sometimes does not obey is not a setting). The whole distance has a third price besides frames and
  memory, the making of the land: one worker thread cannot make the far and the ground under a flying player at once (build
  703 showed the whole distance on a phone, and 0 of the 81 columns round the player stood for 45 s of a flight; with the
  reach at 1, 81 of 81). So **the near work of a thread is never left behind its far work**: a worker keeps two queues, each due first, and divides
  its time between them by shares (`Shares`, `LODW.share`: far tiles take at most a quarter while a column, a plan or a fact
  waits, the whole thread when nothing near does; weighted fair queueing with deadlines inside a class). One queue due first
  had given the far tiles nearly the whole worker, because with the whole distance every far tile of a flight is a hole due
  in a second. Measured in that flight: 6 to 17 columns a second before, 60 to 130 after, 81 of 81. And the distance grows only
  while the land is at rest (`w._idle`). **A hand is freed where its job leaves the list, and nowhere else** (`LodPool.done`): an answer to a job of a land already
  dropped (the preview of the start screen, at every start) freed its hand a second time, the counts stood at −10 far hands
  for the whole visit and that many far tiles more than a worker's hands went out (`tools/jobs.test.mjs`, part 4;
  `tools/poolwatch.test.mjs`). A change of distance is flown in a one-worker page before it ships. Tests:
  `tools/shares.test.mjs`. The distance is cheap in memory (far land is coarse land: the whole way from 5700 to 60000 cells added 11 MB on a
  phone's budget), so it rises until the count stands at `QRISE` of the budget, not at the 85% drawn for steps of the picture: that
  line held a phone at the bottom of its ladder at 1700 cells with the count at 92%. Memory is the only thing that holds the distance lower (`mcap`, `rcap`: what it refused is not asked for
  again in that visit, so the view does not breathe). The guard pulls that lever only as far as it moves the count: a step down is judged
  when the world has taken it (the view has come in, the land is at rest), and a step that gave back less than `MGAIN` of the
  budget is undone, with the guard standing back for a while. What a phone holds whatever the distance can fill its bound by
  itself, and a guard that kept cutting took the view from 60000 cells to 10000 for 4 MB of 200. And **a setting that ended the
  page is not kept as it was**: the slider is obeyed with no weighing of memory, so a picture too sharp for the device can end
  the page; after a death a picture sharper than the default comes back one step coarser and says so (as a display mode that
  failed is taken back), on evidence and not on a guess. Measured in a one-worker page in flight: the screen's own pixels cost
  84 MB of targets against 21 at the default, the far view cut to its floor gave nothing back, and a near ring drawn in left
  holes under the player, so the picture is the only lever there. The same step is
  taken before the page ends: past 1.2 of the budget a picture sharper than the default goes one step coarser while the
  visit lives, stored and said in a message; the default and coarser pictures are never touched by memory.
  **A large overrun is paid by the near world, where the memory is.** The ring of voxel columns round the player is as wide as
  the eye can tell a column from a far tile (`Land.extra`: `lodR(0)`, and `lodC` follows the height of the picture), so its
  cost grows with the square of the picture: at 660×1194 it is 3000 columns with their meshes, and a flight over a town took
  a phone from 116 MB to 412 of a budget of 260 while the far view at its floor gave nothing back. Past 1.1 of the budget
  the guard draws the ring unit in (`Quality.near()`, a step of 0.8 every 5 s down to 0.5, kept for that world), so far
  tiles, cheaper by far, start nearer: the eye's law yields only where the device cannot hold what the eye could see. Flown
  in that world at 40 m/s in a one-worker page: 110-149 MB against a peak of 288, every chunk under the player present. The row of the slider names its two ends by
  what they are now: the size of the picture on its left, the measured frames a second on its right. There is no second slider
  for a rate to hold: two controls over one trade contradict each other, so there is one. A headset keeps the old law, its rate is not a taste: there the quality still gives way to the frame. A headset keeps its own law (its pixels follow `q`), automated pictures keep a fixed size. The
  `?perf` report carries the state of the controller (`ctl`: which cap or ceiling holds the distance where it
  stands), so the next report of a picture that looks wrong names its cause. The general rule: **what the game cannot measure
  as better or worse is not for it to decide; it gets a setting, the setting is obeyed exactly, and the automation works inside it.** Tests:
  `tools/fps.test.mjs` (the steps of the slider on a phone and a monitor, every step fewer pixels, the same pixels at every
  quality, the choice against the memory, the floor of the memory, a heavy frame that costs distance only),
  `tools/slim.test.mjs` part `step` (in the page: a step of the slider is weighed before it is taken).
- **What the player switched on stays on, and a switch shows what the screen shows.** The game never takes a setting back for speed:
  there is no governor that switches a feature off. A feature that costs too much on a device gets a cheaper way of doing the same
  thing, chosen by what each way costs there, never by the device's name (the hand-over to the HDR canvas is `copy` or `read`,
  `Hdr.judge` keeps the cheaper), and what it still costs is paid like any other cost, by the frame rate controller with the distance
  of the view. Only what cannot be done is off (the screen, a refusal of the browser, a picture lost as the feature came on), and
  then one function says whether the setting is in effect right now (`Hdr.lit`); the switch draws that, never the stored wish, every
  way of being off has a name (`Hdr.why`), and when it happens while playing the open menu follows and the reason is said in the
  browser's own words (`Hdr.onoff`). A failure is put down to the feature only when it is its doing (`Hdr.blame`: a picture lost on
  a page in the background is the phone's own business). (On an iPhone HDR came on and went off half a second later while the switch
  stayed pressed, 2026-12-02: WebKit passes the canvas through the CPU for the copy, a 4 ms guard cut it, and the switch drew the
  wish; a feature that switches itself off was not wanted at all.) Test: `tools/glow.test.mjs` (`PART=slow`).
- **A lamp never outshines the day: the light it throws on a surface is seen as much as the place is dark.** The lights that are
  added to the daylight on a surface (the moving lights of `57_beam.js`: head lights, brake lamps, beacons, torches, landing lights;
  a flame; the beam of a saucer; the soft light and the glow of glowing plants) are weighed by one function, the eye's adaptation at
  that texel: `seen(day, sky) = (1 − day·sky)²`, GLSL in `GLOW_GLSL` and its twin `Glow.seen` (`19_glow.js`), `day` the brightness of
  the day and `sky` the share of the sky the texel sees (the R channel of the light volume). In the dark all of the light counts; at
  noon inside a tunnel or a cellar too; under the open sky at noon none of it, however strong the lamp. No kind of light keeps a day
  rule of its own, and a new one takes this function. (The lamps that stand still, the G channel of the volume, take the brighter of
  the lamp and the day and are never a sum.) A lamp's strength is tuned at night against white, so adding it at that strength to a
  sunlit surface always ends over white. (A report, 2026-12-03: snow at the mouth of a tunnel and a white car on it stood at pure
  white at nine in the morning with HDR off. Measured in the reproduced scene: one van inside the tunnel with its head lights on, as
  they should be under a roof, 1.6 times the sun on a white face and reaching 42 m, lit everything in reach outside; without it the
  same snow under a cloud was (0.35, 0.38, 0.45). Neither the bloom nor the tone curve had a part in it, and the first guesses,
  made before the measurement, named both.) Test: `tools/lampday.test.mjs` (a strong lamp over a street: lights the road at night,
  adds nothing at noon in the open, lights the floor of a closed box at noon as at night; by day it adds its night light times
  `seen`; every such light in the main shader is weighed by it).
- **A light that switches or moves is a program of the world's clock, and whether a thing is lit is one rule of what it means**
  (`src/game/19_neon.js`; Anton asked for neon signs that shine after sunset, 2026-12-02). A lit sign is a row of the light table
  (`MAT.neon` in `GLOW.lum`) like every light; what it does (steady, flash, chase, spell, an old tube's flicker) is a pure function
  of the weather's clock (`Wind.t`), the cell of the tube and the darkness of the sky, written once as `Neon.lit` with its GLSL twin
  generated from the same table, so every device and every reload shows the same sign in the same state. No timer, no per-sign state,
  no frame counter. Which signs are lit is one rule from data the world already has (`Neon.p`: the venue's opening hours, the street
  furniture of the town's culture, the quarter), not a list of lit trades: a trade flag that used to light a sign (`VENUES.f`) is an
  input of that rule. A block tells the shader its program through the palette (`'#rrggbb~n'`), in the one per-block byte every mesher
  already carries (`Land.wave`: JS, the Rust core, the mesh workers), never in a table only one of them knows. Test: `tools/neon.test.mjs` (`rule`: the order of quarters, cultures and hours, the share of lit signs, every
  program's law and its seam at the wrap of the clock, old worlds untouched; `page`: the shader against `Neon.lit`).
- **A shadow map answers for its box, and a shadow has the size of what casts it** (`Shadow` in `src/game/21_sun.js`, `shStill`
  and `shMove` of `FS_MAIN` in `src/game/20_gl.js`). A map of the sun's shadows is a box: a square across the light and a range
  along it. Outside the box, in any of the three directions, the map says nothing: the next, larger map is asked, and past the last
  one the light is the open sky of the light volume, exactly as with the shadows off. Never is a point in the shade because a map
  has nothing there (the cleared depth is no caster), and every new reader of the maps (the light in the air, `shMap()` in 58_shaft.js, is one) tests
  the range along the light together with the square. The rays of the sun are parallel, so a shadow keeps the size of its caster
  at any height, for whatever casts (a person, a car, a dragon, a plane, the player's own body): what changes with the height is
  how dark it is, by the share of the sun's disc (0.53° across, `SUN_DISC`) the caster covers as seen from the lit texel, counted
  with taps over that disc (percentage-closer soft shadows, Fernando 2005). The movers' map reaches 336 m down the light for that.
  (A report, 2026-12-04: a dark band across the land below and ahead in a flight, taken for the player's own giant shadow.
  Measured: the maps were boxes around the eye with ranges of 91 to 392 m along the light, and land under their squares but past
  the range was compared with the cleared depth and came out shaded, in the outline of the relief: from 60 m up at noon, from
  15 m up with a low sun.) Test: `tools/shade.test.mjs` (over open sea with nothing towards the sun, from 12 to 300 m up, at
  noon and with a low sun: the picture is the one drawn with maps that reach eight times as far; the player's own shadow is whole from 12 m,
  paler from 60 m, gone from 300 m).
- **The weather of a point is the same at every distance and for every way of drawing** (`src/game/19_wx.js`, `Wx` in
  `src/game/25_wx.js`). What a point of the world gets from the weather (the sun and the sky light a cloud takes, the wet of the
  rain, the haze of it) is a function of the point and of the world clock, never of where the eye is, of the level of detail the
  point is drawn at, or of the weather over the eye. Three things follow. *One map as far as the view*: the map of the clouds is a
  clipmap (Tanner et al. 1998; Losasso and Hoppe 2004), `WX.L` square levels around the eye, a texel twice as large per level, as
  many of them alive as the view needs (`Wx.levels`: one for a short view, two on a phone, five for 12 km). A coarser texel
  holds the mean of the fine ones under it without making them: a puff is spread over the texel and keeps its mass, puffs add up
  as covers do, rain and thunder are the share of the puff dense enough for them (`Wx.step`). So a point changes its level
  without changing its weather, and the far land carries the shadow of the same clouds the sky shows over it (a cloud shadow map
  read by every surface, as in the cloud systems of Horizon Zero Dawn, Schneider and Vos 2015, here straight down: the rain falls
  exactly under its cloud). *One formula of the light*: `wxLit` in `WX_GLSL`, written from the numbers of `WXL` (`Wx.light` is its
  twin); every shader that lights the world (the meshes and the sea in `FS_MAIN`, the ray of the far horizon in `FS_RAY`) includes
  `WX_GLSL` and weighs every term of the sky and of the sun by it. A new way of drawing land does the same; none keeps a
  weather term of its own. *Nothing of the eye's weather on a surface*: the light of the sky handed to the shaders
  (`Wx.ambient`) is not dimmed by the gloom over the eye; the gloom of a place is taken where the place is. The weather over the
  eye stays what the eye itself is in: the tone of the sky dome and of the fog, the rain it looks through, the sounds. The levels
  are made in portions, one job at a time, each level taking a frame what the single map took, the most overdue first; after a
  jump of the clock all at once. (A report, 2026-12-04: under an overcast sky the far land looked sunlit, and flying up to it one
  found a cloud over it and everything dark. Measured: the map reached 1.6 km from the eye and the view up to 12 km, so farther
  land had no cloud, no shadow and no rain; the ray of the horizon lit its land with the sky light and the fog of a clear day
  whatever the weather; and the sky light of the whole picture was dimmed by the cloud over the eye.) Test: `tools/wxfar.test.mjs`
  (96 places from 0.6 to 12 km: seen from afar a place has the cloud, rain and thunder it has with the eye over it, no bias and
  no dense cloud missing; a chosen weather is all over; the levels cover the view; no frame builds more than the old map did; a
  flight at 250 m/s never outruns the map; the sources: every shader with the light of the sky asks `wxMap` and `wxLit`, the ray
  included, none reads the eye's gloom).
- **A cloud is a body of the world, not a picture on the dome** (`WXC` and `WX_CLOUD_GLSL` in `src/game/19_wx.js`, `Wx.cast`
  in `src/game/25_wx.js`, the clouds of `FS_SKY`). Whatever stands in the sky has a place in the world, a shape made of the same
  cubes as everything else, faces lit by the sun of the hour, and a depth: the eye can stand under it, beside it, in it and over
  it, and the land hides it or is hidden by it. Nothing of it follows the eye. *The body follows the map*: a column of voxels
  stands over a texel exactly where the map has a cloud there (the A channel: how many voxels; a puff is about as tall as it is
  wide, a dome with turrets from the noise of the puffs; the base is one level, `WXC.H`, thin rims a voxel higher), so the shadow
  on the land, the rain and the body are one cloud, and a far level holds the same bodies (as much of the sky, as tall). *One
  walk of the ray*: the sky finds the first voxel by a grid traversal over the texels of the clipmap (Amanatides and Woo 1987,
  without a state: the texel under the ray tells its borders, so the ray changes level on its way; two hint bits of A let it
  cross clear blocks of 4 and 16 texels in one step), and `Wx.cast` is the same walk for the game code (`Wx.hides`); the little
  planet bends the layer as it bends the land. *Flat faces, real light*: a face is lit as a whole from its middle: the sun on
  it less what the cloud between it and the sun takes (Beer's law over a few steps towards the sun), the sky less the deeper in
  the body and in a nook between turrets (the height gradient of Schneider's cloudscapes), the base darker under a thick cloud,
  a thin rim brighter against the sun, warm sides and bases under a low sun, the air between taking a far cloud into the sky.
  *A cloud hides what is behind it*: its pixel is made of its own colour and of the air (the sky before the glow and the disc of
  the sun, the moon, the stars and the planets are put on it), never of the finished sky, so nothing that shines behind a cloud
  shows through it. (The report: on a phone the disc of the sun stood in front of a deck. The far haze mixed the finished sky
  into the cloud, the disc is many times brighter than white, and a short view made the haze strong 300 m away.)
  *A depth*: the sky pass writes the depth of the voxel, so whatever is drawn with the world is in front of a cloud or behind it
  without asking. *The weather is under the cloud*: the rain falls out of the base, so no drop falls over it, and an eye that
  has climbed through the base has no rain, no veil and no grey dome of its own. (The report: the clouds were asked to be beautiful. Measured on the old ones: stacked planes that kept 34 m
  or more over the eye whatever its height, so nobody could come near one or see one from above; one shade per plane, no side
  faces, no shadow of one cloud on another.) Test: `tools/cloud.test.mjs` (a column stands exactly where the map has a cloud;
  the hints are true; 2800 rays from under, inside and over the layer, on three levels, flat and bent, against a walk in small
  steps, and the face named is the face crossed; a clear sky costs a level ray under 56 steps through five levels, a deck one;
  `Wx.hides` is the same ray; levels 1 and 2 cover the sky and stand as level 0 does; over a storm deck the eye has no rain;
  the sources: the sky draws by `wxCast`
  from the numbers of `WXC`, writes its depth, stacks no planes over the eye). *A cloud is of cubes of the scale of the world near the eye*: the map of the weather is coarse (a texel of the near level is 12.8 m), and a body cut by its texels alone stands over a street as slabs. The body is a field of heights between the middles of the texels: the cell between four of them is cut into small columns (`WXC.sub` a side: 4 on the near level, 2 on the next, 1 beyond), each as tall as the four heights blended at its middle, in steps as fine as it is narrow, so the rim of a cloud is rounded from the side and from under. The ray walks two grids, one inside the other (`wxCast`, `Wx.cast`): the cells between the texels, with the hints for the clear blocks (a block is clear with its ring of a texel), and the small columns of a cell with no more reads of the map. Finer detail is made by the ray, never by a finer map: the map is what the rain, the shade on the land and the far levels read. `tools/cloud.test.mjs` holds the ray against a walk in small steps through the same field, and the cost of a ray from the street.

- **The world has no fog of war: nothing stands at the edge of the view** (`FADE0`, `FADE1`, `skyHz` in `src/game/20_gl.js`).
  A flat world ended in a bank of opaque white clouds at 60% of the view, and the same billows rose over the horizon in the
  sky: a fifth of the picture round the horizon was that cloud, and the far shore behind it was hidden though it was drawn and
  paid for. A wall that hides what the frame has made is the opposite of seeing far, so it is gone from every pass that draws
  land (the first renderer, the second, the ray pass of the far land) and from the sky, with the switch that turned it on
  (`Render.fogA`). What remains is what air does: in the last part of the view (82% to 98% of it) the land of a flat world goes
  over into the colour of the sky at the horizon, so the land does not end in a cut line; nothing nearer is tinted. The little
  planet needs nothing at all: its land goes under its own horizon. Whoever wants to hide the edge of what is loaded moves the
  edge (the reach of the view, `Quality.far`) and does not paint over it. Test: `tools/nofog.test.mjs` (no source draws the
  billows or switches a bank on; every shader the page compiles that knows the end of the view fades only its last part; a flat
  world from the air has 0.1% of cloud-white round the horizon, where the fog of war was 21%).
- **The sky does not shrink with the view** (`Wx.curve`, `Wx.skyR` in `src/game/25_wx.js`). A device that hides the end of what
  is loaded belongs to what ends there and to nothing else. On the little planet the land is bent so that its far edge sets behind
  the horizon, and that edge follows the view (`Render.planetK`); the clouds do not end where the land does, so they are not bent
  by the land's curve. They have the curve of the widest view their map is made for, never a tighter one, and the map is made as
  far as that curve shows it (every level, whatever the view): the sky is the same at every quality and on every device, and a
  view wider than the map bends the clouds as it bends its land. A new layer of the sky (or anything else that is not bounded by
  the loaded land) takes its curve here, never from the camera. (A report: a white wall on the horizon and a white haze over the
  far land. Measured: the base of the clouds, 544 over the eye, came down to the level of the eye at 0.7 to 1.1 of the view at
  every quality, at 980 for a view of 1000, and stood there as a wall of cloud sides in front of the far land; in the flat world
  the same clouds were a deck high in the sky.) Test: `tools/skycurve.test.mjs` (the defect in numbers; with the sky's curve the
  base stays up as far as with the widest view; one curve for every shorter view; never bent more than the land; every level of
  the map alive; the sources), `tools/cloud.test.mjs` (the ray and its twin on the bent layer).
### Smoke is not matter

Two things fly through the air of the world, and they are never drawn alike. **Matter** on its way to the ground (the rubble of a
crash, a lava bomb, a droplet, a spark) is a solid cube of `Crash.dust`: opaque, it falls and may land as a block. **A gas** (smoke,
ash, steam, fumes) is a puff of `Smoke` (`src/game/24_smoke.js`): one sees through it, it grows, thins and is carried off by the
wind. A gas drawn as flying cubes reads as blocks leaving the place, whatever its colour (a report, 2026-12-04: the smoke of a
resting crater looked like bricks flying away).

- **One law for every source.** The crater of a volcano, steam where lava meets water, the cloud of a blast, the smoke a flame
  leaves, a jar of smoke: each calls `Smoke.puff(kind, …)`, and what differs between them is a row of `SMOKE.kinds` (colour,
  optical depth, heat), never code. A new source of smoke (a chimney, an exhaust, a camp fire) is a call and, at most, a row.
- **The law** (plume theory: Morton, Taylor & Turner 1956; the bent-over plume of Briggs 1969): a puff takes the speed of the air
  (the wind of the world, a function of the world clock, plus the rise of its own heat); it entrains the air it moves through, so
  its size grows by `SMOKE.ent` of the way gone against the air and a column opens as a cone and leans downwind; what it carries
  is conserved, so the cover falls as `1 − exp(−tau·(r0/r)²)` (Beer–Lambert through the diluted puff) and never passes
  `SMOKE.amax`; it stops at walls and ceilings; it is gone when it has thinned out, never with a pop.
- **The blocks are asked only near the player** (`SMOKE.near`), once a puff and frame while its way is free. A lookup far away walks
  through columns that are not built: three lookups for every puff cost 2 to 2.6 ms a frame beside a resting volcano (the
  performance gate of the PR, scenarios idle and night).
- **The look stays voxel**: a puff is a cube on the axes of the world, drawn translucent in the blended pass after everything
  solid (depth tested, not written, far to near), as two nested cubes so that its edge is a step of density; the material
  `MAT_SMOKE` exists only in the shader, no block has it. No depth read and no extra render target (soft particles and weighted
  blended transparency were weighed and left out: a phone pays for every target), at most `SMOKE.max` puffs, six quads each, no
  shadow map lookups.
- A puff is the look of a frame: nothing of it is stored or sent, and no rule reads it.

Test: `tools/smoke.test.mjs` (every kind over six launches: the cover within `amax`, the size never shrinking, the cover only
falling after the puff has appeared, under 3 % when it leaves; twice the size covers under two thirds; the wind is taken within
five seconds; a ceiling holds; 30 and 120 frames a second agree; a column is a widening, thinning, leaning cone; no call of
`Crash.dust` in `src/game` names smoke, steam or ash, every `Smoke.puff` names a kind of the table, and the puffs are drawn in the
blended pass).

### Finds: one signal, one law of sight, a book read from the registers

Anton asked on 2026-12-03 for a structured catalog of the unique kinds, things, buildings and everything else the player comes
across. The book of finds (`79_finds.js`, 📖 in ☰, key J) is that catalog: section → shelf → kind, found against known on every
level, a black silhouette named ??? for what is not found yet, and for a find the day and hour of the world clock, the place, its
picture and 🗺️ to see the place on the big map. It follows what photo and compendium games settled on: Pokémon Snap scores a
subject by its size in the frame, how central it is and whether anything hides it (Nintendo's own description of the evaluation;
M. Olson, *The eye of the beholder: measuring player success in photography games*, Game Developer 2024); a compendium starts as
an empty book that fills on sight and shows silhouettes and counts (TV Tropes, *Monster Compendium*); a discovery log keeps when
and where (No Man's Sky).

RULES:

- **The book is read from the registers, never written by hand.** Every item of the library is a kind under its section and shelf
  of the catalog tree (`CAT_TREE`), with the thumbnail of the catalog as its picture; a place is a line of a table of names that
  already exists (`RELIEF_UI`, `BIOME_UI`, `ODD_KIND`, `VENUES`, `BLDG_LBL`, …, listed in `FINDS_PLACES`). So new content joins the
  book by joining its register, and the count of known kinds is the size of the registers.
- **One signal makes a find: `Finds.see(key, x, y, z)`.** Nothing else writes the records, and no system keeps a record of its own
  of what the player has met (the legends kept one; it went into the book, and saves that had it are read into the book).
- **A find is made by aim.** A body is found when the mark in the middle of the screen (or the free pointer of a desktop) rests on
  it and stays there for `FINDS.HOLD` seconds: one ray from the eye of the last drawn frame, the same for a thing that stands, a
  work of art, a creature, a vehicle and a townsman (`Walk.aimFind`, read by `Finds.tick`). What is merely in view, however
  large, is not found: the book records what the player looked at, not what passed before the eyes. Test:
  `tools/findspage.test.mjs` (a thing beside the mark in full view is not found, the same thing under the mark is). The law of
  sight below is kept for what the frame nominates (`Finds.sight`, `tools/finds.test.mjs`).
- **One law of sight for every kind, and no rule of a kind in the book** (`Finds.sight`): a body counts when it is drawn in the
  world, looks from the player's eye at least `FINDS.ANG` across (so a ship is found from a kilometre and a cup from a few steps), lies in
  the view cone, nothing but glass stands between the eye and it, and this held for `FINDS.HOLD` seconds. A place takes the whole
  view of whoever stands in it and counts after the same hold. Bodies are named to the book by the two draw calls of item models
  (`drawInst`, `drawInstAnim`) and by a slow walk over the furniture that stands still; so a new kind of mover that is drawn like
  the others is found like the others.
- **A place the book can hold is a place the game can name.** The hint line and the book read one answer, `Walk.where`; a
  landform nobody names there is not in the book until the hint names it (the sinkhole was not named: `Terr.snk` now marks it).
  Two tables that give one label are one place.
- **The book is the player's, kept small, and the world does not depend on it.** It is an own kind of the Ent store (each player
  of a shared world has their own; a guest and a world made again keep it), a find is a row of a few bytes, and nothing of the
  generator or of any agent reads it.
- **New finds are said once, together**: one message at most every `FINDS.SAY` seconds, the newest by name and the others as a
  number, so walking into a furnished house is one line, not sixty.

Tests: `tools/finds.test.mjs` (the book against the registers, the law in a small world of blocks: size, cone, wall, window; the
hold; the records through the store; every label of every table is known; no file reaches into the records, the book names no
kind in its code), `tools/findspage.test.mjs` (in the game: found by sight alone, the tile, the panel, silhouettes, the card, the
sign on the big map).

### Controls

- **A stick is a direction, keys are pedals.** Whatever writes `Walk.joy` (a finger on the ring, a gamepad stick, a VR thumbstick or pinch
  drag) asks for a heading on the screen and a speed; the arrow keys and WASD keep the pedals and the wheel. In a vehicle `Drive.input`
  turns the stick into the same pedals and wheel a key gives (`Aim.pedals`, `src/game/73_aim.js`), so every vehicle keeps its one physics:
  the wheel by a P-D on the heading error, the speed by how far it is pushed, slower in a sharp turn, pulled back on the move it brakes
  first, still it backs up (on wheels) or turns where it stands (hooves, oars, boards). From above (north up) up on the stick is up on the
  screen; in 3D the frame is the camera at the moment the stick leaves its dead zone, held fixed in the world while the stick is held (a
  frame turning with a chase camera would keep the car circling). Not for what flies (it follows the gaze). Tests:
  `tools/aim.test.mjs` (the mapping against the class physics in Node), `tools/aimplay.test.mjs` (the real game, 3D and from above).
  Tests that drive by pedal numbers set `Drive.tank`.

### Bodies of riders

- **The pose of a drawing is not where the body is.** A drawing may pose a body for the picture: a rider rises to the trot
  (`Town.sitTo`) and one too small to reach the reins slides forward on the seat (`Grip.hold`, at most `GRIP_SLIDE`). The body is
  put back where it was when it is drawn: its place is what the simulation said, and everything that asks where somebody is (a
  name tag, a touch, another player's rider on its seat) gets that. The body of another player was put back in height only and
  stayed slid forward until its next pose came: on a slow device a rider sat beside the saddle for the others
  (`tools/camel.test.mjs`: the guest sees the owner within 0.4 of the saddle).
- **Every leg bends at the knee and every rider's foot goes where the vehicle says, by one IK.** Anton (2026-12-02): cyclists and riders on animals should move their legs realistically. A person's leg is a thigh and a shin (`pplDraw`, `build/items/96_town.mjs`: the
  thigh carries `kn`, its knee; the shin `hy`, its hip). A vehicle or a mount names the treads of its seats in its grip sets (`f` beside the
  hands' `g`, `src/game/63_grip.js`): the pedal axles on the crank part (`crank`, with `tread` kept level), the stirrups, the pegs, the floor
  board; `Legs.part` (`src/game/63_legs.js`) puts each foot there by analytic two-bone IK (abduction about the hip, then the law of
  cosines, the knee forward). No special code per vehicle: the traffic, the player (third and first person), other players and townsfolk on
  their bicycles all go through `Grip.hold`. Pedals turn with the wheels through `veh.gear` and freewheel while the rider slows down
  (`Legs.roll`, the one place every wheeled unit rolls its wheels); an animal runs its legs on a stride clock (`veh.per`, `Drive.stride`) and
  its rider sits to that clock by the speed (`Legs.seat`: sat walk, rising trot, two-point gallop). A new vehicle gets feet by adding `f`
  points, not code. Test: `tools/legs.test.mjs` (IK round trip, game matrices, reach of every seat for teen/adult/tall, bike knee 25–45° at
  the bottom of the stroke, cadence 60–110 rpm, freewheel, gait seat).
- **What a body pushes along with a limb gets its speed from the cycle of that limb, never from a throttle curve.** A skateboard, a
  longboard, roller skates, skis, a snowboard and a kick scooter have no engine: the request was for a board whose push is a real kick.
  One law (`Kick`, `src/game/78_glide.js`) and one descriptor per vehicle (`kick` in `GLIDE`, `KICK_VEH`): the foot is planted and stays
  on its spot of the ground while the board rolls on, the contact lasts while the leg reaches (`min(0.45 s, reach / v)`), the force falls
  with the speed of the ground under the foot (the force-velocity curve of a muscle), the leg swings back, the rider coasts. The impulse
  of a push is integrated exactly, so it does not depend on the frame rate. Top speed, cadence, how far it coasts and the steepest grade
  it can be pushed up are not parameters: they come out of the law and the rolling resistance of the wheels (`Glide.loss`, `Glide.soft`),
  and the class top in `73_vcls.js` only states what comes out. The same cycle poses the body through the places every rider already
  passes (`Grip.hold` → `Kick.foot` moves the foot off its deck point `f`, `Legs.seat` style `kick` → `Kick.sq` sinks the hips as far
  as the leg needs, `Kick.face` turns a sideways rider to face ahead), for the player, other players and townsfolk alike; whoever is
  moved by something else (a neighbour's pose, a driver of the traffic) runs the cycle from the speed seen (`Kick.seen`). A new thing
  pushed with a foot adds a `kick` descriptor and `f` points, not code. Sources: Crockett & Jensen, ISBS 2007 (push cadence 30–75 a
  minute, rising with speed and grade); Diewald et al., Sports Medicine 2024 (speeds and push-off forces of street skaters); Hill 1938
  (force-velocity); Cai et al., arXiv 2510.07807 (lean-steer of a board, the turn radius grows with the wheelbase). Tests:
  `tools/kick.test.mjs` (the law, without a browser), `tools/glide.test.mjs` (in the game).
- **Which side of a body does a thing is one fact about that body, and "right" means the anatomical right.** The left-hand mode of
  the settings was asked to reach the body itself: the hand that uses things and the foot that pushes a board. Looking for where to
  put it showed that no such fact existed: every pose of one arm was played by the arm the code called right, which is the left one
  (the model's +x is the left of whoever faces +z), and every board was ridden goofy. Now a body has two bits and one place gives them
  (`Side`, `src/game/63_side.js`): the hand that leads and the foot that pushes. The player's come from the settings (the hand that also
  lays the screen out; the stance follows it until it is chosen), another player's travel in the flags of their pose, a townsman's
  follow from their looks, so from the seed (10.6 % left-handed, Papadatou-Pastou et al. 2020; a third goofy, independent of the hand,
  Mascarenhas 2023, arXiv 2310.11460). Everything done with one limb reads them and nothing else: the arm poses (`posed()`: the arm that
  leads waves, drinks, carries, hammers, bows, swings a racket or a tool; the other holds what must leave it free: a leash, a stick, the
  neck of an instrument), the things beside a hand (`Side.hand`, `Side.off` give the sign of the side; `Side.fist` the fist of the posed
  arm), the stance on a board (`Kick.face`, `Kick.feet`: a regular rider has the left foot in front and pushes with the right, a goofy
  one is the mirror). A left-hander is the exact mirror of a right-hander, in the first person view, from outside and on other screens.
  A tool that is chosen is in that hand for whoever sees the body from outside too (arms pose 22, `Fp.held`), not only in the first
  person view. A new one-handed pose or prop asks `Side`; it never writes a side. Test: `tools/side.test.mjs` (the sides against the
  model, every one-armed pose and its mirror, the leash, the settings, the shares among townsfolk, both stances on a board and a kick
  scooter with no crossed legs, the bits in a pose, no pose number twice, and a count of the words "right/left hand, arm, foot" per file).
- **A joint costs no draw call.** The parts of a model are drawn in groups: a run of parts whose quads follow each other (none but the last
  with glass), up to 8, is one call; the vertices of the k-th part carry bone k (8·k on the side byte) and the vertex shader moves them by
  `uBone[k − 1]` (bone 0: `uModel`; `partGroups`, `drawGroup`, `src/game/62_items.js`). A hidden part of a group gets a zero matrix; a part
  with a light of its own (seg, blink, frames) stays alone. Knees came with +7–16% draws in the perf scenarios (two parts per leg); with
  groups a person, knees and all, is one call, a bicycle with its wheels and cranks another (241 models: 1030 parts in 421 calls). Any new
  jointed part (an elbow, a tail, a wheel) costs no call. Test: `tools/legs.test.mjs` (every vertex of a group on its part's bone, a group
  is one range, every person is one call).

### HUD

- **Only what can be seen takes room.** Layout code (`Walk.layoutHud`) measures obstacles by what is visible, not by boxes: a mode that
  hides rows with `visibility: hidden` (playing from above) keeps their boxes, and the button column must not rise over buttons that are not
  there. A mode switch that changes what is visible without a resize (a class on `#hud`) calls `Walk.layoutHud()` itself. Test:
  `tools/aimplay.test.mjs` (a phone held upright, in a car from above: the column sits in its corner).
- **Every control of ☰ has one home, and the tabs go from the world outwards.** Anton asked on 2026-12-02 to drop the photo entry, to
  gather the version and crash reports under a System section and to sort the buttons by meaning. Tiles on top are actions done now
  (📍 to the gate, 🧍 character, 📖 the book of finds, ❓ help); the tabs are owners: 🌍 World (this world: time, creatures, weather, seed, copy), 👥 Together
  (the people in it), 🎮 Controls (my hands), 🖥️ Screen and sound (this device's picture and sound, the size of the picture against its frames), ⚙️ System (the
  game itself: version and updates, ✨ what is new, 💥 crashes with the ⚠️ error report and the 🧾 log, 🌐 language, 📱 the device line).
  A new control goes to the tab of its owner and to no other; nothing in ☰ only hides the interface (that is a key, H). The tabs show
  their icons alone (Anton found the icons clear without names, the same day): the name is the tooltip and the `aria-label`, so a new
  tab needs an icon that reads on its own. Test: `tools/hud.test.mjs` (`PART=menu1`, `menu2`: four tiles, five tabs of icons only, the
  System controls on System only, no control on two tabs, no photo mode).

- **Whatever does not fit scrolls, and nobody keeps a list of what may.** Anton found on 2026-12-04 that the sections of the book of
  finds could not be scrolled. The page stops the browser's touch gestures so that the game has them, and the exception was a list of
  classes (`.scroll`, `.opts`): a panel written later with `overflow: auto` and without the class looked scrollable and was not, and
  the book, the bag, the cards of players and of flights all were such panels. The exception is now a question asked of the element
  under the finger, `scrollsAt` (00_util.js): does it, or anything it stands in, really scroll right now (overflow `auto` or `scroll`
  along either axis and more content than room), or is it a field of text. It is asked once, when the finger comes down
  (99_main.js), never on a move, so a look round the world asks no style of the page. A new panel needs `overflow` and a
  `max-height` that fits the screen and nothing else; no class, no line in the guard. The same on a computer: a panel that takes
  clicks or the wheel is named in `Mouse.free`, so a captured pointer is given back while it is open and the wheel scrolls it
  instead of changing the tool. Tests: `tools/scroll.test.mjs` (the law on plain records; the guard has one question and no
  list), `tools/findspage.test.mjs` (a real finger scrolls the shelves and, on a low screen, the sections; the wheel scrolls them;
  everything that overflows on the screen passes the guard and the view of the world does not).

- **A saved world says how much it weighs, and the number is measured where the record is written.** Anton asked on 2026-12-02 for the
  size on every save and on the World tab of ☰. The weight of a record is taken in `DB.put` (`bytesOf`, `DB.w`), the one door every
  world comes in by, so autosave, a guest's copy, a clone and an imported file all have it with no line of their own; a row of the list
  keeps it (`sz` the world, `se` those who live in it), `Save.size(id)` is the one answer for the list (`Worlds.size`) and for the
  World tab (`.msz` on the copy row), and a world saved before sizes were kept is weighed once when the list shows (`Save.weigh`,
  which neither reorders the list nor touches its dates). A new way to store a world goes through `DB.put` and needs nothing else; a
  new place that shows a count of bytes uses `fmtBytes` (00_util.js), the same units as the traffic of playing together. Test:
  `tools/savesize.test.mjs`.

- **A number in ☰ is named for what it measures.** The device line used to say "game memory N MB" for the budget, which reads as
  memory in use; Anton asked on 2026-12-02 for the memory of the page itself. The 🧠 Memory row of ⚙️ System (`Walk.ramLine`) says, in
  this order and each under its own name: the whole page where the browser measures it (`Mem.page`,
  `performance.measureUserAgentSpecificMemory`, cross-origin isolated pages only), the JS heap where it tells one (`Mem.heap`,
  Chromium), and the game's own count of its budget (`Mem.mb()` of `Mem.budget`: no browser tells the memory of the graphics card). A
  part the browser does not tell is left out, never shown as zero or guessed; a limit and a use are never one number. Test:
  `tools/ram.test.mjs`.

### Input

- **One key has one meaning per context, decided in one table; the on-foot keys are Anton's.** Anton, 2026-12-02: Shift should crouch, no crouching in a vehicle, then Ctrl crouches and Shift runs. On foot Ctrl crouches (C too) and Shift or W
  tapped twice runs; flying, Shift goes down; in a vehicle or on a seat there is no crouch and no run, so Shift is the vehicle's (Drive,
  Plane: down); a tool in the hands may take Shift for itself through `Walk.shiftOwn` (the fire hose sprays), then Shift does not run.
  Every context reads the held keys through `Walk.keyMap` (`src/game/70_walk.js`), never `keys.ShiftLeft` on its own, so a new binding
  or a swap is a row of that table and of its test. A key the browser keeps for itself is not a held key of the game where it can bite:
  Ctrl + a game key is held back with `preventDefault`, and Ctrl+W (which no page can stop outside a Mac) asks before the tab closes
  while Ctrl is held. The help line in ☰ ❓ and the one-time hint name the keys. Test: `tools/keys.test.mjs` (the table in Node, then
  real key events in the page: a crouch that stops at the edge of a platform, a run with Shift and with W twice, Shift in flight).

- **The act lands where its mark is.** A hand that shows what it is about to do (the block to be put, the box of the pickaxe, the cube
  of the brush, the cell and the ball of a blast, the aim of a jet) draws that mark from one pick of the world, at the crosshair, and
  its act takes the same pick, whatever device asked for it: a mouse button, the green button, a controller, a finger on the screen. A
  tap on a touch screen used to act under the finger while the mark stayed at the crosshair, so the blocks went where nothing was shown.
  Where the tap is what sets the mark there is nothing to disagree with, and the place under the finger is taken: free hands choose a
  thing, a thing being placed is pinned. Every tap of the screen goes through `Walk.tapHit` (`src/game/70_walk.js`), which decides it
  in one line; a new hand with a mark needs no word there, a new hand whose tap sets its mark is named there. Test:
  `tools/tapaim.test.mjs` (touches away from the crosshair: the pickaxe of one block and the wide one, the block in the hand, the brush
  and a blast act on the marked cell and leave the cell under the finger as it was; each hand asked for its pick).

### Playing together

- **A guest's clock is the owner's, read from the least delayed message.** The owner sends its clock every two seconds and a guest keeps
  the difference to its own (`Radio.skew`, `Net.skewIn`): the radio plays the same bar on both devices, a horn lasts as long as it was
  held. A message is only ever late, never early, so the difference it brings is only ever too small: the greatest of the last
  `SKEW_N` (8) is the clock, which is the clock filter of NTP (the sample of the least delay among the last eight). Before, every
  message moved the clock, and one that waited two seconds for a frame took the clock two seconds off. The general rule: what is
  measured over a way that can only add delay is read from its best sample, never averaged. Test: `tools/skew.test.mjs`.
- **A message over a link that is gone gets an answer.** A device that hears a link it does not have says so over the same relay
  (`Net.rlIn`, `src/game/81_net_sync.js`), and the sender closes its end at once: the reset of TCP (RFC 9293, 3.10.7.1). Without the
  answer the sender talks into nothing until its patience ends. Test: `tools/rlbye.test.mjs`.
- **What belongs to the whole world is one for every player and has one author: the owner of the world (admin).** Anton, 2026-12-02:
  the weather is the same for every player and only the admin changes it. The weather follows from the seed and the world clock
  (`src/game/25_wx.js`), so the clock is part of it: the time of day (🌙 jump), the pace of the clock and the weather chosen in ☰ are
  changed on the owner's device only (`Net.admin()`, `src/game/81_net.js`), travel inside the owner's clock message (`Net.clockNow` /
  `clockIn`, `wx`; the 🐾 creatures of ☰ → World likewise as `cr`) and are saved with the world's clock (`Ent` row `clock`, `src/game/76_life.js`), never on the device. A guest's
  controls for them are shown as they are and locked (🔒, a tap says why); a guest's request is ignored by the owner, who answers with
  its clock. A new world-wide setting goes the same way: a field of the world, sent with the clock, guarded by `Net.admin()`.
  Test: `tools/wxnet.test.mjs` (two devices see the same sky in every weather; a guest's choice, 🌙 and pace change nothing;
  the creatures follow the owner), and the browser part of `tools/net.test.mjs`.
- **What another device sent is not HTML.** A string of another device comes in by one door that knows what it may be, whoever sent
  it, the owner of the world included: the animal of a player is one of `NET_ZOO` or nothing (`Net.zIn`, `src/game/81_net.js`), a name
  is cut to 24 characters where it comes in and escaped where it is printed (`Net.label`). The animal was checked wherever a guest or a
  friend sent it and taken as it came from the owner (the welcome, the change of a guest's own animal), and the menu prints it into the
  page: a changed copy of the game that owned a world could put its own markup into the page of every guest. A new field of a message
  that is ever shown gets its door in the same commit. Test: `tools/netsafe.test.mjs` (the door, a guest under a hostile owner, the
  label, and no line that stores an animal of a message past the door).
- **Only causes travel; whatever follows from them by rule is worked out on every device.** Anton, 2026-12-02: the builders work
  deterministically, so their work need not be synced between the players (he saw the traffic grow during repairs). A player's edit, a
  crash, a decision that needs a search on one device (a way along the roads) are causes: they travel once, stamped with the world tick
  (`Lock`, `src/game/71_lock.js`). The consequences (every block the builders put back or carry off, `src/game/79_fix.js`) are stepped on
  each device from the same inputs and never sent: writes made under `Net.det` do not enter the edit stream (`Land.set`, `src/game/32_land.js`).
  The same holds for every inhabitant (Anton, 2026-12-02: each lives by its own deterministic rule; while a player acts on it, it follows
  that player's input, and only that input travels; after they part it goes on by its rule and nothing is sent): the device of the player
  who acts on an agent makes its decisions and stamps them (`Lock.ev`), the others replay them, a late one steps only that agent back.
  What a rule needs to know must be known everywhere: the debris a crash put down travels as one bit of the crash's own edits (top bit of
  a cell's palette index in a `'b'` message, `Fix.deb`). Something too big for an event (the builders' list of work: tens of thousands of
  cells) is never sent whole: the event carries its hash, and each device works it out and checks it; only a device that cannot (it came in
  during the work) asks for a copy once (`Lock.want`, `'Lj'`/`'LJ'`). Every kind of message is counted (`Net.tl`, bytes and messages in and out).
  The body of a Lock agent (the builders' works truck) is drawn by every device from the agent and is never also sent another way: a
  traffic row of the owner turned the guest's truck into a car of the lane and the crew vanished with it (`Net.trSkip`). A way along the
  roads travels as its corners only (`Lock.way(pts, e)`).
  A block id is each device's own (the palette grows in the order a device meets colours, `Land.bid`): whatever is compared or sent
  between devices names a block by its palette entry (material and colour), never by its id. The builders' list hashed by ids differed
  now and then on the guest (`Fix.hashL` by `Fix.bk`; a copy carries a palette of names, `Fix.toBytes`/`fromBytes`).
  Test: `tools/netfix.test.mjs` (two devices, a house blasted by the owner and then by the guest: the mended blocks are the same cell by
  cell and the generator's again, both draw the parked truck and its crew at one place, not one `'b'` byte and no copy asked for while the crew works, the builders' agent under the byte budget
  of `tools/netfix.budget.json`, a ratchet that may only go down; the bytes a second of every kind of message are printed).
- **Every device builds the same world from the same inputs; a device only decides who makes a piece, never what it is.** Anton,
  2026-12-02: furniture in a garden with no house round it (a guest saw the furniture of the outbuildings standing in the open garden). Everything that
  shapes the shared world comes from the world itself: the seed, its options (`Land.opt`, the seed string) and the owner's save (the
  blocks of the home lot, edited chunks, furniture rows); never from a device's own settings (the start screen's `P`, memory, quality,
  the number of cores). Work handed to a worker thread is work the worker has every input for: a worker's land knows the seed and the
  options but not the lot blocks, so a column over any part of the home lot (`Land.lotCol`, the whole lot, which is deeper than a slot
  of the street) is made on the page, and a worker asked for one refuses it (`bad: 'lot'`). Tests: `tools/lotw.test.mjs` (every block
  of a deep lot with outbuildings, as the owner and as a guest built from the owner's save, with the workers on; the furniture of the
  outbuildings stands under their roofs) and `tools/genw.test.mjs` (a worker's column equals the page's, block for block).
- **What comes to be later goes the way of what was there at the start.** Whoever joins gets the world as it is at that moment; whatever a
  device adds after it needs a message of its own, and a device that hears of a thing it does not know makes it, never drops it. The
  pets of a new home settle as the ground of its lot comes, and an animal can be put from the catalog at any time: rows with an unknown
  animal of the household were left out, because such animals "come with the world", and a guest who was faster than the ground never saw
  the cat and the dog of the house (`Net.faIn`; red on three runs of `net` of three on slow runners, 2026-12-26). It comes in its own
  colours, and one that left the list of this device since (its player rides it) does not come back by the rows of another (`Net.faOwn`).
  Test: `tools/netpet.test.mjs`.
- **One vehicle lives on one device: the device of whoever sits at its wheel** (else of the player nearest to it). Anton, 2026-12-02:
  players should be able to get into one car too. Its physics, its seats
  and the townsfolk in it are kept only there; every other player sees it in that player's poses and rides along in a seat that device
  books for them (`Net.crewIn`, `Net.paxTick`, `src/game/81_net.js`). When that player leaves it with other players aboard, or another
  player takes its free wheel, all of it goes over (`Net.give` / `Net.hand` → message `vh` = `Town.row` + who sits where → `Net.vhIn`):
  nobody is thrown out, nothing is left behind, and no two devices ever drive one vehicle. Vehicles that every device makes for itself
  or that belong to another system (route buses, taxis, trains, ferries, planes, dragons, beasts) do not go over (`Net.handy`). Any place
  a townsperson may take is a place for a player too (the rear seat of a bicycle, the second saddle of a horse, the stern of a boat), and a
  free wheel can be taken from a passenger seat (`Drive.wheelFree` / `Drive.wheel`, alone too). Tests: `tools/share.test.mjs` (one page,
  both sides played), `tools/pax.test.mjs` (two browsers).

### What the world mends by itself

- **The builders mend what people built and share, never nature.** The builders mend only roads, houses and the infrastructure
  (bridges, rails, stations, lamps, poles, stops, fences), never nature: sand, soil, snow, water, plants. A cell is theirs when its
  generated block is not nature's (`Land.nat`: anything outside `LAND_BUILT`, trees included) or when it is the ground that holds a
  built thing up: the bed of a way (`Fix.way`) or the ground below a built block of the generated column (`Fix.roof`). Nature's ground
  anywhere else (a pit on a beach, a crater in a meadow, the lawn of a neighbour) stays as the player left it, and nature's blocks
  lying there are not carried off; a site whose list comes out empty sends no truck. The player's own lot is never theirs. One
  predicate says it: `Fix.mends(x, y, z, id)` (and `Fix.clears` for fallen blocks); the work list, the tests and any system that asks
  what of the shared world was damaged use it, never their own copy (the police judge offences by their own narrower rules: a house
  wall, a tree set on fire, a car blown up).
- **A repair grows from what stands: no block is ever set in the air.** A hole is filled only when a cell it shares a face with
  stands already: an intact one, or one set in an earlier round of the same job. So a wall rises from its foot, a bridge deck grows
  from its piers towards the middle, a roof from the walls, and at no moment does a block hang. The order is made once per job from
  the work list alone (`Fix.grow`, breadth-first from the intact rim in bands of `FIX.band` cells, on what rests on a block before
  what only leans on one; each round gives every builder one cell, a builder with none in a round waits), so every device builds
  in the same order. A beginning nothing leads to (a lamp whose pole fell with it) is counted (`job.loose`), not hidden. The same
  holds in the hands: a builder does not set a block whose support is another builder's and not set yet (`Fix.held`), and for the clock
  that writes what the builders are late with (`Fix.work`): each of them is late by his own time, so their shares are not at one place
  of the order, and a block waits as long as somebody whose cells come before it is behind. An order made for a common pace holds
  only while the pace is common; whoever writes out of step asks for the support itself. Prior art:
  the TERMES builders (Werfel, Petersen, Nagpal, Science 2014: a structure is only extended where the new block is supported and
  reachable), the build front of NASA's ARMADAS, the rule of Dwarf Fortress that a construction needs an adjacent supported tile.
  Tests: `tools/fixgrow.test.mjs` (a wall, a deck between piers, which the old order by height fails, a tower, a hollow house, 300
  random bodies, a crater of 310 000 holes, the clock behind builders who are late by different times), `tools/fixhand.test.mjs` (in the game: no block set without a standing neighbour).
- **The builders work with their hands; nothing flies.** A block gets to its place in a builder's arms: an armful lifted from the
  heap the blast left (`Fix.lift`: the fallen block leaves the heap when he takes it) or taken from the bed of the truck, carried on
  foot, set where his hands reach (`Fix.within`, `FIX.reach`); debris goes the other way, into the truck. What is higher than his
  reach he sets from his stepladder, an item of the catalog as tall as the work needs (`stepladder`, sized by `Lib.sized`, stacked in
  pieces when taller than one model); a ledge on his way he takes by the same ladder. He stands where no block belongs
  (`Fix.stand` asks the generated column), so the wall never closes on him. The clock of the site stays the authority all devices
  agree on: where nobody watches, or where hands cannot get in time (no place to stand by the block, no way to it), the block is
  set by the clock `FIX.late` seconds after it was due, and those are counted (`Fix.far`) next to the ones set by hand
  (`Fix.byHand`). The time a job takes is the time hands need (`FIX.hand`, `FIX.trip`), not a number picked for the clock. The
  builders on foot belong to the row of their truck in the register of everything that moves (`MOVERS`: `works`), with its debt:
  no agent of their own yet. Test: `tools/fixhand.test.mjs` (a blast on a house
  wall 7 m high: every block a builder sets is within his reach, none flies, none is set in the air, the high ones are set from a
  ladder, nobody stands inside a wall, the truck leaves and the site closes). Open: a fifth to a quarter of that wall (its top and the
  roof behind it) is still set by the clock, because a builder finds no place to stand by those blocks; a scaffold or a walk on the
  finished part of the roof is the cure, and the bar of the test (40 %) comes down with it. A place a builder found no way to is
  not tried again for the next block of the job (`o.bad`), and the time he waits for an answer of the way search is not taken
  from his share (`o.lag`).
- **Made or wild is read from a record of the generator, never from a band of coordinates.** Found 2026-12-03: by the sea the builders
  filled a pit a child dug in the sand beside the house. The rule above was already there, but "a lot" was written as a formula (the
  whole strip along the home street the neighbours' lots stand in, built on or not), so a beach inside that strip counted as made
  ground. Whoever asks whether a place is made asks the record that made it: a way is `Terr.at` → `T.rd` (and the home street), a lot
  is a slot somebody built on (`Terr.built` → `Land.slot`, `Fix.lot`), a built block is `Land.nat`. Land that merely lies between,
  beside or inside the reach of made things is the wild. A lot by itself is no reason to mend its ground either (only what stands on
  it is built); it only says a fallen tree or a heap of earth is in somebody's way (`Fix.paved`). The same holds for every system
  that sorts the world into made and wild (repairs, police, road clearance, spawning): one predicate over records, no second copy
  of an area formula. Test: `tools/fixnat.test.mjs` (the rule on single cells; a pit blown in the wild with a town around it: empty
  list, no truck, the pit stays; a blast on the road: the road and its bed come back, the wild ground beside it does not; a seaside
  world: of tens of thousands of cells of nature's ground beside the house, told apart by the generator's records and not by `Fix`,
  none is the builders', a neighbour's wall and the ground under it are, an empty slot is not a lot; a pit dug in the sand with the
  pickaxe closes with an empty list, no truck, and stays).
- **Made ground is a property of the type of the block, said once by whoever lays it.** Found 2026-12-03: the builders left fallen
  earth and trees on the lanes of a village and did not mend a pit in them. A lane of trodden earth is of the material of the
  meadow, and the rule fell back to the material ("earth and sand are nature's"), so the 4 034 cells of lanes of one village counted
  as the wild. Whether ground is made is not a question of its material and not of where it lies: the generator that lays a surface
  for people says so for the type of that block (`madeId` in `32_land.js` → `Land.made[id]`, one byte per type, next to
  `Land.nat`), and `Fix.wild` asks that table before anything else. The settlement plan says it for its streets, sidewalks, squares
  and lanes (`P.sf` in `Settle.plan`). A type nature has under one of its names can not be made ground too (`Land.clash` counts
  such a claim; the two must not share a type, a type of its own is the cure). The same change took the last band of coordinates
  out of `Fix.way`: the home street is asked for its surface (`Terr.road`), as every other way is asked for its record. A new
  kind of made ground (a towpath, a playground, a platform of earth) is one `madeId` where it is laid, never a new condition in
  `Fix`. Test: `tools/fixnat.test.mjs`, part "settlement ground" (9 038 cells of lanes of a village: a fallen block is cleared
  from every one and every one is mended; of 18 338 cells of the wild between them none is; no clash).

- **Damage is counted from its first block, whenever it is first noticed.** A crash writes one command and tells the builders of its rows
  as they come (`Fix.rec`). Rows that lay on ground where nothing counts were dropped, and when a later row opened the site it began
  from that row: 29 blocks of a tree of 4 491 felled across a street were on no list and stayed on the grass. The first site of a
  command now takes the command from its beginning. Test: `tools/fixtree.test.mjs` (nothing of the tree is left).

### Plants under feet and wheels

- **Every press on plants is transient and grows back to the generated land.** Feet, tyres, the body of a vehicle, a mushroom knocked
  over, a plough, a mower, a snowplough: whatever flattens plants or prints bare snow, sand or mud writes a record per cell
  (`Grass.mark`, 79_grass.js) and nothing else. A record changes the column in place (never an edit, never saved as one), and its
  state is a pure function of its time and the world clock (`Life.T`): one plant cell back per `GRASS.grow` (a minute), a tool mark
  after `Till.life`. When the time is up the record is gone and the column is block for block what the generator makes of it. No
  system may add a mark that does not run out, and none may keep the trodden state by other means (a separate map, an edit, a
  colour baked into the column). Only a chunk the player edits keeps what it has (`Grass.lift` puts the generator's plants back first).
  Test: `tools/trample.test.mjs` PART=canon (feet, a tyre, a body, a plough and a mower on one strip; after their whole life no
  record is left and every column equals a fresh generation of it), PART=feet (a trail grows back one cell a minute).
- **A mark lies on top of the world, it is not a change of it.** The steps of the last minute are in the columns, so the land differs
  from the generator for that minute, and between two devices for the moment the cells are on their way. Whoever compares the land
  (with the generator, with another player's, before and after an undo) sets the marks aside first: `Grass.heal()` runs every record
  out at once, as the world clock would. A test that counts blocks does so before it counts (boom, lotw, net).
  Test: `tools/trample.test.mjs` PART=canon (marks of every kind, `heal`, then every column equals a fresh generation).
- **A mark keeps the form of its ground.** A print changes the colour of a ground block and what grows on it, never its form. The
  surface of a road that climbs is cut into shaped blocks (10_shape.js); whatever swaps a block for a twin of itself (trodden, and
  any later state of the same block: wet, burnt, frozen) derives the twin from the block the shape is cut from (`Shape.base`) and
  cuts it to the same shape (`Shape.id`), and asks every rule about the block (does it take a print, for how long) of that base, so
  a slope answers as the whole block does. A twin made from the material and the colour alone is a whole cube: on the slope of a
  dirt road it stood up under the feet of whoever walked there and blocked the way until it grew back.
  Test: `tools/trodshape.test.mjs` (the twins of every soft ground cut to shapes; on generated worlds every shaped cell of the
  dirt roads stepped on keeps its walkable top, and the column is what it was after the marks ran out).
- **A plant is trodden whole, and water closes where it stood.** What is trodden is the plant from its root to its top, however tall
  (`GRASS.tall`, more than any stack the generator makes: a reed on the bed of a lake is taller than one on the bank by the depth). A
  part cut off at a fixed height leaves the rest in the air, and what has no root is drawn as a cube. And a plant in a lake has no room
  of its own in the water: a cell it takes up holds the still water round it (`Land.still`: from a side, through the other plants of the
  clump, never through a bank, no higher than the water stands), so the cell is water wherever the plant is not: in the land once it is
  trodden down, and in the copy the mesher reads when the blades draw it. A new system that takes a plant out of its cells (drawn in
  another way, cut, eaten, burnt) asks `Land.still` what stays there, never writes air. Voxel games keep the same law as a state of
  the block (a waterlogged plant leaves its water behind); here it is asked of the water round it, so a lake that is
  drained or rises needs nothing more.
  Test: `tools/reedway.test.mjs` (a walk three cells wide through the reeds of real lakes: nothing hangs, no cell of air under the level
  of the lake, neither after the walk nor round the stems that stand, and all is as it was once it has grown back).
- **One contact path for everything that touches the ground.** Wheels (`Grass.roll`) and feet (`Grass.feet`) go through the same
  `mark → show → regrowth`; the list of who walks (`Grass.each`: the player, townsfolk, workers, police, pets, wild animals) is one
  list for the picture (bending) and for the trails. A walker tramples when it is heavy enough (`GRASS.heavy`, its height), not by
  kind; a new kind of walker or vehicle joins by being in that list or in `Town.cars`, never by a path of its own. The player's own
  marks go to the other players (src 1), everyone else's are made by each device from the same deterministic movement.
- **A stem bends as one rigid piece about its foot.** Plants bend away from walkers in the vertex shader (VS_MAIN), worked out once per
  stem from its root, as responsive grass in games does per blade (Jahrmann & Wimmer, *Responsive Real-Time Grass Rendering for
  General 3D Scenes*, I3D 2017; Sucker Punch, *Procedural Grass in Ghost of Tsushima*, GDC 2021). The mesher writes each plant
  vertex's height over its root (wind byte 16 + level, up to `PLANT_LV` = 12; the padded chunk copy reaches `PADB` = 12 cells below
  the chunk so a stem across a chunk's floor knows its root) and the corner of its cell, so every vertex of a stem gets the same
  rotation: cells stay cubes, stay stacked, keep the stem's length, and the foot pivots on its edge towards the walker without
  lifting off. (This is the picture of the plants that still are cubes: those that hang from something and the lot in the start screen.
  A rooted plant is a blade, next section, and leans as one arc.) Never displace plant vertices one by one (that shears the voxels). Test: `tools/trample.test.mjs` PART=bend (the
  real shader through transform feedback: distances kept, the foot's edge fixed, near-chunk records bend like vertices) and
  PART=pad (a reed across the chunk floor; Rust and JS meshers give the same bytes).

### What gives way to a body does not hold the eye

- **Three things meet the land: a body, a wheel and the eye of a camera, and one rule says what gives way to them.** A rooted low plant lets
  a body through (`Land.solid`). A plant of any kind and a small mushroom give way to a wheel (`Land.yields`; `Crash` asks the same), and
  what gives way to a wheel does not hold a camera either (`Land.eyeRay`). Walls, trunks, crowns, rocks and the ground hold all three.
- **Every ray that places a camera is `eyeRay`**: the camera behind the back and the way over the head (`Walk.third`), the same view in the
  picker of saves, the film of a ride (`Cine.free`), the followed person (79_who.js), the mirror of one's own look (79_me.js). `raycast` is
  for a finger that points at a block: it meets a stalk. A new camera asks `eyeRay`, never a list of materials of its own. (Reeds and
  flowers were walls to the camera: in ten seconds of walking along a pond it flew up to the neck of the player eighteen times and back.)
- **What is drawn as a thin plant is a thin plant for the feet.** A glowing flower stands on a pale stem of mushroom flesh; the stem is part
  of the flower (`Land.stem`: up to five cells of it on the ground, a glow over them and no cap over the glow), for the feet, for the trail
  (it lies down whole, and grows back with its head on, never a stem alone) and for the blades. As blocks the stems were steps, and the eye
  hopped over each flower of a wood.
- Built on: the collision geometry of a camera is its own, without the small things (Haigh-Hutchinson, *Real-Time Cameras*, chapter 8);
  the camera channel of Unreal Engine that foliage ignores.
- Test: `tools/eyeway.test.mjs` (a walk through the reeds of a pond into a field: the distance of the camera does not change; a wall behind the back holds it; a
  walk through the flowers of a wood: the feet stay on the ground, the flowers lie down, grow back whole and end as they were) and
  `tools/blade.test.mjs` PART=6 (the land and the blades name the same stems in four kinds of land, and a mushroom still stands).

### Grass is drawn as blades, by the height its ground gives it

- **The world is blocks; what grows out of the ground and is thinner than a block is drawn as itself.** Grass, moss, corn, reeds and
  flowers are curved blades (`Blade`, 23_blade.js); trees, bushes, hedges, mushrooms, bales and the ground under it all stay blocks. A kind
  of blade is a row of `BLADE_K` (how many in a cell, width, lean, stiffness, head, petals); a new low plant is a new row, never a mesh or a
  shader of its own.
- **The blades are a picture, the cells are the truth.** The land keeps every plant as a stack of plant cells, so the generator, the trails
  of feet and wheels, the plough, the mower, the crops and the saves know nothing of the blades. One rule says which cells they stand for: a
  stack of plant cells with a root (`Land.holds`), and a glowing flower with its pale stem (`Land.stem`). `Blade.strip` takes just those cells out of the
  mesher's copy and `Blade.scan` writes just those down as records, so nothing is drawn twice and nothing is lost; a plant that hangs in the
  air stays a cube.
- **Height is a function of the place and the ground.** A stack is as tall as its cells (rye, reeds). The turf between them has the height its
  ground gives it (`Blade.turf`, a pure function of the ground, the place and the seed): moss under trees 3 to 7 cm, a mown lawn 6 cm, a
  meadow from 6 cm up to the tussocks it rises into, steppe and sedge 10 to 60 cm, standing rye 1.2 m. It changes smoothly from cell to cell,
  and it spreads a little over the edge of its cell, so two grounds meet in a ragged line. Where somebody has just walked it lies.
- **One light, one wind.** A blade is shaded by the main fragment shader with the material fixed (`#define BLADE`), so lamps, weather,
  shadows and the glow at night are those of the blocks round it; it leans by `waveAt`, `gustAt` and `uPart` as everything else does. The
  sods under the blades take the light of the blades, sides too: a step of one block in a meadow is no bright line.
- **Both renderers grow the same blades.** What a mesh leaves out is decided once, when a column is meshed, and either renderer may draw the
  next frame (WebGPU leaves a frame of the big map, of VR on two halves or of a saved picture to WebGL2, and falls away when a device has no
  adapter). So whether a plant is a cube or a blade never depends on the renderer (`Blade.live`), and everything a mesh may hold has a door in both:
  `VS_BLADE` and `WGSL_BLADE` (23_blade_wgsl.js) take the same records, the same table of kinds, the same lens (`Blade.lens`) and the same wind
  (`WIND_GLSL`, `WIND_WGSL`). A change of one is made in the other; `tools/wgpu.test.mjs` compares the two pictures of a meadow.
- **Fewer and wider with the distance, never gone in a frame.** The number of blades of a cell falls continuously with the distance and
  the quality (`BLADE.full`, `pow`, `dens`), what is left out is made up for by the width of what stays, and no blade is thinner than a pixel.
  No vertex is stored: 8 bytes a plant or a cell of turf, about 200 of them a column.
- Built on: Wohllaib, *Procedural Grass in Ghost of Tsushima* (GDC 2021); Jahrmann & Wimmer, *Responsive Real-Time Grass Rendering for
  General 3D Scenes* (I3D 2017); Cook, Halstead, Planck & Ryu, *Stochastic Simplification of Aggregate Detail* (SIGGRAPH 2007).
- Test: `tools/blade.test.mjs` (every plant cell of real lands is a blade or a cube and never both; a flower and a mushroom told apart; the
  order and the smoothness of the heights; a leaning blade keeps its length; the number of blades is continuous).

### Where water may show

**Rule.** Moving water shows only where the column over the still water is open. A wave never rises through a solid voxel (a pier deck or
its posts, a seawall, a rock, a boathouse, the sand of a beach, ice): under a solid it stays below it, and over a solid it gets only by
running up the front and spilling over the top edge, then draining back. The same rule keeps a frozen sea still (ice stands in the surface).

**How.** The wave sheet (`src/game/23_sea.js`) used to know only a coarse depth field (8-cell texels), so its columns were drawn through
anything the voxel world put there. Now `Sea.mask` keeps a per-cell mask of the solids over the still water in a 256×256 window around the
player, read from the exact voxels of the loaded columns (`Sea.mblock`, read again whenever `Land.set`, `clear`, `regen` or `meshChunk` bump `col.sv`, and sent to the GPU at once): the lowest solid,
its top, the room over the top up to the next solid, and the way to the nearest open water (`Sea.reach`, a brushfire from the open cells). `VS_SEAC` clips every
column to it and computes the run-up from the wave at that open cell: against a steep face the reflected wave climbs 1.35× higher, a breaking
wave runs up a beach as swash (half its unbroken height); 2/3 of the head above the edge flows over it (the critical depth over a weir),
thinning as it spreads and arriving later the further it runs. The spill is one water level for the whole top, measured from the crest
(the edge it pours over), so a post, a rail or a rock standing on a flooded top sticks out of it or is just awash, never carries a pillar of
water of its own, and up a slope the sheet ends where the sand rises over it. `Sea.h`, `Sea.lift` and `Sea.spill` are the same rule in JS, so everything
that floats or swims sits on the water that is actually drawn.

**Applies to** every system that draws or places water over the voxel world: the sea sheet, floating animals and boats (`Sea.h`/`lift`),
swimmers, and any future moving water (rivers, floods, tides) must consult the same mask instead of a depth or height field alone.

**Test.** `node tools/seawash.test.mjs`: in a storm the drawn columns are read back from the GPU (`Sea.peek`) and none may contain a solid
voxel of a loaded column; the pier deck gets wet and dries again, the beach gets swash, a calm sea leaves the deck dry, and the JS mirror
agrees with the drawn columns. `tools/iceplay.test.mjs` part 5 checks the frozen sea under the same rule.

### The water of the world is what the land holds

**Rule.** Every column has its ground and its water level, and the game fills it up to that level; so water is right only where the land
around holds it. Three things follow, for every generator that sets a level or moves earth:

- **The water level is a field without a jump.** Where two levels meet (the basin under the cliff of the home stands 40 cells under the
  world), the level goes from one to the other a cell at a time, and the land of that rise stands over it: a rim all round the basin. A
  step of more than a cell between two wet neighbours is a wall of water, and a wall of water is a fault of the generator, never
  something to dress up.
- **Water that a bank holds over lower land has an outlet, and the outlet is a stream.** Where the water of the top stands against the
  rim of the basin, it leaves through a notch in the bank a cell under its level and runs down the rise by the one rule of running water
  (`Terr.flow`, as the stream of a waterfall): steps of a cell, to the water below or to a pond the ground holds (`Terr.outlet`, one per
  `OUT_G` cells of the line at most, the deepest place first; a hill in the way holds the lake by itself). The stream's water is its
  own: between banks, whatever the level of the place it runs through, never uphill.
- **An earthwork makes no water and lets none out.** A way whose cells lie under the water level of their place and under no deck is
  drained, and the inner half of its skirt is a bank a cell over that water; any other land an earthwork takes down, dry before it,
  never goes under the water of its place, so the bank that held a lake still holds it. "Dry before it" is the land as the earthwork
  found it, not only as nature made it: a levelled lot over the shallows that the skirt of a cutting then dips into stays dry (measured
  against nature alone, half of its columns were drained and half flooded, water over dry land along a line). A levelled place is
  drained only when it is itself what lies under the level. A settlement keeps the law of a way (`Vill.dam`, worlds since `SET_DAM_GW`):
  where a street of a town of the basin runs out through the rim, under the level of a lake of the top, the ground of the town is
  drained and the lake stands behind a bank a cell over it, which falls away to the bed (before it the lake lay over half of the
  street and stood beside the other half as a wall 40 cells high; `water:seam`, the world "cliff + lake"). A deck stands over its water: where the heights held
  at the ends leave a road under the level, it is no bridge but a way between banks. And whoever shapes a road after its heights
  are settled keeps what a junction holds: a span with a held point (`r.hd`, `Span.force`) is no pontoon, whose deck comes down to
  the water (`Span.pick`, worlds since `SP_HELD_GW`): a dirt road and a loop crossed on the level 7 cells over a river, the pontoon
  took the road down through the bed of the track and the track lay under water there (seed 2096413595 river + mountain at
  -2795,3031; `tools/railx.test.mjs`, the named faults).
- **A watercourse and a way meet by plan.** The stream of a waterfall ends in its pond before the earthwork of a way, as it does before a
  lot, a street or a settlement (under a deck it runs on); a river and a sea are crossed on decks.

**Why.** Anton found water with a wall at a road right behind his house, and a lake cut along a straight line 284 m from it, and asked
that where two levels of water meet the water should run down the step as rapids instead of standing as a wall. Both were one
thing: the water level was 60 on the top of the cliff and 20 in the basin under it, and it jumped. At the home a road under the cliff
reached with its skirt over the edge, took the land of the top under the level of the top, and the cut filled: a wedge of water ending
in a wall at the asphalt. 1400 cells from the home, where the basin fades back into the world, the jump ran along a straight line: water
and its bed (a river bed lies 7 cells under its level, whatever the level) stood there as a wall of 40 cells, behind a thin bank that the
waters of the place cut through. The same scan found roads on low plains a cell under water (1283 columns in that world), decks of
bridges under their lakes, a crack of a rift filled to the brim where a fading sea moved its floor by a hair, and a brook that ran into
the skirt of a road and lost its water there. The model is the one of hydrology-based terrain (Génevaux et al. 2013, *Terrain Generation
Using Procedural Models Based on Hydrology*; Peytavie et al. 2019, *Procedural Riverscapes*): water sits in basins, its surface is
continuous along a flow, and levels change at rapids and falls; and of road drainage practice (a way is kept out of standing water:
embankment, cut with drained side slopes, or a structure over the water; TxDOT *Hydraulic Design Manual*, bridge/culvert determination).

**Applies to** `Terr.nat` (any new level: a mountain lake, a canal, a reservoir comes with the land that holds it and a stepped way
down), `Terr.at` and every earthwork hook (`Span.lay`, the road to town, pads of settlements, airports and ports), the profiles of ways
(`Span.prof`, `Rail`), and whatever traces running water (`Terr.flow`).

**Test.** `tools/water.test.mjs` scans 4.5 million columns of eight worlds (the world of the remark, cliffs with a sea, a lake and a
river out to the far ends of their basins, plain worlds) for water an earthwork made (a wet column that nature has dry), hanging water (a
water column whose neighbour's ground and water both lie more than a cell under its surface), ways under water, and brooks without their
water; PART=cut and PART=seam hold the two remarks as reproductions on the world version before the rule (592 columns of made water with
53 hanging over the road; 102 hanging along x = 1460).

### Connectivity of the land

**Rule.** Every place where people live can be left and reached on foot. Wherever a lot (the home, a lot of the street, later a lot of a
village or a town) stands on a rim that drops in a sheer face (more than a step, `STEP` = 2 cells, from one cell to the next) to land or
water, the generator builds a way down by construction, as part of the world: a stair down the face, its style from the land (timber on posts,
masonry with piers in dry lands, red lacquer under sakura, bamboo in the tropics), cut into the rock where the face stands out, ending on the
ground below or on a landing stage on the water. Never a check afterwards that removes or flags what is unreachable (a critic), never a
teleport or a special button. Anton, 2026-12-02: a cliff behind the lot needs stairs down.

**How.** `Terr.stairs` (`src/game/35_stair.js`, worlds since `GENV.gw` 65, `STAIR_GW`) plans a half-turn stair beside the home's lookout deck
on a cliff (also on a rocky island) and one in every street slot along the cliff rim, so no lot is more than half a slot (≈ 18 m) from
a way down. A plan is a pure function of the seed and the heights (`Terr.at`): the rim under each cell of it, flights of at most 12
risers (one cell up, two along) between landings, at least 12 cells between two floors over each other (9 cells of headroom), the foot where
the ground or the water lets a person stand, an exit ramp down to it. `StairGen.draw` builds it with the land (`Land.gen`) in the `made`
phase, so nothing wild grows on it or on the way to it. It is the most compact switchback (Galin et al. 2010, "Procedural Generation of
Roads": where a slope-cost path meets a sheer slope it turns to switchbacks); the flights keep the building rules for stairs (IBC 1011, UK
Approved Document K).

**Applies to** every generator that puts lots or paths on land of several levels: a new kind of rim (a terrace of a village, a quay, a
retaining wall of a town on a hill) gets its way down from the same planner (`Terr.stair`), not a stair of its own.

**Test.** `node tools/descent.test.mjs`: worlds on every kind of cliff (over the sea, a lake, a river gorge, a valley, a rocky island,
with and without neighbours, in a forest) are walked on their voxels (a step up of at most 2 cells, any step down, swimming at the water
surface, 9 cells of headroom) from everything below the rim; every point of the rim within a slot and a half of the home must be reached
within 520 cells of walking. The stairs are the same in a fresh copy of the game. `GW=64` shows the worlds before the rule (no way down).

### Underground: a cave is a network a person can walk

**Rule.** What the real world has belongs in the generator as a rule over one of its few mechanisms (a height rule, a sparse grid, a carved
volume, a traced liquid, a field isoline: [LANDFORMS.md](LANDFORMS.md) is the catalogue and says which), never as a prop or a one-off. For
the underground this means: a cave system is one network grown by one method, a pure function of the seed and its cell, that never changes
the heights above it (roads and towns are the same with and without it); a person can walk from its mouth to every chamber and to the foot
of its pit (steps of at most `STEP`, 9 cells of headroom); and its water never hangs: a pool lies in a basin below the floor around it and
only where no passage leaves downwards.

**How.** `Terr.karst` (`src/game/31_terrkarst.js`, worlds since the gate `KARST_GW`), after Paris et al. 2021 ("Synthesizing
Geologically Coherent Cave Networks"): nodes of a jittered grid on inception horizons, links whose cost is the length times the tightness of
the rock and less along the fractures of the massif, one Dijkstra from the spring on the hillside, the network = the cheapest ways of the
pit and the chambers to that spring. The result is the same list of spheres every cave is (`Terr.caves`), so `Land.gen` carves all caves
with one code; a sphere may carry a basin (a lake, a stream, a plunge pool).

**Applies to** every new thing under the ground (an ice cave, a mine, a cenote): spheres with basins through `Terr.caves`, not a carver of
its own.

**Test.** `node tools/karst.test.mjs`: the same systems in a fresh copy of the game asked in another order; inside the cell and the world,
away from the home, one network; on the voxels of the land a walk from the mouth reaches the pit and every chamber, the pit sees the sky,
a lake holds water, no cave water has air under or beside it; the heights are the same after the systems are made; arches are sea caves,
skylights reach the surface.


### The caves have no end

**Rule.** Whoever walks into a cave never comes to its last wall. The systems of all cells are one network: a border between two cells is a
record (the same gates, the same heights) both sides read, so a passage that leaves a cell goes on in the next one. What makes a long walk
worth it follows a rule too: halls next to each other, also across a border or a corner, are never of one kind; stretches of bare dark rock
and stretches full of light take turns; and somebody lives in every hall. Nothing down there is dangerous.

**How.** Worlds from `DEEP_GW` on (`Terr.deepMake`, `deepShape` in `src/game/31_terrkarst_deep.js`; older worlds keep the single systems of
`karstMake`). The method is that of "a cave is a network" (Paris et al. 2021), with six laws on top:
- *One sheet.* A node lies on one horizon, the lowest of them given by the place alone (`deepY`), never more than one above a neighbour; so no
  floor falls in on another passage, and gates always meet. The deep is dry under the level of the sea; the rock beside open water stays whole.
- *Under what people built.* Under a town, a road, a pool or a tunnel the sheet keeps to its lowest horizon, and the vault of a hall stays
  under the floors of the town's own underground (`UG.F`).
- *The ways stay open.* The middle of every passage is a line (`c.ways`). Dripstone keeps two cells off it (`Land._deepWay`), and a body in a hall
  stands clear of every passage that comes by (`F.wayD` in `32_land_hall.js`).
- *Gorges.* A passage leads round a gorge with lava on its bed and crosses a dry one on a causeway from wall to wall (`deepRift`); a brook is one
  cell deep and runs only where the floor is level, so its banks can be stepped over; no way hangs in the air over a hollow of the land.
- *Nobody's ground.* A cave opens to the sky only where the ground is nobody's (`Terr.held`): not on a field, in a pen or on the way of its
  flock, under a road, a trail, a lift, a mill or a giant tree, along the whole stretch that has no rock over it (`deepRoof`). What stands there
  is settled first and never asks the deep back; what is placed after (small trees, lairs, odds) asks `cavOpen`.
  A slab of tilted rock hangs over a room: the caves count from the ground under it (`deepAt`), not from its back, and no way out opens there.
- *Rock over a cave, or the sky.* A roof of less than four cells falls in (`Land._caveFall`): a gallery that comes near a slope opens in one
  piece. Which columns are open is told by the smooth shape of the walls and a lone column goes with its neighbours, so no crust full of
  holes and no stone in the air is left at the edge.
- *Kinds by a tiling.* A quarter of a cell draws the kind of its hall from one of four sets with nothing in common, laid out as a 2 × 2
  tile (`DEEP_KIND`): two neighbours can not agree.

A hall is dressed by `HALL[kind]` (`32_land_hall.js`): bodies as functions of the place, so it comes out whole whatever column is made first.
Who lives there is a generator like the night life (`72_cavern.js`): the seed says who, the clock of the world says where, the page asks a worker for the
halls and lines of a cell (`Facts` 'deep') and makes no land in a frame. A walker goes along `c.ways`, so it never needs to go round anything.
*Nobody walks through anybody.* A passage belongs to one family, one between two halls half to each. A family goes in single file a body's length
apart, queues at the end of its route, and the last to come goes back first; when one of them minds the player, the clock of the whole file does.
Swimmers and flyers of a kind go round at one pace, each at its own share of the round, each kind at its own height.

**Applies to** every new hall (a row of `HALL`, `DEEP_KIND`, `CAVERN_HALL`, `CAVERN_UI`), every new dweller (an item of the shelf `deep`, a row of
`CAVERN_KIND`) and whatever else is made cell by cell and must go on over the border.

**Test.** `node tools/deep.test.mjs`: the same passages in a fresh game, the gates of both sides, one network over the cells of three worlds, no two
neighbours of a kind; in the voxels of whole cells a walk from a gate to every other gate, hall, way out and pit, and no hanging water.
`node tools/cavern.test.mjs`: every species met, nobody jumps, no two bodies in one place, a walker has a floor, a swimmer water and a flyer air; what each makes of the player.

### Under the ground is where the sky is shut off

**Rule.** A state of a place (under the ground, indoors, under water, in the dark) is read from what encloses it, never from a height
or from what merely stands overhead. Somebody is under the ground of a town when they are lower than its streets **and** the air round
them is not joined to the open sky. Everything that hangs on the state follows this one answer: the name of the place on the HUD, the
picture (no sky and no far levels, whose surfaces would show through the end of a tunnel), the cut of the big map, what the police see.

**Why.** The first rule was a height: lower than the streets by 6 cells, anywhere in the disc of a town. The ice of a river under a
tall road bridge, the bed of a canal, a quay, a pit dug in a street are all lower than the streets: by day the sky there was black and
the far land was not drawn, and the officers of a hunt lost sight of a player standing in the open. Asking for a roof overhead instead
would have been wrong the other way: a deck, a viaduct, a crown, a balcony stand over open air.

**How.** `Under.sky(w, x, y, z)` (`src/game/35_under.js`) is the sky light of a voxel world asked for one cell: a column is lit from
above down to its first block (nothing over a cell for `UG.SKH` cells is the sky: a viaduct higher than that is no roof), and the light
floods on through the cells sight passes (air and water, the rule of `Land.raycast`), a cell a step, `UG.SKY` steps at most. The flood is
breadth first and ends at the first lit cell, so in the open it costs one column. A column that is not loaded passes no light (a read
there would be made up). `Under.lit` keeps the answer per cube of `UG.SKQ` cells for `UG.SKT` frames, and a dark answer for every cell
its flood passed within `UG.SKN` of its start (a walker in a tunnel, the eye and the officers behind share one flood a second); `Under.under(o)` is the only
question the rest of the game asks, for the player, the eye and every officer alike. Built on the flood-fill sky light of voxel
engines: M. Lysenko, "Voxel lighting" (0fps.net, 2018); B. Arnold, "Fast flood fill lighting in a blocky voxel game" (Seed of Andromeda).

**Applies to** every overhead thing at once, with no list of kinds: bridge decks, viaducts, flyovers, station roofs, awnings, crowns,
ice, the floors of a house over its basement, the ground over a tunnel, and what a player builds or digs. A new state of a place (in a
cave, indoors) asks the same flood, not a height.

**Test.** `node tools/under.test.mjs` (`SKY=1` the scenes alone): twelve scenes of blocks (a tall and a low wide bridge, a viaduct, a
pit, the slope of a canyon under a crown, a pond, a tunnel dry and flooded, an open shaft, a basement, land not loaded), seven of them the underground by the old rule; then
on the blocks of every town of the test: the foot of every shaft and the floor of every basement are shut off from the sky, and every
place lower than the streets outside the underground is under it. Picture: `tools/shots/under-sky.mjs`.

### A way under the ground keeps its light and its bore at every distance

**Rule.** What is true of a place close to the eye is true of it far from the eye: the picture never falls back on "open land under
the sky" for a place its maker knows to be covered. A covered way (a road tunnel, a railway tunnel; a hall, an arcade, an underground
when they are given the rule) is seen along all of its length: lit by its own lamps, shut off from the sky and from the haze of the
sky, with its floor, crown and walls there at every level of detail, and whatever stands in it (a car, a person, a train, an animal,
a thing) is lit as the place is.

**Why.** A report (2026-12-04): inside a tunnel one cannot see far ahead, ever. Measured in the longest road tunnel of world
20261139 (220 m), before anything was changed: (1) the light a lamp throws on a surface comes from the light volume, a window of
160 cells round the player (`35_light.js`), and past it the shader took every texel for open land (`lg = (1, 0, 0, 1)`: all of the
sky, no lamp): the lining was lit for 16 m and then stood in the daylight of a meadow, or in the dark of the night (at one o'clock
the wall 24 m ahead was 0.18 against 0.59 at 8 m); (2) the bore is carved in the exact voxels alone (30 m on the test machine, about
84 m on a phone), and a far level is the surface of the land seen from above, which from inside a mountain is not seen at all: the
tunnel ended in a hole with the sky and the far land in it; (3) the haze of the air is the light of the sky scattered on the way,
and it took 45 % of whatever was 100 m off, under a mountain as under the sky.

**How.** `Cover` in `src/game/35_tunnel.js`.
- *The light of a cover rides with what is under it.* A block laid under a cover says so in the one byte every mesher (JS, the Rust
  core, the mesh workers, the far tiles) hands to the shader with a face (`Land.wave`, `'#rrggbb~n'` in the palette): `COVER.b0`
  (224) plus the level of the cover's lamps in 31 steps. The lining, the walkways, the carriageway, the bed of a track and the lamps
  of a tunnel are blocks of the tunnel's own palette with that byte (`Tunnel.pal`, `Rail.pal`); the stone of a portal stands under the
  sky and has none. A body is asked where it stands by the one function that draws every body (`drawInst` → `Cover.of` → `uCov`), so
  no kind of mover is named. `FS_MAIN` starts the light of such a texel at "no sky, the lamps at that level" instead of "open sky"
  and blends the light volume over it at the volume's border exactly as before; a covered texel gets no sun and no haze.
- *The level is the mean of what the volume holds along the bore* (measured: 0.34 in a road tunnel, 0.21 in a railway tunnel), so
  the border of the window does not show. The interior of a tunnel has one luminance along its length (CIE 88:2004, "Guide for the
  lighting of road tunnels and underpasses": the interior zone); baked light that rides with the mesh is how block engines light what
  a moving light map does not reach (M. Lysenko, "Voxel lighting", 0fps.net).
- *A far level carries the bore.* `Land.lodData` asks `Cover.at` at every sample it already takes and lays the floor, the crown and
  the walls of the bore in the cubes of its level (2, 4 and 8 cells), in the blocks of the tunnel's palette, under the surface of the
  mountain, which stays as it was. A wall stands towards a sample of rock and none towards the open cutting before a mouth, and on the
  finest level the face of the mountain over a mouth begins at the crown: the mouth is open from afar too. The exact voxels take a
  place over from the far level by the map of built columns like any other ("One owner for every place"). Nothing is made on the
  page for it and nothing is asked in a frame: the samples are those of the tile, made by the workers and kept by the tile cache.
- A new kind of covered way gives its blocks the byte (`Cover.tag`) and answers `Cover.at`; the shader, the far tiles and the bodies
  learn nothing of the kind.

**Cost.** One comparison in the fragment shader, one uniform per body drawn, one read of the land per body per cell of 4 it enters
(none within 56 cells of the eye, where the volume answers), and the faces of the bore in the far tiles that hold one (a few
hundred records in a tile of 64 cells). No texture, no pass, no new draw call.

**Not covered yet.** The levels drawn by the ray (cubes of 16 cells and more, from 16 × the acuity radius: 240 m on the test machine,
some 670 m on a phone) are fields of tops and hold no bore. The towns' underground keeps its own picture (no far levels at all,
"Under the ground is where the sky is shut off"). Still lamps in the open (a street at night past the light window) are not lit by
this rule: their light has no maker that knows it without the flood fill.

**Test.** `node tools/cover.test.mjs` (no browser: the byte and its twin in the shader; the blocks round the axis of a road tunnel
and of a railway tunnel; the far tiles of three levels: nothing across the axis out through the mouth, a floor, a crown and two walls
of the cover round it every 16 cells, at the heights of the blocks; a body in the tunnel, before its mouth and on the mountain over
it). `node tools/coverpage.test.mjs` (the picture at one o'clock at night: the lining 24, 40 and 50 m ahead as bright as 8 m ahead;
a body 40 m ahead is under the cover). Pictures: `tools/shots/613.mjs`.

### Running water: one traced stream, whatever its source

**Rule.** Water that runs over the land is one mechanism: a line traced once down the slope (`Terr.flow`), a stony bed along it with the
water flush with the ground, a pond where it ends on dry land (`Terr.stream`, `Terr.bed`). Sources differ only in where the water comes
from: the plunge pool of a waterfall, the basin of a spring. A new source is a place and a level, never a second kind of stream. What the
water looks like comes from the slope of its bed, not from its source (after Peytavie et al. 2019, "Procedural Riverscapes": the type of a
channel follows its slope): a calm reach where the level holds, boulders where it steps down a cell at a time, a curtain of falling water
where it drops two cells or more, however far (a brook that goes over a cliff is a waterfall).

**How.** `Terr.spring` (worlds since the gate `SPRING_GW`): at most one per 900 × 900 square, the candidate over the steepest drop on high
ground, away from the home, from levelled ground and from the waterfall of its square; a spring whose water has no run does not come out.
A source is never placed where its own stream would have to stop: not on a way of any class (a road, a railway, a footpath), not on its
earthwork, not by a settlement (`Terr.wstop`, `Roads.reach`, `Roads.on`). Columns of a traced stream say so (`T.run`): two of them side
by side with different levels are one water stepping down (a cascade), while standing water of two levels side by side is a defect; the
borders test tells them apart by that mark, not by a tolerance.
The boulders and the curtains are local rules of `Land.gen` over the pool levels of neighbouring columns, so they hold for every stream.

**Applies to** every further source or sink of running water (the spring at the mouth of a cave system, a brook out of a tarn; melt
water of the snow line came this way, see the next rule): give `Terr.stream` a place and a level.

**Tests.** `tools/relief.test.mjs` part 6 (every stream, of a waterfall or a spring, is the same whatever was asked first, never climbs,
and no water cell has a lower dry neighbour); `tools/spring.test.mjs` (in voxels of real worlds: water in the basin and along the line,
no standing water with air beside and under it, no brook over levelled ground, boulders in the rapids; no spring on a way);
`tools/seam.test.mjs` (water at one level on both sides of a border, running water excepted by its mark);
`tools/falls.test.mjs` (around every waterfall and spring of six worlds the land with the water is nowhere higher than the natural land
within 8 cells; the water of a fall never climbs, drops once, at the lip, by 30 cells or more, from a basin at its source into its
pool; the same falls in a fresh game asked from the other end; in voxels every cell of water above the level of its place has natural
land as high within 8 cells, none has air under it, a sheet stands at the lip, the brook and the pool are wet).

### Water falls where the land falls, and comes from where water is

**Rule.** Nothing is built for water to fall from. A waterfall is a step of the mountain it stands on: the top of its ledge is the
lowest land along its back edge, so no part of it stands over what is behind, and the land goes on up behind it (the water of a fall
comes from above). A fall has a least height (`FALL_MIN`), and where no slope gives it there is no waterfall: this holds for the one
behind the house as for the wild ones, there is no fall that "always stands". So waterfalls are where real ones are, in the mountains
at the steps of steep ground (knickpoints, the lips of hanging valleys), and never on a plain. And a source of running water is a place
where water really is: ground water on a slope (a spring), a lake held by a bank (an outlet), the ice of the heights (melt water at
the lower edge of the permanent snow, `Terr.melt`). The ice does not run out, so a melt water source draws no lot: every square whose
mountains reach the snow line has its stream.

**Why.** The ledge of a waterfall was a block of rock of a fixed height (110 to 170 cells) raised wherever the land in front dropped by
5 cells, and behind the house without any condition. No slope of the world is that steep, so 73 of 74 waterfalls in 24 worlds stood as
towers of 20 to 35 m over the land behind them, some on level ground beside a lake, with water running off the top: a thing no land
makes. A form that is given a size of its own instead of the size the land has is a prop, and it shows at once.

**How.** `Terr.fallOn` (worlds since `FALL_GW`): of a grid of spots (5 × 5 in a square of 900 cells; 7 × 5 on the mountain behind the
house) those on a mountain (mask ≥ .5, no volcano, no table land, nothing levelled) are measured: the lowest land along the back edge
of the ledge across its width, less the foot. The highest real step wins, if it is `FALL_MIN` at least, the ground in front does not
climb again and the land 64 cells further back stands no lower than the top. `Land.gen` keeps every wild thing out of the columns of the
falling water and of the channel (a boulder there left the channel dry behind it). `Terr.melt` finds the snow line (`MELT_H`, the one
constant `Land.surf` whitens the heights by) on the way from a spot under it up to the snow in reach, and hands `Terr.stream` that
place: the same basin and brook as a spring, with ice round the basin and up the slope.
Running water is traced over the land of nature, so it must not run where that land is gone. `Terr.wstop` stops a stream where a
way has moved the land by more than a cell (`Terr.wayG`: the land as the ways leave it; `Roads.reach` alone knows a way only to the
inner half of its skirt, and the outer skirt of a deep cutting is tens of cells under nature), and `Terr.flow` (`o.hold`) puts the
pond of a dry end where the land just outside its rim stands no lower than `FLOW_HOLD` under its water: the end goes back up the
stream to such a place. A stream stopped on a steep slope had its pond there all the same, a bowl with a wall of stone up to 69
cells high on the downhill side.

**Applies to** every form that carries water or stands for a process of the land (a river step, a cascade of a tarn, a geyser cone,
a glacier tongue): its size is read from the land at its place, and its place is one where the land has that size. Never a constant
height with a condition that only asks "is it a mountain".

**Water lies on what is made, not on what was there** (`FALL_BED_GW`, `HUT_WET_GW`, world version 140). Whoever puts water or a
thing on water asks the land as it is built, with everything a later maker did to it. A cave that opens under the channel of a
waterfall leaves the bed of the channel (`Land._genCaves`: the three cells of water hung over the cave, eight cells above its
floor). The boathouse at the end of the boardwalk stands where the made ground is under the water too (`Terr.hutPlan` looked at the
land before the lot: by a lot raised over the bed of a river the ground keeps the lot's level for some thirty cells past the fence,
and the porch stood on it).

**Tests.** `tools/falls.test.mjs`: in 24 worlds of every home site no ledge stands over the land along its back edge, every fall is
`FALL_MIN` high, in the mountains, with higher land behind and open ground in front, the same whatever was asked first, and the
mountains still have falls; the same check a version earlier finds the towers; in voxels the falling sheet has rock behind it, the
channel has a bed and banks and ends in the slope. Melt water: at the snow line with snow in reach above, its stream never climbs,
none before the gate, water in the basin and ice at the snout. Dry ends: round the pond of every stream the made land stands within
`FLOW_HOLD` of its water; the same game with the two rules switched off shows the bowls (the mountain world of seed 99).


### What a river leaves: a rule over the bed, never over the water

**Rule.** A form a river makes in its bed or beside it (an island, a bar, a ford, an oxbow lake) is a height rule in the cross-section of
the river. It only moves ground: inside the bed it only raises it, outside it only digs, and it never touches the water level, the axis
or the width of the river, so everything that reads those (bridges, the current, quays, towns at rivers) keeps working, and the water
finds the new ground by itself. A river stays a river: an island leaves a channel on each side. Not in estuaries, where ships turn.

A form has the shape of the process that made it, not the shape of the field it is drawn with. An oxbow is the loop a meander left
when the river cut it off: a horseshoe open to the river, as wide as the river, sealed from it by a plug of dry ground, on a piece of
level flood plain of its own (the valley side ends at it in a bluff). A band at a constant distance from the bank was tried first and
read as a ditch. A form also yields to the forms that have their own ground: no oxbow where a volcano, a sinkhole or a rift reaches,
none on a table land, none in the mountains; a loop is either whole or absent.

**How.** `Terr.geo` (`src/game/31_terrgeo.js`, worlds since the gate `RIVF_GW`). Islands and fords are patches of a slow noise along the
river; oxbows come from a sparse grid (`Terr.oxbow`: a few candidates a square, the river asked at the centre with all its octaves, so
every scale of the world has the same lakes).

**Applies to** every further river form (a gravel point bar on the inside of a bend, a levee, a braided reach): the same cross-section,
another patch or another cell of the grid.

**Test.** `tools/riverforms.test.mjs`: the natural land with the rule against the same land without it, point by point over three
worlds (raise only inside the bed, dig only outside and only within reach of an oxbow, nothing in an estuary, a channel beside every
island, islands low, fords and oxbows shallow), every oxbow is a horseshoe (water along the loop, a dry plug by the bank, never a part
of one), and all three kinds occur.

### Rock standing free: a height the far view sees, and a cut the near view adds

**Rule.** A rock form that stands on the land (a hoodoo, a fin with an arch, a tor, an erratic boulder) is two things over the mechanisms
the land already has, never a model put on the ground. Its body is a rule of height (`Terr.form`), so the far cubes, the map, the
walkers and the roads all meet the same stone. What makes it more than a column (the neck of a hoodoo under its cap, the window of an
arch) is a carved volume (`Terr.rockCave`), cut by the loop that cuts caves; the far view shows the stone whole, as it shows a hill
with a cave in it. A kind stands in the nature that makes it: spires and fins of layered rock in the dry lands, granite tors in the
temperate lands, boulders left by the ice in the cold.

Nothing may be left in the air. What is cut out of a stone is exact (no roughness of a cave wall) and is shaped so that every layer of
what remains is joined to the core or stands on the ground: the neck of a hoodoo is cut by upright hollows that stand outside the
spire, storey by storey, never by spheres stacked on each other (the first version left chips of rock between the spheres; the test
found them). A window is cut only where rock stays over all of it and the ground is level on both sides.

A form does not become a place for other rules by accident: a cave never takes the side of a stone for its hillside (the
form marks its columns, `Terr.sf`, and a cave skips a place with a marked column at its mouth), an oxbow lake treats them as ground. The
mark is a fact of the column, read like any other: a switch that made the land answer differently for one asker left what was cached
under it (the stream of a spring traced on the land without stones) to everyone else, and the land then depended on who asked first.

**How.** `Terr.mkRocks`, `Terr.rockCaves`, `Terr.rockCave` (`src/game/31_terrforms.js`, worlds since the gate `ROCK_GW`); `Land.gen`
takes `c.rock` (an exact cut) and `c.cy` (an upright hollow instead of a sphere). A cut marked `c.rock` stands in the open air: what
grows in the dark of a cave (stalagmites, stalactites, crystals, glowing mushrooms and moss) does not grow in it, so the window of an
arch stays clear down to its floor.

**Applies to** every further stone that stands free (a butte, a sea stack, a balanced rock, basalt columns): a height, and a cut if it
needs one.

**Test.** `tools/rocks.test.mjs`: the forms are the same in a fresh game asked in another order and whether caves were asked first;
each kind in its nature; the land with the rule against the land without it (only raised, only within a form); in voxels no cell of
the land hangs in the air, a hoodoo has a cap wider than its neck, the window of an arch is open for a person right through the wall
with rock over it; every kind occurs.
### A surprise of the land is a contrast, and it has a place of its own

**Rule.** What is unexpected is not a size but a contrast: a peak in a range is one of many, and the same peak on a plain is seen for a
kilometre and leads a walker to it. So a landform made to surprise (a crag: a lone mountain, a group of tilted slabs) follows three laws.
1. *Calm around it.* It stands only where the land about it is a plain without it: no range, no table land, no sea, no river, no other
   landform within its reach (`Terr.calm`, `Terr.cragMake`).
2. *Rare among its own.* Two of a kind never stand in neighbouring cells of the sparse grid, for two would be the start of a range: of
   the cells that could hold one, the highest roll among its neighbours has it (`Terr.crag`, Luby's rule, so no order of asking).
3. *Seen.* The wood stops short of it and comes back over `CRAG.WOOD` cells (`T.bare`); no giant tree stands over it; the far tiles show
   the body and the room under it as the voxels do. It has a name on the find card and in the book of finds (`CRAG_UI`).

A kind stands in the nature that makes it (`CRAG_BY`): domes, horns, buttes and karst towers, none in a swamp.

**A slab is a plate of rock, not a wedge.** The hard bed of tilted strata outlives the soft one under it: its back is a slope a person
can walk up, its front hangs over the ground. The height holds the back, so every scale agrees on it; the room under the front is left
out by whoever draws the land (`Land._genSlabs`, `lodData`). The room is cut only while the plate stands whole as the rule made it
(`Terr.slabOpen`): where a road, a town or a spring changed any column of it, the slab stays solid, for a plate that lost its foot
would hang in the air. The question is put to the rule, column by column, and never to a list of what might have changed it.

**What hangs over the land is asked in one place.** `Terr.over(x, z, r)`: the deck of the bridge by the lot or a slab within r. Trees,
undergrowth, lairs, props, odds and mills ask it, so nothing grows through a slab, is dug into it or is built on its crest. (A
burrow on a crest cut the slab open; the voxel test found it.) A settlement is founded beside a crag (`Terr.cragBy` in `Settle.look`), because levelled
ground would cut it down. The one that has room to move gives way: a town or a village finds another spot in its cell, a city fills
its cell, so no crag rolls its place there (by the ranks of the lattice, `Settle.kmax`, which ask no land).

**Applies to** every further landform whose point is to be come upon (a natural bridge, a sea stack, a balanced rock on a plain), and
to every further maker that puts something on the open land.

**Test.** `tools/crag.test.mjs`. `PART=law`: the same crags and heights in a fresh game asked in another order; the rise of a crag
against the relief of a ring around it, measured on the land without the rule; no two of a kind side by side; none by the home, on
the street, in a swamp, under a settlement or in the cell of a city; none in a world older than `CRAG_GW`; every kind occurs. `PART=voxels`: a flood
through the rock from the ground reaches every cell of a slab, its back has no hole, a person can stand under its front, the
far tile keeps that room; the wood at the foot is under half as thick as beside it; no giant over a crag, no lair in a slab.
### A crossing is decided inside what holds its roads

**Rule.** A crossing of two roads is decided at heights both roads can have there. What holds a road at a point (a crossing decided
before, the greater road of a corridor it shares, a settlement) lets it be only within its grade of that height past the flats of both
holds; a verdict outside that band is one the road never reaches, and the road then arrives as steep as it can and somewhere else than
planned. So inside a node (`Xplan.plan`) the crossings are decided in the order of their weight, and each lesser one inside the bands of
its two roads (`Xplan.held`, `Xplan.fit`): level where both can be at one height, else one over the other with the full room. A corridor
(two roads of one settlement side by side, the lesser at the heights of the greater) is one only where the lesser can be at the greater's
height: a short road that leaves a town along one road and enters the next along another belongs to the corridor it can reach, and
crosses the other road like any road.

**Why.** Any change of the land re-plans the roads, and a verdict taken alone then shows where two holds are closer than the climb
between them: a road came to a level crossing with a highway held 24 cells under the deck it joins 9 points on, and passed under that
deck with 11 cells of room where a vehicle needs 15. The fault was in the planner, the land only moved it into view.

**Applies to** every further verdict taken for one crossing alone (the railways ask the same of a road: `Xing.band`, `Rail.junc`).

**Tests.** `tools/xing.test.mjs` (every road and ramp of every junction driven, every point around looked at; seed 4242 held this
fault; ceilings per seed only fall). A tunnel counts as the road's surface where the land has its floor at the road's height: a tunnel
begins half a step before its first point.


### The network fits what it meets

**Rule.** A maker of ways asks what is already laid before it lays its own, and asks it in a form that needs nothing laid later. A road
has a *free profile* (`Span.base`): its line over the land and the ground of its two towns, bridged, cut and rounded as the built one
is, with no junction. The lines of the network are drawn from it: a lesser road leaves a greater one (`Roads.fork`) only where the
greater lies on the ground and from where its own slope still reaches its place. A railway has its grade line before any junction
(`Rail.pre0`): the lower road of a grade separation takes the level it meets a track from when one crosses it a few points on
(`Xplan.lev`, `Rail.meet`). Between held heights a road climbs as its class does. A bridge keeps out of the clear way of the deck it
crosses and of its own. The road to town is a road of the land (`Terr.mkLink`): it runs from the middle of the home street into the
ground of its town, and what is placed later (an airfield, the viaduct of a ring) leaves it clear. An airfield stands at the height of
its town, so only where the land is at that height. A station stands where no road crosses under its standing train
(`Rail.slide`); a town with no such place is passed by its loop (`Rail.heldW`).

**Why.** The reach critic (`tools/critics/reach.mjs`) drove a car from the home to every place of four river and mountain worlds: 50
of 86 places were reached. Every cut was a seam between two makers, each right alone: a track that left a road on its bridge, the
bank of a railway across a road held under a motorway, an arch through its own deck, an airfield across the road to town, a moat of
two cells between the end of that road and the ground of its town. With the rule, three of the four worlds have every village, town,
city and station reached (64 of 65 places); the fourth waits for a city to keep its ring off the home street.

**Applies to** every new maker of ways and every place that levels land: ask the free profile of a road and the grade line of a
track, never a built one, and keep clear of the road to town.

The bed of a road on the land keeps its cells under a footpath (`FP_BED_GW`): `Span.apply` lays the ways at a point the farthest
first, by how deep the point lies inside each bed, so a footpath along the outer cells of a carriageway was the last to lay and cut
the side of the road down to its own planks; where a point lies in such a bed the footpaths are laid before the roads.

A gorge is closed over only in the land a road follows (`TN_GORGE_GW`). The free profile takes the narrow ridges off its land
(`Tunnel.open`, the tunnels) and closes its narrow gorges over (`Span.close`, the bridges), and both must be measured on one land:
closed on the land as it is, a notch in a ridge far above the floor of the tunnel was a gorge, and its closing put the road back
on top of the ridge, a deck in the air over a mountain with the slope of a wall at both its ends. So the gorges are those of the
opened land, and under a ridge that is taken off nothing is a gorge. A ridge stands between places a road can stand on
(`Tunnel.open`, `feet`): beyond its two ends the land of a road is the land at its ends (the end of a line is not a valley), and a
rift a single sample wide is spanned by a deck, it is no foot of a ridge (`TN_PIT`), or the plateau between two rifts would be
taken off down to their floors. A gorge is at the height of its bridge before the cuttings are made, so no road sags towards the
floor of a gorge it bridges. And a road in its tunnel passes under another with no junction as soon as a storey lies between
their free profiles (`Xplan.base`): no ramp reaches a tunnel, and the levels of a junction are those of the land over it.

A road and a railway that cross twice have two crossings (`XS_RAIL_GW`). Two roads that cross again within 160 cells make one
junction of it, so `Xplan.xs` keeps one crossing of a pair in that radius; a level crossing takes a road's width of the track,
and a loop that turns back crossed its road again 73 cells on with nothing decided there (the heights met by chance). For a road
and a railway the radius is `XS_RAIL`, and each crossing goes through `Rail.junc` and `Rail.chain` as any other.

A road is as long as its climb (`RD_CLIMB_GW`). The line of a road is bent on the coarse relief, the land every `RD_LAT` cells,
and that relief does not know whether a road of its class gains the height of its place on the line: a track 528 cells long to
a village 116 cells over its neighbour needs 696 at 1 in 6, kept its slope, and came in 35 cells under the village. So the line
of every road is measured (`Roads.short`: its free profile over the natural land, `Span.free`,
breaks the slope of the class by more than `RD_CL_TOL` a step), and a line that fails is searched over the land itself
(`Roads.climb`), after Galin, Peytavie, Marechal and Guerin, Procedural Generation of Roads (2010), an anisotropic shortest path
with the slope in its price. A place of the search is a point of a grid of `RD_CG` cells (by class: a motorway turns wider), a
heading and a height of the road:
a step turns 45° at most and climbs no more than the class lets it (less `RD_CL_SL`, the room the junctions and the vertical
curves take), so the road keeps its slope whatever the land does, and its price is its length times what the land asks there, a
cutting dear, a fill dearer (the free profile cuts through what is steep and fills only towards a held height), water a bridge.
The heading stays within 90° of the way to the goal: such a line winds across the slope and never crosses itself. In the
grounds of its two places the road lies at their heights; into a city it comes along the radius `Roads.radial` gives it. The
searched line is kept when it measures better.

A crossing is held where its two roads can be (`XS_REACH_GW`). The levels of a crossing came from the land at it and from a
held point within the reach of one storey (`Xing.npin`); the grounds of a village 92 cells over its valley hold its track
farther than that, and the track, planned under a motorway on the valley floor 25 points out, came down a third of the way. The
heights a road can have at a crossing are those within its slope of every point it is held at before a junction is asked
(`Xing.cone`: the part of `Xing.band` the roads can ask of each other), and `Xplan.lev` brings what it decided inside them
(`Xplan.reach`): level where both roads can be at one height, else apart, by the arrangement that moves the two roads least
from what the land asked, the decided one first.

Two held heights are joined by one grade (`SP_EVEN_GW`). Where the slope of the class cannot join two heights a road is held at
(a railway over it and a junction 270 cells on, 18 cells higher), the nearer hold won every point between them: a cliff half way,
which `Span.ease` then climbed at 1 in 10 beside one of the two, a motorway out of its tunnel as steep as a lane. The whole length
between the flats of the two holds is the road's to climb on: `Span.hold` lays one even grade from flat to flat, the gentlest that
joins them (the tangent grade of a vertical alignment, AASHTO Green Book ch. 3), and `Span.ease` has only what even that cannot
do. Test: `tools/tnridge.test.mjs` (the named motorway and two holds by themselves).

A tunnel is bored under a deck that clears it (`TN_UNDER_GW`). A column of the land took one of the two, the deck, whatever lay
between them: a motorway in its tunnel 39 cells under the bridge of a railway was left unbored in the columns of the bridge, a
wall of rock across the tunnel as wide as the deck over it. Two ways at two levels are two things in one column. `Span.apply`
keeps the tunnel wherever its bore has room under the structure of the lowest deck (`TN_SLAB`) and under the land the piers
stand on; the room is the height of the bore there (`T.tnc`: `Tunnel.draw` cuts the crown flat under a near deck), and the deck
takes the column only where the room is less than the side walls of a tunnel, which a planned crossing never leaves
(`XG_CLR`). And a road is one thing in a column: where its tunnel comes out onto its own bridge the tunnel has the column up to
the middle of the step and the deck from there, so the deck of the road's next step is no deck over its own tunnel (half a step
at such a mouth was neither's: a lump of rock across the carriageway).

A bridge keeps the clear way of every other way (`SP_WAY_GW`). Each bridge was drawn alone: across another road at its level only
its parapet, kerb beam and lamps were left out, and whatever else a kind of bridge has over its deck stood in the other
carriageway. A track left the home road on its bridge over a lake, the track on a suspension bridge of its own and the road on a
cable-stayed one: the hangers and a tower of the first stood in a lane of the second, and 17 of the 24 places of that world were
cut off. The rule has two halves, a guarantee and a look. The guarantee is in the column maker (`Span.cell`, `Span.way`): no block
of a bridge lies in the clear way of another way of its column, a deck or a road on the ground, across its carriageway and as high
as its vehicle needs (`SP_WAY` over a road, the bore of a tunnel over a railway, `SP_WALK` over a footpath); the slab of the
bridge itself stays, the room between two levels is the planner's (`XG_CLR`). It holds for every kind of bridge there is and
will be, since it is asked of the blocks and not of the kinds. The look is in the planner of spans (`Span.span`, `Xing.meets`): a
span that another road joins at its level (a level junction, the two roads of a corridor side by side on one bridge) is a plain
one, a slab on piers or a viaduct, as the span over another road is: a junction is built on a deck with nothing over it, and
no suspension bridge has a fork between its hangers. No pontoon either: it comes down to the water, off the height the two roads
meet at. A bridge that opens for ships stays one, and so does the one span over a sea lane (`Seaway`).

A tunnel begins outside the junction of its road (`TN_JUNC_GW`). The tunnel points of a road were those where the natural land
lies far over it, whatever else is built there. A road that meets the ring of its city under a mountain has its roundabout in an
open cutting, and its tunnel began inside the roundabout: the wall between the two tubes and the lining of the mouth stood across
the ring. `Tunnel.mark` leaves no tunnel point inside what a junction at the road's level holds of it (`Xing.holds`): the mouth
stands past the junction and the road between is in the cutting the junction is in. A road that passes another in its tunnel
with no junction keeps its tunnel.

A tunnel does not come out under the way that passes over it (`TN_COVER_GW`). The cutting before a portal is as wide as the road and has
the walls of the land on both sides; where the upper way crosses at a slant its bridge ends before the cutting does, and the edge of
its carriageway hung in the air 38 cells over a motorway (seed 4242 at -4241,-2854). `Tunnel.mark` goes on past the upper way as far as the
land still covers the bore, the way a road is roofed where another crosses its cutting (cut and cover).

A junction asked while it is planned is planned then and there (every world, no gate: such a place threw). The heights of a
junction wait for the railways beside it (`Rail.meet`), a railway for the sea lanes over its line (`Seaway.lift`), a lane for its
harbour, and a harbour reads the footpaths round it (`Port.plans`), whose lines go round the islands of the junctions
(`Roads.walk`): of the very junction being planned when it lies near that harbour. The node of a junction is in the map before its
plan is made, so the footpath was handed a junction that was not there, and `Xing.near4` threw on every read of the place, in the
frame and in the far tiles (seed 4242 at -7822,12246; seed 7084201 desert, build 609). When the harbour happens to be asked first,
the same junction is planned inside the harbour's work, without the lanes of that harbour, and nothing throws: that is the world
such a place has. So `Xplan.junc` plans a busy node asked by a harbour being worked out (`T._pf`) at once, in a node of its own that
takes the place of the busy one for good; the plan that was under way is dropped when it ends (`Xplan.node` returns the node that
stands), and a grade line of a railway made inside a harbour's work stands the same way (`Rail.pre0`, `Rail.pre0L`), so the
junction and the line agree. The land is the same land whichever was asked first, which the workers need: each of them asks in its
own order. Anything else that asks a busy node for a junction not made yet gets none (`Xing.pair` leaves it out and does not keep
the list) and is counted (`Xplan.void`); the test holds the count at 0. The loop itself (a harbour reading a line that waits for
heights) is cut for new worlds where a harbour reads its footpaths (38_port.js).

A cell of roads that cannot be made fails once (`Roads.cell`). A cell whose roads threw was not kept, so every read of its land
made it again and threw again: on the page that is an error in every frame (1331 in 70 s, build 609). On the page of a running
game the error is told once (`Guard.fail`, the card with the report) and the cell is kept without roads until the next start; in a
worker, which answers for each job, and in a test the throw goes on. And the report shows who asked: `Guard.trace` keeps a stack
of 40 calls with the address of the page cut from every line (ten calls with the address filled the 1500 characters kept, so the
report named the innermost calls and never what in the frame read the roads).

**Tests.** `tools/xreenter.test.mjs` (the named reads return; the place read with the harbours asked first is the same land and
the same junctions; no junction asked while planned by anything but a harbour; a cell that cannot be made is made once and told
once on the page, and throws in a test),
`tools/roadfit.test.mjs` (the road to town without a step or anything in its way, airfields at their land, forks on the
ground, the clear way over a deck at the named places), `tools/railx.test.mjs` (the named crossing), `tools/rail.mjs test` (no
station of a loop with a road under its train), `tools/footbed.test.mjs` (a footpath in the bed of a road lies on the road),
`tools/tnridge.test.mjs` (no road on a deck over a ridge its tunnel takes off, the named motorways at the slope of their class),
`tools/railtwice.test.mjs` (every place where a road and a railway cross has its crossing decided),
`tools/roadclimb.test.mjs` (no line of a road too short for its climb, the named roads at the levels of their places and
at the slope of their class, a searched line no tighter than a bus turns and never across itself, every crossing held where its
two roads can be),
`tools/clearway.test.mjs` (the column maker asked in every column two ways share: no block in a clear way; every span a road joins
at its level is a plain one; the named lanes clear on the real blocks),
`tools/tnunder.test.mjs` (every point of a road tunnel has its bore, the named tunnel is open on the real blocks under its three
bridges; every column of the seam of a tunnel and a bridge of one road is the tunnel's or the deck's, the named mouth open),
`tools/tnjunc.test.mjs` (no tunnel point inside a level junction, the named roundabout under the mountain clear all the way round),
`tools/critics.test.mjs`.

### A train fits everywhere its track leads

What moves on a way sets the size of everything built over and beside that way, and the size is measured on the mover itself, never
kept as a second number beside it. The coaches of the game grew once to their true size and the room over the tracks did not: a roof
passes 22.5 cells over the bed, tunnels were bored 21 high and bridges hung 19 to 24 over the rails, so every train ran through the
crown of every tunnel and through the slabs of most bridges, and no test asked. Worlds since `RL_FIT_GW` (gw 150, `35_track.js`):

- **The height is one number.** `RL_CLR` (25 cells, 5 m over the bed) is the roof, what the middle of a coach rises over a dip of the
  line, and a hand of air. The bore of a tunnel (`Rail.clr`), the clear way under a bridge (`Span.way`) and the storey between a track and
  whatever passes over it (`Rail.gap`: with the slab of the deck, measured where the track lies highest under the deck, `Rail.rise`)
  are all derived from it. Nobody writes a height of their own.
- **The width follows the curve.** A coach is a rigid chord between two bogies: on a curve its middle cuts inside and its ends swing
  outside (centre throw and end throw; real railways widen the structure gauge on curves for it, EN 15273-3). `Rail.swing` drives that
  chord along the axis once, through every track of a yard as well, and keeps the room per point (`r.sx`). The bed, the bore, the
  deck of a bridge and the edge of a platform (`Rail.edge`) are that much wider or farther there.
- **How deep in a bed and how far from the rails are two questions.** Where the bed changes width the piece a point lies deepest in is
  not always the nearest one (`Rail.sAt`): the land is levelled by the first, and everything drawn beside the rails, the rails, the
  platform and the wall of the bore, is measured by the second (`Span.lay`, `dl`). One number for both put platforms across the rails.
- **A town the track runs through keeps its things off the bed.** Streets cross a track; shelters, benches and trees ask `Rail.by`.

The test drives the train: `tools/railfit.test.mjs` takes the silhouette of the real models, sweeps it over every track of three worlds and
asks the made land for one block inside it. A new kind of vehicle on rails joins its list, and with it the numbers are checked again.
- *What a house hangs over the street keeps clear of the track too* (`SIGN_RAIL_GW`, gw 152): a lot stands off a railway along its street, but the
  board of its shop reaches 9 cells out of the wall, into the way of the coaches. Where the bed with the swing of a coach is in reach there is no board.

### Roads are marked where they meet

**Rule** (`RD_MARK_GW`, gw 154). A road paints its own lines along itself; where two meet, one law says whose lines stand, and it asks no
junction what kind it is (`Mark`, `src/game/35_marks.js`: a crossing, a T, a ring, a ramp, a track, a level crossing, a bridge deck). It
looks at the roads that lie over a cell on one level and at which of them is the greater one: the lane round an island, then the ring of a
city, then the class, then the key, the order that also decides whose height a junction has.

1. The greater road keeps its carriageway and its lines, the lesser one's stop at it. Dirt never eats asphalt.
2. Its edge line is dashed across the mouth of the other road, and is a double row, the give-way line, on the half that comes in. A road
   that is driven one way (a ramp) gives way over its whole width or not at all. Where lanes merge the line is dashed and nobody gives way at it.
3. Before a give-way line the centre and lane lines are solid and a triangle stands on every lane; before rails there is a stop line.
4. A median is open to the road that crosses it; an island has a line round it.
5. A road that ends at a settlement closes in to the width of a street, and the round end behind it has no lines.

In a town the junctions are found on the mask of the plan (`Joints`): the cells two streets share, and junctions with no room for a car
between them are one. The way through belongs to the two arms of one street, else to those that go straight on, else to the greater class; the other arms give
way at a line, behind the zebra if there is one. Two arms alone are a bend.

**Why.** The nearest road painted its cell alone. Two centre lines ran into each other in the middle of a crossing, a track cut a notch into the
road it came to, an edge line broke off at a ramp, a highway ended at a street in a half disc of paint, and nothing said who gives way.

A road is its key: the law compares keys, never objects, and asks the land for the roads of a junction, because a thread holds some cells of
the net as another one packed them (`Roads.pack`), where one road is two objects and a neighbour may be no more than its key.

**Applies to** every way that is painted. A new kind of junction needs no line of code here, a new kind of road needs its rank.

**Sources.** MUTCD 3B.06 and 3B.08 (edge lines at junctions, dotted extensions), 3B.16 (yield lines); GOST R 52289 (1.1, 1.12, 1.13, 1.20).

**Tests.** `tools/marks.test.mjs` measures it on the blocks of made worlds and on plans drawn by hand, never by asking the law itself.
What the drivers do is their own order (`Town.giveWay`): they do not read the paint.

### A road turns no tighter than a bus

**Rule** (`RD_TURN_GW`, gw 145). Every corner of the line of a road is a curve a bus drives round: where cutting the corner
(`Roads.smooth`) would leave less than `RD_TURN`, the corner is laid as an arc tangent to both legs (`Roads.turn`, the simple curve of
road design: tangent length R·tan(θ/2)), and two corners share the leg between them. A way round an obstacle is drawn tight, as a string
would lie (`Air.dodge`, `taut`): from the last corner before it straight to the first corner of its border that is seen, never along
the border and back. The rounding depends on how close the points of a line lie, so points laid close to keep a line off an airfield
gave right angles of radius 12, and a road that passed the corner of a field turned back on itself.
Test: `tools/roadturn.test.mjs`; `road.bend` of the critic of the roads.

### No settlement without a road

**Rule.** A rule that takes a road away asks what is left to the places at its two ends. The home zone (the home street, its lots
and a margin: `N.hz`) takes every road whose straight line crosses it, so no road runs through the neighbours' gardens. A settlement
left with no road at all by that (no other edge, not the town of the road from the home street, not the end of a spur of that
street) gets one (`Roads.lone`, worlds since `RD_LONE_GW`), the first of two that exists:

1. to its nearest neighbour on its own side of the zone, when only places beyond the zone lay "between" the two (`e.zb`). A place
   the settlement has no road to is no way round for it, exactly as a place over the open sea is none;
2. the edge across the zone with the shortest way round it by the zone's corners, `RD_HZ_M` outside (`Roads.round`, `e.via`). The
   line of such a road is made leg by leg through those corners (`Roads.legs`), and whoever looks for roads by the box of an edge
   takes the corners into the box (`Roads.cand`).

**Why.** The reach critic found a village beside the home street that a car came to only across the fields and a river (Hanahara,
seed 1767951604: 620 cells of the way off every road). Its one neighbour by the rule of nearest places lay beyond the street, and
the village on its own side was not its neighbour because a town beyond the street lay "between" them. The first try led its road
round the zone and over a mountain 170 cells high; the neighbour along the valley was the road a surveyor would have drawn. In 16
worlds 4 of 361 settlements had no road; the two that the zone alone had cut off have one now, the other two lie across the sea.

**Applies to** every rule that removes or forbids an edge of the network (a zone, an obstacle, a price): count the roads of both
ends afterwards. A place with none gets a way on its own side first, a way round second, never a way through; and what made a
place unreachable (the sea, the zone) also stops it from standing "between" others.

**Tests.** `tools/roadlone.test.mjs` (the census of settlements with no road, no point of a road round the zone inside it, such a
road found by a world that has made nothing yet, the two named places), `tools/critics.test.mjs`.

### The cover of a way is the way's

Asked for on 2026-12-04, after a road in the land of snow that was white, then bare, then white again along one drive: the stretches
were laid by two generators, the road on the land by `Land.gen` and the deck of every bridge by `Span.cell`, and only the first knew
of the snow. A quarter of the length of the snowy roads was bare (in the world of seed 20261129 with a home in the snow: all 2659
cells of deck looked at, none of the 5975 cells on the land), and the far tiles drew those same decks white, so the snow went as the
player came near.

- **What lies on a way because of where the way is (snow now; leaves, sand, puddles when they come) is a law of the way, not of the
  generator that laid a stretch of it.** A way is one thing to the one who drives it: the road on the land, an embankment, the deck of
  a bridge, a ramp of an interchange, the street of a town. A cover is asked of the place (the land of snow: `Terr.b === 1`) and of
  the sky over it, and every maker of a surface answers the same.
- **Since `DKSNOW_GW` the deck of a bridge lies under the cell of snow the road on the land lies under**, of every kind of bridge and
  every surface (asphalt, planks): a whole cell of snow on a level deck, and on a deck that climbs a shaped block of snow over a whole
  cell of the surface, as on a ramp of the land (nothing shaped stands on a shaped block). The parapets, kerb beams and lamps stand
  as they did.
- **Snow falls from the sky.** No snow where something is over the way: under the roof of a covered bridge, in a tunnel. The rails
  of a railway stay bare, on the land and on a bridge alike (the ballast shows the track; a rule of the track, the same everywhere).
- **Near and far say the same.** The far tiles paint a road of the snow land white whatever it lies on; the blocks up close now do
  too.
- A snowplough clears a deck as it clears a road (`Till.show` reads the blocks, not who made them), and the snow comes back by the
  clock.

Prior art: a bridge deck is the first part of a road to freeze and to hold snow, since it loses heat from both faces and has no ground
under it (the sign every driver knows; FHWA Road Weather Management, https://ops.fhwa.dot.gov/weather/); a deck is never the bare
part of a snowy road.

**Applies to** every new maker of a surface a wheel or a foot travels (a new kind of bridge, a pier, a ramp, a car park) and every new
cover of the ground: ask the place, lay the cover the neighbours lay.

**Tests.** `tools/roadsnow.test.mjs` (no bare cell on any road of a snowy world, on the land or on a deck; the far tiles white over
the same cells and nowhere outside the snow land; an older world keeps its bare decks), the critic `road.bare` of `tools/critics/roads.mjs` in every world the critics make, `tools/deck.test.mjs` (the steps
between the cells of a deck: the cell of snow of the road no longer meets a bare deck), `tools/till.test.mjs` `PART=snow`.

### Frame rate

- **The quality is spent only where it buys frames.** The frame rate controller (`Quality.tick`, `src/game/69_quality.js`) judges a step
  down by what it bought: a step that raises the rate less than 5% is deaf, and after two deaf steps in a row the quality goes back and
  the rate it stood at becomes a ceiling (`Quality.lim`, 🔒 in the frame counter). Browsers hold `requestAnimationFrame` below the display
  rate on their own (Safari Low Power Mode, Chrome Energy Saver: 30), and work the quality does not scale (the simulation) does the same;
  lowering the picture there costs sharpness and gains nothing (Anton, 2026-12-02: 30 fps at 4.3 ms of work, Q5 → Q2). Under a ceiling the
  quality climbs past its old level only while the frame's own work fits 60% of the frame of the rate to hold. Test: `tools/fps.test.mjs`.
- **A frame shows its CPU and GPU time apart** (`GpuT` in `src/game/99_main.js`, where the browser has `EXT_disjoint_timer_query_webgl2`):
  a low rate with both small is the browser or the display, not the game.
- **No frame does a whole simulation's work.** A background simulation that is made on demand (a game of the townsfolk, `Sport.sim` in
  `src/game/79_sport.js`) is made a few steps a frame under a budget (`SPORT_BUD` records, about 3 ms), as far as the clock needs it; what
  is not made yet answers "not yet" and the body keeps its last place (`Folk.state` → `undefined`, as for a route not found yet). Made
  whole, the games of a town coming into view cost 50 ms each and showed as spikes in the perf ratchet (PR #414). Test:
  `tools/sport.test.mjs` (a frame makes at most its budget of game records).

### One law for the player and the townsfolk

Whatever the townsfolk do with a thing, the player can do too, through the same code and the same physics. There is no separate "fake"
version for the characters of the world.

- Vehicles: AI drivers only produce throttle, brake and steering inputs, as the player does (`78_drive.js`).
- Balls (`78_ball.js`): a kick by a resident in a game, the player's jump next to a ball and a car running into it all go through
  `Ball.kick` / `Ball.push`, and a resident aims with `Ball.aim`, which flies the ball with the drag of its kind.
- Games (`79_sport.js`): a background game is one simulation per mode (`SPORT_MD`), run ahead from the session's start and recorded.
  When the player comes to its ball, the same rules go on in real time with a real ball of `78_ball.js`, and the player is one of the players.

Enforced by `tools/ball.test.mjs` (bounces by surface, aim, dribbling, the jump kick) and `tools/sport.test.mjs` (in live play the
townsfolk play the real ball and the player's jump kicks it; walking away hands the game back to the record).

- **No driver comes to a wall faster than a crawl.** Whoever drives (traffic, a bus, a taxi, the police, a farmer) and whatever way
  it was given, `Pilot.drive` first rolls the driver's own car forward in its head (`Pilot.wall`: the bicycle of `Kin.drive` under the
  driver's own wheel rule, pulling away as it means to, a little further than it takes to stop) and keeps the speed to what the brakes
  take off, down to `PILOT_CRAWL`, in the room the body has before it would stand in a wall (`Pilot.into`: a column more than a wheel's
  step above the line of the ground under the body; hills, ramps, humps and kerbs are ground). This is the assured clear distance ahead
  of the traffic law, put in the one place every caller goes through, so a caller with no look of its own is safe too: a taxi whose way
  ran two cells too near a house went through its corner at speed, because it trusted the physics to say what a wall is, and the
  physics of a car at speed says a wall breaks. At a crawl nothing changes: squeezing through a tight place, pulling up a cell from a
  wall and sliding along a kerb are the physics' business as before (a first version that also stopped a crawling car before any touch
  left a car standing for good at the mouth of a sunken lane it had entered askew). A body that stands in a wall already has no room
  either: it goes on at a crawl and no faster (with "free" there it pulled away along the wall and broke its next block). A way too
  near a wall is still a fault of whoever made the way; the driver just never pays for it with a house.
  Test: `tools/arena.test.mjs` (driver `bare`, `Pilot.drive` alone, breaks nothing on any stand; stand `house` is that corner).
- **A driver keeps its body off a wall, not only its middle on the line.** In a tight bend the outer corner of the nose sweeps half the
  length of a car wide of the line its middle keeps to a tenth of a cell. So the look ahead of `Pilot.wall` goes a body's length further
  than the stop, with a cell of room (`PILOT_PACE.kl`, `km`), and where the body would touch a wall the wheel aims elsewhere
  (`PILOT_CUT`: further along the way and up to 4 cells to a side of it, the least change that rolls free, held as long as it takes; a line that is free by half a cell is kept).
  This is for every driver, in the one place all of them go through. A taxi caught the lamp post at the corner of a street at every ride
  there, its middle dead on its line, and pressed on against it for a minute. Test: `tools/pilotcut.test.mjs` (that bend, and a post at
  168 places beside it: 66 of them stop a driver who holds the line, none stops this one);
  `tools/arena.test.mjs`: with walls close by on both sides (`street`, `esses`, `house`) the driver of the wheel alone touches a kerb a sixth
  as often as before and gets round the corner of the house, where it used to stand for good.
- **A driver sees the thinnest thing there is, and only what stops its body is a wall.** A trunk of one block beside the way held cars at
  the edge of a square for ten seconds, for four reasons, and each is a law of its own. The body rolled ahead is looked at so closely
  that no block fits between the points (`Pilot.into` with `sg`): a trunk slipped between two steps of the roll, was there at one look
  and gone at the next, and the wheel changed its mind each time. An aim is free only when the whole body has got past the thing, not the
  nose alone (`PILOT_PACE.kb`): else the wrong side of a trunk looks as good as the right one. The look along the way knows the line, not
  the body, so before it calls a thing beside the line a wall it asks the driver (`Town.ahead`, `Pilot.past`): it braked cars before a
  trunk they had the room to pass. And an aim far aside is taken only when it gets past, never as the best of bad ones. Test:
  `tools/pilottrunk.test.mjs` (that square at five paces; a trunk at 132 places beside its way: 85 stop a driver who holds the line, 17
  this one).
- **A nudge ends when the one ahead drives on.** A taxi nudges a vehicle that does not give way (`Taxi.patience`); as soon as there is
  room between them (`TAXI.gap`) it follows it like any other. Test: `tools/taxinudge.test.mjs`.
- **Drivers are raced before they are trusted.** A driving algorithm is a driver of the arena (`tools/arena.lib.mjs`:
  `ARENA.drivers.<name>`, anything that works the pedals and the wheel of `Drive.phys` from what a driver may know) and is compared with
  the driver of the game on the same stands by `node tools/arena.mjs board` before any of it moves into `Pilot`: hairpins, a narrow
  street, fast bends, a hill with a corner at its foot, humps and a ramp, a half-shut street, a house in the way, people crossing and
  walking in the lane, a slow leader, two crossing at a junction, others coming the other way through bends. The score counts what
  a passenger and a town count: finished, people run over, vehicles run into, walls touched, time, time off the way, time in the air, jolts. Turning round and parking have
  their own courses (`tools/escape.mjs`, `tools/cones.mjs`). The numbers of the driver of the game are a ratchet
  (`tools/arena.limits.json`): a change to `Pilot` may lower them, never raise them. Test: `tools/arena.test.mjs`.
- **Who comes behind me follows me; I never wait for it.** One whose way comes over my body first, going my way there, stops behind me
  (`fo` in `Pilot.cars`). Where a sharp bend lies between us the two headings alone say "from the right", and a driver at such a bend
  stood for everybody who came up behind it on its own street. Test: `tools/pilotcars.test.mjs` (a bend each way, others behind).
- **The answer of `Pilot.drive` is never thrown away.** Null means that the physics did not take the step, so the caller places the
  vehicle; a caller with no placing of its own asks `Pilot.roll`, which rolls it on along the way. Test: the same file reads the sources.
- **A jump is no speed** (`Sim.pace`). A body that a plan places has the speed of the way it covered, unless it could not have covered it:
  then it was put there, and it keeps the speed it had. A resident's car put on its plan had 1000 cells/s, kept it while it stood, and
  the drivers near it gave way to it. Test: `tools/carheld.test.mjs` (the clock moved).
- **A driver sees the people and the vehicles, whoever called it.** The look at who is on the way is in the one step every caller goes
  through, `Pilot.drive`, like the wall: people and animals by `Pilot.life` (a caller that looked itself this step, with a skip of its
  own, is not asked twice), every other vehicle of `Town.cars` by `Pilot.cars`. Before, each caller had eyes of its own or none
  (`Pilot.go` saw people, a line follower saw cars through `Town.ahead`, a way handed straight to `Pilot.drive` saw neither), so what
  a driver noticed depended on who had asked it to drive. `Pilot.cars` plans with the motion of the others: each is rolled on along its
  own way (the one its driver follows, `c.lw`) and every place of that way has the time its body comes over it (at the soonest, pulling
  away as hard as it can) and the time it has left (at the latest, at the pace it has); a place of my way is in conflict when those
  times overlap the time my own body is over it. A leader is followed at the safe speed of Krauss; one standing or coming the other
  way in my lane is stopped short of; of two whose ways cross the one on the right goes first. That last rule is fixed by where the
  two are, never by who is there first: a rule by arrival times changes while the two brake for each other, each slows, each then
  sees the place free, and they meet in it (measured: a car and a bus did exactly that). The one that waits takes a gap as the
  gap-acceptance models do, and keeps `cm` cells more room beside the place one on the move will be over than beside one that stands,
  so a vehicle that stopped to wait is not itself in the way. A caller that moves its line sideways on purpose (`o.ctl`: passing,
  going round) judges that move itself, as with the wall. So does a caller that already spaces the vehicles by rules of its own
  and says so (`cars: false`): the street traffic of `Town` (`TOWN_TR`: its cars are spaced and sent round each other by
  `Town.round`; two sets of rules holding one car do not agree on who waits, so until that one is folded into `Pilot.cars` the
  traffic keeps to its own), and the taxi on a shifted line or nudging aside one that does not give way (`TAXI_OWN`). Nobody else
  may: the list of those two is checked. One that stands is judged by the corridor of `Town.ahead`
  (`cs` of the two half widths): asking for more room than the caller above does, the driver stood for ever behind a car parked
  at the kerb that nothing saw as a thing to go round. Built on: Krauss 1998 and the right-before-left junction of SUMO (Lopez et
  al. 2018), arrival-time windows of its junction model, gap acceptance (Intend-Wait-Cross, Rasouli & Kotseruba 2022).
  Tests: `tools/arena.test.mjs` (stands `walkers`, `leader`, `cross`, `oncoming`: nobody run over and no vehicle run into by `bare`,
  which is `Pilot.drive` alone, nor by `pilot`), `tools/pilotcars.test.mjs` (closed loop of two drivers; one parked at the kerb;
  who may say `cars: false`).
- **The numbers of a driver are bred on stands it has not seen, one set for every kind.** The pace and the caution of a driver
  (`PILOT_PACE`: bends, the lock, the pedals, walls, people, other vehicles) and the weights of its wheel (`PILOT_CTL`) are genes with
  bounds (`tools/arena.genes.mjs`), not numbers put in by hand where they are used. `node tools/arena.mjs train` breeds them with the
  separable CMA evolution strategy (Ros & Hansen 2008) from the numbers the game has: every set of a generation drives every stand
  with two kinds of vehicle of that generation (car, tractor, van, fire engine in turn; a bus joins the examination) on variants of the stands drawn for it
  (radii, places, paces, the timing of who crosses: `ARENA.stands(c, vr)`), the same variants for the whole generation and new ones
  for the next, so a set that fits one radius or one timing does not last. The result is examined against the numbers of the game on
  variants no generation saw, by every kind, and replaces them only if its total is lower and it is worse in no harm (people run
  over, vehicles run into, kerbs hit, stands not finished). Three things follow. A bound is a law: no training buys pace with less
  room than the lower bounds leave. There is one set: a kind differs by its class (`Vcls`) and a driver by its traits
  (`Pilot.trait`), never by numbers bred for it alone. And a number of the driver that is not a gene is a defect of the table: a new
  one goes into `PILOT_PACE` with a bound. Tests: `tools/arena.genes.test.mjs` (the strategy finds the bottom of a bowl with axes a
  thousand times apart and one on a bound, the same seed the same answer; every number of `PILOT_PACE` has a gene and lies in its
  bounds), `tools/arena.test.mjs` (the ratchet of the trained driver).
- **The room a driver plans in is one floor, not all that can be got to.** `Plan.room` grows from under the car, column to column, and
  knew only "free": free at any height. A way down to the ground beside a bank leads under a bridge too, and the columns of its rails
  were free there, so a car that turned round on a track between two rails had a plan straight through them: it pressed against the
  rail, slid along it (164 cells once), gave up and got the same plan again. Two neighbours got to at heights no wheel climbs between
  (`DRIVE_STEP`) are no way from one to the other; the one got to later is a wall for this car. And a manoeuvre whose car has slid off
  the way of its move is given up there (`MAN_NO.off`), rolling or not. Test: `tools/planlevel.test.mjs` (rails, a bare edge, under the
  deck, a ramp), `pilotcars`, `tools/rdend.test.mjs` (a small car and a large one behind it).
- **A thing takes the room of its body, a walker the way ahead of it too.** The planner keeps the strip before a person free, for they
  are about to walk there. A post box or a cart of a feast is among the bodies of the street as well, and faces somewhere: ten cells of
  open square before a post box were closed, across a taxi that stood beside it. What stands about (`e.th` of `Nav.bodies`) is a box, its
  own length and width, as a vehicle is. Test: `tools/planlevel.test.mjs` (5).
- **Who has no room to turn round goes to where there is room.** A pickup stood for minutes at the end of a track: the track lies on a bank as
  wide as the car is long, corner to corner, and the search tried every pose of that strip until its budget was gone, tier after tier, though
  the ground opened twenty cells on. Whatever a car does to come out the other way round, somewhere it stands askew to that way with its
  longest measure across (`Plan.askew`), so a place where the body fits so is a waypoint of every such way. When the first tier finds nothing
  and that place is not here (`Plan.toTurn`, a gap of `PILOT_EASE` round the body), the driver looks `PILOT_WIDE` cells about and the search
  is led by way of that place: the way of a point to the goal through it (`Plan.turn`) is the bound of a pose that faces away, as the
  obstacle field is in hybrid A\* (Dolgov et al. 2008). From 5 of 24 poses at the end of that track there was a way, now from all. And the place
  to get back to is looked at from the ground that is there (`Pilot.stands`), not from the height the car has: up a slope every goal was
  under the ground, down it every one was an edge. The room of a search is grown from the ground under the car too (`Plan.level`), never from the
  height it is written down at: driven by its route a car is a cell or two over the road for a moment, the ground all round it was a drop then,
  and a pickup that had moved aside for another one on that bank found no way for two minutes, once in thirty times. Tests:
  `tools/planturn.test.mjs`, `tools/planlevel.test.mjs` (6), `tools/rdend.test.mjs` (2).
- **A driver's thinking is counted, not timed, and makes no litter.** A manoeuvre search (`Plan.gen`: hybrid A\* with the
  Reeds–Shepp words, 73_plan.js, 73_rs.js) took a third of the frame of a town with a taxi and made half of its garbage. Two causes,
  now rules. A search that runs in slices keeps its loop in a function of its own and the generator only hands out the slices: a
  loop inside a generator runs unoptimised, every number of it an object. And a candidate is tried before anything is made of it:
  the words are flat numbers (`RS.fill`), a word is driven pose by pose against the room (`RS.walk`, a quick look at every sixth
  pose first), and only the one that fits becomes poses (`RS.sample`). What a search costs is `Plan.work`, the bodies set against a
  room: not a clock, so the same on every machine. `tools/plancost.test.mjs` (no page) holds the work of eight scenes, 20 KB of
  objects a pose looked at at the most (150 before) and the way in slices being the way at once; the arena scores `think` (the
  work of a driver's planning, a second of the run for every 100 thousand) and its ratchet holds it for the driver of the game.
  Shots at the goal rarer with the distance (Dolgov et al. 2010) were measured and left out: in a manoeuvre nearly every pose is
  near its goal.
- **Where a driver stands is always a pose he can leave.** The search (`Plan.gen`) asks of every pose that nothing of the car's outline
  stands in anything, and asked it of the first pose too: a driver who had come up to a parked car until their bumpers met had no way
  at all, steered on without a plan and shoved the van in front out of its place. Now a start in contact is a start: along the way
  out no more points of the outline may stand in something than a step before (the rule the follower has, `Pilot.manIn`), and from
  the first clear pose on every pose is clear. Tests: `tools/plancost.test.mjs` (scene `nose`), `tools/escape.test.mjs` (`boxed6`).
- **A contact pushes one way only.** What touches a car keeps it from going deeper and never from coming away (the condition of Signorini, the
  one every contact solver holds). A car whose bonnet had come under the cap of a giant toadstool could not leave it: every pose near by
  still touched, so every step was refused, backwards as well. `Occ.leaves` tells the two apart by the depth of the touch before and after
  the step, and everybody who judges a step asks it: the physics (`Drive.glide`), the ground under the wheels (`Drive.buried`) and the
  look after the step (`Occ.keep`), which allows `OCC_SKIN` more, as the springs move the body by a hair in between. When the physics alone
  knew it, the look after the step put the car back sixty times a second. It is a law of touches, of the margin of a body: its core, the
  outline moved in by `OCC_TOUCH`, is never in blocks (the collision margin of Bullet and PhysX). A body whose core is in them is buried
  and is put out (`Drive.unstick`). The outline alone does not tell the two apart, it is looked at along the rim: a car the ground had
  come back over drove on through it, and one that lay across a steep bank sank through its side, for the springs let down whoever touched
  (`Drive.phys`: a car that only touches is not pressed into the blocks). The same border holds for whoever puts cars out (`Drive.caught`,
  `Occ.keep`): one of them took a touch for a burial and set a car that drove along a wall down eleven cells off. Tests:
  `tools/ledge.test.mjs`, scene 4 (a cap on a stalk, a stalk beside a car with its wheels hard over, 23 and 24 poses),
  `tools/undobody.test.mjs` (part 4), `tools/roll.test.mjs`; what a test counts as driven into a house is what went deeper than the last
  free pose (`tools/taxi.test.mjs`, the measure).
- **What got nowhere is not tried again from the same spot.** A driver who had pushed for two seconds against something the plan did not know
  gave the manoeuvre up, planned anew from the same place with the same room, and got the same first move, for minutes. The spot keeps the
  moves it refused (`Pilot.heldOn`, `c.mno`: direction and side of the wheels) and the next plan begins with another one (`Plan.gen`, `not`); it is
  the tabu list of Glover (1989). When nothing else is found the list is dropped. Tests: `tools/plancost.test.mjs` (held one way),
  `tools/pilotcars.test.mjs` (the move remembered; none for a driver who only waited).
- **A driver's look-ahead measures the way from the height of the way, not from its own.** `Town.wallAhead` takes every cell of the
  way ahead against the way's height there (`Town.hAt` on the path), the same for every kind and length of vehicle: measured from the
  middle of a 40-cell lorry on a deck climbing at 1/9, its own road 20 cells ahead was a "wall" and it stood two minutes at the viaduct
  into Königsstadt with the traffic queued behind (seed 20261129, release shots of build 452). Test: `tools/climb.test.mjs` (each kind of
  the road traffic climbs the steepest stretch of a road into a town without standing; a wall of blocks across it still stops a lorry).
### One side of the road

The world drives on the right, everywhere and for everybody: there is no left-hand world and no setting for one. One convention means
one geometry of lanes, junctions, stops, doors and wheels to keep right; a second one would double every one of them.

- **Every way a driver follows lies on the right of its carriageway.** The lanes of the home street (`TOWN_LANE`), of the roads
  (`Town.rdPath`), of the town streets (`Urban.lane`, `Street.lane`) and of the navigator (`Navi.lane`) are all offsets to the right of
  the centre line. No kind of vehicle has its own idea of a side: the stream of the street, buses, trips, the traffic of the roads,
  residents, the taxi, the post, the police. Test: `tools/keepright.test.mjs` measures moving vehicles against the land at seven places
  of each world (which side of the carriageway under them they are on) and the ways the navigator lays there and back.
- **One lane, the middle.** A road without marked lanes (a dirt track: `RD_CLS` with `ln` 0, the home street where `Terr.trk`
  makes it two ruts with grass between) has one lane, and its lane is its middle. Whoever drives it, of whatever kind, keeps to the
  middle and moves over to its side only while somebody comes the other way, then comes back. The offset of a line from the centre
  comes from the road (its class, its lanes), never from a fixed keep-right number: the navigator gave every point on a road half the
  width of the road as its lane (`Navi.rln`), on a track too, so the taxi and everybody else on a way of the navigator drove a track
  as if it had two lanes (40 261 of 40 384 points of car ways on tracks carried a shift of 7.5 cells), and the stream of the home
  street followed the lanes of the asphalt street (`TOWN_LANE`) over its track, 10 cells either side of the middle and beside the
  ruts, a cyclist 20 cells out in the grass. Now `Navi.rln` is 0 where the class has no lanes (as `Town.rdPath` always was), and
  the line of the street is `Town.lz(c)`: the lane on asphalt, on the track the middle and `c.lzo` of the way to the side, which
  `Town.oneLane` moves as the car rolls (1 while one comes at it within reach ahead: both see each other at the same distance, so
  both move over; 0 after). A cyclist keeps to the worn strip. Inside a settlement the streets of its plan have their own lanes.
  Tests: `tools/navi.test.mjs` ("one lane": no point of a car's way on a road without lanes carries a shift),
  `tools/onelane.test.mjs` (the home street as a track: a car either way, a bus and a cyclist alone; a car and a car, a bus and a
  car, a tractor and a van meeting: aside in time, no touch, back in the middle).
- **Everybody goes round an island, nobody over it.** The lane of a road (`Town.rdPath`) and a way of the navigator go round the island of a
  roundabout by one rule, an arc on the right-hand side (`Navi.isle`); the lane comes onto the ring and leaves it by a bend that touches
  both (`RD_BEND`), as a roundabout is drawn (NCHRP Report 672, 6.4.5 and 6.4.6). Every point of a lane inside the ring used to be pushed
  out to it by itself: the two next to the middle landed on its far sides, the chord between them ran over the island, and 212 of 226 lanes
  of one world did. Islands that run into each other are one island (`Navi.isles`): the way goes along the outside of them all. Taken one
  after another, the way round the second went back over the first. Test: `tools/islandlane.test.mjs` (drawn roads of every class, and the roads of whole worlds: the body of a car clear
  of the island, on asphalt, on the right of it, no corner a car cannot follow).
- **A way keeps right on a road however it was found.** A way has legs along the network, whose points carry the lane of their road,
  and stretches off the roads found by one search over the land, whose points carry none. That search takes the paved cells of a road
  where they go its way, on whichever side of the road they lie: the last stretch of a way to a place on open land ran on along a
  two-way road for 76 cells and drifted over the oncoming lane to the far edge before it left. A stretch off the roads that runs along
  a road hands that run back to the road: its points become the points of the road with the lane of the road (`Navi.onRoad`, asked by
  `Navi.gap`; the land names the road under a point and the place along it). A stretch that only crosses a road stays as it is.
  Test: `tools/onroad.test.mjs` (lines that drift across real roads, there and back, and lines straight across).
- **The right of a way is across its road.** `Navi.lane` moves a point of a way to its lane across the direction of the road there,
  taken between the points of the road about `NAVI_DIR` cells before it and after it: never from a neighbour that is off the roads (the
  place of the person at the end of a way) and not from a neighbour a cell away (the short pieces of street at a junction). With the
  direction taken between the two neighbours whatever they were, the last point of the road moved along the street instead of across
  it and every way of a car ended in a hook a lane wide. The way of a taxi to a person ends on the road (`Taxi.stop`): the piece from
  the road to the person is the walk and is never driven. Test: `tools/ways.test.mjs`, part `stop` (the ways to persons by the kerbs
  of whole towns; the old rule put back shows the hook).
- **A car stops along its street, never across it.** The way of a taxi ends before a turn on its last cells (`TAXI.tail`, `TAXI.bend`), also
  where that turn is no more than a right angle: the end of a side street shorter than the car is no place to stand. One way in three to
  a person by a kerb ended so, across the lanes, the nose between the trees of a square, and the ride on from there never began. The
  person walks `TAXI.tail` cells more at most. Test: `tools/ways.test.mjs`, part `stop`.
- **Every driver slows down before a bend.** Whoever gives a car its speed on a way asks `Pilot.bend` how fast its wheels keep to the bends
  ahead: the traffic, the police, the taxi and the ride of `?drive`. The taxi looked only at how much the way turns off its heading 14
  cells on; it came to a right angle of a street at 54 cells/s, went 16 cells wide of its line and scraped along the houses until it was
  let out by a manoeuvre. Test: `tools/taxi.pose.test.mjs`, part 3 (a taxi at full pace and a right angle, to either side).
- **A point of a lane is its lane's width from the whole way.** Moving every point of a way to its right gives the lane only where
  the way turns wider than the lane is far from its middle. On the inside of a tighter corner (a street corner 3 cells in radius, the
  lane 7 cells out) the moved points pass each other and stand nearer to the other arm of the corner than the lane is wide: they are
  not points of the lane, and the line through them is a hook, back along the street and round, which a car then drives. `Navi.lane`
  leaves such points out (nearer than .85 of the lane to a piece of the way within `NAVI_NEAR` lanes along it; against a piece with a
  narrower lane by that lane, and never against the two pieces the point itself ends), so the lane goes straight from its last true
  point before the corner to the first after it and `Kin.round` rounds that. It is the test every offset of a line has to pass, and
  the same law as in `Urban.lane`, where a piece of the lane that would be driven against its street is not driven at all. Test:
  `tools/ways.test.mjs`, part `stop` (lanes round corners of several radii on either side, and the ways to persons in whole towns).
- **A square is paved and furnished.** The plan of a town says "paved" for a square and draws its streets to the middle of it, and what
  is built on the square (stalls, a fountain, benches, trees) is in the boxes of the plan. So paving alone is not a roadway: one rule,
  `Urban.stands(P)`, names the cells of a square where what stands there leaves a car no room, and both nets of cars read it (the
  traffic of the town, `Urban.net`, and the navigator, `Navi.tg` and `Navi.streets`). Where streets met only on the square the net is
  joined round it over the roadway (`Urban.bypass`), so no town falls apart. Test: `tools/ways.test.mjs`, part `square`.
- **The driver sits on the left.** In every wheeled vehicle seat 0 is the left one of its row (or in the middle when the row has one
  seat), the steering wheel is in front of it, handlebars are on the middle line, and doors count from the driver's: even ones on the
  left, odd ones on the right. A model's +x is its left. Test: `tools/lhd.test.mjs` (every wheeled vehicle of `TOWN_VEH` and 24 looks
  of every class of the car generator, from the models as the build draws them).
- **A driver leaves its side for one thing only: to go round what stands in its lane for good, and only through a free lane.**
  `Town.round` (`74_town_round.js`) is one decision for every driver of a lane or a route (`stepCar`, `stepRoute`):
  - what stands for good (`Town.stood`): a wall built across the lane, a parked or empty car, one at a stop of its route, one that waits
    for a passenger. A queue, a red light and a person crossing are waited for;
  - which side: the other lane first (the left), the kerb side only when the left has no room for the body (`Town.avFits`: the ground,
    everything built, every standing vehicle, the edge of the asphalt, with a trailer in a line behind);
  - when (`Town.avClear`): the gap rule of a passing manoeuvre on a two-lane road. Nobody may be coming within the way of the move, plus
    the way they cover in the time it takes (with a margin), plus a clearance; nobody may be passing from behind on that side. This is
    the d2 + d3 + d4 of the AASHTO passing sight distance, and the rule SUMO uses for opposite-direction driving;
  - how: the lane moved sideways by an S-curve no tighter than the car turns, followed with the same wheel and pedals as any way
    (`Pilot.drive`); a driver stops a turn-out short of the thing (`Town.roundGap`) so that it has room to pull out, and with the lane
    free it never stops at all;
  - hardly out and somebody would be met after all: back in behind. Further out the move is finished, and whoever comes the other way
    keeps off its whole line up to where the car is back in its lane (`Town.avClaim`), not nose to nose in the middle of it;
  - no way round on either side (a wall right across the road): the driver waits and honks as before, and an angry one still rams it.
  Test: `tools/round.test.mjs` (a wall across one lane and a parked car in the live stream of the street, both directions; a car on a
  route; the decision with somebody coming, far off, and gone by; a wall right across the road; nobody touches anything, nothing is
  rammed, the other lane keeps flowing).


**A way through a town keeps to its net.** The navigator (Navi.town0) crosses a town along the net of its streets, which knows the lanes and the
one-way pieces. The street mask (Navi.streets) is only a bridge: it finds the stretch from an end the net does not reach to the nearest
point of the net, never the whole crossing while the net reaches both ends. A crossing on the mask cuts the bends and has no side.
navi.test counts the crossings on the mask over 200 cells (a ratchet: 485 before the rule, 57 known, where the two ends lie on parts
of the net that are not joined). keepright.test measures the ways of the navigator against the asphalt as built: a street piece counts
where the plan has asphalt out to its lanes on both sides of its line, and a roundabout with the mouths around it is nobody's side.

**Every way a settlement lays is in its net.** The net (Navi.tg) holds the street pieces of the plan and the lanes of the estates that
are paths (a dacha partnership, allotments, a kampong: Estate paints them and records them in `est.lanes` with their half width; the
lanes of the other estates are streets of the plan already). Without the lanes a place deep in a large estate had no way: further than
Navi.near looks from any street, the way crossed the village through its middle, over the plots and the fence, and a way to a plot was
searched on the mask from the street on, a crossing on the mask of its own. navi.test walks from two places in the allotments of a
village (seed 20261139, Akurnes: 149 of 1081 samples off the network on foot and 292 of 1236 by car before, none after).


**A joint of the car net is as long as its street is wide, no longer.** Urban.graph joins the end of a street piece to the body of
another across that one's half width (a side street at the kerb of an avenue). Past the end of the other piece the joint reaches only
as far as the narrower of the two: otherwise a ring of lanes round a square, 33 cells from the middle of a 62-cell avenue, gets a spoke
to the end of every piece of the avenue, and a way takes the spokes: along the avenue left of its middle, across the square. streets.test
has the three cases as a unit test and measures the drives of the residents (left of the middle: 1.03 % before the rule, 0.01 % today, limit 0.1 %; the avenue from the home street and its roundabout count as streets).
A joint says nothing of the way a street is driven: laid between two nodes that a one-way piece already joins, it leaves that piece one-way.
It used to make it two-way, so a one-way lane bent in pieces of 10 cells was driven both ways (0.5 % of the points of the residents'
drives, 0.05 % since, limit 0.1 %).
The rule is for what drives (Urban.net, Navi.tg), in every world. The plan of a town keeps the reach it was made with (Urban.graph
with `old`: Street.joinG, which turns one-way pieces two-way, and the tunnels of the underground): that net shapes the land, and the
land of a world already made does not change (gen.test golden). A derived view may be corrected at any time, a generated fact only
under a new generator number.

**Where no road goes, a way leaves the roads for as little as the land allows.** A driver's way is found on the roads first. A stretch
the network does not give is never a straight line through whatever is there: it is a gap (Navi.gap), found by the one search over the
land that every way off the roads uses (Navi.off: a weighted A* on a grid over the terrain function, in slices like the search on the
roads). The gaps of a way: a town whose streets do not join its two ends (before: straight through its middle and its houses, one
way in nine); a place a way is banned from (a taxi stuck there) that no other road goes round, or that the search on the graph never
asked about (Navi.cut); the first and the last stretch between a point and its road, up to NAVI_STUB; a way with no road at all. In
that search a paved cell (a road, a street, a car park) costs 1, open ground NAVI_OFF times more and more with its slope, so the way
takes every road that goes its way and leaves it only for what no road joins. Closed: a house, a yard or the water of a town plan,
a tree, a rock, water deeper than the vehicle fords, and any cell steeper than it climbs, whichever way the slope is crossed. Those two
limits belong to the class of the vehicle (Vcls.lim, VCLS_OFF), not to the taxi: every caller of Navi.way and Navi.off hands the limits
of its own car over (the taxi, the police, the fire engine, the works truck), and the navigator of the player in a car takes the same
gaps. The search reads the land as the seed gives it, so the same way comes out on every device for land nobody has built on; a way
is still sent to the other players by the one who drives it (Lock), because blocks set by players count where the land is loaded.
What it cannot reach it does not pretend to: the stretch stays the straight piece it was and the way says so (out.miss).
A stretch that runs along a road is handed back to the road with its lane (Navi.onRoad), but not where the axis of the road runs
through a banned circle (Navi.shut): the search had gone round the place on the edge of the road, and the points of the road led back
through it.
Test: `tools/offroad.test.mjs` (lands made by hand: a ridge with and without a pass, slopes per class, a ford, a road the same way,
a banned circle, slices; the worlds of the game: no town crossed through its middle or through a house, every road to a place banned
and the way still found, the same way twice). navi.test's ratchet of routes that leave the network inside a grown town went down with it.

### The film of a ride

The page opened as `?drive` (or `?drive=<number of the world>`) is another way into the same game: a ride with no end, seen from outside, to
be watched and not played (`98_film.js`). It is made of what the game has, so that everything seen there is a thing of the world.

- **A ride for show is driven by the driver of the game.** The car is a car of the town, its way is a way of the navigator, it is moved by
  `Taxi.drive`, with the lights, the rules and the physics of every other vehicle; `Cruise` (`79_cruise.js`) only says where to go next and at
  what pace (`L.top`), and joins the next way on long before the last one ends. A line of the ride never grows: what lies far behind is cut
  off it. Where to go follows from the number of the world, so the same number is the same journey.
- **A lane is kept free by not feeding it, never by taking cars away.** A driver may hold the lane of its way (`Town.keep`,
  `74_town_kept.js`): whoever would come into the world in that lane ahead of it, going its way, does not come. All doors of the ways ask the
  same question (`Town.keptAt` in `Spawn.way`, in the stream of a road and in its far look), so it holds for every kind of vehicle at once,
  and nobody in sight vanishes or swerves for it. The oncoming lane, the lanes beside and the side roads stay alive, for a road with nobody on
  it is not what was asked for, but while the lane is held they carry `KEPT.share` of their usual stream: a morning peak at a crossing holds
  the ride as surely as a car in its own lane. The hold lapses by itself, and a world shared with other players has none (`Lock.net()`;
  `Town.net()` is the street net of a town, and asking that one instead left the rule off in every world with a town).
- **A way is a line a vehicle can drive.** Where two pieces of a way meet (a road and the street it runs into, a guess through a village) there were
  jogs of a few cells: a hook past the corner and back, a corner in three short pieces. The arc between two short pieces is as small as they
  are, so every driver of the navigator stopped there and turned round in three moves on an open street. `Kin.unjog` draws the way again
  round such a corner through the points that make it smoothest, never further than `KIN_JOG` cells off the way (a shortest path over the
  chords that stay near it, Imai and Iri 1988), before `Kin.round` rounds it. In nine ways of each of three worlds the places that turn by more than
  100° within 12 cells fell from 84 to 7. It stands in `Navi.carWay`, so it holds for everybody who drives.
  A corner that keeps short pieces beside it still gets a small arc, and a car turns in 18.6 cells: 510 bends tighter than that were left on
  120 ways of three worlds (128 km), and a car ran wide there into a kerb or a post. `Kin.ease` is the last step: an elastic band (Quinlan and
  Khatib 1993) with the turning circle as its bound (DL-IAPS, 2020) hands a bend tighter than `KIN_TURN` on to the points beside it, no point
  further than `KIN_JOG` from where it was; 100 are left, corners with no room for more, which a driver takes in a manoeuvre. Whoever draws a
  way for a vehicle ends with it, and a stretch without a tight bend stays point for point (`tools/wayease.test.mjs`).
  Where the lane turns back round the point of a wedge between two roads no 3.5 cells help: the arc was ten cells, a car with the wheel hard over
  came out fourteen cells wide, against the far edge, and stood. A driver swings out first, and so does the way (`Kin.sweep`, the last step of
  `Navi.carWay`): away from the bend, round it and back into the lane, three arcs of `KIN_TURN` (the CCC words of Dubins 1957; the swept path of
  AASHTO). Of all the swings on the carriageway the one that stays nearest to the lane is taken, never further than `KIN_WIDE`; where the road has
  no room the way stays as it is. What is carriageway is asked of the roads and the plans (`Navi.drives`), never of the blocks, for a way is
  laid far beyond the land that is made. 25 bends too tight on 22 km became 5 (`tools/wayswing.test.mjs`).
  The streets of a town are ways too. The lane of a leg had a corner of seven cells at every crossing; a driver walks round a bend tighter than
  the lock of his wheels (`Pilot.lock`), the next one is let into the crossing only when he is out of it, and the road behind the gate stood:
  480 car-seconds of halts in 140 s at one gate, about 100 now. `Town.legOf` ends a leg with the steps of `Navi.carWay`, on the asphalt of the plan: a
  corner is taken in a swing over the crossing, no side of the body goes over the kerb, no step touches a house. Two things decide whether that
  helps, and both were wrong at first. The circle is the vehicle's own (`Kin.rmin` and a margin): on a circle for a car a pickup still walks, and
  everybody behind it. And the line is even, a point a cell: over chords of two cells the driver feels every other piece as a bend he has no
  lock for. How fast a bend tighter than the lock is taken is not a yes or no: 20 cells for wheels that turn in 21 was a
  walk, 4 cells/s, on two of three legs through a town. What counts is how far the heading falls behind the way in it: up to `KIN_LAG` the car keeps by
  its line and goes at the pace that lets the wheels go hard over (12), behind that it walks (a bend 3.5 s instead of 7, and nowhere a cell wider: `tools/bendpace.test.mjs`).
  A long one that cuts such a bend by more than `KIN_SWING` (half a lane: a bus, a fire engine) walks: at a pace it is in the oncoming lane before the
  other one can stop (6 of 20 meetings in the arena touched, against 2 at a walk). Two bends that follow at once, where a street is set off sideways at a crossing, are one
  manoeuvre: the swing of the first left no room for the one of the second, and every car went over a wide empty crossing at 4 cells/s for twelve
  seconds, the head of the queues of half a town. `Kin.bow` lays the shortest way of turn, straight and turn (Dubins 1957) from before both to behind both,
  no further than `KIN_BOW` from the lane, and only for a vehicle that the way as it was would make crawl (`Kin.tight`); the way of the other direction comes no
  nearer. That second lay is made only of a way that may be at all (`fit`), and asks nothing again that the first one found (the `memo` of `Kin.sweep`); what
  the net of roads says of a place is asked once for a town, not once for every car (`P.tar`): a van's leg had come to cost twice as much. So a jam is read
  from its front: not who stands, but how long the crossing before the first of them takes for one car. Test: `tools/legway.test.mjs`.
- **A road goes on through every place it comes to, a village as well as a city.** The car net of a settlement (`Urban.net`) was made of the
  list of streets that only a planned town has, so a village was the end of the world for whoever came along a road: each car found no way
  on, turned round on the lane before the first house, and the row behind it stood (seed 4242, the highway into Montada at -3860,2820). The
  navigator had known the streets of villages all along. Now one question gives the streets of any settlement, `Urban.rd(P)`, and the net, the
  crossings (`Town.crosses`), the way in and the way out (`Town.roadIn`, `leave`) all ask it. Whoever drives on streets needs what
  stands on them: `Urban.obst` knows every box the plan put up between the step wheels climb (`URB_CLIMB`) and the roof of a car
  (`URB_ROOF`), whatever its kind: with a cell of room when it stands on the street, with none when it stands beside it (a wall at the edge closed streets of towns). Test: `tools/villthru.test.mjs` (40 villages of four worlds).
- **Traffic divides by what the roads carry.** The way out of a place, and the way on at the end of a road, was drawn from all roads alike: one
  car in two of a highway turned into a dirt track of one lane, a hundred times its traffic, and the row before the track stood back
  through the village. `Town.rdBy` takes each road as often as it is driven (`Town.rdPeak`, the same number that makes its own stream): turns
  estimated from the volumes of the arms (NCHRP Report 255), drawn by weighted sampling without replacement (Efraimidis and Spirakis 2006), of the
  seed of the driver, so every device has the same answer. Test: `tools/rdshare.test.mjs`.
- **A flow is the flow of its narrowest place.** The road ends at a village and goes on as its one street, so its lanes bring no more than that street lets
  through (`Town.rdFlow`, `RD_VILLAGE`; the cell transmission model, Daganzo 1994). A driver who finds the next road full waits on that road while
  its beginning is free (`Town.rdTakes`), not in the streets he came through. No vehicle of the widest turning circle (`RD_WIDE`) takes a road that goes on as
  the street of a village: a limousine stood across the only crossing for half a minute. Test: `tools/rdshare.test.mjs`.
- **Legs of one trip are one way.** A leg of the streets begins on the last cells of the leg before it (`lead`, `Town.legEnd`), as it always did behind a
  road: joined end to end every one of them had a corner at the joint. Where one ends and the next begins is asked in one place for every mode of
  driving, on the way and coming back to it (`Town.handOver`). A driver who has lost his way (`Town.astray`: `STRAY.d` cells beside it for
  `STRAY.t` seconds, or its wheels turn and it does not move) looks for it anew and does not crawl on by its last bend. One that another car
  touched at a walk has not lost it: as long as it is on its line (`Town.onWay`, `STRAY.on`) it drives on (it manoeuvred back across the street, touched the next one, and
  five of the eleven cars of a queue stood askew). The same line lets one back in: it is on its way
  again as soon as it stands so near it, and takes its turn with the others. It had to come within a cell, had no room for that in a queue, and stood 168 s with the street behind it. A turn back is refused by the shortest one there is
  (Dubins 1957) between its two sides, not by one length: that took a round of a block for a turn on the spot, and a long car, with no way
  out left, turned across the street (`Town.rmSharp`). Tests: `backway`, `villthru`, `legturn`.
- **Everybody who watches is in the same car, and no server says where it is.** The ride is a train and its place a timetable (`79_tour.js`): a new
  ride with another car in another country every `TOUR.len` seconds of the week, every piece of a way
  has its seconds (`Cruise.secs`: a street of a settlement twice those of a road), the hour
  (`Film.clock`) and the weather (`Film.part`) follow from the same clock. Whoever opens the page works the way out up to now, waits behind the
  curtain till the land is made, and joins the car at full speed on a straight stretch; the driver then keeps to the timetable by his pace alone
  (`Tour.pace`). For this the way must not depend on who asks: it is searched with the plans of all settlements on it made first (`Navi.way`,
  `full`; with a guess through a town whose plan was not there yet two pages drove two ways, and both into walls), it goes on from the road
  before a settlement and, where that is a dead end, from further back (`Cruise.follow`), and the time gone is counted from the end of
  the line (`Cruise.gone`), for a driver who goes round something draws the line anew from where the car is.
- **A way that a car cannot turn along is no way.** Where two roads meet at a sharp fork the search over the network may turn back on the spot:
  right for a point, but a car swings out over the edge of the road and ends up on the slope or under a bridge. `Cruise.fold` finds a
  turn of more than `CRUISE.fold` within 30 cells, `Cruise.whole` takes such a way as far as a little before it, and the ride goes on elsewhere from
  there; the joint of two ways is looked at the same (`Cruise.join`). A dead end is met `CRUISE.lead` seconds before the car, from further and further back, so that the ride turns off at a junction and is
  not begun anew more often than it must. Tests: `tools/cruise.test.mjs`.
- **A viewer is seated where the timetable is, not where it was convenient.** The way behind a viewer is cut off only behind the place they
  come to (`Cruise.wind`, `at`), the straight stretch to join at is the nearest one, ahead or behind (`Tour.straight`). The car is joined at the
  pace the timetable has there (`Tour.speed`), and the slower that is the shorter the stretch may be: with the room of a fast road asked for in
  a town, the seat was the next road out of it, half a minute early. And a car that is early drives
  slower than the timetable on an open road too (`TOUR.k`), or it would stay early. The hours since the first morning (`Life.T`) go with the
  time of day (`Film.sky`), whatever frames a held up page missed. Tests: `tools/tour.test.mjs`.
- **A camera that looks for a view is a director with a table, not a script.** `Cine` (`79_cine.js`) has idioms (behind, drifting round, from
  the side, low at a wheel, ahead, high, waiting in the grass, at a puddle, on a rise), each with the time it may last and the pause before it
  comes again. A shot is tried before it is shown: rays from the vehicle to the camera at moments of the shot to come, on the way the car
  is going to drive; what is behind it (water, relief, the low sun, a town), the rain and the bends ahead make its score. Between
  following shots the camera flies (critically damped springs, the same at any frame rate); a standing camera comes and goes by a cut, and never stands on
  a carriageway. It flies where others drive: whoever comes between it and the vehicle, now or in the next second, it rises over like a crane
  (`Cine.over`: how high the eye must be for the line to the roof to pass over every body), and in dense traffic the shots close to the road
  are taken less. The viewer may take the camera (`Cine.turn`, `Cine.zoom`: a finger, the mouse, two fingers, the wheel) from where it is, and
  `CINE.back` seconds after the last touch the director has it again. On the head (a headset, a phone in a viewer, the gyroscope) there are no
  shots and no cuts: the eye rides a little over the roof of the vehicle at an even height, and nothing but the head turns the view. In a film the
  viewer only looks: no hand, stick or tap acts in the world, and no sign or dot of the game hangs in the view (`tools/ridelook.test.mjs`, with
  a made-up headset in a real page). A shot ends where a phrase of the music begins (`Music.at`), and at once when the vehicle is lost from sight.
- **A puddle is a look of the ground, not water of the world.** Rain puts no water into the world (above), so where a puddle lies is a function of
  the place and the rain, the same in the shader and in the game (`Puddle.at`, `PUD_GLSL`, whole-number hashes): it stands on hard level ground under
  the open sky, grows with the rain and dries with it, and nothing of it is saved or sent. What stands in it is the picture itself, mirrored
  (`Puddle.run`): so a lamp, a sign or a tail light is in the water without anybody saying so. The WebGPU picture (off by default) has wet
  ground and no mirror yet.
- **A page to be watched keeps nothing.** It reads the settings of the device and writes none and makes no saved world (`store.ro`).

Tests: `tools/cruise.test.mjs` (the choice of places, the joint, the kept lane and its doors, the springs, the idioms and their scores, the
puddles of the shader against those of the game, the corners a vehicle can take, the programme of the sky), `tools/tour.test.mjs` (two pages opened at different moments sit in one car), `tools/spawn.test.mjs` (the door refuses a kept lane).

- **A picture of the ride all around is the same pipeline six times, not another one.** `?drive&pano` (`79_pano.js`) updates the world once and draws the
  sides of a cube round the eye, each through everything a usual frame goes through (`Render.begin`, `Render.post`), then unrolls them into one picture
  for a 360° video. A side is drawn wider than it is shown (`PANO.rim`), because bloom, outlines and mirrors take from the pixels beside. The land is as
  fine by the angle as in the usual picture (`Pano.err`), whatever the size: finer land for more pixels cost half the frames. The middle of the picture
  comes round after the vehicle slowly (`Pano.follow`), since nobody can stop a video that turns by itself. `tools/pano.test.mjs`.
- **A view the picture is made of counts as the view of the frame.** The eyes of a headset and the sides of a panorama carry `cam.of`, the camera of the
  frame, and `Vis` takes what they see as seen: bodies come and go by degrees and cast their shadows there too (`tools/vis.test.mjs`).

### The home street is a road like any other

- **A road that ends in another road is no dead end.** The roads of the network come to both ends of the home street, and a car that
  drives in goes on along the street, in the lane it is in, from the point where it is: nothing jumps, and trailers come too
  (`Town.rdHs`, `Town.rdIn`). A car in a lane leaves the world's list only past the end it drives to (the end behind it is where it came
  in). Before, a car in sight had to turn round at the end of its road, the way into the street was no way it knew, so the first one
  stood there for good with 27 behind it, and nobody passed the house. Test: `tools/rdhome.test.mjs`.
- **Nobody waits in a lane for a place it cannot get.** A stall is measured before it is taken: the car, its neighbours in the next
  stalls and the room between (`Town.free(sp, wid)`). When the way in turns out taken all the same, the driver gives the stop up and
  drives on (`Town.shopOff`).
- **Whoever backs out gives way first, and is given way after.** A car leaves its stall only while nobody is upon the ground it will
  sweep: every car counts with the length it needs to stop (reaction 1.2 s and braking), and so does another car backing out
  (`Town.outFree`). From then on the swept ground is taken, and those who come stop short of it (`Town.backWay`, read by `stepCar` and
  `stepRoute`). It is the rule of real traffic codes (the one who reverses into a road yields to those on it), and it leaves no pair of
  cars waiting for one another. Backing out, the rear axle leads from where it stands, so the car neither creeps forward nor jumps.

### A timetable is a plan for an agent, never a script for a body

Anton (2026-12-02): repair crews, taxis and police obey the common rules of cars and people; they only have the agency for their own
task. The same holds for whatever keeps a timetable on the water and in the air: the timetable says where the mover should be at time
t (a pure function of the seed and the clock), and an agent steers the mover's one physics to it.

- **Every hull moves by `Hull.phys`** (`src/game/77_hull.js`: surge with linear and quadratic drag, sway, first-order Nomoto yaw, after
  Fossen's 3-DOF surface vessel model), the rowing boat, the kayak, the island ferry and every ship of the sea lines alike. The player
  gives its controls with the joystick (`Boat.step`); **the helm** (`Helm.follow`) gives them for a ferry or a ship: the plan's velocity
  and acceleration fed forward through the inverted hull model, the error in the body frame fed back, the sideways error turned into a
  heading by line-of-sight guidance (Breivik and Fossen). A hull is blocked only by a vessel of at least a quarter of its mass and
  shoves a lighter one aside (`Hull.shove`).
- **Every saucer moves by `Hover.phys`** (`src/game/78_hover.js`: a point mass with a limited thrust against linear rotor drag; the disc
  tilts towards its thrust, as a multirotor's attitude follows its acceleration), flown by its pilot (`Hover.seek`).
- **A chairlift's cable is a rail body** of the one rail physics (`RailPhys`, `src/game/09_rphys.js`, as the trains and the roller coasters):
  the drive at the bull wheel keeps it on the clock with throttle and brake alone (`Lift.cable`, `src/game/77_lift.js`), and a rider on
  the way up is a load it pulls.
- **Near the player the physics moves it; far away it sits exactly on the plan** (`Helm.keep`, `Hover.keep`), with the plan's velocity,
  so coming near never makes it jump. Nothing is stored: after a reload the plan puts it back.
- **A voyage sweeps only open water: deep, and nothing built over it.** A ship turns in a turning basin off its berth (PIANC: a swing
  circle of 0.6 of its length plus a margin, `Port.swing`), goes astern onto the berth bow out, and a lane is checked along its whole
  length and its turns (`Port.clear`), so the hull that follows the plan never runs aground. Fix a plan that crosses land in the
  generator, never by letting the hull pass through.
- **The ship of a voyage is one that has room at every berth it uses.** The pier of a village is 76 m and its shore may come round
  beside it: a ship drawn for a voyage by the dice lies alongside, moves sideways off the pier, runs ahead to its turning basin and
  swings round there, and all of that has to be open water under the whole hull (`Port.room`). When the drawn one has no room, the next
  of its list sails (`Ships.fit`), and when none has, the voyage is not sailed. A 57 m catamaran had its stern over the beach of a
  village pier and ran aground on the way out of every bay cruise there.
- **A timetable is no faster than the helm can keep in its tightest bend**: the sideways pull v²/r stays within what the hull gives
  (`Ships.pace`, `SHIP_LAT`; the bend is measured over chords, a hull answers its helm in seconds). A hovercraft at 64 cells/s on the
  half circle of a bay cruise slid 19 cells out of its lane.
- **The test of a plan goes through the path the game takes.** The voyages of the bay cruises were never in `tools/voyage.test.mjs`
  (it built its own list of voyages), so the two defects above and a lost port (the comment rule in Robustness) stood from build 457
  to 2026-12-03. The test asks `Ships.spec` and `Ships.build` now, as the game does.
- **What is built counts as the land does** (Anton, 2026-12-03: a ship lay at its berth across the roadway of a road bridge). The
  generator of the ports and voyages read the landscape alone, and the road out of a town leaves the shore for its bridge at the very
  point the town's pier does. One question now serves every level that puts a ship somewhere, `Port.open`: water deep enough with no
  deck of a road, a railway or a footpath over it (`Terr.dk`: the deck with the margin its piers, towers and cables stand in) and no
  pier in it. A port stands where nothing is built over its pier and its berths: from the point of the shore nearest its town it looks
  along the shore to either side (`Port.find`, worlds since `PORT_OPEN_GW`). The whole rim of a turning circle is open (whatever is
  built comes into a circle across its rim), and so are the strip of a lane and the room of a berth (`Port.room`). Then **the voyage
  is checked as a whole, with the hull of its own ship, before anybody sails it** (`Ships.sound`, as a passage plan is checked on the
  chart: the route check of an ECDIS, IMO MSC.232(82)): the pieces were checked as pieces (a lane as a strip between the ends of two
  piers), the ship sails from its own turning basin, rounded at the bends and to the right of the ship coming the other way. The check
  is part of choosing the ship (`Ships.fit`, with the facts a worker works out): a voyage one ship fails is tried with the next of its
  list, and one that every ship fails is not sailed, in the worlds made before too. And **the physics holds the rule for every hull,
  whoever made the plan**: a hull lies only where the air over the water is clear to its own height (`Hull.free`, `Hull.air`: the
  decks of the landscape, and where the blocks are loaded whatever hangs over the water), so a ship stops at a bridge and a kayak
  goes under any bridge it fits under.
  Generalisation: *a plan is checked against everything the world puts in its way (the land, what is built over it, the structures
  of its own kind), and as the thing that will move, not as the pieces it was put together from.*
- **Two hulls never take the same water at the same time: the timetable of a harbour is made as one.** A ship follows its timetable,
  a pure function of the clock, so nobody can wait for anybody on the day, and far from the player nothing but the timetable places
  a hull. The timetables were made each for itself: in seven worlds the hulls of 31 pairs among 56 ships went through each other
  within six hours (on the lanes, in the turning basins that lie over each other off one pier, over a ship at its berth). So the
  waiting is put into the timetables (`Ships.slot`): the voyages that share water (those of one port, and of the two ports of a line)
  get periods that divide one common period, each lying longer at its berths for it, and the start of each is moved a step at a time
  until, over the whole common period, none of its hulls comes within `SHIP_GAP` of a hull already placed (`Ships.apart`, the line
  first, then the ships of the ports' own). It is a periodic timetable as railways make them (the periodic event scheduling problem,
  Serafini and Ukovich 1989: events of one period with bounds on their differences), solved by putting the voyages in one after
  another and checked with the hulls themselves; in a port it is the berth window a liner is given. It is part of the facts a worker
  works out, the same from either port of a line; a voyage that finds no place is not sailed, a line whose two ships would meet
  each other has one ship.
- **The water of a berth belongs to the ship that lies there** (`Port.moor`): a ship at its berth cannot give way, so no lane leads
  over that water (`Port.clear`) and no hull under way at sea or swinging round in its basin is over it (`Ships.sound`); a ship comes
  onto its own berth sideways and leaves it so.
  Generalisation: *whoever follows a clock cannot give way on the day; the giving way is put into the plans, and the plans that
  share a space are made together and checked together over a whole round of their common period.*
- **No two aircraft share ground: the timetable of an airport is made as one, and the field is laid for the wings that use it**
  (Anton, 2026-12-04: aircraft went through each other on the ground). An aircraft of a route follows the clock (`Air.when`), and
  every route had its start from its own hash: in one world 138 pairs of 38 aircraft overlapped within two hours, on the taxiway,
  on the runway, at the stands. Three causes, each mended where it was made:
  - *the ground is one circuit* (`Air.way`): every aircraft of a field takes off and lands the same way along the runway, as on a
    real field where the wind names the runway in use, so nobody meets anybody nose to nose: stands, taxiway, the end of the runway,
    the runway, off it at the first connector beyond its stand, back along the taxiway. A flight turns towards the other town in the
    air. Flights used to leave towards the other airport and come in from theirs, head on on the one taxiway;
  - *the field holds the wings* (`AIR_APART_GW`, new worlds): the taxiway lay 22 m from the centre line of the runway and the wings
    are 28 m, so an aircraft on the runway and one on the taxiway beside it could never be there at once, and no timetable had room
    for the routes of a busy field. The runway lies 30 m off now (`A.rv`); the taxi line of a seaplane dock moved for the same
    reason. A field of a world made before stays as it is and flies fewer routes;
  - *the timetable* (`Air.slot`, `src/game/38_airslot.js`): every route of the world goes round in a whole number of one period
    (`AIR_P0`), so the traffic of a field repeats; a route has two numbers free, its start and how much longer it stays at one gate
    than at the other, and the routes are put in one after another, each at the first start at which it meets none of those before
    it at either of its airports (the same periodic timetable as a harbour's; on the ground it is the routing of aircraft one after
    another round the time windows of those before, Ravizza, Atkin and Burke 2013). What "meets" means: the outlines of two
    aircraft, fuselage, wings and tailplane (`AIR_K.box`, `Outline.hit`), nearer than `AIR_GAP` while either moves, an aircraft at
    every other stand and the pilots' own by the hangar counted as standing there always; and the runway holds one aircraft at a
    time, from ten seconds before a touchdown until it is back on the taxi line, from leaving the taxi line to line up until it has
    lifted off (the runway separation of ICAO Doc 4444, 7.10). A route that finds no place is not flown.
    A field full of routes is looked through twice (`AIR_FINE_GW`): in steps of 5 s, and where no start is free, second by second.
    A free place 4 s wide is a place; longer stays at the gate would give none, for the ground repeats with the period anyway.
  The airports are endless and every route shares its fields with up to six others, so *the order of putting in must end near*:
  a route along a row of regions has the rank of its western end's column mod 4, one along a column 4 + its northern end's row
  mod 4; a route is three regions long at most, so two routes of one kind at one field never share a rank, and a route waits only
  for neighbours of a lower rank (`Air.before`): at most 20 routes in the worlds of the test, the same answer in whatever order the
  routes are asked and a piece at a time (`Air.step`, as the page asks).
  **One question of two outlines for everything planned ahead** (`Outline`, `src/game/30_outline.js`): rectangles along the body's
  own axis, each widened by half the gap; a hull is one rectangle (`Ships.lap` asks it), an aircraft five, checked against the
  columns of its model. Whoever plans a place for a body before it is there (a berth, a stand, a parking place) asks this, with
  the body's real outline.
  Generalisation: *a timetable cannot make room that the ground does not have: first the ways are laid so that those who use them
  at once fit side by side and never face each other, then the plans that share them are made together; and a plan made together
  over an endless world needs an order of making that ends within a known distance.*
- **A port stands where a ship can leave it: the place of a thing is tried with the question its use asks** (the critic of the sea,
  2026-12-03: three ports of one world with a pier and no voyage; in 40 worlds 13 ports of 109). A port was placed by one rule (open
  water beside the pier and a little beyond its end) and sailed by another (a turning basin, a lane 1400 cells out at least, a hull
  over water all the way), so a pier went out into a cove 150 m across, or behind the bridge of the road along its shore, and no
  ship of its list could ever sail from it. Two halves:
  - *the place* (`Port.leaves`, since `PORT_LEAVE_GW`): a place along the shore is taken only if the smallest ship of the port's own
    list has room at its berth and in a basin off the pier (`Port.room`) and a tour of the home ship has water (`Port.tour`); else
    the next place along the shore, else no port. It is asked of the ground with that port and the ports that come before it
    (`Port.elders`: a city before a town before a village, a dice of the cell among equals; `Port.open` dredges their basins and
    sees their piers and berths, and no port that comes after), so a town does not take a place whose only way out leads over the
    berths of the city beside it, and the answer is the same on every thread and in whatever order the ports of a coast are found;
  - *the use* (`Port.tour`, every world): the tour of a home ship is as long as its water: the length drawn for it first, then
    turning to the other side, then shorter with a tighter turn (`PORT_TOUR`). The first try is the tour as it always was, so no
    voyage that sailed has changed, and the piers of the worlds made before that stand in a bay sail too.
  - *the water between harbours* (`Port.others`, `PORT_OWN_GW`): two ports a bay apart each made their own timetable over the same
    water, and a tour of one crossed the lane of the other with nobody to give way. A tour keeps clear of the lanes of the other
    harbours and of the tours of ports of a higher rank by what both hulls sweep as they turn (half the beam and L² / 8R), the way
    a vessel not using a traffic lane keeps clear of it (COLREG rule 10). Where the water has no room for the whole of it the tour asks for half, then for none: it is
    never lost to the rule
  Generalisation: *a generator that places a thing and a system that uses it ask the world one question, through one function; two
  rules for one fact drift apart, and what falls between them is a thing that stands and can never work* (the same shape as the
  pier under a bridge above: there the place did not ask what was built, here it did not ask whether a ship gets out). What the
  land of an older world keeps (a pier in a cove) is counted, and the count may only go down.

Enforced by `tools/hull.test.mjs` (the oars give what they gave before, three ships of 30 to 300 m and the ferry follow their plans within
a few cells, land and heavier hulls stop a hull, lighter ones are shoved, far to near without a jump, the saucer) and
`tools/voyage.test.mjs` (every voyage the game sails, the bay cruises included, of six seeds and of the world of the find, as it was
made and as it is made now: the hull over water, under no deck and through no pier, the helm within 1.5 % of the length; no pier under
a deck; a tall hull has no place under a deck and stops at it full ahead, a low one passes; the ships of the catalog fit the berths
kept open for them), `tools/harbour.test.mjs` (the ships of seven worlds over six hours of the clock: no two hulls overlap, nobody
under way is over the water of a berth, the timetable of a line is the same fact from either port, the periods of a harbour divide
its longest, nobody's stay at a berth is cut, a floor on the count of ships), `tools/airground.test.mjs` (the airports and docks of
five worlds, as laid now and as laid before, an hour of the clock a quarter of a second apart: no two aircraft overlap by the columns
of their models, one aircraft on a runway at a time, one way along every runway, whole periods, no gate shorter than the boarding,
the same route from either end, in either order and a piece at a time, a floor on the routes that fly), `tools/idle.test.mjs` (tours on made water: the open
coast keeps its tour point for point, a bay gets a shorter one off its shores, a cove none; in eleven places of seven worlds every
port sails a voyage and the ports are the same in either order of asking, and in the same worlds as made before no tour that
existed has changed and the idle piers are counted) and
`tools/liftcab.test.mjs` (the cable on the clock, a rider's load, catching up without overshoot, the same at any frame rate).

### What the wind turns is a body on the wind run of the clock, and it stands where its wind is

A thing the world obviously has and the game lacks is asked for as one sentence, and the answer is never one prop: it is the place
the thing has in the world, the body that moves, and the clock both agree on. Windmills and wind turbines (worlds since
`MILL_GW`, `35_mill.js`, `77_mill.js`) are the case that wrote the rule down.

- **A machine stands where its reason is.** A mill is built by the culture that ground by wind (`MillGen.kindOf`: the stage mill
  of the Low Countries, the tower mill, the white tower of the Mediterranean with jib sails, the wooden post mill of the north and
  the east, the wind pump of dry ranch lands; a city has none at its edge) on the highest ground just outside its village where one
  may stand (`Terr.mill`). A wind farm stands where the wind is better than anywhere: on a ridge (the topographic position index,
  `Terr.tpi`), by the sea or on an open plain, as a row across the prevailing wind of the world (`Wind.dirOf`) with three rotor
  diameters between the towers (the rule of thumb of wind farm layout is 3 to 5 across the wind), every tower on the highest
  ground a few steps along the wind from its place (`Terr.windFarm`). A place is refused where anything was before the mills: ways,
  settlements, fields, water, ports, airports, the homes of animals, the odd things of the land.
- **The room of what turns is part of the place.** The sails sweep a volume that depends on the wind, so the place answers for
  every heading: the land, the trees as tall as the lowest point of the sails, the houses of the village and the mill's own tower
  and stage stay out of it (`MillGen.sweep`, `MillGen.low`, `Mill.at`).
- **Sizes are real, so the voxel is chosen by the thing.** A rotor of 52 m on a hub 65 m up does not fit the 5 cm voxels of the
  furniture nor the height of the land: what stands still and is as high as a house is built of blocks with the land
  (`MillGen.draw`: towers with floors, a door, windows, millstones; the trestle of a post mill; the mast and the tank of a pump;
  the pad of a turbine), and what turns, with the head that carries it and the steel tower of a turbine, are units of a vehicle
  whose models say how large their voxel is (`model.vs`).
- **Nobody sets the angle.** The rotor is a rail body (`RailPhys`, as a train and the cable of a chairlift): its way is the circle
  of its tips. Its plan is the *wind run* of the world clock (`Wind.run`, the closed integral of the slow wind `Wind.base`: what the
  counter of a cup anemometer shows) times the tip speed ratio of the kind, never faster than the tips were made for
  (`Mill.plan`). Its agent, the miller, has throttle (the sail set, the pitch) and brake: he keeps the plan while the wind is
  between the wind the machine starts in and the wind it is stopped in, and otherwise parks the rotor in its rest position and
  holds it (`Mill.miller`); a storm over the mill stops it. The head follows the mean wind (`Wind.mean`) no faster than its drive
  turns. Everything is a function of the clock and the place, so two devices see the same sail at the same angle, after any pause
  and at any frame rate, and a device that joins late finds the nearest of the places that look the same.
- **No second picture of the same thing.** The sails of blocks on the mill house of a village square are not built in the same
  worlds: what turns by the wind is a body.

Enforced by `tools/millrot.test.mjs` (for every kind: the speed of the plan is the derivative of its place and bounded by the tip
speed; the rotor stays on the plan through the changes of the wind; 20 and 90 frames a second give the same angle; a rotor found
anywhere joins the plan in seconds; it is parked in its rest position in a calm and held, and finds the plan again; the wind gives
more than the plan asks; the turns a minute are those of real machines; the head never falls behind the wind) and
`tools/mill.test.mjs` (over six worlds: the sites are the same on a second run, none in an older world; every machine on dry
natural ground off the ways and outside every settlement; the towers whole with room inside; nothing of the drawn land in the
sweep of any rotor at any heading; the rows of the farms across the wind and no closer than 2.5 diameters; the kinds by culture).

A tile never waits for a far place. Where the row of a wind farm would run is read from the natural land alone (`Terr.farmPlan`: the anchor, the number of turbines, the box no turbine leaves), and the row is sited, which reads the whole land under every turbine and so the plans of the towns and ways there, only for a box that plan reaches. Before this the first tile of a world asked for the farms of cells a kilometre away and the start of the world took seconds longer; `tools/mill.test.mjs` holds that a box at the home sites no farm out of its reach and that every sited farm stays in the box of its plan.

### Railways join towns; a train is moved the way real ones are

The rule (2026-12-02, build 488): railways connect towns and need not be loops. Trains shuttle back and forth, busy lines get a second
track, and a terminus works like a real one: the loco runs round its train and couples at the other end. Nothing on the railway is a
shortcut that a real railway would not take.

- **A region with two or more towns gets a line** (`Rail.mkLine`, `src/game/35_track_net.js`, worlds since `LN_GW`). Its ends are the two
  towns farthest apart, and towns near the way between get a station. A share of regions with three or more towns keep their loop. Where
  no line fits (towns too close, no straight ground for a yard, a town out of the line's grade), the region keeps its loop. A middle
  station that the line's grade (`RD_CLS[7].sl`) cannot reach from the platforms on either side is dropped. The town is never forced onto
  the line by a step in its height.
- **A line never cuts through a settlement.** Every town (ring road included) and every village is a disc. A piece of the line that runs
  into discs is replaced by the shortest way round them: a visibility graph over polygons drawn just outside the discs, searched with
  Dijkstra. This is the tangent graph of circular obstacles (Red Blob Games, "Circular obstacle pathfinding"). The straights of yards
  and stations never move.
- **A terminus has a run-round loop and a headshunt** (Wikipedia "Run-round loop", "Headshunt"). The yard is straight and level at the
  town's height, and the platform track P faces the town. The loop of P and Q is longer than the train. The turnouts are a pair of
  reverse arcs of radius `LN_R` (`y = x²/2R`), so a Y turnout is `2√(D/2·R)` long and a crossover `2√(D·R)`. The loco does its run
  round on the plan (`Rail.lnTT`) in five moves: it uncouples, goes forward into the headshunt, runs back along Q past its train and out
  beyond the throat, comes forward onto P (on a double line, through the crossover) and couples. It then leads the same train back.
- **A yard is not put across a road that cannot pass it.** A yard is level and never moves, and nothing crosses it on the level, so a
  road across it must pass a storey over or under it. A road held close by (the pad of its town, a ring, a junction with another road)
  cannot get there within its grade: it dived as far as it could and came up through the tracks. The yard slides along its axis, takes
  the other flank or stands farther out from its town (`LN_OUT`) until every road across has the room (`Rail.xcount`); where no place
  has, the region keeps its loop.
- **A crossing is decided only at a height its road can come to** (worlds since `XB_GW`). Before a railway decides how a road crosses
  it (level, over, under), it asks for everything that holds that road (`Xing.band`): the streets of its towns at any distance, a
  greater road it runs alongside (`Span.sib`), its junctions with other roads. A separation the road cannot reach is not chosen: the
  road passes under at the water's edge and the track lifts by the rest, or the track comes to the road within its slack and they
  cross level, on the ground, off it or over water, where the two then share one causeway. For a level crossing the road is asked
  with the short flat it needs there (the bed of the track, `Xing.hk`), not the long one of a deck. The crossings of one road with
  one line are then settled together (`Rail.chain`): where the road cannot get from one to the next between the flats each takes of
  it, the bridge of the two becomes a level crossing where one may be. A crossing decided at a height its road never reaches is a
  road through an embankment, or a road a storey over its own barriers.
  What a crossing may never be, whatever the road reaches: a road under a track below the water's edge, a level crossing deeper
  under the land than a cutting goes (a road tunnel and a railway do not meet on the level inside a mountain), a level crossing on
  a double line, in a yard or at a platform.
  Enforced by `tools/railx.test.mjs`: the named faults stay fixed, over 39 worlds the count of crossings off their decided heights
  is held under a ceiling that only falls (`tools/railx.known.json`), and the three "never" rules are counted to zero there.
- **Single line: one train working. Double line: right- or left-hand running, fixed blocks.** A line is double where a gravity model of
  its towns (population product over distance squared) passes `LN_G2`, or when both ends are cities. Several trains run on it, spaced
  by the timetable so that a terminus is clear before the next train arrives.
- **Block signals show the plan, they never fight it** (Wikipedia "Signalling block system", "Automatic block signaling"). A three-aspect
  signal stands at the entrance of every block, on lines and on the loops of new worlds. It shows red while its block is taken, yellow
  before a taken block, and green otherwise. A starting signal clears only `LN_SGO` s before the departure. Because the timetable spaces
  the trains, no train ever reaches a red signal.
- **Every unit is placed by its route through the points** (`Rail.lane`): the loco, and the coaches standing where it left them. The
  driver is the shared rail body (`RailPhys.follow`) in the frame of the way the plan goes, with no special case for shunting.

Enforced by `tools/rline.test.mjs`. It checks 57 lines in four worlds for: determinism, straight yards facing their towns, no settlement
crossed, a vehicle's height of room wherever a road crosses a yard, a continuous plan, coaches that stand still while uncoupled, the loco never on its own coaches' track, two trains never on one
track, and every station served both ways. Every signal shows red and clears, and no train passes a red signal (lines and loops). The
driver stays within 1 cell of the plan at even and uneven frame rates. `tools/rail.mjs test` runs its loop checks on lines too, and
`tools/ways.test.mjs` holds lines to the rules of the one net (the band of a track, twin crossings, level platforms).
- **A trunk line never ends where a region does** (`src/game/35_track_trunk.js`, worlds since `TR_GW`; the rule of 2026-12-02: besides
  the lines of a region there are railways that pass town after town and go on beyond the horizon). An endless line is made of finite
  pieces that never ask each other for anything. A corridor runs west to east in every band of `TR_K` rows of regions and is cut at
  joints, one near every border of two columns: a joint is a place and a height that depend on the seed, the band and its number
  alone, so the two pieces that meet there agree without asking (the layers of LayerProcGen, Rune Skovbo Johansen; Boris the Brave,
  "Infinite Modifying in Blocks"). A piece is an open double line (`Rail.lay`) from joint to joint, straight and level for `TR_E` cells
  at each joint; the towns near its way get a station. A train that reaches over a joint stands on the next piece's own track
  (`Train.pt`), and `Train.hand` passes it on without moving it.
- **A trunk line ends only at a terminus, and which pieces exist is settled one way along the corridor** (`Rail.trPiece`). A piece
  that cannot go through (the sea, no way) ends at its last town with a terminus like any other, or at a halt in the country where it
  has no town. A piece that cannot end a line where it must is not built, and the piece before ends the line instead. The question
  passes along the corridor one way only, as far as pieces fail, so every piece gets the same answer in whatever order the world is
  made.
- **The timetable of a trunk line is two waves** (Wikipedia "Clock-face scheduling", "Symmetry minute"). A train passes the joint at
  `x` every `TR_H` seconds: eastbound at `φ⁺ + x / TR_VR`, westbound at `φ⁻ − x / TR_VR`, at `TR_VJ`. Every piece fits its run to the
  two times it is given: the cruise speed, then the dwell at its stations. A terminus keeps a yard limit (`TR_VY`, the speed of a
  1:7 turnout) and is clear `TR_YC` seconds before the next train comes; a piece whose plan does not fit gives up a station, then is
  not built.
- **A region's own railway stays clear of a trunk line.** The towns a trunk line passes (`Rail.trBy`) are left to it. The other towns
  of the region are joined again by a line or a loop that keeps `TR_NEAR` cells clear of it (`Rail.trClash`); where none fits, the
  region is left to the trunk line.
  Enforced by `tools/rtrunk.test.mjs` over the corridors of three worlds: the pieces fit at their joints (place, height, straight,
  level, the train over the joint on the next track), a piece asked alone is the piece asked after its neighbours, the waves hand
  every train on at the same clock, place and speed, two trains are never on one track and a terminus holds one, the driver keeps
  the plan within a cell over several pieces, and no regional railway comes near a trunk line.
- **Every station has a road** (`Rail.sroad`, `Rail.roads`, worlds since `RL_RD_GW`; the rule of 2026-12-03: everything in the world
  can be reached by taxi). What stands outside a settlement and serves it gets its road from the generator, never from luck: a
  station, as an airport before it (`Air.road`). The road starts at the kerb of the forecourt before the hall (`Rail.fore`; beside the
  platform where there is no hall), leaves it square to the track for `RL_RD_IN` cells at the height of the station, and runs to the
  station's town, which takes its end over like any road's (`Roads.into`) and runs a street to it. Through the ring road of a city it
  passes by a roundabout, as every road of that city does. A halt in the country has no town: its road runs on to the nearest
  settlement, laid over the land as the home street's roads are (`Roads.bend`), and starts on that settlement's side of the
  tracks (a halt has a platform on either side), so it never comes round over its own platform. The kerb there is the kerb of that side:
  at a terminus the platform stands beside the axis of the line, so the bed reaches farther on the other side of the tracks, and the road
  starts beyond it (`RL_KERB_GW`; it began 12 cells inside the bed). **The forecourt is the
  station's**: the axis of the road ends at the kerb of the bed, and where the round end of a road reaches on over the bed of a
  railway the bed keeps its cells (`Span.apply`), so no asphalt lies on a platform or in a hall. A car serves a station at that kerb
  (`Rail.door`): the critic of reach drives there, not to the middle of the platform, from which a hall may stand 160 cells along. It is a road of the one net (`Roads.cand` lists it,
  junctions, crossings, drivers and the navigator treat it as any road), on the pattern of a real station approach: a forecourt with
  set-down on the town's side, joined to the nearest street (Network Rail, Design Manual for Medium to Small Stations; Parking and
  Mobility at Stations). **A generator never reads what is made from itself**: a railway is laid over the roads (halls keep clear of
  them, yards count their crossings), and a station road is laid from a railway, so while a railway is being made (`Rail.mk`) the
  roads it is given are the net without station roads, in whatever order the world is asked, and an answer given meanwhile is not
  kept (`Roads.into`). The line of the road needs only where the station stands (its place and its planned height), never a height
  made later, and the guard is held by the planner itself (`Rail.make`), whoever asks it. Enforced by `tools/stroad.test.mjs`:
  every station of several worlds has its road from the forecourt to a settlement that takes it over, square to the track, never
  across its own station's track, at the station's height, no steeper than its class; the cells of the bed before the kerb are the
  station's and the cells beyond it the road's; the halts of trunk lines have theirs, drivable by a car; the same roads whether
  roads or railways are asked first; none in worlds made before the rule. The critics of reach
  (`tools/critics/reach.mjs`) drive a car to every station.

### One simulation level: plan, coarse, exact

Every mover of the world (a resident, an animal, a car, a train, a ship, a plane) has **a plan**: where it is and what it does at
time t, a pure function of the seed and the world clock, the same on every device and after a reload, with nothing stored. How much
more than the plan is computed for it depends only on how near an eye is, and that is one concept with one law for all of them
(`src/game/71_sim.js`), never a radius and a rule per module:

| Level | When | What there is |
|---|---|---|
| `SIM.PLAN` | no eye near | no body, nothing in memory: the mover is where its plan says |
| `SIM.COARSE` | seen from afar, or under the big map that watches | a body that sits on the plan |
| `SIM.EXACT` | near the player | the shared physics moves the body, its agent steers it to the plan |

- **The level is asked, not computed on the spot**: `Sim.level(x, z, R, was)`, with the radii of the kind of mover as data
  (`R = [exact, coarse]`). A level is left `SIM.H` further out than it is entered, so nothing flickers on an edge.
- **The change of level has one law** (`Sim.step(o, R, kit, t, dt)`): coming up from the plan a mover starts on the plan, with the
  plan's velocity, so nothing jumps; going down to the plan it is put back on it; between coarse and exact nothing is reset.
- **What a player does to a mover is a deviation, and a deviation is temporary.** Pushed, stopped, frightened, sent somewhere,
  knocked over: the system says so with `Sim.bend(id, x, z, what)` and reads it with `Sim.bent(id)`. The layer of deviations is
  memory alone: it is not saved and not sent. While an eye is near, the mover's agent brings it back to its plan by its own means
  (it walks back, drives on, gets up) and then says `Sim.mend(id)`. Once no eye is within `SIM.KEEP` cells of the place the
  deviation is forgotten and the mover is on its plan again, as if nothing had happened.
- **Nothing ends a mover for good.** There is no death: no state of a mover means "gone from the world", and no rule removes one
  from its plan. The worst a player can do is a deviation.
- **Damage lasts until it is repaired.** What was broken of the made world (a road, a house, a fence, a vehicle) stays broken only
  until somebody mends it: the builders by their own rules ("What the world mends by itself"), a vehicle at its next run of the plan.
  The player's own edits of the land are the player's and are kept; they are not damage.
- **Why the three hold together**: a world that is a function of the seed and the clock can be left and found again only if every
  difference from that function is either the player's own stored work or something that fades. A deviation that was kept would be
  a second source of truth about where a mover is, and two devices would stop agreeing.

`tools/sim.test.mjs` holds it: the levels by distance with hysteresis, the law of the change on a made-up mover, deviations kept
while the player is near and gone once the player left (also when nobody asked about that mover), a bent mover left alone is where
an untouched one is at the same time, `71_sim.js` touches no store and no network, and two numbers of `tools/rules/ratchet.json`
that only go down: `sim.own` (6 places that still keep radii and a law of their own: the cars of `73_pilot.js`,
families, townsfolk and their cars, lifts, the hulls of `Helm.keep`; they move under `Sim.step` one by one, the saucers of
`79_ufo.js` were the first) and `sim.end`
(0 places that end a mover for good).

### Chance and time in a rule have a key

The simulation is what must come out the same on two devices and on two runs: where a mover is, what it decides, what it does to
the world. Everything else is the look of a frame. The border between the two is drawn at the sources of difference:

- **Chance in a rule is `Sim.rnd(seed, id, t, stream)`** (`src/game/71_sim.js`): a number that is a function of the world's seed,
  the mover, the tick or step of the plan the draw belongs to, and which question of that mover it answers. It does not depend on
  who drew before, so adding a draw somewhere never shifts the draws of anything else, and a mover that was not simulated for an
  hour draws what it would have drawn. A generator that already holds a seeded stream of its own (`RNG(seed)`) for one thing it
  makes in one go keeps it.
- **`Math.random` belongs to the eye**: a spark, the wobble of a leaf, which of two equal sounds plays. Nothing drawn from it may
  be read by a rule, stored, sent or compared between devices.
- **A rule reads the world clock or the tick it is given**, never `Date.now`, `performance.now` or the length of a frame, which
  differ on every device.
- **The living systems still draw 211 times from `Math.random` and read the device's clock 24 times** (`src/game/7*.js`, build 560):
  some of it is the look of things, the rest is debt. Both counts only go down (`sim.random`, `sim.clock` in
  `tools/rules/ratchet.json`): a new rule comes with a key, and a module that is moved under `Sim.step` moves its draws with it.

`tools/sim.test.mjs` holds it: the same key gives the same number in any order of calls, any part of the key changes it, a mover
may be named by a string, 20 000 draws are even and draws at neighbouring ticks are not alike, and the two counts above.

### One law of sight: how far a thing is shown follows from its size, and nothing comes or goes in one frame

The land has always had one law of distance: a cube of the far levels is as large as the eye allows at its distance (`Land.lodR`,
"Performance"). Whatever has a body had none: every maker of bodies kept a circle of its own in cells, every draw loop a formula of
its own (so many cells plus so many per cell of radius), and none of them knew the screen or the device. A person appeared at 34 m,
tens of pixels tall, a car in a stream at 88 m, a train at 124 m, and each in one frame. The eye reads every such frame as the world
loading. The rule has two halves and no kind is outside it (`src/game/71_vis.js`):

- **How far follows from the size.** A thing s cells across at d cells covers `Vis.px(s, d)` = s·f / d pixels of the game (f: the
  focal length of the picture, its height over 2·tan(fov / 2)). It is worth showing as far as `Vis.far(s)` = s·`Vis.k`, where it
  covers half the error the land allows itself (`Quality.err()`), which is exactly where a cube of that size leaves the land. The
  size of a body is the larger of its footprint and its height (`Vis.size`). No kind has a number: a bird, a person, a bus and a
  train are told apart by their sizes alone, and a finer screen shows all of them further.
- **Nothing comes or goes in one frame.** A device cannot hold every body out to where it covers a pixel, so a maker may keep a
  nearer circle (a budget). There a body is tens of pixels tall when it is made, so it must not be made visible at once. Whatever
  draws a body asks `Vis.see(c, d, cam, cap)` for the share of it to show and gives that share to the shader (`Vis.put`, `uShow` in
  `FS_MAIN`: an ordered dither of the pixels, no blending and no sorting, fitting a picture made of pixels). The share is continuous:
  it rises over the last `VIS.band` of the limit; a body that came into being inside its limit dissolves in over `VIS.born`
  seconds; a body taken away while it was shown dissolves out where it stood over `VIS.gone` (`Vis.ghosts`). A shadow is cast by
  the same share of the body, through the same dither in the map of the light. `FS_POST` draws no outlines through the dither (the pixels are marked), or the body would come as a dark cloud.
- **A change of representation carries the picture over.** A body that takes over from a stand-in already shown (a living car for
  the far box of the stream) is whole at once (`c.whole`), and a body that takes the place of another on its spot (the states of a
  traffic light) leaves no ghost. The stand-in owes the same mean look as what replaces it; where it does not yet, that is a
  defect of the stand-in, not a reason for a dissolve.
- **The circles of one maker keep their order on every screen.** A maker of bodies has more than one circle: within one a body
  would be seen coming, within the next it is made, beyond a third it is dropped. All of them are the horizon of a body of that
  size, bounded by so many simulation radii (`Sim.visR(size, k)`), and the bound is reached only on a large screen: told apart
  by the bound alone, the three were one circle on every other screen. A car of a road's stream, which is made between "seen"
  and "made", was never made, and what was made at a circle was dropped at the same circle. So k orders the circles of a family
  wherever the horizon cuts them: a greater k lies `SIM_RING` cells a unit of k further out. Whoever adds a circle to a family
  gives it a k of its own and never a number of cells. Test: `tools/rings.test.mjs` (the circles of every k the game asks for, in
  order on five screens; the rim the stream of a road is made in is at least as wide as the margin its far look is shown in,
  `RDFAR.hys`; a car of a route is dropped beyond where it is made).
- **A picture taken on purpose shows everything**: the map looking straight down and `cam.all` get every body whole; under
  automation the fades in time are off unless a test turns them on (`Vis.live`), because pictures are taken right after a thing is made.
- **The circles of the makers are a debt that only shrinks.** `vis.own` in `tools/rules/ratchet.json` counts the radii the living
  systems still keep as numbers (a circle a maker fills with bodies, a limit of drawing given to a unit or handed to `Vis.see` as
  a cap: the draw loops still hand it the limit they had, so this rule costs no draw). A new maker asks `Vis`;
  an old one moves under it together with its budget, and the count goes down.

- **The distance is measured to the matter, in three dimensions.** A level of the land is a distance from the eye, and the eye
  flies. The exact voxels used to be switched off for the whole land once the eye stood higher over the *ground* than their
  radius (a saving for a flight over open country), so an eye hovering a few metres from the upper storeys of a tower lost every
  window of it: the tower became the bare box of the 0.4 m level while it filled the screen. The measure is the distance to
  what stands in a place, not to the place on the plan and not to the ground under it: `Own.d3(dn, ey, top)`, with the top of a
  tile taken from the finest thing known of it (`Land.matTop`: its built columns, else the box of the finest far tile over it,
  which holds the houses and the crowns). `Land.aloft` is true only when nothing that stands round the eye is within the reach
  (`Own.clear`), and `Land.extra` asks for a tile as exact voxels by the same distance: the tower beside the eye, not the ground
  fifty metres below it. No level may be dropped by a height over the ground, a number of metres, or a kind of place.
- **What a house holds goes with its shell.** The furniture of a house, the moving things in it and the goods of a shop are a
  part of the building, not bodies of their own: they had a distance of their own (160 m on the plan), so they were drawn while
  their house was a far stand-in, or no shell at all, and were seen where no wall was. They are drawn where the exact voxels of
  their place are drawn in that pass of that camera, and nowhere else (`Land.fkey` keeps them in batches of their own,
  `Land.drawPass` marks the groups it draws, `Land.shown`, `Own.things`). A thing that stands in the open is shown as far as
  its size shows (`Vis.far` of the largest thing of the batch, the distance in three dimensions). `tools/reach.test.mjs` holds
  both halves without a browser.

- **What a house holds arrives and leaves by the dither of its shell.** A part of a building takes every law of sight of the
  building, not only the yes or no of being drawn: while a column of exact voxels dissolved in over the cubes that stood for it,
  its furniture stood whole from the first frame, a chair in a wall that was half there. The contents are drawn in the same state
  as the walls of their place: the side of the exact voxels in the map of shares and the cut where the exact voxels of their
  group end, both as `Land.drawPass` set them in that pass of that camera (`Land.inOn`, `Land.inOff`, used by the batches of
  `World.drawFurn`, the moving things of `Walk.scene` and the goods of `Stock.draw`). No second dither, no time of its own:
  one share for the wall and for what stands by it. `tools/reach.test.mjs` part 6 holds it.
- **A level keeps a feature as long as the feature is larger than its cube.** The first far levels (cubes of 0.4 and 0.8 m)
  stood a building as bare boxes in the colour of its wall, so at the limit of the exact voxels every window and every lit room
  of a house went out at once, tens of pixels large. A window is two to five cells wide: larger than those cubes, so those levels
  owe it. `Settle.lodWin` reads the windows of a wall from the very function that writes the exact wall (`Arch.wall`,
  `Settle.wallId`), one row of a storey, so there is no second rule of where a window is: a run of glass is a pane in front of
  the wall, glass apart by less than a cube is one pane, a pane under half a cube is not shown, a lit window is a lit pane (the
  lights of a town are seen from where its houses are far cubes). `tools/farwin.test.mjs` holds it against the exact wall for
  plain houses and for facades of the architect's grammar.

Built on: screen-space error as the one measure of a level of detail (Lindstrom et al. 1996 and the hierarchical LOD of 3D Tiles),
the screen-size thresholds and dithered LOD transitions of Unreal Engine and the cross-fade of Unity's LOD Group (a transition is
a dither over a short time, not a swap), Cesium's dithered opacity masking for tiles, and the significance manager of Unreal
Engine (a budget of bodies is spent on what is largest on the screen).

`tools/vis.test.mjs` holds it without a browser: the law and its agreement with the far levels of the land, the share continuous in
distance and in time (in and out, at 30 frames a second), what must not fade, shadows and second cameras, that every file of the
living world that draws bodies asks `Vis.see`, the shaders, and the ratchet. `tools/visfade.test.mjs`
holds it in the picture: a car made 16 m ahead on a street changes no pixel in the frame it is made, comes and goes by small steps
between frames drawn a fifteenth of a second apart, leaves the picture as it was, and with the dissolve off the same test sees the
whole car arrive in one frame.

**The land comes the same way.** A column of exact voxels that is built while its place is in the picture (a flight outruns the
loading; a town arrives) used to replace the far cubes that stood for it in one frame. Now the map of built columns (`Land.ownPut`,
the map of "One owner for every place") holds a share, not a yes: 1 in the frame the column is whole, rising to 255 over `VIS.born`
on the clock of `Vis` (`Own.share`, raised once a frame by `Land.ownTick` right after `Vis.set`). `FS_MAIN` gives the exact voxels the cells of one ordered
dither under that share and a far level the cells over it, so at every moment every pixel has exactly one owner: no hole, nothing
drawn twice, and the two pictures dissolve into each other. The far layer of a phone draws a pixel f×f pixels of the sharp layer
wide, so the sharp side takes its cell of the pattern from the pixel divided by f and the two fall on the same cells. The far level
under a tile is neither cut by its ring nor dropped until every column of the tile is whole in the picture (`Land.fineWhole`, asked
by `Land.drawPass` and `Land.covered`). A place that is dissolving carries the mark of a dissolve, like a body. A picture taken on
purpose and the tools (no fades in time) see a column whole at once. `tools/visland.test.mjs` holds it without a browser on the
shader's own condition and the game's own members; `tools/vislandfade.test.mjs` in the picture: columns in front of a still eye
arrive over the 0.8 m level, change no pixel in the frame they arrive, come by small steps, show no pixel that is neither picture,
and with the dissolve off the same test sees them all arrive in one frame.

### A way lets the ships through

- **One function draws a thing at every level.** A far level of cubes is the thing itself counted into coarser cubes, never a
  second drawing of it: the trees of the wild were counted into the cubes of the first far levels cell by cell (`Land.lodTrees`),
  while every tree of a street, a yard or a park of a settlement was two boxes, a trunk under a cube of leaves, so in a village
  seen from the air the crowns by the road were plain cubes beside spruces drawn branch by branch, and coarseness did not grow
  with distance. The trees of a bucket of a plan are written by `Settle.trees`, for the exact voxels (`Settle.draw`) and for the
  far tile (`Settle.lodTrees`, asked by `Land.lodTrees` on the levels the plan of a town is read on: cubes of 0.4 and 0.8 m)
  alike, with the same clearances. A stand-in drawn by a rule of its own is allowed only where the cube of the level is larger
  than the thing. `tools/fartree.test.mjs` holds it: no box of leaves from `Settle.lodBox`, the cells written for the far tile
  are the cells of the exact voxels, each tree once.
- **Nothing a ship sails under is lower than its masts, and nothing a way builds stands in the water of a sea lane.** Anton
  (2026-12-03) reported a cargo ship lying across the roadway of a bridge and asked for bridges of two kinds, high ones and ones that
  open. The cause was one of order: the lanes of the ships and the ways (roads, railways, footpaths) were each worked out from the land
  alone, and neither knew of the other. Since `SEAWAY_GW` the order is fixed, each layer reads only the ones before it:
  1. **the land without the heights of ways**: a port, its berths and its lanes (`Port.site`, `Port.room`, `Ships.specs`) come from
     the ground without roads and without the streams that wait on roads (`Port.h`), and a port stands clear of the *plans* of the
     ways: no line of a road, a city ring or a railway crosses its pier and its berths (`Port.planned`; the lines come from the land
     and the towns alone, so nothing goes round in a circle). `Seaway.blind` counts a way that asked for lanes while a port was
     being worked out; the test holds it at 0;
  2. **the ways read the lanes** (`38_seaway.js`, `Seaway.cross`): where a road crosses a lane it takes one of two forms, picked from
     the seed and the style of the place: a **high bridge** (deck at the water + the air draught of the tallest ship of the lane +
     `SEAWAY.clr`, no pier in the lane) or a **bascule span** (a level deck whose two leaves open the whole lane). A level city ring
     has only the second form. A railway is lifted over its lanes where the stations and crossings that hold its grade let it climb
     over all of them (`Seaway.lift`: all or none, a grade has no steps), else it gets a span that opens (`Seaway.rail`);
  3. **the ships read the ways** (`Seaway.sails`, in the facts step of a worker: `Ships.spec`): a voyage whose lane is still crossed
     too low, or whose water a bank or a pad of a way took, stays in port; a span over a railway opens between the trains. The
     trains are one more bound of the harbour's one timetable, never a correction of one voyage after it: once the ways are known
     the timetable of the voyages that sail is made again (`Ships.final` → `Ships.slot`) with a common period that is a whole number
     of the headways of the line (`Seaway.beat`) and, for a voyage through the span, a start with no train at the span or due there
     (`Seaway.free`), so the hulls of the harbour keep apart under the new times too. A span opens only for voyages that sail.
     The water of ships is asked of every port whose basin holds the point (`Port.over`), and a port does not stand where its basin
     would overlap the basin of a port placed before it: two harbours in one water would need one timetable.
- **A thing is placed by the question its use asks, with what its layer can know.** A port is placed before the ways have heights, so
  "a ship can leave it" (`Port.leaves`) is asked of their plans: the tour of its home ship (`Port.tour`) keeps `PORT_OFF` clear of the
  line of every railway and footpath, the ways that often cannot let a ship through; a road over a tour becomes a bridge, high or
  opening. A ship of the port's own whose bridge still cannot let it through goes the other way round its bay (`Ships.final`: the tour
  that crosses the plan of no way, checked on the finished land with the decks over the whole axis of the hull, `Seaway.ways`), and
  only then stays in port. So no port lies idle because of a bridge (`tools/idle.test.mjs` holds it at the newest world version).
- **A layer asks the layers before it for plans only, and a test spies on it.** A world did not build (found by the roads thread, seed
  3895057066): a port asked for the lines of the footpaths, the line of a footpath goes round the islands of the junctions, a junction
  asks the height of a railway, the railway asks its sea lanes, and the lane asks the port. The rule above already said that a port knows
  no heights; a laid line is as much a work of the later layer as a height is. Since `PORT_FP_GW` `Port.plans` takes a footpath as
  `Roads.trails` gives it: where from and where to, one straight piece. Whoever adds a question to an early layer checks what the
  answer is made from, not only what it looks like. `tools/seaway.test.mjs` builds that world before the gate (the circle must show, as a throw or as lanes asked of a harbour in the making, `Seaway.blind`: the
  scene is still there) and after it, and counts with spies that `Port.plans` lays out no footpath (`Roads.walk`) and no junction
  (`Xing.near4`).
  The same circle came back by another door: a loop that is still being laid asks where it and a neighbour's loop can part by a storey
  (`Rail.xhold`), the room for that was read from the grade line, and the grade line is held over the sea lanes. Since `RL_PLAN_GW`
  a plan asks `Rail.room` with `plan`: only what the land and the towns hold (`Rail.passes`). The same test, the world of the circle at
  the newest version.
- **A body is checked with its own measures, never with one number for all.** The critics of the worlds found a line over water
  shallower than a ship draws: a lane was laid in water two cells deep and a voyage was checked for one cell under the hull, whatever
  the ship (an icebreaker draws 25). Since `KEEL_GW` the check of a voyage (`Ships.sound`) asks for the water its own hull needs,
  `Port.keel(q)`: 1.1 draughts, the depth to draught ratio of a sheltered channel (PIANC report 121, 2014), along the whole track and at
  the berth. The choice stays where it was: `Ships.fit` gives the voyage the next ship of its list that the water carries, so a shallow
  bay is served by a hovercraft or a yacht and a deep one by a tanker, and no port falls idle for it. The same holds for the height
  (the air draught of each ship against each deck, `Seaway`) and the room at a berth (`Port.room`): wherever a body meets the world, the
  question carries the measures of that body. `tools/voyage.test.mjs` works the needed depth out of the catalog by itself, follows
  every hull over its track, and keeps two worlds from before the rule where voyages are aground, to prove that it sees them; the sea
  critic (`tools/critics/sea.mjs`) measures a lane with the beam and the keel of the ship that sails it.
- **A long body is asked with its whole length wherever it turns.** A voyage was checked along the middle of the hull, and the strip the
  ways are asked about is as wide as the ship; but in a turn the bow and the stern of a rigid body leave that strip (a 64 m ship on a turn
  of 14 m reaches 24 m further out), and a paddle steamer swung its bow under a low railway bridge beside its lane. It is the rule of the
  long coach in a curve (`Rail.swing`), read for ships: the last reader, `Seaway.struck`, lays the rectangle of the hull at every pose of
  the timetable, no part of it moving more than `SEAWAY.hop` between two poses, and every deck lower than the masts keeps `SEAWAY.gap` from
  it, unless its span opens for that ship. A ship of the port's own that fails is not left idle (`Ships.final`): it tries the tour that
  keeps its own length from every way, then the next ship of the port's list goes, one short enough for that water.
- **A span that opens is a function of the clock.** `Seaway.open(X, clock)` gives lights, gates and leaves for any moment from the
  timetables of the voyages through it (signals first, then the gates, the leaves only behind closed gates, the reverse to close: MUTCD
  2009, chapter 4J). The generator draws the leaves for the hour a column is made for (`Span.basc`, `Seaway.pose`; the hour of the
  world reaches a worker with every request, `Wx.kw`), the keeper (`79_bascule.js`) has those columns made again when the pose has
  moved on. Nothing is stored and nothing is sent: host and guest see the same span.
- **One rule for everything that waits before a closed way.** A level crossing of a railway and a bascule span put the same record
  into `Shut.L` (a strip across the road, closed or open); every driver stops before it by `Shut.stop`, the same call for cars, buses,
  taxis and tractors. A new kind of gate adds a record, never a rule for one kind of vehicle. The physics of hulls asks the same
  span: a deck lets a hull through while its leaves are up (`Seaway.lets` in `Hull.wet`).
- Generalisation: *when two systems each need the other's answer, give them an order: the later one reads the earlier one's plan,
  the earlier one never reads the later one's result, and whatever still does not fit is decided by the last reader.*

Tests: `tools/seaway.test.mjs` (the clock on the page and in a worker, the timetable of a span, the drivers before a closed strip;
four worlds: the reported one, a city ring with a bascule span, a railway with spans that open, a railway lifted high: every sailing
voyage second by second with its whole hull over water and under no deck lower than its masts or a span not yet open, no train due
while a railway span is not level; a bascule span level is a whole way with no pier in the lane, open it leaves the lane free up to
the mast tops; the same hour gives the same blocks; a second run of the generator gives the same crossings),
`tools/voyage.test.mjs` (voyages that sail; a made-up long hull on a tight turn beside a low deck).

### Lives are pure functions of the seed and the clock

What a resident does at hour h of day D follows from the seed alone (`77_folk.js`, `79_sport.js`): the same on every device and after a
reload, with nothing stored. A memo (a timetable, a recorded game) is a cache that can be dropped and recomputed to the same result.

- **A plan for several people asks the day of each of them.** Whatever sets up a thing for more than one resident (a game of the town,
  `Sport.inv`) asks `Folk.free(P, ag, D, s, t)` before it counts on somebody: the answer the arbiter of the day will give, from the
  appointments settled before it (`Folk.appts`: work, the meetings with friends, a day out by train, the family walk) and the hour the
  person is home by (`Folk.eve`, the one place that knows it). So whoever is invited comes, and a second copy of the rule ("who of the
  invited really came") never has to guess. The timetable is made the same way: no game goes on after the last of its players has to be
  home (`Sport.day`), and a game that fewer came to than it needs is not played (`Sport.sim`), exactly as one with too few to invite is
  off. Found after the generator version floor changed the towns of the test: of 4137 invitations 3359 were kept (a meeting with a
  friend, the family walk, a game set for 19:34 to 20:49 for kids who are home by 19:36), every fifth game had fewer players than it
  needs, and baseball with its pitcher alone threw an error on every step, which in the game is every frame.
- **A day is laid out on foot, and the car only fits into it.** The plan of a day gives every visit the walk to it (`Folk.day`), so on
  foot it always works. A leg is driven when it fits the hours the plan gave it (`Folk.carLate`): the driver leaves in time for the
  drive, earlier than on foot when the ways to the car and from it make it longer, as early as the visit before ends (`v.e0`), and may be
  a quarter of an hour late at most (`CAR_TOL`); the way to one's own stall at work and the last way home may take `CAR_HOME` longer
  than on foot, and every car is home before `CAR_NIGHT`. A round that cannot come home in time is not begun: its legs are walked, as
  planned (`undo` in `Folk.carDay`). A place round the corner from home is driven to by way of one's own stall, and the round ends
  there. A pool stall holds one car at a time, for the hours of its stay (`Folk.pool`); when the car park of a place is full the next
  one within `CAR_REACH` of the place will do, and when all are full the round is walked (`P.over`) and the stalls are given out again
  without it, so the answer is the same however often it is asked. The stalls of a town are given out when a driver's day is made,
  before anybody looks at a leg. Found on build 523 in the largest town of `tools/urban.test.mjs`: the way home and the way to work were
  driven whatever they took, so somebody whose car stood 750 cells behind walked back for it and came home three hours late; a full
  car park sent the car to any other of the town, 540 cells from the place; of 348 driven legs 143 came in more than 6 minutes late,
  a stall was held past its hours, and in a town with more cars two stood in one stall.
- **A line-up fits its ground.** The places of a mode are a function of the ground's size, never of a fixed step alone: the two teams of
  a tug of war stand closer and are pulled a shorter way on a short lawn (`SPORT_MD.tug`), so nobody of a full team leaves the ground.

- **Every post has a worker, every worker a home, every child a place to learn: one table of posts.** Anton (2026-12-03) asked for
  buildings thought through as places of work (a hospital has a reception, doctors and an ambulance crew, a police station its duty
  desk and patrols, and so on for every kind), and for residents who all have a home, a legend and a timetable that holds. The model is
  data, never code per building: `FOLK_POST` (`src/game/77_folk.js`) names the posts of a venue kind in order, the first post being the
  one a venue cannot be open without (the desk a visitor comes to), with how many stand there in a village, a town and a city and what
  the post does (`g` leads a group out, `r` walks a round of the streets); a kind without a row has the one job of its venue row. The
  census (`Folk.pop`) turns posts into slots of a shift and gives each to the nearest grown-up without one, first posts of all venues
  first. The interior holds the other half of the knowledge: its staff spots are in the order of the posts (`47_venue.js`: the first of
  a hospital is the reception, the next are the doctors' rooms; of a school one per classroom), and a post beyond the spots walks the
  hall. From there every rule is one sentence that holds for every kind:
  - *the week*: a venue open seven days whose every shift has two people gives each a day off in turn (`job.off`), and the last post
    of a shift stands in for whoever is away (`Folk.post`), so the first posts are manned every open day; a keeper alone rests one day
    a week and the venue with them (`sh.rest`, `Folk.openOn`); a venue of two shifts with nobody for the second is kept by its keeper
    the whole day;
  - *a place to learn*: a child goes to the school or the nursery of the settlement; where there is none, one grown-up with no job
    outside the house teaches the children at home (the trades `teach`, `mind`), so a hamlet has its one-room school;
  - *out together*: a class of a school (by age) and a group of a nursery have the teacher who leads them, one seed for the group and
    a place in the file behind the teacher; on some weekdays (`FOLK_OUT`, by the seed of the group and the day) they walk to the
    nearest park and back (`Folk.outing`), everybody at the pace of the file;
  - *irregular, and the same everywhere*: what differs from day to day is drawn from (the person or the group, the rule, the day), so
    two weeks are never alike and every device sees the same day.
  The shape follows designs that have held for decades: the place holds the knowledge of what is done there and whoever comes reads
  it (the smart objects of The Sims: Forbus and Wright, "Some notes on programming objects in The Sims", 2001); work is a list of open
  posts taken by the nearest free hand (the job lists of Dwarf Fortress and RimWorld); a day is a list of (hours, place, activity)
  packages (Radiant AI of The Elder Scrolls IV); every citizen has one home and one place of work or study (Cities: Skylines). What
  is ours is that nothing of it is stored: the posts, the week and the day are functions of the seed.
  Measured before the rule (34 settlements): the 23 villages of three worlds had no school, and all of their 136 children had nowhere
  to learn; in towns and cities 52 of 4436 open days of venues had nobody at work (the day off of a keeper alone), every worker of a
  hospital was a doctor and every worker of a police station an officer, whatever spot they stood at; 220 working days of park gardeners
  and street sweepers had no work in them (no park or bench near the house).

- **What people do together is decided by the group, never by one of them.** Anton (2026-12-03): families with children, shopping in
  pairs, picnics. A thing two or more people do at one hour cannot be a wish of each (the arbiter of a day lays wishes into the gaps
  of one person, and two people have different gaps): it is a fixed appointment drawn from the seed of the group and the day, so
  everybody of the group gets the same place and hour, and it carries the pace of the group and a place in it (`w: { sp, lag }`), so
  they leave at one minute, from the door of the house (`hb`: home before it, `hm1`: home after it), and walk together.
  **What the many decided comes first**: work, then the children of the household, then the outing of the whole family
  (`Folk.fam`), then two of a household (`Folk.pair`), then two friends (`Folk.meet`). Every group asks `Folk.bound` for the hours its
  members are held by the levels above and takes the nearest free hour (`Folk.slot`), or does not happen that day: it never takes
  one of its members away from a bigger group. (Before the rule the appointments were laid into the day in the order they were
  written, each person on their own: 56 of 357 pairs of a sample were at the shop at different hours, 41 of 148 picnics were a
  picnic of one, a child of four among them, and whoever took a child to the nursery left the house 5 to 30 minutes apart from the
  child, straight from the walk with the dog.) The rules of a household are rows of that one shape, in a file of their own
  (`src/game/77_folk_fam.js`: a part with its own contract does not grow the file of the day, `read.files`):
  - *small children are taken and fetched* (`Folk.escorts`, `FOLK_ESC`): for every weekday, a child younger than ten gets whoever of
    the household is free at that hour, by the shifts of that day: nothing to do then, or a shift that starts after the way from the
    nursery to work; a grown-up without a shift before a grandparent before one who works before a big sister or brother. Nobody
    free: the child walks alone, as before;
  - *shopping together* (`Folk.pair`, `FOLK_PAIR`): on some days two grown members go for the groceries after the work of both, and
    the errand of the household for that day is theirs;
  - *a picnic* (`FOLK_PICNIC` of the family outings): a blanket on the grass, everybody round it facing the middle (`ring` of the
    place), sitting on the ground; the outing is at an hour when nobody of the family is at work (somebody works at a weekend: before
    the shift or after it), else not that day. **A place on the ground is asked of the plan, and one place is one group's**: the
    blanket lies only where the whole of it and of the sitters is grass with nothing standing on it (`grass`, `stood`: no building,
    stall, slide, tree, bench or lamp of the plan; a sports ground is not a lawn), on a lawn of the nearest park (`lawns`) or, where
    the settlement has no park with a free lawn, on open grass 30 to 70 cells from the house; the lawns of a settlement are given
    out per day by the settlement (`Folk.rugs`): no two blankets of overlapping hours lie within a blanket of one another, and a
    family that finds no lawn goes for the walk. Nobody picnics on snow. (Before the rule a blanket lay on a skate park, under a
    bush, and the blankets of several families on one another: 58 cases in the sample of the critic);
  - a class behind its teacher (`Folk.outing`) and the family walk are the same shape.
  - *a meeting of friends is kept by both or by none* (`Folk.meet`, `Folk.meetOf`, `Folk.meetOk`, `Folk.hard`): to decide the place
    and the hour as a group is half of the rule, the other half is who keeps the appointment. Each of the two used to lay it into
    their own day by their own arbiter, so whoever had something else at that hour (a second friend, a shift, an early evening)
    dropped it alone, and the other one came to a home whose host was out or sat at a table for two alone: 1,859 of 21,873 meetings
    of a week of the sample. And the hours were counted from the caller's own seat of the bench, so a margin of one cell could send
    one of the two to another hour. Now a meeting is a record of the pair, made once for the day (`P.mt`), with one hour for the two
    seats. It holds only if it fits what more people decided for each of the two (`Folk.hard`: the levels above, by the arbiter's
    own rule `Folk.fits`) and the evening of each, and no meeting of one of them with another friend that ranks before it (`pri`, a
    draw of the pair and the day, so no friend loses every time) is kept at that hour. The general form: a thing of a group has one
    record and one verdict, nobody of the group keeps it or drops it alone. `tools/lives.test.mjs` check 17: every meeting in a
    day is in the day of the other one at the same hour and place (0 of 19,516 alone).
  - *in the car together* (`Folk.rides`, `src/game/77_folk_cars.js`): Anton (2026-12-03): one or two cars a family, and to the shops
    by car in pairs too. A car is a record of the household with its driver (`hh.cars`, `ag.car`); the cars of a town go to the
    longest ways to work first, from one list for first and second cars (`Folk.carPop`, `FOLK_CAR2`), and the first car of a
    household with two or more small children has three rows of seats. The stalls of a shop are the customers', except where no home
    of a town has another car park in reach: then the residents have half of them (a town of 20 homes had no car at all; `urban`).
    Nobody takes the car to a car park nearer than `CAR_LEAST`, from home or on the way: out of a stall and into the one across the
    street there is no way to drive, and the car turned about on the spot (`folk`, `urban`).
    **The driver decides, the others follow**: a leg the
    driver does with others of the household (the visit carries `cg`, how many ride: the child taken to the nursery, the other
    one of the pair) is driven by the rule of every driven leg, when all of them have a seat (`FOLK_SEATS`: the least look of the
    class, for the plan counts with the class and the look is only drawn) and nobody has to leave more than `CAR_WITH` earlier
    than on foot; whoever follows finds the driver's leg between the same places at the same minute and takes it as it is
    (`v.ride`: the driver's leg, a seat of their own): on foot to the car a step behind, the drive, on foot from the stall, by the
    driver's clock (a car that waits makes its driver late, and whoever rides with them). Who leads never asks who follows (a
    child asks whoever takes it, the second of a pair asks the one with the car), so no day waits for itself. The level of the
    car and of whoever sits in it is `Sim.level` with `FOLK_CAR_R` as data.
    **A car leaves when its people are in it** (`Folk.left`, `Folk.ready`, `Folk.aboard`): the plan measures ways as the crow
    flies and the real way can be many times longer, so the hour somebody really leaves is asked of the real ways (`Folk.left`),
    and for a leg of a car that hour is the latest of the driver's own and of everybody's who rides on that leg (the household of
    a car of one's own, the other one of a crew, whom a call takes). Whoever rides was simply given the driver's hour: one of two
    on the way to the shopping of the week was still on a way of 1000 cells round a block when the car left, and sat in it 400
    cells away the next moment. **The ways of a fixed thing are part of the thing** (`Folk.fits`, `wayIn`, `wayOut`): the one rule
    of place counts the hours of a way that is not one's own walk with the thing they lead to, before the round of a post's car
    and a call, before and after the big shopping by car, for whoever asks (a friend, a game, a call). Asked with the hours of the
    shopping alone, a game of cricket found one of the two free until 20 minutes before it. `tools/lives.test.mjs` (check 12:
    whoever rides after another place has come to the start of the leg by the real ways when the car leaves; check 15: nobody of
    a big shopping is found free in the hours of its drive), `tools/sport.test.mjs` and `tools/circus.test.mjs` (nobody jumps).
  - *the car by the house* (`Folk.homeLots`): Anton (2026-12-03): garages and parking by the street. **What a generator builds
    for a purpose, it records with that purpose, and the one who lives by it reads the record**: an estate that paves a drive
    before a house (the pad of a row unit, the drive before the garage of a detached house) writes where a car stands on it and
    which side its street is on into the record of the plot (`E.plots[].pk`, `Estate.plotRec`), and the residents take such a
    stall first: a household whose house stands on the plot keeps its first car there, never in a car park while its own drive is
    free. The drive of a house is nobody else's: no visitor, no car of the pool of the day, no stall of somebody's work. (Before
    the rule the paved drives stood empty and the family's car slept in the nearest public car park.) Enforced by
    `tools/lives.test.mjs` (check 13).
  - *the garage* (`37_estate.js` `garage`, `34_settle.js` `garrow`, `Urban.garLot`, `Folk.garTick`): Anton (2026-12-03): garages
    too, ones that open among them. **A garage is a room, and a room is recorded with its door**: walls, a roof, a stall on
    paving and an opening with a lintel, written into the record of its plot or of its row (`pk[3]`, `P.grow[].stalls[].gar`: the
    room a car has, the cells of the opening, the drive before it) together with **the ground before the door, which is the
    door's**: paving from the opening out to the carriageway, on which no tree, lamp, bench or bus stop is set (`row.fc`). The
    worlds had no garage at a house a resident could use (the estates with one are rare, 141 towns of a world had none), so a
    planned town turns a car park of a quarter of homes into a row of garages where the street before it is wide enough
    (`Urban.garLot`) and the car park lies further from the middle of the town than the middle of its quarter: **what is built for
    cars does not take the land of homes**. A row is deeper than a car park and the land towards the middle is the land of the
    tall houses; with every other car park a row, two rows of a city of 48 homes stood where three blocks of flats had been, 34 of
    its 158 people were gone and nine shifts of its venues had nobody (`tools/lives.test.mjs`: at most 2 % of the shifts). Behind world version `GAR_GW`; a world made before keeps its boxes. **The door is a thing of the
    residents, moved by the plan**: how far it is up is a function of the hour (the car of the room is on a leg through it within
    `GAR_AHEAD`), the same on every device, and it rolls up for a player who comes to it (`GAR_NEAR`); nobody goes through a
    shut door.
    **A place is asked of the plan before it is given**: a household gets a garage for its car only if the car's class fits the
    room (`FOLK_LEN`, never below the real sizes of `build/scale_items.mjs`) and its way out and its way in, driven as the body
    will drive them, touch nothing built (`Folk.garWay`); otherwise the car stands on the drive or in a car park as before.
    Enforced by `tools/garage.test.mjs` (every garage of every kind of estate and of the rows: somebody on foot gets inside, a
    roof, paving, a free opening under a lintel, the way of a car out to the street free; none in a world of the version before)
    and `tools/lives.test.mjs` (check 14: a garage holds only the car of its household, the car fits, the door is up while the
    car passes and down at night, and on every leg through a door the whole body touches nothing built).
  - **A way is driven by the axles of the car on it** (`Urban.at2`): both axles are on the line, half a wheelbase (`URB_AX`) before
    and behind the point reached, and the body is the chord between them; backing out and going on are two lines with the turn
    of direction between them. (A body turned about its middle along the tangent of the way swung its nose aside while its
    tail took the bend: a car that backed out of a garage struck the jamb with it and stood there for good.) So a way must be
    one a pair of axles can follow, and the lane of a way (`Urban.lane`) is laid by three laws the measure of the poses found:
    a way that turns back along its street turns round to the left in two corners (one point with the lanes of both ways at it
    was a turn on the spot and a drive down the whole street slantwise); a piece whose corners meet behind its beginning is not
    driven, its two ends are one corner (a short piece that ends on an avenue with its lane 34 cells from the middle); and a
    straight run is shared in the order it is driven, a corner its rounding, the way out of a bay and the way into a stall what
    is left (a way into a stall that began before the corner ended went back on itself). A car that leaves a kerb bay goes half
    a wheelbase straight first. Enforced by `tools/folk.test.mjs` (the axles: every drive of its sample begins and ends in the
    middle of its stall with the nose where the stall has it, and between them no pose jumps or turns more than 0.2 rad in a
    twentieth of a second; red with any of the three laws taken out).
  - **The plan waits for its body** (`Folk.carsTick`): a resident's car is a body on its plan, and `Occ.keep` never lets a body
    into blocks. Where the two disagree (a wall built across the street, a door a player walled up), the plan stops with the
    body (`ag.lag`), it never drives on without it; nobody squeezes through a wall, so after `FOLK_HELD` hours the car is left
    where it stands and its owner does without one for the rest of that day, as when the player took it. And when the clock
    moves (a sleep, a tool) the body is put on the plan with the plan's heading at once: a body that turned towards it over
    several frames stood across its garage and was held by the walls, with its driver sitting in the air a street away.
    Enforced by `tools/carheld.test.mjs` (no browser: free, held, left, the day after, a moved clock).
  - **How far is asked of the net, not of a ruler** (`Folk.walk`, `Folk.walkOk`, `Folk.nearLot`): the plan counts the walk of
    a driven leg as `CAR_WALKX` times the straight line and a little (`Folk.carMax`), so a stall is the stall of a place (the
    one a car sleeps in for its home, the one at work, the car park of a visit, the next one when that is full) only when the
    way a walker takes between the two is no longer than that. The census gave stalls by the straight line: a restaurant 96
    cells from a car park with the wall of the town between them was 783 cells on foot, and its cook came to work 50 minutes
    after the plan had her there. `Folk.walk` is the search of the walkers' ways in small (the same costs, a window of its own,
    so it touches no search under way); a car park that is far on foot tells the same of its neighbours (`CAR_SAME`), after
    `CAR_TRY` such places there is none, and the census asks a walk a step (`Folk.carPop` is made in steps, after the net of
    the walkers). Generally: whatever a plan counts by an estimate, its generator makes true of every pair it joins, by asking
    the system that will carry it out. Enforced by `tools/carwalk.test.mjs` (the walk on a net made by hand; of every car, every
    stall at work and every car park of a place the real way against the count; a car park near by the ruler and far on foot
    in the sample; the same cars made at once and in steps; red with the question taken out) and by the hours of every driven
    leg in `tools/urban.test.mjs`.
  - **Where a car stands is no way for a walker** (`Folk.stands`): the body near the eye follows the way of its plan and looks for
    no car on it, so the way itself must not lead through one. On the walkers' net the stalls of the car parks and the kerb bays
    cost more than a carriageway: ways go between two cars or along the walk, and only who gets in or out steps there. A third of
    the ways between two doors of a town crossed a stall before. Enforced by `tools/carwalk.test.mjs` (`parked`).
  - **A thing done for another reason than time gets its hours from whoever decides it** (`Folk.big`, `Folk.pairAt`): a day is
    laid out on foot and the car may only make it quicker, and in a town the car seldom is (the stall is a walk from the door,
    the streets go round): two in a car to the shop were 5 rides in 37 settlements in two weeks. So a household with a car has
    the big shopping of the week: on a day of its own that two of it have off, the driver and one more go to a food shop with
    a car park of its own, by car for what it carries. The pair keeps the hours of the drive free before and after (`w.lead`),
    the day of each of the two keeps them (`Folk.day`), the other one rides along both ways (`Folk.rides`), and with what was
    bought one goes home first, whatever comes next (`hm1`: also when the next thing is at home at a later hour, where one
    waited at the shop for it). A full car park is walked to, as every day works on foot. Generally: a rule that is to be seen
    is counted by its test, not only allowed by it. Enforced by `tools/lives.test.mjs` (check 15: who, where, which day, the
    first week has one, the two in the car there and back, half of all by car at least).
  - **A car is the car of whoever keeps it: a household or a post** (`FOLK_DUTY`, `Folk.duty`, `Folk.dutyRound`): the posts of a
    building that go out in a car (the paramedic and the ambulance driver of a hospital, the two patrol officers of a police
    station) are a crew, and every shift that has both of them keeps a car in the stall nearest to the venue. It is a car like
    any other of the residents (the same census, legs, pool of stalls, body and seats): only whose it is differs. Its driver has
    no car of their own (a driver has one car), its legs are the legs of the round and nothing else (`v.du`: nobody takes the
    ambulance home or the children to school in it), its rounds begin and end at the venue, and on duty it takes its stall before
    anybody's shopping. The round is laid out once for the two (kept on the car): stops with a car park by the door, a door of a
    home for a call with the way back to the hospital after each, venues of the town in one loop for a patrol; its hours are the
    hours of the drive and nothing of one's own is put into them (`nh`, `lead`: a friend's visit laid into the way of a call made
    the paramedic walk while the driver drove alone). The second of the crew follows the driver (`Folk.rides`, as a child follows
    whoever takes it). **A plan asks no cache what it has seen**: the places of a round are tried in an order of the seed and
    counted, and whether a place counted as tried depended on whether somebody had asked for its car park before (`_lot`), so the
    two of a crew, whose days are made at different moments, got different rounds; every decision of a plan is a function of the
    seed, the day and the town, and a cache may only make it quicker. A shift without a stall near, or with one of the two off that day, does what it did before on foot. A
    building's posts are thought through to what the street sees of them: a post that exists only as a title is not done.
    Enforced by `tools/lives.test.mjs` (check 16: every crew with a stall near has its car, the car is nobody's own, the two
    have one round, the driver never drives alone, the car is back in its stall, nobody else rides in it, a call is at a door and
    a beat at a venue; the sample has ambulances and patrol cars and four fifths of the rounds at least are driven).
  - **A call of the ambulance takes somebody along** (`Folk.calls`, `Folk.callPt`, `Folk.firm`): the remark on the hospital (a
    reception, an ambulance, doctors) taken one step on: a post that goes out for people brings a person back. It is a thing of
    three, the two of the crew and whom they take, decided with the round of the car: one of the home who is free from a quarter of
    an hour before the crew is at the door until back home on foot, by what more people decided for the day (`Folk.hard`), and who
    is home in time from what came before. It comes before the friends (`Folk.firm`) and keeps its hours free (`lead`: `Folk.fits`
    holds them against every fixed thing decided later). The ride is a leg of the car at the hour of the car: `Folk.rides` finds
    the leg by the call (`bk.pt`), not by the walker's minute. Somebody is taken once a day (the first car in the order of the
    census; a second call comes home to nobody), a small child never, and nobody of the crew of a post's car (a round asks for
    days and the day of a crew asks for its round: no day waits for itself). The car has a place for everybody it carries: the
    couch in the box is a seat of the model (`CAR.make0`, `FOLK_SEATS` 3), and whoever walks to a car with its driver walks in a
    file by the seat (`rideTrip`: `lag`). `tools/lives.test.mjs` check 18 (47 of the 63 calls of a week of the sample take
    somebody, all 47 ride on the couch).
  - **A stall of another car park is a stall only if the legs still fit** (`Folk.poolG`, `fits`): the plan counts a leg with the
    car park of its place; when that one is full the pool gave any other within reach, and the leg to it and the leg on from it
    were never counted again (a car sent to the next car park brought its owner 26 minutes over what a leg may be late). Now the
    rule that let a leg be driven is asked again of the stall that is given, for the leg there and the leg on; a stall that fails
    is no stall, and a round without one is walked from its first step. Enforced by `tools/urban.test.mjs` (every driven leg as
    it really is against its hours).
  A day's wake-up counts the way at the pace of the group (it counted the person's own, so a slow walker of a group left late).

Enforced by `tools/urban.test.mjs` (every driven leg, as it really is, against the hours the plan gave it; a pool stall within reach of
its place; no stall with two cars; every car home at night; the cars still used: a floor on car days and legs), `tools/folk.test.mjs`
(cars on the move in the rush hour), `tools/sport.test.mjs` (grounds, invitations and recorded games are the same in two copies of the world; whoever is invited
comes; no game after its players have to be home; a game with fewer than it needs is not played; nobody leaves the ground),
`tools/lives.test.mjs` (the critic of lives, no browser: in every settlement of its sample every shift of a venue has its first post
manned on every open day, nobody shares a post or works seven days, everybody has a home among the dwellings and a job with a title,
every child a place to learn with a teacher there on every weekday, every day ends at home with its visits in order, no work on a
day off, a group out with its teacher is out together, a day made twice is the same day and two weeks are not alike; a small child
is taken and fetched by whoever of the household is free, the two leave home at one minute and the one who takes the child still
works; nine pairs in ten at the shops are there together; the family of a picnic sits round one blanket at one hour and no picnic
is a picnic of one; every sitter of a picnic sits on grass, nothing of the plan stands under the blanket and no two blankets of one
hour lie on one another; no household has more cars than two or than grown-ups, no two cars sleep in one stall; whoever rides
along rides a leg its driver drives, between the same places at the same minute, on a seat of their own that the class of the car
has), `tools/cede.test.mjs` (the plan counts no more places in a class of cars than its smallest look has) and the other
`tools/*.test.mjs` of the town systems.

### The wind is one field of the clock, and every kind reads it

The wind of a world is one pure function of the seed, the place and the world clock: `Wind.at(x, z, t)` (`src/game/22_wind.js`, the
numbers of the fronts and the shader's part in `19_gust.js`). It changes all the time and it is the same for every player, at any frame
rate, after any pause and after a reload, because nothing in it is summed over the frames.

- **Nothing of the wind is a sum over frames.** `Wind.tick(dt)` uses `dt` only to run the clock of the screens without a world. The
  strength, the heading, the phases of the waves that sway the plants, the drift of the sky and the turn of a pinwheel are worked out
  from the clock: where an integral is needed it is in closed form (the wind run `Wind.run(t)`, the way the fronts have travelled
  `Wind.way(t)`). A smoothing or a counter that grows by `dt` gives two devices two winds; it is a defect.
- **Three scales.** The climate comes from the seed (`k`, `dir0`); the weather of minutes and the breathing of seconds from the clock
  (`base`, `wob`, `head`); the gust fronts from the place and the clock (`Wind.gust`). A front is a wide curved band that crosses the
  land downwind, comes in sharply and dies down slowly, bends the crowns and lays the grass down along its way, and is gone. The fronts
  are a frozen pattern carried by the wind (Taylor's hypothesis, as the scrolling gust fields of games built on it): a lattice in a frame
  that travels by `way(t)`, one front or none in a cell, all of it inside its cell, so a place asks one cell and the answer costs a few
  hashes.
- **No kind has a wind of its own.** Whatever the wind moves reads the field at its own place: plants (the vertex shader gets the slow
  wind and the four cells of fronts round the eye, `Wind.fronts`; `Wind.slots` is the same sum in the game's language and equals the
  field there), smoke, bubbles, kites, vanes and flags, the sails of mills, rain, contrails, the sound in the ears. What answers the
  sustained wind and not a gust (the chop of the sea) reads the slow wind (`Wind.s0`). A new thing the wind moves calls `Wind.at`; it
  never keeps a heading, a phase or a gust of its own, and nobody outside `22_wind.js` writes a field of `Wind`.
- **A gust has a place.** There is no gust of the whole world at once: asking for one without a place (the old `Wind.squall(t)`) is the
  defect this rule ends. Two players a kilometre apart see the front reach one of them first, and both see the same front.
- **The wind is seen as waves that run over the land.** Gusts of a few metres sweep a canopy one after another and lay a patch of it over, and
  a canopy laid over looks lighter: the light bands that run over a field of corn (`WAVE`, `Wind.wave(x, z, t)`, 0 … 1). They are a frozen
  pattern carried downwind, as the fronts are, in the fixed frame of `dir0`. A pattern must never be written as a function of the distance along
  the heading of the moment: such a pattern swings about the origin of the world as the heading wanders, and far from the origin it flashes.
  A stem tilts as a rigid piece about its foot by the wave at its foot; crowns, lawns and the far fields read the same function at their own
  place, so a wave that crosses a field goes on over the grass beside it and into the trees.
- **What grows bends by its height over what holds it, and one plant moves as one.** A stem (plant cells down to a root) tilts about its foot.
  Everything else that is soft, a leaf, a twig of a bush, a berry, a frond or a flower that hangs, a strand, moves by `leafSway` (19_gust.js): a
  function of the place and of the height over the first hard cell below it, counted through leaves and air alike (`softLv`, the wind byte 2..7),
  growing with the square of that height up to `LEAF_LV` cells, where a crown is free. So the foot stays on its ground and cells that touch go
  the same way. What has no root never gets the law of a stem: a flower on a bush was taken for the head of a stem twelve cells tall and flew
  ten cells over the lawn in a gust, and a leaf with air under it was a crown even a hand over the ground. A flower drawn as blades on a leaf
  is told the height of that leaf and goes with it. JS and Rust meshers, cells and blades, WebGL2 and WebGPU share the law
  (`tools/sway.test.mjs`: every bush, fern and tussock of the flora in the real shader). Built on: Sousa, *Vegetation Procedural
  Animation and Shading in Crysis* (GPU Gems 3, ch. 16).
- **The shader is not a second wind.** The text the shader takes (`WIND_GLSL`) is made from the numbers of `GUST` and `WAVE`, and the test holds
  `Wind.slots` to `Wind.gust` and `Wind.waves` to `Wind.wave`.

Test: `node tools/wind.test.mjs` (order of asking; frame rates 1, 8, 64 a second and a device that slept; the change over an hour; how
often fronts come and their profile; the width of a front and that it travels as one piece; the waves carried downwind as fast 5000 km from the
origin as at it; the shader's sums against the field; statics over `src/game`: no writer of the wind outside it, no gust without a place, every
reader named).

### A field is one crop, lies by the people, and is one field near and far

Farmland (`Field`, `src/game/19_field.js`; since gw 144) is laid out by a few rules, all of them functions of the seed and the place:

- **A field is one crop.** The unit is a block of 4 × 3 plots (51 × 67 m) that one machine works plot after plot; the block draws the crop, the
  blocks lie like bricks with a strip of wild grass between them. A plot that drew a crop of its own made a patchwork of allotments with no
  room for a wave of the wind.
- **Farmland lies by the people who farm it** (von Thünen's rings): `Field.near` is 1 at the edge of a settlement or of the home street and falls to 0
  at `REACH`; the nearer, the likelier a block is farmed, the more of a wood is cleared for it. Some blocks stay common land for mills, pens
  and trees. Snow, desert and marsh grow no corn.
- **A plot is a field whole or not at all.** Whether it can be worked is asked once over all of it (`Field.ok`), never cell by cell: no holes
  in the corn, no half a plot under a machine. The ground of a plot is the field's own; nothing of the wood it was cleared in is left in it.
- **Standing corn is a closed canopy**: a stem in every cell but the tramlines. It costs fewer faces than a sparse one (only its top is drawn)
  and the wind has a surface to run over.
- **One field near and far.** A far tile is cached by the seed, so it says only that a cell is a field (`MAT_CROP`); what stands there now the
  fragment works out from the clock by the same rules the plants use (`FIELD_GLSL`, made of the numbers of `FARM` and `FIELD`). Harvest, plough
  and ripening are seen from any distance, and the waves of the wind run over them. A thing that changes with the clock never gets one
  colour for good in a far tile.

Whoever asks about plots goes through `Field.sh`, `block`, `plotOf`, `box` and `span` (a world before gw 144 keeps its layout through the
same functions); no caller works out a plot from the coordinates by itself.

Test: `node tools/field.test.mjs` (block and plot inverse; whole plots; the share of land near people and far from them; order of asking; old
worlds; the shader's text run against `Farm.at`; the closed canopy).

### Everything is at its real size against the person

- **Every model and every generated ground is measured against the person, and a test holds it.** Anton (2026-12-02) asked
  whether every construction is to scale with the people, and to go through all of them. The yardstick is the person of 1.75 m (1 cell = 20 cm,
  1 voxel = 5 cm); heights are real, widths a person or a car passes through are real × 1.15. A model drawn in a coarse grid keeps its
  drawing and states its real size (`meta.real`: metres of its largest side, or `[w, h, d]` with `null` for "as drawn"); the model
  generator (`59_dsl.js`, `dslK`) maps every primitive onto the real grid, and its seats, grips, treads and animated parts move with it,
  so nobody redraws a model to fix its size, and code that needs a model's measures (doors, cabins, seats) reads them from
  `it.model.size`, never from numbers of its own (the police helicopter, `Law.dim`). Sports grounds and venues use the real rules
  (FIFA futsal, FIBA, ITF, FIVB, FINA, World Bowling) from one table (`SPR`, `BLDG_RL` in `79_bldg.js`), behind the world version
  (`REAL_GW`): what stands up (goals, hoops, boards, nets, seat rows, pool lanes) is real everywhere; a field is drawn at its real size
  only where its lot holds it, and a lot is never made bigger than the town can place (a real football pitch, tennis court or running
  track is bigger than any block between today's streets: those rows of `docs/SCALE.md` wait for the town layout, owner named). Every catalog item has a line of its real size in `build/scale_items.mjs` (a range in metres, a class rule, or `x` with
  the reason it is exempt: miniatures, legends); a new item without one fails. Tests: `tools/scale.test.mjs` (98 measures of people,
  houses, vehicles, streets, sports and venues against `build/scale.mjs`, and every catalog item against its real size; the table
  is `docs/SCALE.md`).

### New world content comes behind its world version

A generator that adds rows to a table (for example the `BLDG` rows with `gw`) or new ground to a town checks `L.opt.gw` before it throws
any dice, so worlds made before that version keep their towns exactly as they were.

Enforced by `tools/sport.test.mjs` (a world before `SPORT_GW` has no new grounds and no yards).

### Generator version floor: old rules are deleted, old worlds are rebuilt

Anton agreed on 2026-12-02 to collapse ancient generator versions; he makes new worlds when needed. Version gates keep old worlds
the same, but every gate is a second code path that is never run in a new world (by build 468: ~40 constants and ~335 lines of checks in
40 files, 2–3% of the game). So the gates are temporary:

- `GFLOOR` (`src/game/75_seed.js`) is the oldest `gh` / `gl` / `gw` this build still makes. Now and then it is raised (all three
  together) and every gate at or below it is **collapsed**: the current branch stays, the old branch, its constant, the comments that tell
  of it and the tools' references to it are deleted. The chronicle above `GENV` keeps only the numbers above the floor.
- **An old world never runs old code.** `Save.stale(d)` (an old save format or numbers below the floor) makes `Save.resume` show ONE card
  (`Save.ask`, `#regen`): "Not now" leaves the save untouched, "Rebuild the surroundings" opens it with its numbers lifted to `GENV`
  (`Seed.lift` on its options, `Seed.liftCode` on its seed) through the old path of `Save.unpack` (`w.old`): the surroundings are made by
  the current rules, the lot (the house and everything built on it, stored as voxels) stays. A guest (Net) gets the host's world lifted
  without a question. A seed typed on the start screen and the saved start-screen options are lifted too (a toast says so).
- **A thing is judged by the layers it is still generated from.** A seed makes all three layers, so `Seed.old` / `Seed.lift` look at
  `gh`, `gl` and `gw` (`Seed.LAYERS`). A saved world still generates only its surroundings (its house and lot are stored as built), so
  its options hold `gw` alone and `Save.stale` / `Save.unpack` pass `Seed.SAVED`. Asking a save for a number it never held made every
  reload ask to rebuild (caught by `tools/copy.test.mjs` and `tools/leash.test.mjs`); `tools/regen.test.mjs` now opens a save of a new
  world again and expects no card, `tools/genv.test.mjs` checks both key sets.
- **The counter keeps counting.** The seed rows `gh` / `gl` / `gw` hold 6 bits; `ghx` / `glx` / `gwx` (appended to `Seed.F`) hold the
  rest, so a number past 63 is written and read back, and a seed of an older build reads 0 there.
- A new gate after a collapse is written as before (a constant above the floor, `Terr.gw >= NEW_GW`).
- **A collapse proves itself.** The golden worlds below the floor leave `tools/gen/golden.mjs`; each spec not already there comes back once
  with the current numbers (what `Seed.lift` makes of it), and its hashes are written by the code **before** the collapse (a worktree of
  `main`, `UPDATE=new`). The same hashes after the collapse show the current rules were kept. The house hashes of `tools/villa.test.mjs` and
  `tools/roomy.test.mjs` are made the same way (build 468: all 47 worlds of main and both house hashes equal before and after).
- **Tools pin the current numbers.** A tool or test that builds a world takes `GENV` from `tools/genv.mjs` (or `process.env.GW`), never a
  number below the floor: such a world would run rules that are gone. Tests that compared an old version with the new one keep only the
  checks of the current one.
- **The test libraries refuse a world below the floor.** `tools/gen/lib.mjs` (`house`, `land`) and `tools/city.mjs` (`town`) throw when
  asked for one: with the old rules deleted, such a world is a mix no player has, the rules below the floor current and the rules above
  it off. A literal in the source is found by `genv.test`, a number passed along in a variable only when the world is made:
  `tools/rare.test.mjs` asked for gw 0 as "an old world" and went on checking a rule the floor had deleted, `tools/folk.test.mjs` built
  its towns with gw 49 and so never met the wide avenue of a town.
- **The fake land of `tools/city.mjs` is for towns of planned streets** (worlds up to gw 65). It has no world number of its own
  (`L.T.gw` is not set) while the plan reads `L.opt.gw`: from gw 66 the plan grows the town (`Weave.make`) on a land that answers
  `Weave.on` with no, a mix no player has. `streets`, `navi`, `folk` and `fair` therefore say gw 65 themselves. Open: the other tests
  on this land still take the current number (circus, fest, post, sport, venue and others); they need a land that carries its number.
- **A test waits for the thing it needs, by the clock on the wall, and takes its own subject by its key.** `tools/machines.test.mjs`
  held the clock for 9000 frames while the land under a machine loaded: a busy machine spends 9000 frames in 12 seconds and the land comes
  from workers in its own time, so with four kinds of machine in one page the seeder had no land and none was made (a red on main at
  build 509; alone it was green). And it took the first machine of its kind in the page, which with several kinds tried was one of
  another field, far off. A wait says what it waits for and has a limit in seconds; a check names the one it made (the machine of its own
  block: `c.fp.bx`, `c.fp.bz`, `c.fp.op`); when the thing does not come the test prints what it looked at (the land, the queue, who
  drives). Test: `OPS=0,1,2,3 node tools/machines.test.mjs` (the four kinds in one page, also beside other tests).
- **A time limit of a test measures the work, not the machine.** A limit on the wall clock fails for what it does not test: the record of
  a town was held to 150 ms; it takes 74 ms alone, took 173 ms on a loaded runner of the merge queue (a red on main at build 509) and 298 ms
  beside a dozen other tests on four cores. Raising the limit hides the next real slow-down as well as the noise, so the limit stays and
  the measure changes (`tools/cost.mjs`, `meter()`): the processor time of the thread (waiting for a core is not the work's), in units of
  a gauge (a fixed piece of work of the same kind, timed in the same process among the pieces measured, the middle of several: a slow
  processor, a shared core and a throttled runner slow both alike), told in milliseconds of the reference machine so a limit still reads
  as a time. Every test in Node with a time limit uses the meter (`tools/weave.test.mjs` 6, the 3D search of `tools/etho.test.mjs`); a
  budget inside the page is a frame budget of the game and is measured by the perf pipeline, not by a test's stopwatch. A piece of the
  game's work that only a page can run (a leg along the streets, `tools/rdend.test.mjs` 4) is timed there as the least of three runs of
  the same call (the rest is the machine's: a neighbour on the core, a collection) against the gauge run in the same page
  (`PAGE_GAUGE`): 1.9 ms and 9.9 ms on the wall clock of a loaded runner were 0.15 and 0.26 ms of work. Test:
  `tools/cost.test.mjs` (the same work costs the same alone and with every core taken twice over, within 30 %, while its wall clock time
  doubles and more; twice the work costs twice as much). The record of a town reads 69 ms alone and 70 ms beside twelve busy processes;
  the wall clock said 271 ms under that load.
- **A test land answers everything the generators ask of a land.** The offline tests of towns, villages and trees run the generators
  on a land of their own (`fakeLand` of `tools/doors.test.mjs`, `tools/city.mjs`, `tools/flora.mjs`) that holds the palette and the
  few methods of `Land` the generators call. When `Land` gains a method and a generator starts to call it, those lands gain it in the
  same change: glowing moss on trunks asked for `Land.gfx`, and every test that drew a tree on a land without it stopped with an
  exception (doors, the underground). A call that only the land of the page ever answers is named with its reason in the test.
  Enforced by `tools/landstub.test.mjs`: every method of `Land` that a game file of a test's vm calls on its land is a function of
  that test's land.
- **A collapsed gate changes what the tests build, and that is a second test of the game.** On the fake land `L.T.gw` was never set, so
  every rule gated on it was off there; with the gates gone the towns of these tests got their wide avenues, as the towns of the game
  always had. Two defects of the game that the old towns happened not to meet came out and were mended at the root, not hidden by
  going back to the old towns: games nobody could come to (`tools/sport.test.mjs`) and a lane a car's half width from a yard
  (`tools/folk.test.mjs`).

Enforced by `tools/genv.test.mjs` (fails on a version constant or a comparison with a literal at or below the floor, on a version
constant that is used but defined nowhere, on a comment that still tells of a collapsed number; checks numbers past 63 in the seed,
`Seed.old` / `Seed.lift` / `Seed.liftCode`; and on a tool that pins a number below the floor), `tools/gen.test.mjs golden`, `tools/regen.test.mjs` (an old save in the browser: the card, "Not now" changes nothing,
"Rebuild" keeps the lot and lifts the numbers, the next opening asks nothing, a typed old seed is lifted) and `tools/seed.test.mjs`
(golden seeds still read the same, random round trips with numbers past 63).

### Townsfolk

- **A quarter the size of a neighbourhood has its daily shops, and whoever takes a child is where the child is.** Two rules that were
  true in most places and not in all. (1) A residential quarter was given its first shops (the grocery first) at the first shop lot
  met after its tenth home, and its lots are cut while it grows: a quarter that ended with eight to ten homes had none, six of the 44
  quarters of the test towns. Since world version 134 the shops come with the eighth home (`URB_SHOP_GW`, `URB_SHOP_H`, `zn.mh` in
  `src/game/37_urban.js`). The count is chosen on the towns themselves: at six and seven homes the shops took the lots of homes and
  the days of the cars no longer fitted. Since world version 135 (`URB_SHOP1_GW`, `Urban.mh`) only the grocery comes that early and
  the other shops of the quarter wait for the tenth home: three shops at eight homes stood where homes had been, and the law of
  meeting counts what a place pays in houses (`tools/meet.test.mjs` counts homes and shops together). (2) One grown-up took two children of a household to the same place at two hours as if it
  were one walk; with a third of an hour each way they left with the second child after its hour had begun. `Folk.escorts`
  (`src/game/77_folk_fam.js`) gives one grown-up two children of one place at two hours only where the way home and back fits
  between the hours; otherwise the next of the household goes. Tests: `tools/urban.test.mjs` (nine in ten quarters of eight homes
  and more hold a grocery, a general store or a market), `tools/lives.test.mjs` (a child and whoever takes it leave home together).
- **Every home has its residents, and whatever moves in a town comes from their day plans.** Every storey people can live on holds flats
  (`Folk.dwells`, `src/game/77_folk.js`: as many as fit at 60 m² a flat, at least one a storey; a tower over a podium and the flats over a
  shop belong to the way in under them; over an office, a school or a hospital nobody lives), every flat is a household, offices and
  workshops hire by their floors (`FLAT_DESK`), and the cars in the kerb bays are the residents' own (`Urban.kerbs`, `src/game/37_urban.js`):
  they leave forwards with the traffic and come in from behind. Fix emptiness in these generators, never with random spawns: a stranger's
  car or walker is only what the residents leave free (a share of the bays and stalls). Residents are never stored, so a change of the
  census holds in every world at once. A body of a driver reaches as far as the body of the car (`Folk.far`, `FOLK_CAR_R`): no car is
  ever seen driving with nobody at the wheel. Test: `tools/folk.test.mjs` (flats and households, tall buildings, offices, kerb drives,
  cars on the move at the rush hour, driver radius); the days themselves: `tools/urban.test.mjs`; the numbers before and after:
  `tools/folk.audit.mjs`.
- **A body pushed out of blocks never crosses a gap or a wall.** When a block appears inside somebody, `Nav.out` (`src/game/71_nav.js`) moves
  them to a floor they could walk to, else on top of what was put inside them in their own column, and only a body buried deeper than a
  climb is put on the nearest floor at all. Found by `tools/walls.test.mjs` when the census grew fivefold (build 443); test:
  `tools/navkeep.test.mjs` (a pillar, a walled pit, a body buried in a mass).
- **A motion planned ahead looks at the world while it lasts.** An animal's jump was checked when its way was searched for and then
  flew its arc to the end whatever happened: blocks set in its way in the middle of the jump held the body (`Nav.keep`) while the arc
  put it back into them every frame, and one of those frames ended on top of the wall, eight cells up (a squirrel, one step in some
  300 000 of `tools/walls.test.mjs`). The rest of the arc (`Etho.arc`) is asked for again every frame of the jump; when it is shut the
  animal comes down where it is and thinks again. The arc asks every column that its straight line crosses, and since a body starts from
  where it stands in its cell and not from the middle, a frame of the jump (`Etho.air`) also asks the column it is about to enter: no
  room there at that height, and the animal comes straight down (a wolf flew through the corner of a wall). Tests: `tools/etho.test.mjs`
  climb (blocks set in the way of a jump; jumps in a yard of random pillars).
- **What a frame does to a body is one walk, and the walls round a body are one shape.** `Nav.keep` checks the move of a frame over the
  voxels and then keeps the body its radius off the walls (`Nav.wall`). The two were checked one by one, and the push took every cell of
  a wall for a thing of its own: each pushed off its own nearest point, so the cells beside the nearest one of a flat wall shoved a body
  along the wall, a third of a cell forth and back every frame, and a step and such a shove together crossed the corner of a column the
  body does not fit in (a customer in a slot between two houses, past a cash machine: a red of `tools/walls.test.mjs` at build 509). A
  face pushes straight off itself; a cell that meets the body's cell at a corner pushes only where it is the corner of the shape (both
  cells beside it open). Whatever is built from parts and acts on a body is asked as the one shape it makes. Test:
  `tools/navkeep.test.mjs` (5: the slot at every phase of the step; 6: a flat wall and the end of one; 7: a yard of pillars, walls and
  steps crossed every way, on a day of the clock and on one's own).
- **A push ends in a place the body fits, at the height it has.** The push off a wall asked for the floor of the column it led to and
  left the feet where they were: up a stair the body stood in the step, and one in the air came under a balcony that was over its head
  only as seen from the floor three cells below. A push goes up the stair with the feet, or it is not made. A rule for walkers says
  "floor"; one in the air is asked about the room at its own height. Test: `navkeep`, part 8 (some thousands of pushes in a yard of
  steps and balconies), `tools/walls.test.mjs`.
- **A step made is not headway: whoever walks and stays on one spot is told so** (`Nav.go`, `NAV_LOST`, `NAV_SPOT`). The feet look .7 of a
  cell ahead and the walls keep the shoulders .9 off, so whoever came to a flat wall head on, or to a point of the way in the corner of
  two walls, stepped forth and was put back every frame, for good; the answer was "moved", so nobody gave up, looked for a way round or
  took a ladder (a builder stood 45 s before a wall, the clock set his blocks). Three cells walked within .75 of one spot: the point beside
  him counts as reached, else the way is looked for anew from where he stands, and if it is the same step again there is no way for a
  while. The search knows shoulders too: from the corner of two walls every cell about the body lacked room on some side and no way led
  out; now it leads to the nearest cell with room first, through cells shut on one side only (a cell shut on two sides is a gap). Steps
  that led nowhere pay nothing back of the patience of a builder (`Fix.walk`). In a yard of random walls 525 of 828 walks ended where
  they were to, now 799 (the rest are to places shut off or behind such a gap). Test: `navkeep`, part 9; `tools/fixhand.test.mjs`.
- **Whoever climbs up gets down, and a climb costs its height** (`Nav.find`, `Fix.off`). A ledge taken by ladder cost the search the same
  whatever its height, so a builder on a half-built wall went over the roof of a house, up one side and down the other, for a block on
  the lawn behind him; and from the roof every place by his next block was "on another floor" of the columns under his feet: he found
  none and stood up there for the rest of the job, the clock set his share, the others waited for his blocks. A climb costs what it
  takes to climb it; a builder with no place for his block who stands on something built goes down its nearest edge by his ladder and
  looks again. Test: `fixroof`, `tools/fixhand.test.mjs`.
- **The plan gives the place, the ground gives the height, and a height has one writer a frame.** Reported with two pictures at build
  609: two residents at the rim of a crater beside a pond, one of them going up and down every frame. A day is planned on the level of
  its town and knows nothing of what was done to the ground since, and three parts each gave the same body a height in one frame, each
  right alone: the day asked the ground, but at the place of the day and not where the body stood; the reaction to the blast
  (`Evt.body`) moved the body and wrote the level of the town again, over the crater too; `Nav.keep` found no floor within its reach
  under that height, took the body off its plan and let it fall, and as soon as the floor came within reach it gave the body back at
  the plan's height: the air again, one frame later. Measured in the game with a blast beside somebody on a bench: 275 jumps of one
  body in 25 seconds, a cell and a half each (the speed of the fall was kept from one round to the next). Now the height of whoever
  follows a plan is asked of one law, `Drop.stand` (`src/game/71_drop.js`), once a frame, at the place the body really is (`c.ev`
  while a reaction has it), and kept as `c.fy`; a reaction reads it and writes none. **Who hands a body over hands it only where the
  other will keep it**: `Nav.chase` gives a body back to its plan when, from the plan's height, the floor there is within reach (the
  very question the next frame asks before it takes the body off the plan); else it stands under its place on the real floor. A
  speed belongs to its fall: a kept place that was given anew has none. The same report showed the rule of one name again (Robustness,
  "One name on a shared object has one meaning"): `c.sk` was the state of that fall and also a resident's spot in the row before a
  taken bench, so on untouched ground everybody stood on spot 0 and on edited ground spot 1 was read as a fall; the spot is `c.row`.
  Wherever two parts may set one quantity of a body in a frame, one owns it and the others read it or ask, and a handover is tested
  with the receiver's own rule. The place is one more such quantity: `Folk.claim` gives whoever waits for a taken seat a spot of their
  own (the row before the bench, the aisle of a room), and the fan that keeps a group standing at one point clear of a doorway
  (`Folk.place`) leaves that spot alone (`c.for`); it had moved the row, so two stood 2.3 cells apart on spots 3 apart.
  Test: `tools/feet.test.mjs` (the real frame of a resident on a world of cells: a plan over a pit
  deeper than Nav reaches, a reaction that leads into a crater and one that leads to the rim of a deep one, the ground gone under
  somebody who cannot move away, two who find a bench taken, and the two rules read in the source).
- **A plan gives up size before it gives up a function.** The planner of a venue (`Vplan.lay`, `src/game/47_vplan.js`) kept the full
  depth of the floor and, where the strip behind it then had no room, left the kitchen and the toilets out: a café with no kitchen in a
  wide shallow unit, or before a stair core in the middle of its unit (4 of 140 venues against the norm, `venue:3` red on main at build
  509). From gw 101 (`VP_WIDE_GW`) a unit 24 cells wide or more keeps a shallower floor (13 cells at least) and the strip gets its 7.
  A generator that cannot fit everything shrinks what scales (a floor, a yard, a row of seats) and keeps what the place is for. Test:
  `tools/venue.test.mjs` (the norms of the plan, at most 2 % of the venues that count). From gw 149 (`VP_END_GW`) a strip beside a wide
  stair hall, too narrow for a cubicle with a way past it, gives its far end from wall to wall to the toilet: what is short of width
  is divided along its length.
  From gw 152 (`VP_LOW_GW`) a small shop whose whole back is the stair hall of the flats has its toilet and its closet on the 2.8 m of
  floor before the hall, with 1.4 m in front of their doors: it had neither, and the denser cities have many such shops (15 of 583
  venues against the norm, 7 before the cities grew).
- **Nobody is put out of a vehicle; a full one lets nobody in.** Anton (2026-12-03): the game is as peaceful as it can be. Nobody dies;
  a driver or a passenger whose seat is asked for moves over to a free one, a vehicle with no free place cannot be got into, and on a
  scooter or a horse the former rider rides on as the second one. It is one law for whoever asks for a seat, the player, another
  player's device or somebody of the world (`Drive.cede`, `src/game/78_drive.js`): whoever sits there slides to the nearest free seat,
  else stands up (a bus) or steps back on the deck (a scooter), keeps the seat to come back to (`o.back`) and takes it again when it is
  free; with no place left the answer is no and nobody moves. Until build 558 the people of a full vehicle got out and stood beside it
  until the player left it, wherever it had been driven to meanwhile. A vehicle one person has gets a second place where a real one has
  it (the cab of the combine harvester: the farmer moves over when the player takes the wheel) or a reason why it cannot carry two (a
  board, a pair of skis, a kayak). Taking is never removing: who wants what another holds makes room within the thing, and where there
  is no room it stays with the one who has it. Test: `tools/cede.test.mjs` (every vehicle with every number of people aboard: 53
  vehicles, 651 cases; red before: 382), `tools/machines.test.mjs` part 4, `tools/seats.test.mjs` (the places themselves).
- **Nobody vanishes before the eyes; a vehicle at the end of its road drives on as a visitor.** Anton (2026-12-02): a motorcyclist who gave
  him a ride vanished the moment he got off. A vehicle of a road between towns (`rdn`, `src/game/74_town.js`) that is seen (`Town.seen`:
  the player rides it or it is within `Sim.r(320)`) and reaches the end of its road at a planned town drives on along the streets to a
  stall left to strangers (`Town.roadIn`: `Urban.gate`, `Urban.way`, `Urban.lane`), parks with its middle on the stall (the path runs on
  past it, so the front wheels the car steers by have way under them) and its people walk to the nearest door. A stall a visitor drives
  to is held (`Town.held`): the lot fill puts nobody there. Where no stall takes it, it goes on (the next rule); only a vehicle nobody
  sees may leave the world. Test: `tools/roadin.test.mjs` (a ride to the end of a road: parked on its stall, still there after the player
  gets off; a minute at the edge of a town: nothing within sight disappears).
- **A way that takes over from another runs on the same ground.** The way of a car along the streets of a town begins with the last
  cells of the road it came by (`Town.rdFrom`), and where that road comes into the town over a bridge or out of a tunnel those cells are
  on its deck or its floor. The way keeps the road it sets out on (`W.via`), and `Town.hAt` answers with that road's deck for it. Up to
  build 523 the deck was somebody else's bridge to the way and its height the ground under it: the look ahead of a car that had just
  turned onto the streets took the abutment for a wall, the car stood before it for a minute with a row behind it, and one placed by
  that height stood under the bridge (Hällvik of seed 20261129, the bridge at its gate). `tools/rdend.test.mjs` holds the height a way
  gives where a car drives to the height of the car (3 cells), and no car stands before a wall across a street.
- **A plan never ends on a way others pass along: the lane at the end of a road is nobody's parking place.** A car with no stall to take
  used to pull up in its lane and wait there for good, and so did every car behind it: with the stalls of a town taken, a dozen stood in
  a row at its gate within two minutes of the morning peak (Königsstadt of seed 20261129), and at every village for good, since a village
  has no stalls for strangers at all. Waiting is a state with an end that is known (a light, a queue that moves, a turn to take); a plan
  that has run out makes the next one. In a town with streets the car drives on along them as one looking for a place does
  (`Town.roam`): a leg to the middle of a piece of street some way off, chosen by the car's seed and the number of the leg, so every
  device sends it the same way; at the end of a leg it looks for a stall from there, then takes the next leg. A car on the move cannot
  turn round on the spot, so its ways come from a search over the pieces as driven (`Town.rmField`: no turn sharper than 135° at a
  corner, no way back along the piece it left, no piece a car's body does not fit through, `rmBad`), a leg ends only on a round of
  streets (`rmE`: not a dead end, not the only link between two parts of the town), and a way the car cannot drive in
  one go (it turns round within 16 cells, or back within less than the turning circle of that car, `rmSharp`) is taken only when a dozen
  had none without, and never as a way out of the town (`Town.leave`): at the gate of a town whose other roads were full it led in by one
  lane and out by the next one 24 cells beside it, the cars swung out of it into one another and the lane behind stood for half a minute.
  Test of the shape: `tools/legturn.test.mjs`. The work of a leg has a ceiling: two searches over the net and four lanes.
  Where there are no streets for a car (a village; a road that does not reach a street of its town) the driver turns round where the
  road ends, forward and back as it takes, through the one physics of every vehicle (`Town.rdTurn`: `Pilot.job`, `Pilot.man`), and
  drives back along the lane the other way; on a track of one lane whoever comes behind holds back 110 cells from it and takes its turn
  after. Over the net such a car is what it is: `rt` −2·10⁶ − n (on along the streets, leg n) or −10⁶ (turned back), and another device
  makes the same one of it (`rdRevive`, `rdSame`). Known limits: a vehicle with something in tow and one on a slope the planner finds
  no pose on still stand at the end of a village track (the stream sends its tractors without a cart); the cure there is a way through
  the village for whoever arrives, a matter of the village generator. Test: `tools/rdend.test.mjs` (three minutes of the peak at the gate
  of a town with every stall taken: everybody drives on, nobody stands in the lane, nobody is taken away in sight; one vehicle and two in
  a row at the end of a village track turn round and are on their way back; the rows of both kinds of car make the same car on another
  device; the cost of a leg).
- **What comes into a town goes out of it.** A lane that began inside the circle of the living cars got no new cars at all, so the roads
  out of the town the player stands in were empty while the roads into it brought a stream: the town only filled. Now a car with no
  stall to take leaves by another road (`Town.leave`: the lanes of `rdExits`, chosen by the seed of the car, the same on every device),
  drives on along it as a car of that road (`rdGoOn`), and stands for the next one its stream would send (`P.got`). What the stream sends
  beside them is made no nearer to the player than `RD_NEAR` and comes in dissolving. A road shorter than `RD_STUB` has no traffic of its
  own: a piece between two crossings is a part of the ways through it. Nobody is put on the road where somebody stands (`rdClear`).
  **A way another device drives can be begun at any place of it.** A row tells where a car is, and the way is worked out from there: what
  a search over the net of streets cannot answer (from a street to that same street, from the first cells of the road itself) has an
  answer of its own (`Town.leaving`), or the car a friend drives out of a town is nobody's here for its last 45 cells in it. Known limit:
  a limousine in the middle of a corner at the very start of its way. Test: part 3 of `tools/rdend.test.mjs`.
  Tests: `tools/rdstream.test.mjs`, `tools/roadin.test.mjs`, `tools/rdfar.test.mjs`.
  The same holds for a line of buses and for the errands of the residents: a route that lies in the circle as a whole sends its vehicles
  off at the start of its legs (`Town.starts`), or with a far sight no bus came at all: two of 496 vehicles where one in twenty is the
  law. On a street with no line the bus comes when it is due, however many cars the roads bring. Test: `tools/traffic.test.mjs`.
- **A manoeuvre that gets no further is given up.** A van turning round at the end of a road touched a rail its plan had not seen and
  pushed for five minutes, while the others waited for their turn. After `MAN_NO.push` seconds against something, or `MAN_NO.wait` for
  somebody who does not move on, `Pilot.man` ends with `M.no`: the driver plans again from where the car stands, and the next in the row
  tries meanwhile (`Town.rdTurn`). And whoever drives has one: a patrol car that is stuck works out the manoeuvre a taxi and a resident
  would (`Law.wriggle`), or it stood at the end of a road with its nose over an edge for as long as the ride lasted. Tests:
  `tools/pilotcars.test.mjs`, `tools/law.test.mjs` (f).
- **A step along a clock is counted, not found again.** The music of a street musician and of the ice-cream van walked along the beats
  by time: beat = floor(time / step), then time = (beat + 1) * step. In floating point (b * step) / step can be a hair under b (one beat
  in six for a step of .34 s), so the walk stood on one beat for ever, planned its note again and again, and the game froze and filled
  the memory. The number of the step is a whole number that grows by one (`Fest.beats`: o.tb), its time is made from it, never the other
  way round. `tools/beats.test.mjs`: every beat once and in turn at any frame rate, and no source file walks by time.
- **A worker is told what was sited, not what lives on it.** A settlement is a record of the seed; later the page hangs its plan, its
  half-made plan (`s.pj`, which holds the land and its buffers of the graphics card) and more on the same object. The pool told its new
  workers of the settlements by copying those objects: one half-made plan and the copy threw in every frame, before the step of the
  world, which stood still for good. Whatever enters `T._stm` keeps what it was sited as (`Settle.asSited`: `c.o`), and only that is
  told. A land that cannot be told at all is a pool that is down (`LodPool.use`): the page makes its land itself and the pool tries
  again later. `tools/sharemade.test.mjs`, `tools/poolwatch.test.mjs`.
- **A guessed way is made sure of.** The plan of a settlement far ahead is not made for a way that only passes through it: the way
  crosses it by a guess, straight through its middle. The map found its way again when the player came near; a driver did not, and a taxi
  drove by the guess over the grass and along the wall of a house (three villages of six on a sample of long ways). A way says what was
  guessed on it (`out.gs`), and whoever drives it asks `Navi.sure` as it goes: once a plan is there, the same way is searched again and
  the driver changes to it before the settlement, where the two are still one line. The taxi and the police do; the ways of the
  fire brigade and the builders are short and near the player, where the plans are known. Test: `tools/guessway.test.mjs`.
- **Whether a vehicle stands is told by its place, not by its speed.** A taxi pushed at a corner for a quarter of an hour: the physics
  shook it by a third of a cell in every step, its speed read 5 cells a second, and each shake set the count of its standing back to
  nothing, so no way round was ever looked for. `Pilot.still` counts the seconds a vehicle is asked to go and does not leave a circle
  of `PILOT_STILL` cells; the taxi and the cars of the residents that come back to their lane ask it (a patrol car counts the headway
  along its way, which is the same question). Test: `tools/pilotcars.test.mjs`.
- **Who lets another go first is not stuck.** The taxi gave way at a crossing, and after two seconds its count of standing said that it was
  held by something: a wall at its nose, a manoeuvre of up to fourteen seconds to get round it, across the street. One to two minutes of
  every ten went so. The seconds a driver waits for a vehicle it lets go first (`Pilot.waits`, `c.cwt`) are not counted as standing. That
  one is told by its place too: when it has not moved for `PILOT_LET` seconds it is a thing in the way like any other, for a manoeuvre
  (`Pilot.man`) too. Those seconds are one count from where the driver stands, whoever stood before it and however often it was lost from
  sight: counted anew at each look they never ended, 23 and 30 s before cars that shook or stood. Test:
  `tools/pilotcars.test.mjs`; measured by `tools/taxi.ride.mjs`.
- **A road sends no more cars than its end takes in.** At the end of a road with no streets behind it every car turns round, one after
  another, slower than a wide road sends them: the row grew for as long as anybody watched, and a patrol car on a call stood in it. While
  `RD_FULL` cars wait at such an end the lane sends none (`Town.rdFull`), and neither the home street nor a town sends one on to it: the
  flow in is held to the flow out at the way in, as ramp meters do (ALINEA, Papageorgiou 1991) and gates round a crowded town (Daganzo,
  "Urban gridlock", 2007). A track of one lane is full with `RD_FULL` cars on it, whichever way they go. The reason does not matter: a lane
  is held as well while `RD_ROW` cars stand in it for whatever it is, or while `RD_GATE.n` stand in the streets round its end (asked only at
  dead ends, the rule let 640 cars pile up round two towns in an hour; who is parked is in nobody's way). Test: `tools/rdfull.test.mjs`.
- **A road that ends at a road goes on along it.** Some roads end at the side of another one and not at the gate of a town. The driver found no
  streets there and turned round on the junction, across the lanes of the big road, one after another, until six cars stood there in a knot
  with a row behind them on both. `Town.tee` (`src/game/74_town_tee.js`) gives it the turn into the other road: an arc along the headings the
  two lanes really have (a cubic for a circular arc, Goldapp 1991), into the outer lane on the near side, over to the far one where no median
  lies between, never into a track of one lane (who joins it between two places to pass blocks it). It is a way like any through a town, with a number that names it on other devices, so who goes first there is the
  matter of `Town.giveWay`. Turning round is for a road that leads nowhere. Test: `tools/tee.test.mjs`.
- **Nothing waits for land that is not there.** A car that has to turn round, or to come back to its lane, does so in steps over the
  ground, and where the land is not loaded every step is refused: at the cut end of the home street four cars stood across the lanes for
  minutes with 60 behind them. On such land it goes on as all that is far does, along its way, eased over to it (`Drive.farOn`).
  Test: `tools/rdhome.test.mjs` (far).
- **Two bodies never want one place: the ground of a street is given out before anybody drives on it.** A car looked at the bodies in its
  own lane and nowhere else. Two that came to one bend of a narrow street from its two ends touched (a long body swings over the middle
  of the road), each then had the other in its way, and both stood there for good with a queue behind each: 62 of 75 cars of a small
  town after three minutes. `Town.giveWay` (`src/game/74_town_meet.js`) gives out the ground ahead five times a second as poses of the
  body along its way, each kept by one car: first who was let into a crossing already, then who is nearest (a long wait counts), then the
  lower seed. The laws of it: (1) what a car needs to stop is never taken back. Nor is what one that was let into a crossing was given, with one exception:
  of two let in that block one another the later one (`ywO`) gives back all it can still stop before. Each was given its ground before the way of the other
  came in sight, both kept it, drove into an acute corner from its two ends, and a taxi stood 271 s in the queue behind them. And one that stands in a crossing while
  another one that was let in drives through stays as it stands: it does not creep on into what the other one still has to pass; (2) nobody is let into a crossing, or
  into a bend where two long bodies do not pass, unless it can leave it: it waits before it, never in it, nor does it follow the car ahead into a long one past the nose of somebody that waits in there; (3) those that stand head to
  head all the same are parted: the one that has least to roll back in all does it, the queue behind it counted (`Town.backCost`; the way of the other one is
  swept through the whole crossing, `Town.backFor`), and with room behind nobody they squeeze by at a walk. The one with most room was asked first, and a van
  rolled back 55 cells across a crossing with the other one at its nose. Only bodies at rest hold one another: one that still drives on the ground it was given is told to back up by nobody;
  (4) nobody waits
  for one that will not go first: of two side by side in lanes that close up the one whose nose is ahead goes (`Town.first`), and one
  parked in its bay is a thing beside the road, not a driver to be let go; (5) where two lanes become one the cars go in by turns: the
  one that goes second keeps out of all the ground the first one wants, not only of what it was given (`Town.zip`, the virtual vehicle of Uno,
  Sakaguchi and Tsugawa, ITSC 1999), so it stops before the wedge and not in it. With the ground given alone both crept into the wedge
  and stood wheel to wheel until one backed up with its whole row: ten seconds a car, two now;
  (7) a row goes round a corner on one another's heels, like traffic by turns through a road work: of one that drives on ahead only the place where it comes
  to rest counts, not where it is now (`Town.leads`), and one that follows does not have to be let by first; (8) round a corner sharper than a quarter turn a driver looks
  further (`Town.winds`, `YIELD.far`), or it does not see who stands on its way behind it. Without the two an acute corner took 326 cars an hour and most pairs met in it, now
  575 and none backs out; (9) who stands on the ground of one that waits longer goes in its place (priority inheritance: PIBT, Okumura et al., IJCAI 2019):
  two at right angles waited, the first in line for the body of the other one, and that one because the other was next;
  (6) who waits for a mover longer than `YIELD.wait` gets the crossing next: the others are given no new ground he wants, but keep what they stand on. The bodies
  asked about are the bodies as they will be: the way of the rear axle after the front one (`Kin.wide`: a driver swings wide so that the
  middle of the car keeps to the lane; backing up the rear axle leads). It is the reservation of Dresner and Stone (A Multiagent Approach
  to Autonomous Intersection Management, JAIR 2008), the junctions of SUMO and the conflict areas of VISSIM, with Krauss's safe speed to
  the end of what is given. Test: `tools/giveway.test.mjs` (a bend, an acute corner and a long one with a stream each way, a crossing with streams from four sides, four at one moment, head to
  head, two on one spot, two abreast in lanes that close up, two streams that become one, a bay beside a parked car, the same answer whoever is asked first).
- **A place to pass is one that both can reach.** On a track of one lane one of the two pulls into a place beside it (`Town.passPlan`).
  Where that place is not wide enough for both, the other one moves over too and needs its own length to do it; the plan counted only
  the first, took a place four cells off, and the two stood nose to nose for good. The room both need is now asked of every place,
  forward and back, and nobody who waits for the other takes that wait for the end of its road. Test: `tools/giveway.test.mjs` (track),
  `tools/rdend.test.mjs` (two in a row).
  A meeting is one thing of both drivers: it holds until they are past each other, whichever way one of them stands meanwhile
  (across the road, pushed aside). Test: `giveway`, part 8.
- **Who makes room is told by one measure, and a meeting gets the time its way takes.** The cost of a place is the way to it, twice over
  when it is backed, and `PASS_HALF` cells more when it is not wide enough for both and the other one moves over as well. A place wide
  enough used to beat every other one however far it was: a pickup was sent 211 cells back along a track before a quad that had a
  place eighty cells behind it. And the meeting was called off after 40 s whatever had been agreed; now it is `PASS_T` and the time of the way
  on top (`E.lim`). A place not wide enough for both is one only where the other one can move over too (`Town.besideFits`): next to the
  mouth of a sunken lane there was a place for the one, and the other one stood between its walls until the meeting was off.
  Tests: `giveway`, parts 11 to 13, `tools/escape.test.mjs` (`meetlane`, `meetbay`).
- **On one level means on one way, not at one height.** Drivers left out of account everybody more than eight cells above or below them.
  On a climb of one in nine that is seventy cells of road: two cars on a hill forgot each other, met anew, and forgot again. `Pilot.level`
  asks for the height of the road where the other one stands, by the slope the driver's own way has, and every look at others asks it (cars ahead,
  people and animals, the meeting on a track, the room to back into). A bridge over the road and a road under it stay other levels.
  It is asked of everybody near by every driver in every frame, so it costs next to nothing: the cheap looks (how far, which way) come first, the
  way is walked in strides, a height is asked once a place. Its first form took a town on a hill from 230 s to over 1200 in `walls`.
  Tests: `tools/pilotcars.test.mjs` (up a hill, a bridge over, a road under), `giveway`, part 14.
- **A car rolls back by its rear axle, and over ground that was looked at.** Whatever makes a car on its way roll back (the meeting on a
  track, a place to pass behind it, the ground ahead given to another one), the rear axle leads: pushed back by the front one a car folds
  up and turns about, as a trailer does. Only one of the reasons was asked for by name, so a car that backed up for another reason came
  to stand across the track. And one that had moved over to the side already backed up along that side, forty cells of a bank nobody had
  looked at, and stuck between a step and an edge for good. The place to pass is tried from the middle of the track, so the line of a
  car that backs up leads back to the middle (`Town.loOf`), and out of it again at the place. Test: `giveway`, parts 9 and 10.
- **What holds a vehicle up is told by whoever stopped it; a reason nobody gave is not a wall.** A step of a car asks several
  judges how far it may go (the look ahead for bodies in its own way, the look for walls, the driver who leaves people and animals
  room: `Pilot.life`), and what follows a stop (the horn, sending an animal off the road: `Town.shoo`, the ram of a driver whose
  road is walled up) reads one reason. Two of the judges gave none. The driver leaves an animal half a cell more room than the
  look ahead counts as the body's own way, so an animal in that strip stopped the car with no reason told: nobody sent it off, the
  car stood for as long as the animal did (57 s with seven cars behind it at the end of a road), and the look for walls, which
  compared "no wall" with "no limit" (the same number), called every car with a free way one before a wall: a car that stood for
  anything unnamed honked at a wall and, in the end, would have rammed the air. Now a judge that stops the car names its reason
  (`Town.heldBy`: who the driver waits for, when nothing nearer was named, or who stands at the nose of the
  body: `Occ.beside`, `c.yw`), and a wall is a wall the look ahead saw. Enforced by
  `tools/rdend.test.mjs` part 5: an animal that stays where it is until a driver sends it off, put at eight places across the
  lane and its edge: every car is past within 45 s, none stands longer than 8 s, none is told of a wall (before: 17 to 42 s
  standing at one of the places, told of a wall all that time). And every driver acts on it, not only those of the streets: a patrol
  car, a taxi, an ambulance stood before an animal for good, for the sending off was part of the street traffic. It is a part of
  the driver now (`Pilot.drive`). Test: `tools/pilotcars.test.mjs`.
- **No way for a manoeuvre: the animals in its room are sent off.** The look ahead names whoever stands on the way of a car, and a car that
  has to turn first has no way: a cat sat behind a pickup at the end of a track, the search found no turn past it, and the driver looked
  again every few seconds for two minutes. Where a search for a manoeuvre finds nothing (`Pilot.planG`: a turn, a way out of a corner, a
  place to park, of any driver), the animals in the room it searched are sent off (`Pilot.shooOff`), and the next look finds them gone.
  Tests: `tools/pilotcars.test.mjs`; `tools/rdend.test.mjs` part 2, a cat behind the car: on its way back after 35 s (before: never).
- **A car is a box, not a disc: whoever is beside its strip does not stop it.** The sense for bodies at the nose took the car for a disc
  about its middle, as it takes a walker, and stopped it for whoever was inside: a cart, a crate, a person standing at the edge of the
  road, which the car would have passed two to four cells clear of. They do not go, so the car stood for good; the taxi took it for a wall,
  planned its way round nothing and in the end let its rider out on the way, and a patrol car never came home. What counts for a body that
  cannot step aside is the strip it is going to cover (`Occ.beside`: its width, from the nose straight on and a length further along its way), and the other one is a box too, a cart
  along the kerb is as wide as it is and not as it is long. In the strip: it
  stops short; closer beside it than `OCC_PASS`: it passes slowly; behind the nose: past already. Walkers and hulls, which can give way to
  the side, keep the disc (`Occ.avoid`). Test: `beside`.
- **A way that starts where a car stands eases into its lane.** `Navi.lane` moves the middle line of a road into the lane, and the place a
  car stands at stays the first point, so a way that starts in the middle of the road began with a step straight across it. A fire
  engine 42 cells long, called there, swung its front over the kerb and stood across the street for the whole call. `Navi.slant` spreads
  the step over 2.3 lengths of the body as half a wave of a cosine, the usual path of a lane change, measured across the lane, so it
  follows the road's bends; a straight slant is not enough, the nose of a long body swings past the lane where it ends. The way of a
  vehicle on a call takes it out and back (`Town.dispatch`). Test: `tools/slant.test.mjs` (the nose keeps over the lane's strip); the
  drive itself in `tools/pose.test.mjs` part call.
- **A lane of a town keeps a car's body clear of everything that stands on the plan.** `Urban.lane` (`src/game/37_urban.js`) with the
  plan moves a piece of the lane towards the middle line, or past it, until a car's body (`URB_HW` to either side) clears what
  `Urban.obst` marks: buildings, yards, parks, water, and the lamps, benches, bus stops and tree trunks of streets and squares (a square
  is a street of the net). The nearest clear line is looked for on both sides of the lane, out as far as the kerb lets a body go: what
  stands on a street may leave only the kerb side free (a block built over the far half of a very wide street), or only the roadway
  beyond the lane of the other way (a block and its yard on the middle line itself): the search goes as far to the left of the middle
  line as to the right, to the kerb on either side. A piece is judged
  together with the manoeuvre that leads onto it: the first piece from where the tail of a car that backs out of its stall comes to
  (`URB_BACK` behind its start). A corner whose straight pieces would run into one moves to the end of either moved line or onto the
  middle line. A vehicle driven by the physics checks its whole smoothed way the same way before it takes it (`Urban.blocked`, `Town.roadIn`).
  Found by `tools/roadin.test.mjs` (build 452): a visitor's car stood for good at the corner of a kiosk on the square of Königsstadt, and
  then at a lamp of that square; and by `tools/folk.test.mjs` (2026-12-03): a resident's car backed out of a car park with its side two
  cells in a yard, the search for a clear line had stopped at the lane of the other way. Tests: `tools/folk.test.mjs` (a lane round a
  building on the street; no point of the residents' drives with a car's body on a building).
- **Every inhabitant runs its own deterministic algorithm; the player's influence is input, not state.** Anton (2026-12-02): an untouched
  agent is a function of the seed and the world clock, the same on every device; while a player acts on it, it follows the player's
  input, and only that input goes over the network (stamped events, `Lock`, `src/game/71_lock.js`); after they part it carries on
  deterministically from where it is, back to its own plan, with nothing to sync. A late joiner gets a snapshot of the touched agents
  only; a periodic state hash catches a desync. Tests: `tools/lock.test.mjs` (stamped events, rollback, hash check), and
  `tools/roadin.test.mjs` for the part that is already true of the road traffic (a vehicle the player leaves goes on by its own rules).
- **A copy is told how the original parts from the rule in every direction.** The copy of another player's taxi rides the way by the
  same rule as the original, and the owner tells it only when the two part (`Lock.reckon`: dead reckoning as in IEEE 1278.1, a new state
  past a threshold). Only the place along the way was compared: the original is steered by the physics and cuts a tight corner, so
  its copy stood up to eight cells beside it and slid over at the stop. Now the way aside of the front axle goes too (`Taxi.aside`,
  told anew when it is a cell off): 95 % of the ticks within 4 cells. Test: `tools/locktaxi.test.mjs`.
- **The traffic of a road is a stream of the world clock; only a car a player touches travels over the net.** The cars of the roads
  between towns used to be drawn from each device's own random numbers, so the owner of a world and a guest never had the same ones and
  the motorcycle the guest rode was nowhere on the owner's screen. Car j of a lane (`Town.rdTraffic`, `src/game/74_town.js`) sets off
  from its start at j·D seconds of `Wx.clock()`; whether it runs, its kind, seed (crew, look, colours) and its driver's pace follow from a
  hash of the lane and j (`rdQ`, `rdCar`), and its place now from the time it takes to drive the lane bend by bend at that pace, as
  `stepRoute` drives it (`rdAt`). A car is made once (`P.made`): at the edge of the circle as its place comes in, or anywhere in the circle
  when the lane first comes into reach; never in sight on a lane already in reach. Rows of the net skip it (`Net.rdHot`) until a player
  rides it or pushes it; then its rows carry `rt` −1 (on its lane), −2 − k (come into the town, to stall k) or what the rule of the road's
  end says (on along the streets, turned back), and a device that lacks it
  finds it in the stream by its seed (`rdFind`) and makes it where that player has it (`rdRevive`, `roadIn(c, k)`); one another player
  rides is not made meanwhile (`rdHold`). A car held up (a queue, a bridge) is behind its place in the stream; a device that comes later
  puts it at its place. Whoever gives a seat up to the player and gets out always has a place to wait (`Drive.aside`: beside the door,
  else the other side, else on the road behind). Test: `tools/rdstream.test.mjs` (a device that has driven the world for 40 s and one
  that comes in then have the same cars at their places; nothing made in sight; untouched cars not sent; a missing car brought back on
  its lane and in the town; a car another player rides not made; a driver who gives the wheel up always stands somewhere).
- **How many cars a road carries is measured against real roads, by the hour.** A remark that the world had more road than cars showed
  that the flow had been a guess. The headway of a lane comes from a flow in vehicles per hour per lane (`Town.rdPeak` by road class:
  12 on a dirt track, 380 on a road of one lane each way, 900 and 600 on the right and left lanes of a 2+2 road, 1000 and 750 on 3+3),
  and the share of that flow present at an hour from the weekday curve of real counts (`RD_HOURS`, `Town.rdShare`: peaks at 8 and 17,
  a twentieth at 3). A car of the stream is there when its hash is below the share, so the hour thins the same stream instead of
  drawing another one. A number of a living system (flows, densities, speeds, sizes) is set from a real measure with its unit and is
  checked by counting in the running world. Test: `tools/rdstream.test.mjs` (cars passing a point of the road in a minute at 8:00 and
  at 3:00 against the flow asked for).
- **What lives on the land is seen as far as the land is seen.** The roads were drawn for a kilometre and more, and their cars only
  within some 65 m (a living car, with physics and a crew, is kept within 90 m): the world showed more road than cars, however many
  the stream carried. A system whose things are simulated only near the player gives them a far look that is worked out from the seed
  and the clock alone, with no physics, no memory and nothing over the net (`RdFar`, `src/game/74_town_far.js`: every frame the place
  of each car of a lane from `Town.rdAt`, a few boxes each, all in one draw). Three things make it the same world and not a backdrop:
  the far look is the same thing (the boxes are laid out from the description the real car is built from, `CAR.make` of the same look,
  in the same paint, `Town.paintOf`); the change between the two is at one place with no double and no gap (the living car is made
  where its far look is, and the far look is not drawn while the living car of that number exists, even one held up far behind its
  place; a car that leaves the circle frees its number, `Town.rdGone`, and its far look drives on); and detail drops only where the
  eye has lost it (cells per pixel at the car's distance: wheels, then the cabin, then one box; after dark the lamps stay, never
  smaller than a pixel). Whether a car of the stream runs is decided by the hour it set off at (`Town.rdOn`), not by the hour it is
  looked at, so nothing appears or vanishes on the road as the hours go by. What is dear and not needed at once goes to a worker
  (the heights of a far road, `LodPool.roadH`); until it answers there is nothing there rather than something wrong. **The
  stand-in stays until what replaces it is there:** the model of the living car comes from a worker too, and a car may wait for
  room behind a living one, so the makers of the stream tell which cars they are making (`P.due`) and the far look of such a car
  stays, `RDFAR.due` seconds at most, instead of going out `RDFAR.hys` cells into the circle and leaving the road empty until the
  car comes. A car that could not be made in that time is given up whole: once its far look is gone the living car does not come
  either, or it would appear on an empty road. The margin in which the far look is placed anew every frame follows the size of the circle, so the frame of the
  change is never a frame with both. Test:
  `tools/rdfar.test.mjs` (each far car at its place in the stream and on its road; a living car made where its far look was the frame
  before, the same kind and seed, and no frame with both; the length, width and paint of the vehicle built from the same seed; a
  device that has just come works out the same cars; the count against the flow of the hour; no heights, no cars; lamps after dark;
  the time of a frame).
- **A cost is claimed from where it is dearest, and a far look is worked out only as often as the eye could tell.** The far cars were
  first measured in a small window standing still (0.1 ms a frame); on a full screen they cost 0.3 to 0.4 ms, 0.9 ms in flight, and a
  frame of 60 to 100 ms now and then. Three causes, each a rule of its own. (1) Work that cannot be seen is not done: a car beyond
  the reach is left alone until it can have come within it (the way a car and the player can have gone since, one comparison a
  frame); a place is found from where it stood the frame before (`Town.rdGo`), not searched for anew; the cars are kept in four sets
  by distance, filled anew every frame, every 2nd, 4th and 8th, each set beginning where the way a car goes meanwhile stays under
  `RDFAR.lag` of a pixel (from the projection and the frame time). (2) The page plans nothing of the world for a thing it only
  shows: the lanes go round the islands of roundabouts, which follow from the plans of the junctions (2 to 3 ms a road, 60 ms at an
  interchange); they come from the worker together with the heights (`Xing.isl1`, LodPool `rdh`). (3) What is new to a frame is
  taken in while the frame has time for it (`RDFAR.bud`, only that work is timed): the lanes and cars of a road that comes into
  reach appear a few frames later, the nearest first, and no frame pays for a whole road at once. The numbers of a PR come from the
  perf pipeline on a full view, standing and moving (`tools/perf.mjs`, the system `RdFar.frame`), not from a test's small window.
  Test: `tools/rdfar.test.mjs` (9: whatever set a car is in, it is shown under a pixel from where the stream has it, and the far
  sets are in use; 10: the page works out no islands of a far road, and the worker's are the page's own; 8: the time of a frame).
- **A level of detail leaves only when what replaces it is taken in: nothing that was drawn and is still in view stops being drawn.**
  The far land is drawn in levels, each in its ring round the player (`Land.lodR`), so a place the player moves towards passes from a
  coarser level to a finer one, and a place left behind the other way. Up to build 544 a tile was let go by its distance alone (nearer
  than 0.6 of its ring, farther than 1.3 of it), and the first level of the ray horizon was drawn only outside its ring: whenever the
  replacement was late, the place had nothing to draw and the sky showed through (reported 2026-12-03: a view flown to went blank and
  came back seconds later; measured in that world with two workers working normally: 13 of 12,700 watched points lost their picture in
  a flight, 2172 with one level made 1.5 s late). The order is now the one of every streaming renderer that keeps a parent until its
  children are loaded (the replacement refinement of 3D Tiles, the "blocking" quadtree of chunked LOD terrain). (1) Towards the
  player: a tile nearer than its ring goes only when the finer levels draw all of its place (`Land.lodPast`, `Land.covered`: the tile
  below, or each of its quarters, down to the exact voxels). (2) Away from the player: a tile farther than its ring goes only when a
  coarser tile that draws its place is there (`Land.lodOver`). The bound of what is kept meanwhile is memory, not distance: a level
  keeps past its ring at most `LODKEEP` times the tiles of the ring, and over that the farthest go; and the coarser tiles such a tile
  waits for are asked as soon as the tiles ahead of the player (a debt is paid first, or it grows). Up to build 568 the bound was a
  distance (2.6 of the ring), and a bound by distance is a drop rule that looks at the distance alone: in a flight the workers are
  busy ahead, the coarser tile of a place left behind is asked late, and the fine tile went at the bound whether or not it had come
  (a point 950 cells behind the player lost its picture in one flight of four; with the coarser mesh levels late by 832 cells of
  flight: 14 of 12,731 watched points, every time). (3) The ray horizon stands in: its first level is drawn inside its ring from the nearest place the meshes do not cover
  (`Land.rayIn` → `uIn`; the depth test hides it wherever a mesh is), and where a field of one level is not loaded the ray reads the
  level above or below (`FS_RAY`). With everything loaded none of this draws a pixel: `rayIn` is 1 and every texel is its own level's.
  (4) The rings themselves move: the size of a cell on the screen changes with the binoculars, the window and the frame-rate
  controller, and then every place passes to another level at once. Up to build 557 two things were thrown away on the way and built
  again: every tile of the ray horizon whenever its texture changed its side (the land past the mesh levels blank for the seconds 500
  tiles take), and every tile of a level over the new top one (measured in the same world, the binoculars on: 11,866 of 12,726 watched
  points lost their picture; off again: 7,062). A change of how a thing is kept is not a reason to make it again: the tiles of the ray
  horizon move to their places in the new texture (`RayFar.resize`; a tile is made the same for every side, its place and the two bits
  of its turn are written where it is put, `RayFar.up`), and a tile over the top level goes when the top level draws its place
  (`Land.lodAbove`; the ray reads any coarser level where its own is not loaded).
  A new level, layer or stand-in joins this rule by being counted in `Land.covered` / `lodOver`; no drop rule may look at the distance
  alone. Test: `tools/handover.test.mjs` (a flight with a level made late and with the workers at work: no watched point loses its
  picture; the picture with the stand-in against the final one; nothing is kept once the finer tiles are there; the far levels
  handing over to the exact voxels, in a low flight and down from high up; the binoculars and back; the picture when the ray horizon's
  texture changes its side; the land left behind with its coarser levels late, and the bound of what is kept). A test that makes a
  thing late counts the lateness on the clock the thing under test moves by (here the flight's, not the wall's), or the same test is
  another test on another machine.
- **One owner for every place: in every state of loading a place of the land is drawn once.** The rule above keeps a level until
  its replacement has come; this one says who draws while both are there. A coarse cube is thicker than the wall it stands for, so
  the depth test does not hide the coarser copy of a place behind the finer one: it stands out in front of every wall set back (a
  window, a ground floor under an overhang) and shares the pixels of every wall in its plane. Reported on build 579 from a phone:
  houses in stripes that change from frame to frame, for minutes, until the last column round them was built. Two gaps of a rule
  that was written level by level in `Land.drawPass`: a 0.8 m tile kept near the player after its parent had gone was never cut in
  the far layer (the shader made a hard inner cut only for a tile that also had an outer one), and a tile with columns still to
  come and no 0.4 m tile yet drew its exact voxels and the 0.8 m tile over them. The law is now one, in `src/game/32_own.js`, and
  it is the cut of every chunked level of detail (a parent gives a quarter to its children only when they draw all of it):
  (1) a column of exact voxels that is built is drawn by them and by nothing else: every far level is cut there, per column, out to
  where the exact voxels end (`Land.ownPut` keeps the map of built columns as groups are built and go, `FS_MAIN` reads it: `uOwn`,
  `uOwnT`); so a house shows in full detail as soon as its own columns are built, whatever its neighbours wait for;
  (2) between far levels a tile gives a quarter to the finer level only when that level draws all of it (`Own.covered`), a tile
  draws only where every mesh tile over it has given its quarter (`Own.place`), and it ends where the first tile over it that draws
  starts (`Own.above`).
  `Land.drawPass` decides nothing about owners itself: it asks `Own.near` for a group and `Own.tile` for a far tile. A new level,
  layer or stand-in joins by being asked there, never by a test of its own in the draw loop. The ray horizon stays outside this
  law on purpose: it is drawn at the far plane, so it shows only where nothing else drew a pixel.
  Test: `tools/own.test.mjs` (no browser: thousands of states of loading, the real decisions, the cuts of the shader; no column
  drawn twice, none left undrawn, a built column by its exact voxels; the rule of build 579 kept as it was written fails on the
  two states of the report). Picture: `tools/shots/own.mjs` stages the state on a phone.
- **What lies behind the horizon is hidden by the globe, not by the land that happens to be drawn.** The picture of the little
  planet is bent down with the distance (`Render.planetK`), so it has a horizon; while the near land of a place was on its way, its
  holes showed the far levels of the land behind the bend (build 588). The body of the globe is the lowest level the wide surface of
  the land has (the still water; the water of the basin under the cliff of the home where that is near, `Land.hzFloor`; under the
  lowest step of the coarsest far level drawn nearer than the horizon, `Land.lodQ`), bent as everything is. From an eye at the height
  E over it the body rises to the slope `a = −2k(d − w)` at `d = √(w² + (E − g)/k)`, and a point farther than d under that line is
  not drawn (`Horizon`, `src/game/19_horizon.js`; the horizon culling of globe renderers, where the smooth body under all terrain is
  the occluder). One law, asked by every layer: per pixel in the main shader (exact voxels, far meshes, things and movers, the sea),
  in the lamps and in the ray horizon (a ray under the line stops at d), per box in `Camera.boxVisible`. A layer that bends its
  picture and does not ask the law is a defect, and so is a horizon worked out anywhere else. And what is never drawn is never made:
  the plan of the far tiles (`Land.lodPlan`, `Land.hzPast`) does not ask for a tile whose whole box lies behind the horizon whatever
  may stand on it (the highest thing the world can have; the plan knows no top before a tile is made), and is made anew when the
  line moves (`Land.hzMoved`). The body is inside all the land that
  is drawn, so the law hides only what a whole world hides anyway: a body set too high cuts a band of sky into the far land (found
  on the way: a sea 40 cells under the sea of the world, a shore drawn a coarse step down). Tests: `tools/horizon.test.mjs` (the
  line against a search, points and boxes, the shader against the law, the sources of every layer), `tools/horizonpage.test.mjs`
  (only the land behind the horizon drawn: no pixel of it under the line with the law, many without; the pixels over the line the
  same; a whole world the same picture with the law and without; the far land made again with the law: fewer tiles, each one left
  unmade hidden whole by its real top).
- **What a shared cache holds is a function of its key alone.** The cars of a lane with nearly one pace share a table of times
  (`Town.rdTab`, keyed by the rounded top pace and driver), and the table was made with the exact driver of the car that asked
  first: where a car was depended on who had been asked about before it, so two devices, which meet the cars of a lane in another
  order, placed the same car differently. Whatever is kept under a key is made from the key, never from the asker. Test:
  `tools/rdfar.test.mjs` (4: two cars of one table asked in either order on a lane with no tables yet are at the same place).
- **Who somebody is follows from the world, never from what this device has made so far; what is not known yet is not shown.** The
  machines of the fields are driven by the farmers of the nearest village (`FarmFolk`, `src/game/79_farm_folk.js`). Who of a village
  is a farmer is known only from its plan (20 to 150 ms to make), and a first draft took the driver from the villages the device
  happened to have planned: the owner of a world who had walked through the village and a guest who had not would have seen two
  different people at one wheel. So: (1) knowledge that is dear is asked from a worker and comes back as numbers that follow from the
  world alone (the place in the village's list, the seed of the home, the place in the family; the row of the village's blocks of
  fields), and the page builds the person from the numbers (`Folk.kin`: a family from the seed of its home), the same person with the
  plan and without it; (2) until the answer is there the thing that needs it is not made at all: no machine rather than one with a
  stand-in who would be swapped before the eyes, no farmer's body in the village rather than a second one of a man at a wheel; (3) one
  inhabitant is in one place by construction, not by a check afterwards: every block of fields has two farmers of the row for itself
  (the seeder's, and one for the machines whose windows of the clock never meet), and where he is now is asked from the row and the
  clock at the moment, nothing kept. Tests: `tools/farmfolk.test.mjs` (1: the worker's answer is the page's own and no plan is made
  on the page; 2: no farmer has two wheels, shared windows never meet; 3: no machine before the answer; 4: every farmer built from
  numbers is the resident of the plan; 5: no body in the village while at the wheel or while unknown, one walking before the eyes
  walks on; 6: the cost), `tools/folk.test.mjs` (everybody of six towns is who the seed of the home gives).
- **Who works a place asks whether the place is there.** A field is a plot whose ground is a field: `Farm.fieldT` took the word of
  `Terr.crop`, which reads the soil and the slope and does not look at the settlements, so a plot whose middle a settlement had
  taken stayed a field for the farmers (a machine sent to mow a quarter of a town) while nothing of a field was drawn on the
  town's ground. The plot of such a middle is no field. A maker that hands work to somebody reads the land as it is built, the
  same answer the drawing gets. Test: `tools/nature.test.mjs` part hay (every plot the farm calls a meadow has its windrows, its
  bales or its stacks in the columns of the land).

## Performance

- **Every system the frame runs is on a clock, found by its name, not by a list.** `Perf` (`src/game/98_perf.js`) puts a clock on every
  per-frame entry (`tick`, `update`, `draw`, `frame`, `step`, …) of every object in `G`, on the hot methods of `Land` and on the GL
  uploads; nested clocks count their own time only, so the labels add up to the frame and a new system shows up by itself. A new
  per-frame entry is named like one of those (or added to `PERF_HOOK` / `PERF_LAND`), or its time turns into "dark" time.
  Test: `tools/perf.test.mjs` (the main systems have clocks, own time adds up, spikes are caught).
- **A performance claim is an A/B by turns on one machine.** Runs differ by up to 30% and machines by more, so a build is never compared
  with a stored number: `node tools/perf.mjs base.html head.html` runs both by turns and a change counts only past the spread of the
  turns and an absolute floor (`tools/perf.lib.mjs` `METRICS`). A PR gets that comparison against main when asked for it (`.github/workflows/perf.yml` by hand,
  the perf ratchet); a gating regression fails the check. Test: `tools/perf.test.mjs` (noise, floors, gates).
- **What goes during a frame is destroyed after the frame is sent.** WebGPU records a frame and sends it as a whole. The index buffer of
  the quads grew between the shadows and the scene, the old one was destroyed at once, and the card refused the whole frame ("used in
  submit while destroyed"): one frame lost whenever a larger mesh came into sight. `Wgpu.gone(o)` keeps what goes until `Wgpu.send`,
  between frames it is destroyed at once; nothing else calls `destroy` on what a frame may hold. `tools/wgpu.test.mjs` grows the buffer
  between two passes; it needs Vulkan of SwiftShader where there is no card (`--use-vulkan=swiftshader`).
- **A mesh is held once: its bytes live in the buffer of the card and nowhere on the page.** The profile of build 665 found every
  mesh held twice since the second renderer came: the buffer of the card and a typed array of the same bytes on the mesh object
  (`_cpu`), kept so that either renderer could be given the bytes at any time: tens of megabytes of a phone's budget, and one more
  copy made at every upload. What the card holds is not kept on the page as well; whoever needs the bytes later takes them from
  the card. `Mesh`, `QMesh` and `GridMesh` (`20_gl.js`) upload to the first renderer always and keep nothing; a tile is joined
  by a copy on the card (`copyBufferSubData`); `read(off, len)` gives the bytes back from the card (`getBufferSubData`, it waits
  for the card: the saved view at a leave, the verifier, tests). The second renderer is given the bytes as they pass through
  upload (`Wgpu.took`), joins on its own card (`Wgpu.joined`, `copyBufferToBuffer`), and reads a mesh from the first card once
  only when the mesh was made before it came (`Wgpu.vbo`). A new kind of mesh, or a new reader of mesh bytes, follows the same
  three doors and adds no field that holds the bytes. A lost card gives zeros, so nothing is saved from it (`packViewSnap`).
  Test: `tools/meshonce.test.mjs` (the three kinds give back what they were given; no mesh of a walked world holds a typed
  array; both cards hold the same bytes after upload, patch and join with no read in between).
- **What is kept of a mesh is all of it.** The view of a world is kept at a leave and put back at the next entry (`packViewSnap`,
  `applyViewSnap`). It listed the parts of a far tile by hand, and when the ground of open country became a part of its own (the
  sloped grid, `QMesh.gm`) the list was not told: a world entered again had the crowns of its far land and no ground under them,
  sky instead of the land between the near ring and the horizon. It never mended, for a tile that is held is not asked for again.
  So nobody lists the parts of a mesh from outside: the mesh gives them itself (`QMesh.pack()`, everything `upload` takes, taken
  from the card), and a kept tile comes back through the one door every far tile is made by (`Land.lodTile`). A new part of a mesh
  is added to `upload` and `pack`, side by side in `20_gl.js`, and every keeper has it. Test: `tools/viewsnap.test.mjs` (a mesh of
  each kind made again of its pack is the same bytes; a view put back is the view that was kept; a world entered again on a new
  page has every part of every far tile).
- **A big model is made by a worker; the page only takes its buffers.** The profile of the flight (build 665) found the picture
  frozen for a second each time an airport came into sight: the first airliner was drawn (`bakeItem`) and meshed (`decodeItem`)
  inside a frame, 0.9 s, and each part of a windmill likewise. Ships had their own way round this; now it is one law. `Bake`
  (`60_lib.js`) asks a worker of the pool (`LodPool.bake`) for a model by kind and key; the worker draws and meshes it and moves
  the buffers back; the page makes the `ItemModel` of them. A kind is registered by the module that owns the description
  (`Bake.kinds.lib` for the catalog, `Bake.kinds.mill` for the parts of mills). Whoever puts a big thing into the world on its
  own clock asks first and comes again: `Lib.warm(it)` is true when the model can be had now (it is there, or no worker can
  make it) and false while a worker is at it; `Mill.ask(key)` the same for a part. Who must have the model this instant (a tap of the player, a vehicle from the net) still makes it on the page, and so
  does everyone when there is no worker. The build keeps every file of descriptions in the bundle of the workers
  (`build/build.mjs`). A new thing follows the same door: a kind, an ask, a wait. Test: `tools/bakeout.test.mjs` (a worker's model is the page's byte for byte; the first airliner costs the page a
  millisecond to ask and a few to take; a part of a mill comes by itself; with no worker the page makes it at once).
- **Nothing is built on the main thread.** The page draws, simulates and asks; whatever is made from the seed or from a
  description (the land and its far tiles, the plan of a town, a railway, an airport, the people of a town, a model, a mesh)
  is made by a worker and comes to the page as data. The law is about the kind of work, not about one maker: moving the
  builds out one after another as each shows up in a profile (the trains, the cars, the waters, the homes of the animals:
  builds 688 to 693) never ends, because every new system brings its own. So the makers are **found, not listed**, as the
  systems of the profiler are: a member whose name says that it makes (`PERF_MADE`: make, build, bake, plan, grow, gen, mesh,
  lay, site, cell, block, graph, …) on every module and on the prototypes of the generator and of the land, the makers of the
  generator named by a noun (`PERF_TERR`), and the per-frame entries that are builds in steps (`PERF_BUILT`: a build cut into
  steps still holds the thread the frame needs). What only looks like a maker is named too (`PERF_NOT`: the door to the
  workers, the upload of a tile a worker made, the page's own panels). `Perf.hook` watches them, `Perf.built` charges each with its own time (a call of
  `MADE_MS` or more; what a maker it called was charged with is not counted twice), tells a frame from the time beside the
  frames, and names the system whose clock was running and the stack of the first few. Nothing is written down where no worker
  lives: there the page is the only builder. Every `?perf` report carries the list (`made`, and its line says BUILDS ON THE
  PAGE). Measured when the law was written (build 693, the cloud machine, a new world, a drive and a flight of 20 s): 16 s of
  builds on the main thread, 6 s of them inside frames: where the settlements stand 3.3 s, the railways 3.9 s, the far tiles made on
  the page 1.1 s, the plans of towns in steps 0.6 s, the airports 0.4 s. That is a debt with names:
  `tools/pagebuild.known.json` lists the modules whose makers the page still runs, `tools/pagebuild.test.mjs` fails when a module outside the
  list builds on the page, and the list only shrinks (a module is cut from it when its work has gone to a worker). A pause of the machine
  inside a short call is charged like a build; a build comes again and a pause does not, so a module outside the list fails only when
  a second run on a new page sees it too. The way of
  a new builder is the one that exists: a fact of the seed (`Facts`), a model (`Bake`), a plan or a column of the pool
  (`LodPool`), and a reader that waits (`…Told`, `Bake.soft`, `Folk.whole`). The pattern is the one of a platform that
  forbids slow work on its interface thread by detecting it per thread with a penalty that begins as a log and ends as a
  refusal (Android StrictMode; the off-main-thread architecture of web.dev): the watch is the log, the refusal comes next.
  **The home lot is a column like any other:** the page made every column of the lot itself, because the workers were never
  told the blocks of the house (231 columns and 5.5 s of the main thread in the first minute of a world on the cloud machine,
  and through them the trees, the caves and the fields round an airport were worked out on the page). The lot goes to the
  workers with the land (`LodPool.hello`: its blocks as runs, a few percent of their size, and its palette; `Land.wlot`), a
  worker spreads them out while it makes columns of the lot and gives them back after `LOT_IDLE`, and `Land.genOk` asks a
  worker for a column of the lot as for any other. Who read the lot at the start and relied on the page having made it waits for
  it now: the pets of a new world are put down when every column of the lot and of the ring round it has come (`Land.lotIn`),
  where the first of their reads made a column in the frame (1 s on the cloud machine). Guards: `tools/lotwork.test.mjs` (block
  for block the page's own column), `tools/facts.test.mjs` (no freeze of the walk at the start).
  **The plan of a town comes from a worker whole.** It was the largest build left in a frame (a phone that drove into a town,
  build 694: 0.8 s of 12 in `Settle.step`, one step of 362 ms), and it stayed on the page because the page needs the plan as an
  object and a plan holds block ids, the places of colours in the palette of the land that planned, which differ between the
  page and every worker. So the worker plans in the page's ids: `Settle.step` of the page only asks (`Settle.ask`,
  `LodPool.plan`: the page's palette goes with the job), the worker makes the plan on a land that answers in those ids
  (`Settle.pageLand`, `Settle.wplan`) with its own plan of that town set aside and put back, and the page takes it
  (`Settle.pgot`). A colour the page has not met gets the next free id in the order the plan meets it; the page gives the same
  colours their ids in that order and checks each: if its palette grew meanwhile the plan is let go and asked again, and since
  every colour has its id by then, the second answer always fits (optimistic control: work without a lock, validate at the
  end, do it again on a conflict; Kung and Robinson 1981). What planning marks in the tables of the land (which ids are trees,
  which are made ground) is noted in order and done again on the page; what cannot cross (the land, the settlement, the
  function of the districts, lazy caches) is taken off and put back (`Urban.zoneFn`). The page still makes a plan itself only
  where nobody can wait (`Settle.plan`), where no worker lives, or after a worker failed or did not answer in `PLAN_WAIT`. An
  answer of a worker that cannot cross the thread border comes back as an error of its job, so no asker waits for ever
  (99_worker.js). Guards: `tools/planwork.test.mjs` (a page and a worker with palettes grown apart: the plan that came is, value
  for value and column for column, the plan the page makes; the worker's own plans are untouched; the palette that grew; the
  worker that failed), `tools/townwalk.test.mjs` (in the page: the plan of a city is whole long before the player is at its
  edge and no call of the page for it is longer than a wait).
  Guards: `tools/perf.test.mjs` (the watch and its sums on a made-up clock), `tools/pagebuild.test.mjs`.
- **No model is drawn in a frame that can wait for it; the size of its box does not say what it costs.** The profile of a drive
  (build 684) found the picture frozen for 440 ms when a train came into sight: its two models were drawn and meshed inside the
  frame (316 ms) and so was the look of every passenger (107 ms); a group of rare animals cost 86 ms the same way. None of them
  was "big": the line of the rule above was the box of the model (250³ cells), and measured over the whole catalog the cost of a
  drawing does not follow from the box (a crane truck of one million cells costs as much as a hall of fifteen, a cradle of ten
  thousand as much as a car). So there is no line: a worker can draw every model of the catalog and every look of a person
  (`Bake.kinds.lib`, `Bake.kinds.ppl`: one description for the page and for the worker), and `Lib.warm(it)` asks for any model
  that is not there. Who makes a thing on its own clock and comes again never draws: a catalog model is asked first
  (`Lib.warm`: the train, the lairs and visitors of `Fauna`, `Herd`, `Aqua`, `Legend`), and a thing whose parts are known only
  by making it (who sits in a train follows from its random stream) is made in a pass of `Bake.soft(fn, who)`: a look that is
  not there is asked of a worker and another look stands in, so one pass asks for all of them; what the pass made of stand-ins
  is dropped and the pass is not made again while the workers still draw. The pass puts nothing into the world: the maker does
  that with what `soft` gives back. The known way of engines: load off the main thread, put the thing in when it is ready
  (Unity's note on asynchronous loading, https://support.unity.com/hc/en-us/articles/207349003). **A thing nothing can stand in
  for ends the pass:** the seats of a car follow from its body, so no other body stands in for one that is not there. The body
  of a car put together from parts is a kind of its own (`Bake.kinds.car`, key `kind~number`); `Cars.it` asks a worker for it and
  ends the pass (`Bake.lack`), and so does `Town.make` for a catalog model. **A maker that comes again keeps its seed:** a second
  try with another seed asks for other bodies and other looks and never ends. The traffic of the roads has a seed for every
  car of its timetable (`Town.rdMake`: `Town.build(..., { seed, soft: 1 })`); the traffic that comes by itself keeps the seed of
  the car it lacked (`Town.carS`, `Bake.lacked`) and tries it again in a third of a second. Who cannot come again (a tap of the
  player, the car the player sits in) gets the car at once, drawn here. A saved car can wait: see "A game resumed starts with frames" below. A body a worker has just drawn is not swept away with the bodies nobody
  uses before its maker has come for it (`Cars.gc`). The flight over a motorway (build 688) met 430 ms of car bodies in one
  frame; with the rule the longest `Town.update` of that flight is 33 ms. Still drawn in a frame, by the same measure: parked
  cars (a lot is filled once, when it comes into sight), the crew of an airliner, the furniture of a house. Test:
  `tools/bakewait.test.mjs` (a worker draws all 1187 models and looks of people byte for byte as the page does; a train of 8 cars
  and 69 people comes with no piece of work over the bound, nobody aboard wears a stand-in; one pass asks for every look and
  leaves nothing in the world; with no worker the train is made at once; a car of the traffic comes when a worker has drawn
  its body, the same bytes as the page's, with its crew and no long pass, and who cannot come again gets it at once).
- **The exact voxels are read as regions, in one place: `Land.box` (`32_vox.js`).** Anton (2026-12-03) asked for the world to be
  kept as a hierarchical tree that pieces are easy to take out of. It is a shallow tree already (a hash of columns, 24 bricks of 16³
  cells in each, a brick of one block kept as a number), but whoever needed a region walked the bricks by hand: the light window was
  filled by 205 thousand copies of 16 cells, 8 to 12 ms of one frame at every move of the window. A region is asked of the land,
  `Land.box(dst, x0, y0, z0, nx, ny, nz)`, which goes brick by brick (air costs nothing, no object is made: 1 to 2.5 ms for the same
  window) and never makes land: a column that is not there reads as air and is counted. No module walks `col.ch` by itself, so the
  land may keep its bricks any way it likes; the levels, the summaries of nodes and the order of the work are in `docs/VOXTREE.md`.
  Tests: `tools/vox.test.mjs` (every cell of 300 random boxes against a cell-by-cell read, air above, below and where no column is,
  nothing written past the box; in the built game the light's window against the land's answers, no column made by the read, the
  time of a read); `split.bricks` in `tools/rules/ratchet.json` counts the hand walks of `col.ch` outside the land and only goes down.
- **A column of the tree is asked through the land's doors, the seed's column through one more.** After the regions came the
  single cells: the grass, the tilled field, the minimap, the sea's mask, the builders, the police, the crane and the save each read
  `col.ch[y >> 4]` and told a number from an array on the spot, and three of them kept a cache of generated columns of their own
  (three sizes, three lifetimes, none dropped when a layer of the world changed). The doors: `Land.cell / poke` (a cell of a column
  in hand), `Land.one` (the one block of a brick, or -1), `Land.topOf` (the highest cell that is not air, bricks of air passed in one
  step); `Land.base(cx, cz)` and `Land.baseAt(x, y, z)` (the column as the seed makes it, kept by the land, dropped when the column
  is made again), `Land.asBase / back` (a brick is as the seed makes it; it is so again and its edit mark goes), `Land.edits /
  brickIn` (the edited bricks of the world for a save and back, a packed column read without unpacking it). Their kernels are in
  `Vox` (`32_vox.js`): `at, put, uni, top, same`. A ratchet that looks for one spelling counts less than there is: `split.bricks`
  now sees who holds the bricks (`c.ch`, `col.ch`, `gen(…).ch`), which showed 28 places, not 21; 11 are left (the water, the crash,
  the blast) went next: a whole brick is read as it is kept through `Land.brick` (read only), made of one block by
  `Land.fillBrick` and folded back to a number by `Land.fold`; the count is 0 and stays there. Tests: `tools/vox.test.mjs` part `unit` (the kernels against a hand read over a
  made-up world, a brick spread out by a write, bricks compared in every pair of forms).
- **A read never spreads a packed column; only a write and its own mesh do.** The memory asked for had one big line nobody had
  taken apart: in a town, as a phone, the columns took 10.3 MB, and 4.2 MB of it were the bricks around the player kept spread out
  (16 bits a cell) "because they are read all the time", though no brick there held more than 16 kinds of block. Packing was a
  matter of distance: a column 136 cells away, untouched for ten seconds, was packed, and any read of it spread it again. Now a
  column is packed `COLD.age` frames after the last WRITE into it, wherever it is, and every read works on the packed words where
  they lie (`Cold.at` a cell, `Cold.into` a brick; the kernels of `32_vox.js` take the bricks of a column in either form, `c.ch ||
  c.z`): a cell, the top of a place, a region for the light, the side cells a neighbour's mesh needs. `Land.raw(c)` spreads a
  column for who writes (`arr`, `poke`, `fillBrick`, `fold`, `back`, `brickIn`) and for the mesher's own column. Measured in the
  same town: 10.3 → 5.4 MB, the read of the light window, a cell read and a mesh no slower. Outside the land nobody asks whether a
  column is packed, spreads one or skips it: the water left packed columns dry and the ice, the minimap and the sea's mask left
  them unread while packed meant far away (`split.packed` holds the count at 0). Tests: `tools/vox.test.mjs` part `unit` (a cell,
  a top, a brick compared and a region over a packed column against the same column spread out, for every size of palette),
  `tools/cold.test.mjs` (in the game, with the Rust store and with its JS twin: reads leave the columns packed, around the player
  too; a write spreads one column and it is packed again; a mesh beside packed neighbours has the same faces). A brick of cells
  is never compared with a number: the first version asked `brick < 0` to tell a packed one, which turns 4096 ids into a string for
  every brick of cells (the mesher 27 ms a frame in a tunnel, found by the A/B of the queue, not by my own bench, which ran the slow
  path in both of its states). The kind of a brick is asked by `typeof` first; the unit test hands the kernels arrays that refuse
  to become a primitive, and the test in the game meshes with such arrays.
- **What the card holds is not kept in memory beside it.** After the bricks were packed the largest part of the columns' memory
  was a copy: the records of every brick's faces (16 bytes a face), kept only so that one changed brick could have its group of
  2×2 columns uploaded again without meshing the others. The card has those records already. Now a brick's records live in memory
  from its meshing to the next build of its group; then `m.vo` and `m.vt` are dropped and the record says where on the card they
  lie (`m.g`, `m.oo`, `m.ot`). A later build puts the group's new buffer together on the card: fresh records are uploaded, the
  records of the unchanged bricks are copied from the old buffer to the new (`QMesh.join`, `copyBufferSubData` of WebGL 2), runs
  that lay side by side as one copy. No brick is meshed again for it and nothing is read back from the card; `Land.quads` and
  `QMesh.read` read the card for tests only. This is how the block games that draw sections from shared buffers do it (Sodium's
  region arenas keep each section as a segment of a card buffer and no copy in memory). A record whose group's mesh is no more
  is meshed again where it is met. Test: `tools/quads.test.mjs` (no record in memory once the land has settled; every brick
  read from the card is what its mesher makes; an edit and its undoing mesh the bricks they touch and join their groups, and the card
  still holds what the mesher makes).
- **What is made to be read is kept in the form its readers walk, not in the form it was built in.** The dense world of a lot along
  the street (a neighbour's house with its garden, a shop) is built by the house generator as one number per cell, with one more per
  cell for the furniture: 4.5 MB a lot on average, up to 7. Once furnished it is never changed again: the land copies its columns, a
  far tile takes its outline, the furniture moves into the world. Yet every thread kept the last six of them whole (the page and
  each worker of the pool), which an audit of memory by holder found to be the largest line outside the land itself. A lot is air
  four fifths, and both readers walk it upward by columns, so `Land.slotWorld` keeps `Runs` (`32_vox.js`: per column the pairs
  [end height, block], the air on top left out) and the furniture, and lets the dense world go: 0.41 MB a lot, eleven times less,
  the same in every thread. The rule for the next such thing: a builder may need a dense array to work in; who keeps the result
  asks who reads it and how, and keeps that. `tools/lots.test.mjs`: runs read as the dense box (random boxes, 16 real lots, 18.7
  million cells), the land keeps no dense array of a lot, its columns over the lots and the outline for the far tiles are the ones
  of the dense world (the hashes of the columns equal the ones before the change).
- **What moved is moved, and only what changed is made again: the light.** The window of light around the player (160 × 128 × 160
  cells) was made whole every time it moved by two chunks and every time anything in it changed: all its blocks read, all its
  light spread, 13 MB of texture sent to the card. It was the largest line of the frame on the move (9.4 ms a frame against a
  budget of 1; with this rule 6.7, and 39 MB/s to the card instead of 108: the slab still costs its cells, about 12 ms of
  kernel each at 150 km/h, so the line leaves the frame only when the kernel leaves the main thread, which the box form allows). Now the window keeps what it holds. A step along x or z moves the contents (`LightVol.shift`) and makes only
  the slab that came in; an edit says where it is (`Land.ltAt`, at the doors a change of the world goes through: `set`, a brick
  put back or brought by another player, the water, an item that gives light; the generator's own writes, `put` and `poke`, say
  nothing: they fill columns nobody has read yet, and the grass and the fields they keep rewriting are the same block to the
  light) and only its box with the reach of the light around it is made (`LIGHT_REACH`). The texture goes round in x and z (the cell of the
  world at X lies at X mod 160 whatever the origin, as the clipmaps of terrain address theirs), so a move sends only the slab and
  what it lit, read from the volume in place (`LightVol.put`). The whole window is made only when there is none, when it moved
  up or down or by more than half its width, or when somebody says the light changed without saying where (`ltDirty`).
  Two things make a box exact. What a box may not darken outside itself is the caller's choice of the box: an edit takes the
  reach around it, down to the floor; a slab takes nothing, since what lay outside the window gave no light and letting it in
  can only add. And the result of the whole window had to be the fixed point a box arrives at: the sky's light was seeded only
  beside roofs, so under water it never evened out with the air beside it, and a box made again came out brighter there than
  the same place made whole; the seeds now go up to the topmost cell of a column that dims the sky at all.
  The third is what stands in for a thing that is not there yet. A column the stream has not made counted as air: it lit its
  neighbours from the side, so when it came the light around it grew darker, and its coming cost its place with the whole reach
  around it; on a drive, where columns come all the time, that was the whole saving gone. A missing column now stands as a wall
  that gives no light and is shown as open sky (`LightVol.blank`, `sky`; `ring` never spreads what is only shown): whatever comes
  in its place can only add light, so its coming costs its own footprint and no reach, like a slab. The general form: **a
  stand-in for what is not known yet is chosen so that the truth can only move the result one way**; then the truth arriving is
  a cheap local step, never a correction of what was built on the guess. Tests: `tools/lightbox.test.mjs` (no browser: seven moves and
  fourteen edits over a world of slabs, glass, water, leaves, lamps and glowing plants, columns that come late, one beside another
  still shown as sky; never above the truth of a wider
  window, never below a fresh window, equal to the truth in the core, and the Rust kernel byte for byte the JS one),
  `tools/lightwin.test.mjs` (the same in the game, the texture read back layer by layer, the share of the texture a move and
  an edit send, the time of a move against the whole window, a column hidden from a slab and given back: one job, its own
  footprint sent).
  On an isolated page the kernel lives on its thread ("Threads for the kernels", `LightT`), and the window is moved and its boxes
  are lit there: one way to the thread, with a move and a box as its messages, not a second light beside it (a worker that kept
  a window of its own was built in this work, measured, and dropped when the thread over a shared memory landed first). A move
  is a message too, so the slab that came in waits a frame for it (`lv.slab`). A window that moved keeps, within the reach of
  the light from its faces, the light of what has just left it; a whole solve knows nothing outside, so the two are compared
  away from the faces, where the shaders fade the light out anyway (`tools/thread.test.mjs` part 3b: a move along each way and
  an edit on the thread, a box lit each time, the bytes of a whole solve by the page's kernel).
- **Where work moves (WebAssembly, the graphics card, a worker, or a better algorithm in place) is decided by a measured map, never by
  the name of a technique.** Anton (2026-12-03) asked for a profile of memory and CPU to see what to optimise and what to carry to
  WebAssembly and what to the card, with benches of the world generator and of the drawing. The map is `docs/PERF.md`, "Where the time
  and the memory go": each hot spot with its share, its thread and its verdict, and the pipeline holds the instruments that made it, so
  it can be made again on any build and any device: the CPU per system and per function (`tools/perf.mjs`, `PROF=1`), the draw calls
  and triangles per system (`by` in every report), the cost of each system's drawing on the device's own card (`?perf=gpu`,
  `Perf.gpu`), the memory by part (`mem` in every report), the generator per column, per far tile and per stage
  (`tools/genbench.mjs`, `tools/cpuprof.mjs`). The order of the remedies is the order of their reach: work that need not be done
  (asked again, made at a finer grain than it is shown) is removed first; work that blocks a frame leaves the frame (a worker, a
  fact asked ahead); a kernel of plain numbers over arrays goes to WebAssembly only when its share and the engine's gain are both
  measured (V8 gains 1.5–2.5×, Safari 1.05–1.3×: docs/WASM_SPIKE.md); work whose result only the shaders read goes to the card.
  Test: `tools/perf.test.mjs` (draws go to the innermost system and to the shadow pass apart; the bench finds the known costs of a
  made-up card; the memory of a report follows the game's count).
- **The main thread builds only the far tiles a worker cannot**: those the player has edited (`modT`) and those under lava
  (`Land.lodLocal`). Anything that follows from the seed, the street row with the neighbours' houses in their real shape included,
  is a worker's job, because the worker's tile is byte for byte the same. Test: `tools/gen.test.mjs workers` (street tiles at levels 0 and 1).
- **What was edited is seen edited from afar, at every far level and after every kind of edit.** Anton, 2026-12-02, on a phone
  budget saw the old garden and its trees drawn over a power-14 crater from some 200 cells away. A far tile comes from the seed, and over
  the columns somebody edited it takes the real blocks (`Land.modLay`). Three things let the old picture through, all rules now:
  (1) an edited column shows its real blocks and nothing the generator knows of the place: no box of a house, a tree or a town, no wood
  grown into the ground, in the faces and in the field of the ray-traced horizon alike (`Land.lodData`: a box is cut along the
  columns it crosses and drawn only over those nobody edited); on the levels that draw every tree in its own cubes a tree is drawn
  where the real blocks still have it (`Land.lodTrees`, `Land.modAt`), so one blown away is gone and one standing by the crater keeps
  its shape, and the leaves are not the ground there (a crown over an edited column was a green pillar down to the grass);
  (2) a tile of generated land only is never taken for a place that is built here: a worker's answer or a kept tile that arrives after
  the edit goes back to the list of this thread (`Land.lodPump`), and a tile of a plan made before the edit is not asked from a worker or
  from the tiles kept (`Land.lodFeed`). Every writer of blocks marks its column (`Land.set`, `Land.clear`, `Flood.wr`: `modMark`,
  `modEdit`), so this holds for the pickaxe, a blast, water, rubble and builders alike;
  (3) the rebuild of a far tile does not wait for the world to go quiet. It waited for a second and a half without any edit anywhere,
  and after a blast there is no such moment for a long time (rubble lands, water runs, crews repair), so the crater stayed the old
  garden from afar. Each tile waits for its own edits only (`MODQ.calm`), and never longer than `MODQ.max` after the first edit it does
  not show yet; one tile a frame, the one that has waited longest (`Land.modEdit`, `Land.modPump`). Generalized twice: a coarser
  picture of the world is a reading of the same blocks, never a second copy of the place that an edit has to remember to correct;
  and a wait for quiet always has an upper bound, because a living world is never quiet. Test:
  `tools/faredit.test.mjs` (as a phone: after a blast, a tree taken away cell by cell and a tower built, no far level draws anything
  above the real blocks of an edited column; a generated tile arriving late is not taken; a tile of an old plan is built here; from
  200 cells away every far tile over an edit is the tile the real blocks give or has waited no longer than the rule allows; a place
  edited every 200 ms is built again from afar while it changes).
- **A ratchet gates on absolute numbers, never on numbers relative to the build's own median**: a hitch is a frame over 50 ms
  (`slow/min`); spikes (three times the running median) only point at the system that jumped, because a faster build makes the same
  hitches count as more spikes. Test: `tools/perf.test.mjs` (faster frames with the same hitches pass).
- **A fresh part of the world is measured, and its time gates** (Anton, 2026-12-02: a long wait with nothing on screen while the world is computed, to be made tens of times faster): `?perf=cold` jumps 12 km away and counts the seconds until the tile under the camera, the 3×3 around it and everything
  has exact voxels, and the worker time it took; `ready s` gates in the ratchet. While the world fills in, a faster build shows more in the
  same seconds, so draws, triangles and uploads never gate in such a scenario (`fill`). Test: `tools/perf.test.mjs`.
- **Settlements are planned once for all threads.** A settlement cell (`Settle.cell`, a pure function of the seed and the cell) is the
  costliest thing a fresh region needs: the page keeps one store of them per world (`StShare`, 32_land.js), sends them to each worker
  with the land, forwards each fresh cell to the other workers and hands the cells around the player out in small jobs at the front of the
  workers' queues. No thread plans a cell another one has; a record is plain data (no pointers, no town plan). Test:
  `tools/gen.test.mjs workers` (a worker with shared cells makes the same columns colour for colour, and plans almost none itself).
- **A faster generator proves the same world**: an index or an incremental table in a generator (the tunnel index of `Under.lay`, the
  incremental summed-area table of `Settle.plan`) keeps the old code in a test that compares the output, plan for plan. Test:
  `tools/gen.test.mjs townfast`.
- **A worker's job is tested through the worker's own queue**, not only by calling `LodPool.serve`: a comment once swallowed the push
  to the queue and the page waited for far tiles forever while every serve-level test passed. Test: `tools/gen.test.mjs workers`
  (`W.post` / `W.pump` of tools/gen/load.mjs: every job answered, settlements first, columns by urgency, far tiles last).
- **A read never makes land, and the land itself sees to it.** `Land.col` used to make a missing column on the spot, on the thread
  that asked: 3 to 30 ms of a frame taken from the player by a lamp looking for a roof, a driver feeling for a wall, a walker asking for
  the floor ahead. Who reads changes from run to run (a list of fixed readers never ends), so the rule is a property of the land
  (`32_land.js`, block access), not of its readers:
  - **inside a frame** of the game (`Land.fr`, set by `frame()`) a read (`get`, `solid`, `occAt`, `raycast`) of a column that is not
    loaded finds nothing: air, no thing, the end of the ray. Every system sees a loaded column or nothing, and none can make one;
  - **the land itself makes columns**: its stream, mesher and light (`update`, `remesh`, `lightTick` are own scopes), every write
    of a block (`put`, `set`: what is put has to be kept) and whoever asks for the column itself (`col`, `own`); what a thing takes
    (`occPut`) is kept without the column (see below);
  - **the player's own body may**: its physics on foot (`Walk.hitTest`) and in a vehicle the player is in (`Drive.phys`) open an own
    scope (`w.sg`), so the player never falls through land that is late;
  - **outside a frame** (the game being set up, a tool, a generator test, the console) a read makes the column, as ever.

  A system that has to know that it sees nothing asks `w.has(x, z)` / `w.hasBox(...)` (or reads with `w.peek` / `w.firm`, which say so
  by their names). One that **keeps** what it reads (a walking grid, a plan) must ask first, or it keeps a picture of nothing
  (`Life.buildGrid` builds no grid of a lot that is not loaded). `Land.rmiss` counts the looks past the loaded land and `Perf` names
  who looked (`blind reads` in `?perf` and in a scenario's report): free, but worth knowing. `Land.fgen` counts the columns made
  inside a frame outside every own scope (a system calling `w.col` directly): the scenarios report it as `read gens`, the perf ratchet
  gates on it. Test: `tools/readgen.test.mjs` (the rule itself inside a frame and outside one, then the start and the scenarios). The door of a
  read is cheap for whoever reads cell by cell: `Land.look` answers with the column just read before it asks the map of columns
  (a key and a lookup a read were 12% of a frame in a town with traffic: bodies of vehicles feeling the ground); a read of air
  through `solid` went from 23 to 12 ns. Test: `tools/lookcol.test.mjs` (the map is asked at most twice in 12,000 reads of one
  column; the answers are those of a land without a last column).
- **The main thread never makes a column; per-system budgets hold at 60 fps** (`PERF_BUDGET`, `Land.gen` = 0). The nightly run of main
  (`perf-data` branch, `perf/index.html`) lists the systems over budget; the daily perf loop takes the worst one nobody owns, fixes its
  cause and merges only an objective win (docs/PERF.md). A system that looks at the land round an agent it did not load the land
  for (a car far ahead of the player: the mushrooms before its bumper, the roof over it) asks first whether the column is there
  (`Land.cols`, `Town.loaded`) and takes "nothing" for an answer: `Land.get` makes a missing column on the spot, 10 ms in the frame.
  Test: `tools/trample.test.mjs` PART=edge (a vehicle on the last loaded column: its tracks, its look ahead and its lamps make none).
- **A frame never asks the generator about land the page holds none of.** One read of the ground (`Terr.at`) in a region the page
  has no land of makes the roads and the town plans of that whole region for its answer: 0.2 to 0.45 s for one read. Anton, build 484,
  reported a frame of half a second inside `Ships.update`: once a second the page looked for the sea ports of 7 × 7 settlement cells
  around the player and tried their lanes over that landscape; and every new game began with a second in `Lift.update`, which looked
  for the chairlifts of the cells around twice a second. A function of the seed that looks far is split in two: its FACTS, read
  from the landscape, are plain data and a worker works them out; what the page builds from them is arithmetic (`Ships.build`, the
  chairs of a lift). One mechanism carries every such fact: `Facts` (32_land.js). A kind is registered once with its `make(T, gx, gz)`
  (the same function on both threads: `Ships.spec` for 'port', `Terr.liftOf` for 'lift'), `Facts.get(kind, gx, gz)` answers the
  fact, null for nothing there, or undefined while it is not known: it is asked of a worker (`LodPool.fact`, a few of a kind at a
  time), and until the answer comes there is nothing there rather than a frame that waits. **A read that looks far through a
  near one is still a far read:** a tree of the generator asks what an airfield lets grow under its approach (`Air.ceil`), and
  that asks for the fields and the docks of 25 regions (`Air.olNear`), each found with the roads and the railways of its land.
  A report from a phone (build 688, a flight) had one frame of 122 ms with `Nest.update` and `Rail.roads` in it; in that world on
  the cloud machine the nests, and after them the lairs of the animals, spent up to 1.4 s of one frame there, and the sight
  corridor of a tunnel made the road cell of the eye's place on the page at the start of the world (4.5 s). Three parts of one
  answer: the nest of a cell is a fact (`Terr.nest`, kind 'nest': `Nest.cell` gives undefined while it is on its way); the fields
  round a region are a fact (kind 'aol', `Air.olPlain` / `Air.olTake`) and `Land.readyAt`, the one question every reader of the
  generator on the page asks before it reads, counts them (`Air.olTold`), so the lairs, the water life and whoever comes next wait
  the same way; and a reader of every frame (`Cover.focus`) asks `readyAt` too and keeps the answer of the frame before. Guard:
  `tools/nestfact.test.mjs` (the nest of a cell is the same on two terrains; `Nest.cell` and `Cover.focus` read nothing of the
  generator while the answer is on its way; `Air.olTold` finds no field itself and `Air.ceil` is the same from the told fields;
  the file of the nests reads no trees). The same law one step further: the land of a point asks for the spring and the
  waterfall of its 900 × 900 square (`Terr.springAt`, `Terr.fallAt`), and finding them asks every candidate spot and every step of
  the brook where water stops (`Terr.wstop`), which grows the settlements of the square for the question. `readyAt` knew the cells
  of the point, not the square: a town drawn in a frame of a flight spent 0.8 s there (cloud machine), and a new game began with
  2.8 s in the first column the page made under the player (the freeze `tools/facts.test.mjs` caught for weeks without a name).
  The waters of a square with their traced streams are a fact (`Terr.waters`, kind 'water', put by `Terr.watersTake`);
  `Land.readyAt` and the column the page makes itself (`Land.tryCol`) ask `Terr.watersTold` first. Guard:
  `tools/waterfact.test.mjs`. **A reach nobody can bound is not asked for with a bigger box:** the homes of the animals
  (`Terr.lairs`) were listed in a frame by `Fauna.update` and `Bloom.update` after `readyAt` of a box round the eye. A home asks
  for the trees of its cell, a tree asks which caves open under it, and a cave or a karst system asks the land at its own place:
  measured, up to 790 m outside the box, where a settlement was grown for the question (frames of 412 and 887 ms on the cloud
  machine). The box that would cover it is wider than what the page keeps asked round the player, so the list itself is the
  fact: the homes of a block of cells (`Terr.lairBlock`, kind 'lairs', `Terr.lairsTold`), and the odd things of the land, whose
  place keeps off the homes and whose name by the walker is read every frame (`Odds.block`, kind 'odds', `Odds.told` before
  `Odds.label`). A home found by a worker also sees the mills a worker sees, where the page took a mill not told yet for no
  mill. Guard: `tools/lairfact.test.mjs`. **In the worker a fact waits for the
  land:** it is due after every column and far tile asked at the same moment (`Land.dueAll`), because the eyes wait for those and
  nobody waits to see a fact. Due in 2 s, the facts went ahead of every column more than 25 cells behind the player, and a device
  with one worker spent its first minutes in a world on the lanes of far ports (build 516, seen as a guest whose land stood still). The page takes the answer as its own (the kind's
  `take`: `Port.take`, `Terr.liftPut`, so its own generator never looks for it again), and what its generator knows already is the
  fact at once (`peek`). Without workers the page works out one fact a scan (`Facts.begin`). A new system that needs to know
  something of far cells registers a kind; it does not read the far ground in its update. **A fact that is drawn says when it is
  seen:** a kind may carry `due(L, gx, gz)`, and then its job is due by that and not after the land. The depth field of the sea is
  such a kind ('sea', 'sea4': blocks of 32 × 32 texels, `Sea.block`): `Sea.fill` sampled the ground texel by texel inside `Sea.tick`
  under a budget of 1 ms looked at every 64 reads, and on land the page held nothing of one tick took half a second (the first read
  planned a region). The page copies the blocks that came (`Sea.take`) and lets the fact go (`Facts.drop`: the field is the copy);
  a block within the rings of waves is due at once, nearest first, the rest after the land. A fact may be asked for another land
  than the game's (the start screen's: `Facts.get(kind, gx, gz, L)`, kept under that land's number). Guard: `tools/seafill.test.mjs`
  (no `Terr.at` inside `Sea.tick` from the first frame and after a jump of 30 km; every texel is the page's own answer).
  **What a read of the ground needs is there before the read:** the ground record of a settlement (`Vill` `s.vg`, `Weave` `s.wv`:
  where it stands and how the land is levelled for it, 30 to 350 ms to grow) was grown by the first `Terr.at` inside the place, in
  whatever frame that read fell (855 ms on a phone on the way into a village; a third of the freeze of a new cell of the road net). It is the kind 'grd' (`Settle.rec`, `Settle.put`): `Settle.warm`
  asks, every frame, for the settlements of the cells within `ST_REC` of the player's that have none, the nearest first, the cells
  beside the player due as the land there is. A record beside the player is in use (`Settle.trim` keeps it); one farther out is asked
  for once on the way and goes by its age. A record that did not come in time is grown by the read, as before, and counted
  (`Settle.late`): the number is the measure of what is left. Guard: `tools/grdfact.test.mjs`. The cell of the road net is the
  other half of the same read (`Roads.near` → `Roads.cell`: the lines of the roads, railways and footpaths of a cell of 320 m, their
  heights and junctions, 0.5 to 1.9 s where nothing of the net is known): the kind 'rdc'. A worker packs the cell (`Roads.pack`:
  plain data; the settlements go as their cells, the roads of other cells as their keys, functions and caches stay behind), the
  page takes it (`Roads.take`) and `Roads.warm` asks for the cells within `RD_WARM` of the player's. **A copy that came from a
  worker serves the one reader it was sent for:** the cell is what `Terr.at` lays the land by; the lines the navigator and the
  traffic ask for are still the page's own, so a road may be two objects on the page, and whoever compares the land's road with
  a vehicle's compares keys (`Roads.same`), never objects. One key is one object among the copies (`N.sh`: a road crosses many
  cells and comes with each). **And a list gives one object a road, whatever rectangle is asked:** a road through a cell
  the page made and a cell that came was the one object or the other by the cell the rectangle met first, and whoever hangs its
  state on the road (the lanes of the stream of cars, `r.tp`, and the far look of those lanes) held two roads: a car came alive
  on a lane whose far look knew nothing of it. `Roads.listAvail` gives the object it gave first from then on (`N.one`; test
  `tools/rdone.test.mjs`). **A road known only by its name is not a road yet:** a record that names a road of a cell which has
  not come holds a stand-in for it (`{ key, stub }`), filled in place when that cell comes. The lists leave stand-ins out
  (`Roads.listAvail`, `Rail.listAvail`); whoever reaches a road through another record (the two ways of a crossing, `j.A` and `j.B`)
  asks `Roads.whole` first and comes again: the barriers of a level crossing read the width of the road's class from a stand-in
  (the railway had come, the road had not), threw in every frame, and the guard rested all the trains for seconds at a time.
  Guard: `tools/gatestub.test.mjs` (no barriers and no throw for a stand-in, barriers when the road has come, no way of a crossing
  read above the net without the question). **What a road is travels with the road:** once every cell of a box is on the page `Roads.list`
  answers from the cells, so the navigator and the traffic do meet the copies. Whatever a reader needs of a road beyond its line
  (its two nodes in the graph of the navigator, `na` and `nb`) is therefore set where the road is made or follows from the road
  by one rule (`Roads.nodes`), never written from outside onto the one object the page happened to hold: a road with no
  settlement at its first end (the roads that run on from the home street) had its nodes written so, the copy of a worker had
  none, and a point set on the big map by the end of the home street threw in `Roads.snap` (the way of the player and of a taxi).
  Guard: `tools/rdends.test.mjs` (the world of that report; on every world such roads name their nodes on the page and on taken
  cells, and `Roads.snap` answers the same on both, for a car and for a walker). **And what a thread keeps on a road to work with
  it stays with that thread:** the other half of the same rule. The page hangs its working state on the roads it drives along (the
  lane paths of the traffic, `r.tp`, and on each the set of the stream cars made, the tables of the paces, the far cars); a pack
  says what a road is, the same whatever its thread has done with it since, so those names are listed (`RD_STAY`) and left
  behind, and nothing is carried as an empty shell of itself (a Set or a Map copied key by key is `{}`: `Roads.pack` leaves one
  out). The pack used to copy all of it. A page under a tight memory budget lets cells go (`Roads.fit`) and asks a worker for them
  again; the worker answered with the copy the page had shared, and the road came back with lane paths whose set of made cars was
  an empty object: the traffic of the roads threw at its first loop over it, again at every turn, and rested, on a phone riding
  out of a town. A new thing kept on a road by one thread gets its name into `RD_STAY` in the same change. Guard:
  `tools/rdcache.test.mjs` (the world of that report and others: no lane path in a pack, no Set or Map as `{}`, the pack of a
  cell names the same things before and after the traffic used its roads, and after the round page → worker → page the traffic
  runs and every lane has a real set). A cell that did not come is made by the read and
  counted (`Roads.late`). Guard:
  `tools/rdcell.test.mjs` (285,000 points of the land and 14 columns on roads, bridges and railways read from cells that came are
  the worker's; the page makes no line and no profile for them). **A column the page makes waits for the cell it reads:** which
  cells a column will read is not known before it is made (its own, and far ones: the lair of a rare beast, a road from the next
  town; one column of the test reads eight), so it is tried: while a land makes a column of its own in its queue (`Land.tryCol`,
  `Roads.hold`) a read of a road cell that is not there gives the try up, nothing of the column is kept (the generator is a function
  of the seed), the cell is asked of a worker as due at once and the job steps aside until it has come; the wait has a bound
  (`HERE_WAIT.max`) and there is none without workers. It is the way React's Suspense reads data that is not there yet (the read
  throws, the work is tried again when the data has come). Guard: `tools/trycol.test.mjs`. **And the facts are of a land, not of
  the game:** the kinds 'grd' and 'rdc' are asked and taken in for every land that uses the pool (`Facts.took`, `LodPool.land`), so
  the land of the start-screen preview gets them as the world of the game does. The wild herds were the third system
  found doing it (a game resumed in a city: the first `Herd.update` 0.43 to 0.85 s; by the profile 2 cells of 20 cost 200 ms each,
  all of it in the first `Terr.at` near a far road, which made the roads and the villages of that region on the page): the herd of
  a cell is the kind 'herd' (`Herd.spec`, the record without the model, which only the page has; `Herd.cell` waits for it). A fact
  asks the generator alone, never what one thread has made and another has not: the grounds of a herd keep off a settlement by
  its disc and off a way by the generator's flags (`Ground.drive` with a generator), not by a plan the asking thread may hold. Tests:
  `tools/herdstart.test.mjs` (a game resumed in a city: no `Herd.update` over 20 ms, it was 74 on the reference gauge; the page
  works out no cell of herds; the cells round the player are all known), `tools/herd.test.mjs herd` (a generator without models
  gives the page's herd, a cell is not known before its answer, the page's generator is not asked), `tools/shipplan.test.mjs` (on a
  walk over far port cells the longest `Ships.update` is under 60 ms, it was 690; the page finds no port and tries no lane in it; a
  worker's answer is the page's own, field for field; the same voyages without workers), `tools/facts.test.mjs` (a new game in a
  snowy mountain world: no `Walk.update` of the start as long as a freeze, it was 0.75 to 2 s; `Lift.update` looks for no lift
  itself; beside a lift the answers come, each the page's own, and the chairs go round; a cell a scan without workers; the earliest fact handed to a worker is due after the latest column
  and far tile).
- **A body put into a world waits for its ground, and a frame of the start does one thing.** The first frame of a game used to do
  everything at once: the body made the columns it touches, the look ahead made more, every system asked for the ground of the place,
  the things of the saved game were put all together, and whoever asked first paid for the plans of the region. Anton, build 485,
  reported 2.2 s in the first `Walk.update` after an update in place. `Walk.arriving` holds the body (no fall, no walk, no look
  ahead, no system of the world) while the frames draw on, and each frame of the wait does one thing: nothing (the land's own start),
  the page's plans of the place, the plans of the home town, then a few ms of the columns around the body, the nearest first (a
  worker that has just started plans its region first and brings its first column seconds later, so the body's own ground is the
  body's to make; what the workers bring meanwhile is taken). Work that comes as a batch (the things of a saved game) is done within
  a few milliseconds of each frame (`Walk.things`). The wait ends with the ground under the body and the things beside it in place,
  at once high in the air, after `ARRIVE_S` in any case. Whatever a new system needs at the start, it takes its turn in a frame of
  its own or within a budget; it does not add itself to the first frame. Test: `tools/arrive.test.mjs` (a new game, and a game
  saved far from home and resumed, on the ground and in the air: the longest `Walk.update` is under the 700 ms of a freeze, it was
  1850; all the calls make the nine columns around the body at most, the first made 50; the player is where they were, on the
  ground they stood on). The land asks for its workers before its first column (`Land.update`), or the first frame makes the
  nearest columns on the page.
- **What a thing takes of the land is kept without the land.** The cells a thing occupies are the land's own record, not a part of
  a column's blocks: for a column that is not loaded they are kept aside (`Land.occOf`, `occs`) and handed to the column when it
  comes, from this thread or from a worker. So putting a thing where no land is loaded, or taking one away from there, makes no
  land: the furniture of a saved game used to make the 50 columns of the house in one frame of a game resumed far from home (0.7 s),
  and a thing taken away from a column that had been dropped left its cells taken for good. Test: `tools/arrive.test.mjs` (a thing
  put 3000 cells from the loaded land makes no column; every cell of it is taken when the land comes; none of a thing that was
  taken away before, and none once it is taken away after).
- **A pair is culled before it is measured.** Whoever asks a question of every other body (a driver about every vehicle of the
  street, a body about every body it may touch) first throws out the pairs that cannot meet, with a test that costs a few compares
  and can never change an answer: the work of the asker that is the same for every pair is done once (its line walked once, with
  the box around it), a body outside that box is answered at once, and the exact check of two bodies is asked only where the
  circles round them meet (the broad and the narrow phase of collision detection). The exact check itself makes nothing: no array,
  no object, no closure. `Town.avHit` (`74_town_round.js`) measured every vehicle within 80 cells 35 times along the line with
  `Drive.rects` (`78_drive.js`), which made two arrays a call: 1.9 to 3.8% of the main thread in a town and 60 to 190 MB of
  garbage in 15 s. The law is one for every kind of vehicle, of any number of units.
  Test: `tools/avhit.test.mjs` (48 thousand pairs of bodies of five kinds on straight and bent lines answer as the check with no
  cull does; the line of one look is walked once; vehicles beside the line cost no exact check; nothing is made).

### Work in a frame does not grow with what the world has kept

Rules found by the reports of one phone (10 frames a second in a world played for weeks, 39 to 51 in a fresh one).

- **Upkeep follows changes, not contents.** A system that looks after everything the player ever changed keeps what is still to be done and
  lets the rest lie: its cost at rest is nothing, however old the world is. Measure a system in an old world too, not only in the one of the
  scenarios. (`Relax`, "Procedural Relaxation and Save Delta Pruning"; `tools/relax.test.mjs`.)
- **A slice is measured by what it costs.** Work spread over frames checks its clock between slices, so a slice must be small by its
  work, never by a count of things that cost differently: 256 poses of a manoeuvre search were 1 ms in the open and 10 to 60 ms among walls,
  in a frame that had given the driver 3 (`PILOT_MS`). A slice of `Plan.gen` is `PLAN_SLICE` bodies set against the room (`tools/plancost.test.mjs`).
- **Every system in a frame has a clock of its own.** A system missing from `G` is charged to its caller, and the report points at the wrong
  place (`tools/perf.test.mjs`). A system that is dear as a whole has clocks inside it (`PERF_TOWN`: the parts of the traffic).
- **All who think share one purse a frame.** A budget given to each of many is no budget: four drivers who turned round at once took four times
  the milliseconds of one. `Town.update` fills one purse (`PILOT_MS`), whoever works something out spends from it (`Pilot.spend`), and who finds
  it empty comes again in the next frame, so the first is through soonest (`tools/inframe.test.mjs`).
- **What is seen by nobody is not made.** Before a chunk is copied for the mesher the land asks whether anything of it can be seen
  (`Land.buried`: every cell and every neighbour of a cell outside stops the light). Four of ten chunks of new land lie in the rock; each was a
  copy of 9396 cells, a trip to a worker and an empty answer (`tools/buried.test.mjs`). One pass over the copy, in the order of the memory, and
  questions only to the cells they concern (`Blade.strip`, `tools/blade.test.mjs` part 7).
- **Ask for what is needed, no more, and before it is needed.** The net of the streets asked where the roads come in and was given their heights
  with it, half a second a town: `Edge.ends` says where, `Edge.gates` with the heights. A driver has the town at the end of his road made ready
  over the last `RD_TOLD` cells (`Town.rdTold`), in the purse. The level of a way is kept with the path every fourth point, not worked out for
  each wheel (`Town.hAt`).
- **Who only looks makes nothing.** A map that drew land nobody has made yet made the roads of it, in the frame, for a second and more, to know
  the colour of one field. A look sets `Terr.blind`, and what is not told yet has no field until it is (`Field.told`).
- **A game resumed starts with frames: what a place needs on the first look comes as it comes at any other time.** The first second in a town
  asked for everything at once, and the town froze for 110 to 290 ms several times over. Each of these has its own way now. The saved vehicles
  (`Town.back`): their models are asked of the workers together, while the body still waits for its ground (`Town.ask`), and a rig comes back whole
  when its models are there, `BACK_MS` a frame; until then its rows stay in `Town.pend`, which is saved as it is, and nobody new takes its place
  (`Town.hold`). Standing cars of stalls, kerbs and car parks (`Town.still`) and the cars of residents (`Folk.carBody`) are makers that come again:
  a stall whose car was not there is not ticked off (`Town.owed`). The lanes of the roads are laid `RD_LAY` ms a frame before the traffic is placed
  on them (`Town.rdReady`), so the traffic is the same. What a worker works out for its own land anyway comes with the plan of the town (the
  grounds of games and of the circus, `Settle.wplan`). A driver near the end of his road waits for the net of the streets while there is road left
  (`RD_LATE`). The post boxes are looked for a row at a time (`Post.pitchG`). The sliced way and the way at once are one code and give one
  world. (`tools/townstart.test.mjs`, `tools/revive.test.mjs` 2c, `tools/inframe.test.mjs` 5, `tools/planwork.test.mjs`.)

### One queue builds the world

The work that builds the world (columns of exact voxels, far tiles, chunk meshes, and after them the light window, the plans of a
region and of a town) is asked as **jobs** of one kind of queue, `JobQ` (`src/game/29_jobs.js`): a thread has one, the page per land
(`Land.jq`) and every worker for what the page hands it (`99_main.js`). The rule came from a remark that the building of the world
needs a queue with priorities and cancelling; measured on a drive at 216 km/h it read like this: 5000 chunks waited to be meshed in the
order they got dirty, so the ones meshed were behind the car; the mesher, the test of a waiting column and the furniture of a lot made
330 columns inside frames "because they were needed right now"; and a worker made everything it had been handed, also for a place the
player had left. Each of those was a list of its own with its own order and no way to take a thing back.

- **A job is named by what it makes, not by who asks**: `Jobs.key(kind, level, x, z)`, the region `x, z` at level `L` (0 the column, k
  the far level k - 1), the address the tree of the world uses too (`docs/VOXTREE.md`). Asked twice it is one job (single flight).
- **The order is by deadline, on one clock** (earliest deadline first, equals in the order asked). A deadline is absolute: the moment
  the result is needed (a column: when the player can be there, `Land.due`). So nothing starves and no ageing rule is needed: a job
  nobody pushes comes to the front as time passes. A deadline **moves with its reason** (`aim`): when the plan of wanted tiles is made
  anew, the jobs that wait, here and out at the workers (`LodPool.aim`, message `p`), get the deadline that is true now.
- **Work nobody wants is cancelled** (`cut`): an asker holds a ticket (`JOB_WHO`), and a job leaves the queue when the last ticket is
  given back and it has not begun. A column of a tile no longer kept, a far tile outside the new plan, the chunks of a column that was
  unloaded: cancelled on the page and at the worker (`LodPool.cut`, message `x`; the worker answers with the numbers it dropped and
  the hands are free at once). Work that has begun is never interrupted (a job is small: a column, a tile, a chunk); its answer is
  judged on arrival as before (`gotGen`, `lodPump`).
- **The frame has one budget for the land's own work**, spent in the order of the deadlines (`JobQ.run`): at least one job a frame, and
  a job that waits for another (a mesh whose neighbour is not there) asks for it, steps aside and comes back.
- **The budget is for work that can wait.** A job that is due now (within `LODW.due`: the land the player is about to stand on) may
  take the frame a bounded time over the budget (`JOB_OVER` budgets, `JobQ.run` `over` / `soon`); a job due later never does. And a
  backlog never keeps urgent work from being asked: with many chunks waiting to be meshed the plan adds nothing that is due late
  (`LODW.late`), and still asks for every column due sooner. Measured on one worker at 216 km/h (the gate of CI): without these two
  the tile under the player was not ready in 20 to 28% of the frames (9 to 21% before the queue), with them in 4 to 13%.
- **While no exact voxels are wanted** (`Land.noGen`: high over the land, the big map far out) the jobs that would make a column wait.
- **Nothing in the frame makes a column on the side.** A column a worker may make goes to a worker: one the player is about
  to stand on takes an urgent hand (`GENW.urg`), and when every hand is taken and the column is near (`GENW.near`) the page is a
  hand too, as a job `here` of the land's queue within its budget, never on the spot. A column only the page may make (the lots, a column under lava or fire, every column
  on a device without workers) is a job `here` of the land's queue. The mesher makes no column (`Land.jmake`). What still makes a
  column at once is what must: a write, and the player's own body (`Land.col` in an own scope, "a read never makes land" above).
- **A job longer than a frame is made in steps, and nobody sees it half made.** The plan of a settlement took the page 0.1 to 0.8 s
  in one piece, in the frame of whoever asked first on the way into a town. It is a job `town` of the land's queue now, written as
  one generator (`Settle.planG`) that gives the frame back between its stages and, inside the long ones, every few rows, buildings
  or lots: the longest step of 20 settlements was 13 to 31 ms from run to run, where the largest plan took 350 to 548 ms in one
  piece. **A step is a share of a frame, not a frame:** a phone that spends 2.4 ms on a frame of a flight showed `Settle.step`
  at 16 to 30 ms (build 688), every one a frame late. So the bound of a step is a ratchet that only goes down: the stages over
  it are cut where their work is (the reach of the street lines and the walks over the value grid of a city, `Epoch.syntaxG` /
  `travelG`; the two distance fields of the meeting of trees and walls, `Meet.fieldG`; the flood and the dwellings behind the
  doors; the tries for a ground of a public building), and a list made anew at every cell of a pass is no list (30 ms of one
  step were its garbage). The longest step is 11 to 13 ms now; what is left is one piece of one thing (the graph of the car net
  of a city, one building, one dwelling laid out). **Who needs a job made in steps waits for it, and does not finish it:** the
  first build of a town's people (`Folk.warm`: the census, the walkers' net, the stalls of the day) is finished at once by
  whoever asks for a part of it early, and the feast and the games by the player asked in the frame the plan came (`Fest.site`
  → `Folk.nav`: 192 ms of one `Fest.tick` by a village on the cloud machine; `Fest.tick` 65 ms and `Sport.tick` 50 ms in one
  frame of a drive on a phone). A system of the frame asks `Folk.whole(P, s)` and does nothing until it says yes; while the
  build is under way the frame gives it one share, whoever asks first (`tools/folkwhole.test.mjs`). The same code run to
  its end at once is the plan a worker,
  a test or a far tile makes, so stepped and whole are the same bytes by construction (`Settle.step`, `runG`). Three things
  hold it together. *The half-made plan is hidden*: between steps `s.plan` is empty and the plan lies in the job (`s.pj.P`), so
  every reader sees no plan or a whole one. *A thing cut half way is not the thing*: a failure inside a step ends the generator for
  good (the try of a column that gave up for a road cell among them, `Roads.WAIT` in `Land.tryCol`), so what it had made is
  dropped with it and the next ask begins the plan anew; left as `s.plan`, the half of a plan was read as the whole of it, and a
  village came without the trees and bushes of its land and without the walls before its houses
  (`tools/trycol.test.mjs`, rule 6). *The registers a generator works with are its own between steps* (`T.q`, the water
  level of `Terr.at`): a step puts them back before it yields and takes them again after. *One plan is under way at a time*: a
  step for another settlement spends its time on the one begun. The land asks for the plan ahead of the player (`Land.townAhead`,
  `Land.townOff`: the settlements whose disc the player can come near soon, with a deadline from `Land.due`), a plan not begun is
  dropped when the player is far away again, a plan begun is brought to its end. *Work asked for ahead is the work somebody is
  about to ask for*: a plan is made ahead for a player who arrives, never for one who passes. At rest it is asked all round
  (`TOWN_NEAR`, `TOWN_AHEAD`); on the move along the way of the next seconds (`TOWN_LEAD`) and less to the sides the faster
  the player goes, nothing to the sides from the speed of a car on a road (`TOWN_FAST`), and from twice that speed nothing
  ahead at all: a player who flies past asks nothing of a town, and the systems of the frame ask for what they come to
  (`Settle.soon`). Asked all round with a radius that grew with the speed, a flight at 100 m/s had the page make the plan of
  every settlement within a kilometre: 38 plans, 17 s of work, in the flight and the drive of the performance check where the
  systems of the frame ask for 3, and a frame of the flight went from 10.5 to 28.8 ms of work. `tools/townplan.test.mjs` (ahead: at the speed of a car
  every place the line of a way passes within the reach of the frame systems is asked for two seconds before and none that
  the line leaves far to a side; at 60 and 100 m/s nothing is asked ahead). **Inside a frame
  nobody makes a plan**: a system of the frame asks `Settle.soon`, which gives the plan or asks for it as due now and gives none,
  and the system waits a frame like for a column that is not there (`Town.lots`, `Town.net`, `Folk.update`, the fair, the sports,
  the art, the coaster, the farmers, the big map, the furniture of the houses round the player: `Dwell.look`). A plan that is due gets a few ms of the frame at least (`TOWN_RUSH`): a frame
  a little longer, not a town that is not there. *The player's own body* makes the ground it touches, and ground inside a
  settlement needs the plan: a body that outran the queue waits for that ground as a body put into a world does
  (`Walk.unplanned`, `Walk.arriving`: the plan a few ms a frame, then the columns), it does not make the plan in its frame.
  *A wait is counted in seconds, not in frames*: the waiting plan gets `ARRIVE_MS` of a frame at 60 frames a second and a quarter of
  a slower frame, at most `ARRIVE_SLOW` ms (`Walk.arrMs`), or a device of 2 frames a second would wait a minute for half a second of work. A
  column of the land's own queue and a far tile built on the page wait for the plan they need in the same way (`Settle.owed`,
  `Settle.farOwed`: asked for as due, the column or the tile stays wanted). Who
  still must have a plan at once inside a frame (a route of the navigator, the yard of a repair crew, the police station of a
  call: asked on an event, and the same on every device of a shared world) gets it and is counted (`Settle.late`, `Settle.spy`).
- **A new kind of world-building work joins this queue**; it does not get a list, a timer or a budget of its own. In the order planned:
  the taking in of far tiles and the tiles built here (`lodPump`, `lloc`, `modPump`), the light window (after its move to slabs,
  `docs/VOXTREE.md` step 4), the facts of the seed and the settlements of a region (`Facts`, `StShare`: jobs of level R), the blast
  job (`Boom.work`). Until then those keep their own budgets inside `Land.update`.

- **The order of the world's making follows the eye** (`LOOK`, `Land.gaze`, `Land.seen`). The drawer of a land tells it the camera
  it is drawn by (the walk; the card of the start screen, whose camera circles the lot from outside), and a box of land, as tall as
  the world, is seen when it is inside that camera's planes (`Camera.boxVisible`, on the bent world too). A far tile outside the
  picture takes its place in the plan as if it were `LOOK.out` times farther and is due `LOOK.turn` later at a worker; a column in
  the picture is due first, then the side the camera faces, then what is behind it; the 3×3 under the player and the tiles that
  touch the player's own are due all round. When the view has turned by `LOOK.deg` or the eye has moved by `LOOK.eye` the plan is
  made anew (at most every `LOOK.every` s; a plan is 0.2 ms) and every tile out at a worker gets the deadline that is true now
  (`Land.lodAim`), so what came into the picture is made first and what left it waits: paused, not lost, since a deadline is
  absolute and comes to the front by itself. The view decides the order alone: the tiles and columns wanted are the same set
  whichever way the camera looks. A land nobody has shown a camera (a tool, a worker, the big map looking straight down) orders by
  the facing it is given, as before. Guard: `tools/look.test.mjs`.
- **The world of the start-screen preview is made the way the world of the game is**: the same `Land`, the same workers
  (`LodPool.use`: every endless land), the same queue and facts. Up to build 609 it was kept on the page, so everything the
  generator learned to do landed in the frames of the start screen (one world, a town by a lake and the sea, without drawing:
  6.1 s of the page at build 357, 10 s at build 609, frames of up to 1.4 s). The page keeps the columns only it may make (the row
  of lots), and those wait for the road cells they read. The worlds of the cards are not kept in the far tile cache (leafing
  through seeds would push the player's own world out of it). Guard: `tools/preview.test.mjs` (the page makes no road cell after
  the land is constructed; its share of a preview and its longest step are bounded).

On: the worker's queue (columns, far tiles, settlements, facts, far roads, farmers), the columns and far tiles out at the workers
(cancel, new deadlines, urgent hands), chunk meshes, the page's own columns and the plans of settlements. Tests: `tools/jobs.test.mjs` (the queue against a model
over 20000 random steps; the budget and no starving; cancel and new deadlines through a worker's real messages; the hands of the page;
on a land: nearest first, no column made by the mesher, an edit before every loading column, nothing of the old place made after a
jump), `tools/gen.test.mjs workers` (the order of a worker's queue). The scenarios report what was cancelled and what was made late
(`?perf`, the queue line). `tools/townplan.test.mjs`: 20 settlements of 3 worlds planned whole, planned step by step with reads
of the land between the steps (which leave the registers disturbed), and asked for whole in the middle of the steps give one digest; between steps no reader sees
a plan; no step is longer than 20 ms on the gauge (40 until the stages named above were cut); a walk into a town on a land asks for its plan before the edge of the town and no
system of the frame makes one. `tools/townwalk.test.mjs` asks the page itself, every system running: a new game beside a
settlement, a flight to a city at the speed of a car with a tenth of a second of the way every frame (the fewest frames the plan
gets) through a village on the way, and a jump into a settlement nobody planned: no plan is brought to its end inside a frame, and
the city's plan is whole before its edge.

Built on: the task queue of React's scheduler (a min-heap by expiration time, a slice of the frame, expiration as the guard against
starving); earliest deadline first (Liu and Layland, 1973); the chunk tickets of Minecraft and PaperMC's chunk system (a priority that
follows the player, a pending chunk cancelled when its last request leaves before it began, running work never interrupted); the
browser's Prioritized Task Scheduling (`TaskController.setPriority`, abort by the asker); the main-thread time budget of Godot Voxel
Tools. The plan in steps: long tasks broken up by yielding to the main thread (web.dev, "Optimize long tasks"), a
generator as the one body of work that is run in slices or drained ("Using generators to split work", C. Bell, 2022).
The view rule follows the request priority of CesiumJS 3D Tiles (a tile's priority made of its distance from the camera
and its distance from the centre of the screen, requests for tiles no longer in view cancelled: "Faster 3D Tiles", Cesium, 2019).

### Threads for the kernels: the page is isolated

WASM threads and `SharedArrayBuffer` exist only on a cross-origin isolated page, which needs two response headers (COOP
`same-origin`, COEP `require-corp`). GitHub Pages sends no headers of ours, but the page is served by our own service worker, and a
worker may add them to its answer (the way of coi-serviceworker). The trial behind `?coi=1` passed on the devices a test cannot
reach (iPhone Safari, multiplayer through MQTT and WebRTC, voice), so:

- **Every page the service worker serves is isolated** (`sw.js`, `iso`). `?coi=0` gives the page as the server sends it: the way
  back when a device or a resource fails on an isolated page, and the first thing to try when something of another origin stops
  loading.
- **Isolation is a gift, never a need.** The very first visit comes from the server before the worker holds the page, and is not
  isolated (no reload is forced). So a kernel that wants threads keeps its single-threaded form, asks `self.crossOriginIsolated`
  at run time, and gives the same bytes either way: the world is a function of the seed, not of the number of threads.
- **A thing of another origin is tried on an isolated page before it lands.** `require-corp` blocks every resource of another
  origin that does not allow itself to be embedded (fetches with CORS, WebSockets and WebRTC are not touched).
- **A kernel on a thread shares its memory with the page; nothing is copied.** The first one is the light volume (`LightT` in
  `src/game/35_light.js`): the same module, with only its memory declared shared, lives in a worker; the page writes the window's
  blocks into that memory and reads the light from it, and the spreading (36 to 170 ms of a relight, which the frames used to
  pay in portions) takes no time of a frame. While the thread works the volume is the thread's: the page asks
  `LightVol.ready()` before it touches it. A thread that fails, a browser that refuses, a page that is not isolated: the kernel
  of the page takes the volume over and the light is made again. `tools/thread.test.mjs` holds all of it, and that the thread
  gives the bytes the page's kernel gives.
- **What a kernel can make from its own memory, the kernel makes; the page hands over only what the page alone knows.** The page
  knows which columns of the window the land has not made yet; turning that into cells is the kernel's work. The rectangles of the
  missing columns go to the thread with the job (`LightT.go`), the kernel stands them as walls before it spreads (`blank`) and shows
  them as open sky before it says it is through (`sky`), so a frame fills no cell of the volume: it copies the blocks of the columns
  that are there and gives the changed box to the texture. With the kernel on the page the same two functions run in its memory;
  the JS fallback keeps its loops, and `LightVol.pg` counts the cells the page went over (0 with a kernel). Measured on a ride
  (cloud, 4 cores, the page isolated, 60 to 84% of the wanted columns missing): the light cost a frame 14.8 ms, of which the two
  loops over missing columns were about half, and 7.2 ms after. Test: `tools/thread.test.mjs` (columns taken away and given back:
  walls exactly where the land says a column is missing, open sky in them, the bytes of the page's kernel, no cell filled by the
  page), `tools/lightbox.test.mjs` (the kernel and the JS give the same bytes with columns missing).
- **What the test shows** (`tools/coi.test.mjs`, headless Chrome against a server that sends no such headers): the first visit is
  plain and the game runs; every later visit is isolated, from the kept copy and with the server gone; the game and its world
  workers run there; a worker writes into a shared WASM memory and the page reads it; `?coi=0` is plain.

### What crosses between threads

A measured rule (build 569, a ride of 12 s on the cloud's 4 cores; `tools/prof.mjs`, `tools/profup.mjs`).

- **A buffer changes hands, it is never copied**: whatever is sent to a worker or back names its buffers in the transfer list.
- **Pieces cross in packs.** A message has a price of its own whatever it carries: 8,300 chunks went to the mesher worker as a
  message each (690 a second, 55 µs each, 3.9% of the page's time, with every buffer already handed over). The chunks of one
  pass of the mesher now leave as one message (`MeshW.send` / `flush`, `MESHW_PACK`), and their meshes come back as one:
  25 chunks a message, 461 → 119 ms per 12 s.
- **A pack only helps where the pieces are there together.** Columns and far tiles are asked of a worker one at a time, as a hand
  comes free: packed, they went out as packs of one that cost more than the plain message (flight: 956 messages 30 ms → 892
  packs 74 ms). They stay plain messages. Measure the count per message before packing anything else.
- **The thread that made a thing stores it.** A write into IndexedDB copies its value on the calling thread: the page wrote
  every far tile a worker had built (1.1–1.8% of a ride and a flight). The page decides and counts (`FarCache.want`, `note`),
  the worker that built the tile writes it before its buffers leave with the answer (`FarCache.wput`).
- **Who is asked has a time to answer.** A read of the store may get neither a value nor an error: WebKit ends the process that
  holds the database behind a page in the background or when memory is short (WebKit bugs 197050, 273827, 277615). The tiles asked
  for stayed "on their way" for the whole visit, and 48 of them stopped the far land altogether, the workers idle beside it. A thing
  that can be made anew is waited for only so long: after `FarCache.wait` steps the read is given up (`FarCache.silent`), its tile
  goes to a worker, the next read goes over a new connection, a store silent twice is left alone for the visit, and an answer that
  comes late changes nothing. The wait is counted in steps the page has lived through, so a page that stood in the background does
  not blame the store. Test: `tools/farsilent.test.mjs`.
- **Tests**: `tools/farkeep.test.mjs` (chunks per message, no buffer copied, no tile written by the page, the store holds what
  the page counted, a world opened again reads its tiles); `tools/meshw.test.mjs` (the same meshes byte for byte).

## World generator

Anton, 2026-12-02: a new hierarchical deterministic generator that parallelises easily and is fast and good on weak devices.
Design and migration: `docs/WORLDGEN.md`.

- **A level reads only levels above it, inside a declared padding.** A coarse decision (where a town stands, where a road goes) never
  samples a finer field than its own level (`Terr.nat` is the finest one). Breaking it made the first column of a fresh area depend on
  400 to 570 settlement cells (1.1 to 2 s, build 423). A new generator layer is an `Lv.def` (`src/game/30_lv.js`) with its level and
  its reads; `Lv.audit` records every read outside them. Tests: `tools/lv.test.mjs` (the audit catches reads outside the padding,
  undeclared reads and reads of a finer level; a toy three-level generator gives the same records in any order and copy; its cone is
  bounded), `tools/cone.test.mjs` (a ratchet on the first column's cone of today's generator: Terr.nat calls, settlement cells, roads;
  it may only shrink, `UPDATE=1` lowers it). The coarse decisions (town and airport sites, the ends and lines of roads and
  footpaths) read `Terr.natC`, the land without what finer levels add: before, the first sample near a volcano traced all its lava flows
  (a third of the first look, also in worlds without a chosen relief). Heights (profiles, columns) still read `Terr.nat`. Test:
  `tools/cone.test.mjs` (the sites and road lines of 144 cells by two volcanoes trace no lava plan).
- **A thing that reaches beyond its own chunk declares how far, and is not built when it would go farther.** A reach measured once and
  then trusted drifts with the next rule; a reach that is part of the rule holds by construction, so a reader may skip every chunk whose
  reach misses its question. Since gw 61 a railway loop stays within its region's towns ±R ± `RL_REACH` (`Rail.towns`,
  `src/game/35_track.js`), `Rail.cand` skips the regions whose box misses the query and a loop asks for the airports only of the regions
  its box meets (`RL_REACH_GW`). Tests: `tools/rail.mjs test` (no loop of 8 worlds × 3 sites ×
  25 regions is lost to the bound; the farthest overhang is printed against it), `tools/cone.test.mjs` (the ratchet).
  The road of a station keeps within `RL_SRD` of the edge of its town, so `Rail.roads` makes only the railways of the regions with a town
  that near; it made every railway whose line might pass within 1600 cells, and each of them asked for the drafts of its neighbours. Test:
  `tools/railreach.test.mjs` (no road is lost to the bound; beside no town no railway is made).
- **A mark on a record belongs to one question, so no other question may start while it is in use.** `Roads.cand` marked the roads it had
  given and made the cells of the land as it came to them; a cell being made asks for other roads, their marks replaced its own, and a
  road was given twice: a pair of roads that is one road, a junction with itself. First everything that may ask is asked, then the marks
  begin (`Roads.cand`, `Rail.cand`). Test: `tools/railreach.test.mjs` (300 places of three fresh worlds).
- **A question is asked in the order of its price, and no further than the answer is open.** The place of a settlement is chosen among a
  dozen spots, 31 columns of land each, and nine spots of ten are no place: all 31 were read, and the settlements round it made, before
  the first look at what they said. Now the spot is left at the column that settles it, the ring round it is read when the spot itself
  will do, and the neighbours (each asks for its own) come last (`Settle.look`); an airport leaves a place at the column that is too much
  (`Air.find`); a street of a town reads the ground of each place once and passes over a step that is too dear before it is priced
  (`way` in `Weave.grow`). The answers are the same to the cell, so no gate is needed: the golden worlds prove it. What an early answer
  must not skip is what a later line reads from the last column asked (the water level `WL` of a lake in the hills). The first look at
  a fresh place reads 32 to 59 % less land for it. `tools/cone.test.mjs` keeps the old ceilings, from before the railways tied the towns
  together, as the goal, and prints how many times over it today's generator is (2 to 5, roads up to 14).
  The same for a dock (`Air.dplace`): the harbour of its town turned down every place that had passed the thousand samples of its water,
  twenty six times over for one town; once the harbour is known it is asked first, and the sample that turned the last try down goes
  first in the next one. A fresh tile by such a coast reads a quarter less land. And what a cell may not need is not made for it: a road
  is asked of a cell only when its line can come there, which is measured from its straight line and from its two ends (`Roads.candCell`,
  `segBox`), and a platform that lies aslant asks for the roads of the cells it runs through (`Rail.slide`). Such a bound is asked
  of a road that is made already too, or the list would hang on what was asked before. Test: `tools/candcell.test.mjs`.
- **A step inside a generator costs what it changes, not the size of the whole.** After each placed lot the town plan summed its
  2D table again over up to 1700² cells and copied the whole raster; finding a door flooded the town with an array per cell. Measure
  before guessing (`node --cpu-prof`, self time under `Settle.plan`), then keep incremental structures (running counts per row, typed
  queues, the cells near a line), and prove the bytes did not move. Tests: `tools/gen.test.mjs golden` and `town` (the same hashes),
  `tools/cone.test.mjs` (the ring times of Anton's scenes, printed).
- **Chunks of one level are independent: any worker, any order, the same bytes.** Randomness is a hash of the chunk's key (`lvHash`,
  `lvRnd`), an object
  belongs to the one chunk holding its anchor, and a stateful `RNG` lives only inside one chunk. Test: `tools/gen.test.mjs determinism`
  (columns, tiles, plans and residents asked in the opposite order, in another copy of the game, after another world).
- **A point answers the same whoever asked the world before it.** `Terr.at` first looks up what may lie over a point (ways, an airport,
  a sea port, a waterfall, an outlet), and finding one of those for the first time asks the world at other points. The flags of the
  point (`T.rd` and its kin) are cleared after all of those lookups, never before one: cleared before, the first ask of a point came
  back with the road class of the last point a search for a port had sampled, and a town test read a street lamp as standing on a
  railway. The same holds for any function that keeps its answer in shared fields: clear them after the last call that may ask others.
  Test: `tools/gen.test.mjs determinism` (the place it was found at, and each lookup made to ask a point on a road before it answers).
- **A world is the same whichever way it is walked, and what the world remembers is worked out at full detail, whoever asks first.**
  Anton asked (2026-12-04) whether flying a large closed circle and only then going into the middle of it leaves faults where the
  pieces meet. Nothing a cell is made of may depend on what was made before it: a cell reads the level above it and the records of its
  borders, pure functions of the seed and the place, and whatever it needs to know of another cell it asks for. A far tile of a coarse
  level asks the land at its own scale (`T.q`: octaves finer than two of its cells are left out). A function that keeps its answer (a
  plan, a network, a plot, a site) sets `T.q = 0` while it works and gives the asker's scale back, as it gives back the fields of the
  sample it was asked for; only what is thrown away with the tile may be made at the tile's scale. `Terr.tillable` kept one answer for
  a plot of the fields and sampled the land at the asker's scale: a plot was a field when a tile of 1.6 m asked it first and a meadow
  when a tile of 0.8 m did, and the two tiles over it depended on their order. A function that asks other points keeps what it
  read of its own point before it asks: `Terr.giant1` read the wood and the moisture of the land after its checks of the ways and
  the caves, which leave the point state on another place, differently when their answers are already kept (seed 20261129, a canyon:
  7 giants over a far tile made first, 6 after the caves were asked); since `MEET_GW` it reads its own. Tests:
  `tools/gen.test.mjs determinism`, `tools/ringorder.test.mjs`, `PART=order node tools/meet.test.mjs`.
- **A look aside leaves what is in hand whole, or drops it.** The terrain keeps the state of the last point in hand (the climate
  nodes of its cell, the flags of its land). A function that looks at another place in the middle of its work (`Terr.withProbe`) puts
  that state back, and a memo is put back whole or not at all: the look aside restored which cell the climate nodes were for and not
  the nodes, so every next point of the cell read the climate of the place looked at, and with it other land. A table land 60 cells
  high came and went at one column by the order the borders were asked in (world 777, x = -1, z = -3200). Since `CLIM_HAND_GW` the
  nodes in hand are dropped after a look aside and read anew. Test: `tools/seam.test.mjs` (the frame: the climate and the land of a
  place are the same after a look aside; the records of 600 borders are the same in any order).
- **The bed of a railway is the union of the beds of its pieces.** A point belongs to the piece of a line it lies deepest inside, and
  for a railway "inside" is counted from the edge of its bed there, on that side (`Rail.sAt`, read by `Span.apply` and `Edge.ports`
  alike). Counted from the half width of the track for plain pieces and from the bed for the pieces of a hall, the nearest piece
  was often not the one whose bed the point lies on wherever the bed changes width: past the end of a station hall on the side away
  from it, beside a yard. The land there was not levelled: a notch in the bed, natural ground up to 6 cells over the rails beside
  them (worlds 20261129 and 4242, found by the ports of two borders). Since `RL_SIDE_GW`. Test: `tools/seam.test.mjs` (a surface at
  every port's height on both sides).
- **Correct by construction, critics only in tests.** A parent reserves (a town disc, a road corridor, a deck); a child fills inside and
  keeps the parent's assumption; conflicts at one level are settled by hashed priorities in one round. A generator never builds,
  checks and retries against a critic. Tests: `tools/gen.test.mjs` parts house, town, land, roads.
- **A meeting of two things made apart is a record both read; nothing crosses beside it.** Anton asked (2026-12-02) for requirements on
  the borders of regions, for water, roads and the rest, after a lake stood cut by a straight wall with water at two levels. Two pieces
  of the world that are made apart (two chunks of a level, a road and the town it reaches, two lines that cross, a line and water, two
  water bodies) agree where they meet only when what passes between them is decided once, above both, and each builds up to it. A
  border between two chunks is a record of its own: `Lv.edge` (`src/game/30_lv.js`), made before both chunks and from the levels above
  only; `Lv.side` gives the two neighbours the same object, and the audit records a chunk reading any border but its own four. `Edge`
  (`src/game/39_edge.js`) is that record for today's world: per border between two settlement cells the ports (a road, a railway, a
  footpath: the cells of the border under it, its heights along them, on the ground, a deck or a tunnel; by the rule the land is laid
  by, `Span.apply`) and the natural water with its level (`Terr.natC`); `Edge.gates(T, s)` names where each road hands over to the
  streets of a settlement. The lines come from `Roads.all`, the one list a cell also draws from. **Applies to** every generator whose
  output reaches a border or meets another generator's: it adds a kind of port (a canal, a power line, a brook) or a record of its
  meeting (a junction, a span, a gate), never a rule of its own on each side, and a chunk made on the levels reads its sides instead of
  its neighbour. Sources: LayerProcGen (owner plus padding), Johansen 2015 (chunks given criteria by the plan), plate-local rivers
  (what cannot agree does not cross), Wang tiles (edges before tiles); `docs/WORLDGEN.md` rule 9. **Test:** `node tools/seam.test.mjs`:
  the frame (one record per border, the audit), then 600 borders of 12 worlds against 1.9 million built columns (the same records in
  any order and copy and from both cells' lists; a surface at every port's height on both sides; no line across a border beside the
  ports; water at one level on both sides, no wall of water, none where the natural land is dry) and the gates of their settlements
  (a way without a step leads on from the end of every road). Its first runs found a world that never finished (seed 271828: the
  railway of a region with one town was planned again for ever; fixed on main the same hour, build 487), a fault of the generator a
  few versions old (gw 77 to 80: the height along a line came from the next segment by `Span.along` and the width of the bed with it, so beside the
  ends of every station hall the hill stayed, a wall of up to 30 m across the platform; since gw 81 `Span.lay` takes the width of the
  segment the distance was measured to, `SPW_GW`, held by `tools/bed.test.mjs`), and 35 seams of three kinds that `tools/seam.known.json` now counts down: water in cuttings and skirts below
  the water level, two lines laid over each other each cutting the other (a footbridge through a railway embankment, the roundabouts
  of two cities' ring roads inside each other), roads that end at a town over water or above it.
- **Towns grow; they are never a disc or a template.** Anton, 2026-12-02: towns look thoughtless and alike, a regular circle of straight lines (the streets). A town's streets and the ground it levels come from its history, its culture's planning
  tradition and its place: an old core (burg, castrum, medina, planned grid, star of avenues, street town), the line of its wall, the
  extensions that grew round it, streets traced through a tensor field of the land, the shore and the roads that come in (Chen et al.
  2008, Parish & Müller 2001, Weber et al. 2009); the ground is levelled along the streets and their blocks only (`Weave`,
  `src/game/34_weave.js`, `WEAVE_GW`). The record is a level-B record of one settlement: plain data, read radius R + `ST_SK`, the land
  read on a 32-cell grid of `Terr.natC` on the disc the town may cover. Variety is measured, never judged by eye: orientation order φ
  (Boeing 2019), the share of bent streets, T / X junctions and dead ends, roundness of the levelled ground, and no two towns alike in
  those measures. Tests: `tools/weave.test.mjs` (the generator before `WEAVE_GW` fails it: discs, straight lines, 44 of 46 twins; the
  traditions keep their character; determinism; streets on land and in one network; the cost of a record), `tools/cone.test.mjs`.
  Anton asked (2026-12-02) for the land to be made first and the town fitted into it, growing from the centre outwards: the land
  comes first and the town is fitted into it, grown in rings from its centre; what ring k builds reads only the rings inside it and the
  land, so a far level can stop at a coarse ring and the near land refines block by block (the ring version of `Weave`, checked in
  `tools/weave.test.mjs` when it lands).
- **A far level reads a record of the thing, not the thing's full plan, and one thread makes it for all.** The far tiles of cubes of 8
  cells and more draw a town from `Settle.far` (its surface on the 4-cell lattice every such tile samples, its building volumes, its
  wall), plain data with colours as [material, hex]; a worker sends the record it made to the page, which passes it to the others
  (`FarShare`, `src/game/32_land.js`). Before, every worker whose tiles touched a town planned the whole town (a city 0.6 s each).
  Tests: `tools/farrec.test.mjs` (the tiles from a record are the tiles from the plan, byte for byte; a record from another copy makes
  the same tiles with no plan), `tools/farshare.bench.mjs` (town plans and the slowest worker over Anton's two scenes).
- **A maker works as far as its asker reads, and no further.** The record of a town for its far look needs the streets, the grounds
  and the volumes; the plants of the town, the land's own trees among them (`Meet`) and the index are a third to a half of a plan
  and none of them is in that picture. So the plan made for a far tile stops at the stage `built` of `Settle.planG` (from there on
  nothing `Settle.farRec` reads changes) and waits there, parked: hidden as any half-made plan, not the plan under way, so another
  is made meanwhile; whoever needs the whole plan goes on from that stage (`Settle.planFar`, `Settle.step(L, s, ms, 'built')`).
  A stage that would change what the record reads belongs before `built`: the test compares the two records value for value.
  The same holds for every maker with stages: name the stage each kind of asker needs, stop there, keep the rest for the one who
  asks for it. Measured (2026-12-20, a flight at 100 m/s, four workers): half of the workers' time was whole plans of towns that were
  only seen from afar, 11 in 12 s; now 1–2. Test: `tools/townplan.test.mjs`, part `far` (the record of a stopped plan is the record
  of the whole one; the stopped plan is hidden and leaves the turn to another; brought to its end it is the plan made at once).
- **A fact of the seed that is dear is worked out once among the threads.** Every thread has its own copy of the generator and its
  own memos, so a search made by one is made again by every other that meets the same place: four workers sited 15 windmills 51
  times in a flight of 12 s (`Terr.millSpot` at a hundred points of a place, each with its ways, giant trees and pens). A memo
  whose values are plain data registers a kind with `MemoShare` (`src/game/32_land_lod.js`): the thread that works a value out
  notes it, a worker's notes travel with its next answer, the page keeps them (its own generator and its `Facts` never ask again)
  and passes them to the other workers and, with the land, to a worker that starts later. Kinds now: `mill`, `wfarm`. Before adding
  a way to share, count: `plans` of a perf report (`LodPool.plOut`) counts the town plans the workers made over the towns they were
  for, and it showed that plans were not made twice (11 for 9 towns) where the profile alone suggested four copies; a rule of the
  scheduler written on that guess changed nothing and was not kept. Test: `tools/memoshare.test.mjs` (workers that got the sites of
  another work none out, their tiles are the same bytes; the page and a worker started later likewise).
- **Plots come from the plans people really build, at their real sizes.** Anton (2026-12-02) asked how townhouse communities and
  dacha partnerships with fenced plots are really built, and for a wide variety of such settlements.
  Most housing outside old cores is not a street of single houses but an estate laid out at once by a developer or a cooperative:
  a gate from a street, lanes inside, plots of one size in rows, the same few house types, the shared things at the gate. Every kind
  (townhouses with a front drive, rear-loaded townhouses, terraces with parking courts, a suburb of detached houses, a cottage village,
  a dacha partnership, allotments, a kampong) is one comb plan (`Estate.lay`) with the numbers of its brochures and norms in metres
  (`EST_TY`, sources in `docs/ESTATES.md`), turned into cells by the world's scale (land ×5, buildings ×6). A generator never shrinks a
  norm to fit: where the land of a town is too small for an estate, the estate is a settlement of its own (a village of plan type
  `est`, `Estate.whole`), as most of them are in the real world; inside a town only an estate that fits beside a street is laid out
  (`Estate.parcels`), and the side lanes that crossed its land end at its fence, never a main street, and the network stays one piece.
  Every house is one family's, every door is reachable from the gate through gaps in the fences, a dead-end lane is at most 150 m, a
  fence piece at most 30 cells. Test: `tools/estate.test.mjs` (the generator before `EST_GW` fails it: no estate anywhere).
- **Towns to the measure of real small towns: fewer roads than houses need, never more.** Anton, 2026-12-02, on a tiny town drowned in
  asphalt: there were more roads than cars, far too many streets for so small a town; take small towns with orderly streets as the model. The streets of a town are calibrated against measured towns, not tuned by eye: asphalt (carriageway and lines) at most a
  quarter of the town's ground on average and a third in any town (small historic towns: 15-25 % of their area is street, UN-Habitat 2013;
  the generator of `WEAVE_GW` made 31 % and up to 41 %); streets as far apart as a block of two rows of lots; the lanes of grown cores
  narrow and without sidewalks, carriageway widths by the hierarchy (lane, street, main street); every house on a street (no building more
  than 6 m from a street, walk, square or path); the street graph inside the ranges of real cities of the same tradition (mean degree,
  dead ends, four-way share: Boeing 2019, `tools/weave.real.mjs`). Every road that comes in reaches a street of its town: it is the
  cheapest path over the land from where it meets the town (Dijkstra, cost by height off the town level and water, Galin et al. 2010),
  never a greedy walk that can stop short. (`WVS_GW`, `Street.set`, `Weave.front`.) Tests: `tools/weave.test.mjs` 7-10 (run with
  `GW=<WVS_GW − 1>` to see the old generator fail them).
- **A line one generator draws for another lies where the other one builds it.** A street is drawn twice: `Weave` lays its line, the plan
  of the town (`Settle.plan`) draws it onto the ground the town levels and nowhere else, and the navigator makes its net from what was
  drawn. The two limits were two numbers: the ground of a town ends 12 cells inside its radius, but the way of a road that comes in was
  searched as far out as 4 cells from it, and over hilly land the cheapest path ran along the very edge. The plan left those pieces out,
  the road in stood cut off from the streets, and cars crossed the town by a search over the street mask (found by the navigator's count
  of such crossings, which rose from 57 to 66 with the settlements of `SIZE_GW`). So the way in is searched inside the limit of the town's
  own streets (`WV_RIM`, `WV_RIM_GW`), and the rule is tested where the line is made, not where its lack shows: every piece of every
  street of a grown town lies on the ground of its town (the field of `Vill.d`). Test: `tools/weave.test.mjs` 11 (98 cells of street off
  the ground in 16 towns before, none since); `tools/navi.test.mjs` counts the crossings by town with `MASKV=1`.
- **A taxi reaches the middle of every settlement: the way of a car is the car's, the square is the walker's.** Anton, 2026-12-03, set
  the order of the work on the generators: the roads and what they serve come first, a taxi must reach every town, and a fault that a
  critic finds is mended where it is made. The critics of the worlds (`tools/critics.test.mjs`) drove a car from the home to every place
  round it and reached 2 of 25, 1 of 3, 6 of 24 and 3 of 24 of them. Nine rules came out of that, each tested where the thing is made:
  - *The square is the walker's in every net.* A town that grew has a street round its main square, and the square is laid for people;
    but the car nets still counted its paving as a carriageway and joined the ways across it, through the fountain, the trees and the
    stalls. What a car drives on is one rule of the plan, `Settle.drv` (the navigator's net `Navi.tg`, the net of the town's own cars
    `Urban.net`, the join of one-way lanes and the clearance over the ways all read it): asphalt, and the dirt streets of a village;
    never the paving of a square the plan gave a street round (`P.sqp`), and the line of a car keeps half a body off that paving
    (`Settle.offSq`: the mouth of a street between the street round the square and its kerb is no way). (`SQP_GW`)
  - *A way to a place on the square ends at the kerb.* The navigator closed the way of a car with a straight line from the street to
    the place asked for; to a place on the square that line ran across the paving, under the awning of a stall (seed 987654321,
    Waldau). The last point of a car's way to a place on such a square is the point of the street nearest to it (`Navi.town0`,
    `Settle.inSq`); the rest is walked, and `J.out.off` says how far. In every world: a way is no land.
  - *Where the street round the square is not whole, a way crosses the square.* That street is laid in pieces between the ways, off the
    water and off land the town cannot level; where it was missing on both sides the town was cut in two at its square. The ways that
    are not joined round the square keep their carriageway across it, as the high street does in a street market of a burg town.
    (`SQ_THRU_GW`, `sq.thru`) Only water breaks that street off (`WV_RING_GW`, gw 145): land in a wall of a hill the town levels counted
    as wet, and a town cut into a slope lost the street of its gate. Test: `tools/gatenet.test.mjs`, seed 987654321.
  - *A street is there along its whole body.* Streets find each other by the points of their lines; the avenue from the home is one
    piece of two points, so nothing saw it but at its ends, and a star city with that avenue kept the avenue alone of all the streets
    it had grown. A piece longer than a step is marked along its body, and what hangs together is told from every street within reach
    of a point, not from the nearest one. (`WV_BODY_GW`)
  - *What is built after the streets of a grown town takes none of their cells.* The supermarket and the car park beside the avenue
    from the home were placed by the avenue alone and wiped whatever lay in their rectangle: right for a planned town, whose side
    streets end at the avenue anyway, wrong for a town that grew, whose streets are one net. The corner of a market stood on the
    middle of the street from a highway into Bjornby (seed 123456), and 46 junctions behind it had no way for a car to the rest of
    the town. In a town that grew they stand only where no street of its weave runs; where the avenue leaves no such place the town
    has its markets on free land like every other town. (`AVE_FREE_GW`; the guard is the count of town crossings on the street
    mask in `tools/navi.test.mjs`, 23 with the fault and none without)
  - *A road that comes to an estate goes round its wall to the gate.* Its lane used to run straight at the middle and end at the wall.
    It now takes the shortest way over land round the rectangle of the wall, set off by the width of a lane (the visibility graph of
    one obstacle: de Berg et al., Computational Geometry, ch. 15), and ends on the street of the gate. (`VIL_EST_GW`)
  - *The centrepiece of a village stands beside the way, not in it.* The well, the cross or the old tree stood on the very point where
    the streets meet, and every car through the village drove into it. It stands on the nearest free spot off every line a car takes
    (the streets, the avenue from the home and its roundabout: the pieces the car net is made of), and a village whose streets leave no
    room has none: the court at the gate of an estate stays clear. (`VIL_MID_GW`, `Plaza.aside`)
  - *Over a carriageway a planted tree has nothing lower than 4.5 m.* The trees of a plan are drawn after the wild land, so the clearance
    cut for the ways never reached them: low boughs and the aerial roots of a fig hung to the ground over the street beside them. The
    clear height of the street standards (FGSV RASt 06: 4.50 m; AASHTO: 14 to 16 ft) holds for every planted tree, and a tree whose
    trunk would stand on a carriageway is not planted. (`ST_CLEAR_GW`, `Settle.clear`) The first cut spared a circle of five cells
    round the trunk, and the crown stayed whole there: the leaves of a tree three cells from a village lane hung 1.8 m over it, the
    boughs at the edge of a car park forked 2.6 m over its stalls. A street tree is limbed up: over a way nothing of it, wood or
    leaves, is lower than the clear height at any distance from the trunk, and a trunk keeps `ST_TRUNK` cells off the way or the
    tree is not planted. (`ST_LIMB_GW`; on the blocks round every planted tree: 993 cells of ways in 6 worlds, now none)
  - *A bridge lands on an abutment.* The end point of a road that is held at the level of what it joins (the home street, the streets
    of a settlement, the pad of an airfield) stands on the ground of that place; a deck begins only after it. Where the made ground
    of the home street lies over wet land, the road that runs on from the end of the street was a bridge from its first point, and
    the land under a deck is cut 3 cells below it within the width of the road: round the first point that cut reached back into
    the street. A trench 15 cells long across the street stopped every car: 15 of the 21 destinations round the home of seed
    20261129, and 3 of 18 open ends of home streets in 10 worlds. (`ABUT_GW`, `Span.prof`; `tools/homeend.test.mjs` drives the
    critics' car body over both ends of every home street on the real blocks)
  - *The ground of a settlement decides the junctions in its streets.* A settlement paves its streets at one level, and a road is
    held at that level as far as the skirt of the settlement reaches. A junction of two roads that both lie in those streets (a road
    and the ring road of its city) takes that level; the heights that hold either road elsewhere give way to it. The junction of a
    road with the ring of a city of seed 20261129 had been brought 4 cells under the city, into the window left by the same road's
    junction with the ring of the next city 33 points on: the ring dipped to it on a deck, the road lay 4 cells low for its first 12
    points, its earthwork cut the land under the paving of the city, and a wall of 4 cells at the edge of the city (3412,1424) cut
    another city and two villages off. (`XN_PIN_GW`, `Xplan.fit`; `tools/gatelevel.test.mjs`: the place each road hands over to
    each settlement, `Edge.gates`, lies at the settlement's level: 3 of 470 did not in 10 worlds, the two left are roads taken over
    a railway beside one town)
  Tests: `tools/clearway.test.mjs` (on the real blocks: along every car edge near the middle of a settlement nothing solid in a car's
  body and no tree lower than the clear height; the worlds before had 1326 such cells in 12 worlds; and the way of a car to the middle
  of a square ends on a street: 10 of 10 ended on the paving before), `tools/roadends.test.mjs` (every
  road that comes to a settlement is met by a street that leads to its middle; known: an estate whose wall stands in water),
  `tools/weave.test.mjs` 12 (a town keeps the streets it grew), `tools/navi.test.mjs` (its ratchets went from 218 routes off the net
  inside grown towns to 2 and from 57 crossings on the street mask to none).
- **Settlements come in every size, in the numbers real countries have them; the big roads follow the traffic between the big places.**
  Anton, 2026-12-02, asked for bigger and more interesting cities and for cities of every size. Before, every cell of the world rolled a
  village, a town or a city alike: a fifth of the settled land was cities of one size and nothing was smaller than a village. Since
  `SIZE_GW` the sizes follow from a record of the world, not from a roll per cell:
  - *A lattice of central places* (Christaller 1933, K = 4; `Settle.region`, one record per 16 × 16 cells that reads only the coarse land):
    every block of 2, 4, 8 and 16 cells a side has exactly one centre of its order, on its best land, and a centre of an order is a centre
    of every order below it. The order of a cell caps what may stand there (`Settle.kmax`): a hamlet or a village on order 0, a town on
    a centre of order 1, a city on a centre of order 2 and up. Many small places, few large ones: the slope of log size over log rank
    lies near −1 (Zipf 1949, Gabaix 1999).
  - *A hamlet is a place of its own kind, not a small village*: a handful of farmsteads along a lane (row, fork, cross, scatter), no
    landmark and no civic buildings (`s.ham`); it is made by the same village generator with its own weights.
  - *A highway is not a new line across the land*: two cities up to `RD_FAR` cells apart with no city nearer to both send their traffic
    along the shortest way over the roads between the places that lie between them, and every road on that way becomes a highway
    (`Roads.trunk`, `Roads.via`; the transport principle of the central places). The net stays the plane net of the neighbours' roads;
    long straight highways crossed the lesser roads at shallow angles and two of them ran into one city side by side. The class of a
    road is the same whoever asks first.
  - *What a test of one layout found belongs to its generator*: a new layout of the world samples every other generator anew. The
    things of an underground utility room stand on its floor or reach its ceiling (`UG_PROP_GW`); the post van leaves the world by the
    rule of every road vehicle (`Town.seen`), and only once it stands at the end of its way.
  - *What joins a place to the streets is a street*: its ground is made whatever the land is, like the ground of every street. The lane
    from a street to the gate of an estate was levelled with the blocks, which rough land clips: on hills the estate and its car parks
    hung on a piece of street no car of the town could reach, and a visitor found no stall (`EST_IN_GW`, `Estate.land`). A stall
    without a point of the street net is dead asphalt: `tools/urban.test.mjs` holds a ceiling for them until lots are cut from the
    frontage of their street.
  - *The ranks are a record of level R* (`Lv.def('rank')`, 30_lv.js): made once a world from the land of its own region, read by every
    generator that asks for the order of a place.
  - *Each step of the ranks is half as large again* (`CITY_GW`, gw 151): when towns were given the land they need, a city was left with 1.45
    times the buildings of a town. Every city has a radius from the upper third of its range now, not the centre of a wide region alone:
    104 buildings to 67. When one rank grows, the ranks above it are measured again. A larger size never costs a place: the sizes of a kind
    are tried from the largest down and the last one is the size of before (`CITY_LAND`, as `TOWN_LAND`); asked for the large size alone, two
    cities of 24 became a town and a village. Test: `tools/cityland.test.mjs`.
  - *A larger place uses its land deeper* (`WV_DEEP_GW`, gw 152): a lot had to lie within `WV_FRONT` cells of a street, one row of houses to a
    street, and two thirds of the land inside a city stayed empty: over all 69 cities of the test 1.43 times the buildings of a town. A city
    builds to `WV_DEEP`, a second house behind the first with a footpath out, as in the blocks of any old city; 24 cities have 2908
    buildings, 2611 before. Test: `tools/sizes.test.mjs`.
  - *What chooses a way does not measure it* (`RD_VIAL_GW`): a dirt track costs 1.3 times its length, so that the traffic takes a road
    where there is one; the limit of the way round was held against that price, and pairs of cities with a way of 1.4 times the straight
    line had no highway. The limit is held against the length: 23 of 24 pairs are joined (21 before).
  Tests: `tools/sizes.test.mjs` (1-6 the sizes, 7 the trunk roads; `GW=<SIZE_GW − 1>` shows the old generator fail 3 and 6),
  `tools/under.test.mjs` (`PROPS=1`), `tools/post.test.mjs`, `tools/estate.test.mjs` (7: towns on hills, `GW=<EST_IN_GW − 1>` shows 5 cut in two),
  `tools/urban.test.mjs` (the ceilings), `tools/xing.test.mjs` (the ceilings of the new layout).
- **Weak devices degrade by detail, never by correctness.** Far tiles, the ray-traced horizon and the big map read the same records as
  the near land; a phone sees less detail, never another world. Speed is measured with 0, 1 and 2 workers and CPU throttling (the `cold`
  scenario), not only on a desktop.
- **The ways are one net that a vehicle and a walker can use as drawn: every fault a router or a train meets is fixed where the way is
  made.** Found when the navigator and railway tests were moved from old worlds to the current ones (build 468: 89 routes off the
  net, three track faults kept as a ratchet); since gw 71 (`RL_BAND_GW`, `RL_TWIN_GW`, `RL_PASS_GW` in `src/game/35_track.js`,
  `VIL_NET_GW` in `34_vill.js`, `FP_X_GW` in `35_span.js`) each is a rule of its generator, and the ratchets are gone:
  - *A junction moves a track only within the band its holds leave it* (`Rail.slack(T, R, i, dir)`): the room is measured from the
    line's own height to the nearest hold's level ± its grade, that way; measured from the hold's height it let a road crossing pull the
    track 0.9 cells off the level of the village Long Ashby. Every other crossing of the loop within `RL_XR` points is a hold at the
    line's height too, and each of two may take only half the grade between them (two crossings 43 points apart held the track 43 cells
    apart: a cliff). A road that crosses a track as the greater road of its corridor does (`j.sg`) holds the track at the track's own
    height, never at the greater road's.
  - *One road crosses one loop one way within reach* (`Rail.twin`): when the same road crosses the same loop twice close by, a bridge at
    one and a level crossing at the other would need the track at two heights; both are made bridges (the crossing at -3535,-4706 had the
    road 9.6 cells over the track).
  - *A station stands where its platform reaches its neighbours within the grade, decided before the line is laid* (`Rail.reachW`, one
    pass, no build-and-check): the whole line is forecast exactly as `Rail.make` lays it (`Rail.bend`, then `Rail.round`: a forecast
    along the polygon alone missed the corners the rounding cuts by hundreds of cells) with the neighbours where they stand; a settlement
    or a platform at another level closer than |dy| / grade along it, or in a straight line, moves the station along its platform line
    to the nearest place that meets every hold on both sides (East Plaza ran 0.7 cells down towards a town 9 below). A town that no
    place brings within reach is left out of the loop, of two platforms the smaller (Montejo, 101 cells above its neighbours, was joined
    to them by a cliff): 14 of 192 stations of the test worlds. *Planning again must end*: every plan costs the loop a town or, for a town
    alone, one of the four sides its loop may turn to, and with every town left out there is no line. The plan of the town left out last
    was asked again for ever (seed 5150 by the sea in the desert: the world never came); `tools/rail.mjs test` counts the plans of a loop.
  - *A track goes only where its holds can be met together* (`Rail.unmet`, worlds since `RL_MEET_GW`): what holds the height of a
    track (a station, a joint, a settlement it passes, `Rail.passes`) is given, and two holds closer along the track than the
    difference of their levels divided by the grade of a railway cannot both be kept; the smoothing then kept each and left a cliff
    between them (seed 20261129, loop rl2147516417 at 3886,6394: the village Sundvik at 81 and the skirt of the town Isheim at 88, 9
    points apart; seed 20261202: the station of Bjornfjord at 80 and the village Inverard at 73). The answer is in the route, not in
    the profile: the settlement the loop only passes becomes a place its route goes round (an obstacle of `Rail.bend` and a price in
    `Rail.cost`), and where the land leaves no such route a loop of one town turns to its next side, as a loop does that cannot be
    served. A loop runs at their level through the settlements of its own region only and goes round a settlement of another one the
    same way: the loop of that region may run through it too, and where the two crossed inside it, each held at its level, one had
    to be a storey over the other (seed 13 at -658,-1177: a step of 24 cells); whose region a settlement lies in both loops know
    without asking each other. Nothing is ever cured by a steeper step. The same holds at a crossing: where a track crosses the smaller road of a
    corridor of two (`j.sg`), the road passes over or under the height the track has there and the track is not lifted to the height
    of the road (seed 17, line ln2147450878: a step of 13.9), and a track has no room to move (`Rail.slack`) at a point that already
    lies outside the band its holds leave it (seed 101, ln2147581951: a step of 2.0 beside the flat of a neighbouring crossing).
    Where two tracks cross, the storey between them is shared by the room each has, and what counts as room has an order: the roads
    close by follow a track, its platforms and the settlements it passes do not. So where the two have less room together than a
    storey, only what cannot move is asked (`Rail.room`, at both ends of the flat piece the bridge needs: a line that comes down to
    its station at the full grade has room for a flat only below its own height), and the roads are decided after it on the line the
    tracks have settled (`Rail.pre`; `Rail.slack` with `post`, `Rail.chain`). Counted from the line before, a loop with no room
    of its own was sent 18 cells down under another six points before its station, and a dirt road two points on took it back up to
    the land for a level crossing (seed 4, loop rl2147516415 at 1648,-2286: a step of 18.9). And a reason is asked again when what
    gave it has changed: a crossing that is a bridge only because the next one along its road was (`Rail.twin`, `j.tw`) becomes
    level once that one has been made level (the same place: the road was asked to pass a storey over the track between a level
    crossing and an underpass two points on, and lay on the track unguarded).
    `tools/rail.mjs test` ("far round the home") walks every railway within 6400 to 8000 cells of the home in fifteen worlds: no step of
    the grade line over the grade, no loop whose holds cannot be met.
  - *A railway turns no tighter than a train takes, and every part of its route is held to one measure of it* (`Rail.rmin`, worlds
    since `RL_TURN_GW`): the route is a polygon made by several hands (the plan of a loop or a line, the bends towards cheaper ground,
    the ways round airports, settlements and boxes, the straights of yards and platforms) and rounded at the end (Chaikin: a parabola
    at every corner, from the middle of one edge to the middle of the next). The tightest radius of that parabola follows from its two
    legs and its turn alone, so it is known before anything is laid. Each hand alone was right and the sum was not: a bend of a quarter
    of a piece to either side sharpened the corner at its end from 107° to 142° (a loop round one town: radius 9), a corner inside a
    settlement was moved out on its far side and the line went round to it and came back (radius 13), a short edge beside a long one
    is tight whatever the turn (the lead of a yard: 29; the trace round an airport, a point every 40 cells: 8). The rules: a bend pays
    for a corner it would lay under `RL_RMIN` (`Rail.tight`, in the same sum as the land: the curvature term of the road papers this
    planner follows); a corner of a line that falls in a settlement is no corner (its neighbours are joined the shortest way round); a
    town a line calls at is its own, so the way round it does not come to the end of its platform from behind; and before the rounding
    `Rail.ease` draws the corners that are still too tight the way an alignment is drawn (a tangent, a curve, a tangent): points in a
    row on the shorter edge go, a jog becomes one corner (a step aside between edges that run side by side becomes a slant), and a
    corner between a short edge and a long one gets a point on the long one that gives its parabola equal legs. A fixed end is a corner
    as any other: the way round the settlements is the tangent graph of their discs, and it has the tangents of its two ends too (from
    an end at the rim of a disc every corner of the disc's polygon lay behind it, and the way began with a step back, two turns of 122°
    and 160°); and a yard stands where its throat has room to leave (`Rail.yroom`: one of the two circles of `LN_LEAD` cells that
    touch its straight at the throat is clear of every settlement's disc, its own town's among them), a yard without it is the last
    choice. `tools/rail.mjs test` ("far round the home"): no bend under 40 cells (the critic's measure, the circle through three
    points of the laid track) on any railway of fifteen worlds (town, forest, lake and "any" sites), and unit checks of the way out of
    a yard that faces a settlement, of `Rail.yroom` and of the step aside. The measures of the route (`Rail.rmin`, `Rail.rcorner`, `Rail.tight`,
    `Rail.ease`, `Rail.kept`, `Rail.roadsBy`, `Rail.beside`) are one unit with one contract, `src/game/35_track_route.js`: the hands
    that draw a route are in three files, what they are held to is in one.
  - *A track moves for a road by its true slack and not a cell more* (`Rail.junc`, worlds since `RL_MEET_GW`): a road held near
    by (a settlement, an interchange) that can reach neither side of the track by a storey asks the track to move, and "a cell is
    always there" was the rule. On a line coming down at its full grade nothing is there: lifted .6 of a cell the track got a flat piece
    of five points, its next crossing 62 points on stood at the line's height, and the two could not be met together (a step of 45.6
    cells, seed 37). The slack of the track at that point (`Rail.slack`) is the whole of what it may move; the road takes the rest on
    its approach.
  - *The same where the road cannot move at all* (`pin` of `Rail.junc`, worlds since `RL_MEET_GW`): a road whose height is pinned
    (a gate, an interchange) and a track without the room for a storey cross level, and the track was set to the road's height whole.
    On a loop coming down at its full grade a lift of .7 of a cell gave it a flat piece, and the next hold along it could not be met (a
    step of 14.6 cells, seed 99 river at 4136,123). The track comes to the pinned road by its slack only; what is left, a cell at
    most, is the road's kerb, and a greater difference leaves the track on its line. Test: `tools/rail.mjs test` (no steep step in
    the loops round the home, seed 99 among them).
  - *A crossing is made level only where the road is at the track's height* (`may` of `Rail.chain`, worlds since `RL_MEET_GW`): the
    crossings of one road with one railway are settled together, and a chain that could not climb between two of them made both
    level. Where the track lies 23 cells down in a cutting the road has no way down to it: it stayed on its bridge with a level
    crossing written under it (seed 37 at 4838,258). A crossing joins the level ones of its chain only if the road's free height
    there is within 14 cells of the track, as `Rail.junc` asks of any level crossing; else the road goes over. Test:
    `tools/rail.mjs test`, part "far round the home" (no road on a bridge at its level crossing).
  - *The critic walks every track of a bed, and so does the test* (`lanes` of `tools/critics/rails.mjs`): a double line is two
    tracks 12 cells apart, and what stands on one of them is not seen from the axis between them. A road bridge over a double line
    was as long as over a single one and the feet of its two abutments stood on the outer rails: a block a storey tall on each
    track, that a train of that track climbed and came down from (the report of 2026-12-03; seed 1045821913 forest at 3692,1040).
    The deck is sized by the whole bed of the railway it crosses (`Rail.bedW`, `j.wb`, worlds since `RD_FIT_GW`); the steps that
    rule leaves are the ones of a track whose holds could not be met together (`Rail.room`).
    `tools/rail.mjs test` ("far round the home") walks the land under every track of the double lines of its fifteen worlds as the
    critic does: no step (34 at world version 102, 26 in one world with the deck rule alone).
  - *Railways made each alone ask each other only through a draft* (`Rail.draft`, `Rail.xrail`, `Rail.xbad`, worlds since
    `LN_XR_GW`): the railway of a region is made alone and in no order, so it cannot ask a neighbour how it runs (that one may be
    asking back). What a region's railway is with nobody asked is its draft, and a draft asks no one, so anybody may ask for it.
    A loop is its own draft; a line is its draft unless a loop of a neighbour crosses one of its yards without room to pass a storey
    over or under it (`Rail.room` of the loop: its platforms, the settlements it passes), and then the line is laid again with the
    loops counted as the roads across a yard are (`Rail.xcount`): one that can pass as a road that can, one that cannot as a road
    that cannot, and the yard stands elsewhere. No special case of the railway: a yard is level at its town's height and never
    moves, whoever comes across it. Before, a loop held at the level of the town it passed ran through the yard of that town's
    terminus, and one of the two was lifted a storey inside its own yard (seed 1469671222 river, Rosenbach: steps of 12 and 5.7
    cells; found by the critic). `tools/rail.mjs test`: that world among the far worlds (no step), and `Rail.xrail` on made tracks.
  - *No road crosses a railway where a train stands, at any kind of station* (`Rail.slide`, `Rail.xcount`, worlds since
    `LN_PLAT_GW`): where a train stands there is a platform beside the track and a hall behind it, and the station levels all that
    ground; a road has no way past it, on the level, over or under. A stop on a loop and a stop on a line already stood off such a
    road (`Rail.slide`). A terminus did not: a road was let across its yard wherever it could pass a storey over or under the
    tracks, and over the platform that was a deck as long as the bed of the tracks only, its far end 23 cells over the levelled
    ground (the roads critic and the reach critic: four villages cut off, seed 987654321 mount with a town moved, Haardrecht at
    325,-1146; 15 such roads in 13 of 49 worlds). A road across a yard within the standing train (`RL_NOX` points from the middle of
    the platform, plus half its own width) counts as a road that cannot pass, so the yard slides along its axis, stands farther
    out or takes the other flank. A footpath may cross there. Tests: `tools/rail.mjs test` (`Rail.xcount` on a made road: across
    the platform, along it, in the throat, behind the train; no road across a standing train at any station of the far worlds).
  - *Where two holds of a loop cannot be met and nothing can be gone round, the loop leaves a town out* (`Rail.lack`, worlds since
    `RL_PAIR_GW`): "a track goes only where its holds can be met together" had an answer for a settlement the loop only passes (it
    goes round it, `Rail.unmet`) and for one town alone (its loop turns to the next side), and none for two towns of the loop
    itself: the line as it was, with a cliff. The forecast of the plan (`Rail.reachW`) asks this before the line is laid; the laid
    line, bent and drawn round what it must go round, came to the skirt of the next town 40 points before its platform (a platform
    at 75, a skirt at 131, 62 points of grade between them: a step of 13.8 cells, seed 20 at -1358,1645). The laid line is asked
    again: of the pair that lacks most, the smaller of the towns that have a station there is left out, and the loop is planned
    anew, as it is when the forecast says so. Every such plan costs the loop a town, so the planning ends. Tests:
    `tools/rail.mjs test` (`Rail.lack` on made holds; that world among the far worlds: no step).
  - *A road that cannot come to a track is a control point of the track's line* (`Rail.ctl`, worlds since `RL_CTL_GW`): "the track
    keeps its grade line and the road comes to it" has no answer where the road cannot come: held at a town's level, or by a
    junction a few points off, at a height that is neither the track's (a level crossing), nor a storey under it, nor a storey over
    it. Decided at the crossing alone (`Rail.junc`), the track could move by its slack only, and its slack is what the crossings
    close by leave it: a track on a bank 7.5 cells over a dirt road, a bridge over the next road 11 points on, no slack, and the
    road was decided "a storey over the track" where it never went; the bank of the track lay across it (seed 8 at -1744,-2368).
    What cannot move is known before any crossing is decided: the band of the road (`Xing.band`: its towns, its junctions with
    other roads). So it shapes the line itself, with the platforms, the settlements and the other tracks (`Rail.pre`): where the
    line is at none of the heights a crossing takes there, the track takes the nearest of them that its own holds leave room for
    (`Rail.room`), and every crossing close by is then decided from the line as it will be. This is how an alignment is drawn:
    fixed points with a clearance and a greatest grade first, the free ones after. A decision somebody cannot carry out is never
    left with the one who cannot; it goes one level up, to whoever still has room. Tests: `tools/rail.mjs test` (`Rail.ctl` on a
    made road and track), `tools/railx.test.mjs` (that crossing by name: decided and built heights agree).
  - *A junction beside tracks asks the tracks* (worlds since `XP_PAST_GW`): a level junction of two roads took the height of the land.
    Six points on one of the two crossed a track 8 cells lower: too far for a level crossing, so a bridge was decided, and from the
    junction its ramp reached 4 cells less than the bridge needs. The junction now lies where the road still comes to the tracks on
    the level (`Rail.meet`, as the lower road of a grade separation did already) or a storey over or under them (`Rail.past`), and it
    holds both roads, also where the two are one corridor and the lesser of them is the one that crosses the tracks. Test: `tools/railx.test.mjs` (seed 99, river).
  - *The plan of a loop is a simple polygon, and a way round an obstacle keeps it one* (`Rail.cuts`, worlds since `RL_MEET_GW`): a
    loop goes round a settlement by the corners of its box, the shortest way that is clear of the box. The nearest corner may lie
    on the far side of the plan, and the loop then went round the settlement and back across itself: level with itself, a few
    cells off its own height (seed 2127033232 forest at 6157,5022; seed 15 at 1541,-5807; 2 loops in 56 worlds). A piece of a way
    round may cut no other piece of the plan (the orientation test of two segments). `tools/rail.mjs test`: `Rail.cuts` on a made
    square, and no railway of the far worlds crosses itself.
    The pieces of a simple plan are then bent towards cheap ground one by one, and of three towns nearly in a row the way out and the
    way back changed places twice (seed 17 at -2849,-3075). A laid loop that crosses itself leaves out its smallest town and is laid
    anew (`Rail.crossed`, `RL_PLAN_GW`).
  - *Where a road meets a track on the level the two share one bank* (`Span.emb`, worlds since `SP_HELD_GW`): a road higher over
    the land than a bank is tall becomes a bridge, and under a deck the land is cleared across the whole road. At a level crossing
    in a hollow that took the bank of the track away with it, a notch 6 cells deep in the track 57 cells from the crossing, under
    the edge of a motorway's deck (seed 15 at -982,-3097). The points a level crossing holds, and one beyond, are on the ground
    (over water the deck stays). `tools/rail.mjs test`: `Span.emb`, and no road of the far worlds is a bridge at its level crossing.
  - *A road that cannot move and a track without the room for a storey cross on the level* (`Rail.junc`, worlds since
    `RL_MEET_GW`): a road pinned at its height (the road of an airfield, level all its length) took a track a whole storey over
    or under it whatever room the track had, unless the two were within 2 cells. A double line 3 cells over such a road went 21
    cells up beside a bridge it passes under: steps of 18.7, 5.9 and 4 (seed 12 at 3181,3495). Whenever the level is nearer than
    the storey and the storey is out of the track's slack, they cross level.
  - *A line does not go back to a bend that its way round has left behind* (`Rail.skirt`, worlds since `RL_BACK_GW`): the corners of a
    line are first drawn for the ground on the straight way. Where two towns leave no gap between them the line goes round one of them,
    and a corner in the closed gap is no place of the line any more: it was kept, and the line turned back on itself there with a
    radius of 20. A corner that may move, beside a way round, at which the way turns back goes, and the way is looked for again without it. Test:
    `tools/rail.mjs test`, `Rail.skirt` round a closed gap; no bend under 40 cells in the far worlds.
  - *A line is double only where every road out of its towns can pass it* (`Rail.shut`, worlds since `RL_SHUT_GW`): a double line has no
    level crossing, a road leaves its town at the town's level and the track leaves the platform at the same one, so close to the town the
    two are not yet a storey apart. The bridge was drawn at a height the road never came to, and the road went through the bank under
    the rails. Such a line is laid single, with a level crossing there. Test: the steps of the land under the tracks of double lines in
    the far worlds (`tools/rail.mjs test`, seed 101).
  - *What a railway went round stays gone round, by every hand that draws its way after* (`Rail.around`, `Rail.airs`, `Rail.kept`,
    worlds since `RL_TURN_GW`): the way round the settlements (`Rail.skirt`) knows no airfield and the easing of corners
    (`Rail.ease`) knew none either, so a line that had gone round an airfield (`Air.dodge`) was drawn anew along the edge of the
    field, a double line on its pad for 238 cells (seed 12 at 3243,3840; 584 cells before the route rules). The airfields are gone
    round again after the settlements, and the easing keeps a redrawn piece out of their boxes as it keeps it out of the discs of
    the settlements. A railway goes round an airfield farther out than a road does (`RL_AIR`: half the widest road, the bed of a
    double line, a verge): the road round the field takes the nearer border, and the two lay on one line for 274 cells.
    That margin is a wish and a settlement is a must: the wide way is taken where it keeps the line out of every settlement the way
    round them kept out of, else the border of the field alone, else none (a town and its airfield 94 cells apart: the wide way ran
    through the town, the line was held at the town's level 43 points from its own yard a storey higher, steps of 10 and 48, seed
    8086 at 2745,3042). Hands that go round different kinds of things one after another undo each other: each next one asks what
    the ones before it kept. Two points of a way round nearer than a point of a way apart are one point (a line that nicked the border
    of a field got a bend of radius 21, seed 3418645655), and two corners a short edge apart become one whichever way they turn
    (`Rail.ease`; a trunk met the border 42 cells before its corner: radius 13, seed 40). Tests: `tools/rail.mjs test` (unit checks
    of `Rail.around`, `Rail.ease`, `Rail.kept`; seeds 12 and 8086 among the worlds walked).
  - *A gate the tools do not hand out is a failure, not a skip*: a check written as "if the gate is there and the world is past
    it" is silently skipped when the list of what the tools hand out loses the gate (a merge of `tools/roads.mjs` did, and the
    checks of bends, of runs along a road and of the tracks of a bed did not run). `tools/rail.mjs test` names the gates it needs
    and fails without one.
  - *A track may cross a road but does not run along it* (`Rail.beside`, worlds since `RL_SIDE_GW`): a railway between two towns is
    planned over the same land by the same prices as the road between them, so the two chose the same ground, and the track lay in
    the bed of the road for hundreds of cells (seed 987654321 at 2467,2820: 544 cells; seed 55 at 2453,2668: 608), crossing it again
    and again at angles no crossing can be built at. What is laid first is part of the land of what is laid after it: a piece of a
    track inside the two beds of a road and within 17° of its direction costs `RL_SIDE` a cell (the land itself costs 10, at most 50),
    a piece that crosses at a greater angle nothing. The same test counts the runs of four points and more (a ceiling that only falls).
  - *A track crosses a road at 30° or wider* (`Rail.square`, worlds since `RL_SIDE_GW`): a price cannot turn a piece too short to be
    bent, and a crossing at 13° is a run along the road by another name: the track is in the bed of the road for a hundred cells, a
    road that must go over it needs its flat piece all that way and came into its town 9.6 cells over the gate (seed 226864369 town +
    sea at -641,-3710, found by `tools/gatelevel.test.mjs`). Where a piece of the plan crosses a road sharper, the track turns aside
    before the road, crosses it at 40° and turns back (two points, by the measure of `Rail.rmin`); where the crossing lies by a corner
    of the plan, or is made only by the rounding of a corner (a piece beside a road, the next one across it), the corner goes and the
    two points stand between its neighbours. The way is drawn anew only where that leaves fewer sharp crossings and keeps what the
    way went round (`Rail.kept`). Tests: `tools/rail.mjs test` (unit checks on a made road; the sharp crossings of 19 worlds against
    a ceiling that only falls), `tools/gatelevel.test.mjs`.
  - *What a road is does not depend on what was asked before*: the roundabout islands of a road (`Xing.isls`) are the same before and
    after its profile, and a route takes the islands of every road it uses, also of a fork's greater road (`Navi.build`, `join`).
  - *A village's streets are one net, and a footpath that comes to a village ends on a street* (`Vill.grow`): pieces of the street net
    are joined by lanes, shortest first (Kruskal's order); footpaths are traced in as lanes.
  - *A search of a generator ends by its own form: every pass makes the problem smaller, and with nothing left it answers "none"*
    (`Rail.make`): the passes that leave a town out of a loop go on only while there is a town to leave out; a line of one town that
    cannot be served turns to its next side (four at most), then the region has no loop. A loop that waits for "no change" with nothing
    that must change is a world that never comes up: the one town of a region was left out, the next pass found no town, kept the last
    line and asked again for ever (seed 20261146, Gordane: the start screen stayed for 25 minutes; fixed in build 487).
    `tools/ways.test.mjs` (`passes`) counts the passes of every region of four worlds, `tools/rail.mjs test` walks the world it hung on.
  - *A road that ends at a village has a street up to its very end, whichever plan drew the village* (`Vill.grow`, `VIL_IN_GW`, gw 82):
    an arm of the main street sent to a road may stop where it meets another street, and a way in traced from the rim may find no first
    step; after every plan type has drawn its streets, a lane winds from the nearest street to each road end that none reaches (Porto
    Sole, seed 20261139: a car left the road and crossed 110 cells of open ground to the nearest street).
  - *A footpath crosses a road level with it or with room to walk under (FP_CLR, 3.2 m), and goes round roundabout islands*
    (`Span.fx`, `Span.apply`, `Roads.walk`). *Room is a structure, not a difference of two numbers* (`FP_ROOM_GW`, gw 89): a footpath
    keeps its own height at a road or a railway only where the upper of the two is on a deck or the lower one in a tunnel there
    (`Span.over`, `Span.bore`); two lines that both lie on the ground cross on each other however far apart their profiles are, and the
    footpath is held at the line across its whole bed (a footpath 16 cells under a railway embankment cut a trench through it, seed
    31337 by the cliff and the sea at -2826,1599; found by `tools/seam.test.mjs` as two ports at one place of a border).
  - *A footpath lies on the ground as it is made, and a footbridge cuts nothing that was laid* (`Span.fprof`, `Span.lay`,
    `FP_MADE_GW`, gw 104): the heights of a footpath are read from the ground as the settlements made it (`Span.gnd`, the reading
    every road has), so a path into a settlement stands on its ground and keeps no bridge over water the settlement filled; and the
    land "under a deck" is cut for a footbridge only where it is land, never where a way lies on the ground. Before, a path into a
    town that had filled a strait kept its plank bridge at the water's level 14 cells under the town, and the cut under that deck went
    through the bed of the road beside it and the town's street: road and street under water (Ocean Park, seed 1034294781 at
    2682,5456; found by the towns critic as `town.wet` and `town.step`). `tools/footmade.test.mjs` walks every footpath of 8 worlds:
    no point under made ground, no road cell beside a footbridge below its road.
  - *A settlement knows every road that ends in it, whoever lays the road* (`Roads.into`, `Edge.gates`, `AIR_GATE_GW`, gw 104): the
    roads between the settlements, the spurs of the home street, the road of a station and the road of an airport are all asked for
    by the whole extent of the settlement, and each is a gate a street of the plan runs to. Before, the roads of airports were asked
    for round the centre of the settlement only, where the box of no such road reaches: no settlement of any world knew the road of
    its airport, the road ended at the edge and no street came to meet it (12 of 12 roads in 12 worlds were not gates, 8 had no
    carriageway within 40 cells; the way to the airport of Porto Sole, seed 567378838, crossed 122 cells of yards and stopped at a
    fence, found by the reach critic as `reach.cut` and `way.off`). `tools/airgate.test.mjs`: every road of an airport that starts at
    a settlement is a gate of it and has a carriageway of the plan within 12 cells of the place it comes in.
  - *A road that ends at a settlement is brought in by a street that reaches it, whatever else the plan lays out* (`Vill.grow`,
    `Weave.grow`, `Estate.parcels`, `GATE_IN_GW`, gw 104). Three plans lost that street. A village that is one estate sends each
    road round its wall to the gate: that way went by six points (the end of the road, the corners, the gate) and asked the land as
    nature left it, so a road that came in on its own embankment over a pond, or a corner of the wall on a bank, left no way round
    and the lane ended at the wall; now it is the cheapest way over the land on a grid of 8 cells, the wall and the rim closed, land
    off the village's level dearer by how far off it is, the earthwork of the road counted as ground (a weighted shortest path:
    Galin et al., Procedural Generation of Roads, 2010). An estate beside the streets of a village cut back the lane a road came in
    by: a way in is no side lane, the estate stands beside it. A town gave a road to the axis of its plan on that side and then
    did not build the axis (beside the avenue of the road from home) or built it short: a road counts as brought in only by a way
    that reaches it, else it winds in by itself. Counted over 48 worlds before: 11 of 1282 roads into villages and 1 of 742 into
    towns ended with no street. `tools/gatenet.test.mjs`: the carriageways of every plan in pieces, every road gate within 12 cells
    of the biggest (12 worlds, 640 roads: 5 off before, 0 after).
    The ways out of a core must hang together, whatever breaks between them (`WV_LINK_GW`, gw 155): the avenues of a star meet on the
    street round its square, that street breaks off at water, and in a town founded on a river's bank three of four roads were dropped
    with their half of the town (Zlatava, seed 933894223). The way of such a road is led on from its inner end to the network, round the
    square and over the water where there is no other way, so the town stands on both banks.
  - *The platform of a station is whole* (`RL_WHOLE_GW`, gw 146). What is decided about a line in two steps keeps what the first one
    decided: a station is placed off the roads (`Rail.slide`), then the line goes round what it cannot meet. The corner of such a way
    round fell into the middle of a platform, and the station stood 212 cells from its place, a road under its train (seed 6). Now a
    town whose platform is in the way leaves the loop (a loop of one town turns to its next side first), and a station found just clear
    of a road stands at the point of the line off the road. The railway of a town belongs to the town: a loop of another region that
    only passes by goes round it so wide (`Rail.wideR`) that the two cross where both had the way to part by a storey (`Rail.xhold`;
    seed 55: 13 cells of climb for a storey of 24, a step of 56 cells in the track). Railways ask one another in three layers and in no
    circle: a draft asks nobody (`Rail.draft`), a first railway asks drafts (`Rail.first`), the last one asks first ones (`Rail.loop`).
    Tests: `tools/railwhole.test.mjs`, `tools/rail.test.mjs`.
  - *A way of a settlement crosses the bed of a railway whole* (`Rail.keep`, `RL_LANE_GW`, gw 143). The bed of a line and 8 cells
    beside it are kept free of houses, shops and car parks after the plan is laid; what was spared was the street and the pavement of a
    town only, so the lanes of a village and the marks of a street were rubbed out where the line crossed them, and a road that came
    in beyond the line ended at the rails (9 of 366 roads into villages of 12 worlds, 0 since). Held by `tools/gatenet.test.mjs`.
  - *What a city brings with it keeps off the home street, and the road from the street fits where it goes* (`Settle.geoSite`,
    `Settle.linkOff`, `Terr.mkLink`, `RING_OFF_GW`, gw 117). A settlement kept off the home street by the radius its place was chosen
    with; a city then grows by its wider streets and lays its ring further out, with the bed and the earthwork of a class 3 road, and
    none of that was counted. The ring of a city beside the street ran along it, and its embankment or cutting buried the carriageway
    (9 of 44 cities in 40 worlds, the land of the street up to 53 cells off its level; seed 880612074: eight destinations cut by a step where the
    embankment ended at a bridge). Now a city stands off the street by its ring with the earthwork, which comes no nearer than the
    edge of the street's level band; a city the land refuses at that spot looks a little further out before it gives up and becomes
    a town. The road from the street to a settlement is held to three things: it climbs no steeper than its class may (`LINK_U`), it
    reaches a city at the level of the ring, the climb ending before the ring's bed, and it passes no other settlement; a city the
    road may go to stands as far off as that climb needs where its cell has the room. A place the road could reach only otherwise is
    left to the roads of the network (5 of 29 such roads in 40 worlds were too steep, one had a step and one ran through a village;
    25 of the 29 stay). A road with no room for the long level run of `RD_FIT_GW` still comes to a city on the level from before its
    ring: with the three steps a short road had, it climbed the skirt of the city under the deck of the ring, and the slab of the deck
    stood across it (seed 4242 with a river and mountains, city Chiang Nan: a wall 4 cells high at -2345,-327, the city, its airport
    and its station cut off; 8 of 14 places reached, 11 now).
    `tools/ringhome.test.mjs` walks the road from the axis of the street.
  - *Two places a road joins lie no further apart in height than that road can climb* (`Settle.band`, `Settle.lvlWay`,
    `Settle.earlier`, `LVL_GW`, gw 117). A place took its level from its own land alone; the road between two near places was then
    asked for a climb it had no way for, and answered with walls (seed 99, the cities Isby and Norrstad: rings 238 cells apart, 26
    cells of height on 38 cells of way, a roundabout between two walls). The law is the one the roads check their own work by:
    `|yA - yB| <= LVL_K * slope of the road's class * (the way from centre to centre - what each holds level round itself)`; a
    place holds level its disc and 30 cells, a city its ring with the bed; nothing is asked where the way is long (`LVL_FAR`: a
    road has the room to lengthen for its climb). *Who gives way is decided by an order every device knows*: the cells in four
    colours, a cell after its neighbours of a lower colour, so the later place of a pair takes a level within the law where its
    own land is near that level, and where it is not the spot is not its spot: another spot of the cell, a smaller place (a town
    has no ring to hold level), or none. 22 of 95 near pairs in 40 worlds broke the law (by up to 112 cells of height); none of
    87 does. *A law laid over a choice takes candidates away and gives none*: a spot is judged at the level of its own land first,
    then at the level the law moves it to; judged at the moved level alone, a spot the land had refused came back as a village
    with no ground to build on and no road (seed 1567756680, Isby at -3677,2454, found by the critic `town.empty`).
    `tools/ringhome.test.mjs` (level, ground: every place of a near pair has a building in its plan), `tools/xing.test.mjs`
    (`SEEDS=99`: the clash at the roundabout is gone).
  - *What the network brings to the border of a settlement, the settlement takes over there* (`Weave.grow`, `FOOT_IN_GW`, gw 117;
    `Edge.gates`). A line of the network ends at its gate; from there on the way is the settlement's, and a way that ends at the
    gate with nothing behind it is a defect of the settlement, whatever the kind of line. A footpath ended 14 cells inside the disc
    of a town; a town that grew levels the ground of its streets and blocks alone and its plan paints nothing off that ground, so
    of the path the plan ran on from the gate only the last run on level ground was left: 39 of 114 footpaths in 16 worlds stopped
    at the edge of their town, up to 260 cells from the first street, and the navigator crossed that land in a straight line (seed
    20261140, North Harbor at 887,-1936). A village has brought its footpaths in by a lane since `VIL_NET_GW`; now a town does it by
    the search that brings its roads in (`way` of `Weave.grow`: Dijkstra over the land, with many goals: the street that is the
    cheapest to come to, round the estates), levels the ground along the way, the plan paints it as a path and names its pieces
    (`P.fp`), and the navigator counts them among the ways of the town (`Navi.tg`). **Applies to** every kind of line that comes to
    a settlement (a road, a railway, a footpath, a canal later): it adds its taking-over where the roads have theirs, never a line
    that stops at the border. `tools/footgate.test.mjs` starts at every gate of kind `foot` and wants a street among the ways of the
    plan that hang together with it (0 of 118); `tools/navi.test.mjs`: no route leaves the network inside a grown town (2 known
    before, the ratchet is at 0).
  - *A place takes the land its cell offers: its size is tried from the largest down* (`TOWN_LAND_GW`, gw 117, `Settle.geoSite`).
    A cell of the lattice holds one place. A city fills its cell (a disc of up to 712 cells and a skirt of 96 in a half cell of 800);
    a town used a radius of 336 to 484 where its cell gives 600 and more, and when the houses got the room people need (`ROOMY_GW`)
    the same ground held 43 % fewer residents. Anton chose (2026-12-04) more land for the towns over more storeys. The size of a town
    is tried at 1.35, 1.18 and 1 times the size its dice give and the first the land takes stands: the land refuses a size as it
    refuses a spot (the flat share of the ground, the water, the levels of the places beside it), the last size is the one the town
    had before, so no town is lost, and the first keeps the largest town under the largest city. A village reaches as far as its
    cell lets it already (`Settle.vilR`); a city has no land left in its cell, its residents come back when a city may reach over a
    border. 12 worlds of 9 cells: the towns held 1784 residents before the roomy houses, 1091 after, 2314 with the rule (22 towns,
    12 of them larger than a town was); all places 4677, 3047, 4245. `tools/townland.test.mjs`: every place inside its cell, no
    town under the least, a third of the towns and more larger than a town was, the towns hold what they held before the roomy
    houses, all places 0.88 of it (a floor that only rises). Since `VERN_GW` the villages and the towns answer each for their own
    share (0.85 and 0.82): blocks of flats in nine of 29 villages had held 891 of the 1386 villagers, and hid what the towns lack.
  - *A thing of the street stands at the kerb it serves, never on a carriageway* (`STOP_KERB_GW`, gw 117, `Settle.plan`). The
    stops of an avenue stood at two fixed places along it and the stop of a street where its middle cell was pavement; where another
    street joins there, the glass back of the shelter stood across the mouth of that street (seed 1950325096, town São Real, the
    stop at 1020,-931: the way to two places and the station cut). A stop now looks along its street for the nearest place where
    its whole footprint and the kerb before it are free of a carriageway, and is left out where there is none. The critic
    `town.stop` (`tools/critics/towns.mjs`) and `tools/busstop.test.mjs` walk the footprint of every stop: 3 of 62 on a
    carriageway before, 0 of 58.
  - *A place that levels the land holds the road that enters it, and stands where that road can reach* (`Air.find`, `Air.held`,
    `Span.prof`, `Xing.pin`, `AIR_RD_GW`, gw 89): the field of an airport stands at the height of its town (it could stand up to 14
    cells over or under it, further than the road between them can climb in its length), and its road is pinned at that height as far
    as the pad of the field reaches. Before, the profile of the road knew nothing of the pad: `Air.pad` levelled the land after the
    road was laid and cut it down (27 of 57 airport roads of six worlds were built off their profile, 11.9 cells at most; at a border
    the road stood at 120 over a column of 109.9, seed 20261129 at -1600,4107).
  - *A crossing never moves a track beyond its band, however it is decided* (`Rail.junc`): a road held at its town's level that the
    track can neither go over nor under within `Rail.slack` crosses it level, over water too (the track went 24 cells up over a road
    out of Österdal beside a level crossing of the town's ring road, and the station was not level).
  - *Two holds that touch do not make a step* (`Span.hold`, `SP_TOL`): bands of holds that miss each other by no more than half a
    cell meet in the middle; only holds that really cannot both be met go to the nearer one. No track has a step steeper than twice
    its grade (a train follows the line as drawn).
  Tests: `tools/ways.test.mjs` (every rule, each with the old world it caught), `tools/rail.mjs test` (no known list: any fault or
  steep step fails), `tools/navi.test.mjs` (outside the towns that grew: no route off the net, no car on a walker's way; inside a grown
  town the routes that cross the bare plan are counted by the one ratchet left, `TOWNS`: 2 routes of a walker to a footpath no street
  meets yet).
- **A thread is counted at what it measurably holds, and lives in its page's memory class.** How many workers a device gets follows
  the cores and the memory a worker really costs (its heap, buffers and thread after the `cold` scenario, measured in Chromium), never a
  guess: counted as 400 MB, a worker never reached a phone, which then made every column, far tile and town plan on its main thread. A
  worker takes its page's budget with the land, so the caches of a small device are small there too and its tiles stay the same bytes;
  a page that died for memory starts with a smaller budget and so with fewer workers. Before an optimisation is built, its gain is
  measured: a generator-only worker script would have saved ~8 MB of a worker's 29–40 MB. Tests: `tools/wcount.test.mjs` (the table of
  devices, more memory never means fewer workers, a small worker's caches and bytes), `tools/wcost.bench.mjs` (memory and the `cold`
  times with an iPhone's profile).
- **Whatever is kept is weighed, bounded and let go with its world, on every thread.** A phone kills the page for the memory of the
  whole of it, and the game's budget (`Mem.mb()`: buffers of the graphics card, columns, models, render targets) saw less than half:
  on a phone's profile the page and its one worker held 130 MB more at the start and 210 MB more after 25 minutes of flights, the far
  map and a taxi (the caches of the terrain and the roads, the plans and the woven records of the towns, the lots of the street, the
  kernels, the text of the game), and the pages that died did so at any counted sum. The rules, each with its test in
  `tools/leak.test.mjs`:
  - *Weighed.* A module that keeps something whose size grows (a cache, a list, a kernel's memory) has a line in
    `src/game/97_mem.js` (`Mem.reg`) or is weighed inside one. The same lines run in every worker, which answers with its sum
    (`LodPool.ask`); `Mem.js` and `Mem.wk` stand in the Memory row of the menu and in a `mem` line of the log once a minute, so a
    report of a page that died names who was big. A worker inside its share of the budget does not steer the quality (the quality gives back
    only what follows the reach; a constant in its sum would blunt it), what it holds beyond the share does (the rule after this
    one). Part `count` holds the own count within 35% of what the browser says.
  - *The count keeps its own pace.* A measure is taken as often as its reader reads it, never as often as the frame comes: the
    readers of the count read once in five seconds, so `Mem.step` goes round the parts once in `Mem.round` (5 s), one part at a
    time, and the frames between pay one comparison; only the first round after a start goes a part a frame. Weighed a part a
    frame, the parts that walk what they weigh (the lots, the far tiles, the plans) were walked six times a second: 1 to 6% of the
    main thread's work by scene and megabytes of garbage a second. The same holds for any gauge added to a frame: its period is
    its reader's. `tools/memcount.test.mjs`.
  - *Bounded.* A memo keyed by a place has a size above which it starts over; a memo keyed by a body is a `WeakMap` (a `Map` kept every
    townsman and vehicle that ever came near a ball); a cache sized in bytes takes the device's class (`Mem.small()`). What follows
    the land a worker has made has one bound for all of it: over `WK_CAP` MB a worker, the lands are dropped there and told again
    (`LodPool.renew`), so no cache is left pointing at half of an old land, and an answer about the land as it was told before is
    dropped by its number (`pid`) instead of being read with the new palette. What is a pure function of the seed and big (the
    ground record of a settlement, `Vill`/`Weave`: 60-200 KB each) is bounded by what is in use, not by where the player has been:
    above `ST_KEEP.n` records, one unread for `ST_KEEP.age` seconds and without a built plan is let go and made again, the same, when
    asked (`Settle.trim`, part `ground` of the test).
  - *Let go with its world, on every thread.* The rule of `Land.free` (nothing global keeps a land that is gone) holds in a worker too:
    `drop` there forgets the plans and the flow that point at the land (`LodPool.wfree`, `held()` counts what is left: 0). A
    WebAssembly memory never shrinks, so an instance lives exactly as long as what it serves: the light kernel is one per volume
    (`LightW.get`), the lava kernel one per flow, the kernel of the blasts (`BoomCore.kern`) from the first charge to the end of the
    last job: the box of a strong charge is tens of MB of scratch, and staged in the core that keeps the cold columns it stayed for good.
  - *The text of the game is ASCII* (`ascii` in `build/build.mjs`): a browser keeps a script's text for the life of the page and of
    every worker, one byte a character only while all of them are Latin-1.
- **One budget for all threads: a bound follows what is in use, and what is not in use is given back.** A phone at its best quality (a
  view of 12 km) was ended by its system after its one worker had grown to 161 MB by the game's own count, 200 to 500 MB by the
  browser's, while the page itself stood well inside its budget. Three causes, one rule each (`tools/wkmem.test.mjs`, parts 7-8 of
  `tools/poolwatch.test.mjs`):
  - *A bound by age is no bound for a thread that reads everything inside that age.* A worker makes the far tiles of every ring of the
    view; on the way it read the ground records of 1,092 settlements (31 MB) and filled the buckets of 629 road cells (21 MB), all
    inside the 90 seconds after which a record may go. A cache that follows the view has a weight to stay under and lets go by last
    use: after every piece of work a worker brings each back inside its part of the share (`LodPool.wtrim`, `Settle.fit`,
    `Roads.fit`, and `Terr.karstFit` since the endless caves: 400 cells of 120 KB were 47 MB; the sums are kept as things are made, nothing is walked while they fit). What it needs for the next tile is what
    it read for the last one, so the cost is a few per cent of its time. All are pure functions of the seed: a worker that keeps
    next to nothing makes the same far tiles byte for byte and the same columns (part `same`).
  - *A cap is a part of the device's budget, never a constant, and a restart is the last resort, not the bound.* The one bound used
    to be a renewal of the worker's lands at 45 MB on any phone; a long view needed more, so the lands were renewed every two
    minutes for ever, the region was planned anew each time, and the worker stood at 110 MB in between. A worker's share is
    `WK_CAP.part` of `Mem.budget` (`Mem.share()`: a page that died for memory gets a smaller one with its smaller budget), and what
    the workers hold beyond their shares weighs on `Mem.over()` like anything of the page: the reach of the view is what fills a
    worker, and the quality is what takes the reach down (parts `bound`, `budget`).
  - *What is too large for a kernel runs in JS.* The memory of a kernel has a limit (`MAX` of the lava kernel); a volcano wider than that
    threw an error and had no flow at all. A caller asks the limit first and takes the JS twin beyond it. Test: `lava`, part 5.
  - *What serves nothing is let go at once.* The kernel of the lava flow (23 MB) lives while the lava moves: with the picture of the
    step wanted the page asks nothing, and once the flow has set (17 hours of every 24) the simulation goes on the thread that ran
    it (part `lava`; the page used to ask for the same picture twice a second and the worker kept the kernel for the answer). A
    pool with nothing to make for `WK_CAP.idle` seconds has its lands renewed (53 MB by the browser's count afterwards, against 200
    to 350), but only while the budget is over `WK_CAP.tight` full: a renewal is paid for by whoever needs the land next (the
    region planned anew, columns and far tiles late: animals fleeing a blast stood in the air for their ground), so giving back is
    done at the price of nobody where there is room and at that price only where the page itself is the other price
    (poolwatch.test, part 8, both sides). And the workers rest with a hidden page whose world stands still (`LodPool.nap`): a suspended page collects no
    garbage, a system ends the hidden pages that hold the most, and the workers are the part that is had again for nothing, started
    by the first land that needs them when the page is shown.
  - *The budget sees the whole count.* Two visits of one phone (builds 664 and 665, the sharpest picture chosen) ended without a
    goodbye with the page's own sum at 246 and 248 of its 260 MB: inside the budget, so nothing was ever taken down. The budget
    counted what the quality gives back (the picture, the reach of the land); JavaScript on the page and the worker held 30 to 130
    MB beside it in the same visit, and by the sum of all three both visits ended at the highest sum they had reached (337 and 357
    MB; every moment lived through was under 340). The whole count has a bound of its own, `MEM_ALL` budgets, and `Mem.over()` is
    the fuller of the two: the picture alone against its budget, or everything counted against the bound of the whole (part
    `whole` of `tools/slim.test.mjs`: the two states the phone ended in read over, the states it lived in do not).
  - *A step is weighed before it is taken.* The pixels of the picture move in whole steps of the screen (k screen pixels a game
    pixel), so one step of the quality can ask for every texture of the picture's size at once: on a screen of 1320×2388 the step
    to its own pixels is 47 MB, and the rule "no step up above 85% of the budget" looked at what was held, not at what the step
    would add; taken at 84%, it stood at 97%, and both visits ended seconds after it. A step up asks first
    (`Quality.fits` → `Render.cost`: the targets and the canvas exactly, the passes of the picture's size by their pixels,
    `Mem.over(more)`): one that would not leave the count under `Quality.QFIT` is not taken, and the smaller step is tried in its
    place (part `step`: the same step refused with 60 MB of room and taken with 140). Whatever grows in steps is asked what the
    step costs before it is taken; a rule that reads only what is held is always one step late.
  - *A buffer is as large as what it shows.* Of the textures of a phone 56 MB were two buffers of the size of the largest case,
    held at any quality. The canvas had the screen's pixels while the picture had a quarter or a twenty-fifth of them, and the last
    blit did the stretching: the canvas now holds the game's pixels and the browser stretches it (`image-rendering: pixelated`,
    held by the lower left corner, a whole number of screen pixels a game pixel; 25 MB → 6 at two screen pixels a game pixel, 1 at
    five). Only a pass that draws finer than a game pixel takes the screen's own pixels and gives them back (`Render.fine()`:
    the lenses of a phone viewer, an instrument looked through). The window of light was 160×128×160 cells on every device, ten
    bytes a cell: a device of a small budget takes 128×96×128 (`LV.small`, 31 MB → 15) and moves it twice as often, so its edge
    is never nearer to the player than in the large one, on foot or in flight (`Land.lvo`, `Land.lvm`: 32 cells, as far as the
    light of the sky spreads; parts `canvas` and `light`).
  - *A report of a visit names its world.* Neither report could be visited again: the place was in it, the world was not. The
    log keeps the code of the world last played in and the player's choice on the slider Resolution ↔ FPS (`Log.world`, the
    `world:` line of a report; `tools/log.test.mjs`).
  - *A report of a visit says how the visit began.* Later reports ended six to forty seconds after their start with the count far
    under the budget: what such a visit holds is not what ended it, and what was in the tab before it was nowhere in the report.
    The log keeps the kind of navigation that began the visit, which page of its tab it is, and how long after the last record
    of the visit before it and how that one ended (`Log.born`, `Log.how`, the `start:` line; `tools/log.test.mjs`, 3b and 4).
  The hunt itself: `tools/leak.soak.mjs` (rounds of play measured through CDP; `PHONE=1`, per-worker rows, `WHO=1` for the holders at
  the end), `tools/heapdom.mjs` (what a module retains alone, in a page or a worker) and `tools/heapbig.mjs` (every buffer by its
  nearest holder, `ALL=1` for every byte: what is shared and so retained by nobody alone).

### A meeting is settled by needs and forms

**Rule.** Where the things of two makers of the world meet (the land and a place, a tree and a wall, a crown and a way, a road and
a slope) the meeting is not decided by who draws last, nor by a zone one of them keeps for itself, nor by cutting both down to half.
Each maker says what it **needs** there, as narrowly as its use is: who passes and how high, the light of a wall, the way out of a
door, firm ground, soil. Each has **forms** it can take, the richest first. `Meet.settle` (`src/game/33_meet.js`) takes the pair of
forms that leaves every need of both whole and asks the least of the side that gives most (the least `max(i, j)` of the two ranks,
then the least sum): no side gives up a form the other could have spared it, and the answer is the same whichever side is named
first. A meeting no pair of forms settles is counted (`P.meet.unmet`) and held under a ceiling by a test; nothing is dropped
without a word. This is the integration of M. P. Follett ("Constructive Conflict", 1925), as against domination and compromise:
look behind the demands for the needs and find what serves both.

**Why.** Each maker was right alone and blunt at its border. Levelled ground forbade every tree, bush and blade of the land's own
generator, so a town was a desert of nature that planted its own trees from a list of species of its own; a tree that met a door
or a wall was deleted by a filter; every way kept the air over it clear to the height of a bus, a footway too. In six worlds the
levelled open ground of the towns held no plant cell of the land at all.

**What is under the law now** (`MEET_GW`, world version 124):
- *The land comes into a place.* The trees and the undergrowth the land has for the levelled ground of a place are the land's own
  lattice, species and sizes (`Terr.small` / `Terr.under` with `town`: the same function that grows the wood beside the place, an
  open-grown tree here and there, `MEET.dens`). The last step of a plan (`Meet.grow`) lets each in by its forms: as the land grows
  it; a few steps aside; with its crown brought within its room to the nearest wall (`Meet.fitH`); as a bush. A fallen trunk and a
  stump are of the untended wood and stay outside. They join `P.trees` (`wild: 1`) and `P.und`, so everything that reads the trees
  of a plan (the walkers' maps, the far tiles, the shows that look for open ground) knows them with no path of its own.
- *The ground cover of the land grows on the ground of a place* that takes it (`Meet.need(v)[2]`: open ground, yards, parks):
  `Settle.keep` marks those cells and the wild loop of `Land.gen` runs on them, levelled or not.
- *A way is kept clear as high as who passes on it needs*: a footway and a path of a town to `MEET.walk`, a carriageway as before
  (`Meet.need(v)[0]`), so the crowns of the land's trees close over a footway.

**Applies to** every new meeting of two makers, and to the old ones as they are touched: state the need in the table (or as a
record both read, see the borders above), give the thing its forms, and let `Meet.settle` choose. A check of the kind "nothing of
theirs within N cells of mine" or a filter that deletes what is in the way is the old way. Still to be brought under the law: the
trees a place plants itself (their own filters), street trees in pits of a wide footway, the fence of a yard round an old tree.

**Tests.** `tools/meet.test.mjs`: `law` (a thousand drawn meetings: the pair taken leaves the needs whole, asks the least of the
side that gives most, is the same from either side, none where none exists; the case where each side's first form fits only the
other's last takes the middle pair; the table knows every kind of ground; a tree is cut exactly to its room), `world` (the places
of six worlds: every tree and bush of the land stands on ground that takes it, off every way by what the way needs, out of every
way out of a door, its crown within its room, apart from other trunks; the land does come in; the share with no form stays under
`UNMET`; a plan made twice is the same; a world of the version before has none of it).

### A meeting is a search by interests

**Rule.** A maker of the world is described by its **interests**, never by the cells it takes: what it cares about, each as a
measure from 0 to 1 that the code computes (soil on its own patch, the crown its species grows, headroom over a way, a trunk off a
wall, a climb its class drives). It also has **patterns**: named moves it can make (aside, lift, slim, bend, terrace, pier). Where
two makers meet, `Meet.seek` (`src/game/33_meet.js`) starts from the variant each would have alone and tries the moves of both by
steps, coarse to fine (a compass search, Hooke and Jeeves 1961); a step is taken when it leaves the interests better off by
leximin (the least satisfied first, then the next: the egalitarian solution of bargaining theory), and the search ends when every
interest is whole. That end is an **integration**: a variant neither side had on a list, under which nobody gave anything. A
variant under which a side still gives something is a **truce** and is counted as one; a meeting with no variant the place can
live with stays **open** and is counted by the interests left short (`P.meet.open`, such as `crown+walls`). The open meetings are
the order book of new patterns: a pattern is invented outside the game (by a person or a model), written as one more move, and
every world gains it; no intelligence runs at a meeting, only the search (Alexander's pattern language as the library, the search
as the hand that applies it).

**Why.** A list of forms (`Meet.settle`, version 124) can only pick what somebody listed: of 675 trees of the land that came into
24 places, 173 came with their crown cut to the room there was (a compromise the list called a form), and a crown over a way was
simply cut by the way's headroom. Anton asked whether integration is possible without an intelligence at every meeting; it is,
when the sides state interests instead of positions and the meeting is searched.

**The cast.** `tools/meet.cast.mjs` describes every maker (the land, trees, the woods, a place, roads, spans, junctions, railways,
ports, the seaway, airports, the works) by interests, each naming the function of the game that measures it, by the patterns it
has, and every meeting of two makers by how it is settled today: `seek`, `forms` (a rule picks from listed kinds), `order` (the
earlier maker stands, the later goes round) or `ban` (a zone). `node tools/meet.cast.mjs` prints the table: the bans and orders
are the work that is left, with the third variants worth a pattern beside each. A new file that makes a part of the world is
named by a maker of the cast, or the test fails.

**Under the search now** (`MEET2_GW`, world version 125): the land's tree and a place (`Meet.grow2`). The tree: soil, crown. The
place: ground, ways, walls, head, light. Patterns: *aside* (anywhere on its patch of the lattice is as much the tree's place),
*lift* (the crown carried up on a clear stem over the headroom of the way under it, as street trees and the trees of a closed
wood grow: `t.he`, the crown's own height, `Sp.skelW`), *slim* (a younger tree: the one move that costs an interest). In the same
24 places: 572 trees, 547 whole, 25 a truce (8 younger), 43 with a lifted crown, no crown cut by a way; of the meetings whose
own point is soft ground 3.9 % stay open. A tree whose own point is paved is a meeting too now (322 of them, 115 settled), where
the version before did not ask.

**The trees a place plants** (`MEET3_GW`, world version 126). A place used to plant by drawing points and refusing a point with a
house within 5 cells, a way within 3, a field, a door, another tree; later steps deleted trees that stood in what they made. Now a
drawn point is a proposal (the species of the place's tradition, its height, how far it wants the next trunk: `t.ap`), and the
proposals are settled by the same search when the plan is whole, before the land's own trees: `Meet.grow2(…, own)`. One more
pattern: a tree of a pocket of a paved way stands in a *pit* (`t.pit`: the paving of a footway or a square takes a trunk). In
the same 24 places: 3715 planted trees, 3639 whole, 2045 aside, 169 with a lifted crown; 1243 proposals stay open, most by
`crown+walls`. The record is `P.meet.own`. A wall is where a building stands (the footprints of `P.bld`), whatever the ground
under it is called: a house on a lot of yard ground took a planted tree inside it while only the mask was read
(`tools/gen.test.mjs town`, things outside the buildings).

**The pattern kin** (`MEET4_GW`, world version 127), written for the open meetings `crown+walls`: where no variant of a tree
leaves the place whole, a tree of another species of the same land (of the place's own list for a tree it plants) is weighed, the
widest first, and comes in when everything is whole (`kd: 1`). The land's interest is its cover by its own flora, not this
species at this point; no crown is cut. In the 24 places: planted trees 3715 → 4046 (359 as a kin), open proposals 1243 → 912;
trees of the land 559 → 589 (34 as a kin). This is how the library grows: an open signature, a pattern, a number.

**A tree of the open land and the way beside it** (`MEET5_GW`, world version 129, `Meet.road`, asked by `Terr.small`). Before it the way won twice: a
ban kept every trunk off its verge (`Terr.clear`), and the air it keeps (`_kp` of `Land.gen`) cut off whatever part of a crown
hung over it, so a tree beside a road stood with half a crown. The interests: the way wants its air clear as high as those who go
along it need (`Roads.over`: the surface and `KEEP`, a walker's headroom over a footpath, the bed of a railway as a road; a way in a
tunnel keeps none) and its verge free of trunks; the tree wants soil on its own patch of the lattice (`Terr.takes`: every
condition `small()` asks of its own point) and its whole crown. The patterns: aside (within its cell of the lattice, so the
spacing of the trunks holds), lift (the crown carried over the way on a clear stem, up to `MEET.over`: an avenue, the closed roof
of a wood over its road), slim, kin. `t.rd` tells how it was settled (aside 1, lift 2, slim 4, kin 8). Where no variant leaves the
way whole the tree stays as it was and the way cuts its crown: an open meeting, counted by `tools/meet.test.mjs` (`PART=ways`,
ceiling `CUT`), never a tree taken away. Six worlds, 7331 trees: 26 of 117 crowns over a way were cut by it; now 18 trees stepped
aside, 9 carry the crown over the way, none is cut.
The trees are the same asked in any order.

**The houses of a place meet each other** (`MEET6_GW`, world version 130). Before it a wall was decided by its own house alone
and a lot by the order of placing: the end of a row was blind whether a neighbour stood there or not, a house kept its windows
against a wall that came later, and two lots stood as near as their yard rings let them, with a crack between two walls with
windows. The interests of a house towards its neighbour: light before its windows (`MEET.light` cells of air), a wall shared
where they touch, its door on its street, a lot as wide as its type. Two steps, both by the law:
- the lot (`place1` of `Settle.plan`): `Meet.seek` over the slide along the street and the width on each side. Each side wall is
  whole when it is joined to the neighbour or a yard of light apart. Patterns: aside, join (the lot takes the crack for a room),
  slim (a narrower house, at most a fifth: a truce);
- the walls (`Meet.walls`, the plan's step 'walls', when every building stands, so no order decides): two buildings that touch
  share the wall (party: blind on both sides), a blind wall with air before it has its windows (open). A wall with a neighbour
  nearer than its light is short: an open meeting in `P.meet.walls` (`{ wall, whole, party, opened, short }`).
In the 24 places (`tools/meet.test.mjs`, `PART=houses`, measured from the buildings, ceiling `SHORT`): 23 walls kept windows
against a neighbour they touch and 50 were blind before open air, now none; walls short of light 310 → 110 of 2446; homes 411 →
405 (lots moved, the greedy order after them changed). With the larger cities the price grew to one house in forty, for the places the
streets are asked at are fixed and the room had moved: since `MEET_ROOM_GW` a lot of a town that does not fit slides along its street to
the room, up to `MEET_ROOM` cells, and stays only if its front keeps the most street and its sides and its back are whole. The light of a side is asked along its whole length
(three places of it missed the corner of a neighbour: 120 of 171 short walls were sides): in 24 worlds one house in fifty more, and
walls short of light 5.4 % → 4.2 %. Open: the backs and corners of lots (back yards as one green, a court),
a window into a window, the sun side.

**Tests.** `node tools/test.mjs meet`: `seek` (a third variant is found where the stem's place alone has none; leximin; the order
of naming; the cap; 300 drawn meetings never end worse than they start), `world` (every tree leaves ground, ways, walls and
headroom whole; whole + truce = trees; truces under 10 %, open soft meetings under 5 %; the open ones listed by interests),
`cast` (every interest and every meeting names a function the game has; every maker file is in the cast).

**What a law costs is told by one world made twice**, with the law and without it (`without` in `tools/meet.test.mjs` closes the
gate for the second world). Never by a world of the version before the law: it differs from today's by every later version too, and
the law answers for them (the fields that took woods read as trees lost to the ways, the villages of a country, fewer and larger
houses, as homes lost to the light of the walls).

### A seam is a band, not a line

**Rule.** Where two makers of the ground meet, two biomes, rock and turf, a water and its shore, an earthwork and the hill it was cut
from, there is a **band** where both stand. A threshold (`climate > t`, `m > .22`, `h <= WL + 1`) is a fine way to decide and a bad way
to draw: it makes a border one cell thin, and a corridor of a fixed width makes a smooth plane, whatever lies on its two sides. One
module holds the law for all of them, `Eco` (`src/game/31_ecotone.js`, gate `ECO_GW` = gw 153):

- **The decision stays plain, the cover is mixed.** `Terr.b` and `Terr.nat` are what they were: a town, a field and the ice of a water ask
  the plain biome, so a field has no holes and a lake no speckles. What covers the ground (`Land.surf`) and what grows on it
  (`Terr.small`, `Terr.under`, `Terr.prop`) ask `Eco.biome` or `Eco.of`: the plain biome of a point a little aside, by noises of three scales (`ECO.A`:
  large patches, small ones, single cells). No new decision by a biome in a drawing, and no cover by `T.b`.
- **Every threshold swings** (`Eco.wob`): the floor of a wood, the rock, the snow line, the back of a beach. Under a rock lies its **scree**,
  narrow tongues on the slope and single stones where it is level, never a meadow of gravel. A lake or a river has stretches of sand, of
  gravel, of mud and of turf down to the water; a sea keeps its sand.
- **One face for every earthwork** (`Eco.face`): roads, railways, places and airports blend the land into their level by it, none has a blend of its own.
  Up to `ECO.low` cells it is the plain skirt; higher it is uneven, and a cut over `ECO.bench` goes down by ledges that hold soil and snow.
  It never leaves the space between the land and the level and joins both exactly, so nothing that relies on either changes.
- **The ground of an earthwork is that of its place** (`Eco.work`): a verge of gravel beside a paved way, rock in a deep cut, stones where a bank stands
  in water, turf where the slope holds it. Bushes, ferns and tussocks grow on its skirts (`Eco.bank`), no nearer to a carriageway than `ECO.bush`,
  and no trunk. What is taken off a place takes its trimmings with it: on the island of a roundabout there is no road, so no verge of one either
  (`VERGE_ISL_GW`, gw 155; a track that ended at a ring drew its two strips of earth over the green; `marks.test`, the place "ring and track").
- **What is driven on turns once** (`WAY_SNOW_GW` = gw 156). The snow of a road, a track or a deck is a cell high, so a patch of it is a step under the
  wheels: in the first worlds of this law 230 steps along the tracks and 33 along the decks of one world. A way asks `Eco.snowy`, which reads the plain
  biome: the snow begins along one line across it, and only the land beside it goes over in patches. The same for any cover that has a height: if
  something moves over it, it has one edge.
- **A coarse caller sees the same.** `step` leaves out what is finer than its cells; the far tiles, the map and the exact blocks call one chain.

**Applies to** every border drawn on the ground from now on. A new kind of ground says where its band is by `Eco.wob`, a new earthwork blends by
`Eco.face` and leaves `T.ew`; a threshold on a smooth field drawn as it stands is the old way. Still plain: giants and rare trees, the ground under
a bridge, the edge between two fields (a real one is a line).

**Tests.** `tools/ecotone.test.mjs`: `band` (both kinds on both sides of a border, thinning out; no seam along the blocks the borders are looked up by;
the plain biome is that of the version before), `order` (the cover and the plants do not depend on what was asked before; the coarse ground follows the
exact one), `face` (exact at both ends, never outside them, low ones plain, high cuts benched), `ways` (verges, bushes off the carriageway, fields without holes,
the snow of a way in one piece); `tools/deck.test.mjs` and `tools/ramp.test.mjs` measure the steps on the made roads.

Built on: the ecotone of plant ecology (Clements 1905); Cordonnier et al., "Authoring landscapes by combining ecosystem and terrain erosion simulation"
(ACM TOG 36(4), 2017) for soil, stones and plants that follow the relief; the biome dither of Minecraft's Pufferfish mod for looking the biome up aside;
FHWA "Context Sensitive Rock Slope Design" (2011), chapter 4, for rounded, warped and benched rock cuts with planted ledges.

### A village is built by its country

A town is built by its culture (`36_cult.js`), a village by its country: people of one culture build a stone city and a hamlet
of log houses. Until worlds of `VERN_GW` a village took the houses of the edge of its culture's towns and read as a small town.

**The rule: a style is a row of data, not a generator.** Every village draws a vernacular, a row of `VERN` (`36_vern.js`): the
cultures and climates that build so, the weights of the village plans, walls, trim, roofs, streets, the types of houses with
their yards, the landmark and what stands in the middle. The row is laid over the culture's own row before the genes of a
settlement are drawn (`Vern.over`, called by `Cult.make`), so a village goes through the one pipeline of every settlement: the
plan of `34_vill.js`, the houses of `Arch.kit`, the one finish (`Detail`), the rooms of `Dwell`, residents, the far record. What a
country needs that the pipeline lacked became an option of the pipeline that any row (and any town) may use:

| need | option | who uses it |
|---|---|---|
| a plan that is no rectangle | `sh` round, octagon, ring (`Vern.draw`), `cv` the bulge of its roof | gers, rondavels, beehives, tent roofs, tulou |
| a roof that is no plain gable | `gb` gambrel, `sd` saddle, `bb` boards on its edge, `hs` what ends the ridge | barns, rumah gadang, norse halls, izba |
| a wall that is built of logs | `lg` courses and their ends at the corners, `nl` carved heads of windows | izba, cabin, chalet |
| a yard | `fen` a fence of `VERN_FEN`, `yard` things of `Vern.THING` by need and chance | every row |
| a landmark, a middle | `Vern.LM`, `Vern.MID` | watch tower, moot hall, kraal; sweep, maypole, poles with ribbons |

- **Neighbours build alike.** The row is drawn by the region of a culture (`Cult.RG`), one village of four draws its own; a share
  `VERN_EST` has no row and is mostly an estate (37_estate.js). A village with a row is never an estate.
- **A yard is part of the way.** A house leaves four cells between itself and the fence on one side, the same lane goes on to the back
  of the yard; where a house fills its plot the fence gives way beside it and has a wicket at the back. What is built in a yard
  has its door, a silo too, and free ground before it.
- **A round house has a square to live in.** `Dwell` lays out the rectangle inside the wall (`Vern.room`); whatever is hung on a wall asks
  `Detail.cell`, which follows the wall back from its middle; the eaves stay over the head of who comes to the door.
- **Nothing hangs.** The crest of a roof is the highest row it has (`Detail.roof`, `top`), not the row its slope would reach: on a
  roof steeper than one to one the two differ by a cell, and the ridge course of every steep house hung in the air.
- **A slot that was grown gets its house.** Houses stand by the axes, lanes run aslant, so a wide house set at a fixed step from the lane
  ran into it with a corner and the lot stayed empty: a scattered village kept 3 of its 11 farms, some had one home. The lot slides
  back from its lane until all of it stands clear, up to its own width (`slide` in `Settle.plan`), and the level ground of a farm
  reaches from the lane to the house (`Vill.grow`). 97 % of the slots of farms and 88 % of the rest hold a house now.
- **What grows in a yard asks what stands in it.** `Vern.yard` answers whether a cell is taken by a thing or by the way past the house;
  the tree of the garden looks for a place between them (trees grew through bathhouses and sheds).
- **A new style is a new row** with a sign of its own on the map. If it needs a new form, the form becomes an option of the pipeline and
  a line of the table above, never a branch on the id of a row.

`tools/vern.test.mjs` builds every row: the names a row uses exist, regions build alike, the version before is unchanged block for
block, a walker gets into every building, room and yard, every block is joined to the ground, any two rows differ in at least two
fifths of what one sees, an Old Russian village has its logs, palisades, carved windows, sweep and watch tower, a round wall is
closed but for its door and the far record keeps the shape, slots do not stay empty, no tree
grows through a building.

### The world has no religion

A resident belongs to the place by living in it; the game asks for no faith and shows none. No house, sign, feast or word of a
religion stands in any world, old ones too, and nothing new brings one in:

- **What counts**: whatever serves worship, a rite or a feast of a faith. Its houses (of every faith alike), its signs (crosses,
  crescents, spires that carry them, ritual gates), its feasts and their things, its offices, and the words for them in names of
  places, items, texts and pictures (emoji), in every language.
- **What stays**: folklore and history that nobody is asked to believe in (a totem pole, moai, a sphinx, runes, ghosts, a maypole, the
  spirit of the forest), lanterns and lamps by the names they have at home, a cemetery without signs on its stones.
- **What stands instead** is the house of the people themselves. The landmark of a place (`Vern.LM`) is its moot hall with a clock, a
  watch tower, a drum tower, an inn of the caravans, a granary, a mill, the hall of the commune; a town of the living has the
  «neighbours' house» (`commons`: long tables, a samovar, whoever comes is poured tea) in the forms of its culture.
- **A thing that goes leaves its place to another**: the heir takes the same lot and throws the dice of the town as often
  (`q.skip` in `Vern.lmBuild`), so in an old world only the building changes and every house, street and resident stays. An item
  leaves the same shelf, size and number of colours, and its old name leads to its heir (`OLD_ID`, `src/game/60_lib.js`): saves,
  books of finds, favourites and guests of an older build find it.

`tools/secular.test.mjs` reads every source, item and text for the words and signs, builds every village style and culture and
looks for a cross among the blocks of a place, and asks of every old name that its heir stands on the same shelf.

### Every door and every yard has its way

Anton (2026-12-03): town houses stood with the front door at a fence; and between two rows of terraced houses the back plots were
fenced on every side, each with a shed that was a solid box. He asked for a passage with gates between the yards, and for sheds with
a door, windows and, by a chance, something worth finding inside.

**The rule.** Whatever a person is meant to enter is entered from a way a person walks, and the generator that makes the thing makes
its way in with it. A front door looks at a street, a square or a footpath; a fenced piece of land has a gate onto a way; a thing
built in a yard is a building with a door and an inside, never a box that only looks like one. A generator may not leave the way in
to another rule, to the player's pickaxe or to chance.

**Doors** (`FACE_GW`, `34_settle.js`). Measured over 12 worlds before the rule: 13 % of the doors of towns and 20 % of the doors of
cities had a fence, a wall or another house within 1.6 m straight ahead, and 16 to 19 % stood on a side that sees no street.

1. A lot faces a way first. `Settle.plan`'s `place` chose the side a lot looks at by the most taken cells around it, and a yard, a
   car park, a school behind its fence or a hospital wall were all "taken". It now asks the table of ways (`FACE`: street, pavement,
   square, markings, footpath, park) and falls back to the old table only when no way is near.
2. A lot that found no way keeps its front open: `DOOR_SEE + 2` cells before it are marked as its yard, so the next lot does not
   build a wall there.
3. The door is put last (`doors()`), when everything stands: it stays on the side of its lot unless another side sees further
   (`look`: free cells straight ahead up to `DOOR_SEE`; a way, or a fence with a way right behind it, is as far as one can see).
4. A house no way comes up to gets a footpath of its own from the doorstep down the shortest walk to a street (`DOOR_PATH`). It
   begins at the step of a porch, not under it, and its cells are kept (`P.dp`): a walk to a door is not a street of the net.
5. What stands over a way leaves headroom: the beams of a pergola over a park walk clear 2 m (they stood at 1.4 m, so nobody could
   walk the walk they covered).
6. The ground kept free before a door lies before that door (since `VERN_GW`, `Settle.doorRect`). The side of a door, 0..3, was read as an
   angle in radians, so the kept ground lay round a corner and a tree of the yard could stand 1.6 m before the door. Trees keep
   `DOOR_SEE` cells off now. A fence with a street behind it is no way out: a door of a village stays where the gate of its fence is.

The strict form of rule 1 (a lot without a way is not built, as Parish and Müller discard blocks without street access) was measured
and dropped: it took a quarter to a third of the houses of a town. Villages keep their own front rule (`tools/front.test.mjs`): a
village door opens onto its porch, and the porch is not a wall in the way.
A house of a village without a porch opens to the way that passes nearest before it (`DOOR_TURN_GW`, gw 143): when all its streets and
lanes are drawn, the side that sees a way (within 60° of straight ahead) `DOOR_NEAR` cells nearer than the side of the door takes the
door, where it can be opened and the inside keeps its storeys. Held by `tools/front.test.mjs` (3 doors of 733 look away from their street). A
door that turns never turns into another part of its own building (`DOOR_OWN_GW`, gw 145: a tower opened into the hall behind it).

**What belongs to a yard never stands in its way in** (gw 145). The parts of one plot are drawn by one generator, which knows where its
door is: the gate stands before the door, the building stands clear of the fence, and whatever swings or comes down there keeps the walk
from the gate to the door free. The open leaves of the gate of a house on stilts fold back along the fence, for the stairs come down
right behind it (`GATE_BACK_GW`); the barn of a farm stands inside its fence, behind the gate, with the frame of its door on its own
wall (`FARM_GATE_GW`: the side of the fence ran through the barn and a white board stood before the door).
Test: `tools/yardway.test.mjs` (the bot of the critic of the homes enters every building of two such settlements).

**A village house faces the street it is nearest to** (since `VERN_GW`, `Vill.lots`). A lane runs aslant and another passes behind it,
so the side with the most street before it is not the side a street is nearest to. A lot is taken only if its front, as it will
stand, sees a street first (`Vill.look`, the measure of the test itself); if not, the next side or the next place along the lane is
tried. The drive of a farm is a street too: it makes for the middle of the front, and it may not pass nearer to the side of a house
that stands already than that house's own street. The turn of a door above stays for what is not placed on a slot of a lane.

**Yards** (`YARD_GW`, `37_estate.js`). Before the rule 274 of 472 gardens of the test estates could not be entered at all.

1. Rows of plots that stand back to back keep a passage between their back fences. Each plot gives `EST_BP` cells of its depth, so
   the estate keeps its size: 2 m between two rows, 1 m along the edge. A walk of flags runs down it and across the end gaps of the
   rows out to the lane, and every garden opens onto it by a gate of `EST_GATE` cells. The flags are laid in the ground and the plan
   keeps the passage as yard: a path in the plan of a village is a street a car takes (`Settle.drv`; the taxi of the reach critic
   drove into the hedges), and beside the end wall of a row it would be a way the front of the end house should look at.
2. A gate is two posts and a leaf standing open (`Estate.gate`), at every gap a person walks through in the fence of a plot of any
   kind of estate. The gate of a rear-alley row stood behind its garage, in a piece of fence that was not there; it is in the fence now.
3. What stands in a garden is built by the town's architect like every building (`Estate.out`): a shed, an outhouse and a bath house
   have walls, a door towards the house, windows, a floor, a roof and one room (`b.out`, the room `Dwell` furnishes); a greenhouse is
   glass on a frame with a door and two beds. The garages of the estates are still boxes: cars and garages belong to the residents'
   work.
4. A garden is laid out (`Estate.yard`): every thing takes its own piece from the back forwards with an apron kept free before its
   door, so nothing stands in anything (a shed stood in the vegetable beds and against the greenhouse) and no door opens onto a wall.
5. A shed holds a find or does not, by its seed alone (`Estate.find`, `EST_FINDS`): a bicycle, a workshop, a drum kit, an easel, a
   telescope, a treasure chest. About half hold only their garden tools.
6. A building of the gate zone (the guard house, the board, the shop, the club) stands at a lane its door opens onto: one on each
   side of the entry lane, the next at the cross lane inside with their fronts to it, and with no cross lane by the turning head.
   The second one on a side faced the back wall of the first.
7. A way through a room is part of the room's plan: where the residents of the flats above walk through a dining room to their
   stairs, the tables stop short of the back line in the columns of their way (`47_venue.js`; a table for four between the main
   aisle and the side wall shut it).
8. The way out of a door is kept by whoever builds near it, the lot's own maker first (`DOOR_FREE_GW`, world version 139). The gate
   of an allotment is cut before the door of its arbour (the arbour stands at an end of its plot and the gate stood on the plot's
   axis: the door looked at its own pickets and the path ran along them). The apron before the bay of a car wash is a floor with a
   drain (it was a sheet of water set into the ground). The stacks and the lorry of a warehouse keep off its door. A bus stop keeps
   its shelter out of the strip of `DOOR_WAY` cells before every door of its street; a stop of an avenue, set with its bays before
   the houses, is left a sign on its post where a door came to open onto it (a shelter stood in the gate of a village house, its
   glass across the door).
9. A door with a wall right before it is shut, whatever else is good about its side (`DOOR_SHUT_GW`). The turn of a door looks for a side
   with a street and with as many homes behind it as before; a door nobody can walk out of turns to any side that opens, even where
   the house then holds a home less.

**Tests.** `tools/doorway.test.mjs` draws every settlement of 12 worlds as the game draws it and looks out of every door: a place to
stand (`step`), nothing across the way for 1.6 m (`ahead`), a walk to a street that is not round the block (`way`), the side of the
house that sees a street (`front`); the shares that may fail only fall, and what is left is named in the test (fire
stations and dealers whose door looks at their own forecourt, village barns), and the classes of point 8 are held at none. `tools/gardens.test.mjs` lets the walker loose from the
streets only and wants it in every garden and inside every garden building of every kind of estate, glass in the walls of each, an
open gate in every back fence, and a share of finds that is neither nothing nor everything.

### A piste comes down from where the lift sets its riders down

A chairlift (`src/game/35_ski.js`) brings a skier to the platform of its top station, where the skis lie on two aprons of snow level
with it. The groomed piste on either side of the line is a profile that never rises on the way down. **The top of that profile is the
apron**: from worlds of `SKI_TOP_GW` (137) the profile never stands over the line that comes down from the apron at the least grade
(`LIFT.pg`). Before, land higher than the platform beside the station raised the profile, the pass that keeps it from rising lifted
the part of the apron with it, and the apron, cut level with the platform, was a pit 6 cells deep at the top of 11 lifts of 13: who
stepped onto skis there faced a wall and went nowhere. A lift whose piste then has to cut more than `LIFT.dev` into the land is not
built, as with a cliff beside the line. The general rule: where two made things meet (a platform and a slope, a road and a square),
one of them is the datum and the other is derived from it, never fitted to the land apart from it. Tests: `tools/ski.test.mjs`
(the piste is followed up onto the apron and may not fall on the way up), `tools/lift.test.mjs` (a rider of the lift takes skis and a
board at the top and runs down).

### A building is as large as what is inside it needs

**A free-standing house is as wide as a room** (`ARCH_ROOM_GW`, world version 136, the `house` of `36_arch.js`). The width of such a
house was what its two side margins left of the lot: on a lot of 19 or 20 cells with margins of four it stood 11 or 12 cells wide,
a single room of 1.8 to 2 m inside (eight houses of two towns). The margins give way now, down to a cell each, until the house is
`ARCH_ROOM` wide: the room of 12 cells with its two walls. Test: `tools/inside.test.mjs` (`room.small`: no room to live in under 12
cells in its largest part).

**What the plan holds a lot for is built on it** (`LMK_HALL_GW`, world version 138, `landmark` of `34_settle_plan.js`). A place with
no landmark of its own has a hall on the lot kept for one, its floor as high as the stilts of the place. A place without stilts
gave the hall no height at all, and a volume with no height of its floor draws nothing: the lot in the middle of the town stood
empty, in six of the 139 settlements the test walks. The hall stands on the ground there now. A number a maker hands on is a
number: a volume whose floor or height is not one is a defect of its maker wherever it shows. Test: `tools/doors.test.mjs` (no
volume of any building without the height of its floor and its own height; a walker gets onto the floor of the hall).

Anton (2026-12-04), from inside a narrow town house over a shop: the house was too small inside, its stairs too narrow, and the
storeys above stood empty.

**The rule.** The inside of a building is sized by the codes people build by, and the outside follows from it: a generator that
wants a storey first asks whether its stairs and a room beside them fit, and a building that cannot hold them is one storey high or
grows until it can. No generator may draw a facade and leave the inside to what is left over. The numbers live in one place
(`DW_ST` and `Dwell.stairs` / `Dwell.fits`, `49_dwell.js`) and every generator of `Arch.kit` (house, row, block, tower, stack) and
the lots of `Arch.next` read them; none carries widths of its own. On from world version `ROOMY_GW`.

Measured over 6 worlds before the rule: one building in five with upper storeys was 2.2 to 3.2 m wide with stairs 0.4 to 0.6 m
wide, every flight climbed at 45 degrees, 368 rooms were narrower than 2.4 m.

1. **Stairs.** A flight and its landing are 5 cells wide (1.0 m clear; IRC R311.7.1 asks 36 in, SP 55.13330 0.9 m), a tread is 2
   cells to a riser of 1 (0.4 m to 0.2 m, 27 degrees; Approved Document K allows a private stair 42 degrees and a riser of 220 mm),
   every level between two floors has its tread (a storey of an odd height gets one tread more in its first flight, never a riser
   of two cells), 2.0 m stay free over every tread, and the floor before the first tread is as long as the flight is wide (IRC
   R311.7.6).
2. **Rooms.** A room to live in is at least 12 cells (2.4 m) in every direction in its largest part (IRC R304: 7 ft; the UK
   nationally described space standard: a single bedroom 2.15 m), a way past the stairs 5 cells.
3. **Storeys follow the stairs.** `Arch.kit`'s `mass` gives an upper storey only to a footprint `Dwell.fits` accepts; rows have
   fewer and wider houses, a court block a deeper ring, a tower no step-back its shaft cannot afford, a lot is asked for at the size
   of the least house with stairs. Towns have about a quarter fewer buildings for it, and none one cannot live in. Measured after the rule landed, over the 46 towns of
   `tools/sport.test.mjs` (world version 110 against 114): buildings 5319 to 4119, homes 2366 to 1595, residents 14203 to 8119. The
   residents fell more than the buildings because the storeys did: 364 more shops are one storey with no flat over them (their lot
   is too shallow for a stair hall behind the sales floor). What follows from fewer residents (sessions of sport, traffic, custom)
   follows by the laws that count them; a test that asks a claim of all the towns asks it of all the towns, not of a part.
   The residents come back by land (the towns thread) and by lots that hold what is built on them: a lot of a planned quarter that
   will hold a venue is asked as deep as a house over a shop wants (`Urban.shopLot` read before the lot is placed, `Arch.next`,
   `SHOPLOT_GW`): such shops too shallow for flats 255 to 127, residents 8119 to 8799. `tools/pop.test.mjs` holds the residents of
   the towns against those before the rule, a floor that only rises. Generalised: what decides the use of a lot is asked before the
   lot is cut, never after.
   A door takes a side whose step is free of everything, whatever was laid out first: what hangs lower than a person over the two
   cells before a door shuts that side as a wall does (`Settle.plan`, doors, `DOORTREE_GW`; the cap of a park lantern stood over
   the step of an office built beside the park after it), and no tree of the plan stands in the way out of a door once the doors
   have their sides (`Settle.doorRect`). The test is `tools/doorway.test.mjs`, step: no door at all may fail it.
   A storey is built only if its own room is one to live in (`OWNROOM_GW`, `Dwell.finish`): where the volume of an upper storey is
   set back from the ground floor's and leaves less than 2.4 m in front of the stairs, the plan takes the stairs that leave the
   room its depth, or is that much lower. The panel of the critics holds it (`home.small`, the world of seed 7).
4. **A storey is planned in its own volume.** The rooms and partitions of a storey are laid inside the walls of the volume that
   holds that storey (the shaft of a tower, the storey behind a terrace), not inside the ground floor's. Rooms planned in the frame
   of the ground floor lay across the walls of a narrower storey and got no furniture.
5. **What is furnished is found by where the player is, never by who drew the blocks.** The page used to note a building for
   furniture, the stock of a shop and the parasols of a cafe when it drew one of its columns; since columns come from worker
   threads the page draws next to none, and towns stood unfurnished. `Dwell.look` reads the plan of the settlement round the
   player instead. Generalised: a registration that rides on a side effect of drawing breaks the day drawing moves; state the page
   needs is derived from the plan and the player's position.
6. **Nothing of one thing lies inside another's rooms.** What a volume draws outside its own box (roof, eaves, a bay) and the wood
   of a planted tree stop at the inside of every other volume (`Settle.draw`). Found by the measure: the roof of a low wing over a
   landing, a neighbour's bay in a stairwell, a limb through a wall.
7. **The way to the stairs is as real as the stairs.** The hall of the stairs behind a shop opens where the way the shop keeps for
   the residents arrives: stairs that come within four cells of the end wall get a hall up to that wall, open to the front over
   its whole foot (a partition one to three cells from the wall left the way a slot nobody passes). A front door moves to another
   side of a building (`Settle.plan`, the pass that turns doors to their streets) only if the stairs, which stand by the back
   wall, still reach every storey from there: the terraces of a stack used to lose their stairs to a door turned to a nearer
   street. What hangs lower than a person is tall (the bowl of a fountain) counts as a wall before a door, and no limb or leaf
   of a planted tree is drawn in the four cells before one (`Settle.draw`).

**The proof.** `tools/inside.mjs` measures every building with an inside as a person meets it, from the blocks the game makes and
the furniture the game puts: `stair.width`, `stair.going`, `stair.riser`, `stair.foot`, `room.small`, `room.bare`, `storey.bare`,
`storey.lost` (storeys on top of another building that no stairs reach), `built.cut`. `tools/inside.test.mjs` holds the arithmetic of the least houses, shows that the measure finds the faults in worlds of
the version before the rule, and wants none in the towns of 12 worlds (but rooms with too little furniture: at most 2 %). The
critic `homes` carries the same measure into worlds nobody has seen (`home.stair`, `home.small`, `home.bare`, `home.cut`).
`tools/dwellseen.test.mjs` walks a browser into a town whose columns all came from workers and wants its houses furnished.

Open: `built.cut`: a handful of buildings at the very edge of a settlement's ground are planned and not drawn (about 2 in 1000).

### A house is laid out by a parti

Anton (2026-12-20) asked for more ways of laying a house out, and interesting ones: every house that was not a villa was the same
idea, two strips of rooms along a hallway, whatever its type and its face.

**The rule.** The way a house is laid out is a parti: a generator of its own that makes the same carpet of rooms every other one
makes (`W` × `D`, rooms between wall lines, doors, windows, the stairs at the garden wall), so the builder, the furniture, the
people and the plan critic read it with no line of their own for it. A house type never gets a layout by a branch: it names the
partis it may be laid out by with weights (the trait `pl` of `HTYPES`), and the seed throws the dice (`Parti.pick`). A parti that
cannot hold what was asked for (more bedrooms than its storey has rooms, an area out of its reach), or whose every try breaks a
rule of the critic, gives way to the ordinary plan: a new way of laying out may add houses, never a worse house. On from house
version `PARTI_GH` (the home) and world version `PARTI_GW` (the neighbours); a house of an older version is never laid out by one.

Built on what houses were: the three bays mirrored about the axis of the door are the grid of the Palladian grammar (Stiny and
Mitchell 1978) and of the centre-hall and four-square houses after it; the hall along a side wall with the rooms in a row is the
side-hall town house and its enfilade; the bedrooms round a lobby of their own are the night wing of a split-bedroom plan. Laying
rooms on wall lines shared by the storeys is the rectangular dissection of the same authors, and it is why a bathroom stands
over a wet room without a rule of its own.

1. **One engine.** `src/game/43_parti.js`: a bay is a row of cells along the depth of the house, a cell is a room or a service
   slot of one or two small rooms; a room opens into the middle bay (a hall, a corridor, the living room), a small room into the
   hub or into the room it belongs to. A parti only says where its bays stand and what the cells hold. `Parti.door` cuts a door
   through the wall two rooms share, `Parti.wins` glazes what looks outside. A new parti is a few lines of bays, not a new builder.
2. **The partis.** `tri`: with storeys a hall from the front door to the stairs and a room in each corner, on one storey a sala
   through to the garden between a day wing and a night wing. `side`: a hall along a side wall, the rooms in a row, the day rooms
   one space; on one storey the hall ends in a living room across the house.
3. **A mirrored face is mirrored to the cell.** Where a parti is symmetric (`plan.sym`), the two rooms across the axis share one
   window form and the windows right of the axis are the images of those left of it.
4. **The critic decides.** A try with an error of `Grade.plan` is dropped; of the rest the best grade nearest the area asked wins.

Tests: `tools/parti.test.mjs` (the dice follow the weights; the spread over storeys and the doors as written down; 380 plans of
every type that opts in, one to three storeys: a carpet without holes or overlaps, no error of the critic, the stairwell holds its
stairs, the face mirrored, every room of the row on the hall; built houses walked from the front door into every room of every
storey; what a parti cannot hold and every house of the version before is an ordinary house), `tools/plan.test.mjs` (all types at
the current version keep the hard rules), `tools/roomy.test.mjs` and `tools/villa.test.mjs` (the golden hashes of the houses).
Measured: mean grade of the plans by a parti 99.9 (the ordinary plans of the same types 99.1), none with an error.

### A building higher than one climbs on foot has a lift

A request for stairs and lifts worth using became two rules: a height that people do not climb on foot is served by a lift, and a
lift is a vehicle like any other, never a moving prop.

**The shaft** (`HOIST_GW`, world version 132, `49_dwell.js`). Building codes ask for a lift where the floor of the top storey lies
more than about 12 m over the ground floor (SNiP 31-01-2003, 4.8: 11.2 m; much the same in other codes). `Dwell.lay` gives every
such building a shaft beside the foot of its stairs (`st.lf`, `HOIST`: 1.4 x 1.6 m outside for a car of 1.0 x 1.25 m, a doorway of
0.6 m by 2 m, EN 81-70 type 1 scaled to the cell), open from the lowest stop to the top one, with a doorway and a lobby on every
storey: the stairs and the lift share one landing. The inside sizes the outside here too: a generator that plans a building taller
than the rise on foot asks for a lot that holds the stairs and the lift (`Arch.next`), and a volume too narrow for both stays as
low as one climbs (`walk` in `Arch.kit`, the step-back of `Epoch.tower`). `Dwell.hoist(d, gy)` is the one place that says where
the car runs: a pure function of the plan, read by the game and by the tests.

**The car** (`77_hoist.js`). It is a vehicle of the street (`Town.cars`, mode `lift`, seats to stand on, the usual button to get
in and out) and a body of the one rail physics (`09_rphys.js`). A traction lift hangs against a counterweight of the car and 45 %
of its rated load, so the machine feels a grade that changes sign with the load and the way (`Hoist.grade`); it holds 1.6 m/s and
1 m/s² (CIBSE Guide D comfort values) by the distance law `v = min(v_rated, sqrt(2 a d))` and stops within a few millimetres of the
floor (EN 81-20 asks ±10 mm). Nobody moves it any other way: there is no path it is slid along.

**The controller** is its agent (`Hoist.ctl`): collective control, the algorithm of lifts since the 1920s (answer every call ahead
in the direction of travel, then turn; the SCAN order of a disk arm). A person in a lobby is a hall call. The rider drives it like
an attendant with a car switch: the stick forward is up, back is down, holding it rides past the floors, letting go stops at the
next one. The door opens only level with a floor, the way out is the door (`Lift.out`), and every doorway the car is not standing
behind is shut by a landing door, so nobody steps into an empty shaft.

Open: residents do not call the lift yet (they have no plan for the storeys above their own), and the state of a car is not
shared between the players of one world.

Tests: `tools/hoist.test.mjs` (1: in six worlds every building with a top floor over 12 m has a lift and the shaft the game draws
is whole; 2: 45 runs keep speed, acceleration and levelling, full and empty; 3: the order of collective control, nobody waits for
ever, the door never opens on the move, the car goes home), `tools/hoistride.test.mjs` (a real game: called from the lobby, boarded,
up, stopped level, out into the lobby of that floor).

### A walk-up of flats carries a fire escape

The second half of the same request: stairs worth looking at and worth climbing. The rule: a stair outside a house is architecture
by a code, the same law for every house whichever generator made it, and a thing one walks on, never a picture of one.

**The law** (`ESCAPE_GW`, world version 133, `Detail.escape` in `36_detail.js`). The measures are those of the codes for exterior
fire escape stairs (the New York City code: a stair at least 22 in wide, a riser of 8 in at most to a tread of 8 in at least,
guards of 36 in; the New Jersey bulletin on fire escapes FTO-3: 45 degrees at most; the Chicago building code: 24 in), in cells of 20 cm (`ESCAPE`): a lane of three cells, a riser of one cell to a tread of one, a
landing as long as the flight is wide, a guard `BALC.rail` high like every guard. At the floor of every upper storey of a house of
three to six storeys without a lift lies a deck two lanes deep. The lane along the wall is the way; the outer lane holds the
flights, one per storey, all parallel and rising the same way, so the flight above is the roof of the one below and the way to the
foot of the next flight is back along the wall. A door is cut from a room of the storey (where a window was, when there is one),
by the same answer of the plan of the inside that gives a balcony its door (`Dwell.lay`), and the furniture keeps the way in free.
A house with no room to open a door from gets none.

**The place.** The back wall first, then a side wall; never the front, never a party wall. The air of a deck is the air of a
balcony: never over a carriageway, a tram line or a car park, never round the trunk of a tree. Where the whole footprint is yard
with nothing on it the bottom flight stands on the ground; else the escape hangs, its lowest deck whole, with a drop ladder raised
`ESCAPE.clear` over the pavement, and the way onto it is through the house. The yard between houses is shared by a rule, not by
who asked first: a cell belongs to the building whose walls are nearest (the earlier in the plan on a tie), out of the reach of the
balconies of every other, so two escapes never meet and none is made twice. An escape may reach out of the bounds of its building
by `Detail.pad`, and the columns that far draw the finish of that building. Its air is its own: a bough and what stands out of the
wall give way. Whether a house carries one is the dice of its tradition (`DETAIL_ST.esc`: the brick blocks most of all, an adobe
town never); the dice never move where or how.

Open: residents do not use it (the town navigation has no edge for it), and the ladder of a hanging escape does not come down.

Tests: `tools/fireescape.test.mjs` (worlds before the gate keep their buildings; in the towns drawn block by block every deck, tread
and guard is there with head room, the footprint is on ground it may be over and shared with no other escape, every door is open,
and the walker who starts in the streets stands on every flight and every deck, on a hanging one through the house; the same
escape with the dice forced), `tools/fireclimb.test.mjs` (a real game: the player on foot from the yard up every flight to the
top deck and through its door into the room), `tools/detail.test.mjs` 3 (the reach of a finish).

### Critics of the worlds

Asked for on 2026-12-03, after worlds whose towns looked right on the map and could not be reached by taxi: the generators are tested by
what they make, in worlds nobody has looked at before.

- **A world is judged by critics that ask it what the game asks it.** A critic (`tools/critics/<name>.mjs`) looks at a made world and
  lists what must never be there. It repairs nothing and knows nothing of how a thing was made: it asks the navigator for the way a
  service car gets (`Navi.start` → `Navi.ends` → `Navi.carWay`), the one ground finder for where a wheel stands (`Ground.at`), the
  blocks for what is in a body's way, with the limits of the driving physics (a step of two cells, the inner 70% of the width free).
  So a fault it lists is a fault a player meets, and a critic never needs changing when a generator does. A new kind of thing that can
  go wrong in a world is a new kind of a critic, not a check inside the generator that made it.
- **Every run looks at a world nobody has seen.** `node tools/critics.test.mjs` makes the worlds of a small fixed panel and one of a
  seed drawn anew, printed first; `SEED=<n>` makes that world again and `node tools/critics/view.mjs <seed> <x,z> out.png` draws the
  place. The map has no end, so a critic samples it: the land round the home (seven settlement cells wide) and squares far away
  drawn from the seed (up to 128 km). The practice is the one of property-based testing (a fresh input each run, the failing one
  printed and replayed) and of the probes Hello Games sent over the planets of No Man's Sky.
- **Counts only fall.** Per panel world `tools/critics.known.json` holds the destinations not reached, the faults in all, the obstacles
  in the approaches of the runways (`air`, counted apart: one hill under a glide path is hundreds of findings) and the
  kinds seen, as at the last change (one whole per world, as in `tools/drive.known.json`: a change of a generator moves findings
  between kinds while the whole gets no worse). More of either, or a new kind, fails the run; fewer asks for `UPDATE=1` in the same
  PR, which never raises a number. The numbers belong to one version of the generators (`gw` in the file): a gate makes other
  worlds of the same seeds, so after it the ceilings still hold and the kinds do not, until `UPDATE=1` writes the numbers of
  the new version (a PR with a gate does that; it is the one time a number may rise, and the diff shows it). A kind that the panel and at least twelve random worlds show
  clean goes on the file's `strict` list (`SEEDS=12 UPDATE=1`), and from then on one case of it in a random world fails the nightly
  run and a replay by `SEED`. **A change is judged by worlds it can be blamed for:** in the run of a PR or a train the random world
  is a scout, its strict finding is printed as `FOUND` with the seed and fails nothing, because a rare fault of a world nobody chose
  would stop changes that did not make it (a kind seen once in twelve worlds turns every third run red); what a change breaks the
  panel shows, and what the scout finds goes to the owner of the thing. A kind a random world shows leaves the list with its seed
  written down, and comes back by a fresh run of many worlds at the current version, never from an older one. Until then the random world's findings are listed with seed and place: they are work for the generator that owns the
  thing, fixed there (never by teaching the critic to look away), and the number is lowered in the PR that fixes it.
- **A finding says whose it is.** Each names the seed, the place and what the generators say is there (on which road and how far from
  its axis, on a deck, on which cell of which settlement's plan): a wall met 14 cells outside a carriageway belongs to whoever drew
  the way, the same wall 5 cells from the axis to whoever put it there.
- **A critic walks where the wheel goes, not where the plan is drawn.** The axis of a way is a line of its plan: the wheels of a
  train run on the tracks of its bed (`Rail.lanes`: two on a double line, more in the yard of a terminus), and the axis of a double
  line lies between them. Walked along the axis alone, a stone block a storey tall under the rails of one track of two was never
  met (reported 2026-12-03 from a played world, when the critics had called that line clean). The critic of the railways walks
  every track of a bed, cell by cell, and what the land is there, whoever laid it, is what a step is measured on; a station is
  asked at its door as well as at its platform (`Rail.door`: a station with a road to its hall was counted as one no way comes
  to). `tools/critlane.test.mjs` holds the critic to it on a made bed: a block under one track of two is two steps, a clean bed,
  a bridge and a tunnel none. A critic that cannot see a fault a player met gets the fault as its test first.
- The critics today: **reach** (from the home to every settlement, railway station, airport and sea port within a kilometre, a car
  body on the real blocks), **roads** (every road of the squares as the generator answers: lost, step, wet, clash, grade, bend, trees
  and buildings on it; and as built: a bus along a lane), **sea** (the lanes of the ships: deep water as wide as a hull, no deck or
  causeway across, the piers in deep water). They add to the tests of single rules (`seam`, `xing`, `drive`, `deck`, `water`, `ways`,
  `navi`, `gen`), which keep their fixed worlds. **homes** (every building, storey, room and garden of the settlements of the squares walked by a bot from the streets: see "One finish for every building"). The nightly workflow `critics` walks many random worlds and keeps their reports.

### One finish for every building

Asked for on 2026-12-03: the houses of the world are to be detailed, all of them, by generators and not by hand.

- **What a builder adds once the walls and the roof stand follows from the mass by rules, in one place.** Every building of a
  settlement is a list of volumes whichever generator made it (the town grammars, the estates, the villages, the building types, the
  landmarks), and `src/game/36_detail.js` reads only volumes: the roof (`Detail.roof`, the numbers `Settle.vol` draws it by), the
  party walls, the door. So a gutter, a downpipe, a roof window, a thing on a flat roof, the landing, the canopy and the lamp of a
  door are never written in a building type: a new type, or a new generator of lots, gets them by being made of volumes. The method
  is the one of the split grammars for architecture (Müller, Wonka, Haegler, Ulmer, Van Gool, *Procedural Modeling of Buildings*,
  2006; Wonka et al., *Instant Architecture*, 2003): the mass first, then rules that refine it and ask what else stands there.
- **A rule is a building rule with its number.** One downpipe per 12 m of eaves; a pipe ends on the ground or on the roof under
  it, never in the air; a chimney stands on the ridge and ends 1 m over it (a flue near a ridge ends 0.6 m or more above it,
  Approved Document J); nothing of a finish stands in a doorway, in the two cells before it, on a carriageway or inside another
  mass (a course is left out where a taller wing or the house next door stands in it).
- **What a region builds is a row of a table** (`DETAIL_ST`: gutters, canales of an adobe roof, rain chains of an eastern roof,
  what stands on its flat roofs), and the dice of a building are hashes of its own seed: the finish takes nothing from the dice of
  the plan, so a plan with it has the streets, lots and volumes it had without.
- **It costs what is near.** The finish of a building is a flat list of boxes made when a column near it is first drawn (7 boxes a
  building, under 200 bytes; a city of 128 buildings: 24 KB, the drawing of its columns no slower than the run-to-run noise) and
  the far tiles never ask for it.
- **A bot walks every home.** The critic `homes` lets the one walker of the towns (`tools/doors.test.mjs` `walkTown`: a body of
  the player's size on the blocks the game makes) loose from the streets and lists what it never stands on: a building
  (`home.shut`), a storey (`home.storey`), a room of a storey it reached (`home.room`), a garden (`home.yard`). A generator of
  houses, rooms or plots is right when that list is empty, and a new one needs no test of its own for being reachable.
- **A building takes its ground in the plan of its settlement, whatever it stands on.** The mask of the plan (`P.m`) is what every
  later pass reads: the trees of the yards, the fences, the ways. `K.house` (36_arch.js) writes `SM.BLD` under every volume that
  starts lower than 9 cells and, since `POST_GW`, under every volume that stands on the posts of the house however high they are
  (before, the kampong house of an estate, on posts of 9, was left out and the trees of its yard grew through its floor); a porch
  on piers and a jetty leave the ground free. The check is a law, not a place: `tools/dwell.test.mjs` and the critic `homes` (`home.tree`) count the trees of a
  plan that stand inside any building of it.
- **One law for every house, whichever generator made it; no house is a chosen one.** Remarked on 2026-12-03, when the home got a
  rain of its own, written apart from the one of the towns and smarter than it. The rule: a law of the finish is written once and
  never learns what kind of house it serves. `Detail.rain` is that law for rain. A generator only describes its house to it: its
  eaves as a list (a run along a wall, its level, its overhang, what kind of roof ends there) and four answers about its blocks
  (is this cell air; is the wall whole here; is this cell under another roof; how far down may a pipe come here). The buildings of
  the settlements answer from their volumes (`Detail.site`: the wall is the function `Settle.vol` draws it by), the house on a lot
  of its own (the home, the neighbours: `buildHouse`) answers from its blocks. The law is the same lines of code for both: a gutter
  lies where the cell beside the eaves is empty and under no other roof; a downpipe comes down a piece of wall that is whole from
  its foot to the eaves (no window, door, shutter, porch or bay in its way) and reaches the gutter by a swan neck under the soffit;
  where no such wall is, the run has no pipe; upturned eaves hang rain chains at their corners, a parapet roof has a pipe down its
  back wall or spouts. What a tradition builds is one table (`DETAIL_ST`; `DETAIL_CUL` names its row for the `cul` of a house
  type). A better rule is therefore a change of the law and reaches every house at once, behind one version gate; a generator that
  wants a finish writes an adapter, never a rule. A finish goes on before the garden is planted: a tree gives way to a gutter,
  never the other way round. (Worlds before `HFIN_GW` keep the rain their version was released with. The villas, built by
  `villaBody`, hand in no eaves yet.)
- **Nothing of a finish hangs in the air.** A piece is laid only where it holds on to the house: a gutter beside its eave, a pipe
  on its wall, a rain chain as a whole column of links under an eave that is there (found red on main by the house check of the
  generator tests the day the law landed: links every other cell were single blocks in the air; whole since `CHAIN_GH`,
  `CHAIN_GW`). `tools/housefin.test.mjs` asks it of every block of every lot (check 2b, the flood from the ground the generator
  tests use), `tools/detail.test.mjs` of the chains of the settlements. A test of a new finish asks "does every block hold on to
  something" before it asks anything about looks.

Enforced by `tools/housefin.test.mjs` for the houses on lots (every type that is not a villa over seeds, storeys, wings and
garages: nothing before `HFIN_GH`, and since it only air becomes a block; the same seed gives the same finish; every pipe is whole
from the ground to its eaves on a whole wall; nothing in the doorway; gutters, chains, spouts or nothing by the tradition; a bot
that walks the lot reaches every cell it reached without the finish; the neighbours get it since `HFIN_GW`), by
`tools/roomy.test.mjs` (the houses of gh 9 keep their hash) and
by `tools/detail.test.mjs` (the one pass: in a world of `HFIN_GW` every mass with eaves of every settlement building goes through
`Detail.rain`, every gutter, pipe, chain and spout of the plan comes out of it, with the law switched off none is left, and every
pipe is read against the blocks `Settle.vol` draws: air where it stands, a whole wall behind it; `housefin` proves the same for the
lot houses: with the law off the house is, block for block, the house before the gate; no finish before `DETAIL_GW` and the same plans after it; the same boxes when made twice;
every box inside its building's bounds; every pipe on the ground or a roof; nothing in another mass or a doorway; every eaves that
is no party wall has its gutter; every chimney over its ridge; the walker gets into as many buildings, rooms and gardens with the
finish as without, and reports a room the test walls in; boxes and microseconds per building under their bars) and by the critic
`homes` of `tools/critics.test.mjs`.

- **A balcony is of one law too, and it comes in two kinds.** Asked for on 2026-12-04: real balconies, small decorative ones and
  large real ones, on villas as well. Before it a balcony was a drawing of each generator: a town facade drew a shelf two or three
  cells deep with a rail three cells high behind glass that did not open, a chalet a deck nobody could step onto, a mansard house
  its rails, a villa none. Now `Detail.balcony` (`36_detail.js`) makes every one of them, and a generator only names the places
  (faces: a window of an upper storey with its wall, its floor and the height of its storey) and answers for its site (`air`,
  `over`: may a deck hang over this cell of the ground, `room`: is a floor to step from behind this cell of the wall, `box`).
  **A small balcony** is of the facade only: a shelf one cell deep under a French window and a rail before it, no door, nobody
  stands on it. **A large balcony** is real: a deck at the level of the floor that touches the wall along its whole width, a guard
  1.2 m high all round, a door cut through the wall where the window was, and room to sit (`Detail.seat`: a chair and a box of
  flowers, kept off the way of the door). The numbers are those of the building codes and live in one place, `BALC`: a guard of
  1.2 m (0.9 m in IRC R312, 1.07 m in IBC 1015, 1.1 m in Approved Document K, 1.2 m in SP 54), a deck 1.2 to 1.6 m deep (1.5 m is
  the usable depth housing design guides ask for), a door 0.8 m by 2.0 m where the house has no door of its own measure. A large
  one is made only where it fits: free air over its whole width and depth, a room behind its door, never over a carriageway, a
  tram line or a car park, never round a tree or into the board of a shop (`Venue.signBox`), never within a deck's depth of
  another mass; where it does not fit, the window gets a small one. A long deck that does not fit whole becomes one deck at
  every window where one fits.
  The adapters: the houses on lots and the villas (`40_house.js`: every window of an upper storey is a place; the door of a large
  balcony is a door of the house, with a glass leaf that opens and a way the furniture keeps free), the buildings of settlements
  (`Detail.balcs`: the places are the bays the grammar of the facade gives a balcony, `Arch.balc`; a room is where `Dwell.lay`
  has one; under the gate the facade draws none of its own, `F.bl`). Gates: `BALC_GH` for the houses, `BALC_GW` for the world.
  Enforced by `tools/balcony.test.mjs` (every house type and the villas, two and three storeys over seeds: nothing of the law
  before the gate, the same seed the same balconies, with the law off a type that had no balcony is block for block the house
  before the gate, nothing hangs, every large balcony has its deck, head room, its guard `BALC.rail` high all round but at its
  doors, a least size, and the walker who starts at the front door stands on it; what `Detail.seat` puts stands on the deck and
  off the way of its doors) and `tools/balctown.test.mjs` (settlements of many worlds: before the gate the facades keep their
  balconies and no building has a record; since it no facade draws one and every box of a balcony comes out of the law; the town
  drawn block by block: every large balcony has its deck, head room and guard, lies over no carriageway, and the walker who
  starts in the streets stands on it; cells are cut out of a wall only for the door of a large balcony; every box inside the
  bounds of its building), with `tools/roomy.test.mjs` and `tools/villa.test.mjs` holding the houses of gh 11 to their hashes.
  *What is laid cell by cell is stored in long pieces* (`Detail.joins`): a rail, a baluster row, a flight lay a box a cell, and a box
  that continues the one before it (the same block, the same cross-section, nothing that meets it laid between) makes that one longer:
  47 boxes a building became 22, the drawn cells are the same (`tools/detail.test.mjs` compares them for every building, and holds the
  cost to 40 boxes and half a millisecond). The laws that go up a column ask once for the masses over it (`Detail.mass`).
- **What needs the most room on a square is laid first** (`Fest.onNavG`). A town square is full of its own things (a fountain, benches,
  beds, kiosks) and keeps two or three clear places of a stall's size. The act and the carts took the widest of them and 13 of 46 towns
  had no room left for the three stalls of a fair. Order: three stalls, the carts, the act, then the rest of the stalls, each kept off
  the others by one distance whichever came first. Held by `tools/fair.test.mjs` (42 of its 46 towns have a fair) and `tools/fest.test.mjs`.
- **A feast stands beside the street** (`Fest.onNavG`). A village has no square on its plan, so its feast was put on the widest clear
  ground, and that is the crossing of its streets: in three worlds 206 of the 281 pitches of villages stood on a carriageway, and every
  driver waited before a cart. A pitch is refused on a way of vehicles of the plan (`Settle.way`, its corners too), on a road or a link
  road of the land and off the level of the place; a village may use its bare ground beside the houses for it. Test: `festroad`.

### A kind of plant is a row, and a climber has a support

More kinds of plants never mean more code paths. A species of tree is a row of `SP`, a bush a row of `BUSH2`, a climber a row of
`VINE` (`src/game/33_species.js`); the code knows forms and habits, not species: the forms of trees `b` (a branching crown grown by
space colonization), `c` (a conifer in tiers), `g` (a grove of culms), `r` (a rosette on a stem); the forms of bushes 0..6 (dome,
spray, mat, column, vase, rosette of blades, arching canes); the habits of climbers `c` (a root climber clings to the bark in
patches) and `t` (a twiner winds round the support), either with shoots that hang from the crown. A new species is a new row and
its name in the list of a biome (`SP_BIOME2`: `t` the trees that can rule a stand, `s` the small ones that only mix in and never
carry the roof of a wood, `w`, `a`, `d` at the water, in the heights and in a thicket). A new shape of plant is a new form that
every row may use, never a branch for one species.

- **A row of an older world stays.** The rows a world before `FLORA_GW` was made by (`SP` as far as `cypress`, `SP_BIOME`, `BUSH`)
  are never edited: the test pins their hash. What new worlds get is added beside them behind the version.
- **A climber has a support.** A climber has no trunk: it is a pure function of its host tree (`Vine.of`), drawn on the host
  (`Vine.wrap`) and nowhere else. Every cell of it lies beside a cell of the support, one step from wood towards the axis of the
  limb; a shoot that hangs starts right under a leaf of the crown. No cell of a climber hangs in the air, and none lies outside
  the reach of the host (`Sp.reach`), so a column never has to ask a tree it does not already ask. What has no upright wood (a
  grove, a rosette) and the trees of a lot carry none.
- **Every plant is one piece that stands on the ground**, and what it draws does not depend on the columns it is asked by.
- **A new form answers every reader of a tree.** Whoever reads a tree (the far woods, the meeting of a tree and a place) asks
  the form through one function per measure: the radius of a crown made by a height is `Sp.crown`, the height its crown begins
  at is `Meet.base`, its reach is `Sp.reach`. A form that is added answers all three, so a rosette is lifted over a way as any
  crown is (`t.he`: the fronds of a plant of that height on a longer stem), and no reader keeps a formula of its own.

Sources: the habits are the classes of Darwin, "On the Movements and Habits of Climbing Plants" (1875); following the surface of
the support with adhesion and gravity for the free ends is the model of T. Luft's ivy generator (2006) and of Hädrich, Benes,
Deussen, Pirk, "Interactive Modeling and Authoring of Climbing Plants" (2017), here in closed form over the skeleton, so it is the
same on every device; a species as a row of measures of one generator is the idea of Weber and Penn, "Creation and Rendering of
Realistic Trees" (1995).

Enforced by `tools/species.test.mjs` (the tables: every name of a biome is a row, every row grows somewhere, the rows of the older
worlds keep their hash; every species at three sizes grows inside its reach; a rosette and every row of `BUSH2` is one piece on
the ground; a rosette lifted on its stem keeps its fronds over the height the meeting counts on; every climber on every form of host: each cell is held by the host, none beyond its reach, none in a world before
the version or on a tree of a lot, the share of hosts is the table's) and the golden worlds of gw 128 (`tools/gen/golden.mjs`).

## Robustness

- **A name on a module means one thing.** Two changes written apart, one adding a method `Mem.top(n)` and one a number `Mem.top`, merge
  cleanly as text; the call then throws only where its line runs (once a minute in a frame, and in every worker, whose answer about
  its memory never came). `tools/members.test.mjs` finds a method of a module that is also given a value, in every combine, and
  a call of a member that is nowhere given a function in plain sight (a method, a function, a name that may hold one, the slot
  `null`): after the method was renamed, the one caller left called a number, and no name was missing. And an
  answer a worker owes is checked where it is counted: part `count` of `tools/leak.test.mjs` fails when the workers answer nothing.
  The fix of such a clash is a rename, and a rename can miss a caller: on build 533 the method was `Mem.heavy` already, one line in
  the worker still called `Mem.top(5)`, no method stood beside the number any more, and the page lost its workers a few seconds into
  every game. So the same test also finds a member that is given nothing but data (numbers, texts, lists, objects, sums, answers of
  calls) and is called somewhere. Before a member is added to a shared module: `grep 'Mod\.<name>\b'` over src/.
- **A cached count or flag is reset in the same place as the thing it counts.** `pl.vn` (posed units of another player's vehicle) is
  derived from `pl.vu` in `Net.tick`; `Net.rideIn` dropped `pl.vu` but kept `pl.vn`, and every reader of `pl.vn ? pl.vu[i]` threw until
  the next tick (build 392 freeze). Whoever clears the source clears what is derived from it. Test: `tools/netride.test.mjs` (random
  join/ride/tick sequences keep `!pl.vn || pl.vu.length >= pl.vn`).
- **No loop dies from one system's error.** `frame()` (`src/game/99_main.js`) asks for its next frame in `finally`; `Bg.step` runs its
  parts (`Bg.parts`: world, own body, animations, network) each in its own `try`, so a throwing world never stops the network step that
  heals the shared state. Each error goes to `Guard.fail` (below), logged once a second per kind. Test: `tools/netride.test.mjs` parts 2 and 3.
- **A failure belongs to what failed: a question that fails in a worker costs that question, and workers that are gone come back.**
  Up to build 538 any error from a worker ended the pool for the whole visit (`LodPool.fail`). Five seconds into every game the page
  asks the workers what they hold; that answer threw (a renamed function), so every player lost every worker and the page made the whole
  view on its one thread: islands of land with the sky between them, the land under a flight seconds late (reported 2026-12-03). The
  same shape one level down: one column that failed in a worker marked its land sick, and that worker made no column ever after, with
  no report. The rule is the supervisor's (Erlang/OTP: an error ends the request, the supervisor restarts the child; Kubernetes: a
  longer wait before every restart of what keeps failing, forgotten after a calm time). (1) `LodPool.serve` throwing is answered with
  what was asked (`q`), and the page settles that question alone (`LodPool.bad`): a column and a far tile are made by the page
  (`Land.gbad`, `Land.lbad`), a question about memory is asked again at its turn; the worker, its hands and its other jobs stay.
  (2) Workers that are really gone (a script error, a message that cannot be sent, a worker that cannot take the land) are started
  again by `LodPool.use` after `POOLW.t0` seconds, twice as long after every failure in a row up to `POOLW.max`, from `t0` again after
  `POOLW.calm` seconds without one; the lands are told anew (`LodPool.forget`) and ask their jobs again, and only in between does the
  page make the land alone. (3) Every such failure reaches the report (`Guard.fail`): a degraded game that says nothing is a defect
  of its own. A new kind of job gets its line in `LodPool.bad`; no code path may turn one error into "no workers" for good. Test:
  `tools/poolwatch.test.mjs` (the world of the report with answers made to fail inside the workers).
- **Every name the code uses is declared, checked over the whole source and not where it happens to run.** Two PRs that are each
  right can land as a game that is wrong: the version floor dropped the constant `STR` (always true since), the estates, written before,
  still read it in a new place; git merged them cleanly, the bundle built, and every town with an estate threw while it was planned
  (build 481: its far tiles and columns never came). A name that is missing fails only when its line runs, so the test reads the whole
  game as the build puts it together and fails on any free name that is not a global of the browser or the language. Test:
  `tools/undef.test.mjs` (it found `STR`; the merge queue runs it on the combined state).
- **Every key the code reads from a constant table exists.** `LAMP.rev` had slipped into a comment (build 378) and the one branch that
  reads it threw at night for every reversing car. Test: `tools/config.test.mjs` checks each `NAME.key` read in `src/game` against the
  table on `window.G` (all-caps, data only), and draws every lamp state of a real car.
- **An object answers from the moment it is made.** A `Camera` made its frustum planes only in `update`, so a system that asked
  `boxVisible` before the first frame (the circus on a guest's first frames, build 392) threw. State that others read is created in the
  constructor with a safe meaning (planes of zeros: everything visible), never lazily by one particular caller. Test: `tools/config.test.mjs` part 3.
- **What starts by itself waits for the game, not for a clock.** The start of the page ends in one of two states: the player is in
  the world of the last visit, or the start screen is shown; `Game.up` says that it has ended. How long that takes is the device's own
  (a saved world is opened in a fraction of a second on a computer and in several seconds on a phone), so nothing that begins on its own
  (a run asked for in the address: `?perf=…`, `?lbench`) is set off after a number of seconds: such a run took a world still being opened
  for the start screen and broke in `UIStart.setSeed`, on a preview that was never made. Every run of the page enters a world by the one
  door `Perf.start`: it waits for `Game.up`, goes on in the world that was open (the report says so) or makes the scenarios' world from
  the start screen, and a game that does not start ends the run with words, not with a stack. A report of an error leads with its
  words: a stack of Safari does not carry them. Test: `tools/perf.test.mjs` (a world that comes up late, the start screen that comes up
  late, a game that never starts, no run in `src/game` started by a timer).
- **A run is never silent.** A run that starts by itself shows nothing of its own until its first line, and a screen that shows
  nothing cannot be told from a run that was never asked for: the wait for the game alone may last three minutes. So from its first
  second the run says what it waits for (`Perf.start`: "waiting for the game to start…"). And a run that breaks off with the page (the
  browser takes a page for its memory and loads the address again: the same run, the same end, for ever, with nothing on the screen)
  is remembered by the tab (`Perf.mark`: the names asked for, the last line said, how many times the page came anew): the next start
  says where the run broke off and that the last visit ended without a goodbye (`Mem.died`), and after `PERF_AGAIN` such starts the
  run is not begun again, so the words stay on the screen to be copied. A run that ended, in a report or in an error, leaves no mark.
  Test: `tools/perf.test.mjs` (the line while the game starts; the mark, the second start, the start that is not made, another run).
- **Every per-frame entry of a system runs isolated** (`Guard` in `src/game/01_guard.js`). `Guard.arm(window.G)` wraps the `tick`,
  `update` and `frame` of every module on `G` (76 entry points; `Perf` puts its clocks outside them when profiling): a throw is caught, counted per kind with its stack and logged once a second,
  and the caller goes on. A system that fails on every call (`GUARD.burst` in `GUARD.win` ms) rests 2 s, then twice as long after each failed
  try, up to 60 s; a healthy try ends the rest. A new system is guarded by its method names alone; a per-frame entry whose result is used
  must not be named `tick` / `update` / `frame`. Errors of handlers, timers, promises and workers reach the same place (`Guard.fail`).
  Test: `tools/guard.test.mjs` (unit: breaker, report; page: a fault injected into the live `Lamps.tick`).
- **Every error and freeze becomes a report Anton can paste.** The first error of a new kind opens the error card (`News` mode `err`):
  what broke, that the game goes on, the report (build, world seed and code, place, device, each error with count and stack, freezes,
  resting systems, the log), Copy, Share (with a picture of the moment, `Guard.grab`) and Restart (saves first); the ⚠️ button keeps it at
  hand. A frame over `GUARD.freeze` ms (and 4× the usual frame) is a freeze named by its deepest slow system (`Walk.update › Town.update ›
  Lamps.tick 1200 ms`); a watchdog worker notes a main thread that stops beating in IndexedDB, so a hang that never ended is named at the
  next start. Test: `tools/guard.test.mjs` page parts 6 to 9.
- **A note left for the next visit is read before anything of this visit can write the same key.** The watchdog of a new visit starts
  only after `Guard.stale()` has read the last visit's note, and arms on its first beat (a drawn frame), so a slow start (a phone
  building the world before its first frame) is neither a hang nor able to overwrite or take back the note of the visit that really
  hung. Test: `tools/guard.test.mjs` page part 9 (the reopened page stands 5.5 s before its first frame).
- **Watching the game costs nothing: no timer reads the GPU's state.** `gl.getError()`, `readPixels`, `finish` and state queries make
  the main thread wait until the GPU has drawn everything queued. Build 434 polled `gl.getError()` every 2 s: each read held the page
  2 to 9 s on a software GPU, two players never got a direct link in time and the world clock and the horn ran late (lockfix and pax
  red). Such a read happens only where its answer is needed: a sticky flag (the GL error) is read when a report is made, a picture after
  a frame (`Guard.grab`), a failure path once. Test: `tools/guard.test.mjs` page part 4b (no `glCheck` read in 6.5 s of play).
- **A feature is never cut down to fit a device: its cost is made smaller instead.** Build 452 capped dynamite on phones at power 10
  (a power-14 blast measured ~215 MB at once against a phone budget of 260 MB); Anton (2026-12-02) asked not to limit
  the dynamite, since it already worked fine on his iPhone, and the cap was taken back. What an action costs is measured and held by a ratchet that may only
  go down, and the way down is cheaper data (compact cell lists and undo records, streaming the work), not a smaller action. Test:
  `tools/boommem.test.mjs` (as a phone: every power stays reachable, the memory a power-14 blast takes at once and what it keeps
  after a collection stay under `tools/boommem.json`; `UPDATE=1` lowers the ceilings after a saving). A ratchet measures the thing
  itself, not a moment of the clock: the memory a blast takes is what is alive (after a forced collection) at every quarter of a
  second while its job and the gravity run, and the worst of those looks counts. Two looks at fixed seconds measured garbage and, on a
  busy machine, the middle of the job: 149 to 193 MB for one build, where the live peak is 100 MB every time.
- **How large an action may be is a choice of the design, one for every device and every way in.** The largest charge of dynamite is
  50 cells across, 10 m (`BOOM.top` 9, `BOOM.R`): Anton (2026-12-03) set that size; the ladder went up to 200 cells across before,
  a crater of 40 m that no dynamite makes. A limit of that kind is the same on a phone and a desktop (the rule above stays: a
  device never gets a smaller action than another), and it stands at the one door every charge goes through (`Boom.add` clamps the
  power of the player's buttons, of a saved game and of a charge that comes by the net alike), so no path has a larger charge
  than the buttons show. The machinery made for the old top (the job over frames, typed work lists, the least number of undo steps)
  stays: charges that go off in one frame are still one blast of any size. Tests: `tools/boommem.test.mjs` (the buttons stop at the
  top on a phone, the top is 50 cells across, a charge from elsewhere is clamped), and every blast test takes its largest charge from
  `BOOM.top`, not from a number.
- **Nothing hangs in the air after a blow: support passes through faces only, and gravity is measured as far as the blow reaches.**
  Anton asked (2026-12-02) that everything within the reach of a blast and twice as far out fall under gravity. The gravity kernel
  (`src/game/77_fall.js`, the Rust twin `wasm/fall`) gives every block the cost of its cheapest way to the ground; that way goes only
  through shared faces: two blocks touching along an edge hold each other only when a block beside both closes the corner (a corbel in a
  wall), a touch at a corner alone holds nothing, and a block that held on to nothing even before the blow goes with whatever it touches
  that falls or that the blow took. The region the kernel sees reaches twice the blast round (`Crash.reg(cells, reach)`), earth and sand
  are blocks like the rest (only the border of the region is an anchor), the crater's edge is ragged by smooth noise rather than per
  cell (no lone cubes left on its rim), and once a command has nothing more in flight, rubble that came to lie on nothing falls on
  (`Crash.firm`, the same command, so one undo still takes all of it back). Tests: `tools/fall.test.mjs` (an edge or a corner holds
  nothing, a corbel holds, a leaf on a corner goes with its crown), `tools/boomhang.test.mjs` (blasts of power 6, 10 and 14 by houses
  and trees: no solid block within 2R is cut off from the ground; undo brings the world back exactly; the same blast twice gives the same
  world).
- **Gravity acts on the loss of support, never on its absence, and the world itself tells it of every loss.** Anton asked
  (2026-12-03) that bridges fall when their piers are destroyed, that gravity act in the whole world, and that the player still may
  put blocks into the air. One law answers the three: a block that was joined to the ground before a change and is not after it
  falls with what it carried; a block put into the air never lost anything and stands; a platform in the air that got a post falls
  when the post goes; a block taken out of what stands in the air takes nothing along (the kernel: a cell taken that held on to
  nothing brings nothing down). The door is one and nobody calls it: `Land.set` and `Land.clear` tell `Bear.lost`
  (`src/game/78_bear.js`) that a cell which held something has become empty, at the place where they tell the water
  (`Flood.near`). Before, only a blow asked gravity (a crash, a blast: `Crash.note`), so a pier taken away by the pickaxe left its
  bridge in the air. Not a loss: a step of the history taken back or done again (it carries what it brought down), an edit come
  over the net (the device that made it worked the fall out), the builders' own blocks, the fall itself, a blow that took its
  picture before it struck. A system that removes blocks gets gravity by writing through `Land`; one that must not be heard says
  so at the door (`Bear.mute`), never by a path of its own. Tests: `tools/bridge.test.mjs` (a real viaduct: the pickaxe cuts a
  pier, the deck it carried comes down; blocks in the air stand), `tools/fall.test.mjs`.
- **Whatever a change brings down belongs to the command that made the change.** Every block command is one kind of thing, a diff
  that may grow after it was done (`Cmd.diff`: the pickaxe, a crash, a blast, the crane). The fall and where it lands are added to
  it, so one undo step brings back the pier and the bridge, and a redo takes them again without asking gravity twice. A question
  not answered when its command is taken back is owed and asked when the command is done again (`Bear.again`). What the world
  takes by itself, with nobody's command, becomes a step of its own only when something comes down for it.
- **A question costs what it asks: the picture grows only while its answer leans on its edge.** A tap of the pickaxe looks at a
  few thousand cells (`BEAR.r`), not at the region of a blast. The edge of a picture is an anchor of its own kind (254) and the
  kernel says whether its answer leans on it (`Fall.lean`): a block whose cheapest way ends at the ground has its real cost in any
  larger picture, one whose way ends at the edge may not. An answer that leans is no answer: nothing of it comes down, the
  picture doubles (up to `BEAR.top`, within the land in memory: gravity never makes land), so a cut pier looks as far as the next
  piers. An answer that leans on no edge is the answer of the whole world: `tools/fall.test.mjs` holds that on a viaduct, a
  house, a tree and 240 cuts of random worlds, both twins (JS, Rust) agreeing on every picture. The ground of a picture is two
  cells under the lowest cell taken: what hangs lower than the cut is not asked yet (a known limit).
- **A heap is settled until nothing moves.** Rubble is laid where it was to land when the blow struck; what it was to land on may
  come down a moment later. `Crash.firm` lets down what lies on nothing, and a piece that lay on one that just went down has
  nothing under it only after that, so the look is repeated while anything moved (a layer a frame; all at once when the world is
  written, `Crash.settle`). The report (2026-12-03): after a blast, scattered stones sometimes stopped in the air; one look let
  down only the bottom layer of a heap thrown onto a roof that then fell (15 stones left 13 to 15 cells over the ground). The
  general rule: a pass that changes what the next pass would find is run to its fixed point. Test: `tools/rubble.test.mjs`.
- **A copy of the world follows the world.** Work that takes many frames may keep a copy of the land (the box of chunks the
  blasts stage in the core, `BoomCore`), and the world goes on being written meanwhile: the rubble of the first charges comes
  down, a car rams the heap, a fall is laid. Whoever keeps a copy is the land's twin (`w.twin`) and is told at the land's own
  doors: `Land.set` and `Land.clear` tell `put`, `Land.occPut` tells `occ`, and a cell kept for a block on its way is marked
  wherever it is kept (`Crash.keep`). What the copy cannot take in (a block into a chunk held as one id) and what is written a
  chunk at a time past those doors (running water, grass, a worked field: `touch`) makes it stale, and a stale copy is staged again before its next answer (`BoomCore.fresh`). Found by the merge queue
  (2026-12-03): on a slow runner one ball of 104 differed from its JS twin; the copy knew only of what the charges took, so
  with slow frames a ball left the rubble lying in it (90 balls of 100 at a tenth of the frame's budget) and the result
  depended on the frame times. The general rule: no answer comes from a copy that was not told of a write; a copy is fed at
  the door the write goes through, never by each writer. (The doors for a whole chunk, `Land.arr`, `back`, `brickIn` and `regen`, told
  nobody and left it to their callers: running water and the grass did, the turf that grows back 20 s after an edit, `Relax`, did not,
  and a blast aimed three to six blocks by a land that was gone. They tell the twin themselves now.) Tests: `tools/boomw.test.mjs` (the
  stage with slow frames), `tools/twin.test.mjs` (every door of the land once, a copy kept by what it was told).
- **What a blast does never depends on the frame times.** The charges of one frame are carved over many frames, and nothing they
  threw is laid while that work goes on: a block that has arrived stays a cube at its place and becomes a block when the work is
  done (`Crash.update`, `Boom.update`), as in the blast of one frame, where every charge went off before anything landed. Before,
  rubble of the first charges came down in the balls of the last, which took it on a slow device and left it on a fast one (the
  same hundred charges moved 106 000 or 171 000 blocks). The general rule: work spread over frames reads the world it would have
  read in one frame; what it produces itself waits for its end. Test: `tools/boomw.test.mjs` (`laid` is 0 with slow frames).
- **An order that decides a result comes from the world, never from a container.** A blast breaks the things around it into
  blocks and aims them one after another, each past the cells kept for the ones before, so the order of the things is part of what
  the blast does. It was the order the world holds its things in (`w.insts`): an undo puts a thing back into the first free slot,
  and every device makes its land in an order of its own, so the same blast in the same world wrote another command (the blocks
  of two things changed places in it). The things round a blast are taken in the order of their places (`Boom.ord`). The general rule:
  where the turn of a thing can change what comes out, the turn is sorted by what the thing is and where it stands. Test:
  `tools/boomhang.test.mjs` (the same blast twice, after an undo: the same command, row for row).
- **A thing is matter: whatever takes or changes the cubes of the world does the same to the cubes of a thing, and what is
  left of the thing is the thing it was.** A thing put into the world (a door, a table, a rug) is made of cubes of the size of
  a block: its body, every part of it, the moving ones as they stand at rest (`model.body`; the mask, `model.mask`, is only
  what never moves, the cells that block). The pickaxe takes the cubes in its box, the brush makes them of the block in the
  hand, the pipette reads them, the ball of a blast takes them by the rule it takes blocks by (`Boom.takes`), and none of them
  asks what kind of thing it is: one door, `Cmd.recut` (the thing with those cubes changed) and `Cmd.swap` (the step of a
  block command that puts it in the place of the thing as it was, so the blocks and the cubes of one act are one step of the
  history). A thing with changed cubes is a variant of its item as one of another size is (`Lib.cut`, kept per list of
  changes, the list travels in the row of the save and of the network): the same drawing with those voxels changed before the
  model is made, so its parts move as before, a door with a hole in it opens, a tap, a move, a save and an undo need no care
  of their own. A thing nothing holds any more comes down as the wall beside it does, as cubes that come to rest
  (`Crash.melt`), never whole, and so does the part of a thing that a cut left joined to nothing that holds it (`Crash.shed`:
  the cubes above the row a pickaxe or a blast took out of a bookshelf come down, the rest stands). What holds a thing is
  measured on the world as it was before the act, for every thing before the first cube is taken: a lamp on a desk the blast
  bit into has lost its hold though the desk is still there under another name. A thing that stands on end at a wall is no
  other kind: what blocks is the box around it, its body is every cube of its model at the cell of that box the cube stands in
  (`maskCells`). Before, a door was the exception four times over: its leaf was no cell of it, the ray of the pickaxe and of
  the brush went through it (the pickaxe only named furniture), a blast took a thing whole or not at all by the distance to
  its box, and a thing that lost its footing in a blast went straight down as it was: the doors of a house that was blown up
  stood on its rubble. Not done yet: a thing does not fall when the pickaxe takes the floor under it (the gravity of the
  world, `Bear`, does not hear of things), the builders do not mend the cubes of a door, a vehicle that breaks through a wall
  does not take the cubes of things. `tools/thing.test.mjs` (the front door of the home and a piece of furniture: the body,
  the ray, one cube taken and the door opens, the row of the save, the brush, a wide pickaxe, a blast beside the door, a layer
  cut out of a bookshelf, a thing on end, a door on a wall the foot of which is blown away, undo and redo of each).
- **A cell kept for a block is let go on every way that block can end.** A landing cell is kept from the aim to the landing
  (`Crash.keep`), and a kept cell holds what lies on it (`Crash.loose`). A block that crumbles on a body, goes into the water or
  comes to rest elsewhere frees its cell (`Crash.free`); it did not, and the stone laid over it hung one cell over the ground for
  good wherever a car or a person passed under the rubble (the second cause of the stones in the air, 2026-12-03; it came and
  went with the traffic, so the test failed one run in several). The general rule: whoever takes a reservation names every exit
  that returns it. Test: `tools/rubble.test.mjs` (the blast among bodies: one landing in five crumbles).
- **After a blast every inhabitant gets up and leaves its danger zone, by one rule.** Anton asked (2026-12-02) that after a blast
  every inhabitant get back on its feet and disperse. A blast is an event with a danger zone (`Evt` `ev.must`, twice the reach + 4 cells): every
  person in it runs out of it whatever their temper (`Evt.pick`), a resident whose home is inside goes along the street out of it and
  waits there (`Life.flee`), every animal (wild, tame, the player's own) sees it as the worst threat (`Etho.danger`, kind `blast`) and
  runs beyond it whatever its usual flight (no freezing, curling up or bluffing), and whoever the blast left inside rubble stands up on
  the nearest free floor (`Boom.pass` → `Occ.stand`). An animal with nothing under its feet falls to whatever is below (never hangs
  over a fresh crater) and scrambles out of the pit up ledges as high as the rim of a crater that deep (`Nav.sink`, `Nav.pit`, `c.ldg`; a field
  of a body means one thing: the ledge used to be written into `c.pit`, the pitch of the body in the picture, and every animal that
  fell into a crater was drawn on its back for good). Whatever is in the way is a part of the rule, not an excuse: a walker stopped
  by a fence tries round it in wider and wider turns (`c.fk`), a climber plans a way to any stand farther from the blast (planner goal
  `away`) and gives up a way that rubble has shut (`Etho.walk3`), and a body caught in rubble that came down later stands up again for
  as long as the danger lasts (`Boom.up`). Test: `tools/boomflee.test.mjs` (the rule of people for 400 tempers and roles;
  a charge among the pets and wild animals on the home lawn: all of them leave the zone, nobody stays in a block, hangs in the air or
  is drawn on its back).
- **No action freezes the game: work longer than a frame is a job spread over frames by a time budget.** Anton's v465 report
  (2026-12-02) showed `Boom.update` holding a frame for 0.8 to 1.5 s, once per charge of power 14: the ball, the picture for gravity,
  removing and throwing the blocks all ran in the frame the fuse ended. A blast is now a generator (`Boom.blastsG`) that `Boom.work`
  runs for `BOOM.ms` (10 ms) a frame: the same steps in the same order, so the blocks removed are the same whatever the frame times;
  what a player must see at once (the flash, the sound, the dust, everybody running) is not part of the job. While a job waits, the
  history finishes it before an undo or a redo (`Boom.finish`) and the gravity picture is not sent off (`Crash.update`). The picture
  is sized by the highest chunk with anything in it, filled a row at a time through chunks of one block, and the cells noted go
  straight into typed arrays. Test: `tools/boomframe.test.mjs` (the largest charge and power 8; powers 14 and 10 until 2026-12-03: no frame of
  `Boom.update` over the budget, the crater carved within seconds, the same blocks removed as by the one-frame blast, undo in the
  middle of carving finishes the blast and takes it back). The record of the blast is counted in steps as well (`growG` of a command,
  `Fix.recG`, `BOOM.cut` rows a step): in one piece, with what the builders are told of it, it held a frame for 56 ms at power 9.
- **A first build comes in steps too, and whoever needs it at once makes the rest.** A report from a phone (build 566) showed
  `Folk.update` holding a frame for 881 ms at the start of a visit: the game had been left in a town, and the frame that first asked
  made the census of the town (`Folk.pop`), its car net and cars, the net its walkers find their ways on (`Folk.nav`) and the days of
  everybody who drives with the stalls of the day (`Folk.pool`), all at once; in the frames after it every search of a way on foot
  (`Folk.route`, two a frame) took up to 100 ms in a city. What a system keeps about a place is work like any other. The rule has four
  parts. (1) One code path: the build is a generator (`Folk.popG`, `Folk.navG`, `Folk.poolG`, `Folk.routeG`) and the call that
  answers at once (`Folk.pop`, `Folk.nav`, `Folk.pool`) runs the same generator to its end, so built in steps is built at once by
  construction, not by two functions kept alike. (2) Nobody sees a half: the build writes into its own variables and hands the
  result over in its last step (`P.folk`, `P.nav`, the record of the day `P.pm`). (3) One build of a thing: a build under way is
  kept where everybody finds it (`P.pg`, `P.ng`, `P.plg`, `Folk.rq`), and whoever needs the answer before the frames get there (the
  card of a resident, another system) finishes that one; no second copy is started. (4) The frame gives it time, not a count: the
  first build gets `FOLK_WARM` ms a frame before the first resident has a body (`Folk.warm` in `Folk.update`), the searches of ways
  end at an hour (`Folk.due`) and one that is not done goes on in the next frame before another begins; outside a frame (a tool, a
  card) there is no hour and the answer comes at once. The same for what is known to come: the stalls of tomorrow are made ahead in
  the last half hour of the evening and their days handed over at midnight (`P.pd`, `Folk.day`). The page's plan of the town itself
  (0.1 to 0.8 s in one piece) is a build of the same kind (`Settle.planG`, `Settle.step`, the rule "A job longer than a frame is
  made in steps" above): a game resumed in or near a town makes it a few ms a frame while the body waits for its ground
  (`Walk.arriving`, `Walk.arrPlan`), a town the player comes to later has it made ahead by the land's queue (`Land.townAhead`);
  the pitches of a feast are laid in such steps too, inside the walkers' net (`Fest.onNavG`: 100 ms and more of a city in one piece;
  `tools/festroad.test.mjs` wants no step longer than half of the whole);
  the car net is a build of the same kind (`Urban.netG`, `Urban.graphG`; `Urban.net` and `Urban.graph` run them to their end,
  `P.netg`), and **one who can come again does not make the rest**: a van of the frame (the post, the ice cream, the circus) asks
  `Urban.wait`, which gives the build `URB_SOON` ms and tells it to come in the next frame; only one who cannot go on without the
  answer (a car that reaches the town on its road) finishes it. Tests: `tools/warm.test.mjs` (no browser: `Folk.update` frame after frame on
  towns it has not seen, the longest call 22 ms of the reference machine where it was 48 to 151; made at once, in steps, with
  somebody asking in the middle of every part (the car net too) and with tomorrow made ahead: the same people, cars, stalls and days; midnight makes
  no driver's day anew), `tools/townstart.test.mjs` (a game saved in a city and resumed: the plan is made in steps in the wait, no
  `Town.update` over 120 ms where the first took 186 to 240, the people whole within a second).
- **A record is whole when its maker hands it over: no reader fills it in for the others.** A report from a phone (build 674) showed
  the frame of the sports grounds stopped by an error on arriving in a town: `Sport.grounds` read the height of the town from
  `P.s`, the settlement of the plan, and there was none. The plan had no such field of its own. The census of the residents wrote it
  into the plan in passing (`Folk.popG`), and thirty readers in twenty files read it; as long as the census was made in the frame
  that first saw the town every reader came after it. Once the census came in steps (the rule above), a system of the frame could
  ask the plan first. The readers that guarded themselves were no better off: `Sport.day` kept an empty timetable for the day and
  `Sport.site` found no meadows, quietly. Making work lazy or stepped changes who comes first, so the order of the askers must
  never be what a record rests on. The rule: (1) a field that readers of a record use is written by the maker of the record, before
  anybody can get the record (`Settle.planInit` puts `s` into the plan it starts; the half-made plan the steps hide has it too);
  (2) what is made later than the record is reached through the call that makes it (`Folk.pop(P, s)`, `Sport.grounds(P)`,
  `Urban.net(P)`), never by reading the field and hoping somebody has been there; (3) nobody else writes the maker's fields.
  Test: `tools/planown.test.mjs` (the plan names its settlement at every stop of its steps and before any census; the frame of
  the grounds, `Sport.tick`, runs on a plan nobody has counted the residents of and finds the grounds it finds after the census;
  no file but `34_settle_plan.js` assigns the settlement of a plan).
- **What a maker is spared it is handed whole, and a preview is not the world: the answer of a generator never rests on which
  thread asked, when, or in what mode.** A town had towers on the page (their furniture, their lifts, their residents) and other,
  lower houses in the blocks of the world, so upper storeys of furniture hung in the air. The plan of a settlement is made by every
  thread for itself, and two threads made two plans. Followed back, the plans differed by a road into the town, the road by a
  railway, the railway by the towns of its region, and those by the land they were sited on. The page's terrain works its road to
  town out while it is being made (`Terr.roadPlan`, `Terr.mkLink`) and sites the settlements it asks about on the land as it is
  then, before the landforms round the home are placed (`Terr.formHome`). A worker's terrain is spared that work and takes the
  result (`opt.tPre`), and the result did not come whole: the settlements of the making stayed behind, so the worker sited the same
  cells later, on the finished land, and got other towns; the road to town came without its width and heights, so no block of the
  worker's land held it; the town at its end came as a copy that was no settlement of the worker's land. Beside it lay the same
  fault in another dress: a terrain in a preview mode (`hole`: the picture of the start screen, `_fastHz`: a saved game shown before
  it is entered) leaves the roads between the settlements out to be quick, and the game took its caches over (or put the flag down
  on the same terrain): streets of towns grown with no road coming in, mills and wind farms sited as if no road were there, no
  airport. The rule: (1) a generator's answer is a function of the seed and the place; a thread, an order of asking, a mode, what
  happens to be known there are no inputs; (2) a thread that is spared a piece of making takes everything that making left, as one
  record its maker builds (`Terr.pre`: the registers of the street, the whole road to town, the settlements sited on the way; the
  town of the road goes as the place of its cell and is tied to the settlement of the taker, `Terr.tie`), never a list of fields
  picked by the sender; (3) sharing between threads (`StShare`, `RdShare`, `MemoShare`, `Facts`) spares work and is no source of the
  world: a thread told nothing makes the same thing; (4) what a quick mode made is never kept as the thing: the terrain that follows
  a preview takes only what is the same in every mode (`Terr.left`, `Terr.adopt`, `TERR_SAME`; the settlements as sited, with
  nothing made of them, `Settle.sited`), and a land that goes on from its preview into the game gets a terrain made anew
  (`Land.real`); a cache that is to be carried joins `TERR_SAME` only with a line in the test. No generator version: the worlds
  are what the page, a device without workers and the tests always made; the workers come back to them.
  Test: `tools/handover.test.mjs` (the page's land, the message of the pool through `structuredClone`, the land a worker makes of
  it with nothing shared: the road to town whole, the same settlements, ground, roads into the towns, railways and stations; the
  plans of the two towns of the reports, towers and all; after a preview and after `Land.real` the same ground records, roads,
  mills, wind farms and airports as a terrain that never was a preview).
- **Work never skips land that is not loaded: it asks for the land ahead, holds it, and makes what is still missing itself.** The
  first job left out every column the world had not made yet (the gravity picture, the landing of a thrown block), so the same blast
  gave another world depending on what happened to be loaded and on how the frames fell. What a piece of work will touch is known
  before it starts (`Boom.box`, `BOOM.land`: the reach of the gravity picture; the columns thrown blocks come down in farther out
  are found when the blocks are aimed, `Boom.flingG`): it is asked from the workers
  nearest first while the fuse burns (`Boom.pre` › `Land.have`), kept from unloading and from the cold eviction until the job ends
  (`Land.held`, `Land.release`), and a column still missing when the job needs it is made by the job itself, a column a step under
  the same budget (`Boom.needG`). Tests: `tools/boomhang.test.mjs` (the same blast twice gives the same command, cell for cell, with
  the living world held still: cars and bodies are a part of the world, not of the blast), `tools/boomframe.test.mjs` (no frame over
  the budget while the land is being made). The land a piece of work asks for is the land every part of it reads, from one number:
  the box staged in the core reaches as far as rubble flies (`BOOM.far`), farther than the gravity picture, and `BOOM.land` did not
  count it, so staging made the columns between the two itself, all in one step (30 columns, 80 ms of a frame at the bang of the
  largest charge; the test saw it once that charge was the first to go off in it). `BOOM.land` now covers both, and the job asks
  for the whole staged box before it stages.
- **Work lists of millions of cells are typed arrays, and nothing kept for later closes over them.** A blast of the top power (Anton's
  iPhone killed again after ×12 ➕, build 461) took 215-286 MB at once and kept ~100 MB: its cell lists were JS arrays (8 bytes a number
  plus the doubling slack), the undo record kept 16 bytes a change and the slack the gravity left, and the undo steps of the things it
  blew away were closures made inside `Boom.blast`: V8 keeps one context per function for all its closures, so each step held the cell
  list of the whole ball for as long as it stayed in the history. Big lists are typed (`Int32Array`, `Recs` at 10 bytes a change with
  16-bit offsets, its slack dropped after each batch); a closure that outlives its call (an undo step, a timer, a handler) is made by a small
  helper of its own (`Boom.opInst`, `Boom.opCar`), never inside a function that holds big data. Tests: `tools/boommem.test.mjs` (what
  stays after a collection), `tools/recs.test.mjs`.
- **A budget of the history never takes the step that was just made, nor the few before it.** The history keeps 300 steps and 2 MB
  (`Hist.MAX`, `Hist.MAXB`). A blast that was heavier than the budget stayed while it was the last step, but the living world makes
  steps too: a driver that bumped four blocks of a fence after the blast pushed the blast out of the history, and nothing could take it
  back (the last case of `tools/boomhang.test.mjs`, one run in four: the history held one step, the bump). The rule is the one of image
  editors (GIMP: a least number of undo levels is kept whatever the undo memory says): the newest `Hist.KEEP` (8) steps stay whatever
  they weigh, the budget takes only older ones, and the newest have a bound of their own (`Hist.HARD`, 8 MB). The budget is counted in
  the bytes the records hold at that moment (`Hist.weight`), never in cells, and everything that is over is packed before anything is
  forgotten. Test: `tools/undo.test.mjs` (the model: forty large blasts all stay; a small step after a big one, the big one leaving when
  it is older than the newest, the hard bound).
- **A finished step is kept as its net change, packed; what is at work is kept as rows.** Pieces in the air, water on its way and a
  question to gravity hold numbers of rows of a command's record, so the record is a list while they live (`Recs`, 10 bytes a change).
  Once nothing works on the step (`Hist.still`) it becomes bytes (`Recs.seal`, `CellOut`): the net change of every cell, by chunks of
  16³, as runs over a palette of changes. `Hist.tidy` packs one step at a time, within `Hist.MS` of a frame; undo and redo spread it out
  for the moment; whoever adds a row gets the list back. One packer serves every record of the kind: the player's steps, the water of a
  step (`Wet`), the water of the other players' steps (`Flood.ext`), the log the owner keeps of each guest (`Net.logs`, at most
  `NET_LOGB` a guest; it was a `Map` of arrays under text keys). Measured on six blasts of a town (powers 8 and 14, 23 to 61 thousand
  changes): 2.34 MB → 105 KB, 10 bytes a change → 0.45.
  The world is a function of the seed, so the ids before a step could be left out and generated again: 72 to 99 % of them are the
  seed's. It was measured and not done: a palette with runs already holds them for almost nothing, so it saves 0 to 35 % more (a few
  KB a blast), and an undo would generate 24 to 100 columns in a frame (60 to 180 ms on a desktop). Playing a blast again from its charge
  is no undo either: where the rubble comes to lie depends on the cars and people that were there. Leave out what the seed gives where it
  is the bulk of the data (a save keeps only the chunks that were changed), not where it is a palette entry. Built on the palette and run
  coding of voxel engines and on the compressed change sets of FastAsyncWorldEdit. Tests: `tools/recs.test.mjs` (a crater with rubble,
  random records near and far, growth after packing), `tools/undo.test.mjs`, `tools/floodk.test.mjs` (packed water), `tools/netlog.test.mjs`
  and `tools/net.test.mjs` (a guest's log).
- **A change belongs to the newest step that had come to the cell, whoever makes it; what was written is never rewritten.** Undo goes
  back from the newest step, but steps overlap in time: the rubble of one charge comes down in the crater of the next, gravity takes for
  the first what the second had left. Kept in the older step, such a change was taken back last and wrote what it had found, the air of
  the crater, over the ground that was there before both: eight charges close together left 13 239 cells wrong after eight undos. All
  records are written by one clock (`Recs.seg`), and rows an older step wrote in a newer one's cells after it are handed over to it
  (`Hist.hand`, when it is taken back; `Hist.settle`, before the older one is packed). A step is packed after the older ones that were at
  work with it (`Hist.ready`). For the same reason `Crash.firm` adds a row for a stone it takes away, never blanks the old one, once
  a newer step exists: that step may have lifted the stone and put it back. The order is the one of a log with a logical clock (Lamport,
  1978). Tests: `tools/undo.test.mjs` (400 random histories of steps at work together, taken back and done again), `tools/undotwo.test.mjs`
  (the game's own rubble rules).
- **A stage marker never runs ahead of the data it promises.** A water source (`Flood`, `src/game/77_flood.js`) was marked as running
  (`st = 2`) when its lake was measured, but the queue of its way (`P.B`) was made only when `invade` first ran, a frame later if the
  frame's time was used up. A repair crew putting a block back in that frame (`Fix.put` › `Land.set` › `Flood.near` › `open`) pushed
  into the queue that was not there: `Fix.frame` threw again and again (Anton, build 465, four times in one place). Whoever reads a stage
  checks the data itself (`!P.bh`: the way has not started, the cell joins the seeds `invade` takes first), and a new stage sets up its
  data before it says so. Test: `tools/flood.test.mjs` part 4 (a cell opened between the lake and the way).
- **No layout is written inside a ResizeObserver callback.** The HUD laid itself out in the callback of its observer
  (`src/game/70_walk.js`): a size it changed there was observed again in the same frame, and Safari reported "ResizeObserver loop
  completed with undelivered notifications" on the error card (Anton, iPhone, build 461). A callback only asks for a layout in the next
  frame (`requestAnimationFrame`, one at a time). Test: `tools/resize.test.mjs` (every observer callback of the page, watched by a
  MutationObserver, writes nothing to the DOM; the HUD is still laid out after each change of size).
  Every row that another part stands next to is observed itself, not only the box round it: the row of a tool's buttons (`#sub`) grew
  with a longer name while `#bottom` kept its width, and the column of the hand stood on a button until something else moved. Test: `tools/hud.test.mjs` part tools.
- **Whatever changes the item of a unit changes it in every look of the unit.** A vehicle with beacons has two looks of itself, swapped
  several times a second (`c.instA` / `c.instB`: the police car, the fire engine, the works truck). `Dent.bake` gave the dented model to
  the look worn at that moment only: the other look kept the item before it, the next bake (or the car driving out of the dents' range)
  freed that item's model, and the beacon swapped to a look whose model was gone: `Mesh.upload(null)` threw in `Shadow.update` and WebGL
  reported 0x501 and 0x502 (Anton, build 484, after a blast with the police and the fire brigade around). The two looks are made in one
  place (`Town.looks`) and the item is changed in one place (`Town.wear`, all looks). A model that kept no copy of its vertices and was
  freed is never uploaded from nothing: whoever still draws it is told once by its name (`ItemModel.mesh`) and draws nothing. Test:
  `tools/dentlooks.test.mjs` (three vehicles, two bakes, both looks drawn in turns, a freed model drawn on purpose).
- **Only what runs through `Guard.run` can rest.** The circuit breaker leaves a system out for a while after it failed again and again,
  and says so. An error reported from outside `run` (the frame's own, a worker's, a promise's) has nothing that would be left out:
  counting it into the breaker logged a rest of 60 s 149 times in ten seconds while every frame went on failing (Anton, build 484).
  `Guard.fail` counts and logs any error, and rests only the record it got from `run`. Test: `tools/guard.test.mjs` (unit part 2b).
- **A number that is not one stops at the first gate, with the name of who brought it.** A height that was NaN in a police car stayed for
  good (its height follows itself), went on into the rider, the eye, the camera and the listener of the sound, and the browser threw
  "AudioParam: non-finite" in every frame's draw, 1192 times (Anton, build 484; the report printed the height as 0). Three gates, each
  told once by name through `Guard.fail` (its stack names the caller that brought the number): `Town.place`, which every vehicle passes
  every frame (`Town.sane`: back to the last good pose, the springs at rest: one infinite tilt turns the whole spring state into NaN in
  one step); the start of `Walk.update` for the player (before the walk: its searches for the floor never end at a height that is no
  number, the page hangs); `Sfx.hear` at the border of the browser's API, which throws (the ears keep their own copy of the last good
  pose). A gate is not the fix of its cause: the report it makes names the system to fix. Follows from it: a value that follows itself
  (`y += (target - y) * k`) keeps a NaN for ever, and `x < limit` is false for NaN, so a guard written that way lets it through
  (`!(x <= limit)` does not). Test: `tools/pose.test.mjs`.
- **A gate stands before the first reader, not only after the last writer.** `Town.place` is the last thing a vehicle's step does, so a
  speed that was not a number was read by the whole step first: the driver of the police car lost its physics (`Pilot.near` asked for
  land at a place that was no number), the plain path added the speed to the place along the way (`lg.s`), which stayed NaN for good and
  compared as arrived (`s < L` is false: the ride ended), the way driven and the wheels took it too, and the gate at the end saw only the
  pose made from all that: back to the last good one and a report with the wrong names (x, y, z, yaw, not v), every frame anew (the whole
  suite on main, build 509: pose:car said it 32 times). So the same question is asked twice a frame (`Town.whole`, the list `POSE`): where
  the step of every vehicle begins in `Town.update`, before any driver, and where it ends in `place()` (what the step itself made). The
  report names the number that was none, once; `Town.sane` also zeroes what is already NaN in the vehicle beside its pose. A check at the
  end of a step guards the readers after it; the readers inside the step need it at the start. Test: `tools/pose.test.mjs` (part car:
  nothing in the vehicle is NaN afterwards, told once, the place along the way goes on; the same for every kind of vehicle about).
- **One name on a shared object has one meaning.** Where the number in that car came from: `c.bw` was the rate of the body's roll for
  the springs (`Susp`, `Roll`, `Drive`) and, since the taxi's look ahead and `Occ.keep`, the block that stopped the car: a list. A
  driver's car on the physics that was held at a block read that list as its roll rate, and one step later its roll, height and speed
  were no numbers (the police car of build 484, and every report of `Town.place` since); the taxi read the springs' number as its block,
  so the place it banned for the way round was nowhere. The block has its own name (`c.wbk`). A vehicle is one object written by a
  dozen systems: before a field is added, `grep 'c\.<name>\b'`; a name of the pose (`POSE`) holds a number or nothing. Test:
  `tools/pose.test.mjs` (read without running: no line gives a list, an object or words to a name of the pose; and the list written
  there is told once by its name, nothing made from it).
  The same again in build 566: `c.rl` was the way of an emergency call along the roads (`Town.dispatch`, build 239) and, since the
  tumble, the record of a body that went over (`Roll`, `78_roll.js`). From the moment the way of a call was found the fire engine
  "tumbled" with a way for its record, its height was no number, the gate put it back, and the next frame made it again: one report
  a frame. The way of a call has its own names (`c.cwy`, `c.cwb`, `c.cwV`). Two rules from it: a record of the body's physics
  (`c.rl` the tumble, `c.sg` the springs) is made in the files of the body alone, any other file may only take it away (`= null`;
  read without running, part 7a of the same test); and what the gate puts back is whole (`Town.sane` ends the tumble too: a record
  inside the vehicle that holds no numbers would make the same pose again, and "told once" would be told every frame).
- **An adaptation has a bottom where a step still helps.** A page that died without a goodbye starts with a third less memory budget
  (`Mem.lvl`), and the quality gives the memory back. But the quality gives back only the picture and the reach of the land: on a phone
  about 70 MB of textures (light volume, shadow map, horizon), a worker and the columns under the feet stay at any quality. Four deaths
  in six minutes (Anton, build 516, an iPhone) took the budget 260 → 169 → 110 → 90 MB: from 110 on the quality stood at 0 with a
  picture of 189×342, `LodPool.count` gave no worker (every column made on the page), and the page died as before, because what killed
  it was not in the count. So the ladder ends at `MEM_FLOOR` (`Mem.at`, `Mem.rungs`, `Mem.top`), a level stored deeper is brought up
  to it, and a step that changes no number is not counted. Whatever steps down by itself (a budget, a quality, a rate) names the floor
  under which a step costs and gives nothing, and a test stands at that floor. Test: `tools/mem.test.mjs` (part ladder: a phone whose
  store says six deaths keeps its worker and settles at quality 2 or more inside its budget).
- **What steps down by itself comes back up by itself.** The budget ladder went down a rung with every death of the page and came up
  only with a new build: a phone stayed on its lowest rung for as long as nobody shipped (build 525, an iPhone at the bottom with a
  coarse picture, whatever it had died of). The way up is paid in the same coin as the way down: seconds of play on screen without a
  death since the level last changed (`st.t`, counted by the heartbeat over any number of visits), `MEM_GOOD` of them give a rung back
  (`Mem.turn`). A death right after a rung given back doubles the wait (`st.k`, up to `MEM_WAITS` times), a rung that held for its wait
  halves it again: a device that has no room for its base budget tries it rarely, one that died of something else is back within
  minutes. An adaptation without a way back is a setting nobody chose; one that comes back at a fixed rate swings for ever, so the
  wait grows with every failed try. Test: `tools/mem.test.mjs` (part ladder: the rule on plain objects, a start with ten good minutes
  stored, the good time counted on screen).
- **A test asserts what the rule promises, not a stronger thing that happened to hold.** The test of the police car asked that the
  car's place along its way never goes back between two looks. It held in one world; in the next (the trunk lines moved the town) the
  car backed out of a corner to the start of its way, elsewhere it took a new way (counted from 0), and a car that waited read its
  place one rounding lower: three honest reasons, one red suite. The rule the test guards says: the numbers of a vehicle stay
  numbers, told once, and the ride goes on. So the test asks that (`along()`: the place is a number; the car drives 20 cells on within
  half a minute), and takes whoever drives by instead of asking for kinds of traffic the world may not send there. Before a check
  goes into a scenario test, name the rule it reads and the honest ways the measured thing may move. Test: `tools/pose.test.mjs` (part car).
- **Time away is no freeze, whatever order the browser tells it in.** A gap between frames is a freeze only when the page was on the
  screen all the while. The rule used to rest on the browser's word coming first ("visible", then 1.5 s of quiet); a phone's Safari
  runs the first frame back before it says so, and 12.3 s in another app were reported as a freeze of 12753 ms between frames (Anton,
  build 523). The page remembers that it left (`Guard.hid`, set at "hidden" and at pagehide), and the first frame back starts the
  quiet time itself (`Guard.begin`). What a report says about the page's own time must not depend on the order of two events of the
  browser. Test: `tools/guard.test.mjs` (page part 8b: hidden, 9 s without a frame, a frame, then "visible": no freeze; the same gap on
  the screen: a freeze).
- **Whoever waits for the land waits for the place it will use.** A ride of the arrested player that comes back (a reload, another car
  after a blast) stands on the road nearest to the player. `Law.restore` waited until the land under the PLAYER was there, asked whether
  the piece of road 31 cells away was there too, and when it was not yet (a worker's land comes a moment later) put the car beside the
  player instead: inside the house, from where the physics threw it onto the roof. It stood there for good, the player in handcuffs on
  its back seat (red `pose:car` on main from build 537 on, once the workers lived again). The wait now names the place that will be
  used (the snapped point of the road), and the second choice is asked the same question as the first: with no road in reach the car
  takes the nearest place around the player where its body is in nothing (`Law.clear`). A fallback that skips the question its first
  choice had to pass is where bodies end up inside things. Test: `tools/pose.test.mjs` (part car: the road "not there yet" by
  `Town.loaded` itself, the ride waits; then the car stands on that road in nothing; the place the player starts at, inside the house,
  gives a clear place within 40 cells).
- **Whether a ride still exists is asked of everybody who keeps vehicles.** `Drive.tick` lets the player go when their vehicle is no
  longer there, and it looked for it in the list of the street only (`Town.cars`). The helicopter of the police flies outside that list
  (`Law.H`), so whoever it had caught was seated on board and dropped to the ground in the next frame, while it flew on to the station
  without them. Test: `tools/law.test.mjs` part c (the player lands with it, beside the station).
- **A landing place is measured with the machine that lands.** The police helicopter chose open ground by a square of 9 cells, the size
  of its skids, while its rotor reaches 16 to 20 cells: it came down until the rotor sat on the crown of a tree beside the place, 20 cells
  over the ground, and let its passenger out there. `Rotor.room` asks for the whole body at any heading, each part at its own reach and
  height, with 2 cells to spare. A machine that is held up over the ground all the same (something grew or was built there) has not
  landed: it goes up and takes another place (`Law.pad`, `H.no`). Tests: `tools/rotorroom.test.mjs` (where there is room, the physics
  itself comes down at every heading), `tools/law.test.mjs` part c.
  The place is the nearest there is, however far: with the yards of a city built up there was none within 48 cells of the station, and the
  helicopter came down on its roof, 37 cells up. Now it looks ring by ring, a few a frame while it waits over the station, up to 210
  cells (`PAD_FAR`), and the roof is left for a city with no open ground at all. A ring whose land has not loaded is waited for, up to 20 seconds
  (`PAD_WAIT`): what is not known yet is not a no. One wedged between blocks on the way down (it hung under the eaves of a
  roof for good, the player on board) lets the player out after 12 seconds (`PAD_HELD`).
- **Who follows matches the turn, not only the speed.** The pilot of a helicopter added the speed of the one it follows to its own and
  counted all of its lean for stopping beside them. Someone who circles takes most of that lean only to be kept up with, so it came in too
  fast, flew past and swung round a dragon rider 90 to 280 cells off. `Rotor.aim` leans with the turn of the point it follows as well
  (feedforward of the acceleration, as in the guidance of a pursuer), and stops with what the turn leaves of the lean (the two are square
  to each other: √(a² − t²)). Tests: `tools/rotorchase.test.mjs`, `tools/law.test.mjs` part b.
- **A state that waits for a thing ends when the thing is gone.** The arrested player rides to the station in `Law.car` (`st` 3 or 5).
  When that car was destroyed on the way (a blast by the road, a fire), the state stayed: handcuffed, no car, no cell, for good (found
  while looking for the cause above). The state checks that its car still exists and takes the way a reload takes: another car on the
  nearest road (`Law.restore`). Test: `tools/pose.test.mjs` (part car).
- **A crash is told until somebody took it, not for ever.** The story of a visit that broke off (`Log.crash`, storage `logc`) headed every
  report made afterwards: the freeze of build 481 was still the first thing in the reports of 484 and 485, where nothing of it was left
  (Anton, build 485). It is dropped once it was handed over (Copy or Share of a text that carries it: `Log.sent`; the card that shows it
  keeps it until the visit ends) and once a visit of a newer build ended well. A crash of the build that is running stays until taken.
  Test: `tools/log.test.mjs` (4b, 4c).

- **No statement hides at the end of a comment.** A remark in brackets grows at the end of a line and the statement after it becomes
  part of the comment: the code reads right and does nothing. It happened twice (the push of a worker's job to its queue; the port of a
  home voyage in `77_ship.js`, so a tap on such a ship threw and nobody could board a cruise round the bay). Test:
  `tools/swallow.test.mjs` (no line comment of the game or the build ends with a closing bracket, an assignment or a call, and a
  semicolon; it is one of the checks of the whole source the merge queue runs on every combine).

## Liquids in the voxel world

- **Water that settles to a known end is moved as whole volumes, coarse to fine, never cell by cell.** Anton, 2026-12-02, reported that water
  runs into pits slowly and asked for a better, hierarchical engine (a crater 40 m wide by the sea stayed dry: 900 cells a second and a cap
  of 60 000 cells per opening). `src/game/77_flood.js`: the source is walked as a 2D surface and is endless when it runs into land not
  loaded, is not flat (a river) or is wider than `FLOOD.lake`, else it is a lake with a known area per layer; the way the water takes is
  worked out whole before a cell is written (below); the volume poured follows Torricelli (3·A·√(2gΔh) cells/s, A = cells of the
  breach) with a floor of the whole way in `FLOOD.T` s; cells are written per chunk (one bookkeeping and one remesh per chunk, a chunk
  all of one id becomes one number again), recorded as chunk bitsets (`Wet`) for undo. The end state depends only on the world and the
  opening (never on frame times); water never climbs above its source and never takes cells reserved for falling rubble
  (`Crash.rc`); a cell opened beside the water while it is still running joins it when that pour ends (`P.late`), never an air bubble
  under the water. Any other liquid that settles (lava pools, drained ponds, tides) takes the same path: source → way → front → chunks.
  Tests: `tools/floodk.test.mjs` (offline: sea, lake, river, shaft, shades, undo, determinism, late openings, a million cells in < `FLOOD.T` + 2 s),
  `tools/flood.test.mjs` (the built game: a crater by the sea, undo/redo, a dry inland pit); speed: `tools/flood.bench.mjs <power>`.
- **Water finds its way lowest first, nothing it cannot see is a wall, and it arrives as a front at the speed of a stream.** Anton,
  2026-12-02, build 445, reported that a broken dam fills fast but up to a boundary that is not there and out of order, and asked that
  the water go as a front like a stream, not at once (a flat sheet with a straight wall where the loaded land ended).
  The old engine filled every empty cell below the source's level within the loaded land, treating land not loaded as a wall, and
  wrote it layer by layer from the bottom. Now the way is an invasion: the water always takes the lowest empty cell beside what it
  holds (a bucket queue per layer), a lake gives one cell from its top layer for each one taken and both stop level; land not loaded
  along open ground, water lower than the source and more than `FLOOD.max` cells are outlets where the water runs on (the sea keeps
  its path full; a lake sinks to just below the sill of the path, and then the stream runs out: every cell of the path whose best
  way to the outlet never climbs above it is taken away again as a front, only hollows below their rim stay wet); a cave edge stays
  a wall. The sea is the lowest water there is and never runs off: it fills every cell joined to it below its level, whatever is
  loaded (Anton, build 451, reported that the sea did not flow in and suspected the edge of the territory: a crater at the edge of the loaded land, or by a
  cell of swell, counted as a runoff and stayed half dry). A cell where rubble is about to land is on the way like any empty cell (the
  writer leaves it to the rubble), so the way does not depend on which device simulates the rubble (floodnet: 650 cells apart).
  An opening told to a pour that is already finding its way is a start of its front like the first ones (`Flood.open`: the cell
  goes into the search and into `P.seeds`), so the result does not depend on how many frames the news of a hole took: a blast tells
  its own device of the hole in batches over frames and the other device in one message, and a cell told late with standing water on
  every side used to be on the way with no front to reach it (an air bubble under the sea on one device only).
  Tests: `tools/floodk.test.mjs` 16, 17, `tools/floodnet.test.mjs`. The cells are then written in the order a
  stream reaches them from the opening (a step down 1 tick, aside or up 2, ticks at 2·√(2gh), `FLOOD.v0`..`FLOOD.v1` cells/s), gated
  by the Torricelli volume. Generalized: a liquid (or anything that spreads: fire, lava, smoke) never stops at the border of what is
  loaded or computed, it runs on there; it fills from its lowest reachable point, and the player sees it advance from the source at a
  physical speed, never appear at once; when its source stops giving it runs off again and leaves only what a hollow holds, never a
  film on a slope. Tests: `tools/floodk.test.mjs` 14 (a river behind a dam on a hillside: the front is near the breach after 0.6 s,
  the water runs down to the far end, no water stands against the unloaded edge, a hollow on the way fills to its lip, no sheet above
  it) and 15 (a pond behind the same dam: it keeps what lies below the floor of the breach, the slope is dry at the end, the hollow
  stays full, undo gives the world back exactly).
- **A hole by water fills to the level of the water it is open to, and only real runoffs count as an outlet.** Anton, 2026-12-02,
  build 457, reported that a power-14 crater by a wide shallow river on his map filled only in part and in the wrong way (about 1.2
  million cells stayed dry). Four causes, each a rule now (`src/game/77_flood.js`): (1) land not loaded is a runoff only along natural
  ground; a column dug by the player (`col.mod`) at the edge of the loaded land is a wall, the hole itself is never its own way out;
  (2) lower water is a runoff only when it is wide (it reaches land not loaded or holds more than `FLOOD.wide` cells; a cave pocket is
  not) and only from one cell above its surface, so the layer at its level still fills; (3) water the same command already let in
  through another breach is passable for every pour of that command ("through" cells: no shell of our own water closes off a hollow);
  (4) a lake bed that sank while another pour of the same command still ran, and a cell skipped for landing rubble, are checked again
  once every pour has settled (`Flood.rq`), never right away (a check while the water still runs reads a level that is not final, and
  a bed checked after every pour that drains it makes two pours feed each other forever). Generalized: a spreading thing treats as an
  exit only what is an exit in the world (open ground, a body that really takes the volume), its own earlier output as part of itself,
  and it settles leftovers once, after everything has run. Tests: `tools/floodk.test.mjs` 16 (dug edge), 17 (rubble cells fill after
  the rubble), 18 (a river with an upper and a lower reach: the crater fills to the lower level), 19 (a cave pocket next to a wide lake),
  20, 21 (a cell emptied later, two pours one above another), 22 (a shell of our own water round an empty cell).
- **Water never hangs in the air, and a small volume moves as itself: it keeps its cells.** Anton, 2026-12-02, asked that cubes of
  water fall too instead of hanging in the air (a block of water built in the air stayed there; a cube on a post knocked away came down
  one cell). Two regimes by size, one engine (`src/game/77_flood.js`, 5. drops): a body of at most `DRIP.small` cells is not a lake to
  pour from, each of its cells is a drop: it falls as a body falls (9.8 m/s², a cell is 20 cm), else steps down aside to one of the 8
  cells around and below (a corner only past an open side), else, standing on water, goes to the lowest empty cell beside that water
  below itself (a stack spreads into a puddle, a pit fills from its floor), else it rests; every move goes strictly down, so it always
  ends, and the number of cells never changes. A drop that lands on a body too big to look through is taken in by it (that body is
  looked through once for the drops of a go, not once for each: `Flood.big`). A tick of the drops has no size of its own: a go of
  it looks at `DRIP.work` cells at most and the tick goes on from the same drop at the next beat of the drops' clock, in the order
  it began (build 566: one tick took every drop there was, and each drop on the sea looked through 4096 cells of it: a rain of
  thrown water stopped the page for 8 s). **A budget inside the simulation is counted in work, never read from the clock of the
  device**: build 569 cut the go by the frame's clock, so on a slower device the drops were elsewhere at the same moment of the
  game and a blast into water still on its way moved other cells there (one world on two devices is the rule of playing together).
  The clock may only decide how many whole beats a frame runs. `tools/floodk.test.mjs` part 26 (the worst frame of a rain; the same
  water mid-way on a device whose clock is slow). A big body keeps
  the pour (above). Water put by an edit (`Land.set` → `Flood.hang`) is looked at once the whole edit is in; what stood over or beside
  a cell a drop left follows (a few cubes as drops, a body as a pour). A small water on the way of a pour (a puddle, what drops left of
  a pocket) is passable like the pour's own water. The record of a command keeps the net change of each cell (what it held before, what
  it holds now), never the path, so undo and redo do not depend on the order of the moves. Generalized: a quantity that is conserved is
  moved, not created at the target and forgotten at the source; small amounts are simulated as themselves, large ones as a whole, and
  the switch between the two is by measured size, never by who made them; a history stores net change, not the path taken.
  Tests: `tools/floodk.test.mjs` 23 (one cube falls and stays one, stays on flat ground, runs over a ledge, 27 cells fall into a pit and
  cover its floor, a cube in a piece of furniture is not copied, two cubes at different heights are no river, undo and redo across a
  chunk border), 24 (a puddle in the mouth of a cave is no wall) and 12 (a block of 96 cells built in the air by a guest: the same cells
  on both devices at other frame times, undo and redo; it caught an uneven heap of cubes read as a river that made water from nothing).
- **A blast throws water like every other material, and thrown water is water again where it comes down.** Anton, 2026-12-02,
  asked that water fly apart in a blast like everything else in the world. The ball of a blast used to skip water (`Boom.scanG`, the
  Rust twin `ball` in `wasm/src/world.rs`): the crater was carved under a body of water that stood in the air until the water engine
  had run it down. Now a cell of water in the ball is a block of the command like stone: it is taken out with the rest, part of it flies
  as pieces on the shared throw (`Boom.flingG`) and comes down through the one door every landing piece takes (`Crash.lay`), as water of
  the same command. The water engine is told of the hole once the whole of it is there (`Flood.holed`: a cell that held water, or stood
  between water, is no opening unless water still stands beside it), and the sea runs back into the crater as a front by its own rules.
  Thrown water that comes down is water put like any other (`Land.set` › `Flood.hang`), with no door of its own, so every device the
  cell comes to treats it alike: put on water with a side open it stands above the level of the water under it and is a drop at once,
  which the body takes in, so the sea never rises by what fell on it; on land it stays only where the land holds it (the next rule). It is
  thrown as the deep shade of its family, the one a pour fills with (`Boom.flingG`), so a cell holds the same water whether the piece
  or the sea came to it first. The water a command threw comes down last and all at once, when its solid pieces lie (`Crash.damp`,
  `Crash.wets` at the end of `Crash.firm`; a piece that arrives earlier is spray until then): the water engine takes it from a world
  that stands still, so its drops run the same on every device the cells travel to (put while rubble was still landing, a drop went
  one way on the device that threw it and another way where that rubble had already arrived: 28 cells of puddles apart in
  `tools/floodnet.test.mjs`). A block that comes down into a cell of water takes it, whichever came there first (`Crash.land`, as a
  fallen body does in `Crash.put`): the builders put their blocks on every device by itself while the water runs at its own pace on
  each, and a block left out where the sea had already come back was there on one device only. A row of a command that changes
  nothing writes nothing on undo and redo (`Recs.do`, `Recs.undo`): a landing that never happened keeps its cell in the record, and
  another piece may lie there since. A drop still on its way is no water for a hole to fill from
  (`Flood.near`: a crater by a beach filled one layer above the sea, 4175 cells, from a drop lying on its surface). The record of a
  command keeps one net change a cell whoever wrote it (`Wet.add`, the one way in for pours, drains and drops), so undo and redo are
  exact where thrown water, a drop and a pour cross the same cell. And an opening offered to a pour is never lost by the stage the
  pour is at (`Flood.open`: a pour past its search took the cell as a seed nobody read, a dry cell under the water; test 20 of
  floodk was red for it). Generalized: no material is left out of a physical event because another engine owns it; the event moves it
  by the shared rules and hands it back to its engine through one door, and that engine's record is one net change a cell. Tests:
  `tools/boomwater.test.mjs` (a charge on a beach: the water in the ball is taken out with it, water flies, the sea runs back and
  stands at its level, thrown cells come down as water and none over air, one undo gives the world back, redo gives the world of the
  first time, a block that comes down into water takes its cell), `tools/floodk.test.mjs` 25 (the net record, water put on the sea, a hole by a drop, water on land), `tools/floodnet.test.mjs`
  (a guest's blast on a beach: the same water and the same cells on both devices, after the blast, the undo and the redo),
  `tools/flood.test.mjs` (no water stands on the sea above its level), `tools/recs.test.mjs` 5 (a row that changes nothing).
- **Water that came down from the air is spray: it is water again only where the land holds it.** Anton, 2026-12-03, build 566, found a
  street of his town under a sheet of water one cell deep and 600 cells long, with cars driving through it, and asked whether rain
  could have done it: rain may leave puddles in pits, never a flooded road. Rain puts no water into the world. The water was the
  river's: charges set off in the river by the bridge tore balls of water out of it, each cell that flew came down as a cell of water
  (8400 from one charge of power 9; the river is endless and filled the hole at once, so the thrown volume was new water), and
  the cells ran as drops to the lowest place around, the street between its banks: 5000 lay on the road after one charge. A cell is
  20 cm of water. That much stands only in a hollow; on a road, a lawn or a slope the same volume is a film that runs off and soaks
  away. So at the one door where thrown water comes down (`Crash.wets`, the whole fall of a command at once, in a world that stands
  still) the water engine is asked which cells stay (`Flood.holds`): a cell stays when a block of the world or water at rest lies
  under it and closes each of its four sides, or another cell of the same fall that stays does; a plant, a thing of a house and land
  not loaded hold nothing. The answer is the largest set that holds itself (a cell with an open side goes, then those that leaned
  on it), so it depends on no order and is the same wherever it is asked: a pit covered wall to wall keeps its layer, a dimple keeps
  its cell, a pond under its rim rises by a whole layer; a pit covered in part, flat ground and the surface of a river or the sea keep
  nothing. What does not stay writes nothing (its row of the command is empty, the spray was seen in the air). Only the cells that
  stay travel to the other devices, as the edits they are. The frame of 8.1 s in `Flood.tick` of the same report was this sheet
  too: every drop that stood on it searched all of it (the tick's own bounds are the rule on drops and frame time). Generalized: what falls from the air in small pieces (the water of a blast, rain
  when it comes to leave puddles, snow that melts) is measured against what can hold it before it becomes a part of the world; a
  quantity too thin for a cell is no cell, and a way is never the basin it happens to look like. A puddle shallower than a cell
  needs thin water that the renderer draws, not a block. The model: a body of water on a grid with spray as particles that give
  their volume back only where they fall into the body (Chentanez and Müller 2010, *Real-time Simulation of Large Bodies of Water with
  Small Scale Details*), and the depression storage of hydrology (surface water stands in closed depressions up to their rim; Jenson
  and Domingue 1988; Barnes et al. 2019, fill-spill-merge).
  Tests: `tools/floodk.test.mjs` 27 (a sheet of 399 cells on flat ground, cells on the sea, a dimple, a pit covered whole and in
  part, a hole two deep, a layer onto a pond, plants, the order of the cells), `tools/spray.test.mjs` (the world of the report: a charge of power 9 in the river by the bridge; the water
  flies, no sheet lies on the road, no water above the river has an open side, a handful of drops, undo),
  `tools/boomwater.test.mjs` (a charge on a beach: what stays above the sea is closed on every side).
- **Playing together only the player's input travels; every device works out what follows from it with the same engine.** Anton,
  2026-12-02, reported that water runs slowly into a huge dynamite pit (a guest's crater, build 414): a pit blown by a guest never flooded, because
  only the owner ran the water and shipped it, and the owner's engine was deaf to edits that came over the net. Now no water goes over
  the net: the edits travel as before (`'b'`), each batch with the number of the command that made it (`Flood.nk`, `Net.bk`); every
  device, owner and guests alike, lets the water run into the hole itself (`Flood.remote`) and keeps it in a record of that command
  (`Flood.ext`); an undo or a redo is one `'fu'` message and each device takes back or brings back its own water (`Flood.fu`, sent by
  `Hist.undo`/`redo` between the water and the blocks). A liquid that follows from an edit and the world is computed on every device,
  never computed on one and sent as a result (the blocks a blast takes and its rubble still travel as edits of its owner). Tests: `tools/floodk.test.mjs` (12: a guest's crater by a
  lake and the owner's by the sea, the same world on both devices, undo and redo), `tools/floodnet.test.mjs` (two browsers: a guest
  blows a crater on the beach; the same water and cells on both, undo and redo on both).


### A view into the core's memory is asked for where it is used

The Rust kernels share one memory with the page, and the page reads and writes it through typed views (`Core.pad`, the padded copy of
a chunk the mesher reads; `Core.u8`). When that memory grows (the store of cold chunks, the lists of the mesher at its first call)
every view taken before is left without memory: it reads nothing, and what is written through it is lost without an error. So a
view is never kept across a call that may make something: who fills `Core.pad` asks for the views again when the copy is made
(`Core.views()`) and makes the copy anew when the view was replaced meanwhile (`Land.remesh`), and the check of a kernel against its
JS twin reads the view of now. Before, the twin of the mesher read a view left behind by the first call of the kernel and found an
empty chunk where the kernel had 760 faces (`tools/boomw.test.mjs`, the count of `mesh`).

### Nothing is inside anything

Anton (2026-12-02, a rowing boat appeared on a rock): no object or agent may ever overlap solid blocks or another body, at the level
of the physics, whatever put it there: a spawn, a generator, a restore after a reload, a teleport, getting out of a vehicle, or a move.

**The rule.** A body never shares space with solid blocks or with another body. Bodies are vehicles and boats (each unit is the columns
of its model, `u.hc`, standing on its floor), people, animals and the player (a column of their height over their feet). Foliage
(leaves, petals, glowing plants) is passable, and a crown is made of foliage in every land: a tree planted in a settlement is wood and leaves,
nothing else, whatever colour its land gives it (`Settle.tree`, `CAP_LEAF_GW`, `tools/treesoft.test.mjs`); a wheel may share the lowest `DRIVE_STEP + 1` cells with a kerb or a step it climbs; a
hull has no such slack and needs open water under every column (two cells of liquid water: not ice, not the bank, not a pond). Bodies
that are linked are one body (the units of a vehicle, a hitch and what hangs on it). Two bodies that only touch (`OCC_SLACK`) do not
overlap.

**A body afloat is its hull, by every measure.** Oars and a paddle stick far out to the sides and are not the body: the bodies among
each other knew it (`Occ.box`), the look at the blocks (`Drive.shape`) took the width of the model, a kayak with its paddle three times as
wide as its hull. So no kayak had room at its own place by the jetty, each was put aside, and the last one lay before the slipway, where a
trailer could not launch its boat. Both measures are one now. Test: `tools/slip.test.mjs`, the kayaks lie at their own places.

**The slack is for a step of `DRIVE_STEP`, and three checks keep it so.** The body is checked from `DRIVE_STEP + 1` cells over its floor
so that the belly clears a crest, which by itself lets a wall one cell higher than a step under the body. So a move of a wheeled
vehicle (`Drive.glide`) asks three more things. A wheel does not roll up more than a step at once: `Susp.wall` compares the ground
under each wheel at the new pose with the ground under it now (`Ground.rise`), and more than `DRIVE_STEP` is a wall; wheels rolled up
steps of 3 and 4 cells before, as `Ground.at` reaches three cells up. The leading end of the body meets what stands right over a
step: `Drive.bump` looks at the one cell above `DRIVE_STEP` along the bumper; a fence 3 cells high went 0.8 m under the nose until
the wheels met it, faster than the push the bumper would have given. And a wheel over a drop hangs: the pose a move is checked in
(`Drive.poise`) takes the ground of a wheel no lower than a step under the body there, so the body is not tipped over an edge into
the cliff it drives off, and no edge holds a vehicle back (the fall is the springs' and gravity's, `Susp.step`; a driver's own care
at an edge is `Pilot.edge`). Tests: `tools/vcls.test.mjs` (steps of 1 and 2 climbed, 3 stops), `tools/crush.test.mjs` (the fence
holds a slow car and is not broken), `tools/jump.test.mjs` (off an edge at speed and at a crawl).

**A thing is not set down in a vehicle either.** The yard of a new world is furnished a few seconds after the player is in it, and the
dog house went into a car that had been parked there meanwhile: the car, in blocks from one frame to the next, was put out of them over
its own roof. Blocks that come (`Occ.out`) move the bodies; furniture has a choice of places, so it takes another one: whoever sets it
down in a world that lives (the yard, the player's hand, a piece turned round, a camp) asks `Occ.carIn` beside `canPlace`. Tests:
`tools/thingcar.test.mjs`, `tools/pax.test.mjs` (a parked car stays where it was left).

**One service.** `src/game/71_occ.js` (`G.Occ`) is the only place that answers "may this body be here", and everything that gives a body
a place asks it:

| Question | Call | Used by |
|---|---|---|
| solid cells inside a vehicle at a pose | `Occ.solid(c, x, z, yaw, { fine })` | every vehicle move each frame (`Drive.buried` delegates, coarse), spawns, restores, the scan (fine: all model columns) |
| the whole test | `Occ.free(c, x, z, yaw)` | `Boat.step` (rowing, kayaks), spawns |
| the nearest free pose | `Occ.fit(c, { R })` | deterministic: rings a cell apart, one fixed order of tries, bounded |
| the door into the street | `Occ.add(c, 'skip' \| 'fit' \| 'must')` | instead of `Town.cars.push`: traffic and parked cars `skip` (not made now), restores and boats `fit`, the player's own vehicles, taxi, police, works trucks `must` (a vehicle that had to be let in without room counts in `Occ.miss`, which the test fails on) |
| a body on foot | `Occ.foot`, `Occ.onCar`, `Occ.stand` | getting out of a vehicle lands on free floor beside the door, never in a wall or another car |
| out of blocks that came | `Occ.out(box)`, `Occ.rise(q)` | `Hist.undo` / `Hist.redo` (a whole command of blocks at once), `Boom.up` (the living after a blast) |
| what is wrong now | `Occ.scan(p, R)` → `[{ rule, what, a, b, x, z, at }]` | `tools/occ.test.mjs`, the console; `rule` ids: `occ.vehicle-block`, `occ.hull-water`, `occ.vehicle-vehicle`, `occ.body-block`, `occ.body-vehicle` |

**Blocks that land keep it too.** The rule is symmetric: a body never goes into the blocks, and a block never comes into a body. Whatever
writes a block into the world while bodies move asks `Occ.body(X, Y, Z)` (the vehicle whose box holds the cell, or somebody on foot)
before it lands: the rubble of a crash and of a blast (`Crash.land`, `Boom.land`), and a falling piece of a building (`Crash.put`)
(the builders' blocks, `cmd.det`, land the same on every device and are left to their own planner). On a body the piece crumbles to dust and its row of the command writes nothing (undo and redo stay exact). A piece need not come from a vehicle: the load a crane sets down (`Arm.lay`) is a piece with no vehicle, and every step of the landing takes that (`Crash.put`, `Crash.spot`); it once failed there, the error stopped the step of all falling things and the load hung in the air (`tools/arm.test.mjs`: a heap set down over a car, and the log of `Guard` empty at the end of the scene). Found
by `tools/vcls.test.mjs` (a bus breaks more than a car): a vehicle ploughing on into its own rubble had the rubble land inside its body,
was lifted out onto the wall and drove on through its top rows. In the same blow the road under the wheels is never part of the hit
(`Crash.scan` breaks nothing below the lowest wheel's ground, `c.sg`): a nose diving on its springs dug the floor away and sank.

**Out of what it is in by the shortest way, and down to its wheels.** A vehicle that finds itself in blocks is put onto its wheels where
it stands, else up a step or two (blocks that came under it), else to the nearest free pose beside it on the ground, and only then up to
wherever it is free (`Drive.unstick`). Straight up alone put a patrol car that was pressed into the foot of a monument onto a ledge 13
cells over the street, and there it stayed: its tail lay on the ledge, no wheel reached the ground, every fall was refused because the
body would enter the ledge. So a body that hangs is no rest either: while no wheel carries it and it makes no way of its own, it slides off to the side where it can go
down soonest and falls on (`Drive.slip`), for every vehicle of the one physics, whoever drives it. Test: `tools/ledge.test.mjs` (a car
in the foot of a tower, on blocks, hung by its nose, its tail, its middle, a side), found by `law:e`.

**Blocks that come all at once keep it too.** An undo or a redo writes a whole command at once, and its blocks are history: they land
exactly as they were, none of them may crumble on a body. So here the bodies give way, in the same call that wrote the blocks:
`Hist.undo` and `Hist.redo` end with `Occ.out(cmd.box)`. Every vehicle in the box that is in blocks now is put out of them (up onto its
wheels where it stands, `Drive.unstick` and `Drive.settle`; else the nearest free pose, `Occ.fit`), and everybody on foot (people,
animals, pets, the player) stands up on the nearest free floor (`Occ.rise`, the same call that lifts the living out of the rubble of a
blast, `Boom.up`). The question is asked of the blocks in memory, drawn or not (`Occ.ready(c, 1)`): the place of an undo may be far
from the eye. Second layer, for whatever else brings blocks to a body between two looks of its guard: a vehicle that finds itself in
blocks where it stands is put out of them and never breaks its way out (`Drive.glide`, before `Crash.hit`): a crash nobody drove into
is a step of the history that nobody made. Found by the last case of `tools/boomhang.test.mjs` (one run in three): the undo of a blast
put the ground back into the crater over a tow truck that had come for a wreck after the blast (so it was not among the vehicles the
command itself puts back), the truck looked whether it was in blocks only four times a second, drove on in the next frame, hit the
ground from inside and broke through; that crash was a new step of the history made after the undo, so the world was not the one
before the blast, and the blast could not be redone (a new step cuts off the steps taken back). `node tools/undobody.test.mjs`: a car, an animal and the player in the
crater of a blast stand on the lawn after its undo, before any frame and three seconds on, and the history has no step the undo made;
a car parked where rubble lay is not left with the rubble inside after the redo; a car with speed in blocks is lifted out and breaks
nothing.

**Every driver keeps it, not only the player.** Vehicles driven by a program (traffic, buses, the taxi, police, works trucks, farm
machines, a pet at the wheel) move by their own rules, but none of them may take a pose whose body is in blocks. One guard does it for
all of them, whoever moved the vehicle this frame (its driver, a shove, a winch): `Occ.keep` at the end of `Town.update` compares each
vehicle with its pose of the last frame and, when the new body is in blocks (`Occ.solid`, the same whole-outline test the player's car
drives by, `Drive.buried`), puts it back, stopped, with `c.hit`/`c.bw` for its driver to see a wall; one that was inside already is put
out to the nearest free pose (`Occ.fit`). No driver has a narrower body of its own (the taxi once checked the middle 70 % of its width
and went into the girders of a truss bridge going round a car), and `ghost` no longer means "through blocks": it only spares a car the
dents and the crash rules. `Occ.scan` (and so `tools/occ.test.mjs`) looks at every vehicle, ghosts included; `tools/truss.test.mjs`
drives a taxi round a broken-down car on truss bridges.

Walkers keep the rule while they move through `Nav` (`Nav.feet` for blocks, `Nav.crowd` between bodies, vehicles as rows of discs).
Kinematic bodies on their own ways (trains on rails, the ferry, a fire engine on a call, planes in flight, copies of another player's
vehicles) are placed by their scripts, and the scan still watches them.

**Generators first.** A generator places a body only on space that is free by construction, then the runtime checks again with the real
blocks (layers, not trust). `Terr.open(x, z)` says where a hull may float; `Terr.moor()` chooses the mooring of the home's rowing boat
(the boathouse berth, or the nearest place beside the boardwalk with open water under the whole hull) and `Land.gen` keeps that water
clear of rocks, reeds and ice; kayak rentals are not put on frozen rivers (`GENV.gw` 69, `MOOR_GW`). Roads too: no tree, giant, bush or fallen trunk of the wild stands on a road or a footpath (`Terr.clear`, `CLEAR_GW` 69):
up close the land cuts whatever reaches into a road (`_kp`), but the far tiles draw the trees whole, so a tree has to be left out by its
generator, and the far tiles keep the same corridor clear of the crowns (`Land.lodTrees`). A new placer of bodies (ships,
parked cars, herds) follows the same pattern: choose from the generator's own fields where the whole body fits, keep the space clear,
and let `Occ.add` refuse the rest.

**Tests.** `node tools/gen.test.mjs moor`: every mooring of many worlds (rowing boats, rental kayaks, cold and warm, with and without
the boathouse) floats on open water with no block in its hull, measured with the real models against the real voxels.
`node tools/gen.test.mjs clear`: no wild thing of the generators on a road or a path over a wide square of many worlds, and no trunk
or leaves over the asphalt up to the height of a bus in the real voxels.
`node tools/occ.test.mjs`: headless worlds of different scenes run by themselves at the house, the mooring, a kayak rental and a town;
`Occ.scan` must find nothing, `Occ.miss` must stay 0, and getting out of a vehicle must land the player on free floor.

### A home is whole whenever one enters it

What is made in steps may be taken over between two of them, so the one who takes it over finishes the steps on the same object that
began them. The start screen furnishes a house in two steps (`Picker.furnExt`: what is seen from outside; `Picker.ensureFullFurn`: all of
it, some frames later). "Create" pressed in between took the first things away and asked the *land* for the rest, but the plan of the
house is the lot's, so the home stood without a door or a chair. Now `Game.enter` finishes the furnishing on the lot and sets its things
down in the land. `tools/homefurn.test.mjs`: the home entered early has thing by thing what the finished one has.

### Every thing has a haunt

Asked for on 2026-12-03: boards should lie on lots and stand against the walls of shops, and then the general form of it: whatever
the catalog holds can be found in the world. A census of the catalog against the generators showed why it could not: every maker
of a place named the things it set down by their ids, so a thing joined the world only when somebody wrote its id into a kit. 417
of the 1182 things stood nowhere.

The practice it follows is the one of procedural interiors: a thing carries its class and where such a thing may stand (on the
floor at a wall, on a wall, under the ceiling, on top of another), and a place asks for things by class, not by name (T. Tutenel,
R. Bidarra, R. Smelik, K. J. de Kraker, *Rule-based layout solving and its application to procedural interior generation*, 2009;
T. Germer, M. Schwarz, *Procedural arrangement of furniture for real-time walkthroughs*, Computer Graphics Forum 28(8), 2009).

RULES:

- **A shelf names its haunts; a place takes from the shelves.** `HAUNT` (`45_furnish.js`) gives every shelf of the catalog tree the
  kinds of place where its things are found: the room types of the kits, `yard`, `shop:<kind>`, `front` (the wall by a shop door).
  A shelf another law sets out says so in `HAUNT_ELSE` (the traffic, the animals by their biome, the stock of shops, the nests of
  `Art`). Every shelf is in one of the two tables, so a thing joins the world by standing on its shelf and no generator learns its id.
- **The kits keep what a room cannot do without; everything else comes by one law.** After its kit a room takes a few things more
  from the shelves that haunt it, by its own seed (`furnKit` `spare`): the same call furnishes the rooms of a lot, the homes of
  settlements and the floor of a shop. A yard takes its things by the rule of the yard (`yardFree`: off every way).
- **How a thing is set down follows from its description, never from its id**: `anchor: 'wall'` hangs on a solid wall, `'ceil'`
  under the ceiling, a small thing stands on a top that is at hand, the rest at a wall clear of doors and windows; `lean: 1` (a
  board) stands on end against a wall where one is offered (`h === 2` of an instance: `instDims`, `instMatrix`, `maskCells`), and
  lies flat on a lawn. Whether a thing can stand in a kind of place at all is one answer, `Haunt.fits`.
- **Only dynamite is kept out by intent**: it is a tool of the player, not a thing of the catalog.
- **Under a gate.** `FOUND_GL` (the player's lot) and `FOUND_GW` (the lots and shops of the street, the homes of settlements): an
  older world holds what it held.
- **The catalog grows by epochs.** A place picks from its shelves by its seed, so one thing more on a shelf would change every
  older place that reads it. A thing added later names its epoch (`meta.ep`, a row of `FOUND_EP`: the lot version and the world
  version it joined with), and a place is offered the shelves as they stood at its version (`Haunt.ep`, `Haunt.pool(k, ep)`).
  Found when a stepladder put on the shelf of the yard changed the furniture of seven golden worlds. A new thing of a haunted
  shelf: `ep` on the thing, a row in `FOUND_EP`, both gates raised; things of one release share a row.

Enforced by `tools/found.test.mjs`: every shelf is in exactly one of the two tables and every haunt is a place a generator fills;
every thing of a haunted shelf fits one of its haunts (a list of exceptions that may only get shorter: empty today); in a fixed
sample of lots and shops at least 95% of them are met; nothing taken from the shelves stands on a way of a yard, in the way in of
a shop or inside another thing; a board at a shop front stands on end with its foot on the ground and its top at the wall, turned
and not mirrored, and a lot lays it flat; a lot and a shop of the version before hold fewer things; a thing with an epoch is in no
pool of an older place, and every pool holds the things of its time in the order of the catalog. The golden worlds
(`tools/gen.test.mjs golden`) catch a thing added without one.

What is left: the parts of buildings (doors, windows, stairs, fences) are goods of the furniture shop and things of a yard until the
houses choose theirs from the shelves; the things of the street stand before shops only, not along streets of settlements; three
cars of the catalog are in no fleet, and ten models of the hidden street-life shelf have no maker.

### Nothing stands on a way

A kennel of a new home stood on the path from the gate to the door (2026-12-03). The cause was not the kennel: whoever set a
thing down in a yard had a rule of its own for where. The garden things asked for grass under them, the things of a terrace for
free cells, the kennel for free cells too, and none of them knew what the lot keeps open.

**The rule.** A lot keeps a record of its ways over the ground, `meta.ways` (`40_house.js`): the path from the gate to the front
door, the driveway, the ground before the garden door and before the door of every outbuilding, the way through the back gate.
Whatever is set down in a yard asks one rule of `45_furnish.js`: `yardWay` (the footprint lies on a way: nothing stands there, set
by the plan or scattered) and `yardFree` (a thing with no place of its own in the plan stands on the lawn: its footprint and a cell
round it on the bare ground of the lot, nothing on it, off every way). The garden things of `furnishWorld` and the kennel of the dog
(`Fauna.starter`) ask it; a new maker of things in a yard asks it too, and a new kind of way is added to the record, not to the makers.

The record comes with a version of the lot, `YARD_GL` (`GENV.gl` 10): a lot made by an older number has no record and its yard is
furnished as it was, so a world of a pinned version is the same on every build (`tools/gen/golden.mjs`). Without a record the rule
still keeps a thing on the lawn, which is why the kennel of an older lot stays off the paving too.

Enforced by `tools/yard.test.mjs` (the built game in a browser, 12 fixed lots and one drawn by every run, with every outbuilding,
a pool, a pond, a terrace and a garage by turns): the ways are found by the test from the blocks and the doors of the lot, no cell
of a thing of the yard lies on them, the record holds every such cell, and every place the rule gives the kennel is off them. The
build before the rule: 4 things on a way in 13 lots (a bench, a planter and a grill of a terrace before the garden door, a picnic
table in the back gate), and 1776 of the 3867 places the kennel could take lay on the path or the driveway.

### A way of vehicles is crossed, never lived on

The streets of a city were full of stray dogs, cats and squirrels (2026-12-03). The census of `tools/roadlife.test.mjs` on the
build before the rule: in the middle of a city the animals on legs spent 62% of their time on a carriageway, one stood on it for
70 seconds in a row, and up to five of a kind were within 100 cells. The cause was not the dogs. Nothing an animal did knew what a
road is: it appeared at a random free point (in a city most of the free ground is street), wandered to a random point, sat down
where it arrived, and a cat chose its perch and a herd its pasture the same way.

**The rule.** One question, `Ground.drive(x, z)` (`71_ground.js`): is this a way of vehicles — the carriageway of a street or a
road, a car park, a railway track. It is answered from the records of the generator alone (the mask of the plan of a settlement
by its one rule `Settle.way`, the roads and tracks `Terr.at` flags, the link road, the surface of the home street), so it is known
before any block is made and is the same on every device. A sidewalk, a footpath and the paving of a square are for feet and are
not ways of vehicles. Every animal on legs, wild, stray, of a lair or somebody's own, keeps to it in the same four places, and
no kind has a rule of its own:

- **It does not appear there.** `Spawn.life` gives an animal that belongs to no place (no home, pen or saddle) no floor on a way.
- **It does not choose a place there.** Every new place to go passes `Fauna.kerb`, whoever chose it (the wandering, a rule of the
  species in `Etho`, the owner it runs to). Two half minutes of three (the mood of the animal, the same for every choice of
  that time) a place on a way or across one is cut back to where its own side ends; in the third (`FAUNA_CROSS`) it crosses: a
  place across the way is taken, and a place on the way becomes the first ground beyond it. A perch or a place to come down to is never on a way (`Etho.reach`; a balcony over the street is
  not on it: `Fauna.onWay` looks at the level), and no ground of a wild herd lies on one or within the spread of the herd
  (`Herd.way`).
- **It does not stay there.** One that stands, eats, rests, watches, stalks or barks on a way (`FAUNA_STAY`) walks off to the
  nearest ground beside it.
- **It does cross.** A third of its time it is in the mood to (above), and a flight, the sprint of a hunt, a jump and the way
  home are reactions, not places: they go across. A vehicle waits for it or shoos it, as before: a driver who lets a dog cross is
  a sight of the streets to keep, and the critic fails when nobody crosses any more as well as when the street is lived on. This is how animals treat a road surface: they avoid it and cross when
  something drives them (road surface avoidance in Jaeger et al. 2005, "Predicting when animal populations are at risk from
  roads: an interactive model of road avoidance behavior", Ecological Modelling 185).

A dog on the leash is where its owner walks: it is counted with the people on foot, whose ways are the business of `Folk.route`.

**People keep to it as well.** They cross a carriageway, and no place to stay is on one: every place a resident picks to stand, chat or
stroll to goes through `Folk.kerb`, which gives the nearest ground beside the way (`FOLK_KERB` cells from its edge). The middle of a village
is the crossing of its streets, and who came to meet there stood in the way of every car; they meet by what stands in the middle now (`Folk.heart`:
the well, the oak). Test: `tools/villthru.test.mjs` (2400 places to stay).

**How many.** Of the ambient animals on legs at most `FAUNA_KIND` (2) of a kind are around the player: the ground is shared with
people and wheels. In the air and on the water five of a kind stay. Since no stray appears on a way, a city of streets and walls
has fewer of them than a suburb of gardens, by the same law and no number of its own.

Enforced by `tools/roadlife.test.mjs` (the built game in a browser: three worlds, the home street and the nearest settlement in
the morning and at noon; once a second every animal on legs within 100 cells is looked at, a carriageway told by the generator's
records and never by the code under test; the share of looks on a carriageway over all places — under 12% and over 0.5%: 4.8% of 2168 looks with the rule — and at each, the longest stay, the
most of a kind and of all ambient walkers at once), by part `road` of `tools/etho.test.mjs` (ten animals of ten kinds beside a
street for six minutes of four hours of the day: nobody stays on it, they are on it a small part of the time and cross it at
least four times; one set down on it walks off; an own dog keeps by its owner in mid street from the kerb; a deer in flight crosses), by
`tools/spawn.test.mjs` (a stray on a carriageway: nobody; a mount let go there, a bird, a person: as before) and by
`tools/herd.test.mjs` (no ground of 57 herds within 12 cells of a road).


### Deterministic Simulation State and O(1) Rollback Engine

In high-tick multiplayer and physical interaction loops, state rollbacks (client-side prediction, lockstep reconciliation)
traditionally suffer from devastating JavaScript garbage collector pauses caused by allocating and tearing down thousands of
ephemeral state objects every second.

**The rule.** Dynamic simulation state is decoupled from the JavaScript heap and stored in a contiguous flat binary memory buffer
(`src/game/71_sim_state.js`). The buffer reserves a fixed memory page: exactly 512 entity slots, 64 bytes per entity (total:
### Deterministic Simulation State and O(1) Rollback Engine

To support multiplayer synchronization without lockstep freezes and enable instant client-side prediction, all dynamic simulation
entities (`Walk.p`, `Net.players`, `Lock` deterministic riders, active `Town.cars`, and `Ball.list`) bridge into a contiguous,
page-aligned flat binary memory arena (`src/game/71_sim_state.js: SimState`, `src/game/71_lock.js: Lock`).

**The rule.**
- Simulation state is decoupled from rendering meshes and transient UI references: `SimState.capture` and `SimState.apply`
  pack live movers into a single 32 KB `ArrayBuffer` (512 entities × 64 bytes) backed by a 64-tick snapshot ring (`2 MB`, copying
  only bounded active slots in **~0.2–2.9 microseconds** with **0 bytes of GC allocation**).
- Each 64-byte entity slot packs header IDs/flags (`4 × Int32`), pose & velocity (`8 × Float32`), and scalar state (`2 × Float64`).
- **64-Tick Rollback and Replay (`Lock.onLateInput`, `Lock.rollbackTo`):** When a tick-stamped input (`Li` / `Le`) arrives late
  within the 64-tick window, `Lock` restores `SimState` and deterministic rider checkpoints (`sRing`), replays ticks up to the
  present tick, and recomputes `hashTick` digests so immediate and late-arriving peers remain bit-for-bit identical.

Citations: Fiedler (2004), *Networking for Game Programmers*; Carmack (2011), *Fast State Serialization and Memory Coherency in Real-Time Systems*.
Test: `tools/simstate.test.mjs`, `tools/lock.test.mjs`.

### Multiplayer Spatial Area of Interest (AoI) Network Filtering

Broadcasting all transient physical events and ambient interactions to every connected peer creates an $O(N^2)$ bandwidth storm.

**The rule.** Transient proximity broadcasts on the host (`dy` dynamite fuses, `hn` horns, `md` local citizen reactions, `gt`
grass/snow tyre tracks, `tr` local traffic & dents, `fa` wild animals) route through a spatial Area of Interest sphere
(`src/game/81_net.js: Net.castNear`), reaching only peers within interaction radius $R$, while permanent world edits (`b`, `fu`,
`i`, `c`, `ar`) remain global so saved worlds stay identical on every peer.

Test: `tools/aoi.test.mjs`.

### Procedural Relaxation and Save Delta Pruning

The save delta system serves as the baseline over the pure seed world. The world distinguishes between permanent player intent and
transient surface marks while obeying both simulation determinism and the zero-main-thread-generation law.

**The rule (`src/game/79_relax.js`, `src/game/32_land.js`).**
- **Permanent player intent:** Player-built structures (wood, brick, stone, metal, asphalt, fences) and deliberate excavations
  (quarries, mines in solid rock) remain strictly permanent and are never naturally healed.
- **Deterministic simulation clock:** `Relax` steps exclusively on quantized world simulation time (`Lock` ticks / accumulated
  simulation `dt`), never `performance.now()` or `Math.random()`.
- **Non-blocking baseline lookup (`Land.askBase`):** `Relax.tick` never generates terrain inside a frame. Cold baseline columns
  are requested asynchronously via `LodPool.baseGen` / `JobQ` (at most one pending column at a time); once `c._base` is ready,
  `Relax.stepCol` restores worn grass and drifted snow tracks and calls `Land.back(c, cy)` to clear `c.mod` and prune the column
  from save and network deltas.

- **A column at rest costs nothing.** What the player dug stays for ever, so work that is done "for every changed cell, every step" never
  ends and grows with the age of the world: a world with 90 000 cells taken away read the generator 90 000 times ten times a second,
  a tenth of a second of a phone each time. A column in which nothing is left to heal is at rest (`Relax.rests`) until something in it changes
  (`col.sv`, `col.mod`; every door that writes blocks counts its change). Of the two questions about a cell the cheap one comes
  first (would this heal at all: two reads), and the dear one (whose ground is this: `Relax.ceil`, the generator) is asked once a place.

Test: `tools/relax.test.mjs`.

**The last save wins.** The living world (`Ent.pack`) goes to a quick store at every save and to a slow one (IndexedDB) one write at a
time. A save asked for while the slow one is writing is never dropped: the newest waits and goes in after it, the ones between are left
out, and nothing is written for a world that was deleted meanwhile (`Save.ent`, `Save.entPut`, `src/game/75_save.js`). Tests:
`tools/entsave.test.mjs`, `tools/tow.test.mjs` (part `save`).

### Split-Worker Stripped Bundle, Far-LOD Greedy Meshing, Instancing and Column Scoping

**The rules.**
- **Split-Worker Stripped Bundle (`build/worker.mjs`, `00_util.js: wkSrc`, `99_worker.js`):** Client-only modules (WebGL shaders,
  UI, WebAudio `15_sfx`–`17_babble`, all 1,185 catalog item definitions, `80_catalog`–`90_ui_start`) are wrapped in Terser-safe
  sentinels and stripped by `wkSrc(SELF_SRC)` before spawning `LodPool` workers (`3,697.5 KB → 1,698.9 KB` minified, `−54.0%` per
  worker, `0` extra bytes in `index.html`).
- **The worker's part stands on its own.** What a file of the workers (`WK_KEEP`, `build/worker.mjs`) reads while it loads is declared
  in a file of the workers. The build's own check loads the worker's part without a page, but it loads the minified code, and a
  minifier folds a constant into the places that read it: a constant of the page read by the shader text of the far ray passed the
  check, and every build made with `MINIFY=0` (the profiling builds) had no workers at all. A value shared by a file of the page and a
  file of the workers is declared in the earliest file of the workers that fits it (the fade at the end of the view: `FADE0`, `FADE1`
  in `src/game/19_wx.js`). Test: `tools/wkplain.test.mjs` (the worker's part of the unminified game loads without a page). Still
  owed: names of the page read inside functions of the workers' files are found only when their line runs
  (`/mnt/project-files/audit-695/worker-free-names.txt` listed 108 of them at build 695); a check of the kind of `tools/undef.test.mjs`
  for the worker's part needs each of them behind `IN_WORKER` or `typeof` first.
- **What the generator calls is in the worker's part.** In a worker every name of the page's part is a hole: it answers anything
  with nothing and never fails (`src/game/00_util.js`). A function of the generator that calls a function of the page's part
  therefore fails silently, in the place where most of the land is made. The ground of a circus and the lawns of the games were
  found with a helper kept with the fairs of the page: in a worker no town had either, and wild plants grew over the pitches in
  every column a worker made, while the page drew them mown. The helper now lives with the plan (`Settle.room`). A helper shared
  by the generator and the page is declared in the worker's part; the page's part may call down, never the other way. Test:
  `tools/wkgen.test.mjs` (the worker's part, told of a land the way a worker is, gives the same grounds and the same columns as the
  whole game, and while it makes columns and plans every hole tells its name: none is read but the one meant, the list of fires),
  `tools/genw.test.mjs` (in the built game no column of a worker differs from the page's).
- **Hierarchical Far-LOD 2D Greedy Meshing (`src/game/32_lodmesh.js: LodMesh`):** Far-tile meshes (`k = 0..2`) merge coplanar faces
  by lossless 40-bit appearance key `(r, g, b, mat, wind)` and 3D morphological canopy closing, cutting distant GPU triangles and
  VBO memory by **48.6%** while keeping worker and main-thread buffers byte-identical.
- **WebGL2 Instanced Rigid Batching (`20_gl.js: drawInst`, `62_items.js: InstBatch`):** Repeated rigid models and stationary
  multi-part `walkOnly` models batch into `gl.drawElementsInstanced` (`aIm0..aIm3` attributes) across main and shadow passes with
  zero per-frame heap allocations.
- **Column Presence Scoping (`31_terrain.js: Terr.colBegin / colEnd`):** `Land.gen` and `Land.lodData` pre-evaluate bounding-box
  presence of roads, airports, ports, settlements, waterfalls, springs, and outlets once per column/tile, accelerating `Terr.at` to
  `38.2 µs/query` and `Land.gen` to `32.6 ms/col` (**2.15× faster**) with 100% bit-identical terrain heights and voxels.
- **Frustum Cancellation & Near-First Priority (`32_land.js: lodCut, lodFeed, gaze`):** Workers cancel out-of-view jobs and build
  in camera-gaze and near-first order.

Test: `tools/perf_arch.test.mjs`, `tools/gen_prof.mjs`.

### Context-Mixing Literal Extraction, Base91 and Streaming First-Kilobyte Startup

**The rules (`build/build.mjs`, `build/pack.mjs`, `build/lang.mjs`, `05_unpack.js`, `sw.js`).**
- **All Literals in Context-Mixing Columns:** Build-time AST rewriting converts `tr('ру', 'en')`, `MAT_UI`, item names, and slot
  labels into compact integer lookups `trI(idx)` (`−443 KB` in minified JS). Russian (`ru`) is packed alongside English (`k`) and
  all 25 other languages in `packLangs` (`wasm/homy_unpack.wasm`, with `uk` and `be` leaning on `ru`), unpacked lazily per active
  language with unused languages remaining unparsed in passive `<script type="application/octet-stream">` blocks.
- **A text is never read to know what a thing is.** A name in the built game is a mark with a number, not the text of the sources:
  `s[4] === 'Headlights'` was true in every node test (they load the sources) and false in the built page, so no vehicle had lamps
  there: no beam at night, no brake lights, no signals. Where data names a part (the lamps of a vehicle are its slots called
  'Headlights' and 'Tail lights', `Lamps.lp`) the code asks `I18N.en(mark)`: the English key, the same in every language and in both
  forms of a mark (`tools/i18n.test.mjs`; `tools/vlights.test.mjs` on the built page). What only the built page can break is
  guarded by a test of the built page.
- **Base91 + `deflate-raw` + Shader Minification:** Binary packs (`LANGZ`), all 4 WASM kernels, and the deflated engine payload use
  safe 91-char ASCII Base91 encoding, and GLSL templates are comment/whitespace-minified at build time (`index.html`: **2.45 MB**
  raw, **1.97 MB** gzip across all 216 game modules, 1,185 items, and 27 languages).
- **Streaming First-Kilobyte Startup & `sw.js` Integrity:** Critical inline styles, the `#homy_sp` start skeleton, and an
  unattributed `<script>const BUILD=...` tag sit in the first ~1.8 KB so initial paint is immediate and `sw.js` (`buildOf` and
  `hc` core SHA-256) verifies offline updates cleanly; `#dz-langz` (`wasm + k + ru`, ~71 KB) precedes `#homy_boot`, while the 25
  additional languages (`#dz-langz-more`, ~573 KB) stream at the tail of `<body>`.

Citations: Mahoney (2005), *Adaptive Context Mixing and Data Compression*; Ziv & Lempel (1977).
Test: `tools/unpack.test.mjs`, `tools/unpack_verify.test.mjs`.

### 4D Historical City Growth, Biophilic Urbanism and Nature as Sanctuary

**The rules (`src/game/34_epoch.js`, `34_settle.js`, `36_cult.js`, `77_folk_work.js`).**
- **4D Multi-Epoch Morphology (`Epoch`, `EPOCH_GW = 121`):** Towns and cities compute a deterministic 2D land-value and Space Syntax
  axial integration field over civic, station, harbour, and gate peaks (`yield 'epoch'`, `< 18 ms`/step), forming historic founding
  cores, mixed-use mercantile avenues, `Dwell`-safe stepped biophilic vertical-forest towers at high-value city peaks, and outer
  contour pocket greenways.
- **Secular & Scientific Civic Landmarks:** Nature is the universal sanctuary; civic centres place astronomical observatories,
  planetariums, botanical conservatories, guild halls, municipal clocktowers, and tranquil willow memorial groves, while `Rail.keep`
  protects railway rights-of-way.

Citations: Weber et al. (2009), *Interactive Geometric Simulation of 4D Cities*; Chen et al. (2008); Vanegas et al. (2012);
Waddell (2002); Hillier & Hanson (1984); Boeing (2019).
Test: `tools/epoch_work.test.mjs`, `tools/grow.test.mjs`.

### Diagonal Spiral Dynamics, Workplace Agency and Expressive Prosody

**The rules (`src/game/77_folk.js`, `77_folk_work.js`, `17_babble.js`, `15_sfx.js`, `16_music.js`).**
- **Diagonal Spiral Dynamics (`vMemes 1..8`):** Citizens dynamically regress down the spiral (`Beige/Purple/Red`) under acute
  danger (`Boom.recent`, `Fire`, `Wx.storm`) and elevate (`Green/Yellow/Turquoise`) in calm biophilic parks, fountains, libraries,
  and night glades.
- **Workplace & Profession Agency (`FolkWork`):** Workers actively commute to duty stations (shop counters, café terraces, clinic
  wards, workshops, multi-strip farm/park/sweeper rounds, `Fix` craftsman crews); under stress non-emergency staff seek doorway
  shelter while `Blue/Orange` emergency, medical, and repair stewards step up briskly toward duty.
- **27-Language Prosody & Spatial Audio (`Babble`, `Sfx`, `Music`, `Voice`):** `Babble.voice` and `Babble.segs` modulate tempo,
  pitch contour, breathiness, and formant warmth from the speaker's `spiral` / `stress` / `calm` state across all 27 languages;
  `Music.sense` responds to sanctuaries, glowing night glades, and storms; `Sfx` and `Voice` enforce click-free envelopes, node
  cleanup, spatial NaN guards, and guaranteed `Sfx.duck(1)` recovery.

Citations: Graves (1970); Beck & Cowan (1996), *Spiral Dynamics*; Wilber (2000).
Test: `tools/spiral.test.mjs`, `tools/epoch_work.test.mjs`, `tools/audio_spiral_icon.test.mjs`.
