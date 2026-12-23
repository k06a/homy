// The stick at the wheel as a direction (Drive.input, src/game/73_aim.js) in the real game, headless: node tools/aimplay.test.mjs
// Anton (2026-12-02): the car goes where you pull, the keys stay the pedals and the wheel. On a flat test plate high above the house a car
// (the player at the wheel, first person) is driven with Walk.joy, the way a finger, a gamepad or a VR stick drives it:
//   1. pulled right in the 3D view: the car turns right (its yaw falls by 90°) and goes there; the frame of the stick stays put in the
//      world while it is held (the camera turns with the car, the heading wanted does not);
//   2. pulled back from a standstill: it backs up, its heading kept;
//   3. let go: hands off (no pedal, no wheel); the arrow keys are the pedals and the wheel as before (→ ↑ = full wheel right, full gas);
//   4. from above (🎮 on the big map, north up): pulled right on the screen it heads east (yaw π/2), pulled up it heads north (yaw π);
//   5. there, on a phone held upright, the buttons of the seat sit in the bottom corner: the rows the map hides (visibility: hidden keeps
//      their boxes) do not push the column up (Anton's iPhone, v392: 🚪 🔥 📯 📻 hung in the middle of the right edge).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/139.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, w = W.w, D = G.Drive, R = {}; G.Crash.sync = 1; G.Fp.on = false;
  const y0 = Math.floor(w.meta.spawn.y) + 60; for (let x = -240; x <= 240; x++) for (let z = -240; z <= 240; z++) { w.set(x, y0 - 1, z, 1);   /* (240 cells each way: at half the stick a car covers 125 in the 5 s of a heading and ran off a floor of 90) */ for (let Y = y0; Y < y0 + 14; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); }
  const wr = a => Math.atan2(Math.sin(a), Math.cos(a)), put = yaw => { car('car', .5, 0, yaw); HC.y = y0; HC.v = 0; G.Town.place(HC, 0); D.tank = 0; W.keys = {}; W.joy = [0, 0]; W.update(1 / 60); };
  const run = (s, each) => { for (let i = 0; i < s * 60; i++) { W.update(1 / 60); if (each) each(i); } };
  put(0); let hs = [], cam = [];
  W.joy = [.5, 0]; run(4, i => { if (i % 30 === 29) { hs.push(D.aim.H); cam.push(wr(W.p.yaw - HC.yaw)); } });
  R.right = { yaw: wr(HC.yaw), x: HC.x, z: HC.z, v: HC.v, H: hs, cam };
  W.joy = [0, 0]; run(.1); R.off = D.in.slice(); W.keys = { ArrowRight: true, ArrowUp: true }; run(.1); R.keys = D.in.slice(); W.keys = {};
  put(0); W.joy = [0, .6]; let vmin = 0; run(2, () => { vmin = Math.min(vmin, HC.v); }); R.back = { yaw: wr(HC.yaw), z: HC.z, vmin }; W.joy = [0, 0];
  put(0); W.act('bmplay'); R.top = G.BigMap.top(); R.acts = Math.round(innerHeight - document.querySelector('#acts').getBoundingClientRect().bottom); W.joy = [.5, 0]; run(5); R.east = wr(HC.yaw); W.joy = [0, -.5]; run(5); R.north = wr(HC.yaw); W.joy = [0, 0]; G.BigMap.close(true);
  HC.v = 0; D.exit(true); D.end(); return R; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, W: '393', H: '760' } });   // a phone held upright
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0;
const want = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } else console.log('ok  ', what); }, deg = a => (a * 180 / Math.PI).toFixed(1) + '°';
console.log(JSON.stringify(R));
want(Math.abs(R.right.yaw + Math.PI / 2) < .1 && R.right.x < -15 && R.right.v > 10, `pulled right: heads right (yaw ${deg(R.right.yaw)}, x ${R.right.x.toFixed(0)}, ${R.right.v.toFixed(0)} cells/s)`);
want(R.right.H.every(h => Math.abs(h + Math.PI / 2) < .02), 'the frame of the stick stays put in the world while it is held');
want(R.right.cam.every(a => Math.abs(a) < .05), 'the camera turns with the car');
want(R.off[0] === 0 && R.off[1] === 0 && R.keys[0] > .7 && Math.abs(R.keys[0] - R.keys[1]) < 1e-9, `let go: hands off ${R.off}; the keys → ↑ are the wheel to the right and the gas, as before ${R.keys}`);
want(R.back.vmin < -3 && Math.abs(R.back.yaw) < .08 && R.back.z < -3, `pulled back from still: backs up (v ${R.back.vmin.toFixed(1)}, yaw ${deg(R.back.yaw)}, z ${R.back.z.toFixed(1)})`);
want(R.top && Math.abs(R.east - Math.PI / 2) < .1 && Math.abs(Math.abs(R.north) - Math.PI) < .1, `from above: right on the screen is east (${deg(R.east)}), up is north (${deg(R.north)})`);
want(R.acts >= 4 && R.acts <= 12, `from above in a car the buttons sit in the bottom corner (${R.acts} px from the bottom): the rows the map hides do not push them up`);
console.log(bad ? `✗ aimplay: ${bad} failed` : '✓ aimplay'); process.exit(bad ? 1 : 0);
