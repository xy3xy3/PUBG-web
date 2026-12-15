# Quarry: two walkable pits on the exploration map

This is a local site on the [4 km Sanhok exploration map](full-size-exploration.md).
It is separate from the 900 m match version of Quarry and does not change
multiplayer rules, spawning or the Pai Nan paths.

## References and boundaries

| Reference | What is visible | What not to infer |
| --- | --- | --- |
| [Official 17.1 notes](https://pubg.com/en-asia/news/1350) and [the comparison image](https://wstatic-prod-boc.krafton.com/pubg-legacy/sites/6/2022/04/4.Sanhok-Quarry-1024x576.jpg); [official video, 00:44](https://www.youtube.com/watch?v=T5j0e9zCDVY&t=44s) | The **After** half restores the lower pale basin, reddish exposed faces and isolated rock piles below a wooded rim. A one-second preview frame in the video also shows the pale flooded floor and separated reddish rock cores. | Use the restored side, not the earlier dry redesign on the left. No metric slope, water level or measured depth. |
| [Official 33.1 north-up map](https://wstatic-prod-boc.krafton.com/common/news/20241203/Gv4qUnTM.jpg) | A compact northern cut and elongated southern cut, separated by a cross-road and west of the eastern road. Both have interior rock shapes. | The markings establish relative placement, not the boundaries of floodwater or the exact outline of every rock. |
| [Official 34.1 patch notes, February 11, 2025](https://pubg.com/en-asia/news/8170) | KRAFTON records a terrain-height adjustment and adds destructible terrain to Quarry in applicable modes. | This is a later edition than the 17.1 restoration or the 33.1 map. The notes do not specify exact cuts, dimensions, or water depths. Neither terrain edits nor destruction mechanics are part of this project pass. |
| [Kozmik Karınca, 08:05–08:55](https://www.youtube.com/watch?v=CVT5ZBBHyC8&t=485s), 2019 PC | Five-second timeline samples show the rim road, red-brown faces, a pale floor and individual stone blocks. | The site name is not readable in those samples. Useful as terrain style corroboration, not a standalone location or route survey. |
| [BLiTz5, 07:41–08:20](https://www.youtube.com/watch?v=JZtbUZo54yk&t=461s), 2022 comparison | The Quarry chapter illustrates a low flooded cut and contrasts it with a dry terraced redesign. | That retrospective uses **Before** for the flooded original; it is not the direction of the official 17.1 restoration comparison. |

The road stays in its existing alignment. Our cut profiles, pools, rock shapes,
rim access and route geometry are independently authored to fit the existing
terrain and traveller. The floor and water surface are different values. Water
contained inside the quarry is not part of the ocean or the Pai Nan river.
No original terrain height maps, models or video frames are bundled.

## Visual-only revision

This pass changes only how exposed rock and sediment are drawn on the
existing exploration terrain. The north cut should read as a short, broad
wedge and the south cut as a longer, narrower form with a pinched middle.
These are visual cues, not surveyed outlines or evidence for exact dimensions
or which side of a face should be wider. Broken red-brown exposed faces,
lighter sediment and separated patches of rock should read without blanket
color obscuring the terrain. The original height and collision surfaces,
pit boundaries and depths, walking routes, roads and shoulders, and the
two pools' outlines, water levels and swim depths are not changed. No
ordinary match content, Pai Nan terrain or ocean behavior is in scope.

## Acceptance checks

These are checks for the revision, not results. At matched framing,
compare the north-up overview, eye-level views from each cut, the
separating road and a shore-level view. Verify that exposed rock and
sediment read as separate surfaces, the road and dry shelves still read
as continuous routes, and no new visible wet patch implies an additional
swimming area. Check desktop and a small mobile viewport; the visual pass
should use the existing local render path, without an additional draw or
full-screen effect.

### Traversal and water invariants

- From the map's Quarry walking arrival, follow the dry route to the smaller
  north cut; reach a lookout and return to the same road on foot.
- Continue into the larger south cut, follow the exposed shelf and climb
  back to the entry without teleporting, relying on a jump or swimming
  through an unmarked gap.
- Check the road stays dry and continuous. Confirm the water has a visible
  shore and does not follow a changed sea level or flood the separating road.
- Compare overhead and basin-level views at the same positions. Check
  dry route readability, the near/far rendering load, and that the new work
  remains outside ordinary match and Pai Nan play.
