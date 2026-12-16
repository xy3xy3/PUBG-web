# Walkable landmarks: survey queue

This tracks the [local exploration maps](full-size-exploration.md), not the
900 m battle-royale arenas. A named marker offers an aerial visit. A checked
box below means there is also a **tested walkable site**, not that a whole
town, a source floor plan or a live match has been reproduced.

Use the map **and** name as the key: Ruins and Quarry occur on both maps.
The list covers the [20 tropical markers](../packages/game/src/monsoonReference.ts)
and [26 mainland markers](../packages/game/src/exteriorAnchors.ts). It is not
a claim that the source maps have no other settlements.

## Open on foot

The linked notes give the routes, material references and limits for each
site. They describe this project's walks, not routes in the reference videos.

- [x] Sanhok / Bootcamp — [training hall and outbuildings](exterior-camp-hall.md)
- [x] Sanhok / Pai Nan — [river village](exterior-pai-nan.md)
- [x] Sanhok / Quarry — [two pits and the road between them](exterior-quarry.md)
- [x] Sanhok / Paradise Resort — [courtyard and gallery](exterior-paradise-resort.md) and [layered tiles and upturned green trim on the east pavilion](exterior-paradise-resort.md#east-pavilion-roofs)
- [x] Sanhok / Ruins — [covered stone arcade and upper terrace](exterior-ruins.md)
- [x] Sanhok / Docks — [three warehouses, two piers and open water](exterior-docks.md)
- [x] Sanhok / Cave — [rock roof, sunken passage and inland pool](exterior-cave.md) and [weathered skylight rim](exterior-cave.md#skylight-rim), with [uneven roof edges](exterior-cave.md#offset-skylight-shelves)
- [x] Erangel / School — [western campus, drained pool annex and eastern apartments](exterior-school.md), with [an updated teaching-block roof](exterior-school.md#teaching-block-rooftop-outline), [a north entrance canopy](exterior-school.md#north-entrance-canopy), [a west-wing gym](exterior-school.md#west-wing-gym) and [an upper pool gallery](exterior-school.md#upper-pool-gallery)

- [x] Erangel / Pochinki — [north street, two south courts and eight homes](exterior-pochinki.md)

- [x] Sanhok / Camp Alpha — [concrete rooms, roof stair and open canopy](exterior-camp-alpha.md)

- [x] Erangel / Rozhok — [old housing lane plus high and low terrace groups](exterior-rozhok.md)

- [x] Sanhok / Camp Bravo — [red court, four rooms and upper gallery](exterior-camp-bravo.md)

- [x] Erangel / Yasnaya Polyana — [south courtyard, apartment and detached house](exterior-yasnaya.md)

## Next, in order

| Site | What still needs checking | First route to exercise |
| --- | --- | --- |
| [x] Erangel / Georgopol south | The [freight-yard references](exterior-georgopol.md) show one broad warehouse, a loading platform and mixed open/closed containers; use the existing bridge. | Dry landing → warehouse → cargo aisles and open box → yard. |
| [x] Erangel / Sosnovka airfield grounds | The [service roof](exterior-airfield.md#service-roof) now shows weathering distinct from the apron. The PC previews do not establish a vent position or an exact building plan. | Open ground → apron → high bay → outside stairs → service roof and back, without a new runway. |
| [x] Erangel / Georgopol north | The [north-bank walking route and PC footage](exterior-georgopol-north.md) document the sloped street, four original homes and one rear-row apartment behind an open court. | Street → west lane → rear court and apartment balcony → east lane back; the original bridge still leads to the freight yard. |

## Ground checks before placing entrances

These numbers are from this project's [terrain](../packages/game/src/exteriorElevation.ts)
and [road network](../packages/game/src/exteriorRoads.ts) at `a50e6c8`, **not**
measurements of any other game. Recheck after changing a shoreline or road.
Compare the ground with the local water level, not just zero; raised decks
and buildings are separate from that ground.

- **Three labels were over water in this baseline.** Pai Nan had a bed at −0.75 m and
  Georgopol at −14.16 m. The Pai Nan revision retains its label coordinates,
  but that point is now on the rebuilt local bank at approximately +2.36 m. The dry-anchor search moves 8 m and 56 m,
  respectively. Quarry reads +3.44 m but lies under a +5.45 m inland pool.
  Use a checked bank or rim arrival, not the label, for a walking visit.
- **Two labels lie on the road.** Bootcamp is 3.34 m from the road centre
  (4.5 m half-width); Pochinki is 4.09 m away (5.5 m half-width).
  Keep the carriageway clear of foundations.
- **Docks and Cave need different treatment.** At Docks, sampling every
  0.25 m from the marker reaches water after 17.5 m east or 25.5 m south.
  The original Cave survey found no water within 250 m along the four
  cardinal probes. The later [local basin](exterior-cave.md) adds its own
  water plane and solid roof. It does not connect to the sea.

## Remaining districts

These are names in the project, **not** completed surveys. Choose an original
route at each site after checking its surroundings. Smaller settlements follow
the larger districts. Once both sides of Georgopol are verified, continue
with Ferry Pier, then Na Kham. These are priorities, not claims
of completed reference surveys.

| Sanhok | Erangel |
| --- | --- |
| | [ ] Stalber |
| [x] [Camp Charlie](exterior-camp-charlie.md) | |
| [ ] Ha Tinh | |
| [x] [Khao](exterior-khao.md) | [x] [Mylta Power](exterior-mylta-power.md) |
| [x] [Mongnai](exterior-mongnai.md) | [x] [Novorepnoye](exterior-novorepnoye.md) |
| [x] [Kampong](exterior-kampong.md) | [x] [Primorsk](exterior-primorsk.md) |
| [x] [Sahmee](exterior-sahmee.md) | [x] [Hospital and its east-wing upper floor](exterior-hospital.md) |
| [x] [Tat Mok](exterior-tat-mok.md) | [x] [Mylta](exterior-mylta.md) |
| [x] [Lakawi](exterior-lakawi.md) | [x] [Prison](exterior-prison.md) |
| [x] [Tambang](exterior-tambang.md) | [x] [Shelter](exterior-shelter.md) |
| [ ] Na Kham | [ ] Ferry Pier |
| [ ] Ban Tai | [ ] Ruins |
| | [ ] Quarry |
| | [ ] Mansion |
| | [ ] Severny |
| | [ ] Zharki |
| | [ ] Kameshki |
| | [ ] Lipovka |
| | [ ] Gatka |
| | [ ] Farm |
| | [ ] Shooting Range |
| | [ ] Boatyard |

## Closing a site

1. Record source links, edition, sample times and limits. Separate observable
   features from invented details. Use original assets, plans and routes.
2. Check the ground, road and water around the **project** marker. Record the
   actual walking arrival separately; don't move an aerial label to hide a
   poor approach.
3. Connect the walker to the same solids and openings used for rendering.
   Verify an uninterrupted round trip with the ordinary movement controls,
   not just screenshots or teleports. For buildings, add the shell to
   [the clearance sweep](../scripts/exterior-clearance.ts) and run
   `node --import tsx scripts/exterior-clearance.ts`. A wall should stop a
   walker, but the walker must still be able to move away. This check does
   not replace the stairs, water, roof or route tests.
4. Try the chart on desktop and touch. Inspect the approach and far view,
   verify distant work is bounded, and revisit older sites. Run the affected
   tests, the project test suite and the production build.
5. Link the site note and check the box with the implementation. Continue
   with the next unchecked site. If a dependency blocks one site, record the
   missing check there and work on an independent site instead.
