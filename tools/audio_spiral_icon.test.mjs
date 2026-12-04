// Offline verification of audio (15_sfx.js, 16_music.js), 27-language chibi babble + Spiral Dynamics (17_babble.js),
// voice cleanup/ducking (82_voice.js), brand icons (tools/icons.mjs) and metadata (src/index.html) in pure Node.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
import { LANG_IDS } from '../build/lang.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src/game');
const readSrc = f => fs.readFileSync(path.join(SRC, f), 'utf8');

// ---- Pure-JS WebAudio OfflineAudioContext synthesizer for Node tests ----
function makeParam(v0 = 0) {
  const ev = [];
  const p = {
    value: v0, _mods: [],
    setValueAtTime(v, t) { this.value = v; ev.push([0, t, v]); },
    linearRampToValueAtTime(v, t) { this.value = v; ev.push([1, t, v]); },
    exponentialRampToValueAtTime(v, t) { this.value = v; ev.push([2, t, Math.max(1e-6, v)]); },
    setTargetAtTime(v, t, tc) { ev.push([3, t, v, Math.max(1e-4, tc)]); },
    cancelScheduledValues(t) { for (let i = ev.length - 1; i >= 0; i--) if (ev[i][1] >= t) ev.splice(i, 1); },
    at(t) {
      if (!ev.length) return this.value;
      let val = ev[0][1] > 0 ? v0 : ev[0][2], tPrev = 0;
      for (let i = 0; i < ev.length; i++) {
        const [k, te, ve, tc] = ev[i];
        if (t < te) {
          if (k === 1) return val + (ve - val) * ((t - tPrev) / Math.max(1e-6, te - tPrev));
          if (k === 2) { const a = Math.max(1e-6, val); return a * Math.pow(ve / a, (t - tPrev) / Math.max(1e-6, te - tPrev)); }
          return val;
        }
        if (k === 3) {
          const tEnd = i + 1 < ev.length ? Math.min(t, ev[i + 1][1]) : t;
          val = ve + (val - ve) * Math.exp(-(tEnd - te) / tc);
          tPrev = tEnd;
          if (i + 1 < ev.length && t >= ev[i + 1][1]) continue;
          return val;
        }
        val = ve; tPrev = te;
      }
      return val;
    },
  };
  return p;
}

class PureAudioBuffer {
  constructor(ch, len, sr) {
    this.numberOfChannels = ch; this.length = len; this.sampleRate = sr;
    this._ch = Array.from({ length: ch }, () => new Float32Array(len));
  }
  getChannelData(i) { return this._ch[i]; }
}

