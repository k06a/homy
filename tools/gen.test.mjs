// The world generator under test: node tools/gen.test.mjs [part ...]      (no build and no browser: the game runs in a Node vm, as in a worker)
// @parts GEN=determinism,workers,townfast,house,critic,town,land,roads,stats,golden1,golden2,golden3,moor,clear,drove
// The parts (each in tools/gen/<part>.mjs; GEN=<part> or the arguments pick some, nothing picks all):
//   determinism — one seed, one world: again in a fresh copy of the game, asked in another order, after another world was made
//   workers     — a far tile built by the worker protocol equals the one of the main thread; the Rust mesher equals the JS one byte for byte
//   townfast    — the faster town planner (resat, the basements' tunnel lookup) plans the same towns as the old code
//   house       — every house type: every room and door can be walked to, furniture is not in walls or in itself, nothing hangs
//   critic      — the plan critic skips tries that cannot win, and the same house plans win as when it grades every try
//   town        — every town style and size: buildings do not overlap or stand on streets, doors face a way out, residents walk outside walls
//   land        — the land around homes, towns and the wild: no hanging blocks, no water over air, the player stands at the spawn
//   roads       — the road network joins every settlement
//   stats       — what many seeds make: biomes, places, house types, water, towns — every share in a sane band
//   moor        — boats the generators moor (the home's rowing boat, rental kayaks) float on open water with no block in their hull
//   clear       — roads are clear of wild things: no trunk, crown or bush on a road or over it up to the height of a bus
//   drove       — the way from the gate of a fold to its pasture can be walked: nothing of the wild on it, no wall or step across it
//   golden      — hashes of every layer of a few fixed worlds, one set per generator version (GENV): a change is a change for the players
// Knobs: SEEDS=n (how many seeds a part walks), FULL=1 (four times as many), UPDATE=1 (golden: write the new hashes).
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { game, Report } from './gen/lib.mjs';
const ALL = ['determinism', 'workers', 'townfast', 'house', 'critic', 'town', 'land', 'roads', 'stats', 'golden', 'moor', 'clear', 'drove'];
let pick = process.argv.slice(2).length ? process.argv.slice(2) : process.env.GEN ? process.env.GEN.split(',') : ALL;
// (golden1, golden2, golden3: the thirds of golden, a job each: the whole takes over 25 minutes on a runner)
pick = pick.map(p => { const m = /^golden([123])$/.exec(p); if (m) process.env.GOLD = `${m[1] - 1}/3`; return m ? 'golden' : p; });
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'gen');
let ok = true;
for (const part of pick) {
  if (!ALL.includes(part)) { console.error('no such part: ' + part + ' (' + ALL.join(', ') + ')'); process.exit(2); }
  const R = new Report(part), mod = await import(pathToFileURL(path.join(dir, part + '.mjs')));
  try { await mod.run(R, await game()); } catch (e) { R.fail('the part threw: ' + (e && e.stack || e)); }
  ok = R.done() && ok;
}
process.exit(ok ? 0 : 1);
