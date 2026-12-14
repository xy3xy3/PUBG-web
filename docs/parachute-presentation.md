# Parachute presentation

The [official PUBG PC update showcase](https://www.youtube.com/watch?v=J0hwTM8fePg)
illustrates [spread freefall](https://www.youtube.com/watch?v=J0hwTM8fePg&t=74s),
[deep dive](https://www.youtube.com/watch?v=J0hwTM8fePg&t=150s),
and [canopy turn](https://www.youtube.com/watch?v=J0hwTM8fePg&t=48s).
The
[official canopy screenshot](https://www.pubg.com/en-asia/news/1346) is
a useful silhouette reference, not a source of camera angles or animation
timings. No PUBG assets or numerical animation curves are imported.

Riftfall keeps its existing flight inputs, trajectory, collision, deployment
thresholds, and landing rules. This change only updates presentation:

- Freefall blends an open, face-down glide toward a more compact dive.
- After opening, the pilot, lines and canopy turn together. Steering does
  not yank one hand or stretch one side of the canopy.
- The chase camera eases into the steering arc and the wider deployed
  framing. Mouse and touch look do not go through this steering filter.
  Touchdown transfers the actual flight heading as before.