class PureOfflineAudioContext {
  constructor(channels = 2, length = 44100, sampleRate = 44100) {
    this.numberOfChannels = channels; this.length = length; this.sampleRate = sampleRate;
    this.currentTime = 0; this.state = 'running'; this._nodes = [];
    this.listener = {
      positionX: makeParam(0), positionY: makeParam(0), positionZ: makeParam(0),
      forwardX: makeParam(0), forwardY: makeParam(0), forwardZ: makeParam(-1),
      upX: makeParam(0), upY: makeParam(1), upZ: makeParam(0),
    };
    this.destination = this._mk('dest');
  }
  _mk(kind) {
    const n = {
      _kind: kind, _out: new Set(), _in: new Set(), _disc: 0,
      connect(dst) {
        if (dst && Array.isArray(dst._mods)) { dst._mods.push(n); return dst; }
        if (dst && dst._in) { n._out.add(dst); dst._in.add(n); }
        return dst;
      },
      disconnect() {
        n._disc++;
        for (const d of n._out) d._in.delete(n);
        n._out.clear();
      },
    };
    this._nodes.push(n); return n;
  }
  createBuffer(ch, len, sr) { return new PureAudioBuffer(ch, Math.max(1, len | 0), sr || this.sampleRate); }
  createGain() { const n = this._mk('gain'); n.gain = makeParam(1); return n; }
  createBiquadFilter() {
    const n = this._mk('filter'); n.type = 'lowpass'; n.frequency = makeParam(350); n.Q = makeParam(1);
    return n;
  }
  createDynamicsCompressor() {
    const n = this._mk('comp');
    n.threshold = makeParam(-24); n.knee = makeParam(30); n.ratio = makeParam(12); n.attack = makeParam(.003); n.release = makeParam(.25);
    return n;
  }
  createConvolver() { const n = this._mk('conv'); n.normalize = true; n.buffer = null; return n; }
  createAnalyser() { const n = this._mk('an'); n.fftSize = 256; n.getByteTimeDomainData = a => a.fill(128); return n; }
  createMediaStreamSource(st) { const n = this._mk('msrc'); n.mediaStream = st; return n; }
  createPeriodicWave(real, imag) { return { real: Float32Array.from(real), imag: Float32Array.from(imag) }; }
  createPanner() {
    const n = this._mk('panner');
    n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1; n.rolloffFactor = 1; n.maxDistance = 1e5;
    n.positionX = makeParam(0); n.positionY = makeParam(0); n.positionZ = makeParam(0);
    n.setPosition = (x, y, z) => { n.positionX.value = x; n.positionY.value = y; n.positionZ.value = z; };
    return n;
  }
  createOscillator() {
    const n = this._mk('osc'); n.type = 'sine'; n.frequency = makeParam(440); n.detune = makeParam(0);
    n._t0 = Infinity; n._t1 = Infinity; n._wave = null; n.onended = null;
    n.setPeriodicWave = w => { n._wave = w; n.type = 'custom'; };
    n.start = (t = 0) => { n._t0 = t; };
    n.stop = (t = Infinity) => { n._t1 = t; };
    return n;
  }
  createBufferSource() {
    const n = this._mk('buf'); n.buffer = null; n.loop = false; n.loopEnd = 0; n._t0 = Infinity; n._t1 = Infinity; n._off = 0; n.onended = null;
    n.start = (t = 0, off = 0) => { n._t0 = t; n._off = off; };
    n.stop = (t = Infinity) => { n._t1 = t; };
    return n;
  }
  async startRendering() {
    const N = this.length, sr = this.sampleRate, out = new PureAudioBuffer(2, N, sr);
    const bufs = new Map(), done = new Set();
    const renderNode = n => {
      if (done.has(n)) return bufs.get(n);
      done.add(n);
      const L = new Float32Array(N), R = new Float32Array(N);
      if (n._kind === 'osc') {
        let ph = 0; const w = n._wave;
        let wNorm = 1;
        if (w) { let s = 0; for (let k = 1; k < w.imag.length; k++) s += Math.abs(w.imag[k]); wNorm = s > 0 ? 1 / s : 1; }
        const i0 = Math.max(0, Math.floor((isFinite(n._t0) ? n._t0 : N) * sr));
        const i1 = Math.min(N, Math.ceil((isFinite(n._t1) ? n._t1 : N / sr) * sr));
        for (let i = i0; i < i1; i++) {
          const t = i / sr;
          const f = n.frequency.at(t) * Math.pow(2, n.detune.at(t) / 1200);
          ph = (ph + f / sr) % 1; if (ph < 0) ph += 1;
          let v = 0;
          if (w) { for (let k = 1; k < w.imag.length; k++) if (w.imag[k]) v += w.imag[k] * Math.sin(2 * Math.PI * k * ph); v *= wNorm; }
          else if (n.type === 'square') v = ph < .5 ? 1 : -1;
          else if (n.type === 'sawtooth') v = 2 * ph - 1;
          else if (n.type === 'triangle') v = 1 - 4 * Math.abs(Math.round(ph - .25) - (ph - .25));
          else v = Math.sin(2 * Math.PI * ph);
          L[i] = R[i] = v;
        }
        bufs.set(n, [L, R, i0, i1]); return [L, R, i0, i1];
      } else if (n._kind === 'buf' && n.buffer) {
        const b = n.buffer, c0 = b.getChannelData(0), c1 = b.numberOfChannels > 1 ? b.getChannelData(1) : c0;
        const loopLen = n.loop ? Math.max(1, Math.floor((n.loopEnd || b.length / b.sampleRate) * b.sampleRate)) : b.length;
        const off0 = Math.floor(n._off * b.sampleRate);
        const i0 = Math.max(0, Math.floor((isFinite(n._t0) ? n._t0 : N) * sr));
        const i1 = Math.min(N, Math.ceil((isFinite(n._t1) ? n._t1 : N / sr) * sr));
        let last = i0;
        for (let i = i0; i < i1; i++) {
          let idx = off0 + Math.floor((i / sr - n._t0) * b.sampleRate);
          if (n.loop) idx %= loopLen; else if (idx >= b.length) break;
          L[i] = c0[idx]; R[i] = c1[idx]; last = i + 1;
        }
        bufs.set(n, [L, R, i0, last]); return [L, R, i0, last];
      } else {
        let sMin = N, sMax = 0;
        for (const src of n._in) {
          const sb = renderNode(src), a = sb[2] ?? 0, b = sb[3] ?? N;
          if (a < sMin) sMin = a;
          if (b > sMax) sMax = b;
          for (let i = a; i < b; i++) { L[i] += sb[0][i]; R[i] += sb[1][i]; }
        }
        if (sMin >= sMax) { bufs.set(n, [L, R, 0, 0]); return [L, R, 0, 0]; }
        if (n._kind === 'gain') {
          for (let i = sMin; i < sMax; i++) { const g = n.gain.at(i / sr); L[i] *= g; R[i] *= g; }
          bufs.set(n, [L, R, sMin, sMax]); return [L, R, sMin, sMax];
        } else if (n._kind === 'filter') {
          let mod = null;
          if (n.frequency._mods.length) {
            mod = new Float32Array(N);
            for (const m of n.frequency._mods) { const mb = renderNode(m); for (let i = 0; i < N; i++) mod[i] += mb[0][i]; }
          }
          let lx1 = 0, lx2 = 0, ly1 = 0, ly2 = 0, rx1 = 0, rx2 = 0, ry1 = 0, ry2 = 0, b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
          for (let i = 0; i < N; i++) {
            if ((i & 31) === 0) {
              const fc = Math.max(20, Math.min(sr * .45, n.frequency.at(i / sr) + (mod ? mod[i] : 0)));
              const Q = Math.max(.1, n.Q.at(i / sr)), w0 = 2 * Math.PI * fc / sr, cs = Math.cos(w0), al = Math.sin(w0) / (2 * Q), a0 = 1 + al;
              if (n.type === 'highpass') { b0 = (1 + cs) / 2 / a0; b1 = -(1 + cs) / a0; b2 = b0; }
              else if (n.type === 'bandpass') { b0 = al / a0; b1 = 0; b2 = -al / a0; }
              else { b0 = (1 - cs) / 2 / a0; b1 = (1 - cs) / a0; b2 = b0; }
              a1 = -2 * cs / a0; a2 = (1 - al) / a0;
            }
            const xl = L[i], yl = b0 * xl + b1 * lx1 + b2 * lx2 - a1 * ly1 - a2 * ly2; lx2 = lx1; lx1 = xl; ly2 = ly1; ly1 = yl; L[i] = yl;
            const xr = R[i], yr = b0 * xr + b1 * rx1 + b2 * rx2 - a1 * ry1 - a2 * ry2; rx2 = rx1; rx1 = xr; ry2 = ry1; ry1 = yr; R[i] = yr;
          }
        } else if (n._kind === 'panner') {
          const l = this.listener;
          for (let i = 0; i < N; i++) {
            const t = i / sr;
            const dx = n.positionX.at(t) - l.positionX.at(t), dy = n.positionY.at(t) - l.positionY.at(t), dz = n.positionZ.at(t) - l.positionZ.at(t);
            const dist = Math.hypot(dx, dy, dz);
            const ref = Math.max(1e-4, n.refDistance), att = dist > ref ? ref / (ref + n.rolloffFactor * (dist - ref)) : 1;
            const fx = l.forwardX.at(t), fy = l.forwardY.at(t), fz = l.forwardZ.at(t);
            const ux = l.upX.at(t), uy = l.upY.at(t), uz = l.upZ.at(t);
            // Right = forward x up
            const rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux, rl = Math.hypot(rx, ry, rz) || 1;
            const az = dist > 1e-5 ? Math.max(-1, Math.min(1, (dx * rx + dy * ry + dz * rz) / (dist * rl))) : 0;
            const mono = (L[i] + R[i]) * .5 * att, ang = (az + 1) * Math.PI * .25;
            L[i] = mono * Math.cos(ang); R[i] = mono * Math.sin(ang);
          }
        } else if (n._kind === 'conv' && n.buffer) {
          // Sparse multi-tap early + exponentially decaying tail approximation of the IR for fast exact-characteristics offline tests
          const ir0 = n.buffer.getChannelData(0), ir1 = n.buffer.numberOfChannels > 1 ? n.buffer.getChannelData(1) : ir0;
          const step = Math.max(1, Math.floor(ir0.length / 96)), taps = [];
          let norm = 0;
          for (let k = 0; k < ir0.length; k += step) { norm += ir0[k] * ir0[k]; taps.push([k, ir0[k], ir1[k]]); }
          const sc = n.normalize && norm > 1e-9 ? .25 / Math.sqrt(norm) : .05;
          const yL = new Float32Array(N), yR = new Float32Array(N);
          for (const [d, g0, g1] of taps) {
            const k0 = g0 * sc, k1 = g1 * sc;
            for (let i = d; i < N; i++) { yL[i] += L[i - d] * k0; yR[i] += R[i - d] * k1; }
          }
          L.set(yL); R.set(yR);
        } else if (n._kind === 'comp') {
          const thr = Math.pow(10, n.threshold.value / 20), rat = Math.max(1, n.ratio.value);
          let env = 0; const ka = Math.exp(-1 / (sr * .005)), kr = Math.exp(-1 / (sr * .15));
          for (let i = 0; i < N; i++) {
            const pk = Math.max(Math.abs(L[i]), Math.abs(R[i]));
            env = pk > env ? env * ka + pk * (1 - ka) : env * kr + pk * (1 - kr);
            const g = env > thr ? Math.pow(env / thr, 1 / rat - 1) : 1;
            L[i] *= g; R[i] *= g;
          }
        }
      }
      bufs.set(n, [L, R]);
      return [L, R];
    };
    const [dL, dR] = renderNode(this.destination);
    out.getChannelData(0).set(dL); out.getChannelData(1).set(dR);
    for (const n of this._nodes) if (typeof n.onended === 'function' && isFinite(n._t1) && n._t1 <= N / sr) n.onended();
    return out;
  }
}

