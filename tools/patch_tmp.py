import io

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:60])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

# --- picker: общий код отрисовки карточки ---
p = 'src/game/50_picker.js'
s = open(p, encoding='utf-8').read()
old = "      $$('.view', this.root).forEach(v => this.bind(v));"
assert old in s
s = s.replace(old, "      $$('.view', this.root).forEach(v => this.bind(v, () => this.cards[+v.dataset.i]));")
old = """  bind(v) {
    const card = () => this.cards[+v.dataset.i], ptrs = new Map();"""
assert old in s
s = s.replace(old, """  bind(v, card) {
    const ptrs = new Map();""")
i = s.index("  draw(t, dt) {")
s = s[:i] + """  // отрисовка одной 3D-модели дома в прямоугольнике её элемента (c.view); budget — мс на достройку мешей/света
  drawCard(c, dt, budget) {
    const v = c.view.getBoundingClientRect(); if (v.width < 4 || v.height < 4) return budget;
    const asp = Render.view(v.left, v.top, v.width, v.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const w = c.world, cam = c.cam;
    if (!w) { gl.clearColor(.15, .17, .27, 1); gl.clear(gl.COLOR_BUFFER_BIT); return budget; }
    if (budget > 0 && !w.remesh(budget)) budget = 0;
    if (!w.meta.furn && Lib.done && Lib.loaded >= Lib.total) furnishWorld(w, P);
    if (budget > 0) w.lightTick(4);
    if (c.auto) c.yaw += dt * .22;
    cam.fov = .6;
    const R0 = .5 * Math.hypot(w.sx, w.sz) / Math.tan(cam.fov / 2) * .62 * c.zoom / Math.min(1, asp * .9), cp = Math.cos(c.pitch);
    const tx = w.sx / 2, ty = GY + c.plan.F * FH * .35, tz = w.sz / 2, dx = cp * Math.sin(c.yaw), dy = Math.sin(c.pitch), dz = cp * Math.cos(c.yaw);
    cam.eye = [tx + dx * R0, ty + dy * R0, tz + dz * R0]; cam.f = [-dx, -dy, -dz];
    cam.update(asp); Render.sky(cam);
    Render.main(cam, { fog: 0, clipY: c.cut ? GY + (c.plan.F - c.cut) * FH + 11 : null, light: c.cut ? null : w });
    w.drawOpaque();
    for (const inst of w.insts) if (inst) drawInst(inst, 0);
    gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
    Render.blend(true); w.drawTransp();
    for (const inst of w.insts) if (inst) drawInst(inst, 1);
    Render.blend(false);
    for (const l of c.lbl) { const p = M4.tp(cam.vp, l.x, l.y, l.z); l.s.style.transform = `translate(-50%,-50%) translate(${((p[0] * .5 + .5) * v.width).toFixed(1)}px,${((.5 - p[1] * .5) * v.height).toFixed(1)}px)`; }
    return budget;
  },
  draw(t, dt) {
    if (this.queue.length) this.buildNext();
    Anim.tick(t);
    let budget = 10;
    for (const c of this.cards) budget = this.drawCard(c, dt, budget);
  },
};
"""
open(p, 'w', encoding='utf-8').write(s)

# --- стартовый экран: живое превью дома ---
patch('src/game/90_ui_start.js', [
    ("""      this.root = el(`<div id="start"><div class="card px">""",
     """      this.root = el(`<div id="start"><div class="pvw"><div class="pvhint">👆 крути · 🤏 зумь — примерно такой дом получится</div></div><div class="card px">"""),
    ("""      this.root.addEventListener('click', e => this.click(e));
      Lib.onChange(() => this.lib());
    }""",
     """      this.root.addEventListener('click', e => this.click(e));
      Lib.onChange(() => this.lib());
      // живое превью: дом по текущим настройкам, можно крутить и зумить
      const v = $('.pvw', this.root);
      this.demo = { seed: (Math.random() * 1e9) | 0, world: null, plan: null, yaw: .7, pitch: .45, zoom: 1, cut: 0, auto: true, cam: new Camera(), view: v, lbl: [] };
      Picker.bind(v, () => this.demo);
    }
    this.regenT = now();"""),
    ("""      store.set('params', P); this.render(); return;""",
     """      store.set('params', P); this.render(); this.regenT = now() + 350; return;"""),
    ("""  hide() { if (this.root) this.root.classList.add('hidden'); },""",
     """  hide() { if (this.root) this.root.classList.add('hidden'); const d = this.demo; if (d && d.world) { d.world.free(); d.world = null; } },
  draw(t, dt) {
    const d = this.demo; if (!d) return;
    if (this.regenT && now() >= this.regenT) {
      this.regenT = 0; if (d.world) d.world.free();
      d.plan = genPlan(P, d.seed, 1); d.world = buildHouse(d.plan, P); d.world.markAll();
    }
    Anim.tick(t); Picker.drawCard(d, dt, 10);
  },"""),
])
patch('src/game/99_main.js', [
    ("""    if (this.state === 'pick') Picker.draw(t, dt);""",
     """    if (this.state === 'start') UIStart.draw(t, dt);
    else if (this.state === 'pick') Picker.draw(t, dt);"""),
])

p = 'src/style.css'
s = open(p, encoding='utf-8').read()
a = s.index("#start{position:absolute")
b = s.index("#start h1{")
s = s[:a] + """#start{position:absolute;inset:0;display:flex;align-items:stretch;gap:10px;padding:calc(10px + var(--sat)) calc(10px + var(--sar)) calc(10px + var(--sab)) calc(10px + var(--sal));pointer-events:none!important}
#start>*{pointer-events:auto}
#start .pvw{flex:1;min-width:0;min-height:0;position:relative;touch-action:none;cursor:grab;border:3px solid var(--line);box-shadow:0 0 0 3px var(--panel2)}
#start .pvhint{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:13px;text-shadow:1px 1px 0 #000,0 0 6px #000;pointer-events:none}
#start .card{width:min(520px,48%);max-height:100%;display:flex;flex-direction:column;padding:14px 16px;order:-1}
@media (orientation:portrait){#start{flex-direction:column}#start .card{width:auto;order:1;max-height:58%}}
""" + s[b:]
s = s.replace("grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:8px 18px", "grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:4px 18px")
open(p, 'w', encoding='utf-8').write(s)
print('patched')
