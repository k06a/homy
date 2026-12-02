// ---------- the stick at the wheel is a direction: the vehicle goes where it is pulled ----------
// Anton (2026-12-02): "Может в машине джойстик тоже должен иначе работать? Куда тянем - туда и едем? В отличие от клавиатуры".
// The keys stay the pedals and the wheel (↑ gas, ↓ brake and reverse, ← → the wheel). The stick (a finger on the ring, a gamepad stick,
// a VR thumbstick or a pinch drag: whatever writes Walk.joy) is a direction on the screen: its angle is the heading wanted, how far it
// is pushed is the speed wanted (a share of the top of the class). Aim turns that into the very pedals and wheel the keys give, the way
// a driver would, so every vehicle keeps its one physics (Drive.phys, the hooves, the oars, the board): no shortcuts.
//  - The frame (Drive.input): from above (the big map, north up) up on the stick is up on the screen. In the 3D views the stick is read
//    against the way the camera looked at the moment it left its dead zone, and that frame stays put in the world while the stick is held:
//    the camera turns with the vehicle, so a frame turning with it would keep a car pulled to the right circling for ever. Let go and push
//    again: a new frame, the view as it is now.
//  - The wheel: toward the heading wanted, damped by the yaw rate so the vehicle lines up without swinging past it (P-D on the error).
//  - The pedals: toward the speed wanted, slower while the heading is far off (a sharp turn is taken slowly; too fast for it, it brakes).
//  - Pulled behind while rolling: it brakes first. Then what turns where it stands (a horse, a camel, a boat, a board, skates) turns round
//    and goes; a vehicle on wheels turns only while it rolls, so nearly still it backs up toward the stick (rear first, the wheel mirrored
//    as in reverse) until the stick comes round past its side. Swept round through the side while rolling, the stick makes a U-turn.
// Aim.pedals is pure (numbers in, numbers out): tools/aim.test.mjs drives it in Node against the bicycle of 73_kin.js.
const AIM = {
  dead: .15,   // the dead zone of the stick (a share of its ring): inside it the keys rule and the frame is let go
  back: 2.36,  // the heading wanted is this far behind (135°) and the vehicle on wheels nearly still: it backs up
  fwd: 1.75,   // backing up, it goes forward again once the heading wanted comes round to this (100°)
  slow: 4,     // nearly still: cells per second
  kp: 4,       // the wheel per radian of heading error
  kd: .4,      // the wheel taken back per rad/s of yaw rate (the damping)
  turn: .3,    // the share of the speed wanted kept with the heading 90° or more off (a vehicle on wheels must roll to turn)…
  vturn: 14,   // …but not under this (cells/s; less if less is wanted): the heading turns fastest at about this pace and more (73_kin.js)
};
const Aim = {
  // the heading the stick asks for: R is the yaw of "up" on the stick, jx right and jy up on it. A yaw grows to the left: forward is
  // (sin yaw, cos yaw) and the right of it (−cos yaw, sin yaw), as Walk.update moves the player
  head(R, jx, jy) { return R + Math.atan2(-jx, jy); },
  // err: the heading wanted − the heading (wrapped to ±π), m: how far the stick is pushed (0 … 1), v: the speed along the heading (below 0
  // backing up), top: the top speed, rate: the yaw rate now (rad/s), spin: it turns where it stands; s keeps the state ({ rev }).
  // Returns [st, thr]: the wheel (−1 … 1, + to the right: the yaw falls) and the pedals (−1 … 1), as Drive.in takes them from the keys.
  pedals(err, m, v, top, rate, spin, s) {
    if (!(m >= AIM.dead)) { s.rev = 0; return [0, 0]; }   // let go: hands off, it rolls on as with no key held
    m = Math.min(1, m); const a = Math.abs(err);
    if (spin) s.rev = 0;
    else if (s.rev) { if (a < AIM.fwd) s.rev = 0; }
    else if (a > AIM.back && v < AIM.slow) s.rev = 1;
    if (s.rev) {   // backing up: the rear is the nose, and the wheel works the other way round (the yaw rate is v·tan δ / wb with v < 0)
      const e = _wrap(err + Math.PI);
      return [v > .5 ? 0 : clamp(AIM.kp * e - AIM.kd * rate, -1, 1), -m * Math.max(.4, Math.cos(Math.min(1.5, Math.abs(e))))];
    }
    const st = clamp(AIM.kp * -err + AIM.kd * rate, -1, 1);
    // rolling on and pulled back: the brakes first (reins pulled, a foot on the tail, the oars held), turning toward the stick as it slows
    // (on wheels straight while it is pulled nearly straight back). Then a vehicle on wheels backs up (above), the rest turns where it stands
    if (a > AIM.back && v >= AIM.slow) return [spin || a < 2.8 ? st : 0, -m];
    const g = spin ? Math.cos(Math.min(a * 1.8, Math.PI / 2)) : Math.max(AIM.turn, Math.cos(Math.min(a, Math.PI / 2))), vt = spin ? m * top * g : Math.max(m * top * g, Math.min(m * top, AIM.vturn));
    let thr = clamp((vt - v) / (.1 * top), -1, 1);
    if (thr < 0 && v < vt * 1.15 + 1) thr = 0;   // a little over the speed wanted: it rolls back down to it, no brakes
    return [st, thr];
  },
};
