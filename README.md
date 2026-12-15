# Riftfall

Original multiplayer browser game set on original islands inspired by battle royale maps. The client uses Three.js, the shared fixed-step simulation uses TypeScript, Three.js collision primitives and grid pathfinding, and the Node server hosts matches over WebSockets. No account or external asset service is required at runtime.

## Run

Use Node 24, pnpm 12.4.1, and a WebGL 2 browser. From the root:

```sh
pnpm install
pnpm dev
```

Open the Vite URL (usually http://localhost:5173). Local matches run in the browser independently of the room server. The Vite development server must stay running to serve the files.

The graphics presets set initial values for resolution, render distance, shadows, anti-aliasing and post-processing. You can adjust them independently afterwards. Shadow maps range from 512 to 2048 pixels per side. Medium and High sample the sky for environment lighting on supported GPUs. High with post-processing enables ambient occlusion and bloom when float render targets are available. A discrete GPU is recommended for High. For slower hardware, start on Low or reduce resolution scaling.

For production:

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start
```

The production URL defaults to http://localhost:3000. See [deployment and room management](docs/network.md) for WebSocket proxy, hosting, LAN, and reconnection details. There is no database. Matches are in memory; settings and career counters live in browser storage.

### Offline matches

Visit the production build once on localhost or HTTPS in a service-worker-capable browser. Wait for **Offline ready** in the lobby footer. The same URL can now reopen without a connection. Choose Local match for Erangel, Sanhok, Breakwater, Switchyard or Foundry. Matchmaking and rooms require the server. Online navigation checks the server for the latest game, with a fallback to a complete offline release. Updates do not reload ongoing matches. If an older installation keeps showing a stale lobby, visit `/index` once while connected to bypass the old cached homepage. No settings reset is needed. Only host the app at the root of its origin.

## Play

- **Island sandbox**: explore Erangel or Sanhok without a closing circle, fly freely, and place equipment, vehicles and NPCs. Play solo or [open a private room](docs/sandbox.md).
- **[Erangel](docs/erangel.md)**: solo, duo or four-person squads. Fly in, drop, gather supplies, and outlast the other teams as the rift closes. Downed teammates can be revived before they bleed out.
- The coastal bypass connects the island's settlements. South of Relay City, take the eastbound road across the inlet to Drift. The bridge supports cars, pedestrians and parachute landings. You can also swim between the piers below it. High graphics adds local water reflections on compatible GPUs.
- **Swimming**: Move to breaststroke. Hold **Shift** (push the touch stick fully forward) to swim faster: freestyle in third person, quicker breaststroke in first person. Hold **Ctrl** (the down arrow on touch) to dive. Release to rise or tap **Space** for a faster ascent. The lung icon by your health drains underwater, then refills gradually at the surface. Running out costs health.
- **Motorboats**: four-seat launches are moored off Erangel's coasts and in the inlet. Swim to the surface and press **F** to board. Steer with **A/D**, move with **W/S**, boost with **Shift** (72 to 90 km/h) and slow down before pressing **F** to leave. Pass through the middle of the bridge, not over the banks. Boats use fuel but have no road tires or trunk.
- **Motor gliders**: practice on the southern lane by the training garage, or look for two clearings away from the island flight path. Board with **F**. Hold **Shift/Ctrl** to raise/lower the throttle, then release to hold it. Use **S/W** to lift/descend, **A/D** to turn and **Space** to brake on the ground. On touch screens use **+/−** and the left stick. The rear seat is for a passenger. Reduce power to glide in, land and slow down before leaving or refuelling.
- **Inflatable boats**: deploy a packed raft facing open water. The first of four seats steers and rows; the other three can repeatedly tap forward to add one paddle stroke per press. Holding the key does not repeat strokes. A solo rower reaches 25 km/h and a full crew can reach 60 km/h. No motor, fuel, spare tires or repacking. If punctured, the raft sinks and the crew leaves it automatically.
- **Mesa motorcycle**: look for the red tandem bike between the training garage and southern lane, or by the island roads. It has a narrow turning profile and leans in corners. It shares the road controls and gas cans, not the four-wheel repair slots or trunk. The rear seat accepts only the game's SMG or pistol categories. Its normal and boosted road speeds are 115 and 141 km/h.
- **Flooding**: shallow water and bridge decks remain drivable. Land vehicles lose power at swimming depth and settle underwater. Press **F** to leave at your current depth. Your air drains only once your head is submerged.
- **Surface actions**: select a carried sidearm with **3**. It stays visible when stationary or aiming down sights at reduced swimming speed. Free swimming or diving stows it. No other equipment is usable in the water. Press **F** beside a downed teammate while both of you are at the surface to begin a rescue. Stay still until the shared progress bar fills.
- **Switchyard and Foundry**: two teams of five. First to 30 eliminations, or the higher score after four minutes. Pick the arena and opening loadout in Match settings. Switchyard has compact cargo lanes; Foundry has hillside terraces, a raised gantry and an underpass. Change the next loadout through the inventory or pause menu.
- **Free for All** supports up to ten individual players on either arena. Each life starts at a new random open location, with three seconds of protection. The first to 30 eliminations wins. After four minutes, ties are resolved by fewer deaths and then higher damage.
- **Breakwater**: a practice range with resupply racks, respawning targets and an initial kit for trying different interactions.
- Choose **Match settings** for local play or online matchmaking. **Rooms** creates public or private matches. Disable bot fill for players-only matches, then ready players on opposing teams.
- Edit the callsign at the top right. Preview equipment in the Armory. The gear icon opens controls, sensitivity, display and sound settings. Selecting an occupied key moves it to the new binding, except for the shared Jump/Vault default. Delete clears a selected binding. Export a settings JSON file to transfer a profile.

### Equipment and practice

- **30-second trials**: start a local Breakwater training match and open the
  Range bench with I. Pick a moving target or random pop-ups, then wait through
  the two-second countdown. The result records first-hit time, hit count,
  hit rate and a browser-local record for each mode. A discharge is one
  attempt; multi-pellet practice uses its first recorded trace. Leaving
  the station or ending the drill cancels it without changing normal targets.
- **Mouse 360° calibration**: open Settings → Sensitivity and unfold the
  calibration. Record the physical mouse sweep you want to represent one
  turn, compare normal, shoulder and scoped views, and apply only the
  selected adjustment. The browser cannot measure your DPI or mouse travel
  in centimetres. Escape cancels recording without changing preferences.
- **Footstep listening**: the lobby's Audio settings include a
  [blind comparison](docs/footstep-listening-test.md) of wall, upper floor
  and staircase cues. It doesn't connect to a live match.


Open **Armory > Starting loadout** to select two slots, armor, backpack, and counts for throwables and medicines. New profiles start with ACE32, M24, level 2 gear and two of each throwable and medicine. See [supplies and medicine](docs/medicine.md). The browser remembers per-model attachments and both slots across team, free-for-all and training matches. Profiles with an existing primary selection keep it. The reset button restores the starting loadout while preserving per-model attachments. A portion of pack capacity is reserved for supplies. Changes to inventory during an arena match last for that life. Survival matches use world loot.

**Rift bloom** is a one-use field spell for either primary slot. In Breakwater, a charge sits just in front of each practice rack. In survival, only one of the three supply drops has a charge. Pick it up manually. The aim button (default right-click, or tap Aim on touch) cycles Mid → Far → Near; the three marks below the center indicate the selection. Using the spell leaves a small echo behind your avatar, and the main bloom stops at obstacles. Either ring can affect its caster in close quarters. Jumping and vaulting are unavailable while the charm is in hand. It cannot be refilled or saved as starting gear.

**Settings > Graphics > Performance** shows the active WebGL renderer and a switch for the live FPS display. Some browsers hide their renderer details. In that case the acceleration status is unknown.

Select **Test in range** or open the **Range bench** directly in Breakwater with I, the inventory or the pause menu. **Apply loadout** replaces the corresponding practice slot. Right-clicking a backpack attachment prefers the active slot, then checks the other compatible slots. Dragging targets a particular slot and highlights compatible mounts. In practice, shared supplies automatically match the appropriate class variant.

The preview compares five simulated groups using the same random samples and a common scale. **Live group** shows recent in-game shot directions relative to the first one, up to 30 shots since applying a kit. Shotguns show one sample per shot and preview damage per pellet. Changing distance or armor level updates damage estimates for five hit regions at full gear durability. During practice, hits show the actual region, distance and health lost. Pin two setups to compare them and copy the summary. See [gunplay calibration](docs/gunplay.md) for the five profiled models, the M249/RPD magazine-and-stock-only rule, and repeatable readings.

The 16 model labels stay the same in English and Chinese. Where the two supplied PC tables differ, the first table takes priority. Riftfall uses its own game balance for dispersion, recoil, armor and distance curves. The inventory shows fitted items, stack counts, gear tiers and remaining durability. On desktop, Tab opens separate lists for nearby items and the pack, a full-body portrait with current gear, and a loadout column with ammunition and attachments. Compact screens keep item transfers and the equipment list scrollable. See [Tab inventory and pickup pacing](docs/tab-inventory.md). Gear art is original and the model thumbnails come from the in-game meshes.

The Armory shows empty reload time, refill time with one round left, stow time and draw time by slot. Only the draw phase in slot 2 is 15% shorter. Swapping from another slot includes the old item's stow time. S1897 and partial Kar98k refills keep completed rounds when interrupted. Stow takes 40% of the base draw time. During a grounded draw, a reload tap in the final 150 ms queues one refill for that item. Cancel or another action clears it. The combined magazine reduces refill time by 24%. Applying a practice preset takes 0.27 seconds. These are [Riftfall action timings](docs/action-timing.md), not a current PUBG timing table.

### Play with friends

Under **Rooms**, filter by mode and AI fill, join by code or invite link, or create a room. Share the link from the lobby using an address everyone can reach, not localhost. The recipient confirms **Join** before taking a seat. The marks under each team number show occupied seats. Changing team clears your ready state.

In a custom lobby, the crown marks the host. Room settings let the host change visibility, AI fill and difficulty. Changing AI rules resets readiness for everyone. Use the crown or remove icon beside a teammate to transfer hosting or release their seat. A lost connection reserves a seat for 45 seconds. Removing a player is not a ban.

Match bots look for nearby solid cover, then try to regain sight after a short pause. They stick to a visible threat through brief distance swaps, but can turn immediately to a much closer threat. Spectating a ground bot smooths small view corrections without affecting the bot’s aim. Their weapon choice depends on distance and the usable equipment they already carry: close-range weapons up close, and rifles, machine guns or precision weapons farther away. Easy, Normal and Hard are skill bands rather than identical bots: reaction delay, vision, turning speed and tracking error vary by bot, without changing health or weapon damage. A bot keeps its level when it respawns in the same match. Training targets stay unchanged.

**Browser-hosted WebRTC** is an opt-in, invite-only alternative for up to four people. The host’s browser runs the same match simulation. It tries direct connections first and can relay gameplay through the origin’s WebSocket server if needed. The server is still required for signaling; there is no host transfer, and closing the host tab ends the match. Direct peers may learn each other’s IP addresses. For a regular server-hosted match, use **Create room** instead.

### Drop route and squad markers

Each island match has its own flight plan. The dashed route and aircraft on the tactical map follow the same path used by the transport and bots. A marked landing point shows the estimated time to the aircraft's closest pass, not a guaranteed landing time.

Jump with F or Space. In freefall, hold W and look up to carry farther or look down to dive. Hold Alt to look around independently. Press F or Space again to open the wing early; automatic deployment accounts for speed and terrain ahead. Under canopy, hold A or D to bank through a turn, then release to swing back. W drives forward, Shift boosts speed, and S or Ctrl brakes. The left ruler shows altitude above sea level; the right ruler shows downward speed. The HUD still tracks clearance above the landing surface and horizontal speed separately. The open canopy banks as a single rig with the pilot, who tucks their legs just before reaching the ground, a rooftop, or another landing surface. Hold Shift in freefall to dive straight down regardless of camera pitch. Forward drift fades smoothly; release Shift to recover glide control. Typical vertical speeds on this compact map are about 23 km/h while coasting with an open wing, 33 km/h with W, and 51 km/h for a steep open-wing sprint. A steep freefall sprint peaks near 234 km/h. These are game tuning targets, not guarantees for every input or terrain position. With the wing fully open, the **Cut chute** prompt appears within 5.5 m of the surface. Press Interact (F) to release early. The wing will not reopen: a hard landing can cost health and takes longer to recover from.

Open the map with M and click or tap to place your waypoint. Use the wheel or plus/minus buttons to zoom and drag to pan. Right-click the map or use the remove button to clear your waypoint. Only your team receives your marker. The server retains it during the reconnect window and clears it on elimination. AI squadmates can steer toward a marked landing.

### Default inputs

Under **Settings > Key Bindings > Vehicles**, choose primary and alternate direct-seat controls. A seat accepts a single key, mouse button, or combination with Ctrl, Alt or Shift. Escape or Delete clears a selected binding. The circular arrow restores that row.

| Actions | Inputs |
| --- | --- |
| Move / sprint / walk / look around | WASD / Shift / Ctrl / Alt |
| Jump or vault / crouch / prone / dive | Space / C / Z / Ctrl |
| Lean / change camera | Q and E / V |
| Interact, including jump from plane and deploy chute / seat | F / Y |
| Primary slots / sidearm / melee / throwable | 1 and 2 / 3 / 4 / 5 |
| Fire / shoulder view / sight view / variable zoom | Left mouse / hold right mouse or Mouse 4 / tap right mouse / wheel |
| Reload / firing mode / holster or draw the last item | R / B / X |
| Select throwable | Hold G and move the mouse or scroll, release to select. Tap G to equip or cycle. |
| Throw style / prepare and release / start item timer | Right mouse or T / hold and release left mouse / R |
| Heal / boost / cancel action | H / U / Backspace |
| Medicine wheel | Backquote (~): tap to open, or hold and release after selecting. Rebind under Items. |
| Inventory / map / scores / spectate next or previous / pause | Tab / M / P / N or K / Escape |

Eliminated players spectate surviving teammates. Once the squad is out, the match report shows its placement and the option to watch the remaining players. Local matches can be replayed from the report. The Career panel retains totals and the last 30 match results in browser storage. Reconnecting to a result does not count it twice.

Click the game canvas for pointer lock. Opening the inventory with Tab keeps your movement keys active. Use WASD while browsing. In the world, F opens a reachable drop cache or airdrop before taking anything; loose loot still supports quick pickup. In the inventory, F takes the first item from a visible expanded group. Shift + right-click moves half a stack; Ctrl (or Command) + right-click opens the quantity chooser. Drag items with the left mouse button. Right-click, tap, or activate a focused item with Enter to use it, pick it up or change equipment. Use the arrow and quantity slider for partial stacks and the minus icon to drop an item. Drag a fitted attachment directly onto another compatible slot or into Nearby. Healing and boosting slow movement until the action ends, even with Shift held. Local pause stops the simulation. Online play continues behind menus. Touch controls expose common actions, not the full keyboard set.

X stows the current item. Press X again to draw that same item, even if the stow animation is still playing. The normal stow and draw times still apply.

The pan in slot 4 hangs on your belt when stowed. Its curved bowl can stop an incoming round in the hand or on the belt. A metallic ring marks contact. Only the bowl counts, not the handle, other tools or your whole back. Dropping or releasing it removes the cover.

Try all four vehicles on the west side of the training range. From the road outwards, the orange Jeep (吉普) seats four, the red sports coupe (双人跑车) two, the blue sedan (轿车) four, and the yellow buggy (蹦蹦) two. Their [boosted road speeds](docs/vehicle-response.md) in Riftfall are 107, 150, 130 and 110 km/h respectively. The coupe and sedan lose acceleration off the road; the Jeep and buggy keep their traction. On Erangel the same four classes are distributed across the nine primary settlements.

In a vehicle, WASD controls acceleration, reversing and steering. Shift with W boosts acceleration. Hold Space to brake and release it to resume throttle with W. On road motor vehicles, Z cuts the engine without stopping the wheels. Tap Z again or hold forward to restart; when the same key selects the driver seat, a short tap only switches seats. J toggles the handbrake, which stays engaged after leaving. A moving car coasts without the handbrake after the driver leaves. F exits a supported car at up to an indicated 60 km/h. At higher exits within that range the player takes fall damage but is not forced into a roll; it is not a safe dismount. Other vehicle classes keep their existing restrictions. V switches between the cabin and chase view, and Alt allows free look. Use Y to cycle through unoccupied seats or Ctrl with 1 through 4 to choose an available seat; only seats 1–2 are usable in the coupe and buggy. A seat you just left has a one-second personal return delay. Both the entry prompt and the driving HUD show occupied seats / capacity. The buggy has tandem seats: the driver faces forward and the raised rear passenger faces backward. Both can look around. In the other vehicles passengers sit on the window sill in shoulder view or ADS and can turn toward either side. Only the driver controls the vehicle.

Bandages and boost items work in moving vehicles. Only the driver must avoid steering while using them. First-aid kits and med kits require the vehicle to stay stopped for either seat. An interruption does not spend the item. Use the inventory, medicine wheel or configured shortcut without leaving the seat. The steering rule follows the [PUBG 17.2 driver update](https://pubg.com/en/news/1713); the parked-only gate is Riftfall's rule.

Each wheel has its own condition indicator, in front-left/front-right and rear-left/rear-right order. White shows wear, orange means below half and a red slash means flat. A flat adds rolling resistance and pulls the vehicle toward that side. These are Riftfall handling and durability values.

Fuel starts at a seeded 25–85%. Boosting spends more; an empty tank still allows coasting and braking. Find a red gas can in a building at each settlement or in training at the garage and near the vehicle row. Stop inside or next to an upright vehicle, open Inventory and right-click the can in your pack (tap on touch). Hold still for 4 seconds. One can adds up to 50 percentage points; cancel, movement or taking damage interrupts without spending it. These are local balance values, not official PC timing.

Speed affects collision damage and knockback. Hitting a pedestrian slows the vehicle without reducing its durability. Hard impacts with obstacles can damage the vehicle. A hard impact or sustained turn at high speed can overturn the vehicle. Once it settles, press F to leave. Press F beside an empty overturned vehicle to right it when there is enough space.

By default a quick right click toggles ADS. Holding for 190 ms engages shoulder view until release. The Controls panel also offers separate buttons and the reverse tap/hold mapping. The right-handed avatar has a tighter left lean and a wider right lean, with a level horizon. Shoulder view keeps its normal framing and pose at walls. In hip and sight views, blocked equipment can tilt up or down depending on its size and available space. In first person, hip carry sits low at the right while shoulder aim raises the model without putting it over the reticle; direct sight view lines up at the center. In third person, the follow camera frames the head and upper body, makes room on narrow screens, and pulls in at walls without repeatedly switching perspectives. See [framing references and checks](docs/camera-framing.md).

The training ground displays the latest 768 surface marks for the match. Other modes retain up to 256 for 90 seconds. After reconnecting, only recent events are available to rebuild marks.

With the same loadout, stance and speed, ADS has the lowest kick and dispersion, shoulder view is intermediate and hip fire has the most. Movement widens the spread until the character comes to a stop. The shoulder and hip crosshairs reflect that change.

On level ground with the starting kit, forward movement tops out at 3 m/s, strafing at 2.4 m/s and backing up at 2.16 m/s before boosts. Hold Ctrl to walk at 1.6 m/s or Shift while moving forward to sprint. From a standing start, a 100 m sprint takes about 16.9 seconds with the starting kit and 16.2 seconds holstered. For a quick running crouch, briefly release W, tap C, hold W again and tap C to stand. A quick C, C and then W also works. In third person the chase camera follows the dip ahead of the body; first person keeps the effect in the low carry without moving the aim point. You retain steering and the usual speed limits.

## Verification

`pnpm test` runs deterministic gameplay, controls, bot, protocol and live socket tests. The [full-match bot sampler](docs/bot-matches.md) measures existing difficulty bands without changing bot behavior. For renderer options and checks, see [match frame pacing](docs/match-frame-pacing.md). `pnpm build` type-checks the workspace before building the client, offline manifest and server.

`node scripts/capture-descent.mjs [output-directory]` captures the real parachute rig, follow camera and HUD on a lightweight reference stage without loading the entire game world. It writes eight screenshots and a JSON file with the measured framing. Set `CHROME_PATH` to use a specific Chromium executable.

`pnpm playtest handling` checks the default tap and hold controls, crosshair changes, lean, recoil recovery and sprinting on the training ground.

`pnpm playtest equipment` checks tiered world pickups, carried equipment, drawing from both slots and animated reloads on the range.

`pnpm playtest walking-loot` checks moving through inventory transitions, collecting nearby items while walking and two quick X presses.

`pnpm playtest armory` checks the equipment preview, inventory artwork and a complete practice session at desktop and phone sizes. `pnpm playtest presets` checks per-model persistence across reloads, team loadout selection and practice inventory interactions. Run `node scripts/capture-kits.mjs` to regenerate the WebP inventory thumbnails after changing the Three.js models.

For browser checks, leave `pnpm dev` running in one terminal and run `pnpm playtest` from another. The browser suite needs Chrome at `/usr/bin/google-chrome`, a `CHROME` executable path, or a Playwright Chromium installation (`pnpm exec playwright install chromium`). It uses development-only state inspection. Set `GAME_URL` for a different development URL. Run individual cases with `pnpm playtest training`, `pnpm playtest driving`, `pnpm playtest graphics`, `pnpm playtest island`, `pnpm playtest foundry` or `pnpm playtest team`. Screenshots and WebM captures go under `playtest/`. Avoid editing game sources during tests since Vite will reload the page.

After building, run `pnpm test:offline` to install the production release in a fresh browser profile. The test closes its temporary server, disables network access and checks loading art and deployment on all four maps from fresh tabs.

`pnpm playtest rooms` checks live filters, invitations, host controls, readiness and lobby reconnects with two browsers and fills a 100-seat Duo lobby with 98 additional WebSocket clients. Use `node scripts/capture-maps.mjs` to regenerate the five map previews or append one or more IDs (`br`, `sanhok`, `tdm`, `foundry`, `training`) to render a subset.

`pnpm playtest tactical` exercises desktop and mobile map views, pin placement, anchored zoom, panning and marker removal. The live socket tests cover squad-only marker distribution and reconnects.

`pnpm playtest bridge` places a vehicle at the west approach, records a crossing with keyboard input, and tests diving and resurfacing below the bridge. It captures the view above and below the waterline. The simulation tests also drive both lanes around the coastal bypass and verify bot crossings.

`pnpm playtest glide` records a glide, dive, opening and alternating turns, checks the canvas on desktop and mobile, and follows the pilot until touchdown.

`pnpm playtest materials` starts the player at the Breakwater store entrance, opens the shutter using the interact action, walks inside, and captures the room on desktop and mobile. The architectural textures and normals are included in the offline build; their sources are listed in the environment credits below.

`pnpm playtest results` exercises a squad elimination, spectator controls, replay, live scoreboard, two-client forfeit and reconnect. It sets low health on downed squad members in a local match to reach elimination quickly. `pnpm test:traversal` launches an isolated client and uses keyboard and mouse input for movement and interruption checks. It places the player at the start of the obstacle course and the shoreline before verifying the actual movement and comparing canvas frames.

## Tree assets

The production build includes two WebP sheets for six trees, each with two profiles and an overhead view. The original high-density model files are not needed for install, build or play. The renderer layers the views over separate wind-animated branches and switches trunk geometry near the camera.

To regenerate the sheets, download the 1k glTF versions of [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) and [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) from Poly Haven. Put the original `*.gltf`, `*.bin` and `*_diff_1k.jpg` files together in a temporary folder outside the workspace. With Chrome or Playwright Chromium installed, run the following from the project root:

```sh
node scripts/bake-trees.mjs /path/to/source-folder fir
node scripts/bake-trees.mjs /path/to/source-folder pine
```

The bake uses a loopback-only server and Three.js. Run `pnpm build` followed by `pnpm test:offline` to verify all 18 views are present and have transparency.

## Contents and limits

- `packages/game`: shared world geometry, items, collision, combat, movement, bots, wire types and match lifecycle.
- `apps/client`: lobby, controls, WebGL renderer, sound, predicted networking and UI.
- `apps/server`: authoritative session owner, room matchmaking, player validation and HTTP host.
- See the [verified media inventory](docs/assets.md), [environment credits](apps/client/public/art/LICENSE.md), and [lobby credits](apps/client/public/lobby/CREDITS.md). The lobby helmet includes a **noncommercial** attribution license. Replace it before commercial distribution. Fonts ship locally through Fontsource.
- This is a stylized original game. Motion is procedural rather than motion-captured. The maps are compact and the multiplayer host is a single process, not a persistent global matchmaking service. The project has not been load-tested at internet scale.

### Island blue zone (Battle Royale)

The compact island closes in five minutes. The seeded final area can fall on a town approach or inland road, rather than always ending at the city center. See the [route and drop clearance audit](scripts/zone-route-audit.ts). The first white ring is announced
after 16 seconds. Each phase then waits, before moving the blue boundary toward the
next white ring. The minimap timer distinguishes announcement, wait and shrink.
The phase's base damage applies both while waiting and while shrinking.

| Phase | Wait | Shrink | Next radius (game m) | Base HP per second |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 41s | 47s | 300 | 0.75 |
| 2 | 14s | 17s | 205 | 1.25 |
| 3 | 14s | 17s | 138 | 2.5 |
| 4 | 14s | 18s | 90 | 4 |
| 5 | 14s | 13s | 57 | 6 |
| 6 | 11s | 10s | 33 | 8 |
| 7 | 7s | 11s | 17 | 11 |
| 8 | 5s | 10s | 7 | 15 |
| 9 | 5s | 16s | 0 | 18 |
| Closed | | | | 24 |

From the ninth second of continuous exposure, damage rises by 5 percentage
points of base damage per second, capped at 2.5× after 38 seconds. Reaching the
safe zone clears the exposure immediately; changing phases outside does not.
Healing and boost items can still finish if you survive the global zone
ticks. The smaller blue grenade field and underwater air remain independent.
The time-based mechanic follows the [PUBG PC 42.1 design](https://pubg.com/en/news/10280);
its Normal Match timing is proportionally shortened from 28:50 to 5:00.
Damage, radii and exposure thresholds are Riftfall tuning, not PUBG values.
