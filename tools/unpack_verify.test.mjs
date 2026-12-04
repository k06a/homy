// Test for bit-exact lossless decompression verification of the compact bundle (with Base91)
import assert from "node:assert";
import fs from "node:fs";
import zlib from "node:zlib";
import crypto from "node:crypto";

const A = "!#$%&'()*+,-./0123456789:;=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";

function b91enc(data) {
  let b = 0, n = 0, out = "";
  for (let i = 0; i < data.length; i++) {
    b |= data[i] << n;
    n += 8;
    if (n > 13) {
      let v = b & 8191;
      if (v > 88) { b >>= 13; n -= 13; }
      else { v = b & 16383; b >>= 14; n -= 14; }
      out += A[v % 91] + A[(v / 91) | 0];
    }
  }
  if (n) {
    out += A[b % 91];
    if (n > 7 || b > 90) out += A[(b / 91) | 0];
  }
  return out;
}

function b91dec(str) {
  const t = new Int16Array(256).fill(-1);
  for (let i = 0; i < 91; i++) t[A.charCodeAt(i)] = i;
  const out = []; let v = -1, b = 0, n = 0;
  for (let i = 0; i < str.length; i++) {
    const c = t[str.charCodeAt(i)]; if (c === -1) continue;
    if (v < 0) v = c;
    else {
      v += c * 91; b |= v << n;
      n += (v & 8191) > 88 ? 13 : 14;
      do { out.push(b & 255); b >>= 8; n -= 8; } while (n > 7);
      v = -1;
    }
  }
  if (v > -1) out.push((b | (v << n)) & 255);
  return new Uint8Array(out);
}

const sample = fs.existsSync(".cache/game.min.js")
  ? fs.readFileSync(".cache/game.min.js", "utf8")
  : "(()=>{const x = 42; console.log(x);})();";

const gz = zlib.gzipSync(sample, { level: 9 });
const b64 = gz.toString("base64");
const b91 = b91enc(gz);

console.log("Base64 string bytes:", (b64.length / 1024).toFixed(1), "KB");
console.log("Base91 string bytes:", (b91.length / 1024).toFixed(1), "KB");
console.log("Savings from Base91:", ((b64.length - b91.length) / 1024).toFixed(1), "KB");

const restoredBytes = zlib.gunzipSync(b91dec(b91));
const restoredText = restoredBytes.toString("utf8");

const hOrig = crypto.createHash("sha256").update(sample).digest("hex");
const hRestored = crypto.createHash("sha256").update(restoredText).digest("hex");

console.log("Original SHA-256:  ", hOrig);
console.log("Restored SHA-256:  ", hRestored);
assert.equal(hOrig, hRestored, "Base91 lossless compression is 100% bit-exact and identical!");

console.log("Lossless Base91 bundle compression verification passed!");
