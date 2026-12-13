# Melee and mountain cuts

- Slot 4 starts empty on every spawn. Pick up a frying pan, crowbar or pickaxe from the training racks or match loot, then use slot 4 to select it. If slot 4 is empty, select it or holster to use empty hands. Left click punches; right click kicks. Equipped tools use left click. These controls do not override swimming, flight or mounted controls.
- Starting presets save no fourth-slot item. The retired `blade` ID is ignored rather than granting a replacement. This leaves valid primary and secondary selections unchanged.
- In the parachute battle royale only, a confirmed pickaxe contact on diggable ground or a nearby in-game frag event can deform a small area. This is a game rule, not a physics simulation of a real tool or explosive.
- Cuts are confined to open high ground away from roads, water, settlements, solid objects and nearby vehicles. The affected radius is 3.2 world units; depths are capped at 0.72 even with repeat strikes. Each match can hold 48 cuts, and distinct cuts cannot overlap. Normal damage and map objects are unchanged.
- The host owns the height updates; a predicted swing is visual feedback only until confirmed. The modified ground is used for footing, contact, loose drops and vehicle surface sampling. Edits do not affect other maps, rooms or a new match.
