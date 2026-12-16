import type { Profile } from "../profiles";
import { ControllerFront } from "../art";

interface Props {
  profiles: Profile[];
  onPick: (id: string) => void;
}

export function Picker({ profiles, onPick }: Props) {
  return (
    <main className="picker">
      <header className="picker-head">
        <h1>GP100 Companion</h1>
        <p className="muted">Pick your controller. You can change it later from the sidebar.</p>
      </header>
      <ul className="picker-grid">
        {profiles.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="model-card"
              disabled={!p.available}
              onClick={() => onPick(p.id)}
              aria-describedby={`${p.id}-tag${p.available && p.verified === "untested" ? ` ${p.id}-note` : ""}`}
            >
              <span className="model-art" aria-hidden="true">
                <ControllerFront profile={p} title="" />
              </span>
              <span className="model-name">
                {p.model.name}
                {p.available && p.verified === "untested" && (
                  <>
                    {" "}
                    <span className="badge badge-untested">Untested</span>
                  </>
                )}
              </span>
              <span className="model-tag" id={`${p.id}-tag`}>
                {p.available ? p.model.tagline : "Coming soon"}
              </span>
              {p.available && p.verified === "untested" && (
                <span className="model-note small" id={`${p.id}-note`}>
                  {p.model.pickerNote ?? "Not yet tried on a real controller. Tell us what works."}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
