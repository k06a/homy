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
// gw 122: Worldgen DAG v2 floor
// gh 13, gl 13, gw 123: semantic vista landmarks, geographic harbour/alpine town squares, solar garden room orientation, connected garden paths & tradition-matched interiors
// gw 124: a meeting is settled by needs and forms (33_meet.js): the land's trees, undergrowth and ground cover on the levelled ground of a place, a footway clear to a walker's height; a giant reads the wood and moisture of its own point
// gw 125: a meeting is a search by interests (Meet.seek): a tree of the land comes into a place whole (aside on its patch, its crown lifted over a way), a younger tree is a truce, an open meeting is named by the interests left short
// gw 126: the trees a place plants are proposals settled by the search of 33_meet.js (no point refused for what stands near it, a tree in a pit of a paved way)
// gw 127: the pattern kin of 33_meet.js (a tree of another species of the same land where a wall leaves this one's crown no room)
// gw 128: three times the flora (33_species.js FLORA_GW): 42 more tree species, the rosette form, bushes of four more forms, climbers on trees
// gw 129: a tree of the open land and the way its crown would hang over meet by the search of 33_meet.js (Meet.road: aside, a crown lifted over the way, kin)
// gw 130: the houses of a place meet each other by 33_meet.js (Meet.walls: a wall shared where two touch, windows where a blind wall has air; a lot slides along its street to a joined wall or a yard of light)
// gh 14, gw 131: houses laid out by a parti (43_parti.js): the three bays of a centre hall or a sala, the side hall with its row of rooms; the neighbours of a world follow
// gw 132: a lift in every building whose top floor lies more than 12 m over the ground (49_dwell.js HOIST_GW): its shaft beside the foot of the stairs, a tower as wide as its stairs and its lift want
// gw 133: a fire escape on the back or the side wall of walk-up flats (36_detail.js ESCAPE_GW): decks at every upper storey, a flight per storey down to the yard, a door from a room
// gw 134: the first shops of a residential quarter come with its eighth home, not its tenth (37_urban.js URB_SHOP_GW): a quarter of eight to ten homes has its grocery
// gw 135: of the first shops of a residential quarter only the grocery comes with the eighth home, the others with the tenth (37_urban.js URB_SHOP1_GW): the homes stay
// gw 136: a free-standing house is as wide as a room to live in, its side margins give way (36_arch.js ARCH_ROOM_GW)
// gw 137: a piste comes down from the apron of its top station, never over it (35_ski.js SKI_TOP_GW)
// gw 138: the hall of a place without stilts is built: its floor had no height and nothing of it was drawn (34_settle_plan.js LMK_HALL_GW)
// gw 139: nothing made stands across the way out of a door (34_settle_plan.js DOOR_FREE_GW): the gate of an allotment before the door of its arbour, a floor before the bay of a car wash, the stacks and the lorry of a warehouse off its door, a bus stop clear of the doors of its street
// gw 140: the boathouse at the end of the boardwalk stands where the made ground is under the water (31_terrain.js HUT_WET_GW): by a lot raised over a river bed its porch stood on the ground; a cave under the channel of a waterfall leaves its bed (32_land.js FALL_BED_GW)
// gw 141: two held heights of a road that the slope of its class cannot join are joined by one even grade between their flats (35_span.js SP_EVEN_GW): the nearer one won every point and the whole climb was taken at 1 in 10 beside one of them
// gw 142: a point belongs to the piece of a railway whose bed it lies deepest in (35_track.js RL_SIDE_GW, Rail.sAt): where the bed changes width (the end of a station hall, a yard) the nearest piece by the old count was often not the one whose bed the point lies on, and the land there was not levelled (a notch in the bed, the rails beside a step). And a look aside at the land of another place (31_terrain.js CLIM_HAND_GW, Terr.withProbe) drops the climate nodes in hand: it put back their cell and not the nodes, and the next points of the cell read the climate of the place looked at (a table land came and went at a column by the order of the asking)
// gw 143: every way a settlement laid crosses the bed of a railway as it is (35_track.js RL_LANE_GW, Rail.keep): the bed was kept free of everything but the streets and pavements of a town, so the lanes
// of a village (and the marks of a street) were cut at it and a road that came in beyond the line was not joined to the village; and a house of a village without a porch opens to the way that passes
// nearest before it (34_settle.js DOOR_TURN_GW)
// gw 144: the fields are blocks of one crop, 4 × 3 whole plots laid like bricks, round the settlements too, with standing corn in every cell (19_field.js FIELD_GW). Before, every plot of 13 × 22 m drew a crop of its own and almost none lay near a village.
// gw 145: the street round the square of a town breaks off at water only, not at a hill the town is cut into (34_weave.js WV_RING_GW); a door that turns never turns into another
// part of its own building (34_settle.js DOOR_OWN_GW); the gate of a yard on stilts folds back from the stairs (37_estate.js GATE_BACK_GW), the barn of a farm stands inside its
// fence behind the gate (79_bldg.js FARM_GATE_GW); and the corners of a road are arcs a bus drives round, the way round an airfield is drawn tight (35_roads.js RD_TURN_GW)
// gw 146: a way round never breaks the platform of a station, a station stands off a road by whole points, and a loop that passes the town of another region keeps clear of the
// platform of that town's own loop (35_track.js RL_WHOLE_GW, Rail.xhold)
// gw 147: every village builds in the manner of its country (36_vern.js VERN_GW): log, clay, turf, thatch, felt and stone, round houses, fences, yards, its own landmark and well; a culture of the steppe
// gw 148: the leaves of the trees planted in the land of mushrooms are foliage, not the hard block of a mushroom cap (34_settle.js CAP_LEAF_GW): residents stood with the head in a crown
// gw 149: the toilet of a shop with a narrow stockroom takes the far end of it (47_vplan.js VP_END_GW); the road of a halt starts at the
// kerb of the bed on its side (35_track.js RL_KERB_GW); a settlement under the water beside it is drained, behind a bank (34_vill.js SET_DAM_GW); a level
// junction beside tracks lies where its road still comes to them (35_xing.js XP_PAST_GW)
// gw 150: a train fits under every bridge and through every tunnel of its track (35_track.js RL_FIT_GW): the clear height over a track is the height of a train and
// a hand of air, the bore, the decks and the platforms are wider on a curve by what a long coach cuts off there (Rail.swing), and a shelter, a bench
// or a tree of a town through which a track runs stands off its bed (Rail.by)
// gw 151: every city is a large one (34_settle.js CITY_GW), and the way between two cities is a highway by its length (35_roads.js RD_VIAL_GW)
// gw 152: what the larger cities brought to light: a tour keeps clear of the lanes of other harbours (38_port.js PORT_OWN_GW), a full airport is
// looked through second by second (38_airslot.js AIR_FINE_GW), a door shut by a wall turns to any side (34_settle.js DOOR_SHUT_GW), a tunnel goes
// on past the way over it (35_tunnel.js TN_COVER_GW), the drove way is bare along its middle (79_pen.js PEN_TROD_GW), a town
// lot slides along its street to the room there is (33_meet.js MEET_ROOM_GW), a city builds a second row of houses behind the first (34_weave.js
// WV_DEEP_GW), a small shop under flats keeps its toilet and its closet (47_vplan.js VP_LOW_GW),
// no board of a shop hangs over a railway (47_venue.js SIGN_RAIL_GW)
// gw 153: a seam is a band, not a line (31_ecotone.js ECO_GW): two kinds of land stand in patches in each other, stones lie under a rock, a water has
// margins of sand, gravel, mud and turf; a high cut or bank is uneven and benched, a way has a verge of gravel, stones lie where its bank stands in
// water, and bushes grow on its skirts
// gw 154: roads are marked where they meet (35_marks.js RD_MARK_GW): the greater road keeps its lines, the lesser one gives way at a line
// gw 155: no verge of a way runs over the island of a roundabout (31_ecotone.js VERGE_ISL_GW); a line being laid asks for no sea lane and crosses itself nowhere (35_track_net.js RL_PLAN_GW); every road into a town hangs on its one network (34_weave.js WV_LINK_GW);
// crags (31_terrcrag.js CRAG_GW): on a calm plain a lone mountain stands up (a dome, a peak, a butte, stone towers) or slabs of tilted rock stand out of the ground, with room under their fronts
// gw 156: a road, a track and a bridge turn white once, along one line: their snow asks the plain biome (31_ecotone.js WAY_SNOW_GW)
// gw 157: the caves are one endless network under the whole land (31_terrkarst_deep.js DEEP_GW), with great halls, each a surprise of its kind
const GENV = { gh: 14, gl: 13, gw: 157 };
// the oldest numbers this build still makes: every gate at or below them is collapsed (raise all three together, see THE FLOOR above)
const GFLOOR = { gh: 12, gl: 12, gw: 122 };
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
