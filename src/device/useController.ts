import { useEffect, useRef, useState } from "react";
import { device } from "./tauriDevice";
import { emptyPadState, type BatteryInfo, type Detection, type DeviceSource, type PadState } from "./types";

export interface Controller {
  state: PadState;
  detection: Detection | null;
  battery: BatteryInfo | null;
  /** Re-run detection and battery now. */
  refresh: () => void;
  rumble: DeviceSource["rumble"];
  stopRumble: DeviceSource["stopRumble"];
}

/**
 * Live controller state (~60 Hz), plus detection and battery. Detection and
 * battery refresh on connect/disconnect and every `pollMs` (default 3 s).
 */
export function useController(source: DeviceSource = device, pollMs = 3000): Controller {
  const [state, setState] = useState<PadState>(emptyPadState);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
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

  // Re-detect when the pad comes or goes, and on a slow timer.
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, pollMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, pollMs, state.connected, state.slot]);

  // Never leave motors running when the page goes away.
  useEffect(() => () => void source.stopRumble().catch(() => {}), [source]);

  return { state, detection, battery, refresh, rumble: source.rumble, stopRumble: source.stopRumble };
}
