# Match frame pacing

Team play and free-for-all both run on Switchyard or Foundry. The
parachute mode runs on Skeld Island. The renderer still aims, draws
the crosshair and updates the camera each rendered frame.

On foot, grass and rock detail follow the observed player's position
rather than the orbiting camera. This prevents an idle turn from
rebuilding scenery in nearby cells. The camera still controls the view and
visibility. Movement, chase views that are not on foot, quality changes,
and entry from the air still refresh relevant scene detail.

Use the FPS and **P95** frame-interval readouts together. FPS is an average
over browser animation-frame intervals. P95 describes the slow end of
those intervals, not multiplayer ping or a GPU presentation timestamp.
To compare fixes, use the same device, graphics preset, resolution and
camera path. Test turning from a fixed spot, movement across scenery cells,
and the plane → parachute → ground transition. A headless software-rendered
run can check correctness and count duplicate work, not predict a player's FPS.
