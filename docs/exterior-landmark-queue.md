# Walkable landmarks: survey queue

This tracks the [local exploration maps](full-size-exploration.md), not the
900 m battle-royale arenas. A named marker offers an aerial visit. A checked
box below means there is also a **tested walkable site**, not that a whole
town, a source floor plan or a live match has been reproduced.

Use the map **and** name as the key: Ruins and Quarry occur on both maps.
The list covers the [20 tropical markers](../packages/game/src/monsoonReference.ts)
and [26 mainland markers](../packages/game/src/exteriorAnchors.ts). It is not
a claim that the source maps have no other settlements.

## First sites

- [x] Sanhok / Bootcamp — [training hall and outbuildings](exterior-camp-hall.md)
- [x] Sanhok / Pai Nan — [river village](exterior-pai-nan.md)
- [x] Sanhok / Quarry — [two pits and the road between them](exterior-quarry.md)
- [x] Sanhok / Paradise Resort — [courtyard and gallery](exterior-paradise-resort.md)

## Next, in order

The route checks are proposals for **our** designs. They are not observations
about the source buildings.

| Site | What is known; what still needs checking | First route to exercise |
| --- | --- | --- |
| [ ] Sanhok / Ruins | [17.1](https://pubg.com/en-asia/news/1350) distinguishes a restored stone complex from the earlier redesign. Check ground-level material and scale separately. | Outside → open landing → sheltered chamber → daylight. Test headroom and elevated floors. |
| [ ] Sanhok / Docks | The [same notes](https://pubg.com/en-asia/news/1350) distinguish the cargo port from Getaway. Verify the local shoreline and waterline before placing platforms. | Road → shed → quay → back to dry ground. Check swimming alongside the quay. |
| [ ] Sanhok / Cave | The [island overview](https://www.pubg.com/en/game-info/maps/sanhok) lists the cave; it doesn't establish hidden passages or ceiling heights. | Rim → lower path → lit exit. Verify roof and floor can share an X/Z position without a fall-through. |
| [ ] Erangel / School | An existing area label is not proof of an accessible interior. Check the local slope and approach first. | Yard → main entrance → upper landing → second exit. |
| [ ] Erangel / Georgopol | The [mainland overview](https://www.pubg.com/en/game-info/maps/erangel) identifies the district. Check both the river and existing roads; don't reuse the tropical port unchanged. | Street → covered bay → river edge → return. Keep crossings open. |
| [ ] Erangel / Sosnovka Military Base | The same overview identifies a base, not the dimensions of any building. Verify the island surface and approach. | Apron → hangar → detached service building. Keep a continuous strip of open ground. |

## Ground checks before placing entrances

These numbers are from this project's [terrain](../packages/game/src/exteriorElevation.ts)
and [road network](../packages/game/src/exteriorRoads.ts) at `a50e6c8`, **not**
measurements of any other game. Recheck after changing a shoreline or road.
Compare the ground with the local water level, not just zero; raised decks
and buildings are separate from that ground.

- **Three labels are over water.** Pai Nan has a bed at −0.75 m and
  Georgopol at −14.16 m. The dry-anchor search moves 8 m and 56 m,
  respectively. Quarry reads +3.44 m but lies under a +5.45 m inland pool.
  Use a checked bank or rim arrival, not the label, for a walking visit.
- **Two labels lie on the road.** Bootcamp is 3.34 m from the road centre
  (4.5 m half-width); Pochinki is 4.09 m away (5.5 m half-width).
  Keep the carriageway clear of foundations.
- **Docks and Cave need different treatment.** At Docks, sampling every
  0.25 m from the marker reaches water after 17.5 m east or 25.5 m south.
  At Cave, none of the four cardinal probes finds water within 250 m. This
  does not rule out water on a diagonal. A sheltered lower route needs
  explicit overhead geometry; a height map alone has one surface per X/Z.

## Remaining districts

These are names in the project, **not** completed surveys. Choose an original
route at each site after checking its surroundings. Smaller settlements follow
the larger districts.

| Sanhok | Erangel |
| --- | --- |
| [ ] Camp Alpha | [ ] Pochinki |
| [ ] Camp Bravo | [ ] Stalber |
| [ ] Camp Charlie | [ ] Rozhok |
| [ ] Ha Tinh | [ ] Yasnaya Polyana |
| [ ] Khao | [ ] Mylta Power |
| [ ] Mongnai | [ ] Novorepnoye |
| [ ] Kampong | [ ] Primorsk |
| [ ] Sahmee | [ ] Hospital |
| [ ] Tat Mok | [ ] Mylta |
| [ ] Lakawi | [ ] Prison |
| [ ] Tambang | [ ] Shelter |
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
   not just screenshots or teleports.
4. Try the chart on desktop and touch. Inspect the approach and far view,
   verify distant work is bounded, and revisit older sites. Run the affected
   tests, the project test suite and the production build.
5. Link the site note and check the box with the implementation. Continue
   with the next unchecked site. If a dependency blocks one site, record the
   missing check there and work on an independent site instead.
