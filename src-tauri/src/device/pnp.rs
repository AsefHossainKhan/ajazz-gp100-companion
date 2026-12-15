//! Read-only PnP enumeration through SetupAPI. Only device *properties* are
//! read from Windows' device database; no device is ever opened, so nothing
//! can be sent to the controller or the dongle's 1A34:F517 interface.

use windows::Win32::Devices::DeviceAndDriverInstallation::{
    DIGCF_ALLCLASSES, DIGCF_PRESENT, HDEVINFO, SETUP_DI_GET_CLASS_DEVS_FLAGS, SP_DEVINFO_DATA,
    SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInfo, SetupDiGetClassDevsW, SetupDiGetDeviceInstanceIdW,
    SetupDiGetDevicePropertyW,
};
use windows::Win32::Devices::Properties::{
    DEVPKEY_Device_BusReportedDeviceDesc, DEVPKEY_Device_CompatibleIds, DEVPKEY_Device_FriendlyName,
    DEVPKEY_Device_HardwareIds, DEVPKEY_Device_IsPresent, DEVPKEY_Device_LocationInfo, DEVPKEY_Device_Parent,
    DEVPKEY_NAME, DEVPROPTYPE,
};
use windows::Win32::Foundation::DEVPROPKEY;
use windows::core::{GUID, HSTRING};

use super::model::PnpNode;

/// Windows' Bluetooth battery level (0..=100, BYTE), as shown in Settings.
/// {104EA319-6EE2-4701-BD47-8DDBF425BBE5}, 2.
const DEVPKEY_BLUETOOTH_BATTERY: DEVPROPKEY =
    DEVPROPKEY { fmtid: GUID::from_u128(0x104ea319_6ee2_4701_bd47_8ddbf425bbe5), pid: 2 };

struct InfoSet(HDEVINFO);
impl Drop for InfoSet {
    fn drop(&mut self) {
        unsafe {
            let _ = SetupDiDestroyDeviceInfoList(self.0);
        }
    }
}

fn prop_bytes(set: HDEVINFO, data: &SP_DEVINFO_DATA, key: &DEVPROPKEY) -> Option<(u32, Vec<u8>)> {
    unsafe {
        let mut ty = DEVPROPTYPE::default();
        let mut size = 0u32;
        let _ = SetupDiGetDevicePropertyW(set, data, key, &mut ty, None, Some(&mut size), 0);
        if size == 0 {
            return None;
        }
        let mut buf = vec![0u8; size as usize];
        SetupDiGetDevicePropertyW(set, data, key, &mut ty, Some(&mut buf), None, 0).ok()?;
        Some((ty.0, buf))
    }
}

fn utf16(buf: &[u8]) -> Vec<u16> {
    buf.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect()
}

fn prop_string(set: HDEVINFO, data: &SP_DEVINFO_DATA, key: &DEVPROPKEY) -> Option<String> {
    let (_, buf) = prop_bytes(set, data, key)?;
    let w = utf16(&buf);
    let end = w.iter().position(|&c| c == 0).unwrap_or(w.len());
    let s = String::from_utf16_lossy(&w[..end]);
    (!s.is_empty()).then_some(s)
}

fn prop_list(set: HDEVINFO, data: &SP_DEVINFO_DATA, key: &DEVPROPKEY) -> Vec<String> {
    let Some((_, buf)) = prop_bytes(set, data, key) else { return vec![] };
    utf16(&buf)
        .split(|&c| c == 0)
        .filter(|s| !s.is_empty())
        .map(String::from_utf16_lossy)
        .collect()
}

fn prop_u8(set: HDEVINFO, data: &SP_DEVINFO_DATA, key: &DEVPROPKEY) -> Option<u8> {
    prop_bytes(set, data, key).and_then(|(_, b)| b.first().copied())
}

/// A node plus its Bluetooth battery byte, if Windows has one.
pub struct NodeEx {
    pub node: PnpNode,
    pub bt_battery: Option<u8>,
}

