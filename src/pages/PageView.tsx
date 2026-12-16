import type { Profile } from "../profiles";
import type { Confidence, PositionGroup, Walkthrough } from "../profiles/schema";
import { guideCheckUrl } from "../app/report";
import { useAppVersion } from "../app/version";
import { openExternal } from "../app/open";
import type { PageDef } from "./registry";
import { AboutPage } from "./AboutPage";
import { TesterPage } from "./Tester";
import { useController, type Controller } from "../device";
import { SituationNotice, SlotPicker } from "./DeviceNotice";
import { PaddlesPage } from "./PaddlesPage";
import { CalibrationPage, LightingPage, ModesPage, PowerPage, TurboPage, VibrationPage } from "./GuidePages";
import { SetupPage } from "./SetupPage";
import { SettingsPage } from "./SettingsPage";

interface Props {
  page: PageDef;
  profile: Profile;
}

export function PageView({ page, profile, onChangeController }: Props & { onChangeController: () => void }) {
  const wide = !["about", "setup", "settings"].includes(page.id);
  return (
    <article className={`page${wide ? " page-wide" : ""}`}>
      <header className="page-head">
        <h1>{page.label}</h1>
        <p className="muted">{page.blurb}</p>
      </header>
      {page.id === "about" ? (
        <AboutPage profile={profile} />
      ) : page.id === "tester" ? (
        <TesterPage profile={profile} />
      ) : page.id === "settings" ? (
        <SettingsPage profile={profile} onChangeController={onChangeController} />
      ) : page.id === "setup" ? (
        <SetupPage profile={profile} />
      ) : (
        <GuidePage key={page.id} page={page} profile={profile} />
      )}
    </article>
  );
}

/** One controller subscription per guide page, shared by its player and panels. */
function GuidePage({ page, profile }: Props) {
  const controller = useController();
  return (
    <>
      <SlotPicker controller={controller} />
      <SituationNotice profile={profile} controller={controller} compact />
      <GuideBody page={page} profile={profile} controller={controller} />
    </>
  );
}

function GuideBody({ page, profile, controller }: Props & { controller: Controller }) {
  const p = { profile, controller };
  switch (page.id) {
    case "paddles":
      return <PaddlesPage {...p} />;
    case "lighting":
      return <LightingPage {...p} />;
    case "vibration":
      return <VibrationPage {...p} />;
    case "turbo":
      return <TurboPage {...p} />;
    case "modes":
      return <ModesPage {...p} />;
    case "calibration":
      return <CalibrationPage {...p} />;
    case "power":
      return <PowerPage {...p} />;
    default:
      return page.categories.length > 0 ? <WalkthroughList profile={profile} page={page} /> : null;
  }
}

export function ConfidenceBadge({ c }: { c: Confidence }) {
  const label = { C: "Confirmed", L: "Likely", G: "Guess" }[c];
  return (
    <span className={`badge badge-${c}`} title={label}>
      {label}
    </span>
  );
}

/**
 * Small "untested" marker for a guide. `full` adds the friendly line and a link
 * to a prefilled GitHub issue (guide, model and app version only).
 */
export function VerifiedBadge({ profile, walkthrough: w, full }: { profile: Profile; walkthrough: Walkthrough; full?: boolean }) {
  const version = useAppVersion();
  if (w.verified === "hardware-verified") {
    return (
      <span className="badge badge-tested" title="Done on a real controller and it worked">
        Tested on a controller
      </span>
    );
  }
  if (!full) {
    return (
      <span className="badge badge-untested" title="Not yet tried on a real controller">
        Untested
      </span>
    );
  }
  const url = guideCheckUrl({ guide: w.title, guideId: w.id, model: profile.model.shortName, appVersion: version ?? "unknown" });
  return (
    <span className="untested-note">
      <span className="badge badge-untested">Untested</span> Untested on a real controller:{" "}
      <a
        href={url}
        onClick={(e) => {
          e.preventDefault();
          openExternal(url);
        }}
      >
        tell us if it works
        <span className="visually-hidden"> (opens a GitHub issue in your browser)</span>
      </a>
    </span>
  );
}

function WalkthroughList({ profile, page }: Props) {
  const items = profile.walkthroughs.filter((w) => page.categories.includes(w.category));
  return (
    <section>
      <h2>Walkthroughs in this profile</h2>
      <ul className="card-list">
        {items.map((w) => (
          <li key={w.id} className="card">
            <div className="card-title">
              {w.title} <ConfidenceBadge c={w.confidence} /> <VerifiedBadge profile={profile} walkthrough={w} />
            </div>
            <div className="muted small">
              {w.summary} · {w.steps.length} steps
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const groupLabels: Record<PositionGroup, string> = { face: "Front", top: "Top edge", underside: "Back" };

export function ControlList({ profile }: { profile: Profile }) {
  return (
    <section>
      <h2>Controls in this profile</h2>
      {(Object.keys(groupLabels) as PositionGroup[]).map((g) => (
        <div key={g}>
          <h3>{groupLabels[g]}</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Control</th>
                <th>Where</th>
                <th>Shows on PC as</th>
              </tr>
            </thead>
            <tbody>
              {profile.controls
                .filter((c) => c.group === g)
                .map((c) => (
                  <tr key={c.id}>
                    <td>{c.label}</td>
                    <td className="muted">{c.position}</td>
                    <td>
                      {c.xinput === null ? (
                        <span className="muted">controller-only</span>
                      ) : c.xinput.type === "button" ? (
                        <code>{c.xinput.button}</code>
                      ) : c.xinput.type === "programmable" ? (
                        "whatever you record"
                      ) : (
                        <code>{c.xinput.type}</code>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
