// ---------- street life: neighbours running errands and cars that wait until the road is clear ----------
// The neighbours themselves live in 76_life.js (families, daily routine); here are the street helpers they use, the cars,
// the drawing and the taps. Walkers cross only at zebra crossings and only when the cars can stop.
// Cars drive in two lanes (right-hand traffic) and brake for the car ahead, for people on the road and for the player.
// Nothing here is saved: the street comes alive again around the player.
const TOWN_CARS = ['car', 'car', 'car_mini', 'car_mini', 'car_van'];
// where people sit in a car, in model voxels: [height of the hips, front seats z, back seat z, sideways from the middle]
const TOWN_SEATS = { car: [5, 44, 30, 7], car_mini: [6.5, 34, 22, 6.5], car_van: [15, 54, 34, 8] };
const TOWN_SW = -3.5, TOWN_FW = -39.5;          // walking lines on the near (house side) and the far sidewalk
const TOWN_LANE = { 1: -13.5, '-1': -27.5 };    // lane centre by driving direction: +x next to the houses, −x on the far side
const TOWN_COL = {
  car: ['#d8443c', '#3a5fa8', '#f4f1ea', '#2a2a30', '#3e8948', '#feae34', '#8a8f98', '#68386c', '#2ce8f5'],
  skin: ['#f6d5b4', '#f2c9a0', '#e0ac7e', '#c68a5c', '#9a6440', '#6e4630'],
  hair: ['#2a2018', '#5a3a22', '#8a5a36', '#d8a85a', '#f0d890', '#b8443c', '#1b1b1f', '#e6e2d6'],
  top: ['#e8604c', '#3a5fa8', '#3e8948', '#feae34', '#f77bba', '#68386c', '#2ce8f5', '#f4f1ea', '#e43b44', '#63c74d', '#c9785a', '#8a5a7a', '#2a2a30', '#e2b84a', '#5a9aa8', '#b5705a', '#9fd0ff', '#6f9a7a'],
  legs: ['#3a5fa8', '#2a2a30', '#4a4e58', '#8a6a48', '#68386c', '#3e8948', '#c9a273', '#6e5a48', '#b8443c', '#34506b', '#e8e2d5'],
  shoes: ['#3a2a22', '#1b1b1f', '#f4f4f0', '#b8443c', '#8a5a36', '#3a5fa8'],
};
const TOWN_NAMES = {
  m: [tr('Миша', 'Mike'), tr('Петя', 'Pete'), tr('Ваня', 'John'), tr('Саша', 'Alex'), tr('Дима', 'Dan'), tr('Костя', 'Ken'), tr('Гоша', 'George'), tr('Лёва', 'Leo')],
  f: [tr('Аня', 'Anna'), tr('Маша', 'Mary'), tr('Катя', 'Kate'), tr('Оля', 'Olivia'), tr('Лена', 'Helen'), tr('Соня', 'Sophie'), tr('Нина', 'Nina'), tr('Вера', 'Vera')],
  k: [tr('Тёма', 'Tommy'), tr('Лиза', 'Lizzy'), tr('Федя', 'Freddy'), tr('Ася', 'Amy'), tr('Гриша', 'Gus'), tr('Мила', 'Milly')],
  o: [tr('Дедушка Ваня', 'Grandpa Joe'), tr('Дедушка Коля', 'Grandpa Nick'), tr('Дедушка Петя', 'Grandpa Pete')],
};
const TOWN_SAY = {
  grocery: tr('🛒 Иду за продуктами!', '🛒 Off to buy some groceries!'), cafe: tr('☕ Иду в кафе на чашечку кофе', '☕ Going for a cup of coffee'),
  furniture: tr('🛋️ Хочу присмотреть новый диван', '🛋️ Looking for a new sofa'), books: tr('📚 Иду за новой книжкой', '📚 Going to get a new book'),
  flowers: tr('🌷 Иду за цветами', '🌷 Going to buy some flowers'), visit: tr('🏡 Иду в гости к соседям', '🏡 Visiting the neighbours'),
  you: tr('🏡 Иду к вам в гости!', '🏡 Coming to visit you!'), stroll: tr('🌳 Гуляю, погода чудесная!', '🌳 Just a walk, lovely weather!'),
  home: tr('🛍️ Несу покупки домой', '🛍️ Taking my shopping home'),
};

