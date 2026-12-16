/**
 * The live check on a walkthrough step: waits on the controller for the
 * expected input (or connection/mode), measures tap vs hold and rapid-fire
 * rate, and reports the outcome. Remount it (new `key`) to start over.
 */
import { useEffect, useRef, useState } from "react";
import type { Controller, PressKey } from "../device";
import type { Profile } from "../profiles";
import type { Verify } from "../profiles/schema";
import { shortName } from "./player";
import {
  classifyHold,
  classifyRepeat,
  firstPressed,
  isDown,
  keyName,
  keysFor,
  pressesSince,
  snapshotCounts,
  type Counts,
  type HoldResult,
  type RepeatResult,
} from "./verify";

export interface CheckResult {
  status: "passed" | "failed";
  /** One line for the user, e.g. "Got it: R3". */
  summary: string;
  key?: PressKey;
  hold?: HoldResult;
  repeat?: RepeatResult;
}

interface Props {
  profile: Profile;
  controller: Controller;
  verify: Verify;
  /** Resolved control ref ("rs", "any") for press/hold/repeat. */
  control: string | null;
  onResult: (r: CheckResult) => void;
}

export function LiveCheck(props: Props) {
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((a) => a + 1);
  return <CheckBody key={attempt} {...props} retry={retry} />;
}

type Phase =
  | { kind: "waiting" }
  | { kind: "measuring"; key: PressKey; t0: number }
  | { kind: "done"; result: CheckResult };

