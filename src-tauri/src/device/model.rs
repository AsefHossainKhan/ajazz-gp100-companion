//! Pure, platform-free parts of the device layer: state types, stick/trigger
//! math, connection-mode classification and battery interpretation.
//! Everything here is unit-tested and never touches hardware.

use std::collections::BTreeMap;

use serde::Serialize;

// ---------- XInput button bits ----------

/// XInput button bits, named like `XInputButton` in `src/profiles/schema.ts`.
/// GUIDE (0x0400) only appears through the undocumented `XInputGetStateEx`.
pub const BUTTONS: [(&str, u16); 15] = [
    ("DPAD_UP", 0x0001),
    ("DPAD_DOWN", 0x0002),
    ("DPAD_LEFT", 0x0004),
    ("DPAD_RIGHT", 0x0008),
    ("START", 0x0010),
    ("BACK", 0x0020),
    ("LEFT_THUMB", 0x0040),
    ("RIGHT_THUMB", 0x0080),
    ("LEFT_SHOULDER", 0x0100),
    ("RIGHT_SHOULDER", 0x0200),
    ("GUIDE", 0x0400),
    ("A", 0x1000),
    ("B", 0x2000),
    ("X", 0x4000),
    ("Y", 0x8000),
];
pub const GUIDE_BIT: u16 = 0x0400;

/// Names of the buttons whose bits are set, in `BUTTONS` order.
pub fn pressed_buttons(bits: u16) -> Vec<&'static str> {
    BUTTONS.iter().filter(|(_, b)| bits & b != 0).map(|(n, _)| *n).collect()
}

// ---------- stick / trigger math ----------

/// XInput's recommended deadzones (XINPUT_GAMEPAD_*_THUMB_DEADZONE, _TRIGGER_THRESHOLD).
pub const LEFT_STICK_DEADZONE: f32 = 7849.0;
pub const RIGHT_STICK_DEADZONE: f32 = 8689.0;
pub const TRIGGER_THRESHOLD: u8 = 30;

/// Maps a raw axis (-32768..=32767) to -1.0..=1.0, symmetric (both ends reach ±1).
pub fn normalize_axis(v: i16) -> f32 {
    if v < 0 { v as f32 / 32768.0 } else { v as f32 / 32767.0 }
}

/// Maps a raw trigger (0..=255) to 0.0..=1.0.
pub fn normalize_trigger(v: u8) -> f32 {
    v as f32 / 255.0
}

/// Radial deadzone with rescale: inside `deadzone` (raw units) → (0,0); outside,
/// the magnitude is rescaled so it ramps from 0 at the edge to 1 at full tilt.
/// Input and output are normalized (-1..=1); the output magnitude is capped at 1.
pub fn radial_deadzone(x: f32, y: f32, deadzone_raw: f32) -> (f32, f32) {
    let dz = (deadzone_raw / 32767.0).clamp(0.0, 0.99);
    let mag = (x * x + y * y).sqrt();
    if mag <= dz {
        return (0.0, 0.0);
    }
    let scaled = ((mag - dz) / (1.0 - dz)).min(1.0);
    (x / mag * scaled, y / mag * scaled)
}

/// Trigger with threshold, rescaled to 0..=1 above it.
pub fn trigger_with_threshold(v: u8, threshold: u8) -> f32 {
    if v <= threshold {
        0.0
    } else {
        (v - threshold) as f32 / (255 - threshold) as f32
    }
}

#[derive(Clone, Copy, Debug, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Stick {
    /// Raw XInput value, -32768..=32767 (up = positive y).
    pub x: i16,
    pub y: i16,
    /// Normalized -1..=1, no deadzone.
    pub nx: f32,
    pub ny: f32,
    /// Normalized with XInput's recommended radial deadzone.
    pub dx: f32,
    pub dy: f32,
}

impl Stick {
    pub fn new(x: i16, y: i16, deadzone_raw: f32) -> Self {
        let (nx, ny) = (normalize_axis(x), normalize_axis(y));
        let (dx, dy) = radial_deadzone(nx, ny, deadzone_raw);
        Self { x, y, nx, ny, dx, dy }
    }
}

#[derive(Clone, Copy, Debug, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Trigger {
    /// Raw 0..=255.
    pub raw: u8,
    /// 0..=1, no threshold.
    pub value: f32,
    /// 0..=1 above XInput's threshold (30), rescaled.
    pub dvalue: f32,
    /// True above XInput's threshold (30).
    pub pressed: bool,
}

