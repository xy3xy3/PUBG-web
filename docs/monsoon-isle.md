# Monsoon Isle / 潮雨岛

The parachute mode keeps Skeld Island as an option and adds a compact tropical island
inspired by the Steam PC version of PUBG's Sanhok. Select either map and Solo, Duo or
Squad in the lobby. Duo and Squad support 2 or 4 people per team, not a cap on the
total number of players. A room fixes the island and team size before launch.

## References and scale

- [PUBG's Sanhok overview](https://pubg.com/en/game-info/maps/sanhok) describes the
  official 4 × 4 km island and its tropical theme.
- [Official restoration notes](https://www.pubg.com/en/news/1715) document the
  classic version's landmarks and shore/river environments. The
  [Season 8 trailer](https://www.youtube.com/watch?v=6FAldb21s2E) was used as a
  separate visual reference for the tropical look, not as a geometry source.
- [PUBG API map images](https://github.com/pubg/api-assets/pull/228) are useful
  for a plan view. [Historical community height and normal previews](https://github.com/cgcostume/pubg-maps/releases)
  came from older PC client builds; a repository download or viewer does not
  establish redistribution rights for the original terrain.

Monsoon Isle uses original procedural terrain and original settlement graphics,
not PUBG textures, geometry, extracted heightfields or map tiles. The island
fits Riftfall's compact five-minute rules inside a 900 × 900 metre play boundary,
including surrounding water. Bootcamp and Paradise Resort occupy the earlier central and northeast district
pads. Bell Court remains an original district across the river. Two bridges
carry road vehicles while leaving a separate channel under their decks. The
large tactical map, minimap and ground collision use the same terrain source.

Choose a map on the main BR panel or in the room setup. Matchmaking separates
both islands and all three team sizes. A private room accepts only the island
selected by its host; changing your own lobby preference does not override it.
Press **M** after joining to see the selected island, its place names and the
flight line.

## Classic landmarks

The four classic locations are remade as original, playable scenes, not
imported meshes. The plan view is referenced to the [official Sanhok map](https://pubg.com/en/game-info/maps/sanhok).
[Update 17.1's comparison images](https://www.pubg.com/en/news/1715) and its
[official PC patch report](https://www.youtube.com/watch?v=T5j0e9zCDVY) are
references for the restored version rather than a claim of frame-perfect
reproduction. The [PUBGMAPS Sanhok chart](https://pubgmaps.gg/zh/map/sanhok)
was also used as a 2D/3D orientation reference, not a source of tiles or assets.
The original site's [Steam launch announcement](https://store.steampowered.com/news/posts/?appids=578080&enddate=1529427871)
is a second reference for the resort's courtyard and galleries.

| M map label | What to look for |
| --- | --- |
| Bootcamp / 自闭城 | Connected red-brick main block, open yard and several levels. |
| Pai Nan / 派南 | Houses on both riverbanks, with a vehicle crossing and a pedestrian crossing. |
| Quarry / 采石场 | Cut rock benches, flooded pockets and graded dry approaches. |
| Paradise Resort / 天堂度假村 | Distinct lodge wings, covered galleries and a palm courtyard. |

The new Pai Nan and Quarry labels are informational. They do not change the
safe-circle center candidates or automatically generate supplies in water.

## Extending the map without moving each new point by eye

Reference order is taken from the [PUBGMAPS plan view](https://pubgmaps.gg/zh/map/sanhok)
and checked against [the available reported map coordinates](https://pubg.gs/maps/sanhok/tables/).
The source uses the north-west corner as `(0,0)` and the south-east as
`(4000,4000)`; our centered, north-up coordinates use
`x=(sourceX−2000)×0.225`, `z=(sourceZ−2000)×0.225`. See
[`monsoonReference.ts`](../packages/game/src/monsoonReference.ts) for the nominal
reference data. Use those positions as new placement targets, then check
relative order, roads, water, and routes against the actual game geometry.
References without geometry (such as Tat Mok, Tambang, and Lakawi) are not
rendered as finished locations.

This revision puts Quarry north of Pai Nan, Cave south of Quarry, and the Docks
south of Cave. Kampong keeps the earlier eastern village pad; Docks uses a
separate harbour pad on the south-eastern shore. Neither the new cave nor the
harbour is added to the 12 safe-circle centers; the existing Bhan district
center has moved north with its architecture. Terrain and building
dimensions remain authored for the smaller playable island.

Classic appearance references include the [17.1 update with comparison stills](https://www.pubg.com/en/news/1715),
the [accompanying official video](https://www.youtube.com/watch?v=T5j0e9zCDVY),
and the [8.1 Steam write-up](https://store.steampowered.com/news/posts/?appids=578080&enddate=1596589207&feed=steam_community_announcements)
for recognizable circulation and layout features, not for importing textures.

The expanded districts now include Ruins, Camp Alpha, Ha Tinh, Khao, Mongnai,
Camp Bravo, Kampong, Camp Charlie, Sahmee, and Bhan. The Cave and Docks have
independent landmark labels and geometry. Original bearings are prioritized
over uniform metre-for-metre replication.

In the source chart Bhan is northeast of Quarry. Here it is north of Quarry but
closer to Bootcamp to keep the east-side camp and the existing north-south road
clear. Treat this as an explicit compressed-map adjustment, not an exact bearing.
