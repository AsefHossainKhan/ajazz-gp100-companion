import { useEffect, useRef, useState } from "react";
import { device } from "./tauriDevice";
import { emptyPadState, type BatteryInfo, type Detection, type DeviceSource, type PadState } from "./types";

/**
 * Is the device layer itself working?
 * - starting: no answer yet
 * - ok: snapshots are arriving
 * - failed: the back end errored or stopped sending (message says which)
 * - unavailable: no device access at all (browser preview)
 */
export type DeviceHealth =
  | { status: "starting" | "ok" | "unavailable" }
  | { status: "failed"; message: string };

export interface Controller {
  state: PadState;
  detection: Detection | null;
  battery: BatteryInfo | null;
  health: DeviceHealth;
  /** Re-run detection and battery now. */
  refresh: () => void;
  rumble: DeviceSource["rumble"];
  stopRumble: DeviceSource["stopRumble"];
  /** Pick which XInput slot to show (0..3), or null for automatic. */
  setSlot: DeviceSource["setSlot"];
}

/** The poll thread stamps every snapshot; older than this means it stopped. */
const STALE_MS = 5000;
const HEALTH_EVERY_MS = 2000;

/** Pure: health from the latest state() answer. */
export function healthFrom(result: { state: PadState } | { error: unknown }, nowMs: number): DeviceHealth {
  if ("error" in result) {
    const m = result.error instanceof Error ? result.error.message : String(result.error ?? "");
    return { status: "failed", message: m || "The device layer didn't answer." };
  }
  const age = nowMs - result.state.timestampMs;
  if (result.state.timestampMs > 0 && age > STALE_MS) {
    return { status: "failed", message: `The controller reader stopped ${Math.round(age / 1000)} s ago.` };
  }
  return { status: result.state.timestampMs > 0 ? "ok" : "starting" };
}

/**
 * Live controller state (~60 Hz), plus detection and battery. Detection and
 * battery refresh on connect/disconnect and every `pollMs` (default 3 s).
 */
export function useController(source: DeviceSource = device, pollMs = 3000): Controller {
  const [state, setState] = useState<PadState>(emptyPadState);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [health, setHealth] = useState<DeviceHealth>({ status: source.kind === "none" ? "unavailable" : "starting" });
  const alive = useRef(true);

  const refresh = () => {
    source.detect().then((d) => alive.current && setDetection(d)).catch(() => {});
    source.battery().then((b) => alive.current && setBattery(b)).catch(() => {});
  };

  useEffect(() => {
    alive.current = true;
    const off = source.onState(setState);
    return () => {
      alive.current = false;
      off();
    };
  }, [source]);

  // Watch the device layer itself, so a failure shows as a message instead of a frozen page.
  useEffect(() => {
    if (source.kind === "none") {
      setHealth({ status: "unavailable" });
      return;
    }
    const check = () =>
      source.state().then(
        (s) => alive.current && setHealth((h) => same(h, healthFrom({ state: s }, Date.now()))),
        (e) => alive.current && setHealth((h) => same(h, healthFrom({ error: e }, Date.now()))),
      );
    check();
    const t = setInterval(check, HEALTH_EVERY_MS);
    return () => clearInterval(t);
  }, [source]);

  // Re-detect when the pad comes or goes, and on a slow timer.
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, pollMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, pollMs, state.connected, state.slot]);

  // Never leave motors running when the page goes away.
  useEffect(() => () => void source.stopRumble().catch(() => {}), [source]);

  return {
    state,
    detection,
    battery,
    health,
    refresh,
    rumble: source.rumble,
    stopRumble: source.stopRumble,
    setSlot: source.setSlot,
  };
}

/** Keep the old object when nothing changed (avoids a re-render every 2 s). */
function same(a: DeviceHealth, b: DeviceHealth): DeviceHealth {
  return a.status === b.status && (a.status !== "failed" || (b.status === "failed" && a.message === b.message)) ? a : b;
}
