/**
 * Lighting, Vibration, Turbo, Modes & Pairing, Calibration & Lock, and
 * Sleep & Reset. Each is the profile's walkthroughs for its categories plus a
 * small panel for what the PC can show or remember.
 */
import { useEffect, useRef, useState } from "react";
import type { Profile } from "../profiles";
import type { LightState } from "../profiles/schema";
import type { Controller, PressKey } from "../device";
import { ControllerBack, ControllerFront } from "../art";
import { ConnectionPill, GuideBrowser, QuestionAsk, walkthroughsIn } from "../guides/GuideBrowser";
import { keyName, keysFor } from "../guides/verify";
import { shortName } from "../guides/player";
import { setFinding, updateSetup, useMySetup } from "../setup/mySetup";
import { ConfidenceBadge } from "./PageView";

interface P {
  profile: Profile;
  controller: Controller;
}

// ---------- Lighting ----------

/** What each RGB effect looks like on the art (preview only). */
function rgbPreview(index: number, colorSelectable: boolean, label: string): LightState {
  const l = label.toLowerCase();
  if (index === 1 || l.includes("rainbow")) return { target: "all", colors: ["rainbow"], pattern: "cycling" };
  if (l.includes("multi")) return { target: "all", colors: ["red", "blue"], pattern: "breathing" };
  if (l.includes("breath")) return { target: "all", colors: ["blue"], pattern: "breathing" };
  return { target: "all", colors: [colorSelectable ? "green" : "white"], pattern: "solid" };
}

