# Land and glider response

Powered road speeds on flat pavement (km/h):

| Riftfall vehicle | Normal | Boost |
| --- | ---: | ---: |
| Jeep | 95 | 107 |
| Sedan | 105 | 130 |
| Sports coupe | 120 | 150 |
| Motorcycle | 115 | 141 |
| Buggy | 90 | 110 |

These are Riftfall balance targets, not measurements from a single version
of another game. The [land vehicle guide](https://pubg.com/en/game-info/vehicles/land)
does not give separate normal and boost speeds. The buggy has a lower
custom cap for these roads. Release boost to ease back to cruising speed;
an unattended vehicle can still coast downhill.

All five keep the same speed limits and progressive launch. Between 3 and 14 m/s,
the simulation tapers positive acceleration to 45% of the surplus left
after drag, uphill grade and tire resistance. Near the cap it eases off
further without making the last few km/h unreachable. Coasting, braking,
reverse, and insufficient power on steep grades do not get this adjustment.

Time from rest on the level bridge road, before → after (seconds).
These are Riftfall simulation runs at 30 Hz with intact tires, not PUBG measurements.

| Vehicle and input | To 60 km/h | To 90% of cap | To cap |
| --- | ---: | ---: | ---: |
| Jeep, normal | 2.43 → 3.47 | 3.57 → 5.93 | 4.20 → 7.73 |
| Sports coupe, boost | 1.23 → 1.70 | 3.07 → 5.77 | 4.27 → 8.47 |
| Motorcycle, boost | 1.07 → 1.50 | 2.27 → 4.87 | 2.70 → 7.20 |

At speed the road wheels have less steering authority. Steering builds up,
takes time to reverse, and eases toward neutral on release. The limit and
damping are shared by local prediction, fixed-step simulation, and all
players. Severe sustained cornering can still tip an unstable vehicle;
impact and terrain collision rules, braking, fuel, and tire damage retain
their separate handling. The bike also builds speed and steering more softly
while preserving pedal cadence. The motorboat and raft are unchanged.

The motor glider builds runway thrust with throttle, uses delayed wheel
steer on the ground and banks into turns in the air. Faster flight produces
a larger turn radius at the same input. Existing in-game liftoff speeds and
throttle controls, landing and collision rules remain. The BR transport
plane is unchanged.

[PC Update 34.1](https://pubg.com/en/news/8170?category=patch_notes) treats
initial acceleration, speed caps and surface grip separately. The official
[Motor Glider notes](https://store.steampowered.com/news/posts/?appids=578080&enddate=1579076036&feed=steam_community_announcements)
describe banking and throttle controls. They are behavior references, not
sources for this project's specific acceleration and steering curves.

## Short reference: dismount, coast, and parking

The supplied vehicle clip demonstrates dismounting near an indicated 60 km/h
with substantial HP loss, slowing for a short rise, ignition cut during an
early tip, and a bicycle's separate Space hop and S brake. It does not
establish zero-damage dismounts, automatic recovery from fully overturned
chassis, or a universal distance cutoff for sound.

For road motors, Z cuts or restarts the engine without locking the wheels.
J parks with the handbrake, and Space is the momentary brake on cars. A cut
engine drops the motor audio but leaves tire noise while the vehicle rolls.
These are Riftfall gameplay controls and calibration, not real driving guidance.

## Long reference: launch, seat return, and recovering a tip

- On road cars, tap Z to cut the motor while keeping momentum and steering.
  Tap Z again or hold forward for about 0.25 seconds to restart. Z release,
  a countdown, or crossing a speed threshold does not restart it. If you
  were already holding forward when you cut power, release it before
  asking for power again. The delay is local tuning that keeps a tap of
  W assigned to the driver seat from starting the engine. See the
  [PUBG PC 4.2 vehicle engine notes](https://pubg.com/zh-cn/news/4631) for the
  original restart inputs, not an exact hold time.
- On supported four-wheel cars, hold W + Shift + Space at a stop, then
  release Space while holding the first two. This builds one short
  acceleration boost, uses fuel, and never changes the speed cap. It
  cannot be carried across occupants, a power cut, or a hard contact.
  The supplied clip compares ordinary W against runs with Shift, so its
  speed difference is not an isolated measurement of the boost. Reverse
  and forward transitions still cross zero and walls don't award speed.
- A newly vacated seat has a one-second return lock for that rider only.
  Other open seats work as before. A blocked key tap is not queued, and
  leaving the car clears the lock. The seat HUD marks locked returns.
- There are two short windows for recovering a virtual four-wheel car
  early in a rollover or while it is propped on its side. Holding the
  appropriate pedal and steering input eases the chassis upright only
  if there is room, the driver has power, and the supporting wheels are
  usable. It never moves a wreck off its roof or refunds collision damage.
  The independent early Z engine cut is still available. Slanting across
  an island incline reduces uphill grade via the existing wheel/terrain
  geometry, not a special speed reward.
- The original Jeep and sedan body models now distinguish opaque
  pillars, roof and side panels from transparent openings for in-game
  contacts, without shrinking the motion or repair collision bounds.

## In-game contact

The road contact score scales along a custom arcade ramp: a centered hit
takes about 70 of 100 HP near 20 km/h and can use the whole bar around
25 km/h. At the outside edge the same contact spends far less HP.
Team and spawn protection still apply, and a single overlap cannot apply
damage twice. This is Riftfall scoring, not an official PUBG threshold.
