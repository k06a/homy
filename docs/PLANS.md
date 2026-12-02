# Floor plans of town buildings: what real plans do, and the rules the generators follow

One cell is 20 cm, so 1 m = 5 cells and 1 m² = 25 cells. Every rule below is checked by a test
(`tools/venue.test.mjs` for venues, `tools/dwell.test.mjs` and `tools/plan.test.mjs` for homes).
The sources are the usual design references: Neufert *Architects' Data*, the UK *Metric Handbook*,
Russian SP 257.1325800 (shops) and SP 118.13330 (public buildings), the US ADA and IBC egress tables,
and published plans of real shops, cafés and restaurants.

## Family 1: shops and food (venues of 47_venue.js and 79_bldg.js)

### What a real small shop is

A shop unit of 30 to 150 m² on the ground floor of a street building has two zones with a hard line between them.

| zone | share of the floor | what is in it |
|---|---|---|
| sales floor (front of house) | 65 to 80 % | the door, the till or counter in sight of the door, wall shelving, gondolas in the middle |
| back of house | 20 to 35 % | the stockroom, a staff toilet, in bigger units a staff room; a cold room for a butcher or a fishmonger, the bake room of a bakery |

* The counter or the till stands near the way out and looks at the door: the staff see who comes in and who leaves.
* The staff door to the back is **behind or beside the counter**, so the seller goes from the till to the stockroom without crossing the floor.
* Customers never pass through the back. The back has its own door to a yard or the stair hall for deliveries where the building allows.
* Aisles: the main aisle from the door to the counter is at least 1.2 m (6 cells), better 1.4 to 1.8 m; aisles between shelves at least 0.9 m (5 cells).
  A queue in front of a till needs about 1.5 m of depth.
* A staff toilet is at least 0.9 × 1.2 m inside (5 × 6 cells), with a door that does not open onto the sales floor itself.
* A stockroom is at least about 10 % of the sales area and never under 2 m². A unit too shallow for a back strip (under 3.4 m of depth) keeps a closet.

Trades that change this:

* **bakery**: the bake room with the oven is the back, behind a glazed or open counter (the smell and the sight sell).
* **butcher, fishmonger**: a cold room and a preparation room behind the counter; the counter is a chilled display.
* **pharmacy**: the counter is the "first table"; the dispensary and the store behind it; customers never go round it.
* **greengrocer, general store**: crates on the floor, a bigger stockroom (bulky goods).

### What a real café, bar or restaurant is

| zone | share | what is in it |
|---|---|---|
| dining (front of house) | 55 to 70 % | tables, the bar or the order counter, the way to the toilets |
| kitchen and stores | 25 to 40 % | cooking line, preparation, washing up, cold and dry stores |
| toilets and staff | 5 to 10 % | customer WC (with a lobby), staff WC |

* Dining area per seat: fast food 1.0 to 1.3 m², a café 1.3 to 1.6 m², a restaurant 1.6 to 2.0 m².
* The kitchen is **behind the counter or the pass**: food goes kitchen → pass → dining, dirty plates come back the same short way.
  A kitchen is about a third of the dining area in a full restaurant, a quarter in a café, less in a bar.
* Customers reach the toilets from the dining room **without** passing the kitchen or the bar's working side.
* A place with seats has a customer toilet (codes ask for one from about 10 to 20 seats on); the staff have their own.
* Between tables: 0.45 m behind a chair, an aisle of at least 0.9 m (5 cells) to every table.

### What the generator does (worlds since `VPLAN_GW`)

`Vplan.lay` (47_vplan.js) turns the trade and the size of the unit into a programme:

1. The **back strip** across the back of the unit, as deep as the trade needs (stock 1.4 to 2.4 m, a kitchen 2.4 to 4 m), never deeper than a third of the unit.
   The stair hall of the flats above (49_dwell.js) is a fixed obstacle: the rooms fill the strip round it.
2. The rooms of the strip, from the counter side: the stockroom (or the kitchen, the bake room, the cold room) behind the counter,
   then the staff WC; in a place with seats the customer WC at the far end with its own door from the dining room.
3. A partition with doorways: the staff door behind the counter, the customer WC door on the dining side; a kitchen gets a pass,
   an opening over the counter.
4. The sales floor is what is left; the counter and the fittings of the trade go there as before, in front of the back strip.
5. Where nothing fits behind (a unit under about 3.4 m deep, or the stair hall across all the back) the toilet and a closet stand as
   cubicles of 1.2 m in a back corner of the floor, with their own doors, and nothing else is put along the back there.
6. The counter keeps the seller's way: at least 0.4 m (2 cells) past one end of it, never closed by a back room, a cubicle or the shelves
   of the far wall. When the back line has no room for it at all, the till stands by the door along a side wall, looking at the door
   (the usual place of a cashier in a small shop).
7. In a café or a bar the counter runs along a side wall from the kitchen door; the stools and the queue are a band in front of it, the
   tables never stand in that band, and in a room too narrow for stools there are none. A kitchen may be a galley: a line 0.6 m deep and
   1 m to work in front of it, 1.6 m wide in all, which is what fits beside the stair hall of a narrow building.
8. `Vplan.route` finds the way of every person on the finished floor (a walker 40 cm wide, round every fitting) and gives it to the
   townsfolk as `spot.via`, so nobody walks through a counter or a shelf.

`Vplan.grade` is the critic: every finding has a code, a weight and the norm it comes from.

| code | finding |
|---|---|
| `lost` | a place of a person (a seat, a till, a shelf) cannot be reached from the door by a person 40 cm wide |
| `way` | the way a person walks passes through a fitting |
| `thru` | a customer reaches a place only through a staff room |
| `aisle` | the way from the door to the counter is narrower than 1.2 m (0.9 m in units under 4 m wide) |
| `stock` | no stockroom, or one under 10 % of the sales area or 2 m² |
| `wc` | no staff toilet, or one under 0.9 × 1.2 m |
| `guestwc` | a place with seats has no customer toilet, or it is reached through the kitchen |
| `kitchen` | a kitchen under the share of its trade, or not behind the counter |
| `seat` | dining area per seat out of the range of the trade |
| `share` | the sales floor is under 55 % or (with a back strip) over 90 % of the unit |
