//! Device layer (step 3 of docs/PLAN.md).
//!
//! - XInput polling at ~250 Hz on a background thread; snapshots go to the UI
//!   as the `pad-state` event (~60 Hz, plus at once on connect/disconnect).
//! - Connection-mode detection from Windows' PnP database (read-only SetupAPI;
//!   no device is opened).
//! - Battery where the OS really knows it (XInput / Windows Bluetooth battery).
//! - Rumble through XInputSetState with an automatic stop.
//!
//! Hard rule: read-only HID. Never send output/feature reports to the
//! controller or to the dongle's `1A34:F517` vendor interface (firmware only).
//! XInputSetState (rumble) is the only write and it goes through the standard API.

pub mod model;
#[cfg(windows)]
pub mod pnp;
#[cfg(windows)]
pub mod xinput;

pub use imp::*;

#[cfg(windows)]
mod imp {
    use std::sync::atomic::{AtomicI32, AtomicU64, Ordering};
    use std::sync::{Arc, Mutex};
    use std::thread;
    use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

    use tauri::{AppHandle, Emitter, Manager, State};

    use super::model::{self, BatteryReport, Detection, PadState, PnpNode};
    use super::{pnp, xinput};

    pub const STATE_EVENT: &str = "pad-state";
    const POLL_PERIOD: Duration = Duration::from_millis(4); // ~250 Hz
    const EMIT_PERIOD: Duration = Duration::from_millis(16); // ~60 Hz to the UI
    const SCAN_PERIOD: Duration = Duration::from_millis(1000); // empty slots

    pub struct Device {
        state: Mutex<PadState>,
        /// Bumped by every rumble command; a pending auto-stop only fires if unchanged.
        rumble_gen: AtomicU64,
        /// XInput slot the user picked (0..=3), or -1 for automatic.
        preferred: AtomicI32,
    }

    impl Default for Device {
        fn default() -> Self {
            Self { state: Mutex::default(), rumble_gen: AtomicU64::new(0), preferred: AtomicI32::new(-1) }
        }
    }

    pub type Shared = Arc<Device>;

    fn now_ms() -> u64 {
        SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
    }

    /// Starts the polling thread. Call once from the Tauri `setup` hook.
    pub fn start(app: &AppHandle) {
        let dev: Shared = Arc::default();
        app.manage(dev.clone());
        let app = app.clone();
        thread::Builder::new()
            .name("xinput-poll".into())
            .spawn(move || poll_loop(app, dev))
            .expect("spawn xinput poller");
    }

    fn poll_loop(app: AppHandle, dev: Shared) {
        let guide_api = xinput::guide_api_available();
        let mut slots = [false; 4];
        let mut active: Option<u32> = None;
        let mut last_scan = Instant::now() - SCAN_PERIOD;
        let mut last_emit = Instant::now();
        let mut guide_seen = false;
        let mut last_packet = 0u32;
        let (mut polls, mut packets) = (0u32, 0u32);
        let mut rate_window = Instant::now();
        let (mut poll_hz, mut packet_hz) = (0f32, 0f32);
        let mut prev_connected = None;
        let mut presses = model::PressTracker::default();

        loop {
            let tick = Instant::now();

            // Look for pads in the other slots now and then (empty slots are slow to query).
            if active.is_none() || last_scan.elapsed() >= SCAN_PERIOD {
                for s in 0..4u32 {
                    if Some(s) != active {
                        slots[s as usize] = xinput::read(s).is_some();
                    }
                }
                last_scan = Instant::now();
            }
            let preferred = u32::try_from(dev.preferred.load(Ordering::Relaxed)).ok();
            active = model::choose_slot(slots, active, preferred);

            let mut snap = PadState { guide_api, ..Default::default() };
            if let Some(slot) = active {
                match xinput::read(slot) {
                    Some(raw) => {
                        let g = raw.gamepad;
                        snap = PadState::from_raw(
                            g.wButtons.0,
                            g.bLeftTrigger,
                            g.bRightTrigger,
                            g.sThumbLX,
                            g.sThumbLY,
                            g.sThumbRX,
                            g.sThumbRY,
                        );
                        snap.guide_api = guide_api;
                        snap.slot = Some(slot);
                        snap.packet = raw.packet;
                        slots[slot as usize] = true;
                        if raw.packet != last_packet {
                            packets += 1;
                            last_packet = raw.packet;
                        }
                        guide_seen |= g.wButtons.0 & model::GUIDE_BIT != 0;
                    }
                    None => {
                        slots[slot as usize] = false;
                        active = None;
                        last_scan = Instant::now() - SCAN_PERIOD; // rescan next tick
                    }
                }
            }
            polls += 1;

            if rate_window.elapsed() >= Duration::from_secs(1) {
                let secs = rate_window.elapsed().as_secs_f32();
                poll_hz = polls as f32 / secs;
                packet_hz = packets as f32 / secs;
                polls = 0;
                packets = 0;
                rate_window = Instant::now();
            }

            snap.slots = slots;
            snap.preferred_slot = preferred;
            snap.guide_seen = guide_seen;
            snap.poll_hz = poll_hz;
            snap.packet_hz = packet_hz;
            snap.timestamp_ms = now_ms();
            presses.update(&model::PressTracker::down_names(&snap), snap.timestamp_ms);
            presses.fill(&mut snap);

            let changed = prev_connected != Some(snap.connected);
            prev_connected = Some(snap.connected);
            if changed || last_emit.elapsed() >= EMIT_PERIOD {
                let _ = app.emit(STATE_EVENT, &snap);
                last_emit = Instant::now();
            }
            if let Ok(mut s) = dev.state.lock() {
                *s = snap;
            }

            if let Some(rest) = POLL_PERIOD.checked_sub(tick.elapsed()) {
                thread::sleep(rest);
            }
        }
    }

