# School: the west campus and the east apartments

In [full-size local exploration](full-size-exploration.md), open the Erangel
map with **M** (or touch **Map**) and choose **More on foot**. **Walk the
School** starts in the north forecourt. **Walk the School apartments** starts
among the separate buildings east of the campus. The main School marker
stays where it was; selecting it still starts in the air and now faces the
west campus.

## What you can explore

- **West campus.** Three adjoining masonry volumes break up the
  roofline around a set-back main block. The north court leads into the main
  teaching building and its upper gallery. The two lower side wings sit on
  their own foundation levels.
- **Southwest annex.** The low, separate building is across the open yard,
  not attached by the previous east-side ramp. Inside, high windows light
  the tiled rim of a drained basin. The deck and basin are solid walking
  surfaces, joined by two short sets of steps. The basin is recessed about
  1.49 m below the deck without excavating the terrain, and has no water
  or swimming behavior.
- **East apartments.** Six different building volumes form a separate
  group. Walk the lanes between them from the east arrival or approach
  from the existing road. The roofs vary in height, size and spacing;
  the ground between them follows the same slope as before.

## How it fits the map

The [authored geometry](../packages/game/src/exteriorSchool.ts) brings the
combined campus roofline to roughly 79 × 44 m in the project; the southwest
annex is about 23 × 31 m. The two groups, north forecourt, roof setbacks and
annex are placed by comparing the north-up outline and the views below, not
by copying building plans or assets.

In the map comparison, one of the northern apartment roof marks overlapped
the project's existing road. We shifted that building about 27 m relative
to our approximate image projection instead of rebuilding the road. The
active roads, underlying terrain, the rest of the full-size map and the
normal battle royale layout are unchanged. Walk-in connections use the
existing grade. The [walking tests](../packages/game/test/exterior-school-walk.test.ts)
check the two walking arrivals, the campus and apartment approaches, the
annex deck and basin, and separation from the same coordinates on Sanhok.

## Visual references

