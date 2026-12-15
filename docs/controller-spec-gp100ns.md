# AJAZZ GP100 NS: controller spec

The source of truth for the GP100 NS profile (`profiles/gp100ns.json`) and every walkthrough in the app.
Research done 2026-12-15 (step 1 of `docs/PLAN.md`).

**Confidence marks** (on every fact):

- **C**: confirmed. The NS manual says it plainly, or a clear photo of a GP100 NS shows it.
- **L**: likely. The NS manual is blurry here and the reading is backed by a second source (the Chinese text of the same manual, the plain-GP100 manual, or a review), or the fact comes from the plain-GP100 manual and fits everything in the NS manual.
- **G**: guess. One weak or indirect source, or an inference. The owner must check it on the controller.

Source tags such as `[M-EN]` are listed in [Sources](#sources).

> **Hardware note (from PLAN.md, probed by the owner):** the controller has no writable settings channel. Every setting below is made **on the controller** with button combos. Never write to the dongle's `1A34:F517` "Receiver Update" interface.

Equipment layout: see the diagram on English page 6 of the official manual ([manuals.plus copy](https://manuals.plus/m/6a7593c17f54158ca1862d5f9486ab797c92df5c636659446800773b787508ab)).

---

## 1. Physical layout

The layout is Xbox-style and asymmetric: the left stick is above the D-pad, and ABXY is above the right stick.
Seen from the front, "left" and "right" mean the player's left and right.

### 1.1 Face (front)

| Control | Position | Label in manual | Conf. | Source |
|---|---|---|---|---|
| Left stick (LS / L3 click) | Upper left | "L3" | C | [M-EN] diagram, [R-CUBIQ] photos |
| D-pad | Lower left. Swappable cap: disc ("rotary 8-way") or a classic cross, both in the box | "Directional Pad" | C | [M-EN], [R-CUBIQ], [AE-NS] |
| Right stick (RS / R3 click) | Lower right | "R3" | C | [M-EN] |
| A / B / X / Y | Upper right, diamond: Y top, X left, B right, A bottom | "ABXY button" | C | [M-EN], [R-CUBIQ] photos |
| View (−) | Top row, left of centre (two-rectangles icon) | "View button (− button)" | C | [M-EN] |
| **Home** | Top centre. Round button inside a **glowing ring**, which is the mode/status light | "HOME Button Indicator Light: 1. Mode indicator light 2. Follows changes in the light cluster" | C | [M-EN] |
| Menu (+) | Top row, right of centre (three-lines icon) | "Menu button (+ button)" | C | [M-EN] |
| **Screenshot** | Bottom row of 3 small buttons, **left**. Icon: rounded square | "Screenshot key" | L (position and icon C from photo; function from manual label) | [R-CUBIQ] close-up, [M-EN] |
| **Settings** | Bottom row, **middle**. Icon: **gear** (filled gear in the manual) | "Setting key" | C (gear icon clear in photo, same gear icon used for every Settings combo in manual) | [R-CUBIQ], [M-EN] |
| **Macro** | Bottom row, **right**. Icon: diamond made of two chevrons (looks like a hollow ring in the low-res manual) | "Macro key" | L (by elimination: the other two are certain; manual draws it as a hollow shape, unlike the filled gear) | [R-CUBIQ], [M-EN] |
| RGB light strips | Along both grips (side edges), plus the Home ring | – | C | [R-CUBIQ], [M-EN] |

The note under the manual diagram says: *"Keys in parentheses are for NS mode"*, so in Switch mode View = −, Menu = +. **C** [M-EN]

The 3-button row sits centred under the gap between the D-pad and the right stick (on the black/yellow unit in the owner's photo it looks further left, so check by eye). Left to right: **Screenshot · Settings · Macro**.

### 1.2 Top edge (shoulders)

| Control | Position | Conf. | Source |
|---|---|---|---|
| LB, RB | Bumpers, left/right | C | [M-EN] ("LB", "RB"), [R-CUBIQ] photo shows "RB"/"RT" printed |
| LT, RT | Triggers (Hall effect, analog) | C | [M-EN], [AE-NS], [R-CUBIQ] |
| USB-C port | Top edge, centre (charging and wired mode) | C | [M-EN] diagram, [R-CUBIQ] photo |
| 3.5 mm audio jack | The review lists one, but the manual and photos don't show it | G (probably wrong) | [R-CUBIQ] spec list only |

### 1.3 Underside (back)

Positions are given for the player holding the pad normally (face toward the player). The manual's back view and the review photo show the back **face-on**, so they are mirrored: the image's left side is the player's **right** hand.

| Control | Position (player's view) | Conf. | Source |
|---|---|---|---|
| Left trigger-stop switch | Under LT, upper back, left side. Slider: long travel (analog 1–255) / short travel (instant full press, "micro-switch" feel) | C (position), L (behaviour, from GP100 manual) | [M-EN] "Left Trigger Switch", [R-CUBIQ], [M-GP100] |
| Right trigger-stop switch | Under RT, right side | C | [M-EN], [R-CUBIQ] |
| **M1** | Left hand, **outer** paddle | C | Moulded labels on the photo of the back, [M-EN] "M3, M1" callout |
| **M3** | Left hand, **inner** paddle (nearest centre) | C | same |
| **M4** | Right hand, **inner** paddle | C | same, [M-EN] "M2, M4" callout |
| **M2** | Right hand, **outer** paddle | C | same |
| Mode switch | Centre, between M3 and M4. 3-position slider, embossed **"NS / BT / ⚲(dongle)"**. Read left→right on the back face-on, that is right→left from the player's view | C (switch and label), L (which slider position is which mode: printed order suggests NS, BT, 2.4G left→right when you look at the back) | [R-CUBIQ] photo, [M-EN] "Mode Switch" |
| Charging pins | 4 pogo pins, centre, below the mode switch (for the dock) | C | [M-EN] "Charging Pins", [R-CUBIQ] |
| Reset hole | Small pinhole beside the charging pins (on the player's left half of the back) | C | [R-CUBIQ] photo, [M-EN] "press the reset button via the reset hole" |
| Label | "黑爵GP100 NS 手柄套装" (AJAZZ GP100 NS controller set), input 5 V ⎓ 500 mA max, FCC ID **2AY3H-GP100** | C | [R-CUBIQ] photo |

---

## 2. Connection modes

| Mode | How to select | Light while pairing → connected | Shows up on the host as | Conf. | Source |
|---|---|---|---|---|---|
| **NS** (Switch, Bluetooth) | Mode switch → NS | Ring flashes **yellow** → stays on (in the NS colour) | Switch Pro Controller on the Switch | C (light), L (Pro Controller identity) | [M-EN] light table, connection list |
| **BT** (PC, Android, iOS) | Mode switch → BT | Flashes **blue** → steady blue | BT name **"XBOX Wireless Controller"**; classic BT HID **`045E:02FD`** (Xbox One S id), XInput via Windows' built-in driver; no battery level exposed | C | [M-EN] "BT: XBOX Wireless Controller", [M-GP100], owner probe 2026-12-16 |
| **2.4G receiver** | Mode switch → dongle | Flashes **red** → steady red | XInput Xbox 360 pad **`045E:028E`** | C | [M-EN], owner probe (PLAN.md) |
| **Wired** | Plug USB-C cable (switch position doesn't matter) | **Solid red** (X-INPUT, default) | XInput Xbox 360 pad **`045E:028E`** | C | [M-EN], owner probe |
| Wired, D-INPUT | −/+ held 3 s (see 2.3) | Solid **blue** | HID game controller **`0079:181C`** | C | [M-EN], owner probe 2026-12-16 |
| Wired, Switch Pro (NS) | −/+ held 3 s (see 2.3) | Solid **white** | "Pro Controller" **`057E:2009`** (same id as a real Pro Controller) | C | [M-EN], owner probe 2026-12-16 |
| Dongle in **update mode** | Happens when the pad is on the cable | – | "Receiver Update" `1A34:F517`, vendor HID page `0xFF00`. **Firmware only: never write** | C | owner probe (PLAN.md) |

Polling rate: 1000 Hz wired and 2.4G (**C** [AE-NS], [R-CUBIQ]); about 125 Hz over Bluetooth (**L**, review measurement [R-CUBIQ]).

### 2.1 Pairing (NS / BT / receiver)

1. Set the mode switch to the mode you want. **C** [M-EN]
2. **Hold HOME for 3 s**: the mode light flashes (yellow/blue/red). **C** [M-EN] "Press HOME button for 3s to enter pairing mode; corresponding mode indicator flashes"
3. On the host:
   - **NS**: on the Switch, open *Controllers → Change Grip/Order*. You can also reconnect over the cable: plug it into the docked Switch, then unplug it. **C** (pairing screen) [M-EN], **L** (cable reconnect, from "can reconnect via cable" plus the GP100 text) [M-GP100]
   - **BT**: on the PC/phone, look for **"XBOX Wireless Controller"** in the Bluetooth device list. **C** [M-EN]
   - **Receiver**: plug the dongle into the PC (or into the charging dock's USB port, see §6). If it doesn't link, press the dongle's pairing button for 3 s (its LED flashes green, then stays green). **C** (dongle/dock) [M-EN], **L** (dongle button step) [M-GP100]
4. When pairing works, the light stays on in that mode's colour. **C** [M-EN]
5. If nothing pairs within **60 s**, the controller goes to sleep. **C** [M-EN]
6. Afterwards, any button wakes the pad and it reconnects to the last host for the current switch position. **L** [M-GP100] (wake works from any key *except* L3, R3, the paddles and the trigger switches)

### 2.2 What each mode is for

- **NS**: Switch only (Bluetooth). Gyro works here. **C** [AE-NS]
- **BT**: Android/iOS/laptops. Presents as an Xbox Wireless Controller. **C** [M-EN]
- **2.4G**: PC, lowest latency, XInput. **C**
- **Wired**: PC/Switch over USB-C; X-INPUT by default. **C** [M-EN]

### 2.3 Wired X-INPUT ↔ D-INPUT ↔ Switch Pro

- With the cable in, **press and hold − and + together for 3 s**; each hold steps X-INPUT (red) → D-INPUT (blue) → Pro Controller (white) → X-INPUT. Holding − or + alone does nothing. **C** (owner check 2026-12-16)
- Original reading: The manual (EN) says *"−/+ button press 3s to switch to D_INPUT mode (blue) / Pro Controller (NS) mode (white)"*. **C**
- Light: red = X-INPUT (default), blue = D-INPUT, white = Pro Controller. **C** [M-EN] light table
- Settled: it is the cycle the plain-GP100 manual describes ("hold +/− 3 s to switch between X_input/D_input/NS"), with both keys held together.
- The owner confirmed that −/+ held 3 s wired changes mode (PLAN.md). **C**

---

## 3. Button combos

**Settings** = the middle gear key, **Macro** = the right small key (see §1.1).

| Function | Exact input | Result / notes | Conf. | Source |
|---|---|---|---|---|
| **Rapid fire on** | Hold **Settings**, press the target button | Works on **A, B, X, Y, LB, RB, LT, RT** only | C | [M-EN] table, [M-CN] "适用于A/B/X/Y/LB/RB/LT/RT键" |
| Rapid fire mode cycle | Repeat *Settings + same button* | On the GP100, each repeat steps *manual turbo (while held) → auto turbo → off (single shot)*. Same firmware family, so probably the same here | G | [M-GP100] |
| **Cancel all rapid fire** | **Hold Settings 3 s** | "Restore default button functions" | C | [M-EN], [M-CN] "长按3s / 恢复默认按键功能" |
| **Rapid-fire rate** | Hold **Settings** + **right stick up / down** | 3 speeds: fast / medium / slow (default medium per GP100). Up = faster | C (combo and 3 speeds), L (default, direction) | [M-EN], [M-CN] "分为快/中/慢 3档", [M-GP100] |
| **Vibration strength** | Hold **Macro** + **left stick up / down** | 4 levels: **100 % / 60 % / 30 % / 0 %**, default 60 %. Up = stronger. GP100 warns to keep the hold under 5 s | C (combo, levels), L (default, direction) | [M-CN] "可调节100-60-30-0四档(默认60…)", [R-CUBIQ] "Macro + left stick up/down", [M-GP100] |
| **RGB mode** | Tap **Settings** | Cycles 4 modes (see §4) | C | [M-EN] |
| **RGB brightness** | Hold **Settings** + **left stick left / right** | Left = dimmer, right = brighter; 4 levels 25/50/75/100 % | C | [M-EN] "Tilt left to decrease … right to increase", [R-CUBIQ] |
| RGB colour (single-colour modes) | Press **L3 / R3** while in mode 2 or 4 | Steps to the next colour. Unclear whether that's L3 alone, R3 alone, or both together (GP100: press L3+R3 together) | C (L3/R3 used), G (exact press) | [M-EN], [M-GP100] |
| RGB off / on | Not in the NS manual. The review says lights *can* be switched off. GP100 uses *M + R3 held 5 s*, so on NS probably **Settings + R3 held 5 s** | G | [R-CUBIQ], [M-GP100] |
| **Macro / paddle record** | See §3.1 | Up to **16** inputs per paddle. Feedback is a **short rumble**, not a light | C | [M-EN] "Stores up to 16 keys", [M-CN] "最多录入16个键", owner check 2026-12-16 |
| **Macro clear** | Repeat the record step (enter record mode, save without inputs) | Paddle then sends nothing | C ("repeat operation to clear"), L (exact clear step) | [M-CN] "重复操作可清除", [M-GP100] |
| **Sleep (manual)** | Hold **Home 3 s** while on | Also: auto sleep after **≈5 min** idle. GP100 manual says 5 s | L (3 s from the NS table, GP100 differs) | [M-EN] table "Home Press 3s", [M-GP100] |
| **Stick + trigger calibration** | In **sleep** (off): hold **L3 + RB** | See §3.2 | L (combo icons: L-stick + "RB" bumper), L (procedure, from GP100 "L3 + R1") | [M-EN]/[M-CN] table icons, [M-GP100] |
| **Lock mode** (transport lock) | In **sleep**: hold **L3 + R3 + Home 3 s** | All lights flash briefly, then off. No button wakes the pad until it's **charged once by cable**. Resets to X-INPUT | C (combo icons), L (behaviour) | [M-EN] table icons "L3 + R3 + ⌂ Press 3s", [M-GP100] (uses M instead of Home) |
| **Reset** | Pin into the **reset hole** on the back | For when the controller misbehaves | C | [M-EN] |
| Firmware-update mode | GP100: hold **Home + X + Y 3 s** on the cable | **The app must never use this or send data in this mode.** Listed only so the app can warn against it | L (GP100 only) | [M-GP100] |

### 3.1 Paddle macro: exact steps

The NS table row reads *"(Macro icon) + M1/M2/M3/M4 Press 3s: Stores up to 16 keys; repeat operation to clear memory"* (**C** [M-EN], [M-CN]). The full step-by-step text exists only in the plain-GP100 manual, which uses the same firmware family (its "M" key = NS Macro key). Merged:

1. Connect the controller first (NS, BT, receiver or wired). **L** [M-GP100]
2. **Hold Macro + the paddle (e.g. M1) for 3 s.** The controller gives a **short rumble**: record mode. The lights do **not** change (the GP100's "white slow flash" does not happen on the NS). **C** (owner check 2026-12-16)
3. **Press the button(s)** to record, in order (up to 16). Recordable: D-pad, A/B/X/Y, LB/RB, LT/RT, −/+, any stick direction (**L** [M-GP100]), and the stick clicks **L3/R3** (**C**, owner check 2026-12-16).
4. **Save: press the same paddle (M1) again.** A second **short rumble** confirms it. **C** (owner check 2026-12-16). The paddle, not the Macro key.
5. Clear: do steps 2 and 4 with no buttons in between. **L** [M-GP100], [M-CN]
6. Paddle settings survive power-off. A **reset** (reset hole) wipes all paddle assignments. **L** [M-GP100]

**Tap vs hold** (important for the app's live check):

- **Several buttons recorded**: the paddle plays them back **with the original timing between presses** ("the macro will execute based on the time intervals between the input keys"). So it's a timed playback, not a hold mirror. **L** [M-GP100]
- **One button recorded**: the paddle **mirrors the hold** like the real button: the mapped button goes down when the paddle does and up when it's released. **C**. Measured 2026-12-16 on the 2.4G dongle with M1 → R3 and M2 → L3 (app live check + `probe` log at 230 Hz): paddle holds gave 1.3–2.0 s presses, quick taps 140–250 ms.

### 3.2 Calibration procedure

From the plain-GP100 manual (same combo shape as the NS table). **L** [M-GP100]:

1. Controller asleep/off. Hold **L3 + RB** → light **flashes red/green alternately**.
2. Rotate **both sticks** fully **2 full circles**; press **both triggers** fully **2 times**.
3. Lay the pad **flat**, press **A** → stick/trigger calibration done.
4. It moves on to **gyro calibration** (light **flashes blue**), then goes back to sleep on its own.

The NS manual's description cell for this row (blurry) reads roughly "Indicator light flashes red and green … key toggles calibration on/off", which matches. **L**

---

## 4. RGB lighting

Adjustable only while **connected**. Not while charging on the dock. **C** [M-EN]

| # | Mode | Colour change | Conf. | Source |
|---|---|---|---|---|
| 1 | Rainbow (**default**) | – | C | [M-EN] |
| 2 | Single-colour breathing | L3/R3 switch colour | C | [M-EN] |
| 3 | Multi-colour cycling breathing | – | C | [M-EN] |
| 4 | Single-colour constant (steady) | L3/R3 switch colour | C | [M-EN] |

- Next mode: tap **Settings**. **C**
- Brightness: **Settings + LS left/right**, 25 / 50 / 75 / 100 %. **C**
- Lighting settings survive power-off; a reset returns them to Rainbow. **L** [M-GP100]
- RGB off: see §3 (G).

---

## 5. Indicator light (Home ring)

| State | Light | Conf. | Source |
|---|---|---|---|
| NS mode | Flashes **yellow** while pairing; steady after connection ("based on NS colour") | C | [M-EN] |
| BT mode | Flashes **blue**; steady blue after connection | C | [M-EN] |
| Receiver (2.4G) | Flashes **red**; steady red after connection | C | [M-EN] |
| Wired, X-INPUT (default) | **Steady red** | C | [M-EN] |
| Wired, D-INPUT ("Gamepad mode") | **Blue** | C | [M-EN] |
| Wired, Pro Controller | **White** | C | [M-EN] |
| Charging | **Flashes red**; **turns off when full** | C | [M-EN] |
| Low battery | **Rapid red flashing** | C | [M-EN]; threshold < 3.5 V **L** [M-GP100] |
| Calibration | Red/green alternate, then blue (gyro) | L | [M-GP100] |
| Macro record | **No light change.** A short rumble on entering record mode and another on save | C | owner check 2026-12-16 (the GP100's white flash does not apply) |
| Waking / reconnecting | GP100: white + green "flowing" flash | G | [M-GP100] |
| On the dock | Dock light strip lights while charging; listing says pad and dock RGB "breathe" while charging and go off when full | L | [R-CUBIQ], [AE-NS] |

The ring is the manual's "mode indicator light" and also "follows changes in the light cluster" (mirrors the RGB effect). **C** [M-EN]

---

## 6. Battery, charging, power

| Item | Value | Conf. | Source |
|---|---|---|---|
| Battery | **1200 mAh** Li-polymer | C | [M-EN], [R-CUBIQ], [AE-NS] |
| Charging voltage | DC 5 V (label: 5 V ⎓ 500 mA max) | C | [M-EN], label photo |
| Charging current | 590 mA (label says 500 mA max) | C (as printed; the two disagree) | [M-EN], label |
| Operating current | 180 mA | C | [M-EN] |
| Use time | ≈ 6–8 h (review: 6–7 h with RGB off) | C | [M-EN], [R-CUBIQ] |
| Charge time | ≈ 3 h | C | [M-EN] |
| Range | 10 m | C | [M-EN] |
| Auto sleep | ≈ **5 min** with no activity | C | [M-EN] |
| Pairing timeout | 60 s → sleep | C | [M-EN] |
| Charging | USB-C cable, or the **charging dock** (4 pogo pins). The dock has a USB port that holds the 2.4G dongle, so one PC port does both | C | [M-EN], [R-CUBIQ] |
| Battery level over XInput | Not readable (reports "wired, full") | C | owner probe (PLAN.md) |
| Supported systems | Switch, Windows XP/7/8/10/11 (+ Android/iOS over BT) | C | [M-EN] |

---

## 7. Other hardware facts

| Item | Value | Conf. | Source |
|---|---|---|---|
| Sticks / triggers | Hall effect | C | [AE-NS], [R-CUBIQ] |
| Gyro | 6-axis (used in NS mode) | C | [AE-NS], [R-CUBIQ] |
| Motors | Dual eccentric rotor motors (left/right); no trigger rumble | C | [AE-NS], [R-CUBIQ] |
| Faceplate | Clear, magnetic, removable | C | [R-CUBIQ] |
| Size / weight | Listing: ≈157.5 × 102.5 × 63 mm, ≈243 g (dock ≈98 × 62 × 67 mm, ≈145 g). The review gives 156 × 106 × 59 mm / 256 g, the same as the plain-GP100 listing | L (listing) | [AE-NS], [R-CUBIQ] |
| Companion software | None for settings. The plain GP100 had a phone app ("GameMacro") and PC firmware tools; nothing like that ships with the NS | C (none in box), L | [R-CUBIQ], [M-GP100] |
| Package | Controller, dock (kit), 2.4G dongle, USB-A→C cable, spare D-pad, manual | C | [R-CUBIQ], [AE-NS] |

---

## 8. Open questions (owner to check by eye / by hand)

1. **Bottom-row order on the owner's unit**: Screenshot · Settings (gear) · Macro, left to right? (Confirmed on a white review unit only.)
2. **Mode-switch positions**: which slider position is NS / BT / 2.4G (printed order "NS/BT/⚲" seen from the back)? **Answered 2026-12-16 (owner photo):** seen from the back, left→right = NS · BT · dongle (dongle is also the wired position). The knob sat at the right end, seen from the back, in dongle mode.
3. ~~**−/+ wired switch**~~ Answered 2026-12-16: hold − and + together 3 s; cycles red → blue → white → red.
4. ~~**Macro save step**~~ Answered 2026-12-16: yes, pressing the same paddle again saves it. Feedback is a short rumble on start and on save; no light change.
5. ~~**Single-button paddle**~~ Answered 2026-12-16: it mirrors the hold (measured: 1.3–2.0 s holds, 140–250 ms taps). Stick clicks L3/R3 can be recorded (M1 → R3, M2 → L3 work).
6. **RGB colour switching**: L3 alone, R3 alone, or both? And how do you turn RGB off?
7. **Calibration/lock**: is the calibration combo really L3 + RB from sleep, and lock L3 + R3 + Home 3 s?
8. Sleep by hand: Home 3 s or 5 s? Rapid-fire repeat-cycle (manual/auto/off)?
9. Vibration direction: is Macro + left stick **up** = stronger?

The app (step 5) asks these on the guide pages and keeps the owner's answers in My Setup → "What you found out"; answers confirmed there get copied back here and into `profiles/gp100ns.json` (`openQuestions[].answer`).

---

## Sources

| Tag | Source |
|---|---|
| [M-EN] | The NS manual leaflet that ships with the controller, English pages 5-8 ("AJAZZ GP100NS Three-Mode Wired 2.4G Bluetooth Game Controller User Manual"). Read through a sharper 8013 × 1440 render of the same sheet on manuals.plus: <https://manuals.plus/m/6a7593c17f54158ca1862d5f9486ab797c92df5c636659446800773b787508ab> |
| [M-CN] | Chinese pages 1–4 of the same sheet (feature table descriptions translated; used to confirm the blurry English table cells) |
| [M-GP100] | Plain AJAZZ GP100 manual (text), manuals.plus: <https://manuals.plus/ajazz/gp100-handle-gamepad-manual>. Same firmware family: "M" key, M1/M2, same combos. Used for step-by-step detail the NS leaflet leaves out |
| [R-CUBIQ] | Cubiq.ru review "Обзор геймпада AJAZZ GP100 NS" (30.10.2026), text and photos (white/purple unit; close-ups of the 3-button row and back labels): <https://cubiq.ru/ajazz-gp100-ns-review/> |
| [AE-NS] | manuals.plus page built from the AliExpress GP100NS listing (marketing text + spec sheet; low weight, e.g. it wrongly names the BT device "AJAZZ GP100NS"): <https://manuals.plus/ae/3256812003773024> |
| owner probe | Hardware probe recorded in `docs/PLAN.md` (VID/PIDs, no settings channel, no battery level) |

Not reachable: FCC filing for 2AY3H-GP100 (fccid.io / fcc.report behind bot checks). Chinese searches (黑爵 GP100 说明书 / 宏键) turned up no extra NS text.