    fn detect_now() -> (Detection, Vec<pnp::NodeEx>) {
        let nodes = pnp::snapshot();
        let plain: Vec<PnpNode> = nodes.iter().map(|n| n.node.clone()).collect();
        (model::classify(&plain), nodes)
    }

    /// Latest snapshot (same shape as the `pad-state` event).
    #[tauri::command]
    pub fn device_state(dev: State<'_, Shared>) -> PadState {
        dev.state.lock().map(|s| s.clone()).unwrap_or_default()
    }

    /// Which connection mode the pad is in, from a read-only PnP scan.
    #[tauri::command]
    pub async fn device_detect() -> Detection {
        detect_now().0
    }

    /// Battery, honestly: null where the OS has no real reading.
    #[tauri::command]
    pub async fn device_battery(dev: State<'_, Shared>) -> Result<BatteryReport, ()> {
        let slot = dev.state.lock().ok().and_then(|s| s.slot);
        let (det, nodes) = detect_now();
        let xi = slot.and_then(xinput::battery);

        // Windows' Bluetooth battery byte for the detected BT pad (any node with its address).
        let bt_percent = det
            .devices
            .iter()
            .filter(|d| matches!(d.mode_id.as_deref(), Some("bluetooth") | Some("switch")))
            .filter_map(|d| pnp::bt_address(&d.instance_id))
            .find_map(|addr| {
                nodes
                    .iter()
                    .filter(|n| pnp::bt_address(&n.node.instance_id).as_deref() == Some(addr.as_str()))
                    .find_map(|n| n.bt_battery)
            });

        Ok(model::interpret_battery(det.mode_id.as_deref(), xi, bt_percent))
    }

    /// Sets the motors (0..=65535) for `duration_ms` (max 3000), then stops them.
    #[tauri::command]
    pub fn device_rumble(
        dev: State<'_, Shared>,
        left: f64,
        right: f64,
        duration_ms: f64,
    ) -> Result<(), String> {
        let slot = dev.state.lock().ok().and_then(|s| s.slot).ok_or("No XInput controller connected")?;
        let (l, r, ms) = model::clamp_rumble(left, right, duration_ms);
        let generation = dev.rumble_gen.fetch_add(1, Ordering::SeqCst) + 1;
        if !xinput::set_vibration(slot, l, r) {
            return Err("XInputSetState failed".into());
        }
        let dev = Arc::clone(&dev);
        thread::spawn(move || {
            thread::sleep(Duration::from_millis(ms as u64));
            if dev.rumble_gen.load(Ordering::SeqCst) == generation {
                xinput::set_vibration(slot, 0, 0);
            }
        });
        Ok(())
    }

    /// Picks which XInput slot to show when more than one pad is connected
    /// (0..=3), or `None` to go back to automatic. Reads only; sends nothing.
    #[tauri::command]
    pub fn device_set_slot(dev: State<'_, Shared>, slot: Option<u32>) -> Result<(), String> {
        let v = match slot {
            None => -1,
            Some(s) if s < 4 => s as i32,
            Some(s) => return Err(format!("No XInput slot {}", s + 1)),
        };
        dev.preferred.store(v, Ordering::Relaxed);
        Ok(())
    }

    /// Stops both motors on every slot that has a pad.
    #[tauri::command]
    pub fn device_rumble_stop(dev: State<'_, Shared>) {
        dev.rumble_gen.fetch_add(1, Ordering::SeqCst);
        let slots = dev.state.lock().map(|s| s.slots).unwrap_or_default();
        for (i, _) in slots.iter().enumerate().filter(|(_, p)| **p) {
            xinput::set_vibration(i as u32, 0, 0);
        }
    }
}

#[cfg(not(windows))]
mod imp {
    //! Non-Windows builds: no device access (the app targets Windows).
    use super::model::{BatteryReport, Detection, PadState};
    pub fn start(_app: &tauri::AppHandle) {}
    #[tauri::command]
    pub fn device_state() -> PadState {
        PadState::default()
    }
    #[tauri::command]
    pub async fn device_detect() -> Detection {
        super::model::classify(&[])
    }
    #[tauri::command]
    pub async fn device_battery() -> Result<BatteryReport, ()> {
        Ok(super::model::interpret_battery(None, None, None))
    }
    #[tauri::command]
    pub fn device_rumble(_left: f64, _right: f64, _duration_ms: f64) -> Result<(), String> {
        Err("Not supported on this OS".into())
    }
    #[tauri::command]
    pub fn device_rumble_stop() {}
    #[tauri::command]
    pub fn device_set_slot(_slot: Option<u32>) -> Result<(), String> {
        Ok(())
    }
}
