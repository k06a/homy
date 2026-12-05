// ---------- wildlife: pets, farm and wild animals, birds, fish ----------
// Creatures are not furniture: they do not occupy cells, they walk, hop, fly and swim on their own. "Own" ones (pets and those placed from the 🐾 catalog)
// are saved with the world. Wild ones live in homes that the landscape generator builds (Terr.lairs: burrows, dens, caves, nests, hives, sheds):
// they wander around the home, hide in it from the player and for the night, and come back to it. Only those within Sim.R of the player
// are simulated; the others are frozen, and far away they are put aside with their state until the player returns.
// Fish, sea animals and water birds are settled by the generator of water life (72_aqua.js).
// Species without a home (butterflies, camels, town strays) still appear around the player by biome and vanish in the distance.
// Between sessions everybody is kept by Ent (see the two kinds at the end of the file): after a reload each animal is where it was.
const FAUNA_MAX = 14;   // ambient animals without a home (the residents of the lairs are counted separately)
const FAUNA_CROSS = 1 / 3;   // the share of its time an animal on legs is in the mood to cross a way of vehicles (Fauna.kerb)
const FAUNA_KIND = 2;   // …and of one kind of those on legs among them: the ground is shared with people and wheels (five stray dogs within a stone's throw was a crowd; in the air and on the water five stay)
const FAUNA_GROUP = { alien: 2, fairy: 3, sheep: 3, chicken: 3, cow: 2, pig: 2, fish: 4, surfer: 2, duck: 3, sparrow: 4, butterfly: 3, bee: 3, penguin: 5, wolf: 2, deer: 2, seagull: 3, goat: 2, horse: 2, rabbit: 2, crab: 2, frog: 2 };
const FAUNA_RARE = { ufo: .22, alien: .3, bear: .25, wolf: .4, eagle: .5, camel: .7, deer: .7, horse: .6, cow: .7, fox: .7, turtle: .6, swan: .6, pet_cat: .4, pet_dog: .4 };
const FAUNA_SHY = { deer: 1, rabbit: 1, fox: 1, squirrel: 1, hedgehog: 1, frog: 1, crab: 1, sparrow: 1, chicken: 1 };
const FAUNA_SAY = { pet_cat: tr('мяу!', 'meow!'), pet_dog: tr('гав!', 'woof!'), cow: tr('му-у!', 'moo!'), sheep: tr('бе-е!', 'baa!'), goat: tr('ме-е!', 'meh!'), pig: tr('хрю!', 'oink!'), chicken: tr('ко-ко!', 'cluck!'), horse: tr('и-го-го!', 'neigh!'), duck: tr('кря!', 'quack!'),
  surfer: tr('йу-ху! 🤙 Волна что надо', 'yew! 🤙 The swell is on'), frog: tr('ква!', 'ribbit!'), wolf: tr('у-у-у!', 'awoo!'), bear: tr('р-р-р!', 'grrr!'), sparrow: tr('чик-чирик!', 'chirp!'), bee: tr('ж-ж-ж!', 'bzzz!'), owl: tr('ух-ху-у!', 'hoo-hoo!'),
  alien: tr('бип-буп! Мы пришли с миром', 'beep boop! We come in peace'), ufo: tr('у-у-у-и-и!', 'woo-oo-eee!'), dragon: tr('р-р-рау! 🔥', 'rooaar! 🔥'), unicorn: tr('и-го-го! ✨', 'neigh! ✨'), fairy: tr('дзинь! ✨', 'ting! ✨') };
// Categories of living creatures, each one is switched on and off on its own (the start screen and the ☰ menu):
// pet — pets and farm animals, wild — wildlife, people — the neighbours on the street, alien — visitors from space, magic — fairy-tale creatures
const LIFE = ['pet', 'wild', 'people', 'alien', 'magic'];
const LIFE_UI = { pet: ['🐕', tr('Питомцы', 'Pets')], wild: ['🦌', tr('Дикие', 'Wildlife')], people: ['🧑', tr('Люди', 'People')], alien: ['👽', tr('Инопланетяне', 'Aliens')], magic: ['🐉', tr('Волшебные', 'Magical')] };
// is a category on in the world options? Worlds made before the categories only knew "pets" (0 — none, 1 — pets, 2 — pets and wildlife)
const lifeOn = (opt, k) => Array.isArray(opt && opt.life) ? opt.life.includes(k) : k === 'people' ? true : k === 'pet' ? !opt || opt.pets == null || opt.pets > 0 : k === 'wild' ? !opt || opt.pets == null || opt.pets > 1 : false;
const lifeOf = it => { const a = it.meta.animal; return !a ? 'machine' : a.kind || (a.wild ? 'wild' : 'pet'); };
// a member that is not an animal (a combine or a tractor a module drives, 79_farm.js): stands still unless its module moves it
const FAUNA_STILL = { move: 'walk', speed: 0 };
// homes an animal can disappear into, and how far in front of the home its "door" is
const FAUNA_HIDE = { burrow: 1, den: 1, cave: 1, hollow: 1, coop: 1, hive: 1 };
const FAUNA_DOOR = { burrow: 6, den: 9, cave: 13, coop: 7, hollow: 4, hive: 2, shed: 1, oasis: 6, hoard: 26 };
const FAUNA_TALE = new Set(RARE_LAIR.map(q => q.sp));   // the creatures of fairy tales live only in their rare homes (Terr.rare), they never just turn up
const FAUNA_NIGHT = { wolf: 1, fox: 1, hedgehog: 1, frog: 1, bear: 1, fairy: 1 };   // these do not sleep at night (fairies dance over their ring)
const FAUNA_STAY = { rest: 1, eat: 1, feed: 1, watch: 1, stalk: 1, bay: 1 };   // the states of Etho in which an animal is at a place of its choice or creeps to one (the others are reactions: flight, the sprint of a hunt, a jump)
const FAUNA_HOMED = {}; for (const k of ['seagull', 'crab', 'turtle', 'duck', 'swan', 'frog', 'eagle', 'wolf', 'bear', 'goat', 'sheep', 'penguin', 'fox', 'squirrel', 'hedgehog', 'rabbit', 'sparrow', 'bee', 'deer', 'cow', 'horse', 'camel', 'pig', 'chicken']) FAUNA_HOMED[k] = 1;
const SURF_HAIR = ['#e8c46a', '#5a3a22', '#2a2018', '#d8703a', '#f4efe2'], SURF_SUIT = ['#2a3a5a', '#1b1b1f', '#c8443c', '#2f7a6a', '#6a3a8a', '#e8843a'], SURF_BOARD = ['#f4f0e2', '#f7d04a', '#7ad0e8', '#f08aa8', '#9ad86a', '#e8604c'];
const _turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + clamp(d, -k, k); };

