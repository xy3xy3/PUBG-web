# Pai Nan: narrowing the river village

Pai Nan is part of the [4 km Sanhok exploration map](full-size-exploration.md).
Open the map and select **Walk the Pai Nan riverbank** to start on
foot. The regular **Pai Nan** label opens an aerial view. The
ordinary compact match uses a different map and is not changed
by this project.

## The earlier walk and the v2 targets

The earlier exploration map had one 147 m pedestrian deck and
about 104.3 m of water along its centerline. At the explorer's
fast pace of 7.5 m/s the deck alone takes 19.6 seconds. It had
three roofed buildings per bank across the broader site. Within
the reference village's smaller map area, only three of those
building centers fell inside, all on the southwest side.

V2 **targets** two nearby footbridges and occupied streets on
both banks. The water beside each deck should be about 20–27 m
wide, with a deck roughly 27–35 m long and about 70–80 m between
the two bridges. A deck in this range would take about four to
five seconds at the same fast pace. Houses should sit close to
the river, with a second strip behind them: about 10–12 original
roofed forms to the northeast and 12–14 to the southwest, including
larger sheds and smaller timber or plaster houses. The banks
should look related, not mirrored. These are design targets, not
results from a finished build or physical measurements of PUBG.

The water should widen again outside the village. The upstream
and downstream highway bridges stay distinct from the two short
village crossings. The original island scale, shore outside
the village and compact-mode map are not targets for this change.

The implemented exploration geometry has two 33 m decks, 74 m
apart, with approximately 21.8 m of open water under each. At
4.5 m/s, the deck alone takes about 7.3 seconds to walk. It has
23 original roofs, including 16 enterable buildings; two have
a walkable upper floor. The southeast mouth widens earlier
than the northwest mouth. These are project measurements.

## What we used as reference

| Source | What it supports |
| --- | --- |
| [PC 17.1 notes, April 2022](https://pubg.com/en/news/1715) and [PC 33.1 map, December 2024](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg) | 17.1 says the classic Pai Nan and river returned. The later overview shows two built-up banks along a northwest–southeast reach, two local footbridges and separate highway crossings. |
| [Official 8192 px API chart, October 2024 revision](https://github.com/pubg/api-assets/blob/32b13b51128b8d8909ae5e77f3b833e01230b24d/Assets/Maps/Sanhok_Main_No_Text_High_Res.png) | Scaling the full image to 4 km gives about 20–23 m of exposed water color through typical visible cuts in the built-up reach, and roughly 73 m between bridge centers. Twenty-plus main roof outlines are visible. Those are approximate measurements of a raster image, not surveyed beds, interior plans or an exact building count. |
| [PUBG.PLUS Sanhok viewer](https://pubg.plus/zh-CN/map), checked 15 December 2026 | Registered north-up zoom-5 tiles matched both bridge positions and the roof bands on the official chart. The viewer corroborates image alignment, not an independent survey, game version or river depth. |
| [Inven's September 2018 aerial view](https://static.inven.co.kr/column/2018/09/21/news/i14419910947.jpg) and [PC footage, July 2018, 01:00](https://media.gamereactor.eu/default/PlayerUnknownsBattlegrounds_388193.mp4#t=60) | Historically the houses form close lines above earth yards; the river opens out beyond the town. [The view from a timber window](https://static.inven.co.kr/column/2018/09/21/news/i14132402840.jpg) shows a low arch and a near opposite bank. |
| [PC footage, June 2023, 00:00–00:04](https://youtu.be/_jvZZeWKfoE?t=0) and [May 2026, 06:40](https://youtu.be/hLupZfhvp0k?t=400) | Both HUDs identify Pai Nan. The former shows a low rail and opposite roofs through an upper window; the latter shows short gray steps beside water and long houses close to the bank. Neither clip gives a measured crossing time or complete present-day floor plan. |

The references inform spacing, silhouettes and materials. No source
tiles, textures, video frames or geometry ship with the game.

## Western roof group refinement

The newer [VASEN approach at 00:25–00:30](https://www.bilibili.com/video/BV1ivRvYMEnw/?t=25)
and the [2026 PC approach at 01:50](https://youtu.be/hLupZfhvp0k?t=110) separate the
denser masses behind the riverfront from the narrower roofs at the bank.
The two bridge centres register these views back to the official chart.
Using bridge spacing as the local ruler gives a water-width ratio of roughly
0.28–0.31 in sampled source cuts, compared with 0.29 in the project.
The western rear roof group, not another river narrowing, is the focus.

The aligned chart shows the western rear roof strip reads as a much more
continuous group than the corresponding patch on the opposite bank.
A new shared shallow cover relates two existing western volumes without
creating a fake room below it. The route below remains dry and open on foot;
the older open house retains both doors, and the adjacent existing model has
not gained an unverified interior. The bridge decks, banks and road grades
are unchanged. This is an exterior layout refinement, not a survey of the
original village or its interior.

## Acceptance before calling the update complete

- Capture the same north-up and downstream-oblique views at the
  same framing before and after. Both short crossings and the
  two close roof rows should be legible at the same zoom.
- Compare eye-level views facing both ways at each bridge and
  one view near an upper opening, using the same field of view.
  The far end should visibly lead into a near bank street, not
  an expanse of open grass. Check that roofs remain legible at
  near and far detail levels on desktop and mobile.
- Measure water between the banks separately from deck length and
  approach length. Walk and run both bridges in both directions
  without a jump or teleport. Record simulated play time rather
  than software-rendered browser time. The second bank and its
  paths must be reachable after stepping off the deck.
- Check old road crossings, the continuous local water channel
  and the unchanged compact map. Use the
  [bridge](../packages/game/test/exterior-pai-nan-bridge.test.ts)
  and [village](../packages/game/test/exterior-pai-nan.test.ts)
  regressions together with actual in-browser walking.
