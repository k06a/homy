// The manoeuvre planner (73_plan.js, 73_rs.js) in a Node vm, without a page or a world: rooms made of walls on a flat floor, a car that is
// only its sizes. For tools/plancost.test.mjs (what a search costs: poses looked at, objects made) and for a look by hand:
//   node tools/plancost.lib.mjs      a table: scene, found, poses, shots, words driven, ms, KB made, the digest of the way (SC=round,park TOP=1)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function loadPlan() {
  const ctx = vm.createContext({ console, performance, Walk: { w: null }, Town: { cars: [] }, Nav: { bodies: [] } });
  const src = f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8');
  vm.runInContext(VM_FAST + 'const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, Kin = { geo: u => u.kin }, Vcls = { get: c => c.vc };\n' + src('73_rs') + '\n' + src('73_plan') + '\n;globalThis.T = { Plan, RS };', ctx);
  return ctx.T;
}
// a vehicle as the planner sees it: the middle (x, z), the heading, the sizes in cells, the axles from the middle, the lock of the wheels
export const car = (x, z, yaw, k = 'car') => { const S = { car: [23, 9, 14.25, .6], bus: [56, 12, 30, .6], mini: [16, 8, 10, .6] }[k]; return { x, z, y: 0, yaw, len: S[0], wid: S[1], kin: { wb: S[2], af: S[2] / 2, ar: -S[2] / 2, st: true }, vc: { sa: S[3] } }; };
// a wall from (x0, z0) to (x1, z1), a solid cell every half cell
const wall = (x0, z0, x1, z1, out = []) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 2); for (let i = 0; i <= n; i++) out.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); return out; };
// the scenes: { c, g: [x, z, yaw] the goal of the middle of the car, cones: the walls, o: options of the search }
export const SCENES = {
  open: () => ({ c: car(0, 0, 0), g: [30, 40, Math.PI / 2], cones: [] }),                                       // nothing in the way: the first shot ends it
  round: () => ({ c: car(0, 0, 0), g: [0, 0, Math.PI], cones: [...wall(-17, -60, -17, 60), ...wall(17, -60, 17, 60)] }),   // turn round in a lane 34 wide
  deadend: () => ({ c: car(0, 0, 0), g: [0, -30, Math.PI], cones: [...wall(-15, -70, -15, 22), ...wall(15, -70, 15, 22), ...wall(-15, 22, 15, 22)] }),   // nose to the wall of a dead end, out backwards and round where it opens
  behind: () => ({ c: car(0, 0, 0), g: [40, 0, 0], cones: [...wall(20, -45, 20, 30)] }),                           // the goal behind a long wall: round its end
  park: () => ({ c: car(0, 0, 0), g: [14, 34, 0], cones: [...wall(8, 14, 20, 14), ...wall(20, 14, 20, 20), ...wall(8, 54, 20, 54), ...wall(20, 54, 20, 48), ...wall(21, 14, 21, 54)] }),   // into a bay between two cars at the kerb
  nose: () => ({ c: car(0, 0, -.2), g: [-20, 50, 0], cones: [...wall(-5, 11, 10, 11), ...wall(-5, 11, -5, 36), ...wall(10, 11, 10, 36), ...wall(-5, -26, 10, -26)] }),   // stood nose to a parked car, in touch with it: back a little and out past it
  shut: () => ({ c: car(0, 0, 0), g: [0, 60, 0], cones: [...wall(-16, -40, -16, 90), ...wall(16, -40, 16, 90), ...wall(-16, 30, 16, 30)], o: { max: 20000 } }),   // no way at all: the whole budget
  busround: () => ({ c: car(0, 0, 0, 'bus'), g: [0, 0, Math.PI], cones: [...wall(-40, -120, -40, 120), ...wall(40, -120, 40, 120)], o: { R: 60 } }),
};
export function run(T, name) {
  const S = SCENES[name](), c = S.c, o = Object.assign({ cones: S.cones, R: 40 }, S.o);
  const w0 = T.Plan.work, r = T.Plan.search(c, S.g[0], S.g[1], S.g[2], o), L = T.Plan.last;
  let dig = 0; if (r) for (const p of r.P) dig = (dig * 31 + Math.round(p.x * 1000) * 7 + Math.round(p.z * 1000) * 13 + Math.round(p.y * 1000)) % 1000000007;
  return { name, ok: !!r, n: L.n, shots: L.shots || 0, walked: L.walked || 0, len: r ? r.P.length : 0, dig, work: T.Plan.work - w0 };
}
// what a call makes, in bytes (the sampling heap profiler of V8, the collected objects counted too) → { r, bytes, top: [[function, bytes]] }
export async function made(fn) {
  const { Session } = await import('node:inspector/promises'), S = new Session(); S.connect();
  await S.post('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const r = fn(), P = (await S.post('HeapProfiler.stopSampling')).profile, by = {}; let bytes = 0; S.disconnect();
  (function walk(n) { by[n.callFrame.functionName] = (by[n.callFrame.functionName] || 0) + n.selfSize; bytes += n.selfSize; n.children.forEach(walk); })(P.head);
  return { r, bytes, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5) };
}
if (process.argv[1] && process.argv[1].endsWith('plancost.lib.mjs')) {
  const T = loadPlan();
  for (const name of (process.env.SC || Object.keys(SCENES).join(',')).split(',')) {
    run(T, name); const t0 = performance.now(), r = run(T, name), ms = performance.now() - t0, M = await made(() => run(T, name));
    console.log(`${name.padEnd(9)} ${r.ok ? 'found' : 'none '}  poses ${String(r.n).padStart(6)}  shots ${String(r.shots).padStart(5)}  walked ${String(r.walked).padStart(6)}  way ${String(r.len).padStart(4)}  work ${String(r.work).padStart(8)}  ${ms.toFixed(1).padStart(7)} ms  ${(M.bytes / 1024).toFixed(0).padStart(7)} KB  #${r.dig}` + (process.env.TOP ? '  ' + M.top.map(e => e[0] + ' ' + Math.round(e[1] / 1024)).join(', ') : ''));
  }
}
