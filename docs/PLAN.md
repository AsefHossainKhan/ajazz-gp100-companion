# GP100 Companion: project plan

A small Windows desktop app (a shareable `.exe`) for AJAZZ GP100-family controllers.
Start with the **GP100 NS**; add the plain **GP100** later as a second profile picked on the start screen.

## What we know about the hardware (sets the scope)

Probed on 2026-12-15 on the owner's PC:

| Connection | Shows up as | Battery level readable | Settings channel |
|---|---|---|---|
| 2.4 GHz dongle | Xbox 360 pad `045E:028E` (XInput) | No (reports "wired, full") | None |
| USB-C cable | Xbox 360 pad `045E:028E`; −/+ held 3 s → D-INPUT or Switch Pro mode | No | None |
| Dongle while the pad is on the cable | "Receiver Update" `1A34:F517`, vendor HID page `0xFF00`, 64-byte reports | – | Firmware-update only; **never write to it** (risk of bricking) |
| Bluetooth | Says "XBOX Wireless Controller" | **Maybe** (BLE battery service) – to verify | Unknown |

**So:** the app can't write settings to the controller. Paddle macros, RGB, vibration level and turbo are all set
**on the controller** with button combos. The app's job:

1. **Read and test:** live button/stick/trigger tester, connection-mode detection, battery where the OS exposes it.
2. **Guide:** animated, step-by-step walkthroughs for every on-controller setting (from the manual), each finished with a live check where possible (e.g. "press M1 now" → tester shows R3).
3. **Do what the PC can:** rumble test (XInput `SetState`), deadzone/drift view, trigger range view.
4. **Remember:** keep a local record of what the user set (e.g. "M1 = R3, RGB = breathing") as the controller itself can't be read back.

Later, optional: PC-side remapping (virtual pad via ViGEmBus + HidHide) for true hold-mapping. It needs extra drivers, so it stays out of v1.

## Front layout (from the owner's photo)

- Top row: View/− · **Home (glowing ring = mode/battery light)** · Menu/+
- Below the D-pad/right stick: **3 small buttons** = Screenshot, Macro, Settings (order and icons to confirm in step 1)
- Underside: paddles M1–M4, trigger-stop switches L/R, mode switch, reset hole

## Stack

- **Tauri 2** (Rust back end + web UI, about 5–10 MB exe, uses the WebView2 that's already installed)
- UI: **Vite + React + TypeScript**, plain CSS (no UI kit)
- Rust: `windows` crate for XInput; `hidapi` for read-only device detection (VID/PID, product string)
- Packaging: NSIS installer + portable exe (`tauri build`)
- **Profiles as data:** `profiles/gp100ns.json` holds layout, buttons, combos, light codes and walkthrough steps. The GP100 is a second JSON file plus artwork.

## Steps (each one runs in its own session, one at a time; this session orchestrates)

1. **Manual research.** Find the official manuals for GP100 NS and GP100 (English, Chinese, and Russian review pages included), translate, and merge into
   `docs/controller-spec-gp100ns.md` (+ `gp100.md`): every button combo, light code, mode, battery spec, the bottom-button order/icons,
   paddle positions, macro record/save/clear steps. Mark each fact with its source and confidence.
2. **Scaffold.** `git init`, Tauri 2 + React/TS app, MSVC toolchain check, start screen with model picker (GP100 NS live, GP100 "coming soon"),
   profile JSON schema + `gp100ns.json` filled from step 1. `pnpm tauri dev` runs; `pnpm tauri build` makes an exe.
3. **Device layer (Rust).** XInput polling at about 250 Hz streamed to the UI, device detection/connection mode (dongle / wired XInput / D-INPUT / Switch Pro / BT)
   by VID/PID, battery where available (XInput + BT battery service), rumble command. Read-only HID only.
4. **Controller art + button tester.** SVG front and back views drawn to match the photo; live highlights, stick dots with deadzone rings,
   trigger bars, raw value panel, rumble test (left/right motor).
5. **Guided settings.** Data-driven walkthrough player (play/pause/step, like the prototype `gp100-paddle-mapping.html`) for
   paddle macros (pick paddle → pick button → guided record → live verify), RGB modes/brightness, vibration level, turbo + rate,
   mode switching, calibration, sleep/lock. A saved local "my setup" record.
6. **Polish and ship.** *(done 2026-12-16)* App icon, about/help, error states (no controller, wrong mode), settings persistence, installer + portable exe,
   README for friends (SmartScreen "unknown publisher" note), version 0.1.0.
6b. **Config-protocol research** *(done 2026-12-16, not pursued)*: can the app set things on the controller for the user? Findings in
   `docs/research-config-protocol.md`; README asks others to report if they find a working route.
7. **GP100 profile** *(done 2026-12-16)*: spec from step 1 → second profile + original art (layout from public product photos); picker enables it
   with an "Untested" badge. Every guide now has a `verified` status: only the NS paddle-map guide is hardware-verified; the rest show
   "Untested on a real controller: tell us if it works" with a prefilled GitHub issue link. GP100 modes are `detectable: false`
   (USB ids unknown and probably shared with the NS), so the app trusts the picked model and says "XInput controller".

## Rules for every step session

- Work only in this repository; read `docs/PLAN.md` first.
- Never send output/feature reports to the controller or the dongle's vendor interface.
- Commit at the end of the step on `main` with a clear message. **No `Co-Authored-By` or any AI attribution in commits.**
- Finish with a short report: what was done, what's verified, open questions.
