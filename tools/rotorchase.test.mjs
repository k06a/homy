// The pilot of a helicopter keeps up with one that flies (Rotor.aim, 78_rotor.js) in a Node vm, without a page: node tools/rotorchase.test.mjs
// Rule of docs/ARCHITECTURE.md "Who follows matches the turn, not only the speed". The pilot added the speed of the point it follows to its
// own, and counted all of its lean for stopping there. One that circles takes most of that lean only to be kept up with, so the helicopter
// came in too fast, flew past, and swung round a dragon rider 90 to 280 cells off instead of flying beside them (law, part b: once 162).
//  - one that sets off from rest and flies straight on, or in a circle: beside it within 12 seconds, and it stays there;
//  - one far off, that stands or flies: no slower there than the lean allows;
//  - one that stands is not flown past.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = fs.readFileSync(new URL('../src/game/78_rotor.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const Walk = { w: { solid: (x, y, z) => y < 0 } }, Town = { loaded: () => true }, Ground = { land: () => 0, road: () => 0, sky: () => 0, hit: () => -1 };
` + src + ';globalThis.T = { Rotor };', ctx);
const { Rotor } = ctx.T; let bad = 0;
// v: cells a second at t, w: how fast it turns (rad/s), far: where the helicopter is at the start, by: the second from which it has to be beside it
for (const [what, v, w, far, by] of [['sets off, straight on', t => t > 5 ? 70 : 0, 0, 60, 17], ['sets off, in a circle', t => t > 5 ? 70 : 0, .18, 60, 17], ['a wide circle', () => 70, .1, 60, 12], ['a tight circle, slower', () => 40, .25, 300, 12],
  ['in a circle, far off', () => 70, .18, 1500, 20], ['stands, far off', () => 0, 0, 1500, 20]]) {
  const H = Rotor.init({ x: far, y: 90, z: 0, yaw: 0, rad: 24, ht: 15 }); let x = 0, z = 0, Y = 0, most = 0;
  for (let i = 0; i < 60 * 30; i++) {
    const t = i / 30; Y += w / 30; const s = Math.sin(Y), c = Math.cos(Y); x += s * v(t) / 30; z += c * v(t) / 30;
    Rotor.aim(H, x - s * 35 + c * 28, 98, z - c * 35 - s * 28, 240, 1 / 30, { vy: 60, dn: 30 }); Rotor.step(H, 1 / 30);   // (behind it and off to a side, as Law.follow asks)
    if (t > by) most = Math.max(most, Math.hypot(H.x - x, H.z - z));
  }
  const good = most < 80; if (!good) bad++; console.log(`${good ? 'ok  ' : 'FAIL'} ${what}: from second ${by} on at most ${most.toFixed(0)} cells off (80 at most)`);
}
console.log(bad ? `rotorchase: ${bad} failures` : 'rotorchase: ok'); process.exit(bad ? 1 : 0);
