// Dents of the vehicles in a real game, headless: node tools/crashdent.test.mjs
// On a clean strip above the world: 1) every class of vehicle driven into a brick wall gets a dent at its front, deeper at a higher speed;
// 2) backing into the wall dents the back; 3) a lamp post (it does not break) goes deeper than the wall at the same speed; 4) a car driven into the side of another
// dents its own front and the other's side; 5) a three-wheeler that tips over lands on its side (78_roll.js) with that side and the roof edge pushed in;
// 6) an undo of the crash takes the dent back; 7) the dents are in the saved row and come back with it; 8) the row of the traffic for the
// other players carries them; 9) standing at a repair shop beats them out; 10) a far vehicle drops its dented model and gets it back near.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { game, TOWN } from './shots/lib.mjs';
import { DLIB } from './dent.lib.mjs';
const T = `(()=>{ const R = {}, W = G.Walk, D = u => u.dn || [], last = u => D(u)[D(u).length - 1] || null;
  const front = (kind, v, seed) => { strip(); wall(-14, 14, 40, 43, 8); drv(kind, .5, 10, 0, seed); const z0 = HC.z; run(v, 70); idle(20); const u = HC.units[0], d = D(u).filter(q => q[8] < -60); return { kind, cls: G.Vcls.get(HC).cls, n: D(u).length, d: d.length ? Math.max(...d.map(q => q[9])) : 0, baked: !!u.it.dbase }; };
  R.front = []; for (const k of ['car', 'car_mini', 'car_van', 'car_pickup', 'car_xl', 'car_tri', 'car_monster', 'car_bus', 'tractor', 'car_fire', 'golf_cart']) R.front.push(front(k, 30, 7));
  R.speed = [front('car', 16, 9).d, front('car', 34, 9).d];
  strip(); wall(-14, 14, 40, 43, 8); drv('car', .5, 10, 0, 9); run(34, 70); idle(10); R.wall34 = Math.max(0, ...D(HC.units[0]).map(q => q[9]));
  strip(); lamp(2, 40); drv('car', .5, 10, 0, 9); run(34, 70); idle(10); R.post34 = Math.max(0, ...D(HC.units[0]).map(q => q[9]));
  strip(); wall(-14, 14, -20, -17, 8); drv('car_van', .5, 10, 0, 3); HC.v = -14; G.Drive.tank = 1, W.joy = [0, 1]; for (let i = 0; i < 70; i++) W.update(1 / 60); G.Drive.tank = 1, W.joy = [0, 0]; idle(10); R.rear = D(HC.units[0]).map(q => q.slice(6, 10));
  strip(); window.K = park('car', .5, 30, Math.PI / 2, 21); drv('car_pickup', .5, 0, 0, 5); run(32, 70); idle(30); R.tbone = { me: D(HC.units[0]).map(q => q.slice(6, 10)), it: D(K.units[0]).map(q => q.slice(6, 10)) };
  strip(); drv('car_tri', .5, -30, 0, 13); { HC.v = 38; let k = 0; let t = 0; for (; k < 400 && !HC.tpd; k++) { G.Drive.tank = 1, W.joy = [1, k < 30 ? -1 : 0]; W.update(1 / 60); } t = !!HC.tpd; G.Drive.tank = 1, W.joy = [0, 0]; for (let i = 0; i < 90 && HC.rl; i++) W.update(1 / 60); R.tip = { t, d: D(HC.units[0]).map(q => q.slice(6, 10)) }; idle(300); }
  // undo: the dent of a crash goes with it
  strip(); wall(-14, 14, 40, 43, 8); drv('car', .5, 10, 0, 9); run(30, 70); idle(10); const n0 = D(HC.units[0]).length; G.Build.undoLast(); idle(5); R.undo = [n0, D(HC.units[0]).length]; G.Build.redo(); idle(5); R.redo = D(HC.units[0]).length;
  // kept: the row of the store, and a vehicle revived from it
  { strip(); wall(-14, 14, 40, 43, 8); drv('car', .5, 10, 0, 9); run(30, 70); idle(10); const was = G.Dent.row(HC), row = G.Ent.kinds.cars.save().find(r => r.seed === (HC.seed >>> 0)); HC.mode = 'park'; G.Drive.exit(true); G.Drive.end();
    G.Town.cars.splice(G.Town.cars.indexOf(HC), 1); const n = G.Town.cars.length; G.Town.revive(Object.assign({}, row, { you: 0 }), W.p); const c = G.Town.cars[n]; idle(5);
    R.kept = { row: !!(row && row.dn), same: !!c && JSON.stringify(G.Dent.row(c)) === JSON.stringify(was), baked: !!c && !!c.units[0].it.dbase, net: !!c && G.Net.trRow(c, 0).length === 13 }; }
  // the repair shop (where one is is the town's business: here the test says it is right here)
  { strip(); wall(-14, 14, 40, 43, 8); drv('car', .5, 10, 0, 9); run(30, 70); HC.v = 0; idle(10); const a = G.Dent.atShop; G.Dent.atShop = () => true; const before = G.Dent.dented(HC); idle(60 * 7); G.Dent.atShop = a; R.shop = [before, G.Dent.dented(HC), !!HC.units[0].it.dbase]; }
  // far: the clean model, near: the dented one again
  { strip(); wall(-14, 14, 40, 43, 8); drv('car', .5, 10, 0, 9); run(30, 70); idle(10); const c = HC; c.mode = 'park'; G.Drive.exit(true); G.Drive.end(); const p = W.p, x = p.x; p.fly = true; p.x = x + 330; G.Dent.t = 0; idle(10); const far = !!c.units[0].it.dbase; p.x = x; G.Dent.t = 0; idle(10); R.lod = [far, !!c.units[0].it.dbase, G.Dent.dented(c)]; }
  R.ms = G.Dent.ms; return 'R=' + JSON.stringify(R); })()`;
