// ---------- освещение: дневной свет через окна и проёмы + лампы. Считается по сетке порциями, хранится в 3D-текстуре (R — небо, G — лампы) ----------
const LightTex = {
  def: null,
  make(w, h, d, data) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, w, h, d, 0, gl.RG, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    return t;
  },
  // привязать свет мира к основному шейдеру (или «всё светло», если света ещё нет)
  bind(w, mix) {
    const u = PM.u, ok = w && w.ltTex && mix !== 0;
    if (!this.def) this.def = this.make(1, 1, 1, new Uint8Array([255, 0]));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, ok ? w.ltTex : this.def); gl.uniform1i(u.uLight, 2);
    if (ok) gl.uniform3f(u.uLSize, w.sx, w.sy, w.sz); else gl.uniform3f(u.uLSize, 1, 1, 1);
    gl.uniform1f(u.uLMix, ok ? 1 : 0); gl.activeTexture(gl.TEXTURE0);
  },
};
const SKY_STEP = 8, LAMP_STEP = 12;
World.prototype.lightStart = function () {
  const n = this.blk.length, L = this.ltW || (this.ltW = new Uint8Array(n * 2)); L.fill(0);
  const sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = this.transp;
  const H = this.ltH || (this.ltH = new Int16Array(sxz)), bk = []; for (let i = 0; i < 256; i++) bk.push([]);
  // прямой свет неба по столбцам сверху вниз
  for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    let v = 255, y = sy - 1; const c = z * sx + x;
    for (; y >= 0 && v > 0; y--) { const i = y * sxz + c, id = blk[i]; if (id) { const t = tr[id]; if (!t) break; if (t === 2) v = Math.max(0, v - 30); } L[i * 2] = v; }
    H[c] = y;
  }
  // затравка: освещённые клетки рядом с затенёнными столбцами
  for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    const c = z * sx + x, h = H[c];
    let top = h; if (x > 0 && H[c - 1] > top) top = H[c - 1]; if (x < sx - 1 && H[c + 1] > top) top = H[c + 1]; if (z > 0 && H[c - sx] > top) top = H[c - sx]; if (z < sz - 1 && H[c + sx] > top) top = H[c + sx];
    for (let y = h + 1; y <= top + 1 && y < sy; y++) { const i = y * sxz + c, v = L[i * 2]; if (v > SKY_STEP) bk[v].push(i); }
  }
  this.ltJob = { ch: 0, step: SKY_STEP, lv: 255, i: 0, bk };
  this.ltDirty = false;
};
World.prototype.lightLamps = function () {
  const sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = this.transp, L = this.ltW;
  const bk = []; for (let i = 0; i < 256; i++) bk.push([]);
  const seed = (x, y, z) => { if (!this.inb(x, y, z)) return; const i = y * sxz + z * sx + x, id = blk[i]; if (id && !tr[id]) return; if (L[i * 2 + 1] < 255) { L[i * 2 + 1] = 255; bk[255].push(i); } };
  // светящиеся блоки
  const glow = []; for (let id = 1; id < this.pal.length; id++) if (this.pm[id] === MAT.glow) glow[id] = 1;
  if (glow.length) for (let i = 0, n = blk.length; i < n; i++) if (glow[blk[i]]) {
    const x = i % sx, r = (i - x) / sx, z = r % sz, y = (r - z) / sz;
    seed(x - 1, y, z); seed(x + 1, y, z); seed(x, y - 1, z); seed(x, y + 1, z); seed(x, y, z - 1); seed(x, y, z + 1);
  }
  // лампы-предметы: слоты с материалом «свет»
  for (const inst of this.insts) if (inst) {
    const sc = inst.it.model.slotC, M = inst.M;
    for (let s = 0; s < inst.slots.length; s++) if (inst.mats[s] === MAT.glow && sc[s]) {
      const c = sc[s], x = Math.floor(M[0] * c[0] + M[4] * c[1] + M[8] * c[2] + M[12]), y = Math.floor(M[1] * c[0] + M[5] * c[1] + M[9] * c[2] + M[13]), z = Math.floor(M[2] * c[0] + M[6] * c[1] + M[10] * c[2] + M[14]);
      seed(x, y, z); seed(x, y - 1, z);
    }
  }
  this.ltJob = { ch: 1, step: LAMP_STEP, lv: 255, i: 0, bk };
};
// шаг расчёта в пределах бюджета времени; возвращает true, когда свет полностью обновлён
World.prototype.lightTick = function (ms) {
  if (!this.ltJob) { if (!this.ltDirty) return true; this.lightStart(); }
  const t0 = now(), sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = this.transp, L = this.ltW;
  for (;;) {
    const job = this.ltJob, ch = job.ch, step = job.step, bk = job.bk; let cnt = 0;
    while (job.lv > step) {
      const b = bk[job.lv], lv = job.lv, nv = lv - step;
      while (job.i < b.length) {
        const i = b[job.i++]; if (L[i * 2 + ch] !== lv) continue;
        const x = i % sx, r = (i - x) / sx, z = r % sz, y = (r - z) / sz;
        for (let k = 0; k < 6; k++) {
          let j;
          if (k === 0) { if (x === 0) continue; j = i - 1; } else if (k === 1) { if (x === sx - 1) continue; j = i + 1; }
          else if (k === 2) { if (z === 0) continue; j = i - sx; } else if (k === 3) { if (z === sz - 1) continue; j = i + sx; }
          else if (k === 4) { if (y === 0) continue; j = i - sxz; } else { if (y === sy - 1) continue; j = i + sxz; }
          const id = blk[j]; let v = nv;
          if (id) { const t = tr[id]; if (!t) continue; if (t === 2) v -= 20; }
          if (v > 0 && L[j * 2 + ch] < v) { L[j * 2 + ch] = v; bk[v].push(j); }
        }
        if ((++cnt & 2047) === 0 && now() - t0 > ms) return false;
      }
      bk[lv] = null; job.lv--; job.i = 0;
    }
    if (ch === 0) { this.lightLamps(); continue; }
    break;
  }
  // готово — в текстуру
  this.ltJob = null;
  if (!this.ltTex) this.ltTex = LightTex.make(sx, sz, sy, L);
  else { gl.bindTexture(gl.TEXTURE_3D, this.ltTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, sx, sz, sy, gl.RG, gl.UNSIGNED_BYTE, L); }
  return !this.ltDirty;
};
