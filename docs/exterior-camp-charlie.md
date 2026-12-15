# Camp Charlie: two levels on the hillside

In [Full-size exploration](full-size-exploration.md), choose Sanhok.
Open the map and select **More on foot → Walk Camp Charlie**. You
arrive on the north approach, facing the taller workroom. The regular
**Camp Charlie** label opens an aerial view.

## Two walks

**Across the two buildings, about 182 m return.** Walk straight into
the taller workroom. Turn left through the east passage and go out
under the balcony. Turn left again and cross the red-earth courtyard
to the low store's west door. Walk through to the east door, then
return the same way.

**Balcony and yard loop, about 195 m.** In the taller workroom,
follow the east passage almost to the court door. Turn left, then
left again to climb the stair which runs back towards the west side.
At the top, go left around the stair opening, then left to the
balcony over the entrance. Return downstairs by the same route and
finish the walk through the store. Instead of turning back through
the store, follow the grass along its north side and go west to the
starting point. Neither route needs jumping or flight. The stairs
end on the second floor, not on the roof.

## Dry access and foundations

The [two buildings](../packages/game/src/exteriorCampCharlie.ts)
sit on separate foundations northwest of the aerial marker. The
workroom's ground floor is at 14.19 m, its balcony at 17.36 m, and
the lower store's floor at 11.03 m. The two ground floors differ
in elevation by 3.16 m. The structures follow the terrain
instead of flattening the ridge or changing the stream.

From the existing west road it is about 41 m to the walking arrival.
The northern approach is about 76 m from the road to the north side
of the yard. The [walking tests](../packages/game/test/exterior-camp-charlie-walk.test.ts)
check both old-road approaches, five exterior doors, the balcony,
its headroom and the two flat roofs. The distances and heights are
from this project, not the source map. To check for walkers stuck
against the walls, run `node --import tsx scripts/exterior-clearance.ts CampCharlie`.

## Reference views

The [33.1 island map](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg)
places Camp Charlie near a river mouth on the east edge of Sanhok's
southwestern island. Ban Tai is farther south, and the road connects
around the west side. It shows relative positions, not elevations or
building plans.

[Inven's 2 October 2018 PC pictures](https://www.inven.co.kr/webzine/news/?news=208016)
show an [irregular red-earth yard](https://static.inven.co.kr/column/2018/10/02/news/i15748711681.jpg)
and [low pale concrete buildings with taller blocks mixed in](https://static.inven.co.kr/column/2018/10/02/news/i15747593100.jpg).
A [wider view](https://static.inven.co.kr/column/2018/10/02/news/i15413235287.jpg)
also shows the contrast between the pale roofs, low walls and bare
earth. These are historical in-game screenshots, without a player HUD.

The [42.2 notes](https://pubg.com/en-asia/news/10459) list this named
location for Arcade Solo Deathmatch. That is not evidence for the
latest regular match layout. The two shells, interior openings and
walks in this local exploration are original; no reference footage,
map images or source assets are distributed with them.
