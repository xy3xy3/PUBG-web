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

The road fleet builds drive progressively at low speed. The available
surplus drive ramps up; the underlying effort needed to overcome road
grade and flat-tire resistance is not removed. If a slope or a damaged
setup did not have enough drive before, the softer throttle does not add
a hill-climb assist.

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

## In-game contact

The road contact score scales along a custom arcade ramp: a centered hit
takes about 70 of 100 HP near 20 km/h and can use the whole bar around
25 km/h. At the outside edge the same contact spends far less HP.
Team and spawn protection still apply, and a single overlap cannot apply
damage twice. This is Riftfall scoring, not an official PUBG threshold.
