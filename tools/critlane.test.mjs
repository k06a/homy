// The critic of the railways walks every track of a bed (tools/critics/rails.mjs lanes): node tools/critlane.test.mjs
// A critic that cannot see a fault is no critic. The axis of a double line runs between its two tracks, so a block a storey tall under
// the rails of one track alone was never walked (the report of 2026-12-03). Here a made bed, no world: a straight double line of 20
// points with its tracks 12 cells to either side of the axis, the land flat at 80, and on the right track alone a block 12 cells
// tall over 16 cells of its length. The walk must find the step up and the step down on that track, nothing on the other track and
// nothing on a clean bed, on a single line (its one track is its axis: the walk of the axis has it), on a bridge or in a tunnel.
import { lanes } from './critics/rails.mjs';
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };
const S = 16, N = 20;
const line = o => Object.assign({ key: 'ln1', ln: 1, n: N, px: Float64Array.from({ length: N }, (_, i) => i * S), pz: new Float64Array(N), hy: new Float64Array(N).fill(80) }, o);
// the land: 80, and 92 where the block stands (x 160..175, on the side z > 6: the right of a line that runs along +x is z > 0 here)
const world = (block, tn) => { const T = { q: 0, dk: null, rdb: 0, tn: 0, rtn: 0, at(x, z) { this.tn = tn ? 1 : 0; return block && x >= 160 && x < 176 && z > 6 && z < 18 ? 92 : 80; } };
  return { G: { RD_STEP: S, Rail: { lanes: (r, s) => r.tk === 2 ? [-12, 12] : [0] } }, T }; };
const walk = (K, r) => { const F = []; lanes(K, { add: (k, x, z, text, w, y) => F.push({ k, x, z, text, w, y }), unit() {} }, r, () => true); return F; };
{ const F = walk(world(1), line({ tk: 2 }));
  if (F.length !== 2) fail(`a block on one track of two: ${F.length} findings, 2 expected (its step up and its step down)`);
  else { const [a, b] = F; if (a.k !== 'rail.step' || b.k !== 'rail.step' || Math.abs(a.w - 12) > 1e-9 || Math.abs(b.w - 12) > 1e-9 || a.x !== 160 || b.x !== 176 || a.z !== 12 || b.z !== 12 || a.y !== 92 || b.y !== 80) fail(`the steps of the block: ${JSON.stringify(F.map(f => [f.k, f.x, f.z, f.w, f.y]))}`); } }
{ const F = walk(world(0), line({ tk: 2 })); if (F.length) fail(`a clean double line: ${F.length} findings`); }
{ const F = walk(world(1), line({})); if (F.length) fail(`a single line (its track is its axis): ${F.length} findings`); }
{ const br = new Uint8Array(N).fill(1), F = walk(world(1), line({ tk: 2, br })); if (F.length) fail(`a double line on a bridge (the land under it is not its bed): ${F.length} findings`); }
{ const F = walk(world(1, 1), line({ tk: 2 })); if (F.length) fail(`a double line in a tunnel: ${F.length} findings`); }
console.log(bad ? `✗ critlane: ${bad} failures` : 'ok: the critic of the railways sees a block under one track of two (2 steps), and nothing on a clean bed, a single line, a bridge or a tunnel');
process.exit(bad ? 1 : 0);