export function LightingPage({ profile, controller }: P) {
  const { setup, update } = useMySetup(profile.id);
  const levels = profile.walkthroughs.find((w) => w.id === "rgb-brightness")?.levels ?? [];
  const colours = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "white"];
  const mode = profile.rgbModes.find((m) => m.index === setup.rgb.mode);
  const setRgb = (patch: Partial<typeof setup.rgb>) => update((r) => ({ ...r, rgb: { ...r.rgb, ...patch } }));
  return (
    <>
      <section className="panel-box">
        <div className="panel-head">
          <h2>Which effect is on now?</h2>
          <ConnectionPill profile={profile} controller={controller} />
        </div>
        <p className="muted small">The PC can't see the lights. Tap Settings on the controller until you like it, then click the matching card so My Setup remembers.</p>
        <div className="rgb-preview">
          {profile.rgbModes.map((m) => (
            <button key={m.index} type="button" className="rgb-card" aria-pressed={setup.rgb.mode === m.index && !setup.rgb.off} onClick={() => setRgb({ mode: m.index, off: false })}>
              <ControllerFront profile={profile} light={rgbPreview(m.index, m.colorSelectable, m.label)} dimOthers />
              <div className="small">
                {m.index}. {m.label} {m.isDefault && <span className="muted">(default)</span>}
              </div>
            </button>
          ))}
        </div>
        <div className="choice-row small">
          Brightness:
          {levels.map((l) => (
            <button key={l} type="button" className="choice" aria-pressed={setup.rgb.brightness === l} onClick={() => setRgb({ brightness: l })}>
              {l}
            </button>
          ))}
        </div>
        {(!mode || mode.colorSelectable) && (
          <div className="choice-row small">
            Colour:
            {colours.map((c) => (
              <button key={c} type="button" className="choice" aria-pressed={setup.rgb.color === c} onClick={() => setRgb({ color: c })}>
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="choice-row small">
          <button type="button" className="choice" aria-pressed={setup.rgb.off} onClick={() => setRgb({ off: !setup.rgb.off })}>
            Lights are off
          </button>
        </div>
      </section>
      <GuideBrowser profile={profile} controller={controller} walkthroughs={walkthroughsIn(profile, ["lighting"])} />
      <section className="panel-box" style={{ marginTop: 16 }}>
        <QuestionAsk profile={profile} id="q-rgb-color" />
        <QuestionAsk profile={profile} id="q-rgb-off" />
      </section>
    </>
  );
}

// ---------- Vibration ----------

export function VibrationPage({ profile, controller }: P) {
  const { setup, update } = useMySetup(profile.id);
  const w = profile.walkthroughs.find((x) => x.category === "vibration");
  const levels = w?.levels ?? [];
  const [busy, setBusy] = useState(false);
  const buzz = (l: number, r: number) => {
    setBusy(true);
    controller.rumble(l, r, 1000).catch(() => {}).finally(() => setTimeout(() => setBusy(false), 1000));
  };
  return (
    <>
      <section className="panel-box">
        <div className="panel-head">
          <h2>Feel your level</h2>
          <ConnectionPill profile={profile} controller={controller} />
        </div>
        <p className="muted small">
          The app asks for full-power rumble; the controller turns it down to the level you set. Change the level on the controller, then test
          again.
        </p>
        <div className="choice-row">
          <button type="button" className="btn btn-primary" disabled={!controller.state.connected || busy} onClick={() => buzz(65535, 65535)}>
            Rumble both (1 s)
          </button>
          <button type="button" className="btn" disabled={!controller.state.connected || busy} onClick={() => buzz(65535, 0)}>
            Left only
          </button>
          <button type="button" className="btn" disabled={!controller.state.connected || busy} onClick={() => buzz(0, 65535)}>
            Right only
          </button>
          <button type="button" className="btn" onClick={() => controller.stopRumble().catch(() => {})}>
            Stop
          </button>
        </div>
        <div className="choice-row small">
          My level:
          {levels.map((l) => (
            <button key={l} type="button" className="choice" aria-pressed={setup.vibration === l} onClick={() => update((r) => ({ ...r, vibration: l }))}>
              {l}
              {l === w?.defaultLevel ? " (default)" : ""}
            </button>
          ))}
        </div>
      </section>
      <GuideBrowser profile={profile} controller={controller} walkthroughs={walkthroughsIn(profile, ["vibration"])} />
      <section className="panel-box" style={{ marginTop: 16 }}>
        <QuestionAsk profile={profile} id="q-vibration-direction" />
      </section>
    </>
  );
}

// ---------- Turbo ----------

/** Presses per second for every input over the last second, from the press counters. */
function useRates(controller: Controller, profile: Profile) {
  const hist = useRef<{ t: number; c: Partial<Record<PressKey, number>> }[]>([]);
  const [rates, setRates] = useState<{ key: PressKey; rate: number }[]>([]);
  const s = controller.state;
  useEffect(() => {
    const t = Date.now();
    hist.current.push({ t, c: s.pressCounts ?? {} });
    while (hist.current.length && t - hist.current[0].t > 1000) hist.current.shift();
    const first = hist.current[0];
    const span = Math.max(250, t - first.t) / 1000;
    const out = keysFor(profile, "any")
      .map((k) => ({ key: k, rate: ((s.pressCounts?.[k] ?? 0) - (first.c[k] ?? 0)) / span }))
      .filter((x) => x.rate > 0);
    setRates(out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);
  return rates;
}

export function TurboPage({ profile, controller }: P) {
  const { setup, update } = useMySetup(profile.id);
  const options = profile.walkthroughs.find((w) => w.id === "turbo-set")?.variables?.button?.options ?? [];
  const levels = profile.walkthroughs.find((w) => w.id === "turbo-rate")?.levels ?? [];
  const rates = useRates(controller, profile);
  const setBtn = (id: string, v: "manual" | "auto" | null) =>
    update((r) => {
      const buttons = { ...r.turbo.buttons };
      if (v) buttons[id] = v;
      else delete buttons[id];
      return { ...r, turbo: { ...r.turbo, buttons } };
    });
  return (
    <>
      <section className="panel-box">
        <div className="panel-head">
          <h2>Rapid-fire meter</h2>
          <ConnectionPill profile={profile} controller={controller} />
        </div>
        <p className="muted small">Hold a button: if it has rapid fire, it shows here with how many times a second it fires.</p>
        <div className="map-chips">
          {rates.length === 0 ? (
            <span className="muted">Nothing firing.</span>
          ) : (
            rates.map((r) => (
              <div key={r.key} className="map-chip">
                <span className="chip">{keyName(profile, r.key)}</span> {r.rate.toFixed(1)} / s {r.rate >= 3 && <span className="saved-note">rapid fire</span>}
              </div>
            ))
          )}
        </div>
      </section>
      <section className="panel-box">
        <h2>My rapid-fire buttons</h2>
        <table className="table setup-table">
          <tbody>
            {options.map((id) => (
              <tr key={id}>
                <th scope="row">{shortName(profile, id)}</th>
                <td>
                  <div className="choice-row">
                    {([null, "manual", "auto"] as const).map((v) => (
                      <button key={v ?? "off"} type="button" className="choice" aria-pressed={(setup.turbo.buttons[id] ?? null) === v} onClick={() => setBtn(id, v)}>
                        {v === null ? "normal" : v === "manual" ? "rapid fire while held" : "auto fire"}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="choice-row small">
          Speed:
          {levels.map((l) => (
            <button key={l} type="button" className="choice" aria-pressed={setup.turbo.rate === l} onClick={() => update((r) => ({ ...r, turbo: { ...r.turbo, rate: l } }))}>
              {l}
            </button>
          ))}
        </div>
      </section>
      <GuideBrowser
        profile={profile}
        controller={controller}
        walkthroughs={walkthroughsIn(profile, ["turbo"])}
        onCheck={(w, v, step, r) => {
          if (w.id === "turbo-set" && r.status === "passed" && v.button) setBtn(v.button, "manual");
          if (w.id === "turbo-clear-all" && r.status === "passed") update((x) => ({ ...x, turbo: { ...x.turbo, buttons: {} } }));
          if (w.id === "turbo-cycle" && step.verify && "question" in step.verify && r.repeat && !r.repeat.repeating && v.button) setBtn(v.button, null);
        }}
      />
      <section className="panel-box" style={{ marginTop: 16 }}>
        <QuestionAsk profile={profile} id="q-turbo-cycle" />
      </section>
    </>
  );
}

// ---------- Modes & Pairing ----------

export function ModesPage({ profile, controller }: P) {
  const { setup, update } = useMySetup(profile.id);
  const { state, detection } = controller;
  const mode = profile.connectionModes.find((m) => m.id === detection?.modeId) ?? null;
  const live = mode && (state.connected || mode.api !== "xinput") ? mode : null;
  const modes = profile.connectionModes.filter((m) => !m.neverWrite);
  const wired = modes.filter((m) => m.transport === "usb");
  const [hover, setHover] = useState<string | null>(null);
  const shown = profile.connectionModes.find((m) => m.id === hover) ?? live;
  const pos = (shown?.switchPosition ?? (shown?.transport === "usb" ? "dongle" : null)) as "ns" | "bt" | "dongle" | null;
  return (
    <>
      <section className="panel-box">
        <div className="panel-head">
          <h2>Right now</h2>
          <ConnectionPill profile={profile} controller={controller} />
        </div>
        <div className="pick-grid">
          <figure>
            <ControllerFront profile={profile} highlight={["home"]} light={shown?.connectedLight ?? null} />
            <figcaption>{shown ? `${shown.label}: ring ${shown.connectedLight?.colors.join("/") ?? "off"}` : "No controller detected"}</figcaption>
          </figure>
          <figure>
            <ControllerBack profile={profile} highlight={["mode-switch"]} modeSwitch={pos} />
            <figcaption>Back, seen from behind: mode switch {pos ? `at ${pos === "dongle" ? "2.4G / wired" : pos.toUpperCase()}` : ""}</figcaption>
          </figure>
        </div>
        {detection?.dongle === "waiting" && !state.connected && <p className="small">The receiver is plugged in but the controller isn't linked: tap Home to wake it.</p>}
        <table className="table" style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Mode</th>
              <th>How to pick it</th>
              <th>Light</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {modes.map((m) => (
              <tr key={m.id} onMouseEnter={() => setHover(m.id)} onMouseLeave={() => setHover(null)} style={live?.id === m.id ? { fontWeight: 600 } : undefined}>
                <td>
                  {m.label} {live?.id === m.id && <span className="saved-note">● now</span>}
                </td>
                <td className="muted small">{m.howToSelect}</td>
                <td className="small">{m.connectedLight ? `${m.connectedLight.colors.join("/")} ${m.connectedLight.pattern}` : "–"}</td>
                <td>
                  <ConfidenceBadge c={m.confidence} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {wired.length > 1 && (
          <div className="choice-row small">
            My wired mode:
            {wired.map((m) => (
              <button key={m.id} type="button" className="choice" aria-pressed={setup.wiredMode === m.id} onClick={() => update((r) => ({ ...r, wiredMode: m.id }))}>
                {m.label}
              </button>
            ))}
          </div>
        )}
      </section>
      <GuideBrowser
        profile={profile}
        controller={controller}
        walkthroughs={walkthroughsIn(profile, ["modes"])}
        onCheck={(w, _v, step, r) => {
          if (w.id === "wired-input-mode" && r.status === "passed" && step.verify?.type === "mode") update((x) => ({ ...x, wiredMode: (step.verify as { mode: string }).mode }));
        }}
      />
    </>
  );
}

// ---------- Calibration & Lock, Sleep & Reset ----------

export function CalibrationPage({ profile, controller }: P) {
  return (
    <>
      <p className="muted">
        Both of these start with the controller <strong>off</strong>. Check the sticks on the Tester page first: if they come back to the middle and
        the triggers reach 255, you don't need to calibrate.
      </p>
      <GuideBrowser profile={profile} controller={controller} walkthroughs={walkthroughsIn(profile, ["calibration", "lock"])} onCheck={answerOnPass(profile)} />
      <section className="panel-box" style={{ marginTop: 16 }}>
        <QuestionAsk profile={profile} id="q-calibrate" />
        <QuestionAsk profile={profile} id="q-lock" />
      </section>
    </>
  );
}

export function PowerPage({ profile, controller }: P) {
  return (
    <>
      <GuideBrowser profile={profile} controller={controller} walkthroughs={walkthroughsIn(profile, ["power"])} onCheck={answerOnPass(profile)} />
      <section className="panel-box" style={{ marginTop: 16 }}>
        <QuestionAsk profile={profile} id="q-sleep" />
      </section>
    </>
  );
}

/** A passed check tied to a question answers it with the question's first choice ("yes, it works"). */
function answerOnPass(profile: Profile) {
  return (_w: unknown, _v: unknown, step: { verify: unknown }, r: { status: string }) => {
    const v = step.verify as { question?: string } | null;
    const q = profile.openQuestions.find((x) => x.id === v?.question);
    if (q && r.status === "passed" && q.choices[0] && q.id !== "q-sleep") updateFinding(profile.id, q.id, q.choices[0]);
  };
}

function updateFinding(profileId: string, q: string, answer: string) {
  updateSetup(profileId, setFinding(q, answer));
}