const out = execFileSync('node', ['tools/shot.mjs', ...game({ ...TOWN, site: ['town'] }, 20261129), DLIB, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').find(l => l.includes('R={')); if (!line) { console.log(out.slice(-3000)); process.exit(1); }
const R = JSON.parse(line.slice(line.indexOf('R=') + 2));
console.log(JSON.stringify(R, null, 1).slice(0, 4000));
for (const f of R.front) assert(f.d >= 1 && f.baked, `${f.kind}: a dent at the front (${JSON.stringify(f)})`);
assert(R.speed[1] > R.speed[0], 'a faster blow goes deeper: ' + R.speed);
assert(R.post34 > R.wall34, `a post goes deeper than a wall: ${R.post34} vs ${R.wall34}`);
assert(R.rear.length && R.rear.every(q => q[2] > 60), 'backing into a wall dents the back: ' + JSON.stringify(R.rear));
assert(R.tbone.me.some(q => q[2] < -60), 'the striker: its front');
assert(R.tbone.it.some(q => Math.abs(q[0]) > 60), 'the struck car: its side ' + JSON.stringify(R.tbone.it));
assert(R.tip.t && R.tip.d.some(q => Math.abs(q[0]) > 60 && q[1] < -30), 'tipped over: the side and the roof edge ' + JSON.stringify(R.tip));
assert(R.undo[0] > 0 && R.undo[1] < R.undo[0], 'an undo takes the dent back ' + R.undo);
assert(R.kept.row && R.kept.same && R.kept.baked && R.kept.net, 'kept and sent ' + JSON.stringify(R.kept));
assert(R.shop[0] && !R.shop[1] && !R.shop[2], 'the repair shop beats them out ' + R.shop);
assert(R.lod[0] === false && R.lod[1] && R.lod[2], 'far: the clean model, near: the dented one ' + R.lod);
console.log('ok');
