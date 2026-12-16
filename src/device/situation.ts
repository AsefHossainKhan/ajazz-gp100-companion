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

export function situation(
  modes: readonly ConnectionMode[],
  state: PadState,
  detection: Detection | null,
  health: DeviceHealth,
): Situation {
  if (health.status === "unavailable") return { kind: "browser" };
  if (health.status === "failed") return { kind: "failed", message: health.message };
  const mode = modes.find((m) => m.id === detection?.modeId) ?? null;
  if (state.connected) return { kind: "connected", mode: mode && mode.api === "xinput" ? mode : null };
  if (health.status === "starting" && !detection) return { kind: "starting" };
  if (mode && mode.api !== "xinput") return { kind: "other-mode", mode };
  if (detection?.dongle === "waiting") return { kind: "asleep" };
  const unknown = detection?.devices.find((d) => d.modeId === null && !d.neverWrite);
  if (unknown) return { kind: "unknown-gamepad", device: unknown };
  return { kind: "none" };
}

/** XInput slots (0..3) that have a pad. */
export function padSlots(state: PadState): number[] {
  return state.slots.flatMap((on, i) => (on ? [i] : []));
}
