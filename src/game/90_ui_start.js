// ---------- start screen: the generator options ----------
// One rule per kind of choice: "one of several" is a row of buttons (🎲 leaves it to the seed), "how much" is a slider or a counter,
// "is it there" is a row of independent on/off switches. Sections go from the inside out: the house, the lot, the world around it.
// The world section carries the same names and controls as the ☰ menu of the game (70_walk.js).
// area / lot — indices into AREA_TICKS / LOT_TICKS; extras, yard, water, outs, life — lists of what is on;
// site — 'any' (the seed picks a combination) or the list of location features that are on
const AREA_TICKS = [60, 80, 120, 160, 240, 320, 480, 640];      // house floor area, m² (exponential ticks)
const LOT_TICKS = [200, 300, 400, 600, 800, 1200, 1600, 2400];  // lot area, m²
const EXTRAS = { garage: ['🚗', tr('гараж', 'garage')], furnish: ['🪑', tr('мебель', 'furniture')] };
const YARD = { terrace: ['⛱️', tr('терраса', 'terrace')], flowers: ['🌷', tr('клумбы', 'flower beds')] };
const WATER = { pool: ['🏊', tr('бассейн', 'pool')], pond: ['🪷', tr('пруд', 'pond')] };
const OUTS = { shed: ['🛖', tr('садовый домик', 'garden house')], hut: ['🎣', tr('рыболовный домик', 'fishing hut')], bath: ['🧖', tr('баня', 'bathhouse')], green: ['🪴', tr('теплица', 'greenhouse')], gazebo: ['⛩️', tr('беседка', 'gazebo')] };
const DEFAULTS = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: 'any', biome: 'any', town: 1, life: LIFE.slice() };
const multi = (k, e, n, map) => ({ k, e, n, t: 'multi', names: 1, v: Object.keys(map).map(id => [id, map[id][0], map[id][1]]) });
const OPTS = [
  { h: tr('🏠 Дом', '🏠 House') },
  // the type is a two-level choice: a tradition (the seed picks a house of it) and, inside it, a house type
  { k: 'type', e: '🏘️', n: tr('Тип', 'Type'), t: 'tree', v: [['any', '🎲']].concat(Object.keys(HGROUPS).map(g => [g, HGROUPS[g].e, HGROUPS[g].ids.map(k => [k, HTYPES[k].e])])) },
  { k: 'style', e: '🎨', n: tr('Стены', 'Walls'), t: 'seg', v: [['any', '🎲']].concat(Object.keys(STYLE_UI).map(k => [k, STYLE_UI[k]])) },
  { k: 'roof', e: '🏠', n: tr('Крыша', 'Roof'), t: 'seg', v: [['any', '🎲']].concat(Object.keys(ROOFS).map(k => [k, ROOFS[k].e])) },
  { k: 'floors', e: '🏢', n: tr('Этажи', 'Floors'), t: 'seg', v: [[1, '1'], [2, '2'], [3, '3']] },
  { k: 'area', e: '📐', n: tr('Площадь', 'Floor area'), t: 'rng', v: AREA_TICKS, u: tr('м²', 'm²') },
  { k: 'beds', e: '🛏️', n: tr('Спальни', 'Bedrooms'), t: 'num', min: 1, max: 6 },
  { k: 'baths', e: '🛁', n: tr('Ванные', 'Bathrooms'), t: 'num', min: 1, max: 3 },
  multi('extras', '➕', tr('В доме', 'Extras'), EXTRAS),
  { h: tr('🌳 Участок', '🌳 Lot') },
  { k: 'lot', e: '📏', n: tr('Размер', 'Size'), t: 'rng', v: LOT_TICKS, u: tr('сот.', 'm²'), f: v => tr('{0}', '{1}', v / 100, v) },   // Russian counts lots in hundreds of square metres
  { k: 'fence', e: '🚧', n: tr('Забор', 'Fence'), t: 'seg', v: [[0, '🚫'], [1, '🪵'], [2, '🌿']] },
  { k: 'trees', e: '🌲', n: tr('Деревья', 'Trees'), t: 'seg', v: [[0, '🚫'], [1, tr('мало', 'few')], [2, tr('много', 'many')]] },
  multi('yard', '🌷', tr('Сад', 'Garden'), YARD),
  multi('water', '💧', tr('Вода', 'Water'), WATER),
  multi('outs', '🛖', tr('Постройки', 'Outbuildings'), OUTS),
  { h: tr('🌍 Мир', '🌍 World') },
  { k: 'biome', e: '🌦️', n: tr('Природа', 'Nature'), t: 'seg', v: [['any', '🎲']].concat(BIOMES.slice(0, 6).map(k => [k, BIOME_UI[k][0]])) },
  { k: 'site', e: '📍', n: tr('Рядом', 'Nearby'), t: 'multi', any: 1, names: 1, v: SITES.map(k => [k, SITE_UI[k][0], SITE_UI[k][1]]) },
  { k: 'town', e: '🏘️', n: tr('Соседи', 'Neighbours'), t: 'seg', v: [[0, '🚫'], [1, tr('есть', 'some')], [2, tr('много', 'many')]] },
  { k: 'life', e: '🐾', n: tr('Существа', 'Creatures'), t: 'multi', names: 1, v: LIFE.map(k => [k, LIFE_UI[k][0], LIFE_UI[k][1]]) },
];
// label of the chosen option (for emoji options): house type, nature
const OPT_NAME = { type: v => (HTYPES[v] || HGROUPS[v] || {}).n, style: v => STYLES[v] && STYLES[v].n, roof: v => ROOFS[v] && ROOFS[v].n, biome: v => BIOME_UI[v] && BIOME_UI[v][1] };
const P = Object.assign({}, DEFAULTS, store.get('params', {}));
// options saved by older versions: one location instead of a list, separate yes/no options instead of the lists, a garden house as "0 floors"
if (P.site !== 'any' && !Array.isArray(P.site)) P.site = SITES.includes(P.site) ? [P.site] : 'any';
if (!Array.isArray(P.life)) P.life = LIFE.slice();
if ('pool' in P || 'furnish' in P) { const pick = ks => ks.filter(k => P[k]); P.water = pick(['pool']); P.yard = pick(['terrace', 'flowers']); P.extras = pick(['garage', 'furnish']); }
for (const k of ['extras', 'yard', 'water', 'outs']) if (!Array.isArray(P[k])) P[k] = DEFAULTS[k].slice();
for (const k of ['area', 'lot']) P[k] = clamp(P[k] | 0, 0, 7);
P.floors = clamp(P.floors | 0, 1, 3);
for (const k of ['view', 'garden', 'size', 'pets', 'pool', 'terrace', 'flowers', 'garage', 'furnish']) delete P[k];

