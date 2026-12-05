// ---------- a skateboard and roller skates: rolling on one's own legs ----------
// Both are vehicles of the street (Town.cars) the player stands on (Drive.enter; TOWN_VEH.*.glide), with physics of their own (Glide.step,
// from Drive.step) built on the shared pieces of every vehicle: the class (73_vcls.js: how hard a push is, the top a push gets to, the
// brake), Drive.glide against walls and fences (slide along them, or bump), Ground.at under the wheels. What is their own:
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
  skateboard: { turn: 2.4, spin: 1.6, roll: .7, drag: .0016, pop: 17, grind: 3, side: 1, kick: { a: 13.2, leg: 32, reach: 3.6, ft: 1, out: .95 } },
  // a longboard: a deck half as long again on a long wheelbase and big soft wheels. The wheels roll easier (a wider, softer tyre loses
  // less on rough asphalt) and sink less into a lawn or a dirt path (big: how much of GLIDE_SOFT they feel), so the same leg gets it
  // faster and it coasts further; the long wheelbase turns in wider arcs (the radius of a lean-steered board grows with the wheelbase:
  // R = W / (2·tan δ)) and it does not kick-turn on the spot; too long and heavy for a real ollie: it hops a curb, no more
  longboard: { turn: 1.5, spin: .8, roll: .35, drag: .0016, pop: 9.5, grind: 3, side: 1, big: .6, kick: { a: 14.2, leg: 32, reach: 3.8, ft: 1, out: 1 } },
  roller_skates: { turn: 3.2, spin: 2.6, roll: 1, drag: .0018, pop: 16.5, grind: 3.2, side: 0, kick: { a: 9.3, leg: 36, reach: 3.6, rec: .1, dn: .05, legs: 2 } },
  // skis and a snowboard (77_lift.js): on snow they slide with little friction (snow: GLIDE_DRY elsewhere), a turn skids
  // off speed in proportion to how sharp it is (skid), the snowplough or the edge is the brake; the drag holds a straight run on a steep
  // slope to about 70 km/h
  // (their push: both poles planted and pulled past the hips; the free foot of a snowboarder skating along the flat)
  ski_pair: { turn: 2.1, spin: 1.5, roll: .35, drag: .0021, pop: 12, grind: 3, side: 0, snow: 1, skid: .55, kick: { a: 8.4, leg: 10.5, reach: 4.5, rec: .45, legs: 2 } },
  snowboard: { turn: 1.9, spin: 1.8, roll: .35, drag: .0021, pop: 13, grind: 3, side: 1, snow: 1, skid: .6, kick: { a: 3.6, leg: 6.5, reach: 3 } },
};
const GLIDE_G = GRAV;   // the gravity of the world (00_util.js)
// how much harder the wheels roll on a surface than on asphalt, concrete, tiles or boards: small hard wheels sink into a lawn or sand
const GLIDE_SOFT = { [MAT.grass]: 6, [MAT.dirt]: 4, [MAT.sand]: 9, [MAT.leaves]: 6, [MAT.petal]: 6, [MAT.stone]: 1.8, [MAT.brick]: 1.4 };
TOWN_VEH.skateboard = { st: 5, hip: 18, seats: [[0, 9]], stand: [], sh: 9, lean: 1, glide: 1, side: 1, ride: 'kick' };
TOWN_VEH.longboard = { st: 5, hip: 18, seats: [[0, 12]], stand: [], sh: 9, lean: 1, glide: 1, side: 1, ride: 'kick' };
TOWN_VEH.roller_skates = { st: 3, hip: 18, seats: [[0, 4]], stand: [], sh: 9, lean: 1, glide: 1 };
TOWN_VEH.kick_scooter.ride = 'kick';
TOWN_EMO.skateboard = '🛹'; TOWN_EMO.longboard = '🛹'; TOWN_EMO.roller_skates = '🛼';
// what skis meet off the snow: how many times harder they slide than on it (bare ground, a road, grass: they barely move; ice: faster)
const GLIDE_DRY = { [MAT.grass]: 30, [MAT.dirt]: 30, [MAT.sand]: 40, [MAT.leaves]: 25, [MAT.petal]: 25, [MAT.stone]: 22, [MAT.brick]: 22, [MAT.wood]: 14, [MAT.metal]: 10 };
TOWN_VEH.ski_pair = { st: 2, hip: 18, seats: [[0, 15]], stand: [], sh: 9, lean: 1, glide: 1 };
TOWN_VEH.snowboard = { st: 2, hip: 18, seats: [[0, 15]], stand: [], sh: 9, lean: 1, glide: 1, side: 1 };
TOWN_EMO.ski_pair = '🎿'; TOWN_EMO.snowboard = '🏂';

