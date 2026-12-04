// ---------- light benchmark (an experiment: the tiled moving lights of 57_beam.js against the short list) ----------
// Open the page with ?lbench (or call LBench.run() from the console): a town at night, then full frames timed back to back (each waits for
// the GPU; the GPU's own time too where the browser has a timer) with the short list and with the tiles, at 0..240 extra lights, from two
// views; then the rebuild of the light volume. Frames are driven by the bench itself, so a hidden or throttled tab gives the same numbers.
const LBench = {
  out: null, log: [],
  say(t) { this.log.push(t); console.log('[lbench] ' + t); if (!this.out) { this.out = document.createElement('pre'); this.out.style.cssText = 'position:fixed;left:0;top:0;right:0;max-height:80vh;overflow:auto;z-index:99999;background:rgba(0,0,0,.85);color:#9f9;font:12px/1.35 monospace;margin:0;padding:8px;white-space:pre-wrap;pointer-events:auto;-webkit-user-select:text;user-select:text'; document.body.appendChild(this.out); } this.out.textContent = this.log.join('\n'); },
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  async until(f, ms) { const t = now(); while (!f()) { if (now() - t > ms) return false; await this.sleep(200); } return true; },
  // n frames of the game, driven here (the world moves on: traffic, loading); the most and the mean of the lights offered
  pump(n) { let km = 0, ks = 0; for (let i = 0; i < n; i++) { Render.frame(now() / 1000, 1 / 60); km = Math.max(km, Beam.k); ks += Beam.k; } return { max: km, mean: +(ks / Math.max(1, n)).toFixed(1) }; },
  // K extra lights: pairs of head lights at seeded spots of the ground in a disc around (cx, cz), aimed every way
  stress(K, cx, cz, y) {
    if (!K) { Beam.on('lbench', null); return; }
    const R = RNG(4242), L = []; for (let i = 0; i < K; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 220, h = R() * TAU; L.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.sin(h), Math.cos(h)]); }
    Beam.on('lbench', () => { for (const l of L) { Beam.add(l[0], y + 1.2, l[1], l[2] * .99, -.06, l[3] * .99, 1.1, 1.05, .9, 60, .55, 0); Beam.shape(l[3] * 1.5, 0, -l[2] * 1.5, 1); } });
  },
  // one frame of a still world (dt 0: nothing moves, so both ways draw the same picture), waiting for the GPU: the GPU's own ms where the
  // browser has a timer, else the wall time of the frame
  async one() {
    const tq = this.tq, px = this.px || (this.px = new Uint8Array(4)), q = tq && gl.createQuery(), t0 = now();
    if (q) gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
    Render.frame(1000, 0); if (q) gl.endQuery(tq.TIME_ELAPSED_EXT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const wall = now() - t0;
    if (!q) return wall; let k = 0; while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && k++ < 400) await this.sleep(1);
    const g = gl.getParameter(tq.GPU_DISJOINT_EXT) ? wall : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return g;
  },
  async run(o) {
    o = o || {}; const N = o.n || 20, me = this; me.log = [];
    me.say('light bench · ' + navigator.userAgent.replace(/^Mozilla\/5.0 /, '').slice(0, 100));
    if (Game.state !== 'walk') {
      Object.assign(P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 });
      UIStart.setSeed(20261129); me.say('loading the library…'); await me.until(() => Lib.done && Lib.loaded >= Lib.total, 180000); Game.play(); await me.until(() => !!Walk.w, 60000); await me.sleep(3000);
    }
    Quality.lock = o.q != null ? o.q : Quality.cur(); me.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const W = Walk, p = W.p, sp = W.w.meta.spawn;
    W.dayT = 1080 + 36; Life.h = 22; Sky.t = null; Sky.tick(0, W.dayT); Town.carT = 0; Town.routeT = 0; Town.rdN = 0;
    const eye = (x, y, z, yaw, pitch) => { if (W.ride) { Drive.exit(true); Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); };
    me.say('the town at night: driving frames until the land around is built and the traffic is out…'); await me.sleep(50);
    eye(-110, sp.y + 9, -13.5, Math.PI / 2, -.12); for (let i = 0; i < 30 && !W.w._idle; i++) { me.pump(20); await me.sleep(1); }
    const mob = Mem.mob ? 8 : 16;
    me.say(`canvas ${Render.rt.w}×${Render.rt.h}, quality ${Quality.cur().toFixed(1)}, GPU timer ${me.tq ? 'yes' : 'no'}, WebGPU ${navigator.gpu ? 'yes' : 'no'}, the list holds ${mob}`);
    me.say(`view   +K   offered | list: ${me.tq ? 'GPU' : 'frame'} ms, shown | tiles: ms, shown | Δ (median of ${o.rep || 30} turns)`);
    const res = { ua: navigator.userAgent, w: Render.rt.w, h: Render.rt.h, timer: !!me.tq, rows: [] };
    const views = [['street', () => eye(-110, sp.y + 9, -13.5, Math.PI / 2, -.12)], ['above', () => eye(-60, sp.y + 70, -110, 0, -.62)]];
    for (const [vn, put] of views) {
      put(); const tr = me.pump(o.settle || 120); await me.sleep(1);
      me.say(`${vn}: the traffic itself offers ${tr.mean} lights (most ${tr.max})`);
      Town.carT = 1e9; Town.routeT = 1e9; Town.rdN = 1e9;   // the traffic stays as it is while timing
      for (const K of o.ks || [0, 16, 64, 128, 240]) {
        me.stress(K, p.x + Math.sin(p.yaw) * 120, p.z + Math.cos(p.yaw) * 120, sp.y); for (let i = 0; i < 6; i++) Render.frame(1000, 0);
        // the two ways by turns, one frame each, many times: the clock of the GPU drifts (heat, other work), the turns cancel that out
        const T = [[], []]; let nl = 0, nt = 0;
        for (let rep = 0; rep < (o.rep || 30); rep++) for (const md of rep % 2 ? [1, 0] : [0, 1]) { Beam.tiled = !!md; Render.frame(1000, 0); T[md].push(await me.one()); if (md) nt = Beam.gt ? Beam.gt.k : 0; else nl = Beam.n; }
        const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; }, row = { view: vn, K, offered: Beam.k, list: med(T[0]), listN: nl, tiles: med(T[1]), tilesN: nt };
        res.rows.push(row);
        me.say(`${vn.padEnd(6)} ${String(K).padStart(4)} ${String(row.offered).padStart(6)} | ${row.list.toFixed(2)} ms ${row.listN} | ${row.tiles.toFixed(2)} ms ${row.tilesN} | ${((row.tiles / row.list - 1) * 100).toFixed(0)}%`);
        await me.sleep(1);
      }
      me.stress(0); Beam.tiled = false;
    }
    // the light volume around the player made again from scratch (as when it moves on by 32 cells): ms of work, done in portions of 3 ms a frame
    const w = W.w, lr = []; for (let i = 0; i < 3; i++) { const lv = w.lv; if (!lv || lv.W && lv.W.thread) break; lv.ox += i % 2 ? 32 : -32; lv.job = null; w.ltDirty = true; w.ltT = -1e9; const t0 = now(); w.lightTick(1e6); lr.push(now() - t0); }
    res.light = lr; me.say(`light volume rebuild: ${lr.map(v => v.toFixed(1)).join(' / ')} ms (${w.lv && w.lv.W ? 'WebAssembly' : 'JS'})`);
    window.LBENCH = res; me.say('done · window.LBENCH'); return res;
  },
};
if (!IN_WORKER && /[?&]lbench/.test(location.search)) setTimeout(() => LBench.run().catch(e => LBench.say('error: ' + (e.stack || e))), 4000);
if (!IN_WORKER) window.LBench = LBench;
