/**
 * Shared bits for the guide pages: a list of walkthroughs with the player
 * beside it, a quick "what happened on your controller?" question, and a
 * connection pill.
 */
import { useState, type ReactNode } from "react";
import { situation, type Controller } from "../device";
import type { Profile } from "../profiles";
import type { Walkthrough } from "../profiles/schema";
import { ConfidenceBadge, VerifiedBadge } from "../pages/PageView";
import { setFinding, useMySetup } from "../setup/mySetup";
import type { CheckResult } from "./LiveCheck";
import { defaultVars, type ResolvedStep, type Vars } from "./player";
import { WalkthroughPlayer } from "./WalkthroughPlayer";
import "./guides.css";

interface BrowserProps {
  profile: Profile;
  controller: Controller;
  walkthroughs: Walkthrough[];
  /** Controlled selection (optional). */
  selected?: string;
  onSelect?: (id: string) => void;
  /** Fixed variables (pages that pick them on the art); otherwise dropdowns. */
  vars?: Vars;
  onCheck?: (w: Walkthrough, vars: Vars, step: ResolvedStep, r: CheckResult) => void;
  footer?: (w: Walkthrough, vars: Vars) => ReactNode;
  /** Hide the list (a page that picks the walkthrough itself). */
  hideList?: boolean;
}

export function GuideBrowser(p: BrowserProps) {
  const [own, setOwn] = useState(p.walkthroughs[0]?.id ?? "");
  const selected = p.selected ?? own;
  const select = p.onSelect ?? setOwn;
  const w = p.walkthroughs.find((x) => x.id === selected) ?? p.walkthroughs[0];
  const [varsById, setVarsById] = useState<Record<string, Vars>>({});
  if (!w) return <p className="placeholder">No guides for this in the {p.profile.model.shortName} profile yet.</p>;
  const vars = p.vars ?? varsById[w.id] ?? defaultVars(w);

  const player = (
    <WalkthroughPlayer
      key={w.id}
      profile={p.profile}
      walkthrough={w}
      controller={p.controller}
      vars={vars}
      onVarsChange={p.vars ? undefined : (v) => setVarsById((m) => ({ ...m, [w.id]: v }))}
      onCheck={(step, r) => p.onCheck?.(w, vars, step, r)}
      footer={p.footer?.(w, vars)}
    />
  );
  if (p.hideList) return player;
  return (
    <div className="guide-layout">
      <ul className="guide-list" aria-label="Guides">
        {p.walkthroughs.map((x) => (
          <li key={x.id}>
            <button type="button" className="guide-item" aria-current={x.id === w.id} onClick={() => select(x.id)}>
              <span className="t">
                {x.title} <ConfidenceBadge c={x.confidence} /> <VerifiedBadge profile={p.profile} walkthrough={x} />
              </span>
              <span className="muted small">{x.summary}</span>
            </button>
          </li>
        ))}
      </ul>
      {player}
    </div>
  );
}

/** Asks the owner one of the profile's open questions; the answer goes to My Setup. */
export function QuestionAsk({ profile, id }: { profile: Profile; id: string }) {
  const q = profile.openQuestions.find((x) => x.id === id);
  const { setup, update } = useMySetup(profile.id);
  if (!q) return null;
  const mine = setup.findings[id]?.answer;
  return (
    <div className="question">
      <div className="small">
        <strong>Help us check:</strong> {q.text}
        {q.answer && <span className="answer"> Known: {q.answer}</span>}
      </div>
      <div className="choice-row">
        {q.choices.map((c) => (
          <button key={c} type="button" className="choice" aria-pressed={mine === c} onClick={() => update(setFinding(id, c))}>
            {c}
          </button>
        ))}
        {mine && !q.choices.includes(mine) && <span className="saved-note">Saved: {mine}</span>}
      </div>
    </div>
  );
}

/** A box of open questions; questions the profile doesn't have are skipped, and an empty box isn't drawn. */
export function QuestionBox({ profile, ids }: { profile: Profile; ids: readonly string[] }) {
  const have = ids.filter((id) => profile.openQuestions.some((q) => q.id === id));
  if (have.length === 0) return null;
  return (
    <section className="panel-box" style={{ marginTop: 16 }}>
      {have.map((id) => (
        <QuestionAsk key={id} profile={profile} id={id} />
      ))}
    </section>
  );
}

export function ConnectionPill({ profile, controller }: { profile: Profile; controller: Controller }) {
  const s = situation(profile.connectionModes, controller.state, controller.detection, controller.health);
  const on = s.kind === "connected";
  const text =
    s.kind === "connected"
      ? `Connected${s.mode ? `: ${s.mode.label}` : profile.connectionModes.some((m) => m.detectable === false) ? ": XInput controller" : ""}`
      : s.kind === "asleep"
        ? "Asleep: tap Home to wake it"
        : s.kind === "other-mode"
          ? `In ${s.mode.label}: live checks need X-INPUT`
          : s.kind === "failed"
            ? "Controller reader stopped"
            : s.kind === "browser"
              ? "Browser preview: no controller"
              : s.kind === "starting"
                ? "Looking for the controller…"
                : "Not connected: plug in and tap Home";
  return (
    <span className={`status-pill${on ? " on" : ""}`} role="status">
      <span className="led" aria-hidden />
      {text}
    </span>
  );
}

/** Walkthroughs for some categories, in profile order. */
export function walkthroughsIn(profile: Profile, cats: readonly string[]): Walkthrough[] {
  return profile.walkthroughs.filter((w) => cats.includes(w.category));
}
