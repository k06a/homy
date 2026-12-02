// ---------- a skateboard and roller skates: rolling on one's own legs ----------
// Both are vehicles of the street (Town.cars) the player stands on (Drive.enter; TOWN_VEH.*.glide), with physics of their own (Glide.step,
// from Drive.step) built on the shared pieces of every vehicle: the class (73_vcls.js: how hard a push is, the top a push gets to, the
// brake), Drive.glide against walls and fences (slide along them, or bump), Town.ground under the wheels. What is their own:
//   · momentum: let go of the stick and it rolls on, slowly losing speed to the bearings and the air (and a lot more on grass, dirt or sand:
//     GLIDE_SOFT, so it is a thing for streets, paths and squares); pushing only goes up to the
//     class top, but a slope adds g·sin(slope) both ways: down a hill it runs past the top, up a ramp it slows and rolls back;
//   · the stick sideways carves: the turn is sharper the slower it goes (a kick turn on the spot), the board and the rider lean into it;
//   · the jump button is an ollie: the board leaves the ground with the rider, the speed it had up a ramp goes with it (off the lip of
//     a quarter pipe it flies), and it lands on the first thing under it;
//   · a grind: coming down onto the top of a rail, a fence or the edge of a ledge (a run of blocks with free space above and at least one
//     side open: Glide.rail) within 40° of it, the board locks onto it and slides along with little friction and sparks until the rail
//     ends (it pops off and lands), the speed runs out or the button pops it off. A toast tells how long the grind was.
// A skateboard is ridden sideways (the rider faces its left), roller skates face ahead and the rider sways from skate to skate while pushing.
const GLIDE = {
  skateboard: { turn: 2.4, spin: 1.6, roll: .7, drag: .0016, pop: 17, grind: 3, side: 1 },
  roller_skates: { turn: 3.2, spin: 2.6, roll: 1, drag: .0018, pop: 16.5, grind: 3.2, side: 0 },
  // skis and a snowboard (since SKI_GW, 77_lift.js): on snow they slide with little friction (snow: GLIDE_DRY elsewhere), a turn skids
  // off speed in proportion to how sharp it is (skid), the snowplough or the edge is the brake; the drag holds a straight run on a steep
  // slope to about 70 km/h
  ski_pair: { turn: 2.1, spin: 1.5, roll: .35, drag: .0021, pop: 12, grind: 3, side: 0, snow: 1, skid: .55 },
  snowboard: { turn: 1.9, spin: 1.8, roll: .35, drag: .0021, pop: 13, grind: 3, side: 1, snow: 1, skid: .6 },
};
const GLIDE_G = 62;   // gravity, cells/s² (as everywhere: 70_walk.js)
// how much harder the wheels roll on a surface than on asphalt, concrete, tiles or boards: small hard wheels sink into a lawn or sand
const GLIDE_SOFT = { [MAT.grass]: 6, [MAT.dirt]: 4, [MAT.sand]: 9, [MAT.leaves]: 6, [MAT.petal]: 6, [MAT.stone]: 1.8, [MAT.brick]: 1.4 };
TOWN_VEH.skateboard = { st: 5, hip: 18, seats: [[0, 9]], stand: [], sh: 9, lean: 1, glide: 1, side: 1 };
TOWN_VEH.roller_skates = { st: 3, hip: 18, seats: [[0, 4]], stand: [], sh: 9, lean: 1, glide: 1 };
TOWN_EMO.skateboard = '🛹'; TOWN_EMO.roller_skates = '🛼';
// what skis meet off the snow: how many times harder they slide than on it (bare ground, a road, grass: they barely move; ice: faster)
const GLIDE_DRY = { [MAT.grass]: 30, [MAT.dirt]: 30, [MAT.sand]: 40, [MAT.leaves]: 25, [MAT.petal]: 25, [MAT.stone]: 22, [MAT.brick]: 22, [MAT.wood]: 14, [MAT.metal]: 10 };
TOWN_VEH.ski_pair = { st: 2, hip: 18, seats: [[0, 15]], stand: [], sh: 9, lean: 1, glide: 1 };
TOWN_VEH.snowboard = { st: 2, hip: 18, seats: [[0, 15]], stand: [], sh: 9, lean: 1, glide: 1, side: 1 };
TOWN_EMO.ski_pair = '🎿'; TOWN_EMO.snowboard = '🏂';

