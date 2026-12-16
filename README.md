# GP100 Companion

A small Windows app for the **AJAZZ GP100 NS** gamepad: a live button tester, a rumble test, and
step-by-step guides for the settings you make on the controller itself (back paddles and macros, RGB,
vibration level, turbo, modes and pairing). The plain **AJAZZ GP100** has its own profile too, marked
**untested**: it's built from the manual, and nobody here owns one yet.

> **Unofficial.** This is a fan-made project. It is not affiliated with or endorsed by AJAZZ.
> "AJAZZ" and "GP100" are used only to say which controller the app is for.

![The tester page: front and back of the controller with live highlights, sticks, triggers and the rumble test](docs/img/tester.png)

**Status: `0.1.0`**, early release. Tested on Windows 11 with a GP100 NS on the 2.4 GHz dongle. Plain GP100
support and most guides are untested on real hardware: feedback welcome.
Bluetooth and the wired modes are detected, but have had less testing.

### Help us verify the guides

Only the paddle guide (put a button on M1/M2 and check it holds) has been done on a real GP100 NS.
Every other guide, and the whole plain GP100 profile, has only been played through on screen. Those
guides carry an **Untested** badge with a **tell us if it works** link. It opens a GitHub issue with the
guide name, controller model and app version already filled in, and nothing else. A quick "worked" or
"the light was blue, not red" helps a lot.

## What it does

- **Tester:** every button, both sticks (with deadzone ring and drift trail), both triggers, connection
  mode (dongle, cable, Bluetooth, D-INPUT, Switch Pro) and the polling rate, live.
- **Rumble test:** left motor, right motor or both, with a strength slider.
- **Guides:** animated walkthroughs for each on-controller setting, with a live check where the PC can
  see the result (for example "press M1 now" and the tester shows the button you recorded).
- **My Setup:** a local note of what you set (paddle → button, RGB mode, vibration, turbo), because
  the controller can't be read back.
- **About & Help:** a short FAQ and a **Report a problem** button that opens a GitHub issue with the app
  version, connection mode and Windows version filled in (you see the text first; nothing else is included).
- **Settings:** light/dark theme, the update check, and "reset all data". If several controllers are
  connected, the app asks which one to show.

**Update check:** once a day at most, the app asks the GitHub API which releases exist and shows a notice
if there's a newer one. It never downloads anything. Turn it off under Settings.

## What it can't do

- **It can't change the controller's settings.** The GP100 NS has no settings channel to the PC: paddles,
  RGB, vibration and turbo are only set with button combos on the controller. The app shows you the combos.
- **No battery level.** The controller doesn't report it (XInput says "wired, full" on the dongle; nothing
  over Bluetooth).
- The only thing the app ever sends to the controller is the rumble test. It never writes to the dongle's
  firmware-update interface (`1A34:F517`).

### Help wanted: setting things from the PC

We looked into whether the app could change settings for you (record paddle macros, set RGB, vibration
or turbo) instead of only guiding you through the combos. The full findings, with sources, are in
[docs/research-config-protocol.md](docs/research-config-protocol.md). In short:

| Route | Status |
|---|---|
| Pressing the combo buttons from the PC | Not possible: the controller reads combos from its own physical buttons |
| XInput / Xbox Bluetooth output | Not possible: rumble (and a player light) only |
| Dongle's `1A34:F517` "Receiver Update" interface | Firmware-update channel, protocol unknown. **Risk of bricking the dongle** |
| Switch Pro mode commands (`057E:2009`) | Standard reads may work; no known way to change settings |
| **GameMacro** phone app (iPhone; documented for the plain GP100) | Unknown whether the GP100 NS supports it |

