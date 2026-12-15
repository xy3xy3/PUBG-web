# Docks: where the road meets the sea

The **Sanhok / Docks** marker in [local exploration](full-size-exploration.md)
is on a sloping shore. On this project's [terrain](../packages/game/src/exteriorElevation.ts),
the first wet sample is 17.5 m east or 25.5 m south of the marker at 0.25 m
intervals. These distances describe the two survey lines, not the shape of
the whole coast.

## Two ways through the harbour

**On foot:** start facing south at the end of the road. The steps lead to
a weigh office on the right and a cargo shed on the left. Both open onto
the same yard. Leave through the east side and descend to the pier.
Follow it around the corner, then west to the bank. A short flight of
steps connects the west end to the beach. No jump or flight is needed.

**From the water:** the long southern arm crosses an open swim lane.
Swim under the deck between the piles, then follow its seaward face
east until the gap in the railing. The steps there extend below the
waterline. Walk back up to the pier, or continue west to the beach.

The [harbour geometry](../packages/game/src/exteriorDocks.ts) keeps the
yard at 5.35 m and the pier at 3.35 m above sea level. The shallowest
point sampled along the test lane was 4.29 m deep, not a minimum depth
for the whole harbour. The retaining piles and the deck are separate
solids: a swimmer passes below the pier while a walker stays on top.
The [route tests](../packages/game/test/exterior-docks-walk.test.ts)
cover both layers, the wet steps, the dry return and a landing from flight.

## What the references show

Cargo port and resort references come from different editions. In the
[2020 developer video, 05:55–06:00](https://www.youtube.com/watch?v=7FJZH22rjuw&t=355s),
two five-second previews switch from the freight waterfront to the Getaway
redesign. The [April 2022 update](https://pubg.com/en/news/1715) records
the return of the cargo theme. These establish the setting, not a route.

Three studies of working ports helped separate the visual layers:

- [Maersk in Cambodia, 02:30–02:36](https://www.youtube.com/watch?v=EioblRXS7E4&t=150s):
  red diagonal braces stand above parallel lanes on pale pavement. The
  wide empty strip between the stacks and the water matters as much as the
  containers.
- [Hutchison Ports Thailand, 00:28–00:34](https://www.youtube.com/watch?v=Tf8Fw6Vnrto&t=28s):
  turquoise water and desaturated concrete set off the red and blue cargo
  blocks. The cranes read as thin silhouettes at a distance.
- [Logistics Manager, 00:09–00:17](https://www.youtube.com/watch?v=q4mVQU_ua4A&t=9s):
  a ground-level view shows parallel tracks, dark mooring hardware at the
  edge and black-and-yellow bands on the equipment.

The first two studies use two-second timeline previews, the third one-second
previews. The structures and paths here are original. The game does not
include source frames, logos or imported port models.
