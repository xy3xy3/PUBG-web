# Rozhok: three homes above the river

In [Full-size exploration](full-size-exploration.md), choose Erangel.
Open the map and select **More on foot → Walk Rozhok**. You arrive
on the east side of the lane, facing west. The walk takes you from the
high end of the street to a garden on the western slope.

## The house circuit

Allow about 480 m if you visit the upstairs room and balcony. Each
building has a north and south door. You can complete the circuit in
either direction without flying or jumping.

1. **Two-storey flats.** Walk west, turn right before the balcony and
   go around the corner to the north door. Inside, turn left through
   the partition. The stairs start near the south wall and climb north.
   At the top, turn left for the upstairs room. Turn back and follow
   the east wall to the railed balcony. The stairs stop on this floor,
   not on the roof. Descend and leave through the south door.
2. **Pitched-roof cottage.** Follow the path to the bend and turn
   west. Approach the cottage from the south, cross the porch and
   continue straight through the rooms to the grass on the north side.
3. **Blue-edged house.** Keep heading west along the grass. Enter from
   the north and walk out into the lower garden. Follow the gap between
   the stone borders, then turn left onto the grassy return below the
   houses. Curve north at the east end to return to the start.

## Road approaches

From the road east of the flats it is about 52 m to the starting point.
The approach from the south is about 109 m. The old north road still
crosses the river on a 146 m bridge. The [walking tests](../packages/game/test/exterior-rozhok-walk.test.ts)
check both road approaches, three lines across the bridge, all six
doors and the route under the balcony. To check for walkers stuck at
walls, run `node --import tsx scripts/exterior-clearance.ts Rozhok`.

The [three buildings](../packages/game/src/exteriorRozhok.ts) rest
on separate foundations. The north slope remains grass. The upper
landing looks back towards the east approach. The two flat roofs and
the cottage ridge also support landings when you turn off flight.

## The two additional terrace groups

The [PC 31.2 north-up chart](https://github.com/pubg/api-assets/blob/32b13b51128b8d8909ae5e77f3b833e01230b24d/Assets/Maps/Erangel_Main_No_Text_High_Res.png)
shows a wider high group beside the bend and a separate, narrower strip
below the arterial road. The creator footage below distinguishes the
changes in grade and roof height; it does not establish exact interiors or
the height of a specific roof.

The upper project group offsets a low blue-grey roof and a taller lime
building on the existing slope. The lower group contains two shorter
homes with different roof axes and a bounded front yard. Each group ties
back to the existing dry approaches without introducing a new road or
flattening the terrain. The earlier three houses, the river and old bridge
remain in place. Doors and interiors are original game geometry.

## Reference views

[TheHollywoodBob, 29 September 2026, 00:20–00:30](https://www.youtube.com/watch?v=Vd4sJUbXhFw&t=20s)
shows the town, a bend in the river and a paved road through the houses.
At [00:40–01:00](https://www.youtube.com/watch?v=Vd4sJUbXhFw&t=40s)
the ground-level views show pale render, short steps, an orange pitched
roof and grass between buildings. An indoor staircase is also visible.

At [01:50–02:40](https://www.youtube.com/watch?v=Vd4sJUbXhFw&t=110s)
the minimap names Rozhok. A grassy slope with exposed rock overlooks
lower flat roofs and taller pitched ones. A small booth stands near a
dirt track. The [03:20](https://www.youtube.com/watch?v=Vd4sJUbXhFw&t=200s)
and [04:20](https://www.youtube.com/watch?v=Vd4sJUbXhFw&t=260s)
samples show low pale walls, green render, red brick and unpaved verges.

[chocoTaco, 19 May 2026, 01:10–01:40](https://www.youtube.com/watch?v=ZbC-bRvkDzQ&t=70s)
shows a flat terrace, a railing on one side and short steps by a pale
green wall. At [02:10–02:30](https://www.youtube.com/watch?v=ZbC-bRvkDzQ&t=130s)
a grassy hillside with trees meets a light-coloured house. At
[03:00–03:40](https://www.youtube.com/watch?v=ZbC-bRvkDzQ&t=180s) the
Rozhok label is visible over views of exposed rock, wire fencing,
a low building with a blue roof edge and a taller brick house.

These glimpses do not establish the entire street layout, the route to
a bridge or whether a tower is open. The walk and dimensions here
belong to this project.