// ---- Load modules into a VM context starting with VM_FAST ----
const win = { AudioContext: PureOfflineAudioContext, OfflineAudioContext: PureOfflineAudioContext, addEventListener() {} };
const doc = { hidden: false, addEventListener() {} };
const storeData = new Map();
const ctx = vm.createContext({
  console, performance, setTimeout, clearTimeout, addEventListener() {},
  setInterval: () => 0, clearInterval: () => 0,
  window: win, document: doc, navigator: { userAgent: 'NodeTest', platform: 'MacIntel', maxTouchPoints: 0 },
  OfflineAudioContext: PureOfflineAudioContext,
  Audio: class { constructor() { this.muted = false; this.srcObject = null; this.paused = false; } play() { return Promise.resolve(); } pause() { this.paused = true; } },
  MediaStream: class { constructor(tracks) { this.tracks = tracks || []; } getTracks() { return this.tracks; } getAudioTracks() { return this.tracks; } },
  RTCRtpReceiver: { getCapabilities: () => ({ codecs: [{ mimeType: 'audio/opus' }] }) },
  sessionStorage: { getItem: () => '', setItem() {}, removeItem() {} },
  Guard: { fail(where, err) { ctx._guardFails.push([where, err.message]); } },
  _guardFails: [],
});

const boot = [
  VM_FAST,
  readSrc('00_util.js').split('const hex2rgb')[0],
  `const LANGS = ${/const LANGS = (\[[\s\S]*?\]\]);/.exec(readSrc('00_util.js'))[1]};`,
  `const store = { get: (k, d) => (${ 'storeMap' }.has(k) ? storeMap.get(k) : d), set: (k, v) => storeMap.set(k, v) };`,
  `const tr = (ru, en, ...a) => en.replace(/\\{(\\d)\\}/g, (_, i) => a[i] ?? '');`,
  `const trk = (ru, en) => en; const loc = s => String(s ?? ''); const sexed = (_, s) => s;`,
  `const GY = 10;`,
  `function hash2(x, z, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }`,
  `const BIOMES = ['meadow', 'snow', 'desert', 'tropic', 'sakura', 'savanna', 'taiga', 'jungle'];`,
  `const I18N = { lang: 'en' }; const Game = { state: 'walk' }; const Jam = { busy: () => 0 }; const Radio = { busy: () => 0 };`,
  `const Walk = { w: null, p: { x: 20, y: 12, z: 20, fly: 0 }, dayT: 300, cam: { eye: [20, 16, 20], f: [0, 0, 1], u: [0, 1, 0], r: [-1, 0, 0] } };`,
  `const Life = { T: 12, h: 12, w: { seed: 42 }, hourOf: () => 12 };`,
  `const Town = { ppl: [], cars: [] }; const Settle = { at: () => null }; const Wx = { on: true, c: 0, r: 0, s: 0, storm: 0 };`,
  `const Evt = { on: {}, list: [] }; const Folk = { list: [], act: new Map(), works: () => 0, dayN: () => 0 };`,
  `const Net = { role: null, pid: 0, code: 'TEST', peers: new Map(), players: new Map(), ui() {}, tx() {}, cur: () => null };`,
  `const toast = () => {};`,
  readSrc('08_mats.js'),
  readSrc('15_sfx.js'),
  readSrc('16_music.js'),
  readSrc('17_babble.js'),
  readSrc('79_mind.js'),
  readSrc('82_voice.js'),
  `globalThis.EX = { MAT, SFX_AC, SFX_REF, Sfx, Music, MU_CH, Babble, BAB_L, BAB_V, BAB_C, BAB_T, BAB, Mind, Voice, Walk, Life, Settle, Wx, Net, I18N };`,
].join('\n');
ctx.storeMap = storeData;
vm.runInContext(boot, ctx);
const { MAT, SFX_AC, SFX_REF, Sfx, Music, Babble, BAB_L, BAB_V, BAB_C, BAB_T, Mind, Voice, Walk, Life, Settle, Wx, Net } = ctx.EX;

