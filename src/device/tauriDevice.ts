/** DeviceSource backed by the Rust device layer (Tauri commands + `pad-state` event). */
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { nullDevice, type BatteryInfo, type DeviceSource, type Detection, type PadState } from "./types";

export const PAD_STATE_EVENT = "pad-state";

export const tauriDevice: DeviceSource = {
  kind: "desktop",
  onState(cb) {
    let stop: (() => void) | null = null;
    let cancelled = false;
    listen<PadState>(PAD_STATE_EVENT, (e) => cb(e.payload)).then((un) => {
      if (cancelled) un();
      else stop = un;
    });
    // Show the latest state at once instead of waiting for the next event.
    invoke<PadState>("device_state").then((s) => !cancelled && cb(s));
    return () => {
      cancelled = true;
      stop?.();
    };
  },
  state: () => invoke<PadState>("device_state"),
  detect: () => invoke<Detection>("device_detect"),
  battery: () => invoke<BatteryInfo>("device_battery"),
  rumble: (left, right, durationMs) => invoke("device_rumble", { left, right, durationMs }),
  stopRumble: () => invoke("device_rumble_stop"),
  setSlot: (slot) => invoke("device_set_slot", { slot }),
};

/** The real device in the desktop app; a null device in a plain browser. */
export const device: DeviceSource = isTauri() ? tauriDevice : nullDevice;
