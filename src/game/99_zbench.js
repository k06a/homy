// ---------- light benchmark (an experiment: the tiled moving lights of 57_beam.js against the short list) ----------
// Open the page with ?lbench (or call LBench.run() from the console): a town at night with traffic, then full frames timed back to back
// (each waits for the GPU) with the short list and with the tiles, at 0..256 extra lights, from two views. The result shows on the page.
const LBench = {
  out: null, log: [],
  say(t) { this.log.push(t); console.log('[lbench] ' + t); if (!this.out) { this.out = document.createElement('pre'); this.out.style.cssText = 'position:fixed;left:0;top:0;right:0;max-height:70vh;overflow:auto;z-index:99999;background:rgba(0,0,0,.82);color:#9f9;font:11px/1.35 monospace;margin:0;padding:6px;white-space:pre-wrap;pointer-events:auto'; document.body.appendChild(this.out); } this.out.textContent = this.log.join('\n'); },
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  async until(f, ms) { const t = now(); while (!f()) { if (now() - t > ms) return false; await this.sleep(200); } return true; },
  // K extra lights: pairs of head lights at seeded spots of the ground in a disc around (cx, cz), aimed every way
  stress(K, cx, cz, y) {
    if (!K) { Beam.on('lbench', null); return; }
    const R = RNG(4242), L = []; for (let i = 0; i < K; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 220, h = R() * TAU; L.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.sin(h), Math.cos(h)]); }
    Beam.on('lbench', () => { for (const l of L) { Beam.add(l[0], y + 1.2, l[1], l[2] * .99, -.06, l[3] * .99, 1.1, 1.05, .9, 60, .55, 0); Beam.shape(l[3] * 1.5, 0, -l[2] * 1.5, 1); } });
  },
  // n frames back to back, each waiting for the GPU: the median of 3 runs, ms a frame
  time(n) { const r = []; for (let i = 0; i < 3; i++) r.push(bench(n).ms); r.sort((a, b) => a - b); return r[1]; },
  async run(o) {
    o = o || {}; const N = o.n || 30, seed = 20261129, me = this;
    me.say('light bench: ' + navigator.userAgent.replace(/^Mozilla\/5.0 /, '').slice(0, 90));
    if (Game.state !== 'walk') {
      Object.assign(P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 });
      UIStart.setSeed(seed); me.say('loading the library…'); await me.until(() => Lib.done && Lib.loaded >= Lib.total, 120000); Game.play(); await me.until(() => !!Walk.w, 60000);
    }
    Quality.lock = o.q != null ? o.q : Quality.cur();
    const W = Walk, p = W.p, sp = W.w.meta.spawn, night = h => { W.dayT = 1080 + ((h - 21 + 24) % 24) / 10 * 360; Life.h = h; Sky.t = null; Sky.tick(0, W.dayT); };
    night(22); Town.carT = 0; Town.routeT = 0; Town.rdN = 0;
    me.say('world ready, letting the traffic start (25 s)…'); await me.sleep(o.warm || 25000);
    const eye = (x, y, z, yaw, pitch) => { if (W.ride) { Drive.exit(true); Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); };
    const views = [['street', () => eye(-110, sp.y + 9, -13.5, Math.PI / 2, -.12)], ['above', () => eye(-60, sp.y + 70, -110, 0, -.62)]];
    const gpu = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    me.say('canvas ' + Render.rt.w + '×' + Render.rt.h + ' (k ' + Render.rt.k + '), Q ' + Quality.cur().toFixed(1) + ', GPU timer ' + (gpu ? 'yes' : 'no') + ', cars ' + Town.cars.length);
    const res = { ua: navigator.userAgent, w: Render.rt.w, h: Render.rt.h, rows: [] };
    for (const [vn, put] of views) {
      put(); for (let i = 0; i < 40; i++) await new Promise(r => requestAnimationFrame(r));   // the land around settles
      await me.until(() => W.w._idle, 20000);
      // the lights the traffic itself offers here, over 3 s
      let km = 0, ks = 0, kn = 0; const t0 = now(); while (now() - t0 < 3000) { await new Promise(r => requestAnimationFrame(r)); km = Math.max(km, Beam.k); ks += Beam.k; kn++; }
      me.say(`[${vn}] traffic lights offered: mean ${(ks / kn).toFixed(1)}, max ${km} (the list draws ${Mem.mob ? 8 : 16})`);
      for (const K of o.ks || [0, 16, 64, 128, 240]) {
        me.stress(K, p.x + Math.sin(p.yaw) * 120, p.z + Math.cos(p.yaw) * 120, sp.y);
        const row = { view: vn, K };
        for (const md of [0, 1, 0, 1]) { Beam.tiled = !!md; bench(5); const ms = me.time(N); const key = md ? 'tiles' : 'list'; row[key] = row[key] ? Math.min(row[key], ms) : ms; row[key + 'N'] = md ? Beam.gt && Beam.gt.k : Beam.n; }
        res.rows.push(row);
        me.say(`[${vn}] +${K} lights: list ${row.list} ms (draws ${row.listN} of ${Beam.k}) | tiles ${row.tiles} ms (draws ${row.tilesN}) → ${((row.tiles / row.list - 1) * 100).toFixed(0)}%`);
      }
      me.stress(0); Beam.tiled = false;
    }
    window.LBENCH = res; me.say('done. JSON in window.LBENCH'); me.say(JSON.stringify(res.rows)); return res;
  },
};
if (!IN_WORKER && /[?&]lbench/.test(location.search)) setTimeout(() => LBench.run().catch(e => LBench.say('error: ' + (e.stack || e))), 4000);
if (!IN_WORKER) window.LBench = LBench;
