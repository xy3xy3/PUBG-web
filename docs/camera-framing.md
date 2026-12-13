# Character and view framing

Riftfall's character meshes, materials and animations remain original. We use public PUBG: BATTLEGROUNDS PC images as visual references only; no screenshots or game assets are included in the browser build.

- [Official Animation Refresh](https://pubg.com/en-asia/news/307): its in-game TPP comparison shows the character below and to the left of the aim direction, usually with head, shoulders and pack in frame. Its FPP comparison also shows how the visible portion of the weapon and hands changes with movement and reload without implying a gameplay timing change. The clips are versioned examples, not hidden camera constants.
- [Official Steam gallery](https://store.steampowered.com/app/578080/PUBG_BATTLEGROUNDS/): use the two first-person gallery views to check how the held item enters from the lower part of the screen, leaving the center and horizon readable. The promotional third-person angles are useful for silhouette, not for estimating in-game camera coordinates.
- The [44.2 PC Playgrounds screenshot](https://wstatic-prod-boc.krafton.com/common/news/20261125/1nkYt7tz.jpg) is a second wide-frame silhouette check. It shows an editor interface rather than a Battle Royale match.
- [Official Basic Training, Update 42.2](https://pubg.com/en/news/10459): outfit layering reference only. Its welcome image is a splash screen, not a shot from the gameplay camera.
- Compare like for like: standing or moving, relaxed weapon or shoulder aim, same handedness, and same aspect ratio. A cropped or cinematic screenshot cannot establish FOV, world dimensions, animation timing, or a camera height.

## Local verification

Use the Breakwater training map and the same standing position, look direction and kit before/after. Check hip, shoulder and ADS with V switching between personal perspectives. Verify a close window from both camera shoulders, then repeat in crouch and prone. `pnpm playtest shoulder-cover` runs the browser cover check. `node --import tsx --test apps/client/test/{fieldWear,fppFraming,thirdPerson,headClearance}.test.ts` runs the local model, framing and clearance assertions. Check the vertical phone layout separately rather than cropping desktop footage. Collision dimensions, projectile state and actor visibility for other players are independent of camera framing.