const Glide = {
  // one step of a board or skates: c.v along c.yaw (negative: rolling backwards), c.vy and c.air in the air, c.gr while grinding
  step(c, dt) {
    const G = GLIDE[c.id] || GLIDE.skateboard, K = Vcls.get(c), you = c.mode === 'you';
    let st = 0, thr = 0; if (you) { st = Drive.in[0]; thr = Drive.in[1]; } else c.mode = 'park';
    if (!you && G.snow && !c.gr) { c.v = 0; c.air = false; c.push = 0; c.bank = 0; c.gait = 0; return; }   // skis and a board nobody stands on lie flat on their side: they never glide off by themselves
    const pop = you && Drive.jq > 0; Drive.jq = pop ? 0 : Math.max(0, (Drive.jq || 0) - dt);
    if (c.gr) this.grind(c, dt, G, pop);
    else if (c.air) this.fly(c, dt, G);
    else this.roll(c, dt, G, K, st, thr, pop);
    // the rider leans into the turn (the view too: Drive.up), sways while pushing on skates
    const lean = c.air || c.gr ? 0 : clamp(Math.atan((c.rate || 0) * c.v / GLIDE_G), -.45, .45), sway = !G.side && c.push ? .07 * Math.sin(c.pp * TAU) : 0;
    c.bank = (c.bank || 0) + (lean + sway - (c.bank || 0)) * Math.min(1, dt * 6); c.bp = 0;
    c.gait = c.push ? 1 : 0; c.dist += Math.abs(c.v) * dt; c.jy = 0;
    Town.place(c, dt);
  },
  // on the ground: push, brake, the slope, the turn, the wheels over the ground
  roll(c, dt, G, K, st, thr, pop) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = Math.max(1, c.len * .4);
    const gf = Town.ground(c.x + fx * hl, c.z + fz * hl, c.y + 1), gr = Town.ground(c.x - fx * hl, c.z - fz * hl, c.y + 1);
    // the push: as hard as the class pulls, fading towards its top; behind it the rolling and the air; the slope both ways
    c.push = thr > .05 && c.v < K.top && c.v > -1;
    if (c.push) { c.v += K.acc * thr * (1 - .6 * Math.max(0, c.v / K.top) ** 2) * dt; c.pp = ((c.pp || 0) + dt * (.9 + c.v / 20)) % 1; }
    else if (thr < -.05) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), K.brk * -thr * dt);   // a foot (the tail) on the ground
    const w = Walk.w, id = w.get(Math.floor(c.x), Math.round(c.y) - 1, Math.floor(c.z)), soft = G.snow ? (id === w.B.snow || !id ? 1 : id === w.B.ice ? .5 : GLIDE_DRY[w.pm[id]] || 20) : id ? GLIDE_SOFT[w.pm[id]] || 1 : 1;
    c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (G.roll * soft + G.drag * c.v * c.v + (G.skid ? G.skid * Math.abs(st) * Math.abs(c.v) : 0)) * dt);
    if (gf != null && gr != null) c.v -= GLIDE_G * clamp((gf - gr) / (2 * hl), -.9, .9) * dt;
    // the turn: carving at speed, a kick turn standing
    const a = Math.abs(c.v), rate = -st * (a < 2 ? G.spin : G.turn * clamp(5 / a, .45, 1)) * (c.v < -.5 ? -1 : 1); c.rate = rate;
    const y0 = c.y, n = Math.max(1, Math.ceil(a * dt / .8));
    for (let i = 0; i < n; i++) Drive.glide(c, c.yaw + rate * dt / n, c.v * dt / n, dt / n, 0);
    // the wheels on the ground: the board follows it; off a lip or a ledge it flies on with the way it was going
    const gm = Town.ground(c.x, c.z, c.y + 1.5), f2 = Math.sin(c.yaw), g2 = Math.cos(c.yaw);
    const a1 = Town.ground(c.x + f2 * hl, c.z + g2 * hl, c.y + 1.5), b1 = Town.ground(c.x - f2 * hl, c.z - g2 * hl, c.y + 1.5);
    // a step down of a curb or a stair (up to 1.2 cells under the ground it was on) it rolls down; off anything higher it flies
    const gy = c.gy != null ? c.gy : c.y;
    if (gm == null || gm < gy - 1.2 && (a1 == null || a1 < gy - 1.2)) { c.air = true; c.vy = c.vg || 0; return; }
    const tgt = a1 != null && b1 != null ? Math.max(gm, (a1 + b1) / 2) : gm; c.gy = tgt;
    c.y += (tgt - c.y) * Math.min(1, dt * 14); c.vg = clamp((c.y - y0) / Math.max(dt, 1e-3), -30, 40);
    c.tilt = (c.tilt || 0) + ((a1 != null && b1 != null ? Math.atan2(b1 - a1, hl * 2) : 0) - (c.tilt || 0)) * Math.min(1, dt * 8);
    if (pop) { c.air = true; c.vy = G.pop + Math.max(0, c.vg); c.y += .05; Sfx.play('swish', c); c.at = 0; }
  },
  // in the air: gravity, the way it was going; it lands on the first thing under it, or on a rail it comes down onto
  fly(c, dt, G) {
    c.push = false; c.at = (c.at || 0) + dt; c.rate = 0;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), d = c.v * dt, y1 = c.y + (c.vy - GLIDE_G * dt / 2) * dt; c.vy -= GLIDE_G * dt;
    if (!this.hit(c, c.x + fx * d, c.z + fz * d, Math.max(y1, c.y), Math.sign(d))) { c.x += fx * d; c.z += fz * d; } else { c.v *= -.25; }   // into a wall: it bounces back off it
    c.tilt = (c.tilt || 0) * (1 - Math.min(1, dt * 3));
    if (c.vy < 0) {   // coming down: a rail under the board, or the ground
      const r = this.rail(c, c.x, c.z, c.y, y1); if (r) return this.lock(c, r);
      const g = Drive.bed(c.x, c.z, c.y + 1);
      if (g != null && y1 <= g) { if (c.vy < -32) { c.v *= .6; c.shake = 1; } c.y = c.gy = g; c.vy = 0; c.air = false; c.vg = 0; Sfx.play('step', c); return; }
    }
    if (c.vy > 0 && this.hit(c, c.x, c.z, y1)) c.vy = 0;   // a head against a ceiling
    c.y = y1; if (c.y < 2) { c.y = 2; c.vy = 0; c.air = false; }
  },
  // the body of the board and its rider at (x, z) with the feet at y: does it run into blocks? (the lowest half cell is the wheels: they roll over it)
  // dir: moving forwards (1) or backwards (-1) only the leading half can run into something: the trailing end may still hang over the step it left
  hit(c, x, z, y, dir) {
    const w = Walk.w, s = Math.sin(c.yaw), cs = Math.cos(c.yaw), hl = c.len / 2 - .2, y0 = Math.floor(y + .45);   // a lip lower than the wheels does not stop it: it lands on it (Drive.bed)
    for (const a of dir > 0 ? [0, hl] : dir < 0 ? [-hl, 0] : [-hl, 0, hl]) { const X = Math.floor(x + s * a), Z = Math.floor(z + cs * a); for (let Y = y0; Y < y0 + 9; Y++) if (w.solid(X, Y, Z)) return true; }
    return false;
  },
  // a rail under the board as it comes down from y0 to y1: the top of a solid block with two free cells over it, in a run of at least three
  // along the grid axis nearest to the heading (within 40°), with at least one side open (a rail, a fence, the edge of a ledge or a bench)
  rail(c, x, z, y0, y1) {
    const w = Walk.w, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ax = Math.abs(fx) > Math.abs(fz) ? 0 : 1, al = ax ? Math.abs(fz) : Math.abs(fx);
    if (al < .76 || Math.abs(c.v) < 4) return null;
    const X = Math.floor(x), Z = Math.floor(z), ox = ax ? 1 : 0, oz = ax ? 0 : 1, ux = ax ? 0 : 1, uz = ax ? 1 : 0;
    for (let Y = Math.floor(y0) - 1; Y >= Math.floor(y1) - 1; Y--) {
      const top = (i, j) => w.solid(X + ux * i + ox * j, Y, Z + uz * i + oz * j) && !w.solid(X + ux * i + ox * j, Y + 1, Z + uz * i + oz * j) && !w.solid(X + ux * i + ox * j, Y + 2, Z + uz * i + oz * j);
      if (!top(0, 0)) continue;
      let run = 1; for (const s of [-1, 1]) for (let i = 1; i <= 2 && top(s * i, 0); i++) run++;
      const open = j => !w.solid(X + ox * j, Y, Z + oz * j) && !w.solid(X + ox * j, Y + 1, Z + oz * j);
      if (run >= 3 && (open(1) || open(-1))) return { ax, X, Y, Z, s: Math.sign(ax ? fz : fx) * Math.sign(c.v || 1) };
      return null;
    }
    return null;
  },
  lock(c, r) {
    c.gr = r; c.air = false; c.vy = 0; c.y = c.gy = r.Y + 1; c.g0 = r.ax ? c.z : c.x;
    const dir = r.ax ? (r.s > 0 ? 0 : Math.PI) : (r.s > 0 ? Math.PI / 2 : -Math.PI / 2); c.yaw = c.v < 0 ? dir + Math.PI : dir;   // along the rail, the way it was going
    if (r.ax) c.x = r.X + .5; else c.z = r.Z + .5;
    Sfx.play('brake', c);
  },
  // sliding along a rail: little friction, sparks; off its end it flies on, the button pops it off
  grind(c, dt, G, pop) {
    const r = c.gr, w = Walk.w, sp = Math.abs(c.v); c.push = false; c.rate = 0; c.tilt = 0;
    c.v -= Math.sign(c.v) * Math.min(sp, G.grind * dt);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), nx = c.x + fx * c.v * dt, nz = c.z + fz * c.v * dt, X = Math.floor(nx), Z = Math.floor(nz);
    const on = w.solid(X, r.Y, Z) && !w.solid(X, r.Y + 1, Z), wall = this.hit(c, nx, nz, r.Y + 1.05);
    if (!wall) { c.x = nx; c.z = nz; }
    if ((Math.random() < dt * 30) && sp > 3) { const ids = this._sp || (this._sp = [w.bid(MAT.flame, '#ffd23e'), w.bid(MAT.glow, '#ffb060')]); Crash.dust(c.x - .5, c.y - .2, c.z - .5, ids[(Math.random() * 2) | 0], (Math.random() - .5) * 4 - fx * c.v * .3, 2 + Math.random() * 3, (Math.random() - .5) * 4 - fz * c.v * .3, .1, .4, -1); }
    if (pop || !on || wall || sp < 1.5) {
      const L = Math.abs((r.ax ? c.z : c.x) - c.g0); c.gr = null; c.air = true; c.vy = pop ? G.pop : 0; c.at = 0; if (wall) c.v = 0;
      if (on && !pop) {   // stalled on the rail: the rider steps off it to the open side
        const ox = r.ax ? 1 : 0, oz = r.ax ? 0 : 1, j = !w.solid(X + ox, r.Y, Z + oz) ? 1 : -1; c.x += ox * j * 1.2; c.z += oz * j * 1.2;
      }
      if (L > 1.5 && c.mode === 'you') toast((c.id === 'skateboard' ? '🛹 ' : '🛼 ') + tr('Грайнд {0} м!', 'Grind {0} m!', (L / 5).toFixed(1)), 1400);
    }
  },
};
