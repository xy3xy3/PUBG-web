# Match frame pacing

Team play and free-for-all both run on Switchyard or Foundry. The
parachute mode runs on the first island (now Erangel). The renderer still aims, draws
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

## Dynamic resolution (optional)

Settings → Graphics → **Dynamic resolution** is off by default. In any
match the manual percentage remains the ceiling. The controller reduces
3D width and height in 10% steps down to 70% of that ceiling, never
below the 40% slider minimum. At a 100% setting the minimum therefore
uses 49% of the original 3D pixels, not 49% of the total frame time.
The canvas CSS size, field of view, HUD, input and simulation are unchanged.
Open Graphics in a match to inspect the current 3D buffer size.

A 1.5 s sample below 84% of target takes one step down. Four consecutive
windows at or above 96% restore one step. The 90 FPS cap initially targets
60 until eight draw intervals faster than 80 FPS show headroom. This
avoids treating a stable 60 Hz screen as persistent overload. Paused or
covered views and long gaps reset sampling. The browser cannot tell if
a missed frame was caused by GPU work, JavaScript or the display itself;
leave this off for fixed sharpness or use a lower frame limit on slow
screens. Profile on the target device before claiming an FPS improvement.

**Decorative motion** follows the OS reduced-motion preference, including
changes while the page is open, unless explicitly set to Reduced or Full
motion. Reduced keeps the lobby portrait and equipment preview still until
an asset loads, a resize occurs or the preview is manipulated. It holds
the danger border steady instead of pulsing. The warning stays visible;
match movement, camera, aiming and touch gestures are unchanged.
