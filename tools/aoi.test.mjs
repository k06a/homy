// Test for Area of Interest (AoI) spatial filtering across multiplayer transient broadcasts in 81_net.js
import assert from "node:assert";
import fs from "node:fs";
import vm from "node:vm";
import { VM_FAST } from './vmfast.mjs';

const netSrc = fs.readFileSync("src/game/81_net.js", "utf8") + "\n" + fs.readFileSync("src/game/81_net_sync.js", "utf8");   // (Net is made in two files: the second holds the sync, the blasts among it)

function makeHostEnv() {
  const sent = new Map(); // pid -> []
  const grassLog = [];
  const hornLog = [];
  const boomList = [];
  const ctx = vm.createContext({
    console,
    Math,
    Number,
    String,
    Object,
    Array,
    Map,
    Set,
    WeakMap,
    Uint8Array,
    Float32Array,
    DataView,
    JSON,
    Infinity,
    Date,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    addEventListener: () => {},
    IN_WORKER: true,
    now: () => 1000,
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    _ang: a => a,
    fmtBytes: n => String(n),
    esc: s => String(s),
    tr: (_ru, en) => en,
    loc: s => s,
    toast: () => {},
    store: { get: (_k, d) => d, set: () => {}, del: () => {} },
    NET_ZOO: ["🦊", "🐻", "🐼"],
    NET_ABC: "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ",
    NET_COL: ["#fff"],
    RADIO_ST: [1, 2, 3],
    TOWN_MODES: ["lane", "route", "park", "back"],
    BUILD: { n: 1 },
    LIFE: ["pet", "wild", "people"],
    TILL_TOOL: {},
    Game: { state: "walk" },
    Save: { id: "s1", name: "World", touch() {} },
    Walk: { w: { insts: [] }, p: { x: 0, y: 64, z: 0, yaw: 0 }, dayT: 0, tk: 1, ride: null },
    Life: { h: 9, T: 1.5, fams: new Map() },
    Aqua: { t: 0 },
    Wx: { mode: 0, take() {} },
    Fauna: { w: null, list: [], on: () => true, sync() {} },
    Leash: { c: null, netFl: () => 0 },
    Radio: { skew: 0, stamp: () => 42, mine: () => -1 },
    Horn: { net: (id, on, k) => hornLog.push([id, on, k]) },
    Boom: { list: boomList, add: (x, y, z, n, t) => boomList.push([x, y, z, n, t]) },
    Mind: { netIn: e => (Array.isArray(e) && e.length >= 6 ? e.slice(0, 6) : null) },
    Art: { netIn: e => e },
    Pen: { netIn: o => o, netOut() {} },
    Herd: { netIn() {}, netOut() {} },
    Law: { netIn() {}, netRows: () => [] },
    Grass: { netIn: (T, c) => grassLog.push([T, c]) },
    Town: { cars: [], ready: () => true, w: {}, pend: false, rtOf: () => 0, place() {}, placeRoute() {}, revive() {} },
    Dent: { row: () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], set() {}, setU() {} },
    Flood: { nk: () => 0, remote: (_p, _k, fn) => fn(), fu() {} },
    Voice: { msg: async () => {} },
    Lock: { rx() {}, pack: () => ({ n: 0, a: [] }), ans: o => o, sync() {} },
    Me: { look: () => ({}), fix: q => q },
    Pal: { met() {}, close() {} },
    Sfx: { play() {} },
  });
  ctx.self = ctx;
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(VM_FAST + netSrc + "\nglobalThis.__Net = Net;", ctx);
  const Net = ctx.__Net;
  Net.role = "host";
  Net.tx = (P, o) => {
    if (!sent.has(P.pid)) sent.set(P.pid, []);
    sent.get(P.pid).push(o);
  };
  Net.ui = () => {};
  ctx.Fauna.w = ctx.Walk.w;
  return { Net, ctx, sent, grassLog, hornLog, boomList };
}

const { Net, ctx, sent, grassLog, hornLog } = makeHostEnv();

// Setup 3 guests:
// - pid=1 (Sender, at [5, 64, 5])
// - pid=2 (Near observer, at [80, 64, 60], ~100 cells from origin)
// - pid=3 (Far observer, at [1800, 64, 1800], ~2545 cells from origin)
const pSender = { k: "g1", pid: 1, uid: "u1", ready: true, open: true, ro: false, q: [] };
const pNear = { k: "g2", pid: 2, uid: "u2", ready: true, open: true, ro: false, q: [] };
const pFar = { k: "g3", pid: 3, uid: "u3", ready: true, open: true, ro: false, q: [] };
Net.peers.set("g1", pSender);
Net.peers.set("g2", pNear);
Net.peers.set("g3", pFar);
Net.players.set(1, { id: 1, u: "u1", to: [1, 5, 64, 5, 0] });
Net.players.set(2, { id: 2, u: "u2", to: [2, 80, 64, 60, 0] });
Net.players.set(3, { id: 3, u: "u3", to: [3, 1800, 64, 1800, 0] });

