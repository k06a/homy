// ---------- main loop and states ----------
const Game = {
  state: 'start',
  up: false,   // the start has ended: the player is in the world of the last visit or the start screen is shown. Whatever starts by itself waits for it
  // "Create": enter the house shown on the start screen
  play() {
    const d = UIStart.demo; if (!d) return;
    if (!(Lib.done && Lib.loaded >= Lib.total)) { toast(tr('📦 Библиотека ещё загружается…', '📦 The library is still loading…')); return; }
    if (UIStart.regenT || !d.world) UIStart.build();
    this.enter(d);
  },
  toStart() { this.state = 'start'; UIStart.show(); },
  enter(card) {
    const lot = card.world, PP = UIStart.PP || P, prevLand = card.land;
    const hadFullFurn = !!lot.meta.furn;
    if (!hadFullFurn && !lot.meta.furnExt) Picker.furnExt(lot, PP);
    // Carry ALL pre-computed Lv/Settle/Road/Rail/Air/Port/Mill/Pen/Rare caches from preview Land BEFORE UIStart.hide() calls Land.free()
    const prevOk = prevLand && prevLand.seed === (UIStart.seed() | 0);
    const prevT = prevOk ? prevLand.T : null;
    const savedLods = [];
    let savedT = null;
    if (prevT) {
      // (what a preview terrain leaves is only what is the same in every mode: Terr.left)
      savedT = prevT.left();
      if (prevLand.lods) {
        for (let k = 0; k < prevLand.lods.length; k++) {
          if (prevLand.lods[k] && prevLand.lods[k].size) {
            savedLods[k] = new Map(prevLand.lods[k]);
            prevLand.lods[k].clear(); // transfer ownership of GPU QMesh VBOs so UIStart.hide() does not free them!
          }
        }
      }
    }
    card.world = null; UIStart.hide();
    const land = new Land(UIStart.seed() | 0, lot, null, { site: PP.site, biome: PP.biome, town: PP.town, life: (PP.life || LIFE).slice(), bx: lot.meta.back, gw: PP.gw | 0, road: wayOpt(PP), ferry: PP.ferry, hut: PP.hutOut, relief: (PP.relief || []).slice() });
    land.T.adopt(savedT);
    for (let k = 0; k < savedLods.length; k++) if (savedLods[k] && land.lods[k]) {
      for (const [lk, lv] of savedLods[k]) if (!lv.f) land.lods[k].set(lk, lv);
    }
    // the things of the lot as they stand in the land (the plan of the house is the lot's: only a lot can be furnished, never the land)
    const setDown = () => lot.insts.filter(i => i).map(i => { const mi = makeInst(i.it, i.x, i.y + land.ly, i.z, i.r, i.slots, i.vo, i.h); land.addInst(mi); return mi; });
    const extInsts = setDown();
    if (!hadFullFurn) requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {   // all of it right after Frame 1 paints
      if (Walk.w !== land) return;
      Net.mute++;
      try {
        for (const mi of extInsts) land.removeInst(mi);
        Picker.ensureFullFurn(lot, PP); setDown();
      } finally { Net.mute--; }
    }, 16)));
    // Zero-copy GPU handoff: keep lot's existing GPU meshes via _bootLot so Frame #1 renders the full house in <5ms (0 '1-brick' delay)!
    for (const b of lot.fb.values()) b.mesh.free(); lot.fb.clear();
    land.attachBootLot(lot);
    if (typeof gl !== 'undefined' && gl && land.fdirty && land.fdirty.size) {
      for (const k of [...land.fdirty]) { land.fdirty.delete(k); land.buildFurn(k); }
    }
    land.code = UIStart.code(); Save.create(land);
    Walk.starterQ = [lot.meta, PP];
    Walk.enter(land);
    land._deferPool = 1;
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      land._deferPool = 0; land.qT = 0;
      if (Walk.w === land && LodPool.use(land) && Walk.p) {
        const px = Walk.p.x, pz = Walk.p.z, cx0 = Math.floor(px) >> 4, cz0 = Math.floor(pz) >> 4;
        StShare.tick(land, px, pz); FarShare.tick(land);
        Settle.warm(land, px, pz); Roads.warm(land, px, pz);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const cx = cx0 + dx, cz = cz0 + dz, ck = ckey(cx, cz);
          if (!land.cols.has(ck) && !land.gpend.has(ck) && land.genOk(cx, cz, ck)) {
            LodPool.gen(land, cx, cz, -20 + Math.abs(dx) + Math.abs(dz), true);
          }
        }
        LodPool.flush();
      }
    }, 16)));
  },
  draw(t, dt) {
    if (this.state === 'start') UIStart.draw(t, dt);
    else if (this.state === 'walk') Walk.draw(t, dt);
  },
};

