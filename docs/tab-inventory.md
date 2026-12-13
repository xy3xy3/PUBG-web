# Tab inventory layout

Reference: PUBG: BATTLEGROUNDS PC [Steam Update 20.1](https://steamcommunity.com/ogg/578080/announcements/detail/3328747612243445166) and the [Inventory UI notes in Update 30.2](https://pubg.com/en/news/7494). The in-game reference separates nearby items from the carried inventory, puts the character and worn gear between the item lists and the loadout, and shows primary weapon attachments together. The update is a Riftfall layout, not a copy of the artwork or new PUBG loot rules.

Regression checklist: open and close inventory with Tab, take nearby items with right-click or the existing quick-pickup key, split a stack, drag a compatible attachment onto a slot, and restore a collapsed source and each list's scroll position after an inventory update. On touch, verify taps and the quantity picker without requiring a mouse or dragging.

## Pickup pacing

On a 30 Hz game clock, loose items (world spawns or dropped items) take 2 ticks after F (about 67 ms), 4 ticks after a drag (about 133 ms), and 6 ticks after a context-menu or touch action (about 200 ms). Inside a death cache or care package, explicit item selections take 4 ticks whether triggered by right-click, drag, touch or the inventory's quick-pickup key. These are Riftfall presets, not measured official PUBG timings or internet round-trip times. Existing automatic pickup is a different feature. Manual pickups do not interrupt movement; the simulation checks the item again from the player's new position when the transfer comes due and only then plays the pickup effect and the brief hand animation. F on a closed cache still opens its contents, without taking anything automatically.

The full-body portrait is built from the game's own mesh in an offline WebP atlas. Each currently worn helmet, armor and backpack level selects a layer. No additional in-match WebGL renderer is needed. Narrow screens use separate scroll areas rather than squeezing the desktop grid. The [44.1 official update](https://pubg.com/en/news/11338) is a reference for rechecking interaction distance, not for the timings or proof that mechanisms are identical.