impl Trigger {
    pub fn new(raw: u8) -> Self {
        Self {
            raw,
            value: normalize_trigger(raw),
            dvalue: trigger_with_threshold(raw, TRIGGER_THRESHOLD),
            pressed: raw > TRIGGER_THRESHOLD,
        }
    }
}

/// One snapshot streamed to the UI as the `pad-state` event.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PadState {
    pub connected: bool,
    /// XInput user index 0..=3 of the pad shown; null when none.
    pub slot: Option<u32>,
    /// Which slots have a pad, [0..=3].
    pub slots: [bool; 4],
    /// Slot the user picked when more than one pad is connected; null = automatic.
    pub preferred_slot: Option<u32>,
    /// XInput dwPacketNumber (changes whenever the pad's input changes).
    pub packet: u32,
    /// Raw wButtons (incl. GUIDE bit when XInputGetStateEx is used).
    pub buttons_raw: u16,
    /// Names of the pressed buttons (XInputButton names).
    pub pressed: Vec<&'static str>,
    pub left_stick: Stick,
    pub right_stick: Stick,
    pub left_trigger: Trigger,
    pub right_trigger: Trigger,
    /// True when the hidden XInputGetStateEx (ordinal 100) is in use, so GUIDE can show up.
    pub guide_api: bool,
    /// True once GUIDE has been seen pressed this session (proves the pad sends Home).
    pub guide_seen: bool,
    /// Measured polling rate and packet-number change rate (per second). On the
    /// dongle the packet number advances on every read, even with no input.
    pub poll_hz: f32,
    pub packet_hz: f32,
    /// Milliseconds since the Unix epoch.
    pub timestamp_ms: u64,
    /// Press counts since the app started, counted at the poll rate (~250 Hz) so
    /// taps shorter than one UI frame still show up. Keys: XInput button names,
    /// plus "LT"/"RT" for the triggers (above XInput's threshold).
    pub press_counts: BTreeMap<&'static str, u32>,
    /// How long (ms) the last finished press of each input lasted.
    pub last_hold_ms: BTreeMap<&'static str, u32>,
}

impl PadState {
    pub fn from_raw(buttons: u16, lt: u8, rt: u8, lx: i16, ly: i16, rx: i16, ry: i16) -> Self {
        Self {
            connected: true,
            buttons_raw: buttons,
            pressed: pressed_buttons(buttons),
            left_stick: Stick::new(lx, ly, LEFT_STICK_DEADZONE),
            right_stick: Stick::new(rx, ry, RIGHT_STICK_DEADZONE),
            left_trigger: Trigger::new(lt),
            right_trigger: Trigger::new(rt),
            ..Default::default()
        }
    }
}

// ---------- press tracking ----------

/// Counts presses and measures how long each lasted, at the poll rate.
#[derive(Clone, Debug, Default)]
pub struct PressTracker {
    counts: BTreeMap<&'static str, u32>,
    down_since: BTreeMap<&'static str, u64>,
    last_hold: BTreeMap<&'static str, u32>,
}

impl PressTracker {
    /// Names that are down in a snapshot: buttons, plus "LT"/"RT" past the threshold.
    pub fn down_names(s: &PadState) -> Vec<&'static str> {
        let mut v = s.pressed.clone();
        if s.left_trigger.pressed {
            v.push("LT");
        }
        if s.right_trigger.pressed {
            v.push("RT");
        }
        v
    }

    /// Feed what is down now (empty when the pad is gone: open presses end).
    pub fn update(&mut self, down: &[&'static str], now_ms: u64) {
        for &name in down {
            if !self.down_since.contains_key(name) {
                self.down_since.insert(name, now_ms);
                *self.counts.entry(name).or_insert(0) += 1;
            }
        }
        let released: Vec<&'static str> =
            self.down_since.keys().copied().filter(|k| !down.contains(k)).collect();
        for name in released {
            if let Some(t0) = self.down_since.remove(name) {
                self.last_hold.insert(name, now_ms.saturating_sub(t0).min(u32::MAX as u64) as u32);
            }
        }
    }

    /// Copies the counters into a snapshot.
    pub fn fill(&self, s: &mut PadState) {
        s.press_counts = self.counts.clone();
        s.last_hold_ms = self.last_hold.clone();
    }
}

// ---------- detection ----------