const Fauna = {
  list: [], w: null, pending: null, spT: 0, kinds: null, n: 0, homes: new Map(), hT: 0,
  // saved — own animals in the format of saves made before Ent: [id, home x, y, z, yaw, slots]
  reset(w, saved) {
    this.list = []; this.w = w; this.spT = 3; this.kinds = null; this.homes = new Map(); this.stash = new Map(); this.hT = 1; Etho.reset(); Aqua.reset(w); Legend.reset(w); Ufo.reset(w); Night.reset(w); Nest.reset(w); Farm.reset(w); Farm.T = Life.T; Bloom.reset(w); Quake.reset(w);
    this.pending = saved && saved.length ? saved.map(s => ({ sp: s[0], x: s[1], y: s[2], z: s[3], yaw: s[4], sl: s[5] ? JSON.stringify(s[5]) : '', fl: 1 })) : null;
  },
  on(k) { return lifeOn(this.w && this.w.opt, k); },
  wild() { return this.w && this.w.inf && (this.on('pet') || this.on('wild') || this.on('alien') || this.on('magic')); },
  // switch a category in a running world: creatures of a category that went off leave (own ones stay)
  toggle(k) {
    const o = this.w.opt; if (!Array.isArray(o.life)) o.life = LIFE.filter(c => lifeOn(o, c));
    const i = o.life.indexOf(k); if (i < 0) o.life.push(k); else { o.life.splice(i, 1); this.list = this.list.filter(c => { if (c.own || c.aq || c.lg || c.ext || c.hd || lifeOf(c.it) !== k) return true; if (c.home) this.stow(c); return false; }); if (k === 'people') Town.ppl = []; }
    Save.touch();
  },
  // the categories of the owner of a shared world (they come with its clock, 81_net.js): switched here as the owner switched them
  sync(list) { if (!this.w || !Array.isArray(list)) return; for (const k of LIFE) if (this.on(k) !== list.includes(k)) this.toggle(k); },
  // ---- creation ----
  make(it, x, y, z, yaw, slots, own) {
    const a = it.meta.animal || FAUNA_STILL, s = it.model.size, inst = makeInst(it, 0, 0, 0, 0, slots || null);
    const c = { it, inst, x, y, z, yaw: yaw || 0, own: own ? 1 : 0, hx: x, hy: y, hz: z, mv: a.move, sp: a.speed, wait: Math.random() * 2, go: false, tx: x, ty: y, tz: z, gait: 0, hop: 0, run: 1,
      rad: Math.max(s[0], s[2]) / 8, ht: s[1] / 4, ph: Math.random() * 9, alt: 0, stuck: 0, deep: a.move === 'swim' && (it.id === 'fish' || !!a.aq && (a.aq.y === 'mid' || a.aq.y === 'bed')) };
    // what the way finder has to know about this body (see Nav): the same steps as foot(), its height, half of its width, how far its nose is
    c.no = { up: 1, dn: 3, hh: Math.min(3, Math.ceil(c.ht)), r: Math.min(2, Math.floor(Math.min(s[0], s[2]) / 8 + .25)), l: Math.min(c.rad * .8, 2.5) }; c.cr = clamp((s[0] + s[2]) / 20, .4, 3);
    if (c.mv === 'fly') c.alt = it.id === 'eagle' || it.id === 'dragon' ? 70 + Math.random() * 60 : c.rad < 1.2 && c.ht < .6 ? 2 + Math.random() * 5 : 22 + Math.random() * 40;
    if (a.surf && !own && this.w.T.site === 'sea') { c.surfer = 1; c.sf = -1; if (Math.random() < .8) { const sl = defSlots(it), pk = l => l[Math.floor(Math.random() * l.length)]; sl[1][0] = pk(SURF_HAIR); sl[2][0] = pk(SURF_SUIT); sl[3][0] = pk(SURF_BOARD); sl[4][0] = pk(SURF_SUIT.concat(SURF_BOARD)); c.inst = makeInst(it, 0, 0, 0, 0, sl); } }
    c.nid = 1 + Math.floor(Math.random() * 1073741823);   // its number: the same animal on every device when playing together (81_net.js) and in the next session
    c.eth = a && !a.aq ? Etho.of(it.id) : null;   // how it lives: the rules of its species (72_etho.js); water life has its own (72_aqua.js)
    this.list.push(c); return c;
  },
  // an "own" animal from the catalog or a pet: lives near the spot where it was settled
  adopt(it, x, y, z, yaw, slots) {
    const c = this.make(it, x, y, z, yaw, slots, true);
    if (c.mv === 'fly') c.y = y + Math.min(c.alt, 12);
    else if (c.mv === 'swim' && this.water(x, y, z)) { while (this.water(x, c.y + 1, z)) c.y++; c.y = Math.floor(c.y) + (c.deep ? -.5 - Math.max(0, c.ht - 1.25) : .88 - (it.meta.animal.aq && it.meta.animal.aq.o || 0)); c.hy = c.y; }   // onto the water surface
    Save.touch(); return c;
  },
  pack() { const out = []; for (const c of this.list) if (c.own) out.push([c.it.id, +c.hx.toFixed(1), +c.hy.toFixed(1), +c.hz.toFixed(1), +c.yaw.toFixed(2), c.inst.slots]); return out; },
  // pets of a new world: a cat in the living room, a dog at the porch, chickens in the garden
  starter(m, P) {
    if (!lifeOn(P, 'pet')) return;
    const L = id => { const it = Lib.byId[id]; return it && it.state === 2 && it.meta.animal ? it : null; }, ly = this.w.ly;
    const room = t => (m.rooms || []).find(r => r[0] === 0 && r[1] === t);
    // a free floor cell in a rectangle (a few attempts: the spot may be taken by furniture)
    const put = (id, x0, z0, x1, z1) => {
      const it = L(id); if (!it) return;
      // (on the floor of the home or on what stands on it, a duck on its pond: Spawn.life, 71_spawn.js)
      for (let t = 0; t < 30; t++) {
        const x = x0 + Math.floor(Math.random() * (x1 - x0 + 1)), z = z0 + Math.floor(Math.random() * (z1 - z0 + 1)), y = Spawn.life(it, x + .5, z + .5, { y: GY + ly });
        if (y != null && (it.meta.animal.move === 'swim' || y >= GY + ly && y <= GY + ly + 2)) { this.adopt(it, x + .5, y, z + .5, Math.random() * TAU); return; }
      }
    };
    const lv = room('living') || room('hall'); if (lv) put('pet_cat', m.ox + lv[2] + 3, m.oz + lv[3] + 3, m.ox + lv[4] - 3, m.oz + lv[5] - 3);
    // the dog gets a kennel next to the porch (it sleeps there at night). The kennel is set first and the dog after it: who appears
    // asks the world as it is made, so nothing of the home is put down where somebody already stands
    const sx = Math.floor(m.spawn.x), kn = L('pet_dog') && Lib.byId.dog_house, w = this.w; let den = null;
    if (kn && kn.state === 2) for (let t = 0; t < 40 && !den; t++) {
      const x = sx - 12 + Math.floor(Math.random() * 29), z = 4 + Math.floor(Math.random() * 14), y = Ground.drop(x, z, GY + ly + 2, 14), d = instDims(kn, 2);
      // (on the lawn, off the path to the door and off the driveway: the one rule of what is set down in a yard, 45_furnish.js)
      if (y != null && y === GY + ly && yardFree(w, m, y, x, z, d[0], d[2]) && w.canPlace(kn, x, y, z, 2, 0)) { w.addInst(makeInst(kn, x, y, z, 2)); den = [x + 2.5, z - 2]; Save.touch(); }
    }
    put('pet_dog', sx + 5, 8, sx + 12, 20);
    { const dog = den && this.list.find(c => c.it.id === 'pet_dog'); if (dog) { dog.hx = den[0]; dog.hz = den[1]; dog.den = 1; } }
    { const pd = this.w.lot && this.w.lot.meta.pond; if (pd) { for (let i = 0; i < 2; i++) put('duck', pd.x0 - 2, pd.z0 - 2, pd.x1 + 2, pd.z1 + 2); put('frog', pd.x0 - 2, pd.z0 - 2, pd.x1 + 2, pd.z1 + 2); } }
    if (P.garden && this.w.lot) for (let i = 0; i < 2; i++) put('chicken', 6, this.w.lot.sz - 16, 16, this.w.lot.sz - 6);
  },
  // ---- support and water ----
  loaded(x, z) { const c = this.w.cols.get(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4)); return !!c && c.ready; },
  water(x, y, z) { const id = this.w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return id !== 0 && this.w.transp[id] === 2; },
  // nothing under the feet of walker c: no floor within its step down at its own place (the cell under it is read first: one read for
  // all who stand on something). One that fell so keeps falling until it lands (c.fal): a cell lower the same floor is within a step
  hangs(c) {
    const X = Math.floor(c.x), Y = Math.floor(c.y + .01), Z = Math.floor(c.z); if (this.w.solid(X, Y - 1, Z)) return !!(c.fal = 0);
    const f = Nav.foot(c, c.x, c.z); return !!(c.fal = f === null || f < Y - c.no.dn || c.fal && f < c.y - .01 ? 1 : 0);
  },
  // after a reload: the animal keeps heading where it was heading, a flyer keeps its height
  aim(c, go, tx, ty, tz, alt) { if (alt != null && c.mv === 'fly') c.alt = alt; if (go && tx != null) { c.tx = tx; c.ty = ty; c.tz = tz; c.go = true; c.wait = 0; } },
  // ---- behaviour ----
  // time to sleep (its species' clock and the winter, see Etho.awake; the old rule for those without rules: the night)
  asleep(c) { return c.eth ? !Etho.awake(c) : Walk.night && !FAUNA_NIGHT[c.it.id]; },
  pickTarget(c, p) {
    const R = c.mv === 'fly' ? (c.alt > 12 ? 110 : 14) : c.own ? 26 : 34;
    let ax = c.hx, az = c.hz;
    const dp = Math.hypot(p.x - c.x, p.z - c.z), l = c.home;
    if (l || c.den) {   // home time: for the night (except the nocturnal ones) and now and then during the day
      if (this.asleep(c)) { if (Math.hypot(c.x - c.hx, c.z - c.hz) > 1.5 || (l && (FAUNA_HIDE[l.kind] || c.mv === 'fly') && !c.perch)) return this.goHome(c, 1); c.wait = 8; return; }
      if (l && Math.random() < .14) return this.goHome(c, 1);
    }
    c.perch = false; c.goHome = false;
    if (c.own && c.mv !== 'fly' && c.mv !== 'swim' && dp < 60 && dp > 6 && Math.abs(p.y - c.y) < 6 && Math.random() < (c.it.id === 'pet_dog' ? .7 : .3)) { ax = p.x; az = p.z; c.tx = ax + (Math.random() - .5) * 8; c.tz = az + (Math.random() - .5) * 8; }
    else if (c.eth && Etho.pick(c, p)) return;   // where its species goes: to graze, to a perch, after the leader (72_etho.js)
    else { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; c.tx = ax + Math.cos(a) * r; c.tz = az + Math.sin(a) * r; }
    if (c.mv === 'fly') { const T = this.w.T; c.ty = Math.max(T.at(c.tx, c.tz), WL) + c.alt * (.6 + Math.random() * .8); if (c.own) c.ty = Math.min(c.ty, c.hy + 30); }
    else if (c.deep) c.ty = c.y + (Math.random() - .5) * 4;
    c.go = true; c.run = 1; c.stuck = 0;
  },
  // head for the home: the door of a burrow, the nest of a bird, the kennel
  goHome(c, run) {
    const l = c.home; c.tx = c.hx; c.tz = c.hz; c.go = true; c.goHome = true; c.run = run; c.stuck = 0; c.perch = false;
    if (c.mv === 'fly') c.ty = c.hy + (l && FAUNA_HIDE[l.kind] ? 0 : 1.5);
  },
  // came home: hide inside (burrow, den, cave, hive...), sit on the nest or lie down next to it
  arrive(c) {
    const l = c.home, night = this.asleep(c); c.goHome = false;
    if (l && FAUNA_HIDE[l.kind]) { c.in = true; c.wait = c.run > 1 ? 5 + Math.random() * 6 : 4 + Math.random() * 10; }
    else if (c.mv === 'fly') { c.perch = true; c.x = c.hx; c.z = c.hz; c.y = c.hy; c.hop = 0; c.wait = night ? 15 : 5 + Math.random() * 12; }
    else c.wait = night ? 12 : 4 + Math.random() * 8;
    c.run = 1;
  },
  // ---- homes: settle the residents of the lairs around the player (new ones at the door, known ones where they were frozen) ----
  door(l) { const k = FAUNA_DOOR[l.kind] || 0; return { x: l.x + .5 + [1, 0, -1, 0][l.d] * k, y: l.y, z: l.z + .5 + [0, 1, 0, -1][l.d] * k }; },
  settle(p) {
    const R = Sim.r(Sim.R + 30);
    for (const l of this.w.T.lairs(p.x - R, p.z - R, p.x + R, p.z + R, [])) {
      if (!Sim.live(l.x, l.z, 20) || !this.loaded(l.x, l.z)) continue;
      const it = Lib.byId[l.sp]; if (!it || it.state !== 2 || !it.meta.animal || !this.on(lifeOf(it))) continue;
      if (!Etho.present(l.sp, Etho.bioAt(l.x, l.z))) continue;   // migrants are away for the winter
      let h = this.homes.get(l.key); if (!h) { h = { l, c: [], st: this.stash.get(l.key) || [] }; this.stash.delete(l.key); this.homes.set(l.key, h); }   // stash: where the residents were in the last session
      const mv = it.meta.animal.move, e = this.door(l), nest = l.top > l.y;
      for (let i = 0; i < l.n; i++) {
        if (h.c[i]) continue;
        let c; const s = h.st[i]; if (s && s[11]) continue; const rnd = RNG(((l.key % 2147483647) * 48271 + i * 7919 + this.w.T.s) >>> 0);   // a new resident: where it is follows from its home and number, the same on every device
        if (s) { if (!this.loaded(s[0], s[2])) continue; c = this.make(it, s[0], s[1], s[2], s[3], null, false); c.in = !!s[4]; c.perch = !!s[5]; if (c.in) c.wait = 2; else this.aim(c, s[6], s[7], s[8], s[9], s[10]); }
        // (a new one: where it appears follows from the world and from the animal — its water, its air, its floor: Spawn.life, 71_spawn.js)
        else if (mv === 'swim') { let x = l.wx + (rnd() - .5) * 5, z = l.wz + (rnd() - .5) * 5, y = Spawn.life(it, x, z); if (y == null) y = Spawn.life(it, x = l.wx, z = l.wz); if (y == null) continue; c = this.make(it, x, y, z, rnd() * TAU, null, false); }
        else if (mv === 'fly') { const x = l.x + .5 + (rnd() - .5) * 6, up = 4 + rnd() * 4, z = l.z + .5 + (rnd() - .5) * 6, y = Spawn.life(it, x, z, { y: nest ? l.top : l.y, alt: up }); if (y == null) continue; c = this.make(it, x, y, z, rnd() * TAU, null, false); }
        else {   // (no room at the first place by the door — a wall, a bush: a few more, each a little further out)
          let x, z, y = null; for (let t = 0; t < 6 && y == null; t++) { x = e.x + (rnd() - .5) * (6 + t * 2); z = e.z + (rnd() - .5) * (6 + t * 2); y = Spawn.life(it, x, z, { y: l.y }); }
          if (y == null) continue; c = this.make(it, x, y, z, rnd() * TAU, null, false);
        }
        c.home = l; c.hi = i; h.c[i] = c; h.st[i] = null; c.grp = l.key + 1;   // the residents of a home are one group (a herd, a pack, a colony)
        if (mv === 'swim') { c.hx = l.wx; c.hz = l.wz; }
        else if (mv === 'fly') { c.hx = nest ? l.x + .5 : e.x; c.hz = nest ? l.z + .5 : e.z; c.hy = nest ? l.top + 2 : l.y + 4.5; }
        else { c.hx = e.x; c.hy = e.y; c.hz = e.z; }
      }
    }
    if (this.homes.size > 700) for (const [k, h] of this.homes) { if (!h.c.some(Boolean)) this.homes.delete(k); if (this.homes.size <= 500) break; }
  },
  // a resident leaves its home for good (a dragon tamed by the player): the home stays empty, in this session and after a reload
  leave(c) { const h = c.home && this.homes.get(c.home.key); if (h) { h.c[c.hi] = null; h.st[c.hi] = [c.x, c.y, c.z, c.yaw, 0, 0, 0, c.x, c.y, c.z, c.alt || 0, 1]; } c.home = null; },
  // too far away: the animal is put aside, its home remembers where it stood
  stow(c) { const h = this.homes.get(c.home.key); if (h) { h.c[c.hi] = null; h.st[c.hi] = [c.x, c.y, c.z, c.yaw, c.in ? 1 : 0, c.perch ? 1 : 0, c.go ? 1 : 0, c.tx, c.ty, c.tz, c.alt]; } },
  step(c, dt, p) {
    if (c.lw) return Leash.step(c, dt);   // on a leash: it walks with whoever holds it (79_leash.js)
    p = Net.nearest(c, p);   // playing together: whoever of the players is the nearest
    const dpx = c.x - p.x, dpz = c.z - p.z, dp = Math.hypot(dpx, dpz), l = c.home;
    if (c.in) {   // inside the burrow: comes out when it is quiet (and it is not time to sleep)
      c.wait -= dt; if (c.wait <= 0 && dp > 15 && !this.asleep(c) && !Net.led(c)) { c.in = false; c.wait = .4 + Math.random(); c.go = false; c.em = null; }
      return;
    }
    if (c.surfer) return this.surf(c, dt);
    // a camel rests kneeling (by its oasis, at night) and gets up before it goes anywhere (the legs fold, see build/items/95_animals.mjs)
    if (c.it.id === 'camel') { const rest = !c.go && (c.wait > 5 || Walk.night && c.wait > 1); c.kn = clamp((c.kn || 0) + (rest ? .7 : -1.2) * dt, 0, 1); if (c.go && c.kn > 0) { c.gait = 0; return; } }
    // a way of vehicles is crossed, never lived on: one that stays on it (stands, eats, rests) walks off, and a new place to go is looked at (kerb)
    if (this.legs(c) && !Net.led(c)) {
      if (c.go) { if (c.tx !== c.kx || c.tz !== c.kz) { if (!c.goHome && (c.em == null || FAUNA_STAY[c.em])) this.kerb(c); c.kx = c.tx; c.kz = c.tz; } }
      else if ((c.kT = (c.kT || 0) - dt) <= 0) { c.kT = .6; if ((c.em == null || FAUNA_STAY[c.em]) && this.onWay(c.x, c.y, c.z) && this.offWay(c, c.x, c.z)) { c.em = null; c.go = true; c.run = 1.3; c.stuck = 0; c.nv = null; c.wait = 0; } }
    }
    // its species' ways (72_etho.js): flight, the hunt, the herd, a jump or a climb; true — it moved the animal itself this frame
    if (c.eth && Etho.step(c, dt, p)) return;
    // shy ones run away from the player (those without rules of their own)
    if (!c.eth && !c.own && dp < 13 && FAUNA_SHY[c.it.id] && c.run === 1 && c.mv !== 'swim') {
      // into the burrow if it is near and the player is not standing on it, otherwise simply away
      if (l && FAUNA_HIDE[l.kind] && c.mv !== 'fly' && Math.hypot(c.x - c.hx, c.z - c.hz) < 45 && Math.hypot(p.x - c.hx, p.z - c.hz) > 9) this.goHome(c, 1.8);
      else { const k = 34 / Math.max(1, dp); c.tx = c.x + dpx * k; c.tz = c.z + dpz * k; if (c.mv === 'fly') c.ty = c.y + 14; c.go = true; c.run = 1.8; c.stuck = 0; c.goHome = false; c.perch = false; }
    }
    if (!c.go) { c.wait -= dt; if (c.wait <= 0) { if (Net.led(c)) c.wait = .3; else this.pickTarget(c, p); } }   // (led: another device chooses where this one goes)
    let moving = false;
    if (c.go) {
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), v = c.sp * c.run;
      if (c.mv === 'fly') {
        const dy = c.ty - c.y, d3 = Math.hypot(d, dy);
        if (d3 < 2) { c.go = false; c.wait = c.alt > 12 ? 0 : Math.random() * 1.2; if (c.goHome) this.arrive(c); else if (c.eth) Etho.stop(c); }
        else {
          c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * (c.alt > 12 ? 2.2 : 6));
          const k = Math.min(d3, v * dt), hk = d / d3, nx = c.x + Math.sin(c.yaw) * k * hk, nz = c.z + Math.cos(c.yaw) * k * hk, ny = c.y + dy / d3 * k;
          if (!this.loaded(nx, nz)) { c.go = false; c.wait = .2; }
          else if (this.w.solid(Math.floor(nx), Math.floor(ny), Math.floor(nz)) || this.water(nx, ny, nz)) { c.ty = c.y + 10; c.y += dt * 8; if (++c.stuck > 40) { c.go = false; c.wait = .1; } }
          else { c.x = nx; c.y = ny; c.z = nz; moving = true; }
        }
      } else if (d < .7 || c.jam > .6 && d < c.cr + 2.6) { c.go = false; c.nv = null; c.wait = c.run > 1 ? .3 : 1.5 + Math.random() * 5; if (c.goHome) this.arrive(c); else if (c.eth) Etho.stop(c); }
      else {
        if (c.mv === 'swim') c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 7);
        const k = Math.min(d, v * dt), nx = c.x + Math.sin(c.yaw) * k, nz = c.z + Math.cos(c.yaw) * k;
        if (c.mv === 'swim') {
          const fish = c.deep, ny = fish ? c.y + clamp(c.ty - c.y, -dt * 2, dt * 2) : c.y;
          if (this.loaded(nx, nz) && this.water(nx + Math.sin(c.yaw) * c.rad, ny - (fish ? 0 : .6), nz + Math.cos(c.yaw) * c.rad) && (!fish || this.water(nx, ny + 1.2, nz))) { c.x = nx; c.z = nz; c.y = ny; moving = true; }
          else { c.go = false; c.wait = .4 + Math.random(); }
        } else {
          // on foot: straight while the way is free, around the obstacle when it is not (Nav.go finds the way over the voxels).
          // A step is taken from a floor: one with nothing under its feet (the ground blown or dug away as it ran) falls first, below.
          const r = c.no.l, g = !c.cl && this.hangs(c) ? 0 : Town.hit(c.x + dx / d * (k + r + 1.5), c.y + 1, c.z + dz / d * (k + r + 1.5)) && !Town.hit(c.x, c.y + 1, c.z) ? 2 : !c.nv && d < r + 1.5 && Nav.foot(c, c.x + dx / d * (k + r), c.z + dz / d * (k + r)) === null ? -1 : Nav.go(c, c.tx, c.tz, k, c.no);
          if (g === 2) { if (++c.stuck > 120) { c.go = false; c.wait = 1; } }   // a vehicle is right in front: let it pass
          else if (g < 0) { c.go = false; c.nv = null; c.wait = .3 + Math.random() * 1.5; if (c.goHome && d < 12) this.arrive(c); }   // no way further: this is as near as it gets
          else if (g > 0) { const fy = Nav.foot(c, c.x, c.z); if (fy !== null) Drop.feet(c, fy, dt); c.yaw = _turn(c.yaw, Math.atan2(c.nx, c.nz), dt * 9); moving = true; }
        }
      }
    }
    if (!moving && c.mv !== 'fly' && c.mv !== 'swim') {   // the floor was removed: fall (a climber holds on)
      let fy = Nav.foot(c, c.x, c.z); if (fy === null && !c.cl) fy = Nav.sink(c);
      if (fy !== null && fy < c.y) Drop.to(c, fy, dt);
    }
    c.gait += ((moving || (c.mv === 'fly' && c.alt > 0 && !c.perch) ? 1 : 0) - c.gait) * Math.min(1, dt * 9);
    c.hop = c.mv === 'hop' && moving ? Math.abs(Math.sin((Anim.t + c.ph) * 9)) * (c.it.id === 'frog' ? 1.8 : 1.1) : c.hop * Math.max(0, 1 - dt * 12);
    if (c.mv === 'fly' && c.alt < 12 && !c.perch) c.hop = Math.sin((Anim.t + c.ph) * 5) * .5;
  },
  // ---- a way of vehicles is crossed, never lived on (docs/ARCHITECTURE.md): every animal on legs, wild, stray or somebody's own ----
  legs(c) { return (c.mv === 'walk' || c.mv === 'hop') && !c.surfer && !c.in; },
  // is a body at (x, y, z) on a way of vehicles: over a cell of one (Ground.drive) and at its level (a cat on a balcony over the street is not)
  onWay(x, y, z) { return Ground.drive(x, z) && y - Ground.way(x, z, y) < 3; },
  // the nearest place off the ways of vehicles round (x, z) becomes where it goes; false: none within reach
  offWay(c, x, z) {
    for (let r = 2; r <= 18; r += 2) for (let k = 0, a0 = Etho.rnd(c) * TAU; k < 8; k++) { const a = a0 + k * TAU / 8, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (this.loaded(qx, qz) && !Ground.drive(qx, qz)) { c.tx = qx; c.tz = qz; return true; } }
    return false;
  },
  // A new place to go, whoever chose it (the wandering, the rules of its species, its owner): never a place on a way of vehicles, and
  // two half minutes of three (its mood, the same for every choice it makes in that time: a stalk aims anew four times a second) not
  // one across a way either: it goes as far as its own side reaches and stays there. In the third it does cross: a place across the
  // way is taken, and a place on the way becomes the ground beyond it. A driver who waits for a dog to cross is a sight worth keeping
  // (FAUNA_CROSS: how often); a street where the animals live was not. So a road is crossed now
  // and then and for a reason, as animals do (road surface avoidance, Jaeger et al. 2005), and nobody stands, eats or sleeps on one.
  // Not looked at: the way home (a home never stands on a way) and what is a reaction, not a place: flight, a hunt, a jump.
  kerb(c) {
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, on0 = Ground.drive(c.x, c.z), end = Ground.drive(c.tx, c.tz); let off = !on0, lx = c.x, lz = c.z, cross = false;
    for (let s = 2; s < d && !cross; s += 2) { const x = c.x + ux * s, z = c.z + uz * s; if (Ground.drive(x, z)) cross = off; else { off = true; lx = x; lz = z; } }
    if (!cross && !end) return;
    if (_eh(c.nid, Math.floor(Etho.t / 30)) < FAUNA_CROSS) {   // in the mood to cross: a place on the way becomes the first ground beyond it, straight on
      if (!end) return;
      for (let s = d + 2; s < d + 60; s += 2) { const x = c.x + ux * s, z = c.z + uz * s; if (!this.loaded(x, z)) break; if (!Ground.drive(x, z)) { c.tx = c.x + ux * (s + 2); c.tz = c.z + uz * (s + 2); if (Ground.drive(c.tx, c.tz)) { c.tx = x; c.tz = z; } return; } }
    }
    if (off) { c.tx = lx; c.tz = lz; if (Math.hypot(lx - c.x, lz - c.z) < 2) { c.go = false; c.wait = 1 + Etho.rnd(c) * 4; } }   // as far as its own side reaches
    else this.offWay(c, c.x, c.z);   // (it stands on the way and so does all of the line: off to the nearest side)
  },
  // a vehicle is waiting for this animal to get off the road: it trots away to the side it is nearer to
  shoo(c, x, z, yaw) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), side = (c.x - x) * fz - (c.z - z) * fx >= 0 ? 1 : -1;
    if (c.lg) { c.ax += fz * side * 3; c.az -= fx * side * 3; return; }   // a legend steps off the road and goes on its way (72_legend.js)
    c.tx = c.x + fz * side * 24 + fx * 5; c.tz = c.z - fx * side * 24 + fz * 5; c.go = true; c.run = 1.8; c.goHome = false; c.perch = false; c.nv = null; c.wait = 0; c.stuck = 0;
  },
  // ---- surfers (the sea with a beach) ----
  // The waves are the real ones of the sea (23_sea.js), so a surfer sits exactly on the drawn surface: lies on the board at the line-up
  // beyond the breakers looking out to sea, catches a tall wave of a set as its crest arrives, stands up and rides along it towards
  // the beach, and where it has broken lies down again and paddles back.
  surf(c, dt) {
    this.w.T.at(c.x, c.z);   // sets WL to the water level of this place
    const t = Render.time, deep = (x, z, d) => this.loaded(x, z) && this.water(x, WL - d, z), W = Sea.wv[0], o = this._so || (this._so = [0, 0]);
    if (c.sf < 0) {   // the line-up: where the water is about 3 m deep, straight towards the beach (−z) or out from it
      let z = c.z, n = 0; c.y = WL - .12;
      if (deep(c.x, z, 15)) while (n++ < 70 && deep(c.x, z - 2, 15)) z -= 2; else while (n++ < 60 && this.loaded(c.x, z + 2) && !deep(c.x, z, 15)) z += 2;
      c.hx = c.x; c.hz = z + 4; c.sf = 0; c.yaw = 0;
    }
    if (!c.lie) { const it = Lib.byId.surfer_lie; c.lie = it && it.state === 2 ? makeInst(it, 0, 0, 0, 0, c.inst.slots) : c.inst; }
    let moving = false;
    if (c.sf === 2) {   // riding: z follows the crest, x runs along it
      if (!deep(c.x + c.dir * 4, c.z, 2)) c.dir = -c.dir;
      c.x += c.dir * c.sp * dt; c.z += clamp((c.row + .04 - Sea.row(c.x, c.z)) * TAU / W.kz, -dt * 40, dt * 40);   // a step of Newton's method onto the crest line
      c.yaw = _turn(c.yaw, Math.atan2(c.dir * c.sp, -W.om / Math.hypot(W.kx, W.kz)), dt * 4); c.hop = .3 + .08 * Math.sin((t + c.ph) * 5);
      if (!deep(c.x, c.z - 3, 3) || Sea.h(c.x, c.z) < 1.2 || (c.rt -= dt) < 0) { c.sf = 0; c.hx += (Math.random() - .5) * 30; c.wait = 1; }   // the shallows, or the wave has died: off it
    } else {
      c.hop = .05 * Math.sin((t + c.ph) * 2.2);
      if (c.sf === 0) {   // paddling to the line-up
        const dx = c.hx - c.x, dz = c.hz - c.z, d = Math.hypot(dx, dz);
        if ((c.wait -= dt) > 0) ;
        else if (d < 1.5) c.sf = 1;
        else {
          c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 2.5);
          const k = Math.min(d, c.sp * .55 * dt), nx = c.x + Math.sin(c.yaw) * k, nz = c.z + Math.cos(c.yaw) * k;
          if (deep(nx, nz, 1)) { c.x = nx; c.z = nz; moving = true; } else { c.hx = c.x; c.hz = c.z; c.sf = 1; }
        }
      } else {   // waiting for a tall wave, the nose of the board out to sea
        c.yaw = _turn(c.yaw, 0, dt * 1.5);
        const u = Sea.row(c.x, c.z), row = Math.ceil(u); Sea.h(c.x, c.z, o);
        if (row - u < .1 && o[0] > .42 && !Walk.night && deep(c.x, c.z - 6, 3)) { c.sf = 2; c.row = row; c.dir = Math.random() < .5 ? -1 : 1; c.rt = 40; }
      }
    }
    c.y += (WL - .12 + Sea.lift(c.x, c.z) - c.y) * Math.min(1, dt * 14);   // on the water, whatever its height here
    c.gait += ((moving ? 1 : 0) - c.gait) * Math.min(1, dt * 6);
  },
  // ---- wild ones: spawning around the player by biome ----
  tagAt(x, z) {
    const w = this.w, T = w.T, lot = w.lot;
    if (x > -6 && z > -6 && x < lot.sx + 6 && z < lot.sz + 6) return null;                                  // on the home lot: only own animals
    const h = T.at(x, z);
    if (T.pool) return null;
    if (h < WL - 1) return T.site === 'sea' && z > T.coast(x) - 4 ? 'sea' : 'lake';
    if (T.flat > .5) { if (z >= 0 && z < SLOT && T.built(Math.floor(x / SLOT))) return null; return 'town'; }
    if (T.sand) return T.site === 'sea' ? 'sea' : 'lake';
    if (T.m > .3) return 'mountain';
    if (T.b === 2 || T.b === 6) return 'desert';
    if (T.b === 1) return 'snow';
    return T.f > .45 || T.b === 3 || T.b === 4 || T.b === 7 || T.b === 8 ? 'forest' : 'meadow';
  },
  spawn(p) {
    if (!this.kinds) { this.kinds = {}; for (const it of Lib.items) { const a = it.meta && it.meta.animal; if (a && it.state === 2) for (const b of a.biome) if (b !== 'home') (this.kinds[b] || (this.kinds[b] = [])).push(it); } }
    // a point 50–115 cells away, preferably not right in front of the eyes
    let x = 0, z = 0, ok = false;
    for (let t = 0; t < 5 && !ok; t++) { const a = Math.random() * TAU, r = 50 + Math.random() * 65; x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; const fwd = Math.sin(p.yaw) * Math.cos(a) + Math.cos(p.yaw) * Math.sin(a); ok = this.loaded(x, z) && (fwd < .35 || r > 95); }
    if (!ok) return;
    const tag = this.tagAt(x, z); if (!tag) return;
    const wet = this.w.T.h < WL - 1, list = (this.kinds[tag] || []).filter(it => { const m = it.meta.animal.move; return this.on(lifeOf(it)) && lifeOf(it) !== 'alien' && !FAUNA_TALE.has(it.id) && (tag === 'town' || tag === 'desert' && it.id !== 'camel' || !FAUNA_HOMED[it.id]) && (m === 'fly' || (wet ? m === 'swim' : m !== 'swim')); });
    if (!list.length) return;
    let it = null; for (let t = 0; t < 6 && !it; t++) { const c = list[Math.floor(Math.random() * list.length)]; if (Math.random() < (FAUNA_RARE[c.id] || 1)) it = c; }
    if (!it) return;
    const surf = it.meta.animal.surf; if (surf && (Walk.night || this.w.T.site !== 'sea')) return;
    let same = 0; for (const c of this.list) if (c.it === it && !c.own) same++; if (same >= (surf ? 3 : /^(walk|hop)$/.test(it.meta.animal.move) ? FAUNA_KIND : 5)) return;   // no crowds of one species
    // visitors and fairy-tale creatures stay a rare sight: a few of each category around the player at most
    const kd = lifeOf(it); if ((kd === 'alien' || kd === 'magic') && this.list.reduce((k, c) => k + (!c.own && lifeOf(c.it) === kd ? 1 : 0), 0) >= 4) return;
    if (!Etho.present(it.id, this.w.T.b)) return;   // insects and migrants are away in winter
    const mv = it.meta.animal.move, n = 1 + Math.floor(Math.random() * (FAUNA_GROUP[it.id] || 1)); let g0 = null;
    for (let i = 0; i < n && this.n < FAUNA_MAX; i++) {
      const sx = x + (i ? (Math.random() - .5) * 12 : 0), sz = z + (i ? (Math.random() - .5) * 12 : 0); if (!this.loaded(sx, sz)) continue;
      // its water, its air or its floor at this very place (Spawn.life, 71_spawn.js); a low flyer comes at its own height
      const air = mv === 'fly' ? 10 + Math.random() * 20 : 0, y = Spawn.life(it, sx, sz, mv === 'fly' ? { alt: air } : mv === 'swim' && it.id === 'fish' ? { deep: 2.5 } : null); if (y == null) continue;
      const c = this.make(it, sx, y, sz, Math.random() * TAU, null, false); if (mv === 'fly' && c.alt < 12) c.y = y - air + c.alt;
      if (!g0) g0 = c; c.grp = -g0.nid; c.lead = g0;   // those who came together are a group, the first one leads
      this.n++;
    }
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf) return;
    const ready = Lib.done && Lib.loaded >= Lib.total;
    // those who were here in the last session: own ones at once, the others as soon as the ground under them is loaded
    if (this.pending && ready) {
      this.pending = this.pending.filter(s => {
        const it = Lib.byId[s.sp], own = s.fl & 1; if (!it || it.state !== 2 || !it.meta.animal || !(own || this.on(lifeOf(it)))) return false;
        if (!own && lifeOf(it) === 'alien') return false;   // aliens no longer walk about (since v276 they only fly at night, 79_ufo.js): a wild one from an older save is gone
        if (!own && !(s.fl & 8) && !this.loaded(s.x, s.z)) return Math.hypot(s.x - p.x, s.z - p.z) < 185;
        const c = this.make(it, s.x, s.y, s.z, s.yaw, s.sl ? JSON.parse(s.sl) : null, own); if (s.id > 0) c.nid = s.id;
        if (s.hx != null) { c.hx = s.hx; c.hy = s.hy; c.hz = s.hz; } if (s.fl & 2) c.den = 1; this.aim(c, s.fl & 4, s.tx, s.ty, s.tz, s.alt); if (s.fl & 8) Drive.back = c;
        return false;
      });
      if (!this.pending.length) this.pending = null;
    }
    let n = 0; const wild = this.wild();
    Etho.frame(dt, p);
    Aqua.update(dt, p, ready && w.inf && this.on('wild'));
    Legend.update(dt, p, ready && w.inf && this.on('magic'));
    Night.update(dt, p, ready && w.inf && this.on('wild'));   // fireflies, bats, owls (72_night.js)
    Nest.update(dt, p, ready && w.inf && this.on('wild'));    // nests, eggs, chicks (72_nest.js)
    Bloom.update(dt, p, ready && w.inf && this.on('wild'));    // bees between the hives and the bloom, butterflies over the fields (79_bloom.js)
    Farm.update(dt, p, ready && w.inf);    // the farming year: fields made again as they change, the combine and the tractors (79_farm.js)
    if (!wild && this.homes.size) this.homes.clear();
    const e = Sim.eye(p);   // where the animals are made and dropped: the player, or the middle of the big map (Sim.E)
    this.hT -= dt; if (this.hT <= 0 && ready && wild && (!w.readyAt || w.readyAt(e.x - 280, e.z - 280, e.x + 280, e.z + 280))) { this.hT = Sim.E ? .4 : 1; this.settle(e); }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i]; if (c.aq || c.lg || c.ufo || c.ext || c.hd) continue;   // hd: an animal of a pen or of a wild herd, moved by its flock (79_pen.js, 72_herd.js); water life: placed by Aqua; legends: by Legend; carried by a flying saucer: by Ufo (79_ufo.js)
      if (c.gone && !c.own) { if (c.home) this.stow(c); this.list.splice(i, 1); continue; }   // caught by a predator, or away for the winter
      const d = Math.hypot(c.x - e.x, c.z - e.z);
      if (c.home) { if (d > Sim.r(Sim.R + 150) || !this.loaded(c.x, c.z)) { this.stow(c); this.list.splice(i, 1); continue; } }
      else if (!c.own) { if (d > Sim.r(185) || !this.loaded(c.x, c.z)) { this.list.splice(i, 1); continue; } n++; }
      else if (!this.loaded(c.x, c.z)) continue;
      if (!Sim.live(c.x, c.z)) { c.frozen = true; continue; }   // outside the simulation radius: frozen until the player comes closer
      c.frozen = false; this.step(c, dt, p);
    }
    this.n = n;
    this.spT -= dt;
    if (this.spT <= 0 && ready) { this.spT = .6; if (this.wild() && n < FAUNA_MAX && (!w.readyAt || w.readyAt(e.x - 120, e.z - 120, e.x + 120, e.z + 120))) this.spawn(e); }
  },
  // ---- drawing ----
  // pass 1: the see-through parts (a ghost's sheet, a saucer's dome) after the rest of the world
  draw(cam, pass = 0) {
    if (!this.list.length) return;
    const t0 = Anim.t, e = cam.eye;
    for (const c of this.list) {
      const r = Math.max(c.rad, c.ht) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]);
      if (c.in || pass && !c.it.model.see) continue; const sh = Vis.see(c, d, cam, c.vis || 70 + c.rad * 45);   // the one law of sight (71_vis.js); the limit is still the budget of this loop (vis.own)
      if (!sh || !cam.boxVisible(c.x - r, c.y - 1, c.z - r, c.x + r, c.y + c.ht + 2, c.z + r)) continue;
      const I = c.surfer && c.sf !== 2 && c.lie || c.inst, M = I.M, s = c.it.model.size, cs = Math.cos(c.yaw) * .25, sn = Math.sin(c.yaw) * .25, hx = s[0] / 2, hz = s[2] / 2;
      M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = 0; M[5] = .25; M[6] = 0; M[7] = 0; M[8] = sn; M[9] = 0; M[10] = cs; M[11] = 0;
      M[12] = c.x - (cs * hx + sn * hz); M[13] = c.y + c.hop + (c.mv !== 'swim' || c.surfer || c.aq || c.lg ? 0 : c.deep ? Sea.h(c.x, c.z) * Sea.fade(WL - c.y) : Sea.lift(c.x, c.z)); M[14] = c.z - (-sn * hx + cs * hz); M[15] = 1;
      const pa = (c.pit || 0) + (c.nod || 0);
      if (pa) {   // nose up or down (leaps, dives, up-ending; a pet on the leash sniffing or sitting, 79_leash.js): a turn around the middle of the body
        const cp = Math.cos(pa), sp = Math.sin(pa), hy = s[1] / 2;
        M[4] = -sn * sp; M[5] = .25 * cp; M[6] = -cs * sp; M[8] = sn * cp; M[9] = .25 * sp; M[10] = cs * cp;
        M[12] = c.x - (M[0] * hx + M[4] * hy + M[8] * hz); M[13] = c.y + hy * .25 - (M[5] * hy + M[9] * hz); M[14] = c.z - (M[2] * hx + M[6] * hy + M[10] * hz);
      }
      if (c.kn) { const k = c.kn * c.kn * (3 - 2 * c.kn); M[13] -= k * CAMEL_KNEEL; I.act = k; }   // a resting camel (step)
      if (c.sq > .01) {   // rolled up (a hedgehog): lower and shorter, about the middle of its footprint
        const ky = 1 - .4 * c.sq, kz = 1 - .3 * c.sq, cx = M[0] * hx + M[8] * hz, cz = M[2] * hx + M[10] * hz;
        M[4] *= ky; M[5] *= ky; M[6] *= ky; M[8] *= kz; M[9] *= kz; M[10] *= kz;
        M[12] += cx - (M[0] * hx + M[8] * hz); M[14] += cz - (M[2] * hx + M[10] * hz);
      }
      if (c.lie > .01) M[13] -= c.lie * c.ht * .2;   // lying down: lower to the ground (Etho rest, chewing the cud, basking)
      I.gait = c.gait; Anim.t = c.aq || c.lg || c.ext ? c.at : t0 + c.ph; if (!pass) Shade.rec(I); if (sh < 1) Vis.put(sh, pass); drawInst(I, pass); if (sh < 1) Vis.put(1);
    }
    Anim.t = t0;
  },
  // ---- tapping: a ray against the "balls" of the creatures ----
  pick(o, d, maxT) {
    let best = null, bt = maxT;
    for (const c of this.list) {
      if (c.in) continue;
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { crt: best, t: bt } : null;
  },
  tap(c, mode) {
    if (c.hd && c.hd.tap) return c.hd.tap(c, mode);   // a pen or a wild herd answers for its animals
    const nm = (c.it.meta.emoji || '🐾') + ' ' + c.it.name;
    if (mode === 'del') {
      if (c.own) { this.list.splice(this.list.indexOf(c), 1); Sfx.play('break', c); Save.touch(); toast(tr('{0} — отпущен на волю', '{0} — set free', nm)); }
      else if (c.lg) return Legend.tap(c, mode);
      else if (c.aq || c.ext) { if (c.aq) Aqua.spook(c.aq, Walk.p); toast(tr('{0} — кыш!', '{0} — shoo!', nm)); }
      else { c.tx = c.x + (c.x - Walk.p.x) * 4; c.tz = c.z + (c.z - Walk.p.z) * 4; c.go = true; c.run = 1.8; toast(tr('{0} — кыш!', '{0} — shoo!', nm)); }
      return;
    }
    if (c.lg) return Legend.tap(c, mode);
    if (c.it.id === 'dragon' && !c.own && !Drive.dr.tame) return Drive.tame(c);   // the first dragon the player touches becomes theirs
    Sfx.animal(c.it.id, c); c.go = false; c.wait = 1.5; if (!c.aq && !c.ext) c.yaw = Math.atan2(Walk.p.x - c.x, Walk.p.z - c.z);
    toast(nm + (FAUNA_SAY[c.it.id] ? ': ' + FAUNA_SAY[c.it.id] : '') + (c.own ? ' ❤️' : ''), 1600);
  },
};

