# Vehicle cargo

Open Tab in a supported vehicle, or from behind one that has stopped. Drag carried supplies to the trunk, or select the deposit control and pick an item. Use the normal pickup controls to take cargo. On a seated desktop player, Ctrl-drag lets you enter the exact stack quantity (starts at half); Alt-right-click pulls half of the selected trunk stack back into inventory. For odd counts the half rounds down, and a single item still transfers one when it fits. A ground drop is separate: it puts the item outside the vehicle on the road or other reachable surface, and keeps it in inventory when no safe placement is available.

| Local vehicle | Trunk capacity |
| --- | ---: |
| Jeep | 250 |
| Sedan | 150 |
| Coupe | 120 |
| Buggy | None |

These are Riftfall inventory units. The design references PUBG PC [22.1 (UAZ)](https://pubg.com/zh-cn/news/4553), [34.1 (sedan and sports-car trunks)](https://pubg.com/en/news/8170), and [44.1 (Coupe RB)](https://pubg.com/en/news/11338). The sedan capacity and individual equipment weights are local tuning.

Occupants share the vehicle's cargo. The host checks access and capacity and commits a whole transfer only if it fits; simultaneous requests cannot duplicate items. When a vehicle is destroyed its stored cargo is lost. A fresh match starts with empty trunks.
