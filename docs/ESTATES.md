# Estates: settlements of plots

Since GENV gw 72 (`src/game/37_estate.js`). Anton asked (2026-12-02) how modern townhouse communities are built according to developers' brochures, how dacha partnerships with a fenced plot for every house are laid out, and for a wide variety of such settlements.

## What the brochures and norms agree on

An estate is laid out at once, by a developer (townhouses, cottage villages, suburbs) or by a cooperative (dacha partnerships,
allotment associations). Whatever the country, the plan is the same few parts:

- **A gate** from one street of the settlement: a guard house in gated communities (Gulf compounds, Russian КП), the board and the
  notice board of a СНТ, the club house with its pub and car park of a Kleingartenanlage.
- **Lanes inside**, narrower than the town's streets: 5.5 m carriageway in British home zones, 7 m streets and 3.5 m passages in
  a СНТ, footpaths of 2 to 3 m in allotments and kampongs. A dead end is at most 150 m and ends in a turning head.
- **Plots of one size in rows**, the same few house types on them: terraces of 4 to 8 units, semi-detached pairs, detached houses.
- **Parking by density**: drives and garages in front (townhouses in Dubai and Russia, US suburbs), garages at the back on an alley
  (US new urbanism, British mews), parking courts for terraces (Essex Design Guide: no front parking above 20 dwellings per hectare).
- **Shared things at the gate**: playgrounds, a clubhouse with a gym, a pool, a pocket park, visitor parking; in a СНТ a water tower,
  a fire pond, a container pad and a shop.
- **Fences**: a solid perimeter fence, lighter fences between plots (mesh in a СНТ, so neighbours are not shaded), hedges and pickets.

## The kinds (`EST_TY`, metres)

| kind | what | plot width × depth | house | parking | shared |
|---|---|---|---|---|---|
| `tf` | townhouses, front drive (Dubai, Russia, Asia) | 6.5–8 × 26–30 | 2–3 storeys, flat roof | covered pad in front | guard, club, pool, play, car park, green |
| `tr` | rear-loaded townhouses (US, UK mews) | 6–7.5 × 30–34 | stoop to the street | garage on the rear alley | play, club, pool, green |
| `tc` | terraces with front gardens (UK, NL, DE) | 5–6 × 22–25 | 2–3 storeys | parking courts | car parks, play, green |
| `sd` | suburb of detached houses (US) | 16–19 × 32–36 | 8–10 m wide | drive + garage | play, pool, green |
| `kp` | cottage village (КП, Gulf compounds) | 22–27 × 38–44 | 10–12 m, a banya | drive | guard, car park, play |
| `snt` | dacha partnership (СНТ) | 20–25 × 25–30 | 5–7 m, 1–2 storeys | at the gate | guard, board, water tower, fire pond, bins, shop |
| `al` | allotments (Kleingartenanlage) | 14–17 × 20–24 | arbour ≤ 24 m², nobody lives there | car park at the gate | club house, play, bins |
| `kg` | kampong | 11–14 × 13–16 | on stilts | none | meeting hall, warung |

## Sources

- Homes England (2nd ed.), *Car parking: what works where*: garages 3.6 × 6 m, parking courts of at most 6 homes, about 30 m² a bay,
  Goldsmith Street (facades under 15 m apart, 5.5 m carriageway).
- *Essex Design Guide*: above 20 dwellings per hectare no front gardens for parking; visitor parking at the ends of terraces and in courts.
- Wakefield residential design code: rear alleys and mews.
- ecode360 48640612 (a US town code): townhouse lots at least 20 ft, average 26 ft; front 20–24 ft, rear 20 ft; 30 ft between
  buildings; alleys; blocks 200–660 ft. ecode360 48640443: single-family lots 55–90 ft wide with setbacks.
- Knightdale (NC) Parkside sketch plan: townhouses of 25 ft and more get a two-car garage; buildings under 200 ft; 2 + 0.3–0.5 guest
  spaces a unit; cul-de-sacs of 96 ft; dead ends over 150 ft need a turnaround; clubhouse 3,500 sq ft, pool 2,500 sq ft.
- Emaar brochures, Mudon Al Ranim and La Violeta (Dubai): townhouses of 184–277 m², covered parking in front, garden behind, pools,
  parks, fitness, a community centre.
- СП 30-102-99: a house 5 m from the street's red line, 3 m from a drive and from the neighbour, outbuildings 1 m; dead ends of at most
  150 m with a 12 × 12 m turnaround; blocks of 250–400 m² plots.
- СП 53.13330.2011 (dacha and garden partnerships): plots from 0.06 ha, streets of at least 15 m between red lines with 7 m carriageway,
  passages of 9 m with 3.5 m carriageway, dead ends of at most 150 m with a 15 × 15 m turnaround, a perimeter fence, a gate of at least
  4.5 m, a guard house, mesh fences between plots, fire ponds of 25–60 m³, container pads walled 1.5 m high, outbuildings 5 m from the
  street, the privy 8 m from the house.
- Bundeskleingartengesetz §3: a garden of at most 400 m², an arbour of at most 24 m² that may not be lived in; berlin.de: 200–400 m²
  typical.
- HUD, *Subdivision study*: right of way about 50 ft, pavement about 28 ft, lot median 6,000 sq ft and 60 ft wide, setbacks front
  25 ft, side 8 ft, rear 21 ft, about 10 % open space.

## Where estates stand

A town of this world is 80 to 125 m in radius, a real estate 60 to 150 m across, and a norm is never shrunk to fit. So:

1. **A village may be one estate** (`Vill.grow`, plan type `est`, `Estate.whole`): the biggest layout of its kind that fits the
   village's disc and level land, its gate towards the road that comes in. The share per culture is `EST_VW`; the kind is rolled from
   the culture's weights `EST_CW` (a Slavic region has many СНТ, a Dutch one terraces and allotments, a Malay one kampongs).
2. **Inside a town or a village** an estate is laid out beside a street where it fits (`Estate.parcels`, called by `Weave.grow` and
   `Vill.grow` before their distance fields): the lanes that crossed its land end at its fence, never a main street, the ring, the
   square's street or the old core, and the street network stays one piece. Its land is levelled with the blocks of the town
   (`Estate.land` carves the field DL).

Then `Settle.plan` builds them before any lot of the town (`Estate.placeG`, `Estate.build`): lanes that cars use are streets of the
settlement (asphalt, sidewalks, the car net), gravel passages and footpaths are painted; the houses come from the town's architect
(`Arch.kit` row / house), so they have doors, insides and residents (one family each, `Folk.dwells`).

Tests: `tools/estate.test.mjs`.