// ---------- the kick push: how anybody on a board, skates or a kick scooter makes speed with a leg ----------
// One law for every rider and everything pushed with a foot (a descriptor `kick` in GLIDE or KICK_VEH). A push is a cycle:
//   · the foot leaves the deck and reaches for the ground (dn s), is planted, and stays where it is planted while the board rolls on:
//     the contact lasts until the leg is out of reach behind the hips, tc = min(KICK_TC, reach / v). So the faster it goes, the shorter
//     each push is (the cadence rises with the speed, as measured on skateboarders: Crockett & Jensen 2007, 30–75 foot strikes a minute);
//   · while planted the leg pushes the rider forward with a half-sine of force of mean a·(1 − v / leg): a leg has a force–velocity curve
//     as any muscle (Hill 1938): the faster the ground runs back under the foot, the less force is left, none at the speed `leg` the foot
//     itself can sweep back. One push gives the impulse a·(1 − v/leg)·tc, whatever the frame rate (the integral is taken exactly);
//   · the leg swings back to the deck (rec s) and the rider rolls on; with the stick held less than all the way they roll longer
//     between the pushes (gap).
// Nothing else is told: the speed builds push by push; the top is where one push only gives back what the rolling resistance and the air
// took during one cycle (so easier wheels are faster with the same leg); up a slope gravity takes g·sin(slope) all the time and the leg
// gives a·tc/T at best, so past a grade of about one in ten no board is pushed uphill, it is walked. Nobody pushes while rolling backwards.
// The state of the cycle (Kick.make) also poses the rider (Kick.foot through Grip.hold, Kick.sq and Kick.face): the body turns to face
// the way it goes and sinks on the standing knee, the pushing foot is planted beside the deck and stays on its spot of the ground.
const KICK_TC = .45, KICK_REC = .34, KICK_DN = .14, KICK_GAP = 1.3;   // s: the longest contact; the leg back up; the foot down; the longest roll between pushes
const KICK_VEH = { kick_scooter: { a: 14, leg: 25, reach: 3.6, ft: 1, out: .8 } };   // what is pushed with a foot and is not a board of GLIDE
const Kick = {
  make() { return { st: 0, t: 0, tc: 0, z: 0, w: 0, n: 0, f: 0 }; },   // st: 0 both feet on the deck, 3 the foot goes down, 1 planted, 2 the leg comes back
  of(c) { const id = c.id || c.kind; return (GLIDE[id] || 0).kick || KICK_VEH[id] || null; },
  // the mean pull of a planted leg (cells/s²) at speed v
  pull(P, v) { return P.a * Math.max(0, 1 - Math.max(0, v) / P.leg); },
  // one step of the cycle s at speed v with the stick at thr (0..1): returns the speed the leg adds in dt
  step(s, P, v, thr, dt) {
    let dv = 0, left = dt; const rec = P.rec != null ? P.rec : KICK_REC, dn = P.dn != null ? P.dn : KICK_DN;
    s.f += ((s.st ? 1 : 0) - s.f) * Math.min(1, dt * (s.st ? 7 : 2.2));
    for (let i = 0; i < 6 && left > 1e-9; i++) {
      if (s.st === 1) {
        const h = Math.min(left, s.tc - s.t), w = Math.PI / s.tc;
        dv += this.pull(P, v) * s.tc / 2 * (Math.cos(w * s.t) - Math.cos(w * (s.t + h))); s.z -= Math.max(0, v) * h; s.t += h; left -= h;
        if (s.t >= s.tc - 1e-9) { s.st = 2; s.t = 0; s.n++; }
      } else if (s.st === 2) {
        const h = Math.min(left, rec - s.t); s.t += h; left -= h;
        if (s.t >= rec - 1e-9) { s.st = 0; s.t = 0; s.w = KICK_GAP * (1 - clamp(thr, 0, 1)); }
      } else if (s.st === 3) {
        const h = Math.min(left, dn - s.t); s.t += h; left -= h;
        if (s.t >= dn - 1e-9) { s.st = 1; s.t = 0; s.tc = Math.min(KICK_TC, P.reach / Math.max(v, 1e-3)); s.z = .35 * Math.min(P.reach, Math.max(0, v) * s.tc); }
      } else {
        if (s.w > 0) { const h = Math.min(left, s.w); s.w -= h; left -= h; if (s.w > 0) break; }
        if (!(thr > .05) || v < -1 || v >= P.leg) break;   // nobody asks; rolling back; the ground runs faster than the foot
        s.st = 3; s.t = 0;
      }
    }
    return dv;
  },
  // feet on the deck again at once (in the air, on a rail, getting off)
  rest(c) { const s = c.kk; if (s) { s.st = 0; s.t = 0; s.w = 0; } },
  // a rider somebody else moves (a neighbour's board over the net, a townsman on a kick scooter): the same cycle run by the speed seen;
  // they are pushing while they hold their speed or gain it (a board let go loses about a cell a second every second)
  seen(c, v, dt) {
    const P = this.of(c); if (!P || !(dt > 0)) return; const s = c.kk || (c.kk = this.make());
    const a = clamp((v - (c.kv == null ? v : c.kv)) / dt, -40, 40); c.kv = v; c.ka = (c.ka || 0) + (a - (c.ka || 0)) * Math.min(1, dt * 1.5);
    this.step(s, P, v, v > 1.5 && c.ka > -.3 ? 1 : 0, dt);
  },
  // where the pushing foot is now, from the middle of the board: o.x to the side (cells), o.z along it, o.y over the ground, o.k how far
  // it is off the deck (0 on it … 1 at the ground)
  pose(s, P, o) {
    const sm = x => x * x * (3 - 2 * x), z0 = .35 * P.reach, rec = P.rec != null ? P.rec : KICK_REC, dn = P.dn != null ? P.dn : KICK_DN;
    o.x = P.out || 1; o.y = 0; o.z = 0; o.k = 0;
    if (s.st === 3) { const u = sm(s.t / dn); o.k = u; o.z = z0 * u; o.y = .5 * (1 - u); }
    else if (s.st === 1) { const u = s.t / s.tc; o.k = 1; o.z = s.z; o.y = .45 * sm(clamp((u - .6) / .4, 0, 1)); }   // the heel comes up as the toes push off
    else if (s.st === 2) { const u = sm(s.t / rec); o.k = 1 - u; o.z = s.z; o.y = .45 + .7 * Math.sin(Math.PI * u); }
    return o;
  },
  // how far the hips of a rider with legs o.hip voxels long come down on the standing knee (o.up, voxels of the rider) and how far the
  // body leans forward (o.lean, rad). The knees are a little bent all the time; for a push the hips come down as far as it takes the
  // pushing leg, stretched to its toes, to reach its spot on the ground from the deck (V.st voxels up): lowest at the end of the push,
  // when the foot is furthest behind, as in a lunge, and no lower than a deep knee bend
  sq(s, P, V, o) {
    const hip = o.hip || 18, L = hip + 1, q = this.pose(s, P, this._q || (this._q = {})), dz = q.z * 4;
    const need = q.k > 0 ? (V.st || 0) + hip - q.y * 4 - Math.sqrt(Math.max(1, L * L - dz * dz)) : 0;
    o.up = -Math.max(1.5, Math.min(hip * .42, 1.5 + (need - 1.5) * q.k)); o.lean = .16 * s.f; return o;
  },
  // the turn of the body of rider o on the vehicle c: across a board ridden sideways, turned most of the way to face ahead while pushing.
  // The stance says to which side (63_side.js): a regular rider stands with the left foot in front, the chest to the right of the way,
  // and pushes with the right foot; a goofy one is the mirror of that
  face(c, o) { return c.veh && c.veh.side ? Side.foot(o) * Math.PI / 2 * (1 - .7 * (c.kk ? c.kk.f : 0)) : 0; },
  // the feet of the rider of unit u in the world (F: [right, left], the points of the deck from the model's grip f, written for a goofy
  // rider: the left foot, P.ft, behind and pushing). A regular rider (reg) is the mirror: across a board the feet change places, as the
  // body faces the other side (Kick.face), and the right foot pushes, on the other side of the deck. The pushing foot leaves its point
  // for the ground beside the deck; planted, it keeps its spot on the ground (z runs back as fast as the board goes on)
  feet(u, F, reg) {
    const P = this.of(u), s = u.kk; if (!P) return;
    if (reg && u.veh && u.veh.side) for (let i = 0; i < 3; i++) { const t = F[0][i]; F[0][i] = F[1][i]; F[1][i] = t; }
    if (!s || !P.ft || !s.st) return;
    const o = this.pose(s, P, this._o || (this._o = {})), q = F[reg ? 1 - P.ft : P.ft], sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), g = u.y + (u.jy || 0); if (reg) o.x = -o.x;
    q[0] += (u.x + cs * o.x + sn * o.z - q[0]) * o.k; q[2] += (u.z - sn * o.x + cs * o.z - q[2]) * o.k; q[1] += (g + o.y - q[1]) * o.k;
  },
};

