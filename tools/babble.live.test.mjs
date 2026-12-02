// The chibi voices in the game (src/game/17_babble.js, the hook in 79_mind.js): node tools/babble.live.test.mjs
// 1. the 🗣️ switch sits next to 🎵 and 🔊 in ☰ → Screen and sound, it is remembered and works apart from 🔊;
// 2. a line that appears over a person is heard from that person's place (the panner stands there, a voice on the right is in the right ear);
// 3. only the nearest few speak at once: a nearer voice cuts off the farthest, a farther one stays silent, nobody far away is heard;
// 4. the language on the screen is the language of the babble.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [], furnish: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (process.env.DEBUG) console.log(m.text().slice(0, 300)); });
  await page.setViewport({ width: 900, height: 600, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world');
  await sleep(3000);
  await ev(() => { G.Sfx.init(); window.PEEP = (x, z, n, mood) => ({ x, y: G.Walk.p.y, z, ht: 8, inst: { hip: 4, legs: 0 }, steps: [], sex: n % 2 ? 'f' : 'm', role: 'a', n, mood }); });
  await until('G.Sfx.ctx && G.Sfx.ctx.state === "running"', 'the sound');

  // --- 1. the switch ---
  const row = await ev(() => { const W = G.Walk; W.mtab = 'd'; W.helpOn = false; W.menu(1); const b = W.hud.querySelector('[data-act=m-vox]'); const r = b && b.closest('.mrow'); return b && { on: b.classList.contains('on'), row: [...r.querySelectorAll('button')].map(x => x.textContent), fits: r.scrollWidth <= r.clientWidth + 1 }; });
  console.log('menu row', JSON.stringify(row));
  assert.ok(row && row.on, 'the 🗣️ switch is there and on by default'); assert.deepEqual(row.row.slice(0, 3), ['🎵', '🔊', '🗣️'], 'next to 🎵 and 🔊'); assert.ok(row.fits, 'the row fits');
  const flip = await ev(() => { G.Walk.hud.querySelector('[data-act=m-vox]').click(); const off = { on: G.Babble.on, stored: localStorage.getItem('hsh.vox'), btn: G.Walk.hud.querySelector('[data-act=m-vox]').classList.contains('on') };
    G.Walk.hud.querySelector('[data-act=m-vox]').click(); return { off, on: G.Babble.on, stored: localStorage.getItem('hsh.vox') }; });
  console.log('switch', JSON.stringify(flip));
  assert.ok(!flip.off.on && flip.off.stored === '0' && !flip.off.btn && flip.on && flip.stored === '1', 'the switch turns voices off and on and is remembered');
  await ev(() => G.Walk.menu());

  // --- 2. from the person's place, through Mind's bubbles ---
  const said = await ev(() => {
    const p = G.Walk.p, L = G.Sfx.L, B = G.Babble, out = {}; B.live.length = 0;
    const c = PEEP(p.x + 20, p.z, 1); G.Mind.say(c, 'hi', 5, true); const e = B.last;
    out.bubble = G.Mind.bubs.some(b => b.c === c); out.live = B.live.length; out.at = G.Sfx.last && [G.Sfx.last.x - c.x, G.Sfx.last.z - c.z]; out.syl = e && e.n; out.near = L.ok;
    // the 🔊 switch off: voices still speak; 🗣️ off: they do not
    G.Sfx.on = 0; B.live.length = 0; G.Mind.say(PEEP(p.x + 10, p.z, 2), 'hi', 6, true); out.sndOff = B.live.length; G.Sfx.on = 1;
    B.on = 0; B.live.length = 0; G.Mind.say(PEEP(p.x + 10, p.z, 3), 'hi', 7, true); out.voxOff = B.live.length; B.on = 1;
    return out;
  });
  console.log('a line', JSON.stringify(said));
  assert.ok(said.bubble && said.live === 1 && said.syl >= 5, 'a bubble over a person is heard');
  assert.ok(said.at && Math.abs(said.at[0]) < .01 && Math.abs(said.at[1]) < .01, 'the voice sounds from where the person is');
  assert.equal(said.sndOff, 1, 'voices have their own switch, 🔊 off does not silence them'); assert.equal(said.voxOff, 0, '🗣️ off silences them');
  // rendered offline through the same ears: a voice on the right is in the right ear (the ear looks along +z, its right hand is -x)
  const ears = await ev(async () => {
    const p = G.Walk.p, E = [p.x + 400.5, 300.5, p.z + .5], S = G.Sfx, B = G.Babble, o = { k: 5, sex: 'f', age: 9, role: 'k', mood: 'h' };
    const b = await S.render(3.2, at => { at(0, [...E, 0, 0, 1]); B.live.length = 0; B.say({ x: E[0] - 30, y: E[1] - 4, z: E[2] }, G.tr('Привет!', 'Hi there, how are you?'), o, 'x'); });
    const l = b.getChannelData(0), r = b.getChannelData(1); let sl = 0, sr = 0; for (let i = 0; i < l.length; i++) { sl += l[i] * l[i]; sr += r[i] * r[i]; } return { l: Math.sqrt(sl / l.length), r: Math.sqrt(sr / r.length) };
  });
  console.log('ears', JSON.stringify(ears));
  assert.ok(ears.r > ears.l * 1.5 && ears.r > .005, 'a voice on the right is heard in the right ear');

  // --- 3. the nearest few ---
  const few = await ev(() => {
    const p = G.Walk.p, B = G.Babble, out = {}; B.live.length = 0; const P = [], say = (c, i) => B.say(c, G.MIND_SAY.hi.w[i % 4], { k: i, sex: c.sex, age: 30 }, i);
    for (let i = 0; i < 3; i++) { const c = PEEP(p.x + 20 + i * 10, p.z + 5, 10 + i); P.push(c); say(c, i); }
    out.three = B.live.length;
    const far = PEEP(p.x + 60, p.z, 20); say(far, 3); out.farther = B.live.length; out.farHeard = B.live.some(e => e.c === far);
    const near = PEEP(p.x + 8, p.z, 21); say(near, 4); out.nearer = B.live.length; out.nearHeard = B.live.some(e => e.c === near); out.cut = !B.live.some(e => e.c === P[2]);
    B.live.length = 0; say(PEEP(p.x + 300, p.z, 22), 5); out.tooFar = B.live.length;
    return out;
  });
  console.log('the nearest few', JSON.stringify(few));
  assert.ok(few.three === 3 && few.farther === 3 && !few.farHeard, 'three speak at once, a fourth farther away stays silent');
  assert.ok(few.nearer === 3 && few.nearHeard && few.cut, 'a nearer voice cuts off the farthest');
  assert.equal(few.tooFar, 0, 'nobody far away is heard');

  // --- 4. the language on the screen ---
  const lang = await ev(async () => {
    const B = G.Babble, p = G.Walk.p, o = { k: 77, sex: 'm', age: 40, mood: 'c' }, k = G.tr('Привет! Как ты сегодня?', 'Hi! How are you today?');
    const run = () => { B.live.length = 0; B.say(PEEP(p.x + 9, p.z, 40), k, o, 'k'); return B.line(G.loc(k), G.I18N.lang, o, 'k').S.map(s => s.on + s.v + s.co).join(' '); };
    const en = run(); G.I18N.set('ru', true); const ru = run(); G.I18N.set('en', true); return { en, ru };
  });
  console.log('language', JSON.stringify(lang));
  assert.notEqual(lang.en, lang.ru, 'English and Russian sound different');
  assert.deepEqual(errs, [], 'no errors on the page');
  console.log('babble.live: ok');
} finally { await browser.close(); }
