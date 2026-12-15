import { describe, expect, it } from "vitest";
import { rawProfiles } from "./index";
import { validateProfile } from "./schema";

describe("bundled profiles", () => {
  for (const [id, data] of Object.entries(rawProfiles)) {
    it(`${id} validates against the schema`, () => {
      const r = validateProfile(data);
      expect(r.ok ? [] : r.errors).toEqual([]);
    });
  }

  it("gp100ns has the paddles in the right places", () => {
    const r = validateProfile(rawProfiles.gp100ns);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    const pos = Object.fromEntries(
      r.profile.controls.filter((c) => c.paddle).map((c) => [c.id, `${c.paddle!.hand}-${c.paddle!.placement}`]),
    );
    expect(pos).toEqual({ m1: "left-outer", m3: "left-inner", m4: "right-inner", m2: "right-outer" });
  });

  it("gp100ns marks the receiver-update interface as never-write", () => {
    const r = validateProfile(rawProfiles.gp100ns);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    const ru = r.profile.connectionModes.find((m) => m.usb?.vid === "1A34" && m.usb.pid === "F517");
    expect(ru?.neverWrite).toBe(true);
  });

  it("controller-internal keys have no XInput mapping", () => {
    const r = validateProfile(rawProfiles.gp100ns);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    for (const id of ["screenshot", "settings", "macro"]) {
      expect(r.profile.controls.find((c) => c.id === id)?.xinput).toBeNull();
    }
  });

  it("gp100 is a stub marked unavailable", () => {
    const r = validateProfile(rawProfiles.gp100);
    expect(r.ok && r.profile.available).toBe(false);
  });

  it("rejects a walkthrough that highlights an unknown control", () => {
    const bad = structuredClone(rawProfiles.gp100ns) as { walkthroughs: { steps: { highlight: string[] }[] }[] };
    bad.walkthroughs[0].steps[0].highlight = ["nope"];
    const r = validateProfile(bad);
    expect(r.ok).toBe(false);
  });
});
