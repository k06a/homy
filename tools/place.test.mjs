// Where the ghost of a catalog item lands (Build.updGhost in src/game/70_walk.js): node tools/place.test.mjs
// The built game in headless Chrome. 1. a stage of blocks in the sky: a corridor too narrow for a dresser (the ghost must not jump
// behind either wall) and a niche at a wall (the ghost snaps away from the wall, not through it); 2. a scan of the house and garden:
// from hundreds of standing points and view directions no offered spot is hidden from the player.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [], furnish: 1 };

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);

  // aim from the eye at a point with the item in hand, as a frame of the game does; gives the hit and the offered spot
  await page.evaluate(`window.aim = (id, e, t) => { const W = G.Walk, B = G.Build, w = W.w, c = W.cam, d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]], l = Math.hypot(...d);
    for (let i = 0; i < 3; i++) { c.eye[i] = e[i]; c.f[i] = d[i] / l; }
    if (B.ghost) B.cancel(); B.startPlace(G.Lib.get(id)); const g = B.ghost, hit = w.raycast(e[0], e[1], e[2], c.f[0], c.f[1], c.f[2], 70, 0); B.updGhost(hit);
    const r = { hit: hit && [hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz], ok: g.ok, at: g.inst && [g.inst.x, g.inst.y, g.inst.z], d: g.inst && g.inst.d.slice() }; B.cancel(); return r; }; 1`);

  { // ----- 1. the stage: a floor, a wall along x at z = 10, the player's side is z > 10 -----
    const st = await page.evaluate(`(() => { const W = G.Walk, w = W.w, p = W.p, X = Math.floor(p.x), Y = Math.floor(p.y) + 60, Z = Math.floor(p.z), id = w.bid(0, '#c8b8a0');
      const box = (x0, y0, z0, x1, y1, z1, v) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(X + x, Y + y, Z + z, v); };
      window.stage = { X, Y, Z, box, id }; box(0, 0, 0, 24, 0, 24, id); box(0, 1, 10, 24, 12, 10, id); return [X, Y, Z]; })()`);
    const [X, Y, Z] = st, abs = v => [X + v[0], Y + v[1], Z + v[2]], aim = (id, e, t) => page.evaluate(([id, e, t]) => window.aim(id, e, t), [id, abs(e), abs(t)]);
    // a corridor two cells wide between the wall and a second one at z = 13: a dresser is three cells deep and fits only behind a wall
    await page.evaluate('stage.box(0, 1, 13, 24, 12, 13, stage.id)');
    let r = await aim('dresser', [3.5, 9, 11.9], [12.5, 1, 11.5]);
    assert.deepEqual(r.hit, [X + 12, Y, Z + 11, 0, 1, 0], 'the corridor floor is aimed at');
    assert.ok(r.at && !r.ok, 'a dresser that does not fit into the corridor is not offered behind its walls: ' + JSON.stringify(r));
    await page.evaluate('stage.box(0, 1, 13, 24, 12, 13, 0)');
    // the same aim in the open room: the dresser stands at the wall on the player's side
    r = await aim('dresser', [3.5, 9, 11.9], [12.5, 1, 11.5]);
    assert.ok(r.ok && r.at[2] > Z + 10, 'in the room the dresser stands at the wall on the side of the player: ' + JSON.stringify(r));
    // a niche: pillars two cells deep left and right of the aimed spot on the wall; a radiator five cells wide does not fit between them
    await page.evaluate('stage.box(10, 1, 11, 10, 12, 12, stage.id); stage.box(14, 1, 11, 14, 12, 12, stage.id)');
    r = await aim('radiator', [12.5, 9, 20.5], [12.5, 6.5, 11]);
    assert.deepEqual(r.hit, [X + 12, Y + 6, Z + 10, 0, 0, 1], 'the wall in the niche is aimed at');
    assert.ok(r.ok && r.at[2] > Z + 10, 'the radiator snaps out of the niche towards the player, not through the wall: ' + JSON.stringify(r));
    await page.evaluate('stage.box(0, 0, 0, 24, 12, 24, 0)');
    console.log('ok: no spot behind a wall on the stage');
  }

  { // ----- 2. the house and the garden: every offered spot holds the aimed cell or is seen from the eye -----
    const res = await page.evaluate(`(() => { const W = G.Walk, B = G.Build, w = W.w, p = W.p, sv = [p.x, p.y, p.z], EY = W.eyeY - p.y, res = { n: 0, ok: 0, bad: [] };
      const pos = []; for (let dx = -36; dx <= 36; dx += 6) for (let dz = -36; dz <= 36; dz += 6) { const x = Math.floor(sv[0]) + dx + .5, z = Math.floor(sv[2]) + dz + .5; if (!W.hitTest(x, sv[1], z) && w.solid(Math.floor(x), Math.floor(sv[1]) - 1, Math.floor(z))) pos.push([x, z]); }
      const vis = (e, i) => { const d = i.d; for (let a = 0; a < d[0]; a++) for (let b = 0; b < d[1]; b++) for (let c = 0; c < d[2]; c++) { const tx = i.x + a + .5 - e[0], ty = i.y + b + .5 - e[1], tz = i.z + c + .5 - e[2], l = Math.hypot(tx, ty, tz), h = w.raycast(e[0], e[1], e[2], tx / l, ty / l, tz / l, l, 0); if (!h || h.t >= l - .01) return true; } return false; };
      for (const id of ['bed_single', 'wardrobe_wide', 'dresser', 'office_chair', 'wall_shelf', 'radiator']) { B.startPlace(G.Lib.get(id)); const g = B.ghost;
        for (const [x, z] of pos) { p.x = x; p.z = z; const e = [x, sv[1] + EY, z]; W.cam.eye[0] = e[0]; W.cam.eye[1] = e[1]; W.cam.eye[2] = e[2];
          for (let yi = 0; yi < 16; yi++) for (const pt of [-1.2, -.8, -.5, -.2, .1]) { const yaw = yi * Math.PI / 8 + .05, cp = Math.cos(pt), d = [cp * Math.sin(yaw), Math.sin(pt), cp * Math.cos(yaw)];
            const hit = w.raycast(e[0], e[1], e[2], d[0], d[1], d[2], 70, 0); if (!hit) continue; g.inst = null; B.updGhost(hit); res.n++; if (!g.inst || !g.ok) continue; res.ok++;
            const i = g.inst, c = [hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz], holds = c[0] >= i.x && c[0] < i.x + i.d[0] && c[1] >= i.y && c[1] < i.y + i.d[1] && c[2] >= i.z && c[2] < i.z + i.d[2];
            if (!holds && !vis(e, i)) res.bad.push({ id, e, yaw, pt, hit: [hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz], at: [i.x, i.y, i.z], d: i.d }); } }
        B.cancel(); }
      p.x = sv[0]; p.z = sv[2]; res.pos = pos.length; return res; })()`);
    assert.ok(res.pos > 50 && res.n > 20000, 'the scan has enough standing points and aims: ' + res.pos + ', ' + res.n);
    assert.equal(res.bad.length, 0, res.bad.length + ' spots hidden from the player, e.g. ' + JSON.stringify(res.bad.slice(0, 3)));
    assert.ok(res.ok > res.n * .95, 'almost every aim still gets a spot: ' + res.ok + ' of ' + res.n);
    console.log(`ok: ${res.ok} of ${res.n} aims around the house get a spot, none hidden`);
  }
  assert.deepEqual(errs, []);
} finally { await browser.close(); }