const Glide = {
  // one step of a board or skates: c.v along c.yaw (negative: rolling backwards), c.vy and c.air in the air, c.gr while grinding
  step(c, dt) {
    const G = GLIDE[c.id] || GLIDE.skateboard, K = Vcls.get(c), you = c.mode === 'you';
    let st = 0, thr = 0; if (you) { st = Drive.in[0]; thr = Drive.in[1]; } else c.mode = 'park';
    if (!you && G.snow && !c.gr) { c.v = 0; c.air = false; c.push = 0; c.bank = 0; c.gait = 0; Kick.rest(c); return; }   // skis and a board nobody stands on lie flat on their side: they never glide off by themselves
    const pop = you && Drive.jq > 0; Drive.jq = pop ? 0 : Math.max(0, (Drive.jq || 0) - dt);
    if (c.gr || c.air) Kick.rest(c);
    if (c.gr) this.grind(c, dt, G, pop);
    else if (c.air) this.fly(c, dt, G);
    else this.roll(c, dt, G, K, st, thr, pop);
    // the rider leans into the turn (the view too: Drive.up), sways while pushing on skates
    const lean = c.air || c.gr ? 0 : clamp(Math.atan((c.rate || 0) * c.v / GLIDE_G), -.45, .45), sway = !G.side && c.push ? .07 * Math.sin(Math.PI * c.kk.t / c.kk.tc) * (c.kk.n & 1 ? 1 : -1) : 0;
    c.bank = (c.bank || 0) + (lean + sway - (c.bank || 0)) * Math.min(1, dt * 6); c.bp = 0;
    c.gait = c.push ? 1 : 0; c.dist += Math.abs(c.v) * dt; c.jy = 0;
    Town.place(c, dt);
  },
  // on the ground: push, brake, the slope, the turn, the wheels over the ground
  roll(c, dt, G, K, st, thr, pop) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = Math.max(1, c.len * .4);
    const gf = Ground.at(c.x + fx * hl, c.z + fz * hl, c.y + 1), gr = Ground.at(c.x - fx * hl, c.z - fz * hl, c.y + 1);
    // the push: the leg (Kick), one push after another while the stick is held; behind it the rolling and the air; the slope both ways
    const kk = c.kk || (c.kk = Kick.make()); c.v += Kick.step(kk, G.kick, c.v, Math.max(0, thr), dt); c.push = kk.st === 1;
    if (thr < -.05) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), K.brk * -thr * dt);   // a foot (the tail) on the ground
    const w = Walk.w, id = w.get(Math.floor(c.x), Math.round(c.y) - 1, Math.floor(c.z));
    c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), this.loss(G, c.v, this.soft(G, w, id), st) * dt);
    if (gf != null && gr != null) c.v -= GLIDE_G * clamp((gf - gr) / (2 * hl), -.9, .9) * dt;
    // the turn: carving at speed, a kick turn standing
    const a = Math.abs(c.v), rate = -st * (a < 2 ? G.spin : G.turn * clamp(5 / a, .45, 1)) * (c.v < -.5 ? -1 : 1); c.rate = rate;
    const y0 = c.y, n = Math.max(1, Math.ceil(a * dt / .8));
    for (let i = 0; i < n; i++) Drive.glide(c, c.yaw + rate * dt / n, c.v * dt / n, dt / n, 0);
    // the wheels on the ground: the board follows it; off a lip or a ledge it flies on with the way it was going
    const gm = Ground.at(c.x, c.z, c.y + 1.5), f2 = Math.sin(c.yaw), g2 = Math.cos(c.yaw);
    const a1 = Ground.at(c.x + f2 * hl, c.z + g2 * hl, c.y + 1.5), b1 = Ground.at(c.x - f2 * hl, c.z - g2 * hl, c.y + 1.5);
    // a step down of a curb or a stair (up to 1.2 cells under the ground it was on) it rolls down; off anything higher it flies
    const gy = c.gy != null ? c.gy : c.y;
    if (gm == null || gm < gy - 1.2 && (a1 == null || a1 < gy - 1.2)) { c.air = true; c.vy = c.vg || 0; return; }
    const tgt = a1 != null && b1 != null ? Math.max(gm, (a1 + b1) / 2) : gm; c.gy = tgt;
    c.y += (tgt - c.y) * Math.min(1, dt * 14); c.vg = clamp((c.y - y0) / Math.max(dt, 1e-3), -30, 40);
    c.tilt = (c.tilt || 0) + ((a1 != null && b1 != null ? Math.atan2(b1 - a1, hl * 2) : 0) - (c.tilt || 0)) * Math.min(1, dt * 8);
    if (pop) { c.air = true; c.vy = G.pop + Math.max(0, c.vg); c.y += .05; Sfx.play('swish', c); c.at = 0; }
  },
  // how much harder than on asphalt the ground of block id lets it roll: small hard wheels sink into a lawn, big soft ones less (G.big);
  // skis slide on snow and ice and barely move on anything else
  soft(G, w, id) {
    if (G.snow) return id === w.B.snow || !id ? 1 : id === w.B.ice ? .5 : GLIDE_DRY[w.pm[id]] || 20;
    const k = id ? GLIDE_SOFT[w.pm[id]] || 1 : 1; return 1 + (k - 1) * (G.big || 1);
  },
  // what slows it down at speed v (cells/s²): the rolling of the wheels on this ground, the air, the skid of a turn on snow
  loss(G, v, soft, st) { return G.roll * soft + G.drag * v * v + (G.skid ? G.skid * Math.abs(st || 0) * Math.abs(v) : 0); },
  // in the air: gravity, the way it was going; it lands on the first thing under it, or on a rail it comes down onto
  fly(c, dt, G) {
    c.push = false; c.at = (c.at || 0) + dt; c.rate = 0;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), d = c.v * dt, y1 = c.y + (c.vy - GLIDE_G * dt / 2) * dt; c.vy -= GLIDE_G * dt;
    if (!this.hit(c, c.x + fx * d, c.z + fz * d, Math.max(y1, c.y), Math.sign(d))) { c.x += fx * d; c.z += fz * d; } else { c.v *= -.25; }   // into a wall: it bounces back off it
    c.tilt = (c.tilt || 0) * (1 - Math.min(1, dt * 3));
    if (c.vy < 0) {   // coming down: a rail under the board, or the ground
      const r = this.rail(c, c.x, c.z, c.y, y1); if (r) return this.lock(c, r);
      const g = Ground.drop(c.x, c.z, c.y + 1, 72);
      if (g != null && y1 <= g) { if (c.vy < -32) { c.v *= .6; c.shake = 1; } c.y = c.gy = g; c.vy = 0; c.air = false; c.vg = 0; Sfx.play('step', c); return; }
    }
    if (c.vy > 0 && this.hit(c, c.x, c.z, y1)) c.vy = 0;   // a head against a ceiling
    c.y = y1; if (c.y < 2) { c.y = 2; c.vy = 0; c.air = false; }
  },
  // the body of the board and its rider at (x, z) with the feet at y: does it run into blocks? (the lowest half cell is the wheels: they roll over it)
  // dir: moving forwards (1) or backwards (-1) only the leading half can run into something: the trailing end may still hang over the step it left
  hit(c, x, z, y, dir) {
    const w = Walk.w, s = Math.sin(c.yaw), cs = Math.cos(c.yaw), hl = c.len / 2 - .2, y0 = Math.floor(y + .45);   // a lip lower than the wheels does not stop it: it lands on it (Ground.drop)
    for (const a of dir > 0 ? [0, hl] : dir < 0 ? [-hl, 0] : [-hl, 0, hl]) if (!Ground.clear(w, Math.floor(x + s * a), Math.floor(z + cs * a), y0, y0 + 9)) return true;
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
    { const rn = s => Sim.rnd(w.seed | 0, c.seed | 0, this._grN = (this._grN | 0) + 1, s); if ((rn(0) < dt * 30) && sp > 3) { const ids = this._sp || (this._sp = [w.bid(MAT.flame, '#ffd23e'), w.bid(MAT.glow, '#ffb060')]); Crash.dust(c.x - .5, c.y - .2, c.z - .5, ids[(rn(1) * 2) | 0], (rn(2) - .5) * 4 - fx * c.v * .3, 2 + rn(3) * 3, (rn(4) - .5) * 4 - fz * c.v * .3, .1, .4, -1); } }
    if (pop || !on || wall || sp < 1.5) {
      const L = Math.abs((r.ax ? c.z : c.x) - c.g0); c.gr = null; c.air = true; c.vy = pop ? G.pop : 0; c.at = 0; if (wall) c.v = 0;
      if (on && !pop) {   // stalled on the rail: the rider steps off it to the open side
        const ox = r.ax ? 1 : 0, oz = r.ax ? 0 : 1, j = !w.solid(X + ox, r.Y, Z + oz) ? 1 : -1; c.x += ox * j * 1.2; c.z += oz * j * 1.2;
      }
      if (L > 1.5 && c.mode === 'you') toast((G.side ? '🛹 ' : '🛼 ') + tr('Грайнд {0} м!', 'Grind {0} m!', (L / 5).toFixed(1)), 1400);
    }
  },
};
