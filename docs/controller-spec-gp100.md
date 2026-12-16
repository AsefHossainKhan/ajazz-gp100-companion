# AJAZZ GP100 (plain): controller spec

For the later GP100 profile (PLAN step 7). There is less detail here than for the NS: one good English text manual, plus marketing listings.
Research done 2026-12-15. Confidence marks as in `controller-spec-gp100ns.md`: **C** confirmed, **L** likely, **G** guess.

> **How it differs from the GP100 NS** (all **C** unless marked):
> - **2 paddles (M1, M2)**, not 4. [M-GP100], [AE-GP100]
> - **One "M" key** does the jobs that the NS's Settings and Macro keys do (turbo, vibration, RGB, macro). There is no separate Settings or Screenshot key; on a Switch, pressing **M twice** acts as Capture. [M-GP100]
> - **800 mAh** battery (NS: 1200 mAh). [M-GP100], [AE-GP100]
> - Different light colours: dongle/X-INPUT red, NS-on-PC blue, D-INPUT red+blue; Switch pairing uses a white flash. [M-GP100]
> - Swappable ABXY caps (Xbox ↔ Switch layout) and an AB/XY value swap. **L** [AE-GP100]
> - It had a phone app (**GameMacro**, over BT) and PC firmware tools. [M-GP100]

---

## 1. Physical layout

The manual has diagrams but no text callouts we could read, so this layout comes from the button list and the listing. **L** overall.

| Control | Notes | Conf. | Source |
|---|---|---|---|
| D-pad, A/B/X/Y, LB(L1)/RB(R1), LT(ZL)/RT(ZR), L3, R3 | Xbox-style asymmetric layout. "7-layer 8-way" D-pad | C (buttons), L (layout) | [M-GP100], [AE-GP100] |
| View (−), HOME, Menu (+) | Top row, as on the NS. HOME = power/pairing; status lights near it | C (buttons), L (position) | [M-GP100] |
| **M** key | Function key for all combos. Position not stated; probably the small key low in the centre, like the NS | C (exists), G (position) | [M-GP100] |
| M1, M2 | Back paddles. Which hand holds M1 isn't stated; by analogy with the NS, M1 = left, M2 = right | C (exist), G (sides) | [M-GP100] |
| Mode switch (back) | NS / BT / Dongle | C | [M-GP100] |
| Trigger switches | Long travel (analog 1–255) / short travel (instant 255), with vibration feedback on the trigger | C | [M-GP100] |
| Reset hole | Pin reset | C | [M-GP100] |
| USB-C | Charging, wired, firmware | C | [M-GP100] |
| RGB | Both sides, 4 × 1615 RGB LEDs per side | C | [M-GP100] |
| Status LEDs | "Four LED status indicators: Red/White/Green/Blue" (Switch player lights) | C | [M-GP100] |
| Charging | USB-C or a charging dock (the "GP100 Set", GP100S, includes one); also "supports charging via the Switch dock" | C | [M-GP100], [SHOP] |

Total: "18 functional buttons" (D-pad ×4, ABXY, L, R, ZL, ZR, L3, R3, View, HOME, Menu, M) + M1, M2. **C** [M-GP100]

---

## 2. Connection modes

| Mode | Steps | Shows up as | Conf. | Source |
|---|---|---|---|---|
| NS (Switch) | Switch → NS; asleep, hold HOME 3 s → **white** LED flashes fast; Switch pairing screen. Or plug the cable into the Switch, press a key, unplug: it reconnects over BT. Up to 4 pads; Switch-assigned player LED stays on | Pro Controller | C | [M-GP100] |
| BT | Switch → BT; asleep, hold HOME 3 s → **blue** flashes fast → pair "XBOX Wireless Controller" → steady blue | "XBOX Wireless Controller" | C | [M-GP100] |
| Dongle (2.4G) | Switch → Dongle; asleep, hold HOME 3 s → **red** flashes fast; hold the dongle's "Pairing" button 3 s → dongle green flashes → both steady (dongle green, pad red) | X-INPUT "XBOX Wireless Controller" (needs Xbox 360 driver) | C | [M-GP100] |
| Wired | USB-C | "XBOX Wireless Controller", X-INPUT | C | [M-GP100] |
| Input mode switch | Hold **+ / −** for **3 s**: X-INPUT (red) → NS (blue) → D-INPUT (red + blue). Works wired and wireless | – | C (keys and lights), L (cycle order) | [M-GP100] |

Pairing timeout 60 s → sleep; idle 5 min → sleep. **C** [M-GP100]
Polling 1000 Hz wired/2.4G; BT 5.3. **C** [AE-GP100]
VID/PID: not published. X-INPUT is probably `045E:028E` like the NS. **G**

---

## 3. Button combos (all on the M key)

