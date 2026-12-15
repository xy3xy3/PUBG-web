# Riftfall multiplayer

## Local play

Use Node.js 24 and pnpm 12.4.1 at the workspace root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). Vite forwards the browser's same-origin `/ws` (dedicated) and `/peer` (browser-hosted) connections to the game server at `127.0.0.1:3000`. Leave the server port at 3000 in development unless you also change `apps/client/vite.config.ts`. To play over a LAN, open the Vite host's LAN address and port on each device.

For a two-player test, open two tabs or browser profiles. Use **Create room** for a dedicated private room and join it from the second tab with the six-character code. Select opposing teams with bot fill off, then ready both clients. Alternatively enable bot fill, join the same team in Duos, and play against other squads. Check that both players receive the countdown, see each other's movement and can resume after refreshing a tab.

## Hosting

Build and launch from the repository root. Use the same working directory under a service manager because the server resolves static files from `apps/client/dist`.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
NODE_ENV=production HOST=127.0.0.1 PORT=3000 pnpm start
```

The build creates `dist/server.mjs` and `apps/client/dist`. The Node process requires the production dependencies `ws` and `sirv`. It serves the HTML, assets, `GET /health` (returns `{"ok":true}`) and WebSocket upgrades on `/ws` and `/peer` from one port. By default it listens on `0.0.0.0:3000`. For LAN hosting without a proxy, omit the loopback `HOST` override and use the host's LAN address.

For internet deployment, expose one HTTPS origin through a reverse proxy. Forward WebSocket upgrades to the same instance as game traffic. Example Nginx locations inside an existing TLS server block:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $http_host;
}

location ~ ^/(ws|peer)$ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $http_host;
    proxy_read_timeout 90s;
}
```

Verify `curl http://127.0.0.1:3000/health` and check that developer tools show HTTP 101 for `/ws`. The app chooses `wss:` on HTTPS automatically. Keep all players on **one server process**. Rooms, player sessions and running matches live in memory. Restarting the process ends them. Multiple independent workers would have separate match lists and reconnect tokens.

## Browser-hosted private rooms

1. On the computer with the best upload and CPU headroom, select **Rooms → Host a WebRTC room**. Choose a multiplayer mode, roster and teams, then confirm. This is separate from **Create room** and public matchmaking.
2. Share the invitation link or **case-sensitive 16-character code** privately. Guests can open the link and confirm **Join**, or paste the code or link into **Rooms**. Opening a link alone does not join. Anyone with the code can try to enter; this is not account authentication.
3. Check the connection label in the room. The host runs the simulation for up to **four people total** (host + three guests); bots do not consume guest connections. Players can follow the usual ready flow. Hosted rooms are not listed publicly and cannot be made public or transferred.

Each guest connects to the host independently, not to every other guest. The server pairs them on `/peer`. A successful ICE connection carries game traffic over an ordered WebRTC data channel (**WebRTC direct**). If WebRTC is unavailable, negotiation takes over five seconds, or a working channel fails, that guest switches to **Server relay** on the existing WebSocket for the rest of the session. The host can have both routes at once. This relay is **not TURN**: the Node process forwards messages, does not take over the simulation and can read the relayed payloads. The signaling socket stays open even on direct connections.

Keep the host tab active and the device awake. Leaving, reloading or closing it ends the room. A lost signaling connection can also end the session. There is no host migration, dedicated-room reconnect token or reserved reconnect seat in this mode. Use dedicated rooms for untrusted players, large groups or when the host may switch apps. The first match snapshot starts a one-time, 90-second startup grace period for a cold graphics load. It does not keep a closed room alive or change dedicated-server timeouts.

### Connectivity and privacy

