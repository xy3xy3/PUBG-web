# Training district: reference and traversal checks

This is an original playable site in the **4 km local [exploration map](full-size-exploration.md)**,
not a replacement for the 900 m match or its sandbox. The district marker
identifies the area. The main hall sits northwest of it, off the road junction.

## Reference checks

Use the **After** side of the [17.1 comparison](https://wstatic-prod-boc.krafton.com/pubg-legacy/2022/04/4.Sanhok-BootCamp-1024x576.jpg)
to distinguish the returning [classic district](https://pubg.com/en-asia/news/1350)
from the earlier redesign. [33.1](https://pubg.com/en/news/7988) is a later
environment update, not a set of floor plans. The links below point to sampled
YouTube timeline previews, not continuous recordings of routes. The three
PUBG BOX matches are separate views, not three independent sources.

| Source and sample interval | Visible evidence | Limit |
| --- | --- | --- |
| [Official, 00:33](https://www.youtube.com/watch?v=QYzDAu7lxn4&t=33s) and [00:37](https://www.youtube.com/watch?v=QYzDAu7lxn4&t=37s), 1 s | Red upper wall over a grey base, viewed across the yard and from below. | Damage obscures part of the facade. |
| PUBG BOX, Jan 2026, [00:10](https://www.youtube.com/watch?v=vqjrAurhpnI&t=10s), [00:20](https://www.youtube.com/watch?v=vqjrAurhpnI&t=20s) and [01:00–01:20](https://www.youtube.com/watch?v=vqjrAurhpnI&t=60s), 10 s | Broad roof facing a court; green cabinet beside a window indoors; low parapets, taller piers and a rectangular roof opening outside. | The cuts do not connect a particular opening to a specific room. |
| PUBG BOX, Feb 2026, [00:30](https://www.youtube.com/watch?v=93nEyDm1aI8&t=30s) and [01:00–01:10](https://www.youtube.com/watch?v=93nEyDm1aI8&t=60s), 10 s | A straight stair by a windowed passage, a floor stripe through successive doorways and a view down a stairwell. | A visible flight does not fix its compass direction or the total stair count. |
| 一米八的坤儿, [00:06](https://www.youtube.com/watch?v=ecmzvF8dBoQ&t=6s), [00:14](https://www.youtube.com/watch?v=ecmzvF8dBoQ&t=14s) and [00:44–00:58](https://www.youtube.com/watch?v=ecmzvF8dBoQ&t=44s), 2 s | A window above a grey terrace and daylight through an opening. A later crossing leads toward a separate grey building. | Do not assign the later building's interior stairs to the main hall. |
| 一米八的坤儿, [03:08](https://www.youtube.com/watch?v=ecmzvF8dBoQ&t=188s) and [03:16](https://www.youtube.com/watch?v=ecmzvF8dBoQ&t=196s), 2 s | A straight stair, green cabinets and an overhead opening appear together. A later view looks down a stairwell. | A new drop around [02:36](https://www.youtube.com/watch?v=ecmzvF8dBoQ&t=156s) separates this from the earlier route. |
| PUBG BOX, Sep 2026, [01:30–01:50](https://www.youtube.com/watch?v=s_nsYqTSHao&t=90s) and [02:10](https://www.youtube.com/watch?v=s_nsYqTSHao&t=130s), 10 s | Stacked crates, outdoor concrete blocks, worn walls and painted floor lines within the district. | Neighbourhood finishes only; the main hall is not established in these views. |

## The district beyond the main hall

- The [annotated overhead reference](https://k.sinaimg.cn/n/front/487/w194h293/20180907/qxdM-hitesuz8130275.png/w700d1q75cms.jpg?by=cms_fixed_width)
  groups three outer warehouses north of the road and two long warehouses to
  the east of the central court; smaller buildings break up the inner yard.
  It is an older reference, not a current PC floor plan.
- The [official 33.1 map](https://wstatic-prod-boc.krafton.com/common/news/20241203/Gv4qUnTM.jpg)
  shows the same group relationships, including one northern warehouse offset
  from the other two. It supports north, east and inside/outside relationships,
  not exact dimensions, door positions or floor counts.
- [PC 17.1](https://pubg.com/zh-cn/news/4801) confirms the classic Y-shaped
  main building returned. The northern warehousing notes in
  [PC 15.1](https://pubg.com/zh-cn/news/4677) describe the previous redesign;
  don't use them as a plan for the returned hall.
- Cross-check the built forms in playable PC views:
  [January, 00:00–00:10](https://www.youtube.com/watch?v=vqjrAurhpnI&t=0s)
  shows the red-and-grey centre in a larger compound;
  [February, 00:00–00:10](https://www.youtube.com/watch?v=93nEyDm1aI8&t=0s)
  shows low roofs and side courts in the rain.
  [September, 01:30–02:00](https://www.youtube.com/watch?v=s_nsYqTSHao&t=90s)
  shows an outdoor yard, crate stacks and low concrete buildings at eye level.
  Those cuts establish visual scale and variety, not a surveyed walk between
  known doors.

## Checking our buildings

The room divisions, stair routes, terrace, slab heights and site grading are
our design. The [hall geometry](../packages/game/src/exteriorCampHall.ts)
uses world metres: +X east, +Z south, +Y up. Box sizes are full extents
around a centre. Stair heights describe foot contact, not camera height.
The renderer and walker share the openings cut out of the walls and slabs.

- Start in the courtyard on foot. Walk through the entrance, up to the roof
  and back without flying or moving the avatar between landings.
- Approach from the west, enter the side wing and check access to the terrace.
  A window sill must block walking even where a doorway would allow it.
- Compare a roof view with the view from below. Check that the stairwell is
  open, floors support the avatar, and trees do not grow through the hall.
- From the main yard, walk to the two eastern warehouses and across the north
  road to the three outer warehouses. Start outside, go through an open door
  onto the floor and return on foot. Check entered rooms, not just visible
  roofs, and check the smaller buildings the same way.
- Use the overhead view to check that warehouse groups sit on different sides
  of the road and courts. Check at ground level that door approaches are dry
  and that foundations, roof edges and vegetation do not block the route.

These are checks of the original geometry, not measurements of the source game.
No external frames, textures or meshes are packaged with the district.