const Town = {
  w: null, ppl: [], cars: [], carT: 0,
  reset(w) { this.w = w; this.ppl = []; this.cars = []; this.carT = .5; this.R = RNG(((w.seed | 0) ^ 0x51ed27) >>> 0); Life.reset(w); },
  ready() { return Lib.done && Lib.loaded >= Lib.total; },
  it(id) { const it = Lib.byId[id]; return it && it.state === 2 ? it : null; },
  // a neighbour or a car: a model instance with random colours, drawn like the animals (see Fauna.draw)
  make(it, slots, x, y, z, yaw) {
    const s = it.model.size, inst = makeInst(it, 0, 0, 0, 0, slots);
    return { it, inst, x, y, z, yaw, rad: Math.max(s[0], s[2]) / 8, ht: s[1] / 4, ph: Math.random() * 9, gait: 0 };
  },
  // ground under a walker: the first free cell above something solid around the street level
  ground(x, z, y) { const w = this.w, X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 3; Y > y - 6; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; return null; },
  loaded(x, z) { return Fauna.loaded(x, z); },
  // may a walker start crossing at x? Only if every car coming towards the crossing can still stop in front of it
  safe(x) {
    for (const k of this.cars) {
      const d = (x - k.x) * k.dir - k.len / 2;   // distance from the car's front to the crossing
      if (d < -2 || d > 90) continue;
      if (d < 3 || d < k.v * k.v / (2 * 30) + 6) return false;
    }
    return true;
  },
  // ---- cars ----
  // every car has a driver; often a passenger next to them and kids or grandparents in the back
  // (the same townsfolk as on the street: different ages, looks and clothes; the stream of cars follows from the world seed)
  spawnCar(p) {
    const R = this.R, dir = R.chance(.5) ? 1 : -1, x = p.x + (R.chance(.5) ? -1 : 1) * (260 + R() * 60), z = TOWN_LANE[dir];
    for (const k of this.cars) if (k.dir === dir && Math.abs(k.x - x) < 40) return;
    const id = R.pick(TOWN_CARS), it = this.it(id); if (!it) return;
    const sl = defSlots(it); sl[0][0] = R.pick(TOWN_COL.car);
    const c = this.make(it, sl, x, LG, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    c.dir = dir; c.len = it.model.size[2] / 4; c.vmax = 26 + R() * 14; c.v = c.vmax * .8; c.roll = 0; c.stopT = 0; c.honkT = 0; c.wr = (id === 'car_van' ? 7 : 6) / 4;
    const S = TOWN_SEATS[id], skin = R.pick(TOWN_COL.skin), sex = () => R.chance(.5) ? 'm' : 'f'; c.crew = [];
    const sit = (role, sx, sz, arms) => { const o = Life.person(R, role, sex(), skin, x, z); if (!o) return; o.sx = sx * S[3] / 4; o.sz = (sz - it.model.size[2] / 2) / 4; o.sy = (S[0] - o.inst.hip + (o.inst.hip < 8 ? 2 : 0)) / 4; o.inst.legs = 1; o.inst.arms = arms; c.crew.push(o); };
    sit(R.chance(.15) ? 'o' : 'a', 1, S[1], 4);
    if (R.chance(.55)) sit(R.chance(.2) ? 'o' : R.chance(.15) ? 'k' : 'a', -1, S[1], 0);
    if (R.chance(.45)) { sit(R.chance(.7) ? 'k' : 'o', R.chance(.5) ? 1 : -1, S[2], 0); if (R.chance(.5)) sit('k', -Math.sign(c.crew[c.crew.length - 1].sx), S[2], 0); }
    this.cars.push(c);
  },
  stepCar(c, dt, p) {
    const front = c.x + c.dir * c.len / 2, lane = c.z;
    // the nearest obstacle ahead: r — distance from the front bumper, b — how far before it to stop
    let gap = 1e9, why = null;
    const obst = (r, b, w) => { if (r > -1.5 && r - b < gap) { gap = r - b; why = w; } };
    for (const k of this.cars) if (k !== c && k.dir === c.dir) obst(((k.x - k.dir * k.len / 2) - front) * c.dir, 5, null);
    // people on the road: everybody stops in front of a walker, in both lanes
    for (const n of this.ppl) if (n.z < ROAD.z1 + 1 && n.z > ROAD.z0 - 1) obst((n.x - front) * c.dir, 7, null);
    // the player on the road in this lane (on foot or flying low)
    if (p.z < ROAD.z1 + 2 && p.z > ROAD.z0 - 2 && Math.abs(p.z - lane) < 9 && p.y < LG + 10) obst((p.x - front) * c.dir, 6, 'you');
    const vt = gap <= 0 ? 0 : Math.min(c.vmax, Math.sqrt(2 * 30 * gap));
    c.v = c.v > vt ? Math.max(vt, c.v - 90 * dt) : Math.min(vt, c.v + 12 * dt);
    c.x += c.dir * c.v * dt; c.roll += c.v * dt / c.wr;
    // waiting for the player for a while → a friendly beep
    if (c.v < .5 && why === 'you') { c.stopT += dt; c.honkT -= dt; if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) { c.honkT = 5; Sfx.play('honk'); toast(tr('🚗 Бип-бип! Дайте проехать', '🚗 Beep beep! Let me through'), 1500); } }
    else c.stopT = 0;
    c.gait = c.v > .5 ? 1 : 0;
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !this.ready()) return;
    const town = Math.abs(p.z + 20) < 320 && p.y < LG + 260;
    // neighbours live their own lives (see Life); here is the list of those who can be seen
    if (lifeOn(w.opt, 'people')) Life.update(dt, p); else if (Life.fams.size) Life.reset(w);   // the "people" switch of the world
    this.ppl = Life.vis;
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (Math.abs(c.x - p.x) > 360) this.cars.splice(i, 1); }
    // cars move after the walkers, the car ahead first, so that the queue keeps its gaps
    this.cars.sort((a, b) => b.x * b.dir - a.x * a.dir);
    for (const c of this.cars) this.stepCar(c, dt, p);
    this.carT -= dt;
    if (this.carT <= 0) { this.carT = 1.6 + this.R() * 2; if (town && this.cars.length < Math.round((Walk.night ? 4 : 9) * (w.T.pop || 1))) this.spawnCar(p); }
  },
  // a door opens when a neighbour walks through it
  near(x, z, y) { for (const c of this.ppl) if (Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6 && Math.abs(c.y - y) < 6) return true; return false; },
  // ---- drawing ----
  draw(cam, pass) {
    const t0 = Anim.t, e = cam.eye;
    const one = c => {
      const r = Math.max(c.rad, c.ht) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]), y = c.y + (c.jy || 0);
      if (c === Feed.skip || d > 120 + c.rad * 40 || !cam.boxVisible(c.x - r, y - 3, c.z - r, c.x + r, y + c.ht + 2, c.z + r)) return;
      // model voxels → world: turned by the yaw around the vertical and, for those lying down, tilted back around the feet
      const M = c.inst.M, s = c.it.model.size, cs = Math.cos(c.yaw) * .25, sn = Math.sin(c.yaw) * .25, hx = s[0] / 2, hz = s[2] / 2, tc = c.tilt ? Math.cos(c.tilt) : 1, ts = c.tilt ? Math.sin(c.tilt) : 0;
      M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = sn * ts; M[5] = .25 * tc; M[6] = cs * ts; M[7] = 0; M[8] = sn * tc; M[9] = -.25 * ts; M[10] = cs * tc; M[11] = 0;
      M[12] = c.x - (M[0] * hx + M[8] * hz); M[13] = y - M[9] * hz; M[14] = c.z - (M[2] * hx + M[10] * hz); M[15] = 1;
      c.inst.gait = c.gait; c.inst.roll = c.roll || 0; Anim.t = t0 + c.ph; drawInst(c.inst, pass);
    };
    if (!pass) { for (const c of this.ppl) one(c); for (const c of Life.dogs) one(c); }
    for (const c of this.cars) {
      one(c);
      // the people inside sit in their seats and ride along (only heads and shoulders show in the windows)
      if (!pass && c.crew && Math.hypot(c.x - e[0], c.z - e[2]) < 150) { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); for (const o of c.crew) { o.x = c.x + cs * o.sx + sn * o.sz; o.z = c.z - sn * o.sx + cs * o.sz; o.y = c.y + o.sy; o.yaw = c.yaw; one(o); } }
    }
    Anim.t = t0;
    // the picnic blankets with what is on them
    for (const i of Life.props) if (Math.hypot(i.x - e[0], i.z - e[2]) < 160) drawInst(i, pass);
  },
  // leashes: a thin sagging line from the owner's hand to the dog's collar
  drawLines(cam) {
    let on = false; const e = cam.eye;
    for (const d of Life.dogs) {
      const o = d.owner; if (!o || !d.leash || o.hide || Math.hypot(d.x - e[0], d.z - e[2]) > 110) continue;
      if (!this.lvao) { this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.uniform4f(PFLAT.u.uColor, .78, .16, .14, 1); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
      const ax = o.x + Math.cos(o.yaw) * 1.3 + Math.sin(o.yaw) * .9, ay = o.y + o.ht * .47, az = o.z - Math.sin(o.yaw) * 1.3 + Math.cos(o.yaw) * .9;
      const bx = d.x + Math.sin(d.yaw) * 1.4, by = d.y + d.ht * .72, bz = d.z + Math.cos(d.yaw) * 1.4, mx = (ax + bx) / 2, my = Math.min(ay, by) + .25 - Math.min(.9, Math.hypot(ax - bx, az - bz) * .12), mz = (az + bz) / 2;
      gl.uniform3f(PFLAT.u.uOff, ax, ay, az); gl.uniform3f(PFLAT.u.uSize, mx - ax, my - ay, mz - az); gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform3f(PFLAT.u.uOff, mx, my, mz); gl.uniform3f(PFLAT.u.uSize, bx - mx, by - my, bz - mz); gl.drawArrays(gl.LINES, 0, 2);
    }
    if (on) { gl.depthMask(false); gl.useProgram(PM.p); }
  },
  // ---- tapping: a ray against the "balls" of walkers and cars ----
  pick(o, d, maxT) {
    let best = null, bt = maxT;
    for (const c of this.ppl.concat(Life.dogs, this.cars)) {
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { npc: best, t: bt } : null;
  },
  tap(c) {
    if (c.dir) { Sfx.play('honk'); toast(tr('🚗 Бип-бип!', '🚗 Beep beep!'), 1400); return; }
    Life.tap(c);
  },
};