| Function | Input | Notes | Conf. | Source |
|---|---|---|---|---|
| Rapid fire | Hold **M** + A/B/X/Y/L1/R1/ZL/ZR | Repeat to cycle manual turbo → auto turbo → single shot | C | [M-GP100] |
| Cancel rapid fire | Repeat on that key, or **hold M 5 s** (all keys) | – | C | [M-GP100] |
| Rapid-fire rate | **M + RS up/down** | Fast / medium / slow; default medium | C | [M-GP100] |
| Vibration | **M + LS up/down** (hold M under 5 s) | 100 / 60 / 30 / 0 %; default 60 %. On a Switch, use its own vibration setting | C | [M-GP100] |
| Paddle map / macro | Connected; **hold M + M1** → left RGB slow white flash → press button(s) → **press M1 again** → RGB flashes once = saved. Same for M2 | One key = mapping; several keys = macro played back with the original timing; up to **16** inputs. Mappable: D-pad, A/B/X/Y, L1, R1, ZL, ZR, −, +, stick directions | C | [M-GP100] |
| Clear paddle | Repeat the mapping steps with no button (manual text is garbled) | Survives power-off; a reset clears it | L | [M-GP100] |
| RGB mode | Tap **M + R3** | Cycles modes 1→2→3→4 | C | [M-GP100] |
| RGB modes | 1 Rainbow (default); 2 "Lightning" (press **L3 + R3 together** to change colour); 3 Multi-colour cycling breathing; 4 single-colour (L3 + R3 changes colour) | Not adjustable while on the dock | C | [M-GP100] |
| RGB brightness | M + LS **right = decrease**, M + LS **left = increase**; 25/50/75/100 % | **Opposite of the NS manual** (NS: left = dimmer). Possibly a manual error | C (as printed), G (real direction) | [M-GP100] |
| RGB off/on | **Hold M + R3 5 s** | Survives power-off | C | [M-GP100] |
| Sleep | Hold **HOME 5 s** | Auto sleep 5 min idle | C | [M-GP100] |
| Calibration | Asleep: **L3 + R1** → red/green alternate → 2 full stick circles, triggers fully ×2 → lay flat, press **A** → gyro calibration (blue flash) → sleeps | – | C | [M-GP100] |
| Lock mode | Asleep: hold **L3 + R3 + M 3 s** → all lights flash, then off; charge once by cable to unlock; resets to X-INPUT | – | C | [M-GP100] |
| Reset | Reset hole | Clears turbo, paddles, RGB, vibration to defaults | C | [M-GP100] |
| Firmware update | Cable, hold **HOME + X + Y 3 s** (PC tool `GDF-G560637_74A7_V1.0_250110.exe`) | **The app must never do this.** Listed only so it can warn | C | [M-GP100] |
| Screenshot (Switch) | Press **M twice** | – | C | [M-GP100] |

---

## 4. Lights, battery, power

| Item | Value | Conf. | Source |
|---|---|---|---|
| Charging (off) | Steady red; off when full | C | [M-GP100] |
| Charging while connected | Slow red flash; off when full | C | [M-GP100] |
| Low battery | Fast red flash (< 3.5 V) | C | [M-GP100] |
| Wake / reconnect | White + green "flowing" flash; any key except L3, R3, M1, M2, trigger switch | C | [M-GP100] |
| Battery | 800 mAh | C | [M-GP100], [AE-GP100] |
| Charging | 5 V, 390 mA, ≈ 3 h | C | [M-GP100] |
| Operating current | 290 mA max (motors + RGB maximum) | C | [M-GP100] |
| Use time | ≈ 6–8 h | C | [M-GP100] |
| Range | 10 m | C | [M-GP100] |
| Sleep current | < 20 µA; pairing < 45 mA | C | [M-GP100] |
| Size / weight | 156 × 106 × 59 mm, 256 g | L | [AE-GP100] |

---

## 5. GP100 PS (brief)

A separate PlayStation model: **wired + Bluetooth** only (no 2.4G), for **PS4 and PC**. 1200 mAh, touchpad, built-in speaker, 3.5 mm jack, Hall sticks, linear triggers, 6-axis gyro, **2 back buttons (M1/M2)**, turbo key, sleep after 5 min, ≈159 × 110 × 66 mm. Pairing: hold **PS + Share** until the light bar flashes fast. **L** (marketing-derived page [AE-PS]). Out of scope for the app (no profile planned).

---

## 5b. Layout from product photos (2026-12-16, step 7)

Public retail photos (white and black "Galaxy" units), used only as a layout reference for the app's original drawing. **L** unless marked.

- Front: inset face panel; top row of three pill keys (−, HOME, +), no ring round HOME; cross D-pad lower left, right stick lower right.
- A small column of status lights between the D-pad and the right stick, and a round key below them, which is probably the **M** key (**G**).
- RGB stripes run down the inner edge of each grip.
- Back: two hexagonal back keys on the grips; a labelled photo puts **M1 under the left hand, M2 under the right**. Two upright trigger
  switches under a label plate; a small horizontal slider (mode switch) in the middle with a pinhole below it (probably the reset hole, **G**).
- Photos don't show the mode switch's position order.

## 6. Open questions

1. Where the M key sits, and which hand holds M1/M2. (Photos suggest: M low in the centre; M1 left, M2 right. See 5b.)
2. The real RGB brightness direction (the manual contradicts the NS manual).
3. The exact step to clear a paddle (the manual text is garbled).
4. VID/PID in each mode (needs a GP100 to probe).

---

## Sources

| Tag | Source |
|---|---|
| [M-GP100] | AJAZZ GP100 Handle Gamepad User Manual (text), manuals.plus, published 2025-08-11: <https://manuals.plus/ajazz/gp100-handle-gamepad-manual> |
| [AE-GP100] | manuals.plus page built from the AliExpress GP100 listing (specs, marketing): <https://manuals.plus/ae/1005009613660573> |
| [AE-PS] | manuals.plus page for the AJAZZ GP100 PS listing: <https://manuals.plus/ae/1005012417566568> |
| [SHOP] | Retail listing "Ajazz GP100 Set (GP100S-B)" with charging dock: <https://jabko.ua/product/bezdrotovyi-geimpad-z-dok-stantsiieyu-ajazz-gp100-set-gp100s-b-black> (title only, from search results) |