// Helper: pitch tracker by normalized autocorrelation
function medianPitch(a, sr) {
  const W = Math.round(sr * .03), H = Math.round(sr * .01), f0s = [];
  for (let s = 0; s + W < a.length; s += H) {
    let e = 0; for (let i = 0; i < W; i++) e += a[s + i] * a[s + i];
    if (Math.sqrt(e / W) < .05) continue;
    let best = 0, bl = 0;
    for (let l = Math.floor(sr / 800); l < sr / 85; l++) {
      let c = 0, n1 = 0, n2 = 0;
      for (let i = 0; i < W - l; i++) { c += a[s + i] * a[s + i + l]; n1 += a[s + i] * a[s + i]; n2 += a[s + i + l] * a[s + i + l]; }
      c /= Math.sqrt(n1 * n2) || 1;
      if (c > best) { best = c; bl = l; }
    }
    if (best > .58 && bl > 0) f0s.push(sr / bl);
  }
  f0s.sort((x, y) => x - y);
  return f0s.length ? f0s[f0s.length >> 1] : 0;
}

function measurePCM(arr, label) {
  assert.ok(ArrayBuffer.isView(arr) && arr.constructor.name === 'Float32Array', label + ': Float32Array');
  assert.ok(arr.length > 64, label + ': non-empty');
  let pk = 0, sq = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    assert.ok(Number.isFinite(v), `${label}: finite sample at ${i}`);
    const a = Math.abs(v); if (a > pk) pk = a;
    sq += v * v;
  }
  return { pk, rms: Math.sqrt(sq / arr.length) };
}

