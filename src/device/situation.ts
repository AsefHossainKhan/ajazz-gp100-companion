/**
 * One answer to "what's going on with the controller?", so every page shows
 * the same message for the same situation (pure, tested).
 */
import type { ConnectionMode } from "../profiles/schema";
import type { Detection, DetectedDevice, PadState } from "./types";
import type { DeviceHealth } from "./useController";

export type Situation =
  | { kind: "browser" }
  | { kind: "failed"; message: string }
  | { kind: "starting" }
  /** Linked over XInput; `mode` null = connected but the mode couldn't be told. */
  | { kind: "connected"; mode: ConnectionMode | null }
  /** Receiver plugged in, pad not linked: asleep or off. */
  | { kind: "asleep" }
  /** Connected in a mode the app can't read (D-INPUT, Switch Pro, receiver update). */
  | { kind: "other-mode"; mode: ConnectionMode }
  /** A gamepad Windows sees but this profile doesn't know. */
  | { kind: "unknown-gamepad"; device: DetectedDevice }
  | { kind: "none" };

/**
 * The profile's connection mode the device layer detected. Modes marked
 * `detectable: false` are never claimed (an untested model can't be told
 * apart from the GP100 NS by its USB ids), so the page shows a generic name.
 */
export function detectedMode(modes: readonly ConnectionMode[], detection: Detection | null): ConnectionMode | null {
  if (!detection?.modeId) return null;
  return modes.find((m) => m.id === detection.modeId && m.detectable !== false) ?? null;
}

export function situation(
  modes: readonly ConnectionMode[],
  state: PadState,
  detection: Detection | null,
  health: DeviceHealth,
): Situation {
  if (health.status === "unavailable") return { kind: "browser" };
  if (health.status === "failed") return { kind: "failed", message: health.message };
  const mode = detectedMode(modes, detection);
  if (state.connected) return { kind: "connected", mode: mode && mode.api === "xinput" ? mode : null };
  if (health.status === "starting" && !detection) return { kind: "starting" };
  if (mode && mode.api !== "xinput") return { kind: "other-mode", mode };
  if (detection?.dongle === "waiting") return { kind: "asleep" };
  // A device the profile doesn't claim (unknown ids, or a mode this profile can't detect) is shown as-is.
  const claimed = new Set(modes.filter((m) => m.detectable !== false).map((m) => m.id));
  const unknown = detection?.devices.find((d) => !d.neverWrite && (d.modeId === null || !claimed.has(d.modeId)));
  if (unknown) return { kind: "unknown-gamepad", device: unknown };
  return { kind: "none" };
}

/** XInput slots (0..3) that have a pad. */
export function padSlots(state: PadState): number[] {
  return state.slots.flatMap((on, i) => (on ? [i] : []));
}
