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
const OUTS = { shed: ['🛖', tr('садовый домик', 'garden house')], hut: ['🎣', tr('рыболовный домик', 'fishing hut')], bath: ['🧖', tr('баня', 'bathhouse')], green: ['🪴', tr('теплица', 'greenhouse')], gazebo: ['⛩️', tr('беседка', 'gazebo')], glass: ['🪟', tr('панорамный домик', 'panoramic house')] };
const DEFAULTS = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: 'any', biome: 'any', town: 1, life: LIFE.slice(), relief: RELIEF.slice(), way: 'any', nb: 'any' };
const WAYS = ['any', 'none', 'track', 'road', 'highway'], wayOpt = PP => PP.road || (PP.way && PP.way !== 'any' ? PP.way : undefined);
const NB = { none: [0, 0], hamlet: [1, 0], street: [1, 1], dense: [2, 1] };   // step → [the `town` number, next-door neighbours]
const multi = (k, e, n, map) => ({ k, e, n, t: 'multi', names: 1, v: Object.keys(map).map(id => [id, map[id][0], map[id][1]]) });
const OPTS = [
  { h: tr('Дом', 'House'), e: '🏠', d: 'h', a: tr('другой дом', 'another house') },
  // the type is a two-level choice: a tradition (the seed picks a house of it) and, inside it, a house type
  { k: 'type', e: '🏘️', n: tr('Тип', 'Type'), t: 'tree', v: [['any', '🎲']].concat(Object.keys(HGROUPS).map(g => [g, HGROUPS[g].e, HGROUPS[g].ids.map(k => [k, HTYPES[k].e])])) },
  { k: 'style', e: '🎨', n: tr('Стены', 'Walls'), t: 'seg', v: [['any', '🎲']].concat(Object.keys(STYLE_UI).map(k => [k, STYLE_UI[k]])) },
  { k: 'roof', e: '🏠', n: tr('Крыша', 'Roof'), t: 'seg', v: [['any', '🎲']].concat(Object.keys(ROOFS).map(k => [k, ROOFS[k].e])) },
  { k: 'floors', e: '🏢', n: tr('Этажи', 'Floors'), t: 'seg', v: [[1, '1'], [2, '2'], [3, '3']] },
  { k: 'area', e: '📐', n: tr('Площадь', 'Floor area'), t: 'rng', v: AREA_TICKS, u: tr('м²', 'm²') },
  { k: 'beds', e: '🛏️', n: tr('Спальни', 'Bedrooms'), t: 'num', min: 1, max: 6 },
  { k: 'baths', e: '🛁', n: tr('Ванные', 'Bathrooms'), t: 'num', min: 1, max: 3 },
  multi('extras', '➕', tr('В доме', 'Extras'), EXTRAS),
  { h: tr('Участок', 'Lot'), e: '🌳', d: 'l', a: tr('другой участок', 'another lot') },
  { k: 'lot', e: '📏', n: tr('Размер', 'Size'), t: 'rng', v: LOT_TICKS, u: tr('сот.', 'm²'), f: v => tr('{0}', '{1}', v / 100, v) },   // Russian counts lots in hundreds of square metres
  { k: 'fence', e: '🚧', n: tr('Забор', 'Fence'), t: 'seg', v: [[0, '🚫'], [1, '🪵'], [2, '🌿']] },
  { k: 'trees', e: '🌲', n: tr('Деревья', 'Trees'), t: 'seg', v: [[0, '🚫'], [1, tr('мало', 'few')], [2, tr('много', 'many')]] },
  multi('yard', '🌷', tr('Сад', 'Garden'), YARD),
  multi('water', '💧', tr('Вода', 'Water'), WATER),
  multi('outs', '🛖', tr('Постройки', 'Outbuildings'), OUTS),
  { h: tr('Мир', 'World'), e: '🌍', d: 'w', a: tr('другой мир', 'another world') },
  { k: 'biome', e: '🌦️', n: tr('Природа', 'Nature'), t: 'seg', v: [['any', '🎲']].concat(BIOMES.slice(0, 6).map(k => [k, BIOME_UI[k][0]])) },
  { k: 'site', e: '📍', n: tr('Рядом', 'Nearby'), t: 'multi', any: 1, names: 1, v: SITES.filter(k => k !== 'town').map(k => [k, SITE_UI[k][0], SITE_UI[k][1]]) },   // next-door neighbours ('town') are a step of the Neighbours row
  multi('relief', '⛰️', tr('Рельеф', 'Relief'), RELIEF_UI),
  { k: 'way', e: '🛣️', n: tr('Дорога', 'Road'), t: 'seg', v: [['any', '🎲'], ['none', '🚫'], ['track', tr('тропа', 'track')], ['road', tr('улица', 'street')], ['highway', tr('трасса', 'highway')]] },
  // one scale of seclusion: nobody · a few houses at a distance · a street with next-door neighbours · a dense block. It sets how many houses
  // the row near home has (the old `town` number) and whether they stand next door (the old 'town' feature of the place), see NB
  { k: 'nb', e: '🏘️', n: tr('Соседи', 'Neighbours'), t: 'seg', v: [['any', '🎲'], ['none', '🚫'], ['hamlet', tr('хутор', 'hamlet')], ['street', tr('рядом', 'next door')], ['dense', tr('квартал', 'block')]] },
  { k: 'life', e: '🐾', n: tr('Существа', 'Creatures'), t: 'multi', names: 1, v: LIFE.map(k => [k, LIFE_UI[k][0], LIFE_UI[k][1]]) },
];
// label of the chosen option (for emoji options): house type, nature
const OPT_NAME = { type: v => (HTYPES[v] || HGROUPS[v] || {}).n, style: v => STYLES[v] && STYLES[v].n, roof: v => ROOFS[v] && ROOFS[v].n, biome: v => BIOME_UI[v] && BIOME_UI[v][1] };
const P = Object.assign({}, DEFAULTS, store.get('params', {}));
// options saved by older versions: one location instead of a list, separate yes/no options instead of the lists, a garden house as "0 floors"
if (P.site !== 'any' && !Array.isArray(P.site)) P.site = SITES.includes(P.site) ? [P.site] : 'any';
if (!Array.isArray(P.life)) P.life = LIFE.slice();
Seed.lift(P);   // generator numbers below the floor (75_seed.js GFLOOR): a new world is made by the current rules
if (!Array.isArray(P.relief)) P.relief = RELIEF.slice();
// every landform of the Relief option is on by default (Anton, build 333): the choice saved while the default was none starts again from all of them
if (!P.rv) { P.relief = RELIEF.slice(); P.rv = 1; }
if (!WAYS.includes(P.way)) P.way = 'any';
// options saved before the Neighbours scale: the number of neighbours and the 'street' feature of the place become one step of it
if (!('nb' in store.get('params', {})) || !NB[P.nb] && P.nb !== 'any') P.nb = P.town === 0 ? 'none' : !Array.isArray(P.site) ? 'any' : P.site.includes('town') ? (P.town > 1 ? 'dense' : 'street') : 'hamlet';
if (P.nb !== 'any' && Array.isArray(P.site)) P.site = P.site.filter(k => k !== 'town');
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
  root: null, PP: null, regenT: 0, otab: store.get('otab', 'h'), fold: store.get('fold', false),
  show() {
    if (!this.root) {
      this.root = el(`<div id="start"><div class="pvw"><div class="pvname"></div>
        <div class="vstrip new">${Array.from({ length: NVAR }, (_, i) => `<button class="vt" data-v="${i}">${i + 1}</button>`).join('')}</div><div class="fstrip new"></div></div><div class="card px">
        <div class="hrow"><h1>🏡 Homy</h1><button class="btn sm new" data-act="shuffle">🎲</button>${I18N.select()}</div>
        <div class="list scroll">
          <button class="nrow" data-act="new"><b>${tr('➕ Новый мир', '➕ New world')}</b><i class="chev"></i><small class="new">${tr('Настрой дом, жми 🎲 или листай варианты под домом 👉', 'Set the options, hit 🎲 or browse the variants under the house 👉')}</small></button>
          <div class="nbody new">
            <div class="seedrow"><span title="${tr('Сид мира', 'World seed')}">🌱</span><input class="seedin" type="text" maxlength="96" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" placeholder="${tr('вставьте сид: мир с его настройками', 'paste a seed: a world with its settings')}"><button class="btn sm" data-act="copy" title="${tr('Сид мира', 'World seed')}">📋</button><button class="btn sm" data-act="seed">🎲</button></div>
            <div class="opts"></div>
          </div>
          <div class="wlist"></div>
          <div class="improw"><label class="btn sm imp">${tr('📥 Импорт из файла', '📥 Import from file')}<input type="file" hidden></label><button class="btn sm" data-act="join">${tr('🔗 Войти по коду', '🔗 Join by code')}</button><button class="btn sm" data-act="pals">${tr('👥 Друзья', '👥 Friends')}</button></div>
        </div>
        <div class="foot"><button class="btn big go new" data-act="gen">${tr('🏡 Создать', '🏡 Create')}</button><button class="btn big go home" data-act="open">${tr('▶️ Открыть', '▶️ Open')}</button></div></div></div>`);
      this.root.addEventListener('change', async e => { if (e.target.type === 'file' && e.target.files[0]) { const id = await Save.import(e.target.files[0]); e.target.value = ''; if (id) this.pick(id); } });
      $('#ui').appendChild(this.root); this.root.classList.toggle('fold', !!this.fold);
      this.root.addEventListener('click', e => this.click(e));
      // tick sliders (lot size, house area): tap or drag along the ticks
      const opts = $('.opts', this.root); let sdrag = null;
      const slide = e => { const r = sdrag.getBoundingClientRect(), k = sdrag.dataset.rk, n = sdrag.children.length, i = clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1); if (i === P[k]) return; P[k] = i; Sfx.play('ui'); [...sdrag.children].forEach((c, j) => { c.className = j === i ? 'on' : j < i ? 'lo' : ''; }); store.set('params', P); this.regenT = now() + 180; };
      opts.addEventListener('pointerdown', e => { const t = e.target.closest('.ticks'); if (!t) return; sdrag = t; t.setPointerCapture(e.pointerId); slide(e); });
      opts.addEventListener('pointermove', e => { if (sdrag) slide(e); });
      for (const ev of ['pointerup', 'pointercancel']) opts.addEventListener(ev, () => { sdrag = null; });
      // live preview: the house for the current options, it can be rotated and zoomed
      const v = $('.pvw', this.root), pv = store.get('pv', null);
      this.demo = { seed: pv ? pv.seed | 0 : Seed.rnd(), v: pv ? clamp(pv.v | 0, 0, NVAR - 1) : 0, world: null, plan: null, yaw: 3.75, pitch: .55, zoom: 1.3, cut: 0, auto: true, cam: new Camera(), view: v, el: v };
      Picker.bind(v, () => this.home ? this.sv : this.demo);
      // Instant drag-slider across the 12 house variants along the bottom (no background thumbnail stalls)
      const vs = $('.vstrip', this.root); let vdrag = false;
      const vslide = e => { const r = vs.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left) / Math.max(1, r.width) * NVAR), 0, NVAR - 1); this.setVar(i); };
      vs.addEventListener('pointerdown', e => { e.stopPropagation(); vdrag = true; vs.setPointerCapture(e.pointerId); vslide(e); });
      vs.addEventListener('pointermove', e => { e.stopPropagation(); if (vdrag) vslide(e); });
      for (const ev of ['pointerup', 'pointercancel']) vs.addEventListener(ev, e => { e.stopPropagation(); vdrag = false; });
      vs.addEventListener('wheel', e => e.stopPropagation());
      for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) $('.fstrip', this.root).addEventListener(ev, e => e.stopPropagation());
      const si = $('.seedin', this.root);
      si.addEventListener('change', () => this.typed(si.value));
      si.addEventListener('focus', () => si.select());
      si.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') si.blur(); });
    }
    this.regenT = 0;
    this.root.classList.remove('hidden');
    this.render();
    this.mode(true);
    if (!this.home && !this.demo.world) {
      this.build();
    }
  },
  // One list: "New world" first (chosen, it opens its options in place), then the saved worlds. The preview shows what is chosen:
  // the house variants of a new world, or the saved world itself, as it was left
  sel: 'new', sv: null, home: false,
  mode(home) { const l = Save.list(); this.pick(home && l.length ? l[0].id : 'new'); },
  pick(id) {
    if (id !== 'new' && !Save.list().some(e => e.id === id)) id = 'new';
    const ch = id !== this.sel || (id !== 'new' && !this.sv); this.sel = id; this.home = id !== 'new';
    if (ch) { this.drop(); if (this.home) { this.regenT = 0; this.load(id); } else if (!this.regenT) this.regenT = now(); }
    this.refresh();
    if (ch && this.root) { const e = $(this.home ? '.wrow.on' : '.nrow', this.root); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); }
  },
  drop() {
    const s = this.sv; this.sv = null;
    if (s) {
      if (s.entLoaded && Game.state !== 'walk') {
        try { Fauna.list.length = 0; Town.cars.length = 0; Town.ppl.length = 0; Sky.reset(); } catch (e) {}
      }
      if (s.land) s.land.free();
    }
  },
  // Saved world preview: live paused 3rd-person render from the player's saved coordinates & frozen world state (no stretched thumbnail)
  async load(id) {
    const d0 = this.demo; this.stop(); if (d0.world) { d0.world.free(); d0.world = null; } if (d0.land) { d0.land.free(); d0.land = null; }
    const s = this.sv = {
      id, tp: true, land: null, pend: null, pendChunks: null, p: null, me: null, entLoaded: false, firstFrame: true,
      yaw: Math.PI, pitch: .2, zoom: 1, auto: false, cam: new Camera(), view: d0.view, dayT: null, lifeT: null,
    };
    try {
      const [d, snap] = await Promise.all([DB.get(id), DB.get('vs.' + id).catch(() => null)]);
      if (this.sv !== s || !d) return;
      const pl = store.get('pl.' + id) || null;
      const w = Save.unpack(d, true);
      if (this.sv !== s) { w.free(); return; }
      w.initOcc();
      w.fogR = Math.min(Quality.view(), 175);
      w.lodC = 16; // 4 inner step=2 tiles + 9 outer step=4 tiles (~13 tiles across 6 workers = ~120ms!)

      const sp = pl || w.meta.spawn;
      const p = { x: sp.x, y: sp.y, z: sp.z, vy: 0, yaw: sp.yaw || 0, pitch: sp.pitch != null ? sp.pitch : -.18, ground: !sp.fly, fly: !!sp.fly };
      const nearHome = Math.hypot(p.x - w.T.lx / 2, p.z - w.T.lz / 2) < 360;
      if (nearHome) w.T._fastHz = 1; // keep Ent.load / Folk / Town from triggering 1.2s continental road scans during Start Screen preview!
      const snapped = snap && w.applyViewSnap && w.applyViewSnap(snap, p.x, p.y, p.z);
      if (!snapped) {
        if (nearHome) w.opt = Object.assign({}, w.opt, { fastHz: 1 });
        if (!(w._pendBricks && w._pendBricks.size)) {
          w.noX = true; w.noGen = true;
          if (w.lot) { w.lot.markAll(); w.lot.remesh(24); }
        }
        LodPool.use(w);
        w.update(p.x, p.y, p.z, 16); // dispatch worker tiles immediately without waiting for next rAF!
      }
      s.p = p;
      s.yaw = p.yaw + Math.PI;
      s.pitch = clamp(-(p.pitch || -.18), -.55, 1.15);
      s.me = Me.body(p);
      s.me.whole = 1; s.me.gait = 0;
      if (p.fly) s.me.inst.arms = 4;

      // Sort furniture nearest-to-player first so items inside the room/yard around the player appear on the first frame
      const insts = (d.insts || []).slice();
      insts.sort((a, b) => ((a[1] - p.x) ** 2 + (a[3] - p.z) ** 2) - ((b[1] - p.x) ** 2 + (b[3] - p.z) ** 2));
      s.pend = insts;
      s.pendChunks = null;

      // Restore frozen living-world entities (pets, vehicles, neighbours, saved time-of-day) on pause when save is current
      if (!w.old && Game.state !== 'walk') {
        let ent = store.get('ent.' + id) || null;
        if (!ent) { try { ent = await DB.get(id + '.e'); } catch (e) {} }
        if (this.sv !== s) { w.free(); return; }
        if (d.ent && (!ent || (d.ent.t || 0) > (ent.t || 0))) ent = d.ent;
        const prevW = Walk.w, prevP = Walk.p, prevDay = Walk.dayT, prevLT = Life.T;
        try {
          Walk.w = w; Walk.p = p; Walk.dayT = pl && pl.night ? DAY_S + .01 : 2 * HOUR_S;
          Fauna.reset(w, d.fauna); Town.reset(w);
          if (ent) Ent.load(ent, w);
          s.dayT = Walk.dayT; s.lifeT = Life.T; s.entLoaded = true;
        } finally {
          Walk.w = prevW; Walk.p = prevP; Walk.dayT = prevDay; Life.T = prevLT;
        }
      } else {
        s.dayT = pl && pl.night ? DAY_S + .01 : 2 * HOUR_S;
      }
      s.land = w;
    } catch (e) { console.error(e); }
  },
  refresh() {
    if (!this.root) return; const l = Save.list(), si = $('.seedin', this.root);
    if (this.home && !l.some(e => e.id === this.sel)) return this.mode(true);
    this.root.classList.toggle('home', this.home); $('.nrow', this.root).classList.toggle('on', !this.home);
    $('.wlist', this.root).innerHTML = (l.length ? `<div class="oh">${tr('💾 Мои миры', '💾 My worlds')} · ${tr('сохраняются автоматически в этом браузере', 'saved automatically in this browser')}</div>` : '') + Worlds.html(this.sel);
    if (l.some(e => e.sz == null)) Save.weigh().then(any => any && this.refresh());   // worlds of older builds get their sizes
    if (document.activeElement !== si) si.value = this.code();
    if (this.home) { const e = l.find(e => e.id === this.sel); $('.pvname', this.root).innerHTML = `<b>${esc(e.name)}</b> · ${Worlds.date(e.t)}`; }
  },
  // the seed string of the world on the screen: its random part and every option
  code() { const d = this.demo; return Seed.enc(d.v ? Object.assign({}, P, { hs: this.hseed() }) : P, this.seed()); },
  typed(t) {
    const si = $('.seedin', this.root), d = this.demo, back = () => { si.value = this.code(); };
    if (Seed.looks(t)) {
      const r = Seed.dec(t);
      if (!r.ok) { toast(r.err === 'new' ? tr('🌱 Этот сид из более новой версии игры, обновите игру', '🌱 This seed comes from a newer version of the game, update the game') : tr('🌱 В сиде опечатка: проверьте его', '🌱 The seed has a typo: check it'), 5000); return back(); }
      const up = Seed.lift(r.P); Object.assign(P, r.P); store.set('params', P); d.seed = r.seed; d.v = 0; d.auto = true; this.render(); this.build(); this.mode(false); si.value = this.code();
      if (up) toast(tr('🌱 Сид из старой версии игры: мир будет построен по нынешним правилам', '🌱 The seed comes from an old version of the game: the world will be built by the current rules'), 5000);
      else if (r.newer) toast(tr('🌱 Сид из более новой версии игры: мир может отличаться, обновите игру', '🌱 The seed comes from a newer version of the game: the world may differ, update the game'), 6000);
      return;
    }
    const v = parseSeed(t); if (v == null) return back();
    this.setSeed(v); this.mode(false); si.value = this.code();
  },
  hide() { if (this.root) this.root.classList.add('hidden'); this.stop(); this.drop(); const d = this.demo; if (d && d.world) { d.world.free(); d.world = null; } if (d && d.land) { d.land.free(); d.land = null; } },
  // the floor cuts: 🏠 = the whole house, then one button per floor from the top down
  cutUI() {
    const d = this.demo, cb = $('.fstrip', this.root); if (!cb || !d.plan) return; const F = d.plan.F;
    cb.innerHTML = Array.from({ length: F + 1 }, (_, i) => `<button class="ft${i === d.cut ? ' on' : ''}" data-cut="${i}">${i ? F - i + 1 : '🏠'}</button>`).join('');
  },
  // Variant & floor controls update instantly without background offscreen WebGL thumbnail stalls
  tq: [], tj: null, tT: 0, vth: [], fth: [], vkey: '',
  stop() { this.tj = null; this.tq.length = 0; },
  pack() { this.fth = []; this.cutUI(); },
  tiles() {},
  snap() {},
  // the world seed of the current variant: variants are neighbouring seeds, so any variant can be reproduced by typing its seed
  // Three layers, three seeds. The world around grows from d.seed; the house from P.hs and the lot from P.ls, and 0 there means "the same as the world".
  // The variants under the house are house seeds next to each other: they change the house only
  seed() { return this.demo.seed >>> 0; },
  hseed(v = this.demo.v) { return (((P.hs || this.demo.seed) >>> 0) + v * 1013 & 0x7fffffff) >>> 0; },
  lseed() { return (P.ls || this.demo.seed) >>> 0; },
  fresh() { Object.assign(P, GENV); },   // a new world is made by the generators of this build
  setSeed(v) { const d = this.demo; d.seed = v >>> 0; d.v = 0; d.auto = true; P.hs = P.ls = 0; this.fresh(); this.build(); },
  // the seed picks the house type by the nature around; before the world changes on its own the type is written down, so the house stays
  pin() { const d = this.demo; if (!HTYPES[P.type] && d.plan && HTYPES[d.plan.type]) P.type = d.plan.type; },
  // 🎲 of one layer: another house, another lot or another world, the other two stay as they are
  dice(k) {
    const d = this.demo, own = () => 1 + Seed.rnd();
    if (k === 'h') { P.hs = own(); d.v = 0; }
    else if (k === 'l') P.ls = own();
    else { this.pin(); if (!P.hs) P.hs = (d.seed & 0x7fffffff) || 1; if (!P.ls) P.ls = (d.seed & 0x7fffffff) || 1; d.seed = Seed.rnd(); }
    this.fresh(); d.auto = true; store.set('params', P); this.render(); this.varUI(); this.build();
  },
  // a house variant: everything comes from the seed: the layout, and with "random" options also the house type, location and nature.
  // The same seed then grows the world around the lot (see Game.enter)
  // the options and a seed → the options as the generator reads them (PP), the plan and the lot with the house
  make(seed, hs = this.hseed()) {
    const PP = this.prep(seed), plan = genPlan(PP, hs, (hs >>> 8) & 3), world = buildHouse(plan, PP); PP.garden = world.meta.garden; world.markAll();
    return { PP, plan, world };
  },
  // What each layer is grown from. The preview rebuilds a layer only when its own signature changes: a house or lot option leaves the world
  // around as it stands, a world option (the road, the relief, the creatures…) leaves the house and the lot. The house and the lot share one
  // block of voxels, so they are rebuilt together; the nature and the place shape the lot too (its ground, its plants, the house type the seed picks)
  lotSig(PP, hs) { const o = Object.assign({}, PP); for (const k of ['way', 'relief', 'life', 'nb', 'town', 'gw', 'hs']) delete o[k]; return JSON.stringify([o, hs]); },
  landOpt(PP, w) { return { site: PP.site, biome: PP.biome, town: PP.town, life: [], bx: w.meta.back, hole: true, gw: PP.gw | 0, road: wayOpt(PP), ferry: PP.ferry, hut: PP.hutOut, relief: PP.relief }; },
  prep(seed) {
    const PP = Object.assign({}, P); PP.ls = this.lseed();
    // "random" location: the seed picks a combination of features (at least one)
    if (!Array.isArray(PP.site)) { const pr = { town: .55, river: .25, lake: .25, sea: .25, cliff: .2, mount: .3, forest: .35, island: .12 }; PP.site = SITES.filter((k, i) => hash2(seed, 20 + i, 5) < pr[k]); if (!PP.site.length) PP.site = [SITES[Math.floor(hash2(seed, 1, 5) * SITES.length)]]; }
    if (NB[PP.nb]) { PP.town = NB[PP.nb][0]; PP.site = PP.site.filter(k => k !== 'town'); if (NB[PP.nb][1]) PP.site.unshift('town'); }
    PP.wings = 1;   // the house shape (wings) comes from the seed
    // the lists of switches become the flags the generator reads
    for (const k of ['garage', 'furnish']) PP[k] = P.extras.includes(k) ? 1 : 0; for (const k of ['terrace', 'flowers']) PP[k] = P.yard.includes(k) ? 1 : 0; for (const k of ['pool', 'pond']) PP[k] = P.water.includes(k) ? 1 : 0;
    PP.outs = P.outs.slice();
    { const q = siteSet(PP.site); PP.sand = q.sea && !q.cliff && !q.forest ? 1 : 0;
      // by real water the fishing hut stands in it, at the edge of the lot (the world builds it, see Terr.hutPlan); without water it stays at the garden pond
      const wet = q.wat || q.island; PP.hutOut = wet && PP.outs.includes('hut') ? 1 : 0; if (wet) PP.outs = PP.outs.filter(k => k !== 'hut'); }   // a house on the beach stands on sand
    PP.area = AREA_TICKS[PP.area]; PP.lot = LOT_TICKS[PP.lot];
    if (BIO[PP.biome] == null) PP.biome = hash2(seed, 2, 5) < .4 ? 'meadow' : BIOMES[Math.floor(hash2(seed, 3, 5) * 6)];
    return PP;
  },
  build() {
    const d = this.demo; if (!d) return; this.regenT = 0;
    const v = d.v, seed = this.seed(), hs = this.hseed(), PP = this.PP = this.prep(seed), ls = this.lotSig(PP, hs), newLot = !d.world || ls !== d.lotSig;
    if (newLot) { this.stop(); if (d.world) d.world.free(); const b = this.make(seed, hs); d.plan = b.plan; d.world = b.world; d.cut = 0; d.lotSig = ls; }
    PP.garden = d.world.meta.garden; this.built = { lot: newLot, land: false };   // what this call rebuilt (for tests)
    // the world around the lot: the same seed and world options as in the game (a hole is left for the lot, which is drawn on its own)
    const lo = this.landOpt(PP, d.world);
    const loSig = d.land && !d.land.T.walk ? Object.assign({}, lo, { bx: 0 }) : lo;
    const gs = JSON.stringify([seed | 0, d.world.sx, d.world.sz, loSig]);
    if (d.land && gs === d.landSig) d.land.relot(d.world);
    else { if (d.land) d.land.free(); d.land = new Land(seed | 0, d.world, null, lo); d.landSig = gs; this.built.land = true; }
    const isLiveStart = !!(this.root && String(this.draw).length > 30);
    d.land.fogR = Math.min(Quality.view(), isLiveStart ? 200 : 260);
    d.land._progGoal = isLiveStart ? Math.min(Quality.view(), 560) : 0;
    // Home lot itself is rendered in exact voxels by d.world; d.land only needs exact columns for next-door neighbour lots or water hut!
    {
      const L = d.land, cx = d.world.sx / 2, cz = d.world.sz / 2;
      let r = 64, anyNb = false;
      for (const i of [-1, 1]) if (L.T.built(i)) {
        anyNb = true;
        const q = L.slot(i);
        r = Math.max(r, Math.hypot(Math.max(cx - q.x0, q.x0 + q.sx - cx), Math.max(cz, SLOT - cz)));
      }
      const h = PP.hutOut ? L.T.hutBox() : null;
      if (h) {
        anyNb = true;
        r = Math.max(r, (Math.hypot(Math.max(cx - h[0], h[2] - cx), Math.max(cz - h[1], h[3] - cz)) + 8) / 1.88);
      }
      const liveStart = isLiveStart && d.zoom > .65;
      L.lodC = liveStart ? 16 : anyNb ? Math.min(r, 140) / 2 : 32;
    }
    store.set('pv', { seed: d.seed, v }); const si = $('.seedin', this.root); if (si && document.activeElement !== si) si.value = this.code();
    const T = HTYPES[d.plan.type], B = BIOME_UI[PP.biome], sl = siteList(PP.site, seed), lotA = Math.round(d.world.sx * d.world.sz * .04);
    // the scene in words, then what else is around
    const sc = siteScene(PP.site), ss = siteSet(PP.site), more = [];
    if (ss.town) more.push(tr('улица с соседями', 'a street with neighbours')); if (ss.sea && ss.lake) more.push(tr('озеро сбоку', 'a lake at the side')); if (ss.river && (ss.sea || ss.lake)) more.push(ss.sea ? tr('река впадает в море', 'a river falls into the sea') : tr('река течёт через озеро', 'a river runs through the lake'));
    if (d.land && d.land.T.topo) more.push(...d.land.T.topo());
    const S = sc[0] + ' ' + sc[1] + (sc[1] === tr('На улице', 'On a street') || !more.length ? '' : ' · ' + more.join(' · '));
    if (!this.home) $('.pvname', this.root).innerHTML = `<b>${tr('Вариант', 'Variant')} ${v + 1}/${NVAR}</b> · ${T.e} ${T.n} · ${d.plan.area} ${tr('м²', 'm²')} · ${tr('участок {0} сот.', 'lot {1} m²', (lotA / 100).toFixed(1), lotA)}<br>${S} · ${B[0]} ${B[1]}`;
    this.varUI(); if (newLot) this.pack();
    const hw = this.hutWet(); if (hw !== this._hw) { this._hw = hw; if (this.otab === 'l') this.render(); }   // a random place: the seed decided about the water
    if (d.lookHut) {   // the 🎣 switch was just turned on: look across the lot at the hut, on the water or in the garden, and step back until it is in the picture
      d.lookHut = 0; const W = d.world, r = d.land.T.hutRect(), o = !r && (W.meta.outs || []).find(o => o.k === 'hut'), q = r || (o && [o.x0, o.z0, o.x1, o.z1]);
      if (q) { const cx = W.sx / 2, cz = W.sz / 2, dx = (q[0] + q[2]) / 2 - cx, dz = (q[1] + q[3]) / 2 - cz, half = .5 * Math.hypot(W.sx, W.sz);
        d.auto = false; d.yaw = Math.atan2(-dx, -dz) + .35; d.pitch = .62; d.zoom = clamp(1.3 * (Math.hypot(dx, dz) + 24) / half, 1.05, 2.6); } }
    if (d.land && this.built && this.built.land && typeof gl !== 'undefined' && gl && this.root && String(this.draw).length > 30) {
      const ov = d.zoom > .65;
      d.land.noX = ov; d.land.noGen = ov;
      d.land.update(d.world.sx / 2, GY + d.land.ly, d.world.sz / 2, 12);
    }
  },
  varUI() { const v = this.demo.v; $$('.vt', this.root).forEach((c, i) => { c.classList.toggle('on', i === v); c.classList.toggle('lo', i < v); }); },
  setVar(v) { const d = this.demo; v = clamp(v, 0, NVAR - 1); if (v === d.v) return; d.v = v; Sfx.play('ui'); this.varUI(); this.build(); },
  // 🎲 random house, lot and world options (furniture and creatures stay) + a new seed
  shuffle() {
    const r = a => a[Math.floor(Math.random() * a.length)], d = this.demo;
    const site = SITES.filter(k => k !== 'town' && Math.random() < (k === 'island' ? .15 : .3));
    const some = (map, pr) => Object.keys(map).filter(() => Math.random() < pr);
    Object.assign(P, { type: r(HTYPE_IDS.concat(Object.keys(HGROUPS))), floors: r([1, 1, 2, 2, 2, 2, 3, 3]), beds: r([1, 2, 2, 3, 3, 4, 5]), baths: r([1, 1, 2, 2, 3]), area: r([0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7]), extras: (Math.random() < .33 ? ['garage'] : []).concat(P.extras.includes('furnish') ? ['furnish'] : []), roof: 'any', style: 'any',
      lot: r([1, 2, 3, 3, 4, 4, 5, 5, 6, 7]), water: some(WATER, .5), outs: some(OUTS, .3), yard: some(YARD, .66), trees: r([1, 1, 2]), fence: r([0, 1, 1, 2]), site, biome: r(BIOMES.slice(0, 6)), town: 1, nb: r(['any', 'none', 'hamlet', 'hamlet', 'street', 'street', 'dense']), way: r(['any', 'any', 'any', 'none', 'track', 'road', 'highway']), relief: RELIEF.filter(() => Math.random() < .2) });
    d.seed = Seed.rnd(); d.v = 0; d.auto = true; P.hs = P.ls = 0; this.fresh(); store.set('params', P); this.render(); this.build();
  },
  draw(t, dt) {
    const d = this.demo; if (!d) return;
    if (this.home) { if (this.sv) Picker.drawLand(this.sv, 0, 10); return; }
    Anim.tick(t);
    if (this.regenT ? now() >= this.regenT : !d.world) this.build();
    if (d.land && d.land._idle && d.land._progGoal && d.land.fogR < d.land._progGoal) {
      d.land.fogR = Math.min(d.land._progGoal, Math.round(d.land.fogR * 1.6));
      d.land._idle = false;
    }
    Picker.drawCard(d, dt, 10); this.tiles(dt);
  },
  render() {
    // Three parts, three tabs: the house, the lot, the world around. Each has its own generator and its own 🎲 (another one, the other two stay),
    // and only the options of the open part are shown
    const secs = OPTS.filter(o => o.h), cur = secs.find(o => o.d === this.otab) || secs[0]; let sec = null;
    $('.opts', this.root).innerHTML = `<div class="otabs">${secs.map(o => `<button class="btn sm${o === cur ? ' on' : ''}" data-act="otab" data-t="${o.d}"><i>${o.e}</i><span>${o.h}</span></button>`).join('')}</div>` +
      `<div class="oh"><span>${tr('Остальное не меняется', 'The rest stays as it is')}</span><button class="btn sm" data-act="dice-${cur.d}">🎲 ${cur.a}</button></div>` + OPTS.map(o => {
      if (o.h) { sec = o; return ''; } if (sec !== cur) return '';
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
      if (o.names) nm = P[o.k] === 'any' ? tr('случайно', 'random') : o.v.filter(x => P[o.k].includes(x[0])).map(x => o.k === 'outs' && x[0] === 'hut' && this.hutWet() ? tr('рыболовный домик на воде', 'fishing hut on the water') : x[2]).join(', ') || tr('нет', 'none');
      return `<div class="opt${nm || o.t === 'multi' || o.t === 'rng' ? ' wide' : ''}${o.names ? ' full' : ''}${o.t === 'tree' ? ' full wr' : o.v && o.v.length > 6 && o.t === 'seg' ? ' wr' : ''}"><div class="lab"><i>${o.e}</i><span>${o.n}${nm ? `<small${o.names ? ' class="lc"' : ''}>${nm}</small>` : ''}</span></div><div class="ctl">${ctl}</div></div>`;
    }).join('');
  },
  // By a sea, a lake, a river or on an island the fishing hut stands on the water at the edge of the lot (Terr.hutPlan); on dry land in the garden
  hutWet() { const s = siteSet(Array.isArray(P.site) ? P.site : this.PP ? this.PP.site : []); return !!(s.wat || s.island); },
  click(e) {
    const b = e.target.closest('button'), row = e.target.closest('.wrow');
    if (!b) { if (row && !e.target.closest('label,input')) this.pick(row.dataset.id); return; }
    const k = b.dataset.k, a = b.dataset.act, d = this.demo;
    if (b.dataset.v != null && b.classList.contains('vt')) return this.setVar(+b.dataset.v);
    if (b.dataset.cut != null) { d.cut = +b.dataset.cut; d.auto = false; return this.cutUI(); }
    if (b.dataset.id) return Worlds.act(a, b.dataset.id);
    if (k) {
      const o = OPTS.find(o => o.k === k);
      if (o.t === 'num') P[k] = clamp(P[k] + +b.dataset.d, o.min, o.max);
      else if (o.t === 'multi') { const v = b.dataset.v, a = Array.isArray(P[k]) ? P[k] : [];
        P[k] = v === 'any' ? 'any' : o.v.map(x => x[0]).filter(x => (x === v) !== a.includes(x));
        if (k === 'outs' && v === 'hut' && P[k].includes(v)) d.lookHut = 1; }   // turned on: the preview turns to the hut once it is built (see build)
      else { const v = b.dataset.v; if (k === 'biome' || k === 'site') this.pin(); P[k] = isNaN(+v) ? v : +v; }
      store.set('params', P); this.render(); this.regenT = now() + 350; return;
    }
    if (a === 'gen') Game.play();
    else if (a === 'new') { if (this.sel === 'new') { this.fold = !this.fold; store.set('fold', this.fold); this.root.classList.toggle('fold', !!this.fold); } else { this.fold = false; store.set('fold', false); this.root.classList.remove('fold'); this.pick('new'); } }
    else if (a === 'otab') { Sfx.play('ui'); this.otab = b.dataset.t; store.set('otab', this.otab); this.render(); }
    else if (a === 'join') Net.ask();
    else if (a === 'pals') Pal.open();
    else if (a === 'open') Save.resume(this.sel);
    else if (a === 'copy') Save.copy(this.code());
    else if (a === 'shuffle') { Sfx.init(); Sfx.play('ok'); this.shuffle(); }
    else if (a === 'seed') { Sfx.play('ui'); this.setSeed(Seed.rnd()); store.set('params', P); }
    else if (a && a.startsWith('dice-')) { Sfx.play('ui'); this.dice(a.slice(5)); }
  },
};
