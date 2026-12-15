import type { Profile } from "../profiles";
import type { Confidence, PositionGroup } from "../profiles/schema";
import type { PageDef } from "./registry";
import { AboutPage } from "./AboutPage";
import { DeviceDebug } from "./DeviceDebug";

interface Props {
  page: PageDef;
  profile: Profile;
}

/** Placeholder pages. Steps 4–6 replace these with the real tester and walkthrough player. */
export function PageView({ page, profile }: Props) {
  return (
    <article className="page">
      <header className="page-head">
        <h1>{page.label}</h1>
        <p className="muted">{page.blurb}</p>
      </header>
      {page.id === "about" ? (
        <AboutPage profile={profile} />
      ) : (
        <>
          <p className="placeholder">Coming in step {page.plannedStep}.</p>
          {page.id === "tester" && <DeviceDebug profile={profile} />}
          {page.id === "tester" && <ControlList profile={profile} />}
          {page.categories.length > 0 && <WalkthroughList profile={profile} page={page} />}
        </>
      )}
    </article>
  );
}

export function ConfidenceBadge({ c }: { c: Confidence }) {
  const label = { C: "Confirmed", L: "Likely", G: "Guess" }[c];
  return (
    <span className={`badge badge-${c}`} title={label}>
      {label}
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
              {w.title} <ConfidenceBadge c={w.confidence} />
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

function ControlList({ profile }: { profile: Profile }) {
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
