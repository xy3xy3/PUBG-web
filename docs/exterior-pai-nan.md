# Pai Nan: a river village in the exploration map

The new village is part of the [4 km local exploration map](full-size-exploration.md).
It does not replace Pai Nan in the compact match, add multiplayer or mark
every source building as reconstructed. The town name marks a district, not a
dry place to spawn; enter at the walkable bank landing.

## Observed references and limits

| Reference | Visible evidence | What it does not establish |
| --- | --- | --- |
| [17.1 notes](https://pubg.com/en-asia/news/1350) and the [33.1 north-up overview](https://wstatic-prod-boc.krafton.com/common/news/20241203/Gv4qUnTM.jpg) | 17.1 restored the classic settlement. The later overview puts two clusters on opposite sides of a northwest–southeast channel. Two fine crossing marks within the village are distinct from the larger upstream and downstream road crossings. | No deck profiles, water depths, pedestrian widths or surveyed house footprints. |
| [Eternal Soldier, 00:00–00:02](https://www.youtube.com/watch?v=_jvZZeWKfoE&t=0s), [00:05–00:08](https://www.youtube.com/watch?v=_jvZZeWKfoE&t=5s), 2023 PC | A blue-green upper room looks across a gently arched crossing to low timber bankside buildings; later frames show wood flooring and an interior stair. The minimap identifies Pai Nan. | The frames, sampled once a second, show one crossing and one interior, not every building or the later version. |
| [Official 33.1-era trailer, 00:05–00:06](https://www.youtube.com/watch?v=XGAFOfBpHvA&t=5s) | A short arched deck with slender rails and supports, surrounded by low pitched-roof buildings beside the river. | The cut does not label the site. It corroborates materials and form, not the identity or geometry of both village crossings. |

The landings, room interiors, path widths, stairs and water levels in our
[geometry](../packages/game/src/exteriorPaiNan.ts) are original. Each shore has
its own timber dwelling, two-level shop and open work shelter. The render
and walker use the same solid geometry. No video frames or original meshes
are distributed with the map.

## Acceptance checks

- Start at the bank landing. Enter buildings on that shore, cross the local
  connection, and enter buildings on the other shore. Return on foot without
  forcing a teleport or walking beneath an interior floor. Check the two-level
  buildings' stairs and outside landings.
- Check the dry approaches and walk over the original road crossing in both
  directions. Sample the river cross-section and swim the channel under the
  new span. Bankside props must not put a wall or foundation across the river.
- Inspect the same low-angle and overhead views on desktop and touch. The two
  banks, the crossing and the different rooflines should be legible without
  rendering the village in the original compact match.

## Candidate references for later landmarks

These are observations only, not claims that those sites have shipped.

- **Paradise Resort:** [official Xbox footage, 00:16–00:24](https://www.youtube.com/watch?v=xDlpkKKkXoQ&t=16s)
  shows red pitched roofs, planted courtyards and raised galleries. [2019 PC
  footage, 01:05–01:20](https://www.youtube.com/watch?v=CVT5ZBBHyC8&t=65s)
  gives ground-level views of the courtyard edges and dark timber rooms.
  Do not transfer that early console or PC geometry into a current floor plan.
- **Quarry:** the **After** half of the [official 17.1 comparison](https://wstatic-prod-boc.krafton.com/pubg-legacy/sites/6/2022/04/4.Sanhok-Quarry-1024x576.jpg)
  depicts the restored flooded basin below exposed rock benches and a vegetated
  rim. It supports the height relationship, not water level or exact slopes.
