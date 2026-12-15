//! GP100 Companion back end.
//!
//! Device access (XInput polling, read-only HID detection, rumble) lands in
//! `device` in step 3 of docs/PLAN.md. Never write to the dongle's
//! `1A34:F517` "Receiver Update" interface.

mod device;

/// Reports the app version to the About page.
#[tauri::command]
fn app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![app_version])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