// Start screen: the options on the left, on the right a live house built from them. The slider browses the house and lot variants,
// 🎲 shuffles the options, 🎲 next to the seed gives new variants, the vertical bar cuts the house floor by floor, "Create" takes you right into the house on the screen.
// Around the lot the preview also grows the world from the same seed.
const NVAR = 12;
// the random part from user input that is not a seed string (see Seed): digits are used as is (mod 2^32), any other text is hashed (FNV-1a); empty → null
function parseSeed(t) {
  t = String(t || '').trim(); if (!t) return null;
  if (/^\d+$/.test(t)) return Number(BigInt(t) % 4294967296n);
  let h = 0x811c9dc5; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0;
}
const UIStart = {
  root: null, PP: null, regenT: 0,
  show() {
    if (!this.root) {
      this.root = el(`<div id="start"><div class="pvw"><div class="pvname"></div>
        <div class="pvbar"><button class="btn sm" data-act="var-">◀</button><div class="vars">${'<i></i>'.repeat(NVAR)}</div><button class="btn sm" data-act="var+">▶</button></div><div class="cutbar"></div></div><div class="card px">
        <div class="hrow"><h1>🏡 Homy</h1><button class="btn sm new" data-act="shuffle">🎲</button>${I18N.select()}</div>
        <div class="sub new">${tr('Настрой дом, жми 🎲 или листай варианты под домом 👉', 'Set the options, hit 🎲 or browse the variants under the house 👉')}</div>
        <div class="sub home">${tr('💾 Мои миры', '💾 My worlds')} · ${tr('сохраняются автоматически в этом браузере', 'saved automatically in this browser')}</div>
        <div class="seedrow"><span title="${tr('Сид мира', 'World seed')}">🌱</span><input class="seedin" type="text" maxlength="96" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" placeholder="${tr('вставьте сид: мир с его настройками', 'paste a seed: a world with its settings')}"><button class="btn sm new" data-act="copy" title="${tr('Сид мира', 'World seed')}">📋</button><button class="btn sm new" data-act="seed">🎲</button></div>
        <div class="opts new"></div>
        <div class="wlist scroll home"></div>
        <div class="foot">
          <button class="btn new" data-act="worlds">💾</button><label class="btn imp">${tr('📥 Импорт из файла', '📥 Import from file')}<input type="file" hidden></label>
          <button class="btn big go new" data-act="gen">${tr('🏡 Создать', '🏡 Create')}</button><button class="btn big go home" data-act="new">${tr('➕ Новый мир', '➕ New world')}</button>
        </div></div></div>`);
      this.root.addEventListener('change', async e => { if (e.target.type === 'file' && e.target.files[0]) { const id = await Save.import(e.target.files[0]); e.target.value = ''; if (id) this.mode(true); } });
      $('#ui').appendChild(this.root);
      this.root.addEventListener('click', e => this.click(e));
      // tick sliders (lot size, house area): tap or drag along the ticks
      const opts = $('.opts', this.root); let sdrag = null;
      const slide = e => { const r = sdrag.getBoundingClientRect(), k = sdrag.dataset.rk, n = sdrag.children.length, i = clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1); if (i === P[k]) return; P[k] = i; Sfx.play('ui'); [...sdrag.children].forEach((c, j) => { c.className = j === i ? 'on' : j < i ? 'lo' : ''; }); store.set('params', P); this.regenT = now() + 350; };
      opts.addEventListener('pointerdown', e => { const t = e.target.closest('.ticks'); if (!t) return; sdrag = t; t.setPointerCapture(e.pointerId); slide(e); });
      opts.addEventListener('pointermove', e => { if (sdrag) slide(e); });
      for (const ev of ['pointerup', 'pointercancel']) opts.addEventListener(ev, () => { sdrag = null; });
      // live preview: the house for the current options, it can be rotated and zoomed
      const v = $('.pvw', this.root), pv = store.get('pv', null);
      this.demo = { seed: pv ? pv.seed | 0 : Seed.rnd(), v: pv ? clamp(pv.v | 0, 0, NVAR - 1) : 0, world: null, plan: null, yaw: 3.75, pitch: .55, zoom: 1.3, cut: 0, auto: true, cam: new Camera(), view: v, el: v };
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
      // a seed string brings its settings along; a plain number or a word (the seeds of older versions) only replaces the random part
      si.addEventListener('change', () => this.typed(si.value));
      si.addEventListener('focus', () => si.select());
      si.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') si.blur(); });
      // vertical cut bar: the top cell is the whole house, then one cell per floor from the top; tap or drag
      const cb = $('.cutbar', this.root); let cdrag = false;
      const cpick = e => { const d = this.demo; if (!d.plan) return; const r = cb.getBoundingClientRect(), n = d.plan.F + 1, i = clamp(Math.floor((e.clientY - r.top) / r.height * n), 0, n - 1); if (i !== d.cut) { d.cut = i; d.auto = false; this.cutUI(); } };
      for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) cb.addEventListener(ev, e => e.stopPropagation());
      cb.addEventListener('pointerdown', e => { cdrag = true; cb.setPointerCapture(e.pointerId); cpick(e); });
      cb.addEventListener('pointermove', e => { if (cdrag) cpick(e); });
      const cup = () => { cdrag = false; }; cb.addEventListener('pointerup', cup); cb.addEventListener('pointercancel', cup);
    }
    this.regenT = now();
    this.root.classList.remove('hidden');
    this.render();
    this.mode(true);
  },
  // two sides of the screen: home = the list of saved worlds (when there are any), otherwise the options of a new world
  mode(home) { this.home = !!home; this.refresh(); },
  refresh() {
    if (!this.root) return; const has = Save.has(), home = this.home = this.home && has, si = $('.seedin', this.root);
    this.root.classList.toggle('home', home);
    $('[data-act=worlds]', this.root).classList.toggle('hidden', !has); $('.imp', this.root).classList.toggle('hidden', !home && has);
    if (home) $('.wlist', this.root).innerHTML = Worlds.html();
    if (document.activeElement !== si) si.value = home ? '' : this.code();
  },
  // the seed string of the world on the screen: its random part and every option
  code() { return Seed.enc(P, this.seed()); },
  typed(t) {
    const si = $('.seedin', this.root), d = this.demo, back = () => { si.value = this.home ? '' : this.code(); };
    if (Seed.looks(t)) {
      const r = Seed.dec(t);
      if (!r.ok) { toast(r.err === 'new' ? tr('🌱 Этот сид из более новой версии игры, обновите игру', '🌱 This seed comes from a newer version of the game, update the game') : tr('🌱 В сиде опечатка: проверьте его', '🌱 The seed has a typo: check it'), 5000); return back(); }
      Object.assign(P, r.P); store.set('params', P); d.seed = r.seed; d.v = 0; d.auto = true; this.render(); this.build(); this.mode(false); si.value = this.code();
      if (r.newer) toast(tr('🌱 Сид из более новой версии игры: мир может отличаться, обновите игру', '🌱 The seed comes from a newer version of the game: the world may differ, update the game'), 6000);
      return;
    }
    const v = parseSeed(t); if (v == null) return back();
    this.setSeed(v); this.mode(false); si.value = this.code();
  },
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
    // "random" location: the seed picks a combination of features (at least one)
    if (!Array.isArray(PP.site)) { const pr = { town: .55, river: .25, lake: .25, sea: .25, cliff: .2, mount: .3, forest: .35, island: .12 }; PP.site = SITES.filter((k, i) => hash2(seed, 20 + i, 5) < pr[k]); if (!PP.site.length) PP.site = [SITES[Math.floor(hash2(seed, 1, 5) * SITES.length)]]; }
    PP.wings = 1;   // the house shape (wings) comes from the seed
    // the lists of switches become the flags the generator reads
    for (const k of ['garage', 'furnish']) PP[k] = P.extras.includes(k) ? 1 : 0; for (const k of ['terrace', 'flowers']) PP[k] = P.yard.includes(k) ? 1 : 0; for (const k of ['pool', 'pond']) PP[k] = P.water.includes(k) ? 1 : 0;
    PP.outs = P.outs.slice();
    { const q = siteSet(PP.site); PP.sand = q.sea && !q.cliff && !q.forest ? 1 : 0;
      // by real water the fishing hut stands in it, at the edge of the lot (the world builds it, see Terr.hutPlan); without water it stays at the garden pond
      PP.hutOut = PP.outs.includes('hut') && (q.wat || q.island) ? 1 : 0; if (PP.hutOut) PP.outs = PP.outs.filter(k => k !== 'hut'); }   // a house on the beach stands on sand
    PP.area = AREA_TICKS[PP.area]; PP.lot = LOT_TICKS[PP.lot];
    if (BIO[PP.biome] == null) PP.biome = hash2(seed, 2, 5) < .4 ? 'meadow' : BIOMES[Math.floor(hash2(seed, 3, 5) * 6)];
    d.plan = genPlan(PP, seed, (seed >>> 8) & 3); d.world = buildHouse(d.plan, PP); PP.garden = d.world.meta.garden; d.world.markAll(); d.cut = 0; this.cutUI();
    // the world around the lot: the same seed and world options as in the game (a hole is left for the lot, which is drawn on its own)
    if (d.land) d.land.free();
    d.land = new Land(seed | 0, d.world, null, { site: PP.site, biome: PP.biome, town: PP.town, life: [], bx: d.world.meta.back, hole: true, road: PP.road, ferry: PP.ferry, hut: PP.hutOut }); d.land.fogR = Math.min(Quality.view(), 1250);   // how far the world around the lot is shown: follows the automatic quality level, up to 250 m
    // the neighbours next door stand in exact voxels, like the house itself: the ring of exact voxels reaches the far corner of their lots
    { const L = d.land, cx = d.world.sx / 2, cz = d.world.sz / 2; let r = 92;
      for (const i of [-1, 1]) if (L.T.built(i)) { const q = L.slot(i); r = Math.max(r, Math.hypot(Math.max(cx - q.x0, q.x0 + q.sx - cx), Math.max(cz, SLOT - cz))); }
      L.lodC = Math.min(r, 300) / 2; }
    store.set('pv', { seed: d.seed, v }); const si = $('.seedin', this.root); if (si && document.activeElement !== si) si.value = this.home ? '' : this.code();
    const T = HTYPES[d.plan.type], B = BIOME_UI[PP.biome], sl = siteList(PP.site, seed), lotA = Math.round(d.world.sx * d.world.sz * .04);
    // the scene in words, then what else is around
    const sc = siteScene(PP.site), ss = siteSet(PP.site), more = [];
    if (ss.town) more.push(tr('улица с соседями', 'a street with neighbours')); if (ss.sea && ss.lake) more.push(tr('озеро сбоку', 'a lake at the side')); if (ss.river && (ss.sea || ss.lake)) more.push(ss.sea ? tr('река впадает в море', 'a river falls into the sea') : tr('река течёт через озеро', 'a river runs through the lake'));
    if (d.land && d.land.T.topo) more.push(...d.land.T.topo());
    const S = sc[0] + ' ' + sc[1] + (sc[1] === tr('На улице', 'On a street') || !more.length ? '' : ' · ' + more.join(' · '));
    $('.pvname', this.root).innerHTML = `<b>${tr('Вариант', 'Variant')} ${v + 1}/${NVAR}</b> · ${T.e} ${T.n} · ${d.plan.area} ${tr('м²', 'm²')} · ${tr('участок {0} сот.', 'lot {1} m²', (lotA / 100).toFixed(1), lotA)}<br>${S} · ${B[0]} ${B[1]}`;
    $$('.vars i', this.root).forEach((c, i) => { c.className = i === v ? 'on' : i < v ? 'lo' : ''; c.textContent = i + 1; });
  },
  setVar(v) { const d = this.demo; v = clamp(v, 0, NVAR - 1); if (v === d.v) return; d.v = v; Sfx.play('ui'); this.regenT = now() + 40; $$('.vars i', this.root).forEach((c, i) => { c.className = i === v ? 'on' : i < v ? 'lo' : ''; c.textContent = i + 1; }); },
  // 🎲 random house, lot and world options (furniture and creatures stay) + a new seed
  shuffle() {
    const r = a => a[Math.floor(Math.random() * a.length)], d = this.demo;
    const site = SITES.filter(k => Math.random() < (k === 'town' ? .5 : k === 'island' ? .15 : .3));
    const some = (map, pr) => Object.keys(map).filter(() => Math.random() < pr);
    Object.assign(P, { type: r(HTYPE_IDS.concat(Object.keys(HGROUPS))), floors: r([1, 1, 2, 2, 2, 2, 3, 3]), beds: r([1, 2, 2, 3, 3, 4, 5]), baths: r([1, 1, 2, 2, 3]), area: r([0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7]), extras: (Math.random() < .33 ? ['garage'] : []).concat(P.extras.includes('furnish') ? ['furnish'] : []), roof: 'any', style: 'any',
      lot: r([1, 2, 3, 3, 4, 4, 5, 5, 6, 7]), water: some(WATER, .5), outs: some(OUTS, .3), yard: some(YARD, .66), trees: r([1, 1, 2]), fence: r([0, 1, 1, 2]), site, biome: r(BIOMES.slice(0, 6)), town: r([0, 1, 1, 2]) });
    d.seed = Seed.rnd(); d.v = 0; d.auto = true; store.set('params', P); this.render(); this.build();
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
      // two levels: the groups, then the members of the chosen group (the group button itself leaves the member to the seed)
      else if (o.t === 'tree') { const cur = P[o.k], g = HTYPES[cur] ? HTYPES[cur].g : cur, sub = o.v.find(x => x[0] === g && x[2]); ctl = o.v.map(([v, l]) => `<button class="btn sm${g == v ? ' on' : ''}" data-k="${o.k}" data-v="${v}">${l}</button>`).join('') + (sub ? '<i class="brk"></i>' + sub[2].map(([v, l]) => `<button class="btn sm sub${cur == v ? ' on' : ''}" data-k="${o.k}" data-v="${v}">${l}</button>`).join('') : ''); }
      // independent on/off switches; with `any` the 🎲 leaves the choice to the seed
      else if (o.t === 'multi') ctl = (o.any ? `<button class="btn sm${P[o.k] === 'any' ? ' on' : ''}" data-k="${o.k}" data-v="any">🎲</button>` : '') + o.v.map(([v, l, n]) => `<button class="btn sm${Array.isArray(P[o.k]) && P[o.k].includes(v) ? ' on' : ''}" data-k="${o.k}" data-v="${v}" title="${n}">${l}</button>`).join('');
      // a discrete slider: one cell per tick, tap or drag along it (see slide())
      else if (o.t === 'rng') ctl = `<div class="ticks" data-rk="${o.k}">${o.v.map((v, i) => `<i class="${i === P[o.k] ? 'on' : i < P[o.k] ? 'lo' : ''}">${o.f ? o.f(v) : v}</i>`).join('')}</div><span class="tu">${o.u}</span>`;
      else ctl = `<button class="btn sm" data-k="${o.k}" data-d="-1">➖</button><span class="num">${P[o.k]}</span><button class="btn sm" data-k="${o.k}" data-d="1">➕</button>`;
      let nm = OPT_NAME[o.k] ? OPT_NAME[o.k](P[o.k]) || tr('случайно', 'random') : '';
      // switches: the names of what is on (emoji alone do not say enough)
      if (o.names) nm = P[o.k] === 'any' ? tr('случайно', 'random') : o.v.filter(x => P[o.k].includes(x[0])).map(x => x[2]).join(', ') || tr('нет', 'none');
      return `<div class="opt${nm || o.t === 'multi' || o.t === 'rng' ? ' wide' : ''}${o.names ? ' full' : ''}${o.t === 'tree' ? ' full wr' : o.v && o.v.length > 6 && o.t === 'seg' ? ' wr' : ''}"><div class="lab"><i>${o.e}</i><span>${o.n}${nm ? `<small${o.names ? ' class="lc"' : ''}>${nm}</small>` : ''}</span></div><div class="ctl">${ctl}</div></div>`;
    }).join('');
  },
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.k, a = b.dataset.act, d = this.demo;
    if (b.dataset.id) return Worlds.act(a, b.dataset.id);
    if (k) {
      const o = OPTS.find(o => o.k === k);
      if (o.t === 'num') P[k] = clamp(P[k] + +b.dataset.d, o.min, o.max);
      else if (o.t === 'multi') { const v = b.dataset.v, a = Array.isArray(P[k]) ? P[k] : []; P[k] = v === 'any' ? 'any' : o.v.map(x => x[0]).filter(x => (x === v) !== a.includes(x)); }
      else { const v = b.dataset.v; P[k] = isNaN(+v) ? v : +v; }
      store.set('params', P); this.render(); this.regenT = now() + 350; return;
    }
    if (a === 'gen') Game.play();
    else if (a === 'worlds') this.mode(true);
    else if (a === 'new') this.mode(false);
    else if (a === 'copy') Save.copy(this.code());
    else if (a === 'shuffle') { Sfx.init(); Sfx.play('ok'); this.shuffle(); }
    else if (a === 'seed') { Sfx.play('ui'); this.setSeed(Seed.rnd()); }
    else if (a === 'var-' || a === 'var+') this.setVar((d.v + (a === 'var+' ? 1 : NVAR - 1)) % NVAR);
  },
};
