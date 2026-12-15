/**
 * My Setup: what the owner set on the controller (paddles, lighting,
 * vibration, rapid fire, wired mode) plus their answers to the profile's open
 * questions. Editable here; kept locally per controller model.
 */
import { useState } from "react";
import type { Profile } from "../profiles";
import { shortName } from "../guides/player";
import { removePaddle, setFinding, setPaddle, useMySetup, type PaddleEntry, type SetupRecord } from "../setup/mySetup";
import "../guides/guides.css";

const BEHAVIOUR: Record<string, string> = {
  hold: "holds like the button",
  tap: "sends a quick tap",
  repeat: "repeats while held",
  short: "unclear (measure again)",
};

export function SetupPage({ profile }: { profile: Profile }) {
  const { setup, update, reset } = useMySetup(profile.id);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const paddles = profile.controls.filter((c) => c.kind === "paddle");
  const targets = profile.walkthroughs.find((w) => w.id === "paddle-map")?.variables?.target?.options ?? [];
  const vib = profile.walkthroughs.find((w) => w.category === "vibration");
  const bright = profile.walkthroughs.find((w) => w.id === "rgb-brightness")?.levels ?? [];
  const rate = profile.walkthroughs.find((w) => w.id === "turbo-rate")?.levels ?? [];
  const wired = profile.connectionModes.filter((m) => m.transport === "usb" && !m.neverWrite);
  const set = (edit: (r: SetupRecord) => SetupRecord) => update(edit);

  const editPaddle = (id: string, patch: Partial<PaddleEntry>) => {
    const cur = setup.paddles[id] ?? { kind: "button" as const, behaviour: null, heldMs: null, verified: false, updatedAt: "" };
    const next = { ...cur, ...patch };
    if (patch.kind || patch.target) next.verified = false;
    const { updatedAt: _u, ...rest } = next;
    update(setPaddle(id, rest));
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(JSON.stringify({ controller: profile.model.name, ...setup }, null, 2)).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <p className="muted">
        The controller can't tell the PC its settings, so this is your own note of what you set. The guides fill it in when a live check
        passes; you can also change it here. It stays on this PC.
        {setup.updatedAt && <> Last change: {new Date(setup.updatedAt).toLocaleString()}.</>}
      </p>

      <section className="panel-box">
        <h2>Paddles</h2>
        <table className="table setup-table">
          <thead>
            <tr>
              <th>Paddle</th>
              <th>Does</th>
              <th>Hold or tap</th>
              <th>Checked</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {paddles.map((p) => {
              const e = setup.paddles[p.id];
              return (
                <tr key={p.id}>
                  <th scope="row">
                    {p.short} <span className="muted small">{p.position}</span>
                  </th>
                  <td>
                    <select
                      aria-label={`${p.short} does`}
                      value={!e ? "" : e.kind === "button" ? `button:${e.target}` : e.kind}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        if (!v) update(removePaddle(p.id));
                        else if (v.startsWith("button:")) editPaddle(p.id, { kind: "button", target: v.slice(7) });
                        else editPaddle(p.id, { kind: v as "sequence" | "empty", target: undefined });
                      }}
                    >
                      <option value="">not set</option>
                      {targets.map((t) => (
                        <option key={t} value={`button:${t}`}>
                          {shortName(profile, t)}
                        </option>
                      ))}
                      <option value="sequence">a sequence</option>
                      <option value="empty">nothing (cleared)</option>
                    </select>
                    {e?.kind === "sequence" && (
                      <input
                        aria-label={`${p.short} sequence`}
                        placeholder="what it plays"
                        value={e.sequence ?? ""}
                        onChange={(ev) => editPaddle(p.id, { sequence: ev.target.value })}
                        style={{ marginLeft: 6 }}
                      />
                    )}
                  </td>
                  <td className="small">
                    {e?.behaviour ? (
                      <>
                        {BEHAVIOUR[e.behaviour]}
                        {e.heldMs != null && <span className="muted"> ({e.heldMs} ms)</span>}
                      </>
                    ) : (
                      <span className="muted">not measured</span>
                    )}
                  </td>
                  <td>{e?.verified ? <span className="saved-note">✓ seen by the PC</span> : <span className="muted small">–</span>}</td>
                  <td>
                    {e && (
                      <button type="button" className="btn btn-sm" onClick={() => update(removePaddle(p.id))}>
                        Clear
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="panel-box">
        <h2>Lighting, vibration, rapid fire</h2>
        <table className="table setup-table">
          <tbody>
            <tr>
              <th scope="row">RGB effect</th>
              <td>
                <select
                  aria-label="RGB effect"
                  value={setup.rgb.off ? "off" : setup.rgb.mode ?? ""}
                  onChange={(e) =>
                    set((r) => ({ ...r, rgb: { ...r.rgb, off: e.target.value === "off", mode: e.target.value && e.target.value !== "off" ? Number(e.target.value) : r.rgb.mode } }))
                  }
                >
                  <option value="">not set</option>
                  {profile.rgbModes.map((m) => (
                    <option key={m.index} value={m.index}>
                      {m.index}. {m.label}
                    </option>
                  ))}
                  <option value="off">lights off</option>
                </select>
              </td>
            </tr>
            <tr>
              <th scope="row">Brightness</th>
              <td>
                <Pick value={setup.rgb.brightness} options={bright} onChange={(v) => set((r) => ({ ...r, rgb: { ...r.rgb, brightness: v } }))} label="Brightness" />
              </td>
            </tr>
            <tr>
              <th scope="row">Colour</th>
              <td>
                <input aria-label="Colour" value={setup.rgb.color ?? ""} placeholder="e.g. blue" onChange={(e) => set((r) => ({ ...r, rgb: { ...r.rgb, color: e.target.value || null } }))} />
              </td>
            </tr>
            <tr>
              <th scope="row">Vibration</th>
              <td>
                <Pick value={setup.vibration} options={vib?.levels ?? []} onChange={(v) => set((r) => ({ ...r, vibration: v }))} label="Vibration" />
              </td>
            </tr>
            <tr>
              <th scope="row">Rapid fire</th>
              <td className="small">
                {Object.keys(setup.turbo.buttons).length === 0
                  ? "none"
                  : Object.entries(setup.turbo.buttons)
                      .map(([id, v]) => `${shortName(profile, id)} (${v})`)
                      .join(", ")}{" "}
                <span className="muted">· change on the Turbo page</span>
              </td>
            </tr>
            <tr>
              <th scope="row">Rapid-fire speed</th>
              <td>
                <Pick value={setup.turbo.rate} options={rate} onChange={(v) => set((r) => ({ ...r, turbo: { ...r.turbo, rate: v } }))} label="Rapid-fire speed" />
              </td>
            </tr>
            {wired.length > 1 && (
              <tr>
                <th scope="row">Wired mode</th>
                <td>
                  <select aria-label="Wired mode" value={setup.wiredMode ?? ""} onChange={(e) => set((r) => ({ ...r, wiredMode: e.target.value || null }))}>
                    <option value="">not set</option>
                    {wired.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="panel-box">
        <h2>What you found out</h2>
        <p className="muted small">Things the manual doesn't make clear. Your answers help make the guides right for everyone.</p>
        <table className="table setup-table">
          <tbody>
            {profile.openQuestions.map((q) => {
              const mine = setup.findings[q.id];
              return (
                <tr key={q.id}>
                  <td>{q.text}</td>
                  <td className="small">
                    {q.answer ? (
                      <span className="answer">{q.answer}</span>
                    ) : (
                      <>
                        <select aria-label={q.text} value={mine?.answer ?? ""} onChange={(e) => set(e.target.value ? setFinding(q.id, e.target.value) : (r) => dropFinding(r, q.id))}>
                          <option value="">not checked</option>
                          {[...new Set([...q.choices, ...(mine ? [mine.answer] : [])])].map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="panel-box">
        <h2>Notes</h2>
        <textarea className="notes-input" value={setup.notes} onChange={(e) => set((r) => ({ ...r, notes: e.target.value }))} placeholder="Anything else you want to remember" />
        <div className="choice-row" style={{ marginTop: 10 }}>
          <button type="button" className="btn" onClick={copy}>
            {copied ? "Copied" : "Copy as text"}
          </button>
          {!confirm ? (
            <button type="button" className="btn btn-danger" onClick={() => setConfirm(true)}>
              Reset My Setup…
            </button>
          ) : (
            <>
              <span className="small">Forget everything on this page? (The controller itself is not changed.)</span>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  reset();
                  setConfirm(false);
                }}
              >
                Yes, reset
              </button>
              <button type="button" className="btn" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </>
          )}
        </div>
      </section>
    </>
  );
}

function dropFinding(r: SetupRecord, id: string): SetupRecord {
  const findings = { ...r.findings };
  delete findings[id];
  return { ...r, findings };
}

function Pick({ value, options, onChange, label }: { value: string | null; options: string[]; onChange: (v: string | null) => void; label: string }) {
  return (
    <select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">not set</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
