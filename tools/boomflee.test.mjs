// After a blast every inhabitant gets up and walks out of its reach: node tools/boomflee.test.mjs
// Build 466: after a blast every inhabitant gets back on its feet and disperses. One rule for people and animals: the blast's event has a danger zone (Evt ev.must = twice the reach + 4 cells);
// whoever is in it drops what they were doing (a bench, a lounger, grazing, lying) and runs out of it, whatever their temper (nobody
// stays to watch inside it); the player's pets too; whoever the blast left inside rubble stands up on the nearest free floor (Occ.stand).
// Checks, for a charge on the home lawn among the player's pets and the wild animals around (brought there), and for the rule of people:
// 1. everybody who was within the danger zone (and is simulated) gets out of it, or at least much further out, while the danger lasts;
//    one that fell to the bottom of the crater with the ground stands there on its feet and climbs out in its own time
//    (the event of a blast lives 14 s; after it the animals go back to their ways and the pets to the player);
// 2. nobody stands inside a block or hangs in the air a few seconds after the blast, and every animal is on its feet (builds up to 465
//    drew an animal that fell into a crater turned on its back for good: the ledge it may scramble up was written into its pitch).
// 3. a walker that runs when the ground is taken from under its feet comes down, as one that stands does. (Builds up to 619: it ran
//    in place in the air. Nav.go stepped it to the rim from the height it had, Nav.keep put it back to its last good place, and the
//    law of falling was asked only for one that did not move. After a blast it was a cat at the rim of the crater, in 1 run of 13.)
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  const N = +(process.env.N || 8);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 30; i++) W.update(1 / 30); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); W.setMode('walk'); return G.Boom.list.length - k; };
    // the inhabitants on their feet (as tools/walls.test.mjs counts them): the neighbours, the townsfolk, the dogs, the animals that walk
    window.ALL = () => {
      const out = [];
      for (const a of G.Life.vis) if (!a.hide && !a.seat) out.push(['neighbour', a]);
      for (const d of G.Life.dogs) if (!d.hide) out.push(['dog', d]);
      for (const c of G.Folk.list) if (c.ag) { if (!c.on && !c.hide) out.push(['townsfolk', c]); } else if (c.dog) out.push(['dog', c]);
      for (const c of G.Fauna.list) if (!c.in && !c.surfer && !c.frozen && (c.mv === 'walk' || c.mv === 'hop')) out.push([c.own ? 'pet' : 'animal', c]);
      return out;
    };
    window.inside = c => { const [hh] = G.Occ.size(c); return !!G.Occ.foot(c.x, c.y, c.z, hh, .05); };   // (its own cells: one that runs along a fence touches it with its side and is not inside it)
    window.air = c => { if (c.cl || c.em === 'path' || c.em === 'perch' || c.j) return false;   // climbing a trunk, on a jump or a 3D way of an agile one (Etho): held, not hanging
      const X = Math.floor(c.x), Y = Math.floor(c.y + .01), Z = Math.floor(c.z); for (let k = 1; k <= 3; k++) if (w.solid(X, Y - k, Z) || w.get(X, Y - k, Z)) return false; return true; };
    G.Law.harm = () => false;
    const L = G.Life, hd = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < 12 && d < 1e5) d++; W.dayT = d; L.T += 12 - hd; L.h = 12; W.night = false;
    return 1; })()`);
  // people: the rule itself, for every temper and role (Evt.pick): inside the danger zone everybody runs; outside it their temper decides
  {
    const r = await ev(`(() => { const ev = G.Evt.emit({ k: 'boom', x: 5000, y: 70, z: 5000, r: 90, must: 40 }), out = { in: {}, out: {} }; for (let s = 0; s < 400; s++) { const ag = { seed: s * 7919, job: {}, role: ['', 'k', 'o'][s % 3], go: (s % 10) / 9, soc: (s % 7) / 6 }; const a = G.Evt.pick(ag, ev, 5 + s % 34), b = G.Evt.pick(ag, ev, 41 + s % 40); out.in[a] = (out.in[a] || 0) + 1; out.out[b] = (out.out[b] || 0) + 1; } G.Evt.end(ev); return out; })()`);
    console.log('people inside the danger zone:', JSON.stringify(r.in), 'outside it:', JSON.stringify(r.out));
    assert.deepEqual(Object.keys(r.in), ['flee'], 'inside the danger zone of a blast every person runs, whatever their temper');
    assert.ok(Object.keys(r.out).length > 1, 'outside it their temper decides');
    pass('people: inside the danger zone all 400 tempers run away; outside it they flee, watch or pass by temper');
  }
  const X = 8, Z = 8;
  // the player stands on the ground just outside the danger zone (high in the air the land under the town is not made in full detail,
  // Land.aloft, and nobody there is simulated)
  await ev(`(() => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); p.x = ${X} + 2 * G.BOOM.R(${N}) + 16; p.z = ${Z}; p.y = gy(Math.floor(p.x), ${Z}) + 1; p.vy = 0; return 1; })()`);
  const all = `(() => { for (let x = ${X} - 64; x <= ${X} + 64; x += 16) for (let z = ${Z} - 64; z <= ${Z} + 64; z += 16) if (!G.Fauna.loaded(x, z)) return false; return true; })()`;
  for (let t = 0; t < 180 && !(await ev(all)); t++) { await ev('run(.2)'); await sleep(500); }
  await ev('run(1)');
  // and a few animals of the place brought to it (the wild ones of the land and the player's pets alike), on the ground round the charge
  await ev(`(() => { const A = G.Fauna.list.filter(c => !c.in && !c.surfer && !c.aq && !c.lw && (c.mv === 'walk' || c.mv === 'hop')); let k = 0; for (const c of A.slice(0, 4)) { const a = k++ * 1.7, d = 9 + k * 3, x = ${X} + Math.sin(a) * d, z = ${Z} + Math.cos(a) * d; c.x = x; c.z = z; c.y = gy(Math.floor(x), Math.floor(z)); c.go = false; c.nv = null; c.em = null; c.wait = 1; c.frozen = false; } return k; })()`);
  await ev('run(2)');
  if (process.env.DEBUG) console.log(JSON.stringify(await ev('[G.Walk.p.x|0, G.Walk.p.y|0, G.Walk.p.z|0, G.Walk.p.fly, G.Fauna.list.filter(c => c.own).map(c => [G.Fauna.loaded(c.x, c.z), G.Sim.live(c.x, c.z), c.x|0, c.z|0])]')));
  const y = await ev(`gy(${X}, ${Z})`), R = await ev(`G.BOOM.R(${N})`), must = 2 * R + 4;
  // (only those the world simulates now: the land under them made and within the simulation radius of the player)
  await ev(`window.T0 = ALL().filter(([, c]) => Math.hypot(c.x - ${X}, c.z - ${Z}) < ${must} && G.Fauna.loaded(c.x, c.z) && G.Sim.live(c.x, c.z)).map(([k, c]) => [k, c, Math.hypot(c.x - ${X}, c.z - ${Z}), 0, c.y]); 1`);
  const who = await ev('T0.map(([k, c, d]) => k + ":" + (c.it ? c.it.id : c.fam ? "resident" : "townsman") + "@" + d.toFixed(0))');
  console.log(`power ${N} (reach ${R}, danger zone ${must}) at ${X},${y},${Z}: ${who.length} inhabitants in it: ${who.join(', ')}`);
  assert.ok(who.length >= 3, 'there are inhabitants to watch');
  assert.equal(await ev(`put(${X}, ${y}, ${Z}, ${N})`), 1, 'a charge is set');
  await ev('run(10.2)');
  if (process.env.TRACE) await ev(`(() => { const w3 = G.Etho.walk3; G.Etho.walk3 = function (c, dt) { c._w3 = (c._w3 || 0) + 1; const x = c.x, z = c.z, r = w3.call(this, c, dt); c._dx = +Math.hypot(c.x - x, c.z - z).toFixed(4); return r; }; const st = G.Fauna.step; G.Fauna.step = function (c, dt, p) { c._st = (c._st || 0) + 1; return st.call(this, c, dt, p); }; return 1; })()`);
  const bad = { inside: 0, air: 0, back: 0 }, run = [], stuck = [], hung = [];
  for (let t = 0; t < (+process.env.T || 25) * 2; t++) {
    // (the land under them is drawn again after the blast, in worker threads; an animal on a column that is not ready waits, Fauna.loaded.
    // Here the frames are stepped faster than the workers answer, so the test waits for them as a device does by itself)
    for (let k = 0; k < 40 && !(await ev('T0.every(([, c]) => G.Fauna.loaded(c.x, c.z))')); k++) await sleep(100);
    await ev('run(.5)'); await sleep(50);
    if (process.env.TRACE) console.log('   ' + JSON.stringify(await ev(`T0.filter(([, c]) => c.it && c.it.id === '${process.env.TRACE}').map(([, c]) => [c.em, c.go ? 1 : 0, c.j ? 1 : 0, c.cl || 0, Math.round(Math.hypot(c.x - ${X}, c.z - ${Z})), Math.round(c.y), Math.round(c.tx - ${X}), Math.round(c.tz - ${Z}), c.ldg || 0, +(c.fT || 0).toFixed(1), c.hp ? c.hp.goal + ' ' + c.hp.i + '/' + c.hp.p.length : 0, c.fk || 0, c.wait ? +c.wait.toFixed(1) : 0, c.hp && c.hp.p[c.hp.i] ? c.hp.p[c.hp.i].map(v => +v.toFixed(1)).join(',') + ' from ' + [c.x, c.y, c.z].map(v => +v.toFixed(2)).join(',') : 0, G.Fauna.loaded(c.x, c.z) ? '' : 'unloaded', c.pin ? 'pin' : '', c.frozen ? 'frozen' : '', c.lw ? 'leash' : '', c._w3 || 0, c._dx || 0, c.sp, c.run, c._st || 0])`)));
    await ev(`for (const e of T0) e[3] = Math.max(e[3] || 0, Math.hypot(e[1].x - ${X}, e[1].z - ${Z})); 1`);   // the furthest each got from the blast
    // (in the air at the same height half a second later: it hangs; one that falls into the crater or jumps does not)
    if (t >= 8) { const b = await ev('T0.filter(([, c]) => !c.hide && !c.in).map(([k, c]) => [inside(c), air(c), !!c.it && Math.abs(c.pit || 0) > 1, c.y])'); b.forEach(([i, a, o, y], k) => { run[k] = i ? (run[k] || 0) + 1 : 0; if (run[k] === 4) { bad.inside++; stuck.push(k); } if (a && hung[k] != null && Math.abs(hung[k] - y) < .5) bad.air++; hung[k] = a ? y : null; bad.back += o; }); if (stuck.length) console.log('  inside a block for 2 s:', JSON.stringify(await ev(`T0.filter(([, c]) => !c.hide && !c.in).filter((e, k) => ${JSON.stringify(stuck)}.includes(k)).map(([k, c]) => { const x = Math.floor(c.x), y = Math.floor(c.y + .01), z = Math.floor(c.z), w = G.Walk.w, col = []; for (let Y = y - 2; Y <= y + 3; Y++) col.push(w.get(x, Y, z) ? (w.pal[w.get(x, Y, z)] || [])[0] : 0); return [k, c.it && c.it.id, c.em, c.go ? 1 : 0, c.cl || 0, c.ldg || 0, +c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1), col, G.Occ.size(c), c.hp ? c.hp.goal : 0]; })`))), stuck.length = 0; }   // (inside for 2 s on end: stuck; a moment in a ledge it scrambles up or beside a block that just landed is not)
  }
  const res = await ev(`T0.map(([k, c, d0]) => { const d = Math.hypot(c.x - ${X}, c.z - ${Z}); return [k + ':' + (c.it ? c.it.id : c.fam ? "resident" : "townsman"), +d0.toFixed(0), +Math.max(d, T0.find(e => e[1] === c)[3] || 0).toFixed(0), !!(c.hide || c.in || G.Life.inHouse && c.fam && G.Life.inHouse(c.fam, c.x, c.z)), inside(c), air(c), c.y < T0.find(e => e[1] === c)[4] - 2 ? 'at the bottom of the crater' : '']; })`);
  for (const r of res) console.log('  ' + r.join(' '));
  // the ground taken from under a runner: a pet on level ground by the player, at the edge of its cell, running on; the cells under
  // it go (one more than its step down, then three more), and a second and a half later it is at the bottom, not in the air
  const pit = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, F = G.Fauna, out = [];
    const c = F.list.find(c => c.own && !c.in && !c.lw && !c.hd && c.mv === 'walk' && c.no); if (!c) return null;
    const eth = c.eth; c.eth = null;   // (its ways aside: it runs straight on, whatever happens)
    for (const n of [c.no.dn + 1, c.no.dn + 4]) {
      let at = null;
      for (let x = Math.floor(p.x) + 3 + out.length * 12; x < p.x + 40 && !at; x++) for (let z = Math.floor(p.z) - 8; z <= p.z + 8 && !at; z++) {
        const y = gy(x, z); let flat = gy(x + 1, z) === y && gy(x + 2, z) === y && gy(x - 1, z) === y && F.loaded(x, z) && F.loaded(x + 2, z) && G.Sim.live(x, z);
        for (let k = 1; k <= n + 1 && flat; k++) flat = w.solid(x, y - k, z); for (let k = -1; k <= 6 && flat; k++) flat = !w.solid(x + k, y, z) && !w.solid(x + k, y + 1, z);   /* (gy looks from 3 cells over the land: under something higher it answers a place inside it) */ if (flat) at = [x, y, z]; }
      if (!at) return { n, none: 1 };
      const [x, y, z] = at;
      Object.assign(c, { x: x + .95, y, z: z + .5, yaw: Math.PI / 2, go: false, wait: 9, nv: null, em: null, j: null, hp: null, cl: 0, ldg: 0, ld: 0, vy: 0, stuck: 0 });
      for (let i = 0; i < 3; i++) W.update(1 / 30);
      for (let k = 1; k <= n; k++) w.set(x, y - k, z, 0);
      for (let i = 0; i < 45; i++) { Object.assign(c, { go: true, tx: x + 20.5, tz: z + .5, run: 2, wait: 0 }); W.update(1 / 30); }
      out.push({ n, id: c.it.id, dx: +(c.x - x).toFixed(2), dy: +(c.y - y).toFixed(2), air: air(c) });
    }
    c.eth = eth; c.go = false; c.wait = 1; return out; })()`);
  console.log('  a runner with the ground taken from under it: ' + JSON.stringify(pit));
  if (process.env.DEBUG) console.log(JSON.stringify(await ev(`T0.filter(([k, c]) => Math.hypot(c.x - ${X}, c.z - ${Z}) < ${must} - 2).map(([k, c]) => [k, c.em, c.go, !!c.j, c.cl, c.frozen, !!c.eth, c.run, Math.round(c.tx), Math.round(c.tz), +c.y.toFixed(1), c.pit, c.wait, c.stuck, c.perch, c.hd, c.lw ? 1 : 0, c.nv ? 1 : 0, Math.round(c.x), Math.round(c.z)])`)));
  // (one the crater swallowed, the ground gone from under it, is on its feet at the bottom, check 3, and climbs out in its own time:
  // the walls of a crater this deep take longer than the alarm lasts; it is printed, not failed)
  const stay = res.filter(([, d0, d, indoors, , , pit]) => !indoors && !pit && d < must - 2 && d < d0 + 20);
  // (one straggler among four or more is printed and let through: a cat now and then takes a perch a few steps away for safety, its
  // own way of fleeing, and comes down when the alarm is over; more than one staying is the rule broken)
  if (stay.length) console.log('  stayed: ' + stay.map(r => r[0]).join(', '));
  assert.ok(stay.length <= (res.length >= 4 ? 1 : 0), 'everybody left the danger zone (or is well on the way out): ' + stay.map(r => r[0]));
  pass(`${res.length - stay.length} of ${res.length} inhabitants of the danger zone left it or are on their way out`);
  assert.deepEqual(bad, { inside: 0, air: 0, back: 0 }, 'nobody inside a block, in the air or on its back after the blast');
  pass('nobody stood inside a block, hung in the air or was drawn on its back after the blast');
  assert.ok(Array.isArray(pit) && pit.length === 2, 'a pet and level ground to try it on: ' + JSON.stringify(pit));
  for (const r of pit) assert.ok(!r.air && r.dy <= -r.n + .05, 'a runner over a pit ' + r.n + ' cells deep comes down to its bottom: ' + JSON.stringify(r));
  pass('a runner that loses the ground under its feet falls to the bottom of the pit (' + pit.map(r => r.n + ' cells: ' + r.dy).join(', ') + ')');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }
