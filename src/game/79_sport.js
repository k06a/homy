// ---------- sport: the grounds of a town, the games on them, and the 50 things people play (worlds since GENV.gw SPORT_GW) ----------
// A stack of small generators, each a pure function of the seed and the clock (like 77_folk.js):
//   1. grounds (Sport.reg, Sport.site) — where games can happen: the football pitch, the courts and the stadium of 79_bldg.js (the stadium
//      gets a running track), and new ones: the yard of a block (a boarded box with small goals, a pad of asphalt with hopscotch, a
//      ping-pong table, a pull-up bar and parallel bars, a playground with swings, a slide, a seesaw and a sandbox), a beach volleyball
//      court, and meadows: the widest free lawns and bare land of the town (the land keeps them clear of wild plants, Sport.keep);
//   2. the timetable (Sport.day) — the sessions of each ground on day D: which game, when, for how long, for how many;
//   3. invitations (Sport.inv) — who comes: the residents of the right age who are free then and live near, the character of each
//      (79_mind.js, Mind.like) making some games dearer; the arbiter of Folk.day lays the session into their day as a fixed thing;
//   4. the game (Sport.sim) — ONE simulation per kind of game: players steer, kick, hit, catch and throw by the rules of the mode,
//      the ball flies by the law of 78_ball.js. The background game is that simulation run ahead from the session's start (pure:
//      the same on every device and after a reload) and recorded; a resident in a game is where the record says;
//   5. live play (Sport.tick) — when the player comes to the ball, the game goes on in real time from the very moment of the record:
//      the same rules now steer the bodies, the ball becomes a real one of 78_ball.js, and the player is one of the players.
// Games with a ball: football (yard, field, pitch, stadium), street hockey, handball, streetball, touch rugby, ultimate, badminton,
// tennis, ping-pong, volleyball (beach, lawn, circle), foot tennis, passing, footbag, keepy-uppy, frisbee, catch, penalties, hoops,
// keeper practice, slalom, baseball, cricket, lapta, pétanque, gorodki, croquet, skittles, putting, cornhole, dodgeball; and without:
// sprints, relays, jogging the track, sack races, tag, tug of war, the long rope, hopscotch, pull-ups, bar workouts, swings, the slide,
// the seesaw.
const SPORT_GW = 62;
const SPORT_REC = 10;   // records of a background game per second
const SPORT_BUD = 60;   // records made per frame at most (about 3 ms): a town full of games catches up over a few frames, never in one
// grounds: the label, how far people come from (cells), the ball that lies there when nobody plays
const SPORT_G = {
  box: ['🥅', tr('дворовая коробка', 'the yard pitch'), 170, 'foot'], hop: ['🛝', tr('двор', 'the yard'), 160, 'foot'], ping: ['🏓', tr('теннисный стол во дворе', 'the ping-pong table'), 170, null],
  bars: ['💪', tr('турник во дворе', 'the pull-up bars'), 170, null], play: ['🛝', tr('детская площадка', 'the playground'), 150, null],
  pitch: ['⚽', tr('футбольное поле', 'the football pitch'), 280, 'foot'], stadium: ['🏟️', tr('стадион', 'the stadium'), 520, 'foot'], track: ['🏟️', tr('беговая дорожка стадиона', 'the stadium track'), 520, null],
  tennis: ['🎾', tr('теннисный корт', 'the tennis court'), 300, 'tennis'], basket: ['🏀', tr('баскетбольная площадка', 'the basketball court'), 280, 'basket'],
  sand: ['🏐', tr('пляжный волейбол', 'the beach volleyball court'), 320, 'volley'], lawn: ['🌿', tr('лужайка', 'the lawn'), 220, 'foot'], field: ['🌾', tr('поле', 'the meadow'), 280, 'foot'],
};
// The things people play: one line of rule words each. g — the grounds; m — the mode of play (the rules of the simulation); n — players;
// w — who: k kids, a adults, o grandparents; b — the ball; h — the hours a session may start; d — how long (game hours); v — the step of
// the map of values it speaks to (Mind.like); p — how often it is chosen on its grounds; it — what is in the hands; ap — the top of the
// arc of a hit; c — carried in the hands (caught, then thrown); f — a variant of the mode; we — likelier at a weekend.
const SPORT = {};
(() => {
  const S = (id, e, n, w) => {
    const o = { id, e, n, g: [], m: 'goal', w: 'ka', N: [2, 2], h: [9, 20], d: [.8, 1.4], p: 1, v: 'i1', we: 1 };
    for (const t of w.split(' ')) {
      const i = t.indexOf(':'), k = i < 0 ? t : t.slice(0, i), v = i < 0 ? '1' : t.slice(i + 1);
      if (k === 'g') o.g = v.split(','); else if (k === 'n' || k === 'h' || k === 'd') { const q = v.split('~').map(Number); o[k === 'n' ? 'N' : k] = q.length > 1 ? q : [q[0], q[0]]; }
      else o[k] = /^[\d.]+$/.test(v) ? +v : v;
    }
    SPORT[id] = o;
  };
  // team games with goals
  S('foot_yard', '⚽', tr('гоняет в дворовый футбол', 'is playing football in the yard'), 'g:box m:goal n:4~10 w:ka b:foot h:13.6~19.6 d:.8~1.4 v:i1 p:3');
  S('foot_field', '⚽', tr('играет в футбол в поле', 'is playing football in the meadow'), 'g:field m:goal n:4~10 w:ka b:foot h:10~19.4 d:.8~1.5 v:i1 p:3 f:bags we:1.6');
  S('foot_pitch', '⚽', tr('играет в футбол на футбольном поле', 'is playing football on the pitch'), 'g:pitch m:goal n:6~12 w:ak b:foot h:13.6~20 d:.9~1.5 v:i2 p:4');
  S('foot_match', '🏟️', tr('играет матч на стадионе', 'is playing a match at the stadium'), 'g:stadium m:goal n:10~14 w:a b:foot h:11~19 d:1.2~1.8 v:w1 p:3 f:kit we:2.5');
  S('hockey', '🏑', tr('играет в хоккей с мячом во дворе', 'is playing street hockey in the yard'), 'g:box m:goal n:4~8 w:k b:hball h:13.6~19.4 d:.7~1.2 v:i1 p:1.5 it:prop_hockeystick f:stick');
  S('handball', '🤾', tr('играет в гандбол', 'is playing handball'), 'g:pitch,box m:goal n:6~10 w:ak b:volley h:13.6~20 d:.8~1.3 v:w1 p:1 c:1 f:hand');
  S('streetball', '🏀', tr('играет в стритбол три на три', 'is playing three-on-three streetball'), 'g:basket m:goal n:4~6 w:ka b:basket h:13.6~20.4 d:.7~1.3 v:i2 p:3 f:hoop');
  S('rugby', '🏉', tr('играет в тач-регби', 'is playing touch rugby'), 'g:field,pitch m:goal n:6~10 w:a b:rugby h:15~20 d:.8~1.3 v:i1 p:1 c:1 f:try');
  S('ultimate', '🥏', tr('играет в алтимат-фрисби', 'is playing ultimate frisbee'), 'g:field m:goal n:6~8 w:ka b:disc h:12~19.5 d:.8~1.3 v:w2 p:1 c:1 f:zone');
  // net and rally games
  S('badm_field', '🏸', tr('играет в бадминтон в поле', 'is playing badminton in the meadow'), 'g:lawn,field m:rally n:2 w:ako b:shuttle h:10~19.6 d:.5~1 v:w2 p:3 it:prop_racket_b ap:9 we:1.6');
  S('badm_yard', '🏸', tr('играет в бадминтон во дворе', 'is playing badminton in the yard'), 'g:hop m:rally n:2 w:ka b:shuttle h:13.6~19.8 d:.5~.9 v:w2 p:2 it:prop_racket_b ap:8');
  S('tennis', '🎾', tr('играет в теннис', 'is playing tennis'), 'g:tennis m:rally n:2~4 w:a b:tennis h:8~20.4 d:.8~1.4 v:i2 p:4 it:prop_racket_t ap:2.4 f:bounce');
  S('pingpong', '🏓', tr('играет в настольный теннис', 'is playing ping-pong'), 'g:ping m:rally n:2 w:ka b:pong h:12~20.6 d:.5~1 v:i2 p:3 it:prop_paddle ap:1.1 f:table');
  S('volley_beach', '🏐', tr('играет в пляжный волейбол', 'is playing beach volleyball'), 'g:sand m:rally n:4 w:a b:volley h:11~20 d:.8~1.4 v:w2 p:4 ap:8 c:0');
  S('volley_lawn', '🏐', tr('играет в волейбол на лужайке', 'is playing volleyball on the lawn'), 'g:field,lawn m:rally n:4~8 w:ak b:volley h:12~20 d:.8~1.3 v:w2 p:1.5 ap:8');
  S('foot_tennis', '⚽', tr('играет в футбольный теннис', 'is playing foot tennis'), 'g:sand,box m:rally n:2~4 w:ka b:foot h:13.6~20 d:.6~1 v:i1 p:1 ap:4.5 f:bounce');
  // circles and catching
  S('pass_circle', '⚽', tr('играет в квадрат: пасует мяч в кругу', 'is passing the ball round a circle'), 'g:lawn,field,box m:circle n:3~6 w:ka b:foot h:13.6~19.6 d:.4~.8 v:w1 p:2 f:feet');
  S('volley_circle', '🏐', tr('играет в волейбол в кругу', 'is playing volleyball in a circle'), 'g:lawn,field,sand m:circle n:4~8 w:ako b:volley h:10~20 d:.5~.9 v:w2 p:2 ap:6');
  S('footbag', '🧶', tr('чеканит сокс с друзьями', 'is playing footbag with friends'), 'g:lawn,hop m:circle n:2~4 w:k b:sack h:13.6~19.6 d:.3~.6 v:i1 p:1 ap:2.2 f:feet');
  S('keepy', '⚽', tr('чеканит мяч', 'is doing keepy-uppy'), 'g:lawn,box,hop m:keepy n:1 w:ka b:foot h:10~20 d:.2~.5 v:i1 p:1.5');
  S('frisbee', '🥏', tr('кидает фрисби', 'is throwing a frisbee'), 'g:lawn,field m:catch n:2~3 w:ka b:disc h:10~19.8 d:.4~.8 v:w2 p:2.5 ap:1.6 c:1 we:1.5');
  S('catch', '🤾', tr('перекидывается мячом', 'is playing catch'), 'g:lawn,hop m:catch n:2~3 w:k b:volley h:10~19.6 d:.3~.6 v:w0 p:2 ap:4 c:1');
  S('long_throw', '🏈', tr('бросает дальние пасы', 'is throwing long passes'), 'g:field m:catch n:2 w:a b:rugby h:15~20 d:.4~.7 v:i2 p:1 ap:9 c:1');
  // shots at a goal
  S('penalty', '🥅', tr('бьёт пенальти', 'is taking penalties'), 'g:pitch,box m:shoot n:3~6 w:ka b:foot h:13.6~20 d:.4~.8 v:i2 p:2');
  S('hoops', '🏀', tr('бросает мяч в кольцо', 'is shooting hoops'), 'g:basket m:shoot n:1~3 w:ka b:basket h:10~20.6 d:.4~.8 v:i3 p:3 f:hoop');
  S('keeper', '🧤', tr('тренирует вратаря', 'is at goalkeeper practice'), 'g:pitch,box m:shoot n:2~3 w:ak b:foot h:14~20 d:.5~.8 v:i3 p:1.5 f:coach');
  S('slalom', '🔶', tr('ведёт мяч между фишками', 'is dribbling through the cones'), 'g:pitch,stadium m:drill n:3~8 w:ka b:foot h:14~19.6 d:.5~.9 v:i3 p:1.5');
  // bat and ball
  S('baseball', '⚾', tr('играет в бейсбол', 'is playing baseball'), 'g:field,pitch m:bat n:6~10 w:ak b:base h:13.6~19.6 d:.9~1.4 v:i2 p:1 it:prop_bat');
  S('cricket', '🏏', tr('играет в крикет', 'is playing cricket'), 'g:field,pitch m:bat n:6~10 w:a b:base h:11~19 d:1~1.6 v:w1 p:1 it:prop_cricketbat f:bowl we:2');
  S('lapta', '🏏', tr('играет в лапту', 'is playing lapta'), 'g:field m:bat n:6~10 w:k b:tennis h:13.6~19.4 d:.8~1.2 v:w0 p:1.2 it:prop_lapta f:run');
  // throwing or rolling at a target
  S('petanque', '⚪', tr('играет в петанк', 'is playing pétanque'), 'g:lawn,sand,hop m:bowl n:2~4 w:ao b:boule h:9~19.6 d:.6~1.2 v:w1 p:2 ap:3 x:2 f:jack');
  S('gorodki', '🪵', tr('играет в городки', 'is playing gorodki'), 'g:lawn,field m:bowl n:2~4 w:ao b:bag h:9~19 d:.6~1 v:w1 p:1.2 ap:2 f:pins it:prop_gorodki');
  S('croquet', '🔨', tr('играет в крокет', 'is playing croquet'), 'g:lawn m:bowl n:2~4 w:aok b:bowl h:9~19 d:.6~1.1 v:w2 p:1 ap:0 f:hoops it:prop_mallet');
  S('skittles', '🎳', tr('сбивает кегли на траве', 'is knocking down skittles on the grass'), 'g:lawn,hop m:bowl n:2~3 w:ko b:bowl h:10~19 d:.4~.8 v:w0 p:1.2 ap:0 f:pins');
  S('putting', '⛳', tr('тренирует удар клюшкой в лунку', 'is practising golf putts'), 'g:lawn m:bowl n:1~2 w:ao b:tennis h:8~19 d:.4~.8 v:i3 p:1 ap:0 f:hole it:prop_putter');
  S('cornhole', '🎯', tr('кидает мешочки в корнхол', 'is playing cornhole'), 'g:lawn,sand m:bowl n:2~4 w:ak b:bag h:11~20.4 d:.5~.9 v:w0 p:1.5 ap:4 x:2 f:board');
  // running
  S('sprint', '🏃', tr('бегает спринт на стадионе', 'is sprinting at the stadium'), 'g:track m:run n:2~6 w:ak h:8~20 d:.4~.8 v:i2 p:2 f:sprint');
  S('relay', '🏃', tr('бежит эстафету', 'is running a relay'), 'g:track,pitch m:run n:4~8 w:ka h:13.6~19.6 d:.5~.9 v:w1 p:1.5 f:relay');
  S('track_jog', '🏃', tr('бегает по дорожке стадиона', 'is jogging round the stadium track'), 'g:track m:run n:1~5 w:ao h:7.2~21 d:.4~.8 v:w3 p:3 f:loop');
  S('sack_race', '🛍️', tr('прыгает в мешках наперегонки', 'is in a sack race'), 'g:field,lawn m:run n:3~6 w:k h:11~19 d:.3~.6 v:w0 p:1 f:sack we:2');
  S('tagplay', '🏃', tr('играет в салки', 'is playing tag'), 'g:lawn,box,field m:tag n:4~8 w:k h:13.6~19.6 d:.3~.6 v:w0 p:2');
  S('dodgeball', '🔴', tr('играет в вышибалы', 'is playing dodgeball'), 'g:box,field m:dodge n:5~9 w:k b:volley h:13.6~19.6 d:.4~.8 v:i1 p:1.5');
  // ropes, chalk and bars
  S('tug', '🪢', tr('перетягивает канат', 'is in a tug of war'), 'g:field,lawn m:tug n:6~10 w:ka h:11~19 d:.25~.5 v:w1 p:1 we:2');
  S('long_rope', '🪢', tr('прыгает через длинную скакалку', 'is jumping the long rope'), 'g:hop,box m:rope n:3~5 w:k h:13.6~19.6 d:.3~.6 v:w0 p:1.5');
  S('hopscotch', '🔢', tr('прыгает в классики', 'is playing hopscotch'), 'g:hop m:hop n:1~3 w:k h:13.6~19.6 d:.3~.6 v:i1 p:2');
  S('pullups', '💪', tr('подтягивается на турнике', 'is doing pull-ups'), 'g:bars m:bars n:1~3 w:ak h:7.5~21 d:.2~.4 v:i1 p:3 f:pull');
  S('workout', '🤸', tr('занимается воркаутом на брусьях', 'is working out on the bars'), 'g:bars m:bars n:1~3 w:a h:7.5~21 d:.25~.5 v:i2 p:2 f:dips');
  // the playground
  S('swings', '🎠', tr('качается на качелях', 'is on the swings'), 'g:play m:swing n:1~2 w:k h:10~19.6 d:.2~.4 v:w0 p:3');
  S('slide', '🛝', tr('катается с горки', 'is going down the slide'), 'g:play m:slide n:1~4 w:k h:10~19.6 d:.2~.4 v:i1 p:3');
  S('seesaw', '⚖️', tr('качается на качелях-балансире', 'is on the seesaw'), 'g:play m:seesaw n:2 w:k h:10~19.6 d:.2~.4 v:w0 p:2');
})();
// the grounds each game may use, by ground kind
const SPORT_ON = {}; for (const id in SPORT) for (const g of SPORT[id].g) (SPORT_ON[g] || (SPORT_ON[g] = [])).push(SPORT[id]);
// the people of a game: run speed (cells/s), reach, the height of the hands
const SPORT_SP = { k: 17, a: 20, o: 9 };

const Sport = {
  units: [], ppl: [], cur: new Map(), sims: new Map(), free: new Map(), s: null, P: null, toastT: 0,
  reset() { if (this.on1) for (const c of this.on1) { c.jy = 0; c.tilt = 0; } this.on1 = null; this.units = []; this.ppl = []; this.cur = new Map(); this.sims = new Map(); for (const b of this.free.values()) Ball.drop(b); this.free = new Map(); this.s = this.P = null; },
  on(L) { return ((((L || 0).opt || 0).gw) | 0) >= SPORT_GW; },
  // local coordinates of a ground: a along its length, b across. World ↔ local
  w(G, a, b) { return [G.x + a * G.ux - b * G.uz, G.z + a * G.uz + b * G.ux]; },
  l(G, x, z) { const dx = x - G.x, dz = z - G.z; return [dx * G.ux + dz * G.uz, -dx * G.uz + dz * G.ux]; },
  yaw(G, f) { const ca = Math.cos(f), sb = Math.sin(f); return Math.atan2(ca * G.ux - sb * G.uz, ca * G.uz + sb * G.ux); },
  lf(G, yaw) { const wx = Math.sin(yaw), wz = Math.cos(yaw); return Math.atan2(-wx * G.uz + wz * G.ux, wx * G.ux + wz * G.uz); },

  // ---- 1. grounds ----
  // a ground on a lot of 79_bldg.js: the rectangle u0…u1 × o0…o1 of frame F (its long side becomes a); o — more fields
  reg(P, k, F, u0, o0, u1, o1, o) {
    const A = F.fr(u0, o0), B = F.fr(u1, o0), C = F.fr(u0, o1);
    let ux = B[0] - A[0], uz = B[1] - A[1], L = Math.hypot(ux, uz) || 1, vx = C[0] - A[0], vz = C[1] - A[1], W = Math.hypot(vx, vz) || 1;
    if (W > L) { [ux, uz, vx, vz, L, W] = [vx, vz, ux, uz, W, L]; } ux /= L; uz /= L;
    const G = Object.assign({ k, x: (B[0] + C[0]) / 2 + .5, z: (B[1] + C[1]) / 2 + .5, ux, uz, hl: L / 2, hw: W / 2, gw: 4, gh: 4 }, o);
    G.i = (P.gnd || (P.gnd = [])).length; P.gnd.push(G); return G;
  },
  pt(F, u, o) { const q = F.fr(u, o); return [q[0] + .5, q[1] + .5]; },
  // the meadows of a town: the widest free lawns and bare land on its levelled disc (never a field of crops, a yard, a road)
  site(P, s0) {
    if (P.spg !== undefined) return P.spg; const s = s0 || P.s; if (!s) return null; P.spg = null; if (!s || !this.on(P.L)) return null;
    const S = P.S, m = P.m, W = Math.ceil(S / 2), open = new Uint8Array(W * W);
    const FREE = 1 << 0 | 1 << SM.PARK | 1 << 13;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { let f = 1; for (let k = 0; k < 4 && f; k++) { const v = m[Math.min(S - 1, 2 * z + (k >> 1)) * S + Math.min(S - 1, 2 * x + (k & 1))]; if (!(FREE >> v & 1)) f = 0; } open[z * W + x] = f; }   // all four cells of a node free
    const busy = (x0, z0, x1, z1) => { for (let z = Math.max(0, (z0 - P.oz) >> 1); z <= Math.min(W - 1, (z1 - P.oz) >> 1); z++) for (let x = Math.max(0, (x0 - P.ox) >> 1); x <= Math.min(W - 1, (x1 - P.ox) >> 1); x++) open[z * W + x] = 0; };
    for (const b of P.boxes) busy(b[0] - 2, b[2] - 2, b[3] + 2, b[5] + 2);
    for (const b of P.bld) for (const v of b.vols) busy(v.x0 - 3, v.z0 - 3, v.x1 + 3, v.z1 + 3);
    for (const t of P.trees) { const r = Math.max(3, Math.round(t.H * .35)); busy(t.x - r, t.z - r, t.x + r, t.z + r); }
    for (const G of P.gnd || []) { const r = Math.hypot(G.hl, G.hw) + 3; busy(G.x - r, G.z - r, G.x + r, G.z + r); }
    if (typeof Circus !== 'undefined') { const cs = Circus.site(P, s); if (cs) { const r = CIRCUS.tent + 34; busy(cs.x - r, cs.z - r, cs.x + r, cs.z + r); } }
    const D = Fest.room(open, W), X = q => (q % W) * 2 + 1 + P.ox, Z = q => ((q / W) | 0) * 2 + 1 + P.oz, out = [], taken = [];
    const pick = (need, cap, n, k) => {
      const L = []; for (let q = 0; q < D.length; q++) { const room = D[q] * 2; if (room < need) continue; const x = X(q), z = Z(q), r = Math.hypot(x - s.x, z - s.z); if (r + room * .8 > s.R) continue; L.push([Math.min(room, cap) - r * .03 + hash2(q, s.seed & 0xffff, 11) * 3, q]); }
      L.sort((a, b) => b[0] - a[0]);
      for (const [, q] of L) {
        if (out.filter(g => g.k === k).length >= n) break; const x = X(q), z = Z(q), room = Math.min(cap, D[q] * 2); if (taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + room + 6)) continue;
        // the long side lies where the free ground reaches furthest
        let ba = 0, bv = -1; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, f = (sg) => { const px = x + Math.cos(a) * room * sg, pz = z + Math.sin(a) * room * sg, k2 = Math.round((pz - P.oz - 1) / 2) * W + Math.round((px - P.ox - 1) / 2); return k2 >= 0 && k2 < D.length ? D[k2] : 0; }; const v = Math.min(f(.75), f(-.75)) + hash2(q, i, 13) * .2; if (v > bv) { bv = v; ba = a; } }
        const G = { k, x, z, ux: Math.cos(ba), uz: Math.sin(ba), hl: Math.round(room * .74), hw: Math.round(room * .47), y: s.y, gw: k === 'field' ? 4 : 3, gh: 3, meadow: 1, i: out.length };
        out.push(G); taken.push([x, z, room]);
      }
    };
    pick(26, 40, [1, 1, 2][s.kind], 'field'); pick(13, 20, [2, 3, 4][s.kind], 'lawn');
    return P.spg = out;
  },
  grounds(P) { if (!P.gall) { const L = (P.gnd || []).slice(); for (const G of this.site(P) || []) L.push(G); L.forEach((G, i) => { G.n = i; G.y = P.s.y; }); P.gall = L; } return P.gall; },
  // Land.gen hook: the meadows are mown lawns, no wild plants (Settle.keep, like the ground of the circus)
  keep(P, s, X0, Z0, kp) {
    const L = this.site(P, s); if (!L) return; const y = s.y;
    for (const G of L) {
      const r = Math.hypot(G.hl, G.hw) + 4; if (Math.abs(G.x - X0 - 8) > r + 10 || Math.abs(G.z - Z0 - 8) > r + 10) continue;
      for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) { const q = this.l(G, X0 + i + .5, Z0 + k + .5); if (Math.abs(q[0]) < G.hl + 3 && Math.abs(q[1]) < G.hw + 3) kp[k << 4 | i] = Math.max(kp[k << 4 | i], y + 40); }
    }
  },

  // the hour the last players of a game have to be home (its row r: w, the roles who play it)
  eve(r) { let e = 0; for (const c of r.w) e = Math.max(e, Folk.eve(c)); return e; },
  // ---- 2. the timetable of day D: sessions { G, sp (the row), s, d (hours), n (players wanted), seed, i } ----
  day(P, D) {
    const key = D; let L = (P.sps || (P.sps = new Map())).get(key); if (L) return L;
    L = []; const s = P.s, wd = ((D % 7) + 7) % 7, we = wd > 4;
    if (s && this.on(P.L)) for (const G of this.grounds(P)) {
      const rows = SPORT_ON[G.k]; if (!rows) continue;
      const R = RNG((s.seed ^ Math.imul(D + 1013, 0x9e3779b1) ^ Math.imul(G.n + 7, 0x85ebca6b) ^ 0x5b0a7) >>> 0);
      let t = 7.6 + R() * 1.4;
      while (t < 20.6) {
        if (R() < (we ? .3 : .48)) { t += R.range(.4, 1.4); continue; }
        // (a game ends by the hour the last of its players has to be home, Folk.eve: one that could not would be a game for nobody)
        const ok = rows.filter(r => t >= r.h[0] && t <= r.h[1] && t + r.d[0] <= this.eve(r) && (we || !r.w.match(/^k+$/) || t > 13.5) && (!SPORT_MD[r.m].need || (G.eq && G.eq[SPORT_MD[r.m].need]))); if (!ok.length) { t += .4; continue; }
        let sum = 0; for (const r of ok) sum += r.p * (we ? r.we : 1); let u = R() * sum, sp = ok[0]; for (const r of ok) { u -= r.p * (we ? r.we : 1); if (u < 0) { sp = r; break; } }
        const d = Math.min(R.range(sp.d[0], sp.d[1]), this.eve(sp) - t), n = R.int(sp.N[0], sp.N[1]);
        L.push({ G, sp, s: t, d, n, seed: R.int(0, 1e9), i: L.length, D });
        t += d + R.range(.1, .6);
      }
    }
    // as many sessions as the town has people for: in an order of the day's dice, until the players they want reach a share of the residents
    if (L.length) {
      const cap = Folk.pop(P, s).length * (we ? .62 : .4), ord = L.map(se => [hash2(se.seed & 0xffff, (D * 7 + se.G.n) & 0xffff, 41), se]).sort((a, b) => a[0] - b[0]), keep = new Set(); let sum = 0;
      for (const [, se] of ord) { if (sum >= cap) break; keep.add(se); sum += se.n; }
      L = L.filter(se => keep.has(se)); L.forEach((se, i) => se.i = i);
    }
    if (P.sps.size > 6) P.sps.delete(P.sps.keys().next().value);
    P.sps.set(key, L); return L;
  },
  // ---- 3. invitations: who plays in each session of day D. inv: agent index → [session, slot]; a session with too few is off ----
  inv(P, D) {
    const key = 'i' + D; let M = (P.spi || (P.spi = new Map())).get(key); if (M) return M;
    M = new Map(); const A = Folk.pop(P, P.s), wd = ((D % 7) + 7) % 7, n0 = new Map();
    for (const se of this.day(P, D).slice().sort((a, b) => a.s - b.s)) {
      const G = se.G, sp = se.sp, reach = Math.max(SPORT_G[G.k][2], P.s.R * 1.6), C = [];   // anyone of the town may come; the nearer, the likelier
      for (const ag of A) {
        if (!sp.w.includes(ag.role) || (ag.role === 'k' && ag.age < 8)) continue;
        const k = n0.get(ag.i) || 0; if (k >= (ag.role === 'k' ? 2 : 1)) continue;
        const prev = M.get(ag.i); if (prev && prev.some(q => q[0].s < se.s + se.d + .3 && se.s < q[0].s + q[0].d + .3)) continue;
        const f = Folk.shift(ag, wd); if (f && se.s < f[1] + .4 && se.s + se.d > f[0] - .3) continue;
        const h = ag.hh.home, d = Math.hypot(h.x - G.x, h.z - G.z); if (d > reach) continue;
        C.push([(d + 30) * (.55 + hash2(ag.i, se.seed & 0xffff, 17)) / Mind.like(ag, sp.v), ag]);
      }
      // the first of them whose day has room for the game (Folk.free: no meeting with a friend, no family walk then, home in time), so
      // whoever is invited comes; asked in the order of the choice, the day of somebody further down the list is not looked at
      C.sort((a, b) => a[0] - b[0]); const who = []; for (const c of C) { if (who.length >= se.n) break; if (Folk.free(P, c[1], D, se.s, se.s + se.d)) who.push(c[1]); }
      if (who.length < sp.N[0]) { se.who = []; continue; }
      se.who = who;
      se.who.forEach((ag, j) => { const L = M.get(ag.i) || []; L.push([se, j]); M.set(ag.i, L); n0.set(ag.i, (n0.get(ag.i) || 0) + 1); });
    }
    if (P.spi.size > 4) P.spi.delete(P.spi.keys().next().value);
    P.spi.set(key, M); return M;
  },
  // Folk.day hook: the sessions of this person as fixed wishes of the day
  wish(P, ag, D, W) {
    if (!P.s || !this.on(P.L)) return; const L = this.inv(P, D).get(ag.i); if (!L) return;
    for (const [se, j] of L) { const sp = se.sp, p = this.place(se, j); W.push({ fx: 1, p, s: se.s, d: se.d, e: sp.e, tx: sp.e + ' ' + sp.n, id: sp.id, game: se, slot: j }); }
  },
  // where slot j of a session starts (and ends): its place in the line-up
  place(se, j) {
    const k = 'p' + j; if (se[k]) return se[k]; const G = se.G, q = this.start(se, j), w = this.w(G, q[0], q[1]);
    return se[k] = { x: w[0], z: w[1], nm: SPORT_G[G.k][0] + ' ' + SPORT_G[G.k][1], snap: 0, game: se, slot: j, fy: this.yaw(G, q[2] || 0), bk: this.bk(G) };
  },
  // where the players who came by bike leave their bikes: a row along the long side, just off the ground (Folk spreads them along it)
  bk(G) { if (G.bk) return G.bk; const w = this.w(G, 0, G.hw + 3); return G.bk = { x: w[0], z: w[1], yaw: Math.atan2(-G.uz, G.ux) }; },
  // the start of slot j before anything has been simulated: the line-up of the mode (a pure function, used for routes too)
  start(se, j) { const S = this.mk(se, null); this.step(S, 1e-3); const p = S.P[Math.min(j, S.P.length - 1)]; return p ? [p.a, p.b, p.f] : [0, 0, 0]; },
  // who of the invited really comes (the arbiter may have had no room for the session in their day): the order of slots kept
  here(se) {
    if (se.on) return se.on; const P = this.P || Folk.P; if (!P) return se.who || [];
    return se.on = (se.who || []).filter(ag => { const day = Folk.day(P, ag, se.D); return day.V.some(v => v.game === se); });
  },

  // ---- 4. the game: a simulation of the mode ----
  // S: { se, G, sp, md, K, P: players [{ a, b, va, vb, f, y, q, sw, tm, home, sp, sk, cd, hit, role, ai }], b: the ball, O: things, R, t, st }
  mk(se, on) {
    const G = se.G, sp = se.sp, R = RNG(se.seed >>> 0), md = SPORT_MD[sp.m], n = on ? on.length : se.n;
    const S = { se, G, sp, md, K: BALL[sp.b] || null, P: [], O: [], R, t: 0, st: {}, live: false, ev: [], hy: 0 };
    for (let i = 0; i < n; i++) { const ag = on ? on[i] : null, role = ag ? ag.role : sp.w[i % sp.w.length]; S.P.push({ a: 0, b: 0, va: 0, vb: 0, f: 0, y: 0, q: 0, sw: 0, tm: i & 1, home: [0, 0], sp: SPORT_SP[role] * (.9 + R() * .2), sk: .55 + R() * .4, cd: 0, hit: -9, role: '', ai: true, ag, i, hold: 0 }); }
    if (S.K) S.b = { a: 0, b: 0, y: S.K.r, va: 0, vb: 0, vy: 0, own: -1, bn: 0, rt: 0, lt: -1, hid: 0 };
    md.init(S);
    for (const p of S.P) { if (p.a === 0 && p.b === 0 && (p.home[0] || p.home[1])) { p.a = p.home[0]; p.b = p.home[1]; } }
    return S;
  },
  // the record of the whole session (pure: the seed and who came)
  // the record of a session, made as far as time tt (seconds into it) needs: a few records a frame (bud), so a town full of games never
  // stalls a frame; undefined: not that far yet (Folk keeps the body as it was); no tt: the whole session at once (tests)
  bud: Infinity,
  sim(se, tt) {
    let S = this.sims.get(se);
    if (!S) {
      if (tt !== undefined && this.bud <= 0) return undefined;
      const on = this.here(se); if (on.length < se.sp.N[0]) return null;   // fewer came than the game needs: no game, they wait at their places (as a session with too few to invite is off)
      const M = this.mk(se, on), dur = se.d * HOUR_S, n = Math.ceil(dur * SPORT_REC) + 2, np = M.P.length, no = M.O.length + (M.b ? 1 : 0);
      const rec = { n, np, no, p: new Float32Array(n * np * 6), o: new Float32Array(n * no * 3), sc: [] };
      this.step(M, 1e-3);   // the rules place everyone first (a slide, a swing: where the cycle has them at the start)
      S = { M, rec, on, k: 0 }; this.sims.set(se, S); this.bud -= 4;
      if (this.sims.size > 10) { for (const [k2] of this.sims) { if (k2 !== se && (!this.cur.size || ![...this.cur.values()].some(c => c.se === k2))) { this.sims.delete(k2); break; } } }
    }
    const r = S.rec, need = tt === undefined ? r.n : Math.min(r.n, Math.floor(clamp(tt * SPORT_REC, 0, r.n - 1.001)) + 2), dt = 1 / SPORT_REC / 2;
    while (S.k < need) {
      if (tt !== undefined && this.bud <= 0) return undefined;
      this.rec(S.M, r, S.k); this.step(S.M, dt); this.step(S.M, dt); S.k++; this.bud--;
    }
    return S;
  },
  rec(M, rec, k) {
    let o = k * rec.np * 6; for (const p of M.P) { rec.p[o] = p.a; rec.p[o + 1] = p.b; rec.p[o + 2] = p.f; rec.p[o + 3] = p.y; rec.p[o + 4] = p.q; rec.p[o + 5] = p.sw; o += 6; }
    o = k * rec.no * 3; const put = q => { rec.o[o] = q.a; rec.o[o + 1] = q.b; rec.o[o + 2] = q.hid ? -99 : q.y; o += 3; };
    if (M.b) put(M.b); for (const q of M.O) put(q);
  },
  // one step of a game: the rules of the mode, the players' legs, the ball
  step(S, dt) {
    S.t += dt; for (const p of S.P) { p.cd -= dt; p.sw = Math.max(0, 1 - (S.t - p.hit) / .3); if (p.sw <= 0 && (p.q === 6 || p.q === 7)) p.q = 0; }
    S.md.step(S, dt);
    // legs: velocities toward what the rules asked (p.ta, p.tb), the players never overlap, and stay near the ground
    for (const p of S.P) if (p.ai && p.ta != null) {
      const da = p.ta - p.a, db = p.tb - p.b, d = Math.hypot(da, db), want = d < .25 ? 0 : Math.min(p.go || p.sp, d * 2.6), acc = 70 * dt;
      const tva = d > 1e-6 ? da / d * want : 0, tvb = d > 1e-6 ? db / d * want : 0; let dva = tva - p.va, dvb = tvb - p.vb; const dl = Math.hypot(dva, dvb); if (dl > acc) { dva *= acc / dl; dvb *= acc / dl; }
      p.va += dva; p.vb += dvb;
    }
    for (let i = 0; i < S.P.length; i++) { const p = S.P[i]; if (!p.ai || p.fix) continue; for (let j = i + 1; j < S.P.length; j++) { const q = S.P[j]; if (q.fix) continue; const da = p.a - q.a, db = p.b - q.b, d = Math.hypot(da, db); if (d < 2 && d > 1e-4) { const k = (2 - d) * .5 / d; p.a += da * k; p.b += db * k; if (q.ai) { q.a -= da * k; q.b -= db * k; } } } }
    const G = S.G, mx = G.hl + (S.md.out || 4), my = G.hw + (S.md.out || 4);
    for (const p of S.P) if (p.ai) {
      if (!p.fix) { p.a = clamp(p.a + p.va * dt, -mx, mx); p.b = clamp(p.b + p.vb * dt, -my, my); }
      const sp = Math.hypot(p.va, p.vb); if (p.face != null) p.f = p.face; else if (sp > 2.5) p.f = Math.atan2(p.vb, p.va); else if (S.b && !S.b.hid) p.f = Math.atan2(S.b.b - p.b, S.b.a - p.a);
    }
    if (S.b && !S.live) this.ball(S, dt);
  },
  // the floor under a point of the ground (a ping-pong table is a floor of its own)
  fl(S, a, b) { const T = S.G.table; return T && Math.abs(a) <= T[0] && Math.abs(b) <= T[1] ? T[2] : 0; },
  // the ball of a background game: the law of 78_ball.js on the level ground of the session (its walls and net are part of the rules)
  ball(S, dt) {
    const b = S.b, K = S.K, r = K.r, G = S.G; if (b.hid) return;
    if (b.own >= 0) { const p = S.P[b.own], hy = S.hy || (K.hit > 5 ? 4.6 : r); b.a = p.a + Math.cos(p.f) * .9; b.b = p.b + Math.sin(p.f) * .9; b.y = p.y + hy; b.va = p.va; b.vb = p.vb; b.vy = 0; return; }
    const sp = Math.hypot(b.va, b.vb, b.vy); if (sp < .05 && b.y <= this.fl(S, b.a, b.b) + r + .01) { b.rt += dt; return; } b.rt = 0;
    const n = Math.min(12, Math.max(1, Math.ceil(sp * dt / (r * 1.5)))), q = dt / n, surf = G.k === 'sand' ? [.2, 5] : G.k === 'box' || G.k === 'hop' || G.k === 'basket' || G.k === 'tennis' || G.k === 'ping' ? [1.05, .8] : [.82, 1.7];
    for (let i = 0; i < n; i++) {
      b.vy -= BALL_G * q; const s = Math.hypot(b.va, b.vb, b.vy), f = Math.max(0, 1 - K.k * s * q); b.va *= f; b.vb *= f; b.vy *= f;
      if (K.glide) { const hs = Math.hypot(b.va, b.vb); b.vy += Math.min(BALL_G * .92, K.glide * .022 * hs * hs) * q * (b.vy < 0 ? 1 : .4); }
      const a0 = b.a; b.a += b.va * q; b.b += b.vb * q; b.y += b.vy * q;
      if (G.net && (a0 < 0) !== (b.a < 0) && b.y < G.net + r && Math.abs(b.b) < G.hw + 1) { b.a = a0; b.va = -b.va * .25; }
      if (G.wall) { const gm = Math.abs(b.b) < G.gw && b.y < G.gh; if (Math.abs(b.a) > G.hl + .5 - r && !gm) { b.a = Math.sign(b.a) * (G.hl + .5 - r); b.va = -b.va * .55; } if (Math.abs(b.a) > G.hl + 2) { b.a = Math.sign(b.a) * (G.hl + 2); b.va = -b.va * .2; } if (Math.abs(b.b) > G.hw + .5 - r) { b.b = Math.sign(b.b) * (G.hw + .5 - r); b.vb = -b.vb * .55; } }
      // the edge of the play area (a fence, a hedge, people watching): the ball of a background game stays where its players can fetch it
      const ox = G.hl + (S.md.out || 4) - 1, oy = G.hw + (S.md.out || 4) - 1; if (Math.abs(b.a) > ox) { b.a = Math.sign(b.a) * ox; b.va = -b.va * .3; } if (Math.abs(b.b) > oy) { b.b = Math.sign(b.b) * oy; b.vb = -b.vb * .3; }
      const fl = this.fl(S, b.a, b.b);
      if (b.y < fl + r) { if (b.vy < -4 && b.y > fl - 1) { b.y = fl + r; b.vy = -b.vy * K.e * surf[0] * (fl ? 1.05 : 1); b.va *= .93; b.vb *= .93; b.bn++; } else if (b.y > fl - 1) { b.y = fl + r; b.vy = 0; } else if (b.y < r) { b.y = r; b.vy = 0; b.bn++; } }
    }
    if (b.y <= this.fl(S, b.a, b.b) + r + .02 && Math.abs(b.vy) < 1) { const hs = Math.hypot(b.va, b.vb), d = Math.min(hs, K.roll * surf[1] * dt); if (hs > 0) { b.va -= b.va / hs * d; b.vb -= b.vb / hs * d; } if (hs - d < .15) b.va = b.vb = 0; }
  },
  // ---- the moves every mode uses ----
  // a hit, a kick or a throw by player p that lands the ball at (ta, tb) at the height ty with the top of its arc ap above the higher end
  hit(S, p, ta, tb, ty, ap) {
    const b = S.b, v = Ball.aim(S.K, b.a, b.y, b.b, ta, ty, tb, ap);
    this.give(S, p, v[0], v[1], v[2]);
  },
  // a ground pass: rolling to (ta, tb) (a little faster on grass)
  roll(S, p, ta, tb, k) { const b = S.b, da = ta - b.a, db = tb - b.b, d = Math.hypot(da, db) || 1, v = Ball.roll(S.K, d, S.G.k === 'sand' ? 5 : 1.7) * (k || 1); this.give(S, p, da / d * v, 1.5, db / d * v); },
  give(S, p, va, vy, vb) {
    const b = S.b; b.own = -1; b.va = va; b.vy = vy; b.vb = vb; b.bn = 0; b.lt = p ? p.i : -1; b.rt = 0; b.hid = 0; if (p) { p.hit = S.t; p.cd = .4; p.q = S.K.hit > 5 || S.sp.it ? 6 : 7; if (p.ag) p.f = Math.atan2(vb, va); }
    if (S.live && S.wb) { const G = S.G, wx = va * G.ux - vb * G.uz, wz = va * G.uz + vb * G.ux; Ball.kick(S.wb, wx, vy, wz, p && !p.ai ? Walk.p : p ? p.body || null : null); }
  },
  // can player p touch the ball now (feet or hands by the kind of ball)?
  near(S, p, r) { const b = S.b; if (!b || b.own >= 0 || b.hid) return false; const d = Math.hypot(b.a - p.a, b.b - p.b), fl = this.fl(S, b.a, b.b); return d < (r || 1.8) && b.y - fl < S.K.hit + (p.role === 'k' ? 2 : 0) && b.y - p.y > -1; },
  // where the ball comes down (or stops rolling): { a, b, t }
  land(S) {
    const b = S.b, K = S.K; if (b.own >= 0) return { a: b.a, b: b.b, t: 0 }; let a = b.a, c = b.b, y = b.y, va = b.va, vb = b.vb, vy = b.vy, t = 0; const dt = .05;
    for (; t < 4; t += dt) { vy -= BALL_G * dt; const s = Math.hypot(va, vb, vy), f = Math.max(0, 1 - K.k * s * dt); va *= f; vb *= f; vy *= f; if (K.glide) { const hs = Math.hypot(va, vb); vy += Math.min(BALL_G * .92, K.glide * .022 * hs * hs) * dt * (vy < 0 ? 1 : .4); } a += va * dt; c += vb * dt; y += vy * dt; if (vy < 0 && y <= this.fl(S, a, c) + K.r + .3) break; if (vy >= 0 && y <= K.r + .05 && Math.hypot(va, vb) < 1) break; }
    if (y <= K.r + .05 && vy >= -1) { const hs = Math.hypot(va, vb), d = hs * hs / (2 * K.roll * 1.7) * .8; if (hs > .1) { a += va / hs * Math.min(d, 18); c += vb / hs * Math.min(d, 18); } }
    return { a, b: c, t };
  },
  // where a player can take the ball: flying it on (with the bounces off the floor and the table) to the first point, after nb bounces,
  // where it comes down to the height hy of the hands or the foot: { a, b, t } (null: it never does within 3 s)
  reach(S, nb, hy) {
    const b = S.b, K = S.K; if (b.own >= 0) return { a: b.a, b: b.b, t: 0 }; let a = b.a, c = b.b, y = b.y, va = b.va, vb = b.vb, vy = b.vy, n = b.bn; const dt = .04;
    for (let t = 0; t < 3; t += dt) {
      vy -= BALL_G * dt; const s = Math.hypot(va, vb, vy), f = Math.max(0, 1 - K.k * s * dt); va *= f; vb *= f; vy *= f;
      if (K.glide) { const hs = Math.hypot(va, vb); vy += Math.min(BALL_G * .92, K.glide * .022 * hs * hs) * dt * (vy < 0 ? 1 : .4); }
      a += va * dt; c += vb * dt; y += vy * dt; const fl = this.fl(S, a, c);
      if (y < fl + K.r && vy < 0) { if (y < fl - 1) { y = K.r; } else y = fl + K.r; vy = -vy * K.e; n++; if (Math.abs(vy) < 2) return { a, b: c, t }; }
      if (n >= nb && vy < 0 && y <= Math.max(hy, fl + K.r + .5)) return { a, b: c, t };
    }
    return null;
  },
  // a slow wander round a point (pure in time)
  wob(p, t, k) { return [Math.sin(t * .37 + p.i * 1.7) * k + Math.sin(t * .91 + p.i * 3.1) * k * .4, Math.cos(t * .29 + p.i * 2.3) * k * .8]; },
  to(p, a, b, go) { p.ta = a; p.tb = b; p.go = go || 0; },

  // ---- Folk.state hook: where player j of session se is at hour h of day D (stay from t0 to t1) ----
  at(se, j, ag, D, t0, t1, h, o, B) {
    const S = this.sim(se, (h - se.s) * HOUR_S), G = se.G; let a, b, f, y = 0, q = 0, sw = 0, moving = 0, sp = 0;
    if (S === undefined) return undefined;   // its record is not made that far yet (a few records a frame)
    const k = S ? S.on.indexOf(ag) : -1;
    if (!S || k < 0) { o.x = B.x; o.z = B.z; o.yaw = B.fy || 0; o.move = 0; o.go = 0; o.lr = 0; return o; }
    const tt = (h - se.s) * HOUR_S, L = se.live;
    if (L && L.S.P[k]) { const p = L.S.P[k]; a = p.a; b = p.b; f = p.f; y = p.y; q = p.q; sw = p.sw; sp = Math.hypot(p.va, p.vb); }
    else {
      const r = S.rec, u = clamp(tt * SPORT_REC, 0, r.n - 1.001), i0 = Math.floor(u), fr = u - i0, o0 = (i0 * r.np + k) * 6, o1 = o0 + r.np * 6, R = r.p;
      a = R[o0] + (R[o1] - R[o0]) * fr; b = R[o0 + 1] + (R[o1 + 1] - R[o0 + 1]) * fr; let df = R[o1 + 2] - R[o0 + 2]; df = Math.atan2(Math.sin(df), Math.cos(df)); f = R[o0 + 2] + df * fr; y = R[o0 + 3] + (R[o1 + 3] - R[o0 + 3]) * fr; q = R[fr < .5 ? o0 + 4 : o1 + 4]; sw = R[o0 + 5] + (R[o1 + 5] - R[o0 + 5]) * fr;
      sp = Math.hypot(R[o1] - R[o0], R[o1 + 1] - R[o0 + 1]) * SPORT_REC;
      if (se.lb && se.lb.P[k]) { const e = clamp(((Anim.t || 0) - se.lb.t) / 1.5, 0, 1); if (e < 1) { const p = se.lb.P[k]; a = p.a + (a - p.a) * e; b = p.b + (b - p.b) * e; } }   // back from live play: the bodies ease into the record
    }
    // the way there and back: from the end of the way (the nearest the streets come to the line-up spot) at both ends of the stay
    const e = clamp(Math.min((h - t0) * HOUR_S / 4, (t1 - h) * HOUR_S / 4), 0, 1), w = this.w(G, a, b), rr = o.r && o.r.p, n = rr ? rr.length : 0, ex = n ? rr[n - 2] : B.x, ez = n ? rr[n - 1] : B.z;
    o.x = ex + (w[0] - ex) * e; o.z = ez + (w[1] - ez) * e; o.yaw = e < 1 && Math.hypot(w[0] - ex, w[1] - ez) > 1 ? Math.atan2(w[0] - ex, w[1] - ez) + (h - t0 > t1 - h ? Math.PI : 0) : this.yaw(G, f);
    o.move = sp * e > 1.2 || e > 0 && e < 1 && Math.hypot(w[0] - ex, w[1] - ez) > 1 ? 1 : 0; o.go = 0; o.lr = sp > 9 ? 2 : 0; o.pose = q === 1 || q === 10 ? 2 : 0; o.seat = null; o.sp = 1;
    this.cur.set(ag.i, { se, k, y: y * e, q: e > .5 ? q : 0, sw, T: Anim.t || 0 });
    return o;
  },

  // ---- 5. the moment, near the player ----
  tick(dt, p) {
    this.bud = SPORT_BUD;   // records of background games made per frame (Sport.sim), shared with Folk.state of the next frame
    const w = Walk.w; this.units.length = 0; this.ppl.length = 0;
    if (!w || !w.inf || !Settle.on || !Town.ready()) { if (this.s) this.reset(); return; }
    const s = Settle.at(w.T, p.x, p.z); if (!s || Math.hypot(p.x - s.x, p.z - s.z) > s.R + 120) { if (this.s) this.reset(); return; }
    if (s !== this.s) { this.reset(); this.s = s; }
    const P = this.P = Settle.soon(w, s); if (!P || !this.on(P.L)) return;
    const D = Folk.dayN(), h = Life.h, T = Anim.t || 0, act = new Map(), live = new Set();
    // the bodies in games: poses, things in the hands, the balls of the background games
    const was = this.on1 || new Set(), now = this.on1 = new Set();
    for (const c of Folk.list) {
      if (!c.ag) continue; const g = this.cur.get(c.ag.i); if (!g || T - g.T > .5 || c.aid !== g.se.sp.id) continue;
      this.pose(c, g, dt); now.add(c); let A = act.get(g.se); if (!A) act.set(g.se, A = []); A[g.k] = c;
    }
    for (const c of was) if (!now.has(c)) { c.jy = 0; c.tilt = 0; c.inst.sw = 0; }   // out of the game: an ordinary body again
    for (const [se, A] of act) this.show(se, A, h, D, p, dt, live);
    // live games that lost their player
    for (const se of this.day(P, D)) if (se.live && !live.has(se)) this.end(se, 'away');
    this.idle(P, D, h, p, act);
    for (const [k, c] of this.cur) if (T - c.T > 3) this.cur.delete(k);
    if (this.toastT > 0) this.toastT -= dt;
  },
  // a body in a game: how it stands, jumps, swings, sits; what it holds
  pose(c, g, dt) {
    const I = c.inst, q = g.q, sp = g.se.sp; c.jy = g.y; c.tilt = 0; I.sw = g.sw;
    if (q === 1) { I.legs = 6; I.arms = 20; } else if (q === 10) { I.legs = 6; I.arms = 4; }
    else if (q === 2) { I.legs = 0; I.arms = 18; c.gait = 0; } else if (q === 3) { I.legs = 3; I.arms = 4; } else if (q === 4) { I.legs = 0; I.arms = 19; c.tilt = -.28; c.gait = 0; }
    else if (q === 5) { I.arms = 17; } else if (q === 6) { I.arms = 16; } else if (q === 7) { I.legs = 7; } else if (q === 8) { I.arms = 5; } else if (q === 9) { I.legs = 0; I.arms = 4; c.gait = 0; }
    else if (sp.it) I.arms = 16;
    if (q === 7) I.legs = 7; else if (I.legs === 7) I.legs = 0;
    this.ppl.push(c);
    // the thing in the hand that leads (63_side.js): a racket, a bat, a stick
    if (sp.it) { const o = c.spt && c.spt.it.id === sp.it ? c.spt : (c.spt = Folk.prop(sp.it, c)); if (o) { const k = c.ht ? c.ht / 8.3 : 1, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), sw = g.sw || 0, hs = Side.hand(c), a = c.yaw + hs * (-1.2 + sw * 2.2); 
      o.x = c.x + cs * 1.3 * k * hs + Math.sin(a) * 1.2 * k; o.z = c.z - sn * 1.3 * k * hs + Math.cos(a) * 1.2 * k; o.y = c.y + (c.jy || 0) + (sp.it === 'prop_hockeystick' || sp.it === 'prop_putter' || sp.it === 'prop_mallet' ? .2 : 3.2 * k); 
      o.yaw = a; o.tilt = sp.it === 'prop_hockeystick' || sp.it === 'prop_putter' || sp.it === 'prop_mallet' ? 0 : -.9 + sw * .6; o.on = 1; this.units.push(o); } }
    if (sp.f === 'sack') { const o = c.sack || (c.sack = Folk.prop('prop_sack', c)); if (o) { o.x = c.x; o.z = c.z; o.y = c.y + (c.jy || 0); o.yaw = c.yaw; o.tilt = 0; this.units.push(o); } }
  },
  // the things of a session in view: its ball(s), and what it is played with (improvised goals, cones, pins, the rope)
  show(se, A, h, D, p, dt, live) {
    const tt = (h - se.s) * HOUR_S, S = this.sim(se, tt); if (!S) return; const G = se.G, y = G.y, M = S.M, sp = se.sp;
    if (se.live) { live.add(se); this.liveTick(se, A, dt, p); }
    // the record: the ball and the things
    if (!se.live) {
      const r = S.rec, u = clamp(tt * SPORT_REC, 0, r.n - 1.001), i0 = Math.floor(u), fr = u - i0;
      for (let j = 0; j < r.no; j++) {
        const o0 = (i0 * r.no + j) * 3, o1 = o0 + r.no * 3, R = r.o; if (R[o0 + 2] < -50 || R[o1 + 2] < -50) continue;
        const a = R[o0] + (R[o1] - R[o0]) * fr, b = R[o0 + 1] + (R[o1 + 1] - R[o0 + 1]) * fr, yy = R[o0 + 2] + (R[o1 + 2] - R[o0 + 2]) * fr, w = this.w(G, a, b);
        const id = j === 0 && M.b ? M.K.it : (M.O[j - (M.b ? 1 : 0)] || {}).it; const it = id && Town.it(id); if (!it) continue;
        const key = j, U = se.U || (se.U = []), K = j === 0 && M.b ? M.K : null;
        let o = U[key]; if (!o || o.it !== it) o = U[key] = Town.make(it, defSlots(it), 0, 0, 0, 0);
        const ox = o.x, oz = o.z; o.x = w[0]; o.z = w[1]; o.y = y + yy - (K ? K.r : 0); const d = Math.hypot(o.x - ox, o.z - oz); if (d > .01 && d < 6) { o.yaw = Math.atan2(o.x - ox, o.z - oz); o.tilt = ((o.tilt || 0) + d / (K ? K.r : .5)) % TAU; }
        this.units.push(o);
        // the player comes to the ball of the game: live play from this moment
        if (j === 0 && M.b && !se.live && M.md.live && Math.hypot(p.x - o.x, p.z - o.z) < 3 && Math.abs(p.y - o.y) < 6 && !Walk.ride) this.join(se, S, tt);
      }
    }
    // fixed things of the mode: improvised goals of bags, cones, pins, a hole
    for (const q of M.fx || []) { const it = Town.it(q.it); if (!it) continue; const w = this.w(G, q.a, q.b), U = se.F || (se.F = []); let o = U[q.i]; if (!o) o = U[q.i] = Town.make(it, defSlots(it), 0, 0, 0, 0); o.x = w[0]; o.z = w[1]; o.y = y + (q.y || 0); o.yaw = this.yaw(G, q.f || 0); o.tilt = 0; this.units.push(o); }
    // ropes: the long rope turns, the tug-of-war rope is pulled taut
    if (M.md.rope) M.md.rope(M, tt, (a0, b0, y0, a1, b1, y1) => { const p0 = this.w(G, a0, b0), p1 = this.w(G, a1, b1); Mind.strings.push([p0[0], y + y0, p0[1], p1[0], y + y1, p1[1]]); });
    // a swing seat and a seesaw plank move with whoever is on them
    if (M.md.props) M.md.props(M, tt, A, this.units, y);
  },
  // the grounds near the player with nobody playing: a ball lies there to be played with
  idle(P, D, h, p, act) {
    const busy = new Set(); for (const se of this.day(P, D)) if (h >= se.s && h < se.s + se.d && se.who && se.who.length) busy.add(se.G);
    for (const G of this.grounds(P)) {
      const k = SPORT_G[G.k][3], d = Math.hypot(G.x - p.x, G.z - p.z), b = this.free.get(G);
      if (!k || d > 90 || busy.has(G) && (!b || Math.hypot(b.x - p.x, b.z - p.z) > 8)) { if (b && (d > 110 || busy.has(G)) && !this.seen(b)) { Ball.drop(b); this.free.delete(G); } continue; }
      if (!b) { const w = this.w(G, G.hl * .25, G.hw * .3), K = BALL[k]; this.free.set(G, Ball.make(k, w[0], G.y + K.r + .01, w[1], { own: G, sl: 1 })); }
    }
  },
  seen(b) { const c = Walk.cam; return !!(c && c.boxVisible && c.boxVisible(b.x - 1, b.y - 1, b.z - 1, b.x + 1, b.y + 1, b.z + 1)); },
  // ---- live play ----
  join(se, S, tt) {
    const r = S.rec, k = clamp(Math.round(tt * SPORT_REC), 0, r.n - 1), M = this.mk(se, S.on), G = se.G;
    M.t = tt; M.live = true; M.st.live = 1;
    M.P.forEach((p, i) => { const o = (k * r.np + i) * 6; p.a = r.p[o]; p.b = r.p[o + 1]; p.f = r.p[o + 2]; const o2 = (Math.min(r.n - 1, k + 1) * r.np + i) * 6; p.va = (r.p[o2] - p.a) * SPORT_REC; p.vb = (r.p[o2 + 1] - p.b) * SPORT_REC; });
    const o = k * r.no * 3, a = r.o[o], b = r.o[o + 1], y = Math.max(M.K.r, r.o[o + 2]), o2 = Math.min(r.n - 1, k + 1) * r.no * 3, w = this.w(G, a, b);
    const wb = Ball.make(se.sp.b, w[0], G.y + y, w[1], { own: se });
    const va = (r.o[o2] - a) * SPORT_REC, vb = (r.o[o2 + 1] - b) * SPORT_REC; wb.vx = va * G.ux - vb * G.uz; wb.vz = va * G.uz + vb * G.ux; wb.vy = (r.o[o2 + 2] - r.o[o + 2]) * SPORT_REC;
    M.wb = wb; M.b.own = -1;
    // the player: one more player, on the side that has fewer
    const n0 = M.P.filter(p => p.tm === 0).length, n1 = M.P.length - n0, me = { a: 0, b: 0, va: 0, vb: 0, f: 0, y: 0, q: 0, sw: 0, tm: n0 <= n1 ? 0 : 1, home: [0, 0], sp: 31, sk: 1, cd: 0, hit: -9, role: 'me', ai: false, i: M.P.length, hold: 0 };
    M.P.push(me); M.me = me; if (M.md.joined) M.md.joined(M, me);
    se.live = { S: M, t: Anim.t || 0, far: 0 }; se.lb = null;
    this.say('⚽ ' + tr('Ты в игре! Бей по мячу прыжком', 'You are in the game! Kick the ball with jump'));
  },
  end(se) {
    const L = se.live; if (!L) return; se.lb = { P: L.S.P.map(p => ({ a: p.a, b: p.b })), t: Anim.t || 0 }; Ball.drop(L.S.wb); se.live = null; se.U = null;
  },
  liveTick(se, A, dt, p) {
    const L = se.live, S = L.S, G = se.G, wb = S.wb, me = S.me;
    // the player's place in the game, and the ball where 78_ball.js has it
    const q = this.l(G, p.x, p.z); me.va = (q[0] - me.a) / Math.max(dt, 1e-3); me.vb = (q[1] - me.b) / Math.max(dt, 1e-3); me.a = q[0]; me.b = q[1]; me.f = this.lf(G, p.yaw);
    const bq = this.l(G, wb.x, wb.z), b = S.b; b.a = bq[0]; b.b = bq[1]; b.y = wb.y - G.y; b.va = wb.vx * G.ux + wb.vz * G.uz; b.vb = -wb.vx * G.uz + wb.vz * G.ux; b.vy = wb.vy; if (b.own >= 0 && !S.P[b.own].ai) b.own = -1;
    A.forEach((c, i) => { if (c && S.P[i]) S.P[i].body = c; });
    this.step(S, Math.min(dt, .05));
    if (b.own >= 0) { const h = S.P[b.own], w = this.w(G, b.a, b.b); wb.x = w[0]; wb.z = w[1]; wb.y = G.y + b.y; wb.vx = wb.vz = wb.vy = 0; wb.sl = 0; void h; }
    if (S.st.reset2) { const w = this.w(G, S.st.reset2[0], S.st.reset2[1]); wb.x = w[0]; wb.z = w[1]; wb.y = G.y + S.K.r + .01; wb.vx = wb.vy = wb.vz = 0; wb.sl = 1; S.st.reset2 = null; }
    for (const e of S.ev.splice(0)) if (e[0] === 'goal') this.say(se.sp.e + ' ' + tr('Гол! Счёт {0}:{1}', 'Goal! {0}:{1}', S.st.sc[0], S.st.sc[1]));
    // the end: the player went away, or the session is over
    const d = Math.hypot(q[0], q[1]) - Math.hypot(G.hl, G.hw); L.far = d > 30 ? L.far + dt : 0;
    if (L.far > 4 || Life.h > se.s + se.d) this.end(se);
  },
  // the player kicked a ball: a free ball kicked into a game makes it live; a goal or a hoop in front helps the aim
  kicked(b, who) {
    const se = b.own, L = se && se.live; if (!L || L.S.wb !== b || who !== Walk.p) return;
    const S = L.S, me = S.me; me.hit = S.t; me.q = 7; me.cd = .3; S.b.lt = me.i; S.b.own = -1;
  },
  assist(b, p) {
    const P = this.P; if (!P || !P.gnd) return null; let best = null, bd = 60;
    for (const G of this.grounds(P)) {
      const q = this.l(G, b.x, b.z); if (Math.abs(q[0]) > G.hl + 6 || Math.abs(q[1]) > G.hw + 6) continue;
      for (const s of [-1, 1]) {
        if (G.k === 'basket') { const hw = this.w(G, s * (G.hl - 1.5), 0), d = Math.hypot(hw[0] - b.x, hw[1] - b.z); if (d < 22 && d < bd) { bd = d; best = { yaw: Math.atan2(hw[0] - b.x, hw[1] - b.z), x: hw[0], y: G.y + (G.rim || 10.6), z: hw[1], ap: 3.2 + d * .08 }; } }
        else if (G.gw && (G.k === 'box' || G.k === 'pitch' || G.k === 'stadium' || G.meadow)) { const gw = this.w(G, s * G.hl, 0), d = Math.hypot(gw[0] - b.x, gw[1] - b.z); if (d < bd && d < 45) { bd = d; best = { yaw: Math.atan2(gw[0] - b.x, gw[1] - b.z) }; } }
      }
    }
    return best;
  },
  say(t) { if (this.toastT > 0) return; this.toastT = 1.2; toast(t, 2200); },
};

