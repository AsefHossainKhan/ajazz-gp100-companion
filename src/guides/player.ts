/**
 * Walkthrough player logic: placeholder filling, which art view to show, and
 * the play/pause/step state machine. Pure (no React), so it is unit-tested and
 * the GP100 reuses it as-is: everything comes from the profile.
 */
import type { Profile } from "../profiles";
import type { Control, Verify, Walkthrough, WalkthroughStep } from "../profiles/schema";

/** Chosen value per walkthrough variable, e.g. { paddle: "m1", target: "rs" }. */
export type Vars = Record<string, string>;

const TOKEN = /\{(\w+)\}/g;

/** First option of every variable: what the player shows before the user picks. */
export function defaultVars(w: Walkthrough): Vars {
  return Object.fromEntries(Object.entries(w.variables ?? {}).map(([k, v]) => [k, v.options[0]]));
}

/** How a control reads in a sentence ("M1", "LB", "R3 (press the right stick …)"). */
export function sayControl(c: Control | undefined, fallback: string): string {
  if (!c) return fallback;
  if (c.say) return c.say;
  return c.short.length <= 3 ? c.short : c.label;
}

/** Short name of a control for chips and summaries ("M1", "R3", "LB"). */
export function shortName(profile: Profile, id: string): string {
  const c = profile.controls.find((x) => x.id === id);
  if (!c) return id;
  if (c.xinput?.type === "stick") return c.xinput.click === "LEFT_THUMB" ? "L3" : "R3";
  return c.short;
}

export type TextPart = { text: string } | { variable: string; id: string; text: string };

/** Splits a step text into plain text and filled-in `{variable}` parts (for chips). */
export function fillParts(text: string, vars: Vars, profile: Profile): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ text: text.slice(last, at) });
    const name = m[1];
    const id = vars[name];
    if (id === undefined) parts.push({ text: m[0] });
    else parts.push({ variable: name, id, text: sayControl(profile.controls.find((c) => c.id === id), id) });
    last = at + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Step text with every `{variable}` filled in. Unknown tokens are left as they are. */
export function fillText(text: string, vars: Vars, profile: Profile): string {
  return fillParts(text, vars, profile).map((p) => p.text).join("");
}

/** A control ref with its `{variable}` resolved ("{paddle}" → "m1"). */
export function resolveRef(ref: string, vars: Vars): string {
  const m = /^\{(\w+)\}$/.exec(ref);
  return m ? vars[m[1]] ?? ref : ref;
}

export interface ResolvedStep {
  step: WalkthroughStep;
  text: string;
  parts: TextPart[];
  highlight: string[];
  warning: string | null;
  verify: Verify | null;
  /** Control the verify waits on (resolved), or "any"/null. */
  verifyControl: string | null;
  view: View;
}

export type View = "front" | "back" | "both";

/** The view that shows all of `ids`: back for underside controls, front for the rest. */
export function viewFor(profile: Profile, ids: readonly string[], fallback: View = "front"): View {
  let front = false;
  let back = false;
  for (const id of ids) {
    const c = profile.controls.find((x) => x.id === id);
    if (!c) continue;
    if (c.group === "underside") back = true;
    else front = true;
  }
  if (front && back) return "both";
  if (back) return "back";
  if (front) return "front";
  return fallback;
}

/** Every step of a walkthrough with placeholders filled and its view picked. */
export function resolveSteps(w: Walkthrough, vars: Vars, profile: Profile): ResolvedStep[] {
  let prev: View = "front";
  return w.steps.map((step) => {
    const highlight = step.highlight.map((h) => resolveRef(h, vars));
    const verify = step.verify ?? null;
    const verifyControl = verify && "control" in verify ? resolveRef(verify.control, vars) : null;
    const view: View =
      step.view ?? (step.switchTo ? "back" : viewFor(profile, highlight, prev === "both" ? "front" : prev));
    prev = view;
    const fill = (t: string) => fillText(t, vars, profile);
    const filledVerify = verify && verify.hint ? ({ ...verify, hint: fill(verify.hint) } as Verify) : verify;
    return {
      step,
      text: fill(step.text),
      parts: fillParts(step.text, vars, profile),
      highlight,
      warning: step.warning ? fill(step.warning) : null,
      verify: filledVerify,
      verifyControl,
      view,
    };
  });
}

