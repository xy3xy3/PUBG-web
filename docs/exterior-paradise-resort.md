# Paradise Resort: terraced grounds and a west gallery

Open **Full-size exploration → Sanhok → Map** (`M` on desktop) and choose
**Walk Paradise Resort** to start on foot north of the entrance. The
ordinary Paradise Resort marker still starts an aerial visit. This is an
original site on the [4 km exploration map](full-size-exploration.md).
It does not replace the resort in the smaller match or sandbox map.

## Try the walk

1. Follow the north forecourt through the pavilion to the central square.
   Walk around the stone rim rather than cutting through the central feature.
2. Head west to the long gallery. One staircase reaches the upper walkway
   and the other brings you down. The eastern pavilion and the two southern
   guesthouses are separate buildings, not extensions of that walkway.
3. Continue between the southern guesthouses to the lower approach, or turn
   back toward the north and northwest road contacts. None of these walks
   requires a jump, flight or an aerial restart.

The centre has an original elephant-like stone figure on a raised plinth.
A muted grey-green surface suggests a shallow reflecting bed within the low
stone rim. It is **a visual surface over a solid bed**: the site uses normal
dry movement, not the map's swimming or water-depth mechanics.

## East pavilion roofs

From the west side of the courtyard, look east across the stone figure.
The tall pavilion and its two shorter wings have two bands of red tile
with a dark timber edge. To see the upturned green trim, switch to flight
above the courtyard and look down toward the east. Compare the ends of
these roofs with the simpler roof above the north entrance.

