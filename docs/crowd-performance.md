# Crowd and room performance

> The measurements below are historical, from the 24-seat build. Current BR
> benchmarks run at 100 seats (0, 50 or 99 initial bots for the step sampler).
> Use the matching revision's scripts when reproducing the old numbers.

The performance pass keeps all 24 seats, the same bot decisions, regular
snapshot frequency, and the existing rendering quality. Static collision
queries and within-tick AI visibility/loot checks avoid repeated work. The
server encodes each public snapshot body once, keeps squad-only data private,
and retains each client's acknowledgment, latency and backpressure behavior.
The client skips a player's expensive pose calculation only when neither the
active camera nor the shadow pass can see it, with additional conservative
exceptions for near-field, parachutes and reflections.

## Reproduce the simulation sample

Copy the same checked-in sampler into the before and after revisions and
run it on each revision in turn, without other CPU-intensive work:

```sh
node --import tsx scripts/bot-step-sample.ts 3
```

The sampler warms the engine, enforces 24 seats with 0, 12 or 23 initial bots,
uses the same match seed and random stream, and rotates scenario order. Results
are grouped by 30 game seconds. It measures authoritative `step()` only (not
transport, rendering or input latency). The critical state hash covers players,
vehicles, doors, loot, zones, areas and scores.

| Initial bots | Game time | P50 before → after (ms) | P95 before → after (ms) |
| ---: | :--- | :--- | :--- |
| 23 | 0–30 s | 0.274 → 0.224 | 2.348 → 1.733 |
| 23 | 30–60 s | 0.980 → 0.508 | 2.802 → 1.747 |
| 23 | 60–90 s | 0.466 → 0.234 | 1.177 → 1.071 |

All nine buckets had matching critical hashes, counts and surviving players.
The rows above pool 2,700 ticks per bucket. The first pass saw mixed/roughly
flat results at low load, including higher P95 with no bots (still below 0.7 ms).
There is no claim that all player counts or all client hardware get faster.

## Other measurements

```sh
node --import tsx scripts/broadcast-sample.ts
```

The isolated sender test keeps the decoded payload and UTF-8 byte length the
same. Its P95 for one room-wide broadcast falls from 3.116 to 1.445 ms for 24
recipients, 5.339 to 3.281 ms for 12 recipients, and 4.034 to 2.382 ms for 1
recipient, on the sampled states. This does **not** reduce bandwidth or promise
that wide-area latency improves.

In a separate Chromium software-rendering test with 23 NPCs and 7 visible to the
camera, skinning/pose updates fell from 24 to 9, with identical sampled frames.
When everyone is in frame all 24 still update. The matched scene update plus
matrix P95 was 1.240 to 0.770 ms over 300 alternating pairs. These are CPU scene
measurements, not full-frame FPS or a Windows gaming benchmark.

## Real WebSocket spot checks

Two local, reversed-order before/after pairs used 24 real subscriptions to the
same 24-seat room, with 23 seats initially controlled by NPCs. Each condition
measured 240 ticks after warming for 1.5 seconds. Both versions acknowledged
the input stream and restored the probe across reconnect. P95 times in ms:

| Pair | Room tick before → after | Room broadcast before → after | Cumulative input ACK before → after |
| --- | ---: | ---: | ---: |
| Before then after | 19.266 → 16.474 | 14.572 → 8.524 | 101.129 → 128.141 |
| After then before | 16.881 → 8.764 | 16.857 → 5.168 | 85.805 → 146.649 |

The server work decreased in both pairs. The local input-ACK tail was higher
in both after samples, and the loopback RTT fluctuated as well. These short
samples do not establish lower end-to-end latency or a general network
regression. The observer received about 175 KiB/s in either revision. Fixing
ACK tail spikes or decreasing map-state traffic requires a separate follow-up.
A reversed, zero-NPC-only engine check gave P95 0.304/0.620/0.318 ms before
and 0.258/0.344/0.297 ms after, so the small low-load regression in the
first engine pass was not reproduced.
