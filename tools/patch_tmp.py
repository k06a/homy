def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:70])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

# --- предметы: карта высот (чтобы ставить вещи на столы без зазора) и визуальное смещение по высоте ---
patch('src/game/62_items.js', [
    ("""  const mask = new Uint8Array(cw * ch * cd), parts = [], sums = meta.slots.map(() => [0, 0, 0, 0]);""",
     """  const mask = new Uint8Array(cw * ch * cd), hmap = new Uint8Array(cw * cd), parts = [], sums = meta.slots.map(() => [0, 0, 0, 0]);"""),
    ("""      if (!p.a) { mask[(((y + p.o[1]) >> 2) * cd + ((z + p.o[2]) >> 2)) * cw + ((x + p.o[0]) >> 2)] = 1; any = true; }""",
     """      if (!p.a) {
        mask[(((y + p.o[1]) >> 2) * cd + ((z + p.o[2]) >> 2)) * cw + ((x + p.o[0]) >> 2)] = 1; any = true;
        const hq = ((z + p.o[2]) >> 2) * cw + ((x + p.o[0]) >> 2); if (y + p.o[1] + 1 > hmap[hq]) hmap[hq] = y + p.o[1] + 1;
      }"""),
    ("""it.model = { mesh, parts, cw, ch, cd, mask, size: meta.size,""",
     """it.model = { mesh, parts, cw, ch, cd, mask, hmap, size: meta.size,"""),
    ("""function instMatrix(M, it, x, y, z, r) {
  const m = it.model; M.fill(0); M[5] = .25; M[15] = 1; M[13] = y;""",
     """function instMatrix(M, it, x, y, z, r, vo) {
  const m = it.model; M.fill(0); M[5] = .25; M[15] = 1; M[13] = y + (vo || 0) / 4;"""),
    ("""function makeInst(it, x, y, z, r, slots) {
  const inst = { it, id: it.id, x, y, z, r, slots: slots ? slots.map(s => s.slice()) : defSlots(it), cols: new Float32Array(48), mats: new Float32Array(16), M: M4.create(), open: 0 };
  instMatrix(inst.M, it, x, y, z, r); instColors(inst); return inst;
}""",
     """function makeInst(it, x, y, z, r, slots, vo) {
  const inst = { it, id: it.id, x, y, z, r, vo: vo || 0, slots: slots ? slots.map(s => s.slice()) : defSlots(it), cols: new Float32Array(48), mats: new Float32Array(16), M: M4.create(), open: 0 };
  instMatrix(inst.M, it, x, y, z, r, inst.vo); instColors(inst); return inst;
}
// высота верхней поверхности предмета (в вокселях от нуля мира) над клеткой (X, Z)
function topVoxel(inst, X, Z) {
  const m = inst.it.model, dx = X - inst.x, dz = Z - inst.z, r = inst.r;
  const i = r === 0 ? dx : r === 1 ? dz : r === 2 ? m.cw - 1 - dx : m.cw - 1 - dz, k = r === 0 ? dz : r === 1 ? m.cd - 1 - dx : r === 2 ? m.cd - 1 - dz : dx;
  if (i < 0 || k < 0 || i >= m.cw || k >= m.cd) return -1;
  return inst.y * 4 + m.hmap[k * m.cw + i] + inst.vo;
}"""),
])

patch('src/game/70_walk.js', [
    ("""    if (!g.inst) g.inst = makeInst(it, x, y, z, r, g.slots);
    else if (g.inst.x !== x || g.inst.y !== y || g.inst.z !== z || g.inst.r !== r) { g.inst.x = x; g.inst.y = y; g.inst.z = z; g.inst.r = r; instMatrix(g.inst.M, it, x, y, z, r); }""",
     """    // ставим на мебель — опускаем до её реальной поверхности (стол 75 см, а клетка 20 см)
    let vo = 0;
    if (h.ny > 0 && h.inst && !g.off[1]) { const sup = w.insts[h.inst - 1]; if (sup) { const tv = topVoxel(sup, h.x, h.z) - y * 4; if (tv < 0 && tv > -4) vo = tv; } }
    if (!g.inst) g.inst = makeInst(it, x, y, z, r, g.slots, vo);
    else if (g.inst.x !== x || g.inst.y !== y || g.inst.z !== z || g.inst.r !== r || g.inst.vo !== vo) { g.inst.x = x; g.inst.y = y; g.inst.z = z; g.inst.r = r; g.inst.vo = vo; instMatrix(g.inst.M, it, x, y, z, r, vo); }"""),
    ("""    const inst = makeInst(g.it, g.inst.x, g.inst.y, g.inst.z, g.inst.r, g.slots); Walk.w.addInst(inst);""",
     """    const inst = makeInst(g.it, g.inst.x, g.inst.y, g.inst.z, g.inst.r, g.slots, g.inst.vo); Walk.w.addInst(inst);"""),
    ("""if (it.state === 2) w.addInst(makeInst(it, s[1], s[2], s[3], s[4], s[5])); return false;""",
     """if (it.state === 2) w.addInst(makeInst(it, s[1], s[2], s[3], s[4], s[5], s[6])); return false;"""),
    ("""    for (const i of w.insts) if (i) insts.push([i.id, i.x, i.y, i.z, i.r, i.slots]);
    if (g && g.moving) { const i = g.moving; insts.push([i.id, i.x, i.y, i.z, i.r, i.slots]); }""",
     """    for (const i of w.insts) if (i) insts.push([i.id, i.x, i.y, i.z, i.r, i.slots, i.vo]);
    if (g && g.moving) { const i = g.moving; insts.push([i.id, i.x, i.y, i.z, i.r, i.slots, i.vo]); }"""),
])
print('patched')