/// One PnP device node, as read (read-only) from SetupAPI.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PnpNode {
    pub instance_id: String,
    pub present: bool,
    pub name: Option<String>,
    /// iProduct string the device reported on the bus.
    pub bus_desc: Option<String>,
    pub parent: Option<String>,
    pub location: Option<String>,
    pub hardware_ids: Vec<String>,
    pub compatible_ids: Vec<String>,
}

impl PnpNode {
    pub fn enumerator(&self) -> &str {
        self.instance_id.split('\\').next().unwrap_or("")
    }

    /// (VID, PID) parsed from the instance id or hardware ids (`VID_xxxx&PID_xxxx`).
    pub fn usb_id(&self) -> Option<(u16, u16)> {
        std::iter::once(&self.instance_id).chain(self.hardware_ids.iter()).find_map(|s| parse_vid_pid(s))
    }

    /// Identifies the physical USB port: same parent hub + same port → same key.
    pub fn port_key(&self) -> Option<String> {
        match (&self.parent, &self.location) {
            (Some(p), Some(l)) => Some(format!("{}|{}", p.to_ascii_uppercase(), l.to_ascii_uppercase())),
            _ => None,
        }
    }

    fn is_hid_gamepad(&self) -> bool {
        self.hardware_ids
            .iter()
            .chain(self.compatible_ids.iter())
            .any(|h| {
                let h = h.to_ascii_uppercase();
                h.contains("HID_DEVICE_UP:0001_U:0005") || h.contains("HID_DEVICE_UP:0001_U:0004")
            })
    }

    fn label(&self) -> String {
        self.name.clone().or_else(|| self.bus_desc.clone()).unwrap_or_default().to_lowercase()
    }
}

/// Parses `VID_045E&PID_028E` (case-insensitive) anywhere in `s`, or the
/// Bluetooth form `VID&0002045E_PID&02FD` (4-digit source prefix, then the id).
pub fn parse_vid_pid(s: &str) -> Option<(u16, u16)> {
    let up = s.to_ascii_uppercase();
    if let (Some(v), Some(p)) = (up.find("VID&"), up.find("_PID&")) {
        let vid = u16::from_str_radix(up.get(v + 8..v + 12)?, 16).ok()?;
        let pid = u16::from_str_radix(up.get(p + 5..p + 9)?, 16).ok()?;
        return Some((vid, pid));
    }
    let v = up.find("VID_")?;
    let vid = u16::from_str_radix(up.get(v + 4..v + 8)?, 16).ok()?;
    let p = up.find("PID_")?;
    let pid = u16::from_str_radix(up.get(p + 4..p + 8)?, 16).ok()?;
    Some((vid, pid))
}

pub const XBOX360: (u16, u16) = (0x045E, 0x028E);
pub const RECEIVER_UPDATE: (u16, u16) = (0x1A34, 0xF517);
pub const SWITCH_PRO: (u16, u16) = (0x057E, 0x2009);
/// GP100 NS in wired D-INPUT mode (seen 2026-12-16). 0079 is a generic gamepad-chip vendor id.
pub const GP100NS_DINPUT: (u16, u16) = (0x0079, 0x181C);

/// A device that matters to the app, with its guessed connection mode.
#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DetectedDevice {
    /// `connectionModes[].id` in the profile, or null for an unknown gamepad.
    pub mode_id: Option<String>,
    /// "C" confirmed, "L" likely, "G" guess.
    pub confidence: &'static str,
    /// Plain-words reason for the guess.
    pub reason: String,
    pub vid: Option<String>,
    pub pid: Option<String>,
    pub product: Option<String>,
    pub instance_id: String,
    /// True for interfaces the app must never send anything to.
    pub never_write: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Detection {
    /// The best guess for how the pad is connected right now, or null.
    pub mode_id: Option<String>,
    /// "absent" | "linked" (pad talking through it) | "waiting" (plugged in, pad not linked).
    pub dongle: &'static str,
    pub devices: Vec<DetectedDevice>,
}

fn hex(v: u16) -> String {
    format!("{v:04X}")
}

