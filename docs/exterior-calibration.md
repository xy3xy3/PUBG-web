# Exterior calibration: coasts and crossings

These checks cover [Full-size exploration](full-size-exploration.md), not the
900 m match worlds. A map label describes an area; it is not a surveyed landing
point. A name such as Georgopol can span a river. Keep the channel open and
resolve a dry arrival separately rather than putting land under the text.

## What the references establish

- [Erangel overview](https://pubg.com/en/game-info/maps/erangel): an 8 × 8 km
  setting, a southern island and crossings. [Update 21.1](https://pubg.com/en/news/1721)
  describes vehicle access at ferry landings, deck transitions and ferry
  routes on the minimap. It does not specify pier dimensions.
- [Sanhok, Update 33.1](https://pubg.com/en/news/7988) identifies a river
  redesign west of Bootcamp. The [overhead view](https://wstatic-prod-boc.krafton.com/common/news/20241203/Ok1FjYqT.jpg)
  shows channels and crossings. It does not measure depths, grades or span
  lengths. [Update 21.2](https://www.pubg.com/en/news/4552) documents earlier
  links from the northwest island to the east and southwest. These are
  different revisions, not a single survey.
- For side-profile comparisons, [PUBGMAPS's 3D Sanhok view](https://pubgmaps.gg/zh/map/sanhok)
  is a supplementary visual reference. Record the revision from its
  [changelog](https://pubgmaps.gg/updates) before comparing a location with
  older footage; newer terrain can legitimately differ. This pass does not
  import that site's terrain and has not calibrated elevations against it.

## What Riftfall builds and checks

- The mainland coast road now branches to a sheltered landing. Walk the spur
  in both directions. Check the inlet to the southern sea at the centre and
  9 m either side: all three sampled tracks must be deeper than 2 m. This
  is a terrain check, not a working ferry service.
- Two new tropical crossings serve the foothills and river village. The
  approaches, bends and spans are original designs. Verify that the road
  graph is connected, the approaches stay dry and all three landmasses
  remain separate when decks are excluded.
- On the **M** chart the bright line represents only the physical bridge
  deck. Its ends must meet the approach roads. Check the ground below each
  deck independently; a painted crossing is not evidence that a player can
  cross it or swim underneath.

Run from the repository root:

```sh
node --import tsx --test packages/game/test/exterior-*.test.ts \
  packages/game/test/explorer.test.ts apps/client/test/exteriorChartNetwork.test.ts
```

These checks measure consistency within Riftfall. They do not establish a
one-to-one match to published terrain, town interiors or a particular PC build.
