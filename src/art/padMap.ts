/**
 * Maps a live `PadState` onto profile control ids, and builds the tester's
 * "press every button" checklist from the profile. Pure functions, no React,
 * so the GP100 (and tests) reuse them as-is.
 */
import type { PadState, Stick } from "../device/types";
import type { Control, XInputButton } from "../profiles/schema";
import type { Profile } from "../profiles";

export type DpadDir = "up" | "down" | "left" | "right";

/** XInput's recommended radial deadzones, as a fraction of full travel. */
export const STICK_DEADZONE = { left: 7849 / 32768, right: 8689 / 32768 } as const;
/** XInput's trigger threshold, as a fraction of 255. */
export const TRIGGER_THRESHOLD = 30 / 255;

const dpadButtons: Record<DpadDir, XInputButton> = {
  up: "DPAD_UP",
  down: "DPAD_DOWN",
  left: "DPAD_LEFT",
  right: "DPAD_RIGHT",
};

export function dpadDirs(s: PadState): DpadDir[] {
  return (Object.keys(dpadButtons) as DpadDir[]).filter((d) => s.pressed.includes(dpadButtons[d]));
}

export const stickOf = (s: PadState, side: "left" | "right"): Stick =>
  side === "left" ? s.leftStick : s.rightStick;
export const triggerOf = (s: PadState, side: "left" | "right") =>
  side === "left" ? s.leftTrigger : s.rightTrigger;

/** Is this control "down" in the snapshot? Controller-internal controls and paddles never are. */
export function isControlPressed(c: Control, s: PadState): boolean {
  const m = c.xinput;
  if (!m) return false;
  switch (m.type) {
    case "button":
      return s.pressed.includes(m.button);
    case "trigger":
      return triggerOf(s, m.side).pressed;
    case "stick":
      return s.pressed.includes(m.click);
    case "dpad":
      return dpadDirs(s).length > 0;
    case "programmable":
      return false;
  }
}

/** Profile control ids that are down right now. */
export function pressedControlIds(profile: Profile, s: PadState): string[] {
  if (!s.connected) return [];
  return profile.controls.filter((c) => isControlPressed(c, s)).map((c) => c.id);
}

/** Classic name for a stick click. */
const clickName = (side: "left" | "right") => (side === "left" ? "L3" : "R3");

/** Friendly name of an XInput button, using the profile's labels. */
export function buttonName(profile: Profile, b: XInputButton): string {
  for (const c of profile.controls) {
    const m = c.xinput;
    if (m?.type === "button" && m.button === b) return c.short.length <= 2 ? c.short : c.label;
    if (m?.type === "stick" && m.click === b) return clickName(m.side);
  }
  const dir = (Object.keys(dpadButtons) as DpadDir[]).find((d) => dpadButtons[d] === b);
  if (dir) return `D-pad ${dir}`;
  return b;
}

// ---------- checklist ----------

export interface CheckItem {
  key: string;
  label: string;
  /** Control to highlight on the art. */
  controlId: string;
  /** Extra words shown under the label. */
  hint?: string;
  test: (s: PadState) => boolean;
}

/**
 * Every input the PC can see, derived from the profile's XInput mappings.
 * `guide` = whether Home/GUIDE is readable (hidden XInputGetStateEx present).
 */
export function checklistFor(profile: Profile, guide: boolean): CheckItem[] {
  const items: CheckItem[] = [];
  const steam = profile.hardwareFacts.some((f) => f.id === "home-opens-steam");
  for (const c of profile.controls) {
    const m = c.xinput;
    if (!m) continue;
    switch (m.type) {
      case "button":
        if (m.button === "GUIDE" && !guide) break;
        items.push({
          key: c.id,
          label: c.label,
          controlId: c.id,
          hint: m.button === "GUIDE" && steam ? "Heads-up: Home also opens Steam" : undefined,
          test: (s) => s.pressed.includes(m.button),
        });
        break;
      case "trigger":
        items.push({
          key: c.id,
          label: `${c.label}, all the way`,
          controlId: c.id,
          test: (s) => triggerOf(s, m.side).value >= 0.95,
        });
        break;
      case "stick":
        items.push({
          key: `${c.id}-edge`,
          label: `${c.label} to the edge`,
          controlId: c.id,
          test: (s) => Math.hypot(stickOf(s, m.side).nx, stickOf(s, m.side).ny) >= 0.95,
        });
        items.push({
          key: `${c.id}-click`,
          label: `${c.label} click (${clickName(m.side)})`,
          controlId: c.id,
          test: (s) => s.pressed.includes(m.click),
        });
        break;
      case "dpad":
        for (const d of Object.keys(dpadButtons) as DpadDir[]) {
          items.push({
            key: `${c.id}-${d}`,
            label: `${c.label} ${d}`,
            controlId: c.id,
            test: (s) => s.pressed.includes(dpadButtons[d]),
          });
        }
        break;
      case "programmable":
        break;
    }
  }
  return items;
}
