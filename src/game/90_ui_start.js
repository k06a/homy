// ---------- стартовый экран: параметры дома ----------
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
// подпись выбранного варианта (для вариантов-эмодзи): тип дома, место, природа
const OPT_NAME = { type: v => HTYPES[v] && HTYPES[v].n, site: v => SITE_UI[v] && SITE_UI[v][1], biome: v => BIOME_UI[v] && BIOME_UI[v][1] };
const P = Object.assign({}, DEFAULTS, store.get('params', {}));

const UIStart = {
  root: null,
  show() {
    if (!this.root) {
      this.root = el(`<div id="start"><div class="pvw"><div class="pvhint">${tr('👆 крути · 🤏 зумь — примерно такой дом получится', '👆 rotate · 🤏 zoom — your house will look roughly like this')}</div></div><div class="card px">
        <div class="hrow"><h1>🏡 Home Sweet Home</h1><div class="lang"><button class="btn sm${LI ? '' : ' on'}" data-lang="ru">RU</button><button class="btn sm${LI ? ' on' : ''}" data-lang="en">EN</button></div></div>
        <div class="sub">${tr('Собери параметры — сгенерируем несколько домов на выбор 👇', 'Set the options — several houses will be generated to choose from 👇')}</div>
        <div class="opts"></div>
        <div class="foot">
          <div class="libbar" id="libbar"><b></b><span></span></div>
          <button class="btn hidden" data-act="worlds">💾</button><button class="btn hidden" data-act="cont">${tr('▶️ Продолжить', '▶️ Continue')}</button>
          <button class="btn big go" data-act="gen">${tr('✨ Сгенерировать', '✨ Generate')}</button>
        </div></div></div>`);
      $('#ui').appendChild(this.root);
      this.root.addEventListener('click', e => this.click(e));
      Lib.onChange(() => this.lib());
      // живое превью: дом по текущим настройкам, можно крутить и зумить
      const v = $('.pvw', this.root);
      this.demo = { seed: (Math.random() * 1e9) | 0, world: null, plan: null, yaw: 3.75, pitch: .55, zoom: 1.3, cut: 0, auto: true, cam: new Camera(), view: v, lbl: [] };
      Picker.bind(v, () => this.demo);
    }
    this.regenT = now();
    this.root.classList.remove('hidden');
    this.render(); this.lib();
    this.refresh();
  },
  refresh() { if (!this.root) return; const has = Save.has(); $('[data-act=cont]', this.root).classList.toggle('hidden', !has); $('[data-act=worlds]', this.root).classList.remove('hidden'); },
  hide() { if (this.root) this.root.classList.add('hidden'); const d = this.demo; if (d && d.world) { d.world.free(); d.world = null; } },
  draw(t, dt) {
    const d = this.demo; if (!d) return;
    if (this.regenT && now() >= this.regenT) {
      this.regenT = 0; if (d.world) d.world.free();
      d.plan = genPlan(P, d.seed, 1, 0); d.world = buildHouse(d.plan, P); d.world.markAll();
    }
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
    const k = b.dataset.k;
    if (k) {
      const o = OPTS.find(o => o.k === k);
      if (o.t === 'num') P[k] = clamp(P[k] + +b.dataset.d, o.min, o.max);
      else { const v = b.dataset.v; P[k] = isNaN(+v) ? v : +v; }
      store.set('params', P); this.render(); this.regenT = now() + 350; return;
    }
    if (b.dataset.act === 'gen') Game.generate();
    if (b.dataset.act === 'cont') Game.resume();
    if (b.dataset.act === 'worlds') Worlds.open();
  },
  lib() {
    const bar = $('#libbar', this.root); if (!bar) return;
    $('b', bar).style.width = (Lib.frac() * 100).toFixed(1) + '%';
    $('span', bar).textContent = Lib.loaded >= Lib.total && Lib.done ? `${tr('📦 Библиотека', '📦 Library')}: ${Lib.total} ${tr('предметов', 'items')} ✓` : `${tr('📦 Библиотека', '📦 Library')}: ${Lib.loaded}/${Lib.total}…`;
  },
};
