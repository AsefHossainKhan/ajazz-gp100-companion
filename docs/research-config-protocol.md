# Can the app configure the GP100 NS for the user? (step 6b, desk research)

Research done 2026-12-16. Web research and reading only: **the controller and dongle were not touched.**

> **Status: not pursued.** The project decided (2026-12-16) not to follow any of these routes, including the hardware tests
> proposed below. They're kept for anyone who wants to try at their own risk; see "Help wanted" in the README.

**Question.** Paddle macros, RGB, vibration level and turbo are set with on-controller button combos.
Can the app set them on the user's behalf, from the PC or a phone?

**Already established (not redone here).** The firmware reads combos from the physical buttons, so a virtual pad can't trigger
them. In every mode the only PC→controller channel the app uses is XInput rumble. The dongle shows a vendor HID interface
`1A34:F517` "Receiver Update" (page `0xFF00`, 64-byte reports) whenever the pad isn't linked to it.

## Short answer

| # | Avenue | Verdict | Confidence |
|---|---|---|---|
| 1 | Official app (AJAZZ / OEM) | **Needs a hardware test.** The plain GP100 *does* have an official phone app, **GameMacro**, that connects over its own Bluetooth link and can switch macro modes, calibrate and update firmware. Nothing shows the **NS** supports it: its review says it has no app. | Medium |
| 2 | Switch Pro mode (`057E:2009`) subcommands | **Needs a hardware test** for the read-only part (device info, SPI read). **Not possible** for settings: no clone firmware is known to expose vendor settings there. | Medium (reads), high (no settings) |
| 3 | Dongle vendor channel `1A34:F517` | **Not possible** without reverse-engineering the vendor's own updater. Nothing about it is public. It is a firmware-update channel. **Do not test.** | High |
| 4 | XInput / Xbox BT HID output reports | **Not possible.** Only rumble (plus a player-LED command on the 360 protocol) exists. No clone is known to reuse them for settings. | High |
| 5 | Physical / other | **Not practical.** | High |

**Most promising: avenue 1.** Find out whether the GP100 NS shows up in the GameMacro app (or as a second Bluetooth name) on a phone.
If it does, the official app is the way to configure it, and our app should link to it instead of talking to the hardware itself.

---

## 1. Official apps

### What exists

