# Sprint and crouch-step movement

On-foot sprint hides the idle reticle and close-cover cue while the
held item is lowered. Releasing the sprint binding restores the reticle
even when the avatar is still coasting; a release and re-press within the
same browser frame are preserved in order on successive input ticks.
Physical Shift still controls breath focus independently, and does not
create a false focus hold.

A standing, on-foot character who keeps sprinting can fire ordinary
ranged equipment from the hip. Sprinting multiplies its normal moving hip
spread by 2.25, and the widened reticle is visible while the trigger is
held. It does not bypass the ordinary ammo, firing cadence, or obstruction
rules, and does not add a way to reload, fire a utility item, or start a
new melee action through the sprint-only branch.

W → C → C → W can preserve existing forward momentum through a short
crouch-and-rise. Initial forward deceleration is softer after releasing
a sprint so the first crouch can catch the remaining momentum. The
second crouch edge, when it really changes the stance, holds that
momentum briefly instead of adding an impulse. Each toggle keeps its
own pose even when the browser delivers both presses before one game
tick. The pair window is 0.26 s while sufficient forward speed remains.
Reversing, strafing, blocked stance changes, and non-ground movement
do not reuse the pair.

At 30 Hz on flat training ground, a standing sprint of about 5.96 scene
metres/s stopped in 1.10 scene metres; an ordinary jog still stopped
in 0.27. With two neutral ticks before C, three ticks crouched, a C to
rise and one further neutral tick, the player retained about 4.38 m/s
before re-applying W. These figures describe a reproducible local test,
not every input cadence, grade, or loadout.

[The official Animation Refresh](https://pubg.com/en/news/1565) is the
visual reference for the lower sprint carry and weight transfer. The
numeric timing, sprint fire support, and crouch-step tuning are game design
choices here, not measurements of PUBG's current PC gameplay rules.
