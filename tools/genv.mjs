// The generator numbers of the current build for the tools: GENV (what a new world is made by) and GFLOOR (the oldest numbers whose rules
// are still in the code, docs/ARCHITECTURE.md "Generator version floor"). A tool that builds a world pins GENV, never a number below the floor
// (tools/genv.test.mjs fails on one).
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8');
export const { GENV, GFLOOR } = new Function(src + '; return { GENV, GFLOOR };')();
export const GW = GENV.gw;