// ---- 1. Babble across ALL 27 LANG_IDS + diverse scripts & emoji strings ----
assert.equal(LANG_IDS.length, 27, '27 languages in LANG_IDS');
const EN_KEY = 'Hi! How are you today? Glad you’re here.';
const RU_TXT = 'Привет! Как ты сегодня? Хорошо, что ты здесь.';
const SCRIPTS = [
  ['zh', '你好世界！今天天气真好，我们去公园散步吧？'],
  ['ja', 'こんにちは！今日はとてもいい天気ですね。'],
  ['ko', '안녕하세요! 오늘 기분이 어떠세요? 반갑습니다.'],
  ['ar', 'مرحباً يا صديقي! كيف حالك اليوم؟ الجو جميل جداً.'],
  ['ur', 'السلام علیکم! آپ کیسے ہیں؟ آج کا دن بہت اچھا ہے۔'],
  ['fa', 'سلام دوست من! حالت چطور است؟ امروز هوا عالیست.'],
  ['hi', 'नमस्ते दोस्त! आज आप कैसे हैं? यहाँ आकर बहुत अच्छा लगा।'],
  ['bn', 'নমস্কার! আপনি আজ কেমন আছেন? এখানে এসে ভালো লাগলো।'],
  ['pa', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਸੀਂ ਅੱਜ ਕਿਵੇਂ ਹੋ?'],
  ['mr', 'नमस्कार! आज तुम्ही कसे आहात? छान दिवस आहे.'],
  ['te', 'నమస్కారం! మీరు ఎలా ఉన్నారు? చాలా సంతోషం.'],
  ['ta', 'வணக்கம்! இன்று எப்படி இருக்கிறீர்கள்? மிக்க மகிழ்ச்சி.'],
  ['th', 'สวัสดีครับ วันนี้สบายดีไหม? อากาศดีจังเลย!'],
  ['vi', 'Xin chào bạn! Hôm nay bạn thế nào? Rất vui được gặp bạn.'],
  ['ru', '🏡👋 Привет, сосед! Как дела сегодня? 😊'],
  ['en', '🌸✨ Hello there! 1,180 items in one world?! 🎉'],
];

for (const lang of LANG_IDS) {
  const P = BAB_L[lang];
  assert.ok(P, `BAB_L has profile for ${lang}`);
  assert.ok(P.v && P.v.length >= 5 && P.c && P.c.length >= 8 && P.sp > 0 && P.g > 0, `${lang}: complete profile`);
  for (const ch of P.v + (P.h ? P.h.join('') : '')) assert.ok(BAB_V[ch], `${lang}: known vowel ${ch}`);
  for (const ch of P.c + P.o) {
    assert.ok(BAB_C[ch] && BAB_C[ch].length === 4 && BAB_C[ch].every(Number.isFinite), `${lang}: 4-tuple consonant ${ch}`);
  }
  if (P.t) assert.ok(Array.isArray(BAB_T[lang]) && BAB_T[lang].length >= 4, `${lang}: tone contours`);

  const packTxt = lang === 'en' ? EN_KEY : lang === 'ru' ? RU_TXT
    : JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', lang + '.json'), 'utf8'))[EN_KEY];
  const cleanTxt = packTxt.replace(/\{g:([^|}]*)[^}]*\}/g, '$1');
  for (const sample of [cleanTxt, '🌟👋 ' + cleanTxt, '😊👋✨']) {
    const res = Babble.line(sample, lang, { k: 777, sex: 'f', age: 29, role: 'a', mood: 'c' }, EN_KEY);
    const m = measurePCM(res.a, `${lang} (${sample.slice(0, 12)})`);
    assert.ok(m.pk > .25 && m.pk <= 1.0, `${lang}: non-silent non-clipping peak ${m.pk}`);
    assert.ok(m.rms > .02, `${lang}: audible rms ${m.rms}`);
    assert.ok(res.S.length >= 1 && res.G.length >= 1, `${lang}: planned syllables`);
    for (const seg of res.G) assert.ok(seg.every(Number.isFinite) && seg[3] > 100 && seg[4] > 200 && seg[5] > 500, `${lang}: finite formants`);
  }
}
for (const [lang, sample] of SCRIPTS) {
  const res = Babble.line(sample, lang, { k: 314, sex: 'm', age: 36, mood: 'h' });
  const m = measurePCM(res.a, `script:${lang}`);
  assert.ok(m.pk > .3 && m.pk <= 1.0 && res.S.length >= 4, `script ${lang}: clean multi-syllable waveform`);
}
console.log('✓ 27-language babble profiles, diverse scripts & emoji interjections verified');

