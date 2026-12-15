/**
 * Live-check helpers: which XInput inputs stand for a profile control, and how
 * to read the press counters (counted at the poll rate by the Rust side, so a
 * paddle tap shorter than one UI frame still shows up). Pure, unit-tested.
 */
import type { PadState, PressKey } from "../device/types";
import type { Profile } from "../profiles";
import type { XInputButton } from "../profiles/schema";
import { buttonName } from "../art";

const DPAD: XInputButton[] = ["DPAD_UP", "DPAD_DOWN", "DPAD_LEFT", "DPAD_RIGHT"];
const ALL_BUTTONS: XInputButton[] = [
  ...DPAD, "START", "BACK", "LEFT_THUMB", "RIGHT_THUMB", "LEFT_SHOULDER", "RIGHT_SHOULDER", "A", "B", "X", "Y",
];

/**
 * The inputs the PC sees for a control ("any" = every button and trigger, Home
 * left out because it opens Steam). Controller-internal keys and paddles: none.
 */
export function keysFor(profile: Profile, ref: string): PressKey[] {
  if (ref === "any") return [...ALL_BUTTONS, "LT", "RT"];
  const m = profile.controls.find((c) => c.id === ref)?.xinput;
  if (!m) return [];
  switch (m.type) {
    case "button":
      return [m.button];
    case "stick":
      return [m.click];
    case "trigger":
      return [m.side === "left" ? "LT" : "RT"];
    case "dpad":
      return DPAD;
    case "programmable":
      return [];
  }
}

export type Counts = Partial<Record<PressKey, number>>;

/** Press counters for these keys right now. */
export function snapshotCounts(s: PadState, keys: readonly PressKey[]): Counts {
  return Object.fromEntries(keys.map((k) => [k, s.pressCounts?.[k] ?? 0]));
}

/** Is any of the keys down in this snapshot? */
export function isDown(s: PadState, key: PressKey): boolean {
  if (key === "LT") return s.leftTrigger.pressed;
  if (key === "RT") return s.rightTrigger.pressed;
  return s.pressed.includes(key);
}

/** Presses of `key` since `base`. */
export function pressesSince(base: Counts, s: PadState, key: PressKey): number {
  return Math.max(0, (s.pressCounts?.[key] ?? 0) - (base[key] ?? 0));
}

/** The first key (in list order) pressed since `base`, or null. */
export function firstPressed(base: Counts, s: PadState, keys: readonly PressKey[]): PressKey | null {
  for (const k of keys) if (pressesSince(base, s, k) > 0) return k;
  return null;
}

/** Friendly name for a press key ("R3", "A", "LT"). */
export function keyName(profile: Profile, k: PressKey): string {
  return k === "LT" || k === "RT" ? k : buttonName(profile, k);
}

// ---------- hold vs tap ----------

export type HoldKind = "hold" | "tap" | "repeat" | "short";

export interface HoldResult {
  kind: HoldKind;
  /** How long the (last) press lasted, ms; null if it was still down. */
  heldMs: number | null;
  presses: number;
}

/**
 * Classifies what the PC saw while the user held a paddle for ~holdMs.
 * hold   = the mapped button stayed down (the paddle mirrors a hold)
 * tap    = one short blip (or two), whatever the paddle did
 * repeat = it fired again and again
 * short  = in between: probably let go too early, try again
 */
export function classifyHold(o: { presses: number; heldMs: number | null; stillDown: boolean; holdMs: number }): HoldResult {
  const { presses, heldMs, stillDown, holdMs } = o;
  if (presses >= 3) return { kind: "repeat", heldMs, presses };
  if (stillDown || (heldMs !== null && heldMs >= holdMs * 0.5)) return { kind: "hold", heldMs: stillDown ? null : heldMs, presses };
  if (heldMs !== null && heldMs <= 250) return { kind: "tap", heldMs, presses };
  return { kind: "short", heldMs, presses };
}

// ---------- rapid fire ----------

export interface RepeatResult {
  presses: number;
  /** Presses per second over the window. */
  rate: number;
  repeating: boolean;
}

/** Rapid fire = at least 3 presses in the window while held. */
export function classifyRepeat(presses: number, windowMs: number): RepeatResult {
  const rate = windowMs > 0 ? presses / (windowMs / 1000) : 0;
  return { presses, rate: Math.round(rate * 10) / 10, repeating: presses >= 3 };
}
