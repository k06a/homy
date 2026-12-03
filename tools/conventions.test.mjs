// Conventions of the test scripts themselves, read without running them: node tools/conventions.test.mjs
// 1. Pedal numbers need Drive.tank. Since build 407 the stick at the wheel is a direction (where you pull, the car goes): a script that
//    drives by W.joy = [steer, throttle] must set Drive.tank = 1, or the car turns to face the stick instead (camp, arm, ramp, share
//    went red that way). A file that sets a non-zero W.joy and puts someone in a vehicle must say `tank` somewhere.
// 2. No synchronous load loop. Since build 401 the land's columns come from the workers (Land GENW): their answers arrive only when the
//    page's event loop runs, so `for (; !w._idle && ...) w.update(...)` inside one page.evaluate never gets them (camel, etho.game, leash).
//    Such a loop must await between updates (await new Promise(r => setTimeout(r, 4))) or be polled from outside (until:...).
// 3. The land's rest is read after an update. w._idle is what the land said at its last update, about the place of that update. A loop
//    that tests it first (`for (; !w._idle && ...;) w.update(...)`) does nothing when the land was at rest where the player stood
//    before: after a move it loads nothing, and the checks read land that is not there (seawash counted 0 wet cells on an unloaded
//    pier and stood red on main for hours, 2026-12-03). The wait is `do { w.update(...) ... } while (!w._idle && ...)`.
//    The shared steps of the screenshot recipes (tools/shots/lib.mjs) and the profilers (tools/wasm) are held to 2 and 3 too, the
//    recipes of the builds (tools/shots/<n>.mjs) to 3 (the old ones are records of their builds: some load in one step, as it was then).
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(DIR).filter(f => /\.(test|lib)\.mjs$/.test(f) && f !== 'conventions.test.mjs');
const more = ['shots', 'wasm'].flatMap(d => fs.readdirSync(path.join(DIR, d)).filter(f => /\.mjs$/.test(f)).map(f => d + '/' + f));   // the waits for the land only
const bad = [];
// the waits for the land of a script: [rule 2, rule 3] findings
const waits = (f, s, r3) => s.split('\n').forEach((l, i) => {
  const polled = /return\s+[\w.]*_idle/.test(l) || /until[:(]/.test(l);
  for (const m of l.matchAll(/do\s*(\{[^}]*\}|[^;{]*;)\s*while\s*\(\s*!\s*[\w.]*_idle/g))
    if (!r3 && !/await/.test(m[1]) && !polled) bad.push(`${f}:${i + 1}: waits for w._idle in a loop that never yields: the workers' columns cannot arrive (await between updates)`);
  if (/for\s*\(\s*;\s*!\s*[\w.]*_idle/.test(l)) bad.push(`${f}:${i + 1}: reads w._idle before its first update: after a move that is the rest of the old place (do { w.update(...) } while (!w._idle && ...))`);
});
for (const f of more) waits(f, fs.readFileSync(path.join(DIR, f), 'utf8'), /^shots\/\d/.test(f));
for (const f of files) {
  const s = fs.readFileSync(path.join(DIR, f), 'utf8');
  // 1. a non-zero stick and a vehicle, without Drive.tank
  const joy = [...s.matchAll(/joy\s*=\s*\[\s*([^\]]*)\]/g)].some(m => m[1].split(',').some(v => v.trim() && !/^[-+]?0(\.0*)?$/.test(v.trim())));
  const ride = /Drive\.enter|\bD\.enter\(|\bW\.ride\s*=|Drive\.own\(|\bD\.own\(|\bdrive\(|\bHC\b/.test(s);
  if (joy && ride && !/\btank\b/.test(s)) bad.push(`${f}: drives with W.joy but never sets Drive.tank = 1 (the stick is a direction since build 407)`);
  // 2 and 3. the waits for the land
  waits(f, s);
}
// the rules catch what they are for (the loops as they stood before): a wait that never yields, a wait that reads before it updates
{ const n = bad.length;
  waits('self', 'await page.evaluate(() => { const t = performance.now(); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 60000); });');
  assert.equal(bad.length, n + 1, 'rule 2 misses a do-while that never yields');
  waits('self', 'await page.evaluate(async () => { for (; !w._idle && performance.now() - t < 30000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } });');
  assert.equal(bad.length, n + 2, 'rule 3 misses a loop that reads the flag first');
  waits('self', 'await page.evaluate(async () => { do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 30000); });');
  waits('self', "const LOAD = `until:(()=>{ do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while (!w._idle&&performance.now()-t<8000); return w._idle})()`;");
  assert.equal(bad.length, n + 2, 'a yielding do-while or a polled one is fine');
  bad.length = n; }
for (const b of bad) console.log('  ✗ ' + b);
assert.equal(bad.length, 0, `${bad.length} test scripts break a convention (see above)`);
console.log(`conventions: ok, ${files.length} test scripts, ${more.length} recipes and profilers`);
