# GP100 Companion

Windows companion app for AJAZZ GP100-family controllers (GP100 NS first, plain GP100 later).
Button tester, rumble test and guided on-controller setup walkthroughs. See [docs/PLAN.md](docs/PLAN.md).

The controller has no writable settings channel. The app never sends anything to the pad except
an XInput rumble test, and never writes to the dongle's `1A34:F517` "Receiver Update" interface.

## Develop

Needs Node 22+, pnpm, Rust stable (MSVC) and VS Build Tools with the C++ tools + Windows SDK.

```powershell
pnpm install
pnpm tauri dev      # run the app
pnpm check          # type-check + profile tests
pnpm tauri build    # release exe + NSIS installer under src-tauri/target/release/
```

## Layout

| Path | What |
|---|---|
| `src/profiles/schema.ts` | Profile schema (zod; types inferred) + `validateProfile()` with cross-reference checks |
| `src/profiles/gp100ns.json` | GP100 NS profile from `docs/controller-spec-gp100ns.md`: modes, controls, lights, battery, walkthroughs |
| `src/profiles/gp100.json` | Plain GP100 stub (`available: false`) |
| `src/profiles/profiles.test.ts` | Validates every bundled profile (vitest) |
| `src/app/` | App root, model picker, sidebar shell, localStorage for the chosen model |
| `src/pages/` | Page registry + placeholder pages (tester, walkthrough pages, About) |
| `src/device/types.ts` | `DeviceSource` interface the UI uses; `nullDevice` until step 3 |
| `src-tauri/src/device/` | Rust device layer (empty; step 3) |
| `docs/` | Plan, sourced controller specs, original HTML prototype |

Walkthrough steps use `{variable}` tokens (e.g. `{paddle}`) in `text` and `highlight`; the
walkthrough's `variables` lists the control ids the user picks from.
