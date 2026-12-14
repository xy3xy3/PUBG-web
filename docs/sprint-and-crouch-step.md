# Sprint and crouch-step movement

On-foot sprint tucks away both the reticle and the close-cover cue. This is
based on actual on-foot motion, not the physical Shift key. The existing
first- and third-person low-carry animation responds to speed. A short
straight-line sprint release retains forward momentum while it decays;
moving sideways, reversing, aiming, or leaving the ground ends that carry.
Normal walking and jogging stops are not slowed. A level training-ground
30 Hz run at full sprint stopped in about 0.76 scene metres, with the
reticle visible again on the fourth tick after letting go (about 0.13 s).

W → C → C → W can preserve existing forward momentum through a short
crouch-and-rise. Each accepted crouch toggle keeps its own pose even when
the browser delivers two presses before one game tick. The pair window
is 0.26 s while sufficient forward speed remains. It can soften braking,
not add speed. A lateral or backward input, an obstruction, an active task,
or entering a non-ground movement mode still uses the ordinary controls
and collision rules.

[The official Animation Refresh](https://pubg.com/en/news/1565) is the visual
reference for the low-carry sprint and weight transfer. The observed
behavior of the ordinary reticle is visible in the refreshed TPP clip.
The numeric timing and the crouch-step tuning above belong to this project,
not to PUBG's published movement rules.
