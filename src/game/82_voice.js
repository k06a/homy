// ---------- voice between the players of a shared world ----------
// Voice rides the connections Net already has (the star with the owner in the middle), as WebRTC audio: Opus tuned for speech
// (mono, 24 kbit/s, in-band FEC against lost packets, DTX so that silence costs nothing), with the browser's own echo
// cancellation, noise suppression, jitter buffer and loss concealment.
//  - Once a guest has the world, the owner offers VOICE_SLOTS audio lines over the reliable channel ('vo' / 'va'): the first
//    carries the guest's microphone up and one voice down, the others one voice down each. That is the only negotiation.
//  - The owner hears every guest directly. For each guest the owner picks who goes into that guest's slots: those who are
//    talking first, then the nearest (assign); the tracks are swapped in place (replaceTrack) and 'vs' says who is in which slot
//    and who is talking. A guest tells the owner its switches in 'vm': microphone, speaker, who is muted; a muted or unheard
//    voice is not sent at all.
//  - Every voice is placed in the world (place): direction by the camera, loudness by the distance, walls of voxels between
//    the two muffle it. Far away a voice does not die out: it turns into a quiet, thin "radio" voice in the middle of the head,
//    so that players in different corners of the world can still talk.
//  - The microphone has three states, and it is the speaker who decides where the voice goes: off, near (heard only by those
//    within VOICE_NEAR metres, and not sent to anybody farther), everywhere (the radio voice reaches the whole world).
//  - Voices are louder than the game: they go through their own boost and limiter, and while somebody is heard the sounds
//    and the music of the game are pushed down (Sfx.duck).
// Nothing here runs without a session: one slow timer looks at Net and builds or drops what is needed.
const VOICE_SLOTS = 3, VOICE_BPS = 24000, VOICE_FLOOR = .22, VOICE_NEAR = 30, VOICE_GAIN = 1.8, VOICE_DUCK = .28;
const Voice = {
  mic: null, want: false,             // my microphone track while the others may hear me
  mode: 0, wide: new Set(),           // where I am heard: 0 off, 1 near, 2 everywhere; the pids of those who talk to everywhere (told by the owner)
  spk: !!store.get('vspk', 1),        // I hear the others
  muted: new Set(store.get('vmute', [])),   // the keys (uid) of the players I do not want to hear
  links: new Map(),                   // a Net peer → { P, tr: transceivers, slot: pid per slot, ok, mic, all, m }
  ears: new Map(),                    // what plays: key → { track, pid, nodes }
  talk: new Set(), talkT: new Map(),  // who is talking now (pids), and when each was last heard (the owner)
  n: 0, idle: 0, sink: null, micAn: null, told: '', sig: '',
  // the Opus line of a session description, set for speech: applied to what the other side sent, it rules our encoder
  tune(sdp) {
    const m = /a=rtpmap:(\d+) opus\/48000/i.exec(sdp); if (!m) return sdp;
    const pt = m[1], want = { minptime: 10, useinbandfec: 1, usedtx: 1, stereo: 0, 'sprop-stereo': 0, maxaveragebitrate: VOICE_BPS, maxplaybackrate: 24000 };
    const line = p => { const o = {}; for (const kv of p.split(';')) { const i = kv.indexOf('='), k = (i < 0 ? kv : kv.slice(0, i)).trim(); if (k) o[k] = i < 0 ? null : kv.slice(i + 1).trim(); } Object.assign(o, want); return 'a=fmtp:' + pt + ' ' + Object.entries(o).map(([k, v]) => v === null ? k : k + '=' + v).join(';'); };
    const re = new RegExp('a=fmtp:' + pt + ' ([^\\r\\n]*)', 'g');
    return new RegExp('a=fmtp:' + pt + ' ').test(sdp) ? sdp.replace(re, (_, p) => line(p)) : sdp.replace(new RegExp('(a=rtpmap:' + pt + ' opus[^\\r\\n]*)', 'gi'), (_, a) => a + '\r\n' + line(''));
  },
  opusOnly(t) { try { const c = RTCRtpReceiver.getCapabilities('audio').codecs.filter(c => /\/opus$/i.test(c.mimeType)); if (c.length && t.setCodecPreferences) t.setCodecPreferences(c); } catch (e) {} },
  async cap(s) { try { const p = s.getParameters(); if (!p.encodings || !p.encodings.length) return; Object.assign(p.encodings[0], { maxBitrate: VOICE_BPS, priority: 'high', networkPriority: 'high' }); await s.setParameters(p); } catch (e) {} },
  // ---- the lines ----
  // the owner, once a guest has the world
  async hostLink(P) {
    if (P.link) return;   // a guest whose link goes round through the meeting point (Net.rlLink) has no media connection: no voice for them
    const pc = P.pc, L = { P, tr: [], slot: new Array(VOICE_SLOTS).fill(-1), ok: false, mic: 0, all: 0, m: new Set(), ts: 0, sent: '' }; this.links.set(P, L);
    try {
      for (let i = 0; i < VOICE_SLOTS; i++) { const t = pc.addTransceiver('audio', { direction: i ? 'sendonly' : 'sendrecv' }); this.opusOnly(t); L.tr.push(t); }
      await pc.setLocalDescription(await pc.createOffer());
      if (this.links.get(P) === L) Net.tx(P, { t: 'vo', sdp: pc.localDescription.sdp });
    } catch (e) { console.error('voice offer', e); if (this.links.get(P) === L) this.unlink(L); }
  },
  // messages of the reliable channel that belong to voice (called from Net.hostMsg / guestMsg)
  async msg(P, o) {
    try {
      if (Net.role === 'host') {
        const L = this.links.get(P); if (!L) return;
        if (o.t === 'va' && !L.ok && typeof o.sdp === 'string') {
          await P.pc.setRemoteDescription({ type: 'answer', sdp: this.tune(o.sdp) }); if (this.links.get(P) !== L) return;
          L.ok = true; for (const t of L.tr) this.cap(t.sender); this.ear(L, 0, P.pid); this.back();
        } else if (o.t === 'vm') { L.mic = o.mic === 2 ? 2 : o.mic ? 1 : 0; L.all = o.all ? 1 : 0; L.m = new Set(Array.isArray(o.m) ? o.m.slice(0, 64).map(x => x | 0) : []); }
      } else if (o.t === 'vo' && typeof o.sdp === 'string' && !this.links.has(P)) {
        const pc = P.pc, L = { P, tr: [], slot: new Array(VOICE_SLOTS).fill(-1), ok: false }; this.links.set(P, L);
        await pc.setRemoteDescription({ type: 'offer', sdp: this.tune(o.sdp) });
        L.tr = pc.getTransceivers().filter(t => t.receiver && t.receiver.track && t.receiver.track.kind === 'audio').slice(0, VOICE_SLOTS);
        if (L.tr[0]) { L.tr[0].direction = 'sendrecv'; if (this.mic) await L.tr[0].sender.replaceTrack(this.mic); }
        await pc.setLocalDescription(await pc.createAnswer()); if (this.links.get(P) !== L) return;
        Net.tx(P, { t: 'va', sdp: pc.localDescription.sdp }); L.ok = true; if (L.tr[0]) this.cap(L.tr[0].sender);
        L.tr.forEach((t, i) => this.ear(L, i, -1)); this.told = ''; this.back();
      } else if (o.t === 'vs') {
        const L = this.links.get(P); if (!L) return;
        if (Array.isArray(o.s)) for (let i = 0; i < VOICE_SLOTS; i++) { const pid = Number.isInteger(o.s[i]) ? o.s[i] : -1; L.slot[i] = pid; const e = this.ears.get(P.k + ':' + i); if (e && e.pid !== pid) { e.pid = pid; e.wallT = 0; this.place(e, true); } }
        if (Array.isArray(o.w)) this.wide = new Set(o.w.slice(0, 64).map(x => x | 0));
        if (Array.isArray(o.k)) { const me = this.talk.has(Net.pid); this.talk = new Set(o.k.slice(0, 64).map(x => x | 0)); this.talk.delete(Net.pid); if (me) this.talk.add(Net.pid); }
      }
    } catch (e) { console.error('voice', o && o.t, e); }
  },
  unlink(L) {
    this.links.delete(L.P);
    if (L.P && L.P.pid != null) { this.talk.delete(L.P.pid); this.talkT.delete(L.P.pid); this.wide.delete(L.P.pid); }
    for (const t of L.tr || []) {
      try { if (t.sender && t.sender.replaceTrack) t.sender.replaceTrack(null).catch(() => {}); } catch (er) {}
      try { if (t.stop) t.stop(); } catch (er) {}
    }
    if (L.tr) L.tr.length = 0;
    for (const [k, e] of this.ears) if (e.L === L) {
      this.unbuild(e);
      if (e.el) { try { e.el.pause(); e.el.muted = true; e.el.srcObject = null; } catch (er) {} e.el = null; }
      e.st = null; this.ears.delete(k);
    }
    this.syncDuck();
  },
  // ---- what plays ----
  ear(L, i, pid) { const t = L.tr[i] && L.tr[i].receiver.track; if (!t) return; const e = { L, i, track: t, pid, ctx: null, wall: 0, wallT: 0, dead: 0, direct: false }; this.ears.set(L.P.k + ':' + i, e); this.build(e); },
  build(e) {
    const c = Sfx.ctx; if (!c || c.state === 'closed' || e.ctx === c || e.direct) return; this.unbuild(e);
    try {
      const st = e.st || (e.st = new MediaStream([e.track]));
      // a remote track gives sound to WebAudio in Chrome only while some media element holds its stream
      if (!e.el) { e.el = new Audio(); e.el.muted = true; e.el.srcObject = st; const p = e.el.play(); if (p && p.catch) p.catch(() => {}); }
      e.src = c.createMediaStreamSource(st); e.hp = c.createBiquadFilter(); e.hp.type = 'highpass'; e.hp.frequency.value = 60; e.lp = c.createBiquadFilter(); e.lp.type = 'lowpass'; e.lp.frequency.value = 20000;
      e.g = c.createGain(); e.g.gain.value = 0; e.pan = c.createPanner(); e.pan.distanceModel = 'inverse'; e.pan.rolloffFactor = 0; e.pan.panningModel = 'HRTF'; e.rv = c.createGain(); e.rv.gain.value = 0;
      e.an = c.createAnalyser(); e.an.fftSize = 256;
      e.src.connect(e.hp); e.hp.connect(e.lp); e.lp.connect(e.g); e.g.connect(e.pan); e.pan.connect(this.out(c)); e.g.connect(e.rv); e.rv.connect(Sfx.space(c)); e.src.connect(e.an); e.an.connect(this.quiet(c)); e.ctx = c; this.place(e, true);
    } catch (er) { console.error('voice ear', er); }
  },
  unbuild(e) { for (const k of ['src', 'hp', 'lp', 'g', 'pan', 'an', 'rv']) if (e[k]) { try { e[k].disconnect(); } catch (er) {} e[k] = null; } e.ctx = null; },
  syncDuck() {
    let heard = false;
    if (this.spk && this.links.size) for (const e of this.ears.values()) if (e.gain > .02 && this.talk.has(e.pid)) { heard = true; break; }
    if (typeof Sfx !== 'undefined' && Sfx.duck) Sfx.duck(heard ? VOICE_DUCK : 1);
  },
  // all the voices together: a boost over the game's own sounds and a limiter, so that a shout does not clip
  out(c) { if (this.outC !== c) { this.outC = c; const g = this.outG = c.createGain(), l = c.createDynamicsCompressor(); g.gain.value = VOICE_GAIN; l.threshold.value = -8; l.knee.value = 6; l.ratio.value = 14; l.attack.value = .003; l.release.value = .15; g.connect(l); l.connect(c.destination); } return this.outG; },
  // does this player talk to the whole world (or only to those who stand near)
  far(pid) { if (Net.role !== 'host') return this.wide.has(pid); if (pid === 0) return this.mode === 2; for (const L of this.links.values()) if (L.P.pid === pid) return L.mic === 2; return false; },
  // an analyser is only sure to run when it leads somewhere: a silent way to the output
  quiet(c) { if (this.sinkC !== c) { this.sinkC = c; this.sink = c.createGain(); this.sink.gain.value = 0; this.sink.connect(c.destination); } return this.sink; },
  peak(an) { if (!an) return 0; const a = this.buf || (this.buf = new Uint8Array(256)); an.getByteTimeDomainData(a); let m = 0; for (let i = 0; i < a.length; i += 2) { const v = Math.abs(a[i] - 128); if (v > m) m = v; } return m / 128; },
  // Where the voice is for the ears (the listener is the camera, 15_sfx.js moves it every frame): one voxel from the ear towards the
  // speaker, so that the panner gives the direction only and the loudness stays ours; a radio voice (far = 1) sits right in front
  aim(e) {
    const pn = e.pan; if (!pn) return; const L = Sfx.L, f = L.f, w = e.w; let x = L.x + f[0], y = L.y + f[1], z = L.z + f[2];
    if (w) { const dx = w[0] - L.x, dy = w[1] - L.y, dz = w[2] - L.z, k = (1 - w[3]) / (Math.hypot(dx, dy, dz) || .001), t = w[3]; x = L.x + dx * k + f[0] * t; y = L.y + dy * k + f[1] * t; z = L.z + dz * k + f[2] * t; }
    if (pn.positionX) { pn.positionX.value = x; pn.positionY.value = y; pn.positionZ.value = z; } else pn.setPosition(x, y, z);
  },
  frame() { for (const e of this.ears.values()) if (e.pan) this.aim(e); },
  place(e, hard) {
    const c = e.ctx; if (!c || !e.g) return; const pl = e.pid >= 0 ? Net.players.get(e.pid) : null, a = pl && pl.to, cam = Walk.cam, w = Walk.w;
    let g = 0, t = 1, cut = 20000, x = 0, y = 0, z = -1;
    if (pl && this.spk && !this.muted.has(pl.u)) {
      const floor = this.far(e.pid) ? VOICE_FLOOR : 0; g = floor;
      if (a && w) {
        const dx = a[1] - cam.eye[0], dy = a[2] + 7 - cam.eye[1], dz = a[3] - cam.eye[2], d = Math.hypot(dx, dy, dz) || .001, m = d / 5, T = now();   // 5 voxels are a metre
        if (m < 48) { if (hard || T - e.wallT > 280) { e.wallT = T; const o = Sfx.occ(a[1], a[2] + 7, a[3]); e.wall = o[0]; e.muf = o[1]; } } else e.wall = e.muf = 0;   // what stands in between, by its material (15_sfx.js)
        const near = Math.min(1, 4 / m) / (1 + e.wall * .12);
        if (floor) { g = Math.max(near, floor); t = clamp((floor * 2 - near) / floor, 0, 1); } else { g = near * clamp((VOICE_NEAR - m) / 8, 0, 1); t = 0; }   // a near voice dies out before VOICE_NEAR
        cut = Math.max(700, 20000 / (1 + e.muf * 1.2)); cut += (3400 - cut) * t;
        // in the listener's own frame, for the tests; the panner gets a place in the world every frame (aim)
        e.w = [a[1], a[2] + 7, a[3], t];
        const r = cam.r, f = cam.f, k = (1 - t) / d; x = (dx * r[0] + dy * r[1] + dz * r[2]) * k; y = dy * k; z = -(dx * f[0] + dy * f[1] + dz * f[2]) * k - t;
      } else { e.w = null; if (floor) cut = 3400; }
    }
    e.gain = g; e.far = t; e.at = [x, y, z, cut]; if (e.direct) { try { e.el.volume = clamp(g, 0, 1); } catch (er) {} return; }
    const T = c.currentTime, set = (p, v) => { if (hard) p.value = v; else p.setTargetAtTime(v, T, .09); };
    set(e.g.gain, g); set(e.lp.frequency, cut); set(e.hp.frequency, 60 + 340 * t);
    set(e.rv.gain, 1 - t); if (!pl || !a || !w) e.w = null; this.aim(e);   // the room answers a near voice, not a radio one
  },
  // ---- my microphone ----
  async micSet(v) {
    v = v === true ? this.mode || 1 : v | 0;
    if (v && this.mic) { this.mode = v; try { sessionStorage.setItem('hsh.vmic', Net.code + ':' + v); } catch (e) {} this.told = ''; this.say(); this.assign(); return this.paint(true); }   // only where I am heard changes
    if (!v) { this.want = false; this.mode = 0; const t = this.mic; this.mic = null; this.micAn = null; if (this.micSrc) { try { this.micSrc.disconnect(); } catch (e) {} this.micSrc = null; } try { sessionStorage.removeItem('hsh.vmic'); } catch (e) {} this.wire(); if (t) { t.onended = null; t.stop(); } this.talk.delete(Net.pid); return this.paint(true); }
    if (this.want || this.mic) return; const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return toast(tr('🎙️ Этот браузер не даёт игре микрофон', '🎙️ This browser gives the game no microphone'), 4000);
    this.want = true; let s = null;
    try { s = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch (e) { this.want = false; toast(tr('🎙️ Нет доступа к микрофону: разрешите его в настройках браузера', '🎙️ No access to the microphone: allow it in the settings of the browser'), 5000); return this.paint(true); }
    const t = s.getAudioTracks()[0]; if (!this.want || !Net.role || !t) { for (const x of s.getTracks()) x.stop(); this.want = false; return; }
    try { t.contentHint = 'speech'; } catch (e) {} t.onended = () => { if (this.mic === t) this.micSet(false); };
    this.mic = t; this.mode = v; try { sessionStorage.setItem('hsh.vmic', Net.code + ':' + v); } catch (e) {} Sfx.init(); this.wire(); this.paint(true);
  },
  // the microphone goes onto the lines (a guest: up to the owner; the owner: into the slots of the guests)
  wire() { if (Net.role === 'guest') { for (const L of this.links.values()) if (L.ok && L.tr[0]) L.tr[0].sender.replaceTrack(this.mic).catch(() => {}); this.told = ''; } else this.assign(); },
  // after a reload of the page (an update of the game) the microphone that was on comes back
  back() { let c = ''; try { c = sessionStorage.getItem('hsh.vmic') || ''; } catch (e) {} const [code, m] = c.split(':'); if (code && code === Net.code && !this.mic && !this.want) this.micSet(m === '2' ? 2 : 1); },
  micLevel() {
    const c = Sfx.ctx; if (!this.mic || !c || c.state !== 'running') return 0;
    if (!this.micAn || this.micC !== c || this.micT !== this.mic) { try { if (this.micSrc) this.micSrc.disconnect(); this.micSrc = c.createMediaStreamSource(new MediaStream([this.mic])); this.micAn = c.createAnalyser(); this.micAn.fftSize = 256; this.micSrc.connect(this.micAn); this.micAn.connect(this.quiet(c)); this.micC = c; this.micT = this.mic; } catch (e) { return 0; } }
    return this.peak(this.micAn);
  },
  // ---- the owner: who is talking, and who goes into whose slots ----
  pos(pid) { if (pid === Net.pid) { const p = Walk.p; return p ? [p.x, p.y, p.z] : null; } const pl = Net.players.get(pid), a = pl && pl.to; return a ? [a[1], a[2], a[3]] : null; },
  levels() {
    const T = now(); if (this.micLevel() > .05) this.talkT.set(Net.pid, T);
    if (Net.role === 'host') for (const L of this.links.values()) if (L.ok) {
      let lv = -1; const e = this.ears.get(L.P.k + ':0');   // the level the receiver reports with every packet; a browser without it is measured by ear
      try { const s = L.tr[0].receiver.getSynchronizationSources()[0]; if (!s || s.timestamp === L.ts) lv = 0; else if (s.audioLevel !== undefined) { L.ts = s.timestamp; lv = s.audioLevel; } } catch (er) {}
      if (lv < 0) lv = e ? this.peak(e.an) : 0;
      if (lv > .02 && L.mic) this.talkT.set(L.P.pid, T);
    }
    if (Net.role === 'host') { const k = new Set(); for (const [pid, t] of this.talkT) if (T - t < 700) k.add(pid); else if (T - t > 5000) this.talkT.delete(pid); this.talk = k; }
    else { if (T - (this.talkT.get(Net.pid) || -1e9) < 700) this.talk.add(Net.pid); else this.talk.delete(Net.pid); }
  },
  assign() {
    if (Net.role !== 'host') return; const T = now(), k = [...this.talk].sort((a, b) => a - b), wide = this.mode === 2 ? [0] : []; for (const L of this.links.values()) if (L.ok && L.mic === 2) wide.push(L.P.pid);
    for (const L of this.links.values()) if (L.ok && L.P.ready) {
      const me = L.P.pid, at = this.pos(me), cand = [];
      const add = (pid, track) => { if (!track || L.all || L.m.has(pid)) return; const p = this.pos(pid), d = at && p ? Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) : 1e5;
        if (!this.far(pid) && d > (VOICE_NEAR + (L.slot.includes(pid) ? 4 : 0)) * 5) return;   // a near voice does not leave the owner's device for those who stand far
        cand.push({ pid, track, s: (T - (this.talkT.get(pid) || -1e9) < 2500 ? 1e7 : 0) - d + (L.slot.includes(pid) ? 60 : 0) }); };
      add(0, this.mic); for (const Q of this.links.values()) if (Q !== L && Q.ok && Q.mic && Q.P.ready) add(Q.P.pid, Q.tr[0].receiver.track);
      cand.sort((a, b) => b.s - a.s); const top = cand.slice(0, VOICE_SLOTS), by = new Map(top.map(c => [c.pid, c]));
      const next = L.slot.map(pid => by.has(pid) ? pid : -1); for (const c of top) if (!next.includes(c.pid)) next[next.indexOf(-1)] = c.pid;
      for (let i = 0; i < VOICE_SLOTS; i++) { const c = by.get(next[i]), tr = c ? c.track : null; if (L.tr[i].sender.track !== tr) L.tr[i].sender.replaceTrack(tr).catch(() => {}); }
      L.slot = next; const s = JSON.stringify([next, k, wide]); if (s !== L.sent) { L.sent = s; Net.tx(L.P, { t: 'vs', s: next, k, w: wide }); }
    }
  },
  // a guest: my switches, told to the owner when they change
  say() {
    if (Net.role !== 'guest') return; const P = Net.peers.get('host'), L = P && this.links.get(P); if (!L || !L.ok || !P.open) return;
    const m = []; for (const pl of Net.players.values()) if (this.muted.has(pl.u)) m.push(pl.id);
    const o = { t: 'vm', mic: this.mic ? this.mode : 0, all: this.spk ? 0 : 1, m }, s = JSON.stringify(o); if (s !== this.told) { this.told = s; Net.tx(P, o); }
  },
  // ---- ten times a second while a session is on ----
  run() {
    if (!Net.role) {
      if (this.links.size || this.mic || this.want || this.talk.size || this.ears.size) this.end();
      else if (typeof Sfx !== 'undefined' && Sfx.busV != null && Sfx.busV < 1) Sfx.duck(1);
      return;
    }
    for (const L of [...this.links.values()]) if (Net.peers.get(L.P.k) !== L.P) this.unlink(L);
    if (Net.role === 'host' && typeof RTCRtpReceiver !== 'undefined') {
      for (const P of Net.peers.values()) if (P.ready && P.pid && P.open && !this.links.has(P)) this.hostLink(P);
    }
    if (!this.links.size) {
      if (this.mic && ++this.idle > 600) this.micSet(false);
      if (this.talk.size) { this.talk.clear(); this.paint(); }
      Sfx.duck(1); return;   // alone for a minute: the microphone is let go
    }
    this.idle = 0; const c = Sfx.ctx;
    for (const e of this.ears.values()) { if (c && e.ctx !== c) this.build(e); if (Game.state === 'walk') this.place(e); }
    if (++this.n % 3) { this.syncDuck(); return; }
    this.levels(); this.assign(); this.say();
    // a voice that is said to be talking and gives WebAudio nothing but zeros: this browser plays it from its element instead
    if (c && c.state === 'running') {
      for (const e of this.ears.values()) if (!e.direct && e.ctx && e.gain > 0 && this.talk.has(e.pid)) {
        if (this.peak(e.an) > .003) e.dead = -1e9;
        else if (++e.dead > 9) { e.direct = true; this.unbuild(e); e.ctx = c; e.el.muted = false; this.place(e); }
      }
    }
    // somebody is heard: the game's own sounds and music step back
    this.syncDuck();
    this.paint();
  },
  end() {
    this.mode = 0; this.wide.clear();
    for (const L of [...this.links.values()]) this.unlink(L);
    for (const e of this.ears.values()) {
      this.unbuild(e);
      if (e.el) { try { e.el.pause(); e.el.muted = true; e.el.srcObject = null; } catch (er) {} e.el = null; }
      e.st = null;
    }
    this.ears.clear(); this.talk.clear(); this.talkT.clear(); this.told = ''; this.want = false;
    if (this.mic) { const t = this.mic; this.mic = null; t.onended = null; t.stop(); }
    this.micAn = this.micC = this.micT = null;
    if (this.micSrc) { try { this.micSrc.disconnect(); } catch (e) {} this.micSrc = null; }
    if (typeof Sfx !== 'undefined' && Sfx.duck) Sfx.duck(1);
  },
  // ---- what the player sees: two switches above the list of players, a row in the menu of a player, marks on those who talk ----
  bar() {
    if (!Net.players.size) return '';
    const mCls = `btn sm nvb${this.mic ? ' on' : ' off'}${this.mic && this.mode === 2 ? ' wide' : ''}`;
    const mTip = tr('Микрофон: выключен, слышно рядом, слышно везде', 'Microphone: off, heard nearby, heard everywhere');
    const sTip = tr('Звук: слышите ли вы других', 'Sound: whether you hear the others');
    return `<div class="nvr"><button class="${mCls}" data-act="net-vmic" title="${mTip}">${this.mic && this.mode === 2 ? '📡' : '🎙️'}</button>` +
      `<button class="btn sm nvb${this.spk ? '' : ' off'}" data-act="net-vspk" title="${sTip}">${this.spk ? '🔊' : '🔇'}</button></div>`;
  },
  mark(q) { return q.pl && q.u && this.muted.has(q.u) ? '🔇' : ''; },
  row(q) { return q.pl && q.u ? `<button class="btn sm${this.muted.has(q.u) ? ' on' : ''}" data-act="net-vm">${tr('🔇 Не слышать игрока', '🔇 Do not hear the player')}</button>` : ''; },
  act(a) {
    if (a === 'net-vmic') {   // off → near → everywhere → off
      if (this.want && !this.mic) return;
      if (!this.mic) this.micSet(1).then(() => { if (this.mic) toast(tr('🎙️ Вас слышат те, кто рядом', '🎙️ Those who are near hear you'), 2500); });
      else if (this.mode === 1) { this.micSet(2); toast(tr('📡 Вас слышат все, где бы они ни были', '📡 Everybody hears you, wherever they are'), 2500); }
      else { this.micSet(false); toast(tr('🎙️ Микрофон выключен: вас не слышат', '🎙️ The microphone is off: nobody hears you'), 2500); }
      return;
    }
    else if (a === 'net-vspk') {
      this.spk = !this.spk; store.set('vspk', this.spk ? 1 : 0);
      toast(this.spk ? tr('🔊 Вы слышите других игроков', '🔊 You hear the other players') : tr('🔇 Вы не слышите других игроков', '🔇 You do not hear the other players'), 2500);
    }
    else if (a === 'net-vm') { const q = Net.cur(); if (!q || !q.u) return; if (!this.muted.delete(q.u)) this.muted.add(q.u); store.set('vmute', [...this.muted].slice(-200)); }
    for (const e of this.ears.values()) this.place(e);
    this.syncDuck(); this.say(); this.assign(); this.paint(true);
  },
  paint(all) {
    if (all) return Net.ui(); const box = Net.lbox, tags = Net.tagBox;
    if (box) for (const b of box.children) { const k = b.dataset.pk; if (k && k[0] === 'p') b.classList.toggle('talk', this.talk.has(+k.slice(1))); else if (b.firstChild && b.firstChild.classList) b.firstChild.classList.toggle('talk', this.talk.has(Net.pid)); }
    if (tags) for (const t of tags.children) t.classList.toggle('talk', !!t._p && this.talk.has(t._p.id));
  },
};
if (!IN_WORKER) setInterval(() => { try { Voice.run(); } catch (e) { console.error('voice', e); } }, 100);
