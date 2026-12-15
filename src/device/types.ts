/**
 * Device layer seam (implemented in step 3 of docs/PLAN.md).
 *
 * The Rust side (`src-tauri/src/device/`) will poll XInput and enumerate HID
 * devices read-only, then stream `PadState` snapshots to the UI. The UI talks
 * only to `DeviceSource`, so pages can be built against `nullDevice` now.
 *
 * Never send output/feature reports to the controller or the dongle's
 * 1A34:F517 "Receiver Update" interface.
 */
import type { XInputButton } from "../profiles/schema";

/** One XInput snapshot. Sticks -32768..32767, triggers 0..255. */
export interface PadState {
  slot: number;
  packet: number;
  buttons: Partial<Record<XInputButton, boolean>>;
  leftStick: { x: number; y: number };
  rightStick: { x: number; y: number };
  leftTrigger: number;
  rightTrigger: number;
  timestampMs: number;
}

export interface DetectedDevice {
  /** Matches a `connectionModes[].id` in the active profile, or null if unknown. */
  modeId: string | null;
  vid: string;
  pid: string;
  product: string | null;
  xinputSlot: number | null;
}

export interface BatteryInfo {
  /** null = not readable in this mode (e.g. dongle reports "wired, full"). */
  percent: number | null;
  source: "xinput" | "ble" | "none";
}

export interface DeviceSource {
  /** Subscribe to state snapshots; returns an unsubscribe function. */
  onState(cb: (s: PadState | null) => void): () => void;
  detect(): Promise<DetectedDevice[]>;
  battery(): Promise<BatteryInfo>;
  /** XInputSetState: motor speeds 0..65535. The only thing ever sent to the pad. */
  rumble(left: number, right: number, durationMs: number): Promise<void>;
}

/** Placeholder until step 3: no device, nothing sent anywhere. */
export const nullDevice: DeviceSource = {
  onState: (cb) => {
    cb(null);
    return () => {};
  },
  detect: async () => [],
  battery: async () => ({ percent: null, source: "none" }),
  rumble: async () => {},
};
