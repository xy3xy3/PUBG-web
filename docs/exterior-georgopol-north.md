# Georgopol: a street above the north bank

Choose **More on foot → Walk Georgopol North Bank** in the Erangel
[local exploration map](full-size-exploration.md). You arrive at the
west end of the street, facing east. The aerial marker is still over
the channel. The [freight yard](exterior-georgopol.md) has a separate
walking entrance on the south bank.

## The original four-home circuit

1. Walk east. The three homes on your left are a brick house with a
   porch, a flat-roofed apartment building and a smaller grey house.
   You can walk straight through each one, step out into the back yard
   and retrace your steps.
2. In the apartments, walk to the back of the main room and turn right.
   The stairs climb towards the street. At the top turn right, then
   left, to reach the south-facing balcony. The stairs stop on the
   second floor, not on the roof.
3. Pass the grey house, turn right at the east end of the street, and
   head west to the ochre garden house. Walk through to the grass
   slope above the river. Come back through the same house and turn
   west at the street to reach your starting point.

Visiting the rear steps, balcony and river slope brings this circuit to
roughly 400 m. No jump or flight is required. In flight, you can land on
the three pitched roofs or the flat roof of the apartment building.

## The rear row

One original flat-roof apartment building sits behind the existing
street, with a grassy courtyard left open between the rows. The four
front-row homes stay in place: moving them would also move their steps,
rear exits and established walking circuit. This is an extra stop on the
exploration map, not a new road or a change to the ordinary match.

To check the connection, walk behind the front row on one side, cross
the grass at the back and return to the street on the other side. The
route uses both side passages and keeps the old rear doors clear. On
the project grid relative to the Georgopol marker, the side passages
are near x=61 and x=85 and cross by the courtyard near z=−191. The
new building occupies x=64–80 and z=−211 to −197. These are project
coordinates, not measurements from PUBG.

## Across the river

From the starting point go west to the existing western bridge. Cross
the 188 m deck, turn east along the south bank and approach the freight
hall from behind. The [tested path](../packages/game/test/exterior-georgopol-north-walk.test.ts)
is 624 m to the foot of the rear approach and about 633 m to the
warehouse floor. These are walking distances, not the width of the
channel. Both directions use the original deck and dry approaches.

## Site and ground checks

The [north-bank geometry](../packages/game/src/exteriorGeorgopolNorth.ts)
leaves the original terrain, road network and south-bank buildings
unchanged. The initial 73 m street survey began 40 m east of the marker.
The finished street starts 2 m farther west at the arrival and is
75 × 6.5 m. At 0.25 m spacing the full rectangle has 8,127 samples,
ranging from 10.01 m to 12.23 m above sea level. The maximum local grade
in that sample is 8.21%. Short steps meet the four different floor levels
rather than cutting a flat terrace across the bank.

The western porch, apartments, eastern house and garden house have
ground floors at 12.42, 11.33, 10.82 and 10.44 m, respectively. The
apartment balcony is at 14.80 m. These are dimensions of this project,
not measurements of another game. To repeat the approach checks for
both banks, run `node --import tsx scripts/exterior-clearance.ts Georgopol GeorgopolNorth`.

## Visual references

The [official overview](https://www.pubg.com/en/game-info/maps/erangel)
and [00:00–00:08 flyover](https://wstatic-prod.pubg.com/web/live/main_8054603/videos/video-spot2.7ea9e2b.mp4)
show short residential streets, groups of pitched roofs and a green
river edge. They do not show the inside of the homes.
The [north-up map shown on the same official page](https://wstatic-prod.pubg.com/web/live/main_8054603/img/e22200f.webp)
corroborates the bands of streets and buildings on the north side of
the channel. At that scale it cannot resolve a courtyard or individual
openings; the three-second flyover frame is a closer exterior reference.

The [official 26.1 notes](https://www.pubg.com/en/news/6717) report that
some buildings in Georgopol were relocated and that the surrounding
landscape changed. They do not identify each moved building or publish
a measured north-bank layout. The flyover supports staggered low and
taller flat roofs with grass between them; it does not identify this
particular rear building. Our rear row keeps the old routes and uses
an original footprint instead of assuming those relocations apply here.

[안내메시지, July 2026, 04:15](https://www.youtube.com/watch?v=wOdvKD-xnc8&t=255s)
shows the riverside road and bridge. At
[04:25](https://www.youtube.com/watch?v=wOdvKD-xnc8&t=265s) a red house
with a dark hipped roof stands beyond a lighter facade. The next
[04:30–04:45 samples](https://www.youtube.com/watch?v=wOdvKD-xnc8&t=270s)
show a pale wall, a doorway and an interior. They do not show that
the interior is in the red house. [04:50–05:10](https://www.youtube.com/watch?v=wOdvKD-xnc8&t=290s)
shows a balcony, a flat roof, taller apartment fronts and indoor stairs.

[베릴륨, September 2026, 00:40–01:00](https://www.youtube.com/watch?v=difALL5KtE4&t=40s)
identifies the north bank on the map, then shows streets parallel to
the water, apartment blocks and a red facade. At
[01:20–01:40](https://www.youtube.com/watch?v=difALL5KtE4&t=80s) a line
of pale apartments follows the bend of an inner street.

[TheHollywoodBob, September 2026, 01:40–02:00](https://www.youtube.com/watch?v=D_wvF9rohAw&t=100s)
shows a grass path between homes, short steps at a red wall and an
older interior. At [02:20–02:50](https://www.youtube.com/watch?v=D_wvF9rohAw&t=140s)
low walls and pitched roofs break up the taller blocks.
[03:30–04:20](https://www.youtube.com/watch?v=D_wvF9rohAw&t=210s)
shows worn plaster, patterned interior walls and multiple windows
overlooking a short street. These residential views are distinct from
the [south-bank cargo sheds](exterior-georgopol.md).

The first PC video was sampled every five seconds, the other two every
ten. These are separate glimpses, not continuous routes or measurements.
The plots, floor counts, doorways and walking routes here are original.
No reference image, floor plan or extracted asset is packaged with the game.
