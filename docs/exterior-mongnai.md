# Mongnai: the palm-farm walk

In [Full-size exploration](full-size-exploration.md), choose Sanhok.
Open the map and select **More on foot → Walk Mongnai**. You start
south of the plank house, facing its covered entrance. The regular
**Mongnai** map label still opens an aerial view.

## Three walks

**The plank house, about 60 m return.** Follow the short southern path under the shallow
awning. Walk straight through the two doors and return by the same
path. The outer window openings sit above the sloped ground.

**Both houses, about 196 m.** Turn left after the north door of the
plank house, then right to follow the eastern edge of the palms north.
Turn east
toward the lime house, then use its north door, central partition and
south door. The short lane from the south door returns west to the
court and then south to the arrival. Both houses have separate
foundations; the walk uses the existing slope between them.

**Fence openings, about 208 m.** Go west around the south of the plank
house, then enter the grove by the south break. Follow the spaces
between the rows to the west opening and back, then repeat at the
north opening. Return through the plank house. The wooden panels
step with the grade, and the palms have solid trunks. No working
farm equipment or runway has been added.

## Existing access

Two walks leave the existing road at different points and meet on the
clearing east of the farm. From the road to the arrival, they are about
131 m and 139 m. The road, original map elevation and water are
unchanged. The grove and buildings stand on dry ground. Some reference
views show shallow pools, but this site does not add any. Geometry
and path data are in [exteriorMongnai.ts](../packages/game/src/exteriorMongnai.ts).

The [walking tests](../packages/game/test/exterior-mongnai-walk.test.ts)
check the paths, entrances and frame-rate independence. For the
approach sweep around the houses, fence and trunks, run
`node --import tsx scripts/exterior-clearance.ts Mongnai`.

## Reference views

[The 29 June 2018 Inven PC picture survey](https://www.inven.co.kr/webzine/news/?news=202369&site=battlegrounds)
shows [rows of palms near the curving southern road](https://static.inven.co.kr/column/2018/06/29/news/i14392778627.jpg)
and [low grassy divisions around shallow plots](https://static.inven.co.kr/column/2018/06/29/news/i15908600877.jpg).
In [Slammer661's PC video from 4 June 2019, 03:20–03:50](https://youtu.be/fAIW7PGXshI?t=200),
grass and short earth ridges separate the tree bases.

The [PC Update 17.1 notes](https://pubg.com/en/news/1715) document
the return of Mongnai after it was replaced by Airfield.
In [a 23 October 2023 gameplay recording, 17:50](https://youtu.be/FZqgdPCgH1A?t=1070),
the visible place name is Mongnai and the lower house has planks,
a grey pitched roof and a low masonry base. The [19:00–19:20 view](https://youtu.be/FZqgdPCgH1A?t=1140)
shows small buildings and palms at different heights. The recording
has mixed platform tags and is not evidence for present PC room
plans. [The 33.1 Sanhok patch notes](https://pubg.com/en/news/7988)
and [its north-up map](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg)
locate the northeastern headland and record the later fence standardization.

The comparison is limited to landscape and building forms. The
houses, fence, grove and paths in this project are designed for its
own terrain. No source geometry, map images or game assets are
included.