- **Plain AJAZZ GP100 manual** ([manuals.plus](https://manuals.plus/ajazz/gp100-handle-gamepad-manual), read in full on 2026-12-16), section "GameMacro APP". In summary:
  - Install: "use WeChat to scan the QR code, and download the 'GameMacro APP'". The QR code is an image and couldn't be read.
  - Connect: "Find the Bluetooth name related to GameMacro in your phone's Bluetooth list and connect to pair", then tap **+** in the app and pick the controller. So the app talks to the pad over **phone Bluetooth**, apparently through a **separate Bluetooth name**, not through the PC or the dongle.
  - Features named: physical button test; gyro, stick and trigger **calibration**; **firmware download and install** ("you can also revert to the old version"); **"Macro mode and contact mode"**, switchable "not only through the controller's combination keys … but also through the app". The product features list "rapid fire, motor vibration adjustment, M1/2 mapping function, and macro functionality". Elsewhere the manual says RGB modes can be cycled by "the companion software" (search-result summary, not re-checked in the text).
  - The same manual lists two PC firmware tools: controller `GDF-G560637_74A7_V1.0_250110.exe` (cable, **Home + X + Y 3 s** = upgrade mode), and receiver `Customer_GDF-G760326_8DC9_V10_250213a.exe` (hold the dongle's "Docking key" 5 s). Both are **firmware updaters**: no settings. Neither file name appears anywhere else online.
- **GameMacro on the App Store** ([listing](https://apps.apple.com/ru/app/gamemacro/id6477272137?l=en-GB), id 6477272137): developer **Host No.4 Technology (Chengdu) Co., Ltd**, iPhone only, iOS 16+, v2.2.0 (18 Aug), free with in-app purchases, description "一款通过app控制手柄的软件" ("software that controls a gamepad through an app"). Release notes in other regions say "compatible with more older controllers" and mention macro-setup changes and a gamepad cursor. The same developer publishes **QMacro** and SPOTLED. So it's an **OEM/firmware-house app shared by several brands**, not an AJAZZ app.
- **Android:** no Google Play listing found. There is a [BlueStacks page](https://www.bluestacks.com/apps/tools/gamemacro-on-pc.html), which suggests an Android build exists somewhere (likely a Chinese store or the WeChat QR link). Unverified APKs must not be sideloaded.
- **GP100 NS specifically:** the Cubiq review says plainly that the model has no proprietary software and that all settings use button combos; it lists "no app for configuration" as a minus ([cubiq.ru](https://cubiq.ru/ajazz-gp100-ns-review/)). The NS leaflet has no app section (see `controller-spec-gp100ns.md` §7). Chinese searches (黑爵 GP100 驱动 / APP / 宏 软件) found nothing more.
- **AJAZZ driver pages:** nothing for the GP100 / GP100 NS turned up. The search results were for other brands.

### Verdict: needs a hardware test (medium confidence that it **won't** work on the NS)

The plain GP100's firmware family has an app channel (a second BLE identity used by GameMacro). The NS shows only "XBOX Wireless Controller"
in BT mode, and the review says it has no app. The NS may have dropped the GameMacro BLE service, or it may still have it and just not
document it. Only a **passive Bluetooth scan** can tell (Test A below). If the app does work, it can set macros/mappings and calibrate,
probably RGB and vibration, and **also flash firmware**, which the owner must not use.

## 2. Switch Pro mode (`057E:2009`)

### What the standard protocol offers ([dekuNukem notes](https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering))

- USB setup commands (output report `0x80`): `80 01` status/MAC, `80 02` handshake, `80 03` 3 Mbit baud, `80 04` "USB only, no timeout",
  `80 05` allow Bluetooth/timeout again ([USB-HID-Notes](https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering/blob/master/USB-HID-Notes.md)).
- Subcommands (output report `0x01`: counter, 8 rumble bytes, subcommand id, args; reply = input report `0x21` with ack `0x8X`/`0x9X` + subcommand id)
  ([subcommand notes](https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering/blob/master/bluetooth_hid_subcommands_notes.md)):
  - **Read-only:** `0x02` device info (firmware version, type 3 = Pro, MAC, "use SPI colours" flag), `0x10` SPI flash read (LE u32 address, size ≤ `0x1D`), `0x31` get player lights, `0x50` get voltage.
  - **Volatile state the Switch sends on every connection:** `0x03` input report mode, `0x30` player lights, `0x38` Home light, `0x40` enable IMU, `0x48` enable vibration.
  - **Dangerous:** `0x01`/`0x06`/`0x07` pairing and HCI state, `0x08` **shipment low-power state** (on this pad possibly the same as "lock mode": dead until charged), `0x11` **SPI write**, `0x12` **SPI sector erase**, `0x20`–`0x2B` NFC/IR MCU (includes MCU firmware data), `0x42` IMU register write, `80 06` reset, `80 91`/`80 92` raw UART.

### What clones do

- Clones must answer at least `0x02`, `0x03`, `0x10` (calibration region), `0x30`, `0x40`, `0x48` or the Switch won't use them. Open-source emulators do exactly that set with an emulated SPI image ([espp `switch_pro`](https://components.espressif.com/components/espp/switch_pro/versions/1.4.6/readme)).
- Linux `hid-nintendo` had to add a plausibility check because "cheap clone controllers" return impossible SPI calibration data, and a 2026 patch notes that licensed HORI pads report a different type (`0x06`) and an incompatible SPI layout ([LKML 2022](https://lkml.org/lkml/2022/9/20/1458), [LKML 2026](https://lkml.iu.edu/2605.3/06031.html)). So clone SPI contents are **emulated and often fake**: useful for identification, not settings.
- **No source found** of any clone firmware exposing vendor settings (macros, RGB, turbo, vibration level) over Pro subcommands. The vendor's own app uses its own BLE channel (avenue 1), not this.

### Verdict

- **Reads: needs a hardware test (low risk).** Steam and SDL already send this exact sequence to every Pro Controller they see. They would identify the firmware/OEM (version bytes, SPI serial and colours) and might hint at a firmware family.
- **Settings over this channel: not possible** (high confidence). Writing SPI to "find" settings is exactly the bricking risk and stays forbidden.

## 3. Dongle vendor channel `1A34:F517`

- `1A34` = **ACRUX** (usb.ids). Linux `hid-axff` supports old ACRUX gamepads (`1a34:0802`, `0xf705`). Its author notes these chips are "mass produced in China by several vendors" ([hid-axff.c](https://git.cs.tu-dortmund.de/tresor.bessoh/linuxdebug/raw/branch/master/drivers/hid/hid-axff.c)). Nothing public mentions `F517` or "Receiver Update".
- The GP100 manual's receiver updater (`Customer_GDF-G760326_8DC9…exe`) is the only known user of this interface, and its job is flashing the receiver.
- Comparable brands do keep **settings** on a vendor channel (e.g. Flydigi, reverse-engineered by [flydigictl](https://awesome.ecosyste.ms/projects/github.com%2Fpipe01%2Fflydigictl); 8BitDo's is firmware-only in [fwupd's ebitdo plugin](https://fwupd.github.io/libfwupdplugin/ebitdo-README.html)). For each, the protocol came from **capturing the vendor's own config app**. Here no config app uses this interface, and it disappears as soon as the pad links. That fits a bootloader/updater, not a config relay.
- **Verdict: not possible** (high confidence). Probing it would mean sending unknown vendor packets to a bootloader: the main bricking risk. **Not in the test plan.**

## 4. Xbox 360 / Xbox One output reports

- **XInput (`045E:028E`, dongle and wired):** the Windows API exposes only `XInputSetState` (two motor speeds). Under the hood the 360 wired protocol has a rumble report (`00 08 …`) and a ring-LED report (`01 03 xx`) (Linux `xpad`). Anything more would need replacing the Microsoft driver (WinUSB/Zadig), which breaks normal use.
- **Xbox One S BT HID (`045E:02FD`):** one output report, `0x03` (motor enable mask, four magnitudes, duration, delay, loop) (Linux `hid-microsoft` / [xpadneo](https://www.github.com/atar-axis/xpadneo)).
- No clone was found that repurposes either for settings, and the GP100 manual's settings paths are combos or the BLE app.
- **Verdict: not possible** (high confidence). Rumble stays the app's only output.

## 5. Physical / other

- **Pressing the buttons mechanically** (solenoids/servos on the pad): possible in principle, but not practical for users.
- **Electrically injecting button presses** (wiring into the PCB): opens the pad, voids warranty, not for a companion app.
- **PC firmware tools** (`GDF-…exe`): firmware only; their use risks bricking. Out of scope.
- **Do it on the PC instead:** turbo, macros and remaps can be done host-side with a virtual pad (ViGEmBus + HidHide). Rumble strength can also be scaled host-side by passing game rumble through a virtual pad. RGB can't be done host-side.

---

## Hardware test plan (for the owner to approve)

Ordered from zero risk to low risk. **Stop at the first test that gives an answer.** Nothing here writes flash, enters update
mode or talks to `1A34:F517`. Keep the pad charged; don't run tests while it is low on battery.

### Test A: Bluetooth scan for a second "GameMacro" identity (no data sent: zero risk)

1. On a phone, install a BLE scanner (e.g. *nRF Connect*, scan only; **don't connect**), or just open the phone's Bluetooth list.
2. Put the pad in each mode in turn (**BT**, **NS**, and on dongle/wired) and wake it; in BT/NS also enter pairing (**Home 3 s**).
3. Note every new name that appears and disappears with the pad (look for "GameMacro", "GP100", "AJAZZ", "Macro", odd names), with the mode it appeared in.

- **Risk:** none (passive listening). **Undo:** nothing to undo.
- **Result:** a GameMacro-like name → go to Test B. Only "XBOX Wireless Controller" / "Pro Controller" → avenue 1 is closed for the NS.

### Test B: the official app (only if Test A found a name, needs an iPhone)

1. Install **GameMacro** (App Store id 6477272137, developer Host No.4 Technology (Chengdu)). Don't sideload an Android APK.
2. Pair the name from Test A, open the app, tap **+**, select the pad.
3. Look at what it offers, and try **only** the button test and one harmless setting (e.g. RGB mode), then set it back.
4. **Don't** open the firmware page, don't install or "revert" firmware, and don't run calibration.

- **Risk:** low. The app is the vendor's, but it can flash firmware: avoid that page. **Undo:** set the value back in the app or with the combo; worst case, the reset hole (wipes paddles and RGB to defaults).

### Test C: let Steam identify the pad (zero extra risk)

With Steam open, **Settings → Controller**, plug the pad in by cable and switch to Pro mode (− and + 3 s until white).
Steam detects a "Nintendo Switch Pro Controller" and itself runs the handshake and SPI reads of Test D.
See whether it shows gyro and the correct body/button colours.

- **Risk:** same as normal Steam use. **Undo:** unplug.
- Shows whether the clone answers `0x02`/`0x10` properly, without any code of ours.

### Test D (optional): our own read-only Pro handshake (low risk)

Only if Test C is unclear and the owner wants the firmware ID. Pad on cable, **Pro mode (white)**, Steam **closed**.
Through `hidapi` on `057E:2009`, each report 64 bytes, padded with `00`, first byte = report id:

| # | Bytes sent | What it is | Risk | Undo |
|---|---|---|---|---|
| D1 | `80 01` | USB status: reply `81 01 00 03 <MAC×6>` | None (read) | – |
| D2 | `80 02` | USB handshake (Steam/SDL send it) | Very low; standard | Unplug |
| D3 | `80 04` | "USB only, no timeout" (Steam/SDL send it) | Very low; standard | `80 05`, or unplug |
| D4 | `01 00 00 01 40 40 00 01 40 40 02` | Subcommand `0x02` device info (counter 0, neutral rumble) | None (read) | – |
| D5 | `01 01 00 01 40 40 00 01 40 40 10 00 60 00 00 10` | SPI read `0x6000`, 16 bytes: serial | None (read) | – |
| D6 | `01 02 00 01 40 40 00 01 40 40 10 50 60 00 00 0D` | SPI read `0x6050`, 13 bytes: body/button/grip colours | None (read) | – |
| D7 | `01 03 00 01 40 40 00 01 40 40 10 3D 60 00 00 12` | SPI read `0x603D`, 18 bytes: factory stick calibration | None (read) | – |
| D8 | `01 04 00 01 40 40 00 01 40 40 30 01` | Player light 1 on (volatile; the Switch sends it on every connect) | Very low | `30 00` or unplug |
| D9 | `80 05` | Hand control back (allow timeout) | None | – |

Read every reply (input report `0x21`, ack at byte 13–14 = `82 02` / `90 10` / `80 30`) and save it to a log. Only the addresses above,
which a Switch reads at every pairing; size never above `0x1D`.

- **Never sent:** subcommands `0x01`, `0x06`, `0x07`, `0x08`, `0x11`, `0x12`, `0x20`–`0x2B`, `0x42`, any id not in the table; `80 06`, `80 91`, `80 92`; anything to `1A34:F517`, the XInput device or the BT `045E:02FD` device beyond the app's existing rumble.
- **Expected outcome:** firmware version and a likely-fake serial/colour block. That identifies the firmware family. It **won't** give a settings channel (section 2).

### Not tested, on purpose

`1A34:F517` in any form (no output or feature reports), the `GDF-…exe` updaters, Home + X + Y update mode, SPI writes/erases,
replacing the XInput driver.

---

## Recommendation for the app

1. **Keep the guided walkthroughs as the main way to configure** (no change). It is the only proven, safe path for the NS.
2. **Run Test A** (costs nothing). If the NS shows a GameMacro identity and Test B works, add an "Official app" card on the guide pages:
   the App Store link, what it can set, and a **warning not to use its firmware page**. Don't reimplement its BLE protocol: that means
   reverse-engineering a channel that also carries firmware updates.
3. **Optional later feature, PC-side "soft settings"** with ViGEmBus + HidHide (already in PLAN.md as "later"): host-side turbo, macros,
   remaps, and rumble scaling, with nothing written to the pad. It needs two drivers and admin rights, so keep it opt-in and off by default.
   It can't do RGB.
4. **Test C/D are diagnostic only** (identify the firmware family for future support). Don't ship Pro-subcommand code in the app.
5. **Leave the "never write" rule as it is** for `1A34:F517`, update mode and SPI writes.

## Sources

- AJAZZ GP100 manual (GameMacro APP, firmware upgrade): <https://manuals.plus/ajazz/gp100-handle-gamepad-manual>
- GameMacro, App Store: <https://apps.apple.com/ru/app/gamemacro/id6477272137?l=en-GB>; BlueStacks page: <https://www.bluestacks.com/apps/tools/gamemacro-on-pc.html>
- Cubiq GP100 NS review ("no app for configuration"): <https://cubiq.ru/ajazz-gp100-ns-review/>
- dekuNukem, Nintendo Switch Reverse Engineering: [subcommands](https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering/blob/master/bluetooth_hid_subcommands_notes.md), [USB HID notes](https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering/blob/master/USB-HID-Notes.md)
- espp `switch_pro` emulator: <https://components.espressif.com/components/espp/switch_pro/versions/1.4.6/readme>
- hid-nintendo clone and HORI patches: <https://lkml.org/lkml/2022/9/20/1458>, <https://lkml.iu.edu/2605.3/06031.html>
- hid-axff (ACRUX `1A34`): <https://git.cs.tu-dortmund.de/tresor.bessoh/linuxdebug/raw/branch/master/drivers/hid/hid-axff.c>
- flydigictl: <https://awesome.ecosyste.ms/projects/github.com%2Fpipe01%2Fflydigictl>; fwupd 8BitDo plugin: <https://fwupd.github.io/libfwupdplugin/ebitdo-README.html>; xpadneo: <https://www.github.com/atar-axis/xpadneo>
- Linux `xpad` (360 LED/rumble reports) and `hid-microsoft` (Xbox One S BT rumble report 0x03): from kernel source, general knowledge, not re-fetched.
