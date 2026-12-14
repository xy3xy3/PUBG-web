# Bot parachute approach

BR bots used to cross most of the ground distance during freefall, then
spend the last part of the descent above the same patch of ground with
little horizontal motion. A full jump-distance check could miss that.

Bot freefall now aims for a point to one side of the chosen landing
approach. Canopy control takes the remaining leg, banks toward the
approach, and eases the forward input as altitude and distance run down.
The normal altitude-triggered automatic opening, canopy simulation, and
collision rules are shared with human players and are unchanged. Bot
headings change gradually, including on early manual canopy deployment.

The starting flight, squad follow, rally markers, safe landing spot
search and normal pickup rules still apply. Bots do not receive equipment
in the air. The regression suite checks actual movement after the canopy
is open, sustained movement over the final 12 m, reduced speed at contact,
loot access and a human-led drop.