const clearSent = () => sent.clear();

// 1. Dynamite / local explosion ('dy'): both host-originated and guest-forwarded
clearSent();
Net.boom({ x: 10, y: 64, z: 10, n: 3, t: 2.5 });
assert.equal(sent.get(1)?.length, 1, "Sender near host explosion received dy");
assert.equal(sent.get(2)?.length, 1, "Near peer received dy");
assert.equal(sent.get(3), undefined, "Far peer spared host dy");

clearSent();
await Net.hostMsg(pSender, { t: "dy", p: [12, 64, 12, 2, 3.0] });
assert.equal(sent.get(1), undefined, "Sender does not echo its own dy");
assert.equal(sent.get(2)?.length, 1, "Near peer received guest dy");
assert.equal(sent.get(3), undefined, "Far peer spared guest dy");

// 2. Vehicle horn ('hn'): both host-originated and guest-forwarded
clearSent();
Net.horn(true);
assert.equal(sent.get(1)?.length, 1, "Peer at 7 cells heard host horn");
assert.equal(sent.get(2)?.length, 1, "Peer at 100 cells heard host horn");
assert.equal(sent.get(3), undefined, "Far peer at 2545 cells spared host horn");

clearSent();
await Net.hostMsg(pSender, { t: "hn", o: 1, k: 77 });
assert.equal(hornLog.length, 1, "Host played guest horn locally");
assert.equal(sent.get(2)?.length, 1, "Near peer received guest horn");
assert.equal(sent.get(3), undefined, "Far peer spared guest horn");

// 3. Mind local townsfolk reaction ('md': horn/rush/say)
clearSent();
Net.mind(["h", 1.5, 20, 25, 0.5, 0]);
assert.equal(sent.get(1)?.length, 1, "Near peer 1 received host md");
assert.equal(sent.get(2)?.length, 1, "Near peer 2 received host md");
assert.equal(sent.get(3), undefined, "Far peer spared host md");

clearSent();
await Net.hostMsg(pSender, { t: "md", e: ["r", 1.6, 15, 18, 1.2, 14] });
assert.equal(sent.get(2)?.length, 1, "Near peer received guest md");
assert.equal(sent.get(3), undefined, "Far peer spared guest md");

// 4. Grass / snow transient tyre tracks ('gt'): host saves all, forwards only within AoI
clearSent();
Net.grass(2.25, [14, 64, 16, 3, 15, 64, 17, 3]);
assert.equal(sent.get(2)?.length, 1, "Near peer received host grass tracks");
assert.equal(sent.get(3), undefined, "Far peer spared host grass tracks");

clearSent();
await Net.hostMsg(pSender, { t: "gt", T: 2.5, c: [8, 64, 9, 2] });
assert.equal(grassLog.length, 1, "Host applied guest grass track locally");
assert.equal(sent.get(2)?.length, 1, "Near peer received guest grass track");
assert.equal(sent.get(3), undefined, "Far peer spared guest grass track");

// 5. Traffic & vehicle dents ('tr'): Net.dent / Net.trSend & guest-forwarded 'tr'
clearSent();
const dentedCar = { seed: 901, kind: "car", x: 30, y: 64, z: 40, yaw: 0.2, v: 5, mode: "lane", dir: 1, dnS: 1, units: [] };
ctx.Town.cars.push(dentedCar);
Net.dent(dentedCar);
assert.equal(sent.get(2)?.length, 1, "Near peer received car dent broadcast");
assert.equal(sent.get(3), undefined, "Far peer spared car dent broadcast");

clearSent();
const trRow = [901, "car", 32, 64, 42, 0.2, 5, 0, 0, 0, 1, 2, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]];
await Net.hostMsg(pSender, { t: "tr", r: [trRow] });
assert.equal(sent.get(2)?.length, 1, "Near peer received guest traffic/dent row");
assert.equal(sent.get(3), undefined, "Far peer spared guest traffic/dent row");

// 6. Wild animals ('fa')
clearSent();
ctx.Fauna.list = [{ nid: 11, it: { id: "fox" }, x: 40, y: 64, z: 40, yaw: 0, tx: 45, ty: 64, tz: 45, go: 1, alt: 0, wait: 0 }];
Net.faOut(2000);
assert.equal(sent.get(2)?.length, 1, "Near peer received wild animal row");
assert.equal(sent.get(3), undefined, "Far peer spared wild animal row");

// 7. Global / persistent messages (clock 'c', artifacts 'ar') MUST still reach ALL peers including Far peer!
clearSent();
Net.cast({ t: "c", c: { h: 10, T: 2.0 } });
Net.art(["take", "chest.1"]);
assert.equal(sent.get(2)?.length, 2, "Near peer received global clock & artifact updates");
assert.equal(sent.get(3)?.length, 2, "Far peer received global clock & persistent artifact updates");

console.log("AoI spatial network tests passed across dy, hn, md, gt, tr/dent, fa, and global persistence!");