/// Works out what is connected from a PnP snapshot (present and remembered nodes).
///
/// The GP100 NS dongle is one USB device that changes identity: `045E:028E`
/// while the pad is linked over 2.4 GHz, `1A34:F517` "Receiver Update" when it
/// is not (pad asleep, off, or on the cable). Windows remembers both on the same
/// hub port, so a present `045E:028E` on a port that has ever shown `1A34:F517`
/// is the dongle; elsewhere it is the cable.
pub fn classify(nodes: &[PnpNode]) -> Detection {
    let receiver_ports: Vec<String> = nodes
        .iter()
        .filter(|n| n.enumerator().eq_ignore_ascii_case("USB") && n.usb_id() == Some(RECEIVER_UPDATE))
        .filter_map(|n| n.port_key())
        .collect();

    let mut devices = Vec::new();
    for n in nodes.iter().filter(|n| n.present) {
        let en = n.enumerator().to_ascii_uppercase();
        let id = n.usb_id();
        let product = n.bus_desc.clone().or_else(|| n.name.clone());
        let mk = |mode: Option<&str>, confidence, reason: String, never_write| DetectedDevice {
            mode_id: mode.map(str::to_string),
            confidence,
            reason,
            vid: id.map(|i| hex(i.0)),
            pid: id.map(|i| hex(i.1)),
            product: product.clone(),
            instance_id: n.instance_id.clone(),
            never_write,
        };

        if en == "USB" && id == Some(XBOX360) && !n.instance_id.to_ascii_uppercase().contains("&IG_") {
            let on_dongle_port = n.port_key().is_some_and(|k| receiver_ports.contains(&k));
            if on_dongle_port {
                devices.push(mk(
                    Some("dongle"),
                    "C",
                    "045E:028E on the USB port where the 1A34:F517 receiver has appeared".into(),
                    false,
                ));
            } else {
                let gp_like = n.compatible_ids.iter().any(|c| c.eq_ignore_ascii_case("USB\\MS_COMP_XUSB10"));
                devices.push(mk(
                    Some("wired-xinput"),
                    if gp_like { "L" } else { "G" },
                    if gp_like {
                        "045E:028E on a port the dongle has never used (cable); MS_COMP_XUSB10 like the GP100".into()
                    } else {
                        "045E:028E on a port the dongle has never used; may be another Xbox 360-compatible pad".into()
                    },
                    false,
                ));
            }
        } else if en == "USB" && id == Some(RECEIVER_UPDATE) {
            devices.push(mk(
                Some("receiver-update"),
                "C",
                "Dongle plugged in, pad not linked over 2.4 GHz (asleep, off, or on the cable)".into(),
                true,
            ));
        } else if en == "USB" && id == Some(SWITCH_PRO) {
            devices.push(mk(
                Some("wired-switch-pro"),
                "L",
                "057E:2009 \"Pro Controller\" on USB: the pad's wired Switch mode (a real Pro Controller has the same id)".into(),
                false,
            ));
        } else if en == "USB" && id == Some(GP100NS_DINPUT) {
            devices.push(mk(Some("wired-dinput"), "C", "0079:181C on USB: the pad's wired D-INPUT mode".into(), false));
        } else if (en == "BTHENUM" || en == "BTHLE") && n.instance_id.to_ascii_uppercase().contains("\\DEV_") {
            let l = n.label();
            // The BT device node has no VID/PID; its service nodes (same address) carry it.
            let addr = n.instance_id.rsplit('_').next().unwrap_or("").to_ascii_uppercase();
            let bt_id = nodes
                .iter()
                .filter(|o| addr.len() == 12 && o.instance_id.to_ascii_uppercase().contains(&addr))
                .find_map(|o| parse_vid_pid(&o.instance_id));
            let mut push = |mode, conf, reason: &str| {
                let mut d = mk(Some(mode), conf, reason.into(), false);
                d.vid = bt_id.map(|i| hex(i.0));
                d.pid = bt_id.map(|i| hex(i.1));
                devices.push(d);
            };
            if l.contains("xbox wireless controller") {
                push("bluetooth", "C", "Bluetooth device named \"Xbox Wireless Controller\"");
            } else if l.contains("pro controller") {
                push("switch", "G", "Bluetooth device named \"Pro Controller\"");
            }
        } else if en == "HID" && n.is_hid_gamepad() && !n.instance_id.to_ascii_uppercase().contains("&IG_") {
            // Non-XInput gamepads (e.g. D-INPUT mode). XInput pads' HID nodes carry IG_xx.
            if let Some(i) = id {
                // Known ids are reported once, from their USB node.
                if ![RECEIVER_UPDATE, XBOX360, SWITCH_PRO, GP100NS_DINPUT].contains(&i) {
                    devices.push(mk(
                        None,
                        "G",
                        "HID gamepad that is not XInput (D-INPUT or Switch mode?)".into(),
                        false,
                    ));
                }
            }
        }
    }

    // Primary mode: prefer an actual pad link over the idle receiver.
    const ORDER: [&str; 6] = ["dongle", "wired-xinput", "bluetooth", "wired-switch-pro", "switch", "wired-dinput"];
    let mode_id = ORDER
        .iter()
        .find(|m| devices.iter().any(|d| d.mode_id.as_deref() == Some(**m)))
        .map(|m| m.to_string())
        .or_else(|| {
            devices.iter().any(|d| d.mode_id.as_deref() == Some("receiver-update")).then(|| "receiver-update".to_string())
        });

    let dongle = if devices.iter().any(|d| d.mode_id.as_deref() == Some("dongle")) {
        "linked"
    } else if devices.iter().any(|d| d.mode_id.as_deref() == Some("receiver-update")) {
        "waiting"
    } else {
        "absent"
    };

    Detection { mode_id, dongle, devices }
}

