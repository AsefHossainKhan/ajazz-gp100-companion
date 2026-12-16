//! What the "Report a problem" button may put in a GitHub issue: the
//! Windows version and build only. No user name, machine name, paths or IDs.

/// "Windows 11 (24H2, build 26100.2605)" from the build numbers.
pub fn windows_label(build: Option<u32>, ubr: Option<u32>, display: Option<&str>) -> String {
    let Some(b) = build else { return "Windows (version unknown)".into() };
    let name = if b >= 22000 { "Windows 11" } else { "Windows 10" };
    let full = match ubr {
        Some(u) => format!("{b}.{u}"),
        None => b.to_string(),
    };
    match display.filter(|d| !d.is_empty()) {
        Some(d) => format!("{name} ({d}, build {full})"),
        None => format!("{name} (build {full})"),
    }
}

#[cfg(windows)]
pub fn windows_version() -> String {
    use windows::Win32::System::Registry::{HKEY_LOCAL_MACHINE, RRF_RT_REG_DWORD, RRF_RT_REG_SZ, RegGetValueW};
    use windows::core::{HSTRING, w};

    const KEY: windows::core::PCWSTR = w!(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion");

    let string = |name: &str| -> Option<String> {
        let mut buf = [0u16; 64];
        let mut size = (buf.len() * 2) as u32;
        let name = HSTRING::from(name);
        let ok = unsafe {
            RegGetValueW(HKEY_LOCAL_MACHINE, KEY, &name, RRF_RT_REG_SZ, None, Some(buf.as_mut_ptr().cast()), Some(&mut size))
        }
        .is_ok();
        ok.then(|| String::from_utf16_lossy(&buf[..(size as usize / 2).saturating_sub(1)]))
    };
    let dword = |name: &str| -> Option<u32> {
        let mut v = 0u32;
        let mut size = 4u32;
        let name = HSTRING::from(name);
        let ok = unsafe {
            RegGetValueW(HKEY_LOCAL_MACHINE, KEY, &name, RRF_RT_REG_DWORD, None, Some((&mut v as *mut u32).cast()), Some(&mut size))
        }
        .is_ok();
        ok.then_some(v)
    };

    let build = string("CurrentBuildNumber").and_then(|s| s.trim().parse().ok());
    windows_label(build, dword("UBR"), string("DisplayVersion").as_deref())
}

#[cfg(not(windows))]
pub fn windows_version() -> String {
    format!("{} (not Windows)", std::env::consts::OS)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn labels() {
        assert_eq!(windows_label(Some(26100), Some(2605), Some("24H2")), "Windows 11 (24H2, build 26100.2605)");
        assert_eq!(windows_label(Some(19045), None, None), "Windows 10 (build 19045)");
        assert_eq!(windows_label(None, None, None), "Windows (version unknown)");
    }
}
