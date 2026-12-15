# Monsoon Isle / 潮雨岛

The parachute mode keeps the first island as an option and adds a compact tropical island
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

### First pass on the five smaller named points

Reference views are linked rather than shipped with the game. The five map
pins use the *same* projection as the registry. Existing major pads are not
moved in this pass, so, for example, the earlier compressed Sahmee pad remains
north-west of Na Kham rather than south-east of it, and earlier Khao sits
west of Tat Mok instead of east. The registry retains the original estimates.

| Small point | Implemented layout | Evidence |
| --- | --- | --- |
| Tat Mok | Three hillside buildings including a two-storey house and small walking lane | PC map location and [2019 PC footage](https://www.youtube.com/watch?v=QyUcJqbQWzk&t=14s); footprints are approximations |
| Lakawi | Eastern brine pools, white salt heaps, walkable wooden decks and shore sheds | [Original PC announcement and image](https://store.steampowered.com/news/posts/?appids=578080&enddate=1526004293&feed=steam_community_announcements), [old/new PC comparison 11:04](https://www.youtube.com/watch?v=LAiGX94U3ME&t=664s) |
| Tambang | Western salt pans with branched decking and higher wooden homes inland | Original PC announcement above; [2018 mobile community footage](https://www.youtube.com/watch?v=1b_bz0P-6BE) as supplementary reference only |
| Na Kham | Enclosed mill yard with two sheds and stacked timber | Original PC announcement above |
| Ban Tai | South-coast fishing village with a small landing, not a freight terminal | PC map location, [2018 mobile community footage](https://www.youtube.com/watch?v=qgTZXUdSTSU) as supplementary reference only |

[Making of Sanhok](https://www.youtube.com/watch?v=Unp5CI-yliE) is broad
classic-era context, not evidence for exact small-building footprints.
For unnamed clusters, use a north-up map anchor before matching any building
from a clip; avoid mixing PC remaster or Mobile geometry into this edition.

## Hot-drop walkthrough pass

The landing clips are cross-checks for circulation and silhouettes. This
pass does not infer building dimensions from perspective video, change world
scale or circle authority, or include original game assets.

- **Bootcamp:** [WackyJacky101's 2019 approach](https://www.youtube.com/watch?v=OlZQPWf_2TY)
  and [chocoTaco’s pre-33.1 arrival](https://youtu.be/ic_qCVwV59w?t=76)
  give two approach views; the [classic PC aerial](https://pubg.com/en/news/1715)
  confirms the mast and split-color facade. The stairs and roof landing stay
  open; the compound adds the lattice mast, grouped crates, and roof fixtures.
- **Camp Alpha:** the [2019 mountain footage](https://www.youtube.com/watch?v=cyRl7xq_ZJQ) and
  the [camp plan](https://pubg.innerpulse.net/maps/sanhok/camp-alpha/) separate the
  eastern rocky rise from the flat camp yard. The new gate and small climbable
  rock spine express that transition without moving the camp or its road.
- **Docks:** [Shosu’s overflight](https://youtu.be/Ay8IbDtseBw?t=0), [루오피스’s
  ship deck](https://youtu.be/KVASOHdPHiI?t=54), and [Rabbit Season’s side
  view](https://youtu.be/UZ5hP97JCps?t=24) show different parts of the classic
  freight harbour. An original moored vessel adds a gangway, walk-through
  cabin and upper gallery without closing the existing small-boat lanes.
- **Quarry:** [Merriam’s 2019 walkthrough](https://youtu.be/QP48i0_-lho?t=79)
  and the [17.1 comparison](https://pubg.com/en/news/1715) show rim warehouses
  distinct from the flooded terraces. Two sheds and a loading lane represent
  that missing detail; their placement and rooftop spacing are adapted to the
  smaller game map, not measured from the camera.
- **Ha Tinh:** clips from [chocoTaco (2019)](https://youtu.be/k5tDox8epP4?t=20)
  and [하현](https://youtu.be/NSTohMRE1g8?t=18) show open-sided sheet-metal
  storage roofs and cargo, distinct from the houses and the raised market.
  The new yard is walkable; the existing market and bridge route stay in place.
- **Checked without moving major features:** the [Ruins 2018
  launch-era drop](https://youtu.be/c6BNqXVDrKk?t=15) supports the existing
  stepped main terrace; the [Pai Nan opening](https://youtu.be/t11sYEAzN4I?t=20)
  supports the existing river crossing and roof arrangement. They were checked as references; footprints are not inferred from excerpts.
- **Paradise Resort:** [chocoTaco's 2019 landing](https://youtu.be/jmz7LOyQJxM?t=83)
  and the [comparison's classic view](https://youtu.be/LAiGX94U3ME?t=75)
  complement one another. The latter shows garden rocks; the resulting
  small stone groups keep the central courtyard and both side gates free.

## Unnamed countryside compounds

Use the [2018 north-up PC game map](https://github.com/pubg/api-assets/blob/0897aa56f68a3745fb6a76f380f01d01f6ecfe25/Assets/Maps/Sanhok_Main_No_Text_Low_Res.jpg)
and the [classic map restored in 2022](https://pubg.com/en/news/1715) for
relative position. Video supplies ground-level architecture and surroundings
where visible. The playable island's roads and coast are compressed, so the
houses are original interpretations, not exact measurements. None of these
yards gets a location label, a team spawn or a final-circle destination.

| Area | Reference used |
| --- | --- |
| Quarry east ridge | [Nico de Poel, 15:01](https://youtu.be/K7378x54q2c?t=901), author identifies an unnamed compound east of Quarry. Lower hillside foliage is visible later in the clip. |
| Ha Tinh southeast, west bank | [Merriam, 00:20](https://youtu.be/YTbFYfdYiaw?t=20) map position; 00:38–00:46 road, grass slope and low wooden houses. |
| Northwest coast | [Inven's 2018 minimap](https://static.inven.co.kr/column/2018/08/29/news/i15167521224.jpg) and [coast screenshot](https://static.inven.co.kr/column/2018/08/29/news/i15165237269.jpg): separate coastal houses and timber platforms. |
| North of Na Kham | [2018 B/C minimap](https://static.inven.co.kr/column/2018/10/16/news/i14112826905.jpg), [B roadside view](https://static.inven.co.kr/column/2018/10/16/news/i14115112850.jpg), [C housing view](https://static.inven.co.kr/column/2018/10/16/news/i14172757429.jpg). The compressed island places the two stops along the existing southwest bend. |
| East of Paradise Resort | [su1t, 00:50](https://youtu.be/r33foaipe84?t=50) illustrates the paved road, timber house and yard; the north-up image supplies the approximate group location, not a verified match to each house. |
| Khao–Mongnai north fork; quarry west hamlet | Roof groupings from the north-up PC map. No confirmed footage for these exact footprints. |

## Terrain and buildings from ground-level footage

The [interactive Sanhok map](https://pubgmaps.gg/zh/map/sanhok) is a
relative-position aid; the [classic PC return](https://pubg.com/en/news/1715)
supplies the version baseline. Later PC foliage and building updates and
Mobile are not assumed to have the same geometry. Lens perspective is not a
source for metric measurements on our compressed playable island.

- **Bootcamp:** the [classic aerial](https://wstatic-prod-boc.krafton.com/pubg-legacy/2022/04/4.Sanhok-BootCamp.jpg)
  and [坤儿’s public timeline preview](https://youtu.be/ecmzvF8dBoQ?t=2)
  show lower concrete roofs beside a taller red facade with a window row;
  [00:14](https://youtu.be/ecmzvF8dBoQ?t=14) shows a stair beneath a roof
  opening. [A separate aerial cover](https://www.bilibili.com/video/BV1aYTs6GEAW/)
  is useful for the roof silhouette, not a dated frame from the YouTube clip.
  The outdoor yard is not treated as one sunken pit.
- **Bootcamp east:** [意识 DT, 05:40](https://youtu.be/VULDjbwbSMA?t=340)
  identifies the map and road; [11:20–12:20](https://youtu.be/VULDjbwbSMA?t=680)
  shows the roadside approach, staggered wooden houses and dirt yard. The
  houses in the later, different map in that upload are not references.
- **Lakawi:** [early PC still](https://www.pubg-inside.de/wp-content/uploads/2018/05/Lakawi-640x350.jpg)
  shows crossing plank ways and an open roof over a section of the salt pans.
  HB's Sanhok upload was checked as a candidate, not relied on for this
  site without a confirmed clip position.
- **Na Kham:** the [early PC image](https://clan.fastly.steamstatic.com/images/27971017/4c1cc3e0de4aecb595ca47220ec3054fe152e89a.jpg)
  and [2018 ground reference](https://static.inven.co.kr/column/2018/10/16/news/i14163711044.jpg)
  distinguish the two sheds from the houses around the yard.
- **Cave:** the [early PC still](https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/clans/27971017/e87a96b5db334e0184f7da6d79e7736a726f06ce.jpg)
  and [Aculite’s test-build timeline](https://youtu.be/qCvI_D4iRCc?t=70)
  show stepped rock bases, wooden walkways and supports at the waterline.
  The implemented cave keeps its existing shaft and through route, rather than
  borrowing an exact cave mesh or guessing the extent of a water tunnel.
