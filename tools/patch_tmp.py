import re

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:70])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

p = 'src/game/45_furnish.js'
s = open(p, encoding='utf-8').read()

old = "        wallAny(rm, 'plant', 'corner'); wallAny(rm, 'wall_clock', 'center', 8); lamp(rm, 'ceiling_lamp');"
assert old in s
s = s.replace(old, "        wallAny(rm, 'coat_rack', 'corner'); wallAny(rm, 'shoe_rack', 'center'); wallAny(rm, 'coat_hooks', 'center', 7); wallAny(rm, 'plant', 'corner'); wallAny(rm, 'wall_clock', 'center', 8); lamp(rm, 'ceiling_lamp');")

# спортзал: строка целиком
a = s.index("      } else if (t === 'gym') {")
b = s.index("\n", a)
s = s[:a] + "      } else if (t === 'gym') { wallAny(rm, 'treadmill', 'center'); wallAny(rm, 'exercise_bike', 'center'); wallAny(rm, 'dumbbell_rack', 'center'); wallAny(rm, 'punching_bag', 'corner'); mid(rm, 'yoga_mat', 0); wallAny(rm, 'mirror_floor', 'center'); wallAny(rm, 'bench_seat', 'center'); wallAny(rm, 'table_fan', 'corner'); wallAny(rm, 'air_conditioner', 'center', 9); lamp(rm, 'spot_track'); }" + s[b:]

old = "wallAny(rm, 'chess_table', 'center'); wallAny(rm, 'neon_sign', 'center', 8); lamp(rm, 'disco_ball');"
assert old in s
s = s.replace(old, "wallAny(rm, 'arcade_machine', 'corner'); wallAny(rm, 'toy_train', 'center'); wallAny(rm, 'chess_table', 'center'); wallAny(rm, 'neon_sign', 'center', 8); lamp(rm, 'disco_ball');")

old = "'wheelbarrow', 'flag_pole',"
assert old in s
s = s.replace(old, "'wheelbarrow', 'flag_pole', 'hammock', 'well', 'bird_house',")
old = ".slice(0, P.garden === 2 ? 9 : 4)) scatter(id, true);"
assert old in s
s = s.replace(old, ".slice(0, P.garden === 2 ? 11 : 5)) scatter(id, true);")
open(p, 'w', encoding='utf-8').write(s)
print('patched')