// a request with a time limit for the whole answer, body included (read turns the response into the value)
function timed(u, o, ms, read) {
  const c = typeof AbortController !== 'undefined' ? new AbortController() : null, k = c && setTimeout(() => c.abort(), ms);
  return fetch(u, c ? { ...o, signal: c.signal } : o).then(r => { if (!r.ok) throw new Error('http ' + r.status); return read(r); }).finally(() => clearTimeout(k));
}
// version, update check and short release notes (written in Russian and English: every other language reads the English ones)
const News = {
  root: null, mode: '', notes: [], n: 0, known: 0,
  open(mode, notes, n) {
    this.mode = mode; this.notes = notes; this.n = n;
    if (!this.root) { this.root = el('<div id="news" class="px hidden"></div>'); $('#ui').appendChild(this.root); this.root.addEventListener('click', e => this.click(e)); }
    this.render(); this.root.classList.remove('hidden');
  },
  close() { if (this.root) this.root.classList.add('hidden'); },
  // a newer build is on the device, whole and checked (see stage): an update button with the notes appears
  found(v) {
    if (!v || !(v.n > (this.known || BUILD.n))) return; this.known = v.n;
    const notes = (v.notes || []).filter(x => x[0] > BUILD.n);
    let b = $('#upd'); if (!b) { b = el('<button id="upd" class="btn go"></button>'); $('#ui').appendChild(b); }
    b.textContent = `${tr('🔄 Обновить до', '🔄 Update to')} v${v.n}`;
    b.onclick = () => News.open('upd', notes, v.n);
    // on the start screen the notes show right away; during the game we do not distract: a button on top, notes on tap
    if (Game.state !== 'walk') News.open('upd', notes, v.n); else toast(`${tr('🔄 Вышло обновление', '🔄 Update available')} v${v.n}`, 3000);
  },
  render() {
    if (this.mode === 'diag') return this.renderDiag();
    if (this.mode === 'log') return this.renderLog();
    if (this.mode === 'err') return this.renderErr();
    const L = I18N.lang === 'ru' ? 0 : 1, upd = this.mode === 'upd';
    this.root.innerHTML = `<div class="nh"><b>${upd ? tr('🔄 Вышло обновление', '🔄 Update available') : tr('✨ Что нового', '✨ What’s new')} · v${this.n}</b></div>
      <div class="nl scroll">${this.notes.map(v => `<div class="nv">v${v[0]}</div><ul>${(v[L + 1] && v[L + 1].length ? v[L + 1] : v[1] || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('') || `<div class="nv">${tr('Исправления и улучшения', 'Fixes and improvements')}</div>`}</div>
      <div class="nf">${upd ? `<button class="btn" data-act="later">${tr('Позже', 'Later')}</button><button class="btn go" data-act="upd">${tr('🔄 Обновить', '🔄 Update')}</button>` : `<button class="btn go" data-act="later">${tr('👍 Понятно', '👍 Got it')}</button>`}</div>`;
  },
  click(e) { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act; if (a === 'upd') this.update(); else if (a === 'chk') this.check(true); else if (a === 'log') this.log(); else if (a === 'lcopy') this.copy(); else if (a === 'lshare') this.share(); else if (a === 'gre') this.restart(); else this.close(); },
  // ---- the log (Log in 00_util.js): after a crash the card opens by itself with the story of the visit that broke off;
  // from ☰ → System (🧾 on the 💥 row) or the updates card it shows that crash and the current visit. Copy and share hand the text
  // on, so a phone with no developer tools can still send it (share as a .txt file where the browser takes files).
  log(crash) { this.lc = !!crash; this.open('log', [], BUILD.n); },
  logText() { return this.mode === 'err' ? Guard.report() : this.lc ? Log.text(Log.crash) : Log.all(); },
  renderLog() {
    const C = this.lc || !Log.told ? Log.crash : null, d = C && new Date(C.at || C.t0);
    const why = !C ? tr('Сбоев не было', 'No crashes so far') : C.why === 'freeze'
      ? tr('Прошлый запуск завис и не ожил: страницу закрыли или перезагрузили в зависании. Где это было, видно в отчёте.', 'The last run froze and never came back: the page was closed or reloaded while hung. The report shows where it was.')
      : C.why === 'gl'
      ? tr('Прошлый запуск оборвался: графика потеряла контекст (обычно от нехватки видеопамяти).', 'The last run broke off: the graphics context was lost (usually out of video memory).')
      : tr('Прошлый запуск оборвался без закрытия страницы: обычно так браузер выгружает игру, которой не хватило памяти.', 'The last run broke off without the page closing: usually the browser unloads a game that ran out of memory.');
    this.root.innerHTML = `<div class="nh"><b>${this.lc ? tr('💥 Игра упала', '💥 The game crashed') : tr('🧾 Журнал', '🧾 Log')}</b></div>
      <div class="nv">${why}${C && !this.lc ? ' · ' + esc(d.toLocaleString()) : ''}</div><pre class="nlog scroll">${esc(this.logText())}</pre>
      <div class="nf"><button class="btn" data-act="later">${tr('Закрыть', 'Close')}</button><button class="btn" data-act="lcopy">${tr('📋 Копировать', '📋 Copy')}</button>${navigator.share ? `<button class="btn go" data-act="lshare">${tr('📤 Поделиться', '📤 Share')}</button>` : ''}</div>`;
    const pre = $('.nlog', this.root); if (pre) pre.scrollTop = pre.scrollHeight;   // the last lines are the ones that matter
  },
  // ---- an error (Guard in 01_guard.js): what broke, that the game goes on, and the whole report to copy or share (with a picture)
  err(E) { this.ge = E || Guard.last; this.open('err', [], BUILD.n); },
  renderErr() {
    const E = this.ge, r = E && Guard.sys.get(E.sys), rest = r && r.off > now(), n = Guard.errs.size;
    this.root.innerHTML = `<div class="nh"><b>${tr('⚠️ Ошибка в игре', '⚠️ Something broke')}</b></div>
      ${E ? `<div class="nv">${esc(E.sys)}${E.n > 1 ? ' ×' + E.n : ''}: ${esc(E.msg)}</div>` : ''}
      <div class="ng">${tr('Игра продолжает работать. Скопируйте отчёт и пришлите его разработчику.', 'The game goes on. Copy the report and send it to the developer.')}${rest ? ' ' + tr('Эта часть игры отдыхает {0} с и попробует снова.', 'This part of the game rests for {0} s and will try again.', Math.ceil((r.off - now()) / 1000)) : ''}${n > 1 ? ' ' + tr('Видов ошибок: {0}.', 'Kinds of errors: {0}.', n) : ''}</div>
      <pre class="nlog scroll">${esc(Guard.report())}</pre>
      <div class="nf"><button class="btn" data-act="later">${tr('Закрыть', 'Close')}</button><button class="btn" data-act="gre">${tr('🔄 Перезапустить', '🔄 Restart')}</button><button class="btn go" data-act="lcopy">${tr('📋 Копировать отчёт', '📋 Copy report')}</button>${navigator.share ? `<button class="btn go" data-act="lshare">${tr('📤 Поделиться', '📤 Share')}</button>` : ''}</div>`;
  },
  // the world is saved first: a restart loses nothing
  restart() { try { if (Game.state === 'walk') Save.now(); } catch (e) {} setTimeout(() => location.reload(), 300); },
  copy() {
    const t = this.logText(), ok = () => { toast(this.mode === 'err' ? tr('📋 Отчёт скопирован', '📋 Report copied') : tr('📋 Лог скопирован', '📋 Log copied'), 1800); Log.sent(); };   // the crash in it was handed over: it is not told again
    const old = () => { try { const a = el('<textarea readonly style="position:fixed;opacity:0"></textarea>'); a.value = t; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); const r = document.execCommand('copy'); a.remove(); r ? ok() : toast(tr('⚠️ Не удалось скопировать', '⚠️ Could not copy'), 2500); } catch (e) { toast(tr('⚠️ Не удалось скопировать', '⚠️ Could not copy'), 2500); } };
    try { navigator.clipboard.writeText(t).then(ok, old); } catch (e) { old(); }
  },
  share() {
    const t = this.logText(), name = `homy-v${BUILD.n}-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.txt`;
    let d = { title: 'Homy log v' + BUILD.n, text: t };
    try { const f = [new File([t], name, { type: 'text/plain' })]; if (this.mode === 'err' && Guard.png) f.push(new File([Guard.png], name.replace('.txt', '.jpg'), { type: 'image/jpeg' })); if (navigator.canShare && navigator.canShare({ files: f })) d = { title: d.title, files: f }; } catch (e) {}   // (the error card adds the picture of the moment)
    try { navigator.share(d).then(() => Log.sent(), e => { if (!e || e.name !== 'AbortError') this.copy(); }); } catch (e) { this.copy(); }
  },
  // ---- what the update checks found: the 🔄 row of ☰ → System and the card behind it (also a tap on the version label).
  // So a device that never offers an update says why: no worker in this window, no connection, the new build not served yet, no room.
  st: { srv: 0, at: 0, err: '', sw: '', last: null },
  diag() { this.open('diag', [], BUILD.n); this.check(true); },
  ago(t) { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 90 ? tr('{0} с назад', '{0} s ago', s) : tr('{0} мин назад', '{0} min ago', Math.round(s / 60)); },
  // the same as one sign (the ☰ row)
  icon() { const S = this.st, w = (S.last || {}).why; return this.ready > BUILD.n ? '⬇️' : S.err ? '📡' : !S.at ? '⏳' : S.srv <= BUILD.n ? '✅' : w === 'build' ? '⏳' : w === 'net' || w === 'cut' ? '📡' : w === 'store' ? '💾' : w === 'hash' || w === 'http' || w === 'err' ? '⚠️' : '⏳'; },
  // one line: the state of updates on this device
  line() {
    const S = this.st, L = S.last || {}, srv = S.srv;
    if (this.ready > BUILD.n) return tr('⬇️ v{0} скачана, можно обновиться', '⬇️ v{0} downloaded, ready to update', this.ready);
    if (this.going && !S.at) return tr('⏳ Проверяю…', '⏳ Checking…');
    if (S.err) return tr('📡 Нет связи с сервером', '📡 No connection to the server');
    if (!S.at) return tr('⏳ Ещё не проверял', '⏳ Not checked yet');
    if (srv <= BUILD.n) return tr('✅ Это последняя версия', '✅ This is the latest version');
    const w = L.why;
    return w === 'build' ? tr('⏳ v{0} ещё выкладывается на сервер', '⏳ v{0} is still being published', srv)
      : w === 'net' || w === 'cut' ? tr('📡 Загрузка v{0} прервалась, повторю', '📡 The download of v{0} broke off, will retry', srv)
      : w === 'hash' ? tr('⚠️ Скачанная v{0} не совпала с опубликованной', '⚠️ The downloaded v{0} did not match the published one', srv)
      : w === 'store' ? tr('💾 Нет места на устройстве для v{0}', '💾 No room on the device for v{0}', srv)
      : w === 'http' ? tr('⚠️ Сервер ответил ошибкой {0}', '⚠️ The server answered with error {0}', L.code || 0)
      : w === 'err' ? tr('⚠️ Ошибка загрузки: {0}', '⚠️ Download error: {0}', L.e || '?')
      : tr('⏳ Скачиваю v{0}…', '⏳ Downloading v{0}…', srv);
  },
  renderDiag() {
    const S = this.st, d = new Date(BUILD.t), p = n => String(n).padStart(2, '0'), L = S.last;
    const sw = S.sw === 'on' ? tr('работает', 'on') : S.sw === 'off' ? tr('не в этом окне (частный режим или перезагрузка без кэша)', 'not in this window (private mode or a reload past the cache)')
      : S.sw === 'none' ? tr('браузер не поддерживает', 'not supported by the browser') : S.sw === 'file' ? tr('страница открыта из файла', 'the page is opened from a file') : '…';
    const row = (i, k, v) => `<li><i>${i}</i> ${k}: <b>${v}</b></li>`;
    const body = `<div class="nv">${this.line()}</div><ul class="nd">` +
      row('🎮', tr('Запущена', 'Running'), `v${BUILD.n} · ${p(d.getHours())}:${p(d.getMinutes())}`) +
      row('🌐', tr('На сервере', 'On the server'), S.at ? (S.err ? '📡 ' + esc(S.e || '') : `v${S.srv}`) + ' · ' + this.ago(S.at) : '…') +
      row('💾', tr('Скачана', 'Downloaded'), this.ready > 0 ? `v${this.ready}` : '—') +
      row('⚙️', tr('Служба обновлений', 'Update worker'), sw) +
      (L && L.t ? row('🕓', tr('Последняя загрузка', 'Last download'), this.ago(L.t) + ` · ${esc(L.why || '')}${L.page ? ' · page v' + L.page : ''}${L.e ? ' · ' + esc(L.e) : ''}${L.len ? ` · ${L.len}/${L.vlen || '?'} B` : ''}${L.src && L.src.length ? ' · ' + esc(L.src.join(' ')) : ''}`) : '') +
      `</ul>`, foot = `<button class="btn" data-act="later">${tr('Закрыть', 'Close')}</button><button class="btn" data-act="log">${tr('🧾 Журнал', '🧾 Log')}</button><button class="btn" data-act="chk">${tr('🔍 Проверить', '🔍 Check')}</button>` +
      (this.ready > BUILD.n ? `<button class="btn go" data-act="upd">${tr('🔄 Обновить', '🔄 Update')}</button>` : '');
    // (the card is drawn again by every check that ends, now and then while somebody presses a button of it: a button replaced between the
    // press and the release gets no click, so the buttons stay as long as they are the same ones)
    if (this.foot === foot && this.root.querySelector('.nd')) { this.root.querySelector('.nl').innerHTML = body; return; }
    this.foot = foot; this.root.innerHTML = `<div class="nh"><b>${tr('🔄 Обновления', '🔄 Updates')}</b></div><div class="nl scroll">${body}</div><div class="nf">${foot}</div>`;
  },
  // the card and the ☰ row follow every check
  diagUp() { if (this.root && this.mode === 'diag' && !this.root.classList.contains('hidden')) this.render(); if (typeof Walk !== 'undefined' && Walk.verUp) Walk.verUp(); },
  // A newer build on the server is downloaded first; the button shows only when all of it is on the device. A download that
  // fails or stops half way shows nothing and is tried again at the next check. The first check also runs with nothing new,
  // so the kept copy never stays behind the page that runs. No request may hang a check for good (a connection that stalled
  // while the laptop slept): each has a time limit, and a check older than 4 minutes no longer blocks the next one.
  first: true, going: 0,
  async check(force) {
    if (!/^https?:/.test(location.protocol)) { this.st.sw = 'file'; return this.diagUp(); }
    if (this.going && Date.now() - this.going < 240000) return; const me = this.going = Date.now(), S = this.st; this.diagUp();
    try {
      const v = await timed('version.json?' + Date.now(), { cache: 'no-store' }, 20000, r => r.json()), newer = v && v.n > (this.known || BUILD.n);
      S.srv = v && v.n || 0; S.at = Date.now(); S.err = S.e = '';
      if (newer || force || (this.first && navigator.serviceWorker && navigator.serviceWorker.controller)) { this.first = false; const got = await this.stage(); if (newer && got > (this.known || BUILD.n)) this.found(got >= v.n ? v : { n: got, notes: (v.notes || []).filter(x => x[0] <= got) }); }
    } catch (e) { S.at = Date.now(); S.err = 'net'; S.e = String(e && (e.name === 'AbortError' ? 'timeout' : e.message || e)).slice(0, 80); }
    if (this.going === me) this.going = 0; this.diagUp();
  },
  // Bring the newer build onto this device. With the service worker (sw.js) the whole page is downloaded, checked against
  // the hash in version.json and kept in Cache Storage: from then on a reload gives it with no network. Without a worker
  // (an old browser, a private window) the page is fetched past the HTTP cache, which refreshes the copy a reload will use.
  // Answers the build number that is ready, 0 when nothing newer is, -1 when the server could not be reached.
  ready: 0,
  async stage() {
    let n = -1; const S = this.st;
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      S.sw = 'on';
      try { const j = await timed('sw-stage', { cache: 'no-store' }, 220000, r => r.json()); if (j && j.sw) { n = j.n | 0; S.last = j.last || null; } } catch (e) { S.last = { t: Date.now(), why: 'net' }; }
    } else {
      S.sw = navigator.serviceWorker ? 'off' : 'none';
      try { const m = /const BUILD=\{"n":(\d+)/.exec(await timed(location.href.split('#')[0], { cache: 'reload' }, 180000, r => r.text())); n = m ? +m[1] : 0; S.last = { t: Date.now(), why: n >= S.srv ? 'ok' : 'build', page: n }; }
      catch (e) { S.last = { t: Date.now(), why: 'net' }; }
    }
    if (n > this.ready) this.ready = n;
    return n;
  },
  // update: save the world and reload the page at the same address (after the reload the game returns to the same spot).
  // The button that leads here appears only after stage() has the new build on the device, so nothing is asked of the
  // network at this point. Called without one (a guest of a newer world), the build is brought first.
  busy: false,
  async update() {
    if (this.busy) return; this.busy = true;
    if (Game.state === 'walk') Save.now();
    toast(tr('⏳ Обновляемся…', '⏳ Updating…'), 5000);
    const got = this.ready > BUILD.n ? this.ready : await this.stage();
    if (got >= 0 && got <= BUILD.n) { this.busy = false; toast(tr('⏳ v{0} ещё выкладывается, попробуйте через минуту', '⏳ v{0} is still being published, try again in a minute', this.n || BUILD.n + 1), 5000); return; }
    if (got < 0) { this.busy = false; toast(tr('📡 Нет сети', '📡 No connection'), 4000); return; }
    try { sessionStorage.setItem('hsh.upd', String(BUILD.n)); } catch (e) {}
    Net.updating(got);   // playing together: the guests update too and come back to the same world
    // give the graphics memory back before leaving, so the next page in this tab gets a context for sure
    setTimeout(() => { this.leaving = true; try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) {} location.reload(); }, 300);
  },
};
(function version() {
  const d = new Date(BUILD.t), p = n => String(n).padStart(2, '0');
  $('#ui').appendChild(el(`<div id="ver">v${BUILD.n} · ${p(d.getHours())}:${p(d.getMinutes())}</div>`)).addEventListener('click', () => News.diag());   // a tap: the state of updates
  // after an update, show once what is new (to those who have played before)
  const seen = store.get('seen', store.get('params') || Save.has() ? BUILD.n - 1 : 0);
  if (BUILD.n && seen && seen < BUILD.n) { const l = NOTES.filter(v => v[0] > seen && v[0] <= BUILD.n); if (l.length) setTimeout(() => News.open('new', l, BUILD.n), 1500); }
  if (BUILD.n) store.set('seen', BUILD.n);
  // older builds updated through an address with ?v=N: put the plain address back, so a bookmark or a home screen icon keeps it
  if (/[?&]v=\d+/.test(location.search)) try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  // the reload after "Update" brought the same build again: say so instead of silently offering the button once more
  try { const u = sessionStorage.getItem('hsh.upd'); sessionStorage.removeItem('hsh.upd'); if (u && +u >= BUILD.n) setTimeout(() => toast(tr('⚠️ Страница перезагрузилась, но браузер отдал старую версию v{0}', '⚠️ The page reloaded, but the browser served the old v{0} again', BUILD.n), 6000), 2000); } catch (e) {}
  if (!/^https?:/.test(location.protocol)) return;
  // the worker that keeps a whole copy of the page (sw.js): the game starts and updates with no network
  if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  const check = () => News.check();
  setInterval(check, 45000); setTimeout(check, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();

// block page gestures (zoom/scroll) on iPad
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
// A touch move is the browser's only where something under the finger really scrolls (scrollsAt, 00_util.js); the answer is taken
// once, when the finger comes down, so a move over the view of the world asks no style of the page.
const touchScroll = new WeakMap();
document.addEventListener('touchstart', e => { touchScroll.set(e.target, scrollsAt(e.target)); }, { passive: true, capture: true });
document.addEventListener('touchmove', e => { let ok = touchScroll.get(e.target); if (ok === undefined) touchScroll.set(e.target, ok = scrollsAt(e.target)); if (!ok) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// language switch: at any moment, with no reload. Every text on the page follows by itself (see I18N in 00_util.js);
// the few things that depend on the language in another way (the notes of the update card) are redrawn here
function setLang(l) { if (l !== I18N.lang) I18N.set(l); }
I18N.subs.push(() => { if (News.root && !News.root.classList.contains('hidden')) News.render(); for (const s of $$('select.langsel')) s.value = I18N.lang; });
if (I18N.lang !== 'en' && I18N.lang !== 'ru') I18N.set(I18N.lang, true);

// (errors of the page go to Guard, 01_guard.js: the error card with the report)

// The GPU's own time per frame, where the browser has a timer (EXT_disjoint_timer_query_webgl2; Safari has none). The frame counter shows it
// beside the CPU time, so a frame held back by the browser (both small, the rate low) is told from one the GPU cannot draw in time.
const GpuT = {
  x: undefined, q: [], ms: 0, sum: 0, n: 0,
  begin() {
    if (this.x === undefined) try { this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (e) { this.x = null; }
    if (!this.x || this.q.length > 4 || this.on) return; const q = gl.createQuery(); if (!q) return; gl.beginQuery(this.x.TIME_ELAPSED_EXT, q); this.on = q;
  },
  end() {
    if (this.on) { gl.endQuery(this.x.TIME_ELAPSED_EXT); this.q.push(this.on); this.on = null; }
    while (this.q.length && gl.getQueryParameter(this.q[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.q.shift(); if (!gl.getParameter(this.x.GPU_DISJOINT_EXT)) { this.sum += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.n++; } gl.deleteQuery(q);
    }
  },
  take() { if (this.n) { this.ms = this.sum / this.n; this.sum = this.n = 0; } return this.x ? this.ms : -1; },
};
let lastT = now(), fpsT = 0, fpsN = 0, fpsMs = 0, memT = 0;
// The loop must outlive any error of one frame: the next frame is asked for in `finally` (a throw used to end the loop for good, a
// frozen picture). The systems inside are guarded one by one (Guard.arm), so what reaches here is the frame's own skeleton (drawing);
// Guard times the frame (a freeze names the system that took the time) and beats the watchdog
function frame() {
  const t0 = Guard.begin(); Land.fr = 1;   // inside a frame a read never makes land (32_land.js, block access)
  try { frameBody(); }
  catch (e) {
    Guard.fail('frame', e);
    if (VR.session && VR.mode === 'xr') throw e;   // (in a headset nobody reads it: VR.raf leaves the session to show it)
  } finally {
    Land.fr = 0; VR.raf(frame);   // inside an XR session the frames come from the headset
    if (Guard.grabQ) Guard.grab(); Guard.end(t0);
  }
}
function frameBody() {
  if (Perf.hold) { lastT = now(); return; }   // a bench draws its own still frames (Perf.gpu, 98_perf.js)
  const t = now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  if (Perf.on) Perf.fb(t);   // the profiler (98_perf.js): one test per frame while it is off
  if (t - memT > 1000) { memT = t; Lib.trim(t / 1000); if (t - (Mem.askT || 0) > 5000) { Mem.askT = t; LodPool.ask(); Mem.note(t); if (Walk.w) Settle.trim(Walk.w.T, t / 1000); } }
  Mem.step();   // one part of the count of what JavaScript holds (00_util.js)
  Wind.tick(dt); Quality.tick(t, dt);
  if (VR.mode !== 'xr') GpuT.begin(); Render.frame(t / 1000, dt); GpuT.end();
  if (Save.wantThumb && Game.state === 'walk') Save.grab();
  if (Game.state === 'start') UIStart.snap();   // a finished small picture of the start screen is copied off the canvas
  // frame counter (shown in the ☰ menu): what matters first (the rate and its target, the CPU and the GPU time), the line is cut on a narrow menu
  if (Perf.on) Perf.fe();
  { const d = now() - t; fpsN++; fpsMs += d; Quality.ms += (d - Quality.ms) * .05; Quality.gpu = typeof Wgpu !== 'undefined' && Wgpu.active && Wgpu.gpuMs >= 0 ? Wgpu.gpuMs : GpuT.x ? GpuT.ms : -1; }
  if (t - fpsT > 500) {
    const e = $('#fps'), rf = $('[data-rv=resf]'); Quality.seen = Math.round(fpsN * 1000 / (t - fpsT)); if (rf) rf.textContent = Walk.rngLabel('resf');   // the measured rate beside the slider of the picture
    if (e) {
      const wgLive = typeof Wgpu !== 'undefined' && Wgpu.active;
      const gMs = wgLive && Wgpu.gpuMs >= 0 ? Wgpu.gpuMs : GpuT.take();
      const apiTag = wgLive ? '⚡WebGPU · ' : '';
      e.textContent = `${apiTag}⏱ ${Math.round(fpsN * 1000 / (t - fpsT))} → ${Math.round(Quality.target())}${Quality.lim ? '🔒' : ''} ${tr('к/с', 'fps')} · CPU ${(fpsMs / fpsN).toFixed(1)} ${tr('мс', 'ms')}${gMs >= 0 ? ` · GPU ${gMs.toFixed(1)} ${tr('мс', 'ms')}` : ''} · Q${Quality.cur().toFixed(1)} · ${Render.rt.w}×${Render.rt.h} · ${Stats.lastDraws} draw · ${Math.round(Stats.lastTris / 1000)}k tri · ${Math.round(Mem.mb())}/${Math.round(Mem.budget)} MB`;
    }
    fpsT = t; fpsN = 0; fpsMs = 0;
  }
}
// A hidden tab (the browser minimised, another app or tab in front) gets no frames, and its timers may be held back to one a second
// or even one a minute. A shared world must go on there all the same: the owner sends what its residents, traffic and animals do,
// passes the poses of the guests along and answers the pings; a guest keeps its body and its link alive. A worker's timer is not held
// back, so its beats drive the step of the world without the picture (the frames come back by themselves with the tab).
const Bg = {
  w: null, t: 0, n: 0,
  want() { return !!document.hidden && !!Net.role && Game.state === 'walk'; },
  sync() { if (this.want()) this.go(); else this.stop(); },
  go() {
    if (this.w) return; this.t = now();
    try { this.w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); this.w.onmessage = () => this.step(); } catch (e) { this.w = null; }
  },
  stop() { if (this.w) { this.w.terminate(); this.w = null; } },
  step() {
    for (const q of Mq.all) q.ping();
    if (!this.want()) return this.stop();
    const t = now(), dt = Math.min(.05, (t - this.t) / 1000); this.t = t; lastT = t; this.n++;
    // each part on its own: a throw in the world (Walk.update) must not stop Net.tick, which keeps the link and heals the shared state
    // (build 392: a stale player vehicle threw in Lamps.tick every beat and Net.tick, which would have fixed it, never ran)
    for (const f of this.parts) try { f(dt, t); } catch (e) { Guard.fail('Bg', e); }
  },
  parts: [dt => Walk.update(dt), dt => Walk.meTick(dt), (dt, t) => Anim.tick(t / 1000), dt => Net.tick(dt)],
};
if (!IN_WORKER) { document.addEventListener('visibilitychange', () => Bg.sync()); setInterval(() => Bg.sync(), 1000); }
// the workers of the land rest with a hidden page whose world stands still (LodPool.nap)
if (!IN_WORKER) { let napT = 0; const nap = () => { if (document.hidden && !Bg.want()) LodPool.nap(); };
  document.addEventListener('visibilitychange', () => { clearTimeout(napT); if (!document.hidden) return; if (Mem.small()) nap(); else napT = setTimeout(nap, WK_CAP.nap * 1000); }); }
// benchmark: n frames in a row waiting for the GPU (readPixels) → average full frame time in ms
function bench(n) {
  const px = new Uint8Array(4), t0 = now();
  for (let i = 0; i < n; i++) { Render.frame(now() / 1000, 1 / 60); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return { ms: +((now() - t0) / n).toFixed(2), draws: Stats.draws, tris: Math.round(Stats.tris) };
}
window.G = {
  Bake, Epoch, FolkWork, Citizen, SettlePlan, SettleWork, TrackProf, LotGen, GenStore, VoxEditTree, HNav, HNAV_MODE, HNAV_TIER, HNAV_FLAG, SimState, SIM_KIND,
  BALC, ESCAPE, ESCAPE_GW, Smoke, SMOKE, Cover, COVER, Vis, VIS, Own, MILL, MILL_KIND, MILL_TW, MILL_POST, MILL_BODY, MILL_YAW, MillGen, Mill,
  Horizon, scrollsAt, Seaway, SEAWAY, Bascule, Shut, Runs, LightT, Bear, BEAR, Detail, DETAIL_ST, DETAIL_CUL,
  Finds, FINDS, FINDS_PLACES, PLACE_UI, Side, POOLW, Jobs, JobQ, Shares, JOB, JOB_WHO, Spawn, Vox, WK_CAP, ST_KEEP, MEM_BASE, MEM_ALL, LV, LVS,
  ART_NO, Drop, DROP, GRAV, MODQ, Facts, SP, Sp, Vine, FarmFolk, Neon, NEON, Edge, BUILD, Ground, GROUND, RdFar, RDFAR,
  Vill, Estate, EST_TY, Rotor, ROTOR, GENV, GFLOOR, Glow, GLOW, Glare, Halo, Shaft, SHAFT, WgpuAir, Tone, TONE, Hdr, Wgpu, Occ, Slip, SLIP, Pen, PEN, PEN_KIND,
  Herd, HERD, Flock, FLOCK_SP, Hull, HULL, Helm, HELM, Hover, HOVER, UFO_BODY, Weave, Sport, SPORT, SPORT_MD,
  Ball, BALL, Shape, SHC, Arm, ARM, RS, Ships, Port, SHIP, frame, Camera, Guard, GUARD, Perf, PERF_SCEN, GpuT,
  Till, TILL, TILL_K, TILL_V, Camp, CAMP, Under, UG, Hitch, HITCH, TOW, Fair, FAIR, Post, POST, Caravan, CARAVAN,
  Circus, CIRCUS, Dent, DENT, dentModel, Odds, ODD_KIND, Ice, ICE, Quake, QUAKE, Bloom, BLOOM, Farm, FARM, Field, FIELD, FIELD_GW,
  Night, NIGHT, Nest, NEST, Mote, Art, ART, ArtFx, ArtUI, ART_USE, Optic, Planets, ART_PLANETS, MIND_TOY, toast,
  Relax, RELAX, Anim, LightTex, Beam, Shade, SHADE, Lamps, LAMP, Grip, Flare, Fest, FEST, FEST_FOOD, FEST_ACT, IceVan, ICEVAN, Mind, MIND_SAY,
  Lock, LOCK, Dm, Bg, Grass, GRASS, Log, Jet, JET, Kin, KIN_JOG, Pilot, Plan, Rail, Train, MeshW, GENW, BoomCore,
  LightVol, LightW, Plaza, PlazaLife, ckey, Cold, COLD, coldEnc, coldDec, Flood, FLOOD, Wet, Recs, CellOut, cellRuns, MAT, Fix, FIX,
  FarLayer, FarCache, Roads, RD_CLS, Span, Tunnel, Xing, BRT_NAME, XG_NAME, Vcls, VCLS, Navi, Wx, WX, Arch, Fall,
  Pal, Core, Tool, Law, BigMap, Mem, Cars, CAR, LodPool, RayFar, Game, Mouse, Seed, Lib, Thumb, Hist, HistPanel,
  Cmd, Minimap, P, Picker, UIStart, Render, Walk, Build, Save, Worlds, DB, Catalog, Favs, Stats, Fauna, Etho, ETHO,
  Leash, LEASH, Aqua, Legend, LEGENDS, Cavern, CAVERN_KIND, CAVERN_HALL, Ufo, UFO, Town, Ferry, Rent, Glide, Coaster, Lift, LIFT, Hoist, HOIST, HOIST_RUN, HOIST_PH, Plane, Air, Airway,
  SKY, Boat, Drive, Susp, SUSP, Roll, ROLL, Crash, Boom, BOOM, Splash, Sit, Jam, Use, Taxi, TAXI, Cruise, Tour, TOUR, Pano, PANO, CRUISE, Cine, CINE, CINE_SHOTS, Film, FILM, Puddle, PUD, Life, Ent, Feed,
  Sim, Nav, Flora, Lv, lvHash, Settle, Urban, Garage, Venue, Stock, Dwell, Folk, Who, Me, Fp, Ppl, PPL, RNG,
  Fire, Volc, Lava, LavaSim, LavaW, Evt, News, Net, Voice, QR, Mq, NOTES, Wind, VR, Sfx, Music, Babble, BAB_L,
  Radio, RADIO_ST, RADIO_G, Horn, Quality, Sea, Sky, Shadow, I18N, Unz, LANGS, loc, tr, trI, bench,
  dbg: { Blade, BLADE, BLADE_K, VS_BLADE, FS_BLADE, maskCells, bytesOf, greedyQuads, quadsToVerts, QuadBuf, packQuads, QMesh, GridMesh, Mesh, compile, VS_MAIN, FS_MAIN, gl, PADB, fbm, vnoise, genPlan, buildHouse, furnishWorld, yardFree, yardWay, makeInst, rowInst, instRow, Terr, WL, ROAD, SLOT },
};
Guard.arm(window.G);   // every tick / update / frame of the modules runs isolated from here on (01_guard.js)
// save when the tab is hidden; when the WebGL context is lost (happens on tablets), reload with auto-resume
document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'walk') Save.now(); });
addEventListener('pagehide', () => { if (Game.state === 'walk') { Save.pos(); Save.ent(); Save.now(); } });
addEventListener('beforeunload', () => { if (Game.state === 'walk') { Save.pos(); Save.ent(); } });
// (a lost context nearly always means the graphics memory ran out: Mem.fail makes the next start lighter, so the reloads do not go in a circle)
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (News.leaving) return; Log.lost(); Mem.fail(); if (Game.state === 'walk') Save.now(); setTimeout(() => location.reload(), 400); });
// the last visit broke off: its log is offered at once (copy / share), the card also tells what most likely happened
if (!IN_WORKER && Quality.after()) setTimeout(() => toast(tr('🔍 Картинка стала на шаг грубее: на прежнюю не хватило памяти. Ползунок 🔍 в ☰', '🔍 The picture is one step coarser: there was not enough memory for the last one. The 🔍 slider in ☰'), 8000), 10000);   // (a picture that ended the last visit: one step back, said after whichever card tells of the death)
if (!IN_WORKER && Log.fresh) setTimeout(() => News.log(true), 2500);
else if (!IN_WORKER && Mem.died) setTimeout(() => toast(tr('🧠 Игре не хватило памяти, и страница перезапустилась. Детализация снижена, чтобы это не повторилось', '🧠 The game ran out of memory and the page restarted. The detail is lowered so that it does not happen again'), 7000), 2500);
// start: if the player was in a world, return them right there (a page reload loses nothing)
if (!IN_WORKER) (async () => {
  try {
    const sp = $('#homy_sp'); if (sp) sp.remove();
    DB.open(); // warm hsh IndexedDB connection immediately
    if (Film.page) { store.ro = 1; Game.toStart(); Film.open(); return; }
    await Save.legacy();
    if (Net.linkCode()) { if (!store.get('nofarc', 0)) FarCache.pre(); Game.toStart(); Net.join(Net.linkCode()); return; }
    const cur = store.get('cur');
    if (cur && Save.list().some(e => e.id === cur)) {
      const ok = await Save.resume(cur);
      if (!store.get('nofarc', 0)) setTimeout(() => FarCache.pre(), 30);
      if (ok) return;
    }
    Game.toStart();
    requestAnimationFrame(() => setTimeout(() => {
      if (!store.get('nofarc', 0)) FarCache.pre();
      if (!LodPool.ws) LodPool.init();
    }, 16));
  } finally { Game.up = true; }
})();
if (!IN_WORKER) requestAnimationFrame(frame);
