# South island: airfield walk

In [local exploration](full-size-exploration.md), open the Erangel map and
choose **More on foot → Walk the Sosnovka Airfield**. The entrance is on
the grass southeast of the buildings. The aerial marker has not moved.

## From the apron to the roof

1. Walk north onto the concrete apron, then turn west up the broad ramp
   into the high bay. Daylight comes through real openings high in the
   walls. The west door leads outside. For the roof walk, leave through
   the south door instead.
2. Turn east towards the detached service building. Its outside stairs
   run along the west wall. Approach from the north and walk south up
   the stairs. At the landing turn east onto the flat, railed roof.
3. Come back down the same way. Enter the service room from the apron
   and walk out through the south or east door. The long grass strip
   lies east of the yard.

The route from the entrance through the high bay to the service roof
is about 115 m along the [survey waypoints](../packages/game/src/exteriorAirfield.ts).
It works in either direction without jumping or flying. Only the service
roof has stairs. Both roofs support landings from flight.

## The existing slope

A 170 × 24 m north–south strip was already level at 6.29 m above sea
level. A 0.25 m survey returned that height at all 66,057 samples.
The strip crosses two terrain pages; the nearest-detail triangles give
the same height on both. It remains open ground, not a new runway.

The yard uses the higher ground to the west. Its 24 × 23 m apron stands
at 6.53 m, the 33 × 17 m shed floor at 7.40 m and the 15 × 9 m service
room floor at 6.58 m. The service roof is at 9.86 m. The terrain and
the existing road are unchanged. The [walking tests](../packages/game/test/exterior-airfield-walk.test.ts)
start on the old road, cross the apron, try each exit, climb the outside
stairs, and test three lanes along the open strip. To check the building
edges separately, run `node --import tsx scripts/exterior-clearance.ts Airfield`.

## What the footage shows

The [Erangel overview](https://www.pubg.com/en/game-info/maps/erangel)
places Sosnovka Military Base on the southern island. In the
[official flyover, 00:00–00:08](https://wstatic-prod.pubg.com/web/live/main_8054603/videos/video-spot4.4f00b56.mp4)
low industrial buildings sit among patches of grass and exposed ground,
with wooded slopes beyond them.

- [Toko Gaming, June 2026, 01:20–01:25](https://www.youtube.com/watch?v=-20JSBglXrI&t=80s):
  the tree line and low buildings seen from above.
  [01:30–01:40](https://www.youtube.com/watch?v=-20JSBglXrI&t=90s) shows a
  weathered flat roof with a thin railing and a metal vent.
  [03:15–03:25](https://www.youtube.com/watch?v=-20JSBglXrI&t=195s) shows
  outdoor stairs and a small interior with two-tone walls.
- [Mithrain, May 2026, 03:00–03:10](https://www.youtube.com/watch?v=Yoplg72yf4E&t=180s):
  pale hardstanding meets rough grass. At
  [03:30](https://www.youtube.com/watch?v=Yoplg72yf4E&t=210s) the interior
  of a tall storage hall has exposed roof trusses.

The two PC references use public previews sampled every five and ten
seconds, respectively. They establish the contrast between open ground,
low rooms and a tall hall. They do not establish an aircraft hangar,
a marked runway, or a continuous route through the buildings.

## Service roof

At the top of the outside stairs, turn east and look down across the
railed roof. The [June 2026 PC previews at 01:30–01:40](https://www.youtube.com/watch?v=-20JSBglXrI&t=90s)
show a weathered roof with a vent. They do not establish where a vent
would fit on this building, so the walk remains clear.

The five-by-four panel pattern and dark runoff along the edges are
original design choices. They reuse the stone and grit textures on the
top of the slab. The stair landing, ceiling and concrete apron keep their
previous finishes. There are no new surfaces or changes to footing.

## Airfield materials

- [Whitewing681, former Tarama airport (2011), 00:09–00:17](https://www.youtube.com/watch?v=O7g64f6gkvE&t=9s)
  shows pale plaster, narrow windows and weathered red-brown eaves. At
  [00:39–00:44](https://www.youtube.com/watch?v=O7g64f6gkvE&t=39s) the painted
  marks have faded into dark asphalt, with grass just beyond the edge.
- [Sumsooth, former Phnom Penh airport (2026), 05:30–05:45](https://www.youtube.com/watch?v=S1tgTIPveCM&t=330s)
  shows an open apron with warm concrete, long pavement joints and patches of worn paint.
- In [KKB's archive footage of a former hangar in Kagoshima, 02:45–02:50](https://www.youtube.com/watch?v=RviO7DZUtz8&t=165s),
  the bright rectangular roof lights contrast with the dark space between steel trusses.

These are material studies from public timeline previews at one-second
intervals for Tarama and five-second intervals for the other two. The
buildings and walking routes are original. No source imagery or models are
bundled with the game.
