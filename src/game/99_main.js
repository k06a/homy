// ---------- главный цикл и состояния ----------
const Game = {
  state: 'start',
  generate() {
    if (typeof Picker === 'undefined') { toast(tr('🚧 Генератор домов — в следующей версии', '🚧 House generator is coming soon')); return; }
    UIStart.hide(); Picker.open(P);
  },
  resume() { const l = Save.list(); if (l.length) Save.resume(l[0].id); },
  toStart() { this.state = 'start'; UIStart.show(); },
  enter(card) {
    if (typeof Walk === 'undefined') { toast(tr('🚧 Прогулка по дому — в следующей версии', '🚧 Walk mode is coming soon')); return; }
    if (!(Lib.done && Lib.loaded >= Lib.total)) { toast(tr('📦 Библиотека ещё загружается…', '📦 The library is still loading…')); return; }
    const lot = card.world;
    const PP = Picker.PP || P;
    if (!lot.meta.furn) furnishWorld(lot, PP);
    Picker.close(card); lot.free();
    // участок вшивается в бесконечный мир; мебель переезжает вместе с ним
    const land = new Land((Math.random() * 1e9) | 0, lot, null, { site: PP.site, biome: PP.biome, town: PP.town, pets: PP.pets, bx: lot.meta.back });
    for (const i of lot.insts) if (i) land.addInst(makeInst(i.it, i.x, i.y + land.ly, i.z, i.r, i.slots, i.vo, i.h));
    Save.create(land); Walk.enter(land); Fauna.starter(lot.meta, PP);
  },
  draw(t, dt) {
    if (this.state === 'start') UIStart.draw(t, dt);
    else if (this.state === 'pick') Picker.draw(t, dt);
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
      const b = el(`<button id="upd" class="btn go">${tr('🔄 Обновить до', '🔄 Update to')} v${v.n}</button>`);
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

// смена языка: настройка запоминается, страница перезагружается (в прогулке — с сохранением и автопродолжением)
function setLang(l) {
  store.set('lang', l);
  if (Game.state === 'walk') Save.now();
  setTimeout(() => location.reload(), 150);
}

// ошибки — на экран, чтобы их было видно при тесте на планшете
addEventListener('error', e => toast('⚠️ ' + (e.message || tr('ошибка', 'error')) + (e.lineno ? ' @' + e.lineno : ''), 6000));
addEventListener('unhandledrejection', e => toast('⚠️ ' + (e.reason && e.reason.message || e.reason), 6000));

let lastT = now(), fpsT = 0, fpsN = 0, fpsMs = 0;
function frame() {
  const t = now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  Lib.pump(6);
  Render.frame(t / 1000, dt);
  if (Save.wantThumb && Game.state === 'walk') Save.grab();
  // счётчик кадров (виден в меню ☰)
  fpsN++; fpsMs += now() - t;
  if (t - fpsT > 500) { const e = $('#fps'); if (e) e.textContent = `⏱ ${Math.round(fpsN * 1000 / (t - fpsT))} ${tr('к/с', 'fps')} · ${(fpsMs / fpsN).toFixed(1)} ${tr('мс', 'ms')} · ${Render.rt.w}×${Render.rt.h} · ${Stats.lastDraws} draw · ${Math.round(Stats.lastTris / 1000)}k tri`; fpsT = t; fpsN = 0; fpsMs = 0; }
  requestAnimationFrame(frame);
}
// бенчмарк: n кадров подряд с ожиданием GPU (readPixels) → среднее время полного кадра в мс
function bench(n) {
  const px = new Uint8Array(4), t0 = now();
  for (let i = 0; i < n; i++) { Render.frame(now() / 1000, 1 / 60); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return { ms: +((now() - t0) / n).toFixed(2), draws: Stats.draws, tris: Math.round(Stats.tris) };
}
window.G = { Game, Lib, P, Picker, Render, Walk, Build, Save, Worlds, DB, Catalog, Favs, Stats, Fauna, bench, dbg: { genPlan, buildHouse, furnishWorld, makeInst } };
// сохраняемся, когда вкладку сворачивают; при потере WebGL-контекста (бывает на планшетах) — перезагрузка с автопродолжением
document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'walk') Save.now(); });
addEventListener('pagehide', () => { if (Game.state === 'walk') Save.now(); });
addEventListener('beforeunload', () => { if (Game.state === 'walk') Save.pos(); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (Game.state === 'walk') Save.now(); setTimeout(() => location.reload(), 400); });
// старт: если игрок был в мире — сразу возвращаем его туда же (перезагрузка страницы ничего не теряет)
(async () => {
  await Save.legacy();
  const cur = store.get('cur');
  if (cur && Save.list().some(e => e.id === cur)) { toast(tr('⏳ Загружаем мир…', '⏳ Loading the world…'), 4000); if (await Save.resume(cur)) return; }
  Game.toStart();
})();
requestAnimationFrame(frame);
