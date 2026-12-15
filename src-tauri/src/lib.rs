//! GP100 Companion back end.
//!
//! Device access (XInput polling, read-only PnP detection, battery, rumble)
//! lives in `device`. Never write to the dongle's `1A34:F517` "Receiver
//! Update" interface.

pub mod device;

/// Reports the app version to the About page.
#[tauri::command]
fn app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            device::start(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_version,
            device::device_state,
            device::device_detect,
            device::device_battery,
            device::device_rumble,
            device::device_rumble_stop,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
