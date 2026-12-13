# Throwable guidance and areas

Riftfall's aiming guide comes from the same hand anchor and virtual trajectory as the projectile. The preview shows the near landing/contact point. For a long path it fades after 17 world units and omits the endpoint; the projectile is not range-limited by its preview.

| Game item | Riftfall effect |
| --- | --- |
| Frag | Strong at close range, taper to a weak outer band, zero at 10; solid cover still blocks it. |
| Smoke | 7-radius cloud, 40-second lifetime. In-cloud frag events create a local pocket; a moving vehicle clears a pocket scaled by its speed. Pockets refill without restarting the cloud. |
| Mist capsule | Distance is fixed at first contact. Up to 10 world units: wait three seconds, then unfold. Farther away: half-width cover at contact, then a second swell at three seconds. Both use a single cloud with the usual lifetime. |
| Incendiary | Starts at 2.5, spreads to 4 on open ground or 5 on eligible wood. |
| Blue zone | Grows to a radius of 10, holds, then shrinks. Each phase lasts five seconds. |

[PC 14.2](https://pubg.com/en/news/1735) describes the two distance cases and the short-range delay. The inclusive boundary, three-second far pause, initial sizes and 0.8-second expansion are Riftfall choices, not a claim about exact current PC timing.

These are game-world settings. [PUBG PC 13.2](https://pubg.com/en/news/1720) documents the thrown blue zone's radius and duration pattern, [30.1](https://pubg.com/en/news/7424) discusses solid cover and frag exposure, and [42.1](https://pubg.com/en/news/10179) documents temporary, local smoke dispersal and refill. Exact current PC smoke and fire dimensions were not verified; the values above are Riftfall tuning.
