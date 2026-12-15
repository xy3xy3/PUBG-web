# Local exploration: production browser smoke

Build with `pnpm build`, then run the optional smoke script against a
known walking route:

```sh
node --import tsx scripts/exterior-browser.mjs route.json
```

This uses a fresh desktop Chromium context and a simulated touchscreen
Chromium context. It checks the real production UI and WebGL renderer,
map control bounds, the walking arrival, ground movement and return to
the lobby. It never uses a signed-in browser, writes screenshots or
contacts an external server. It's not run by default in CI.

For example, this route goes from the known Sosnovka airfield arrival
onto the apron. Distances are world metres; `eye` is expected viewpoint
height after the waypoint. Use a single axis per step for predictable
keyboard and D-pad paths:

```json
{
  "map": "br",
  "visit": "airfield",
  "arrivalExport": "exteriorAirfieldArrival",
  "walk": {
    "keyboard": [{"axis": "z", "target": 2425.206, "name": "apron", "eye": 8.18}],
    "touch": [{"axis": "z", "target": 2425.206, "name": "apron", "eye": 8.18}]
  },
  "minDistance": 20
}
```

Use the optional last argument `keyboard` or `touch` to check only one
input. By default both run. `visit` is the option value in the on-foot
picker, or `#button-id` for an older shortcut. The arrival export must
return `{x,z,yaw}`. The `x` and `z` axes require a cardinal arrival. For an
angled arrival use `forward` and `right`: their targets are signed distances
from the arrival along the initial facing and rightward directions. A waypoint may set
`"fast": false` to walk rather than jog. `CHROME` may point to Chromium,
or install Playwright's browser with `pnpm exec playwright install chromium`.
For a machine without GPU or its usual browser install, set
`RIFT_SWIFTSHADER=1` and, if needed, a low buffer scale such as `RIFT_DPR=.20`;
results are traversal evidence, not a performance benchmark. An alternate
repository working directory can be set with `RIFT_ROOT`. Browser timeouts
can be configured via `RIFT_TIMEOUT_MS`.
