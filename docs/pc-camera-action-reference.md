# PC camera and parachute reference

Riftfall uses original game animation and geometry. These sources are
for behavior and framing, not for assets or exact measurements.

- [KRAFTON: TPP Aim Camera Position](https://www.youtube.com/watch?v=DEwHxojgcpk&t=106s)
  presents a remembered aiming shoulder at 1:06 and demonstrates moving between
  third-person poses and the scoped view at 1:08–1:22. Riftfall preserves
  the old fixed-side and follow-lean settings and adds two opt-in settings:
  a remembered third-person peek or a remembered third-person shoulder view.
  Neutral posture, scoped view and manual FPP don't overwrite the stored side.
  The state resets with a change of observed character.
- [KRAFTON's PC perspective guide](https://support.pubg.com/hc/en-us/articles/115004198834-How-to-play-PUBG)
  lists V as the perspective control within a TPP match. The option above
  changes presentation only: no new input protocol or changes to character,
  wall, window, physical eye or gameplay contact constraints.
- [Q/E reference with keyboard camera](https://www.youtube.com/watch?v=aBfF5rK6CFw&t=82s)
  is useful for press / release and window behavior, not an exact skeletal
  angle reference: that section is mainly first person.
- [KRAFTON: Parachute Overhaul](https://www.youtube.com/watch?v=J0hwTM8fePg&t=48s)
  shows canopy turn and rider sway around 0:48–0:56, open-limb glide around
  1:04–1:14 and a head-down dive around 2:30. The public previews cover
  posture but are too sparse to measure a transition duration. The
  [official parachute guide](https://support.pubg.com/hc/en-us/articles/115004171393-Parachute-System)
  distinguishes a freefall sprint dive from faster descent under canopy,
  and distinguishes slower landings from roll recovery at faster speeds.

[2026 PC gameplay reference](https://www.youtube.com/watch?v=giCBu7Yr09k&t=146s):
2:26–2:34 provides a more recent sprint-dive example, and 2:42–2:48 shows
small canopy corrections followed by a rooftop landing. The upload's
description corrects the peak readout to 234 km/h. That is a comparison
point for a speed readout, not a source for the island's descent height,
acceleration, steering or roll timings.

## Practice-window movement

[Window-jump reference](https://www.youtube.com/watch?v=aTNWavRnlNM&t=145s)
shows separating jump from vault (2:25), then using the top of the jump
and varying the approach distance (3:05–3:25). Riftfall's independent
jump now supports this on compatible training and arena sills.
It checks the opening at the sill before drawing the feet up; staying
there, continuing through or backing away follows the player's input.
Jumping too soon, hitting a jamb or trying a tall blocked sill still
fails. Independent vault remains the separate assisted action. Existing
shared-key rules and normal jump height are unchanged. The reference
frames indicate timing, not the game's exact distance thresholds.
