/**
 * Paddles & Macros: pick a paddle on the back, pick a button on the front (or
 * record a sequence, or clear it), follow the guide, and the live checks save
 * the result to My Setup.
 */
import { useState } from "react";
import type { Profile } from "../profiles";
import type { Controller } from "../device";
import { ControllerBack, ControllerFront } from "../art";
import { GuideBrowser, ConnectionPill, QuestionBox } from "../guides/GuideBrowser";
import { shortName } from "../guides/player";
import { removePaddle, setFinding, setPaddle, useMySetup, type PaddleEntry } from "../setup/mySetup";

type Flow = "button" | "sequence" | "clear";
const FLOW_WALKTHROUGH: Record<Flow, string> = { button: "paddle-map", sequence: "paddle-record", clear: "paddle-clear" };

export function PaddlesPage({ profile, controller }: { profile: Profile; controller: Controller }) {
  const paddles = profile.controls.filter((c) => c.kind === "paddle");
  const mapW = profile.walkthroughs.find((w) => w.id === FLOW_WALKTHROUGH.button);
  const targets = mapW?.variables?.target?.options ?? [];
  const { setup, update } = useMySetup(profile.id);
  const [paddle, setPaddleId] = useState(paddles[0]?.id ?? "");
  const [target, setTarget] = useState(targets[0] ?? "");
  const [flow, setFlow] = useState<Flow>("button");
  const [sequence, setSequence] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  const wId = FLOW_WALKTHROUGH[flow];
  const walkthrough = profile.walkthroughs.filter((w) => w.id === wId);
  const vars: Record<string, string> = flow === "button" ? { paddle, target } : { paddle };
  const pShort = shortName(profile, paddle);

  const save = (e: Omit<PaddleEntry, "updatedAt">) => {
    // "Save without the check" must not wipe a verified result for the same assignment.
    const prev = setup.paddles[paddle];
    if (!e.verified && prev?.verified && prev.kind === e.kind && prev.target === e.target) {
      setSaved(`Already saved and checked: ${pShort}`);
      return;
    }
    update(setPaddle(paddle, e));
    setSaved(`Saved to My Setup: ${pShort} → ${e.kind === "button" ? shortName(profile, e.target ?? "") : e.kind === "sequence" ? "sequence" : "nothing"}`);
  };
  const existing = setup.paddles[paddle];

  return (
    <>
      <section className="panel-box">
        <div className="panel-head">
          <h2>Your paddles</h2>
          <ConnectionPill profile={profile} controller={controller} />
        </div>
        <div className="map-chips">
          {paddles.map((p) => {
            const e = setup.paddles[p.id];
            return (
              <div key={p.id} className="map-chip">
                <span className="chip">{p.short}</span>
                <span className="arrow">→</span>
                {!e ? (
                  <span className="muted">not set</span>
                ) : e.kind === "button" ? (
                  <span>
                    {shortName(profile, e.target ?? "")}
                    {e.behaviour && <span className="muted small"> ({e.behaviour})</span>}
                    {e.verified && <span className="saved-note"> ✓</span>}
                  </span>
                ) : e.kind === "sequence" ? (
                  <span>sequence{e.sequence ? `: ${e.sequence}` : ""}</span>
                ) : (
                  <span className="muted">cleared</span>
                )}
              </div>
            );
          })}
        </div>
        <p className="muted small">
          The controller can't tell the PC what's on a paddle, so the app keeps this list. The live checks fill it in.
        </p>
      </section>

      <section className="panel-box">
        <h2>1. Pick a paddle, then what it should do</h2>
        <div className="choice-row">
          {(["button", "sequence", "clear"] as Flow[]).map((f) => (
            <button key={f} type="button" className="choice" aria-pressed={flow === f} onClick={() => setFlow(f)}>
              {{ button: "Copy one button", sequence: "Record a sequence", clear: "Clear the paddle" }[f]}
            </button>
          ))}
        </div>
        <div className="pick-grid">
          <figure>
            <ControllerBack
              profile={profile}
              highlight={paddles.map((p) => p.id)}
              pulse={[paddle]}
              pressed={[]}
              dimOthers
              onControlClick={(id) => paddles.some((p) => p.id === id) && setPaddleId(id)}
              title="Back of the controller: click a paddle"
            />
            <figcaption>
              Back, seen from behind. Click a paddle. <strong>Picked: {pShort}</strong>
            </figcaption>
          </figure>
          {flow === "button" ? (
            <figure>
              <ControllerFront
                profile={profile}
                highlight={targets}
                pulse={[target]}
                dimOthers
                onControlClick={(id) => targets.includes(id) && setTarget(id)}
                title="Front of the controller: click a button"
              />
              <figcaption>
                Front. Click the button {pShort} should copy. <strong>Picked: {shortName(profile, target)}</strong>
              </figcaption>
            </figure>
          ) : flow === "sequence" ? (
            <div>
              <p>A sequence plays up to 16 presses with the pauses you used. Write down what you'll record, so My Setup remembers it:</p>
              <input className="notes-input" style={{ minHeight: 0 }} placeholder="e.g. A, A, B (combo)" value={sequence} onChange={(e) => setSequence(e.target.value)} />
            </div>
          ) : (
            <p>Clearing makes {pShort} send nothing. Handy before recording something new.</p>
          )}
        </div>
        <div className="choice-row small">
          Quick picks:
          {paddles.map((p) => (
            <button key={p.id} type="button" className="choice" aria-pressed={paddle === p.id} onClick={() => setPaddleId(p.id)}>
              {p.short}
            </button>
          ))}
          {flow === "button" &&
            targets.map((t) => (
              <button key={t} type="button" className="choice" aria-pressed={target === t} onClick={() => setTarget(t)}>
                {shortName(profile, t)}
              </button>
            ))}
        </div>
        {existing && (
          <p className="small muted">
            {pShort} is currently saved as{" "}
            {existing.kind === "button" ? shortName(profile, existing.target ?? "") : existing.kind}.{" "}
            <button type="button" className="btn btn-sm" onClick={() => update(removePaddle(paddle))}>
              Forget it
            </button>
          </p>
        )}
      </section>

      <h2>2. Do it on the controller</h2>
      <GuideBrowser
        profile={profile}
        controller={controller}
        walkthroughs={walkthrough}
        hideList
        vars={vars}
        onCheck={(w, v, step, r) => {
          const q = step.verify && "question" in step.verify ? step.verify.question : undefined;
          if (w.id === "paddle-map" && step.verify?.type === "press" && step.verify.required && r.status === "passed") {
            // The paddle sent the button: recording and saving work.
            const prev = setup.paddles[v.paddle];
            save({ kind: "button", target: v.target, behaviour: prev?.target === v.target ? prev.behaviour : null, heldMs: prev?.target === v.target ? prev.heldMs : null, verified: true });
            if (q) update(setFinding(q, "Yes, pressing the paddle again saves it"));
            const tc = profile.controls.find((c) => c.id === v.target);
            if (tc?.xinput?.type === "stick") update(setFinding("q-stick-click-record", "Yes, L3/R3 can be recorded"));
          }
          if (w.id === "paddle-map" && step.verify?.type === "hold" && r.hold) {
            const h = r.hold;
            if (h.kind !== "short") {
              save({ kind: "button", target: v.target, behaviour: h.kind, heldMs: h.heldMs, verified: true });
              const answer = { hold: "Holds (mirrors the button)", tap: "Taps (short blip)", repeat: "Repeats while held" }[h.kind];
              if (q) update(setFinding(q, answer));
            }
          }
          if (w.id === "paddle-record" && r.status === "passed") {
            save({ kind: "sequence", sequence: sequence || undefined, behaviour: null, heldMs: null, verified: true });
            if (q) update(setFinding(q, "Yes, pressing the paddle again saves it"));
          }
          if (w.id === "paddle-clear" && r.status === "passed") {
            save({ kind: "empty", behaviour: null, heldMs: null, verified: true });
          }
        }}
        footer={(w) => (
          <div className="choice-row small">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                save(
                  w.id === "paddle-map"
                    ? { kind: "button", target, behaviour: null, heldMs: null, verified: false }
                    : w.id === "paddle-record"
                      ? { kind: "sequence", sequence: sequence || undefined, behaviour: null, heldMs: null, verified: false }
                      : { kind: "empty", behaviour: null, heldMs: null, verified: false },
                )
              }
            >
              Save to My Setup without the check
            </button>
            {saved && <span className="saved-note">{saved}</span>}
          </div>
        )}
      />

      <QuestionBox profile={profile} ids={["q-bottom-row", "q-stick-click-record", "q-paddle-hold", "q-m-key", "q-paddle-clear"]} />
    </>
  );
}
