/**
 * Walkthrough player: plays a profile walkthrough step by step on the
 * controller art (play/pause/prev/next, step dots, progress bar, Space and
 * arrow keys, auto-advance per step), fills `{variable}` placeholders, picks
 * the front or back view for the step's controls and runs each step's live
 * check. Everything it shows comes from the profile.
 */
import { useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { detectedMode, type Controller } from "../device";
import type { Profile } from "../profiles";
import type { LightColor, Walkthrough } from "../profiles/schema";
import { ControllerBack, ControllerFront, describeLight, pressedControlIds } from "../art";
import { ConfidenceBadge, VerifiedBadge } from "../pages/PageView";
import { LiveCheck, type CheckResult } from "./LiveCheck";
import {
  fillText,
  initialPlayer,
  playerReducer,
  playerSteps,
  progress,
  resolveSteps,
  shortName,
  waitingOnCheck,
  type ResolvedStep,
  type Vars,
} from "./player";
import "./guides.css";

interface Props {
  profile: Profile;
  walkthrough: Walkthrough;
  controller: Controller;
  vars: Vars;
  /** Show dropdowns for the walkthrough's variables (pages with their own pickers pass false). */
  onVarsChange?: (v: Vars) => void;
  /** Called when a step's live check finishes. */
  onCheck?: (step: ResolvedStep, result: CheckResult, index: number) => void;
  /** Extra content under the steps (e.g. a save button). */
  footer?: ReactNode;
}

const ACTION_WORD: Record<string, string> = {
  press: "Press",
  hold: "Hold",
  release: "Let go",
  tilt: "Tilt",
  rotate: "Rotate",
  wait: "Wait",
  observe: "Look",
  prepare: "Get ready",
};

export function WalkthroughPlayer({ profile, walkthrough: w, controller, vars, onVarsChange, onCheck, footer }: Props) {
  const steps = useMemo(() => resolveSteps(w, vars, profile), [w, vars, profile]);
  const timing = useMemo(() => playerSteps(steps), [steps]);
  const [s, dispatch] = useReducer(
    (st: typeof initialPlayer, a: Parameters<typeof playerReducer>[2]) => playerReducer(timing, st, a),
    initialPlayer,
  );
  const root = useRef<HTMLDivElement>(null);

  // Start over when the walkthrough or its variables change.
  const varsKey = JSON.stringify(vars);
  useEffect(() => dispatch({ type: "restart" }), [w.id, varsKey]);

  // Clock for auto-advance.
  useEffect(() => {
    if (!s.playing) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      dispatch({ type: "tick", dt: now - last });
      last = now;
    }, 50);
    return () => clearInterval(t);
  }, [s.playing]);

  // Space = play/pause, arrows = prev/next (not while typing or in a dropdown).
  // Space on a focused button or link keeps its normal meaning (press that button).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName ?? "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || el?.isContentEditable) return;
      if (e.altKey || e.ctrlKey || e.metaKey || el?.closest("dialog")) return;
      if (e.key === " " && el?.closest("button, a, summary, [role=button], [role=radio], [role=checkbox]")) return;
      if (e.key === " ") {
        e.preventDefault();
        if (!e.repeat) dispatch({ type: "toggle" });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        dispatch({ type: "next" });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        dispatch({ type: "prev" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const cur = steps[s.index];
  const { state, detection } = controller;
  const mode = detectedMode(profile.connectionModes, detection);
  const modeColor = (mode?.connectedLight?.colors[0] ?? "red") as LightColor;
  const switchPos = cur.step.switchTo ?? mode?.switchPosition ?? null;
  const pulse = ["press", "hold", "tilt", "rotate"].includes(cur.step.action) ? cur.highlight : [];
  const artProps = {
    profile,
    highlight: cur.highlight,
    pulse,
    pressed: pressedControlIds(profile, state),
    dimOthers: cur.highlight.length > 0,
    light: cur.step.light,
    modeColor,
  };
  const pct = Math.round(progress(timing, s) * 100);
  const stepPct = Math.min(100, (s.elapsed / cur.step.durationMs) * 100);
  const waiting = waitingOnCheck(timing, s);

  return (
    <div className="player" ref={root}>
      <header className="player-head">
        <div>
          <h2 className="player-title">
            {w.title} <ConfidenceBadge c={w.confidence} />
            {w.verified === "hardware-verified" && <> <VerifiedBadge profile={profile} walkthrough={w} /></>}
          </h2>
          <p className="muted">{w.summary}</p>
          {w.verified !== "hardware-verified" && <VerifiedBadge profile={profile} walkthrough={w} full />}
        </div>
        {w.requires !== "any" && <span className="requires">{REQUIRES[w.requires]}</span>}
      </header>

      {onVarsChange && w.variables && (
        <div className="var-pickers">
          {Object.entries(w.variables).map(([name, v]) => (
            <label key={name}>
              {v.label}{" "}
              <select value={vars[name]} onChange={(e) => onVarsChange({ ...vars, [name]: e.target.value })}>
                {v.options.map((o) => (
                  <option key={o} value={o}>
                    {shortName(profile, o)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {w.warning && <div className="warn">⚠ {w.warning}</div>}

      <div className="player-stage">
        <div className={`player-art view-${cur.view}`}>
          {cur.view !== "back" && (
            <figure>
              <ControllerFront {...artProps} />
              <figcaption>Front</figcaption>
            </figure>
          )}
          {cur.view !== "front" && (
            <figure>
              <ControllerBack {...artProps} modeSwitch={switchPos} />
              <figcaption>Back, seen from behind (your left hand is on the right)</figcaption>
            </figure>
          )}
          {cur.step.light && <p className="light-caption small">
              <span aria-hidden>💡 </span>
              {describeLight(cur.step.light, profile.model.statusLightName)}
            </p>}
        </div>

        <div className="player-steps">
          <div className="step-no">
            Step {s.index + 1} of {steps.length} · {ACTION_WORD[cur.step.action]}
            {cur.step.confidence && cur.step.confidence !== "C" && (
              <>
                {" "}
                <ConfidenceBadge c={cur.step.confidence} />
              </>
            )}
          </div>
          <p className="step-text">
            {cur.parts.map((p, i) =>
              "variable" in p ? (
                <span key={i} className="chip">
                  {p.text}
                </span>
              ) : (
                <span key={i}>{p.text}</span>
              ),
            )}
          </p>
          {cur.step.action === "hold" && (
            <div className="hold-bar" aria-hidden>
              <div style={{ width: `${stepPct}%` }} />
              <span>{(cur.step.durationMs / 1000).toFixed(0)} s</span>
            </div>
          )}
          {cur.warning && <div className="warn">⚠ {cur.warning}</div>}
          {cur.verify && (
            <LiveCheck
              key={`${w.id}-${varsKey}-${s.index}`}
              profile={profile}
              controller={controller}
              verify={cur.verify}
              control={cur.verifyControl}
              onResult={(r) => {
                dispatch({ type: "check", index: s.index, status: r.status });
                onCheck?.(cur, r, s.index);
              }}
            />
          )}
          {waiting && <p className="muted small">Auto-play waits here for the live check. Press Next to skip it.</p>}

          <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Walkthrough progress">
            <div style={{ width: `${pct}%` }} />
          </div>
          <div className="player-controls">
            <button type="button" className="btn" onClick={() => dispatch({ type: "prev" })} disabled={s.index === 0} aria-label="Previous step">
              ◀ Back
            </button>
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "toggle" })}>
              {s.playing ? "Pause" : s.finished ? "Replay" : "Play"}
            </button>
            <button type="button" className="btn" onClick={() => dispatch({ type: "next" })} aria-label="Next step">
              Next ▶
            </button>
            <span className="muted small kbd-hint">
              <kbd>Space</kbd> play/pause · <kbd>←</kbd> <kbd>→</kbd> steps
            </span>
          </div>
          <div className="dots" role="group" aria-label="Jump to step">
            {steps.map((st, i) => {
              const c = s.checks[i];
              return (
                <button
                  key={i}
                  type="button"
                  aria-current={i === s.index ? "step" : undefined}
                  aria-label={`Step ${i + 1}${c === "passed" ? " (check passed)" : c === "failed" ? " (check failed)" : ""}`}
                  title={st.text}
                  className={`dot${i === s.index ? " cur" : i < s.index || s.finished ? " done" : ""}${c === "passed" ? " ok" : c === "failed" ? " bad" : ""}`}
                  onClick={() => dispatch({ type: "goto", index: i })}
                >
                  {c === "passed" ? "✓" : i + 1}
                </button>
              );
            })}
          </div>
          {s.finished && <div className="done-box">Done! {fillText(w.result, vars, profile)}</div>}
          {footer}
        </div>
      </div>

      <WalkthroughNotes profile={profile} walkthrough={w} vars={vars} />
    </div>
  );
}

const REQUIRES: Record<string, string> = {
  connected: "Controller on and connected",
  asleep: "Start with the controller off",
  wired: "USB-C cable plugged in",
};

/** Result, open question and the "this didn't work" path. */
function WalkthroughNotes({ profile, walkthrough: w, vars }: { profile: Profile; walkthrough: Walkthrough; vars: Vars }) {
  const confText = {
    C: "Confirmed: straight from the manual or checked on a real controller.",
    L: "Likely: pieced together from the manual and a close relative of this controller. It should work.",
    G: "A guess: nobody has confirmed this on this controller yet. Try it and tell us.",
  }[w.confidence];
  return (
    <div className="notes">
      <p className="small">
        <strong>How sure are we?</strong> {confText}
        {w.openQuestion && <span className="muted"> Still checking: {w.openQuestion}</span>}
      </p>
      {w.troubleshoot.length > 0 && (
        <details className="trouble">
          <summary>This didn't work?</summary>
          <ol>
            {w.troubleshoot.map((t, i) => (
              <li key={i}>{fillText(t, vars, profile)}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
