import { describe, expect, it } from "vitest";
import { rawProfiles } from "../profiles";
import { validateProfile } from "../profiles/schema";
import { emptyPadState, type PadState } from "../device/types";
import { classifyHold, classifyRepeat, firstPressed, keyName, keysFor, pressesSince, snapshotCounts } from "./verify";

const r = validateProfile(rawProfiles.gp100ns);
if (!r.ok) throw new Error(r.errors.join("\n"));
const profile = r.profile;

const pad = (p: Partial<PadState>): PadState => ({ ...emptyPadState, connected: true, ...p });

describe("keysFor", () => {
  it("maps controls to the inputs the PC sees", () => {
    expect(keysFor(profile, "rs")).toEqual(["RIGHT_THUMB"]);
    expect(keysFor(profile, "a")).toEqual(["A"]);
    expect(keysFor(profile, "lt")).toEqual(["LT"]);
    expect(keysFor(profile, "dpad")).toHaveLength(4);
    expect(keysFor(profile, "m1")).toEqual([]); // paddles are invisible
    expect(keysFor(profile, "macro")).toEqual([]); // controller-internal
    expect(keysFor(profile, "any")).not.toContain("GUIDE"); // Home opens Steam
  });
});

describe("press counters", () => {
  it("finds a press that happened between two snapshots", () => {
    const keys = keysFor(profile, "any");
    const base = snapshotCounts(pad({ pressCounts: { A: 2 } }), keys);
    // A tap shorter than a UI frame: not in `pressed`, but counted.
    const later = pad({ pressCounts: { A: 2, RIGHT_THUMB: 1 } });
    expect(firstPressed(base, later, keysFor(profile, "rs"))).toBe("RIGHT_THUMB");
    expect(firstPressed(base, later, keysFor(profile, "a"))).toBeNull();
    expect(pressesSince(base, later, "RIGHT_THUMB")).toBe(1);
  });

  it("names keys", () => {
    expect(keyName(profile, "RIGHT_THUMB")).toBe("R3");
    expect(keyName(profile, "LT")).toBe("LT");
  });
});

describe("classifyHold", () => {
  it("hold: still down, or down most of the time", () => {
    expect(classifyHold({ presses: 1, heldMs: null, stillDown: true, holdMs: 2000 }).kind).toBe("hold");
    expect(classifyHold({ presses: 1, heldMs: 1900, stillDown: false, holdMs: 2000 }).kind).toBe("hold");
  });
  it("tap: a short blip", () => {
    expect(classifyHold({ presses: 1, heldMs: 40, stillDown: false, holdMs: 2000 })).toEqual({ kind: "tap", heldMs: 40, presses: 1 });
  });
  it("repeat: many presses", () => {
    expect(classifyHold({ presses: 6, heldMs: 30, stillDown: false, holdMs: 2000 }).kind).toBe("repeat");
  });
  it("short: let go too early", () => {
    expect(classifyHold({ presses: 1, heldMs: 800, stillDown: false, holdMs: 2000 }).kind).toBe("short");
  });
});

describe("classifyRepeat", () => {
  it("counts rapid fire", () => {
    expect(classifyRepeat(24, 2000)).toEqual({ presses: 24, rate: 12, repeating: true });
    expect(classifyRepeat(1, 2000).repeating).toBe(false);
  });
});
