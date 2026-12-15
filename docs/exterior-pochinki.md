# Pochinki: the north lane and south courtyards

In the Erangel [local exploration map](full-size-exploration.md), choose
**More on foot → Walk Pochinki**. You start east of the homes, facing
north. The original lane remains the starting point; the south-side
courtyards are a separate short extension, not the whole town.

## The short circuit

Walk past the low garden wall on your left. Turn left onto the lane
and walk west to the last brick house. Beyond it, turn left again and
head downhill to the main road. Follow the road east, then take the
gentler path back up to the start. The [street circuit](../packages/game/src/exteriorPochinki.ts)
is about 310 m. You can walk it both ways without jumping or flying.

## Add the homes and courtyards

To make the walk about 560 m, step through the opening in the garden
wall on the way in, then visit these buildings in order from east to
west. Each has two entrances. Return to the lane after each visit.

1. **Ochre house, left.** Cross the porch, walk through to the grass
   and come back through the same rooms.
2. **Blue-grey house, right.** Cross the small court in front of the
   porch. The back door leads out beyond the north edge of the street.
3. **Apartments, left.** Just inside, turn left to find the stairs.
   Walk south up the flight. At the landing, turn right through the
   partition to the west room. Come back down, then take the ground
   floor exit straight across the building to the gap in the low
   courtyard wall. The stairs end on the second floor.
4. **Brick house, left.** Walk through to the lower garden. Return to
   the lane to finish the downhill section of the short circuit.

There are three pitched roofs and one flat roof. To test a roof landing,
switch off flight above it. The [walking tests](../packages/game/test/exterior-pochinki-walk.test.ts)
also check the garden gate, the stairs and the road. To check whether a
walker can back away from walls on the approach, run
`node --import tsx scripts/exterior-clearance.ts Pochinki`.

## Cross the road to the two south-side courtyards

The [official north-up 31.2 map](https://github.com/pubg/api-assets/blob/32b13b51128b8d8909ae5e77f3b833e01230b24d/Assets/Maps/Erangel_Main_No_Text_High_Res.png)
shows roof clusters on both sides of the main road. In [TGLTN's PC landing at 00:06](https://www.bilibili.com/video/BV1duJ6zTE31/?t=6)
and [00:26–00:36](https://www.bilibili.com/video/BV1duJ6zTE31/?t=26), dark
pitched roofs, pale flat roofs, low fencing and broken-up grass yards form
distinct blocks. The map, not left and right in the footage, establishes
the position of the south-side extension.

The west yard has a long brick house and a separate lime-coloured flat
house. The east yard has a taller slate-roofed house with a usable
interior stair, plus a low ochre building with a shallow cover on real
posts. Both yards use the existing terrain; no road or hillside moves.
The [south circuit test](../packages/game/test/exterior-pochinki-south-walk.test.ts)
exercises all eight doors, the upper landing and the on-foot connection
between the road and the courts. The authored route between its road
approaches is about 243 m. These are original game rooms and approaches,
not reconstructed street addresses or surveyed interiors.

## Why the walk starts north of the marker

The [aerial marker](../packages/game/src/exteriorAnchors.ts) falls on the
11 m road, 4.09 m from its centreline. Building on that point would block
the road. The original ground rises gently at the east end of the north
lane. The 43 m approach from the road to that end has a maximum grade
of 2.11%. At the west end the shorter, steeper return reaches 10.83%.

To check the terrain, sample the 114 × 5.5 m lane at 25 cm intervals.
Relative to the marker, the rectangle runs from 57 m west to 57 m east
and from 46.5 to 52 m north. Its 10,511 samples range from 42.02 to
45.29 m above sea level. These dimensions describe this project.

## What the references show

The [official overview](https://www.pubg.com/en/game-info/maps/erangel)
and the first eight seconds of the [Pochinki flyover](https://wstatic-prod.pubg.com/web/live/main_8054603/videos/video-spot3.b43fe37.mp4)
show a broad curving road, narrower lanes between groups of buildings,
and a mix of coloured pitched roofs and light grey flat roofs. Trees and
fields break up the edges. An overhead view does not tell us which doors
open or where stairs lead.

The place name is visible in [Garynych’s PC footage, 26 November 2026](https://www.youtube.com/watch?v=CjsvGQoVkxU).
The opening view and [00:40–01:20](https://www.youtube.com/watch?v=CjsvGQoVkxU&t=40s)
distinguish pale flat roofs, reddish tile and blue-grey corrugated roofs.
[02:20 and 02:50](https://www.youtube.com/watch?v=CjsvGQoVkxU&t=140s)
show old wall finishes, window frames and a timber stair rail.
[03:10–03:30](https://www.youtube.com/watch?v=CjsvGQoVkxU&t=190s)
shows grass strips and short concrete walls beside a paved lane.
[05:10–05:20](https://www.youtube.com/watch?v=CjsvGQoVkxU&t=310s)
shows a low terrace wall and a separate yard. These are ten-second
preview samples, not a continuous route through a single building.

[chocoTaco, 2 July 2026, 13:50–14:50](https://www.youtube.com/watch?v=mhyTNxi0K2E&t=830s)
shows worn thresholds and short steps, railings on stone bases, vines
and the transition from grass to path. The [15:30–15:50 views](https://www.youtube.com/watch?v=mhyTNxi0K2E&t=930s)
are of a church, with pointed arches, timber benches and a chequered
floor. These are not residential interiors. The [17:20–17:30 map](https://www.youtube.com/watch?v=mhyTNxi0K2E&t=1040s)
confirms Pochinki but does not establish a route to the roof or basement.

The [PC 14.1 notes](https://pubg.com/en/news/1714) document a change to
the church and surrounding terrain. The [accompanying image](https://wstatic-prod-boc.krafton.com/pubg-legacy/2021/09/6.pochinki-1024x576.jpg)
shows the low roofs and taller buildings behind the tower. It is a
historical exterior view. The walk here uses original plots and paths.
It does not include the church or copy any map image, model or floor plan.
