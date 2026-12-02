// ---------- one physics for everything that runs on rails ----------
// The trains of the railways (79_train.js) and the roller coaster (79_coaster.js) move by the same forces: what the motor pulls (throttle
// 0..1 of the body's traction), what the brakes hold (0..1 of its brakes), gravity along the grade, rolling friction and the air. Nobody
// moves a rail body any other way: a driver (the agent that keeps a timetable, a chain lift, a person) only sets throttle and brake.
// Units: cells (20 cm) and seconds. A body: { a: traction (cells/s² at full throttle), b: brakes (cells/s² at full brake), mu: rolling
// friction (a share of g), air: air drag (per cell of v²) }.
const RP_G = 49;   // gravity: 9.81 m/s² in cells of 20 cm
const RailPhys = {
  // the push along the way that no input changes: gravity on the grade sl (dh/ds) and nothing else
  grav(sl) { return -RP_G * sl / Math.sqrt(1 + sl * sl); },
  // what holds the body back at speed v, always against the motion (cells/s², ≥ 0): rolling friction and the air, plus the brakes
  drag(B, v, sl, br) { return B.mu * RP_G / Math.sqrt(1 + sl * sl) + B.air * v * v + (br || 0) * B.b; },
  // one step of dt: the new speed of body B at speed v on grade sl with the inputs th, br. What holds back never turns the motion round:
  // a body that stops stays standing while the pull along the way is less than what holds it
  step(B, v, dt, sl, th, br) {
    const f = (th || 0) * B.a * (v < 0 ? -1 : 1) + this.grav(sl), d = this.drag(B, v, sl, br);
    if (Math.abs(v) < 1e-6) return Math.abs(f) <= d ? 0 : (f - Math.sign(f) * d) * dt;
    const s = Math.sign(v), w = v + (f - s * d) * dt; return Math.sign(w) === s ? w : 0;
  },
  // v² after a run of ds along the way rising dh, coasting or braking (no motor): the energy the coaster works its lap out with
  e2(B, v, dh, ds, br) { const sl = dh / ds; return v * v - 2 * RP_G * dh - 2 * this.drag(B, v, sl, br) * Math.hypot(ds, dh); },
  // the inputs that give acceleration want on grade sl at speed v (what a driver does who feels the slope): { th, br }
  drive(B, v, sl, want) {
    const need = want - this.grav(sl) + (v >= 0 ? 1 : -1) * this.drag(B, v, sl, 0);
    return need >= 0 ? { th: B.a ? Math.min(1, need / B.a) : 0, br: 0 } : { th: 0, br: Math.min(1, -need / B.b) };
  },
  // how many small steps a frame of dt takes for a body at speed v: none longer than 1/60 s nor a quarter of a cell of the way, so the
  // grade under it is sampled finely enough that the run comes out the same at any frame rate
  steps(dt, v) { return Math.max(1, Math.ceil(Math.max(dt * 60, (Math.abs(v) + 1) * dt * 4))); },
  // a driver keeping to a plan, then the step of the body: the plan has the body e cells ahead of where it is (e < 0: behind), going at pv
  // with acceleration pa. The driver asks for the plan's acceleration trimmed by the gaps in speed and place (critically damped, w per s)
  // and answers it with throttle and brake alone, only where it may (may.th: a motor or a chain here, may.br: brakes here). A plan that
  // stands still is held on the brakes. st { s, v } moves on by dt along a way of grade sl (s counts the way over the ground: v·cos).
  // Returns the inputs used.
  follow(B, st, e, pv, pa, dt, sl, may, w) {
    w = w || 1.2; let u = this.drive(B, st.v, sl, pa + 2 * w * (pv - st.v) + w * w * e);
    if (!pv && Math.abs(st.v) < .3 && Math.abs(e) < 1) u = { th: 0, br: 1 };
    if (may && !may.th) u.th = 0; if (may && !may.br) u.br = 0;
    const v1 = this.step(B, st.v, dt, sl, u.th, u.br); st.s += (st.v + v1) / 2 * dt / Math.sqrt(1 + sl * sl); st.v = v1;
    return u;
  },
};
