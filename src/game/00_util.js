// ---------- утилиты ----------
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const now = () => performance.now();

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// удобная обёртка над ГСЧ
function RNG(seed) {
  const r = mulberry(seed);
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.range = (a, b) => a + r() * (b - a);
  r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
  return r;
}
const hex2rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgb2hex = (r, g, b) => '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const store = {
  get(k, d) { try { const v = localStorage.getItem('hsh.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hsh.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('hsh.' + k); } catch (e) {} },
};

let toastT = 0;
function toast(msg, ms) {
  let t = $('#toast');
  if (!t) { t = el('<div id="toast" class="toast"></div>'); $('#ui').appendChild(t); }
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms || 1800);
}

// ---------- матрицы 4x4 (column-major) ----------
const M4T = new Float32Array(16);
const M4 = {
  create() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  persp(o, fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2); o.fill(0);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
  },
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      M4T[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      M4T[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      M4T[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      M4T[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    o.set(M4T); return o;
  },
  // видовая матрица: глаз + единичный вектор взгляда, up = +Y
  view(o, ex, ey, ez, fx, fy, fz) {
    let sx = -fz, sz = fx; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
    const ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
    o[0] = sx; o[4] = 0; o[8] = sz; o[12] = -(sx * ex + sz * ez);
    o[1] = ux; o[5] = uy; o[9] = uz; o[13] = -(ux * ex + uy * ey + uz * ez);
    o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * ex + fy * ey + fz * ez;
    o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1; return o;
  },
  // трансформация точки (w=1)
  tp(m, x, y, z) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
  },
};

// ---------- язык интерфейса: ru / en (по умолчанию — по языку браузера, выбор запоминается) ----------
const LANG = (() => { const s = store.get('lang'); return s === 'ru' || s === 'en' ? s : /^(ru|uk|be|kk)/i.test(navigator.language || '') ? 'ru' : 'en'; })();
const LI = LANG === 'ru' ? 0 : 1;
const tr = (ru, en) => LI ? en : ru;
document.documentElement.lang = LANG;
