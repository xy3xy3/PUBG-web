# Lakawi: the saltworks and its shore paths

In [Full-size exploration](full-size-exploration.md), choose Sanhok
and open the map. **More on foot → Walk Lakawi** opens the walking
visit. The regular **Lakawi** marker is still the aerial view. This
work affects the 4 km exploration map only, not the compact match.

## What changes in v2

The first version had two small, dry-looking rectangular pads and
a 4.42 m wide boardwalk between two inland sheds. That arrangement
made the boardwalk the main feature and put the coast in the
background. V2 puts the saltworks in the foreground.

The walk has two narrow bands of pans to the north-northeast
and a shorter, irregular group offset southwest. A slanted pale
break separates the areas. The site has 11 pans, narrow
branching planks and a larger west hall with smaller roofs near
the divider and up the slope. The visible gravel, silt and pan
outlines cover about 7,060 m². That is the whole
works apron, not standing water. The dark beds occupy only part
of it: about 2,090 m² in the north and 795 m² in the south.

Two separate paths aim east from the existing shoreline, each
ending at its own open shelter above the sea. The southern one
sits farther west to follow the bend in the coast. The paths are
about 24.5 m and 22.9 m to the shelters, and the roofs
are about 55 m apart. There is no boardwalk between the two
shelters. Their positions are adapted to this project's coast;
the candidate west hall is about 35 m east of the coarse
reference guide. These lengths, areas and positions are measured
in this project, not published dimensions of PUBG.

The geometry and the shallow pan grades are local to the site. The
thin wet-looking film is a surface treatment, not a new swimming
volume. The existing sea, shoreline, through-road and normal
match terrain are unchanged.

## Walking routes

**Hall loop, about 134 m.** Start beside the saltworks, pass the
smaller divider house and take the east entrance into the long
timber hall. Leave by the south side and follow the yard back.
The old road offers approaches of about 89 m and 112 m to the
walking start. The approach lengths are different from the first
version because they skirt the expanded saltworks.

The shallow beds have separate branch paths in the north and
south groups. At the shore, take either east-facing path to its
own shelter and return by the same path. A dry-side overlook
also remains available without stepping out over the sea.

## Reference views

| Source | What it supports |
| --- | --- |
| [Official API north-up chart, 31.2 revision (October 2024)](https://github.com/pubg/api-assets/blob/32b13b51128b8d8909ae5e77f3b833e01230b24d/Assets/Maps/Sanhok_Main_No_Text_High_Res.png) and [PC 33.1 overview (December 2024)](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg) | The strip between the inland road and the sea has two unequal gray groups, a diagonal division, larger landward roofs and two separate shore projections. The chart is not an elevation profile, exact pan plan or indication of current water depths. |
| [PUBG.PLUS Sanhok viewer, checked December 2026](https://pubg.plus/en/map) | The working groups, west hall and eastern projections align with the publisher's chart. The web viewer corroborates the outlines, not an independent survey or the date of a game build. |
| [Publisher's May 2018 PC test still](https://steamcdn-a.akamaihd.net/steamcommunity/public/images/clans/27971017/5c4331d0fa38a8457ba2263fd16c12a1e44310c6.jpg), [Inven's September 2018 aerial](https://static.inven.co.kr/column/2018/09/11/news/i15596861897.jpg) and [June 2018 PC footage, 00:30 and 01:10–01:40](https://youtu.be/mvdxBVMgbZM?t=30) | Pale salt mounds, gray-brown wet-looking beds, thin posts and planks, earthen breaks and larger timber roofs make up the older shore view. These references don't establish which beds remain wet in the current game. |
| [PC footage, May 2026, 13:40–14:00](https://youtu.be/hLupZfhvp0k?t=820) | The HUD identifies Lakawi. A narrow boarded path goes from the rocky/sandy edge to an open-sided shelter above the sea; the reverse shot shows the shore. It does not establish which shelter is shown or the depth inside the saltworks. |

The sources guide composition; the scene uses original models.
No source tiles, textures, video frames or geometry are included.

## Matched-view checks

- **North-up:** Same crop and zoom. Look for the longer paired
  north bands, the southwest lobe, their diagonal division, and
  separate projections into the existing sea.
- **Landward angle:** From the west or southwest, compare the
  long hall, smaller roof near the divider, the staggered roofs
  upslope and the extent of the yard. Avoid a bank of empty grass
  between the buildings and their pans.
- **Pan at eye height:** Look for narrow raised boards, occasional
  low rails, irregular pale mounds and differences between the
  damp-looking beds and dry edges. Reflectivity alone is not a
  substitute for the outline or walking geometry.
- **Facing the sea and back:** Check the two paths separately at
  eye height. Each should have dry access, its own open shelter
  and a clear return, without a cross-link. Compare on desktop
  and touch. The [pan regressions](../packages/game/test/exterior-lakawi-pans.test.ts)
  and [walking tests](../packages/game/test/exterior-lakawi-walk.test.ts)
  complement the production-view comparison.
