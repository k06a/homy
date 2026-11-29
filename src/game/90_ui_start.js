// ---------- start screen: house options ----------
// floors: 0 — a garden house (always one storey); area / lot — indices into AREA_TICKS / LOT_TICKS;
// site — 'any' (the seed decides) or the list of location features that are on; life — the categories of living creatures that are on
const AREA_TICKS = [60, 80, 120, 160, 240, 320, 480, 640];      // house floor area, m² (exponential ticks)
const LOT_TICKS = [200, 300, 400, 600, 800, 1200, 1600, 2400];  // lot area, m²
const VIEW_TICKS = [80, 120, 160, 240, 320];                    // view distance of the world around the lot on this screen, m
const DEFAULTS = { view: 0, type: 'any', floors: 2, beds: 3, baths: 2, area: 3, garage: 0, lot: 4, pool: 1, trees: 1, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', furnish: 1, site: 'any', biome: 'any', town: 1, life: LIFE.slice() };
const OPTS = [
  { h: tr('🏠 Дом', '🏠 House') },
  { k: 'type', e: '🏘️', n: tr('Тип дома', 'House type'), t: 'seg', v: [['any', '🎲']].concat(HTYPE_IDS.map(k => [k, HTYPES[k].e])) },
  { k: 'floors', e: '🏢', n: tr('Этажи', 'Floors'), t: 'seg', v: [[1, '1'], [2, '2'], [3, '3'], [0, '🛖']] },
  { k: 'area', e: '📐', n: tr('Площадь', 'Floor area'), t: 'rng', v: AREA_TICKS, u: tr('м²', 'm²'), house: 1 },
  { k: 'beds', e: '🛏️', n: tr('Спальни', 'Bedrooms'), t: 'num', min: 1, max: 6, house: 1 },
  { k: 'baths', e: '🛁', n: tr('Ванные', 'Bathrooms'), t: 'num', min: 1, max: 3, house: 1 },
  { k: 'garage', e: '🚗', n: tr('Гараж', 'Garage'), t: 'seg', v: [[0, '🚫'], [1, '✅']], house: 1 },
  { k: 'roof', e: '🏠', n: tr('Крыша', 'Roof'), t: 'seg', v: [['any', '🎲'], ['flat', '▬'], ['gable', '⛺'], ['hip', '🔺']] },
  { k: 'style', e: '🎨', n: tr('Стены', 'Walls'), t: 'seg', v: [['any', '🎲'], ['brick', '🧱'], ['modern', '⬜'], ['wood', '🪵'], ['stone', '🪨']] },
  { k: 'furnish', e: '🪑', n: tr('Мебель', 'Furniture'), t: 'seg', v: [[0, tr('🚫 пусто', '🚫 empty')], [1, tr('✅ базовая', '✅ basic')]] },
  { h: tr('🌳 Участок', '🌳 Lot') },
  { k: 'lot', e: '🌳', n: tr('Участок', 'Lot size'), t: 'rng', v: LOT_TICKS, u: tr('сот.', 'm²'), f: v => LI ? v : v / 100 },
  { k: 'pool', e: '🏊', n: tr('Бассейн', 'Pool'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'trees', e: '🌲', n: tr('Деревья', 'Trees'), t: 'seg', v: [[0, '🚫'], [1, tr('мало', 'few')], [2, tr('много', 'many')]] },
  { k: 'flowers', e: '🌷', n: tr('Клумбы', 'Flower beds'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'terrace', e: '⛱️', n: tr('Терраса', 'Terrace'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'fence', e: '🚧', n: tr('Забор', 'Fence'), t: 'seg', v: [[0, '🚫'], [1, '🪵'], [2, '🌿']] },
  { h: tr('🌍 Мир вокруг', '🌍 The world around') },
  { k: 'site', e: '📍', n: tr('Место', 'Location'), t: 'multi', any: 1, v: SITES.map(k => [k, SITE_UI[k][0], SITE_UI[k][1]]) },
  { k: 'biome', e: '🌦️', n: tr('Природа', 'Nature'), t: 'seg', v: [['any', '🎲']].concat(BIOMES.slice(0, 6).map(k => [k, BIOME_UI[k][0]])) },
  { k: 'town', e: '🏘️', n: tr('Соседи', 'Neighbours'), t: 'seg', v: [[0, '🚫'], [1, tr('есть', 'some')], [2, tr('много', 'many')]] },
  { k: 'life', e: '🐾', n: tr('Существа', 'Creatures'), t: 'multi', v: LIFE.map(k => [k, LIFE_UI[k][0], LIFE_UI[k][1]]) },
  { h: tr('👀 Вид', '👀 View') },
  { k: 'view', e: '🌫️', n: tr('Дальность', 'View distance'), t: 'rng', v: VIEW_TICKS, u: tr('м', 'm'), view: 1, x: () => `<button class="btn sm${Walk.planet ? ' on' : ''}" data-act="planet" title="${tr('Маленькая планета', 'Little planet')}">🌎</button>` },
];
// label of the chosen option (for emoji options): house type, location, nature
const OPT_NAME = { type: v => HTYPES[v] && HTYPES[v].n, biome: v => BIOME_UI[v] && BIOME_UI[v][1], floors: v => v ? ' ' : tr('садовый домик', 'garden house'),
  site: v => v === 'any' ? '' : v.length ? ' ' : tr('чистое поле', 'open field'), life: v => v.length ? ' ' : tr('никого', 'nobody') };
const P = Object.assign({}, DEFAULTS, store.get('params', {}));
// options saved by older versions: one location instead of a list, "garden" and "room size" levels instead of the sliders, "animals" 0..2 instead of the categories
if (P.site !== 'any' && !Array.isArray(P.site)) P.site = SITES.includes(P.site) ? [P.site] : 'any';
if (!Array.isArray(P.life)) P.life = LIFE.slice();
for (const k of ['area', 'lot']) P[k] = clamp(P[k] | 0, 0, 7);
P.view = clamp(P.view | 0, 0, VIEW_TICKS.length - 1);
delete P.garden; delete P.size; delete P.pets;

// Start screen: the options on the left, on the right a live house built from them. The slider browses the house and lot variants,
// 🎲 shuffles the options, 🔄 regenerates all the variants, the vertical bar cuts the house floor by floor, "Create" takes you right into the house on the screen.
// Around the lot the preview also grows the world from the same seed.
const NVAR = 12;
// seed from user input: digits are used as is (mod 2^32), any other text is hashed (FNV-1a); empty → null
function parseSeed(t) {
  t = String(t || '').trim(); if (!t) return null;
  if (/^\d+$/.test(t)) return Number(BigInt(t) % 4294967296n);
  let h = 0x811c9dc5; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0;
}
const UIStart = {
  root: null, PP: null, regenT: 0,
  show() {
    if (!this.root) {
      this.root = el(`<div id="start"><div class="pvw"><div class="lbls"></div><div class="pvname"></div>
        <div class="pvbar"><button class="btn sm" data-act="var-">◀</button><div class="vars">${'<i></i>'.repeat(NVAR)}</div><button class="btn sm" data-act="var+">▶</button><button class="btn sm" data-act="regen" title="${tr('Новые варианты', 'Regenerate')}">🔄</button></div><div class="cutbar"></div></div><div class="card px">
        <div class="hrow"><h1>🏡 Homy</h1><button class="btn sm" data-act="shuffle">🎲</button><div class="lang"><button class="btn sm${LI ? '' : ' on'}" data-lang="ru">RU</button><button class="btn sm${LI ? ' on' : ''}" data-lang="en">EN</button></div></div>
        <div class="sub">${tr('Настрой дом, жми 🎲 или листай варианты под домом 👉', 'Set the options, hit 🎲 or browse the variants under the house 👉')}</div>
        <div class="seedrow"><span>🌱 ${tr('Сид мира', 'World seed')}</span><input class="seedin" type="text" inputmode="numeric" maxlength="24" spellcheck="false" autocomplete="off"><button class="btn sm" data-act="seed">🎲</button></div>
        <div class="opts"></div>
        <div class="foot">
          <div class="libbar" id="libbar"><b></b><span></span></div>
          <button class="btn hidden" data-act="worlds">💾</button><button class="btn hidden" data-act="cont">${tr('▶️ Продолжить', '▶️ Continue')}</button>
          <button class="btn big go" data-act="gen">${tr('🏡 Создать', '🏡 Create')}</button>
        </div></div></div>`);
      $('#ui').appendChild(this.root);
      this.root.addEventListener('click', e => this.click(e));
      // tick sliders (lot size, house area): tap or drag along the ticks
      const opts = $('.opts', this.root); let sdrag = null;
      const slide = e => { const r = sdrag.getBoundingClientRect(), k = sdrag.dataset.rk, n = sdrag.children.length, i = clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1); if (i === P[k]) return; P[k] = i; Sfx.play('ui'); [...sdrag.children].forEach((c, j) => { c.className = j === i ? 'on' : j < i ? 'lo' : ''; }); store.set('params', P); if (k === 'view') { if (this.demo.land) this.demo.land.fogR = VIEW_TICKS[i] * 5; } else this.regenT = now() + 350; };
      opts.addEventListener('pointerdown', e => { const t = e.target.closest('.ticks'); if (!t) return; sdrag = t; t.setPointerCapture(e.pointerId); slide(e); });
      opts.addEventListener('pointermove', e => { if (sdrag) slide(e); });
      for (const ev of ['pointerup', 'pointercancel']) opts.addEventListener(ev, () => { sdrag = null; });
      Lib.onChange(() => this.lib());
      // live preview: the house for the current options, it can be rotated and zoomed
      const v = $('.pvw', this.root), pv = store.get('pv', null);
      this.demo = { seed: pv ? pv.seed | 0 : (Math.random() * 1e9) | 0, v: pv ? clamp(pv.v | 0, 0, NVAR - 1) : 0, world: null, plan: null, yaw: 3.75, pitch: .55, zoom: 1.3, cut: 0, auto: true, cam: new Camera(), view: v, el: v, lbl: [] };
      Picker.bind(v, () => this.demo);
      // discrete variant slider: tap or drag a finger along the ticks
      const bar = $('.pvbar', this.root), vars = $('.vars', this.root); let drag = false;
      const pick = e => { const r = vars.getBoundingClientRect(); this.setVar(Math.floor((e.clientX - r.left) / r.width * NVAR)); };
      for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) bar.addEventListener(ev, e => e.stopPropagation());   // the bar does not rotate the house
      vars.addEventListener('pointerdown', e => { drag = true; vars.setPointerCapture(e.pointerId); pick(e); });
      vars.addEventListener('pointermove', e => { if (drag) pick(e); });
      const up = () => { drag = false; }; vars.addEventListener('pointerup', up); vars.addEventListener('pointercancel', up);
      // seed field: a number or any word (words are hashed); the seed shown is always the seed of the current variant
      const si = $('.seedin', this.root);
      si.addEventListener('change', () => { const v = parseSeed(si.value); if (v == null) { si.value = this.seed(); return; } this.setSeed(v); });
      si.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') si.blur(); });
      // vertical cut bar: the top cell is the whole house, then one cell per floor from the top; tap or drag
      const cb = $('.cutbar', this.root); let cdrag = false;
      const cpick = e => { const d = this.demo; if (!d.plan) return; const r = cb.getBoundingClientRect(), n = d.plan.F + 1, i = clamp(Math.floor((e.clientY - r.top) / r.height * n), 0, n - 1); if (i !== d.cut) { d.cut = i; d.auto = false; Picker.labels(d); this.cutUI(); } };
      for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) cb.addEventListener(ev, e => e.stopPropagation());
      cb.addEventListener('pointerdown', e => { cdrag = true; cb.setPointerCapture(e.pointerId); cpick(e); });
      cb.addEventListener('pointermove', e => { if (cdrag) cpick(e); });
      const cup = () => { cdrag = false; }; cb.addEventListener('pointerup', cup); cb.addEventListener('pointercancel', cup);
    }
    this.regenT = now();
    this.root.classList.remove('hidden');
    this.render(); this.lib();
    this.refresh();
  },
  refresh() { if (!this.root) return; const has = Save.has(); $('[data-act=cont]', this.root).classList.toggle('hidden', !has); $('[data-act=worlds]', this.root).classList.remove('hidden'); },
  hide() { if (this.root) this.root.classList.add('hidden'); const d = this.demo; if (d && d.world) { d.world.free(); d.world = null; } if (d && d.land) { d.land.free(); d.land = null; } },
  // the cut bar: 🏠 = the whole house, then floors from the top down
  cutUI() {
    const d = this.demo, cb = $('.cutbar', this.root); if (!cb || !d.plan) return; const F = d.plan.F;
    cb.innerHTML = Array.from({ length: F + 1 }, (_, i) => `<i class="${i === d.cut ? 'on' : i < d.cut ? 'lo' : ''}">${i ? F - i + 1 : '🏠'}</i>`).join('');
  },
  // the world seed of the current variant: variants are neighbouring seeds, so any variant can be reproduced by typing its seed
  seed() { const d = this.demo; return (d.seed + d.v * 1013) >>> 0; },
  setSeed(v) { const d = this.demo; d.seed = v >>> 0; d.v = 0; d.auto = true; this.build(); },
  // a house variant: everything comes from the seed: the layout, and with "random" options also the house type, location and nature.
  // The same seed then grows the world around the lot (see Game.enter)
  build() {
    const d = this.demo; if (!d) return; this.regenT = 0; if (d.world) d.world.free();
    const v = d.v, seed = this.seed(), PP = this.PP = Object.assign({}, P);
    if (!Array.isArray(PP.site)) PP.site = [SITES[Math.floor(hash2(seed, 1, 5) * SITES.length)]];   // "random": the seed picks one location
    PP.wings = 1;   // the house shape (wings) comes from the seed
    PP.cabin = PP.floors ? 0 : 1; if (PP.cabin) { PP.floors = 1; PP.garage = 0; }
    PP.area = AREA_TICKS[PP.area]; PP.lot = LOT_TICKS[PP.lot];
    if (BIO[PP.biome] == null) PP.biome = hash2(seed, 2, 5) < .4 ? 'meadow' : BIOMES[Math.floor(hash2(seed, 3, 5) * 6)];
    d.plan = genPlan(PP, seed, (seed >>> 8) & 3); d.world = buildHouse(d.plan, PP); PP.garden = d.world.meta.garden; d.world.markAll(); d.cut = 0; Picker.labels(d); this.cutUI();
    // the world around the lot: the same seed and world options as in the game (a hole is left for the lot, which is drawn on its own)
    if (d.land) d.land.free();
    d.land = new Land(seed | 0, d.world, null, { site: PP.site, biome: PP.biome, town: PP.town, life: [], bx: d.world.meta.back, hole: true }); d.land.fogR = VIEW_TICKS[P.view] * 5;
    store.set('pv', { seed: d.seed, v }); const si = $('.seedin', this.root); if (si && document.activeElement !== si) si.value = seed;
    const T = HTYPES[d.plan.type], B = BIOME_UI[PP.biome], sl = siteList(PP.site, seed), lotA = Math.round(d.world.sx * d.world.sz * .04);
    const S = sl.length ? sl.map(k => SITE_UI[k][0] + ' ' + SITE_UI[k][1]).join(' · ') : tr('🌾 Чистое поле', '🌾 Open field');
    $('.pvname', this.root).innerHTML = `<b>${tr('Вариант', 'Variant')} ${v + 1}/${NVAR}</b> · ${d.plan.cabin ? '🛖 ' + tr('Садовый домик', 'Garden house') + ' · ' : ''}${T.e} ${T.n} · ${d.plan.area} ${tr('м²', 'm²')} · ${tr('участок', 'lot')} ${LI ? lotA + ' m²' : (lotA / 100).toFixed(1) + ' сот.'}<br>${S} · ${B[0]} ${B[1]}`;
    $$('.vars i', this.root).forEach((c, i) => { c.className = i === v ? 'on' : i < v ? 'lo' : ''; c.textContent = i + 1; });
  },
  setVar(v) { const d = this.demo; v = clamp(v, 0, NVAR - 1); if (v === d.v) return; d.v = v; Sfx.play('ui'); this.regenT = now() + 40; $$('.vars i', this.root).forEach((c, i) => { c.className = i === v ? 'on' : i < v ? 'lo' : ''; c.textContent = i + 1; }); },
  // 🎲 random house, lot and world options (furniture and creatures stay) + a new seed
  shuffle() {
    const r = a => a[Math.floor(Math.random() * a.length)], d = this.demo;
    const site = SITES.filter(k => Math.random() < (k === 'town' ? .5 : .3));
    Object.assign(P, { type: r(HTYPE_IDS), floors: r([0, 1, 1, 2, 2, 2, 2, 3, 3]), beds: r([1, 2, 2, 3, 3, 4, 5]), baths: r([1, 1, 2, 2, 3]), area: r([0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7]), garage: r([0, 0, 1]), roof: 'any', style: 'any',
      lot: r([1, 2, 3, 3, 4, 4, 5, 5, 6, 7]), pool: r([0, 1, 1]), trees: r([1, 1, 2]), flowers: r([0, 1, 1]), terrace: r([0, 1, 1]), fence: r([0, 1, 1, 2]), site, biome: r(BIOMES.slice(0, 6)), town: r([0, 1, 1, 2]) });
    d.seed = (Math.random() * 1e9) | 0; d.v = 0; d.auto = true; store.set('params', P); this.render(); this.build();
  },
  draw(t, dt) {
    const d = this.demo; if (!d) return;
    if (this.regenT && now() >= this.regenT) this.build();
    Anim.tick(t); Picker.drawCard(d, dt, 10);
  },
  render() {
    $('.opts', this.root).innerHTML = OPTS.map(o => {
      if (o.h) return `<div class="oh">${o.h}</div>`;
      let ctl = '';
      if (o.t === 'seg') ctl = o.v.map(([v, l]) => `<button class="btn sm${P[o.k] == v ? ' on' : ''}" data-k="${o.k}" data-v="${v}">${l}</button>`).join('');
      // independent on/off switches; with `any` the 🎲 leaves the choice to the seed
      else if (o.t === 'multi') ctl = (o.any ? `<button class="btn sm${P[o.k] === 'any' ? ' on' : ''}" data-k="${o.k}" data-v="any">🎲</button>` : '') + o.v.map(([v, l, n]) => `<button class="btn sm${Array.isArray(P[o.k]) && P[o.k].includes(v) ? ' on' : ''}" data-k="${o.k}" data-v="${v}" title="${n}">${l}</button>`).join('');
      // a discrete slider: one cell per tick, tap or drag along it (see slide())
      else if (o.t === 'rng') ctl = `<div class="ticks" data-rk="${o.k}">${o.v.map((v, i) => `<i class="${i === P[o.k] ? 'on' : i < P[o.k] ? 'lo' : ''}">${o.f ? o.f(v) : v}</i>`).join('')}</div><span class="tu">${o.u}</span>${o.x ? o.x() : ''}`;
      else ctl = `<button class="btn sm" data-k="${o.k}" data-d="-1">➖</button><span class="num">${P[o.k]}</span><button class="btn sm" data-k="${o.k}" data-d="1">➕</button>`;
      let nm = OPT_NAME[o.k] ? OPT_NAME[o.k](P[o.k]) || tr('случайно', 'random') : '';
      nm = nm.trim();
      return `<div class="opt${nm || o.t === 'multi' || o.t === 'rng' ? ' wide' : ''}${o.house && !P.floors ? ' dis' : ''}"><div class="lab"><i>${o.e}</i><span>${o.n}${nm ? `<small>${nm}</small>` : ''}</span></div><div class="ctl">${ctl}</div></div>`;
    }).join('');
  },
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lang) { if (b.dataset.lang !== LANG) setLang(b.dataset.lang); return; }
    const k = b.dataset.k, a = b.dataset.act, d = this.demo;
    if (k) {
      const o = OPTS.find(o => o.k === k);
      if (o.t === 'num') P[k] = clamp(P[k] + +b.dataset.d, o.min, o.max);
      else if (o.t === 'multi') { const v = b.dataset.v, a = Array.isArray(P[k]) ? P[k] : []; P[k] = v === 'any' ? 'any' : o.v.map(x => x[0]).filter(x => (x === v) !== a.includes(x)); }
      else { const v = b.dataset.v; P[k] = isNaN(+v) ? v : +v; }
      store.set('params', P); this.render(); this.regenT = now() + 350; return;
    }
    if (a === 'planet') { Walk.planet = Walk.planet ? 0 : 1; store.set('planet', Walk.planet); Sfx.play('ui'); this.render(); }
    else if (a === 'gen') Game.play();
    else if (a === 'cont') Game.resume();
    else if (a === 'worlds') Worlds.open();
    else if (a === 'shuffle') { Sfx.init(); Sfx.play('ok'); this.shuffle(); }
    else if (a === 'seed') { Sfx.play('ui'); this.setSeed((Math.random() * 4294967296) >>> 0); }
    else if (a === 'var-' || a === 'var+') this.setVar((d.v + (a === 'var+' ? 1 : NVAR - 1)) % NVAR);
    else if (a === 'regen') { Sfx.play('ok'); d.seed = (Math.random() * 4294967296) >>> 0; d.auto = true; this.build(); }   // 🔄 new seeds for all the variants, the options stay
  },
  lib() {
    const bar = $('#libbar', this.root); if (!bar) return;
    $('b', bar).style.width = (Lib.frac() * 100).toFixed(1) + '%';
    $('span', bar).textContent = Lib.loaded >= Lib.total && Lib.done ? `${tr('📦 Библиотека', '📦 Library')}: ${Lib.total} ${tr('предметов', 'items')} ✓` : `${tr('📦 Библиотека', '📦 Library')}: ${Lib.loaded}/${Lib.total}…`;
  },
};