// ---------- battery ----------

/// XInput battery type/level (XINPUT_BATTERY_INFORMATION), raw.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct XInputBattery {
    pub battery_type: u8,
    pub level: u8,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BatteryReport {
    /// "xinput" | "bluetooth" | "none".
    pub source: &'static str,
    /// Exact percentage, when the OS has one (Bluetooth).
    pub percent: Option<u8>,
    /// XInput's coarse level: "empty" | "low" | "medium" | "full".
    pub level: Option<&'static str>,
    /// Null = not known.
    pub charging: Option<bool>,
    /// What XInput said, for the raw panel (e.g. "wired/full").
    pub xinput_raw: Option<String>,
    /// Plain-words explanation for the UI.
    pub note: String,
}

fn xinput_type_name(t: u8) -> &'static str {
    match t {
        0 => "disconnected",
        1 => "wired",
        2 => "alkaline",
        3 => "nimh",
        _ => "unknown",
    }
}

fn xinput_level_name(l: u8) -> &'static str {
    match l {
        0 => "empty",
        1 => "low",
        2 => "medium",
        _ => "full",
    }
}

/// Turns what the OS reports into an honest battery reading for the given mode.
pub fn interpret_battery(mode_id: Option<&str>, xinput: Option<XInputBattery>, bt_percent: Option<u8>) -> BatteryReport {
    let raw = xinput.map(|b| format!("{}/{}", xinput_type_name(b.battery_type), xinput_level_name(b.level)));
    let none = |note: &str| BatteryReport {
        source: "none",
        percent: None,
        level: None,
        charging: None,
        xinput_raw: raw.clone(),
        note: note.to_string(),
    };

    if let Some(p) = bt_percent {
        return BatteryReport {
            source: "bluetooth",
            percent: Some(p.min(100)),
            level: None,
            charging: None,
            xinput_raw: raw,
            note: "Read from Windows' Bluetooth battery property.".into(),
        };
    }
    match mode_id {
        Some("dongle") => none("Not reported: the 2.4 GHz dongle always tells Windows \"wired, full\"."),
        Some("wired-xinput") => none("Not reported on the cable. The pad charges while plugged in; watch its light."),
        _ => match xinput {
            Some(b) if b.battery_type == 2 || b.battery_type == 3 => BatteryReport {
                source: "xinput",
                percent: None,
                level: Some(xinput_level_name(b.level)),
                charging: None,
                xinput_raw: raw,
                note: "Coarse level from XInput (4 steps).".into(),
            },
            _ => none("Not reported in this mode."),
        },
    }
}

// ---------- rumble ----------

/// Longest rumble the app will ever run before auto-stopping.
pub const MAX_RUMBLE_MS: u32 = 3000;

/// Clamps a rumble request: motor speeds 0..=65535, duration 0..=MAX_RUMBLE_MS.
pub fn clamp_rumble(left: f64, right: f64, duration_ms: f64) -> (u16, u16, u32) {
    let m = |v: f64| if v.is_finite() { v.clamp(0.0, 65535.0) as u16 } else { 0 };
    let d = if duration_ms.is_finite() { duration_ms.clamp(0.0, MAX_RUMBLE_MS as f64) as u32 } else { 0 };
    (m(left), m(right), d)
}

