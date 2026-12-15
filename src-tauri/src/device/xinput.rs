//! Thin XInput wrapper (xinput1_4.dll). Reads state and battery; the only
//! write is `set_vibration`, through the standard XInputSetState API.

use std::sync::OnceLock;

use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::UI::Input::XboxController::{
    BATTERY_DEVTYPE_GAMEPAD, XINPUT_BATTERY_INFORMATION, XINPUT_GAMEPAD, XINPUT_STATE, XINPUT_VIBRATION,
    XInputGetBatteryInformation, XInputGetState, XInputSetState,
};
use windows::core::{PCSTR, w};

use super::model::XInputBattery;

const ERROR_SUCCESS: u32 = 0;

/// Layout used by the hidden XInputGetStateEx: XINPUT_STATE plus a trailing DWORD.
#[repr(C)]
#[derive(Default)]
struct StateEx {
    packet: u32,
    gamepad: XINPUT_GAMEPAD,
    _reserved: u32,
}

type GetStateEx = unsafe extern "system" fn(u32, *mut StateEx) -> u32;

/// Undocumented XInputGetStateEx (ordinal 100): same as XInputGetState but
/// also reports the Guide button (0x0400). None if the DLL doesn't export it.
fn get_state_ex() -> Option<GetStateEx> {
    static F: OnceLock<Option<GetStateEx>> = OnceLock::new();
    *F.get_or_init(|| unsafe {
        let module = LoadLibraryW(w!("xinput1_4.dll")).ok()?;
        // Ordinal lookup: the "name" pointer carries the ordinal in its low word.
        let proc = GetProcAddress(module, PCSTR(100usize as *const u8))?;
        Some(std::mem::transmute::<unsafe extern "system" fn() -> isize, GetStateEx>(proc))
    })
}

pub fn guide_api_available() -> bool {
    get_state_ex().is_some()
}

pub struct Raw {
    pub packet: u32,
    pub gamepad: XINPUT_GAMEPAD,
}

/// Reads one slot. None = no pad in that slot.
pub fn read(slot: u32) -> Option<Raw> {
    unsafe {
        if let Some(f) = get_state_ex() {
            let mut s = StateEx::default();
            return (f(slot, &mut s) == ERROR_SUCCESS).then_some(Raw { packet: s.packet, gamepad: s.gamepad });
        }
        let mut s = XINPUT_STATE::default();
        (XInputGetState(slot, &mut s) == ERROR_SUCCESS).then_some(Raw { packet: s.dwPacketNumber, gamepad: s.Gamepad })
    }
}

pub fn battery(slot: u32) -> Option<XInputBattery> {
    let mut b = XINPUT_BATTERY_INFORMATION::default();
    let ok = unsafe { XInputGetBatteryInformation(slot, BATTERY_DEVTYPE_GAMEPAD, &mut b) } == ERROR_SUCCESS;
    ok.then_some(XInputBattery { battery_type: b.BatteryType.0, level: b.BatteryLevel.0 })
}

/// XInputSetState: motor speeds 0..=65535. The only thing the app sends to a pad.
pub fn set_vibration(slot: u32, left: u16, right: u16) -> bool {
    let v = XINPUT_VIBRATION { wLeftMotorSpeed: left, wRightMotorSpeed: right };
    unsafe { XInputSetState(slot, &v) == ERROR_SUCCESS }
}
