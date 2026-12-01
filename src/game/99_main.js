// ---------- main loop and states ----------
const Game = {
  state: 'start',
  // "Create": enter the house shown on the start screen
  play() {
    const d = UIStart.demo; if (!d) return;
    if (!(Lib.done && Lib.loaded >= Lib.total)) { toast(tr('📦 Библиотека ещё загружается…', '📦 The library is still loading…')); return; }
    if (UIStart.regenT || !d.world) UIStart.build();
    this.enter(d);
  },
  toStart() { this.state = 'start'; UIStart.show(); },
  enter(card) {
    const lot = card.world, PP = UIStart.PP || P;
    if (!lot.meta.furn) furnishWorld(lot, PP);
    card.world = null; UIStart.hide(); lot.free();
    // the lot is stitched into the endless world; the furniture moves along with it
    // the same seed that shaped the house grows the world around it
    const land = new Land(UIStart.seed() | 0, lot, null, { site: PP.site, biome: PP.biome, town: PP.town, life: (PP.life || LIFE).slice(), bx: lot.meta.back, gw: PP.gw | 0, road: wayOpt(PP), ferry: PP.ferry, hut: PP.hutOut, relief: (PP.relief || []).slice() });
    for (const i of lot.insts) if (i) land.addInst(makeInst(i.it, i.x, i.y + land.ly, i.z, i.r, i.slots, i.vo, i.h));
    land.code = UIStart.code(); Save.create(land); Walk.enter(land); Fauna.starter(lot.meta, PP);
  },
  draw(t, dt) {
    if (this.state === 'start') UIStart.draw(t, dt);
    else if (this.state === 'walk') Walk.draw(t, dt);
  },
};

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
    const L = I18N.lang === 'ru' ? 0 : 1, upd = this.mode === 'upd';
    this.root.innerHTML = `<div class="nh"><b>${upd ? tr('🔄 Вышло обновление', '🔄 Update available') : tr('✨ Что нового', '✨ What’s new')} · v${this.n}</b></div>
      <div class="nl scroll">${this.notes.map(v => `<div class="nv">v${v[0]}</div><ul>${(v[L + 1] && v[L + 1].length ? v[L + 1] : v[1] || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('') || `<div class="nv">${tr('Исправления и улучшения', 'Fixes and improvements')}</div>`}</div>
      <div class="nf">${upd ? `<button class="btn" data-act="later">${tr('Позже', 'Later')}</button><button class="btn go" data-act="upd">${tr('🔄 Обновить', '🔄 Update')}</button>` : `<button class="btn go" data-act="later">${tr('👍 Понятно', '👍 Got it')}</button>`}</div>`;
  },
  click(e) { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'upd') this.update(); else this.close(); },
  // Bring the newer build onto this device. With the service worker (sw.js) the whole page is downloaded, checked against
  // the hash in version.json and kept in Cache Storage: from then on a reload gives it with no network. Without a worker
  // (an old browser, a private window) the page is fetched past the HTTP cache, which refreshes the copy a reload will use.
  // Answers the build number that is ready, 0 when nothing newer is, -1 when the server could not be reached.
  ready: 0,
  async stage() {
    let n = -1;
    if (navigator.serviceWorker && navigator.serviceWorker.controller) { try { const j = await (await fetch('sw-stage', { cache: 'no-store' })).json(); if (j && j.sw) n = j.n | 0; } catch (e) {} }
    else try { const m = /const BUILD=\{"n":(\d+)/.exec(await (await fetch(location.href.split('#')[0], { cache: 'reload' })).text()); n = m ? +m[1] : 0; } catch (e) {}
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
  $('#ui').appendChild(el(`<div id="ver">v${BUILD.n} · ${p(d.getHours())}:${p(d.getMinutes())}</div>`));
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
  // A newer build on the server is downloaded first; the button shows only when all of it is on the device. A download that
  // fails or stops half way shows nothing and is tried again at the next check. The first check also runs with nothing new,
  // so the kept copy never stays behind the page that runs.
  let first = true, going = false;
  const check = async () => {
    if (going) return; going = true;
    try {
      const v = await (await fetch('version.json?' + Date.now(), { cache: 'no-store' })).json(), newer = v && v.n > (News.known || BUILD.n);
      if (newer || (first && navigator.serviceWorker && navigator.serviceWorker.controller)) { first = false; const got = await News.stage(); if (newer && got > (News.known || BUILD.n)) News.found(got >= v.n ? v : { n: got, notes: (v.notes || []).filter(x => x[0] <= got) }); }
    } catch (e) {}
    going = false;
  };
  setInterval(check, 45000); setTimeout(check, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();

// block page gestures (zoom/scroll) on iPad
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll,.opts,input')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// language switch: at any moment, with no reload. Every text on the page follows by itself (see I18N in 00_util.js);
// the few things that depend on the language in another way (the notes of the update card) are redrawn here
function setLang(l) { if (l !== I18N.lang) I18N.set(l); }
I18N.subs.push(() => { if (News.root && !News.root.classList.contains('hidden')) News.render(); for (const s of $$('select.langsel')) s.value = I18N.lang; });
if (I18N.lang !== 'en' && I18N.lang !== 'ru') I18N.set(I18N.lang, true);

// errors go on screen, so they are visible when testing on a tablet
addEventListener('error', e => toast('⚠️ ' + (e.message || tr('ошибка', 'error')) + (e.lineno ? ' @' + e.lineno : ''), 6000));
addEventListener('unhandledrejection', e => toast('⚠️ ' + (e.reason && e.reason.message || e.reason), 6000));

let lastT = now(), fpsT = 0, fpsN = 0, fpsMs = 0, memT = 0;
function frame() {
  const t = now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  if (t - memT > 1000) { memT = t; Lib.trim(t / 1000); }
  Wind.tick(dt); Quality.tick(t, dt);
  Render.frame(t / 1000, dt);
  if (Save.wantThumb && Game.state === 'walk') Save.grab();
  if (Game.state === 'start') UIStart.snap();   // a finished small picture of the start screen is copied off the canvas
  // frame counter (shown in the ☰ menu)
  fpsN++; fpsMs += now() - t;
  if (t - fpsT > 500) { const e = $('#fps'); if (e) e.textContent = `⏱ ${Math.round(fpsN * 1000 / (t - fpsT))} ${tr('к/с', 'fps')} · ${(fpsMs / fpsN).toFixed(1)} ${tr('мс', 'ms')} · ${Render.rt.w}×${Render.rt.h} · ${Stats.lastDraws} draw · ${Math.round(Stats.lastTris / 1000)}k tri · Q${Quality.cur().toFixed(1)} → ${Math.round(Quality.target())} · ${Math.round(Mem.mb())}/${Math.round(Mem.budget)} MB`; fpsT = t; fpsN = 0; fpsMs = 0; }
  VR.raf(frame);   // inside an XR session the frames come from the headset
}
// benchmark: n frames in a row waiting for the GPU (readPixels) → average full frame time in ms
function bench(n) {
  const px = new Uint8Array(4), t0 = now();
  for (let i = 0; i < n; i++) { Render.frame(now() / 1000, 1 / 60); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return { ms: +((now() - t0) / n).toFixed(2), draws: Stats.draws, tris: Math.round(Stats.tris) };
}
<<<<<<< Updated upstream
window.G = { Roads, RD_CLS, Wx, WX, Arch, Fall, Pal, Core, Tool, BigMap, Mem, Cars, CAR, LodPool, RayFar, Game, Mouse, Seed, Lib, Thumb, Hist, HistPanel, Cmd, Minimap, P, Picker, UIStart, Render, Walk, Build, Save, Worlds, DB, Catalog, Favs, Stats, Fauna, Aqua, Town, Ferry, Boat, Drive, Crash, Boom, BOOM, Splash, Sit, Jam, Use, Life, Ent, Feed, Sim, Nav, Flora, Settle, Urban, Venue, Stock, Folk, Who, Me, Fp, Ppl, RNG, Fire, Volc, Evt, News, Net, Voice, QR, Mq, NOTES, Wind, VR, Sfx, Music, Quality, Sea, Sky, Shadow, I18N, Unz, LANGS, loc, tr, bench, dbg: { greedyQuads, quadsToVerts, QuadBuf, fbm, vnoise, genPlan, buildHouse, furnishWorld, makeInst, rowInst, instRow, Terr, WL, ROAD, SLOT } };
=======
window.G = { FarLayer, Roads, RD_CLS, Wx, WX, Arch, Pal, Core, Tool, BigMap, Mem, Cars, CAR, LodPool, RayFar, Game, Mouse, Seed, Lib, Thumb, Hist, HistPanel, Cmd, Minimap, P, Picker, UIStart, Render, Walk, Build, Save, Worlds, DB, Catalog, Favs, Stats, Fauna, Aqua, Town, Ferry, Boat, Drive, Crash, Boom, BOOM, Splash, Sit, Jam, Use, Life, Ent, Feed, Sim, Nav, Flora, Settle, Urban, Venue, Stock, Folk, Who, Me, Fp, Ppl, RNG, Fire, Volc, Evt, News, Net, Voice, QR, Mq, NOTES, Wind, VR, Sfx, Music, Quality, Sea, Sky, Shadow, I18N, Unz, LANGS, loc, tr, bench, dbg: { greedyQuads, quadsToVerts, QuadBuf, fbm, vnoise, genPlan, buildHouse, furnishWorld, makeInst, rowInst, instRow, Terr, WL, ROAD, SLOT } };
>>>>>>> Stashed changes
// save when the tab is hidden; when the WebGL context is lost (happens on tablets), reload with auto-resume
document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'walk') Save.now(); });
addEventListener('pagehide', () => { if (Game.state === 'walk') Save.now(); });
addEventListener('beforeunload', () => { if (Game.state === 'walk') { Save.pos(); Save.ent(); } });
// (a lost context nearly always means the graphics memory ran out: Mem.fail makes the next start lighter, so the reloads do not go in a circle)
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (News.leaving) return; Mem.fail(); if (Game.state === 'walk') Save.now(); setTimeout(() => location.reload(), 400); });
if (!IN_WORKER && Mem.died) setTimeout(() => toast(tr('🧠 Игре не хватило памяти, и страница перезапустилась. Детализация снижена, чтобы это не повторилось', '🧠 The game ran out of memory and the page restarted. The detail is lowered so that it does not happen again'), 7000), 2500);
// a worker thread only answers requests (see LodPool); the page starts the game
if (IN_WORKER) globalThis.onmessage = e => { let r; try { r = LodPool.serve(e.data); } catch (err) { r = { j: e.data.j, err: String(err && err.stack || err) }; } if (r) postMessage(r, r.tr ? r.tr : r.d ? (r.d.sbuf ? [r.d.buf, r.d.sbuf] : [r.d.buf]) : []); };
// start: if the player was in a world, return them right there (a page reload loses nothing)
if (!IN_WORKER) (async () => {
  await Save.legacy();
  // an invitation link: the world of somebody else is entered instead of one's own
  if (Net.linkCode()) { Game.toStart(); Net.join(Net.linkCode()); return; }
  const cur = store.get('cur');
  if (cur && Save.list().some(e => e.id === cur)) { toast(tr('⏳ Загружаем мир…', '⏳ Loading the world…'), 4000); if (await Save.resume(cur)) return; }
  Game.toStart();
})();
if (!IN_WORKER) requestAnimationFrame(frame);
