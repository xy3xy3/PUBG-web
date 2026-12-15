# School: from the light well to the high windows

In [local exploration](full-size-exploration.md), open the Erangel map and select
**More on foot → Walk the School**. The walking entrance is in the north yard. The aerial
marker stays where it was; the new campus sits on two existing terraces.

## A walk through the school

1. Walk south under the entrance canopy. Inside, turn west and climb the
   stairs. The classrooms open onto a gallery around the light well.
2. Walk round the rail to the east stair. Descend towards the south side
   of the building. The covered walkway to the east rises to a separate gym.
3. Leave the gym by its south doors. Cross the yard westwards and turn north
   to return through the teaching block. The gym also has a north entrance,
   and the teaching block has a west door.

You can walk the entire loop in either direction without jumping. The two
stairs link the teaching floors, **not** the roof. In flight, you can land
on either roof or descend through the open light well to the ground floor.

## How it fits the ground

The [campus geometry](../packages/game/src/exteriorSchool.ts) places a
48 × 27 m teaching block at 11.36 m above sea level. The second floor is
at 15.12 m, with an 8 × 8 m opening through both the floor and the roof.
The 24 × 20 m gym stands on its own higher base at 12.16 m. The covered
walkway rises 0.80 m over 8 m, so the two entrances meet without changing
the hillside. Neither building requires a road cut.

The [walking tests](../packages/game/test/exterior-school-walk.test.ts)
cover the full loop at five update rates, the side entrances, both roofs
and the opening. They also check that crossing the same coordinates on
the other island does not collide with this campus.

## Visual references

The [28.2 notes](https://pubg.com/en/news/7083) name the district. The
anniversary decorations in that update were temporary. These PC video
references are sampled timeline previews, not continuous route recordings:

- [VASEN, 01:12–01:26](https://www.youtube.com/watch?v=hp5alHmR2_0&t=72s)
  (2025, two-second samples): flat roof surfaces, a dim passage and strong
  stripes of daylight from high windows in a sports hall.
- [GameBones, 03:20–03:40](https://www.youtube.com/watch?v=xTa78aigjpQ&t=200s)
  (2025, ten-second samples): the light changes sharply at a doorway. A
  figure later stands on the flat roof. This doesn't show the full ascent.
- [Ghost Visitant, 01:30–02:10](https://www.youtube.com/watch?v=2PKLRPW5CQo&t=90s)
  (2026, ten-second samples): pale tile, green walls and window shadows
  in an empty pool hall. Our separate hall is a gym, not a swimming pool.
- [EpicGameQuest, 00:20–01:10](https://www.youtube.com/watch?v=4-_YytiETBc&t=20s)
  (2026, five- to ten-second samples): the minimap identifies School
  during a descent to a broad gray roof with a low parapet and ventilators.
  [04:30–04:35](https://www.youtube.com/watch?v=4-_YytiETBc&t=270s)
  shows short steps between roof levels, not a full interior-to-roof route.

[Kume's Green Field School photographs](https://www.kda.vn/en/project/doan-thi-diem-green-field-school)
show the long shadow of a covered path outside and blue-green skirting
beside warm checkered tiles inside. They are a material study, not the
source of a floor plan. All footprints, openings, dimensions and walking
routes here are original to this project. No source images are included.
