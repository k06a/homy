// ---------- what the game's own JavaScript holds, part by part (Mem.reg in 00_util.js) ----------
// One line a holder: its name and what it weighs now, bytes. The same lines run on the page and in every worker thread (a worker is the
// same code with caches of its own), so the sum of a worker comes back with LodPool.ask. RULE: a module that keeps something of a size
// that grows (a cache, a list, a kernel's memory) has its line here or is weighed inside one of these, and tools/leak.test.mjs part
// `count` fails when the browser's own figures run away from the sum.
Land.prototype.mbig = Terr.prototype.mbig = World.prototype.mbig = true;   // not weighed through whoever points at them (Mem.weigh)
Mem.lands = () => IN_WORKER ? [...LodPool.lands.values()] : [Walk.w, typeof UIStart !== 'undefined' && UIStart.demo && UIStart.demo.land].filter(Boolean);
// the terrain of every land: its flat caches by a sample (Mem.est), and a walk of the two whose entries share what they point at, where a
// sample would count the shared many times over: the settlements (with the records of the towns woven into the land, Weave: a distance
// field per town) and the road net (cells, roads, their profiles). The plans of the towns kept are a part of their own. A walk of a hundred thousand things: every ten seconds on the page.
Mem.reg('terrain', () => { let n = 0; const seen = new Set(); for (const s of Settle.lru) if (s.plan) seen.add(s.plan);   // (the plans are a part of their own)
  for (const L of Mem.lands()) { const T = L.T; n += Mem.weigh(T._stm, 6, 400000, seen) + Mem.weigh(T._rn, 6, 400000, seen); n += Mem.est(T, 3, ['_stm', '_rn'], 0, seen); } return n; }, 10);
// the dense worlds of the lots: the home lot and the neighbours kept (Land.slru), with what the land keeps for each slot of the street
Mem.reg('lots', () => { let n = 0; for (const L of Mem.lands()) { if (L.lot) n += Mem.weigh(L.lot, 2, 400); for (const s of L.slru || []) if (s.w) n += Mem.weigh(s.w, 2, 400) + (s.sky ? s.sky.length * 8 : 0); } return n; });
// far tiles that came from the workers and wait for their meshes, the buffers of the mesher worker
Mem.reg('tiles', () => { let n = MeshW.pool.length * PADN * 2; for (const L of Mem.lands()) n += Mem.weigh(L.lready, 3, 4000); return n; });
// the plans of the towns kept (Settle.lru): the map of a town, its buildings, its streets
Mem.reg('plans', () => { let n = 0; const seen = new Set(); for (const s of Settle.lru) if (s.plan) n += Mem.weigh(s.plan, 3, 6000, seen); return n; });
// the kernels: the memory of a WebAssembly instance never shrinks, so each is counted at what it has grown to (the cold columns inside
// the core are in Land.mem already)
Mem.reg('core', () => (Core.buf ? Math.max(0, Core.buf.byteLength - (Cold.x ? Cold.x.st_used() : 0)) : 0) + (typeof BoomCore !== 'undefined' ? BoomCore.bytes() : 0));
Mem.reg('lava', () => (LavaW.one && LavaW.one.x ? LavaW.one.x.memory.buffer.byteLength : 0) + Mem.weigh(Lava.wk, 1, 60) + Mem.weigh(Lava.sim, 1, 60) + Mem.weigh(Lava.pic, 1, 60));
Mem.reg('fall', () => Fall.wx && Fall.wx.memory ? Fall.wx.memory.buffer.byteLength : 0);
Mem.reg('trees', () => Flora.bytes + Flora.cache.size * 200);
// the points of the cars far off, the fields of the clouds (both made for the view, so they are of a size of their own on a phone), and the
// tables with which the page draws: the sea, the trails of aircraft, the scratch of the far meshes, the small map
Mem.reg('sky', () => IN_WORKER ? 0 : Mem.weigh(RdFar.sets, 3, 400) + Mem.weigh(Wx.lv, 3, 400), 5);
Mem.reg('tables', () => (_tc ? _tc.byteLength + _ti.byteLength + _tb.byteLength + _tw.byteLength + _tx.byteLength : 0) + (IN_WORKER ? 0 : Mem.weigh(Sea, 2, 400) + Mem.weigh(Airway.trail, 2, 60) + Mem.weigh(LodMesh, 1, 60) + Mem.weigh(Minimap, 1, 200)), 30);
// the text of the game: the page keeps it for its workers, one byte a character while it is ASCII (build/build.mjs)
Mem.reg('code', () => SELF_SRC.length * (/[^\x00-\xff]/.test(SELF_SRC.slice(0, 200000)) ? 2 : 1));
// what a thread holds before any world: the compiled code, the tables of the sea and the sky, the catalog (measured, tools/leak.test.mjs)
Mem.reg('base', () => (IN_WORKER ? MEM_BASE.worker : MEM_BASE.page) * 1048576);