// ---- 2. Diagonal Spiral Dynamics prosody & citizen wiring ----
{
  const text = 'We are walking together down the quiet street today.';
  const baseSpk = { k: 2026, sex: 'm', age: 35, role: 'a', mood: 'c' };
  const calmSpk = { ...baseSpk, spiral: 7, calm: 0.9, stress: 0 };
  const stressSpk = { ...baseSpk, spiral: 1, stress: 0.9, calm: 0 };

  const b0 = Babble.line(text, 'en', baseSpk, text);
  const c1 = Babble.line(text, 'en', calmSpk, text);
  const c2 = Babble.line(text, 'en', calmSpk, text);
  const s1 = Babble.line(text, 'en', stressSpk, text);
  const s2 = Babble.line(text, 'en', stressSpk, text);

  measurePCM(c1.a, 'spiral-calm'); measurePCM(s1.a, 'spiral-stress');
  assert.equal(b0.V.ur, 0, 'backward compatibility: ur is 0 when spiral omitted');
  assert.equal(b0.V.el, 0, 'backward compatibility: el is 0 when spiral omitted');
  assert.deepEqual(Array.from(c1.a), Array.from(c2.a), 'calm spiral synthesis is 100% deterministic');
  assert.deepEqual(Array.from(s1.a), Array.from(s2.a), 'stressed spiral synthesis is 100% deterministic');

  const rateCalm = c1.S.length / (c1.a.length / c1.sr);
  const rateStress = s1.S.length / (s1.a.length / s1.sr);
  const f0Calm = medianPitch(c1.a, c1.sr);
  const f0Stress = medianPitch(s1.a, s1.sr);
  const meanF2 = G => G.reduce((s, seg) => s + seg[4], 0) / G.length;

  assert.ok(s1.V.sp > c1.V.sp * 1.35 && rateStress > rateCalm * 1.2, `stressed tempo (${rateStress.toFixed(2)} syl/s) > calm (${rateCalm.toFixed(2)} syl/s)`);
  assert.ok(s1.V.f0 > c1.V.f0 * 1.18 && f0Stress > f0Calm * 1.12, `stressed pitch (${f0Stress.toFixed(0)} Hz) > calm (${f0Calm.toFixed(0)} Hz)`);
  assert.ok(s1.V.br > c1.V.br && s1.V.jt > 0 && c1.V.jt === 0, 'stressed voice has breathier urgent articulation & micro-jitter');
  assert.ok(c1.V.ed < s1.V.ed && meanF2(c1.G) < meanF2(s1.G), 'calm elevated voice has warmer lower F2 formants & softer resonant timbre');

  // Verify Mind.say passes spiral/stress/calm from citizen agent to Babble.say
  Sfx.init();
  let captured = null;
  const origLine = Babble.line.bind(Babble);
  Babble.line = (t, l, o, k) => { captured = o; return origLine(t, l, o, k); };
  const cit = { x: 22, y: 12, z: 22, sex: 'f', inst: { hip: 4, legs: 0 }, ag: { seed: 99, role: 'a', age: 31, soc: .7, vMeme: 7, spiral: 7, stress: .05, calm: .85 } };
  Mind.say(cit, 'hi', 1, true);
  Babble.line = origLine;
  assert.ok(captured && captured.spiral === 7 && captured.calm === .85, 'Mind.say forwards citizen spiral & calm into Babble');
  console.log(`✓ Spiral Dynamics prosody: calm ${f0Calm | 0} Hz @ ${rateCalm.toFixed(1)} syl/s vs stressed ${f0Stress | 0} Hz @ ${rateStress.toFixed(1)} syl/s`);
}

