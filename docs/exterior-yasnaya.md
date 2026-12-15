# Yasnaya Polyana: the apartment court

In [Full-size exploration](full-size-exploration.md), choose Erangel.
Open the map and select **More on foot → Walk Yasnaya Polyana**. This
is a local walking visit. The regular **Yasnaya Polyana** label still
opens an aerial view.

## Two walks

**Through both buildings, about 200 m return.** Walk straight in
through the apartment's north door. Turn left through the east
passage and leave by the court door. From the court, keep the
planters to either side and follow the path to the covered porch.
Cross the small house from north to south. Return the same way.

**Balcony and gardens, about 256 m.** Follow the same walk into
the apartments. At the east passage, turn left at the foot of the
stairs and go up. Turn right at the top, right again along the
upstairs passage, then left out to the balcony above the court
door. The stairs end on the second floor, not on the roof. Walk
back downstairs and through the small house. Go west around it,
then head north past the outside of the planter to the apartment's
south door. Continue straight through to the north door and the
starting point. Both walks use ordinary movement, without jumping
or flying.

## Ground and access

The [site](../packages/game/src/exteriorYasnaya.ts) is on a dry bench
south of the aerial marker. A 25 cm grid across the site gives
ground heights of 10.63–13.29 m. The apartment's lower floor is at
12.79 m, its balcony at 16.10 m and the small house's floor at
13.14 m. The closest point on this grid is 24.25 m from the edge of
the existing road. These are project measurements, not measurements
of another game.

The original road approaches to the walking arrival are about
67 m from the north, 121 m from the east and 144 m from the west.
The [walking tests](../packages/game/test/exterior-yasnaya-walk.test.ts)
cover the old approaches, five entrances and both roof shapes.
The new construction doesn't replace or block the original roads.
For a check on walkers stuck at walls, run
`node --import tsx scripts/exterior-clearance.ts Yasnaya`.

## Reference views

The [2019 PUBG Vietnam Erangel tour at 01:20–01:27](https://youtu.be/9pBqKovwvzk?t=80)
shows a town meeting open fields, with roads and low houses near the
edge. It's an official in-engine tour without an on-screen map label,
not a continuous walk through the town.

[Inven's 6 September 2019 picture survey](https://www.inven.co.kr/webzine/news/?news=226677&site=battlegrounds)
shows two distinct building scales. One [aerial view](https://static.inven.co.kr/column/2019/09/06/news/i14464401615.jpg)
shows multi-storey, flat-topped apartment blocks with repeated window bays
and open ground between them. Another [aerial view](https://static.inven.co.kr/column/2019/09/06/news/i14415735171.jpg)
shows detached houses beside narrower yards and fences. The
[2017 PC picture survey](https://www.inven.co.kr/webzine/news/?news=189023&site=battlegrounds)
is a record of the earlier town, before Erangel's visual update.

These views establish building scale, massing and the change from
town to field. They don't establish the current map's floor plans,
materials or a continuous path from one house to another. The
buildings and walking routes here are original and the project
doesn't redistribute footage, map images or source geometry.
