def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:70])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

patch('src/game/40_house.js', [
    ("""if (plan.gdoor) doors.push(['door', ox + plan.gdoor.x, GY + 1, oz + D, 2]);""",
     """if (plan.gdoor) doors.push(['door_glass', ox + plan.gdoor.x, GY + 1, oz + D, 2]);"""),
])
patch('src/game/45_furnish.js', [
    ("""i.inside = it.id !== 'door' && x > ox""", """i.inside = it.id.slice(0, 4) !== 'door' && x > ox"""),
])
patch('src/style.css', [
    (""".tabs{display:flex;gap:4px;""", """.tabs{display:flex;gap:3px;"""),
    (""".tabs .btn{font-size:20px;padding:4px 7px;min-width:42px;min-height:42px}""", """.tabs .btn{font-size:18px;padding:3px 3px;min-width:36px;min-height:40px;flex:1}"""),
])
print('patched')
