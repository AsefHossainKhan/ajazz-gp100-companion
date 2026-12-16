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

  it("gp100ns marks only the hardware-checked paddle guide as verified", () => {
    const r = validateProfile(rawProfiles.gp100ns);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    const verified = r.profile.walkthroughs.filter((w) => w.verified === "hardware-verified").map((w) => w.id);
    expect(verified).toEqual(["paddle-map"]);
    expect(r.profile.verified).toBe("hardware-verified");
  });

  describe("gp100", () => {
    const r = validateProfile(rawProfiles.gp100);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    const p = r.profile;

    it("is available but untested, everywhere", () => {
      expect(p.available).toBe(true);
      expect(p.verified).toBe("untested");
      expect(p.walkthroughs.length).toBeGreaterThan(0);
      expect(p.walkthroughs.every((w) => w.verified === "untested")).toBe(true);
      expect(p.model.art).toBe("gp100");
    });

    it("has two back keys, M1 left and M2 right, and one controller-internal M key", () => {
      const pads = p.controls.filter((c) => c.kind === "paddle").map((c) => `${c.id}-${c.paddle!.hand}`);
      expect(pads).toEqual(["m1-left", "m2-right"]);
      expect(p.controls.find((c) => c.id === "m")?.xinput).toBeNull();
      for (const id of ["settings", "macro", "screenshot", "m3", "m4"]) expect(p.controls.some((c) => c.id === id)).toBe(false);
    });

    it("never claims a connection mode or USB id it can't know", () => {
      for (const m of p.connectionModes) {
        expect(m.usb).toBeNull();
        expect(m.detectable).toBe(false);
      }
    });

    it("uses the same walkthrough ids the shared pages look for", () => {
      const ids = new Set(p.walkthroughs.map((w) => w.id));
      for (const id of ["paddle-map", "paddle-record", "paddle-clear", "turbo-set", "turbo-rate", "rgb-brightness", "vibration-level"]) {
        expect(ids.has(id)).toBe(true);
      }
    });

    it("has no mode live checks (its modes can't be detected)", () => {
      const modeChecks = p.walkthroughs.flatMap((w) => w.steps).filter((s) => s.verify?.type === "mode");
      expect(modeChecks).toEqual([]);
    });
  });

  it("rejects a walkthrough that highlights an unknown control", () => {
    const bad = structuredClone(rawProfiles.gp100ns) as { walkthroughs: { steps: { highlight: string[] }[] }[] };
    bad.walkthroughs[0].steps[0].highlight = ["nope"];
    const r = validateProfile(bad);
    expect(r.ok).toBe(false);
  });
});
