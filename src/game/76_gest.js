// ---------- Gesture recognizers: UIGestureRecognizer's state machine for pointers in space ----------
// A pointer is anything that goes down, moves and lifts: a pinching hand, a squeezed controller grip (a finger on glass would do as well).
// The host makes one — { hand: 'left' | 'right' | '', kind } — and tells the coordinator: down(p), move(p, [x, y, z]) every frame, up(p), tick(dt).
// Distances are in the host's physical units (metres in VR), times in milliseconds.
//   Gestures.add(g, …)            — recognizers, in the order they are asked
//   Gestures.requireToFail(g, b)  — g may begin only after b gave up on the same pointers; when b begins, g is cancelled
// Recognizers report through onBegan / onChanged / onEnded / onCancelled. Discrete ones (taps) only fire onEnded.
const GST = { POSSIBLE: 0, BEGAN: 1, CHANGED: 2, ENDED: 3, FAILED: 4, CANCELLED: 5 };
const gdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
class Gesture {
  constructor(o) { this.state = GST.POSSIBLE; this.enabled = true; this.hand = ''; this.kind = ''; this.ps = []; this.co = null; this.onBegan = this.onChanged = this.onEnded = this.onCancelled = null; Object.assign(this, o); }
  get active() { return this.state === GST.BEGAN || this.state === GST.CHANGED; }
  takes(p) { return (!this.hand || p.hand === this.hand) && (!this.kind || p.kind === this.kind); }
  // still undecided about pointers it shares with g: g has to wait
  blocks(g) { return this.ps.length > 0; }
  // POSSIBLE → BEGAN, if the recognizers this one depends on allow it (wait: stay POSSIBLE; deny: FAILED)
  tryBegin(...a) {
    const d = this.co ? this.co.canBegin(this) : 1;
    if (d < 0) this.state = GST.FAILED;
    if (d <= 0) return false;
    this.state = GST.BEGAN; if (this.onBegan) this.onBegan(...a); return true;
  }
  finish(...a) { const on = this.active; this.state = GST.POSSIBLE; if (on && this.onEnded) this.onEnded(...a); }
  // out of the current interaction: CANCELLED when it was running, FAILED otherwise; back to POSSIBLE once all its pointers lift
  cancel() { if (this.active) { this.state = GST.CANCELLED; if (this.onCancelled) this.onCancelled(); } else this.state = GST.FAILED; }
  down(p, t) {} up(p, t) {} tick(dt, t) {}
}
// n quick taps (pinches) in a row, by any of its pointers; a pointer held too long or moved too far is not a tap
class GTap extends Gesture {
  constructor(o) { super(Object.assign({ taps: 1, maxDur: 350, gap: 500, maxMove: .02 }, o)); this.n = 0; this.last = 0; }
  cand(p, t) { return t - p.t <= this.maxDur && p.m <= this.maxMove; }
  blocks(g) { const t = now(); return this.ps.some(p => (!g || g.ps.includes(p)) && this.cand(p, t)); }
  up(p, t) {
    if (this.state !== GST.POSSIBLE || !this.cand(p, t)) return;
    if (t - this.last > this.gap) this.n = 0;
    this.n++; this.last = t; if (this.n < this.taps) return;
    this.n = 0; this.state = GST.ENDED; if (this.onEnded) this.onEnded(p); this.state = GST.POSSIBLE;
  }
}
// one pointer dragged away from where it went down: onChanged(p, dt) every frame, the offset is p.p − p.o
class GPan extends Gesture {
  constructor(o) { super(Object.assign({ minMove: .014 }, o)); }
  down() { if (this.ps.length > 1) this.cancel(); }
  tick(dt) {
    const p = this.ps[0]; if (!p || !p.p) return;
    if (this.state === GST.POSSIBLE) { if (p.m < this.minMove || !this.tryBegin(p)) return; } else this.state = GST.CHANGED;
    if (this.onChanged) this.onChanged(p, dt);
  }
  up(p) { this.finish(p); }
}
// two pointers: onChanged(k), k — the distance between them against the distance when the gesture began
class GZoom extends Gesture {
  blocks() { return this.ps.length >= 2; }
  tick() {
    if (this.state === GST.POSSIBLE) { if (this.ps.length !== 2 || !this.tryBegin()) return; this.d0 = 0; }
    const [a, b] = this.ps; if (!a.p || !b.p) return;
    const d = Math.max(.03, gdist(a.p, b.p)); if (!this.d0) this.d0 = d;
    this.state = GST.CHANGED; if (this.onChanged) this.onChanged(d / this.d0);
  }
  up() { this.finish(); }
}
// a pointer held in place: onBegan after minDur, onChanged(p, dt) while it stays down
class GHold extends Gesture {
  constructor(o) { super(Object.assign({ minDur: 500, maxMove: .03 }, o)); }
  tick(dt, t) {
    const p = this.ps[0]; if (!p) return;
    if (this.state === GST.POSSIBLE) { if (p.m > this.maxMove) return this.cancel(); if (t - p.t < this.minDur || !this.tryBegin(p)) return; } else this.state = GST.CHANGED;
    if (this.onChanged) this.onChanged(p, dt);
  }
  up(p) { this.finish(p); }
}
class Gestures {
  constructor() { this.gs = []; this.req = new Map(); }
  add(...gs) { for (const g of gs) { this.gs.push(g); g.co = this; } return this; }
  requireToFail(g, b) { if (!this.req.has(g)) this.req.set(g, []); this.req.get(g).push(b); return this; }
  // 1 — go, 0 — wait (a recognizer it depends on is still undecided), −1 — no (that recognizer has won)
  canBegin(g) {
    let r = 1;
    for (const b of this.req.get(g) || []) { if (!b.enabled) continue; if (b.active) return -1; if (b.state === GST.POSSIBLE && b.blocks(g)) r = 0; }
    return r;
  }
  down(p, t = now()) { p.t = t; p.o = p.p = null; p.m = 0; for (const g of this.gs) if (g.enabled && g.takes(p)) { g.ps.push(p); g.down(p, t); } this.resolve(); }
  move(p, v) { p.p = v; if (!p.o) p.o = v.slice(); p.m = Math.max(p.m, gdist(v, p.o)); }
  up(p, t = now()) {
    this.resolve();
    for (const g of this.gs) { const i = g.ps.indexOf(p); if (i < 0) continue; g.ps.splice(i, 1); g.up(p, t); }
    this.resolve();
  }
  // a pointer that vanished (tracking lost): lifts without counting as a tap
  drop(p) { p.m = 1e9; this.up(p); }
  tick(dt, t = now()) { for (const g of this.gs) if (g.enabled && g.state < GST.FAILED) g.tick(dt, t); this.resolve(); }
  resolve() {
    for (const [g, bs] of this.req) for (const b of bs) if (b.active && g.ps.length && (g.active || g.state === GST.POSSIBLE)) g.cancel();
    for (const g of this.gs) if (g.state >= GST.FAILED && !g.ps.length) g.state = GST.POSSIBLE;
  }
  reset() { for (const g of this.gs) { if (g.active) g.cancel(); g.ps.length = 0; g.state = GST.POSSIBLE; } }
}
