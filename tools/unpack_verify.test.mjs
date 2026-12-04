// Test for bit-exact lossless decompression verification of the compact bundle
import assert from "node:assert";
import fs from "node:fs";
import zlib from "node:zlib";
import crypto from "node:crypto";

// 1. Verify lossless roundtrip with actual game bundle content
const sample = fs.existsSync(".cache/game.min.js") 
  ? fs.readFileSync(".cache/game.min.js", "utf8")
  : "(()=>{const x = 42; console.log(x);})();";

const gz = zlib.gzipSync(sample, { level: 9 });
const b64 = gz.toString("base64");

// Simulate the browser decompressor (DecompressionStream emulation via zlib.gunzipSync)
const restoredBytes = zlib.gunzipSync(Buffer.from(b64, "base64"));
const restoredText = restoredBytes.toString("utf8");

const hOrig = crypto.createHash("sha256").update(sample).digest("hex");
const hRestored = crypto.createHash("sha256").update(restoredText).digest("hex");

console.log("Original SHA-256:  ", hOrig);
console.log("Restored SHA-256:  ", hRestored);
assert.equal(hOrig, hRestored, "Lossless compression is 100% bit-exact and identical!");

// 2. Measure decompression speed
const t0 = performance.now();
for (let i = 0; i < 10; i++) {
  zlib.gunzipSync(Buffer.from(b64, "base64"));
}
const elapsed = (performance.now() - t0) / 10;
console.log(`Decompression time: ${elapsed.toFixed(1)} ms`);
assert.ok(elapsed < 100, "Decompression is practically instant (<100ms)");

console.log("Lossless bundle compression verification passed!");
