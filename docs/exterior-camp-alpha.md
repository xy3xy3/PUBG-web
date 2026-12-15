# Camp Alpha: a hillside yard

Open [Full-size exploration](full-size-exploration.md), select Sanhok,
open the map and choose **More on foot → Walk Camp Alpha**. You start
on the southeast approach, facing the yard. The buildings sit northwest
of the aerial marker, clear of the 9 m road.

## Two walks from the same entrance

**Short loop, about 170 m.** Keep the open shed on your left. Walk
north past it, then turn right to rejoin the road. Follow the bend
south, then turn inland to get back to the entrance.

**Through the yard, about 390 m.** Both rooms have more than one way
out. No jump or flight is needed for this circuit.

1. Turn left before reaching the open shed. Cross the south workroom
   from east to west. A third door opens north into the yard.
2. Outside the west door, turn left and round the corner. Climb the
   outside stairs eastward, then turn left at the landing onto the
   roof. Come back down by the same stairs.
3. Head north along the outside of the yard. Enter the store through
   its west door, turn right and leave through the
   south door.
4. Turn east under the open shed. Pass between the rows of posts and
   take the north path back to the road. Rejoin the short loop here.

The [site geometry](../packages/game/src/exteriorCampAlpha.ts) follows
the existing slope. On a 25 cm grid spanning 30–79 m west and 22–88 m
north of the marker, ground elevations range from 6.29 to 8.01 m.
The buildings use separate bases rather than flattening this ground.
The south workroom floor is at 6.44 m and its roof at 9.65 m. The
north store floor is higher, at 7.26 m. These are project measurements.

The [walk tests](../packages/game/test/exterior-camp-alpha-walk.test.ts)
cover the approaches, stairs, clearance below the landing and roof
landings. To check that walkers can back away from blocked approaches,
run `node --import tsx scripts/exterior-clearance.ts CampAlpha`.

## What the references establish

The [33.1 update](https://pubg.com/en/news/7988) includes a
[north-up map](https://wstatic-prod-boc.krafton.com/common/news/20241203/UNB2B57j.jpg).
Camp Alpha sits on the northwestern island beside a bend in the road,
with wooded high ground to the east. Ha Tinh is farther north. Ruins
lies across the water to the south. This view shows the setting, not
the interiors.

[DaddyRyu, 20 October 2024, 00:00–00:04](https://www.youtube.com/watch?v=OfGb6LnYMms)
shows a group of grey, flat-roofed buildings beside a pale track.
The [00:04–00:08 samples](https://www.youtube.com/watch?v=OfGb6LnYMms&t=4s)
show a roof landing and a dark room. The uploader names Camp Alpha,
but the vertical crop has no legible location label. This short clip
predates 33.1. It is a visual cue, not proof of the present buildings
or a continuous route between a roof and a room.

[Inven’s PC screenshots, 22 August 2018](https://www.inven.co.kr/webzine/news/?news=205768&site=battlegrounds)
show low grey buildings against a wooded slope, a pale sandy yard,
blue-grey plaster, short steps and wooden crates. These early pictures
are useful for colour and surface wear, not the locations of doors in
a later version.

The 2018 [Lamapark footage at 08:35](https://www.youtube.com/watch?v=J8KyNqrMhUA&t=515s)
shows the Camp Alpha map label. The [08:20–08:50](https://www.youtube.com/watch?v=J8KyNqrMhUA&t=500s)
and [09:35–10:15](https://www.youtube.com/watch?v=J8KyNqrMhUA&t=575s)
samples show open doorways, a sandy yard, a flat roof with a low rim
and stacks of crates. They corroborate the early screenshots only.

The [13.1 views](https://pubg.com/en/news/1729) predate
[the return of the earlier island in 17.1](https://pubg.com/en/news/1715).
The buildings, dimensions and paths here are original; no reference
footage, map image or floor plan is included.
