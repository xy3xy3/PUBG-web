# Khao: the coastal lane and raised house

In [Full-size exploration](full-size-exploration.md), choose Sanhok.
Open the map and select **More on foot → Walk Khao**. You start
in the lower part of the village, facing the warehouse uphill.
The regular **Khao** label still opens an aerial view.

## Three walks

**Up through the warehouse, about 133 m return.** Follow the lane
straight uphill and through the south door. Keep to the centre of
the room and leave through the north door. Walk back by the same
route. An east door also leads to the grass beside the warehouse.

**The veranda loop, about 144 m.** From the arrival, go west to
the raised house and climb the north stair. Turn right inside to
walk out to the seaward veranda. Come back into the room, leave
through the south door and descend. Turn west around the house,
then follow the lower path east between the posts to return.
The raised room and the ground below it are separate walking levels.

**Down to the shore, about 218 m return.** Follow the lower path
under the house without climbing either stair. Leave the village
by the grassy bend on its west side. Keep west down the original
slope and turn north where it meets the low shore. Stop on dry
ground near the water and retrace the route. No swimming, flight or
jumping is required for any of these walks.

## The old road and the hillside

The [two buildings](../packages/game/src/exteriorKhao.ts) use the
existing ground rather than a raised platform across the village.
The warehouse floor is at 10.83 m and the house floor at 11.17 m.
The straight ground-level passage under the house has 2.47 m of
clearance or more. The far shore stop is about 0.92 m above the
water level. These are measurements of this project's terrain.

From the existing roads, the southern and eastern walking approaches
to the arrival point are about 57 m and 78 m. The [walking tests](../packages/game/test/exterior-khao-walk.test.ts)
exercise the old approaches, the doors, the veranda, the passage
under the raised room and roof landings. No docks, new roads or changes
to the coast are needed. To check for walkers stuck against walls,
run `node --import tsx scripts/exterior-clearance.ts Khao`.

## Reference views

The [33.1 north-up map](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg)
places Khao on Sanhok's north coast, north of Tat Mok and west of
Mongnai. It shows the bay and roads, not building interiors or terrain heights.

[Inven's 31 August 2018 original PC picture survey](https://www.inven.co.kr/webzine/news/?news=206349&site=battlegrounds)
shows [weathered pitched roofs and red paths beside the sea](https://static.inven.co.kr/column/2018/08/31/news/i15068799035.jpg),
[a raised timber house with an outside stair and porch](https://static.inven.co.kr/column/2018/08/31/news/i15017425649.jpg)
and [a wider shed inland of the houses](https://static.inven.co.kr/column/2018/08/31/news/i15250995090.jpg).
These images are historical, not a floor plan.

[Breon's 3 March 2020 PC footage at 00:30–00:40](https://youtu.be/i8jEtQNMX_Y?t=30)
shows the edge of the settlement beside the bay and a road bending
inland. The gameplay footage does not establish the door positions
or which platforms are walkable. [The later 2020 remake pictures](https://www.inven.co.kr/webzine/news/?news=252025&site=battlegrounds)
show a new road cutting through the settlement. The official
[17.1 notes](https://pubg.com/en/news/1715?category=patch_notes) explicitly
list Khao among the places returned to the original Sanhok design.
Don't combine those layouts as if they were one version.

The buildings and walks in this project are original. No source map,
model, texture or footage is bundled with them.