// ---- between sessions (see Ent) ----
// 'fauna': own animals and the ambient ones around the player. fl: 1 — own, 2 — has a kennel, 4 — on the way to (tx, ty, tz), 8 — a dragon the player was riding; alt — the height a flyer keeps; hx, hy, hz — the spot it lives around; sl — custom colours of own ones
Ent.reg('fauna', { v: 2, q: { x: 8, y: 8, z: 8, yaw: 40, hx: 2, hy: 2, hz: 2, tx: 2, ty: 2, tz: 2 },
  save() {
    const out = (Fauna.pending || []).slice();
    // a dragon the player rides right now is out of the list (see Drive.mount): it is saved where it flies, fl 8 puts the player back on it
    { const u = Walk.ride, c = u && u.fa; if (c && !Net.pk) out.push({ sp: 'dragon', x: u.x, y: u.y, z: u.z, yaw: _ang(u.yaw), fl: c.own | 8, tx: u.x, ty: u.y, tz: u.z, alt: c.alt, hx: c.hx, hy: c.hy, hz: c.hz, sl: c.own && c.inst.slots ? JSON.stringify(c.inst.slots) : '' }); }
    for (const c of Fauna.list) if (!c.home && !c.aq && !c.lg && !c.ext && !c.hd) out.push({ id: c.nid, sp: c.it.id, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw), fl: c.own | (c.den ? 2 : 0) | (c.go ? 4 : 0), tx: c.tx, ty: c.ty, tz: c.tz, alt: c.alt, hx: c.hx, hy: c.hy, hz: c.hz, sl: c.own && c.inst.slots ? JSON.stringify(c.inst.slots) : '' });
    return out;
  },
  load(rows, v) { if (v) Fauna.pending = rows.length ? rows : null; },   // v = 0: a save made before Ent, the own animals come from its old list
});
// 'lairs': the residents of the animal homes. The home is a cell of the lair grid of the generator (gx, gz) and follows from the seed together with the species,
// i — the number of the resident, fl: 1 — inside the home, 2 — sitting on the nest, 4 — on the way to (tx, ty, tz), 8 — left with the player for good (a tamed dragon); alt — the height a flyer keeps. Homes that were not visited yet are simply not here.
Ent.reg('lairs', { v: 2, q: { x: 8, y: 8, z: 8, yaw: 40, tx: 2, ty: 2, tz: 2 },
  save() {
    const out = [], row = (key, i, s) => out.push({ gx: Math.floor(key / 65536) - 32768, gz: key % 65536 - 32768, i, x: s[0], y: s[1], z: s[2], yaw: _ang(s[3]), fl: (s[4] ? 1 : 0) | (s[5] ? 2 : 0) | (s[6] ? 4 : 0) | (s[11] ? 8 : 0), tx: s[7], ty: s[8], tz: s[9], alt: s[10] });
    for (const [key, h] of Fauna.homes) for (let i = 0; i < h.l.n; i++) { const c = h.c[i], s = h.st[i]; if (c) row(key, i, [c.x, c.y, c.z, c.yaw, c.in, c.perch, c.go, c.tx, c.ty, c.tz, c.alt]); else if (s) row(key, i, s); }
    for (const [key, st] of Fauna.stash) st.forEach((s, i) => { if (s) row(key, i, s); });
    return out;
  },
  load(rows) {
    for (const r of rows) { const key = (r.gx + 32768) * 65536 + r.gz + 32768; let st = Fauna.stash.get(key); if (!st) Fauna.stash.set(key, st = []); st[r.i] = [r.x, r.y, r.z, r.yaw, r.fl & 1, r.fl & 2, r.fl & 4, r.tx, r.ty, r.tz, r.alt, r.fl & 8]; }
  },
});
