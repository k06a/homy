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
// THE RULE: a change that would make an existing world come out differently gets a new number in GENV and is switched on by it in the code
// (`if ((opt.gw | 0) >= N) …new rule… else …old rule…`), so an update never rebuilds a world that already exists. A new option whose 0 means
// "as before" needs no number. What the numbers up to the floor brought is in git history and the release notes (build/notes.mjs).
// THE FLOOR (docs/ARCHITECTURE.md, "Generator version floor"): old rules are not kept for ever. Now and then GFLOOR is raised and every gate
// at or below it is collapsed: only the current rule stays, the old branch is deleted (tools/genv.test.mjs fails on a gate left below the
// floor). A world made below the floor never runs old code: its save asks once to rebuild the surroundings by the current rules (the house
// and the lot are kept as they are, Save.resume), and a seed below it is lifted to the current numbers (Seed.lift).
// The numbers above the floor:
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
// gl 9: the big trees of a lot stand on sites drawn from the lot seed alone (a Poisson-disk set, taken in order where the house leaves
//   room: 40_house.js LOTTREE_GL), so another house leaves them where they were; before, the roomiest spot was searched again for each house
// gw 71: the ways are one net (35_track.js RL_PASS_GW, 35_span.js, 34_vill.js, 35_roads.js): a junction moves a track only within the
//   band its platforms, settlements and the crossings near it leave it; a crossing in a corridor holds the track at the track's height;
//   a station stands where the laid line (forecast as the generator rounds it) reaches the towns and stations beside it at the grade, and
//   a town out of reach gets no station; the streets of a village are one net; footpaths go on into the village streets and cross roads
//   level or with room to pass; no route crosses an island of the road net
// gw 72: estates in the residential quarters of towns and cities (37_estate.js EST_GW): townhouse communities (a drive in front, garages
//   on a rear alley, or terraces with front gardens and parking courts), suburbs of detached houses, gated cottage villages, garden
//   partnerships (dachas), allotments and kampongs by the culture of the town: a gate from the street, lanes inside, fenced plots,
//   the shared things at the gate (a guard house, a clubhouse, a pool, playgrounds, a water tower, a fire pond); every house one family's
// gw 77: no step across a wide road on the inner side of a bend (35_span.js SPB_GW, Span.along): each segment of the line owns the strip
//   between the bisectors of its ends, so the height along the road runs on without a jump where the nearest point of the line would jump; and two roads of a settlement
//   that leave it side by side share one profile while under SPB_M cells of verge part their asphalts (no step where a track leaves a road);
//   and a road under snow keeps its ramps (10_shape.js SHSNOW_GW): the snow on a ramp is a shaped block of snow one cell over it
//   and the deck of a bridge is a ramp of shaped blocks whatever its surface (35_span.js Span.ramp, SPD_GW), as is the grass between the
//   ruts of a track, which lies under the road's snow in winter (32_land.js)
// gw 78: real sizes against the person (79_bldg.js REAL_GW, build/scale.mjs): futsal goals 3 × 2 m on the pitches and the stadium, FIBA hoops
//   and boards, a tennis net of 1 m, beach volleyball 16 × 8 m under a 2.4 m net, rows 1 m apart and seats 0.6 m, a 25 m pool with 2.5 m lanes,
//   bowling lots for 18.3 m lanes (the fields and courts themselves wait for town blocks that hold them: docs/SCALE.md)
// gw 79: towns to the measure of real small towns (34_weave.js WVS_GW): streets a block apart, the lanes of old cores narrow without
//   sidewalks, houses only along the streets (gardens inside the blocks): asphalt 31 % of a town's ground → about 21 %
// gw 80: the railway network (35_track_net.js, LN_GW): regions with two or more towns get a line from town to town instead of a loop (a
//   share of those with three or more keep their loop): termini with a run-round loop and a headshunt, double track where the traffic
//   (a gravity model) warrants it, shuttle trains whose loco runs round its train at each end; block signals on lines and loops;
//   lines go round every town and village on the shortest way (visibility graph of discs)
// gw 81: the bed of a railway keeps the width of the segment a point is nearest to (35_span.js SPW_GW): the land beside the ends of a
//   station hall is levelled again (since gw 77 the height came from the next segment by Span.along and so did the width: a wall of land
//   across the platform)
// gw 82: the water of the world is what the land holds (31_terrain.js WL_EVEN_GW, CUT_DRY_GW, BROOK_GW; 35_span.js): the water level of
//   the basin under the cliff climbs to the level of the world a cell at a time and the land of that rise stands over it (it jumped
//   along a straight line 1400 cells from the home: water and its bed stood as a wall of 40 cells);
//   a way under the water level of its place is drained and runs between banks, the land an earthwork takes down never goes under the
//   water of its place, no deck lies under its water; the crack of a rift stays dry where a sea only touched it; the stream of a
//   waterfall ends in its pond before the earthwork of a way;
//   every road that ends at a village has a street up to its end (34_vill.js VIL_IN_GW)
// gw 83: the drove way of a fold (79_pen.js PEN_WAY_GW): from the gate to the pasture the land stays open (no tree, bush, rock, fallen
//   trunk or low plant on the way, the trees further back from the fence) and the way is trodden bare; a pasture only where the way to
//   it can be walked; the posts, hay and trough of a pen stand on the ground (their lowest cell was dropped before); no pen, pasture or
//   drove way on a field of the farms
// gw 84: the underground (31_terrkarst.js KARST_GW): deep cave systems inside mountains and table lands (a pit open to the sky, galleries on
//   several horizons, chambers with lakes, a stream in the lowest gallery, a way out at a spring on the hillside); sea caves are
//   longer; the roof of a lava tube has a skylight. The heights of the land are the same
// gw 85: lit signs (19_neon.js NEON_GW): the sign of a venue that trades in the evening is its pictogram in neon tubes, dark by day and
//   struck at dusk, by one rule from its opening hours, the culture of its town and its quarter; the trades whose sign always shone
//   (a pharmacy, a bar) get tubes too
// gw 86: a lake of the top that the rim of the basin under the cliff holds has an outlet (31_terrforms.js Terr.outlet, OUT_GW): a notch
//   through its bank a cell under the lake and a stream down the rise into the basin, by the rule of running water (Terr.flow), its water
//   its own between banks; and "dry" in Terr.at is the land as the earthwork found it, not only as nature made it (a levelled lot over
//   the shallows that the skirt of a railway cutting of gw 80 dipped into was half drained, half flooded)
// gw 87: more that glows at night (31_terrain.js BIO_GW): glowing moss on the walls of caves and on the trunks, beads of light on lianas and
//   beards of lichen, sea anemones, corals and sea pens on the bed of the sea and glowing weed in lakes, night gardens (Terr.glow)
//   where all of it grows thicker, and waters where plankton blooms (Sea.bloom)
// gw 88: no crown hangs without its trunk (31_terrain.js TRUNK_GW): no tree grows where a cave opens to the sky, and no animal digs its
//   cave, den or burrow by the trunk of a tree
// gw 89: a footpath keeps its own height at a road or a railway only where one of them is on a deck or in a tunnel there (35_span.js
//   FP_ROOM_GW): two lines on the ground cross on each other however far apart their heights; and the field of an airport stands at the
//   height of its town and holds its road at that height as far as its pad reaches (38_air.js, AIR_RD_GW): the pad used to cut the road down
// gw 90: settlements of every size by the rank-size rule (34_settle.js SIZE_GW): a lattice of central places, hamlets, fewer cities, and
//   highways along the way between neighbouring cities over the roads that exist (35_roads.js Roads.trunk); the way of a road into a
//   grown town stays on the ground its streets may stand on (34_weave.js WV_RIM_GW)
// gw 91: the turning place at a ferry quay is as big as a bus needs to turn round (31_terrain.js QUAY_GW): the bus line drives a loop of 46 cells
//   and a bend of the same radius back into the lane, the paving follows both; before, a bus could not keep to the loop of 28 and ran out over the quay
// gw 92: trunk lines (35_track_trunk.js, TR_GW): a railway corridor in every band of three rows of regions that never ends, laid in
//   pieces from joint to joint (a joint: a place and a height from the seed alone), its trains timed as two waves along it; the towns
//   of a region that a trunk line passes are left to it, the others keep a railway of their own clear of it
// gw 93: springs (31_terrain.js SPRING_GW): ground water comes out on a slope and runs down as a brook of its own (the stream of a
//   waterfall without the fall), over cliffs as a waterfall; where running water steps down a cell at a time boulders stand in the bed
//   Also what rivers leave (31_terrgeo.js RIVF_GW): an island or a bar of sand in mid-stream where the river is wide, fords where the
//   whole bed is shallow gravel, oxbow lakes (the horseshoes of cut-off meanders, Terr.oxbow) on the plains beside the river; not in estuaries
//   And a lesser crossing of a node of roads is decided inside the heights its two roads can have there (35_span.js XN_HELD_GW): level
//   where both reach one height, else one over the other with the full room; a corridor of two roads only where the lesser reaches the greater
// gw 94: a sea port stands where nothing is built over its pier, its basin and the water its ships turn on (38_port.js PORT_OPEN_GW):
//   from the point of the shore nearest its town it looks along the shore to either side for such a place (the bridge of the road out
//   of a town left the shore at the very point its pier did, and the ring road of a city crossed its bay over the pier)
// gw 95: a taxi reaches the middle of every settlement: a star city keeps the streets it grew beside the avenue from the home, and the ways
//   that the street round its square does not join cross the square (34_weave.js WV_BODY_GW, SQ_THRU_GW, SQP_GW); the road to an estate
//   goes round its wall to the gate, and the centrepiece of a village stands beside its crossing (34_vill.js VIL_EST_GW, VIL_MID_GW);
//   a planted tree hangs nothing lower than 4.5 m over a carriageway (34_settle.js ST_CLEAR_GW)
// gw 96: a street tree is limbed up: nothing of it is lower than 4.5 m over a way at any distance from its trunk, and its trunk keeps off
//   the way (34_settle.js ST_LIMB_GW); a bridge lands on an abutment: the held end point of a road stands on the ground of what it
//   joins, so the road that runs on from the home street no longer cuts a trench across it (35_span.js ABUT_GW)
// gw 97: a station's place along its line by its grade, the roads and the land at once (35_track.js RL_OVER_GW): where its platform reaches the
//   levels next to it within the grade, where no road crosses under the standing train and where the land is near the level of the town; before,
//   the roads were asked second and only up to the first one. A highway its town holds at its level keeps the station the run of a track's
//   climb away (a town with no such place is left out of the loop), and a loop passes a city it has no station at outside its ring
// gw 98: a junction of two roads that both lie in the streets of a settlement keeps the level of the settlement (35_span.js XN_PIN_GW):
//   the junction of a road with the ring of its city was brought under the city by the road's next junction, and the road cut a wall at
//   the edge of the city
// gw 99: a sea port stands only where a ship can leave it (38_port.js PORT_LEAVE_GW): the smallest ship of its list has room at its
//   berth and in a turning basin off the pier, and a tour of its home ship has water; else the next place along the shore, else no
//   port (a pier used to go out into a cove no ship could turn in, or behind the bridge of the road along its shore)
// gw 100: every station has a road from its forecourt to the streets of its town (35_track.js RL_RD_GW, Rail.sroad), a halt in the
//   country to the nearest settlement: before, no road reached any station
//   And the supermarket and the car park beside the avenue of a town that grew stand where no street of its weave runs (34_settle.js AVE_FREE_GW)
// gw 101: a wide venue keeps a shallower floor when its back strip would not fit otherwise (47_vplan.js VP_WIDE_GW): a café, a kebab
//   house or a bar in a wide shallow unit, or in front of a stair core in the middle of its unit, gets its kitchen and toilets; the baker of a
//   bakery with a back room 8 cells deep can get to the kneading table (VP_BAKE_GW)
// gl 10: the lot keeps a record of its ways over the ground (the path from the gate to the door, the driveway, the ground before the garden
//   door and before the door of an outbuilding, the way through the back gate: 40_house.js YARD_GL, meta.ways), and nothing that is set
//   down in the yard stands on one (45_furnish.js yardWay, yardFree); before, a thing of a terrace could stand before the garden door and
//   a garden thing in the back gate
// gw 102: the finish of every building of a settlement (36_detail.js DETAIL_GW): gutters and downpipes, canales and rain chains by
//   the style, a ridge course, roof windows, what stands on flat roofs, a landing, a canopy and a lamp at the door of a home; a chimney
//   stands on the ridge near an end wall and ends 1 m over it under a crown with pots. The plans themselves (streets, lots, volumes) are
//   the ones of gw 101
// gw 103: a door opens onto its street (34_settle.js FACE_GW): a lot of a town turns its front to a way where it sees one (it turned to
//   whatever was taken in most cells before it: a school yard behind its fence, the wall of a hospital, a car park, water); a lot that
//   sees none keeps its front open; the door is placed last, on the side that sees furthest; a house no way comes up to gets a footpath
//   from its doorstep to the street; the beams of a pergola clear a head. A fifth of the doors of a city had a fence or a wall 1.6 m ahead
//   And every yard has its gate (37_estate.js YARD_GW): a passage between the back fences of rows that stand back to back, a gate from
//   every garden onto it, gates of posts and a leaf in the fences of every plot; sheds, outhouses, bath houses and greenhouses are
//   buildings with a door, windows and an inside (they were solid boxes), a garden is laid out without one thing in another, and a
//   shed holds a find or does not by its seed
// gw 104: the network fits the roads it meets (35_roads.js RD_FIT_GW): a lesser road leaves a greater one only where that one lies on the
//   ground and from where its own slope still reaches its place; the way round an airport does not fold a road that ends on its border;
//   the deck of a road spans the whole bed of a railway; two roads that leave a greater one at the same place cross at its height;
//   two roads more than a storey apart where their lines cross pass each other with no junction; the lower road of a flyover meets
//   on the level a track that crosses it close by; a road climbs between held heights as its class does; arches and piers keep out of
//   the clear way of a deck; the road to town reaches the ground of its town and the middle of a track street, no airfield lies on
//   it, and an airfield stands only where the land is at the height of its town; a town whose station has no place without a road under
//   the standing train is passed by its loop (35_track.js Rail.heldW)
// gh 10: the finish of a house on a lot of its own (36_detail.js HFIN_GH, the one law Detail.rain): a gutter along every eaves and a downpipe down a
//   whole piece of wall, rain chains under upturned eaves, a pipe or spouts for a parapet roof, by the tradition of the house.
// gw 105: one law of rain for every house (36_detail.js HFIN_GW): the neighbours along the home street build by gh 10 and the buildings of
//   the settlements take their gutters, pipes, chains and spouts from Detail.rain, the law of the home; the land is the land of gw 104
// gl 11, gw 106: every thing of the catalog has a haunt (45_furnish.js Haunt, FOUND_GL, FOUND_GW): a room of a home, a yard, the floor of
//   a shop and the wall by its door take a few things more from the shelves that name such a place, by their own seed (gl: the player's
//   lot; gw: the lots and shops of the street, the homes of settlements); a board stands on end against the wall of a shop. Before, a
//   third of the catalog stood nowhere in the world
// gw 107: a way lets the ships of a sea lane through (38_seaway.js SEAWAY_GW): a port is placed from the land without the heights of ways,
//   where no line of a road, a ring or a railway crosses its pier and berths; where a lane passes a road over water, the road is a high
//   bridge there (its deck over the air draught of the tallest ship of the lane, no pier in the lane) or a bascule span whose two leaves
//   rise for every ship on the world clock; a railway is lifted over all its lanes or has a span that opens between its trains; a voyage
//   no way lets through stays in port
// gw 108: a track goes only where its holds can be met together (35_track.js RL_MEET_GW): no loop through a settlement whose level its track
//   cannot meet or through a settlement of another region, a track keeps its own line where it crosses the smaller road of a corridor;
//   a railway turns no tighter than a train takes (RL_TURN_GW: one measure of the radius for every part of its route, Rail.rmin, Rail.ease);
//   a track may cross a road but does not run along it (RL_SIDE_GW, Rail.beside)
//   A railway across the yard of a terminus is asked what a road across it is asked (35_track_net.js LN_XR_GW, Rail.xrail): the yard
//   stands where a loop that passes its town can go a storey over or under it, or where none crosses it
//   And a span of a road with a point a junction holds is no pontoon (35_span.js SP_HELD_GW): the deck came down to the water under a level crossing
// gw 109: no settlement is left without a road by the home zone (35_roads.js RD_LONE_GW): a settlement the home and its street took
//   every road of gets one to its nearest neighbour on its own side of them, or else the nearest road they took, led round by the
//   corners of the zone; the bed of a road keeps its cells under a footpath that runs along inside it (35_span.js FP_BED_GW); a
//   gorge is closed over only in the land a road follows, never over a ridge its tunnel takes off (35_span.js TN_GORGE_GW); a
//   road and a railway that cross twice have two crossings, each decided (35_span.js XS_RAIL_GW)
// gw 110: a footpath lies on the ground as it is made (35_span.js FP_MADE_GW): its heights are read from the ground as the settlements
//   made it, and the deck of a footbridge cuts no way that lies on the ground; a path into a town that had filled a strait kept its plank
//   bridge under the town and cut a trench through the bed of the road beside it and the town's street, both under water
//   And a settlement knows the road of its airport (35_roads.js AIR_GATE_GW): Roads.into asks Air.roads by the whole extent of the
//   settlement, so the road is a gate and a street of the plan runs to it (it was asked round the centre only: no settlement knew it)
//   And a road that ends at a settlement is brought in by a street that reaches it (34_vill.js GATE_IN_GW): round the wall of a
//   village that is one estate by the cheapest way over the land, past an estate that stands beside the way in, never across it, and
//   into a town by a way of its own where the axis it was given to is not built
// gw 111: a building is as large as what is inside it needs (49_dwell.js ROOMY_GW): stairs to the building codes in every building of a
//   settlement (a flight 1.0 m wide, a tread of 0.4 m to a riser of 0.2 m, a landing as long as the flight is wide), upper storeys only
//   where such stairs fit beside a room 2.4 m deep; the houses of rows, free-standing houses, blocks round a court, stacked terraces and
//   towers are sized for it (36_arch.js) and ask for lots that hold them. A town house was 2.2 to 3.2 m wide with stairs 0.4 m wide
// gw 112: the snow of a road is the road's, whoever laid it (35_span.js DKSNOW_GW): in a land of snow the deck of every bridge lies under
//   the same cell of snow as the road on the land (a shaped block of snow over a deck that climbs); decks were bare, a quarter of the
//   length of the snowy roads, and white from afar
// gw 113: a house on posts takes its ground in the plan of its settlement whatever the height of its posts (36_arch.js POST_GW): the
//   kampong house of an estate stands on posts of 9 cells and was left out of the mask, so the trees of the yards grew through its floor
//   and one stood in its doorway; with the house in the mask the trees of such a village are drawn anew from the same seed
// gh 11, gw 114: a rain chain is whole and hangs from its eave (36_detail.js CHAIN_GH, CHAIN_GW; Detail.rain, so for every house): a link
//   in every cell from the eave to the ground, and none where no eave is over the corner (a link every other cell left every link of
//   the chain a block hanging in the air)
// gw 115: a road is as long as its climb (35_roads.js RD_CLIMB_GW): a line that cannot gain the height of its place at the slope of
//   its class is searched over the land itself, with the height of the road in the search; the heights of a crossing lie where its
//   two roads can be from the grounds of their places (35_span.js XS_REACH_GW)
// gw 116: a tunnel is bored under a deck that clears it (35_tunnel.js TN_UNDER_GW): the bridge of a railway, a road or a footpath far
//   over a road tunnel no longer leaves a wall of rock across the tunnel in its columns
//   a bridge keeps the clear way of every other road (35_span.js SP_WAY_GW): no hanger, tower, truss or wall of a bridge stands in the
//   carriageway of another road or over a footpath, and a span that another road joins at its level is a plain one
//   a tunnel begins outside the junction of its road (35_tunnel.js TN_JUNC_GW): no mouth of a tunnel inside a roundabout under a mountain
// gh 12, gl 12, gw 117: the air over a runway is kept free of trees (38_air.js AIR_OLS_GW): obstacle limitation surfaces; wind farms along windy ridges
//   (35_mill.js MILL_GW); natural rock forms (31_terrforms.js ROCK_GW); woods as stands (33_species.js WOOD_GW); flats over shops (36_arch.js SHOPLOT_GW, 49_dwell.js OWNROOM_GW)
//   the water carries the ship that sails it (38_port.js KEEL_GW): the whole track of a voyage is at least 1.1 draughts of its own hull
//   deep, the berth included; a voyage whose ship would touch the bed is sailed by the next ship of its list that the water carries
//   (an icebreaker sailed a bay half as deep as it draws, its keel through the bed)
//   And a port reads a footpath as its plan, where from and where to, not as its line (38_port.js PORT_FP_GW): the line goes round the
//   islands of junctions, a junction asks the height of a railway, the railway its sea lanes, the lane its port: a world did not build
//   And a thing added to the catalog is found only in places of its time (45_furnish.js FOUND_EP, Haunt.ep, meta.ep): the
//   shelves are read as they stood at the version of the place, so a new thing changes no older lot, shop or home. The first such
//   thing is the stepladder of the builders (79_fix.js), a thing of a yard
//   a garage is a room a car drives into (37_estate.js GAR_GW): walls, a roof and an opening towards its drive where a solid box
//   with a dark face stood; a row of garages in the quarters of homes of a planned town; the car of the household stands inside when
//   the room holds it, and the door rolls up for it (Folk.garTick)
//   the verge before two drives side by side is paved across the line between them (37_estate.js row): no strip of garden shut there
//   the way to the stair hall of the flats over a shop is kept clear at every kind of shop (47_vplan.js VP_HALL_GW)
//   balconies by one law for every house (36_detail.js BALC_GH, BALC_GW; Detail.balcony): a small one is a rail before a
//   French window, a large one a deck at the level of the floor with a guard 1.2 m high, a door cut through the wall and room to sit;
//   the houses on lots, the villas and the buildings of settlements get both kinds (the facades of towns draw none of their own:
//   Detail.balcs), a deck never hangs over a carriageway
//   the runway of an airport lies 30 m from its taxiway, not 22 (38_air.js AIR_APART_GW): the wings of an aircraft on the one
//   clear the wings of an aircraft on the other, so the two are used at once; the field is 8 m deeper on its far side. The taxi line of
//   a seaplane dock lies 1.6 m further from its lane for the same reason (38_dock.js DOCK_TS)
//   a waterfall is a step of the mountain it stands on (31_terrain.js FALL_GW, Terr.fallOn): the top of its ledge is the lowest land
//   along its back edge, a fall is 5 m high at least and stands only where a mountain gives that, the one behind the house too (the
//   ledge was a block of rock of 22 to 34 m wherever the land dropped a metre in front of it: a tower with water running off it);
//   nothing wild stands in its channel. And the ice of the heights feeds streams (Terr.melt): a source at the lower edge of the
//   permanent snow in every square whose mountains reach it, with ice at its snout
//   And running water stops where a way has moved the land (Terr.wayG), the pond at its dry end lies where the land holds it (Terr.flow)
//   no road crosses a yard where its train stands (35_track_net.js LN_PLAT_GW, Rail.xcount): a terminus stands off a road that would pass
//   over its platform and hall, as a station on a loop or on a line does (Rail.slide)
//   A loop whose laid line cannot meet two of its holds together, with no settlement between to go round, leaves the smaller town out
//   (35_track_route.js RL_PAIR_GW, Rail.lack)
//   And a road that cannot come to a track is a control point of the track's line (35_track_route.js RL_CTL_GW, Rail.ctl): the line takes a
//   height a crossing can have there before any crossing is decided, the points of one track chosen together (Rail.pick)
// gw 121: 4D historical city growth (34_epoch.js EPOCH_GW): 2D land-value and Space Syntax street integration fields over civic, station,
//   harbour and highway peaks; morphological epoch rings (Founding core, Mercantile/Streetcar avenues, Biophilic peaks & contour garden suburbs)
const GENV = { gh: 12, gl: 12, gw: 121 };
// the oldest numbers this build still makes: every gate at or below them is collapsed (raise all three together, see THE FLOOR above)
const GFLOOR = { gh: 9, gl: 8, gw: 60 };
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
    // the high bits of the generator versions (gh, gl, gw above hold the low 6 bits): a number past 63 keeps counting, an old seed reads 0 here
    ['ghx', 'n', 6, 0, 63],
    ['glx', 'n', 6, 0, 63],
    ['gwx', 'n', 6, 0, 63],
  ],
  // the version rows split in two: low 6 bits in the old row, the rest in its high row
  HX: { gh: 'ghx', gl: 'glx', gw: 'gwx' },
  LX: { ghx: 'gh', glx: 'gl', gwx: 'gw' },
  crc(b) { let c = 0; for (let i = 0; i < b.length; i++) { if (i === 1) continue; c ^= b[i]; for (let k = 0; k < 8; k++) c = c & 128 ? (c << 1 ^ 7) & 255 : c << 1; } return c; },
  // options of the start screen (P) + the random number → the seed string
  enc(P, seed) {
    seed >>>= 0; const b = [this.VER, 0, seed & 255, seed >>> 8 & 255, seed >>> 16 & 255]; let pos = 40;
    for (const [k, t, n, a, hi] of this.F) {
      const v = k === 'hi' ? seed >>> 24 : this.HX[k] ? (P[k] | 0) & 63 : this.LX[k] ? (P[this.LX[k]] | 0) >> 6 : P[k]; let x = 0;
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
    for (const k in this.HX) { P[k] = (P[k] | 0) + ((P[this.HX[k]] | 0) << 6); delete P[this.HX[k]]; }
    return { ok: true, P, seed: (b[2] | b[3] << 8 | b[4] << 16 | hiB << 24) >>> 0, newer };
  },
  // the same seed with some settings replaced (the creatures switched in the game menu)
  patch(s, o) { const r = this.dec(s); return r.ok ? this.enc(Object.assign(r.P, o), r.seed) : s; },
  // generator numbers below the floor (GFLOOR): this build has no rules for them any more
  // K names the layers the thing is still generated from: all three for a seed, SAVED for a saved world
  old(P, K) { return !P || (K || this.LAYERS).some(k => (P[k] | 0) < GFLOOR[k]); },
  // the numbers below the floor raised to the current ones (GENV); the rest is kept. True when something changed
  lift(P, K) { let ch = false; for (const k of K || this.LAYERS) if ((P[k] | 0) < GFLOOR[k]) { P[k] = GENV[k]; ch = true; } return ch; },
  LAYERS: ['gh', 'gl', 'gw'],
  // a saved world still generates only its surroundings: the house and the lot are stored as built, their numbers are not in its options
  SAVED: ['gw'],
  // a seed string with its numbers lifted (the same string when nothing was below the floor)
  liftCode(s) { const r = this.dec(s); return r.ok && this.lift(r.P) ? this.enc(r.P, r.seed) : s; },
  // a new random part: 3 bytes, with room for the house variants (neighbouring seeds) to stay within them
  rnd() { return Math.floor(Math.random() * (16777216 - 16384)); },
};
