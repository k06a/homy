// Pieces of the game that a test with a made-up world takes from the source itself, never as a copy: a copy stays behind when the
// game moves on, and the test then fails for a reason that is not the game's (tools/stubs.test.mjs is not needed: every test that
// uses a piece fails at load when the piece is gone, with the name of the piece).
//   SIM_RND  the text of Sim.rnd (src/game/71_sim.js): keyed chance, a pure function; simRnd is the same as a function.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/game');
const take = (file, re, what) => { const m = re.exec(fs.readFileSync(path.join(SRC, file), 'utf8')); if (!m) throw new Error(`tools/stubs.mjs: ${what} is no longer in ${file} as it was`); return m[0]; };
export const SIM_RND = take('71_sim.js', /^  rnd\(seed, id, t, stream\) \{\n(?:    .*\n)+?  \},?$/m, 'Sim.rnd').replace(/,$/, '');
export const simRnd = new Function(`return ({ ${SIM_RND} }).rnd`)();
