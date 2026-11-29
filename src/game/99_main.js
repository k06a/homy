// ---------- главный цикл и состояния ----------
const Game = {
  state: 'start',
  generate() {
    if (typeof Picker === 'undefined') { toast('🚧 Генератор домов — в следующей версии'); return; }
    UIStart.hide(); Picker.open(P);
  },
  resume() { if (typeof Save !== 'undefined') Save.resume(); },
  toStart() { this.state = 'start'; UIStart.show(); },
  enter(card) {
    if (typeof Walk === 'undefined') { toast('🚧 Прогулка по дому — в следующей версии'); return; }
    Picker.close(card); Walk.enter(card.world);
  },
  draw(t, dt) {
    if (this.state === 'pick') Picker.draw(t, dt);
    else if (this.state === 'walk' && typeof Walk !== 'undefined') Walk.draw(t, dt);
  },
};

// версия + проверка обновлений (для теста на лету)
(function version() {
  const d = new Date(BUILD.t), p = n => String(n).padStart(2, '0');
  $('#ui').appendChild(el(`<div id="ver">v${BUILD.n} · ${p(d.getHours())}:${p(d.getMinutes())}</div>`));
  if (!/^https?:/.test(location.protocol)) return;
  const check = () => fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(v => {
    if (v.n > BUILD.n && !$('#upd')) {
      const b = el(`<button id="upd" class="btn go">🔄 Обновить до v${v.n}</button>`);
      b.onclick = () => { location.href = location.pathname + '?v=' + v.n; };
      $('#ui').appendChild(b);
    }
  }).catch(() => {});
  setInterval(check, 45000); setTimeout(check, 4000);
})();

// запрет жестов страницы (зум/скролл) на iPad
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll,.opts,input')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// ошибки — на экран, чтобы их было видно при тесте на планшете
addEventListener('error', e => toast('⚠️ ' + (e.message || 'ошибка') + (e.lineno ? ' @' + e.lineno : ''), 6000));
addEventListener('unhandledrejection', e => toast('⚠️ ' + (e.reason && e.reason.message || e.reason), 6000));

let lastT = now();
function frame() {
  const t = now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  Lib.pump(6);
  if (typeof Render !== 'undefined') Render.frame(t / 1000, dt);
  requestAnimationFrame(frame);
}
window.G = { Game, Lib, P, Picker, Render, Walk, Build, Save, Catalog, Favs };
Game.toStart();
requestAnimationFrame(frame);
