// ---------- flat binary simulation state (WASM linear memory compatible) ----------
// Manages the deterministic simulation state in a contiguous flat buffer (64 KB page-aligned).
// Enables instant O(1) snapshots and rollbacks via buffer copy without JS heap allocations or GC pressure.
const SIM_RECORD_SIZE = 128; // bytes per entity (32 x 32-bit words)
const SIM_MAX_ENTITIES = 512;
const SIM_SNAPSHOT_TICKS = 64; // ring buffer capacity (~3.2 seconds at 20Hz)

const SimState = {
  // Current live simulation state buffer (512 * 128 = 65536 bytes = exactly 1 WASM memory page)
  buf: new ArrayBuffer(SIM_MAX_ENTITIES * SIM_RECORD_SIZE),
  u8: null,
  f64: null,
  i32: null,

  // Snapshot ring buffer (64 slots * 65536 bytes = 4 MB)
  snapBuf: new ArrayBuffer(SIM_SNAPSHOT_TICKS * SIM_MAX_ENTITIES * SIM_RECORD_SIZE),
  snapU8: null,
  snapTicks: new Int32Array(SIM_SNAPSHOT_TICKS).fill(-1),

  // Fast entity slot mapping: idHash -> slotIndex
  slots: new Map(),
  freeSlots: [],
  count: 0,

  init() {
    this.u8 = new Uint8Array(this.buf);
    this.f64 = new Float64Array(this.buf);
    this.i32 = new Int32Array(this.buf);
    this.snapU8 = new Uint8Array(this.snapBuf);
    this.reset();
  },

  reset() {
    if (!this.u8) this.init();
    this.u8.fill(0);
    this.snapU8.fill(0);
    this.snapTicks.fill(-1);
    this.slots.clear();
    this.freeSlots = [];
    for (let i = SIM_MAX_ENTITIES - 1; i >= 0; i--) this.freeSlots.push(i);
    this.count = 0;
  },

  hash(id) {
    if (typeof id === 'number') return id | 0;
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < id.length; i++) {
      h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    }
    return h | 0;
  },

  alloc(id, kind = 0, owner = 0) {
    const h = this.hash(id);
    let slot = this.slots.get(h);
    if (slot !== undefined) return slot;

    if (this.freeSlots.length === 0) return -1;
    slot = this.freeSlots.pop();
    this.slots.set(h, slot);
    this.count++;

    const base32 = slot * (SIM_RECORD_SIZE >> 2);
    this.i32[base32 + 0] = h;
    this.i32[base32 + 1] = kind;
    this.i32[base32 + 2] = owner;
    this.i32[base32 + 3] = 1; // active flag

    return slot;
  },

  free(id) {
    const h = this.hash(id);
    const slot = this.slots.get(h);
    if (slot === undefined) return;

    const base32 = slot * (SIM_RECORD_SIZE >> 2);
    this.i32[base32 + 3] = 0; // inactive

    this.slots.delete(h);
    this.freeSlots.push(slot);
    this.count--;
  },

  slotOf(id) {
    return this.slots.get(this.hash(id));
  },

  // Set standard transform fields (x, y, z, vx, vy, vz, yaw, pitch)
  setPose(slot, x, y, z, vx = 0, vy = 0, vz = 0, yaw = 0, pitch = 0) {
    if (slot < 0 || slot >= SIM_MAX_ENTITIES) return;
    const base64 = slot * (SIM_RECORD_SIZE >> 3);
    // Float64 slots: 2..9 (offset 16 bytes to 79 bytes)
    this.f64[base64 + 2] = x;
    this.f64[base64 + 3] = y;
    this.f64[base64 + 4] = z;
    this.f64[base64 + 5] = vx;
    this.f64[base64 + 6] = vy;
    this.f64[base64 + 7] = vz;
    this.f64[base64 + 8] = yaw;
    this.f64[base64 + 9] = pitch;
  },

  getPose(slot, out = {}) {
    if (slot < 0 || slot >= SIM_MAX_ENTITIES) return null;
    const base64 = slot * (SIM_RECORD_SIZE >> 3);
    out.x = this.f64[base64 + 2];
    out.y = this.f64[base64 + 3];
    out.z = this.f64[base64 + 4];
    out.vx = this.f64[base64 + 5];
    out.vy = this.f64[base64 + 6];
    out.vz = this.f64[base64 + 7];
    out.yaw = this.f64[base64 + 8];
    out.pitch = this.f64[base64 + 9];
    return out;
  },

  // O(1) full simulation snapshot without any object allocation
  snapshot(tick) {
    const slotIdx = (tick % SIM_SNAPSHOT_TICKS + SIM_SNAPSHOT_TICKS) % SIM_SNAPSHOT_TICKS;
    const offset = slotIdx * (SIM_MAX_ENTITIES * SIM_RECORD_SIZE);
    this.snapU8.set(this.u8, offset);
    this.snapTicks[slotIdx] = tick;
    return slotIdx;
  },

  // O(1) rollback / restore of the simulation state to a past tick
  restore(tick) {
    const slotIdx = (tick % SIM_SNAPSHOT_TICKS + SIM_SNAPSHOT_TICKS) % SIM_SNAPSHOT_TICKS;
    if (this.snapTicks[slotIdx] !== tick) return false; // expired or missing checkpoint

    const offset = slotIdx * (SIM_MAX_ENTITIES * SIM_RECORD_SIZE);
    const slice = this.snapU8.subarray(offset, offset + (SIM_MAX_ENTITIES * SIM_RECORD_SIZE));
    this.u8.set(slice);

    // Rebuild index
    this.slots.clear();
    this.freeSlots = [];
    this.count = 0;
    for (let i = 0; i < SIM_MAX_ENTITIES; i++) {
      const base32 = i * (SIM_RECORD_SIZE >> 2);
      if (this.i32[base32 + 3]) { // active
        this.slots.set(this.i32[base32 + 0], i);
        this.count++;
      } else {
        this.freeSlots.push(i);
      }
    }
    return true;
  }
};

SimState.init();

if (typeof globalThis !== 'undefined') {
  globalThis.SimState = SimState;
}
