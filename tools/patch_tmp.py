def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (path, old[:70])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)

patch('src/game/45_furnish.js', [
    ("""  if (P.garden) for (const id of ['swing_set', 'fire_pit', 'sandbox', 'garden_gnome', 'bird_bath', 'pinwheel', 'dog_house', 'trampoline', 'picnic_table', 'slide', 'wheelbarrow'].slice(0, P.garden === 2 ? 11 : 5)) scatter(id, true);
  for (const id of ['mailbox', 'garden_lantern', 'garden_lantern', 'bicycle']) scatter(id, false);""",
     """  if (P.garden) for (const id of R.shuffle(['swing_set', 'fire_pit', 'sandbox', 'fountain', 'trampoline', 'picnic_table', 'slide', 'dog_house', 'pinwheel', 'garden_gnome', 'wheelbarrow', 'flag_pole', m.pool ? 'garden_gnome' : 'kiddie_pool']).slice(0, P.garden === 2 ? 9 : 4)) scatter(id, true);
  // у входа: фонари вдоль дорожки, вазоны у крыльца, почтовый ящик, велосипед
  const px = ox + plan.door.x + 2;
  g('garden_lantern', px - 6, oz - 9, 0); g('garden_lantern', px + 5, oz - 9, 0); g('street_lamp', px + 5, 5, 0); g('mailbox', px - 6, 3, 0);
  g('flower_pot_big', px - 8, oz - 5, 0); g('flower_pot_big', px + 5, oz - 5, 0);
  scatter('bicycle', false); scatter('garden_gnome', false);"""),
])
patch('src/game/40_house.js', [
    ("""  doors.push(['door', ox + dr.x, GY + 1, oz, 0]); if (plan.gdoor) doors.push(['door', ox + plan.gdoor.x, GY + 1, oz + D, 2]);""",
     """  doors.push(['door', ox + dr.x, GY + 1, oz, 0]); if (plan.gdoor) doors.push(['door', ox + plan.gdoor.x, GY + 1, oz + D, 2]);
  if (P.fence) doors.push(['gate', px - 2, GY, 0, 0]);"""),
])
print('patched')
