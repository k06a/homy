// ---------- world seed: one hex string that holds every setting of a new world ----------
// Layout (bytes, written as lowercase hex):
//   [0] format version · [1] CRC-8 of all the other bytes (catches typos) · [2..4] 24 bits of randomness, low byte first ·
//   [5..] the settings, bit-packed in the order of Seed.F, low bit first. Trailing zero bytes are cut and read back as zeros.
//
// RULES THAT KEEP OLD SEEDS WORKING FOR EVER (tools/seed.test.mjs holds golden seeds that every future build must read the same way):
//   1. Seed.F is append-only. A field never moves, never changes its width and is never removed (a setting that is gone keeps its row).
//   2. Lists inside a field are append-only too: a new house type or biome goes to the END of its list. The UI order is free, this order is not.
//   3. A new setting is a new row at the end whose value 0 means "as it was before": an old seed has zeros there (cut tail), so it keeps its world.
//   4. The version byte changes only for a layout that breaks these rules; this build then still has to read version 1.
// A newer seed in an older build: unknown bits and list entries are ignored and reported (`newer`), an unknown version is refused.
// Kinds: 'e' one of a list (its index) · 'n' a number min..max · 's' a set of a list: bit 0 = "the seed decides" ('any'), then one bit per entry.
// Generator versions per layer: gh the house, gl the lot, gw the world around. A world remembers the numbers it was made with (in its seed and its save).
// THE RULE: a change that would make an existing world come out differently gets a new number here and is switched on by it in the code
// (`if ((opt.gw | 0) >= 1) …new rule… else …old rule…`), so an update never rebuilds a world that already exists. A new option whose 0 means "as before" needs no number.
// gh 1: the bold moves of the villas (41_villa.js: the crossing box, a double-height room, frames, fins, roof decks, a pool through the house, a sunken court)
// gw 1: the towns are built by the grammars of 36_arch.js, car parks stand beside the avenue · gw 2: the villas of the neighbours make the bold moves too
// gw 3: trees are species with forms and sizes of their own, undergrowth, thickets, fields (33_species.js) · gl 1: the lot grows the same species at every size
// gw 4: towns and cities are planned in districts (centre, residential, business and leisure quarters, a shop for every quarter), residents own cars
// gw 5: a road network between settlements, approach streets into towns
// gw 6: footpaths between neighbours, to the hill tops and to the water (35_roads.js)
// gh 2 · gl 2 · gw 7: roomier houses (40_house.js HM_NEW): rooms ×1.25, a 1.6 m hallway, 1.2 × 2.4 m doors; the outbuildings of the lot and the neighbours' houses too
// gw 8: airports next to the big towns, with a road to the town; the other roads go around them (38_air.js)
// gw 9: towns belong to regional cultures (46, 36_cult.js) and each town draws its own genes: palette tint, heights, roofs, facades, street furniture
// gh 3 · gw 10: villas come up often when the seed picks the house type (40_house.js pickType), their bold moves more often; the neighbours too
// gw 11: multistorey car parks in the centre and the business quarter of cities and some towns (37_garage.js, GAR_GW)
// gw 12: the top 100 kinds of town buildings (79_bldg.js): gas stations, cinemas, stadiums, cemeteries, building sites with cranes, stations, factories… and 21 new ground-floor venues
// gh 4 · gl 3 · gw 13: the fixes of what the generator tests found (tools/gen/known.mjs): the hip roofs of villas sit on their walls (41_villa.js),
//   trees hang together (Flora.draw tie), the hollows of animal homes stay free of plants, houses on stilts are buildings in the town plan
// gw 14: squares and parks put together from independent parts: paving patterns, centrepieces, fountains with running water, park layouts, pigeons (38_plaza.js)
// gw 15: bridges of 12 kinds over rivers, lakes, gorges, canyons and rifts (a gorge is spanned at its rims, not filled), and 10 kinds of
//   interchanges where roads cross: roundabouts, flyovers, underpasses, diamonds, dumbbells, partial cloverleafs, trumpets, cloverleafs, stacks (35_span.js)
// gw 16: roads, ramps and footpaths keep their corridors through towns and villages: no lot is put over them (Roads.keep), a footpath
//   runs on into a village as a path to its nearest street, and a footpath goes round the settlements it does not go to (35_roads.js)
// gw 17: town streets with lanes (34_settle.js Street): avenues of two lanes each way, two-way streets with parking bays at the kerbs, narrow one-way
//   lanes in the old centres (as many as the town's culture keeps), one-way pairs in the middle of some grids; markings, arrows; cars, the navigator
//   and the services keep to their lane and to the direction of a one-way street
// gh 5 · gl 4 · gw 18: every room half as big again in width, depth and height, so that the furniture looks in place (40_house.js HM_XL):
//   3.8 m ceilings with stairs of more steps, a 2.4 m hallway, bigger windows; the outbuildings of the lot and the neighbours' houses too
// gw 19: the streets of a village are two cars wide everywhere (half widths 12, 10 and 9 cells for its main street, streets and lanes; a car is
//   8.5 wide) and a village is 6% wider for them (34_settle.js Street.set)
// gw 20: every town building has a way in (tools/doors.test.mjs): a door that opens onto another building or a shut yard moves to a free side,
//   stairs start on the ground floor behind a shop, run up into the upper parts of blocks, towers and terraces or along a side wall of a narrow
//   house; verandas, fences and loading docks have a way through, flower boxes stay out of doorways; a
//   department store's escalator rises through an opening in the floor above
// gw 21: the cars are 25% wider (build/items/71_cars.mjs CAR.grown), so the streets are too: a lane is 1.85 cars (19 or 20 cells), parking
//   strips 12, sidewalks 6 to 15, kerb bays 27 long, stalls of car parks 14 wide; towns 12% and villages 10% wider once placed (34_settle.js CAR_GW)
// gh 6 · gl 5 · gw 22: houses true to the scale of the person (1.75 m) and of the furniture instead of ×1.5 by eye (40_house.js HM_REAL):
//   a 3.0 m ceiling, 1.0 × 2.2 m door openings, a 1.6 m hallway, rooms ×1.2 of those before gh 2, stairs of 20 cm risers and 40 cm treads
// gw 23: railways (35_track.js, 79_train.js): loops of track past the towns with stations, bridges, tunnels and level crossings with gates;
//   trains of a loco and five carriages run by the timetable of the world clock and carry the townsfolk
// gw 24: villages grow instead of filling a disc (34_vill.js): street villages, rows along a river, clustered villages, green villages, crossroads
//   hamlets, highway grids, farmsteads, fork villages by the culture's mix; the streets follow the land and the roads that come in, houses
//   thin out from the core with gaps and farms far out, strips of field behind; only what the plan covers is levelled
// gw 25: street furniture on the scale of the person and the 11.8 m bus (34_settle.js SCL_GW, build/scale.mjs): street lamps 3.6 to 8.2 m
//   tall, the kerb free 36 cells each way of a bus stop, multistorey car parks with 2.8 m stalls, 5.2 m rows, a 4.4 m aisle and a 3.2 m ramp
// gh 7 · gl 6 · gw 26: door openings 1.2 × 2.4 m (1.0 × 2.2 m clear in the frame) and a garage door of 3.0 × 2.4 m that a van gets through
//   (40_house.js HM_R7, build/scale.mjs)
// gw 27: the roads between settlements are built for the grown cars (35_roads.js RDW_GW): a lane of 20 cells (4 m, 1.9 cars) with shoulders,
//   1+1 roads 48 wide, motorways 96 and 136, dirt tracks 20 (4 m), footpaths 8
// gw 28: every lane of a village street is at least 14 cells (2.8 m: 1.35 of the 2.1 m car): main street 18, streets 16, lanes 14 (34_settle.js VLN_GW)
// gw 29: geography far from home (31_terrgeo.js): seas with beaches and rocky headlands, rivers winding for kilometres in valleys that cut
//   through the mountains; settlements stand where people would put them (on a river bank, a sea coast, a lake shore, in a mountain valley,
//   each with its own chance, 34_settle.js geoSite); some roads take the mountains on and go through lit tunnels (35_tunnel.js)
// gw 30: camels live in the dry lands: herds by an oasis (a level hollow with a pool, grass and palms) in the desert and on beds of dry grass
//   in the savanna (Terr.lair); before, they only came and went around the player at random
// gw 31: town storeys to the scale of the 1.75 m person: 18 cells floor to floor (3.6 m) instead of 13 to 15, windows with them (34_settle.js TALL_GW)
// gw 32: the home street has two lanes of about 4 m (a car is 2.1 m) instead of 2.7 m: the carriageway is 41 cells (8.2 m) instead of 27, the far
//   sidewalk moves out with it (31_terrain.js ROAD.use, HOME_GW)
// gw 33: the road from the home street to town and the avenue it becomes have lanes of about 4 m: the link 40 cells between its edge lines
//   instead of 24, a village avenue 40, a town avenue 62 with its parking strips (31_terrain.js LINK_GW, 34_settle.js P.ave)
// gh 8 · gw 34: house plans graded by the critic of 42_plan.js (entry, landing, reach, privacy, room size by furniture, shape, daylight, wet rooms):
//   the day rooms are one run that opens into each other, a toilet by them, a bathroom on every sleeping storey, no wing room one reaches
//   through a bedroom, no pencil-case rooms; villa roof terraces have rails on every open edge; the neighbours build the same way (PLAN_GW)
// gh 9 · gw 36: the Dubai villa (40_house.js gulf, 41_villa.js GU): a majlis with the guests' door, the maid's room behind the kitchen, a garage,
//   a parapet round the flat roofs, a mashrabiya on the street face, a solid wall round the lot; an older generator never picks the type (htOf)
// gw 37: a door behind a porch, an arcade or a veranda stays where the house faces the street: their piers are open (34_settle.js PRC_GW);
//   before, A.doors took the porch for a wall and moved the door to the back of the house; and a village house turns its front to the street
//   of its slot (place fr), not to the side with the most taken cells around it
// gw 38: the island bridge deck spans the whole width of the street (no strip of bank with reeds at its ends), a level street lies exactly
//   at LG (it was a cell lower at the ramps over deep water: holes in the asphalt) (31_terrain.js BRG_GW)
// gw 39: the insides of village and town houses to the person (49_dwell.js DW2_GW): a closed string with a railing along the open side of the
//   stairs and their landing, a railing round the stairwell on the top storey, nothing within 1.6 m straight in through the front door, rooms
//   at least 3.2 m wide, a bedroom only where its bed fits with a way round it (tools/dwell.test.mjs)
// gw 40: kayaks for rent: by rivers and lakes a jetty with a kiosk and kayaks moored along it, one place in a grid of 480 cells at most (35_rent.js, 77_rent.js)
// gw 41: the farming year (79_farm.js FARM_GW): fields are sown, grow green, ripen to gold and are harvested by a combine plot after plot,
//   ploughed and sown again by a tractor, by the world clock; lavender is cut and flowers again, hay meadows are mown with bales left in rows
// gw 42: the road from the home street climbs evenly to a town that stands high or near (31_terrain.js GRADE_GW): shorter flats at its ends and
//   a steeper grade where the height asks for it, instead of a wall of up to 10 cells where the old 1-in-8 slope ran out (half the worlds)
// gw 43: odds and ends of the land (33_odds.js ODDS_GW): fairy rings, anthills, cairns, stone circles, old wells, ruined cottages, old
//   campfires, hot springs, shipwrecks on sea beaches and torii gates in the sakura lands, one at most per 80-cell cell of the world
// gl 7: a skateboard and roller skates lie about the lot, to ride (45_furnish.js GLIDE_GL, 78_glide.js)
//   (gl 7 also: a lot made before it tries the spots of its bicycle with the old bars swept back in build 369, so that its bicycle stays where
//   it stood: 45_furnish.js BIKE_GL)
// gw 44: the insides of village and town houses planned with the plan critic (49_dwell.js DW3_GW, 42_plan.js Grade.dwell): the room with the
//   stairs is the L round them (the floor beside them was lost), a kitchen-diner where a kitchen and a living room do not both fit (the living
//   room a storey up), a cottage room or a studio in a house of one room, a bed in the part of the L that holds it, the stairs the critic
//   grades best; a narrow house of four storeys is one family's, not flats of a room each (tools/dwell.test.mjs grade)
// gw 45: a town keeps the ground of the travelling circus (its widest free ground) clear of wild plants, and the circus tours the towns
//   of the region week by week (79_circus.js CIRCUS_GW)
// gw 46: no road steeper than a car climbs (35_span.js CLIMB_GW): a held point a road cannot reach at SP_CLIMB is let go, a rail crossing in a
//   cutting crosses level, a pontoon deck meets the higher of its two bank ramps; crests and dips rounded to a vertical curve (Span.vc)
// gw 47: dirt tracks and footpaths 1.5 times wider (Anton): a track 6 m instead of 4 with the ruts under the wheels of the grown cars, a footpath
//   2.4 m instead of 1.6, the plank and rope footbridges 3.3 m instead of 2.2, the 'track' home street 4.4 m instead of 2.8 (31_terrain.js TRK_GW)
// gw 48: towns have an underground (35_under.js): collectors and service tunnels under the streets, chambers and utility rooms where they meet,
//   manholes with shafts and rungs, a basement under every building with stairs and a passage from it to the tunnel of its street
// gw 49: continents, oceans and climate belts over the seas of gw 29, islands of 14 kinds, estuaries and tributaries, towns at river mouths,
//   bays, confluences and on islands, no road over open sea (31_terrgeo.js MACRO_GW)
// gw 50: the roads, streets and pavements of a snowy land lie under a cell of fresh snow, near and from afar; a snowplough clears it and
//   leaves banks on the verge, and the snow comes back with the world clock (31_terrain.js SNOWRD_GW, 32_land.js, 79_till.js)
// gl 8: the strands of a lot's trees hang from a leaf, as below
// gw 51: a strand of a tree (a liana, a weeping twig, beard lichen) starts right under the lowest leaf of its clump in its column: it was put
//   under the smooth outline of the clump and hung in the air where the ragged rim had no leaf (33_species.js HANG_GW, Flora.bottom)
// gw 52: sea ports (38_port.js PORT_GW): a town by the sea has a pier out to deep water, dredged where it is shallow, with bollards, lamps
//   and a shelter for the passengers; ferries and liners sail lines between neighbouring ports and a port's own ship goes out and back
// gw 53: a roller coaster round the inside of the fence of a funfair (79_bldg.js fair, 79_coaster.js COAST_GW); the Ferris wheel stays
//   inside its track and no shop sign hangs into the space its cars sweep (47_venue.js)
// gw 54: a station on a railway loop gets a station hall beside its platform (35_track.js RL_HGW): a waiting hall with doors to the
//   platform and to the town, benches, a ticket office and a departure board; the city stations stand farther out from the ring road
// gw 55: the homes of the creatures of fairy tales are drawn (31_terrain.js RARE_GW): a dragon's hoard cave with gold on a mountain, a unicorn's
//   glade in a ring of flowers; fairies live over some of the fairy rings of gw 43 (33_odds.js); dragons, unicorns and fairies live only
//   there, a rare find (in all worlds)
// gw 56: interchanges planned by nodes (35_span.js Xplan, XP_GW): the crossings close together are one node, its main crossing tries every
//   kind in several sizes and a critic prices each layout (earthworks, bridges, lost movements, clashes with roads and tracks); a road into
//   a city comes in along a radius and meets its ring on a roundabout (35_roads.js radial); two roads that leave a settlement the same way
//   are one road up to a fork (35_roads.js fork); a railway close by decides which road goes over
// gw 57: the coarse decisions (where a town, an airport, a footpath's end and the line of a road or a footpath go) read the land without the
//   lava flows of the volcanoes (31_terrain.js SITE_GW, Terr.natC): the flows are traced only where the land by a volcano is made, and the
//   first look at a new area is about a fifth faster (tools/cone.test.mjs); towns and roads stand where they stood, but for the rare one by a volcano
// gw 58: roads that climb are ramps, not staircases (10_shape.js SHAPE_GW): the top cell of a road is a shaped block whose four corners
//   follow the height of the road in quarters of a cell, so wheels roll and feet walk up a slope of small flat facets
// gw 59: the holding cell of a police station has four times the floor of the old one and its bars are whole: a barred door in a
//   steel frame (47_venue.js JAIL_GW)
// gw 60: venue floor plans from the plans of real shops and cafés (47_vplan.js VPLAN_GW, docs/PLANS.md): a back of house behind a partition
//   with doorways (a stockroom, a kitchen behind the counter, a bake room, a cold room, a staff toilet, a guests' toilet off the dining room),
//   round the stair hall of the flats above; the café counter along a side wall from the kitchen door, tables on a grid by the m² of a seat;
//   every place of a person reached from the door by a way round the fittings (Vplan.route; tools/venue.test.mjs)
//   and (49_dwell.js DW4_GW) the floor beside the foot of the stairs is part of the day room even where it is narrow, a small flat's one room
//   goes round its stairs too
// gw 61: a railway loop stays within its region's towns ±R ± 600 m (35_track.js RL_REACH_GW, Rail.towns) or is not built; so a look asks only
//   the loops and airports of regions whose box meets it. None of 1036 loops measured leaves it: the railways stand where they stood
// gw 62: sports grounds and games (79_sport.js SPORT_GW): yards of blocks (a boarded football box, hopscotch, ping-pong, bars, a playground),
//   beach volleyball courts, a running track round the stadium pitch, meadows kept as mown lawns for games in the field
// gw 63: chairlifts on snowy slopes with a groomed piste on both sides, skis and snowboards at the top station (35_ski.js SKI_GW, 77_lift.js)
// gw 64: seaplane docks off the shore of island villages and port towns, with the seaplane routes between them (38_dock.js DOCK_GW)
// gw 65: a stair down the cliff behind the lots (35_stair.js STAIR_GW): beside the lookout deck of a house on a cliff and in every street slot
//   along the cliff rim, down to the ground or a landing stage on the water (the connectivity rule of docs/ARCHITECTURE.md)
// gw 66: towns and cities grow (34_weave.js WEAVE_GW): an old core in the planning tradition of their culture, a wall line, extensions,
//   streets from a tensor field of the land, the shore and the roads that come in; the town is levelled only where it stands, never a disc;
//   and the rungs of a manhole hang on a stile from the floor (35_under.js UG_LADDER_GW)
// gw 67: pens on open meadow (79_pen.js PEN_GW): folds of sheep or goats with a pasture, a shepherd and a herding dog, cattle paddocks,
//   horse corrals and pigsties with a keeper, a gate and a trough, the livestock by biome; trees, bushes, props and animal homes keep off them;
//   wild herds roam (72_herd.js)
// gw 68: a rental by the water has a concrete slipway beside its jetty, for a boat on its trailer (35_rent.js SLIP_GW, 79_slip.js)
// gw 69: nothing is inside anything (71_occ.js): the home's rowing boat without a boathouse is moored beside the boardwalk where open water
//   lies under its whole hull and the land keeps that water clear (31_terrain.js Terr.moor, MOOR_GW); no kayak rental on a frozen river
//   and no tree, giant, bush or fallen trunk of the wild on a road or a footpath, near or far (31_terrain.js Terr.clear, CLEAR_GW)
// gw 70: the machines of the farming year are vehicles with a driver that never drive through anything (79_farm.js FARM_HL_GW): a plot is a
//   field only where a tractor can work it, no steeper than 3 in 10 and nowhere under water (31_terrain.js tillable); no rocks, trees or
//   crowns of trees, animal homes or bushes on a field (onField); the way of a machine stays inside its plot, U-turn and all (FARM_G1):
//   shorter strips, the ends of a plot worked on the turns, so the cells of a field change at other moments than before
// gw 71: no step across a wide road on the inner side of a bend (35_span.js SPB_GW, Span.along): each segment of the line owns the strip
//   between the bisectors of its ends, so the height along the road runs on without a jump where the nearest point of the line would jump; and two roads of a settlement
//   that leave it side by side share one profile while under SPB_M cells of verge part their asphalts (no step where a track leaves a road);
//   and a road under snow keeps its ramps (10_shape.js SHSNOW_GW): the snow on a ramp is a shaped block of snow one cell over it
//   and the deck of a bridge is a ramp of shaped blocks whatever its surface (35_span.js Span.ramp, SPD_GW), as is the grass between the
//   ruts of a track, which lies under the road's snow in winter (32_land.js)
const GENV = { gh: 9, gl: 8, gw: 71 };
const Seed = {
  VER: 1,
  MIN: 10,   // hex characters of the shortest seed: the 5 header bytes
  F: [
    // the world around
    ['site', 's', 16, ['town', 'river', 'lake', 'sea', 'cliff', 'forest', 'island', 'mount']],
    ['biome', 'e', 6, ['any', 'meadow', 'snow', 'desert', 'tropic', 'autumn', 'sakura', 'savanna', 'swamp', 'mushroom']],
    ['town', 'n', 3, 0, 2],
    ['life', 's', 9, ['pet', 'wild', 'people', 'alien', 'magic']],
    // the house
    // a house type or a tradition (the seed picks a house of it): both live in one list
    ['type', 'e', 7, ['any', 'cottage', 'villa', 'chalet', 'castle', 'japan', 'west', 'north', 'south', 'asia', 'new', 'tudor', 'french', 'dutch', 'manor', 'nordic', 'izba', 'terem', 'medit', 'greek', 'riad', 'adobe', 'china', 'tropic', 'gadang', 'barnhouse', 'farm', 'victorian', 'patio', 'pavilion', 'gulf']],
    ['style', 'e', 6, ['any', 'brick', 'modern', 'wood', 'stone', 'log', 'paper', 'stucco', 'falu', 'dark', 'clay', 'timber', 'white', 'pastel', 'grey', 'bamboo', 'carved', 'sand']],
    ['roof', 'e', 5, ['any', 'flat', 'gable', 'hip', 'mansard', 'gambrel', 'saddle']],
    ['floors', 'n', 3, 1, 3],
    ['area', 'n', 4, 0, 7],
    ['beds', 'n', 4, 1, 6],
    ['baths', 'n', 3, 1, 3],
    ['extras', 's', 5, ['garage', 'furnish']],
    // the lot
    ['lot', 'n', 4, 0, 7],
    ['fence', 'n', 3, 0, 2],
    ['trees', 'n', 3, 0, 2],
    ['yard', 's', 6, ['terrace', 'flowers']],
    ['water', 's', 6, ['pool', 'pond']],
    ['outs', 's', 10, ['shed', 'hut', 'bath', 'green', 'gazebo', 'glass']],
    // bits 24..31 of the random part: zero in new worlds (3 bytes are enough), set in worlds made from the old 32-bit number seeds
    ['hi', 'n', 8, 0, 255],
    // landforms in sight of the house (31_terrforms.js): none = the land around the home as it was before
    ['relief', 's', 12, ['canyon', 'cave', 'volcano', 'rift', 'sink']],
    // ↓ new settings go here, 0 = the old behaviour
    // three layers, three seeds: the random part above grows the world around; the house and the lot have seeds of their own (0 = the same as the world)
    ['hs', 'n', 31, 0, 2147483647],
    ['ls', 'n', 31, 0, 2147483647],
    // the generator version of each layer the world was made with (see GENV): a later build keeps the old rules for an old number
    ['gh', 'n', 6, 0, 63],
    ['gl', 'n', 6, 0, 63],
    ['gw', 'n', 6, 0, 63],
    // the way to the house: any = the seed decides, as before (see Terr: opt.road)
    ['way', 'e', 4, ['any', 'none', 'track', 'road', 'highway']],
    // the neighbours as one scale of seclusion: any = the rows `town` and `site` decide, as before (see UIStart.make)
    ['nb', 'e', 4, ['any', 'none', 'hamlet', 'street', 'dense']],
  ],
  crc(b) { let c = 0; for (let i = 0; i < b.length; i++) { if (i === 1) continue; c ^= b[i]; for (let k = 0; k < 8; k++) c = c & 128 ? (c << 1 ^ 7) & 255 : c << 1; } return c; },
  // options of the start screen (P) + the random number → the seed string
  enc(P, seed) {
    seed >>>= 0; const b = [this.VER, 0, seed & 255, seed >>> 8 & 255, seed >>> 16 & 255]; let pos = 40;
    for (const [k, t, n, a, hi] of this.F) {
      const v = k === 'hi' ? seed >>> 24 : P[k]; let x = 0;
      if (t === 'e') x = Math.max(0, a.indexOf(v));
      else if (t === 'n') x = Math.min(hi, Math.max(a, v | 0));
      else if (v === 'any') x = 1;
      else if (Array.isArray(v)) a.forEach((id, i) => { if (v.includes(id)) x |= 2 << i; });
      for (let i = 0; i < n; i++, pos++) { if (b.length <= pos >> 3) b.push(0); b[pos >> 3] |= (x >>> i & 1) << (pos & 7); }
    }
    while (b.length > 5 && !b[b.length - 1]) b.pop();
    b[1] = this.crc(b);
    return b.map(x => (x < 16 ? '0' : '') + x.toString(16)).join('');
  },
  // does the text look like a seed string (and not like an old number seed or a word)?
  looks(s) { s = this.clean(s); return /^[0-9a-f]+$/.test(s) && s.length >= this.MIN && s.length % 2 === 0 && (s.length > this.MIN || /[a-f]/.test(s) || this.dec(s).ok === true); },
  clean(s) { return String(s || '').trim().toLowerCase().replace(/[\s\-_.:]+/g, ''); },
  // the seed string → { ok, P, seed, newer } or { err: 'bad' (not a seed) | 'typo' (checksum) | 'new' (made by a newer game) }
  dec(s) {
    s = this.clean(s); if (!/^[0-9a-f]+$/.test(s) || s.length < this.MIN || s.length % 2) return { err: 'bad' };
    const b = []; for (let i = 0; i < s.length; i += 2) b.push(parseInt(s.substr(i, 2), 16));
    if (b[1] !== this.crc(b)) return { err: 'typo' };
    if (b[0] !== this.VER) return { err: b[0] > this.VER ? 'new' : 'bad' };
    const P = {}; let pos = 40, newer = false, hiB = 0;
    for (const [k, t, n, a, hi] of this.F) {
      let x = 0; for (let i = 0; i < n; i++, pos++) x |= ((b[pos >> 3] || 0) >> (pos & 7) & 1) << i;
      if (t === 'e') { if (x >= a.length) { x = 0; newer = true; } P[k] = a[x]; }
      else if (t === 'n') { if (x > hi) { x = hi; newer = true; } if (x < a) x = a; if (k === 'hi') hiB = x; else P[k] = x; }
      else { if (x >> a.length + 1 || (x & 1 && k !== 'site')) newer = true; P[k] = x & 1 && k === 'site' ? 'any' : a.filter((id, i) => x >> i + 1 & 1); }   // only the location knows "the seed decides" so far
    }
    for (let i = pos >> 3; i < b.length; i++) if (i > pos >> 3 ? b[i] : b[i] >> (pos & 7)) newer = true;   // settings this build does not know yet
    return { ok: true, P, seed: (b[2] | b[3] << 8 | b[4] << 16 | hiB << 24) >>> 0, newer };
  },
  // the same seed with some settings replaced (the creatures switched in the game menu)
  patch(s, o) { const r = this.dec(s); return r.ok ? this.enc(Object.assign(r.P, o), r.seed) : s; },
  // a new random part: 3 bytes, with room for the house variants (neighbouring seeds) to stay within them
  rnd() { return Math.floor(Math.random() * (16777216 - 16384)); },
};
