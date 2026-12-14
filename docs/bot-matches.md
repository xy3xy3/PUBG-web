# Replaying full bot matches

Run from the repo root after installing dependencies. No browser, server, human
seat or external service is required.

```sh
node --import tsx scripts/bot-matches.ts                    # one normal match, seed 42
node --import tsx scripts/bot-matches.ts 3 42 all           # seeds 42–44 in each difficulty
node --import tsx scripts/bot-matches.ts 1 42 hard --timing # optional authoritative tick timings
```

The first argument is 1–30 matches **per difficulty**; the seed range must fit
unsigned 32 bits. The runner advances the production BR simulation at the network
tick rate with 24 independent bots. It seeds the offline process's random
stream synchronously, restoring it after each game. Do not import the runner
in a live server. For replay comparisons use the same Node version, lockfile,
map and rules; changing the map or zone schedule can legitimately change results.

Each JSON line is a match or a per-difficulty summary:

- `gameSeconds` excludes the countdown. The deadline is 30 game seconds after
  the final circle closes. Unfinished games produce `timeout`, set a nonzero
  process exit code and are excluded from aggregate seat statistics. A completed
  game without a winner is a draw.
- `seats`, `landed` and `collected` count bots, not stacks. An actual first
  pickup event of **any** item counts, even if the bot is later eliminated.
  `medianFirstPickupSeconds` uses the game clock. `medianPickupDelaySeconds`
  starts at first ground contact and includes only the `afterLandingSamples`
  bots with both observations. Empty samples report `null`. For a narrower
  first-equipment measure use `scripts/loot-route-sample.ts`.
- `zoneEliminations` counts only eliminations directly attributed to the global
  zone. The sampler reads new events every tick and fails on event loss.
- `bySkill` splits each existing roster by its assigned reaction parameter
  into lower, middle and upper thirds. These are relative within a difficulty,
  not extra difficulty levels, new abilities, or different rules. Compare wins
  against seat counts and use multiple seeds before drawing conclusions.
- `hash` samples players, loot, circle and recent events every 30 simulation
  seconds and includes the result and final bot records. It omits the random
  match UUID and wall-clock timings. Equal hashes are regression evidence,
  not a proof of equality on every intermediate frame.
- `--timing` adds P50/P95/P99 in milliseconds and the number of steps over
  one tick's budget, including countdown. It times only `step()`, not the
  report, network, rendering or client input latency. Compare multiple runs
  on an idle machine; cold starts and contention affect these numbers.
