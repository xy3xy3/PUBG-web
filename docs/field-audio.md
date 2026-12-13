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