// ---- 3. Sfx.render, edge-case guards, bioluminescent caves, waterfalls, turbines & node cleanup ----
{
  const caveGrid = new Map();
  const key3 = (x, y, z) => `${x},${y},${z}`;
  // Build a hollow stone + glowing moss + bioluminescent crystal cave around (0, 10, 0)
  for (let y = 2; y <= 18; y++) for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) {
    const wall = Math.abs(x) === 12 || Math.abs(z) === 12 || y === 2 || y === 18;
    if (wall) caveGrid.set(key3(x, y, z), (x + z) % 5 === 0 ? MAT.gmoss + 1 : MAT.stone + 1);
    else if (y === 3 && (x * x + z * z) % 7 === 0) caveGrid.set(key3(x, y, z), MAT.biolum + 1);
  }
  Walk.w = { ac: (x, y, z) => caveGrid.get(key3(x, y, z)) || 0, inf: true, meta: {}, T: { hb: 0, glow: () => .85 } };

  const buf = await Sfx.render(1.5, at => {
    // Normal look, then exact source-at-listener (dist === 0), straight-up look [0, 1, 0], zero-length look [0, 0, 0], NaN source
    at(0, [0, 10, 0, 0, 0, 1]);
    Sfx.waterfall(1.0, [-8, 10, 4]);
    Sfx.play('turbine', [8, 10, 4]);
    Sfx.play('cave', [0, 12, 5]);
    Sfx.play('pop', [2, 10, 2]);
    at(.45, [0, 10, 0, 0, 1, 0]);     // straight up look vector (collinear with world Y)
    Sfx.play('bell', [0, 10, 0]);     // exact listener position (dist === 0)
    at(.8, [0, 10, 0, 0, 0, 0]);      // zero-length look vector
    Sfx.play('hi', [0, 16, 0]);       // directly overhead (dx === 0, dz === 0)
    Sfx.play('ok', [NaN, 10, 0]);     // NaN position falls back cleanly to flat bus
  });

  const mL = measurePCM(buf.getChannelData(0), 'Sfx.render L');
  const mR = measurePCM(buf.getChannelData(1), 'Sfx.render R');
  assert.ok(mL.pk > .02 && mL.pk <= 1.0 && mR.pk > .02 && mR.pk <= 1.0, `Sfx.render clean stereo peak L=${mL.pk.toFixed(3)} R=${mR.pk.toFixed(3)}`);
  assert.ok(Sfx.heard.bio > 0 && Sfx.heard.wet > .4 && Sfx.heard.rt > .3, `bioluminescent cave acoustics sensed: bio=${Sfx.heard.bio}, rt=${Sfx.heard.rt.toFixed(2)}`);

  // Verify live node disconnection when sounds finish (and when an unknown kind creates 0 sources)
  const liveCtx = new PureOfflineAudioContext(2, 4410, 44100);
  Sfx.ctx = liveCtx; Sfx.on = 1; Sfx.off = 0; Sfx.L.ok = 1; Sfx.L.w = Walk.w; Sfx.L.wet = .6;
  const before = liveCtx._nodes.length;
  Sfx.play('unknown_noop', [4, 10, 4]);
  const noopNodes = liveCtx._nodes.slice(before);
  assert.ok(noopNodes.filter(n => n._kind === 'panner').every(n => n._disc > 0), '0-source spot disconnects panner immediately');

  const b2 = liveCtx._nodes.length;
  Sfx.play('pop', [5, 10, 5]);
  const popNodes = liveCtx._nodes.slice(b2);
  for (const n of popNodes) if (n.onended) n.onended();
  assert.ok(popNodes.every(n => n._disc > 0), 'all transient tone/noise/spot nodes disconnect on ended');

  // Verify Sfx.duck & Voice peer-disconnect mid-speech recovery (including suspended context!)
  Net.role = 'guest';
  const fakePeer = { k: 'host', pid: 0 };
  let stoppedTr = 0, clearedTrack = 0;
  const fakeTr = {
    receiver: { track: { kind: 'audio' } },
    sender: { track: {}, replaceTrack(t) { if (t === null) clearedTrack++; return Promise.resolve(); } },
    stop() { stoppedTr++; },
  };
  const link = { P: fakePeer, tr: [fakeTr], slot: [0, -1, -1], ok: true };
  Voice.links.set(fakePeer, link);
  Voice.ear(link, 0, 0);
  Voice.ears.get('host:0').gain = .8;
  Voice.talk.add(0);
  Voice.syncDuck();
  assert.ok(Sfx.busV < .5, 'game audio ducks while peer speaks');
  liveCtx.state = 'suspended';
  Voice.unlink(link);
  assert.equal(Sfx.busV, 1, 'game audio unducks cleanly on peer disconnect even if context is suspended');
  assert.equal(Sfx.busG.gain.value, 1, 'busG gain restored to 1');
  assert.ok(stoppedTr === 1 && clearedTrack === 1 && Voice.ears.size === 0, 'WebRTC transceivers and ears cleaned up');
  Net.role = null; liveCtx.state = 'running';
  console.log('✓ Sfx.render, spatial NaN/zero-distance guards, cave acoustics, node cleanup & Voice duck recovery verified');
}