// ---------- the modes of play: init(S) puts the players in their places, step(S, dt) is the rules ----------
const SPORT_MD = {};
// team games with goals: football of all sizes, street hockey, handball, streetball, touch rugby, ultimate
SPORT_MD.goal = {
  live: 1, out: 5,
  init(S) {
    const G = S.G, n = S.P.length, cnt = [0, 0]; for (const p of S.P) { p.tm = p.i & 1; p.j = cnt[p.tm]++; }
    const f = S.sp.f, keepers = f !== 'hoop' && f !== 'zone' && f !== 'try';
    for (const p of S.P) {
      const d = p.tm ? -1 : 1, m = cnt[p.tm], kp = keepers && m >= 3 && p.j === 0; p.role = kp ? 'k' : '';
      if (kp) { p.home = [-d * (G.hl - 1.2), 0]; continue; }
      const q = p.j - (keepers && m >= 3 ? 1 : 0), fN = m - (keepers && m >= 3 ? 1 : 0), line = fN < 3 ? q : q % 2, row = fN < 3 ? 0 : q >> 1, inRow = fN < 3 ? fN : Math.ceil((fN - line) / 2);
      const fa = fN < 3 ? -.25 : line ? -.08 : -.45, fb = inRow > 1 ? (row / (inRow - 1) - .5) * 1.3 : 0;
      p.home = [d * G.hl * fa, G.hw * fb * .8 + (fN < 3 ? (q - (fN - 1) / 2) * G.hw * .5 : 0)];
    }
    for (const p of S.P) { p.a = p.home[0]; p.b = p.home[1]; p.f = p.tm ? Math.PI : 0; }
    S.st = { sc: [0, 0], pause: 1.2, ko: S.R() < .5 ? 0 : 1 };
    if (S.sp.f === 'bags') S.fx = [-1, 1].flatMap((s, k) => [-1, 1].map((t, j) => ({ i: k * 2 + j, it: 'prop_backpack', a: s * (G.hl + .5), b: t * G.gw, f: s > 0 ? Math.PI : 0 })));
    if (S.b) { S.b.a = 0; S.b.b = 0; }
  },
  step(S, dt) {
    const G = S.G, b = S.b, st = S.st, f = S.sp.f, carry = !!S.sp.c, hoop = f === 'hoop', R = S.R;
    if (st.pause > 0) {
      st.pause -= dt;
      for (const p of S.P) if (p.ai) { Sport.to(p, p.home[0], p.home[1], p.sp * .6); p.y = st.cel === p.tm && st.pause > .4 ? Math.abs(Math.sin(S.t * 7 + p.i)) * 1.4 : 0; p.q = st.cel === p.tm && st.pause > .4 ? 8 : 0; }
      if (st.pause <= 0) { p0: { const at = st.at || [0, 0]; b.a = at[0]; b.b = at[1]; b.y = S.K.r; b.va = b.vb = b.vy = 0; b.own = -1; b.hid = 0; if (S.live) st.reset2 = at; } st.at = null; st.cel = -1; for (const p of S.P) { p.y = 0; p.q = 0; } }
      return;
    }
    // who goes for the ball: the nearest of each side to where it will be (a keeper only near the own goal)
    const L = Sport.land(S), tgt = Math.hypot(b.va, b.vb) > 3 || b.y > S.K.r + .5 ? [b.a + (L.a - b.a) * .6, b.b + (L.b - b.b) * .6] : [b.a, b.b], ch = [null, null], cd = [1e9, 1e9];
    for (const p of S.P) { if (p.role === 'k') continue; const d = Math.hypot(p.a - tgt[0], p.b - tgt[1]) / p.sp; if (d < cd[p.tm]) { cd[p.tm] = d; ch[p.tm] = p; } }
    for (const p of S.P) {
      if (!p.ai) continue; const d = p.tm ? -1 : 1, own = -d * G.hl;
      if (b.own === p.i) {   // holding the ball: rugby runs it at the line, handball takes a few steps, ultimate stands
        p.hold -= dt; if (f === 'try') Sport.to(p, d * (G.hl + 2), p.b * .9); else if (f === 'hand') Sport.to(p, p.a + d * 3, p.b); else Sport.to(p, p.a, p.b, 1);
        if (f === 'try' && d * p.a > G.hl) { this.goal(S, p.tm, [0, 0]); continue; }
        if (p.hold <= 0) this.play(S, p, d);
        continue;
      }
      if (p.role === 'k') {
        const near = Math.abs(b.a - own) < 9 && Math.abs(b.b) < G.gw + 4 && Math.hypot(b.va, b.vb) < 26;
        if (near) Sport.to(p, b.a, b.b); else Sport.to(p, own + d * .8, clamp(b.b * .55 + (L.b - b.b) * .4, -G.gw, G.gw));
        if (Sport.near(S, p, 2.2) && p.cd <= 0) { if (S.K.hit < 5 && b.y < 2.5 && R() < .5) Sport.roll(S, p, own + d * G.hl * .9, (R() - .5) * G.hw); else { b.own = p.i; p.hold = .7; } }
        continue;
      }
      const me = S.me && S.me.tm === p.tm && Math.hypot(S.me.a - tgt[0], S.me.b - tgt[1]) < Math.hypot(p.a - tgt[0], p.b - tgt[1]);
      if (ch[p.tm] === p && !me && b.own < 0) Sport.to(p, tgt[0] - d * .6, tgt[1]);
      else { const wb = Sport.wob(p, S.t, 1.6), sh = clamp(b.a * .5, -G.hl * .35, G.hl * .35); Sport.to(p, clamp(p.home[0] + sh + wb[0], -G.hl, G.hl), clamp(p.home[1] * .85 + b.b * .18 + wb[1], -G.hw, G.hw), p.sp * .75); }
      if (p.cd <= 0 && Sport.near(S, p)) { if (carry && (b.y > 1.2 || f !== 'hand' || R() < .7)) { b.own = p.i; p.hold = f === 'zone' ? .7 + R() * .5 : .45 + R() * .5; p.q = 5; } else this.play(S, p, d); }
    }
    // the ball crosses a goal line: in the mouth it is a goal; elsewhere, outside a box with walls, it is out
    if (b.own < 0) {
      for (const s of [-1, 1]) {
        if (hoop) { const ha = s * (G.hl - 1.5); if (b.vy < 0 && Math.abs(b.y - (G.rim || 10.6)) < .7 && Math.hypot(b.a - ha, b.b) < .9) { this.goal(S, s > 0 ? 0 : 1, [-s * G.hl * .2, 0]); return; } continue; }
        if (f === 'zone' || f === 'try') continue;
        if (s * b.a > G.hl + .3 && Math.abs(b.b) < G.gw && b.y < G.gh) { this.goal(S, s > 0 ? 0 : 1, [0, 0]); return; }
      }
      // out (a real ball of live play may jump the boards of a box too)
      if ((!G.wall || S.live) && (Math.abs(b.a) > G.hl + 3 || Math.abs(b.b) > G.hw + 3)) { st.pause = .8; st.at = [clamp(b.a, -G.hl + 1, G.hl - 1), clamp(b.b, -G.hw + .5, G.hw - .5)]; }
    }
    if (f === 'zone' && b.own >= 0) { const p = S.P[b.own], d = p.tm ? -1 : 1; if (d * p.a > G.hl - 5) this.goal(S, p.tm, [0, 0]); }
  },
  // what to do with the ball at the feet (or in the hands): shoot when the goal is near, else pass forward to a free mate, else dribble
  play(S, p, d) {
    const G = S.G, b = S.b, R = S.R, f = S.sp.f, ga = d * G.hl, hand = !!S.sp.c;
    if (b.own === p.i) { b.own = -1; b.a = p.a + Math.cos(p.f) * 1.1; b.b = p.b + Math.sin(p.f) * 1.1; }
    if (f === 'hoop') { const ha = d * (G.hl - 1.5), dh = Math.hypot(ha - p.a, p.b); if (dh < 13 && R() < .55 + .3 * (dh < 6)) { const e = (1 - p.sk) * 1.6; return Sport.hit(S, p, ha + (R() - .5) * e, (R() - .5) * e, (G.rim || 10.6), 3 + dh * .08); } }
    else if (f !== 'zone' && f !== 'try') { const dg = Math.abs(ga - b.a) + Math.abs(b.b) * .4; if (dg < G.hl * .8 && R() < .55) { const tb = (R() * 2 - 1) * G.gw * .8, ty = hand ? 1.5 + R() * 2.5 : S.K.r + R() * G.gh * .6; return hand ? Sport.hit(S, p, ga + d * 1.5, tb, ty, .6) : Sport.give(S, p, ...this.shot(S, b, ga + d * 2, tb, ty, 44 + R() * 18)); } }
    let best = null, bv = -1e9; for (const q of S.P) { if (q === p || q.tm !== p.tm || q.role === 'k' && R() < .8) continue; const dd = Math.hypot(q.a - p.a, q.b - p.b); if (dd < 4 || dd > G.hl * 1.4) continue; let opp = 9; for (const o of S.P) if (o.tm !== p.tm) opp = Math.min(opp, Math.hypot(o.a - q.a, o.b - q.b)); const v = (q.a - p.a) * d * .6 - dd * .2 + opp * .8 + R() * 3; if (v > bv) { bv = v; best = q; } }
    if (best && (hand || R() < .65)) { const la = best.a + best.va * .5, lb = best.b + best.vb * .5; return hand || Math.hypot(la - b.a, lb - b.b) > 22 ? Sport.hit(S, p, la, lb, hand ? 4 : S.K.r, hand ? 1.6 : 3) : Sport.roll(S, p, la, lb); }
    const da = ga - b.a, db = -b.b * .3 + (R() - .5) * 5, dl = Math.hypot(da, db) || 1, v = 10 + R() * 4; Sport.give(S, p, da / dl * v, 1, db / dl * v);
  },
  shot(S, b, ta, tb, ty, v) { const da = ta - b.a, db = tb - b.b, d = Math.hypot(da, db) || 1, t = d / v, vy = (ty - b.y) / t + BALL_G * t / 2; return [da / d * v, Math.min(vy, 22), db / d * v]; },
  goal(S, tm, at) { const st = S.st; st.sc[tm]++; st.cel = tm; st.pause = 2.4; st.at = at; S.b.own = -1; S.ev.push(['goal', tm]); },
};
// net and rally games: badminton, tennis, ping-pong, volleyball, foot tennis
SPORT_MD.rally = {
  live: 1, out: 6,
  init(S) {
    const G = S.G, cnt = [0, 0]; for (const p of S.P) { p.tm = p.i & 1; p.j = cnt[p.tm]++; }
    const T = G.table;
    for (const p of S.P) { const s = p.tm ? 1 : -1, m = cnt[p.tm]; p.home = [s * (T ? T[0] + 2.2 : G.hl * .55), m > 1 ? (p.j / (m - 1) - .5) * G.hw * .9 : 0]; p.a = p.home[0]; p.b = p.home[1]; p.f = p.tm ? Math.PI : 0; }
    S.hy = S.K.hit > 7 ? 4.8 : 4; S.st = { srv: 0, wait: 1, by: -1, side: 0, cross: 0 };
    if (S.b) { const p = S.P[0]; S.b.own = p.i; }
  },
  step(S, dt) {
    const G = S.G, b = S.b, st = S.st, R = S.R, f = S.sp.f, T = G.table, bounce = f === 'bounce' || f === 'table' ? 1 : 0, ap = S.sp.ap || 5;
    const side = a => a < 0 ? 0 : 1;
    if (b.own >= 0) {   // a serve: the holder goes to a serving place of its side, waits a moment, hits
      const p = S.P[b.own], s = p.tm ? 1 : -1; if (p.ai) { Sport.to(p, s * (T ? T[0] + 1.6 : G.hl * .8), p.b * .6); st.wait -= dt; if (st.wait <= 0 && Math.abs(p.a - s * (T ? T[0] + 1.6 : G.hl * .8)) < 1.5) this.send(S, p); }
      for (const q of S.P) if (q !== p && q.ai) Sport.to(q, q.home[0], q.home[1], q.sp * .5);
      return;
    }
    // the side the ball goes to returns it; its nearest player runs to where it comes down
    const L = Sport.reach(S, bounce - Math.min(bounce, b.bn), S.hy) || Sport.land(S), rs = side(L.a), rest = b.rt > .6 || b.y < S.K.r + .05 && Math.hypot(b.va, b.vb) < 1.5 && b.bn > bounce;
    if (side(b.a) !== st.side) { st.side = side(b.a); st.cross = 1; b.bn = 0; }
    let rc = null, rd = 1e9; for (const p of S.P) if (p.tm === rs) { const d = Math.hypot(p.a - L.a, p.b - L.b) - (p.ai ? 0 : 2); if (d < rd) { rd = d; rc = p; } }
    for (const p of S.P) {
      if (!p.ai) continue;
      if (rest || st.dead) { continue; }
      if (p === rc && st.cross) { const la = T ? Math.sign(L.a || p.home[0]) * Math.max(Math.abs(L.a) + .6, T[0] + 1.2) : L.a - Math.sign(L.a) * .6; Sport.to(p, la, L.b, p.sp * (.8 + .25 * p.sk)); }
      else Sport.to(p, p.home[0] + Sport.wob(p, S.t, .8)[0], p.home[1], p.sp * .5);
      const okB = bounce ? b.bn === 1 : b.bn === 0;
      if (p.cd <= 0 && side(b.a) === p.tm && st.cross && okB && Sport.near(S, p, 2.2) && b.y > (T ? T[2] : 0) + .3) { if (R() < .06 + (1 - p.sk) * .12) { p.cd = 1; continue; } this.send(S, p); }
    }
    // a point: the ball has died (down on the wrong side, twice, out, in the net). The nearest of the side where it lies fetches it and serves
    if (!st.dead && (rest || (b.bn > bounce && b.y <= S.K.r + .2) || T && b.y < T[2] - 1 && b.bn)) { st.dead = 1; st.wait = .9; }
    if (st.dead) {
      let fp = null, fd = 1e9; for (const p of S.P) { const d = Math.hypot(p.a - b.a, p.b - b.b) + (p.tm === side(b.a) ? 0 : 30); if (d < fd) { fd = d; fp = p; } }
      for (const p of S.P) if (p.ai && p !== fp) Sport.to(p, p.home[0], p.home[1], p.sp * .5);
      st.wait -= dt;
      if (fp && fp.ai) { Sport.to(fp, b.a, b.b, fp.sp * .55); if (st.wait <= 0 && Math.hypot(fp.a - b.a, fp.b - b.b) < 1.8) { b.own = fp.i; st.dead = 0; st.wait = .8; st.cross = 0; } }
      else if (fp && !fp.ai && st.wait < -6) { b.own = S.P.find(p => p.ai && p.tm === side(b.a))?.i ?? -1; if (b.own < 0) st.wait = 0; else { st.dead = 0; st.wait = .8; } }
    }
  },
  send(S, p) {
    const G = S.G, R = S.R, T = G.table, s = p.tm ? -1 : 1, ap = S.sp.ap || 5, b = S.b;
    if (b.own >= 0) { b.own = -1; b.a = p.a + s * .8; b.b = p.b; b.y = p.y + S.hy; }
    const ta = s * (T ? T[0] * (.35 + R() * .5) : G.hl * (.25 + R() * .6)), tb = (R() * 2 - 1) * (T ? T[1] * .8 : G.hw * .8);
    const e = (1 - p.sk) * (T ? 1.2 : 5), apx = ap * (.75 + R() * .5);
    Sport.hit(S, p, ta + (R() - .5) * e, tb + (R() - .5) * e, (T ? T[2] : 0) + S.K.r, apx);
    S.st.cross = 0; S.st.side = p.tm; b.bn = 0;
  },
  joined(S, me) { me.tm = Sport.l(S.G, Walk.p.x, Walk.p.z)[0] < 0 ? 0 : 1; },
};
// passing round a circle or catching in a line: feet, hands, a disc
SPORT_MD.circle = {
  live: 1,
  init(S) {
    const G = S.G, n = S.P.length, catchM = S.sp.m === 'catch', rr = Math.max(3.2, Math.min(n * 1.6 + (S.sp.f === 'feet' && S.K.hit < 3 ? 4 : 1), G.hw * .85, G.hl * .8));
    for (const p of S.P) {
      if (catchM) { const L = Math.min(G.hl * 1.6, S.sp.ap > 6 ? 46 : S.K === BALL.disc ? 30 : 18); p.home = [n > 1 ? (p.i / (n - 1) - .5) * L : 0, (p.i % 2) * 2 - 1]; }
      else { const a = p.i / n * TAU; p.home = [Math.cos(a) * rr, Math.sin(a) * rr]; }
      p.a = p.home[0]; p.b = p.home[1];
    }
    S.hy = S.K.hit > 5 ? 4.6 : S.K.r; S.st = { to: n > 1 ? 1 : 0, wait: .8 }; if (S.b) S.b.own = 0;
  },
  step(S, dt) {
    const b = S.b, st = S.st, R = S.R, n = S.P.length, feet = S.sp.f === 'feet', catchM = !!S.sp.c;
    if (b.own >= 0) { const p = S.P[b.own]; if (p.ai) { Sport.to(p, p.home[0], p.home[1], p.sp * .4); p.q = 5; st.wait -= dt; if (st.wait <= 0) this.pass(S, p); } }
    const L = Sport.land(S), to = S.P[st.to] || null, rest = b.own < 0 && b.rt > .5;
    let fp = null; if (rest) { let fd = 1e9; for (const p of S.P) { const d = Math.hypot(p.a - b.a, p.b - b.b); if (d < fd) { fd = d; fp = p; } } }
    for (const p of S.P) {
      if (!p.ai || b.own === p.i) continue;
      if (rest && p === fp) { Sport.to(p, b.a, b.b, p.sp * .5); if (Math.hypot(p.a - b.a, p.b - b.b) < 1.6) { if (catchM || !feet) { b.own = p.i; st.wait = .5; } else this.pass(S, p); } continue; }
      if (p === to && b.own < 0) Sport.to(p, L.a, L.b, p.sp * .8); else { const w = Sport.wob(p, S.t, .5); Sport.to(p, p.home[0] + w[0], p.home[1] + w[1], p.sp * .4); }
      if (p.cd <= 0 && b.own < 0 && b.lt !== p.i && Sport.near(S, p, 2)) { if (catchM) { b.own = p.i; st.wait = .4 + R() * .6; p.q = 5; } else this.pass(S, p); }
    }
  },
  pass(S, p) {
    const R = S.R, b = S.b, n = S.P.length, st = S.st; let j = n > 1 ? (p.i + 1 + Math.floor(R() * (n - 1))) % n : p.i; const to = S.P[j]; st.to = j;
    if (b.own >= 0) { b.own = -1; b.a = p.a + Math.cos(p.f) * .8; b.b = p.b + Math.sin(p.f) * .8; b.y = p.y + S.hy; } st.wait = .8;
    if (n === 1) return Sport.hit(S, p, p.a + Math.cos(p.f) * .6, p.b + Math.sin(p.f) * .6, S.K.r, 2.6);
    if (S.sp.f === 'feet' && S.K.hit < 3 && S.sp.b === 'foot') return Sport.roll(S, p, to.a, to.b);
    const e = (1 - p.sk) * 2; Sport.hit(S, p, to.a + (R() - .5) * e, to.b + (R() - .5) * e, S.K.hit > 5 ? 4.5 : 1, (S.sp.ap || 4) * (.8 + R() * .4));
  },
};
SPORT_MD.catch = SPORT_MD.circle;
// keepy-uppy: the ball bounces on the foot (a lone player); two or more pass in the air like footbag
SPORT_MD.keepy = {
  init(S) { for (const p of S.P) { const a = p.i / S.P.length * TAU; p.home = [Math.cos(a) * 2.5 * (S.P.length > 1), Math.sin(a) * 2.5 * (S.P.length > 1)]; p.a = p.home[0]; p.b = p.home[1]; p.f = S.R() * TAU; } if (S.P.length > 1) { S.sp = Object.assign({}, S.sp, { f: 'feet', ap: 2.4 }); SPORT_MD.circle.init(S); S.md2 = SPORT_MD.circle; } },
  step(S, dt) {
    if (S.md2) return S.md2.step(S, dt);
    const p = S.P[0], b = S.b, per = .62, u = (S.t % per) / per; Sport.to(p, p.home[0] + Math.sin(S.t * .3) * 1.2, p.home[1] + Math.cos(S.t * .23) * 1.2, 2); p.face = p.f = (p.f + dt * .25) % TAU;
    b.a = p.a + Math.cos(p.f) * 1; b.b = p.b + Math.sin(p.f) * 1; b.y = S.K.r + .6 + 3.2 * Math.sin(u * Math.PI); b.va = b.vb = b.vy = 0; if (u < .08) { p.hit = S.t - .1; p.q = 7; }
  },
};
// shots at one goal or one hoop in turn: penalties, keeper practice, hoops
SPORT_MD.shoot = {
  live: 1,
  init(S) {
    const G = S.G, f = S.sp.f, hoop = f === 'hoop', kp = !hoop, ga = hoop ? G.hl - 1.5 : G.hl, spot = hoop ? ga - 7 : G.hl - (G.k === 'box' ? 7 : 11);
    S.st = { turn: kp ? 1 : 0, ph: 'set', spot: [spot, 0], ga, t: 0 };
    S.P.forEach((p, i) => { if (kp && i === 0) { p.role = 'k'; p.home = [G.hl - .8, 0]; } else { const q = i - (kp ? 1 : 0); p.home = hoop ? [ga - 8 - (q % 2) * 2, (q - 1) * 3] : [spot - 5 - q * 1.6, G.hw * .55]; if (f === 'coach' && i === 1) p.home = [spot, 0]; } p.a = p.home[0]; p.b = p.home[1]; });
    if (S.b) { S.b.a = spot; S.b.b = 0; }
  },
  step(S, dt) {
    const G = S.G, b = S.b, st = S.st, R = S.R, f = S.sp.f, hoop = f === 'hoop', kp = S.P[0].role === 'k' ? S.P[0] : null, shooters = S.P.filter(p => p.role !== 'k');
    const sh = S.P[st.turn] || shooters[0];
    for (const p of S.P) if (p.ai && p !== sh && p !== kp) Sport.to(p, p.home[0], p.home[1], p.sp * .5);
    if (kp && kp.ai) {   // the keeper: on the line, going for where the shot will cross it
      if (st.ph === 'shot' && b.va > 2) { const t = (G.hl - b.a) / b.va, cb = clamp(b.b + b.vb * t, -G.gw - 1, G.gw + 1); Sport.to(kp, G.hl - .8, cb, kp.sp * (.6 + .4 * kp.sk)); kp.y = t < .35 ? .6 : 0; if (Math.hypot(kp.a - b.a, kp.b - b.b) < 1.4 && b.y < 6) { b.va = -Math.abs(b.va) * .35; b.vb += (R() - .5) * 14; b.vy = 6; st.ph = 'after'; st.t = 0; kp.q = 5; } }
      else { Sport.to(kp, G.hl - .8, b.b * .3); kp.y = 0; }
    }
    if (!sh || !sh.ai) return;
    if (st.ph === 'set') {   // the shooter runs up to the ball on the spot and strikes
      const s = st.spot, behind = [s[0] - 2.2, s[1]];
      if (b.own === sh.i) { Sport.to(sh, s[0] - 1.2, s[1], sh.sp * .5); if (Math.hypot(sh.a - s[0] + 1.2, sh.b - s[1]) < .8) { if (hoop) { b.own = -1; sh.q = 5; const e = (1 - sh.sk) * 1.4; Sport.hit(S, sh, st.ga + (R() - .5) * e, (R() - .5) * e, (G.rim || 10.6), 3.6); st.ph = 'shot'; st.t = 0; } else { b.own = -1; b.a = s[0]; b.b = s[1]; b.y = S.K.r; b.va = b.vb = b.vy = 0; } } return; }
      if (hoop) { Sport.to(sh, b.a, b.b, sh.sp * .5); if (Sport.near(S, sh, 1.8)) { b.own = sh.i; st.spot = [st.ga - 4 - R() * 5, (R() - .5) * 9]; } return; }
      const d = Math.hypot(sh.a - behind[0], sh.b - behind[1]);
      Sport.to(sh, d > 1 ? behind[0] : b.a, d > 1 ? behind[1] : b.b, d > 1 ? sh.sp * .4 : sh.sp * .8);
      if (d < 1.4 && Sport.near(S, sh, 1.4)) { const tb = (R() * 2 - 1) * G.gw * .85, ty = S.K.r + R() * G.gh * .7; Sport.give(S, sh, ...SPORT_MD.goal.shot(S, b, G.hl + 2, tb, ty, f === 'coach' ? 38 + R() * 14 : 44 + R() * 16)); st.ph = 'shot'; st.t = 0; }
      return;
    }
    st.t += dt;
    if (st.ph === 'shot') {
      if (hoop && b.vy < 0 && Math.abs(b.y - (G.rim || 10.6)) < .7) { const d = Math.hypot(b.a - st.ga, b.b); if (d < .8) { b.va *= .2; b.vb *= .2; st.ph = 'after'; S.ev.push(['in']); } else if (d < 1.5) { b.va = (b.a - st.ga) / d * 8; b.vb = b.b / d * 8; b.vy = 4; st.ph = 'after'; } }
      if (!hoop && b.a > G.hl + .3 && Math.abs(b.b) < G.gw && b.y < G.gh) { st.ph = 'after'; S.ev.push(['goal']); b.va *= .2; b.vb *= .2; b.vy = 0; }
      if (st.t > 3) st.ph = 'after';
    }
    if (st.ph === 'after' && (b.rt > .4 || st.t > 4.5)) { st.turn = f === 'coach' ? 1 : (S.P.indexOf(shooters[(shooters.indexOf(sh) + 1) % shooters.length])); st.ph = 'fetch'; }
    if (st.ph === 'fetch') { const n = S.P[st.turn]; if (!n.ai) return; Sport.to(n, b.a, b.b, n.sp * .6); if (Sport.near(S, n, 1.8) || b.own === n.i) { b.own = n.i; st.ph = 'set'; if (!hoop) st.spot = [G.hl - (G.k === 'box' ? 7 : 11) + (f === 'coach' ? (R() - .5) * 6 : 0), f === 'coach' ? (R() - .5) * G.hw * .6 : 0]; } }
  },
};
// slalom through cones: one after another dribbles through them and back along the side
SPORT_MD.drill = {
  init(S) {
    const G = S.G, n = S.P.length, a0 = -G.hl * .55, L = G.hl * 1.05; S.st = { a0, L, per: 9 };
    S.fx = []; for (let k = 0; k < 6; k++) S.fx.push({ i: k, it: 'prop_cone', a: a0 + 4 + k * (L - 6) / 5, b: k % 2 ? 1.6 : -1.6 });
    S.P.forEach((p, i) => { p.home = [a0 - 2 - i * 1.6, 3]; p.a = p.home[0]; p.b = p.home[1]; });
  },
  step(S, dt) {
    const st = S.st, n = S.P.length, k = Math.floor(S.t / st.per) % n, u = (S.t % st.per) / st.per, b = S.b;
    S.P.forEach((p, i) => {
      if (i !== k) { const q = (i - k + n) % n; Sport.to(p, st.a0 - 2 - q * 1.6, 3, p.sp * .4); return; }
      let a, c; if (u < .6) { const v = u / .6; a = st.a0 + v * st.L; c = Math.sin(v * Math.PI * 5) * 2.4; } else { const v = (u - .6) / .4; a = st.a0 + st.L * (1 - v); c = 3 + Math.sin(v * Math.PI) * 1.5; }
      Sport.to(p, a, c, p.sp); p.q = 0;
      if (u < .6) { b.a = p.a + Math.cos(p.f) * 1.1; b.b = p.b + Math.sin(p.f) * 1.1; b.y = S.K.r; } else { const v = (u - .6) / .4; b.a = st.a0 + st.L * (1 - v) - 1; b.b = 0; b.y = S.K.r; }
      b.va = b.vb = b.vy = 0;
    });
  },
};
// bat and ball: baseball, cricket, lapta. A pitcher, a batter, fielders; a hit goes to the field, the batter runs, a fielder returns it
SPORT_MD.bat = {
  init(S) {
    const G = S.G, n = S.P.length, f = S.sp.f; S.st = { ph: 'hold', t: 0, bat: 1, hits: 0 };
    S.P.forEach((p, i) => {
      if (i === 0) { p.role = 'pit'; p.home = [-G.hl * .2, 0]; } else if (i === 1) { p.role = 'bat'; p.home = [-G.hl * .7, 0]; }
      else { const q = i - 2, m = n - 2; p.role = 'fld'; p.home = [G.hl * (.1 + .55 * ((q % 2) ? .9 : .4)), m > 1 ? (q / (m - 1) - .5) * G.hw * 1.4 : 0]; }
      p.a = p.home[0]; p.b = p.home[1];
    });
    S.fx = [{ i: 0, it: f === 'bowl' ? 'prop_wicket' : 'prop_base', a: -G.hl * .7 - (f === 'bowl' ? 1.4 : 0), b: 0 }, { i: 1, it: f === 'bowl' ? 'prop_wicket' : 'prop_base', a: f === 'bowl' ? -G.hl * .2 + 1.4 : -G.hl * .45, b: f === 'bowl' ? 0 : G.hw * .55 }];
    S.hy = 4.2; if (S.b) S.b.own = 0;
  },
  step(S, dt) {
    const G = S.G, b = S.b, st = S.st, R = S.R, f = S.sp.f, pit = S.P.find(p => p.role === 'pit'), bat = S.P.find(p => p.role === 'bat'); st.t += dt;
    if (!pit || !bat) return;   // the pitcher or the batter left (a game of one): nothing to throw to
    for (const p of S.P) if (p.ai && p.role === 'fld' && p !== st.fp) { const w = Sport.wob(p, S.t, 1); Sport.to(p, p.home[0] + w[0], p.home[1] + w[1], p.sp * .4); }
    if (pit && pit.ai && st.ph !== 'run') Sport.to(pit, pit.home[0], pit.home[1], pit.sp * .5);
    if (bat && bat.ai && st.ph !== 'run') Sport.to(bat, bat.home[0], bat.home[1], bat.sp * .5);
    if (st.ph === 'hold') { if (b.own !== pit.i) { b.own = pit.i; } if (st.t > 1.4) { b.own = -1; b.a = pit.a + 1; b.b = pit.b; b.y = 4.6; Sport.hit(S, pit, bat.a + 1.2, bat.b + (R() - .5) * .6, f === 'bowl' ? 2.4 : 3.6, f === 'bowl' ? 1.6 : .7); st.ph = 'pitch'; st.t = 0; } return; }
    if (st.ph === 'pitch') {
      if (Math.hypot(b.a - bat.a, b.b - bat.b) < 2.4 && b.y < 6.5) {
        bat.hit = S.t; bat.q = 6;
        if (R() < .72) { Sport.hit(S, bat, G.hl * (.05 + R() * .9), (R() * 2 - 1) * G.hw * .9, S.K.r, 5 + R() * 12); st.ph = 'fly'; st.t = 0; st.run = 1; st.hits++; }
        else { st.ph = 'miss'; st.t = 0; }
      } else if (st.t > 2) { st.ph = 'miss'; st.t = 0; }
      return;
    }
    if (st.ph === 'miss') { if (st.t > 1.2) { st.ph = 'hold'; st.t = 0; b.own = pit.i; } return; }
    // the hit is in the air or rolling: the nearest fielder goes for it, catches or picks it up, and throws it to the pitcher; the batter runs
    if (st.run && bat.ai) { const base = f === 'run' ? [G.hl * .85, 0] : [-G.hl * .45, G.hw * .55], u = Math.min(1, st.t / 4); Sport.to(bat, u < .5 ? base[0] : bat.home[0], u < .5 ? base[1] : bat.home[1], bat.sp); if (u >= 1) st.run = 0; }
    if (st.ph === 'fly') {
      const L = Sport.land(S); let fp = st.fp; if (!fp) { let fd = 1e9; for (const p of S.P) if (p.role === 'fld') { const d = Math.hypot(p.a - L.a, p.b - L.b); if (d < fd) { fd = d; fp = p; } } st.fp = fp; }
      if (fp) { Sport.to(fp, L.a, L.b, fp.sp); if (Sport.near(S, fp, 2)) { b.own = fp.i; fp.q = 5; st.ph = 'back'; st.t = 0; } }
      if (st.t > 9) { st.ph = 'hold'; st.t = 0; st.fp = null; b.own = pit.i; }
      return;
    }
    if (st.ph === 'back') { if (st.t > .7) { const fp = st.fp; b.own = -1; Sport.hit(S, fp, pit.a, pit.b, 4.4, 3); st.ph = 'ret'; st.t = 0; } return; }
    if (st.ph === 'ret') {
      if (Sport.near(S, pit, 2.4) || st.t > 4) { b.own = pit.i; st.ph = 'hold'; st.t = 0; st.fp = null;
        if (st.hits >= 3) { st.hits = 0; const fl = S.P.filter(p => p.role === 'fld'); if (fl.length) { const nb = fl[Math.floor(R() * fl.length)], h0 = nb.home; nb.role = 'bat'; nb.home = bat.home; bat.role = 'fld'; bat.home = h0; } } }
    }
  },
};
// throwing or rolling at a target, then walking up to it and back: pétanque, gorodki, croquet, skittles, putting, cornhole
SPORT_MD.bowl = {
  init(S) {
    const G = S.G, n = S.P.length, f = S.sp.f, x = S.sp.x || 1, a0 = -G.hl * .5, a1 = G.hl * .45; S.st = { k: 0, t: 0, ph: 'throw', a0, a1 };
    S.P.forEach((p, i) => { p.home = [a0 - 1, (i - (n - 1) / 2) * 2.2]; p.a = p.home[0]; p.b = p.home[1]; });
    S.O = []; for (let k = 0; k < n * x; k++) S.O.push({ a: 0, b: 0, y: 0, va: 0, vb: 0, vy: 0, own: k % n, it: S.K.it, st: 0, hid: 0 });
    S.fx = [];
    const tgt = { jack: 'prop_jack', pins: f === 'pins' && S.sp.id === 'gorodki' ? 'prop_gpins' : 'prop_skittle', hoops: 'prop_hoopwire', hole: 'prop_flag', board: 'prop_cornboard' }[f];
    if (f === 'pins' && S.sp.id !== 'gorodki') for (let k = 0; k < 6; k++) S.fx.push({ i: k, it: tgt, a: a1 + [0, 1, 1, 2, 2, 2][k] * 1.1, b: [0, -.6, .6, -1.2, 0, 1.2][k] });
    else if (f === 'hoops') for (let k = 0; k < 4; k++) S.fx.push({ i: k, it: tgt, a: a0 + 5 + k * (a1 - a0 - 4) / 3, b: k % 2 ? 2 : -2, f: Math.PI / 2 });
    else if (tgt) S.fx.push({ i: 0, it: tgt, a: a1, b: 0 });
    S.b = null; S.K2 = S.K;
  },
  step(S, dt) {
    const st = S.st, R = S.R, n = S.P.length, f = S.sp.f, K = S.K2; st.t += dt;
    const hand = (o, p) => { o.a = p.a + Math.cos(p.f) * .8; o.b = p.b + Math.sin(p.f) * .8; o.y = p.y + 3.6; };
    for (const o of S.O) {
      if (o.st === 0) hand(o, S.P[o.own]);
      else if (o.st === 1) {   // flying or rolling, by the same law as a ball on grass
        o.vy -= BALL_G * dt; o.a += o.va * dt; o.b += o.vb * dt; o.y += o.vy * dt;
        if (o.y < K.r) { o.y = K.r; if (o.vy < -6) { o.vy = -o.vy * K.e * .8; o.va *= .7; o.vb *= .7; } else o.vy = 0; }
        if (o.y <= K.r + .01) { const hs = Math.hypot(o.va, o.vb), d = Math.min(hs, K.roll * 1.7 * dt); if (hs > 0) { o.va -= o.va / hs * d; o.vb -= o.vb / hs * d; } if (hs - d < .1 && Math.abs(o.vy) < .5) { o.va = o.vb = 0; o.st = 2; if (f === 'hole' && Math.hypot(o.a - st.a1, o.b) < .6) o.y = -.4; } }
      }
    }
    const thrower = S.P[st.k % n], obj = S.O[st.k];
    if (st.ph === 'throw') {
      S.P.forEach((p, i) => { if (!p.ai) return; Sport.to(p, p.home[0] + (p === thrower ? 1 : 0), p.home[1], p.sp * .4); p.face = p === thrower ? 0 : null; });
      if (obj && st.t > 1.2) {
        const e = (1 - thrower.sk) * 3 + .4, ta = st.a1 + (R() - .5) * e, tb = (R() - .5) * e;
        obj.st = 1; thrower.hit = S.t; thrower.q = S.sp.it ? 6 : 5;
        if (S.sp.ap) { const v = Ball.aim(K, obj.a, obj.y, obj.b, ta, K.r, tb, S.sp.ap); obj.va = v[0]; obj.vy = v[1]; obj.vb = v[2]; }
        else { obj.y = K.r; const da = ta - obj.a, db = tb - obj.b, d = Math.hypot(da, db) || 1, v = Ball.roll(K, d, 1.7) * (f === 'pins' ? 1.6 : 1); obj.va = da / d * v; obj.vb = db / d * v; obj.vy = 0; }
        st.k++; st.t = 0; if (st.k >= S.O.length) { st.ph = 'wait'; }
      }
    } else if (st.ph === 'wait') { if (S.O.every(o => o.st === 2) || st.t > 6) { st.ph = 'walk'; st.t = 0; } }
    else if (st.ph === 'walk') {   // up to the target to see who is nearest, then pick up what is theirs
      S.P.forEach((p, i) => { p.face = null; if (p.ai) Sport.to(p, st.a1 - 2.2 + (i % 2) * .8, (i - (n - 1) / 2) * 1.6, p.sp * .35); });
      if (st.t > 4.5) { for (const o of S.O) o.st = 0; st.ph = 'back'; st.t = 0; }
    } else if (st.ph === 'back') { S.P.forEach(p => { if (p.ai) Sport.to(p, p.home[0], p.home[1], p.sp * .35); }); if (st.t > 5) { st.ph = 'throw'; st.k = 0; st.t = 0; } }
  },
};
// running: sprints in lanes, relays round the track, jogging laps, sack races
SPORT_MD.run = {
  init(S) {
    const G = S.G, n = S.P.length, f = S.sp.f; S.st = { f };
    S.P.forEach((p, i) => { p.lane = (i - (n - 1) / 2) * (G.ln || 2.2);   // a lane each: 1.22 m on a track of real size (G.ln, REAL_GW)
      p.home = f === 'loop' || f === 'relay' ? this.loop(G, i / n * 2 + .02, p.lane * .3) : [-G.hl + 3, p.lane]; p.a = p.home[0]; p.b = p.home[1]; p.ph = S.R(); });
    if (f === 'sack') S.P.forEach(p => { p.home = [-G.hl * .7, p.lane]; p.a = p.home[0]; p.b = p.home[1]; });
  },
  // a point on the oval round the ground at u (0…4: one lap), lane offset k
  loop(G, u, k) {
    const hl = (G.lp ? G.lp[0] : G.hl - 2) + k, hw = (G.lp ? G.lp[1] : G.hw - 2) + k, P = 2 * (hl + hw); let d = ((u % 4) + 4) % 4 / 4 * 2 * P;
    if (d < 2 * hl) return [-hl + d, -hw]; d -= 2 * hl; if (d < 2 * hw) return [hl, -hw + d]; d -= 2 * hw; if (d < 2 * hl) return [hl - d, hw]; d -= 2 * hl; return [-hl, hw - d];
  },
  step(S, dt) {
    const G = S.G, f = S.st.f, n = S.P.length;
    if (f === 'loop') { S.P.forEach((p, i) => { const v = p.sp * .55 * (.8 + p.sk * .3), L = 4 * (G.hl + G.hw), q = this.loop(G, i / n * 2 + S.t * v / L * 4 / 2, p.lane * .3); Sport.to(p, q[0], q[1], p.sp); }); return; }
    if (f === 'relay') {   // two teams; the runner with the baton runs a quarter lap to the next one
      const leg = 6.5, k = Math.floor(S.t / leg), u = (S.t % leg) / leg;
      S.P.forEach((p, i) => { const tm = i & 1, j = i >> 1, m = Math.ceil((n - tm) / 2), run = k % m === j, st = this.loop(G, j, tm * 2.2 - 1.1), nx = this.loop(G, j + 1, tm * 2.2 - 1.1); if (run) { const q = this.loop(G, j + u * .98, tm * 2.2 - 1.1); Sport.to(p, q[0], q[1], p.sp * 1.1); } else Sport.to(p, st[0], st[1], p.sp * .5); void nx; });
      return;
    }
    // a sprint or a sack race: ready, go, the line, back at a walk
    const per = f === 'sack' ? 16 : 13, u = S.t % per, len = f === 'sack' ? G.hl * 1.4 : G.hl * 2 - 6;
    S.P.forEach(p => {
      const a0 = f === 'sack' ? -G.hl * .7 : -G.hl + 3; p.y = 0; p.q = f === 'sack' ? 9 : 0;
      if (u < 1.6) { Sport.to(p, a0, p.lane, 3); p.q = f === 'sack' ? 9 : 3; p.face = 0; }
      else { p.face = null; const sp = (f === 'sack' ? 6.5 : p.sp * 1.05) * (.82 + p.sk * .25), d = Math.min(len, (u - 1.6) * sp); if (d < len) { Sport.to(p, a0 + d, p.lane, sp * 1.2); if (f === 'sack') p.y = Math.abs(Math.sin((u - 1.6) * 6.5 + p.i)) * 1.2; } else Sport.to(p, a0, p.lane, 5); }
    });
  },
};
// tag: one is "it" and runs after the nearest; a touch passes "it" on (the one caught counts to three, the others run off)
SPORT_MD.tag = {
  init(S) { const G = S.G; S.P.forEach((p, i) => { p.home = [(S.R() - .5) * G.hl * 1.4, (S.R() - .5) * G.hw * 1.4]; p.a = p.home[0]; p.b = p.home[1]; p.wt = [p.a, p.b]; p.wtT = 0; }); S.st = { it: 0, cool: 1.5 }; },
  step(S, dt) {
    const G = S.G, st = S.st, it = S.P[st.it]; st.cool -= dt;
    for (const p of S.P) {
      if (!p.ai) continue;
      if (p === it) { if (st.cool > 0) { Sport.to(p, p.a, p.b, 0); p.q = 3; continue; } p.q = 0; let t = null, td = 1e9; for (const q of S.P) if (q !== p) { const d = Math.hypot(q.a - p.a, q.b - p.b); if (d < td) { td = d; t = q; } } if (t) { Sport.to(p, t.a + t.va * .3, t.b + t.vb * .3, p.sp * 1.05); if (td < 1.6) { st.it = t.i; st.cool = 1.6; p.va *= -.5; p.vb *= -.5; } } continue; }
      p.q = 0; const da = p.a - it.a, db = p.b - it.b, d = Math.hypot(da, db);
      if (d < 12 && st.cool < 1.2) { let ta = p.a + da / d * 8, tb = p.b + db / d * 8; if (Math.abs(ta) > G.hl - 1) ta = p.a + (Math.sign(-ta) * 4); if (Math.abs(tb) > G.hw - 1) tb = p.b + Math.sign(-tb) * 4; Sport.to(p, ta, tb, p.sp * .95); }
      else { p.wtT -= dt; if (p.wtT <= 0) { p.wtT = 2 + S.R() * 3; p.wt = [(S.R() - .5) * G.hl * 1.6, (S.R() - .5) * G.hw * 1.6]; } Sport.to(p, p.wt[0], p.wt[1], p.sp * .35); }
    }
  },
};
// dodgeball: two throwers at the ends, the others dodge in the middle; a dodger who is hit hops up
SPORT_MD.dodge = {
  init(S) { const G = S.G; S.P.forEach((p, i) => { if (i < 2) { p.role = 'thr'; p.home = [(i ? 1 : -1) * G.hl * .85, 0]; } else { p.home = [(S.R() - .5) * G.hl * .7, (S.R() - .5) * G.hw * 1.4]; } p.a = p.home[0]; p.b = p.home[1]; }); S.st = { wait: 1 }; if (S.b) S.b.own = 0; S.hy = 4.6; },
  step(S, dt) {
    const G = S.G, b = S.b, st = S.st, R = S.R, T0 = S.P[0], T1 = S.P[1];
    for (const p of S.P) {
      if (!p.ai || p.role === 'thr') continue; p.q = 0;
      const dA = b.a - p.a, dB = b.b - p.b, d = Math.hypot(dA, dB), cl = (b.va * dA + b.vb * dB) < 0 && b.own < 0;
      if (d < 9 && cl) Sport.to(p, p.a, p.b + (dB > 0 ? -5 : 5), p.sp); else { const w = Sport.wob(p, S.t, 3); Sport.to(p, clamp(p.home[0] + w[0], -G.hl * .45, G.hl * .45), clamp(p.home[1] + w[1], -G.hw, G.hw), p.sp * .35); }
      if (d < 1.2 && b.own < 0 && b.y < 7 && Math.hypot(b.va, b.vb) > 8) { p.y = 1; p.q = 8; b.va *= -.3; b.vb *= -.3; }
      else Drop.to(p, 0, dt);   // (the one who jumped at the ball comes down as everybody does: 71_drop.js)
    }
    for (const t of [T0, T1]) {
      if (!t.ai) continue; const L = Sport.land(S), goes = b.own < 0 && Math.sign(L.a) === Math.sign(t.home[0]);
      if (b.own === t.i) { Sport.to(t, t.home[0], t.home[1], t.sp * .4); st.wait -= dt; if (st.wait <= 0) { const run = S.P.filter(q => q.role !== 'thr'), q = run[Math.floor(R() * run.length)] || (t === T0 ? T1 : T0); b.own = -1; b.a = t.a + Math.sign(-t.home[0]) * .8; b.y = 4.4; Sport.hit(S, t, q.a + q.va * .4, q.b + q.vb * .4, 2.5, 1.2); st.wait = 1 + R() * .8; } }
      else if (goes || (b.rt > .4 && Math.sign(b.a) === Math.sign(t.home[0]))) { Sport.to(t, clamp(L.a, -G.hl, G.hl), L.b, t.sp * .7); if (Sport.near(S, t, 2.2)) { b.own = t.i; st.wait = .7; t.q = 5; } }
      else Sport.to(t, t.home[0], t.home[1], t.sp * .4);
    }
    if (b.rt > 1.4 && Math.abs(b.a) < G.hl * .5) { let fp = null, fd = 1e9; for (const p of S.P) if (p.ai) { const d = Math.hypot(p.a - b.a, p.b - b.b); if (d < fd) { fd = d; fp = p; } } if (fp) { Sport.to(fp, b.a, b.b, fp.sp * .5); if (fd < 1.6) { b.own = fp.i; const t = Math.abs(fp.a - T0.a) < Math.abs(fp.a - T1.a) ? T0 : T1; b.own = -1; Sport.hit(S, fp, t.a, t.b, 4, 2); } } }
  },
};
// tug of war: two teams in lines along a rope, the knot moves to the side that pulls harder
SPORT_MD.tug = {
  // the teams fit the ground: 2 cells between pullers and a pull of 4 cells to a side where there is room, closer and shorter on a short lawn
  // (the last puller at the far point of the pull stays half a cell inside the margin of the ground: sport.test "nobody leaves the ground")
  init(S) { const n = S.P.length, m = Math.ceil(n / 2), room = Math.max(1, S.G.hl + (S.md.out || 4) - .5 - 2.5), sp = Math.min(2, room * .6 / Math.max(1, m - 1)), A = Math.max(0, Math.min(4, room - (m - 1) * sp));
    S.P.forEach((p, i) => { p.tm = i & 1; p.j = i >> 1; p.home = [(p.tm ? 1 : -1) * (2.5 + p.j * sp), (p.j % 2 ? .4 : -.4)]; p.a = p.home[0]; p.b = p.home[1]; p.fix = 1; }); S.st = { w: S.R() < .5 ? -1 : 1, per: 22, sp, A }; },
  x(S, t) { const st = S.st, A = st.A == null ? 4 : st.A, u = (t % st.per) / st.per, k = Math.floor(t / st.per), w = hash2(k, S.se.seed & 0xffff, 29) < .5 ? -1 : 1; return u < .1 ? 0 : u < .8 ? Math.sin(u * 23 + k) * .6 * A / 4 + w * A * sstep(.1, .8, u) : w * A * (1 - sstep(.8, 1, u)); },
  step(S, dt) { const x = this.x(S, S.t), u = (S.t % S.st.per) / S.st.per; for (const p of S.P) { p.a = p.home[0] + x; p.b = p.home[1]; p.va = p.vb = 0; p.f = p.tm ? Math.PI : 0; p.face = p.f; p.q = u > .8 && Math.sign(x) === (p.tm ? 1 : -1) ? 8 : 4; p.y = p.q === 8 ? Math.abs(Math.sin(S.t * 8 + p.i)) : 0; } },
  rope(S, t, line) { const x = this.x(S, t), L = 2.5 + Math.ceil(S.P.length / 2) * (S.st.sp || 2) + 1; line(-L + x, 0, 3.6, L + x, 0, 3.6); line(-L + x, .12, 3.5, L + x, .12, 3.5); },
};
// the long rope: two turn it, the others jump in the middle
SPORT_MD.rope = {
  init(S) { S.P.forEach((p, i) => { if (i < 2) { p.home = [(i ? 1 : -1) * 4.5, 0]; p.f = i ? Math.PI : 0; } else p.home = [0, (i - 2 - (S.P.length - 3) / 2) * 1.8]; p.a = p.home[0]; p.b = p.home[1]; p.fix = 1; }); },
  step(S, dt) { const w = TAU / .95; S.P.forEach((p, i) => { p.va = p.vb = 0; if (i < 2) { p.face = p.f = i ? Math.PI : 0; p.q = 5; } else { p.face = p.f = Math.PI / 2; p.y = Math.max(0, Math.sin(S.t * w + Math.PI / 2)) * 1.5; p.q = 0; } }); },
  rope(S, t, line) { const w = TAU / .95, ph = t * w; let pa = -4, pb = 0, py = 4.6; for (let k = 1; k <= 10; k++) { const u = k / 10, a = -4 + 8 * u, s = Math.sin(u * Math.PI) * 4, b = Math.sin(ph) * s * .6, y = 4.6 - Math.cos(ph) * s; line(pa, pb, py, a, b, Math.max(.1, y)); pa = a; pb = b; py = Math.max(.1, y); } },
};
// hopscotch: in turn, hop along the squares and back
SPORT_MD.hop = {
  init(S) { const G = S.G, a0 = -Math.min(G.hl, 9) + 1; S.st = { a0, L: Math.min(G.hl * 2 - 2, 14), per: 7 }; S.P.forEach((p, i) => { p.home = [a0 - 1.5, -2.5 - i * 1.5]; p.a = p.home[0]; p.b = p.home[1]; }); },
  step(S, dt) {
    const st = S.st, n = S.P.length, k = Math.floor(S.t / st.per) % n, u = (S.t % st.per) / st.per;
    S.P.forEach((p, i) => {
      if (i !== k) { p.y = 0; Sport.to(p, p.home[0], p.home[1], 3); return; }
      const v = u < .5 ? u * 2 : 2 - u * 2, a = st.a0 + v * st.L, hopN = 10, ph = (u < .5 ? u * 2 : (u - .5) * 2) * hopN; p.fix = 1; p.a = a; p.b = 0; p.va = (u < .5 ? 1 : -1) * st.L * 2 / st.per; p.vb = 0; p.y = Math.abs(Math.sin(ph * Math.PI)) * 1.2; p.f = u < .5 ? 0 : Math.PI; p.face = p.f;
    });
    S.P.forEach((p, i) => { if (i !== k) p.fix = 0; });
  },
};
// the bars: pull-ups on the high bar, dips on the parallel bars, in turn
SPORT_MD.bars = {
  init(S) { const G = S.G, n = S.P.length; S.st = { per: 9 }; S.P.forEach((p, i) => { p.home = [-3 - i * 1.6, 2.5]; p.a = p.home[0]; p.b = p.home[1]; }); },
  step(S, dt) {
    const G = S.G, st = S.st, n = S.P.length, k = Math.floor(S.t / st.per) % n, u = (S.t % st.per) / st.per, pull = S.sp.f === 'pull', at = pull ? (G.bar || [0, 0]) : (G.dip || [2, 0]);
    S.P.forEach((p, i) => {
      if (i !== k || u < .1 || u > .9 || (!p.fix && Math.hypot(p.a - at[0], p.b - at[1]) > .5)) { p.fix = 0; p.y = 0; p.q = 0; p.face = null; Sport.to(p, i === k ? at[0] : p.home[0], i === k ? at[1] : p.home[1], 4); return; }
      p.fix = 1; p.a = at[0]; p.b = at[1]; p.va = p.vb = 0; p.face = p.f = Math.PI / 2;
      const c = (1 - Math.cos((S.t % 1.5) / 1.5 * TAU)) / 2; if (pull) { p.q = 2; p.y = 1.6 + c * 2.2; } else { p.q = 2; p.y = 1.2 + c * 1.1; }
    });
  },
};
// the playground: swings, the slide, the seesaw (G.eq: where each thing stands, in local coordinates)
SPORT_MD.swing = {
  need: 'sw',
  init(S) { const q = (S.G.eq || {}).sw || [[-2, 0], [2, 0]]; S.P.forEach((p, i) => { const s = q[i % q.length]; p.home = [s[0], s[1]]; p.a = s[0]; p.b = s[1]; p.fix = 1; p.sa = .5 + S.R() * .35; p.ph = S.R() * TAU; }); },
  th(p, t) { return p.sa * Math.sin(t * TAU / 2.6 + p.ph) * Math.min(1, t / 3); },
  step(S, dt) { S.P.forEach(p => { const th = this.th(p, S.t), L = 8.5; p.a = p.home[0]; p.b = p.home[1] + Math.sin(th) * L; p.y = (1 - Math.cos(th)) * L + .2; p.q = 1; p.face = p.f = Math.PI / 2; p.va = p.vb = 0; }); },
  props(S, t, A, out, y) { const G = S.G; S.P.forEach((p, i) => { const c = A[i]; if (!c) return; const th = this.th(p, t), L = 8.5, w0 = Sport.w(G, p.home[0], p.home[1]), w1 = Sport.w(G, p.home[0], p.home[1] + Math.sin(th) * L); for (const s of [-1, 1]) { const ox = s * .9 * G.ux, oz = s * .9 * G.uz; Mind.strings.push([w0[0] + ox, y + 10.9, w0[1] + oz, w1[0] + ox, y + 2.4 + (1 - Math.cos(th)) * L, w1[1] + oz]); } }); },
};
SPORT_MD.slide = {
  need: 'sl',
  init(S) { const e = (S.G.eq || {}).sl || { a: [0, 2], top: [0, 0], end: [0, -8] }; S.st = e; S.P.forEach((p, i) => { p.ph = i / S.P.length; p.home = [e.a[0] + 1.5, e.a[1] + 1.5]; p.a = p.home[0]; p.b = p.home[1]; }); },
  step(S, dt) {
    const e = S.st, per = 7;
    S.P.forEach(p => {
      const u = ((S.t / per + p.ph) % 1 + 1) % 1; p.fix = 1; p.va = p.vb = 0;
      let a, b, y = 0, q = 0;
      if (u < .2) { const v = u / .2; a = e.end[0] + (e.a[0] - e.end[0]) * v + 2 * Math.sin(v * Math.PI); b = e.end[1] + (e.a[1] - e.end[1]) * v; p.f = Math.atan2(e.a[1] - e.end[1], e.a[0] - e.end[0]); }
      else if (u < .45) { const v = (u - .2) / .25; a = e.a[0] + (e.top[0] - e.a[0]) * v; b = e.a[1] + (e.top[1] - e.a[1]) * v; y = v * 6; p.f = Math.atan2(e.top[1] - e.a[1], e.top[0] - e.a[0]); }
      else if (u < .6) { a = e.top[0]; b = e.top[1]; y = 6; q = 1; p.f = Math.atan2(e.end[1] - e.top[1], e.end[0] - e.top[0]); }
      else if (u < .75) { const v = sstep(0, 1, (u - .6) / .15); a = e.top[0] + (e.end[0] - e.top[0]) * v; b = e.top[1] + (e.end[1] - e.top[1]) * v; y = 6 * (1 - v); q = 1; }
      else { a = e.end[0]; b = e.end[1]; q = 0; }
      p.a = a; p.b = b; p.y = y; p.q = q; p.face = p.f;
    });
  },
};
SPORT_MD.seesaw = {
  need: 'ss',
  init(S) { const e = (S.G.eq || {}).ss || [0, 0]; S.st = { c: e }; S.P.forEach((p, i) => { p.home = [e[0] + (i ? 5.5 : -5.5), e[1]]; p.a = p.home[0]; p.b = p.home[1]; p.fix = 1; }); },
  th(t) { return .22 * Math.sin(t * TAU / 1.9); },
  step(S, dt) { const th = this.th(S.t); S.P.forEach((p, i) => { const s = i ? 1 : -1; p.a = p.home[0]; p.b = p.home[1]; p.y = 1.2 + s * Math.sin(th) * 5.5; p.q = 10; p.face = p.f = i ? Math.PI : 0; p.va = p.vb = 0; }); },
  // the plank on the steel pivot of the yard: its +z end (slot 1, at +a) goes up as the tilt goes negative (Town.mat)
  props(S, t, A, out, y) { const it = Town.it('prop_plank'); if (!it) return; const G = S.G, e = S.st.c, w = Sport.w(G, e[0], e[1]), o = S.pl || (S.pl = Town.make(it, defSlots(it), 0, 0, 0, 0)); o.x = w[0]; o.z = w[1]; o.y = y + 2; o.yaw = Sport.yaw(G, 0); o.tilt = -this.th(t); out.push(o); },
};

