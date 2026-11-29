// ---------- wildlife: pets, farm and wild animals, birds, fish ----------
// Creatures are not furniture: they do not occupy cells, they walk, hop, fly and swim on their own. "Own" ones (pets and those placed from the 🐾 catalog)
// are saved with the world; wild ones appear around the player by biome and vanish in the distance.
const FAUNA_MAX = 26;
const FAUNA_GROUP = { alien: 2, fairy: 3, sheep: 3, chicken: 3, cow: 2, pig: 2, fish: 4, duck: 3, sparrow: 4, butterfly: 3, bee: 3, penguin: 5, wolf: 2, deer: 2, seagull: 3, goat: 2, horse: 2, rabbit: 2, crab: 2, frog: 2 };
const FAUNA_RARE = { ufo: .22, alien: .3, dragon: .22, unicorn: .35, fairy: .5, bear: .25, wolf: .4, eagle: .5, camel: .7, deer: .7, horse: .6, cow: .7, fox: .7, turtle: .6, swan: .6, pet_cat: .4, pet_dog: .4 };
const FAUNA_SHY = { deer: 1, rabbit: 1, fox: 1, squirrel: 1, hedgehog: 1, frog: 1, crab: 1, sparrow: 1, chicken: 1 };
const FAUNA_SAY = { pet_cat: tr('мяу!', 'meow!'), pet_dog: tr('гав!', 'woof!'), cow: tr('му-у!', 'moo!'), sheep: tr('бе-е!', 'baa!'), goat: tr('ме-е!', 'meh!'), pig: tr('хрю!', 'oink!'), chicken: tr('ко-ко!', 'cluck!'), horse: tr('и-го-го!', 'neigh!'), duck: tr('кря!', 'quack!'), frog: tr('ква!', 'ribbit!'), wolf: tr('у-у-у!', 'awoo!'), bear: tr('р-р-р!', 'grrr!'), sparrow: tr('чик-чирик!', 'chirp!'), bee: tr('ж-ж-ж!', 'bzzz!'),
  alien: tr('бип-буп! Мы пришли с миром', 'beep boop! We come in peace'), ufo: tr('у-у-у-и-и!', 'woo-oo-eee!'), dragon: tr('р-р-рау! 🔥', 'rooaar! 🔥'), unicorn: tr('и-го-го! ✨', 'neigh! ✨'), fairy: tr('дзинь! ✨', 'ting! ✨') };
// Categories of living creatures, each one is switched on and off on its own (the start screen and the ☰ menu):
// pet — pets and farm animals, wild — wildlife, people — the neighbours on the street, alien — visitors from space, magic — fairy-tale creatures
const LIFE = ['pet', 'wild', 'people', 'alien', 'magic'];
const LIFE_UI = { pet: ['🐕', tr('Питомцы', 'Pets')], wild: ['🦌', tr('Дикие', 'Wildlife')], people: ['🧑', tr('Люди', 'People')], alien: ['👽', tr('Инопланетяне', 'Aliens')], magic: ['🐉', tr('Волшебные', 'Magical')] };
// is a category on in the world options? Worlds made before the categories only knew "pets" (0 — none, 1 — pets, 2 — pets and wildlife)
const lifeOn = (opt, k) => Array.isArray(opt && opt.life) ? opt.life.includes(k) : k === 'people' ? true : k === 'pet' ? !opt || opt.pets == null || opt.pets > 0 : k === 'wild' ? !opt || opt.pets == null || opt.pets > 1 : false;
const lifeOf = it => { const a = it.meta.animal; return a.kind || (a.wild ? 'wild' : 'pet'); };
const _turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + clamp(d, -k, k); };

