// ---------- ethology: every species lives by the rules of the real animal ----------
// A life is a combination of small rule sets, one per aspect of it. A species names its rules in one line of words (ETHO), the words
// switch them on, and the rules are shared by all who name them:
//   clock   day · night · dusk · any             when it is up: diurnal, nocturnal, crepuscular (dawn and dusk, a rest at noon), naps round the clock
//   food    graze · browse · forage · root · peck · nectar · scav · bask · hunt · chase
//           (graze: head down on the grass · browse: leaves of bushes and trees at head height · forage/root: nose down, short zigzags ·
//            peck: quick hops and pecks · nectar: flower to flower · scav: after people · bask: long rests in the sun ·
//            hunt: stalks its prey, then a sprint that sometimes ends with a catch · chase: runs after it for the fun, never catches)
//   group   solo · pair · herd · pack · flock · colony   (the members keep together and follow their leader, a pack hunts together)
//   flight  flee:bolt|zig|freeze|curl|climb|dive|fly|hole|stand|bunch|none, fidN — the flight initiation distance in cells
//           (bolt: straight away · zig: zigzags like a hare · freeze: still while it may be unseen · curl: rolls into a ball ·
//            climb: up a tree, a fence, a roof · dive: into the water · fly: takes off · hole: into its burrow ·
//            stand: faces it and charges when pressed · bunch: the herd closes up and runs as one)
//   people  wary · curious · bold · tame          the distance shrinks for curious and bold ones, a running or riding person scares from further
//   cars    cars:freeze (caught in the headlights at night) · cars:flee · cars:ignore
//   alarm   alarm:tail|thump|chatter|bark|chirp|hiss|cluck|howl|snort|bleat — warns its group at once, and other prey that hears it grows watchful
//   web     prey:a,b — what it hunts or chases; the predators of a species follow from these lists (one source of truth)
//   home    rangeN — the radius it roams around its home · terr — drives others of its kind out of it
//   year    hib — winters asleep · mig, ins — away in winter (insects too) · rut — autumn bellows of the males · court — spring song
//   body    agile:ju,jd,cl — jumps ju cells up and jd down, cl 1 climbs trees: its way is planned in 3D over the voxels (Etho.reach)
//   rest    sleep:home|perch|ground|roost · chew — ruminates lying down at noon · soar — circles on the thermals
// The world clock (Life.T, Life.h), the voxels around and the creature's own number decide everything; what it is busy with now is a few
// fields on the creature (c.em and the like), nothing else is stored. Thinking runs four times a second for each animal near the player.
// The year: Etho.year() — ETHO_YEAR days (spring, summer, autumn, winter); nests, fields and flowers follow the same calendar.
const ETHO_YEAR = 8;   // days in the year of the world (Life.T is in hours)
// Distances are game cells (20 cm) and a little shorter than in nature: the whole simulated circle is ~34 m.
const ETHO = {
  pet_cat: 'dusk hunt solo terr tame fid5 flee:climb agile:7,12,1 sleep:perch prey:sparrow,pigeon,butterfly alarm:hiss range30',
  pet_dog: 'day chase pack tame fid0 flee:none prey:pet_cat,squirrel,rabbit,pigeon,sparrow,chicken,deer sleep:home range40',
  cow: 'day graze herd curious fid6 flee:bunch cars:ignore sleep:ground chew range40',
  horse: 'day graze herd wary fid12 flee:bolt alarm:snort sleep:ground range50',
  sheep: 'day graze flock wary fid12 flee:bunch alarm:bleat sleep:ground chew range35',
  goat: 'day browse herd curious fid5 flee:climb agile:6,8,0 sleep:ground chew range40',
  pig: 'day root herd curious fid6 flee:bolt sleep:ground range30',
  chicken: 'day peck flock wary fid6 flee:bolt alarm:cluck sleep:roost range20',
  swan: 'day graze pair terr wary fid8 flee:stand alarm:hiss range40',
  deer: 'dusk graze browse herd wary fid40 flee:bolt alarm:tail cars:freeze rut chew range60',
  fox: 'night hunt solo terr wary fid24 flee:bolt alarm:bark prey:rabbit,chicken,squirrel,hedgehog range60',
  wolf: 'dusk hunt pack wary fid30 flee:bolt alarm:howl prey:deer,sheep,goat,rabbit,pig range120',
  bear: 'dusk forage browse solo curious fid14 flee:stand hib range80',
  rabbit: 'dusk graze colony wary fid14 flee:zig freeze alarm:thump range20',
  squirrel: 'day forage solo wary fid10 flee:climb agile:5,14,1 alarm:chatter sleep:perch range30',
  hedgehog: 'night forage solo wary fid6 flee:curl hib range30',
  frog: 'night forage colony wary fid6 flee:dive hib court range12',
  sparrow: 'day peck flock wary fid8 flee:fly alarm:chirp sleep:roost court range30',
  pigeon: 'day peck flock bold fid4 flee:fly sleep:roost range40',
  eagle: 'day hunt solo wary fid40 flee:fly soar prey:rabbit,squirrel,hedgehog range200',
  seagull: 'day scav flock bold fid6 flee:fly soar range120',
  butterfly: 'day nectar solo wary fid3 flee:fly ins range20',
  bee: 'day nectar colony tame fid0 flee:none ins range40',
  camel: 'day browse herd tame fid4 flee:none sleep:ground chew range60',
  penguin: 'any forage colony curious fid6 flee:dive range30',
  crab: 'night forage colony wary fid8 flee:hole range15',
  turtle: 'day bask solo wary fid10 flee:dive range25',
  // night life of 72_night.js (owls and bats are placed by the clock there; these lines are their rules for the web and the clock)
  owl: 'night hunt solo wary fid10 flee:fly sleep:perch prey:rabbit,hedgehog range120',
  bat: 'night hunt colony tame fid0 flee:none prey:butterfly sleep:roost range150',
};
// per kind of call: how far it is heard (cells) and its sound (null: seen, not heard — the white tail of a deer)
const ETHO_CALL = { tail: 30, thump: 22, chatter: 36, bark: 46, chirp: 30, hiss: 14, cluck: 26, howl: 140, snort: 30, bleat: 34, bellow: 90, croak: 40, song: 36 };
// how close the members of a group keep to their leader, and how a hunter of this kind ends a hunt: [stalk to, sprint for (s), catch chance]
const ETHO_GRP = { solo: 0, pair: 5, herd: 12, pack: 16, flock: 9, colony: 22 };
const ETHO_HUNT = { pet_cat: [5, 2.5, .3, 22], fox: [8, 3, .35, 40], wolf: [18, 12, .45, 70], eagle: [26, 4, .45, 90], owl: [10, 2.5, .4, 40], bat: [6, 1.5, .5, 20], pet_dog: [0, 6, 0, 36] };
const _eh = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const Etho = {
  P: {}, preds: null, al: [], t: 0, pv: 0, left: 1, plans: 0, pT: 0,
  reset() { this.al = []; this.t = 0; this.pv = 0; this._px = null; this.pT = 0; },
  // the rules of a species, parsed once: null — it has none (it keeps the plain wandering of Fauna)
  of(id) {
    if (id in this.P) return this.P[id];
    const s = ETHO[id]; if (!s) return this.P[id] = null;
    const e = { id, clk: 'day', food: [], soc: 'solo', att: 'wary', flee: 'bolt', fid: 10, cars: 'flee', alarm: null, prey: [], range: 40, terr: 0, hib: 0, mig: 0, rut: 0, court: 0, agile: null, sleep: 'home', freeze: 0, chew: 0, soar: 0 };
    for (const w of s.split(' ')) {
      const [k, v] = w.split(':');
      if (/^(day|night|dusk|any)$/.test(w)) e.clk = w;
      else if (/^(graze|browse|forage|root|peck|nectar|scav|bask|hunt|chase)$/.test(w)) e.food.push(w);
      else if (w in ETHO_GRP) e.soc = w;
      else if (/^(wary|curious|bold|tame)$/.test(w)) e.att = w;
      else if (k === 'flee') e.flee = v;
      else if (k === 'cars') e.cars = v;
      else if (k === 'alarm') e.alarm = v;
      else if (k === 'prey') e.prey = v.split(',');
      else if (k === 'sleep') e.sleep = v;
      else if (k === 'agile') { const a = v.split(',').map(Number); e.agile = { ju: a[0], jd: a[1], cl: a[2] }; }
      else if (/^fid\d+$/.test(w)) e.fid = +w.slice(3);
      else if (/^range\d+$/.test(w)) e.range = +w.slice(5);
      else if (w === 'ins') e.mig = e.ins = 1;
      else if (w in e) e[w] = 1;
    }
    e.hunt = e.food.includes('hunt') ? 1 : e.food.includes('chase') ? 2 : 0;
    return this.P[id] = e;
  },
  // who hunts this species (from the prey lists)
  predsOf(id) {
    if (!this.preds) { this.preds = {}; for (const k in ETHO) for (const q of this.of(k).prey) (this.preds[q] || (this.preds[q] = [])).push(k); }
    return this.preds[id] || null;
  },
  eats(c, q) { const e = c.eth; return !!e && e.prey.includes(q.it.id); },

  // ---- the year: one calendar for the animals, the nests and the fields ----
  // ph — 0..1 through the year (0 = the first day of spring), s — the season (0 spring, 1 summer, 2 autumn, 3 winter), d — the day of the year
  year(T) { const D = (T == null ? Life.T : T) / 24, ph = (D / ETHO_YEAR % 1 + 1) % 1; return { ph, s: Math.floor(ph * 4), d: Math.floor(ph * ETHO_YEAR), n: ETHO_YEAR }; },
  // is it the cold time here? Hot biomes (desert, tropic, savanna) know no winter, snow has a long one
  cold(b, T) { if (b === 2 || b === 3 || b === 6) return false; const y = this.year(T); return y.s === 3 || b === 1 && (y.ph > .68 || y.ph < .1); },
  // the biome of the place an animal lives (its home): computed once
  bio(c) { if (c.cb == null) c.cb = this.bioAt(c.hx, c.hz); return c.cb; },
  bioAt(x, z) { const T = Fauna.w && Fauna.w.T; if (!T) return 0; const wl = WL; T.at(x, z); const b = T.b | 0; WL = wl; return b; },
  // a species is around at all now (migrants and insects are away in winter)? b — the biome there
  present(id, b) { const e = this.of(id); return !e || !e.mig || !this.cold(b); },
  // is the animal up now? Its clock, a little shifted for each one, and the winter sleep
  awake(c, h) {
    const e = c.eth; if (!e) return !Walk.night;
    if (e.hib && this.cold(this.bio(c))) return false;
    h = h == null ? Life.h : h; h = (h + (_eh(c.nid, 7) - .5) * 1.2 + 24) % 24;
    switch (e.clk) {
      case 'night': return h > 19.5 || h < 6.5;
      case 'dusk': return h > 4.5 && h < 10 || h > 16.5 && h < 23 || h >= 23 && _eh(c.nid, Math.floor(Life.T)) < .4;
      case 'any': return _eh(c.nid, Math.floor(Life.T * 2)) < .75;
      default: return h > 6 && h < 20 && !(e.chew && h > 12 && h < 13.6);   // ruminants lie down to chew the cud at noon
    }
  },
  rnd(c) { c.rk = (c.rk | 0) + 1; return _eh(c.nid, c.rk * 7919 + 13); },

  // ---- once a frame: the clock of the calls and the speed of the player ----
  frame(dt, p) {
    this.t += dt; if (this.t > this.pT) { this.left = 1; this.pT = this.t + .15; }   // at most one 3D search in 0.15 s for all the animals
    if (this.al.length && this.al[0].t < this.t - 2.5) this.al = this.al.filter(a => a.t > this.t - 2.5);
    if (dt > 0) { const v = this._px == null ? 0 : Math.hypot(p.x - this._px, p.z - this._pz) / dt; this.pv += (Math.min(v, 60) - this.pv) * Math.min(1, dt * 4); }
    this._px = p.x; this._pz = p.z;
    for (const c of Town.cars || []) for (const u of c.units || []) { if (u._ex != null && dt > 0) u._ev = Math.hypot(u.x - u._ex, u.z - u._ez) / dt; u._ex = u.x; u._ez = u.z; }
  },

  // ---- a call: heard by the group at once, by other prey as a warning ----
  call(c, kind, tx, tz) {
    if (!kind) return; const a = { x: c.x, y: c.y, z: c.z, kind, r: ETHO_CALL[kind] || 30, src: c, g: c.grp, sp: c.it.id, tx, tz, t: this.t };
    if (tx != null) { this.al.push(a); if (this.al.length > 40) this.al.shift(); }
    if (kind !== 'tail') Sfx.from(c, Math.min(60, a.r * .7), () => this.voice(kind, c));
  },
  voice(k, c) {
    const S = Sfx, r = c ? _eh(c.nid, 3) : .5;
    switch (k) {
      case 'thump': S.noise(.06, .3, 160); S.tone(90, 45, .09, 'sine', .22); break;   // a hind foot on the ground
      case 'chatter': for (let i = 0; i < 7; i++) S.tone(2900 + r * 400, 2300, .03, 'square', .035, i * .055); break;
      case 'bark': S.tone(880, 460, .13, 'sawtooth', .06); S.noise(.1, .1, 900); break;
      case 'chirp': for (let i = 0; i < 4; i++) S.tone(4300 + r * 300, 4100, .05, 'sine', .04, i * .09); break;   // the thin "seet" of a small bird
      case 'hiss': S.noise(.45, .1, 3200); break;
      case 'cluck': for (let i = 0; i < 5; i++) S.tone(640, 520, .06, 'square', .045, i * .11); S.tone(900, 600, .2, 'square', .05, .58); break;
      case 'howl': S.tone(380, 620, 1.1, 'sine', .07); S.tone(620, 400, 1.4, 'sine', .07, 1.05); break;
      case 'snort': S.noise(.3, .22, 650); break;
      case 'bleat': S.tone(520, 470, .55, 'sawtooth', .045); break;
      case 'bellow': S.tone(170, 110, 1.3, 'sawtooth', .06); S.tone(340, 220, 1.2, 'sine', .02); break;   // a red deer stag in the rut
      case 'croak': for (let i = 0; i < 3; i++) S.tone(190, 140, .08, 'square', .05, i * .13); break;
      case 'song': for (let i = 0; i < 6; i++) { const f = 2600 + _eh(c ? c.nid : 1, i) * 1800; S.tone(f, f * (1.05 + .1 * ((i & 1) - .5)), .07, 'sine', .035, i * .1); } break;
    }
  },

  // ---- the leader of the group (the oldest number among those around) and its members ----
  lead(c) {
    if (!c.grp || c.eth.soc === 'solo') return c;
    const l = c.lead; if (l && l !== c && l.grp === c.grp && !l.gone && !l.in && Fauna.list.includes(l)) return l;
    let b = c; for (const k of Fauna.list) if (k.grp === c.grp && !k.in && k.nid < b.nid && k.it === c.it) b = k;
    for (const k of Fauna.list) if (k.grp === c.grp) k.lead = b;
    return b;
  },
  mates(c) { return c.grp ? Fauna.list.filter(k => k !== c && k.grp === c.grp) : []; },

  // ---- what makes it run: people, predators, cars, those who chase it ----
  // the worst threat: { r — distance over the flight distance (below 1: run), x, z — where it is, o — the creature or car, k: 'p' | 'pred' | 'car' | 'chase' }
  danger(c, p) {
    const e = c.eth; let best = null;
    const see = (r, x, z, o, k) => { if (!best || r < best.r) best = { r, x, z, o, k }; };
    const vig = c.vig > this.t ? 1.5 : 1;   // a warning was heard: watchful for a while
    // the player: a tame or own animal trusts people; a running person scares from further away, one high above less
    if (e.att !== 'tame' && !c.own && e.fid > 0 && !Walk.ride) {
      const d = Math.hypot(p.x - c.x, p.z - c.z), dy = Math.abs(p.y - c.y), k = (1 + this.pv / 7) * (dy > 14 ? .4 : 1) * (e.att === 'curious' ? .7 : e.att === 'bold' ? .45 : 1) * vig;
      if (d < e.fid * k * 3) see(d / (e.fid * k), p.x, p.z, p, 'p');
    }
    // a blast (Anton, build 466: after a blast every inhabitant gets up and disperses): its danger zone (Evt ev.must, twice the reach)
    // scares every animal in it, the tame ones and the player's own too, as one rule with the people (79_evt.js)
    for (const ev of Evt.list) if (ev.must && ev.left > 0 && !ev.dead) { const d = Math.hypot(ev.x - c.x, ev.z - c.z); if (d < ev.must * 1.5) see(d / ev.must * .9, ev.x, ev.z, ev, 'blast'); }
    // predators of its kind and whoever runs after it (a dog, a cat that owns this yard)
    const pr = this.predsOf(c.it.id), F = Fauna.list;
    for (let i = 0; i < F.length; i++) {
      const q = F[i]; if (q === c || q.in || q.frozen || !q.eth) continue;
      const after = q.prey === c && q.em !== 'stalk', eats = pr && pr.includes(q.it.id);   // (a stalker is not seen as one that runs after it)
      if (!after && !eats) continue;
      const d = Math.hypot(q.x - c.x, q.z - c.z), f = Math.max(e.fid, 6) * (after ? 2.6 : q.em === 'eat' || q.em === 'rest' ? .5 : q.em === 'stalk' ? .55 : 1.4) * vig;   // a stalker low in the grass is seen late
      if (d < f * 2.5 && Math.abs(q.y - c.y) < 20) see(d / f, q.x, q.z, q, after ? 'chase' : 'pred');
    }
    // vehicles that are moving (the player's own one too)
    if (e.cars !== 'ignore' && c.mv !== 'fly') {
      const cars = Town.cars || [];
      for (const v of cars) for (const u of v.units || []) {
        const sp = u._ev || 0, loud = v.tootT > this.t - 2.5 && v.tootT <= this.t; if (sp < 1.5 && !loud) continue; const d = Math.hypot(u.x - c.x, u.z - c.z); if (d > 60) continue;   // (loud: it honked, Horn.toot — a machine that stands and hoots at a cow in its way)
        const f = Math.max(loud ? 24 : 6, e.fid * .6) * (1 + sp / 8); if (d < f * 2) see(d / f, u.x, u.z, u, 'car');
      }
      const R = Walk.ride; if (R && R.x != null) { const d = Math.hypot(R.x - c.x, R.z - c.z), f = Math.max(6, e.fid * .7) * (1 + this.pv / 8); if (d < f * 2) see(d / f, R.x, R.z, R, 'car'); }
    }
    return best;
  },

  // ---- thinking: a few times a second ----
  think(c, p) {
    const e = c.eth, F = Fauna;
    // migrants and insects leave as the winter comes (only those the player does not look at right now)
    if (!c.own && e.mig && this.cold(this.bio(c)) && Math.hypot(c.x - p.x, c.z - p.z) > 24) { if (c.home) { c.in = true; c.wait = 300; c.go = false; } else c.gone = 1; return; }
    const th = c.em === 'dive' ? null : this.danger(c, p);
    // a car at night with its lamps on: a deer stares into the light (and only bolts when it is very close)
    if (th && th.k === 'car' && e.cars === 'freeze' && Walk.night && th.r > .35) { if (c.em !== 'glare') { c.em = 'glare'; c.go = false; c.nv = null; } this.face(c, th.x, th.z); return; }
    if (th && (th.r < 1 || c.em === 'flee' && !c.go && th.r < 1.4)) return this.flee(c, th);   // (a runner that got where it ran keeps going while it is still too close)
    if (c.em === 'flee' && (!th || th.r > 1.4) && (c.fT -= .25) <= 0) { c.em = null; c.run = 1; }
    if (c.em === 'freeze' || c.em === 'curl' || c.em === 'glare' || c.em === 'stand') { if (!th || th.r > 1.6) { if ((c.fT -= .25) <= 0) { c.em = null; c.sq = 0; c.wait = .5; } } else c.fT = c.em === 'curl' ? 5 : 2; if (c.em !== 'curl' && th) this.face(c, th.x, th.z); return; }
    // calls heard: of its own group or kind — run with them; of other prey — become watchful
    for (const a of this.al) {
      if (a.src === c || a.t < this.t - 2 || Math.hypot(a.x - c.x, a.z - c.z) > a.r) continue;
      if (this.eats(c, a.src)) continue;   // a predator does not run from the alarm of its prey
      if (a.g && a.g === c.grp || a.sp === c.it.id) { if (c.em !== 'flee' && e.flee !== 'none' && e.flee !== 'stand') return this.flee(c, { r: .8, x: a.tx, z: a.tz, k: 'call' }); }
      else if (e.att !== 'tame' && !c.own) c.vig = this.t + 10;
    }
    if (th && th.r < 1.7 && e.att !== 'tame') {   // something is near: it stops what it does and looks (a freezer keeps still)
      if (e.freeze && th.k !== 'car' && c.em !== 'flee') { c.em = 'freeze'; c.fT = 2; c.go = false; c.nv = null; return; }
      if (!c.go || c.em === 'feed') { c.en = .18; this.face(c, th.x, th.z); }
    }
    if (c.em === 'flee' || c.em === 'path' || c.em === 'eat') return;
    // hunting and chasing
    if (e.hunt && (c.em === 'stalk' || c.em === 'chase')) return this.hunt(c);
    if (e.hunt && this.awake(c) && !(c.full > Life.T) && (c.prey = this.target(c))) { c.em = 'stalk'; c.hT = 0; return this.hunt(c); }
    if (c.em === 'bay') { if ((c.fT -= .25) <= 0) c.em = null; else if (_eh(c.nid, Math.floor(this.t * 1.3)) < .3) Sfx.animal(c.it.id, c); return; }
    // keeping with the group: a member that fell behind goes to its leader
    const L = this.lead(c), R = ETHO_GRP[e.soc];
    if (L !== c && R && !c.own) { const d = Math.hypot(L.x - c.x, L.z - c.z); if (d > R * 1.5 && c.em !== 'rest') { this.near(c, L, R * .4); c.run = d > R * 3 ? 1.8 : 1.3; } }
    // the rut, the spring song, the frogs' chorus
    const y = this.year(), up = this.awake(c);
    if (up && c.em !== 'flee') {   // about once in 20 s for a stag in the autumn, a little more often for the spring song
      if (e.rut && y.s === 2 && c.nid & 1 && _eh(c.nid, Math.floor(this.t * 4)) < .0125) { c.en = .35; this.call(c, 'bellow'); }
      else if (e.court && y.s === 0 && _eh(c.nid, Math.floor(this.t * 4)) < .02) this.call(c, c.it.id === 'frog' ? 'croak' : 'song');
    }
    // curious ones come closer to look at a person who keeps calm, bold ones expect food (one that grazes lifts its head for it: a grazer
    // that stands is nearly always grazing, and a rule that waited for it to do nothing never ran)
    if (up && !c.own && (e.att === 'curious' || e.att === 'bold') && !c.go && (c.em == null || c.em === 'feed') && !(c.cuT > this.t) && this.pv < 3) {
      const d = Math.hypot(p.x - c.x, p.z - c.z), cd = e.att === 'bold' ? 3.5 : e.fid * 1.6 + 3;
      if (d < 34 && d > cd + 2 && _eh(c.nid, Math.floor(this.t)) < .25) { this.near(c, p, cd * .5, cd); c.em = 'watch'; c.cuT = this.t + 30; return; }
    }
    if (c.em === 'watch') { const d = Math.hypot(p.x - c.x, p.z - c.z); if (!c.go) { this.face(c, p.x, p.z); c.en = .15; } if (d > 40 || c.cuT < this.t + 12) c.em = null; }
    // territory: another of its kind (not of its group) near its home is driven off
    if (e.terr && up && c.em == null && !c.go) for (const q of F.list) if (q !== c && q.it === c.it && q.grp !== c.grp && !q.in && Math.hypot(q.x - c.hx, q.z - c.hz) < e.range * .4 && Math.hypot(q.x - c.x, q.z - c.z) < 20) { c.prey = q; c.em = 'chase'; c.hT = 0; c.tc = 1; this.call(c, e.alarm === 'hiss' ? 'hiss' : null); return; }
    // asleep: lie down where the group is (or go home: Fauna does that)
    if (!up && !c.home && !c.den && c.mv !== 'fly' && e.sleep !== 'perch' && c.em !== 'rest' && !c.go) { c.em = 'rest'; c.go = false; }
    if (up && c.em === 'rest') c.em = null;
  },
  // turn to look at a point
  face(c, x, z) { c.yaw = _turn(c.yaw, Math.atan2(x - c.x, z - c.z), .5); },
  // go to a spot near o (between r0 and r1 from it), the place of a member is its own around the leader
  near(c, o, r0, r1) {
    const a = _eh(c.nid, 11) * TAU + (r1 ? Math.atan2(c.x - o.x, c.z - o.z) - Math.PI / 2 : 0), r = r1 ? (r0 + r1) / 2 : r0 * (.4 + _eh(c.nid, 12) * .6);
    c.tx = o.x + Math.sin(a) * r; c.tz = o.z + Math.cos(a) * r; c.go = true; c.stuck = 0; c.wait = 0; c.nv = null; c.perch = false; c.goHome = false;
    if (c.mv === 'fly') c.ty = (o.ty != null && o.mv === 'fly' ? o.ty : o.y + 4) + (_eh(c.nid, 13) - .5) * 4;
  },

  // ---- flight: each species in its own way ----
  flee(c, th) {
    const e = c.eth, F = Fauna, st = c.em === 'flee', dx = c.x - th.x, dz = c.z - th.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let style = th.k === 'blast' ? 'bolt' : e.flee; if (style === 'none') return;   // from a blast everybody simply runs, whatever its ways
    if (style === 'freeze' && th.r < .5) style = 'bolt';
    if (!st && c.em !== 'path') this.call(c, e.alarm, th.x, th.z);
    c.perch = false; c.goHome = false; if (style !== 'curl') c.sq = 0;
    switch (style) {
      case 'curl': if (c.em !== 'curl') { c.em = 'curl'; c.go = false; c.nv = null; } c.fT = 5; return;
      case 'freeze': c.em = 'freeze'; c.fT = 2; c.go = false; c.nv = null; return;
      case 'stand': {   // faces it; pressed too close it charges a few steps (a bluff) and stands again
        this.face(c, th.x, th.z);
        if (th.r < .45 && c.em !== 'charge') { c.em = 'flee'; c.fT = 1; c.tx = c.x - ux * 5; c.tz = c.z - uz * 5; c.go = true; c.run = 2.2; c.nv = null; Sfx.animal(c.it.id, c); this.call(c, e.alarm); }
        else if (!c.go) { c.em = 'stand'; c.fT = 3; }
        return;
      }
      case 'climb':
        if (c.em === 'path' && c.hp && c.hp.goal === 'flee') return;   // on its way up already
        if ((c.em === 'perch' || c.em === 'path') && c.y - (th.o && th.o.y != null ? th.o.y : c.y) > 2.5) { this.face(c, th.x, th.z); return; }   // up there already: it watches from above
        if (e.agile && this.reach(c, 'flee', th)) return; style = 'bolt'; break;
      case 'dive': if (st && c.dive) return; if (!st) { const wv = this.water(c, ux, uz); if (wv) { c.tx = wv[0]; c.tz = wv[1]; c.go = true; c.run = 2; c.em = 'flee'; c.fT = 3; c.dive = 1; c.nv = null; return; } } style = 'bolt'; break;
      case 'hole': if (c.home && FAUNA_HIDE[c.home.kind] && Math.hypot(c.x - c.hx, c.z - c.hz) < 45 && Math.hypot(th.x - c.hx, th.z - c.hz) > 6) { if (!st) F.goHome(c, 2); c.em = 'flee'; c.fT = 3; return; } style = 'bolt'; break;
      case 'bunch': { const L = this.lead(c); if (L !== c && Math.hypot(L.x - c.x, L.z - c.z) < 40) { if (L.em === 'flee' && L.go) { c.tx = L.tx + (_eh(c.nid, 21) - .5) * 8; c.tz = L.tz + (_eh(c.nid, 22) - .5) * 8; } else { this.near(c, L, 3); c.tx += ux * 6; c.tz += uz * 6; } c.go = true; c.run = 1.9; c.em = 'flee'; c.fT = 3; c.nv = null; return; } style = 'bolt'; break; }
    }
    // out of the danger zone of a blast whatever stands in the way (a fence, the rim of the crater): one that climbs and jumps plans its
    // way over it, the others try further and further round it (the swerve grows with every stop: ±35°, ±70° … and starts over)
    let turn = 0;
    if (th.k === 'blast') {
      if (c.em === 'path' && c.hp && c.hp.goal === 'away') return;   // on its way over
      if (st && !c.go) {   // it stopped: something is in the way
        if (e.agile && this.reach(c, 'away', th)) { c.fk = 0; return; }
        if (!(this.t - c.fkT < .7)) { c.fk = (c.fk || 0) % 10 + 1; c.fkT = this.t; }   // (each try gets a moment)
      } else if (!st) c.fk = 0;
      if (c.fk) turn = ((c.fk + 1) >> 1) * (c.fk & 1 ? .6 : -.6);
    }
    // bolt, zig and fly: away from it, a zigzagging hare swerves every half second
    if (st && style === 'bolt' && c.go && Math.hypot(c.tx - c.x, c.tz - c.z) > 6) { c.fT = 3; return; }
    if (style === 'zig' && st && c.go) return;   // a leg of the zigzag is run to its end
    if (style === 'zig') c.zs = c.zs > 0 ? -1 : 1;
    const L = Math.max(e.fid * 2.2 + 14, th.k === 'blast' ? th.o.must - Math.hypot(th.x - c.x, th.z - c.z) + 16 : 0), sw = style === 'zig' ? c.zs * .75 : turn || (_eh(c.nid, Math.floor(this.t)) - .5) * .5;
    const fx = ux * Math.cos(sw) - uz * Math.sin(sw), fz = uz * Math.cos(sw) + ux * Math.sin(sw);
    c.tx = c.x + fx * (style === 'zig' ? 8 : L); c.tz = c.z + fz * (style === 'zig' ? 8 : L); c.go = true; c.stuck = 0; c.wait = 0; c.nv = null;
    c.run = c.mv === 'fly' ? 1.7 : c.it.id === 'rabbit' || c.it.id === 'deer' || Veh.has(c.it.id, 'steed') ? 2.4 : 2;
    if (c.mv === 'fly') { c.ty = c.y + 10 + _eh(c.nid, 5) * 10; c.perch = false; }
    c.em = 'flee'; c.fT = 3;
  },
  // the water nearest to it, preferably away from the danger: [x, z] of a wet cell at the surface, or null
  water(c, ux, uz) {
    let best = null, bs = 1e9;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, sx = Math.sin(a), sz = Math.cos(a);
      for (let r = 2; r <= 26; r += 2) {
        const x = c.x + sx * r, z = c.z + sz * r; if (!Fauna.loaded(x, z)) break;
        if (Fauna.water(x, c.y + .5, z) || Fauna.water(x, c.y - .5, z) || Fauna.water(x, c.y - 1.5, z)) { const s = r - (sx * ux + sz * uz) * 8; if (s < bs) { bs = s; best = [x, z]; } break; }
      }
    }
    return best;
  },

  // ---- the hunt: pick, stalk, sprint, and now and then a catch ----
  target(c) {
    const e = c.eth, H = ETHO_HUNT[c.it.id] || [6, 3, .3, 30], L = this.lead(c);
    if (L !== c && (L.em === 'stalk' || L.em === 'chase') && L.prey) return L.prey;   // a pack hunts what its leader hunts
    if (!this.hungry(c)) return null;
    let best = null, bd = H[3];
    for (const q of Fauna.list) {
      if (q === c || q.in || q.frozen || q.gone || q.em === 'curl' || !e.prey.includes(q.it.id) || q.lw) continue;
      const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd && Math.abs(q.y - c.y) < (c.mv === 'fly' ? 90 : 6)) { bd = d; best = q; }
    }
    return best;
  },
  // hungry: most of its waking hours, unless it has eaten lately (a few hours of each day it is not, different for each one)
  hungry(c) { return !(c.full > Life.T) && _eh(c.nid, Math.floor(Life.T / 3)) < .8; },
  hunt(c) {
    const e = c.eth, q = c.prey, H = ETHO_HUNT[c.it.id] || [6, 3, .3, 30];
    if (!q || q.in || q.gone || !Fauna.list.includes(q)) { c.em = null; c.prey = null; c.run = 1; return; }
    const d = Math.hypot(q.x - c.x, q.z - c.z), fly = c.mv === 'fly';
    c.tx = q.x + (q.vx || 0) * .3; c.tz = q.z + (q.vz || 0) * .3; c.go = true; c.stuck = 0; c.wait = 0; c.perch = false; c.goHome = false;
    if (fly) c.ty = c.em === 'chase' ? q.y + .5 : Math.max(q.y + 18, c.y);
    if (c.em === 'stalk') {   // low, slow, from cover: a hunter that is seen too early loses its prey
      c.run = fly ? 1 : .45; c.en = -.2; c.el = .25; c.hT += .25;
      // close enough for the sprint, or seen: the prey runs — a sprint if it is not too far yet, otherwise the hunt is over
      if (d < H[0] || e.hunt === 2 || q.em === 'flee' && d < H[0] * 3) { c.em = 'chase'; c.hT = 0; c.el = 0; if (c.tc) c.hT = H[1] - 2; }
      else if (q.em === 'flee' || c.hT > 40) return this.rest(c, .3);
      else return;
    }
    c.run = fly ? 2.6 : e.hunt === 2 ? 2 : 2.3; c.hT += .25;
    if (q.y - c.y > 2.5 && !e.agile && !fly && d < 6) { c.em = 'bay'; c.fT = 4; c.go = false; c.prey = null; this.face(c, q.x, q.z); return; }   // it is up a tree or on a fence: the dog barks below
    if (d < c.rad + q.rad + 1 && Math.abs(q.y - c.y) < 2) {
      const win = !c.tc && !q.own && !q.lw && q.em !== 'curl' && _eh(c.nid ^ q.nid, Math.floor(this.t)) < H[2];
      if (win) this.catch(c, q); else this.rest(c, e.hunt === 2 ? 2 : .4);
      return;
    }
    if (c.hT > H[1]) this.rest(c, c.tc ? 0 : e.hunt === 2 ? 2 : .6);   // the sprint is over, it rests (a dog that chased is done with it for a while)
  },
  rest(c, hours) { c.em = null; c.prey = null; c.tc = 0; c.run = 1; c.go = false; c.wait = 3 + this.rnd(c) * 4; c.el = 0; if (hours) c.full = Life.T + hours; },
  // a catch: the prey is gone (into its burrow for good, or simply gone), the hunter eats and is not hungry for a long while
  catch(c, q) {
    if (q.home) { q.in = true; q.wait = 900; q.go = false; }
    else { q.gone = 1; const i = Fauna.list.indexOf(q); if (i >= 0) Fauna.list.splice(i, 1); }
    c.em = 'eat'; c.fT = 10; c.go = false; c.prey = null; c.full = Life.T + 8; c.en = -.45; c.run = 1;
    if (c.mv === 'fly') { c.ty = q.y; c.tx = q.x; c.tz = q.z; }
    for (const k of this.mates(c)) if (k.eth && k.eth.hunt && (k.em === 'stalk' || k.em === 'chase')) { k.em = 'eat'; k.fT = 10; k.go = false; k.prey = null; k.full = c.full; }
  },

  // ---- picking where to go (instead of the plain wandering): false — let Fauna wander as before ----
  pick(c, p) {
    const e = c.eth; if (!e || c.lw) return false;
    if (ETHO_HOLD[c.em]) { c.wait = .5; return true; }
    const up = this.awake(c), r = this.rnd(c);
    c.em = null; c.en = 0;
    // asleep: perchers climb up to sleep, the rest goes home (Fauna) or lies down by the group
    if (!up) {
      if (e.sleep === 'perch' && e.agile && !c.slp && this.reach(c, 'perch')) { c.slp = 1; return true; }
      if (c.home || c.den) return false;
      if (c.mv !== 'fly') { c.em = 'rest'; c.wait = 20; return true; }
      return false;
    }
    c.slp = 0;
    // an agile one off the floor comes down, or finds the next high place: a cat spends its day up on things
    if (c.cl) { if (!this.reach(c, 'down')) { c.em = 'perch'; c.wait = .3; } return true; }   // on a trunk: the way down first
    if (e.agile) {
      const hi = this.height(c);
      if (hi > 1 && r < .55) return this.reach(c, 'down') || false;
      if (r < (c.it.id === 'pet_cat' ? .6 : .4) && this.reach(c, e.agile.cl && c.it.id === 'squirrel' ? 'tree' : 'perch')) return true;
    }
    // a follower: somewhere near the leader
    const L = this.lead(c), R = ETHO_GRP[e.soc];
    if (L !== c && R && !c.own) {
      if (L.go) { const a = _eh(c.nid, 31) * TAU, rr = R * (.25 + _eh(c.nid, 32) * .45); c.tx = L.tx + Math.sin(a) * rr; c.tz = L.tz + Math.cos(a) * rr; if (c.mv === 'fly') c.ty = L.ty + (_eh(c.nid, 33) - .5) * 4; }
      else this.near(c, L, R * .6);
      c.go = true; c.run = 1; c.stuck = 0; this.food(c, 1); return true;
    }
    // feeding: how far the next step is, and what it does there
    const f = e.food.length ? e.food[Math.floor(r * 7) % e.food.length] : 'forage';
    let reach = { graze: 6, browse: 12, forage: 7, root: 5, peck: 3, nectar: 9, scav: 14, bask: 8, hunt: 26, chase: 20 }[f] || 10;
    if (c.mv === 'fly' && e.soar) {   // circling on a thermal around a centre that drifts slowly
      if (c.sx == null || r < .08) { c.sx = c.x; c.sz = c.z; }
      c.sa = (c.sa || 0) + .7; const Rr = 18 + _eh(c.nid, 41) * 16; c.tx = c.sx + Math.sin(c.sa) * Rr; c.tz = c.sz + Math.cos(c.sa) * Rr; c.ty = Math.max(Fauna.w.T.at(c.tx, c.tz), WL) + c.alt * (.8 + .4 * _eh(c.nid, Math.floor(c.sa)));
      c.go = true; c.run = 1; c.stuck = 0; return true;
    }
    if (f === 'browse') { const b = this.leafy(c); if (b) { c.tx = b[0]; c.tz = b[1]; c.go = true; c.run = 1; c.stuck = 0; c.ef = 'browse'; return true; } reach = 8; }
    if (f === 'nectar') { const b = this.bloom(c); if (b) { c.tx = b[0]; c.tz = b[1]; c.ty = b[2] + 1; c.go = true; c.run = 1; c.stuck = 0; c.ef = 'nectar'; return true; } }
    if (f === 'scav' && !c.own && Math.hypot(p.x - c.x, p.z - c.z) < 40 && r < .5) { this.near(c, p, 3, 7); c.ty = p.y + 4 + r * 6; c.ef = 'scav'; return true; }
    // a step within the home range (back towards the home when it is at its edge)
    let ax = c.x, az = c.z; const hd = Math.hypot(c.x - c.hx, c.z - c.hz);
    if (hd > e.range) { ax = c.hx; az = c.hz; reach = Math.min(reach * 2, hd); }
    const a = this.rnd(c) * TAU, rr = reach * (.4 + .6 * this.rnd(c));
    c.tx = ax + Math.sin(a) * rr; c.tz = az + Math.cos(a) * rr; if (hd > e.range) { c.tx = c.x + (c.hx - c.x) / hd * rr; c.tz = c.z + (c.hz - c.z) / hd * rr; }
    if (c.mv === 'fly') { const T = Fauna.w.T; c.ty = Math.max(T.at(c.tx, c.tz), WL) + c.alt * (.6 + this.rnd(c) * .8); if (c.own) c.ty = Math.min(c.ty, c.hy + 30); }
    else if (c.deep) c.ty = c.y + (this.rnd(c) - .5) * 4;
    c.go = true; c.run = 1; c.stuck = 0; c.perch = false; c.goHome = false;
    this.food(c, 0, f); return true;
  },
  // what it does where it stops: graze and root with the head down, browse with it up, peck in quick nods, bask lying (see Fauna.arrive)
  food(c, fol, f) { const e = c.eth; c.ef = f || (e.food[0] || null); },
  // on arrival: how long it stays and how it holds its head
  stop(c) {
    const e = c.eth; if (!e || c.em === 'flee' || ETHO_HOLD[c.em]) return;
    const f = c.ef, r = this.rnd(c);
    c.wait = { graze: 4 + r * 9, browse: 5 + r * 8, forage: .8 + r * 2.5, root: 2 + r * 4, peck: .4 + r * 1.2, nectar: 1 + r * 2.5, bask: 15 + r * 30, scav: 2 + r * 4 }[f] || c.wait;
    if (f && f !== 'scav' && f !== 'nectar') c.em = 'feed';
  },
  // how high the animal is over the floor below it: 0 on the ground or a floor, the drop to the next floor when it stands on something thin
  // (a table, a shelf, a fence, a branch: a support at most two cells thick with air under it)
  height(c) {
    const w = Fauna.w, X = Math.floor(c.x), Z = Math.floor(c.z); let Y = Math.floor(c.y + .01) - 1, n = 0;
    while (n < 40 && !w.solid(X, Y, Z)) { Y--; n++; }
    let k = 0; while (k < 3 && w.solid(X, Y - k, Z)) k++; if (k >= 3) return n;
    let m = 0, Y2 = Y - k; while (m < 40 && !w.solid(X, Y2, Z)) { Y2--; m++; }
    return Math.floor(c.y + .01) - (Y2 + 1);
  },
  // leaves at head height nearby (bushes, low crowns, hedges): the spot to stand next to them
  leafy(c) {
    const w = Fauna.w, Y = Math.floor(c.y + .01), top = Y + Math.max(2, Math.ceil(c.ht) + 2);
    for (let t = 0; t < 14; t++) {
      const a = this.rnd(c) * TAU, r = 2 + this.rnd(c) * 12, X = Math.floor(c.x + Math.sin(a) * r), Z = Math.floor(c.z + Math.cos(a) * r);
      if (!Fauna.loaded(X, Z)) continue;
      for (let y = Y + 1; y <= top; y++) { const id = w.get(X, y, Z); if (id && w.pm && w.pm[id] === MAT.leaves) return [X + .5 - Math.sin(a) * 1.5, Z + .5 - Math.cos(a) * 1.5]; }
    }
    return null;
  },
  // a flower or a low plant to visit: [x, z, y]
  bloom(c) {
    const w = Fauna.w, T = w.T;
    for (let t = 0; t < 12; t++) {
      const a = this.rnd(c) * TAU, r = 2 + this.rnd(c) * 10, X = Math.floor(c.x + Math.sin(a) * r), Z = Math.floor(c.z + Math.cos(a) * r);
      if (!Fauna.loaded(X, Z)) continue; const g = Math.floor(T.at(X + .5, Z + .5));
      for (let y = g + 3; y >= g - 1; y--) { const id = w.get(X, y, Z); if (id && w.plant && w.plant[id]) return [X + .5, Z + .5, y]; }
    }
    return null;
  },

  // ---- every frame: the motor programs (a jump in the air, a climb, a 3D way) and the head ----
  // true — Etho moved the animal itself this frame (Fauna's own walking is skipped)
  step(c, dt, p) {
    const e = c.eth; if (!e) return false;
    if (c.pin) return true;   // held in its pose (pictures, tests)
    let held = false;
    if (Net.led(c)) return false;   // another device decides for this one
    if (c.j) held = this.air(c, dt);
    else if (c.em === 'path') held = this.walk3(c, dt);
    c.eT = (c.eT || 0) - dt;
    if (c.eT <= 0) { c.eT = .25; this.think(c, p); if (c.gone) return true; }
    if (!held) switch (c.em) {
      case 'freeze': case 'glare': case 'stand': c.go = false; c.gait *= .8; held = true; break;
      case 'curl': c.go = false; c.sq = Math.min(1, (c.sq || 0) + dt * 4); c.gait = 0; held = true; break;
      case 'rest': c.go = false; held = true; break;
      case 'eat': c.go = false; c.en = -.45; if ((c.fT -= dt) <= 0) { c.em = null; c.en = 0; c.wait = 2; } held = true; break;
      case 'perch':
        if (!c.cl && !Fauna.w.solid(Math.floor(c.x), Math.floor(c.y + .01) - 1, Math.floor(c.z))) { c.em = null; break; }   // the support is gone (built away): it falls
        c.go = false; c.en = c.cl ? c.cl : .25; if ((c.wait -= dt) <= 0) { c.em = null; this.pick(c, p); } held = true; break;
      case 'flee': if (c.dive && Math.hypot(c.tx - c.x, c.tz - c.z) < (c.go ? 1.6 : 3.2)) { c.dive = 0; c.in = true; c.wait = 12 + this.rnd(c) * 15; c.em = null; c.go = false; Sfx.splash(.35, c); if (typeof Splash !== 'undefined') Splash.at(c.tx, c.y + .5, c.tz, .3); return true; } break;
    }
    if (c.em !== 'curl' && c.sq) c.sq = Math.max(0, c.sq - dt * 3);
    // the head: down to the grass, up to the leaves, a peck, raised and watchful, or nose up the trunk (set by the motor program)
    const f = c.em === 'feed' && !c.go ? c.ef : null;
    const tn = c.cl ? c.cl : f === 'graze' ? -.24 : f === 'root' || f === 'forage' ? -.3 : f === 'peck' ? -.3 * Math.max(0, Math.sin((this.t + c.ph) * 11)) : f === 'browse' ? .2 : c.en || 0;
    c.nod = (c.nod || 0) + (tn - (c.nod || 0)) * Math.min(1, dt * (c.cl ? 10 : 5));
    c.lie = (c.lie || 0) + ((c.em === 'rest' || f === 'bask' || c.em === 'feed' && f === 'graze' && c.eth.chew && !this.awake(c) ? 1 : c.el || 0) - (c.lie || 0)) * Math.min(1, dt * 2);
    return held;
  },

  // ---- the 3D way of an agile body over the voxels (Etho.reach): walking, jumps, climbing tree trunks ----
  // The search runs over the places a body can stand on (a solid cell under it, room for it above; furniture is solid, so a sofa, a
  // table, a shelf, a sill, a fence, a roof and a branch are all places) and the places it can cling to (beside the bark of a tree).
  // Moves: a step to a neighbour within a cell up or two down; a jump to a place up to two cells away (three straight) and up to ju higher
  // or jd lower, with room for the arc; along a trunk up and down. A Dijkstra over a window of ±ER cells finds the cheapest way to
  // every place at once, then the goal is chosen among them: a high spot to sit (perch), the floor (down), up a tree (tree), or high
  // and away from a danger (flee). At most one search a frame; it reads at most a few thousand voxels.
  reach(c, goal, th) {
    const e = c.eth, A = e.agile; if (!A || this.left <= 0) return false; this.left--; this.plans++;
    const w = Fauna.w, N = 2 * ER + 1, NH = EH, X0 = Math.floor(c.x) - ER, Z0 = Math.floor(c.z) - ER, Y0 = Math.floor(c.y + .01) - 18, hh = Math.max(1, Math.min(4, Math.ceil(c.ht)));
    const S = this.S || (this.S = { g: new Float32Array(N * N * NH), st: new Int32Array(N * N * NH), fr: new Int32Array(N * N * NH), ty: new Uint8Array(N * N * NH), cs: new Int32Array(N * N), cv: new Int8Array(N * N * 10), stamp: 0 });
    const stamp = ++S.stamp, g = S.g, st = S.st, fr = S.fr, ty = S.ty, cs = S.cs, cv = S.cv;
    const solid = (X, Y, Z) => w.solid(X, Y, Z), wet = (X, Y, Z) => { const id = w.get(X, Y, Z); return id !== 0 && w.transp[id] === 2; };
    const room = (X, Y, Z, n) => { for (let k = 0; k < n; k++) if (solid(X, Y + k, Z) || wet(X, Y + k, Z)) return false; return true; };
    // the places of a column (top first), computed once per search: cv[col*10 ..] heights relative to Y0, -1 ends the list. A place is a
    // solid cell with hh free dry cells over it (run counts the free cells from Y up: with hh - 1 a squirrel stood under the leaves of a
    // crown with its head in them, and Nav.keep, which asks the same room of a body, threw it on top of the crown: walls.test)
    const col = (ix, iz) => {
      const q = iz * N + ix; if (cs[q] === stamp) return q * 10; cs[q] = stamp; const o = q * 10; let n = 0;
      const X = X0 + ix, Z = Z0 + iz;
      if (Fauna.loaded(X, Z)) { let run = 0; for (let iy = NH + hh - 1; iy >= 0 && n < 9; iy--) { const Y = Y0 + iy; if (solid(X, Y - 1, Z)) { if (run >= hh && iy < NH) cv[o + n++] = iy; run = 0; } else if (!wet(X, Y - 1, Z)) run++; else run = 0; } }
      cv[o + n] = -1; return o;
    };
    const bark = (X, Y, Z) => { const id = w.get(X, Y, Z); return id !== 0 && w.nat && w.nat[id] === 2; };
    const cling = (X, Y, Z) => A.cl && !solid(X, Y, Z) && !solid(X, Y + 1, Z) && (bark(X + 1, Y, Z) || bark(X - 1, Y, Z) || bark(X, Y, Z + 1) || bark(X, Y, Z - 1));
    const arc = (x0, y0, z0, x1, y1, z1) => this.arc(w, x0, y0, z0, x1, y1, z1, hh, 0);
    // a small binary heap of nodes
    const hp = this.hp || (this.hp = { n: [], k: [] }), H = hp.n, K = hp.k; H.length = 0; K.length = 0;
    const push = (n, k) => { let i = H.length; H.push(n); K.push(k); while (i > 0) { const pa = (i - 1) >> 1; if (K[pa] <= k) break; H[i] = H[pa]; K[i] = K[pa]; i = pa; } H[i] = n; K[i] = k; };
    const pop = () => { const top = H[0], n = H.pop(), k = K.pop(), len = H.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && K[q + 1] < K[q]) q++; if (K[q] >= k) break; H[i] = H[q]; K[i] = K[q]; i = q; } H[i] = n; K[i] = k; } return top; };
    const id = (ix, iy, iz) => (iy * N + iz) * N + ix;
    const relax = (n, ng, from, t) => { if (st[n] === stamp && g[n] <= ng) return; st[n] = stamp; g[n] = ng; fr[n] = from; ty[n] = t; push(n, ng); };
    const sx = ER, sz = ER, sy = Math.floor(c.y + .01) - Y0, a = id(sx, sy, sz);
    st[a] = stamp; g[a] = 0; fr[a] = -1; ty[a] = cling(X0 + sx, Y0 + sy, Z0 + sz) && !solid(X0 + sx, Y0 + sy - 1, Z0 + sz) ? 3 : 0; push(a, 0);
    const done = this.dn || (this.dn = new Int32Array(N * N * NH)); let opened = 0;
    const OFF = this.OFF || (this.OFF = (() => { const o = []; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const m = Math.max(Math.abs(dx), Math.abs(dz)); if (m && (m <= 2 || !dx || !dz || Math.abs(dx) === Math.abs(dz))) o.push([dx, dz, Math.hypot(dx, dz)]); } return o; })());
    while (H.length && opened < 1400) {
      const n = pop(); if (done[n] === stamp) continue; done[n] = stamp; opened++;
      const ix = n % N, iz = ((n / N) | 0) % N, iy = (n / (N * N)) | 0, X = X0 + ix, Y = Y0 + iy, Z = Z0 + iz, gn = g[n], on = ty[n] !== 3;   // on — standing (not clinging)
      if (on) {
        for (const [dx, dz, dd] of OFF) {
          const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= N || jz >= N) continue;
          const o = col(jx, jz);
          for (let k = o; cv[k] >= 0; k++) {
            const jy = cv[k], dh = jy - iy;
            if (dd < 1.5 && dh <= 1 && dh >= -2) { relax(id(jx, jy, jz), gn + dd, n, 1); continue; }   // a step
            if (dh > A.ju || dh < -A.jd || dd < 1 && !dh) continue;
            const m = id(jx, jy, jz); if (done[m] === stamp) continue;
            const ng = gn + 2.2 + dd * .5 + Math.abs(dh) * (dh > 0 ? .3 : .12); if (st[m] === stamp && g[m] <= ng) continue;
            if (arc(X, Y, Z, X + dx, Y0 + jy, Z + dz)) relax(m, ng, n, 2);   // a jump
          }
        }
        if (iy + 1 < NH && cling(X, Y + 1, Z)) relax(id(ix, iy + 1, iz), gn + 1.4, n, 3);   // onto the trunk
        if (A.cl) for (let s = 0; s < 4; s++) { const jx = ix + [1, -1, 0, 0][s], jz = iz + [0, 0, 1, -1][s]; if (jx >= 0 && jz >= 0 && jx < N && jz < N && iy + 1 < NH && cling(X0 + jx, Y + 1, Z0 + jz)) relax(id(jx, iy + 1, jz), gn + 1.8, n, 3); }
      } else {
        for (const d of [1, -1]) { const jy = iy + d; if (jy < 0 || jy >= NH) continue; const Yj = Y0 + jy; if (cling(X, Yj, Z)) relax(id(ix, jy, iz), gn + 1, n, 3); else if (d < 0 && solid(X, Yj - 1, Z) && room(X, Yj, Z, hh)) relax(id(ix, jy, iz), gn + 1, n, 1); }
        for (let s = 0; s < 8; s++) {   // off the trunk onto a branch or a roof beside it, or round the trunk
          const dx = [1, -1, 0, 0, 1, 1, -1, -1][s], dz = [0, 0, 1, -1, 1, -1, 1, -1][s], jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= N || jz >= N) continue;
          const o = col(jx, jz); for (let k = o; cv[k] >= 0; k++) { const dh = cv[k] - iy; if (dh <= 1 && dh >= -1) relax(id(jx, cv[k], jz), gn + 1.2, n, 1); }
          if (s < 4 && cling(X0 + jx, Y, Z0 + jz)) relax(id(jx, iy, jz), gn + 1, n, 3);
        }
      }
    }
    // the goal among the places reached
    // the floor: the lowest place it can get to near where it is (the room's floor under a table, the ground under a tree)
    let floor = 1e9; for (let iy = 0; iy < NH && floor === 1e9; iy++) for (let iz = Math.max(0, sz - 6); iz <= Math.min(N - 1, sz + 6); iz++) for (let ix = Math.max(0, sx - 6); ix <= Math.min(N - 1, sx + 6); ix++) { const n = id(ix, iy, iz); if (done[n] === stamp && ty[n] !== 3) { floor = Y0 + iy; break; } }
    if (floor === 1e9) floor = Y0 + sy;
    const hx = th ? th.x : 0, hz = th ? th.z : 0;
    // a perch is a place with a drop beside it (a table top, a sill, a fence, a roof edge): the view down is what a cat climbs for,
    // so the floor of an upper storey is no perch, the edge of its landing is; the drop = how far below the nearest place beside it lies
    const drop = (ix, iy, iz) => {
      let m = 0;
      for (let s = 0; s < 8; s++) {
        const jx = ix + [1, -1, 0, 0, 1, 1, -1, -1][s], jz = iz + [0, 0, 1, -1, 1, -1, 1, -1][s]; if (jx < 0 || jz < 0 || jx >= N || jz >= N || solid(X0 + jx, Y0 + iy, Z0 + jz)) continue;   // a wall beside is no view
        const o = col(jx, jz); let d = iy + 1; for (let k = o; cv[k] >= 0; k++) if (cv[k] <= iy + 1) { d = iy - cv[k]; break; }
        if (d > m) m = d;
      }
      return m;
    };
    let best = -1, bs = -1e9;
    for (let iy = 0; iy < NH; iy++) for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const n = id(ix, iy, iz); if (done[n] !== stamp || n === a || ty[n] === 3 && goal !== 'tree' && goal !== 'flee') continue;
      const Y = Y0 + iy, hgt = Y - floor, dd = Math.hypot(ix - sx, iz - sz), rn = _eh(c.nid + n, c.rk | 0);
      let s;
      if (goal === 'perch') { if (hgt < 2 || dd < 2) continue; const dr = drop(ix, iy, iz); if (dr < 2) continue; s = Math.min(dr, 12) * 1.2 + Math.min(hgt, 16) * .3 - g[n] * .18 + rn * 6 + (ty[n] === 3 ? -6 : 0); }
      else if (goal === 'tree') { if (hgt < 4) continue; s = hgt - g[n] * .1 + rn * 5 + (ty[n] === 3 ? 2 : 0); }
      else if (goal === 'down') { if (hgt > 1 || dd < 2) continue; s = -g[n] * .3 + rn * 4; }
      else if (goal === 'away') { const X = X0 + ix, Z = Z0 + iz, far = Math.hypot(X - hx, Z - hz) - Math.hypot(c.x - hx, c.z - hz); if (far < 3 || ty[n] === 3) continue; s = far - g[n] * .05; }   // over what is in the way (a fence, the wall of a crater) and on, away from it
      else { if (hgt < 3) continue; const X = X0 + ix, Z = Z0 + iz; s = hgt * 2 + Math.hypot(X - hx, Z - hz) * .4 - g[n] * .15 + (ty[n] === 3 ? 4 : 0); }
      // (a place to sit or to come down to is never on a way of vehicles — a bollard, a kerb stone in the street; a balcony over it is — Fauna.onWay; asked only of a place that would win)
      if (s > bs && !((goal === 'perch' || goal === 'down') && Fauna.onWay(X0 + ix + .5, Y, Z0 + iz + .5))) { bs = s; best = n; }
    }
    if (best < 0) return false;
    // the way: from the start to the goal, as points [x, y, z, how]
    const P = []; for (let n = best; n >= 0 && n !== a; n = fr[n]) P.push([X0 + n % N + .5, Y0 + ((n / (N * N)) | 0), Z0 + ((n / N) | 0) % N + .5, ty[n]]);
    P.reverse();
    c.hp = { p: P, i: 0, goal }; c.em = 'path'; c.go = false; c.nv = null; c.wait = 0; c.run = goal === 'flee' ? 2 : 1;
    return true;
  },
  // the arc of a jump is free: the cells over the start, over the line and over the landing, up to the top of the arc plus the body (hh
  // cells tall); from the part u of its way on. Every column that the straight line crosses is asked: a line of a cell across and two
  // along was once rounded to one column a step, and the body flew through the corner of the wall beside it (tools/etho.test.mjs)
  arc(w, x0, y0, z0, x1, y1, z1, hh, u) {
    const top = Math.max(y0, y1) + 1, n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    let pX = NaN, pZ = NaN;
    for (let i = Math.floor(u * n) * 4; i <= n * 4; i++) {
      const t = n ? i / n / 4 : 1, X = Math.floor(x0 + .5 + (x1 - x0) * t), Z = Math.floor(z0 + .5 + (z1 - z0) * t); if (X === pX && Z === pZ) continue; pX = X; pZ = Z;
      const yb = X === x1 && Z === z1 ? y1 : X === x0 && Z === z0 ? y0 : Math.min(y0, y1) + 1; if (!Ground.clear(w, X, Z, yb, top + hh)) return false;
    }
    return true;
  },
  // following the 3D way, a point at a time
  walk3(c, dt) {
    const h = c.hp; if (!h) { c.em = null; return false; }
    const q = h.p[h.i]; if (!q) { return this.end3(c); }
    const dx = q[0] - c.x, dz = q[2] - c.z, d = Math.hypot(dx, dz), w = Fauna.w;
    // the way is shut: a block came down on it after it was planned (rubble of a blast), so the next point lies in a block now. The
    // way is given up and the animal thinks again from where it is. (Up to build 497 the sign was "no nearer to the point for a
    // second": a cat that waits for a moment on a shelf before a step gave its way up too, and sat on fewer things; tools/etho.test.mjs
    // climb.) A way shut between two points (the body is kept out of blocks and stands for four seconds) is given up as well
    if (w.solid(Math.floor(q[0]), Math.floor(q[1]), Math.floor(q[2]))) { c.hp = null; c.em = null; c.cl = 0; return false; }
    if (h.bi !== h.i) { h.bi = h.i; h.bd = 1e9; h.bt = 0; }
    { const dq = Math.abs(dx) + Math.abs(dz) + Math.abs(q[1] - c.y); if (dq < h.bd - .02) { h.bd = dq; h.bt = 0; } else if ((h.bt += dt) > 4) { c.hp = null; c.em = null; c.cl = 0; return false; } }
    if (q[3] === 2) {   // a jump: a ballistic arc, longer for a higher or farther one
      const top = Math.max(c.y, q[1]) + 1.2 + Math.abs(q[1] - c.y) * .15;
      c.j = { x0: c.x, y0: c.y, z0: c.z, x1: q[0], y1: q[1], z1: q[2], top, t: 0, T: .26 + Math.sqrt(Math.max(.5, top - Math.min(c.y, q[1]))) * .12 + d * .03 };
      c.yaw = d > .05 ? Math.atan2(dx, dz) : c.yaw; h.i++; c.gait = 0; c.cl = 0; return true;
    }
    if (q[3] === 3 || c.cl) {   // along the trunk: up or down, the body upright, facing the bark
      const dy = q[1] - c.y, s = 4 * dt * (c.run > 1 ? 1.5 : 1);
      if (q[3] === 3) { const X = Math.floor(q[0]), Y = q[1], Z = Math.floor(q[2]); for (let k = 0; k < 4; k++) { const bx = [1, -1, 0, 0][k], bz = [0, 0, 1, -1][k], id = w.get(X + bx, Y, Z + bz); if (id && w.nat && w.nat[id] === 2) { c.yaw = _turn(c.yaw, Math.atan2(bx, bz), dt * 10); break; } } c.cl = dy >= 0 ? 1.25 : -1.1; }
      else c.cl = 0;
      c.x += clamp(dx, -s, s); c.z += clamp(dz, -s, s); c.y += clamp(dy, -s, s); c.gait = 1;
      if (Math.abs(q[0] - c.x) < .05 && Math.abs(q[2] - c.z) < .05 && Math.abs(dy) < .05) { c.y = q[1]; h.i++; if (q[3] !== 3) c.cl = 0; }
      return true;
    }
    // a step on a surface: up a stair first rise, down one first get over the edge (the body never cuts the corner of a block)
    const s = Math.min(d, c.sp * (c.run || 1) * .8 * dt); c.cl = 0; c.gait = 1;
    if (q[1] > c.y + .02) { c.y = Math.min(q[1], c.y + dt * 10); if (c.y < q[1] - .02) return true; }
    if (d > .02) { c.x += dx / d * s; c.z += dz / d * s; c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 12); }
    if (q[1] < c.y && d < .45) c.y = Math.max(q[1], c.y - dt * 12);
    if (d < .06 && Math.abs(q[1] - c.y) < .05) { c.y = q[1]; h.i++; }
    return true;
  },
  // the place on the arc of a jump at its time, and the part of the way behind
  fly(j) {
    const u = Math.min(1, j.t / j.T), lin = j.y0 + (j.y1 - j.y0) * u, peak = j.top - (j.y0 + j.y1) / 2;
    return [j.x0 + (j.x1 - j.x0) * u, lin + peak * 4 * u * (1 - u), j.z0 + (j.z1 - j.z0) * u, u];
  },
  // a jump that cannot go on: straight down to the floor under the body
  fall(c) {
    const g = Drop.under(c.x, c.z, c.y), y1 = g == null ? c.y : Math.min(g, c.y), h = c.y - y1;
    c.hp = null; c.em = null; c.j = { x0: c.x, y0: c.y, z0: c.z, x1: c.x, y1, z1: c.z, top: (c.y + y1) / 2 + h / 4, t: 0, T: .05 + Math.sqrt(h) * .12, dn: 1 };
  },
  // in the air
  air(c, dt) {
    // a wall came up on the way of the jump: the animal comes down where it is and thinks again. (The arc went on through the wall while
    // Nav.keep held the body before it, and at the end the body was put on top of the wall, eight cells up in one frame)
    const w = Fauna.w, hh = Math.max(1, Math.min(4, Math.ceil(c.ht)));
    if (!c.j.dn && !this.arc(w, Math.floor(c.j.x0), Math.floor(c.j.y0 + .01), Math.floor(c.j.z0), Math.floor(c.j.x1), Math.floor(c.j.y1 + .01), Math.floor(c.j.z1), hh, Math.min(1, c.j.t / c.j.T))) this.fall(c);
    let j = c.j; j.t += dt; let [x, y, z, u] = this.fly(j);
    // the jump starts where the body stands, not in the middle of a cell, so its line may cut a column that the plan never asked: no
    // body enters a column where there is no room for it at the height it has now
    if (!j.dn && (Math.floor(x) !== Math.floor(c.x) || Math.floor(z) !== Math.floor(c.z)) && !Ground.clear(w, Math.floor(x), Math.floor(z), Math.floor(y + .01), Math.floor(y + .01) + hh)) { this.fall(c); j = c.j; j.t = dt; [x, y, z, u] = this.fly(j); }
    c.x = x; c.y = y; c.z = z;
    c.nod = (j.y1 > j.y0 ? .55 : -.4) * (1 - 2 * u) * (j.y1 > j.y0 ? 1 : -1) * Math.sign(j.y1 - j.y0 || 1); c.gait = 0;
    if (u >= 1) { c.y = j.y1; c.j = null; c.nod = 0; if (Math.abs(j.y1 - j.y0) > 3) Sfx.play('step', c); }
    return true;
  },
  end3(c) {
    const g = c.hp ? c.hp.goal : null, P = c.hp && c.hp.p, last = P && P[P.length - 1]; c.hp = null; c.cl = last && last[3] === 3 ? 1.25 : 0; c.go = false; c.em = null; c.run = 1;
    if (g === 'perch' || g === 'tree' || g === 'flee') { c.em = 'perch'; c.wait = c.slp ? 60 + this.rnd(c) * 120 : g === 'flee' ? 8 + this.rnd(c) * 8 : 6 + this.rnd(c) * (c.it.id === 'pet_cat' ? 40 : 15); }
    else c.wait = 1 + this.rnd(c) * 3;
    return true;
  },
};
const ER = 11, EH = 40;
// the busy states that a new wandering target must not break
const ETHO_HOLD = { flee: 1, path: 1, eat: 1, curl: 1, freeze: 1, glare: 1, rest: 1, stand: 1, stalk: 1, chase: 1, bay: 1, watch: 1, perch: 1 };   // the window of Etho.reach: ±ER cells around the animal, EH cells of height (from 18 below its feet)
