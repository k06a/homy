// ---------- the law: whoever wrecks other people's houses or is seen setting a forest on fire meets the police ----------
// Anton's design: breaking somebody else's house (the pickaxe, a car, dynamite) or being seen lighting a tree makes a witness phone
// the police (the same witnesses and phone calls as every other event, 79_evt.js; a house without witnesses has an alarm). From then on
// a patrol car comes every minute and brings two officers who hunt the player on foot: they find their way with Nav (71_nav.js) and,
// like anybody, never climb walls (Anton: no climbing police). Caught, the player is handcuffed (hands behind the back), put on the back seat and driven to the police station
// of the nearest town, spends three minutes in the cell with other inmates who explain why one should not do that, is driven home and set
// free there on parole: three more minutes of walking only (no digging, building, blasting, painting or placing), with a countdown on screen.
// Whoever gets away is chased by what can reach them: the cars follow a driver, police boats a swimmer or a rower, helicopters a player in the
// air, and more of them every minute. The player's own lot is theirs: nothing done there is a crime. Every player has their own record: the police of a device hunt the player
// of that device only. All of it is a handful of numbers; the officers are a few bodies, simulated only while they hunt.
const PAD_BY = 48, PAD_FAR = 210, PAD_HELD = 12, PAD_WAIT = 20;   // cells round the station where its helicopter looks for a place to land: at the level of the door, and as far as it looks at all (Law.pad); the seconds it may hang wedged before the player is let out, and those it waits over the station for the land round it to load
const LAW = {
  every: 60, cars: 10, near: 24, come: 70, ride: 100, fetch: 30, run: 15.5, catch: 2.4, lose: 240, see: 70, cell: 180, parole: 180, alarm: 6, far: 600,
  // the roads: a car drives the whole of its way, from the station to the player and back (nothing appears half way, no black moment on a
  // ride); it stops on the road when the player is more than `off` cells from it (the officers run the rest); a leaving car is gone `gone`
  // cells away. A real car of its class (its engine, its brakes, Vcls); it takes the bends as every driver does (Pilot.bend), leaning on
  // the tyres up to `bend` cells/s²; a car standing in its way is pushed aside at `push` cells/s after a second (houses, walls and people
  // never: it stops and goes round)
  off: 150, gone: 900, bend: 45, push: 7,
  // the cars race from the station so that they arrive within `dash` seconds, at up to `top` cells a second; waves grow by a car a minute up to
  dash: 45, top: 170, wave: 5, max: 9, grab: 2,
  // the helicopter after the last car: a SWAT team of four, faster on foot and on walls; it flies at hUp cells over the ground, lets the
  // team down from hRope on ropes at rope cells a second, then circles the player at hR with the searchlight on them by night
  swat: 4, srun: 21, hV: 140, hVy: 30, hUp: 115, hRope: 60, rope: 11, hR: 75, hW: .35,
  // the chase: a car after a player at the wheel goes a little faster than them, up to `cV`; boats go `bV` over the water (at most `bmax`
  // of them), helicopters follow a player in the air at up to `hC` (at most `hmax`); a vehicle of the police sees the player within `see2`
  cV: 110, bV: 62, bmax: 4, hC: 240, hmax: 4, see2: 160,
  // dynamite: a person sees the player up to `eye` cells away; the player is "near the blast" within `by` cells of it
  eye: 90, by: 35,
  // hiding: nobody of the police has seen the player for `hide` seconds (out of sight, or under the ground where nobody saw them go, 35_under.js):
  // no more cars come, and every `forget` seconds one of the hunt gives up (Anton: the police forget you one officer a minute)
  hide: 5, forget: 60,
};
// materials that are the land itself, never somebody's property
const LAW_NAT = [MAT.grass, MAT.dirt, MAT.sand, MAT.leaves, MAT.petal, MAT.water, MAT.biolum, MAT.lava, MAT.flame, MAT.gmoss];
// an officer on foot: like anybody (Nav.MAN): up a step of 3 cells at most, never up a wall; jumps down 10
const LAW_COP = { up: 1, dn: 2, ju: 3, jd: 10, hh: 8, r: 1, l: .7 };
// a SWAT officer: the same, jumps down 15
const LAW_SW = { up: 1, dn: 2, ju: 3, jd: 15, hh: 8, r: 1, l: .7 };
// what the inmates say, one line after another
const LAW_TALK = [
  tr('Ну что, новенький? За что тебя?', 'Well, new guy? What are you in for?'),
  tr('Чужие дома ломать нельзя: там же люди живут', 'You don’t wreck other people’s houses: people live there'),
  tr('Я тоже думал, что никто не увидит. Соседи всегда видят', 'I also thought nobody would see. The neighbours always see'),
  tr('Лес поджигать — последнее дело. Он потом долго отрастает', 'Setting a forest on fire is the worst. It takes ages to grow back'),
  tr('Хочешь копать и взрывать — делай это на своём участке', 'Want to dig and blast? Do it on your own plot'),
  tr('Строй своё, а не ломай чужое', 'Build your own, don’t break other people’s'),
  tr('Выйдешь — извинись перед соседями', 'When you get out, say sorry to the neighbours'),
  tr('Три минуты без инструментов — это ещё по-доброму', 'Three minutes without tools is going easy on you'),
  tr('Давай без глупостей, и больше сюда не попадай', 'No more silly stuff, and don’t end up here again'),
];
const LAW_UNI = ['#2f3f6a', '#1f2a44'];   // the uniform: the jacket and the trousers
const LAW_SWAT = ['#1b1d22', '#2a2d33'];   // SWAT: black
const Law = {
  // st: 0 free, 1 wanted, 2 caught (handcuffed, waiting for the car), 3 driven to the station, 4 in the cell, 5 driven home, 6 on parole
  st: 0, t: 0, cars: [], cops: [], units: [], ins: [], cuff: false, let: 0, fade: null, R: null,
  nat: LAW_NAT,
  reset(w) {
    for (const c of this.cars) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); }
    for (const E of this.rem.values()) for (const o of E.m.values()) this.unRem(o);
    this.st = 0; this.t = 0; this.cars = []; this.cops = []; this.H = null; this.air = []; this.m = 'foot'; this.sent = 0; this.units = []; this.ins = []; this.cuff = false; this.let = 0; this.fade = null; this.alarm = null; this.sta = null; this.pend = null; this.dep = null; this.lift = null; this.inH = 0; this.up = 0; this.rem = new Map(); this.rh = []; this.rp = [];
    this.R = RNG(((w && w.seed | 0) ^ 0x1a77) >>> 0); this.ui();
  },
  // ---- what the rest of the game asks ----
  ro() { return this.st >= 2; },                         // nothing may be changed in the world
  held() { return this.st >= 2 && this.st <= 5; },       // in the hands of the police
  frozen() { return this.st === 2 || this.st === 3 || this.st === 5; },
  // an action of Walk.act that is not allowed now (true: it was refused and the player was told why)
  stop(a) {
    if (!this.st) return false;
    const no = this.ro() && (NET_RO.has(a) || a === 'rc') || a === 'fly' && this.st <= 5 || a === 'ride' && (this.st === 2 || this.st === 3 || this.st === 5 || this.st === 4);
    if (no) this.deny();
    return no;
  },
  deny() {
    const t = now(); if (t - (this.denyT || 0) < 2500) return true; this.denyT = t; Sfx.play('err');
    const msg = this.st === 1 ? tr('🚓 Пока вас ищет полиция, взлететь не получится', '🚓 You cannot take off while the police are after you')
      : this.st === 6 ? tr('🕊️ Условно-досрочное: ещё {0} нельзя копать, строить, взрывать, красить и ставить', '🕊️ On parole: for {0} more you may not dig, build, blast, paint or place', this.mmss(this.t))
      : tr('🚔 Вы задержаны: сейчас можно только смотреть', '🚔 You are under arrest: for now you can only look');
    toast(msg, 2600);
    return true;
  },
  mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  // ---- a crime ----
  // is (x, z) on the player's own lot (with a few cells around its fence)
  own(x, z) { const T = Walk.w.T; return x >= -4 && x < T.lx + 4 && z >= -4 && z < T.lz + 4; },
  // was this block there when the world was made (and not put there by the player)? A part of a column nobody has edited comes straight from
  // the seed; an edited one is asked of the generator again (a few columns are kept: a pickaxe digs on in the same place)
  born(x, y, z, id) {
    const w = Walk.w, col = w.cols.get(ckey(x >> 4, z >> 4)); if (!col) return false;
    if (!(col.mod >> (y >> 4) & 1)) return true;
    return w.baseAt(x, y, z) === id;
  },
  // is (x, z) inside a house somebody lives or works in (with a cell around its walls): a neighbour's house on the home street (with its
  // wings and garage) or a building of a settlement (Settle plan.bld, a volume and its eaves). Trees, poles, fences, benches are not houses.
  house(x, z) {
    const w = Walk.w, T = w.T;
    if (!T.noRoad && z >= 0 && z < SLOT) {
      const i = Math.floor(x / SLOT); if (i !== 0 && T.built(i)) {
        const s = w.slot(i), b = s.box; if (s.shop) return x >= b.x0 - 1 && x <= b.x1 + 1 && z >= b.z0 - 1 && z <= b.z1 + 1;
        const P = s.plan; return x >= s.x0 + 19 && x <= s.x0 + s.hx + P.W + 2 + (P.wr || 0) + (P.garage ? 18 : 0) && z >= 31 && z <= 34 + P.D + (P.wb || 0);
      }
    }
    const S = Settle.at(T, x, z); if (!S || Math.hypot(x - S.x, z - S.z) >= S.R) return false;
    const P = Settle.soon(w, S), g = P && P.grid && P.grid.get((Math.max(0, Math.floor(z) - P.bz) >> 5) * 1024 + (Math.max(0, Math.floor(x) - P.bx) >> 5)); if (!g) return false;
    for (const b of g.b) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) for (const v of b.vols) { const o = (v.o || 0) + 1; if (x >= v.x0 - o && x <= v.x1 + o && z >= v.z0 - o && z <= v.z1 + o) return true; }
    return false;
  },
  // Blocks the player is about to remove (a flat list, st numbers per block: x, y, z, the block): a wall of somebody else's house among them?
  // Anton: the police come only for a house wall broken by the player's vehicle (how 'crash') or by a blast ('boom'), or for a tree set on
  // fire (arson), or a car destroyed (car). A pickaxe, a tree, a pole or a bus stop knocked down is nobody's business: the builders put
  // public things back (79_fix.js). A block counts when it was built by the world, stands above the natural ground, is not the land itself
  // and stands in a house (house). At most 48 blocks are looked at: one is enough.
  // D: the charge of a blast (its seen: who saw it being set)
  harm(a, st, how, x0, z0, D) {
    const w = Walk.w; if (how !== 'crash' && how !== 'boom' || !w || !w.inf || !w.T || this.st || Net.ro) return false;
    const T = w.T, n = a.length / st, step = Math.max(1, Math.floor(n / 48)) * st;
    // whatever starts on the player's own lot is theirs to break: a blast, a crash or a wide pickaxe there may reach over the fence (x0, z0: where
    // it started; the middle of the blocks when not given)
    if (x0 == null) { x0 = 0; z0 = 0; for (let i = 0; i < a.length; i += st) { x0 += a[i]; z0 += a[i + 2]; } x0 /= n; z0 /= n; }
    if (this.own(x0, z0)) return false;
    for (let i = 0; i < a.length; i += step) {
      const x = a[i], y = a[i + 1], z = a[i + 2], id = a[i + 3]; if (!id || this.own(x, z) || LAW_NAT.includes(w.pm[id]) || w.transp[id] === 2) continue;
      if (y < Math.floor(T.at(x, z))) continue;
      if (!this.house(x, z) || !this.born(x, y, z, id)) continue;
      if (how === 'boom') return this.seen(D, x0, z0, x, y, z);
      this.offend('vandal', x, y, z, 120);
      return true;
    }
    return false;
  },
  // a blast of the player's charge D at (x0, z0) broke something at (x, y, z): somebody who saw it phones (blamed), in a moment (alarm)
  seen(D, x0, z0, x, y, z) { const who = this.blamed(D, x0, z0); if (!who) return false; const ev = Evt.emit({ k: 'vandal', x, y, z, r: 1, law: 1, src: D || {} }); ev.law = 1; this.alarm = { ev, t: 2.5, who }; return true; },
  // Anton: a car destroyed (79_boom.js hurt: blown up by the player's charge D, or burnt out after it caught fire from one) is a crime when
  // somebody saw it, as a blast at a house is. The player's own vehicles are theirs to blow up; public things (stops, lamps) are only repaired
  wreck(c, D, x0, z0) { const w = Walk.w; if (!w || !w.inf || !w.T || this.st || Net.ro || c.own || this.alarm) return false; return this.seen(D, x0, z0, c.x, c.y, c.z); },
  // a blast is the player's doing only for somebody who saw them set the charge (D.seen) or saw them alone near the place where it went off
  // (nobody else within LAW.by of it); returns that witness (whoever phones), null when nobody can tell who did it
  blamed(D, x, z) {
    if (D && D.seen) return D.seen;
    const p = Walk.p; if (Math.hypot(p.x - x, p.z - z) > LAW.by || this.folks(x, z, LAW.by).length) return null;
    return this.eye(p.x, p.z);
  },
  // the people outdoors within r of (x, z): the neighbours of the home street and the residents of the settlement around
  folks(x, z, r) {
    const out = [], near = c => !c.hide && c.inst && Math.hypot(c.x - x, c.z - z) < r;
    for (const c of Town.ppl) if (near(c) && !(c.fam && Life.inHouse(c.fam, c.x, c.z))) out.push(c);
    for (const c of Folk.list) if (near(c)) out.push(c);
    return out;
  },
  // somebody who sees the player at (x, z) (the nearest), as Evt.call takes them; null: nobody
  eye(x, z) { const c = this.folks(x, z, LAW.eye).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; return c ? { name: c.ag ? c.ag.full : c.name || '', ag: c.ag || null } : null; },
  // a tree set on fire (79_fire.js): only a crime when somebody sees it
  arson(f, hit) { if (this.st || Net.ro || !Walk.w || !Walk.w.inf || this.own(f.x, f.z) || hit && this.own(hit.x, hit.z)) return; this.offend('arson', f.x, f.y, f.z, 70); },
  // the people around see it and one of them phones (Evt); a house that nobody watches has an alarm
  offend(k, x, y, z, r) {
    const ev = Evt.emit({ k, x, y, z, r, law: 1 }); ev.law = 1;
    if (k === 'vandal' && (!this.alarm || this.alarm.ev.dead || this.alarm.ev.called)) this.alarm = { ev, t: LAW.alarm };
  },
  // the phone call (Evt.on.call): the hunt begins
  call(ev, who) {
    if (this.st) return true;
    const n = who && who.name ? who.name : '';
    if (ev.k === 'theft') toast(n ? tr('📞 {0}: «Алло, полиция? Тут вор, тащит вещи из дома!» 🚓 Полиция уже едет', '📞 {0}: “Hello, police? A thief is carrying things out of a house!” 🚓 The police are on their way', n) : tr('📞 «Алло, полиция? Тут вор!» 🚓 Полиция уже едет', '📞 “Hello, police? There is a thief here!” 🚓 The police are on their way'), 4200); else
    toast(ev.k === 'arson' ? (n ? tr('📞 {0}: «Алло, полиция? Кто-то поджёг лес!» 🚓 Полиция уже едет', '📞 {0}: “Hello, police? Somebody set the forest on fire!” 🚓 The police are on their way', n) : tr('📞 «Алло, полиция? Кто-то поджёг лес!» 🚓 Полиция уже едет', '📞 “Hello, police? Somebody set the forest on fire!” 🚓 The police are on their way'))
      : n ? tr('📞 {0}: «Алло, полиция? Тут ломают дом!» 🚓 Полиция уже едет', '📞 {0}: “Hello, police? Somebody is wrecking a house!” 🚓 The police are on their way', n) : tr('🚨 Сработала сигнализация: полиция уже едет', '🚨 The alarm went off: the police are on their way'), 4200);
    Sfx.play('siren', Walk.p); this.wanted(); return true;
  },
  wanted() { const p = Walk.p; this.st = 1; this.t = 0; this.next = 0; this.sent = 0; this.waves = 0; this.lost = 0; this.megaT = 8; this.m = 'foot'; this.drop0(p); this.sta = this.station(p.x, p.z); this.ui(); Save.touch(); },
  // the flight is over the moment the police look for the player: they fall to the ground (and cannot take off again until it is over)
  drop0(p) { if (!p.fly) return; p.fly = false; p.vy = 0; Walk.flyReset(); Walk.keys.hold_up = Walk.keys.hold_down = false; Walk.refreshActs(); Walk.syncButtons(); toast(tr('🚨 Полиция! Полёт отключён', '🚨 Police! No more flying'), 2400); },
  // ---- the police station: the nearest town that has one (the plan of a settlement places it, CIVIC in 34_settle.js) ----
  station(x, z) {
    const w = Walk.w, T = w.T, cx = Math.floor(x / ST_G), cz = Math.floor(z / ST_G), all = [];
    if (Settle.on) for (let gz = cz - 3; gz <= cz + 3; gz++) for (let gx = cx - 3; gx <= cx + 3; gx++) { const s = Settle.cell(T, gx, gz).s; if (s && s.kind) all.push([Math.hypot(s.x - x, s.z - z), s]); }
    all.sort((a, b) => a[0] - b[0]);
    for (const [, s] of all.slice(0, 4)) {
      const P = Settle.plan(w, s), sh = P && P.shops.find(q => q.kind === 'police'); if (!sh) continue;
      const sd = [[0, -1], [1, 0], [0, 1], [-1, 0]][sh.dir & 3];
      return { s, P, sh, name: s.name, x: sh.x + sd[0] * 9, z: sh.z + sd[1] * 9, dx: sd[0], dz: sd[1] };
    }
    return null;
  },
  // the cell of the station: where the player stands and how far they may walk, the bench of the inmates
  cell() {
    const S = this.sta; if (!S) return null; if (S.cell) return S.cell;
    const inn = S.sh.inn || (S.sh.inn = Venue.inner(S.P, S.sh)), q = inn.spots.cell[0]; if (!q) return null;
    const v = q.via[q.via.length - 1], dx = v[0] - q.x, dz = v[1] - q.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;   // u: from the back wall to the bars
    // the middle of the cell and how far one may walk from it: from the depth between the back wall and the bars (q to the last point of
    // its way, just outside them: 17 to 30 cells)
    const D = Math.max(10, d), m = (D - 3) / 2;
    return S.cell = { x: q.x + ux * m, z: q.z + uz * m, ux, uz, bx: q.x, bz: q.z, y: S.sh.y, r: Math.max(3.2, m - 1.2) };
  },
  // ---- the cars ----
  // a patrol car with two officers: from the station along the roads (Navi.way, the shortest way, as the navigator finds it) to a spot near
  // the player on the side of the road, or to the road itself when the player is far from it. Until the way is found the car is nowhere (c.hid)
  send() {
    const p = Walk.p, S = this.sta, it = Town.it('car_police'); if (!it) return;
    const B = Roads.snap(Walk.w.T, p.x, p.z, 900);
    let dx = B && B.d > LAW.near ? B.x - p.x : S ? S.x - p.x : 1, dz = B && B.d > LAW.near ? B.z - p.z : S ? S.z - p.z : 0; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const n = this.cars.length, a = (n % 3 - 1) * .5, ex = dx * Math.cos(a) - dz * Math.sin(a), ez = dx * Math.sin(a) + dz * Math.cos(a);
    let bx = p.x + ex * LAW.near, bz = p.z + ez * LAW.near; if (B && B.d > LAW.off) { bx = B.x - dx * 6 * (n % 3 - 1); bz = B.z - dz * 6 * (n % 3 - 1); }
    const ax = S ? S.x : bx + ex * LAW.far, az = S ? S.z : bz + ez * LAW.far, c = this.make('car_police', ax, az, Math.atan2(-ex, -ez)); if (!c) return;
    c.hid = 1; this.road(c, 'come', bx, bz, LAW.come, 0, LAW.dash);
    this.cars.push(c); this.sent++;
  },
  // a vehicle of the police at (x, z) with two officers in the front seats; its beacons are two looks of it, swapped all the time
  make(id, x, z, yaw) {
    const seed = (this.R() * 4294967296) >>> 0, R = RNG(seed), c = Town.build(id, x, z, yaw, { R, seed, solo: true, col: '#f4f6f8' }); if (!c) return null;
    const bt = id === 'boat_police', sl = c.inst.slots.map(s => s.slice());
    if (bt) { c.inst.slots[6][0] = '#3a0a0a'; instColors(c.inst); sl[5][0] = '#101a3a'; } else { sl[11][0] = '#101a3a'; sl[12][0] = '#ff2a2a'; }
    Town.looks(c, sl);
    Object.assign(c, { mode: 'cop', ghost: !!bt, v: 0, edge: false, dir: 1, empty: false, boat: bt ? 1 : 0 });
    for (let k = 0; k < 2; k++) { const o = Town.sit(c, k, 'a', 1, k ? 0 : 4, null, R); if (!o) continue; o.inst.slots[2][0] = LAW_UNI[0]; o.inst.slots[3][0] = LAW_UNI[1]; instColors(o.inst); o.cop = c; o.blk = 0; o.ph = R() * 9; }
    return c;
  },
  // a police boat: it sets out from the water nearest to the station that is joined to the player's water (at least 120 cells away) and
  // comes over the water (Navi.sea); false when the player's water is a pond too small for one
  boat() {
    const p = Walk.p, S = this.sta; if (!Town.it('boat_police')) return false;
    const P = Navi.sea(Walk.w, [p.x, p.z], S ? [S.x, S.z] : null, 120); if (!P) return false;
    const l0 = Navi.line(P), e = Navi.at(l0, Math.max(0, l0.L - 18)), l = Navi.line([...P.slice(0, e.i + 1), [e.x, e.z]]); let s = 0, a = Navi.at(l, s); const c = this.make('boat_police', a.x, a.z, a.yaw); if (!c) return false;
    while (s < Math.min(l.L, 80) && !Hull.free(c, a.x, a.z, a.yaw)) { s += 2; a = Navi.at(l, s); }   // it sets out where the whole hull floats (the way starts at the water's edge)
    Object.assign(c, { x: a.x, z: a.z, yaw: a.yaw }); c.gen = 1; c.lg = { k: 'come', l, s, V: clamp((l.L - s) / LAW.dash, LAW.bV, LAW.bV * 1.6) };
    if (!Spawn.way(c, 'fit')) return false; this.cars.push(c);
    if (!this.cars.some(q => q.boat && q !== c)) toast(tr('🚤 За вами вышел полицейский катер', '🚤 A police boat is coming after you'), 3200);
    return true;
  },
  // the water line under a boat at (x, z), with the waves
  float(x, z) { Walk.w.T.at(x, z); return WL - .45 + Sea.lift(x, z); },
  // a short drive from where the car is to (x, z) at speed V, across a yard or a field: around houses, trees and deep water (Navi.off)
  leg(c, k, x, z, V, wet) { const a = [c.x, c.z], b = [x, z], P = Navi.off(Walk.w, a, b, wet, null, wet ? null : Vcls.lim(c)); if (!P) return wet ? undefined : this.road(c, k, x, z, V); c.gen = (c.gen || 0) + 1; c.lg = { k, l: Navi.line(P), s: 0, V }; },   // (no way across: along the roads, never straight through)
  // a drive along the roads: the way is searched first (a few frames; meanwhile the car waits); a car still at the station (c.hid) appears on it,
  // at most `seen` cells before its end; `dash`: it races, so that a way of any length takes at most that many seconds (up to LAW.top)
  // keep: the car drives on along its old way until the new one is found, then joins it at the point of it nearest to where the car is now
  road(c, k, x, z, V, seen, dash, keep) {
    const L = { k, l: null, s: 0, V, o: [c.x, c.z], to: [x, z] }, g = c.gen = (c.gen || 0) + 1; if (!keep || !c.lg || !c.lg.l) c.lg = L;
    Navi.way(Walk.w, L.o, L.to, (l, raw, out) => {
      if (c.gen !== g) return; L.gs = out.gs;
      if (c.lg !== L) { const P = l.pts; let b = 0, bd = 1e9; for (let i = 0; i < Math.min(P.length, 60); i++) { const d = Math.hypot(P[i][0] - c.x, P[i][1] - c.z); if (d < bd) { bd = d; b = i; } } l = Navi.line([[c.x, c.z], ...P.slice(b + 1)]); c.lg = L; }
      L.l = l; if (seen) L.s = Math.max(0, l.L - seen); if (dash) L.V = clamp(l.L / dash, V, LAW.top);
      if (c.hid) { c.hid = 0; Spawn.on(c, l, L.s, 'must'); }   // it comes into the world on its way (71_spawn.js)
    }, null, Vcls.lim(c));
  },
  // a car on its way along its line, driven like every car (Pilot: the pedals and the wheel of the one physics, its class's engine and
  // brakes; a boat by the helm of every vessel through the physics of every hull, Law.helm). It never wants to go faster than the driver of any car takes
  // the bends ahead (Pilot.bend), than its brakes stop it before the end of its way or before whatever stands in it (Law.ahead: a wall,
  // a car, a person; the police never drive through them). With the player on board the whole way is driven, no black moment; where the
  // land ahead is not loaded yet it slows down. Blocked for a while: a way round (Law.detour)
  drive(c, dt, p) {
    if (c.nrem) return this.netStep(c, dt);   // a copy of another player's police (Law.netIn)
    if (this.hold) return Town.place(c, 0);
    const L = c.lg; if (!L) return; if (!L.l) { c.v = 0; return Town.place(c, dt); }
    if (c.boat) return this.helm(c, L, dt, p);
    if (L.gs) Navi.sure(Walk.w, L, Vcls.lim(c));   // the streets of a village its way went through by guess
    if (c.mj || c.mm) { if (dt && c.phy && c.mL === L.l) return this.wriggle(c, L, dt, p); c.mj = c.mm = null; }
    const l = L.l, left = l.L - L.s, brk = this.brk(c); let v = Math.max(0, c.v || 0);
    let V = Math.min(L.V, Math.sqrt(2 * brk * left) + (left > .3 ? 3 : 0));   // to a stop at the end of the way
    if (dt) {
      V = Math.min(V, Pilot.bend(c, Pilot.navi(l), L.s, LAW.bend));
      if (this.car === c && (this.st === 3 || this.st === 5)) for (const k of [30, 60, 100, 150, 220]) { if (k > left) break; const q = Navi.at(l, L.s + k); if (!Town.loaded(q.x, q.z)) { V = Math.min(V, Math.max(12, Math.sqrt(2 * brk * (k - 20)))); break; } }   // it could stop before the land that is not there yet
      const b = this.ahead(c, l, L.s, v);
      if (b < 1e9) {
        const car = c.bo && c.bo.units && c.bo !== (Walk.ride && Walk.ride.car);   // a car in the way: after a moment the police push it aside, like the player does
        V = Math.min(V, Math.max(car && c.blkT > 1 ? LAW.push : 0, Math.sqrt(2 * brk * Math.max(0, b - 2))));
        if (V < 2) { V = 0; if (left < c.len + 30 && v < 1) { this.stopHere(c, L); c.blkT = 0; } else if ((c.blkT = (c.blkT || 0) + dt) > 2.5 && this.detour(c, L)) return; }   // (something stands at the very end: it is there)
        else if (car) c.blkT = (c.blkT || 0) + dt; else c.blkT = 0;
      } else c.blkT = 0;
    }
    c.inst = Math.floor(Anim.t * 4 + c.seed % 2) % 2 ? c.instB : c.instA;   // the beacons: blue, red, blue…
    const siren = this.siren(c, L, dt, p);
    // a patrol car is driven like every vehicle (73_pilot.js): near the player the driver works the pedals and the wheel and the one physics of
    // the game moves it (Drive.phys: its class, the front wheels, the blocks, pushing the cars and people it touches); further away the same
    // pedals give its speed and it goes along the way kinematically (front axle on the way, the rear one trailing)
    const car = L.yaw == null && Kin.geo(c).st, W = car && Pilot.navi(l);
    if (car && c.plw !== l) { c.plw = l; if (c.phy) L.s = c.ps = clamp(Pilot.proj(W, c.x, c.z, Math.min(L.s, l.L), 20, 60), 0, l.L); }   // a new way under a driven car (a detour, a stop): from the point nearest to it
    if (c.bk > 0 && !(c.phy && car)) c.bk = 0;
    const ns = car ? Pilot.drive(c, W, L.s, c.bk > 0 ? -6 : V, dt, PILOT_GO) : null;
    if (ns != null && c.bk > 0) { c.bk -= dt; L.s = clamp(ns, 0, l.L); c.pgS = null; siren(1); return; }   // backing out of a corner it ran into
    if (ns != null) {
      L.s = clamp(ns, 0, l.L); c.dist += Math.abs(c.v) * dt; const rest = l.L - L.s, mv = !(rest < 1.2 && Math.abs(c.v) < .5);
      // it wants to go but gets nowhere (a wall, a corner the way cuts, a car it cannot push away): a way round after a while; none, and
      // the end is near: it is there
      if (V > 2) {
        if (c.pgS == null || Math.abs(L.s - c.pgS) >= 1.5) { c.pgS = L.s; c.stT = 0; }
        else if ((c.stT += dt) > 3) {
          // as a driver does: a way round, a manoeuvre forward and back (wriggle), a new way from here, back up a little and try at another angle…
          c.pgS = null; const n = c.stN = (c.stN || 0) + 1, e = l.pts[l.pts.length - 1];
          if (rest < 80 && n > 1) this.stopHere(c, L);
          else if (n % 4 === 1) { if (!this.detour(c, L)) c.bk = 1.6; }
          else if (n % 4 === 2) { const q = Pilot.goal(c, W, L.s); if (q) { c.mj = Pilot.job(c, q[0], q[1], q[2], { R: 30 }); c.mL = l; } else c.bk = 1.6; }
          else if (n % 4 === 3) this.road(c, L.k, e[0], e[1], L.V, 0, 0, 1);
          else c.bk = 1.6;
        }
      } else { c.pgS = null; if (Math.abs(c.v) > 5) c.stN = 0; }
      siren(mv); if (!mv && !L.done) { L.s = l.L; L.done = 1; this.arrived(c, L.k); }
      return;
    }
    if (dt) Pilot.speed(c, V, dt, PILOT_GO); else c.v = V; v = Math.max(0, c.v); if (V <= 0 && v < 1) v = c.v = 0;   // far from the player (or a car that cannot steer): the same pedals give its speed
    L.s = Math.min(l.L, L.s + v * dt);
    const a = Navi.at(l, L.s), x = a.x, z = a.z, mv = L.s < l.L - .01 && l.L > 0;
    c.v = mv ? v : 0; c.dist += c.v * dt;
    if (car) Kin.follow(c, l, L.s, mv ? dt : 0); else { if (mv && v > .2 || !dt) c.yaw = L.yaw != null ? L.yaw : dt ? _turn(c.yaw, a.yaw, dt * 5) : a.yaw; c.x = x; c.z = z; }
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.len * .35, e = dt ? Math.min(1, dt * 10) : 1;
    { const gf = Ground.road(c.x + fx * hl, c.z + fz * hl, c.y), gr = Ground.road(c.x - fx * hl, c.z - fz * hl, c.y); c.y += ((gf + gr) / 2 - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (c.tilt || 0)) * e; }
    siren(mv);
    Town.place(c, dt);
    if (!mv && !L.done) { L.done = 1; this.arrived(c, L.k); }
  },
  // how hard the driver brakes for what is ahead: as the drivers of the traffic do (Pilot.life), with the brakes of the class
  brk(c) { return Vcls.get(c).brk * .55; },
  // the siren of a vehicle on the move, every 1.3 s within 500 cells of the player (not on the way back)
  siren(c, L, dt, p) { return mv => { if (mv && L.k !== 'leave' && (c.sirT = (c.sirT || 0) - dt) <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 500) { c.sirT = 1.3; Sfx.play('siren', c); } }; },
  // a police boat on its way: the physics of every hull (Hull.phys, 77_hull.js) and the helm of every vessel (Helm.follow) on a reference
  // that runs along its way at the speed it wants: no faster than it slows down for a sharp turn and stops at the end of the way (astern).
  // Stuck against something it backs off and tries again. Far from the player it lies on its way (Helm.keep), as the ferry does
  helm(c, L, dt, p) {
    const l = L.l, W = Pilot.navi(l), siren = this.siren(c, L, dt, p);
    c.inst = Math.floor(Anim.t * 4 + c.seed % 2) % 2 ? c.instB : c.instA;
    if (!c.H) c.H = Hull.make(Object.assign({ len: c.len, wid: c.wid, draft: .45, fb: 0 }, c.veh.hull));
    const H = c.H, left = l.L - L.s, brk = H.Ab * .5, q0 = W.at(L.s + Math.max(10, Math.abs(c.v || 0) * .6)), e = _wrap(Math.atan2(q0[0] - c.x, q0[1] - c.z) - c.yaw);
    const vt = Math.min(L.V, Math.sqrt(2 * brk * Math.max(0, left - 1)) + (left > 1 ? 2 : 0), Math.max(8, L.V * (1 - Math.abs(e) / 1.6)));
    const q = W.at(L.s), R = this._ref || (this._ref = {}); Object.assign(R, { x: q[0], z: q[1], yaw: q[2], vx: Math.sin(q[2]) * vt, vz: Math.cos(q[2]) * vt, r: 0, ax: 0, az: 0 });
    if (dt > 0 && Hull.near(c, p)) {
      const I = c.bk > 0 ? { thr: -1, rud: 0, tw: 0, side: 0 } : Helm.follow(c, R, null); if (c.bk > 0) c.bk -= dt;   // (backing off what it ran into)
      const s0 = L.s; Hull.phys(c, I, dt, null);
      L.s = clamp(Pilot.proj(W, c.x, c.z, L.s, 6, 6 + Math.abs(c.v) * dt), 0, l.L);
      if (vt > 2 && !(c.bk > 0)) { if (c.pgS == null || Math.abs(L.s - c.pgS) >= 1.5) { c.pgS = L.s; c.stT = 0; } else if ((c.stT = (c.stT || 0) + dt) > 2.5) { c.pgS = null; c.bk = 1.2; } }
      else if (L.s !== s0) c.pgS = null;
    } else {   // far: along its way at the speed it can make
      c.v = dt > 0 ? (c.v || 0) + clamp(vt - (c.v || 0), -brk * dt, H.A * .5 * dt) : vt; L.s = clamp(L.s + Math.max(0, c.v) * dt, 0, l.L);
      const a = W.at(L.s); Object.assign(R, { x: a[0], z: a[1], yaw: a[2], vx: Math.sin(a[2]) * c.v, vz: Math.cos(a[2]) * c.v }); Helm.keep(c, R);
    }
    Hull.float(c, dt); Town.place(c, dt);
    const rest = l.L - L.s, mv = !(rest < Math.max(3, c.len * .3) && Math.abs(c.v) < 2);
    siren(mv); if (!mv && !L.done) { L.done = 1; c.v = 0; this.arrived(c, L.k); }
  },
  // how far along its line the car can go before its body would be in a wall (more than a step above the road) or on top of another vehicle
  // (a car driven through the physics feels the walls itself: it slides along them, Drive.phys; then only the vehicles and people count)
  // or a person (Drive.buried, Drive.free); 1e9: free as far as it can see (its stopping distance and a little more). Only where the land is
  // loaded; whatever the car is already in at its pose does not count (like Drive.free: nothing gets stuck for good)
  ahead(c, l, s, v) {
    const D = Math.min(l.L - s, v * v / (2 * this.brk(c)) + c.len / 2 + 6), y0 = c.y, t0 = c.tilt, wall = !c.phy && !(Town.loaded(c.x, c.z) && Drive.buried(c, c.x, c.z, c.yaw, 1)); c.tilt = 0;   // (already in something: that does not count, it drives out)
    const p = Walk.p, me = !Walk.ride && Math.abs(p.y - y0) < 8; let out = 1e9;
    for (let k = 2; k <= D; k = k < 8 ? k + 3 : k * 1.5) {
      const a = Navi.at(l, s + k); if (!Town.loaded(a.x, a.z)) break;
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), hl = c.len * .35, gf = Ground.road(a.x + fx * hl, a.z + fz * hl, y0), gr = Ground.road(a.x - fx * hl, a.z - fz * hl, y0);   // the pose there: on the ground and tilted with it, as it will drive
      c.y = (gf + gr) / 2; c.tilt = clamp(Math.atan2(gr - gf, hl * 2), -.45, .45);
      if (wall && Drive.buried(c, a.x, a.z, a.yaw, 1)) { out = k; c.bo = null; break; }
      if (!Drive.free(c, a.x, a.z, a.yaw)) { out = k; c.bo = Drive.who || Town.cars.reduce((b, q) => q !== c && (!b || Math.hypot(q.x - a.x, q.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z)) ? q : b, null); break; }
      if (me && Drive.inside(c, a.x, a.z, a.yaw, p.x, p.z, 1.5) && !Drive.inside(c, c.x, c.z, c.yaw, p.x, p.z, 1.5)) { out = k; c.bo = p; break; }   // the player on foot: never run over
    }
    c.y = y0; c.tilt = t0; return out;
  },
  // stuck in front of something for a while: off the line round it (Navi.off, around houses, trees, deep water and the car or person that
  // stands in the way, c.bo) to a point of the line behind it, and the rest of the line from there. false: no way round now (it waits and tries again)
  detour(c, L) {
    c.blkT = 0; const l = L.l, P = l.pts, q = Navi.at(l, Math.min(l.L, L.s + 70 + c.len)), o = c.bo, R = Navi.off(Walk.w, [c.x, c.z], [q.x, q.z], 0, o ? [[o.x, o.z, (o.len || 2) / 2 + c.wid / 2 + 3]] : null, Vcls.lim(c));
    if (!R || Math.hypot(R[R.length - 1][0] - q.x, R[R.length - 1][1] - q.z) > 4) return false;
    c.gen = (c.gen || 0) + 1; c.lg = Object.assign({}, L, { l: Navi.line([...R, ...P.slice(q.i + 1)]), s: 0, done: 0 }); return true;
  },
  // out of a corner as every driver gets out of one: a manoeuvre to the next free place on the way (Pilot.goal), worked out a few milliseconds a
  // frame while the car stands (Pilot.job), then driven (Pilot.man). Given up or not found: the next thing a stuck driver tries (drive)
  wriggle(c, L, dt, p) {
    c.inst = Math.floor(Anim.t * 4 + c.seed % 2) % 2 ? c.instB : c.instA; this.siren(c, L, dt, p)(1);
    if (c.mj) { const M = c.mj.step(PILOT_MS); if (M === undefined) { Pilot.speed(c, 0, dt, PILOT_GO); return Town.place(c, dt); } c.mj = null; c.mm = M; }
    if (c.mm && !Pilot.man(c, c.mm, dt)) return;
    c.mm = null; c.pgS = null; c.blkT = 0; Kin.sync(c, false); L.s = c.ps = clamp(Pilot.proj(Pilot.navi(L.l), c.x, c.z, L.s, 4, 120), 0, L.l.L);
  },
  // the way ends where the car stands (something stands at its very end): with the front axle where it is (Kin.follow puts it at s + af)
  stopHere(c, L) {
    const k = !c.phy && c.kt, g = !c.boat && Kin.geo(c), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ex = k && g && g.st ? k.fx - fx * g.af : c.x, ez = k && g && g.st ? k.fz - fz * g.af : c.z;
    L.l = Navi.line([[ex - fx * .1, ez - fz * .1], [ex, ez]]); L.s = L.l.L;
  },
  arrived(c, k) {
    if (k === 'come' || k === 'chase') { if (c.boat) return; if (this.st !== 1) { if (k === 'come') c.lgT = 1; else this.gone(c); } else if (this.m !== 'drive') this.out(c); }   // after a driver the crew stays in
    else if (k === 'fetch') this.board();
    else if (k === 'go') this.fadeTo(() => this.jail());
    else if (k === 'home') this.free();
    else if (k === 'leave') this.drop(c);
  },
  // a car whose work is done drives back towards its station along the roads (and is dropped once it is far from the player)
  gone(c) {
    const S = this.sta, p = Walk.p; c.wait = null; c.lgT = 0;
    if (c.boat) { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1; this.leg(c, 'leave', c.x + dx / d * 400, c.z + dz / d * 400, LAW.bV, 1); if (!c.lg || c.lg.k !== 'leave') this.drop(c); return; }
    if (S && Math.hypot(S.x - c.x, S.z - c.z) > 80) return this.road(c, 'leave', S.x, S.z, LAW.come);
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1; this.road(c, 'leave', c.x + dx / d * LAW.far, c.z + dz / d * LAW.far, LAW.come);
  },
  drop(c) { const i = Town.cars.indexOf(c); if (i >= 0 && (!Walk.ride || Walk.ride.car !== c)) Town.cars.splice(i, 1); const j = this.cars.indexOf(c); if (j >= 0) this.cars.splice(j, 1); this.cops = this.cops.filter(o => o.cop !== c); },
  // the officers get out at the doors and start to hunt
  // (the one way out of a vehicle, Drive.board / through: each by the door of the seat they had, and that door opens)
  out(c) {
    const u = c.units[0];
    for (const o of u.crew.slice()) {
      if (!o.cop) continue; const [x, z] = Drive.beside(u, o.seat, 1.4), q = [o.x, o.y, o.z], n = o.seat;
      Town.vacate(u, o); u.crew.splice(u.crew.indexOf(o), 1); o.inst.legs = 0; o.inst.arms = 0; o.yaw = c.yaw; o.nv = null; o.gait = 0; o.jy = 0; o.cl = null; o.blk = 0;
      o.brd = Drive.board(u, n, 'out', [x, Spawn.life(null, x, z, { y: c.y, way: 1 }), z], q); Drive.through(o.brd, 0, o);   // (out onto the way their car stands on: 71_spawn.js)
      this.cops.push(o);
    }
    Sfx.play('door', c);
  },
  // ---- the hunt ----
  // one step of an officer towards (tx, tz) around whatever stands in the way; a wall stops them (they never climb)
  chase(c, tx, tz, dt, sp) {
    const ox = c.x, oz = c.z, dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, sp * dt), ld = Town.loaded(c.x, c.z) && Town.loaded(tx, tz);
    let r = 1;
    const pf = c.swat ? LAW_SW : LAW_COP;
    if (ld) r = Nav.go(c, tx, tz, k, pf); else { c.x += dx / d * k; c.z += dz / d * k; c.nx = dx / d; c.nz = dz / d; }   // (not loaded in detail: straight)
    if (r < 0) c.blk += dt; else if (r > 0) c.blk = 0;   // walled in: waits and searches again (never through the wall)
    if (r > 0 && ld) {
      const f = Nav.feet(Math.floor(c.x), Math.floor(c.z), Math.floor(c.y + .01), pf, 1);
      if (f > c.y + 2.5) { c.x = ox; c.z = oz; r = -1; c.blk += dt; }   // a wall: not up it
      else if (f >= 0) Nav.lift(c, f, dt);
      else { const g = Ground.at(c.x, c.z, c.y); if (g != null) Nav.lift(c, g, dt); }
    } else if (!ld) c.y = Ground.road(c.x, c.z, c.y);
    if (c.nx != null) c.yaw = _turn(c.yaw, Math.atan2(c.nx, c.nz), dt * 9);
    c.inst.arms = 0; c.gait += ((r > 0 ? 1.2 : 0) - c.gait) * Math.min(1, dt * 9);
    return r;
  },
  hunt(dt, p) {
    const m = this.where(p); if (m !== this.m) { this.m = m; if (LAW.every - this.next > 20 && this.next > 6) this.next = 6; }   // somewhere else: the next wave of the kind that gets there comes sooner
    let near = 1e9, stuck = 0;
    for (const c of this.cops) {
      if (c.brd) { if (Drive.through(c.brd, dt, c)) c.brd = null; continue; }   // still getting out by the door
      if (c.back) continue;
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d < near && !Under.blind(c)) near = d;   // the ground between them hides the player (35_under.js)
      const v = Walk.ride, ug = Under.aim(c, p); if (ug === null) continue;   // under the ground: down the shaft the player took, along the tunnels (or busy on the rungs)
      const tx = ug ? ug[0] : v ? v.x : p.x, tz = ug ? ug[1] : v ? v.z : p.z;
      if (m === 'drive' && d > 40 && c.cop && !c.cop.hid && this.cars.indexOf(c.cop) >= 0) { c.back = 1; continue; }   // the player drives off: back to the car, after them
      if (d < LAW.catch + (v ? v.len / 2 : 0) && Math.abs(p.y - c.y) < 4 && !(v && Math.abs(v.car.v) > 3)) { if ((c.grab = (c.grab || 0) + dt) >= LAW.grab) return this.arrest(c); if (c.grab === dt) { Sfx.play('click', p); toast(tr('📢 «Стоять! Полиция!»', '📢 “Stop! Police!”'), 1500); } }
      else c.grab = 0;
      const sp = c.swat ? LAW.srun : LAW.run;
      if (d > 300) { c.x += dx / d * sp * dt; c.z += dz / d * sp * dt; c.y = Ground.road(c.x, c.z, c.y); continue; }   // far away: only on the map of the radio
      const r = this.chase(c, tx, tz, dt, sp); if (r < 0 && d < 30) stuck = 1;
    }
    if (this.pursue(dt, p, m)) return;
    if (!Under.blind()) for (const c of this.cars) if (!c.hid && !(c.lg && c.lg.k === 'leave')) near = Math.min(near, Math.hypot(p.x - c.x, p.z - c.z) * LAW.see / LAW.see2);   // a car, a boat or a helicopter sees further (never under the ground)
    if (!Under.blind()) for (const h of this.H ? [this.H, ...this.air] : this.air) if (h.k !== 'leave') near = Math.min(near, Math.hypot(p.x - h.x, p.z - h.z) * LAW.see / LAW.see2);
    // hiding starts only once the hunt has got there (an officer out, a car at the end of its way to the call or after the player, a
    // helicopter over them): a car still on its way has not looked for anybody yet, so it is not given up on the way (law.test cases 3, 5)
    const there = this.cops.some(o => !o.back) || this.cars.some(c => !c.hid && c.lg && (c.lg.k === 'chase' || c.lg.k === 'come') && c.lg.done) || [this.H, ...this.air].some(h => h && (h.k === 'orbit' || h.k === 'rope'));
    this.lost = near < LAW.see || !there ? 0 : this.lost + dt;
    if (stuck && (this.megaT -= dt) <= 0) { this.megaT = 14; toast(tr('📢 «Спускайтесь! Вы окружены!»', '📢 “Come down! You are surrounded!”'), 2400); }
    // every minute a wave from the station, one car more than the last (up to LAW.wave), while fewer than LAW.max are out; after the tenth car the helicopter too
    // what comes is what gets to the player: helicopters to a player in the air, boats to one on the water, cars to the rest
    if (this.lost < LAW.hide && (this.next -= dt) <= 0) {   // (nobody is sent after a player in hiding)
      this.next = LAW.every; this.waves = (this.waves || 0) + 1; let k = Math.min(this.waves, LAW.wave);
      if (m === 'air') for (; k > 0 && this.air.filter(h => h.k !== 'leave').length < LAW.hmax; k--) this.chopper();
      else if (m === 'water') for (; k > 0 && this.cars.filter(c => c.boat).length < LAW.bmax; k--) { if (!this.boat()) break; }
      if (m !== 'air') for (; k > 0 && this.cars.filter(c => !c.boat).length < LAW.max; k--) this.send();
      if (this.sent >= LAW.cars && !this.H) this.heli();
    }
    if (this.lost > LAW.hide) this.forget(dt); else this.fg = 0;
  },
  // in hiding: every LAW.forget seconds one of the hunt gives up — an officer on foot (back to the car, which leaves once its crew is in),
  // else a car, a boat or a helicopter that has nobody out; when nobody is left the search is called off
  forget(dt) {
    if ((this.fg = (this.fg || 0) + dt) < LAW.forget) return; this.fg = 0;
    const o = this.cops.find(o => !o.back && !o.swat) || this.cops.find(o => !o.back), c = this.cars.find(c => !(c.lg && c.lg.k === 'leave') && c.wait == null && !this.cops.some(q => q.cop === c && !q.back)), h = this.air.find(h => h.k !== 'leave'), H = this.H;
    if (o) { o.back = 1; if (o.cop && o.cop.wait == null) o.cop.wait = 0; }
    else if (c) this.gone(c);
    else if (h) this.away(h);
    else if (H && H.k !== 'leave' && H.k !== 'pick') { if (H.k === 'in') this.away(H); else { H.k = 'pick'; H.t = 0; H.to = null; for (const q of H.sw) q.up = 1; } }
    const n = this.hunters(); if (!n) return this.giveUp();
    toast(tr('🤫 Один из полиции бросил поиски, ещё ищут: {0}', '🤫 One of the police gave up the search, still looking: {0}', n), 2800);
  },
  // how many are still hunting: officers on foot, and the cars, boats and helicopters with nobody of theirs out
  hunters() {
    let n = 0; for (const o of this.cops) if (!o.back) n++;
    for (const c of this.cars) if (!(c.lg && c.lg.k === 'leave') && c.wait == null && !this.cops.some(q => q.cop === c && !q.back)) n++;
    for (const h of this.air) if (h.k !== 'leave') n++;
    if (this.H && this.H.k !== 'leave' && this.H.k !== 'pick' && !this.cops.some(q => q.swat && !q.back)) n++;
    return n;
  },
  // where the player is, for the chase: 'air' (riding something high over the ground or the water), 'water' (swimming, or in a boat, where
  // a police boat floats), 'drive' (at the wheel of something that moves) or 'foot'
  where(p) {
    const v = Walk.ride, h = Walk.w.T.at(p.x, p.z), wl = WL;
    if (v && p.y - Math.max(h, wl) > 14) return 'air';
    if ((Walk.wet || v && Veh.body(v.car) === 'hull') && wl - h > NAVI_KEEL + 1) return 'water';
    return v && Math.abs(v.car.v) > 4 ? 'drive' : 'foot';
  },
  // the manned vehicles follow the player: a car along the roads while far (a new way every 3 s), straight across the last LAW.off cells
  // (Navi.off, every 0.6 s) and stops behind them; its crew gets out when the player is on foot. A boat over the water, and next to a slow
  // player for LAW.grab seconds it takes them on board (true: caught)
  pursue(dt, p, m) {
    const v = Walk.ride, pv = v ? Math.abs(v.car.v) : 0, ug = Under.spotted(), tx = ug ? ug[0] : v ? v.x : p.x, tz = ug ? ug[1] : v ? v.z : p.z;   // under the ground: where the player went in
    for (const c of this.cars) {
      const L = c.lg; if (c.hid || !L || !L.l || L.k !== 'come' && L.k !== 'chase' || c.wait != null || this.cops.some(o => o.cop === c)) continue;
      const d = Math.hypot(tx - c.x, tz - c.z);
      if (c.boat) {
        if (m === 'water' && d < c.len / 2 + 5 && Math.abs(p.y - c.y) < 12 && pv < 12) { if ((c.grab = (c.grab || 0) + dt) >= LAW.grab) { this.netted(c); return true; } if (c.grab === dt) { Sfx.play('click', p); toast(tr('📢 «Стоять! Полиция!»', '📢 “Stop! Police!”'), 1500); } }
        else c.grab = 0;
      }
      if ((c.reT = (c.reT || 0) - dt) > 0) continue;
      const P = L.l.pts, end = P[P.length - 1], far = Math.hypot(end[0] - tx, end[1] - tz), V = Math.max(L.k === 'come' ? L.V : 0, clamp(pv * 1.2 + 14, LAW.come, LAW.cV));
      if (!L.done && far < 30 + .3 * (L.l.L - L.s)) { c.reT = .5; continue; }   // still on a way that ends near them
      if (c.boat) { c.reT = .7; if (m === 'water' && d < 600) { const k = Math.max(0, d - c.len / 2 - 3) / (d || 1); this.leg(c, 'chase', c.x + (tx - c.x) * k, c.z + (tz - c.z) * k, Math.max(LAW.bV, pv * 1.3 + 10), 1); } continue; }
      if (m === 'water' || m === 'air') { c.reT = 2; continue; }   // the cars stay on the shore or under the player
      if (m === 'foot' && L.done) { if (d < 60) this.out(c); c.reT = 1; continue; }
      if (d > LAW.off) { c.reT = 3; this.road(c, 'chase', tx, tz, V, 0, 0, 1); }
      else { c.reT = .6; const k = Math.max(0, d - (v ? v.len / 2 : 0) - c.len / 2 - 3) / (d || 1); this.leg(c, 'chase', c.x + (tx - c.x) * k, c.z + (tz - c.z) * k, V); }
    }
    return false;
  },
  // ---- the helicopter: after ten patrol cars a SWAT team comes by air ----
  heli() {
    const H = this.copter('in'); if (!H) return; this.H = H;
    toast(tr('🚁 Десять машин не справились: летит вертолёт со спецназом', '🚁 Ten patrol cars were not enough: a helicopter with a SWAT team is on its way'), 4200); Sfx.play('siren', Walk.p);
  },
  // the helicopter's own measures in cells, from its model (one pipeline with Town.make: rad, ht), so a model at its real size (meta.real)
  // carries its doors and cabin along: the doors 0.147 of the width off the middle, the seat 0.11, the door sills at 0.64 of the height, the cabin floor at 0.143
  dim(it) {
    const M = it.model, s = M.size, vs = M.vs || .25, W = s[0] * vs, D = s[2] * vs, Ht = s[1] * vs;
    return M._law || (M._law = { rad: Math.max(W, D) / 2, ht: Ht, door: W * .147, seat: W * .11, fo: D * .033, bo: -D * .056, sf: D * .011, sill: Ht * .64, fl: Ht * .143 });
  },
  // a police helicopter over the station (or far away when there is none), in state k
  copter(k) {
    const p = Walk.p, it = Town.it('heli_police'); if (!it) return null;
    const S = this.sta, a = S ? Math.atan2(S.x - p.x, S.z - p.z) : this.R() * TAU, x = S ? S.x : p.x + Math.sin(a) * LAW.far, z = S ? S.z : p.z + Math.cos(a) * LAW.far;
    const A = makeInst(it, 0, 0, 0, 0), sl = A.slots.map(s => s.slice()); sl[5][0] = '#101a3a'; sl[6][0] = '#ff2a2a';
    const G = this.dim(it), M = it.model.size, fl = Math.round((G.fl + EYE) * 4);
    const veh = it.veh || { pax: 1, hip: fl, seats: [[0, Math.round(M[2] * .65)], [Math.round(G.seat * 4), Math.round(M[2] / 2 + G.sf * 4)]] };
    const H = Rotor.init({ it, id: 'heli_police', kind: 'heli_police', mode: 'swat', inst: A, instA: A, instB: makeInst(it, 0, 0, 0, 0, sl), x, z, y: Ground.road(x, z) + LAW.hUp, yaw: a + Math.PI, rad: this.dim(it).rad, ht: this.dim(it).ht, len: M[2] / 4, wid: M[0] / 4, ph: 0, gait: 0, tilt: 0, bank: 0, bp: 40, k, t: 0, v: 0, sw: [], n: 0, lx: p.x, lz: p.z, occ: [], sto: [], crew: [], veh });
    H.units = [H]; H.car = H;
    return H;
  },
  // one more helicopter after a player in the air (nobody on board but the pilots): it follows them, and circles them once they are down
  chopper() {
    const h = this.copter('chase'); if (!h) return; this.air.push(h); this.sent++;
    toast(tr('🚁 За вами поднялся полицейский вертолёт', '🚁 A police helicopter is after you'), 3200); Sfx.play('siren', Walk.p);
  },
  // behind a player in the air, off to a side and a little above them, each helicopter in a place of its own (right, left, further out…)
  follow(h, i, p, dt) {
    const v = Walk.ride, Y = v ? v.yaw : p.yaw, fx = Math.sin(Y), fz = Math.cos(Y), sd = (i % 2 ? -1 : 1) * (28 + (i >> 1) * 24);
    this.fly(h, p.x - fx * 35 + fz * sd, p.y + 8 + i * 4, p.z - fz * 35 - fx * sd, LAW.hC, dt, 3);
    const k = Math.min(1, dt * 2); h.lx += (p.x - h.lx) * k; h.lz += (p.z - h.lz) * k;
  },
  // the helicopters of the chase: after the player in the air, round them on the ground, home when it is over
  airTick(dt, p) {
    for (let i = this.air.length - 1; i >= 0; i--) {
      const h = this.air[i]; h.t += dt; h.inst = Math.floor(Anim.t * 3 + i * .5) % 2 ? h.instB : h.instA;
      if ((h.snd = (h.snd || 0) - dt) <= 0 && Math.hypot(h.x - p.x, h.z - p.z) < 900) { h.snd = .8 + i * .13; Sfx.play('rotor', h); }
      if (h.k !== 'leave' && this.st !== 1) this.away(h);
      if (h.k === 'leave') { if (this.fly(h, h.to[0], Ground.road(h.to[0], h.to[1]) + LAW.hUp * 1.5, h.to[1], LAW.hV, dt) < 30 || Math.hypot(h.x - p.x, h.z - p.z) > LAW.far + 250) this.air.splice(i, 1); continue; }
      if (this.m === 'air') { h.k = 'chase'; this.follow(h, i, p, dt); continue; }
      if (h.k !== 'orbit') { h.k = 'orbit'; h.a = Math.atan2(h.x - p.x, h.z - p.z); }
      const R = LAW.hR + 25 + i * 18; h.a += LAW.hW * dt * (i % 2 ? -1 : 1); this.fly(h, p.x + Math.sin(h.a) * R, Ground.road(p.x, p.z) + LAW.hUp + i * 12, p.z + Math.cos(h.a) * R, LAW.hV * .6, dt);
      const k = Math.min(1, dt * 1.2); h.lx += (p.x + Math.sin(h.t * .8 + i) * 6 - h.lx) * k; h.lz += (p.z + Math.cos(h.t * .6 + i) * 6 - h.lz) * k;
    }
  },
  // flies towards (tx, ty, tz) at up to V cells a second: the pilot works the controls (Rotor.aim) and the one physics of a helicopter
  // moves it (Rotor.step, 78_rotor.js), so it leans into the way, slows down on the approach and never goes through anything. It keeps
  // 30 cells over the ground (o.land: down to ty, sinking at most o.dn cells/s); vk: climbs vk times faster (after a player in the air).
  // Returns the distance
  fly(H, tx, ty, tz, V, dt, vk, o) {
    if (!(o && o.land)) ty = Math.max(ty, Ground.road(H.x, H.z) + 30, Ground.road(tx, tz) + 30);
    const d = Rotor.aim(H, tx, ty, tz, V, dt, { vy: LAW.hVy * (vk || 1), dn: o && o.dn || LAW.hVy, land: o && o.land });
    if (dt) Rotor.step(H, dt);
    return d;
  },
  away(H) { const p = Walk.p, a = Math.atan2(H.x - p.x, H.z - p.z); H.k = 'leave'; H.to = [p.x + Math.sin(a) * (LAW.far + 300), p.z + Math.cos(a) * (LAW.far + 300)]; },
  heliTick(dt, p) {
    const H = this.H; if (!H) return; H.t += dt;
    H.inst = Math.floor(Anim.t * 3) % 2 ? H.instB : H.instA;
    if ((H.snd = (H.snd || 0) - dt) <= 0 && Math.hypot(H.x - p.x, H.z - p.z) < 900) { H.snd = .8; Sfx.play('rotor', H); }
    const gp = Ground.road(p.x, p.z);
    if (H.k === 'in') {   // to a clearing near the player, then down to the height of the ropes (after them while they are in the air)
      if (this.m === 'air' && this.st === 1) return this.follow(H, this.air.length, p, dt);
      if (!H.to || Math.hypot(H.to[0] - p.x, H.to[1] - p.z) > 60) { const a = this.R() * TAU; H.to = [p.x + Math.sin(a) * 26, p.z + Math.cos(a) * 26]; }
      const g = Ground.road(H.to[0], H.to[1]), far = Math.hypot(H.to[0] - H.x, H.to[1] - H.z) > 50;
      if (this.fly(H, H.to[0], far ? Math.max(g, gp) + LAW.hUp : g + LAW.hRope, H.to[1], LAW.hV, dt) < 3 && H.v < 3) { H.k = 'rope'; H.t = 0; H.gy = g; Sfx.play('door', H); }
    } else if (H.k === 'rope') {   // the team goes down the ropes from both doors, two by two
      this.fly(H, H.to[0], H.gy + LAW.hRope, H.to[1], 0, dt);   // (it hovers over the spot: the pilot holds it there)
      if (H.n < LAW.swat && H.t > .6 + H.n * .8) this.swat(H, H.n++);
      for (let i = H.sw.length - 1; i >= 0; i--) {
        const o = H.sw[i]; o.x = H.x + o.rx; o.z = H.z + o.rz; const g = Ground.road(o.x, o.z, o.y); o.y -= LAW.rope * dt; o.gait = 0;
        if (o.y <= g) { o.y = g; o.inst.arms = 0; o.inst.legs = 0; H.sw.splice(i, 1); this.cops.push(o); Sfx.play('step', o); }
      }
      if (H.n >= LAW.swat && !H.sw.length) { H.k = 'orbit'; H.a = Math.atan2(H.x - p.x, H.z - p.z); toast(tr('🚁 Спецназ на земле!', '🚁 SWAT on the ground!'), 2400); }
    } else if (H.k === 'orbit') {   // circles the player; by night its searchlight follows them
      H.a += LAW.hW * dt; this.fly(H, p.x + Math.sin(H.a) * LAW.hR, gp + LAW.hUp, p.z + Math.cos(H.a) * LAW.hR, LAW.hV * .5, dt);
      const k = Math.min(1, dt * 1.2); H.lx += (p.x + Math.sin(H.t * .9) * 5 - H.lx) * k; H.lz += (p.z + Math.cos(H.t * .7) * 5 - H.lz) * k;
    } else if (H.k === 'pick') {   // hovers over the team and takes them up the ropes
      if (!H.to) { let x = 0, z = 0, n = 0; for (const o of this.cops) if (o.swat) { x += o.x; z += o.z; n++; } H.to = n ? [x / n, z / n] : [H.x, H.z]; }
      const g = Ground.road(H.to[0], H.to[1]); this.fly(H, H.to[0], g + LAW.hRope, H.to[1], LAW.hV * .6, dt);
      for (let i = H.sw.length - 1; i >= 0; i--) { const o = H.sw[i]; o.up = 1; o.x = H.x + o.rx; o.z = H.z + o.rz; o.inst.arms = 5; o.y += LAW.rope * dt; if (o.y > H.y + 1) H.sw.splice(i, 1); }
      if (H === this.lift) this.liftUp(H, p, dt);
      if (!H.sw.length && (!this.cops.some(o => o.swat) || H.t > 40) && (H !== this.lift || this.inH)) { this.cops = this.cops.filter(o => !o.swat); if (H === this.lift) this.toStation(H); else this.away(H); }
    } else if (H.k === 'go' || H.k === 'land') {   // with the player seated aboard via Drive.enter / Drive.hold
      if (Walk.ride === H) Drive.hold(H, p);
      const S = this.sta, T = H.pad || H.k === 'land' && (H.pad = this.pad(S, H)) || (S ? [S.x, S.z] : this.gate()), g = Ground.road(T[0], T[1]);
      if (H.k === 'go') { if (this.fly(H, T[0], Math.max(g, Ground.road(H.x, H.z)) + LAW.hUp * 1.2, T[1], LAW.hV, dt) < 40) { H.k = 'land'; H.t = 0; } }
      else if (!H.pad) this.fly(H, T[0], g + LAW.hUp, T[1], LAW.hV * .3, dt);   // (still looking round for a place: it waits over the station)
      else {
        const d = Math.hypot(T[0] - H.x, T[1] - H.z);
        if (d >= 3 && !(H.gnd && H.y <= g + 3)) this.fly(H, T[0], g + 30, T[1], LAW.hV * .3, dt);
        else this.fly(H, T[0], g, T[1], 0, dt, 0, { land: 1, dn: LAW.hVy * .5 });   // below the 30 cells it keeps over the ground: only right over the pad, sinking slower near it
        // held up on something over the ground (a crown that grew, a crane): that is no landing. It goes up and round to another place
        if (H.gnd && H.y > g + 3 && !H.roof) { if (H.t < 3) return; if ((H.no = H.no || []).length < 4) { H.no.push(T); H.pad = null; H.pr = 0; H.t = 0; return; } }
        // (wedged between blocks, no way up or down: nobody waits on board for good. It was held 1700 s under the eaves of a roof)
        if ((H.gnd || H.y <= g + .05 || H.blk > PAD_HELD) && !this.fade) { Sfx.play('door', H); this.fadeTo(() => this.landed(H)); }
      }
    } else if (H.k === 'leave') {
      if (this.fly(H, H.to[0], Ground.road(H.to[0], H.to[1]) + LAW.hUp * 1.5, H.to[1], LAW.hV, dt) < 30 || Math.hypot(H.x - p.x, H.z - p.z) > LAW.far + 250) { this.H = null; this.cops = this.cops.filter(o => !o.swat); }
    }
  },
  // the n-th SWAT officer at the door of their side, on the rope
  swat(H, n) {
    const R = this.R, o = Life.person(R, 'a', R.chance(.75) ? 'm' : 'f', R.pick(TOWN_COL.skin), 0, 0); if (!o) return;
    o.inst.slots[2][0] = LAW_SWAT[0]; o.inst.slots[3][0] = LAW_SWAT[1]; instColors(o.inst); o.name = R.pick(TOWN_NAMES[o.sex]);
    const G = this.dim(H.it), sd = n % 2 ? 1 : -1, fo = n < 2 ? G.fo : G.bo, cs = Math.cos(H.yaw), sn = Math.sin(H.yaw);   // right of the nose: (cos, −sin); ahead: (sin, cos)
    o.rx = cs * sd * G.door + sn * fo; o.rz = -sn * sd * G.door + cs * fo; o.x = H.x + o.rx; o.z = H.z + o.rz; o.y = H.y + G.fl; o.yaw = H.yaw + sd * Math.PI / 2;
    o.swat = 1; o.cop = null; o.blk = 0; o.cl = null; o.jy = 0; o.gait = 0; o.ph = R() * 9; o.inst.arms = 5; o.inst.legs = 0; H.sw.push(o);
  },
  // a SWAT officer after the hunt: to the point under the helicopter, then up the rope
  swatBack(o, i, dt) {
    const H = this.H; if (!H) { this.cops.splice(i, 1); return; }
    if (H.k !== 'pick' || !H.to) return;
    const tx = H.x + (o.rx || 0), tz = H.z + (o.rz || 0);
    if (Math.hypot(tx - o.x, tz - o.z) < 1.5 || H.t > 30) { this.cops.splice(i, 1); o.back = 0; H.sw.push(o); return; }
    this.chase(o, tx, tz, dt, LAW.srun * .7);
  },
  // ---- taken by the helicopter (Anton): no car and no jump, the player goes up the rope, flies along and lands at the station ----
  // the place of the player on board: at the right door, on the cabin floor
  seatH(H) { const G = this.dim(H.it), cs = Math.cos(H.yaw), sn = Math.sin(H.yaw); return [H.x + cs * G.seat + sn * G.sf, H.y + G.fl, H.z - sn * G.seat + cs * G.sf]; },
  // hovering over the player: led up the rope by Walk.lead, then seated in the cabin via Drive.enter (no Law.ride bypass)
  liftUp(H, p, dt) {
    if (this.inH) { if (Walk.ride === H) Drive.hold(H, p); return; }
    const d = Math.hypot(H.x - p.x, H.z - p.z); if (!this.up) { H.to = [p.x, p.z]; if (this.t < 1.8 || d > 4 || H.y > Ground.road(H.x, H.z) + LAW.hRope + 3) return; }
    if (!this.up) { this.up = 1; if (this.by) this.by.back = 1; this.by = null; this.cuff = true; }
    const [x, y, z] = this.seatH(H), go = { P: [[p.x, p.y, p.z], [x, y, z]], i: 1 };
    if (Walk.lead(go, LAW.rope, dt)) { this.inH = 1; this.up = 0; Drive.enter({ u: H, n: 1, now: 1 }); Sfx.play('door', H); }
  },
  // where the helicopter sets down at the station: the nearest open ground to the point in front of its door (a street, a square, a yard)
  // with room for the whole machine (Rotor.room): flat within 9 cells, nothing over it for 30 cells, no roof and no pit. Within PAD_BY cells
  // at the level of the street at the door; farther, for a dense city has no such place by its station, on the level of its own ground.
  // Looked for ring by ring, a few rings a frame (H.pr: how far it has looked), null: not found yet. None within PAD_FAR: on the roof there is
  pad(S, H) {
    if (!S) return this.gate();
    // top(x, z): the first free cell over the land there (a street or a square may lie on blocks over the terrain); a roof would be higher
    const w = Walk.w, low = (x, z) => Math.floor(Ground.road(x, z)), top = (x, z) => { const X = Math.floor(x), Z = Math.floor(z); let y = low(x, z) - 2; for (let k = 0; k < 10 && w.get(X, y, Z); k++) y++; return w.get(X, y, Z) ? 1e9 : y; };
    const gS = top(S.x, S.z), open = (x, z) => {
      if (!Town.loaded(Math.floor(x), Math.floor(z))) { dark = 1; return false; } const g = top(x, z); if (Math.abs(g - (r <= PAD_BY ? gS : low(x, z))) > 2) return false;   // the level of the street at the door, or of the land there: not a roof, not a pit
      for (let dz = -9; dz <= 9; dz += 3) for (let dx = -9; dx <= 9; dx += 3) {
        const X = x + dx, Z = z + dz, h = top(X, Z); if (Math.abs(h - g) > 1.5) return false;
        for (let y = h; y < h + 30; y += 2) if (w.get(Math.floor(X), y, Math.floor(Z))) return false;
      }
      return Rotor.room(H, x, z, g, 30) && !(H.no && H.no.some(o => Math.hypot(o[0] - x, o[1] - z) < 12));   // (the rotor and the tail too, not only the skids)
    };
    let r = H.pr | 0, dark = 0; for (let m = 0; m < (r < PAD_BY ? 2 : 1) && r <= PAD_FAR; m++, r += 3) { for (let k = 0, n = Math.max(1, Math.round(r * 1.5)); k < n; k++) { const a = k / n * Math.PI * 2, x = S.x + Math.sin(a) * r, z = S.z + Math.cos(a) * r; if (open(x, z)) return [x, z]; }
      if (dark && H.t < PAD_WAIT) break; }   // (land that is not here yet is no answer: it came in faster than the land did, and called a city it had not seen full)
    H.pr = r; if (r <= PAD_FAR) return null; H.roof = 1; return [S.x, S.z];
  },
  toStation(H) {
    H.k = 'go'; H.t = 0; H.pad = null; H.pr = 0; H.roof = 0; this.st = 3; this.t = 0; const S = this.sta;
    toast(S ? tr('🚁 Летим в полицейский участок: {0}', '🚁 Flying to the police station: {0}', S.name) : tr('🚁 Участка поблизости нет: вертолёт отвезёт вас домой', '🚁 No police station nearby: the helicopter takes you home'), 3600); this.ui();
  },
  // down at the station: a patrol car of the station will take the player home after the cell (as after a boat, ashore); no station: home
  landed(H) {
    if (Walk.ride === H) Drive.exit(true);
    this.lift = null; this.inH = 0; const p = Walk.p, S = this.sta; this.away(H);
    if (!S) { this.st = 6; this.t = LAW.parole; this.cuff = false; p.y = Spawn.life(null, p.x, p.z, { way: 1 }) + 1; toast(tr('🕊️ Вы дома. Условно-досрочное: 3 минуты', '🕊️ You are home. Parole: 3 minutes'), 3600); return this.ui(); }
    const c = this.make('car_police', S.x, S.z, Math.atan2(S.dx || 0, S.dz || 1)); if (!c) { this.st = 6; this.t = LAW.parole; this.cuff = false; this.homeQ = 1; return this.ui(); }
    Spawn.way(c, 'must'); this.cars.push(c); this.car = c; this.st = 3; this.jail();
  },
  // the ropes and, by night, the cone of the searchlight (drawn after the glass, 74_town.js drawLines)
  lines(cam) {
    const H = this.H, lit = Walk.night ? (H ? [H, ...this.air] : this.air).filter(h => h.k === 'orbit') : [], up = H && H === this.lift && this.up, ropes = H ? H.sw.length + (up ? 1 : 0) : 0; if (!lit.length && !ropes) return;
    if (!this.lb) { this.lva = gl.createVertexArray(); gl.bindVertexArray(this.lva); this.lb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb); gl.bufferData(gl.ARRAY_BUFFER, 4 * 3 * 64, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); }
    const v = this.lv || (this.lv = new Float32Array(3 * 64)); let n = 0;
    gl.useProgram(PFLAT.p); const u = PFLAT.u; gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3f(u.uOff, 0, 0, 0); gl.uniform3f(u.uSize, 1, 1, 1); gl.bindVertexArray(this.lva); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb);
    if (ropes) {   // from the door sill to the hands
      for (const o of H.sw) { v.set([H.x + o.rx, H.y + this.dim(H.it).sill, H.z + o.rz, o.x, o.y + o.ht + .6, o.z], n * 3); n += 2; }
      if (up) { const p = Walk.p, [x, , z] = this.seatH(H); v.set([x, H.y + this.dim(H.it).sill, z, p.x, p.y + 7, p.z], n * 3); n += 2; }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 3); gl.uniform4f(u.uColor, .1, .09, .08, 1); gl.drawArrays(gl.LINES, 0, n);
    }
    for (const H of lit) {   // a cone of light from under the nose to a spot round the player, added to whatever is behind it
      const cs = Math.cos(H.yaw), sn = Math.sin(H.yaw), ax = H.x + sn * 6, ay = H.y + 2.5, az = H.z + cs * 6, by = Ground.road(H.lx, H.lz) + .2, r = 7; n = 0;
      for (let i = 0; i < 20; i++) { const a0 = i / 20 * TAU, a1 = (i + 1) / 20 * TAU; v.set([ax, ay, az, H.lx + Math.cos(a0) * r, by, H.lz + Math.sin(a0) * r, H.lx + Math.cos(a1) * r, by, H.lz + Math.sin(a1) * r], n * 3); n += 3; }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 3); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.uniform4f(u.uColor, 1, .95, .75, .13); gl.drawArrays(gl.TRIANGLES, 0, n);
      n = 0; for (let i = 0; i < 20; i++) { const a0 = i / 20 * TAU, a1 = (i + 1) / 20 * TAU; v.set([H.lx, by, H.lz, H.lx + Math.cos(a0) * r, by, H.lz + Math.sin(a0) * r, H.lx + Math.cos(a1) * r, by, H.lz + Math.sin(a1) * r], n * 3); n += 3; }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 3); gl.uniform4f(u.uColor, 1, .96, .8, .32); gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.bindVertexArray(null); gl.useProgram(PM.p);
  },
  giveUp() {
    toast(tr('🚓 Полиция прекратила поиски', '🚓 The police have called off the search'), 3200); this.st = 0; this.home(); this.ui(); Save.touch();
  },
  // all the officers walk back to their cars, and the cars go (keep: the car that takes the player)
  home(keep) {
    for (const o of this.cops) o.back = o.cop === keep && keep || o === this.by && this.st === 2 ? 0 : 1;
    const H = this.H; if (H && H !== this.lift) { if (H.k === 'in') this.away(H); else if (H.k !== 'leave' && H.k !== 'pick') { H.k = 'pick'; H.t = 0; H.to = null; for (const o of H.sw) o.up = 1; } }
    for (const h of this.air) if (h.k !== 'leave') this.away(h);
    for (const c of this.cars) if (c !== keep) { if (c.lg && c.lg.k === 'chase' && !c.lg.done && !this.cops.some(o => o.cop === c)) this.gone(c); else if (!c.lg || (c.lg.k === 'come' || c.lg.k === 'chase') && c.lg.done) c.wait = 0; }
  },
  // the officers who walk back get in; a car leaves when its crew is in (or after half a minute, whoever is still out comes on board unseen)
  backTick(dt, p) {
    for (let i = this.cops.length - 1; i >= 0; i--) {
      const o = this.cops[i]; if (!o.back) continue; if (o.swat) { this.swatBack(o, i, dt); continue; } const c = o.cop, u = c.units[0];
      if (o.brd) { if (Drive.through(o.brd, dt, o)) { o.brd = null; this.cops.splice(i, 1); o.back = 0; o.backT = 0; u.crew.push(o); } continue; }   // getting in by the door of the seat (Drive.board)
      const n = u.occ[0] ? 1 : 0, [x, z] = Drive.beside(u, n, 1.4), d = Math.hypot(x - o.x, z - o.z), far = (o.backT = (o.backT || 0) + dt) > 30 || Math.hypot(o.x - p.x, o.z - p.z) > 250;
      if (d < 1 || far) {
        const at = [o.x, o.y, o.z]; o.inst.legs = 1; o.inst.arms = n ? 0 : 4; Town.seat(u, o, n); Sfx.play('door', c);   // (the seat is theirs from now: nobody else takes it)
        if (far) { this.cops.splice(i, 1); o.back = 0; o.backT = 0; u.crew.push(o); continue; }   // whoever is not back in time comes on board unseen
        o.brd = Drive.board(u, n, 'in', at, Drive.body(u, o.sz, o.sx, o.sy)); continue;
      }
      this.chase(o, x, z, dt, 11);
    }
    for (const c of this.cars) if (c.wait != null && c.lg && c.lg.done && (c.lg.k === 'come' || c.lg.k === 'chase') && !this.cops.some(o => o.cop === c) && (c.wait += dt) > 1.2) this.gone(c);
  },
  // ---- caught ----
  arrest(cop) {
    const p = Walk.p, H = this.H, air = !!(cop.swat && H && (H.k === 'orbit' || H.k === 'rope'));   // Anton: caught by the SWAT team: their helicopter takes the player
    let c = air ? null : cop.cop || this.cars.reduce((b, q) => q.boat ? b : !b || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? q : b, null);
    if (!c && !air) { this.send(); c = this.cars[this.cars.length - 1]; }   // (after a reload the helicopter's team may be alone: a car comes from the station)
    if (Walk.ride) Drive.exit(true); if (Sit.on) Sit.end(); if (p.fly) { p.fly = false; Walk.syncButtons(); }
    this.st = 2; this.t = 0; this.cuff = true; this.by = cop; this.car = c; Build.select(null); Walk.setMode('look');
    for (const d of Boom.list.slice()) if (d.own) { Boom.list.splice(Boom.list.indexOf(d), 1); Boom.unbody(d); }   // the charges are taken away
    cop.inst.arms = 4; cop.yaw = Math.atan2(p.x - cop.x, p.z - cop.z); cop.gait = 0;
    Sfx.play('click', p); Sfx.play('click', p);
    toast(tr('🚔 Попались! Руки за спину', '🚔 Got you! Hands behind your back'), 3000);
    Under.taken(cop);   // under the ground: up the nearest shaft into the street first (35_under.js)
    this.lift = air ? H : null; this.inH = 0;
    this.home(c);
    if (air) { H.k = 'pick'; H.t = 0; H.to = [p.x, p.z]; for (const o of this.cops) if (o.swat) o.back = 1; toast(tr('🚁 Вертолёт спецназа заберёт вас в участок', '🚁 The SWAT helicopter will fly you to the station'), 3200); }
    this.ui(); Save.touch();
  },
  // the car of the officer who caught the player comes up to them and stops with its back door at them
  caught(dt, p) {
    this.t += dt; const c = this.car, cop = this.by;
    if (this.lift) return;   // the helicopter takes them (heliTick)
    if (cop) { cop.yaw = _turn(cop.yaw, Math.atan2(p.x - cop.x, p.z - cop.z), dt * 8); cop.gait = 0; cop.inst.arms = 4; }
    if (this.t < 1.8 || !c || c.lg && (c.lg.k === 'fetch' || c.lg.k === 'near' && !c.lg.done)) return;
    const u = c.units[0], [a, b] = Drive.seatAB(u, 2); let dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1;
    if (c.hid || c.lg && c.lg.k === 'come' && !c.lg.done) return;   // still on its way from the station
    if (d > 200) return this.road(c, 'near', p.x - dx / d * 40, p.z - dz / d * 40, LAW.come);   // the player ran far: along the roads first, then up to them
    const Y = Math.atan2(dx, dz), s = Math.sin(Y), co = Math.cos(Y), off = b + 1.8;   // (a seat is at fwd · a + side · b; fwd = (s, co), side = (co, −s))
    this.leg(c, 'fetch', p.x - s * a - co * off, p.z - co * a + s * off, LAW.fetch);
  },
  // caught on the water by a boat: on board, a black moment, and a car of the station has them (the boat brings them ashore)
  netted(b) {
    const p = Walk.p; if (Walk.ride) Drive.exit(true); if (Sit.on) Sit.end();
    this.st = 2; this.t = 0; this.cuff = true; this.by = null; this.car = null; Build.select(null); Walk.setMode('look');
    for (const d of Boom.list.slice()) if (d.own) { Boom.list.splice(Boom.list.indexOf(d), 1); Boom.unbody(d); }
    Sfx.play('click', p); Sfx.play('click', p); toast(tr('🚤 Попались! Катер везёт вас на берег, там ждёт машина', '🚤 Got you! The boat takes you ashore, a car is waiting there'), 3600);
    this.home(b); this.fadeTo(() => this.ashore(b)); this.ui(); Save.touch();
  },
  ashore(b) {
    this.drop(b); const S = this.sta, c = S && this.make('car_police', S.x, S.z, 0);
    if (!c) { this.st = 6; this.t = LAW.parole; this.cuff = false; this.homeQ = 1; return this.ui(); }   // no station near: home on parole
    Spawn.way(c, 'must'); this.cars.push(c); this.car = c; this.st = 3; this.jail();
  },
  // into the back seat by its door (Drive.enter: the one way into a vehicle); the officers of the car walk to the doors of the front
  // seats and get in the same way (backTick), and the car sets off when its crew is in (this.dep, tick)
  board() {
    const c = this.car, u = c.units[0]; if (!c) return;
    for (const o of this.cops) if (o.cop === c || o === this.by && o.swat) { o.back = 1; o.backT = 0; }
    this.by = null; Drive.enter({ u, n: 2 }); this.st = 3; this.t = 0;
    const S = this.sta; this.dep = { c, k: S ? 'go' : 'home', to: S ? [S.x, S.z] : this.gate() };
    if (S) toast(tr('🚓 Едем в полицейский участок: {0}', '🚓 Off to the police station: {0}', S.name), 3600);
    else toast(tr('🚓 Участка поблизости нет: полиция везёт вас домой', '🚓 No police station nearby: the police take you home'), 3600);
    this.ui();
  },
  gate() { const T = Walk.w.T; return [T.lx / 2, T.noRoad ? -12 : TOWN_LANE[1]]; },
  // ---- the cell ----
  // t: the seconds still left (a reload in the cell)
  jail(t) {
    const C = this.cell(), p = Walk.p; this.let = 1; Drive.exit(true); this.let = 0;
    if (!C) { this.st = 5; Drive.enter({ u: this.car.units[0], n: 2, now: 1 }); this.road(this.car, 'home', ...this.gate(), LAW.ride); return this.ui(); }
    const x = C.x + C.ux * (C.r - .8), z = C.z + C.uz * (C.r - .8), y = Spawn.life(null, x, z, { y: C.y, near: 3, body: 0 }); p.x = x; p.z = z; p.y = y != null ? y : C.y; p.vy = 0; p.yaw = Math.atan2(-C.ux, -C.uz); p.pitch = -.22;   // at the bars, facing the bench Walk.eyeY = p.y + EYE;
    this.st = 4; this.t = t != null ? t : LAW.cell; this.talkT = 3; this.talkN = 0; this.cuff = false;
    // the other inmates: three on the bench at the back wall, facing the newcomer at the bars
    const R = this.R, vx = C.uz, vz = -C.ux, put = (o, x, z, sit, yaw) => { o.x = x; o.z = z; o.y = p.y + (sit ? (8 - o.inst.hip) / 4 : 0); o.inst.legs = sit ? 6 : 0; o.inst.arms = 0; o.yaw = yaw; o.gait = 0; o.say = ''; o.sayT = 0; this.ins.push(o); };
    this.ins = [];
    for (const k of [-1, 0, 1].map(i => i * Math.min(6, C.r + .1))) {   // (3.3 apart in the small cell of old worlds)
      const o = Life.person(R, R.chance(.15) ? 'o' : 'a', R.chance(.5) ? 'm' : 'f', R.pick(TOWN_COL.skin), 0, 0); if (!o) continue;
      o.inst.slots[2][0] = '#e8742c'; o.inst.slots[3][0] = '#e8742c'; instColors(o.inst); o.name = R.pick(TOWN_NAMES[o.sex]);
      put(o, C.bx + vx * k - C.ux * .5, C.bz + vz * k - C.uz * .5, 1, Math.atan2(C.ux, C.uz));
    }
    Sfx.play('door', p); Sfx.play('click', p);
    toast(t != null ? tr('🔒 Вы всё ещё в камере: осталось {0}', '🔒 You are still in the cell: {0} left', this.mmss(t)) : tr('🔒 Три минуты в камере. Послушайте, что говорят соседи по камере', '🔒 Three minutes in the cell. Listen to what your cellmates say'), 4200);
    this.ui();
  },
  cellTick(dt, p) {
    const C = this.cell(); this.t -= dt;
    if (C) { const dx = p.x - C.x, dz = p.z - C.z, d = Math.hypot(dx, dz); if (d > C.r) { p.x = C.x + dx / d * C.r; p.z = C.z + dz / d * C.r; } }   // the door is locked
    // they talk in turns and look at the one who talks
    if ((this.talkT -= dt) <= 0 && this.ins.length) { this.talkT = 13; const o = this.ins[this.talkN % this.ins.length]; o.say = LAW_TALK[this.talkN % LAW_TALK.length]; o.sayT = 9; this.talkN++; if (!(typeof Babble !== 'undefined' && Babble.say(o, o.say, { k: (this.talkN % this.ins.length) * 7919 + 13, sex: o.sex, age: 32, mood: 't' }, o.say))) Sfx.play('hi', o); }
    for (const o of this.ins) { if ((o.sayT -= dt) <= 0) o.say = ''; o.inst.arms = o.say ? 1 : 0; if (!o.inst.legs) o.yaw = _turn(o.yaw, Math.atan2(p.x - o.x, p.z - o.z), dt * 4); }
    if (this.t <= 0 && !this.fade) this.fadeTo(() => this.release());
  },
  // out of the cell, back into the car, home
  release() {
    this.ins = []; const c = this.car; if (!c) return this.free();
    Drive.enter({ u: c.units[0], n: 2, now: 1 }); this.st = 5; this.road(c, 'home', ...this.gate(), LAW.ride);
    toast(tr('🚓 Полиция отвезёт вас домой', '🚓 The police are taking you home'), 3000); this.ui();
  },
  // set free at home: parole
  free() {
    if (Walk.ride) { this.let = 1; Drive.exit(); this.let = 0; }
    this.st = 6; this.t = LAW.parole; this.cuff = false;
    const c = this.car; this.car = null; if (c) { c.lgT = 2.5; c.lg = null; c.v = 0; c.gen = (c.gen || 0) + 1; }
    toast(tr('🕊️ Вы дома. Условно-досрочное: 3 минуты можно гулять, но нельзя копать, строить, взрывать, красить и ставить', '🕊️ You are home. Parole: for 3 minutes you may walk around but not dig, build, blast, paint or place'), 5200);
    this.ui(); Save.touch();
  },
  // ---- after a reload (Ent 'law'): the saved state, once the town around the player (and around the station for the cell) is there ----
  restore(p) {
    const r = this.pend;
    if (r.s === 1) { this.pend = null; this.st = 1; this.next = 0; this.lost = 0; this.megaT = 8; this.m = 'foot'; this.sent = r.n || 0; this.sta = this.station(p.x, p.z); this.ui(); return true; }
    if (r.s === 6) { this.pend = null; this.st = 6; this.t = r.t; this.cuff = false; this.ui(); return true; }
    if (!Town.loaded(p.x, p.z) || !Town.it('car_police')) return false;
    const S = this.sta = r.sx != null ? this.station(r.sx, r.sz) : this.station(p.x, p.z);
    if (r.s === 4 && S && !Town.loaded(S.x, S.z)) return false;
    // a ride comes back on the road nearest to the player (a car is solid: one put in a yard may not find the way out of it), and it
    // waits for that piece of road as it waits for the town: the land a worker makes comes a moment after the land under the player
    // (a car put beside the player meanwhile stood inside the house, was thrown onto its roof and never drove: the ride had no end)
    let B = r.s !== 4 ? Roads.snap(Walk.w.T, p.x, p.z, 60) : null; if (B && !(B.r && B.r.n > 1)) B = null;
    if (B && !Town.loaded(B.x, B.z)) return false;
    this.pend = null; this.cuff = true;
    let at = r.s === 4 && S ? [S.x, S.z, Math.atan2(S.dx, S.dz)] : [p.x, p.z, Walk.ride && Walk.ride.car ? Walk.ride.car.yaw : p.yaw];
    if (B) { const R = B.r, i = clamp(Math.floor(B.i), 0, R.n - 2); at = [B.x, B.z, Math.atan2(R.px[i + 1] - R.px[i], R.pz[i + 1] - R.pz[i])]; }
    if (Walk.ride) { this.let = 1; Drive.exit(true); this.let = 0; }
    const c = this.make('car_police', at[0], at[1], at[2]);
    if (!c) { this.st = 6; this.t = LAW.parole; this.cuff = false; this.homeQ = 1; this.ui(); return true; }
    c.y = Spawn.level(c, at[0], at[1]); if (r.s !== 4 && Drive.buried(c, c.x, c.z, c.yaw, 1)) this.clear(c, p);
    Spawn.way(c, 'must'); this.cars.push(c); this.car = c;
    if (r.s === 4) { this.st = 3; this.jail(r.t); return true; }
    Drive.enter({ u: c.units[0], n: 2, now: 1 });
    if (r.s === 5 || !S) { this.st = 5; this.road(c, 'home', ...this.gate(), LAW.ride); }
    else { this.st = 3; this.road(c, 'go', S.x, S.z, LAW.ride); }
    this.ui(); return true;
  },
  // the place of a car that came back inside something (no road within reach of the player, or a thing built on the road): the nearest
  // one around the player where its body is in nothing, ring by ring; none within 40 cells: beside the player, as before
  clear(c, p) {
    for (let d = 0; d <= 40; d += 5) for (let k = 0; k < (d ? 8 : 1); k++) {
      const a = k * Math.PI / 4, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (!Town.loaded(x, z)) continue;
      c.y = Spawn.level(c, x, z); if (!Drive.buried(c, x, z, c.yaw, 1) && Drive.free(c, x, z, c.yaw)) { c.x = x; c.z = z; return true; }
    }
    c.x = p.x; c.z = p.z; c.y = Spawn.level(c, c.x, c.z); return false;
  },
  // ---- a black moment between two places ----
  fadeTo(fn) { this.fade = { t: 0, fn, done: 0 }; this.ui(); },
  // ---- every frame (Walk.update) ----
  update(dt, p) {
    const w = Walk.w; if (!w || !w.inf) return;
    if (this.rem.size) this.netTick(dt);   // the police of the other players
    if (this.hold) { this.ui(); return; }   // frozen for a picture (tools/shots/223.mjs)
    if (this.pend && !this.restore(p)) return this.ui();   // after a reload: until the town is there, everything waits
    if (this.homeQ) { this.homeQ = 0; const [x, z] = this.gate(); p.x = x; p.z = z; p.y = Ground.road(x, z) + 1; p.vy = 0; p.fly = false; }
    if (this.alarm && (this.alarm.t -= dt) <= 0) { const { ev, who } = this.alarm; this.alarm = null; if (!this.st && !ev.called) Evt.call('police', ev, who || null); }
    if (this.fade) { const f = this.fade; f.t += dt; if (f.t >= .7 && !f.done) { f.done = 1; f.fn(); } if (f.t >= 1.6) this.fade = null; }
    if (this.st >= 1 && this.st <= 5) this.drop0(p);
    if (this.st === 1) this.hunt(dt, p);
    else if (this.st === 2) this.caught(dt, p);
    else if (this.st === 4) this.cellTick(dt, p);
    else if (this.st === 6 && (this.t -= dt) <= 0) { this.st = 0; toast(tr('🕊️ Срок закончился: инструменты снова ваши', '🕊️ Your time is up: the tools are yours again'), 3600); Sfx.play('ok'); Save.touch(); }
    this.backTick(dt, p);
    // the car that takes the player sets off when its officers are in (they get in by their doors: board, backTick)
    if (this.dep) { const D = this.dep; if (D.c !== this.car || this.st !== 3) this.dep = null; else if (!this.cops.some(o => o.cop === D.c)) { this.dep = null; this.road(D.c, D.k, D.to[0], D.to[1], LAW.ride); } }
    this.heliTick(dt, p);
    this.airTick(dt, p);
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (c.lgT > 0 && (c.lgT -= dt) <= 0) this.gone(c); else if (c.lg && c.lg.k === 'leave' && c.lg.l && Math.hypot(c.x - p.x, c.z - p.z) > LAW.gone && c !== this.car) this.drop(c); }
    // the car that carries the arrested player was destroyed on the way (a charge of theirs by the road, a fire): another one takes them
    // from where they are, as after a reload (restore). Without it the arrest stood still for good: handcuffed, no car, no cell
    if ((this.st === 3 || this.st === 5) && this.car && Boom.gone.has(this.car)) { const S = this.sta; this.drop(this.car); this.car = null; this.pend = { s: this.st, sx: S ? S.x : null, sz: S ? S.z : null }; if (this.restore(p)) toast(tr('🚓 Машина разбита: вас забирает другая', '🚓 The car is wrecked: another one takes you'), 3200); return this.ui(); }
    if (this.st === 3 || this.st === 5) { const c = this.car; if (c && Walk.ride !== c.units[0] && !Drive.tr && !this.fade) Drive.enter({ u: c.units[0], n: 2, now: 1 }); }   // nobody gets out on the way
    const U = this.units; U.length = 0; for (const o of this.cops) U.push(o); for (const o of this.ins) U.push(o); if (this.H) for (const o of this.H.sw) U.push(o); for (const o of this.rp) U.push(o);
    if ((this.uiT = (this.uiT || 0) - dt) <= 0) { this.uiT = .25; this.ui(); }
  },
  // ---- playing together (81_net.js): the police of every player are seen by everybody ----
  // The police hunt the player of their own device, and only that device works them out; the others get what to draw a few times a second:
  // every vehicle, helicopter and officer as a row [id, kind, x, y, z, yaw, a, b] (kind 0 car, 1 boat, 2 helicopter, 3 officer, 4 SWAT;
  // a, b: car tilt and crew on board, helicopter tilt and bank, officer gait and arms·10 + legs). They draw copies that glide to those poses
  // (Law.rem: per player a map id → copy); a player who stops telling (no police left, or gone) takes their copies along within 3 s.
  // The car the player rides in is not sent: the others draw it under that player already (Net.rideNow)
  nid: 0, rem: new Map(), rh: [], rp: [],
  netRows() {
    const q = v => Math.round(v * 10) / 10, out = [], id = o => o.nid || (o.nid = ++this.nid), seen = new Set(), me = Walk.ride && Walk.ride.car;
    for (const c of this.cars) if (!c.hid && c !== me) out.push([id(c), c.boat ? 1 : 0, q(c.x), q(c.y), q(c.z), q(_ang(c.yaw)), q(c.tilt || 0), c.units[0].crew.filter(o => o.cop).length]);
    for (const h of this.H ? [this.H, ...this.air] : this.air) out.push([id(h), 2, q(h.x), q(h.y), q(h.z), q(_ang(h.yaw)), q(h.tilt || 0), q(h.bank || 0)]);
    for (const o of this.H ? [...this.cops, ...this.H.sw] : this.cops) if (!seen.has(o)) { seen.add(o); out.push([id(o), o.swat ? 4 : 3, q(o.x), q(o.y), q(o.z), q(_ang(o.yaw)), q(o.gait || 0), (o.inst.arms | 0) * 10 + (o.inst.legs | 0)]); }
    return out.length > 64 ? out.slice(0, 64) : out;
  },
  netIn(from, rows) {
    if (!Array.isArray(rows) || rows.length > 64 || !Walk.w) return;
    let E = this.rem.get(from); if (!E) this.rem.set(from, E = { t: 0, m: new Map() }); E.t = now(); const got = new Set();
    for (const r of rows) {
      if (!Array.isArray(r) || r.length !== 8 || !r.every(Number.isFinite) || r[1] < 0 || r[1] > 4) continue;
      const [id, k, x, y, z, yaw, a, b] = r; got.add(id); let o = E.m.get(id);
      if (o && o.nk !== k) { this.unRem(o); o = null; }
      if (!o) { o = this.mkRem(k, x, y, z, yaw); if (!o) continue; o.nk = k; o.net = from; E.m.set(id, o); }
      o.tx = x; o.ty = y; o.tz = z; o.tyaw = yaw; o.ta = a; o.tb = b;
      if (k < 2 && o.ncrew !== b) { const u = o.units[0]; for (const m of u.crew.slice()) if (m.cop && u.crew.filter(q => q.cop).length > b) { Town.vacate(u, m); u.crew.splice(u.crew.indexOf(m), 1); } o.ncrew = b; }
    }
    for (const [id, o] of E.m) if (!got.has(id)) { this.unRem(o); E.m.delete(id); }
  },
  // a copy to draw: a car or a boat of the police (in Town.cars, mode 'cop', moved by Law.netStep), a helicopter, an officer
  mkRem(k, x, y, z, yaw) {
    if (k < 2) { const c = this.make(k ? 'boat_police' : 'car_police', x, z, yaw); if (!c) return null; c.y = y; c.nrem = 1; c.ghost = true; Town.place(c, 0); return Spawn.track(c); }
    if (k === 2) { const h = this.copter('net'); if (!h) return null; Object.assign(h, { x, y, z, yaw }); this.rh.push(h); return h; }
    const R = this.R, o = Life.person(R, 'a', R.chance(.7) ? 'm' : 'f', R.pick(TOWN_COL.skin), 0, 0); if (!o) return null;
    const U = k === 4 ? LAW_SWAT : LAW_UNI; o.inst.slots[2][0] = U[0]; o.inst.slots[3][0] = U[1]; instColors(o.inst); Object.assign(o, { x, y, z, yaw, gait: 0, ph: R() * 9 }); this.rp.push(o); return o;
  },
  unRem(o) {
    if (o.units) { const i = Town.cars.indexOf(o); if (i >= 0) Town.cars.splice(i, 1); return; }
    let i = this.rh.indexOf(o); if (i >= 0) this.rh.splice(i, 1); i = this.rp.indexOf(o); if (i >= 0) this.rp.splice(i, 1);
  },
  // every frame: the copies glide to the last poses told (a car's wheels turn by themselves in Town.place), the beacons blink
  netTick(dt) {
    const t = now(), e = Math.min(1, dt * 6), glide = o => { const dx = o.tx - o.x, dz = o.tz - o.z, far = Math.hypot(dx, dz) > 60; o.x = far ? o.tx : o.x + dx * e; o.z = far ? o.tz : o.z + dz * e; o.y += (o.ty - o.y) * (far ? 1 : e); let d = o.tyaw - o.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); o.yaw += d * (far ? 1 : e); return Math.hypot(dx, dz) * 6; };
    for (const [from, E] of this.rem) if (t - E.t > 3000) { for (const o of E.m.values()) this.unRem(o); this.rem.delete(from); }
    for (const h of this.rh) { glide(h); h.tilt += (h.ta - h.tilt) * e; h.bank += (h.tb - h.bank) * e; h.inst = Math.floor(Anim.t * 3) % 2 ? h.instB : h.instA; }
    for (const o of this.rp) { glide(o); o.gait += (o.ta - o.gait) * e; o.inst.arms = Math.floor(o.tb / 10); o.inst.legs = o.tb % 10; }
  },
  netStep(c, dt) {
    const x0 = c.x, z0 = c.z, e = Math.min(1, dt * 6), dx = c.tx - c.x, dz = c.tz - c.z, far = Math.hypot(dx, dz) > 60;
    c.x = far ? c.tx : c.x + dx * e; c.z = far ? c.tz : c.z + dz * e; c.y += (c.ty - c.y) * (far ? 1 : e); let d = c.tyaw - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * (far ? 1 : e);
    c.tilt = (c.tilt || 0) + (c.ta - (c.tilt || 0)) * e; c.v = dt && !far ? Math.hypot(c.x - x0, c.z - z0) / dt : 0; c.dist += c.v * dt;
    c.inst = Math.floor(Anim.t * 4 + c.seed % 2) % 2 ? c.instB : c.instA; Town.place(c, dt);
  },
  // the officers are bodies the others walk around (Nav.crowd, see Town.gather)
  gather() { for (const o of this.cops) if (!o.cl) Nav.add(o, 1, false, Law.aside); },
  // the officers on foot are kept out of the walls (Nav.keep)
  mind() { for (const o of this.cops) if (!o.cl) Nav.mind(o, o.swat ? LAW_SW : LAW_COP, 0); },
  aside(o, dx, dz) { if (Nav.free(o.x + dx, o.z + dz, o.y, LAW_COP)) { o.x += dx; o.z += dz; } },
  // ---- on screen: the line at the top, the words over the heads of the inmates, the black moment ----
  ui() {
    const hud = Walk.hud; if (!hud) return;
    let b = this.el; if (!b || !b.isConnected) { b = this.el = el('<div id="lawb" class="hidden"></div>'); hud.appendChild(b); this.fe = el('<div id="lawf"></div>'); hud.appendChild(this.fe); this.tb = el('<div id="lawt"></div>'); hud.insertBefore(this.tb, hud.firstChild); }
    const s = this.st, n = this.cops.length;
    let txt = s === 1 ? (n ? tr('🚨 Вас ищет полиция: рядом {0## офицер|# офицера|# офицеров|# офицера}', '🚨 The police are after you: {0## officer|# officers} around', n) : tr('🚨 Вас ищет полиция', '🚨 The police are after you'))
      : s === 2 ? tr('🚔 Задержаны', '🚔 Under arrest') : s === 3 ? tr('🚓 Едем в участок', '🚓 On the way to the station') : s === 4 ? tr('🔒 Камера: {0}', '🔒 The cell: {0}', this.mmss(this.t))
      : s === 5 ? tr('🚓 Едем домой', '🚓 On the way home') : s === 6 ? tr('🕊️ УДО {0}: можно гулять, нельзя копать, строить, взрывать, красить и ставить', '🕊️ Parole {0}: walk freely, no digging, building, blasting, painting or placing', this.mmss(this.t)) : '';
    if (s === 1) { const nc = this.cars.filter(c => !c.hid && !c.boat).length, nb = this.cars.filter(c => c.boat).length, nh = this.air.length + (this.H ? 1 : 0); txt = String(txt) + (nc + nb + nh ? ' ·' + (nc ? ' 🚓' + nc : '') + (nb ? ' 🚤' + nb : '') + (nh ? ' 🚁' + nh : '') : ''); }
    if (b._t !== String(txt)) { b._t = String(txt); b.textContent = txt; }
    b.classList.toggle('hidden', !s); b.classList.toggle('wanted', s === 1);
    this.fe.classList.toggle('on', !!this.fade && this.fade.t < 1);
    this.tags();
  },
  tags() {
    const box = this.tb, cam = Walk.cam, hud = Walk.hud; if (!box || !cam || !cam.vp) return; let i = 0;
    const m = cam.vp, W = hud.clientWidth, H = hud.clientHeight;
    for (const o of this.ins) {
      if (!o.say) continue; const x = o.x, y = o.y + o.ht + .8, z = o.z, cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < .5) continue;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * .5 + .5) * W, sy = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * .5) * H;
      let t = box.children[i++]; if (!t) { t = el('<div class="ntag say"></div>'); box.appendChild(t); }
      if (t._s !== o.say) { t._s = o.say; t.textContent = o.say; }
      t.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`; t.style.display = '';
    }
    for (; i < box.children.length; i++) box.children[i].style.display = 'none';
  },
};
// the phone calls about the player go to the police; the rest as before (the fire brigade, 79_fire.js)
{ const prev = Evt.on.call; Evt.on.call = (s, ev, who) => s === 'police' && ev && ev.law ? Law.call(ev, who) : prev ? prev(s, ev, who) : false; }
// between sessions: the state exactly as it was. Wanted stays wanted (with the strength of the waves); handcuffed or on the way to the station
// comes back on the back seat of a car on its way there; the cell comes back with the time that was left; the ride home and the parole go on.
// The cars and the cell need the town around them, so the rest waits in Law.pend until it is loaded (Law.restore).
// It is the player's own (Ent own): an update, a newer world generator or a guest's reload keep it; a guest never takes the owner's.
// A save of an older build (v1: no station yet) comes back the same way, the station is the one nearest to the player; the times are cut
// to the terms of now (3 minutes in the cell, 3 of parole)
Ent.reg('law', { v: 2, q: { t: 4 }, own: 1,
  save: () => { const L = Law, r = L.pend; if (r) return [r]; if (!L.st) return []; const S = L.sta; return [{ s: L.st, t: L.st === 4 || L.st === 6 ? L.t : 0, n: L.sent || 0, sx: S ? Math.round(S.x) : undefined, sz: S ? Math.round(S.z) : undefined }]; },
  load(rows, v) {
    const r = rows[0]; if (!r || !r.s) return;
    if (r.s === 4) r.t = clamp(r.t || 0, 0, LAW.cell); else if (r.s === 6) r.t = clamp(r.t || 0, 0, LAW.parole);
    Law.st = r.s; Law.t = r.t || 0; Law.cuff = r.s >= 2 && r.s <= 5; Law.pend = r;
  },
});
