# Breakwater gunplay calibration

This is Riftfall's own interpretation of five reference kits: M416, Beryl M762, Mini14, M249 and RPD. It is not a recreation of PUBG's hidden shot tables or a claim that both games produce the same patterns. These changes are scoped to game feel on Riftfall's compact maps.

## Reference and scope

- [PUBG PC 44.2](https://pubg.com/en/news/11419) separates Demolition balance from Battle Royale. Normal Battle Royale is the reference here, not Demolition, PUBG Mobile, or a combination of old numbers.
- [39.1](https://pubg.com/en/news/9466) gives a relative M416 horizontal adjustment, not an absolute sequence of shots. [41.1](https://pubg.com/en/news/9926) documents separate vertical, horizontal and camera effects for the Tilted Grip and revised Half Grip horizontal control.
- [31.1](https://pubg.com/en/news/7582), [32.1](https://pubg.com/en/news/7810) and [36.1](https://pubg.com/en/news/8725) distinguish sight, recovery, first-shot and camera effects. Treat those figures as versioned game UI values, not as an overlay of all historical patches.
- The two LMGs keep their legacy internal IDs and expose only magazine and stock slots, an explicit Riftfall rule rather than the PUBG slot matrix. The in-game capacities are 75 / 150 for M249 and 50 / 110 for RPD, informed by versioned [M249](https://pubg.com/zh-cn/news/4713) and [RPD](https://pubg.com/en/news/10885) announcements. [44.1](https://pubg.com/en/news/11338) ended the temporary LMG balance rotation; do not treat its trial settings as current measurements.
- Projectile speed and Riftfall's map-scale gravity are not estimated from any of these recoil plots. This pass is not a physics-engine migration.

## Island supply deck

Each scheduled island drop gives one card from a shuffled four-card deck. Three drops mean three different cards, even if a team empties an earlier crate. The usual protection, optics and medical item stay in each package, and one still includes a Rift bloom. The deck has no effect on ordinary world loot, bot starting kits or starting-loadout menus.

The front practice racks and the range bench include all four. Aurora (AWM) gets its own Star charges. Onyx (Lynx AMR) has a sealed counter; sharing, dropping or recovering it does not restore uses. Ember (Groza) and Iris (FAMAS) use existing resources. The four profiles, art, sounds, charge budgets, clocks and scoring are original match tuning.

Reference scope: the [PC AR](https://pubg.com/en/game-info/weapons/ar) and [PC SR](https://pubg.com/en/game-info/weapons/sr) directories list these game labels. [22.2](https://pubg.com/en/news/4555) documents the FAMAS special spawns and three game modes of fire. [32.1](https://pubg.com/en/news/7810) added a capacity socket and expanded the Lynx AMR to care packages on all maps. These are historical game changes, not a current complete slot matrix or a published probability distribution.

## Run the same test again

From the project root after dependency install:

```sh
node --import tsx scripts/gunplay-report.ts
node --import tsx scripts/gunplay-report.ts --json
```

The report advances the normal training simulation at 30 Hz. It samples 12 matched runs of 20 shots, with standing ADS and no aim correction. Automatic variants hold fire; Mini14 is clicked on alternating simulation ticks and still respects its cooldown. Width and height are angular ranges of emitted shot directions, not recorded hit locations on a physical target. First kick is read just after the first shot. Recovery is the elapsed simulation time after the last shot until combined pitch/yaw offset falls to 10% of its value at release. Browser frame rate, mouse pull-down and live latency are not part of this readout.

In the Armory's Test pattern tab or the Breakwater Range bench, pin up to two setups and copy the table. The on-screen scatter summary pools five runs and uses plot units (angular coordinates ×1000), so its values are not interchangeable with the command-line averages above. Live shot directions, when available, are listed separately and are not target-plane hit coordinates.

### Unmodified kits, same input

| Model | First kick (°) | First 5 height (°) | 20-shot width (°) | 20-shot height (°) | Recovery to 10% (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| M416 | 1.26 | 3.09 | 0.66 | 9.59 | 533 |
| Beryl M762 | 2.36 | 5.60 | 1.68 | 17.16 | 633 |
| Mini14 | 1.62 | 0.69 | 0.23 | 0.70 | 367 |
| M249 | 1.34 | 3.51 | 0.56 | 10.72 | 533 |
| RPD | 2.12 | 5.04 | 1.26 | 13.96 | 600 |

These are local simulation checks. Mini14 uses repeated single-shot input; lower spread here is not a claim about PUBG or about damage output.
