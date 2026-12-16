# Cave: rock, reflected light and a waterline

This is the **Sanhok / Cave** site in [local exploration](full-size-exploration.md).
It is a separate environment from the [small arena](monsoon-isle.md).

## Walk, swim and return

Enter from the east and follow the covered bend to the pool. Turn west
across the boardwalk, then south up the sloping passage to the forest.
Walk the route in reverse to see how the low entrance opens into a sunlit
court. You do not need to jump or switch to flight.

Take the steps on either the north or south bank to enter the pool.
Swim under the middle of the boardwalk and climb the opposite steps.
The water is local to the cave: there is **no tunnel to the sea**.
If you approach from above, turn flight off over the solid rock to land
on it, or over open water beside the boardwalk to drop through the skylight.

## How the two levels meet

- The [ground profile](../packages/game/src/exteriorCaveProfile.ts) cuts
  the passage into the existing hillside. It leaves the seabed and the
  ground within 13.5 m of the road centre untouched. The
  [terrain mesh](../packages/game/src/exteriorElevation.ts) and walker
  both sample the lower surface.
- The [rock cap](../packages/game/src/exteriorCave.ts) is separate from the
  ground. It acts as a ceiling from below and as a landing from above. The
  opening is a gap in the solids; there is no invisible floor over the pool.
- In this design, the local waterline is 9.05 m above sea level and the
  deck is at 10.38 m. The pool reaches about 1.38 m deep.
  `exteriorCaveWater(x,z)` returns the water height only where the bed lies
  below it. This does not move the quarry ponds or change sea level.

[The route tests](../packages/game/test/exterior-cave-walk.test.ts) exercise
the crossing, the two exits from the water, the cap and the skylight.
The heights, exits and boardwalk are original design choices.

## Skylight rim

From above the pool, compare the mottled olive-grey rock on top with the
darker faces just inside the opening. From the boardwalk, look up to see
where those faces meet the light. The [rock material](../apps/client/src/exteriorCave.ts)
changes the colour and contrast of the existing ledges. The opening,
landing surfaces, water and swim route stay the same.

The [official Sanhok Cave flyover at 00:05](https://wstatic-prod.pubg.com/web/live/main_8054603/videos/video-spot4.c2e2322.mp4#t=5)
shows pale stone and patches of green around the rim, with deep shade on
the inner wall. The clip does not identify the recording build or give
dimensions. We used it for the contrast between the two surfaces, not to
trace the outline or place paths and buildings.

## What the sources establish

The [official island overview](https://www.pubg.com/en/game-info/maps/sanhok)
names Cave. The [17.1 notes](https://pubg.com/en/news/1715) distinguish its
earlier appearance from a redesign. The [21.2 notes](https://pubg.com/en/news/4552)
describe a later change to vertical access. The [33.1 overview](https://pubg.com/en/news/7988)
confirms the district name, not the interior. Older pictures provide clues
about materials and contrast, not a present-day survey.

- **Daylight.** In the [early PC still](https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/clans/27971017/e87a96b5db334e0184f7da6d79e7736a726f06ce.jpg),
  the sky is visible above the rock. There is water below the timberwork.
  The [June 2018 teaser at 00:02](https://www.youtube.com/watch?v=DKEPMAdzwE0&t=2s)
  also shows strong overhead light and timber supports.
- **Water.** [Aculite's test-build footage, 01:10](https://www.youtube.com/watch?v=qCvI_D4iRCc&t=70s)
  shows boards above water. [02:20 and 02:40](https://www.youtube.com/watch?v=qCvI_D4iRCc&t=140s)
  show water beside the bank and patches of reflected light. These are
  ten-second timeline samples, not a continuous survey. They do not establish
  a water depth, a navigable passage to the sea or current room dimensions.
- **Real caves.** [Hang En, 02:44–02:54](https://www.youtube.com/watch?v=vCW18kE-gdA&t=164s)
  shows a shaded pool and a pale gravel bank. The same water looks almost
  black in shade and green in direct light. [03:00–03:16](https://www.youtube.com/watch?v=vCW18kE-gdA&t=180s)
  shows a dark outline against the bright entrance.
  [Sơn Đoòng, 00:54–01:08](https://www.youtube.com/watch?v=xVpk7LQML8g&t=54s)
  shows greenery near a roof opening rather than across the entire interior.
  These are two-second preview samples and lighting studies, not a claim
  that either real site inspired a particular game map.

No source images, video frames or game geometry are bundled.

## Offset skylight shelves

The [official Cave flyover near 00:05](https://wstatic-prod.pubg.com/web/live/main_8054603/videos/video-spot4.c2e2322.mp4#t=5) shows uneven projections on the sides and a broad open center. Three small authored shelves use the same roof geometry for rendering and standing; the example does not establish exact dimensions, orientation, or whether the source ledges are standable. The existing bridge, water, approach and ordinary battle royale are unchanged.
