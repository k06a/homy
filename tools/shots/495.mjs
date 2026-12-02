// build 495: the world drives on the right, and a driver goes round what stands in its lane through the other lane (74_town_round.js);
// the driver of every wheeled vehicle sits on the left (the hay cart was the one that did not)
import { game, TOWN, LOAD } from './lib.mjs';
// RS.init(): the place on the home street, 60 cells from the house. RS.wall() / RS.park(): a wall across the lane next to the houses / a
// parked car in it. RS.go(what, max): the street lives until a car of that lane is beside the thing ('by'), or is on its way back into
// its lane after it ('back'); the picture is taken there (the cars stand between the steps: frames do not move them).
// RS.cam(dx, h, dz, tx): the camera dx cells along the street from the place, h up, dz across, looking at the road tx cells along.
const LIB = `window.RS = { blocks: [], cars: [],
  init() { const W = G.Walk, p = W.p, sp = W.w.meta.spawn; W.night = false; G.Fp.on = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly'); this.RD = G.dbg.ROAD; this.X0 = Math.round(sp.x) + 60; this.Y = Math.floor(sp.y); return this.cam(-62, 30, -4, 0); },
  cam(dx, h, dz, tx) { const p = G.Walk.p, x = this.X0 + dx, y = this.Y + h, z = this.RD.c + dz, ax = this.X0 + tx - x, az = this.RD.c - z; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(ax, az), pitch: -Math.atan2(h - 2, Math.hypot(ax, az)) }); this.at = [x, y, z]; return 1; },
  wall() { const w = G.Walk.w, sp = w.meta.spawn, blk = w.get(Math.floor(sp.x), Math.floor(sp.y) - 1, Math.floor(sp.z)) || 1; for (let z = Math.ceil(this.RD.c + 1); z <= this.RD.ln[1] + 12; z++) for (let Y = this.Y; Y < this.Y + 6; Y++) for (let x = this.X0; x < this.X0 + 2; x++) { w.set(x, Y, z, blk); this.blocks.push([x, Y, z]); } return 1; },
  park() { const T = G.Town, c = T.build('car', this.X0, this.RD.ln[1], Math.PI / 2, { solo: 1, seed: 7 }); if (T.cars.indexOf(c) < 0) T.cars.push(c); c.y = this.Y; c.mode = 'park'; c.dir = 1; c.v = 0; c.empty = true; T.place(c, 0); this.cars.push(c); return 1; },
  clear() { const w = G.Walk.w, T = G.Town; for (const q of this.blocks) w.set(q[0], q[1], q[2], 0); this.blocks = []; T.cars.splice(0); this.cars = []; return 1; },
  go(what, max) { const T = G.Town, p = G.Walk.p; for (let t = 0; t < max; t += 1 / 30) { T.update(1 / 30, p); [p.x, p.y, p.z] = this.at; p.vy = 0;
      const c = T.cars.find(c => !this.cars.includes(c) && c.mode === 'lane' && c.dir === 1 && c.avo && (what === 'by' ? Math.abs(c.x - this.X0 + 3) < 4 : c.avo.back && c.x > this.X0 + 34)); if (c) return c.kind + ' at ' + t.toFixed(0) + ' s'; }
    return 'nobody in ' + max + ' s'; },
  cart() { const T = G.Town, c = T.build('wagon', this.X0 - 30, this.RD.ln[1], Math.PI / 2, { solo: 1, seed: 21 }); if (T.cars.indexOf(c) < 0) T.cars.push(c); c.y = this.Y; c.mode = 'park'; c.dir = 1; c.v = 0; T.place(c, 0); this.cars.push(c); const p = G.Walk.p, x = c.x + 34, y = this.Y + 13, z = c.z - 9; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(c.x + 4 - x, c.z - z), pitch: -.3 }); this.at = [x, y, z]; return c.kind; },
}; 1`.replace(/\n/g, ' ');
const there = 'until:G.Town.loaded(RS.X0 - 120, RS.RD.ln[1]) && G.Town.loaded(RS.X0 + 120, RS.RD.ln[1])';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, '(()=>{ G.Quality.lock = 7; return RS.init() })()', 'wait:8000', there, LOAD],
  shots: [
    { name: 'round-wall', note: 1, title: 'A wall across one lane: the driver goes round it through the other lane, which is free for the whole move', steps: ['RS.wall()', 'RS.go("by", 240)', LOAD, 'wait:12000'] },
    { name: 'round-wall-back', note: 1, title: 'Past it: back into its own lane, the next car pulls out behind it', steps: ['RS.go("back", 60)', 'RS.cam(-40, 34, -6, 30)', LOAD, 'wait:12000'] },
    { name: 'round-parked', note: 2, title: 'A parked car in the lane: round it on the left with room to spare, while the others wait their turn a turn-out short of it', steps: ['RS.clear()', 'RS.park()', 'RS.cam(-62, 30, -4, 0)', 'RS.go("by", 240)', LOAD, 'wait:12000'] },
    { name: 'lhd-cart', note: 4, title: 'The driver of the hay cart sits on the left, like every driver of this world (seen from the front)', steps: ['RS.clear()', 'RS.cart()', LOAD, 'wait:12000'] },
  ],
};
