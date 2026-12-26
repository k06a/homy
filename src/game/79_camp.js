// ---------- camping: a caravan or a teardrop camper that stands still makes camp ----------
// The trailers of build/items/71_camp.mjs stand in the world as furniture when nothing pulls them (a car brings them on its ball hitch,
// 78_hitch.js, and leaves them where it unhitches). A tap in the 👆 mode on one makes camp: its door opens and the step comes out
// (inst.use, the parts of the model; Use glides it and keeps it in the save), and two pieces of furniture are put down on its door side:
// the camp set (an awning hooked onto the wall over a rug, a table with a lantern, two camping chairs one sits in) and a fire pit
// further out. Another tap packs the camp up; so does hitching the trailer up again. Nothing else is stored: the camp is ordinary
// furniture that stands where the trailer's door side says it does, found again by its place.
const CAMP = {
  ids: { caravan: { door: [3, 56] }, camper: { door: [4, 41] } },   // the door side (model x of the wall) and the middle of the door (model z)
  gap: 4,    // voxels between the camp set and the fire pit
  water: 40,   // cells: water this near is "by the water"
};
const Camp = {
  is(i) { return !!(i && CAMP.ids[i.id]); },
  yaw(i) { return -(i.r * 2 + (i.h ? 1 : 0)) * Math.PI / 4; },
  // the world point [x, z] of model point (lx, lz) of a piece of furniture (voxels; the model turned the way Drive.adopt turns it)
  at(i, lx, lz) {
    const s = i.it.model.size, y = this.yaw(i), c = Math.cos(y), sn = Math.sin(y), ox = (lx - s[0] / 2) / 4, oz = (lz - s[2] / 2) / 4;
    return [i.x + i.d[0] / 2 + ox * c + oz * sn, i.z + i.d[2] / 2 - ox * sn + oz * c];
  },
  // where the camp set and the fire pit of a trailer go: [item, min corner x, z] each, turned like the trailer
  spots(i) {
    const D = CAMP.ids[i.id].door, out = [];
    for (const [id, off] of [['camp_set', 22], ['fire_pit', 44 + CAMP.gap + 10]]) {
      const it = Lib.byId[id]; if (!it) return null; const [x, z] = this.at(i, D[0] - off, D[1]), d = instDims(it, i.r, i.h);
      out.push([it, Math.round(x - d[0] / 2), Math.round(z - d[2] / 2)]);
    }
    return out;
  },
  // the pieces of a camp standing at their places (a step either way: ground that is not quite level)
  found(i) {
    const S = this.spots(i); if (!S) return [];
    return S.map(([it, x, z]) => Walk.w.insts.find(q => q && q.id === it.id && Math.abs(q.x - x) <= 1 && Math.abs(q.z - z) <= 1 && Math.abs(q.y - i.y) <= 3)).filter(Boolean);
  },
  // make camp: both pieces where there is room (each on the ground under it, within a step of the trailer), the door opens
  pitch(i) {
    const w = Walk.w, S = this.spots(i); if (!S) return false; const put = [];
    for (const [it, x, z] of S) {
      let ok = null; const d = instDims(it, i.r, i.h); for (const dy of [0, 1, -1, 2, -2]) if (w.canPlace(it, x, i.y + dy, z, i.r, 0, i.h) && !Occ.carIn(x, i.y + dy, z, d[0], d[1], d[2])) { ok = i.y + dy; break; }
      if (ok == null) return false; put.push([it, x, ok, z]);
    }
    for (const [it, x, y, z] of put) w.addInst(makeInst(it, x, y, z, i.r, null, 0, i.h));
    Use.set(i, 1); Save.touch(); return true;
  },
  // pack up: the pieces go, the door shuts
  pack(i) { for (const q of this.found(i)) Walk.w.removeInst(q); Use.set(i, 0); Save.touch(); },
  // water near the trailer: the lake it camps by
  wet(i) {
    const w = Walk.w, cx = i.x + i.d[0] / 2, cz = i.z + i.d[2] / 2;
    for (let r = 4; r <= CAMP.water; r += 4) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = Math.floor(cx + Math.sin(a) * r), z = Math.floor(cz + Math.cos(a) * r);
      for (let y = Math.floor(i.y) + 1; y > i.y - 6; y--) { const id = w.get(x, y, z); if (id && w.transp[id] === 2) return true; if (id && w.solid(x, y, z)) break; } }
    return false;
  },
  // the tap (78_use.js hands it over)
  tap(i) {
    if (i.on) { this.pack(i); Sfx.play('swish', i); toast(tr('⛺ Лагерь свёрнут', '⛺ The camp is packed up'), 1800); return; }
    if (!this.pitch(i)) { Sfx.play('err'); toast(tr('⛺ У двери нет места для лагеря', '⛺ No room for a camp by the door'), 2200); return; }
    Sfx.play('door', i); toast(this.wet(i) ? tr('⛺ Лагерь у воды разбит: тент, стулья, костёр', '⛺ Camp by the water: the awning, the chairs, the fire') : tr('⛺ Лагерь разбит: тент, стулья, костёр', '⛺ Camp is made: the awning, the chairs, the fire'), 2600);
  },
};
