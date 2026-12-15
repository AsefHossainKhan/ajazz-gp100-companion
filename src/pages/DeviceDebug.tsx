import { useState } from "react";
import type { Profile } from "../profiles";
import { useController } from "../device";

/** Temporary debug panel (step 3): live device JSON. Step 4 builds the real tester. */
export function DeviceDebug({ profile }: { profile: Profile }) {
  const { state, detection, battery, refresh, rumble } = useController();
  const [err, setErr] = useState<string | null>(null);
  const mode = profile.connectionModes.find((m) => m.id === detection?.modeId);

  const buzz = (l: number, r: number) => {
    setErr(null);
    rumble(l, r, 300).catch((e) => setErr(String(e)));
  };

  return (
    <section className="device-debug">
      <h2>Device (debug)</h2>
      <p>
        <strong>{state.connected ? `Connected, XInput slot ${state.slot}` : "No XInput controller"}</strong>
        {" · "}Connection: <strong>{mode?.label ?? detection?.modeId ?? "unknown"}</strong>
        {" · "}Battery:{" "}
        <strong>
          {battery?.percent != null ? `${battery.percent}%` : battery?.level ?? "not reported"}
        </strong>
        {" · "}Home (GUIDE):{" "}
        <strong>{!state.guideApi ? "API missing" : state.guideSeen ? "reported" : "not seen yet (press Home)"}</strong>
      </p>
      <div className="row">
        <button type="button" className="btn" disabled={!state.connected} onClick={() => buzz(30000, 0)}>
          Rumble left 300 ms
        </button>
        <button type="button" className="btn" disabled={!state.connected} onClick={() => buzz(0, 30000)}>
          Rumble right 300 ms
        </button>
        <button type="button" className="btn" onClick={refresh}>
          Re-detect
        </button>
        {err && <span className="muted">{err}</span>}
      </div>
      <div className="debug-grid">
        <pre className="debug-json">{JSON.stringify(state, null, 1)}</pre>
        <pre className="debug-json">{JSON.stringify({ detection, battery }, null, 1)}</pre>
      </div>
    </section>
  );
}
