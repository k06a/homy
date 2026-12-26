// @parts PART=near0,near1,near2,far0,far1,far2,far3,stand0,stand1,reach0,reach1,ends
// The railways (src/game/35_track.js) over many seeds without a browser: loops closed and the same whatever is asked first, stations
// on flat ground, no steep steps in the grade line, crossings consistent (the checks themselves are in tools/rail.mjs test).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'rail.mjs'), 'test'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
