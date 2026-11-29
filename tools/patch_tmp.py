def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:70])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

# в общем виде (без среза) мебель внутри дома не рисуем — её всё равно не видно, а на планшете это экономит сотни вызовов отрисовки
patch('src/game/45_furnish.js', [
    ("""const i = makeInst(it, x, y, z, r, null, vo); w.addInst(i); return i; };""",
     """const i = makeInst(it, x, y, z, r, null, vo); i.inside = it.id !== 'door' && x > ox && x < ox + W && z > oz && z < oz + D; w.addInst(i); return i; };"""),
])
patch('src/game/50_picker.js', [
    ("""    for (const inst of w.insts) if (inst) drawInst(inst, 0);""",
     """    const all = c.cut > 0 || c.zoom < .45, vis = this.vis; vis.length = 0;
    for (const inst of w.insts) if (inst && (all || !inst.inside)) { const d = instDims(inst.it, inst.r); if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst); }
    for (const inst of vis) drawInst(inst, 0);"""),
    ("""    for (const inst of w.insts) if (inst) drawInst(inst, 1);""",
     """    for (const inst of vis) drawInst(inst, 1);"""),
    ("""  root: null, cards: [], queue: [],""",
     """  root: null, cards: [], queue: [], vis: [],"""),
    ("""    w.drawOpaque();
    const all""",
     """    w.drawOpaque(cam);
    const all"""),
    ("""    Render.blend(true); w.drawTransp();""",
     """    Render.blend(true); w.drawTransp(cam);"""),
])
print('patched')