/// Lists device nodes under one enumerator ("USB", "HID", "BTHENUM", ...).
/// `include_absent` also returns devices Windows remembers but that are unplugged.
pub fn list(enumerator: &str, include_absent: bool) -> Vec<NodeEx> {
    let mut flags: SETUP_DI_GET_CLASS_DEVS_FLAGS = DIGCF_ALLCLASSES;
    if !include_absent {
        flags |= DIGCF_PRESENT;
    }
    let mut out = Vec::new();
    unsafe {
        let Ok(handle) = SetupDiGetClassDevsW(None, &HSTRING::from(enumerator), None, flags) else {
            return out;
        };
        let set = InfoSet(handle);
        let mut i = 0;
        loop {
            let mut data = SP_DEVINFO_DATA { cbSize: size_of::<SP_DEVINFO_DATA>() as u32, ..Default::default() };
            if SetupDiEnumDeviceInfo(set.0, i, &mut data).is_err() {
                break;
            }
            i += 1;
            let mut idbuf = [0u16; 512];
            let mut needed = 0u32;
            if SetupDiGetDeviceInstanceIdW(set.0, &data, Some(&mut idbuf), Some(&mut needed)).is_err() {
                continue;
            }
            let end = idbuf.iter().position(|&c| c == 0).unwrap_or(idbuf.len());
            let instance_id = String::from_utf16_lossy(&idbuf[..end]);
            // DEVPROP_TYPE_BOOLEAN: 0xFF = true. Missing = not present.
            let present = prop_u8(set.0, &data, &DEVPKEY_Device_IsPresent).is_some_and(|b| b != 0);
            let node = PnpNode {
                instance_id,
                present,
                name: prop_string(set.0, &data, &DEVPKEY_Device_FriendlyName)
                    .or_else(|| prop_string(set.0, &data, &DEVPKEY_NAME)),
                bus_desc: prop_string(set.0, &data, &DEVPKEY_Device_BusReportedDeviceDesc),
                parent: prop_string(set.0, &data, &DEVPKEY_Device_Parent),
                location: prop_string(set.0, &data, &DEVPKEY_Device_LocationInfo),
                hardware_ids: prop_list(set.0, &data, &DEVPKEY_Device_HardwareIds),
                compatible_ids: prop_list(set.0, &data, &DEVPKEY_Device_CompatibleIds),
            };
            let bt_battery = if enumerator.starts_with("BTH") {
                prop_u8(set.0, &data, &DEVPKEY_BLUETOOTH_BATTERY)
            } else {
                None
            };
            out.push(NodeEx { node, bt_battery });
        }
    }
    out
}

/// Everything detection needs: USB (present + remembered, to learn the
/// dongle's port), present HID gamepads and present Bluetooth devices.
pub fn snapshot() -> Vec<NodeEx> {
    let mut all = list("USB", true);
    for e in ["HID", "BTHENUM", "BTHLE", "BTHLEDEVICE"] {
        all.extend(list(e, false));
    }
    all
}

/// Bluetooth address from an instance id: the last 12-hex-digit token
/// (`BTHENUM\DEV_AABBCCDDEEFF\...`, `BTHLEDEVICE\{...}_DEV_VID&..._AABBCCDDEEFF\...`).
pub fn bt_address(instance_id: &str) -> Option<String> {
    instance_id
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|t| t.len() == 12 && t.chars().all(|c| c.is_ascii_hexdigit()))
        .last()
        .map(|t| t.to_ascii_uppercase())
}

#[cfg(test)]
mod tests {
    use super::bt_address;

    #[test]
    fn bt_address_from_instance_ids() {
        assert_eq!(bt_address("BTHENUM\\DEV_112233445566\\A&2DD68AB9&0&BLUETOOTHDEVICE_112233445566").as_deref(), Some("112233445566"));
        assert_eq!(
            bt_address("BTHLEDEVICE\\{00001812-0000-1000-8000-00805F9B34FB}_DEV_VID&01FEED_PID&0003_REV&0001_665544332211\\B&140097B8&0&002C").as_deref(),
            Some("665544332211")
        );
        assert_eq!(bt_address("USB\\VID_045E&PID_028E\\7&DD4F675&0&2"), None);
    }
}
