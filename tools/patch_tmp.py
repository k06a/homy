def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:70])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

patch('src/game/99_main.js', [
    ("""Game.toStart();
requestAnimationFrame(frame);""",
     """// сохраняемся, когда вкладку сворачивают; при потере WebGL-контекста (бывает на планшетах) — перезагрузка с автопродолжением
document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'walk') Save.now(); });
addEventListener('pagehide', () => { if (Game.state === 'walk') Save.now(); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (Game.state === 'walk') { Save.now(); try { sessionStorage.setItem('hsh.auto', '1'); } catch (er) {} } setTimeout(() => location.reload(), 300); });
let auto = false; try { auto = sessionStorage.getItem('hsh.auto') === '1'; sessionStorage.removeItem('hsh.auto'); } catch (e) {}
if (auto && Save.has()) Save.resume(); else Game.toStart();
requestAnimationFrame(frame);"""),
])
patch('src/game/70_walk.js', [
    ("""<div class="mrow"><small id="fps"></small></div>`;""",
     """<div class="mrow"><small id="fps"></small></div>
      <div class="help">🕹️ слева внизу — ходить · остальной экран — смотреть · 🤏 щипок — зум<br>👆 тап по мебели — выбрать (✋ 🎨 📋 🗑️) · 🛋️ каталог → ✅ поставить<br>🧱 ⛏️ 🎨 — блоки 20 см: тап или кнопка справа (удержание — повтор) · 📐 область по двум углам<br>🪽 полёт · 🌙 ночь · ↩️ отмена</div>`;"""),
])
s = open('src/style.css', encoding='utf-8').read()
s += """
.help{font-size:12px;line-height:1.5;color:var(--mut);max-width:420px;font-weight:600}
"""
open('src/style.css', 'w', encoding='utf-8').write(s)
print('patched')