function CheckBody({ profile, controller, verify, control, onResult, retry }: Props & { retry: () => void }) {
  const { state, detection } = controller;
  const keys = control ? keysFor(profile, control) : [];
  const base = useRef<Counts | null>(null);
  if (base.current === null) base.current = snapshotCounts(state, control ? keysFor(profile, "any") : []);
  const [phase, setPhase] = useState<Phase>({ kind: "waiting" });
  const [timedOut, setTimedOut] = useState(false);
  const [started, setStarted] = useState(verify.type !== "quiet" && verify.type !== "rumble");
  const [now, setNow] = useState(Date.now());
  const lastChange = useRef(Date.now());
  const reported = useRef(false);
  const target = control && control !== "any" ? shortName(profile, control) : "a button";

  const finish = (result: CheckResult) => {
    setPhase({ kind: "done", result });
    if (!reported.current) {
      reported.current = true;
      onResult(result);
    }
  };

  // A clock for countdowns (state events stop when the pad is gone).
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);

  // Overall timeout while still waiting.
  const timeoutMs = "timeoutMs" in verify ? verify.timeoutMs : null;
  useEffect(() => {
    if (!timeoutMs || !started) return;
    const t = setTimeout(() => setTimedOut(true), timeoutMs);
    return () => clearTimeout(t);
  }, [timeoutMs, started]);

  // Mode checks: re-detect quickly while waiting.
  useEffect(() => {
    if (verify.type !== "mode") return;
    controller.refresh();
    const t = setInterval(controller.refresh, 1500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verify.type]);

  // Quiet check window.
  const quietStart = useRef(0);
  useEffect(() => {
    if (verify.type !== "quiet" || !started) return;
    quietStart.current = Date.now();
    base.current = snapshotCounts(state, keysFor(profile, "any"));
    const t = setTimeout(() => {
      if (!reported.current) finish({ status: "passed", summary: "Nothing arrived. The paddle is clear." });
    }, verify.windowMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  // React to the controller.
  useEffect(() => {
    if (phase.kind === "done" || !started) return;
    const b = base.current!;
    const t = Date.now();
    switch (verify.type) {
      case "press": {
        const k = firstPressed(b, state, keys);
        if (k) finish({ status: "passed", summary: `Got it: ${keyName(profile, k)}`, key: k });
        break;
      }
      case "quiet": {
        const k = firstPressed(b, state, keysFor(profile, "any"));
        if (k) finish({ status: "failed", summary: `${keyName(profile, k)} still arrives.`, key: k });
        break;
      }
      case "connection":
        if (state.connected === (verify.state === "connected"))
          finish({ status: "passed", summary: verify.state === "connected" ? "Connected." : "It's off (not connected)." });
        break;
      case "mode": {
        const m = profile.connectionModes.find((x) => x.id === verify.mode);
        const ok = !!m && m.detectable !== false && detection?.modeId === verify.mode && (m.api !== "xinput" || state.connected);
        if (ok) finish({ status: "passed", summary: `Detected: ${m?.label ?? verify.mode}` });
        break;
      }
      case "hold":
      case "repeat": {
        if (phase.kind === "waiting") {
          const k = firstPressed(b, state, keys);
          if (k) {
            lastChange.current = t;
            setPhase({ kind: "measuring", key: k, t0: t });
          }
          break;
        }
        if (phase.kind !== "measuring") break;
        const k = phase.key;
        const presses = pressesSince(b, state, k);
        const down = isDown(state, k);
        if (verify.type === "repeat") {
          if (t - phase.t0 >= verify.windowMs) {
            const r = classifyRepeat(presses, verify.windowMs);
            const ok = verify.expect === "repeat" ? r.repeating : !r.repeating;
            const what = r.repeating
              ? `${keyName(profile, k)} fired ${r.presses} times in ${verify.windowMs / 1000} s (about ${r.rate} per second).`
              : `${keyName(profile, k)} pressed ${r.presses === 1 ? "once" : `${r.presses} times`}: no rapid fire.`;
            finish({ status: ok ? "passed" : "failed", summary: what, key: k, repeat: r });
          }
        } else {
          const settled = !down && t - lastChange.current > 700;
          const tooLong = t - phase.t0 > verify.holdMs + 1500;
          if (settled || tooLong) {
            const heldMs = down ? null : state.lastHoldMs?.[k] ?? null;
            const r = classifyHold({ presses, heldMs, stillDown: down, holdMs: verify.holdMs });
            finish({ status: r.kind === "short" ? "failed" : "passed", summary: holdSummary(r, keyName(profile, k)), key: k, hold: r });
          }
        }
        break;
      }
      case "rumble":
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, detection, started, now]);

  // Note changes for the "settled" test.
  const downNow = phase.kind === "measuring" && isDown(state, phase.key);
  const prevDown = useRef(downNow);
  if (prevDown.current !== downNow) {
    prevDown.current = downNow;
    lastChange.current = Date.now();
  }

  // ---------- render ----------
  if (verify.type === "rumble") {
    return (
      <div className="check">
        <div className="check-row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!state.connected}
            onClick={() => {
              controller.rumble(65535, 65535, 1000).catch(() => {});
              if (!reported.current) finish({ status: "passed", summary: "Rumble sent." });
            }}
          >
            Rumble test (1 s)
          </button>
          {!state.connected && <span className="muted small">Connect the controller first.</span>}
        </div>
        {verify.hint && <p className="muted small">{verify.hint}</p>}
      </div>
    );
  }

  const done = phase.kind === "done" ? phase.result : null;
  let line: string;
  if (done) line = done.summary;
  else if (!started) line = "";
  else if (verify.type === "press") line = control === "any" ? "Waiting for any button…" : `Waiting for ${target}…`;
  else if (verify.type === "quiet") line = `Listening… ${Math.max(0, Math.ceil((verify.windowMs - (now - quietStart.current)) / 1000))} s`;
  else if (verify.type === "connection") line = verify.state === "connected" ? "Waiting for the controller to connect…" : "Waiting for the controller to turn off…";
  else if (verify.type === "mode") line = `Waiting to detect ${profile.connectionModes.find((m) => m.id === verify.mode)?.label ?? verify.mode}…`;
  else if (phase.kind === "measuring") {
    const secs = ((now - phase.t0) / 1000).toFixed(1);
    line =
      verify.type === "hold"
        ? `${keyName(profile, phase.key)} ${downNow ? `held ${secs} s` : "released"}…`
        : `Counting ${keyName(profile, phase.key)}: ${pressesSince(base.current!, state, phase.key)} presses…`;
  } else line = control === "any" ? "Waiting for the first press…" : `Waiting for ${target}…`;

  const showHint = !done && timedOut;
  const cls = done ? (done.status === "passed" ? "is-pass" : "is-fail") : showHint ? "is-fail" : "is-wait";
  const needsPad = (verify.type === "press" || verify.type === "hold" || verify.type === "repeat" || verify.type === "quiet") && !state.connected;

  return (
    <div className={`check ${cls}`} aria-live="polite">
      <div className="check-row">
        <span className="check-icon" aria-hidden>
          {done ? (done.status === "passed" ? "✓" : "!") : showHint ? "!" : <span className="spinner" />}
        </span>
        <span className="check-text">
          <strong>Live check:</strong> {line}
          {!started && verify.type === "quiet" && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setStarted(true)}>
              Start {verify.windowMs / 1000}-second check
            </button>
          )}
        </span>
        {(done || showHint) && (
          <button type="button" className="btn btn-sm" onClick={retry}>
            Try again
          </button>
        )}
      </div>
      {needsPad && !done && <p className="small">The controller isn't connected. Tap Home to wake it.</p>}
      {(showHint || done?.status === "failed") && verify.hint && <p className="small">{verify.hint}</p>}
    </div>
  );
}

function holdSummary(r: HoldResult, name: string): string {
  switch (r.kind) {
    case "hold":
      return r.heldMs === null
        ? `${name} stayed down the whole time: the paddle works like holding the button.`
        : `${name} stayed down for ${(r.heldMs / 1000).toFixed(1)} s: the paddle works like holding the button.`;
    case "tap":
      return `${name} arrived as a quick tap (${r.heldMs} ms)${r.presses > 1 ? `, ${r.presses} times` : ""}: the paddle taps, it doesn't hold.`;
    case "repeat":
      return `${name} fired ${r.presses} times: the paddle repeats while held.`;
    case "short":
      return `${name} was down for ${((r.heldMs ?? 0) / 1000).toFixed(1)} s. Hold the paddle a full 2 seconds and try again.`;
  }
}
