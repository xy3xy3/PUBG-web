# Parachute presentation

The [official PUBG PC update showcase](https://www.youtube.com/watch?v=J0hwTM8fePg)
illustrates [spread freefall](https://www.youtube.com/watch?v=J0hwTM8fePg&t=74s),
[deep dive](https://www.youtube.com/watch?v=J0hwTM8fePg&t=150s),
and [canopy turn](https://www.youtube.com/watch?v=J0hwTM8fePg&t=48s).
The
[official canopy screenshot](https://www.pubg.com/en-asia/news/1346) is
a useful silhouette reference, not a source of camera angles or animation
timings. No PUBG assets or numerical animation curves are imported.

Riftfall keeps its existing deployment, collision and landing rules.
Presentation and steering are separate:

- Freefall blends an open, face-down glide toward a more compact dive.
  The hands are open in freefall and grip the risers after deployment.
  [Spread hands](https://steamcommunity.com/sharedfiles/filedetails/?id=1750558099)
  and a [recent head-down pose](https://steamcommunity.com/sharedfiles/filedetails/?id=3561502569)
  are silhouette references, not source artwork or joint data.
- After opening, the pilot, lines and canopy turn together. Steering does
  not yank one hand or stretch one side of the canopy.
- The chase camera eases into the steering arc and the wider deployed
  framing. Mouse and touch look do not go through this steering filter.
  Touchdown transfers the actual flight heading as before.


## Steering and observation

- With the canopy fully open and away from the ground, sustained A/D steering
  reaches 120°/s in Riftfall (previously about 75°/s). The slow glide mode
  retains a gentler turn. The canopy starts answering steer input during
  inflation and retains heading authority close to the ground; the sink and
  flare rules remain separate. A short keyboard tap that starts and ends
  between simulation ticks gets one steering sample. Releasing the input
  reduces steering overrun; unlike free look, steering changes the actual
  horizontal trajectory.
- The local chase view uses the latest simulated canopy turn without waiting
  for the avatar interpolation. Remote pilot transforms still interpolate,
  and the camera does not feed back into controls.
- Hold Alt and look around, or drag the eye button on touch screens during
  the drop. The view can tilt up to see the canopy, and letting go returns
  by the shortest horizontal arc. Looking around does not change pitch or
  yaw sent to the simulation.
- [PC footage](https://www.youtube.com/watch?v=giCBu7Yr09k&t=162s) shows
  A/D steering on the open canopy. It is not the source of the numerical
  turn rates above.

Online packet compaction keeps a live canopy's steering-direction and release
edges when reducing a small input backlog, within the existing queue cap.
Both local simulation and online prediction carry the final steering offset
through landing or chute release without applying it twice.