/// Which XInput slot to show. The user's pick wins while that slot has a pad;
/// otherwise keep the current slot while it has one, else take the first pad.
pub fn choose_slot(slots: [bool; 4], active: Option<u32>, preferred: Option<u32>) -> Option<u32> {
    let has = |s: u32| s < 4 && slots[s as usize];
    match (preferred, active) {
        (Some(p), _) if has(p) => Some(p),
        (_, Some(a)) if has(a) => Some(a),
        _ => (0..4u32).find(|&s| has(s)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn choose_slot_prefers_the_users_pick() {
        let two = [true, false, true, false];
        assert_eq!(choose_slot(two, None, None), Some(0));
        assert_eq!(choose_slot(two, Some(2), None), Some(2), "keeps the current pad");
        assert_eq!(choose_slot(two, Some(0), Some(2)), Some(2), "user pick wins");
        assert_eq!(choose_slot([true, false, false, false], Some(0), Some(2)), Some(0), "pick gone: fall back");
        assert_eq!(choose_slot([false; 4], Some(1), Some(1)), None);
        assert_eq!(choose_slot(two, None, Some(9)), Some(0), "out of range pick ignored");
    }

    #[test]
    fn press_tracker_counts_taps_and_measures_holds() {
        let mut t = PressTracker::default();
        t.update(&["A"], 0);
        t.update(&["A"], 4);
        t.update(&[], 8); // 8 ms tap
        t.update(&["A", "RIGHT_THUMB"], 100);
        t.update(&["RIGHT_THUMB"], 104);
        t.update(&["RIGHT_THUMB"], 2100);
        t.update(&[], 2104);
        let mut s = PadState::default();
        t.fill(&mut s);
        assert_eq!(s.press_counts.get("A"), Some(&2));
        assert_eq!(s.press_counts.get("RIGHT_THUMB"), Some(&1));
        assert_eq!(s.last_hold_ms.get("A"), Some(&4));
        assert_eq!(s.last_hold_ms.get("RIGHT_THUMB"), Some(&2004));
    }

    #[test]
    fn press_tracker_names_triggers() {
        let s = PadState::from_raw(0x1000, 200, 0, 0, 0, 0, 0);
        assert_eq!(PressTracker::down_names(&s), vec!["A", "LT"]);
    }

    fn close(a: f32, b: f32) -> bool {
        (a - b).abs() < 1e-4
    }

    #[test]
    fn axis_normalization_reaches_both_ends() {
        assert_eq!(normalize_axis(0), 0.0);
        assert_eq!(normalize_axis(32767), 1.0);
        assert_eq!(normalize_axis(-32768), -1.0);
        assert!(close(normalize_axis(16384), 0.5));
        assert!(close(normalize_axis(-16384), -0.5));
    }

    #[test]
    fn trigger_normalization_and_threshold() {
        assert_eq!(normalize_trigger(0), 0.0);
        assert_eq!(normalize_trigger(255), 1.0);
        assert_eq!(trigger_with_threshold(30, 30), 0.0);
        assert_eq!(trigger_with_threshold(255, 30), 1.0);
        assert!(Trigger::new(31).pressed);
        assert!(!Trigger::new(30).pressed);
    }

    #[test]
    fn radial_deadzone_zeroes_inside_and_rescales_outside() {
        let dz = LEFT_STICK_DEADZONE / 32767.0;
        assert_eq!(radial_deadzone(dz * 0.99, 0.0, LEFT_STICK_DEADZONE), (0.0, 0.0));
        // Diagonal inside the circle but past the deadzone on neither axis alone.
        let d = dz * 0.7;
        assert_eq!(radial_deadzone(d, d, LEFT_STICK_DEADZONE), (0.0, 0.0));
        // Full tilt stays full and keeps direction.
        let (x, y) = radial_deadzone(1.0, 0.0, LEFT_STICK_DEADZONE);
        assert!(close(x, 1.0) && close(y, 0.0));
        let (x, y) = radial_deadzone(0.0, -1.0, LEFT_STICK_DEADZONE);
        assert!(close(x, 0.0) && close(y, -1.0));
        // Halfway between edge and full → 0.5.
        let (x, _) = radial_deadzone(dz + (1.0 - dz) / 2.0, 0.0, LEFT_STICK_DEADZONE);
        assert!(close(x, 0.5));
        // Corners (magnitude > 1) are capped at 1.
        let (x, y) = radial_deadzone(1.0, 1.0, LEFT_STICK_DEADZONE);
        assert!(close((x * x + y * y).sqrt(), 1.0));
    }

    #[test]
    fn buttons_decode_including_guide() {
        assert_eq!(pressed_buttons(0), Vec::<&str>::new());
        assert_eq!(pressed_buttons(0x1000 | 0x0400 | 0x0001), vec!["DPAD_UP", "GUIDE", "A"]);
        assert_eq!(pressed_buttons(0xFFFF).len(), 15);
        let s = PadState::from_raw(0x0080, 0, 255, -32768, 32767, 0, 0);
        assert_eq!(s.pressed, vec!["RIGHT_THUMB"]);
        assert_eq!(s.left_stick.nx, -1.0);
        assert!(s.right_trigger.pressed);
    }

    #[test]
    fn vid_pid_parsing() {
        assert_eq!(parse_vid_pid("USB\\VID_045E&PID_028E\\7&DD4F675&0&2"), Some((0x045E, 0x028E)));
        assert_eq!(parse_vid_pid("hid\\vid_1a34&pid_f517\\8&30"), Some((0x1A34, 0xF517)));
        assert_eq!(parse_vid_pid("BTHENUM\\DEV_112233445566"), None);
        assert_eq!(
            parse_vid_pid("BTHENUM\\{00001124-0000-1000-8000-00805F9B34FB}_VID&0002045E_PID&02FD\\A&2DD68AB9&0&001122334455_C00000000"),
            Some((0x045E, 0x02FD))
        );
    }

    const HUB: &str = "USB\\VID_FEED&PID_0002\\6&11d9f99&0&1";

    fn usb(id: &str, present: bool, port: &str, compat: &[&str]) -> PnpNode {
        PnpNode {
            instance_id: id.into(),
            present,
            bus_desc: Some("Controller".into()),
            parent: Some(HUB.into()),
            location: Some(port.into()),
            compatible_ids: compat.iter().map(|s| s.to_string()).collect(),
            ..Default::default()
        }
    }

    // Snapshot mirrors what the owner's PC showed on 2026-12-15.
    fn receiver(present: bool) -> PnpNode {
        usb("USB\\VID_1A34&PID_F517\\7&DD4F675&0&2", present, "Port_#0002.Hub_#0007", &[])
    }
    fn pad_on_dongle_port(present: bool) -> PnpNode {
        usb("USB\\VID_045E&PID_028E\\7&DD4F675&0&2", present, "Port_#0002.Hub_#0007", &["USB\\MS_COMP_XUSB10"])
    }
    fn pad_on_cable_port(present: bool) -> PnpNode {
        usb("USB\\VID_045E&PID_028E\\7&DD4F675&0&3", present, "Port_#0003.Hub_#0007", &["USB\\MS_COMP_XUSB10"])
    }

    #[test]
    fn classify_dongle_linked() {
        let d = classify(&[receiver(false), pad_on_dongle_port(true), pad_on_cable_port(false)]);
        assert_eq!(d.mode_id.as_deref(), Some("dongle"));
        assert_eq!(d.dongle, "linked");
        assert_eq!(d.devices.len(), 1);
        assert_eq!(d.devices[0].confidence, "C");
    }

    #[test]
    fn classify_dongle_waiting() {
        let d = classify(&[receiver(true), pad_on_dongle_port(false)]);
        assert_eq!(d.mode_id.as_deref(), Some("receiver-update"));
        assert_eq!(d.dongle, "waiting");
        assert!(d.devices[0].never_write);
    }

    #[test]
    fn classify_wired_while_dongle_waits() {
        let d = classify(&[receiver(true), pad_on_dongle_port(false), pad_on_cable_port(true)]);
        assert_eq!(d.mode_id.as_deref(), Some("wired-xinput"));
        assert_eq!(d.dongle, "waiting");
        let wired = d.devices.iter().find(|x| x.mode_id.as_deref() == Some("wired-xinput")).unwrap();
        assert_eq!(wired.confidence, "L");
    }

    #[test]
    fn classify_ignores_xinput_hid_children_and_unrelated() {
        let hid_child = PnpNode {
            instance_id: "HID\\VID_045E&PID_028E&IG_00\\4&1D1C6D52&0&0000".into(),
            present: true,
            hardware_ids: vec!["HID_DEVICE_UP:0001_U:0005".into()],
            ..Default::default()
        };
        let keyboard = PnpNode {
            instance_id: "HID\\VID_FEED&PID_0001&MI_02&COL02\\9".into(),
            present: true,
            hardware_ids: vec!["HID_DEVICE_UP:0001_U:0006".into()],
            ..Default::default()
        };
        let d = classify(&[hid_child, keyboard]);
        assert!(d.devices.is_empty());
        assert_eq!(d.mode_id, None);
        assert_eq!(d.dongle, "absent");
    }

    #[test]
    fn classify_bluetooth_and_unknown_hid_gamepad() {
        let bt = PnpNode {
            instance_id: "BTHLE\\DEV_AABBCCDDEEFF\\7&1".into(),
            present: true,
            name: Some("XBOX Wireless Controller".into()),
            ..Default::default()
        };
        let dinput = PnpNode {
            instance_id: "HID\\VID_1234&PID_5678\\9&1".into(),
            present: true,
            hardware_ids: vec!["HID\\VID_1234&PID_5678".into(), "HID_DEVICE_UP:0001_U:0005".into()],
            ..Default::default()
        };
        let d = classify(&[bt.clone(), dinput]);
        assert_eq!(d.mode_id.as_deref(), Some("bluetooth"));
        let unk = d.devices.iter().find(|x| x.mode_id.is_none()).unwrap();
        assert_eq!((unk.vid.as_deref(), unk.pid.as_deref()), (Some("1234"), Some("5678")));

        // Seen 2026-12-16: classic BT node + HID service node carrying 045E:02FD.
        let bt_dev = PnpNode {
            instance_id: "BTHENUM\\DEV_001122334455\\A&2DD68AB9&0&BLUETOOTHDEVICE_001122334455".into(),
            present: true,
            name: Some("Xbox Wireless Controller".into()),
            ..Default::default()
        };
        let bt_hid = PnpNode {
            instance_id: "BTHENUM\\{00001124-0000-1000-8000-00805F9B34FB}_VID&0002045E_PID&02FD\\A&2DD68AB9&0&001122334455_C00000000".into(),
            present: true,
            name: Some("Bluetooth XINPUT compatible input device".into()),
            ..Default::default()
        };
        let d = classify(&[bt_dev, bt_hid]);
        assert_eq!(d.devices.len(), 1);
        assert_eq!((d.devices[0].vid.as_deref(), d.devices[0].pid.as_deref()), (Some("045E"), Some("02FD")));
    }

    #[test]
    fn classify_wired_dinput_and_switch_pro_once_each() {
        // Observed 2026-12-16: USB node plus HID child for each mode.
        let hid = |id: &str| PnpNode {
            instance_id: id.into(),
            present: true,
            hardware_ids: vec!["HID_DEVICE_UP:0001_U:0005".into()],
            ..Default::default()
        };
        let d = classify(&[
            receiver(true),
            usb("USB\\VID_0079&PID_181C\\7&DD4F675&0&3", true, "Port_#0003.Hub_#0007", &[]),
            hid("HID\\VID_0079&PID_181C\\8&5B6F18C&0&0000"),
        ]);
        assert_eq!(d.mode_id.as_deref(), Some("wired-dinput"));
        assert_eq!(d.devices.len(), 2); // receiver + D-INPUT, no HID duplicate

        let d = classify(&[
            receiver(true),
            usb("USB\\VID_057E&PID_2009\\000000000001", true, "Port_#0003.Hub_#0007", &[]),
            hid("HID\\VID_057E&PID_2009\\8&35C399E5&2&0000"),
        ]);
        assert_eq!(d.mode_id.as_deref(), Some("wired-switch-pro"));
        assert_eq!(d.devices.len(), 2);
    }

    #[test]
    fn battery_is_honest_per_mode() {
        let wired_full = Some(XInputBattery { battery_type: 1, level: 3 });
        let b = interpret_battery(Some("dongle"), wired_full, None);
        assert_eq!((b.source, b.percent, b.level), ("none", None, None));
        assert_eq!(b.xinput_raw.as_deref(), Some("wired/full"));

        let b = interpret_battery(Some("bluetooth"), None, Some(80));
        assert_eq!((b.source, b.percent), ("bluetooth", Some(80)));

        let b = interpret_battery(Some("bluetooth"), Some(XInputBattery { battery_type: 3, level: 1 }), None);
        assert_eq!((b.source, b.level), ("xinput", Some("low")));

        let b = interpret_battery(None, None, None);
        assert_eq!(b.source, "none");
    }

    #[test]
    fn rumble_is_clamped() {
        assert_eq!(clamp_rumble(-5.0, 1e9, 1e9), (0, 65535, MAX_RUMBLE_MS));
        assert_eq!(clamp_rumble(f64::NAN, 1000.0, 250.0), (0, 1000, 250));
    }
}
