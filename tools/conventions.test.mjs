// Conventions of the test scripts themselves, read without running them: node tools/conventions.test.mjs
// 1. Pedal numbers need Drive.tank. Since build 407 the stick at the wheel is a direction (where you pull, the car goes): a script that
//    drives by W.joy = [steer, throttle] must set Drive.tank = 1, or the car turns to face the stick instead (camp, arm, ramp, share
//    went red that way). A file that sets a non-zero W.joy and puts someone in a vehicle must say `tank` somewhere.
// 2. No synchronous load loop. Since build 401 the land's columns come from the workers (Land GENW): their answers arrive only when the
//    page's event loop runs, so `for (; !w._idle && ...) w.update(...)` inside one page.evaluate never gets them (camel, etho.game, leash).
//    Such a loop must await between updates (await new Promise(r => setTimeout(r, 4))) or be polled from outside (until:...).
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(DIR).filter(f => /\.(test|lib)\.mjs$/.test(f) && f !== 'conventions.test.mjs');
const bad = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(DIR, f), 'utf8');
  // 1. a non-zero stick and a vehicle, without Drive.tank
  const joy = [...s.matchAll(/joy\s*=\s*\[\s*([^\]]*)\]/g)].some(m => m[1].split(',').some(v => v.trim() && !/^[-+]?0(\.0*)?$/.test(v.trim())));
  const ride = /Drive\.enter|\bD\.enter\(|\bW\.ride\s*=|Drive\.own\(|\bD\.own\(|\bdrive\(|\bHC\b/.test(s);
  if (joy && ride && !/\btank\b/.test(s)) bad.push(`${f}: drives with W.joy but never sets Drive.tank = 1 (the stick is a direction since build 407)`);
  // 2. a synchronous wait for the land inside one evaluate: the loop line has no await and is not the body of an until: poll
  //    (a loop whose evaluate returns w._idle, or that runs inside an until(...) / until: poll, is polled from outside, between evaluates: fine)
  s.split('\n').forEach((l, i) => {
    for (const m of l.matchAll(/for\s*\(\s*;\s*!\s*\w+\._idle.*?;\s*\)\s*/g)) {
      const rest = l.slice(m.index + m[0].length), body = rest[0] === '{' ? rest.slice(0, rest.indexOf('}') + 1) : rest.slice(0, rest.indexOf(';') + 1);
      if (!/await/.test(body) && !/return\s+\w+\._idle/.test(l) && !/until[:(]/.test(l))
        bad.push(`${f}:${i + 1}: waits for w._idle in a loop that never yields: the workers' columns cannot arrive (await between updates)`);
    }
  });
}
for (const b of bad) console.log('  ✗ ' + b);
assert.equal(bad.length, 0, `${bad.length} test scripts break a convention (see above)`);
console.log(`conventions: ok, ${files.length} test scripts`);
