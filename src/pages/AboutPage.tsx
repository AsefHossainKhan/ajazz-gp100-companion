import { useEffect, useState, type ReactNode } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Profile } from "../profiles";
import { situation, useController } from "../device";
import { ISSUES_URL, LICENSE_URL, RELEASES_URL, REPO_URL } from "../app/meta";
import { reportBody, reportUrl, type ReportInfo } from "../app/report";
import { useAppVersion } from "../app/version";
import { openExternal } from "../app/open";
import { ConfidenceBadge, ControlList } from "./PageView";

export function AboutPage({ profile }: { profile: Profile }) {
  const version = useAppVersion();
  const home = profile.controls.find((c) => c.id === "home")?.label ?? "Home";
  const paddles = profile.controls.filter((c) => c.kind === "paddle").map((c) => c.short);
  const paddleList = paddles.length > 2 ? `${paddles[0]}–${paddles[paddles.length - 1]}` : paddles.join(" and ");
  const app = profile.model.officialApp;

  return (
    <>
      <section>
        <h2>GP100 Companion {version && <code>{version}</code>}</h2>
        <p>
          A small helper for the {profile.model.name}: a live button tester, a rumble test, and step-by-step guides
          for the settings you make on the controller itself.
        </p>
        <p className="notice notice-info">
          <strong>Unofficial.</strong> A fan-made project, not affiliated with or endorsed by AJAZZ. The names are
          used only to say which controller the app is for.
        </p>
        <ul className="link-row">
          <li>
            <ExtLink href={REPO_URL}>Source code</ExtLink>
          </li>
          <li>
            <ExtLink href={RELEASES_URL}>Releases</ExtLink>
          </li>
          <li>
            <ExtLink href={ISSUES_URL}>Known issues</ExtLink>
          </li>
          <li>
            <ExtLink href={LICENSE_URL}>MIT licence</ExtLink>
          </li>
        </ul>
      </section>

      <ReportProblem profile={profile} version={version} />

      <section>
        <h2>Questions</h2>
        <dl className="faq">
          <dt>Why doesn't the tester show the back paddles?</dt>
          <dd>
            The PC never sees {paddleList || "the paddles"} themselves. A paddle sends whatever button you recorded onto it, so pressing it
            shows that button. Set them up on the Paddles &amp; Macros page.
          </dd>
          <dt>Why is there no battery level?</dt>
          <dd>
            The controller doesn't report it. On the receiver Windows is told "wired, full" whatever the charge, and
            Bluetooth gives nothing either. The {profile.model.statusLightName} warns you when the battery runs low.
          </dd>
          <dt>Pressing {home} opens Steam.</dt>
          <dd>
            Steam treats {home} as the Xbox Guide button and opens Big Picture or its overlay. Close Steam while you
            follow a guide that uses {home}, or turn off the Guide button shortcut in Steam's controller settings.
          </dd>
          <dt>Windows said "Windows protected your PC".</dt>
          <dd>
            The app isn't code-signed, so SmartScreen calls it an unknown publisher. Click <strong>More info</strong>,
            then <strong>Run anyway</strong>, but only for a file you downloaded from this project's Releases page.
          </dd>
          <dt>Can the app change the controller's settings?</dt>
          <dd>
            No. The controller has no settings channel to the PC; everything is set with button combos, which the guides
            walk you through. The only thing the app ever sends to the controller is the rumble test.
          </dd>
          {app && (
            <>
              <dt>Is there an official app?</dt>
              <dd>
                {app.name}: {app.note} This app doesn't use it, replace it or talk to it, and nobody here has tried it.
              </dd>
            </>
          )}
          <dt>Where is my data?</dt>
          <dd>
            Only on this PC, in the app's own folder. Nothing is uploaded. The update check only asks GitHub which
            versions exist; turn it off in Settings.
          </dd>
        </dl>
      </section>

      <section>
        <h2>{profile.model.name}</h2>
        <table className="table">
          <tbody>
            {[...profile.battery.facts, ...profile.hardwareFacts].map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.label}</th>
                <td>{f.value}</td>
                <td>
                  <ConfidenceBadge c={f.confidence} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <ControlList profile={profile} />
    </>
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        openExternal(href);
      }}
    >
      {children}
      <span className="visually-hidden"> (opens in your browser)</span>
    </a>
  );
}

function ReportProblem({ profile, version }: { profile: Profile; version: string | null }) {
  const { state, detection, health } = useController();
  const [windows, setWindows] = useState<string>(isTauri() ? "…" : "browser preview");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isTauri()) invoke<string>("os_version").then(setWindows, () => setWindows("unknown"));
  }, []);

  const s = situation(profile.connectionModes, state, detection, health);
  const connection =
    s.kind === "connected"
      ? (s.mode?.label ?? "XInput controller, mode not detected")
      : s.kind === "asleep"
        ? "receiver plugged in, controller asleep"
        : s.kind === "other-mode"
          ? `${s.mode.label} (not readable)`
          : s.kind === "unknown-gamepad"
            ? `unrecognised gamepad ${s.device.vid ?? "?"}:${s.device.pid ?? "?"}`
            : s.kind === "failed"
              ? "device layer failed"
              : s.kind === "browser"
                ? "browser preview"
                : "no controller found";
  const info: ReportInfo = { appVersion: version ?? "unknown", model: profile.model.shortName, connection, windows };

  return (
    <section>
      <h2>Report a problem</h2>
      <p className="muted">
        Opens a new issue on GitHub in your browser (you need a free GitHub account). These details are filled in
        for you; nothing else about your PC is included, and nothing is sent until you submit it on GitHub.
      </p>
      {!open ? (
        <button type="button" className="btn" onClick={() => setOpen(true)} aria-expanded={false}>
          Report a problem…
        </button>
      ) : (
        <div className="report">
          <label htmlFor="report-preview" className="small">
            What will be filled in:
          </label>
          <textarea id="report-preview" readOnly rows={14} value={reportBody(info)} className="mono" />
          <div className="choice-row">
            <button type="button" className="btn btn-primary" onClick={() => openExternal(reportUrl(info))}>
              Open on GitHub
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
