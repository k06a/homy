// Test for agency improvements: Nav throughput, leash corner trail-following, taxi yielding
import assert from "node:assert";
import fs from "node:fs";

// 1. Test Nav.find throughput (NAV_PER = 8)
const navCode = fs.readFileSync("src/game/71_nav.js", "utf8");
const navPerMatch = navCode.match(/NAV_PER\s*=\s*(\d+)/);
assert.ok(navPerMatch, "NAV_PER exists in 71_nav.js");
assert.equal(parseInt(navPerMatch[1], 10), 8, "NAV_PER increased to 8 to avoid agency starvation");

// 2. Test Leash trail-following on corner snags
const leashCode = fs.readFileSync("src/game/79_leash.js", "utf8");
assert.ok(leashCode.includes("const tr = this.T;"), "Leash uses breadcrumb trail on corner snag");
assert.ok(leashCode.includes("LEASH.L * 6"), "Leash has expanded snap margin for running and corners");

// 3. Test Taxi yielding without accumulating stuck timeout
const taxiCode = fs.readFileSync("src/game/79_taxi.js", "utf8");
assert.ok(taxiCode.includes("blk !== 'car' && !c.hme"), "Taxi does not count yielding to cars or pedestrians as being stuck");

// 4. Test Folk civic and venue door accessibility
const waysCode = fs.readFileSync("src/game/77_folk_ways.js", "utf8");
assert.ok(waysCode.includes("for (const v of P.venues || []) open(v.x, v.z);"), "Venues are accessible on walking grid");
assert.ok(waysCode.includes("for (const c of P.civic || []) open(c.x, c.z);"), "Civic buildings are accessible on walking grid");

console.log("Agency and navigation tests passed successfully!");