const Fauna = {
  list: [], w: null, pending: null, spT: 0, kinds: null, n: 0,
  reset(w, saved) { this.list = []; this.w = w; this.pending = saved && saved.length ? saved.slice() : null; this.spT = 3; this.kinds = null; },
  on(k) { return lifeOn(this.w && this.w.opt, k); },
  wild() { return this.w && this.w.inf && (this.on('pet') || this.on('wild') || this.on('alien') || this.on('magic')); },
  // switch a category in a running world: creatures of a category that went off leave (own ones stay)
  toggle(k) {
    const o = this.w.opt; if (!Array.isArray(o.life)) o.life = LIFE.filter(c => lifeOn(o, c));
    const i = o.life.indexOf(k); if (i < 0) o.life.push(k); else { o.life.splice(i, 1); this.list = this.list.filter(c => c.own || lifeOf(c.it) !== k); if (k === 'people') Town.ppl = []; }
    Save.touch();
  },
  // ---- creation ----
  make(it, x, y, z, yaw, slots, own) {
    const a = it.meta.animal, s = it.model.size, inst = makeInst(it, 0, 0, 0, 0, slots || null);
    const c = { it, inst, x, y, z, yaw: yaw || 0, own: own ? 1 : 0, hx: x, hy: y, hz: z, mv: a.move, sp: a.speed, wait: Math.random() * 2, go: false, tx: x, ty: y, tz: z, gait: 0, hop: 0, run: 1,
      rad: Math.max(s[0], s[2]) / 8, ht: s[1] / 4, ph: Math.random() * 9, alt: 0, stuck: 0 };
    if (c.mv === 'fly') c.alt = it.id === 'eagle' || it.id === 'dragon' ? 70 + Math.random() * 60 : c.rad < 1.2 && c.ht < .6 ? 2 + Math.random() * 5 : 22 + Math.random() * 40;
    this.list.push(c); return c;
  },
  // an "own" animal from the catalog or a pet: lives near the spot where it was settled
  adopt(it, x, y, z, yaw, slots) {
    const c = this.make(it, x, y, z, yaw, slots, true);
    if (c.mv === 'fly') c.y = y + Math.min(c.alt, 12);
    else if (c.mv === 'swim' && this.water(x, y, z)) { while (this.water(x, c.y + 1, z)) c.y++; c.y = Math.floor(c.y) + (it.id === 'fish' ? -.5 : .88); c.hy = c.y; }   // onto the water surface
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
      for (let t = 0; t < 30; t++) { const x = x0 + Math.floor(Math.random() * (x1 - x0 + 1)), z = z0 + Math.floor(Math.random() * (z1 - z0 + 1)), y = this.drop(x, GY + ly + 2, z); if (y != null && y >= GY + ly && !this.w.solid(x, y + 1, z)) { this.adopt(it, x + .5, y, z + .5, Math.random() * TAU); return; } }
    };
    const lv = room('living') || room('hall'); if (lv) put('pet_cat', m.ox + lv[2] + 3, m.oz + lv[3] + 3, m.ox + lv[4] - 3, m.oz + lv[5] - 3);
    const sx = Math.floor(m.spawn.x); put('pet_dog', sx + 5, 8, sx + 12, 20);
    if (P.garden && this.w.lot) for (let i = 0; i < 2; i++) put('chicken', 6, this.w.lot.sz - 16, 16, this.w.lot.sz - 6);
  },
  // ---- support and water ----
  loaded(x, z) { const c = this.w.cols.get(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4)); return !!c && c.ready; },
  water(x, y, z) { const id = this.w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return id !== 0 && this.w.transp[id] === 2; },
  // the first support going down from y (for placement); null — none
  drop(x, y, z) { const w = this.w, X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y); Y > y - 14; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; return null; },
  // where the feet land when stepping to (x, z) from height y: a number or null (a wall, a drop, deep water, a column that is not loaded)
  foot(c, x, z) {
    const w = this.w, X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(c.y + .01), hh = Math.min(3, Math.ceil(c.ht));
    if (!this.loaded(x, z)) return null;
    let y = null;
    if (w.solid(X, Y, Z)) { if (w.solid(X, Y + 1, Z)) return null; y = Y + 1; }
    else for (let d = 1; d <= 4; d++) if (w.solid(X, Y - d, Z)) { y = Y - d + 1; break; }
    if (y === null) return null;
    for (let k = 1; k < hh; k++) if (w.solid(X, y + k, Z)) return null;
    if (this.water(X, y + 1, Z)) return null;                   // never go deeper than one cell
    return y;
  },
  // ---- behaviour ----
  pickTarget(c, p) {
    const R = c.mv === 'fly' ? (c.alt > 12 ? 110 : 14) : c.own ? 26 : 34;
    let ax = c.hx, az = c.hz;
    const dp = Math.hypot(p.x - c.x, p.z - c.z);
    if (c.own && c.mv !== 'fly' && c.mv !== 'swim' && dp < 60 && dp > 6 && Math.abs(p.y - c.y) < 6 && Math.random() < (c.it.id === 'pet_dog' ? .7 : .3)) { ax = p.x; az = p.z; c.tx = ax + (Math.random() - .5) * 8; c.tz = az + (Math.random() - .5) * 8; }
    else { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; c.tx = ax + Math.cos(a) * r; c.tz = az + Math.sin(a) * r; }
    if (c.mv === 'fly') { const T = this.w.T; c.ty = Math.max(T.at(c.tx, c.tz), WL) + c.alt * (.6 + Math.random() * .8); if (c.own) c.ty = Math.min(c.ty, c.hy + 30); }
    else if (c.it.id === 'fish') c.ty = c.y + (Math.random() - .5) * 4;
    c.go = true; c.run = 1; c.stuck = 0;
  },
  step(c, dt, p) {
    const dpx = c.x - p.x, dpz = c.z - p.z, dp = Math.hypot(dpx, dpz);
    // shy ones run away from the player
    if (!c.own && dp < 13 && FAUNA_SHY[c.it.id] && c.run === 1 && c.mv !== 'swim') { const k = 34 / Math.max(1, dp); c.tx = c.x + dpx * k; c.tz = c.z + dpz * k; if (c.mv === 'fly') c.ty = c.y + 14; c.go = true; c.run = 1.8; c.stuck = 0; }
    if (!c.go) { c.wait -= dt; if (c.wait <= 0) this.pickTarget(c, p); }
    let moving = false;
    if (c.go) {
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), v = c.sp * c.run;
      if (c.mv === 'fly') {
        const dy = c.ty - c.y, d3 = Math.hypot(d, dy);
        if (d3 < 2) { c.go = false; c.wait = c.alt > 12 ? 0 : Math.random() * 1.2; }
        else {
          c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * (c.alt > 12 ? 2.2 : 6));
          const k = Math.min(d3, v * dt), hk = d / d3, nx = c.x + Math.sin(c.yaw) * k * hk, nz = c.z + Math.cos(c.yaw) * k * hk, ny = c.y + dy / d3 * k;
          if (!this.loaded(nx, nz)) { c.go = false; c.wait = .2; }
          else if (this.w.solid(Math.floor(nx), Math.floor(ny), Math.floor(nz)) || this.water(nx, ny, nz)) { c.ty = c.y + 10; c.y += dt * 8; if (++c.stuck > 40) { c.go = false; c.wait = .1; } }
          else { c.x = nx; c.y = ny; c.z = nz; moving = true; }
        }
      } else if (d < .7) { c.go = false; c.wait = c.run > 1 ? .3 : 1.5 + Math.random() * 5; }
      else {
        c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 7);
        const k = Math.min(d, v * dt), nx = c.x + Math.sin(c.yaw) * k, nz = c.z + Math.cos(c.yaw) * k;
        if (c.mv === 'swim') {
          const fish = c.it.id === 'fish', ny = fish ? c.y + clamp(c.ty - c.y, -dt * 2, dt * 2) : c.y;
          if (this.loaded(nx, nz) && this.water(nx + Math.sin(c.yaw) * c.rad, ny - (fish ? 0 : .6), nz + Math.cos(c.yaw) * c.rad) && (!fish || this.water(nx, ny + 1.2, nz))) { c.x = nx; c.z = nz; c.y = ny; moving = true; }
          else { c.go = false; c.wait = .4 + Math.random(); }
        } else {
          const r = Math.min(c.rad * .8, 2.5), fy = this.foot(c, nx + Math.sin(c.yaw) * r, nz + Math.cos(c.yaw) * r);
          if (fy === null) { c.go = false; c.wait = .3 + Math.random() * 1.5; c.yaw += (Math.random() - .5) * 2; }
          else { c.x = nx; c.z = nz; c.y = fy > c.y ? Math.min(fy, c.y + dt * 14) : Math.max(fy, c.y - dt * 22); moving = true; }
        }
      }
    }
    if (!moving && c.mv !== 'fly' && c.mv !== 'swim') { const fy = this.foot(c, c.x, c.z); if (fy !== null && fy < c.y) c.y = Math.max(fy, c.y - dt * 22); }   // the floor was removed: fall
    c.gait += ((moving || (c.mv === 'fly' && c.alt > 0) ? 1 : 0) - c.gait) * Math.min(1, dt * 9);
    c.hop = c.mv === 'hop' && moving ? Math.abs(Math.sin((Anim.t + c.ph) * 9)) * (c.it.id === 'frog' ? 1.8 : 1.1) : c.hop * Math.max(0, 1 - dt * 12);
    if (c.mv === 'fly' && c.alt < 12) c.hop = Math.sin((Anim.t + c.ph) * 5) * .5;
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
    const wet = this.w.T.h < WL - 1, list = (this.kinds[tag] || []).filter(it => { const m = it.meta.animal.move; if (!this.on(lifeOf(it))) return false; return m === 'fly' || (wet ? m === 'swim' : m !== 'swim'); });
    if (!list.length) return;
    let it = null; for (let t = 0; t < 6 && !it; t++) { const c = list[Math.floor(Math.random() * list.length)]; if (Math.random() < (FAUNA_RARE[c.id] || 1)) it = c; }
    if (!it) return;
    // visitors and fairy-tale creatures stay a rare sight: a few of each category around the player at most
    const kd = lifeOf(it); if ((kd === 'alien' || kd === 'magic') && this.list.reduce((k, c) => k + (!c.own && lifeOf(c.it) === kd ? 1 : 0), 0) >= 4) return;
    const mv = it.meta.animal.move, n = 1 + Math.floor(Math.random() * (FAUNA_GROUP[it.id] || 1));
    for (let i = 0; i < n && this.n < FAUNA_MAX; i++) {
      const sx = x + (i ? (Math.random() - .5) * 12 : 0), sz = z + (i ? (Math.random() - .5) * 12 : 0); if (!this.loaded(sx, sz)) continue;
      const g = Math.floor(this.w.T.at(sx, sz)); let y;
      if (mv === 'fly') y = Math.max(g, WL) + 10 + Math.random() * 20;
      else if (mv === 'swim') { if (!this.water(sx, WL - 1, sz)) continue; y = it.id === 'fish' ? WL - 2.5 : WL - .12; }
      else { y = this.drop(sx, g + 8, sz); if (y == null || this.water(sx, y + 1, sz)) continue; }
      const c = this.make(it, sx, y, sz, Math.random() * TAU, null, false); if (mv === 'fly' && c.alt < 12) c.y = Math.max(g, WL) + c.alt;
      this.n++;
    }
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf) return;
    const ready = Lib.done && Lib.loaded >= Lib.total;
    if (this.pending && ready) { for (const s of this.pending) { const it = Lib.byId[s[0]]; if (it && it.state === 2 && it.meta.animal) this.make(it, s[1], s[2], s[3], s[4], s[5], true); } this.pending = null; }
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i], d = Math.hypot(c.x - p.x, c.z - p.z);
      if (!c.own) { if (d > 185 || !this.loaded(c.x, c.z)) { this.list.splice(i, 1); continue; } n++; }
      else if (!this.loaded(c.x, c.z)) continue;
      this.step(c, dt, p);
    }
    this.n = n;
    this.spT -= dt;
    if (this.spT <= 0 && ready) { this.spT = .6; if (this.wild() && n < FAUNA_MAX) this.spawn(p); }
  },
  // ---- drawing ----
  draw(cam) {
    if (!this.list.length) return;
    const t0 = Anim.t, e = cam.eye;
    for (const c of this.list) {
      const r = Math.max(c.rad, c.ht) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]);
      if (d > 70 + c.rad * 45 || !cam.boxVisible(c.x - r, c.y - 1, c.z - r, c.x + r, c.y + c.ht + 2, c.z + r)) continue;
      const M = c.inst.M, s = c.it.model.size, cs = Math.cos(c.yaw) * .25, sn = Math.sin(c.yaw) * .25, hx = s[0] / 2, hz = s[2] / 2;
      M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = 0; M[5] = .25; M[6] = 0; M[7] = 0; M[8] = sn; M[9] = 0; M[10] = cs; M[11] = 0;
      M[12] = c.x - (cs * hx + sn * hz); M[13] = c.y + c.hop; M[14] = c.z - (-sn * hx + cs * hz); M[15] = 1;
      c.inst.gait = c.gait; Anim.t = t0 + c.ph; drawInst(c.inst, 0);
    }
    Anim.t = t0;
  },
  // ---- tapping: a ray against the "balls" of the creatures ----
  pick(o, d, maxT) {
    let best = null, bt = maxT;
    for (const c of this.list) {
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { crt: best, t: bt } : null;
  },
  tap(c, mode) {
    const nm = (c.it.meta.emoji || '🐾') + ' ' + c.it.name;
    if (mode === 'del') {
      if (c.own) { this.list.splice(this.list.indexOf(c), 1); Sfx.play('break'); Save.touch(); toast(nm + tr(' — отпущен на волю', ' — set free')); }
      else { c.tx = c.x + (c.x - Walk.p.x) * 4; c.tz = c.z + (c.z - Walk.p.z) * 4; c.go = true; c.run = 1.8; toast(nm + tr(' — кыш!', ' — shoo!')); }
      return;
    }
    Sfx.animal(c.it.id); c.go = false; c.wait = 1.5; c.yaw = Math.atan2(Walk.p.x - c.x, Walk.p.z - c.z);
    toast(nm + (FAUNA_SAY[c.it.id] ? ': ' + FAUNA_SAY[c.it.id] : '') + (c.own ? ' ❤️' : ''), 1600);
  },
};
