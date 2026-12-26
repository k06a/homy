// ---------- flat binary simulation state v2 (64 KB = 1 WASM linear memory page, 1024 movers) ----------
// Manages the deterministic simulation state in a contiguous 64 KB flat buffer for all world movers (players, peers, lock agents,
// vehicles, citizens, fauna, aircraft, ships, trains, balls). Enables O(1) snapshots and 64-tick rollbacks with zero GC allocations.
const SIM_RECORD_SIZE = 64; // 4x i32 header (16B) + 8x f32 pose (32B) + 2x f64 aux (16B)
const SIM_MAX_ENTITIES = 512; // 512 * 64 = 32768 bytes (half a WASM page)
const SIM_SNAPSHOT_TICKS = 64; // ring buffer capacity (~3.2 seconds at 20Hz)
const SIM_KIND = { PLAYER: 1, PEER: 2, LOCK: 3, VEH: 4, BALL: 5, CITIZEN: 6, FAUNA: 7, AIR: 8, SEA: 9, RAIL: 10 };

const SimState = {
  buf: new ArrayBuffer(SIM_MAX_ENTITIES * SIM_RECORD_SIZE),
  u8: null,
  f32: null,
  f64: null,
  i32: null,

  snapBuf: null,   // (2 MB: made by the first snapshot, a thread that takes none holds none)
  snapU8: null,
  snapTicks: new Int32Array(SIM_SNAPSHOT_TICKS).fill(-1),
  snapCounts: new Int32Array(SIM_SNAPSHOT_TICKS),

  slots: new Map(),
  freeSlots: [],
  nextSlot: 0,
  maxSlot: 0,
  count: 0,
  epoch: 0,
  _pt: { x: 0, z: 0, dx: 0, dz: 1, i: 0 },
  _pose: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 },

  init() {
    this.u8 = new Uint8Array(this.buf);
    this.f32 = new Float32Array(this.buf);
    this.f64 = new Float64Array(this.buf);
    this.i32 = new Int32Array(this.buf);
    this.reset();
  },

  reset() {
    if (!this.u8) return this.init();
    if (this.maxSlot > 0) this.u8.fill(0, 0, this.maxSlot * SIM_RECORD_SIZE);
    this.snapTicks.fill(-1);
    this.snapCounts.fill(0);
    this.slots.clear();
    this.freeSlots.length = 0;
    this.nextSlot = 0;
    this.maxSlot = 0;
    this.count = 0;
    this.epoch = 0;
  },

  hash(id) {
    if (typeof id === 'number') return id | 0;
    const s = String(id);
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h | 0;
  },

  alloc(id, kind = 0, owner = 0) {
    const h = this.hash(id);
    let slot = this.slots.get(h);
    if (slot !== undefined) {
      const b = slot << 4;
      this.i32[b + 1] = kind | 0;
      this.i32[b + 2] = owner | 0;
      return slot;
    }
    if (this.freeSlots.length > 0) slot = this.freeSlots.pop();
    else if (this.nextSlot < SIM_MAX_ENTITIES) slot = this.nextSlot++;
    else return -1;

    this.slots.set(h, slot);
    this.count++;
    if (slot + 1 > this.maxSlot) this.maxSlot = slot + 1;

    const b = slot << 4;
    this.u8.fill(0, slot * SIM_RECORD_SIZE, (slot + 1) * SIM_RECORD_SIZE);
    this.i32[b + 0] = h;
    this.i32[b + 1] = kind | 0;
    this.i32[b + 2] = owner | 0;
    this.i32[b + 3] = 1;
    return slot;
  },

  free(id) {
    const h = this.hash(id);
    const slot = this.slots.get(h);
    if (slot !== undefined) this._freeSlot(slot, h);
  },

  _freeSlot(slot, h) {
    const b = slot << 4;
    this.i32[b + 3] = 0;
    this.slots.delete(h);
    this.freeSlots.push(slot);
    this.count--;
    while (this.maxSlot > 0 && !(this.i32[((this.maxSlot - 1) << 4) + 3] & 1)) this.maxSlot--;
  },

  slotOf(id) { return this.slots.get(this.hash(id)); },

  setPose(slot, x, y, z, vx = 0, vy = 0, vz = 0, yaw = 0, pitch = 0) {
    if (slot < 0 || slot >= SIM_MAX_ENTITIES) return;
    const b = slot << 4;
    this.f32[b + 4] = x; this.f32[b + 5] = y; this.f32[b + 6] = z;
    this.f32[b + 7] = vx; this.f32[b + 8] = vy; this.f32[b + 9] = vz;
    this.f32[b + 10] = yaw; this.f32[b + 11] = pitch;
  },

  setAux(slot, a0 = 0, a1 = 0) {
    if (slot < 0 || slot >= SIM_MAX_ENTITIES) return;
    const b64 = slot << 3;
    this.f64[b64 + 6] = a0; this.f64[b64 + 7] = a1;
  },

  getPose(slot, out = {}) {
    if (slot < 0 || slot >= SIM_MAX_ENTITIES) return null;
    const b = slot << 4;
    out.x = this.f32[b + 4]; out.y = this.f32[b + 5]; out.z = this.f32[b + 6];
    out.vx = this.f32[b + 7]; out.vy = this.f32[b + 8]; out.vz = this.f32[b + 9];
    out.yaw = this.f32[b + 10]; out.pitch = this.f32[b + 11];
    return out;
  },

  getAux0(slot) { return slot >= 0 && slot < SIM_MAX_ENTITIES ? this.f64[(slot << 3) + 6] : 0; },
  getAux1(slot) { return slot >= 0 && slot < SIM_MAX_ENTITIES ? this.f64[(slot << 3) + 7] : 0; },

  _putAuto(id, kind, owner, ep, x, y, z, vx, vy, vz, yaw, pitch, a0 = 0, a1 = 0) {
    const slot = this.alloc(id, kind, owner);
    if (slot < 0) return -1;
    this.i32[(slot << 4) + 3] = 3 | (ep << 8);
    this.setPose(slot, x, y, z, vx, vy, vz, yaw, pitch);
    this.setAux(slot, a0, a1);
    return slot;
  },

  // Direct registration hook for unified Sim.step movers (Citizen, Fauna, Aqua, Plane, Ships, Train)
  syncMover(id, kind, owner, o) {
    if (!o) return -1;
    const yaw = o.yaw != null ? o.yaw : (o.a || 0), sp = o.v || 0;
    const vx = o.vx != null ? o.vx : Math.sin(yaw) * sp;
    const vz = o.vz != null ? o.vz : Math.cos(yaw) * sp;
    return this._putAuto(id, kind, owner | 0, this.epoch || 1,
      o.x || 0, o.y || 0, o.z || 0, vx, o.vy || 0, vz, yaw, o.pitch || 0, o.s || 0, sp);
  },

  capture(w) {
    const ep = ((this.epoch + 1) & 0x7fff) || 1;
    this.epoch = ep;

    const p = (w && (w.player || w.p)) || (typeof Walk !== 'undefined' && Walk.p) || null;
    const me = typeof Lock !== 'undefined' ? Lock.me() : 0;
    if (p) {
      this._putAuto('player.local', SIM_KIND.PLAYER, me, ep,
        p.x || 0, p.y || 0, p.z || 0, p.vx || 0, p.vy || 0, p.vz || 0, p.yaw || 0, p.pitch || 0);
    }

    const pls = (w && w.players) || (typeof Net !== 'undefined' && Net.players) || null;
    if (pls) {
      const iter = pls instanceof Map ? pls.entries() : Array.isArray(pls) ? pls.map((q, i) => [q && q.id != null ? q.id : i, q]) : [];
      for (const [pid, pl] of iter) {
        if (!pl) continue;
        if (typeof pl.x === 'number') {
          this._putAuto('peer.' + pid, SIM_KIND.PEER, pid | 0, ep,
            pl.x, pl.y || 0, pl.z || 0, pl.vx || 0, pl.vy || 0, pl.vz || 0, pl.yaw || 0, pl.pitch || 0);
        } else if (pl.c && typeof pl.c.x === 'number') {
          const pv = pl.pv;
          this._putAuto('peer.' + pid, SIM_KIND.PEER, pid | 0, ep,
            pl.c.x, pl.c.y || 0, pl.c.z || 0, pv ? pv[1] || 0 : 0, pv ? pv[2] || 0 : 0, pv ? pv[3] || 0 : 0, pl.c.yaw || 0, 0);
        } else if (pl.to && pl.to.length >= 5) {
          const pv = pl.pv;
          this._putAuto('peer.' + pid, SIM_KIND.PEER, pid | 0, ep,
            pl.to[1], pl.to[2], pl.to[3], pv ? pv[1] || 0 : 0, pv ? pv[2] || 0 : 0, pv ? pv[3] || 0 : 0, pl.to[4] || 0, pl.to[6] || 0);
        }
      }
    }

    const L = (w && w.lock) || (typeof Lock !== 'undefined' ? Lock : null);
    if (L && L.A) {
      for (const [id, a] of L.A) {
        if (!a || a.gone || !a.s) continue;
        const s = a.s;
        if (s.r && L.line) {
          const ln = L.line(s.r), pt = ln ? L.pt(ln, s.s || 0, this._pt) : null;
          const x = pt ? pt.x : (s.hx || s.x || 0), z = pt ? pt.z : (s.hz || s.z || 0);
          const yaw = pt ? (typeof Dm !== 'undefined' ? Dm.atan2(pt.dx, pt.dz) : Math.atan2(pt.dx, pt.dz)) : (s.hy || s.yaw || 0);
          const sp = s.v || 0;
          this._putAuto('lock.' + id, SIM_KIND.LOCK, a.o | 0, ep,
            x, s.y || 0, z, pt ? pt.dx * sp : 0, s.vy || 0, pt ? pt.dz * sp : 0, yaw, s.pitch || 0, s.s || 0, sp);
        } else {
          this._putAuto('lock.' + id, SIM_KIND.LOCK, a.o | 0, ep,
            s.x || 0, s.y || 0, s.z || 0, s.vx || 0, s.vy || 0, s.vz || 0,
            s.yaw != null ? s.yaw : (s.a || 0), s.pitch || 0, s.s || 0, s.v != null ? s.v : (s.k || 0));
        }
      }
    }
    if (L && L.S) {
      for (const [id, s] of L.S) {
        if (!s || (L.A && L.A.has(id))) continue;
        this._putAuto('locks.' + id, SIM_KIND.LOCK, 0, ep,
          s.x || 0, s.y || 0, s.z || 0, s.vx || 0, s.vy || 0, s.vz || 0,
          s.yaw != null ? s.yaw : (s.a || 0), s.pitch || 0, s.s || 0, s.v || 0);
      }
    }

    const cars = (w && (w.cars || w.movers)) || (typeof Town !== 'undefined' && Town.cars) || null;
    if (Array.isArray(cars)) {
      for (let i = 0; i < cars.length && this.count < SIM_MAX_ENTITIES - 64; i++) {
        const c = cars[i];
        if (!c || c.hid) continue;
        if (!w && p && (c.x - p.x) * (c.x - p.x) + (c.z - p.z) * (c.z - p.z) > 160000) continue;
        const cid = 'car.' + (c.id != null ? c.id : c.seed != null ? (c.seed >>> 0) : i);
        const yaw = c.yaw || 0, sp = c.v || 0;
        const vx = c.vx != null ? c.vx : Math.sin(yaw) * sp;
        const vz = c.vz != null ? c.vz : Math.cos(yaw) * sp;
        this._putAuto(cid, SIM_KIND.VEH, 0, ep, c.x || 0, c.y || 0, c.z || 0, vx, c.vy || 0, vz, yaw, c.pitch || 0, c.s || 0, sp);
      }
    }

    const citizens = (w && w.citizens) || (typeof Folk !== 'undefined' && Folk.liveList ? Folk.liveList() : null);
    if (Array.isArray(citizens)) {
      for (let i = 0; i < citizens.length && this.count < SIM_MAX_ENTITIES - 32; i++) {
        const m = citizens[i];
        if (!m || m.lv === 0) continue;
        const mid = 'cit.' + (m.id != null ? m.id : i);
        this._putAuto(mid, SIM_KIND.CITIZEN, 0, ep, m.x || 0, m.y || 0, m.z || 0, m.vx || 0, m.vy || 0, m.vz || 0, m.yaw || 0, 0, m.vMeme || 0, m.v || 0);
      }
    }

    const fauna = (w && w.fauna) || (typeof Fauna !== 'undefined' && Fauna.list) || null;
    if (Array.isArray(fauna)) {
      for (let i = 0; i < fauna.length && this.count < SIM_MAX_ENTITIES - 16; i++) {
        const f = fauna[i];
        if (!f) continue;
        if (!w && p && (f.x - p.x) * (f.x - p.x) + (f.z - p.z) * (f.z - p.z) > 160000) continue;
        const fid = 'fau.' + (f.id != null ? f.id : f.nid != null ? f.nid : f.seed != null ? (f.seed >>> 0) : i);
        this._putAuto(fid, SIM_KIND.FAUNA, 0, ep, f.x || 0, f.y || 0, f.z || 0, f.vx || 0, f.vy || 0, f.vz || 0, f.yaw || f.a || 0, f.pitch || 0, 0, f.v != null ? f.v : (f.sp || 0));
      }
    }

    const balls = (w && w.balls) || (typeof Ball !== 'undefined' && Ball.list) || null;
    if (Array.isArray(balls)) {
      for (let i = 0; i < balls.length && this.count < SIM_MAX_ENTITIES; i++) {
        const b = balls[i];
        if (!b) continue;
        const bid = 'ball.' + (b.id != null ? b.id : i);
        this._putAuto(bid, SIM_KIND.BALL, 0, ep, b.x || 0, b.y || 0, b.z || 0, b.vx || 0, b.vy || 0, b.vz || 0, b.yaw || 0, b.pitch || 0);
      }
    }

    for (let i = this.maxSlot - 1; i >= 0; i--) {
      const b = i << 4, fl = this.i32[b + 3];
      if ((fl & 3) === 3 && (fl >>> 8) !== ep) this._freeSlot(i, this.i32[b]);
    }
    return this.count;
  },

  apply(w, skipLockAgents = false) {
    const P = this._pose;
    const L = (w && w.lock) || (typeof Lock !== 'undefined' ? Lock : null);
    if (!skipLockAgents && L && L.A) {
      for (const [id, a] of L.A) {
        if (!a || a.gone || !a.s) continue;
        const slot = this.slotOf('lock.' + id);
        if (slot === undefined) continue;
        this.getPose(slot, P);
        const s = a.s;
        if (s.r) { s.s = this.getAux0(slot); s.v = this.getAux1(slot); }
        else {
          if ('x' in s) s.x = P.x; if ('y' in s) s.y = P.y; if ('z' in s) s.z = P.z;
          if ('vx' in s) s.vx = P.vx; if ('vy' in s) s.vy = P.vy; if ('vz' in s) s.vz = P.vz;
          if ('yaw' in s) s.yaw = P.yaw; else if ('a' in s) s.a = P.yaw;
          if ('pitch' in s) s.pitch = P.pitch;
        }
      }
    }
    if (!skipLockAgents && L && L.S) {
      for (const [id, s] of L.S) {
        if (!s || (L.A && L.A.has(id))) continue;
        const slot = this.slotOf('locks.' + id);
        if (slot === undefined) continue;
        this.getPose(slot, P);
        if ('x' in s) s.x = P.x; if ('y' in s) s.y = P.y; if ('z' in s) s.z = P.z;
        if ('vx' in s) s.vx = P.vx; if ('vy' in s) s.vy = P.vy; if ('vz' in s) s.vz = P.vz;
        if ('yaw' in s) s.yaw = P.yaw; else if ('a' in s) s.a = P.yaw;
        if ('pitch' in s) s.pitch = P.pitch;
        if ('s' in s) s.s = this.getAux0(slot);
        if ('v' in s) s.v = this.getAux1(slot);
      }
    }

    if (skipLockAgents && !w) return;

    const p = (w && (w.player || w.p)) || (w ? null : (typeof Walk !== 'undefined' && Walk.p) || null);
    if (p) {
      const slot = this.slotOf('player.local');
      if (slot !== undefined) {
        this.getPose(slot, P);
        p.x = P.x; p.y = P.y; p.z = P.z; p.vy = P.vy; p.yaw = P.yaw;
        if ('vx' in p) p.vx = P.vx; if ('vz' in p) p.vz = P.vz; if ('pitch' in p) p.pitch = P.pitch;
      }
    }

    const pls = (w && w.players) || (w ? null : (typeof Net !== 'undefined' && Net.players) || null);
    if (pls) {
      const iter = pls instanceof Map ? pls.entries() : Array.isArray(pls) ? pls.map((q, i) => [q && q.id != null ? q.id : i, q]) : [];
      for (const [pid, pl] of iter) {
        if (!pl) continue;
        const slot = this.slotOf('peer.' + pid);
        if (slot === undefined) continue;
        this.getPose(slot, P);
        if (typeof pl.x === 'number') {
          pl.x = P.x; pl.y = P.y; pl.z = P.z;
          if ('vx' in pl) pl.vx = P.vx; if ('vy' in pl) pl.vy = P.vy; if ('vz' in pl) pl.vz = P.vz;
          if ('yaw' in pl) pl.yaw = P.yaw; if ('pitch' in pl) pl.pitch = P.pitch;
        } else {
          if (pl.c && typeof pl.c.x === 'number') { pl.c.x = P.x; pl.c.y = P.y; pl.c.z = P.z; pl.c.yaw = P.yaw; }
          if (pl.to && pl.to.length >= 5) { pl.to[1] = P.x; pl.to[2] = P.y; pl.to[3] = P.z; pl.to[4] = P.yaw; }
        }
      }
    }

    const cars = (w && (w.cars || w.movers)) || (w ? null : (typeof Town !== 'undefined' && Town.cars) || null);
    if (Array.isArray(cars)) {
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i]; if (!c) continue;
        const cid = 'car.' + (c.id != null ? c.id : c.seed != null ? (c.seed >>> 0) : i);
        const slot = this.slotOf(cid); if (slot === undefined) continue;
        this.getPose(slot, P);
        c.x = P.x; c.y = P.y; c.z = P.z; c.yaw = P.yaw;
        if ('vx' in c) c.vx = P.vx; if ('vy' in c) c.vy = P.vy; if ('vz' in c) c.vz = P.vz;
        if ('pitch' in c) c.pitch = P.pitch;
        if ('s' in c) c.s = this.getAux0(slot); if ('v' in c) c.v = this.getAux1(slot);
      }
    }

    const citizens = (w && w.citizens) || (w ? null : (typeof Folk !== 'undefined' && Folk.liveList ? Folk.liveList() : null));
    if (Array.isArray(citizens)) {
      for (let i = 0; i < citizens.length; i++) {
        const m = citizens[i]; if (!m) continue;
        const mid = 'cit.' + (m.id != null ? m.id : i);
        const slot = this.slotOf(mid); if (slot === undefined) continue;
        this.getPose(slot, P);
        m.x = P.x; m.y = P.y; m.z = P.z; m.yaw = P.yaw;
        if ('vx' in m) m.vx = P.vx; if ('vy' in m) m.vy = P.vy; if ('vz' in m) m.vz = P.vz;
        const vm = this.getAux0(slot), sp = this.getAux1(slot);
        if (vm) { m.vMeme = vm; if (m.ag) m.ag.vMeme = vm; }
        if ('v' in m) m.v = sp;
      }
    }

    const fauna = (w && w.fauna) || (w ? null : (typeof Fauna !== 'undefined' && Fauna.list) || null);
    if (Array.isArray(fauna)) {
      for (let i = 0; i < fauna.length; i++) {
        const f = fauna[i]; if (!f) continue;
        const fid = 'fau.' + (f.id != null ? f.id : f.nid != null ? f.nid : f.seed != null ? (f.seed >>> 0) : i);
        const slot = this.slotOf(fid); if (slot === undefined) continue;
        this.getPose(slot, P);
        f.x = P.x; f.y = P.y; f.z = P.z;
        if ('yaw' in f) f.yaw = P.yaw; else if ('a' in f) f.a = P.yaw;
        if ('pitch' in f) f.pitch = P.pitch;
        if ('vx' in f) f.vx = P.vx; if ('vy' in f) f.vy = P.vy; if ('vz' in f) f.vz = P.vz;
        if ('v' in f) f.v = this.getAux1(slot); else if ('sp' in f) f.sp = this.getAux1(slot);
      }
    }

    const balls = (w && w.balls) || (w ? null : (typeof Ball !== 'undefined' && Ball.list) || null);
    if (Array.isArray(balls)) {
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]; if (!b) continue;
        const bid = 'ball.' + (b.id != null ? b.id : i);
        const slot = this.slotOf(bid); if (slot === undefined) continue;
        this.getPose(slot, P);
        b.x = P.x; b.y = P.y; b.z = P.z; b.vx = P.vx; b.vy = P.vy; b.vz = P.vz;
        if ('yaw' in b) b.yaw = P.yaw; if ('pitch' in b) b.pitch = P.pitch;
      }
    }
    return true;
  },

  rollback(tick, w, skipLockAgents = false) {
    if (!this.restore(tick)) return false;
    this.apply(w, skipLockAgents);
    return true;
  },

  hasSnapshot(tick) {
    const slotIdx = (tick % SIM_SNAPSHOT_TICKS + SIM_SNAPSHOT_TICKS) % SIM_SNAPSHOT_TICKS;
    return this.snapTicks[slotIdx] === tick;
  },

  snapshot(tick) {
    const slotIdx = (tick % SIM_SNAPSHOT_TICKS + SIM_SNAPSHOT_TICKS) % SIM_SNAPSHOT_TICKS;
    const offset = slotIdx * (SIM_MAX_ENTITIES * SIM_RECORD_SIZE);
    const bytes = this.maxSlot * SIM_RECORD_SIZE;
    if (!this.snapU8) this.snapU8 = new Uint8Array(this.snapBuf = new ArrayBuffer(SIM_SNAPSHOT_TICKS * SIM_MAX_ENTITIES * SIM_RECORD_SIZE));
    if (bytes > 0) this.snapU8.set(this.u8.subarray(0, bytes), offset);
    this.snapTicks[slotIdx] = tick;
    this.snapCounts[slotIdx] = this.maxSlot;
    return slotIdx;
  },

  restore(tick) {
    const slotIdx = (tick % SIM_SNAPSHOT_TICKS + SIM_SNAPSHOT_TICKS) % SIM_SNAPSHOT_TICKS;
    if (this.snapTicks[slotIdx] !== tick) return false;
    const used = this.snapCounts[slotIdx];
    const offset = slotIdx * (SIM_MAX_ENTITIES * SIM_RECORD_SIZE);
    const bytes = used * SIM_RECORD_SIZE;
    if (bytes > 0) this.u8.set(this.snapU8.subarray(offset, offset + bytes), 0);
    if (this.maxSlot > used) this.u8.fill(0, bytes, this.maxSlot * SIM_RECORD_SIZE);

    this.maxSlot = used;
    this.nextSlot = used;
    this.slots.clear();
    this.freeSlots.length = 0;
    this.count = 0;
    for (let i = used - 1; i >= 0; i--) {
      const b = i << 4;
      if (this.i32[b + 3] & 1) { this.slots.set(this.i32[b], i); this.count++; }
      else this.freeSlots.push(i);
    }
    return true;
  },

  digest() {
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < this.maxSlot; i++) {
      const b = i << 4;
      if (!(this.i32[b + 3] & 1)) continue;
      h = Math.imul(h ^ this.i32[b + 0], 16777619);
      h = Math.imul(h ^ this.i32[b + 1], 16777619);
      for (let w = 4; w < 16; w++) h = Math.imul(h ^ this.i32[b + w], 16777619);
    }
    return h >>> 0;
  },
};

SimState.init();

if (typeof globalThis !== 'undefined') {
  globalThis.SimState = SimState;
  globalThis.SIM_RECORD_SIZE = SIM_RECORD_SIZE;
  globalThis.SIM_MAX_ENTITIES = SIM_MAX_ENTITIES;
  globalThis.SIM_SNAPSHOT_TICKS = SIM_SNAPSHOT_TICKS;
  globalThis.SIM_KIND = SIM_KIND;
}