This project doesn't pursue these further. If you find a way that works on the GP100 NS, such as a
settings protocol, the GameMacro app pairing with it, or an official tool, please
[open an issue](https://github.com/AsefHossainKhan/ajazz-gp100-companion/issues) with what you tried.
Anything that writes to the controller or dongle is **at your own risk**: a failed firmware write can
leave it unusable.

## Download and install

Get the latest build from the [Releases](https://github.com/AsefHossainKhan/ajazz-gp100-companion/releases) page.
There are two files; pick one:

| File | What |
|---|---|
| `GP100-Companion-<version>-setup.exe` | **Installer.** Installs for your user only (no admin), adds a Start menu entry and an uninstaller. |
| `GP100-Companion-<version>-portable.exe` | **Portable.** One exe, nothing installed. Put it anywhere and run it. |

`SHA256SUMS.txt` lists the checksums if you want to check the download
(`Get-FileHash <file>` in PowerShell).

**Windows SmartScreen warning.** The app isn't code-signed, so Windows may say *"Windows protected your PC"*
with an *unknown publisher*. Click **More info**, then **Run anyway**. Only do this for a file you
downloaded from this repository's Releases page.

**Requirements:** Windows 10 or 11 (64-bit) with the Microsoft Edge **WebView2** runtime. It comes with
Windows 10/11, so you almost certainly have it. If the app doesn't open, install the
[WebView2 Evergreen runtime](https://developer.microsoft.com/microsoft-edge/webview2/).

## Build from source

You need:

- [Node.js](https://nodejs.org/) 22+ and [pnpm](https://pnpm.io/)
- [Rust](https://rustup.rs/) stable with the MSVC toolchain (`x86_64-pc-windows-msvc`)
- Visual Studio Build Tools with "Desktop development with C++" (MSVC + Windows SDK)

```powershell
pnpm install
pnpm tauri dev      # run the app with hot reload
pnpm check          # type-check + tests (vitest)
cd src-tauri; cargo test; cd ..
pnpm tauri build    # release exe + NSIS installer
```

The build puts `gp100-companion.exe` (the portable exe) in `src-tauri/target/release/` and the installer in
`src-tauri/target/release/bundle/nsis/`.

## Project layout

| Path | What |
|---|---|
| `src/profiles/` | Controller profiles as data (`gp100ns.json`, `gp100.json` stub) and their schema (zod) |
| `src/app/` | App root, model picker, sidebar shell |
| `src/pages/` | Tester, guide pages, Paddles, My Setup, About |
| `src/art/` | Controller drawings (SVG front/back) with live highlights |
| `src/guides/` | Walkthrough player and live checks |
| `src/device/` | UI side of the device layer (types, Tauri bridge, React hook) |
| `src/setup/` | My Setup record (local storage) |
| `src-tauri/src/device/` | Rust device layer: XInput polling, PnP-based mode detection, rumble |
| `src-tauri/examples/probe.rs` | Command-line probe that prints what the device layer sees |
| `docs/` | Project plan, sourced controller specs, original HTML prototype |

Walkthrough steps use `{variable}` tokens (e.g. `{paddle}`) in `text` and `highlight`; a walkthrough's
`variables` lists the control ids the user picks from.

## Making a release

Releases are built by GitHub Actions (`.github/workflows/release.yml`) on a `v*` tag. CI
(`.github/workflows/ci.yml`) runs `pnpm check` and `cargo test` on every push and pull request.

1. Bump the version everywhere (package.json, Cargo.toml, Cargo.lock, tauri.conf.json):
   `pnpm version:set 0.2.0` (or `0.2.0-alpha.2` for a pre-release).
2. Commit and push to `main`; wait for CI to pass.
3. Tag and push the tag: `git tag v0.2.0` then `git push origin v0.2.0`.
4. The Release workflow checks that the tag matches the app version, builds on `windows-latest`, and
   uploads `GP100-Companion-<version>-setup.exe`, `GP100-Companion-<version>-portable.exe` and
   `SHA256SUMS.txt` to a **draft** release (marked pre-release when the version has a `-`).
5. Open the draft on the Releases page, check the notes and files, and click **Publish release**.

## Contributing

Issues and pull requests are welcome, especially:

- Results from a GP100 NS over Bluetooth or in the wired D-INPUT / Switch Pro modes.
- Answers to the open questions on the guide pages (things the manual leaves unclear).
- Plain GP100 owners: the GP100 profile is untested. Tell us which guides work, and what Windows shows the
  controller as (Device Manager or `cargo run --example probe` in `src-tauri`).

Please run `pnpm check` and `cargo test` before opening a PR. Never add code that writes to the controller
or the dongle's vendor interface: a bad write can brick it.

## License

[MIT](LICENSE). Controller names are trademarks of their owners and are used only for identification.
