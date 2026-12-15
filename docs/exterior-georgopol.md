# Georgopol: south freight yard and north town

Georgopol is two different districts separated by the river. The
[official Erangel overview](https://www.pubg.com/en/game-info/maps/erangel)
shows the denser street blocks on the north bank and more open industrial
footprints to the south. Use the existing local bridge: do not add one or
smooth the riverbed to bring the two sites together.

## PC video evidence

- [GameBones (2025), 00:30](https://www.youtube.com/watch?v=ESHjyolTw9A&t=30s):
  the banks, bridge, and southern freight boxes. At
  [00:40–01:10](https://www.youtube.com/watch?v=ESHjyolTw9A&t=40s) a wide
  warehouse opening leads onto an interior floor under a row of high windows.
  [02:50–03:00](https://www.youtube.com/watch?v=ESHjyolTw9A&t=170s) shows a
  flat container roof and separate ground-level lanes between containers.
- [Leo (2026), 00:20](https://www.youtube.com/watch?v=6dFGKrI8N64&t=20s):
  a raised loading platform. At [01:30](https://www.youtube.com/watch?v=6dFGKrI8N64&t=90s)
  a wide freight hall has high windows; at
  [03:20](https://www.youtube.com/watch?v=6dFGKrI8N64&t=200s) steps connect
  to the platform. [04:10–04:20](https://www.youtube.com/watch?v=6dFGKrI8N64&t=250s)
  shows an interior and the opening of a cargo container.

These are ten-second PC preview samples, not a continuous survey or a floor plan.
[Update 26.1](https://pubg.com/en-asia/news/6717) also moved buildings and changed
the terrain at Georgopol, so old and new footage cannot establish a single
precise layout. No scale, crate count, or hidden room is inferred. The north
bank is not a duplicate freight yard and is outside this initial phase.

## Terrain and first walking loop

The marker sits over a riverbed 14.16 m below sea level. The walking
entrance is 45.5 m east and 81 m south of the marker, not at the automatic
dry point used for aerial visits. On Erangel, pick **More on foot →
Walk Georgopol Freight Yard** to start on dry land in front of the warehouse.
The existing bridge remains usable from the north bank. Walk up from the
approach to the loading platform and through the wide northern door; take
the east doorway and steps to the cargo aisles, or the south exit to loop
back outside. The sand-colored box nearest the southeast corner has a real
opening. Follow the landing in front of its open door to step inside.

The [yard geometry](../packages/game/src/exteriorGeorgopol.ts) uses three
levels. The loading apron is 9.62 m above sea level, the container yard
11.03 m and the 33 × 15 m warehouse floor 11.56 m. The 8.2 m main aisle
separates two pairs of containers. The gap within each pair differs:
2.37 m on the west side, 1.36 m on the east. Behind the open container
there is about 2.86 m between its lip and the inside of the railing.

The [walking tests](../packages/game/test/exterior-georgopol-walk.test.ts)
start on the north approach, cross the existing 188 m western bridge and
return from the warehouse. They check the roof landing, backing away from
a sealed container and turning into the open one from different offsets.
The island surface, roads and bridge footprints are unchanged. A walk
across the bridge does not mean the north town is complete.

## Industrial materials

[Wiślane Quay](https://www.portgdansk.pl/en/about-port/terminals-and-quays/wislane-quay/)
shows the contrast between pale warehouse roofs and open paving.
[Przemysłowe Quay](https://www.portgdansk.pl/en/about-port/terminals-and-quays/przemyslowe-quay/)
shows the hard waterline and a covered loading edge. In
[HHLA's Hamburg restoration film, 00:40–00:46](https://www.youtube.com/watch?v=NznT4S__BfM&t=40s),
one-second samples show tall bright windows against dark brick and
exposed framing. These are material references, not the source of the
plan or dimensions. No extracted geometry or images are included.
