// ---------- start screen: house options ----------
const DEFAULTS = { type: 'any', floors: 2, beds: 3, baths: 2, size: 1, garage: 0, garden: 2, pool: 1, trees: 1, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', furnish: 1, site: 'any', biome: 'any', town: 1, pets: 2 };
const OPTS = [
  { h: tr('🏠 Дом', '🏠 House') },
  { k: 'type', e: '🏘️', n: tr('Тип дома', 'House type'), t: 'seg', v: [['any', '🎲']].concat(HTYPE_IDS.map(k => [k, HTYPES[k].e])) },
  { k: 'floors', e: '🏢', n: tr('Этажи', 'Floors'), t: 'seg', v: [[1, '1'], [2, '2'], [3, '3']] },
  { k: 'beds', e: '🛏️', n: tr('Спальни', 'Bedrooms'), t: 'num', min: 1, max: 6 },
  { k: 'baths', e: '🛁', n: tr('Ванные', 'Bathrooms'), t: 'num', min: 1, max: 3 },
  { k: 'size', e: '📐', n: tr('Комнаты', 'Rooms'), t: 'seg', v: [[0, tr('уютные', 'cosy')], [1, tr('средние', 'medium')], [2, tr('большие', 'large')]] },
  { k: 'garage', e: '🚗', n: tr('Гараж', 'Garage'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'roof', e: '🏠', n: tr('Крыша', 'Roof'), t: 'seg', v: [['any', '🎲'], ['flat', '▬'], ['gable', '⛺'], ['hip', '🔺']] },
  { k: 'style', e: '🎨', n: tr('Стены', 'Walls'), t: 'seg', v: [['any', '🎲'], ['brick', '🧱'], ['modern', '⬜'], ['wood', '🪵'], ['stone', '🪨']] },
  { k: 'furnish', e: '🪑', n: tr('Мебель', 'Furniture'), t: 'seg', v: [[0, tr('🚫 пусто', '🚫 empty')], [1, tr('✅ базовая', '✅ basic')]] },
  { h: tr('🌳 Участок', '🌳 Lot') },
  { k: 'garden', e: '🌳', n: tr('Сад', 'Garden'), t: 'seg', v: [[0, '🚫'], [1, tr('🌱 мал.', '🌱 small')], [2, tr('🌳 большой', '🌳 large')]] },
  { k: 'pool', e: '🏊', n: tr('Бассейн', 'Pool'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'trees', e: '🌲', n: tr('Деревья', 'Trees'), t: 'seg', v: [[0, '🚫'], [1, tr('мало', 'few')], [2, tr('много', 'many')]] },
  { k: 'flowers', e: '🌷', n: tr('Клумбы', 'Flower beds'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'terrace', e: '⛱️', n: tr('Терраса', 'Terrace'), t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'fence', e: '🚧', n: tr('Забор', 'Fence'), t: 'seg', v: [[0, '🚫'], [1, '🪵'], [2, '🌿']] },
  { h: tr('🌍 Мир вокруг', '🌍 The world around') },
  { k: 'site', e: '📍', n: tr('Место', 'Location'), t: 'seg', v: [['any', '🎲']].concat(SITES.map(k => [k, SITE_UI[k][0]])) },
  { k: 'biome', e: '🌦️', n: tr('Природа', 'Nature'), t: 'seg', v: [['any', '🎲']].concat(BIOMES.slice(0, 6).map(k => [k, BIOME_UI[k][0]])) },
  { k: 'town', e: '🏘️', n: tr('Соседи', 'Neighbours'), t: 'seg', v: [[0, '🚫'], [1, tr('есть', 'some')], [2, tr('много', 'many')]] },
  { k: 'pets', e: '🐾', n: tr('Животные', 'Animals'), t: 'seg', v: [[0, '🚫'], [1, tr('🐕 свои', '🐕 pets')], [2, tr('🦌 и дикие', '🦌 + wild')]] },
];
// label of the chosen option (for emoji options): house type, location, nature
const OPT_NAME = { type: v => HTYPES[v] && HTYPES[v].n, site: v => SITE_UI[v] && SITE_UI[v][1], biome: v => BIOME_UI[v] && BIOME_UI[v][1] };
const P = Object.assign({}, DEFAULTS, store.get('params', {}));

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
    if (!SITES.includes(PP.site)) PP.site = SITES[Math.floor(hash2(seed, 1, 5) * SITES.length)];
    if (BIO[PP.biome] == null) PP.biome = hash2(seed, 2, 5) < .4 ? 'meadow' : BIOMES[Math.floor(hash2(seed, 3, 5) * 6)];
    d.plan = genPlan(PP, seed, (seed >>> 8) & 3); d.world = buildHouse(d.plan, PP); d.world.markAll(); d.cut = 0; Picker.labels(d); this.cutUI();
    // the world around the lot: the same seed and world options as in the game (a hole is left for the lot, which is drawn on its own)
    if (d.land) d.land.free();
    d.land = new Land(seed | 0, d.world, null, { site: PP.site, biome: PP.biome, town: PP.town, pets: 1, bx: d.world.meta.back, hole: true }); d.land.fogR = 420;
    store.set('pv', { seed: d.seed, v }); const si = $('.seedin', this.root); if (si && document.activeElement !== si) si.value = seed;
    const T = HTYPES[d.plan.type], S = SITE_UI[PP.site], B = BIOME_UI[PP.biome];
    $('.pvname', this.root).innerHTML = `<b>${tr('Вариант', 'Variant')} ${v + 1}/${NVAR}</b> · ${T.e} ${T.n} · ${d.plan.area} ${tr('м²', 'm²')}<br>${S[0]} ${S[1]} · ${B[0]} ${B[1]}`;
    $$('.vars i', this.root).forEach((c, i) => { c.className = i === v ? 'on' : i < v ? 'lo' : ''; c.textContent = i + 1; });
  },
  setVar(v) { const d = this.demo; v = clamp(v, 0, NVAR - 1); if (v === d.v) return; d.v = v; Sfx.play('ui'); this.regenT = now() + 40; $$('.vars i', this.root).forEach((c, i) => { c.className = i === v ? 'on' : i < v ? 'lo' : ''; c.textContent = i + 1; }); },
  // 🎲 random house, lot and world options (furniture and animals stay) + a new seed
  shuffle() {
    const r = a => a[Math.floor(Math.random() * a.length)], d = this.demo;
    Object.assign(P, { type: r(HTYPE_IDS), floors: r([1, 2, 2, 2, 3]), beds: r([1, 2, 2, 3, 3, 4, 5]), baths: r([1, 1, 2, 2, 3]), size: r([0, 1, 1, 2]), garage: r([0, 0, 1]), roof: 'any', style: 'any',
      garden: r([1, 2, 2]), pool: r([0, 1, 1]), trees: r([1, 1, 2]), flowers: r([0, 1, 1]), terrace: r([0, 1, 1]), fence: r([0, 1, 1, 2]), site: r(SITES), biome: r(BIOMES.slice(0, 6)), town: r([0, 1, 1, 2]) });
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
      else ctl = `<button class="btn sm" data-k="${o.k}" data-d="-1">➖</button><span class="num">${P[o.k]}</span><button class="btn sm" data-k="${o.k}" data-d="1">➕</button>`;
      const nm = OPT_NAME[o.k] ? OPT_NAME[o.k](P[o.k]) || tr('случайно', 'random') : '';
      return `<div class="opt${nm ? ' wide' : ''}"><div class="lab"><i>${o.e}</i><span>${o.n}${nm ? `<small>${nm}</small>` : ''}</span></div><div class="ctl">${ctl}</div></div>`;
    }).join('');
  },
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lang) { if (b.dataset.lang !== LANG) setLang(b.dataset.lang); return; }
    const k = b.dataset.k, a = b.dataset.act, d = this.demo;
    if (k) {
      const o = OPTS.find(o => o.k === k);
      if (o.t === 'num') P[k] = clamp(P[k] + +b.dataset.d, o.min, o.max);
      else { const v = b.dataset.v; P[k] = isNaN(+v) ? v : +v; }
      store.set('params', P); this.render(); this.regenT = now() + 350; return;
    }
    if (a === 'gen') Game.play();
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
