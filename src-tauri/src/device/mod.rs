//! Device layer (step 3 of docs/PLAN.md). Empty for now.
//!
//! Planned:
//! - XInput polling (~250 Hz) streamed to the UI as events.
//! - Connection-mode detection by VID/PID (read-only `hidapi` enumeration).
//! - Battery where the OS exposes it; rumble via XInputSetState.
//!
//! Hard rule: read-only HID. Never send output/feature reports to the
//! controller or to the dongle's `1A34:F517` vendor interface (firmware only).
