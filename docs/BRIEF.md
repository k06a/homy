# Homy: the brief of a thread

Read this first, then only what the task needs. It is kept short on purpose: every rule here points at the section of
`docs/ARCHITECTURE.md` that holds it in full (`node tools/api.mjs --rules <word>` gives the lines of a section; never read the
document whole). A rule that changes is changed there and here in the same PR.

## What this is

A voxel game in the browser, one `index.html`. The world is a pure function of the seed and the world clock; nothing made by a
generator is stored. Sources are `src/game/NN_<name>.js`, joined in the order of their numbers into one scope (no imports).
Published from `main` by GitHub Pages.

## Reading and writing code cheaply

- `node tools/api.mjs` every file with what it declares. `node tools/api.mjs Town` the contract of a module: the head of its
  file, members with lines, who uses it. `node tools/api.mjs Town.board` the text of one member. Files run to 260 KB: read a
  member, never a file ("The cost of reading").
- A new file starts with a head that is its contract. No source line over 400 characters, no member over 16 KB
  (`read.test`, ratchets `read.*`).
- Numbers in `tools/rules/ratchet.json` only go down. A ratchet that went up is a defect of the PR, not of the ratchet.
- Search with `git grep -n <word> -- src/game | cut -c1-200`; never grep `index.html` (it is the built bundle, 4.5 MB).

## Rules of the work

1. **A cause, not a symptom.** A defect of the world is fixed in the generator that made it, for every seed.
2. **A test first.** For a defect: a test that fails because of it, then the fix. Every algorithm has unit tests.
3. **One law for all kinds.** Whatever moves (cars, buses, boats, ships, planes, trains, animals, people) is a real entity of
   the one pipeline with its agent and the shared physics. A remark about one kind is applied to all kinds; no scripted props,
   no branch for one kind, no switch of the land for one asker.
4. **A remark becomes a rule.** Every remark of Anton is generalised into a rule in `docs/ARCHITECTURE.md` with a test.
5. **Look before inventing.** Search for a proven solution (papers, standards, write-ups, open source) and cite it in the PR.
6. **Old worlds stay as they were.** A change of what a generator makes goes behind a version gate (`GENV` in
   `src/game/75_seed.js`: `gw` world, `gh` house, `gl` lot): `if (T.gw >= MY_GW)`. Take the next free number; the queue
   renumbers gates in the order of landing ("Generator version floor").
7. **Simulation**: a level of detail of a mover comes from `Sim.step` (`src/game/71_sim.js`), chance in a rule from `Sim.rnd`
   with a key, never `Math.random()` or the wall clock ("One simulation level", "Chance and time in a rule have a key").
   Whatever draws a body asks `Vis.see` (`src/game/71_vis.js`): how far by its size, and it comes and goes by a dissolve, never
   in one frame; a distance is measured to the matter of a place in three dimensions (`Own.d3`), never to the ground or the plan,
   and what a house holds is drawn with its shell and by its dither (`Own.things`, `Land.inOn`) ("One law of sight").
   A generator answers by the seed and the place only: not by the thread, the order of asking, a preview mode or what is known
   there. A thread spared a piece of making takes all that making left (`Terr.pre`); what a preview made is not carried into the
   game (`Terr.left`) ("What a maker is spared it is handed whole").
8. **Nothing in a frame makes land**, and work that can leave the frame leaves it ("Threads for the kernels", `docs/PERF.md`).
9. **Words**: code comments, docs and GitHub in English, replies to Anton in Russian. Never quote Anton's words on GitHub
   (PRs, commits, releases, docs, test comments): say the rule in your own words. No model names in the repository.
10. **Few settings**: prefer always-on with automatic adaptation over an option. Controls stand out by brightness, not by hue.
11. **A meeting, not a zone.** A maker of the world is described by interests the code measures and by patterns it can move by
    (`tools/meet.cast.mjs`); where two meet, `Meet.seek` (`src/game/33_meet.js`) searches their joint variants until every
    interest is whole. No "keep N cells off", no filter that deletes what is in the way, no list to pick from; a meeting left
    open is counted by the interests left short ("A meeting is a search by interests").
12. **The world has no religion**: no house, sign, feast or word of any faith, in no world, old or new (`secular.test`; "The world has
    no religion").
13. **A seam is a band, not a line.** What covers the ground asks `Eco` (`src/game/31_ecotone.js`), never a bare threshold or `T.b`; an
    earthwork blends by `Eco.face`; decisions (towns, fields, ice) stay on the plain biome ("A seam is a band, not a line").

## Running things

- One test: `node tools/test.mjs <name>` (`<name>:<part>` for a part; `--list` for all). Node tests load the game in a `vm`
  and start with `VM_FAST` (`tools/vmfast.mjs`). One browser test at a time; never two headless sessions at once.
- The whole set runs locally before a landing: no push starts the tests on GitHub (`noclock.test`).
- After a failure re-run only what failed. A test that passes a share of the runs is red.
- Critics of the worlds: `node tools/critics.test.mjs` (`RUN=p0|p1|p2|rand`, `SEED=<n>` for the world of a report). They list
  what must never be in a made world; a new kind of defect gets a critic (`tools/critics/`).
- Tests known to fail wait in `tools/skip.json` with a day and a reason: a run of everything leaves them out and names them, a test asked
  for by name runs. The list only gets shorter (`tools/skip.test.mjs`); a test that passes again leaves it in the same pull request.
- A browser test that looks at no picture draws none: `await undrawn(page)` (`tools/undrawn.mjs`) before the page opens. The whole frame
  runs, only the draw calls do nothing; two pages at once are 5 to 10 times faster on a machine without a graphics card.
- A browser test needs the bundle of the tree: `BUILD_N=<n of version.json> node build/build.mjs`, and afterwards
  `git checkout index.html version.json` (never commit them: the queue builds).
- A picture: `node tools/shot.mjs wait:ms "js" shot:/path.png`; helpers and scenes in `tools/shots/lib.mjs`.
- Statics before every push: `node tools/test.mjs read undef` and the tests of the area touched.

## A pull request

- Branch: the one the thread was given. Notes: an entry in `build/notes.mjs` under the next number, RU and EN, with an emoji,
  written for a player (no note, no build).
- Screenshots of everything visible the PR changes: `tools/shots/<build>.mjs`; the release workflow takes them after the merge
  and puts them into the release and a PR comment. Check with `DRY=1 BUILD=<n> node tools/release.mjs` and attach the pictures
  to the report in the thread. Never commit a picture, on no branch.
- The body: what and why, what was measured (before and after), the rule and the tests, the sources built on.
- Before the push: no conflict markers (`git grep -n '^<<<<<<< '`), statics green, the result of every check read.
- **Landing: `node tools/merge.mjs <pr>` and nothing else.** No merge by the API, no build number by hand, no waiting for a
  review ("The merge queue"). A train takes about an hour and a half; the queue writes on the PR what became of it. A PR put
  out of the queue: read the reason, fix the cause, queue again.

## Where the knowledge lives

- Rules: `docs/ARCHITECTURE.md` by sections. Plans of an area: `docs/WORLDGEN.md`, `VOXTREE.md`, `PERF.md`, `SCALE.md`,
  `LANDFORMS.md`, `ESTATES.md`.
- The memory of the project: one file per area (`homy-<area>.md`: the code, the tests, the numbers, the pitfalls, what is
  left), with an index. Read the file of your area before the code, and write back what the next thread would have to ask.
- Shared files of the threads: `/mnt/project-files/<thread>/`.
