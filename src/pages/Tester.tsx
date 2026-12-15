/**
 * Tester page: live art, sticks with deadzone rings and drift trail, trigger
 * bars, connection badge, honest battery, rumble test, a "press every button"
 * checklist and the raw device JSON behind a toggle. Everything the page
 * knows about the controller comes from the profile.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Profile } from "../profiles";
import type { ConnectionMode, LightColor } from "../profiles/schema";
import { useController, type Detection, type PadState, type Stick } from "../device";
import {
  ControllerBack,
  ControllerFront,
  STICK_DEADZONE,
  TRIGGER_THRESHOLD,
  buttonName,
  checklistFor,
  dpadDirs,
  pressedControlIds,
} from "../art";
import { ConfidenceBadge } from "./PageView";
import "./tester.css";

const TRAIL = 48;

type Pt = { x: number; y: number };

export function TesterPage({ profile }: { profile: Profile }) {
  const { state, detection, battery, refresh, rumble, stopRumble } = useController();
  const detected = profile.connectionModes.find((m) => m.id === detection?.modeId) ?? null;
  // Over XInput, only trust the detected mode while a pad is actually linked (a paired BT pad stays listed while asleep).
  const mode = detected && (state.connected || detected.api !== "xinput") ? detected : null;
  const paddles = profile.controls.filter((c) => c.kind === "paddle");
  const [hover, setHover] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  // ----- checklist -----
  const items = useMemo(() => checklistFor(profile, state.guideApi), [profile, state.guideApi]);
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!state.connected) return;
    const newly = items.filter((i) => !done.has(i.key) && i.test(state));
    if (newly.length) setDone((d) => new Set([...d, ...newly.map((i) => i.key)]));
  }, [state, items, done]);

  // ----- last presses (for the paddle note) -----
  const prev = useRef<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    const now = state.connected ? state.pressed : [];
    const fresh = now.filter((b) => !prev.current.includes(b));
    prev.current = now;
    if (fresh.length) setRecent((r) => [...fresh.map((b) => buttonName(profile, b)), ...r].slice(0, 6));
  }, [state, profile]);

  // ----- stick trails, trigger peaks -----
  const trails = useRef<{ left: Pt[]; right: Pt[] }>({ left: [], right: [] });
  const peaks = useRef({ left: 0, right: 0 });
  useEffect(() => {
    if (!state.connected) return;
    for (const side of ["left", "right"] as const) {
      const s = side === "left" ? state.leftStick : state.rightStick;
      const t = trails.current[side];
      t.push({ x: s.nx, y: s.ny });
      if (t.length > TRAIL) t.shift();
    }
    peaks.current.left = Math.max(peaks.current.left, state.leftTrigger.raw);
    peaks.current.right = Math.max(peaks.current.right, state.rightTrigger.raw);
  }, [state]);

  const reset = () => {
    setDone(new Set());
    setRecent([]);
    peaks.current = { left: 0, right: 0 };
  };

  const pressed = pressedControlIds(profile, state);
  const modeColor = (mode?.connectedLight?.colors[0] ?? "red") as LightColor;
  const switchPos = !mode ? null : mode.id === "bluetooth" ? "bt" : mode.id === "switch" ? "ns" : mode.id === "dongle" ? "dongle" : null;
  const artProps = {
    profile,
    pressed,
    highlight: hover ? [hover] : [],
    light: state.connected ? mode?.connectedLight ?? null : null,
    modeColor,
    sticks: {
      left: { x: state.leftStick.nx, y: state.leftStick.ny },
      right: { x: state.rightStick.nx, y: state.rightStick.ny },
    },
    triggers: { left: state.leftTrigger.value, right: state.rightTrigger.value },
    dpad: dpadDirs(state),
  };

  return (
    <div className="tester">
      <StatusBar profile={profile} state={state} detection={detection} mode={mode} battery={battery?.note ?? null} batteryText={batteryText(battery)} onRefresh={refresh} />

      {!state.connected ? (
        <EmptyState profile={profile} detection={detection} mode={mode} browser={battery?.source === "none" && battery.note.includes("outside the desktop app")} />
      ) : null}

      <div className={`tester-art${state.connected ? "" : " is-off"}`}>
        <figure>
          <ControllerFront {...artProps} onControlHover={setHover} />
          <figcaption>Front</figcaption>
        </figure>
        <figure>
          <ControllerBack {...artProps} modeSwitch={switchPos} onControlHover={setHover} />
          <figcaption>Back, seen from behind (your left hand is on the right)</figcaption>
        </figure>
      </div>

      {state.connected && (
        <>
          {paddles.length > 0 && (
            <div className="paddle-note">
              <strong>Paddles:</strong> the PC can't see {paddles.map((p) => p.short).join(", ")} directly. A paddle shows
              up as the button it was recorded to send.{" "}
              {recent.length > 0 ? (
                <>
                  Last pressed: <strong>{recent[0]}</strong> <span className="muted">(could be a paddle)</span>
                  {recent.length > 1 && <span className="muted"> · before: {recent.slice(1).join(", ")}</span>}
                </>
              ) : (
                <span className="muted">Press something to see it here.</span>
              )}
            </div>
          )}

          <div className="tester-grid">
            <section className="panel">
              <h2>Sticks</h2>
              <div className="sticks">
                {profile.controls
                  .filter((c) => c.xinput?.type === "stick")
                  .map((c) => {
                    const side = c.xinput!.type === "stick" ? c.xinput!.side : "left";
                    return (
                      <StickView
                        key={c.id}
                        label={c.label}
                        stick={side === "left" ? state.leftStick : state.rightStick}
                        deadzone={STICK_DEADZONE[side]}
                        trail={trails.current[side]}
                        clicked={pressed.includes(c.id)}
                      />
                    );
                  })}
              </div>
              <p className="muted small">
                Inner ring = XInput deadzone; outer ring = full travel. Let go of a stick: the dot should come back to the
                centre and the trail stay inside the inner ring. A trail that wanders outside it at rest means drift.
              </p>
            </section>

            <section className="panel">
              <h2>Triggers</h2>
              {profile.controls
                .filter((c) => c.xinput?.type === "trigger")
                .map((c) => {
                  const side = c.xinput!.type === "trigger" ? c.xinput!.side : "left";
                  const t = side === "left" ? state.leftTrigger : state.rightTrigger;
                  return <TriggerBar key={c.id} label={c.label} short={c.short} raw={t.raw} peak={peaks.current[side]} pressed={t.pressed} />;
                })}
              <p className="muted small">
                0–255. The tick marks XInput's "pressed" threshold ({Math.round(TRIGGER_THRESHOLD * 255)}). With the
                trigger-stop switch on the back set to short travel, a light pull jumps straight to 255.
              </p>

              <Rumble disabled={!state.connected} rumble={rumble} stop={stopRumble} />
            </section>
          </div>

          <section className="panel">
            <div className="panel-head">
              <h2>
                Press every button{" "}
                <span className="muted small">
                  {done.size} / {items.length}
                </span>
              </h2>
              <button type="button" className="btn" onClick={reset}>
                Reset
              </button>
            </div>
            <ul className="checklist">
              {items.map((i) => (
                <li
                  key={i.key}
                  className={done.has(i.key) ? "is-done" : undefined}
                  onMouseEnter={() => setHover(i.controlId)}
                  onMouseLeave={() => setHover(null)}
                >
                  <span className="tick" aria-hidden>
                    {done.has(i.key) ? "✓" : ""}
                  </span>
                  <span>
                    {i.label}
                    {i.hint && <span className="hint">{i.hint}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {done.size === items.length && items.length > 0 && (
              <p className="all-done">Everything the PC can see works.</p>
            )}
            <p className="muted small">
              Not on this list:{" "}
              {profile.controls
                .filter((c) => c.xinput === null && (c.kind === "button" || c.kind === "switch"))
                .map((c) => c.label)
                .join(", ")}{" "}
              work inside the controller only, so the PC never sees them.
              {!state.guideApi && " Home can't be read on this PC (the hidden XInput call is missing)."}
            </p>
          </section>
        </>
      )}

      <section className="panel raw">
        <button type="button" className="btn btn-ghost" aria-expanded={showRaw} onClick={() => setShowRaw((v) => !v)}>
          {showRaw ? "Hide" : "Show"} raw device data
        </button>
        {showRaw && (
          <div className="debug-grid">
            <pre className="debug-json">{JSON.stringify(state, null, 1)}</pre>
            <pre className="debug-json">{JSON.stringify({ detection, battery }, null, 1)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

function batteryText(b: ReturnType<typeof useController>["battery"]): string {
  if (!b) return "…";
  if (b.percent != null) return `${b.percent}%${b.charging ? " (charging)" : ""}`;
  if (b.level) return b.level;
  return "not reported";
}

function StatusBar({
  profile,
  state,
  detection,
  mode,
  batteryText,
  battery,
  onRefresh,
}: {
  profile: Profile;
  state: PadState;
  detection: Detection | null;
  mode: ConnectionMode | null;
  batteryText: string;
  battery: string | null;
  onRefresh: () => void;
}) {
  const conf = detection?.devices.find((d) => d.modeId === mode?.id)?.confidence;
  return (
    <div className="status-bar">
      <span className={`pill ${state.connected ? "pill-on" : "pill-off"}`}>
        {state.connected ? `Connected · slot ${(state.slot ?? 0) + 1}` : "Not connected"}
      </span>
      <span className="status-item">
        Mode: <strong>{mode?.label ?? (!detection ? "…" : state.connected ? "unknown" : "—")}</strong>
        {conf && <ConfidenceBadge c={conf} />}
      </span>
      <span className="status-item" title={battery ?? undefined}>
        Battery: <strong>{batteryText}</strong>
        {batteryText === "not reported" && (
          <span className="muted small"> ({profile.model.shortName} doesn't tell the PC)</span>
        )}
      </span>
      {state.connected && <span className="status-item muted small">{Math.round(state.pollHz)} reads/s</span>}
      <button type="button" className="btn btn-ghost" onClick={onRefresh}>
        Re-detect
      </button>
    </div>
  );
}

function EmptyState({
  profile,
  detection,
  mode,
  browser,
}: {
  profile: Profile;
  detection: Detection | null;
  mode: ConnectionMode | null;
  browser: boolean;
}) {
  const xinputMode = profile.connectionModes.find((m) => m.id === "wired-xinput");
  let title = "No controller found";
  let body = (
    <>
      Plug in the 2.4G receiver and tap <strong>Home</strong>, or connect the USB-C cable. Bluetooth works too, after
      pairing in Windows.
    </>
  );
  if (browser) {
    title = "Open the desktop app";
    body = <>This preview runs in a browser, which can't read controllers. The live tester works in the desktop app.</>;
  } else if (detection?.dongle === "waiting") {
    title = "Your controller is asleep";
    body = (
      <>
        The receiver is plugged in but the controller isn't linked. <strong>Tap Home to wake it.</strong> (It sleeps by
        itself after {profile.battery.autoSleepMinutes ?? 5} minutes idle. Home also opens Steam, if Steam is running.)
      </>
    );
  } else if (mode && mode.api !== "xinput") {
    title = `Connected in ${mode.label}`;
    body = (
      <>
        The tester reads XInput, so it can't show this mode.{" "}
        {xinputMode?.connectedLight && <>Hold − and + together for 3 s until the ring turns red (X-INPUT).</>}
      </>
    );
  }
  return (
    <div className="empty-state" role="status">
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

function StickView({
  label,
  stick,
  deadzone,
  trail,
  clicked,
}: {
  label: string;
  stick: Stick;
  deadzone: number;
  trail: Pt[];
  clicked: boolean;
}) {
  const R = 70;
  const c = 80;
  const px = (v: number) => c + v * R;
  const py = (v: number) => c - v * R;
  const mag = Math.hypot(stick.nx, stick.ny);
  const inDz = mag < deadzone;
  return (
    <figure className="stick-view">
      <svg viewBox="0 0 160 160" role="img" aria-label={`${label} position`}>
        <circle className="sv-outer" cx={c} cy={c} r={R} />
        <circle className="sv-dz" cx={c} cy={c} r={R * deadzone} />
        <path className="sv-axis" d={`M${c - R} ${c} H${c + R} M${c} ${c - R} V${c + R}`} />
        {trail.length > 1 && (
          <polyline className="sv-trail" points={trail.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(" ")} />
        )}
        <circle className={`sv-dot${clicked ? " is-click" : ""}`} cx={px(stick.nx)} cy={py(stick.ny)} r={clicked ? 8 : 6} />
      </svg>
      <figcaption>
        <strong>{label}</strong>
        <span className="mono">
          x {fmt(stick.nx)} · y {fmt(stick.ny)}
        </span>
        <span className="muted small mono">
          raw {stick.x}, {stick.y} · {inDz ? "in deadzone" : `${Math.round(mag * 100)}%`}
        </span>
      </figcaption>
    </figure>
  );
}

const fmt = (v: number) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);

function TriggerBar({ label, short, raw, peak, pressed }: { label: string; short: string; raw: number; peak: number; pressed: boolean }) {
  return (
    <div className="trigger-row" title={label}>
      <span className="trigger-label">{short}</span>
      <div className="trigger-track">
        <div className={`trigger-fill${pressed ? " is-pressed" : ""}`} style={{ width: `${(raw / 255) * 100}%` }} />
        <div className="trigger-peak" style={{ left: `${(peak / 255) * 100}%` }} />
        <div className="trigger-thr" style={{ left: `${TRIGGER_THRESHOLD * 100}%` }} />
      </div>
      <span className="mono trigger-val">{raw}</span>
      <span className="muted small mono">max {peak}</span>
    </div>
  );
}

function Rumble({
  disabled,
  rumble,
  stop,
}: {
  disabled: boolean;
  rumble: (l: number, r: number, ms: number) => Promise<void>;
  stop: () => Promise<void>;
}) {
  const [pct, setPct] = useState(50);
  const [ms, setMs] = useState(400);
  const [err, setErr] = useState<string | null>(null);
  const go = (l: boolean, r: boolean) => {
    setErr(null);
    const v = Math.round((pct / 100) * 65535);
    rumble(l ? v : 0, r ? v : 0, ms).catch((e) => setErr(String(e)));
  };
  return (
    <div className="rumble">
      <h3>Rumble test</h3>
      <div className="rumble-row">
        <button type="button" className="btn" disabled={disabled} onClick={() => go(true, false)}>
          Left
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => go(false, true)}>
          Right
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => go(true, true)}>
          Both
        </button>
        <button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => void stop().catch(() => {})}>
          Stop
        </button>
      </div>
      <label className="rumble-row">
        Strength
        <input type="range" min={10} max={100} step={5} value={pct} onChange={(e) => setPct(+e.target.value)} />
        <span className="mono">{pct}%</span>
      </label>
      <label className="rumble-row">
        Pulse
        <select value={ms} onChange={(e) => setMs(+e.target.value)}>
          <option value={200}>0.2 s</option>
          <option value={400}>0.4 s</option>
          <option value={1000}>1 s</option>
        </select>
        <span className="muted small">stops by itself</span>
      </label>
      <p className="muted small">
        The controller's own vibration level (hold Macro, push the left stick up or down) scales this. If nothing
        happens, it may be set to off.
      </p>
      {err && <p className="error small">{err}</p>}
    </div>
  );
}