// ---- 4. Music.render determinism, finite non-clipping PCM & Music.sense() sanctuaries/glades/storm ----
{
  // Test sense() for biophilic park sanctuary, glowing night glade, and storm tension
  Settle.at = () => ({ x: 20, z: 20, R: 120, plan: { parks: [{ x: 20, z: 20, w: 30, d: 30, sp: 0 }], jets: [] } });
  Walk.w.meta = { box: null, ly: 0 }; Walk.p = { x: 20, y: 12, z: 20, fly: 0 };
  Life.hourOf = () => 14; Wx.storm = 0; Wx.s = 0; Wx.r = 0;
  Music.m = { home: 0, night: 0, fly: 0, town: 0, sanct: 0, glow: 0, storm: 0, bio: 'meadow' };
  for (let i = 0; i < 6; i++) Music.sense();
  assert.ok(Music.m.sanct > .8 && Music.m.storm < .05, `Music.sense detects biophilic park sanctuary (${Music.m.sanct.toFixed(2)})`);

  Life.hourOf = () => 23; Settle.at = () => null; Wx.storm = .9;
  for (let i = 0; i < 6; i++) Music.sense();
  assert.ok(Music.m.glow > .7 && Music.m.storm > .75, `Music.sense detects glowing night glade (${Music.m.glow.toFixed(2)}) & Wx.storm (${Music.m.storm.toFixed(2)})`);

  for (const [label, mood] of [
    ['sanctuary', { home: 0, night: 0, fly: 0, town: 1, sanct: 1, glow: 0, storm: 0, bio: 'meadow' }],
    ['night-glade', { home: 0, night: 1, fly: 0, town: 0, sanct: .6, glow: .95, storm: 0, bio: 'sakura' }],
    ['storm', { home: 0, night: .4, fly: 0, town: 0, sanct: 0, glow: 0, storm: .95, bio: 'meadow' }],
  ]) {
    const a = await Music.render(1.6, mood, 20261205, 4);
    const b = await Music.render(1.6, mood, 20261205, 4);
    const mL = measurePCM(a.getChannelData(0), `Music:${label}:L`);
    const mR = measurePCM(a.getChannelData(1), `Music:${label}:R`);
    assert.ok(mL.pk > .005 && mL.pk <= 1.0 && mR.pk > .005 && mR.pk <= 1.0, `Music.render (${label}) clean stereo peak`);
    assert.deepEqual(Array.from(a.getChannelData(0)), Array.from(b.getChannelData(0)), `Music.render (${label}) deterministic`);
  }
  console.log('✓ Music.render pure determinism, non-clipping PCM & sanctuary/glade/storm sensing verified');
}

// ---- 5. Brand icons (32, 192, 512) PNG structure & visual richness + src/index.html metadata ----
function inspectPng(relPath, wantSize, wantOpaque) {
  const buf = fs.readFileSync(path.join(ROOT, relPath));
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${relPath}: PNG signature`);
  let off = 8, w = 0, h = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.subarray(off + 4, off + 8).toString('ascii');
    const data = buf.subarray(off + 8, off + 8 + len), crc = buf.readUInt32BE(off + 8 + len);
    assert.equal(zlib.crc32(buf.subarray(off + 4, off + 8 + len)) >>> 0, crc, `${relPath}: valid CRC for ${type}`);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  assert.equal(w, wantSize, `${relPath}: width ${wantSize}`);
  assert.equal(h, wantSize, `${relPath}: height ${wantSize}`);
  assert.equal(bitDepth, 8, `${relPath}: 8-bit`);
  assert.equal(colorType, 6, `${relPath}: RGBA`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = wantSize * 4 + 1;
  assert.equal(raw.length, stride * wantSize, `${relPath}: scanline buffer size`);

  const colors = new Set();
  let warmGlow = 0, redRoof = 0, lushGreen = 0, skyWater = 0, cornerAlpha = raw[4];
  for (let y = 0; y < wantSize; y++) {
    const row = y * stride;
    assert.equal(raw[row], 0, `${relPath}: filter byte`);
    for (let x = 0; x < wantSize; x++) {
      const o = row + 1 + x * 4, r = raw[o], g = raw[o + 1], b = raw[o + 2], a = raw[o + 3];
      if (a > 200) {
        colors.add((r << 16) | (g << 8) | b);
        if (r > 215 && g > 175 && b < 165) warmGlow++;
        if (r > 165 && g < 105 && b < 90) redRoof++;
        if (g > 135 && g > r * 1.2 && g > b * 1.15) lushGreen++;
        if (b > 130 && b > r * 1.3) skyWater++;
      }
    }
  }
  assert.ok(colors.size >= (wantSize === 32 ? 120 : 1200), `${relPath}: rich shading detail (${colors.size} colors)`);
  assert.ok(warmGlow > 0 && redRoof > 0 && lushGreen > 0 && skyWater > 0, `${relPath}: contains cottage roof, warm windows, green island & blue water/sky`);
  if (wantOpaque) assert.equal(cornerAlpha, 255, `${relPath}: opaque corners for iOS touch icon`);
  else assert.equal(cornerAlpha, 0, `${relPath}: rounded-squircle transparent corner`);
}

inspectPng('assets/icon-32.png', 32, false);
inspectPng('apple-touch-icon.png', 192, true);
inspectPng('icon-512.png', 512, false);

const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
assert.ok(!html.includes('170+ items'), 'src/index.html no longer says 170+ items');
assert.equal((html.match(/1,180\+ items/g) || []).length, 2, 'src/index.html names 1,180+ items in description and og:description');
assert.ok(html.includes('href="data:image/png;base64,/*ICON*/"'), 'src/index.html preserves inline base64 icon placeholder');
assert.ok(html.includes('href="icon-512.png"') && html.includes('href="apple-touch-icon.png"'), 'src/index.html links icon-512.png and apple-touch-icon.png');
console.log('✓ Brand PNG icons (32, 192, 512) & src/index.html metadata verified');
