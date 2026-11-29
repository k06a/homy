// ---------- стартовый экран: параметры дома ----------
const DEFAULTS = { floors: 2, beds: 3, baths: 2, garage: 0, garden: 2, pool: 1, trees: 1, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', furnish: 1 };
const OPTS = [
  { k: 'floors', e: '🏢', n: 'Этажи', t: 'seg', v: [[1, '1'], [2, '2'], [3, '3']] },
  { k: 'beds', e: '🛏️', n: 'Спальни', t: 'num', min: 1, max: 6 },
  { k: 'baths', e: '🛁', n: 'Ванные', t: 'num', min: 1, max: 3 },
  { k: 'garage', e: '🚗', n: 'Гараж', t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'roof', e: '🏠', n: 'Крыша', t: 'seg', v: [['any', '🎲'], ['flat', '▬'], ['gable', '⛺'], ['hip', '🔺']] },
  { k: 'style', e: '🎨', n: 'Стиль', t: 'seg', v: [['any', '🎲'], ['brick', '🧱'], ['modern', '⬜'], ['wood', '🪵']] },
  { k: 'furnish', e: '🪑', n: 'Мебель', t: 'seg', v: [[0, '🚫 пусто'], [1, '✅ базовая']] },
  { k: 'garden', e: '🌳', n: 'Сад', t: 'seg', v: [[0, '🚫'], [1, '🌱 мал.'], [2, '🌳 большой']] },
  { k: 'pool', e: '🏊', n: 'Бассейн', t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'trees', e: '🌲', n: 'Деревья', t: 'seg', v: [[0, '🚫'], [1, 'мало'], [2, 'много']] },
  { k: 'flowers', e: '🌷', n: 'Клумбы', t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'terrace', e: '⛱️', n: 'Терраса', t: 'seg', v: [[0, '🚫'], [1, '✅']] },
  { k: 'fence', e: '🚧', n: 'Забор', t: 'seg', v: [[0, '🚫'], [1, '🪵'], [2, '🌿']] },
];
const P = Object.assign({}, DEFAULTS, store.get('params', {}));

const UIStart = {
  root: null,
  show() {
    if (!this.root) {
      this.root = el(`<div id="start"><div class="pvw"><div class="pvhint">👆 крути · 🤏 зумь — примерно такой дом получится</div></div><div class="card px">
        <h1>🏡 Home Sweet Home</h1>
        <div class="sub">Собери параметры — сгенерируем несколько домов на выбор 👇</div>
        <div class="opts"></div>
        <div class="foot">
          <div class="libbar" id="libbar"><b></b><span></span></div>
          <button class="btn hidden" data-act="cont">▶️ Продолжить</button>
          <button class="btn big go" data-act="gen">✨ Сгенерировать</button>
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
    $('[data-act=cont]', this.root).classList.toggle('hidden', !(typeof Save !== 'undefined' && Save.has()));
  },
  hide() { if (this.root) this.root.classList.add('hidden'); const d = this.demo; if (d && d.world) { d.world.free(); d.world = null; } },
  draw(t, dt) {
    const d = this.demo; if (!d) return;
    if (this.regenT && now() >= this.regenT) {
      this.regenT = 0; if (d.world) d.world.free();
      d.plan = genPlan(P, d.seed, 1); d.world = buildHouse(d.plan, P); d.world.markAll();
    }
    Anim.tick(t); Picker.drawCard(d, dt, 10);
  },
  render() {
    $('.opts', this.root).innerHTML = OPTS.map(o => {
      let ctl = '';
      if (o.t === 'seg') ctl = o.v.map(([v, l]) => `<button class="btn sm${P[o.k] == v ? ' on' : ''}" data-k="${o.k}" data-v="${v}">${l}</button>`).join('');
      else ctl = `<button class="btn sm" data-k="${o.k}" data-d="-1">➖</button><span class="num">${P[o.k]}</span><button class="btn sm" data-k="${o.k}" data-d="1">➕</button>`;
      return `<div class="opt"><div class="lab"><i>${o.e}</i>${o.n}</div><div class="ctl">${ctl}</div></div>`;
    }).join('');
  },
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.k;
    if (k) {
      const o = OPTS.find(o => o.k === k);
      if (o.t === 'num') P[k] = clamp(P[k] + +b.dataset.d, o.min, o.max);
      else { const v = b.dataset.v; P[k] = isNaN(+v) ? v : +v; }
      store.set('params', P); this.render(); this.regenT = now() + 350; return;
    }
    if (b.dataset.act === 'gen') Game.generate();
    if (b.dataset.act === 'cont') Game.resume();
  },
  lib() {
    const bar = $('#libbar', this.root); if (!bar) return;
    $('b', bar).style.width = (Lib.frac() * 100).toFixed(1) + '%';
    $('span', bar).textContent = Lib.loaded >= Lib.total && Lib.done ? `📦 Библиотека: ${Lib.total} предметов ✓` : `📦 Библиотека: ${Lib.loaded}/${Lib.total}…`;
  },
};