The [2018 pavilion view](https://static.inven.co.kr/column/2018/10/26/news/i15468278613.jpg)
shows overlapping red eaves with dark undersides. Here the bands and
shadow sit on the existing roof faces. Their spacing is original, not a
measurement of the roof profile.

The [official Sanhok flyover at 00:05](https://wstatic-prod.pubg.com/web/live/main_8054603/videos/video-spot1.494a7ca.mp4#t=5)
shows dark green edging that curves up at the ends. The film does not
identify the recording build or establish dimensions. Here, a pair of
narrow green strips follows each of five exposed gable ends. The courtyard
wing omits the pair where it meets the taller pavilion. The strips are upright
decoration, not new ledges: they change the silhouette at both viewing
distances without changing the roof slopes or where a walker can land.

## Why the layout changed

The first version was a 54 × 43 m rectangular courtyard foundation about
98.5 m southwest of the landmark marker, with two symmetrical side wings
and four roof caps. The revised site centres on the landmark, opens the
gardens and steps across naturally different levels. The north approach
narrows, a west gallery and a taller cross-shaped east pavilion enclose
different sides, and the two south guesthouse roofs have a real gap.
The northwest lodge remains detached. The farther southeast roof seen on
the reference stands above a steep slope in this project, so it is not
included; the hillside is not levelled to force it in.

The source hardscape spans roughly 160 × 177 m in the north-up raster,
using Sanhok's nominal 4 km width. That is an estimate of an irregular
visual envelope, not an original floor plan, survey or target for a single
platform. The recreated centre, roof silhouettes and spacing are original
geometry. The [site model](../packages/game/src/exteriorParadise.ts) is the
shared source for the renderer and walker.

### Roads and terrain

In the old approach, two active roads crossed the space shown as resort
grounds on the reference. The explorer now takes a 456.8 m northern detour
and a 141.7 m west-to-south connection, both 9 m wide, around the compound.
The junctions use the existing outer approach positions and elevations. The
new road profile is bounded to nearby dry ground; bridges, coastline, the
rest of the network and compact matches are unchanged.
The roads still follow this project's terrain, not the exact pavement path
pictured in the source map.

## Reference views and version limits

| Source | What it supports |
| --- | --- |
| [31.2 publisher map, 2024-10-28](https://github.com/pubg/api-assets/blob/32b13b51128b8d8909ae5e77f3b833e01230b24d/Assets/Maps/Sanhok_Main_No_Text_High_Res.png) and [33.1 publisher map, 2024-12-03](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg) | The wide west side, projecting east mass and paired south roofs sit around a central landmark. The northern and eastern public roads are distinct from the near-building dirt paths. These maps do not establish elevations or interior rooms. |
| [PUBG.PLUS map](https://pubg.plus/en/map), nine public tiles at zoom 5 | Tiles x=18–20, y=9–11 cover the same north-up window of the publisher image. This is a separate viewer that corroborates the framing, not an independent survey, a date for the underlying game art or permission to reuse it. |
| [Inven PC aerial, 2018-10-26](https://static.inven.co.kr/column/2018/10/26/news/i14604734948.jpg), [central court close-up](https://static.inven.co.kr/column/2018/10/26/news/i15417569778.jpg) and [dated feature](https://www.inven.co.kr/webzine/news/?news=209402) | Terraced paths and green pockets frame an elephant-like statue, stone plinth and visible grey-green water with distinct raised planting. The reflecting bed is inspired by this historical view, not a measurement of its depth or a claim about today's PC build. |
| [2018 east pavilion](https://static.inven.co.kr/column/2018/10/26/news/i15468278613.jpg) and [stone terrace](https://static.inven.co.kr/column/2018/10/26/news/i15419671266.jpg) | The deep eaves, steep layered reddish roofs and stone upper terrace differ from the simpler western buildings. These are visual references, not verified entrances or stairs. |
| [Kimblue PC at 00:25](https://youtu.be/s5vlReUUyT0?t=25), [01:05](https://youtu.be/s5vlReUUyT0?t=65) and [02:00](https://youtu.be/s5vlReUUyT0?t=120), published 2026-04-29 | Warm patterned paving, dark timber columns and a raised **indoor** landing contrast with pale paving and sloping grass outside. The clips do not establish a direct upper link to the outdoor courtyard or the modern pool state. |

The [17.1 restoration](https://pubg.com/en/news/1715), [18.1 separate mode
variant](https://pubg.com/en/news/1742) and [33.1 island
update](https://pubg.com/en/news/7988) are different contexts. Do not
combine them as one precise plan. No map tiles, screenshots, textures,
meshes or video frames from the references are packaged in the project.

## Traversal and rendering checks

These figures come from simulated explorer movement on the combined
geometry and road model, not from the reference game or a browser FPS test.

| Route | Measured length | Simulated result |
| --- | ---: | --- |
| Short north road contact to the chart entry | 36.2 m | 28/28, both directions |
| Northwest road contact to the chart entry | 72.7 m | 28/28, both directions |
| Retained southern road tie to the lower plaza | 102.6 m | 28/28, both directions |
| Dry loop outside the courtyard rim | 92.6 m | 28/28, both directions |
| Chart entry through the north pavilion and both west gallery stairs | 195.2 m one way | 28/28, both directions |
| Both local road sections, including near-edge tracks | 456.8 m and 141.7 m | 168/168, 495,970 simulated movement steps |

The movement checks used ordinary walking and running at 15–120 Hz. The
separate approach sweep made 3,696 approaches to walls, floors, stairs and
court fixtures. All 3,101 contacts allowed retreat. Closed foundations reach
the natural grade so a walker cannot enter an underfloor pocket; open
colonnades retain their intended headroom.

Rendered and interactive browser checks are separate: compare the wide
north-up view, the north opening, the central sculpture, the east
pavilion, the west gallery, and the two separate south roofs. Verify
the walk on desktop and narrow touch layouts using the normal controls.

The entire district is still one distance-culled indexed draw batch. Worn
stone and turf breaks share the existing garden material and a site-local
640 × 640 two-channel atlas (800 KiB); there is no added global pass or
reflection simulation. The ten two-sided strips add 200 triangles at
each distance, bringing the totals to 18,682 near and 14,686 far.
These are model counts, not a measurement of the frame rate on a phone.
