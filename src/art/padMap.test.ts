import { describe, expect, it } from "vitest";
import { rawProfiles } from "../profiles";
import { validateProfile } from "../profiles/schema";
import { emptyPadState, type PadState } from "../device/types";
import { buttonName, checklistFor, dpadDirs, pressedControlIds } from "./padMap";
import { describeLight } from "./light";
import { lightLook, lightsByTarget } from "./light";

const r = validateProfile(rawProfiles.gp100ns);
if (!r.ok) throw new Error(r.errors.join("\n"));
const profile = r.profile;

const pad = (p: Partial<PadState>): PadState => ({ ...emptyPadState, connected: true, slot: 0, ...p });

describe("padMap", () => {
  it("maps XInput state onto profile control ids", () => {
    const s = pad({
      pressed: ["A", "GUIDE", "RIGHT_THUMB", "DPAD_LEFT"],
      leftTrigger: { raw: 200, value: 200 / 255, dvalue: 0.8, pressed: true },
    });
    expect(pressedControlIds(profile, s).sort()).toEqual(["a", "dpad", "home", "lt", "rs"]);
    expect(dpadDirs(s)).toEqual(["left"]);
  });

  it("never reports paddles or controller-internal keys", () => {
    const all = pad({ pressed: ["A", "B", "X", "Y", "START", "BACK", "GUIDE", "LEFT_THUMB", "RIGHT_THUMB"] });
    const ids = pressedControlIds(profile, all);
    for (const id of ["m1", "m2", "m3", "m4", "macro", "settings", "screenshot"]) expect(ids).not.toContain(id);
  });

  it("nothing is pressed when disconnected", () => {
    expect(pressedControlIds(profile, { ...emptyPadState, pressed: ["A"] })).toEqual([]);
  });

  it("names buttons from the profile", () => {
    expect(buttonName(profile, "RIGHT_THUMB")).toBe("R3");
    expect(buttonName(profile, "A")).toBe("A");
    expect(buttonName(profile, "BACK")).toBe("−");
    expect(buttonName(profile, "DPAD_UP")).toBe("D-pad up");
  });

  it("builds the checklist from the profile, Home only when readable", () => {
    const keys = checklistFor(profile, true).map((i) => i.key);
    expect(keys).toContain("home");
    expect(keys).toContain("dpad-up");
    expect(keys).toContain("ls-click");
    expect(keys).not.toContain("m1");
    expect(checklistFor(profile, false).map((i) => i.key)).not.toContain("home");
    expect(checklistFor(profile, true).find((i) => i.key === "home")?.hint).toMatch(/Steam/);
  });
});

describe("light", () => {
  it("splits ring and grip lights", () => {
    const { ring, grip } = lightsByTarget([
      { target: "grip-rgb", colors: ["white"], pattern: "slow-flash" },
      { target: "home-ring", colors: ["red"], pattern: "solid" },
    ]);
    expect(ring?.colors).toEqual(["red"]);
    expect(grip?.pattern).toBe("slow-flash");
  });

  it("maps patterns and colours", () => {
    expect(lightLook(null).on).toBe(false);
    expect(lightLook({ target: "home-ring", colors: ["red"], pattern: "off" }).on).toBe(false);
    expect(lightLook({ target: "home-ring", colors: ["mode-color"], pattern: "solid" }, "blue").style.color).toBe("#3b82ff");
    expect(lightLook({ target: "home-ring", colors: ["red", "green"], pattern: "alternate" }).className).toContain("col-alt");
    expect(lightLook({ target: "all", colors: ["current-rgb"], pattern: "cycling" }).className).toContain("col-rainbow");
  });
});

describe("describeLight", () => {
  it("puts patterns into words", () => {
    expect(describeLight({ target: "home-ring", colors: ["red", "blue"], pattern: "alternate" })).toBe("Home ring: red and blue, alternating");
    expect(
      describeLight([
        { target: "grip-rgb", colors: ["rainbow"], pattern: "breathing" },
        { target: "home-ring", colors: ["white"], pattern: "off" },
      ]),
    ).toBe("Grip lights: rainbow, breathing (fading in and out) · Home ring: off");
    expect(describeLight(null)).toBe("");
  });
});