// ---------- the new grounds of 79_bldg.js (rows with gw: worlds before SPORT_GW keep their towns as they were) ----------
if (typeof BLDG !== 'undefined') {
  // placed right after the football pitch (before the big lots, so a town has room for them); the dice of older worlds do not change, they skip these rows
  const rows = Object.entries(BLDG); for (const [k] of rows) delete BLDG[k];
  for (const [k, v] of rows) { BLDG[k] = v; if (k === 'pitch') Object.assign(BLDG, {
    yard: { n: [.6, 1.6, 3], z: ['res'], t: [.15, .95], w: [72, 80], d: [52, 58], sb: 2, g: 2, vill: 1, gw: SPORT_GW },
    sand: { n: [0, .35, .8], z: ['fun', 'res'], t: [.2, .95], w: [46, 52], d: [32, 36], sb: 2, g: 2, gw: SPORT_GW },
  }); }
  Object.assign(Bldg.MK, {
    // the yard of a block: a boarded box with small goals, a pad of asphalt with hopscotch, a ping-pong table, the bars, a playground
    yard(H, F, C, R) {
      const L = F.len, D = F.dep, P = H.P, flo = R() < .5 ? C.hard : C.turf, brd = R.pick([C.green, C.blue, C.yellow, C.red]);
      F.paint(1, -1, L - 2, -(D - 2), SM.PARK); Bldg.fence(F, 0, 3, C.dark, 4);
      // the box: boards round a small pitch, a gap in the middle of the long side to go in
      const u0 = 3, u1 = Math.min(48, L - 25), o0 = -3, o1 = -30, mo = (o0 + o1) >> 1, um = (u0 + u1) >> 1;
      F.bx(u0 + 1, o0 - 1, -1, u1 - 1, o1 + 1, -1, flo); F.paint(u0, o0, u1, o1, SM.PLAZA);
      for (const o of [o0, o1]) { F.bx(u0, o, 0, um - 2, o, 2, brd); F.bx(um + 2, o, 0, u1, o, 2, brd); if (o === o1) F.bx(um - 1, o, 0, um + 1, o, 2, brd); }
      for (const u of [u0, u1]) F.bx(u, o0, 0, u, o1, 2, brd);
      Bldg.MK.lines(F, C, u0 + 1, o0 - 1, u1 - 1, o1 + 1); F.bx(um, o0 - 1, -1, um, o1 + 1, -1, C.line);
      const bw = Bldg.real(H.L) ? 5 : 4, bh = Bldg.real(H.L) ? 6 : 4;   // the goals of the box: since REAL_GW those of street hockey, 1.83 × 1.22 m (before: 1.4 × 0.8 m)
      for (const [u, s] of [[u0 + 1, 1], [u1 - 1, -1]]) { F.bx(u, mo - bw, 0, u, mo - bw, bh, C.white); F.bx(u, mo + bw, 0, u, mo + bw, bh, C.white); F.bx(u, mo - bw, bh, u, mo + bw, bh, C.white); F.bx(u - s, mo - bw, 0, u - s, mo + bw, bh - 1, C.line); }
      Sport.reg(P, 'box', F, u0 + 1, o0 - 1, u1 - 1, o1 + 1, { gw: bw, gh: bh, wall: 1 });
      // the pad of asphalt: hopscotch in chalk
      const v0 = u1 + 3, v1 = L - 4;
      if (v1 - v0 >= 14) {
        F.bx(v0, -3, -1, v1, -15, -1, C.hard); F.paint(v0, -3, v1, -15, SM.PLAZA);
        const hm = -9; for (let k = 0; k < 8; k++) { const u = v0 + 2 + k * 2, two = k === 3 || k === 6; for (const ob of two ? [-2, 1] : [0]) { F.bx(u, hm + ob - 1, -1, u + 1, hm + ob - 1, -1, C.white); F.bx(u, hm + ob + 1, -1, u + 1, hm + ob + 1, -1, C.white); F.bx(u, hm + ob - 1, -1, u, hm + ob + 1, -1, C.pink); } }
        Sport.reg(P, 'hop', F, v0, -3, v1, -15);
        // the ping-pong table: 14 × 8 cells, its top 0.8 m up, a net across
        const pu = (v0 + v1) >> 1, po = -23;
        F.bx(pu - 7, po - 4, 3, pu + 6, po + 3, 3, C.court); F.bx(pu - 7, po - 4, 3, pu + 6, po - 4, 3, C.white); F.bx(pu - 7, po + 3, 3, pu + 6, po + 3, 3, C.white); F.bx(pu, po - 4, 4, pu, po + 3, 4, C.white);
        for (const [du, dv] of [[-6, -3], [5, -3], [-6, 2], [5, 2]]) F.bx(pu + du, po + dv, 0, pu + du, po + dv, 2, C.steel);
        F.bx(v0, -18, -1, v1, -28, -1, C.hard); F.paint(v0, -18, v1, -28, SM.PLAZA);
        const g = Sport.reg(P, 'ping', F, pu - 11, po - 5, pu + 10, po + 4); g.table = [7, 4, 4];
        // the bars: a pull-up bar 2 m up, parallel bars beside it
        const bo = -34; F.bx(v0 + 2, bo, 0, v0 + 2, bo, 11, C.steel); F.bx(v0 + 9, bo, 0, v0 + 9, bo, 11, C.steel); F.bx(v0 + 2, bo, 11, v0 + 9, bo, 11, C.steel);
        for (const dv of [-1, 2]) { F.bx(v0 + 13, bo + dv, 6, v0 + 20, bo + dv, 6, C.steel); F.bx(v0 + 13, bo + dv, 0, v0 + 13, bo + dv, 5, C.steel); F.bx(v0 + 20, bo + dv, 0, v0 + 20, bo + dv, 5, C.steel); }
        const gb = Sport.reg(P, 'bars', F, v0, bo + 4, v0 + 22, bo - 5); const pb = Sport.pt(F, v0 + 5.5, bo), pd = Sport.pt(F, v0 + 16.5, bo + .5); gb.bar = Sport.l(gb, pb[0], pb[1]); gb.dip = Sport.l(gb, pd[0], pd[1]);
      }
      // the playground behind the box: a sandbox, swings, a slide, a seesaw
      const q0 = -33, q1 = -(D - 4);
      if (q1 <= q0 - 12 && L - 25 >= 30) {
        F.bx(4, q0 - 1, 0, 11, q0 - 1, 0, C.wood); F.bx(4, q0 - 8, 0, 11, q0 - 8, 0, C.wood); F.bx(4, q0 - 1, 0, 4, q0 - 8, 0, C.wood); F.bx(11, q0 - 1, 0, 11, q0 - 8, 0, C.wood); F.bx(5, q0 - 2, -1, 10, q0 - 7, -1, C.sand);
        // what fits the width of the yard: the swings always, the slide and the seesaw where there is room (a game needs its thing: SPORT_MD[m].need)
        const pu1 = Math.min(48, L - 25), so = q0 - 6; for (const u of [14, 27]) { F.bx(u, so - 3, 0, u, so - 3, 11, C.red); F.bx(u, so + 3, 0, u, so + 3, 11, C.red); F.bx(u, so - 3, 11, u, so + 3, 11, C.red); } F.bx(14, so, 11, 27, so, 11, C.steel);
        const sl = pu1 >= 37 ? 32 : 0; if (sl) { F.bx(sl, q0 - 1, 0, sl + 2, q0 - 1, 6, C.yellow); for (let y = 1; y <= 5; y += 2) F.bx(sl, q0 - 2, y, sl + 2, q0 - 2, y, C.steel); F.bx(sl, q0 - 2, 6, sl + 2, q0 - 3, 6, C.wood);
          for (let k = 0; k < 8; k++) F.bx(sl, q0 - 4 - k, Math.max(0, 5 - Math.round(k * 5 / 7)), sl + 2, q0 - 4 - k, Math.max(0, 5 - Math.round(k * 5 / 7)), C.yellow); }
        const [sm, smo] = pu1 >= 48 ? [41, q0 - 7] : q1 <= q0 - 15 ? [9, q0 - 13] : [0, 0]; if (sm) F.bx(sm, smo, 0, sm, smo, 1, C.steel);
        const gp = Sport.reg(P, 'play', F, 3, q0, pu1, q1);
        const lp = (u, o) => { const q = Sport.pt(F, u, o); return Sport.l(gp, q[0], q[1]); };
        gp.eq = { sw: [lp(18, so), lp(23, so)] }; if (sl) gp.eq.sl = { a: lp(sl + 1, q0 + .5), top: lp(sl + 1, q0 - 2.5), end: lp(sl + 1, q0 - 13) }; if (sm) gp.eq.ss = lp(sm, smo);
        // the swings and the seesaw turn the way the frame does: their axes in local terms
        const sa = lp(18, so - 1), sb = lp(18, so); gp.eq.swAx = Math.atan2(sa[1] - sb[1], sa[0] - sb[0]);
      }
      F.label('yard');
    },
    // a beach volleyball court: sand, a rope line round it, a net across the middle (1.8 m up before REAL_GW, 2.43 m since)
    sand(H, F, C, R) {
      const L = F.len, D = F.dep, rl = Bldg.real(H.L), P = H.P, cu = rl ? SPR.vcourt[0] >> 1 : 0, cv = rl ? SPR.vcourt[1] >> 1 : 0;   // a FIVB court of 16 × 8 m since REAL_GW
      const u0 = rl ? F.mid - cu : 4, u1 = rl ? F.mid + cu - 1 : L - 5, o0 = rl ? -(D >> 1) + cv : -4, o1 = rl ? -(D >> 1) - cv + 1 : -(D - 5), nh = rl ? SPR.vnet : 9;
      F.paint(1, -1, L - 2, -(D - 2), SM.PARK); F.bx(1, -1, -1, L - 2, -(D - 2), -1, C.sand);
      F.bx(u0, o0, -1, u1, o0, -1, C.blue); F.bx(u0, o1, -1, u1, o1, -1, C.blue); F.bx(u0, o0, -1, u0, o1, -1, C.blue); F.bx(u1, o0, -1, u1, o1, -1, C.blue);
      F.bx(F.mid, o0 + 1, 0, F.mid, o0 + 1, nh, C.steel); F.bx(F.mid, o1 - 1, 0, F.mid, o1 - 1, nh, C.steel); F.bx(F.mid, o0, nh, F.mid, o1, nh, C.white); F.bx(F.mid, o0, nh - 2, F.mid, o1, nh - 1, C.line);
      Sport.reg(P, 'sand', F, u0, o0, u1, o1, { net: nh + .4 });
      F.label('sand');
    },
  });
  // the old open-air grounds join in: the football pitch, the courts
  const pi0 = Bldg.MK.pitch, co0 = Bldg.MK.courts;
  Bldg.MK.pitch = function (H, F, C, R) { pi0.call(this, H, F, C, R); if (Sport.on(H.L)) Sport.reg(H.P, 'pitch', F, 4, -4, F.len - 5, -(F.dep - 5), F.pg || { gw: 6, gh: 7 }); };
  Bldg.MK.courts = function (H, F, C, R) { const P = H.P; co0.call(this, H, F, C, R); if (!Sport.on(H.L)) return; const lab = F.pl && F.pl.k; const c = F.cr, rl = Bldg.real(H.L);   // a court of real size: the game is played on its lines, the rim 3.05 m up, the net 0.914 m
    if (c) Sport.reg(P, lab === 'tennis' ? 'tennis' : 'basket', F, c[0] + (lab === 'tennis' ? 0 : -2), c[1], c[2] + (lab === 'tennis' ? 0 : 2), c[3], lab === 'tennis' ? { net: SPR.tnet + .6 } : { rim: SPR.rim + .25 });
    else Sport.reg(P, lab === 'tennis' ? 'tennis' : 'basket', F, 5, -5, F.len - 6, -(F.dep - 6), lab === 'tennis' ? { net: rl ? SPR.tnet + .6 : 3.2 } : rl ? { rim: SPR.rim + .25 } : {}); };
  Object.assign(BLDG_LBL, { yard: ['🛝', tr('Двор', 'Yard')], sand: ['🏐', tr('Пляжный волейбол', 'Beach volleyball')] });
}
// the label on the screen names a meadow where games are played
if (typeof Settle !== 'undefined') { const f0 = Settle.label; Settle.label = function (T, x, z) {
  const s = this.at(T, x, z), P = s && s.plan; if (P && P.spg) for (const G of P.spg) { const q = Sport.l(G, x, z); if (Math.abs(q[0]) < G.hl && Math.abs(q[1]) < G.hw) return SPORT_G[G.k][0] + ' ' + SPORT_G[G.k][1]; }
  return f0.call(this, T, x, z);
}; }