- The [official 31.2 north-up map asset (October 2024)](https://github.com/pubg/api-assets/blob/32b13b51128b8d8909ae5e77f3b833e01230b24d/Assets/Maps/Erangel_Main_No_Text_High_Res.png)
  provides the reference outlines. The [official 26.1 overview (October 2023)](https://wstatic-prod-boc.krafton.com/common/news/20231004/r8SqIlOd.jpg)
  verifies the label and the separation between the western campus and eastern
  roofs. We scaled the 8,192 px raster to the project's nominal 8 km map to
  compare approximate placement, not to measure PUBG floor plans. The public
  [PUBG.PLUS viewer](https://pubg.plus/en/map) corroborates the broad shapes
  after registration, but its School crop was offset about 17 px east and
  13 px south relative to the official raster at the nominal same scale.
  We did not derive dimensions from that viewer.
- The [2017 Inven PC photographs](https://www.inven.co.kr/webzine/news/?news=188474&site=battlegrounds)
  show the [detached annex off the paved yard](https://static.inven.co.kr/column/2017/11/02/news/i15125695855.jpg)
  and [a pale-tiled empty basin with high light](https://static.inven.co.kr/column/2017/11/02/news/i15163377076.jpg).
  That is historical material, not a claim about the current whole interior.
- [VASEN, April 2025, 00:40](https://youtu.be/hp5alHmR2_0?t=40)
  shows the east apartments separately; [01:10](https://youtu.be/hp5alHmR2_0?t=70)
  shows the broad teaching roof and low detached annex; [02:10](https://youtu.be/hp5alHmR2_0?t=130)
  shows a dry tiled basin. [Ghost Visitant, August 2026, 01:30](https://youtu.be/2PKLRPW5CQo?t=90)
  and [02:00](https://youtu.be/2PKLRPW5CQo?t=120) independently show the dry
  basin and high window light. [EpicGameQuest, September 2026, 00:20–00:35](https://youtu.be/4-_YytiETBc?t=20)
  shows the two district groups and stepped main roof from above. These dated
  PC samples guide the silhouette and materials; they do not establish an exact
  current floor plan or a complete route.

The landscape changes are limited to original scenic structures and local
surface finishes. No reference images, map tiles or extracted meshes are
included.

## Teaching-block rooftop outline

The [2025 PC view at 01:08](https://youtu.be/hp5alHmR2_0?t=68) and its
[high-resolution thumbnail](https://i.ytimg.com/vi/hp5alHmR2_0/maxresdefault.jpg)
show two separate pale volumes rising slightly above the broad school
roof. Both the [2025 courtyard view at 00:18](https://youtu.be/hp5alHmR2_0?t=18)
and this [2017 PC rooftop photograph](https://static.inven.co.kr/column/2017/11/02/news/i15143520540.jpg)
show thin, dark railing along the roof edge. The [UGC model 10036](https://github.com/dokerrrrr/pugcthreejs/blob/feb73a573a252ffefa1b386964ec3141d5f21356/catalog/placement_profile.json#L151)
confirms the main-school building family, not the provenance or precise
measurements of either rooftop feature.

The web roof keeps its existing tiers and gains two authored capped blocks
and a low, barred section on the courtyard-facing edge. The blocks are not
rooms or new roof stairs. Dimensions and orientation are project choices.
No source assets, campus routes or nearby buildings were changed.

## North entrance canopy

The [UGC catalog entry 10036](https://github.com/dokerrrrr/pugcthreejs/blob/feb73a573a252ffefa1b386964ec3141d5f21356/catalog/placement_profile.json#L151)
identifies `BP_Baltic_Unique_MainSchool_ModHouse`. Its [preview](https://github.com/PlzDntKilMeh/pugc-editor/blob/3bd69a10c3ad9ebe8f9aa44964a36784b7bce29b/dump/TslGame/Content/Assets/Mod/Thumbnail/T_BP_Baltic_Unique_MainSchool_ModHouse.webp)
shows two flat projections above entrances. The [2025 PC aerial view](https://youtu.be/hp5alHmR2_0?t=70)
helps distinguish the teaching block from the pool but does not establish
which doorway corresponds to either projection. We chose one cantilever
over the existing north approach. Its 2.6 m projection and 2.88 m clearance
above the threshold are design choices, not measurements of the PC map.
The same slab casts shade, supports a landing and leaves the ramp open below.

## West wing gym

An [archived 2017 PC screenshot of the School gym](https://static.inven.co.kr/column/2017/11/02/news/i15153934908.jpg) shows a marked timber court and a stepped spectator edge. The exploration map interprets these as an authored small court and three shallow, walkable rows of one stepped bank inside the existing west wing. This is a layout choice for the web map, not a claim about the original gym's exact orientation, measurements, or the current PC version. The north and south doors, roof, and all exterior approaches retain their previous positions and levels. The dry pool is a separate building and is unchanged.

## Upper pool gallery

The public [PUGC placement catalog](https://github.com/dokerrrrr/pugcthreejs/blob/feb73a573a252ffefa1b386964ec3141d5f21356/catalog/placement_profile.json#L151-L152) identifies school 10036 and detached pool 10037 as two separate models. The [relevant pool thumbnail](https://github.com/PlzDntKilMeh/pugc-editor/blob/3bd69a10c3ad9ebe8f9aa44964a36784b7bce29b/dump/TslGame/Content/Assets/Mod/Thumbnail/T_BP_Baltic_Unique_SwimmingPool_ModHouse.webp) is a light green box with a high window band wrapping the visible corner; it informed the exterior paint and corroborates the detached volume. The thumbnail proves neither a position on Erangel nor interior geometry. No upstream mesh or texture is imported.

The elevated walkway is instead based on what is visible in [PC footage at 2:08–2:14](https://youtu.be/hp5alHmR2_0?t=128) and [the historical pool interior](https://static.inven.co.kr/column/2017/11/02/news/i15163377076.jpg). The web scene adds one inset gallery with rails and its own stair. The footage does not establish an exact connection, orientation, or dimensions, so those are authored. The existing building envelope, dry pool, both descent flights, and lower routes remain intact.

Select **Walk the School pool** in **More on foot** to start outside the north door. Enter, turn toward the windows on your left, and take the separate rising flight. The nearby routes down to the empty pool are unchanged.
