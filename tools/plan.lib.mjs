// The house and villa generators and the plan critic in a Node vm, without a page (the few files they need, as tools/roomy.test.mjs does)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAN_FILES = ['00_util', '08_mats', '09_core', '10_vox', '19_field', '30_genstore', '30_lv', '30_world', '31_ecotone', '31_terrain', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '36_detail', '40_house', '40_house_build', '41_villa', '43_parti', '42_plan'];
export function loadPlans() {
  const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
  const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout });
  const code = PLAN_FILES.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES, Grade, houseM, Parti, stairOf };', ctx);
  return ctx.T;
}
