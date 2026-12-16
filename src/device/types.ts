/**
 * Device layer contract (Rust side: `src-tauri/src/device/`).
 *
 * The Rust back end polls XInput at ~250 Hz and pushes `PadState` snapshots
 * (~60 Hz) as the `pad-state` event. Detection reads Windows' PnP database
 * only (no device is opened). The UI talks only to `DeviceSource`.
 *
 * Never send output/feature reports to the controller or the dongle's
 * 1A34:F517 "Receiver Update" interface. Rumble (XInputSetState) is the only
 * write, and it always stops by itself.
 */
import type { XInputButton } from "../profiles/schema";

export interface Stick {
  /** Raw XInput value, -32768..32767 (up = positive y). */
  x: number;
  y: number;
  /** Normalized -1..1, no deadzone. */
  nx: number;
  ny: number;
  /** Normalized with XInput's recommended radial deadzone (7849 left, 8689 right). */
  dx: number;
  dy: number;
}

export interface Trigger {
  /** Raw 0..255. */
  raw: number;
  /** 0..1, no threshold. */
  value: number;
  /** 0..1 above XInput's threshold (30). */
  dvalue: number;
  pressed: boolean;
}

/** One XInput snapshot. */
export interface PadState {
  connected: boolean;
  /** XInput user index 0..3 shown, or null. */
  slot: number | null;
  /** Which of the 4 XInput slots have a pad. */
  slots: [boolean, boolean, boolean, boolean];
  /** Slot the user picked when several pads are connected; null = automatic. */
  preferredSlot: number | null;
  /** XInput dwPacketNumber; changes whenever the input changes. */
  packet: number;
  buttonsRaw: number;
  /** Pressed buttons by XInput name. GUIDE only if `guideApi`. */
  pressed: XInputButton[];
  leftStick: Stick;
  rightStick: Stick;
  leftTrigger: Trigger;
  rightTrigger: Trigger;
  /** Hidden XInputGetStateEx is in use, so GUIDE (Home) can appear. */
  guideApi: boolean;
  /** GUIDE was seen pressed this session (proves the pad sends Home). */
  guideSeen: boolean;
  /** Measured rates, per second. On the dongle the packet number advances on every read, so packetHz ≈ pollHz. */
  pollHz: number;
  packetHz: number;
  timestampMs: number;
  /**
   * Press counts since the app started, counted at the poll rate (~250 Hz), so a
   * tap shorter than one UI frame still shows. Keys: XInput button names, plus
   * "LT"/"RT" for the triggers.
   */
  pressCounts: Partial<Record<PressKey, number>>;
  /** How long (ms) the last finished press of each input lasted. */
  lastHoldMs: Partial<Record<PressKey, number>>;
}

/** What `pressCounts` / `lastHoldMs` are keyed by. */
export type PressKey = XInputButton | "LT" | "RT";

export interface DetectedDevice {
  /** Matches a `connectionModes[].id` in the profile, or null for an unknown gamepad. */
  modeId: string | null;
  confidence: "C" | "L" | "G";
  reason: string;
  vid: string | null;
  pid: string | null;
  product: string | null;
  instanceId: string;
  /** Interfaces the app must never send anything to. */
  neverWrite: boolean;
}

export interface Detection {
  /** Best guess for the current connection (`connectionModes[].id`), or null. */
  modeId: string | null;
  /** linked = pad talking through the dongle; waiting = dongle in, pad not linked. */
  dongle: "absent" | "linked" | "waiting";
  devices: DetectedDevice[];
}

export interface BatteryInfo {
  source: "xinput" | "bluetooth" | "none";
  /** Exact percent (Bluetooth only); null = not readable. */
  percent: number | null;
  /** XInput's coarse level; null = not readable. */
  level: "empty" | "low" | "medium" | "full" | null;
  /** null = not known. */
  charging: boolean | null;
  /** What XInput said, e.g. "wired/full" (shown raw, never as a reading). */
  xinputRaw: string | null;
  note: string;
}

export interface DeviceSource {
  /** "desktop" = the real device layer; "none" = no device access (browser preview, tests). */
  kind: "desktop" | "none";
  /** Subscribe to state snapshots; returns an unsubscribe function. */
  onState(cb: (s: PadState) => void): () => void;
  state(): Promise<PadState>;
  detect(): Promise<Detection>;
  battery(): Promise<BatteryInfo>;
  /** XInputSetState: motor speeds 0..65535; stops by itself after durationMs (max 3000). */
  rumble(left: number, right: number, durationMs: number): Promise<void>;
  stopRumble(): Promise<void>;
  /** Which XInput slot (0..3) to show when several pads are connected; null = automatic. */
  setSlot(slot: number | null): Promise<void>;
}

const zeroStick: Stick = { x: 0, y: 0, nx: 0, ny: 0, dx: 0, dy: 0 };
const zeroTrigger: Trigger = { raw: 0, value: 0, dvalue: 0, pressed: false };

export const emptyPadState: PadState = {
  connected: false,
  slot: null,
  slots: [false, false, false, false],
  preferredSlot: null,
  packet: 0,
  buttonsRaw: 0,
  pressed: [],
  leftStick: zeroStick,
  rightStick: zeroStick,
  leftTrigger: zeroTrigger,
  rightTrigger: zeroTrigger,
  guideApi: false,
  guideSeen: false,
  pollHz: 0,
  packetHz: 0,
  timestampMs: 0,
  pressCounts: {},
  lastHoldMs: {},
};

/** No device, nothing sent anywhere (browser preview, tests). */
export const nullDevice: DeviceSource = {
  kind: "none",
  onState: (cb) => {
    cb(emptyPadState);
    return () => {};
  },
  state: async () => emptyPadState,
  detect: async () => ({ modeId: null, dongle: "absent", devices: [] }),
  battery: async () => ({
    source: "none",
    percent: null,
    level: null,
    charging: null,
    xinputRaw: null,
    note: "No device access outside the desktop app.",
  }),
  rumble: async () => {},
  stopRumble: async () => {},
  setSlot: async () => {},
};
