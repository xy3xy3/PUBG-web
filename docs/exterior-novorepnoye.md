# Novorepnoye: the inland freight yard

In [Full-size exploration](full-size-exploration.md), choose Erangel.
Open the map and select **More on foot → Walk Novorepnoye**. You
start at the south side of the inland yard, facing the warehouse.
The regular **Novorepnoye** label still opens an aerial view.

## Three walks

**Across the warehouse, about 85 m return.** Walk straight up the
approach through the wide south doors. Follow the central aisle
to the north exit, then return. The high windows run above the
open aisle.

**Both buildings, about 149 m.** From the south yard, go west to
the low workshop. Pass through its south door, the partition and
its north door. Turn right outside and follow the grass around
the north side of the warehouse. Enter through its north doors and
walk straight back to the south yard.

**Cargo loop, about 208 m.** Start with the workshop and follow the
same route into the north doors of the warehouse. Inside, turn left
and leave by the smaller east door. Turn left outside and go east
between the two posts of the fixed frame. Continue south past the
blue-grey cargo boxes and turn west back to the start. The boxes are
closed and the frame is scenery, not an operating crane. No jumping
or flight is required for any of the three walks.

## Existing access

Both approaches branch off the existing road. The eastern approach
is about 27 m to the walking arrival, and the western one about 46 m
to the workshop forecourt. The [two buildings](../packages/game/src/exteriorNovorepnoye.ts)
use separate foundations. Floors are at 7.38 m and 7.92 m, and the
walk under the frame stays on the original terrain. The coast, road
and bridges are unchanged. These figures are measurements in this project.

The [walking tests](../packages/game/test/exterior-novorepnoye-walk.test.ts)
exercise the doorways, roof landings, cargo and overhead clearance.
To check for walkers stuck at walls, run
`node --import tsx scripts/exterior-clearance.ts Novorepnoye`.

## Reference views

The [official north-up Erangel map](https://github.com/pubg/api-assets/blob/master/Assets/Maps/Erangel_Main_Low_Res.png)
shows the harbour on the northeastern edge of the southern island.
[Inven's 20 December 2019 PC picture survey](https://m.inven.co.kr/webzine/wznews.php?idx=231835&site=battlegrounds)
shows [a long brick warehouse with high windows](https://static.inven.co.kr/column/2019/12/19/news/i13974852189.png),
[closely spaced blue-grey container rows](https://static.inven.co.kr/column/2019/12/19/news/i13960438207.png)
and [lower buildings at the foot of the slope](https://static.inven.co.kr/column/2019/12/19/news/i13975350931.png).
The [official 8.2 waterfront image](https://wstatic-prod-boc.krafton.com/PUBG_OFFICIAL/20230324/GbSTTM8H.png)
is from a separate dock addition in 2020, not the bay geometry in
this project.

[HUNTsMAN_5's PC overhead view, 28 July 2026](https://youtu.be/w512_AHXVqs)
shows the settlement below the green hillside.
[chocoTaco's view at 26:00–26:20, 18 August 2026](https://youtu.be/oVCMafqZjcQ?t=1560)
shows low walls and the corrugated cargo-yard finish at ground level.
These glimpses don't establish room plans or precise counts. The
houses, paths and static cargo shapes here are original. No new pier,
source asset or map image is included.