// ---------- play state ----------

export type VerifyStatus = "pending" | "passed" | "failed";

export interface PlayerState {
  index: number;
  playing: boolean;
  /** ms spent on the current step. */
  elapsed: number;
  /** Reached the end of the last step. */
  finished: boolean;
  /** Live-check outcome per step index. */
  checks: Record<number, VerifyStatus>;
}

export type PlayerAction =
  | { type: "play" }
  | { type: "pause" }
  | { type: "toggle" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "goto"; index: number }
  | { type: "restart" }
  | { type: "tick"; dt: number }
  | { type: "check"; index: number; status: VerifyStatus };

export interface PlayerSteps {
  durationMs: number;
  /** Auto-play waits on this step until its live check passes. */
  blocking: boolean;
}

export const initialPlayer: PlayerState = { index: 0, playing: false, elapsed: 0, finished: false, checks: {} };

/** Which steps hold auto-play until their check passes. */
export function playerSteps(steps: readonly ResolvedStep[]): PlayerSteps[] {
  return steps.map((s) => ({
    durationMs: s.step.durationMs,
    blocking: !!s.verify && isBlocking(s.verify),
  }));
}

/** A check blocks auto-advance unless it's a nice-to-have or a rumble button. */
export function isBlocking(v: Verify): boolean {
  if (v.type === "rumble") return false;
  if (v.type === "press") return v.required;
  return true;
}

const clampIndex = (i: number, n: number) => Math.max(0, Math.min(n - 1, i));

export function playerReducer(steps: readonly PlayerSteps[], s: PlayerState, a: PlayerAction): PlayerState {
  const n = steps.length;
  const go = (index: number): PlayerState => ({ ...s, index: clampIndex(index, n), elapsed: 0, finished: false });
  switch (a.type) {
    case "play":
      // Playing from the end starts over.
      return s.finished ? { ...go(0), playing: true } : { ...s, playing: true };
    case "pause":
      return { ...s, playing: false };
    case "toggle":
      return playerReducer(steps, s, { type: s.playing ? "pause" : "play" });
    case "next":
      if (s.index >= n - 1) return { ...s, elapsed: steps[s.index].durationMs, finished: true, playing: false };
      return go(s.index + 1);
    case "prev":
      return go(s.index - 1);
    case "goto":
      return go(a.index);
    case "restart":
      return { ...initialPlayer, playing: s.playing };
    case "check":
      return { ...s, checks: { ...s.checks, [a.index]: a.status } };
    case "tick": {
      if (!s.playing || n === 0) return s;
      const cur = steps[s.index];
      const elapsed = Math.min(cur.durationMs, s.elapsed + a.dt);
      if (elapsed < cur.durationMs) return { ...s, elapsed };
      // Step time is up. Wait here if its live check hasn't passed yet.
      if (cur.blocking && s.checks[s.index] !== "passed") return { ...s, elapsed };
      if (s.index >= n - 1) return { ...s, elapsed, playing: false, finished: true };
      return go(s.index + 1);
    }
  }
}

/** Whole-walkthrough progress, 0..1. */
export function progress(steps: readonly PlayerSteps[], s: PlayerState): number {
  if (steps.length === 0) return 0;
  if (s.finished) return 1;
  const cur = steps[s.index];
  const frac = cur.durationMs > 0 ? s.elapsed / cur.durationMs : 0;
  return (s.index + frac) / steps.length;
}

/** Is auto-play waiting on the current step's live check? */
export function waitingOnCheck(steps: readonly PlayerSteps[], s: PlayerState): boolean {
  const cur = steps[s.index];
  return !!cur && cur.blocking && s.elapsed >= cur.durationMs && s.checks[s.index] !== "passed";
}
