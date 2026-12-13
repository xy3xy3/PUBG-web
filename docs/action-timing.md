# Riftfall action timing

These are local animation budgets, not a table of current PUBG values. The Armory, client prediction and server use the same clocks. A task completes on the first 30 Hz simulation tick at or after its duration. This does not measure display, network or device latency.

## Checks against public PC notes

- [15.2, Action Queuing](https://pubg.com/en/news/1725) describes optional held inputs. Riftfall instead remembers one reload tap in the last 150 ms of a grounded draw. The request lives on that draw only. A different action cancels it. Slot, item, available supply and available space are checked at completion.
- [7.2](https://pubg.com/zh-cn/news/4731) and [16.1](https://pubg.com/en/news/1719) describe past balance changes, not a complete current timing table. [19.2](https://pubg.com/en/news/1734) specifically separates animation refreshes from timing changes.
- [30.1](https://pubg.com/en/news/7424) shortened one empty animation by about 15%. The local Flux profile uses 2.65 s rather than 3.10 s. This is a design choice, not an official exact duration or a multiplier for other items.
- [44.1](https://pubg.com/en/news/11338) rolled back the August LMG balance event. Existing long refill estimates remain local; do not treat the August event table as a current PC measurement.

## Before and after

Matched unmodified items in both slots, no movement. Counts are elapsed simulation ticks from the input to task completion, excluding the initial input tick. Partial starts with one unit left. Other than Flux, empty timings are unchanged. Only standard partial animations in the Assault, SMG and DMR families are shortened by 10%; progressive steps and item modifiers are unchanged.

| Kit ID | Draw from empty hands to 1 | Swap 1 to 2 | Partial refill | Empty refill |
| --- | ---: | ---: | ---: | ---: |
| echo (default) | 23 → 20 | 29 → 24 | 86 → 78 | 110 → 110 |
| pulse | 23 → 20 | 29 → 24 | 48 → 44 | 63 → 63 |
| forge | 23 → 20 | 29 → 24 | 66 → 60 | 87 → 87 |
| prism | 25 → 21 | 31 → 27 | 86 → 77 | 108 → 108 |
| flux | 20 → 18 | 24 → 23 | 71 → 64 | 93 → 80 |

Run `node --import tsx --test packages/game/test/action-times.test.ts packages/game/test/draw-queue.test.ts`. The browser path is `pnpm playtest equipment` against the local development server.