- Serve over HTTPS and proxy `/peer` to the **same process** as above. Preserve the original `Host` including any non-default port and the browser's `Origin`; a mismatch gives HTTP 403. Check for HTTP 101 on `/peer` during room creation. A working `/ws` alone does not prove peer rooms are available.
- Direct connections may reveal network addresses to the other endpoint during ICE negotiation, even if the final transport is relayed. Use only with trusted friends. Keep invitations, SDP and ICE candidates out of shared logs.
- STUN helps peers discover their public address; it does not carry game data. The default is `stun:stun.l.google.com:19302`. Set `VITE_PEER_STUN_URLS` to a comma-separated list of STUN URLs before starting Vite or building, e.g. `VITE_PEER_STUN_URLS='' pnpm build` to disable external STUN queries. This still allows LAN candidates and relay; it does **not** force relay. No external signaling account, API key or TURN credentials are required. Client build variables are public.
- Firewalls, restrictive NAT or blocked UDP can prevent direct connections even with STUN. To check real-world connectivity, use two devices on different networks, confirm the room labels and verify movement on both. If a proxy upgrade fails, fix it first: there is no relay without `/peer`.

The loopback smoke test needs Chromium (`pnpm exec playwright install chromium`, or point `CHROME` at a local executable). Run `pnpm exec tsx scripts/peer-playtest.ts` from the workspace root. It runs a temporary Node server and Vite with a loopback-only STUN responder. It exercises two isolated browser sessions. It checks real data-channel traffic, mid-match cutover, a guest without WebRTC, replicated inputs, host exit and return to a dedicated room. It skips 3D rendering and does not measure internet NAT traversal or latency.

## Dedicated rooms and sessions

- Both Battle Royale islands support 100 participants: 100 solos, 50 duos or 25 squads of four. Dedicated rooms accept up to 100 people. Browser hosts still accept at most three guests, plus the host. AI fill completes the roster to 100; with fill disabled, only joined players enter. Sandbox stays separate at four people with no automatic fill. Team deathmatch has two teams with five seats each. Training is single-player.
- Quick matching joins a compatible public room or creates one. It compares mode, arena, team size, bot fill and, for bot matches, difficulty. Quick players start ready.
- Team deathmatch has separate queues for Switchyard and Foundry. A client that omits the arena joins Switchyard. Public listings include the configured arena; joining by room code or reconnecting uses the room's map.
- Private rooms do not appear in the browser. A room code grants entry while slots are open. Display names are not accounts; do not treat a private room as authenticated access.
- Custom rooms expose host controls until the match starts. The host can switch public listing on or off, transfer the role to another connected member, remove another member or adjust bot fill and difficulty. Changing bot settings clears everyone's ready status. Transferring host or changing visibility leaves teams, readiness and the countdown untouched. Quick-created rooms have no host controls.
- A disconnected host retains the role during the 45-second reconnect window. If the host leaves or the window expires, the first connected member in join order takes over. Removing a member closes their room view and invalidates any reserved slot; it does not ban them from joining again.
- Room browsers subscribe to public updates with `list` and stop them with `unlist`. Both listing visibility and membership changes are broadcast to active subscribers.
- All connected players must ready up. With bot fill off, at least two opposing teams are needed outside training. A team change clears that player's readiness. The five-second ready countdown restarts on roster changes. The match then has its own in-world countdown.
- A tab stores a random session token in session storage. On a dropped socket, the client retries with a capped backoff, the server holds the slot for 45 seconds and the player remains vulnerable. Reconnecting receives a fresh authoritative keyframe. Explicit leave or expiry frees the lobby slot. In a live game, bots take over abandoned seats only when bot fill is on.
- Human-only team deathmatch ends by forfeit once an entire team leaves or its reconnect window expires. A brief disconnect does not end the match.

## Simulation and troubleshooting

Clients send sequenced actions, not positions or hit reports. The server steps the shared simulation at 30 Hz. It validates inputs, computes lag from measured WebSocket round trips and sends ordered updates at 15 Hz with the last consumed input sequence. The client interpolates remote players and cars on a 100 ms buffered timeline. It predicts local movement and driving, then replays unacknowledged inputs after each correction. If a socket backs up, the server skips deltas and sends a full keyframe when delivery recovers.

For protocol tests alone run `pnpm exec tsx --test apps/server/test/network.test.ts`. The tests start temporary loopback servers and exercise simultaneous clients, ready checks, snapshot agreement, reconnects and input validation. If rooms are missing, check the client's WebSocket connection, that both tabs target the same process, and whether the room is private, already running or full.
