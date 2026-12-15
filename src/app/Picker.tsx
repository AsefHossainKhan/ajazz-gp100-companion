import type { Profile } from "../profiles";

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
              aria-describedby={`${p.id}-tag`}
            >
              <span className="model-art" aria-hidden="true">
                <PadGlyph paddles={p.controls.filter((c) => c.kind === "paddle").length || 2} />
              </span>
              <span className="model-name">{p.model.name}</span>
              <span className="model-tag" id={`${p.id}-tag`}>
                {p.available ? p.model.tagline : "Coming soon"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** Simple placeholder pad outline; real art arrives in step 4. */
function PadGlyph({ paddles }: { paddles: number }) {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80">
      <path
        d="M30 12h60c14 0 22 10 26 28 4 18 2 34-8 36-8 2-14-6-20-14H32c-6 8-12 16-20 14C2 74 0 58 4 40 8 22 16 12 30 12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="36" cy="32" r="7" fill="currentColor" opacity=".5" />
      <circle cx="74" cy="48" r="7" fill="currentColor" opacity=".5" />
      <circle cx="88" cy="30" r="3" fill="currentColor" />
      <circle cx="60" cy="24" r="4" fill="var(--accent)" />
      <text x="60" y="76" textAnchor="middle" fontSize="9" fill="currentColor" opacity=".7">
        {paddles} paddles
      </text>
    </svg>
  );
}
