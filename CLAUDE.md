# Homy

Read `docs/BRIEF.md` first: the rules of the work, how to run things and the checklist of a pull request, in two screens.

Read `docs/ARCHITECTURE.md` by sections, never whole: `node tools/api.mjs --rules <word>` lists the sections that name a word with
their lines.

Read the code by the map, not by files (files run to 240 KB):

- `node tools/api.mjs` lists every file of `src/game` with what it declares.
- `node tools/api.mjs Town` gives the contract of a module: the head of its file, its members with lines, who uses it.
- `node tools/api.mjs Town.board` gives the text of one member.

Run one test with `node tools/test.mjs <name>`; node tests load the game in a `vm` (start the code with `VM_FAST`,
`tools/vmfast.mjs`).

A pull request lands only through the merge queue: `node tools/merge.mjs <pr>`. Never merge by the API, never set the build
number by hand.
