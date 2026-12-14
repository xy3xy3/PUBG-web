# Field sound cues

The new sound layers are synthesized in the browser from short envelopes and
shared noise, with no new audio download. The project does not extract or ship
PUBG recordings for this feature. The official PUBG content creation guideline
and terms were checked; we did not find an accompanying source pack licensed
for redistribution as another game's audio. Kenney Impact Sounds is an example
of a separately published CC0 pack, but it is not included in this change.

- Wet movement, grass, gravel, road concrete, room floorboards and metal decks
  use different footstep layers. Surface is derived at the character's feet,
  including height above ground. Crouching and crawling are quieter.
- The maintenance layers differ by weapon family. A utility draw is heard
  locally; a throw-ready pin and the separate fuse latch already broadcast.
  Cancelling a held, unarmed throwable sends the distinct return cue without
  consuming it. Once armed, the ordinary live-release behavior is not bypassed.
- Damage feedback distinguishes close-range, rifle and long-range categories,
  armor absorption and head hits. This is an audio cue, not a change to damage.
- Each new cue uses at most three short envelopes. There are no long delayed
  reload stages that keep playing after cancellation and no new audio payload
  beyond existing small event metadata.

## Monsoon Isle ambience and surface cues

Monsoon audio uses the same small synth and the same master, effects and
ambience controls as other maps. No game recordings, streamer audio, voices
or music are extracted or shipped. The quiet forest bed and irregular bird
cue are original ambience, not a claim that PUBG uses those exact sounds.

- A shallow channel and open coastline have different beds. Both fade away
  from nearby water and on high ground, rather than playing surf loudly in
  any low inland yard. The sounds do not represent players or vehicles.
- Rain follows the same match weather as the renderer. A real overhead
  surface or a vehicle softens it; going underwater quiets the forest and
  rain. Weather levels crossfade so that moving through a door stays smooth.
- The [PC audio team's developer letter](https://steamcommunity.com/games/578080/announcements/detail/2711680989604648300)
  explains why materials should be distinguishable. It is a design reference,
  not an asset source or a promise of equal in-game distances.
  [HuskyBleh's Sanhok video](https://www.youtube.com/watch?v=S_CAOrgqFOY)
  and [一米八的坤儿's Bootcamp video](https://www.bilibili.com/video/BV1nPf2BVEbc/)
  were indexed as comparison leads; speech, music and playback availability
  prevented treating them as clean measured references.

For footsteps, a real timber platform uses the wood cue even when its landing
is flush with the bank; sound below the span is based on the ground below it.
The same top-face check keeps exposed steel, stone, and masonry recognizable.
Wading uses a water cue; merely passing beside a stream does not. The dry
paths into unnamed countryside compounds use a gritty step instead of grass.
These corrections do not change footstep range, other maps, or game rules.
