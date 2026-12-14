# Breakwater gunplay calibration

This is Riftfall's own interpretation of seven reference kits: M416, AUG, ACE32, Beryl M762, Mini14, M249 and RPD. It is not a recreation of PUBG's hidden shot tables or a claim that both games produce the same patterns. These changes are scoped to game feel on Riftfall's compact maps.

## Reference and scope

- [PUBG PC 44.2](https://pubg.com/en/news/11419) separates Demolition balance from Battle Royale. Normal Battle Royale is the reference here, not Demolition, PUBG Mobile, or a combination of old numbers.
- [39.1](https://pubg.com/en/news/9466) gives a relative M416 horizontal adjustment, not an absolute sequence of shots. [41.1](https://pubg.com/en/news/9926) documents separate vertical, horizontal and camera effects for the Tilted Grip and revised Half Grip horizontal control.
- [31.1](https://pubg.com/en/news/7582), [32.1](https://pubg.com/en/news/7810) and [36.1](https://pubg.com/en/news/8725) distinguish sight, recovery, first-shot and camera effects. Treat those figures as versioned game UI values, not as an overlay of all historical patches.
- The two LMGs keep their legacy internal IDs and expose only magazine and stock slots, an explicit Riftfall rule rather than the PUBG slot matrix. The in-game capacities are 75 / 150 for M249 and 50 / 110 for RPD, informed by versioned [M249](https://pubg.com/zh-cn/news/4713) and [RPD](https://pubg.com/en/news/10885) announcements. [44.1](https://pubg.com/en/news/11338) ended the temporary LMG balance rotation; do not treat its trial settings as current measurements.
- Projectile speed and Riftfall's map-scale gravity are not estimated from any of these recoil plots. This pass is not a physics-engine migration.

## Versioned score checks

HuskyBleh's [original comparison](https://www.bilibili.com/video/BV1pb1oYJEpz/) appeared on 2024-10-06. The [YouTube edition, 0:40](https://www.youtube.com/watch?v=Qt__SkanDEg&t=40s) shows the **31.2** base score table, not a current-build data dump. Later explicit PC Battle Royale changes take precedence:

| Riftfall profile | Previous score | Revised score | Reason |
| --- | ---: | ---: | --- |
| Helix (AUG) | 41 | 40 | [36.1](https://pubg.com/en/news/8725) replaces the video's 41. |
| Flux (MP5K) | 33 | 32 | [38.1](https://pubg.com/en/news/9273) replaces the video's 34. |
| Storm (M249) | 29 | 41 | Historical 31.2 table, not a separate measurement on the latest build. |
| Atlas (RPD) | 32 | 43 | Absent from 31.2. Use its [42.3 introduction](https://pubg.com/en/news/10885); [44.1](https://pubg.com/en/news/11338) doesn't specify a new base score. |

Keep the later S12K and DMR scores rather than rolling back [34.1](https://pubg.com/en/news/8170), [37.1](https://pubg.com/en/news/9002) and [40.1](https://pubg.com/en/news/9690). The video’s weighted aggregate is not a per-event score. These checks don't modify camera response, cadence or animation.

The [1:35–1:55 class and gear tables](https://www.youtube.com/watch?v=Qt__SkanDEg&t=95s) supply the head and neutral torso multipliers for Assault, SMG and LMG only. For those classes the remaining score under intact gear is 70%, 60% or 45% for tiers 1–3. In the [3:00 comparison](https://www.youtube.com/watch?v=Qt__SkanDEg&t=180s), Forge's tier-2 values are 62.04 and 26.4. Riftfall's shared preview and match calculations test both values. The original five contact zones cannot distinguish subregions like upper and lower arm. Keep the local limb and abdomen coefficients, distance curve and remaining durability limit. Other classes and area effects retain their existing gear rules.

## Island supply deck

Each scheduled island drop gives one card from a shuffled four-card deck. Three drops mean three different cards, even if a team empties an earlier crate. The usual protection, optics and medical item stay in each package, and one still includes a Rift bloom. The deck has no effect on ordinary world loot, bot starting kits or starting-loadout menus.

The front practice racks and the range bench include all four. Aurora (AWM) gets its own Star charges. Onyx (Lynx AMR) has a sealed counter; sharing, dropping or recovering it does not restore uses. Ember (Groza) and Iris (FAMAS) use existing resources. The four profiles, art, sounds, charge budgets, clocks and scoring are original match tuning.

Reference scope: the [PC AR](https://pubg.com/en/game-info/weapons/ar) and [PC SR](https://pubg.com/en/game-info/weapons/sr) directories list these game labels. [22.2](https://pubg.com/en/news/4555) documents the FAMAS special spawns and three game modes of fire. [32.1](https://pubg.com/en/news/7810) added a capacity socket and expanded the Lynx AMR to care packages on all maps. These are historical game changes, not a current complete slot matrix or a published probability distribution.

## Run the same test again

From the project root after dependency install:

```sh
node --import tsx scripts/gunplay-report.ts
node --import tsx scripts/gunplay-report.ts --json
node --import tsx scripts/gunplay-report.ts --sustained
```

The report advances the normal training simulation at 30 Hz. By default it samples 12 matched runs of 20 shots, with standing ADS and no aim correction. Automatic variants hold fire; Mini14 is clicked on alternating simulation ticks and still respects its cooldown. Width and height are angular ranges of emitted shot directions, not recorded hit locations on a physical target. First kick is read just after the first shot. Recovery is the elapsed simulation time after the last shot until combined pitch/yaw offset falls to 10% of its value at release. Browser frame rate, mouse pull-down and live latency are not part of this readout.

In the Armory's Test pattern tab or the Breakwater Range bench, pin up to two setups and copy the table. The on-screen scatter summary pools five runs and uses plot units (angular coordinates ×1000), so its values are not interchangeable with the command-line averages above. Live shot directions, when available, are listed separately and are not target-plane hit coordinates.

### Unmodified kits, same input

| Model | First kick (°) | First 5 height (°) | 20-shot width (°) | 20-shot height (°) | Recovery to 10% (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| M416 | 1.26 | 3.19 | 0.73 | 12.84 | 533 |
| Beryl M762 | 2.36 | 5.70 | 1.69 | 20.18 | 633 |
| Mini14 | 1.62 | 0.81 | 0.30 | 0.81 | 367 |
| M249 | 2.11 | 5.66 | 0.93 | 16.89 | 533 |
| RPD | 3.35 | 8.09 | 1.94 | 21.97 | 600 |

These are local simulation checks. Mini14 uses repeated single-shot input; lower spread here is not a claim about PUBG or about damage output.

### Sustained camera response

The [PC video by dweebh, vertical comparison at 1:17](https://www.youtube.com/watch?v=boVJIYNZWmQ&t=77s) and the author's [side-by-side chart](https://www.pubgintel.com/tips/how-to-control-recoil-in-pubg) show that later marks keep rising strongly. In three clearly countable 30-mark columns of the [1000 × 562 chart](https://www.pubgintel.com/assets/pubg-tips-images/pubg-tips-and-tricks-how-to-control-recoil-in-pubg/pubg-recoil-comparison-all-assault-rifles.png) (columns 1, 2 and 4 from left), the first ten marks span about 104.5/445.5, 80/352.5 and 80.5/337 pixels of total height, or roughly 23–24%. The chart has no raw mouse log, projection calibration or per-run variance. This is a visual shape reference from an earlier game build, not a target angle or a measured patch constant.

`--sustained` uses twelve matched runs with no attachments, standing ADS, held automatic input, and no view correction. It records the first 30 simulated event directions, not wall hit positions. Each entry compares the same input before and after the local ramp. The percentage is the mean of the per-run height ratios, not the ratio of rounded means.

| Profile | 10-mark height (°) | 20-mark height (°) | 30-mark height (°) | 10/30 share | 30-mark width (°), unchanged |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pulse | 5.61 → 5.66 | 9.57 → 12.84 | 12.38 → 19.85 | 45.4% → 28.5% | 0.86 |
| Helix | 6.64 → 6.71 | 10.75 → 15.44 | 13.47 → 24.05 | 49.3% → 27.9% | 0.90 |
| Echo | 8.06 → 8.13 | 12.78 → 17.21 | 16.20 → 26.27 | 49.7% → 30.9% | 1.01 |
| Forge | 9.84 → 9.88 | 17.15 → 20.18 | 22.43 → 29.39 | 43.9% → 33.6% | 1.86 |

Riftfall now ramps the vertical impulse from event 8 to 20 for those four automatic profiles, leaving the opening seven, lateral track, random spread, release curve and cap unchanged. Its local values intentionally leave room below the existing view cap for this 30-event check.
