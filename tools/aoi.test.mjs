// Test for Area of Interest (AoI) spatial filtering in networking
import assert from "node:assert";

// Mock Net object with cast and castNear
const Net = {
  peers: new Map(),
  players: new Map(),
  messages: new Map(), // pid -> []

  tx(P, o) {
    if (!this.messages.has(P.pid)) this.messages.set(P.pid, []);
    this.messages.get(P.pid).push(o);
  },

  cast(o, bin, but) {
    for (const P of this.peers.values()) if (P !== but && P.pid) {
      if (P.ready) this.tx(P, o, bin);
    }
  },

  castNear(x, z, r, o, bin, but) {
    const rSq = r * r;
    for (const P of this.peers.values()) if (P !== but && P.pid) {
      const pl = this.players.get(P.pid);
      if (pl && pl.to && pl.to.length >= 4) {
        const dx = pl.to[1] - x, dz = pl.to[3] - z;
        if (dx * dx + dz * dz > rSq) continue;
      }
      if (P.ready) this.tx(P, o, bin);
    }
  }
};

// Setup 2 peers: Near Peer (pid=1, pos=[0, 10, 0, 10]), Far Peer (pid=2, pos=[0, 1000, 0, 1000])
const pNear = { pid: 1, ready: true };
const pFar = { pid: 2, ready: true };
Net.peers.set(1, pNear);
Net.peers.set(2, pFar);
Net.players.set(1, { id: 1, to: [0, 10, 0, 10] });
Net.players.set(2, { id: 2, to: [0, 1000, 0, 1000] });

// 1. Standard broadcast: both peers receive it
Net.cast({ t: "global_msg" });
assert.equal(Net.messages.get(1).length, 1, "Near peer got global msg");
assert.equal(Net.messages.get(2).length, 1, "Far peer got global msg");

// 2. Spatial broadcast near (0, 0) with radius 200
Net.messages.clear();
Net.castNear(0, 0, 200, { t: "local_explosion", x: 0, z: 0 });

assert.equal(Net.messages.get(1)?.length, 1, "Near peer received local explosion");
assert.equal(Net.messages.get(2), undefined, "Far peer was spared network traffic completely!");

console.log("AoI spatial network tests passed successfully!");
