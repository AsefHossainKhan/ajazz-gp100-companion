/**
 * Turns a profile `LightState` (colours + pattern) into what the art draws:
 * a CSS colour (or animated colour cycle) and a pattern class. The keyframes
 * live in `art.css`.
 */
import type { CSSProperties } from "react";
import type { LightColor, LightState } from "../profiles/schema";

export const LIGHT_COLORS: Record<Exclude<LightColor, "rainbow" | "mode-color" | "current-rgb">, string> = {
  red: "#ff3b2f",
  green: "#2fd36b",
  blue: "#3b82ff",
  yellow: "#ffd21f",
  white: "#f4f6ff",
};

/** What one lit element (ring or strip) should look like. */
export interface LightLook {
  on: boolean;
  /** Pattern class: `pat-<pattern>`. */
  className: string;
  style: CSSProperties;
}

const OFF: LightLook = { on: false, className: "pat-off", style: {} };

function cssColor(c: LightColor, modeColor: LightColor): string | "rainbow" {
  if (c === "rainbow" || c === "current-rgb") return "rainbow";
  if (c === "mode-color") return modeColor === "mode-color" ? LIGHT_COLORS.red : cssColor(modeColor, "red");
  return LIGHT_COLORS[c];
}

/**
 * @param modeColor what "mode-color" means right now (e.g. red on the dongle).
 */
export function lightLook(l: LightState | null | undefined, modeColor: LightColor = "red"): LightLook {
  if (!l || l.pattern === "off") return OFF;
  const cols = l.colors.map((c) => cssColor(c, modeColor));
  const pat = `pat-${l.pattern}`;
  if (cols.includes("rainbow") || (l.pattern === "cycling" && cols.length === 1)) {
    return { on: true, className: `${pat} col-rainbow`, style: {} };
  }
  if (cols.length >= 2) {
    const smooth = l.pattern === "flow" || l.pattern === "cycling";
    return {
      on: true,
      className: `${pat} ${smooth ? "col-flow" : "col-alt"}`,
      style: { "--c1": cols[0], "--c2": cols[1], color: cols[0] } as CSSProperties,
    };
  }
  return { on: true, className: pat, style: { color: cols[0] } };
}

/** Splits one or more light states into the ring's and the grip strips' state. */
export function lightsByTarget(light: LightState | readonly LightState[] | null | undefined) {
  const list = light == null ? [] : Array.isArray(light) ? (light as readonly LightState[]) : [light as LightState];
  const ring = list.find((l) => l.target === "home-ring" || l.target === "all") ?? null;
  const grip = list.find((l) => l.target === "grip-rgb" || l.target === "all") ?? null;
  return { ring, grip };
}

const PATTERN_WORDS: Record<LightState["pattern"], string> = {
  off: "off",
  solid: "steady",
  flash: "flashing",
  "fast-flash": "flashing fast",
  "slow-flash": "flashing slowly",
  "flash-once": "flashes once",
  alternate: "alternating",
  breathing: "breathing (fading in and out)",
  cycling: "cycling through colours",
  flow: "flowing",
  "all-flash-then-off": "all flash, then go off",
};

const TARGET_WORDS: Record<LightState["target"], string> = {
  "home-ring": "Home ring",
  "grip-rgb": "Grip lights",
  all: "All lights",
  dock: "Dock light",
  dongle: "Receiver light",
};

const COLOR_WORDS: Record<LightColor, string> = {
  red: "red",
  green: "green",
  blue: "blue",
  yellow: "yellow",
  white: "white",
  rainbow: "rainbow",
  "mode-color": "the mode colour",
  "current-rgb": "the current RGB colour",
};

/**
 * Words for what a light does, e.g. "Home ring: red and blue, alternating".
 * Shown under the art so the pattern is clear without the animation (reduced motion, screen readers).
 */
export function describeLight(light: LightState | readonly LightState[] | null | undefined, ringName = "Home ring"): string {
  const list = light == null ? [] : Array.isArray(light) ? (light as readonly LightState[]) : [light as LightState];
  return list
    .map((l) =>
      l.pattern === "off"
        ? `${l.target === "home-ring" ? ringName : TARGET_WORDS[l.target]}: off`
        : `${l.target === "home-ring" ? ringName : TARGET_WORDS[l.target]}: ${l.colors.map((c) => COLOR_WORDS[c]).join(" and ")}, ${PATTERN_WORDS[l.pattern]}`,
    )
    .join(" · ");
}
